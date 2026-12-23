"""Measure the pinned PvP worker in the synthetic, already running app cgroup."""
import json
import resource
import subprocess
import time
from pathlib import Path
from urllib.request import Request, urlopen


NODE = "/opt/vigil-pvp/bin/node"
GAME = Path("/app")
CGROUP = Path("/sys/fs/cgroup")
MIB = 1024 ** 2

FIGHTERS = """
import {newArenaManager,enterArenaWithoutTestClan} from './site/play/arena-manager.mjs';
import {alphaMaxStats} from './site/play/alpha-tools.mjs';
import {upgradeBattleGroup} from './site/play/battle-group.mjs';
const now=1800000000000, random=()=>.5;
let s=alphaMaxStats(enterArenaWithoutTestClan(newArenaManager(now,true),now,random).state,
                    "none",now,random).state;
s={...s,battleGroup:upgradeBattleGroup(s.battleGroup,100000000,52).group};
process.stdout.write(JSON.stringify(s));
"""


def run(argv, body=None):
    before = time.monotonic()
    p = subprocess.run(argv, input=body, stdout=subprocess.PIPE, stderr=subprocess.DEVNULL,
                       cwd=GAME, env={}, check=True, timeout=8)
    if len(p.stdout) > 256 * 1024:
        raise RuntimeError("Unexpected disposable PvP output size.")
    return p.stdout, round(1000 * (time.monotonic() - before))


def events():
    return dict(line.split() for line in (CGROUP / "memory.events").read_text().splitlines())


def health():
    req = Request("http://127.0.0.1:8000/health/",
                  headers={"Host": "idlegame.paegle.dev", "X-Forwarded-Proto": "https"})
    with urlopen(req, timeout=2) as res:
        if res.status != 200:
            raise RuntimeError("Existing game health request failed.")


def main():
    if int((CGROUP / "memory.max").read_text()) != 256 * MIB:
        raise RuntimeError("Use the existing 256 MiB app container.")
    quota, period = map(int, (CGROUP / "cpu.max").read_text().split())
    if quota != period:
        raise RuntimeError("Use the existing one-CPU app container.")
    if run([NODE, "--version"])[0].strip() != b"v24.24.0":
        raise RuntimeError("Wrong pinned Node executable.")
    before = events()
    health()
    fixture, fixture_ms = run([NODE, "--max-old-space-size=96", "--input-type=module", "-e", FIGHTERS])
    worker = [NODE, "--max-old-space-size=96", "tools/pvp-lab-runner.mjs"]

    def invoke(operation, **fields):
        output, millis = run(worker, json.dumps({"operation": operation, **fields}).encode())
        return json.loads(output), millis

    frozen, freeze_ms = invoke("freeze", snapshot=json.loads(fixture))
    if len(frozen.get("fighters", [])) != 7:
        raise RuntimeError("The synthetic PvP roster is incomplete.")
    samples = []
    for seed in range(3):
        result, millis = invoke("resolve", first=frozen, second=frozen, seed=seed)
        if result.get("outcome") not in {"victory", "defeat", "double_death"}:
            raise RuntimeError("The pinned resolver did not finish.")
        samples.append(millis)
        health()
    after = events()
    if any(int(before[key]) != int(after[key]) for key in ("oom", "oom_kill")):
        raise RuntimeError("Synthetic PvP caused cgroup memory pressure or a kill.")
    peak = int((CGROUP / "memory.peak").read_text())
    if peak > 230 * MIB:
        raise RuntimeError("Synthetic PvP exceeded the 230 MiB shared cgroup headroom budget.")
    print("PvP pinned worker qualification:",
          f"fixture_ms={fixture_ms} freeze_ms={freeze_ms} resolve_ms={samples}",
          f"child_peak_kib={resource.getrusage(resource.RUSAGE_CHILDREN).ru_maxrss}",
          f"container_peak_kib={peak // 1024}")


def seed_http():
    """Only invoked by the synthetic pilot workflow via stdin."""
    import sys

    import django
    from django.apps import apps
    from django.conf import settings
    from django.db import transaction

    django.setup()
    if (settings.ROOT_URLCONF != "vigil_lab.public_urls"
            or not settings.VIGIL_PUBLIC_PVP
            or settings.DATABASES["default"]["NAME"] != "vigil_pilot"):
        raise RuntimeError("The disposable enabled app is required.")
    password = sys.stdin.readline(257).rstrip("\r\n")
    if len(password) != 40 or any(c not in "0123456789abcdef" for c in password):
        raise RuntimeError("Expected the disposable generated password.")
    raw, _ = run([NODE, "--max-old-space-size=96", "--input-type=module", "-e", FIGHTERS])
    fixture = json.loads(raw)
    from django.contrib.auth import get_user_model

    User = get_user_model()
    EmailAddress = apps.get_model("account", "EmailAddress")
    PlayerSave = apps.get_model("vigil_lab", "PlayerSave")
    Clan = apps.get_model("vigil_clans", "Clan")
    ClanMember = apps.get_model("vigil_clans", "ClanMember")
    Spawn = apps.get_model("vigil_lab", "WorldBossSpawn")
    with transaction.atomic():
        if list(User.objects.values_list("email", flat=True)) != ["owner-pilot@example.test"]:
            raise RuntimeError("Expected only the disposable pilot owner.")
        for email in ("pvp-one@example.test", "pvp-two@example.test", "pvp-outsider@example.test"):
            user = User.objects.create_user(username=email, email=email, password=password)
            EmailAddress.objects.create(user=user, email=email, primary=True, verified=True)
            if email != "pvp-outsider@example.test":
                PlayerSave.objects.create(owner=user, revision=1, snapshot=fixture)
            if email == "pvp-two@example.test":
                rival = Clan.objects.create(name="Rivals", owner=user)
                ClanMember.objects.create(clan=rival, account=user)
            if email == "pvp-one@example.test":
                clan = Clan.objects.create(name="Pilot", owner=user, world_boss_xp=9)
                ClanMember.objects.create(clan=clan, account=user)
                Spawn.objects.create(slug="queen-ant-alpha-1", max_hp=80025, remaining_hp=80025)


if __name__ == "__main__":
    import sys

    if sys.argv[1:] == ["--seed-http"]:
        seed_http()
    elif not sys.argv[1:]:
        main()
    else:
        raise SystemExit("Unknown disposable PvP check.")
