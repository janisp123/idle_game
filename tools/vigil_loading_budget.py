"""Explicit-only disposable Chromium qualification; never use a real save."""
import json
import os
import subprocess
from datetime import datetime, timezone
from pathlib import Path

from django.conf import settings
from django.test import Client, LiveServerTestCase
from playwright.sync_api import TimeoutError as BrowserTimeout, sync_playwright, expect

from vigil_lab.models import PlayerSave
from vigil_lab.tests import account


START_MS_LIMIT = 5000
SAMPLES = 3
NETWORK_BPS = 5_000_000 // 8
LATENCY_MS = 80
CPU_FACTOR = 4
ROOT = Path(__file__).resolve().parents[1]
READY = """if (window === window.top) {
  requestAnimationFrame(function measure() {
    const frame = document.querySelector("#game");
    const doc = frame?.contentDocument;
    const status = doc?.getElementById("saveStatus")?.dataset;
    const fighter = doc?.querySelector('#arenaPlayers button[data-arena-character="1"]');
    if (frame?.offsetWidth && frame.offsetHeight && !frame.hidden && !frame.inert &&
        status?.gameReady === "true" && status.liveReady === "true" &&
        fighter?.offsetWidth && fighter.offsetHeight && !fighter.disabled) {
      window.vigilPlayableMs = performance.now();
    } else requestAnimationFrame(measure);
  });
}
if (location.pathname.startsWith("/lab-game/")) Math.random = () => .5;
"""


class SignedLoadingBudget(LiveServerTestCase):
    def test_three_cold_mobile_starts_after_one_day(self):
        self.assertEqual(os.environ.get("VIGIL_DISPOSABLE_ACCOUNTS"), "1")
        # LiveServerTestCase wraps settings and masks SETTINGS_MODULE.
        self.assertEqual(os.environ.get("DJANGO_SETTINGS_MODULE"), "vigil_lab.settings")
        self.assertEqual(settings.ROOT_URLCONF, "vigil_lab.urls")
        fixture = json.loads(subprocess.check_output(
            ["node", str(ROOT / "tools/loading-budget-fixture.mjs")], cwd=ROOT, timeout=180,
        ))
        # Prepare Django sessions and rows before Playwright starts its event loop.
        samples = []
        for run in range(SAMPLES):
            player = account(f"loading-budget-{run}@example.test")
            # Logging a different user in on the same client flushes the old session.
            client = Client()
            client.force_login(player)
            PlayerSave.objects.create(owner=player, revision=1, snapshot=fixture["snapshot"])
            samples.append([{"name": c.key, "value": c.value, "url": self.live_server_url}
                            for c in client.cookies.values()])
        times = []
        with sync_playwright() as runtime:
            kwargs = {"headless": True}
            if os.environ.get("CHROMIUM_PATH"):
                kwargs["executable_path"] = os.environ["CHROMIUM_PATH"]
            browser = runtime.chromium.launch(**kwargs)
            print(f"VIGIL_LOADING_BROWSER {browser.version}", flush=True)
            for run, cookies in enumerate(samples, start=1):
                with self.subTest(run=run):
                    context = browser.new_context(**runtime.devices["Pixel 7"])
                    try:
                        context.add_cookies(cookies)
                        context.add_init_script(READY)
                        page = context.new_page()
                        page.clock.set_fixed_time(datetime.fromtimestamp(
                            fixture["returningAt"] / 1000, tz=timezone.utc,
                        ))
                        cdp = context.new_cdp_session(page)
                        cdp.send("Network.enable")
                        cdp.send("Network.setCacheDisabled", {"cacheDisabled": True})
                        cdp.send("Network.emulateNetworkConditions", {
                            "offline": False, "latency": LATENCY_MS,
                            "downloadThroughput": NETWORK_BPS, "uploadThroughput": NETWORK_BPS,
                        })
                        cdp.send("Emulation.setCPUThrottlingRate", {"rate": CPU_FACTOR})
                        save_url = self.live_server_url + "/api/save/"
                        with page.expect_response(
                            lambda response: response.url == save_url and response.request.method == "GET",
                            timeout=30000,
                        ) as signed_save:
                            response = page.goto(self.live_server_url + "/account-lab/",
                                                 wait_until="commit", timeout=30000)
                            self.assertEqual(response.status, 200)
                        try:
                            page.wait_for_function("() => window.vigilPlayableMs > 0", timeout=75000)
                        except BrowserTimeout:
                            print(f"VIGIL_LOADING_MS run={run} TIMEOUT no ready marker within 75000ms",
                                  flush=True)
                            raise
                        self.assertEqual(signed_save.value.status, 200)
                        initial_save = signed_save.value.json()
                        self.assertEqual(initial_save["revision"], 1)
                        self.assertEqual(initial_save["snapshot"]["settledAtMs"],
                                         fixture["snapshot"]["settledAtMs"])
                        elapsed = page.evaluate("window.vigilPlayableMs")
                        times.append(elapsed)
                        print(f"VIGIL_LOADING_MS run={run} {elapsed:.1f} "
                              f"target={START_MS_LIMIT} cpu={CPU_FACTOR}x net=5000kbps/{LATENCY_MS}ms",
                              flush=True)
                        actual = page.evaluate("""keys => {
                          const raw = sessionStorage.getItem('idle-game-manager-v2');
                          const data = JSON.parse(raw);
                          return Object.fromEntries(keys.map(key => [key, data[key]]));
                        }""", list(fixture["expected"]))
                        for field, expected in fixture["expected"].items():
                            self.assertEqual(actual[field], expected, field)
                        src = page.locator("#game").get_attribute("src")
                        self.assertTrue(src.startswith("/lab-game/index.html"), src)
                        self.assertNotIn("mode=guest", src)
                        frame = page.frame_locator("#game")
                        expect(frame.locator("#arenaPlayers button[data-arena-character]")).to_have_count(7)
                        # The automatic ready timestamp excludes manual reading.
                        # A real tap after dismissing normal notices must open the fighter.
                        rules = page.locator("#signInRules")
                        if rules.is_visible():
                            rules.get_by_role("button", name="Close", exact=True).tap()
                        report = frame.locator("#loginReport[open]")
                        if report.is_visible():
                            frame.locator("#loginReportDismiss").tap()
                        frame.locator('#arenaPlayers button[data-arena-character="1"]').tap()
                        expect(frame.locator("#arenaFighterDialog")).to_be_visible()
                    finally:
                        context.close()
            browser.close()
        self.assertEqual(len(times), SAMPLES, "all three cold starts must have a timing")
        self.assertTrue(all(t <= START_MS_LIMIT for t in times), f"Cold mobile timings: {times}")
