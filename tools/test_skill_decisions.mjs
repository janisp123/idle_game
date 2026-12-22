import test from "node:test";
import assert from "node:assert/strict";
import {GROUP_CLASSES} from "../site/play/battle-group-classes.mjs";
import {initialBattleGroup,selectGroupClass,groupSnapshots} from "../site/play/battle-group.mjs";
import {fighter} from "../site/play/physical-actions.mjs";
import {prepareClassActor,classWeapon} from "../site/play/battle-group-actions.mjs";
import {prepareKitActor} from "../site/play/class-effects.mjs";
import {prepareSpecialties} from "../site/play/specialty-skills.mjs";
import {tryGroupMend,tryKitAction} from "../site/play/class-ability-policy.mjs";
import {resolveTeamBattle} from "../site/play/team-combat.mjs";
import {GROUP_ARENAS} from "../site/play/arenas.mjs";

const map={id:"open_field",layoutRevision:1,width:15,height:7};
function snapshot(id){
 const c=GROUP_CLASSES[id],g=selectGroupClass(initialBattleGroup(),"member1",c.race,c.mainClass,id);
 g.member1.classes[id].mastery.level=50;
 const {member1}=groupSnapshots(g,{difficulty:0,str:1,dex:1,end:1,skill:1},10);
 return {...member1,recruitLevel:50};
}
function actor(id,x=5,y=3,side="player"){
 return prepareKitActor(prepareClassActor({...fighter(snapshot(id),side),arenaMap:map,groupCombatRules:10,
  classKitRevision:2,teamInstincts:1,id:side+x+"-"+y,x,y,hp:100,maxHP:100,kitRound:1}));
}
const foe=(id,x,y)=>actor(id,x,y,"enemy");
function use(a,b,...others){
 const events=[],actors=[a,b,...others],rolls=[0,.9,.5];
 prepareSpecialties(actors);
 tryKitAction(a,b,actors,1,classWeapon(a),{terrain:GROUP_ARENAS[0],
  roll:()=>rolls.shift()??.9,speedRoll:()=>1,move:()=>false,intercept:(_,t)=>t,
  record:(source,target,type,extra)=>events.push({source,target,type,...extra})});
 return events;
}
const spent=events=>events.find(e=>e.type==="class_ability")?.ability;
const struck=events=>events.find(e=>e.damage>0)?.target;

test("healers compare real mends, respecting cooldowns and multiple emergencies",()=>{
 function attempt(secondHP,ready=1,revision=2){
  const a=actor("lifekeeper"),front=actor("oathkeeper",4,3),ally=actor("ironfist",6,3);
  const actors=[a,front,ally];a.classKitRevision=revision;a.kitReady.primary=ready;
  front.hp=20;ally.hp=secondHP;prepareSpecialties(actors);
  const group=tryGroupMend(a,actors,map,1,()=>{});
  if(!group){
   assert.equal(front.hp,20);assert.equal(front.nextHealRound,undefined);
   const actions=use(a,foe("ragebreaker",3,3),front,ally);
   assert.equal(spent(actions),"greater_mend");
   assert.equal(actions.find(e=>e.type==="heal").target,front);
   assert.equal(ally.hp,secondHP);
  }
  return group;
 }
 assert.equal(attempt(99),false);
 assert.equal(attempt(20),true);
 assert.equal(attempt(99,5),true);
 assert.equal(attempt(99,1,1),true);
});

test("Flame Burst seeks a legal cluster, preserving taunt, disruption, reach and older decisions",()=>{
 for(const mode of ["free","taunt","disrupt","cooldown","v1","level39"]){
  const a=actor("flameweaver"),focus=foe("ironfist",2,3),cluster=foe("ironfist",7,3);
  if(mode==="taunt")a.tauntBy=focus.id;
  if(mode==="disrupt")a.kitDisruptUntil=3;
  if(mode==="cooldown")a.kitReady.primary=3;
  if(mode==="v1")a.classKitRevision=1;
  if(mode==="level39")a.recruitLevel=39;
  const events=use(a,focus,cluster,foe("blademaster",8,3),foe("windbow",7,4),foe("trickblade",9,3));
  assert.equal(struck(events),mode==="cooldown"?undefined:mode==="free"?cluster:focus,mode);
  assert.equal(events.filter(e=>e.type==="splash").length,mode==="free"?2:0);
 }
 const a=actor("flameweaver",3,1),focus=foe("ironfist",2,1);
 a.arenaMap={...map,id:"dense_forest",width:11};
 assert.equal(struck(use(a,focus,foe("ironfist",5,1),foe("nightblade",5,0))),focus);
});

test("a silence seal targets a legal cluster, respecting resistance and ignoring melee fighters",()=>{
 const a=actor("hexchief"),alone=foe("lifekeeper",3,3);
 const group=[foe("flameweaver",6,3),foe("galescourge",7,3),foe("frostweaver",6,4)];
 const actions=use(a,alone,...group,foe("ironfist",6,2));
 assert.equal(actions.filter(x=>x.type==="resist").length,1);
 assert.deepEqual(actions.filter(x=>x.type==="silence"||x.type==="resist").map(x=>x.target.id).sort(),group.map(x=>x.id).sort());
});

test("mature specialists seize a short damage window without overriding cooldowns or forced targets",()=>{
 const a=actor("nightblade"),focus=foe("ironfist",4,3),wounded=foe("longshot",5,4);
 wounded.hp=20;
 const cut=use(a,focus,wounded);
 assert.equal(spent(cut),"execution_strike");assert.equal(struck(cut),wounded);
 const forced=actor("nightblade");forced.tauntBy=focus.id;
 assert.equal(struck(use(forced,focus,wounded)),focus);
 function rage(level,hp,ready=1){
  const warrior=actor("ragebreaker"),enemy=foe("windbow",4,3);
  warrior.hp=hp;warrior.recruitLevel=level;warrior.kitReady.primary=ready;enemy.hp=40;
  return spent(use(warrior,enemy));
 }
 assert.equal(rage(50,30),"rage_strike");
 assert.equal(rage(49,30),"last_stand");
 assert.equal(rage(50,31),"last_stand");
 assert.equal(rage(50,30,3),"last_stand");
 const archer=actor("longshot"),enemy=foe("flameweaver",8,3);
 archer.kitStationary=2;enemy.hp=30;
 assert.equal(spent(use(archer,enemy)),"aimed_shot");
});

test("new decisions agree on replay and fast settlement, keeping class revision 1 stable",()=>{
 const a=["lifekeeper","ragebreaker","nightblade"].map(snapshot),b=["hexchief","longshot","flameweaver"].map(snapshot);
 const rules={player:50,enemy:50,groupCombatRules:10,arenaLayoutRevision:1,arenaTactics:1,
  teamInstincts:1,teamFocus:1,classInstincts:true,partyWideBuffs:true};
 const fight=(classKitRevision,settlementOnly)=>resolveTeamBattle(a,b,813,GROUP_ARENAS[0],{...rules,classKitRevision,settlementOnly});
 const before=fight(1,false),full=fight(2,false);
 assert.deepEqual(fight(2,true),{outcome:full.outcome,rounds:full.rounds,reason:full.reason,
  deathRounds:a.map((_,i)=>full.events.find(e=>e.vitals["player:"+i].hp===0)?.round??null)});
 assert.deepEqual(fight(2,false),full);
 assert.deepEqual(fight(1,false),before);
});
