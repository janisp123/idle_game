from django.conf import settings
from django.urls import path

from . import ranked, views

urlpatterns = [
    path("pvp/", views.lab_page, name="vigil_casual_pvp"),
    path("api/pvp/match/<uuid:match_id>/ack/", views.acknowledge),
    path("api/pvp/attack/", ranked.attack),
    path("api/pvp/queue/", views.ticket),
    path("api/pvp/match/<uuid:match_id>/", views.match),
]

if getattr(settings, "VIGIL_PUBLIC_CLANS", False):
    from . import wars
    urlpatterns += [
        path("clan-wars/", wars.page, name="vigil_clan_wars"),
        path("api/pvp/clan-attack/", wars.attack, name="vigil_clan_attack"),
    ]
