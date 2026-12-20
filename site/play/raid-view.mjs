import {planningMs} from "./team-focus.mjs";
// Read-only raid display; all outcomes come from the persisted combat attempt.
import {RAID_LEVELS,RAID_CATALOG,RAID_ROUND_MS,RAID_MAX_ROUNDS,activeRaidBuff} from "./raid-rules.mjs?v=raid-002";
import {raidPlaybackResult} from "./raid-session.mjs?v=raid-002";
import {GROUP_CLASSES} from "./battle-group-classes.mjs?v=group-001";
import {GROUP_IDS} from "./battle-group.mjs?v=group-001";
import {teamArenaWidth} from "./team-combat.mjs?v=raid-002";
import {raidUnlocked,towerProgress} from "./endless-tower.mjs";
const $=id=>document.getElementById(id),node=(tag,text)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;return n;};
const pct=n=>Math.round(n*100)+"%";
const time=ms=>{const sec=Math.max(0,Math.ceil(ms/1000));return Math.floor(sec/60)+":"+String(sec%60).padStart(2,"0");};
const blessingTime=ms=>{const minutes=Math.max(0,Math.ceil(ms/60000));return Math.floor(minutes/60)+"h "+String(minutes%60).padStart(2,"0")+"m";};
const rewards=d=>"+10% Fighting XP"+(d.bonus.damage?" · +"+pct(d.bonus.damage)+" damage":"")+(d.bonus.defence?" · +"+pct(d.bonus.defence)+" defence":"");
// The old raid resolver stores single-cell coordinates even for bosses.
// Leave it unchanged: two display tiles between cell centers give the large
// token room without covering neighboring 1×1 units.
export function raidBoardModel(run,result){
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
 return {formation,names,rounds,events,boardWidth:2*teamArenaWidth(result.terrain,run.frozen.groupCombatRules)+1,
  boardHeight:2*Math.max(GROUP_IDS.length,result.enemies.length)+1};
}
export function raidBoardFrame(board,elapsed){
 if(elapsed<=0)return 0;
 const round=Math.floor(elapsed/RAID_ROUND_MS)+1;
 const frames=board.rounds[round];
 // A quiet round can have no recorded action. Hold the last known state
 // until a new event happens, including across consecutive quiet rounds.
 if(!frames?.length){
  for(let i=Math.min(round-1,board.rounds.length-1);i>=0;i--)
   if(board.rounds[i]?.length)return board.rounds[i].at(-1);
  return 0;
 }
 const within=(elapsed%RAID_ROUND_MS)/RAID_ROUND_MS;
 return frames[Math.floor(within*frames.length)];
}
export function createRaidView(onStart,board){
 const buttons=RAID_LEVELS.map(level=>{
  const d=RAID_CATALOG[level],b=node("button");b.type="button";b.dataset.raidLevel=String(level);
  b.append(node("strong","Lv "+level+" · "+d.boss.name),node("small","Resists "+d.resistance+" ("+pct(d.resistFraction)+")"),node("small",rewards(d)+" · "+d.coins.toLocaleString()+" coins"));
  b.addEventListener("click",()=>onStart(level));$("raidChoices").append(b);return b;
 });
 let current=null,model=null;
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
  if(current!==run){
   const r=raidPlaybackResult(run);
   if(!r){board.close();current=null;model=null;$("raidBattle").hidden=true;return;}
   current=run;model=raidBoardModel(run,r);board.open(model);
   $("raidHeading").textContent="Raid · "+RAID_CATALOG[run.level].boss.name;
   $("raidTerrain").textContent=r.terrain.name+" · Lv "+run.level;
  }
  const combatTime=now-run.startedAtMs-planningMs(run.frozen.teamFocus);
  const elapsed=Math.min(run.durationMs,Math.max(0,combatTime));
  const frame=raidBoardFrame(model,elapsed),{positions}=board.draw(frame),boss=positions["enemy:0"];
  const alive=model.formation.filter(unit=>unit.side==="enemy"&&positions[unit.id].hp>0).length;
  const phase=combatTime<0?"Planning":"Round "+(Math.floor(elapsed/RAID_ROUND_MS)+1)+" / "+RAID_MAX_ROUNDS;
  $("raidBossHealth").textContent=boss.hp.toLocaleString()+" / "+boss.maxHP.toLocaleString()+" boss HP · "+alive+(alive===1?" enemy left":" enemies left");
  $("raidTimer").textContent=phase+" · "+time(elapsed)+" elapsed · "+time(RAID_ROUND_MS*RAID_MAX_ROUNDS-elapsed)+" until limit";
  $("raidProgress").value=Math.min(100,100*elapsed/(RAID_ROUND_MS*RAID_MAX_ROUNDS));
 }};
}
