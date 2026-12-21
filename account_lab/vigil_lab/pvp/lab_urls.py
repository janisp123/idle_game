from vigil_lab.urls import urlpatterns as account_urls

from .urls import urlpatterns as pvp_urls

urlpatterns = [*pvp_urls, *account_urls]
