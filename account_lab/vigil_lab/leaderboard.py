"""Automatic alpha rankings from synced saves. Never an authority for rewards."""
from heapq import nsmallest

from allauth.account.models import EmailAddress
from django.contrib.auth.decorators import login_required
from django.db.models import Exists, OuterRef
from django.shortcuts import redirect, render
from django.views.decorators.cache import never_cache
from django.views.decorators.http import require_safe

from .models import PublicPlayerName
from .views import verified

BOARD_SIZE = 500


def ranked_levels():
    verified_address = EmailAddress.objects.filter(
        user_id=OuterRef("account_id"), email__iexact=OuterRef("account__email"), verified=True,
    )
    candidates = PublicPlayerName.objects.filter(
        account__is_active=True,
        account__playersave__revision__gt=0, account__playersave__snapshot__arenaOnly=True,
    ).filter(Exists(verified_address)).values_list(
        "display_name", "canonical_name", "account__playersave__snapshot__skills",
    )

    def eligible_rows():
        # Project only the skill object, retaining JSON types without SQL casts.
        # An integer is required; malformed client snapshots cannot break the board.
        for name, canonical, skills in candidates.iterator(chunk_size=200):
            fighting = skills.get("fighting") if isinstance(skills, dict) else None
            level = fighting.get("level") if isinstance(fighting, dict) else None
            if type(level) is int and 1 <= level < 2**53:
                yield name, canonical, level

    rows = nsmallest(BOARD_SIZE, eligible_rows(), key=lambda row: (-row[2], row[1]))
    return [(name, level) for name, _, level in rows]


@never_cache
@require_safe
@login_required
def fighting_leaderboard(request):
    if not verified(request):
        return redirect("account_email_verification_sent")

    return render(request, "vigil_lab/fighting_leaderboard.html", {"ranks": ranked_levels()})
