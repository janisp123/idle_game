# Arena specialization unlocks

VIGIL-SPECIALTIES-001 · 22 December 2026 · tested candidate against [#369](https://github.com/janisp123/idle_game/pull/369), tree `6ae87561`. See [the data and effects](../../site/play/specialty-skills.mjs) and [boundary tests](../../tools/test_specialties.mjs).

## What the player chooses

At character level 30 each fighter keeps the existing specialization, passive and two automatic abilities. At 40 and 50 that fighter learns one more skill. Mastery controls the strength of the learned effects from half to full. A change of race uses that race's current level. The character guide shows both later skills before they unlock. No skill points or manual casts.

A War Dancer helps physical parties and then adds critical damage. A Wardchanter layers physical protection and then magic protection. An axe fighter gets a last chance at 30% health. Each of four summoners and the Grimwarden has a named companion. It joins every third landed strike and uses its owner's target, hit roll and one board tile. A small badge marks bonded fighters. The battle still has at most seven fighters per side. The companion never earns separate credit.

Only the strongest instance of a particular new party benefit applies. Distinct abilities can combine. All bonuses are computed from the participants frozen at the opening. The effects use existing hit, defence, recovery and heal decisions. There is no new animation loop, random stream, path search or save history.

## Reference and scope

The historical class references informed the roles. The unlock schedule, names, thresholds beyond the low-health example and coefficients belong to this game's own combat rules.

- [Party dancing](https://lineage2wiki.org/interlude/skill/275/dance-of-fury/), [physical protection](https://lineage2wiki.org/interlude/skill/264/song-of-earth/) and [magic protection](https://lineage2wiki.org/interlude/skill/267/song-of-warding/) inform the two distinct support paths. Existing tempo already changes recovery. Further speed increases could remove entire turns.
- [Frenzy](https://lineage2wiki.org/interlude/skill/176/frenzy/) and [Guts](https://lineage2wiki.org/interlude/skill/139/guts/) support a low-health offensive and defensive identity. Bonuses disappear once healed above the threshold.
- [Warlock servitors](https://lineage2wiki.org/interlude/skill/1331/summon-feline-queen/) and [elemental support](https://la2wiki.com/interlude/class/elemental-summoner) inspired the attached helpers. An independent body would compete for space and change the action budget.
- Other role references include [archer mobility](https://la2wiki.com/interlude/class/silver-ranger), [healing](https://la2wiki.com/interlude/class/bishop), [curses](https://lineage2wiki.org/interlude/skill/1263/curse-gloom/) and [party chants](https://la2wiki.com/interlude/class/warcryer).

New Arena fights and their opponents use the same revision. Legacy fights, casual PvP, Tower, raids and World Boss keep their frozen rules. A new reader accepts the old formats and Arena revision 2 with layout 1 and fence 14. Activate only after the reader is verified on the live site. After activation use that reader as the earliest rollback. A revision 2 fight must remain readable and deterministic across a rollback.

## Evidence

Run `node tools/specialty-bench.mjs --battles 10000 --seed 20261222` from the repository root. This samples 10,000 fights per version in mirrored pairs across the eight Arena maps, rotating all 31 paths through three- and seven-member teams. The same rank 7 gear and mastery 50 isolate character levels. Count round limits separately from wins. The tool also checks full replay, settlement and repeat determinism once per sampled map, size, level and revision.

| Character level | Rules | Wins | Losses | Round limits | Total rounds | Measured ms |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| 30 | Previous | 1,615 | 1,686 | 33 | 332,441 | 35,636 |
| 30 | Expanded | 1,615 | 1,686 | 33 | 332,441 | 36,164 |
| 40 | Previous | 1,615 | 1,686 | 33 | 332,441 | 36,523 |
| 40 | Expanded | 1,620 | 1,684 | 30 | 323,617 | 36,217 |
| 50 | Previous | 1,615 | 1,684 | 33 | 332,331 | 36,078 |
| 50 | Expanded | 1,653 | 1,638 | 41 | 335,874 | 36,897 |

The initial candidate used an extra self-heal on Grovewarden. See the final level 50 follow-up below. The first 96-fight smoke comparison covered all maps and both sizes. All 96 replay comparisons in the larger run passed. All 3,334 level-30 settlements matched. The new rules changed at least one result field in 2,686 level-40 and 2,936 level-50 fights. Total measured settlement time increased about 1% in one local Node run. Timing varies by machine. Level 50 hit eight more round limits. Investigate concentration by class before changing balance. These figures do not establish equal strength for all compositions or frame rates on a particular phone.

`node --test tools/test_specialties.mjs tools/test_arena_kit_revision.mjs` exercises both unlocks on every path, missing levels, old saves, aura caps, health thresholds, companion cadence and old replay hashes. A test initially compared rounded and unrounded floating point values for the same ward. It now uses a numeric tolerance. `python3 tools/check_specialty_view.py` with Playwright verifies both guide entry points on all 31 paths, old and new behavior, mobile widths and unmodified rosters. 186 previews passed with the real descriptions.

## Level 50 follow-up

Grovewarden appeared in 33 of the first 41 capped fights. In a targeted comparison the proposed 32% self-heal boost became an 18% strike bonus while at or below half health. In the exact same Grovewarden matches, limits fell to 23. The final implementation keeps the original healing skill and uses Thorn Edge as the level 50 unlock.

Run `node tools/specialty-bench.mjs --battles 10000 --seed 20261222 --level 50` for the final paired comparison. This selects the 3,332 level 50 battles from the same sequence. There were 1,654 wins, 1,647 losses, 31 limits and 320,891 rounds, with 32 full replay checks. The old rules produced 33 limits. Measured settlement took 38,117 ms against 37,776 ms in that run. Reuse the level 30 and 40 results above. No unlock at those levels changed. All 186 mobile previews passed with the final skill names. The local combined Arena, replay, roster, casual worker, clock and coin suite passed 149 checks before this adjustment. All nine focused skill and revision checks passed afterward.

## Skill decisions and ranked playback · 22 December 2026

The earlier #370 reader was selected at `9212c9c5`. It is superseded before enabling any new fights. Keep the **updated** reader as the rollback floor once verified. Battles with a specialist at level 40 or higher can now compare available healing, avoid wasting group cooldowns on scratches, prefer an enemy cluster for splash attacks or targeted silences, and exploit conditional bonuses. Mature finishers can use their damage window before a less useful buff. The selection only compares actors already on the board, respects forced targets and existing ability checks, and consumes no extra random draws. No new movement, animation or networking loop. The optional playback observer runs only when a caller supplies it.

Re-run the same 10,000 schedule with `--level 40` and `--level 50` separately. The updated decision path starts at 40, so the level 30 comparison above is unchanged. Ran these two filtered samples concurrently on Node 24.24. All 64 full playback and repeated settlement checks passed. The two sides remained within 2.7 percentage points. Round limits are draws, never wins. Smarter healing can prolong stalemates. Monitor this small increase before changing balance.

| Level | Rules | Wins | Losses | Limits | Rounds | ms |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| 40 | Previous | 1615 | 1686 | 33 | 332441 | 47361 |
| 40 | Skills and decisions | 1604 | 1693 | 37 | 318014 | 48171 |
| 50 | Previous | 1615 | 1684 | 33 | 332331 | 46635 |
| 50 | Skills and decisions | 1632 | 1656 | 44 | 324599 | 48589 |

Level 40 changed 3025 outcomes or other result fields. Level 50 changed 3176. The mean extra server simulation cost on the slower sample was about 0.6 ms per battle. These concurrent local measurements do not measure mobile rendering. See `tools/test_skill_decisions.mjs` for direct ability use, reach, taunt, cooldown and replay assertions. An initial test of a silence overlooked deterministic resists. It now checks both casts and resists.
