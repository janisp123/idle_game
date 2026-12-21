import test from "node:test";
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {GROUP_IDS,initialBattleGroup,selectGroupClass,groupSnapshots} from "../site/play/battle-group.mjs";
import {GROUP_CLASSES} from "../site/play/battle-group-classes.mjs";
import {GROUP_ARENAS} from "../site/play/arenas.mjs";
import {resolveTeamBattle} from "../site/play/team-combat.mjs";
import {beginRaid,raidResult} from "../site/play/raid-session.mjs";
import {resolveRaid} from "../site/play/raid-encounters.mjs";
import {NEW_TEAM_INSTINCTS} from "../site/play/arena-tactics.mjs";
import {newArenaManager} from "../site/play/arena-manager.mjs";

const now=1800000000000;
const shared={difficulty:0,str:1,dex:1,end:1,skill:10};
const team=(ids)=>ids.reduce((g,id,i)=>{
 const c=GROUP_CLASSES[id];return selectGroupClass(g,GROUP_IDS[i],c.race,c.mainClass,id);
},initialBattleGroup());
const p=["wardchanter","runesage","oathkeeper","lifekeeper","wellspring","longshot","war_dancer"];
const e=["trickblade","blademaster","frostweaver","blackbow","nightblade","war_dancer","grovewarden"];
const players=Object.values(groupSnapshots(team(p),shared,10));
const enemies=Object.values(groupSnapshots(team(e),shared,10));
const terrain=GROUP_ARENAS.find(x=>x.id==="open_field");
const opts={player:15,enemy:15,groupCombatRules:10,classInstincts:true,arenaTactics:1,partyWideBuffs:true,includePartyBuffTimeline:true};
const battle=seed=>resolveTeamBattle(players,enemies,seed,terrain,{...opts,teamInstincts:1});
const actions=(r,id)=>r.events.filter(x=>x.actor===id&&x.round>0);
const attacks=new Set(["hit","finisher","miss","block","parry"]);

test("whole-party support starts immediately, stacks, and does not replace attacking",()=>{
 const r=battle(42);
 const opening=r.events.filter(x=>x.round===0&&["buff","ward"].includes(x.type));
 for(const id of ["player:0","player:1","player:6"]){
  const events=opening.filter(x=>x.actor===id);
  assert.equal(events.length,p.length);
  assert.deepEqual(events.map(x=>x.target).sort(),players.map((_,i)=>"player:"+i));
  assert.ok(actions(r,id).some(x=>attacks.has(x.type)&&x.target?.startsWith("enemy:")));
 }
 assert.ok(r.buffTimeline[0].attack>0&&r.buffTimeline[0].ward>0);
 const openingBuffs=opening.filter(x=>x.target==="player:0"&&x.type==="buff");
 assert.equal(r.buffTimeline[0].attack,Math.round(openingBuffs.reduce((sum,x)=>sum+x.contribution,0)*100));
 assert.equal(openingBuffs.length,2);
 const supportDeath=r.events.find(x=>x.vitals["player:0"].hp===0);
 assert.ok(supportDeath,"fixture must eliminate the ward support");
 const roundsWithSurvivors=r.buffTimeline.filter((_,round)=>round===0||
  Object.entries(r.events.findLast(e=>e.round===round)?.vitals??{}).some(([id,v])=>id.startsWith("player:")&&v.hp>0));
 assert.ok(roundsWithSurvivors.length>supportDeath.round);
 assert.ok(roundsWithSurvivors.every(x=>x.attack>=r.buffTimeline[0].attack&&x.ward>=r.buffTimeline[0].ward));
});
test("healers avoid attacks and group-mend every reachable wounded ally using missing HP",()=>{
 const r=battle(42);
 for(const id of ["player:3","player:4"])
  assert.ok(!actions(r,id).some(x=>attacks.has(x.type)&&x.target?.startsWith("enemy:")));
 const heals=r.events.map((x,i)=>[x,i]).filter(([x])=>x.ability==="instinct_group_mend"&&x.type==="heal");
 assert.ok(heals.length>=2);
 for(const [x,i] of heals){
  const before=r.events[i-1].vitals[x.target],after=x.vitals[x.target],caster=x.vitals[x.actor];
  assert.ok(before.hp>0);
  assert.equal(x.healing,Math.max(1,Math.round((before.maxHP-before.hp)*.20)));
  assert.equal(after.hp,before.hp+x.healing);
  assert.ok(Math.abs(caster.x-after.x)+Math.abs(caster.y-after.y)<=3);
 }
});
test("tanks taunt and ranged fighters use real attacks while maintaining distance",()=>{
 const r=battle(42);
 assert.ok(actions(r,"player:2").some(x=>x.type==="taunt"));
 for(const i of [1,5]){
  const list=actions(r,"player:"+i);
  assert.ok(list.some(x=>attacks.has(x.type)&&x.target?.startsWith("enemy:")));
 }
 assert.ok(r.events.some(x=>x.type==="retreat"&&x.tactic==="maintain_range"));
});
test("new Raid Boss attempts freeze team instincts while old attempts still replay exactly",()=>{
 const state={...newArenaManager(now),battleGroup:team(p)};
 const active=beginRaid(state,10,42).raidRun;
 const old=resolveRaid(Object.values(groupSnapshots(team(p),shared,5,true,true)),10,42,state.teamwork.level,null,now,5,null,true,true);
 const digest=x=>createHash("sha256").update(JSON.stringify(x.events)).digest("hex");
 const legacy={...active,version:1,frozen:{...active.frozen},durationMs:old.durationMs};
 delete legacy.frozen.fightTiming;delete legacy.frozen.teamFocus;delete legacy.frozen.teamInstincts;delete legacy.frozen.arenaTactics;
 const pristine="d090bc0a2cf9d9a037d8f368a52af0a2331cb60b1e3dde4065dcb76685bfe988";
 assert.equal(digest(old),pristine);
 assert.equal(digest(raidResult(JSON.parse(JSON.stringify(legacy)))),pristine);
 assert.equal(active.frozen.teamInstincts,NEW_TEAM_INSTINCTS);
 const result=raidResult(JSON.parse(JSON.stringify(active)));
 assert.equal(result.durationMs,active.durationMs);
 assert.equal(result.events.some(x=>x.round===0&&x.ability==="sheltering_song"),Boolean(NEW_TEAM_INSTINCTS));
});
test("group healing affects every hurt ally in clear range but does not pass through solid terrain",async()=>{
 const {tryGroupMend}=await import("../site/play/class-ability-policy.mjs");
 const unit=(id,x,y,hp=50)=>({id,x,y,hp,maxHP:100,side:"player"});
 const caster={...unit("healer",4,1),role:"healer",classId:"lifekeeper",groupCombatRules:10,classLevel:1,recovery:0};
 const eligible=[caster,unit("one",4,2),unit("two",3,1),unit("three",3,2),unit("four",4,3)];
 eligible[4].groupCombatRules=10;
 eligible[4].controlEffects={antiheal:10};
 eligible[4].controlStrength={antiheal:.8};
 const excluded=[unit("blocked",7,1),unit("outside",0,1),unit("full",3,0,100),unit("dead",4,0,0)];
 const events=[];
 assert.equal(tryGroupMend(caster,[...eligible,...excluded],{id:"dense_forest",width:12,height:7},1,(a,b,kind,x)=>events.push([a.id,b.id,kind,x.healing])),true);
 assert.deepEqual(events,eligible.map((x,i)=>["healer",x.id,"heal",i===4?7:10]));
 assert.deepEqual(excluded.map(x=>x.hp),[50,50,100,0]);
});

test("marked saves load on current assets, are rejected by old assets, and finish correctly on the bridge",{skip:!NEW_TEAM_INSTINCTS},async()=>{
 const {newArenaManager,readArenaManager,settleArenaLive}=await import("../site/play/arena-manager.mjs");
 const {beginTower,resolveTower}=await import("../site/play/endless-tower.mjs");
 const {groupCombatAtTime}=await import("../site/play/battle-group-timeline.mjs");
 const arena=newArenaManager(now,true);
 const full={...newArenaManager(now),battleGroup:team(p)};
 const raid=beginRaid(full,10,42),tower=beginTower(full);
 const marked=[arena,raid,tower].map(x=>JSON.stringify(x));
 for(const item of marked)assert.ok(readArenaManager(item));
 if(process.env.VIGIL_PREVIOUS_ASSETS){
  const prior=await import(process.env.VIGIL_PREVIOUS_ASSETS+"/site/play/arena-manager.mjs");
  for(const item of marked)assert.equal(prior.readArenaManager(item),null);
  assert.ok(prior.readArenaManager(JSON.stringify(full)),"prior bundle must recognize the unmarked control");
 }
 if(process.env.VIGIL_BRIDGE_ASSETS){
  const base=process.env.VIGIL_BRIDGE_ASSETS+"/site/play/", old=await import(base+"arena-manager.mjs"),
   bRaid=await import(base+"raid-session.mjs"),bTower=await import(base+"endless-tower.mjs"),bTimeline=await import(base+"battle-group-timeline.mjs");
  const [a,r,t]=marked.map(old.readArenaManager);
  assert.ok(a&&r&&t);
  assert.deepEqual(bTimeline.groupCombatAtTime(a.combatSession),groupCombatAtTime(arena.combatSession));
  assert.deepEqual(bRaid.raidResult(r.raidRun),raidResult(raid.raidRun));
  assert.deepEqual(bTower.resolveTower(t.tower.run),resolveTower(tower.tower.run));
  const resumed=old.settleArenaLive(a,now+10000,()=>.5).state;
  assert.equal(resumed.combatSession.prizeCursor,1);
  assert.equal(resumed.combatSession.teamInstincts,undefined);
  assert.equal(old.newArenaManager(now,true).combatSession.teamInstincts,undefined);
  assert.equal(bRaid.beginRaid(full,10,42).raidRun.frozen.teamInstincts,undefined);
  assert.equal(bTower.beginTower(full).tower.run.frozen.teamInstincts,undefined);
 }
});
test("an enemy healer does not distract a tank from a reachable damage dealer",async()=>{
 const {instinctTauntTargets,instinctThreat}=await import("../site/play/arena-tactics.mjs");
 const open={id:"open_field",width:12,height:7};
 const tank={id:"tank",role:"tank",x:4,y:3},ward={id:"ward",role:"healer",x:4,y:4};
 const healer={id:"enemy-healer",role:"healer",x:5,y:4,targetId:"ward",ranged:true};
 const archer={id:"enemy-archer",role:"ranged",x:7,y:3,ranged:true};
 const weapon=a=>({ranged:Boolean(a.ranged)});
 assert.equal(instinctThreat(healer,ward,open,weapon),0);
 assert.deepEqual(instinctTauntTargets(tank,[healer,archer],[ward],open,1,weapon),[archer]);
 assert.deepEqual(instinctTauntTargets(tank,[healer],[ward],open,1,weapon),[]);
});
