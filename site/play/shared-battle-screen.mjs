import {createArenaBoard} from "./arena-board.mjs";

const labels={arena:"Current Arena fight",raid:"Live raid battle board",tower:"Current Tower fight",world:"Queen Ant battle board"};
// One physical board. Only the active mode can mutate it. The model stays
// with its own view so returning to a fight doesn't reuse the other view's frame.
export function createBattleScreen(root,host,renderer=createArenaBoard(host)){
 const views=new Map();
 let active=null;
 const refresh=()=>{
  const entry=views.get(active);
  for(const name of ["frame","bout","floor"])delete host.dataset[name];
  root.hidden=!entry?.model;
  if(entry?.model){renderer.open(entry.model);Object.assign(host.dataset,entry.data);}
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
    open(model){entry.model=model;entry.data={};if(active===mode)refresh();},
    draw(index,first,motion){
     if(active!==mode||!entry.model)return null;
     const frame=renderer.draw(index,first,motion);
     host.dataset.frame=String(index);
     return frame;
    },
    set(name,value){entry.data[name]=String(value);if(active===mode)host.dataset[name]=String(value);},
    close(){entry.model=null;entry.data={};if(active===mode)refresh();}
   };
  }
 };
}
