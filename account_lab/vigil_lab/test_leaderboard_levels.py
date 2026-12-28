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

    def test_reset_drops_the_old_level_and_farming_totals_never_set_rank(self):
        save = {
            "arenaOnly": True, "managerVersion": 5,
            "farmSession": {"kills": 9000},
            "battleGroup": {
                f"member{i}": {"recruitment": {"active": i == 1, "level": 1, "xp": 0}}
                for i in range(1, 8)
            },
        }
        original = deepcopy(save)
        original["battleGroup"]["member1"]["recruitment"]["level"] = 48
        self.assertEqual(highest_character_level(original), 48)
        self.assertEqual(highest_character_level(save), 1)
        self.assertIsNone(highest_character_level(None))
