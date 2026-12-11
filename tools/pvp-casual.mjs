// Offline first slice: no queue service, live account access or save writes.
// The queue transport must bind both tickets to distinct verified accounts.
import {randomInt} from "node:crypto";
import {groupSnapshots} from "../site/play/battle-group.mjs";
import {readArenaManager} from "../site/play/arena-manager.mjs";
import {choosePreferredGroupArena} from "../site/play/arena-preferences.mjs";
import {seededCombatRandom} from "../site/play/combat.mjs";
import {resolveTeamBattle} from "../site/play/team-combat.mjs";

const rules = 10;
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
  return {fighters: Object.values(groupSnapshots(state.battleGroup, shared, rules)),
          teamwork: state.teamwork.level, favorites: state.arenaPreferences?.favorites ?? []};
}

// Takes two server-frozen rosters, never a requested winner or NPC fallback.
export function resolveFrozenCasualMatch(a, b, seed) {
  if (!Number.isSafeInteger(seed) || seed < 0 || seed > 0xffffffff)
    throw new RangeError("Invalid match seed");
  const arena = choosePreferredGroupArena(a.favorites, seededCombatRandom((seed ^ 0x749ae237) >>> 0), b.favorites);
  const result = resolveTeamBattle(a.fighters, b.fighters, seed, arena,
    {player: a.teamwork, enemy: b.teamwork, groupCombatRules: rules});
  return {arena: arena.id, outcome: result.outcome, reason: result.reason, rounds: result.rounds};
}

export function resolveCasualMatch(first, second, seed) {
  return resolveFrozenCasualMatch(freezeCasualRoster(first), freezeCasualRoster(second), seed);
}
