import json
import os
import selectors
import shutil
import subprocess
from datetime import timedelta
from pathlib import Path
from time import monotonic

from django.conf import settings
from django.db.models.functions import Now
from django.utils import timezone

from .models import Match
from .worker_slot import child_fds

ROOT = Path(__file__).resolve().parents[3]
RESULT_TIMEOUT = timedelta(seconds=20)
ELIMINATION_MAX_ROUNDS = 1024  # Rules 10, site/play/group-counter-rules.mjs
MAX_INPUT = 512 * 1024
MAX_OUTPUT = 256 * 1024
WAR_INPUT = 8 * 1024 * 1024
WAR_OUTPUT = 512 * 1024


class BattleUnavailable(ValueError):
    pass


def _bounded_exchange(argv, body, *, cwd, env, timeout=8, pass_fds=(), war=False):
    max_input, max_output = (WAR_INPUT, WAR_OUTPUT) if war else (MAX_INPUT, MAX_OUTPUT)
    if os.name != "posix" or len(body) > max_input:
        raise BattleUnavailable("Synthetic battle input or runtime unavailable")
    deadline = monotonic() + timeout
    output = bytearray()

    def remaining():
        seconds = deadline - monotonic()
        if seconds <= 0:
            raise BattleUnavailable("Synthetic battle timed out")
        return seconds

    child = subprocess.Popen(
        argv, stdin=subprocess.PIPE, stdout=subprocess.PIPE,
        stderr=subprocess.DEVNULL, cwd=cwd, env=env, bufsize=0, pass_fds=pass_fds,
    )
    try:
        with selectors.DefaultSelector() as selector:
            for stream, event in (
                (child.stdin, selectors.EVENT_WRITE),
                (child.stdout, selectors.EVENT_READ),
            ):
                os.set_blocking(stream.fileno(), False)
                selector.register(stream, event)
            pending = memoryview(body)
            while selector.get_map():
                for key, event in selector.select(remaining()):
                    remaining()
                    if event == selectors.EVENT_WRITE:
                        if pending:
                            try:
                                pending = pending[os.write(key.fd, pending[:65536]):]
                            except BlockingIOError:
                                continue
                        if not pending:
                            selector.unregister(key.fileobj)
                            key.fileobj.close()
                    else:
                        try:
                            chunk = os.read(key.fd, min(65536, max_output + 1 - len(output)))
                        except BlockingIOError:
                            continue
                        if not chunk:
                            selector.unregister(key.fileobj)
                            key.fileobj.close()
                        else:
                            output.extend(chunk)
                            if len(output) > max_output:
                                raise BattleUnavailable("Synthetic battle output too large")
            try:
                code = child.wait(timeout=remaining())
            except subprocess.TimeoutExpired as exc:
                raise BattleUnavailable("Synthetic battle timed out") from exc
            if code != 0:
                raise BattleUnavailable("Synthetic battle runner failed")
        return output
    finally:
        try:
            if child.poll() is None:
                child.kill()
                # Bound cleanup independently of the exchange deadline.
                child.wait(timeout=0.1)
        finally:
            child.stdin.close()
            child.stdout.close()


def invoke(operation, **fields):
    # Production uses the pinned runtime. The command is
    # fixed; saved data can supply JSON inputs, never a command or file.
    live = getattr(settings, "VIGIL_PUBLIC_PVP", False)
    if live:
        node = getattr(settings, "VIGIL_PVP_NODE", None)
        if node != "/opt/vigil-pvp/bin/node" or operation not in {"freeze", "resolve", "ranked", "war"}:
            raise BattleUnavailable("Casual battle runner unavailable")
    else:
        node = shutil.which("node")
        if not getattr(settings, "VIGIL_PVP_LAB_RUNNER", False) or not node:
            raise BattleUnavailable("Synthetic battle runner unavailable")
    try:
        body = json.dumps({"operation": operation, **fields}, allow_nan=False, separators=(",", ":"), ensure_ascii=False).encode()
        output = _bounded_exchange(
            [node, "--max-old-space-size=96", str(ROOT / "tools" / "pvp-lab-runner.mjs")],
            body, cwd=ROOT, env={"PATH": str(Path(node).parent)}, war=operation == "war",
            pass_fds=child_fds() if operation in {"freeze", "resolve", "ranked", "war"} else (),
        )
        return json.loads(output)
    except BattleUnavailable:
        raise
    except (OSError, ValueError, subprocess.SubprocessError) as exc:
        raise BattleUnavailable("Synthetic battle runner declined input") from exc


def freeze(snapshot):
    roster = invoke("freeze", snapshot=snapshot)
    if not isinstance(roster, dict) or set(roster) != {"fighters", "teamwork", "favorites", "combat"}:
        raise BattleUnavailable("Invalid frozen roster")
    if len(json.dumps(roster)) > 32 * 1024:
        raise BattleUnavailable("Frozen roster too large")
    return roster


def resolve_once(match_id):
    # Persist the claim before launching the runner. A second request or a
    # lost response cannot run combat twice or rewrite a settled result.
    start = timezone.now()
    rows = Match.objects.filter(pk=match_id, result__isnull=True, started_at__isnull=True,
                                first_roster__isnull=False, second_roster__isnull=False)
    if rows.update(started_at=start) != 1:
        return
    match = Match.objects.get(pk=match_id)
    try:
        data = invoke("resolve", first=match.first_roster, second=match.second_roster, seed=match.seed)
        if (not isinstance(data, dict) or set(data) != {"arena", "outcome", "reason", "rounds"}
                or data["outcome"] not in ("victory", "defeat", "double_death")
                or type(data["rounds"]) is not int or not 1 <= data["rounds"] <= ELIMINATION_MAX_ROUNDS
                or not all(isinstance(data[k], str) and 1 <= len(data[k]) <= 64 for k in ("arena", "reason"))):
            raise BattleUnavailable("Invalid synthetic result")
        settled = {"state": "finished", **data}
    except BattleUnavailable:
        settled = {"state": "unavailable"}
    Match.objects.filter(
        pk=match_id, started_at=start, result__isnull=True,
        started_at__gt=Now() - RESULT_TIMEOUT,
    ).update(result=settled, first_roster=None, second_roster=None)
    expire_stale_claim(match_id)


def expire_stale_claim(match_id):
    # A worker can die after the durable claim. Expiration is terminal.
    Match.objects.filter(
        pk=match_id, result__isnull=True, started_at__lte=Now() - RESULT_TIMEOUT,
    ).update(result={"state": "unavailable"}, first_roster=None, second_roster=None)


def participant_result(match, user_id):
    if match.result:
        if match.result["state"] != "finished":
            return {"state": "unavailable"}
        data = dict(match.result)
        if match.second_id == user_id:
            data["outcome"] = {"victory": "defeat", "defeat": "victory", "double_death": "double_death"}[data["outcome"]]
        return data
    if match.started_at and match.started_at <= timezone.now() - RESULT_TIMEOUT:
        return {"state": "unavailable"}
    return {"state": "ready" if match.started_at is None else "paired"}
