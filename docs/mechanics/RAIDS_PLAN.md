# RAID-001 — Five raid encounters and blessings

## Personal raid pursuit and frozen attempts

[New attempts](../../site/play/raid-session.mjs) currently default to personal raid version 1 while a rollback-compatible release is established. The game still replays and settles saved version 2 attempts with their original rules, independently of group combat rule 5. The pursuit changes below apply to version 2. A team-focus fighter on **either side**, except a healer, counts each turn that reaches the out-of-range approach step without a taunt. An approach counts even when terrain or another fighter prevents a step. Changing targets does not clear the count.

After [two approaches](../../site/play/raid-rules.mjs), the next eligible [focus choice](../../site/play/team-focus.mjs) ranks reachable foes by the shortest route to a legal attack. Ties use the original focus priorities. A live taunt still takes precedence and disrupted focus still falls back to normal targeting. The counter resets when the actor chooses a target it can strike with its active weapon and recovery is zero. It need not land a hit. Movement, range, cooldowns and the round limit still apply.

The [resolver](../../site/play/team-combat.mjs) reconstructs these counters from the frozen fight. Version 1 saves retain the original focus order for playback, timing and settlement. Neither version changes the payout contract. Empty rounds keep the last known board until another event occurs. See the [resume tests](../../tools/test_raid_resume.mjs) and [team tests](../../tools/test_team_instincts.mjs).

## Display timing

The [shared foreground clock](../../site/play/arena-display.mjs) samples every 500 ms. Arena selects one index in the active part of the bout. [Personal raids](../../site/play/raid-view.mjs) use the same proportional cursor over groups of recorded actions inside each saved five-second round. Distinct sources can act together. Repeat impacts from one source start another group. An empty round holds the board. The view indicates when the round has no remaining attacks or heals.

[Queen Ant](../../site/play/world-boss-view.mjs) groups the already settled receipt by ascending party slots and the Queen's turn. A sparse group keeps its shorter original time budget. Damage and healing keep their recorded amounts and order for each participant. An independent cue can appear while a different fighter waits to finish moving. Neither mode creates movement arrows.

The [raid display](../../site/play/raid-playback.mjs) separates successive one-cell movement starts by at least 750 ms per fighter. Independent steps share a frame. The board keeps its 180 ms transition and honors reduced motion. A fresh activation restores positions quietly. The final Queen Ant cue clears after a foreground sample. Playback cannot change the saved duration, settlement or rewards. See [timing tests](../../tools/test_raid_board.mjs) and [browser measurements](../../tools/raid_motion_browser.py).

## Original proposal

Approved by owner 2026-11-27. Baseline 6050f9a9147f4bb6dbd8b5ab220cd9e5f62d8ebf (#206; 181 tests, all seven checks passed). Existing arena and class/attribute rules retained. No extra currencies, mana, manual combat or extra player slots.

## Confirmed requirements
Raids levels 10, 20, 30, 40, 50, named boss plus six fixed named minions using visible weapon icons, different physical/magic/melee/ranged resistances; no total immunity. Target approximately five minutes for a well-prepared appropriate team. Each victory grants coins and +10% Fighting XP for 24 hours; higher tiers add damage and defence up to 10%. Only one active blessing; same level refreshes, higher replaces, lower cannot replace or refresh a higher active blessing. Defeat does not award coins or blessings. Manually initiate, automatically fight, automatically resume arena.

## Staged implementation
1. Catalog and actual group resolver extension; fixed 120-round raid limit at 2.5 seconds/round (300s maximum), no timeout victories. Boss/crew tuning values provisional, real kit abilities and individual stat profiles. Normal arena unchanged; no UI or live rewards yet. Run max build initial diagnostic; save actual raw results and adjust boss HP/damage and minion strength from appropriately geared same-level teams, not just max team.
2. Frozen persisted raid attempt, seed, player snapshots, rules version, start/end and one-time payout. Settle preceding arena before raid; pause arena clock during encounter, finish on reload even if offline, resume arena once. No double rewards, no XP farm while raiding. Preserve existing paid arena cursor and rank. Class changes affect subsequent fights only; no free reroll. Use same save lock and single storage commit. No new save key.
3. Integrate 24h blessing into actual arena XP before cap probes; split offline interval at expiry without auto-claiming intermediate levels, and freeze damage/defence at existing completed-bout boundaries. Avoid duplicate rounding or bonuses. Show current buff, expiry, coins in progress reports. Test expiry while absent, lower/same/higher wins, failed raids and reload. Existing v1-v4 historical settlements unchanged unless opt-in bonus is present.
4. Mobile-first arena-like raid screen with boss larger, six minion cards, weapon icons/names/HP, team cards, timer, accessible launch buttons and visible resistances/rewards; no dropdowns. Disable repeat start during encounter. Validate real browser at mobile and desktop.
5. Calibrate with appropriate-grade mixed and counter teams across fixed seeds; report actual durations and success rates, use independent holdouts. Alpha merge tested increments, no final balance promises.

Candidate decisions: coins 200/500/1000/2000/4000; fixed 7 monsters; duration determined by actual rounds, not fake progress. Exact grades, encounter HP/damage/resistance and coin amounts are provisional. Raid rewards are coins and temporary blessing only; no extra attribute or class XP from raid itself in this first design. Keep one compact rules module and one encounter module, reusing existing combat and save architecture.

## Playable candidate

RAID-001 stage 3 candidate — launch buttons for all five raids, saved deterministic encounter, automatic arena pause/resume, strict knockout and one-time coins/blessing, 24h XP and combat bonus, expiry split, larger boss and six minion cards with actual health and weapon icons; mobile smoke and reward/reload tests. Candidate 2.5-second rounds, 120-round limit. Initial balance screen pending; approximate five-minute appropriate-level wins unverified. CI pending; do not claim deployed.

[Initial max-only raw screen](RAID_INITIAL_SCREEN_20261127.md) — lower raids fast as overlevelled, level 50 timeout. Candidate fix limits incoming boss healing base to unscaled HP, same-grade mixed/counter screen added.

RAID-001 test repair: playable candidate c1afe459 website workflow 46003683324 failed the ten-second XP comparison (rounding/reward-cycle boundary); no merge. Revised test isolates XP-only level 10 blessing across 100s, confirms same coins/analytics, tests level 50 combat bonus separately and save roundtrip/expiry. Corrected numeric CSS selector in browser raid smoke. Buff timer shows hours/minutes. New CI pending.

[Matched-grade raw results](RAID_MATCHED_SCREEN_20261127.md). Candidate 5-second rounds with 120-round/10-minute limit, boss HP factors 9/15/16/15/9; numerical calibration pending.
