# The Long Vigil: casual six-month progression

**Task:** VIGIL-CASUAL-PACING-001, owner-approved on 2026-12-06. Baseline live assets: `5999b156cd7c302be0c8b092ebeb4ba7e2b379b5`. Candidate in calibration, not live.

A returning player with brief check-ins and ordinary missed days should reach the active game's max skills, unlock all seven slots, max one chosen class per fighter, and fully upgrade those seven equipped builds in about six calendar months. An alternate class starts from its own earned mastery, not the fighter's best class. This is a target, not a calendar gate, leaderboard handicap or extra playtime cap. A full offline bar banks no extra levels. Advancement and gear changes apply only on return or during foreground play.

The baseline mixed a 10-second Fighting cycle with XP units from old 200-second bouts. It also stopped all offline combat settlement at the first full Fighting bar, so an unrelated full bar could starve roster tracks. The candidate credits public recruited-roster practice faster (character 24×, selected class 20×, selected stance 24×, Teamwork 16×), leaves earned XP and thresholds intact, and keeps offline arena bouts going after the shared Fighting bar fills. Recruitment thresholds, combat resolution, offline rank and gate levels are unchanged. The public recruited-roster smith charges 6% of the old cumulative equipment price (existing purchases and wallet untouched); the five-piece final kit per fighter was previously sized for a very different economy. This pricing is provisional until the simulation succeeds. Legacy fixtures and retired noncombat activities retain their own prior behavior.

## Validation

- `node --test tools/test_vigil_casual_progression.mjs`: focused save, clock, cap, class isolation and smith checks.
- `node tools/vigil-casual-progression.mjs 20261206 casual changed`: real live game modules, a fresh save, 3 foreground minutes on five days per week, and switches to one specialization per fighter as it becomes available. The comparison `active` profile uses 30 minutes every day. Both use actual elapsed combat, coins, shop, and current cap rules rather than giving levels or gear away. Synthetic schedule and builds do not prove all real-world habits or rank outcomes.
- The active skill target here includes Fighting at the top equipment unlock (50), Teamwork at its cap and each fighter's selected stance. The public arena does not expose the retired noncombat skill lanes. Additional optional classes and stance loadouts are not counted in the one-build completion benchmark.

Do not mark the six-month target complete until the full simulation outputs and CI are recorded.
