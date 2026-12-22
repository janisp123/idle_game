import test from "node:test";
import assert from "node:assert/strict";
import {newArenaManager,readArenaManager,enterArenaWithoutTestClan,settleArenaLive} from "../site/play/arena-manager.mjs";
import {groupCombatAtTime,settleGroupSession,validGroupSession} from "../site/play/battle-group-timeline.mjs";
import {groupBoutMs} from "../site/play/battle-group-timing.mjs";
import {readArenaFight} from "../site/play/arena-fight-history.mjs";
import {battlePercentage} from "../site/play/arena-presentation.mjs";
import {alphaMaxStats} from "../site/play/alpha-tools.mjs";
import {upgradeBattleGroup} from "../site/play/battle-group.mjs";
import {beginRaid,raidAttemptMs,raidResult} from "../site/play/raid-session.mjs";
import {RAID_CATALOG} from "../site/play/raid-rules.mjs";
import {beginTower,resolveTower,towerAttemptMs} from "../site/play/endless-tower.mjs";

import {INSTANT_FIGHTS_ENABLED as instant} from "../site/play/team-focus.mjs";
const marker=instant?1:undefined,wait=instant?0:5000;
const now=1800000000000,rand=()=>.5;
const reload=s=>{const restored=readArenaManager(JSON.stringify(s));assert.ok(restored);return restored;};
// The clock parity fixtures compare the same pre-class-revision combat kit.
const oldClock=s=>{const {fightTiming,classKitRevision,arenaLayoutRevision,...old}=s;return {...old,arenaTactics:3};};
const fastClock=s=>{const {classKitRevision,arenaLayoutRevision,...old}=s;return {...old,arenaTactics:4,fightTiming:1};};
const bouts=out=>out.reports.reduce((n,r)=>n+(r.arena?.bouts??0),0);
const arena=(seed=2)=>{
 const s=newArenaManager(now,true);
 Object.assign(s.combatSession,{seed,coinRemainder:6,teamworkRemainder:19});
 return s;
};

test("new timing preserves focus, seeded actions, practice, recovery and prizes per bout",()=>{
 const created=arena().combatSession;
 assert.equal(created.fightTiming,marker);
 assert.equal(groupBoutMs(created),10000+wait);
 const current=fastClock(created),old=oldClock(created);
 assert.equal(current.teamFocus,1);
 assert.equal(current.fightTiming,1);
 assert.equal(groupBoutMs(current),10000);
 assert.equal(groupBoutMs(old),15000);
 assert.equal(battlePercentage({...current,elapsedMs:2500}),25);
 assert.equal(battlePercentage({...old,elapsedMs:2500}),0);
 for(const invalid of [{fightTiming:2},{fightTiming:null},{fightTiming:undefined},{arenaTactics:3},{teamFocus:undefined}]){
  assert.equal(validGroupSession({...current,...invalid}),false);
 }
 for(let i=0;i<6;i++){
  const a=groupCombatAtTime(current,i*10000),b=groupCombatAtTime(old,i*15000+5000);
  assert.equal(a.planning,false);assert.equal(a.combatElapsedMs,0);
  assert.deepEqual(a.events,b.events);
 }
 for(const session of [old,current]){
  const expected=groupCombatAtTime(session,groupBoutMs(session),false,true);
  assert.deepEqual(readArenaFight({session,index:1}).events,expected.events);
 }
 const fast=settleGroupSession(current,60000),prior=settleGroupSession(old,90000);
 assert.equal(fast.bouts,6);assert.equal(settleGroupSession(old,60000).bouts,4);
 assert.equal(fast.downtimeMs,prior.downtimeMs-30000);
 for(const k of ["bouts","coins","rewardUnits","rewardRatio","teamworkXP","practiceMs","victories","defeats","doubleDeaths"])
  assert.deepEqual(fast[k],prior[k],k);
 for(const k of ["coinRemainder","teamworkRemainder","prizeCursor"])assert.equal(fast.session[k],prior.session[k]);
});

for(const [mode,settle] of [["live",settleArenaLive],["return",enterArenaWithoutTestClan]]){
 const step=(s,t)=>settle(reload(s),now+t,rand,now+t);
 test(mode+" Arena pays once at the creation clock boundary and preserves both reward remainders",()=>{
  // Seed 18 wins on both historical layouts and the revision 2 layout.
  const s=arena(18),end=10000+wait,expected=settleGroupSession(s.combatSession,end);
  assert.ok(expected.coins>0&&expected.teamworkXP>0);
  const before=step(step(s,5000).state,end-1);assert.equal(bouts(before),0);assert.equal(before.state.coins,s.coins);
  const finish=step(before.state,end);assert.equal(bouts(finish),1);
  assert.equal(finish.state.coins,s.coins+expected.coins);
  assert.equal(finish.state.combatSession.prizeCursor,1);
  for(const k of ["coinRemainder","teamworkRemainder"])assert.equal(finish.state.combatSession[k],expected.session[k]);
  for(const t of [end,end+1]){
   const repeat=step(finish.state,t);
   assert.equal(bouts(repeat),0);assert.equal(repeat.state.coins,finish.state.coins);
   assert.deepEqual(repeat.state.teamwork,finish.state.teamwork);
  }
 });
 test(mode+" raid and auto-climb finish once, retain targeting and release no early prizes",()=>{
  const s=alphaMaxStats(newArenaManager(now),"none",now,rand).state;
  s.battleGroup=upgradeBattleGroup(s.battleGroup,100000000,52).group;
  const raid=beginRaid(s,10,42),legacy=beginRaid(s,10,42,undefined,1),tower=beginTower(s,true);
  assert.equal(raid.raidRun.version,3);
  assert.equal(legacy.raidRun.version,1);
  assert.ok(raid.raidRun.durationMs<legacy.raidRun.durationMs);
  for(const [state,run,combat,field,coins,resolve] of [
   [raid,raid.raidRun,raid.raidRun.durationMs,"raidFinished",RAID_CATALOG[10].coins,raidResult],
   [legacy,legacy.raidRun,legacy.raidRun.durationMs,"raidFinished",RAID_CATALOG[10].coins,raidResult],
   [tower,tower.tower.run,10000,"towerFinished",5,resolveTower]
  ]){
   const end=combat+wait;
   assert.equal(run.frozen.teamFocus,1);assert.equal(run.frozen.fightTiming,marker);
   assert.equal(state===tower?towerAttemptMs(run):raidAttemptMs(run),end);
   const battle=resolve(run);assert.equal(battle.outcome,"victory");
   assert.deepEqual(battle.events,resolve({...run,frozen:(instant?oldClock:fastClock)(run.frozen)}).events);
   const before=step(state,end-1);assert.equal(before[field],undefined);
   assert.equal(before.state.coins,state.coins);
   const finish=step(before.state,end);
   assert.equal(finish[field].finishedAtMs,now+end);assert.equal(finish[field].coins,coins);
   assert.equal(finish.state.coins,state.coins+coins);
   if(state===tower){
    const next=finish.state.tower.run;
    assert.equal(next.floor,2);assert.equal(next.startedAtMs,now+end);
    assert.equal(next.frozen.fightTiming,marker);assert.equal(towerAttemptMs(next),10000+wait);
   }
   for(const t of [end,end+1]){
    const repeat=step(finish.state,t);
    assert.equal(repeat[field],undefined);assert.equal(repeat.state.coins,finish.state.coins);
    assert.deepEqual(repeat.state.raidBuff,finish.state.raidBuff);
   }
  }
 });
}

test("opposite clock at frame zero, including paid boundaries, survives until the next live end",()=>{
 const duration=instant?15000:10000;
 for(const spent of [0,4999,5000,duration-1,duration,2*duration,2*duration+5000]){
  const s=arena();s.combatSession=(instant?oldClock:fastClock)(s.combatSession);
  const original=structuredClone(s.combatSession);
  const saved=enterArenaWithoutTestClan(reload(s),now+spent,rand).state;
  const paid=Math.floor(spent/duration),firstEnd=(paid+1)*duration;
  assert.equal(saved.combatSession.elapsedMs,spent);
  assert.equal(saved.combatSession.prizeCursor,paid);
  let active=saved;
  while(active.settledAtMs<now+firstEnd-1){
   const t=Math.min(active.settledAtMs+5000,now+firstEnd-1);
   const part=settleArenaLive(reload(active),t,rand,t);
   assert.equal(bouts(part),0);active=part.state;
   assert.equal(active.combatSession.seed,original.seed);
   assert.equal(active.combatSession.elapsedMs,t-now);
   assert.equal(active.combatSession.fightTiming,original.fightTiming);
  }
  const expected=settleGroupSession(active.combatSession,1);
  const done=settleArenaLive(reload(active),now+firstEnd,rand,now+firstEnd);
  const next=done.state.combatSession;
  assert.equal(bouts(done),1);assert.equal(next.fightTiming,marker);
  assert.equal(next.elapsedMs,0);assert.equal(next.prizeCursor,0);
  assert.equal(next.seed,(now+firstEnd)>>>0);
  assert.equal(done.state.coins,active.coins+expected.coins);
  for(const k of ["coinRemainder","teamworkRemainder"])assert.equal(next[k],expected.session[k]);
  let resumed=done.state;
  for(const dt of [0,1,5000,9999+wait,10000+wait]){
   const at=now+firstEnd+dt,r=settleArenaLive(reload(resumed),at,rand,at);
   assert.equal(bouts(r),Number(dt===10000+wait));
   resumed=r.state;
  }
 }
});
