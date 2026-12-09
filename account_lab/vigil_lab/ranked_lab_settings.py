"""Disposable opt-in only. Public app settings do not install the ranked app."""
from .clan_lab_settings import *  # noqa: F403

INSTALLED_APPS = [*INSTALLED_APPS, "vigil_ranked"]  # noqa: F405
ROOT_URLCONF = "vigil_lab.ranked_lab_urls"
