"""Loopback-only synthetic account settings. Not a deployment configuration."""
import os
import tempfile
from pathlib import Path

from django.core.management.utils import get_random_secret_key

from .common_settings import *  # noqa: F403

if os.environ.get("VIGIL_DISPOSABLE_ACCOUNTS") != "1":
    raise RuntimeError("Enable this only in a disposable local account lab.")

BASE = Path(__file__).resolve().parents[2]
SECRET_KEY = get_random_secret_key()
DEBUG = False
ALLOWED_HOSTS = ["localhost", "127.0.0.1", "testserver"]
ROOT_URLCONF = "vigil_lab.urls"
# LiveServerTestCase's static and media handlers require URL strings.
ACCOUNT_ADAPTER = "vigil_lab.adapter.SyntheticAccountAdapter"
EMAIL_BACKEND = "django.core.mail.backends.console.EmailBackend"
DEFAULT_FROM_EMAIL = "vigil-lab@example.test"
SESSION_COOKIE_NAME = "vigil_synthetic_session"
CSRF_COOKIE_NAME = "vigil_synthetic_csrf"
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
