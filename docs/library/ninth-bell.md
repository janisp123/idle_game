# The Ninth Bell • A nine-character idle RPG

29 December 2026 · Design study 03 by cw · Working title · Separate browser game

**The first question at breakfast is “Which one of my nine should I change?”** The answer should be visible in the last hunt. If five mages burned through their mana and spent the night swinging staves, the player should see when it happened, how much time it cost and which substitution to try. If archers kept moving, an extra bow upgrade may barely help. Pick another position or send someone to hold the line.

Keep The Long Vigil playable. Give this game a fresh world and saves, with the same sign-in. Start with one free character and grow to nine. The first experiment is a party builder with an observable outcome. Do not spend the first month making armour art.

## The direction

A ruined city survives by the light of nine bronze bells. Each recovered bell lets the company call another oathbound fighter out of the ash. The last bell stands beyond the city wall. At dusk the bells ring in reverse, and the dead march back to the foundry that cast them. The world gives the player a reason to return to old hunting grounds with a stronger formation.

One player controls the entire active party. All nine fighters keep their names, experience and equipment. All nine can change profession at camp for free. **Repeat classes are essential.** Forcing nine unique roles into nine positions would leave exactly one final roster. Save three party presets, including position, chosen skills, target priority and pull size. Swap only after a fight. Never refresh HP, MP or cooldowns on a swap. Retain the fraction of a resource when its maximum changes, rounding down. No switching professions to refill mana.

The game is a private hunt in a shared world. Friends see builds and compare results. They cannot steal spawns. After the hunt works, guild members can contribute to one weekly gate siege through independent recorded battles. There is no live shared simulation to keep running for absent players.

## The first evening

| When | What the player does | What the game teaches |
|---|---|---|
| First minute | Pick axe, bow or staff. Beat a lone bell thief. Choose one of two visible drops. | A weapon changes the kind of fight the character wants. |
| Second victory | Ring bell two and choose a protector, healer or damage dealer. Retry the same pack for free in practice. | A companion changes survival or speed immediately. |
| First gate | Win bell three. Put a caster behind a shield or try three bows. The first armoured enemy shows its two defences. | The enemy card predicts which attacks will work. |
| Fourth bell | Get the first sustained encounter and the mana specialist. Compare two 3-minute practice runs with the same enemies. | Burst damage and sustained farming have different winners. |
| Bells five to seven | Recover one bell per district, open songs, dances and chants. Set the first two-skill priority. | Buffs must reach a beneficiary and stay affordable. |
| Bells eight and nine | Defeat two captains using a second saved preset. Unlock the full siege line and all professions. | The team can be rebuilt without losing levels. |

Aim for three characters within ten minutes, five during the first evening and nine by the end of the first week of casual play. These are playtest goals. Bell unlocks come from first clears with guaranteed rewards. No random hero draws, duplicate sacrifices or mandatory daily streak. Give new recruits the previous party's lowest active level and a usable starter set. Practice can preview a locked class, grants no loot and never changes the farm.

## Nine professions with a job to do

These nine names already exist in [the class catalogue](../../site/play/battle-group-classes.mjs). Preserve their recognizable roles. Their new rules below are original tuning proposals. The earlier [class kit](../../site/play/class-kits.mjs) provides vocabulary, not balance numbers. Each character has a basic action, two active decisions and two passives. Timings are seconds. Costs are MP. The second active of each performer offers a camp choice, one variant equipped at a time.

| Profession | Two active decisions | Two passives | What makes the slot worth taking |
|---|---|---|---|
| Oathkeeper, shield | Challenge costs 10, holds up to three enemies for 5, reuse 12. Interpose costs 8, redirects the next hit on a marked ally, reuse 8. | Brace reduces frontal hits while stationary. Anchor shortens forced movement. | Keeps a bow planted or saves a spell cast. Split attackers can get past it. |
| Ragebreaker, axe | Hook costs 8, pulls a second target into reach, reuse 10. Red Vow costs 6, activates under 30% HP, boosts ordinary swings for 8, reuse 30. | An ordinary axe hit can graze one adjacent foe. A heavy hit taken builds stagger resistance. | Thrives under sustained pressure. Once activated the vow survives healing. The healer never deliberately kills an ally. |
| Longshot, bow | Pin costs 6, slows an approaching target for 4, reuse 12. Sight costs 8, plants feet for up to 8, reuse 14. | Uninterrupted aim increases accuracy. Arrows ignore the first row when targeting exposed casters. | Kills backline threats without crossing the room. Forced movement ends Sight. |
| Flameweaver, staff | Ember costs 12, 2-second cycle, 170 base spell power. Kiln costs 26, 3-second cast, hits up to three clustered enemies, reuse 10. | Scorch increases the next fire hit once. Focus resists the first cast disruption after resting. | Melts plate, suffers against high magic defence. An empty staff gives a weak physical fallback. |
| Lifekeeper, crook | Stitch costs 14, heals one for 300, cast 1. Choir costs 32, heals three wounded allies for 160 each, cast 2, reuse 9. | Mercy improves direct healing under 25% HP. Vigil refunds part of an interrupted heal. | Saves burst victims. Two healers reserve different wounds. Excess healing earns nothing. |
| Wellspring, censer | Pour spends 28 to give 24 to one eligible ally, reuse 4. Still Water costs 14, removes one silence or slow, reuse 12. | Deep Reservoir regenerates 7 MP/s. Gauge prioritizes the ally missing the most usable MP. | Keeps spells running. Cannot recharge self or any other recharger. Cleansing consumes the budget for a transfer. |
| Wardchanter, sword | Cut interrupts an enemy wind-up, cost 8, reuse 12. Sing Keen or Shelter for increased physical crit chance or reduced incoming physical damage. | Breath recovers MP between pulls. Measure shortens stagger during a song. | Keen makes critical payoff more frequent. Shelter lets a healer spend fewer casts. |
| War Dancer, paired blades | Crosscut closes one rank for 8, reuse 8. Dance Edge or Flow for physical critical damage or faster, steadier magic casts. | Paired footing resists the first knockback. Rhythm reduces recovery after a completed basic attack. | Edge rewards chance buffs. Flow can exhaust casters faster if no MP is available. |
| Warcaller, mace | Rebuke weakens one enemy's physical attack for 6, cost 12, reuse 15. Chant Siphon or March for close basic-hit recovery or physical attack speed. | Resolve reduces fear duration. Bellows extends melee reach during a retreat. | Sustains an axe line. Ranged and skill attacks cannot feed Siphon. |

The initial professions are available to all ancestries. Use the existing five ancestry labels for body silhouettes and biography. No hidden racial stat penalty. Defer summoning until there is a measured budget for extra actors.

### What the simulation must distinguish

- One vitality bar and one MP bar per character. Start the level-normalized trial at 1,000 HP and 120 MP, with 3 MP/s unless overridden. Enemies and allies use the same time units. Paid bow techniques, melee abilities, heals, active buffs and spells spend MP. Ordinary attacks cost zero. At low MP, continue basic attacks and report missed spell opportunities. Rest is a selectable threshold between pulls, never an unexplained pause.
- Separate weapon attack, spell power, physical defence and magic defence. Initial mitigation is 100 divided by 100 plus the relevant nonnegative defence. Use fixed-point arithmetic and round down once at damage resolution. A 170-power spell versus 25 magic defence lands for 136 before elemental resistance. The same 170-power strike versus 150 armour lands for 68. Apply one resistance modifier after mitigation. Physical accuracy versus evasion and spell interruption are separate checks. No armour double-counting. Start at 20% physical critical chance and 1.75× payoff. Test spell criticals later.
- One active song, one dance and one chant. No duplicate stacking. A second singer can cover interrupted uptime but cannot double Keen. The opening rotation uses the order in the preset, with an explicit preview of each payer. A performance lasts 30 seconds, costs 24 plus 12 for each other active performance, and requires one uninterrupted second. A refresh excludes its own previous effect from the count. Each performer regenerates 1.5 MP/s while performing. The last performer paying 48 every 30 seconds runs a small deficit. Rotate order or allow gaps. Effects end on source death. The next cast preserves a configurable emergency reserve.
- Keen adds 20 percentage points of physical crit. Edge adds 0.75 to the crit multiplier. Flow shortens casts by 15% and halves disruption chance. Shelter cuts ordinary physical damage by 15%. Siphon restores 10% of actual primary-target basic melee damage up to 25 HP per swing and never exceeds missing HP. March speeds physical basics by 12%. Never pay lifesteal on absorbed damage, overkill, reflected hits, skills or secondary grazes.
- A front, centre and rear rank each contain three slots. A fighter moves one rank per movement action. Shields intercept one lane, melee attacks cross one gap, bows and direct spells cross three. Charge telegraphs and knockbacks make distance matter. Enemy priorities begin with an active taunt, then threat from damage and healing, then the nearest living opponent and stable slot order. Threat resets on each pull.
- Simultaneous events resolve in a documented order. Expire effects and regenerate, resolve movement and interrupts, reserve targets and MP, finish committed hits as a batch, apply deaths and trigger surviving low-HP reactions, resolve healing, then schedule respawn and loot once. No double credit on simultaneous lethal hits. Fallen heroes return between packs with a recovery delay. A wipe adds 20 seconds and loses the unfinished pack, with no loss of existing gear or experience.
- Use presets first. A healer reserves the most urgent unclaimed wound. The recharger prioritizes a healer below 30% MP, then a damage caster missing at least 24 MP. A tank guards a channeling ally. Open advanced priorities only when a player asks. Every failure should leave a short reason such as “Pour skipped 8 times because silence required cleansing.”

## Three hunting districts

The first world is one city, one safe camp and three repeatable districts. The party walks through a gate, fights groups that return in place and advances when the captain falls. A scouting card shows armour, magic defence, formation pressure, expected drop and incoming danger. Each district offers one safe route and one more demanding route. No global level gate prevents attempting the next captain.

| District | Common enemy and elite | Party decision | Captain and loot |
|---|---|---|---|
| Iron Foundry | Plate bearers block arrows. Smelters throw interrupting sparks. | Bring staff damage and MP supply. Shorten pulls to recover or shield the caster through a long chain. | The Crucible vents hot armour for one exposed interval. Coal glass improves focus equipment. |
| Broken Causeway | Lantern archers shoot across gaps. Chain wardens pull a backliner every third volley. | Plant Longshots behind a protector. Burst the warden or spend a slot on control. | The Rope Saint breaks the centre bridge. Wire makes anti-pull boots. |
| Ossuary | Ash hounds swarm the front rank. Mourners shield one another from spells. | Group an axe line around Siphon. Replace damage with a healer when burst exceeds recovery. | The Bone Mill punishes pulls larger than the party can hold. Bone rivets improve guard. |

An iron guardian, a distant marksman and a swarm should have different behaviour at **equal levels**. A bigger HP number alone never justifies a new district. Allow retreat and route changes. After an elite wipe suggest one specific change using the replay cause. If the party repeatedly wipes, fall back to the last cleared safe route only when that option is enabled.

## Gear and the reason to return

Three slots per hero in the first version. Weapon selects attack style, coat controls physical and magical protection, relic changes a rule such as resisting one pull or keeping the first cast steady. Starting gear follows the profession. Earned equipment stays in the account armoury. A preset can only equip an item once. An invalid swap shows the conflict before committing.

Use party experience shared equally among active characters, independent of last hit and healing volume. Keep the starter level curve shallow. The proposed first test grants 2% base power per level for five levels and 10% base attack for an entire weapon tier. Improvements should cross a useful hit threshold without drowning out a better party. Test this directly against the next section's gear-gap comparison.

Guarantee one material per ordinary pack, three per elite, and a first-clear relic blueprint per captain. Spend 12 matching materials on a chosen first upgrade. No failure roll. Additional loot may be cosmetic until the value of a guaranteed upgrade is measured. One currency pays for further fabrication. Show net material progress, next craft, and time to the next bell. No durability tax, random hero shop, paid rerolls, offline multiplier or trading in the first release.

A return summary shows three figures and a single decision. Example copy, not measured data: “312 packs · 28 minutes recovering · 2 upgrades ready. Your second caster ran out first.” Tap the cause to compare one substitution using the same pack sequence. Display net gain and the lost benefit. A support who improves survival should receive credit for prevented losses and effective transfers. Show overhealing and wasted drain separately.

## What the numbers say

See the [reproducible trials](ninth-bell-trials.md) for all assumptions, scripts and exclusions. These are independent paper models expressed in JavaScript. They do not measure production combat.

| Trial | Outcome | Design consequence |
|---|---|---|
| Three mages versus two with a recharger | At 30 seconds the third mage gives 45 casts versus 30. At one uninterrupted hour the recharger gives 3,600 versus 2,727. | Give the player a short captain fight and a long hunting route where the right ninth slot differs. |
| Same party with 10 seconds of rest after every 30 seconds | The third mage edges ahead, 2,721 versus 2,700. | Respawn pacing is a class balance variable. Show rest time before recommending support. |
| Five mages with two rechargers in the Foundry | Median 300 kills per hour against 227 for seven mages. Seven with 10% extra attack reach 244. | The right two supports overcame the weapon upgrade in this model. |
| Bows on the Causeway | Five bows plus two performers achieve 259 against 256 for seven bows, assuming perfect uptime. | A fragile advantage. A missed performance can reverse it. Never promise that a buff is always worth its slot. |
| Five axes and two performers in the Ossuary | Median 313 versus 244 for seven bows. | Next test must include hostile damage. Pure output may be useless without healing. |

The search found only three, five and two compositions respectively within 5% of the best median. **That is a warning.** The current simplified model favours too few parties. For a first playable test, require at least three materially different viable parties in each zone within 10% of the best net rewards. Include survival, MP costs for performers, overkill and stagger. Change monster mixes before adding blanket class buffs. Never assume a difference of three kills proves a player preference.

## Art and phone interaction

**Working palette:** charcoal #14171C, soot #282933, parchment #F0E2BC, brass #D9AA56, healing mint #77DBA0, mana blue #72BBFF, danger coral #FF756B. The mood comes from great weight, tarnished metal, ruined pointed arches and the contrast between a delicate ritual and a brutal battlefield. Each fighter carries a small brass bell. The company emblem is a cracked tuning fork woven through nine threads. Use original architecture, armour, emblems, weapons, figure proportions and silhouettes throughout.

- Build a portrait layout first at 360 × 640 CSS pixels. Reserve 44 px for the location and rate, 186 for enemies and attacks, 174 for the nine members in a three-by-three grid, 60 for the last decisive event and 60 for bottom navigation. Leave the remaining space for browser insets and resizing. On shorter screens let the document scroll vertically. No full-screen touch interception.
- The four large tabs are Hunt, Party, Gear and Map. Larger controls use at least 48 × 48 CSS pixels. Party changes use tap fighter, then tap destination. Drag is optional. Tapping the HP or MP strip on a fighter opens the same detail view as tapping their name. Keep the essential summary on the card. Do not rely on hover, colour alone or tiny clickable buff icons.
- The first battle uses flat circles, short names, simple weapon silhouettes, two bars and three shared performance indicators. The two highest priority actions are “Compare team” and “Hunt here”. Practice never pauses the profitable route. A narrow, dismissible event strip shows only events that explain a change, such as a resist, a depleted caster or a taunt ending.
- Once the rules pass, create nine original 24 × 32 pixel fighters on a common baseline, rendered at integer scale where possible. Give each a distinct outline, including a square shield, hanging censer and split bow. Start with idle, attack, hurt and down poses. Share footsteps, sparks and shadows. Recolour variants only after silhouettes pass a monochrome test. Use a clear system font for all numbers and text. Pixel lettering is reserved for headings.
- Reduce effects when requested. A predicted hit is a thin line, a resolved hit gets a short impact mark, and a heal gets a cross plus amount. Screen readers get a deliberate summary on request rather than hundreds of live damage readings. Check the [target sizing guideline](https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html) and [game contrast guidance](https://gameaccessibilityguidelines.com/provide-high-contrast-between-text-ui-and-background/). The 48 px target is this game's design choice.

## One implementation route

Build a separate game mounted at a new path on the existing site. Keep a separate source directory, static bundle, versioned rules, save tables and release switch. Reuse the Django sign-in and PostgreSQL host. Only the authenticated account ID crosses the boundary. Visiting the new path for the first time creates a fresh profile in one transaction. No account copy and no second registration. The legacy character roster stays in its own game.

| Reuse | Change for this game |
|---|---|
| [Public routing](../../account_lab/vigil_lab/public_urls.py), [save checks](../../account_lab/vigil_lab/views.py) | Verify the existing session and CSRF. Accept versioned commands such as set formation, change route or craft. Derive owner, time and rewards on the server. Never accept a balance from the browser. |
| [Bounded battle worker](../../account_lab/vigil_lab/pvp/battle.py) and [system lab](../../tools/system-lab.mjs) | One pure JavaScript rules module shared by preview and authoritative evaluation. Reuse bounded requests and process limits. One invocation per settlement batch, never per actor or animation. |
| [Status icons](../../site/play/arena-buff-icons.mjs) and [mobile smoke tests](../../tools/browser-smoke.mjs) | Keep accessible labels and device testing. Use semantic HTML controls and one small Canvas battlefield. Only interpolate presentation locally. |
| [Save recovery patterns](crash-recoverable-browser-saves.md) and [reward settlement](idempotent-reward-settlement.md) | Keep client UI settings separate from canonical progress. Test a restore of one game while confirming the other game's account, profile and progress remain unchanged. |

**Reject three tempting shortcuts.** In-place expansion of the [seven-slot model](../../site/play/battle-group.mjs) risks old encounters, saved identities and replays. Extending the [short farm estimate](../../site/play/farm-zone.mjs) can miss late mana exhaustion. A permanently running per-player process wastes capacity while nobody is watching. Use an on-demand simulation with stable event ordering and one revisioned state per party.

### Time, saves and abuse prevention

1. On a command, read the party revision, roster and server timestamp. Settle the prior configuration to that timestamp. Process elapsed time in integer milliseconds. Jump between the next attack, recovery threshold, movement, spawn, expiry or completion. Use a stable slot tie-breaker. Record seed and random draw positions separately for combat and loot.
2. Persist remaining HP and MP, threat, enemies, actions in flight, cooldowns, targets, expiring effects, regeneration remainders, next respawn, elapsed-time cursor, loot cursor, inventory, rules revision and equipped preset. Store absolute event times in the simulation's own clock. A tab becoming hidden cannot award extra resources. [Background tab throttling](https://developer.mozilla.org/en-US/docs/Web/API/Page_Visibility_API) makes browser ticks unsuitable as the clock.
3. Compute a bounded batch outside the database transaction. In a short [atomic transaction](https://docs.djangoproject.com/en/5.2/topics/db/transactions/) lock the party row, compare the revision and cursor, write progress and the unique command result together. On conflict discard the candidate, fetch the accepted result or recompute. Use a unique owner and request ID. Never process craft costs or a boss claim twice. Follow [PostgreSQL locking semantics](https://www.postgresql.org/docs/16/explicit-locking.html).
4. If a batch exhausts its time budget, persist the exact next event and return remaining simulation time. Never discard an absence or mint loot from an extrapolated winning window. During catch-up, queue formation changes behind the elapsed work. Compare 8 hours with 480 one-minute entries, irregular chunks, same-timestamp reconnects and a long absence. Include a late wipe and a cooldown straddling a split.
5. Existing active login sessions authorize entry. Ban and logout checks apply before every protected command. Keep professions and loot game-specific. Store no passwords in game state. An encrypted database backup can contain personal data even if the progress restore deliberately excludes account records.
6. Before the new game accepts player data, add its explicit table inventory to its own restore routine. The present Vigil recovery tool is scoped to the current game. Review session invalidation separately because a shared login makes global session deletion affect both games. Keep independent game restore controls, dated readable source copies and matching encrypted progress snapshots. The smoke test must restore an older game copy in isolation before rollout.

### What gets built, in order

| Step | Deliverable | Pass condition before moving on |
|---|---|---|
| 1 | Headless nine-member rules, scripted enemies, one guaranteed loot item and fixed presets | Three distinct zone winners, one support substitution beats a 10% attack advantage, and an opposite example on a short pull. No zero-cost infinite loop. |
| 2 | Portrait browser trial with all slots open in practice | From a single screen, identify the first resource failure and replace one member in three taps or fewer. Test 320, 360 and 412 px widths, keyboard and touch, portrait and landscape. No clipped controls. |
| 3 | First bell through third captain with the real unlock curve | Each starter reaches the third bell alone with guaranteed rewards. Replay a wipe without losing gear. Demonstrate two different presets completing the same captain. |
| 4 | Authenticated saves, deterministic catch-up and recovery | Existing and new accounts, concurrent tabs, interrupted write, duplicate request and version rollback pass in disposable databases. A restored profile completes a fight and saves again. |
| 5 | Controlled release on a separate route | Verify the active revisions, battle, save, reload, offline return, manual sign-out and old-game access using a test identity. Close the route on failure. No player migration. |
| 6 | Original sprites, additional enemy behaviours, then cooperative gate siege | Art remains legible on a phone. Shared rewards settle once even if two devices reconnect. Add ranked duels only after a stable PvE loop. |

All work uses the existing repository workflow, browser tests, free local tooling and current host. No third-party game assets, paid model calls, permanent multiplayer server or separate account service are needed to prove the loop. The plan can be implemented and tested by one developer. It cannot prove human enjoyment automatically. The key observable is whether a player voluntarily tests a second lineup after learning the cause of the first loss.

## Historical evidence and limits

Read [party research 01](party-resource-evidence.md) for existing code and [party research 02](party-rotation-evidence.md) for the earlier 31-class comparison and period rotation calculations. This study narrows the launch roster to nine. The following links are evidence about the kinds of decisions players made. Community databases and period discussions cannot establish every official server constant.

| Evidence | Decision it suggests |
|---|---|
| [Paladin](https://lineage2wiki.org/interlude/class/paladin/) and [Frenzy](https://lineage2wiki.org/interlude/skill/176/frenzy/) | Give protection a target and a low-HP window a real payoff. Test healing just before and just after the trigger. |
| [Hawkeye](https://lineage2wiki.org/interlude/class/hawkeye/) and [Hydro Blast](https://lineage2wiki.org/interlude/skill/1235/hydro-blast/) | Ground the distinction between stationary ranged output and a school-specific spell in enemy movement and resistance. |
| [Bishop](https://lineage2wiki.org/interlude/class/bishop/), [Elder](https://lineage2wiki.org/interlude/class/elder/) and [Shillien Elder](https://lineage2wiki.org/interlude/class/shillien_elder/) | Group healing, restoring MP and increasing magical power solve different problems. Exclude recharge loops. |
| [Swordsinger](https://lineage2wiki.org/interlude/class/swordsinger/), [Bladedancer](https://lineage2wiki.org/interlude/class/bladedancer/) and [cast protection](https://lineage2wiki.org/interlude/skill/276/dance-of-concentration/) | Critical frequency and payoff can multiply. Reliable casting can trade MP for damage. |
| [Warcryer](https://lineage2wiki.org/interlude/class/warcryer/) | Eligibility determines which party benefits from hit-based recovery. |
| [2007 upkeep discussion](https://interlude.wiki/retail/t-175661-sword-singer-or-blade-dancer.html) and [party economics discussion](https://interlude.wiki/retail/t-119883-discussion-xp-party-vs-money-party.html) | The order of performances and time between packs matter. The second discussion predates Interlude and is context only. |

The historical game is a reference for role interaction. All new rules, economy values, setting and visual design above are proposals for an original work.
