// One symbol per effect, shared by both Arena teams and the accessible key.
// Strength and stacking stay in the combat data and the class guides.
export const BUFF_ICONS=[
 {id:"attack",name:"Attack",description:"Strikes deal more damage.",
  path:"M4 20 9 15M3 19 5 21M5 11 13 19M8 14 16 4 21 3 20 8 10 16M12 12 18 6"},
 {id:"ward",name:"Ward",description:"Enemy strikes deal less damage.",
  path:"M12 2 21 5V10Q21 17 12 22 3 17 3 10V5ZM12 6 16 11 12 16 8 11ZM12 16V21"},
 {id:"tempo",name:"Attack tempo",description:"Slow attacks need less recovery time.",
  path:"M3 5 9 12 3 19 10 16 14 12 10 8ZM13 5 21 12 13 19M2 12H5"},
 {id:"spellTempo",name:"Spell tempo",description:"Slow spells need less recovery time.",
  path:"M13 2A10 10 0 1 0 22 15C13 20 6 9 13 2ZM18 3 19.5 7 23 8.5 19.5 10 18 14 16.5 10 13 8.5 16.5 7Z"},
 {id:"mending",name:"Mending",description:"Allies receive more healing.",
  path:"M12 21 3 12C-2 5 7 0 12 6 17 0 26 5 21 12ZM9 11H15M12 8V14"},
 {id:"drain",name:"Life drain",description:"Clean hits heal the attacker.",
  path:"M12 2C10 7 5 10 5 15A7 7 0 0 0 19 15C19 10 14 7 12 2ZM12 18V10M9 13 12 10 15 13"},
 {id:"cut",name:"Healing curse",description:"Enemies low on health get less healing.",
  path:"M3 21 21 3M3 15V9H9V3H15V5M21 9V15H15V21H9V19"}
];

export const visibleBuffs=readout=>BUFF_ICONS.filter(buff=>readout?.[buff.id]>0);

function emblem(buff,decorative=false){
 const ns="http://www.w3.org/2000/svg";
 const svg=document.createElementNS(ns,"svg"),path=document.createElementNS(ns,"path");
 svg.setAttribute("viewBox","0 0 24 24");
 svg.setAttribute("class","party-buff-icon");
 svg.dataset.buff=buff.id;
 if(decorative)svg.setAttribute("aria-hidden","true");
 else{
  svg.setAttribute("role","img");
  svg.setAttribute("aria-label",buff.name);
  const title=document.createElementNS(ns,"title");
  title.textContent=buff.name;
  svg.append(title);
 }
 path.setAttribute("d",buff.path);
 svg.append(path);
 return svg;
}

export function renderBuffIcons(row,readout){
 const effects=visibleBuffs(readout),key=effects.map(effect=>effect.id).join(" ");
 if(row.dataset.effects===key)return;
 row.dataset.effects=key;
 if(effects.length)row.replaceChildren(...effects.map(effect=>emblem(effect)));
 else row.textContent="No buffs";
}

export function connectBuffLegend(){
 const button=document.getElementById("arenaBuffInfo"),dialog=document.getElementById("arenaBuffDialog");
 const list=document.getElementById("arenaBuffList");
 button.addEventListener("click",()=>{
  if(!list.childElementCount)for(const effect of BUFF_ICONS){
   const item=document.createElement("li"),copy=document.createElement("span"),name=document.createElement("strong");
   name.textContent=effect.name;
   copy.append(name,effect.description);
   item.append(emblem(effect,true),copy);
   list.append(item);
  }
  dialog.showModal();
  list.scrollTop=0;
 });
 dialog.addEventListener("close",()=>button.focus({preventScroll:true}));
}
