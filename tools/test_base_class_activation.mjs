import test from "node:test";
import assert from "node:assert/strict";
import {newArenaManager,readArenaManager,settleArenaLive} from "../site/play/arena-manager.mjs";
import {startGroupSession,groupCombatAtTime} from "../site/play/battle-group-timeline.mjs";
import {classTacticalInfo} from "../site/play/class-tactical-info.mjs";

const now=1800000000000,roll=()=>.5;
const marked=s=>s.combatSession.classKitRevision===1&&s.combatSession.arenaTactics===12;
test("new Arena sessions activate the small class changes but not a new clock",()=>{
 const s=newArenaManager(now,true);
 assert.equal(marked(s),true);
 assert.equal(s.combatSession.fightTiming,1);
 assert.ok(readArenaManager(JSON.stringify(s)));
});
test("an existing displayed fight completes under its saved rules before activation",()=>{
 const s=newArenaManager(now,true),{classKitRevision,...frozen}=s.combatSession;
 const legacy={...s,combatSession:{...frozen,arenaTactics:4}};
 const original=groupCombatAtTime(legacy.combatSession);
 const nearly=settleArenaLive(legacy,now+9000,roll).state;
 assert.equal(marked(nearly),false);
 assert.deepEqual(groupCombatAtTime(nearly.combatSession).events,original.events);
 const settled=settleArenaLive(nearly,now+10001,roll).state;
 assert.equal(marked(settled),true);
 assert.ok(readArenaManager(JSON.stringify(settled)));
});
test("class descriptions match the new Arena move without changing legacy cards",()=>{
 for(const [id,name] of [["flameweaver","Fire Ring"],["linebreaker","Long Sweep"],["bloodsage","Blood Pact"]]){
  const live=classTacticalInfo(id,8,true,1);
  const legacy=classTacticalInfo(id,8,true);
  assert.notDeepEqual(live,legacy,id);
  assert.ok(JSON.stringify(live).includes(name),id);
 }
});
