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

    def request(self, path, *, method="GET", form=None, snapshot=None, tls=True, csrf=False, timeout=5,
                boss=False, sent=None):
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
            if sent is not None:
                sent.set()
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

    def logout(self):
        status, _ = self.request("/accounts/logout/", method="POST",
                                 form={"csrfmiddlewaretoken": self.cookies["__Host-vigil-pilot-csrf"]})
        check(status == 302 and self.request("/api/save/")[0] == 401, "logout did not end session")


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
    check(b'id="accountCasualPvp"' not in play, "PvP link exposed by default")
    check(b"Ranked Arena" not in play and b"Join casual PvP" not in play and b"1 clan XP" not in play,
          "inactive update exposed")
    check(a.request("/pvp/")[0] == 404, "PvP page exposed by default")
    check(a.request("/api/pvp/queue/")[0] == 404, "PvP queue exposed by default")
    check(a.request("/api/pvp/attack/", method="POST", snapshot={})[0] == 404, "attack exposed by default")
    check(a.request("/lab-game/index.html")[0] == 200, "actual game entry absent")
    status, before = a.request("/api/save/")
    check(status == 200, "save state load failed")
    state = json.loads(before)
    check(state["revision"] == 0 and state["snapshot"] is None, "fresh state is not empty")
    sample = {"arenaOnly": True, "managerVersion": 5, "settledAtMs": 1, "managerClock": None, "coins": 73}
    status, _ = a.request("/api/save/", method="PUT",
                          snapshot={"context": state["context"], "revision": 0, "snapshot": sample})
    check(status == 200, "owner save not acknowledged")
    a.logout()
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
    from threading import Event
    from time import monotonic
    import select
    import subprocess
    from pathlib import Path
    from uuid import uuid4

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
    a, b, outsider, guest = Browser(), Browser(), Browser(), Browser()
    queue = "/api/pvp/queue/"
    endpoint = "/api/pvp/attack/"
    attacker, defender = "PilotRed", "PilotBlue"
    payload = {"opponent": defender, "request_id": str(uuid4())}
    match = "/api/pvp/match/" + payload["request_id"] + "/"

    def get(client, url, expected=200, **options):
        status, content = client.request(url, **options)
        check(status == expected, f"{url} returned {status}, expected {expected}")
        return json.loads(content)

    def board(client, timeout=5):
        status, html = client.request("/pvp/", timeout=timeout)
        data = re.search(rb'<script id="initial-board" type="application/json">(.*?)</script>', html, re.S)
        check(status == 200 and re.search(rb"<title>[^<]*Ranked Arena", html) and data, "ranked board absent")
        return json.loads(data[1])

    def check_board(data, viewer, delta):
        rows = data["players"]
        check(len(rows) == 2 and all(set(row) == {"name", "points", "rank", "self"} for row in rows),
              "private fields or ineligible players on the board")
        check({row["name"]: row["points"] for row in rows} == {attacker: 1000 + delta, defender: 1000 - delta}
              and rows[0]["points"] >= rows[1]["points"] and rows[0]["rank"] == 1
              and rows[1]["rank"] == (2 if delta else 1), "unexpected ratings or rank order")
        check(all(row["self"] is (row["name"] == viewer) for row in rows), "board has wrong session identity")

    check(guest.request(queue)[0] == 401, "anonymous PvP access")
    check(guest.request("/accounts/login/")[0] == 200
          and guest.request(endpoint, method="POST", snapshot=payload)[0] == 401, "anonymous attack accepted")
    for browser, identity in zip((a, b, outsider),
                                 ("pvp-one@example.test", "pvp-two@example.test", "pvp-outsider@example.test")):
        browser.login(identity)
    saves = [get(browser, "/api/save/") for browser in (a, b)]
    check(all(s["revision"] == 1 and isinstance(s["snapshot"], dict) for s in saves),
          "signed synthetic saves were not loaded")
    for browser, name, save in zip((a, b), (attacker, defender), saves):
        form = {"player_name": name, "profile_context": save["context"],
                "csrfmiddlewaretoken": browser.cookies["__Host-vigil-pilot-csrf"]}
        check(get(browser, "/account-lab/", method="POST", form=form) == {"player_name": name},
              "synthetic player name claim failed")
    status, page = a.request("/account-lab/")
    check(status == 200 and b'id="accountCasualPvp"' in page, "public PvP link absent")
    updates = page.partition(b'id="gameUpdates"')[2].partition(b"</dialog>")[0]
    check(b"Ranked Arena" in updates and b"1 clan XP" in updates and updates.count(b"<time ") == 10,
          "combined player update missing or oversized")
    b.logout()
    initial = board(a)
    check_board(initial, attacker, 0)
    check(initial["can_attack"] is True and board(outsider)["can_attack"] is False, "wrong attack eligibility")
    check(a.request(queue, method="POST", csrf=True)[0] == 410, "retired public queue accepted joins")
    check(a.request(endpoint, method="POST", form={})[0] == 403, "attack without CSRF token accepted")
    forged = {**payload, "outcome": "victory", "points": 9999}
    check(a.request(endpoint, method="POST", snapshot=forged)[0] == 400, "forged result accepted")
    with subprocess.Popen([*cmd, hold], stdin=subprocess.PIPE, stdout=subprocess.PIPE,
                          text=True) as process:
        try:
            check(select.select([process.stdout], [], [], 6)[0], "worker slot not ready")
            check(process.stdout.readline().strip() == "HELD", "worker slot failed")
            check(get(a, endpoint, 429, method="POST", snapshot=payload, timeout=2).get("error") == "worker_busy"
                  and a.retry_after == "1", "occupied slot did not back off")
            check(board(a, timeout=2) == initial, "busy attack changed the board")
            check(get(a, queue, timeout=2) == {"state": "not_queued"}, "busy attack consumed a ticket")
            check(a.request("/health/", timeout=2)[0] == 200, "health blocked by PvP contention")
        finally:
            try:
                process.communicate("release\n", timeout=14)
            except subprocess.TimeoutExpired:
                process.kill()
                process.wait(timeout=3)
                raise
    check(process.returncode == 0, "worker slot helper failed")
    # Measure an independent read while the attack HTTP request is pending.
    # A fast reply can miss the window. This does not time the resolver itself.
    observed_ms = None
    sent = Event()
    with ThreadPoolExecutor(max_workers=1) as pool:
        pending = pool.submit(get, a, endpoint, method="POST", snapshot=payload, timeout=20, sent=sent)
        check(sent.wait(timeout=2), "attack request was not sent")
        started = monotonic()
        check(get(outsider, match, 404, timeout=2).get("error") == "match_not_found", "private match exposed")
        if not pending.done():
            observed_ms = round(1000 * (monotonic() - started), 1)
        result = pending.result()
    print("PILOT_PVP_ACTIVE_READ_MS", observed_ms if observed_ms is not None else "unobserved")
    battle = result["battle"]
    check((battle["attacker"], battle["opponent"]) == (attacker, defender)
          and type(battle["rounds"]) is int and battle["rounds"] > 0
          and all(isinstance(battle[key], str) and battle[key] for key in ("arena", "reason"))
          and "@example.test" not in json.dumps(result), "invalid or private battle data")
    replay = battle["replay"]
    check(replay["playerCount"] == 7 and len(replay["units"]) == 14 and 0 < len(replay["frames"]) <= 4096,
          "full teams or bounded battle playback missing")
    delta = {"victory": 16, "defeat": -16, "double_death": 0}[battle["outcome"]]
    check((battle["delta"], battle["points"]) == (delta, 1000 + delta), "wrong equal-rating change")
    check_board(result["board"], attacker, delta)
    retry = get(a, endpoint, method="POST", snapshot=payload)
    check(retry["battle"] == battle, "retry changed a settled battle")
    check_board(retry["board"], attacker, delta)
    status, content = outsider.request(endpoint, method="POST", snapshot=payload)
    check(status in (404, 409) and "battle" not in json.loads(content), "retry disclosed another player's battle")
    b.login("pvp-two@example.test")
    for browser, name, save in zip((a, b), (attacker, defender), saves):
        check_board(board(browser), name, delta)
        check(get(browser, queue) == {"state": "not_queued"}, "attack created a queue ticket")
        restored = get(browser, "/api/save/")
        # A fresh defender session has a new context, never a new save.
        expected = save if browser is a else {**save, "context": restored["context"]}
        check(restored == expected, "PvP changed a game save")
    for browser in (a, b, outsider):
        check(get(browser, match, 404).get("error") == "match_not_found", "ranked result exposed on old route")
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
    rival = get(b, mine)["clan"]
    check(rival["name"] == "Rivals" and rival["worldBossXP"] == 0, "opponent got clan data")
    b.logout()
    war_url = "/api/pvp/clan-attack/"
    war_payload = {"opponent": "Rivals", "request_id": str(uuid4())}
    check(a.request("/clan-wars/")[0] == 200 and b'id="accountClanWars"' in page and
          b"Clan Wars" in updates, "clan challenge UI missing")
    check(outsider.request(war_url, method="POST", snapshot=war_payload)[0] == 403,
          "outsider could attack")
    war_before = get(a, "/api/save/")
    war = get(a, war_url, method="POST", snapshot=war_payload, timeout=12)
    replay = war["battle"]
    check(len(replay["legs"]) == 1 and replay["legs"][0]["replay"]["units"]
          and replay["legs"][0]["first"] == attacker and replay["legs"][0]["second"] == defender,
          "wrong clan lineups")
    check(replay["delta"] == {"victory": 16, "defeat": -16, "double_death": 0}[replay["outcome"]]
          and sum(row["points"] for row in war["board"]["players"]) == 2000, "wrong clan settlement")
    check(get(a, war_url, method="POST", snapshot=war_payload) == war
          and get(a, "/api/save/") == war_before and get(a, mine)["clan"]["worldBossXP"] == 10,
          "clan retry changed points, XP or progress")
    check_board(board(a), attacker, delta)
    print("PILOT_CLAN_WARS_PASS offline clan, score, retry and unchanged player progress")
    print("PILOT_CLAN_XP_PASS one daily award, replay and Barracks threshold")
    print("PILOT_PVP_HTTP_PASS offline attack, ratings, replay, contention, isolation and unchanged saves")


if __name__ == "__main__":
    if sys.argv[1:] == ["--pvp-enabled"]:
        integrated_pvp()
    else:
        check(not sys.argv[1:], "unknown pilot check mode")
        default_off()
