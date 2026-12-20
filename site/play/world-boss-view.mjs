const ENDPOINT="/api/world-boss/";
const showTime=value=>new Date(value).toLocaleTimeString([], {hour:"2-digit",minute:"2-digit"});
const num=value=>Number(value).toLocaleString();

export function setupWorldBoss(panel,{signedIn,getParty,board,canEnter,onChange,back,heading}){
 const status=panel.querySelector("#worldBossStatus"), attack=panel.querySelector("#worldBossAttack"),
   meter=panel.querySelector("#worldBossHealth"),
   replay=panel.querySelector("#worldBossReplay"), note=panel.querySelector("#worldBossNote");
 let info=null,busy=false,frameId=0,fight=null,showing=false,attacking=false;
 function stop(){if(frameId)cancelAnimationFrame(frameId);frameId=0;}
 function play(next){
  stop();
  fight=next;showing=true;
  board.open(next);onChange();board.draw(0);
  replay.hidden=false;
  heading.focus({preventScroll:true});
  heading.scrollIntoView({block:"start"});
  let start;
  const draw=ts=>{
   if(!showing){stop();return;}
   start??=ts;
   const i=Math.min(next.events.length-1,Math.floor((ts-start)/140));
   board.draw(i);
   if(i<next.events.length-1)frameId=requestAnimationFrame(draw);else frameId=0;
  };
  frameId=requestAnimationFrame(draw);
 }
 back.addEventListener("click",()=>{
  stop();showing=false;board.close();onChange();heading.closest(".arena-card").querySelector("#arenaHeading").focus();
 });
 function update(){
  const ready=info?.state==="active", hit=info?.attacked_today===true;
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
 async function refresh(){
  busy=true;attack.disabled=true;
  try{
   const r=await fetch(ENDPOINT,{cache:"no-store"});
   if(r.status===404){info=null;update();return;}
   if(r.status===401){status.textContent="Sign in to attack Queen Ant.";return;}
   if(!r.ok)throw Error();
   info=await r.json();update();
  }catch{status.textContent="Could not load Queen Ant. Close and reopen World Bosses to retry.";}
  finally{busy=false;if(info)update();}
 }
 panel.addEventListener("toggle",()=>{
  if(!panel.open)return;
  if(!signedIn){status.textContent="Sign in to attack Queen Ant.";return;}
  if(!busy)void refresh();
 });
 replay.addEventListener("click",()=>{if(fight&&!attacking&&canEnter())play(fight);});
 attack.addEventListener("click",async()=>{
  if(busy||!canEnter()||info?.state!=="active"||info.attacked_today)return;
  const party=getParty();
  if(!party.length){note.textContent="Wait for your team to finish loading.";return;}
  busy=true;attacking=true;attack.disabled=true;onChange();
  try{
   const r=await fetch(ENDPOINT,{method:"POST",headers:{"Content-Type":"application/json","X-CSRFToken":info.csrf},
    body:JSON.stringify({context:info.context,spawn:info.spawn,party})});
   const data=await r.json();
   if(r.ok){info={...info,...data};update();if(data.board)play(data.board);}
   else if(data.error==="save_your_team_first"){note.textContent="Save your team to your account, then retry.";}
   else if(data.error==="boss_defeated"){await refresh();}
   else{note.textContent="Attack not confirmed. Reopen World Bosses to check your attempt.";}
  }catch{note.textContent="Attack not confirmed. Reopen World Bosses to check your attempt.";}
  finally{busy=false;attacking=false;onChange();}
 });
 return {showing:()=>showing,blocking:()=>showing||attacking,renderControls(){
  attack.disabled=busy||info?.state!=="active"||!!info.attacked_today||!canEnter();
  replay.disabled=attacking||!canEnter();
 }};
}
