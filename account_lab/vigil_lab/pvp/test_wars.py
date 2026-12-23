"""Public clan challenges in the disposable two-app configuration."""
from datetime import timedelta
from unittest import skipUnless
from unittest.mock import patch
from uuid import uuid4

from django.apps import apps
from django.test import Client, TestCase, override_settings
from django.utils import timezone

from vigil_lab.arena_points import CLAN_POINTS_KEY, POINTS_KEY, clan_points, stamp, visible_save
from vigil_lab.models import PlayerSave, PublicPlayerName
from vigil_lab.tests import account
from . import battle, retention
from .models import Match, QueueGate, Ticket

URL = "/api/pvp/clan-attack/"


# The ordinary account lab discovers these tests without the optional clan
# schema. The two-app CI job runs the full suite against both installed apps.
war_apps = apps.is_installed("vigil_clans") and apps.is_installed("vigil_lab.pvp")
if war_apps:
    from vigil_clans.models import Clan, ClanMember
    from . import wars


@skipUnless(war_apps, "Requires the disposable clan and PvP apps")
class WarTests(TestCase):
    @classmethod
    def setUpTestData(cls):
        QueueGate.objects.get_or_create(pk=1)
        cls.fixture = {**battle.invoke("fixture"), "private_marker": "do-not-export"}
        cls.users = []
        for i in range(7):
            user = account(f"war-{i}@example.test")
            cls.users.append(user)
            name = f"Fighter{i}"
            PublicPlayerName.objects.create(account=user, display_name=name, canonical_name=name.lower())
            PlayerSave.objects.create(owner=user, revision=1, snapshot={
                **cls.fixture, POINTS_KEY: stamp(user.pk, 1019)})
            if i in (0, 4):
                clan = Clan.objects.create(name="Red" if i == 0 else "Blue", owner=user, world_boss_xp=29)
            if i != 6:
                ClanMember.objects.create(clan=clan, account=user, player_name="LegacyPrivate",
                                          role={1: "officer", 2: "general"}.get(i, "member"))
        cls.red = Clan.objects.get(name="Red")
        cls.blue = Clan.objects.get(name="Blue")

    def setUp(self):
        self.client.force_login(self.users[0])
        self.body = {"opponent": "Blue", "request_id": str(uuid4())}
        self.launch = battle.invoke

    def resolve(self, operation, **fields):
        self.assertEqual(operation, "war")
        self.assertEqual([len(fields[k]) for k in ("first", "second")], [4, 2])
        for team in fields["first"] + fields["second"]:
            self.assertNotIn(POINTS_KEY, team)
            self.assertNotIn(CLAN_POINTS_KEY, team)
        with override_settings(VIGIL_PUBLIC_PVP=False):
            return self.launch(operation, **fields)

    def send(self, **fields):
        with override_settings(VIGIL_PUBLIC_PVP=True):
            return self.client.post(URL, {**self.body, **fields}, content_type="application/json")

    def scores(self):
        return {r["name"]: r["points"] for r in wars.board(self.users[0].pk)["players"]}

    def test_only_leader_or_officer_can_attack_the_other_clan(self):
        self.assertEqual(self.client.post(URL, self.body, content_type="application/json").status_code, 404)
        with override_settings(VIGIL_PUBLIC_PVP=True):
            self.assertEqual(Client().post(URL).status_code, 401)
            csrf = Client(enforce_csrf_checks=True)
            csrf.force_login(self.users[0])
            self.assertEqual(csrf.post(URL, self.body, content_type="application/json").status_code, 403)
        self.assertEqual(self.send(opponent="Red").status_code, 409)
        self.assertEqual(self.send(opponent="Missing").status_code, 404)
        for field in ("scores", "outcome", "members", "seed", "hp", "clan", "role"):
            self.assertEqual(self.send(**{field: 1}).status_code, 400)
        for i in (2, 3, 6):
            with self.subTest(i=i):
                self.client.force_login(self.users[i])
                self.assertFalse(wars.board(self.users[i].pk)["can_attack"])
                self.assertEqual(self.send().status_code, 403)
        self.assertFalse(Match.objects.exists())

    def test_officer_offline_opponent_replay_and_points_survive_cleanup(self):
        self.client.force_login(self.users[1])
        with patch.object(battle, "invoke", side_effect=self.resolve) as run, patch.object(wars, "randbits", return_value=137):
            r = self.send()
            self.assertEqual(r.status_code, 200, r.content[:120])
            self.assertEqual(self.send().json(), r.json())
            self.assertEqual(run.call_count, 1)
        self.assertNotContains(r, "LegacyPrivate")
        self.assertNotContains(r, "example.test")
        self.assertNotContains(r, "do-not-export")
        war = r.json()["battle"]
        self.assertEqual((war["legs"][0]["first"], war["legs"][0]["second"]), ("Fighter0", "Fighter4"))
        self.assertGreaterEqual(len(war["legs"]), 2)
        for a, b in zip(war["legs"], war["legs"][1:]):
            for side, field in enumerate(("first", "second")):
                if any(a["end"][side]):
                    self.assertEqual(a[field], b[field])
                    self.assertEqual(a["end"][side], b["start"][side])
                else:
                    self.assertNotEqual(a[field], b[field])
        self.assertEqual(abs(war["delta"]), 16)
        self.assertEqual(self.scores(), {"Red": 1000 + war["delta"], "Blue": 1000 - war["delta"]})
        self.assertFalse(Ticket.objects.exists())
        self.assertEqual(list(Clan.objects.values_list("world_boss_xp", flat=True)), [29, 29])
        for s in PlayerSave.objects.all():
            self.assertEqual(visible_save(s.snapshot), self.fixture)
            self.assertEqual(s.snapshot[POINTS_KEY], stamp(s.owner_id, 1019))
            self.assertEqual(s.revision, 1)
            self.assertEqual(CLAN_POINTS_KEY in s.snapshot, s.owner_id in (self.red.owner_id, self.blue.owner_id))
        self.assertEqual(self.client.get("/api/pvp/match/" + self.body["request_id"] + "/").status_code, 404)
        self.client.force_login(self.users[0])
        self.assertEqual(self.send().status_code, 409)
        Match.objects.update(created_at=timezone.now() - timedelta(hours=2))
        self.assertEqual(retention.cleanup_once()["matches"], 1)
        self.assertEqual(self.scores()["Red"], war["points"])

    def test_recheck_authority_after_combat_and_never_partially_settle(self):
        self.client.force_login(self.users[1])
        def demote(*args, **kwargs):
            result = self.resolve(*args, **kwargs)
            ClanMember.objects.filter(account=self.users[1]).update(role="member")
            return result
        with patch.object(battle, "invoke", side_effect=demote):
            self.assertEqual(self.send().status_code, 403)
        self.assertFalse(Match.objects.exists())
        self.assertEqual(self.scores(), {"Red": 1000, "Blue": 1000})

    def test_concurrent_roster_change_and_missing_founder_refuse_without_points(self):
        def leave(*args, **kwargs):
            result = self.resolve(*args, **kwargs)
            ClanMember.objects.filter(account=self.users[5]).delete()
            return result
        with patch.object(battle, "invoke", side_effect=leave):
            self.assertEqual(self.send().status_code, 409)
        PlayerSave.objects.filter(owner_id=self.blue.owner_id).delete()
        self.assertEqual(self.send().status_code, 409)
        self.blue.owner = None
        self.blue.save()
        self.assertEqual(self.send().status_code, 409)
        self.assertFalse(Match.objects.exists())

    def test_live_sync_and_solo_rank_are_preserved(self):
        def sync(*args, **kwargs):
            result = self.resolve(*args, **kwargs)
            player = self.users[0]
            snap = {**self.fixture, "coins": 33, POINTS_KEY: stamp(player.pk, 991)}
            PlayerSave.objects.filter(owner=player).update(snapshot=snap, revision=2)
            return result
        with patch.object(battle, "invoke", side_effect=sync):
            self.assertEqual(self.send().status_code, 200)
        saved = PlayerSave.objects.get(owner=self.users[0])
        self.assertEqual((saved.revision, saved.snapshot["coins"]), (2, 33))
        self.assertEqual(saved.snapshot[POINTS_KEY], stamp(self.users[0].pk, 991))
        self.assertEqual(clan_points(self.red.pk, self.red.owner_id, saved.snapshot[CLAN_POINTS_KEY]),
                         self.scores()["Red"])

    def test_reject_invalid_carry_and_worker_failure(self):
        def heal(*args, **kwargs):
            result = self.resolve(*args, **kwargs)
            second = result["legs"][1]
            side = 0 if second["first"] == 0 else 1
            second["start"][side][0] += 17
            return result
        with patch.object(battle, "invoke", side_effect=heal):
            self.assertEqual(self.send().status_code, 409)
        with patch.object(battle, "invoke", side_effect=battle.BattleUnavailable):
            self.assertEqual(self.send().status_code, 409)
        self.assertFalse(Match.objects.exists())
        self.assertEqual(self.scores(), {"Red": 1000, "Blue": 1000})

    def test_cap_ends_war_without_points(self):
        def cap(*args, **kwargs):
            result = self.resolve(*args, **kwargs)
            leg = result["legs"][0]
            leg.update(reason="simulation_limit", outcome="double_death", end=leg["start"], rounds=1024)
            return {"legs": [leg], "reason": "simulation_limit", "outcome": "double_death"}
        with patch.object(battle, "invoke", side_effect=cap):
            r = self.send()
            self.assertEqual(r.json()["battle"]["delta"], 0)
            self.assertEqual(self.scores(), {"Red": 1000, "Blue": 1000})
