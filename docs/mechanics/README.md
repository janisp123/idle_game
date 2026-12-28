# Game mechanics source map — The Long Vigil

The public [landing page](../../site/index.html) links to [Play Now](../../site/play/index.html). The play document loads [manager-app.mjs](../../site/play/manager-app.mjs) and the app delegates settlement to [arena-manager.mjs](../../site/play/arena-manager.mjs). The source determines implemented behavior. Use [approved decisions](../DECISIONS.md) for intended scope and the [active backlog](../TD_LIST.md) for pending acceptance.

## Current implementation

[Recruit prices and grade transitions](RECRUIT_PRICES.md)

[Support choices, healing and the seventh party slot](SUPPORTS.md)

[Clan Wars, challenge roles and remaining HP](CLAN_WARS.md)

[Ranked challenges, Arena points and shared equipment](RANKED_ARENA.md)

| System | Primary source | Evidence |
| --- | --- | --- |
| Public manager, saves and frozen offline settlement | [arena-manager](../../site/play/arena-manager.mjs), [manager lanes](../../site/play/manager-lanes.mjs), [engine](../../site/play/engine.mjs) | [Manager integration](../../tools/test_manager_integration.mjs), [arena-only contract](../../tools/test_arena_only.mjs), [stabilization audit](STABILIZATION_AUDIT_20261128.md) |
| Recruitment, class stages, stances and active-only choice progress | [Battle Group](../../site/play/battle-group.mjs), [class registry](../../site/play/battle-group-classes.mjs), [editor](../../site/play/battle-group-editor.mjs) | [Roster and progression tests](../../tools/test_battle_group.mjs), [manager integration](../../tools/test_group_manager.mjs) |
| Six individual attributes and automatic coin equipment upgrades | [Character attributes](../../site/play/character-attributes.mjs), [group equipment and upgrades](../../site/play/battle-group.mjs), [smith quotes](../../site/play/smith.mjs) | [Individual stats design and provenance](INDIVIDUAL_STATS_PLAN.md), [automatic group upgrade tests](../../tools/test_battle_group.mjs), [coin receipts](../../site/play/coin-history.mjs) and [receipt checks](../../tools/test_coin_history.mjs) |
| Ten-second arena, terrain, favorites, clone rank and analytics | [Battle timeline](../../site/play/battle-group-timeline.mjs), [terrain](../../site/play/arenas.mjs), [preferences](../../site/play/arena-preferences.mjs), [rank](../../site/play/battle-group-rank.mjs), [group analytics](../../site/play/battle-group-analytics.mjs) | [Timeline tests](../../tools/test_group_timeline.mjs), [terrain tests](../../tools/test_eight_arenas_v8.mjs), [preferences tests](../../tools/test_arena_preferences.mjs) |
| Real group combat, main class skills and specialization kits | [Team resolver](../../site/play/team-combat.mjs), [abilities](../../site/play/class-ability-policy.mjs), [class kits](../../site/play/class-kits.mjs), [versioned counter rules](../../site/play/group-counter-rules.mjs) | [Group combat tests](../../tools/test_group_combat.mjs), [class identity guide](CLASS_TACTICAL_GUIDE.md), [endgame checks](../../tools/test_group_endgame.mjs) |
| Tower and personal raid qualification | [Endless Tower](../../site/play/endless-tower.mjs), [raid session](../../site/play/raid-session.mjs), [raid rules](../../site/play/raid-rules.mjs) | [Tower tests](../../tools/test_endless_tower.mjs), [raid design and provenance](RAIDS_PLAN.md). New personal raids use group combat rule 5 and [personal pursuit version 2](RAIDS_PLAN.md#personal-raid-pursuit-and-frozen-attempts). Frozen version 1 keeps the original targeting. |
| Local clan membership, treasury, buildings and weekly raids | [Alpha clan](../../site/play/alpha-clan.mjs), [clan raid](../../site/play/clan-raid.mjs) | [Clan tests](../../tools/test_alpha_clan.mjs), [progression tests](../../tools/test_clan_progression.mjs), [buildings plan](../CLAN_BUILDINGS_PLAN.md) |

## Arena specialization milestones

The [specialization progression report](SPECIALTIES.md) covers the compatible reader, the 31 level 40 and 50 paths, the guide and the seeded comparison. Read the [effect registry](../../site/play/specialty-skills.mjs) for exact triggers.

## Continuous normal PvE

[Monster farming and personal reset](MONSTER_FARMING_PLAN.md) describes the versioned zone session, account boundary and verification.

## Validation and calibration

- Use the [stabilization test sequence](STABILIZATION_EXECUTION_PLAN.md) and [S00 results](STABILIZATION_BASELINE_RESULTS.md) for save, offline and browser verification. [Browser smoke](../../tools/browser-smoke.mjs) serves the Pages entry locally and checks mobile and desktop behavior. Document exact baselines and preserve deterministic frozen outcomes when editing formulas.
- Keep playable changes and their mechanics documentation in the same PR. [System lab](SYSTEM_LAB.md) and [combat simulator](COMBAT_SIMULATOR.md) are developer references. Their scenarios span multiple historical engine generations. The [simulation evidence inventory](SIMULATION_EVIDENCE_INDEX.md) links raw runs, compact aggregates and executable consumers.
- Numerical endgame calibration and open functional follow-ups are tracked in the [active backlog](../TD_LIST.md). Treat design plans and prior combat screens as evidence at their recorded revision.

## Historical UI fixtures

The two published HTML entries reach 63 browser modules. The historical app, character stats, combat flow, login report UI and renderer, result readout and team view live in [developer fixtures](../../tools/fixtures/legacy-ui). The localhost smoke servers still serve their historical page and module URLs. The source is recoverable at [the pre-relocation revision](https://github.com/janisp123/idle_game/tree/05c77f549c468c19db283bb1d2b28073b04bf704/site/play).

The current public graph still reaches the legacy work lane and migration paths through the manager. Current personal raids still use rule 5. The fixture relocation leaves both published HTML entries and all reachable modules byte-for-byte intact.

## Historical specifications and research

The [previous handbook](https://github.com/janisp123/idle_game/blob/8053f7890154e5fcf728f3a242b14355e9fb1132/docs/mechanics/README.md) preserves its candidate notes, links and numerical examples. [Resource and crafting](RESOURCES.md), [queued activities](SCHEDULING.md), [prototype progression](PROGRESSION.md), [old combat](COMBAT.md), [manager redesign](MANAGER_IMPLEMENTATION_PLAN.md) and the [two-fighter plan](TEAM_IMPLEMENTATION_PLAN.md) describe prior implementations and supply fixture context. The [research map](../RESEARCH_MAP.md) leads to optional engineering research.
