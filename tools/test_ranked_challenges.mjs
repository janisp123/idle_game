import test from "node:test";
import assert from "node:assert/strict";
import {rankedBattle,rankedWar,standardRoster} from "./ranked-combat.mjs";

const A=["oathkeeper","longshot","lifekeeper"], B=["nightblade","war_dancer","hexchief"];

test("solo battles use the real deterministic engine, valid class choices and full starting HP",()=>{
 const a=standardRoster(A);
 assert.deepEqual(a.map(s=>s.classId),A);
 assert.throws(()=>standardRoster([{classId:"oathkeeper",hp:1e6}]));
 assert.throws(()=>standardRoster(["__proto__"]));
 assert.throws(()=>standardRoster(Array(8).fill("oathkeeper")));
 assert.throws(()=>standardRoster(Array(1)));
 const x=rankedBattle(A,B,42);
 assert.deepEqual(x,rankedBattle(A,B,42));
 assert.ok(Object.values(x.events[0].vitals).every(unit=>unit.hp===unit.maxHP));
 assert.throws(()=>rankedBattle(A,B,-1));
});

test("clan legs retain the winning team's HP only inside the same war; a new war starts fresh",()=>{
 const x=rankedWar([A,A],[B,B],2);
 assert.ok(x.legs.length>=2);
 const first=x.legs[0], second=x.legs[1];
 const side=first.result.outcome==="victory"?"player":"enemy";
 assert.notEqual(first.result.outcome,"double_death");
 assert.ok(Object.entries(second.result.events[0].vitals).filter(([id])=>id.startsWith(side+":")).every(([id,v])=>v.hp===first.result.survivors[id]));
 assert.ok(Object.values(rankedWar([A],[B],2).legs[0].result.events[0].vitals).every(v=>v.hp===v.maxHP));
 assert.throws(()=>rankedWar([], [A],2));
});
