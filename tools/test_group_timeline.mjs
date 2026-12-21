import test from "node:test";
import assert from "node:assert/strict";
import {GROUP_CLASSES} from "../site/play/battle-group-classes.mjs";
import {GROUP_IDS,initialBattleGroup,groupSnapshots,selectGroupClass,upgradeBattleGroup,validBattleGroup} from "../site/play/battle-group.mjs";
import {captureGroupCloneEnvelope,buildGroupCloneTeam,validGroupCloneEnvelope,groupCloneChoices} from "../site/play/battle-group-clones.mjs";
import {startGroupSession,validGroupSession,groupCombatAtTime,settleGroupSession,applyGroupSettlement} from "../site/play/battle-group-timeline.mjs";
import {equipmentPrice,SMITH_BALANCE} from "../site/play/smith.mjs";
import {expertiseThreshold} from "../site/play/expertise.mjs";
const max={str:141,dex:141,end:129,skill:52,difficulty:7},seed=20261127;
const maxGroup=()=>{
 let fresh=initialBattleGroup();for(const m of Object.values(fresh))m.classes[m.selected].mastery.level=50;
 let g=upgradeBattleGroup(fresh,7*(5*equipmentPrice({grade:7,quality:"masterwork"})+4*SMITH_BALANCE.firstArmourCost),52).group;
 for(const m of Object.values(g)){const p=m.classes[m.selected],c=GROUP_CLASSES[m.selected];p.mastery.level=50;m.stances.balanced.level=50;p.expertise[c.loadout]=expertiseThreshold(7);p.expertise[c.armour]=expertiseThreshold(7);p.expertiseActive={...p.expertise};}
 return g;
};
import {groupBoutMs,GROUP_BOUT_MS,GROUP_RECOVERY_MS} from "../site/play/battle-group-timing.mjs";
test("offline summaries match the complete replay including deaths and tactic planning",()=>{
 const group=maxGroup();
 for(const options of [{rules:10},{rules:10,arenaFavorites:[],teamInstincts:1,teamFocus:1,classInstincts:true,partyWideBuffs:true}]){
  const s=startGroupSession(group,max,50,seed,options),duration=groupBoutMs(s);
  const practice=Object.fromEntries(GROUP_IDS.map(id=>[id,0])),outcomes=[0,0,0];
  let downtime=0;
  for(let i=0;i<6;i++){
   const replay=groupCombatAtTime(s,i*duration);
   const productive=GROUP_BOUT_MS-(replay.outcome==="victory"?0:GROUP_RECOVERY_MS);
   outcomes[["victory","defeat","double_death"].indexOf(replay.outcome)]++;
   downtime+=duration-productive;
   for(const [j,id] of GROUP_IDS.entries()){
    if(!s.players[id])continue;
    const death=replay.events.find(e=>e.vitals["player:"+j].hp===0);
    practice[id]+=death?Math.floor(productive*Math.min(replay.rounds,death.round)/Math.max(1,replay.rounds)):productive;
   }
  }
  const offline=settleGroupSession(s,6*duration);
  assert.deepEqual(offline.analytics.outcomes,outcomes);
  assert.equal(offline.downtimeMs,downtime);
  assert.deepEqual(offline.practiceMs,practice);
 }
});
test("seven max-investment clone fighters use same gear, mastery and stats; independent seeded choices",()=>{
 const g=maxGroup(),env=captureGroupCloneEnvelope(g);assert.ok(validGroupCloneEnvelope(env));
 const e=buildGroupCloneTeam(env,max,seed);assert.deepEqual(e,buildGroupCloneTeam(env,max,seed));assert.equal(e.length,7);
 for(const p of e){assert.equal(p.classLevel,50);assert.equal(p.tacticLevel,50);assert.equal(p.str,141);assert.equal(p.dex,141);assert.equal(p.end,129);assert.equal(p.skill,52);assert.equal(Object.keys(p.trainingKit.equipment).length,5);assert.ok(Object.values(p.trainingKit.equipment).every(i=>i.grade===7&&i.quality==="masterwork"));}
 const choices=new Set(Array.from({length:30},(_,i)=>groupCloneChoices(52,seed+i).map(x=>x.classId+":"+x.stance).join("|")));
 assert.ok(choices.size>=25);
 assert.equal(validGroupCloneEnvelope({...env,roster:env.roster.slice(1)}),false);
});
test("frozen seven-character timeline partitions exact payouts, practice and analytics; no retroactive selection",()=>{
 const g=maxGroup(),s=startGroupSession(g,max,50,seed,{coinRemainder:7,teamworkRemainder:3});
 assert.ok(validGroupSession(JSON.parse(JSON.stringify(s))));assert.equal(validGroupSession({...s,prizeCursor:1}),false);
 const cache=new Map(),a=settleGroupSession(s,213456,cache),b=settleGroupSession(a.session,247891,cache),all=settleGroupSession(s,461347,cache);
 for(const k of ["bouts","victories","defeats","doubleDeaths","coins","teamworkXP","downtimeMs"])assert.equal(a[k]+b[k],all[k],k);
 assert.deepEqual(b.session,all.session);for(const id of GROUP_IDS)assert.equal(a.practiceMs[id]+b.practiceMs[id],all.practiceMs[id]);
 for(const dim of ["zones","classes","races","roles","stances"])for(const [key,row] of Object.entries(all.analytics[dim]))assert.deepEqual(row,row.map((_,i)=>(a.analytics[dim][key]?.[i]??0)+(b.analytics[dim][key]?.[i]??0)));
 assert.equal(all.analytics.outcomes.reduce((x,y)=>x+y,0),all.bouts);assert.equal(all.analytics.ms,all.bouts*10000);
 const c=GROUP_CLASSES.trickblade,changed=selectGroupClass(g,"member1",c.race,c.mainClass,c.id),r=applyGroupSettlement(changed,{level:50,xp:0},s,10000,cache);
 assert.ok(validBattleGroup(r.group));assert.equal(r.group.member1.classes.trickblade.expertise[c.loadout],0);assert.equal(r.group.member1.classes.trickblade.mastery.xp,0);
 assert.equal(groupCombatAtTime(s,5000).progress,.5);
});
test("long offline group settlement samples at most one fixed schedule",()=>{
 const s=startGroupSession(maxGroup(),max,50,seed),cache=new Map(),r=settleGroupSession(s,10000*513,cache);
 assert.equal(r.bouts,513);assert.equal(r.sampledBouts,256);assert.equal(cache.size,256);assert.equal(r.victories+r.defeats+r.doubleDeaths,513);
 assert.ok(r.coins>=0);assert.ok(r.downtimeMs>=0);
 console.log("GROUP_TIMELINE_MAX_DIAGNOSTIC "+JSON.stringify({seed,bouts:r.bouts,sampled:r.sampledBouts,outcomes:r.analytics.outcomes,coins:r.coins,ms:r.analytics.ms,zones:r.analytics.zones,classes:r.analytics.classes}));
});

test("legacy saved rules remain frozen and new sessions explicitly use tactical rules",()=>{
 const next=startGroupSession(maxGroup(),max,50,seed),old={...next};delete old.groupCombatRules;
 assert.equal(next.groupCombatRules,3);assert.ok(validGroupSession(old));assert.ok(!validGroupSession({...next,groupCombatRules:999}));
 const a=settleGroupSession(old,10000);assert.equal(a.session.groupCombatRules,undefined);
 assert.deepEqual(groupCombatAtTime(old),groupCombatAtTime({...old,groupCombatRules:1}));
});

test("deployed v1 maximum-build schedule preserves exact 513-bout reward history",()=>{
 const s=startGroupSession(maxGroup(),max,50,seed);delete s.groupCombatRules;
 const r=settleGroupSession(s,513*10000);
 assert.deepEqual(r.analytics.outcomes,[272,239,2]);assert.equal(r.coins,3522);assert.equal(r.session.groupCombatRules,undefined);
});

test("v2 terrain candidate remains exact after pilot kit rule addition",()=>{
 const s=startGroupSession(maxGroup(),max,50,seed);s.groupCombatRules=2;
 const r=settleGroupSession(s,513*10000);
 assert.deepEqual(r.analytics.outcomes,[213,300,0]);assert.equal(r.coins,2758);assert.equal(r.session.groupCombatRules,2);
});

import {awardGroupPractice,activateGroupPractice,migrateGroupAttributes} from "../site/play/battle-group.mjs";
import {blankCharacterEffort,awardCharacterEffort,characterAttributes} from "../site/play/character-attributes.mjs";
test("individual stat training credits frozen member and class, not a switched or duplicate class",()=>{
 const g=initialBattleGroup(),c=GROUP_CLASSES.longshot,zero=blankCharacterEffort();
 const twin=selectGroupClass(g,"member2",c.race,c.mainClass,c.id),snap=groupSnapshots(twin,max);
 const changed=selectGroupClass(twin,"member3",GROUP_CLASSES.galescourge.race,GROUP_CLASSES.galescourge.mainClass,"galescourge");
 const ms=Object.fromEntries(GROUP_IDS.map(id=>[id,id==="member3"?9000:id==="member2"?3000:0]));
 const earned=awardGroupPractice(changed,snap,ms);
 assert.deepEqual(earned.member3.classes.longshot.attributeEffort,awardCharacterEffort(zero,"longshot",9000));
 assert.deepEqual(earned.member2.classes.longshot.attributeEffort,awardCharacterEffort(zero,"longshot",3000));
 assert.deepEqual(earned.member3.classes.galescourge.attributeEffort,zero);
 assert.deepEqual(earned.member3.classes.longshot.attributeEffortActive,zero);
 assert.deepEqual(twin.member2.classes.longshot.attributeEffort,zero);
 const active=activateGroupPractice(earned);
 assert.deepEqual(active.member2.classes.longshot.attributeEffortActive,active.member2.classes.longshot.attributeEffort);
 assert.deepEqual(active.member3.classes.longshot.attributeEffortActive,zero);
 const back=activateGroupPractice(selectGroupClass(active,"member3",c.race,c.mainClass,c.id));
 assert.deepEqual(back.member3.classes.longshot.attributeEffortActive,back.member3.classes.longshot.attributeEffort);
 assert.ok(validBattleGroup(back));
});
test("legacy individual effort migration is idempotent and recovers actual per-class weapon practice",()=>{
 const g=initialBattleGroup(),c=GROUP_CLASSES[g.member1.selected],p=g.member1.classes[c.id],zero=blankCharacterEffort();
 delete p.attributeEffort;delete p.attributeEffortActive;
 p.expertise[c.loadout]=400000;p.expertiseActive[c.loadout]=200000;
 assert.ok(validBattleGroup(g));const migrated=migrateGroupAttributes(g),n=migrated.member1.classes[c.id];
 assert.deepEqual(n.attributeEffort,awardCharacterEffort(zero,c.id,100000));
 assert.deepEqual(n.attributeEffortActive,awardCharacterEffort(zero,c.id,50000));
 assert.equal(migrateGroupAttributes(migrated),migrated);
 assert.deepEqual(migrated.member2.classes[g.member2.selected].attributeEffort,zero);
 assert.deepEqual(n.equipment,p.equipment);assert.deepEqual(n.mastery,p.mastery);
 const invalid=structuredClone(migrated);invalid.member1.classes[c.id].attributeEffortActive.STR=n.attributeEffort.STR+1;
 assert.equal(validBattleGroup(invalid),false);
});

import {statAttack,statSpeed,statCrit,statMagicDamageFactor,statStatusResistance,statHealing,statEvasion,statMobility,statInitiative} from "../site/play/stat-combat.mjs";
test("v4 snapshots ignore account stats, use individual mastery and match clone semantics",()=>{
 const g=initialBattleGroup(),s=startGroupSession(g,max,50,seed,{rules:4});
 assert.ok(validGroupSession(s));assert.equal(s.groupCombatRules,4);
 assert.deepEqual(s.players,groupSnapshots(g,{...max,str:1,dex:999,end:1,skill:1},4));
 const p=s.players.member1,q=s.players.member3;
 assert.notDeepEqual(p.attributes,q.attributes);assert.equal(p.skill,1);
 const broken=structuredClone(s);broken.players.member1.attributes.STR++;assert.equal(validGroupSession(broken),false);
 const r=groupCombatAtTime(s);assert.ok(r.enemies.every(x=>x.attributes&&x.skill===x.classLevel));assert.ok(r.events.length>1);
 const a=settleGroupSession(s,12345),b=settleGroupSession(a.session,87655),all=settleGroupSession(s,100000);
 assert.deepEqual(b.session,all.session);for(const k of ["coins","bouts","victories","defeats","doubleDeaths"])assert.equal(a[k]+b[k],all[k]);
});
test("six attributes affect distinct v4 combat functions and never legacy combat",()=>{
 const base={STR:20,DEX:20,CON:20,INT:20,WIT:20,MEN:20},a={attributes:base,groupCombatRules:4,str:20,dex:20,end:20};
 const plus=k=>({...a,attributes:{...base,[k]:100}});
 assert.ok(statAttack(plus("STR"),"piercing")>statAttack(a,"piercing"));assert.equal(statAttack(plus("STR"),"magic"),statAttack(a,"magic"));
 assert.ok(statAttack(plus("INT"),"magic")>statAttack(a,"magic"));assert.ok(statHealing(plus("INT"))>statHealing(a));
 assert.ok(statSpeed(plus("DEX"),"piercing")>statSpeed(a,"piercing"));assert.equal(statSpeed(plus("DEX"),"magic"),statSpeed(a,"magic"));
 assert.ok(statCrit(plus("WIT"),"magic")>statCrit(a,"magic"));assert.ok(statInitiative(plus("WIT"),"magic")>statInitiative(a,"magic"));assert.ok(statEvasion(plus("DEX"))>statEvasion(a));assert.ok(statMobility(plus("DEX"))>statMobility(a));
 assert.ok(statStatusResistance(plus("CON"),"physical")>statStatusResistance(a,"physical"));assert.ok(statMagicDamageFactor(plus("MEN"),"magic")<statMagicDamageFactor(a,"magic"));assert.ok(statStatusResistance(plus("MEN"),"magic")>statStatusResistance(a,"magic"));
 assert.equal(statAttack({...plus("INT"),groupCombatRules:3},"magic"),6);assert.equal(statSpeed({...a,groupCombatRules:3},"magic"),0);
});

import {RAID_LEVELS,RAID_CATALOG,RAID_BUFF_MS,RAID_MAX_ROUNDS,RAID_ROUND_MS,raidVictoryBuff,activeRaidBuff,raidBonus,raidResistanceFactor,combatDamageFactor} from "../site/play/raid-rules.mjs";
import {raidMonsters,resolveRaid} from "../site/play/raid-encounters.mjs";
import {createHash} from "node:crypto";
import {newArenaManager,readArenaManager,enterArenaWithoutTestClan} from "../site/play/arena-manager.mjs";
import {alphaMaxStats} from "../site/play/alpha-tools.mjs";
import {beginRaid,raidResult,raidAttemptMs} from "../site/play/raid-session.mjs";
import {raidBoardFrame,raidBoardModel} from "../site/play/raid-view.mjs";
import {chooseTeamFocus} from "../site/play/team-focus.mjs";
const raidStart=1800000000000;
function raidParty(classes){
 const battleGroup=classes.reduce((group,id,i)=>{
  const c=GROUP_CLASSES[id];
  return selectGroupClass(group,GROUP_IDS[i],c.race,c.mainClass,id);
 },initialBattleGroup());
 const built=alphaMaxStats({...newArenaManager(raidStart),battleGroup},"none",raidStart,()=>.5).state;
 return {...built,battleGroup:upgradeBattleGroup(built.battleGroup,100000000,52).group};
}
test("shorter raid pursuit respects taunts, blocked paths and normal priorities on ties",()=>{
 const attacker={role:"melee",classId:"blademaster"};
 const boss={id:"enemy:0",hp:100,boss:true,steps:0};
 const healer={id:"enemy:1",hp:50,role:"healer",steps:3};
 const blocked={id:"enemy:2",hp:50,role:"healer",steps:Infinity};
 const foes=[boss,blocked,healer],options={route:b=>b.steps,threat:()=>1};
 assert.equal(chooseTeamFocus(attacker,foes,options),healer);
 const pursuit={...options,preferNearest:true};
 assert.equal(chooseTeamFocus(attacker,foes,pursuit),boss);
 assert.equal(chooseTeamFocus({...attacker,tauntBy:healer.id},foes,pursuit),healer);
 boss.steps=3;
 assert.equal(chooseTeamFocus(attacker,foes,pursuit),healer);
});
test("raid pursuit can switch to a nearer target without changing frozen v1 fights",()=>{
 const state=raidParty(["oathkeeper","oathkeeper","blademaster","blademaster","lifekeeper","wellspring","bloodsage"]);
 // Complete event fingerprints from the pre-change resolver, including seeded ties.
 for(const [level,seed,rounds,from,to,digest] of [
  [10,3,82,19,42,"d2e0a8181a0560f32eb42b93d0fbb7990b24fe0a63ffe9eca1b1c5e55288df73"],
  [50,1,120,66,94,"56dbae8f4ebea307f45650b31c0d913e511f6a0146b3d4ad6b0a92a716765d1f"]
 ]){
  const fresh=beginRaid(state,level,seed,undefined,1),frozen=fresh.raidRun.frozen;
  assert.equal(fresh.raidRun.version,1);
  const v2=resolveRaid(GROUP_IDS.map(id=>frozen.players[id]),level,seed,frozen.teamworkLevel,fresh.raidRun.buff,raidStart,frozen.groupCombatRules,fresh.raidRun.clanBonus??null,frozen.staffEquipment===true,frozen.classInstincts===true,frozen.teamInstincts,frozen.teamFocus,2);
  const run={...fresh.raidRun,version:2,durationMs:v2.durationMs};
  assert.equal(readArenaManager(JSON.stringify({...fresh,raidRun:{...run,version:99}})),null);
  const legacy=fresh.raidRun;
  assert.equal(legacy.durationMs,rounds*RAID_ROUND_MS);
  const old=raidResult(legacy);
  assert.equal(createHash("sha256").update(JSON.stringify(old.events)).digest("hex"),digest);
  const damageDuringGap=e=>e.round>=from&&e.round<=to&&e.actor?.startsWith("player:")&&e.damage>0;
  assert.equal(old.events.some(damageDuringGap),false);
  assert.equal(run.version,2);
  const replay=raidResult(run);
  assert.ok(replay.events.some(damageDuringGap)||replay.rounds<from&&replay.outcome==="victory");
  const hits=new Set(replay.events.filter(e=>e.actor?.startsWith("player:")&&e.damage>0).map(e=>e.round));
  let gap=0;
  for(let round=1;round<=replay.rounds;round++){
   gap=hits.has(round)?0:gap+1;
   assert.ok(gap<to-from+1,"the original damage gap must not just move to another round");
  }
  for(const [raidRun,expected] of [[legacy,old],[run,replay]]){
   const end=raidStart+raidAttemptMs(raidRun);
   const reload=readArenaManager(JSON.stringify({...fresh,raidRun,settledAtMs:end-1}));
   assert.ok(reload);
   assert.deepEqual(raidResult(reload.raidRun).events,expected.events);
   const completed=enterArenaWithoutTestClan(reload,end,()=>.5);
   assert.equal(completed.raidFinished.outcome,expected.outcome);
   const coins=state.coins+(expected.outcome==="victory"?RAID_CATALOG[level].coins:0);
   assert.equal(completed.state.coins,coins);
   assert.equal(enterArenaWithoutTestClan(completed.state,end,()=>.5).state.coins,coins);
  }
 }
});
test("an empty raid round holds the last known event without exposing the final frame",()=>{
 const started=beginRaid(raidParty(Array(7).fill("lifekeeper")),10,1,undefined,1);
 const run={...started.raidRun,version:1,durationMs:RAID_MAX_ROUNDS*RAID_ROUND_MS};
 const board=raidBoardModel(run,raidResult(run));
 for(const round of [66,105]){
  assert.equal(board.rounds[round],undefined);
  const start=(round-1)*RAID_ROUND_MS,last=board.rounds[round-1].at(-1);
  assert.equal(raidBoardFrame(board,start),last);
  assert.equal(raidBoardFrame(board,start+RAID_ROUND_MS-1),last);
  assert.ok(raidBoardFrame(board,start+RAID_ROUND_MS)>last);
 }
 assert.equal(raidBoardFrame(board,run.durationMs),board.events.length-1);
});
test("raid buffs refresh, replace, expire and never stack or downgrade",()=>{
 const t=1000,b=raidVictoryBuff(null,20,t);assert.deepEqual(b,{level:20,expiresAtMs:t+RAID_BUFF_MS});
 assert.deepEqual(raidVictoryBuff(b,10,t+1),b);assert.deepEqual(raidVictoryBuff(b,20,t+1),{level:20,expiresAtMs:t+1+RAID_BUFF_MS});
 const high=raidVictoryBuff(b,50,t+2);assert.deepEqual(raidBonus(high,t+2),{xp:.10,damage:.10,defence:.10});
 assert.equal(activeRaidBuff(high,high.expiresAtMs),null);assert.equal(raidVictoryBuff(high,10,high.expiresAtMs).level,10);
 assert.throws(()=>raidVictoryBuff(b,11,t));assert.equal(raidResistanceFactor("physical",.35,"magic"),1);
 assert.equal(raidResistanceFactor("magic",.4,"magic"),.6);assert.equal(raidResistanceFactor("melee",.4,"ranged"),1);
 assert.equal(combatDamageFactor({}, {}, {type:"magic"}),1);
});
test("five real raid encounters use named crews, bounded time, deterministic knockouts",()=>{
 const g=maxGroup();for(const m of Object.values(g)){const p=m.classes[m.selected];p.attributeEffort=awardCharacterEffort(blankCharacterEffort(),m.selected,3700*3600000);p.attributeEffortActive={...p.attributeEffort};}
 const players=Object.values(groupSnapshots(g,max,4)),results=[];
 for(const level of RAID_LEVELS){const d=RAID_CATALOG[level],e=raidMonsters(level);assert.equal(e.length,7);assert.equal(new Set(e.map(x=>x.name)).size,7);assert.equal(e[0].name,d.boss.name);assert.ok(e.every(x=>x.attributes&&x.classLevel===level));
  for(const offset of [0,17,31]){
   const r=resolveRaid(players,level,seed+offset,50);assert.ok(r.rounds<=RAID_MAX_ROUNDS);assert.ok(r.durationMs<=RAID_ROUND_MS*RAID_MAX_ROUNDS);
   assert.ok(r.events[0].vitals["enemy:0"].maxHP>r.events[0].vitals["enemy:1"].maxHP);
   if(r.outcome==="victory")assert.ok(Object.entries(r.survivors).filter(([id])=>id.startsWith("enemy:")).every(([,hp])=>hp===0));
   if(r.reason==="timeout")assert.notEqual(r.outcome,"victory");
   results.push({level,seed:seed+offset,outcome:r.outcome,rounds:r.rounds,durationMs:r.durationMs,reason:r.reason,bossHP:r.events[0].vitals["enemy:0"].maxHP,bossRemaining:r.survivors["enemy:0"]});
  }
 }
 console.log("RAID_INITIAL_SCREEN "+JSON.stringify({build:"max S masterwork, 3700h individual stats",results}));
});

import {ARMOUR_SLOTS as RAID_ARMOUR_SLOTS} from "../site/play/armour.mjs";
const counterRosters={
 10:["oathkeeper","flameweaver","frostweaver","galescourge","lifekeeper","spiritcaller","runesage"],
 20:["oathkeeper","blademaster","nightblade","blackbow","windbow","lifekeeper","wardchanter"],
 30:["oathkeeper","blademaster","flameweaver","galescourge","lifekeeper","war_dancer","nightblade"],
 40:["oathkeeper","flameweaver","frostweaver","galescourge","lifekeeper","spiritcaller","runesage"],
 50:["oathkeeper","flameweaver","galescourge","frostweaver","lifekeeper","blackbow","runesage"]
};
function raidBenchmarkRoster(level,classes){
 const d=RAID_CATALOG[level];let g=initialBattleGroup();
 for(const [i,id] of GROUP_IDS.entries()){
  const c=GROUP_CLASSES[classes[i]];g=selectGroupClass(g,id,c.race,c.mainClass,c.id);
  const m=g[id],p=m.classes[c.id];p.mastery={level,xp:0};m.stances.balanced={level,xp:0};
  const item={grade:d.grade,quality:"masterwork"};p.equipment=Object.fromEntries([c.loadout,...RAID_ARMOUR_SLOTS.map(s=>s.id+":"+c.armour)].map(k=>[k,{...item}]));
  p.expertise[c.loadout]=expertiseThreshold(d.grade);p.expertise[c.armour]=expertiseThreshold(d.grade);p.expertiseActive={...p.expertise};
  p.attributeEffort=awardCharacterEffort(blankCharacterEffort(),c.id,Math.floor(p.expertise[c.loadout]/4));p.attributeEffortActive={...p.attributeEffort};
 }
 return Object.values(groupSnapshots(g,{...max,difficulty:d.grade,skill:level},4));
}
test("same-grade raid timing screen compares ordinary and counter builds",()=>{
 const results=[];
 for(const level of RAID_LEVELS){
  const d=RAID_CATALOG[level];
  for(const [build,classes] of [["mixed",Object.values(initialBattleGroup()).map(m=>m.selected)],["counter",counterRosters[level]]]){
   const p=raidBenchmarkRoster(level,classes);
   for(const s of [seed,seed+17,seed+31]){
    const r=resolveRaid(p,level,s,level);assert.ok(r.durationMs<=RAID_MAX_ROUNDS*RAID_ROUND_MS);
    if(r.outcome==="victory")assert.ok(Object.entries(r.survivors).filter(([id])=>id.startsWith("enemy:")).every(([,hp])=>hp===0));
    results.push({level,grade:d.grade,build,classes,seed:s,outcome:r.outcome,durationMs:r.durationMs,bossHP:r.events[0].vitals["enemy:0"].maxHP,bossRemaining:r.survivors["enemy:0"]});
   }
  }
 }
 console.log("RAID_MATCHED_SCREEN "+JSON.stringify({rules:1,quality:"masterwork",investment:"grade threshold productive time",results}));
});

import {tankFirstTargets,tankHealOrder} from "../site/play/group-counter-rules.mjs";
import {resolveTeamBattle} from "../site/play/team-combat.mjs";
import {ARENAS,GROUP_ARENAS} from "../site/play/arenas.mjs";
test("completed Arena bouts match replay on every terrain and across roster size changes",()=>{
 const players=Object.values(groupSnapshots(maxGroup(),max,10,true,true));
 const enemies=[...players].reverse();
 const rules={player:50,enemy:50,groupCombatRules:10,classInstincts:true,arenaTactics:1,teamInstincts:1,teamFocus:1};
 for(const [index,terrain] of GROUP_ARENAS.entries())for(const count of [7,3]){
  const args=[players.slice(0,count),enemies.slice(0,count),seed+index,terrain];
  const replay=resolveTeamBattle(...args,rules);
  const summary=resolveTeamBattle(...args,{...rules,settlementOnly:true});
  const deaths=args[0].map((_,i)=>replay.events.find(e=>e.vitals["player:"+i].hp===0)?.round??null);
  assert.deepEqual(summary,{outcome:replay.outcome,rounds:replay.rounds,deathRounds:deaths},terrain.id+" "+count);
 }
});
import {tryKitAction} from "../site/play/class-ability-policy.mjs";
test("v5 tank aggro is strict for primary targets, with living-tank fallback and v4 unchanged",()=>{
 const a={groupCombatRules:5},tank={role:"tank",hp:50},dead={role:"tank",hp:0},mage={role:"mage",hp:3};
 assert.deepEqual(tankFirstTargets(a,[mage,tank]),[tank]);
 assert.deepEqual(tankFirstTargets(a,[mage,dead]),[mage]);
 assert.deepEqual(tankFirstTargets({groupCombatRules:4},[mage,tank]),[mage,tank]);
 assert.ok(tankHealOrder(a,tank,mage)<0);assert.equal(tankHealOrder({groupCombatRules:4},tank,mage),0);
});
test("v5 healer chooses an injured tank before a critical mage, then falls back to other wounded allies",()=>{
 const caster={id:"healer",side:"player",classId:"lifekeeper",classLevel:50,role:"healer",groupCombatRules:5,hp:100,maxHP:100,x:0,y:0,recovery:0,kitReady:{primary:0,secondary:0},activeTactic:"defensive"};
 const tank={id:"tank",side:"player",role:"tank",hp:80,maxHP:100,x:1,y:0},mage={id:"mage",side:"player",role:"mage",hp:5,maxHP:100,x:0,y:1},enemy={id:"enemy",side:"enemy",role:"melee",hp:100,maxHP:100,x:3,y:0};
 const events=[],ctx={terrain:{},record:(a,b,type,extra)=>events.push({type,target:b?.id,...extra})},weapon={range:2};
 assert.equal(tryKitAction(caster,enemy,[caster,tank,mage,enemy],1,weapon,ctx),true);
 assert.equal(events.find(e=>e.type==="heal").target,"tank");
 caster.recovery=0;caster.kitReady={primary:0,secondary:0};tank.hp=tank.maxHP;events.length=0;
 assert.equal(tryKitAction(caster,enemy,[caster,tank,mage,enemy],5,weapon,ctx),true);
 assert.equal(events.find(e=>e.type==="heal").target,"mage");
});
test("v5 actual arena and raid traces pursue living opposing tanks on both sides",()=>{
 const p=raidBenchmarkRoster(50,["oathkeeper","blademaster","flameweaver","galescourge","lifekeeper","war_dancer","nightblade"]);
 const e=raidBenchmarkRoster(50,["grimwarden","linebreaker","frostweaver","blackbow","wellspring","nightblade","runesage"]);
 const arena=ARENAS.find(a=>a.id==="walled_courtyard");
 const r=resolveTeamBattle(p,e,seed,arena,{player:50,enemy:50,groupCombatRules:5});
 const check=(r,players,enemies)=>{
  const roster=Object.fromEntries([["player",players],["enemy",enemies]].flatMap(([side,team])=>team.map((a,i)=>[side+":"+i,a])));
  let previous=r.events[0].vitals,checked=0;
  for(const ev of r.events.slice(1)){
   // Dodge records the dodging defender as actor, unlike other strike events.
   const attacker=ev.type==="dodge"?ev.target:ev.actor,defender=ev.type==="dodge"?ev.actor:ev.target;
   const a=roster[attacker],b=roster[defender];
   if(a&&b&&attacker.split(":")[0]!==defender.split(":")[0]&&["hit","finisher","miss","dodge","block","parry","approach","retreat"].includes(ev.type)){
    const side=defender.split(":")[0];
    if(Object.entries(roster).some(([id,x])=>id.startsWith(side+":")&&x.role==="tank"&&previous[id].hp>0)){
     assert.equal(b.role,"tank",ev.type+" "+ev.actor+" -> "+ev.target);checked++;
    }
   }
   previous=ev.vitals;
  }
  assert.ok(checked>0);
 };
 check(r,p,e);const n=resolveRaid(p,50,seed,50,null,0,5);check(n,p,n.enemies);
 assert.deepEqual(n,resolveRaid(p,50,seed,50,null,0,5));
});
test("v5 arena frozen snapshots remain valid and reproducible; v4 raid default unchanged",()=>{
 const s=startGroupSession(maxGroup(),max,50,seed,{rules:5});assert.ok(validGroupSession(s));
 const a=settleGroupSession(s,10000),b=settleGroupSession(JSON.parse(JSON.stringify(s)),10000);
 assert.deepEqual(a,b);
 const p=Object.values(groupSnapshots(maxGroup(),max,4)),old=resolveRaid(p,10,seed,50);
 assert.deepEqual(old,resolveRaid(p,10,seed,50,null,0,4));
});

test("v5 raid aggro max-only diagnostic compares actual v4/v5 outcomes and tankless versus protected groups",()=>{
 const results=[];
 for(const [build,classes] of [["tank_healer",["oathkeeper","flameweaver","galescourge","frostweaver","lifekeeper","blackbow","runesage"]],["no_tank",["blademaster","flameweaver","galescourge","frostweaver","lifekeeper","blackbow","runesage"]],["no_healer",["oathkeeper","flameweaver","galescourge","frostweaver","nightblade","blackbow","runesage"]]]){
  const p=raidBenchmarkRoster(50,classes);
  for(const rules of [4,5])for(const s of [seed,seed+17,seed+31]){
   const r=resolveRaid(p,50,s,50,null,0,rules);
   const damageByRole={},healingByRole={};
   for(const ev of r.events){
    if(ev.target?.startsWith("player:")&&ev.actor?.startsWith("enemy:")&&ev.damage>0){const role=p[Number(ev.target.split(":")[1])].role;damageByRole[role]=(damageByRole[role]??0)+ev.damage;}
    if(ev.type==="heal"&&ev.target?.startsWith("player:")&&ev.healing>0){const role=p[Number(ev.target.split(":")[1])].role;healingByRole[role]=(healingByRole[role]??0)+ev.healing;}
   }
   results.push({build,rules,seed:s,outcome:r.outcome,durationMs:r.durationMs,damageByRole,healingByRole});
  }
 }
 console.log("TANK_AGGRO_RAID_SCREEN "+JSON.stringify(results));
});
