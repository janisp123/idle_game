// Disposable match adapter; not an HTTP endpoint. Never pass client snapshots
// or client-provided results to a ranked settlement.
import {GROUP_IDS,initialBattleGroup,selectGroupClass,groupSnapshots} from "../site/play/battle-group.mjs";
import {GROUP_CLASSES,isGroupClass} from "../site/play/battle-group-classes.mjs";
import {GROUP_ARENAS} from "../site/play/arenas.mjs";
import {resolveTeamBattle} from "../site/play/team-combat.mjs";
import {ARENA_TACTICS_VERSION,TEAM_INSTINCTS_VERSION} from "../site/play/arena-tactics.mjs";
import {TEAM_FOCUS_VERSION} from "../site/play/team-focus.mjs";

export const RANKED_RULES_VERSION=1;
export const MAX_WAR_LINEUPS=24;
const shared=Object.freeze({difficulty:0,str:1,dex:1,end:1,skill:1});
const options=Object.freeze({groupCombatRules:10,player:1,enemy:1,arenaTactics:ARENA_TACTICS_VERSION,
  classInstincts:true,teamInstincts:TEAM_INSTINCTS_VERSION,teamFocus:TEAM_FOCUS_VERSION});
const validSeed=seed=>Number.isSafeInteger(seed)&&seed>=0&&seed<=0xffffffff;
const terrain=GROUP_ARENAS.find(a=>a.id==="open_field");

export function standardRoster(choices){
 if(!Array.isArray(choices)||choices.length<1||choices.length>GROUP_IDS.length||
    !Array.from(choices).every(isGroupClass))throw new RangeError("Invalid ranked lineup");
 const group=choices.reduce((g,id,i)=>{
   const c=GROUP_CLASSES[id];
   return selectGroupClass(g,GROUP_IDS[i],c.race,c.mainClass,id);
 },initialBattleGroup());
 return Object.values(groupSnapshots(group,shared,10,true,true)).slice(0,choices.length);
}
function freezeWar(lineups){
 if(!Array.isArray(lineups)||lineups.length<1||lineups.length>MAX_WAR_LINEUPS)
   throw new RangeError("Invalid clan war lineups");
 return Array.from(lineups,standardRoster);
}
export function rankedBattle(first,second,seed){
 if(!validSeed(seed))throw new RangeError("Invalid ranked seed");
 return resolveTeamBattle(standardRoster(first),standardRoster(second),seed,terrain,options);
}
export function rankedWar(first,second,seed){
 if(!validSeed(seed))throw new RangeError("Invalid ranked seed");
 const one=freezeWar(first),two=freezeWar(second),legs=[];
 let p=0,e=0,carry={};
 while(p<one.length&&e<two.length){
   const variant=(seed+Math.imul(0x9e3779b9,legs.length))>>>0;
   const result=resolveTeamBattle(one[p],two[e],variant,terrain,{...options,rankedCarryHP:carry});
   legs.push({attackingMember:p,defendingMember:e,result});
   const hp=side=>Object.entries(result.survivors).filter(([id])=>id.startsWith(side+":")).map(([,value])=>value);
   if(result.outcome==="victory"){carry={player:hp("player")};e++;continue;}
   if(result.outcome==="defeat"){carry={enemy:hp("enemy")};p++;continue;}
   if(hp("player").some(Boolean)||hp("enemy").some(Boolean))
     return {outcome:"double_death",reason:"unresolved_leg",legs};
   p++;e++;carry={};
 }
 return {outcome:p<one.length?"victory":e<two.length?"defeat":"double_death",reason:"relay_complete",legs};
}
