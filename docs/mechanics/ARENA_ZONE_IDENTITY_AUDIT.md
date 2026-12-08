# Arena zone identity audit · 2026-12-08

Status: read-only analysis of production gameplay at `af42686f6fa36021c5cc7c9124d531f1edf77208`; no gameplay changes.

## Method
Run `node tools/arena-zone-audit.mjs` against the cited source. The harness directly uses the resolver with Arena tactics v1, group rules 10, party-wide buffs, three matched seven-character rosters at the same mastery/gear/attribute-effort budget and eight fixed seeds mirrored over both sides. Each pair gets 16 fights per zone (384 total). No clan/raid bonuses, ranking or persistent state. The rosters all use the same tank/healer/support core and change the four remaining picks. These curated endgame matchups diagnose terrain effects, not population-wide balance.

| Zone | Grid | Wall / tree / mud | Front gap (example pair) | Ranged vs brawlers | Ranged vs skirmishers | Brawlers vs skirmishers | Mean first damage, rounds |
|---|---:|---:|---:|---:|---:|---:|---:|
| Open Field | 12×7 | 0 / 0 / 0 | 9 | 13–3 | 13–3 | 8–8 | 7.75 |
| Narrow Bridge | 11×7 | 12 / 0 / 0 | 8 | 16–0 | 15–1 | 4–12 | 6.96 |
| Ruined Streets | 9×7 | 2 / 0 / 0 | 6 | 4–12 | 4–12 | 13–3 | 4.40 |
| Walled Courtyard | 9×7 | 0 / 0 / 0 | 6 | 4–12 | 15–1 | 11–5 | 3.52 |
| Gatehouse Chamber | 8×7 | 0 / 0 / 0 | 5 | 1–15 | 2–14 | 10–6 | 3.21 |
| Dense Forest | 10×7 | 0 / 4 / 0 | 7 | 7–9 | 11–5 | 6–10 | 4.92 |
| Grand Hall | 9×7 | 0 / 0 / 0 | 4 | 3–13 | 12–4 | 13–3 | 2.92 |
| Marshland | 11×7 | 0 / 0 / 21 | 8 | 10–6 | 11–5 | 6–10 | 10.25 |

## Recommendation

The zones already change results, but their identities are uneven and visually too subtle. All measured boards had seven rows, and seven rows only comes from roster height. The bridge has a central three-row passage for full teams but loses all wall tiles with three or fewer rows. Gatehouse is smaller but still an 8×7 open rectangle; frontlines in the sampled setup begin five columns apart. Walled Courtyard has no wall tiles. Ruined Streets has only two wall tiles and Forest has four trees at full size. The UI fills the same display width with each board.

1. Give geometry actual shape: broad open field, consistently one- or two-lane bridge, cramped gatehouse with no back row, and an expansive marsh with slow but transparent mud plus a firm flank. Use terrain-defined dimensions with enough validated legal spawn positions, including seven-per-side and very small parties.
2. Establish meaningful tradeoffs from geometry first. Consider lawful corner/healing lines and preserve counterplay: do not make choke maps automatic wins for tank walls or long boards automatic wins for bows. Use visible tile boundaries and a consistent tile scale as space permits on mobile.
3. Preserve frozen v1 fights and existing saves; introduce new geometry under a new Arena-only version. Reuse these exact paired seeds to check that each priority map offers a distinct advantage without making outcomes automatic. Changes to live rules are not part of this audit.
