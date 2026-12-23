from allauth.account.views import LoginView, LogoutView
import re
from pathlib import Path

from django.http import Http404, JsonResponse
from django.shortcuts import redirect
from django.urls import path, re_path
from django.views.decorators.cache import never_cache
from django.views.decorators.http import require_GET

from .presence import presence, presence_client
from . import views


@never_cache
@require_GET
def landing(request):
    return redirect("account_play" if request.user.is_authenticated else "account_login")


def closed(request, *args, **kwargs):
    raise Http404


@never_cache
@require_GET
def health(request):
    from django.conf import settings
    from django.db import DatabaseError, connection

    try:
        # A listening process alone does not demonstrate database readiness.
        with connection.cursor() as cursor:
            cursor.execute("SELECT id FROM vigil_lab_playersave LIMIT 0")
            if getattr(settings, "VIGIL_PUBLIC_CLANS", False):
                cursor.execute("SELECT recruitment, minimum_fighting, auto_remove_inactive FROM vigil_clans_clan LIMIT 0")
                cursor.execute("SELECT player_name, last_seen_at FROM vigil_clans_clanmember LIMIT 0")
                cursor.execute("SELECT player_name, state FROM vigil_clans_clanapplication LIMIT 0")
    except DatabaseError:
        return JsonResponse({"status": "unavailable"}, status=503)
    return JsonResponse({"status": "ok"})


@never_cache
@require_GET
def build_identity(request):
    # This file is written into the checked image, outside the mutable game mount.
    try:
        with (Path(__file__).resolve().parents[1] / "vigil-build-tree").open("rb") as stamp:
            value = stamp.read(42)
    except OSError:
        raise Http404
    if not re.fullmatch(rb"[0-9a-f]{40}\n", value):
        raise Http404
    return JsonResponse({"app_build": value.decode("ascii").strip()})


urlpatterns = [
    path("", landing),
    path("account/", landing),
    path("accounts/login/", LoginView.as_view(template_name="vigil_lab/pilot_login.html"), name="account_login"),
    path("accounts/logout/", LogoutView.as_view(), name="account_logout"),
    path("accounts/signup/", closed, name="account_signup"),
    path("accounts/password/reset/", closed, name="account_reset_password"),
    path("account-lab/", views.play, name="account_play"),
    path("account-lab/client.mjs", views.lab_client),
    path("api/save/", views.save),
    path("api/presence/", presence),
    path("account-lab/presence.mjs", presence_client),
    path("health/", health),
    path("health/build/", build_identity),
    re_path(r"^lab-game/(?P<path>.+)$", views.game_file),
]
