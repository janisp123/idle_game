import test from "node:test";
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {readFileSync} from "node:fs";
import {Worker} from "node:worker_threads";
import {enterWithSchedule,needsSchedule,preparedBouts} from "../site/play/arena-return.mjs";
import {startGroupSession,settleGroupSession} from "../site/play/battle-group-timeline.mjs";
import {newArenaManager,enterArenaWithoutTestClan as enter} from "../site/play/arena-manager.mjs";
import {desiredArenaPlayer} from "../site/play/engine.mjs";
import {syncRecruitment} from "../site/play/battle-group.mjs";

const now=1800000000000,at=now+86400500;
function returning(){
 const state=newArenaManager(now,true);
 state.battleGroup=syncRecruitment(state.battleGroup,10);
 state.combatSession=startGroupSession(state.battleGroup,desiredArenaPlayer(state),1,73,{
  rules:10,arenaFavorites:[],classInstincts:true,partyWideBuffs:true,teamInstincts:1,
  teamFocus:1,classKitRevision:2,arenaLayoutRevision:1});
 Object.assign(state.combatSession,{elapsedMs:25509800,prizeCursor:2550});
 return state;
}
test("short, small, non-arena and bonus transitions stay serial",()=>{
 const s=returning();
 assert.equal(needsSchedule(s,now+2559999),false);
 assert.equal(needsSchedule(s,now+2560000),true);
 assert.equal(needsSchedule(newArenaManager(now,true),at),false);
 for(const patch of [{arenaOnly:false},{raidRun:{}},{tower:{run:{}}},{raidBuff:{expiresAtMs:now+1}},
     {combatSession:{...s.combatSession,raidBonus:{damage:.1}}},{combatSession:null}]){
  assert.equal(needsSchedule({...s,...patch},at),false);
 }
});
test("worker refusal, timeout, malformed result or mixed build pays once via the ordinary path",async()=>{
 const s=returning();
 for(const kind of ["blocked","timeout","bad-version","duplicate","short","bad-practice","error"]){
  let called=0,stopped=0,created=0;
  const create=()=>{
   if(kind==="blocked")throw Error("unavailable");
   created++;
   return {terminate(){stopped++;},postMessage({offset}){
    if(kind==="timeout")return;
    if(kind==="error")return this.onerror();
    const row={outcome:"victory",downtime:0,practice:Object.fromEntries(
     Array.from({length:7},(_,i)=>["member"+(i+1),kind==="bad-practice"?10001:10000]))};
    this.onmessage({data:{offset:kind==="duplicate"?0:offset,
      version:kind==="bad-version"?"previous":"current",rows:Array(kind==="short"?127:128).fill(row)}});
   }};
  };
  const out=await enterWithSchedule(s,at,(state,t)=>{
   called++;
   assert.equal(state,s);assert.equal(at,t);assert.equal(preparedBouts(s.combatSession),undefined);
   return 42;
  },"current",create,15);
  assert.equal(out,42,kind);assert.equal(called,1,kind);assert.equal(created,stopped,kind);
 }
});
test("built workers match all 256 serial bouts, a partial cursor and the entire settled save",async()=>{
 const state=returning(),s=state.combatSession;
 const src=readFileSync(new URL("../site/play/return.bundle.mjs",import.meta.url),"utf8");
 const version=createHash("sha256").update(src.slice(src.indexOf("\n")+1)).digest("hex");
 assert.ok(src.startsWith('const VIGIL_BOUT_BUILD="'+version+'";'));
 assert.ok(readFileSync(new URL("../site/play/play.bundle.mjs",import.meta.url),"utf8").includes(version));
 const serial=new Map();
 settleGroupSession(s,at-now,serial,false);
 const expected=enter(structuredClone(state),at,()=>.5);
 const create=url=>{
  const child=new Worker(new URL("./return-worker-node.mjs",import.meta.url),{workerData:url.href});
  const handle={postMessage:data=>child.postMessage(data),terminate:()=>child.terminate()};
  child.once("message",data=>handle.onmessage({data}));child.once("error",()=>handle.onerror());
  return handle;
 };
 const actual=await enterWithSchedule(state,at,(frozen,t)=>{
  assert.deepEqual(preparedBouts(s),serial);
  assert.equal(preparedBouts(structuredClone(s)),undefined);
  return enter(frozen,t,()=>.5);
 },version,create);
 assert.deepEqual(actual,expected);
 assert.equal(preparedBouts(s),undefined);
});
