"""Public game with allauth email verification and reset; no admin route."""
from allauth.account.views import LoginView, SignupView
from django.conf import settings
from django.urls import include, path, re_path

from .presence import presence, presence_client
from . import leaderboard, views
from .pilot_urls import build_identity, health

from .world_boss import VIEW_PATH, world_boss

urlpatterns = [
    path(VIEW_PATH.lstrip("/"), world_boss),
    path("", views.guest_play),
    path("accounts/signup/", SignupView.as_view(template_name="vigil_lab/protected_signup.html"), name="account_signup"),
    path("accounts/login/", LoginView.as_view(template_name="vigil_lab/login.html"), name="account_login"),
    path("accounts/", include("allauth.urls")),
    path("account-lab/", views.play, name="account_play"),
    path("account-lab/client.mjs", views.lab_client),
    path("api/save/", views.save),
    path("api/presence/", presence),
    path("account-lab/presence.mjs", presence_client),
    path("leaderboard/", leaderboard.fighting_leaderboard, name="fighting_leaderboard"),
    path("health/", health),
    path("health/build/", build_identity),
    re_path(r"^lab-game/(?P<path>.+)$", views.game_file),
]

if getattr(settings, "VIGIL_PUBLIC_CLANS", False):
    from vigil_clans.inactivity import status as inactivity_status
    urlpatterns.append(path("health/clan-inactivity/", inactivity_status))
    urlpatterns.insert(0, path("clans/", include("vigil_clans.urls")))

if getattr(settings, "VIGIL_PUBLIC_PVP", False):
    urlpatterns.insert(0, path("", include("vigil_lab.pvp.urls")))
