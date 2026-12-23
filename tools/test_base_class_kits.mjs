import test from "node:test";
import assert from "node:assert/strict";
import {GROUP_IDS,initialBattleGroup,selectGroupClass} from "../site/play/battle-group.mjs";
import {GROUP_CLASSES} from "../site/play/battle-group-classes.mjs";
import {startGroupSession,validGroupSession} from "../site/play/battle-group-timeline.mjs";
import {pilotKit,NEW_ARENA_CLASS_KIT} from "../site/play/class-kits.mjs";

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
 const first=app.newArenaManager(now,true),{classKitRevision,arenaLayoutRevision,...frozen}=first.combatSession;
 const legacy={...first,combatSession:{...frozen,arenaTactics:4}};
 const next={...legacy,combatSession:{...legacy.combatSession,classKitRevision:1,arenaTactics:12}};
 const saved=app.readArenaManager(JSON.stringify(next));
 assert.ok(saved);
 const part=app.settleArenaLive(saved,now+9999,()=>.5).state;
 assert.equal(part.combatSession.classKitRevision,1);assert.equal(part.combatSession.arenaTactics,12);
 const settled=app.settleArenaLive(part,now+10001,()=>.5).state.combatSession;
 assert.equal(settled.classKitRevision,NEW_ARENA_CLASS_KIT);
 assert.equal(settled.arenaLayoutRevision,1);
 assert.equal(settled.arenaTactics,NEW_ARENA_CLASS_KIT===3?15:NEW_ARENA_CLASS_KIT===2?14:13);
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

test("activation keeps the current fight, marks the next, and is readable by the rollback build",async()=>{
 const app=await import("../site/play/arena-manager.mjs");
 const {buildBattlePreview}=await import("../site/play/arena-presentation.mjs");
 const now=1800000000000;
 const fresh=app.newArenaManager(now,true),{arenaLayoutRevision,...frozen}=fresh.combatSession;
 const legacy={...fresh,combatSession:{...frozen,classKitRevision:1,arenaTactics:12}};
 assert.equal(legacy.combatSession.arenaLayoutRevision,undefined);
 const normal={...legacy.combatSession,arenaFavorites:["narrow_bridge","marshland","gatehouse_chamber"]};
 const revised={...normal,arenaTactics:13,arenaLayoutRevision:1};
 const part=app.settleArenaLive({...legacy,combatSession:normal},now+4500,()=>.5).state;
 assert.equal(part.combatSession.arenaLayoutRevision,undefined);
 const completed=app.settleArenaLive(part,now+10001,()=>.5).state;
 assert.equal(completed.combatSession.arenaLayoutRevision,1);

 assert.equal(validGroupSession(revised),true);
 assert.equal(validGroupSession({...revised,arenaTactics:12}),false);
 assert.equal(validGroupSession({...revised,arenaFavorites:undefined}),false);
 assert.equal(validGroupSession({...revised,classKitRevision:undefined}),false);
 const tagged={...legacy,combatSession:revised};
 const next=app.readArenaManager(JSON.stringify(tagged));
 assert.deepEqual(next,tagged);
 const played=groupCombatAtTime(next.combatSession);
 const settled=settleGroupSession(next.combatSession,10000);
 assert.equal(settled.victories,Number(played.outcome==="victory"));
 assert.equal(settled.defeats,Number(played.outcome==="defeat"));
 assert.equal(buildBattlePreview(next.combatSession).board.boardWidth,played.arenaMap.width);
 assert.equal(buildBattlePreview(next.combatSession).board.boardHeight,played.arenaMap.height);
 // A single gap longer than ten seconds enters offline settlement and must keep the saved kit.
 const offline=app.settleArenaLive(next,now+10001,()=>.5).state;
 assert.equal(offline.combatSession.classKitRevision,1);
 assert.equal(offline.combatSession.arenaTactics,13);
 assert.equal(offline.combatSession.arenaLayoutRevision,1);
 const live=app.settleArenaLive(next,now+10000,()=>.5).state;
 assert.equal(live.combatSession.classKitRevision,NEW_ARENA_CLASS_KIT);
 assert.equal(live.combatSession.arenaTactics,NEW_ARENA_CLASS_KIT===3?15:NEW_ARENA_CLASS_KIT===2?14:13);
 assert.equal(live.combatSession.arenaLayoutRevision,1);
 assert.ok(app.readArenaManager(JSON.stringify(live)));
 if(process.env.VIGIL_LAYOUT_ROLLBACK_ASSETS){
  const root=process.env.VIGIL_LAYOUT_ROLLBACK_ASSETS+"/site/play/";
  const prior=await import(root+"arena-manager.mjs"),timeline=await import(root+"battle-group-timeline.mjs");
  assert.ok(prior.readArenaManager(JSON.stringify(tagged)));
  assert.deepEqual(timeline.groupCombatAtTime(revised),groupCombatAtTime(revised));
  assert.deepEqual(timeline.settleGroupSession(revised,30000),settleGroupSession(revised,30000));
  for(const time of [0,10000,30000]){
   assert.deepEqual(groupCombatAtTime(normal,time),timeline.groupCombatAtTime(normal,time));
  }
  assert.deepEqual(settleGroupSession(normal,30000),timeline.settleGroupSession(normal,30000));
 }
});

import {arenaTile,solidArenaTile,arenaZoneDamageFactor} from "../site/play/arena-tactics.mjs";
import {resolveTeamBattle} from "../site/play/team-combat.mjs";
const arena=id=>GROUP_ARENAS.find(x=>x.id===id);
const layoutRoster=Object.values(groupSnapshots(initialBattleGroup(),{str:141,dex:141,end:129,skill:52,difficulty:7},10));
const rules={player:50,enemy:50,groupCombatRules:10,arenaTactics:1,teamInstincts:1,teamFocus:1,classInstincts:true};
test("the extended bridge has exactly two lanes across ten corridor tiles",()=>{
 const map={id:"narrow_bridge",width:14,height:6,layoutRevision:1};
 for(let x=2;x<12;x++) assert.deepEqual(Array.from({length:6},(_,y)=>y).filter(y=>!solidArenaTile(map,x,y)),[2,3]);
});
test("the revised marsh surface slows movement beyond the old middle strip",()=>{
 const map={id:"marshland",width:12,height:7,layoutRevision:1};
 for(let x=0;x<map.width;x++)for(let y=0;y<map.height;y++)assert.equal(arenaTile(map,x,y),"mud");
 assert.equal(arenaTile({id:map.id,width:12,height:7},0,0),"floor");
});
test("seven-fighter teams spawn distinctly on open tiles for the trial layouts",()=>{
 for(const id of ["narrow_bridge","gatehouse_chamber","dense_forest"]){
  const legacy=resolveTeamBattle(layoutRoster,layoutRoster,811081,arena(id),rules);
  const related=resolveTeamBattle(layoutRoster,layoutRoster,811081,arena(id),{...rules,arenaLayoutRevision:1});
  assert.equal(related.arenaMap.layoutRevision,1);
  assert.equal(legacy.arenaMap.layoutRevision,undefined);
  assert.deepEqual(related.arenaMap.id,id);
  const points=Object.values(related.events[0].vitals).filter(p=>p.hp>0);
  assert.equal(new Set(points.map(p=>p.x+":"+p.y)).size,14);
  for(const p of points){
   assert.ok(p.x>=0&&p.x<related.arenaMap.width&&p.y>=0&&p.y<related.arenaMap.height);
   assert.equal(solidArenaTile(related.arenaMap,p.x,p.y),false);
  }
  if(id==="gatehouse_chamber"){
   assert.equal(related.arenaMap.width,6);
   assert.equal(related.arenaMap.height,4);
   assert.ok(!related.events.some(e=>e.tactic==="maintain_range"));
  }
 }
});

test("only matching damage roles get the same flat bonus in the six specialized zones",()=>{
 const ranged=["open_field","narrow_bridge","marshland"];
 const melee=["ruined_streets","gatehouse_chamber","dense_forest"];
 const roles=["ranged","mage","summoner","melee","tank","support","healer"];
 for(const id of [...ranged,...melee,"grand_hall","walled_courtyard"]){
  const wanted=ranged.includes(id)?roles.slice(0,3):melee.includes(id)?["melee"]:[];
  for(const role of roles) assert.equal(arenaZoneDamageFactor(id,role),wanted.includes(role)?1.15:1,id+"/"+role);
 }
});
