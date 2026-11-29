# Current working checkpoint

## Current status

REPO-CLEANUP-002 is complete. The Owner accepted the independent audit on 2026-11-29 and the cleanup feature freeze ended. The [final audit](mechanics/REPO_CLEANUP_002_FINAL_AUDIT.md) preserves the nine phase records, recovery evidence and retained exceptions. Use the [active backlog](TD_LIST.md) and [approved decisions](DECISIONS.md) for current work. [Closeout record](CHANGELOG.md#2026-11-29--repo-cleanup-002-done)

The Owner selected [STAFF-001](TD_LIST.md#staff-001--real-two-handed-magical-staff) first after cleanup. Follow [PR #256](https://github.com/janisp123/idle_game/pull/256) for the implementation and the exact merge and Pages record.

## Verified game and checks

- [Pages run 46230701852](https://github.com/janisp123/idle_game/actions/runs/46230701852) published PR #254 at `c3a67d3e`. Live landing HTML, theme CSS and play HTML matched the merged source. Chromium verified the matching About and Archives backgrounds, card spacing and Play Now at four viewport widths. [Live verification](https://github.com/janisp123/idle_game/pull/254#issuecomment-7251538659) · [The Long Vigil](https://janisp123.github.io/idle_game/play/)
- [Current mechanics and test map](mechanics/README.md) leads to executable sources. [S00 baseline measurements](mechanics/STABILIZATION_BASELINE_RESULTS.md) and the [stabilization audit](mechanics/STABILIZATION_AUDIT_20261128.md) record the test evidence and open diagnostics. Numerical calibration stays in the active backlog.

The Forge status panel spacing follow-up is tracked in [PR #257](https://github.com/janisp123/idle_game/pull/257), which records the layout and publication checks.

## Account persistence lab

[Draft PR #259](https://github.com/janisp123/idle_game/pull/259) ACCOUNT-PERSISTENCE-001: candidate backend and synthetic PostgreSQL CI; no actual account infrastructure, no client changes or real user data. Verify lab and reconcile documentation with #258 after its integration; do not merge overlapping or security-sensitive candidates automatically. See backend/README.md for blockers.

## Historical handoffs

The [exact previous checkpoint](https://github.com/janisp123/idle_game/blob/8053f7890154e5fcf728f3a242b14355e9fb1132/docs/WORK_CHECKPOINT.md) preserves the chronological record, branch references, negative results and evidence links. Use the [changelog](CHANGELOG.md) for release receipts.

**Browser recovery lab (cw, 2026-11-29).** Based on draft #259 at b42561b. The disposable game-to-account Chromium test and encrypted restore into a separate empty PostgreSQL cluster passed locally. See backend/README.md for the repeatable drill. Next reconcile the parent with main and independently verify the same recovery on a separate staging host before real accounts.
