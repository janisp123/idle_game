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
  if(e.damage>0||e.healing>0)needs[i]=Math.max(ready.get(e.actor)??0,ready.get(e.target)??0);
 });
 return needs;
}

// A seek restores a snapshot. A late foreground draw can catch up effects,
// but cannot squeeze successive steps into the same animation frame.
export function raidMotion(model,elapsed,index,previous,now,seek=!previous||elapsed<previous.elapsed||elapsed-previous.elapsed>RAID_ROUND_MS){
 let next=seek?0:previous.next,starts=seek?{}:previous.starts;
 let coords=seek?model.events[0].vitals:previous.coords;
 while(next<model.beats.length){
  const beat=model.beats[next];
  if(beat.at>elapsed||beat.after>(seek?index:previous.index))break;
  const ids=Object.keys(beat.steps);
  if(ids.some(id=>id in starts&&now-starts[id]<RAID_MOVE_MS))break;
  if(beat.follows?.some(id=>id in starts&&now-starts[id]<ARRIVAL_MS))break;
  coords={...coords,...beat.steps};
  next++;
  if(!seek){
   starts={...starts};
   for(const id of ids)starts[id]=now;
   break;
  }
 }
 const relocations=!seek&&next!==previous.next?model.beats[next-1].relocations:undefined;
 if(!seek){
  for(let i=previous.index+1;i<=index;i++){
   const needed=model.needs[i];
   if(!needed)continue;
   const {actor,target}=model.events[i];
   if(needed>next||now-Math.max(starts[actor]??-Infinity,starts[target]??-Infinity)<ARRIVAL_MS){
    index=i-1;break;
   }
  }
 }
 return {elapsed,index,next,starts,coords,seek,relocations};
}

// Only repaint on a changed position, a new span, or cue expiry. Never read
// the log backwards to replay an effect on an unchanged manager refresh.
export function raidPainter(board,model){
 let previous=null,frame=null,clearAt=Infinity;
 return (elapsed,wanted,seek=false)=>{
  const now=performance.now();
  const motion=raidMotion(model,elapsed,wanted,previous,now,seek||!previous||elapsed<previous.elapsed);
  const moved=!motion.seek&&motion.next!==previous.next;
  if(motion.seek||moved||motion.index!==previous.index||now>=clearAt){
   const first=motion.seek?motion.index+1:previous.index+1;
   frame=board.draw(motion.index,first,motion);
   // Measure the real paint request, not the nominal due time or a stale
   // rAF timestamp. Delays must not shorten the following movement interval.
   if(moved){
    const stamp=performance.now();
    for(const id of Object.keys(model.beats[motion.next-1].steps))motion.starts[id]=stamp;
   }
   clearAt=frame?.arrows?.length?now+500:Infinity;
  }
  previous=motion;
  return {frame,motion};
 };
}
