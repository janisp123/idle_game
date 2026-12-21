from allauth.account.models import EmailAddress
from django.contrib.auth import get_user_model
from django.test import Client, TestCase, override_settings
from django.urls import reverse

from vigil_lab.models import PlayerSave
from vigil_lab.player_names import claim_player_name
from .models import Clan, ClanApplication, ClanBan, ClanMember


class ClanPreviewTests(TestCase):
    def account(self, username, level=None, verified=True, public_name=None):
        email = username + "@example.test"
        user = get_user_model().objects.create_user(username=username, email=email)
        EmailAddress.objects.update_or_create(
            user=user, email=email, defaults={"verified": verified, "primary": True},
        )
        if level is not None:
            PlayerSave.objects.create(owner=user, revision=1, snapshot={
                "arenaOnly": True, "coins": 0, "skills": {"fighting": {"level": level}},
            })
        if verified and public_name is not False:
            claim_player_name(user.pk, public_name or ('Vigil' + username))
        return user

    def post_create(self, name):
        return self.client.post(reverse("vigil_clans:create"), {"name": name}, follow=True)

    def test_create_at_level_ten_is_free_and_save_unchanged(self):
        alice = self.account("alice", 10)
        before = PlayerSave.objects.values().get(owner=alice)
        self.client.force_login(alice)
        page = self.client.get(reverse("vigil_clans:directory"))
        self.assertContains(page, 'id="clan-name"')
        self.assertContains(page, 'class="clan-create"')
        self.assertContains(page, 'data-vigil-theme="blue"')
        self.assertContains(page, '/lab-game/vigil-style.mjs?v=clan-style-001')
        self.assertContains(self.client.get("/lab-game/vigil-style.mjs"), "vigil-visual-style-v1")
        self.assertContains(self.post_create("AshVigil7"), "My clan: AshVigil7")
        clan = Clan.objects.get()
        self.assertEqual(clan.owner_id, alice.pk)
        self.assertEqual(ClanMember.objects.get().account_id, alice.pk)
        self.assertEqual(before, PlayerSave.objects.values().get(owner=alice))

    def test_missing_low_or_malformed_level_cannot_create(self):
        for i, level in enumerate([None, 9, "10", True]):
            with self.subTest(level=level):
                user = self.account(f"low{i}", level)
                self.client.force_login(user)
                self.assertNotContains(self.client.get(reverse("vigil_clans:directory")), 'id="clan-name"')
                self.assertContains(self.post_create("NoGateBypass"), "Reach Fighting level 10")
        self.assertEqual(Clan.objects.count(), 0)

    def test_names_are_strict_and_case_insensitive(self):
        self.client.force_login(self.account("alice", 10))
        for name in ("Ash Vigil", "Ash_Vigil", "Ash-Vigil", "Āsh", "Ash\n", " Ash", "", "a" * 25):
            with self.subTest(name=name):
                self.assertContains(self.post_create(name), "No spaces or symbols")
        self.assertContains(self.post_create("AshVigil"), "My clan: AshVigil")
        self.assertContains(self.post_create("AnotherClan"), "already in a clan")
        self.client.force_login(self.account("bob", 10))
        self.assertContains(self.post_create("ASHVIGIL"), "name is already taken")
        self.assertEqual(Clan.objects.count(), 1)

    def test_application_requires_leader_approval_and_roster_is_public_name_only(self):
        alice = self.account("alicePrivate", 10, public_name="Captain")
        bob = self.account("bobPrivate", 1, public_name="Scout")
        outsider = self.account("outsiderPrivate", 1)
        self.client.force_login(alice)
        self.post_create("AshVigil")
        clan = Clan.objects.get()
        urls = {key: reverse("vigil_clans:" + key, args=[clan.pk]) for key in ("detail", "apply")}
        self.client.force_login(bob)
        self.assertContains(self.client.get(reverse("vigil_clans:directory")), "AshVigil")
        page = self.client.post(urls["apply"], {"player_name": "IgnoredAlias"}, follow=True)
        self.assertContains(page, "Your application is pending")
        self.assertFalse(ClanMember.objects.filter(account=bob).exists())
        self.assertContains(self.client.post(urls["apply"], {"player_name": "Scout"}, follow=True),
                            "already have an application pending")
        entry = ClanApplication.objects.get(account=bob)
        decide = reverse("vigil_clans:decide", args=[clan.pk, entry.pk])
        self.client.force_login(outsider)
        self.assertNotContains(self.client.get(urls["detail"]), "Scout")
        self.assertEqual(self.client.post(decide, {"decision": "accept"}).status_code, 404)
        self.client.force_login(alice)
        self.assertContains(self.client.get(urls["detail"]), "Scout")
        self.assertContains(self.client.post(decide, {"decision": "accept"}, follow=True), "Members (2)")
        self.assertFalse(ClanApplication.objects.filter(account=bob).exists())
        self.client.force_login(bob)
        page = self.client.get(urls["detail"])
        self.assertContains(page, "Scout")
        self.assertContains(page, "Captain")
        for value in (alice.email, bob.email, alice.username, bob.username):
            self.assertNotContains(page, value)
        self.assertContains(self.client.post(reverse("vigil_clans:leave"), follow=True), "left the clan")
        self.assertFalse(ClanMember.objects.filter(account=bob).exists())
        self.assertTrue(ClanMember.objects.filter(account=alice).exists())

    def test_declined_application_can_be_replaced_and_withdrawn(self):
        leader = self.account("leader", 10)
        scout = self.account("scout", 1)
        self.client.force_login(leader)
        self.post_create("AshVigil")
        clan = Clan.objects.get()
        apply = reverse("vigil_clans:apply", args=[clan.pk])
        self.client.force_login(scout)
        self.client.post(apply, {"player_name": "Scout"})
        entry = ClanApplication.objects.get(account=scout)
        decide = reverse("vigil_clans:decide", args=[clan.pk, entry.pk])
        self.client.force_login(leader)
        self.assertContains(self.client.post(decide, {"decision": "decline"}, follow=True), "Application declined")
        self.client.force_login(scout)
        self.assertContains(self.client.get(reverse("vigil_clans:detail", args=[clan.pk])), "last application was declined")
        self.client.post(apply, {"player_name": "SecondScout"})
        self.client.force_login(leader)
        self.assertContains(self.client.post(decide, {"decision": "accept"}, follow=True), "no longer pending")
        self.client.force_login(scout)
        self.assertContains(self.client.post(reverse("vigil_clans:withdraw"), follow=True), "Application withdrawn")
        self.assertFalse(ClanApplication.objects.exists())

    def test_mutations_require_verified_session_post_and_csrf(self):
        url = reverse("vigil_clans:create")
        self.assertEqual(self.client.post(url, {"name": "Guest"}).status_code, 302)
        self.client.force_login(self.account("unverified", 10, verified=False))
        response = self.client.post(url, {"name": "Pending"})
        self.assertRedirects(response, reverse("account_email_verification_sent"), fetch_redirect_response=False)
        self.assertFalse(Clan.objects.filter(name="Pending").exists())
        secure = Client(enforce_csrf_checks=True)
        secure.force_login(self.account("verified", 10))
        self.assertEqual(secure.get(url).status_code, 405)
        self.assertEqual(secure.post(url, {"name": "MissingToken"}).status_code, 403)
        self.assertEqual(Clan.objects.count(), 0)

    def test_account_menu_links_to_enabled_lab_only(self):
        self.client.force_login(self.account("alice", 10))
        self.assertContains(self.client.get("/account-lab/"), 'href="/clans/"')
        with self.settings(ROOT_URLCONF="vigil_lab.urls"):
            self.assertNotContains(self.client.get("/account-lab/"), 'href="/clans/"')
            self.assertEqual(self.client.get("/clans/").status_code, 404)

    def test_leader_auto_accept_modes_with_below_threshold_manual(self):
        leader = self.account("leader", 10)
        low = self.account("low", 1)
        high = self.account("high", 10)
        any_level = self.account("anylevel")
        self.client.force_login(leader)
        self.post_create("AshVigil")
        clan = Clan.objects.get()
        settings_url = reverse("vigil_clans:settings", args=[clan.pk])
        apply = reverse("vigil_clans:apply", args=[clan.pk])
        self.client.force_login(low)
        self.assertEqual(self.client.post(settings_url, {"recruitment": "any"}).status_code, 404)
        self.client.force_login(leader)
        self.assertContains(self.client.post(settings_url, {
            "recruitment": "fighting", "minimum_fighting": "0",
        }, follow=True), "Enter a whole Fighting level")
        self.assertContains(self.client.post(settings_url, {
            "recruitment": "fighting", "minimum_fighting": "10",
        }, follow=True), "Clan settings saved")
        self.client.force_login(low)
        self.assertContains(self.client.post(apply, {"player_name": "Low"}, follow=True),
                            "Your application is pending")
        self.assertFalse(ClanMember.objects.filter(account=low).exists())
        self.client.force_login(high)
        self.assertContains(self.client.post(apply, {"player_name": "High"}, follow=True),
                            "You joined the clan")
        self.assertFalse(ClanApplication.objects.filter(account=high).exists())
        self.client.force_login(leader)
        self.client.post(settings_url, {"recruitment": "any"})
        self.client.force_login(any_level)
        self.assertContains(self.client.post(apply, {"player_name": "NewPlayer"}, follow=True),
                            "You joined the clan")
        self.assertTrue(ClanApplication.objects.filter(account=low, state="pending").exists())

    def test_inactivity_prune_boundary_leader_opt_in_and_active_player(self):
        from datetime import timedelta
        from io import StringIO
        from unittest.mock import patch

        from django.core.management import call_command
        from django.utils import timezone

        now = timezone.now()
        leader = self.account("leader", 10)
        idle = self.account("idle", 1)
        active = self.account("active", 1)
        edge = self.account("edge", 1)
        signed_in = self.account("signedin", 1)
        self.client.force_login(leader)
        self.post_create("AshVigil")
        clan = Clan.objects.get()
        stale = now - timedelta(days=8)
        ClanMember.objects.filter(account=leader).update(last_seen_at=stale)
        for name, user, seen in (("Idle", idle, stale), ("Active", active, stale),
                                 ("Edge", edge, now - timedelta(days=7)), ("Signed", signed_in, stale)):
            ClanMember.objects.create(clan=clan, account=user, player_name=name, last_seen_at=seen)
        get_user_model().objects.filter(pk=signed_in.pk).update(last_login=now)
        # Reuse an existing signed-in session without updating this fixture's last_login.
        self.client.force_login(active)
        get_user_model().objects.filter(pk=active.pk).update(last_login=stale)
        presence = reverse("vigil_clans:presence")
        self.assertEqual(self.client.get(presence).status_code, 405)
        self.assertEqual(self.client.post(presence).status_code, 204)
        out = StringIO()
        with patch("vigil_clans.management.commands.prune_inactive_clan_members.timezone.now", return_value=now):
            call_command("prune_inactive_clan_members", apply=True, stdout=out)
            self.assertEqual(clan.members.count(), 5)
            self.client.force_login(leader)
            self.client.post(reverse("vigil_clans:settings", args=[clan.pk]), {
                "recruitment": "manual", "auto_remove_inactive": "1",
            })
            get_user_model().objects.filter(pk=leader.pk).update(last_login=stale)
            call_command("prune_inactive_clan_members", stdout=out)
            self.assertIn("eligible: 1", out.getvalue())
            self.assertEqual(clan.members.count(), 5)
            call_command("prune_inactive_clan_members", apply=True, stdout=out)
            self.assertFalse(ClanMember.objects.filter(account=idle).exists())
            self.assertEqual(clan.members.count(), 4)
            self.assertEqual(PlayerSave.objects.get(owner=idle).revision, 1)

    def test_account_name_is_required_and_an_unclaimed_request_cannot_supply_an_alias(self):
        leader = self.account("leader", 10)
        pending = self.account("pending", 10, public_name=False)
        self.client.force_login(leader)
        self.post_create("AshVigil")
        clan = Clan.objects.get()
        self.client.force_login(pending)
        directory = self.client.get(reverse("vigil_clans:directory"))
        self.assertContains(directory, "Set your public player name in Account")
        self.assertNotContains(directory, 'name="player_name"')
        found = self.client.post(reverse("vigil_clans:create"), {"name": "Other", "player_name": "Spoof"})
        apply = self.client.post(reverse("vigil_clans:apply", args=[clan.pk]), {"player_name": "Spoof"})
        self.assertEqual(found["Location"], "/account-lab/#accountPanel")
        self.assertEqual(apply["Location"], "/account-lab/#accountPanel")
        self.assertFalse(ClanApplication.objects.filter(account=pending).exists())
        self.assertEqual(Clan.objects.count(), 1)

    def test_management_is_off_by_default_for_ui_and_direct_posts(self):
        leader = self.account("leader", 10)
        target = self.account("fighter", 10)
        clan = Clan.objects.create(name="Protected", owner=leader)
        row = ClanMember.objects.create(clan=clan, account=target)
        self.client.force_login(leader)
        detail = reverse("vigil_clans:detail", args=[clan.pk])
        action = reverse("vigil_clans:manage_member", args=[clan.pk, row.pk])
        self.assertNotContains(self.client.get(detail), "Promote to officer")
        self.assertEqual(self.client.post(action, {"action": "officer"}).status_code, 404)
        self.assertEqual(self.client.post(action, {"action": "ban", "confirm": "yes"}).status_code, 404)
        row.refresh_from_db()
        self.assertEqual(row.role, "member")
        self.assertFalse(ClanBan.objects.filter(clan=clan, account=target).exists())

    @override_settings(VIGIL_CLAN_MANAGEMENT_WRITES=True)
    def test_leader_manage_roles_and_kick_without_touching_saves(self):
        leader = self.account("leader", 10)
        member = self.account("fighter", 10)
        outsider = self.account("outsider", 10)
        clan = Clan.objects.create(name="Protected", owner=leader)
        owner_row = ClanMember.objects.create(clan=clan, account=leader)
        row = ClanMember.objects.create(clan=clan, account=member)
        detail = reverse("vigil_clans:detail", args=[clan.pk])
        action = reverse("vigil_clans:manage_member", args=[clan.pk, row.pk])
        self.client.force_login(outsider)
        self.assertNotContains(self.client.get(detail), "Promote to officer")
        self.assertEqual(self.client.post(action, {"action": "general"}).status_code, 404)
        self.client.force_login(member)
        self.assertEqual(self.client.post(action, {"action": "kick"}).status_code, 404)
        self.client.force_login(leader)
        self.assertContains(self.client.get(detail), "Promote to officer")
        self.assertEqual(self.client.get(action).status_code, 405)
        secured = Client(enforce_csrf_checks=True)
        secured.force_login(leader)
        self.assertEqual(secured.post(action, {"action": "general"}).status_code, 403)
        self.assertContains(self.client.post(action, {"action": ["kick", "ban"], "confirm": "yes"}, follow=True), "Choose a clan member action")
        self.assertTrue(ClanMember.objects.filter(pk=row.pk, role="member").exists())
        self.client.post(action, {"action": "officer"})
        row.refresh_from_db()
        self.assertEqual(row.role, "officer")
        self.client.post(action, {"action": "general"})
        row.refresh_from_db()
        self.assertEqual(row.role, "general")
        self.client.post(action, {"action": "officer"})
        row.refresh_from_db()
        self.assertEqual(row.role, "general")
        self.assertEqual(self.client.post(reverse("vigil_clans:manage_member", args=[clan.pk, owner_row.pk]), {"action": "kick"}).status_code, 404)
        foreign = Clan.objects.create(name="Foreign", owner=outsider)
        foreign_row = ClanMember.objects.create(clan=foreign, account=outsider)
        self.assertEqual(self.client.post(reverse("vigil_clans:manage_member", args=[clan.pk, foreign_row.pk]), {"action": "kick"}).status_code, 404)
        self.assertContains(self.client.post(action, {"action": "kick"}, follow=True), "Confirm removal")
        self.assertTrue(ClanMember.objects.filter(pk=row.pk).exists())
        self.client.post(action, {"action": "kick", "confirm": "yes"})
        self.assertFalse(ClanMember.objects.filter(pk=row.pk).exists())
        self.assertEqual(PlayerSave.objects.get(owner=member).revision, 1)
        self.client.force_login(member)
        self.client.post(reverse("vigil_clans:apply", args=[clan.pk]))
        self.assertTrue(ClanApplication.objects.filter(account=member, clan=clan).exists())

    def test_seven_day_ban_blocks_this_clan_until_expiry(self):
        from datetime import timedelta
        from django.utils import timezone

        leader = self.account("leader", 10)
        target = self.account("fighter", 10)
        other = self.account("other", 10)
        clan = Clan.objects.create(name="Protected", owner=leader, recruitment=Clan.Recruitment.ANY)
        other_clan = Clan.objects.create(name="Other", owner=other, recruitment=Clan.Recruitment.MANUAL)
        row = ClanMember.objects.create(clan=clan, account=target)
        self.client.force_login(leader)
        before = timezone.now()
        url = reverse("vigil_clans:manage_member", args=[clan.pk, row.pk])
        with override_settings(VIGIL_CLAN_MANAGEMENT_WRITES=True):
            self.client.post(url, {"action": "ban", "confirm": "yes"})
        ban = ClanBan.objects.get(clan=clan, account=target)
        self.assertLessEqual(before + timedelta(days=7), ban.expires_at)
        self.assertLessEqual(ban.expires_at, timezone.now() + timedelta(days=7))
        self.assertFalse(ClanMember.objects.filter(pk=row.pk).exists())
        self.client.force_login(target)
        apply = reverse("vigil_clans:apply", args=[clan.pk])
        detail = reverse("vigil_clans:detail", args=[clan.pk])
        self.assertContains(self.client.get(detail), "You can apply again")
        self.assertNotContains(self.client.get(detail), "Apply to clan")
        self.assertContains(self.client.post(apply, follow=True), "You can apply again")
        self.assertFalse(ClanMember.objects.filter(account=target).exists())
        self.client.post(reverse("vigil_clans:apply", args=[other_clan.pk]))
        self.assertTrue(ClanApplication.objects.filter(account=target, clan=other_clan).exists())
        self.client.post(reverse("vigil_clans:withdraw"))
        pending = ClanApplication.objects.create(clan=clan, account=target, player_name="Vigilfighter")
        self.client.force_login(leader)
        self.assertContains(self.client.post(reverse("vigil_clans:decide", args=[clan.pk, pending.pk]), {"decision":"accept"}, follow=True), "temporarily banned")
        self.assertFalse(ClanMember.objects.filter(account=target).exists())
        ban.expires_at = timezone.now() - timedelta(seconds=1)
        ban.save(update_fields=["expires_at"])
        self.client.force_login(target)
        self.client.post(apply)
        self.assertTrue(ClanMember.objects.filter(clan=clan, account=target, role="member").exists())

    def test_previous_app_can_insert_a_member_after_role_migration(self):
        from django.db import connection
        from django.db.migrations.executor import MigrationExecutor

        old_apps = MigrationExecutor(connection).loader.project_state([
            ("vigil_clans", "0003_clan_auto_remove_inactive_clan_minimum_fighting_and_more"),
        ]).apps
        old_member = old_apps.get_model("vigil_clans", "ClanMember")
        leader = self.account("compatleader", 10)
        other = self.account("compatmember", 10)
        clan = Clan.objects.create(name="CompatClan", owner=leader)
        inserted = old_member.objects.create(clan_id=clan.pk, account_id=other.pk)
        self.assertEqual(ClanMember.objects.get(pk=inserted.pk).role, "member")
        self.assertEqual(PlayerSave.objects.get(owner=other).revision, 1)

    def test_my_clan_summary_is_private_and_uses_starting_level(self):
        leader = self.account("summleader", 10)
        outsider = self.account("summoutsider", 10)
        path = reverse("vigil_clans:my_clan")
        self.assertEqual(self.client.get(path).status_code, 401)
        self.client.force_login(leader)
        self.post_create("ClanSummary")
        page = self.client.get(path)
        self.assertEqual(page.json(), {"clan": {"name": "ClanSummary", "level": 1, "rank": None}})
        self.assertIn("no-store", page.headers["Cache-Control"])
        self.assertEqual(self.client.post(path).status_code, 405)
        self.client.force_login(outsider)
        self.assertEqual(self.client.get(path).json(), {"clan": None})

    def test_my_clan_summary_never_selects_another_accounts_clan(self):
        first = self.account("summfirst", 10)
        second = self.account("summsecond", 10)
        path = reverse("vigil_clans:my_clan")
        self.client.force_login(first)
        self.post_create("FirstClan")
        first_clan = Clan.objects.get(owner=first)
        self.client.force_login(second)
        self.post_create("SecondClan")
        result = self.client.get(path, {"clan_id": first_clan.pk, "account": first.pk})
        self.assertEqual(result.status_code, 200)
        self.assertEqual(result.json(), {"clan": {"name": "SecondClan", "level": 1, "rank": None}})
        self.assertIn("no-store", result.headers["Cache-Control"])

    def test_my_clan_summary_reads_ranked_ladder_when_installed(self):
        from django.apps import apps
        if not apps.is_installed("vigil_ranked"):
            self.skipTest("requires the disposable ranked candidate")
        owner = self.account("summrank", 10)
        self.client.force_login(owner)
        self.post_create("RankedSummary")
        clan = Clan.objects.get(owner=owner)
        ladder = apps.get_model("vigil_ranked", "Ladder").objects.create(mode="clan")
        entry = apps.get_model("vigil_ranked", "Entry").objects.create(ladder=ladder, clan=clan, rank=10)
        path = reverse("vigil_clans:my_clan")
        self.assertEqual(self.client.get(path).json(), {"clan":{"name":"RankedSummary","level":1,"rank":10}})
        entry.rank=11
        entry.save(update_fields=["rank"])
        self.assertEqual(self.client.get(path).json()["clan"]["rank"], 11)

    @override_settings(
        VIGIL_CLAN_BARRACKS=True, VIGIL_CLAN_BARRACKS_VERSION="linear-v1",
        VIGIL_CLAN_BARRACKS_BASE_CAP="10", VIGIL_CLAN_BARRACKS_XP_STEP="10",
    )
    def test_barracks_full_approval_stays_pending_and_next_level_admits(self):
        leader = self.account("barracksleader", 10)
        clan = Clan.objects.create(name="BarracksTest", owner=leader, world_boss_xp=9)
        ClanMember.objects.create(clan=clan, account=leader)
        for index in range(9):
            ClanMember.objects.create(clan=clan, account=self.account(f"barracks{index}"))
        candidate = self.account("barrackscandidate")
        application = ClanApplication.objects.create(clan=clan, account=candidate)
        self.client.force_login(leader)
        url = reverse("vigil_clans:decide", args=(clan.pk, application.pk))
        self.client.post(url, {"decision": "accept"})
        self.assertEqual(clan.members.count(), 10)
        self.assertEqual(ClanApplication.objects.get(pk=application.pk).state, ClanApplication.State.PENDING)
        self.assertEqual(self.client.get(reverse("vigil_clans:my_clan")).json()["clan"]["memberCapacity"], 10)
        Clan.objects.filter(pk=clan.pk).update(world_boss_xp=10)
        self.client.post(url, {"decision": "accept"})
        self.assertEqual(clan.members.count(), 11)
        summary = self.client.get(reverse("vigil_clans:my_clan")).json()["clan"]
        self.assertEqual((summary["level"], summary["barracksLevel"], summary["memberCapacity"]), (2, 1, 15))

    @override_settings(
        VIGIL_CLAN_BARRACKS=True, VIGIL_CLAN_BARRACKS_VERSION="linear-v1",
        VIGIL_CLAN_BARRACKS_BASE_CAP="10", VIGIL_CLAN_BARRACKS_XP_STEP="10",
    )
    def test_barracks_auto_join_respects_cap_without_evicting_existing_members(self):
        leader = self.account("autobarracks", 10)
        clan = Clan.objects.create(name="BarracksAuto", owner=leader, world_boss_xp=9,
                                   recruitment=Clan.Recruitment.ANY)
        ClanMember.objects.create(clan=clan, account=leader)
        for index in range(10):
            ClanMember.objects.create(clan=clan, account=self.account(f"existing{index}"))
        candidate = self.account("autocandidate")
        self.client.force_login(candidate)
        url = reverse("vigil_clans:apply", args=(clan.pk,))
        self.assertContains(self.client.post(url, follow=True), "This clan is full.")
        self.assertEqual(clan.members.count(), 11)
        Clan.objects.filter(pk=clan.pk).update(world_boss_xp=10)
        self.client.post(url)
        self.assertTrue(clan.members.filter(account=candidate).exists())
        summary = self.client.get(reverse("vigil_clans:my_clan")).json()["clan"]
        self.assertEqual((summary["memberCapacity"], summary["xpToNextLevel"]), (15, 10))
