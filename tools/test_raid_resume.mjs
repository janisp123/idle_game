import test from "node:test";
import assert from "node:assert/strict";
import {newArenaManager,enterArenaWithoutTestClan,readArenaManager,settleArenaLive} from "../site/play/arena-manager.mjs";
import {beginRaid,advanceRaid,raidResult,raidAttemptMs} from "../site/play/raid-session.mjs";
import {RAID_ROUND_MS,RAID_MAX_ROUNDS} from "../site/play/raid-rules.mjs";
const now=1800000000000,rand=()=>.5;
const state=enterArenaWithoutTestClan(newArenaManager(now),now,rand).state;
const start={...state,coins:4321};
const {raidRun}=beginRaid(start,10,42,undefined,1);
const altered=structuredClone(raidRun);
altered.durationMs+= (altered.durationMs===RAID_MAX_ROUNDS*RAID_ROUND_MS?-1:1)*RAID_ROUND_MS;
const reload=()=>readArenaManager(JSON.stringify({...start,raidRun:altered}));
test("account resume releases a mismatched in-flight raid without resetting progress or awarding a guessed result",()=>{
 for(const t of [now,now+altered.durationMs]){
  const loaded=reload();
  assert.throws(()=>raidResult(loaded.raidRun),/Raid duration does not match frozen combat/);
  const out=enterArenaWithoutTestClan(loaded,t,rand);
  assert.equal(out.raidInterrupted,true);
  assert.equal(out.state.raidRun,null);
  assert.equal(out.state.coins,4321);
  assert.deepEqual(out.state.battleGroup,loaded.battleGroup);
  assert.deepEqual(out.state.raidBuff,loaded.raidBuff);
  assert.deepEqual(out.state.raidLast,loaded.raidLast);
  assert.equal(out.state.settledAtMs,t);
  assert.ok(readArenaManager(JSON.stringify(out.state)));
  assert.equal(settleArenaLive(out.state,t,rand,now).raidInterrupted,undefined);
 }
});
test("matching saved raids still resume and settle normally",()=>{
 const saved=readArenaManager(JSON.stringify({...start,raidRun}));
 const result=raidResult(saved.raidRun);
 const mid=advanceRaid(saved,now+1000);
 assert.equal(mid.state.raidRun, saved.raidRun);
 const deadline=now+raidAttemptMs(raidRun);
 assert.equal(advanceRaid(mid.state,deadline-1).finished,null);
 const end=advanceRaid(mid.state,deadline);
 assert.equal(end.state.raidRun,null);
 assert.equal(end.finished.outcome,result.outcome);
});
