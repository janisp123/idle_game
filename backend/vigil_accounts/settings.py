"""Explicitly disposable test settings; not production server configuration."""
import os

if os.environ.get("VIGIL_DISPOSABLE_LAB") != "1":
    raise RuntimeError("Account lab disabled outside an explicitly disposable environment.")

SECRET_KEY = os.environ["VIGIL_LAB_SECRET"]
DEBUG = False
ALLOWED_HOSTS = ["localhost", "testserver", "127.0.0.1"]
ROOT_URLCONF = "vigil_accounts.urls"
INSTALLED_APPS = [
    "django.contrib.auth", "django.contrib.contenttypes", "django.contrib.sessions",
    "vigil_accounts",
]
MIDDLEWARE = [
    "django.middleware.security.SecurityMiddleware",
    "django.contrib.sessions.middleware.SessionMiddleware",
    "django.middleware.common.CommonMiddleware",
    "django.middleware.csrf.CsrfViewMiddleware",
    "django.contrib.auth.middleware.AuthenticationMiddleware",
]
DATABASES = {"default": {
    "ENGINE": "django.db.backends.postgresql",
    "NAME": os.environ["VIGIL_LAB_DB_NAME"],
    "USER": os.environ["VIGIL_LAB_DB_USER"],
    "PASSWORD": os.environ["VIGIL_LAB_DB_PASSWORD"],
    "HOST": "127.0.0.1",
    "PORT": os.environ.get("VIGIL_LAB_DB_PORT", "5432"),
}}
AUTH_PASSWORD_VALIDATORS = [
    {"NAME": "django.contrib.auth.password_validation.UserAttributeSimilarityValidator"},
    {"NAME": "django.contrib.auth.password_validation.MinimumLengthValidator", "OPTIONS": {"min_length": 12}},
    {"NAME": "django.contrib.auth.password_validation.CommonPasswordValidator"},
    {"NAME": "django.contrib.auth.password_validation.NumericPasswordValidator"},
]
DEFAULT_AUTO_FIELD = "django.db.models.BigAutoField"
USE_TZ = True
SECURE_SSL_REDIRECT = True
SESSION_COOKIE_NAME = "__Host-vigil-session"
SESSION_COOKIE_SECURE = True
SESSION_COOKIE_HTTPONLY = True
SESSION_COOKIE_SAMESITE = "Lax"
SESSION_COOKIE_AGE = 86400
CSRF_COOKIE_NAME = "__Host-vigil-csrf"
CSRF_COOKIE_SECURE = True
CSRF_COOKIE_HTTPONLY = True
CSRF_COOKIE_SAMESITE = "Lax"
DATA_UPLOAD_MAX_MEMORY_SIZE = 2 * 1024 * 1024
VIGIL_LAB_REGISTRATION = False
