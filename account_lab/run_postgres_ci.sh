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
python -m django test vigil_lab.tests vigil_lab.test_arena_points vigil_lab.postgres_checks vigil_lab.test_leaderboard vigil_lab.test_world_boss
DJANGO_SETTINGS_MODULE=vigil_lab.clan_lab_settings python -m django test vigil_clans vigil_clans.postgres_checks vigil_clans.activation_checks
# Keep the roster resolver and the shipped clan panel under the account checks.
command -v node >/dev/null
node --test tools/test_clan_overview.mjs tools/test_pvp_casual.mjs tools/test_pvp_ranked.mjs tools/test_clan_war.mjs
DJANGO_SETTINGS_MODULE=vigil_lab.pvp.lab_settings python -m django test vigil_lab.pvp.tests vigil_lab.pvp.test_bounded_worker vigil_lab.pvp.test_ranked
DJANGO_SETTINGS_MODULE=vigil_lab.pvp.war_settings python -m django test vigil_lab.pvp.test_wars
python -m django migrate --noinput
python -m django shell -c 'from vigil_lab.restart_check import acknowledge; acknowledge()'
"$bin/pg_ctl" -D "$data" -l "$VIGIL_CI_PG_SOCKET/server.log" -o "$opts" -m fast -w -t 25 restart
python -m django shell -c 'from vigil_lab.restart_check import recover; recover()'

# No plaintext dump or key is uploaded. All input here is synthetic.
command -v gpg >/dev/null
command -v openssl >/dev/null
export GNUPGHOME="$VIGIL_CI_PG_SOCKET/gpg"
mkdir -m 700 "$GNUPGHOME"
key="$VIGIL_CI_PG_SOCKET/disposable-passphrase"
archive="$VIGIL_CI_PG_SOCKET/synthetic.pgdump.gpg"
openssl rand -hex 32 >"$key"
"$bin/pg_dump" -h "$VIGIL_CI_PG_SOCKET" -p 54019 -Fc --no-owner --no-acl vigil_synthetic |
  gpg --batch --pinentry-mode loopback --passphrase-file "$key" --symmetric --cipher-algo AES256 --output "$archive"
"$bin/createdb" -h "$VIGIL_CI_PG_SOCKET" -p 54019 vigil_restored
gpg --batch --pinentry-mode loopback --passphrase-file "$key" --decrypt "$archive" |
  "$bin/pg_restore" -h "$VIGIL_CI_PG_SOCKET" -p 54019 --exit-on-error --single-transaction --no-owner --no-acl -d vigil_restored
VIGIL_CI_PG_RESTORED=1 python -m django shell -c 'from vigil_lab.restart_check import recover; recover(restored=True)'

# Exercise the exact additive clan migrations on an existing restored account/save DB.
VIGIL_CI_PG_RESTORED=1 DJANGO_SETTINGS_MODULE=vigil_lab.clan_lab_settings python -m django migrate vigil_clans 0003 --noinput
VIGIL_CI_PG_RESTORED=1 DJANGO_SETTINGS_MODULE=vigil_lab.clan_lab_settings python -m django shell -c 'from vigil_lab.restart_check import recover; recover(restored=True)'
VIGIL_CI_PG_RESTORED=1 DJANGO_SETTINGS_MODULE=vigil_lab.clan_lab_settings python -m django prune_inactive_clan_members
