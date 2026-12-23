// Pure, single-use worker. Never load a save or award anything here.
import {ARENA_SCHEDULE_BOUTS} from "./combat.mjs?v=gear-a3";
import {validGroupSession,groupBoutSummary} from "./battle-group-timeline.mjs?v=raid-001";

self.onmessage=({data:{session,offset}})=>{
  if((offset!==0&&offset!==1)||!validGroupSession(session))throw Error("Invalid schedule");
  const rows=[];
  for(let i=offset;i<ARENA_SCHEDULE_BOUTS;i+=2)rows.push(groupBoutSummary(session,i,false));
  self.postMessage({version:VIGIL_BOUT_BUILD,offset,rows});
};
