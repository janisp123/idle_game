# Players online

The gold count under Account shows verified accounts with a visible game page that checked in during the last two minutes. Two browsers or devices on the same account count once. When a player closes, hides or signs out of the game, their previous check-in ages out. The number can lag by one refresh. Guests only see the total. A dash means the counter could not be reached.

The [badge](../../account_lab/vigil_lab/presence.mjs) refreshes every 45 seconds while visible, limits tab switches to one request per 30 seconds and allows only one outstanding request. The [endpoint](../../account_lab/vigil_lab/presence.py) accepts same-origin CSRF-checked POSTs for verified accounts. A GET never creates or refreshes an entry. Neither response is cacheable. The request runs independently of the save and guest choice.

Both workers of the single app container share a private temporary SQLite file. Only a keyed account token and its latest check-in second are stored. Entries expire at 120 seconds, and the next verified write purges expired rows. Container replacement resets the total until tabs check in again. Multiple containers would require a shared store before scaling out. No player migration, save change or clan activity write is required. Roll back the app and assets together.

## Verification

- Run Django tests for `vigil_lab.tests` and `vigil_lab.browser_checks.AccountBrowserCheck` using the disposable settings and Chromium. They cover expiry including a second device at 25 seconds, guest read-only access, failed storage, CSRF, account verification and unchanged saves. The browser chooses a fighter, keeps the guest run, and recovers it on a second device. The guest sees zero and both signed-in devices see one in an isolated store.
- Run `node --test tools/test_vigil_startup_sync.mjs` for account save and logout checks. The simulated frame verifies the visibility message and its target origin.
- A local two-process check used a fresh temporary directory and 120 calls to `recent_count(i % 17 + 1)` for i from 0 to 119 across the workers. The final guest read returned 17.
