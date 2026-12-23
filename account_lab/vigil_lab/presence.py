"""Short-lived aggregate for both workers of the single game container."""
import os
import sqlite3
import stat
import tempfile
from contextlib import closing
from pathlib import Path
from time import time

from django.http import JsonResponse
from django.utils.crypto import salted_hmac
from django.views.decorators.cache import never_cache
from django.views.decorators.http import require_GET, require_http_methods
from django.views.static import serve

from .views import verified

# Private, disposable storage on the same tmpfs as the pilot's auth cache,
# in a separate directory. Never use player saves, sessions or auth cache entries.
DIRECTORY = Path(tempfile.gettempdir()) / "vigil-presence-v1"
WINDOW = 120


def now_seconds():
    return int(time())


def recent_count(account_id=None):
    if account_id is not None:
        DIRECTORY.mkdir(mode=0o700, exist_ok=True)
    try:
        info = DIRECTORY.lstat()
    except FileNotFoundError:
        return 0
    if not stat.S_ISDIR(info.st_mode) or info.st_uid != os.getuid() or info.st_mode & 0o077:
        raise OSError("Unusable activity directory")
    path = DIRECTORY / "active.sqlite3"
    now = now_seconds()
    cutoff = now - WINDOW
    # Public reads never create the store or refresh any entry.
    if account_id is None and not path.is_file():
        return 0
    mode = "ro" if account_id is None else "rwc"
    with closing(sqlite3.connect(path.as_uri() + "?mode=" + mode, uri=True, timeout=0.25)) as db:
        with db:
            if account_id is not None:
                key = salted_hmac("vigil.online.v1", str(account_id), algorithm="sha256").hexdigest()
                db.execute("CREATE TABLE IF NOT EXISTS active (token TEXT PRIMARY KEY, seen INTEGER NOT NULL)")
                db.execute("DELETE FROM active WHERE seen <= ? OR seen > ?", (cutoff, now + WINDOW))
                db.execute("INSERT INTO active(token,seen) VALUES(?,?) ON CONFLICT(token) DO UPDATE "
                           "SET seen=excluded.seen WHERE active.seen < excluded.seen", (key, now))
            return db.execute("SELECT COUNT(*) FROM active WHERE seen > ?", (cutoff,)).fetchone()[0]


@never_cache
@require_http_methods(["GET", "POST"])
def presence(request):
    account_id = None
    if request.method == "POST":
        if not verified(request):
            return JsonResponse({"error": "verification_required"}, status=401)
        account_id = request.user.pk
    try:
        return JsonResponse({"online": recent_count(account_id)})
    except (OSError, sqlite3.Error):
        # A temporary outage must never be shown as an empty server.
        return JsonResponse({"error": "unavailable"}, status=503)


@require_GET
def presence_client(request):
    response = serve(request, "presence.mjs", document_root=Path(__file__).parent)
    response.headers["Content-Type"] = "text/javascript; charset=utf-8"
    return response
