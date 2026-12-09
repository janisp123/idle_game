// Board-only playback. Keep at most one watched fight, plus the game’s
// current preview supplied by the caller. Never replay a backlog of idle bouts.
// Movement gets its own slow, linear slide. Keep action-only beats at two
// seconds; an approach that did not actually change a square isn't a slide.
export function arenaFrameHoldMs(event,previous){
 if(!previous?.vitals||!event?.vitals)return 2000;
 for(const [id,after] of Object.entries(event.vitals)){
  const before=previous.vitals[id];
  if(before&&(before.x!==after.x||before.y!==after.y))return 3400;
 }
 return 2000;
}
export function arenaActionCaption(event,names){
 if(!(event?.damage>0||event?.healing>0))return null;
 const actor=names[event.actor]??event.actor,target=names[event.target]??event.target;
 if(!actor||!target)return null;
 const pair=actor+" → "+(event.actor===event.target?"self":target)+": ";
 const amounts=[];
 if(event.damage>0)amounts.push(event.damage+" damage");
 if(event.healing>0)amounts.push(event.healing+" healing");
 return {kind:event.damage>0?"damage":"heal",text:pair+amounts.join(", ")};
}
export function createArenaPlayback(){
 let active=null;
 const start=(preview,now)=>({preview,index:0,since:now,settled:false});
 return {
  reset(){active=null;},
  advance({preview,now,liveIndex,committed}){
   if(!preview?.board?.events.length){active=null;return null;}
   if(!active||preview.bout<active.preview.bout||
      (preview.bout===active.preview.bout&&preview.key!==active.preview.key)){
    active=start(preview,now);
   }
   const watch=active.preview,events=watch.board.events,last=events.length-1;
   active.settled=active.settled||watch.key===committed||preview.bout>watch.bout;
   if(now-active.since>=arenaFrameHoldMs(events[active.index],events[active.index-1])){
    if(active.index===last&&preview.bout>watch.bout)active=start(preview,now);
    else{
     const limit=active.settled?last:
       Math.min(last-1,Number.isFinite(liveIndex)?liveIndex:0);
     if(active.index<limit){active.index++;active.since=now;}
    }
   }
   return {preview:active.preview,index:active.index,settled:active.settled};
  }
 };
}
