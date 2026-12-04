from pathlib import Path

from django.shortcuts import redirect
from django.urls import include, path, re_path
from django.views.static import serve

from . import views

urlpatterns = [
    path("", lambda request: redirect("account_login")),
    path("accounts/", include("allauth.urls")),
    path("account-lab/", views.play),
    path("account-lab/client.mjs", serve, {
        "path": "client.mjs", "document_root": Path(__file__).resolve().parent
    }),
    path("api/save/", views.save),
    re_path(r"^lab-game/(?P<path>.+)$", views.game_file),
]
