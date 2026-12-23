"""Both installed apps in the disposable account lab."""
from .lab_settings import *  # noqa: F403

INSTALLED_APPS = [*INSTALLED_APPS, "vigil_clans"]  # noqa: F405
VIGIL_PUBLIC_CLANS = True
