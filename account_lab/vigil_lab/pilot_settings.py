"""Closed signup, HTTPS-only settings for the owner pilot."""
import os
from pathlib import Path

from .common_settings import *  # noqa: F403

HOST = "idlegame.paegle.dev"
if os.environ.get("VIGIL_OWNER_PILOT") != "1":
    raise RuntimeError("The closed owner pilot must be explicitly enabled.")
SECRET_KEY = os.environ["VIGIL_PILOT_SECRET"]
DB_PASSWORD = os.environ["VIGIL_DB_PASSWORD"]
if len(SECRET_KEY) < 50 or len(set(SECRET_KEY)) < 12 or len(DB_PASSWORD) < 24:
    raise RuntimeError("Owner pilot requires independent generated secrets.")
if SECRET_KEY == DB_PASSWORD:
    raise RuntimeError("Owner pilot secrets must be distinct.")
DEBUG = False
ALLOWED_HOSTS = [HOST]
CSRF_TRUSTED_ORIGINS = ["https://" + HOST]
SECURE_PROXY_SSL_HEADER = ("HTTP_X_FORWARDED_PROTO", "https")
SECURE_SSL_REDIRECT = True
SECURE_REFERRER_POLICY = "same-origin"
ROOT_URLCONF = "vigil_lab.pilot_urls"
ACCOUNT_ADAPTER = "vigil_lab.adapter.ClosedPilotAdapter"
EMAIL_BACKEND = "django.core.mail.backends.dummy.EmailBackend"
SESSION_COOKIE_NAME = "__Host-vigil-pilot-session"
SESSION_COOKIE_SECURE = True
CSRF_COOKIE_NAME = "__Host-vigil-pilot-csrf"
CSRF_COOKIE_SECURE = True
DATABASES = {"default": {
    "ENGINE": "django.db.backends.postgresql", "NAME": "vigil_pilot",
    "HOST": "db", "PORT": "5432", "USER": "vigil_app", "PASSWORD": DB_PASSWORD,
    "OPTIONS": {"connect_timeout": 4},
}}
