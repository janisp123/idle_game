import {GROUP_CLASSES} from "./battle-group-classes.mjs";

// A pure targeting rule, independent of movement, attacks, UI, and combat clocks.
export const TACTICS_PLANNING_MS=5000;
export const TEAM_FOCUS_VERSION=1;
export const TEAM_FOCUS_FENCE=3;
export const NEW_TEAM_FOCUS=TEAM_FOCUS_VERSION;
// Timing is frozen separately from targeting. The new fence makes pre-change
// readers reject this snapshot rather than settling it on a 15-second clock.
export const INSTANT_FIGHT_TIMING=1;
export const INSTANT_FIGHT_FENCE=4;
// Writer switch only. Replays, resumed fights and settlement read the snapshot.
export const INSTANT_FIGHTS_ENABLED=false;
export function freezeTeamFocus(version){
  if(version!==TEAM_FOCUS_VERSION)return {};
  return INSTANT_FIGHTS_ENABLED?
    {arenaTactics:INSTANT_FIGHT_FENCE,teamFocus:version,fightTiming:INSTANT_FIGHT_TIMING}:
    {arenaTactics:TEAM_FOCUS_FENCE,teamFocus:version};
}
export const planningMs=s=>s?.fightTiming===undefined&&s?.teamFocus===TEAM_FOCUS_VERSION?TACTICS_PLANNING_MS:0;
export function planningElapsed(totalMs,combatDurationMs,session){
  const planning=planningMs(session),cycle=combatDurationMs+planning;
  return Math.floor(totalMs/cycle)*planning+Math.min(planning,totalMs%cycle);
}
const armourOf=a=>GROUP_CLASSES[a.classId]?.armour??a.armour;
const assassin=a=>GROUP_CLASSES[a.classId]?.mainClass==="Assassin";
const defended=a=>a.boss||a.role==="boss"||a.role==="tank";
function tier(actor,foe) {
  if(foe.role==="healer")return 0;
  if(defended(foe))return 3;
  return assassin(actor)&&armourOf(foe)==="padded"?1:2;
}
export function chooseTeamFocus(actor,foes,{route,threat,preferNearest=false}) {
  const living=foes.filter(x=>x.hp>0);
  const taunter=living.find(x=>x.id===actor.tauntBy);
  if(taunter)return taunter;
  const rank=living.map(foe=>({foe,tier:tier(actor,foe),cost:route(foe),threat:threat(foe)}))
    .filter(x=>Number.isFinite(x.cost)&&x.cost>=0);
  // After a prolonged chase, prefer the shortest walk to a legal attack.
  // Equal routes retain the original healer / threat / boss priorities.
  rank.sort((a,b)=>(preferNearest?a.cost-b.cost:0)||a.tier-b.tier||b.threat-a.threat||a.cost-b.cost||
    (a.foe.id<b.foe.id?-1:a.foe.id>b.foe.id?1:0));
  return rank[0]?.foe;
}

export function planningWindow(elapsedMs,combatDurationMs,enabled) {
  const start=enabled?TACTICS_PLANNING_MS:0;
  return {
    planning:elapsedMs<start,
    planningProgress:start?Math.max(0,Math.min(1,elapsedMs/start)):1,
    combatElapsedMs:Math.max(0,Math.min(combatDurationMs,elapsedMs-start)),
    totalMs:combatDurationMs+start,
  };
}
