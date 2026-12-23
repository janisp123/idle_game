import {NEW_ARENA_CLASS_KIT,hasSpecializations,MAIN_CLASS_SKILLS} from "./class-kits.mjs";
import {specialtySkills} from "./specialty-skills.mjs";
// Main-class browsing remains a draft once the specialization picker opens.
import {GROUP_IDS,MAIN_CLASS_LEVEL,SPECIALIZATION_LEVEL,mainClassUnlocked,specializationUnlocked,basicClass,raceSelection,pathLevel,pathChoicesUnlocked} from "./battle-group.mjs?v=individual-stats-001";
import {GROUP_CLASSES,GROUP_RACES,RACE_LABELS,groupMainClasses,groupSpecializations} from "./battle-group-classes.mjs?v=group-001";
import {ROLE_ICONS,renderGroupProgress} from "./battle-group-progress-view.mjs?v=individual-stats-001";
import {NEW_TEAM_INSTINCTS} from "./arena-tactics.mjs";
import {classTacticalInfo,groupMendDescription} from "./class-tactical-info.mjs?v=class-info-002";
import {CHARACTER_CLASS_PROFILES,CHARACTER_ATTRIBUTE_IDS} from "./character-attributes.mjs";
import {raceEmblem} from "./race-emblems.mjs";
const $=id=>document.getElementById(id),node=(tag,text)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;return e;};
const showSkills=hasSpecializations(NEW_ARENA_CLASS_KIT);
function classInfoButton(){
 const button=node("button");button.type="button";button.className="class-info-button";
 const mark=node("span","i");mark.className="class-info-mark";mark.setAttribute("aria-hidden","true");
 button.append(mark);return button;
}
function choices(host,entries,value,onChoice,decorate){
 const key=JSON.stringify(entries);
 if(host.dataset.options!==key){
  const focused=document.activeElement?.dataset?.choice;
  const restore=host.contains(document.activeElement);
  host.replaceChildren(...entries.map(([id,label])=>{
   const b=node("button",label);b.type="button";b.dataset.choice=id;
   if(decorate)b.prepend(decorate(id));
   return b;
  }));
  host.dataset.options=key;
  if(restore){[...host.children].find(b=>b.dataset.choice===focused)?.focus();}
 }
 for(const b of host.children){b.setAttribute("aria-pressed",String(b.dataset.choice===value));b.onclick=()=>onChoice(b.dataset.choice);}
}
function renderSkillPath(id,c,level){
 const dialog=$("classInfoDialog");
 let path=$("classSkillPath");
 if(!path){
  path=node("section");path.id="classSkillPath";path.setAttribute("aria-labelledby","classSkillTitle");
  $("classInfoAttributes").before(path);
  dialog.prepend($("classInfoClose"));dialog.classList.add("has-skill-path");
 }
 path.dataset.specialization=id;
 path.dataset.level=String(level);
 const heading=node("h3","New Arena fights");heading.id="classSkillTitle";
 heading.append(node("small",level===undefined?"Character levels":"Character Lv "+level));
 const list=node("ol"),base={level:SPECIALIZATION_LEVEL,name:c.opening?.name??"Specialization",description:c.opening?.effect??[c.passive.name,...c.abilities.map(a=>a.name)].join(" · ")};
 let next=true;
 for(const skill of [base,...specialtySkills(id)]){
  const row=node("li"),title=node("div"),available=(level??SPECIALIZATION_LEVEL)>=skill.level;
  const state=available?"Unlocked":next&&level!==undefined?"Next unlock":"Locked";
  if(!available)next=false;
  row.dataset.state=state;
  title.append(node("strong",skill.name),node("small",state));
  row.append(node("b","Lv "+skill.level),title,node("p",skill.description));
  list.append(row);
 }
 const scale=node("small","Passive bonuses start at half strength at mastery 1 and reach the values shown at mastery 50.");
 scale.className="quiet";
 path.replaceChildren(heading,list,scale);
}
const guide=id=>classTacticalInfo(id,8,Boolean(NEW_TEAM_INSTINCTS),NEW_ARENA_CLASS_KIT);
function openClassInfo(id,level){
 const c=guide(id),dialog=$("classInfoDialog");
 if(showSkills)renderSkillPath(id,c,level(id));
 $("classInfoHeading").textContent=c.name;
 $("classInfoEquipment").textContent=c.race+" · "+c.role+" · "+c.weapon+" · "+c.armour+" armour";
 $("classInfoAction").textContent=c.instinct??"Abilities activate automatically when conditions and cooldowns permit.";
 const profile=CHARACTER_CLASS_PROFILES[id];
 $("classInfoAttributes").textContent="Starting attributes: "+CHARACTER_ATTRIBUTE_IDS.map(k=>k+" "+profile.base[k]).join(" · ");
 $("classInfoGrowth").textContent="Training distribution: "+CHARACTER_ATTRIBUTE_IDS.map(k=>k+" "+profile.growth[k]+"%").join(" · ");
 $("classInfoPassiveName").textContent=c.passive.name;
 $("classInfoPassiveEffect").textContent=c.passive.effect;
 for(const [i,a] of c.abilities.entries()){const prefix=i===0?"classInfoPrimary":"classInfoSecondary";$(prefix+"Name").textContent=a.name;$(prefix+"Effect").textContent=a.effect;$(prefix+"Cooldown").textContent=a.opening?"Battle opening":a.cooldown+" combat rounds";}
 $("classInfoStrong").textContent=c.strong;$("classInfoBest").textContent=c.best;
 $("classInfoWeak").textContent=c.weak;$("classInfoWorst").textContent=c.worst;
 if(!dialog.open)dialog.showModal();
 if(showSkills)dialog.scrollTop=0;
}
function specializationChoices(host,entries,value,onChoice,level){
 const key=JSON.stringify(entries);
 if(host.dataset.options!==key){
  const focused=document.activeElement?.dataset?.choice??document.activeElement?.dataset?.classInfo;
  const isInfo=Boolean(document.activeElement?.dataset?.classInfo),restore=host.contains(document.activeElement);
  host.replaceChildren(...entries.map(([id,label])=>{
   const wrap=node("div");wrap.className="specialization-option";
   const select=node("button",label);select.type="button";select.dataset.choice=id;
   const info=classInfoButton();info.dataset.classInfo=id;
   info.setAttribute("aria-label","Information about "+GROUP_CLASSES[id].name);info.onclick=()=>openClassInfo(id,level);
   wrap.append(select,info);return wrap;
  }));
  host.dataset.options=key;
  if(restore)[...host.querySelectorAll(isInfo?"[data-class-info]":"[data-choice]")].find(b=>(isInfo?b.dataset.classInfo:b.dataset.choice)===focused)?.focus();
 }
 for(const b of host.querySelectorAll("[data-choice]")){b.setAttribute("aria-pressed",String(b.dataset.choice===value));b.onclick=()=>onChoice(b.dataset.choice);}
}
// Basic-stage guidance describes the actual shared skill, not the future specialist kit.
const MAIN_GUIDES=Object.freeze({
 Warrior:["Frontline melee damage. Heavy weapon attacks reward reaching the target.","Strong direct weapon pressure at contact.","Distant enemies and intact defensive frontlines."],
 Knight:["Defensive frontline. Guard provides personal protection when injured.","Surviving incoming attacks and holding close positions.","Limited offensive pressure and mobile ranged enemies."],
 Rogue:["Light-armour weapon fighter. Feint briefly opens enemy guard.","Exploiting vulnerable targets at contact.","Heavy protection and crossing open terrain before reaching a target."],
 Wizard:["Magical damage dealer. Arcane Bolt strengthens a single-target attack.","Magic damage against armoured targets.","Close melee pressure and exposed ranged fire."],
 Cleric:["Healing support. Mend restores one wounded living ally, including yourself.","Sustaining a group through damage.","Focused burst and pressure that prevents healing."],
 Scout:["Mobile light-armour fighter. Quick Strike has short recovery.","Frequent attacks and pressure on exposed targets.","Heavy armour and control."],
 Oracle:["Healing support. Restore heals a wounded living ally, including yourself.","Sustaining allies in prolonged fights.","Focused burst and isolation."],
 Assassin:["Light-armour attacker. Ambush opens the enemy guard on a stronger strike.","Pressure on exposed targets once in reach.","Heavy armour, shields and long approaches."],
 Raider:["Heavy melee attacker. Heavy Blow trades recovery time for impact.","Strong strikes in close combat.","Distant enemies and slow recovery."],
 Monk:["Close-range fighter. Rapid Fist delivers quick attacks.","Repeated pressure at contact.","Ranged opponents and heavy protection."],
 Shaman:["Party support. War Blessing protects threatened allies or boosts party damage.","Supporting allied damage or survival within range.","Isolation and concentrated attacks."],
 Scavenger:["Hammer fighter. Crushing Blow briefly opens an enemy guard.","Close-range pressure against defensive targets.","Distant mobile enemies."],
 Artisan:["Durable hammer fighter. Reinforce provides personal protection when injured.","Close-range survival and sustained pressure.","Mobile enemies outside weapon reach."]
});
function openMainInfo(race,id,level){
 const a=MAIN_CLASS_SKILLS[id],g=MAIN_GUIDES[id],dialog=$("mainInfoDialog"),paths=groupSpecializations(race,id);
 $("mainInfoUnlockLevel").textContent=MAIN_CLASS_LEVEL;
 $("mainInfoHeading").textContent=RACE_LABELS[race]+" "+id;
 $("mainInfoRole").textContent=NEW_TEAM_INSTINCTS?({
  Cleric:g[0]+" Healers seek cover behind allies. Group Mend: "+groupMendDescription,
  Oracle:g[0]+" Healers seek cover behind allies. Group Mend: "+groupMendDescription,
  Knight:"Taunts enemy damage dealers and protects the healer.",
  Wizard:"Keeps distance and attacks with ranged magic.",
  Shaman:"Casts a party-wide War Blessing at the start, then attacks."
 })[id]??g[0]:g[0];$("mainInfoStrong").textContent=g[1];$("mainInfoWeak").textContent=g[2];
 $("mainInfoSkill").textContent=a.name;
 $("mainInfoSkillEffect").textContent=NEW_TEAM_INSTINCTS&&a.type==="support_buff"?"Boosts the entire party at battle start. Buffs stack and last the whole fight, even if the caster falls.":a.description;
 $("mainInfoCooldown").textContent=NEW_TEAM_INSTINCTS&&a.type==="support_buff"?"Battle opening":a.cooldown+" combat rounds";
 $("mainInfoPaths").replaceChildren(...paths.map(c=>{
  const row=node("div");row.className="specialization-option main-path";
  const detail=node("div"),name=node("strong",c.name+" · "+c.role),summary=node("p",guide(c.id).summary);
  detail.append(name,summary);
  const info=classInfoButton();info.dataset.pathInfo=c.id;info.setAttribute("aria-label","Information about "+c.name);info.onclick=()=>openClassInfo(c.id,level);
  row.append(detail,info);return row;
 }));
 if(!dialog.open)dialog.showModal();
}
function mainChoices(host,race,entries,value,onChoice,level){
 const key=JSON.stringify([race,entries]);
 if(host.dataset.options!==key){
  const active=document.activeElement,restore=host.contains(active),isInfo=!!active?.dataset?.mainInfo,focused=active?.dataset?.mainInfo??active?.dataset?.choice;
  host.replaceChildren(...entries.map(([id,label])=>{
   const wrap=node("div");wrap.className="specialization-option";
   const select=node("button",label);select.type="button";select.dataset.choice=id;
   const info=classInfoButton();info.dataset.mainInfo=id;
   info.setAttribute("aria-label","Information about "+RACE_LABELS[race]+" "+id);info.onclick=()=>openMainInfo(race,id,level);
   wrap.append(select,info);return wrap;
  }));
  host.dataset.options=key;
  if(restore)[...host.querySelectorAll(isInfo?"[data-main-info]":"[data-choice]")].find(b=>(isInfo?b.dataset.mainInfo:b.dataset.choice)===focused)?.focus();
 }
 for(const b of host.querySelectorAll("[data-choice]")){b.setAttribute("aria-pressed",String(b.dataset.choice===value));b.onclick=()=>onChoice(b.dataset.choice);}
}
export function createGroupEditor(onClass){
 $("mainInfoClose").addEventListener("click",()=>$("mainInfoDialog").close());
 $("classInfoClose").addEventListener("click",()=>$("classInfoDialog").close());
 let current=null,selected=GROUP_IDS[0],draft=null,lastProgress="";
 // Choice buttons can survive both a level-up and a fighter change.
 const level=id=>pathLevel(current[selected],id);
 const race=$("raceChoice"),main=$("mainClassChoice"),special=$("specialClassChoice");
 if(showSkills)special.classList.add("skill-options");
 function render(group){
  if(!group)return;current=group;
  if(!$("arenaFighterDialog").open||$("characterClassOptions").hidden){lastProgress="";return;}
  const m=group[selected],c=GROUP_CLASSES[m.selected],r=draft?.race??c.race,k=draft?.main??c.mainClass,novice=!specializationUnlocked(m),raceOnly=!mainClassUnlocked(m);
  const mainLocked=!pathChoicesUnlocked(m,MAIN_CLASS_LEVEL),specialLocked=!pathChoicesUnlocked(m,SPECIALIZATION_LEVEL);
  const label=(title,lv)=>lv===undefined?title:title+" · Lv "+lv;
  choices(race,GROUP_RACES.map(id=>[id,label(RACE_LABELS[id],level(raceSelection(m,id).id))]),r,id=>{
   if(id!==r){if(m.recruitment){const next=raceSelection(m,id);draft=null;onClass(selected,next);return;}draft={race:id,main:groupMainClasses(id)[0]};render(current);}
  },id=>raceEmblem(id,{decorative:true}));
  // A tap on the default option is a real choice at a promotion, too.
  function commit(next,stage){
   draft=null;
   if(next.id!==m.selected||m.recruitment&&(m.pathTraining?.[next.id]?.stage??0)<stage)onClass(selected,next);
   else render(current);
  }
  const mainEntries=groupMainClasses(r).map(id=>{
   const lv=!m.recruitment?undefined:c.mainClass===id?level(c.id):Math.max(...groupSpecializations(r,id).map(x=>level(x.id)));
   return [id,mainLocked?"🔒 "+id+" · Unlock Lv "+MAIN_CLASS_LEVEL:label(id,lv)+(specialLocked?" · "+MAIN_CLASS_SKILLS[id].name:"")];
  });
  mainChoices(main,r,mainEntries,mainLocked?null:k,id=>{
   if(mainLocked)return;
   if(specialLocked)return commit(basicClass(r,id),MAIN_CLASS_LEVEL);
   draft={race:r,main:id};render(current);
  },level);
  main.dataset.locked=String(mainLocked);
  for(const b of main.querySelectorAll("[data-choice]")){b.disabled=mainLocked;b.dataset.locked=String(mainLocked);const ability=MAIN_CLASS_SKILLS[b.dataset.choice];b.title=ability.name+" — "+ability.description+" Cooldown: "+ability.cooldown+" rounds."; }
  const options=mainLocked?groupMainClasses(r).flatMap(id=>groupSpecializations(r,id)):groupSpecializations(r,k);
  const entries=options.map(x=>[x.id,specialLocked?"🔒 "+x.name+" · Unlock Lv "+SPECIALIZATION_LEVEL:
   label(ROLE_ICONS[x.role]+" "+x.name,level(x.id))+(showSkills||m.recruitment?" · Mastery ":" · Lv ")+(m.classes[x.id]?.mastery.level??1)]);
  specializationChoices(special,entries,!specialLocked&&c.race===r&&c.mainClass===k?c.id:null,id=>{
   if(!specialLocked)commit(GROUP_CLASSES[id],SPECIALIZATION_LEVEL);
  },level);
  special.dataset.locked=String(specialLocked);
  for(const b of special.querySelectorAll("[data-choice]")){b.disabled=specialLocked;b.dataset.locked=String(specialLocked);b.title=specialLocked?"Unlocks at character level "+SPECIALIZATION_LEVEL:"";}
  const lv=level(c.id),training=specialLocked?c.mainClass:c.name;
  let message=raceOnly?"Character level "+lv+" · "+(mainLocked?"Choose a race.":"Training "+training+".")+" Main class unlocks at "+MAIN_CLASS_LEVEL+". Specialization unlocks at "+SPECIALIZATION_LEVEL+".":
   novice?"Character level "+lv+" · Training "+training+". Specialization unlocks at "+SPECIALIZATION_LEVEL+". Active class skill: "+MAIN_CLASS_SKILLS[c.mainClass].name+" — "+MAIN_CLASS_SKILLS[c.mainClass].description:
   "Active: "+c.name;
  if(draft&&(c.race!==r||c.mainClass!==k))message="Choose a specialization to change class. "+message;
  if(showSkills){
   const path=$("classSkillPath");
   if(path&&$("classInfoDialog").open){
    const id=path.dataset.specialization,preview=level(id);
    if(path.dataset.level!==String(preview))renderSkillPath(id,guide(id),preview);
   }
   if(!novice&&lv!==undefined){
    const next=specialtySkills(c.id).find(skill=>skill.level>lv);
    message+=" · Character Lv "+lv+"\n"+(next?"Next Arena skill at Lv "+next.level+" · "+next.name:"All Arena skills unlocked");
   }
  }
  if(m.recruitment)message+="\nPromotions keep your level. New paths start at Lv 1. Returning restores your progress. This fighter shares matching gear across paths.";
  if($("classChoiceStatus").textContent!==message)$("classChoiceStatus").textContent=message;
  const dialog=$("arenaFighterDialog"),own=dialog.open&&!$("characterClassOptions").hidden;
  if(own){
   const key=JSON.stringify([selected,m]);
   if(key!==lastProgress){renderGroupProgress($("arenaFighterProgress"),group,selected);lastProgress=key;}
  }else lastProgress="";
 }
 return {
  render,
  select(id){
   if(!current?.[id]||current[id].recruitment?.active===false)return;
   if(id!==selected){selected=id;draft=null;}
   lastProgress="";render(current);
  },
  reset(){selected=GROUP_IDS[0];draft=null;lastProgress="";}
 };
}
