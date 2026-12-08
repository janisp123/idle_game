import test from "node:test";
import assert from "node:assert/strict";
import {BOUT_MS} from "../site/play/combat.mjs";
import {teamCombatAtTime,startTeamSession,settleTeamSession} from "../site/play/team-timeline.mjs";
import {newManagerGame} from "../site/play/manager-lanes.mjs";
import {desiredArenaTeam} from "../site/play/engine.mjs";
import {ARENAS} from "../site/play/arenas.mjs";
import {buildBattlePreview,battlePercentage,battlePreviewKey,committedBattleResult,activePartyBuffLine} from "../site/play/arena-presentation.mjs";
function fixture(seed=73){
 const s=newManagerGame(0),session=startTeamSession(desiredArenaTeam(s),s.teamwork.level,seed);
 return {...s,combatSession:{...session,elapsedMs:BOUT_MS-1000}};
}
test("frozen actual arena, static start stats, no invented enemy tactic, pure presentation",()=>{
 const s=fixture(),session=s.combatSession,raw=JSON.stringify(session),p=buildBattlePreview(session),r=teamCombatAtTime(session);
 assert.equal(p.environment.id,r.terrain.id);assert.ok(ARENAS.some(a=>a.id===p.environment.id));
 assert.equal(p.players.length,2);assert.equal(p.enemies.length,2);
 assert.equal(p.players[0].tactic,"balanced");assert.equal(p.enemies[0].tactic,null);
 for(const [side,roster] of [["player",p.players],["enemy",p.enemies]])for(let i=0;i<2;i++){
  assert.equal(roster[i].hp,r.events[0].vitals[side+":"+i].maxHP);
  assert.equal(roster[i].armour,r.events[0].vitals[side+":"+i].maxArmour);
 }
 assert.equal(battlePercentage(session),99);
 assert.equal(battlePreviewKey(session),battlePreviewKey({...session,elapsedMs:10}));
 assert.equal(battlePercentage({...session,elapsedMs:10}),0);
 assert.equal(JSON.stringify(session),raw);
});
test("only exact committed result and reward reveal frozen roster at 100",()=>{
 for(let seed=0;seed<20;seed++){
  const old=fixture(seed),p=buildBattlePreview(old.combatSession),r=settleTeamSession(old.combatSession,1000);
  const out={state:{...old,combatSession:r.session},reports:[{arena:r}]},actual=committedBattleResult(old,out,p);
  assert.equal(actual.outcome,p.outcome);assert.equal(actual.coins,p.reward);assert.deepEqual(actual.preview,p);
  assert.equal(committedBattleResult(old,{...out,reports:[]},p),null);
  assert.equal(committedBattleResult(null,out,p).preview,null);
  assert.equal(committedBattleResult(old,out,{...p,key:"wrong"}).preview,null);
 }
});
test("aggregated absence reports cannot be assigned to one frozen roster",()=>{
 const old=fixture(),p=buildBattlePreview(old.combatSession),r=settleTeamSession(old.combatSession,BOUT_MS+1000);
 const actual=committedBattleResult(old,{state:{...old,combatSession:r.session},reports:[{arena:r}]},p);
 assert.equal(actual.bouts,2);assert.equal(actual.preview,null);assert.equal(actual.outcome,null);
 assert.equal(actual.coins,r.coins);
});

test("active party buff line follows the frozen round and clears during recovery",()=>{
 const p={recovering:true,buffTimeline:[
  {attack:0,ward:0,tempo:0,spellTempo:0},
  {attack:25,ward:0,tempo:1,spellTempo:0},
  {attack:42,ward:25,tempo:2,spellTempo:1},
  {attack:16,ward:0,tempo:0,spellTempo:0},
 ]};
 assert.equal(activePartyBuffLine(p,0,10000),"None active");
 assert.equal(activePartyBuffLine(p,2500,10000),"Attack +25% max · Attack tempo ×1");
 assert.equal(activePartyBuffLine(p,5000,10000),"Attack +42% max · Ward 25% max · Attack tempo ×2 · Spell tempo ×1");
 assert.equal(activePartyBuffLine(p,7000,10000),"Attack +16% max");
 assert.equal(activePartyBuffLine(p,9000,10000),"None active");
 assert.equal(activePartyBuffLine(p,5000,10000,true),"None active");
 assert.equal(activePartyBuffLine(null,5000,10000),"None active");
});

test("the two parties display distinct active effects and clear at battle end",()=>{
 const p={buffTimeline:[{attack:24,ward:0,tempo:0,spellTempo:0}],
  enemyBuffTimeline:[{attack:0,ward:22,tempo:0,spellTempo:1}]};
 assert.equal(activePartyBuffLine(p,100,10000),"Attack +24% max");
 assert.equal(activePartyBuffLine(p,100,10000,false,"enemy"),"Ward 22% max · Spell tempo ×1");
 assert.equal(activePartyBuffLine(p,100,10000,true,"enemy"),"None active");
});
import {groupCombatAtTime,GROUP_BOUT_MS} from "../site/play/battle-group-timeline.mjs";
import {newArenaManager,enterArenaWithoutTestClan,settleArenaLive} from "../site/play/arena-manager.mjs";
import {recentArenaFights,fightEventText,readArenaFight} from "../site/play/arena-fight-history.mjs";

test("recent arena fights keep the last ten actual completions, including offline",()=>{
 const now=1800000000000,s=newArenaManager(now,true),random=()=>.5;
 const partial=settleArenaLive(s,now+5000,random);
 assert.deepEqual(recentArenaFights([],partial.reports),[]);
 const returned=enterArenaWithoutTestClan(partial.state,now+12*GROUP_BOUT_MS+5000,random);
 const last=recentArenaFights([],returned.reports);
 assert.equal(last.length,10);
 assert.deepEqual(last.map(x=>x.index),[11,10,9,8,7,6,5,4,3,2]);
 const fight=readArenaFight(last[0]),actual=groupCombatAtTime(s.combatSession,11*GROUP_BOUT_MS);
 assert.deepEqual(fight.events.map(({strike,...event})=>event),actual.events);
 assert.equal(fight.outcome,actual.outcome);
});
test("fight text shows the buff caster, recipient, named ability and expiry",()=>{
 const names={"player:0":"Your fighter 1 (Shaman)","player:1":"Your fighter 2 (Knight)"};
 assert.match(fightEventText({round:2,actor:"player:0",target:"player:1",type:"buff",ability:"basic_war_blessing",magnitude:.27,contribution:.16,until:5},names),/Your fighter 1 \(Shaman\).*Your fighter 2 \(Knight\).*War Blessing.*16% from this fighter.*27% total.*round 5/);
});

test("battle details derives winner, formation and damage from the frozen fight",()=>{
 const now=1800000000000,s=newArenaManager(now,true);
 const entry={session:s.combatSession,index:0},fight=readArenaFight(entry);
 const regular=groupCombatAtTime(s.combatSession,0);
 assert.equal(fight.outcome,regular.outcome);
 assert.deepEqual(fight.survivors,regular.survivors);
 assert.deepEqual(fight.events.map(({strike,...event})=>event),regular.events);
 assert.match(fight.explanation,/won|Draw/);
 const first=regular.events[0].vitals;
 for(const f of fight.formation){
  assert.deepEqual([f.x,f.y],[first[f.id].x,first[f.id].y]);
  assert.equal(f.damage,regular.events.filter(e=>e.actor===f.id).reduce((n,e)=>n+e.damage,0));
 }
 const hit=fight.events.find(e=>e.damage>0&&e.strike);
 assert.ok(hit,"report should record actual strike factors");
 assert.match(fightEventText(hit,fight.names,fight.skills),/base impact|blocked|parried|critical/);
});

test("dodge and interception text identifies the original attacker and protected fighter",()=>{
 const names={"player:0":"Your fighter","enemy:0":"Enemy guard","enemy:1":"Enemy caster"};
 assert.match(fightEventText({round:1,type:"dodge",actor:"enemy:0",target:"player:0",move:"thrust"},names),/Enemy guard dodged Your fighter/);
 assert.match(fightEventText({round:1,type:"intercept",actor:"enemy:0",target:"player:0",protected:"enemy:1"},names),/Enemy guard intercepted Your fighter.*protect Enemy caster/);
});

test("visual replay follows real coordinates and distinguishes damage, healing, and movement",async()=>{
 const {arenaReplayFrame}=await import("../site/play/arena-fight-history.mjs");
 assert.equal(typeof arenaReplayFrame,"function","recorded Arena replay frame is available");
 const a={x:1,y:0,hp:20,maxHP:20},b={x:4,y:0,hp:20,maxHP:20},events=[
  {type:"engage",vitals:{"player:0":a,"enemy:0":b}},
  {type:"approach",actor:"enemy:0",vitals:{"player:0":a,"enemy:0":{...b,x:3}}},
  {type:"hit",actor:"enemy:0",target:"player:0",damage:8,vitals:{"player:0":{...a,hp:12},"enemy:0":{...b,x:3}}},
  {type:"heal",actor:"player:0",target:"player:0",healing:5,vitals:{"player:0":{...a,hp:17},"enemy:0":{...b,x:3}}}
 ];
 assert.deepEqual(arenaReplayFrame(events,0).arrows,[]);
 assert.deepEqual(arenaReplayFrame(events,1).arrows,[{kind:"move",from:b,to:events[1].vitals["enemy:0"]}]);
 const hit=arenaReplayFrame(events,2);assert.equal(hit.arrows[0].kind,"damage");assert.equal(hit.arrows[0].amount,8);
 assert.equal(hit.positions["player:0"].hp,12);
 const heal=arenaReplayFrame(events,3);assert.equal(heal.arrows[0].kind,"heal");
 assert.equal(heal.arrows[0].amount,5);assert.equal(heal.positions["player:0"].hp,17);
 assert.equal(arenaReplayFrame(events,999).index,3);
});
