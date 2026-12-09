from django.urls import include, path
from .clan_lab_urls import urlpatterns as clan_patterns

urlpatterns = [path("ranked-lab/", include("vigil_ranked.urls")), *clan_patterns]
