"""Small opt-in projection for the unverified alpha level board."""

from django.contrib.auth import get_user_model
from django.db import transaction

from .leaderboard_levels import highest_character_level
from .models import CharacterLevelListing, PlayerSave, PublicPlayerName

TOP_COUNT = 25


class PublicNameRequired(Exception):
    pass


@transaction.atomic
def set_listing(account_id, *, enabled):
    if type(enabled) is not bool:
        raise TypeError("enabled must be a boolean")
    # Same per-account lock as save writes; opt-out cannot race with a late save.
    get_user_model().objects.select_for_update().get(pk=account_id)
    if not enabled:
        CharacterLevelListing.objects.filter(player_name__account_id=account_id).delete()
        return
    name = PublicPlayerName.objects.filter(account_id=account_id).first()
    if name is None:
        raise PublicNameRequired
    snapshot = PlayerSave.objects.filter(owner_id=account_id).values_list("snapshot", flat=True).first()
    CharacterLevelListing.objects.update_or_create(
        player_name=name, defaults={"level": highest_character_level(snapshot)},
    )


def update_listed_level(account_id, snapshot):
    """Call inside the successful save transaction with the owner lock held."""
    listing = CharacterLevelListing.objects.filter(player_name__account_id=account_id)
    if listing.exists():
        listing.update(level=highest_character_level(snapshot))


def top_character_levels():
    rows = (CharacterLevelListing.objects.filter(level__isnull=False)
            .order_by("-level", "listed_at", "id")
            .values_list("player_name__display_name", "level")[:TOP_COUNT])
    return [{"name": name, "level": level} for name, level in rows]
