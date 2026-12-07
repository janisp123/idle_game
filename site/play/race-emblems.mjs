// One set of silhouettes for the picker and either side of the arena.
import {RACE_LABELS} from "./battle-group-classes.mjs?v=group-001";
const outlines=Object.freeze({
 human:"M3 19V8h4V4h3v4h4V4h3v4h4v11ZM10 19v-5h4v5",
 elf:"M4 20C3 9 10 4 21 3c-1 11-6 18-17 17Zm0 0L15 9",
 dark_elf:"M19.5 16.8A9 9 0 0 1 7.2 4.5a9 9 0 1 0 12.3 12.3Z",
 orc:"M3 5c0 6 2 11 9 15 7-4 9-9 9-15l-5 5-4-2-4 2ZM8 10l2 5m6-5-2 5",
 dwarf:"M2 5h20c-1 3-4 5-8 5v4l4 4v2H6v-2l4-4v-3H6L2 8Z",
});
const SVG="http://www.w3.org/2000/svg";
export function raceEmblem(race,{decorative=false}={}){
 if(!Object.hasOwn(outlines,race))return null;
 const svg=document.createElementNS(SVG,"svg"),path=document.createElementNS(SVG,"path");
 svg.setAttribute("class","race-emblem");svg.setAttribute("viewBox","0 0 24 24");
 svg.setAttribute("fill","none");svg.setAttribute("stroke","currentColor");
 svg.setAttribute("stroke-width","2");svg.setAttribute("stroke-linecap","round");svg.setAttribute("stroke-linejoin","round");
 svg.setAttribute("focusable","false");svg.dataset.raceEmblem=race;
 if(decorative)svg.setAttribute("aria-hidden","true");
 else{svg.setAttribute("role","img");svg.setAttribute("aria-label",RACE_LABELS[race]+" race");}
 path.setAttribute("d",outlines[race]);svg.append(path);
 if(!decorative){const title=document.createElementNS(SVG,"title");title.textContent=RACE_LABELS[race]+" race";svg.prepend(title);}
 return svg;
}
