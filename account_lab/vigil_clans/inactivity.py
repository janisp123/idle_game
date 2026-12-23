"""One fixed hourly membership check across a single pilot's Gunicorn workers."""
import fcntl
import logging
import os
import stat
import tempfile
import threading
import time
from io import StringIO
from pathlib import Path

from django.conf import settings
from django.core.management import call_command
from django.db import connection, connections
from django.http import JsonResponse
from django.views.decorators.cache import never_cache
from django.views.decorators.http import require_GET

DIRECTORY = Path(tempfile.gettempdir()) / "vigil-clan-check-v1"
INTERVAL = 3600
RETRY = 60
_start_lock = threading.Lock()
_worker = None


def _directory(create=False):
    if create:
        DIRECTORY.mkdir(mode=0o700, exist_ok=True)
    st = DIRECTORY.lstat()
    if not stat.S_ISDIR(st.st_mode) or st.st_uid != os.getuid() or st.st_mode & 0o077:
        raise OSError("Unusable clan check directory")
    return DIRECTORY


def _last_success():
    try:
        return int((_directory() / "last").read_text(encoding="ascii"))
    except FileNotFoundError:
        return None


@never_cache
@require_GET
def status(request):
    # This route only reads a marker. Never start, force or report the result count.
    try:
        last = _last_success()
        recent = last is not None and 0 <= time.monotonic() - last < INTERVAL + 5 * RETRY
    except (OSError, ValueError):
        recent = False
    return JsonResponse({"status": "ok" if recent else "pending"})


def _check_memberships():
    # Bound waits on a private thread connection. The command completes its dry
    # run first, then rechecks each previewed membership under fresh locks.
    try:
        with connection.cursor() as cursor:
            cursor.execute("SET lock_timeout = '2s'")
            cursor.execute("SET statement_timeout = '15s'")
        call_command("prune_inactive_clan_members", apply=True, stdout=StringIO())
    finally:
        connections.close_all()


def run_if_due():
    directory = _directory(create=True)
    # A stable lock inode covers the entire pass, including the atomic marker swap.
    with (directory / "worker.lock").open("a") as lock:
        try:
            fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
        except BlockingIOError:
            return False
        last = _last_success()
        if last is not None and time.monotonic() - last < INTERVAL:
            return False
        _check_memberships()
        tmp = directory / "next"
        tmp.write_text(str(int(time.monotonic())), encoding="ascii")
        tmp.replace(directory / "last")
        return True


def _run():
    # Give the app and the five-minute presence reporter a chance to start.
    time.sleep(120)
    while True:
        try:
            run_if_due()
        except Exception:
            # Never include SQL, identifiers, connection details or player data.
            logging.getLogger(__name__).warning("Clan inactivity check incomplete. Will retry.")
        time.sleep(RETRY)


def start_worker():
    global _worker
    if not (getattr(settings, "VIGIL_PUBLIC_CLANS", False)
            and getattr(settings, "VIGIL_PUBLIC_SIGNUP", False)
            and settings.SETTINGS_MODULE == "vigil_lab.pilot_settings"
            and connection.vendor == "postgresql"):
        return
    with _start_lock:
        if _worker is not None and _worker.is_alive():
            return
        _worker = threading.Thread(target=_run, name="clan-inactivity", daemon=True)
        try:
            _worker.start()
        except RuntimeError:
            _worker = None
            logging.getLogger(__name__).warning("Clan inactivity worker unavailable.")
