import assert from "node:assert/strict";
import {test} from "node:test";
import {newArenaManager} from "../site/play/manager-lanes.mjs";
import {resolveTeamBattle} from "../site/play/team-combat.mjs";
import {choosePreferredGroupArena} from "../site/play/arena-preferences.mjs";
import {seededCombatRandom} from "../site/play/combat.mjs";
import {chooseOpponent, freezeCasualRoster, resolveFrozenCasualMatch, resolveCasualMatch} from "./pvp-casual.mjs";

test("empty, same-account, expired and non-waiting tickets never match", () => {
  const tickets = [
    {account:"me", expiresAt:100, waiting:true},
    {account:"expired", expiresAt:50, waiting:true},
    {account:"done", expiresAt:100, waiting:false},
  ];
  assert.equal(chooseOpponent("me", tickets, 50, () => { throw Error("unnecessary draw"); }), null);
});
test("uniform index is drawn over distinct eligible accounts only", () => {
  const tickets = ["one", "one", "two", "three"].map(account => ({account, expiresAt:100, waiting:true}));
  for (const [index, account] of ["one","two","three"].entries()) {
    assert.equal(chooseOpponent("me", tickets, 50, n => { assert.equal(n,3); return index; }), account);
  }
  assert.equal(chooseOpponent("me", tickets.slice(0,1), 50, () => 0), "one");
  assert.throws(() => chooseOpponent("me", tickets, 50, n => n), RangeError);
});
test("one seeded contest uses two fixture rosters without changing either save", () => {
  const first = newArenaManager(1770000000000, true);
  const second = newArenaManager(1770000060000, true);
  const before = JSON.stringify([first,second]);
  const result = resolveCasualMatch(first, second, 137);
  assert.deepEqual(result, resolveCasualMatch(first, second, 137));
  assert.ok(["victory","defeat","double_death"].includes(result.outcome));
  assert.ok(typeof result.arena === "string" && result.rounds > 0);
  assert.equal(JSON.stringify([first,second]), before);
  assert.throws(() => resolveCasualMatch(first, {}, 137), RangeError);
  assert.throws(() => resolveCasualMatch(first, second, -1), RangeError);
});

test("frozen players use the current Arena tactics, class kits and geometry on both sides", () => {
  const a = freezeCasualRoster(newArenaManager(1770000000000, true));
  const b = freezeCasualRoster(newArenaManager(1770000060000, false));
  const before = JSON.stringify([a, b]);
  assert.ok([...a.fighters, ...b.fighters].every(f => f.tactic === "balanced" && f.tacticLevel === 1));
  assert.throws(() => resolveFrozenCasualMatch(a, {...b, combat:{...b.combat, classKitRevision: 0}}, 1),
    /Incompatible casual combat rules/);
  for (const seed of [137, 1, 21, 95]) {
    const arena = choosePreferredGroupArena(a.favorites, seededCombatRandom((seed ^ 0x749ae237) >>> 0), b.favorites);
    const {outcome, reason, rounds} = resolveTeamBattle(a.fighters, b.fighters, seed, arena, {
      player: a.teamwork, enemy: b.teamwork, groupCombatRules: 10,
      partyWideBuffs: true, classInstincts: true, teamInstincts: 1, teamFocus: 1,
      arenaTactics: 1, classKitRevision: 1, arenaLayoutRevision: 1,
    });
    assert.deepEqual(resolveFrozenCasualMatch(a, b, seed), {arena: arena.id, outcome, reason, rounds});
  }
  assert.equal(JSON.stringify([a,b]), before);
});
