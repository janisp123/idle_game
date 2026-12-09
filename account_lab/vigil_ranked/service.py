"""Transactional preview for two separate ladders. No player-save writes."""
import json
import re
import secrets
import subprocess
from datetime import UTC
from pathlib import Path

from allauth.account.models import EmailAddress
from django.db import transaction
from django.db.models import Max
from django.utils.timezone import now

from vigil_clans.models import Clan, ClanMember
from vigil_lab.player_names import claimed_name

from .models import Entry, Ladder, Match

ROOT = Path(__file__).resolve().parents[2]
LIMITS = {"solo": 10, "clan": 3}
OUTCOMES = ("victory", "defeat", "double_death")
MAX_WAR_LINEUPS = 24


class Rejection(ValueError):
    pass


class Forbidden(Rejection):
    pass


class Missing(Rejection):
    pass


def worker(payload):
    try:
        result = subprocess.run(
            ["node", str(ROOT / "tools" / "ranked-worker.mjs")],
            input=json.dumps(payload), text=True, capture_output=True,
            cwd=ROOT, timeout=6, check=True,
        )
        return json.loads(result.stdout)
    except (OSError, ValueError, subprocess.SubprocessError) as exc:
        raise Rejection("Combat engine unavailable or invalid lineup.") from exc


def resolve(mode, first, second):
    return worker({"mode": mode, "first": first, "second": second, "seed": secrets.randbits(32)}).get("outcome")


def check_lineup(classes):
    if (type(classes) is not list or not 1 <= len(classes) <= 7
            or any(type(c) is not str or re.fullmatch(r"[a-z_]{1,32}", c) is None for c in classes)):
        raise Rejection("Invalid lineup.")
    try:
        if worker({"mode": "lineup", "classes": classes}) != {"valid": True}:
            raise Rejection("Invalid lineup.")
    except Rejection as exc:
        raise Rejection("Invalid lineup or combat engine unavailable.") from exc


def owned_clan(user):
    member = ClanMember.objects.filter(account=user, clan__owner=user).select_related("clan").first()
    if member is None:
        raise Forbidden("Only an enrolled clan leader can attack for the clan.")
    return member.clan


def lock_ladder(mode):
    if mode not in LIMITS:
        raise Missing("Ladder not found.")
    Ladder.objects.get_or_create(mode=mode)
    return Ladder.objects.select_for_update().get(mode=mode)


def highest(ladder):
    return Entry.objects.filter(ladder=ladder).aggregate(value=Max("rank"))["value"] or 0


def is_verified(account_id):
    return EmailAddress.objects.filter(user_id=account_id, verified=True).exists()


def frozen_clan(clan):
    eligible = (ClanMember.objects.filter(clan=clan, account__entry__ladder_id="solo",
                                          account__emailaddress__verified=True)
                .select_related("account__entry").order_by("pk").distinct()[:MAX_WAR_LINEUPS+1])
    team = [member.account.entry.classes for member in eligible]
    if not 1 <= len(team) <= MAX_WAR_LINEUPS:
        raise Rejection("Clan Wars preview requires 1–24 enrolled lineups per clan.")
    return team


def enroll(user, mode, classes):
    if not claimed_name(user.pk) or not is_verified(user.pk):
        raise Forbidden("Set a public player name on your verified account first.")
    if mode == "solo":
        check_lineup(classes)
        owner = {"account": user}
    elif mode == "clan":
        owner = {"clan": owned_clan(user)}
        frozen_clan(owner["clan"])
        classes = []
    else:
        raise Missing("Ladder not found.")
    with transaction.atomic():
        ladder = lock_ladder(mode)
        if mode == "clan":
            clan = owned_clan(user)
            if clan.pk != owner["clan"].pk:
                raise Forbidden("Clan ownership changed.")
        found = Entry.objects.filter(ladder=ladder, **owner).first()
        if found is None:
            return Entry.objects.create(ladder=ladder, rank=highest(ladder)+1, classes=classes, **owner)
        if mode == "solo" and found.classes != classes:
            found.classes = classes
            found.save(update_fields=["classes"])
        return found


def remaining(attacker, day):
    return LIMITS[attacker.ladder_id] - Match.objects.filter(attacker=attacker, day=day).count()


def challenge(user, mode, target, request_key):
    if not claimed_name(user.pk) or not is_verified(user.pk):
        raise Forbidden("Set a public player name on your verified account first.")
    if not re.fullmatch(r"[a-zA-Z0-9_-]{1,64}", request_key):
        raise Rejection("Invalid challenge request.")
    with transaction.atomic():
        ladder = lock_ladder(mode)
        owner = {"account": user} if mode == "solo" else {"clan": owned_clan(user)}
        a = Entry.objects.filter(ladder=ladder, **owner).first()
        if a is None:
            raise Forbidden("Enroll before attacking.")
        b = Entry.objects.filter(ladder=ladder, pk=target).select_related("clan").first()
        if b is None:
            raise Missing("Opponent not found.")
        if a.pk == b.pk:
            raise Rejection("You cannot challenge yourself.")
        previous = Match.objects.filter(attacker=a, request_key=request_key).first()
        if previous is not None:
            if previous.defender_id != b.pk:
                raise Rejection("This challenge request is for another opponent.")
            return previous
        day = now().astimezone(UTC).date()
        if remaining(a, day) <= 0:
            raise Rejection("Daily attack limit reached.")
        if mode == "solo":
            if not is_verified(b.account_id) or not claimed_name(b.account_id):
                raise Missing("Opponent not found.")
            first, second = a.classes, b.classes
        else:
            if b.clan.owner_id is None:
                raise Missing("Opponent not found.")
            first, second = frozen_clan(owner["clan"]), frozen_clan(b.clan)
        outcome = resolve(mode, first, second)
        if outcome not in OUTCOMES:
            raise Rejection("Combat engine did not finish.")
        old_a, old_b = a.rank, b.rank
        if outcome == "victory" and old_a > old_b:
            # A temporary unused rank avoids intermediate unique collisions;
            # readers see only the final pair when the transaction commits.
            Entry.objects.filter(pk=a.pk).update(rank=highest(ladder)+1)
            Entry.objects.filter(pk=b.pk).update(rank=old_a)
            Entry.objects.filter(pk=a.pk).update(rank=old_b)
            a.rank, b.rank = old_b, old_a
        return Match.objects.create(ladder=ladder, attacker=a, defender=b, request_key=request_key,
                                    day=day, outcome=outcome, attacker_before=old_a, defender_before=old_b,
                                    attacker_after=a.rank, defender_after=b.rank)
