import test from "node:test";
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {initialBattleGroup} from "../site/play/battle-group.mjs";
import {NEW_ARENA_CLASS_KIT,pilotKit} from "../site/play/class-kits.mjs";
import {startGroupSession,validGroupSession,groupCombatAtTime,settleGroupSession} from "../site/play/battle-group-timeline.mjs";
import {newArenaManager,readArenaManager,enterArenaWithoutTestClan,settleArenaLive} from "../site/play/arena-manager.mjs";
import {resolveTeamBattle} from "../site/play/team-combat.mjs";
import {freezeCasualRoster} from "./pvp-casual.mjs";

const now=1800000000000,roll=()=>.5;
const shared={difficulty:0,str:1,dex:1,end:1,skill:10};
const carry={rules:10,classInstincts:true,teamInstincts:1,teamFocus:1,partyWideBuffs:true,arenaFavorites:[]};
const start=more=>startGroupSession(initialBattleGroup(),shared,15,42,{...carry,...more});
const v2={classKitRevision:2,arenaLayoutRevision:1};
const copy=value=>JSON.parse(JSON.stringify(value));

test("pre-revision and both revision 1 Arena formats preserve full replay and settlement",()=>{
 // Captured before the expansion from #369 f1dbb3f0, default seven, seed 42, first paid bout.
 for(const [rules,fence,expected] of [
  [v2,14,"578389db3e75dd41f1eec52858b61ffa23179ecc35af89df03989ddec735e906"], // #375
  [{},4,"e110208fc48e00875cc781f5d4d354a767494cab5f05ffa052e3943a0981a58e"],
  [{classKitRevision:1},12,"cbf54ee04ec8fa33cc2bb03f916f664b5736dc68c36610cf3c4d98b0f912a7a5"],
  [{classKitRevision:1,arenaLayoutRevision:1},13,"4342973845c6077c4b602b5a507b92d283fed454c9766e9db685e66b21bdd7db"],
 ]){
  const frozen=copy(start(rules));
  assert.equal(frozen.arenaTactics,fence);
  const bytes=JSON.stringify([groupCombatAtTime(frozen).events,settleGroupSession(frozen,10000)]);
  assert.equal(createHash("sha256").update(bytes).digest("hex"),expected);
 }
});

test("revision 2 has one matching layout fence, requires complete Arena rules and keeps the base moves",()=>{
 const s=start(v2);
 assert.equal(s.arenaTactics,14);
 assert.ok(validGroupSession(s));
 for(const bad of [{classKitRevision:1},{classKitRevision:3},{classKitRevision:undefined},
  {arenaTactics:12},{arenaTactics:13},{arenaTactics:undefined},{arenaLayoutRevision:undefined},
  {arenaLayoutRevision:2},{arenaFavorites:undefined},{groupCombatRules:5},{classInstincts:undefined},
  {teamInstincts:undefined},{teamFocus:undefined},{fightTiming:undefined}]){
  assert.equal(validGroupSession({...s,...bad}),false,JSON.stringify(bad));
 }
 assert.throws(()=>start({classKitRevision:2}),/Invalid frozen/);
 const forged=copy(s);
 forged.players.member1.classKitRevision=2;
 assert.equal(validGroupSession(forged),false);
 for(const [classId,id] of [["flameweaver","fire_ring"],["linebreaker","long_sweep"],["bloodsage","blood_pact"]]){
  assert.equal(pilotKit({groupCombatRules:10,classKitRevision:2,classId}).secondary.id,id);
 }
});

test("Arena mirrors use one admitted kit revision and reject overrides and encounter modes",()=>{
 const s=start(v2),roster=Object.values(s.players),map={id:"open_field"};
 const rules={player:15,enemy:15,groupCombatRules:10,arenaTactics:1,classInstincts:true,teamInstincts:1,teamFocus:1,...v2};
 const fight=(change={},team=roster)=>resolveTeamBattle(roster,team,42,map,{...rules,...change});
 assert.deepEqual(fight(),fight({},copy(roster)));
 for(const bad of [{classKitRevision:4},{teamFocus:undefined},{arenaLayoutRevision:undefined},
  {raid:{version:1}},{clanEncounter:{level:1,hp:null}},{towerFactor:1}]){
  assert.throws(()=>fight(bad),/Invalid frozen Arena class kit/);
 }
 assert.throws(()=>fight({classKitRevision:undefined},[{...roster[0],classKitRevision:2}]),/override/);
 const played=groupCombatAtTime(s),settled=settleGroupSession(copy(s),10000);
 assert.equal(settled.victories,Number(played.outcome==="victory"));
 assert.equal(settled.defeats,Number(played.outcome==="defeat"));
});

test("offline and displayed fights keep their rules, then the live writer upgrades without downgrading a newer session",()=>{
 const fresh=newArenaManager(now,true);
 assert.equal(fresh.combatSession.classKitRevision,NEW_ARENA_CLASS_KIT);
 for(const revision of [1,2,3]){
  const combatSession={...fresh.combatSession,classKitRevision:revision,arenaLayoutRevision:1,arenaTactics:revision===1?13:revision===2?14:15};
  const saved=readArenaManager(copy({...fresh,combatSession}));
  assert.ok(saved);
  assert.equal(freezeCasualRoster(saved).combat.classKitRevision,1);
  const offline=enterArenaWithoutTestClan(saved,now+20002,roll).state;
  assert.equal(offline.combatSession.classKitRevision,revision);
  const part=settleArenaLive(saved,now+9999,roll).state;
  assert.equal(part.combatSession.classKitRevision,revision);
  assert.deepEqual(groupCombatAtTime(part.combatSession).events,groupCombatAtTime(combatSession).events);
  const next=settleArenaLive(part,now+10001,roll).state;
  assert.equal(next.combatSession.classKitRevision,Math.max(revision,NEW_ARENA_CLASS_KIT));
  assert.ok(readArenaManager(copy(next)));
 }
});
