from allauth.account.views import LoginView, LogoutView
from django.http import Http404, JsonResponse
from django.shortcuts import redirect
from django.urls import path, re_path
from django.views.decorators.cache import never_cache
from django.views.decorators.http import require_GET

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
    from django.db import DatabaseError, connection

    try:
        # A listening process alone does not demonstrate database readiness.
        with connection.cursor() as cursor:
            cursor.execute("SELECT id FROM vigil_lab_playersave LIMIT 0")
    except DatabaseError:
        return JsonResponse({"status": "unavailable"}, status=503)
    return JsonResponse({"status": "ok"})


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
    path("health/", health),
    re_path(r"^lab-game/(?P<path>.+)$", views.game_file),
]
