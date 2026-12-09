import test from "node:test";
import assert from "node:assert/strict";
import {newArenaManager,enterArena} from "../site/play/arena-manager.mjs";
import {beginRaid,raidResult} from "../site/play/raid-session.mjs";
import {RAID_ROUND_MS} from "../site/play/raid-rules.mjs";
import {raidBoardModel,raidBoardFrame} from "../site/play/raid-view.mjs";
const now=1800000000000;
const state=enterArena(newArenaManager(now),now,()=>.5,now).state;
const {raidRun:run}=beginRaid(state,10,42);
test("Raid board faithfully projects Ironjaw and six minions without changing recorded combat",()=>{
 const recorded=raidResult(run),original=structuredClone(recorded.events);
 const board=raidBoardModel(run,recorded);
 assert.equal(board.formation.length,14);
 assert.equal(board.names["enemy:0"],"Ironjaw the Exiled");
 assert.equal(board.formation.find(f=>f.id==="enemy:0").size,3);
 assert.deepEqual(board.formation.filter(f=>f.side==="enemy").slice(1).map(f=>f.size),Array(6).fill(1));
 assert.equal(board.events.length,original.length);
 for(const [i,event] of board.events.entries()){
  assert.equal(event.damage,original[i].damage);assert.equal(event.actor,original[i].actor);
  for(const [id,p] of Object.entries(event.vitals)){
   const old=original[i].vitals[id],pad=id==="enemy:0"?0:1;
   assert.equal(p.x,2*old.x+pad);assert.equal(p.y,2*old.y+pad);assert.equal(p.hp,old.hp);
   assert.ok(p.x>=0&&p.y>=0&&p.x+p.size<=board.boardWidth&&p.y+p.size<=board.boardHeight);
  }
 }
 assert.deepEqual(recorded.events,original);
});
test("Raid playback follows round timing and reaches the recorded result",()=>{
 const board=raidBoardModel(run,raidResult(run));
 assert.equal(raidBoardFrame(board,0),0);
 const mid=raidBoardFrame(board,RAID_ROUND_MS/2);
 assert.ok(mid>0);assert.equal(board.events[mid].round,1);
 assert.equal(raidBoardFrame(board,run.durationMs),board.events.length-1);
});
