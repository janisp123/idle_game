# Queen Ant: first shared World Boss

**Status:** Alpha implementation in draft PR #317. Nothing here enables the boss in production.

![Queen Ant design: a purple spider-shaped raid icon on a 3×3 board](queen-ant-preview.svg)

## Reading a finished attack

An attack finishes when the Queen falls, the team falls, or the 24-round limit expires. The server applies damage once. The [fight display](../../site/play/world-boss-view.mjs) plays the recorded board and shows the reason for the stop and damage credited. Replay uses that board without sending another attack. On refresh, a change of account, spawn, reset boundary or daily result invalidates the displayed fight.

## Owner requirements

- One shared Queen Ant, drawn as a spider in a distinct purple raid color. The boss occupies a 3×3 tile footprint in the graphical fight, not nine separately targetable units. She moves and attacks at melee distance from the edge of that footprint.
- Each verified account can attack once per UTC day while the boss is alive. Each attempt is one player’s party versus the boss. Show own damage, shared HP, and next eligibility. Preserve remaining HP across days and restarts, with no expiry, healing or regeneration. One player can defeat her over repeated days.
- Initial maximum HP is roughly 50 typical attacks, not a headcount gate. Use 50 times median damage from representative alpha parties on fixed seeds, record the inputs and resulting HP before the launch. Tune encounter strength and maximum HP only between spawns.
- On defeat, everyone who dealt positive damage receives exactly 500 coins, once, regardless of damage or final hit. No ranking bonus, buffs, paid retries or automatic respawn in this release. Future bosses should reuse the same raid protocol and data model.

## Meaningful launch trade-off

Normal cross-device saves contain player-submitted progression snapshots. Do not copy their level, gear or reported damage into a public shared fight as if server-verified. The owner chose standard stats. The raid converts the active party to its role profiles in roster order. Characters retain their formation order and role, but the raid uses none of the normal gear bonuses, progression numbers or specializations’ unique ability effects. If real levels and gear must count, design server-verified progression first. A browser-only implementation is not a shared boss.

## Implementation boundary

1. Reuse the Arena’s board with a separate bounded raid resolver on a frozen encounter revision. The resolver handles the 3×3 boss footprint in movement, occupancy and melee adjacency. Server chooses and freezes the encounter seed; reports only server-calculated damage and graphical frames. Boss HP cannot rise between player attacks. Do not pay rewards in the browser or trust a submitted damage number.
2. Add isolated, additive PostgreSQL state: spawn, attempts and reward grants. Lock the spawn row when committing a result, enforce unique spawn/account/day and spawn/account/reward; use a stable attempt receipt so retries cannot hit or pay twice. Credit only damage actually applied before the boss dies. Keep email and private account identifiers out of public responses.
3. On the next account save load, issue earned rewards exactly once against the coin save using its existing revision guard. Old or concurrent saves cannot overwrite a grant. Do not change other coins, progression or login behavior. Keep the start switch off until the protected database rollout passes.
4. Verify one focused combat/board test and a disposable database flow covering two simultaneous attempts by one account, different players on the same boss, next-day solo progress, a restart, a finishing race and exactly-once payouts. Screen-reader and mobile UI should identify 3×3 boss, shared health and daily eligibility. Rollback disables new attacks; existing receipts stay intact.


## Initial balance evidence

The reference run uses fixed seeds 0–19 per party and 20,000 provisional starting/max HP (enough not to cap any sampled damage). Median damage for 3/5/7 active slots was 485 / 1,600.5 / 1,975.5, respectively. Overall median: 1,600.5 across 60 attempts. Spawn HP: **80,025**. This is roughly 50 attempts at the reference median, not a requirement for 50 distinct people. New accounts and small parties will usually take longer.

Party samples, in spawn order:
- Tank, melee, ranged
- Tank, ranged, healer, mage, melee
- Tank, melee, healer, ranged, mage, summoner, support

To reproduce, import `vigil_lab.world_boss_combat.attack` from the account lab, run each roster with `attack(roster, seed, 20000, 20000)` and take the median of returned `damage` values.

## First launch

The schema migration is additive. Release it via the guarded account/database route while the feature is disabled. A successful migration does not spawn anything. When separately authorized, enable the narrow feature switch in the public account service and invoke its one-time spawn command. Do not reset a partially fought or defeated instance on retry. Rolling back must disable new attacks without deleting receipt/reward history. The static-only release path cannot ship the new server tables and endpoint.
