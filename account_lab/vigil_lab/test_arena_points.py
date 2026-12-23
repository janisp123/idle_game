from django.test import TestCase
from .arena_points import CLAN_POINTS_KEY, POINTS_KEY, START, clan_points, clan_stamp, points_for, stamp
from .models import PlayerSave
from .tests import account


class ArenaPointsTests(TestCase):
    def test_only_server_can_set_rank_even_with_an_old_tab(self):
        player = account("score-sync@example.test")
        self.client.force_login(player)
        state = self.client.get("/api/save/").json()
        original = dict(arenaOnly=True, managerVersion=5, settledAtMs=1234567, managerClock=None, coins=91)

        def upload():
            data = {**state, "snapshot": {**original, POINTS_KEY: stamp(player.pk, 9999)}}
            return self.client.put("/api/save/", data, content_type="application/json")

        self.assertEqual(upload().status_code, 200)
        saved = PlayerSave.objects.get(owner=player)
        self.assertEqual(saved.snapshot, original)
        state = self.client.get("/api/save/").json()
        # A defence changes only private metadata between the read and upload.
        saved.snapshot[POINTS_KEY] = stamp(player.pk, 1016)
        saved.save(update_fields=["snapshot"])
        self.assertEqual(self.client.get("/api/save/").json(), state)
        original["coins"] += 1
        self.assertEqual(upload().status_code, 200)
        saved.refresh_from_db()
        self.assertEqual(saved.revision, 2)
        self.assertEqual(points_for(player.pk, saved.snapshot[POINTS_KEY]), 1016)
        self.assertEqual(self.client.get("/api/save/").json()["snapshot"], original)
        self.assertEqual(upload().status_code, 409)

    def test_untrusted_or_cross_account_scores_are_ignored(self):
        for value in (None, {}, True, 9000, "1/9000", "é", "a" * 1000, stamp(2, 9000), stamp(1, -1)):
            self.assertEqual(points_for(1, value), START)
        self.assertEqual(points_for(1, stamp(1, 0)), 0)

    def test_pre_path_tab_cannot_load_or_overwrite_new_training(self):
        player = account("class-path@example.test")
        self.client.force_login(player)
        state = self.client.get("/api/save/").json()
        current = {"HTTP_X_VIGIL_CLASS_PATHS": "1"}
        snapshot = dict(arenaOnly=True, managerVersion=5, settledAtMs=1234567, managerClock=None,
                        coins=91, battleGroup={"member1": {"pathTraining": {"grimwarden": {"stage": 30}}}})
        data = {**state, "snapshot": snapshot}
        self.assertEqual(self.client.put("/api/save/", data, content_type="application/json").status_code, 409)
        self.assertEqual(self.client.put("/api/save/", data, content_type="application/json", **current).status_code, 200)
        self.assertEqual(self.client.get("/api/save/").status_code, 409)
        active = self.client.get("/api/save/", **current).json()
        self.assertEqual(active["snapshot"], snapshot)
        old = {**active, "snapshot": {**snapshot, "battleGroup": {}, "coins": 0}}
        self.assertEqual(self.client.put("/api/save/", old, content_type="application/json").status_code, 409)
        self.assertEqual(self.client.get("/api/save/", **current).json(), active)

    def test_clan_points_survive_legacy_sync_and_cannot_be_forged_or_moved(self):
        founder = account("founder-sync@example.test")
        self.client.force_login(founder)
        old = self.client.get("/api/save/").json()
        original = dict(arenaOnly=True, managerVersion=5, settledAtMs=1234567, managerClock=None, coins=91)
        url = "/api/save/"
        fake = clan_stamp(30, founder.pk, 9999)
        def upload():
            return self.client.put(url, {**old, "snapshot": {**original, CLAN_POINTS_KEY: fake}},
                                   content_type="application/json")
        self.assertEqual(upload().status_code, 200)
        saved = PlayerSave.objects.get(owner=founder)
        self.assertEqual(saved.snapshot, original)
        old = self.client.get(url).json()
        token = clan_stamp(30, founder.pk, 1016)
        saved.snapshot.update({CLAN_POINTS_KEY: token, POINTS_KEY: stamp(founder.pk, 984)})
        saved.save(update_fields=["snapshot"])
        self.assertEqual(old, self.client.get(url).json())
        original["coins"] += 1
        self.assertEqual(upload().status_code, 200)
        saved.refresh_from_db()
        self.assertEqual(clan_points(30, founder.pk, saved.snapshot[CLAN_POINTS_KEY]), 1016)
        self.assertEqual(points_for(founder.pk, saved.snapshot[POINTS_KEY]), 984)
        self.assertEqual(self.client.get(url).json()["snapshot"], original)
        self.assertEqual(upload().status_code, 409)
        self.assertEqual(clan_points(31, founder.pk, token), START)
        self.assertEqual(clan_points(30, founder.pk + 1, token), START)
        for value in (None, {}, "x", 9000, stamp(founder.pk, 9000), clan_stamp(30, founder.pk, -1)):
            self.assertEqual(clan_points(30, founder.pk, value), START)
