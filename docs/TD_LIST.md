# Active project tasks

## Current index — 2026-12-20

**GIT-GOVERNANCE-001 — [draft PR #343](https://github.com/janisp123/idle_game/pull/343) (2026-12-20).** Documentation only. See the [checkpoint](WORK_CHECKPOINT.md) for review status and next action. No product work is selected. A wake, blocker or planning entry never authorizes a new task.

This is the canonical Idle Game to-do list on GitHub `main`. See the [production game](https://idlegame.paegle.dev/) and [checkpoint](WORK_CHECKPOINT.md). [GitHub Pages](https://janisp123.github.io/idle_game/) is a separate static alpha, not the public account service. PRs hold evidence and implementation details; they are not competing backlogs.

### Pending or in review — planning order only

- **FIGHTER-UNLOCKS-001:** [PR #291](https://github.com/janisp123/idle_game/pull/291) implements stance at fighter level 5 and main class at fighter level 10. Specialization stays at 30; Fighting still unlocks roster slots, not these choices. Verify the public VPS separately from the static alpha. **Requested by:** Owner. **Implemented by:** Dot in #291.

1. **VIGIL-PRESENCE-001 — IN_REVIEW.** [PR #271](https://github.com/janisp123/idle_game/pull/271) is open and not live. Show one aggregate online count under Account, deduplicated across devices; do not show names or emails. **Next:** resolve the guest-to-account save handoff found during browser testing and verify before release. **Added by:** Owner. **Implemented by:** Candidate only.
2. **VIGIL-PVP-001 / VIGIL-LEADERBOARD-001 — IN_REVIEW / TODO.** [PR #272](https://github.com/janisp123/idle_game/pull/272) has a disposable real-player PvP candidate; no bots or forced pairing if nobody is waiting. PvP and separate PvP-wins and highest-character-level leaderboards are not verified live. **Next:** review live rollout dependencies and verify rankings use public player names, never emails. **Added by:** Owner. **Implemented by:** Candidate only; no verified live rollout.
3. **VIGIL-CLAN-INACTIVITY-001 — TODO, not enabled.** The clan setting exists; automated seven-day inactivity cleanup has not been enabled on the VPS. The current clan directory, member lists, and applications do not depend on it. Do not treat the setting as an active cleanup job. **Added by:** Owner. **Implemented by:** Timer not deployed.

- **VIGIL-ARENA-PLAYBACK-001 — HOLD, draft only.** [PR #342](https://github.com/janisp123/idle_game/pull/342) is the rebased visual-playback candidate, not the simultaneous-move prototype. #334 is closed, unmerged and superseded by #342; retain its branch and historical evidence. Verify exact #342 head, required checks and owner scope if explicitly selected. No gameplay or release work authorized by this index.

### Separate maintenance

- **PAGES-PIN-001 — IN_REVIEW.** [PR #265](https://github.com/janisp123/idle_game/pull/265) fixes the static GitHub Pages alpha publisher without weakening its pinned-action rule. This is separate from VPS deployment. Reconcile the older draft against current main before any merge.

### Deferred by decision

- **VIGIL-ROSTER-PACING-002:** [Saved XP-curve proposal](https://github.com/janisp123/idle_game/pull/275#issuecomment-7464311153). Keep faster alpha progression for now. No artificial timers or arena-win gates. Do not run further calibration or make game changes until reopened.
- **Large-file VPS inbox:** optional. Keep GitHub as release source of truth; defer the separate Drive-to-VPS inbox until a transfer needs it. This is separate from encrypted off-server backup and migration verification.
- **Level-up notifications:** not requested for implementation; leave off.

### Merged; standalone release evidence not rechecked here

- **FIGHTER-RACE-XP-001 — MERGED.** [PR #293](https://github.com/janisp123/idle_game/pull/293) merged at `f15f91523dbb383ce8b7d0877b201c7f3674e6c6`. Preserve existing level/XP on the active race, keep class mastery and gear, and use independent progression when switching races. Fighting unlocks roster slots. Do not select the old implementation again. **Requested by:** Owner. **Implemented by:** Dot in #293.
- **VIGIL-PUBLIC-NAME-001 — MERGED.** [PR #281](https://github.com/janisp123/idle_game/pull/281) merged at `64dbc1987576bc0c7f59d259e978e08822d6c77b`. One case-insensitive unique public name per account, with a basic profanity check; reuse the claim for clan activity. The candidate passed disposable checks. No new production database or feature-verification check was performed for this documentation reconciliation. Do not select the old draft or repeat migration setup from its historical instructions. **Added by:** Owner. **Implemented by:** Dot in #281.

### Verified shipped

- **VIGIL-STARTUP-LOADING-001 — DONE (2026-12-11).** [PR #339](https://github.com/janisp123/idle_game/pull/339) · [signed release run](https://github.com/janisp123/server-infrastructure/actions/runs/48768681759). Signed-in loading and Retry, online combat waits for readiness, offline settlement unchanged. Synthetic browser checks and exact public app/assets verified; no live performance benchmark. **Requested by:** Owner. **Implemented by:** Dot.

- Public guest play and optional accounts ([#263](https://github.com/janisp123/idle_game/pull/263), [#264](https://github.com/janisp123/idle_game/pull/264)); verification email and sign-in confirmed by the owner. The earlier pilot save was verified PC-to-phone. Password recovery passed in a controlled test; do not label it a fresh public-account live recovery test.
- Account controls and branded sharing ([#266](https://github.com/janisp123/idle_game/pull/266)–[#268](https://github.com/janisp123/idle_game/pull/268)); [immediate sync](https://github.com/janisp123/idle_game/pull/277), [panel order](https://github.com/janisp123/idle_game/pull/278), and [24-hour login reminder dismissal](https://github.com/janisp123/idle_game/pull/279).
- **VIGIL-CASUAL-PACING-001:** [#275](https://github.com/janisp123/idle_game/pull/275) merged and shipped. This is the current alpha rebalance, not the deferred follow-up curve.
- **Real clans:** [#276](https://github.com/janisp123/idle_game/pull/276) live; the obsolete local default clan was retired in [#280](https://github.com/janisp123/idle_game/pull/280), which also restored Blue and kept the theme toggle.
- [Gear and class color tiers](https://github.com/janisp123/idle_game/pull/283) and [Discord icon-only click area](https://github.com/janisp123/idle_game/pull/284) are live.

Historical and unselected task records remain preserved at the immutable prior revision.


## Prior complete task inventory

[Immutable pre-repair TD](https://github.com/janisp123/idle_game/blob/6ae8425c109488329ceb7aee35762b522b0e1117/docs/TD_LIST.md) preserves all older tasks, plans, prior acceptance and decisions. No pending task is marked complete by compaction. Read only the explicitly selected task and reconcile against current evidence.
