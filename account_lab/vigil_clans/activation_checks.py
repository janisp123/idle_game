"""Check production URL gates in fresh processes with dummy settings, no network or DB."""
import os
import subprocess
import sys

from django.test import SimpleTestCase


class ClanActivationChecks(SimpleTestCase):
    def test_public_clans_require_an_explicit_flag(self):
        env = {
            **os.environ,
            "DJANGO_SETTINGS_MODULE": "vigil_lab.pilot_settings",
            "VIGIL_OWNER_PILOT": "1",
            "VIGIL_PILOT_SECRET": "0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ",
            "VIGIL_DB_PASSWORD": "A-different-synthetic-password-used-only-in-tests",
            "VIGIL_PUBLIC_SIGNUP": "1",
            "VIGIL_TURNSTILE_SITE_KEY": "fixture",
            "VIGIL_TURNSTILE_SECRET": "fixture",
            "VIGIL_SMTP_HOST": "smtp.example.test",
            "VIGIL_SMTP_USER": "test@example.test",
            "VIGIL_SMTP_PASSWORD": "unused-fixture",
            "VIGIL_SMTP_FROM": "test@example.test",
        }
        fixture = """
import os
import django
django.setup()
from django.apps import apps
from django.urls import Resolver404, resolve, reverse
assert apps.is_installed("vigil_clans") == (os.environ["VIGIL_PUBLIC_CLANS"] == "1")
from django.conf import settings
assert settings.VIGIL_CLAN_BARRACKS == (os.environ["EXPECTED_BARRACKS"] == "1")

assert reverse("account_play") == "/account-lab/"
try:
    match = resolve("/clans/")
except Resolver404:
    assert os.environ["VIGIL_PUBLIC_CLANS"] == "0"
else:
    assert os.environ["VIGIL_PUBLIC_CLANS"] == "1"
    assert match.view_name == "vigil_clans:directory"
"""
        for flag, barracks, boss, award, expected in (
            ("0", "0", "0", "0", "0"),
            ("1", "0", "1", "1", "0"),
            ("0", "1", "1", "1", "0"),
            ("1", "1", "0", "1", "1"),
            ("1", "1", "1", "0", "1"),
            ("1", "1", "1", "1", "1"),
        ):
            with self.subTest(flag=flag, barracks=barracks, boss=boss, award=award):
                result = subprocess.run(
                    [sys.executable, "-c", fixture], env={
                        **env, "VIGIL_PUBLIC_CLANS": flag, "VIGIL_CLAN_BARRACKS": barracks,
                        "VIGIL_WORLD_BOSS": boss, "VIGIL_WORLD_BOSS_CLAN_XP": award,
                        "EXPECTED_BARRACKS": expected,
                    },
                    capture_output=True, text=True, timeout=20,
                )
                self.assertEqual(result.returncode, 0, result.stderr)
