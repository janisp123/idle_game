import os
import re
from unittest.mock import patch

from django.conf import settings
from django.test import Client, LiveServerTestCase
from playwright.sync_api import expect, sync_playwright

from vigil_lab.models import PlayerSave
from vigil_lab.tests import account
from . import battle
from .models import Match, QueueGate
from .worker_slot import worker_slot


class PvpBrowserTest(LiveServerTestCase):
    def test_wait_leave_match_and_play_again(self):
        QueueGate.objects.get_or_create(pk=1)
        fixture = battle.invoke("fixture")
        users = [account(f"browser-pvp-{i}@example.test") for i in range(2)]
        for u in users:
            PlayerSave.objects.create(owner=u, revision=1, snapshot=fixture)
        sessions=[]
        for u in users:
            client=Client()
            client.force_login(u)
            cookie=client.cookies[settings.SESSION_COOKIE_NAME]
            sessions.append({"name":cookie.key,"value":cookie.value,"url":self.live_server_url})
        with sync_playwright() as pw:
            if path := os.environ.get("CHROME_BIN"):
                browser = pw.chromium.launch(executable_path=path, args=["--no-sandbox"])
            else:
                browser = pw.chromium.launch()
            pages = []
            for session, width in zip(sessions, (1100, 390)):
                ctx = browser.new_context(viewport={"width":width,"height":820})
                ctx.add_cookies([session])
                page=ctx.new_page()
                page.goto(self.live_server_url+"/pvp/")
                expect(page.get_by_role("button",name="Join PvP")).to_be_visible()
                self.assertTrue(page.evaluate("document.documentElement.scrollWidth <= innerWidth"))
                pages.append(page)
            a,b=pages
            def join(page):
                page.get_by_role("button",name="Join PvP").click()
            def wait(page):
                expect(page.get_by_role("status")).to_have_text("Waiting for another player…")
            def result(page):
                expect(page.get_by_role("status")).to_have_text(re.compile(r"^(Win|Loss|Draw) · [0-9]+ rounds$"),timeout=15000)
                return page.get_by_role("status").inner_text().split(" · ")[0]
            join(a)
            wait(a)
            a.get_by_role("button",name="Leave queue").click()
            expect(a.get_by_role("status")).to_have_text("Ready to join.")
            join(a)
            wait(a)
            with patch.object(battle, "resolve_once", return_value=None):
                join(b)
                resume = b.get_by_role("button", name="Resume match")
                expect(resume).to_be_visible()
            with worker_slot():
                with b.expect_response(lambda r: r.request.method == "POST" and
                                       r.url.endswith("/api/pvp/queue/")) as refused:
                    resume.click()
                self.assertEqual(refused.value.status, 429)
                self.assertEqual(refused.value.headers.get("retry-after"), "1")
                expect(b.get_by_role("status")).to_have_text("PvP is busy. Try again shortly.")
                expect(resume).to_be_visible()
                match_state = b.evaluate("""async () => {
                  const {match} = await (await fetch('/api/pvp/queue/')).json();
                  const response = await fetch('/api/pvp/match/' + match + '/');
                  return (await response.json()).state;
                }""")
                self.assertEqual(match_state, "ready")
            observed_busy_at = b.evaluate("performance.now()")
            b.wait_for_function("previous => performance.now() >= previous + 1050", arg=observed_busy_at)
            resume.click()
            first,second=result(a),result(b)
            self.assertEqual({"Win":"Loss","Loss":"Win","Draw":"Draw"}[first],second)
            original=a.evaluate("async ()=> (await (await fetch(\x27/api/pvp/queue/\x27)).json()).match")
            a.get_by_role("button",name="Play again").click()
            wait(a)
            # Duplicate acknowledgements of the old result cannot clear a new ticket.
            stale=a.evaluate("""async id => {
              const token=document.querySelector('[name=csrfmiddlewaretoken]').value;
              return (await fetch('/api/pvp/match/'+id+'/ack/',{method:'POST',headers:{'X-CSRFToken':token}})).status;
            }""",str(original))
            self.assertEqual(stale,409)
            wait(a)
            invoke = battle.invoke

            def unavailable(operation, **fields):
                if operation == "resolve":
                    raise battle.BattleUnavailable("synthetic worker failure")
                return invoke(operation, **fields)

            with patch.object(battle, "invoke", side_effect=unavailable):
                b.get_by_role("button",name="Play again").click()
                for page in (a,b):
                    expect(page.get_by_role("status")).to_have_text("Could not finish this battle. No progress changed.")
                    expect(page.get_by_role("button", name="Play again")).to_be_visible()
            a.get_by_role("button",name="Play again").click()
            wait(a)
            b.get_by_role("button",name="Play again").click()
            result(a)
            result(b)
            replay=a.evaluate("async ()=> (await (await fetch(\x27/api/pvp/queue/\x27)).json()).match")
            self.assertNotEqual(original,replay)
            browser.close()
        self.assertEqual(Match.objects.count(),3)
        self.assertEqual([x.snapshot for x in PlayerSave.objects.order_by("owner_id")],[fixture,fixture])
        self.assertEqual(list(PlayerSave.objects.values_list("revision",flat=True)),[1,1])


class RankedBrowserTest(LiveServerTestCase):
    def test_attack_offline_party_and_read_updated_mobile_board(self):
        from django.test import override_settings
        from vigil_lab.models import PublicPlayerName
        from . import ranked

        QueueGate.objects.get_or_create(pk=1)
        fixture = battle.invoke("fixture")
        for name in ("Stone", "Leaf"):
            user = account(name.lower()+"@example.test")
            PublicPlayerName.objects.create(account=user, display_name=name, canonical_name=name.lower())
            PlayerSave.objects.create(owner=user, revision=1, snapshot=fixture)
        # Only Leaf has a session. Use the same bounded worker in lab mode.
        self.client.force_login(user)
        cookie = self.client.cookies[settings.SESSION_COOKIE_NAME]
        invoke = battle.invoke
        def local(operation, **fields):
            self.assertEqual(operation, "ranked")
            with override_settings(VIGIL_PUBLIC_PVP=False):
                return invoke(operation, **fields)
        with override_settings(VIGIL_PUBLIC_PVP=True), patch.object(battle, "invoke", side_effect=local), sync_playwright() as pw:
            path = os.environ.get("CHROME_BIN")
            browser = pw.chromium.launch(**({"executable_path": path, "args": ["--no-sandbox"]} if path else {}))
            try:
                ctx = browser.new_context(viewport={"width": 320, "height": 700})
                ctx.add_cookies([{"name": cookie.key, "value": cookie.value, "url": self.live_server_url}])
                page = ctx.new_page()
                page.goto(self.live_server_url+"/pvp/")
                action = page.get_by_role("button", name="Attack Stone")
                expect(action).to_be_visible()
                self.assertGreaterEqual(action.bounding_box()["height"], 44)
                self.assertTrue(page.evaluate("document.documentElement.scrollWidth <= innerWidth"))
                action.click()
                expect(page.locator("#arena")).to_be_visible(timeout=15000)
                expect(page.locator("#arena g").first).to_be_attached()
                if page.locator("#skip").is_visible():
                    page.locator("#skip").click()
                expect(page.locator("#outcome")).to_have_text(re.compile("^(Victory|Defeat|Draw)$"))
                expect(page.locator("#unavailable")).to_be_hidden()
                self.assertTrue(page.evaluate("document.documentElement.scrollWidth <= innerWidth"))
                page.locator("#back-rankings").click()
                expect(action).to_be_visible()
                displayed = page.locator("#points").inner_text()
            finally:
                browser.close()
        scores = ranked.board(user.pk)["players"]
        self.assertEqual(sum(row["points"] for row in scores), 2000)
        self.assertEqual(displayed, str(next(p["points"] for p in scores if p["self"])))
        self.assertEqual(Match.objects.count(), 1)
