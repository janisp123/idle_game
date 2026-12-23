import {companionName} from "./specialty-skills.mjs";
import {arenaDisplayIndex} from "./arena-display.mjs";
import {planningMs} from "./team-focus.mjs";
// Read-only adapter. Real frozen team timeline remains the sole combat authority.
import {teamCombatAtTime,teamWinPrize,teamBoutMs} from "./team-timeline.mjs?v=group-004";
import {groupCombatAtTime,groupWinPrize,GROUP_TIMELINE_VERSION,GROUP_RECOVERY_MS} from "./battle-group-timeline.mjs?v=raid-001";
import {teamArenaWidth} from "./team-combat.mjs?v=raid-001";
import {RECRUIT_LEVELS} from "./battle-group.mjs?v=group-001";
import {GROUP_CLASSES,RACE_LABELS,STAFF_LABEL} from "./battle-group-classes.mjs?v=group-001";
import {COMBAT_LOADOUTS} from "./combat-skills.mjs?v=gear-a3";
import {frozenMainClassLevel} from "./fighter-unlocks.mjs";
const title=s=>s[0].toUpperCase()+s.slice(1);
export const battleLabels=Object.freeze({victory:"Victory",defeat:"Defeat",double_death:"Draw"});
export function battlePreviewKey(s){
  return s?JSON.stringify([s.timelineVersion,s.seed,Math.floor(s.elapsedMs/teamBoutMs(s)),s.players,s.recruitment??null,s.staffEquipment??null,s.teamworkLevel,s.coinRemainder??0,s.cloneEnvelope??null,s.rank?.grade??null,s.groupCombatRules??1,s.raidBonus??null,s.arenaFavorites??null,s.clanSnapshot??null,s.partyWideBuffs??null,s.arenaTactics??null,s.teamInstincts??null,s.teamFocus??null,s.fightTiming??null,s.classInstincts??null,s.classKitRevision??null,s.arenaLayoutRevision??null]):"";
}
export function battlePercentage(s){
  if(!s)return 0;
  const bout=teamBoutMs(s),planning=planningMs(s);
  return Math.min(99,Math.floor(100*Math.max(0,s.elapsedMs%bout-planning)/(bout-planning)));
}
function fighter(snapshot,v,index){
  const pieces=snapshot.trainingKit?.armour;
  const family=typeof snapshot.armour==="string"?snapshot.armour:pieces?
    new Set(Object.values(pieces)).size===1?Object.values(pieces)[0]:"mixed":null;
  return {number:index+1,race:snapshot.race??null,className:snapshot.recruitLevel!==undefined&&snapshot.recruitLevel<frozenMainClassLevel(snapshot)?RACE_LABELS[snapshot.race]:snapshot.novice?GROUP_CLASSES[snapshot.classId]?.mainClass:GROUP_CLASSES[snapshot.classId]?.name,role:snapshot.role,classLevel:snapshot.classLevel,weapon:snapshot.loadout,weaponName:snapshot.loadout==="staff"?STAFF_LABEL:COMBAT_LOADOUTS[snapshot.loadout].name,
    family,armourName:family?title(family):null,tactic:snapshot.tactic??null,
    hp:v.maxHP,armour:v.maxArmour};
}
export function buildBattlePreview(session){
  if(!session)return null;
  const group=session.timelineVersion===GROUP_TIMELINE_VERSION,r=group?groupCombatAtTime(session,session.elapsedMs,true):teamCombatAtTime(session),start=r.events[0].vitals;
  const players=Object.values(session.players).map((s,i)=>fighter(s,start["player:"+i],i));
  const enemies=r.enemies.map((s,i)=>fighter(s,start["enemy:"+i],i));
  const formation=[],names={};
  if(group)for(const [side,team] of [["player",players],["enemy",enemies]])for(const f of team){
    const id=side+":"+(f.number-1);
    names[id]=(side==="player"?"Your fighter ":"Enemy fighter ")+f.number+(f.className?" ("+f.className+")":"");
    const snap=side==="player"?Object.values(session.players)[f.number-1]:r.enemies[f.number-1];
    const companion=companionName(snap,session.classKitRevision);
    if(companion)names[id]+=" + "+companion;
    formation.push({id,side,role:f.role,...(companion?{companion}:{})});
  }
  return {key:battlePreviewKey(session),group,bout:r.bout,environment:{id:r.terrain.id,name:r.terrain.name},players,enemies,
    ...(group?{enemySnapshots:r.enemies,board:{events:r.events,arenaMap:r.arenaMap,formation,names,
      boardWidth:r.arenaMap?.layoutRevision?r.arenaMap.width:teamArenaWidth(r.terrain,session.groupCombatRules??1),boardHeight:r.arenaMap?.layoutRevision?r.arenaMap.height:Math.max(players.length,enemies.length)}}:{}),
    ...(r.buffTimeline?{buffTimeline:r.buffTimeline,enemyBuffTimeline:r.enemyBuffTimeline,recovering:r.outcome!=="victory"}:{}),outcome:r.outcome,reward:r.outcome==="victory"?(group?groupWinPrize(session):teamWinPrize(session)):0};
}
// Use only the opponent already frozen for this displayed bout. Generated
// opponents have real levels and equipment, but no persistent XP bar or account.
export function arenaOpponentDetails(preview,number){
 const f=preview?.enemies[number-1],s=preview?.enemySnapshots?.[number-1];
 if(!f||!s?.trainingKit)return null;
 const {equipment,armour}=s.trainingKit;
 return {number,bout:preview.bout,name:f.className??f.weaponName,race:RACE_LABELS[s.race],role:s.role,
  characterLevel:s.recruitLevel??null,classLevel:s.classLevel,
  weapon:{name:f.weaponName,item:equipment[s.loadout]},
  armour:Object.entries(armour).map(([slot,family])=>({slot,family,item:equipment[slot+":"+family]??null}))};
}
// Sample the real event timeline, not a second fight. Never show the verdict
// event until settlement commits; after catch-up, sample the current bout only.
export function liveArenaEventIndex(preview,elapsedMs,boutMs,committed=false,planning=0){
 const last=(preview?.board?.events.length??0)-1;
 if(last<0||!(boutMs>0))return null;
 if(committed||last===0)return last;
 const duration=boutMs-planning-(preview.recovering?GROUP_RECOVERY_MS:0);
 return arenaDisplayIndex(elapsedMs%boutMs-planning,duration,last);
}

export function activePartyBuffLine(p,elapsedMs,boutMs,finished=false,side="player",planning=0){
 const timeline=side==="enemy"?p?.enemyBuffTimeline:p?.buffTimeline;
 if(finished||!timeline?.length||!(boutMs>0))return "None active";
 const inside=elapsedMs%boutMs-planning,duration=boutMs-planning-(p.recovering?GROUP_RECOVERY_MS:0);
 if(inside<0||inside>=duration)return "None active";
 const index=Math.min(timeline.length-1,Math.floor(inside/duration*timeline.length));
 const {attack,ward,tempo,spellTempo,mending,drain,cut}=timeline[index];
 return [attack?"Attack +"+attack+"% max":"",ward?"Ward "+ward+"% max":"",tempo?"Attack tempo ×"+tempo:"",spellTempo?"Spell tempo ×"+spellTempo:"",
  mending?"Healing +"+mending+"%":"",drain?"Life drain "+drain+"%":"",cut?"Enemy healing −"+cut+"% at ≤50% HP":""].filter(Boolean).join(" · ")||"None active";
}
// Presentation slots only: never add placeholder objects to combat snapshots.
export function arenaRosterSlots(preview,side){
  const fighters=preview?.[side]??[];
  if(!preview?.group)return fighters.map(fighter=>({fighter}));
  return RECRUIT_LEVELS.map((unlockLevel,i)=>fighters[i]?{fighter:fighters[i]}:{number:i+1,unlockLevel});
}
// Only called after a successful save. Never infer victory from elapsed time.
// Match the exact old in-flight bout to the single committed arena prize.
export function committedBattleResult(before,out,preview){
  const sum={bouts:0,victories:0,defeats:0,doubleDeaths:0,coins:0};
  for(const r of out.reports??[])for(const key of Object.keys(sum))sum[key]+=r?.arena?.[key]??0;
  if(!sum.bouts)return null;
  const outcome=sum.bouts===1?(sum.victories===1?"victory":sum.defeats===1?"defeat":"double_death"):null;
  const old=before?.combatSession,next=out.state?.combatSession;
  const exact=Boolean(outcome&&old&&next&&old.elapsedMs%teamBoutMs(old)>0&&
    next.prizeCursor===old.prizeCursor+1&&old.seed===next.seed&&preview?.key===battlePreviewKey(old)&&
    preview.outcome===outcome&&preview.reward===sum.coins);
  return {...sum,outcome,preview:exact?preview:null};
}
