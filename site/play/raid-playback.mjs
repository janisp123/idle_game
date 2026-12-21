import {ARENA_SAMPLE_MS} from "./arena-display.mjs";
import {RAID_ROUND_MS} from "./raid-rules.mjs";
// Display clocks only. A step takes one logical cell, even on a scaled board.
// The 180 ms transition lives in manager-ui.css. Hits do not spend a step.
export const RAID_MOVE_MS=750;
const ARRIVAL_MS=180;

// For each impact, wait only for earlier movement of its source or target.
// An intercept can change two positions at once. A dash may take two beats.
export function movementDependencies(events,beats){
 const moves=new Map(),ready=new Map(),needs=[];
 beats.forEach(({origins},n)=>{
  for(const [id,index] of Object.entries(origins)){
   if(!moves.has(index))moves.set(index,[]);
   moves.get(index).push([id,n+1]);
  }
 });
 events.forEach((e,i)=>{
  for(const [id,n] of moves.get(i)??[])ready.set(id,n);
  if(e.damage>0||e.healing>0)
   needs[i]=[e.actor,e.target].filter(id=>ready.has(id)).map(id=>[id,ready.get(id)]);
 });
 return needs;
}

// A seek restores a snapshot. A late foreground draw can catch up effects,
// but cannot squeeze successive steps into the same animation frame.
export function raidMotion(model,elapsed,index,previous,now,seek=!previous||elapsed<previous.elapsed||elapsed-previous.elapsed>RAID_ROUND_MS){
 let next=seek?0:previous.next,starts=seek?{}:previous.starts,done=seek?{}:previous.done;
 let coords=seek?model.events[0].vitals:previous.coords;
 const moved=[],relocated=[];
 while(next<model.beats.length){
  const beat=model.beats[next];
  if((seek&&index===0)||beat.at>elapsed||(beat.after??0)>(seek?index:previous.index))break;
  const ids=Object.keys(beat.steps).filter(id=>done[id]!==next+1);
  // A repeated step cannot hold a teammate's first step. Keep real
  // swaps and simultaneous moves into a teammate's vacated cell atomic.
  const waiting=new Set(ids.filter(id=>{
   const limit=beat.limits?.[id];
   return (id in starts&&now-starts[id]<RAID_MOVE_MS)||
    (limit&&(limit.after>(seek?index:previous.index)||
     limit.follows.some(other=>other in starts&&now-starts[other]<ARRIVAL_MS)));
  }));
  for(const other of waiting)for(const id of ids){
   const to=beat.steps[id],from=coords[other];
   if(beat.origins[id]===beat.origins[other]||to.x===from.x&&to.y===from.y)waiting.add(id);
  }
  if(waiting.size<ids.length){
   starts={...starts};done={...done};coords={...coords};
   for(const id of ids)if(!waiting.has(id)){
    coords[id]=beat.steps[id];done[id]=next+1;
    if(!seek){
     moved.push(id);starts[id]=now;
     if(beat.relocations?.includes(id))relocated.push(id);
    }
   }
  }
  if(waiting.size)break;
  next++;
  if(!seek)break;
 }
 // The committed cursor stays before the first blocked impact. Disjoint
 // participants can still act in this sample. Keep each shared participant's
 // log in order and remember any independent cues already shown beyond it.
 const early=[],extra=[],skip=seek?[]:previous.early;
 if(!seek&&index>previous.index){
  const limit=index,waiting=new Set();
  for(let i=previous.index+1;i<=limit;i++){
   const needs=model.needs[i];
   if(!needs)continue;
   const {actor,target}=model.events[i];
   if(waiting.has(actor)||waiting.has(target)||needs.some(([id,n])=>!done[id]||done[id]<n||
    (done[id]===n&&id in starts&&now-starts[id]<ARRIVAL_MS))){
    waiting.add(actor);waiting.add(target);
    index=Math.min(index,i-1);
   }else if(i>index){
    early.push(i);
    if(!skip.includes(i))extra.push(i);
   }
  }
 }
 return {elapsed,index,next,starts,done,moved,coords,seek,skip,early,extra,relocations:relocated.length?relocated:undefined};
}

// Only repaint on a changed position, a new span, or cue expiry. Never read
// the log backwards to replay an effect on an unchanged manager refresh.
export function raidPainter(board,model){
 let previous=null,frame=null,clearAt=Infinity;
 return (elapsed,wanted,seek=false)=>{
  const now=performance.now();
  const motion=raidMotion(model,elapsed,wanted,previous,now,seek||!previous||elapsed<previous.elapsed);
  const moved=motion.moved.length>0;
  if(motion.seek||moved||motion.extra.length||motion.index!==previous.index||now>=clearAt){
   const first=motion.seek?motion.index+1:previous.index+1;
   motion.keepCues=!motion.seek&&Number.isFinite(clearAt)&&now<clearAt;
   frame=board.draw(motion.index,first,motion);
   // Measure the real paint request, not the nominal due time or a stale
   // rAF timestamp. Delays must not shorten the following movement interval.
   if(moved){
    const stamp=performance.now();
    for(const id of motion.moved)motion.starts[id]=stamp;
   }
   if(frame?.arrows?.length)clearAt=performance.now()+ARENA_SAMPLE_MS;
   else if(!motion.keepCues||!frame)clearAt=Infinity;
  }
  previous=motion;
  return {frame,motion,expiring:Number.isFinite(clearAt)};
 };
}
