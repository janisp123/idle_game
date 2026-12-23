import {supportedClassKit,BASE_CLASS_KIT_FENCE,SPECIALIZATION_KIT_REVISION,SPECIALIZATION_KIT_FENCE} from "./class-kits.mjs";
import {ARENA_TACTICS_VERSION,ARENA_LAYOUT_REVISION,ARENA_LAYOUT_FENCE,TEAM_INSTINCTS_VERSION,TEAM_INSTINCTS_FENCE,freezeTeamInstincts} from "./arena-tactics.mjs";
// Versioned seven-member timeline; not yet integrated into manager saves.
// Owner-approved 10-second cadence, 1-second recovery and fractional payout.
import {ARENA_SCHEDULE_BOUTS,BOUT_MS,seededCombatRandom,validGroupCombatFighter} from "./combat.mjs?v=gear-a3";
import {chooseArena,groupArenaPool} from "./arenas.mjs?v=bal-002";
import {validArenaFavorites,choosePreferredGroupArena} from "./arena-preferences.mjs";
import {validClanSnapshot} from "./alpha-clan.mjs";
import {GROUP_IDS,recruitmentEnabled,groupSnapshots,awardGroupPractice,validBattleGroup} from "./battle-group.mjs?v=group-001";
import {validGroupSnapshot} from "./battle-group-actions.mjs?v=kits-001";
import {captureGroupCloneEnvelope,validGroupCloneEnvelope,buildGroupCloneTeam} from "./battle-group-clones.mjs?v=group-003";
import {teamArenaReward} from "./team-timeline.mjs?v=group-004";
import {GROUP_TIMELINE_VERSION,GROUP_BOUT_MS,GROUP_RECOVERY_MS,groupBoutMs} from "./battle-group-timing.mjs";
import {cloneRewardGrade} from "./clone-opponents.mjs?v=npc-parity-001";
import {initialGroupRank,validGroupRank,rankProfile} from "./battle-group-rank.mjs?v=group-005";
import {validTacticSnapshot,validTactic} from "./manager-tactics.mjs?v=manager-tactics-001";
import {awardTeamwork,validTeamwork} from "./teamwork.mjs?v=team-002";
import {resolveTeamBattle} from "./team-combat.mjs?v=raid-001";
import {GROUP_COMBAT_RULES_VERSION,SUPPORTED_GROUP_COMBAT_RULES} from "./group-counter-rules.mjs";
export {GROUP_TIMELINE_VERSION,GROUP_BOUT_MS,GROUP_RECOVERY_MS};
import {validRaidCombatBonus} from "./raid-rules.mjs";
import {TEAM_FOCUS_VERSION,TEAM_FOCUS_FENCE,INSTANT_FIGHT_TIMING,INSTANT_FIGHT_FENCE,freezeTeamFocus,planningMs,planningElapsed,planningWindow} from "./team-focus.mjs";
const recovery=GROUP_RECOVERY_MS,ratio=BOUT_MS/GROUP_BOUT_MS;
export const groupCoinRatio=s=>s.clanSnapshot?ratio*100:ratio;
const groupRewardUnits=s=>teamArenaReward(s.rank.grade)*(s.clanSnapshot?100+s.clanSnapshot.bank:1);
const count=n=>Number.isSafeInteger(n)&&n>=0;
const exact=(o,keys)=>o&&typeof o==="object"&&!Array.isArray(o)&&Object.keys(o).length===keys.length&&keys.every(k=>Object.hasOwn(o,k));
import {validCombatAttributes} from "./stat-combat.mjs";
const sharedKeys=["str","dex","end","skill","difficulty"];
function validPlayers(p,rules,staffEquipment){
 const ids=p&&Object.keys(p);return ids&&ids.length>=1&&ids.length<=7&&ids.every((id,i)=>id===GROUP_IDS[i])&&ids.every(id=>{
  const s=p[id];return validGroupSnapshot(s,staffEquipment)&&s.classKitRevision===undefined&&validTactic(s.tactic)&&validTacticSnapshot(s)&&s.trainingKit&&validGroupCombatFighter(s)&&([4,5,6,7,8,9,10].includes(rules)?validCombatAttributes(s.attributes)&&s.str===s.attributes.STR&&s.dex===s.attributes.DEX&&s.end===s.attributes.CON&&s.skill===s.classLevel&&s.difficulty===p[GROUP_IDS[0]].difficulty:sharedKeys.every(k=>s[k]===p[GROUP_IDS[0]][k]&&Number.isFinite(s[k])&&s[k]>=0&&s[k]<=1e6))&&Number.isInteger(s.difficulty)&&s.difficulty<=7&&s.skill>=1;
 });
}
import {frozenStanceUnlockLevel} from "./fighter-unlocks.mjs";
// Keep the old gate readable. New snapshots carry an optional marker; don't
// set the old level-10 gate, so rolling back still allows the save to load.
function validFrozenStances(s){
 const players=Object.values(s.players),early=players[0]?.earlyUnlocks===true;
 if(players.some(p=>(p.earlyUnlocks===true)!==early))return false;
 if(s.stanceGate!==undefined&&(s.stanceGate!==1||early))return false;
 return !early&&s.stanceGate===undefined||s.recruitment===true&&players.every(p=>Number.isInteger(p.recruitLevel)&&(p.recruitLevel>=frozenStanceUnlockLevel(p)||p.tactic==="balanced"));
}
// The fence identifies the exact combination so a previous reader cannot reinterpret a newer fight.
const kitFence=(revision,layout)=>revision===SPECIALIZATION_KIT_REVISION?SPECIALIZATION_KIT_FENCE:
 layout!==undefined?ARENA_LAYOUT_FENCE:BASE_CLASS_KIT_FENCE;
export function freezeArenaKit(revision,layout){
 if(revision===undefined&&layout===undefined)return {};
 return {...(revision===undefined?{}:{classKitRevision:revision}),arenaTactics:kitFence(revision,layout),
  ...(layout===undefined?{}:{arenaLayoutRevision:layout})};
}
function validFrozenTactics(s){
 const revised=s.arenaLayoutRevision!==undefined||s.classKitRevision===SPECIALIZATION_KIT_REVISION;
 if(revised&&(s.arenaLayoutRevision!==ARENA_LAYOUT_REVISION||s.arenaFavorites===undefined))return false;
 if(revised||s.classKitRevision!==undefined)return supportedClassKit(s.classKitRevision)&&
  s.arenaTactics===kitFence(s.classKitRevision,s.arenaLayoutRevision)&&s.groupCombatRules===10&&s.classInstincts===true&&
  s.teamInstincts===TEAM_INSTINCTS_VERSION&&s.teamFocus===TEAM_FOCUS_VERSION&&s.fightTiming===INSTANT_FIGHT_TIMING;
 if(s.fightTiming!==undefined&&s.fightTiming!==INSTANT_FIGHT_TIMING)return false;
 if(s.teamFocus===undefined&&s.fightTiming!==undefined)return false;
 if(s.teamInstincts===undefined)return s.teamFocus===undefined&&
  (s.arenaTactics===undefined||s.arenaTactics===ARENA_TACTICS_VERSION&&s.groupCombatRules===10);
 if(s.teamInstincts!==TEAM_INSTINCTS_VERSION||s.classInstincts!==true||![5,10].includes(s.groupCombatRules))return false;
 if(s.teamFocus===undefined)return s.arenaTactics===TEAM_INSTINCTS_FENCE;
 return s.teamFocus===TEAM_FOCUS_VERSION&&
  s.arenaTactics===(s.fightTiming===INSTANT_FIGHT_TIMING?INSTANT_FIGHT_FENCE:TEAM_FOCUS_FENCE);
}
export function validGroupSession(s){
 return Boolean(s?.timelineVersion===GROUP_TIMELINE_VERSION&&validFrozenTactics(s)&&(s.classInstincts===undefined||s.classInstincts===true)&&(s.partyWideBuffs===undefined||s.partyWideBuffs===true)&&count(s.seed)&&s.seed<=0xffffffff&&count(s.elapsedMs)&&s.prizeCursor===Math.floor(s.elapsedMs/groupBoutMs(s))&&
  (s.arenaFavorites===undefined||(groupArenaPool(s.groupCombatRules??1).length===8&&validArenaFavorites(s.arenaFavorites)))&&(s.clanSnapshot===undefined||s.groupCombatRules===10&&validClanSnapshot(s.clanSnapshot))&&count(s.coinRemainder)&&s.coinRemainder<groupCoinRatio(s)&&count(s.teamworkRemainder)&&s.teamworkRemainder<ratio&&validTeamwork({level:s.teamworkLevel,xp:0})&&(s.staffEquipment===undefined||s.staffEquipment===true)&&validPlayers(s.players,s.groupCombatRules??1,s.staffEquipment===true)&&(s.recruitment===true||s.recruitment===undefined&&Object.keys(s.players).length===7)&&(s.raidBonus===undefined||[4,5,6,7,8,9,10].includes(s.groupCombatRules)&&validRaidCombatBonus(s.raidBonus))&&validFrozenStances(s)&&validGroupRank(s.rank)&&(s.groupCombatRules===undefined||SUPPORTED_GROUP_COMBAT_RULES.includes(s.groupCombatRules)));
}
export function startGroupSession(group,shared,teamworkLevel,seed,carry={}){
 const staffEquipment=carry.staffEquipment!==false;
 const s={...(carry.classInstincts===true?{classInstincts:true}:{}),...(carry.arenaTactics===ARENA_TACTICS_VERSION?{arenaTactics:ARENA_TACTICS_VERSION}:{}),...freezeTeamInstincts(carry.teamInstincts),...freezeTeamFocus(carry.teamFocus),...freezeArenaKit(carry.classKitRevision,carry.arenaLayoutRevision),...(carry.partyWideBuffs===true?{partyWideBuffs:true}:{}),...(staffEquipment?{staffEquipment:true}:{}),timelineVersion:GROUP_TIMELINE_VERSION,groupCombatRules:carry.rules??GROUP_COMBAT_RULES_VERSION,seed,elapsedMs:0,prizeCursor:0,teamworkLevel,
  coinRemainder:carry.coinRemainder??0,teamworkRemainder:carry.teamworkRemainder??0,
  players:groupSnapshots(group,shared,carry.rules??GROUP_COMBAT_RULES_VERSION,staffEquipment,carry.classInstincts===true),...(recruitmentEnabled(group)?{recruitment:true}:{}),...(carry.arenaFavorites!==undefined?{arenaFavorites:[...carry.arenaFavorites]}:{}),...(carry.bonus?{raidBonus:carry.bonus}:{}),...(carry.clanSnapshot?{clanSnapshot:carry.clanSnapshot}:{}),rank:carry.rank??initialGroupRank(cloneRewardGrade(shared.skill))};
 if(!validGroupSession(s))throw new RangeError("Invalid frozen group session");
 return structuredClone(s);
}
export const groupPrizeGrade=s=>s.rank.grade;
export const groupWinPrize=s=>Math.floor((groupRewardUnits(s)+s.coinRemainder)/groupCoinRatio(s));
function bout(s,index,includePartyBuffTimeline=false,explainStrikes=false,settlementOnly=false){
 const scheduled=index%ARENA_SCHEDULE_BOUTS,seed=Math.imul(s.seed^scheduled,2654435761)>>>0;
 const bracket=rankProfile(s.rank.grade),players=Object.values(s.players),enemies=buildGroupCloneTeam(bracket.envelope,bracket.shared,seed,s.groupCombatRules??1,s.recruitment?players.length:undefined,s.recruitment&&players.every(p=>p.recruitLevel!==undefined)?players.map(p=>p.recruitLevel):undefined,s.stanceGate===1||players[0]?.earlyUnlocks===true,s.staffEquipment===true,players[0]?.earlyUnlocks===true);
 const roll=seededCombatRandom((seed^0x749ae237)>>>0);
 const positioning=s.arenaFavorites===undefined?chooseArena(players[Math.floor(roll()*players.length)],enemies[Math.floor(roll()*enemies.length)],roll,groupArenaPool(s.groupCombatRules??1)):{arena:choosePreferredGroupArena(s.arenaFavorites,roll)};
 const terrain=positioning.arena;
 const result=resolveTeamBattle(players,enemies,seed,terrain,{settlementOnly,player:s.teamworkLevel,enemy:bracket.teamworkLevel,groupCombatRules:s.groupCombatRules??1,partyWideBuffs:s.partyWideBuffs===true,includePartyBuffTimeline,explainStrikes,arenaTactics:[TEAM_INSTINCTS_FENCE,TEAM_FOCUS_FENCE,INSTANT_FIGHT_FENCE,BASE_CLASS_KIT_FENCE,ARENA_LAYOUT_FENCE,SPECIALIZATION_KIT_FENCE].includes(s.arenaTactics)?ARENA_TACTICS_VERSION:s.arenaTactics,...(s.classKitRevision===undefined?{}:{classKitRevision:s.classKitRevision}),...(s.arenaLayoutRevision===undefined?{}:{arenaLayoutRevision:s.arenaLayoutRevision}),teamInstincts:s.teamInstincts,teamFocus:s.teamFocus,classInstincts:s.classInstincts===true,...(s.raidBonus?{playerBonus:s.raidBonus}:{}),...(s.clanSnapshot?{playerClanBonus:s.clanSnapshot.combat}:{})});
 return {result,enemies,positioning,terrain};
}
export function groupCombatAtTime(s,elapsedMs=s?.elapsedMs,includePartyBuffTimeline=false,explainStrikes=false){
 if(!validGroupSession(s)||!count(elapsedMs))throw new RangeError("Invalid group combat time");
 const duration=groupBoutMs(s),index=Math.floor(elapsedMs/duration),inside=elapsedMs%duration,{result,enemies,positioning,terrain}=bout(s,index,includePartyBuffTimeline,explainStrikes);
 return {...result,enemies,positioning,terrain,bout:index+1,progress:inside/duration,recovering:inside>=duration-recovery,...planningWindow(inside,GROUP_BOUT_MS,planningMs(s)>0)};
}
export function groupBoutSummary(s,index,collectAnalytics){
 const {result,enemies,terrain}=bout(s,index,false,false,true),downtime=result.outcome==="victory"?0:recovery,productive=GROUP_BOUT_MS-downtime;
 const practice=Object.fromEntries(GROUP_IDS.map((id,i)=>{if(!s.players[id])return [id,0];
  // A tab crossing an asset switch can still have the event-only resolver.
  const death=result.deathRounds?result.deathRounds[i]:(result.events.find(ev=>ev.vitals["player:"+i].hp===0)?.round??null);
  return [id,death!==null?Math.floor(productive*Math.min(result.rounds,death)/Math.max(1,result.rounds)):productive];
 }));
 return {outcome:result.outcome,downtime,practice,...(collectAnalytics?{zone:terrain.id,classes:enemies.map(e=>e.classId),races:enemies.map(e=>e.race),roles:enemies.map(e=>e.role),stances:enemies.map(e=>e.tactic)}:{})};
}
const add=(a,b)=>{const n=a+b;if(!count(n))throw new RangeError("Group settlement overflow");return n;};
export const groupStrategyKey=players=>Object.values(players).map(p=>p.classId+":"+p.tactic).join("|");
export const blankGroupDelta=players=>({key:groupStrategyKey(players),outcomes:[0,0,0],coins:0,ms:0,zones:{},classes:{},races:{},roles:{},stances:{}});
function record(d,s,n){
 const i=["victory","defeat","double_death"].indexOf(s.outcome);
 for(const [dim,values] of [["zones",[s.zone]],["classes",s.classes],["races",s.races],["roles",s.roles],["stances",s.stances]]){
  for(const k of new Set(values)){const row=d[dim][k]??(d[dim][k]=[0,0,0]);row[i]=add(row[i],n);}
 }
}
// Cache summaries only, not enormous event logs; bound by the existing 256
// repeating schedule. Cache belongs to this exact frozen build, seed included.
import {preparedBouts} from "./arena-return.mjs";
export function settleGroupSession(s,ms,cache,collectAnalytics=true){
 if(cache===undefined)cache=(!collectAnalytics&&preparedBouts(s))||new Map();
 if(!validGroupSession(s)||!count(ms)||!count(s.elapsedMs+ms))throw new RangeError("Invalid group settlement");
 const duration=groupBoutMs(s),end=s.elapsedMs+ms,complete=Math.floor(end/duration),bouts=complete-s.prizeCursor,repeats=Math.floor(bouts/ARENA_SCHEDULE_BOUTS),extra=bouts%ARENA_SCHEDULE_BOUTS;
 const practiceMs=Object.fromEntries(GROUP_IDS.map(id=>[id,0])),analytics=collectAnalytics?blankGroupDelta(s.players):null,outcomes=[0,0,0],sampled=new Set();
 let downtimeMs=0;
 const at=i=>{const index=i%ARENA_SCHEDULE_BOUTS;sampled.add(index);if(!cache.has(index)||collectAnalytics&&cache.get(index).zone===undefined)cache.set(index,groupBoutSummary(s,index,collectAnalytics));return cache.get(index);};
 for(let offset=0;offset<Math.min(bouts,ARENA_SCHEDULE_BOUTS);offset++){
  const n=repeats+Number(offset<extra),b=at(s.prizeCursor+offset);
  const i=["victory","defeat","double_death"].indexOf(b.outcome);outcomes[i]=add(outcomes[i],n);
  if(analytics)record(analytics,b,n);downtimeMs=add(downtimeMs,n*b.downtime);
  for(const id of GROUP_IDS)practiceMs[id]=add(practiceMs[id],n*b.practice[id]);
 }
 const partial=t=>{const overlap=Math.max(0,t%duration-(duration-recovery));return overlap&&at(Math.floor(t/duration)).downtime?overlap:0;};
 downtimeMs+=partial(end)-partial(s.elapsedMs)+planningElapsed(end,GROUP_BOUT_MS,s)-planningElapsed(s.elapsedMs,GROUP_BOUT_MS,s);
 // Initially retain existing team reward; seven-member economic pacing
 // remains a release gate, not a claim of balanced rewards.
 const coinUnits=add(outcomes[0]*groupRewardUnits(s),s.coinRemainder),workUnits=add(bouts,s.teamworkRemainder);
 const coins=Math.floor(coinUnits/groupCoinRatio(s)),teamworkXP=Math.floor(workUnits/ratio);
 if(analytics){analytics.outcomes=outcomes;analytics.coins=coins;analytics.ms=bouts*duration;}
 return {session:{...s,elapsedMs:end,prizeCursor:complete,coinRemainder:coinUnits%groupCoinRatio(s),teamworkRemainder:workUnits%ratio},
  rewardUnits:groupRewardUnits(s),rewardRatio:groupCoinRatio(s),bouts,victories:outcomes[0],defeats:outcomes[1],doubleDeaths:outcomes[2],coins,teamworkXP,downtimeMs,practiceMs,sampledBouts:sampled.size,...(analytics?{analytics}:{})};
}
export function applyGroupSettlement(group,teamwork,s,ms,cache){
 if(!validBattleGroup(group)||!validTeamwork(teamwork)||teamwork.level<s.teamworkLevel)throw new RangeError("Invalid group progression");
 const result=settleGroupSession(s,ms,cache);
 return {...result,group:awardGroupPractice(group,s.players,result.practiceMs,s.classInstincts===true),teamwork:awardTeamwork(teamwork,result.teamworkXP)};
}
