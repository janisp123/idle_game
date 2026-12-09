import {planningMs} from "./team-focus.mjs";
import {arenaRoleIcon} from "./arena-role-icons.mjs";
// Live Arena paces recorded steps only. No scheduler or reward mutation.
import {arenaActionCaption,createArenaPlayback} from "./arena-playback.mjs?v=slow-slide-002";
import {GROUP_RECOVERY_MS} from "./battle-group-timeline.mjs?v=raid-001";
import {battlePreviewKey,battlePercentage,buildBattlePreview,committedBattleResult,battleLabels,arenaRosterSlots,activePartyBuffLine,liveArenaEventIndex,arenaOpponentDetails} from "./arena-presentation.mjs?v=raid-001";
import {teamBoutMs} from "./team-timeline.mjs?v=group-004";
import {raceEmblem} from "./race-emblems.mjs";
const NS="http://www.w3.org/2000/svg";
const icons={
 dagger:"M5 21l4-4M6 14l4 4M8 16 18 3l3 0-1 4-10 11",staff:"M5 22 17 6M17 6a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z",wand:"M4 21 16 9M16 3v4M16 11v4M10 9h4M18 9h4",scepter:"M12 22V8M9 8h6M12 1 16 5 12 9 8 5Z",axe:"M5 22 17 3M12 8c1-4 4-6 8-6l1 8c-4 2-7 1-9-2Z",gauntlets:"M4 11V7l2-2 2 2V4l2-1 2 2 2-2 2 2 2-1 2 3v6l-4 7H8Z",mace:"M7 22 15 9M13 3l4-1 4 4-1 4-4 1-4-4Z",
 heart:"M20.8 4.6a5.5 5.5 0 0 0-7.8 0l-1 1-1-1a5.5 5.5 0 0 0-7.8 7.8L12 21l8.8-8.6a5.5 5.5 0 0 0 0-7.8Z",
 armour:"M12 2 4 5v6c0 5 3.4 8.5 8 11 4.6-2.5 8-6 8-11V5L12 2Z",
 padded:"M8 3 4 5 2 10l4 2 1-2v11h10V10l1 2 4-2-2-5-4-2-4 3-4-3Zm0 5 8 9M16 8l-8 9",
 leather:"M8 3 4 5 2 10l4 2 1-2v11h10V10l1 2 4-2-2-5-4-2-4 3-4-3Zm4 3v15M7 12h10M7 17h10",
 plate:"M8 3 4 5 2 10l4 2 1-2v11h10V10l1 2 4-2-2-5-4-2-4 3-4-3Zm4 4v12M8 11l4 3 4-3M8 16l4 3 4-3",
 none:"M4 4l16 16M12 2 4 5v6c0 5 3.4 8.5 8 11 4.6-2.5 8-6 8-11V5L12 2Z",
 sword_shield:"M3 21 16 8l-1-3 6-2-2 6-3-1M5 12l7 7M7 17l-4 4M15 13l6 2v3l-3 4-3-4v-5",
 greatsword:"M3 21 16 8l-1-3 6-3-3 6-3 1M4 11l9 9M6 17l-3 4",
 spear:"M3 21 16 8l-1-4 7-2-2 7-4-1",
 hammer:"M3 21 14 10M11 4l4-3 8 8-4 4-8-9Z",
 bow:"M4 3c15 0 17 16 1 18L4 3Zm0 0 1 18M2 13l19-5m-4-3 4 3-2 4",
 open_field:"M2 19h20M2 16l5-5 4 3 5-7 6 9M4 5h.1M7 4h.1M18 3h.1",
 narrow_bridge:"M2 20h20M2 14h20M5 14v6M19 14v6M8 14V9l4-5 4 5v5M9 20a3 3 0 0 1 6 0",
 ruined_streets:"M2 21h20M3 21V8l3-2 3 3V3h4v11l3-3 5 2v8M6 12v3M18 16v3",
 walled_courtyard:"M2 21V5h4v4h4V5h4v4h4V5h4v16H2Zm7 0v-5a3 3 0 0 1 6 0v5",
 gatehouse_chamber:"M3 21V3h18v18M7 21v-9a5 5 0 0 1 10 0v9M9 11v10M15 11v10",
 coin:"M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20Zm3-14h-4a2 2 0 0 0 0 4h2a2 2 0 0 1 0 4H9m3-10v12"
};
const $=id=>document.getElementById(id);
const node=(tag,text)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;return n;};
function icon(id){
 const svg=document.createElementNS(NS,"svg"),p=document.createElementNS(NS,"path");
 svg.setAttribute("viewBox","0 0 24 24");svg.setAttribute("fill","none");svg.setAttribute("stroke","currentColor");
 svg.setAttribute("stroke-width","1.7");svg.setAttribute("stroke-linecap","round");svg.setAttribute("stroke-linejoin","round");svg.setAttribute("aria-hidden","true");
 p.setAttribute("d",arenaRoleIcon(id)?.path??icons[id]??icons.armour);svg.append(p);return svg;
}
export function weaponIcon(id,label){const actual={"Dagger":"dagger","Staff":"staff","Wand":"wand","Scepter":"scepter","Mace":"mace","Great axe":"axe","Gauntlets":"gauntlets","Twin swords":"greatsword","Sword":"melee","Polearm":"spear"}[label]??id;return token(actual,label);}
function token(id,label,value){
 const n=node("span");n.className="arena-token";n.title=label;n.setAttribute("aria-label",label);
 n.append(icon(id));if(value!==undefined)n.append(node("span",String(value)));return n;
}
function fighter(f,inspect,enemy=false){
 const card=node(inspect?"button":"div");card.className="battle-fighter";
 if(inspect){
  card.type="button";card.dataset.arenaCharacter=f.number;card.classList.add("arena-fighter-inspect");
  card.setAttribute("aria-haspopup","dialog");card.setAttribute("aria-controls","arenaFighterDialog");
  card.setAttribute("aria-label",(enemy?"Enemy character ":"Character ")+f.number+", "+(f.className??f.weaponName)+": class and gear progress");
  card.addEventListener("click",()=>inspect(f.number));
 }
 const head=node(inspect?"span":"div");head.className="arena-fighter-icons";head.append(token(f.className?f.role:f.weapon,f.className??f.weaponName));
 if(f.className){card.classList.add("group-fighter");const race=raceEmblem(f.race);if(race)head.prepend(race);const label=node("span",f.className+" · "+f.classLevel);label.className="group-class-label";card.append(node("strong",String(f.number)),head,label);return card;}
 if(f.family)head.append(token(f.family,f.armourName+" armour"));
 const row=node("div");row.className="arena-fighter-stats";
 row.append(token("heart","Health "+f.hp,f.hp),token("armour","Armour "+f.armour,f.armour));
 card.append(node("strong",["I","II"][f.number-1]),head,row);return card;
}
function rosterSlot(slot,inspect,enemy=false){
 if(slot.fighter)return fighter(slot.fighter,inspect,enemy);
 const card=node("div");card.className="arena-slot-locked group-fighter";
 card.dataset.unlockLevel=String(slot.unlockLevel);
 const label=node("span","Fighting Lv "+slot.unlockLevel);label.className="group-class-label";
 card.append(node("strong",String(slot.number)),label);
 card.setAttribute("aria-label","Slot "+slot.number+" — unlocks at Fighting level "+slot.unlockLevel);
 return card;
}
export function createArenaView(inspectFighter,inspectOpponent,renderer){
 let preview=null,shownKey="!",reveal=null,watchedResult=null;
 const playback=createArenaPlayback();
 const show=(p)=>{
  const key=p?.key??"";
  if(shownKey===key)return;shownKey=key;
  $("arenaPlayers").replaceChildren(...arenaRosterSlots(p,"players").map(slot=>rosterSlot(slot,p?.group?inspectFighter:null)));
  $("arenaEnemies").replaceChildren(...arenaRosterSlots(p,"enemies").map(slot=>rosterSlot(slot,p?.enemySnapshots?number=>inspectOpponent(arenaOpponentDetails(p,number)):null,true)));
  $("arenaEnvironmentIcon").replaceChildren(...(p?[icon(p.environment.id)]:[]));
  $("arenaEnvironment").textContent=p?.environment.name??"—";
  if(p?.board){renderer.open(p.board);renderer.set("bout",p.bout);}
  else renderer.close();
 };
 return {
  committed(before,out,entry=false){
   if(entry){reveal=null;watchedResult=null;playback.reset();return;}
   const old=before?.combatSession,r=committedBattleResult(before,out,preview);
   if(r)reveal=r.preview?{r,until:performance.now()+(old?.timelineVersion===5?1000:2000)}:null;
   if(r?.preview?.board&&r.preview.key===shownKey)watchedResult=r;
  },
  render(state){
   const s=state.combatSession,key=battlePreviewKey(s);
   if(key!==(preview?.key??""))preview=buildBattlePreview(s);
   const now=performance.now(),boutMs=s?teamBoutMs(s):0,prep=planningMs(s?.teamFocus);
   const livePlanning=prep>0&&s.elapsedMs%boutMs<prep;
   const liveIndex=liveArenaEventIndex(preview,s?.elapsedMs??0,boutMs,false,prep);
   const paced=playback.advance({preview,now,liveIndex,committed:reveal?.r.preview?.key});
   const legacyFinished=!paced&&!livePlanning&&reveal&&now<reveal.until?reveal.r:null;
   const p=paced?.preview??legacyFinished?.preview??preview;
   const last=(p?.board?.events.length??1)-1;
   const end=paced?.settled&&paced.index===last;
   const finished=end?{outcome:p.outcome,coins:watchedResult?.preview.key===p.key?watchedResult.coins:0}:legacyFinished;
   const planning=livePlanning&&p===preview&&(!paced||paced.index===0);
   show(p);
   if(paced)renderer.draw(paced.index);
   const action=paced?arenaActionCaption(p.board.events[paced.index],p.board.names):null;
   const duration=boutMs-prep-(p?.recovering?GROUP_RECOVERY_MS:0);
   const buffTime=paced?prep+Math.max(0,duration)*paced.index/Math.max(1,last):s?.elapsedMs??0;
   for(const [id,side] of [["arenaBuffs","player"],["arenaEnemyBuffs","enemy"]]){
    const buffs=$(id),line=planning?"None active":activePartyBuffLine(p,buffTime,boutMs,Boolean(finished),side,prep);
    if(buffs&&buffs.textContent!==line)buffs.textContent=line;
   }
   const percent=finished?100:paced?Math.min(99,Math.floor(100*paced.index/Math.max(1,last))):battlePercentage(s);
   const phase=finished?"resolved":planning?"planning":p?"calculating":"preparing";
   $("battleFighters").dataset.phase=phase;
   $("battleFighters").dataset.outcome=finished?.outcome??"";
   $("battleCalculation").value=percent;$("battlePercent").textContent=percent+"%";
   const status=finished?battleLabels[finished.outcome]:planning?"Forming up":p?.board?"In battle":p?"Calculating result…":"Preparing";
   if($("battleEvent").textContent!==status)$("battleEvent").textContent=status;
   const actionLabel=$("arenaLiveAction"),actionText=action?.text??"";
   if(actionLabel.textContent!==actionText)actionLabel.textContent=actionText;
   actionLabel.dataset.kind=action?.kind??"";
   const reward=$("arenaReward");reward.hidden=!finished?.coins;
   if(finished?.coins)reward.replaceChildren(token("coin","Coins earned "+finished.coins,"+"+finished.coins));
  },
  reset(){preview=null;shownKey="!";reveal=null;watchedResult=null;playback.reset();show(null);}
 };
}
