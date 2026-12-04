import re

from allauth.account.models import EmailAddress
from django.contrib.auth import get_user_model
from django.core import mail
from django.test import Client, TestCase


PASSWORD = "Synthetic-only lab phrase 4089"


def login(client, email):
    response = client.post("/accounts/login/", {"login": email, "password": PASSWORD})
    if response.status_code != 302:
        raise AssertionError(f"Local sign-in failed: {response.status_code}")
    return response


def account(email):
    user = get_user_model().objects.create_user(username=email, email=email, password=PASSWORD)
    EmailAddress.objects.create(user=user, email=email, primary=True, verified=True)
    return user


def save(client, state, *, revision=None, clock=None):
    snapshot = {"arenaOnly": True, "managerVersion": 5, "settledAtMs": 1234567,
                "managerClock": clock, "coins": 42}
    return client.put("/api/save/", {"context": state["context"],
                      "revision": state["revision"] if revision is None else revision,
                      "snapshot": snapshot}, content_type="application/json")


class AccountLabTests(TestCase):
    def read(self, client):
        response = client.get("/api/save/")
        self.assertEqual(response.status_code, 200)
        self.assertIn("no-store", response.headers["Cache-Control"])
        return response.json()

    def test_signup_verify_logout_then_fresh_device_recovers_save(self):
        first, second = Client(), Client()
        email = "vigil-a@example.test"
        signup = first.post("/accounts/signup/", {"email": email, "password1": PASSWORD, "password2": PASSWORD})
        self.assertEqual(signup.status_code, 302)
        self.assertEqual(first.get("/api/save/").status_code, 401)
        self.assertTrue(mail.outbox)
        link = re.search(r"https?://testserver(/accounts/confirm-email/\S+)", mail.outbox[0].body)
        self.assertIsNotNone(link)
        self.assertEqual(first.post(link.group(1)).status_code, 302)
        login(first, email)
        before = self.read(first)
        self.assertEqual(before["revision"], 0)
        self.assertEqual(save(first, before).json(), {"revision": 1})
        self.assertEqual(first.post("/accounts/logout/").status_code, 302)
        self.assertEqual(first.get("/api/save/").status_code, 401)
        login(second, email)
        restored = self.read(second)
        self.assertEqual(restored["revision"], 1)
        self.assertEqual(restored["snapshot"]["coins"], 42)
        self.assertNotEqual(restored["context"], before["context"])

    def test_real_email_not_collected_by_lab(self):
        Client().post("/accounts/signup/", {"email": "not-a-lab@example.com",
                      "password1": PASSWORD, "password2": PASSWORD})
        self.assertFalse(get_user_model().objects.filter(email="not-a-lab@example.com").exists())
        self.assertEqual(len(mail.outbox), 0)

    def test_second_account_clean_and_stale_tab_cannot_overwrite(self):
        a = account("vigil-a@example.test")
        account("vigil-b@example.test")
        device = Client()
        login(device, a.email)
        stale = self.read(device)
        self.assertEqual(save(device, stale).status_code, 200)
        device.post("/accounts/logout/")
        login(device, "vigil-b@example.test")
        self.assertEqual(save(device, stale).json()["error"], "account_session_changed")
        fresh = self.read(device)
        self.assertEqual(fresh["revision"], 0)
        self.assertIsNone(fresh["snapshot"])

    def test_revision_conflict_and_reject_alpha_clock(self):
        a = account("vigil-a@example.test")
        left, right = Client(), Client()
        login(left, a.email)
        login(right, a.email)
        one, two = self.read(left), self.read(right)
        self.assertEqual(save(left, one, clock={"speed": 10}).status_code, 400)
        self.assertEqual(save(left, one).status_code, 200)
        conflict = save(right, two)
        self.assertEqual(conflict.status_code, 409)
        self.assertEqual(conflict.json(), {"error": "revision_conflict", "revision": 1})

    def test_csrf_required_for_mutation(self):
        user = account("vigil-a@example.test")
        browser = Client(enforce_csrf_checks=True)
        browser.force_login(user, backend="django.contrib.auth.backends.ModelBackend")
        state = self.read(browser)
        self.assertEqual(save(browser, state).status_code, 403)
        self.assertEqual(self.read(browser)["revision"], 0)
