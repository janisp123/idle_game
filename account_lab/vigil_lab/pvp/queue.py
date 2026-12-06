from datetime import timedelta
from secrets import randbelow, randbits

from allauth.account.models import EmailAddress
from django.db import transaction
from django.db.models import Exists, F, OuterRef, Q
from django.utils import timezone

from .models import Match, QueueGate, Ticket

QUEUE_TTL = timedelta(minutes=2)
MATCH_TTL = timedelta(hours=1)


def _claim_queue():
    # The first DB statement is a write to one fixed row. PostgreSQL takes
    # a row lock; SQLite serializes writers in the disposable lab.
    if QueueGate.objects.filter(pk=1).update(revision=F("revision") + 1) != 1:
        raise RuntimeError("PvP queue is not initialized")


def _ticket_state(ticket, now):
    if ticket is None:
        return {"state": "not_queued"}
    if ticket.match_id is not None:
        if ticket.match.created_at > now - MATCH_TTL:
            return {"state": "matched", "match": str(ticket.match_id)}
        return {"state": "not_queued"}
    return {"state": "waiting"} if ticket.expires_at > now else {"state": "not_queued"}


def status(user):
    ticket = Ticket.objects.select_related("match").filter(user=user).first()
    return _ticket_state(ticket, timezone.now())


@transaction.atomic
def join(user, pick=randbelow, *, roster=None):
    _claim_queue()
    now = timezone.now()
    Ticket.objects.filter(match__isnull=True, expires_at__lte=now).delete()
    Match.objects.filter(created_at__lte=now - MATCH_TTL).delete()
    own = Ticket.objects.select_related("match").filter(user=user).first()
    if own and own.match_id:
        return _ticket_state(own, now)
    if own:
        # Calling Join again is safe and does not create another ticket.
        own.expires_at = now + QUEUE_TTL
        if roster is not None:
            own.roster = roster
        own.save(update_fields=["expires_at", "roster"])
    else:
        own = Ticket.objects.create(user=user, expires_at=now + QUEUE_TTL, roster=roster)
    still_verified = EmailAddress.objects.filter(user_id=OuterRef("user_id"), verified=True,
                                                email__iexact=OuterRef("user__email"))
    eligible = Ticket.objects.filter(match__isnull=True, expires_at__gt=now, user__is_active=True).filter(
        Exists(still_verified)
    ).exclude(user=user).order_by("user_id")
    if roster is not None:
        eligible = eligible.filter(roster__isnull=False)
    size = eligible.count()
    if not size:
        return {"state": "waiting"}
    opponent = eligible[pick(size)]
    match = Match.objects.create(first_id=opponent.user_id, second_id=user.pk, created_at=now,
                                 seed=randbits(32), first_roster=opponent.roster, second_roster=own.roster)
    updated = Ticket.objects.filter(pk__in=[own.pk, opponent.pk], match__isnull=True).update(match=match, roster=None)
    if updated != 2:
        raise RuntimeError("PvP queue assignment changed")
    return {"state": "matched", "match": str(match.pk)}


@transaction.atomic
def leave(user):
    _claim_queue()
    Ticket.objects.filter(user=user, match__isnull=True).delete()
    return status(user)


def own_match(user, match_id):
    return Match.objects.filter(Q(first=user) | Q(second=user), pk=match_id,
                                created_at__gt=timezone.now() - MATCH_TTL).first()


@transaction.atomic
def acknowledge(user, match_id):
    _claim_queue()
    ticket = Ticket.objects.select_related("match").filter(user=user, match_id=match_id).first()
    if not ticket or not ticket.match.result:
        return False
    ticket.delete()  # Removes only this participant’s old ticket, never the match.
    return True
