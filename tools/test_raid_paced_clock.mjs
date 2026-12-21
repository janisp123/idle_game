import test from "node:test";
import assert from "node:assert/strict";
import {pathToFileURL} from "node:url";
import {resolve} from "node:path";
import {newArenaManager,enterArenaWithoutTestClan,readArenaManager} from "../site/play/arena-manager.mjs";
import {beginRaid,advanceRaid,raidResult,raidAttemptMs,validRaidRun} from "../site/play/raid-session.mjs";
import {RAID_PACED_ATTEMPT_VERSION,RAID_PACED_TAIL_MS,RAID_ROUND_MS,validRaidVersion} from "../site/play/raid-rules.mjs";
import {raidBoardModel,raidBoardFrame,raidTimeline,raidRoundAt} from "../site/play/raid-board-model.mjs";
import {raidMotion,RAID_MOVE_MS} from "../site/play/raid-playback.mjs";
import {arenaReplaySpan} from "../site/play/arena-board.mjs";

const now=1800000000000,rand=()=>.5;
const state=enterArenaWithoutTestClan(newArenaManager(now),now,rand).state;
const input={...state,coins:4321};
const simulate=(seed)=>{
 const {raidRun:old}=beginRaid(input,10,seed,undefined,1);
 const reference=raidResult(old);
 const clock=raidTimeline(reference,true);
 const fast={...old,version:RAID_PACED_ATTEMPT_VERSION,durationMs:clock.durationMs};
 return {old,reference,clock,fast};
};

test("paced Ironjaw skips empty time without changing one seeded combat event",()=>{
 for(const seed of [2,42]){
  const {old,fast,reference,clock}=simulate(seed);
  assert.equal(old.version,1); // Explicit historical fixture.
  assert.equal(validRaidVersion(fast.version),false);
  assert.equal(validRaidRun(fast),true);
  assert.ok(fast.durationMs<old.durationMs/2,"at least half the old padded clock removed");
  assert.deepEqual(raidResult(fast).events,reference.events);
  assert.equal(raidResult(fast).outcome,reference.outcome);
  assert.equal(raidResult(fast).rounds,reference.rounds);
  assert.equal(clock.durationMs,fast.durationMs);
  assert.equal(raidRoundAt(clock,fast.durationMs-1),reference.rounds);
  assert.equal(raidBoardFrame(clock,fast.durationMs-RAID_PACED_TAIL_MS),reference.events.length-1);
  process.stdout.write("Ironjaw seed "+seed+": "+old.durationMs+"ms → "+fast.durationMs+"ms\n");
 }
});

test("paced personal raids paint every impact and respect individual movement spacing at foreground cadence",()=>{
 const {fast}=simulate(2);
 const b=raidBoardModel(fast,raidResult(fast));
 const effects=b.events.flatMap((e,i)=>e.damage>0||e.healing>0?[i]:[]);
 const seen=[],starts=new Map();
 let previous=null,grouped=false;
 for(let t=0;t<fast.durationMs;t+=50){
  if(t>6000&&t<6900)continue; // Bounded foreground delay; no fictional replay.
  const index=raidBoardFrame(b,t);
  const next=raidMotion(b,t,index,previous,t);
  const frame=arenaReplaySpan(b.events,(previous?.index??0)+1,next.index,next);
  for(const id of next.moved){
   const from=previous?.coords[id],to=next.coords[id];
   assert.ok(from&&to);
   assert.equal(Math.max(Math.abs(from.x-to.x),Math.abs(from.y-to.y)),2);
   if(starts.has(id))assert.ok(t-starts.get(id)>=RAID_MOVE_MS);
   starts.set(id,t);
  }
  grouped||=next.moved.length>1;
  seen.push(...frame.arrows.map(x=>x.eventIndex));
  previous=next;
 }
 assert.equal(previous.index,b.events.length-1);
 assert.equal(previous.next,b.beats.length);
 assert.ok(grouped);
 assert.equal(seen.length,new Set(seen).size,"no repeated effects");
 assert.deepEqual(seen.toSorted((a,b)=>a-b),effects);
});

test("delayed terminal knockout, occupied-cell move, next step and hit drain before payout",()=>{
 const vitals={
  "player:0":{x:0,y:0,hp:10,maxHP:10},
  "player:1":{x:0,y:1,hp:10,maxHP:10},
  "enemy:0":{x:3,y:0,hp:10,maxHP:10},
  "enemy:1":{x:1,y:0,hp:5,maxHP:5},
 };
 const start={round:0,type:"start",vitals:structuredClone(vitals)};
 const add=(type,actor,target,change,extra={})=>{
  Object.assign(vitals[target],change);
  return {round:1,type,actor,target,...extra,vitals:structuredClone(vitals)};
 };
 const events=[start,
  add("attack","player:1","enemy:1",{hp:0},{damage:5}),
  add("move","player:0","player:0",{x:1}),
  add("move","player:0","player:0",{x:2}),
  add("attack","player:0","enemy:0",{hp:0},{damage:10}),
 ];
 const b=raidTimeline({events,rounds:1},true),shown=[],moved=[];
 let motion=null;
 for(let t=0;t<b.durationMs;t+=50){
  if(t>50&&t<950)continue; // The first knockout is visible before a late frame.
  const next=raidMotion(b,t,raidBoardFrame(b,t),motion,t);
  const frame=arenaReplaySpan(b.events,(motion?.index??0)+1,next.index,next);
  shown.push(...frame.arrows.map(cue=>[cue.eventIndex,t]));
  if(next.moved.includes("player:0"))moved.push(t);
  motion=next;
 }
 assert.deepEqual(shown.map(x=>x[0]),[1,4]);
 assert.equal(moved.length,2);
 assert.ok(moved[0]>shown[0][1]);
 assert.ok(moved[1]-moved[0]>=RAID_MOVE_MS);
 assert.ok(shown[1][1]-moved[1]>=180);
 assert.ok(b.durationMs-shown[1][1]>=500);
 const resume=raidMotion(b,b.durationMs-1,b.events.length-1,null,b.durationMs-1);
 assert.equal(resume.seek,true);
 assert.equal(resume.index,b.events.length-1);
 assert.equal(resume.next,b.beats.length);
 assert.deepEqual(resume.moved,[]);
});

test("bridge preserves legacy v1/v2 board data and paced opening actions",async()=>{
 const {old,fast,reference,clock}=simulate(42);
 const opening=reference.events.flatMap((e,i)=>i>0&&e.round===0?[i]:[]);
 assert.ok(opening.length>0);
 assert.deepEqual(clock.rounds[1].slice(0,opening.length),opening);
 if(!process.env.VIGIL_PREVIOUS_ASSETS)return;
 const path=module=>pathToFileURL(resolve(process.env.VIGIL_PREVIOUS_ASSETS,module));
 const prior=await import(path("raid-session.mjs")), priorView=await import(path("raid-view.mjs"));
 for(const version of [1,2]){
  let run={...old,version};
  if(version===2){
   // Determine exact historical v2 duration using the original resolver.
   const {resolveRaid}=await import(path("raid-encounters.mjs"));
   const f=run.frozen;
   const r=resolveRaid(Object.values(f.players),run.level,f.seed,f.teamworkLevel,run.buff,
    run.startedAtMs,f.groupCombatRules,run.clanBonus??null,f.staffEquipment===true,
    f.classInstincts===true,f.teamInstincts,f.teamFocus,version);
   run={...run,durationMs:r.durationMs};
  }
  const exact=priorView.raidBoardModel(run,prior.raidResult(run));
  const {clock:_,durationMs:__,...current}=raidBoardModel(run,raidResult(run));
  assert.deepEqual(current,exact);
 }
 assert.equal(raidBoardFrame(clock,1)>=opening.at(-1),true);
 assert.equal(raidResult(fast).outcome,reference.outcome);
});

test("paced raid persists and settles exactly once; legacy reader rejects even a five-second multiple",async()=>{
 const {old,fast,reference}=simulate(42);
 const full=JSON.stringify({...input,raidRun:fast});
 const loaded=readArenaManager(full);
 assert.ok(loaded);
 assert.deepEqual(loaded.raidRun,fast);
 const deadline=now+raidAttemptMs(fast);
 const waiting=advanceRaid(loaded,deadline-1);
 assert.equal(waiting.finished,null);
 const complete=advanceRaid(waiting.state,deadline);
 assert.equal(complete.state.raidRun,null);
 assert.equal(complete.finished.outcome,reference.outcome);
 assert.equal(complete.finished.finishedAtMs,deadline);
 const oldFinish=advanceRaid({...input,raidRun:old},now+raidAttemptMs(old));
 assert.equal(complete.finished.coins,oldFinish.finished.coins);
 const persisted=readArenaManager(JSON.stringify(complete.state));
 assert.equal(persisted.coins,complete.state.coins);
 assert.equal(persisted.raidRun,null);
 assert.throws(()=>advanceRaid(persisted,deadline),/Invalid raid clock/);
 const second=enterArenaWithoutTestClan(persisted,deadline,rand);
 const withoutReceipt=enterArenaWithoutTestClan({...persisted,raidLast:null},deadline,rand);
 assert.equal(second.state.coins,withoutReceipt.state.coins);
 assert.deepEqual(second.state.raidLast,complete.state.raidLast);
 const inaccurate={...fast,durationMs:fast.durationMs+500};
 assert.equal(advanceRaid({...input,raidRun:inaccurate},deadline).interrupted,true);
 if(process.env.VIGIL_PREVIOUS_ASSETS){
  const legacy=await import(pathToFileURL(resolve(process.env.VIGIL_PREVIOUS_ASSETS,"raid-session.mjs")));
  assert.equal(legacy.validRaidRun(old),true);
  assert.equal(legacy.validRaidRun({...fast,durationMs:old.durationMs}),false);
  assert.equal(old.durationMs%RAID_ROUND_MS,0);
 }
});

test("new attempts write the faster clock without retagging an existing fight",()=>{
 const saved=beginRaid(input,10,42,undefined,1);
 const live=beginRaid(input,10,42);
 assert.equal(live.raidRun.version,RAID_PACED_ATTEMPT_VERSION);
 assert.equal(saved.raidRun.version,1);
 assert.deepEqual(live.raidRun.frozen,saved.raidRun.frozen);
 assert.deepEqual(readArenaManager(JSON.stringify(saved)).raidRun,saved.raidRun);
 assert.deepEqual(raidResult(live.raidRun).events,raidResult(saved.raidRun).events);
 assert.ok(live.raidRun.durationMs<saved.raidRun.durationMs/2);
});
