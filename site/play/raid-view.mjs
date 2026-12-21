import {solidArenaTile} from "./arena-tactics.mjs";
import {planningMs} from "./team-focus.mjs";
// Read-only raid display; all outcomes come from the persisted combat attempt.
import {RAID_LEVELS,RAID_CATALOG,RAID_ROUND_MS,RAID_MAX_ROUNDS,activeRaidBuff} from "./raid-rules.mjs?v=raid-002";
import {raidPlaybackResult} from "./raid-session.mjs?v=raid-002";
import {GROUP_CLASSES} from "./battle-group-classes.mjs?v=group-001";
import {GROUP_IDS} from "./battle-group.mjs?v=group-001";
import {teamArenaWidth} from "./team-combat.mjs?v=raid-002";
import {raidUnlocked,towerProgress} from "./endless-tower.mjs";
const $=id=>document.getElementById(id),node=(tag,text)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;return n;};
// Match the manager's visible sample interval. No independent playback timer.
const RAID_SAMPLE_MS=500, RAID_MOVE_MS=1000;
const pct=n=>Math.round(n*100)+"%";
const time=ms=>{const sec=Math.max(0,Math.ceil(ms/1000));return Math.floor(sec/60)+":"+String(sec%60).padStart(2,"0");};
const blessingTime=ms=>{const minutes=Math.max(0,Math.ceil(ms/60000));return Math.floor(minutes/60)+"h "+String(minutes%60).padStart(2,"0")+"m";};
const rewards=d=>"+10% Fighting XP"+(d.bonus.damage?" · +"+pct(d.bonus.damage)+" damage":"")+(d.bonus.defence?" · +"+pct(d.bonus.defence)+" defence":"");
// The old raid resolver stores single-cell coordinates even for bosses.
// Leave it unchanged: two drawing units per logical square give the large
// token room without covering neighboring 1×1 units.
export function raidBoardModel(run,result){
 const phases=[],beats=[],finalRound=result.durationMs/RAID_ROUND_MS;
 const formation=[],names={},rounds=[];
 for(const [side,team] of [["player",GROUP_IDS.map(id=>run.frozen.players[id])],["enemy",result.enemies]]){
  team.forEach((unit,i)=>{
   const id=side+":"+i,boss=side==="enemy"&&i===0;
   formation.push({id,side,role:unit.role,size:boss?3:1,...(boss?{bossStyle:"raid"}:{})});
   names[id]=side==="enemy"?unit.name:GROUP_CLASSES[unit.classId].name;
  });
 }
 const events=result.events.map((event,index)=>{
  if(index>0)(rounds[event.round]??=[]).push(index);
  const vitals=Object.fromEntries(Object.entries(event.vitals).map(([id,v])=>{
   const boss=id==="enemy:0",pad=boss?0:1;
   return [id,{...v,x:2*v.x+pad,y:2*v.y+pad,size:boss?3:1}];
  }));
  return {...event,vitals};
 });
 for(const [round,indices] of rounds.entries())if(indices){
  phases[round]=raidPhases(events,indices,round===finalRound);
  if(round<=finalRound)movementBeats(events,indices,round,beats,result);
 }
 return {formation,names,rounds,phases,beats,gridPitch:2,finalRound,events,boardWidth:2*teamArenaWidth(result.terrain,run.frozen.groupCombatRules)+1,
  boardHeight:2*Math.max(GROUP_IDS.length,result.enemies.length)+1};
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
function movementBeats(events,indices,round,beats,result){
 const batches=[],ready=new Map(),vacated=new Map();
 function place(moves){
  let slot=0,after=0;
  for(const {id,to} of moves){
   const free=vacated.get(cell(to));
   slot=Math.max(slot,ready.get(id)??0,free?.slot??0);
   after=Math.max(after,free?.after??0);
  }
  // Later independent steps can join the first beat even after an intercept.
  const beat=batches[slot]??={after:0,steps:{}};
  beat.after=Math.max(beat.after,after);
  for(const {id,from,to,relocate} of moves){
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
   place([{id,from,to:via}]);
   moves.push({id,from:via,to});
  }
  if(moves.length)place(moves);
 }
 for(const beat of batches){
  const start=(round-1)*RAID_ROUND_MS+RAID_SAMPLE_MS;
  beat.at=Math.max(start,(beats.at(-1)?.at??-RAID_MOVE_MS)+RAID_MOVE_MS);
  beats.push(beat);
 }
}
const cell=p=>[p.x+p.size/2,p.y+p.size/2].join(",");

// Only the visible raid owns this cursor. A seek restores a snapshot without
// tweening over skipped squares. A late live paint never squeezes two beats.
export function raidMotion(model,elapsed,index,previous,now){
 const seek=!previous||elapsed<previous.elapsed||elapsed-previous.elapsed>RAID_ROUND_MS;
 let next=seek?0:previous.next,last=seek?-Infinity:previous.last;
 let lastElapsed=seek?-Infinity:previous.lastElapsed;
 let coords=seek?model.events[0].vitals:previous.coords;
 while(next<model.beats.length){
  const beat=model.beats[next];
  if(beat.at>elapsed||beat.after>(seek?index:previous.index)||now-last<RAID_MOVE_MS||elapsed-lastElapsed<RAID_MOVE_MS)break;
  coords={...coords,...beat.steps};
  next++;
  if(!seek){last=now;lastElapsed=elapsed;}
 }
 const relocations=!seek&&next!==previous.next?model.beats[next-1].relocations:undefined;
 return {elapsed,index,next,last,lastElapsed,coords,seek,relocations};
}

// Cue spans index the original event log. They never advance token positions.
function raidPhases(events,indices,final){
 const ends=[],moving=new Set();
 const cut=i=>{ends.push(i);moving.clear();};
 for(const i of indices){
  const e=events[i],prior=events[i-1].vitals;
  const moved=Object.keys(e.vitals).filter(id=>{
   const a=prior[id],b=e.vitals[id];return a&&(a.x!==b.x||a.y!==b.y);
  });
  const impact=e.damage>0||e.healing>0;
  if((impact&&moving.size)||moved.some(id=>moving.has(id)))cut(i-1);
  for(const id of moved)moving.add(id);
  if(impact)cut(i);
 }
 const last=indices.at(-1);
 if(moving.size||!ends.length)cut(last);
 else ends[ends.length-1]=last; // trailing status records
 // Live rounds can catch up on the next tick. Settlement closes the board,
 // so leave one sample in reserve for the last real round only.
 const slots=Math.floor(RAID_ROUND_MS/RAID_SAMPLE_MS)-(final?1:0);
 const count=Math.min(ends.length,Math.max(1,slots));
 return Array.from({length:count},(_,i)=>ends[Math.ceil((i+1)*ends.length/count)-1]);
}
export function raidBoardFrame(board,elapsed){
 if(elapsed<=0)return 0;
 const round=Math.floor(elapsed/RAID_ROUND_MS)+1;
 const frames=board.phases[round];
 // A quiet round can have no recorded action. Hold the last known state
 // until a new event happens, including across consecutive quiet rounds.
 if(!frames?.length){
  for(let i=Math.min(round-1,board.rounds.length-1);i>=0;i--)
   if(board.rounds[i]?.length)return board.rounds[i].at(-1);
  return 0;
 }
 // Leave sparse rounds at their original offsets. Busy final rounds
 // must reach their last span even if the last visible tick is skipped.
 const busyFinal=round===board.finalRound&&frames.length*2*RAID_SAMPLE_MS>RAID_ROUND_MS;
 const windowMs=busyFinal?RAID_ROUND_MS-RAID_SAMPLE_MS:RAID_ROUND_MS;
 const slot=Math.floor((elapsed%RAID_ROUND_MS)*frames.length/windowMs);
 return frames[Math.min(slot,frames.length-1)];
}
// A seek reconstructs just the destination span. A late live tick also
// includes skipped spans, without replaying the previously painted event.
export function raidBoardSlice(board,elapsed,previous){
 const index=raidBoardFrame(board,elapsed),round=Math.floor(elapsed/RAID_ROUND_MS)+1;
 const phases=board.phases[round];
 const slot=phases?.indexOf(index)??-1;
 let first=slot<0?index+1:slot?phases[slot-1]+1:board.rounds[round][0];
 if(Number.isFinite(previous)&&elapsed>=previous&&elapsed-previous<=RAID_ROUND_MS){
  const painted=raidBoardFrame(board,previous);
  first=painted+1;
 }
 return {index,first};
}
// Even a full round of approach charges can leave every coordinate unchanged.
// Show recorded activity without inventing steps, hits or a second game clock.
function raidActivity(model,elapsed,frame){
 if(!elapsed||frame.arrows.length)return "";
 const indices=model.rounds[Math.floor(elapsed/RAID_ROUND_MS)+1];
 if(!indices)return " · No action this round";
 const slot=Math.floor(elapsed%RAID_ROUND_MS/RAID_ROUND_MS*indices.length);
 const label=model.events[indices[slot]].type.replaceAll("_"," ");
 return " · "+label[0].toUpperCase()+label.slice(1)+" "+(slot+1)+"/"+indices.length;
}
export function createRaidView(onStart,board){
 const buttons=RAID_LEVELS.map(level=>{
  const d=RAID_CATALOG[level],b=node("button");b.type="button";b.dataset.raidLevel=String(level);
  b.append(node("strong","Lv "+level+" · "+d.boss.name),node("small","Resists "+d.resistance+" ("+pct(d.resistFraction)+")"),node("small",rewards(d)+" · "+d.coins.toLocaleString()+" coins"));
  b.addEventListener("click",()=>onStart(level));$("raidChoices").append(b);return b;
 });
 let current=null,model=null,previous=null,motion=null,terrain="";
 return {render(s,unavailable=false){
  const now=s.settledAtMs,run=s.raidRun,buff=activeRaidBuff(s.raidBuff??null,now);
  $("raidBuff").textContent=buff?"Blessing · Lv "+buff.level+" · "+rewards(RAID_CATALOG[buff.level])+" · "+blessingTime(buff.expiresAtMs-now)+" remaining":"No active raid blessing";
  $("raidLast").textContent=s.raidLast?"Last raid: "+RAID_CATALOG[s.raidLast.level].boss.name+" · "+(s.raidLast.outcome==="victory"?"Victory · +"+s.raidLast.coins+" coins":"Defeat"):"No raids completed yet.";
  for(const b of buttons){const level=Number(b.dataset.raidLevel),unlocked=raidUnlocked(s,level);const full=Object.values(s.battleGroup).every(m=>m.recruitment?.active!==false);b.disabled=Boolean(unavailable||run||towerProgress(s).run||!unlocked||!full);b.lastElementChild.textContent=unlocked&&!full?"Locked · Recruit all seven characters":unlocked?rewards(RAID_CATALOG[level])+" · "+RAID_CATALOG[level].coins.toLocaleString()+" coins":"Locked · Clear tower floor "+level;}
  $("raidBattle").hidden=!run;
  if(!run){
   if(current){board.close();current=null;model=null;}
   return;
  }
  // A reloaded copy of the same frozen attempt is not a new playback.
  if(current&&current!==run&&JSON.stringify(current)===JSON.stringify(run))current=run;
  if(current!==run){
   const r=raidPlaybackResult(run);
   if(!r){board.close();current=null;model=null;$("raidBattle").hidden=true;return;}
   current=run;previous=null;motion=null;model=raidBoardModel(run,r);board.open(model);
   $("raidHeading").textContent="Raid · "+RAID_CATALOG[run.level].boss.name;
   terrain=r.terrain.name+" · Lv "+run.level;
  }
  const combatTime=now-run.startedAtMs-planningMs(run.frozen);
  const elapsed=Math.min(run.durationMs,Math.max(0,combatTime));
  const {index,first}=raidBoardSlice(model,elapsed,previous);
  motion=raidMotion(model,elapsed,index,motion,performance.now());
  const frame=board.draw(index,first,motion),{positions}=frame,boss=positions["enemy:0"];
  $("raidTerrain").textContent=terrain+raidActivity(model,elapsed,frame)+(motion.relocations?" · Relocated: "+motion.relocations.map(id=>model.names[id]).join(", "):"");
  previous=elapsed;
  const alive=model.formation.filter(unit=>unit.side==="enemy"&&positions[unit.id].hp>0).length;
  const phase=combatTime<0?"Planning":"Round "+(Math.floor(elapsed/RAID_ROUND_MS)+1)+" / "+RAID_MAX_ROUNDS;
  $("raidBossHealth").textContent=boss.hp.toLocaleString()+" / "+boss.maxHP.toLocaleString()+" boss HP · "+alive+(alive===1?" enemy left":" enemies left");
  $("raidTimer").textContent=phase+" · "+time(elapsed)+" elapsed · "+time(RAID_ROUND_MS*RAID_MAX_ROUNDS-elapsed)+" until limit";
  $("raidProgress").value=Math.min(100,100*elapsed/(RAID_ROUND_MS*RAID_MAX_ROUNDS));
 }};
}
