from concurrent.futures import ThreadPoolExecutor
from threading import Barrier, Event, local
from unittest import skipUnless
from datetime import datetime, timezone
from unittest.mock import patch

from django.db import connection, connections, transaction
from django.db.models import QuerySet
from django.test import Client, TestCase, TransactionTestCase, override_settings

from vigil_lab.models import PlayerSave, WorldBossAttempt, WorldBossSpawn
from vigil_lab.test_world_boss import Accounts
from vigil_lab.world_boss import VIEW_PATH
from vigil_lab.world_boss_combat import CombatBudgetExceeded

from vigil_lab.player_names import claim_player_name

from .models import Clan, ClanApplication, ClanMember


@override_settings(ROOT_URLCONF="vigil_lab.urls", VIGIL_WORLD_BOSS=True, VIGIL_WORLD_BOSS_CLAN_XP=True)
class WorldBossClanXPTest(Accounts, TestCase):
    def setUp(self):
        self.owner, self.client = self.make_account(81)
        self.clan = Clan.objects.create(name="AshAlpha", owner=self.owner)
        self.member = ClanMember.objects.create(clan=self.clan, account=self.owner)
        self.boss = WorldBossSpawn.objects.create(
            slug="queen-ant-alpha-1", max_hp=80025, remaining_hp=80025,
        )
        self.day = datetime(2026, 12, 21, 12, tzinfo=timezone.utc)
        self.context = self.client.get(VIEW_PATH).json()

    def attack(self, client=None, context=None, *, v2=True):
        with patch("vigil_lab.world_boss.now", return_value=self.day):
            return self.send(client or self.client, context or self.context, replay_v2=v2)

    def test_one_xp_for_a_new_attempt_only_and_no_coin_write(self):
        original = PlayerSave.objects.values("snapshot", "revision").get(owner=self.owner)
        one = self.attack()
        self.assertEqual(one.status_code, 200)
        self.assertGreater(one.json()["damage"], 0)
        self.assertEqual(self.attack().json(), one.json())
        self.clan.refresh_from_db()
        self.assertEqual(self.clan.world_boss_xp, 1)
        self.assertEqual(WorldBossAttempt.objects.count(), 1)
        self.assertEqual(PlayerSave.objects.values("snapshot", "revision").get(owner=self.owner), original)

    def test_membership_is_at_commit_and_two_members_share_the_total(self):
        from vigil_lab.world_boss_combat import attack

        other, other_client = self.make_account(82)
        other_clan = Clan.objects.create(name="OtherClan", owner=other)
        ClanMember.objects.create(clan=other_clan, account=other)

        def simulate(*args):
            ClanMember.objects.filter(pk=self.member.pk).update(clan=other_clan)
            return attack(*args)

        with patch("vigil_lab.world_boss.attack", side_effect=simulate):
            self.assertEqual(self.attack().status_code, 200)
        self.assertEqual(self.attack(other_client, other_client.get(VIEW_PATH).json()).status_code, 200)
        self.clan.refresh_from_db()
        other_clan.refresh_from_db()
        self.assertEqual((self.clan.world_boss_xp, other_clan.world_boss_xp), (0, 2))

    def test_zero_damage_and_budget_never_award(self):
        with patch("vigil_lab.world_boss.attack", side_effect=CombatBudgetExceeded):
            self.assertEqual(self.attack().status_code, 503)
        self.assertFalse(WorldBossAttempt.objects.exists())
        with patch("vigil_lab.world_boss.attack", return_value={"damage": 0, "board": {}}):
            self.assertEqual(self.attack().status_code, 200)
        self.clan.refresh_from_db()
        self.boss.refresh_from_db()
        self.assertEqual((self.clan.world_boss_xp, self.boss.remaining_hp), (0, 80025))

    def test_disabled_nonmember_and_legacy_do_not_award(self):
        with self.settings(VIGIL_WORLD_BOSS_CLAN_XP=False):
            self.assertEqual(self.attack().status_code, 200)
        with patch("vigil_lab.world_boss.V2_WRITE_ENABLED", False):
            self.assertEqual(self.attack(v2=False).status_code, 409)  # Existing tagged replay.
            other, other_client = self.make_account(83)
            ClanMember.objects.create(clan=self.clan, account=other)
            self.assertEqual(self.attack(other_client, other_client.get(VIEW_PATH).json(), v2=False).status_code, 200)
        self.member.delete()
        outsider, outsider_client = self.make_account(84)
        self.assertEqual(self.attack(outsider_client, outsider_client.get(VIEW_PATH).json()).status_code, 200)
        self.clan.refresh_from_db()
        self.assertEqual(self.clan.world_boss_xp, 0)

    def test_clan_increment_failure_rolls_back_the_attack(self):
        update = QuerySet.update

        def fail_clan_increment(query, **values):
            if query.model is Clan and "world_boss_xp" in values:
                raise RuntimeError("synthetic rollback")
            return update(query, **values)

        with patch.object(QuerySet, "update", fail_clan_increment):
            with self.assertRaisesRegex(RuntimeError, "synthetic rollback"):
                self.attack()
        self.assertFalse(WorldBossAttempt.objects.exists())
        self.clan.refresh_from_db()
        self.boss.refresh_from_db()
        self.assertEqual((self.clan.world_boss_xp, self.boss.remaining_hp), (0, 80025))

    def test_member_summary_exposes_xp_only_when_enabled(self):
        with self.settings(ROOT_URLCONF="vigil_lab.clan_lab_urls"):
            self.assertEqual(self.attack().status_code, 200)
            location = "/clans/mine/"
            self.assertEqual(self.client.get(location).json()["clan"]["worldBossXP"], 1)
            with self.settings(VIGIL_WORLD_BOSS_CLAN_XP=False):
                self.assertNotIn("worldBossXP", self.client.get(location).json()["clan"])
            _, outsider = self.make_account(85)
            self.assertEqual(outsider.get(location).json(), {"clan": None})

    def test_predecessor_insert_can_omit_the_column(self):
        with connection.cursor() as cursor:
            cursor.execute(
                "INSERT INTO vigil_clans_clan (name, recruitment, auto_remove_inactive) VALUES (%s, %s, %s)",
                ["Predecessor", "manual", False],
            )
        self.assertEqual(Clan.objects.get(name="Predecessor").world_boss_xp, 0)

@skipUnless(connection.vendor == "postgresql", "requires disposable PostgreSQL")
@override_settings(ROOT_URLCONF="vigil_lab.urls", VIGIL_WORLD_BOSS=True, VIGIL_WORLD_BOSS_CLAN_XP=True)
class WorldBossClanXPPostgresTest(Accounts, TransactionTestCase):
    def parallel_attempts(self, same_account, starting_xp=0):
        from vigil_lab.world_boss_combat import attack

        owner, left = self.make_account(91)
        if same_account:
            right = Client()
            right.force_login(owner)
            other = owner
        else:
            other, right = self.make_account(92)
        clan = Clan.objects.create(name="Concurrent", owner=owner, world_boss_xp=starting_xp)
        for account in {owner, other}:
            ClanMember.objects.create(clan=clan, account=account)
        boss = WorldBossSpawn.objects.create(slug="queen-ant-alpha-1", max_hp=80025, remaining_hp=80025)
        clients = [left, right]
        contexts = [client.get(VIEW_PATH).json() for client in clients]
        barrier, seen = Barrier(2, timeout=8), local()

        def simultaneous_simulation(*args):
            if not getattr(seen, "first", False):
                seen.first = True
                self.assertEqual(args[2], 80025)
                barrier.wait()
            return attack(*args)

        def post(client, ctx):
            try:
                response = self.send(client, ctx)
                return response.status_code, response.json()
            finally:
                connections.close_all()

        day = datetime(2026, 12, 21, 12, tzinfo=timezone.utc)
        with (patch("vigil_lab.world_boss.now", return_value=day),
              patch("vigil_lab.world_boss.randbits", return_value=0),
              patch("vigil_lab.world_boss.attack", side_effect=simultaneous_simulation)):
            with ThreadPoolExecutor(max_workers=2) as pool:
                tasks = [pool.submit(post, client, ctx) for client, ctx in zip(clients, contexts)]
                receipts = [task.result(timeout=12) for task in tasks]
        self.assertTrue(all(code == 200 and result["damage"] > 0 for code, result in receipts))
        if same_account:
            self.assertEqual(receipts[0], receipts[1])
        clan.refresh_from_db()
        boss.refresh_from_db()
        attempts = list(WorldBossAttempt.objects.filter(spawn=boss))
        self.assertEqual(len(attempts), 1 if same_account else 2)
        self.assertEqual(clan.world_boss_xp, starting_xp + len(attempts))
        self.assertEqual(boss.remaining_hp, 80025 - sum(row.damage for row in attempts))
        return clan

    def test_membership_leave_serializes_before_clan_credit(self):
        owner, client = self.make_account(93)
        founder, _ = self.make_account(94)
        clan = Clan.objects.create(name="Leaving", owner=founder)
        ClanMember.objects.create(clan=clan, account=owner)
        leaving_client = Client()
        leaving_client.force_login(owner)
        boss = WorldBossSpawn.objects.create(slug="queen-ant-alpha-1", max_hp=80025, remaining_hp=80025)
        ctx = client.get(VIEW_PATH).json()
        account_lock_attempted = Event()
        account_table = owner._meta.db_table

        def trace(execute, sql, params, many, ctx):
            if "FOR NO KEY UPDATE" in sql and account_table in sql:
                account_lock_attempted.set()
            return execute(sql, params, many, ctx)

        def post():
            try:
                database = connections["default"]
                with database.cursor() as cursor:
                    cursor.execute("SET lock_timeout = '8s'")
                    cursor.execute("SET statement_timeout = '10s'")
                with database.execute_wrapper(trace):
                    response = self.send(client, ctx)
                    return response.status_code, response.json()
            finally:
                connections.close_all()

        day = datetime(2026, 12, 21, 12, tzinfo=timezone.utc)
        with (self.settings(ROOT_URLCONF="vigil_lab.clan_lab_urls"),
              patch("vigil_lab.world_boss.now", return_value=day),
              patch("vigil_lab.world_boss.randbits", return_value=0),
              ThreadPoolExecutor(max_workers=1) as pool):
            # Run the real leave handler for a regular member and hold its
            # outer transaction until the World Boss award reaches the lock.
            with transaction.atomic():
                departure = leaving_client.post("/clans/leave/")
                self.assertEqual((departure.status_code, departure.headers["Location"]), (302, "/clans/"))
                self.assertFalse(ClanMember.objects.filter(account=owner).exists())
                task = pool.submit(post)
                if not account_lock_attempted.wait(timeout=8):
                    if task.done():
                        code, _ = task.result()
                        self.fail(f"World Boss request returned HTTP {code} before reaching the account lock")
                    self.fail("World Boss request did not reach the account lock")
                self.assertFalse(task.done())
            code, result = task.result(timeout=12)
        self.assertEqual(code, 200)
        self.assertGreater(result["damage"], 0)
        self.assertFalse(ClanMember.objects.filter(account=owner).exists())
        self.assertEqual(WorldBossAttempt.objects.filter(spawn=boss, account=owner).count(), 1)
        clan.refresh_from_db()
        self.assertEqual(clan.world_boss_xp, 0)

    def test_duplicate_account_awards_once(self):
        self.parallel_attempts(same_account=True)

    def test_two_accounts_do_not_lose_an_increment(self):
        self.parallel_attempts(same_account=False)


    @override_settings(
        ROOT_URLCONF="vigil_lab.clan_lab_urls", VIGIL_CLAN_BARRACKS=True,
        VIGIL_CLAN_BARRACKS_VERSION="linear-v1", VIGIL_CLAN_BARRACKS_BASE_CAP="10",
        VIGIL_CLAN_BARRACKS_XP_STEP="10",
    )
    def test_two_awards_cross_barracks_threshold_once(self):
        clan = self.parallel_attempts(False, starting_xp=9)
        client = Client()
        client.force_login(clan.owner)
        summary = client.get("/clans/mine/").json()["clan"]
        self.assertEqual(
            (summary["worldBossXP"], summary["level"], summary["barracksLevel"],
             summary["memberCapacity"], summary["xpToNextLevel"]),
            (11, 2, 1, 15, 9),
        )

    @override_settings(
        ROOT_URLCONF="vigil_lab.clan_lab_urls", VIGIL_CLAN_BARRACKS=True,
        VIGIL_CLAN_BARRACKS_VERSION="linear-v1", VIGIL_CLAN_BARRACKS_BASE_CAP="10",
        VIGIL_CLAN_BARRACKS_XP_STEP="10",
    )
    def test_last_slot_auto_join_contends_with_manual_approval(self):
        leader, leader_client = self.make_account(301)
        applicant, applicant_client = self.make_account(302)
        candidate, _ = self.make_account(303)
        claim_player_name(applicant.pk, "LastSlotApplicant")
        claim_player_name(candidate.pk, "LastSlotCandidate")
        clan = Clan.objects.create(name="LastSlot", owner=leader, recruitment=Clan.Recruitment.ANY)
        ClanMember.objects.create(clan=clan, account=leader)
        for number in range(304, 312):
            member, _ = self.make_account(number)
            ClanMember.objects.create(clan=clan, account=member)
        self.assertEqual(clan.members.count(), 9)
        application = ClanApplication.objects.create(
            clan=clan, account=candidate, player_name="LastSlotCandidate",
        )
        barrier = Barrier(2, timeout=8)

        def post(client, path, data):
            def meet_at_clan_lock(execute, sql, params, many, ctx):
                if 'FROM "vigil_clans_clan"' in sql and "FOR UPDATE" in sql:
                    barrier.wait()
                return execute(sql, params, many, ctx)

            try:
                database = connections["default"]
                with database.cursor() as cursor:
                    cursor.execute("SET lock_timeout = '8s'")
                    cursor.execute("SET statement_timeout = '10s'")
                with database.execute_wrapper(meet_at_clan_lock):
                    return client.post(path, data).status_code
            finally:
                connections.close_all()

        with ThreadPoolExecutor(max_workers=2) as pool:
            join = pool.submit(post, applicant_client, f"/clans/{clan.pk}/apply/", {})
            approve = pool.submit(
                post, leader_client, f"/clans/{clan.pk}/applications/{application.pk}/",
                {"decision": "accept"},
            )
            self.assertEqual((join.result(timeout=12), approve.result(timeout=12)), (302, 302))
        self.assertEqual(clan.members.count(), 10)
        winners = set(clan.members.filter(account__in=[applicant, candidate]).values_list("account_id", flat=True))
        self.assertEqual(len(winners), 1)
        self.assertEqual(
            ClanApplication.objects.filter(pk=application.pk, state=ClanApplication.State.PENDING).exists(),
            applicant.pk in winners,
        )
