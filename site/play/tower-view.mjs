import {createArenaBoard} from "./arena-board.mjs";
import {GROUP_ARENAS} from "./arenas.mjs?v=bal-002";
import {teamArenaWidth} from "./team-combat.mjs?v=raid-001";
import {towerBattle,TOWER_ATTEMPT_MS} from "./endless-tower.mjs";

export function towerBoardModel(run){
 const result=towerBattle(run),terrain=GROUP_ARENAS.find(a=>a.id===run.arenaId);
 const players=Object.values(run.frozen.players),enemies=run.enemies;
 const formation=[],names={};
 for(const [side,team] of [["player",players],["enemy",enemies]])team.forEach((unit,i)=>{
  const id=side+":"+i;formation.push({id,side,role:unit.role});
  names[id]=(side==="player"?"Your character ":"Tower opponent ")+(i+1);
 });
 return {events:result.events,formation,names,arenaMap:result.arenaMap,
  boardWidth:result.arenaMap?.width??teamArenaWidth(terrain,run.frozen.groupCombatRules),
  boardHeight:result.arenaMap?.height??Math.max(players.length,enemies.length)};
}
export function createTowerView(host){
 const board=createArenaBoard(host);
 let current=null,last=0;
 return {render(run,now){
  if(!run){if(current){board.close();current=null;delete host.dataset.floor;delete host.dataset.frame;}return;}
  if(current!==run){
   const model=towerBoardModel(run);board.open(model);current=run;last=model.events.length-1;
   host.dataset.floor=run.floor;
  }
  const elapsed=Math.max(0,now-run.startedAtMs);
  const frame=Math.min(Math.max(0,last-1),Math.floor(elapsed/TOWER_ATTEMPT_MS*last));
  board.draw(frame);host.dataset.frame=frame;
 }};
}
