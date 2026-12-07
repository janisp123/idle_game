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


class CharacterLevelListing(models.Model):
    """The presence of one row records explicit public listing consent."""

    player_name = models.OneToOneField(PublicPlayerName, on_delete=models.CASCADE)
    level = models.PositiveSmallIntegerField(null=True)
    listed_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        indexes = [models.Index(fields=["-level", "listed_at", "id"], name="vigil_level_rank_idx")]
        constraints = [
            models.CheckConstraint(
                condition=models.Q(level__isnull=True) | models.Q(level__gte=1, level__lte=50),
                name="vigil_level_listing_range",
            )
        ]
