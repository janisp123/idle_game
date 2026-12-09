// Shared geometry and team-first scoring for versioned Arena bouts.
export const ARENA_TACTICS_VERSION=1;
export const PACKED_GATEHOUSE_LAYOUT=1;
// Two facing ranks. In an uneven matchup, the shorter rank is centered
// and the unused parts of its column are walls, not an escape lane.
export const packedGatehouse=(playerCount,enemyCount)=>{
 const height=Math.max(playerCount,enemyCount);
 return {id:"gatehouse_chamber",width:2,height,packed:true,
  ranks:[playerCount,enemyCount].map(count=>({first:Math.floor((height-count)/2),count}))};
};
export const arenaGap=(a,b)=>Math.abs(a.x-b.x)+Math.abs(a.y-b.y);
export const arenaAttackRange=weapon=>weapon.ranged?3:1;
export function arenaTile({id,width,height,ranks},x,y){
 if(ranks){
  const rank=ranks[x];
  return rank&&y>=rank.first&&y<rank.first+rank.count?"floor":"wall";
 }
 const middle=Math.floor(height/2),centre=Math.floor(width/2);
 if(id==="marshland"&&Math.abs(x-centre)<=1)return "mud";
 if(id==="narrow_bridge"&&Math.abs(x-centre)<=1&&Math.abs(y-middle)>1)return "wall";
 if(id==="dense_forest"&&(x===centre-1||x===centre)&&Math.abs(y-middle)===Math.min(2,Math.max(1,middle)))return "tree";
 if(id==="ruined_streets"&&x===centre&&Math.abs(y-middle)===1)return "wall";
 return "floor";
}
export const solidArenaTile=(map,x,y)=>["tree","wall"].includes(arenaTile(map,x,y));
export function clearArenaLine(map,a,b){
 let x=a.x,y=a.y,ix=0,iy=0;
 const dx=Math.abs(b.x-x),dy=Math.abs(b.y-y),sx=Math.sign(b.x-x),sy=Math.sign(b.y-y);
 const blocked=(cx,cy)=>(cx!==b.x||cy!==b.y)&&solidArenaTile(map,cx,cy);
 while(ix<dx||iy<dy){
  const turn=(1+2*ix)*dy-(1+2*iy)*dx;
  if(turn===0){
   if(blocked(x+sx,y)||blocked(x,y+sy))return false;
   x+=sx;y+=sy;ix++;iy++;
  }else if(turn<0){x+=sx;ix++;}else{y+=sy;iy++;}
  if(blocked(x,y))return false;
 }
 return true;
}
export const inArenaReach=(map,a,b,range)=>arenaGap(a,b)<=range&&clearArenaLine(map,a,b);
const fragile=a=>["healer","mage","ranged","support","summoner"].includes(a.role);
export function backlineThreat(enemy,allies){
 return allies.reduce((n,a)=>Math.max(n,fragile(a)?Math.max(0,4-arenaGap(enemy,a))*(a.role==="healer"?1.5:1):0),0);
}
export function arenaTargetValue(a,b,peers,enemies,legal,focus){
 const kill=b.hp/b.maxHP,cluster=enemies.filter(c=>c!==b&&arenaGap(b,c)<=2&&legal(c)).length;
 const pressure=backlineThreat(b,peers);
 const splash=["flameweaver","galescourge","linebreaker","hexchief"].includes(a.classId);
 return (1-kill)*3+Number(kill<.2)*4+Math.min(focus,3)*.65+
  (b.role==="tank"?-3:fragile(b)?1.8:0)+(b.role==="healer"?1.2:0)+
  (["melee","tank","summoner"].includes(a.role)||a.classId==="frostweaver"?pressure*.8:0)+(splash?cluster*2:0);
}
export const arenaHealPriority=(a,enemies,map)=>(
 (1-a.hp/a.maxHP)*4+Number(a.hp/a.maxHP<.35)*2+
 enemies.filter(e=>inArenaReach(map,e,a,["melee","tank"].includes(e.role)?1:3)).length*.85
);
export function arenaTauntTargets(tank,enemies,peers,map,round){
 const eligible=enemies.filter(e=>(e.tauntImmuneUntil??0)<=round&&inArenaReach(map,tank,e,3))
  .sort((a,b)=>backlineThreat(b,peers)-backlineThreat(a,peers)||arenaGap(tank,a)-arenaGap(tank,b));
 const close=eligible.filter(e=>Math.max(Math.abs(tank.x-e.x),Math.abs(tank.y-e.y))<=1);
 return close.length>=2?close:eligible.slice(0,1);
}
