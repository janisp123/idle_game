// Display-only: reconstruct a completed arena fight from the same frozen
// inputs and seed as settlement. No new simulation or history runs until opened.
import {groupBoutMs} from "./battle-group-timing.mjs";
import {groupCombatAtTime} from "./battle-group-timeline.mjs?v=raid-001";
import {GROUP_CLASSES,RACE_LABELS} from "./battle-group-classes.mjs?v=group-001";
import {CLASS_KITS,MAIN_CLASS_SKILLS,pilotKit} from "./class-kits.mjs";
import {teamArenaWidth} from "./team-combat.mjs?v=raid-001";
import {createArenaReplay} from "./arena-replay.mjs";
export {arenaReplayFrame} from "./arena-replay.mjs";
import {frozenMainClassLevel} from "./fighter-unlocks.mjs";
const LIMIT=10,PAGE_SIZE=25;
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
 const result=groupCombatAtTime(session,index*groupBoutMs(session),false,true),names={},skills=new Map(abilities);
 const start=result.events[0].vitals,end=result.events.at(-1).vitals,formation=[];
 const contributions={};
 for(const e of result.events){
  if(e.actor){const stats=contributions[e.actor]??={damage:0,healing:0};stats.damage+=e.damage??0;stats.healing+=e.healing??0;}
 }
 for(const [side,team] of [["player",Object.values(session.players)],["enemy",result.enemies]]){
  team.forEach((f,i)=>{
   const c=GROUP_CLASSES[f.classId],kit=pilotKit({...f,groupCombatRules:session.groupCombatRules});
   const name=f.recruitLevel!==undefined&&f.recruitLevel<frozenMainClassLevel(f)?RACE_LABELS[f.race]:f.novice?c?.mainClass:c?.name;
   if(kit)for(const a of [kit.primary,kit.secondary])skills.set(a.id,a.name);
   const id=side+":"+i;
   names[id]=(side==="player"?"Your fighter ":"Enemy fighter ")+(i+1)+(name?" ("+name+")":"");
   formation.push({id,side,name:names[id],role:f.role,race:RACE_LABELS[f.race],stance:f.tactic,
    level:f.recruitLevel,classLevel:f.classLevel,...start[id],remainingHP:end[id].hp,
    ...(contributions[id]??{damage:0,healing:0})});
  });
 }
 const health=side=>formation.filter(f=>f.side===side).reduce((sum,f)=>[sum[0]+f.remainingHP,sum[1]+f.maxHP],[0,0]);
 const p=health("player"),e=health("enemy"),share=([hp,max])=>(100*hp/max).toFixed(1)+"%";
 const who=result.outcome==="victory"?"Your team":result.outcome==="defeat"?"The enemy team":null;
 let explanation;
 if(result.reason==="simulation_limit")explanation="Draw: the round limit was reached with fighters still standing on both sides.";
 else if(result.reason==="timeout")explanation=(who?who+" won on remaining health.":"Draw at the round limit.")+" Your team: "+share(p)+" HP; enemy: "+share(e)+" HP.";
 else if(who){
  const finalHit=result.events.slice(0,-1).reverse().find(e=>e.damage>0&&e.target?.startsWith(result.outcome==="victory"?"enemy:":"player:")&&e.vitals[e.target]?.hp===0);
  explanation=who+" won by knocking out every opponent."+(finalHit?" In round "+finalHit.round+", "+names[finalHit.actor]+" knocked out "+names[finalHit.target]+".":"");
 }else explanation="Draw: neither team had a fighter left standing.";
 return {...result,names,skills,formation,explanation,boardWidth:result.arenaMap?.layoutRevision?result.arenaMap.width:teamArenaWidth(result.terrain,session.groupCombatRules??1),boardHeight:result.arenaMap?.layoutRevision?result.arenaMap.height:Math.max(Object.keys(session.players).length,result.enemies.length)};
}
const pct=n=>Math.round(n*100)+"%";
const decimal=n=>Math.round(n*10)/10;
const strikeDetails=s=>[
 decimal(s.base)+" base impact",
 s.critical?"critical hit":null,
 s.attackBuff?"attack buff +"+pct(s.attackBuff):null,
 s.ward?"ward −"+pct(s.ward):null,
 s.weaken?"weakened attack −"+pct(s.weaken):null,
 s.protection>0?"armour protection −"+decimal(s.protection)+"%":null,
 s.armourGradeFactor<1?"gear resistance −"+pct(1-s.armourGradeFactor):null,
 s.defense<1?"guard reduced damage by "+pct(1-s.defense):null,
 s.matchup!==1?"role/terrain matchup ×"+decimal(s.matchup):null,
 s.shotImpact!==1?"range ×"+decimal(s.shotImpact):null,
 s.brokenWeapon?"broken weapon":null,s.constrained?"cramped swing":null
].filter(Boolean).join("; ");
export function fightEventText(e,names,skills=abilities,previous){
 const actor=names[e.actor],target=names[e.target],action=human(e.type),effect=e.ability?(skills.get(e.ability)??human(e.ability)):null;
 const details=[effect,e.move?human(e.move):null,e.damage>0?e.damage+" damage":null,e.healing>0?e.healing+" healing":null,
  Number.isFinite(e.contribution)?"+"+Math.round(e.contribution*100)+"% from this fighter":null,
  Number.isFinite(e.magnitude)?Math.round(e.magnitude*100)+"%"+(Number.isFinite(e.contribution)?" total":""):null,e.until?"until round "+e.until:null,
  e.type==="splash"?"area effect":null,e.type==="bleed"?"ongoing wound":null,
  e.effect?human(e.effect):null,e.reason?human(e.reason):null,e.tactic?human(e.tactic):null,
  e.broken?.length?"broken: "+e.broken.map(human).join(", "):null,e.strike?strikeDetails(e.strike):null].filter(Boolean);
 const result=e.target&&e.vitals?.[e.target],prefix=e.round?"Round "+e.round+": ":"";
 const before=previous?.vitals?.[e.actor],after=e.vitals?.[e.actor];
 const moved=before&&after&&(before.x!==after.x||before.y!==after.y);
 if(moved)details.push("column "+(before.x+1)+", lane "+(before.y+1)+" → column "+(after.x+1)+", lane "+(after.y+1));
 const verb=({hit:"hit",miss:"missed",finisher:"landed a critical hit on",heal:"healed",buff:"buffed",
  ward:"protected",dodge:"dodged",intercept:"intercepted",approach:moved?"moved toward":"tried to close in on",
  retreat:"backed away from",taunt:"taunted",taunt_expired:"no longer taunts",bleed:"made bleed",splash:"dealt splash damage to"})[e.type]??action;
 let sentence;
 if(e.type==="block"||e.type==="parry")sentence=target+" "+(e.type==="block"?"blocked":"parried")+" "+actor;
 else if(e.type==="engage")sentence="Both teams took their starting positions";
 else sentence=[actor,verb,target&&target!==actor?target:null].filter(Boolean).join(" ");
 if(e.protected&&names[e.protected])sentence+=" to protect "+names[e.protected];
 return prefix+sentence+(details.length?" · "+details.join(" · "):"")+
  (result&&(e.damage>0||e.healing>0)?" · "+result.hp+"/"+result.maxHP+" HP left"+(!result.hp?" (knocked out)":""):"");
}
export function createArenaFightHistory(){
 const $=id=>document.getElementById(id);
 let recent=[],opened=null,page=0;
 const dialog=$("arenaFightDialog"),replay=createArenaReplay($,(event,fight,index)=>{
  const {strike,...action}=event;
  return fightEventText(action,fight.names,fight.skills,fight.events[index-1]);
 });
 function drawTeam(side){
  const rows=opened.formation.filter(f=>f.side===side);
  const front=(side==="player"?Math.max:Math.min)(...rows.map(f=>f.x));
  return rows.sort((a,b)=>Math.abs(a.x-front)-Math.abs(b.x-front)||a.y-b.y).map(f=>{
   const li=document.createElement("li"),label=document.createElement("strong"),line=document.createElement("span");
   const row=f.x===front?"Front line":"Behind front by "+Math.abs(f.x-front);
   label.textContent=f.name+" · "+row+", column "+(f.x+1)+", lane "+(f.y+1);
   line.textContent=[f.race,f.role,f.level!==undefined?"Fighter Lv "+f.level:null,
    f.classLevel!==undefined?"Class Lv "+f.classLevel:null,f.stance?human(f.stance):null,
    f.damage+" damage",f.healing+" healing",f.remainingHP+"/"+f.maxHP+" HP left"].filter(Boolean).join(" · ");
   li.append(label,line);return li;
  });
 }
 function drawPage(){
  const pages=Math.max(1,Math.ceil(opened.events.length/PAGE_SIZE)),start=page*PAGE_SIZE;
  const list=$("arenaFightEvents");list.start=start+1;
  list.replaceChildren(...opened.events.slice(start,start+PAGE_SIZE).map((event,i)=>{
   const li=document.createElement("li");li.textContent=fightEventText(event,opened.names,opened.skills,opened.events[start+i-1]);return li;
  }));
  $("arenaFightPrev").disabled=page===0;$("arenaFightNext").disabled=page>=pages-1;
  $("arenaFightPage").textContent="Page "+(page+1)+" of "+pages+" · "+opened.events.length+" events";
 }
 function open(entry){
  opened=readArenaFight(entry);page=0;
  $("arenaFightHeading").textContent="Arena fight "+opened.bout;
  $("arenaFightSummary").textContent=opened.terrain.name+" · "+({victory:"Victory",defeat:"Defeat",double_death:"Draw"}[opened.outcome]??opened.outcome)+" · "+opened.rounds+" rounds";
  $("arenaFightWhy").textContent=opened.explanation;
  $("arenaFightPlayerFormation").replaceChildren(...drawTeam("player"));
  $("arenaFightEnemyFormation").replaceChildren(...drawTeam("enemy"));
  $("arenaFightFormation").open=false;
  $("arenaFightText").open=false;replay.open(opened);
  dialog.scrollTop=0;drawPage();dialog.showModal();
 }
 function drawList(){
  $("arenaFightEmpty").hidden=recent.length>0;
  $("arenaFightList").replaceChildren(...recent.map(entry=>{
   const li=document.createElement("li"),button=document.createElement("button");
   button.type="button";button.textContent="Fight "+(entry.index+1)+" · Show battle details";
   button.addEventListener("click",()=>open(entry));li.append(button);return li;
  }));
 }
 $("arenaFightPrev").addEventListener("click",()=>{if(page>0){page--;drawPage();}});
 $("arenaFightNext").addEventListener("click",()=>{if(opened&&(page+1)*PAGE_SIZE<opened.events.length){page++;drawPage();}});
 dialog.addEventListener("close",()=>{opened=null;replay.close();$("arenaFightEvents").replaceChildren();});
 return {commit(reports){const next=recentArenaFights(recent,reports);if(next!==recent){recent=next;drawList();}},
  reset(){recent=[];drawList();if(dialog.open)dialog.close();}};
}
