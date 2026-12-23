# The Long Vigil: shared clans

## Hourly inactivity check

VIGIL-CLAN-INACTIVITY-001 · [#382](https://github.com/janisp123/idle_game/pull/382). The owner approved the first automatic pass after a successful dry run. The leader must opt in under Clan settings. An account login, joining the clan or a recorded visible game check-in restarts the seven days. The check-in is sent every five minutes while visible. Exactly seven days is still eligible to stay. The rule covers all non-leader roles. A removed member keeps their account and game progress and can apply again. No ban is created.

The existing [command](../../account_lab/vigil_clans/management/commands/prune_inactive_clan_members.py) still defaults to a dry run. Both paths finish the same read-only preview with one cutoff. The apply path considers only the membership, account and clan IDs captured by that successful preview. It locks the account before the clan, verifies the login, leader and opt-in again and checks the exact membership and last activity before deletion. A replaced membership cannot match the old ID. A failed preview removes nobody. If interrupted after individual commits, the next preview starts from the remaining memberships.

The [timer](../../account_lab/vigil_clans/inactivity.py) starts after the first request to each forked Gunicorn worker on the public PostgreSQL pilot with clans enabled. No request chooses a command, supplies a cutoff or waits for the check. Both workers share a private nonblocking lock and a monotonic success marker in the single container. The first attempt is after two minutes. Thereafter one worker runs each hour, retrying incomplete checks after a minute. A replaced container gets a fresh preview after the initial delay. No scheduler runs in the closed pilot or on static Pages. Keep a single container for this design.

GET `/health/clan-inactivity/` returns only pending or ok. A successful pass includes a completed preview even if nobody qualified. The marker becomes stale after 65 minutes. Counts and identifiers are private. The endpoint cannot force a check. The startup command, host timers, existing player and clan schemas, sign-in rules and five-minute activity reporting remain unchanged. The previous app and asset pair stops the scheduler on rollback. This does not undo individual membership removals. Never roll back player saves as a remedy.

Run the disposable Django clan suite including `vigil_clans.test_inactivity` with clan lab settings. Use PostgreSQL for the actual worker-thread command and SQLite for the remaining isolated checks. Include activity at the cutoff, fresh login, opted-out and ownerless clans, leader, changed membership, preview failure, overlap, retry and stale status. Do not select real accounts for tests.

## Original shared-clan preview

**VIGIL-CLANS-001:** Disposable account-lab implementation. The public game and the existing solo clan simulation are unchanged.

- The clan directory lists names and member counts. A clan’s roster shows chosen public player names and labels its leader. Neither roster nor application form exposes account email, username, or saves.
- Verified accounts can apply to one clan at a time and withdraw a pending application. Only its leader can accept or decline it. Acceptance adds the applicant to the roster. A declined applicant can reapply. Non-founders can leave.
- Leaders choose manual review (default), auto-accept at any level, or auto-accept at a chosen Fighting level. Below-threshold and unsynced applications enter manual review. Policy changes affect new applications only.
- Leaders can opt into removing non-leader memberships after strictly more than seven days since their last signed-in visit or game presence report, whichever is later. The game reports presence while visible at most every five minutes. New memberships have a fresh seven-day window. Removal never touches accounts, saves, coins or progress.
- The inactivity command is dry-run by default: `python -m django prune_inactive_clan_members`. See the hourly check above for the approved release. Account and clan are rechecked under lock immediately before deletion.
- Clan creation is free, does not alter the save, and requires synced Fighting level 10. Clan names and public roster names use 1–24 ASCII letters or numbers. Clan names are unique regardless of case; public names are display labels, not account identifiers.
- Per-account transactions serialize membership and application writes. Applications get a new ID on reapply so an old review form cannot act on a replacement request. A database constraint prevents duplicate clan names.
- Fighting eligibility uses the account’s client-reported solo save. This is suitable only as a casual gate, not evidence for rankings, shared rewards or other competitive features. No shared economy, raids, ownership transfer, or migration of solo clan balances is included.
- Keep production routes disabled until the addition of the clan tables and the public rollout are explicitly approved. The public and pilot settings do not install the clan app by default.

## Verify the preview

From `account_lab/` after installing the pinned lab dependencies:

```sh
VIGIL_DISPOSABLE_ACCOUNTS=1 DJANGO_SETTINGS_MODULE=vigil_lab.clan_lab_settings python -m django test vigil_clans
```

The existing disposable PostgreSQL CI also runs clan tests and checks two simultaneous leader approvals result in one membership. For a manual test, use a fresh local lab database, migrate with clan-lab settings, run only on loopback, and sign in with synthetic verified accounts. Open Account → Clans. Do not point the lab at a real user database.

## Visual reference

The [archived Chronicle 5 clan-window screenshot](https://legacy-lineage2.com/images/news/clan_window_c5.jpg) is the closest verified reference to the requested Interlude-era UI. Vigil uses its compact title bar, slim metal frame and inset roster as layout cues, not its art or artwork files. Member presence and class are not publicly added by this styling change. The roster remains readable on phone and uses Vigil’s own palette.


## VPS rollout handoff — preparation only

The candidate image includes the clan code with a default-off `VIGIL_PUBLIC_CLANS` switch. A regular `D` neither changes that switch nor migrates the database. The approved app-only release controller has no schema or configuration actions; do not extend its routine deploy identity to run a database migration. Public bot checks, SMTP, cookies, proxy, Docker volume, and other sites stay unchanged.

1. Before cutover, pin the exact checked image and matching assets; verify the owner-approved release reference, retained live image/assets, healthy HTTPS, and the absence of an in-flight app release. Reuse the existing off-host encrypted backup procedure and verify the current backup receipt. Use only a disposable synthetic restore for the rehearsal.
2. Keep the existing public game and route live. Under separate production authorization, run the **forward-only** targeted clan migration from a one-off candidate app process, scoped to the existing Idle database network, settings and app DB role, with no listener or host-management access. Set `VIGIL_PUBLIC_CLANS=1` for that process only. Check the migration plan first: it must contain only `vigil_clans 0001` through `0003` (or the remaining subset on a safe retry). Run `python -m django migrate vigil_clans 0003 --noinput`; do not run a global migrate, an unapply or a restore over the live database. If preflight or migration fails, stop and do not enable the route.
3. Deploy the checked app and assets through the existing verified path with public clans still off, then enable the switch in the Idle-only app configuration and recreate only that app under the existing release fence. After activation: verify exact app/assets identities, HTTPS health (which checks the clan columns when enabled), guest and sign-in entry points, and the clan directory with synthetic verified accounts. Verify the previously saved synthetic fixture remains unchanged. Do not send live signup mail as part of this check.
4. The hourly check above supersedes the original scheduling proposal. The existing public clan switch and per-clan opt-in remain required.
5. Rollback: stop the clan inactivity timer if installed, disable the switch, and restore the retained app/assets through the existing supported recovery. Leave additive clan tables intact; disabling the feature does not delete applications or memberships. Recheck exact versions and HTTPS. Never roll back player saves as part of a clan UI rollback.

The disposable PostgreSQL pipeline proves that applying just the clan migrations to the restored fixture preserves the acknowledged account save. Real production health, image provenance and a scoped enable/rollback still need verification at rollout. No VPS actions are implied by this pull request.
