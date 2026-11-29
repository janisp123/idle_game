# Account persistence — disposable laboratory only

This candidate is not deployed and deliberately refuses startup without an explicit disposable-lab flag. No real emails, accounts, recovery flow or passwords should enter the lab. Django LTS built-in authentication, password hashing, CSRF middleware and database sessions are used rather than inventing a password protocol; PostgreSQL holds per-account versioned snapshots. Synthetic usernames are for tests only; production identity/recovery policy remains to be approved. Public registration is disabled by default. No always-running game simulation.

## Test contract

Generate a synthetic current manager snapshot from the actual game (not a real player's browser). Run Django checks, migration consistency and tests against a disposable PostgreSQL database on localhost, using generated ephemeral credentials and a role allowed to create the test database. The future deployed runtime role must NOT have CREATEDB/DDL privileges. See candidate CI workflow.

API: GET /api/csrf/ obtains a masked CSRF token; POST /api/account/login/ accepts username/password and returns a rotated token; POST logout; GET /api/save/ returns own revision and snapshot; PUT save supplies expectedRevision and snapshot and returns the incremented revision or 409. Every write requires CSRF; cookies are Secure, host-only, session HttpOnly. No owner ID accepted. No token in browser localStorage. Snapshot is an opaque client-authored private-alpha save, with bounded size and version/envelope checks only. Not authoritative, not safe for shared economies, PvP or rankings.

## Blocking gates before actual deployment

- Finish and independently review dependency lock/hashes, security advisories, licensing, production settings, host/proxy TLS, request limits and persistent login/registration rate limits; review account identifiers, email verification/recovery, privacy, deletion/export and session revocation. No public credentials accepted until these are complete.
- Review full save validation, schema evolution and server timestamps, simultaneous devices, save conflict UI, offline settlement and local import policy. Keep disposable alpha tools out of real progression. Design browser adapter with debounced checkpoint writes, durable local pending copy, visible server-ack status and no silent overwrite; browser close cannot guarantee an unacknowledged upload.
- Real PostgreSQL integration, true concurrent writes, crash/restart and restore from independent encrypted backup; no live user data before infrastructure acceptance. Use per-app credentials, database, isolated container/network, configurable base URL, migration and export/restore. No new subscription.
- Do not enable shared progression or trusted economy on client-authored saves. Server authority separately required.

Reference: https://docs.djangoproject.com/en/5.2/topics/auth/default/ and https://docs.djangoproject.com/en/5.2/ref/csrf/. Direct dependency versions checked on PyPI 2026-11-29; complete release provenance and security review not yet performed.

### Browser recovery drill

On a disposable loopback HTTPS instance with migrations applied, provision two synthetic users named `trial-a` and `trial-b` with a shared randomly generated test password and empty saves. Provide that password through `VIGIL_SYNTHETIC_PASSWORD`. With Python Playwright and Chromium installed on the test driver, run `python backend/browser_recovery_check.py write /tmp/synthetic-evidence.json --url https://localhost:18444/account-lab/`. Set `VIGIL_CHROMIUM` only if using a system Chromium executable. The account page uses the real game, checkpoints every 15 seconds and waits for an acknowledged save before logout. Its iframe keeps the current game in tab storage. Only an acknowledged revision is guaranteed after an abrupt close.

Take a consistent custom-format pg_dump, encrypt the synthetic dump, stop the original database and application, restore into an empty PostgreSQL cluster, and start the lab against the restored database. Run the same browser command with `read` in place of `write` and the same evidence file. The driver launches a fresh browser, checks the entire acknowledged snapshot and revision before offline settlement, and checks a different account on the same browser. Keep test credentials, captures and dumps outside Git. The isolated browser entry is served by the lab backend only. Public onboarding, conflict recovery after a tab closes, off-host backups and production enrollment still need separate work.
