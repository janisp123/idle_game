# Party research 02 • Pay for the rotation, not just the roster

28 December 2026 · cw · [Research 01](party-resource-evidence.md) · [Design notebook](../NINE_CHARACTER_PARTY.md) · [Source baseline e7607c7](https://github.com/janisp123/idle_game/tree/e7607c7536ff210cb9a023ccabe9172d23ab2b11)

Research only. The examples below do not change production rules. Preserve existing accounts and saves. No design, spending, migration or release decision follows from a historical reference.

## Evidence standard

- **Patch record** means a community mirror of period patch notes. It is stronger evidence of an intended change than a player anecdote, but cannot establish undocumented server internals or exact implementation.
- **Period observation** means players describing their own games in dated retail forum archives. Multiple posters can repeat the same assumption. An archive called Interlude also contains posts from other eras.
- **Database** describes a skill or item. Check rank, passive modifiers, class stage and patch before using numbers.
- **Derived example** means arithmetic under stated assumptions. **Test idea** means a comparison we could run later. Neither is a measured outcome from our game.

## 1. The hidden decision in five party buffs

Two retail archive discussions, [the October 2007 singer versus dancer thread](https://interlude.wiki/retail/t-175661-sword-singer-or-blade-dancer.html) and [the August–October 2007 singer guide discussion](https://interlude.wiki/retail/t-173377-swordsinger-guide-credited-to-pathwarden.html), describe escalating MP costs across both types of effects. The first includes a worked three-dance example. The second gives two unequal allocations for five effects. These agree on an unmodified starting cost of 60 and an additional 30 for each already active performance. They also describe coordinating the refresh and avoiding overlap with the preceding cycle. The first discussion describes a two-minute duration.

The [Interlude patch record](https://lineage2wiki.org/interlude/patch-notes/) lists Inner Rhythm at level 78 for Sword Muse and Spectral Dancer, reducing performance cost. Consequently, a single price table cannot describe all stages. The evidence does not settle exact rounding, distance, missed recipients, cancellation or partial expiry. Do not extrapolate the reported progression to unlimited effects.

### Derived example with every two-song, three-dance order

S = singer, D = dancer. Both receive every effect. Each cast adds one distinct effect. Start empty. No modifiers, failed casts, overlapping old effects or other MP expenditure. Position k, starting at zero, costs 60 + 30k. Five casts cost 60 + 90 + 120 + 150 + 180 = 600 MP. The 300 MP per performer column is a hypothetical sustainable budget per cycle after reserving other expenses. It is not a claim about retail regeneration.

| Order | Singer MP | Dancer MP | Within 300 each? |
| --- | ---: | ---: | --- |
| S S D D D | 150 | 450 | Short on dancer |
| S D S D D | 180 | 420 | Short on dancer |
| S D D S D | 210 | 390 | Short on dancer |
| S D D D S | 240 | 360 | Short on dancer |
| D S S D D | 210 | 390 | Short on dancer |
| D S D S D | 240 | 360 | Short on dancer |
| D S D D S | 270 | 330 | Short on dancer |
| D D S S D | 270 | 330 | Short on dancer |
| D D S D S | 300 | 300 | Both |
| D D D S S | 330 | 270 | Short on singer |

Reproduce by choosing the singer's two zero-based positions i < j from 0 through 4. Singer pays 120 + 30(i + j). Dancer pays the remainder. Ten unique combinations, only one equal split. With a 240 singer and 360 dancer budget, S D D D S fits exactly. D D D S S instead costs 330 and 270. A party can have enough total MP and still lose an essential buff.

**Implication for an idle party:** The player might choose which effects matter and how much MP to reserve for control. The automation could schedule affordable refreshes. Compare that with a fixed rotation and a manually ordered preset. Show the first missed buff and the resource shortage. Requiring a tap every two minutes would defeat the offline goal.

### What changes the value of the ninth member?

- Extra physical critical frequency creates more opportunities for critical damage. An additional speed effect may be wasted if monsters die in one hit or the party spends most of its time moving.
- Reducing damage to the tank can save healer MP. Evaluate a defensive song against an extra healer with the same pull size and enemy damage.
- Casting faster can increase expenditure per second. It can also prevent incoming damage by killing enemies earlier. Measure both before declaring speed unsustainable.
- A support that enables a bigger pull may generate more XP even while reducing damage against one target. Measure deaths on the approach separately from damage after the group is assembled.

These are hypotheses. The current [support module](../../site/play/support-auras.mjs) selects eligible contributors by class and strength. A temporary effect with a recurring cost would require new state and a player-facing explanation.

## 2. Patch boundaries and disputed claims

| Tempting assumption | What the sources establish | Confidence and consequence |
| --- | --- | --- |
| Two elders can perpetually refill each other | A [September 2006 Clarity discussion](https://interlude.wiki/retail/t-141139-effect-of-clarity-i-would-like-some-numbers.html) reports self-recharge experiments and conflicting savings. The [Interlude record](https://lineage2wiki.org/interlude/patch-notes/) explicitly removes Recharge eligibility for the two elder classes that have the skill. | Strong evidence of a version change. Reject the old self-recharge loop as an Interlude baseline. Mass Recharge has separate level, Spell Force and material requirements. Its exact recipient exclusions remain unresolved. |
| Clarity is one percentage on every action | The 2006 posters disagree over measured cost, regeneration ticks and rounding. [Elder list](https://lineage2wiki.org/interlude/class/elder/) describes skill cost relief and material consumption. | Effect direction supported. Exact per-category savings unresolved. Measure debits separately from passive regeneration. |
| Magic speed shortens every cooldown | The Interlude record names reuse exceptions, including Invocation and Celestial Shield. | Distinguish cast time, reuse, interruption and spell cost. |
| Meditation is safe whenever one needs MP | [Invocation](https://lineage2wiki.org/interlude/skill/1430/invocation/) increases recovery while the caster is stationary and physically exposed. Incoming attacks cancel it. | A tank protecting a recharger can improve long-run spell output. Test pressure on the back line. |
| Every performance has a separate free slot | The 2007 discussion describes displacement of a longer buff. [Gracia Part 1 notes](https://elmoredenworld.com/l2parchnoteegraciafinalpart1.php) later describe changes to song, dance and debuff slots. Interlude also moved healing potions to their own slot. | Do not import a later slot model. Exact count, order and exceptions remain open. |
| Every heal-over-time replaces another | Interlude specifically changed coexistence for Greater Heal effects and named chant or heart effects. | Investigate named stacking groups, not a universal rule. |
| All critical damage tables agree | Interlude reduced the maximum critical effect for several named buffs including Dance of Fire. | Earlier examples cannot settle final multipliers. Keep physical and magic calculations separate. |
| Party XP follows a known level-gap table | [May 2007 discussion](https://interlude.wiki/retail/t-165815-party-bonus-penalty-depending-on-level-gap.html) contains second-hand thresholds and estimates. | No verified equation. Separate group bonus, personal level weighting, eligibility and participation. |

## 3. Party roles through actual player problems

**Archers.** The [C5 record](https://lineage2wiki.org/c5/patch-notes/) describes Rapid Fire exchanging reach for output and Dead Eye exchanging attack speed for accuracy, power and critical payoff. [Hawkeye Snipe](https://lineage2wiki.org/interlude/class/hawkeye/) exchanges mobility for ranged advantages. A [2006 bow discussion](https://interlude.wiki/retail/t-123395-bows-mp-consumption.html) illustrates why per-shot MP and weapon options mattered, but cannot establish an Interlude cost table. The current [class kits](../../site/play/class-kits.mjs) already distinguish aimed, rapid and piercing shots. Compare how often each archetype has to move, actual shots landed, damage per shot, MP per kill and downtime on a bridge versus in a cramped room.

**Casters.** A [May 2007 Spellsinger and Spellhowler discussion](https://interlude.wiki/retail/t-166699-spellhowler-vs-spellsinger.html) reports fast mana depletion and parties supplying external MP. Much of the discussion is siege-specific. A PvE comparison should count casts per kill, overkill, resists, interruptions, travel, consumable use and time spent recovering. If two spells both take two casts to kill, the faster caster may win. If a heavy spell crosses the one-cast threshold the ranking can flip. This is a proposed threshold test.

**Healers.** [May 2007 support discussion](https://interlude.wiki/retail/t-164727-support-class-insights.html) describes the value of coordinating healers and switching between healing and recharge. Count double heals on the same wound, missed emergency heals and MP left on death. Test a shared target reservation against independent low-HP rules. A healer with lower total healing may have prevented more deaths.

**Melee pulls.** [April 2007 polearm players](https://interlude.wiki/retail/t-164019-fellow-aoe-polers.html) disagree about safe pull sizes and dependence on vampiric support. They describe positioning, potion use, equipment and recovering after a pull. [Vampiric Rage](https://lineage2wiki.org/interlude/skill/1268/vampiric-rage/) excludes remote and skill damage in its description. Missing evidence includes secondary-target drain, caps and effects of overkill. Test ordinary swings separately from area skills.

## 4. Zones, equipment and the economy

| Period mechanism | What it changes for a party | Candidate comparison |
| --- | --- | --- |
| C5 Ice Queen's Castle uses a quest resource per entrant, a restricted entry cadence and a timed fight. [C5 record](https://lineage2wiki.org/c5/patch-notes/) | A party prepares supplies and a boss lineup before committing. | Compare cost per account versus per hero. A nine-character owner should not accidentally face nine independent human entry fees. |
| Primeval Isle ties high-level hunting to clan goals, crafting inputs and boss access. A trap can reduce a frenzied enemy's power, and revival is available for a fee. [Interlude record](https://lineage2wiki.org/interlude/patch-notes/) | A hunting zone can reward preparation, control and recovery planning. | Compare an anti-frenzy tactic, defensive support and raw damage. Separate time to first kill from sustainable profit. |
| [Gather the Flames](https://lineage2wiki.org/interlude/quest/617/gather-the-flames/) exchanges 1,000 quest items for a random S-grade weapon recipe. | A predictable collection goal can lead to uncertain crafting progress. | Track time to the desired item, duplicate recipes and conversion value. A recipe marked 60% does not mean a 60% chance to draw that recipe. |
| Weapon augmentation uses a Life Stone, gemstones and a blacksmith. The change succeeds with a random bonus. Removal costs money. Trade and shared storage are restricted. [Interlude record](https://lineage2wiki.org/interlude/patch-notes/) | A personal upgrade can sacrifice liquidity. Removal and enchanting are distinct operations. | Compare free party swapping with character binding before adopting any restriction. Protect existing gear. |
| Shadow weapons have limited equipped lifetime and restrictions on upgrades. [Interlude record](https://lineage2wiki.org/interlude/patch-notes/) | Temporary equipment can bridge a newly unlocked profession. | An offline expiry can cripple unattended farming. Compare permanent starter gear and a preview loan that expires only in training. |
| The Interlude party duel is a short arena challenge with restricted escape. [Interlude record](https://lineage2wiki.org/interlude/patch-notes/) | A duel rewards burst and control differently from long-run farming. | Compare a short duel and extended PvE with the same build. Avoid balancing sustain from duel wins alone. |

## 5. Evidence still needed before choosing rules

| Priority | Research deliverable | Minimum acceptable evidence |
| --- | --- | --- |
| 1 | Benefit and cost matrix by class stage | Identify the source, skill rank, receiver, exclusions, refresh cost, uptime and competing effects. Start with dancer, singer, two elders, healer, offensive buffer, chant support and summons. |
| 2 | Physical, magical and elemental combat | Separate weapon base from attack stat, effective defence, critical chance, accuracy, resist outcomes, shot costs and damage variance. Flag unverified emulator equations. |
| 3 | Reference parties in real locations | Record enemy composition, pull size, gear quality, buffs, kill time, recovery, party substitutions and rejected alternatives. Distinguish boxed external support from nine active characters. |
| 4 | Monster and item sample | Match low, mid and high hunting locations to aggression, skills, material sinks, drops and useful crafted items. Check rate denominators and conditional rolls before estimating profit. |
| 5 | MMO boundary | Study party XP, aggro ownership, death and resurrection, clan objectives, competition, anti-duplication, offline reward limits and account recovery separately. |
| 6 | Browser and idle comparisons | Research phone controls, visibility of support contribution, automation, save compatibility and simulation cost independently of historical fidelity. |

**Reproducibility.** No executable game candidate, balance run, player experiment or benchmark. The ten-row arithmetic enumerates two positions out of five without random sampling. Input costs are period reports. Budgets are hypothetical. One equal split was verified by enumeration. Research covered patch mirrors, skill and quest descriptions, player discussions and existing source. Do not treat archive anecdotes as confirmed retail constants. No request to change gameplay is implied.
