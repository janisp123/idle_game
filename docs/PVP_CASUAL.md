# Casual random PvP

Owner request, 2026-12-06. Join PvP queues the signed-in player. If there are no other willing players, show Waiting and let the player leave the queue. With one eligible opponent, pair them; with more than one, choose uniformly among eligible accounts. Never add an NPC, match the same account, or match someone just because they are online.

## Paired release candidate, 21 December 2026

[The paired change](https://github.com/janisp123/idle_game/pull/272) includes [clan XP and Barracks](https://github.com/janisp123/idle_game/pull/363). The initial design and earlier lab notes below describe their original milestones. The image now packages the pinned Node runtime and the game resolver. One shared worker slot assumes a single app container. Public casual PvP, clan XP and Barracks start off.

Each ticket freezes the current group rules, map layout, class kit, party buffs, team focus and instincts with its combatants. Both sides use the same Arena settings. Neither gets a one-sided raid or clan bonus. The result accepts the full 1–1,024 round range, including a draw at the simulation limit. A mismatch between queued and supported rules stops resolution. Drain or expire waiting tickets and unfinished matches before changing these rules.

Before serving the combined app, verify the approved forward migrations together on a restored copy and retain a tested backup. The clan reader needs the XP column even while the awards switch is off. Keep the queue gate singleton and preserve existing saves. Verify the actual packaged app, waiting and cancellation, reciprocal results, private match access, once-only daily XP and both admission paths. Use a capacity-aware rollback with Barracks still enabled after the first activation. Disabling clan management alone does not stop admissions. Never reverse migrations for an app rollback.

Use `python -m django pvp_cleanup --settings=vigil_lab.pvp.maintenance_settings` only after migration. It has no web routes, works with the public queue off and processes at most 100 records per category per call. Before activation verify periodic cleanup, including expired tickets, stale workers, match history and expired admission records. Check for accumulating full batches and alert if the cleanup stops. Never rely on a player joining to trigger deletion. Keep cleanup running during a pause.

## First playable target

- Reuse the current Battle Group engine; one automatic battle after pairing, not another player input loop. Keep it casual: no changes to saves, offline upgrades, rank, XP, gear or rewards. No names or emails are needed for the first version.
- Require verified sign-in; freeze only the necessary battle data, not a public copy of the account save. Withdraw or expire abandoned tickets. The presence count and matchmaking are separate.
- A server transaction must claim both eligible tickets exactly once before running the match. Repeat requests and two devices must return the same assignment; lock in fixed order or serialize the small matchmaking operation, enforce one active entry per account, and return no other tickets or accounts. No client decides which account is paired, supplies the winner, or edits preexisting saves.
- Resolve with the existing engine and a server-generated seed. The current VPS app image is Python-only; evaluate a bounded execution route using the existing JS code without adding a separate permanent service. Existing browser saves are not proof that progression was legitimately earned: no competitive rankings or rewards until that trust gap is resolved.
- Expose only queue state and the player's own match result. Preserve private roster choices unless a battle view explicitly needs a specific combat attribute. Keep queue or result retention bounded. Review isolated execution, match race/retry, authorization and any migration before turning on production.

## Offline first slice

`node --test tools/test_pvp_casual.mjs` exercises the eligible opponent draw and one deterministic battle using two synthetic in-memory rosters. It does not create queues or matches on the live game, implement the public endpoint/UI, or establish production readiness.

Before calling it playable, verify with two independent signed-in test accounts: one waits, a second joins and both see one consistent result, four demonstrate random selection without duplicates, cancellation and expiry stay out of future matches, and unpaired users cannot read results. Existing saves and rewards remain unchanged.


## Two separate public leaderboards (owner direction)

- **PvP:** start with wins from completed, server-resolved real-player matches. Show the win/loss record alongside the ranking; a draw does not count as a win. Count a match once even if two devices reconnect. A win-count board is not a matchmaking rule; opponents stay random.
- **Character level:** rank by the highest-level character on each opted-in account, separate from PvP. Don't add levels across characters or show account email. Offline presence does not determine whether someone appears.
- Only publish a chosen public nickname and the necessary ranking values. Use explicit opt-in; the existing private profile display name is not consent to publish it. No reward payouts or competitive ranking claims while builds and levels are based only on browser-reported saves. Verify authoritative progress before trusting level ranks, and verify both match outcome and eligible rosters for competitive PvP ranks.

Do not make either board a prerequisite for the basic casual queue. The first public version of each board needs separate trust/privacy review.

## Synthetic account queue slice

An isolated Django app is enabled only by `vigil_lab.pvp.lab_settings`. Production settings and routes do not load it. Two-minute waiting tickets are explicitly joined, refreshed, or cancelled. One lock serializes assignment; paired participants reconnect to the same match ID for an hour. Neither queue responses nor the participant-only match lookup expose profile identity. The lab now connects the account queue to one seeded battle and returns the same outcome, in each player’s perspective, to both participants. It has no production endpoints.

In the existing disposable account-lab virtualenv, run from repository root:

```sh
tmp=$(mktemp -d)
VIGIL_DISPOSABLE_ACCOUNTS=1 VIGIL_PVP_TEST_DB="$tmp/test.sqlite3" PYTHONPATH=account_lab \
  python -m django test vigil_lab.pvp.tests --settings=vigil_lab.pvp.lab_settings --noinput
```

The account queue tests cover concurrent joins, rejoining/expiry/cancellation, random selection, CSRF, match privacy and absence of game-save writes. SQLite results do not prove the production PostgreSQL lane. Seven account-lab tests passed on file-backed SQLite, including frozen roster isolation, no save mutation, one execution on repeated requests, participant-visible results, and terminal worker failure. All three targeted Node tests also passed. Next: add the Join/Leave/result UI and replay flow in the disposable lab. Review the bounded worker/runtime and verify PostgreSQL before considering production.

## Playable browser lab checkpoint

The disposable-only `/pvp/` page shows Join, Waiting, Leave, Win/Loss/Draw and Play Again. Two synthetic accounts passed a desktop/phone Chromium test: wait, cancel, rejoin, agree on one result, acknowledge separately, and play a second match. Retrying the first acknowledgement did not clear the new ticket, and both saved snapshots and revisions were unchanged. Run the existing lab command with `vigil_lab.pvp.browser_checks` as the test label and a Chromium executable or Playwright-installed Chromium available. No signed-in production page loads this prototype.

### Before public launch

1. Rehearse the same paired and repeat-request cases on the existing disposable PostgreSQL fixture. Audit cleanup/expiry and zero duplicate results. Confirm account authorization, per-account resource caps, and match data retention.
2. Review one bounded way to package and run the existing JS engine under the restricted app user. The live app image is Python-only; the test lab runner is not production deployment evidence. Runtime and additive schema must be verified separately and authorized. No broad deployment access or second always-on service by default.
3. Link the reviewed PvP controls from the real game only after the above checks pass and a separately approved release is verified. Do not mix in ranked rewards or either leaderboard.

## 2026-12-21 continuation: interrupted match recovery

An interrupted lab worker could report an unavailable match without persisting a state participants could acknowledge. Expired claims now become terminal on participant acknowledgement (or late worker completion), release frozen rosters, and cannot be overwritten by a late successful result. Both players can acknowledge and join again without changing their saves. If a pair committed but no worker claimed it, the lab offers an explicit Resume match action; status polling never starts a match.

The existing disposable PostgreSQL account job runs this non-production package explicitly. Local file-SQLite reproduced the stale acknowledgement failure before the correction and passed the corrected queue suite; this is not PostgreSQL or production acceptance. The production URL configuration remains unchanged. A reviewed runtime package, guaranteed retention, and enrolled exact additive migration remain production prerequisites. Ranked play, Clan Wars, leaderboards and rewards are not part of this lab.
