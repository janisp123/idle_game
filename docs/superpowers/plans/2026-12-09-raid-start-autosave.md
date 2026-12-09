# Personal raid autosave implementation plan

**Goal:** After starting a personal Raid Boss attempt, a signed-in player can close the browser without having to click Sync save.

**Architecture:** The game frame signals the existing account save controller directly after a validated raid-start commit. The controller queues an immediate revision-checked upload and keeps a temporary same-session recovery checkpoint until acknowledged. Resume uses existing deterministic settlement and Arena catch-up. Never replay a checkpoint over unrelated newer progress.

- [x] Add failing controller tests for immediate upload, a closed/reopened tab with outstanding write, and stale revision rejection.
- [x] Wire the raid-start notification, automatic upload, and guarded recovery.
- [x] Verify actual raid click and tab close using a disposable account.
- [ ] Verify GitHub checks on the final candidate.
- [ ] Record check results and distinguish candidate from deployed release.


**Baseline:** `22775035263d1b0da16fdafe83b5aceeec4ac75d`. Reuses the existing browser raid replay engine and revision-checked save endpoint. The recovery copy is only used in the original signed-in session and never replaces an unrelated newer save. No database or account access changes. An offline checkpoint is not a cross-device copy until upload succeeds.

**Local evidence:** `node --test tools/test_vigil_startup_sync.mjs tools/test_raid_resume.mjs tools/test_raid_board.mjs`: 13 passed. Disposable Django account suite: 23 passed, one skipped. `tools.vigil_account_ui_check.RaidAutosaveMobileCheck`: passed in mobile-sized headless Chromium; a rejected raid write did not touch the server, a fresh tab recovered and uploaded the same raid, and a later reopen settled it and caught up in the Arena. Checked against synthetic data only.
