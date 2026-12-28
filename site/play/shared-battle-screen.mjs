import {createArenaBoard} from "./arena-board.mjs";

const labels={farm:"Persistent monster farming zone",arena:"Current Arena fight",raid:"Live raid battle board",tower:"Current Tower fight",world:"Queen Ant battle board"};
// One physical board. Only the active mode can mutate it. The model stays
// with its own view so returning to a fight doesn't reuse the other view's frame.
export function createBattleScreen(root,host,renderer=createArenaBoard(host)){
 const views=new Map();
 const paintsDeaths=mode=>mode==="farm"||mode==="arena"||mode==="raid"||mode==="world";
 let active=null;
 const refresh=()=>{
  const entry=views.get(active);
  for(const name of ["frame","bout","floor"])delete host.dataset[name];
  root.hidden=!entry?.model;
  if(entry?.model){
   renderer.open(entry.model,paintsDeaths(active));
   Object.assign(host.dataset,entry.data);
   // Opening the physical board discards its SVG state. Restore only the
   // latest raid snapshot, even if its painter last ran on an inactive port.
   if(entry.snapshot){
    const {index,motion}=entry.snapshot;
    renderer.draw(index,index+1,{...motion,seek:true,keepCues:false});
    host.dataset.frame=String(index);
   }
  }
  else renderer.close();
 };
 return {
  activate(mode){
   if(active===mode)return;
   active=mode;root.dataset.mode=mode;
   host.setAttribute("aria-label",labels[mode]);
   refresh();
  },
  port(mode){
   if(!views.has(mode))views.set(mode,{model:null,data:{}});
   const entry=views.get(mode);
   return {
    open(model){entry.snapshot=null;entry.model=model;entry.data={};if(active===mode)refresh();},
    draw(index,first,motion){
     if(!entry.model)return null;
     if(motion&&(mode==="raid"||mode==="world"))entry.snapshot={index,motion};
     if(active!==mode)return null;
     const frame=renderer.draw(index,first,motion,paintsDeaths(mode));
     host.dataset.frame=String(index);
     return frame;
    },
    set(name,value){entry.data[name]=String(value);if(active===mode)host.dataset[name]=String(value);},
    close(){entry.snapshot=null;entry.model=null;entry.data={};if(active===mode)refresh();}
   };
  }
 };
}
