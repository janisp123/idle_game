from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timedelta, timezone
from threading import Barrier
from unittest import skipUnless
from unittest.mock import patch

from allauth.account.models import EmailAddress
from django.contrib.auth import get_user_model
from django.db import connection, connections
from django.test import Client, TestCase, TransactionTestCase, override_settings

from .models import PlayerSave, WorldBossAttempt, WorldBossSpawn
from .world_boss import VIEW_PATH


class Accounts:
    def make_account(self, n):
        email = f"synthetic-{n}@example.test"
        user = get_user_model().objects.create_user(username=email, email=email, password="synthetic")
        EmailAddress.objects.create(user=user, email=email, verified=True, primary=True)
        PlayerSave.objects.create(owner=user, revision=2, snapshot={"coins": 10})
        client = Client()
        client.force_login(user)
        return user, client

    def send(self, client, status, party=("tank", "melee", "ranged"), **extra):
        return client.post(VIEW_PATH, {"context": status["context"], "spawn": status["spawn"],
                                       "party": party, **extra}, content_type="application/json")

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

    def test_signed_in_private_response_and_disabled_mode(self):
        self.assertEqual(Client().get(VIEW_PATH).status_code, 401)
        _, client = self.make_account(4)
        self.assertEqual(client.get(VIEW_PATH).json()["state"], "not_spawned")
        with self.settings(VIGIL_WORLD_BOSS=False):
            self.assertEqual(client.get(VIEW_PATH).status_code, 404)


@skipUnless(connection.vendor == "postgresql", "requires disposable PostgreSQL")
@override_settings(ROOT_URLCONF="vigil_lab.urls", VIGIL_WORLD_BOSS=True)
class WorldBossRaceTest(Accounts, TransactionTestCase):
    def test_two_devices_share_one_attack_and_one_reward(self):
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
        self.assertEqual(WorldBossAttempt.objects.filter(spawn=boss).count(), 1)
        saves = simultaneous(lambda client, _: client.get("/api/save/"))
        self.assertEqual([(s["revision"], s["snapshot"]["coins"]) for s in saves], [(3, 510)] * 2)
