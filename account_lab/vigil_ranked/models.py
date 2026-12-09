from django.conf import settings
from django.db import models


class Ladder(models.Model):
    class Mode(models.TextChoices):
        SOLO = "solo", "Solo PvP"
        CLAN = "clan", "Clan Wars"

    mode = models.CharField(max_length=4, choices=Mode.choices, primary_key=True)


class Entry(models.Model):
    ladder = models.ForeignKey(Ladder, on_delete=models.CASCADE)
    rank = models.PositiveIntegerField()
    account = models.OneToOneField(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, null=True)
    clan = models.OneToOneField("vigil_clans.Clan", on_delete=models.CASCADE, null=True)
    classes = models.JSONField(default=list)

    class Meta:
        constraints = [
            models.CheckConstraint(
                condition=(models.Q(ladder_id="solo", account__isnull=False, clan__isnull=True)
                           | models.Q(ladder_id="clan", account__isnull=True, clan__isnull=False)),
                name="vigil_ranked_entry_kind",
            ),
            models.CheckConstraint(condition=models.Q(rank__gt=0), name="vigil_ranked_positive_rank"),
            models.UniqueConstraint(fields=["ladder", "rank"], name="vigil_ranked_unique_rank"),
        ]


class Match(models.Model):
    ladder = models.ForeignKey(Ladder, on_delete=models.CASCADE)
    attacker = models.ForeignKey(Entry, on_delete=models.CASCADE, related_name="ranked_attacks")
    defender = models.ForeignKey(Entry, on_delete=models.CASCADE, related_name="ranked_defenses")
    request_key = models.CharField(max_length=64)
    day = models.DateField()
    outcome = models.CharField(max_length=16)
    attacker_before = models.PositiveIntegerField()
    defender_before = models.PositiveIntegerField()
    attacker_after = models.PositiveIntegerField()
    defender_after = models.PositiveIntegerField()

    class Meta:
        constraints = [
            models.CheckConstraint(condition=~models.Q(attacker_id=models.F("defender_id")),
                                   name="vigil_ranked_distinct_sides"),
            models.UniqueConstraint(fields=["attacker", "request_key"], name="vigil_ranked_replay_key"),
        ]
        indexes = [models.Index(fields=["attacker", "day"], name="vigil_ranked_daily_attacks")]
