"""Authenticated world-boss API. Shared HP and eligibility are database-owned."""
import json
from datetime import datetime, time, timedelta, timezone
from secrets import randbits

from django.conf import settings
from django.apps import apps
from django.contrib.auth import get_user_model
from django.db import connection, transaction
from django.db.models import F, Sum
from django.http import Http404, JsonResponse
from django.middleware.csrf import get_token
from django.utils.crypto import constant_time_compare
from django.utils.timezone import now
from django.views.decorators.cache import never_cache
from django.views.decorators.http import require_http_methods

from .models import PlayerSave, WorldBossAttempt, WorldBossReward, WorldBossSpawn
from .world_boss_combat import V2_SEED_BIT, CombatBudgetExceeded, attack, raid_party

VIEW_PATH = "/api/world-boss/"
SLUG = "queen-ant-alpha-1"
COINS = 500
# Rollback requires the verified #359 reader, which understands both seed versions.
V2_WRITE_ENABLED = True
V2_REPLAY_CLIENT = "vitals-delta-1"


def status(spawn, owner, day, attempt=None):
    if not spawn:
        return {"state": "not_spawned"}
    mine = WorldBossAttempt.objects.filter(spawn=spawn, account_id=owner)
    today = attempt or mine.filter(day=day).first()
    total = mine.aggregate(total=Sum("damage"))["total"] or 0
    return {"state": "active" if spawn.remaining_hp else "defeated", "spawn": spawn.slug,
            "hp": spawn.remaining_hp, "max_hp": spawn.max_hp, "total_damage": total,
            "attacked_today": today is not None, "damage": today.damage if today else None,
            "reward": ("credited" if WorldBossReward.objects.filter(spawn=spawn, account_id=owner).exists()
                       else "ready" if not spawn.remaining_hp and total > 0 else None),
            "next_reset": datetime.combine(day + timedelta(days=1), time.min, tzinfo=timezone.utc).isoformat()}


@never_cache
@require_http_methods(["GET", "POST"])
def world_boss(request):
    from .views import failure, session_context, verified

    if not getattr(settings, "VIGIL_WORLD_BOSS", False):
        raise Http404
    if not verified(request):
        return failure("sign_in_with_verified_email", 401)
    utc_now = now().astimezone(timezone.utc)
    day, owner = utc_now.date(), request.user.pk
    context = session_context(request)
    if request.method == "GET":
        spawn = WorldBossSpawn.objects.filter(slug=SLUG).first()
        out = status(spawn, owner, day)
        out["context"] = context
        out["csrf"] = get_token(request)
        return JsonResponse(out)
    try:
        if request.content_type != "application/json" or len(request.body) > 1024:
            raise ValueError
        data = json.loads(request.body)
        if type(data) is not dict or set(data) != {"context", "spawn", "party"} or data["spawn"] != SLUG:
            raise ValueError
        if type(data["context"]) is not str or not constant_time_compare(context, data["context"]):
            return failure("account_session_changed", 409)
        party = raid_party(data["party"])
    except (ValueError, RecursionError):
        return failure("invalid_attack", 400)
    if not PlayerSave.objects.filter(owner_id=owner, snapshot__isnull=False).exists():
        return failure("save_your_team_first", 409)
    v2_client = request.headers.get("X-Vigil-World-Replay") == V2_REPLAY_CLIENT
    if V2_WRITE_ENABLED and v2_client:
        return write_v2_attempt(owner, day, utc_now, party, failure)
    with transaction.atomic():
        spawn = WorldBossSpawn.objects.select_for_update().filter(slug=SLUG).first()
        if not spawn or spawn.rules_version != 1:
            return failure("boss_not_spawned", 409)
        existing = WorldBossAttempt.objects.filter(spawn=spawn, account_id=owner, day=day).first()
        if existing:
            if existing.seed >= V2_SEED_BIT and not v2_client:
                return failure("boss_refresh_required", 409)
            # Snapshot persisted inputs and status while locked. Replaying a
            # long fight is pure work and must not hold up other contributors.
            replay_args = existing.party, existing.seed, existing.starting_hp, spawn.max_hp
            replay_status = status(spawn, owner, day, existing)
        else:
            if V2_WRITE_ENABLED:
                return failure("boss_refresh_required", 409)
            if not spawn.remaining_hp:
                return failure("boss_defeated", 409)
            # Reader bridge: no tagged attempts are created in this release.
            seed, starting_hp = randbits(32), spawn.remaining_hp
            result = attack(party, seed, starting_hp, spawn.max_hp)
            attempt = WorldBossAttempt.objects.create(spawn=spawn, account_id=owner, day=day,
                                                      damage=result["damage"], starting_hp=starting_hp,
                                                      seed=seed, party=list(party))
            spawn.remaining_hp -= attempt.damage
            if not spawn.remaining_hp:
                spawn.defeated_at = utc_now
            spawn.save(update_fields=["remaining_hp", "defeated_at"])
            return JsonResponse({**status(spawn, owner, day, attempt), "board": result["board"]})
    return replay_attempt(replay_args, replay_status, failure)


def board_response(receipt, board):
    return JsonResponse({**receipt, "board": board}, json_dumps_params={"separators": (",", ":")})


def replay_attempt(replay_args, replay_status, failure):
    try:
        replayed = attack(*replay_args)
    except (CombatBudgetExceeded, ValueError):
        return failure("boss_replay_unavailable", 503)
    if replayed["damage"] != replay_status["damage"]:
        return failure("boss_replay_unavailable", 503)
    return board_response(replay_status, replayed["board"])


def write_v2_attempt(owner, day, utc_now, party, failure):
    """Simulate outside the shared spawn lock; commit only a current result."""
    clan_xp = getattr(settings, "VIGIL_WORLD_BOSS_CLAN_XP", False) and apps.is_installed("vigil_clans")
    seed = V2_SEED_BIT + randbits(32)
    for _ in range(2):
        # Snapshot HP and the daily receipt together to avoid mixing a
        # concurrent winner's replay with the boss's pre-kill HP.
        with transaction.atomic():
            spawn = WorldBossSpawn.objects.select_for_update().filter(slug=SLUG).first()
            if not spawn or spawn.rules_version != 1:
                return failure("boss_not_spawned", 409)
            existing = WorldBossAttempt.objects.filter(spawn=spawn, account_id=owner, day=day).first()
            if existing:
                replay_args = existing.party, existing.seed, existing.starting_hp, spawn.max_hp
                replay_status = status(spawn, owner, day, existing)
        if existing:
            return replay_attempt(replay_args, replay_status, failure)
        start_hp, max_hp = spawn.remaining_hp, spawn.max_hp
        if not start_hp:
            return failure("boss_defeated", 409)
        try:
            result = attack(party, seed, start_hp, max_hp)
        except CombatBudgetExceeded:
            return failure("boss_attack_budget", 503)

        with transaction.atomic():
            if clan_xp:
                accounts = get_user_model().objects
                if connection.features.has_select_for_no_key_update:
                    accounts = accounts.select_for_update(no_key=True)
                else:
                    accounts = accounts.select_for_update()
                if accounts.filter(pk=owner).values_list("pk", flat=True).first() is None:
                    return failure("account_session_changed", 409)
            locked = WorldBossSpawn.objects.select_for_update().filter(pk=spawn.pk, slug=SLUG).first()
            if not locked or locked.rules_version != spawn.rules_version:
                return failure("boss_not_spawned", 409)
            existing = WorldBossAttempt.objects.filter(spawn=locked, account_id=owner, day=day).first()
            if existing:
                replay_args = existing.party, existing.seed, existing.starting_hp, locked.max_hp
                replay_status = status(locked, owner, day, existing)
            else:
                if locked.remaining_hp != start_hp or locked.max_hp != max_hp:
                    continue
                attempt = WorldBossAttempt.objects.create(spawn=locked, account_id=owner, day=day,
                                                          damage=result["damage"], starting_hp=start_hp,
                                                          seed=seed, party=list(party))
                locked.remaining_hp -= attempt.damage
                if not locked.remaining_hp:
                    locked.defeated_at = utc_now
                locked.save(update_fields=["remaining_hp", "defeated_at"])
                if clan_xp and attempt.damage > 0:
                    membership = apps.get_model("vigil_clans", "ClanMember")
                    clan_id = membership.objects.filter(account_id=owner).values_list("clan_id", flat=True).first()
                    if clan_id is not None:
                        apps.get_model("vigil_clans", "Clan").objects.filter(pk=clan_id).update(
                            world_boss_xp=F("world_boss_xp") + 1,
                        )
                return board_response(status(locked, owner, day, attempt), result["board"])
        # Another request may have finished our daily contribution first.
        return replay_attempt(replay_args, replay_status, failure)
    return failure("boss_hp_changed_retry", 409)


def credit_defeated_rewards(owner):
    """Apply eligible payouts after the account reloads its save, not mid-sync."""
    eligible = WorldBossSpawn.objects.filter(
        defeated_at__isnull=False, worldbossattempt__account_id=owner, worldbossattempt__damage__gt=0,
    ).exclude(worldbossreward__account_id=owner).distinct().order_by("pk")
    if not eligible.exists():
        return
    with transaction.atomic():
        get_user_model().objects.select_for_update().get(pk=owner)
        record = PlayerSave.objects.filter(owner_id=owner).first()
        coins = (record.snapshot or {}).get("coins") if record else None
        if type(coins) is not int or not 0 <= coins <= (2**53 - 1) - COINS:
            return
        for spawn in eligible:
            if coins > (2**53 - 1) - COINS or record.revision >= (2**53 - 1) - 1:
                break
            WorldBossReward.objects.create(spawn=spawn, account_id=owner, credited_at=now())
            coins += COINS
            record.revision += 1
        if record.snapshot["coins"] != coins:
            record.snapshot = {**record.snapshot, "coins": coins}
            record.save(update_fields=["snapshot", "revision"])
