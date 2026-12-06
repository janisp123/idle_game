# The Long Vigil: casual six-month progression

**Task:** VIGIL-CASUAL-PACING-001, owner-approved on 2026-12-06. Baseline live assets: `5999b156cd7c302be0c8b092ebeb4ba7e2b379b5`. Candidate in calibration, not live.

A returning player with brief check-ins and ordinary missed days should reach the active game's max skills, unlock all seven slots, max one chosen class per fighter, and fully upgrade those seven equipped builds in about six calendar months. An alternate class starts from its own earned mastery, not the fighter's best class. This is a target, not a calendar gate, leaderboard handicap or extra playtime cap. A full offline bar banks no extra levels. Advancement and gear changes apply only on return or during foreground play.

The baseline mixed a 10-second Fighting cycle with XP units from old 200-second bouts. It also stopped all offline combat settlement at the first full Fighting bar, so an unrelated full bar could starve roster tracks. The candidate credits public recruited-roster practice faster (character 24×, selected class 20×, selected stance 24×, Teamwork 16×), leaves earned XP and thresholds intact, and keeps offline arena bouts going after the shared Fighting bar fills. Recruitment thresholds, combat resolution, offline rank and gate levels are unchanged. The public recruited-roster smith charges 6% of the old cumulative equipment price (existing purchases and wallet untouched); the five-piece final kit per fighter was previously sized for a very different economy. Both tested cohorts reached all equipped gear under this pricing. Legacy fixtures and retired noncombat activities retain their own prior behavior.

## Validation

- `node --test tools/test_vigil_casual_progression.mjs`: focused save, clock, cap, class isolation and smith checks.
- `node tools/vigil-casual-progression.mjs 20261206 casual changed`: real live game modules, a fresh save, 3 foreground minutes on five days per week, and switches to one specialization per fighter as it becomes available. The comparison `active` profile uses 30 minutes every day. Both use actual elapsed combat, coins, shop, and current cap rules rather than giving levels or gear away. Synthetic schedule and builds do not prove all real-world habits or rank outcomes.
- The active skill target here includes Fighting at the top equipment unlock (50), Teamwork at its cap and each fighter's selected stance. The public arena does not expose the retired noncombat skill lanes. Additional optional classes and stance loadouts are not counted in the one-build completion benchmark.

Do not mark the six-month target complete until the full simulation outputs and CI are recorded.

### Confirmed settlement order

Run the offline arena settlement first. Deduct the clan's share from eligible payouts before handing the net player balance to the smith. Both earned levels and gear upgrades apply only on entry or in foreground play. The clan deduction test positions the wallet so it could buy the next armour piece if the donation were skipped, and verifies that the actual login refuses the purchase. The updated save-integrity fixtures compare 1-, 7- and 30-day absences against the exact frozen arena schedule, test gross payout and clan conservation, and verify that neither rank nor player levels advance while away.

### Casual cohort result

Seed `20261206`, five days a week, three foreground minutes per visit and one chosen specialization per fighter. Completed on **day 157**, after 113 visits: all seven fighters at character, selected stance and chosen class level 50, Teamwork 50, Fighting past the top gear gate, and all 35 equipped pieces S Masterwork. Day 90: all seven unlocked, Teamwork 50, chosen-class levels 35/33/28/23/18/13/8. Day 150: six chosen classes capped and 30/35 pieces maxed; the last fighter’s mastery, not a calendar restriction, was the remaining gate. This is one synthetic casual route, not a promise for every possible build or visit pattern. 

The more active cohort (seed `20261207`, 30 foreground minutes daily) completed on **day 104** after 105 visits with the same seven level-50 builds and 35 S Masterwork pieces. The seeds differ, so this is a representative comparison, not a controlled estimate that more play always saves exactly 53 days. The direct foreground regression separately verifies that multiple levels can activate without waiting for the next login or day.

Focused progression and donation checks passed locally (six cases). The nine offline save-integrity fixtures passed, and the complete GitHub gate passed at `52dc3afe1de10827e832d436d334aa210b3d3005`. This report update requires its own normal GitHub gate; production was not changed.
