// Fixed at the opening of each Arena fight, after relay HP has been applied.
// Strength scales with mastery. The extra recovery beat is discrete.
import {kitStrength,SUPPORT_KIT_REVISION} from "./class-kits.mjs";
import {SPECIALIZATION_LEVEL} from "./fighter-unlocks.mjs";
export const SUPPORTS=Object.freeze({
 war_dancer:{id:"war_dance",mode:"tempo",amount:.14},
 wardchanter:{id:"sheltering_song",mode:"guard",amount:.22},
 runesage:{id:"blessing",mode:"buff",amount:.14,healing:.25},
 hexchief:{id:"withering_seal",mode:"buff",amount:.07,cut:.40},
 warcaller:{id:"life_chant",mode:"buff",amount:.10,drain:.20}
});
for(const role of Object.values(SUPPORTS))Object.freeze(role);
const buffs=Symbol("support party"),opening=Symbol("opening");
export function prepareSupport(actors){
 const teams={player:{},enemy:{}};
 for(const a of actors){
  if(a.classKitRevision!==SUPPORT_KIT_REVISION||a.hp<=0||a.novice||!Object.hasOwn(SUPPORTS,a.classId))continue;
  // Pre-recruitment fighters already hold a specialization. Novices keep
  // their main-class skills. An explicit invalid level grants no opening.
  if(a.recruitLevel!==undefined&&(!Number.isInteger(a.recruitLevel)||a.recruitLevel<SPECIALIZATION_LEVEL)){
   a[opening]=false;
   continue;
  }
  const team=teams[a.side],old=team[a.classId],power=kitStrength(a);
  a[opening]=false;
  if(old&&old.power>=power)continue;
  team[a.classId]={power,caster:a};
 }
 for(const side of ["player","enemy"]){
  const party=teams[side],other=teams[side==="player"?"enemy":"player"];
  for(const [id,{power,caster}] of Object.entries(party)){
   const role=SUPPORTS[id];
   caster[opening]={id:role.id,mode:role.mode,amount:role.amount*power};
  }
  const effects={
   healing:1+SUPPORTS.runesage.healing*(party.runesage?.power??0),
   received:1-SUPPORTS.hexchief.cut*(other.hexchief?.power??0),
   cut:SUPPORTS.hexchief.cut*(party.hexchief?.power??0),
   drain:SUPPORTS.warcaller.drain*(party.warcaller?.power??0)
  };
  for(const a of actors)if(a.side===side&&a.hp>0)a[buffs]=effects;
 }
}
export function supportReadout(a){
 const team=a[buffs];
 if(!team)return {};
 const pct=value=>Math.round(value*100);
 return {mending:pct(team.healing-1),drain:pct(team.drain),cut:pct(team.cut)};
}
export const teamAura=a=>a[opening];
export const healingAura=a=>a[buffs]?a[buffs].healing*(a.hp*2<=a.maxHP?a[buffs].received:1):1;
// Clean direct strikes only. Use actual HP removed, with no change to heal locks.
export function drainHeal(a,damage,factor){
 const drain=a[buffs]?.drain;
 if(!drain||damage<=0||a.hp<=0||a.hp>=a.maxHP)return 0;
 const gain=Math.min(a.maxHP-a.hp,Math.floor(a.maxHP*.03),Math.floor(damage*drain*factor));
 a.hp+=gain;
 return gain;
}
