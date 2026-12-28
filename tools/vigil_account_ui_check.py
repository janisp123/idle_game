"""Synthetic browser journey. Run explicitly with Chromium installed."""
import json
import os
import subprocess
from datetime import datetime, timezone
from urllib.parse import urlsplit

from django.test import LiveServerTestCase
from playwright.sync_api import sync_playwright, expect

from vigil_lab.tests import PASSWORD, account


class AccountBrowserCheck(LiveServerTestCase):
    def test_mobile_browser_resumes_real_game_save(self):
        account("mobile-a@example.test")
        account("mobile-b@example.test")
        with sync_playwright() as runtime:
            kwargs = {"headless": True}
            if os.environ.get("CHROMIUM_PATH"):
                kwargs["executable_path"] = os.environ["CHROMIUM_PATH"]
            browser = runtime.chromium.launch(**kwargs)
            first = browser.new_context(viewport={"width": 1200, "height": 900})
            second = browser.new_context(**runtime.devices["Pixel 7"])

            def check_game_discord(page):
                label = page.locator(".vigil-discord > span")
                expect(label).to_have_text("Game chat and discussions")
                self.assertFalse(label.evaluate("el => Boolean(el.closest('a'))"))
                link = page.get_by_role("link", name="Game chat and discussions on Discord (opens in a new tab)", exact=True)
                expect(link).to_have_css("width", "36px")
                expect(link).to_have_css("height", "36px")
                expect(link).to_be_visible()
                expect(link).to_have_attribute("href", "https://discord.gg/uuZut99uQ4")
                expect(link).to_have_attribute("target", "_blank")
                expect(link.locator("svg")).to_be_visible()
                self.assertTrue(page.evaluate("document.documentElement.scrollWidth <= innerWidth"))

            def check_account_theme(page):
                expect(page.locator("main.vigil-auth")).to_have_css("background-color", "rgb(24, 38, 56)")
                expect(page.locator("body")).to_have_css("font-size", "18px")
                expect(page.locator('link[rel="icon"]')).to_have_attribute("href", "/lab-game/vigil-crest.svg")
                self.assertTrue(page.evaluate("document.documentElement.scrollWidth <= innerWidth"))
                button = page.get_by_role("button", name="Show password", exact=True)
                expect(button).to_have_css("min-height", "48px")

            signup_page = second.new_page()
            self.assertEqual(signup_page.goto(self.live_server_url + "/accounts/signup/").status, 200)
            check_account_theme(signup_page)
            primary = signup_page.locator('input[name="password1"]')
            confirmation = signup_page.locator('input[name="password2"]')
            primary.fill(PASSWORD)
            confirmation.fill(PASSWORD)
            expect(primary).to_have_attribute("type", "password")
            signup_page.get_by_role("button", name="Show password", exact=True).click()
            expect(primary).to_have_attribute("type", "text")
            expect(confirmation).to_have_attribute("type", "password")
            expect(primary).to_have_value(PASSWORD)
            signup_page.get_by_role("button", name="Hide password", exact=True).click()
            expect(primary).to_have_attribute("type", "password")
            signup_page.get_by_role("button", name="Show password confirmation", exact=True).click()
            expect(confirmation).to_have_attribute("type", "text")
            signup_page.close()

            def login(context, email, page=None, keep_guest=False, snooze_rules=False):
                page = page or context.new_page()
                errors, assets = [], []
                def log_response(response):
                    path = urlsplit(response.url).path
                    if response.request.resource_type == "script":
                        media = response.headers.get("content-type", "").split(";")[0]
                        if response.status >= 300 or media not in ("text/javascript", "application/javascript"):
                            assets.append((path, response.status, media))
                page.on("response", log_response)
                page.on("pageerror", lambda error: errors.append(str(error)[:250]))
                page.on("console", lambda message: errors.append(message.text[:250]) if message.type == "error" else None)
                # Prove startup sync without relying on the regular 15 s upload.
                page.add_init_script("""(() => {
                    const set = window.setInterval.bind(window);
                    window.setInterval = (fn, delay, ...args) =>
                        location.pathname === "/account-lab/" && delay === 15000 ? 0 : set(fn, delay, ...args);
                })()""")
                response = page.goto(self.live_server_url + "/accounts/login/")
                self.assertEqual(response.status, 200)
                page.locator('input[name="login"]').fill(email)
                password = page.locator('input[name="password"]')
                password.fill(PASSWORD)
                if context is second:
                    check_account_theme(page)
                    expect(password).to_have_attribute("type", "password")
                    page.get_by_role("button", name="Show password", exact=True).click()
                    expect(password).to_have_attribute("type", "text")
                    expect(password).to_have_value(PASSWORD)
                    page.get_by_role("button", name="Hide password", exact=True).click()
                    expect(password).to_have_attribute("type", "password")
                page.locator('button[type="submit"]').click()
                page.wait_for_url("**/account-lab/")
                rules = page.get_by_role("dialog", name="Fighting and upgrades")
                expect(rules).to_be_visible()
                expect(rules).to_contain_text("even while you’re offline")
                expect(rules).to_contain_text("only apply while you’re logged in")
                page.keyboard.press("Escape")
                expect(rules).to_be_visible()
                rules.get_by_role("button", name="Hide for 24 hours" if snooze_rules else "Close", exact=True).click()
                expect(rules).not_to_be_visible()
                frame = page.frame_locator("#game")
                if keep_guest:
                    expect(page.locator("#guestSaveChoice")).to_be_visible()
                    expect(page.locator(".vigil-lantern")).to_be_hidden()
                    page.get_by_role("button", name="Keep this run").click()
                else:
                    expect(page.get_by_role("button", name="Keep this run")).not_to_be_visible()
                try:
                    expect(frame.locator("[data-game-ready=true]")).to_be_attached(timeout=20000)
                    expect(frame.locator("main.manager-shell")).to_be_visible()
                except AssertionError as error:
                    self.fail(f"{error}\nSynthetic browser errors: {errors[:8]}\nScript responses: {assets[:16]}")
                return page, frame

            desktop = first.new_page()
            desktop.goto(self.live_server_url + "/")
            expect(desktop.get_by_text("Log in to save progress")).to_be_visible()
            frame = desktop.frame_locator("#game")
            expect(frame.locator("[data-game-ready=true]")).to_be_attached(timeout=20000)
            expect(frame.locator("main.manager-shell")).to_be_visible()
            expect(frame.locator("#alphaTools")).not_to_be_visible()
            expect(frame.locator(".manager-top")).not_to_be_visible()
            expect(desktop.locator(".vigil-bar")).to_be_visible()
            check_game_discord(desktop)
            # A real user action changes the existing game snapshot.
            if frame.locator("#loginReport[open]").count():
                frame.locator("#loginReportDismiss").click()
            frame.locator("#arenaPlayers button[data-arena-character=\"1\"]").click()
            alternate = frame.locator('#raceChoice button:not([aria-pressed="true"])').first
            race_id = alternate.get_attribute("data-choice")
            self.assertRegex(race_id, r"^[a-z0-9-]+$")
            choice = frame.locator(f'#raceChoice button[data-choice="{race_id}"]')
            expect(choice).to_be_visible()
            expect(choice).to_be_enabled()
            choice_text = choice.inner_text()
            choice.click()
            expect(choice).to_have_attribute("aria-pressed", "true")
            frame.get_by_role("button", name="Back", exact=True).click()
            landing = desktop.get_by_text("Log in to save progress")
            landing.click()
            desktop.get_by_role("link", name="Log in", exact=True).click()
            desktop, frame = login(first, "mobile-a@example.test", desktop, keep_guest=True)
            if frame.locator("#loginReport[open]").count():
                frame.locator("#loginReportDismiss").click()
            frame.locator("#arenaPlayers button[data-arena-character=\"1\"]").click()
            expect(frame.locator('#raceChoice button[aria-pressed="true"]')).to_have_text(choice_text)
            frame.get_by_role("button", name="Back", exact=True).click()
            expect(desktop.locator("#accountEmail")).not_to_be_visible()
            desktop.locator("#accountPanel summary").click()
            expect(desktop.locator("#accountEmail")).to_have_text("mobile-a@example.test")
            desktop.locator("#playerName").fill("GoldWarden")
            desktop.get_by_role("button", name="Set name").click()
            expect(desktop.locator("#accountName")).to_have_text("GoldWarden")
            expect(frame.locator("main.manager-shell")).to_be_visible()
            expect(desktop.locator("#accountStatus")).to_contain_text("Saved to account", timeout=10000)
            stored = desktop.evaluate("fetch('/api/save/', {cache:'no-store',headers:{'X-Vigil-Monster-Farming':'1','X-Vigil-Class-Paths':'1'}}).then(r => r.json())")
            self.assertGreater(stored["revision"], 0)
            self.assertIsNone(stored["snapshot"]["managerClock"])
            self.assertIsNone(desktop.evaluate("localStorage.getItem('idle-game-manager-v2')"))
            desktop.get_by_role("button", name="Log out").click()
            desktop.wait_for_url("**/accounts/login/")
            self.assertEqual(desktop.evaluate("fetch('/api/save/').then(r=>r.status)"), 401)

            phone, frame = login(second, "mobile-a@example.test", snooze_rules=True)
            check_game_discord(phone)
            expect(phone.locator("#accountName")).to_have_text("GoldWarden")
            expect(phone.locator("#accountEmail")).not_to_be_visible()
            phone.locator("#accountPanel summary").click()
            expect(phone.locator("#lockedPlayerName")).to_have_text("GoldWarden")
            expect(phone.locator("#playerNameForm")).to_have_count(0)
            self.assertTrue(phone.evaluate("document.documentElement.scrollWidth <= innerWidth"))
            phone.locator("#accountPanel summary").click()
            recovered = phone.evaluate("fetch('/api/save/', {cache:'no-store',headers:{'X-Vigil-Monster-Farming':'1','X-Vigil-Class-Paths':'1'}}).then(r => r.json())")
            self.assertGreaterEqual(recovered["revision"], stored["revision"])
            self.assertEqual(recovered["snapshot"]["managerVersion"], stored["snapshot"]["managerVersion"])
            if frame.locator("#loginReport[open]").count():
                frame.locator("#loginReportDismiss").click()
            frame.locator("#arenaPlayers button[data-arena-character=\"1\"]").click()
            expect(frame.locator('#raceChoice button[aria-pressed="true"]')).to_have_text(choice_text)
            frame.get_by_role("button", name="Back", exact=True).click()
            phone.evaluate("sessionStorage.removeItem('vigil-sign-in-rules-closed')")
            # Measure this existing returning-player navigation inside the browser.
            # The login action, test driver delays and the deliberately held GET
            # in the following test are outside this measurement.
            phone.add_init_script("""if (window === window.top) {
              requestAnimationFrame(function measure() {
                const f = document.querySelector("#game");
                const d = f?.contentDocument;
                const status = d?.getElementById("saveStatus")?.dataset;
                if (f?.offsetWidth && f.offsetHeight && !f.hidden && !f.inert &&
                    status?.gameReady === "true" && status.liveReady === "true" &&
                    [...d.querySelectorAll("button:not(:disabled)")].some(b => b.offsetWidth && b.offsetHeight)) {
                  window.vigilPlayableMs = performance.now();
                } else requestAnimationFrame(measure);
              });
            }""")
            phone.reload()
            phone.wait_for_function("() => window.vigilPlayableMs > 0", timeout=20000)
            playable_ms = phone.evaluate("window.vigilPlayableMs")
            print(f"VIGIL_SIGNED_IN_RELOAD_MS={playable_ms:.1f} TARGET_MS=2500", flush=True)
            self.assertLessEqual(playable_ms, 2500, "Signed-in mobile reload exceeded the startup budget")
            expect(phone.locator("#signInRules")).to_be_attached()
            expect(phone.locator("#signInRules")).not_to_be_visible()
            browser.close()

    def test_signed_in_startup_waits_to_show_and_play(self):
        player = account("startup@example.test")
        self.client.force_login(player)
        with sync_playwright() as runtime:
            kwargs = {"headless": True}
            if os.environ.get("CHROMIUM_PATH"):
                kwargs["executable_path"] = os.environ["CHROMIUM_PATH"]
            browser = runtime.chromium.launch(**kwargs)
            context = browser.new_context(**runtime.devices["Pixel 7"])
            cookies = [{"name": c.key, "value": c.value, "url": self.live_server_url}
                       for c in self.client.cookies.values()]
            context.add_cookies(cookies)
            page = context.new_page()
            page.goto(self.live_server_url + "/account-lab/")
            expect(page.locator("#game")).to_be_visible(timeout=20000)
            reminder = page.locator("#signInRules")
            if reminder.is_visible():
                reminder.get_by_role("button", name="Close", exact=True).click()
            expect(page.locator("#accountStatus")).to_contain_text("Saved to account", timeout=20000)
            existing = page.evaluate("fetch('/api/save/', {headers:{'X-Vigil-Monster-Farming':'1','X-Vigil-Class-Paths':'1'}}).then(r=>r.json())")
            self.assertGreater(existing["revision"], 0)

            # Start in the signed-in Arena, with the save restored.
            arena = page.frame_locator("#game").locator("#arenaHeading")
            expect(arena).to_be_visible()
            trigger = page.get_by_role("button", name="Updates", exact=True)
            dialog = page.get_by_role("dialog", name="What’s new")
            discord = page.locator(".vigil-discord-icon")
            expect(discord).to_have_attribute("target", "_blank")
            expect(page.locator(".vigil-discord-icon + button")).to_have_text("Updates")
            phone_size = page.viewport_size
            for width in (320, phone_size["width"], 1024):
                page.set_viewport_size({"width": width, "height": 700})
                expect(trigger).to_be_visible()
                self.assertTrue(page.evaluate("document.documentElement.scrollWidth <= innerWidth"))
                self.assertTrue(trigger.evaluate("""el => {
                    const d = el.previousElementSibling.getBoundingClientRect();
                    const b = el.getBoundingClientRect();
                    return b.left >= d.right && b.right <= innerWidth && b.top < d.bottom;
                }"""))
                trigger.click()
                expect(dialog).to_be_visible()
                self.assertTrue(dialog.evaluate("el => el.scrollWidth <= el.clientWidth"))
                entries = dialog.locator("li")
                dates = entries.locator("time").evaluate_all("els => els.map(el => el.dateTime)")
                self.assertTrue(1 <= len(dates) <= 10)
                self.assertEqual(len(dates), entries.count())
                self.assertEqual(dates, sorted(dates, reverse=True))
                close = dialog.get_by_role("button", name="Close")
                expect(close).to_be_focused()
                close.click()
                expect(trigger).to_be_focused()
                trigger.press("Enter")
                expect(dialog).to_be_visible()
                page.keyboard.press("Escape")
                expect(dialog).to_be_hidden()
                expect(trigger).to_be_focused()
            page.set_viewport_size(phone_size)
            expect(arena).to_be_visible()

            # Hold the GET on the next visit while Playwright continues to process the page.
            held, game_loads, requests = [], [], []
            lantern = page.locator(".vigil-lantern")
            glow = lantern.locator(".vigil-lantern-light")
            game_url = "**/lab-game/index.html?startup=ready-v1"
            page.on("request", lambda r: requests.append(urlsplit(r.url).path))
            page.route(game_url, lambda route: game_loads.append(route), times=1)
            page.route("**/api/save/", lambda route: held.append(route)
                       if route.request.method == "GET" else route.continue_())
            page.add_init_script("""(() => {
                if (new URLSearchParams(location.search).get("startup") === "ready-v1")
                    window.addEventListener("message", function hold(e) {
                        if (e.source === parent && e.data === "vigil:account-game-visible" &&
                            !window.releaseStartupForTest) e.stopImmediatePropagation();
                    }, true);
            })()""")
            page.reload(wait_until="domcontentloaded")
            expect(page.locator("#gameStartup")).to_be_visible(timeout=5000)
            expect(page.locator("#game")).not_to_be_visible()
            expect(page.locator("#game")).to_have_attribute("inert", "")
            expect(page.locator("#saveAccount")).to_be_disabled()
            for _ in range(40):
                if held:
                    break
                page.wait_for_timeout(25)
            self.assertEqual(len(held), 1)
            page.wait_for_timeout(400)
            expect(lantern).to_be_hidden()
            held[0].continue_()

            # Delay the real iframe, independently of the save and reveal gates.
            expect(page.locator("#gameStartup [role=status]")).to_have_text("Applying your offline progress…")
            expect(lantern).to_be_visible()
            expect(lantern).to_have_attribute("aria-hidden", "true")
            expect(glow).to_have_css("animation-name", "vigil-lantern-glow")
            self.assertEqual(len(game_loads), 1)
            before = list(requests)
            page.emulate_media(reduced_motion="reduce")
            expect(lantern).to_be_visible()
            expect(glow).to_have_css("animation-name", "none")
            page.emulate_media(reduced_motion="no-preference")
            expect(glow).to_have_css("animation-name", "vigil-lantern-glow")
            self.assertEqual(requests, before)
            game_loads[0].continue_()

            frame = page.frame_locator("#game")
            expect(page.locator("#gameStartup")).not_to_be_visible(timeout=20000)
            expect(page.locator("#game")).to_be_visible()
            expect(page.locator("#game")).not_to_have_attribute("inert", "")
            expect(frame.locator("#saveStatus")).to_have_attribute("data-game-ready", "true")
            expect(lantern).to_be_hidden()
            # Wait across a scheduled tick with the reveal signal withheld.
            # Offline settlement is already saved; online ticks/playback must not change it.
            startup_save = page.evaluate("sessionStorage.getItem('idle-game-manager-v2')")
            settled_at = json.loads(startup_save)["settledAtMs"]
            self.assertGreaterEqual(settled_at, existing["snapshot"]["settledAtMs"])
            page.wait_for_timeout(600)
            self.assertEqual(page.evaluate("sessionStorage.getItem('idle-game-manager-v2')"), startup_save)
            expect(frame.locator("#saveStatus")).not_to_have_attribute("data-live-ready", "true")
            expect(frame.locator("#arenaPlayers button[data-arena-character]")).to_have_count(0)
            page.locator("#game").evaluate("""el => {
                el.contentWindow.releaseStartupForTest = true;
                el.contentWindow.postMessage("vigil:account-game-visible", location.origin);
            }""")
            expect(frame.locator("#saveStatus")).to_have_attribute("data-live-ready", "true")
            page.wait_for_function(
                "(before) => JSON.parse(sessionStorage.getItem('idle-game-manager-v2')).settledAtMs > before",
                arg=settled_at,
            )
            print("Startup browser fixture: ready in %.0f ms (includes 400 ms save hold and 600 ms gate hold)"
                  % page.evaluate("performance.now()"))
            expect(frame.locator('#arenaPlayers button[data-arena-character="1"]')).to_be_visible()
            frame.locator('#arenaPlayers button[data-arena-character="1"]').click()
            expect(frame.locator("#arenaFighterDialog")).to_be_visible()
            expect(page.locator("#accountStatus")).to_contain_text("Saved to account", timeout=20000)

            # A failed frame retains its src. Retry must still remove the glow.
            page.unroute("**/api/save/")
            page.route(game_url, lambda route: route.fulfill(
                content_type="text/html",
                body="<script>parent.postMessage('vigil:account-game-load-failed', location.origin)</script>",
            ), times=1)
            page.reload(wait_until="domcontentloaded")
            expect(page.locator("#gameStartupRetry")).to_be_visible()
            expect(lantern).to_be_hidden()
            expect(page.locator("#gameStartupStatus")).to_contain_text("Try again")

            # A failed restore shows a real retry without exposing the iframe.
            page.route("**/api/save/", lambda route: route.fulfill(status=503, body="Unavailable"))
            page.reload(wait_until="domcontentloaded")
            expect(page.locator("#gameStartup")).to_be_visible()
            expect(page.get_by_role("link", name="Retry")).to_be_visible(timeout=5000)
            expect(page.locator("#game")).not_to_be_visible()
            expect(lantern).to_be_hidden()
            page.unroute("**/api/save/")
            page.get_by_role("link", name="Retry").click()
            expect(page.locator("#gameStartup")).not_to_be_visible(timeout=20000)
            expect(page.locator("#game")).to_be_visible()
            browser.close()


from django.test import override_settings
from django.conf import settings
from vigil_lab.models import PlayerSave, WorldBossAttempt, WorldBossSpawn
from vigil_lab.world_boss_combat import V2_SEED_BIT


@override_settings(VIGIL_WORLD_BOSS=True)
class QueenAntMobileCheck(LiveServerTestCase):
    def test_mobile_attack_uses_real_csrf_and_draws_the_shared_boss(self):
        from unittest.mock import patch

        with patch("vigil_lab.world_boss.V2_WRITE_ENABLED", False):
            self.check_mobile_attack(version2=False)

    def test_mobile_reconstructs_compact_world_boss_replay(self):
        self.check_mobile_attack(version2=True)

    def check_mobile_attack(self, *, version2):
        user = account("queen-mobile@example.test")
        WorldBossSpawn.objects.create(slug="queen-ant-alpha-1", max_hp=200, remaining_hp=200)
        self.client.force_login(user)
        session = self.client.cookies[settings.SESSION_COOKIE_NAME]
        with sync_playwright() as runtime:
            kwargs = {"headless": True}
            if os.environ.get("CHROMIUM_PATH"):
                kwargs["executable_path"] = os.environ["CHROMIUM_PATH"]
            browser = runtime.chromium.launch(**kwargs)
            with browser.new_context(**runtime.devices["Pixel 7"]) as context:
                context.add_cookies([{"name": session.key, "value": session.value, "url": self.live_server_url}])
                page = context.new_page()
                posts = []
                page.on("request", lambda r: posts.append(r) if r.method == "POST"
                        and r.url.endswith("/api/world-boss/") else None)
                self.assertEqual(page.goto(self.live_server_url + "/account-lab/").status, 200)
                rules = page.get_by_role("button", name="Close", exact=True)
                if rules.count():
                    rules.click()
                expect(page.locator("#accountStatus")).to_contain_text("Saved to account")
                game = page.frame_locator('iframe')
                game.get_by_text("World Bosses", exact=True).click()
                expect(game.locator("#worldBossStatus")).to_contain_text("200 / 200 shared HP")
                button = game.get_by_role("button", name="Attack Queen Ant")
                expect(button).to_be_enabled()
                with page.expect_response(lambda r: r.request.method == "POST" and r.url.endswith("/api/world-boss/")) as receipt:
                    button.click()
                response = receipt.value
                self.assertEqual(response.status, 200)
                self.assertEqual(response.request.headers.get("x-vigil-world-replay"), "vitals-delta-1")
                receipt_data = response.json()
                payload = receipt_data["board"]
                if version2:
                    self.assertEqual(payload.get("encoding"), "vitals-delta-1")
                    self.assertIn(payload["outcome"], ("boss_defeated", "party_defeated", "stalemate"))
                else:
                    self.assertNotIn("encoding", payload)
                expect(game.get_by_role("img", name="Queen Ant battle board")).to_be_visible()
                expect(game.locator(".arena-card svg.arena-board")).to_have_count(1)
                expect(game.locator("#worldBossesPanel svg.arena-board")).to_have_count(0)
                expect(game.locator("#arenaLiveGrid")).to_have_attribute("data-mode", "world")
                expect(game.locator("#battleFighters")).to_be_hidden()
                expect(game.locator('[data-boss="queen-ant"] image')).to_have_attribute("width", "120")
                expect(game.locator("#worldBossFightStatus")).to_contain_text("damage already applied")
                expect(game.locator("#worldBossNote")).to_contain_text("Damage today")
                self.assertGreater(game.locator("#worldBossHealth").evaluate("el => el.max - el.value"), 0)
                expect(button).to_be_disabled()
                game.get_by_role("button", name="Return to Arena").click()
                expect(game.locator("#arenaLiveGrid")).to_have_attribute("data-mode", "arena")
                expect(game.locator("#farmStatusPanel")).to_be_hidden()
                expect(game.locator('[data-boss="queen-ant"]')).to_have_count(0)
                game.get_by_role("button", name="Replay attack").click()
                expect(game.locator("#arenaLiveGrid")).to_have_attribute("data-mode", "world")
                expect(game.locator("#arenaLiveBoard")).to_contain_text("Queen Ant")
                expect(game.locator("#worldBossFightStatus")).to_contain_text("Replay complete", timeout=10000)
                if version2:
                    expect(game.locator("#worldBossFightStatus")).not_to_contain_text("24-round")
                expect(button).to_be_disabled()
                self.assertTrue(game.locator("#worldBossesPanel").evaluate("el => el.scrollWidth <= el.clientWidth"))
                self.assertEqual(len(posts), 1)
            browser.close()
        attempt = WorldBossAttempt.objects.get(account=user)
        self.assertEqual(attempt.seed >= V2_SEED_BIT, version2)
        self.assertEqual(attempt.damage, receipt_data["damage"])


class RaidAutosaveMobileCheck(LiveServerTestCase):
    def test_tab_closed_before_raid_upload_reopens_and_catches_up_to_arena(self):
        user = account("raid-mobile@example.test")
        now = 1_800_000_000_000
        snapshot = json.loads(subprocess.check_output(
            ["node", "--input-type=module", "-e", """
                import {newArenaManager} from "./site/play/arena-manager.mjs";
                const s = newArenaManager(1800000000000);
                s.tower = {version:1,highest:10,legacyAccess:0,run:null,last:null};
                console.log(JSON.stringify({...s, managerClock:null}));
            """], text=True,
        ))
        PlayerSave.objects.create(owner=user, revision=1, snapshot=snapshot)
        self.client.force_login(user)
        session = self.client.cookies[settings.SESSION_COOKIE_NAME]
        with sync_playwright() as runtime:
            kwargs = {"headless": True}
            if os.environ.get("CHROMIUM_PATH"):
                kwargs["executable_path"] = os.environ["CHROMIUM_PATH"]
            browser = runtime.chromium.launch(**kwargs)
            with browser.new_context(**runtime.devices["Pixel 7"]) as context:
                context.add_cookies([{"name": session.key, "value": session.value, "url": self.live_server_url}])
                # Disable the regular 15s account upload so the test cannot pass
                # by waiting for it. The game loop still ticks normally.
                context.add_init_script("""(() => {
                    const set = window.setInterval.bind(window);
                    window.setInterval = (fn, delay, ...args) =>
                        location.pathname === "/account-lab/" && delay === 15000 ? 0 : set(fn, delay, ...args);
                })()""")

                def open_game(clock, before_open=None):
                    page = context.new_page()
                    page.clock.set_fixed_time(datetime.fromtimestamp(clock / 1000, tz=timezone.utc))
                    if before_open:
                        before_open(page)
                    self.assertEqual(page.goto(self.live_server_url + "/account-lab/").status, 200)
                    page.get_by_role("button", name="Close", exact=True).click()
                    game = page.frame_locator("#game")
                    expect(game.locator("[data-game-ready=true]")).to_be_attached()
                    expect(page.locator("#accountStatus")).to_contain_text("Saved to account")
                    return page, game

                def server_save(page):
                    return page.evaluate("fetch('/api/save/', {cache:'no-store',headers:{'X-Vigil-Monster-Farming':'1','X-Vigil-Class-Paths':'1'}}).then(r => r.json())")["snapshot"]

                writes = []

                def refuse_raid_write(route):
                    body = route.request.post_data_json if route.request.method == "PUT" else None
                    if body and body["snapshot"].get("raidRun"):
                        writes.append(body)
                        route.fulfill(status=503, content_type="application/json", body="{}")
                    else:
                        route.continue_()

                first, game = open_game(now, lambda page: page.route("**/api/save/", refuse_raid_write))
                game.locator("#raidPanel summary").click()
                game.locator("#raidChoices button[data-raid-level=\"10\"]").click()
                expect(game.locator("#raidBattle")).to_be_visible()
                expect(first.locator("#accountStatus")).to_contain_text("Account save is unavailable")
                self.assertEqual(len(writes), 1)
                raid = writes[0]["snapshot"]["raidRun"]
                self.assertIsNone(server_save(first).get("raidRun"))
                first.close()

                second, game = open_game(now + 1000)
                expect(game.locator("#raidBattle")).to_be_visible()
                self.assertEqual(server_save(second)["raidRun"]["startedAtMs"], raid["startedAtMs"])
                second.close()

                self.assertEqual(raid["frozen"]["teamFocus"], 1)
                planning_ms = 0 if raid["frozen"].get("fightTiming") == 1 else 5_000
                end = raid["startedAtMs"] + planning_ms + raid["durationMs"]
                third, game = open_game(end + 30_000)
                expect(game.locator("#raidBattle")).to_be_hidden()
                expect(game.locator("#farmStatusPanel")).to_be_hidden()
                expect(game.locator("#arenaLiveGrid")).to_have_attribute("data-mode", "arena")
                finished = server_save(third)
                self.assertIsNone(finished["raidRun"])
                self.assertEqual(finished["raidLast"]["finishedAtMs"], end)
                self.assertEqual(finished["settledAtMs"], end + 30_000)
                self.assertIsNone(third.evaluate("localStorage.getItem('vigil-pending-personal-raid-v1')"))
            browser.close()


class FightPlanningMobileCheck(LiveServerTestCase):
    def test_old_arena_migrates_and_frozen_raid_tower_clocks_remain(self):
        now = 1_800_000_000_000
        snapshots = json.loads(subprocess.check_output(
            ["node", "--input-type=module", "-e", """
                import {newArenaManager} from "./site/play/arena-manager.mjs";
                import {startGroupSession} from "./site/play/battle-group-timeline.mjs";
                import {beginRaid} from "./site/play/raid-session.mjs";
                import {beginTower} from "./site/play/endless-tower.mjs";
                const now=1800000000000, s={...newArenaManager(now), managerClock:null};
                const combatSession=startGroupSession(s.battleGroup,{difficulty:0,str:1,dex:1,end:1,skill:1},
                  s.teamwork.level,42,{rules:10,classInstincts:true,teamInstincts:1,teamFocus:1,arenaFavorites:[]});
                const saves={arena:{...s,combatSession},raid:beginRaid(s,10,42,1),tower:beginTower(s,false,1)};
                const cases={};
                for(const [mode,save] of Object.entries(saves)){
                  for(const clock of ["legacy","instant"]){
                    const copy=structuredClone(save);
                    const frozen=copy.raidRun?.frozen??copy.tower?.run?.frozen??copy.combatSession;
                    if(clock==="legacy"){delete frozen.fightTiming;frozen.arenaTactics=3;}
                    else Object.assign(frozen,{fightTiming:1,arenaTactics:4});
                    cases[mode+"-"+clock]=copy;
                  }
                }
                console.log(JSON.stringify(cases));
            """], text=True,
        ))
        sessions = {}
        for mode, snapshot in snapshots.items():
            user = account(mode + "-planning@example.test")
            PlayerSave.objects.create(owner=user, revision=1, snapshot=snapshot)
            self.client.cookies.clear()
            self.client.force_login(user)
            session = self.client.cookies[settings.SESSION_COOKIE_NAME]
            sessions[mode] = {"name": session.key, "value": session.value, "url": self.live_server_url}
        with sync_playwright() as runtime:
            kwargs = {"headless": True}
            if os.environ.get("CHROMIUM_PATH"):
                kwargs["executable_path"] = os.environ["CHROMIUM_PATH"]
            browser = runtime.chromium.launch(**kwargs)
            for case, session in sessions.items():
                mode, clock = case.split("-")
                with self.subTest(case=case), browser.new_context(**runtime.devices["Pixel 7"]) as context:
                    context.add_cookies([session])
                    page = context.new_page()
                    page.clock.set_fixed_time(datetime.fromtimestamp(now / 1000, tz=timezone.utc))
                    self.assertEqual(page.goto(self.live_server_url + "/account-lab/").status, 200)
                    page.get_by_role("button", name="Close", exact=True).click()
                    game = page.frame_locator("#game")
                    expect(game.locator("[data-game-ready=true]")).to_be_attached()
                    if mode == "arena":
                        saved = page.evaluate("JSON.parse(sessionStorage.getItem('idle-game-manager-v2'))")
                        self.assertFalse(saved.get("farmSession"))
                        self.assertEqual(saved["coins"], snapshots[case]["coins"])
                        expect(game.locator("#farmStatusPanel")).to_be_hidden()
                    expect(game.locator("#arenaLiveGrid")).to_have_attribute("data-mode", mode)
                    expect(game.locator("#arenaLiveBoard")).to_have_attribute("data-frame", "0")
                    if clock == "instant":
                        expect(game.locator("#fightPlanning, #fightPlanningProgress")).to_have_count(0)
                        page.clock.set_fixed_time(datetime.fromtimestamp((now + 2800) / 1000, tz=timezone.utc))
                        expect(game.locator("#arenaLiveBoard")).not_to_have_attribute("data-frame", "0")
                        continue
                    expect(game.locator("#fightPlanning")).to_be_visible()
                    page.clock.set_fixed_time(datetime.fromtimestamp((now + 4999) / 1000, tz=timezone.utc))
                    expect(game.locator("#fightPlanningProgress")).to_have_js_property("value", .9998)
                    expect(game.locator("#arenaLiveBoard")).to_have_attribute("data-frame", "0")
                    page.clock.set_fixed_time(datetime.fromtimestamp((now + 5000) / 1000, tz=timezone.utc))
                    expect(game.locator("#fightPlanning")).to_be_hidden()
                    expect(game.locator("#arenaLiveBoard")).to_have_attribute("data-frame", "0")
                    page.clock.set_fixed_time(datetime.fromtimestamp((now + 7800) / 1000, tz=timezone.utc))
                    expect(game.locator("#arenaLiveBoard")).not_to_have_attribute("data-frame", "0")
            browser.close()

class RestoredArenaCheck(LiveServerTestCase):
    def test_signed_in_farm_resumes_and_reset_keeps_team_combat(self):
        user = account("restored-arena@example.test")
        snapshot = json.loads(subprocess.check_output(["node", "--input-type=module", "-e", """
            import {enableMonsterFarming,newArenaManager} from "./site/play/arena-manager.mjs";
            const s=enableMonsterFarming(newArenaManager(1800000000000,true));
            console.log(JSON.stringify({...s,managerClock:null,coins:4321}));
        """], text=True))
        PlayerSave.objects.create(owner=user, revision=1, snapshot=snapshot)
        self.client.force_login(user)
        session = self.client.cookies[settings.SESSION_COOKIE_NAME]
        with sync_playwright() as runtime:
            browser = runtime.chromium.launch(headless=True, executable_path=os.getenv("CHROMIUM_PATH"))
            context = browser.new_context(**runtime.devices["Pixel 7"])
            context.add_cookies([{"name": session.key, "value": session.value, "url": self.live_server_url}])
            page = context.new_page()
            page.clock.set_fixed_time(datetime.fromtimestamp(1800000090, tz=timezone.utc))
            page.goto(self.live_server_url + "/account-lab/")
            page.get_by_role("button", name="Close", exact=True).click()
            game = page.frame_locator("#game")
            expect(game.locator("#arenaLiveGrid")).to_have_attribute("data-mode", "arena")
            expect(page.locator("#accountStatus")).to_contain_text("Saved to account", timeout=20000)
            stored = page.evaluate("fetch('/api/save/', {cache:'no-store',headers:{'X-Vigil-Monster-Farming':'1','X-Vigil-Class-Paths':'1'}}).then(r=>r.json())")
            self.assertGreater(stored["revision"], 1)
            self.assertIsNone(stored["snapshot"]["farmSession"])
            self.assertGreater(stored["snapshot"]["retiredFarmSession"]["kills"], 0)
            self.assertGreater(stored["snapshot"]["coins"], 0)
            self.assertIsNotNone(stored["snapshot"]["combatSession"])
            page.locator("#accountPanel summary").click()
            expect(game.locator("#resetPersonalProgress")).to_be_enabled(timeout=15000)
            with page.expect_response(lambda r: r.url.endswith("/api/save/") and r.request.method == "PUT") as response:
                page.once("dialog", lambda dialog: dialog.accept())
                page.locator("#resetAccountProgress").click()
            self.assertTrue(response.value.ok)
            expect(page.locator("#accountStatus")).to_contain_text("Progress reset")
            stored = page.evaluate("fetch('/api/save/', {cache:'no-store',headers:{'X-Vigil-Monster-Farming':'1','X-Vigil-Class-Paths':'1'}}).then(r=>r.json())")
            self.assertEqual(stored["snapshot"]["coins"], 0)
            self.assertIsNone(stored["snapshot"]["farmSession"])
            self.assertNotIn("retiredFarmSession", stored["snapshot"])
            self.assertIsNotNone(stored["snapshot"]["combatSession"])
            browser.close()
