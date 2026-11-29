from django.conf import settings
from django.db import models

class PlayerSave(models.Model):
    owner = models.OneToOneField(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, primary_key=True)
    revision = models.PositiveBigIntegerField(default=0)
    snapshot = models.TextField(blank=True, default="")
    updated_at = models.DateTimeField(auto_now=True)
