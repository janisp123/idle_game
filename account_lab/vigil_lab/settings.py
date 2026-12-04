"""Loopback-only synthetic account settings. Not a deployment configuration."""
import os
import tempfile
from pathlib import Path

from django.core.management.utils import get_random_secret_key

if os.environ.get("VIGIL_DISPOSABLE_ACCOUNTS") != "1":
    raise RuntimeError("Enable this only in a disposable local account lab.")

BASE = Path(__file__).resolve().parents[2]
SECRET_KEY = get_random_secret_key()
DEBUG = False
ALLOWED_HOSTS = ["localhost", "127.0.0.1", "testserver"]
ROOT_URLCONF = "vigil_lab.urls"
# LiveServerTestCase's static and media handlers require URL strings.
STATIC_URL = "/static/"
MEDIA_URL = "/media/"
INSTALLED_APPS = [
    "django.contrib.auth", "django.contrib.contenttypes", "django.contrib.sessions",
    "django.contrib.messages", "allauth", "allauth.account", "vigil_lab",
]
MIDDLEWARE = [
    "django.middleware.security.SecurityMiddleware",
    "django.contrib.sessions.middleware.SessionMiddleware",
    "django.middleware.common.CommonMiddleware",
    "django.middleware.csrf.CsrfViewMiddleware",
    "django.contrib.auth.middleware.AuthenticationMiddleware",
    "django.contrib.messages.middleware.MessageMiddleware",
    "django.middleware.clickjacking.XFrameOptionsMiddleware",
    "allauth.account.middleware.AccountMiddleware",
]
TEMPLATES = [{
    "BACKEND": "django.template.backends.django.DjangoTemplates", "APP_DIRS": True,
    "OPTIONS": {"context_processors": [
        "django.template.context_processors.request",
        "django.contrib.auth.context_processors.auth",
        "django.contrib.messages.context_processors.messages",
    ]},
}]
AUTHENTICATION_BACKENDS = [
    "django.contrib.auth.backends.ModelBackend",
    "allauth.account.auth_backends.AuthenticationBackend",
]
AUTH_PASSWORD_VALIDATORS = [
    {"NAME": "django.contrib.auth.password_validation.MinimumLengthValidator"},
    {"NAME": "django.contrib.auth.password_validation.CommonPasswordValidator"},
]
ACCOUNT_ADAPTER = "vigil_lab.adapter.SyntheticAccountAdapter"
ACCOUNT_LOGIN_METHODS = {"email"}
ACCOUNT_SIGNUP_FIELDS = ["email*", "password1*", "password2*"]
ACCOUNT_EMAIL_VERIFICATION = "mandatory"
ACCOUNT_PREVENT_ENUMERATION = "strict"
EMAIL_BACKEND = "django.core.mail.backends.console.EmailBackend"
DEFAULT_FROM_EMAIL = "vigil-lab@example.test"
LOGIN_REDIRECT_URL = "/account-lab/"
LOGOUT_REDIRECT_URL = "/accounts/login/"
SESSION_ENGINE = "django.contrib.sessions.backends.db"
SESSION_COOKIE_NAME = "vigil_synthetic_session"
SESSION_COOKIE_HTTPONLY = True
SESSION_COOKIE_SAMESITE = "Lax"
CSRF_COOKIE_NAME = "vigil_synthetic_csrf"
CSRF_COOKIE_HTTPONLY = True
X_FRAME_OPTIONS = "SAMEORIGIN"
SECURE_CONTENT_TYPE_NOSNIFF = True
DATA_UPLOAD_MAX_MEMORY_SIZE = 256 * 1024
DEFAULT_AUTO_FIELD = "django.db.models.BigAutoField"
USE_TZ = True
# SQLite is only for the loopback smoke test. Production settings are not included.
DATABASES = {"default": {
    "ENGINE": "django.db.backends.sqlite3",
    "NAME": os.environ.get("VIGIL_LAB_DB", str(Path(tempfile.gettempdir()) / "vigil-lab.sqlite3")),
}}

# PostgreSQL is selected only by the disposable CI runner and only through
# a private Unix socket that it owns. No URL, host or password is accepted.
if socket_dir := os.environ.get("VIGIL_CI_PG_SOCKET"):
    import pwd
    import stat

    if os.environ.get("GITHUB_ACTIONS") != "true" or os.environ.get("RUNNER_ENVIRONMENT") != "github-hosted":
        raise RuntimeError("The PostgreSQL fixture is hosted-CI only.")
    root = Path(os.environ["RUNNER_TEMP"]).resolve(strict=True)
    directory = Path(socket_dir)
    path = directory.resolve(strict=True)
    info = path.stat()
    if (path != directory or path.parent != root or not path.name.startswith("vigil-pg.")
            or not stat.S_ISDIR(info.st_mode) or info.st_uid != os.getuid()
            or stat.S_IMODE(info.st_mode) != 0o700):
        raise RuntimeError("Only the runner-owned private fixture socket is supported.")
    DATABASES["default"] = {
        "ENGINE": "django.db.backends.postgresql", "HOST": str(path), "PORT": "54019",
        "NAME": ("vigil_restored" if os.environ.get("VIGIL_CI_PG_RESTORED") == "1"
                 else "vigil_synthetic"), "USER": pwd.getpwuid(os.getuid()).pw_name,
        "OPTIONS": {"connect_timeout": 4},
    }
