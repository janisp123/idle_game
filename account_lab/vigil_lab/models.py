from django.conf import settings
from django.db import models


class PlayerSave(models.Model):
    owner = models.OneToOneField(settings.AUTH_USER_MODEL, on_delete=models.CASCADE)
    revision = models.PositiveBigIntegerField(default=0)
    snapshot = models.JSONField(null=True)


class PublicPlayerName(models.Model):
    account = models.OneToOneField(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="vigil_public_name",
    )
    display_name = models.CharField(max_length=24)
    canonical_name = models.CharField(max_length=24, unique=True)
    fighting_board_visible = models.BooleanField(default=False, db_default=False)
