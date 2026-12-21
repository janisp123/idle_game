"""Non-serving settings for bounded cleanup after the PvP schema is installed."""
from vigil_lab.pilot_settings import *  # noqa: F403

# Keep cleanup available through a public pause. No web routes are needed.
ROOT_URLCONF = "vigil_lab.pvp.maintenance_settings"
urlpatterns = []
VIGIL_PUBLIC_PVP = False
if "vigil_lab.pvp" not in INSTALLED_APPS:
    INSTALLED_APPS = [*INSTALLED_APPS, "vigil_lab.pvp"]
