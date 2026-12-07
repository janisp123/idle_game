from copy import deepcopy
from unittest import TestCase

from .leaderboard_levels import highest_character_level


class CharacterLevelSourceTest(TestCase):
    def test_reads_only_highest_unlocked_character_level(self):
        save = {"arenaOnly": True, "managerVersion": 5, "skills": {"fighting": {"level": 50}},
                "battleGroup": {f"member{i}": {"recruitment": {"active": i <= 3,
                    "level": (5, 11, 7)[i-1] if i <= 3 else 1, "xp": 0},
                    "classes": {"fixture": {"mastery": {"level": 49}}}}
                    for i in range(1, 8)}}
        self.assertEqual(highest_character_level(save), 11)
        for slot, update in (("member1", {"level": True}), ("member1", {"level": 51}),
                             ("member4", {"level": 50}), ("member5", {"active": True})):
            changed = deepcopy(save)
            changed["battleGroup"][slot]["recruitment"].update(update)
            self.assertIsNone(highest_character_level(changed))
        self.assertIsNone(highest_character_level({**save, "battleGroup": {}}))
        self.assertIsNone(highest_character_level({**save, "managerVersion": 4}))


from django.test import TestCase as DatabaseTestCase, override_settings

from .leaderboard_projection import PublicNameRequired, set_listing, top_character_levels
from .models import PlayerSave
from .player_names import claim_player_name
from .tests import account


def roster(level):
    return {"arenaOnly": True, "managerVersion": 5, "settledAtMs": 123, "managerClock": None,
            "battleGroup": {f"member{i}": {"recruitment": {"active": i == 1,
                "level": level if i == 1 else 1, "xp": 0}} for i in range(1, 8)}}


@override_settings(VIGIL_CHARACTER_LEVEL_BOARD=True)
class LevelProjectionTest(DatabaseTestCase):
    def test_explicit_opt_in_updates_only_after_a_current_save_and_opt_out_removes(self):
        user = account("first@example.test")
        PlayerSave.objects.create(owner=user, snapshot=roster(7))
        self.assertEqual(top_character_levels(), [])
        with self.assertRaises(PublicNameRequired):
            set_listing(user.pk, enabled=True)
        claim_player_name(user.pk, "FirstVigil")
        self.assertEqual(top_character_levels(), [])
        set_listing(user.pk, enabled=True)
        self.assertEqual(top_character_levels(), [{"name": "FirstVigil", "level": 7}])

        self.client.force_login(user)
        stamp = self.client.get("/api/save/").json()
        def put(revision, level):
            return self.client.put("/api/save/", {"context": stamp["context"], "revision": revision,
                "snapshot": roster(level)}, content_type="application/json")

        self.assertEqual(put(stamp["revision"], 9).status_code, 200)
        self.assertEqual(put(stamp["revision"], 50).status_code, 409)
        self.assertEqual(top_character_levels(), [{"name": "FirstVigil", "level": 9}])
        set_listing(user.pk, enabled=False)
        self.assertEqual(put(stamp["revision"] + 1, 10).status_code, 200)
        self.assertEqual(top_character_levels(), [])

    def test_ties_keep_listing_order_and_missing_saves_do_not_rank(self):
        first = account("first@example.test")
        second = account("second@example.test")
        for user, name in ((first, "FirstVigil"), (second, "SecondVigil")):
            claim_player_name(user.pk, name)
            set_listing(user.pk, enabled=True)
        self.assertEqual(top_character_levels(), [])
        for user in (second, first):
            PlayerSave.objects.create(owner=user, snapshot=roster(11))
            set_listing(user.pk, enabled=True)
        self.assertEqual(top_character_levels(), [
            {"name": "FirstVigil", "level": 11},
            {"name": "SecondVigil", "level": 11},
        ])
        first.delete()
        self.assertEqual(top_character_levels(), [{"name": "SecondVigil", "level": 11}])
