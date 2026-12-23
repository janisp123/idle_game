import "./test_recruit_prices.mjs";
import "./test_support_auras.mjs";
import {groupBoutMs} from "../site/play/battle-group-timing.mjs";
import {freezeTeamFocus,NEW_TEAM_FOCUS} from "../site/play/team-focus.mjs";
import test from "node:test";
import assert from "node:assert/strict";
import {newArenaManager,newBattleGroupManager,enableArenaOnly,readManagerGame,settleManagerLive,settleManagerOffline,enterManagerGame,assignManagerWork,chooseManagerGroupClass} from "../site/play/manager-lanes.mjs";
import {xpToNextLevel} from "../site/play/engine.mjs";
import {enterArena, enterArenaWithoutTestClan, readArenaManager, retireTestClan, settleArenaLive, startArenaRaid} from "../site/play/arena-manager.mjs";
import {groupCoinRatio,groupCombatAtTime} from "../site/play/battle-group-timeline.mjs";
import {setupWorldBoss} from "../site/play/world-boss-view.mjs";
const now=2026112700,rand=()=>.5;
const noWork=s=>{assert.equal(s.arenaOnly,true);assert.equal(s.managerWork,undefined);assert.equal(s.overlapParity,undefined);assert.ok(Object.values(s.items).every(v=>v===0));};
test("new arena-only game earns only fighting effort, experience and actual prizes",()=>{
 let s=newArenaManager(now);noWork(s);
 let n=s;
 for(let t=now+5000;t<=now+2*groupBoutMs(freezeTeamFocus(NEW_TEAM_FOCUS));t+=5000)n=settleManagerLive(n,t,rand).state;
 noWork(n);
 assert.equal(n.combatSession.prizeCursor,2);
 assert.ok(n.skills.fighting.xp>0);assert.equal(n.skills.hunting.xp,0);
 assert.deepEqual(n.attributeEffort,s.attributeEffort);
 assert.deepEqual(n.attributeEffortActive,s.attributeEffortActive);
 assert.equal(n.combatSession.groupCombatRules,10);
 for(const m of Object.values(n.battleGroup)){const p=m.classes[m.selected];const total=Object.values(p.attributeEffort).reduce((a,b)=>a+b,0);assert.ok(total>0&&total<=20000*100);assert.deepEqual(p.attributeEffort,p.attributeEffortActive);}
 assert.ok(Object.values(n.combatSession.players).every(p=>p.attributes&&p.skill===p.classLevel));
 assert.deepEqual(readManagerGame(JSON.stringify(n)),n);
 assert.throws(()=>assignManagerWork(n,"mining"),/retired/);
});
test("party buff rules start at the next bout boundary, not during frozen catch-up",()=>{
 const active=settleManagerLive(newArenaManager(now),now+5000,rand).state;
 const old=structuredClone(active);
 delete old.combatSession.partyWideBuffs;
 assert.ok(readManagerGame(JSON.stringify(old)));
 const mid=settleManagerLive(old,now+6000,rand).state;
 assert.equal(mid.combatSession.partyWideBuffs,undefined);
 assert.equal(settleManagerOffline(old,now+9000,rand).state.combatSession.partyWideBuffs,undefined);
 const next=settleManagerLive(mid,now+groupBoutMs(old.combatSession)+1,rand).state;
 assert.equal(next.combatSession.partyWideBuffs,true);
 assert.deepEqual(readManagerGame(JSON.stringify(next)),next);
});
test("migration preserves frozen bout, coins, earned stats, gear, analytics and historical skill levels; no resource conversion",()=>{
 let old=settleManagerLive(newBattleGroupManager(now),now+5000,rand).state;
 old={...old,coins:1234,items:{...old.items,hide:99},skills:{...old.skills,hunting:{level:9,xp:xpToNextLevel(9)}}};
 const s=enableArenaOnly(old);noWork(s);
 for(const k of ["coins","attributeEffort","skills","battleGroup","combatSession","groupAnalytics"])assert.deepEqual(s[k],old[k],k);
 assert.deepEqual(enableArenaOnly(s),s);
 const a=enterManagerGame(s,now+20000,rand).state;noWork(a);
 assert.deepEqual(a.skills.hunting,old.skills.hunting);
 assert.equal(a.combatSession.prizeCursor,2);assert.ok(readManagerGame(JSON.stringify(a)));
});
test("offline cap freezes earned rewards, no noncombat catch-up and automatic fighting claim",()=>{
 const s=newArenaManager(now),a=settleManagerOffline(s,now+86400000,rand).state;noWork(a);
 assert.equal(a.skills.fighting.xp,xpToNextLevel(a.skills.fighting.level));
 assert.equal(a.skills.hunting.xp,0);assert.ok(a.combatSession.prizeCursor>0);
 const b=enterManagerGame(a,a.settledAtMs,rand).state;noWork(b);
 assert.equal(b.skills.fighting.level,a.skills.fighting.level+1);
 assert.equal(b.combatSession.prizeCursor,a.combatSession.prizeCursor);
 const c=chooseManagerGroupClass(b,"member1","human","Rogue","trickblade",b.settledAtMs,rand).state;noWork(c);assert.ok(readManagerGame(JSON.stringify(c)));
});

test("public arena adapter migrates old saves and refuses legacy work settlement",()=>{const old=newBattleGroupManager(now);assert.throws(()=>settleArenaLive(old,now+10000,rand),/arena-only/);const s=readArenaManager(JSON.stringify(old));noWork(s);const n=enterArena(s,now+2*groupBoutMs(freezeTeamFocus(NEW_TEAM_FOCUS)),rand).state;noWork(n);assert.equal(n.skills.hunting.xp,0);assert.equal(n.combatSession.prizeCursor,2);});

import {RAID_BUFF_MS,raidBonus,raidVictoryBuff} from "../site/play/raid-rules.mjs";
import {raidResult,raidAttemptMs} from "../site/play/raid-session.mjs";
import {alphaMaxStats} from "../site/play/alpha-tools.mjs";
import {GROUP_IDS,awardGroupPractice,groupSnapshots,initialBattleGroup,selectGroupClass,upgradeBattleGroup} from "../site/play/battle-group.mjs";
import {GROUP_CLASSES} from "../site/play/battle-group-classes.mjs";
import {WEAPON_PIECES} from "../site/play/armour.mjs";
import {fighter} from "../site/play/physical-actions.mjs";
import {classWeapon} from "../site/play/battle-group-actions.mjs";
import {startGroupSession} from "../site/play/battle-group-timeline.mjs";
import {RAID_CATALOG} from "../site/play/raid-rules.mjs";
test("raid pause, persisted frozen attempt, completion once, and resumed arena",()=>{
 let s=newArenaManager(now);s=alphaMaxStats(s,"none",now,rand).state;s={...s,battleGroup:upgradeBattleGroup(s.battleGroup,100000000,52).group};
 s={...s,tower:{version:1,highest:10,legacyAccess:0,run:null,last:null}};
 const out=startArenaRaid(s,10,now,rand),run=out.state.raidRun,end=run.startedAtMs+raidAttemptMs(run),r=raidResult(run);
 assert.ok(run);assert.deepEqual(startArenaRaid(out.state,20,now,rand).state,out.state);
 const mid=settleArenaLive(out.state,now+Math.floor(run.durationMs/2),rand).state;
 assert.deepEqual(mid.combatSession,out.state.combatSession);assert.equal(mid.coins,out.state.coins);
 assert.deepEqual(mid.battleGroup,out.state.battleGroup);
 const restored=readArenaManager(JSON.stringify(mid));assert.deepEqual(restored,mid);
 const finish=enterArena(restored,end,rand);assert.equal(finish.state.raidRun,null);assert.equal(finish.raidFinished.outcome,r.outcome);
 assert.equal(finish.raidFinished.coins,r.outcome==="victory"?RAID_CATALOG[10].coins:0);
 assert.equal(finish.state.coins,mid.coins+finish.raidFinished.coins);
 if(r.outcome==="victory")assert.equal(finish.state.raidBuff.expiresAtMs,end+RAID_BUFF_MS);
 const replay=enterArena(readArenaManager(JSON.stringify(finish.state)),end,rand);assert.equal(replay.raidFinished,undefined);assert.equal(replay.state.coins,finish.state.coins);
 const later=enterArena(replay.state,end+20000,rand).state;assert.ok(later.combatSession.prizeCursor>(finish.state.combatSession?.prizeCursor??0));
});
test("active raid blessing multiplies actual fighting XP and frozen combat bonus expires",()=>{
 const s=newArenaManager(now),base={...s,skills:{...s.skills,fighting:{level:30,xp:0}}};
 // Isolate XP from any change in combat downtime and use multiple reward cycles.
 const xpOnly={...base,raidBuff:raidVictoryBuff(null,10,now)},end=now+100000;
 const a=settleManagerOffline(base,end,rand).state,x=settleManagerOffline(xpOnly,end,rand).state;
 assert.ok(a.skills.fighting.xp>0);assert.ok(x.skills.fighting.xp>a.skills.fighting.xp);
 assert.equal(x.coins,a.coins);assert.deepEqual(x.groupAnalytics,a.groupAnalytics);
 const boosted={...base,raidBuff:raidVictoryBuff(null,50,now)},b=settleManagerOffline(boosted,end,rand).state;
 assert.deepEqual(b.combatSession.raidBonus,{damage:.1,defence:.1});
 assert.deepEqual(readArenaManager(JSON.stringify(b)).raidBuff,b.raidBuff);
 const expired={...b,raidBuff:{level:50,expiresAtMs:end+1000}};
 const c=settleManagerOffline(expired,end+20000,rand).state;assert.equal(c.combatSession.raidBonus,undefined);
 assert.equal(raidBonus(c.raidBuff,c.settledAtMs).xp,0);
});

import "./test_range_geometry_v6.mjs";

import "./test_interlude_control_v7.mjs";

import "./test_eight_arenas_v8.mjs";

import "./test_class_mastery_v9.mjs";

import "./test_elimination_v10.mjs";

import "./test_arena_preferences.mjs";

import "./test_alpha_clan.mjs";

import "./test_clan_progression.mjs";

import "./test_endless_tower.mjs";
import "./test_fight_timing.mjs";

import "./test_recruitment.mjs";

test("magical classes equip one graded two-handed staff while physical classes keep their weapons", () => {
 const casters=["flameweaver","gravebinder","beastcaller","lifekeeper","runesage","frostweaver","spiritcaller","wellspring","galescourge","shadebinder","bloodsage","hexchief","warcaller"];
 assert.deepEqual(Object.keys(GROUP_CLASSES).filter(id=>GROUP_CLASSES[id].loadout==="staff"),casters);
 assert.equal(WEAPON_PIECES.staff.length,1);
 assert.equal(GROUP_CLASSES.forgecaller.loadout,"hammer");
 assert.equal(GROUP_CLASSES.longshot.loadout,"bow");
 const shared={str:1,dex:1,end:1,skill:1,difficulty:0};
 for(const id of casters){
  const c=GROUP_CLASSES[id],g=selectGroupClass(initialBattleGroup(),GROUP_IDS[0],c.race,c.mainClass,id);
  const snapshot=groupSnapshots(g,shared,10).member1;
  assert.equal(c.weaponLabel,"Two-handed staff");
  assert.equal(snapshot.condition.weapon.itemId,"staff");
  assert.equal(snapshot.condition.shield,null);
  assert.equal(fighter(snapshot,"player").arrows,0);
  assert.equal(classWeapon(snapshot).type,"magic");
 }
});

test("loading and settling an old caster save transfers only that class's earned weapon and practice", () => {
 const shared={str:1,dex:1,end:1,skill:1,difficulty:0};
 const state=newArenaManager(now),group=structuredClone(state.battleGroup),p=group.member4.classes.flameweaver;
 const earned={grade:3,quality:"fine"};
 p.equipment={bow:earned};
 delete p.expertise.staff;delete p.expertiseActive.staff;
 p.expertise.bow=123456;p.expertiseActive.bow=100000;
 const frozen=startGroupSession(group,shared,1,123,{rules:10,staffEquipment:false});
 const save={...state,battleGroup:group,combatSession:frozen,coins:9876};
 const loaded=readArenaManager(JSON.stringify(save));
 assert.ok(loaded);
 assert.equal(loaded.coins,9876);
 assert.deepEqual(loaded.combatSession,frozen);
 assert.deepEqual(loaded.battleGroup.member3,group.member3);
 const caster=loaded.battleGroup.member4.classes.flameweaver;
 assert.deepEqual(caster.equipment,{staff:earned});
 assert.equal(caster.expertise.staff,123456);
 assert.equal(caster.expertiseActive.staff,100000);
 assert.equal(caster.expertise.bow,0);
 assert.deepEqual(readArenaManager(JSON.stringify(loaded)),loaded);
 const effort=Object.fromEntries(GROUP_IDS.map(id=>[id,id==="member4"?100:0]));
 const practiced=awardGroupPractice(loaded.battleGroup,frozen.players,effort);
 assert.equal(practiced.member4.classes.flameweaver.expertise.staff,123856);
 assert.equal(practiced.member4.classes.flameweaver.expertiseActive.staff,100000);
 assert.equal(frozen.players.member4.loadout,"bow");
 assert.equal(startGroupSession(practiced,shared,1,123,{rules:10}).players.member4.loadout,"staff");
});

test("staff-era saves use a new manager version even if the roster has no magical caster", () => {
 const previous=newArenaManager(now,true);
 previous.managerVersion=4;
 delete previous.combatSession.staffEquipment;
 delete previous.combatSession.classKitRevision;
 delete previous.combatSession.arenaLayoutRevision;
 if(previous.combatSession.teamFocus){
  delete previous.combatSession.teamFocus;delete previous.combatSession.fightTiming;
  previous.combatSession.arenaTactics=2;
 }
 const loaded=readArenaManager(previous);
 assert.ok(loaded);
 assert.equal(loaded.managerVersion,5);
 assert.deepEqual(loaded.combatSession,previous.combatSession);
 const next=settleArenaLive(loaded,now+1000,rand,now+1000).state;
 assert.equal(next.managerVersion,5);
 assert.equal(next.combatSession.staffEquipment,true);
 assert.equal(next.combatSession.players.member1.loadout,"sword_shield");
 const readBack=readArenaManager(JSON.stringify(next));
 assert.deepEqual(readBack,next);
});

test("a running arena bout retains its original caster gear until the next live bout", () => {
 const state=newArenaManager(now);
 const shared={str:1,dex:1,end:1,skill:1,difficulty:0};
 const frozen={...startGroupSession(state.battleGroup,shared,1,123,{rules:10,staffEquipment:false}),elapsedMs:1000};
 const loaded=readArenaManager({...state,combatSession:frozen});
 const beforeBoundary=settleArenaLive(loaded,now+8000,rand,now+8000).state;
 assert.deepEqual(beforeBoundary.combatSession.players,frozen.players);
 assert.equal(beforeBoundary.combatSession.staffEquipment,undefined);
 const out=settleArenaLive(beforeBoundary,now+9000,rand,now+9000),afterBoundary=out.state;
 assert.equal(out.reports.reduce((count,r)=>count+(r.arena?.bouts??0),0),1);
 assert.equal(afterBoundary.combatSession.prizeCursor,NEW_TEAM_FOCUS?0:1);
 assert.equal(afterBoundary.combatSession.staffEquipment,true);
 assert.equal(afterBoundary.combatSession.players.member4.loadout,"staff");
});

test("public arena retires only the local test clan and stops its deductions",()=>{
 const fresh=newArenaManager(now,true);
 assert.equal(enterArenaWithoutTestClan(fresh,now,rand).state.alphaClan,undefined);
 const legacy=enterArena(fresh,now,rand).state;
 const snapshot={bank:1,combat:{hp:0,defence:0,damage:0,accuracy:0,healing:0}};
 const old={...legacy,coins:42,alphaClan:{...legacy.alphaClan,treasury:17,donated:17},
   combatSession:{...legacy.combatSession,clanSnapshot:snapshot,coinRemainder:200}};
 const retired=retireTestClan(old);
 assert.equal(retired.alphaClan,undefined);
 assert.equal(retired.combatSession.clanSnapshot,undefined);
 assert.equal(retired.combatSession.coinRemainder,Math.floor(200*groupCoinRatio(retired.combatSession)/groupCoinRatio(old.combatSession)));
 assert.deepEqual(retired.retiredTestClan,old.alphaClan);
 assert.equal(retired.coins,old.coins);
 assert.deepEqual(retired.skills,old.skills);
 assert.deepEqual(retired.battleGroup,old.battleGroup);
 const reload=readArenaManager(JSON.stringify(retired));
 assert.ok(reload,"a retired save remains readable");
 assert.deepEqual(reload.retiredTestClan,old.alphaClan);
 const offline=enterArenaWithoutTestClan(reload,now+60000,rand);
 const live=settleArenaLive(offline.state,now+62000,rand);
 for(const result of [offline,live]){
   assert.equal(result.state.alphaClan,undefined);
   assert.deepEqual(result.state.retiredTestClan,old.alphaClan);
   assert.ok(result.reports.every(report=>!report.clanDonation));
 }
});

test("public Arena stops assembling analytics and replay ranges but preserves historical save fields",async()=>{
 const {settleGroupSession}=await import("../site/play/battle-group-timeline.mjs");
 const {accumulateGroupAnalytics}=await import("../site/play/battle-group-analytics.mjs");
 const s=newArenaManager(now,true),elapsed=2*groupBoutMs(s.combatSession),reference=settleGroupSession(s.combatSession,elapsed);
 s.groupAnalytics=accumulateGroupAnalytics(s.groupAnalytics,[reference.analytics]);
 const cache=new Map(),quiet=settleGroupSession(s.combatSession,elapsed,cache,false);
 const {analytics,...outcomes}=reference;
 assert.deepEqual(quiet,outcomes);
 const again=settleGroupSession(s.combatSession,elapsed,cache);
 assert.deepEqual(again,reference);
 const out=settleManagerLive(s,now+elapsed,rand);
 assert.deepEqual(out.state.groupAnalytics,s.groupAnalytics);
 assert.deepEqual(out.state.battleAnalytics,s.battleAnalytics);
 assert.equal(out.state.combatSession.prizeCursor,2);
 assert.ok(out.reports.every(r=>!r.arena?.groupAnalytics&&!r.arena?.analytics));
 assert.ok(out.reports.every(r=>!r.arena?.fightRanges));
 assert.equal(out.reports.reduce((n,r)=>n+(r.arena?.bouts??0),0),2);
 assert.deepEqual(readArenaManager(JSON.stringify(out.state)),out.state);
});

test("frozen legacy stance finishes unchanged; new bouts do not train stances",()=>{
 const start=settleArenaLive(newArenaManager(now,true),now+3000,rand).state;
 const old=structuredClone(start);
 delete old.combatSession.classInstincts;
 delete old.combatSession.classKitRevision;
 delete old.combatSession.arenaLayoutRevision;
 delete old.combatSession.teamInstincts;delete old.combatSession.teamFocus;delete old.combatSession.fightTiming;old.combatSession.arenaTactics=1;
 const halfway=settleArenaLive(old,now+5000,rand).state;
 assert.equal(halfway.combatSession.classInstincts,undefined);
 assert.deepEqual(halfway.combatSession.players,old.combatSession.players);
 const boundary=settleArenaLive(halfway,now+10000,rand).state;
 assert.equal(boundary.combatSession.classInstincts,true);
 const after=settleArenaLive(boundary,now+20000,rand).state;
 assert.deepEqual(after.battleGroup.member1.stances,boundary.battleGroup.member1.stances);
 assert.ok(readArenaManager(JSON.stringify(after)));
 const neutral=after.combatSession,opposite=structuredClone(neutral);
 opposite.players.member1.tactic="aggressive";opposite.players.member1.tacticLevel=50;
 // Use a full-level legacy roster for the control if the early gate applies.
 if(opposite.players.member1.recruitLevel<5)opposite.players.member1.recruitLevel=5;
 const baseline=structuredClone(opposite);
 baseline.players.member1.tactic="defensive";baseline.players.member1.tacticLevel=1;
 assert.deepEqual(groupCombatAtTime(opposite).events,groupCombatAtTime(baseline).events);
});

function queenAntView(t,replies){
 const button=()=>({addEventListener(name,fn){this[name]=fn;}});
 const status={},attack=button(),replay=button(),back=button(),result={setAttribute(k,v){this[k]=v;}};
 const nodes={Status:status,Attack:attack,Replay:replay,Health:{},Note:{}};
 const panel={...button(),open:true,querySelector:key=>nodes[key.slice("#worldBoss".length)]};
 const heading={ownerDocument:{createElement:()=>result},after(){},focus(){},scrollIntoView(){},
  closest:()=>({querySelector:()=>({focus(){}})})};
 const calls=[],frames=[];
 let callback;
 const original={requestAnimationFrame:globalThis.requestAnimationFrame,cancelAnimationFrame:globalThis.cancelAnimationFrame};
 t.after(()=>{for(const [k,v] of Object.entries(original))if(v===undefined)delete globalThis[k];else globalThis[k]=v;});
 globalThis.requestAnimationFrame=fn=>{callback=fn;return 1;};
 globalThis.cancelAnimationFrame=()=>{callback=null;};
 t.mock.method(globalThis,"fetch",async(url,options)=>{
  calls.push([url,options.method??"GET"]);
  const data=replies.shift();
  if(data instanceof Error)throw data;
  return {ok:true,json:async()=>data};
 });
 const board={open(){},close(){},draw:i=>frames.push(i)};
 const view=setupWorldBoss(panel,{signedIn:true,getParty:()=>["tank"],board,canEnter:()=>true,
  onChange:()=>view.renderControls(),back,heading});
 return {panel,attack,replay,back,status,result,calls,frames,view,
  advance(ts){const fn=callback;callback=null;fn?.(ts);}};
}
const activeAnt={state:"active",hp:100,max_hp:100,attacked_today:false,
 spawn:"queen-ant-alpha-1",context:"session-one",next_reset:"2026-01-01T00:00:00Z"};
for(const [field,value] of [["next_reset","2026-01-02T00:00:00Z"],["spawn","queen-ant-alpha-2"],["context","session-two"]]){
 test("Queen Ant discards a stale replay when another tab has attacked and "+field+" changes",async t=>{
  const hit={...activeAnt,attacked_today:true,hp:90,damage:10,total_damage:10};
  const ui=queenAntView(t,[activeAnt,{...hit,board:{events:[{},{}]}},hit,{...hit,[field]:value}]);
  await ui.panel.toggle();await ui.attack.click();
  await ui.panel.toggle();
  assert.equal(ui.replay.hidden,false);
  assert.equal(ui.view.showing(),true);
  await ui.panel.toggle();
  assert.equal(ui.replay.hidden,true);
  assert.equal(ui.result.textContent,"");
  assert.equal(ui.attack.disabled,true);
  ui.replay.click();ui.advance(300);
  assert.equal(ui.view.showing(),false);assert.deepEqual(ui.frames,[0]);
  assert.deepEqual(ui.calls.map(([,method])=>method),["GET","POST","GET","GET"]);
 });
}
test("Queen Ant replays end explicitly, draw only changed frames and never submit twice",async t=>{
 for(const [boss,player,reason] of [[60,30,/24-round limit/],[0,30,/Queen Ant defeated/],[60,0,/team was defeated/]]){
  const formation=[{id:"player:0",side:"player"},{id:"enemy:0",side:"enemy"}];
  const events=[{}, {}, {vitals:{"player:0":{hp:player},"enemy:0":{hp:boss}}}];
  const hit={...activeAnt,state:boss?"active":"defeated",hp:boss,damage:100-boss,total_damage:100-boss,
   attacked_today:true,next_reset:"2026-01-01T00:00:00Z",board:{formation,events}};
  const ui=queenAntView(t,[activeAnt,hit]);
  await ui.panel.toggle();await ui.attack.click();
  assert.equal(ui.result.role,"status");
  assert.match(ui.result.textContent,/Replaying your attack/);
  for(const time of [0,10,110,140,160,280,400])ui.advance(time);
  assert.deepEqual(ui.frames,[0,1,2]);
  assert.match(ui.result.textContent,reason);
  assert.ok(ui.result.textContent.includes(hit.damage+" damage already applied"));
  ui.replay.click();ui.advance(500);ui.back.click();ui.advance(1000);
  assert.deepEqual(ui.frames,[0,1,2,0]);
  assert.equal(ui.view.blocking(),false);assert.equal(ui.attack.disabled,true);
  assert.deepEqual(ui.calls,[["/api/world-boss/","GET"],["/api/world-boss/","POST"]]);
 }
});
test("Queen Ant keeps failed refresh visible and reconciles uncertain attacks without auto-retry",async t=>{
 const ui=queenAntView(t,[activeAnt,new Error("offline"),activeAnt,new Error("timeout"),{...activeAnt,attacked_today:true,damage:5,total_damage:5,next_reset:"2026-01-01T00:00:00Z"}]);
 await ui.panel.toggle();await ui.panel.toggle();
 assert.match(ui.status.textContent,/Could not load/);assert.equal(ui.attack.disabled,true);
 await ui.panel.toggle();await ui.attack.click();
 assert.match(ui.status.textContent,/Attack not confirmed/);
 assert.equal(ui.view.blocking(),false);assert.equal(ui.attack.disabled,true);
 await ui.attack.click();await ui.panel.toggle();
 assert.equal(ui.attack.disabled,true);
 assert.deepEqual(ui.calls.map(([,method])=>method),["GET","GET","GET","POST","GET"]);
});
