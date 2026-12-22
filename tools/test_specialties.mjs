import test from "node:test";
import assert from "node:assert/strict";
import {GROUP_CLASS_IDS} from "../site/play/battle-group-classes.mjs";
import {specialtySkills,prepareSpecialties,specialtyStrike,landedSpecialty,mendFactor,splashFactor,pactFactor,companionName} from "../site/play/specialty-skills.mjs";
import {tryGroupMend} from "../site/play/class-ability-policy.mjs";
import {buildGroupCloneTeam} from "../site/play/battle-group-clones.mjs";
import {rankProfile} from "../site/play/battle-group-rank.mjs";
import {resolveTeamBattle} from "../site/play/team-combat.mjs";
import {GROUP_ARENAS} from "../site/play/arenas.mjs";
const actor=(classId,level=50,side="player",extra={})=>({classId,recruitLevel:level,classLevel:50,side,groupCombatRules:10,classKitRevision:2,
 hp:100,maxHP:100,shield:{hp:20},armour:[{id:"torso",hp:40}],trainingKit:{armour:{torso:"plate"}},...extra});
const hit=(a,b,move="axe",distance=0)=>{
 const m={impact:1,aim:0,block:0,dodge:0,crit:0};
 specialtyStrike(m,a,b,{type:move==="spell"?"magic":"physical",move},distance);
 const pet=landedSpecialty(m,a);
 return {...m,pet};
};
// Deliberately cover each condition with a single specialist and two recruits.
// The model never reads skills from a supplied fighter, class XP or old fight.
function observe(id,level,extra={}){
 const x=actor(id,level,"player",extra),p=actor("longshot",29,"player",{novice:true}),e=actor("longshot",30,"enemy");
 prepareSpecialties([x,p,e]);
 const all=[];
 for(const n of [100,48,30]){
  x.hp=p.hp=e.hp=n;
  x.kitRound=3;x.kitStationary=n===100?1:2;x.kitTotemUntil=6;
  e.controlEffects={gloom:4,root:4,silence:4,antiheal:4,paralysis:4};
  e.guardOpen=2;e.bleed=2;
  for(const [move,d] of [["axe",0],["thrust",1],["shot",2],["spell",2]]){
   all.push(hit(x,e,move,d),hit(e,x,move,d),hit(p,e,move,d),hit(e,p,move,d));
  }
  for(const role of ["melee","tank"]){
   p.role=role;p.bleed=1;
   all.push(mendFactor(x,p),mendFactor(x,p,true),mendFactor(x,x),mendFactor(p,p),splashFactor(x),pactFactor(x));
  }
 }
 return JSON.stringify(all);
}
test("every specialization has two distinct functional unlocks and no early or legacy effect",()=>{
 assert.equal(GROUP_CLASS_IDS.length,31);
 const names=new Set();
 for(const id of GROUP_CLASS_IDS){
  const pair=specialtySkills(id);
  assert.deepEqual(pair.map(p=>p.level),[40,50]);
  for(const item of pair){
   assert.ok(item.name&&item.description&&!item.description.includes("#"));
   names.add(item.name);
  }
  const base=observe(id,30),first=observe(id,40),end=observe(id,50);
  assert.equal(base,observe(id,39),id);
  assert.equal(first,observe(id,49),id);
  assert.ok(base!==first,id+" 40");
  assert.ok(first!==end,id+" 50");
  assert.ok(observe(id,50,{classLevel:1})!==end,id+" mastery");
  for(const extra of [{classKitRevision:1},{novice:true},{recruitLevel:undefined},{classKitRevision:undefined}]){
   assert.ok(observe(id,50,extra)===base,id+" frozen");
  }
 }
 assert.equal(names.size,62);
});
test("strongest copy only and independent attack, critical, physical and magic auras",()=>{
 const a=actor("longshot",30),b=actor("longshot",30,"enemy");
 prepareSpecialties([a,b,actor("war_dancer"),actor("war_dancer",50,"player",{classLevel:1}),actor("wardchanter",50,"enemy")]);
 const physical=hit(a,b,"shot",2),magic=hit(a,b,"spell",2);
 assert.equal(physical.impact,1.04*.96);assert.equal(physical.crit,.12);
 assert.ok(Math.abs(magic.impact-.93)<1e-12);assert.equal(hit(b,a).impact,1);
});
test("low health bonus is conditional and reversible without rewriting cooldowns",()=>{
 const a=actor("ragebreaker"),b=actor("oathkeeper",30,"enemy");
 prepareSpecialties([a,b]);
 a.hp=30;assert.equal(hit(a,b).impact,1.3);assert.equal(hit(b,a).impact,.86);
 a.hp=31;assert.equal(hit(a,b).impact,1);assert.equal(hit(b,a).impact,1);
});
test("group healing stays within missing health and respects heal lock",()=>{
 const a=actor("lifekeeper",50,"player",{role:"healer",x:1,y:1,recovery:0});
 const p=actor("longshot",30,"player",{hp:25,x:2,y:1}),q={...p,x:1,y:2};
 prepareSpecialties([a,p,q]);
 const calls=[];
 assert.ok(tryGroupMend(a,[a,p,q],{width:7,height:7,id:"open_field"},1,(...args)=>calls.push(args)));
 assert.equal(p.hp,45);assert.equal(q.hp,45);assert.equal(calls.length,2);
 assert.equal(tryGroupMend(a,[a,p,q],{width:7,height:7,id:"open_field"},2,()=>assert.fail()),false);
});
test("attached companions assist only their owner on landed strikes and add no combatants",()=>{
 const {envelope,shared}=rankProfile(7),bank=new Map();
 for(let i=0;i<60;i++)for(const a of buildGroupCloneTeam(envelope,shared,i,10,7,Array(7).fill(50),true,true,true))bank.set(a.classId,a);
 const pets=["beastcaller","shadebinder","spiritcaller","forgecaller","grimwarden"].map(id=>bank.get(id));
 const rules={player:50,enemy:50,groupCombatRules:10,arenaLayoutRevision:1,arenaTactics:1,
  teamInstincts:1,teamFocus:1,classInstincts:true,partyWideBuffs:true,classKitRevision:2};
 for(const a of pets){
  const x={...a,hp:100,side:"player",classKitRevision:2,groupCombatRules:10};
  prepareSpecialties([x]);
  for(let i=1;i<=6;i++)assert.equal(landedSpecialty({impact:1},x),i%3===0?companionName(a,2):undefined);
  assert.equal(companionName(a,1),null);
 }
 const battle=resolveTeamBattle(pets,pets,77,GROUP_ARENAS[0],rules);
 assert.ok(battle.events.some(e=>e.companion));
 for(const event of battle.events){
  assert.equal(Object.keys(event.vitals).length,10);
  if(event.companion)assert.equal(event.companion,companionName(pets[Number(event.actor.split(":")[1])],2));
 }
});
