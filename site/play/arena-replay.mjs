// Archived replay controls. The public Arena imports only the shared board.
import {ARENA_ROLE_ICONS} from "./arena-role-icons.mjs";
import {createArenaBoard} from "./arena-board.mjs";
export {arenaReplayFrame} from "./arena-board.mjs";
const svg=(name,attrs={})=>{
 const el=document.createElementNS("http://www.w3.org/2000/svg",name);
 for(const [key,value] of Object.entries(attrs))el.setAttribute(key,value);
 return el;
};
const glyph=(role,attrs={})=>svg("path",{d:role.path,fill:"none",stroke:"currentColor","stroke-width":2,"stroke-linecap":"round","stroke-linejoin":"round",...attrs});
export function createArenaReplay(get,caption){
 const renderer=createArenaBoard(get("arenaReplayBoard")),seek=get("arenaReplaySeek");
 const key=get("arenaReplayRoleKey");
 if(key)for(const role of Object.values(ARENA_ROLE_ICONS)){
  const item=document.createElement("span"),icon=svg("svg",{viewBox:"0 0 24 24",width:18,height:18,"aria-hidden":"true"});
  icon.append(glyph(role));item.append(icon,document.createTextNode(role.label));key.append(item);
 }
 let fight=null,index=0,timer=null;
 function stop(){
  if(timer!==null)clearInterval(timer);
  timer=null;get("arenaReplayPlay").textContent="Play";
 }
 function draw(requested,playing=false){
  if(!fight)return;
  const frame=renderer.draw(requested,undefined,undefined,playing);
  index=frame.index;
  const last=fight.events.length-1;
  seek.value=index;seek.setAttribute("aria-valuetext",index===0?"Starting formation":"Step "+index+" of "+last);
  get("arenaReplayStep").textContent=index===0?"Starting formation · Step 0 of "+last:"Step "+index+" of "+last;
  get("arenaReplayCaption").textContent=index===0?"Both teams are in their starting positions.":
   index===last?fight.explanation:caption(frame.event,fight,index);
  get("arenaReplayBack").disabled=index===0;get("arenaReplayNext").disabled=index===last;
  if(index===last)stop();
 }
 get("arenaReplayBack").addEventListener("click",()=>{stop();draw(index-1);});
 get("arenaReplayNext").addEventListener("click",()=>{stop();draw(index+1);});
 seek.addEventListener("input",()=>{stop();draw(Number(seek.value));});
 get("arenaReplayPlay").addEventListener("click",()=>{
  if(timer!==null){stop();return;}
  if(!fight)return;
  if(index===fight.events.length-1){renderer.open(fight,true);draw(0);}
  get("arenaReplayPlay").textContent="Pause";timer=setInterval(()=>draw(index+1,true),750);
 });
 return {
  open(next){
   stop();fight=next;
   renderer.open(next,true);seek.max=fight.events.length-1;draw(0);
  },
  close(){stop();fight=null;renderer.close();}
 };
}
