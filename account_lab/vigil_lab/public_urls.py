"""Public game with allauth email verification and reset; no admin route."""
from django.urls import include, path, re_path

from . import views
from .pilot_urls import health

urlpatterns = [
    path("", views.guest_play),
    path("accounts/", include("allauth.urls")),
    path("account-lab/", views.play, name="account_play"),
    path("account-lab/client.mjs", views.lab_client),
    path("api/save/", views.save),
    path("health/", health),
    re_path(r"^lab-game/(?P<path>.+)$", views.game_file),
]
