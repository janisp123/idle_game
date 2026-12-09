import test from "node:test";
import {readFileSync} from "node:fs";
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
import {fightEventText,readArenaFight} from "../site/play/arena-fight-history.mjs";

test("the public return credits offline bouts without retaining replay ranges",()=>{
 const now=1800000000000,s=newArenaManager(now,true),random=()=>.5;
 const partial=settleArenaLive(s,now+5000,random);
 const returned=enterArenaWithoutTestClan(partial.state,now+12*GROUP_BOUT_MS+5000,random);
 assert.equal(returned.state.combatSession.prizeCursor,12);
 assert.equal(returned.reports.reduce((n,r)=>n+(r.arena?.bouts??0),0),12);
 assert.ok(returned.reports.every(r=>!r.arena?.fightRanges));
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

test("tactical arena separates obstruction from range and keeps the central lane open",async()=>{
 const {arenaTile,clearArenaLine,inArenaReach,arenaAttackRange}=await import("../site/play/arena-tactics.mjs");
 const forest={width:12,height:7,id:"dense_forest"},marsh={...forest,id:"marshland"};
 const a={x:4,y:1},b={x:7,y:1};
 assert.equal(arenaTile(forest,5,1),"tree");
 assert.equal(clearArenaLine(forest,a,b),false);
 assert.equal(inArenaReach(marsh,a,b,3),true);
 assert.equal(inArenaReach(marsh,a,b,2),false);
 assert.equal(clearArenaLine(forest,{x:4,y:3},{x:7,y:3}),true);
 assert.equal(arenaAttackRange({ranged:false}),1);
 assert.equal(arenaAttackRange({ranged:true}),3);
});

test("new frozen Arena bouts use the two edges; old snapshots still replay under their old rules",()=>{
 const now=1800000000000,s=newArenaManager(now,true),session=s.combatSession;
 const current=groupCombatAtTime(session,0);
 assert.ok(current.arenaMap);
 const {arenaTactics,terrainLayout,...old}=session;
 const prior=groupCombatAtTime(old,0);
 assert.equal(prior.arenaMap,undefined);
 const tiles=Object.entries(current.events[0].vitals);
 assert.equal(Math.min(...tiles.filter(([id])=>id.startsWith("player:")).map(([,v])=>v.x)),0);
 assert.equal(Math.max(...tiles.filter(([id])=>id.startsWith("enemy:")).map(([,v])=>v.x)),current.arenaMap.width-1);
 assert.ok(current.events.some(e=>e.damage>0));
 assert.equal(readArenaFight({session,index:0}).outcome,current.outcome);
});
test("taunts favor two in a 3×3 area, skip immune targets, and prioritize threats singly",async()=>{
 const {arenaTauntTargets,arenaTargetValue}=await import("../site/play/arena-tactics.mjs");
 const map={id:"open_field",width:12,height:7};
 const tank={id:"t",role:"tank",x:4,y:3,hp:100,maxHP:100};
 const foe=(id,x,y,role="melee",hp=100)=>({id,x,y,role,hp,maxHP:100});
 const healer=foe("ally",2,3,"healer");
 const a=foe("a",3,2),b=foe("b",5,4),c=foe("c",2,3);
 assert.deepEqual(arenaTauntTargets(tank,[b,c,a],[healer],map,1).map(e=>e.id),["a","b"]);
 a.tauntImmuneUntil=5;
 assert.deepEqual(arenaTauntTargets(tank,[a,b,c],[healer],map,1).map(e=>e.id),["c"]);
 const mage=foe("caster",5,3,"mage"),enemyTank=foe("enemy-tank",4,4,"tank");
 const attacker=foe("archer",4,3,"ranged"),v=x=>arenaTargetValue(attacker,x,[],[mage,enemyTank],()=>true,0);
 assert.ok(v(mage)>v(enemyTank));
});

test("both sides use legal strikes and heals on every zone's tactical grid",async()=>{
 const {GROUP_ARENAS}=await import("../site/play/arenas.mjs");
 const {arenaGap,inArenaReach,solidArenaTile}=await import("../site/play/arena-tactics.mjs");
 const {initialBattleGroup,groupSnapshots,GROUP_IDS,selectGroupClass}=await import("../site/play/battle-group.mjs");
 const {GROUP_CLASSES}=await import("../site/play/battle-group-classes.mjs");
 const {resolveTeamBattle}=await import("../site/play/team-combat.mjs");
 const group=GROUP_IDS.reduce((g,id,i)=>{
  const c=GROUP_CLASSES[["oathkeeper","nightblade","longshot","flameweaver","lifekeeper","wardchanter","spiritcaller"][i]];
  return selectGroupClass(g,id,c.race,c.mainClass,c.id);
 },initialBattleGroup());
 const roster=Object.values(groupSnapshots(group,{difficulty:5,str:20,dex:20,end:20,skill:30},10));
 const seen=new Set();
 for(const map of GROUP_ARENAS){
  const r=resolveTeamBattle(roster,roster,7231,map,{player:1,enemy:1,groupCombatRules:10,arenaTactics:1,partyWideBuffs:true});
  assert.ok(r.events.some(e=>e.damage>0),map.id+" must permit engagement");
  for(const e of r.events){
   const a=e.vitals[e.actor],b=e.vitals[e.target];
   seen.add(e.type);
   if(e.type==="engage")for(const v of Object.values(e.vitals))assert.equal(solidArenaTile(r.arenaMap,v.x,v.y),false,map.id);
   if(a&&b&&e.type==="heal")assert.ok(inArenaReach(r.arenaMap,a,b,3),map.id+" heal");
   if(a&&b&&["hit","finisher","miss","block","parry","dodge"].includes(e.type)){
    const role=roster[Number((e.type==="dodge"?e.target:e.actor).split(":")[1])]?.role;
    assert.ok(inArenaReach(r.arenaMap,a,b,["tank","melee"].includes(role)?1:3),map.id+" "+role+" "+e.type+" gap "+arenaGap(a,b));
   }
  }
 }
 for(const type of ["taunt","taunt_expired","heal","hit"])assert.ok(seen.has(type),type);
});

test("every Arena role has a distinct replay glyph and readable label",async()=>{
 const {ARENA_ROLE_ICONS,arenaRoleIcon}=await import("../site/play/arena-role-icons.mjs");
 const {GROUP_ROLES}=await import("../site/play/battle-group-classes.mjs");
 assert.deepEqual(Object.keys(ARENA_ROLE_ICONS).sort(),[...GROUP_ROLES].sort());
 assert.equal(new Set(Object.values(ARENA_ROLE_ICONS).map(role=>role.path)).size,GROUP_ROLES.length);
 assert.equal(arenaRoleIcon("tank").label,"Tank");
 assert.equal(arenaRoleIcon("healer").label,"Healer");
 assert.equal(arenaRoleIcon("ranged").label,"Archer");
 assert.equal(arenaRoleIcon("unknown"),null);
});

test("the live board samples the current bout clock and skips the settlement event",async()=>{
 const {liveArenaEventIndex}=await import("../site/play/arena-presentation.mjs");
 const events=[{type:"engage"},{type:"approach"},{type:"hit"},{type:"heal"},{type:"defeat"}];
 const p={board:{events},recovering:true};
 assert.equal(liveArenaEventIndex(p,0,10000),0);
 assert.equal(liveArenaEventIndex(p,2500,10000),1);
 assert.equal(liveArenaEventIndex(p,9500,10000),3);
 assert.equal(liveArenaEventIndex(p,20100,10000),0);
 assert.equal(liveArenaEventIndex(p,0,10000,true),4);
 assert.equal(liveArenaEventIndex(null,0,0),null);
});

test("live Arena uses the exact frozen group snapshots without changing the session",async()=>{
 const {groupCombatAtTime}=await import("../site/play/battle-group-timeline.mjs");
 const session=newArenaManager(1800000000000,true).combatSession;
 const before=JSON.stringify(session), r=groupCombatAtTime(session,0,true), p=buildBattlePreview(session);
 assert.deepEqual(p.board.events,r.events);
 assert.deepEqual(p.board.arenaMap,r.arenaMap);
 assert.deepEqual(p.board.formation.map(f=>[f.id,f.side,f.role]),[
  ...Object.values(session.players).map((f,i)=>["player:"+i,"player",f.role]),
  ...r.enemies.map((f,i)=>["enemy:"+i,"enemy",f.role])
 ]);
 assert.equal(JSON.stringify(session),before);
});

test("Arena keeps fighter progress and Back with no Progress tab or past-fight UI",()=>{
 const html=readFileSync(new URL("../site/play/index.html",import.meta.url),"utf8");
 assert.match(html,/<dialog id="arenaFighterDialog" aria-labelledby="arenaFighterHeading">/);
 assert.doesNotMatch(html,/id="groupProgressOverview"/);
 assert.match(html,/<button autofocus>Back<\/button>/);
 assert.match(html,/id="arenaFighterHeading">Character progress</);
 assert.doesNotMatch(html,/id="(?:progressPanel|arenaFightList|arenaFightDialog|loginReport|progressFeed)"/);
});

test("enemy details are the displayed bout's actual levels and equipment, not simulated XP",async()=>{
 const {arenaOpponentDetails}=await import("../site/play/arena-presentation.mjs");
 const session=newArenaManager(1800000000000,true).combatSession;
 const preview=buildBattlePreview(session),enemy=groupCombatAtTime(session).enemies[0],details=arenaOpponentDetails(preview,1);
 assert.equal(details.number,1);
 assert.equal(details.bout,preview.bout);
 assert.equal(details.name,preview.enemies[0].className);
 assert.equal(details.characterLevel,enemy.recruitLevel);
 assert.equal(details.classLevel,enemy.classLevel);
 assert.deepEqual(details.weapon.item,enemy.trainingKit.equipment[enemy.loadout]);
 for(const p of details.armour)assert.deepEqual(p.item,enemy.trainingKit.equipment[p.slot+":"+p.family]??null);
 assert.ok(!("xp" in details)&&!("account" in details));
 assert.equal(arenaOpponentDetails(preview,2),null);
});

test("class choices are immediately inside Character progress, not Battle Group",()=>{
 const html=readFileSync(new URL("../site/play/index.html",import.meta.url),"utf8");
 const sheet=html.split('<dialog id="arenaFighterDialog"')[1].split('</dialog>')[0];
 assert.doesNotMatch(html,/id="battleGroupPanel"/);
 assert.match(sheet,/id="characterClassOptions"/);
 assert.match(sheet,/id="mainClassChoice"/);assert.match(sheet,/id="specialClassChoice"/);
 assert.ok(sheet.indexOf('id="mainClassChoice"')<sheet.indexOf('id="arenaFighterProgress"'));
});

test("class info controls use a font-safe label rather than a circled glyph",()=>{
 const editor=readFileSync(new URL("../site/play/battle-group-editor.mjs",import.meta.url),"utf8");
 assert.doesNotMatch(editor,/node\("button","ⓘ"\)/);
 assert.match(editor,/class-info-mark/);
});

test("the public character sheet is the only race editor and has no stance controls",()=>{
 const html=readFileSync(new URL("../site/play/index.html",import.meta.url),"utf8");
 const sheet=html.split('<dialog id="arenaFighterDialog"')[1].split('</dialog>')[0];
 assert.match(sheet,/id="raceChoice"/);
 assert.doesNotMatch(html,/id="(?:battleGroupPanel|progressPanel|stanceInfoDialog|tacticButtons|battleGroupCharacterOpen)"/);
 assert.equal((html.match(/id="raceChoice"/g)||[]).length,1);
});

test("Dense Forest has trees that block direct sight, but doesn't seal off either team",async()=>{
 const {arenaTile,clearArenaLine,solidArenaTile}=await import("../site/play/arena-tactics.mjs");
 for(const height of [3,4,5,6,7]){
  const base={id:"dense_forest",width:10,height},map={...base,forestCanopy:true};
  const cells=Array.from({length:10*height},(_,i)=>({x:i%10,y:Math.floor(i/10)}));
  const count=m=>cells.filter(p=>arenaTile(m,p.x,p.y)==="tree").length;
  assert.ok(count(map)>=6&&count(map)>count(base));
  assert.equal(clearArenaLine(map,{x:1,y:Math.floor(height/2)},{x:8,y:Math.floor(height/2)}),false);
  const open=cells.filter(p=>!solidArenaTile(map,p.x,p.y));
  const seen=new Set(["0:0"]),queue=[open[0]];
  for(let i=0;i<queue.length;i++)for(const p of open){
   const key=p.x+":"+p.y,from=queue[i];
   if(!seen.has(key)&&Math.abs(p.x-from.x)+Math.abs(p.y-from.y)===1){seen.add(key);queue.push(p);}
  }
  assert.equal(seen.size,open.length,"all walkable tiles remain connected at height "+height);
 }
});

test("the Forest board expands for solo teams without changing frozen legacy maps",()=>{
 const now=1800000000000,session=newArenaManager(now,true).combatSession;
 const forest=Array.from({length:64},(_,i)=>i).find(i=>groupCombatAtTime({...session,seed:i},0).terrain.id==="dense_forest");
 assert.notEqual(forest,undefined);
 const versioned={...session,seed:forest},{terrainLayout,...legacy}=versioned;
 const old=buildBattlePreview(legacy),current=buildBattlePreview(versioned);
 assert.equal(old.board.boardHeight,1);
 assert.equal(current.board.boardHeight,3);
 assert.equal(current.board.arenaMap.forestCanopy,true);
 assert.notEqual(old.key,current.key);
 assert.ok(current.board.events.some(e=>e.damage>0),"a real solo fight crosses the forest");
 const oldSave=settleArenaLive(newArenaManager(now,true),now+3000,()=>.5).state;
 const {terrainLayout:marker,...frozen}=oldSave.combatSession;
 const resume={...oldSave,combatSession:frozen};
 assert.deepEqual(settleArenaLive(resume,now+5000,()=>.5).state.combatSession,{...frozen,elapsedMs:5000});
 assert.equal(settleArenaLive(resume,now+GROUP_BOUT_MS,()=>.5).state.combatSession.terrainLayout,marker);
});

test("Marshland is mud from spawn to spawn without adding cover",async()=>{
 const {arenaTile,clearArenaLine,solidArenaTile}=await import("../site/play/arena-tactics.mjs");
 const {GROUP_ARENAS}=await import("../site/play/arenas.mjs");
 const {initialBattleGroup,groupSnapshots,selectGroupClass,upgradeBattleGroup}=await import("../site/play/battle-group.mjs");
 const {resolveTeamBattle}=await import("../site/play/team-combat.mjs");
 const knight=selectGroupClass(initialBattleGroup(),"member1","human","Knight","oathkeeper");
 const equipped=upgradeBattleGroup(knight,10000,30).group;
 const roster=Object.values(groupSnapshots(equipped,{difficulty:4,str:15,dex:15,end:15,skill:30},10)).slice(0,1);
 const terrain=GROUP_ARENAS.find(a=>a.id==="marshland");
 const rules={player:1,enemy:1,groupCombatRules:10,arenaTactics:1,classInstincts:true};
 const next=resolveTeamBattle(roster,roster,73,terrain,{...rules,terrainLayout:1}),old=resolveTeamBattle(roster,roster,73,terrain,rules);
 for(let y=0;y<next.arenaMap.height;y++)for(let x=0;x<next.arenaMap.width;x++){
  assert.equal(arenaTile(next.arenaMap,x,y),"mud");
  assert.equal(solidArenaTile(next.arenaMap,x,y),false);
 }
 assert.equal(arenaTile(old.arenaMap,0,0),"floor");
 const firstStep=events=>{
  const start=events[0].vitals;
  return events.find(e=>Object.entries(e.vitals).some(([id,p])=>p.x!==start[id].x||p.y!==start[id].y))?.round;
 };
 assert.ok(firstStep(next.events)>firstStep(old.events),"plate takes longer on the first step, outside the old mud strip");
 assert.ok(clearArenaLine(next.arenaMap,{x:0,y:0},{x:next.arenaMap.width-1,y:0}));
});
