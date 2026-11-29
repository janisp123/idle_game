"""Chromium acceptance check for two synthetic accounts on a disposable HTTPS lab.

Run write on a fresh fixture, restore its database, then run read with the
same evidence path. Each invocation launches a fresh, empty browser profile.
"""
import argparse
import json
import os
from pathlib import Path
from urllib.parse import urlparse

from playwright.sync_api import sync_playwright


def run():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("phase", choices=["write", "read"])
    parser.add_argument("evidence", type=Path)
    parser.add_argument("--url", default="https://localhost:18444/account-lab/")
    args = parser.parse_args()
    target = urlparse(args.url)
    if target.scheme != "https" or target.hostname not in {"localhost", "127.0.0.1"}:
        parser.error("Use an isolated loopback HTTPS lab")
    password = os.environ["VIGIL_SYNTHETIC_PASSWORD"]
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(executable_path=os.getenv("VIGIL_CHROMIUM"))
        context = browser.new_context(ignore_https_errors=True)
        page = context.new_page()
        page.goto(args.url)
        frame = page.frame_locator("#game")

        def sign_in(name):
            page.get_by_label("Synthetic username").fill(name)
            page.get_by_label("Password").fill(password)
            with page.expect_response(lambda r: r.url.endswith("/api/save/") and r.ok) as loaded:
                page.get_by_text("Sign in and play").click()
            frame.locator("[data-game-ready=true]").wait_for()
            return loaded.value.json()

        def sign_out():
            page.locator("#logout").click()
            page.get_by_label("Synthetic username").wait_for()
            assert page.evaluate("fetch('/api/save/').then(r => r.status)") == 401

        remote = sign_in("trial-a")
        if args.phase == "write":
            assert remote == {"revision": 0, "snapshot": None}
            frame.locator("#alphaCoins").evaluate("button => button.click()")
            page.wait_for_function("JSON.parse(sessionStorage.getItem('idle-game-manager-v2')).coins >= 100000")
            page.locator("#save").click()
            page.get_by_text("Saved to account", exact=False).wait_for()
            # Logout can acknowledge a later game tick. Capture its actual final
            # revision and snapshot from the server before ending the session.
            recorded = page.evaluate("fetch('/api/save/').then(r => r.json())")
            def capture(response):
                nonlocal recorded
                if response.url.endswith("/api/save/") and response.request.method == "PUT" and response.ok:
                    recorded = dict(response.json(), snapshot=response.request.post_data_json["snapshot"])
            page.on("response", capture)
            sign_out()
            page.remove_listener("response", capture)
            assert recorded["revision"] > 0
            args.evidence.write_text(json.dumps(recorded))
        else:
            assert remote == json.loads(args.evidence.read_text())
            # Offline settlement can legitimately spend coins on equipment.
            assert frame.locator("#coinWallet").inner_text() != "0 coins"
            sign_out()
        assert sign_in("trial-b") == {"revision": 0, "snapshot": None}
        browser.close()


if __name__ == "__main__":
    run()
