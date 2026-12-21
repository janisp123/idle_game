from concurrent.futures import ThreadPoolExecutor
from io import StringIO
from threading import Barrier, Event
from unittest import skipUnless
from unittest.mock import patch

from django.apps import apps
from django.contrib.auth import get_user_model
from django.core.management import call_command
from django.db import close_old_connections, connection
from django.test import Client, TestCase, TransactionTestCase
from django.utils import timezone

from vigil_lab.models import PlayerSave
from vigil_lab.tests import account
from . import battle, queue, retention
from .models import FreezeAdmission, Match, QueueGate, Ticket
from .worker_slot import worker_slot


# Broad account discovery must not run this optional app without its schema.
pvp_app_required = skipUnless(apps.is_installed("vigil_lab.pvp"), "Requires the disposable PvP app")


@pvp_app_required
class QueueTests(TestCase):
    def test_expired_records_stay_hidden_and_cleanup_batches_without_joins(self):
        now = timezone.now()
        saves = list(PlayerSave.objects.order_by('owner_id').values())
        players = [account(f"cleanup-{i}@example.test") for i in range(10)]
        QueueGate.objects.get_or_create(pk=1)
        for user in players[:3]:
            Ticket.objects.create(user=user, expires_at=now - queue.QUEUE_TTL, roster={"expired": True})
        oldest = Match.objects.create(
            first=players[3], second=players[4], created_at=now - 2*queue.MATCH_TTL,
            first_roster={"old": True}, second_roster={"old": True},
        )
        Ticket.objects.create(user=players[3], expires_at=now, match=oldest)
        stale = Match.objects.create(
            first=players[5], second=players[6], created_at=now - 2*battle.RESULT_TIMEOUT,
            started_at=now - 2*battle.RESULT_TIMEOUT, first_roster={"old": True}, second_roster={"old": True},
        )
        fresh = Match.objects.create(
            first=players[7], second=players[8], created_at=now, started_at=now,
            first_roster={"live": True}, second_roster={"live": True},
        )
        last = Ticket.objects.create(user=players[9], expires_at=now+queue.QUEUE_TTL, roster={"live": True})
        for user in players[:3]:
            FreezeAdmission.objects.create(user=user, window_end=now, lease_end=now)
            self.assertEqual(queue.status(user), {"state": "not_queued"})
        self.assertIsNone(queue.own_match(players[3], oldest.pk))
        self.assertEqual(battle.participant_result(stale, players[5].pk), {"state": "unavailable"})
        with patch.object(retention, "BATCH", 2):
            receipt = StringIO()
            call_command("pvp_cleanup", stdout=receipt)
            self.assertEqual(receipt.getvalue().strip(), "waiting=2 matches=1 scrubbed=1 admissions=2")
        self.assertEqual(Ticket.objects.filter(roster={"expired": True}).count(), 1)
        self.assertEqual(FreezeAdmission.objects.count(), 1)
        self.assertFalse(Match.objects.filter(pk=oldest.pk).exists())
        stale.refresh_from_db()
        fresh.refresh_from_db()
        self.assertEqual((stale.result, stale.first_roster, stale.second_roster),
                         ({"state": "unavailable"}, None, None))
        self.assertEqual(fresh.first_roster, {"live": True})
        self.assertTrue(Ticket.objects.filter(pk=last.pk).exists())
        self.assertEqual(list(PlayerSave.objects.order_by('owner_id').values()), saves)

    def test_join_only_recycles_its_own_expired_ticket(self):
        now = timezone.now()
        owner, other, stranger = (account(f"recycle-{i}@example.test") for i in range(3))
        QueueGate.objects.get_or_create(pk=1)
        expired = Match.objects.create(first=owner, second=other, created_at=now-2*queue.MATCH_TTL)
        Ticket.objects.create(user=owner, expires_at=now, match=expired)
        unrelated = Ticket.objects.create(user=stranger, expires_at=now-queue.QUEUE_TTL, roster={"old": True})
        self.assertEqual(queue.join(owner, roster={"new": True}), {"state": "waiting"})
        self.assertEqual(Ticket.objects.get(user=owner).roster, {"new": True})
        self.assertTrue(Ticket.objects.filter(pk=unrelated.pk).exists())
        self.assertTrue(Match.objects.filter(pk=expired.pk).exists())

    @classmethod
    def setUpTestData(cls):
        cls.fixture = battle.invoke("fixture")

    def setUp(self):
        self.a, self.b, self.c = (account(f"fixture-pvp-{i}@example.test") for i in range(3))
        self.clients = [Client(), Client(), Client()]
        for c, u in zip(self.clients, [self.a, self.b, self.c]):
            c.force_login(u)
            PlayerSave.objects.create(owner=u, revision=1, snapshot={**self.fixture, "private_marker": "not-combat"})

    def test_full_elimination_round_range(self):
        for rounds, outcome, reason in ((1001, "victory", "knockout"), (1024, "double_death", "simulation_limit"),
                                        (1025, "victory", "knockout"), (0, "defeat", "knockout")):
            with self.subTest(rounds=rounds):
                match = Match.objects.create(first=self.a, second=self.b, created_at=timezone.now(),
                                             first_roster={}, second_roster={})
                result = {"arena": "open_field", "outcome": outcome, "reason": reason, "rounds": rounds}
                with patch.object(battle, "invoke", return_value=result) as invoke:
                    battle.resolve_once(match.pk)
                    battle.resolve_once(match.pk)
                    invoke.assert_called_once()
                match.refresh_from_db()
                expected = {"state": "finished", **result} if 1 <= rounds <= 1024 else {"state": "unavailable"}
                self.assertEqual(match.result, expected)
                if rounds == 1024:
                    self.assertEqual(battle.participant_result(match, self.b.pk), expected)

    def test_wait_cancel_expiry_and_no_self_match(self):
        a,b,_ = self.clients
        self.assertEqual(a.post("/api/pvp/queue/").json(), {"state":"waiting"})
        self.assertEqual(a.post("/api/pvp/queue/").json(), {"state":"waiting"})
        self.assertEqual(Ticket.objects.count(), 1)
        self.assertEqual(a.delete("/api/pvp/queue/").json(), {"state":"not_queued"})
        self.assertEqual(b.post("/api/pvp/queue/").json(), {"state":"waiting"})
        Ticket.objects.filter(user=self.b).update(expires_at=timezone.now())
        self.assertEqual(a.post("/api/pvp/queue/").json(), {"state":"waiting"})
        self.assertFalse(Match.objects.exists())
        self.a.emailaddress_set.update(verified=False)
        self.assertEqual(b.post("/api/pvp/queue/").json(), {"state":"waiting"})
        self.assertFalse(Match.objects.exists())

    def test_one_match_private_and_deduplicated(self):
        a,b,c = self.clients
        a.post("/api/pvp/queue/")
        matched = b.post("/api/pvp/queue/").json()
        self.assertEqual(set(matched), {"state","match"})
        self.assertEqual(matched["state"], "matched")
        self.assertEqual(a.get("/api/pvp/queue/").json(), matched)
        self.assertEqual(b.post("/api/pvp/queue/").json(), matched)
        self.assertEqual(b.delete("/api/pvp/queue/").json(), matched)
        url = f"/api/pvp/match/{matched['match']}/"
        self.assertEqual(a.get(url).json()["state"], "finished")
        self.assertEqual(c.get(url).status_code, 404)
        self.assertEqual(Client().get(url).status_code, 401)
        self.assertEqual(Client().post("/api/pvp/queue/").status_code, 401)
        self.assertEqual(Match.objects.count(), 1)
        self.assertEqual(list(PlayerSave.objects.values_list('revision', flat=True)), [1, 1, 1])

    def test_random_draw_includes_all_distinct_waiters(self):
        now=timezone.now()
        Ticket.objects.bulk_create([Ticket(user=u,expires_at=now+queue.QUEUE_TTL) for u in (self.a,self.b)])
        def pick(size):
            self.assertEqual(size, 2)
            return 1
        self.assertEqual(queue.join(self.c,pick)["state"], "matched")
        self.assertEqual(Match.objects.get().first_id, self.b.pk)
        self.assertEqual(queue.status(self.a), {"state":"waiting"})

    def test_queue_mutations_require_csrf(self):
        client=Client(enforce_csrf_checks=True)
        client.force_login(self.a)
        self.assertEqual(client.post("/api/pvp/queue/").status_code,403)
        self.assertEqual(client.delete("/api/pvp/queue/").status_code,403)
        self.assertFalse(Ticket.objects.exists())


    def test_two_accounts_share_one_battle_and_frozen_roster(self):
        a,b,c = self.clients
        self.assertEqual(a.post("/api/pvp/queue/").json(), {"state": "waiting"})
        frozen = Ticket.objects.get(user=self.a).roster
        self.assertEqual(set(frozen), {"fighters", "teamwork", "favorites", "combat"})
        self.assertNotIn("not-combat", str(frozen))
        # Advancing the player's current save cannot replace a queued roster.
        PlayerSave.objects.filter(owner=self.a).update(revision=2, snapshot={"unrelated": True})
        expected = PlayerSave.objects.filter(owner=self.a).values("snapshot", "revision").get()
        original = battle.invoke
        calls = []
        def observed(operation, **fields):
            if operation == "resolve":
                calls.append(fields)
            return original(operation, **fields)
        with patch.object(battle, "invoke", side_effect=observed):
            assignment = b.post("/api/pvp/queue/").json()
            self.assertEqual(b.post("/api/pvp/queue/").json(), assignment)
        self.assertEqual(len(calls), 1)
        self.assertEqual(calls[0]["first"], frozen)
        self.assertIsNone(Ticket.objects.get(user=self.a).roster)
        self.assertIsNone(Match.objects.get().first_roster)
        url = f"/api/pvp/match/{assignment['match']}/"
        first, second = a.get(url).json(), b.get(url).json()
        self.assertEqual(set(first), {"state", "match", "arena", "outcome", "reason", "rounds"})
        self.assertEqual(first["state"], "finished")
        self.assertEqual(first["arena"], second["arena"])
        self.assertEqual(first["rounds"], second["rounds"])
        opposite = {"victory": "defeat", "defeat": "victory", "double_death": "double_death"}
        self.assertEqual(opposite[first["outcome"]], second["outcome"])
        self.assertEqual(c.get(url).status_code, 404)
        self.assertEqual(PlayerSave.objects.filter(owner=self.a).values("snapshot","revision").get(), expected)

    def test_failed_battle_does_not_rerun_or_change_save(self):
        a,b,_ = self.clients
        a.post("/api/pvp/queue/")
        original = battle.invoke

        def fail_resolve(operation, **fields):
            if operation == "resolve":
                raise battle.BattleUnavailable("test worker timeout")
            return original(operation, **fields)

        with patch.object(battle, "invoke", side_effect=fail_resolve) as runner:
            assignment = b.post("/api/pvp/queue/").json()
            b.post("/api/pvp/queue/")
            self.assertEqual([x.args[0] for x in runner.call_args_list], ["freeze", "resolve"])
        url = f"/api/pvp/match/{assignment['match']}/"
        self.assertEqual(a.get(url).json()["state"], "unavailable")
        self.assertEqual(list(PlayerSave.objects.values_list('revision', flat=True)), [1, 1, 1])


@pvp_app_required
class ConcurrentQueueTests(TransactionTestCase):
    def test_busy_slot_leaves_existing_match_unclaimed_until_resume(self):
        QueueGate.objects.get_or_create(pk=1)
        first = account("slot-first@example.test")
        second = account("slot-second@example.test")
        fixture = battle.invoke("fixture")
        with worker_slot():
            roster = battle.freeze(fixture)
        self.assertEqual(queue.join(first, roster=roster), {"state": "waiting"})
        pair = queue.join(second, roster=roster)
        client = Client()
        client.force_login(first)
        endpoint = "/api/pvp/queue/"
        match_path = f"/api/pvp/match/{pair['match']}/"
        newcomer = account("slot-new@example.test")
        new_client = Client()
        new_client.force_login(newcomer)
        locked, release = Event(), Event()

        def occupied():
            with worker_slot():
                locked.set()
                if not release.wait(5):
                    raise AssertionError("slot was not released by test")

        with ThreadPoolExecutor(max_workers=1) as pool:
            holding = pool.submit(occupied)
            try:
                self.assertTrue(locked.wait(5))
                self.assertEqual(client.get(endpoint).json(), pair)
                self.assertEqual(client.delete(endpoint).json(), pair)
                self.assertEqual(client.get(match_path).json()["state"], "ready")
                refused = client.post(endpoint)
                self.assertEqual(refused.status_code, 429)
                self.assertEqual(new_client.post(endpoint).status_code, 429)
                self.assertFalse(FreezeAdmission.objects.filter(user=newcomer).exists())
                self.assertFalse(Ticket.objects.filter(user=newcomer).exists())
                self.assertEqual(refused.headers["Retry-After"], "1")
                self.assertIsNone(Match.objects.get(pk=pair["match"]).started_at)
                self.assertEqual(Ticket.objects.filter(match_id=pair["match"]).count(), 2)
            finally:
                release.set()
            holding.result(timeout=5)

        original = battle.invoke
        with patch.object(battle, "invoke", wraps=original) as runner:
            self.assertEqual(client.post(endpoint).json(), pair)
            self.assertEqual(client.post(endpoint).json(), pair)
            self.assertEqual([x.args[0] for x in runner.call_args_list], ["resolve"])
        self.assertEqual(client.get(match_path).json()["state"], "finished")
        with worker_slot():
            self.assertEqual(client.post(match_path+"ack/").json(), {"state": "not_queued"})

    def test_same_account_inflight_freeze_is_bounded_and_leave_fences_completion(self):
        if connection.vendor != "postgresql":
            self.skipTest("Run independent request interleaving on disposable PostgreSQL.")
        QueueGate.objects.get_or_create(pk=1)
        owner = account("inflight-owner@example.test")
        other = account("inflight-other@example.test")
        frozen = battle.invoke("fixture")
        PlayerSave.objects.create(owner=owner, revision=1, snapshot=frozen)
        controls, worker = Client(), Client()
        controls.force_login(owner)
        worker.force_login(owner)
        entered, release = Event(), Event()
        endpoint = "/api/pvp/queue/"

        def run_join():
            close_old_connections()
            try:
                return worker.post(endpoint)
            finally:
                close_old_connections()

        def held_freeze(snapshot):
            entered.set()
            if not release.wait(5):
                raise AssertionError("test never released the freeze")
            return {"fighters": {}, "teamwork": 1, "favorites": []}

        with patch.object(battle, "freeze", side_effect=held_freeze) as freeze:
            with ThreadPoolExecutor(max_workers=1) as pool:
                future = pool.submit(run_join)
                try:
                    self.assertTrue(entered.wait(5))
                    duplicate = controls.post(endpoint)
                    self.assertEqual(duplicate.status_code, 429)
                    self.assertIn(int(duplicate.headers["Retry-After"]), range(1, 11))
                    self.assertEqual(controls.get(endpoint).json(), {"state": "not_queued"})
                    self.assertEqual(queue.join(other, roster={"synthetic": True}), {"state": "waiting"})
                    self.assertEqual(controls.delete(endpoint).json(), {"state": "not_queued"})
                finally:
                    release.set()
                self.assertEqual(future.result(timeout=5).json(), {"state": "not_queued"})
            freeze.assert_called_once()
        self.assertFalse(Ticket.objects.filter(user=owner).exists())
        self.assertFalse(Match.objects.exists())
        self.assertEqual(PlayerSave.objects.get(owner=owner).snapshot, frozen)

    def test_expired_freeze_cannot_replace_newer_roster_or_refund_budget(self):
        QueueGate.objects.get_or_create(pk=1)
        user = account("freeze-replacement@example.test")
        old, _ = queue.claim_freeze(user)
        FreezeAdmission.objects.filter(user=user).update(lease_end=timezone.now())
        current, _ = queue.claim_freeze(user)
        self.assertNotEqual(old, current)
        queue.release_freeze(user, old)
        self.assertEqual(queue.join(user, roster={"new": True}, freeze_token=current),
                         {"state": "waiting"})
        self.assertIsNone(queue.join(user, roster={"old": True}, freeze_token=old))
        self.assertEqual(Ticket.objects.get(user=user).roster, {"new": True})
        FreezeAdmission.objects.filter(user=user).update(
            starts=queue.FREEZE_START_LIMIT, window_end=timezone.now() + queue.FREEZE_WINDOW,
        )
        self.assertIsNone(queue.claim_freeze(user)[0])

    def test_pairing_committed_without_claim_can_resume_on_participant_post(self):
        QueueGate.objects.get_or_create(pk=1)
        fixture = battle.invoke("fixture")
        users = [account(f"fixture-unclaimed-{i}@example.test") for i in range(3)]
        first, second, outsider = [Client() for _ in users]
        for client, user in zip((first, second, outsider), users):
            client.force_login(user)
            PlayerSave.objects.create(owner=user, revision=1, snapshot=fixture)
        endpoint = "/api/pvp/queue/"
        first.post(endpoint)
        with patch.object(battle, "resolve_once", return_value=None):
            pair = second.post(endpoint).json()
        old = Match.objects.get()
        self.assertIsNone(old.started_at)
        target = f"/api/pvp/match/{old.pk}/"
        self.assertEqual(first.get(target).json(), {"state": "ready", "match": str(old.pk)})
        self.assertEqual(outsider.get(target).status_code, 404)
        self.assertIsNone(Match.objects.get().started_at)
        self.assertEqual(first.post(endpoint).json(), pair)
        self.assertEqual(second.get(target).json()["state"], "finished")
        self.assertEqual(Match.objects.count(), 1)
        self.assertEqual(list(PlayerSave.objects.values_list("revision", flat=True)), [1, 1, 1])

    def test_late_success_can_only_finalize_as_unavailable(self):
        QueueGate.objects.get_or_create(pk=1)
        fixture = battle.invoke("fixture")
        users = [account(f"fixture-late-{i}@example.test") for i in range(2)]
        first, second = [Client() for _ in users]
        for client, user in zip((first, second), users):
            client.force_login(user)
            PlayerSave.objects.create(owner=user, revision=1, snapshot=fixture)
        endpoint = "/api/pvp/queue/"
        first.post(endpoint)
        with patch.object(battle, "resolve_once", return_value=None):
            pair = second.post(endpoint).json()
        late = timezone.now() - 2 * battle.RESULT_TIMEOUT
        summary = {"arena": "open_field", "outcome": "victory", "reason": "elimination", "rounds": 2}
        with patch.object(battle.timezone, "now", return_value=late), patch.object(battle, "invoke", return_value=summary) as worker:
            with worker_slot():
                battle.resolve_once(pair["match"])
            worker.assert_called_once()
        expired = Match.objects.get()
        self.assertEqual(expired.started_at, late)
        self.assertEqual(expired.result, {"state": "unavailable"})
        self.assertIsNone(expired.first_roster)
        self.assertIsNone(expired.second_roster)

    def test_interrupted_worker_claim_allows_both_participants_to_rejoin(self):
        self.assertTrue(connection.get_autocommit())
        QueueGate.objects.get_or_create(pk=1)
        fixture = battle.invoke("fixture")
        users = [account(f"fixture-interrupted-{i}@example.test") for i in range(3)]
        a, b, outsider = [Client() for _ in users]
        for client, user in zip((a, b, outsider), users):
            client.force_login(user)
            PlayerSave.objects.create(owner=user, revision=1, snapshot=fixture)
        saves = list(PlayerSave.objects.order_by("owner_id").values_list("owner_id", "revision", "snapshot"))
        endpoint = "/api/pvp/queue/"
        self.assertEqual(a.post(endpoint).json(), {"state": "waiting"})
        real_invoke = battle.invoke

        def interrupt(operation, **fields):
            if operation == "resolve":
                raise RuntimeError("synthetic interruption after claim")
            return real_invoke(operation, **fields)

        with patch.object(battle, "invoke", side_effect=interrupt):
            with self.assertRaisesRegex(RuntimeError, "synthetic interruption after claim"):
                b.post(endpoint)
        old = Match.objects.get()
        self.assertIsNotNone(old.started_at)
        self.assertIsNone(old.result)
        url = f"/api/pvp/match/{old.pk}/"
        ack = f"{url}ack/"
        self.assertEqual(a.post(ack).status_code, 409)
        # Simulate lease passage without sleeping or launching a second worker.
        Match.objects.filter(pk=old.pk).update(started_at=timezone.now() - 2 * battle.RESULT_TIMEOUT)
        self.assertEqual(a.get(url).json(), {"state": "unavailable", "match": str(old.pk)})
        self.assertEqual(outsider.post(ack).status_code, 404)
        with patch.object(battle, "invoke", wraps=real_invoke) as worker:
            self.assertEqual(b.post(endpoint).json(), {"state": "matched", "match": str(old.pk)})
            worker.assert_not_called()
        self.assertEqual(a.post(ack).json(), {"state": "not_queued"})
        old.refresh_from_db()
        self.assertEqual(old.result, {"state": "unavailable"})
        self.assertIsNone(old.first_roster)
        self.assertIsNone(old.second_roster)
        self.assertEqual(a.post(endpoint).json(), {"state": "waiting"})
        self.assertEqual(b.post(ack).json(), {"state": "not_queued"})
        new = b.post(endpoint).json()
        self.assertEqual(new["state"], "matched")
        self.assertNotEqual(new["match"], str(old.pk))
        self.assertEqual(a.get(endpoint).json(), new)
        self.assertEqual(b.post(ack).status_code, 409)
        self.assertEqual(b.get(endpoint).json(), new)
        self.assertEqual(Match.objects.count(), 2)
        old.refresh_from_db()
        self.assertEqual(old.result, {"state": "unavailable"})
        self.assertEqual(list(PlayerSave.objects.order_by("owner_id").values_list(
            "owner_id", "revision", "snapshot")), saves)

    def test_simultaneous_joins_never_double_assign(self):
        if connection.vendor == "sqlite" and "mode=memory" in str(connection.settings_dict["NAME"]):
            self.skipTest("Run with a file-backed test DB or disposable PostgreSQL.")
        QueueGate.objects.get_or_create(pk=1)
        ids=[account(f"fixture-race-{i}@example.test").pk for i in range(4)]
        barrier=Barrier(len(ids))
        def request(pk):
            close_old_connections()
            try:
                user=get_user_model().objects.get(pk=pk)
                barrier.wait(timeout=10)
                return queue.join(user)
            finally:
                close_old_connections()
        with ThreadPoolExecutor(max_workers=4) as executor:
            list(executor.map(request,ids))
        self.assertEqual(Match.objects.count(),2)
        users=[pk for pair in Match.objects.values_list("first_id","second_id") for pk in pair]
        self.assertCountEqual(users,ids)
        self.assertEqual(Ticket.objects.filter(match__isnull=False).count(),4)
