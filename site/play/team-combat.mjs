import {prepareSupport} from "./support-auras.mjs";
import {prepareSpecialties} from "./specialty-skills.mjs";
// Team geometry and decisions; all damage and durability use physical-actions.
import { PHYSICAL_RULES,WEAPONS,TACTICS,seededRandom,fighter,wound,vitals,mobility,resolveStrike } from "./physical-actions.mjs?v=kits-001";
import {COUNTERS,GROUP_COMBAT_RULES_VERSION,SUPPORTED_GROUP_COMBAT_RULES,tacticalActor,intactTank,tankPriorityActor,tankFirstTargets,geometryActor,engagementGeometry,RANGED_GEOMETRY_RULES_VERSION,terrainTileBlocked,terrainApproachFactor,ELIMINATION_RULES_VERSION,ELIMINATION_MAX_ROUNDS} from "./group-counter-rules.mjs";
import {kitActor,pilotKit,mainClassSkill,supportedClassKit,hasSpecializations,SUPPORT_KIT_REVISION} from "./class-kits.mjs";
import {prepareKitActor,expireKitEffects,markKitMovement,kitApproach,kitTargetDisrupted,rooted,silenced,incapacitated,partySupportReadout} from "./class-effects.mjs";
import {openPartySupport,tryGroupMend,tryKitAction} from "./class-ability-policy.mjs";
import { coordinationChance } from "./teamwork.mjs?v=team-002";
import {TACTIC_BALANCE,tacticActivation,validTacticSnapshot} from "./manager-tactics.mjs?v=manager-tactics-001";
import {validGroupSnapshot,classWeapon,prepareClassActor,expireClassEffects,tryClassAction} from "./battle-group-actions.mjs?v=kits-001";
export const TEAM_COMBAT_BALANCE=Object.freeze({maxRoster:7,maxRounds:PHYSICAL_RULES.turnLimit,
  rearSpace:3,interceptRecovery:1,focusWeight:2,healthWeight:1.5});
import {chooseTeamFocus,TEAM_FOCUS_VERSION} from "./team-focus.mjs";
import {validCombatAttributes,statAttack,statInitiative} from "./stat-combat.mjs";
import {validClanCombat} from "./alpha-clan.mjs";
import {RAID_PURSUIT_VERSION,RAID_FOCUS_APPROACHES,validRaidVersion,RAID_MAX_ROUNDS,RAID_MONSTER_BALANCE,raidDefinition} from "./raid-rules.mjs";
import {ARENA_TACTICS_VERSION,TEAM_INSTINCTS_VERSION,arenaZoneDamageFactor,arenaAttackRange,arenaTile,solidArenaTile,inArenaReach,arenaTargetValue,arenaHealPriority,arenaTauntTargets,backlineThreat,instinctTauntTargets,instinctThreat,shelterValue,guardValue} from "./arena-tactics.mjs";
const alive=a=>a.hp>0;
const canStrike=(a,b,range,at=a)=>a.arenaMap?inArenaReach(a.arenaMap,at,b,range+1):distance(at,b)<=range;
const gap=(a,b)=>Math.abs(a.x-b.x)+Math.abs(a.y-b.y);
const distance=(a,b)=>Math.max(0,gap(a,b)-1);
const classProfile=Symbol(),focusPower=Symbol(),initiativeBase=Symbol();
const activeWeapon=a=>{if(a[classProfile])return a[classProfile];const w=(a.classId&&classWeapon(a))||(a.loadout==="bow"&&(!a.arrows||!a.weapon.hp)?WEAPONS.dagger:WEAPONS[a.loadout]);if(a.arenaMap){
  const reach=a.arenaMap.layoutRevision===1&&a.arenaMap.id==="dense_forest"&&w.ranged?2:undefined;
  return {...w,...(reach===undefined?{}:{arenaReach:reach}),range:(reach??arenaAttackRange(w))-1};
}return geometryActor(a)&&a.engagementRange>w.range&&w.ranged?{...w,range:a.engagementRange}:w;};
const bowActive=a=>geometryActor(a)?activeWeapon(a).move==="shot":activeWeapon(a)===WEAPONS.bow;
const other=(actors,a)=>actors.filter(b=>b.side!==a.side&&alive(b));
const allies=(actors,a)=>actors.filter(b=>b.side===a.side&&b!==a&&alive(b));
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
const startDistance=(terrain,rules)=>[RANGED_GEOMETRY_RULES_VERSION,7,8,9,10].includes(rules)?(engagementGeometry(terrain,rules)?.startDistance??clamp(terrain.startDistance??2,0,2)):clamp(terrain.startDistance??2,0,2);
export const teamArenaWidth=(terrain,rules=GROUP_COMBAT_RULES_VERSION)=>2*TEAM_COMBAT_BALANCE.rearSpace+startDistance(terrain,rules)+2;
const validRoster=r=>Array.isArray(r)&&r.length>0&&r.length<=TEAM_COMBAT_BALANCE.maxRoster&&r.every(a=>a&&(a.classId?validGroupSnapshot(a):Object.hasOwn(WEAPONS,a.loadout)&&a.loadout!=="dagger")&&validTacticSnapshot(a)&&["str","dex","end","skill"].every(k=>Number.isFinite(a[k])&&a[k]>=0&&a[k]<=1e6));
function makeActors(roster,side,terrain,rules){
  const start=startDistance(terrain,rules)+1;
  const tactical=[2,3,4,5,6,7,8,9,10].includes(rules)&&roster.every(x=>x.classId);
  const frontline=roster.map((s,i)=>({s,i})).filter(({s})=>!classWeapon(s)?.ranged).sort((a,b)=>Number(b.s.role==="tank")-Number(a.s.role==="tank"));
  const backline=roster.map((s,i)=>({s,i})).filter(({i})=>!frontline.some(x=>x.i===i));
  const lanes=Array.from({length:roster.length},(_,i)=>i).sort((a,b)=>Math.abs(a-(roster.length-1)/2)-Math.abs(b-(roster.length-1)/2)||a-b);
  return roster.map((snapshot,i)=>{
    // Front-line melee, rear-line ranged. Symmetric coordinates, no class lock.
    const rear=tactical?Number(frontline.length>0&&backline.some(x=>x.i===i)):
      Number(["bow","staff"].includes(snapshot.loadout)&&roster.some(x=>!["bow","staff"].includes(x.loadout)));
    const front=TEAM_COMBAT_BALANCE.rearSpace;
    let x=side==="player"?front-rear:front+start+rear;
    let y=tactical?lanes[(rear?backline:frontline.length?frontline:backline).findIndex(x=>x.i===i)]:i;
    if([8,9,10].includes(rules)&&terrain.id==="grand_hall"&&tactical){
      const rank=rear?backline:frontline.length?frontline:backline,index=rank.findIndex(x=>x.i===i),depth=Math.floor(index/3)+(rear?Math.ceil(frontline.length/3):0);
      x=side==="player"?front-depth:front+start+depth;y=lanes[index%3];
    }
    const geometry=[RANGED_GEOMETRY_RULES_VERSION,7,8,9,10].includes(rules)?engagementGeometry(terrain,rules):null;
    const engagementRange=geometry&&["ranged","mage","summoner"].includes(snapshot.role)&&classWeapon(snapshot)?.ranged?(classWeapon(snapshot).move==="shot"?geometry.bowRange:geometry.spellRange):undefined;
    return prepareKitActor(prepareClassActor({...fighter(snapshot,side),...(tactical?{groupCombatRules:rules}:{}),...(engagementRange?{engagementRange}:{}),id:side+":"+i,x,y,approach:0,
      retreats:terrain.retreatSpace??(terrain.retreat===false?0:3),intercepted:-1,targetId:null,bleedSource:null,actions:0,raidApproaches:undefined}));
  });
}
function adjacent(a,actors,height,width,side,terrain={}){
  if(rooted(a))return [];
  const d=side==="player"?1:-1;
  const steps=[];
  function add(x,y){
    if(x<0||x>=width||y<0||y>=height)return;
    for(const b of actors)if(b!==a&&alive(b)&&b.x===x&&b.y===y)return;
    if(a.arenaMap?solidArenaTile(a.arenaMap,x,y):terrainTileBlocked(terrain,x,y,height,a.groupCombatRules))return;
    if(!a.arenaMap&&tacticalActor(a)&&terrain.id==="narrow_bridge"&&x>TEAM_COMBAT_BALANCE.rearSpace&&x<TEAM_COMBAT_BALANCE.rearSpace+startDistance(terrain,a.groupCombatRules)+1&&Math.abs(y-(height-1)/2)>(COUNTERS.bridgeWidth-1)/2)return;
    steps.push({x,y});
  }
  // The order determines which move receives each seeded tie roll.
  add(a.x-d,a.y);add(a.x+d,a.y);add(a.x,a.y-1);add(a.x,a.y+1);
  return steps;
}
// Only completed Arena bouts opt in. Terrain and clear attack lines can
// be reused across a schedule. Occupancy changes after every actor, so
// keep all scratch private to a single bout and reset on every search.
const layouts=new Map(),routeBoard=Symbol();
function prepareArenaSearch(map){
  const {width,height}=map,cells=width*height,key=JSON.stringify([map.id,width,height,map.layoutRevision??0]);
  let layout=layouts.get(key);
  if(!layout){
    const tiles=Array.from({length:cells},(_,i)=>({x:i%width,y:Math.floor(i/width)}));
    const neighbors=tiles.map(({x,y},i)=>{
      const list=[];
      if(x>0)list.push(i-1);
      if(x+1<width)list.push(i+1);
      if(y>0)list.push(i-width);
      if(y+1<height)list.push(i+width);
      return list.filter(j=>!solidArenaTile(map,tiles[j].x,tiles[j].y));
    });
    const byRange=new Map();
    function attackTiles(limit){
      if(!byRange.has(limit))byRange.set(limit,tiles.map(target=>{
        const legal=[];
        for(let i=0;i<cells;i++)if(inArenaReach(map,tiles[i],target,limit))legal.push(i);
        return legal;
      }));
      return byRange.get(limit);
    }
    layout={neighbors,attackTiles};
    if(layouts.size>=32)layouts.clear();
    layouts.set(key,layout);
  }
  return {...layout,width,queue:new Int16Array(cells),distance:new Int16Array(cells),
    first:new Int16Array(cells),goals:new Uint8Array(cells)};
}
function resetArenaSearch(board,actors){
  const {distance,width}=board;
  distance.fill(0);
  for(const other of actors)if(other.hp>0)distance[other.y*width+other.x]=-1;
  return board;
}
function arenaTargetDistances(a,foes,actors,range){
  const {width,neighbors,attackTiles,queue,distance}=resetArenaSearch(a[routeBoard],actors);
  queue[0]=a.y*width+a.x;
  distance[queue[0]]=1;
  if(!rooted(a))for(let i=0,tail=1;i<tail;i++){
    const index=queue[i],steps=distance[index]+1;
    for(const next of neighbors[index])if(!distance[next]){
      distance[next]=steps;
      queue[tail++]=next;
    }
  }
  const attacks=attackTiles(range+1),paths=new Map();
  for(const foe of foes){
    let best=Infinity;
    for(const tile of attacks[foe.y*width+foe.x]){
      const cost=distance[tile];
      if(cost>0&&cost<best)best=cost;
    }
    if(best<Infinity)paths.set(foe,best-1);
  }
  return paths;
}
// A focus query only needs shortest distances, never a path or a tie roll.
// Avoid cloning the fighter and scanning the entire roster for every tile.
// Rebuild occupancy on each turn so movement, roots and deaths take effect.
function reachableTargets(a,foes,actors,range){
  if(a[routeBoard])return arenaTargetDistances(a,foes,actors,range);
  const paths=new Map(),map=a.arenaMap,{width,height}=map;
  const healer=foes.find(b=>b.role==="healer");
  const onlyHealer=healer&&!foes.some(b=>b!==healer&&b.role==="healer");
  if(onlyHealer&&canStrike(a,healer,range))return paths.set(healer,0);
  const cells=width*height,queue=new Int32Array(cells),distance=new Int32Array(cells);
  for(const b of actors)if(alive(b))distance[b.y*width+b.x]=-1;
  queue[0]=a.y*width+a.x;
  distance[queue[0]]=1; // 0 is unvisited, -1 is blocked, positive is steps + 1.
  let tail=1;
  const p={x:0,y:0};
  function visit(index,x,y,steps){
    if(distance[index]!==0||solidArenaTile(map,x,y))return;
    distance[index]=steps+1;
    queue[tail++]=index;
  }
  for(let i=0;i<tail;i++){
    const index=queue[i],steps=distance[index];
    p.x=index%width;p.y=Math.floor(index/width);
    for(const foe of foes)if(!paths.has(foe)&&canStrike(a,foe,range,p))paths.set(foe,steps-1);
    if(paths.size===foes.length||onlyHealer&&paths.has(healer)||i===0&&rooted(a))break;
    if(p.x>0)visit(index-1,p.x-1,p.y,steps);
    if(p.x+1<width)visit(index+1,p.x+1,p.y,steps);
    if(p.y>0)visit(index-width,p.x,p.y-1,steps);
    if(p.y+1<height)visit(index+width,p.x,p.y+1,steps);
  }
  return paths;
}
const damageThreat=a=>{
  if(a[focusPower]!==undefined)return a[focusPower];
  const w=activeWeapon(a);
  return ((w.power??0)+statAttack(a,w.type))*((a.encounterDamage??1)/(1+(w.recovery??0)));
};
function chooseTarget(a,actors,coordinated,roll,terrain){
  const range=activeWeapon(a).range;
  if(a.arenaMap){
    const foes=other(actors,a);
    const taunter=foes.find(b=>b.id===a.tauntBy);
    if(taunter)return taunter;
    if(a.teamFocus&&a.role!=="healer"&&!kitTargetDisrupted(a)){
      const paths=reachableTargets(a,foes,actors,range);
      const focus=chooseTeamFocus(a,foes,{route:b=>paths.get(b)??Infinity,threat:damageThreat,
        preferNearest:a.raidApproaches>=RAID_FOCUS_APPROACHES});
      if(focus)return focus;
    }
    const peers=allies(actors,a),legal=b=>canStrike(a,b,range);
    return foes.map(b=>({b,score:(legal(b)?7:0)-Math.max(0,gap(a,b)-range-1)*1.25+
      arenaTargetValue(a,b,peers,foes,legal,peers.filter(c=>c.targetId===b.id).length)+
      (a.teamInstincts?Math.max(0,...peers.filter(c=>c.role==="healer"&&inArenaReach(a.arenaMap,b,c,arenaAttackRange(activeWeapon(b))))
        .map(c=>instinctThreat(b,c,a.arenaMap,activeWeapon)))*.5:0),tie:roll()}))
      .sort((x,y)=>y.score-x.score||x.tie-y.tie)[0]?.b;
  }
  const enemies=tankFirstTargets(a,other(actors,a));
  const disrupted=kitTargetDisrupted(a);if(disrupted)coordinated=false;
  const peers=allies(actors,a),tactical=tacticalActor(a),anyReachable=enemies.some(e=>distance(a,e)<=range);
  return enemies.map(b=>{
    const d=distance(a,b),reachable=d<=range;
    const focus=peers.filter(c=>c.targetId===b.id).length;
    const eligible=reachable||!anyReachable;
    const score=-(Math.max(0,d-range)*3+d*.25)+(coordinated&&(!tactical||eligible)?
      (1-b.hp/b.maxHP)*TEAM_COMBAT_BALANCE.healthWeight+focus*TEAM_COMBAT_BALANCE.focusWeight:0);
    // Only take extra focus opportunities if already reachable or no foe is.
    // Actual reachability prevents coordinated fighters chasing unreachable focus while another foe is in range.
    const role=disrupted?null:a.activeTactic,bonus=eligible?(role==="aggressive"?
      (1-b.hp/b.maxHP)*TACTIC_BALANCE.aggressiveHealth+focus*TACTIC_BALANCE.aggressiveFocus:
      role==="balanced"&&!coordinated?(1-b.hp/b.maxHP)*TACTIC_BALANCE.balancedHealth+focus*TACTIC_BALANCE.balancedFocus:0):0;
    const counter=tactical&&eligible?COUNTERS.targetCounterPriority*(a.role==="ranged"?(intactTank(b)?-1:["mage","healer","summoner"].includes(b.role)?1:0):a.role==="mage"&&b.role==="tank"?1:a.role==="melee"&&["ranged","mage","healer"].includes(b.role)?1:0):0;
    return {b,score:score+bonus+counter+(reachable?1:0),tie:roll()};
  }).sort((a,b)=>b.score-a.score||a.tie-b.tie)[0]?.b;
}
const noKite=a=>a.arenaMap?.layoutRevision===1&&a.arenaMap.id==="gatehouse_chamber";
const revisedMarsh=a=>a.arenaMap?.layoutRevision===1&&a.arenaMap.id==="marshland";
function voluntaryStep(a,p,terrain){
  if(revisedMarsh(a)){
    if(a.mudSpent===a.actions)return false;
    if(a.mudAction!==a.actions){
      a.mudAction=a.actions;
      a.mudCredit=Math.min(200,(a.mudCredit??0)+Math.round(100*terrainApproachFactor(terrain,a)));
    }
    if(a.mudCredit<200)return false;
    a.mudCredit=0;a.mudSpent=a.actions;
  }
  Object.assign(a,p);markKitMovement(a);return true;
}

function move(a,target,actors,height,width,retreat,roll,terrain,heal=false){
  if(rooted(a)||retreat&&noKite(a))return false;
  const steps=adjacent(a,actors,height,width,a.side,terrain);
  if(retreat){
    const opponents=other(actors,a);
    const nearest=p=>Math.min(...opponents.map(e=>gap(p,e)));
    const before=nearest(a);
    const best=steps.map(p=>({p,score:nearest(p)-before,tie:roll()}))
      .filter(x=>x.score>0).sort((a,b)=>b.score-a.score||a.tie-b.tie)[0];
    return Boolean(best)&&voluntaryStep(a,best.p,terrain);
  }
  // Find the shortest walkable route to a legal attack tile, including
  // lateral detours around either team. Small bounded grid; no teleport.
  if(a[routeBoard]){
    const {neighbors,attackTiles,queue,distance,first,goals}=resetArenaSearch(a[routeBoard],actors);
    const attacks=attackTiles(heal?3:activeWeapon(a).range+1);
    goals.fill(0);
    for(const tile of attacks[target.y*width+target.x])goals[tile]=1;
    // Rolls remain in adjacent() order. For equal-length paths the sorted
    // initial step, never a later detour, breaks ties.
    let tail=0;
    for(const {p} of steps.map(p=>({p,tie:roll()})).sort((a,b)=>a.tie-b.tie)){
      const index=p.y*width+p.x;
      distance[index]=1;first[index]=index;queue[tail++]=index;
    }
    for(let i=0;i<tail;i++){
      const index=queue[i];
      if(goals[index]){
        return voluntaryStep(a,{x:first[index]%width,y:Math.floor(first[index]/width)},terrain);
      }
      for(const next of neighbors[index])if(!distance[next]){
        distance[next]=1;first[next]=first[index];queue[tail++]=next;
      }
    }
    return false;
  }
  const key=p=>p.y*width+p.x,seen=new Set([key(a)]);
  const queue=steps.map(p=>({p,first:p,tie:roll()})).sort((a,b)=>a.tie-b.tie);
  for(const {p} of queue)seen.add(key(p));
  const range=activeWeapon(a).range;
  for(let i=0;i<queue.length;i++){
    const {p,first}=queue[i];
    if(canStrike(a,target,heal?2:range,p))return voluntaryStep(a,first,terrain);
    for(const next of adjacent({...p,classId:a.classId,groupCombatRules:a.groupCombatRules,arenaMap:a.arenaMap},actors,height,width,a.side,terrain)){
      const k=key(next);if(seen.has(k))continue;seen.add(k);queue.push({p:next,first});
    }
  }
  return false;
}
function instinctStep(a,candidates,score,roll,terrain){
  const best=candidates.map(p=>({p,score:score(p),tie:roll()})).filter(x=>x.score>score(a))
    .sort((b,c)=>c.score-b.score||b.tie-c.tie)[0];
  if(!best)return false;
  if(!revisedMarsh(a)&&arenaTile(a.arenaMap,best.p.x,best.p.y)==="mud"){
    a.approach+=terrainApproachFactor(terrain,a);
    if(a.approach<2)return true;
  }
  if(!voluntaryStep(a,best.p,terrain))return false;
  a.approach=0;return true;
}
const liveHealerThreat=(a,actors,map)=>allies(actors,a).filter(x=>x.role==="healer")
  .flatMap(ward=>other(actors,a).filter(foe=>foe.role!=="healer"&&inArenaReach(map,foe,ward,arenaAttackRange(activeWeapon(foe))))
    .map(foe=>({ward,foe,pressure:instinctThreat(foe,ward,map,activeWeapon)})))
  .sort((b,c)=>c.pressure-b.pressure||gap(a,b.ward)-gap(a,c.ward))[0];
function intercept(a,target,actors,round,chance,roll,range=activeWeapon(a).range){
  if(tankPriorityActor(a)&&target.role==="tank")return target;
  if(tacticalActor(a)&&tacticalActor(target)&&activeWeapon(a).move==="shot"){
    if(intactTank(target))return target;
    const d=a.side==="player"?1:-1;
    const guard=allies(actors,target).filter(g=>intactTank(g)&&!g.stagger&&!g.guardOpen&&g.activeTactic!=="aggressive"&&gap(g,target)<=COUNTERS.interceptRange&&canStrike(a,g,range)&&(target.x-g.x)*d>=0&&(g.arrowInterceptRound!==round||(g.arrowInterceptCount??0)<COUNTERS.arrowInterceptions)).sort((x,y)=>gap(x,target)-gap(y,target)||y.hp/y.maxHP-x.hp/x.maxHP)[0];
    if(!guard||roll()>=(guard.activeTactic==="defensive"?Math.max(chance,tacticActivation(guard.tacticLevel)):chance))return target;
    guard.arrowInterceptCount=guard.arrowInterceptRound===round?(guard.arrowInterceptCount??0)+1:1;guard.arrowInterceptRound=round;
    // Shield covers the adjacent lane without swapping into the arrow path or teleporting.
    return guard;
  }
  // A nearby shield bearer can step into a reachable attack, never teleport.
  // At most once per round, costs recovery, and cannot protect when staggered,
  // guard-open, broken or in worse health than the ally.
  if(activeWeapon(a).ranged){
    if(a.teamInstincts&&target.role==="healer"){
      const guard=allies(actors,target).filter(g=>intactTank(g)&&!g.stagger&&!g.guardOpen&&gap(g,target)<=1&&
        guardValue(g,target,a)>0&&canStrike(a,g,range)&&g.intercepted!==round)[0];
      if(guard&&roll()<chance){guard.intercepted=round;return guard;}
    }
    return target;
  }
  const guard=allies(actors,target).filter(g=>g.shield.hp>0&&!g.stagger&&!g.guardOpen&&!rooted(g)&&!rooted(target)&&g.intercepted!==round&&
    gap(g,target)===1&&(tacticalActor(g)||g.hp/g.maxHP>=target.hp/target.maxHP)&&g.activeTactic!=="aggressive")
    .sort((a,b)=>b.hp/b.maxHP-a.hp/a.maxHP)[0];
  if(!guard||roll()>=(guard.activeTactic==="defensive"?Math.max(chance,tacticActivation(guard.tacticLevel)):chance))return target;
  // Swap adjacent allies: the protector occupies the originally reachable tile.
  const {x,y}=guard;guard.x=target.x;guard.y=target.y;target.x=x;target.y=y;
  guard.approach=0;target.approach=0;markKitMovement(guard);markKitMovement(target);
  guard.intercepted=round;guard.recovery=Math.max(guard.recovery,TEAM_COMBAT_BALANCE.interceptRecovery);return guard;
}
export function resolveTeamBattle(players,enemies,seed,terrain={},levels={player:1,enemy:1}){
  if(!validRoster(players)||!validRoster(enemies)||!Number.isSafeInteger(seed)||seed<0||seed>0xffffffff)
    throw new RangeError("Invalid team combat input");
  const chance={player:coordinationChance(levels.player),enemy:coordinationChance(levels.enemy)};
  const rules=levels.groupCombatRules??GROUP_COMBAT_RULES_VERSION;
  if(!SUPPORTED_GROUP_COMBAT_RULES.includes(rules))throw new RangeError("Unknown group combat rules");
  if([4,5,6,7,8,9,10].includes(rules)&&![...players,...enemies].every(a=>a.classId&&validCombatAttributes(a.attributes)&&a.str===a.attributes.STR&&a.dex===a.attributes.DEX&&a.end===a.attributes.CON&&a.skill===a.classLevel))throw new RangeError("Invalid individual combat attributes");
  if(levels.arenaLayoutRevision===1&&terrain.id==="walled_courtyard")terrain={...terrain,approachSteps:2,retreatSpace:2};
  const actors=[...makeActors(players,"player",terrain,rules),...makeActors(enemies,"enemy",terrain,rules)];
  // The encounter snapshot opts in; old freezes keep their original result.
  const teamInstincts=levels.teamInstincts===TEAM_INSTINCTS_VERSION;
  if(levels.partyWideBuffs===true||teamInstincts)for(const actor of actors){
    actor.partyWideBuffs=true;
    if(teamInstincts)actor.teamInstincts=TEAM_INSTINCTS_VERSION;
    if(teamInstincts&&levels.teamFocus===TEAM_FOCUS_VERSION)actor.teamFocus=TEAM_FOCUS_VERSION;
  }
  const raid=levels.raid,bonus=levels.playerBonus;
  // Only the frozen bout can select a rules revision. Never trust a per-fighter override.
  if(actors.some(a=>a.classKitRevision!==undefined))throw new RangeError("Invalid fighter class kit override");
  if(levels.classKitRevision!==undefined){
    if(!supportedClassKit(levels.classKitRevision)||rules!==10||raid||levels.clanEncounter||levels.towerFactor!==undefined||
      hasSpecializations(levels.classKitRevision)&&levels.arenaLayoutRevision!==1||
      !teamInstincts||levels.teamFocus!==TEAM_FOCUS_VERSION||levels.arenaTactics!==ARENA_TACTICS_VERSION||levels.classInstincts!==true)
      throw new RangeError("Invalid frozen Arena class kit");
    for(const actor of actors)actor.classKitRevision=levels.classKitRevision;
  }
  if(raid){
    if(![4,5].includes(rules)||!validRaidVersion(raid.version)||enemies.length!==7)throw new RangeError("Invalid raid rules");
    // Both sides use the same pursuit rule. Rebuild counters on replay from the frozen seed.
    if(raid.version===RAID_PURSUIT_VERSION)for(const a of actors)if(a.teamFocus&&a.role!=="healer")a.raidApproaches=0;
    const d=raidDefinition(raid.level);
    for(const [i,a] of actors.filter(x=>x.side==="enemy").entries()){
      if(!i){a.encounterHealMaxHP=a.maxHP;if(a.teamFocus)a.boss=true;} // Boss health inflation must not inflate percentage healing.
      a.maxHP=Math.max(1,Math.round(a.maxHP*(i?RAID_MONSTER_BALANCE.crewHP:d.bossHP)));a.hp=a.maxHP;
      a.encounterDamage=i?RAID_MONSTER_BALANCE.crewDamage:RAID_MONSTER_BALANCE.bossDamage;
      if(!i){a.encounterResistance=d.resistance;a.encounterResistFraction=d.resistFraction;}
    }
  }
  if(bonus){
    if(![4,5,6,7,8,9,10].includes(rules)||![bonus.damage,bonus.defence].every(v=>Number.isFinite(v)&&v>=0&&v<=.10))throw new RangeError("Invalid raid combat bonus");
    for(const a of actors.filter(x=>x.side==="player")){a.raidBonusDamage=bonus.damage;a.raidBonusDefence=bonus.defence;}
  }
  for(const [side,b] of [["player",levels.playerClanBonus],["enemy",levels.enemyClanBonus]])if(b){
    if(!(rules===10||raid&&[4,5].includes(rules))||!validClanCombat(b))throw new RangeError("Invalid clan combat bonus");
    for(const a of actors.filter(x=>x.side===side)){a.clanBonus=b;a.maxHP=Math.round(a.maxHP*(1+b.hp/100));a.hp=a.maxHP;}
  }
  const encounter=levels.clanEncounter;
  if(encounter){
    if(rules!==10||raid||enemies.length!==7||!Number.isInteger(encounter.level)||encounter.level<1||encounter.level>50||encounter.hp!==null&&(!Array.isArray(encounter.hp)||encounter.hp.length!==7||!encounter.hp.every(n=>Number.isSafeInteger(n)&&n>=0)))throw new RangeError("Invalid clan raid encounter");
    for(const [i,a] of actors.filter(x=>x.side==="enemy").entries()){
      a.encounterHealMaxHP=a.maxHP;a.maxHP=Math.max(1,Math.round(a.maxHP*(i?1+encounter.level/25:2+encounter.level*.6)));
      a.hp=encounter.hp===null?a.maxHP:Math.min(a.maxHP,encounter.hp[i]);
      a.encounterDamage=.65+encounter.level*.01;
    }
  }
  if(levels.towerFactor!==undefined){
    const factor=levels.towerFactor;if(rules!==10||raid||encounter||!Number.isFinite(factor)||factor<=0||factor>1e15)throw new RangeError("Invalid tower difficulty");
    for(const a of actors.filter(x=>x.side==="enemy")){a.encounterHealMaxHP=a.maxHP;a.maxHP=Math.max(1,Math.round(a.maxHP*factor));a.hp=a.maxHP;a.encounterDamage=factor;}
  }
  // Only an already resolved Clan Wars leg can supply the next entrant's
  // current HP. Apply it before opening auras, never to the saved fighters.
  if(levels.rankedCarryHP!==undefined){
    const carry=levels.rankedCarryHP;
    if(rules!==ELIMINATION_RULES_VERSION||levels.settlementOnly!==true||
      !hasSpecializations(levels.classKitRevision)||raid||bonus||encounter||
      levels.towerFactor!==undefined||levels.playerClanBonus||levels.enemyClanBonus||
      !carry||!["player","enemy"].includes(carry.side))throw new RangeError("Invalid clan relay");
    const team=actors.filter(a=>a.side===carry.side),hp=carry.hp;
    if(!Array.isArray(hp)||hp.length!==team.length||!team.every((a,i)=>Number.isSafeInteger(hp[i])&&hp[i]>=0&&hp[i]<=a.maxHP)||!hp.some(Boolean))
      throw new RangeError("Invalid clan relay health");
    team.forEach((a,i)=>{a.hp=hp[i];});
  }
  const elimination=rules===ELIMINATION_RULES_VERSION;
  const maxRounds=raid||encounter?RAID_MAX_ROUNDS:elimination?ELIMINATION_MAX_ROUNDS:TEAM_COMBAT_BALANCE.maxRounds;
  // Scratch qualifier only; no saved-game path writes or reads a layout marker yet.
  const layoutRevision=levels.arenaLayoutRevision;
  if(layoutRevision!==undefined&&(layoutRevision!==1||rules!==10||raid||encounter||
      levels.towerFactor!==undefined||levels.arenaTactics!==ARENA_TACTICS_VERSION||!teamInstincts))
    throw new RangeError("Invalid trial Arena layout");
  const layout=layoutRevision===1?({
    open_field:{width:15,height:7,rows:[3,2,4,1,5,0,6],near:1},
    marshland:{width:13,height:7,rows:[3,2,4,1,5,0,6],near:1},
    walled_courtyard:{width:11,height:7,rows:[3,2,4,1,5,0,6],near:1},
    narrow_bridge:{width:14,height:6,rows:[2,3,1,4,0,5],near:1},
    gatehouse_chamber:{width:6,height:4,rows:[1,2,0,3],near:2},
    dense_forest:{width:11,height:7,rows:[3,2,4,1,5,0,6],near:1},
  }[terrain.id]):null;
  let height=Math.max(players.length,enemies.length),
    width=teamArenaWidth(terrain,rules),roll=seededRandom(seed),speedRoll=seededRandom((seed^0x85ebca6b)>>>0),
    initiative=seededRandom((seed^0x9e3779b9)>>>0),decision=seededRandom((seed^0x517cc1b7)>>>0);
  if(layout){height=layout.height;width=layout.width;}
  const tactical=seededRandom((seed^0x4f7b3241)>>>0);
  const arenaTactics=levels.arenaTactics===ARENA_TACTICS_VERSION;
  const arenaMap=arenaTactics||teamInstincts?{id:terrain.id,width,height,...(layoutRevision===undefined?{}:{layoutRevision})}:null;
  const search=levels.settlementOnly===true&&arenaMap&&!raid&&!encounter&&levels.towerFactor===undefined?
    prepareArenaSearch(arenaMap):null;
  if(arenaMap)for(const side of ["player","enemy"]){
    const team=actors.filter(a=>a.side===side);
    const shift=!arenaTactics?0:side==="player"?-Math.min(...team.map(a=>a.x)):width-1-Math.max(...team.map(a=>a.x));
    if(layout){
      const ordered=[...team].sort((a,b)=>(side==="player"?b.x-a.x:a.x-b.x)||a.y-b.y);
      for(const [index,a] of ordered.entries()){
        const col=layout.near-Math.floor(index/layout.rows.length);
        a.x=side==="player"?col:width-1-col;
        a.y=layout.rows[index%layout.rows.length];
      }
    }
    for(const a of team){
      if(!layout)a.x+=shift;
      a.arenaMap=arenaMap;
      if(layoutRevision===1)a.arenaZoneDamage=arenaZoneDamageFactor(terrain.id,a.role);
      // Class weapon definitions and base stats stay fixed throughout a
      // bout. Keep wear, buffs, control effects and mobility dynamic.
      if(search&&a.classId){
        a[routeBoard]=search;
        a[classProfile]=activeWeapon(a);
        a[focusPower]=damageThreat(a);
        a[initiativeBase]=statInitiative(a,a[classProfile].type);
      }
    }
  }
  // Settling completed bouts needs the first zero-HP event for practice
  // credit, but no replay frames. Observe the same events, including effects
  // that hit several fighters, without materialising all vitals snapshots.
  const deathRounds=levels.settlementOnly===true?Array(players.length).fill(null):null;
  // A disposable ranked worker can stream numeric board changes without
  // retaining every actor's complete vitals for up to 1024 rounds.
  const observe=deathRounds&&typeof levels.onArenaState==="function"?levels.onArenaState:null;
  const events=[];let round=0;
  const record=(a,b,type,extra={})=>{
    if(deathRounds){
      if(observe){
        const source=a?actors.indexOf(a):-1;
        for(let i=0;i<actors.length;i++){
          const u=actors[i];
          observe(round,source,i,u.x,u.y,u.hp,u.maxHP,width,height);
        }
      }
      for(let i=0;i<players.length;i++)if(deathRounds[i]===null&&actors[i].hp===0)deathRounds[i]=round;
      return;
    }
    events.push({type,round,actor:a?.id??null,target:b?.id??null,damage:0,...extra,
      vitals:Object.fromEntries(actors.map(c=>[c.id,{...vitals(c),x:c.x,y:c.y,...([7,8,9,10].includes(c.groupCombatRules)?{control:{...c.controlEffects}}:{})}]))});
  };
  const has=side=>actors.some(a=>a.side===side&&alive(a));
  if(hasSpecializations(levels.classKitRevision))prepareSpecialties(actors);
  if(levels.classKitRevision===SUPPORT_KIT_REVISION)prepareSupport(actors);
  record(null,null,"engage");
  if(teamInstincts)for(const a of actors.filter(alive))openPartySupport(a,actors,record);
  const buffTimeline=levels.includePartyBuffTimeline&&(levels.partyWideBuffs===true||teamInstincts)?[partySupportReadout(actors)]:null;
  const enemyBuffTimeline=buffTimeline?[partySupportReadout(actors,"enemy")]:null;
  for(round=1;round<=maxRounds&&has("player")&&has("enemy");round++){
    for(const a of actors){expireClassEffects(a,round);expireKitEffects(a,round);if(kitActor(a))a.kitRound=round;}
    // Random jitter on existing DEX/mobility initiative, no slot-order priority.
    const order=actors.filter(alive).map(a=>({a,score:(a[initiativeBase]??statInitiative(a,activeWeapon(a).type))+mobility(a)/10+initiative()*10}))
      .sort((a,b)=>b.score-a.score);
    for(const {a} of order){
      if(!alive(a)||!has("player")||!has("enemy"))continue;
      a.actions++;
      if(arenaMap){
        if(a.tauntBy&&(a.actions>a.tauntThrough||!actors.some(b=>alive(b)&&b.id===a.tauntBy))){
          const source=actors.find(b=>b.id===a.tauntBy);a.tauntBy=null;record(source,a,"taunt_expired");
        }
      }
      if(kitActor(a))a.kitStationary++;
      if(a.guardOpen>0)a.guardOpen--;
      if(a.bleed>0){
        a.bleed--;
        const source=actors.find(b=>b.id===a.bleedSource)??other(actors,a)[0];
        const damage=wound(source,a,2);record(source,a,"bleed",{damage});
        if(!alive(a))continue;
      }
      a.activeTactic=null;
      const disabled=incapacitated(a);if(disabled){record(a,null,"disabled",{effect:disabled});continue;}
      if(a.stagger>0){a.stagger--;record(a,null,"stagger");continue;}
      if(levels.classInstincts!==true&&a.tactic!==undefined&&tactical()<tacticActivation(a.tacticLevel))a.activeTactic=a.tactic;
      const coordinated=decision()<chance[a.side],target=chooseTarget(a,actors,coordinated,decision,terrain);
      if(!target)continue;
      a.targetId=target.id;
      const active=activeWeapon(a),bow=bowActive(a);
      if(a.raidApproaches&&a.recovery===0&&canStrike(a,target,active.range))a.raidApproaches=0;
      const ctx={terrain,roll,speedRoll,record,explainStrikes:levels.explainStrikes===true,intercept:(x,y,range)=>intercept(x,y,actors,round,chance[y.side],decision,range),move:(x,y,retreat)=>move(x,y,actors,height,width,retreat,decision,terrain)};
      if(arenaMap&&!a.tauntBy&&a.role==="tank"&&a.recovery===0&&round>=(a.tauntReady??1)){
        const peers=allies(actors,a),foes=other(actors,a);
        const targets=teamInstincts?instinctTauntTargets(a,foes,peers,arenaMap,round,activeWeapon):arenaTauntTargets(a,foes,peers,arenaMap,round);
        if(targets.length>=2||targets.length&&(teamInstincts||backlineThreat(targets[0],peers)>0||!canStrike(a,targets[0],active.range))){
          a.tauntReady=round+4;
          for(const b of targets){b.tauntBy=a.id;b.tauntThrough=b.actions+2;b.tauntImmuneUntil=round+4;record(a,b,"taunt",{tactic:targets.length>1?"area taunt: 2 turns":"single taunt: 2 turns"});}
          continue;
        }
      }
      // Open-field archers may spend a READY action on spacing; never free movement during recovery.
      if(!arenaMap&&geometryActor(a)&&terrain.id==="open_field"&&a.role==="ranged"&&a.activeTactic!=="aggressive"&&a.recovery===0&&a.retreats>0){
        const threat=other(actors,a).find(e=>!activeWeapon(e).ranged&&distance(a,e)===0&&mobility(a)>=mobility(e)+TACTICS.retreatLead);
        if(threat&&move(a,threat,actors,height,width,true,tactical,terrain)){a.retreats--;a.approach=0;record(a,threat,"retreat",{tactic:"maintain_range"});continue;}
      }
      const canCast=!(silenced(a)&&active.type==="magic");
      if(teamInstincts&&canCast&&tryGroupMend(a,actors,arenaMap,round,record))continue;
      if(teamInstincts&&!a.tauntBy&&a.role==="tank"){
        const threat=liveHealerThreat(a,actors,arenaMap);
        if(threat&&instinctStep(a,adjacent(a,actors,height,width,a.side,terrain),p=>guardValue(p,threat.ward,threat.foe),tactical,terrain)){
          a.recovery=Math.max(0,a.recovery-1);record(a,threat.ward,"approach",{tactic:"protect_healer"});continue;
        }
      }
      if(canCast&&((pilotKit(a)||mainClassSkill(a))?tryKitAction(a,target,actors,round,active,ctx):a.classId&&tryClassAction(a,target,actors,round,ctx)))continue;
      if(teamInstincts&&a.role==="healer"){
        const foes=other(actors,a),peers=allies(actors,a),steps=adjacent(a,actors,height,width,a.side,terrain);
        const shelter=p=>shelterValue(p,peers,foes,arenaMap,activeWeapon);
        if(instinctStep(a,steps,shelter,tactical,terrain))record(a,null,"retreat",{tactic:"seek_cover"});
        else if(a.recovery===0&&canCast&&!a.tauntBy){
          const ward=peers.filter(b=>b.hp/b.maxHP<.75&&round>=(b.nextHealRound??0)&&!inArenaReach(arenaMap,a,b,3))
            .sort((b,c)=>arenaHealPriority(c,foes,arenaMap)-arenaHealPriority(b,foes,arenaMap))[0];
          if(ward&&foes.every(e=>e.role==="healer"||!inArenaReach(arenaMap,e,a,arenaAttackRange(activeWeapon(e))))&&move(a,ward,actors,height,width,false,decision,terrain,true))
            record(a,ward,"approach",{tactic:"find a clear healing line"});
        }
        a.recovery=Math.max(0,a.recovery-1);continue;
      }
      if(teamInstincts&&a.recovery>0&&!a.tauntBy&&active.ranged&&["mage","ranged","support","summoner"].includes(a.role)){
        const peers=allies(actors,a),steps=adjacent(a,actors,height,width,a.side,terrain);
        const danger=liveHealerThreat(a,actors,arenaMap);
        if(danger&&gap(a,danger.ward)<=3&&!peers.some(x=>x.role==="tank"&&gap(x,danger.ward)<=2&&guardValue(x,danger.ward,danger.foe)>0)&&
          instinctStep(a,steps.filter(p=>guardValue(p,danger.ward,danger.foe)>0),p=>guardValue(p,danger.ward,danger.foe),tactical,terrain)){
          a.recovery--;record(a,danger.ward,"approach",{tactic:"protect_healer"});continue;
        }
        const threats=other(actors,a).filter(e=>!activeWeapon(e).ranged);
        const distance=p=>Math.min(...threats.map(e=>gap(p,e)));
        if(!noKite(a)&&distance(a)<3&&instinctStep(a,steps.filter(p=>canStrike(a,target,active.range,p)),distance,tactical,terrain)){
          a.recovery--;record(a,target,"retreat",{tactic:"maintain_range"});continue;
        }
      }
      if(arenaMap&&!a.tauntBy&&a.recovery===0&&a.role==="healer"){
        const foes=other(actors,a),ward=allies(actors,a).filter(b=>b.hp/b.maxHP<.75&&round>=(b.nextHealRound??0)&&!inArenaReach(arenaMap,a,b,3))
          .sort((b,c)=>arenaHealPriority(c,foes,arenaMap)-arenaHealPriority(b,foes,arenaMap))[0];
        if(ward){const previous={x:a.x,y:a.y};if(move(a,ward,actors,height,width,false,decision,terrain,true)){
          if(!revisedMarsh(a)&&arenaTile(arenaMap,a.x,a.y)==="mud"){a.approach+=terrainApproachFactor(terrain,a);if(a.approach<2)Object.assign(a,previous);else a.approach=0;}else a.approach=0;
          record(a,ward,"approach",{tactic:"find a clear healing line"});continue;
        }}
      }
      // Defensive fighters may escort threatened allies only when they
      // cannot take a ready attack. Real tile movement and turn cost.
      if(!a.tauntBy&&(a.activeTactic==="defensive"||arenaMap&&a.role==="tank")&&a.shield.hp>0&&!a.guardOpen){
        const ward=allies(actors,a).filter(b=>b.shield.hp===0).sort((b,c)=>b.hp/b.maxHP-c.hp/c.maxHP)[0];
        const threats=ward?other(actors,a).filter(e=>!activeWeapon(e).ranged&&distance(e,ward)<=activeWeapon(e).range+1):[];
        if(ward&&gap(a,ward)>1&&threats.length&&(a.recovery>0||!other(actors,a).some(e=>canStrike(a,e,active.range)))){
          const candidates=adjacent(a,actors,height,width,a.side,terrain).filter(p=>gap(p,ward)<gap(a,ward))
            .map(p=>({p,d:gap(p,ward),threat:Math.min(...threats.map(e=>gap(p,e))),tie:tactical()})).sort((b,c)=>b.d-c.d||b.threat-c.threat||b.tie-c.tie);
          if(candidates.length&&voluntaryStep(a,candidates[0].p,terrain)){a.approach=0;a.recovery=Math.max(0,a.recovery-1);record(a,ward,"approach",{tactic:"escort"});continue;}
        }
      }
      // Defensive reach weapons preserve space at the cost of a ready turn.
      if(!arenaMap&&a.activeTactic==="defensive"&&a.recovery===0&&active.range>0&&a.retreats>0&&distance(a,target)<active.range&&
        mobility(a)>=mobility(target)+TACTICS.retreatLead&&move(a,target,actors,height,width,true,tactical,terrain)){
        a.retreats--;a.approach=0;record(a,target,"retreat",{tactic:"maintain_range"});continue;
      }
      if(a.recovery>0){
        a.recovery--;
        if(bow&&!tacticalActor(a)&&a.activeTactic!=="aggressive"&&a.retreats>0&&distance(a,target)<2&&mobility(a)>=mobility(target)+TACTICS.retreatLead&&move(a,target,actors,height,width,true,decision,terrain)){
          a.retreats--;a.approach=0;record(a,target,"retreat");
        }
        continue;
      }
      if(!canStrike(a,target,active.range)){
        if(a.raidApproaches!==undefined&&!a.tauntBy)a.raidApproaches++;
        const pursuit=tacticalActor(a)&&a.role==="melee"?(a.trainingKit?.armour?.torso==="leather"?COUNTERS.lightMeleeApproach:COUNTERS.heavyMeleeApproach):1;
        a.approach+=(mobility(a)>=TACTICS.quickMobility?1:TACTICS.slowApproach)*pursuit*kitApproach(a)*(revisedMarsh(a)||arenaMap&&arenaTile(arenaMap,a.x,a.y)!=="mud"?1:terrainApproachFactor(terrain,a))*(a.activeTactic==="aggressive"?TACTIC_BALANCE.aggressiveApproach:1);
        if(revisedMarsh(a)){
          if(a.approach>=1&&move(a,target,actors,height,width,false,decision,terrain))a.approach=0;
        }else if(a.approach>=(terrain.approachSteps??1)){
          a.approach=0;move(a,target,actors,height,width,false,decision,terrain);
        }
        record(a,target,"approach",arenaMap?{tactic:a.tauntBy?"drawn by taunt":gap(a,target)<=active.range+1?"find a clear line":"close to attack range"}:{});continue;
      }
      if(silenced(a)&&active.type==="magic"){record(a,null,"silenced");continue;}
      const actual=intercept(a,target,actors,round,chance[target.side],decision);
      if(actual!==target)record(actual,a,"intercept",{protected:target.id});
      resolveStrike(a,actual,{active,bow,distance:Math.min(2,distance(a,actual)),terrain,roll,speedRoll,record,explainStrikes:ctx.explainStrikes,
        interruptApproach:b=>{b.approach=0;},onBleed:(source,b)=>{b.bleedSource=source.id;}});
    }
    if(buffTimeline){buffTimeline.push(partySupportReadout(actors));enemyBuffTimeline.push(partySupportReadout(actors,"enemy"));}
  }
  const totals=side=>actors.filter(a=>a.side===side).reduce((r,a)=>({hp:r.hp+a.hp,maxHP:r.maxHP+a.maxHP,inflicted:r.inflicted+a.inflicted}),{hp:0,maxHP:0,inflicted:0});
  const p=totals("player"),e=totals("enemy"),timeout=p.hp>0&&e.hp>0;
  const outcome=!e.hp&&p.hp?"victory":!p.hp&&e.hp?"defeat":
    timeout&&raid?"defeat":timeout&&elimination?"double_death":timeout&&p.hp/p.maxHP>e.hp/e.maxHP&&p.inflicted>0?"victory":
    timeout&&e.hp/e.maxHP>p.hp/p.maxHP&&e.inflicted>0?"defeat":"double_death";
  if(deathRounds){
    record(null,null,outcome);
    return {outcome,rounds:Math.min(round-1,maxRounds),deathRounds,...(layoutRevision===1?{reason:timeout?(elimination?"simulation_limit":"timeout"):"knockout"}:{})};
  }
  const survivors=Object.fromEntries(actors.map(a=>[a.id,a.hp]));
  const reason=timeout?(elimination?"simulation_limit":"timeout"):"knockout";
  record(null,null,outcome,{reason});
  return {outcome,reason,...(arenaMap?{arenaMap}:{}),rounds:Math.min(round-1,maxRounds),
    events,survivors,...(buffTimeline?{buffTimeline,enemyBuffTimeline}:{}),participation:Object.fromEntries(actors.map(a=>[a.id,a.actions]))};
}
