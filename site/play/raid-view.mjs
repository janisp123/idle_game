import {ARENA_SAMPLE_MS,arenaDisplayIndex} from "./arena-display.mjs";
import {raidPainter} from "./raid-playback.mjs";
import {raidBoardModel,raidBoardFrame,raidRoundAt} from "./raid-board-model.mjs";
export {raidBoardModel,raidBoardFrame,raidBoardSlice} from "./raid-board-model.mjs";
export {raidMotion} from "./raid-playback.mjs";
import {planningMs} from "./team-focus.mjs";
// Read-only raid display; all outcomes come from the persisted combat attempt.
import {RAID_LEVELS,RAID_CATALOG,RAID_ROUND_MS,RAID_MAX_ROUNDS,RAID_PACED_ATTEMPT_VERSION,activeRaidBuff} from "./raid-rules.mjs?v=raid-002";
import {raidPlaybackResult} from "./raid-session.mjs?v=raid-002";
import {raidUnlocked,towerProgress} from "./endless-tower.mjs";
const $=id=>document.getElementById(id),node=(tag,text)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;return n;};
// The manager still owns settlement. Its 500 ms tick cannot time a 750 ms step.
const pct=n=>Math.round(n*100)+"%";
const time=ms=>{const sec=Math.max(0,Math.ceil(ms/1000));return Math.floor(sec/60)+":"+String(sec%60).padStart(2,"0");};
const blessingTime=ms=>{const minutes=Math.max(0,Math.ceil(ms/60000));return Math.floor(minutes/60)+"h "+String(minutes%60).padStart(2,"0")+"m";};
const rewards=d=>"+10% Fighting XP"+(d.bonus.damage?" · +"+pct(d.bonus.damage)+" damage":"")+(d.bonus.defence?" · +"+pct(d.bonus.defence)+" defence":"");
// Even a full round of approach charges can leave every coordinate unchanged.
// Show recorded activity without inventing steps, hits or a second game clock.
function raidActivity(model,elapsed,frame,motion){
 if(!elapsed||frame.arrows.length)return "";
 const round=raidRoundAt(model,elapsed);
 const indices=model.rounds[round];
 if(model.clock)return "";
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
  const paced=run.version===RAID_PACED_ATTEMPT_VERSION;
  const limit=paced?run.durationMs:RAID_ROUND_MS*RAID_MAX_ROUNDS;
  const phase=combatTime<0?"Planning":"Round "+raidRoundAt(model,elapsed)+(paced?"":" / "+RAID_MAX_ROUNDS);
  $("raidTimer").textContent=phase+" · "+time(elapsed)+" elapsed · "+time(limit-elapsed)+(paced?" remaining":" until limit");
  $("raidProgress").value=Math.min(100,100*elapsed/limit);
 }};
}
