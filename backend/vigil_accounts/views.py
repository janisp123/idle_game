"""Synthetic private-alpha contract. Client snapshots are NOT authoritative game state."""
import json
from django.conf import settings
from django.contrib.auth import authenticate, get_user_model, login, logout
from django.contrib.auth.forms import UserCreationForm
from django.core.exceptions import RequestDataTooBig
from django.db import IntegrityError, transaction
from django.http import JsonResponse
from django.middleware.csrf import get_token
from django.views.decorators.cache import never_cache
from django.views.decorators.http import require_GET, require_POST, require_http_methods
from .models import PlayerSave

MAX_REVISION = 2**53 - 1
SAVE_VERSION = 5  # current manager save version at lab baseline, not a migration policy

def error(code, status, **extra):
    return JsonResponse({"error": code, **extra}, status=status)

def invalid_constant(value):
    raise ValueError("Non-finite number")

def body(request):
    if request.content_type != "application/json":
        raise ValueError("Expected JSON")
    value = json.loads(request.body, parse_constant=invalid_constant)
    if type(value) is not dict:
        raise ValueError("Expected object")
    return value

def credentials(data):
    if set(data) != {"username", "password"}:
        raise ValueError("Unexpected fields")
    name, password = data["username"], data["password"]
    if type(name) is not str or type(password) is not str or not 1 <= len(name) <= 150 or not 1 <= len(password) <= 128:
        raise ValueError("Invalid credentials")
    if any(ord(c) < 32 or 0xD800 <= ord(c) <= 0xDFFF for c in name + password):
        raise ValueError("Invalid characters")
    return name, password

@never_cache
@require_GET
def csrf(request):
    return JsonResponse({"csrfToken": get_token(request)})

@never_cache
@require_POST
def register(request):
    # No live registration route: this flag is enabled only by synthetic tests.
    if not settings.VIGIL_LAB_REGISTRATION:
        return error("registration_disabled", 403)
    if request.user.is_authenticated:
        return error("already_signed_in", 409)
    try:
        name, password = credentials(body(request))
    except (ValueError, UnicodeError, RecursionError, RequestDataTooBig):
        return error("invalid_request", 400)
    form = UserCreationForm({"username": name, "password1": password, "password2": password})
    if not form.is_valid():
        return error("registration_rejected", 400)
    try:
        with transaction.atomic():
            user = form.save()
            PlayerSave.objects.create(owner=user)
    except IntegrityError:
        return error("registration_rejected", 400)
    return JsonResponse({"created": True}, status=201)

@never_cache
@require_POST
def sign_in(request):
    if request.user.is_authenticated:
        return error("already_signed_in", 409)
    try:
        name, password = credentials(body(request))
    except (ValueError, UnicodeError, RecursionError, RequestDataTooBig):
        return error("invalid_request", 400)
    user = authenticate(request, username=name, password=password)
    if user is None:
        return error("invalid_credentials", 401)
    login(request, user)
    return JsonResponse({"signedIn": True, "csrfToken": get_token(request)})

@never_cache
@require_POST
def sign_out(request):
    logout(request)
    return JsonResponse({"signedIn": False})

@never_cache
@require_http_methods(["GET", "PUT"])
def save(request):
    if not request.user.is_authenticated:
        return error("authentication_required", 401)
    owner_id = request.user.pk  # never trust an account ID supplied by the client
    if request.method == "GET":
        current = PlayerSave.objects.filter(owner_id=owner_id).first()
        return JsonResponse({
            "revision": current.revision if current else 0,
            "snapshot": json.loads(current.snapshot) if current and current.snapshot else None,
        })
    try:
        data = body(request)
        if set(data) != {"expectedRevision", "snapshot"}:
            raise ValueError("Unexpected fields")
        expected = data["expectedRevision"]
        snapshot = data["snapshot"]
        if type(expected) is not int or not 0 <= expected < MAX_REVISION:
            raise ValueError("Invalid revision")
        if (type(snapshot) is not dict or snapshot.get("arenaOnly") is not True
                or type(snapshot.get("managerVersion")) is not int or snapshot["managerVersion"] != SAVE_VERSION
                or type(snapshot.get("settledAtMs")) is not int or not 0 <= snapshot["settledAtMs"] <= MAX_REVISION
                or "managerClock" not in snapshot):
            raise ValueError("Invalid snapshot envelope")
        encoded = json.dumps(snapshot, ensure_ascii=True, allow_nan=False, separators=(",", ":"))
        if len(encoded) > settings.DATA_UPLOAD_MAX_MEMORY_SIZE:
            raise ValueError("Snapshot exceeds limit")
    except (ValueError, UnicodeError, RecursionError, RequestDataTooBig):
        return error("invalid_save", 400)
    with transaction.atomic():
        # Lock the stable owner row even on the first save; serializes competing writers.
        get_user_model().objects.select_for_update().get(pk=owner_id)
        current, _ = PlayerSave.objects.get_or_create(owner_id=owner_id)
        if current.revision != expected:
            return error("revision_conflict", 409, revision=current.revision)
        current.revision += 1
        current.snapshot = encoded
        current.save(update_fields=["revision", "snapshot", "updated_at"])
        revision = current.revision
    return JsonResponse({"revision": revision})
