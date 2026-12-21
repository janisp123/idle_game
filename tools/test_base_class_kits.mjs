import test from "node:test";
import assert from "node:assert/strict";
import {GROUP_IDS,initialBattleGroup,selectGroupClass} from "../site/play/battle-group.mjs";
import {GROUP_CLASSES} from "../site/play/battle-group-classes.mjs";
import {startGroupSession,validGroupSession} from "../site/play/battle-group-timeline.mjs";
import {pilotKit} from "../site/play/class-kits.mjs";

const actor=(classId,revision)=>({classId,classLevel:50,groupCombatRules:10,classKitRevision:revision});
const shared={difficulty:0,str:1,dex:1,end:1,skill:10};
const team=["flameweaver","linebreaker","bloodsage","lifekeeper","wellspring","longshot","oathkeeper"].reduce((g,id,i)=>{
 const c=GROUP_CLASSES[id];return selectGroupClass(g,GROUP_IDS[i],c.race,c.mainClass,id);
},initialBattleGroup());
const carry={rules:10,classInstincts:true,teamInstincts:1,teamFocus:1,partyWideBuffs:true};
const start=more=>startGroupSession(team,shared,15,42,{...carry,...more});

test("marked base kits replace misfitting abilities without new debuffs",()=>{
 const kits=Object.fromEntries(["flameweaver","linebreaker","bloodsage","lifekeeper","wellspring"].map(id=>[id,pilotKit(actor(id,1))]));
 assert.equal(kits.flameweaver.secondary.id,"fire_ring");
 assert.equal(kits.linebreaker.secondary.id,"long_sweep");
 assert.equal(kits.linebreaker.secondary.arenaReach,2);
 assert.equal(kits.bloodsage.secondary.id,"blood_pact");
 for(const id of ["linebreaker","flameweaver"])assert.equal(kits[id].secondary.effect,undefined);
 for(const id of ["lifekeeper","wellspring"])assert.equal(kits[id],pilotKit(actor(id)));
 assert.equal(pilotKit(actor("bloodsage")).secondary.id,"dryad_root");
 assert.equal(pilotKit({...actor("linebreaker",1),groupCombatRules:5}).secondary.id,"pinning_sweep");
});
test("only explicit marked Arena snapshots carry the new class revision",()=>{
 const old=start({});
 const next=start({classKitRevision:1});
 assert.notEqual(next.arenaTactics,old.arenaTactics);
 assert.equal(next.classKitRevision,1);
 assert.equal(next.fightTiming,old.fightTiming);
 assert.equal(validGroupSession(next),true);
 assert.equal(validGroupSession({...next,classKitRevision:undefined}),false);
 assert.equal(validGroupSession({...next,classKitRevision:2}),false);
 assert.equal(validGroupSession({...old,classKitRevision:1}),false);
 assert.throws(()=>start({rules:5,classKitRevision:1}),/Invalid frozen group session/);
 assert.equal(validGroupSession(old),true);
});
import {fighter} from "../site/play/physical-actions.mjs";
import {prepareClassActor,classWeapon} from "../site/play/battle-group-actions.mjs";
import {tryKitAction} from "../site/play/class-ability-policy.mjs";
import {prepareKitActor} from "../site/play/class-effects.mjs";
import {groupSnapshots} from "../site/play/battle-group.mjs";
import {GROUP_ARENAS} from "../site/play/arenas.mjs";
import {groupCombatAtTime,settleGroupSession} from "../site/play/battle-group-timeline.mjs";
import {createHash} from "node:crypto";

const open={id:"open_field",width:12,height:7};
const forest={id:"dense_forest",width:12,height:7};
const terrain=GROUP_ARENAS.find(x=>x.id==="open_field");
const snaps=Object.values(groupSnapshots(team,shared,10));
const mk=(id,side,x,y,map=open)=>prepareKitActor(prepareClassActor({
 ...fighter(snaps.find(s=>s.classId===id),side),groupCombatRules:10,classKitRevision:1,
 id:side+":"+id+"-"+x+"-"+y,x,y,kitRound:1,activeTactic:"balanced",
 arenaMap:map,approach:0,recovery:0,teamInstincts:1,
}));
const use=(a,b,actors,intercept=(_a,t)=>t)=>{
 const events=[],rolls=[0,.9,.5],result=tryKitAction(a,b,actors,1,classWeapon(a),{
  terrain,roll:()=>rolls.shift()??.5,speedRoll:()=>1,record:(x,y,type,extra={})=>events.push({x,y,type,...extra}),intercept,move:()=>false});
 return {events,result};
};
test("Long Sweep reaches two clear squares but does not hit a third or debuff anyone",()=>{
 const a=mk("linebreaker","player",2,3),b=mk("flameweaver","enemy",4,3);
 const near=mk("bloodsage","enemy",3,3),far=mk("wellspring","enemy",5,3);
 let range;const r=use(a,b,[a,b,near,far],(_a,t,n)=>{range=n;return t;});
 assert.equal(r.result,true);assert.equal(range,1);
 assert.ok(r.events.some(x=>x.ability==="long_sweep"&&x.y===b&&x.damage>0));
 assert.ok(r.events.some(x=>x.type==="splash"&&x.y===near&&x.damage>0));
 assert.ok(!r.events.some(x=>x.y===far||["control","stun","slow","root","sleep"].includes(x.type)));
 const off=mk("linebreaker","player",2,3);
 off.kitReady.secondary=9;
 assert.equal(use(off,b,[off,b]).result,false);
 const bad=mk("linebreaker","player",2,3);
 assert.equal(use(bad,b,[bad,b,far],()=>far).result,false);
 assert.equal(bad.kitReady.secondary,1);
});
test("Fire Ring uses its turn only if another enemy can also be hit",()=>{
 const a=mk("flameweaver","player",2,3),b=mk("bloodsage","enemy",3,3);
 a.kitReady.primary=5;
 const ally=mk("lifekeeper","player",2,4),far=mk("wellspring","enemy",4,3);
 assert.equal(use(a,b,[a,b,ally,far]).result,false);
 assert.equal(a.kitReady.secondary,1);
 const near=mk("longshot","enemy",2,4);
 const r=use(a,b,[a,b,near,far]);
 assert.ok(r.events.some(x=>x.type==="splash"&&x.y===near&&x.ability==="fire_ring"));
 assert.ok(!r.events.some(x=>x.y===far||x.type==="dispel"));
});
test("Blood Pact follows Battle Mend and only helps a nearby melee who can strike",()=>{
 const blood=mk("bloodsage","player",2,3),ally=mk("linebreaker","player",3,3),foe=mk("flameweaver","enemy",4,3);
 ally.hp=Math.floor(ally.maxHP*.5);
 assert.ok(use(blood,foe,[blood,ally,foe]).events.some(x=>x.type==="heal"&&x.ability==="battle_mend"));
 const support=mk("bloodsage","player",2,3),front=mk("linebreaker","player",3,3);
 front.hp=Math.floor(front.maxHP*.5);support.kitReady.primary=5;
 const distant=mk("flameweaver","enemy",5,3);
 assert.equal(use(support,distant,[support,front,distant]).result,false);
 const r=use(support,foe,[support,front,foe]);
 assert.ok(r.events.some(x=>x.type==="blood_pact"&&x.y===front));
 assert.ok(!r.events.some(x=>["heal","root"].includes(x.type)));
});
const fingerprint=x=>createHash("sha256").update(JSON.stringify(x)).digest("hex");
test("a serialized marked fight replays and settles deterministically",()=>{
 const marked=start({classKitRevision:1}),saved=JSON.parse(JSON.stringify(marked));
 assert.equal(fingerprint(groupCombatAtTime(marked)),fingerprint(groupCombatAtTime(saved)));
 assert.equal(fingerprint(settleGroupSession(marked,20000)),fingerprint(settleGroupSession(saved,20000)));
});
test("a tree between Linebreaker and a two-tile target prevents a sweep",()=>{
 const a=mk("linebreaker","player",4,1,forest),b=mk("flameweaver","enemy",6,1,forest);
 assert.equal(use(a,b,[a,b]).result,false);
 assert.equal(a.kitReady.secondary,1);
});
test("live bridge keeps a marked fight and old reader rejects it without changing legacy",async()=>{
 const app=await import("../site/play/arena-manager.mjs");
 const now=1800000000000;
 const first=app.newArenaManager(now,true),{classKitRevision,...frozen}=first.combatSession;
 const legacy={...first,combatSession:{...frozen,arenaTactics:4}};
 const next={...legacy,combatSession:{...legacy.combatSession,classKitRevision:1,arenaTactics:12}};
 const saved=app.readArenaManager(JSON.stringify(next));
 assert.ok(saved);
 const settled=app.settleArenaLive(saved,now+10001,()=>.5).state.combatSession;
 assert.equal(settled.classKitRevision,1);assert.equal(settled.arenaTactics,12);
 if(process.env.VIGIL_PREVIOUS_ASSETS){
  const base=process.env.VIGIL_PREVIOUS_ASSETS+"/site/play/";
  const prior=await import(base+"arena-manager.mjs"),timeline=await import(base+"battle-group-timeline.mjs");
  assert.ok(prior.readArenaManager(JSON.stringify(legacy)));
  assert.equal(prior.readArenaManager(JSON.stringify(next)),null);
  const old=start({});
  assert.equal(fingerprint(timeline.groupCombatAtTime(old)),fingerprint(groupCombatAtTime(old)));
  assert.equal(fingerprint(timeline.settleGroupSession(old,20000)),fingerprint(settleGroupSession(old,20000)));
 }
});
test("an Arena class revision cannot be loaded as Tower or Clan Raid",async()=>{
 const {beginTower,validTower}=await import("../site/play/endless-tower.mjs");
 const {validClanRegistration}=await import("../site/play/clan-raid.mjs");
 const {captureGroupCloneEnvelope}=await import("../site/play/battle-group-clones.mjs");
 const {newArenaManager}=await import("../site/play/arena-manager.mjs");
 const now=1800000000000;
 const {tower}=beginTower({...newArenaManager(now),battleGroup:team});
 assert.equal(validTower(tower,now),true);
 const mark=frozen=>({...frozen,arenaTactics:12,classKitRevision:1});
 const tagged=mark(tower.run.frozen);
 assert.equal(validGroupSession(tagged),true);
 const registration={week:1,level:1,seed:42,frozen:start({}),envelope:captureGroupCloneEnvelope(team),skill:10,
  bonus:{hp:0,defence:0,damage:0,accuracy:0,healing:0}};
 assert.equal(validClanRegistration(registration),true);
 assert.equal(validGroupSession(mark(registration.frozen)),true);
 assert.equal(validClanRegistration({...registration,frozen:mark(registration.frozen)}),false);
 assert.equal(validTower({...tower,run:{...tower.run,frozen:tagged}},now),false);
});
