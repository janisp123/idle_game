# The Long Vigil — historical checkpoint

Current status (1 January 2027): the account-based version is retired. The [guest archive](https://janisp123.github.io/idle_game/play/) remains playable; new single-hero development moved to [Idle Age](https://idle-age.apps.paegle.dev/). The dated records below describe past development and former service verification, not current work or operating instructions.

## FARM-SLOTS-001 · 29 December 2026 · source candidate

Latest clarification: early Easy/Normal/Hard density 1/2/3 per character; level-20+ zones 2/3/3. Baseline Normal remains 1→2 and 9→18 (nine engine-only, public roster still seven). Preview labels include count and per-kill rewards. One focused 72-combination layout/density check and changed v1/v2/fallback save check passed; bundle c1df68d1a36148ba. [Final density/save semantics](mechanics/MONSTER_FARMING_PLAN.md#zone-density-clarification--29-december-2026). Source only; Work retains review/release/live verification.

Save-gate follow-up to bb3bec3e: existing farm header now advertises reader 2; transactional GET/PUT capability/downgrade checks retain v2 saves against cached v1 writers. Compatible fallback is a build-time pause in farm-default.mjs, retaining v2 state/readers and showing paused status. One focused disposable game case and one account test passed; normal bundle db4fdfa01c3dc825. [Release order, fallback limits and evidence](mechanics/MONSTER_FARMING_PLAN.md#save-compatibility-and-compatible-fallback--29-december-2026). Account app must precede v2 assets; retain compatible app/readers as rollback floor. Work owns release; no deployment/PR/hosted jobs here.

Review follow-up: corrected the last seven-slot equipment lookup for nine-member farm reconfiguration. One focused red/green regression and rebuilt bundle; original tests remain prior evidence. [Account-reader and rollback release gate](mechanics/MONSTER_FARMING_PLAN.md#focused-review-correction-and-release-gate). No authenticated release test or deployment performed.

Codex implements only farming on `codex/farm-two-slots-per-character`, base `077e042a639bba4a08d3bbb581fa642d4eb1b652`; implementation commit `ebf8f5373d138d8658e0d6fd2602adfc98c574ef`. Two monster slots per selected character and saved Easy/Normal/Hard zone difficulty; Normal rewards unchanged. Old farm absence settles with its saved two-monster rules before live adoption. Public party remains seven slots; 9→18 is engine-qualified only. [Compatibility and evidence](mechanics/MONSTER_FARMING_PLAN.md#farm-slots-001--29-december-2026-source-candidate).

PASS locally: 6 new farm cases, 9 existing farm cases, generated bundle, structural protocol check, actual bundled `/play/` at 390px (1→2) and 1440px (7→14), difficulty/zone save and reopen, zero browser runtime errors. No real player data. Source branch push has no hosted trigger; no PR, merge or deployment. Independent exact-head review and coordinated release/live readback remain pending. Next: coordinator reviews this candidate and handles the existing release gates; do not notify a live outcome before deployment verification. Earlier checkpoint entries below are historical navigation.

- **PARTY-DESIGN-001 · Brainstorm only.** [Design notes and open questions](NINE_CHARACTER_PARTY.md). Next discussion covers a concrete nine-slot party and the effect of replacing one support. Production unchanged.

- **VIGIL-CLAN-INACTIVITY-001 · In review.** [#382](https://github.com/janisp123/idle_game/pull/382) on `feat/clan-hourly-eligibility` from 2af63f00. Owner separately approved the [hourly check](mechanics/VIGIL_SHARED_CLANS.md#hourly-inactivity-check) after a successful dry run. Next verify PostgreSQL, the checked release and a fresh status. Requested by Owner, added by cw.
- **VIGIL-PRESENCE-001 · Merged at 2af63f00.** [#381](https://github.com/janisp123/idle_game/pull/381) passed all 60 jobs. The [aggregate online count](mechanics/ONLINE_PLAYERS.md) superseded #271. Release verification was incomplete at this checkpoint.
- **VIGIL-BUFF-ICONS-001 · LIVE (historical).** [#380](https://github.com/janisp123/idle_game/pull/380) was verified on the former account service. Both Arena teams share the icon key.
- **VIGIL-SUPPORT-001 · LIVE (historical).** [#379](https://github.com/janisp123/idle_game/pull/379) verified the [five support effects](mechanics/SUPPORTS.md). The reference sample had 149 capped draws in 10,368 revised fights.
- **VIGIL-SMITH-002 · LIVE (historical).** The #378 release was verified. New [equipment costs](mechanics/RECRUIT_PRICES.md) include 80 coins from D Masterwork to C Poor and 13,500 for the final upgrade. Existing items and receipts were unchanged.
- **VIGIL-PLAYABLE-2500 · HOLD.** [#376](https://github.com/janisp123/idle_game/pull/376) remains a draft. The three recorded starts took 5,318 / 6,314 / 5,304 ms. The current owner direction supersedes the five-second target. Leave times under 10 seconds alone. Aim for under 10 when possible, with a 20-second maximum.
- **VIGIL-CLAN-WARS-001 · LIVE.** [#375](https://github.com/janisp123/idle_game/pull/375) verified on 23 December at e47786b2. Keep the matching app and assets together. [Rules and tests](mechanics/CLAN_WARS.md). Never challenge a real player for a test.

- **VIGIL-CLAN-WARS-001 · Reader.** On eda6b2a1, preserve a signed clan score in the founding account alongside independent player points. The existing founder cannot leave. Move the protected score if ownership transfer is introduced later. Verify this pair before the new writer. No new switches, role grants or schema.
- **#372 live.** Ranked Arena, class paths, equipment and skills verified at eda6b2a1 on 22 December. Preserve the previous time and replay rules.

- **VIGIL-COIN-HISTORY · LIVE.** [#369](https://github.com/janisp123/idle_game/pull/369) merged at `4d1cdc8b`. The ! shows the last ten paid equipment upgrades. Both live build identifiers matched the release.

- **VIGIL-PVP-XP · LIVE.** [#272](https://github.com/janisp123/idle_game/pull/272) verified live at `b5406964`. Public PvP, daily clan XP and Barracks passed the separate activation check. Keep earned member capacity on rollback.

- **VIGIL-PERSONAL-RAID-CLOCK · Merged.** [#366](https://github.com/janisp123/idle_game/pull/366) at b3a2ded2 uses paced timing for new attempts. Keep old saved clocks intact.

- **VIGIL-BASE-CLASS-KITS — LIVE (historical).** The #364 release was verified. Fire Ring, Long Sweep and Blood Pact apply to new Arena fights only. Compatibility with saved encounters was preserved.

- **VIGIL-DEFEAT-VISUAL-001 — LIVE (historical).** The #361 release was verified. The brief fall leaves a labelled corpse and blood for five seconds, below active units and cues, with no change to battle flow.

- **VIGIL-WORLD-END-001 — LIVE (historical).** The #360 release was verified: the shared boss no longer stops new fights at round 24. [#359](https://github.com/janisp123/idle_game/pull/359) established the compatible reader baseline so attempts and credits could be preserved across updates.

- **VIGIL-RAID-MOTION-750 · Merged.** [#357](https://github.com/janisp123/idle_game/pull/357) at bd91dd38 separates movement from damage and healing.

- **2026-12-21, VIGIL-STARTUP-LANTERN-001 — LIVE.** Past service verification passed for [#355](https://github.com/janisp123/idle_game/pull/355) at `0a5163906ab2301b972f477e414b727264c946ee`, including #352–#354. The follow-up Updates copy is pending separately.

- **2026-12-21, Planning tactics reader baseline:** #352 removed the countdown for new Arena, Tower and personal raid fights. Retain the compatible #351 reader for rollback. Older builds cannot reopen the new clock format.

- **2026-12-21, raid release safety:** Before exposing new v2 pursuit attempts, publish and verify a release that continues to create v1 attempts and can replay and settle both saved versions. Keep that exact build as the rollback baseline for a later enablement. This source change is not proof of live publication.

- **2026-12-20, VIGIL-BOSS-PLAY and VIGIL-PLAYABLE-2500** — [PR #347](https://github.com/janisp123/idle_game/pull/347) follows the deployed #346. Check its tested head and release receipt before resuming. Keep the v1 and v2 personal raid readers together. Source and bundle must move together. See [measurements and rebuild instructions](CHANGELOG.md). Current Queen Ant movement and the long-return budget are separate.

- **2026-12-20, VIGIL-PLAYABLE-2500** — [PR #346](https://github.com/janisp123/idle_game/pull/346) tracks the reviewed startup increment and release evidence. Source comparison matched the original replays and payouts. See [measurements](CHANGELOG.md) for the open long-return budget. Reuse verified steps and check the current production revision before resuming. No change to account code or save formats.

- **2026-12-21, VIGIL-UPDATES-001 — PENDING PR.** [#356](https://github.com/janisp123/idle_game/pull/356) on `docs/signed-in-update-notes` adds three notes to the [#348 dialog](https://github.com/janisp123/idle_game/pull/348). [Local evidence](CHANGELOG.md). Next verify the exact head and required checks before the signed account-app release.

- **2026-12-11, VIGIL-STARTUP-LOADING-001 (LIVE):** [PR #339](https://github.com/janisp123/idle_game/pull/339). Signed-in controls stay inactive until the save is restored and the game is ready. Online combat starts after reveal; offline progress and rewards remain on the existing path. Five disposable browser journeys passed. Public health, the exact account app and game release, and startup code were independently verified at 13:03 Riga. No database migration or live timing benchmark.

- **FIGHTER-RACE-XP-001 (MERGED):** [PR #293](https://github.com/janisp123/idle_game/pull/293) keeps existing character levels on the current race. Other races use their own level, XP and last eligible class; all existing class mastery and gear stay intact. A previously frozen bout credits the race that fought. The old runtime can still read the new save; its stale cross-race edit is recovered on the next new-client read without discarding either race record. All 12 focused recruitment tests passed on the first implementation head; the final compatibility guard has its own regression. No combat tuning, backend changes, or resets. Merged at `f15f91523dbb383ce8b7d0877b201c7f3674e6c6`; no fresh standalone live check was performed for this reconciliation.

- **2026-12-07, FIGHTER-UNLOCKS-001:** [PR #291](https://github.com/janisp123/idle_game/pull/291) records the gameplay-only owner request and checks. Stance at individual level 5, main class at 10, specialization still 30. Frozen old battles retain their original rules, and the previous build still reads post-change saves. Check the PR and separate VPS release receipt before claiming live status.

- **VIGIL-PUBLIC-NAME-001 (MERGED):** [PR #281](https://github.com/janisp123/idle_game/pull/281) merged at `64dbc1987576bc0c7f59d259e978e08822d6c77b`. Its old draft description is historical; this audit did not freshly verify the standalone public-name release or database state. Do not repeat its setup from the old backlog.
- **Arena readability (HOLD):** [PR #334](https://github.com/janisp123/idle_game/pull/334) remains draft and nonmergeable against current main. No Arena code was changed. Do not auto-select the stale candidate.
- **Coordination baseline:** [PR #340](https://github.com/janisp123/idle_game/pull/340) merged the documentation-only reconciliation. Do not reopen that work. For a new task, read the numbered entry in the canonical TD and verify any linked PR against GitHub before resuming. Documentation integration did not change `vps-release` or authorize a deployment.

- **Former production service:** the account-based version previously supported guest play and verified accounts. It is now retired; the [guest archive](https://janisp123.github.io/idle_game/play/) is the present playable release.
- **Historical independently verified release (2026-12-11):** [PR #339](https://github.com/janisp123/idle_game/pull/339). The former account service and game release were verified separately; source and publication were tracked independently.
- **Updates checklist (Owner, 2026-12-21).** Include a dated, one-sentence note for each player-visible change in the same planned release whenever practical. Keep the latest ten newest first. Show only verified live changes or changes shipping in that same bundle. Roll back bundled notes with their changes. After release, read back the production build and signed-in Updates list against what shipped. Repository-only work needs no player note, separate release or notification.
- **Release class:** Gameplay-only assets and compatible app updates use their respective checked paths. Do not treat either as authorization for schema, access, account settings, or a new rollout. Existing account/save requirements stay in the local TD and decisions.

[Current tasks](TD_LIST.md) · [Public-safe launch checklist](https://github.com/janisp123/ai-project-template-public/blob/main/docs/NEW_PROJECT_SETUP.md#choose-and-record-the-release-target) · [Previous checkpoint, historical](https://github.com/janisp123/idle_game/blob/30f2a2ac39c3892b83e782aa83d44b95bbcba991/docs/WORK_CHECKPOINT.md)
