from allauth.account.models import EmailAddress
from django.contrib.auth import get_user_model
from django.db import connection
from django.test import Client, TestCase

from .leaderboard import ranked_levels
from .models import PlayerSave, PublicPlayerName


class FightingLeaderboardTests(TestCase):
    def player(self, name, level, *, show=False, verified=True, active=True, arena=True):
        email = name.lower() + "@example.test"
        user = get_user_model().objects.create_user(username=email, email=email, is_active=active)
        EmailAddress.objects.create(user=user, email=email, primary=True, verified=verified)
        PublicPlayerName.objects.create(account=user, display_name=name, canonical_name=name.lower(),
                                        fighting_board_visible=show)
        PlayerSave.objects.create(owner=user, revision=1, snapshot={
            "arenaOnly": arena, "skills": {"fighting": {"level": level}},
            "battleGroup": {"level": 99}, "private": "never-rendered-fixture",
        })
        return user

    def change_visibility(self, value, *, context=None, extra=None):
        response = self.client.get("/leaderboard/")
        token = response.context["profile_context"] if context is None else context
        return self.client.post("/leaderboard/", {
            "visibility": value, "profile_context": token, "csrfmiddlewaretoken": "test", **(extra or {}),
        })

    def test_only_opted_in_players_are_ranked_by_fighting_and_ties_are_stable(self):
        tester = self.player("UnlistedPlayer", 90)
        for name, level in (("Zulu", 40), ("Alpha", 40), ("Bruiser", 60), ("Rookie", 2)):
            self.player(name, level, show=True)
        for name, level in (("TextLevel", "99"), ("BooleanLevel", True), ("NegativeLevel", -1),
                            ("FractionLevel", 99.5), ("HugeLevel", 2**53), ("ArrayLevel", [99])):
            self.player(name, level, show=True)
        self.player("UnverifiedName", 99, show=True, verified=False)
        self.player("DisabledName", 99, show=True, active=False)
        self.player("NonArenaName", 99, show=True, arena=False)
        self.client.force_login(tester)
        response = self.client.get("/leaderboard/")
        self.assertContains(response, "Fighting leaderboard")
        self.assertEqual(response.context["ranks"], [("Bruiser", 60), ("Alpha", 40), ("Zulu", 40), ("Rookie", 2)])
        self.assertContains(response, "Bruiser")
        for value in ("@example.test", "UnlistedPlayer", "UnverifiedName", "never-rendered-fixture"):
            self.assertNotContains(response, value)
        self.assertIn("no-store", response.headers["Cache-Control"])

    def test_visibility_default_off_stale_post_rejected_and_can_remove_own_row(self):
        user = self.player("ViewerOne", 31)
        peer = self.player("OtherPlayer", 32, show=True)
        self.client.force_login(user)
        self.assertEqual(ranked_levels(), [("OtherPlayer", 32)])
        self.assertEqual(self.change_visibility("show", context="wrong").status_code, 409)
        self.assertEqual(self.change_visibility("show", extra={"user_id": peer.pk}).status_code, 400)
        self.assertEqual(self.change_visibility("show").status_code, 302)
        self.assertEqual(ranked_levels(), [("OtherPlayer", 32), ("ViewerOne", 31)])
        self.assertEqual(self.change_visibility("hide").status_code, 302)
        self.assertEqual(ranked_levels(), [("OtherPlayer", 32)])
        self.assertEqual(PlayerSave.objects.get(owner=user).revision, 1)
        self.assertEqual(Client().get("/leaderboard/").status_code, 302)

    def test_top_fifty_returns_only_highest_saved_levels(self):
        for level in range(1, 53):
            self.player(f"Fighter{level:02d}", level, show=True)
        rows = ranked_levels()
        self.assertEqual(len(rows), 50)
        self.assertEqual(rows[0], ("Fighter52", 52))
        self.assertEqual(rows[-1], ("Fighter03", 3))

    def test_previous_app_can_still_claim_name_after_schema_upgrade(self):
        email = "rollback-claim@example.test"
        user = get_user_model().objects.create_user(username=email, email=email)
        # Match the previous app's insert, which knows nothing about this column.
        with connection.cursor() as cursor:
            cursor.execute(
                "INSERT INTO vigil_lab_publicplayername "
                "(account_id, display_name, canonical_name) VALUES (%s, %s, %s)",
                (user.pk, "RollbackClaim", "rollbackclaim"),
            )
        self.assertFalse(PublicPlayerName.objects.get(account=user).fighting_board_visible)
