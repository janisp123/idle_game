// Pure combat adapter. No live account access or save writes.
// The queue transport must bind both tickets to distinct verified accounts.
import {isDeepStrictEqual} from "node:util";
import {randomInt} from "node:crypto";
import {groupSnapshots} from "../site/play/battle-group.mjs";
import {readArenaManager} from "../site/play/arena-manager.mjs";
import {choosePreferredGroupArena} from "../site/play/arena-preferences.mjs";
import {seededCombatRandom} from "../site/play/combat.mjs";
import {resolveTeamBattle} from "../site/play/team-combat.mjs";
import {ELIMINATION_RULES_VERSION as rules} from "../site/play/group-counter-rules.mjs";
import {ARENA_TACTICS_VERSION, NEW_ARENA_LAYOUT, NEW_TEAM_INSTINCTS} from "../site/play/arena-tactics.mjs";
import {NEW_TEAM_FOCUS} from "../site/play/team-focus.mjs";
import {NEW_BASE_CLASS_KIT} from "../site/play/class-kits.mjs";

// Match new Arena bouts on both sides. No one-sided PvE raid or clan bonuses.
const arenaRules = Object.freeze({
  groupCombatRules: rules, classInstincts: true, partyWideBuffs: true,
  teamInstincts: NEW_TEAM_INSTINCTS, teamFocus: NEW_TEAM_FOCUS, arenaTactics: ARENA_TACTICS_VERSION,
  classKitRevision: NEW_BASE_CLASS_KIT, arenaLayoutRevision: NEW_ARENA_LAYOUT,
});
const validKey = key => typeof key === "string" && /^[A-Za-z0-9_-]{1,128}$/.test(key);
const validTime = t => Number.isSafeInteger(t) && t >= 0;

export function chooseOpponent(joining, tickets, now, pick = randomInt) {
  if (!validKey(joining) || !validTime(now) || !Array.isArray(tickets) || tickets.length > 10000)
    throw new RangeError("Invalid matchmaking input");
  const eligible = new Set();
  for (const ticket of tickets) {
    if (validKey(ticket?.account) && ticket.account !== joining && validTime(ticket.expiresAt)
        && ticket.expiresAt > now && ticket.waiting === true) eligible.add(ticket.account);
  }
  if (!eligible.size) return null;
  const index = pick(eligible.size);
  if (!Number.isSafeInteger(index) || index < 0 || index >= eligible.size)
    throw new RangeError("Invalid matchmaking draw");
  return [...eligible][index];
}

const shared = {difficulty: 0, str: 1, dex: 1, end: 1, skill: 1};
export function freezeCasualRoster(snapshot) {
  const state = readArenaManager(snapshot);
  if (!state) throw new RangeError("Invalid saved arena roster");
  return {fighters: Object.values(groupSnapshots(state.battleGroup, shared, rules, true, arenaRules.classInstincts)),
          combat: arenaRules, teamwork: state.teamwork.level, favorites: state.arenaPreferences?.favorites ?? []};
}

// Takes two server-frozen rosters, never a requested winner or NPC fallback.
export function resolveFrozenCasualMatch(a, b, seed) {
  if (!Number.isSafeInteger(seed) || seed < 0 || seed > 0xffffffff)
    throw new RangeError("Invalid match seed");
  // Tickets can span a deploy. Reject incompatible snapshots before combat.
  if (!isDeepStrictEqual(a.combat, arenaRules) || !isDeepStrictEqual(b.combat, arenaRules))
    throw new RangeError("Incompatible casual combat rules");
  const arena = choosePreferredGroupArena(a.favorites, seededCombatRandom((seed ^ 0x749ae237) >>> 0), b.favorites);
  const result = resolveTeamBattle(a.fighters, b.fighters, seed, arena,
    {...arenaRules, player: a.teamwork, enemy: b.teamwork});
  return {arena: arena.id, outcome: result.outcome, reason: result.reason, rounds: result.rounds};
}

export function resolveCasualMatch(first, second, seed) {
  return resolveFrozenCasualMatch(freezeCasualRoster(first), freezeCasualRoster(second), seed);
}
