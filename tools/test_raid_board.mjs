import "./test_raid_paced_clock.mjs";
import test from "node:test";
import assert from "node:assert/strict";
import {newArenaManager,enterArena,readArenaManager,enterArenaWithoutTestClan,settleArenaLive} from "../site/play/arena-manager.mjs";
import {beginRaid,raidResult,raidAttemptMs} from "../site/play/raid-session.mjs";
import {RAID_ROUND_MS} from "../site/play/raid-rules.mjs";
import {arenaReplaySpan} from "../site/play/arena-board.mjs";
import {raidBoardModel,raidBoardFrame,raidBoardSlice,raidMotion} from "../site/play/raid-view.mjs";
import {worldPlayback,readWorldReplay} from "../site/play/world-boss-view.mjs";
import {resolveRaid} from "../site/play/raid-encounters.mjs";
import {GROUP_IDS} from "../site/play/battle-group.mjs";

const now=1800000000000;
const state=enterArena(newArenaManager(now),now,()=>.5,now).state;
const {raidRun:run}=beginRaid(state,10,42,undefined,1);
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
 for(const round of [2,4,5])for(let i=0;i<24;i++){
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
 const attempt=beginRaid(state,10,2,undefined,1).raidRun;
 const board=raidBoardModel(attempt,raidResult(attempt));
 const start=23*RAID_ROUND_MS;
 const frames=Array.from({length:10},(_,i)=>project(board,start+i*500,start+i*500-500));
 assert.deepEqual(frames.map(f=>f.index),[388,398,398,398,398,398,398,398,398,398]);
 assert.deepEqual(frames.flatMap(f=>f.arrows.map(signature)),expected(board.events).filter(x=>x[0]>=376&&x[0]<=398));
 assert.ok(frames[0].arrows.length>1&&frames[1].arrows.length>1);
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
  const attempt=beginRaid(state,10,seed,undefined,1).raidRun;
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
   const last={};
   let motion=null,previous=null,quietHits=0,quietHeals=0,grouped=false;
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
     for(const id of moved){
      if(id in last)assert.ok(t-last[id]>=1000); // 500 ms samples round 750 ms up
      last[id]=t;
     }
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
 const attempt=beginRaid(state,10,2,undefined,1).raidRun,board=raidBoardModel(attempt,raidResult(attempt));
 const start=36*RAID_ROUND_MS;
 const at=(t,prev,now)=>raidMotion(board,start+t,raidBoardFrame(board,start+t),prev,now);
 const base=at(0,null,0),one=at(1000,base,1000),held=at(1749,one,1749),two=at(1750,held,1750);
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
 const attempt=beginRaid(state,50,42,undefined,1).raidRun,result=raidResult(attempt);
 const id="enemy:6",point=p=>[(p.x-1)/2,(p.y-1)/2];
 assert.equal(attempt.version,1);
 const dash=result.events[40];
 assert.deepEqual([dash.type,dash.actor,dash.tiles,dash.round],["dash",id,2,3]);
 const board=raidBoardModel(attempt,result),path=[],cues=[],relocations=[];
 const dashSteps=board.beats.filter(b=>b.origins[id]===40);
 assert.deepEqual(dashSteps.map(b=>b.at),[10500,11250]);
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

test("Queen Ant receipt groups only independent moves, waits for arrival and drains every delayed effect",()=>{
 const a="player:0",b="player:1",q="enemy:0";
 const unit=(x,y,size=1)=>({x,y,hp:100,maxHP:100,size});
 const events=[{vitals:{[a]:unit(1,1),[b]:unit(1,2),[q]:unit(5,1,3)}}];
 function emit(actor,target,damage,healing,dx=0){
  const vitals=structuredClone(events.at(-1).vitals);
  vitals[actor].x+=dx;
  events.push({actor,target,damage,healing,vitals});
 }
 emit(a,null,0,0,1);emit(b,null,0,0,1);emit(q,null,0,0,-1);
 emit(a,null,0,0,1);emit(b,q,2,0);emit(q,a,3,0);
 emit(a,a,0,2);emit(b,q,7,0);emit(q,a,4,0);
 const model=worldPlayback({events});
 assert.deepEqual(model.beats.map(m=>Object.keys(m.steps)),[[a,b,q],[a]]);
 let motion;
 const seen=[];
 const draw=(t,wanted)=>{
  const prior=motion;
  motion=raidMotion(model,t,wanted,prior,t);
  const frame=arenaReplaySpan(events,(prior?.index??0)+1,motion.index,motion);
  seen.push(...frame.arrows.map(signature));
  return frame.arrows.map(c=>c.eventIndex);
 };
 draw(0,0);draw(140,3);
 assert.deepEqual(draw(420,5),[5]); // unrelated shot during movement cooldown
 assert.deepEqual(draw(889,9),[]);
 assert.equal(motion.coords[a].x,2);
 assert.deepEqual(draw(890,9),[]);
 assert.equal(motion.coords[a].x,3);
 assert.deepEqual(draw(1069,9),[]);
 assert.deepEqual(draw(1070,9),[6,7,8,9]);
 assert.deepEqual(draw(1071,9),[]);
 assert.deepEqual(seen,expected(events));
});

test("Queen Ant followers wait for a vacated cell or a visible knockout",()=>{
 const a="player:4",b="player:5",q="enemy:0";
 const unit=y=>({x:4,y,hp:85,size:1});
 const start={vitals:{[a]:unit(5),[b]:unit(6),[q]:{x:5,y:2,size:3,hp:800}}};
 const move={actor:a,vitals:{...start.vitals,[a]:unit(4)}};
 const follow={actor:b,vitals:{...move.vitals,[b]:unit(5)}};
 const independent="player:6";
 const withThird=[start,move,follow].map(e=>({...e,vitals:{...e.vitals,[independent]:{...unit(0),x:2}}}));
 withThird.push({actor:independent,vitals:{...withThird.at(-1).vitals,[independent]:{...unit(0),x:3}}});
 assert.deepEqual(worldPlayback({events:withThird}).beats.map(m=>Object.keys(m.steps)),[[a,independent],[b]]);
 const model=worldPlayback({events:[start,move,follow]});
 assert.deepEqual(model.beats.map(m=>Object.keys(m.steps)),[[a],[b]]);
 const initial=raidMotion(model,0,0,null,0);
 const one=raidMotion(model,500,2,initial,500);
 assert.equal(raidMotion(model,679,2,one,679).coords[b].y,6);
 assert.equal(raidMotion(model,680,2,one,680).coords[b].y,5);
 const adjacent={vitals:{...start.vitals,[q]:{...start.vitals[q],y:3}}};
 const ko={actor:q,target:a,damage:85,vitals:{...adjacent.vitals,[a]:{...unit(5),hp:0}}};
 const cleared=worldPlayback({events:[adjacent,ko,{actor:b,vitals:{...ko.vitals,[b]:unit(5)}}]});
 const hit=raidMotion(cleared,500,2,raidMotion(cleared,0,0,null,0),500);
 assert.equal(hit.coords[b].y,6);
 assert.equal(raidMotion(cleared,517,2,hit,517).coords[b].y,5);
});

test("sparse personal damage and healing are not stretched over five seconds",()=>{
 const r=raidResult(run),vitals=r.events[0].vitals;
 const events=[r.events[0],{round:1,actor:"enemy:0",target:"player:0",damage:10,vitals},
  {round:1,actor:"player:4",target:"player:0",healing:5,vitals}];
 const model=raidBoardModel(run,{...r,events});
 assert.equal(raidBoardFrame(model,1),2);
 assert.deepEqual(project(model,1,0).arrows.map(signature),expected(events));
 assert.equal(raidBoardFrame(model,500),2);
});

test("v1/v2 active reload, delayed foreground movement, every impact and original settlement boundary",()=>{
 for(const version of [1,2]){
  const started=beginRaid(state,50,42,undefined,1),r=started.raidRun,f=r.frozen;
  const result=resolveRaid(GROUP_IDS.map(id=>f.players[id]),r.level,f.seed,f.teamworkLevel,r.buff,
   r.startedAtMs,f.groupCombatRules,r.clanBonus??null,f.staffEquipment===true,f.classInstincts===true,
   f.teamInstincts,f.teamFocus,version);
  const saved={...started,raidRun:{...r,version,durationMs:result.durationMs}};
  const restored=readArenaManager(JSON.stringify({...saved,settledAtMs:now+1000}));
  assert.deepEqual(raidResult(restored.raidRun).events,result.events);
  const model=raidBoardModel(restored.raidRun,result),seen=[],starts={};
  let previous;
  for(let t=0;t<result.durationMs;t+=37){
   if(t%5000>550&&t%5000<1500)continue;
   const motion=raidMotion(model,t,raidBoardFrame(model,t),previous,t);
   if(previous&&motion.moved.length){
    for(const id of motion.moved){
     if(id in starts)assert.ok(t-starts[id]>=750);
     starts[id]=t;
    }
   }
   if(previous&&motion.index>previous.index){
    const frame=arenaReplaySpan(model.events,previous.index+1,motion.index,motion);
    seen.push(...frame.arrows.map(signature));
   }
   previous=motion;
  }
  assert.equal(previous.next,model.beats.length);
  assert.deepEqual(seen,expected(result.events));
  const deadline=now+raidAttemptMs(restored.raidRun);
  const before=settleArenaLive(restored,deadline-1,()=>.5,deadline-1);
  assert.ok(before.state.raidRun);
  const finish=settleArenaLive(before.state,deadline,()=>.5,deadline);
  const away=enterArenaWithoutTestClan(restored,deadline,()=>.5);
  assert.deepEqual(finish.raidFinished,away.raidFinished);
  assert.equal(finish.raidFinished.finishedAtMs,deadline);
  assert.equal(finish.state.coins,away.state.coins);
  const repeat=enterArenaWithoutTestClan(readArenaManager(JSON.stringify(finish.state)),deadline+1,()=>.5);
  assert.equal(repeat.raidFinished,undefined);
  assert.equal(repeat.state.coins,finish.state.coins);
 }
});

test("one delayed second step cannot stall an unrelated first step or heal",()=>{
 const a="player:0",b="player:1",c="player:2",d="player:3",q="enemy:0";
 const unit=(x,y)=>({x,y,hp:40,maxHP:50,size:1});
 const events=[{vitals:{[a]:unit(1,1),[b]:unit(1,2),[c]:unit(1,3),[d]:unit(1,4),[q]:unit(4,1)}}];
 function emit(actor,target,damage,healing){
  const vitals=structuredClone(events.at(-1).vitals);
  if(!target)vitals[actor].x++;
  else vitals[target].hp+=healing-damage;
  events.push({actor,target,damage,healing,vitals});
 }
 emit(a);emit(c,q,2,0);emit(q,c,1,0);
 emit(a);emit(b);emit(q,a,3,0);
 emit(c,d,0,4);emit(q,a,2,0);
 const model=worldPlayback({events});
 let previous;
 const draw=(t,wanted)=>{
  const motion=raidMotion(model,t,wanted,previous,t);
  const frame=arenaReplaySpan(events,(previous?.index??0)+1,motion.index,motion);
  previous=motion;
  return {frame,ids:frame.arrows.map(e=>e.eventIndex),moved:motion.moved};
 };
 draw(0,0);
 assert.deepEqual(draw(10,3).ids,[2,3]);
 const independent=draw(510,8);
 assert.deepEqual(independent.moved,[b]);
 assert.deepEqual(independent.ids,[7]);
 assert.equal(independent.frame.positions[d].hp,44);
 assert.equal(independent.frame.positions[a].hp,40);
 assert.deepEqual(draw(759,8).moved,[]);
 assert.deepEqual(draw(760,8).moved,[a]);
 assert.deepEqual(draw(939,8).ids,[]);
 assert.deepEqual(draw(940,8).ids,[6,8]);
 assert.deepEqual(draw(941,8).ids,[]);
});


test("the World Boss reader keeps legacy boards and reconstructs every compact cue",()=>{
 const a="player:0",b="enemy:0",a10={x:1,y:0,size:1,hp:10,maxHP:10},
  a8={...a10,hp:8},b10={x:2,y:0,size:3,hp:10,maxHP:10},b0={...b10,hp:0};
 const board={encoding:"vitals-delta-1",outcome:"boss_defeated",
  formation:[{id:a,side:"player"},{id:b,side:"enemy"}],events:[
   {actor:null,target:null,damage:0,healing:0,vitals:{[a]:a10,[b]:b10}},
   {actor:b,target:a,damage:2,healing:0,vitals:{[a]:a8}},
   {actor:a,target:a,damage:0,healing:2,vitals:{[a]:a10}},
   {actor:a,target:b,damage:10,healing:0,vitals:{[b]:b0}}]};
 const expanded=readWorldReplay(board);
 const legacy={events:[{vitals:{[a]:a10,[b]:b10}}]};
 assert.equal(readWorldReplay(legacy),legacy);
 assert.deepEqual(expanded.events.map(({actor,target,damage,healing,vitals})=>[actor,target,damage,healing,vitals[a].hp,vitals[b].hp]),
  [[null,null,0,0,10,10],[b,a,2,0,8,10],[a,a,0,2,10,10],[a,b,10,0,10,0]]);
 assert.deepEqual(Object.keys(board.events[3].vitals),[b]);
 assert.throws(()=>readWorldReplay({...board,encoding:"unknown-v3"}),/Unknown/);
 assert.throws(()=>readWorldReplay({...board,events:[board.events[1]]}),/snapshot/);
});
