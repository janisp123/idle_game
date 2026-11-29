import json
import os
import secrets
from pathlib import Path
from django.contrib.auth import get_user_model
from django.test import Client, TestCase, override_settings
from .models import PlayerSave

class AccountPersistenceTests(TestCase):
    def setUp(self):
        self.password = secrets.token_urlsafe(32)
        self.first = get_user_model().objects.create_user(username="alpha-one", password=self.password)
        self.second = get_user_model().objects.create_user(username="alpha-two", password=self.password)
        self.browser = Client(enforce_csrf_checks=True)
        self.other = Client(enforce_csrf_checks=True)
        self.snapshot = json.loads(Path(os.environ["VIGIL_LAB_FIXTURE"]).read_text())
        self.assertEqual(self.snapshot["managerVersion"], 5)

    def token(self, browser):
        return browser.get("/api/csrf/", secure=True).json()["csrfToken"]

    def write(self, browser, method, path, data, token=None):
        token = token or self.token(browser)
        return getattr(browser, method)(path, data=json.dumps(data), content_type="application/json",
            secure=True, HTTP_ORIGIN="https://testserver", HTTP_X_CSRFTOKEN=token)

    def login(self, browser, name):
        response = self.write(browser, "post", "/api/account/login/", {"username": name, "password": self.password})
        self.assertEqual(response.status_code, 200)
        cookie = response.cookies["__Host-vigil-session"]
        self.assertTrue(cookie["secure"] and cookie["httponly"])
        self.assertEqual(cookie["samesite"], "Lax")

    def put(self, browser, revision, snapshot=None):
        return self.write(browser, "put", "/api/save/", {"expectedRevision": revision,
            "snapshot": self.snapshot if snapshot is None else snapshot})

    def test_registration_closed_by_default(self):
        self.assertEqual(self.write(self.browser, "post", "/api/account/register/",
            {"username":"new-test", "password":self.password}).status_code, 403)

    @override_settings(VIGIL_LAB_REGISTRATION=True)
    def test_synthetic_registration_hash_and_duplicate(self):
        data = {"username":"new-test", "password":self.password}
        self.assertEqual(self.write(self.browser, "post", "/api/account/register/", data).status_code, 201)
        user = get_user_model().objects.get(username="new-test")
        self.assertNotEqual(user.password, self.password)
        self.assertTrue(user.check_password(self.password))
        self.assertEqual(PlayerSave.objects.get(owner=user).revision, 0)
        self.assertEqual(self.write(self.browser, "post", "/api/account/register/", data).status_code, 400)

    def test_persistence_across_logout_and_new_browser(self):
        self.login(self.browser, "alpha-one")
        self.assertEqual(self.put(self.browser, 0).json(), {"revision":1})
        self.assertEqual(self.write(self.browser, "post", "/api/account/logout/", {}).status_code, 200)
        self.assertEqual(self.browser.get("/api/save/", secure=True).status_code, 401)
        self.login(self.other, "alpha-one")
        self.assertEqual(self.other.get("/api/save/", secure=True).json(), {"revision":1, "snapshot":self.snapshot})

    def test_conflicting_device_and_account_isolation(self):
        self.login(self.browser, "alpha-one")
        self.login(self.other, "alpha-one")
        self.assertEqual(self.put(self.browser, 0).status_code, 200)
        self.assertEqual(self.put(self.other, 0).status_code, 409)
        self.assertEqual(self.other.get("/api/save/", secure=True).json()["snapshot"], self.snapshot)
        self.write(self.other, "post", "/api/account/logout/", {})
        self.login(self.other, "alpha-two")
        self.assertEqual(self.other.get("/api/save/", secure=True).json(), {"revision":0,"snapshot":None})
        self.assertEqual(self.write(self.other, "put", "/api/save/", {
            "ownerId": self.first.pk, "expectedRevision":0, "snapshot":self.snapshot}).status_code, 400)

    def test_csrf_and_bad_password(self):
        self.assertEqual(self.browser.get("/api/save/", secure=True).status_code, 401)
        denied = self.browser.post("/api/account/login/", data=json.dumps({"username":"alpha-one","password":self.password}),
            content_type="application/json", secure=True)
        self.assertEqual(denied.status_code, 403)
        self.assertEqual(self.write(self.browser, "post", "/api/account/login/",
            {"username":"alpha-one","password":"not-the-password"}).status_code, 401)
        self.login(self.browser, "alpha-one")
        self.assertEqual(self.put(self.browser, 0, {"arenaOnly":True}).status_code, 400)
        self.assertEqual(self.put(self.browser, True).status_code, 400)
        token = self.token(self.browser)
        denied = self.browser.put("/api/save/", data=json.dumps({"expectedRevision":0,"snapshot":self.snapshot}),
            content_type="application/json", secure=True, HTTP_ORIGIN="https://untrusted.example", HTTP_X_CSRFTOKEN=token)
        self.assertEqual(denied.status_code, 403)
        self.assertEqual(PlayerSave.objects.count(), 0)
