#!/usr/bin/env bash
# Synthetic run on disposable GitHub runners only; no VPS access.
set -euo pipefail
[[ "${GITHUB_ACTIONS:-}" == true && "${RUNNER_ENVIRONMENT:-}" == github-hosted ]]
umask 077
export VIGIL_PILOT_CONFIG_DIR
VIGIL_PILOT_CONFIG_DIR=$(mktemp -d "${RUNNER_TEMP:?}/vigil-pilot.XXXXXXXX")
app_password=$(openssl rand -hex 32)
bootstrap_password=$(openssl rand -hex 32)
app_key=$(openssl rand -hex 40)
owner_password=$(openssl rand -hex 20)
printf 'POSTGRES_PASSWORD=%s\nVIGIL_DB_PASSWORD=%s\n' "$bootstrap_password" "$app_password" >"$VIGIL_PILOT_CONFIG_DIR/database.env"
printf 'VIGIL_PILOT_SECRET=%s\nVIGIL_DB_PASSWORD=%s\n' "$app_key" "$app_password" >"$VIGIL_PILOT_CONFIG_DIR/app.env"
compose() { docker compose -f account_lab/compose.pilot.yml "$@"; }
cleanup() {
  compose down -v --timeout 10 >/dev/null 2>&1 || true
  rm -f -- "$VIGIL_PILOT_CONFIG_DIR/app.env" "$VIGIL_PILOT_CONFIG_DIR/database.env" \
    "$VIGIL_PILOT_CONFIG_DIR/pvp-acceptance.yml"
  rmdir -- "$VIGIL_PILOT_CONFIG_DIR"
}
trap cleanup EXIT
VIGIL_BUILD_TREE=$(git rev-parse --verify HEAD:account_lab)
export VIGIL_BUILD_TREE
compose config --quiet
compose up --build -d
migrated=0
for attempt in $(seq 1 12); do
  if compose exec -T app python -m django migrate --noinput; then migrated=1; break; fi
  sleep 2
done
[[ "$migrated" == 1 ]]
printf '%s\n' "$owner_password" | compose exec -T app python -m django seed_pilot_owner
ready=0
for attempt in $(seq 1 12); do
  if curl --silent --fail --max-time 2 -H 'Host: idlegame.paegle.dev' \
        -H 'X-Forwarded-Proto: https' http://127.0.0.1:18085/health/ >/dev/null; then
    ready=1
    break
  fi
  sleep 1
done
if [[ "$ready" != 1 ]]; then
  compose ps
  compose logs --tail 35 app
  exit 1
fi
printf '%s\n' "$owner_password" | python account_lab/pilot_http_check.py
# Exercise the exact pinned worker in the existing cgroup; public PvP stays off.
compose exec -T app python - < tools/vigil_pvp_runtime_check.py

# Exercise the packaged public path with synthetic settings in the same service.
# The transient file is not sent to the build or the release artifact.
export VIGIL_PVP_CI_OVERRIDE="$VIGIL_PILOT_CONFIG_DIR/pvp-acceptance.yml"
cat > "$VIGIL_PVP_CI_OVERRIDE" <<'YAML'
services:
  app:
    environment:
      VIGIL_PUBLIC_SIGNUP: "1"
      VIGIL_PUBLIC_PVP: "1"
      VIGIL_PUBLIC_CLANS: "1"
      VIGIL_WORLD_BOSS: "1"
      VIGIL_WORLD_BOSS_CLAN_XP: "1"
      VIGIL_CLAN_BARRACKS: "1"
      VIGIL_TURNSTILE_SITE_KEY: "synthetic-no-signup"
      VIGIL_TURNSTILE_SECRET: "synthetic-no-signup"
      VIGIL_SMTP_HOST: "127.0.0.1"
      VIGIL_SMTP_USER: "unused@example.test"
      VIGIL_SMTP_PASSWORD: "synthetic-no-mail"
      VIGIL_SMTP_FROM: "unused@example.test"
YAML
pvp_compose() { docker compose -f account_lab/compose.pilot.yml -f "$VIGIL_PVP_CI_OVERRIDE" "$@"; }
default_container=$(compose ps -q app)
[[ -n "$default_container" ]]
default_image=$(docker inspect -f '{{.Image}}' "$default_container")
[[ -n "$default_image" ]]
pvp_compose up --no-deps --force-recreate --no-build -d app
[[ "$(docker inspect -f '{{.Image}}' "$(pvp_compose ps -q app)")" == "$default_image" ]]
pvp_compose exec -T app python -m django migrate vigil_clans 0005 --noinput
pvp_compose exec -T app python -m django migrate vigil_pvp 0003 --noinput
printf '%s\n' "$owner_password" | pvp_compose exec -T app python -c "$(cat tools/vigil_pvp_runtime_check.py)" --seed-http
# Fresh cgroup: excludes DB migration and synthetic fixture generation from peak.
pvp_compose up --no-deps --force-recreate --no-build -d app
[[ "$(docker inspect -f '{{.Image}}' "$(pvp_compose ps -q app)")" == "$default_image" ]]
ready=0
for attempt in $(seq 1 12); do
  if curl --silent --fail --max-time 2 -H 'Host: idlegame.paegle.dev' -H 'X-Forwarded-Proto: https' http://127.0.0.1:18085/health/ >/dev/null; then
    ready=1
    break
  fi
  sleep 1
done
[[ "$ready" == 1 ]]
[[ "$(pvp_compose exec -T app cat /sys/fs/cgroup/memory.max)" == 268435456 ]]
read -r quota period <<< "$(pvp_compose exec -T app cat /sys/fs/cgroup/cpu.max)"
[[ "$quota" =~ ^[0-9]+$ && "$quota" == "$period" ]]
oom() { pvp_compose exec -T app cat /sys/fs/cgroup/memory.events | awk '$1=="oom" || $1=="oom_kill"'; }
measured_container=$(pvp_compose ps -q app)
[[ -n "$measured_container" ]]
identity() {
  docker inspect -f '{{.Id}} {{.Image}} {{.State.Running}} {{.State.OOMKilled}} {{.RestartCount}} {{.State.StartedAt}}' "$1"
}
start=$(identity "$measured_container")
[[ "$start" == "$measured_container $default_image true false 0 "* ]]
before=$(oom)
[[ "$before" == $'oom 0\noom_kill 0' ]]
printf '%s\n' "$owner_password" | python account_lab/pilot_http_check.py --pvp-enabled
peak=$(pvp_compose exec -T app cat /sys/fs/cgroup/memory.peak)
[[ "$peak" =~ ^[0-9]+$ && "$peak" -le 241172480 && "$(oom)" == "$before" ]]
[[ "$(pvp_compose ps -q app)" == "$measured_container" && "$(identity "$measured_container")" == "$start" ]]
pvp_compose exec -T app python -m django shell -c '
from vigil_lab.pvp.models import Match, Ticket
assert Match.objects.count() == 2
war = Match.objects.get(result__state="war")
assert war.result["battle"]["legs"] and war.first_roster is None and war.second_roster is None
match = Match.objects.get(result__state="ranked")
assert match.result["state"] == "ranked" and match.result["battle"]["replay"]
assert match.first_roster is None and match.second_roster is None
assert not Ticket.objects.exists()
'
# A pause must leave capacity enforcement and private expiration available.
pvp_compose exec -T -e VIGIL_WORLD_BOSS_CLAN_XP=0 -e VIGIL_WORLD_BOSS=0 -e VIGIL_PUBLIC_PVP=0 app \
  python -m django shell -c 'from django.conf import settings; from vigil_clans.models import Clan; from vigil_clans.views import barracks_progress; assert not settings.VIGIL_WORLD_BOSS_CLAN_XP and not settings.VIGIL_PUBLIC_PVP and barracks_progress(Clan.objects.get(name="Pilot"))["memberCapacity"] == 15'
pvp_compose exec -T -e VIGIL_PUBLIC_PVP=0 app python -m django pvp_cleanup --settings=vigil_lab.pvp.maintenance_settings
printf 'PILOT_PVP_RESOURCE_PASS peak_bytes=%s checked_tree=%s image=%s\n' "$peak" "$(git rev-parse HEAD^{tree})" "$default_image"
compose up --no-deps --force-recreate --no-build -d app
