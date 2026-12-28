import test from "node:test";
import assert from "node:assert/strict";
import * as farm from "../site/play/farm-zone.mjs";
import {newArenaManager} from "../site/play/manager-lanes.mjs";
import {groupSnapshots} from "../site/play/battle-group.mjs";
import {desiredArenaPlayer} from "../site/play/engine.mjs";
import {prepareSpecialties,specialtyStrike} from "../site/play/specialty-skills.mjs";
import {resolveStrike,WEAPONS} from "../site/play/physical-actions.mjs";
import {raidCombatBonus,raidVictoryBuff} from "../site/play/raid-rules.mjs";
const initial=()=>{const s=newArenaManager(0,true);return farm.startFarmSession(groupSnapshots(s.battleGroup,desiredArenaPlayer(s),10,true,true),"open_field",1234);};
const actor=(s,id)=>s.actors.find(a=>a.id===id);

test("one persistent zone pays an individual death once and respawns independently",()=>{
 const base=initial();const s=structuredClone(base);
 const player=actor(s,"player:0"),wolf=actor(s,"enemy:0"),other=actor(s,"enemy:1");
 player.x=0;player.y=0;player.hp=7;player.recovery=8;
 wolf.hp=0;wolf.respawnIn=0;other.hp=3;other.x=12;other.y=5;
 const first=farm.advanceFarmSession(s,farm.FARM_TICK_MS);
 assert.equal(first.kills,1);assert.ok(first.coins>0&&first.xp>0);
 assert.equal(actor(first.session,"player:0").hp,7);assert.equal(actor(first.session,"player:0").x,0);
 assert.ok(actor(first.session,"player:0").recovery>0);
 assert.equal(actor(first.session,"enemy:0").hp,0); assert.ok(actor(first.session,"enemy:0").respawnIn>0);
 const second=farm.advanceFarmSession(first.session,farm.FARM_TICK_MS);
 assert.equal(second.kills,0);assert.equal(second.coins,0);
 const later=farm.advanceFarmSession(second.session,farm.FARM_TICK_MS*4);
 assert.ok(actor(later.session,"enemy:0").hp>0);assert.equal(later.session.zoneId,"open_field");
 assert.equal(later.session.kills,first.session.kills);
});

test("full party defeat keeps the active blessing and zone without a fake enemy kill",()=>{
 const s=initial(),buff=raidVictoryBuff(null,50,0),bonus=raidCombatBonus(buff,0);
 const base=farm.refreshFarmPlayers(s,s.players,bonus);actor(base,"player:0").hp=0;
 const down=farm.advanceFarmSession(base,farm.FARM_TICK_MS);
 assert.equal(down.session.wipes,1);assert.ok(down.session.recovering>0);assert.equal(down.kills,0);
 const revived=farm.advanceFarmSession(down.session,farm.FARM_TICK_MS*down.session.recovering);
 assert.equal(revived.session.wipes,1);assert.equal(revived.session.zoneId,base.zoneId);
 assert.ok(actor(revived.session,"player:0").hp>0);
 const saved=JSON.parse(JSON.stringify(revived.session));
 assert.equal(actor(saved,"player:0").raidBonusDamage,bonus.damage);
 assert.equal(actor(saved,"player:0").raidBonusDefence,bonus.defence);
 assert.equal(actor(saved,"enemy:0").raidBonusDamage,undefined);
 assert.equal(farm.refreshFarmPlayers(saved,s.players,bonus),saved);
 delete actor(saved,"player:0").raidBonusDamage;
 const repaired=farm.refreshFarmPlayers(saved,s.players,bonus);
 assert.equal(actor(repaired,"player:0").raidBonusDamage,bonus.damage);
 const expired=farm.refreshFarmPlayers(repaired,s.players,raidCombatBonus(buff,buff.expiresAtMs));
 assert.equal(actor(expired,"player:0").raidBonusDamage,undefined);
 assert.equal(actor(expired,"player:0").raidBonusDefence,undefined);
});

test("normal small settlements survive a JSON save and split exactly",()=>{
 const base=initial(),total=farm.FARM_TICK_MS*22+13;
 const together=farm.advanceFarmSession(base,total);
 const a=farm.advanceFarmSession(base,farm.FARM_TICK_MS*7+200);
 assert.ok(farm.validFarmSession(JSON.parse(JSON.stringify(a.session))));
 const b=farm.advanceFarmSession(JSON.parse(JSON.stringify(a.session)),total-farm.FARM_TICK_MS*7-200);
 assert.deepEqual(b.session,together.session);assert.equal(a.coins+b.coins,together.coins);
 assert.equal(a.xp+b.xp,together.xp);assert.equal(a.kills+b.kills,together.kills);
});

test("long offline settlement is bounded and deterministic on the same frozen build",()=>{
 const base=initial(),ms=30*24*3600000;
 const a=farm.advanceFarmSession(base,ms),b=farm.advanceFarmSession(base,ms);
 assert.deepEqual(a,b);assert.ok(a.simulatedSteps<=farm.FARM_OFFLINE_SAMPLE_STEPS*2);
 assert.ok(a.estimatedSteps>0);assert.ok(a.coins>=0&&a.xp>=0);
 assert.ok(farm.validFarmSession(a.session));
});

import * as manager from "../site/play/manager-lanes.mjs";
import {readArenaManager} from "../site/play/arena-manager.mjs";

test("public farm settlement credits only selected-zone kills and survives save/load",()=>{
 assert.equal(typeof manager.enableMonsterFarming,"function");
 let s=manager.enableMonsterFarming(newArenaManager(0,true));
 assert.equal(s.combatSession,null);assert.equal(s.farmSession.zoneId,"open_field");
 // A defeated monster is paid at the next settlement boundary.
 s.farmSession.actors.find(a=>a.id==="enemy:0").hp=0;
 const result=manager.settleManagerLive(s,farm.FARM_TICK_MS,()=>.5);
 assert.equal(result.state.coins,1);assert.equal(result.state.skills.fighting.xp,3);
 const loaded=readArenaManager(JSON.stringify(result.state));assert.ok(loaded);
 const again=manager.settleManagerLive(loaded,farm.FARM_TICK_MS,()=>.5);
 assert.equal(again.state.coins,result.state.coins);assert.equal(again.state.farmSession.kills,1);
});

test("travelling to a chosen farming zone preserves HP and cooldown without paying unfinished enemies",()=>{
 let s=manager.enableMonsterFarming(newArenaManager(0,true));
 s.farmSession.actors[0].hp=7;s.farmSession.actors[0].recovery=5;
 const moved=manager.chooseMonsterFarmZone(s,"dense_forest",0);
 assert.equal(moved.state.farmSession.zoneId,"dense_forest");assert.equal(moved.state.coins,0);
 assert.equal(moved.state.farmSession.actors[0].hp,7);assert.equal(moved.state.farmSession.actors[0].recovery,5);
});

import {kitStrikeModifiers,kitControlAllowed,applyControl} from "../site/play/class-effects.mjs";
import {KIT_BALANCE} from "../site/play/class-kits.mjs";

test("class offense, defense and control immunity work against actual farm monsters",()=>{
 const base=initial(),monster=actor(base,"enemy:0"),player=actor(base,"player:0");
 const rage={...player,classId:"ragebreaker",classLevel:50,novice:false,hp:1,maxHP:100};
 const offense=kitStrikeModifiers(rage,monster,{move:"axe",type:"slashing",recovery:2},0);
 assert.equal(offense.impact,KIT_BALANCE.rageImpact);
 const guard={...player,classId:"grimwarden",classLevel:50,novice:false,hp:1,maxHP:100};
 const defense=kitStrikeModifiers(monster,guard,{move:"cut",type:"slashing",recovery:2},0);
 assert.equal(defense.impact,1-KIT_BALANCE.grimLowHPGuard);
 assert.equal(applyControl(monster,"stun",1,rage),true);
 assert.equal(kitControlAllowed(monster,2),false);
 assert.equal(applyControl(monster,"root",2,rage),false);
 assert.equal(kitControlAllowed(monster,monster.classControlUntil),true);
});

test("specialist attacks and defenses work with a neutral farm monster",()=>{
 const s=initial(),monster=actor(s,"enemy:0");
 const archer={...actor(s,"player:0"),classId:"longshot",novice:false,kitStationary:2,recruitLevel:50,classLevel:50};
 prepareSpecialties([archer,monster]);
 const m={aim:0,impact:1,crit:0,dodge:0,block:0};
 specialtyStrike(m,archer,monster,WEAPONS.bow,2);
 assert.equal(m.aim,.07);assert.equal(m.impact,1.13);
 assert.equal(monster.classId,undefined);assert.equal(monster.classKitRevision,undefined);
 function incoming(level){
  const wolf=structuredClone(monster),rolls=[0,.99,.5];
  const guard={...archer,classId:"frostweaver",recruitLevel:level,hp:1000,maxHP:1000};
  prepareSpecialties([guard,wolf]);
  resolveStrike(wolf,guard,{active:{...WEAPONS.sword_shield,power:100},bow:false,distance:0,terrain:farm.FARM_ZONES[0].terrain,
   roll:()=>rolls.shift()??.5,speedRoll:()=>1,record:()=>{},interruptApproach:()=>{}});
  return 1000-guard.hp;
 }
 assert.ok(incoming(50)<incoming(49),"Ice Veil reduces a real monster strike");
});

test("late Dreadguard block weakens a farm monster until the correct round across a save",()=>{
 const s=initial();s.round=9;
 for(const a of s.actors)a.recovery=8;
 Object.assign(actor(s,"enemy:0"),{kitDisruptUntil:11,kitSlowUntil:11,controlEffects:{root:11},controlStrength:{root:1}});
 const before=farm.advanceFarmSession(s,farm.FARM_TICK_MS).session,wolf=actor(before,"enemy:0");
 const p=actor(before,"player:0"),rolls=[0,.99,0],events=[];
 const guard={...structuredClone(p),classId:"dreadguard",classLevel:50,recruitLevel:50,novice:false,
  shield:{...p.shield,hp:100,proficiency:1},guardOpen:0,hp:1000,maxHP:1000};
 resolveStrike(wolf,guard,{active:WEAPONS.sword_shield,bow:false,distance:0,terrain:farm.FARM_ZONES[0].terrain,
  roll:()=>rolls.shift()??.5,speedRoll:()=>1,record:(_a,_b,kind)=>events.push(kind),interruptApproach:()=>{}});
 assert.ok(events.includes("block"));assert.equal(before.round,10);
 assert.ok(wolf.classWeaken>0);assert.equal(wolf.weakenUntil,13);
 assert.equal(wolf.kitDisruptUntil,11);assert.equal(wolf.controlEffects.root,11);
 const after=farm.advanceFarmSession(JSON.parse(JSON.stringify(before)),farm.FARM_TICK_MS).session;
 const recovered=actor(after,"enemy:0");
 assert.equal(after.round,11);assert.equal(recovered.classWeaken,wolf.classWeaken);
 assert.equal(recovered.kitDisruptUntil,0);assert.equal(recovered.kitSlowUntil,0);
 assert.deepEqual(recovered.controlEffects,{});assert.deepEqual(recovered.controlStrength,{});
 const last=farm.advanceFarmSession(after,farm.FARM_TICK_MS).session;
 assert.equal(last.round,12);assert.ok(actor(last,"enemy:0").classWeaken>0);
 const expired=farm.advanceFarmSession(last,farm.FARM_TICK_MS).session;
 assert.equal(expired.round,13);assert.equal(actor(expired,"enemy:0").classWeaken,0);
});

test("returning a settled farm to automatic team combat preserves progress and has one reward clock",()=>{
 const farm=manager.enableMonsterFarming(newArenaManager(0,true));
 const settled=manager.enterManagerGame(farm,90000,()=>.5).state;
 assert.ok(settled.farmSession.kills>0);
 const arena=manager.restoreTeamArena(settled);
 assert.equal(arena.farmSession,null);
 assert.deepEqual(arena.retiredFarmSession,settled.farmSession);
 for(const key of ["battleGroup","skills","teamwork","coins","coinHistory","settledAtMs"])
  assert.deepEqual(arena[key],settled[key],key);
 assert.equal(arena.combatSession.prizeCursor,0);
 assert.equal(manager.restoreTeamArena(arena),arena);
 const loaded=manager.readManagerGame(JSON.stringify(arena));
 assert.ok(loaded);
 const played=manager.settleManagerLive(loaded,180000,()=>.5).state;
 assert.ok(played.combatSession.prizeCursor>0);
 assert.deepEqual(played.retiredFarmSession,settled.farmSession);
 assert.equal(played.farmSession,null);
 assert.ok(manager.readManagerGame(JSON.stringify(played)));
 assert.equal(manager.readManagerGame({...played,retiredFarmSession:{}}),null);
 assert.equal(manager.readManagerGame({...played,farmSession:settled.farmSession}),null);
});
