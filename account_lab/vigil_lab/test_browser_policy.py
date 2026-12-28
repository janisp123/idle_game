from importlib.util import find_spec
from types import SimpleNamespace
from unittest import TestCase

from allauth.account.models import EmailAddress
from django.conf import settings
from django.contrib.auth import get_user_model
from django.test import TestCase as DatabaseTestCase, override_settings


class BrowserPolicyTests(TestCase):
    def middleware(self):
        self.assertIsNotNone(find_spec("vigil_lab.browser_policy"), "Vigil has no HTML browser policy")
        from vigil_lab.browser_policy import BrowserPolicy

        return BrowserPolicy

    def serve(self, content_type, path="/", extra=None):
        response = SimpleNamespace(headers={"Content-Type": content_type, **(extra or {})})
        return self.middleware()(lambda request: response)(SimpleNamespace(path=path))

    def test_enforced_policy_on_documents(self):
        headers = self.serve("text/html; charset=utf-8").headers
        self.assertIn("object-src 'none'", headers["Content-Security-Policy"])
        self.assertIn("frame-ancestors 'self'", headers["Content-Security-Policy"])
        self.assertIn("form-action 'self'", headers["Content-Security-Policy"])
        self.assertNotIn("script-src", headers["Content-Security-Policy"])

    def test_script_policy_is_report_only_without_external_collection(self):
        policy = self.serve("text/html").headers["Content-Security-Policy-Report-Only"]
        self.assertIn("script-src 'self' https://challenges.cloudflare.com", policy)
        self.assertNotIn("unsafe-inline", policy)
        self.assertNotIn("report-uri", policy)
        self.assertNotIn("report-to", policy)

    def test_leaves_non_documents_and_existing_policies_untouched(self):
        self.assertEqual(self.serve("application/json", "/api/save/").headers,
                         {"Content-Type": "application/json"})
        headers = self.serve("text/html", extra={"Content-Security-Policy": "default-src 'none'"}).headers
        self.assertEqual(headers["Content-Security-Policy"], "default-src 'none'")


@override_settings(
    ROOT_URLCONF="vigil_lab.urls",
    MIDDLEWARE=["vigil_lab.browser_policy.BrowserPolicy", *settings.MIDDLEWARE],
)
class DocumentRouteTests(DatabaseTestCase):
    def assert_document(self, path):
        with self.subTest(path=path):
            response = self.client.get(path)
            self.assertEqual(response.status_code, 200)
            self.assertTrue(response["Content-Type"].startswith("text/html"))
            self.assertIn("frame-ancestors 'self'", response["Content-Security-Policy"])
            self.assertNotIn("script-src", response["Content-Security-Policy"])
            self.assertIn("script-src", response["Content-Security-Policy-Report-Only"])

    def test_guest_login_and_verified_shell(self):
        for path in ("/", "/accounts/login/", "/lab-game/index.html?mode=guest"):
            self.assert_document(path)
        email = "fixture@example.test"
        user = get_user_model().objects.create_user(username=email, email=email)
        EmailAddress.objects.create(user=user, email=email, primary=True, verified=True)
        self.client.force_login(user)
        for path in ("/account-lab/", "/lab-game/index.html"):
            self.assert_document(path)
        for path in ("/account-lab/client.mjs", "/lab-game/account-shell.css", "/api/save/"):
            with self.subTest(path=path):
                response = self.client.get(path)
                self.assertEqual(response.status_code, 200)
                self.assertNotIn("Content-Security-Policy", response.headers)
                self.assertNotIn("Content-Security-Policy-Report-Only", response.headers)
