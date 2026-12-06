from django.http import JsonResponse
from django.views.decorators.cache import never_cache
from django.views.decorators.http import require_GET, require_http_methods

from vigil_lab.views import verified
from . import queue


@never_cache
@require_http_methods(["GET", "POST", "DELETE"])
def ticket(request):
    if not verified(request):
        return JsonResponse({"error": "verified_sign_in_required"}, status=401)
    operation = {"GET": queue.status, "POST": queue.join, "DELETE": queue.leave}[request.method]
    return JsonResponse(operation(request.user))


@never_cache
@require_GET
def match(request, match_id):
    if not verified(request):
        return JsonResponse({"error": "verified_sign_in_required"}, status=401)
    if queue.own_match(request.user, match_id) is None:
        return JsonResponse({"error": "match_not_found"}, status=404)
    return JsonResponse({"state": "paired", "match": str(match_id)})
