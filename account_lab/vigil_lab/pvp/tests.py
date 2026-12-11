from concurrent.futures import ThreadPoolExecutor
from threading import Barrier
from unittest.mock import patch

from django.contrib.auth import get_user_model
from django.db import close_old_connections, connection
from django.test import Client, TestCase, TransactionTestCase
from django.utils import timezone

from vigil_lab.models import PlayerSave
from vigil_lab.tests import account
from . import battle, queue
from .models import Match, QueueGate, Ticket


class QueueTests(TestCase):
    @classmethod
    def setUpTestData(cls):
        cls.fixture = battle.invoke("fixture")

    def setUp(self):
        self.a, self.b, self.c = (account(f"fixture-pvp-{i}@example.test") for i in range(3))
        self.clients = [Client(), Client(), Client()]
        for c, u in zip(self.clients, [self.a, self.b, self.c]):
            c.force_login(u)
            PlayerSave.objects.create(owner=u, revision=1, snapshot={**self.fixture, "private_marker": "not-combat"})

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
        self.assertEqual(set(frozen), {"fighters", "teamwork", "favorites"})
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


class ConcurrentQueueTests(TransactionTestCase):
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
