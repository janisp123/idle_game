"""One member against one member, using each player's last synced Arena team."""
import json
import re
from secrets import randbits
from uuid import UUID

from allauth.account.models import EmailAddress
from django.conf import settings
from django.contrib.auth import get_user_model
from django.core.exceptions import RequestDataTooBig
from django.db import transaction
from django.db.models import Count, Exists, OuterRef
from django.http import JsonResponse
from django.shortcuts import render
from django.utils import timezone
from django.views.decorators.cache import never_cache
from django.views.decorators.http import require_GET, require_POST

from vigil_clans.models import Clan, ClanMember, NAME_PATTERN
from vigil_clans.views import public_player_name
from vigil_lab.arena_points import CLAN_POINTS_KEY, clan_points, clan_stamp, visible_save
from vigil_lab.models import PlayerSave
from vigil_lab.views import failure, verified
from . import battle, queue, ranked
from .models import Match
from .worker_slot import WorkerBusy, WorkerUnavailable, worker_slot


def enabled():
    return getattr(settings, "VIGIL_PUBLIC_CLANS", False) and getattr(settings, "VIGIL_PUBLIC_PVP", False)


def eligible():
    confirmed = EmailAddress.objects.filter(user_id=OuterRef("account_id"), verified=True,
                                            email__iexact=OuterRef("account__email"))
    # Presence is irrelevant. Identity and inclusion come from the server.
    return ClanMember.objects.filter(Exists(confirmed), account__is_active=True,
        account__playersave__revision__gt=0, account__playersave__snapshot__arenaOnly=True,
        account__playersave__snapshot__battleGroup__isnull=False)


def membership(user_id):
    return ClanMember.objects.filter(account_id=user_id).select_related("clan").first()


def commander(member):
    return bool(member and (member.clan.owner_id == member.account_id or
                            member.role == ClanMember.Role.OFFICER))


def board(user_id):
    own = membership(user_id)
    counts = dict(eligible().values("clan_id").annotate(n=Count("pk")).values_list("clan_id", "n"))
    rows = Clan.objects.filter(owner__playersave__revision__gt=0).values_list(
        "pk", "name", "owner_id", "owner__playersave__snapshot__" + CLAN_POINTS_KEY)
    entries = [{"name": name, "points": clan_points(pk, founder, raw), "count": counts.get(pk, 0),
                "self": own is not None and pk == own.clan_id} for pk, name, founder, raw in rows]
    entries.sort(key=lambda row: (-row["points"], row["name"].lower()))
    for i, row in enumerate(entries):
        tied = i and entries[i - 1]["points"] == row["points"]
        row["rank"] = entries[i - 1]["rank"] if tied else i + 1
    return {"players": entries, "can_attack": commander(own) and any(
        row["self"] and row["count"] > 0 for row in entries)}


@never_cache
@require_GET
def page(request):
    if not verified(request):
        return failure("verified_sign_in_required", 401)
    if not enabled():
        return failure("clan_wars_unavailable", 404)
    return render(request, "vigil_pvp/war.html", {"board": board(request.user.pk)})


def previous(key, user_id, clan_id, target):
    row = Match.objects.filter(pk=key).values("first_id", "result").first()
    if not row:
        return None
    data = row["result"] or {}
    if (row["first_id"] != user_id or data.get("state") != "war"
            or data.get("clan") != clan_id or data["battle"]["opponent"] != target):
        return failure("request_conflict", 409)
    return JsonResponse({"battle": data["battle"], "board": board(user_id)})


def require(ok):
    if not ok:
        raise battle.BattleUnavailable("Invalid clan war result")


def resolve(sides, seed):
    # Pre-compute outside the transaction. Only the server chooses the seed,
    # membership, join order, saves and outcomes. Never store raw rosters.
    rosters = [[visible_save(m.account.playersave.snapshot) for m in side] for side in sides]
    data = battle.invoke("war", first=rosters[0], second=rosters[1], seed=seed)
    require(isinstance(data, dict) and set(data) == {"legs", "outcome", "reason"}
            and isinstance(data["legs"], list) and 1 <= len(data["legs"]) < sum(map(len, sides)))
    index, carry = [0, 0], [None, None]
    for step, leg in enumerate(data["legs"]):
        require(isinstance(leg, dict) and set(leg) == {
            "first", "second", "arena", "outcome", "reason", "rounds", "start", "end", "replay"})
        require([leg["first"], leg["second"]] == index and type(leg["rounds"]) is int
                and 0 < leg["rounds"] <= battle.ELIMINATION_MAX_ROUNDS
                and isinstance(leg["arena"], str) and 0 < len(leg["arena"]) <= 64)
        require(isinstance(leg["replay"], dict) and set(leg["replay"]) ==
                {"width", "height", "units", "playerCount", "frames"})
        for hp in (leg["start"], leg["end"]):
            require(isinstance(hp, list) and len(hp) == 2 and all(
                isinstance(team, list) and 1 <= len(team) <= 7
                and all(type(value) is int and value >= 0 for value in team) for team in hp))
        replay = leg["replay"]
        count = replay["playerCount"]
        require(type(count) is int and count == len(leg["start"][0]) and
                isinstance(replay["units"], list) and len(replay["units"]) == count + len(leg["start"][1])
                and all(isinstance(u, list) and len(u) == 4 and type(u[3]) is int and u[3] > 0
                        for u in replay["units"]))
        maximum = [u[3] for u in replay["units"]]
        for side, field in enumerate(("first", "second")):
            require(index[side] < len(sides[side]))
            leg[field] = public_player_name(sides[side][index[side]])
            start, end = leg["start"][side], leg["end"][side]
            full = maximum[count:] if side else maximum[:count]
            require(any(start) and len(start) == len(end)
                    and start == (full if carry[side] is None else carry[side])
                    and all((before or not after) and after <= cap
                            for before, after, cap in zip(start, end, full)))
        if leg["reason"] == "simulation_limit":
            require(step == len(data["legs"]) - 1 and data["reason"] == "simulation_limit"
                    and leg["outcome"] == data["outcome"] == "double_death")
            return data
        alive = [any(hp) for hp in leg["end"]]
        outcome = "victory" if alive[0] else "defeat" if alive[1] else "double_death"
        require(leg["reason"] == "knockout" and not all(alive) and leg["outcome"] == outcome)
        for side in (0, 1):
            carry[side] = leg["end"][side] if alive[side] else None
            if not alive[side]:
                index[side] += 1
    left = [index[i] < len(side) for i, side in enumerate(sides)]
    require(not all(left) and data["reason"] == "relay_complete")
    require(data["outcome"] == ("victory" if left[0] else "defeat" if left[1] else "double_death"))
    return data


@transaction.atomic
def settle(key, user_id, clans, members, seed, result):
    # Match the existing account-before-clan lock order. Re-read roles and
    # rosters after combat and update only the private scores in current saves.
    ids = [c.pk for c in clans]
    owners = [c.owner_id for c in clans]
    accounts = {user_id, *owners, *(m.account_id for m in members)}
    list(get_user_model().objects.select_for_update().filter(pk__in=accounts).order_by("pk"))
    locked = list(Clan.objects.select_for_update().filter(pk__in=ids).order_by("pk"))
    if {(c.pk, c.name, c.owner_id) for c in locked} != {(c.pk, c.name, c.owner_id) for c in clans}:
        return failure("clan_changed", 409)
    own = membership(user_id)
    if not commander(own) or own.clan_id != ids[0]:
        return failure("leader_or_officer_required", 403)
    founders = ClanMember.objects.filter(account_id__in=owners).values_list("clan_id", "account_id")
    if set(founders) != set(zip(ids, owners)):
        return failure("clan_changed", 409)
    current = eligible().filter(clan_id__in=ids).order_by("pk").values_list("pk", "clan_id", "account_id")
    if list(current) != [(m.pk, m.clan_id, m.account_id) for m in members]:
        return failure("roster_changed", 409)
    repeat = previous(key, user_id, ids[0], clans[1].name)
    if repeat is not None:
        return repeat
    saves = {s.owner_id: s for s in PlayerSave.objects.filter(owner_id__in=owners, revision__gt=0)}
    if len(saves) != 2 or any(not isinstance(s.snapshot, dict) for s in saves.values()):
        return failure("clan_unavailable", 409)
    scores = [clan_points(c.pk, c.owner_id, saves[c.owner_id].snapshot.get(CLAN_POINTS_KEY)) for c in clans]
    delta = ranked.change(*scores, result["outcome"])
    if delta:
        for c, score in zip(clans, (scores[0] + delta, scores[1] - delta)):
            row = saves[c.owner_id]
            row.snapshot[CLAN_POINTS_KEY] = clan_stamp(c.pk, c.owner_id, score)
            row.save(update_fields=["snapshot"])
    receipt = {**result, "attacker": clans[0].name, "opponent": clans[1].name,
               "delta": delta, "points": scores[0] + delta}
    now = timezone.now()
    Match.objects.create(pk=key, first_id=user_id, second_id=owners[1], created_at=now,
                         started_at=now, seed=seed, result={"state": "war", "clan": ids[0], "battle": receipt})
    return receipt


def challenge(user, opponent, key):
    member = membership(user.pk)
    if not commander(member):
        return failure("leader_or_officer_required", 403)
    retry = previous(key, user.pk, member.clan_id, opponent)
    if retry is not None:
        return retry
    target = Clan.objects.filter(name=opponent).first()
    if not target:
        return failure("clan_unavailable", 404)
    clans = (member.clan, target)
    if (target.pk == member.clan_id or user.pk == target.owner_id or
            None in (target.owner_id, member.clan.owner_id) or target.owner_id == member.clan.owner_id):
        return failure("clan_unavailable", 409)
    token, wait = queue.claim_freeze(user)
    if not token:
        return JsonResponse({"error": "freeze_busy"}, status=429, headers={"Retry-After": str(wait)})
    try:
        # Fail as one unit if the complete rosters exceed the worker budget.
        # Never silently leave a member off a side or send a partial result.
        members = []
        size = 0
        rows = eligible().filter(clan_id__in=[c.pk for c in clans]).order_by("pk").select_related(
            "account__playersave", "account__vigil_public_name")
        for m in rows.iterator(chunk_size=8):
            size += len(json.dumps(m.account.playersave.snapshot, separators=(",", ":"), ensure_ascii=False).encode())
            if size > battle.WAR_INPUT:
                raise battle.BattleUnavailable("Saved rosters too large")
            members.append(m)
        sides = [[m for m in members if m.clan_id == c.pk] for c in clans]
        if not all(sides):
            return failure("roster_unavailable", 409)
        seed = randbits(32)
        result = resolve(sides, seed)
        receipt = settle(key, user.pk, clans, members, seed, result)
        if isinstance(receipt, JsonResponse):
            return receipt
        return JsonResponse({"battle": receipt, "board": board(user.pk)})
    finally:
        queue.release_freeze(user, token)


@never_cache
@require_POST
def attack(request):
    if not verified(request):
        return failure("verified_sign_in_required", 401)
    if not enabled():
        return failure("clan_wars_unavailable", 404)
    try:
        if request.content_type != "application/json" or len(request.body) > 512:
            raise ValueError
        data = json.loads(request.body)
        if (not isinstance(data, dict) or set(data) != {"opponent", "request_id"}
                or not isinstance(data["opponent"], str) or not re.fullmatch(NAME_PATTERN, data["opponent"])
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
