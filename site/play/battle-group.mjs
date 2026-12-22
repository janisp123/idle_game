// Seven independent fighters. Only the frozen class gains practice.
import {GROUP_CLASSES,GROUP_RACES,DEFAULT_GROUP_CLASSES,isGroupClass,resolveGroupClass,classLoadout} from "./battle-group-classes.mjs?v=group-001";
import {ARMOUR_SLOTS,armourStats} from "./armour.mjs?v=bal-002";
import {blankExpertise,validExpertise,awardExpertise} from "./expertise.mjs?v=alpha-gear-a3";
import {STARTER_ITEM,isEquipmentItem,trainingKit,trainingEffects,smithQuote,nextEquipmentUpgrade,itemPower,equipmentPrice,ITEM_GRADES,ITEM_QUALITIES} from "./smith.mjs?v=gear-a3";
import {TACTIC_IDS,validTactic,tacticRequiredXP} from "./manager-tactics.mjs?v=manager-tactics-001";
import {blankCharacterEffort,validCharacterEffort,awardCharacterEffort,characterAttributes} from "./character-attributes.mjs";
export const GROUP_SIZE=7;
export const GROUP_IDS=Object.freeze(Array.from({length:GROUP_SIZE},(_,i)=>"member"+(i+1)));
const count=n=>Number.isSafeInteger(n)&&n>=0;
const record=o=>o!==null&&typeof o==="object"&&!Array.isArray(o);
const exact=(o,keys)=>record(o)&&Object.keys(o).length===keys.length&&keys.every(k=>Object.hasOwn(o,k));
const levelValid=s=>record(s)&&Number.isInteger(s.level)&&s.level>=1&&s.level<=50&&count(s.xp)&&s.xp<=tacticRequiredXP(s.level);
const skill=()=>({level:1,xp:0});
export const RECRUIT_LEVELS=Object.freeze([1,5,10,15,20,25,30]);
import {STANCE_UNLOCK_LEVEL,MAIN_CLASS_LEVEL,SPECIALIZATION_LEVEL} from "./fighter-unlocks.mjs";
export {STANCE_UNLOCK_LEVEL,MAIN_CLASS_LEVEL,SPECIALIZATION_LEVEL};
export const stanceUnlocked=m=>!m.recruitment||m.recruitment.level>=STANCE_UNLOCK_LEVEL;
export const stanceAllowed=(m,stance)=>m.recruitment?.active!==false&&validTactic(stance)&&(stance==="balanced"||stanceUnlocked(m));
export const effectiveGroupStance=m=>stanceUnlocked(m)?m.stance:"balanced";
export const mainClassUnlocked=m=>!m.recruitment||m.recruitment.level>=MAIN_CLASS_LEVEL;
export const activeGroupIds=g=>GROUP_IDS.filter(id=>g[id].recruitment?.active!==false);
export const recruitmentEnabled=g=>g[GROUP_IDS[0]].recruitment!==undefined;
export const specializationUnlocked=m=>!m.recruitment||m.recruitment.level>=SPECIALIZATION_LEVEL;
export function basicClass(race,profession){return Object.values(GROUP_CLASSES).find(c=>c.race===race&&c.mainClass===profession);}
// Fixed race-stage adapters: existing basic equipment/attributes, no specialist kit.
const RACE_BASICS=Object.freeze({human:"oathkeeper",elf:"grovewarden",dark_elf:"dreadguard",orc:"ragebreaker",dwarf:"scrapbreaker"});
export const basicRace=race=>GROUP_CLASSES[RACE_BASICS[race]];
// Every race keeps its last chosen path. Its XP lives in recruitment (active
// race) or raceProgress (away). Only other paths need their own saved XP.
// "stage" remembers a deliberate choice even while training below its gate.
// Access to the picker must never grant the corresponding combat abilities.
export function pathChoicesUnlocked(m,level){
 if(!m.recruitment||m.recruitment.level>=level)return true;
 const race=GROUP_CLASSES[m.selected].race;
 return Object.entries(m.pathTraining??{}).some(([id,p])=>GROUP_CLASSES[id].race===race&&(p.stage>=level||p.level>=level));
}
function chosenStage(m){
 const c=GROUP_CLASSES[m.selected],level=m.recruitment.level;
 // On a pre-path save a non-default choice was already deliberate. If a
 // promotion was skipped, its default is learned on advancing past that level.
 const stage=m.pathTraining?.[c.id]?.stage??0;
 if(stage===SPECIALIZATION_LEVEL||level>SPECIALIZATION_LEVEL||basicClass(c.race,c.mainClass).id!==c.id)return SPECIALIZATION_LEVEL;
 return stage===MAIN_CLASS_LEVEL||level>MAIN_CLASS_LEVEL||basicRace(c.race).id!==c.id?MAIN_CLASS_LEVEL:0;
}
function promotion(m,c){
 const stage=chosenStage(m);
 return stage===0||stage===MAIN_CLASS_LEVEL&&GROUP_CLASSES[m.selected].mainClass===c.mainClass;
}
export function pathLevel(m,id){
 if(!m.recruitment)return undefined;
 if(!m.pathTraining&&GROUP_CLASSES[m.selected].race===GROUP_CLASSES[id].race)return m.recruitment.level;
 if(m.selected===id)return m.recruitment.level;
 const c=GROUP_CLASSES[id],race=m.raceProgress?.[c.race];
 if(race?.selected===id)return race.level;
 return m.pathTraining?.[id]?.level??(c.race===GROUP_CLASSES[m.selected].race&&promotion(m,c)?m.recruitment.level:1);
}
export function raceSelection(m,race){
 const current=GROUP_CLASSES[m.selected];
 if(!m.recruitment||current.race===race)return current;
 const previous=m.raceProgress?.[race];
 if(previous&&m.pathTraining?.[previous.selected])return GROUP_CLASSES[previous.selected];
 if(!previous||previous.level<MAIN_CLASS_LEVEL)return basicRace(race);
 const desired=GROUP_CLASSES[previous.selected];
 return previous.level<SPECIALIZATION_LEVEL?basicClass(race,desired.mainClass):desired;
}
function recoverRaceAnchor(m){
 // A stale tab can rewrite the selected class and race anchor when it sees
 // a path below its gate. The one entry without banked XP in each race is
 // still the path that owns that race's current level.
 const race=GROUP_CLASSES[m.raceProgressAnchor??m.selected].race;
 if(GROUP_CLASSES[m.selected].race!==race)m={...m,selected:m.raceProgressAnchor};
 if(!m.pathTraining)return m;
 for(const [id,p] of Object.entries(m.pathTraining)){
  if(p.level!==undefined)continue;
  const r=GROUP_CLASSES[id].race,prior=m.raceProgress?.[r];
  if(r===race&&m.selected!==id)m={...m,selected:id,...(m.raceProgress?{raceProgressAnchor:id}:{})};
  if(prior&&prior.selected!==id)m={...m,raceProgress:{...m.raceProgress,[r]:{...prior,selected:id}}};
 }
 return m;
}
function validRaceProgress(m){
 const p=m.raceProgress,anchor=m.raceProgressAnchor;
 if(p===undefined)return anchor===undefined;
 return Boolean(m.recruitment?.active&&record(p)&&isGroupClass(anchor)&&Object.hasOwn(m.classes,anchor)&&
  Object.entries(p).every(([race,entry])=>GROUP_RACES.includes(race)&&race!==GROUP_CLASSES[anchor].race&&
   exact(entry,["level","xp","selected"])&&levelValid(entry)&&
   isGroupClass(entry.selected)&&GROUP_CLASSES[entry.selected].race===race&&Object.hasOwn(m.classes,entry.selected)));
}
function validPathTraining(m){
 if(m.pathTraining===undefined)return true;
 if(!m.recruitment?.active||!record(m.pathTraining))return false;
 const entries=Object.entries(m.pathTraining);
 if(entries.some(([id,p])=>!Object.hasOwn(m.classes,id)||!record(p)||![0,MAIN_CLASS_LEVEL,SPECIALIZATION_LEVEL].includes(p.stage)))return false;
 const restored=recoverRaceAnchor(m);
 return entries.every(([id,p])=>{
  const selected=id===restored.selected||id===restored.raceProgress?.[GROUP_CLASSES[id].race]?.selected;
  return selected?exact(p,["stage"]):exact(p,["stage","level","xp"])&&levelValid(p);
 });
}
export function normalizeRecruitChoices(g){
 if(!recruitmentEnabled(g))return g;
 return Object.fromEntries(GROUP_IDS.map(id=>{
  const m=recoverRaceAnchor(g[id]),c=GROUP_CLASSES[m.selected],next=m.pathTraining?.[m.selected]?c:!mainClassUnlocked(m)?basicRace(c.race):!specializationUnlocked(m)?basicClass(c.race,c.mainClass):c;
  const stance=effectiveGroupStance(m);
  return [id,next.id===m.selected&&stance===m.stance?m:{...m,stance,...(next.id===m.selected?{}:{selected:next.id,...(m.raceProgress?{raceProgressAnchor:next.id}:{}),classes:{...m.classes,[next.id]:m.classes[next.id]??freshProgress(next.id)}})}];
 }));
}
export function initialRecruitGroup(){const g=initialBattleGroup();return Object.fromEntries(GROUP_IDS.map((id,i)=>{const m=g[id],c=GROUP_CLASSES[m.selected],base=basicRace(c.race).id;return [id,{...m,selected:base,classes:{[base]:freshProgress(base)},recruitment:{active:i===0,...skill()}}];}));}
export function syncRecruitment(g,fightingLevel){if(!recruitmentEnabled(g))return g;return Object.fromEntries(GROUP_IDS.map((id,i)=>{const m=g[id];return [id,!m.recruitment.active&&fightingLevel>=RECRUIT_LEVELS[i]?{...m,recruitment:{...m.recruitment,active:true}}:m];}));}
export function maxRecruitment(g){if(!recruitmentEnabled(g))return g;return Object.fromEntries(GROUP_IDS.map(id=>[id,{...g[id],recruitment:{active:true,level:50,xp:0}}]));}
const armourIds=c=>ARMOUR_SLOTS.map(s=>s.id+":"+c.armour);
function freshProgress(id){
 const c=GROUP_CLASSES[id];
 const staff=c.loadout==="staff";
 return {equipment:{[c.loadout]:{...STARTER_ITEM}},expertise:blankExpertise(staff),expertiseActive:blankExpertise(staff),mastery:skill(),attributeEffort:blankCharacterEffort(),attributeEffortActive:blankCharacterEffort()};
}
function validProgress(p,id){
 if(!record(p)||!isGroupClass(id)||!record(p.equipment)||!levelValid(p.mastery))return false;
 const c=GROUP_CLASSES[id],staff=c.loadout==="staff"&&Object.hasOwn(p.equipment,"staff");
 if(!validExpertise(p.expertise,staff)||!validExpertise(p.expertiseActive,staff))return false;
 if((p.attributeEffort!==undefined||p.attributeEffortActive!==undefined)&&(!validCharacterEffort(p.attributeEffort)||!validCharacterEffort(p.attributeEffortActive)||Object.keys(p.attributeEffort).some(k=>p.attributeEffortActive[k]>p.attributeEffort[k])))return false;
 const loadout=classLoadout(c,staff),keys=[loadout,...armourIds(c)];
 return Object.hasOwn(p.equipment,loadout)&&Object.keys(p.equipment).every(k=>keys.includes(k)&&isEquipmentItem(p.equipment[k]))&&
 Object.keys(p.expertise).every(k=>p.expertiseActive[k]<=p.expertise[k]&&([loadout,c.armour,"none"].includes(k)||p.expertise[k]===0));
}
function validMember(m){
 return record(m)&&(m.recruitment===undefined||typeof m.recruitment.active==="boolean"&&levelValid(m.recruitment)&&(!m.recruitment.active?m.recruitment.level===1&&m.recruitment.xp===0:true))&&isGroupClass(m.selected)&&validTactic(m.stance)&&exact(m.stances,TACTIC_IDS)&&TACTIC_IDS.every(t=>levelValid(m.stances[t]))&&
 record(m.classes)&&Object.hasOwn(m.classes,m.selected)&&Object.entries(m.classes).every(([id,p])=>validProgress(p,id))&&validRaceProgress(m)&&validPathTraining(m);
}
export const validBattleGroup=g=>exact(g,GROUP_IDS)&&GROUP_IDS.every(id=>validMember(g[id]))&&GROUP_IDS.every(id=>Boolean(g[id].recruitment)===Boolean(g[GROUP_IDS[0]].recruitment))&&(!recruitmentEnabled(g)||activeGroupIds(g).length>=1&&activeGroupIds(g).every((id,i)=>id===GROUP_IDS[i]));
function requireGroup(g){if(!validBattleGroup(g))throw new RangeError("Invalid Battle Group");}
// Legacy records contain exact class-specific weapon practice in quarter-ms.
// Recover it once; retain the old account ledger for historical combat only.
// Never duplicate general account training into every newly selected class.
function migrateProgress(p,id){
 const c=GROUP_CLASSES[id];
 if(c.loadout==="staff"&&Object.hasOwn(p.equipment,"bow")){
  const {bow,...equipment}=p.equipment;
  p={...p,equipment:{...equipment,staff:bow},
   expertise:{...p.expertise,bow:0,staff:p.expertise.bow},
   expertiseActive:{...p.expertiseActive,bow:0,staff:p.expertiseActive.bow}};
 }
 if(p.attributeEffort!==undefined)return p;
 return {...p,attributeEffort:awardCharacterEffort(blankCharacterEffort(),id,Math.floor(p.expertise[c.loadout]/4)),attributeEffortActive:awardCharacterEffort(blankCharacterEffort(),id,Math.floor(p.expertiseActive[c.loadout]/4))};
}
// The smith's item IDs identify compatible weapons and armour slot + type.
// Refresh the active kit only. Inactive records remain receipts for the best
// items owned by this fighter, with no transfer of mastery or proficiency.
function equipOwned(m){
 const c=GROUP_CLASSES[m.selected],p=m.classes[m.selected];
 let equipment=p.equipment,keys;
 for(const saved of Object.values(m.classes)){
  if(saved===p)continue;
  keys??=[c.loadout,...armourIds(c)];
  for(const key of keys){
   const item=saved.equipment[key];
   if(item&&(!equipment[key]||itemPower(item)>itemPower(equipment[key]))){
    if(equipment===p.equipment)equipment={...equipment};
    equipment[key]={...item};
   }
  }
 }
 return equipment===p.equipment?m:{...m,classes:{...m.classes,[c.id]:{...p,equipment}}};
}
export function migrateGroupAttributes(group){
 requireGroup(group);
 let result=group;
 for(const id of GROUP_IDS){
  let m=recoverRaceAnchor(group[id]);
  // Convert legacy staff adapters before comparing items with real bows.
  for(const [key,p] of Object.entries(m.classes)){
   const progress=migrateProgress(p,key);
   if(progress!==p)m={...m,classes:{...m.classes,[key]:progress}};
  }
  m=equipOwned(m);
  if(m!==group[id]){
   if(result===group)result={...group};
   result[id]=m;
  }
 }
 return result;
}
function requireMember(id){if(!GROUP_IDS.includes(id))throw new RangeError("Unknown member");}
export function initialBattleGroup(){
 return Object.fromEntries(GROUP_IDS.map((id,i)=>{const selected=DEFAULT_GROUP_CLASSES[i];return [id,{selected,stance:"balanced",stances:Object.fromEntries(TACTIC_IDS.map(t=>[t,skill()])),classes:{[selected]:freshProgress(selected)}}];}));
}
// Until the writer activates, never create pathTraining for an old save.
function selectLegacyClass(group,member,race,mainClass,classId){
 group=migrateGroupAttributes(group);requireMember(member);resolveGroupClass(race,mainClass,classId);
 const m=group[member],activeRace=GROUP_CLASSES[m.selected].race;
 if(m.recruitment?.active===false)throw new RangeError("Character or specialization locked");
 let next=m;
 if(m.recruitment&&activeRace!==race){
  const {[race]:target,...inactive}=m.raceProgress??{};
  const {active,level,xp}=m.recruitment;
  next={...m,recruitment:{active,level:target?.level??1,xp:target?.xp??0},
   raceProgress:{...inactive,[activeRace]:{level,xp,selected:m.selected}}};
  next.stance=effectiveGroupStance(next);
 }
 if(!mainClassUnlocked(next)&&basicRace(race).id!==classId||!specializationUnlocked(next)&&basicClass(race,mainClass).id!==classId)throw new RangeError("Character or specialization locked");
 return {...group,[member]:equipOwned({...next,selected:classId,...(next.raceProgress?{raceProgressAnchor:classId}:{}),classes:{...next.classes,[classId]:next.classes[classId]??freshProgress(classId)}})};
}
export function selectGroupClass(group,member,race,mainClass,classId){
 if(!group?.[member]?.pathTraining)return selectLegacyClass(group,member,race,mainClass,classId);
 group=migrateGroupAttributes(group);requireMember(member);
 const c=resolveGroupClass(race,mainClass,classId);
 let m=group[member];
 const activeRace=GROUP_CLASSES[m.selected].race;
 if(m.recruitment?.active===false)throw new RangeError("Character or specialization locked");
 if(m.recruitment&&activeRace!==race){
  const {[race]:target,...inactive}=m.raceProgress??{};
  const {active,level,xp}=m.recruitment,selected=raceSelection(m,race).id;
  m={...m,selected,raceProgressAnchor:selected,recruitment:{active,level:target?.level??1,xp:target?.xp??0},
   classes:{...m.classes,[selected]:m.classes[selected]??freshProgress(selected)},
   raceProgress:{...inactive,[activeRace]:{level,xp,selected:m.selected}}};
  if(selected===classId)return {...group,[member]:equipOwned({...m,stance:effectiveGroupStance(m)})};
 }
 if(m.recruitment){
  const stage=pathChoicesUnlocked(m,SPECIALIZATION_LEVEL)?SPECIALIZATION_LEVEL:pathChoicesUnlocked(m,MAIN_CLASS_LEVEL)?MAIN_CLASS_LEVEL:0;
  if(stage===0&&basicRace(race).id!==classId||stage<SPECIALIZATION_LEVEL&&basicClass(race,mainClass).id!==classId)throw new RangeError("Character or specialization locked");
  if(!stage)return group;
  const pathTraining={...m.pathTraining},saved=pathTraining[classId],{active,level,xp}=m.recruitment;
  if(classId!==m.selected){
   // A first promotion continues the same path. Never leave a second copy
   // of its XP on the placeholder class used before the choice was made.
   if(!saved&&promotion(m,c))delete pathTraining[m.selected];
   else{
    pathTraining[m.selected]={stage:chosenStage(m),level,xp};
    m={...m,recruitment:{active,level:saved?.level??1,xp:saved?.xp??0}};
   }
  }
  pathTraining[classId]={stage};
  m={...m,pathTraining,raceProgress:m.raceProgress??{},raceProgressAnchor:classId,stance:effectiveGroupStance(m)};
 }
 return {...group,[member]:equipOwned({...m,selected:classId,classes:{...m.classes,[classId]:m.classes[classId]??freshProgress(classId)}})};
}
export function selectGroupStance(group,member,stance){
 requireGroup(group);requireMember(member);if(!stanceAllowed(group[member],stance))throw new RangeError("Invalid or locked stance");
 return {...group,[member]:{...group[member],stance}};
}
function equippedArmour(c,p){
 return Object.fromEntries(ARMOUR_SLOTS.map(({id})=>[id,Object.hasOwn(p.equipment,id+":"+c.armour)?c.armour:"none"]));
}
export function groupSnapshots(group,shared,rules=3,staffEquipment=true,classInstincts=false){
 group=migrateGroupAttributes(group);
 if(!record(shared)||!["str","dex","end","skill"].every(k=>Number.isFinite(shared[k])&&shared[k]>=0&&shared[k]<=1e6)||!count(shared.difficulty)||shared.difficulty>=ITEM_GRADES.length)throw new RangeError("Invalid shared combat inputs");
 return Object.fromEntries(activeGroupIds(group).map((id,i)=>{
  const m=group[id],c=GROUP_CLASSES[m.selected],p=m.classes[m.selected];
  const armour=equippedArmour(c,p),loadout=classLoadout(c,staffEquipment);
  let equipment=p.equipment,expertise=p.expertiseActive;
  if(loadout!==c.loadout){
   const {staff,...legacy}=expertise;
   equipment={...equipment,bow:equipment.staff};
   expertise={...legacy,bow:staff};
  }
  const kit=trainingKit(armour,loadout,equipment),effects=trainingEffects(kit,loadout,expertise);
  const stance=classInstincts?"balanced":effectiveGroupStance(m),attrs=[4,5,6,7,8,9,10].includes(rules)?characterAttributes(c.id,p.attributeEffortActive):null;
  return [id,{name:"Member "+(i+1),...(!specializationUnlocked(m)?{novice:true}:{}),...(m.recruitment?{recruitLevel:m.recruitment.level,earlyUnlocks:true}:{}),classId:c.id,race:c.race,role:c.role,classLevel:p.mastery.level,tactic:stance,tacticLevel:classInstincts?1:m.stances[stance].level,
   difficulty:shared.difficulty,...(attrs?{attributes:attrs,str:attrs.STR,dex:attrs.DEX,end:attrs.CON,skill:p.mastery.level}:{str:shared.str,dex:shared.dex,end:shared.end,skill:shared.skill}),loadout,trainingKit:kit,
   gear:{...armourStats(armour,loadout),gearDefense:effects.gearDefense},gearAttack:effects.gearAttack,condition:effects.condition}];
 }));
}
// New-era recruitment and class mastery keep their existing XP units and
// thresholds in saves; tune the rate only for newly completed arena practice.
export const RECRUIT_PRACTICE_RATE=24;
export const CLASS_PRACTICE_RATE=20;
export const RECRUIT_ARENA_TEAMWORK_RATE=16;
export const RECRUIT_ARENA_STANCE_RATE=24;
export const RECRUIT_SMITH_PRICE_PERCENT=6;
const recruitPrice=item=>Math.round(equipmentPrice(item)*RECRUIT_SMITH_PRICE_PERCENT/100);
function awardSkill(s,ms,rate=1){
 const remaining=tacticRequiredXP(s.level)-s.xp;
 return {...s,xp:s.xp+Math.min(remaining,Math.min(ms,remaining)*rate)};
}
function advanceSkill(s){return s.level<50&&s.xp===tacticRequiredXP(s.level)?{...s,level:s.level+1,xp:0}:s;}
function awardRacePractice(m,c,ms){
 if(!m.recruitment)return {};
 if(GROUP_CLASSES[m.selected].race===c.race)return {recruitment:awardSkill(m.recruitment,ms,RECRUIT_PRACTICE_RATE)};
 // A bout may finish after a race change. Its frozen class identifies the
 // race that did the work; do not credit the newly selected race.
 const saved=m.raceProgress?.[c.race]??{...skill(),selected:c.id};
 return {raceProgressAnchor:m.selected,raceProgress:{...m.raceProgress,[c.race]:awardSkill(saved,ms,RECRUIT_PRACTICE_RATE)}};
}
function awardPathPractice(m,c,ms){
 if(!m.pathTraining)return awardRacePractice(m,c,ms);
 if(!m.recruitment)return {};
 if(m.selected===c.id)return {recruitment:awardSkill(m.recruitment,ms,RECRUIT_PRACTICE_RATE)};
 // Frozen class IDs also identify a path after any number of switches.
 const race=m.raceProgress?.[c.race];
 if(race?.selected===c.id)return {raceProgress:{...m.raceProgress,[c.race]:awardSkill(race,ms,RECRUIT_PRACTICE_RATE)}};
 if(!race&&GROUP_CLASSES[m.selected].race!==c.race){
  // Before per-race saves, an unfinished bout could be the only evidence
  // of a different race. Start that race's record with its earned practice.
  const prior=awardSkill({...skill(),selected:c.id},ms,RECRUIT_PRACTICE_RATE);
  return {raceProgressAnchor:m.selected,raceProgress:{...m.raceProgress,[c.race]:prior},pathTraining:{...m.pathTraining,[c.id]:{stage:0}}};
 }
 const saved=m.pathTraining?.[c.id]??{...skill(),stage:0};
 return {pathTraining:{...m.pathTraining,[c.id]:awardSkill(saved,ms,RECRUIT_PRACTICE_RATE)}};
}
export function awardGroupPractice(group,snapshots,productiveMs,classInstincts=false){
 requireGroup(group);if(!snapshots||!Object.keys(snapshots).length||!Object.keys(snapshots).every((id,i)=>id===GROUP_IDS[i])||!exact(productiveMs,GROUP_IDS))throw new RangeError("Invalid frozen practice");
 return Object.fromEntries(GROUP_IDS.map(id=>{
  const m=group[id],s=snapshots[id],ms=productiveMs[id];if(!s){if(ms!==0)throw new RangeError("Locked member practice");return [id,m];}const c=GROUP_CLASSES[s?.classId],p=m.classes[s?.classId];
  if(!c||!p||!count(ms)||!validTactic(s.tactic)||s.loadout!==c.loadout&&s.loadout!==classLoadout(c,false)||!record(s.trainingKit?.armour)||!ARMOUR_SLOTS.every(({id})=>["none",c.armour].includes(s.trainingKit.armour[id])))throw new RangeError("Invalid frozen class");
  if(!ms)return [id,m];
  const trained=migrateProgress(p,c.id);
  return [id,{...m,...awardPathPractice(m,c,ms),...(!classInstincts?{stances:{...m.stances,[s.tactic]:awardSkill(m.stances[s.tactic],ms,m.recruitment?RECRUIT_ARENA_STANCE_RATE:1)}}:{}),classes:{...m.classes,[c.id]:{...trained,mastery:awardSkill(p.mastery,ms,m.recruitment?CLASS_PRACTICE_RATE:1),expertise:awardExpertise(trained.expertise,c.loadout,s.trainingKit.armour,ms),attributeEffort:awardCharacterEffort(trained.attributeEffort,c.id,ms)}}}];
 }));
}
// Activate only the selected class and stance, at existing Master/login boundary.
export function activateGroupPractice(group,classInstincts=false){
 requireGroup(group);
 return Object.fromEntries(GROUP_IDS.map(id=>{
  const m=group[id];if(m.recruitment?.active===false)return [id,m];const p=migrateProgress(m.classes[m.selected],m.selected),stance=classInstincts?m.stance:effectiveGroupStance(m);
  return [id,{...m,stance,...(m.recruitment?{recruitment:advanceSkill(m.recruitment)}:{}),...(!classInstincts?{stances:{...m.stances,[stance]:advanceSkill(m.stances[stance])}}:{}),classes:{...m.classes,[m.selected]:{...p,mastery:advanceSkill(p.mastery),expertiseActive:{...p.expertise},attributeEffortActive:{...p.attributeEffort}}}}];
 }));
}
// Only missing or better items are purchased. No inactive buys.
export function previewGroupUpgrade(group,coins,fightingLevel){
 return nextGroupUpgrade(migrateGroupAttributes(group),coins,fightingLevel);
}
function nextGroupUpgrade(group,coins,fightingLevel){
 if(!count(coins)||!count(fightingLevel)||fightingLevel<1)throw new RangeError("Invalid group treasury");
 const candidates=activeGroupIds(group).flatMap((id,i)=>{
  const m=group[id],c=GROUP_CLASSES[m.selected],p=m.classes[m.selected];
  return [c.loadout,...armourIds(c)].flatMap((itemId,j)=>{
   const current=p.equipment[itemId]??null,target=nextEquipmentUpgrade(current);
   if(!target)return [];
   const quoted=smithQuote({equipment:p.equipment,coins,skills:{fighting:{level:Math.min(fightingLevel,p.mastery.level)}}},itemId,target);
   // The old single-fighter price scale did not fund a seven-fighter kit.
   // Use differences of scaled cumulative prices so purchase order cannot
   // change the total. Existing items and coin balances are untouched.
   const cost=m.recruitment&&current?recruitPrice(target)-recruitPrice(current):quoted.cost;
   const quote={...quoted,cost,affordable:cost<=coins,
    available:quoted.improves&&quoted.levelReady&&cost>0&&cost<=coins,
    reason:!quoted.improves||cost<=0?"no_improvement":!quoted.levelReady?"fighting_level":cost>coins?"coins":null};
   if(!quote.improves||!count(quote.cost)||!quote.cost)throw new Error("Invalid group smith quote");
   return [{member:id,classId:c.id,itemId,from:current,to:target,rank:current?itemPower(current):-1,order:i*5+j,quote}];
  });
 }).sort((a,b)=>a.rank-b.rank||a.order-b.order);
 return candidates.find(c=>c.quote.levelReady)??candidates[0]??null;
}
export const MAX_GROUP_UPGRADES=GROUP_SIZE*(1+ARMOUR_SLOTS.length)*ITEM_GRADES.length*ITEM_QUALITIES.length;
export function upgradeBattleGroup(group,coins,fightingLevel){
 let next=migrateGroupAttributes(group),balance=coins;const upgrades=[];
 for(let i=0;i<MAX_GROUP_UPGRADES;i++){
  const choice=nextGroupUpgrade(next,balance,fightingLevel);
  if(!choice?.quote.available)break;
  const {member,classId,itemId,from,to,quote}=choice,m=next[member],p=m.classes[classId];
  next={...next,[member]:{...m,classes:{...m.classes,[classId]:{...p,equipment:{...p.equipment,[itemId]:{...to}}}}}};
  balance-=quote.cost;upgrades.push({member,classId,itemId,from,to,cost:quote.cost});
 }
 const pending=nextGroupUpgrade(next,balance,fightingLevel);
 if(pending?.quote.available)throw new Error("Group upgrade bound exceeded");
 return {group:next,coins:balance,spent:coins-balance,upgrades,pending};
}
