import test from "node:test";
import assert from "node:assert/strict";
import * as farm from "../site/play/farm-zone.mjs";
import {newArenaManager} from "../site/play/manager-lanes.mjs";
import {groupSnapshots} from "../site/play/battle-group.mjs";
import {desiredArenaPlayer} from "../site/play/engine.mjs";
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

test("full party defeat recovers in the same zone without a fake enemy kill",()=>{
 const base=initial();actor(base,"player:0").hp=0;
 const down=farm.advanceFarmSession(base,farm.FARM_TICK_MS);
 assert.equal(down.session.wipes,1);assert.ok(down.session.recovering>0);assert.equal(down.kills,0);
 const revived=farm.advanceFarmSession(down.session,farm.FARM_TICK_MS*down.session.recovering);
 assert.equal(revived.session.wipes,1);assert.equal(revived.session.zoneId,base.zoneId);
 assert.ok(actor(revived.session,"player:0").hp>0);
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
