from django.urls import path

from vigil_lab.urls import urlpatterns as account_urls
from . import views

urlpatterns = [
    path("pvp/", views.lab_page),
    path("api/pvp/match/<uuid:match_id>/ack/", views.acknowledge),
    path("api/pvp/queue/", views.ticket),
    path("api/pvp/match/<uuid:match_id>/", views.match),
    *account_urls,
]
