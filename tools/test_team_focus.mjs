import test from "node:test";
import assert from "node:assert/strict";
import {chooseTeamFocus,planningWindow} from "../site/play/team-focus.mjs";

const own={id:"player:0",role:"melee",classId:"blademaster",hp:100};
const priest={id:"enemy:2",role:"healer",armour:"padded",hp:80};
const boss={id:"enemy:0",role:"boss",boss:true,hp:10000};
const minion={id:"enemy:3",role:"ranged",threat:80,hp:110};
const low={id:"enemy:1",role:"melee",threat:30,hp:100};
const opts={route:()=>2,threat:x=>x.threat??0};
test("shared focus chooses healer, greatest damage threat, and boss last",()=>{
 const foes=[boss,minion,low,priest];
 assert.equal(chooseTeamFocus(own,foes,opts),priest);
 assert.equal(chooseTeamFocus(own,foes.map(x=>x===priest?{...x,hp:0}:x),opts),minion);
 assert.equal(chooseTeamFocus(own,[boss],opts),boss);
});
test("assassins flank robe targets before other non-healers; impassable focus does not stall the fighter",()=>{
 const assassin={...own,classId:"nightblade"};
 const cloth={id:"enemy:4",role:"mage",armour:"padded",threat:45,hp:100};
 assert.equal(chooseTeamFocus(assassin,[boss,minion,cloth,priest],{...opts,route:x=>x===priest?Infinity:2}),cloth);
 assert.equal(chooseTeamFocus(assassin,[boss,priest],{...opts,route:x=>x===priest?Infinity:0}),boss);
});
test("an active taunt takes priority; either side uses the same policy",()=>{
 assert.equal(chooseTeamFocus({...own,tauntBy:boss.id},[priest,boss],opts),boss);
 const flip=x=>({...x,id:x.id.replace("player","temp").replace("enemy","player").replace("temp","enemy")});
 assert.equal(chooseTeamFocus(flip(own),[boss,priest].map(flip),opts).role,"healer");
});
test("five seconds are added, not subtracted from combat; old fights have no extra phase",()=>{
 assert.deepEqual(planningWindow(4999,10000,true),{planning:true,planningProgress:.9998,combatElapsedMs:0,totalMs:15000});
 assert.deepEqual(planningWindow(5000,10000,true),{planning:false,planningProgress:1,combatElapsedMs:0,totalMs:15000});
 assert.deepEqual(planningWindow(15000,10000,true),{planning:false,planningProgress:1,combatElapsedMs:10000,totalMs:15000});
 assert.deepEqual(planningWindow(200,10000,false),{planning:false,planningProgress:1,combatElapsedMs:200,totalMs:10000});
});

test("the actual resolver can focus the reachable healer on each side before attacking the front line",async()=>{
 const {GROUP_IDS,initialBattleGroup,selectGroupClass,groupSnapshots}=await import("../site/play/battle-group.mjs");
 const {GROUP_CLASSES}=await import("../site/play/battle-group-classes.mjs");
 const {resolveTeamBattle}=await import("../site/play/team-combat.mjs");
 const {GROUP_ARENAS}=await import("../site/play/arenas.mjs");
 const lineup=["longshot","nightblade","lifekeeper","gravebinder","blackbow","war_dancer","hexchief"];
 const group=lineup.reduce((g,id,i)=>{const c=GROUP_CLASSES[id];return selectGroupClass(g,GROUP_IDS[i],c.race,c.mainClass,id);},initialBattleGroup());
 const roster=Object.values(groupSnapshots(group,{difficulty:0,str:1,dex:1,end:1,skill:10},10));
 const terrain=GROUP_ARENAS.find(x=>x.id==="open_field");
 const r=resolveTeamBattle(roster,roster,42,terrain,{player:15,enemy:15,groupCombatRules:10,classInstincts:true,arenaTactics:2,teamInstincts:1,teamFocus:1});
 const strikes=new Set(["hit","finisher","miss","block","parry"]);
 for(const [side,other] of [["player","enemy"],["enemy","player"]]){
  const first=r.events.find(x=>strikes.has(x.type)&&x.actor?.startsWith(side+":")&&x.target?.startsWith(other+":"));
  assert.equal(first?.target,other+":2");
 }
});

// Exact pre-change focused shape. Never infer the historical clock from a new fight.
function legacyClock(frozen){
 const {fightTiming,...old}=frozen;
 return {...old,arenaTactics:3};
}

test("legacy focused Arena saves add five seconds once per fight, including offline catch-up",async()=>{
 const {initialBattleGroup}=await import("../site/play/battle-group.mjs");
 const {startGroupSession,settleGroupSession,groupCombatAtTime,validGroupSession}=await import("../site/play/battle-group-timeline.mjs");
 const {teamBoutMs}=await import("../site/play/team-timeline.mjs");
 const group=initialBattleGroup(),shared={difficulty:0,str:1,dex:1,end:1,skill:10};
 const legacy=startGroupSession(group,shared,10,42,{rules:10,classInstincts:true,teamInstincts:1});
 const fresh=legacyClock(startGroupSession(group,shared,10,42,{rules:10,classInstincts:true,teamInstincts:1,teamFocus:1}));
 assert.equal(teamBoutMs(legacy),10000);
 assert.equal(teamBoutMs(fresh),15000);
 assert.equal(groupCombatAtTime(fresh,4999).planning,true);
 assert.equal(groupCombatAtTime(fresh,5000).planning,false);
 const first=settleGroupSession(fresh,4999),save=JSON.parse(JSON.stringify(first.session));
 assert.ok(validGroupSession(save));
 assert.equal(first.downtimeMs,4999);
 assert.equal(first.bouts,0);
 const end=settleGroupSession(save,10001);
 assert.equal(end.bouts,1);
 assert.equal(end.session.prizeCursor,1);
 assert.equal(settleGroupSession(end.session,0).bouts,0);
 const later=settleGroupSession(fresh,34999);
 assert.equal(later.bouts,2);
 assert.equal(later.downtimeMs>=14999,true);
 assert.equal(settleGroupSession(legacy,14999).bouts,1);
});

test("legacy focused raid and Tower saves retain their five seconds across reload",async()=>{
 const {newArenaManager,readArenaManager}=await import("../site/play/arena-manager.mjs");
 const {beginRaid,advanceRaid,raidAttemptMs}=await import("../site/play/raid-session.mjs");
 const {beginTower,advanceTower,towerAttemptMs,TOWER_ATTEMPT_MS}=await import("../site/play/endless-tower.mjs");
 const now=1800000000000;
 const initial=newArenaManager(now);
 const run=beginRaid(initial,10,42,1),r=run.raidRun;
 r.frozen=legacyClock(r.frozen);
 const reload=readArenaManager(JSON.stringify(run));
 assert.equal(raidAttemptMs(r),r.durationMs+5000);
 assert.equal(advanceRaid(reload,now+r.durationMs).finished,null);
 assert.equal(advanceRaid(reload,now+raidAttemptMs(r)).finished.finishedAtMs,now+raidAttemptMs(r));
 const saved=beginTower(initial,false,1);
 saved.tower.run.frozen=legacyClock(saved.tower.run.frozen);
 const tower=readArenaManager(JSON.stringify(saved));
 assert.equal(towerAttemptMs(tower.tower.run),TOWER_ATTEMPT_MS+5000);
 assert.equal(advanceTower(tower,now+TOWER_ATTEMPT_MS).finished,null);
 assert.equal(advanceTower(tower,now+towerAttemptMs(tower.tower.run)).finished.finishedAtMs,now+towerAttemptMs(tower.tower.run));
});
