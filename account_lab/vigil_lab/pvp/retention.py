from django.db import transaction
from django.utils import timezone

from .battle import RESULT_TIMEOUT
from .models import FreezeAdmission, Match, Ticket
from .queue import MATCH_TTL, _claim_queue


BATCH = 100


def _selected(query, *order):
    return list(query.order_by(*order).values_list("pk", flat=True)[:BATCH])


@transaction.atomic
def cleanup_once():
    """Run only against the existing PvP schema. No request or player data."""
    _claim_queue()
    now = timezone.now()
    waiting = Ticket.objects.filter(match__isnull=True, expires_at__lte=now)
    expired = Match.objects.filter(created_at__lte=now - MATCH_TTL)
    stale = Match.objects.filter(created_at__gt=now - MATCH_TTL,
                                 started_at__lte=now - RESULT_TIMEOUT, result__isnull=True)
    finished_admissions = FreezeAdmission.objects.filter(window_end__lte=now, lease_end__lte=now)

    waiting_deleted, _ = waiting.filter(pk__in=_selected(waiting, "expires_at", "pk")).delete()
    expired_ids = _selected(expired, "created_at", "pk")
    _, by_table = expired.filter(pk__in=expired_ids).delete()
    stale_updated = stale.filter(pk__in=_selected(stale, "created_at", "pk")).update(
        result={"state": "unavailable"}, first_roster=None, second_roster=None,
    )
    admissions_deleted, _ = finished_admissions.filter(
        pk__in=_selected(finished_admissions, "window_end", "pk"),
    ).delete()
    return {"waiting": waiting_deleted, "matches": by_table.get(Match._meta.label, 0),
            "scrubbed": stale_updated, "admissions": admissions_deleted}
