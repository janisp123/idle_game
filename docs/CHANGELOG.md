# Changelog and task handoffs

## 2026-12-07 — CLAN-STYLE-001

Give the clan name input and Create clan button separate rows with room for the focus outline. The directory and roster reuse the game’s browser style preference and follow changes in another tab. Presentation only: no route, clan, account, save, or schema logic changes. The clan page is rendered by the app, not the static alpha.

## 2026-12-07 — RACE-EMBLEMS-001 preview (dot)

A shared SVG set identifies the five races in the picker and in both arena rosters. Base race is independent of the existing class-role and stance icons; no save or combat changes. Removed the redundant stale specialization text from the Battle Group introduction. Draft for design review; no merge or deployment.

## 2026-12-07 — TACTIC-INFO-001 STARTED (dot)

Owner requested a clear combat stance info button. Branch `fix/combat-stance-info`, base `4558d1b`; consult archived #215 and the current combat rules. Scope: a read-only guide for the selected fighter and correct the stale class-unlock label in the same view. No combat tuning, save or account changes. [PR #292](https://github.com/janisp123/idle_game/pull/292) implements a single mobile-sized comparison button readable while stances are locked. The progress card now uses the same unlock constants as the editor. Browser CI checks content, locked accessibility, unchanged save and layout.

## 2026-12-07 — FIGHTER-UNLOCKS-001 STARTED (dot)

Owner approved earlier individual fighter unlocks: stance at 5, main class at 10. Branch `fix/fighter-unlocks-5-10`, base `64dbc198`. Fresh main still uses 10 and 20. Specialization, Fighting-based roster slots, save format and XP curves stay unchanged. [PR #291](https://github.com/janisp123/idle_game/pull/291) updates battle rules and all lock labels. Focused recruitment and offline progress tests passed locally. Comparing the previous build against the candidate preserved frozen combat and payouts across eight seeds; the previous build can still read a post-update save. Browser checks run in GitHub CI (local Chromium executable unavailable). Next: verify CI, merge under the existing gameplay gate, and distinguish the static alpha from the VPS release.

## 2026-11-29 — ACCOUNT-ENTRY-001 STARTED (chat)

Owner approved landing-to-sign-in preparation for future persistent accounts. Branch `feature/account-entry-preview`, baseline db04236ffe3626332c9968215f29ed4224ac533d. Preserve existing artwork and game; prepare a credential-free account preview with explicit local alpha access. No real account API, database, credentials, save changes or live server deployment. Infrastructure acceptance and secure persistence remain prerequisites. Candidate pushed: site/account/index.html and account.css, landing Play and closing links, static validation and real Chromium mobile/desktop flow checks. No inputs, scripts, data collection or changes to game save logic. Draft PR #258; CI pending, no merge/deployment. Next: inspect final checks and resolve infrastructure release prerequisites.


## 2026-11-29 — LANDING-ALIGNMENT-001 Forge status panel STARTED

The Owner reported crowding in the Forge panel on mobile. Branch `fix/landing-forge-spacing` starts at the latest verified Pages revision `6cc593815c3b915993d095be36c238d1809f1b78`. This is the status-strip spacing item from archived PR #220. Chromium confirmed zero inset before the fix. [PR #257](https://github.com/janisp123/idle_game/pull/257) adds a padded panel border, preserves a round status dot, and puts the status detail below the heading on phones. Six widths from 320 to 1440 px passed locally. The PR records the exact Pages verification.

## 2026-11-29 — STAFF-001 STARTED

Owner selected the two-handed magical staff as the first task after cleanup. Branch `feature/staff-001-current` starts at protected main `dbfef99695d02ad1fef9096bce9bc3df05b988b9`. Last verified playable release was Pages run 46230701852. Reuse the approved design and evidence in archived PR #226. [PR #256](https://github.com/janisp123/idle_game/pull/256) gives 13 magical classes one two-handed staff and transfers their earned caster gear and class expertise. Archers retain bows and Forgecaller retains its hammer. Synthetic pre-update saves replayed byte-for-byte against current main for one arena bout, Tower floor, personal raid and clan raid. Targeted regressions cover all caster assignments, gear migration, the first live arena boundary, and the manager save version guard for stale tabs. Version 4 saves upgrade in place, including physical-only rosters. The PR records full release and Pages verification.

## 2026-11-29 — REPO-CLEANUP-002 DONE

Requested by the Owner, added by chat and implemented by Codex. The Owner accepted all nine cleanup phases on 2026-11-29 after the independent final audit and live landing-page verification. The acceptance completes REPO-CLEANUP-002 and ends its feature freeze. [Closeout PR #255](https://github.com/janisp123/idle_game/pull/255) · [Final audit](mechanics/REPO_CLEANUP_002_FINAL_AUDIT.md) · [Original execution instructions](https://github.com/janisp123/idle_game/blob/c3a67d3e08377a411bcb26437907141dcd60b93c/docs/TD_LIST.md#repo-cleanup-002--codex-execution-priority-finish-repository-hygiene-before-features)

The audit measured 6,764,900 fewer tracked bytes and verified recovery of 194 archived branch tips and all 62 original simulation files. It records the 22 retained branch exceptions. The landing follow-up merged at `c3a67d3e08377a411bcb26437907141dcd60b93c`, passed all 28 release jobs and standalone protocol, and was verified live at 320, 390, 430 and 1440 px. [Pages run](https://github.com/janisp123/idle_game/actions/runs/46230701852) · [Live verification](https://github.com/janisp123/idle_game/pull/254#issuecomment-7251538659)

## 2026-11-29 — REPO-CLEANUP-002 closeout STARTED

The Owner accepted the independent cleanup audit after verification of the live landing-page fixes. Branch `cleanup/record-owner-acceptance` starts at `c3a67d3e08377a411bcb26437907141dcd60b93c`. Scope is recording acceptance, archiving the completed task and updating the checkpoint and records that reference the temporary freeze.

## 2026-11-29 — LANDING-ALIGNMENT-001 STARTED

Owner approved aligning the About and Archives backgrounds and moving the Archives numbers and arrows in from the card edges before cleanup acceptance. Branch `cleanup/landing-alignment-final-review` starts at audited main `59597498409d9dc6059b1c0d0559eacd032e5981`. Scope is landing presentation and verification, including refresh of the cleanup acceptance record. [PR #254](https://github.com/janisp123/idle_game/pull/254) removes the About background override and adds responsive side padding to the four Archives rows. Chromium confirmed both issues on the baseline. The candidate uses a new stylesheet cache key. See the [audit addendum](mechanics/REPO_CLEANUP_002_FINAL_AUDIT.md#landing-page-follow-up) for verification.

## 2026-11-28 — REPO-CLEANUP-002 phase 09 STARTED

Codex continues after [#252](https://github.com/janisp123/idle_game/pull/252) merged at `61ac1550fe1f48f4630dfdb21841e1ca69b0e001` after 28/28 release jobs and standalone protocol passed. Branch `cleanup/repo-cleanup-002-final-audit`. Scope is the independent final audit report, a broken historical evidence link, and the acceptance checkpoint. [PR #253](https://github.com/janisp123/idle_game/pull/253) records the [final audit](mechanics/REPO_CLEANUP_002_FINAL_AUDIT.md), including fresh recovery, exact tracked counts, dependency graph and the verified Pages release. The PR records independent review and its final required checks. Owner acceptance follows the verified audit.

## 2026-11-28 — REPO-CLEANUP-002 phase 08 STARTED

Codex continues after [#251](https://github.com/janisp123/idle_game/pull/251) merged at `13577a78c91d8a037fbe72e10cab54cc9283b476` and deployed in Pages run 46196607212. Public landing, play and PNG bytes match, and four archived URLs returned 404. Branch `cleanup/repo-cleanup-002-infrastructure`. Scope is local generated-file ignores and the workflow and fixture audit evidence. [PR #252](https://github.com/janisp123/idle_game/pull/252) records the [infrastructure audit](mechanics/REPO_CLEANUP_002_TEST_INFRASTRUCTURE.md) and scopes eight local output ignores. Workflow files, action pins, artifact uploads and fixtures are unchanged. The quota test now captures its save after arming the fault, then waits for a failed attempt at the target timestamp. The original exact-save and replay assertions remain. The independent final audit follows verified integration.

## 2026-11-28 — REPO-CLEANUP-002 phase 07 STARTED

Codex continues after [#250](https://github.com/janisp123/idle_game/pull/250) merged at `a2d16f25d0d1a1af5228ecffaa1faeda3ef30e59` and its Pages run 46195287947 deployed. Public play HTML and manager bytes matched the merge, and the retired module URL returned 404. Branch `cleanup/repo-cleanup-002-website`. Scope is lossless landing PNG compaction, an unreferenced landing image, historical fixture CSS, and unused import aliases, with static/browser verification and journal evidence. [PR #251](https://github.com/janisp123/idle_game/pull/251) removes 301,476 tracked site bytes and 40 unused aliases. The [website verification](mechanics/REPO_CLEANUP_002_WEBSITE_VERIFICATION.md) records lossless pixels, identical browser entry requests, cold and warm transfer, and stale-tab behavior at both widths. Full CI and the merged Pages deployment precede infrastructure review.

## 2026-11-28 — REPO-CLEANUP-002 phase 06 STARTED

Codex continues from [#249](https://github.com/janisp123/idle_game/pull/249), merged at `05c77f549c468c19db283bb1d2b28073b04bf704` after full release gate 46173431564 and protocol 46173431346 passed. Branch `cleanup/repo-cleanup-002-source`. Scope is seven legacy UI modules, their test callers and fixture routes, the existing syntax-check path, source evidence and task journal. [PR #250](https://github.com/janisp123/idle_game/pull/250) places seven historical UI modules under test fixtures and removes 105,573 bytes from the published tree. Both HTML entries and all 63 reachable modules match the base byte-for-byte. The old UI code differs only in its paths to shared engine imports. The existing CI syntax check follows the moved file and requires Owner review and a protected manual merge.

## 2026-11-28 — REPO-CLEANUP-002 phase 05 STARTED

Codex continues the approved simulation-evidence cleanup after [#248](https://github.com/janisp123/idle_game/pull/248) merged at `5866d844136a87d65a21e708a3c6a1bedf721205` with full release gate 46172780912 and standalone protocol passed. Branch `cleanup/repo-cleanup-002-evidence`. Scope is the 62 baseline mechanics JSON artifacts, the inventory and affected raw-evidence links, and the task journal. [PR #249](https://github.com/janisp123/idle_game/pull/249) indexes all 62 exact raw blobs and their provenance in the [simulation evidence inventory](mechanics/SIMULATION_EVIDENCE_INDEX.md). Twenty-two executable inputs and 23 additional originals remain intact. Seventeen aggregate-bearing results were compacted after a byte-for-byte recovery test. Next trace public and fixture source dependencies after integration.

## 2026-11-28 — REPO-CLEANUP-002 phase 04 STARTED

Codex continues from [#247](https://github.com/janisp123/idle_game/pull/247), merged at `5a8e11c4a66600cd1ef34df856b403621b4658ce`. Full release run 46171700438 passed 28/28 after a documented Chromium startup retry, and standalone protocol passed. Branch `cleanup/repo-cleanup-002-library`. Scope is the library index, map, examples, affected article fit notes and required journal records. [PR #248](https://github.com/janisp123/idle_game/pull/248) reconciles game-specific notes with ARENA-ONLY-001, OFF-001 and CAP-001. The prior wording is recoverable at the base commit. General methods, source links, queue items and negative evidence remain available. Next review simulation output and consumers after integration.

## 2026-11-28 — REPO-CLEANUP-002 phase 03 STARTED

Codex continues the approved documentation cleanup from `8053f7890154e5fcf728f3a242b14355e9fb1132`. Governance PR #246 merged after Owner approval, independent review and two 28/28 release runs plus standalone protocol. Branch `cleanup/repo-cleanup-002-docs`. Scope is WORK_CHECKPOINT, TD_LIST, CHANGELOG and the mechanics README. Next archive stale handoffs at their exact revision, reconcile active tasks, and validate current source and evidence links.

[PR #247](https://github.com/janisp123/idle_game/pull/247) updates the checkpoint, active backlog and mechanics source map. The previous versions remain recoverable at `8053f7890154e5fcf728f3a242b14355e9fb1132`. Completed tasks moved here with attribution and release evidence preserved. Full release checks apply. Next is Phase 04 after integration.

### REPO-CLEANUP-001 — Reconcile obsolete PRs and active task records

- **Goal / acceptance:** Inspect all ten stale PRs against current main; preserve unique unfinished work and historical research by exact references, close obsolete implementation candidates, update live task statuses and next cleanup steps. No source, save, workflow, permission, history or branch deletions in this pass.
- **Status:** DONE — #241 auto-merged 32078b9, final full gate 28/28 and standalone protocol passed; no site change. Ten stale PRs closed; remaining source cleanup under S09. Duplicate CI run had Chromium startup timeout; final browser integrity 5/5.
- **Added by:** chat.
- **Requested by:** Owner.
- **Implemented by:** Not yet.

### S09-RETIRED-ART-001 — Isolate obsolete activity artwork

- **Goal / acceptance:** Archive twelve retired activity paintings outside published site without losing image bytes; prove not used by current or historical fixture activity mappings, scan site/tools static references, retain existing art and browser tests. No gameplay, save or CI changes.
- **Status:** DONE — #242 merged ea49cec2; both full gates 28/28, Pages 46166609963 success. Twelve archived blobs (757994 bytes), current/legacy required scenes retained.
- **Added by:** chat.
- **Requested by:** Owner (repository cleanup).
- **Implemented by:** chat (PR #242).

## 2026-11-28 — REPO-CLEANUP-002 phase 02 STARTED

Codex continues the approved cleanup after [#245](https://github.com/janisp123/idle_game/pull/245) merged at `da8d4c7a719a9c21cf0c17a9d0f7f12dd68e8a12`. Both full release runs passed 28/28, standalone protocol passed, and the independently reviewed ref manifest is on main. Branch `cleanup/repo-cleanup-002-governance`. Scope is `AGENTS.md`, `docs/DECISIONS.md`, `docs/AGENT_PROTOCOL.md` for contradictory shared workflow wording, and task journal/checkpoint records. [PR #246](https://github.com/janisp123/idle_game/pull/246) reconciles the [saved nine-point audit](https://github.com/janisp123/idle_game/pull/243#issuecomment-7242585835) against approved decisions and current code. The current rules separate entry and live automatic advancement from historical manual Master, two-character, queue and material policies. Superseded IDs point to the exact previous register on main. The exact governance diff requires Owner review and a protected manual merge. The next phase is the documentation and checkpoint cleanup after integration.

## 2026-11-28 — REPO-CLEANUP-002 phase 01 STARTED

Codex resumed the approved repository cleanup after #244 merged at `2a5d9e6c21d666933faf587f76b52b9b7372e7ae`. Both full release runs and standalone protocol passed. Branch `cleanup/repo-cleanup-002-git-hygiene`; scope is branch classification, verified recovery, guarded ref actions and the phase journal/checkpoint. The saved #243 audit identifies 19 exact heads already reachable from main and 194 exact merged heads that require durable retention. [PR #245](https://github.com/janisp123/idle_game/pull/245) records the [exact ref manifest](mechanics/REPO_CLEANUP_002_REF_MANIFEST.md). Created 194 archive tags and verified fresh recovery and Git connectivity before deleting 216 refs by exact-SHA lease. Live readback confirmed 24 branches, including main and the active journal branch, and all archive tags. Twenty-two exceptional branches were deliberately retained. Next reconcile agent instructions in a separate Owner-reviewed governance PR after #245 integrates.

## 2026-11-28 — REPO-CLEANUP-002 #244 Codex handoff

Owner requests executable TD to avoid wasting reset. #243 merged 153962ef; both full runs 46167213015 and 46167204809 28/28; protocol 46167204817 success. Ancestry and instruction audits in #243 comments 7242566717 and 7242585835. TD now specifies exact execution, retention, source/site/test scope, approvals and independent acceptance. Checkpoint identifies Codex as next implementation owner. No gameplay, governance, CI or ref deletions; full CI pending.

## 2026-11-28 — REPO-CLEANUP-002 Codex handoff STARTED

Owner explicitly requests detailed executable TD instructions before using Codex quota. #243 merged 153962ef, both full gates 28/28 and standalone protocol success; no competing PR. Branch docs/cleanup-codex-execution-handoff. Scope: TD_LIST, WORK_CHECKPOINT, CHANGELOG and master plan only; record existing evidence and exact next steps; no gameplay, governance, CI, or branch deletions. Codex is next implementation owner; Chat stops overlapping writes after handoff. Next: safe branch cleanup with local authenticated Git, then instruction/spec/library/evidence/source/site/test phases in order.

## 2026-11-28 — REPO-CLEANUP-002 #243 candidate

Master plan and exact-SHA branch inventory recorded. REST pages returned 240 refs (including main/active cleanup), 243 PRs; 213 exact merged PR heads, 19 closed unmerged, 3 changed-head, 3 unmatched. No deletions; retention and exceptional-ref review next. Full CI pending. #242 Pages success verified. No gameplay or governance change.

## 2026-11-28 — REPO-CLEANUP-002 STARTED

Owner approved the nine-phase cleanup master plan and feature freeze until final repository audit. Base ea49cec2; #242 merged, full gates 28/28, Pages 46166609963 success. No overlapping open PRs. Branch cleanup/repository-master-inventory; initial scope docs/CHANGELOG.md, docs/TD_LIST.md, docs/WORK_CHECKPOINT.md, docs/mechanics/REPOSITORY_CLEANUP_MASTER_PLAN.md and docs/mechanics/BRANCH_INVENTORY_20261128.md. No runtime, tests, governance files, research library edits, branch deletion or history rewrite in this PR. Next: inventory remote refs and PR associations, preserve exact heads, distinguish merged/squash-merged/closed/unmatched; document removal candidates only after evidence. Subsequent phases separate PRs. Final feature release gate remains blocked until cleanup complete and independent review.

## 2026-11-28 — S09-RETIRED-ART-001 candidate #242

Archive twelve retired activity paintings, 757994 bytes removed from published site candidate; identical blobs preserved in tools/fixtures/retired-art. Existing live/legacy activity mappings and required art retained. Additive static assertions; full CI pending. No game logic, save or permission changes.

## 2026-11-28 — S09-RETIRED-ART-001 STARTED

Owner-approved repository cleanup continues on current main 32078b9. #241 auto-merged; final run 46163303700 28/28 and standalone protocol passed; duplicate run 46163303179 failed only because Chromium startup timed out before any browser integrity checks (all nine Node tests passed, final run all five browser cases passed). No production changes in #241, no Pages deployment required. Record runner-startup reliability separately. First isolated asset cleanup: twelve obsolete activity paintings not mapped by the eleven current/legacy engine activities, preserve exact bytes outside published site, additive static reference checks, existing art and browser tests unchanged. No gameplay or save changes.

## 2026-11-28 — REPO-CLEANUP-001 reconciliation candidate

#240 native auto-merge and Pages/notice verified. Ten stale PRs classified with exact head/branch and follow-up; no source deletions. Completed active tasks moved below; old goals preserved in history. Remaining checks explicitly in active backlog.

### MAIN-CLASS-GUIDE-001 — Readable main class and advancement guides

- **Goal / acceptance:** Independent 44px info buttons on every race-specific main class, readable while selection locked; show actual basic skill/cooldown, strengths/weaknesses, level 20/30 gates and exact specialization paths with detailed guides. Browsing never selects class, changes gear or spends coins. All race/class paths and mobile/desktop verified.
- **Status:** DONE — #235 merged 4a6da03, seven workflows and 223 regression tests passed, live main-class-guide-001 verified.
- **Added by:** chat.
- **Requested by:** Owner.
- **Implemented by:** Not yet.

### S01-ATOMIC-CLOCK-001 — Atomic test clock and manager state

- **Goal / acceptance:** Preserve old clock and save together on storage failure; no partial day jump; successful retry/reload exactly once; old v2 clock readable and explicit reset remains reset. No game-rule changes or new save wipe.
- **Status:** DONE — #234 merged 0b74c56, all 8 checks passed, 223 existing and 14 save-integrity tests; live atomic-clock-20261128 verified.
- **Added by:** chat.
- **Requested by:** Owner (STABILIZATION-001).
- **Implemented by:** Not yet.

### ARENA-ROSTER-UI-001 — Seven visible arena positions per side

- **Goal / acceptance:** Always show seven arena slots on both sides, inactive positions neutral grey with Fighting Lv 5/10/15/20/25/30 unlock labels. Fresh 1v1 shows six locked each side; real combat remains matched active roster only. Canonical RECRUIT_LEVELS, no fake combatants, test every threshold, 7v7 and mobile/desktop overflow. Owner confirmed both sides.
- **Status:** DONE — #240 auto-merged 32f0864, both full gates 28/28 and standalone protocol passed; Pages 46162460865 and live arena-roster-001 verified.
- **Added by:** chat.
- **Requested by:** Owner.
- **Implemented by:** Not yet.

### STANCE-UNLOCK-001 — Combat stance selection at character level 10

- **Goal / acceptance:** Balanced is the sole active stance before individual character level 10; other stances are visibly locked. At 10 all combat stance choices unlock. Preserve earned stance records and frozen encounter correctness; test both sides at levels 9/10, reload and switching. Do not implement during S00/S01; separate isolated S02 fix.
- **Status:** DONE — #237 merged 25f8e28; final 28/28 jobs and standalone protocol passed. Main source verified, Pages run 46159650057 succeeded.
- **Added by:** chat.
- **Requested by:** Owner.
- **Implemented by:** Not yet.

### SPECIALIZATION-LOCK-UI-001 — Explicit grey specialization lock

- **Goal / acceptance:** Below character level 30, specialization buttons are neutral grey with a lock/level label and no selected highlight. Level 30 restores normal selection and color (supersedes original Lv20 threshold). Class info stays available. No new save reset or combat changes.
- **Status:** DONE — #230 merged 8c4039c; #231 superseded threshold; current #240 full CI and deployed browser checks verify lock through 29, active at 30.
- **Added by:** chat.
- **Requested by:** Owner.
- **Implemented by:** Not yet.

### COMING-SOON-001 — Future feature previews

- **Goal / acceptance:** Visible foldable Coming soon sections for Leaderboard, PvP, World Bosses (Ant Queen, Spider Queen, Pirate Queen, Dragon Queen, Daemon Queen), Endless Tower; Clan Wars nested under Clan. No gameplay, rewards, server or save changes.
- **Status:** DONE — #225 merged deba3ac, current #240 mobile/desktop smoke covers future panels and read-only behavior.
- **Added by:** chat.
- **Requested by:** Owner.
- **Implemented by:** Not yet.


## 2026-11-28 — REPO-CLEANUP-001 STARTED

Owner approved cleanup after read-only inventory: 409 tracked files, 19,102,750 bytes, 120 site files (5,895,215 bytes), ten stale open PRs. Base 32f0864, #240 native auto-merge and Pages/notification verified. Archive stale PRs with exact branch/head and follow-up classification; preserve unique work, no branch/history deletion. Reconcile active tasks and historical status without changing mechanics. Runtime and dead-code removal follow separately after proof of reachability and tests.

## 2026-11-28 — ARENA-ROSTER-UI-001 candidate #240

Seven visible positions from real frozen group preview; grey locked Fighting level labels on both sides, distinct from active fighters. Exact recruitment thresholds and fresh/full mobile/desktop regression; cache token arena-roster-001. No combat, rewards, save or gate changes. Full CI and native auto-merge verification pending.

## 2026-11-28 — ARENA-ROSTER-UI-001 STARTED

Owner approved seven visible arena slots per side; frozen active combatants remain the only real fighters. Base e4489db; branch fix/arena-roster-seven-slots. #238 deployed and posted bot mention; #239 negative integration test rejected by GitHub HTTP 405 for failing release-gate, closed unmerged. Next implement presentation-only locked slots and tests; positive native auto-merge test only after exact reviewed final head, unchanged base and expected required checks. No gameplay, save, workflow or permissions changes.

## 2026-11-28 — RELEASE-NOTIFY-001 STARTED

Owner renewed request for one completion notification after merge and deployment, no global Actions email spam. Fresh branch infra/release-completion-notice at 25f8e28 (#237 merged, all 28 final jobs passed). Supersede stale #208, retain current required gate. Next add restricted main-only post-deploy mention, dedupe tests and verify delivery; no mail credentials. Manual merge only.

## 2026-11-28 — STANCE-UNLOCK-001 STARTED

Owner-approved S02 progression fix: Balanced only before individual character level 10. Base b08ec6d (#236 merged, all 28 CI jobs passed, Pages push success); main protection verified. Branch fix/stance-unlock-level10. Next apply one canonical level gate to selection, frozen player snapshots, arena/tower clone choices and grey UI. Preserve existing stance practice, no unnecessary alpha reset. Stale overlapping #215 remains excluded. Auto-merge integration test pending; manual checked merge only.

## 2026-11-28 — RELEASE-GATE-001 STARTED

Owner approved native GitHub auto-merge with full safety. Base 4a6da03, previous guide release verified live; branch infra/required-release-gate. Existing ruleset requires only protocol, no bypass; direct main-write test rejected with unchanged SHA. All nine existing suites to be retained; one release check, no elevated PR tokens, no external-fork auto-merge. Draft #236: reusable full gate candidate submitted, scope/failure policy tests added; verify CI, then owner adds required check and strict freshness. Old overlapping #208 is stale, unmergeable and excluded. No gameplay changes.

## 2026-11-28 — MAIN-CLASS-GUIDE-001 STARTED

Owner approved readable main class guides at all levels, exact race-specific specialization paths and direct existing specialization information. Base 0b74c56, isolated UI branch, no combat/save changes. CI pending.

## 2026-11-28 — S01-ATOMIC-CLOCK-001 VERIFIED

#234 merged 0b74c56; all eight checks, 223 regressions and 14 S01 tests passed. Live entry atomic-clock-20261128 verified. Single atomic state+clock value, old saves compatible. No reset.

## 2026-11-27 — COMING-SOON-001 STARTED

Owner requested visible coming-soon tabs: Leaderboard, PvP, World bosses (Ant Queen, Spider Queen, Pirate Queen, Dragon Queen, Daemon Queen), Endless Tower; Clan Wars inside Clan. Static previews only, no gameplay, reward or persistence changes. Baseline a038846, clan #223 merged after seven successful workflows. Branch `feature/coming-soon-panels`; candidate markup, responsive styles and browser checks pushed. CI pending; no future feature logic added.

## 2026-11-27 — CLAN-BUILDINGS-001 STARTED

Owner approved plan #224. Extend unmerged #223 rather than release temporary Academy. Last verified eb6be9e all seven checks. Implement level-zero buildings, construction and weekly raid foundations; provisional prices and combat bonuses require measured validation. Preserve donation cursor and local-only membership. Branch feature/alpha-clan, PR #223; next implement staged changes; reconcile cache #222.

## 2026-11-27 — ALPHA-CLAN-001 STARTED

Owner approved one local alpha clan, automatic enrollment on login and working bonuses before server. Candidate Ashen Covenant, Academy starting Fighting XP bonus, explicit coin donations and local Academy upgrades. No shared accounts, roster, treasury, forced spending or retroactive rewards. Exact numbers are provisional test parameters. Branch `feature/alpha-clan`; baseline b4624c1. Candidate runtime, save, UI and test harness pushed; tests pending; reconcile overlapping cache repair #222 before merge.

## 2026-11-27 — ARENA-PREFERENCES-001 STARTED

Owner approved three starred environments, +10 percentage points each, other five equally reduced, 24-hour lock, symmetric average for future PvP. Branch `feature/arena-preferences`; baseline main 5487e23 (v9, 202 tests). V10 #218 separately verified, not yet merged. Implement deterministic weighted selection, frozen current bout, persistent local settings and star UI; server enforcement awaits multiplayer. Tests pending; next implement candidate.


## 2026-11-27 — TANK-AGGRO-001 candidate

TANK-AGGRO-001 owner approved 2026-11-27: new public arena/raid group rule v5 strictly selects living opposing tanks as primary targets, both sides; multiple tanks chosen by existing distance/focus scoring, no tank means normal selection. Movement/range still apply, no redirect to non-tank via interception of an already-targeted tank. Incidental splash and existing periodic damage remain possible. Tank healing priority within legal range/recipient cooldown, injured tanks eligible regardless stance threshold; healing actions ready for a tank precede offensive/utility actions. Group heal remains multi-target; full/dead/unavailable tanks do not block other healing. Preserve previous frozen v1-v4 arena and in-progress v4 raid resolution, existing shared resolver import graph, no gear/reward changes. Functional and replay tests added; CI and numerical balance pending.

## 2026-11-27 — RAID-001 playable candidate

RAID-001 stage 3 candidate — launch buttons for all five raids, saved deterministic encounter, automatic arena pause/resume, strict knockout and one-time coins/blessing, 24h XP and combat bonus, expiry split, larger boss and six minion cards with actual health and weapon icons; mobile smoke and reward/reload tests. Candidate 2.5-second rounds, 120-round limit. Initial balance screen pending; approximate five-minute appropriate-level wins unverified. CI pending; do not claim deployed.

## 2026-11-27 — RAID-001 STARTED

RAID-001 STARTED (owner approval 2026-11-27). Individual stats #206 merged, 181 tests and all seven workflows passed. Five named raids and fixed crews, explicit raid-only knockout combat and nonstacking 24h blessing functions implemented as stage 1 foundation. No public raid launch or applied rewards yet; CI, raw initial screen, save/expiry integration and UI pending. See docs/mechanics/RAIDS_PLAN.md.

## 2026-11-27 — INDIVIDUAL-STATS-001 stage 3

INDIVIDUAL-STATS-001 stage 3 — candidate public arena v4 uses independent STR/DEX/CON/INT/WIT/MEN and class mastery, freezes old account effort (historical compatibility only), preserves old session rule versions until live boundary, clone profiles use same class growth and grade practice, removes account stats panel, shows six selected fighter stats and class base/growth. Named derived stat tuning in stat-combat.mjs. WIT affects magical action recovery, not fixed signature cooldowns. No mana. Shared Fighting progression remains internal reward cap/rank and equipment gate, not a combat attribute. Existing v1-v3 fixture defaults retained. CI pending; numerical balance and six-month benchmark provisional.

## 2026-11-27 — INDIVIDUAL-STATS-001 stage 2

INDIVIDUAL-STATS-001 stage 2 — stage 1 merged #204 (447a0288), 177 tests and seven workflows passed. Added six-stat earned/active effort to each slot/specialization; award only frozen productive member time; old records migrate once using exact class weapon practice quarter-ms, not shared account ledger. Preserve inactive pending effort, activate selected builds only; alpha floor applies selected profiles. No v4 combat changes yet. Migration retains historical account ledger; no arbitrary duplication of shared stats. Pending CI. Next: v4 derived effects, clone parity and frozen snapshot dispatch, individual UI. Candidate 3700h alpha floor inherited from prior team benchmark; recalculate later.

## 2026-11-27 — INDIVIDUAL-STATS-001 STARTED

INDIVIDUAL-STATS-001 — owner approved individual combat attributes, six stats, specialization-specific starting values and growth, no mana, modular tuning without unnecessary abstractions. First increment: pure 31-profile registry, exact weighted productive-time effort, configurable diminishing per-point costs, tests. Legacy account attributes and live combat unchanged until explicit versioned integration. Proposed 100-point start, 100% weights, legacy 100 XP/h and cost curve are provisional. Next: per-slot/per-specialization earned and active effort, frozen combat snapshot v4, NPC parity, six-stat derived effects, migration, UI and alpha max tool; then fresh balance simulations. No claims of live individual growth yet.

## 2026-11-27 — CLASS-GUIDE-002 / FANTASY-THEME-001

CLASS-GUIDE-002 / FANTASY-THEME-001 — Owner approved 2026-11-27: actual kit information for all specializations, stable general README, original classic fantasy MMORPG-inspired landing and manager styling (no imported Lineage II assets). No gameplay/balance changes. Preserve 44px controls and original hero painting. Browser tests compare names/cooldowns against registry for every class; final CI and deployment pending.

## 2026-11-27 — ALPHA-MERGE-001 / CLASS-KITS-001 alpha integration

ALPHA-MERGE-001 — Owner directed always merge during alpha. PR #200 merged f18389ea8b655699f97cf789a10bda2b435b02a5; tested head 913cbb5, all seven workflows, 175/175 tests, mobile/desktop Chromium. 31/31 class kits confirmed on main. Raw 6960-bout max-only screen saved in PR #200 comment 7217488307; mage stack 86/120, ranged 13/120, summoner 27/120. Class guide UI and comprehensive balance remain open, not alpha merge blockers. Pages deployment verification separate. Next: actual kit info UI and max-only class/terrain matrix on fresh main-based PR.

## 2026-11-27 — CLASS-KITS-001 batch E

CLASS-KITS-001 batch E candidate — Owner authorized continuation 2026-11-27. Four summoners, bounded familiar/construct utility and paid two-phase siege with expiry/fizzle. Registry covers 31/31. Prior support head b636a9f website passed 173/173 and Chromium, [6960 max-only bouts](mechanics/CLASS_KITS_SUPPORT_SCREEN_20261127.md): mage 84/120, summoner 60/120, ranged 14/120. Six workflows verified at observation, broad manager endgame workflow in progress. Next verify batch E, save raw results, update actual class info UI, full specialization matrix/mixed teams and independent holdouts, balance review. No merge/deployment.

## 2026-11-27 — CLASS-KITS-001 batch D

CLASS-KITS-001 batch D candidate — Owner authorized continuation 2026-11-27. Five support kits: focused blessing, protective song, offensive tempo, bounded cluster cooldown delay, longer stance chant. Prior healer head 9e63ccc Node suite passed (website reached Chromium); final results not yet available at authoring. 27/31 kits; four summoners remain. Next verify both CI heads, save raw screens, implement summoners. No merge or deployment.

## 2026-11-27 — CLASS-KITS-001 batch C

CLASS-KITS-001 batch C candidate — Owner authorized continuation 2026-11-27. Three healer kits, shared bounded ally healing/cleanse/sanctuary/melee pact. Prior mage head 3d70d59 website 168/169 tests: both mage tests passed; pilot fixture now also contains Flameweaver, old exact cohort assertion failed. Fixed cohort coverage assertion (all events still checked). [Failed-head diagnostic raw 6960 screen](mechanics/CLASS_KITS_MAGE_SCREEN_20261127.md) preserved; mage stack 84/120, not final. 22/31 kits; nine remaining. Next validate corrected h…44576 tokens truncated…4922909528](https://github.com/janisp123/idle_game/actions/runs/44922909528) passed. Main [GitHub Pages run 44922990345](https://github.com/janisp123/idle_game/actions/runs/44922990345) completed validation and deployment. Independent public `/play/` readback returned HTTP 200 and the updated `app.mjs?v=20261121-queue-skill-progress1` reference. No fresh physical on-device screenshot review of the new labels yet.
- **Follow-up:** Confirm legibility of the longer titles on the Owner's actual phone, especially Woodcutting and unusually long activity names.

## 2026-11-21 — The Skill Master's Due: one-level XP cap and full-tribute training (chat; PR #78)

- **Owner-approved alpha redesign:** A capped one-level XP bar does **not** grant automatic levels online or on return, but resources continue to accumulate without an idle time limit, even after years offline. All progression is material-based; no gold, selling or exchange system is introduced.
- **Implementation:** [PR #78](https://github.com/janisp123/idle_game/pull/78) merged as `844cf652bb8d343a9b8282e7c6da1e31195de707`: The Skill Master sidebar lets players inspect ready skills, an exact tribute list and any Protected stacks, explicitly confirm/cancel, and exchange all current-level XP and all remaining materials yielded by those skills for **one activated level per eligible skill**. Resource-producing skills require at least one owned spoil; XP-only training/leisure skills have no material cost. Players may spend resources before advancing. A skill without an owned spoil remains at its cap while other eligible skills may advance.
- **Balance (provisional):** Each trained level improves XP and raw-resource gathering output by +2% up to 2×. Existing tier unlocks, crafting ingredient protection, chronological activity queue and frozen-offline effectiveness are preserved. No equipment-slot upgrade or full quest system was added.
- **Save migration:** V4 keeps the existing localStorage key, character name, earned levels, items, Protected flags, selected timing profile and queue. Older V2/V3 lifetime cumulative skill XP migrates to **progress within the current level, capped at one level**; older multi-level banked excess is intentionally dropped under the newly approved XP-cap rule. No items/levels are reset by migration.
- **Evidence:** PR-head [game engine/browser tests 44921040920](https://github.com/janisp123/idle_game/actions/runs/44921040920) and [Project Protocol Preflight 44921040800](https://github.com/janisp123/idle_game/actions/runs/44921040800) passed on the final head. Main [GitHub Pages run 44921148867](https://github.com/janisp123/idle_game/actions/runs/44921148867) completed validation and deployment successfully. Independent public `/play/` readback returned HTTP 200 with `app.mjs?v=20261121-skill-master1`, `iron-ui.css?v=20261121-skill-master1` and Skill Master markup. Physical Android layout and actual click-through still await Owner verification.
- **Follow-up:** Owner can inspect the phone UI and offer actual balance feedback. Trainer audience is instantaneous for alpha; future real trainer-travel/training activity remains outside this patch.

## 2026-11-21 — Universal inventory protection deployed (chat; PRs #75 and #76)

- **Implementation:** [PR #75](https://github.com/janisp123/idle_game/pull/75) merged as `8577fa92921cad78619ced455accd3273e2526d6`: all known inventory resources, including Wolf hides, Meals, Stolen purses and processed outputs, now expose a saved Protected/Unprotected toggle. Existing crafting input flags remain Auto use/Protected; non-ingredients show Unprotected rather than claiming there is a recipe consuming them. Valid saved protection lists can contain **any known inventory key**, while unknown keys remain invalid; existing item quantities, names and XP are untouched. Protecting loot does not suppress gathering. Existing recipes still consume only available unprotected inputs.
- **Mobile cache follow-up:** [PR #76](https://github.com/janisp123/idle_game/pull/76) merged as `4608b2514a2a65fa5ccdbbfecf643e6d4ed384ce`, refreshing app and engine module cache parameters so returning Android browsers pick up the new resource protection controls.
- **Validation:** Final PR-head game engine/UI and protocol checks passed on PRs #75 and #76. Main [Pages run 44915436796](https://github.com/janisp123/idle_game/actions/runs/44915436796) completed successfully, including website deployment. Independent public `/play/` readback returned HTTP 200 and the current `app.mjs?v=20261121-resource-protection1` reference. This is public HTML/CI validation, **not** hands-on inspection of every resource button on the Owner's phone.
- **Separate future feature:** The Owner described direct **higher-tier-for-lower quest resource substitution**, without conversion/trading. This has been saved as planned decision QUEST-SUB-001 and blocked task GAME-010; it is **not part of the protection implementation** and no quest code was added.

## 2026-11-21 — Compact image-free three-column queue (chat; PR #73)

- **Owner refinement:** After seeing the six-row UI on phone, the Owner asked to **remove the hourglass illustration** and reduce the large empty spaces, rather than placing the picture in the card background.
- **Implementation:** [PR #73](https://github.com/janisp123/idle_game/pull/73) merged as `5b5ddb7151404190a4b66de0bf9cb01376600491`: stop creating image markup inside queue cards; remove obsolete illustration-specific CSS and replace six oversized rows with five compact aligned rows (task, status, small active-only progress, duration/Forever, buttons). Keep three columns visible with no horizontal scrollbar and preserve dark fantasy metal/parchment styling. No additional background-image substitution; the original asset is retained but unused.
- **Scope:** Browser UI and UI tests only. Existing Start now/Schedule semantics, alpha minute settings, serverless offline engine, local saves, XP/items and the main activity tableau are unchanged.
- **Validation:** Final-head [Idle Game website tests 44914293654](https://github.com/janisp123/idle_game/actions/runs/44914293654) and [Project Protocol Preflight 44914293649](https://github.com/janisp123/idle_game/actions/runs/44914293649) passed. Main GitHub Pages [run 44914366122](https://github.com/janisp123/idle_game/actions/runs/44914366122) passed validation and deployment; public `/play/` HTTP 200 readback included both CSS and JS `20261121-compact-route1`. No post-deployment Android screenshot inspected.
- **Follow-up:** Verify three card columns and readability on the Owner's phone; further alterations require an explicit new owner request.

## 2026-11-21 — Three-across hourglass vertical alignment (chat; PR #71)

- **Owner screenshot/approval:** The Owner reported that images and controls across the three hourglass schedule cards were vertically staggered and explicitly approved implementing and merging the layout correction.
- **Implemented:** [PR #71](https://github.com/janisp123/idle_game/pull/71) merged on main as `46a6e8a387176e35d2f89f6855146787523aeeb1`. All cards now use six identical grid row slots: art, title, activity status, progress placeholder, scheduled duration/Forever, reorder/remove controls. Non-running cards reserve an invisible, noninteractive progress slot instead of showing a false progressbar; the running finite card retains its real accessible productive-time percentage bar. Fixed phone row heights and script/CSS cache-busting protect the three-across layout without sideways scrolling.
- **Scope/security:** Only browser app markup, CSS, cache-version tags and browser smoke tests changed. Engine, existing saves, XP/items, chosen-task duration semantics, offline progression and original artwork are unchanged.
- **Verified:** Final PR-head [Idle Game website run 44912553825](https://github.com/janisp123/idle_game/actions/runs/44912553825) and [Project Protocol Preflight 44912553923](https://github.com/janisp123/idle_game/actions/runs/44912553923) passed. Main Pages [run 44912604747](https://github.com/janisp123/idle_game/actions/runs/44912604747) passed validation/deployment. Public `/play/` returned HTTP 200 with both updated CSS and JS `20261121-hourglass-align1` references. This confirms release and automated contracts, not a physical-phone visual screenshot.
- **Next:** Owner can visually inspect three activity cards with short/long names in Chrome on Android; report any residual clipping.

## 2026-11-21 — Android screenshot-informed hourglass queue UX repairs (chat; PR #69)

- **Evidence:** The Owner supplied Android browser screenshots showing the sandglass image overlapping the task title, inaccessible **Start now** on a populated route, and a four-hour duration selected for a new task instead being assigned to the previous task.
- **Game correction:** [PR #69](https://github.com/janisp123/idle_game/pull/69) merged on main as `a800c3b3880e42623eacd2c1079f54fee2c528f4`. Each activity has two distinct actions: **Start now** immediately requests the approved finish-cycle/travel/prepare transition (with explicit confirmation if it would discard unfinished future plans), and **Schedule** inserts the **chosen timed task before the existing Forever fallback**. With one previous Forever activity, the new timed task starts now and the previous job resumes Forever afterward; with two slots, the new finite activity becomes the future second task and does not alter the current finite duration. Max three and Forever last still hold. Previously earned resources/XP and old local saves persist.
- **Visual/accessibility:** The hourglass art is clipped within its own fixed-height image box separated from the label; the first **active finite** hourglass shows a small percentage progress bar based on actual saved productive work. Future timed hourglasses retain their configured duration label only, and Forever has no meter. No live countdown or runtime displayed in the interface; the grey movement progressbar is unchanged.
- **Validation:** PR-head [Idle Game website run 44911608492](https://github.com/janisp123/idle_game/actions/runs/44911608492) and [Project Protocol Preflight 44911608455](https://github.com/janisp123/idle_game/actions/runs/44911608455) passed, including 4-hour selected-task/fallback tests, cancellation of a route override and the current-only progressbar. Main Pages [run 44911680858](https://github.com/janisp123/idle_game/actions/runs/44911680858) passed site validation/deployment. Public `/play/` HTTP 200 readback confirmed `20261121-hourglass-fixes1` and `queuePlannerHint`. No fresh hands-on screenshot of the deployed fix has yet been observed.
- **Release boundary:** This corrects previously implemented queue semantics; no server, account, asset replacement, progress reset or changes to temporary alpha work-cycle durations.

## 2026-11-21 — Grimdark hourglass UI and minute-long alpha queue (chat; PR #67)

- **Owner-requested visual replacement:** [PR #67](https://github.com/janisp123/idle_game/pull/67) merged on main as `42318502e659dcc0983e684de1d1fcb3b4110f78`. The old drawn wooden carts were replaced with the generated grimdark amber sandglass image (optimized transparent 3.3 KB WebP) and compact fantasy cards **in a fixed three-across grid, not a horizontal scroller**. Internal queue/save property names remain `wagons` for compatibility; this changes imagery, layout and wording only.
- **Short testing periods:** New **1–8 Minutes** alpha selections appear in the queue planner and existing finite-slot editors alongside 1–8 Hours and Days. The first offered alpha duration is 1 Minute. Productive work time excludes finishing, moving and preparing; 10-second work cycles and the 5+5-second grey transition remain unchanged. Earlier saved queues are preserved, and minute-duration saved queues remain loadable after restoring normal mode.
- **Checks:** Final PR-head [Idle Game website run 44909370441](https://github.com/janisp123/idle_game/actions/runs/44909370441) and [Project Protocol Preflight 44909370394](https://github.com/janisp123/idle_game/actions/runs/44909370394) passed. Main GitHub Pages [run 44909454743](https://github.com/janisp123/idle_game/actions/runs/44909454743) succeeded. Independent public `/play/` HTTP 200 readback confirmed `20261121-hourglasses1`, Minutes option, new CSS and hourglass heading. No physical-phone visual check was performed.
- **Boundary:** Temporary minute queue configuration is for alpha testing, not a permanent rebalance of the original Hours/Days queue. GAME-004 still completed; follow-up screen-level aesthetics are determined by owner testing.

## 2026-11-21 — GAME-004 three-wagon automatic activity queue deployed (chat; PRs #64/#65)

- **Engine:** [PR #64](https://github.com/janisp123/idle_game/pull/64) merged as `56eff629c0e75c44f997ebe391b777280550337f`: a 1–3-wagon persistent FIFO with at most two explicitly configured finite 1–8-hour/day work windows, a final **Forever** wagon, 3-phase activity changes, duration editing from edit time, safe reordering/retargeting and removal of a future final wagon. Offline catch-up is bounded by wagon count, even after decades; finite segments are resolved chronologically so earlier mined resources may be consumed in later crafting. Old V1–V3 character saves are migrated without deleting their name/inventory/XP/protection. No accounts or server needed.
- **Interface:** [PR #65](https://github.com/janisp123/idle_game/pull/65) merged as `80f766e8d31b5db146a4a751ef6e32563cb14e30`: CSS-drawn connected wooden wagons **above the activity panel**; separate Start, visible duration planner, accessible swap arrows, current/next/Forever labels, and a Remove control restricted to a future last wagon. The transition bar remains grey. The three-wagon limit prevents a fourth task; switching the first wagon retains earned rewards and restarts travel/readiness.
- **Alpha vs normal:** The active ALPHA-TIME-001 preset keeps **10-second complete work cycles** and **5+5-second switching**, with the first Start taking 10 seconds of preparation. **Scheduled wagon durations are still 1–8 hours/days**, not automatically shortened; normal 1/5-minute travel and 2-minute preparation remain in code for restoration later.
- **Verification:** Final PR-head **Idle Game website** + **Project Protocol Preflight** succeeded on each PR; main GitHub Pages [run 44905877943](https://github.com/janisp123/idle_game/actions/runs/44905877943) validated and deployed. Public `/play/` HTTP 200 readback verified `20261121-three-wagons1`, `wagonQueue` and `queuePlanner`. Engine/browser tests cover multi-wagon material dependencies, 20-year offline processing, save migration, queue edits, swapping and removal. This does **not** claim hands-on physical phone testing or full multi-tab conflict resolution.
- **Backlog:** GAME-004 completed for this approved scope and archived from `docs/TD_LIST.md`. Further UI polish or concurrency hardening needs a separate tracked task.

## 2026-11-21 — Temporary 10-second alpha cycles and grey transition bar deployed (chat; PR #62)

- **Implementation:** [PR #62](https://github.com/janisp123/idle_game/pull/62) merged into main as `87fcfb24780e297958e18126f03118c684de2466`. All activity work cycles now take **10 seconds** while alpha mode is selected. Changing activities finishes the old cycle, then has **5 seconds movement + 5 seconds preparation**, while the first-ever Start has 10 seconds preparation. The switching progressbar changed from warm browns to steel grey, visibly distinct from work.
- **Reversibility and compatibility:** `site/play/engine.mjs` retains original per-activity balance data, 1-minute same-zone / 5-minute cross-zone movement and 2-minute preparation as the `normal` profile, with a single `TIMING_PROFILE` selection. Version 3 browser saves record `timingProfile` and proportionally migrate work and transition partial progress from earlier V1/V2 saves or between alpha/normal; inventory, XP and name remain. Restore normal mode with a code change and cache-busting asset version, not by deleting saves.
- **Validation:** Final PR-head [game engine/browser tests](https://github.com/janisp123/idle_game/actions/runs/44903124781) and [Project Protocol Preflight](https://github.com/janisp123/idle_game/actions/runs/44903124674) passed. Main [Pages deployment 44903191879](https://github.com/janisp123/idle_game/actions/runs/44903191879) succeeded. Independent public `/play/` readback returned HTTP 200 with `20261121-alpha-timings1` script and `transitionProgress` markup. No actual user-device visual walkthrough was performed.
- **Remaining:** Three-wagon queue mechanics still not implemented; this is a temporary alpha testing override (ALPHA-TIME-001).

## 2026-11-21 — Manual activity switching and progressbar deployed (chat; PR #60)

- **Implementation:** [PR #60](https://github.com/janisp123/idle_game/pull/60) merged into main as `102d7e895afcc0ba88834b7be00dcfc0f1b6c932`. Player activity rows now have distinct **Start** buttons rather than clicking the whole row; switching resolves the current full work cycle, then shows the dedicated transition progress bar with **Finishing current activity → Moving to new location → Getting ready to start new activity**. Same-zone travel is 1 minute, cross-zone travel 5 minutes, preparation 2 minutes (also for initial Start); these are internal game times, not player-visible clocks.
- **Offline/save safety:** Transition phase, target and progress are saved alongside existing character data; old local saves migrate. Even 20-year absences are batch-settled, accumulating old and new activity rewards at frozen skill effectiveness. Changing destination mid-switch restarts travel/preparation without duplicating earned goods; existing ingredient protection and inventory remain intact.
- **Validation:** PR-head **Idle Game website #80** ([run 44901479602](https://github.com/janisp123/idle_game/actions/runs/44901479602)) and **Project Protocol Preflight #139** ([run 44901479610](https://github.com/janisp123/idle_game/actions/runs/44901479610)) passed. Main Pages **Idle Game website #81** ([run 44901535752](https://github.com/janisp123/idle_game/actions/runs/44901535752)) passed validation and deployment. Independent public readback of `/play/` returned HTTP 200 and the new `20261121-activity-switch1` script and `transitionProgress` element. This proves published HTML, **not hands-on testing on user devices**.
- **Remaining:** The three-wagon queue, finite task scheduling, reorder controls and automatic multi-activity catch-up remain unimplemented; GAME-004 is **PARTIAL**, not DONE.

## 2026-11-21 — Three-wagon queue and switching timings approved (chat; design only)

- **Owner-approved QUEUE-002:** Replaces QUEUE-001's five-slot queue with **1–3 small connected old wagons above the activity panel**. Wagon 1 is current/immediate destination, the final wagon always runs Forever. Wagons can swap positions; future-only swaps are free, changing wagon 1 restarts movement/preparation, even during a transition, without deleting completed work rewards.
- **Owner-approved SWITCH-TIMING-001:** Same-zone travel **1 minute**, cross-zone travel **5 minutes total**, equipment/readiness preparation **2 minutes** including first Start. Configured 1–8-hour/day slots measure productive work, not travel/preparation; a running activity's newly set duration begins at the edit.
- **Documentation:** [ACTIVITY_QUEUE_SPEC.md](ACTIVITY_QUEUE_SPEC.md), [ACTIVITY_SWITCH_SPEC.md](ACTIVITY_SWITCH_SPEC.md), [TD_LIST.md](TD_LIST.md), [WORK_CHECKPOINT.md](WORK_CHECKPOINT.md) and [DECISIONS.md](DECISIONS.md) updated. Three-wagon UI is described, **not rendered or deployed**.
- **Remaining engineering:** Save-state migration, bounded offline transition/queue math, wagon UI/reorder behavior and tests. No production code changes in this entry.

## 2026-11-21 — Forever-last activity queue specification (chat; documentation only)

- **QUEUE-001:** Owner approved a linear queue of up to five activities: each nonfinal activity is configured for 1–8 hours or 1–8 days, and the final activity continues **forever**. This replaces earlier loop-to-first brainstorming and removes the earlier general deferral for queue design.
- **Efficiency:** [ACTIVITY_QUEUE_SPEC.md](ACTIVITY_QUEUE_SPEC.md) documents segment-by-segment chronological offline catch-up: process finite activity windows and three-phase switches, then batch-resolve the remaining (potentially 20-year) time in the final activity. Frozen offline skill effectiveness (OFF-001), chronological inventory dependencies and idempotency are required; processing cost is bounded by five tasks, not elapsed days. Numerical travel/readiness parameters remain open.
- **Scope:** No queue gameplay or new UI was implemented or deployed; GAME-004 remains TODO until coded, tested and published.

## 2026-11-21 — Manual activity-change design/specification (chat; documentation only)

- **Owner-approved UX:** An individual **Start** button after each activity name triggers three visible stages before work changes: **Finishing current activity**, **Moving to new location**, **Getting ready to start new activity**. Activity switching takes real time and displays a dedicated transition progress bar instead of instantly switching.
- **Specification:** [ACTIVITY_SWITCH_SPEC.md](ACTIVITY_SWITCH_SPEC.md) includes a small patch sequence, phase/save contract, offline boundaries, preservation of old-cycle rewards, migration and test cases. [GAME-004](TD_LIST.md) is still **TODO**, with the future five-task queue deferred.
- **Unresolved parameters:** Same-zone movement, preparation duration, initial start and pending-target change/cancel policy. The existing five-minute zone change is retained.
- **Scope:** **Documentation only; no live gameplay/UI behavior changed.** Changes must not be presented as a playable feature until implemented, tested and deployed.

## 2026-11-21 — Inventory-consuming basic crafts for all production professions (chat)

- **Merged:** [PR #54](https://github.com/janisp123/idle_game/pull/54), main commit `d2bc350794ef0eb6b1c460b71d6268fb2012e170`.
- **GAME-006 crafting subset:** Alchemy now consumes one herb per potion, Carpentry one log per plank, Masonry one stone per block and Cooking one fish per meal. This extends the pre-existing protected-input and no-material/no-output/no-XP behavior of Smelting. Activity menu labels show input requirements. Only basic prototype recipes were added, not advanced tiers or arbitrary ingredient formulas.
- **Compatibility:** No new save schema or inventory key. `PRODUCTION_INPUTS` also exposes ingredient protection for herbs, logs, stone and fish. The unchanged bounded production settlement handles 20-year absences without replaying each action; effective skills remain frozen until return per OFF-001. Previously earned items are retained.
- **Tests and release:** Final PR-head [Project Protocol Preflight #128](https://github.com/janisp123/idle_game/actions/runs/44895472261) and [website #78](https://github.com/janisp123/idle_game/actions/runs/44895472306) passed after an initial outdated regression assertion was corrected. Main [Pages workflow #79](https://github.com/janisp123/idle_game/actions/runs/44895513098) passed validation and publishing. Public `/play/` returned HTTP 200 and served `20261121-ingredient-crafting1`; this verifies deployed HTML, not exhaustive playtesting.
- **Still incomplete:** No actual combat, encounter wounds/risks, combat-stat gating or calibrated rarity balance. GAME-006 stays PARTIAL. GAME-004 and GAME-009 remain deferred/blocked.

## 2026-11-21 — Forty-skill UI, chronicle-only returns and Pages recovery (chat)

- **UI-002:** [PR #46](https://github.com/janisp123/idle_game/pull/46) merged mobile-first nested activity navigation with category Back controls and empty Clan/Other placeholders.
- **Offline return UI:** [PR #47](https://github.com/janisp123/idle_game/pull/47) removed the duplicated welcome-back popup; loot appears in Chronicle instead.
- **GAME-008:** [PR #48](https://github.com/janisp123/idle_game/pull/48), main commit `d4344a602e17ee1a78ae9806bbf59a9052cd42db`, merged 20 training/tavern XP-only actions, 40 independent skill tracks and a skull crest. New training/leisure art is **not** complete; those actions reuse existing paintings.
- **Design only:** [PRs #49–#51](https://github.com/janisp123/idle_game/pulls?q=is%3Apr+is%3Aclosed+49+50+51) recorded one-character unlimited mastery and reversible cumulative Human/Undead ritual decisions; no race mechanics were implemented.
- **Pages incident:** [PR #52](https://github.com/janisp123/idle_game/pull/52), main `e09a30b84ae77104832f298e953ae0c503db3e32`, added a 20-second artifact-indexing delay and documented the first-run zero-artifact / same-run retry duplicate-artifact failures. This delay is mitigation, not proven root-cause repair.
- **Verified live:** [main website workflow #76](https://github.com/janisp123/idle_game/actions/runs/44894015921) passed both validation and deployment. Public `/play/` HTML returned HTTP 200 with the forty-activity version, category markup and skull crest. Actual browser gameplay and save safety were not exhaustively retested.
- **Still partial:** Alchemy, Carpentry, Masonry and Cooking fabricate prototype goods without ingredients; actual encounter combat/risk is absent. GAME-006 remains active. UI-002 and GAME-008 were removed from the active task backlog.

## 2026-11-21 — Owner-approved auto-merge, skill-weighted loot and inventory-limited smelting (chat)

- **Governance:** [PR #42](https://github.com/janisp123/idle_game/pull/42), commit `5a6b1fcd246d166b80a6eb4141f97fd185c85dc5`, recorded AUTO-MERGE-001. Already-agreed PR work may merge automatically after final-head tests, review for conflicts/risk and no remaining owner decisions; the old bare `Continue` remains read-only.
- **GAME-006A:** [PR #43](https://github.com/janisp123/idle_game/pull/43), main commit `4e98d7488795e47ef5b3ea901dc7603f21ab22c6`, added configurable weighted loot to Hunting, Mining, Gathering, Woodcutting and Fishing. Higher skill unlocks additional resource types without separate activity buttons; their shares remain probabilistic. Batch allocation is bounded for decades-long absences, with offline skill levels frozen. Rare goods use new saved inventory keys, with old V2 local saves read safely.
- **GAME-006B:** [PR #44](https://github.com/janisp123/idle_game/pull/44), main commit `7f2c2efa1cb505f076831d0df708560c2844ad74`, added ingredient-consuming Smelting: copper, iron and silver ingots chosen automatically among currently unlocked recipes and real available ores; one ore is consumed per ingot. Optional Protected toggles prevent automatic consumption. No ingredient means no crafted resource or XP. No timers or cycle rates reintroduced.
- **Validation:** Both PR-head website and protocol CI checks **passed** for #43 and #44. Main workflow for `7f2c2efa1cb505f076831d0df708560c2844ad74` completed successfully, including **GitHub Pages publication** (run `44885082719`). Engine regressions test tier thresholds, 100-year offline batch, protection, smelting depletion and saved-state compatibility. UI smoke tests exercise inventory resource protection and time-free displays.
- **Remaining limitations:** Rarity calculations use a bounded binomial approximation on large offline batches; these are provisional balance weights, not calibrated drop rates. Loot from harder hunting encounters is placeholder spoils only; no actual combat, wounds or guards. Alchemy, carpentry, masonry and cooking still use prototype outputs without input consumption; this is tracked by GAME-006. Zone travel and task queue remain GAME-004.


## 2026-11-21 — Twenty activities, skill progression, artwork and timer-free play (chat)

- **Merged:** [PR #40](https://github.com/janisp123/idle_game/pull/40), main commit `058bef74b5397b405bbe7f7dfff8ef22b8893972`. The older overlapping [PR #38](https://github.com/janisp123/idle_game/pull/38) and [PR #39](https://github.com/janisp123/idle_game/pull/39) were **closed as superseded, not individually merged**; their functionality and all ten outlaw scenes were integrated into #40 before merging.
- **Implemented (GAME-005, GAME-007, UI-001):** Ten honest and ten outlaw activities, each with an original self-hosted WebP scene and its own skill XP/level. Player has an editable name and no character-wide level. Former V1 saves migrate without losing inventory, active work, or historical XP (unattributed XP retained invisibly). Uncapped offline rewards still settle under frozen effective skill levels; skill level-ups activate on return.
- **Interface:** Activity menus show obtainable resources and skill levels but **no durations**. The active task uses an unlabeled visual progress bar; no countdown, per-action rate, time-worked record, testing time controls or elapsed-time return report. Return reports only display the gathered resources.
- **Verification:** On the final PR #40 head `a231c95fd413dd273b8024ef320ee3db10cd4607`, **Project Protocol Preflight** and **Idle Game website** both passed. The website workflow ran `node --check`, 20-activity engine regression tests and a browser-UI smoke test; the site validator checked all 20 WebP assets. Main readback confirmed 20 activity declarations, independent skills and no time-related UI references.
- **Remaining:** Loot and encounter rarity probability tables, ingredient-consuming smelting/crafting, guard/risk simulation and five-minute zone travel/5-task queue are **not implemented**. Live GitHub Pages publication had not been independently verified at the time of this record.

## 2026-11-21 — Earlier game and visual work already in main

- **Verified source:** Original grimdark interface, static scene paintings, landing-page hero and 10 foundational long work cycles were present on `main` before PR #40. PR #35 introduced the full work cycles and 10 base activities; PR #37 integrated the first 10 approved WebP scenes. SITE-003's existing painted landing-page gate is validated by the website checker. Earlier active task entries GAME-002, SITE-003 and GAME-003 have therefore been moved out of the active task list.
- **Boundary:** This repository remains an early local-save prototype, not a complete combat, crafting or multiplayer game.


## 2026-11-20 — First playable prototype and public site (chat)

- **Merged:** [PR #20](https://github.com/janisp123/idle_game/pull/20), commit `5ddebb0aaa35a8c30d61970240e95d1b7140f899`.
- **Implemented:** browser-accessible `site/play/` with one character, automatic Hunting (wolves) and Mining (stone), localStorage state, O(1) offline catch-up, return-only character level-ups, original prototype SVG action scenes, basic game UI and a one-day simulation button.
- **Verification:** Pull-request protocol and static-site/Node tests passed. Following merge, main checks and GitHub Pages deployment succeeded. Gameplay has not had exhaustive cross-device, balance or security testing; no real wolf combat, accounts or server state yet.
- **Limitation:** GAME-001 remains an early prototype, not a finished RPG.


This is a record of **merged repository work**, not a promise that game mechanics are implemented. The playable browser prototype exists, but the complete planned game has **not** been built. Current approved tasks remain exclusively in [TD_LIST.md](TD_LIST.md).

## 2026-11-20 — Public landing page and automatic deployment (chat)

- **Merged:** [PR #15](https://github.com/janisp123/idle_game/pull/15), main commit `6e03f0dd939063ddb021dd86a5fc57f2058b223a`.
- **Files:** `site/index.html`, `site/styles.css`, `site/favicon.svg`, `tools/check_pages_site.py`, `.github/workflows/pages.yml`, `README.md`.
- **Verification:** PR website and project-protocol checks both passed; main GitHub Pages deployment [completed successfully](https://github.com/janisp123/idle_game/actions/runs/44787499595). Website: https://janisp123.github.io/idle_game/.
- **Scope:** presentation of the project's vision and library only; not a running game.

## 2026-11-20 — Offline design correction and research handoff (documentation)

- **Merged:** [PR #14](https://github.com/janisp123/idle_game/pull/14), commit `754a82fa45d3a639cac5fdc29c936d782950c929`. Recorded owner decision OFF-001: offline XP/rewards accumulate using the **frozen logout build**; level, skill and equipment effectiveness changes apply on return.
- **Merged:** [PR #13](https://github.com/janisp123/idle_game/pull/13), commit `9d1106fd0630115fda7d4d5594795f4a009a84db`. Narrowed the reading path for future combat/offline work to concise handoffs and relevant library entries.
- **Merged:** [PR #10](https://github.com/janisp123/idle_game/pull/10), [PR #11](https://github.com/janisp123/idle_game/pull/11) and [PR #12](https://github.com/janisp123/idle_game/pull/12). Consolidated implementation research for isolated combat rules, timing, offline-combat estimation alternatives and verification plans.
- **Evidence boundary:** research and design notes only; no game simulator, engine, performance benchmark or calibrated offline estimator was delivered.

## 2026-11-20 — Library, licensing and brainstorm organization (documentation)

- **Merged:** [PR #5](https://github.com/janisp123/idle_game/pull/5), commit `310e25355410975246df4bbdc842784606225c3c`: independently authored idempotent reward settlement guide.
- **Merged:** [PR #6](https://github.com/janisp123/idle_game/pull/6), commit `3634dea3e8c9b222d0d4dce020620f712818a553`: reorganized the brainstorm by topic, with environmental combat notes.
- **License history:** [PR #7](https://github.com/janisp123/idle_game/pull/7) and [PR #8](https://github.com/janisp123/idle_game/pull/8) experimented with restrictive license terms. **Those decisions were superseded** by [PR #9](https://github.com/janisp123/idle_game/pull/9), commit `d26cc4194480499a84cb8ed8cc90a1d98440d4b1`. Current license: standard **MIT**; see [DECISIONS.md](DECISIONS.md) LIC-002 and [LICENSE.md](../LICENSE.md).

## 2026-11-19 — Project and engineering library established (documentation)

- **Merged:** [PR #1](https://github.com/janisp123/idle_game/pull/1) and [PR #2](https://github.com/janisp123/idle_game/pull/2): initial game brainstorming and engineering research notes.
- **Merged:** [PR #3](https://github.com/janisp123/idle_game/pull/3), commit `6b3648b6d9bc12ae6c8463869cfb292781b33d89`: set up the repository's two purposes—an original game concept and an independently written public engineering library.
- **Merged:** [PR #4](https://github.com/janisp123/idle_game/pull/4), commit `1fbfc90ffb02bf338462557f743dd982a6be4441`: time-safe offline simulation and resource-boundary research article.
- **Scope:** documentation/research, not tested gameplay implementation.

## 2026-11-18 — Owner command convention for cross-agent resumes (chat; documentation only)

Added **continue** (read/plan/ask approval), **continue and implement** (resume only within previously approved scope) and **check status** (read-only), and recorded PRO-004. New projects inherit the same rule. No application code or release work is included.

---

When future work is **actually merged and verified**, append its PR/commit, exact files, check results (PASS/FAIL/NOT RUN), scope and any unresolved limitation. Do not label documentation research as tested gameplay.


Stage 3c verified all seven workflows at e5b5158. Stage 4 candidate: public manager now initializes seven-character group and migrates prior saves after settling old elapsed time; old equipment/history retained separately, new classes start at Lv1. Foldable Battle Group editor, draft race/main class until specialization selection, three stances, no manual gear controls, role icons and class levels in arena, one-second verdict display, class XP and paid equipment view, group analytics (environment/class/race/role/stance, all/latest, legacy history separately), alpha max selected class mastery and expertise only. Browser smoke updated to real seven-slot route, selections, gear, verdict and analytics, legacy route tests preserved. CI pending. No merge/deploy. Next verify browser and endgame-only balancing; rank offline freeze, grade brackets, migration class reset, provisional race/class/gear balance remain limitations.


Owner clarification: no dropdowns on mobile; public manager uses buttons for all race, main class, specialization and stance selections. All have 44px minimum tap targets, selected-state aria-pressed, role/race icons where useful. Race/main class browsing remains a draft; only specialization click commits. Static check restores button-only constraint; Chromium asserts zero dropdowns and no class change until specialization chosen. Unreleased branch only; tests pending.


BUTTONS-001 approved by Owner; persistent AGENTS.md and DECISIONS.md rule added. Head f52df03: six workflows successful, static check and 153 Node tests passed; website run 45974430597 failed Chromium at simultaneous Fighting/work XP after first 10-second battle. One-second loss recovery can defer the full 10-second Fighting XP cycle; regression now asserts exact first and second completed bouts and both skill lanes after 20 seconds. Also fixed stale closures in reused choice buttons; assert Orc→Human→Orc browsing without mutation before specialization. Final mobile/desktop CI and max-only endgame balance still pending. No deploy.


Stage 4 and BUTTONS-001 verified at 33258d6: all seven workflows successful; website run 45975411685 static checks, 153 Node tests, 390px and 1440px Chromium passed (seven member route, class buttons, committed 10-second verdict, analytics). Max default-group diagnostic seed20261127 513 bouts, 272W/239L/2D, 3522 coins in 5130000ms, 256 repeated schedule indices. No merge: broader seven-class composition balance remains release gate. Stage 5 first max-only sweep: 31 single-class substitutions in role-matched default roster, plus default/role stacks and alternate stance compositions, independent max clone enemies; all five terrains, two independent seed sets, paired orientation, actual resolver and real S Masterwork full mastery. Save raw outcome tables from CI before interpreting; candidate test not a claim of balance. No lower-grade tuning.


Candidate implementation: arenaOnly save mode uses single combat settlement lane and full productive Fighting attribute effort; no managerWork/overlap or materials, no material claims; only Fighting auto-levels, existing class/stance/Teamwork/gear rules unchanged. Old historical noncombat skill levels/effort retained to avoid erasing stats but frozen and hidden; materials retired without conversion. Prior manager save enters arena-only before new elapsed settlement, legacy source retained. Public Activities/Resources panels removed, shared attribute readout replaces obsolete individual weapon stats, landing/README copy updated. Legacy noncombat code remains only for old regression fixtures; no public access. New node and real browser tests validate no noncombat gains, frozen bout and cap. CI pending. No merge/deploy yet.


First candidate website run 45979500022 failed the landing-copy contract (missing existing progression-cap explanation). Restored exact warning without bringing back noncombat activities. Fresh CI required.


## 2026-11-27 — ARENA-ONLY-001 DONE

PR #199 final head cffe1be all seven checks; website 45980441183 158 tests/mobile/desktop; merged 1c9e7f5 and Pages 45981143856 success. Combat-only economy and Git cleanup shipped.


GROUP-COUNTERS-001 candidate v2: centered frontline/backline formations, tank shield arrow interception within two tiles up to twice per round, stronger actual arrow blocks and guarded arrow damage reduction, magic bypasses shield/parry and pressures tanks, mobile melee closes faster/pressures casters, no free recovery kiting, healer/support attack tradeoff and 2-round recipient heal window. All candidate coefficients centralized in group-counter-rules.mjs. New group sessions v2; old sessions explicitly resolve v1, transition only at completed foreground boundary, no paid cursor loss. Legacy nonclass duels unchanged. 5040 comparable max-only screen plus 840 direct paired role/terrain battles; functional checks for arrow intercept, block, magic bypass and healer access. Pending CI; no claim of balance or release.


First candidate 0ff3206 verified website 45982905013 (161 tests, real Chromium 390/1440), raw PR comment 7216036032; reproducible [report](mechanics/GROUP_COUNTER_SCREEN_20261127.md). 5040 clone bouts + 840 direct role battles. Archer stack 35/120 vs old 115/120, tanks 40/40 vs archers, mages 40/40 vs tanks; summoner stack 86W/33L/1D, mage 78/120, default49/120. First pass not balanced/merged. Follow-up candidate: slight relief for shielded-arrow unblocked hits, summoner hybrid damage cost, close-range spell aim penalty, preference for reachable counter-targets instead of unreachable focus, central three-lane bridge movement choke (not forced composition), role help in class editor, preview key includes rule version, frozen v1 513-bout golden test. Re-run same max-only cohort/matrix; no lower-tier tuning. Candidate v2 still unreleased.


CLASS-TERRAIN-001 owner extension: terrain should create pronounced situational advantages, not flat equal performance. All 31 class guides now have independent 44px info buttons, registry-derived weapon/armour/cooldown, actual signature action, strengths/weaknesses and terrain preferences. Read-only dialog, no selection or spend. Browser tests browse all 31. Guide is tactical intent, not guaranteed outcome; terrain tuning follows. Prior a7c78c5 website passed 162 tests + browser, results saved PR #200 comment 7216385585; ranged 14/24 open, 2/24 gatehouse; summoner 43/120. Separate sensitivity failed outdated function-signature assertion; fix follows. Pending checks.


Terrain candidate: explicit bow impact/aim penalties in ruins and especially gatehouse; straight narrow bridge remains favorable to clear-line bow shots; dagger close-terrain bonus and padded/leather versus plate matchup, symmetric and applied only to new tactical rules. Added 1080 paired max-only direct dagger-versus-bow/mage/tank battles across five arenas. Fixed legacy symmetry audit's stale source signature match; no test acceptance weakened. 5880 existing max-only matches rerun as well. All class guides and effects are intended tactical identities pending validation, not guaranteed outcomes. No merge yet.


## 2026-11-27 — Interlude class identity research

Owner requested research of all original Interlude classes. [31-class identity report](mechanics/INTERLUDE_CLASS_IDENTITIES_20261127.md) maps all original classes to our specializations, records individual skill evidence, our fixed kit, proposed identity, matchups, preferred and adverse terrain, implementation gaps and test plan. Research-only; proposals not implemented. Candidate 04f3acf all seven CI passed (163 tests, all info dialogs on mobile/desktop), 6960 max-only matches; raw PR #200 comment 7216640854. Archers 14/24 open, 0/24 gatehouse; Trickblade 2/24 vs Longshot open, 24/24 gatehouse, but 24/24 vs Oathkeeper both. Need genuine tank counter and differentiated class mechanics before balance approval; no merge yet.


CLASS-KITS-001 pilot candidate: ten immutable class kits, distinct conditional traits, two independent cooldowns, real action budget and shared strike/target/movement/heal/status policy. V3 only; explicit v1 and v2 historical golden payouts retained. Other 21 classes still use old one-signature action. Candidate dagger correction uses intact plate and shield mitigation rather than changing old rule values; actual pilot coefficients provisional. Added max-only real trace cooldown/action/HP/determinism checks; further family screen and UI update pending. No merge/deploy.


## 2026-11-27 — RANGE-GEOMETRY-001 candidate

RANGE-GEOMETRY-001 — owner approved geometry and movement first 2026-11-27. V5 confirmed matched ranged wins 55/120 open, 9/120 bridge, 0/120 ruins, 8/120 courtyard, 10/120 gatehouse. V4 open 90/120 and bridge 97/120, evidence from actual trace run 46013777393 on #210; v5 first DPS round mean open 5.00 ranged vs 4.34 melee; bridge 5.00 vs 4.00; 115/120 open and 120/120 bridge timeout. Candidate v6: open front separation 4, bridge 3 (previous 2), bow reach 6/5, spell reach 5/4 for damage roles; real grid extends and bridge center restriction spans gap; close terrains retain dimensions/ranges. Balanced/defensive archers may spend a ready action on limited retreat in open field if adjacent melee threatens and mobility permits; no free recovery movement. Remove explicit melee tie-preference for buffs. Tank/healer priority remains, no damage/HP/economy changes. Arena v6 only; raids retain tested v5 for now. Prior frozen v1–v5 preserved. All coefficients provisional. 1200 matched v5/v6 and 2700 broad v6 simulations; tests pending. Compare before release; not a claim that balance is fixed.


## 2026-11-27 — INTERLUDE-CONTROL-001 candidate

INTERLUDE-CONTROL-001 — Owner approved trying skill-identity changes and tests. Main 938ffc8: v6 geometry merged #211, 194/194 and seven CI checks. V7 public arena candidate, two active skills retained, v1–v6 frozen rules preserved; raids stay v5 until separate calibration. New action-consuming non-damaging tactical utility may target threats other than tank (direct damaging attacks still tank-first). Distinct root/slow/stun/paralysis/sleep/silence, Gloom magic vulnerability, antiheal, physical vulnerability, dispel and cleanse; shared hard/movement immunity, no refresh while active, CON/MEN resistance, sleep breaks on damage. Three archers receive Stunning Shot (control-only abstraction); Gravebinder Gloom + antiheal and Anchor; Bloodsage root and melee lifesteal through heal; Runesage root, Wellspring cleanse, others selective revised abilities. Not literal retail skill costs/rates, no mana, no extra actors. All 31 retain two abilities, several existing kits unchanged; class UI shows candidate names; raid legacy kit differences remain. 1200 matched v6/v7 and 2700 v7 broad bouts plus existing 3900 geometry comparison; diagnostic coverage, not universal balance guarantee. Pending CI.


## 2026-11-27 — EIGHT-ARENAS-001 candidate

EIGHT-ARENAS-001 — Owner approved eight distinct environments and max-only tests 2026-11-27. Baseline f621853: v7 control merged #213, 197 tests and all seven CI workflows passed. V8 public arena only; legacy five-zone pool and frozen v1–v7 seed selection retained, raids v5 unchanged. Dense Forest: short sightlines, cover, symmetric blocked central tree tiles, spell reach 3 vs bow 2. Grand Hall: compact three-lane initial ranks, short approach, high clearance, larger natural opportunities for splash and support. Marshland: start separation 3, bow/spell reach 4, approach threshold 3, plate movement ×.60 and leather ×.85 vs padded, one retreat. No new class damage/heal bonuses, new persistent resources, payout or fight cadence changes. New zones enter same terrain selection system and group analytics. Numeric geometry provisional; favorable compositions are hypotheses. Test 16 fixed compositions (10 prior stacks/mixed plus 6 specialized cores), three mirrored seeds per pair, 5760 new bouts; existing historical screens remain; explicit v7 replay and analytics/selection checks. Await actual results and final CI.


## 2026-11-27 — CLASS-MASTERY-002 candidate

CLASS-MASTERY-002 — Owner approved 50% novice to 100% level-50 class skill power, stronger debuff application with mastery, capped control durations. V9 public arena candidate preserves v8 eight-zone selection and prior frozen versions; raids still v5. Existing mastery-scaled damage, healing, buffs, guard and passive bonuses use new linear curve; class-origin status success multiplies normal resistance-adjusted success by skill strength using same single RNG draw; antiheal and physical/magic vulnerability magnitude also scale by caster mastery. Dreadguard passive weaken scales. Base attacks, ordinary weapon bleed/stagger resistance, cooldowns, hard control duration/immunity, XP/economy and geometry unchanged. Some fixed class identity passives and binary utility remain fixed (e.g. cleanse/retreat); do not imply every passive doubles. Level-50 mechanics intended exactly equal v8, explicit 240 real max paired parity checks across all eight zones, low-level functional tests only (not balance tuning). V8 #214 merged 3d404f1, all seven workflows, 200 tests/Chromium, 5760 max bouts completed. Earlier stance PR #215 independently rebased to v8 and rechecking. Pending final CI.


## 2026-11-27 — ARENA-ELIMINATION-001 candidate

ARENA-ELIMINATION-001 — Owner approved remove HP-fraction decisions, continue internal rounds until one team is eliminated while keeping the ten-second arena cadence. V10 keeps v9 skills, stances, eight environments, damage, healing, economy and saved historical v1–v9 rules unchanged. A deterministic 1024-round computational safety ceiling returns an unresolved draw (reason simulation_limit), never HP-based victory; it is not proof of a true stalemate. Raids retain their existing v5 timing/timeout. First 32 rounds must match v9 exactly, 3840 mirrored max-only matchup samples per version across all eight zones/16 previous compositions; track outcome changes, unresolved, median/p95/max rounds and actual knockouts. Runtime performance, browser and offline settlement require validation. No sudden-death damage/healing changes. Pending tests.


ALPHA-CLAN-001 update (owner 2026-11-27): automatic donation of every tenth positive whole-coin arena reward after enrollment. No manual donation or daily cap; replaces the candidate 100-coin donation. Zero payouts, defeats, raid prizes, prior wallet and developer grants excluded. Persist reward cursor; apply before equipment spending and keep gross combat analytics, net wallet, and contribution report. Academy costs/bonus remain provisional. Offline settlement uses the same bounded exact fractional payout calculation. First candidate passed 210 unit tests but browser script had duplicate clan variable; corrected. New CI pending.


CLAN-BUILDINGS-001 (owner approved plan #224): candidate replaces temporary Academy with five level-zero buildings, automatic 480-day minimum construction, member capacity, rotating Armoury/Portal bonuses, Bank and Fighting XP, weekly local signup and sequential actual simulated sorties carrying enemy HP across groups. Alpha uses snapshot at registration (server cutoff snapshot later); synthetic allies are based on player progression, no shared data. Personal raid integration, cost/difficulty calibration and independent full 50-tier balance simulation remain pending. Candidate cost = base × target level² (50 Barracks/Bank/Training, 20 Armoury); no measured affordability yet. Cache repair import map incorporated with additional aliases. Tests pending.

CLAN-BUILDINGS-001: added 730-day economy and 50-tier raid diagnostic harness; final candidate CI and calibration pending.


TOWER-001 STARTED (Owner 2026-11-28): implement Endless Tower as permanent raid qualification path, floors 10/20/30/40/50 unlock existing bosses, beyond 50 endless. Preserve earned raid blessings and already completed/active raid access. No separate currencies/gear. Separate branch from unmerged STAFF-001, which must be reconciled before its release. Baseline deba3ac; next implement deterministic floor attempts and raid gating.

TOWER-001 candidate PR #228: permanent sequential tower floors; clear thresholds unlock current personal raids; no additional boss catalog or currency. Individual attempts use existing 10-second group cadence and V10 elimination with fixed deterministic floor opponents; manual next attempt/retry, arena resumes after completion, first-clear coins = 5 × floor. Provisional grade bracket (one per seven floors, capped S) and enemy HP/damage multiplier .35+.021×floor; no numerical balance claim. Legacy access derived from existing successful raid evidence, active blessing/attempt; no invented floor clears. CI and staff branch reconciliation pending.


RECRUITMENT-001 STARTED (Owner 2026-11-28): visible seven slots, Fighting levels 1/5/10/15/20/25/30, independent character level 20 specialization unlock, no locked practice, matching enemy counts and unlock rules. Balance exclusively maxed 7v7; early stages functional checks only. Finite progression, optional post-cap competition, no prestige. Baseline ee6fb5a. Branch feature/character-unlocks.

RECRUITMENT-001 candidate #229: all public saves restart in the new recruitment epoch; legacy simulation fixtures remain available internally only. Basic profession uses first existing class as internal equipment/stat adapter without class kit/passive, independent character XP uses existing mastery schedule and activation boundary; adapter's earned class practice retained. Arena and tower enemies match frozen roster size and unlock specialist kit at enemy class level 20. Fixed seven-enemy personal and clan raid encounters require all seven recruits; no change to boss catalog or existing raid replay. Alpha max stats unlocks recruits and specialization. Endgame calibration exclusively full maxed 7v7, no prestige or power ceiling extension. CI pending.

RECRUITMENT-001 owner clarification (2026-11-28): wipe existing alpha player progress, no grandfathering. Public route uses manager-v2 save and clock keys; old manager/prototype saves and clocks are not migrated and are removed locally after the new valid save commits. Preserve unrelated site storage, source/history and internal historical regression fixtures. Reset occurs when updated game loads on each device; no central player database exists. Browser smoke verifies retired-key cleanup and fresh 1v1. Validation pending.


SPECIALIZATION-LOCK-UI-001 STARTED (Owner, 2026-11-28): visually neutral grey locked specialization controls, explicit level 20 label, no active highlight while locked, preserve info buttons and functional progression. Verify existing deployed recruitment and add Chromium checks. No additional save reset. Baseline 09a38a4.

SPECIALIZATION-LOCK-UI-001: baseline #229 (09a38a4) merged after seven passing workflows. Live Pages HTTP 200 and rendered initial Fighting Lv 1, Knight vs Knight, six locked slot labels, local clan zero treasury and tower floor zero verified with uncached browser-rendered scrape of /play/?v=09a38a4-verification. Previous head f722e9e had 220/220 unit tests and Chromium 390/1440px success; final head 4556b36 all seven workflows success. Full natural progression duration and numerical balance not verified. PR #230 removes gold selected highlight and greys locked specialization controls, adds per-button Unlock Lv 20 label and keeps info guides accessible. Browser smoke covers grey CSS/disabled/no selection at level 1, level 20 fixture, actual unlocked choice persisted and unchanged reset epoch. CI pending.


STAGED-RECRUITMENT-001 — Owner approved 2026-11-28: race only at character 1–19; main class at 20; specialization at 30. Same gates for arena and tower rivals, matched per frozen character level; prior frozen snapshots retain old behavior. Fixed racial starter adapters: Human Knight, Elf Knight, Dark Elf Knight, Orc Raider, Dwarf Scavenger; no specialist kit below 30. Keep all previously earned class records, normalize active selection when needed, no new reset. Max-level combat formulas untouched; CI and numerical balance pending.


MAIN-CLASS-SKILLS-001 — Owner approved 2026-11-28: each main class has one automatic basic skill at individual levels 20–29, replaced by full specialization kit at 30. 13 immutable skill definitions, shared cooldown scheduler/action budget, no separate skill points or new endgame mechanics. Basic strikes use fixed modest attack multipliers; support/guard/heal use existing scaled effects. Initial names, coefficients and five-round cooldown provisional, not numerical balance acceptance. UI displays name/description; symmetric arena/tower snapshots and raid players, no skill on earlier frozen legacy snapshots. Added registry/stage and real combat trace tests. CI pending.


STABILIZATION-001 STARTED (Owner 2026-11-28): #231 merged 9624c14; final head 25f8f7f seven workflows PASS, 223 tests and mobile/desktop Chromium. Live page HTTP 200 still shows previous level-20 gate at observation; deployment pending. [Initial source audit](mechanics/STABILIZATION_AUDIT_20261128.md) records ten findings and whole-system matrix; no gameplay edits or new simulation/profiling claims. Next: full repo dependency/asset inventory, performance baseline and P0 finite progression and stage-skill correctness checks.

## 2026-11-30 — MEMORY-001 STARTED (chat)

Owner approved shared memory upgrade; baseline c28ec9531aa26d978d0ce02d2f76e8ebea6ec201. Documentation-only candidate; corrected current PR pointers using GitHub metadata, previous checkpoint retained at exact revision. No game code, data or release changes. Tests NOT RUN at start.
