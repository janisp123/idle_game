import {ARENA_SAMPLE_MS} from "./arena-display.mjs";
import {movementDependencies,raidPainter} from "./raid-playback.mjs";
const ENDPOINT="/api/world-boss/";
const showTime=value=>new Date(value).toLocaleTimeString([], {hour:"2-digit",minute:"2-digit"});
const num=value=>Number(value).toLocaleString();

// The v1 receipt records players in slot order and the Queen last. A live
// Queen always attacks an adjacent unit or steps toward the nearest one.
// A missing player may simply have stood still. Never batch across the
// Queen, a repeated slot, or a gap in the evidence for a movement.
// Do not lengthen a very sparse receipt that already plays faster than
// an Arena sample. This ceiling never adds a delay between team members.
const LEGACY_EVENT_MS=140;
function footprint({x,y,size=1}){
 const cells=[];
 for(let dx=0;dx<size;dx++)for(let dy=0;dy<size;dy++)cells.push([x+dx,y+dy].join(","));
 return cells;
}
export function readWorldReplay(board){
 if(board.encoding===undefined)return board; // Historical full snapshots.
 if(board.encoding!=="vitals-delta-1"||!["boss_defeated","party_defeated","stalemate"].includes(board.outcome)||
  !Array.isArray(board.events)||
  board.events.length<1||board.events.length>24000||!Array.isArray(board.formation)||
  board.formation.length<2||board.formation.length>8)throw Error("Unknown World Boss replay");
 const ids=new Set(board.formation.map(f=>f.id));
 if(ids.size!==board.formation.length)throw Error("Invalid World Boss formation");
 let vitals={};
 const events=board.events.map((event,index)=>{
  if(!event.vitals||typeof event.vitals!=="object"||Array.isArray(event.vitals)||
   Object.keys(event.vitals).some(id=>!ids.has(id))||(index===0&&Object.keys(event.vitals).length!==ids.size))
   throw Error("Invalid World Boss replay snapshot");
  vitals={...vitals,...event.vitals};
  return {...event,vitals};
 });
 return {...board,events};
}

export function worldPlayback({events}){
 const beats=[],due=[0],contact=new Map(),vacated=new Map();
 let phaseBeats=[],slot=-1,phase=1,at=0;
 for(let i=1;i<events.length;i++){
  const {actor,target,damage,healing,vitals}=events[i],queen=actor==="enemy:0";
  const current=queen?Infinity:Number(actor?.split(":")[1]);
  if(i>1&&!(current>slot)){
   at+=Math.min(ARENA_SAMPLE_MS,(i-phase)*LEGACY_EVENT_MS);
   phase=i;phaseBeats=[];
  }
  const from=events[i-1].vitals?.[actor],to=vitals?.[actor];
  due[i]=at;
  if(from&&to&&Math.abs(from.x-to.x)+Math.abs(from.y-to.y)===1){
   // A follower cannot join the step that frees its destination. Wait
   // for the previous occupant's arrival or for its knockout to be shown.
   const free=footprint(to).map(cell=>vacated.get(cell)).filter(v=>v&&v.actor!==actor);
   const after=Math.max(contact.get(actor)??0,...free.map(v=>v.index));
   // A dependent follower between two independent slots must not
   // split the latter pair. Find the first legal batch in this phase.
   let batch=phaseBeats.find(b=>after<b.first);
   if(!batch){
    batch={at:due[i],first:i,steps:{},origins:{},limits:{}};
    phaseBeats.push(batch);beats.push(batch);
   }
   batch.limits[actor]={after,follows:free.map(v=>v.actor).filter(Boolean)};
   batch.steps[actor]={x:to.x,y:to.y};
   batch.origins[actor]=i;
   for(const cell of footprint(from))vacated.set(cell,{actor,index:i});
  }
  if(damage>0||healing>0){contact.set(actor,i);contact.set(target,i);}
  if(damage>0&&vitals?.[target]?.hp===0)
   for(const cell of footprint(vitals[target]))vacated.set(cell,{index:i});
  slot=current;
  if(queen||!from||!to)phaseBeats=[];
 }
 return {events,beats,due,needs:movementDependencies(events,beats)};
}

export function setupWorldBoss(panel,{signedIn,getParty,board,canEnter,onChange,back,heading}){
 const status=panel.querySelector("#worldBossStatus"), attack=panel.querySelector("#worldBossAttack"),
   meter=panel.querySelector("#worldBossHealth"),
   replay=panel.querySelector("#worldBossReplay"), note=panel.querySelector("#worldBossNote");
 const result=heading.ownerDocument.createElement("p");
 result.id="worldBossFightStatus";
 result.setAttribute("role","status");
 heading.after(result);
 let info=null,busy=false,frameId=0,fight=null,showing=false,attacking=false;
 function stop(){if(frameId)cancelAnimationFrame(frameId);frameId=0;}
 function play({board:record,damage}){
  let next;
  try{next=readWorldReplay(record);}catch{
   note.textContent="Your attack was credited, but its replay could not be loaded.";
   onChange();return;
  }
  stop();
  showing=true;
  board.open(next);onChange();
  const model=worldPlayback(next),paint=raidPainter(board,model);
  paint(0,0);
  const credit=num(damage)+" damage already applied.";
  result.textContent="Replaying your attack. "+credit;
  replay.hidden=false;
  heading.focus({preventScroll:true});
  heading.scrollIntoView({block:"start"});
  let start,wanted=0,complete=false;
  const draw=ts=>{
   if(!showing){stop();return;}
   // Give the initial formation one paint before requesting transforms.
   if(start===undefined){start=ts;frameId=requestAnimationFrame(draw);return;}
   const elapsed=ts-start;
   while(wanted+1<model.due.length&&model.due[wanted+1]<=elapsed)wanted++;
   const {motion,expiring}=paint(elapsed,wanted);
   const i=motion.index;
   if(i<next.events.length-1||motion.next<model.beats.length){
    frameId=requestAnimationFrame(draw);return;
   }
   // Settlement already happened on the server. Announce completion now
   // and keep painting only until the last real cue expires.
   frameId=expiring?requestAnimationFrame(draw):0;
   if(complete)return;
   complete=true;
   const final=next.events[i].vitals;
   const outcomes={boss_defeated:"Queen Ant defeated.",party_defeated:"Your team was defeated.",stalemate:"Neither side could continue."};
   const outcome=outcomes[next.outcome]??(final["enemy:0"].hp===0?"Queen Ant defeated.":
    next.formation.some(f=>f.side==="player"&&final[f.id].hp>0)?"The 24-round limit was reached.":"Your team was defeated.");
   result.textContent="Replay complete. "+outcome+" "+credit;
  };
  frameId=requestAnimationFrame(draw);
 }
 back.addEventListener("click",()=>{
  stop();showing=false;board.close();onChange();heading.closest(".arena-card").querySelector("#arenaHeading").focus();
 });
 function discardFight(){
  fight=null;replay.hidden=true;result.textContent="";
  if(showing){stop();showing=false;board.close();onChange();}
 }
 function update(){
  const ready=info?.state==="active", hit=info?.attacked_today===true;
  // Another tab may already have attacked after a daily reset or sign-in.
  if(fight&&(!hit||fight.damage!==info.damage||
   ["spawn","next_reset","context"].some(key=>!info[key]||info[key]!==fight[key])))discardFight();
  replay.hidden=!fight;
  attack.hidden=!ready;
  attack.disabled=busy||!ready||hit||!canEnter();
  replay.disabled=attacking||!canEnter();
  meter.hidden=!Number.isSafeInteger(info?.hp);
  if(!meter.hidden){meter.max=info.max_hp;meter.value=info.hp;}
  status.textContent=info?.state==="defeated"?"Queen Ant defeated":ready?
    num(info.hp)+" / "+num(info.max_hp)+" shared HP":"Queen Ant has not spawned.";
  note.textContent=info?.reward==="ready"?"Your 500 coins will be added when you next load your account save.":
    info?.reward==="credited"?"500-coin contribution reward credited.":
    hit?"Damage today: "+num(info.damage)+". Your total: "+num(info.total_damage)+". Resets at "+showTime(info.next_reset)+" local time.":
    info?.total_damage?"Your total damage: "+num(info.total_damage)+".":"";
 }
 function unavailable(message){
  info=null;
  discardFight();
  meter.hidden=attack.hidden=attack.disabled=true;
  note.textContent="";
  status.textContent=message;
 }
 async function refresh(){
  busy=true;attack.disabled=true;
  try{
   const r=await fetch(ENDPOINT,{cache:"no-store",signal:globalThis.AbortSignal?.timeout?.(15000)});
   if(r.status===404){unavailable("Queen Ant is unavailable.");return;}
   if(r.status===401){unavailable("Sign in to attack Queen Ant.");return;}
   if(!r.ok)throw Error();
   info=await r.json();
  }catch{unavailable("Could not load Queen Ant. Close and reopen World Bosses to retry.");}
  finally{busy=false;}
  if(info)update();
 }
 panel.addEventListener("toggle",()=>{
  if(!panel.open)return;
  if(!signedIn){status.textContent="Sign in to attack Queen Ant.";return;}
  if(!busy)return refresh();
 });
 replay.addEventListener("click",()=>{if(fight&&!attacking&&canEnter())play(fight);});
 attack.addEventListener("click",async()=>{
  if(busy||!canEnter()||info?.state!=="active"||info.attacked_today)return;
  const party=getParty();
  if(!party.length){note.textContent="Wait for your team to finish loading.";return;}
  busy=true;attacking=true;attack.disabled=true;onChange();
  let confirmed;
  try{
   const r=await fetch(ENDPOINT,{method:"POST",signal:globalThis.AbortSignal?.timeout?.(15000),headers:{"Content-Type":"application/json","X-CSRFToken":info.csrf,"X-Vigil-World-Replay":"vitals-delta-1"},
    body:JSON.stringify({context:info.context,spawn:info.spawn,party})});
   const data=await r.json();
   if(r.ok)confirmed=data;
   else if(data.error==="save_your_team_first"){note.textContent="Save your team to your account, then retry.";}
   else if(data.error==="boss_replay_unavailable"){note.textContent="This credited attack’s replay is temporarily unavailable.";}
   else if(data.error==="boss_refresh_required"){note.textContent="Refresh the game to use the current World Boss rules. No new attempt was used.";}
   else if(data.error==="boss_attack_budget"){note.textContent="This fight could not be completed. No attempt was used.";}
   else if(data.error==="boss_hp_changed_retry"){await refresh();note.textContent="The boss’s HP changed. Try attacking again.";}
   else if(data.error==="boss_defeated"){await refresh();}
   else throw Error();
  }catch{unavailable("Attack not confirmed. Close and reopen World Bosses to check your attempt.");}
  finally{busy=false;attacking=false;if(!confirmed?.board)onChange();}
  if(confirmed){
   info={...info,...confirmed};update();
   if(confirmed.board){
    const {board,damage,spawn,next_reset,context}=info;
    fight={board,damage,spawn,next_reset,context};play(fight);
   }
  }
 });
 return {showing:()=>showing,blocking:()=>showing||attacking,renderControls(){
  attack.disabled=busy||info?.state!=="active"||!!info.attacked_today||!canEnter();
  replay.disabled=attacking||!canEnter();
 }};
}
