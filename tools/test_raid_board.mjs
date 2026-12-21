import test from "node:test";
import assert from "node:assert/strict";
import {newArenaManager,enterArena} from "../site/play/arena-manager.mjs";
import {beginRaid,raidResult} from "../site/play/raid-session.mjs";
import {RAID_ROUND_MS} from "../site/play/raid-rules.mjs";
import {arenaReplaySpan} from "../site/play/arena-board.mjs";
import {raidBoardModel,raidBoardFrame,raidBoardSlice,raidMotion} from "../site/play/raid-view.mjs";
const now=1800000000000;
const state=enterArena(newArenaManager(now),now,()=>.5,now).state;
const {raidRun:run}=beginRaid(state,10,42);
test("Raid board faithfully projects Ironjaw and six minions without changing recorded combat",()=>{
 const recorded=raidResult(run),original=structuredClone(recorded.events);
 const board=raidBoardModel(run,recorded);
 assert.equal(board.formation.length,14);
 assert.equal(board.names["enemy:0"],"Ironjaw the Exiled");
 assert.equal(board.formation.find(f=>f.id==="enemy:0").size,3);
 assert.deepEqual(board.formation.filter(f=>f.side==="enemy").slice(1).map(f=>f.size),Array(6).fill(1));
 assert.equal(board.events.length,original.length);
 for(const [i,event] of board.events.entries()){
  assert.equal(event.damage,original[i].damage);assert.equal(event.actor,original[i].actor);
  for(const [id,p] of Object.entries(event.vitals)){
   const old=original[i].vitals[id],pad=id==="enemy:0"?0:1;
   assert.equal(p.x,2*old.x+pad);assert.equal(p.y,2*old.y+pad);assert.equal(p.hp,old.hp);
   assert.ok(p.x>=0&&p.y>=0&&p.x+p.size<=board.boardWidth&&p.y+p.size<=board.boardHeight);
  }
 }
 assert.deepEqual(recorded.events,original);
});
test("Raid playback follows round timing and reaches the recorded result",()=>{
 const board=raidBoardModel(run,raidResult(run));
 assert.equal(raidBoardFrame(board,0),0);
 const mid=raidBoardFrame(board,RAID_ROUND_MS/2);
 assert.ok(mid>0);assert.equal(board.events[mid].round,1);
 assert.equal(raidBoardFrame(board,run.durationMs),board.events.length-1);
});

const project=(board,t,previous)=>{
 const {index,first}=raidBoardSlice(board,t,previous);
 return arenaReplaySpan(board.events,first,index);
};
const signature=a=>[a.eventIndex,a.kind,a.actor,a.target,a.amount];
const expected=events=>events.flatMap((e,i)=>[
 ...(e.damage>0?[[i,"damage",e.actor,e.target,e.damage]]:[]),
 ...(e.healing>0?[[i,"heal",e.actor,e.target,e.healing]]:[])
]);

test("raid movement shares a phase and mixed effects preserve every source, target and amount",()=>{
 const recorded=raidResult(run),initial=structuredClone(recorded.events[0]);
 const events=[initial],boss="enemy:0",a="player:0",b="player:1",add="enemy:2";
 function log(type,actor,target,extra={},move=false){
  const vitals=structuredClone(events.at(-1).vitals);
  if(move)vitals[actor].x++;
  events.push({type,actor,target,round:1,vitals,...extra});
 }
 log("approach",a,boss,{},true);
 log("approach",b,boss,{},true);
 log("miss",boss,a,{damage:0});
 // Deliberately keep HP unchanged. Only the explicit applied fields count.
 log("hit",boss,a,{damage:5});
 log("heal",b,a,{healing:5});
 log("heal",boss,boss,{healing:7});
 log("splash",a,add,{damage:3});
 log("bleed",add,b,{damage:3});
 log("heal",a,a,{healing:3,fromDamage:3});
 log("heal",boss,add,{healing:2});
 log("block",b,boss,{damage:1});
 log("hit",b,boss,{damage:1});
 log("heal",b,b,{healing:0});
 log("effect",add,boss,{damage:4,healing:1});
 log("engage",null,null,{round:3});
 const copy=structuredClone(events),board=raidBoardModel(run,{...recorded,events});
 const first=project(board,500,0);
 assert.deepEqual(first.arrows.filter(x=>x.kind==="move"),[]);
 for(const id of [a,b])assert.equal(first.positions[id].x,board.events[0].vitals[id].x+2);
 for(const ticks of [[0,500,1000,1500,2000,2500,3000,3500,4000,4500,4999],[0,3100,4999],[0,2400,5000]]){
  const cues=[];let previous=null,through=-1;
  for(const time of ticks){
   const frame=project(board,time,previous);previous=time;
   assert.equal(frame.positions,board.events[frame.index].vitals);
   if(through===frame.index)continue;
   through=frame.index;
   for(const cue of frame.arrows.filter(x=>x.kind!=="move")){
    const original=board.events[cue.eventIndex];
    assert.equal(cue.from,original.vitals[original.actor]);assert.equal(cue.to,original.vitals[original.target]);
    cues.push(signature(cue));
   }
  }
  assert.deepEqual(cues,expected(events));
 }
 assert.deepEqual(events,copy);
 assert.deepEqual(project(board,5000).arrows,[]);
 assert.deepEqual(project(board,9999).positions,project(board,4999).positions);
 assert.deepEqual(project(board,0,4900).arrows,[]);
 assert.deepEqual(project(board,2400,4900),project(board,2400));
});

test("recorded raid cues survive tick sampling, terminal stays on the recorded boundary",()=>{
 const r=raidResult(run),board=raidBoardModel(run,r),cues=[];
 let previous=0,last=0;
 for(let t=500;t<run.durationMs;t+=500){
  const frame=project(board,t,previous);previous=t;
  assert.ok(frame.index<r.events.length-1);
  if(frame.index===last)continue;
  last=frame.index;
  cues.push(...frame.arrows.filter(x=>x.kind!=="move").map(signature));
 }
 assert.ok(cues.length>0);
 assert.deepEqual(cues,expected(r.events));
 assert.equal(project(board,run.durationMs).index,r.events.length-1);
});

test("busy raid cues sample every 500 ms and keep the last cue before settlement",()=>{
 const recorded=raidResult(run),events=[structuredClone(recorded.events[0])];
 // Two normal busy rounds separated by silence, then a busy final round.
 for(const round of [2,4,5])for(let i=0;i<12;i++){
  const vitals=structuredClone(events.at(-1).vitals);
  const actor="player:"+i%2;
  if(i%3===0)vitals[actor].x+=i<6?1:-1;
  events.push({round,type:"hit",actor,target:"enemy:0",damage:i+1,vitals});
 }
 events.push({round:6,type:"victory",vitals:events.at(-1).vitals});
 const board=raidBoardModel(run,{...recorded,rounds:5,durationMs:25000,events});
 const regular=Array.from({length:50},(_,i)=>i*500);
 const collect=ticks=>{
  const cues=[];let previous=null;
  for(const t of ticks){
   const f=project(board,t,previous);
   previous=t;
   cues.push(...f.arrows.map(signature));
  }
  return cues;
 };
 const all=arenaReplaySpan(board.events,1,events.length-2).arrows.map(signature);
 assert.deepEqual(collect(regular),all);
 // Lose the last sample into silence, into another busy round, and at exit.
 for(const skip of [9500,19500,24500]){
  assert.deepEqual(collect(regular.filter(t=>t!==skip)),all,"missed tick "+skip);
 }
 assert.equal(new Set(regular.slice(10,20).map(t=>raidBoardFrame(board,t))).size,10);
 assert.equal(raidBoardFrame(board,24000),events.length-2);
 assert.equal(raidBoardFrame(board,25000),events.length-1);
 assert.deepEqual(project(board,10500).arrows,[]);
 assert.deepEqual(project(board,20000,20000).arrows,[]);
 const reload=structuredClone(board);
 assert.deepEqual(project(reload,20000,19000),project(board,20000,19000));
 assert.deepEqual(project(reload,20000,5000),project(board,20000));
 assert.deepEqual(project(reload,20000,21000),project(board,20000));
});

test("Ironjaw seed 2 round 24 samples impacts independently of a single group step",()=>{
 const attempt=beginRaid(state,10,2).raidRun;
 const board=raidBoardModel(attempt,raidResult(attempt));
 const start=23*RAID_ROUND_MS;
 const frames=Array.from({length:10},(_,i)=>project(board,start+i*500,start+i*500-500));
 assert.deepEqual(frames.map(f=>f.index),[380,385,387,388,389,392,394,396,397,398]);
 assert.ok(frames.every(f=>f.arrows.every(a=>a.kind!=="move")));
 assert.equal(board.beats.filter(b=>b.at>=start&&b.at<start+RAID_ROUND_MS).length,1);
 const resumed=raidBoardModel(structuredClone(attempt),raidResult(attempt));
 const boundary=start+RAID_ROUND_MS;
 const next=project(resumed,boundary);
 const catchup=project(resumed,boundary,boundary-1000);
 assert.deepEqual(catchup.arrows,[...frames.at(-1).arrows,...next.arrows]);
 assert.deepEqual(project(resumed,boundary,boundary-500).arrows,next.arrows);
 assert.deepEqual(project(resumed,boundary,boundary).arrows,[]);
});

test("live Ironjaw steps stay grouped, one square at a time, independently of ordered effects",()=>{
 for(const seed of [42,2,3]){
  const attempt=beginRaid(state,10,seed).raidRun;
  const result=raidResult(attempt),board=raidBoardModel(attempt,result);
  const pitch=board.gridPitch;
  assert.equal(pitch,2);
  const ids=Object.keys(result.events[0].vitals);
  const paths=()=>Object.fromEntries(ids.map(id=>[id,[]]));
  const recorded=paths();
  for(const [i,e] of result.events.entries())if(i)for(const id of ids){
   const a=result.events[i-1].vitals[id],b=e.vitals[id];
   if(a.x!==b.x||a.y!==b.y)recorded[id].push([b.x,b.y]);
  }
  for(const late of [false,true]){
   const seen=paths(),cues=[];
   let motion=null,previous=null,last=-Infinity,quietHits=0,quietHeals=0,grouped=false;
   for(let t=0;t<attempt.durationMs;t+=500){
    if(late&&t%5000===500)continue;
    const {index,first}=raidBoardSlice(board,t,previous);
    const next=raidMotion(board,t,index,motion,t);
    const frame=arenaReplaySpan(board.events,first,index,next);
    const occupied=new Set(),moved=[];
    for(const id of ids){
     const p=frame.positions[id],a=motion?.coords[id]??p;
     const x=(p.x+p.size/2-1.5)/pitch,y=(p.y+p.size/2-1.5)/pitch;
     assert.ok(Number.isInteger(x)&&Number.isInteger(y));
     if(p.hp){
      assert.ok(!occupied.has(x+","+y));occupied.add(x+","+y);
     }
     if(a.x!==p.x||a.y!==p.y){
      assert.equal(Math.max(Math.abs(p.x-a.x),Math.abs(p.y-a.y)),pitch);
      seen[id].push([x,y]);moved.push(id);
     }
    }
    if(moved.length){
     assert.ok(t-last>=1000);last=t;
     grouped||=moved.some(id=>id.startsWith("player"))&&moved.some(id=>id.startsWith("enemy"));
    }
    for(const cue of frame.arrows){
     assert.ok(["damage","heal"].includes(cue.kind));
     assert.equal(cue.from.x,frame.positions[cue.actor].x);
     assert.equal(cue.to.y,frame.positions[cue.target].y);
     if(!moved.length)cue.kind==="damage"?quietHits++:quietHeals++;
     cues.push(signature(cue));
    }
    previous=t;motion=next;
   }
   assert.ok(grouped&&quietHits&&quietHeals);
   assert.deepEqual(seen,recorded);
   assert.deepEqual(cues,expected(result.events));
  }
 }
});

test("late intercept cannot compress two steps or animate a seek",()=>{
 const attempt=beginRaid(state,10,2).raidRun,board=raidBoardModel(attempt,raidResult(attempt));
 const start=36*RAID_ROUND_MS;
 const at=(t,prev,now)=>raidMotion(board,start+t,raidBoardFrame(board,start+t),prev,now);
 const base=at(0,null,0),one=at(1000,base,1000),held=at(1500,one,1999),two=at(2000,held,2000);
 assert.equal(one.next,base.next+1);
 assert.equal(held.next,one.next);
 assert.equal(two.next,one.next+1);
 const id="enemy:3";
 assert.deepEqual([one.coords[id],two.coords[id]],[{x:5,y:9},{x:7,y:9}]);
 const seek=at(2000,null,0);
 assert.ok(seek.seek);
 assert.deepEqual(seek.coords,two.coords);
 assert.ok(at(0,two,2500).seek);
 assert.ok(at(10000,two,10000).seek);
});

test("level 50 seed 42 v1 event 40 shows both Swiftblade dash steps before settlement",()=>{
 const attempt=beginRaid(state,50,42).raidRun,result=raidResult(attempt);
 const id="enemy:6",point=p=>[(p.x-1)/2,(p.y-1)/2];
 assert.equal(attempt.version,1);
 const dash=result.events[40];
 assert.deepEqual([dash.type,dash.actor,dash.tiles,dash.round],["dash",id,2,3]);
 const board=raidBoardModel(attempt,result),path=[],cues=[],relocations=[];
 let motion=null;
 for(let t=0;t<attempt.durationMs;t+=500){
  const {index,first}=raidBoardSlice(board,t,motion?.elapsed);
  const next=raidMotion(board,t,index,motion,t);
  const frame=arenaReplaySpan(board.events,first,index,next);
  cues.push(...frame.arrows.map(signature));
  const occupied=new Set();
  for(const [unit,p] of Object.entries(frame.positions)){
   const a=motion?.coords[unit]??p;
   const distance=Math.abs(p.x-a.x)+Math.abs(p.y-a.y);
   if(next.relocations?.includes(unit))relocations.push([unit,...point(p)]);
   else assert.ok(distance===0||distance===board.gridPitch);
   // Reserve every rendered cell of the boss, not just its centre.
   if(p.hp)for(let x=p.x;x<p.x+p.size;x++)for(let y=p.y;y<p.y+p.size;y++){
    const cell=x+","+y;
    assert.ok(!occupied.has(cell),unit+" overlaps at "+t);
    occupied.add(cell);
   }
  }
  if(t===10000||t>10000&&t<15000&&next.coords[id]!==motion.coords[id])
   path.push([t,...point(next.coords[id])]);
  motion=next;
 }
 assert.deepEqual(path,[[10000,6,1],[10500,6,2],[11500,6,3]]);
 // Event 142 also records two steps, but both corners are legal.
 assert.equal(result.events[142].type,"dash");
 assert.deepEqual(relocations,[[id,1,4]]);
 assert.deepEqual(cues,expected(result.events));
 assert.equal(motion.next,board.beats.length);
 assert.equal(raidBoardFrame(board,attempt.durationMs),result.events.length-1);
 for(const [unit,p] of Object.entries(board.events.at(-1).vitals)){
  assert.deepEqual([motion.coords[unit].x,motion.coords[unit].y],[p.x,p.y]);
 }
});
