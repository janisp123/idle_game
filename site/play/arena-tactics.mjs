// Shared geometry and team-first scoring for versioned Arena bouts.
export const ARENA_TACTICS_VERSION=1;
export const ARENA_LAYOUT_REVISION=1;
export const ARENA_LAYOUT_FENCE=13;
// New Arena fights adopt the layout only after the current fight is settled.
export const NEW_ARENA_LAYOUT=ARENA_LAYOUT_REVISION;
const rangedZones=new Set(["open_field","narrow_bridge","marshland"]);
const meleeZones=new Set(["ruined_streets","gatehouse_chamber","dense_forest"]);
const rangedRoles=new Set(["ranged","mage","summoner"]);
export const arenaZoneDamageFactor=(id,role)=>
 rangedZones.has(id)&&rangedRoles.has(role)||meleeZones.has(id)&&role==="melee"?1.15:1;


export const arenaGap=(a,b)=>Math.abs(a.x-b.x)+Math.abs(a.y-b.y);
export const arenaAttackRange=weapon=>weapon.arenaReach??(weapon.ranged?3:1);
const forestCover=new Set(["4,1","6,1","3,2","5,2","7,2","3,4","5,4","7,4","4,5","6,5"]);
export function arenaTile({id,width,height,layoutRevision},x,y){
 if(layoutRevision===1){
  if(id==="marshland")return "mud";
  if(id==="narrow_bridge")return x>=2&&x<12&&(y!==2&&y!==3)?"wall":"floor";
  if(id==="dense_forest")return forestCover.has(x+","+y)?"tree":"floor";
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

// Frozen separately from the geometry version: older Arena and raid replays
// must use exactly the same decisions and random inputs they began with.
export const GROUP_MEND_FRACTION=.20;
export const GROUP_MEND_COOLDOWN=6;
export const TEAM_INSTINCTS_VERSION=1;
export const TEAM_INSTINCTS_FENCE=2;
// Rollback bridge: set to undefined to stop creating new marked encounters.
// The decoder and resolver must always remain available for existing fights.
export const NEW_TEAM_INSTINCTS=TEAM_INSTINCTS_VERSION;
export const freezeTeamInstincts=version=>version===TEAM_INSTINCTS_VERSION?
 {arenaTactics:TEAM_INSTINCTS_FENCE,teamInstincts:TEAM_INSTINCTS_VERSION}:{};
const bearingDamage=a=>["melee","ranged","mage","summoner","support"].includes(a.role);
export function instinctThreat(foe,ward,map,weapon){
 if(foe.role==="healer")return 0;
 const gap=arenaGap(foe,ward),range=arenaAttackRange(weapon(foe));
 return Number(inArenaReach(map,foe,ward,range))*5+Math.max(0,range+2-gap)+
  Number(foe.targetId===ward.id)*2+Number(bearingDamage(foe))*2;
}
export function instinctTauntTargets(tank,enemies,peers,map,round,weapon){
 const wards=peers.filter(a=>a.role==="healer");
 const threatened=e=>wards.reduce((best,a)=>Math.max(best,instinctThreat(e,a,map,weapon)),0);
 const priority=e=>threatened(e)*3+Number(bearingDamage(e))*5+backlineThreat(e,peers);
 const legal=enemies.filter(e=>e.role!=="healer"&&(e.tauntImmuneUntil??0)<=round&&inArenaReach(map,tank,e,3))
  .sort((a,b)=>priority(b)-priority(a)||arenaGap(tank,a)-arenaGap(tank,b));
 const close=legal.filter(e=>Math.max(Math.abs(tank.x-e.x),Math.abs(tank.y-e.y))<=1);
 // Don't spend the taunt on a crowd if the biggest threat needs the ranged taunt.
 return close.length>=2&&close.includes(legal[0])?close:legal.slice(0,1);
}
export function shelterValue(tile,allies,enemies,map,weapon){
 const threats=enemies.filter(e=>e.role!=="healer");
 const pressure=threats.reduce((score,e)=>{
  const d=arenaGap(e,tile),range=arenaAttackRange(weapon(e)),clear=clearArenaLine(map,e,tile);
  return score+(clear&&d<=range?7:0)+Math.max(0,range+2-d);
 },0);
 const cover=Math.max(0,...allies.map(a=>threats.reduce((sum,e)=>{
  const between=arenaGap(e,a)<arenaGap(e,tile)&&arenaGap(e,a)+arenaGap(a,tile)<=arenaGap(e,tile)+1;
  return sum+(between&&arenaGap(a,tile)<=2?(a.role==="tank"?3:1.75):0);
 },0)));
 return cover-pressure;
}
export function guardValue(tile,ward,foe){
 const between=arenaGap(foe,tile)<arenaGap(foe,ward)&&arenaGap(foe,tile)+arenaGap(tile,ward)<=arenaGap(foe,ward)+1;
 return Number(between)*4-Math.abs(arenaGap(tile,ward)-1);
}
