import {FARM_ZONES,FARM_DIFFICULTIES,FARM_TICK_MS,farmZoneProfile} from "./farm-zone.mjs";
import {farmPaused} from "./farm-mode.mjs";
import {RECRUIT_LEVELS} from "./battle-group.mjs";
import {GROUP_CLASSES,RACE_LABELS} from "./battle-group-classes.mjs";
import {rosterSlot} from "./arena-view.mjs";
import {renderBuffIcons} from "./arena-buff-icons.mjs";
import {partySupportReadout} from "./class-effects.mjs";
const $=id=>document.getElementById(id);
const node=(tag,text)=>{const a=document.createElement(tag);if(text!==undefined)a.textContent=text;return a;};
const vitals=s=>Object.fromEntries(s.actors.map(a=>[a.id,{hp:a.hp,maxHP:a.maxHP,x:a.x,y:a.y}]));
export function createFarmView(inspect,selectZone,renderer,selectDifficulty){
 let key="",round=-1,model=null,rosterKey="",monsterCards=[];
 for(const z of FARM_ZONES){const b=node("button",z.name+" · Lv "+z.level);b.type="button";b.dataset.farmZone=z.id;b.style.minHeight="44px";b.addEventListener("click",()=>selectZone(z.id));$("farmZoneChoices").append(b);}
 for(const d of FARM_DIFFICULTIES){const b=node("button",d.name);b.type="button";b.dataset.farmDifficulty=d.id;b.style.minHeight="44px";b.addEventListener("click",()=>selectDifficulty(d.id));$("farmDifficultyChoices").append(b);}
 function roster(session){
  const players=Object.values(session.players),newKey=JSON.stringify([session.zoneId,session.difficulty,session.actors.length,players.map(p=>[p.classId,p.classLevel,p.recruitLevel,p.novice])]);
  if(newKey!==rosterKey){rosterKey=newKey;
   const slots=Array.from({length:Math.max(RECRUIT_LEVELS.length,players.length)},(_,i)=>{const unlockLevel=RECRUIT_LEVELS[i],p=players[i];if(!p)return {number:i+1,unlockLevel};
    const c=GROUP_CLASSES[p.classId];return {fighter:{number:i+1,race:p.race,className:p.recruitLevel<10?RACE_LABELS[p.race]:p.novice?c.mainClass:c.name,role:p.role,classLevel:p.classLevel}};});
   $("arenaPlayers").replaceChildren(...slots.map(slot=>rosterSlot(slot,inspect)));
   monsterCards=session.actors.filter(a=>a.side==="enemy").map(a=>{const card=node("div");card.className="battle-fighter group-fighter";card.append(node("strong",a.name));const status=node("span");status.className="group-class-label";card.append(status);return {card,status};});
   $("arenaEnemies").replaceChildren(...monsterCards.map(c=>c.card));
  }
  for(const [i,a] of session.actors.filter(a=>a.side==="enemy").entries())monsterCards[i].status.textContent=a.hp? a.hp+" / "+a.maxHP+" HP":"Respawns in "+Math.ceil(a.respawnIn*FARM_TICK_MS/1000)+"s";
  for(const [i,a] of session.actors.filter(a=>a.side==="player").entries()){const card=$("arenaPlayers").children[i];if(card)card.title=a.hp+" / "+a.maxHP+" HP";}
 }
 return {
  render(s){const session=s.farmSession,difficulty=session.difficulty??"normal",n=Object.keys(session.players).length,z=farmZoneProfile(session.zoneId,n,difficulty,session.version,session.monstersPerCharacter??2);
   $("farmZoneName").textContent=z.name+" · "+FARM_DIFFICULTIES.find(d=>d.id===difficulty).name+" · Lv "+z.level;$("farmKills").textContent="Monsters defeated: "+session.kills.toLocaleString("en-GB");
   for(const b of $("farmDifficultyChoices").querySelectorAll("button"))b.setAttribute("aria-pressed",String(b.dataset.farmDifficulty===difficulty));
   for(const b of $("farmZoneChoices").querySelectorAll("button"))b.setAttribute("aria-pressed",String(b.dataset.farmZone===z.id));
   for(const b of $("farmZoneChoices").querySelectorAll("button")){const p=farmZoneProfile(b.dataset.farmZone,n,difficulty);b.textContent=p.name+" · Lv "+p.level+" · ~"+p.monsterSlots+" monsters · "+p.coins+" coins / "+p.xp+" XP each";}
   for(const b of $("farmDifficultyChoices").querySelectorAll("button")){const p=farmZoneProfile(z.id,n,b.dataset.farmDifficulty);b.textContent=FARM_DIFFICULTIES.find(d=>d.id===b.dataset.farmDifficulty).name+" · ~"+p.monsterSlots+" monsters · "+p.coins+" coins / "+p.xp+" XP each";}
   const lastKill=session.lastEvents.some(e=>e.type==="kill");
   $("farmAction").textContent=session.recovering?"Party recovering · "+Math.ceil(session.recovering*FARM_TICK_MS/1000)+"s":lastKill?"Monster defeated · +"+z.coins+" coins and "+z.xp+" XP per kill":"Hunting · monsters respawn here";
   for(const b of document.querySelectorAll("#farmZoneChoices button, #farmDifficultyChoices button"))b.disabled=farmPaused;
   if(farmPaused)$("farmAction").textContent="Farming paused · saved progress retained";
   $("arenaEnemyTeam").textContent="Monsters";roster(session);
   const actorKey=JSON.stringify([z.id,difficulty,session.actors.map(a=>[a.id,a.role,a.classId])]),snapshot=vitals(session);
   if(model===null||actorKey!==key||session.round<round||model.events.length>128){
    model={arenaMap:z.map,boardWidth:z.map.width,boardHeight:z.map.height,formation:session.actors.map(a=>({id:a.id,side:a.side,role:a.side==="enemy"?"monster":a.role})),names:Object.fromEntries(session.actors.map(a=>[a.id,a.name])),events:[{type:"farm",vitals:snapshot}]};
    key=actorKey;round=session.round;renderer.open(model);renderer.draw(0);
   }else if(round!==session.round){
    const first=model.events.length,actions=session.lastEvents.length?session.lastEvents:[{type:"farm"}];
    for(const action of actions)model.events.push({...action,vitals:snapshot});round=session.round;
    renderer.draw(model.events.length-1,first);
   }else renderer.draw(model.events.length-1);
   renderer.set("farmRound",round);
   const actors=session.actors.map(a=>({...a,...(a.partySupport?{partySupport:new Map(a.partySupport)}:{})}));
   renderBuffIcons($("arenaBuffs"),partySupportReadout(actors));$("arenaEnemyBuffs").hidden=true;
  },
  reset(){model=null;key="";round=-1;rosterKey="";renderer.close();}
 };
}
