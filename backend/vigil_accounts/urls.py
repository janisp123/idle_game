from django.urls import path
from . import views

urlpatterns = [
    path("api/csrf/", views.csrf),
    path("api/account/register/", views.register),
    path("api/account/login/", views.sign_in),
    path("api/account/logout/", views.sign_out),
    path("api/save/", views.save),
]
