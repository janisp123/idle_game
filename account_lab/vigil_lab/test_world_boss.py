from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timedelta, timezone
from threading import Barrier
from unittest import skipUnless
from unittest.mock import patch

from allauth.account.models import EmailAddress
from django.contrib.auth import get_user_model
from django.db import connection, connections, transaction
from django.db.models import QuerySet
from django.test import Client, TestCase, TransactionTestCase, override_settings

from .models import PlayerSave, WorldBossAttempt, WorldBossReward, WorldBossSpawn
from .world_boss import VIEW_PATH
from .world_boss_combat import BOSS_ID, V2_SEED_BIT


class Accounts:
    def make_account(self, n):
        email = f"synthetic-{n}@example.test"
        user = get_user_model().objects.create_user(username=email, email=email, password="synthetic")
        EmailAddress.objects.create(user=user, email=email, verified=True, primary=True)
        PlayerSave.objects.create(owner=user, revision=2, snapshot={"coins": 10})
        client = Client()
        client.force_login(user)
        return user, client

    def send(self, client, status, party=("tank", "melee", "ranged"), *, replay_v2=True, **extra):
        headers = {"X-Vigil-World-Replay": "vitals-delta-1"} if replay_v2 else {}
        return client.post(VIEW_PATH, {"context": status["context"], "spawn": status["spawn"],
                                       "party": party, **extra}, content_type="application/json", headers=headers)

@override_settings(ROOT_URLCONF="vigil_lab.urls", VIGIL_WORLD_BOSS=True)
class WorldBossTest(Accounts, TestCase):
    def test_daily_shared_damage_and_one_reward_on_account_reload(self):
        a, one = self.make_account(1)
        b, two = self.make_account(2)
        spectator, _ = self.make_account(3)
        boss = WorldBossSpawn.objects.create(slug="queen-ant-alpha-1", max_hp=1250, remaining_hp=1250)
        day = datetime(2026, 12, 9, 18, tzinfo=timezone.utc)
        context = one.get(VIEW_PATH).json()
        with patch("vigil_lab.world_boss.now", return_value=day):
            hit = self.send(one, context)
            self.assertEqual(hit.status_code, 200)
            result = hit.json()
            self.assertGreater(result["damage"], 0)
            self.assertEqual(self.send(one, context).json()["damage"], result["damage"])
            boss.refresh_from_db()
            self.assertEqual(boss.remaining_hp, 1250 - result["damage"])
            self.assertEqual(self.send(two, two.get(VIEW_PATH).json(), damage=1000).status_code, 400)
        with patch("vigil_lab.world_boss.now", return_value=day + timedelta(days=1)):
            for _ in range(2):
                recipient = two if _ == 0 else one
                response = self.send(recipient, recipient.get(VIEW_PATH).json())
                self.assertEqual(response.status_code, 200)
        boss.refresh_from_db()
        self.assertEqual(boss.remaining_hp, 0)
        first = one.get("/api/save/").json()
        self.assertEqual(first["snapshot"]["coins"], 510)
        self.assertEqual(first["revision"], 3)
        self.assertEqual(one.get("/api/save/").json(), first)
        self.assertEqual(two.get("/api/save/").json()["snapshot"]["coins"], 510)
        self.assertEqual(PlayerSave.objects.get(owner=spectator).snapshot["coins"], 10)

    def test_activation_replays_a_legacy_day_without_changing_shared_hp_or_credit(self):
        owner, client = self.make_account(7)
        boss = WorldBossSpawn.objects.create(slug="queen-ant-alpha-1", max_hp=80025, remaining_hp=791)
        ctx = client.get(VIEW_PATH).json()
        with (patch("vigil_lab.world_boss.V2_WRITE_ENABLED", False),
              patch("vigil_lab.world_boss.randbits", return_value=0)):
            old = self.send(client, ctx, ["healer"] * 7, replay_v2=False).json()
        self.assertEqual((old["damage"], old["hp"]), (790, 1))
        self.assertNotIn("encoding", old["board"])
        # The new client and a stale tab must read the stored party and seed.
        for capable in (True, False):
            self.assertEqual(self.send(client, ctx, replay_v2=capable).json(), old)
        attempt = WorldBossAttempt.objects.get(spawn=boss, account=owner)
        boss.refresh_from_db()
        self.assertEqual((attempt.seed, attempt.damage, boss.remaining_hp), (0, 790, 1))

    @patch("vigil_lab.world_boss.V2_WRITE_ENABLED", False)
    def test_reader_bridge_replays_tagged_attempt_without_starting_or_charging_it(self):
        owner, client = self.make_account(5)
        day = datetime(2026, 12, 21, 12, tzinfo=timezone.utc)
        boss = WorldBossSpawn.objects.create(slug="queen-ant-alpha-1", max_hp=80025, remaining_hp=0)
        party = ["healer"] * 7
        attempt = WorldBossAttempt.objects.create(spawn=boss, account=owner, day=day.date(),
                                                damage=791, starting_hp=791, seed=1 << 32, party=party)
        with patch("vigil_lab.world_boss.now", return_value=day):
            ctx = client.get(VIEW_PATH).json()
            stale = self.send(client, ctx, replay_v2=False)
            self.assertEqual((stale.status_code, stale.json()["error"]), (409, "boss_refresh_required"))
            first = self.send(client, ctx)
            self.assertEqual(first.status_code, 200)
            result = first.json()
            self.assertEqual(result["damage"], 791)
            self.assertEqual(result["board"]["encoding"], "vitals-delta-1")
            self.assertEqual(result["board"]["outcome"], "boss_defeated")
            self.assertEqual(result["board"]["events"][-1]["vitals"]["enemy:0"]["hp"], 0)
            self.assertEqual(len(result["board"]["events"]), 158)
            self.assertEqual(self.send(client, ctx).json(), result)
            with patch("vigil_lab.world_boss_combat.V2_EVENT_BUDGET", 10):
                self.assertEqual(self.send(client, ctx).status_code, 503)
        self.assertEqual(WorldBossAttempt.objects.filter(spawn=boss).count(), 1)
        attempt.refresh_from_db()
        boss.refresh_from_db()
        self.assertEqual((attempt.damage, boss.remaining_hp), (791, 0))

    def test_v2_finishes_beyond_24_rounds_and_rejected_work_is_not_charged(self):
        owner, client = self.make_account(6)
        day = datetime(2026, 12, 21, 12, tzinfo=timezone.utc)
        boss = WorldBossSpawn.objects.create(slug="queen-ant-alpha-1", max_hp=80025, remaining_hp=791)
        party = ["healer"] * 7
        with (patch("vigil_lab.world_boss.now", return_value=day),
              patch("vigil_lab.world_boss.randbits", return_value=0)):
            ctx = client.get(VIEW_PATH).json()
            stale = self.send(client, ctx, party, replay_v2=False)
            self.assertEqual(stale.status_code, 409)
            self.assertEqual(stale.json()["error"], "boss_refresh_required")
            with patch("vigil_lab.world_boss_combat.V2_EVENT_BUDGET", 10):
                out = self.send(client, ctx, party)
                self.assertEqual((out.status_code, out.json()["error"]), (503, "boss_attack_budget"))
            boss.refresh_from_db()
            self.assertEqual(boss.remaining_hp, 791)
            self.assertFalse(WorldBossAttempt.objects.filter(spawn=boss).exists())
            response = self.send(client, ctx, party)
            self.assertEqual(response.status_code, 200)
            result = response.json()
            self.assertEqual((result["damage"], result["board"]["outcome"]), (791, "boss_defeated"))
            board = result["board"]
            self.assertEqual(board["encoding"], "vitals-delta-1")
            self.assertEqual(len(board["events"]), 158)
            # The Queen acts last in each completed round before the killing blow.
            self.assertEqual(sum(e["actor"] == BOSS_ID for e in board["events"]), 29)
            self.assertEqual(board["events"][-1]["vitals"][BOSS_ID]["hp"], 0)
            self.assertEqual(self.send(client, ctx, party).json(), result)
            with patch("vigil_lab.world_boss.V2_WRITE_ENABLED", False):
                self.assertEqual(self.send(client, ctx).json(), result)
        attempt = WorldBossAttempt.objects.get(spawn=boss, account=owner)
        self.assertEqual(attempt.seed, V2_SEED_BIT)
        boss.refresh_from_db()
        self.assertEqual(boss.remaining_hp, 0)

    def test_signed_in_private_response_and_disabled_mode(self):
        self.assertEqual(Client().get(VIEW_PATH).status_code, 401)
        _, client = self.make_account(4)
        self.assertEqual(client.get(VIEW_PATH).json()["state"], "not_spawned")
        with self.settings(VIGIL_WORLD_BOSS=False):
            self.assertEqual(client.get(VIEW_PATH).status_code, 404)


@override_settings(ROOT_URLCONF="vigil_lab.urls", VIGIL_WORLD_BOSS=True)
class WorldBossSnapshotTest(Accounts, TransactionTestCase):
    def test_killing_attempt_between_spawn_and_receipt_reads(self):
        from .world_boss_combat import attack

        owner, left = self.make_account(1)
        right = Client()
        right.force_login(owner)
        boss = WorldBossSpawn.objects.create(slug="queen-ant-alpha-1", max_hp=80025, remaining_hp=791)
        day = datetime(2026, 12, 21, 12, tzinfo=timezone.utc)
        a, b = [client.get(VIEW_PATH).json() for client in (left, right)]
        first = QuerySet.first
        snapshots, winner = [], []

        def finish_right():
            self.assertFalse(connection.in_atomic_block)
            response = self.send(right, b, ["healer"] * 7)
            self.assertEqual(response.status_code, 200)
            winner.append(response.json())

        def interleave(query):
            row = first(query)
            if query.model is WorldBossSpawn and not snapshots:
                snapshots.append((row.remaining_hp, query.query.select_for_update))
                # In autocommit B kills the boss before A reads its receipt.
                # With the lock, B runs immediately after A releases it.
                transaction.on_commit(finish_right)
            return row

        def unlocked_attack(*args):
            self.assertFalse(connection.in_atomic_block)
            return attack(*args)

        with (patch("vigil_lab.world_boss.now", return_value=day),
              patch("vigil_lab.world_boss.randbits", return_value=0),
              patch("vigil_lab.world_boss.attack", unlocked_attack),
              patch.object(QuerySet, "first", interleave)):
            response = self.send(left, a, ["melee"])
            self.assertEqual(response.status_code, 200)
            receipt = response.json()
            self.assertEqual(receipt["board"]["outcome"], "boss_defeated")
            self.assertEqual((receipt["hp"], receipt["state"], receipt["reward"]), (0, "defeated", "ready"))
            self.assertEqual(winner, [receipt])
            self.assertEqual(snapshots, [(791, True)])
            self.assertEqual(self.send(left, a).json(), receipt)
        attempt = WorldBossAttempt.objects.get(spawn=boss, account=owner)
        self.assertEqual((attempt.starting_hp, attempt.damage, attempt.seed), (791, 791, V2_SEED_BIT))
        self.assertEqual(attempt.party, ["healer"] * 7)
        for client in (left, right):
            saved = client.get("/api/save/").json()
            self.assertEqual((saved["revision"], saved["snapshot"]["coins"]), (3, 510))
        self.assertEqual(WorldBossReward.objects.filter(spawn=boss, account=owner).count(), 1)


@skipUnless(connection.vendor == "postgresql", "requires disposable PostgreSQL")
@override_settings(ROOT_URLCONF="vigil_lab.urls", VIGIL_WORLD_BOSS=True)
class WorldBossRaceTest(Accounts, TransactionTestCase):
    @patch("vigil_lab.world_boss.V2_WRITE_ENABLED", False)
    def test_two_devices_share_one_attack_and_one_reward(self):
        self.check_two_devices(version2=False)

    def test_v2_two_devices_still_share_one_attack_and_one_reward(self):
        self.check_two_devices(version2=True)

    def check_two_devices(self, *, version2):
        owner, left = self.make_account(1)
        right = Client()
        right.force_login(owner)
        boss = WorldBossSpawn.objects.create(slug="queen-ant-alpha-1", max_hp=200, remaining_hp=200)
        contexts = [c.get(VIEW_PATH).json() for c in (left, right)]

        def simultaneous(fn):
            barrier = Barrier(2, timeout=6)

            def call(client, ctx):
                try:
                    barrier.wait()
                    return fn(client, ctx).json()
                finally:
                    connections.close_all()

            with ThreadPoolExecutor(max_workers=2) as pool:
                tasks = [pool.submit(call, c, ctx) for c, ctx in zip((left, right), contexts)]
                return [task.result(timeout=15) for task in tasks]

        receipts = simultaneous(self.send)
        self.assertEqual(receipts[0], receipts[1])
        self.assertEqual(receipts[0]["damage"], 200)
        self.assertEqual("encoding" in receipts[0]["board"], version2)
        self.assertEqual(WorldBossAttempt.objects.filter(spawn=boss).count(), 1)
        saves = simultaneous(lambda client, _: client.get("/api/save/"))
        self.assertEqual([(s["revision"], s["snapshot"]["coins"]) for s in saves], [(3, 510)] * 2)

    def test_v2_concurrent_accounts_recompute_on_updated_shared_hp(self):
        from .world_boss_combat import attack

        a, one = self.make_account(1)
        b, two = self.make_account(2)
        start = 1720
        boss = WorldBossSpawn.objects.create(slug="queen-ant-alpha-1", max_hp=start, remaining_hp=start)
        contexts = [one.get(VIEW_PATH).json(), two.get(VIEW_PATH).json()]
        barrier = Barrier(2, timeout=6)

        def simulate(party, seed, hp, maximum):
            if hp == start:
                barrier.wait()
            return attack(party, seed, hp, maximum)

        def call(client, ctx):
            try:
                response = self.send(client, ctx, ("melee",))
                return response.status_code, response.json()
            finally:
                connections.close_all()

        with (patch("vigil_lab.world_boss.randbits", return_value=0),
              patch("vigil_lab.world_boss.attack", side_effect=simulate)):
            with ThreadPoolExecutor(max_workers=2) as pool:
                tasks = [pool.submit(call, c, ctx) for c, ctx in zip((one, two), contexts)]
                receipts = [task.result(timeout=15) for task in tasks]
        self.assertEqual([status for status, _ in receipts], [200, 200])
        attempts = list(WorldBossAttempt.objects.filter(spawn=boss).order_by("-starting_hp"))
        self.assertEqual({row.account_id for row in attempts}, {a.pk, b.pk})
        self.assertGreater(attempts[0].damage, 0)
        self.assertGreater(attempts[1].damage, 0)
        self.assertEqual([row.starting_hp for row in attempts], [start, start - attempts[0].damage])
        boss.refresh_from_db()
        self.assertEqual(boss.remaining_hp + sum(row.damage for row in attempts), start)
