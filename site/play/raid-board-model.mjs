import {ARENA_SAMPLE_MS,arenaDisplayIndex} from "./arena-display.mjs";
import {RAID_MOVE_MS,movementDependencies} from "./raid-playback.mjs";
import {solidArenaTile} from "./arena-tactics.mjs";
import {RAID_ROUND_MS,RAID_PACED_ATTEMPT_VERSION,RAID_PACED_TAIL_MS} from "./raid-rules.mjs?v=raid-002";
import {GROUP_CLASSES} from "./battle-group-classes.mjs?v=group-001";
import {GROUP_IDS} from "./battle-group.mjs?v=group-001";
import {teamArenaWidth} from "./team-combat.mjs?v=raid-002";

// The old raid resolver stores single-cell coordinates even for bosses.
// Leave it unchanged: two drawing units per logical square give the large
// token room without covering neighboring 1×1 units.
export function raidBoardModel(run,result){
 const {pacedTimeline}=result;
 const timeline=pacedTimeline??raidTimeline(result,run.version===RAID_PACED_ATTEMPT_VERSION);
 const formation=[],names={};
 for(const [side,team] of [["player",GROUP_IDS.map(id=>run.frozen.players[id])],["enemy",result.enemies]]){
  team.forEach((unit,i)=>{
   const id=side+":"+i,boss=side==="enemy"&&i===0;
   formation.push({id,side,role:unit.role,size:boss?3:1,...(boss?{bossStyle:"raid"}:{})});
   names[id]=side==="enemy"?unit.name:GROUP_CLASSES[unit.classId].name;
  });
 }
 return {...timeline,formation,names,gridPitch:2,boardWidth:2*teamArenaWidth(result.terrain,run.frozen.groupCombatRules)+1,
  boardHeight:2*Math.max(GROUP_IDS.length,result.enemies.length)+1};
}

export function raidTimeline(result,paced=false){
 const phases=[],beats=[],finalRound=paced?result.rounds:result.durationMs/RAID_ROUND_MS;
 const rounds=[],clock=paced?[0]:null;
 const events=result.events.map((event,index)=>{
  // The hard-limit resolver appends its terminal record in the following
  // logical round. Display it in the final real window without changing it.
  if(index>0)(rounds[paced?Math.max(1,Math.min(event.round,finalRound)):event.round]??=[]).push(index);
  const vitals=Object.fromEntries(Object.entries(event.vitals).map(([id,v])=>{
   const boss=id==="enemy:0",pad=boss?0:1;
   return [id,{...v,x:2*v.x+pad,y:2*v.y+pad,size:boss?3:1}];
  }));
  return {...event,vitals};
 });
 let at=0;
 for(let round=paced?1:0;round<=finalRound;round++){
  const indices=rounds[round],firstBeat=beats.length;
  if(paced)clock[round]=at;
  if(indices){
   phases[round]=raidPhases(events,indices,round===finalRound,paced);
   movementBeats(events,indices,paced?at:(round-1)*RAID_ROUND_MS+ARENA_SAMPLE_MS,beats,result);
  }
  if(paced){
   // Static clocks: reserve enough space for every distinct impact wave and
   // every grouped step, including a fighter moving again next round.
   const lastStep=Math.max(at,...beats.slice(firstBeat).map(beat=>beat.at+RAID_MOVE_MS));
   at=Math.max(at+ARENA_SAMPLE_MS*(phases[round]?.length??1),lastStep);
  }
 }
 if(!paced)for(let round=finalRound+1;round<rounds.length;round++){
  if(rounds[round])phases[round]=raidPhases(events,rounds[round],false);
 }
 return {rounds,phases,beats,needs:movementDependencies(events,beats),clock,finalRound,events,
  durationMs:paced?at+RAID_PACED_TAIL_MS:result.durationMs};
}

export function raidRoundAt(model,elapsed){
 if(!model.clock)return Math.floor(elapsed/RAID_ROUND_MS)+1;
 let lo=1,hi=model.finalRound;
 while(lo<hi){
  const mid=Math.ceil((lo+hi)/2);
  if(model.clock[mid]<=elapsed)lo=mid;
  else hi=mid-1;
 }
 return lo;
}
// Dash records the endpoint of two cardinal moves. Only reconstruct a
// midpoint when the frozen board and occupancy leave exactly one route.
function dashMiddle(result,i,id){
 const e=result.events[i],map=result.arenaMap;
 if(e.type!=="dash"||e.actor!==id||e.tiles!==2||!map)return null;
 const before=result.events[i-1].vitals,a=before[id],p=e.vitals[id];
 const free=[[1,0],[-1,0],[0,1],[0,-1]].map(([dx,dy])=>({x:a.x+dx,y:a.y+dy}))
  .filter(({x,y})=>x>=0&&x<map.width&&y>=0&&y<map.height&&
   Math.abs(p.x-x)+Math.abs(p.y-y)===1&&!solidArenaTile(map,x,y)&&
   !Object.values(before).some(v=>v.hp>0&&v.x===x&&v.y===y));
 return free.length===1?free[0]:null;
}
// A beat is a group of recorded coordinate changes, independent of impacts.
// Keep swaps atomic. A second step by the same fighter needs another beat.
// Do not fill a fallen fighter's square before its knockout is visible.
function movementBeats(events,indices,start,beats,result){
 const batches=[],ready=new Map(),vacated=new Map();
 function place(moves,i){
  let slot=0,after=0;
  for(const {id,to} of moves){
   const free=vacated.get(cell(to));
   slot=Math.max(slot,ready.get(id)??0,free?.slot??0);
   after=Math.max(after,free?.after??0);
  }
  // Later independent steps can join the first beat even after an intercept.
  const beat=batches[slot]??={after:0,steps:{},origins:{}};
  beat.after=Math.max(beat.after,after);
  for(const {id,from,to,relocate} of moves){
   beat.origins[id]=i;
   beat.steps[id]={x:to.x,y:to.y};
   if(relocate)(beat.relocations??=[]).push(id);
   ready.set(id,slot+1);
   vacated.set(cell(from),{slot});
  }
 }
 for(const i of indices){
  const before=events[i-1].vitals,moves=[];
  for(const [id,to] of Object.entries(events[i].vitals)){
   const from=before[id];
   if(from.hp&&!to.hp)vacated.set(cell(from),{slot:batches.length,after:i});
   const distance=Math.abs(from.x-to.x)+Math.abs(from.y-to.y);
   if(!distance)continue;
   if(distance===2){moves.push({id,from,to});continue;}
   const mid=dashMiddle(result,i,id);
   if(!mid){moves.push({id,from,to,relocate:true});continue;}
   const pad=(3-from.size)/2;
   const via={x:2*mid.x+pad,y:2*mid.y+pad,size:from.size};
   place([{id,from,to:via}],i);
   moves.push({id,from:via,to});
  }
  if(moves.length)place(moves,i);
 }
 const previous=new Map();
 for(const beat of batches){
  const ids=Object.keys(beat.steps);
  beat.at=Math.max(start,...ids.map(id=>(previous.get(id)??-RAID_MOVE_MS)+RAID_MOVE_MS));
  for(const id of ids)previous.set(id,beat.at);
  beats.push(beat);
 }
}
const cell=p=>[p.x+p.size/2,p.y+p.size/2].join(",");

// A party acts in waves. One attack/heal from each distinct source can
// share the same sample. Status and movement records never cost a cue slot.
// Keep the original order, including multi-hit follow-ups from one source.
function raidPhases(events,indices,final,paced=false){
 const ends=[],actors=new Set();
 for(const i of indices){
  const e=events[i];
  if(!(e.damage>0||e.healing>0))continue;
  if(actors.has(e.actor)){ends.push(i-1);actors.clear();}
  actors.add(e.actor);
 }
 ends.push(indices.at(-1));
 // The last real round needs a sample in reserve before the board closes.
 const slots=RAID_ROUND_MS/ARENA_SAMPLE_MS-(final?1:0);
 if(paced||ends.length<=slots)return ends;
 return Array.from({length:slots},(_,i)=>ends[Math.ceil((i+1)*ends.length/slots)-1]);
}
export function raidBoardFrame(board,elapsed){
 if(elapsed<=0)return 0;
 const round=raidRoundAt(board,elapsed);
 const frames=board.phases[round];
 // A quiet round can have no recorded action. Hold the last known state
 // until a new event happens, including across consecutive quiet rounds.
 if(!frames?.length){
  for(let i=Math.min(round-1,board.rounds.length-1);i>=0;i--)
   if(board.rounds[i]?.length)return board.rounds[i].at(-1);
  return 0;
 }
 // Use Arena's proportional foreground cursor over the active waves.
 // Never stretch a sparse log to fill a round or advance into a future one.
 const elapsedInRound=board.clock?elapsed-board.clock[round]:elapsed%RAID_ROUND_MS;
 return frames[arenaDisplayIndex(elapsedInRound,frames.length*ARENA_SAMPLE_MS,frames.length)];
}
// A seek reconstructs just the destination span. A late live tick also
// includes skipped spans, without replaying the previously painted event.
export function raidBoardSlice(board,elapsed,previous){
 const index=raidBoardFrame(board,elapsed),round=raidRoundAt(board,elapsed);
 const phases=board.phases[round];
 const slot=phases?.indexOf(index)??-1;
 let first=slot<0?index+1:slot?phases[slot-1]+1:board.rounds[round][0];
 if(Number.isFinite(previous)&&elapsed>=previous&&elapsed-previous<=RAID_ROUND_MS){
  const painted=raidBoardFrame(board,previous);
  first=painted+1;
 }
 return {index,first};
}
