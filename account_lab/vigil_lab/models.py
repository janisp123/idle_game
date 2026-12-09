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


class WorldBossSpawn(models.Model):
    slug = models.SlugField(unique=True)
    max_hp = models.PositiveIntegerField()
    remaining_hp = models.PositiveIntegerField()
    defeated_at = models.DateTimeField(null=True)
    rules_version = models.PositiveSmallIntegerField(default=1)


class WorldBossAttempt(models.Model):
    spawn = models.ForeignKey(WorldBossSpawn, on_delete=models.PROTECT)
    account = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE)
    day = models.DateField()
    damage = models.PositiveIntegerField()
    starting_hp = models.PositiveIntegerField()
    seed = models.PositiveBigIntegerField()
    party = models.JSONField()

    class Meta:
        constraints = [
            models.UniqueConstraint(fields=["spawn", "account", "day"], name="vigil_boss_one_daily_attack"),
        ]


class WorldBossReward(models.Model):
    spawn = models.ForeignKey(WorldBossSpawn, on_delete=models.PROTECT)
    account = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE)
    credited_at = models.DateTimeField()

    class Meta:
        constraints = [
            models.UniqueConstraint(fields=["spawn", "account"], name="vigil_boss_one_reward"),
        ]
