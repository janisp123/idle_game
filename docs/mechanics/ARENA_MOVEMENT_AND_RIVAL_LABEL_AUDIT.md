# Arena movement and rival level audit

2026-12-09 · Read-only gameplay audit. Production release ref examined: `49a7dd0447ade9b996741b89e94ad44844f0b43e`. No gameplay changes.

## Movement

Ran 320 seeded Arena-engine fights (all eight Arena maps, five seven-slot class lineups, seeds 0–7). Use group combat rules 10, Arena tactics 1, team instincts 1, team focus 1 and class instincts enabled. Build five wrapping seven-slot batches in the declared `GROUP_CLASSES` order, and use enemy batch `(playerBatch + 2 + seed % 2) % 5`. Shared stats STR/DEX/END 3, skill 10, difficulty 0, teamwork 15 per team. Compare consecutive event `vitals` with Manhattan distance by actor, and sum moved tiles per combat round. Spawning does not count. A single event can contain multiple actor changes; match exactly by actor ID rather than attributing all movement to the event actor.

| Finding | Evidence |
| --- | --- |
| Standard voluntary moves take one orthogonal tile | `adjacent`, `move`, and `instinctStep` in `team-combat.mjs`; the path search commits only its first tile. |
| Swiftblade is the only explicit two-step dash | `class-kits.mjs` and `class-ability-policy.mjs`; observed on Open Field seed 0, round 1. Trickblade and Nightblade only took one voluntary tile in the sample. |
| All three bow specializations took at most one tile per event and per combat round in this sample | Longshot, Windbow, Blackbow. Any ally adjacent to a qualified shield bearer can change tiles on a different character's turn via interception; Longshot and Windbow did get displaced in the sample, but did not exceed one total that round. |
| Other roles can travel two tiles in a round without taking a two-tile action | A melee shield interception swaps adjacent allies independently of their own turn. Example: Blademaster, Walled Courtyard, seed 4, round 8, accumulated two one-tile changes. |
| Display can skip events | `liveArenaEventIndex` maps elapsed time to a current event. The board projects deltas between that event and the prior recorded event, not necessarily the most recent event the browser rendered. Visual jumps are not independent moves. |
| Queen Ant uses different rules | Python resolver uses one adjacent step per move by role, including the 3×3 boss. It does not receive rogue specialization. Source inspection only for this mode; the seeded run covered Arena. |

Recorded maxima (class, role, single event max, round max, voluntary event max, interception displacements, first event/round over 1):
```text
battles 320
blademaster melee 1 2 1 54 {"terrain":"walled_courtyard","seed":4,"round":8,"type":"approach","actor":"player:3","dist":1,"sum":2}
linebreaker melee 1 2 1 32 {"terrain":"narrow_bridge","seed":6,"round":14,"type":"intercept","actor":"enemy:3","dist":1,"sum":2}
oathkeeper tank 1 2 1 102 {"terrain":"narrow_bridge","seed":2,"round":39,"type":"intercept","actor":"enemy:5","dist":1,"sum":2}
grimwarden tank 1 2 1 86 {"terrain":"narrow_bridge","seed":5,"round":39,"type":"approach","actor":"enemy:6","dist":1,"sum":2}
trickblade melee 1 2 1 13 {"terrain":"open_field","seed":5,"round":56,"type":"intercept","actor":"enemy:3","dist":1,"sum":2}
longshot ranged 1 1 1 3 null
flameweaver mage 1 2 1 9 {"terrain":"dense_forest","seed":7,"round":29,"type":"retreat","actor":"enemy:6","dist":1,"sum":2}
gravebinder mage 1 1 1 9 null
beastcaller summoner 1 2 1 6 {"terrain":"ruined_streets","seed":7,"round":47,"type":"retreat","actor":"enemy:1","dist":1,"sum":2}
lifekeeper healer 1 2 1 28 {"terrain":"open_field","seed":3,"round":54,"type":"retreat","actor":"enemy:2","dist":1,"sum":2}
runesage support 1 1 1 0 null
grovewarden tank 1 2 1 64 {"terrain":"narrow_bridge","seed":3,"round":13,"type":"intercept","actor":"player:4","dist":1,"sum":2}
wardchanter support 1 2 1 9 {"terrain":"narrow_bridge","seed":0,"round":38,"type":"intercept","actor":"enemy:4","dist":1,"sum":2}
swiftblade melee 2 2 2 12 {"terrain":"open_field","seed":0,"round":1,"type":"dash","actor":"player:6","dist":2,"sum":2}
windbow ranged 1 1 1 6 null
frostweaver mage 1 1 1 3 null
spiritcaller summoner 1 1 1 0 null
wellspring healer 1 2 1 29 {"terrain":"open_field","seed":5,"round":37,"type":"intercept","actor":"player:4","dist":1,"sum":2}
dreadguard tank 1 2 1 84 {"terrain":"narrow_bridge","seed":0,"round":8,"type":"intercept","actor":"enemy:4","dist":1,"sum":2}
war_dancer support 1 2 1 25 {"terrain":"open_field","seed":2,"round":62,"type":"intercept","actor":"enemy:4","dist":1,"sum":2}
nightblade melee 1 2 1 21 {"terrain":"narrow_bridge","seed":6,"round":40,"type":"intercept","actor":"player:4","dist":1,"sum":2}
blackbow ranged 1 1 1 0 null
galescourge mage 1 1 1 0 null
shadebinder summoner 1 1 1 0 null
bloodsage healer 1 1 1 0 null
ragebreaker melee 1 1 1 0 null
ironfist melee 1 1 1 0 null
hexchief support 1 1 1 0 null
warcaller support 1 2 1 12 {"terrain":"walled_courtyard","seed":2,"round":43,"type":"retreat","actor":"enemy:0","dist":1,"sum":2}
scrapbreaker melee 1 2 1 50 {"terrain":"open_field","seed":5,"round":52,"type":"intercept","actor":"enemy:6","dist":1,"sum":2}
forgecaller summoner 1 1 1 15 null
```

## Arena rival levels

The card in `arena-view.mjs` renders class mastery, not character level. Tested a 7-slot lineup with character levels 19/12/13/12/7/13/7 using `rankProfile` and `buildGroupCloneTeam`: rival character levels match these slots, while every rival shows mastery 1 at grade 0, 5 at grade 1, and 10 at grade 2. These rivals are synthetic. Grade is chosen by the saved Arena bracket and live results, not average roster level; three consecutive live wins promote, two losses demote, and offline settlement does not change grade. Both character and mastery levels are available in the existing detail panel. Recommended follow-up: show character level on roster cards and explicitly label mastery in details; keep balance separate.

No claim about which move appeared in the player's exact fight, whose event log was not available.

### Why the Lv 5 bracket can be a large jump

Rank grade 0 uses a complete poor non-grade kit; grade 1 budgets a complete common F-grade kit (weapon and four armour slots) with its corresponding expertise. At full proficiency, the raw weapon/armour gear multiplier for common F is `1.35 × 1.04 = 1.404` versus `1.00` for poor non-grade. This is a gear contribution, not a 40.4% total damage or HP claim. The bracket also increases teamwork and mastery. Class mastery alone is therefore not a reliable cross-team power comparison. Coordinated targeting favors a reachable opposing healer first, and a lineup with several ranged casters can pressure a melee-heavy lineup while it closes distance, depending on cover and taunts. An individual fight needs the frozen gear, positioning, and events to attribute the loss.
