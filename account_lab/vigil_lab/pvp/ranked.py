"""One authenticated attack against a saved party. No queue or connected defender."""
import json
from secrets import randbits
from uuid import UUID

from allauth.account.models import EmailAddress
from django.conf import settings
from django.contrib.auth import get_user_model
from django.core.exceptions import RequestDataTooBig
from django.db import transaction
from django.db.models import Exists, OuterRef
from django.http import JsonResponse
from django.utils import timezone
from django.views.decorators.cache import never_cache
from django.views.decorators.http import require_POST

from vigil_lab.arena_points import POINTS_KEY, points_for, stamp, visible_save
from vigil_lab.models import PlayerSave, PublicPlayerName
from vigil_lab.player_names import NAME_PATTERN
from vigil_lab.views import failure, verified
from . import battle, queue
from .models import Match
from .worker_slot import WorkerBusy, WorkerUnavailable, worker_slot


def players():
    email = EmailAddress.objects.filter(user_id=OuterRef("account_id"), verified=True,
                                        email__iexact=OuterRef("account__email"))
    return PublicPlayerName.objects.filter(
        Exists(email), account__is_active=True, account__playersave__revision__gt=0,
        account__playersave__snapshot__arenaOnly=True,
        account__playersave__snapshot__battleGroup__isnull=False,
    )


def board(viewer):
    # Project public labels and the private rating field only. No account IDs,
    # roster blobs, email addresses or login state in the response.
    rows = players().values_list("account_id", "display_name", "account__playersave__snapshot__" + POINTS_KEY)
    entries = [{"name": name, "points": points_for(pk, raw), "self": viewer == pk}
               for pk, name, raw in rows.iterator(chunk_size=200)]
    entries.sort(key=lambda row: (-row["points"], row["name"].lower()))
    for index, row in enumerate(entries):
        tied = index and entries[index - 1]["points"] == row["points"]
        row["rank"] = entries[index - 1]["rank"] if tied else index + 1
    return {"players": entries, "can_attack": any(row["self"] for row in entries)}


def change(first, second, outcome):
    if outcome == "double_death":
        return 0
    winner, loser = (first, second) if outcome == "victory" else (second, first)
    gap = max(-1600, min(1600, winner - loser))
    # Elo K=32, rounded once for both sides. A depleted opponent cannot pay.
    award = min(loser, max(1, round(32 / (1 + 10 ** (gap / 400)))))
    return award if outcome == "victory" else -award


def previous(key, viewer, opponent):
    entry = Match.objects.filter(pk=key).values("first_id", "result").first()
    if not entry:
        return None
    outcome = entry["result"] or {}
    if (entry["first_id"] != viewer or outcome.get("state") != "ranked"
            or outcome["battle"]["opponent"] != opponent):
        return failure("request_conflict", 409)
    return JsonResponse({"battle": outcome["battle"], "board": board(viewer)})


def resolve(first, second):
    seed = randbits(32)
    result = battle.invoke("ranked", first=visible_save(first), second=visible_save(second), seed=seed)
    if (not isinstance(result, dict) or set(result) != {"arena", "outcome", "reason", "rounds", "replay"}
            or result["outcome"] not in ("victory", "defeat", "double_death")
            or type(result["rounds"]) is not int or not 1 <= result["rounds"] <= battle.ELIMINATION_MAX_ROUNDS
            or not isinstance(result["arena"], str) or not 1 <= len(result["arena"]) <= 64
            or result["reason"] not in ("knockout", "simulation_limit")
            or (result["reason"] == "simulation_limit" and result["outcome"] != "double_death")
            or not isinstance(result["replay"], dict)
            or set(result["replay"]) != {"width", "height", "units", "playerCount", "frames"}):
        raise battle.BattleUnavailable("Invalid Arena result")
    return seed, result


@transaction.atomic
def settle(key, attacker, defender, names, seed, result):
    # Same lock as save sync and boss payouts, acquired in stable order for
    # BOTH players. Re-read the current saves after combat so offline earnings,
    # active uploads and boss credits are never overwritten by older snapshots.
    ids = [attacker, defender]
    list(get_user_model().objects.select_for_update().filter(pk__in=ids).order_by("pk"))
    if dict(players().filter(account_id__in=ids).values_list("account_id", "display_name")) != names:
        return failure("roster_unavailable", 409)
    repeat = previous(key, attacker, names[defender])
    if repeat is not None:
        return repeat
    saves = {s.owner_id: s for s in PlayerSave.objects.filter(owner_id__in=ids)}
    ratings = [points_for(pk, saves[pk].snapshot.get(POINTS_KEY)) for pk in ids]
    delta = change(*ratings, result["outcome"])
    if delta:
        for pk, score in zip(ids, (ratings[0] + delta, ratings[1] - delta)):
            row = saves[pk]
            row.snapshot[POINTS_KEY] = stamp(pk, score)
            row.save(update_fields=["snapshot"])
    receipt = {**result, "opponent": names[defender], "attacker": names[attacker],
               "delta": delta, "points": ratings[0] + delta}
    now = timezone.now()
    # Existing hourly cleanup removes the private retry receipt, never points.
    Match.objects.create(pk=key, first_id=attacker, second_id=defender, created_at=now,
                         started_at=now, seed=seed, result={"state": "ranked", "battle": receipt})
    return receipt


def challenge(user, opponent, key):
    existing = previous(key, user.pk, opponent)
    if existing is not None:
        return existing
    token, retry = queue.claim_freeze(user)
    if not token:
        return JsonResponse({"error": "freeze_busy"}, status=429, headers={"Retry-After": str(retry)})
    try:
        # Only the two chosen teams are frozen for this challenge. No DB
        # transaction or account lock is held during the bounded simulation.
        from django.db.models import Q
        pair = players().filter(Q(account_id=user.pk) | Q(display_name=opponent)).values_list(
            "account_id", "display_name", "account__playersave__snapshot")
        snapshots, names = {}, {}
        for pk, name, snapshot in pair:
            snapshots[pk], names[pk] = snapshot, name
        if user.pk not in names or names[user.pk] == opponent:
            return failure("roster_unavailable", 409)
        if len(names) != 2:
            return failure("player_unavailable", 404)
        defender = next(pk for pk in names if pk != user.pk)
        seed, result = resolve(snapshots[user.pk], snapshots[defender])
        receipt = settle(key, user.pk, defender, names, seed, result)
        if isinstance(receipt, JsonResponse):
            return receipt
        return JsonResponse({"board": board(user.pk), "battle": receipt})
    finally:
        queue.release_freeze(user, token)


@never_cache
@require_POST
def attack(request):
    if not verified(request):
        return failure("verified_sign_in_required", 401)
    if not getattr(settings, "VIGIL_PUBLIC_PVP", False):
        return failure("ranked_unavailable", 404)
    try:
        if request.content_type != "application/json" or len(request.body) > 512:
            raise ValueError
        data = json.loads(request.body)
        if (not isinstance(data, dict) or set(data) != {"opponent", "request_id"}
                or not isinstance(data["opponent"], str) or not NAME_PATTERN.fullmatch(data["opponent"])
                or not isinstance(data["request_id"], str)):
            raise ValueError
        key = UUID(data["request_id"])
        if key.version != 4 or str(key) != data["request_id"]:
            raise ValueError
    except (ValueError, RequestDataTooBig):
        return failure("invalid_attack", 400)
    try:
        with worker_slot():
            return challenge(request.user, data["opponent"], key)
    except WorkerBusy:
        return JsonResponse({"error": "worker_busy"}, status=429, headers={"Retry-After": "1"})
    except WorkerUnavailable:
        return failure("worker_unavailable", 503)
    except battle.BattleUnavailable:
        return failure("roster_unavailable", 409)
