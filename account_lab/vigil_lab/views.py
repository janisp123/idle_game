import json
from pathlib import Path

from allauth.account.decorators import verified_email_required
from django.conf import settings
from django.contrib.auth import get_user_model
from django.core.exceptions import RequestDataTooBig
from django.db import transaction
from django.http import Http404, JsonResponse
from django.shortcuts import redirect, render
from django.utils.crypto import constant_time_compare, salted_hmac
from django.views.decorators.cache import never_cache
from django.views.decorators.http import require_GET, require_http_methods
from django.views.static import serve

from .arena_points import preserve_points, visible_save
from .models import PlayerSave
from .player_names import NameClaimError, claim_player_name, claimed_name, name_error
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


def needs_path_reader(snapshot):
    group = snapshot.get("battleGroup") if isinstance(snapshot, dict) else None
    return isinstance(group, dict) and any(
        isinstance(member, dict) and "pathTraining" in member for member in group.values()
    )


def farm_version(snapshot):
    if not isinstance(snapshot, dict) or "farmSession" not in snapshot:
        return 0
    farm = snapshot["farmSession"]
    version = farm.get("version") if isinstance(farm, dict) else None
    return version if type(version) is int and version in (1, 2) else None


@never_cache
@require_http_methods(["GET", "PUT"])
def save(request):
    if not verified(request):
        return failure("sign_in_with_verified_email", 401)
    owner = request.user.pk
    context = session_context(request)
    old_client = request.headers.get("X-Vigil-Class-Paths") != "1"
    farm_reader = {"1": 1, "2": 2}.get(request.headers.get("X-Vigil-Monster-Farming"), 0)
    if request.method == "GET":
        if getattr(settings, "VIGIL_WORLD_BOSS", False):
            from .world_boss import credit_defeated_rewards
            credit_defeated_rewards(owner)
        record = PlayerSave.objects.filter(owner_id=owner).first()
        if record and (farm_version(record.snapshot) is None or farm_version(record.snapshot) > farm_reader):
            return failure("reload_for_monster_farming", 409)
        if old_client and record and needs_path_reader(record.snapshot):
            return failure("reload_for_class_paths", 409)
        return JsonResponse({"context": context, "revision": record.revision if record else 0,
                             "snapshot": visible_save(record.snapshot) if record else None})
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
        incoming_farm = farm_version(snapshot)
        if incoming_farm is None:
            raise ValueError("bad farm version")
    except (ValueError, RecursionError, RequestDataTooBig):
        return failure("invalid_save", 400)
    with transaction.atomic():
        # Serialize first writes on PostgreSQL as well as updates; one row per owner.
        get_user_model().objects.select_for_update().get(pk=owner)
        if incoming_farm > farm_reader:
            return failure("reload_for_monster_farming", 409)
        if old_client and needs_path_reader(snapshot):
            return failure("reload_for_class_paths", 409)
        record, _ = PlayerSave.objects.get_or_create(owner_id=owner)
        saved_farm = farm_version(record.snapshot)
        if saved_farm is None or saved_farm > farm_reader or incoming_farm < saved_farm:
            return failure("reload_for_monster_farming", 409)
        if old_client and needs_path_reader(record.snapshot):
            return failure("reload_for_class_paths", 409)
        if record.revision != revision:
            return failure("revision_conflict", 409, revision=record.revision)
        record.revision += 1
        record.snapshot = preserve_points(record.snapshot, snapshot)
        record.save(update_fields=["revision", "snapshot"])
    return JsonResponse({"revision": record.revision})


@never_cache
@require_http_methods(["GET", "POST"])
@verified_email_required
def play(request):
    if request.method == "POST":
        if not verified(request):
            return failure("sign_in_with_verified_email", 401)
        # A player name is a public label, never a login credential.
        # The signed-in identity, not a submitted ID, selects the account.
        if (request.content_type != "application/x-www-form-urlencoded"
                or set(request.POST) != {"player_name", "csrfmiddlewaretoken", "profile_context"}
                or len(request.POST.getlist("player_name")) != 1
                or len(request.POST.getlist("profile_context")) != 1):
            return failure("invalid_player_name", 400)
        if not constant_time_compare(request.POST["profile_context"], session_context(request)):
            return failure("account_session_changed", 409)
        name = request.POST["player_name"].strip()
        try:
            name = claim_player_name(request.user.pk, name)
        except NameClaimError as exc:
            code = str(exc)
            return failure(code, 409 if code in {"player_name_locked", "player_name_taken"} else 400)
        return JsonResponse({"player_name": name})
    public_name = claimed_name(request.user.pk)
    suggestion = request.user.first_name
    return render(request, "vigil_lab/play.html", {
        "public_player_name": public_name,
        "public_name_suggestion": suggestion if name_error(suggestion) is None else "",
        "profile_context": session_context(request),
        "rules_context": salted_hmac("vigil.sign-in.rules", request.session.session_key,
                                     algorithm="sha256").hexdigest(),
        "rules_preference": salted_hmac("vigil.sign-in.rules.preference", str(request.user.pk),
                                        algorithm="sha256").hexdigest(),
        "clan_xp_enabled": getattr(settings, "VIGIL_WORLD_BOSS_CLAN_XP", False),
        "barracks_enabled": getattr(settings, "VIGIL_CLAN_BARRACKS", False),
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
