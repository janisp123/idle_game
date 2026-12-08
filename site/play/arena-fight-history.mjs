// Display-only: reconstruct a completed arena fight from the same frozen
// inputs and seed as settlement. No new simulation or history runs until opened.
import {groupCombatAtTime,GROUP_BOUT_MS} from "./battle-group-timeline.mjs?v=raid-001";
import {GROUP_CLASSES,RACE_LABELS} from "./battle-group-classes.mjs?v=group-001";
import {CLASS_KITS,MAIN_CLASS_SKILLS,pilotKit} from "./class-kits.mjs";
import {frozenMainClassLevel} from "./fighter-unlocks.mjs";
const LIMIT=10,PAGE_SIZE=80;
const human=s=>String(s??"").replaceAll("_"," ");
const abilities=new Map([...Object.values(MAIN_CLASS_SKILLS),...Object.values(CLASS_KITS).flatMap(k=>[k.primary,k.secondary])].map(a=>[a.id,a.name]));
export function recentArenaFights(previous,reports){
 const newest=[];
 for(const report of [...(reports??[])].reverse()){
  for(const range of [...(report.arena?.fightRanges??[])].reverse()){
   for(let index=range.end-1;index>=range.first&&newest.length<LIMIT;index--)newest.push({session:range.session,index});
   if(newest.length>=LIMIT)return newest;
  }
 }
 return newest.length?[...newest,...previous].slice(0,LIMIT):previous;
}
export function readArenaFight({session,index}){
 const result=groupCombatAtTime(session,index*GROUP_BOUT_MS),names={},skills=new Map(abilities);
 for(const [side,team] of [["player",Object.values(session.players)],["enemy",result.enemies]]){
  team.forEach((f,i)=>{
   const c=GROUP_CLASSES[f.classId],kit=pilotKit({...f,groupCombatRules:session.groupCombatRules});
   const name=f.recruitLevel!==undefined&&f.recruitLevel<frozenMainClassLevel(f)?RACE_LABELS[f.race]:f.novice?c?.mainClass:c?.name;
   if(kit)for(const a of [kit.primary,kit.secondary])skills.set(a.id,a.name);
   names[side+":"+i]=(side==="player"?"Your fighter ":"Enemy fighter ")+(i+1)+(name?" ("+name+")":"");
  });
 }
 return {...result,names,skills};
}
export function fightEventText(e,names,skills=abilities){
 const actor=names[e.actor],target=names[e.target],action=human(e.type),effect=e.ability?(skills.get(e.ability)??human(e.ability)):null;
 const details=[effect,e.damage>0?e.damage+" damage":null,e.healing>0?e.healing+" healing":null,
  Number.isFinite(e.contribution)?"+"+Math.round(e.contribution*100)+"% from this fighter":null,
  Number.isFinite(e.magnitude)?Math.round(e.magnitude*100)+"%"+(Number.isFinite(e.contribution)?" total":""):null,e.until?"until round "+e.until:null,
  e.effect?human(e.effect):null,e.reason?human(e.reason):null].filter(Boolean);
 const result=e.target&&e.vitals?.[e.target],prefix=e.round?"Round "+e.round+": ":"";
 return prefix+[actor,action,target&&target!==actor?"→ "+target:null].filter(Boolean).join(" ")+(details.length?" · "+details.join(" · "):"")+
  (result&&(e.damage>0||e.healing>0)?" · "+result.hp+"/"+result.maxHP+" HP left":"");
}
export function createArenaFightHistory(){
 const $=id=>document.getElementById(id);
 let recent=[],opened=null,page=0;
 const dialog=$("arenaFightDialog");
 function drawPage(){
  const pages=Math.max(1,Math.ceil(opened.events.length/PAGE_SIZE)),start=page*PAGE_SIZE;
  const list=$("arenaFightEvents");list.start=start+1;
  list.replaceChildren(...opened.events.slice(start,start+PAGE_SIZE).map(event=>{
   const li=document.createElement("li");li.textContent=fightEventText(event,opened.names,opened.skills);return li;
  }));
  $("arenaFightPrev").disabled=page===0;$("arenaFightNext").disabled=page>=pages-1;
  $("arenaFightPage").textContent="Page "+(page+1)+" of "+pages+" · "+opened.events.length+" events";
 }
 function open(entry){
  opened=readArenaFight(entry);page=0;
  $("arenaFightHeading").textContent="Arena fight "+opened.bout;
  $("arenaFightSummary").textContent=opened.terrain.name+" · "+({victory:"Victory",defeat:"Defeat",double_death:"Draw"}[opened.outcome]??opened.outcome)+" · "+opened.rounds+" rounds";
  drawPage();dialog.showModal();
 }
 function drawList(){
  $("arenaFightEmpty").hidden=recent.length>0;
  $("arenaFightList").replaceChildren(...recent.map(entry=>{
   const li=document.createElement("li"),button=document.createElement("button");
   button.type="button";button.textContent="Fight "+(entry.index+1)+" · View log";
   button.addEventListener("click",()=>open(entry));li.append(button);return li;
  }));
 }
 $("arenaFightPrev").addEventListener("click",()=>{if(page>0){page--;drawPage();}});
 $("arenaFightNext").addEventListener("click",()=>{if(opened&&(page+1)*PAGE_SIZE<opened.events.length){page++;drawPage();}});
 dialog.addEventListener("close",()=>{opened=null;$("arenaFightEvents").replaceChildren();});
 return {commit(reports){const next=recentArenaFights(recent,reports);if(next!==recent){recent=next;drawList();}},
  reset(){recent=[];drawList();if(dialog.open)dialog.close();}};
}
