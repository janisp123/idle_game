"""Authenticated world-boss API. Shared HP and eligibility are database-owned."""
import json
from datetime import datetime, time, timedelta, timezone
from secrets import randbits

from django.conf import settings
from django.contrib.auth import get_user_model
from django.db import transaction
from django.db.models import Sum
from django.http import Http404, JsonResponse
from django.middleware.csrf import get_token
from django.utils.crypto import constant_time_compare
from django.utils.timezone import now
from django.views.decorators.cache import never_cache
from django.views.decorators.http import require_http_methods

from .models import PlayerSave, WorldBossAttempt, WorldBossReward, WorldBossSpawn
from .world_boss_combat import attack, raid_party

VIEW_PATH = "/api/world-boss/"
SLUG = "queen-ant-alpha-1"
COINS = 500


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
    with transaction.atomic():
        spawn = WorldBossSpawn.objects.select_for_update().filter(slug=SLUG).first()
        if not spawn or spawn.rules_version != 1:
            return failure("boss_not_spawned", 409)
        existing = WorldBossAttempt.objects.filter(spawn=spawn, account_id=owner, day=day).first()
        if existing:
            replayed = attack(existing.party, existing.seed, existing.starting_hp, spawn.max_hp)
            return JsonResponse({**status(spawn, owner, day, existing), "board": replayed["board"]})
        if not spawn.remaining_hp:
            return failure("boss_defeated", 409)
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
