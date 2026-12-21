// Evaluated in a local guest game by raid_motion_browser.py. All three SVGs
// use the production renderer. The real manager draws determine Arena samples.
async () => {
 const [screen,arena,raid,world,playback,manager,session] = await Promise.all([
  "shared-battle-screen","arena-presentation","raid-view","world-boss-view",
  "raid-playback","arena-manager","raid-session"
 ].map(name=>import("./"+name+".mjs")));
 const t=1800000000000;
 const {raidRun:run}=session.beginRaid(manager.enterArena(manager.newArenaManager(t),t,()=>.5,t).state,10,2,undefined,1);
 const result=session.raidResult(run);
 const host=document.createElement("section");
 host.style.cssText="position:fixed;inset:0;background:#191415;z-index:99";
 document.body.append(host);
 const make=mode=>{
  const root=document.createElement("div");
  const board=document.createElementNS("http://www.w3.org/2000/svg","svg");
  board.style.cssText="width:100%;height:31vh";
  root.append(board);host.append(root);
  const view=screen.createBattleScreen(root,board);
  view.activate(mode);
  return {view,board,port:view.port(mode)};
 };
 const a=make("arena"),p=make("raid"),w=make("world");
 // Nineteen identical four-action samples. A 10 s Arena bout has 19
 // foreground samples after formation, before the reserved verdict.
 const events=[structuredClone(result.events[0])],boss="enemy:0";
 events[0].vitals["player:0"].hp--;
 for(let n=0;n<19;n++){
  for(const [actor,target,heal] of [["player:0",boss,false],["player:1","player:0",true],
                                   ["player:2",boss,false],[boss,"player:0",false]]){
   const vitals=structuredClone(events.at(-1).vitals);
   const healing=heal?1:0,damage=healing?0:1;
   vitals[target].hp+=healing-damage;
   events.push({actor,target,round:n<10?1:2,type:heal?"heal":"hit",damage,healing,vitals});
  }
 }
 const model=raid.raidBoardModel(run,{...result,events,durationMs:10000});
 const receipt=world.worldPlayback(model);
 const preview={board:{...model,events:[...model.events,...Array(4).fill(model.events.at(-1))]}};
 a.port.open(preview.board);a.port.draw(0);
 p.port.open(model);w.port.open(model);
 const personal=playback.raidPainter(p.port,model),queen=playback.raidPainter(w.port,receipt);
 personal(0,0);queen(0,0);
 let start,wanted=0,raf;
 const times={arena:[],raid:[],world:[]},observers=[];
 for(const [mode,{board}] of Object.entries({arena:a,raid:p,world:w})){
  const observer=new MutationObserver(records=>{
   const added=records.flatMap(r=>Array.from(r.addedNodes)).filter(el=>el.dataset?.action);
   if(added.length)times[mode].push([performance.now()-start,added.map(el=>Number(el.dataset.event)||0)]);
  });
  observer.observe(board,{childList:true,subtree:true});observers.push(observer);
 }
 function animate(){
  const elapsed=performance.now()-start;
  personal(elapsed,raid.raidBoardFrame(model,elapsed));
  while(receipt.due[wanted+1]<=elapsed)wanted++;
  queen(elapsed,wanted);
  raf=requestAnimationFrame(animate);
 }
 const live=document.querySelector("#arenaLiveBoard");
 await new Promise((resolve,reject)=>{
  const timeout=setTimeout(()=>{observer.disconnect();cancelAnimationFrame(raf);reject(Error("No manager ticks"));},14000);
  const observer=new MutationObserver(()=>{
   if(!start){start=performance.now();raf=requestAnimationFrame(animate);return;}
   const elapsed=performance.now()-start;
   if(elapsed>=9800){
    observer.disconnect();cancelAnimationFrame(raf);clearTimeout(timeout);resolve();return;
   }
   a.port.draw(arena.liveArenaEventIndex(preview,elapsed,10000));
  });
  observer.observe(live,{attributeFilter:["data-frame"]});
 });
 observers.forEach(o=>o.disconnect());
 // Inactive draws return null. Restore both the last inactive state and
 // a second unchanged same-index return without replaying prior impacts.
 const quiet=playback.raidPainter(p.port,model);
 quiet(0,0,true);p.view.activate("arena");
 const inactive=quiet(100,4).frame===null;
 const restored=[];
 for(let i=0;i<2;i++){
  p.view.activate("raid");
  quiet(100,4);
  restored.push([p.board.dataset.frame,p.board.querySelectorAll("[data-action]").length,
   p.board.querySelectorAll("[data-fighter]").length===14&&[...p.board.querySelectorAll("[data-fighter]")].every(el=>el.style.transform.startsWith("translate("))]);
  p.view.activate("arena");
 }
 // A trailing receipt status may update the index without an impact.
 w.port.close();
 const tail={...model,events:[model.events[0],model.events[1],{vitals:model.events[1].vitals}]};
 w.port.open(tail);
 const paint=playback.raidPainter(w.port,world.worldPlayback(tail));
 paint(0,0);paint(1,1);
 const first=w.board.querySelector("[data-action]");
 await new Promise(requestAnimationFrame);paint(20,2);
 const survived=Boolean(first)&&first===w.board.querySelector("[data-action]");
 await new Promise(resolve=>setTimeout(resolve,525));paint(550,2);
 const expired=!w.board.querySelector("[data-action]");
 w.port.close();
 const closed=!w.board.childElementCount;
 host.remove();
 return {times,restored,inactive,survived,expired,closed};
}
