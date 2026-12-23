// Isolated signed-start fixture; no files, network, or production saves.
import assert from "node:assert/strict";
import {newArenaManager,readArenaManager,enterArenaWithoutTestClan as enter} from "../site/play/arena-manager.mjs";
import {desiredArenaPlayer} from "../site/play/engine.mjs";
import {alphaMaxStats} from "../site/play/alpha-tools.mjs";
import {upgradeBattleGroup,activeGroupIds} from "../site/play/battle-group.mjs";
import {startGroupSession} from "../site/play/battle-group-timeline.mjs";
import {initialGroupRank} from "../site/play/battle-group-rank.mjs";
import {NEW_TEAM_INSTINCTS} from "../site/play/arena-tactics.mjs";
import {NEW_TEAM_FOCUS} from "../site/play/team-focus.mjs";

const now=1800000000000, returningAt=now+86400000, seed=20261128, random=()=>.5;
let s=alphaMaxStats(enter(newArenaManager(now,true),now,random).state,"none",now,random).state;
s={...s,battleGroup:upgradeBattleGroup(s.battleGroup,100000000,52).group};
const snapshot={...s,managerClock:null,combatSession:startGroupSession(
 s.battleGroup,desiredArenaPlayer(s),s.teamwork.level,seed,
 {rules:10,rank:initialGroupRank(7),arenaFavorites:[],classInstincts:true,
  teamInstincts:NEW_TEAM_INSTINCTS,teamFocus:NEW_TEAM_FOCUS,partyWideBuffs:true},
)};
const restored=readArenaManager(JSON.stringify(snapshot));
assert.ok(restored,"synthetic saved state must be readable");
assert.equal(activeGroupIds(restored.battleGroup).length,7);
assert.equal(restored.combatSession.rank.grade,7);
assert.equal(restored.settledAtMs,now);
const settled=enter(restored,returningAt,random).state;
assert.equal(settled.settledAtMs,returningAt);
// Pin the verified #361 reward/cursor as a guard independent of the candidate code.
assert.equal(settled.coins,2628);
assert.equal(settled.combatSession.prizeCursor,8640);
assert.deepEqual(readArenaManager(JSON.stringify(settled)),settled);
const fields=["coins","skills","teamwork","battleGroup","combatSession","groupAnalytics","settledAtMs"];
const expected=Object.fromEntries(fields.map(key=>[key,settled[key]]));
assert.ok(fields.every(key=>Object.hasOwn(expected,key)&&expected[key]!==undefined));
process.stdout.write(JSON.stringify({snapshot,expected,returningAt}));
