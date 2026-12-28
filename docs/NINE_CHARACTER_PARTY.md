# The Long Vigil • Nine-character party redesign

28 December 2026 · Design notebook · Requested by Owner · Recorded by cw

**Brainstorm only.** This records design intent and alternatives. It authorizes no implementation, migration, balance changes or release. Current gameplay rules in [Decisions](DECISIONS.md) still govern production. Track work in the [TD list](TD_LIST.md).

## What the owner wants

- Keep the browser game and preserve **all accounts and existing saves**. Reuse working systems. Do not silently convert, wipe or strand existing characters.
- Start with one character and grow to **nine active party members**. Retain the variety of races, classes and specializations. Each character has multiple active and passive abilities.
- Recover the satisfaction of assembling an Interlude-style party. Who occupies the ninth slot should matter more than another round of gear and levels. A coordinated party should sometimes beat a substantially stronger but badly composed one.
- Characters move between zones and automatically fight respawning monsters. Make buffs, mana management and physical versus magical damage meaningful.
- Easy to learn on a phone, large buttons, fewer screens competing for attention. Prove gameplay first using the simplest possible visuals. Defer art investment.
- One coordinator handles implementation, tests, recovery and release within established permissions. The owner directs design and playtests from a phone. Avoid routine owner keyboard work.

Everything below is a **candidate**, including names, numbers, unlocks and recommended options. No final MMO model or class roster has been chosen.

## First design question

**When would I replace a damage dealer with support?** Give the same party three challenges. Let the player change one slot, predict the outcome and see why it changed.

| Encounter | First instinct | Alternative worth testing | Evidence |
| --- | --- | --- | --- |
| Armoured golems | More arrows | Trade one archer for a caster targeting weak magic defence | Kills per minute and MP spent per kill |
| Long magical farm | Another burst caster | Recharge the healer and casters instead | Kills per hour, downtime and deaths |
| Dense melee pulls | Stronger weapons | Add sustain, control or an offensive dance | Survivable pull size and net income |

The first victory should be understandable without a spreadsheet. For example, show “Mana recovery cost 47 minutes. Your healer ran dry first.” Let the player test a recharger against the same encounter. Avoid arbitrary bonuses for having two particular class names when their actual skills can interact.

## Combat model to investigate

| Layer | Candidate mechanics | Decisions still needed |
| --- | --- | --- |
| Resources | HP, MP, regeneration, sitting, recovery between pulls | How much energy can a party sustain indefinitely? |
| Damage | Physical attack against physical defence, magical attack against magical defence | Scaling, armour floors, level gaps, critical multipliers |
| Timing | Attack speed, casting time, cooldowns, movement speed, range, interruption | Which actions can overlap? How do interrupts affect MP? |
| Reliability | Accuracy, evasion, separate physical and magical critical chance | Spell resistance, partial hits, critical caps |
| Elements | Fire, water, wind, earth, holy and dark as candidates | Resistance, vulnerability and debuff stacking |
| Control | Threat, taunts, stuns, roots, silence, fear, sleep, cleansing | Target priorities, boss immunity, repeated control limits |
| Base attributes | Potential STR, DEX, CON, INT, WIT, MEN | Keep only if they create understandable choices |

An archer could trade mobility for range, critical hits and sustained physical pressure. A mage could cast through heavy armour but exhaust MP, get interrupted or face magic resistance. A melee fighter could sustain attacks cheaply once in range but lose time chasing. Give each a favourable and an unfavourable encounter. Avoid giving everyone the same attack with a different colour.

### Class research before adaptation

The previous design missed important skill and buff distinctions. Build a comparison for each existing class against its relevant **Interlude-era** role before changing it. Separate historical observations from original rules. Record target, effect, resource cost, cast and reuse time, duration, stacking group, conflicts, maintenance burden, party beneficiaries and counters. Check the chronicle and source before using any numbers. Use original names, art, text and balancing in the game.

| Reference role | Question for our design |
| --- | --- |
| Prophet and Warcryer | Can targeted enhancements compete with efficient party-wide coverage? |
| Overlord | Where are group protection and enemy debuffs useful outside PvP? |
| Blade Dancer | Can physical damage, magic power and cast protection compete for limited dance upkeep? |
| Sword Singer | Can defensive songs, critical chance and resource efficiency change what the party can farm? |
| Bishop | When does specialised healing beat hybrid support? |
| Elven Elder and Shillien Elder | Can recharge, casting efficiency, magic support and melee sustain create distinct niches? |
| Cat and unicorn summoners | Can physical and magical support compete with direct pet damage? |
| Tanks, dagger users, archers and polearm fighters | How do aggro, flank access, engagement range and pull size distinguish them? |
| Destroyer and Tyrant | Can low-HP or speed strategies coexist with automatic healing? |
| Elemental mages and necromancers | How do burst, efficiency, control, debuffs and summons differ across zones? |

Reference starting points from the discussion, not authoritative balance tables: [Dance of Concentration](https://lineage2wiki.org/interlude/skill/276/dance-of-concentration/), [Hawkeye](https://lineage2wiki.org/interlude/class/hawkeye/), [Elven Elder](https://l2interlude.com/en/guides/elven-elder-guide/), [Hydro Blast](https://lineage2wiki.org/interlude/skill/1235/hydro-blast/).

### Skills, buffs and positioning

- Early idea: basic attack, two active skills, two passives, an aura and possibly an ultimate. Compare against variable class-specific kits. A universal energy bar may undermine the MP design.
- Compare permanent passives with timed, MP-funded buffs. Test a limited regular buff pool (16 was suggested), separate song and dance limits, growing upkeep, replacement priorities, optional refresh thresholds and slot unlocks. Specify what stacks, overwrites, expires on death or depends on a living source.
- Earlier combo ideas included frost followed by a shattering hit, wind spreading fire, overhealing becoming shields, coordinated focus fire and summoned allies strengthening each other. Keep only interactions that improve the party-building goal.
- Try drag-and-drop front, middle and back rows with three slots each. Compare free positioning, pathfinding, ranged reach, interception and proximity effects. Hide the calculation grid during normal farming if it adds clutter.
- Starting examples for unlock levels were 1, 3, 6, 10, 15, 22, 30, 40 and 50. Test early access to three roles. Preserve existing unlocks until a migration policy is approved.
- Open choices include duplicate classes, a roster larger than nine, switching outside combat, reserve XP, individual versus party levels, subclasses, race restrictions, shared equipment and reversible retraining.

### Nine-slot test parties

These use familiar labels for discussion. They are hypotheses, not canonical Interlude lineups.

| Party | Nine slots | What it should demonstrate |
| --- | --- | --- |
| Ranged | Hawkeye, Silver Ranger, Phantom Ranger, Blade Dancer, Sword Singer, Warcryer, Cat Summoner, Bishop, Elven Elder | Can six supports justify three dedicated shooters? |
| Magical | Spellhowler, Spellsinger, Sorcerer, Necromancer, Blade Dancer, Sword Singer, Elven Elder, Shillien Elder, Bishop | Burst versus long-run MP supply and protection |
| Melee | Two Destroyers, Tyrant, Warlord, Blade Dancer, Sword Singer, Warcryer, Shillien Elder, Bishop | Pulling, area damage, healing thresholds and lifesteal |
| Mixed | Knight, Destroyer, Paladin, Blade Dancer, Sword Singer, Summoner, Archer, Mage, Healer | Beginner-friendly baseline against specialist builds |

Also test holy specialists against undead, an economy specialist replacing a fighter, nine identical attackers, no healer and no support. Avoid one mandatory lineup for every activity.

## Party automation

Start with sensible presets. Advanced players could reorder conditions per character, reserve mana and choose who receives support. Save formation, equipment, buffs and behaviour together for physical farming, mage farming, raids, PvP and resource gathering. Preview missing items or conflicts before switching.

| Priority | Healer example | Recharger example |
| --- | --- | --- |
| 1 | Emergency heal below 25% HP | Restore healer below 30% MP |
| 2 | Group heal when three allies are below 60% HP | Restore caster below 40% MP |
| 3 | Normal heal below 65% HP | Assist tank below 40% HP |
| 4 | Cleanse a disabling effect | Conserve MP |

Thresholds are examples. Resolve simultaneous casts, overhealing, low-HP builds, target ties, resurrection and rules that can starve other actions. Decide how much control a beginner needs. No paid AI is necessary for deterministic combat decisions.

## World and monsters

Explore a connected map with overlapping level bands and distinct resource niches. Pick a hunting location, set a pull strategy, defeat respawning groups, collect loot, encounter elites, attempt a boss and unlock another route. Allow returning to profitable earlier locations. Optional surprise events include a fleeing treasure carrier or a rare monster variant.

| Candidate territory | Suggested level | Encounter or resource idea |
| --- | --- | --- |
| Green Hills | 1–10 | Wolves, slimes, goblins and a giant boar |
| Whispering Forest | 8–20 | Spiders, mushrooms, spirits and poison |
| Abandoned Mines | 15–30 | Golems, kobolds, ore and crystal fragments |
| Forgotten Cemetery | 20–35 | Undead vulnerable to holy attacks |
| Orc Highlands | 25–40 | Social groups with shamans and berserkers |
| Enchanted Valley | 35–50 | Magic resistance and high evasion |
| Frozen Mountains | 40–55 | Giants, slowing attacks and a frost boss |
| Ancient Catacombs | 45–60 | Dense pulls, demons and rare recipes |
| Dragon Valley | 55–70 | Area magic and elemental resistance |
| Imperial Ruins | 65–75 | Armoured guards and backline threats |
| Tower of Eternity | 70–80 | Mixed encounters testing preset changes |
| Forbidden Lands | 76–80 | Endgame elites and contested resources if approved |

Other biome ideas include desert sandworms, volcanic islands and a floating citadel. Prototype a single location first.

Each monster definition should describe HP/MP, damage and defence profile, accuracy, attack speed, range, resistances, abilities, aggression, assistance radius, respawn and drop table. Consider passive, aggressive, social, ranged, healing, summoning, reflecting and elite types. Let players choose single pulls or groups, farming radius, focus targets, elite avoidance and retreat conditions. Define recovery from wipes, failed resurrection, depleted supplies and repeated defeats. A safer fallback zone should be optional.

## Equipment, economy and towns

- Compare durable gear milestones with frequent upgrades. An illustrative grade ladder is basic at 1, D at 20, C at 40, B at 52, A at 61 and S at 76. No level cap or grade system is settled.
- Consider a weapon, offhand, helmet, chest, legs, gloves, boots, necklace, two earrings, two rings, cloak and belt. Fourteen slots across nine characters would mean 126 items. Test smaller loadouts, quick comparisons, locked favourites and automatic equip before committing.
- Weapons could include one- and two-handed swords, dual blades, daggers, bows, spears, fists, blunt weapons, staffs and magic swords. Heavy armour favours durability, light armour mobility and robes mana or casting. Offer meaningful choices within a grade.
- Evaluate set bonuses, enchantment, special abilities, augmentation, elements, rare variants, crafting and dismantling. Decide upgrade costs, failure rules and protection from accidental loss.
- Materials could include metals, leather, cloth, crystals, gems, powders, components, recipes and boss drops. A scavenger could increase yield. An artisan could craft gear, supplies and mechanical summons. Measure income versus lost combat output.
- Compare physical and magical attack charges, enhanced charges, health and mana potions, antidotes, resurrection and return scrolls, and food. Set budgets for auto-buy and consumption. Avoid mandatory busywork.
- Start towns as menus for storage, equipment, blacksmith, crafting, training, clan hall, travel, arena and guild services. Consider direct trade, buy/sell orders, commissions, price history and clan warehouses only after ownership, transaction integrity, duplication prevention, inflation and currency sinks are designed.

## Offline farming and feedback

A party with higher opening DPS can lose over eight hours if MP runs dry. Compare 30 seconds, one hour and eight hours under identical assumptions. Account for travel, deaths, resource use, healing, respawns and recovery. No free unlimited consumables while offline.

Show elapsed time, kills, XP, gold, operating costs, net profit, loot, deaths, mana downtime and a concise explanation of the largest bottleneck. Example only: 847,200 gold earned minus 213,400 spent leaves 633,800. Break down damage, effective healing, overheal, MP transfers, prevented damage, buff uptime and death causes. Estimate support value with controlled comparisons. Do not double-count the same damage across several buffs.

Open decisions include time caps, recovery limits, spending limits, XP sharing, random event treatment and the acceptable difference between live and offline outcomes.

## Multiplayer alternatives

| Model | Benefit | Cost or question |
| --- | --- | --- |
| Private hunting | Reliable offline results and simpler simulation | Where do players meet and compete? |
| Shared spawns | Scarcity, rivalry and cooperation | Griefing, ownership, scheduling and offline fairness |
| Hybrid | Private routine hunting plus shared rare bosses or territories | Which rewards should require contention? |

Hybrid was suggested, **not selected**. Keep the existing arena, rankings, tower, world boss, clans and clan wars in scope for compatibility review. Explore 9v9, cooperative dungeons for 1–3 parties, raids for 3–10, world events, sieges and territory control. Larger fights could use authoritative outcomes and replays. Decide PvP rules, separate balance modifiers, matchmaking, repeatable endgame goals and how solo players participate.

## Browser, mobile and presentation

- First playtest with circles, shapes, short class labels, HP/MP bars, lines for attacks and healing, and readable buff or control indicators. No new graphics engine required. Cut art, sound and elaborate animation from the first gameplay experiment.
- Keep primary controls reachable without long page scrolling. Try a compact currency/account header, prominent battle view, party portraits and five large buttons for Battle, Heroes, Gear, World and Clan. Put detailed stats in optional panels. Test small screens, swipe behaviour and touch targets with all nine heroes.
- Later explore original 2D characters in layered environments, exaggerated silhouettes, bright colours, oversized weapons, modular equipment and clear attack, hit, death and victory poses. Reward feedback could include loot movement, crits, skill interactions and unlock celebrations. Evaluate readability before adding effects.
- Visual references: Warcraft Rumble, Clash of Clans, Capybara Go, Winter Survival, Idle Heroes and Ulala. Borrow broad principles only. [Blizzard on silhouettes](https://news.blizzard.com/en-us/article/23899627/inside-warcraft-rumble-creating-a-mini) and [Ulala's hands-off team play](https://apps.apple.com/us/story/id1481412188) are research leads. Original or properly licensed assets only.
- Keep existing web UI and simple Canvas or DOM shapes first. Later compare [Phaser](https://phaser.io/oss/docs/phaser/getting-started/what-is-phaser), PixiJS or plain Canvas. Optional licensed [sprite examples](https://craftpix.net/product/2d-fantasy-people-warrior-character-sprites/) are reference material only. No engine switch, asset purchase or new hosting commitment.

## Engineering and validation if approved

1. Inventory reusable combat, class, gear, farming, save, multiplayer and simulation systems. Record each gap before replacing anything. Start with the existing [system lab](../tools/system-lab.mjs). Separate deterministic rules from presentation.
2. Keep the prototype isolated from production saves. Use disposable fixtures, versioned readers and explicit compatibility tests. Before any conversion, prove backup restoration, rollback with compatible readers and preservation of account identity, characters, unlocks, gear, currency, clan membership and shared records. Decide old-to-new progression mapping with the owner.
3. The browser can render and predict. The server must validate shared outcomes, currency, loot, elapsed time and transactions. Test duplicate requests, stale tabs, reconnects and simultaneous claims. Never trust a client-supplied reward total.
4. Benchmark fixed simulation steps independently of animation. Initial hypotheses of 5–10 updates and 30–60 rendered frames per second are not requirements. Compare event-based offline calculations against seeded full simulation. Measure mobile frame times, memory, server load and catch-up time before promising capacity or costs.
5. Compare seeded runs with equal budgets and one-slot substitutions. Include mixed parties, duplicate-class extremes, no healer, no recharger, boss burst, long farming, PvP, infinite sustain and recovery loops. Track win rates, variance, net income, time to kill, duty cycle and failure reasons. Check that better composition can overcome a defined gear gap without making gear irrelevant.
6. Maintain a single implementer. Use independent reviewers when useful, focused regression checks, normal GitHub gates and existing deployment and rollback tools. Respect owner STOP, spending limits and separate release approval. Never announce a live change based on CI alone. Authentication, outages or owner-only decisions can still require intervention.

## Suggested order for discussion

1. Pick a first party puzzle and a measurable definition of a good composition. Decide how closely to model Interlude mechanics and whether to target a small roster, a deep roster with optional automation or full simulation.
2. Work through mana and physical versus magical combat with a concrete example. Compare support kits, targeting, buff costs and stacking.
3. Decide roster freedom, unlock pacing, XP, death, farming ownership and offline rules. Define how current progress would carry over.
4. Only after approval, try one primitive battlefield, three initial roles and a support substitution. Expand the experiment to nine slots before building more content. Revisit gear, economy, multiplayer and presentation in that order if the party decisions prove interesting.

**Next discussion:** Which nine heroes would the owner bring to a favourite farming spot, who would be hardest to replace, and what would break if that hero were removed?
