from allauth.account.views import LoginView, SignupView
from django.urls import include, path, re_path

from . import views

urlpatterns = [
    path("", views.guest_play),
    path("accounts/login/", LoginView.as_view(template_name="vigil_lab/login.html"), name="account_login"),
    path("accounts/signup/", SignupView.as_view(template_name="vigil_lab/protected_signup.html"), name="account_signup"),
    path("accounts/", include("allauth.urls")),
    path("account-lab/", views.play),
    path("account-lab/client.mjs", views.lab_client),
    path("api/save/", views.save),
    path("api/presence/", views.presence),
    path("account-lab/presence.mjs", views.presence_client),
    re_path(r"^lab-game/(?P<path>.+)$", views.game_file),
]