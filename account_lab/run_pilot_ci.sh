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
  rm -f -- "$VIGIL_PILOT_CONFIG_DIR/app.env" "$VIGIL_PILOT_CONFIG_DIR/database.env"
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
