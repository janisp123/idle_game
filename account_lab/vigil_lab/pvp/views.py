from allauth.account.decorators import verified_email_required
from django.conf import settings
from django.http import JsonResponse
from django.shortcuts import render
from django.views.decorators.cache import never_cache
from django.views.decorators.http import require_GET, require_http_methods, require_POST

from vigil_lab.models import PlayerSave
from vigil_lab.views import verified
from . import battle, queue, ranked
from .worker_slot import WorkerBusy, WorkerUnavailable, worker_slot


@never_cache
@require_http_methods(["GET", "POST", "DELETE"])
def ticket(request):
    if not verified(request):
        return JsonResponse({"error": "verified_sign_in_required"}, status=401)
    if request.method == "GET":
        return JsonResponse(queue.status(request.user))
    if request.method == "DELETE":
        return JsonResponse(queue.leave(request.user))
    if getattr(settings, "VIGIL_PUBLIC_PVP", False):
        return JsonResponse({"error": "use_ranked_arena"}, status=410)
    try:
        with worker_slot():
            return _ticket_post(request)
    except WorkerBusy:
        return JsonResponse({"error": "worker_busy"}, status=429, headers={"Retry-After": "1"})
    except WorkerUnavailable:
        return JsonResponse({"error": "worker_unavailable"}, status=503)


def _ticket_post(request):
    current = queue.status(request.user)
    if current["state"] == "matched":
        battle.resolve_once(current["match"])
        return JsonResponse(current)
    token, retry_after = queue.claim_freeze(request.user)
    if token is None:
        return JsonResponse({"error": "freeze_busy"}, status=429, headers={"Retry-After": str(retry_after)})
    snapshot = PlayerSave.objects.filter(owner=request.user).values_list("snapshot", flat=True).first()
    if snapshot is None:
        queue.release_freeze(request.user, token)
        return JsonResponse({"error": "save_before_joining"}, status=409)
    try:
        roster = battle.freeze(snapshot)
    except battle.BattleUnavailable:
        queue.release_freeze(request.user, token)
        return JsonResponse({"error": "roster_unavailable"}, status=409)
    paired = queue.join(request.user, roster=roster, freeze_token=token)
    if paired is None:
        return JsonResponse(queue.status(request.user))
    if paired["state"] == "matched":
        battle.resolve_once(paired["match"])
    return JsonResponse(paired)


@never_cache
@require_GET
def match(request, match_id):
    if not verified(request):
        return JsonResponse({"error": "verified_sign_in_required"}, status=401)
    own = queue.own_match(request.user, match_id)
    if own is None or (own.result or {}).get("state") in {"ranked", "war"}:
        return JsonResponse({"error": "match_not_found"}, status=404)
    return JsonResponse({**battle.participant_result(own, request.user.pk), "match": str(match_id)})


@never_cache
@require_POST
def acknowledge(request, match_id):
    if not verified(request):
        return JsonResponse({"error": "verified_sign_in_required"}, status=401)
    own = queue.own_match(request.user, match_id)
    if own is None or (own.result or {}).get("state") in {"ranked", "war"}:
        return JsonResponse({"error": "match_not_found"}, status=404)
    battle.expire_stale_claim(match_id)
    if not queue.acknowledge(request.user, match_id):
        return JsonResponse({"error": "match_already_acknowledged_or_pending"}, status=409)
    return JsonResponse({"state": "not_queued"})


@never_cache
@require_GET
@verified_email_required
def lab_page(request):
    if getattr(settings, "VIGIL_PUBLIC_PVP", False):
        if not verified(request):
            return JsonResponse({"error": "verified_sign_in_required"}, status=401)
        return render(request, "vigil_pvp/ranked.html", {"board": ranked.board(request.user.pk)})
    return render(request, "vigil_pvp/index.html", {
        "public_casual_pvp": getattr(settings, "VIGIL_PUBLIC_PVP", False),
    })
