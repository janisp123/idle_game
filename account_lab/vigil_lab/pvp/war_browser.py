"""One real mobile challenge in the disposable account lab, with offline defenders."""
import os
from unittest.mock import patch

from django.conf import settings
from django.test import Client, LiveServerTestCase, override_settings
from playwright.sync_api import expect, sync_playwright

from vigil_clans.models import Clan, ClanMember
from vigil_lab.models import PlayerSave, PublicPlayerName
from vigil_lab.tests import account
from . import battle
from .models import Match, QueueGate


class WarBrowserTest(LiveServerTestCase):
    def test_mobile_challenge_carries_damage_and_updates_clan_standings(self):
        QueueGate.objects.get_or_create(pk=1)
        fixture = battle.invoke("fixture")
        sessions = []
        rival = "R" * 24
        for clan_name in ("Home", rival):
            for slot in (0, 1):
                name = ("Ally" if clan_name == "Home" else "Foe") + str(slot)
                user = account(name.lower() + "@example.test")
                PublicPlayerName.objects.create(account=user, display_name=name, canonical_name=name.lower())
                PlayerSave.objects.create(owner=user, revision=1, snapshot=fixture)
                if slot == 0:
                    clan = Clan.objects.create(name=clan_name, owner=user)
                ClanMember.objects.create(clan=clan, account=user, player_name=name)
                if clan_name == "Home":
                    client = Client()
                    client.force_login(user)
                    cookie = client.cookies[settings.SESSION_COOKIE_NAME]
                    sessions.append({"name": cookie.key, "value": cookie.value, "url": self.live_server_url})

        invoke = battle.invoke

        def local(operation, **fields):
            self.assertEqual(operation, "war")
            with override_settings(VIGIL_PUBLIC_PVP=False):
                return invoke(operation, **fields)

        # Exercise both sides carrying damage. Use the real local Node worker.
        with (override_settings(VIGIL_PUBLIC_PVP=True),
              patch("vigil_lab.pvp.wars.randbits", return_value=2),
              patch.object(battle, "invoke", side_effect=local), sync_playwright() as pw):
            path = os.environ.get("CHROME_BIN")
            browser = pw.chromium.launch(**({"executable_path": path, "args": ["--no-sandbox"]} if path else {}))
            try:
                def visit(cookie):
                    ctx = browser.new_context(viewport={"width": 320, "height": 700})
                    ctx.add_cookies([cookie])
                    page = ctx.new_page()
                    page.goto(self.live_server_url + "/clan-wars/")
                    return page

                member = visit(sessions[1])
                expect(member.locator("#players tr")).to_have_count(2)
                expect(member.locator("[data-opponent]")).to_have_count(0)
                expect(member.locator("#eligibility")).to_be_visible()
                member.context.close()

                page = visit(sessions[0])
                fits = "document.documentElement.scrollWidth <= innerWidth"
                action = page.get_by_role("button", name="Challenge " + rival)
                expect(action).to_be_visible()
                self.assertGreaterEqual(action.bounding_box()["height"], 44)
                self.assertTrue(page.evaluate(fits))
                # Stop the playback clock so the opening HP assertion never races a strike.
                page.clock.install(time=1770000000)
                page.clock.pause_at(1770000001)
                with page.expect_response("**/api/pvp/clan-attack/") as response:
                    action.click()
                self.assertEqual(response.value.status, 200)
                result = response.value.json()["battle"]
                legs = result["legs"]
                self.assertGreaterEqual(len(legs), 2)
                expect(page.locator("#arena")).to_be_visible(timeout=15000)
                expect(page.locator("#arena [data-fighter]").first).to_be_attached()
                self.assertTrue(page.evaluate(fits))
                page.locator("#next").click()
                expect(page.locator("#duel")).to_have_text("Duel 2 of " + str(len(legs)))
                side = 0 if legs[0]["outcome"] == "victory" else 1
                carried = sum(legs[0]["end"][side])
                self.assertGreater(carried, 0)
                self.assertLess(carried, sum(legs[0]["start"][side]))
                meter = page.locator(("#ally-hp", "#foe-hp")[side])
                self.assertEqual(meter.evaluate("el => el.value"), carried)
                self.assertEqual(meter.evaluate("el => el.max"), sum(legs[0]["start"][side]))
                # Autoplay the second duel to completion, then skip the remaining war.
                if len(legs) > 2:
                    for _ in range(32):
                        page.clock.run_for(250)
                        if page.locator("#duel").inner_text().startswith("Duel 3 "):
                            break
                    expect(page.locator("#duel")).to_have_text("Duel 3 of " + str(len(legs)))
                page.locator("#skip").click()
                expect(page.locator("#unavailable")).to_be_hidden()
                expect(page.locator("#history li")).to_have_count(len(legs))
                expect(page.locator("#history li").first).to_contain_text(str(carried) + " HP left")
                expect(page.locator("#total")).to_have_text(str(result["points"]) + " clan points")
                self.assertTrue(page.evaluate(fits))
                page.locator("#back-rankings").click()
                expect(page.locator("#points")).to_have_text(str(result["points"]))
                expect(action).to_be_visible()
            finally:
                browser.close()
        self.assertEqual(Match.objects.count(), 1)
        self.assertEqual(list(PlayerSave.objects.values_list("revision", flat=True)), [1] * 4)
