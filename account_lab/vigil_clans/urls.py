from django.urls import path

from . import views

app_name = "vigil_clans"
urlpatterns = [
    path("", views.directory, name="directory"),
    path("mine/", views.my_clan, name="my_clan"),
    path("create/", views.create, name="create"),
    path("<int:clan_id>/", views.detail, name="detail"),
    path("<int:clan_id>/apply/", views.apply, name="apply"),
    path("presence/", views.presence, name="presence"),
    path("<int:clan_id>/settings/", views.configure, name="settings"),
    path("withdraw/", views.withdraw, name="withdraw"),
    path("<int:clan_id>/applications/<int:application_id>/", views.decide, name="decide"),
    path("<int:clan_id>/members/<int:member_id>/manage/", views.manage_member, name="manage_member"),
    path("leave/", views.leave, name="leave"),
]
