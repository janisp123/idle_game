from django.urls import include, path

from .urls import urlpatterns as account_urls

urlpatterns = [path("clans/", include("vigil_clans.urls")), *account_urls]
