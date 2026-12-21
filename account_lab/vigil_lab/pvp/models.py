from uuid import uuid4

from django.conf import settings
from django.db import models


class QueueGate(models.Model):
    revision = models.PositiveBigIntegerField(default=0)


class Match(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid4, editable=False)
    first = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="+")
    second = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="+")
    created_at = models.DateTimeField(db_index=True)
    seed = models.PositiveBigIntegerField(default=0)
    first_roster = models.JSONField(null=True)
    second_roster = models.JSONField(null=True)
    started_at = models.DateTimeField(null=True)
    result = models.JSONField(null=True)

    class Meta:
        constraints = [models.CheckConstraint(
            condition=~models.Q(first=models.F("second")), name="vigil_pvp_distinct_accounts"
        )]


class Ticket(models.Model):
    user = models.OneToOneField(settings.AUTH_USER_MODEL, on_delete=models.CASCADE)
    expires_at = models.DateTimeField(db_index=True)
    roster = models.JSONField(null=True)
    match = models.ForeignKey(Match, on_delete=models.CASCADE, null=True, related_name="tickets")


class FreezeAdmission(models.Model):
    user = models.OneToOneField(settings.AUTH_USER_MODEL, on_delete=models.CASCADE)
    window_end = models.DateTimeField(db_index=True)
    starts = models.PositiveSmallIntegerField(default=0)
    token = models.UUIDField(null=True)
    lease_end = models.DateTimeField()
    cancelled = models.BooleanField(default=False)
