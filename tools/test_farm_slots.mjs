import test from "node:test";
import assert from "node:assert/strict";
import {execFileSync} from "node:child_process";
import * as current from "../site/play/farm-zone.mjs";
import {newArenaManager,enableMonsterFarming,settleManagerOffline,settleManagerLive,chooseMonsterFarmZone} from "../site/play/manager-lanes.mjs";
import {enablePublicMonsterFarming} from "../site/play/farm-mode.mjs";
import {readArenaManager} from "../site/play/arena-manager.mjs";
import {groupSnapshots,syncRecruitment} from "../site/play/battle-group.mjs";
import {desiredArenaPlayer} from "../site/play/engine.mjs";
let farm=current;
if(process.env.FARM_BASELINE){
 const source=execFileSync("git",["show","077e042a639bba4a08d3bbb581fa642d4eb1b652:site/play/farm-zone.mjs"],{encoding:"utf8"})
  .replace(/from "\.\/([^\"]+)"/g,(_m,p)=>"from "+JSON.stringify(new URL("../site/play/"+p,import.meta.url).href));
 farm=await import("data:text/javascript;base64,"+Buffer.from(source).toString("base64"));
}
const snapshots=n=>{
 const s=newArenaManager(0,true),p=Object.values(groupSnapshots(s.battleGroup,desiredArenaPlayer(s),10,true,true))[0];
 return Object.fromEntries(Array.from({length:n},(_,i)=>["member"+(i+1),structuredClone(p)]));
};
const enemies=s=>s.actors.filter(a=>a.side==="enemy");
test("save compatibility: persisted v1 upgrades to v2 and paused fallback retains it without backfill",()=>{
 let s=newArenaManager(0,true);s.battleGroup=syncRecruitment(s.battleGroup,30);s=enableMonsterFarming(s);
 const n=Object.keys(s.farmSession.players).length;
 s.farmSession.version=1;delete s.farmSession.difficulty;delete s.farmSession.monstersPerCharacter;s.farmSession.actors=s.farmSession.actors.slice(0,n+2);
 s=readArenaManager(JSON.stringify(s));assert.ok(s);assert.equal(s.farmSession.version,1);
 s.farmSession=farm.refreshFarmPlayers(s.farmSession,s.farmSession.players);
 s=readArenaManager(JSON.stringify(s));assert.ok(s);assert.equal(s.farmSession.version,2);assert.equal(enemies(s.farmSession).length,n*2);
 s=chooseMonsterFarmZone(s,"dense_forest",0,()=>.5,"hard").state;
 const saved=structuredClone(s.farmSession),coins=s.coins,xp=s.skills.fighting.xp;
 enablePublicMonsterFarming({paused:true});
 try{
  s=settleManagerOffline(readArenaManager(JSON.stringify(s)),86400000).state;
  s=settleManagerLive(s,86400750,()=>.5).state;
  assert.equal(chooseMonsterFarmZone(s,"open_field",s.settledAtMs,()=>.5,"easy").state,s);
  s=readArenaManager(JSON.stringify(s));assert.ok(s);
  assert.deepEqual(s.farmSession,saved);assert.equal(s.coins,coins);assert.equal(s.skills.fighting.xp,xp);
  assert.equal(s.settledAtMs,86400750);
 }finally{enablePublicMonsterFarming();}
 const resumed=settleManagerOffline(s,s.settledAtMs+750).state;
 assert.equal(resumed.farmSession.round,saved.round+1);assert.equal(resumed.farmSession.version,2);
});
test("selected party scales 1 to 2, 7 to 14 and 9 to 18 independent monster slots",()=>{
 for(const n of [1,7,9]){
  const s=farm.startFarmSession(snapshots(n));
  assert.equal(enemies(s).length,n*2);assert.ok(farm.validFarmSession(JSON.parse(JSON.stringify(s))));
 }
});
test("zone density: early Easy one, baseline Normal two, high Normal three with valid capped layouts",()=>{
 for(const n of [1,7,9])for(const zone of farm.FARM_ZONES)for(const d of farm.FARM_DIFFICULTIES){
  const per=Math.max(1,Math.min(3,Math.round((zone.level>=20?3:2)*d.spawnFactor))),p=farm.farmZoneProfile(zone.id,n,d.id);
  let s=farm.startFarmSession(snapshots(n),zone.id,1234,d.id);
  assert.equal(enemies(s).length,n*per);assert.equal(p.monsterSlots,n*per);assert.ok(farm.validFarmSession(s));
  assert.equal(p.coins,Math.max(1,Math.round(zone.coins*d.factor)));assert.equal(p.xp,Math.max(1,Math.round(zone.xp*d.factor)));
  s=farm.advanceFarmSession(s,750).session;assert.ok(farm.validFarmSession(JSON.parse(JSON.stringify(s))));
  s=farm.moveFarmZone(s,zone.id,d.id==="easy"?"hard":"easy");assert.ok(farm.validFarmSession(s));
  s=farm.refreshFarmPlayers(s,snapshots(1));assert.ok(farm.validFarmSession(s));
 }
 assert.equal(farm.farmZoneProfile("open_field",1,"easy").monsterSlots,1);
 assert.equal(farm.farmZoneProfile("open_field",9,"normal").monsterSlots,18);
 assert.equal(farm.farmZoneProfile("gatehouse_chamber",9,"normal").monsterSlots,27);
 // Earlier candidate v2 snapshots omitted density; retain their frozen two slots.
 const old=farm.startFarmSession(snapshots(9));delete old.monstersPerCharacter;
 assert.ok(farm.validFarmSession(old));assert.equal(enemies(farm.advanceFarmSession(old,750).session).length,18);
});
test("independent respawns preserve the other monster and pay unchanged Normal rewards once",()=>{
 let s=farm.startFarmSession(snapshots(9));for(const a of s.actors)a.recovery=100;
 enemies(s)[0].hp=0;enemies(s)[1].hp=5;
 let r=farm.advanceFarmSession(s,farm.FARM_TICK_MS);
 assert.deepEqual([r.kills,r.coins,r.xp],[1,1,3]);
 enemies(r.session)[1].hp=0;
 r=farm.advanceFarmSession(r.session,farm.FARM_TICK_MS);
 assert.deepEqual([r.kills,r.coins,r.xp],[1,1,3]);
 r=farm.advanceFarmSession(r.session,3*farm.FARM_TICK_MS);
 assert.equal(r.kills,0);assert.ok(enemies(r.session)[0].hp>0);assert.equal(enemies(r.session)[1].hp,0);
 assert.equal(enemies(r.session)[1].respawnIn,1);
});
test("roster refresh grows/shrinks slots without healing, resetting respawns or paying rewards",()=>{
 let s=farm.startFarmSession(snapshots(1));s.actors[0].hp=7;enemies(s)[0].hp=0;enemies(s)[0].respawnIn=2;
 s=farm.refreshFarmPlayers(s,snapshots(9));assert.equal(enemies(s).length,18);assert.equal(s.actors[0].hp,7);assert.equal(enemies(s)[0].respawnIn,2);assert.equal(s.kills,0);assert.ok(farm.validFarmSession(s));
 s=farm.refreshFarmPlayers(s,snapshots(1));assert.equal(enemies(s).length,2);assert.equal(s.actors[0].hp,7);assert.ok(farm.validFarmSession(s));
});
test("nine-member reconfiguration refreshes members eight and nine without losing combat state",()=>{
 const s=farm.startFarmSession(snapshots(9));s.actors[7].hp=7;s.actors[8].recovery=3;
 enemies(s)[0].hp=0;enemies(s)[0].respawnIn=2;
 const players=structuredClone(s.players);players.member8.name="Reconfigured eight";players.member9.name="Reconfigured nine";
 const next=farm.refreshFarmPlayers(s,players);
 assert.equal(next.actors[7].name,"Reconfigured eight");assert.equal(next.actors[8].name,"Reconfigured nine");
 assert.equal(next.actors[7].hp,7);assert.equal(next.actors[8].recovery,3);
 assert.equal(enemies(next).length,18);assert.equal(enemies(next)[0].respawnIn,2);
 assert.equal(next.kills,s.kills);assert.equal(next.round,s.round);assert.ok(farm.validFarmSession(JSON.parse(JSON.stringify(next))));
});
test("difficulty persists, changes only future encounters and scales the same bounded offline sample",()=>{
 const normal=farm.startFarmSession(snapshots(1),"open_field",1234),profiles=[];
 for(const d of ["easy","normal","hard"]){
  const s=farm.moveFarmZone(normal,"open_field",d),z=farm.farmZoneProfile(s.zoneId,1,d);profiles.push(z);
  assert.equal(JSON.parse(JSON.stringify(s)).difficulty,d);assert.equal(enemies(s)[0].maxHP,z.hp);
  const sample=farm.advanceFarmSession(s,256*farm.FARM_TICK_MS),offline=farm.advanceFarmSession(s,768*farm.FARM_TICK_MS);
  assert.equal(offline.simulatedSteps,256);assert.equal(offline.estimatedSteps,512);
  assert.equal(offline.kills,sample.kills*3);assert.equal(offline.coins,offline.kills*z.coins);assert.equal(offline.xp,offline.kills*z.xp);
 }
 assert.ok(profiles[0].hp<profiles[1].hp&&profiles[1].hp<profiles[2].hp);
 assert.deepEqual([profiles[1].coins,profiles[1].xp],[1,3]);assert.ok(profiles[0].xp<3&&profiles[2].xp>3);
 let manager=enableMonsterFarming(newArenaManager(0,true));manager.farmSession.actors[0].hp=7;
 manager=chooseMonsterFarmZone(manager,"dense_forest",0,()=>.5,"hard").state;
 const loaded=readArenaManager(JSON.stringify(manager));assert.ok(loaded);assert.equal(loaded.farmSession.difficulty,"hard");assert.equal(loaded.farmSession.actors[0].hp,7);
});
test("legacy two-monster saved absence settles before live scaling with no reward replay",()=>{
 let s=newArenaManager(0,true);s.battleGroup=syncRecruitment(s.battleGroup,30);s=enableMonsterFarming(s);
 const n=Object.keys(s.farmSession.players).length;delete s.farmSession.difficulty;delete s.farmSession.monstersPerCharacter;s.farmSession.version=1;s.farmSession.actors=s.farmSession.actors.slice(0,n+2);
 assert.ok(readArenaManager(JSON.stringify(s)));
 const expected=farm.advanceFarmSession(s.farmSession,60000),out=settleManagerOffline(s,60000);
 assert.equal(out.state.farmSession.version,1);assert.equal(enemies(out.state.farmSession).length,2);assert.equal(out.state.coins,expected.coins);
 const scaled=farm.refreshFarmPlayers(out.state.farmSession,out.state.farmSession.players);
 assert.equal(scaled.version,2);assert.equal(enemies(scaled).length,14);assert.equal(scaled.kills,out.state.farmSession.kills);assert.equal(scaled.round,out.state.farmSession.round);
});
