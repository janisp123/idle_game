from allauth.account.models import EmailAddress
from django.contrib.auth import get_user_model
from django.test import TestCase

from .leaderboard import ranked_levels
from .models import PlayerSave, PublicPlayerName


class FightingLeaderboardTests(TestCase):
    def player(self, name, level, *, named=True, verified=True, active=True, arena=True):
        email = name.lower() + "@example.test"
        user = get_user_model().objects.create_user(username=email, email=email, is_active=active)
        EmailAddress.objects.create(user=user, email=email, primary=True, verified=verified)
        if named:
            PublicPlayerName.objects.create(account=user, display_name=name, canonical_name=name.lower())
        PlayerSave.objects.create(owner=user, revision=1, snapshot={
            "arenaOnly": arena, "skills": {"fighting": {"level": level}},
            "battleGroup": {"level": 99}, "private": "never-rendered-fixture",
        })
        return user

    def test_eligible_players_are_ranked_automatically_and_ties_are_stable(self):
        tester = self.player("UnlistedPlayer", 90, named=False)
        for name, level in (("Zulu", 40), ("Alpha", 40), ("Bruiser", 60), ("Rookie", 2)):
            self.player(name, level)
        for name, level in (("TextLevel", "99"), ("BooleanLevel", True), ("NegativeLevel", -1),
                            ("FractionLevel", 99.5), ("HugeLevel", 2**53), ("ArrayLevel", [99])):
            self.player(name, level)
        self.player("UnverifiedName", 99, verified=False)
        self.player("DisabledName", 99, active=False)
        self.player("NonArenaName", 99, arena=False)
        self.client.force_login(tester)
        response = self.client.get("/leaderboard/")
        self.assertContains(response, "Fighting leaderboard")
        self.assertContains(response, 'rel="icon" href="/lab-game/vigil-crest.svg"')
        self.assertEqual(response.context["ranks"], [("Bruiser", 60), ("Alpha", 40), ("Zulu", 40), ("Rookie", 2)])
        self.assertContains(response, "Bruiser")
        for value in ("@example.test", "UnlistedPlayer", "UnverifiedName", "never-rendered-fixture"):
            self.assertNotContains(response, value)
        self.assertIn("no-store", response.headers["Cache-Control"])

    def test_player_remains_ranked_after_logout_without_a_write(self):
        player = self.player("OfflineFighter", 31)
        observer = self.player("Observer", 1, named=False)
        self.client.force_login(player)
        self.client.logout()
        self.assertEqual(self.client.get("/leaderboard/").status_code, 302)
        self.client.force_login(observer)
        self.assertEqual(self.client.get("/leaderboard/").context["ranks"], [("OfflineFighter", 31)])
        self.assertEqual(self.client.post("/leaderboard/").status_code, 405)
        self.assertEqual(PlayerSave.objects.get(owner=player).revision, 1)

    def test_top_five_hundred_returns_only_highest_saved_levels(self):
        for level in range(1, 503):
            self.player(f"Fighter{level:02d}", level)
        rows = ranked_levels()
        self.assertEqual(len(rows), 500)
        self.assertEqual(rows[0], ("Fighter502", 502))
        self.assertEqual(rows[-1], ("Fighter03", 3))
