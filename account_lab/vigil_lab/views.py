import json
from datetime import timedelta
from pathlib import Path
from unicodedata import normalize

from allauth.account.decorators import verified_email_required
from django.conf import settings
from django.contrib.auth import get_user_model
from django.core.exceptions import RequestDataTooBig
from django.db import transaction
from django.http import Http404, JsonResponse
from django.shortcuts import redirect, render
from django.utils import timezone
from django.utils.crypto import constant_time_compare, salted_hmac
from django.views.decorators.cache import never_cache
from django.views.decorators.http import require_GET, require_http_methods
from django.views.static import serve

from .models import PlayerPresence, PlayerSave
BASE = Path(__file__).resolve().parents[2]


def failure(error, status, **more):
    return JsonResponse({"error": error, **more}, status=status)


def session_context(request):
    # Bind writes to the authenticated session that read this snapshot,
    # even if a different tab changes accounts on the same origin.
    key = request.session.session_key
    return salted_hmac("vigil.solo-save.context", f"{request.user.pk}:{key}",
                       algorithm="sha256").hexdigest()


def verified(request):
    return request.user.is_authenticated and request.user.emailaddress_set.filter(
        verified=True, email__iexact=request.user.email
    ).exists()


@never_cache
@require_http_methods(["GET", "PUT"])
def save(request):
    if not verified(request):
        return failure("sign_in_with_verified_email", 401)
    owner = request.user.pk
    context = session_context(request)
    if request.method == "GET":
        record = PlayerSave.objects.filter(owner_id=owner).first()
        return JsonResponse({"context": context, "revision": record.revision if record else 0,
                             "snapshot": record.snapshot if record else None})
    try:
        def reject_non_finite(value):
            raise ValueError("non-finite number")

        if request.content_type != "application/json" or not 0 < len(request.body) <= settings.DATA_UPLOAD_MAX_MEMORY_SIZE:
            raise ValueError("unsupported payload")
        data = json.loads(request.body, parse_constant=reject_non_finite)
        if not isinstance(data, dict) or set(data) != {"context", "revision", "snapshot"}:
            raise ValueError("invalid shape")
        supplied = data["context"]
        if not isinstance(supplied, str) or not constant_time_compare(supplied, context):
            return failure("account_session_changed", 409)
        revision, snapshot = data["revision"], data["snapshot"]
        if type(revision) is not int or not 0 <= revision < 2**53 - 1:
            raise ValueError("bad revision")
        if (not isinstance(snapshot, dict) or snapshot.get("arenaOnly") is not True
                or type(snapshot.get("managerVersion")) is not int or snapshot["managerVersion"] != 5
                or type(snapshot.get("settledAtMs")) is not int or not 0 <= snapshot["settledAtMs"] < 2**53
                or "managerClock" not in snapshot or snapshot["managerClock"] is not None):
            raise ValueError("bad snapshot")
        # json.loads can decode extreme exponents to infinity; reject those too.
        json.dumps(snapshot, allow_nan=False)
    except (ValueError, RecursionError, RequestDataTooBig):
        return failure("invalid_save", 400)
    with transaction.atomic():
        # Serialize first writes on PostgreSQL as well as updates; one row per owner.
        get_user_model().objects.select_for_update().get(pk=owner)
        record, _ = PlayerSave.objects.get_or_create(owner_id=owner)
        if record.revision != revision:
            return failure("revision_conflict", 409, revision=record.revision)
        record.revision += 1
        record.snapshot = snapshot
        record.save(update_fields=["revision", "snapshot"])
    return JsonResponse({"revision": record.revision})


@never_cache
@require_http_methods(["GET", "POST"])
@verified_email_required
def play(request):
    if request.method == "POST":
        if not verified(request):
            return failure("sign_in_with_verified_email", 401)
        # A player name is a private display label, never a login credential.
        # The signed-in identity, not a submitted ID, selects the account.
        if (request.content_type != "application/x-www-form-urlencoded"
                or set(request.POST) != {"player_name", "csrfmiddlewaretoken", "profile_context"}
                or len(request.POST.getlist("player_name")) != 1
                or len(request.POST.getlist("profile_context")) != 1):
            return failure("invalid_player_name", 400)
        if not constant_time_compare(request.POST["profile_context"], session_context(request)):
            return failure("account_session_changed", 409)
        name = normalize("NFC", request.POST["player_name"].strip())
        if len(name) > 32 or any(not char.isprintable() for char in name):
            return failure("invalid_player_name", 400)
        request.user.first_name = name
        request.user.save(update_fields=["first_name"])
        return JsonResponse({"player_name": name})
    return render(request, "vigil_lab/play.html", {
        "profile_context": session_context(request),
        "rules_context": salted_hmac("vigil.sign-in.rules", request.session.session_key,
                                     algorithm="sha256").hexdigest(),
        "rules_preference": salted_hmac("vigil.sign-in.rules.preference", str(request.user.pk),
                                        algorithm="sha256").hexdigest(),
        "owner_pilot": settings.ROOT_URLCONF == "vigil_lab.pilot_urls",
        "public_signup": settings.ROOT_URLCONF == "vigil_lab.public_urls",
    })


@verified_email_required
def private_game_entry(request):
    return serve(request, "index.html", document_root=BASE / "site" / "play")


@never_cache
@require_GET
def game_file(request, path):
    if path == "index.html":
        if (settings.ROOT_URLCONF in {"vigil_lab.urls", "vigil_lab.public_urls"}
                and request.GET.get("mode") == "guest"):
            return serve(request, "index.html", document_root=BASE / "site" / "play")
        return private_game_entry(request)
    # This is public game source, not a save. Static asset requests do not
    # depend on database-backed sessions or launch an account flow.
    if path.endswith((".mjs", ".css", ".svg", ".png", ".jpg",
                      ".webp", ".woff2", ".mp3", ".ogg")):
        response = serve(request, path, document_root=BASE / "site" / "play")
        if path.endswith(".mjs"):
            response.headers["Content-Type"] = "text/javascript; charset=utf-8"
        return response
    raise Http404


@require_GET
@verified_email_required
def lab_client(request):
    response = serve(request, "client.mjs", document_root=BASE / "account_lab" / "vigil_lab")
    response.headers["Content-Type"] = "text/javascript; charset=utf-8"
    return response


@never_cache
@require_GET
def guest_play(request):
    if verified(request):
        return redirect("/account-lab/")
    return render(request, "vigil_lab/guest.html", {
        "public_signup": settings.ROOT_URLCONF == "vigil_lab.public_urls",
        "share_url": request.build_absolute_uri("/"),
        "share_image": request.build_absolute_uri("/lab-game/vigil-share.jpg"),
    })


@never_cache
@require_http_methods(["GET", "POST"])
def presence(request):
    now = timezone.now()
    if request.method == "POST":
        if not verified(request):
            return failure("sign_in_with_verified_email", 401)
        PlayerPresence.objects.get_or_create(owner_id=request.user.pk, defaults={"seen_at": now})
        # Multiple tabs or devices count once. Avoid a database write for every poll.
        PlayerPresence.objects.filter(owner_id=request.user.pk,
                                      seen_at__lt=now - timedelta(seconds=30)).update(seen_at=now)
    online = PlayerPresence.objects.filter(seen_at__gt=now - timedelta(minutes=2)).count()
    return JsonResponse({"online": online})


@require_GET
def presence_client(request):
    response = serve(request, "presence.mjs", document_root=BASE / "account_lab" / "vigil_lab")
    response.headers["Content-Type"] = "text/javascript; charset=utf-8"
    return response
