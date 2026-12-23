# Choosing a seventh Arena fighter

Each comparison kept a tank, healer and four attackers or summoners, then changed only slot seven. The War Dancer won 734 of 1,296 fights. That is 133 more wins than adding a damage dealer and 157 more than adding a second healer. If you have six fighters like these, try a War Dancer for pressure or a Wardchanter to survive it. These tests do not support dropping the only healer or tank.

| Final slot | Prior win % | New wins | Losses | Capped draws | New win % | Physical core % | Caster core % |
|---|---:|---:|---:|---:|---:|---:|---:|
| War Dancer | 55.3 | 734 | 548 | 14 | 56.6 | 61.6 | 47.2 |
| Wardchanter | 58.6 | 725 | 537 | 34 | 55.9 | 57.2 | 49.1 |
| Hexchief | 53.0 | 685 | 595 | 16 | 52.9 | 53.2 | 49.3 |
| Runesage | 59.2 | 666 | 616 | 14 | 51.4 | 54.2 | 45.4 |
| Warcaller | 50.1 | 662 | 618 | 16 | 51.1 | 54.2 | 43.8 |
| Extra tank | 52.2 | 667 | 611 | 18 | 51.5 | 55.3 | 44.7 |
| Extra damage | 44.3 | 601 | 675 | 20 | 46.4 | 49.8 | 41.7 |
| Second healer | 44.4 | 577 | 702 | 17 | 44.5 | 54.9 | 38.9 |

## What changes at level 30

The values below assume mastery 50. Percentages scale from half strength at mastery 1. The strongest living source of each class applies its opening once per side after relay HP. It lasts until the fight ends, even if the source falls. Different classes combine. A fallen fighter cannot grant anything in the next duel. Existing level 40 and 50 skills still apply.

- **War Dancer** grants 14% extra strike damage and shortens recovery by one round on attacks with base recovery of at least three. Fast attacks still get the damage bonus.
- **Wardchanter** reduces incoming strike damage by 22%. This helps before anyone needs a heal.
- **Runesage** adds 14% strike damage and 25% healing received. Pair with heals or drain. The previous all-purpose attack bonus made it too attractive even without healing.
- **Hexchief** adds 7% strike damage. Enemies at half HP or lower receive 40% less healing, measured immediately before each heal. Against two healers and a Wardchanter its win rate rose from 55.3% to 61.1%.
- **Warcaller** adds 10% strike damage. Each clean direct hit restores 20% of actual HP removed to the attacker, capped at 3% of the attacker's maximum HP and missing HP. Healing modifiers multiply before the cap. No drain from blocks, parries, misses, splash or bleeding. No revival or change to normal healer cooldowns.

## Reproduce

Run these commands for both revisions 2 and 3. Count wins, losses and caps by slot in the two JSON arrays for each revision. Optionally split each run into disjoint parts with `--parts 4 --part 0` through `--part 3`.

```sh
node tools/support-bench.mjs --revision 3 --seed 20261223 --cycles 1 > first.json
node tools/support-bench.mjs --revision 3 --seed 735317 --cycles 2 > second.json
node --test tools/test_support_auras.mjs tools/test_arena_kit_revision.mjs tools/test_pvp_ranked.mjs tools/test_clan_war.mjs
```

[Fixtures and comparison code](../../tools/support-bench.mjs) use three cores, three opponents, all eight maps, levels 30/40/50 with fixed top gear and mastery, eight choices, both starts and three seed cycles. All slots share a seed and opponent within a comparison. The script rotates the non-support alternatives. Both sides use the same rules, so opposing supports change between versions too. The second sample alone gave War Dancer 56.0%, extra damage 44.0% and second healer 43.6%. This is a fixed synthetic matchup sample. Small gaps do not establish a universal ranking.

10,368 fights per revision. Caps rose from 131 to 149 (1.26% to 1.44%). Mean rounds rose from 127.7 to 128.2. Every cap counted as a draw. Watch long defensive matches. No real player, point or daily attempt was involved.

## Reading the Arena icons

[Party buff icons](../../site/play/arena-buff-icons.mjs) show each active effect once under the team that grants it. The sword means stronger strikes, the shield means damage reduction and the chevrons mean faster recovery from slow attacks. The moon applies the speed effect to slow spells. The heart means improved healing received, the droplet means clean hits heal the attacker and the crossed bandage means opponents with low health receive less healing.

The info button between the team names opens a key with those same symbols. The key stays readable as the fight progresses. The [Arena presentation](../../site/play/arena-presentation.mjs) reads the existing player and enemy timelines and clears the icons during planning, recovery and results. The detailed class guides retain the numerical rules. No combat, settlement, save or replay format changes.

## Compatibility

[Kit revision](../../site/play/class-kits.mjs) 3 requires fence 15 and the complete revised Arena layout. The [signed #378 deployment](https://github.com/janisp123/server-infrastructure/actions/runs/51255699873/job/158325902660) verified app 50391adb3785c0e3d4641013b002aba743ef2ba3 and assets c6b51af9d9a5ced85eddbe09c77c54f184e26ad4. Keep this pair together for rollback. It writes revision 2 and can replay and settle revision 3. [#379](https://github.com/janisp123/idle_game/pull/379) switches new openings to revision 3. In-flight and offline sessions retain their frozen rules. A live bout can upgrade at its next boundary. A reader must never downgrade an existing newer session. Ranked challenges and Clan Wars use the current Arena writer. Casual, Tower, raids and World Boss keep their existing versions. No database or reward changes.

At the first live boundary, #379 upgraded an existing #378 fight. The #378 reader replayed and settled the new session exactly through two more boundaries. Pre-reader #375 rejected it. In 32 vs 32 Clan Wars, seed 137 now reaches a draw at leg 10 after 1,024 rounds. Seed 77 finishes all 61 legs. Both fixtures check damage carry and replay. No cap, HP, or scoring rules changed.
