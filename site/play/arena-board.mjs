import {battleRoleIcon} from "./arena-role-icons.mjs";
import {arenaTile} from "./arena-tactics.mjs";
import {ARENA_SAMPLE_MS} from "./arena-display.mjs";
// Display only. The live Arena and archived replay share this projection of
// recorded snapshots; neither changes combat, rewards, or saves.
export function arenaReplayFrame(events,requested,identifyMoves=false){
 const index=Math.max(0,Math.min(events.length-1,Number.isFinite(requested)?Math.trunc(requested):0));
 const event=events[index],positions=event?.vitals??{},before=events[index-1]?.vitals??positions,arrows=[];
 for(const [id,to] of Object.entries(positions)){
  const from=before[id];
  if(from&&(from.x!==to.x||from.y!==to.y))arrows.push({kind:"move",from,to,...(identifyMoves?{actor:id,target:id}:{})});
 }
 const from=positions[event?.actor],to=positions[event?.target];
 if(from&&to&&event.damage>0)arrows.push({kind:"damage",from,to,amount:event.damage});
 if(from&&to&&event.healing>0)arrows.push({kind:"heal",from,to,amount:event.healing});
 return {index,event,positions,before,arrows};
}
// Only the live raid requests a span. Preserve event identity and amounts
// while anchoring effects to the current movement beat.
export function arenaReplaySpan(events,first,index,motion){
 const frame=arenaReplayFrame(events,index,true),arrows=[];
 // Raid effects follow the displayed tokens, even between movement beats.
 const displayed=(id,p)=>motion?{...p,x:motion.coords[id].x,y:motion.coords[id].y}:p;
 if(motion)frame.positions=Object.fromEntries(Object.entries(frame.positions).map(([id,p])=>[id,displayed(id,p)]));
 // A ready impact can precede an unrelated fighter's delayed step.
 // Use the recorded target snapshot, never a net-HP estimate.
 for(const i of motion?.early??[]){
  const e=events[i];
  frame.positions[e.target]=displayed(e.target,e.vitals[e.target]);
 }
 const add=i=>{
  const step=i===index?frame:arenaReplayFrame(events,i,true);
  for(const arrow of step.arrows){
   if(arrow.kind==="move")continue;
   const {actor,target}=step.event;
   arrows.push({eventIndex:i,actor,target,...arrow,from:displayed(actor,arrow.from),to:displayed(target,arrow.to)});
  }
 };
 for(let i=first;i<=index;i++)if(!motion?.skip?.includes(i))add(i);
 if(!motion?.seek)for(const i of motion?.extra??[])add(i);
 return {...frame,before:events[first-1]?.vitals??frame.before,arrows};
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
const center=p=>({x:(p.x+(p.size??1)/2)*TILE,y:(p.y+(p.size??1)/2)*TILE});
function drawArrow({kind,from,to,amount,eventIndex,actor,target},prefix,layout){
 const a=center(from),b=center(to),color=colors[kind],same=a.x===b.x&&a.y===b.y;
 const raid=eventIndex!==undefined;
 const group=svg("g",{"data-action":kind,...(raid?{"data-event":eventIndex,"data-source":actor,"data-target":target}:{})});
 if(raid&&amount!==undefined){
  // Separate repeated hits and reciprocal arrows, even for identical amounts.
  const key=[actor,target].sort().join("/"),lane=layout.lanes.get(key)??0;
  layout.lanes.set(key,lane+1);
  const offset=(actor>target?-1:1)*(lane%2?1:-1)*Math.ceil(lane/2)*68;
  const heal=kind==="heal",r=(to.size===3?66:23)+lane*8;
  const length=Math.hypot(b.x-a.x,b.y-a.y)||1,dx=(b.x-a.x)/length,dy=(b.y-a.y)/length;
  const x=(a.x+b.x)/2-dy*offset,y=(a.y+b.y)/2+dx*offset;
  const stroke={fill:"none",stroke:color,"stroke-width":2.25,...(heal?{"stroke-dasharray":"6 4"}:{})};
  if(same)group.append(svg("circle",{cx:b.x,cy:b.y,r,...stroke}));
  else group.append(svg("path",{d:"M"+(a.x+dx*12)+" "+(a.y+dy*12)+" Q"+x+" "+y+" "+(b.x-dx*18)+" "+(b.y-dy*18),
    ...stroke,"marker-end":"url(#"+prefix+"-"+kind+")"}));
  const labelX=Math.max(55,Math.min(layout.width-55,same?b.x:(a.x+b.x+2*x)/4));
  const ringLabel=b.y-r<46?b.y+r+32:b.y-r-6;
  const preferred=Math.max(40,Math.min(layout.height-16,same?ringLabel:(a.y+b.y+2*y)/4-12));
  const nearby=layout.labels.filter(p=>Math.abs(p.x-labelX)<96);
  const labelY=[preferred,...nearby.flatMap(p=>[p.y-50,p.y+50])]
   .sort((a,b)=>Math.abs(a-preferred)-Math.abs(b-preferred))
   .find(y=>y>=40&&y<=layout.height-16&&nearby.every(p=>Math.abs(p.y-y)>=48))??preferred;
  layout.labels.push({x:labelX,y:labelY});
  const n=svg("text",{x:labelX,y:labelY,fill:color,class:"arena-replay-amount arena-raid-amount"});
  n.textContent=(heal?"+":"−")+amount;
  group.append(n);return group;
 }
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
const DEATH_MS=5000;
function deathEffect(id,index,spot,name){
 const p=center(spot),size=spot.size??1,ally=id.startsWith("player:"),
  side=ally?"#b2d8fa":"#ffd0bd",slot=(ally?"Y":"E")+(Number(id.split(":")[1])+1);
 const marker=svg("g",{"data-death-fighter":id,"data-death-event":index,transform:"translate("+p.x+" "+p.y+")"});
 const effect=svg("g",{transform:"scale("+Math.min(size,2)+")"});
 const trace=svg("g",{class:"arena-death-trace"});
 trace.append(svg("ellipse",{cx:1,cy:7,rx:17,ry:7,fill:"#5b171e",stroke:"#a3424a","stroke-width":1}),
  svg("path",{d:"M-19 6l4-3 3 2-1 3zM15 5l5 2-1 2-4-1zM-2 12l4 1-2 2-4-1z",fill:"#94303a"}));
 const fall=svg("g",{class:"arena-death-fall"});
 fall.append(svg("path",{d:"M-10 7L-8-4-3-7H4L9-4 11 7 3 11H-3Z",fill:ally?"#285279":"#703b33",stroke:side,"stroke-width":1.5}),
  svg("circle",{cy:-10,r:4,fill:"#372a2b",stroke:side,"stroke-width":1.5}));
 const title=svg("title"),label=svg("text",{x:0,y:-11,fill:side,class:"arena-death-label","data-death-label":""});
 title.textContent=name;label.textContent=slot;
 effect.append(trace,fall,label);marker.append(title,effect);return marker;
}
let nextBoardId=0;
export function createArenaBoard(board,clock=()=>performance.now()){
 const prefix="arenaBoardArrow-"+(++nextBoardId),layer=svg("g"),tokens=new Map();
 const deathLayer=svg("g",{"aria-hidden":"true","pointer-events":"none"}),deathTimers=new Map(),seenDeaths=new Set();
 let fight=null,lastFrame=null,lastQuiet=false,lastBeat,kept,deathMode=false,resuming=false,lastDrawAt;
 const clearDeaths=()=>{
  for(const timer of deathTimers.values())clearTimeout(timer);
  deathTimers.clear();deathLayer.replaceChildren();
 };
 document.addEventListener("visibilitychange",()=>{
  if(document.hidden){resuming=true;clearDeaths();}
 });
 return {
  open(next,showDeaths=false){
   fight=next;deathMode=showDeaths;lastFrame=null;tokens.clear();layer.replaceChildren();
   clearDeaths();seenDeaths.clear();
   const d=svg("defs"),tiles=svg("g"),units=svg("g");
   for(const [kind,color] of Object.entries(colors)){
    const marker=svg("marker",{id:prefix+"-"+kind,viewBox:"0 0 8 8",refX:7,refY:4,markerWidth:5,markerHeight:5,orient:"auto"});
    marker.append(svg("path",{d:"M0 0L8 4 0 8Z",fill:color}));d.append(marker);
   }
   const pitch=fight.gridPitch??1,pad=(pitch-1)/2;
   const rows=(fight.boardHeight-2*pad)/pitch,columns=(fight.boardWidth-2*pad)/pitch;
   for(let y=0;y<rows;y++)for(let x=0;x<columns;x++){
    tiles.append(svg("rect",{x:(x*pitch+pad)*TILE,y:(y*pitch+pad)*TILE,width:TILE*pitch,height:TILE*pitch,
     class:"arena-replay-tile "+((x+y)%2?"dark-tile":"light-tile"),...(fight.arenaMap?{style:tileStyle(arenaTile(fight.arenaMap,x,y))}:{})}));
   }
   for(const fighter of fight.formation){
    const player=fighter.side==="player",number=Number(fighter.id.split(":")[1])+1;
    const role=battleRoleIcon(fighter.role);
    const group=svg("g",{"data-fighter":fighter.id,"data-team":fighter.side,...(fighter.size?{"data-size":fighter.size}:{}),...(role?{"data-role":fighter.role}:{})}),title=svg("title"),hp=svg("rect",{x:-12,y:12,width:24,height:3,rx:1,fill:"#f1eee1"});
    const label=svg("text",role?{x:11,y:10,class:"arena-replay-label arena-replay-slot"}:{y:4,class:"arena-replay-label"});
    label.textContent=role?String(number):(player?"Y":"E")+number;
    if(fighter.size===3&&fighter.side==="enemy"){
     const raid=fighter.bossStyle==="raid";
     group.setAttribute("data-boss",raid?"raid":"queen-ant");
     group.append(title);
     if(raid){
      group.append(svg("rect",{x:-59,y:-59,width:118,height:118,rx:8,class:"raid-board-boss"}),
       svg("path",{d:"M-19 -58V58M19 -58V58M-58 -19H58M-58 19H58",class:"raid-board-boss-grid"}));
      if(role)group.append(glyph(role,{transform:"translate(-24 -31) scale(2)",color:"#ffe1b3","data-role-glyph":fighter.role}));
     }else group.append(svg("image",{x:-60,y:-60,width:120,height:120,href:"world-boss-queen-ant.svg"}));
     group.append(svg("rect",{x:-12,y:12,width:24,height:3,rx:1,fill:"#171721",transform:"translate(0 40) scale(3 1)"}),hp);
     hp.setAttribute("transform","translate(0 40) scale(3 1)");
     tokens.set(fighter.id,{group,title,hp,role});units.append(group);continue;
    }
    group.append(title,svg("circle",{r:14,fill:player?"#23537a":"#7b4036",stroke:player?"#b2d8fa":"#ffd0bd","stroke-width":2}),
     svg("rect",{x:-12,y:12,width:24,height:3,rx:1,fill:"#171721"}),hp);
    if(role)group.append(glyph(role,{transform:"translate(-10 -11) scale(.8)",color:"#fff","data-role-glyph":fighter.role}),svg("circle",{cx:11,cy:7,r:5,fill:player?"#142f45":"#4d271f"}));
    if(fighter.companion){
     const pet=svg("g",{"data-companion":fighter.companion,transform:"translate(-11 -9)"});
     pet.append(svg("circle",{r:5.7,fill:"#1d1929",stroke:"#ffd489","stroke-width":1}),
      svg("path",{d:"M-3 -3L-1 -2H1L3 -3V1L0 3L-3 1Z",fill:"#ffd489"}));
     group.append(pet);
    }
    group.append(label);
    tokens.set(fighter.id,{group,title,hp,role});units.append(group);
   }
   board.setAttribute("viewBox","0 0 "+fight.boardWidth*TILE+" "+fight.boardHeight*TILE);
   board.replaceChildren(d,tiles,deathLayer,units,layer);
  },
  draw(requested,first,motion,playing=false){
   if(!fight)return null;
   const now=clock(),longGap=lastDrawAt!==undefined&&now-lastDrawAt>3*ARENA_SAMPLE_MS;
   lastDrawAt=now;
   // Reconstruct rather than replay old deaths after a long foreground stall.
   const reconstruct=deathMode&&(!playing||motion?.seek||!lastFrame||requested<lastFrame.index||resuming||document.hidden||longGap);
   if(reconstruct)clearDeaths();
   if(!document.hidden)resuming=false;
   const quiet=first>requested&&(!motion?.extra?.length||motion.seek);
   const keep=Boolean(motion?.keepCues);
   if(!motion?.extra?.length&&lastFrame?.index===requested&&quiet===lastQuiet&&motion?.coords===lastBeat&&keep===kept)return lastFrame;
   kept=keep;
   lastBeat=motion?.coords;
   lastQuiet=quiet;
   const frame=first===undefined?arenaReplayFrame(fight.events,requested):arenaReplaySpan(fight.events,first,requested,motion);
   for(const [id,token] of tokens){
    const spot=frame.positions[id],p=center(spot),ko=!spot.hp;
    if(motion)token.group.style.transition=motion.seek||motion.relocations?.includes(id)?"none":"";
    token.group.style.transform="translate("+p.x+"px,"+p.y+"px)";
    token.group.setAttribute("class","arena-replay-token"+(ko?" knocked-out":""));
    token.group.style.visibility=ko&&(deathMode||!(frame.before[id]?.hp>0))?"hidden":"visible";
    token.hp.setAttribute("width",24*spot.hp/spot.maxHP);
    token.title.textContent=fight.names[id]+(token.role?" · "+token.role.label:"")+": "+spot.hp+"/"+spot.maxHP+" HP";
   }
   const layout=first===undefined?null:{lanes:new Map(),labels:[],width:fight.boardWidth*TILE,height:fight.boardHeight*TILE};
   // An intervening status snapshot must not erase a raid impact. Keep
   // the original nodes until expiry instead of creating duplicate cues.
   if(!keep||frame.arrows.length)layer.replaceChildren(...frame.arrows.map(arrow=>drawArrow(arrow,prefix,layout)));
   if(deathMode&&!reconstruct){
    const showDeaths=i=>{
     const prior=fight.events[i-1]?.vitals;
     for(const [id,p] of Object.entries(fight.events[i]?.vitals??{})){
      const key=i+":"+id,spot=frame.positions[id];
      if(!(prior?.[id]?.hp>0)||p.hp!==0||spot?.hp!==0||seenDeaths.has(key))continue;
      seenDeaths.add(key);
      const effect=deathEffect(id,i,spot,fight.names[id]??id);deathLayer.append(effect);
      deathTimers.set(effect,setTimeout(()=>{effect.remove();deathTimers.delete(effect);},DEATH_MS));
     }
    };
    for(let i=Math.max(1,first??lastFrame.index+1);i<=frame.index;i++)showDeaths(i);
    for(const i of motion?.extra??[])showDeaths(i);
   }
   return lastFrame=frame;
  },
  close(){fight=null;lastFrame=null;tokens.clear();board.replaceChildren();layer.replaceChildren();clearDeaths();seenDeaths.clear();}
 };
}
