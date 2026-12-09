import {GROUP_CLASSES} from "./battle-group-classes.mjs";

// A pure targeting rule, independent of movement, attacks, UI, and combat clocks.
export const TACTICS_PLANNING_MS=5000;
export const TEAM_FOCUS_VERSION=1;
const armourOf=a=>GROUP_CLASSES[a.classId]?.armour??a.armour;
const assassin=a=>GROUP_CLASSES[a.classId]?.mainClass==="Assassin";
const defended=a=>a.boss||a.role==="boss"||a.role==="tank";
function tier(actor,foe) {
  if(foe.role==="healer")return 0;
  if(defended(foe))return 3;
  return assassin(actor)&&armourOf(foe)==="padded"?1:2;
}
export function chooseTeamFocus(actor,foes,{route,threat}) {
  const living=foes.filter(x=>x.hp>0);
  const taunter=living.find(x=>x.id===actor.tauntBy);
  if(taunter)return taunter;
  const rank=living.map(foe=>({foe,tier:tier(actor,foe),cost:route(foe),threat:threat(foe)}))
    .filter(x=>Number.isFinite(x.cost)&&x.cost>=0);
  rank.sort((a,b)=>a.tier-b.tier||b.threat-a.threat||a.cost-b.cost||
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
