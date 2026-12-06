"""Globally unique, explicit, write-once public names. Never a login identity."""
import re

from django.contrib.auth import get_user_model
from django.db import IntegrityError, transaction

from .models import PublicPlayerName

NAME_PATTERN = re.compile(r"[A-Za-z0-9]{3,24}", flags=re.ASCII)
RESERVED = frozenset({"admin", "administrator", "gamemaster", "mod", "moderator", "staff", "support", "system", "thelongvigil"})
BLOCKED_WORDS = frozenset({
    "fuck", "fucker", "fucking", "shit", "shitty", "cunt", "asshole", "bitch", "bastard",
    "dickhead", "motherfucker", "nigger", "nigga", "faggot", "whore", "slut",
})


class NameClaimError(Exception):
    pass


def name_error(name):
    if not isinstance(name, str) or not NAME_PATTERN.fullmatch(name):
        return "invalid_player_name"
    canonical = name.lower()
    # Check basic digit substitutions and the common trick of adding a number.
    plain = canonical.translate(str.maketrans("013457", "oieast"))
    stem = re.sub(r"[0-9]+$", "", canonical)
    if {canonical, stem, plain} & (RESERVED | BLOCKED_WORDS):
        return "blocked_player_name"
    return None


def claimed_name(account_id):
    return PublicPlayerName.objects.filter(account_id=account_id).values_list("display_name", flat=True).first()


def claim_player_name(account_id, name):
    error = name_error(name)
    if error:
        raise NameClaimError(error)
    canonical = name.lower()
    with transaction.atomic():
        get_user_model().objects.select_for_update().get(pk=account_id)
        existing = claimed_name(account_id)
        if existing:
            if existing.lower() == canonical:
                return existing  # Safe repeat after a lost response: no rename.
            raise NameClaimError("player_name_locked")
        try:
            with transaction.atomic():
                PublicPlayerName.objects.create(account_id=account_id, display_name=name, canonical_name=canonical)
        except IntegrityError:
            if PublicPlayerName.objects.filter(canonical_name=canonical).exists():
                raise NameClaimError("player_name_taken") from None
            raise
    return name
