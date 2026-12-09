# Queen Ant: first shared World Boss

**Status:** Design and icon preview only. Nothing here enables the boss in production.

![Queen Ant design: a purple spider-shaped raid icon on a 3×3 board](queen-ant-preview.svg)

## Owner requirements

- One shared Queen Ant, drawn as a spider in a distinct purple raid color. The boss occupies a 3×3 tile footprint in the graphical fight, not nine separately targetable units. She moves and attacks at melee distance from the edge of that footprint.
- Each verified account can attack once per UTC day while the boss is alive. Each attempt is one player’s party versus the boss. Show own damage, shared HP, and next eligibility. Preserve remaining HP across days and restarts, with no expiry, healing or regeneration. One player can defeat her over repeated days.
- Initial maximum HP is roughly 50 typical attacks, not a headcount gate. Use 50 times median damage from representative alpha parties on fixed seeds, record the inputs and resulting HP before the launch. Tune encounter strength and maximum HP only between spawns.
- On defeat, everyone who dealt positive damage receives exactly 500 coins, once, regardless of damage or final hit. No ranking bonus, buffs, paid retries or automatic respawn in this release. Future bosses should reuse the same raid protocol and data model.

## Meaningful launch trade-off

Normal cross-device saves contain player-submitted progression snapshots. Do not copy their level, gear or reported damage into a public shared fight as if server-verified. For the alpha, recommend using a validated race/class roster and formation with standard raid stats; gear and level normalization makes this independent of a progression rewrite. If real levels and gear must count, design server-verified progression first. A browser-only implementation is not a shared boss.

## Implementation boundary

1. Reuse the board and combat resolver on a frozen encounter revision, with a boss footprint for rendering, movement, occupied cells and melee adjacency. Server chooses and freezes the encounter seed; reports only server-calculated damage and graphical frames. Boss HP cannot rise between player attacks. Do not pay rewards in the browser or trust a submitted damage number.
2. Add isolated, additive PostgreSQL state: spawn, attempts and reward grants. Lock the spawn row when committing a result, enforce unique spawn/account/day and spawn/account/reward; use a stable attempt receipt so retries cannot hit or pay twice. Credit only damage actually applied before the boss dies. Keep email and private account identifiers out of public responses.
3. Issue rewards exactly once against the account’s coin save using its existing revision guard. Old or concurrent saves cannot overwrite a grant. Do not change other coins, progression or login behavior. Keep the start switch off until the protected database rollout passes.
4. Verify one focused combat/board test and a disposable database flow covering two simultaneous attempts by one account, different players on the same boss, next-day solo progress, a restart, a finishing race and exactly-once payouts. Screen-reader and mobile UI should identify 3×3 boss, shared health and daily eligibility. Rollback disables new attacks; existing receipts stay intact.
