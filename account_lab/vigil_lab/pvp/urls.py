from django.urls import path

from . import views

urlpatterns = [
    path("pvp/", views.lab_page, name="vigil_casual_pvp"),
    path("api/pvp/match/<uuid:match_id>/ack/", views.acknowledge),
    path("api/pvp/queue/", views.ticket),
    path("api/pvp/match/<uuid:match_id>/", views.match),
]
