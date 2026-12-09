from datetime import datetime, timezone as utc
from unittest.mock import patch

from allauth.account.models import EmailAddress
from django.contrib.auth import get_user_model
from django.test import Client, TestCase, override_settings
from django.urls import reverse

from vigil_clans.models import Clan, ClanMember
from vigil_lab.player_names import claim_player_name

from .models import Entry, Match

TEAM = ["oathkeeper", "longshot", "lifekeeper"]


class RankedPreviewTests(TestCase):
    def person(self, name):
        user = get_user_model().objects.create_user(username=name, email=f"{name}@example.test")
        EmailAddress.objects.update_or_create(user=user, email=user.email, defaults={"verified": True, "primary": True})
        claim_player_name(user.pk, name)
        return user

    def enroll(self, user, mode="solo"):
        self.client.force_login(user)
        values = {"classes": TEAM} if mode == "solo" else {}
        return self.client.post(reverse("vigil_ranked:enroll", args=[mode]), values)

    def test_solo_can_challenge_an_offline_verified_real_player_without_reopening_twice(self):
        defender, attacker = self.person("Defender"), self.person("Attacker")
        self.assertEqual(self.enroll(defender).status_code, 302)
        self.assertEqual(self.enroll(attacker).status_code, 302)
        target = Entry.objects.get(account=defender)
        path = reverse("vigil_ranked:challenge", args=["solo", target.pk])
        self.assertEqual(self.client.get(path).status_code, 405)
        data = {"request_key": "test-key"}
        one = self.client.post(path, data, follow=True)
        self.assertContains(one, "Last challenge")
        m = Match.objects.get()
        self.assertEqual(m.attacker.account_id, attacker.id)
        self.assertIn(m.outcome, ["victory", "defeat", "double_death"])
        self.assertContains(self.client.post(path, data, follow=True), "Last challenge")
        self.assertEqual(Match.objects.count(), 1)
        self.assertNotContains(one, defender.email)
        self.assertEqual(self.client.post(reverse("vigil_ranked:challenge", args=["solo", 999]), data).status_code, 404)

    def test_solo_ten_clan_three_leader_only_and_rank_swap(self):
        alpha, beta, regular = self.person("Alpha"), self.person("Beta"), self.person("Regular")
        for u in (alpha,beta,regular):
            self.enroll(u)
        a = Clan.objects.create(owner=alpha, name="First")
        b = Clan.objects.create(owner=beta, name="Second")
        ClanMember.objects.create(clan=a, account=alpha)
        ClanMember.objects.create(clan=b, account=beta)
        ClanMember.objects.create(clan=b, account=regular)
        self.enroll(alpha, "clan")
        self.enroll(beta, "clan")
        target = Entry.objects.get(clan=a)
        path = reverse("vigil_ranked:challenge", args=["clan", target.pk])
        self.client.force_login(regular)
        self.assertEqual(self.client.post(path, {"request_key": "not-owner"}).status_code, 403)
        self.client.force_login(beta)
        when = datetime(2026, 12, 9, 23, 59, tzinfo=utc.utc)
        with patch("vigil_ranked.service.resolve", return_value="victory"), patch("vigil_ranked.service.now", return_value=when):
            for i in range(3):
                self.assertEqual(self.client.post(path, {"request_key": f"clan-{i}"}).status_code, 302)
            self.assertContains(self.client.post(path, {"request_key":"clan-3"}, follow=True), "Daily attack limit reached")
            self.assertEqual(Entry.objects.get(clan=b).rank, 1)
            self.assertEqual(Entry.objects.get(clan=a).rank, 2)
            solo = reverse("vigil_ranked:challenge", args=["solo", Entry.objects.get(account=alpha).pk])
            for i in range(10):
                self.assertEqual(self.client.post(solo, {"request_key": f"solo-{i}"}).status_code, 302)
            self.assertContains(self.client.post(solo, {"request_key": "solo-10"}, follow=True), "Daily attack limit reached")
        self.assertEqual(Match.objects.filter(ladder_id="solo").count(), 10)
        self.assertEqual(Match.objects.filter(ladder_id="clan").count(), 3)
        new_day = datetime(2026, 12, 10, 0, 0, tzinfo=utc.utc)
        self.client.force_login(alpha)
        back = reverse("vigil_ranked:challenge", args=["clan", Entry.objects.get(clan=b).pk])
        with patch("vigil_ranked.service.resolve", return_value="defeat"), patch("vigil_ranked.service.now", return_value=when):
            self.assertEqual(self.client.post(back, {"request_key":"first-defense"}).status_code, 302)
        with patch("vigil_ranked.service.resolve", return_value="double_death"), patch("vigil_ranked.service.now", return_value=new_day):
            self.client.force_login(beta)
            self.assertContains(self.client.post(path, {"request_key":"next-day"}, follow=True), "Last challenge: Draw")
        self.assertEqual(Entry.objects.get(clan=b).rank, 1)

    def test_actual_clan_worker_matches_frozen_lineups(self):
        alpha, beta = self.person("ChiefA"), self.person("ChiefB")
        for u in (alpha,beta):
            self.enroll(u)
        a = Clan.objects.create(owner=alpha, name="Red")
        b = Clan.objects.create(owner=beta, name="Blue")
        ClanMember.objects.create(clan=a, account=alpha)
        ClanMember.objects.create(clan=b, account=beta)
        self.enroll(alpha, "clan")
        self.enroll(beta, "clan")
        path = reverse("vigil_ranked:challenge", args=["clan", Entry.objects.get(clan=a).pk])
        got = self.client.post(path, {"request_key":"war"}, follow=True)
        self.assertContains(got, "Last challenge")
        self.assertEqual(Match.objects.get().ladder_id, "clan")
        self.assertEqual(Match.objects.get().attacker.clan_id, b.id)

    def test_worker_failure_spends_nothing_and_mismatched_retry_is_rejected(self):
        u, v, w = [self.person(n) for n in ("PlayerA","PlayerB","PlayerC")]
        for x in (u,v,w):
            self.enroll(x)
        self.client.force_login(u)
        targets = [reverse("vigil_ranked:challenge", args=["solo", Entry.objects.get(account=x).pk]) for x in (v,w)]
        with patch("vigil_ranked.service.resolve", return_value="invalid"):
            self.assertContains(self.client.post(targets[0], {"request_key":"retry"}, follow=True), "did not finish")
        self.assertEqual(Match.objects.count(), 0)
        with patch("vigil_ranked.service.resolve", return_value="victory"):
            self.client.post(targets[0], {"request_key":"retry"})
            self.assertContains(self.client.post(targets[1], {"request_key":"retry"}, follow=True), "another opponent")
        self.assertEqual(Match.objects.count(), 1)

    @override_settings(ROOT_URLCONF="vigil_lab.public_urls")
    def test_ranked_routes_are_not_in_public_urls(self):
        self.assertEqual(self.client.get("/ranked-lab/solo/").status_code, 404)

    def test_posts_require_csrf_and_invalid_input_does_not_enroll(self):
        u = self.person("Guard")
        secure = Client(enforce_csrf_checks=True)
        secure.force_login(u)
        path=reverse("vigil_ranked:enroll", args=["solo"])
        self.assertEqual(secure.post(path, {"classes":TEAM}).status_code, 403)
        self.client.force_login(u)
        self.assertContains(self.client.post(path, {"classes":["not-a-class"]}, follow=True), "Invalid lineup")
        self.assertFalse(Entry.objects.exists())
