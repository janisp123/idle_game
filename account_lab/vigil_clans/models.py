import re

from django.conf import settings
from django.core.validators import MaxValueValidator, MinValueValidator, RegexValidator
from django.db import models
from django.db.models.functions import Lower
from django.utils import timezone

NAME_LENGTH = 24
MAX_FIGHTING_REQUIREMENT = 2**31 - 1
NAME_PATTERN = rf"[A-Za-z0-9]{{1,{NAME_LENGTH}}}"


class Clan(models.Model):
    class Recruitment(models.TextChoices):
        MANUAL = "manual", "Review applications"
        ANY = "any", "Auto-accept any level"
        FIGHTING = "fighting", "Auto-accept Fighting level X+"

    recruitment = models.CharField(max_length=8, choices=Recruitment.choices, default=Recruitment.MANUAL)
    minimum_fighting = models.PositiveIntegerField(
        null=True, blank=True, validators=[MinValueValidator(1), MaxValueValidator(MAX_FIGHTING_REQUIREMENT)],
    )
    auto_remove_inactive = models.BooleanField(default=False)
    world_boss_xp = models.PositiveBigIntegerField(default=0, db_default=0)

    name = models.CharField(max_length=NAME_LENGTH, validators=[
        RegexValidator(re.compile(r"\A" + NAME_PATTERN + r"\Z"), "Use letters and numbers only.")
    ])
    owner = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True,
        related_name="founded_vigil_clans",
    )

    class Meta:
        constraints = [
            models.UniqueConstraint(Lower("name"), name="vigil_clan_name_ci"),
            models.CheckConstraint(
                condition=(
                    models.Q(recruitment="fighting", minimum_fighting__isnull=False,
                             minimum_fighting__gte=1, minimum_fighting__lte=MAX_FIGHTING_REQUIREMENT)
                    | models.Q(recruitment__in=["manual", "any"], minimum_fighting__isnull=True)
                ),
                name="vigil_clan_valid_recruitment",
            ),
        ]


class ClanMember(models.Model):
    class Role(models.TextChoices):
        MEMBER = "member", "Member"
        OFFICER = "officer", "Officer"
        GENERAL = "general", "General"

    role = models.CharField(max_length=8, choices=Role.choices, default=Role.MEMBER, db_default="member")
    last_seen_at = models.DateTimeField(default=timezone.now)
    player_name = models.CharField(max_length=NAME_LENGTH, blank=True)
    account = models.OneToOneField(settings.AUTH_USER_MODEL, on_delete=models.CASCADE)
    clan = models.ForeignKey(Clan, on_delete=models.CASCADE, related_name="members")


    class Meta:
        constraints = [
            models.CheckConstraint(condition=models.Q(role__in=["member", "officer", "general"]),
                                   name="vigil_clan_member_role"),
        ]


class ClanBan(models.Model):
    clan = models.ForeignKey(Clan, on_delete=models.CASCADE, related_name="bans")
    account = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE)
    expires_at = models.DateTimeField()

    class Meta:
        constraints = [
            models.UniqueConstraint(fields=["clan", "account"], name="vigil_clan_one_ban"),
        ]


class ClanApplication(models.Model):
    class State(models.TextChoices):
        PENDING = "pending", "Pending"
        DECLINED = "declined", "Declined"

    account = models.OneToOneField(settings.AUTH_USER_MODEL, on_delete=models.CASCADE)
    clan = models.ForeignKey(Clan, on_delete=models.CASCADE, related_name="applications")
    player_name = models.CharField(max_length=NAME_LENGTH)
    state = models.CharField(max_length=8, choices=State.choices, default=State.PENDING)
