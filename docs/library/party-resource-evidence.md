# Party research 01 • What earns the ninth slot?

28 December 2026 · cw · Evidence for [the nine-character discussion](../NINE_CHARACTER_PARTY.md). Research only. No changes to rules, saves or gameplay.

**Finding.** Combat already distinguishes physical and magical attacks. The missing decision is how to sustain different kinds of damage over time. An effect that is equally good on every attack, costs nothing and lasts indefinitely gives the player little reason to build around it. A useful party comparison must include which attacks qualify, who pays, what is displaced and what happens after the first few minutes.

## Current implementation

Source inspection at [0d2c88d](https://github.com/janisp123/idle_game/tree/0d2c88d811a9333cdaa58664a02334dcfb2b19ee). Links below locate the corresponding modules. This is not a new live playtest.

| Question | Observed in code | Implication |
| --- | --- | --- |
| Is the roster just a UI limit? | [Group](../../site/play/battle-group.mjs) sets seven slots. [Team combat](../../site/play/team-combat.mjs) sets maxRoster to seven. [Farming](../../site/play/farm-zone.mjs) validates at most seven players in consecutive slots. | At least three boundaries. Trace save readers, replays, PvP, account validation, maps and UI before changing any one. Old seven-member saves need their existing identities and progression. |
| Do spells use different stats? | [Stat formulas](../../site/play/stat-combat.mjs) use INT instead of STR for magical attack, WIT instead of DEX for speed and crit, and MEN for magical mitigation and status resistance on individual actors. INT also contributes to healing. | A separate visible magic readout could expose existing calculations. Adding another multiplier could double-count defence. |
| What distinguishes attacks? | [Group actions](../../site/play/battle-group-actions.mjs) identifies magic loadouts. [Strike resolution](../../site/play/physical-actions.mjs) has material factors, magic-specific mitigation and tactical shield/parry exceptions. [Class effects](../../site/play/class-effects.mjs) includes magic-only protection and tempo. | Do not assume a displayed armour name guarantees a particular counter. Compare effective incoming damage. |
| What do supports do now? | [Opening support](../../site/play/support-auras.mjs) selects the strongest eligible contributor per support class. The five entries include tempo, guard, healing, healing suppression and drain. [Specialties](../../site/play/specialty-skills.mjs) add physical impact, critical payoff and physical or magical protection. | Distinct effects exist. Choosing which song to fund, when to refresh and which ally to recharge would be additional decisions. |
| Can casters run dry? | The reviewed farm loop and [ability policy](../../site/play/class-ability-policy.mjs) check disabling effects, targeting and skill readiness. No spendable party-member MP reservoir, spell debit or recharge cycle was found in that path. | Casting faster has no comparable long-run fuel cost. Verify save and offline semantics before introducing one. |
| Do different monsters require different teams? | [Farm profiles](../../site/play/farm-zone.mjs) supply eight terrain entries with two enemy names each. The builder uses a shared melee role, sword/shield loadout and empty armour. Zone level drives HP, damage, coin and XP parameters. Terrain changes reach and movement. | A named golem is not evidence that it resists arrows. Compare distinct defensive profiles at equal level before adding more zone names. |
| Can support eligibility change a build? | [Strikes](../../site/play/physical-actions.mjs) explicitly gate one pact heal on nonmagical close attacks. The adjacent party drain path instead checks block, parry and kit revision. [Drain](../../site/play/support-auras.mjs) caps healing per hit. | Test ordinary melee, bow, spell and skill hits separately. Do not equate pact and chant rules or infer actual healing from tooltip wording. |

### Why offline farming matters immediately

The [farm resolver](../../site/play/farm-zone.mjs) defines a 750 ms step, four respawn steps, eight wipe steps and a bounded 256-step offline sample. Its long-absence branch repeats aggregate results from a frozen sample and resumes from sampled state. The sample represents **192 seconds**. See the [original farming plan](../mechanics/MONSTER_FARMING_PLAN.md).

Consider a hypothetical caster with 400 MP and a net loss of 2 MP per second. It runs dry at 200 seconds. The first 192 seconds contain zero exhausted time. Extrapolating that window across eight hours could reward continuous casting even if the party would spend much of the night recovering. This is a thought experiment about a proposed resource, not a bug observed in current accounts.

Compare event boundaries for mana depletion, buff expiry, consumable exhaustion and wipes against full seeded combat. Only extrapolate a cycle when relevant state repeats or a measured error budget permits approximation. Include final MP and HP, kills, spending, deaths and recovery time. Reuse the [offline methods review](offline-time-units-and-boundaries.md).

## Interlude evidence by mechanism

Source quality: the linked Interlude-labelled community database is a secondary reference. Multiple pages share one publisher. They are not independent confirmations, retail server code or evidence of live proprietary formulas. Skill ranks, enchanted versions, item skills, NPC buffs and later chronicles can differ. The right column is an original design question, not a historical claim.

| Evidence and source | Question for an original party system |
| --- | --- |
| [Song of Hunter](https://lineage2wiki.org/interlude/skill/269/song-of-hunter/) concerns physical critical frequency. [Dance of Fire](https://lineage2wiki.org/interlude/class/bladedancer/) concerns critical damage. | If critical hits are rare, how valuable is extra critical damage? Does a second support become worthwhile once the first raises frequency? |
| [Dance of the Mystic](https://lineage2wiki.org/interlude/skill/273/dance-of-the-mystic/) affects magical attack. [Dance of Concentration](https://lineage2wiki.org/interlude/skill/276/dance-of-concentration/) affects casting speed and resistance to interruption. Both mention dual swords and extra MP for continuing dances. | Compare stronger spells, faster spells and fewer interruptions. Which one helps when resources are scarce or an enemy reaches the back line? |
| [Song of Earth](https://lineage2wiki.org/interlude/skill/264/song-of-earth/) improves physical protection. The [Sword Muse list](https://lineage2wiki.org/interlude/class/sword_muse/) describes Meditation affecting MP recovery and magical skill cost. | Can defence indirectly save more healer MP than a regeneration song? Distinguish later class progression from early abilities. |
| [Recharge](https://lineage2wiki.org/interlude/class/elder/) restores MP and lists a restriction on recipients who possess Recharge. [Clarity](https://lineage2wiki.org/interlude/class/elder/) lowers skill resource use and costs a consumable. | Distinguish restoration from conservation. What stops two rechargers from producing an unlimited loop? What is the cost per hour? |
| [Wild Magic](https://lineage2wiki.org/interlude/skill/1303/wild-magic/) targets spell critical frequency. [Hydro Blast](https://lineage2wiki.org/interlude/skill/1235/hydro-blast/) is a water attack. | Can a mage choose sustained efficiency versus critical burst? Validate elemental resistance separately. |
| [Hawkeye Snipe](https://lineage2wiki.org/interlude/class/hawkeye/) improves several bow statistics while immobilising the shooter. | A protected firing lane and a moving fight should favour different ranged builds. Do not assume bows cost zero MP. |
| [Vampiric Rage](https://lineage2wiki.org/interlude/skill/1268/vampiric-rage/) and [Chant of Vampire](https://lineage2wiki.org/interlude/class/warcryer/) exclude ranged and skill damage in their descriptions. | Differentiate ordinary melee sustain from ranged burst and ability-heavy melee. Verify special cases such as multi-target attacks before assuming eligibility. |
| [Destroyer Frenzy](https://lineage2wiki.org/interlude/class/destroyer/) lists a low-HP activation gate of 30% or below and weapon-dependent benefits. | Test a healer that immediately tops up versus one that reserves emergency healing. Activation conditions do not establish when the effect ends. |
| [Bishop Major Heal](https://lineage2wiki.org/interlude/skill/1401/major-heal/) has a material cost. [Paladin](https://lineage2wiki.org/interlude/class/paladin/) has area provocation and holding. [Warlord](https://lineage2wiki.org/interlude/class/warlord/) has multi-target polearm attacks. | How many enemies can a party afford to gather before control expires and healing becomes uneconomical? |
| [Summon Unicorn Seraphim](https://lineage2wiki.org/interlude/skill/1332/summon-unicorn-seraphim/) lists crystal and XP costs for the referenced rank. [Feline Queen](https://lineage2wiki.org/interlude/skill/1331/summon-feline-queen/) has a separate entry. | Compare a pet's support value, uptime and opportunity cost. Verify pet-granted buffs separately from summoning skills. |
| [Bounty Hunter](https://lineage2wiki.org/interlude/class/bounty_hunter/) links Spoil to subsequent collection. [Warsmith](https://lineage2wiki.org/interlude/class/warsmith/) has graded manufacture. | When does a slower party bring home more useful materials? Keep gathering, crafting and market value separate. |

**Source traps.** Search returned similarly named variants, including [4354](https://lineage2wiki.org/interlude/skill/4354/vampiric-rage/), alongside player-facing skill 1268. Never merge by display name. Record chronicle, class stage, skill ID, rank, variant, recipient, uptime, stacking, costs and exclusions. A displayed percentage alone does not establish whether an effect adds points or scales a base rate. No exact stacking formula, buff-slot count, dance cost ladder or private-server setting is accepted here.

### When two support classes compete for the same resource

A [second Swordsinger reference](https://la2wiki.com/interlude/class/swordsinger) lists 60 MP for several individual songs while separately describing increased cost during continued singing. That column alone cannot price a full rotation. An [archived player guide](https://interlude.wiki/retail/t-145881-the-power-of-the-voice-a-guide-to-swordsingers.html) describes a singer tank struggling to pay for threat skills alongside a dancer. The account predates Interlude and is useful for player experience, not a confirmed Interlude cost table. Shared source data between fan databases is possible.

Compare three cases with the same team and enemy: a singer maintaining only critical chance, a singer and dancer maintaining everything, and the same pair prioritising critical chance and payoff with spare MP for control. Record who runs dry first, whether threat breaks and whether a smaller rotation wins. This distinguishes “the support occupies a slot” from “the support changes what other characters can afford to do”.

## All 31 existing paths to investigate

Anchors come from [class kits](../../site/play/class-kits.mjs) and [specialties](../../site/play/specialty-skills.mjs). The experiments are proposals. Grouping by question does not equate any current class to a historical class.

| Existing IDs | First comparison |
| --- | --- |
| war_dancer, wardchanter | Crit frequency versus payoff, physical protection versus magical sustain, shared upkeep |
| runesage, warcaller, hexchief | Targeted buff versus party coverage versus enemy suppression |
| lifekeeper, wellspring, bloodsage | Peak healing versus cleanse and MP support versus aggressive sustain |
| beastcaller, spiritcaller, shadebinder, forgecaller | Companion damage, caster support, disruption and construct utility under a fixed slot budget |
| flameweaver, gravebinder, frostweaver, galescourge | Area damage, curse setup, faster casting and heavy spells across a long pull |
| longshot, windbow, blackbow | Stationary damage, mobility and armour interaction |
| blademaster, linebreaker, ragebreaker, ironfist, scrapbreaker | Skill bursts, dense pulls, low HP, stance choices and breaking defences |
| trickblade, swiftblade, nightblade | Access to back line, movement control and finishing wounded targets |
| oathkeeper, grimwarden, grovewarden, dreadguard | Protection, companion pressure, spell defence and disruption |

### Break-even checks before simulation

- Eight fixed members deal combined effective damage D. A ninth attacker adds A. A support contributes S directly and multiplies eligible output E by an additional fraction b. With constant uptime and no other changes, support wins when S + bE > A. Use eligible output rather than the whole team. If A is 100, S is 20 and E is 400, the break-even boost is 20%. At E = 200 it is 40%. Time lost, overkill, caps and protection can reverse the result.
- With ordinary hits of 100 and double damage on criticals, a 20% critical chance yields 120 expected damage. Raising chance to 40% alone yields 140. Raising the multiplier to 2.5 alone yields 130. Both yield 160. The extra 10 beyond their separate gains illustrates complementary supports without a hard-coded pair bonus. These are illustrative values, not Interlude stats.
- A recharger is worthwhile if additional effective attacks and prevented downtime exceed the lost slot, reagent cost and time spent casting. Track MP wasted on already-full targets, healing prevented by control, and deaths during downtime.

## Evidence still needed, in order

1. **Historical cross-check.** Find independent period guides or archived official notes for buff categories, overwrite order, mana maintenance, bow cost, magic resistance, spell interruption, recharge eligibility, summon buffs and control immunity. Mark unresolved conflicts. Separate retail mechanics from popular private-server rules and player habits.
2. **Class dossiers.** Inventory every current skill, passive and unlock. Compare each role with the historical counterpart using the schema above. Reconstruct the reasoning behind several physical, magical, melee and economy parties. Include rejected ninth slots.
3. **World and gear.** Trace the actual level curve, armour and weapon material effects, gear automation, target logic, respawn bottlenecks, XP distribution, drops and boss immunities. Compare farming income after consumables, downtime and repair. Keep proposed crafting and trading separate from current coin-only progression.
4. **Persistence and multiplayer.** Locate every limit in account readers and frozen encounters. Compare shared hunting, private hunting and hybrid settlement for concurrency, fairness, exploit resistance and offline availability. Account preservation is mandatory.
5. **Evidence plan after approval.** Compare existing [system lab](../../tools/system-lab.mjs) capabilities with the questions above. Use matched seeds, equal gear, one-slot swaps, then controlled gear gaps. Compare short fights, one hour and eight hours. Report distributions, failures and defeated strategies. No benchmark or balance target has been adopted.
6. **Phone presentation.** Determine what the player needs to see to diagnose downtime, wasted buffs and bad targeting with nine simple markers. Defer art and engine investment.

Method: static source review, public reference reading and illustrative arithmetic. No code change, combat run, seed, player sample, migration, production operation or performance measurement. Next research priority is competing explanations of song and dance upkeep, followed by recharge and caster sustain. This is a research sequence, not a feature backlog.
