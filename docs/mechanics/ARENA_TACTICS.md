# Arena tactics v1
New Arena bouts freeze their tactics version, so an already-started fight keeps its original rules and results. Raids and the Endless Tower are unchanged.

- The two teams take opposite ends of each map with frontline and rear ranks intact. One cardinal step counts as one square. Attacks reach 1 square in melee or at most 3 at range. Direct heals reach 3.
- Trees and solid walls block movement, arrows, spells and direct heals; marsh mud slows movement without blocking sight. Paths use walkable squares and route around occupied tiles. Party-wide support remains stackable and is not a direct heal.
- A tank screens vulnerable teammates and chooses a 3×3 taunt around itself or a single target up to 3 squares away. Taunted foes prioritize the tank for their next two turns without ignoring reach, and cannot be re-taunted immediately.
- Damage dealers prefer exposed priority targets over a healthy tank. Melee and summoners respond to threats on their back line; mages with splash look for clusters and Frostweavers prefer threats near vulnerable allies. Healers prefer endangered allies and reposition for a clear line. Supports retain existing class-specific team buffs and protective effects.
- The replay uses the same map and recorded actions. Tuning may change with alpha playtesting.

Reusable entry points: `site/play/arena-tactics.mjs` defines terrain, reach, taunt selection and targeting. `node --test tools/test_arena_presentation.mjs` checks the rules against the resolver across all eight zones.
