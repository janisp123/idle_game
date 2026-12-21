"""Only for synthetic tests. Never use as deployment settings."""
from vigil_lab.settings import *  # noqa: F403

INSTALLED_APPS = [*INSTALLED_APPS, "vigil_lab.pvp.apps.PvpConfig"]
ROOT_URLCONF = "vigil_lab.pvp.lab_urls"

# Use a dedicated fresh path from a disposable directory to exercise
# concurrent joins on local SQLite; default in-memory tests skip that case.
if os.environ.get("VIGIL_PVP_TEST_DB"):
    DATABASES["default"]["TEST"] = {"NAME": os.environ["VIGIL_PVP_TEST_DB"]}

VIGIL_PVP_LAB_RUNNER = True
