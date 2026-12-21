from unittest import TestCase

from .world_boss_combat import BOSS_ID, FIRST_MAX_HP, attack, raid_party


class WorldBossCombatTest(TestCase):
    def test_normalizes_and_rejects_noncanonical_entries(self):
        for invalid in [[], ["tank"] * 8, ["archer", 2], [{"role": "tank", "damage": 9999}]]:
            with self.assertRaises(ValueError):
                raid_party(invalid)
        self.assertEqual(raid_party(["tank", "ranged"]), ("tank", "ranged"))

    def test_graphical_footprint_and_melee_and_damage_match(self):
        result = attack(["tank", "melee", "healer", "ranged", "mage"], 44, FIRST_MAX_HP)
        self.assertGreater(result["damage"], 0)
        self.assertEqual(attack(["tank", "melee", "healer", "ranged", "mage"], 44, FIRST_MAX_HP), result)
        self.assertEqual(result["board"]["formation"][-1]["size"], 3)
        opening = result["board"]["events"][0]["vitals"][BOSS_ID]
        self.assertEqual((opening["x"], opening["y"]), (5, 1))
        self.assertEqual(result["damage"], FIRST_MAX_HP - result["board"]["events"][-1]["vitals"][BOSS_ID]["hp"])
        for event in result["board"]["events"]:
            if event.get("actor") != BOSS_ID or not event.get("damage"):
                continue
            boss, target = event["vitals"][BOSS_ID], event["vitals"][event["target"]]
            self.assertEqual(max(boss["x"] - target["x"], 0, target["x"] - boss["x"] - 2)
                             + max(boss["y"] - target["y"], 0, target["y"] - boss["y"] - 2), 1)

    def test_never_overkills_and_stops_at_death(self):
        result = attack(["ranged"], 12, 1)
        self.assertEqual(result["damage"], 1)
        self.assertEqual(result["board"]["events"][-1]["vitals"][BOSS_ID]["hp"], 0)

    def test_tagged_version_continues_after_original_round_limit(self):
        party = ["tank", "healer", "healer", "healer", "ranged", "ranged", "support"]
        legacy = attack(party, 0, 1720, FIRST_MAX_HP)
        self.assertEqual(legacy["damage"], 1719)
        self.assertEqual(len(legacy["board"]["events"]), 162)
        self.assertNotIn("outcome", legacy["board"])
        current = attack(party, 1 << 32, 1720, FIRST_MAX_HP)
        self.assertEqual((current["damage"], current["board"]["outcome"]), (1720, "boss_defeated"))
        self.assertEqual(current["board"]["encoding"], "vitals-delta-1")
        events, expanded, vitals = current["board"]["events"], [], {}
        for record in events:
            vitals = {**vitals, **record["vitals"]}
            expanded.append({**record, "vitals": vitals})
        self.assertEqual(expanded[:162], legacy["board"]["events"])
        self.assertEqual(len(expanded), 166)
        self.assertEqual(vitals[BOSS_ID]["hp"], 0)

    def test_new_work_guard_never_returns_partial_credit_or_limits_legacy(self):
        from unittest.mock import patch
        from .world_boss_combat import CombatBudgetExceeded

        with patch("vigil_lab.world_boss_combat.V2_EVENT_BUDGET", 10):
            with self.assertRaises(CombatBudgetExceeded):
                attack(["tank", "healer", "ranged"], 1 << 32, FIRST_MAX_HP)
            self.assertGreater(attack(["tank", "healer", "ranged"], 0, FIRST_MAX_HP)["damage"], 0)

    def test_unknown_seed_version_is_not_replayed_as_legacy(self):
        with self.assertRaises(ValueError):
            attack(["ranged"], 1 << 33, 1)
