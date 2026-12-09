# 28-hour World Event Clock Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox syntax for tracking.

**Goal:** Replace Queen Ant’s midnight attempt reset with a reusable 28-hour global schedule without resetting unfinished encounters.
**Architecture:** A pure UTC clock identifies each window. PostgreSQL owns attempts, spawn transitions and payouts. Cutover is off by default and the client renders authoritative timestamps.
**Tech stack:** Existing Django/PostgreSQL and browser ES modules. No new dependencies.
**Spec:** [WORLD-EVENT-CLOCK-001](../specs/2026-12-09-world-event-clock-design.md)

## Global constraints
- One attempt per account per server window; exactly 28 elapsed hours, anchored in UTC. Both personal Raid Bosses and World Bosses display remaining minutes, rounded up, never a clock time. Keep personal raid timings unchanged.
- Preserve all historical attempts, current HP, contributions and unclaimed rewards; respawn only after defeat and at the next window.
- Keep the 500-coin positive-damage payout, stat rules, and other features unchanged. Disabled by default; no live writes in this PR.

## Review focus
- A repeat of the last successful POST after a reset must still refer to the old receipt, not spend the new attempt.
- Two attacks on the same UTC date on opposite sides of a boundary must each count once.
- A missed spawn tick must catch up once; GET must never require a state-changing browser call.
- Two concurrent save loads must not duplicate a payout or return an integrity error.
- An old client, old binary, or aborted deployment must not silently restore the old date-only writer after cutover.

### 1. Pure shared clock
- [ ] In `account_lab/vigil_lab/test_world_event_clock.py` write tests for `window_at(instant, anchor)`: a date before anchor returns no active window; at anchor starts the first; one microsecond before and exactly at each reset resolve to the correct windows; their UTC hours advance by 4 and repeat after six resets. Offset-aware inputs for the same instant resolve identically; naive input is rejected.
- [ ] Run the tests and verify failure without the helper. Implement `window_at(instant: datetime, anchor: datetime) -> EventWindow | None` in `account_lab/vigil_lab/world_event_clock.py` with immutable `starts_at` / `ends_at` UTC values; no DB or game assumptions. Rerun tests and commit the isolated increment.

### 2. Additive persistence, compatibility and receipts
- [ ] In `account_lab/vigil_lab/test_world_boss.py` cover an old row and defeat/reward surviving schema preparation; two window starts on the same date; attempts immediately before and at the activation boundary; old-client request without window rejected after activation; replay from an explicitly identified old window after a new one begins, plus simultaneous requests for the same new opportunity.
- [ ] Write migration following the current latest migration in `account_lab/vigil_lab/migrations/`: nullable attempt window start, separate conditional uniqueness for legacy dates and scheduled windows, and fixed-key event state referencing the current spawn. Keep legacy date and history. Seed the event state from the existing Queen Ant spawn without changing HP. Add a disabled-by-default UTC anchor/config guard in existing pilot settings.
- [ ] In `world_boss.py`, use the current transactional event pointer and server window, and bind the POST to the exact requested spawn/window. Return prior matching receipt on retry; a stale unspent request refreshes rather than attacking in a different window. Preserve verification/CSRF/no-cache; do not trust browser clock or damage. Rerun legacy and new tests and migration drift check; commit.

### 3. Respawn and rewards
- [ ] Add PostgreSQL concurrency tests: a surviving boss remains the same after a tick; a defeated boss changes only on the next boundary; delayed/concurrent ticks create one replacement; previous contributors can claim 500 after rollover, zero-damage accounts cannot claim, simultaneous save loads pay once.
- [ ] Add a bounded, idempotent management command for approved VPS scheduling. Lock the event row first, then its spawn when checking/advancing; APIs use matching lock order. Derive respawn identity from the first scheduled boundary at/after defeat (strictly after for defeat exactly on a boundary); advance only once when eligible, without backfilling empty fights. Re-check unpaid credits inside the existing account lock before creating grants. Rerun PostgreSQL lane and commit.

### 4. Player-facing countdown and release checks
- [ ] Add one shared `minutesUntil(deadlineMs, nowMs)` for both raid views. Test 60,001 ms → 2 min, 60,000 ms → 1 min, 1 ms → 1 min, and elapsed → 0. No clock time or zone conversion. Replace `Resets at … local time` in `site/play/world-boss-view.mjs` with `Next attempt in N min`; use the personal raid’s existing cooldown deadline with the same formatter, without changing its duration or eligibility. Test that cooldown labels update and a World Boss status is refreshed at zero rather than enabling a client-side attempt. Reuse stale-tab, HP/reward, and mobile checks.
- [ ] Rehearse guarded migration first with clock disabled, verify current client and legacy path, then pin an anchor at the next legacy reset. Verify rollback disables POST rather than launching a legacy writer on rolling-window records. Update the changelog/checkpoint with exact results and run existing required workflows; request separate protected rollout approval. Do not merge or deploy under this plan approval alone.
