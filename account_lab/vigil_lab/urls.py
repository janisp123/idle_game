from allauth.account.views import LoginView, SignupView
from django.urls import include, path, re_path

from .presence import presence, presence_client
from . import leaderboard, views

from .world_boss import VIEW_PATH, world_boss

urlpatterns = [
    path(VIEW_PATH.lstrip("/"), world_boss),
    path("", views.guest_play),
    path("accounts/login/", LoginView.as_view(template_name="vigil_lab/login.html"), name="account_login"),
    path("accounts/signup/", SignupView.as_view(template_name="vigil_lab/protected_signup.html"), name="account_signup"),
    path("accounts/", include("allauth.urls")),
    path("account-lab/", views.play),
    path("account-lab/client.mjs", views.lab_client),
    path("api/save/", views.save),
    path("api/presence/", presence),
    path("account-lab/presence.mjs", presence_client),
    path("leaderboard/", leaderboard.fighting_leaderboard, name="fighting_leaderboard"),
    re_path(r"^lab-game/(?P<path>.+)$", views.game_file),
]