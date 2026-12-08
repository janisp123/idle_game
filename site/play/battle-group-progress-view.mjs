import {GROUP_IDS,activeGroupIds,mainClassUnlocked,specializationUnlocked,MAIN_CLASS_LEVEL,SPECIALIZATION_LEVEL} from "./battle-group.mjs?v=individual-stats-001";
import {GROUP_CLASSES,RACE_LABELS} from "./battle-group-classes.mjs?v=group-001";
import {ARMOUR_SLOTS} from "./armour.mjs?v=bal-002";
import {ITEM_GRADES,equipmentUnlockLevel} from "./smith.mjs?v=gear-a3";
import {tacticRequiredXP} from "./manager-tactics.mjs?v=manager-tactics-001";
import {characterAttributeProgress,blankCharacterEffort,CHARACTER_ATTRIBUTE_IDS,CHARACTER_ATTRIBUTE_EFFECTS} from "./character-attributes.mjs";
export const ROLE_ICONS=Object.freeze({tank:"🛡",melee:"⚔",ranged:"🏹",mage:"✦",healer:"✚",support:"♫",summoner:"◇"});
const title=s=>s[0].toUpperCase()+s.slice(1);
export function groupProgressRows(group){
 return activeGroupIds(group).map((id,i)=>{
  const m=group[id],c=GROUP_CLASSES[m.selected],p=m.classes[m.selected],weapon=p.equipment[c.loadout],pieces=ARMOUR_SLOTS.map(s=>({name:s.id,item:p.equipment[s.id+":"+c.armour]??null})),nextGrade=ITEM_GRADES.findIndex((_,g)=>g>weapon.grade&&equipmentUnlockLevel(g)>p.mastery.level);
  const stage=!mainClassUnlocked(m)?"unclassed":specializationUnlocked(m)?"specialization":"main";
  return {stage,attributes:characterAttributeProgress(c.id,p.attributeEffortActive??blankCharacterEffort()),id,number:i+1,name:stage==="unclassed"?RACE_LABELS[c.race]:stage==="specialization"?c.name:c.mainClass,characterLevel:m.recruitment?.level??null,characterXP:m.recruitment?.xp??0,icon:ROLE_ICONS[c.role],race:RACE_LABELS[c.race],level:p.mastery.level,xp:p.mastery.xp,maxXP:tacticRequiredXP(p.mastery.level),stance:m.stance,weapon:c.weaponLabel,weaponItem:weapon,armour:c.armour,pieces,nextGrade:nextGrade<0?null:{name:ITEM_GRADES[nextGrade],level:equipmentUnlockLevel(nextGrade)}};
 });
}
const n=(tag,text)=>{const el=document.createElement(tag);if(text!==undefined)el.textContent=text;return el;};
const gear=i=>{
 const grade=i?ITEM_GRADES[i.grade]:null;
 const label=n("span",grade?grade+" "+title(i.quality):"Not owned");
 if(grade)label.dataset.gearGrade=grade;
 return label;
};
export function renderArenaOpponentProgress(host,r){
 const row=n("div");row.className="stat-section";row.dataset.arenaOpponent=String(r.number);
 const head=n("div");head.className="line";
 head.append(n("strong",r.number+" · "+r.name),n("span","Class Lv "+r.classLevel));
 const weapon=n("p");weapon.append(r.weapon.name+" · ",gear(r.weapon.item));
 const armour=n("p");armour.append("Armour");
 for(const p of r.armour)armour.append(" · "+title(p.slot)+": ",p.item?gear(p.item):n("span","Unequipped"));
 row.append(head,n("p","Enemy team · Fight "+r.bout),n("p",[r.race,title(r.role),r.characterLevel!==null?"Character Lv "+r.characterLevel:null].filter(Boolean).join(" · ")),weapon,armour);
 host.replaceChildren(row);
}
export function renderGroupProgress(host,group,selected=null){
 host.replaceChildren(...groupProgressRows(group).filter(r=>selected===null||r.id===selected).map(r=>{
  const d=n("div");d.className="stat-section";const head=n("div");head.className="line";
  const identity=n("div");identity.className="vigil-class-identity";identity.dataset.classStage=r.stage;
  const badge=n("span",{unclassed:"No class",main:"Main class",specialization:"Specialization"}[r.stage]);
  badge.className="vigil-class-badge";
  identity.append(n("strong",r.icon+" "+r.number+" · "+r.name),badge);
  head.append(identity,n("span","Lv "+r.level));const bar=n("progress");bar.max=r.maxXP||1;bar.value=r.maxXP?r.xp:1;bar.setAttribute("aria-label",r.name+" class experience");
  const weapon=n("p");weapon.append(r.weapon+" · ",gear(r.weaponItem));
  const armour=n("p");armour.append(title(r.armour));
  for(const piece of r.pieces)armour.append(" · "+piece.name+": ",gear(piece.item));
  d.append(head,bar,n("p",r.race+" · "+title(r.stance)+" · "+(r.maxXP?Math.floor(100*r.xp/r.maxXP)+"% XP":"Mastered")),weapon,armour);
  if(r.characterLevel!==null){const cap=tacticRequiredXP(r.characterLevel),bar=n("progress");bar.max=cap||1;bar.value=cap?r.characterXP:1;bar.setAttribute("aria-label","Character experience");d.append(n("p","Character level "+r.characterLevel+(r.characterLevel<MAIN_CLASS_LEVEL?" · Main class unlocks at "+MAIN_CLASS_LEVEL:r.characterLevel<SPECIALIZATION_LEVEL?" · Specialization unlocks at "+SPECIALIZATION_LEVEL:" · Specializations unlocked")),bar);}
  if(selected!==null){const stats=n("div");stats.className="individual-attributes";for(const id of CHARACTER_ATTRIBUTE_IDS){const cell=n("div");cell.dataset.characterAttribute=id;cell.title=CHARACTER_ATTRIBUTE_EFFECTS[id];cell.append(n("strong",id),n("span",String(r.attributes[id].value)));const progress=n("progress");progress.max=100;progress.value=r.attributes[id].progressPercent;progress.setAttribute("aria-label",id+" progress");cell.append(progress);stats.append(cell);}d.append(stats);}
  if(r.nextGrade)d.append(n("p","Next locked grade: "+r.nextGrade.name+" · class Lv "+r.nextGrade.level));
  return d;
 }));
}
