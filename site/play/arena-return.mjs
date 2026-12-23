// Only the initial signed-in load prepares summaries. A save cannot supply
// the cache. It exists for one synchronous settlement of one session object.
import {ARENA_SCHEDULE_BOUTS} from "./combat.mjs?v=gear-a3";
import {groupBoutMs,GROUP_TIMELINE_VERSION,GROUP_BOUT_MS,GROUP_RECOVERY_MS} from "./battle-group-timing.mjs";
import {GROUP_IDS} from "./battle-group.mjs?v=group-001";

const prepared=new WeakMap();
export const preparedBouts=session=>prepared.get(session);
const workerVersion=typeof VIGIL_BOUT_BUILD==="string"?VIGIL_BOUT_BUILD:null;

export function needsSchedule(state,at){
  const s=state?.combatSession;
  return state?.arenaOnly===true&&state.activity==="fighting"&&!state.raidRun&&!state.tower?.run&&
    !(state.raidBuff?.expiresAtMs>state.settledAtMs)&&!s?.raidBonus&&s?.timelineVersion===GROUP_TIMELINE_VERSION&&s.recruitment===true&&
    s.groupCombatRules===10&&Object.keys(s.players).length>=3&&
    at-state.settledAtMs>=ARENA_SCHEDULE_BOUTS*groupBoutMs(s);
}

function validSummary(row){
  const won=row?.outcome==="victory";
  if(!won&&row?.outcome!=="defeat"&&row?.outcome!=="double_death")return false;
  return row.downtime===(won?0:GROUP_RECOVERY_MS)&&GROUP_IDS.every(id=>{
    const ms=row.practice?.[id];
    return Number.isSafeInteger(ms)&&ms>=0&&ms<=GROUP_BOUT_MS-row.downtime;
  });
}

// No sampling. Partition the repeating schedule and restore exact index order.
// Cross-version, incomplete and failed runs all use the ordinary serial path.
async function calculate(session,version,create,timeout){
  const workers=[];
  let timer;
  try{
    const chunks=[0,1].map(offset=>new Promise((resolve,reject)=>{
      const worker=create(new URL("./return.bundle.mjs?v="+version,import.meta.url));
      workers.push(worker);
      worker.onerror=worker.onmessageerror=()=>reject(Error("Worker unavailable"));
      worker.onmessage=({data})=>{
        if(data?.version!==version||data.offset!==offset||!Array.isArray(data.rows)||
            data.rows.length!==ARENA_SCHEDULE_BOUTS/2)return reject(Error("Incompatible schedule"));
        resolve(data.rows);
      };
      worker.postMessage({session,offset});
    }));
    const rows=await Promise.race([Promise.all(chunks),new Promise((_,reject)=>{
      timer=setTimeout(()=>reject(Error("Worker timed out")),timeout);
    })]);
    const cache=new Map();
    for(let i=0;i<ARENA_SCHEDULE_BOUTS;i++){
      const row=rows[i%2][Math.floor(i/2)];
      if(!validSummary(row))return null;
      cache.set(i,row);
    }
    return cache;
  }catch{return null;}
  finally{
    clearTimeout(timer);
    for(const worker of workers)worker.terminate();
  }
}

export async function enterWithSchedule(state,at,enter,version=workerVersion,
    create=url=>new Worker(url,{type:"module"}),timeout=12000){
  if(!version||!needsSchedule(state,at))return enter(state,at);
  const session=state.combatSession;
  const cache=await calculate(session,version,create,timeout);
  if(!cache)return enter(state,at);
  prepared.set(session,cache);
  // A settlement exception must never lead to a second call or a second payout.
  try{return enter(state,at);}
  finally{prepared.delete(session);}
}
