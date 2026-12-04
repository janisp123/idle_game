#!/usr/bin/env bash
# Dedicated, local-socket-only database on a short-lived GitHub-hosted runner.
set -euo pipefail
[[ "${GITHUB_ACTIONS:-}" == true && "${RUNNER_ENVIRONMENT:-}" == github-hosted && $EUID -ne 0 ]]
[[ -d "${RUNNER_TEMP:?}" && "$RUNNER_TEMP" != *" "* ]]
bin=/usr/lib/postgresql/16/bin
[[ -x "$bin/initdb" && -x "$bin/pg_ctl" ]]
umask 077
export VIGIL_CI_PG_SOCKET
VIGIL_CI_PG_SOCKET=$(mktemp -d "$RUNNER_TEMP/vigil-pg.XXXXXXXX")
data="$VIGIL_CI_PG_SOCKET/data"
opts="-c listen_addresses='' -c unix_socket_permissions=0700 -k $VIGIL_CI_PG_SOCKET -p 54019"
cleanup() {
  "$bin/pg_ctl" -D "$data" -w -t 15 -m fast stop >/dev/null 2>&1 || true
}
trap cleanup EXIT
"$bin/initdb" -D "$data" -U "$(id -un)" --no-locale --encoding=UTF8 --auth-local=peer --auth-host=reject >/dev/null
"$bin/pg_ctl" -D "$data" -l "$VIGIL_CI_PG_SOCKET/server.log" -o "$opts" -w -t 20 start
"$bin/createdb" -h "$VIGIL_CI_PG_SOCKET" -p 54019 vigil_synthetic
python -m django test vigil_lab.tests vigil_lab.postgres_checks
python -m django migrate --noinput
python -m django shell -c 'from vigil_lab.restart_check import acknowledge; acknowledge()'
"$bin/pg_ctl" -D "$data" -l "$VIGIL_CI_PG_SOCKET/server.log" -o "$opts" -m fast -w -t 25 restart
python -m django shell -c 'from vigil_lab.restart_check import recover; recover()'
