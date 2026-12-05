from django.urls import include, path, re_path

from . import views

urlpatterns = [
    path("", views.guest_play),
    path("accounts/", include("allauth.urls")),
    path("account-lab/", views.play),
    path("account-lab/client.mjs", views.lab_client),
    path("api/save/", views.save),
    re_path(r"^lab-game/(?P<path>.+)$", views.game_file),
]
