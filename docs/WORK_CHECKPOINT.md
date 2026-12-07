# Current working checkpoint

- **2026-12-07, FIGHTER-RACE-XP-001 (STARTED):** Owner approved independent race XP per fighter slot and keeping each existing slot’s recorded character level/XP on its current race. Existing class mastery, gear and saves are retained. Current task is offline implementation and focused verification, not merge or deployment. Branch `fix/independent-race-progression`, base `ba55e16`.

- **2026-12-07, FIGHTER-UNLOCKS-001:** [PR #291](https://github.com/janisp123/idle_game/pull/291) records the gameplay-only owner request and checks. Stance at individual level 5, main class at 10, specialization still 30. Frozen old battles retain their original rules, and the previous build still reads post-change saves. Check the PR and separate VPS release receipt before claiming live status.

Observed 2026-12-05 at repository `idle_game`, before this docs update. Fetch `main` and the matching PR/receipt before making changes.

- **Production:** [The Long Vigil](https://idlegame.paegle.dev/), with guest play and verified accounts. [GitHub Pages](https://janisp123.github.io/idle_game/) is a separate static alpha, not proof of the account/VPS release.
- **Latest independently verified release (2026-12-05):** [PR #268](https://github.com/janisp123/idle_game/pull/268), game assets `30f2a2ac39c3892b83e782aa83d44b95bbcba991`, app build `70fff09cbf8d190d883a314dda448a1f006cd38c`. Recheck HTTPS `/health/`, `/health/build/` and `/lab-game/vigil-release-id.mjs` for future releases. A newer `main` commit can be docs-only or not yet deployed.
- **Release class:** Gameplay-only assets and compatible app updates use their respective checked paths. Do not treat either as authorization for schema, access, account settings, or a new rollout. Existing account/save requirements stay in the local TD and decisions.

[Current tasks](TD_LIST.md) · [Public-safe launch checklist](https://github.com/janisp123/ai-project-template-public/blob/main/docs/NEW_PROJECT_SETUP.md#choose-and-record-the-release-target) · [Previous checkpoint, historical](https://github.com/janisp123/idle_game/blob/30f2a2ac39c3892b83e782aa83d44b95bbcba991/docs/WORK_CHECKPOINT.md)
