# Active project tasks

## Current disposition — 2027-01-01

**The Long Vigil is a retired, guest-only archive.** Main [134432dc](https://github.com/janisp123/idle_game/commit/134432dc90a3d8ea4b86bcb85ca106fb77bf0628), merged [#402](https://github.com/janisp123/idle_game/pull/402). [Playable guest archive](https://janisp123.github.io/idle_game/play/) verified at 390 px: no sign-in, three fighting XP earned and retained on reload. Prior VPS/account/PvP/clans/farm releases, nine-party design, staged performance sources, pending deployment language and rollback references below are historical and superseded by owner's archive decision. Do not restore or re-enable them. Preserve original code/history and retained saves.
- Zero open PR; sole issue [#398](https://github.com/janisp123/idle_game/issues/398) is historical new-game backup request. Current new game is separate Idle Age; do not infer daily dated copies/old shared account recovery from archive. Keep requirement history and actual independent Idle Age restore proof separate. Do not close this issue automatically.
- No active work selected, no archive product/production changes. Only this record updated; original task details remain below.

## Prior record — historical (preserved verbatim)

**PARTY-DESIGN-001 · Discussion only** · Added by cw · Requested by Owner. [Nine-character party design notebook](NINE_CHARACTER_PARTY.md). Preserve all accounts and saves. No implementation or rollout approved.

## Current index — 2026-12-28

This is the canonical Idle Game to-do list on GitHub `main`. See the [production game](https://idlegame.paegle.dev/) and [checkpoint](WORK_CHECKPOINT.md). [GitHub Pages](https://janisp123.github.io/idle_game/) is a separate static alpha, not the public account service. PRs hold evidence and implementation details; they are not competing backlogs.

### Current release and remaining decisions

- [Farming and personal reset](https://github.com/janisp123/idle_game/pull/384) shipped through #385 and #386. [Phone controls](https://github.com/janisp123/idle_game/pull/387) shipped separately. Keep the compatible save reader. Never reset an existing player for verification.
- Ranked play supersedes the [disposable challenge lab](https://github.com/janisp123/idle_game/pull/328). The current arena rules already include blocking forest tiles and full marsh movement penalties. Gatehouse uses a 6 × 4 layout with retreat disabled. Do not mix the older two-column proposal into existing saved battles.
- [Character Level ranking](https://github.com/janisp123/idle_game/pull/289) remains distinct from Fighting and PvP. [Analytics](https://github.com/janisp123/idle_game/pull/286) is a deferred proposal. No telemetry or data collection is approved here.
- The [28-hour world event design](https://github.com/janisp123/idle_game/pull/331) and [movement study](https://github.com/janisp123/idle_game/pull/332) are historical references. The study predates the new farming board. Neither establishes current behavior or authorizes a clock change.
- [Session refresh text](https://github.com/janisp123/idle_game/pull/287) and [browser policy](https://github.com/janisp123/idle_game/pull/336) need separate account compatibility checks. Keep deployment and security gates in place.

### Delivery history and holds

- **Clan inactivity** — [#382](https://github.com/janisp123/idle_game/pull/382) merged. Retain the successful preview requirement and clan leader opt-in. Confirm hourly operation without triggering a removal.
- **Online count** — [#381](https://github.com/janisp123/idle_game/pull/381) merged. The public guest page includes the online counter. The earlier staging note predates subsequent releases.
- **VIGIL-BUFF-ICONS-001 · LIVE.** [#380](https://github.com/janisp123/idle_game/pull/380) [signed release](https://github.com/janisp123/server-infrastructure/actions/runs/51303028373/job/158483096592) verified app `263d1368` and assets `995fbedf`. Both Arena teams share the icon key.
- **VIGIL-SUPPORT-001 · LIVE.** [#379](https://github.com/janisp123/idle_game/pull/379) [signed release](https://github.com/janisp123/server-infrastructure/actions/runs/51259025674/job/158336952436) verified the [five support effects](mechanics/SUPPORTS.md). Retain the #378 pair for rollback. The reference sample had 149 capped draws in 10,368 revised fights. Monitor caps on future combat changes.
- **VIGIL-SMITH-002 · LIVE** — [signed #378 deployment](https://github.com/janisp123/server-infrastructure/actions/runs/51255699873/job/158325902660) verified both builds. New [equipment costs](mechanics/RECRUIT_PRICES.md) include 80 coins from D Masterwork to C Poor and 13,500 for the final upgrade. Existing items and receipts are unchanged.
- **VIGIL-CLAN-WARS-001 · Owner · LIVE** — Leaders and officers can challenge other clans. One member against one member, no healing between duels, last clan standing wins. [Separate clan standings, HP carry and replay checks](mechanics/CLAN_WARS.md) verified with [#375](https://github.com/janisp123/idle_game/pull/375) at e47786b2.
- **VIGIL-RANKED-001 / VIGIL-CLASS-PATHS-001 / VIGIL-SPECIALTIES-001 · LIVE** — [#372](https://github.com/janisp123/idle_game/pull/372) verified at eda6b2a1.

- **VIGIL-PLAYABLE-2500 · HOLD.** [#376](https://github.com/janisp123/idle_game/pull/376) remains a draft. The three recorded starts took 5,318 / 6,314 / 5,304 ms. The current owner direction supersedes the five-second target. Leave times under 10 seconds alone. Aim for under 10 when possible, with a 20-second maximum.

- **VIGIL-PERSONAL-RAID-CLOCK · Merged.** [#366](https://github.com/janisp123/idle_game/pull/366) at b3a2ded2 uses paced timing for new attempts. Keep old saved clocks intact.

- **VIGIL-DEFEAT-VISUAL-001 — LIVE.** [#361 signed release](https://github.com/janisp123/server-infrastructure/actions/runs/50789147585/job/156735023631) verified five-second labelled bodies and blood in Arena, personal raids and World Boss. Combat is unchanged.

- **VIGIL-WORLD-END-001 — LIVE, no follow-up.** [#360 signed release](https://github.com/janisp123/server-infrastructure/actions/runs/50784495382/job/156719351122) removed the World Boss round limit for new fights. Keep the [verified #359 rollback floor](WORK_CHECKPOINT.md).

- **VIGIL-RAID-MOTION-750 · Merged.** [#357](https://github.com/janisp123/idle_game/pull/357) at bd91dd38 separates movement from damage and healing.

- **VIGIL-UPDATES-001 · Merged.** [#356](https://github.com/janisp123/idle_game/pull/356) at 790d4861. Continue to show the ten latest applicable notes.

- **FIGHTER-UNLOCKS-001 · Merged.** [#291](https://github.com/janisp123/idle_game/pull/291) at 4558d1b1. Specialization remains at 30.


- **VIGIL-PVP-001 / VIGIL-LEADERBOARD-001 · LIVE.** [#272](https://github.com/janisp123/idle_game/pull/272) added clan XP and Barracks. [#372](https://github.com/janisp123/idle_game/pull/372) replaced the old live queue with offline ranked challenges.

- **Arena readability — held.** [#342](https://github.com/janisp123/idle_game/pull/342) includes the narrower #329 legend change. Reconcile with the current farming board before any integration. The legend change is not live.

### Recently delivered

- **VIGIL-BASE-CLASS-KITS:** [#364 verified live](https://github.com/janisp123/server-infrastructure/actions/runs/50800458039/job/156773302184), with unchanged saved encounters and no added debuffs.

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

- **VIGIL-STARTUP-LANTERN-001 — DONE (2026-12-21).** [#355](https://github.com/janisp123/idle_game/pull/355) shipped the signed-in offline-progress lantern. Release run `50749852143` reported `live_verified`. Requested by Owner, added by codex.

- **VIGIL-STARTUP-LOADING-001 — DONE (2026-12-11).** [PR #339](https://github.com/janisp123/idle_game/pull/339) · [signed release run](https://github.com/janisp123/server-infrastructure/actions/runs/48768681759). Signed-in loading and Retry, online combat waits for readiness, offline settlement unchanged. Synthetic browser checks and exact public app/assets verified; no live performance benchmark. **Requested by:** Owner. **Implemented by:** Dot.

- Public guest play and optional accounts ([#263](https://github.com/janisp123/idle_game/pull/263), [#264](https://github.com/janisp123/idle_game/pull/264)); verification email and sign-in confirmed by the owner. The earlier pilot save was verified PC-to-phone. Password recovery passed in a controlled test; do not label it a fresh public-account live recovery test.
- Account controls and branded sharing ([#266](https://github.com/janisp123/idle_game/pull/266)–[#268](https://github.com/janisp123/idle_game/pull/268)); [immediate sync](https://github.com/janisp123/idle_game/pull/277), [panel order](https://github.com/janisp123/idle_game/pull/278), and [24-hour login reminder dismissal](https://github.com/janisp123/idle_game/pull/279).
- **VIGIL-CASUAL-PACING-001:** [#275](https://github.com/janisp123/idle_game/pull/275) merged and shipped. This is the current alpha rebalance, not the deferred follow-up curve.
- **Real clans:** [#276](https://github.com/janisp123/idle_game/pull/276) live; the obsolete local default clan was retired in [#280](https://github.com/janisp123/idle_game/pull/280), which also restored Blue and kept the theme toggle.
- [Gear and class color tiers](https://github.com/janisp123/idle_game/pull/283) and [Discord icon-only click area](https://github.com/janisp123/idle_game/pull/284) are live.

Historical records below preserve prior decisions, not current work or release authority. If they conflict with the current index, use the index and verify the referenced PR.

## Existing backlog and historical context

Current work is identified by the task ID and changelog entry on its remote branch or draft PR. Use the checkpoint for verified releases.

**Canonical location:** `docs/TD_LIST.md` on remote `main`.

Only explicitly owner-approved tasks are included below. Discussion and brainstorm notes alone never authorize implementation.

For each task, use a stable ID, clear goal, acceptance criteria, status (TODO/PARTIAL/BLOCKED/IN_REVIEW/DONE), dependencies, **Added by: chat/cw/codex/Owner**, and **Implemented by: Not yet** until verified. Preserve task attribution when another agent edits it. Completed work belongs in `docs/CHANGELOG.md`, not indefinitely here.

## ACCOUNT-ENTRY-001 — Landing and persistent-account preparation (historical)

- **Goal / acceptance:** Reuse existing The Long Vigil landing page; Play leads to account entry, clear local-alpha option until real authentication is available. Mobile and desktop navigation, no credential collection in preview, preserve gameplay and existing saves.
- **Status:** PARTIAL / MERGED — [PR #258](https://github.com/janisp123/idle_game/pull/258); static page integrated. This entry describes #258, not current production; see the current index.
- **Follow-up at #258 (historical):** Isolated app backend and database, authenticated account creation/login/logout and recovery, versioned saves with ownership checks, conflict-safe autosave, cross-device retrieval, tested encrypted backups/restore, and private alpha testing before real user enrollment. Client-side gameplay may remain for initial private alpha; do not trust client saves for competitive/shared systems. No continuous simulation required. Existing offline rules unchanged.
- **Added by:** chat.
- **Requested by:** Owner.
- **Implemented by:** Not yet verified.

## ACCOUNT-PERSISTENCE-001 — Accounts and cross-device save lab (historical)

- **Goal / acceptance:** One synthetic The Long Vigil account can sign up, verify, log in, play, sync and log out, then resume the same save in a separate phone-sized browser. A second account sees only its own save. Preserve existing Pages saves and game behavior.
- **Status:** The disposable lab was followed by the shipped baseline in [#263](https://github.com/janisp123/idle_game/pull/263) and public guest/account flow in [#264](https://github.com/janisp123/idle_game/pull/264). See the current index for what was verified in each environment.
- **Added by:** chat.
- **Requested by:** Owner.
- **Implemented by:** Not yet verified.

## RELEASE-NOTIFY-001 — Published game completion notice

- **Goal / acceptance:** Exactly one event-driven GitHub owner mention per merged playable revision after successful Pages deployment. Include exact SHA, cache-busting play link and deployment run. No intermediate CI spam, direct push or ambiguous PR notices; deduplicate reruns. No external mail secrets or global notification changes. GitHub email/push delivery depends on owner mention settings and must be verified.
- **Status:** PARTIAL — #238 merged e4489db, 28/28 final jobs; Pages run 46161259289 success, bot notice 7241733269 confirmed. Owner receipt/email not yet confirmed.
- **Added by:** chat.
- **Requested by:** Owner.
- **Implemented by:** Not yet.

## RELEASE-GATE-001 — Required complete test gate for native auto-merge

- **Goal / acceptance:** One always-present, fail-closed required release check on each internal PR. Preserve existing tests and Pages publishing, require all existing functional and audit workflows for non-research PRs; narrow existing research-only allowlist may run protocol only. Missing, failed, cancelled or unexpected skipped checks block the gate. No write tokens or automatic merge action inside CI; never arm external, stale, overlapping or security-sensitive PRs. Owner must add the new required check and strict up-to-date policy in the existing ruleset before native auto-merge may be used. Test both full and research-only paths.
- **Status:** PARTIAL — #236 merged b08ec6d after two complete 28/28 runs; Pages push 46156612904 passed. Owner activated protocol + release-gate, strict freshness and no bypass, verified via API. Negative PR #239 passed: intentional failing gate, standalone protocol success, actual GitHub merge rejected HTTP 405, main unchanged; closed unmerged. Positive native auto-merge #240 succeeded at 32f0864 with both full 28/28 gates and standalone protocol; Pages 46162460865 and bot notice verified. Research-only integration still pending.
- **Added by:** chat.
- **Requested by:** Owner.
- **Implemented by:** Not yet.

## STABILIZATION-001 — Whole-game correctness, performance and repository audit

- **Goal / acceptance:** Audit all public systems against current approved behavior, measure runtime and repo bloat, isolate obsolete code safely, fix verified defects in small tested PRs; no new feature scope or history rewrite. [Initial audit and test matrix](mechanics/STABILIZATION_AUDIT_20261128.md). [Sequential execution and non-overlap protocol](mechanics/STABILIZATION_EXECUTION_PLAN.md).
- **Status:** PARTIAL — S00 merged #233 (41f3af7); 14/14 structural saves and four browser scenarios passed. S01 atomic clock fix merged and deployed; remaining fallback/hidden-page audit tracked. [baseline evidence](mechanics/STABILIZATION_BASELINE_RESULTS.md).
- **Added by:** chat.
- **Requested by:** Owner.
- **Implemented by:** Not yet.

## MAIN-CLASS-SKILLS-001 — One basic automatic skill per main class

- **Goal / acceptance:** Exactly one skill at individual level 20–29; no skill before 20; full specialist kit replaces it at 30; both sides use shared combat rules. No endgame retune.
- **Status:** PARTIAL — merged #231 (9624c14), all seven workflows and 223 tests passed; Pages verified; all-skill runtime coverage pending.
- **Added by:** chat.
- **Requested by:** Owner.
- **Implemented by:** Not yet.

## STAGED-RECRUITMENT-001 — Race, class and specialization stages

- **Goal / acceptance:** Race only before individual level 10; main class at 10; specialization at 30. Grey locked controls, symmetric arena/tower stages, no new save wipe, preserve frozen legacy sessions, max-only 7v7 calibration unchanged.
- **Status:** PARTIAL — merged #231 (9624c14), all seven workflows and 223 tests passed; Pages verified; natural progression calibration pending.
- **Added by:** chat.
- **Requested by:** Owner.
- **Implemented by:** Not yet.


## RECRUITMENT-001 — Gradual character and specialization unlocks

- **Goal / acceptance:** Seven visible slots at Fighting 1/5/10/15/20/25/30; individual character level 10 unlocks main class, 30 unlocks specialization (STAGED-RECRUITMENT-001). Locked slots neither fight, train nor buy gear; matched enemy count and novice restriction. Max-only 7v7 balance unchanged. Reset all pre-recruitment player saves at the new public save epoch; preserve frozen sessions within the new epoch.
- **Status:** PARTIAL — PR #229 merged 09a38a4; all seven workflows passed, deployed initial 1v1 and visible locked slots verified on 2026-11-28. Full balance calibration pending. Specialization presentation follow-up #230.
- **Added by:** chat.
- **Requested by:** Owner.
- **Implemented by:** Not yet.

## TOWER-001 — Endless Tower and raid qualification

- **Goal / acceptance:** Permanent sequential floor clears unlock existing raids at 10/20/30/40/50. Endless higher floors, existing rewards/blessings, first-clear coins only, frozen deterministic attempts and offline settlement. Preserve earned legacy raid access.
- **Status:** PARTIAL — #228 merged ee6fb5a; current live tower runtime, S05 integrated correctness and calibration pending.
- **Added by:** chat.
- **Requested by:** Owner.
- **Implemented by:** Not yet.


## ARENA-PREFERENCES-001 — Preferred environments

- **Goal / acceptance:** Exactly three starred zones; +10 percentage points per favorite, 24h lock, equal averaging for future PvP, deterministic frozen arena selection and local save/UI.
- **Status:** PARTIAL — #219 merged b4624c1; current #240 browser tests eight visible zones and saving three. Stale #222 closed unmerged; S09 stale-cache and S03 distribution/frozen behavior audit remain; future server anti-cheat separate.
- **Added by:** chat.
- **Requested by:** Owner.
- **Implemented by:** Not yet.
- **Dependencies:** EIGHT-ARENAS-001.

## ARENA-ELIMINATION-001 — Fight until elimination

- **Goal / acceptance:** Keep 10-second arena cadence, resolve to elimination rather than remaining HP score, bounded safety draw, preserve historical frozen encounters and raid timing, compare max-only compositions across eight environments.
- **Status:** PARTIAL — V10 elimination merged in #218 (3a3b8bf). S03 correctness, S07 performance and max-only balance remain; #221 diagnostic archived for current-baseline port.
- **Added by:** chat.
- **Requested by:** Owner.
- **Implemented by:** Not yet.
- **Dependencies:** CLASS-MASTERY-002; EIGHT-ARENAS-001.

## CLASS-MASTERY-002 — Meaningful class skill progression

- **Goal / acceptance:** Level 1 ability effectiveness 50%, level 50 100%; mastery increases class effect reliability and scaled debuff magnitude without longer hard control, preserve max combat and frozen saves.
- **Status:** PARTIAL — v9 merged #216 (5487e23), 202 tests, seven workflows, 240 exact max parity checks. [Pages run 46025265894](https://github.com/janisp123/idle_game/actions/runs/46025265894) succeeded. Current-baseline balance remains open.
- **Added by:** chat.
- **Requested by:** Owner.
- **Implemented by:** Not yet.
- **Dependencies:** CLASS-KITS-001, INTERLUDE-CONTROL-001, EIGHT-ARENAS-001.

## EIGHT-ARENAS-001 — Eight tactical environments

- **Goal / acceptance:** Add three meaningful geometry/terrain differences, preserve prior saves and raids, expose all eight through arena selection and analytics, test specialized max-only compositions.
- **Status:** PARTIAL — v8 merged #214 (3d404f1), 200 tests, all seven workflows, 5760 simulations. [Pages run 46021258223](https://github.com/janisp123/idle_game/actions/runs/46021258223) succeeded. Broader balance remains open.
- **Added by:** chat.
- **Requested by:** Owner.
- **Implemented by:** Not yet.
- **Dependencies:** INTERLUDE-CONTROL-001, RANGE-GEOMETRY-001; [plan](mechanics/EIGHT_ARENAS_20261127.md).

## INTERLUDE-CONTROL-001 — Class control and utility

- **Goal / acceptance:** Distinct bounded control and debuffs, revised class identity kits, max-only paired arena tests, frozen-rule compatibility.
- **Status:** PARTIAL — v7 merged #213 (f621853), 197 tests and seven workflows; [Pages run 46019483493](https://github.com/janisp123/idle_game/actions/runs/46019483493) succeeded. Numerical balance remains open.
- **Added by:** chat.
- **Requested by:** Owner.
- **Implemented by:** Not yet.
- **Dependencies:** CLASS-KITS-001, RANGE-GEOMETRY-001; [research #212](https://github.com/janisp123/idle_game/pull/212).

## RANGE-GEOMETRY-001 — Ranged engagement geometry

- **Goal / acceptance:** Give ranged compositions real distance-based advantages in open terrain while retaining melee strengths in close quarters, tank aggro and healer priority. No damage inflation or scripted winners.
- **Status:** PARTIAL — v6 merged #211 (938ffc8), 194 tests, seven workflows. [Pages run 46018020656](https://github.com/janisp123/idle_game/actions/runs/46018020656) succeeded. Broader balance remains open.
- **Added by:** chat.
- **Requested by:** Owner.
- **Implemented by:** Not yet.
- **Dependencies:** [Geometry investigation](mechanics/RANGE_GEOMETRY_20261127.md), TANK-AGGRO-001.

## TANK-AGGRO-001 — Tank aggro and healer priority

- **Goal / acceptance:** Living tanks are the primary enemy target; healers prioritize injured tanks in all new group encounters, including raids. Preserve actual movement, range, cooldowns and prior frozen outcomes. Both sides use the same rules.
- **Status:** PARTIAL — v5 merged #209 (87d949f), 191 tests, all seven workflows passed. [Pages run 46011447146](https://github.com/janisp123/idle_game/actions/runs/46011447146) succeeded. Balance remains open.
- **Added by:** chat.
- **Requested by:** Owner.
- **Implemented by:** Not yet.
- **Dependencies:** RAID-001; individual stats v4.

## RAID-001 — Raid bosses and blessings

- **Goal / acceptance:** Five raids (10/20/30/40/50), unique boss and six minions, tactical resistances, about five minutes for appropriate good team, coins and nonstacking 24-hour +10% Fighting XP, up to +10% damage/defence. Manual start, automatic fight/resume, persisted one-time rewards, mobile raid view.
- **Status:** PARTIAL — raid foundation merged in #207 (3836a47), with tower qualification integrated in #228. S05 duration, calibration and integrated correctness remain open.
- **Added by:** chat.
- **Requested by:** Owner.
- **Implemented by:** Not yet.
- **Dependencies:** [Raid implementation plan](mechanics/RAIDS_PLAN.md), individual stats v4.

## INDIVIDUAL-STATS-001 — Six individual character attributes

- **Goal / acceptance:** Individual active fighters train STR, DEX, CON, INT, WIT, MEN; each specialization has unique starting stats and growth weights, no mana or regeneration. No shared account combat stats. Keep tuning modular, no unnecessary abstractions, historical frozen settlement preserved. Specific coefficients provisional.
- **Status:** PARTIAL — public v4 individual stats and UI merged #206 (181 tests, seven workflows); max-only balance pending.
- **Added by:** chat.
- **Requested by:** Owner.
- **Implemented by:** Not yet.
- **Dependencies:** [Research](mechanics/CHARACTER_ATTRIBUTE_RESEARCH_20261127.md); [implementation plan](mechanics/INDIVIDUAL_STATS_PLAN.md).

## CLASS-KITS-001 — Automatic class kits

- **Goal / acceptance:** CLASS-KITS-001 — owner approved direction: one passive and two automatic abilities per specialization, no mana or manual skills. [Implementation plan](mechanics/CLASS_KITS_IMPLEMENTATION_PLAN.md) defines all 31 proposed kits, shared scheduler/effects, explicit versioned save compatibility, pilot 10-class family, max-only validation and UI/release gates. All 31 kits implemented and merged in #200; numerical balance and class information follow-up remain open.
- **Status:** PARTIAL — 31/31 kits merged in #200 (f18389e), all seven checks and 175 tests passed. Class info UI merged in #202; full max-only balance postponed for individual-stat redesign. ALPHA-MERGE-001 permits incremental alpha merges.
- **UI follow-up:** CLASS-GUIDE-002 / FANTASY-THEME-001 merged #202, all seven workflows and 175 tests passed; live deployment not verified.
- **Added by:** chat.
- **Requested by:** Owner.
- **Implemented by:** Not yet.
- **Dependencies:** CLASS-TERRAIN-001 / GROUP-COUNTERS-001 merged PR #200; [plan](mechanics/CLASS_KITS_IMPLEMENTATION_PLAN.md).

## BATTLE-GROUP-001 — Endgame class and composition balance

- **Goal / acceptance:** Seven-character runtime, 31 classes, 10-second fights, button-only manager, independent class gear/XP, adaptive rank and analytics deployed in #198 (9fc6579, Pages 45976758295). Remaining work is maximum-stat, S Masterwork-only tuning, especially ranged stacking (115/120 wins in 5040-bout screen) and counterplay; meaningful terrain differences, class roles and equipment economy. No new mechanics until owner approves. Raw diagnostic PR #198 comment 7215109236; [plan](mechanics/BATTLE_GROUP_IMPLEMENTATION_PLAN.md).
- **Status:** PARTIAL — playable alpha merged in #198; tactical class counters and kits merged in #200. S03 and S10 own correctness and current max-only calibration. Historical 5040-bout results remain in #198 comment 7215109236. Preserve versioned frozen settlement and the current reward, progression and terrain scope.
- **Added by:** chat.
- **Requested by:** Owner.
- **Implemented by:** chat (runtime PR #198; balance not complete).

## CLAN-BUILDINGS-001 — Five buildings and weekly local clan raids

- **Goal / acceptance:** Plan #224 approved; all buildings start zero, weekly raids, 480-day minimum construction, actual bonuses and automatic donations.
- **Status:** PARTIAL — #223 merged a038846; five-building local runtime and revised plan present; S06 verification and 50-tier calibration pending. Old plan #224 closed unmerged.
- **Added by:** chat.
- **Requested by:** Owner.
- **Implemented by:** Not yet.

## ALPHA-CLAN-001 — Local Ashen Covenant prototype

- **Goal / acceptance:** Automatic login membership, local treasury, automatic every-tenth positive arena reward contribution; five buildings supersede Academy under CLAN-BUILDINGS-001. No retroactive reward or shared authority; save and mobile tests.
- **Status:** PARTIAL — #223 merged a038846; five-building plan supersedes Academy; current browser tests local membership, registration, five buildings and donation display. S06 correctness pending.
- **Added by:** chat.
- **Requested by:** Owner.
- **Implemented by:** Not yet.

## CLAN-001 — Future coin-only clan development

- **Goal / acceptance:** Future shared clans use coin donations and coin-only improvements; no resource warehouse or material prerequisites. Existing membership/leadership/security research retained; obsolete material-economy sections superseded. Update design before implementation; no live shared clans without approved accounts/server architecture.
- **Status:** BLOCKED — server/account architecture and revised coin-only plan; shared clan runtime blocked; local alpha prototype separately approved in ALPHA-CLAN-001.
- **Added by:** chat.
- **Requested by:** Owner.
- **Implemented by:** Not yet.

## STAFF-001 — Real two-handed magical staff

- **Goal / acceptance:** Owner-approved candidate #226; rebuild against current equipment/class/raid model after stabilization. No loss of earned gear; preserve class identity and tested frozen sessions. Do not merge stale candidate.
- **Status:** IN_REVIEW — Owner selected this first after the cleanup. [PR #256](https://github.com/janisp123/idle_game/pull/256) tracks the current-main rebuild and its release evidence.
- **Added by:** chat.
- **Requested by:** Owner.
- **Implemented by:** Codex in PR #256.

## TACTIC-INFO-001 — Read-only stance information

- **Goal / acceptance:** Reassess #215 with the individual level-5 stance lock; independent accessible info, current mastery and actual effects, no mutation.
- **Status:** [PR #292](https://github.com/janisp123/idle_game/pull/292) restores the archived guide as one comparison dialog, with each fighter’s mastery and unlock state. No combat or save changes; track live status in the PR.
- **Added by:** chat.
- **Requested by:** Owner.
- **Implemented by:** Not yet.

## LANDING-ALIGNMENT-001 — Responsive landing alignment

- **Goal / acceptance:** Reassess #220 on current mobile/desktop; preserve artwork, navigation and game behavior.
- **Status:** PARTIAL — The About and Archives visual correction merged and was verified on Pages. The Forge status panel spacing is covered by [PR #257](https://github.com/janisp123/idle_game/pull/257). The other responsive items in #220 remain open for reassessment. [Verification](https://github.com/janisp123/idle_game/pull/254#issuecomment-7251538659)
- **Added by:** chat.
- **Requested by:** Owner.
- **Implemented by:** Codex in PR #254.

## FORGECALLER-SIEGE-001 — Future siege design

- **Goal / acceptance:** Preserve owner-approved design-only direction from #227; exceptional in future clan warfare without live arena changes. Server-backed clan architecture prerequisite.
- **Status:** BLOCKED — archived design, future server feature.
- **Added by:** chat.
- **Requested by:** Owner.
- **Implemented by:** Not yet.

Stale PR disposition and exact archived revisions: [repository cleanup ledger](mechanics/REPOSITORY_CLEANUP_20261128.md). Historical balance and class research from #210/#217/#221/#212 remain accessible and are assigned to S03/S10 current-baseline audit.

Historical tasks and candidate handoffs are indexed in the [changelog](CHANGELOG.md#2026-11-28--repo-cleanup-002-phase-03-started) and preserved in the [previous backlog snapshot](https://github.com/janisp123/idle_game/blob/8053f7890154e5fcf728f3a242b14355e9fb1132/docs/TD_LIST.md). Earlier archive: [2026-11-27](TD_ARCHIVE_20261127.md).
