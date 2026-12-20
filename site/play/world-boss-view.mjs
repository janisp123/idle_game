const ENDPOINT="/api/world-boss/";
const showTime=value=>new Date(value).toLocaleTimeString([], {hour:"2-digit",minute:"2-digit"});
const num=value=>Number(value).toLocaleString();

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
 function play({board:next,damage}){
  stop();
  showing=true;
  board.open(next);onChange();board.draw(0);
  const credit=num(damage)+" damage already applied.";
  result.textContent="Replaying your attack. "+credit;
  replay.hidden=false;
  heading.focus({preventScroll:true});
  heading.scrollIntoView({block:"start"});
  let start,last=0;
  const draw=ts=>{
   if(!showing){stop();return;}
   start??=ts;
   const i=Math.min(next.events.length-1,Math.floor((ts-start)/140));
   if(i!==last){board.draw(i);last=i;}
   if(i<next.events.length-1){frameId=requestAnimationFrame(draw);return;}
   frameId=0;
   const final=next.events[i].vitals;
   const outcome=final["enemy:0"].hp===0?"Queen Ant defeated.":
    next.formation.some(f=>f.side==="player"&&final[f.id].hp>0)?"The 24-round limit was reached.":"Your team was defeated.";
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
   const r=await fetch(ENDPOINT,{method:"POST",signal:globalThis.AbortSignal?.timeout?.(15000),headers:{"Content-Type":"application/json","X-CSRFToken":info.csrf},
    body:JSON.stringify({context:info.context,spawn:info.spawn,party})});
   const data=await r.json();
   if(r.ok)confirmed=data;
   else if(data.error==="save_your_team_first"){note.textContent="Save your team to your account, then retry.";}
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
