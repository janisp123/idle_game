"""Disposable HTTP smoke for the real pilot container with simulated TLS proxy."""
import http.client
from http.cookies import SimpleCookie
import json
import os
import re
import sys
from urllib.parse import urlencode

HOST = "idlegame.paegle.dev"
OWNER = "owner-pilot@example.test"
PASSWORD = sys.stdin.readline(257).rstrip("\r\n")


def check(ok, label):
    if not ok:
        raise AssertionError(label)


class Browser:
    def __init__(self):
        self.cookies = {}

    def request(self, path, *, method="GET", form=None, snapshot=None, tls=True, csrf=False, timeout=5, boss=False):
        headers = {"Host": HOST}
        if tls:
            headers["X-Forwarded-Proto"] = "https"
        if self.cookies:
            headers["Cookie"] = "; ".join(f"{key}={value}" for key, value in self.cookies.items())
        data = None
        if form is not None:
            data = urlencode(form)
            headers.update({"Content-Type": "application/x-www-form-urlencoded", "Origin": "https://" + HOST})
        if snapshot is not None:
            data = json.dumps(snapshot)
            headers.update({"Content-Type": "application/json", "Origin": "https://" + HOST,
                            "X-CSRFToken": self.cookies["__Host-vigil-pilot-csrf"]})
        if boss:
            headers["X-Vigil-World-Replay"] = "vitals-delta-1"
        if csrf:
            headers.update({"Origin": "https://" + HOST,
                            "X-CSRFToken": self.cookies["__Host-vigil-pilot-csrf"]})
        conn = http.client.HTTPConnection("127.0.0.1", 18085, timeout=timeout)
        try:
            conn.request(method, path, body=data, headers=headers)
            response = conn.getresponse()
            body = response.read()
            self.retry_after = response.getheader("Retry-After")
            for field, value in response.getheaders():
                if field.lower() != "set-cookie":
                    continue
                cookie = SimpleCookie()
                cookie.load(value)
                for key, item in cookie.items():
                    if key.startswith("__Host-vigil-pilot-") and item.value:
                        check(item["secure"] and item["httponly"] and not item["domain"] and item["path"] == "/",
                              "cookie flags differ")
                    if item.value:
                        self.cookies[key] = item.value
                    else:
                        self.cookies.pop(key, None)
            return response.status, body
        finally:
            conn.close()

    def login(self, identity=OWNER):
        status, _ = self.request("/accounts/login/")
        check(status == 200 and "__Host-vigil-pilot-csrf" in self.cookies, "login form not ready")
        status, _ = self.request("/accounts/login/", method="POST",
                                 form={"login": identity, "password": PASSWORD,
                                       "csrfmiddlewaretoken": self.cookies["__Host-vigil-pilot-csrf"]})
        check(status == 302 and "__Host-vigil-pilot-session" in self.cookies, "login not accepted")



def default_off():
    a = Browser()
    check(a.request("/health/")[0] == 200, "database readiness failed")
    if expected_tree := os.environ.get("VIGIL_BUILD_TREE"):
        build_status, build_body = a.request("/health/build/")
        check(build_status == 200 and json.loads(build_body) == {"app_build": expected_tree},
              "running app did not return the checked image build ID")
    check(a.request("/health/", tls=False)[0] == 301, "cleartext request did not redirect")
    check(a.request("/api/save/")[0] == 401, "anonymous save access")
    check(a.request("/accounts/signup/")[0] == 404, "registration not closed")
    check(a.request("/accounts/password/reset/")[0] == 404, "password reset not closed")
    a.login()
    status, play = a.request("/account-lab/")
    check(status == 200 and b"Private test" in play, "owner game shell absent")
    check(b'id="accountCasualPvp"' not in play, "casual PvP link exposed by default")
    check(b"Join casual PvP" not in play and b"1 clan XP" not in play, "inactive update exposed")
    check(a.request("/pvp/")[0] == 404, "casual PvP page exposed by default")
    check(a.request("/api/pvp/queue/")[0] == 404, "casual PvP queue exposed by default")
    check(a.request("/lab-game/index.html")[0] == 200, "actual game entry absent")
    status, before = a.request("/api/save/")
    check(status == 200, "save state load failed")
    state = json.loads(before)
    check(state["revision"] == 0 and state["snapshot"] is None, "fresh state is not empty")
    sample = {"arenaOnly": True, "managerVersion": 5, "settledAtMs": 1, "managerClock": None, "coins": 73}
    status, _ = a.request("/api/save/", method="PUT",
                          snapshot={"context": state["context"], "revision": 0, "snapshot": sample})
    check(status == 200, "owner save not acknowledged")
    status, _ = a.request("/accounts/logout/", method="POST",
                          form={"csrfmiddlewaretoken": a.cookies["__Host-vigil-pilot-csrf"]})
    check(status == 302 and a.request("/api/save/")[0] == 401, "logout did not end session")
    b = Browser()
    b.login()
    status, body = b.request("/api/save/")
    restored = json.loads(body)
    check(status == 200 and restored["revision"] == 1 and restored["snapshot"] == sample,
          "fresh owner session did not recover the save")
    print("PILOT_PACKAGE_PASS closed signup, secure cookies, sign-in/out and fresh-session save")

def integrated_pvp():
    # This route exists only during the explicit private disposable override.
    from concurrent.futures import ThreadPoolExecutor
    from time import monotonic, sleep
    import select
    import subprocess
    from pathlib import Path
    from uuid import UUID

    override = Path(os.environ["VIGIL_PVP_CI_OVERRIDE"]).resolve(strict=True)
    root = Path(os.environ["RUNNER_TEMP"]).resolve(strict=True)
    check(root in override.parents and override.name == "pvp-acceptance.yml", "invalid pilot override")
    cmd = ["docker", "compose", "-f", "account_lab/compose.pilot.yml", "-f", str(override),
           "exec", "-T", "app", "python", "-c"]
    hold = """import select, sys
from vigil_lab.pvp.worker_slot import worker_slot
with worker_slot():
    print('HELD', flush=True)
    if not select.select([sys.stdin], [], [], 12)[0]:
        raise SystemExit(2)
    if sys.stdin.readline() != 'release\\n':
        raise SystemExit(3)
"""
    a, b, outsider = Browser(), Browser(), Browser()
    queue = "/api/pvp/queue/"
    check(Browser().request(queue)[0] == 401, "anonymous PvP access")
    for browser, identity in zip((a, b, outsider),
                                 ("pvp-one@example.test", "pvp-two@example.test", "pvp-outsider@example.test")):
        browser.login(identity)
    status, page = a.request("/account-lab/")
    check(status == 200 and b'id="accountCasualPvp"' in page, "public PvP link absent")
    check(b"Join casual PvP" in page and b"1 clan XP" in page and page.count(b"<time ") == 10,
          "combined player update missing or oversized")
    check(a.request("/pvp/")[0] == 200, "public PvP page absent")

    def get(client, url, expected=200, **options):
        status, content = client.request(url, **options)
        check(status == expected, f"unexpected status {status}, expected {expected}")
        return json.loads(content)

    saves = [get(browser, "/api/save/") for browser in (a, b)]
    check(all(s["revision"] == 1 and isinstance(s["snapshot"], dict) for s in saves),
          "signed synthetic saves were not loaded")
    check(get(a, queue, method="POST", csrf=True, timeout=20) == {"state":"waiting"}, "first join failed")
    with subprocess.Popen([*cmd, hold], stdin=subprocess.PIPE, stdout=subprocess.PIPE,
                          text=True) as process:
        try:
            check(select.select([process.stdout], [], [], 6)[0], "worker slot not ready")
            check(process.stdout.readline().strip() == "HELD", "worker slot failed")
            check(get(b, queue, 429, method="POST", csrf=True, timeout=2).get("error") == "worker_busy"
                  and b.retry_after == "1", "occupied slot did not back off")
            check(get(a, queue, timeout=2) == {"state":"waiting"}, "waiting state changed while busy")
            check(get(b, queue, timeout=2) == {"state":"not_queued"}, "busy join consumed a ticket")
            check(a.request("/health/", timeout=2)[0] == 200, "health blocked by PvP contention")
        finally:
            try:
                process.communicate("release\n", timeout=14)
            except subprocess.TimeoutExpired:
                process.kill()
                process.wait(timeout=3)
                raise
    check(process.returncode == 0, "worker slot helper failed")
    # Exercise a separate reader while the real packaged worker resolves.
    # A "paired" receipt brackets claim and terminal publication. A missed
    # window is explicitly inconclusive, never evidence of a responsive read.
    observed_ms = None
    with ThreadPoolExecutor(max_workers=1) as pool:
        joining = pool.submit(get, b, queue, method="POST", csrf=True, timeout=20)
        deadline = monotonic() + 10
        while not joining.done() and monotonic() < deadline:
            current = get(a, queue, timeout=2)
            if current.get("state") == "matched":
                started = monotonic()
                view = get(a, "/api/pvp/match/" + current["match"] + "/", timeout=2)
                if view.get("state") == "paired":
                    observed_ms = round(1000 * (monotonic() - started), 1)
                    break
            sleep(0.025)
        pair = joining.result()
    print("PILOT_PVP_ACTIVE_READ_MS", observed_ms if observed_ms is not None else "unobserved")
    check(pair.get("state") == "matched", "second join did not create a match")
    check(get(a, queue) == pair, "participants disagree on the match")
    check(str(UUID(pair["match"])) == pair["match"], "invalid match identifier")
    match = "/api/pvp/match/" + pair["match"] + "/"
    first, second = [get(browser, match) for browser in (a, b)]
    check(first.get("state") == second.get("state") == "finished", "PvP result not terminal")
    check(type(first.get("rounds")) is int and first["rounds"] > 0
          and all(first.get(key) == second.get(key) for key in ("rounds", "arena", "reason"))
          and all(isinstance(first.get(key), str) and first[key] for key in ("arena", "reason")),
          "participants disagree on the finished battle")
    outcomes = {"victory": "defeat", "defeat": "victory", "double_death": "double_death"}
    check(first.get("outcome") in outcomes and outcomes[first["outcome"]] == second.get("outcome"),
          "results are not reciprocal")
    check(get(outsider, match, 404).get("error") == "match_not_found", "match exposed to another account")
    check(get(b, queue, method="POST", csrf=True, timeout=20) == pair and get(b, match) == second,
          "retry changed a settled match")
    check([get(browser, "/api/save/") for browser in (a, b)] == saves, "PvP changed a game save")
    mine = "/clans/mine/"
    before = get(a, mine)["clan"]
    check((before["worldBossXP"], before["memberCapacity"]) == (9, 10), "wrong initial capacity")
    boss = "/api/world-boss/"
    context = get(a, boss)
    party = {"context": context["context"], "spawn": context["spawn"], "party": ["tank", "melee", "ranged"]}
    attack = get(a, boss, method="POST", snapshot=party, boss=True)
    check(attack["damage"] > 0 and get(a, boss, method="POST", snapshot=party, boss=True) == attack,
          "replaying a daily fight changed the receipt")
    after = get(a, mine)["clan"]
    check((after["worldBossXP"], after["memberCapacity"], after["barracksLevel"]) == (10, 15, 1),
          "combined image lost or duplicated clan XP")
    check(get(b, mine) == {"clan": None}, "opponent got clan data")
    print("PILOT_CLAN_XP_PASS one daily award, replay and Barracks threshold")
    print("PILOT_PVP_HTTP_PASS signed match, contention, isolation and unchanged saves")


if __name__ == "__main__":
    if sys.argv[1:] == ["--pvp-enabled"]:
        integrated_pvp()
    else:
        check(not sys.argv[1:], "unknown pilot check mode")
        default_off()
