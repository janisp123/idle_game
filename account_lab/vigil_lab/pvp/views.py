from django.http import JsonResponse
from django.views.decorators.cache import never_cache
from django.views.decorators.http import require_GET, require_http_methods

from vigil_lab.models import PlayerSave
from vigil_lab.views import verified
from . import battle, queue


@never_cache
@require_http_methods(["GET", "POST", "DELETE"])
def ticket(request):
    if not verified(request):
        return JsonResponse({"error": "verified_sign_in_required"}, status=401)
    if request.method == "GET":
        return JsonResponse(queue.status(request.user))
    if request.method == "DELETE":
        return JsonResponse(queue.leave(request.user))
    current = queue.status(request.user)
    if current["state"] == "matched":
        battle.resolve_once(current["match"])
        return JsonResponse(current)
    snapshot = PlayerSave.objects.filter(owner=request.user).values_list("snapshot", flat=True).first()
    if snapshot is None:
        return JsonResponse({"error": "save_before_joining"}, status=409)
    try:
        roster = battle.freeze(snapshot)
    except battle.BattleUnavailable:
        return JsonResponse({"error": "roster_unavailable"}, status=409)
    paired = queue.join(request.user, roster=roster)
    if paired["state"] == "matched":
        battle.resolve_once(paired["match"])
    return JsonResponse(paired)


@never_cache
@require_GET
def match(request, match_id):
    if not verified(request):
        return JsonResponse({"error": "verified_sign_in_required"}, status=401)
    own = queue.own_match(request.user, match_id)
    if own is None:
        return JsonResponse({"error": "match_not_found"}, status=404)
    return JsonResponse({**battle.participant_result(own, request.user.pk), "match": str(match_id)})
