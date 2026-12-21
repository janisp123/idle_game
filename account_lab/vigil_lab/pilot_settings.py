"""HTTPS-only game settings. Public registration is disabled by default."""
import os

from .common_settings import *  # noqa: F403

HOST = "idlegame.paegle.dev"
if os.environ.get("VIGIL_OWNER_PILOT") != "1":
    raise RuntimeError("The dedicated game service must be explicitly enabled.")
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

# Closed stays the default. Do not start a broken public registration flow.
VIGIL_PUBLIC_SIGNUP = os.environ.get("VIGIL_PUBLIC_SIGNUP", "0") == "1"
VIGIL_WORLD_BOSS = os.environ.get("VIGIL_WORLD_BOSS") == "1" and VIGIL_PUBLIC_SIGNUP
# Stays off until the exact app image, single-container worker bounds and
# additive PvP database receipt have been independently approved.
_pvp_flag = os.environ.get("VIGIL_PUBLIC_PVP", "0")
if _pvp_flag not in {"0", "1"}:
    raise RuntimeError("Invalid public casual PvP switch.")
VIGIL_PUBLIC_PVP = _pvp_flag == "1"
if VIGIL_PUBLIC_PVP:
    if not VIGIL_PUBLIC_SIGNUP:
        raise RuntimeError("Casual PvP requires the public game settings.")
    VIGIL_PVP_NODE = "/opt/vigil-pvp/bin/node"
    INSTALLED_APPS = [*INSTALLED_APPS, "vigil_lab.pvp"]  # noqa: F405

_clan_flag = os.environ.get("VIGIL_PUBLIC_CLANS", "0")
if _clan_flag not in {"0", "1"}:
    raise RuntimeError("Invalid public clans switch.")
VIGIL_PUBLIC_CLANS = _clan_flag == "1"
VIGIL_WORLD_BOSS_CLAN_XP = (
    VIGIL_PUBLIC_CLANS and VIGIL_WORLD_BOSS and os.environ.get("VIGIL_WORLD_BOSS_CLAN_XP") == "1"
)
VIGIL_CLAN_MANAGEMENT_WRITES = VIGIL_PUBLIC_CLANS and os.environ.get("VIGIL_CLAN_MANAGEMENT_WRITES") == "1"
if VIGIL_PUBLIC_CLANS:
    if not VIGIL_PUBLIC_SIGNUP:
        raise RuntimeError("Public clans require the public game settings.")
    INSTALLED_APPS = [*INSTALLED_APPS, "vigil_clans"]  # noqa: F405
if VIGIL_PUBLIC_SIGNUP:
    ROOT_URLCONF = "vigil_lab.public_urls"
    ACCOUNT_ADAPTER = "allauth.account.adapter.DefaultAccountAdapter"
    LOGOUT_REDIRECT_URL = "/"
    ACCOUNT_FORMS = {"signup": "vigil_lab.turnstile.ProtectedSignupForm"}
    VIGIL_TURNSTILE_SITE_KEY = os.environ["VIGIL_TURNSTILE_SITE_KEY"].strip()
    VIGIL_TURNSTILE_SECRET = os.environ["VIGIL_TURNSTILE_SECRET"].strip()
    VIGIL_TURNSTILE_HOSTNAME = HOST
    if not all((VIGIL_TURNSTILE_SITE_KEY, VIGIL_TURNSTILE_SECRET)):
        raise RuntimeError("Public signup requires bot verification keys.")
    EMAIL_BACKEND = "django.core.mail.backends.smtp.EmailBackend"
    EMAIL_HOST = os.environ["VIGIL_SMTP_HOST"].strip()
    EMAIL_HOST_USER = os.environ["VIGIL_SMTP_USER"].strip()
    EMAIL_HOST_PASSWORD = os.environ["VIGIL_SMTP_PASSWORD"]
    DEFAULT_FROM_EMAIL = os.environ["VIGIL_SMTP_FROM"].strip()
    from django.core.validators import validate_email

    validate_email(DEFAULT_FROM_EMAIL)
    if not all((EMAIL_HOST, EMAIL_HOST_USER, EMAIL_HOST_PASSWORD)):
        raise RuntimeError("Public registration requires a working authenticated mail relay.")
    EMAIL_PORT = int(os.environ.get("VIGIL_SMTP_PORT", "587"))
    if EMAIL_PORT not in (465, 587):
        raise RuntimeError("Use authenticated TLS submission (465 or 587).")
    EMAIL_USE_SSL = EMAIL_PORT == 465
    EMAIL_USE_TLS = EMAIL_PORT == 587
    EMAIL_TIMEOUT = 8

    # Only the existing single HTTPS reverse proxy may reach this origin.
    # Activation must verify its trusted forwarding and private app listener.
    ALLAUTH_TRUSTED_PROXY_COUNT = 1
    ACCOUNT_RATE_LIMITS = {"signup": "5/m/ip", "reset_password": "8/m/ip,2/m/key"}
    # A private per-container tmpfs shared by both Gunicorn workers.
    CACHES = {"default": {
        "BACKEND": "django.core.cache.backends.filebased.FileBasedCache",
        "LOCATION": "/tmp/vigil-auth-cache",
        "OPTIONS": {"MAX_ENTRIES": 4096},
    }}

# Fixed approved linear-v1 rules. Changing the curve after activation
# requires preserving earned levels under the clan row lock.
# Stopping XP awards or the boss must not lift an already enabled clan cap.
VIGIL_CLAN_BARRACKS = VIGIL_PUBLIC_CLANS and os.environ.get("VIGIL_CLAN_BARRACKS") == "1"
VIGIL_CLAN_BARRACKS_VERSION = "linear-v1"
VIGIL_CLAN_BARRACKS_BASE_CAP = "10"
VIGIL_CLAN_BARRACKS_XP_STEP = "10"
