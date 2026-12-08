import {ARENA_ROLE_ICONS,arenaRoleIcon} from "./arena-role-icons.mjs";
import {arenaTile} from "./arena-tactics.mjs";
// Display only. The live Arena and history replay share this projection of
// recorded snapshots; neither changes combat, rewards, or saves.
export function arenaReplayFrame(events,requested){
 const index=Math.max(0,Math.min(events.length-1,Number.isFinite(requested)?Math.trunc(requested):0));
 const event=events[index],positions=event?.vitals??{},before=events[index-1]?.vitals??positions,arrows=[];
 for(const [id,to] of Object.entries(positions)){
  const from=before[id];
  if(from&&(from.x!==to.x||from.y!==to.y))arrows.push({kind:"move",from,to});
 }
 const from=positions[event?.actor],to=positions[event?.target];
 if(from&&to&&event.damage>0)arrows.push({kind:"damage",from,to,amount:event.damage});
 if(from&&to&&event.healing>0)arrows.push({kind:"heal",from,to,amount:event.healing});
 return {index,event,positions,before,arrows};
}
const NS="http://www.w3.org/2000/svg",TILE=40;
const colors={move:"#f2d284",damage:"#ff7777",heal:"#78e6a3"};
const svg=(name,attrs={})=>{
 const el=document.createElementNS(NS,name);
 for(const [key,value] of Object.entries(attrs))el.setAttribute(key,value);
 return el;
};
const tileStyle=kind=>kind==="tree"?"fill:#274537":kind==="wall"?"fill:#575968":kind==="mud"?"fill:#64543b":"";
const glyph=(role,attrs={})=>svg("path",{d:role.path,fill:"none",stroke:"currentColor","stroke-width":2,"stroke-linecap":"round","stroke-linejoin":"round",...attrs});
const center=p=>({x:(p.x+.5)*TILE,y:(p.y+.5)*TILE});
function drawArrow({kind,from,to,amount},prefix){
 const a=center(from),b=center(to),color=colors[kind],same=a.x===b.x&&a.y===b.y;
 const group=svg("g",{"data-action":kind});
 if(same)group.append(svg("circle",{cx:b.x,cy:b.y,r:16,fill:"none",stroke:color,"stroke-width":3}));
 else{
  const length=Math.hypot(b.x-a.x,b.y-a.y),dx=(b.x-a.x)/length,dy=(b.y-a.y)/length;
  group.append(svg("line",{x1:a.x+dx*9,y1:a.y+dy*9,x2:b.x-dx*14,y2:b.y-dy*14,
   stroke:color,"stroke-width":kind==="move"?2.5:3.5,"stroke-dasharray":kind==="move"?"4 3":"none",
   "marker-end":"url(#"+prefix+"-"+kind+")"}));
 }
 if(amount!==undefined){
  const n=svg("text",{x:b.x+(same?0:(a.x-b.x)*.34),y:Math.max(14,b.y+(a.y-b.y)*.34-9),
   fill:color,class:"arena-replay-amount"});
  n.textContent=(kind==="heal"?"+":"−")+amount;group.append(n);
 }
 return group;
}
let nextBoardId=0;
export function createArenaBoard(board){
 const prefix="arenaBoardArrow-"+(++nextBoardId),layer=svg("g"),tokens=new Map();
 let fight=null,lastFrame=null;
 return {
  open(next){
   fight=next;lastFrame=null;tokens.clear();
   const d=svg("defs"),tiles=svg("g"),units=svg("g");
   for(const [kind,color] of Object.entries(colors)){
    const marker=svg("marker",{id:prefix+"-"+kind,viewBox:"0 0 8 8",refX:7,refY:4,markerWidth:5,markerHeight:5,orient:"auto"});
    marker.append(svg("path",{d:"M0 0L8 4 0 8Z",fill:color}));d.append(marker);
   }
   for(let y=0;y<fight.boardHeight;y++)for(let x=0;x<fight.boardWidth;x++){
    tiles.append(svg("rect",{x:x*TILE,y:y*TILE,width:TILE,height:TILE,
     class:"arena-replay-tile "+((x+y)%2?"dark-tile":"light-tile"),...(fight.arenaMap?{style:tileStyle(arenaTile(fight.arenaMap,x,y))}:{})}));
   }
   for(const fighter of fight.formation){
    const player=fighter.side==="player",number=Number(fighter.id.split(":")[1])+1;
    const role=arenaRoleIcon(fighter.role);
    const group=svg("g",{"data-fighter":fighter.id,"data-team":fighter.side,...(role?{"data-role":fighter.role}:{})}),title=svg("title"),hp=svg("rect",{x:-12,y:12,width:24,height:3,rx:1,fill:"#f1eee1"});
    const label=svg("text",role?{x:11,y:10,class:"arena-replay-label arena-replay-slot"}:{y:4,class:"arena-replay-label"});
    label.textContent=role?String(number):(player?"Y":"E")+number;
    group.append(title,svg("circle",{r:14,fill:player?"#23537a":"#7b4036",stroke:player?"#b2d8fa":"#ffd0bd","stroke-width":2}),
     svg("rect",{x:-12,y:12,width:24,height:3,rx:1,fill:"#171721"}),hp);
    if(role)group.append(glyph(role,{transform:"translate(-10 -11) scale(.8)",color:"#fff","data-role-glyph":fighter.role}),svg("circle",{cx:11,cy:7,r:5,fill:player?"#142f45":"#4d271f"}));
    group.append(label);
    tokens.set(fighter.id,{group,title,hp,role});units.append(group);
   }
   board.setAttribute("viewBox","0 0 "+fight.boardWidth*TILE+" "+fight.boardHeight*TILE);
   board.replaceChildren(d,tiles,units,layer);
  },
  draw(requested){
   if(!fight)return null;
   if(lastFrame?.index===requested)return lastFrame;
   const frame=arenaReplayFrame(fight.events,requested);
   for(const [id,token] of tokens){
    const spot=frame.positions[id],p=center(spot),ko=!spot.hp;
    token.group.style.transform="translate("+p.x+"px,"+p.y+"px)";
    token.group.setAttribute("class","arena-replay-token"+(ko?" knocked-out":""));
    token.group.style.visibility=ko&&!(frame.before[id]?.hp>0)?"hidden":"visible";
    token.hp.setAttribute("width",24*spot.hp/spot.maxHP);
    token.title.textContent=fight.names[id]+(token.role?" · "+token.role.label:"")+": "+spot.hp+"/"+spot.maxHP+" HP";
   }
   layer.replaceChildren(...frame.arrows.map(arrow=>drawArrow(arrow,prefix)));
   return lastFrame=frame;
  },
  close(){fight=null;lastFrame=null;tokens.clear();board.replaceChildren();layer.replaceChildren();}
 };
}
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
 function draw(requested){
  if(!fight)return;
  const frame=renderer.draw(requested);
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
  if(index===fight.events.length-1)draw(0);
  get("arenaReplayPlay").textContent="Pause";timer=setInterval(()=>draw(index+1),750);
 });
 return {
  open(next){
   stop();fight=next;
   renderer.open(next);seek.max=fight.events.length-1;draw(0);
  },
  close(){stop();fight=null;renderer.close();}
 };
}
