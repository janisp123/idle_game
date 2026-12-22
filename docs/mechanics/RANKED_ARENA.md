# Ranked Arena and class training

A player opens PvP, picks a saved opponent, presses Attack and sees the Arena fight, winner and points. Skip goes directly to the result. The opponent can be offline. All active, verified players with a public name and a synced Arena team appear, including those with no ranked matches. Ties share rank. There is no live invitation, ticket, level band or separate defence editor.

## Why these rules

The [AFK Arena guide](https://afk.guide/arena-of-heroes/) and [Idle Heroes guide](https://game-maps.com/idle-heroes/idle-heroes-crystal-crown-league-arena) describe attacking saved defences. The Long Vigil uses each player's own team automatically. See [this Elo analysis](https://cs229.stanford.edu/proj2010/Pennington-BeatingElo.pdf) for rating background. Our starting score, rounding and draw policy are design choices.

Both players start at 1,000. The winner takes round(32 / (1 + 10^((winner points - loser points) / 400))) from the loser. Clamp the gap to ±1,600 and pay at least one point if the loser has any. Never go below zero. A level match pays 16. With a 400-point gap the favourite gets 3 for winning or the underdog gets 29 for winning. Double deaths and the simulation limit transfer zero. No XP, gear or coins change. Repeated attacks are allowed. A stale network retry with the same request ID reuses the result during match retention.

## Player data and recovery

Server combat uses the last synced snapshots. The challenge does not create a queue ticket or require either account to keep a tab open. Store the result and both score stamps in one transaction. Score changes do not advance either player's visible save revision. Normal sync excludes private fields and preserves the authoritative stamp on replacement. The list exposes names, scores, ranks and the viewer's own row. Game saves are still client-synced in this alpha. This is not a competitive anti-cheat system.

Deploy and verify both identifiers for the compatibility release [#373](https://github.com/janisp123/idle_game/pull/373) first. Use that build as the rollback floor for new matches and private points. Preserve the existing schema, cleanup worker, earlier results and frozen fights. Never restore an older player database for a code rollback.

The prior #371 reader could silently select the wrong class on a new level 1 path. This was reproduced using the actual earlier code. A round trip from the new game through #373 and back kept the level 50 class banked, applied 240 XP to the new class and charged zero for matching gear. The account client marks support for class training. Incompatible tabs receive a conflict before they can read or replace a converted save. This compatibility check supplements the normal revision check.

## Character choices

First promotions at 10 and 30 keep progress. Switching to an untrained path starts that character at level 1 with zero XP. Returning restores its previous training. Equipment is shared per fighter by item type across classes and races. For example, a knight switching to a greatsword user keeps matching armour and pays only for the missing weapon upgrades. An existing save uses the best matching items already paid for. Class mastery stays separate. See [specialist unlocks and decisions](SPECIALTIES.md) for all 31 paths, battle costs and draws.

## Checks

Local tests passed for 180 Node cases including class progression, old saves, shared gear, automatic decisions, replay and ranked settlement. The build reproduces with `node tools/play-build/build.mjs --check`. The specialist browser test covers 186 previews at two phone widths. Nine Django and browser checks cover server-owned points, stale tabs, privacy, attacker and defender outcomes, retries and a real mobile browser battle against an offline account. The pilot also exercises the public route. Protected checks and both live build identifiers are recorded on GitHub separately.
