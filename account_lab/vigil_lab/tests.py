import json
import re
from unittest.mock import patch

from allauth.account.models import EmailAddress
from django.contrib.auth import get_user_model
from django.core import mail
from django.test import Client, TestCase, override_settings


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

    def test_guest_route_plays_without_save_access(self):
        client = Client()
        response = client.get("/")
        self.assertContains(response, "Log in to save progress")
        self.assertContains(response, "Create an account")
        self.assertEqual(client.get("/lab-game/index.html?mode=guest").status_code, 200)
        self.assertEqual(client.get("/lab-game/index.html").status_code, 302)
        self.assertEqual(client.get("/api/save/").status_code, 401)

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

    def test_password_reset_revokes_old_login_and_preserves_save(self):
        email = "vigil-recovery@example.test"
        user = account(email)
        session = Client()
        login(session, email)
        self.assertEqual(save(session, self.read(session)).status_code, 200)

        request = Client()
        known = request.post("/accounts/password/reset/", {"email": email})
        self.assertEqual(known.status_code, 302)
        link = re.search(r"https?://testserver(/accounts/password/reset/key/\S+)", mail.outbox[-1].body)
        self.assertIsNotNone(link)
        reset_link = link.group(1)
        unknown = Client().post("/accounts/password/reset/", {"email": "vigil-missing@example.test"})
        self.assertEqual((unknown.status_code, unknown.url), (known.status_code, known.url))

        page = request.get(reset_link, follow=True)
        self.assertContains(page, 'name="password1"')
        path = page.request["PATH_INFO"]
        new_password = "Different synthetic recovery phrase 8759"
        result = request.post(path, {"password1": new_password, "password2": new_password}, follow=True)
        self.assertEqual(result.status_code, 200)
        user.refresh_from_db()
        self.assertTrue(user.check_password(new_password))
        self.assertEqual(session.get("/api/save/").status_code, 401)

        replay = Client().get(reset_link, follow=True)
        self.assertNotContains(replay, 'name="password1"')
        invalid = Client()
        invalid.post("/accounts/login/", {"login": email, "password": PASSWORD})
        self.assertEqual(invalid.get("/api/save/").status_code, 401)
        fresh = Client()
        fresh.post("/accounts/login/", {"login": email, "password": new_password})
        restored = self.read(fresh)
        self.assertEqual((restored["revision"], restored["snapshot"]["coins"]), (1, 42))

    def test_csrf_required_for_mutation(self):
        user = account("vigil-a@example.test")
        browser = Client(enforce_csrf_checks=True)
        browser.force_login(user, backend="django.contrib.auth.backends.ModelBackend")
        state = self.read(browser)
        self.assertEqual(save(browser, state).status_code, 403)
        self.assertEqual(self.read(browser)["revision"], 0)


@override_settings(ROOT_URLCONF="vigil_lab.public_urls",
                   ACCOUNT_ADAPTER="allauth.account.adapter.DefaultAccountAdapter",
                   EMAIL_BACKEND="django.core.mail.backends.locmem.EmailBackend")
class PublicEntryTests(TestCase):
    def test_public_signup_requires_verified_email_before_save_access(self):
        client = Client()
        guest = client.get("/")
        self.assertContains(guest, "Log in to save progress")
        self.assertNotContains(guest, "Use a synthetic account only")
        self.assertContains(guest, "/accounts/signup/")
        self.assertEqual(client.get("/health/").status_code, 200)
        self.assertEqual(client.get("/lab-game/index.html?mode=guest").status_code, 200)
        self.assertEqual(client.get("/lab-game/index.html").status_code, 302)
        self.assertEqual(client.get("/api/save/").status_code, 401)
        address = "public-fixture@example.net"
        response = client.post("/accounts/signup/", {
            "email": address, "password1": PASSWORD, "password2": PASSWORD,
        })
        self.assertEqual(response.status_code, 302)
        self.assertTrue(get_user_model().objects.filter(email=address).exists())
        self.assertEqual(mail.outbox[-1].to, [address])
        self.assertEqual(client.get("/api/save/").status_code, 401)
        link = re.search(r"https?://testserver(/accounts/confirm-email/\S+)", mail.outbox[-1].body)
        self.assertIsNotNone(link)
        self.assertEqual(client.post(link.group(1)).status_code, 302)
        login(client, address)
        self.assertEqual(client.get("/api/save/").status_code, 200)
        self.assertContains(client.get("/account-lab/"), address)
        self.assertEqual(client.get("/").url, "/account-lab/")


@override_settings(ROOT_URLCONF="vigil_lab.public_urls",
                   ACCOUNT_ADAPTER="allauth.account.adapter.DefaultAccountAdapter",
                   ACCOUNT_FORMS={"signup": "vigil_lab.turnstile.ProtectedSignupForm"},
                   EMAIL_BACKEND="django.core.mail.backends.locmem.EmailBackend",
                   ACCOUNT_RATE_LIMITS=False,
                   VIGIL_TURNSTILE_SITE_KEY="fixture-site",
                   VIGIL_TURNSTILE_SECRET="fixture-secret",
                   VIGIL_TURNSTILE_HOSTNAME="idlegame.paegle.dev")
class ProtectedSignupTests(TestCase):
    def setUp(self):
        self.address = "captcha-fixture@example.net"
        self.form = {"email": self.address, "password1": PASSWORD, "password2": PASSWORD}

    def assert_no_account_or_mail(self):
        self.assertFalse(get_user_model().objects.filter(email=self.address).exists())
        self.assertFalse(getattr(mail, "outbox", []))

    def test_widget_only_on_signup_and_no_token_never_creates_account(self):
        markup = b"challenges.cloudflare.com/turnstile"
        self.assertContains(self.client.get("/accounts/signup/"), markup.decode())
        for path in ("/", "/accounts/login/", "/accounts/password/reset/"):
            self.assertNotContains(self.client.get(path), markup.decode())
        with patch("vigil_lab.turnstile.urlopen") as post:
            self.assertContains(self.client.post("/accounts/signup/", self.form), "The bot check did not pass")
            post.assert_not_called()
        self.assert_no_account_or_mail()

    def test_failed_validation_never_creates_account(self):
        self.form["cf-turnstile-response"] = "mock-token"
        cases = [
            {"success": False},
            {"success": True, "hostname": "another.example.net", "action": "signup"},
            {"success": True, "hostname": "idlegame.paegle.dev", "action": "different"},
        ]
        for reply in cases:
            with patch("vigil_lab.turnstile.urlopen") as post:
                post.return_value.__enter__.return_value.read.return_value = json.dumps(reply).encode()
                self.assertContains(self.client.post("/accounts/signup/", self.form), "The bot check did not pass")
            self.assert_no_account_or_mail()
        with patch("vigil_lab.turnstile.urlopen", side_effect=TimeoutError):
            self.assertContains(self.client.post("/accounts/signup/", self.form), "The bot check did not pass")
        self.assert_no_account_or_mail()

    def test_valid_bot_check_still_requires_email_verification(self):
        self.form["cf-turnstile-response"] = "mock-token"
        with patch("vigil_lab.turnstile.urlopen") as post:
            post.return_value.__enter__.return_value.read.return_value = json.dumps({
                "success": True, "hostname": "idlegame.paegle.dev", "action": "signup",
            }).encode()
            self.assertEqual(self.client.post("/accounts/signup/", self.form).status_code, 302)
            post.assert_called_once()
        self.assertTrue(get_user_model().objects.filter(email=self.address).exists())
        self.assertEqual(mail.outbox[-1].to, [self.address])
        self.assertEqual(self.client.get("/api/save/").status_code, 401)


@override_settings(ROOT_URLCONF="vigil_lab.public_urls")
class AccountHeaderTests(TestCase):
    def test_guest_branding_is_public_without_account_data(self):
        client = Client()
        guest = client.get("/")
        self.assertContains(guest, "Log in to save progress")
        self.assertContains(guest, 'rel="icon" href="/lab-game/vigil-crest.svg"')
        self.assertContains(guest, 'property="og:image" content="http://testserver/lab-game/vigil-share.jpg"')
        self.assertNotContains(guest, 'id="accountEmail"')
        for path, mime in (("vigil-crest.svg", "image/svg+xml"), ("vigil-share.jpg", "image/jpeg")):
            response = client.get("/lab-game/" + path)
            self.assertEqual(response.status_code, 200)
            self.assertEqual(response.headers["Content-Type"], mime)
            # Exhaust the test client's wrapped stream so it keeps the
            # test transaction's PostgreSQL connection open on close.
            data = b"".join(response.streaming_content)
            self.assertTrue(data.startswith(b"\xff\xd8") if path.endswith(".jpg") else b"<svg" in data)

    def test_panel_only_shows_current_account_and_is_not_cacheable(self):
        a = account("display-a@example.test")
        b = account("display-b@example.test")
        a.first_name = "Gold Warden"
        a.save(update_fields=["first_name"])
        client = Client()
        login(client, a.email)
        page = client.get("/account-lab/")
        self.assertContains(page, a.email)
        self.assertContains(page, "Gold Warden")
        self.assertNotContains(page, b.email)
        self.assertIn("no-store", page.headers["Cache-Control"])
        other = Client()
        login(other, b.email)
        other_page = other.get("/account-lab/")
        self.assertContains(other_page, "My account")
        self.assertNotContains(other_page, a.email)
        self.assertNotContains(other_page, "Gold Warden")

    def test_name_is_csrf_and_session_bound_and_does_not_change_sign_in(self):
        first = account("name-a@example.test")
        second = account("name-b@example.test")
        client = Client(enforce_csrf_checks=True)
        client.force_login(first)
        page = client.get("/account-lab/")
        data = {"player_name": "Zelta Sargs",
                "profile_context": page.context["profile_context"]}
        self.assertEqual(client.post("/account-lab/", data).status_code, 403)
        token = re.search(rb'name="csrfmiddlewaretoken" value="([^"]+)"', page.content)[1].decode()
        data["csrfmiddlewaretoken"] = token
        def submit(fields):
            from urllib.parse import urlencode
            return client.post("/account-lab/", urlencode(fields),
                               content_type="application/x-www-form-urlencoded")
        self.assertEqual(submit(data).json(), {"player_name": "Zelta Sargs"})
        self.assertEqual(submit({**data, "player_name": "x" * 33}).status_code, 400)
        self.assertEqual(submit({**data, "player_name": "ab\u202ecd"}).status_code, 400)
        self.assertEqual(submit({**data, "user_id": second.pk}).status_code, 400)
        self.assertEqual(submit({**data, "profile_context": "old"}).status_code, 409)
        first.refresh_from_db()
        second.refresh_from_db()
        self.assertEqual(first.first_name, "Zelta Sargs")
        self.assertEqual(first.email, "name-a@example.test")
        self.assertEqual(second.first_name, "")

class PresenceTests(TestCase):
    def test_guest_reads_only_total_and_cannot_register_presence(self):
        from .models import PlayerPresence

        guest = Client()
        response = guest.get("/api/presence/")
        self.assertEqual(response.json(), {"online": 0})
        self.assertIn("no-store", response.headers["Cache-Control"])
        self.assertEqual(guest.post("/api/presence/").status_code, 401)
        self.assertFalse(PlayerPresence.objects.exists())

    def test_two_devices_count_once_and_stale_accounts_expire(self):
        from datetime import timedelta
        from django.utils import timezone
        from .models import PlayerPresence, PlayerSave

        a, b = Client(), Client()
        user = account("vigil-online@example.test")
        a.force_login(user)
        b.force_login(user)
        self.assertEqual(a.post("/api/presence/").json(), {"online": 1})
        previous = PlayerPresence.objects.get(owner=user).seen_at
        self.assertEqual(b.post("/api/presence/").json(), {"online": 1})
        self.assertEqual(PlayerPresence.objects.get(owner=user).seen_at, previous)
        PlayerPresence.objects.filter(owner=user).update(seen_at=timezone.now() - timedelta(minutes=3))
        self.assertEqual(Client().get("/api/presence/").json(), {"online": 0})
        self.assertEqual(a.post("/api/presence/").json(), {"online": 1})
        self.assertFalse(PlayerSave.objects.exists())

    def test_only_verified_users_with_csrf_can_heartbeat(self):
        protected = Client(enforce_csrf_checks=True)
        user = account("vigil-online-csrf@example.test")
        protected.force_login(user)
        self.assertEqual(protected.post("/api/presence/").status_code, 403)
        play = protected.get("/account-lab/")
        self.assertContains(play, "data-presence-signed-in")
        from django.conf import settings
        self.assertEqual(protected.post("/api/presence/", HTTP_X_CSRFTOKEN=protected.cookies[settings.CSRF_COOKIE_NAME].value).json(),
                         {"online": 1})
        user.emailaddress_set.update(verified=False)
        self.assertEqual(protected.post("/api/presence/", HTTP_X_CSRFTOKEN=protected.cookies[settings.CSRF_COOKIE_NAME].value).status_code, 401)
