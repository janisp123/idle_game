import json
import shutil
import subprocess
from datetime import timedelta
from pathlib import Path

from django.conf import settings
from django.db.models.functions import Now
from django.utils import timezone

from .models import Match

ROOT = Path(__file__).resolve().parents[3]
RESULT_TIMEOUT = timedelta(seconds=20)


class BattleUnavailable(ValueError):
    pass


def invoke(operation, **fields):
    # This runtime exists only in the synthetic settings. The command is
    # fixed; saved data can supply JSON inputs, never a command or file.
    node = shutil.which("node")
    if not getattr(settings, "VIGIL_PVP_LAB_RUNNER", False) or not node:
        raise BattleUnavailable("Synthetic battle runner unavailable")
    try:
        body = json.dumps({"operation": operation, **fields}, allow_nan=False).encode()
        if len(body) > 512 * 1024:
            raise BattleUnavailable("Synthetic battle input too large")
        result = subprocess.run(
            [node, "--max-old-space-size=96", str(ROOT / "tools" / "pvp-lab-runner.mjs")],
            input=body, stdout=subprocess.PIPE, stderr=subprocess.DEVNULL, timeout=8,
            cwd=ROOT, env={"PATH": str(Path(node).parent)}, check=True,
        )
        if len(result.stdout) > 256 * 1024:
            raise BattleUnavailable("Synthetic battle output too large")
        return json.loads(result.stdout)
    except (OSError, ValueError, subprocess.SubprocessError) as exc:
        raise BattleUnavailable("Synthetic battle runner declined input") from exc


def freeze(snapshot):
    roster = invoke("freeze", snapshot=snapshot)
    if not isinstance(roster, dict) or set(roster) != {"fighters", "teamwork", "favorites"}:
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
                or type(data["rounds"]) is not int or not 1 <= data["rounds"] <= 1000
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
