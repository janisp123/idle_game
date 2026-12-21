import {newArenaManager,enterArena,settleArenaLive,chooseArenaClass,readArenaManager} from "../site/play/arena-manager.mjs";
import {seededCombatRandom} from "../site/play/combat.mjs";
import {activeGroupIds} from "../site/play/battle-group.mjs";
import {GROUP_CLASSES} from "../site/play/battle-group-classes.mjs";
import {ARMOUR_SLOTS} from "../site/play/armour.mjs";
import {ITEM_GRADES} from "../site/play/smith.mjs";
import assert from "node:assert/strict";

const day=86_400_000,base=1800000000000, seed=Number(process.argv[2]??20261206);
const mode=process.argv[3]??"casual";
const random=seededCombatRandom(seed);
const style=process.argv[4]??"starter";
const preferred=["grimwarden","blademaster","ragebreaker","ironfist","grimwarden","blademaster","ragebreaker"];
let state=newArenaManager(base+seed,true),points={},earned=0,win=0,checks=0;
const start=state.settledAtMs;
function take(out){
 state=out.state;
 for(const r of out.reports??[]){earned+=r.arena?.coins??0;win+=r.arena?.victories??0;}
}
function snapshot(){
 const ids=activeGroupIds(state.battleGroup);
 const ranks=ids.map(id=>{
  const m=state.battleGroup[id],c=GROUP_CLASSES[m.selected],p=m.classes[m.selected];
  const kit=[c.loadout,...ARMOUR_SLOTS.map(s=>s.id+":"+c.armour)];
  const gear=kit.filter(k=>p.equipment[k]?.grade===ITEM_GRADES.length-1&&p.equipment[k].quality==="masterwork").length;
  return {character:m.recruitment.level,stance:m.stances[m.stance].level,class:m.selected,mastery:p.mastery.level,maxGear:gear,gearSlots:kit.length};
 });
 return {checks,fighting:state.skills.fighting.level,teamwork:state.teamwork.level,grade:state.combatSession.rank.grade,coins:state.coins,earned,win,ranks};
}
for(let d=0;d<=185;d++){
 const weekdays=mode==="casual"?d%7!==2&&d%7!==5:true;
 if(weekdays){
  let at=start+d*day; checks++;
  take(enterArena(state,at,random,at));
  if(style==="changed") for(const [i,id] of activeGroupIds(state.battleGroup).entries()){
   const m=state.battleGroup[id],c=GROUP_CLASSES[preferred[i]];
   if(m.recruitment.level>=30&&m.selected!==c.id)take(chooseArenaClass(state,id,c.race,c.mainClass,c.id,at,random));
  }
  const minutes=mode==="casual"?3:30;
  for(let n=0;n<minutes*6;n++){at+=10_000;take(settleArenaLive(state,at,random,at));}
 }
 if(d===30||d===90||d===150||d===180){assert.ok(readArenaManager(JSON.stringify(state)));points[d]=snapshot();console.error(JSON.stringify({d,...points[d]}));}
 const snap=d>30?snapshot():null;
 if(snap&&snap.fighting>=50&&snap.teamwork===50&&snap.ranks.length===7&&snap.ranks.every(r=>r.character===50&&r.stance===50&&r.mastery===50&&r.maxGear===r.gearSlots)){
  console.log(JSON.stringify({seed,mode,style,completeDay:d,final:snap,points}));process.exit(0);
 }
}
console.log(JSON.stringify({seed,mode,style,completeDay:null,final:snapshot(),points}));
