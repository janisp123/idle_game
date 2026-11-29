from django.urls import path
from . import views

urlpatterns = [
    path("api/csrf/", views.csrf),
    path("api/account/register/", views.register),
    path("api/account/login/", views.sign_in),
    path("api/account/logout/", views.sign_out),
    path("api/save/", views.save),
]

# These URL patterns exist only under the explicitly disposable lab settings.
from pathlib import Path
from django.urls import re_path
from django.views.static import serve

backend = Path(__file__).resolve().parents[1]
urlpatterns += [
    path("account-lab/", serve, {"document_root": backend / "browser_lab", "path": "index.html"}),
    path("account-lab/client.mjs", serve, {"document_root": backend / "browser_lab", "path": "client.mjs"}),
    re_path(r"^lab-game/(?P<path>.+)$", serve, {"document_root": backend.parent / "site" / "play"}),
]
