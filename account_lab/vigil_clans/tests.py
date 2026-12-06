from allauth.account.models import EmailAddress
from django.contrib.auth import get_user_model
from django.test import Client, TestCase
from django.urls import reverse

from vigil_lab.models import PlayerSave
from .models import Clan, ClanApplication, ClanMember


class ClanPreviewTests(TestCase):
    def account(self, username, level=None, verified=True):
        email = username + "@example.test"
        user = get_user_model().objects.create_user(username=username, email=email)
        EmailAddress.objects.update_or_create(
            user=user, email=email, defaults={"verified": verified, "primary": True},
        )
        if level is not None:
            PlayerSave.objects.create(owner=user, revision=1, snapshot={
                "arenaOnly": True, "coins": 0, "skills": {"fighting": {"level": level}},
            })
        return user

    def post_create(self, name):
        return self.client.post(reverse("vigil_clans:create"), {"name": name, "player_name": "Captain"}, follow=True)

    def test_create_at_level_ten_is_free_and_save_unchanged(self):
        alice = self.account("alice", 10)
        before = PlayerSave.objects.values().get(owner=alice)
        self.client.force_login(alice)
        page = self.client.get(reverse("vigil_clans:directory"))
        self.assertContains(page, 'id="clan-name"')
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
        alice = self.account("alicePrivate", 10)
        bob = self.account("bobPrivate", 1)
        outsider = self.account("outsiderPrivate", 1)
        self.client.force_login(alice)
        self.post_create("AshVigil")
        clan = Clan.objects.get()
        urls = {key: reverse("vigil_clans:" + key, args=[clan.pk]) for key in ("detail", "apply")}
        self.client.force_login(bob)
        self.assertContains(self.client.get(reverse("vigil_clans:directory")), "AshVigil")
        page = self.client.post(urls["apply"], {"player_name": "Scout"}, follow=True)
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
        bad = self.client.post(apply, {"player_name": scout.email}, follow=True)
        self.assertContains(bad, "Choose a public player name")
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
