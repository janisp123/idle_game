// Pure combat adapter. No live account access or save writes.
// The queue transport must bind both tickets to distinct verified accounts.
import {isDeepStrictEqual} from "node:util";
import {randomInt} from "node:crypto";
import {groupSnapshots, normalizeRecruitChoices} from "../site/play/battle-group.mjs";
import {readArenaManager} from "../site/play/arena-manager.mjs";
import {choosePreferredGroupArena} from "../site/play/arena-preferences.mjs";
import {seededCombatRandom} from "../site/play/combat.mjs";
import {resolveTeamBattle} from "../site/play/team-combat.mjs";
import {ELIMINATION_RULES_VERSION as rules} from "../site/play/group-counter-rules.mjs";
import {ARENA_TACTICS_VERSION, NEW_ARENA_LAYOUT, NEW_TEAM_INSTINCTS} from "../site/play/arena-tactics.mjs";
import {NEW_TEAM_FOCUS} from "../site/play/team-focus.mjs";
import {NEW_BASE_CLASS_KIT, NEW_ARENA_CLASS_KIT} from "../site/play/class-kits.mjs";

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

// Both participants are read through the same save validator. Never take
// fighters, bonuses, live effect state or a combat revision from the caller.
function rankedRoster(snapshot) {
  if (snapshot?.arenaOnly !== true || !snapshot.battleGroup) throw new RangeError("Arena save required");
  const state = readArenaManager(snapshot);
  if (!state) throw new RangeError("Invalid saved arena roster");
  return {
    fighters: Object.values(groupSnapshots(normalizeRecruitChoices(state.battleGroup), shared, rules, true, true)),
    teamwork: state.teamwork.level, favorites: state.arenaPreferences?.favorites ?? [],
  };
}

// A row is [round, source index, changed index, x, y, remaining HP].
// If an exceptional stall would exceed 4096 rows, keep the last state per
// fighter per eight rounds. At most 128 windows x 14 fighters, including
// the exact final board. A combined change has no single source (-1).
export function rankedReplay(first, second) {
  const members = [...first, ...second], previous = [];
  const replay = {width:0, height:0, playerCount:first.length, units:[], frames:[]};
  let windows;
  function sample(row) {
    const key = Math.floor((row[0]-1)/8)*members.length + row[2];
    if (windows.has(key)) row[1] = -1;
    windows.set(key, row);
  }
  function observe(round, source, i, x, y, hp, maxHP, width, height) {
    const last = previous[i];
    if (!last) {
      replay.width=width; replay.height=height;
      replay.units.push([members[i].classId,x,y,maxHP]);
      previous.push({x,y,hp});
      return;
    }
    if (last.x===x && last.y===y && last.hp===hp) return;
    last.x=x; last.y=y; last.hp=hp;
    const frame=[round,source,i,x,y,hp];
    if (!windows && replay.frames.length===4096) {
      windows=new Map();
      for (const row of replay.frames) sample(row);
      replay.frames.length=0;
    }
    if (windows) sample(frame);
    else replay.frames.push(frame);
  }
  function finish() {
    if (replay.units.length!==members.length) throw new RangeError("Arena replay unavailable");
    if (windows) replay.frames=[...windows.values()].sort((a,b)=>a[0]-b[0]);
    return replay;
  }
  return {observe,finish};
}

function rankedFight(a,b,seed,carry,health) {
  const arena=choosePreferredGroupArena(a.favorites,seededCombatRandom((seed^0x749ae237)>>>0),b.favorites);
  const stream=rankedReplay(a.fighters,b.fighters);
  const observe=health?(round,source,i,x,y,hp,maxHP,width,height)=>{
    health.start[i]??=hp;
    health.end[i]=hp;
    stream.observe(round,source,i,x,y,hp,maxHP,width,height);
  }:stream.observe;
  const {outcome,reason,rounds}=resolveTeamBattle(a.fighters,b.fighters,seed,arena,{
    ...arenaRules, classKitRevision:NEW_ARENA_CLASS_KIT, player:a.teamwork, enemy:b.teamwork,
    settlementOnly:true, onArenaState:observe, rankedCarryHP:carry,
  });
  return {arena:arena.id,outcome,reason,rounds,replay:stream.finish()};
}

export function resolveRankedMatch(first, second, seed) {
  if (!Number.isSafeInteger(seed) || seed<0 || seed>0xffffffff) throw new RangeError("Invalid match seed");
  return rankedFight(rankedRoster(first),rankedRoster(second),seed);
}

// Keep the final coordinates and HP of each changed fighter in each time
// window. Never infer combat or carry from these compressed visual frames.
function fitWarLeg(leg,budget) {
  const {frames,units}=leg.replay;
  let bytes=JSON.stringify(leg).length;
  if (bytes<=budget) return bytes;
  const metadata=bytes-JSON.stringify(frames).length;
  let windows=Math.max(1,Math.floor((budget-metadata)/(32*units.length)));
  while (true) {
    const last=new Map();
    for (const row of frames) {
      const key=Math.floor((row[0]-1)*windows/leg.rounds)*units.length+row[2];
      last.set(key,last.has(key)?[row[0],-1,...row.slice(2)]:row);
    }
    leg.replay.frames=[...last.values()].sort((a,b)=>a[0]-b[0]);
    bytes=metadata+JSON.stringify(leg.replay.frames).length;
    if (bytes<=budget || windows===1) return bytes;
    windows=Math.max(1,Math.floor(windows/2));
  }
}

// Membership order comes from the server. Each leg starts with the same
// ranked rules as a solo match. Only surviving HP follows its owner.
export function resolveClanWar(first,second,seed) {
  if (!Number.isSafeInteger(seed)||seed<0||seed>0xffffffff||
      !Array.isArray(first)||!first.length||!Array.isArray(second)||!second.length)
    throw new RangeError("Invalid clan challenge");
  const one=Array.from(first,rankedRoster),two=Array.from(second,rankedRoster),legs=[];
  // All fields here are fixed ASCII IDs and numeric board values. Reserve
  // space for the envelope and each member yet to enter the Arena.
  let i=0,j=0,carry,remaining=512*1024-96;
  while (i<one.length&&j<two.length) {
    const variant=(seed+Math.imul(0x9e3779b9,legs.length))>>>0;
    const health={start:[],end:[]},result=rankedFight(one[i],two[j],variant,carry,health);
    const n=one[i].fighters.length,split=hp=>[hp.slice(0,n),hp.slice(n)];
    const leg={first:i,second:j,...result,start:split(health.start),end:split(health.end)};
    const maxLegs=one.length-i+two.length-j-1;
    remaining-=1+fitWarLeg(leg,Math.floor(remaining/maxLegs)-1);
    if (remaining<0) throw new RangeError("Clan replay exceeds worker limit");
    legs.push(leg);
    if (result.reason==="simulation_limit") return {outcome:"double_death",reason:"simulation_limit",legs};
    if (result.outcome==="victory") {carry={side:"player",hp:leg.end[0]};j++;}
    else if (result.outcome==="defeat") {carry={side:"enemy",hp:leg.end[1]};i++;}
    else {carry=undefined;i++;j++;}
  }
  const outcome=i<one.length?"victory":j<two.length?"defeat":"double_death";
  return {outcome,reason:"relay_complete",legs};
}
