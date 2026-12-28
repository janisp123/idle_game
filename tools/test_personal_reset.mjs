import test from "node:test";
import assert from "node:assert/strict";
import * as manager from "../site/play/arena-manager.mjs";
import {activeGroupIds} from "../site/play/battle-group.mjs";

test("personal reset creates a valid uncredited new run at the current clock",()=>{
 assert.equal(typeof manager.createPersonalResetSnapshot,"function");
 const snapshot=manager.createPersonalResetSnapshot(123456);
 const s=manager.readArenaManager(JSON.stringify(snapshot));
 assert.ok(s);assert.equal(s.coins,0);assert.equal(s.skills.fighting.level,1);
 assert.equal(s.skills.fighting.xp,0);assert.equal(s.settledAtMs,123456);
 assert.equal(snapshot.managerClock,null);assert.equal(activeGroupIds(s.battleGroup).length,1);
 assert.equal(s.raidRun,undefined);assert.equal(s.tower,undefined);
 assert.equal(s.alphaClan,undefined);
});
