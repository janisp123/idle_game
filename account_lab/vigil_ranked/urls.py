from django.urls import path
from . import views

app_name = "vigil_ranked"
urlpatterns = [
    path("<str:mode>/", views.board, name="board"),
    path("<str:mode>/enroll/", views.enroll, name="enroll"),
    path("<str:mode>/challenge/<int:target>/", views.challenge, name="challenge"),
]
