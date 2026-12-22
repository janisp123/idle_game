"""Disposable attacker/defender tests. The defender never has to sign in."""
from unittest.mock import patch
from uuid import uuid4

from allauth.account.models import EmailAddress
from django.test import Client, TestCase, override_settings
from django.utils import timezone

from vigil_lab.arena_points import POINTS_KEY, points_for
from vigil_lab.models import PlayerSave, PublicPlayerName
from vigil_lab.tests import account
from . import battle, queue, ranked, retention
from .models import Match, Ticket
from .tests import pvp_app_required

URL = "/api/pvp/attack/"


@pvp_app_required
class RankedArenaTests(TestCase):
    @classmethod
    def setUpTestData(cls):
        snapshot = battle.invoke("fixture")
        cls.first, cls.second, cls.third = [account(f"team-{i}@example.test") for i in range(3)]
        for user, public in zip((cls.first, cls.second, cls.third), ("Fire", "Bolt", "Ice")):
            PublicPlayerName.objects.create(account=user, display_name=public, canonical_name=public.lower())
            PlayerSave.objects.create(owner=user, revision=1, snapshot={**snapshot, "private_marker": "do-not-export"})
        cls.saved = {**snapshot, "private_marker": "do-not-export"}

    def setUp(self):
        self.client.force_login(self.first)
        self.body = {"opponent": "Bolt", "request_id": str(uuid4())}
        self.launch = battle.invoke
        def sandbox(operation, **fields):
            self.assertEqual(operation, "ranked")
            with override_settings(VIGIL_PUBLIC_PVP=False):
                return self.launch(operation, **fields)
        self.sandbox = sandbox

    def send(self, **fields):
        with override_settings(VIGIL_PUBLIC_PVP=True):
            return self.client.post(URL, {**self.body, **fields}, content_type="application/json")

    def test_scaling_underdogs_and_draws(self):
        self.assertEqual(ranked.change(1000, 1000, "victory"), 16)
        self.assertEqual(ranked.change(800, 1200, "victory"), 29)
        self.assertEqual(ranked.change(1200, 800, "victory"), 3)
        self.assertEqual(ranked.change(1200, 800, "defeat"), -29)
        self.assertEqual(ranked.change(800, 1200, "double_death"), 0)
        self.assertEqual(ranked.change(0, 1200, "defeat"), 0)
        self.assertEqual(ranked.change(1201, 1, "victory"), 1)

    def test_verified_public_board_and_no_queue(self):
        with override_settings(VIGIL_PUBLIC_PVP=True):
            page = self.client.get("/pvp/")
            self.assertContains(page, 'id="initial-board"')
            self.assertNotContains(page, "Join PvP")
            self.assertNotContains(page, "example.test")
            self.assertNotContains(page, "do-not-export")
            self.assertEqual(self.client.post("/api/pvp/queue/").status_code, 410)
            self.assertEqual(Client().post(URL).status_code, 401)
            csrf = Client(enforce_csrf_checks=True)
            csrf.force_login(self.first)
            self.assertEqual(csrf.post(URL, self.body, content_type="application/json").status_code, 403)
        self.assertEqual([x["name"] for x in ranked.board(self.first.pk)["players"]], ["Bolt", "Fire", "Ice"])
        EmailAddress.objects.filter(user=self.third).update(verified=False)
        self.assertEqual([x["name"] for x in ranked.board(self.first.pk)["players"]], ["Bolt", "Fire"])
        self.assertEqual(self.send(opponent="Ice").status_code, 404)
        self.assertEqual(self.send(opponent="Fire").status_code, 409)
        self.assertEqual(self.send(outcome="victory").status_code, 400)
        self.assertEqual(self.send(points=5555).status_code, 400)
        self.assertEqual(self.send(request_id="bad").status_code, 400)
        self.assertEqual(self.client.post(URL, self.body, content_type="application/json").status_code, 404)
        self.assertFalse(Match.objects.exists())

    def test_real_offline_battle_retry_and_cleanup(self):
        initial = self.client.get("/api/save/").json()
        with patch.object(battle, "invoke", side_effect=self.sandbox) as runner:
            response = self.send()
            self.assertEqual(response.status_code, 200, response.content[:120])
            self.assertNotContains(response, "example.test")
            self.assertNotContains(response, "do-not-export")
            result = response.json()["battle"]
            self.assertEqual(self.send().json()["battle"], result)
            self.assertEqual(self.send(opponent="Ice").status_code, 409)
            runner.assert_called_once()
        self.assertEqual(self.client.get("/api/save/").json(), initial)
        self.assertEqual(result["delta"], {"victory": 16, "defeat": -16, "double_death": 0}[result["outcome"]])
        self.assertEqual(result["opponent"], "Bolt")
        self.assertTrue(result["replay"]["units"])
        self.assertFalse(Ticket.objects.exists())
        self.assertEqual(Match.objects.count(), 1)
        self.assertEqual(self.client.get(f"/api/pvp/match/{self.body['request_id']}/").status_code, 404)
        self.client.force_login(self.third)
        self.assertEqual(self.send().status_code, 409)
        Match.objects.update(created_at=timezone.now() - 2*queue.MATCH_TTL)
        retention.cleanup_once()
        self.assertFalse(Match.objects.exists())
        self.assertEqual(ranked.board(self.first.pk), response.json()["board"])

    def test_rating_locks_current_saves_and_updates_both_once(self):
        def simulate(operation, **fields):
            # A sync that finishes during simulation must survive settlement.
            PlayerSave.objects.filter(owner=self.second).update(revision=2, snapshot={**self.saved, "coins": 111})
            return {"outcome": "victory", "reason": "knockout", "arena": "open_field", "rounds": 4,
                    "replay": dict(width=15, height=7, units=[["oathkeeper", 1, 2, 55], ["oathkeeper", 4, 2, 55]],
                                   playerCount=1, frames=[[4, 0, 1, 4, 2, 0]])}
        with patch.object(battle, "invoke", side_effect=simulate):
            result = self.send().json()
        self.assertEqual([(p["name"], p["points"], p["rank"]) for p in result["board"]["players"]],
                         [("Fire", 1016, 1), ("Ice", 1000, 2), ("Bolt", 984, 3)])
        second = PlayerSave.objects.get(owner=self.second)
        self.assertEqual((second.revision, second.snapshot["coins"]), (2, 111))
        self.assertEqual(points_for(self.second.pk, second.snapshot[POINTS_KEY]), 984)

    def test_invalid_fights_cannot_change_points(self):
        with patch.object(battle, "invoke", side_effect=battle.BattleUnavailable):
            self.assertEqual(self.send().status_code, 409)
        with patch.object(battle, "invoke", return_value={"winner": "Fire"}):
            self.assertEqual(self.send().status_code, 409)
        self.assertFalse(Match.objects.exists())
        for row in PlayerSave.objects.all():
            self.assertEqual(row.snapshot, self.saved)
