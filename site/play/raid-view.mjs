import {ARENA_SAMPLE_MS,arenaDisplayIndex} from "./arena-display.mjs";
import {RAID_MOVE_MS,movementDependencies,raidPainter} from "./raid-playback.mjs";
export {raidMotion} from "./raid-playback.mjs";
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
// The manager still owns settlement. Its 500 ms tick cannot time a 750 ms step.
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
 return {formation,names,rounds,phases,beats,needs:movementDependencies(events,beats),gridPitch:2,finalRound,events,boardWidth:2*teamArenaWidth(result.terrain,run.frozen.groupCombatRules)+1,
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
 const start=(round-1)*RAID_ROUND_MS+ARENA_SAMPLE_MS,previous=new Map();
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
function raidPhases(events,indices,final){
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
 if(ends.length<=slots)return ends;
 return Array.from({length:slots},(_,i)=>ends[Math.ceil((i+1)*ends.length/slots)-1]);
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
 // Use Arena's proportional foreground cursor over the active waves.
 // Never stretch a sparse log to fill a round or advance into a future one.
 return frames[arenaDisplayIndex(elapsed%RAID_ROUND_MS,frames.length*ARENA_SAMPLE_MS,frames.length)];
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
function raidActivity(model,elapsed,frame,motion){
 if(!elapsed||frame.arrows.length)return "";
 const indices=model.rounds[Math.floor(elapsed/RAID_ROUND_MS)+1];
 if(!indices)return " · No action this round";
 if(frame.index===indices.at(-1)&&!(model.beats[motion.next]?.at<(1+Math.floor(elapsed/RAID_ROUND_MS))*RAID_ROUND_MS)
   &&indices.some(i=>model.events[i].damage>0||model.events[i].healing>0))
  return " · No more attacks or heals this round";
 const slot=arenaDisplayIndex(elapsed%RAID_ROUND_MS,RAID_ROUND_MS,indices.length);
 const label=model.events[indices[slot]].type.replaceAll("_"," ");
 return " · "+label[0].toUpperCase()+label.slice(1)+" "+(slot+1)+"/"+indices.length;
}
export function createRaidView(onStart,board,clock){
 const buttons=RAID_LEVELS.map(level=>{
  const d=RAID_CATALOG[level],b=node("button");b.type="button";b.dataset.raidLevel=String(level);
  b.append(node("strong","Lv "+level+" · "+d.boss.name),node("small","Resists "+d.resistance+" ("+pct(d.resistFraction)+")"),node("small",rewards(d)+" · "+d.coins.toLocaleString()+" coins"));
  b.addEventListener("click",()=>onStart(level));$("raidChoices").append(b);return b;
 });
 let current=null,model=null,paint=null,terrain="",animation=0,resume=false,lastFrame=null,lastLabel=-1;
 function stop(){
  cancelAnimationFrame(animation);
  animation=0;current=null;model=null;paint=null;lastFrame=null;board.close();
 }
 document.addEventListener("visibilitychange",()=>{if(document.hidden)resume=true;});
 // Between manager samples read the same clock, without settling or saving.
 function draw(now){
  const combatTime=now-current.startedAtMs-planningMs(current.frozen);
  const elapsed=Math.min(current.durationMs-1,Math.max(0,combatTime));
  const {frame,motion}=paint(elapsed,raidBoardFrame(model,elapsed),resume);
  resume=false;
  const sample=Math.floor(elapsed/ARENA_SAMPLE_MS);
  if(!frame||frame===lastFrame&&lastLabel===sample)return;
  lastLabel=sample;lastFrame=frame;
  const {positions}=frame,boss=positions["enemy:0"];
  const label=terrain+raidActivity(model,elapsed,frame,motion)+(motion.relocations?" · Relocated: "+motion.relocations.map(id=>model.names[id]).join(", "):"");
  if($("raidTerrain").textContent!==label)$("raidTerrain").textContent=label;
  const alive=model.formation.filter(unit=>unit.side==="enemy"&&positions[unit.id].hp>0).length;
  const health=boss.hp.toLocaleString()+" / "+boss.maxHP.toLocaleString()+" boss HP · "+alive+(alive===1?" enemy left":" enemies left");
  if($("raidBossHealth").textContent!==health)$("raidBossHealth").textContent=health;
 }
 function animate(){
  if(!current)return;
  if(!document.hidden&&!resume)draw(clock());
  animation=requestAnimationFrame(animate);
 }
 return {render(s,unavailable=false){
  const now=s.settledAtMs,run=s.raidRun,buff=activeRaidBuff(s.raidBuff??null,now);
  $("raidBuff").textContent=buff?"Blessing · Lv "+buff.level+" · "+rewards(RAID_CATALOG[buff.level])+" · "+blessingTime(buff.expiresAtMs-now)+" remaining":"No active raid blessing";
  $("raidLast").textContent=s.raidLast?"Last raid: "+RAID_CATALOG[s.raidLast.level].boss.name+" · "+(s.raidLast.outcome==="victory"?"Victory · +"+s.raidLast.coins+" coins":"Defeat"):"No raids completed yet.";
  for(const b of buttons){const level=Number(b.dataset.raidLevel),unlocked=raidUnlocked(s,level);const full=Object.values(s.battleGroup).every(m=>m.recruitment?.active!==false);b.disabled=Boolean(unavailable||run||towerProgress(s).run||!unlocked||!full);b.lastElementChild.textContent=unlocked&&!full?"Locked · Recruit all seven characters":unlocked?rewards(RAID_CATALOG[level])+" · "+RAID_CATALOG[level].coins.toLocaleString()+" coins":"Locked · Clear tower floor "+level;}
  $("raidBattle").hidden=!run;
  if(!run){
   if(current)stop();
   return;
  }
  // A reloaded copy of the same frozen attempt is not a new playback.
  if(current&&current!==run&&JSON.stringify(current)===JSON.stringify(run))current=run;
  if(current!==run){
   const r=raidPlaybackResult(run);
   if(!r){stop();$("raidBattle").hidden=true;return;}
   current=run;model=raidBoardModel(run,r);board.open(model);
   paint=raidPainter(board,model);
   if(now===run.startedAtMs)paint(0,0);
   if(!animation)animation=requestAnimationFrame(animate);
   $("raidHeading").textContent="Raid · "+RAID_CATALOG[run.level].boss.name;
   terrain=r.terrain.name+" · Lv "+run.level;
  }
  const combatTime=now-run.startedAtMs-planningMs(run.frozen);
  const elapsed=Math.min(run.durationMs,Math.max(0,combatTime));
  draw(Math.max(now,clock()));
  const phase=combatTime<0?"Planning":"Round "+(Math.floor(elapsed/RAID_ROUND_MS)+1)+" / "+RAID_MAX_ROUNDS;
  $("raidTimer").textContent=phase+" · "+time(elapsed)+" elapsed · "+time(RAID_ROUND_MS*RAID_MAX_ROUNDS-elapsed)+" until limit";
  $("raidProgress").value=Math.min(100,100*elapsed/(RAID_ROUND_MS*RAID_MAX_ROUNDS));
 }};
}
