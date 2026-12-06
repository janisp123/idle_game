"""Opt-in disposable clan preview; not imported by the public or pilot app."""
from .settings import *  # noqa: F403

INSTALLED_APPS = [*INSTALLED_APPS, "vigil_clans"]  # noqa: F405
ROOT_URLCONF = "vigil_lab.clan_lab_urls"
