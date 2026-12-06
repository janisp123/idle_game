from django.urls import path

from . import views

app_name = "vigil_clans"
urlpatterns = [
    path("", views.directory, name="directory"),
    path("create/", views.create, name="create"),
    path("<int:clan_id>/join/", views.join, name="join"),
    path("leave/", views.leave, name="leave"),
]
