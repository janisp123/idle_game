// Board-only playback. Keep at most one watched fight, plus the game’s
// current preview supplied by the caller. Never replay a backlog of idle bouts.
export function arenaFrameHoldMs(event){
 return event?.damage>0||event?.healing>0?850:event?.type==="engage"?650:430;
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
   if(now-active.since>=arenaFrameHoldMs(events[active.index])){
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
