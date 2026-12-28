// Specializations keep their level-30 kit. No new save fields, actions or timers.
import {GROUP_CLASS_IDS} from "./battle-group-classes.mjs?v=group-001";
import {hasSpecializations,kitStrength} from "./class-kits.mjs";
import {farmMonsterActor} from "./class-effects.mjs";

const perk=(name,effect,percent,text)=>({name,effect,value:percent/100,description:text.replace("#",percent+"%")});
const ally=(name,effect,value,text)=>perk(name,effect,value,text+" Same skill does not stack.");
const summon=(name,value)=>perk(name,"companion",value,"Summon a "+name.toLowerCase()+". It joins every third landed strike for +# impact without occupying a tile.");
const paths={
 blademaster:[
  perk("Crosscut","third",21,"Every third landed strike gains # impact."),
  perk("Split Steel","shieldHit",13,"Gain # impact against an intact shield.")],
 linebreaker:[
  perk("Pike Wall","reach",11,"Gain # impact at one space of spear reach."),
  perk("Scatter Point","splash",35,"Sweeps deal # more splash damage.")],
 oathkeeper:[
  perk("Tower Guard","block",6,"Add # block chance before proficiency while your guard is closed."),
  ally("Last Refuge","rescue",8,"Allies below one third HP take # less strike damage.")],
 grimwarden:[
  summon("Dusk Hound",24),
  perk("Shared Hide","lowGuard",14,"Your hound reduces strike damage by # at or below half HP.")],
 trickblade:[
  perk("Slip Inside","openHit",19,"Gain # impact against open guards."),
  perk("False Step","evasion",5,"Gain # dodge chance against close strikes.")],
 longshot:[
  perk("Still Aim","stillAim",7,"Gain # aim after two actions without moving."),
  perk("Horizon","far",13,"Gain # impact on distant shots.")],
 flameweaver:[
  perk("Flare Fan","splash",30,"Your fire deals # more splash damage."),
  perk("Flashpoint","opening",13,"Gain # impact against targets above 75% HP.")],
 gravebinder:[
  perk("Sorrow","hexHit",18,"Gain # impact against targets under Gloom or Paralysis."),
  perk("Pale Shell","casterGuard",13,"Reduce incoming magic strikes by #.")],
 beastcaller:[
  summon("Briar Cat",33),
  ally("Pack Hunt","beast",4,"Allies gain # physical impact against wounded targets below half HP.")],
 lifekeeper:[
  perk("Urgent Care","triage",18,"Mends restore # more HP to targets below one third HP."),
  perk("Full Circle","groupHeal",15,"Group mends restore # more HP.")],
 runesage:[
  ally("Clear Sight","insight",3,"Allies gain # aim with physical attacks."),
  ally("Spirit Ink","arcane",5,"Allies gain # magic impact.")],
 grovewarden:[
  perk("Root Armour","casterGuard",12,"Reduce damage from magic strikes by #."),
  perk("Thorn Edge","thorns",18,"At or below half HP, gain # strike impact.")],
 wardchanter:[
  ally("Song of Granite","stone",4,"Allies take # less damage from physical strikes."),
  ally("Song of Mist","mist",7,"Allies take # less damage from magic strikes.")],
 swiftblade:[
  perk("Breeze Step","mobileAim",10,"Gain # aim on your first action after moving."),
  perk("Catch the Wind","slowed",19,"Gain # impact against slowed or rooted enemies.")],
 windbow:[
  perk("Running Shot","mobile",13,"Gain # impact on your first action after moving."),
  perk("Veer","arrowDodge",8,"Gain # dodge chance against arrows.")],
 frostweaver:[
  perk("Deep Chill","slowed",15,"Gain # impact against slowed or rooted enemies."),
  perk("Ice Veil","closeGuard",13,"Take # less damage from close strikes.")],
 spiritcaller:[
  summon("Dawn Wisp",21),
  ally("Guiding Light","recovery",6,"Allies receive # more healing from mends.")],
 wellspring:[
  perk("Clear Water","cleanse",20,"Mends restore # more HP to allies with a harmful effect."),
  perk("Still Pool","shieldHeal",16,"Mends restore # more HP to tanks.")],
 dreadguard:[
  perk("Dark Mirror","weakened",17,"Gain # impact against weakened or paralyzed targets."),
  perk("Night Aegis","arrowGuard",18,"With an intact shield, reduce incoming arrow damage by #.")],
 war_dancer:[
  ally("Dance of Edges","edges",4,"Allies gain # physical strike impact."),
  ally("Dance of Embers","embers",12,"Allied critical hits add # of base impact.")],
 nightblade:[
  perk("Scar Seeker","bleeding",12,"Gain # impact against bleeding targets."),
  perk("Final Cut","finish",23,"Gain # impact against enemies below one third HP.")],
 blackbow:[
  perk("Barbed Flight","critical",25,"Critical hits add # of base impact."),
  perk("Last String","lowHit",18,"At or below half HP, gain # shot impact.")],
 galescourge:[
  perk("Stormfront","opening",14,"Gain # impact against targets above 75% HP."),
  perk("Quiet Thunder","silenced",25,"Gain # impact against silenced targets.")],
 shadebinder:[
  summon("Night Moth",24),
  perk("Hollow Mark","antiheal",22,"Gain # impact against enemies under reduced healing.")],
 bloodsage:[
  perk("Blood Kin","meleeHeal",14,"Mends restore # more HP to melee allies."),
  perk("Deep Pact","pact",25,"Blood Pact restores # more HP per hit, up to its usual cap.")],
 ragebreaker:[
  perk("Stand Fast","desperateGuard",14,"At or below 30% HP, take # less damage from strikes."),
  perk("Red Fury","rage",30,"At or below 30% HP, gain # axe impact on top of Fury.")],
 ironfist:[
  perk("Flowing Fists","third",24,"Every third landed strike gains # impact."),
  perk("Totem Heart","totem",13,"While a totem is active, take # less strike damage.")],
 hexchief:[
  ally("Broken Oath","curse",7,"Allies gain # impact against silenced enemies."),
  perk("Crush Hope","weakened",19,"Gain # impact against weakened or paralyzed targets.")],
 warcaller:[
  ally("March Together","march",4,"Allies gain # impact on close physical strikes."),
  ally("Rally","rally",8,"At or below half HP, allies gain # strike impact.")],
 scrapbreaker:[
  perk("Bent Plate","plate",14,"Gain # impact against intact plate body armour."),
  perk("Wedge","openHit",18,"Gain # impact against open guards.")],
 forgecaller:[
  summon("Copper Golem",27),
  perk("Blast Shards","splash",40,"Your golem adds # splash damage to Siege Pulse.")]
};
const specs=Object.freeze(Object.fromEntries(Object.entries(paths).map(([id,row])=>[id,
 Object.freeze(row.map((s,i)=>Object.freeze({...s,level:i===0?40:50}))) ])));
if(GROUP_CLASS_IDS.some(id=>specs[id]?.length!==2))throw Error("Missing specialization path");
export const specialtySkills=id=>specs[id];
export function companionName(snapshot,revision){
 if(!hasSpecializations(revision)||snapshot?.novice||!(snapshot?.recruitLevel>=40))return null;
 const first=specs[snapshot.classId]?.[0];
 return first?.effect==="companion"?first.name:null;
}

// Resolution-only state. Snapshots and saves cannot supply this symbol.
// Repeated party skills use the best living source at the opening, once.
const powers=Symbol("specialties");
// The persistent monster farm saves this cadence across action boundaries.
export const specialtyHitCursor=a=>(a[powers]?.hits??0)%3;
export function restoreSpecialtyHitCursor(a,cursor){if(a[powers])a[powers].hits=cursor;}
const auras=new Set(["edges","embers","stone","mist","rescue","beast","insight","arcane","recovery","curse","march","rally"]);
export function prepareSpecialties(actors){
 const party={player:{},enemy:{}};
 for(const a of actors){
  // Both sides of a strike need context. Monsters contribute no perks or auras.
  if(farmMonsterActor(a)){a[powers]={team:{},hits:0};continue;}
  if(!hasSpecializations(a.classKitRevision))continue;
  const team=party[a.side],self=a[powers]={team,hits:0};
  if(a.novice||a.hp<=0||!Number.isInteger(a.recruitLevel)||a.recruitLevel<40)continue;
  const strength=kitStrength(a);
  for(const skill of specs[a.classId]){
   if(a.recruitLevel<skill.level)break;
   const key=skill.effect,target=auras.has(key)?team:self;
   target[key]=Math.max(target[key]??0,skill.value*strength);
   if(key==="companion")self.pet=skill.name;
  }
 }
}
const low=a=>a.hp*2<=a.maxHP;
const danger=a=>a.hp*10<=3*a.maxHP;
const injured=a=>3*a.hp<a.maxHP;
export function specialtyStrike(m,a,b,weapon,distance){
 const s=a[powers],t=b[powers];
 if(!s||!t)return;
 const magic=weapon.type==="magic",close=distance===0,arrow=weapon.move==="shot";
 const affliction=b.controlEffects,party=s.team,protect=t.team;
 // Reuse the strike's aim, defences and critical roll. No extra random draw.
 if(!magic){
  m.aim+=party.insight??0;
  if(party.edges)m.impact*=1+party.edges;
  if(close&&party.march)m.impact*=1+party.march;
  if(party.beast&&b.hp*2<b.maxHP)m.impact*=1+party.beast;
  if(protect.stone)m.impact*=1-protect.stone;
 }else{
  if(party.arcane)m.impact*=1+party.arcane;
  if(protect.mist)m.impact*=1-protect.mist;
  if(t.casterGuard)m.impact*=1-t.casterGuard;
 }
 m.crit+=(party.embers??0)+(s.critical??0);
 if(party.curse&&affliction?.silence)m.impact*=1+party.curse;
 if(party.rally&&low(a))m.impact*=1+party.rally;
 if(protect.rescue&&injured(b))m.impact*=1-protect.rescue;
 if(t.block&&!b.guardOpen)m.block+=t.block;
 if(t.lowGuard&&low(b))m.impact*=1-t.lowGuard;
 if(t.desperateGuard&&danger(b))m.impact*=1-t.desperateGuard;
 if(t.totem&&b.kitTotemUntil>0)m.impact*=1-t.totem;
 if(close){
  if(t.closeGuard)m.impact*=1-t.closeGuard;
  m.dodge+=t.evasion??0;
 }
 if(arrow){
  m.dodge+=t.arrowDodge??0;
  if(t.arrowGuard&&b.shield.hp>0)m.impact*=1-t.arrowGuard;
  if(s.far&&distance>=2)m.impact*=1+s.far;
  if(s.lowHit&&low(a))m.impact*=1+s.lowHit;
 }
 if(s.reach&&distance===1&&weapon.move==="thrust")m.impact*=1+s.reach;
 if(s.thorns&&low(a))m.impact*=1+s.thorns;
 if(s.rage&&danger(a)&&weapon.move==="axe")m.impact*=1+s.rage;
 if(s.stillAim&&a.kitStationary>=2)m.aim+=s.stillAim;
 if(a.kitStationary===1&&a.kitRound>1){
  m.aim+=s.mobileAim??0;
  if(s.mobile)m.impact*=1+s.mobile;
 }
 if(s.shieldHit&&b.shield.hp>0)m.impact*=1+s.shieldHit;
 if(s.plate&&b.trainingKit?.armour?.torso==="plate"&&b.armour.some(p=>p.hp>0&&(p.id==="torso"||p.itemId?.startsWith("torso:"))))m.impact*=1+s.plate;
 if(s.openHit&&b.guardOpen>0)m.impact*=1+s.openHit;
 if(s.opening&&4*b.hp>3*b.maxHP)m.impact*=1+s.opening;
 if(s.finish&&injured(b))m.impact*=1+s.finish;
 if(s.bleeding&&b.bleed>0)m.impact*=1+s.bleeding;
 if(s.slowed&&(affliction?.slow||affliction?.root||b.kitSlowUntil>0))m.impact*=1+s.slowed;
 if(s.hexHit&&(affliction?.gloom||affliction?.paralysis))m.impact*=1+s.hexHit;
 if(s.weakened&&(b.classWeaken>0||affliction?.paralysis))m.impact*=1+s.weakened;
 if(s.silenced&&affliction?.silence)m.impact*=1+s.silenced;
 if(s.antiheal&&affliction?.antiheal)m.impact*=1+s.antiheal;
}
// Called exactly once after a successful attack roll and dodge check, before
// armour. A bonded companion shares its owner's target, hit and recovery.
export function landedSpecialty(m,a){
 const s=a[powers];
 if(!s||!(s.companion||s.third)||++s.hits%3!==0)return;
 m.impact*=1+(s.companion??s.third);
 return s.pet;
}
export function mendFactor(a,b,group=false){
 const s=a[powers],t=b[powers];
 if(!s||!t)return 1;
 let scale=1+(t.team.recovery??0);
 if(group&&s.groupHeal)scale*=1+s.groupHeal;
 if(s.triage&&injured(b))scale*=1+s.triage;
 if(s.meleeHeal&&b.role==="melee")scale*=1+s.meleeHeal;
 if(s.shieldHeal&&b.role==="tank")scale*=1+s.shieldHeal;

 if(s.cleanse&&(b.bleed||b.stagger||b.classWeaken||b.kitSlowUntil||b.kitDisruptUntil||Object.keys(b.controlEffects??{}).length))scale*=1+s.cleanse;
 return scale;
}
export const splashFactor=a=>1+(a[powers]?.splash??0);
export const pactFactor=a=>1+(a[powers]?.pact??0);
