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

    def request(self, path, *, method="GET", form=None, snapshot=None, tls=True):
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
        conn = http.client.HTTPConnection("127.0.0.1", 18085, timeout=5)
        try:
            conn.request(method, path, body=data, headers=headers)
            response = conn.getresponse()
            body = response.read()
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

    def login(self):
        status, _ = self.request("/accounts/login/")
        check(status == 200 and "__Host-vigil-pilot-csrf" in self.cookies, "login form not ready")
        status, _ = self.request("/accounts/login/", method="POST",
                                 form={"login": OWNER, "password": PASSWORD,
                                       "csrfmiddlewaretoken": self.cookies["__Host-vigil-pilot-csrf"]})
        check(status == 302 and "__Host-vigil-pilot-session" in self.cookies, "login not accepted")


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
