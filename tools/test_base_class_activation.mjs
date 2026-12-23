import test from "node:test";
import assert from "node:assert/strict";
import {newArenaManager,readArenaManager,settleArenaLive} from "../site/play/arena-manager.mjs";
import {startGroupSession,groupCombatAtTime} from "../site/play/battle-group-timeline.mjs";
import {classTacticalInfo} from "../site/play/class-tactical-info.mjs";
import {NEW_ARENA_CLASS_KIT} from "../site/play/class-kits.mjs";

const now=1800000000000,roll=()=>.5;
function assertArenaKit(session,layout){
 assert.equal(session.classKitRevision,NEW_ARENA_CLASS_KIT);
 assert.equal(session.arenaLayoutRevision,layout);
 assert.equal(session.arenaTactics,NEW_ARENA_CLASS_KIT===3?15:NEW_ARENA_CLASS_KIT===2?14:layout===1?13:12);
}
test("new Arena sessions activate the small class changes but not a new clock",()=>{
 const s=newArenaManager(now,true);
 assertArenaKit(s.combatSession,NEW_ARENA_CLASS_KIT>=2?1:undefined);
 assert.equal(s.combatSession.fightTiming,1);
 assert.ok(readArenaManager(JSON.stringify(s)));
});
test("an existing displayed fight completes under its saved rules before activation",()=>{
 const s=newArenaManager(now,true),{classKitRevision,arenaLayoutRevision,...frozen}=s.combatSession;
 const legacy={...s,combatSession:{...frozen,arenaTactics:4}};
 const original=groupCombatAtTime(legacy.combatSession);
 const nearly=settleArenaLive(legacy,now+9000,roll).state;
 assert.equal(nearly.combatSession.classKitRevision,undefined);
 assert.equal(nearly.combatSession.arenaLayoutRevision,undefined);
 assert.equal(nearly.combatSession.arenaTactics,4);
 assert.deepEqual(groupCombatAtTime(nearly.combatSession).events,original.events);
 const settled=settleArenaLive(nearly,now+10001,roll).state;
 assertArenaKit(settled.combatSession,1);
 assert.ok(readArenaManager(JSON.stringify(settled)));
});
test("class descriptions match the new Arena move without changing legacy cards",()=>{
 for(const [id,name] of [["flameweaver","Fire Ring"],["linebreaker","Long Sweep"],["bloodsage","Blood Pact"]]){
  const live=classTacticalInfo(id,8,true,1);
  const legacy=classTacticalInfo(id,8,true);
  assert.notDeepEqual(live,legacy,id);
  assert.ok(JSON.stringify(live).includes(name),id);
  assert.equal(classTacticalInfo(id,8,true,2).abilities[1].name,name);
 }
});
