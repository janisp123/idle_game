import re

from django.conf import settings
from django.core.validators import RegexValidator
from django.db import models
from django.db.models.functions import Lower

NAME_LENGTH = 24
NAME_PATTERN = rf"[A-Za-z0-9]{{1,{NAME_LENGTH}}}"


class Clan(models.Model):
    name = models.CharField(max_length=NAME_LENGTH, validators=[
        RegexValidator(re.compile(r"\A" + NAME_PATTERN + r"\Z"), "Use letters and numbers only.")
    ])
    owner = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True,
        related_name="founded_vigil_clans",
    )

    class Meta:
        constraints = [models.UniqueConstraint(Lower("name"), name="vigil_clan_name_ci")]


class ClanMember(models.Model):
    account = models.OneToOneField(settings.AUTH_USER_MODEL, on_delete=models.CASCADE)
    clan = models.ForeignKey(Clan, on_delete=models.CASCADE, related_name="members")
