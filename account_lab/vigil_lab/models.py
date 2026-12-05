from django.conf import settings
from django.db import models


class PlayerSave(models.Model):
    owner = models.OneToOneField(settings.AUTH_USER_MODEL, on_delete=models.CASCADE)
    revision = models.PositiveBigIntegerField(default=0)
    snapshot = models.JSONField(null=True)
