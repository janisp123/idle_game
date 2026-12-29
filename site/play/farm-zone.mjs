// Normal PvE: a persistent, fixed zone and its independently respawning monsters.
// No change to the Arena/Tower/raid resolver or their frozen inputs.
import {GROUP_ARENAS} from "./arenas.mjs";
import {GROUP_IDS} from "./battle-group.mjs";
import {fighter,WEAPONS,seededRandom,resolveStrike,wound} from "./physical-actions.mjs";
import {validGroupSnapshot,classWeapon,prepareClassActor,expireClassEffects,tryClassAction} from "./battle-group-actions.mjs";
import {SUPPORT_KIT_REVISION,kitActor,pilotKit,mainClassSkill} from "./class-kits.mjs";
import {prepareKitActor,expireKitEffects,markKitMovement,rooted,silenced,incapacitated,farmMonsterActor} from "./class-effects.mjs";
import {prepareSpecialties,specialtyHitCursor,restoreSpecialtyHitCursor} from "./specialty-skills.mjs";
import {prepareSupport} from "./support-auras.mjs";
import {openPartySupport,tryGroupMend,tryKitAction} from "./class-ability-policy.mjs";
import {statInitiative,validCombatAttributes} from "./stat-combat.mjs";
import {arenaGap,arenaAttackRange,arenaZoneDamageFactor,solidArenaTile,inArenaReach,TEAM_INSTINCTS_VERSION} from "./arena-tactics.mjs";

export const FARM_VERSION=2,FARM_TICK_MS=750,FARM_RESPAWN_STEPS=4,FARM_WIPE_STEPS=8,FARM_OFFLINE_SAMPLE_STEPS=256;
export const FARM_DIFFICULTIES=Object.freeze([{id:"easy",name:"Easy",factor:.75,spawnFactor:.5},{id:"normal",name:"Normal",factor:1,spawnFactor:1},{id:"hard",name:"Hard",factor:1.25,spawnFactor:1.5}].map(Object.freeze));
// Independent PvE profiles: level, names and map; never cloned player teams.
const profiles=[
 [1,"Field Wolf","Wild Boar",15,7],[15,"Bridge Troll","River Lurker",14,6],
 [10,"Restless Skeleton","Bone Hound",11,7],[20,"Stone Gargoyle","Crypt Guardian",11,7],
 [25,"Gatekeeper Golem","Armoured Revenant",6,4],[5,"Forest Spider","Dire Wolf",11,7],
 [40,"Dread Wraith","Ancient Construct",11,7],[30,"Marsh Serpent","Bog Horror",13,7]
];
export const FARM_ZONES=Object.freeze(GROUP_ARENAS.map((terrain,i)=>{const [level,...rest]=profiles[i],names=rest.slice(0,2),[width,height]=rest.slice(2);return Object.freeze({id:terrain.id,name:terrain.name,level,names:Object.freeze(names),terrain,map:Object.freeze({id:terrain.id,width,height,layoutRevision:1}),hp:18+level*3,damage:.36+level*.045,coins:Math.max(1,Math.floor(level/3)+1),xp:3+Math.floor(level/5)});}));
export const DEFAULT_FARM_ZONE="open_field";
export function farmZoneProfile(id,partySize=1,difficulty="normal",version=FARM_VERSION,savedSlots){
 const z=FARM_ZONES.find(z=>z.id===id),d=FARM_DIFFICULTIES.find(d=>d.id===difficulty);if(!z||!d)return null;
 // Early zones start at two slots, level-20+ zones at three. Difficulty
 // adjusts density independently of per-kill strength/rewards, capped at three.
 const monstersPerCharacter=savedSlots??Math.max(1,Math.min(3,Math.round((z.level>=20?3:2)*d.spawnFactor))),monsterSlots=version===1?2:partySize*monstersPerCharacter;
 // Only farm geometry grows to fit; legacy frozen geometry is unchanged.
 const height=version===1?z.map.height:Math.max(z.map.height,Math.ceil((partySize+monsterSlots)/z.map.width));
 return {...z,monstersPerCharacter,monsterSlots,map:height===z.map.height?z.map:{...z.map,height},hp:Math.round(z.hp*d.factor),damage:z.damage*d.factor,coins:Math.max(1,Math.round(z.coins*d.factor)),xp:Math.max(1,Math.round(z.xp*d.factor))};
}
const zoneFor=s=>farmZoneProfile(s.zoneId,Object.keys(s.players).length,s.difficulty??"normal",s.version,s.monstersPerCharacter??2);
const playerId=i=>"member"+(i+1);
const monsterCount=s=>zoneFor(s).monsterSlots;
const practiceIds=players=>[...new Set([...GROUP_IDS,...Object.keys(players)])];
const count=n=>Number.isSafeInteger(n)&&n>=0;
const alive=a=>a.hp>0;
const cloneJson=x=>JSON.parse(JSON.stringify(x));
const safeAdd=(a,b)=>{if(!count(a+b))throw new RangeError("Farm reward overflow");return a+b;};
const validPlayers=p=>p&&Object.keys(p).length>=1&&Object.keys(p).length<=9&&Object.keys(p).every((id,i)=>id===playerId(i)&&validGroupSnapshot(p[id],true)&&validCombatAttributes(p[id].attributes));
function encode(a){const {partySupport,...rest}=a;return cloneJson({...rest,...(partySupport?{partySupport:[...partySupport]}:{})});}
function decode(a){const {partySupport,...rest}=a;return {...cloneJson(rest),...(partySupport?{partySupport:new Map(partySupport)}:{})};}
function validActor(a,z){return a&&count(a.x)&&count(a.y)&&a.x<z.map.width&&a.y<z.map.height&&!solidArenaTile(z.map,a.x,a.y)&&count(a.hp)&&count(a.maxHP)&&a.maxHP>0&&a.hp<=a.maxHP&&count(a.recovery)&&count(a.specialtyHits??0)&&((a.partySupport===undefined)||Array.isArray(a.partySupport)&&a.partySupport.every(e=>Array.isArray(e)&&e.length===2&&typeof e[0]==="string"&&e[1]&&Number.isFinite(e[1].amount)));}
export function validFarmSession(s){
 if(!s||![1,FARM_VERSION].includes(s.version)||!validPlayers(s.players)||s.version===1&&(Object.keys(s.players).length>7||s.difficulty!==undefined)||s.version===FARM_VERSION&&!FARM_DIFFICULTIES.some(d=>d.id===s.difficulty))return false;
 if(s.monstersPerCharacter!==undefined&&(s.version===1||!Number.isInteger(s.monstersPerCharacter)||s.monstersPerCharacter<1||s.monstersPerCharacter>3))return false;
 const z=zoneFor(s);if(!z||!count(s.seed)||s.seed>0xffffffff||!count(s.round)||!count(s.xpRemainder??0)||(s.xpRemainder??0)>=10||!count(s.remainderMs)||s.remainderMs>=FARM_TICK_MS||!count(s.kills)||!count(s.wipes)||!count(s.recovering)||s.recovering>FARM_WIPE_STEPS||!Array.isArray(s.actors)||s.actors.length!==Object.keys(s.players).length+monsterCount(s))return false;
 const n=Object.keys(s.players).length,party=s.actors.slice(0,n),enemies=s.actors.slice(n);
 return party.every((a,i)=>a.id==="player:"+i&&a.side==="player"&&a.classId===s.players[playerId(i)].classId&&validActor(a,z))&&enemies.every((a,i)=>a.id==="enemy:"+i&&a.side==="enemy"&&a.monsterIndex===i&&a.classId===undefined&&a.name===z.names[i%z.names.length]&&count(a.respawnIn)&&a.respawnIn<=FARM_RESPAWN_STEPS&&validActor(a,z))&&new Set(s.actors.filter(alive).map(a=>a.x+":"+a.y)).size===s.actors.filter(alive).length&&Array.isArray(s.lastEvents)&&s.lastEvents.length<=24;
}
function campTile(z,side,actors){
 const {width,height}=z.map,middle=(height-1)/2,tiles=[];
 for(let x=0;x<width;x++)for(let y=0;y<height;y++)if(!solidArenaTile(z.map,x,y)&&!actors.some(a=>alive(a)&&a.x===x&&a.y===y))tiles.push({x,y});
 tiles.sort((a,b)=>(side==="player"?a.x-b.x:b.x-a.x)||Math.abs(a.y-middle)-Math.abs(b.y-middle)||a.y-b.y);
 if(!tiles.length)throw new RangeError("Farm spawn unavailable");return tiles[0];
}
function partyActor(snapshot,i,z,occupied){
 const a=prepareKitActor(prepareClassActor({...fighter(snapshot,"player"),id:"player:"+i,...campTile(z,"player",occupied),groupCombatRules:10,classKitRevision:SUPPORT_KIT_REVISION,partyWideBuffs:true,teamInstincts:TEAM_INSTINCTS_VERSION,arenaMap:z.map,arenaZoneDamage:arenaZoneDamageFactor(z.id,snapshot.role),approach:0,retreats:z.terrain.retreatSpace??0,actions:0,intercepted:-1,targetId:null,bleedSource:null,specialtyHits:0}));
 return a;
}
function monsterActor(i,z,occupied){
 const str=Math.max(1,z.level),dex=Math.max(1,Math.floor(z.level*.8)),end=Math.max(1,Math.floor(z.level*.7));
 return {...fighter({name:z.names[i%z.names.length],role:"melee",str,dex,end,skill:z.level,loadout:"sword_shield",attributes:{STR:str,DEX:dex,CON:end,INT:str,WIT:dex,MEN:end},condition:{weapon:{maxHP:24,breakable:false},shield:{maxHP:0,breakable:false},armour:{}}},"enemy"),
  id:"enemy:"+i,...campTile(z,"enemy",occupied),monsterIndex:i,respawnIn:0,groupCombatRules:10,arenaMap:z.map,encounterDamage:z.damage,hp:z.hp,maxHP:z.hp,approach:0,retreats:0,actions:0,intercepted:-1,targetId:null,bleedSource:null,specialtyHits:0};
}
function powers(actors){
 // Static kit effects are derived from the exact living party on every step.
 prepareSpecialties(actors);prepareSupport(actors);
 for(const a of actors)restoreSpecialtyHitCursor(a,a.specialtyHits??0);
}
function opening(actors,bonus){
 for(const a of actors)if(a.side==="player"){
  if(bonus){a.raidBonusDamage=bonus.damage;a.raidBonusDefence=bonus.defence;}
  else{delete a.raidBonusDamage;delete a.raidBonusDefence;}
 }
 powers(actors);for(const a of actors.filter(x=>x.side==="player"&&alive(x)))openPartySupport(a,actors,()=>{});
}
export function startFarmSession(players,zoneId=DEFAULT_FARM_ZONE,seed=0,difficulty="normal"){
 if(!validPlayers(players))throw new RangeError("Invalid farm entry");
 const n=Object.keys(players).length,z=farmZoneProfile(zoneId,n,difficulty);if(!z||!count(seed)||seed>0xffffffff)throw new RangeError("Invalid farm entry");
 const actors=[];Object.values(players).forEach((p,i)=>actors.push(partyActor(p,i,z,actors)));for(let i=0;i<z.monsterSlots;i++)actors.push(monsterActor(i,z,actors));opening(actors);
 const session={version:FARM_VERSION,zoneId,difficulty,monstersPerCharacter:z.monstersPerCharacter,seed,round:0,remainderMs:0,xpRemainder:0,kills:0,wipes:0,recovering:0,players:cloneJson(players),actors:actors.map(encode),lastEvents:[]};
 if(!validFarmSession(session))throw new RangeError("Invalid farm snapshot");return session;
}
const activeWeapon=a=>{const w=classWeapon(a)??WEAPONS[a.loadout];const reach=a.arenaMap.id==="dense_forest"&&w.ranged?2:arenaAttackRange(w);return {...w,arenaReach:reach,range:reach-1};};
function walk(a,b,actors,z,retreat=false){
 if(rooted(a))return false;const {width,height}=z.map;
 const allowed=(x,y)=>x>=0&&y>=0&&x<width&&y<height&&!solidArenaTile(z.map,x,y)&&!actors.some(c=>c!==a&&alive(c)&&c.x===x&&c.y===y);
 const next=p=>[[p.x+1,p.y],[p.x-1,p.y],[p.x,p.y+1],[p.x,p.y-1]].filter(([x,y])=>allowed(x,y)).map(([x,y])=>({x,y}));
 let first=null;const steps=next(a);
 if(retreat)first=steps.sort((x,y)=>arenaGap(y,b)-arenaGap(x,b))[0];
 else {
  const reach=arenaAttackRange(activeWeapon(a)),q=steps.map(p=>({p,first:p})),seen=new Set([a.x+":"+a.y,...steps.map(p=>p.x+":"+p.y)]);
  for(let i=0;i<q.length;i++){const {p,first:f}=q[i];if(inArenaReach(z.map,p,b,reach)){first=f;break;}for(const n of next(p)){const key=n.x+":"+n.y;if(!seen.has(key)){seen.add(key);q.push({p:n,first:f});}}}
 }
 if(!first||retreat&&arenaGap(first,b)<=arenaGap(a,b))return false;Object.assign(a,first);markKitMovement(a);return true;
}
// One fixed gameplay step. An individual enemy's zero-HP transition is the
// reward boundary; its countdown prevents any second reward on reload.
function step(s,actors,z){
 const round=++s.round,n=Object.keys(s.players).length;let kills=0,coins=0,xp=0;
 const practiceMs=Object.fromEntries(practiceIds(s.players).map(id=>[id,0])),events=[];let downtimeMs=0;
 const record=(a,b,type,extra={})=>{if(events.length<24)events.push({actor:a?.id??null,target:b?.id??null,type,damage:extra.damage??0,healing:extra.healing??0});};
 for(let i=n;i<actors.length;i++){const a=actors[i];if(!alive(a)&&a.respawnIn>0&&!--a.respawnIn){actors[i]=monsterActor(i-n,z,actors);record(null,actors[i],"respawn");}}
 for(const a of actors){expireClassEffects(a,round);expireKitEffects(a,round);if(kitActor(a)||farmMonsterActor(a))a.kitRound=round;}
 if(s.recovering){downtimeMs=FARM_TICK_MS;if(!--s.recovering){const liveMonsters=actors.slice(n);let p=[];Object.values(s.players).forEach((snapshot,i)=>p.push(partyActor(snapshot,i,z,[...p,...liveMonsters])));actors.splice(0,n,...p);opening(actors,s.bonus);record(null,null,"recover");}}
 else if(actors.slice(0,n).some(alive)){
  powers(actors);
  const roll=seededRandom(Math.imul(s.seed^(round>>>0),2654435761)>>>0),speedRoll=seededRandom(Math.imul(s.seed^(round>>>0)^0x85ebca6b,2246822519)>>>0);
  const order=actors.filter(alive).map(a=>({a,score:statInitiative(a,activeWeapon(a).type)+roll()*10})).sort((a,b)=>b.score-a.score);
  for(const {a} of order){
   if(!alive(a))continue;a.actions++;if(kitActor(a))a.kitStationary++;if(a.guardOpen>0)a.guardOpen--;
   if(a.bleed>0){a.bleed--;const source=actors.find(x=>x.id===a.bleedSource)??actors.find(x=>x.side!==a.side);if(source)record(source,a,"bleed",{damage:wound(source,a,2)});if(!alive(a))continue;}
   if(incapacitated(a))continue;if(a.stagger>0){a.stagger--;continue;}
   if(a.recovery>0){a.recovery--;continue;}
   const foes=actors.filter(b=>alive(b)&&b.side!==a.side);if(!foes.length){if(a.side==="player")tryGroupMend(a,actors,z.map,round,record);continue;}
   const weapon=activeWeapon(a);const taunter=foes.find(b=>b.id===a.tauntBy);
   const target=taunter??foes.sort((b,c)=>Number(a.side==="enemy"&&c.role==="tank")-Number(a.side==="enemy"&&b.role==="tank")||Number(inArenaReach(z.map,a,c,arenaAttackRange(weapon)))-Number(inArenaReach(z.map,a,b,arenaAttackRange(weapon)))||arenaGap(a,b)-arenaGap(a,c)||b.hp-c.hp)[0];
   a.targetId=target.id;a.activeTactic=null;let moved=false;
   const move=(x,y,retreat)=>{if(moved)return false;moved=walk(x,y,actors,z,retreat);if(moved)record(x,y,"move");return moved;};
   const ctx={terrain:z.terrain,roll,speedRoll,record,intercept:(_x,y)=>y,move};
   const canCast=!(silenced(a)&&weapon.type==="magic");
   if(a.side==="player"&&canCast&&(tryGroupMend(a,actors,z.map,round,record)||((pilotKit(a)||mainClassSkill(a))?tryKitAction(a,target,actors,round,weapon,ctx):a.classId&&tryClassAction(a,target,actors,round,ctx))))continue;
   if(!inArenaReach(z.map,a,target,arenaAttackRange(weapon))){move(a,target,false);continue;}
   if(!canCast)continue;
   resolveStrike(a,target,{active:weapon,bow:weapon.move==="shot",distance:Math.max(0,Math.min(2,arenaGap(a,target)-1)),terrain:z.terrain,roll,speedRoll,record,interruptApproach:x=>{x.approach=0;},onBleed:(x,y)=>{y.bleedSource=x.id;}});
  }
  for(let i=0;i<n;i++)if(alive(actors[i]))practiceMs[playerId(i)]=FARM_TICK_MS;
  for(const a of actors)a.specialtyHits=specialtyHitCursor(a);
 }
 if(!s.recovering&&!actors.slice(0,n).some(alive)){s.recovering=FARM_WIPE_STEPS;s.wipes=safeAdd(s.wipes,1);record(null,null,"wipe");}
 for(let i=n;i<actors.length;i++){const a=actors[i];if(!alive(a)&&a.respawnIn===0){a.respawnIn=FARM_RESPAWN_STEPS;kills++;coins+=z.coins;xp+=z.xp;record(null,a,"kill");}}
 s.kills=safeAdd(s.kills,kills);s.lastEvents=events;return {kills,coins,xp,practiceMs,downtimeMs};
}
export function advanceFarmSession(session,elapsedMs){
 if(!validFarmSession(session)||!count(elapsedMs)||!count(elapsedMs+session.remainderMs))throw new RangeError("Invalid farm settlement");
 const s=cloneJson(session),actors=s.actors.map(decode),z=zoneFor(s),total=elapsedMs+s.remainderMs,steps=Math.floor(total/FARM_TICK_MS);s.remainderMs=total%FARM_TICK_MS;
 const ids=practiceIds(s.players),totals={kills:0,coins:0,xp:0,downtimeMs:0,practiceMs:Object.fromEntries(ids.map(id=>[id,0]))};
 let simulatedSteps=0,estimatedSteps=0;
 function run(n){for(let i=0;i<n;i++){const r=step(s,actors,z);for(const key of ["kills","coins","xp","downtimeMs"])totals[key]=safeAdd(totals[key],r[key]);for(const id of ids)totals.practiceMs[id]=safeAdd(totals.practiceMs[id],r.practiceMs[id]);simulatedSteps++;}}
 const sample=Math.min(steps,FARM_OFFLINE_SAMPLE_STEPS);run(sample);
 if(steps>sample){
  // Long absence uses the measured frozen party/zone sample rate, like the
  // old bounded Arena schedule. This is an explicit deterministic estimate;
  // the party resumes the sampled continuous state, not a fresh battle.
  const repeats=Math.floor((steps-sample)/sample),extra=(steps-sample)%sample;estimatedSteps=repeats*sample;
  if(repeats){s.kills=safeAdd(s.kills,totals.kills*repeats);const wipes=s.wipes-session.wipes;s.wipes=safeAdd(s.wipes,wipes*repeats);for(const key of ["kills","coins","xp","downtimeMs"])totals[key]=safeAdd(totals[key],totals[key]*repeats);for(const id of ids)totals.practiceMs[id]=safeAdd(totals.practiceMs[id],totals.practiceMs[id]*repeats);}
  run(extra);
 }
 s.actors=actors.map(encode);return {session:s,...totals,simulatedSteps,estimatedSteps};
}
// The next visible action may adopt a newly trained class or equipment. It
// retains the party's health, tile and cooldown; joining slots spawn once.
export function refreshFarmPlayers(session,players,bonus=null,scaleMonsters=true){
 if(!validFarmSession(session)||!validPlayers(players))throw new RangeError("Invalid farm roster");
 // Older camp saves can have the correct session bonus but no actor bonuses.
 const version=scaleMonsters?FARM_VERSION:session.version;
 if(version===session.version&&JSON.stringify(players)===JSON.stringify(session.players)&&JSON.stringify(bonus)===JSON.stringify(session.bonus??null)
  &&session.actors.every(a=>a.side!=="player"||a.raidBonusDamage===bonus?.damage&&a.raidBonusDefence===bonus?.defence))return session;
 const difficulty=session.difficulty??"normal",n=Object.keys(players).length,z=farmZoneProfile(session.zoneId,n,difficulty,version,session.version===1&&version===FARM_VERSION?undefined:session.monstersPerCharacter??2),old=Object.keys(session.players).length,actors=session.actors.map(decode),monsters=actors.slice(old,old+z.monsterSlots),next=[];
 // A smaller roster can shrink the farm-only map; relocate stranded actors
 // without healing or changing cooldowns/respawn timers.
 const fits=a=>a.x<z.map.width&&a.y<z.map.height&&!solidArenaTile(z.map,a.x,a.y);
 for(const a of monsters){a.arenaMap=z.map;if(!fits(a))Object.assign(a,campTile(z,"enemy",monsters));}
 for(const [i,p] of Object.values(players).entries()){
  const prior=actors[i],same=prior?.side==="player";let a;
  if(same){
   const fresh=partyActor(p,i,z,[...next,...monsters]),keepTile=fits(prior)&&![...next,...monsters].some(a=>alive(a)&&a.x===prior.x&&a.y===prior.y);const preserved={hp:Math.min(prior.hp,fresh.maxHP),x:keepTile?prior.x:fresh.x,y:keepTile?prior.y:fresh.y,recovery:prior.recovery,actions:prior.actions};
   if(prior.classId===p.classId){a={...prior,...p,...preserved,maxHP:fresh.maxHP,arenaMap:z.map};
    for(const k of ["weapon","shield","armour"])if(JSON.stringify(session.players[playerId(i)].condition?.[k])!==JSON.stringify(p.condition?.[k]))a[k]=fresh[k];
   }else{a={...fresh,...preserved,kitReady:prior.kitReady,readyRound:prior.readyRound};}
  }else a=partyActor(p,i,z,[...next,...monsters]);
  next.push(a);
 }
 // A new class/roster may supply different permanent support. Preserve the
 // saved time-limited effects, reapply opening buffs for the present group.
 for(let i=monsters.length;i<z.monsterSlots;i++)monsters.push(monsterActor(i,z,[...next,...monsters]));
 const all=[...next,...monsters];
 // A previously selected support must not leave a permanent buff behind.
 for(const a of next)for(const [id,e] of a.partySupport??[])if(e.until===null)a.partySupport.delete(id);
 opening(all,bonus);return {...session,version,...(version===FARM_VERSION?{difficulty,monstersPerCharacter:z.monstersPerCharacter}:{}),players:cloneJson(players),bonus:bonus??null,actors:all.map(encode)};
}

// Moving between zones intentionally changes coordinates and scenery, never
// restores the party's health or pays monsters abandoned in the old zone.
export function moveFarmZone(session,zoneId,difficulty=session.difficulty??"normal"){
 if(!validFarmSession(session)||!farmZoneProfile(zoneId,1,difficulty))throw new RangeError("Invalid farm travel");if(zoneId===session.zoneId&&difficulty===(session.difficulty??"normal")&&session.monstersPerCharacter===farmZoneProfile(zoneId,1,difficulty).monstersPerCharacter)return session;
 const n=Object.keys(session.players).length,z=farmZoneProfile(zoneId,n,difficulty),next=startFarmSession(session.players,zoneId,session.seed,difficulty);
 for(let i=0;i<n;i++){const old=session.actors[i],position=next.actors[i];next.actors[i]={...cloneJson(old),x:position.x,y:position.y,arenaMap:z.map,arenaZoneDamage:arenaZoneDamageFactor(zoneId,old.role),tauntBy:null,targetId:null};}
 return {...next,round:session.round,kills:session.kills,wipes:session.wipes,recovering:session.recovering,xpRemainder:session.xpRemainder??0,bonus:session.bonus??null};
}
