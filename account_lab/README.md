# Disposable account and cross-device save lab

This tests the current The Long Vigil browser game. Only synthetic accounts and loopback HTTP are supported. Django and django-allauth provide built-in sessions, signup, email confirmation, sign-in and logout. The existing public Pages site remains the local alpha and does not collect credentials. The account game runs in its own tab-scoped storage; it never imports or clears the public browser save.

## Run locally

Use an isolated Python environment. Install `requirements-lab.txt`, then from the repository root:

```sh
export VIGIL_DISPOSABLE_ACCOUNTS=1
export PYTHONPATH=account_lab
export DJANGO_SETTINGS_MODULE=vigil_lab.settings
export VIGIL_LAB_DB=/tmp/vigil-synthetic.sqlite3
python -m django migrate
python -m django runserver 127.0.0.1:18444 --noreload
```

Open `http://127.0.0.1:18444/`. Use an address ending in `example.test` and a synthetic password. The email link appears in the local server output. Changes synchronize periodically, on “Sync save”, and before a normal logout. Use a fresh browser session to confirm the same account’s progress. A stale revision or changed session cannot overwrite a newer or different account save.

```sh
python -m django test vigil_lab
# With Playwright and its Chromium installed:
python -m django test vigil_lab.browser_checks
```

## Boundary

The included SQLite configuration is a disposable single-machine test, not a deployed backend. Before live account enrollment, run PostgreSQL concurrency tests, verify persistent sessions and real email ownership/reset, and restore an encrypted off-host backup into a clean instance. The existing browser simulation is not an authoritative multiplayer or competitive backend. Keep the public local save separate; importing it requires a separate compatibility decision. No real accounts, passwords, transport secrets, payments, multiplayer, or server changes.
