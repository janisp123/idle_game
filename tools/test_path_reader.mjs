import test from "node:test";
import assert from "node:assert/strict";
import {GROUP_IDS,initialRecruitGroup,normalizeRecruitChoices,selectGroupClass,groupSnapshots,awardGroupPractice,upgradeBattleGroup,validBattleGroup} from "../site/play/battle-group.mjs";
test("returning to the compatible reader preserves a fresh class, gear and parked training",()=>{
 let g=initialRecruitGroup();
 g.member1.recruitment.level=50;
 g=upgradeBattleGroup(g,10000,1).group;
 g=selectGroupClass(g,"member1","human","Knight","grimwarden");
 // Stored shape from the activated writer.
 Object.assign(g.member1,{raceProgress:{},raceProgressAnchor:"grimwarden",recruitment:{active:true,level:1,xp:0},
  pathTraining:{oathkeeper:{stage:30,level:50,xp:0},grimwarden:{stage:30}}});
 g=normalizeRecruitChoices(JSON.parse(JSON.stringify(g)));
 assert.equal(g.member1.selected,"grimwarden");
 assert.equal(upgradeBattleGroup(g,10000,1).spent,0);
 const fighters=groupSnapshots(g,{difficulty:0,str:1,dex:1,end:1,skill:1},10);
 assert.equal(fighters.member1.classId,"grimwarden");
 g=awardGroupPractice(g,fighters,Object.fromEntries(GROUP_IDS.map(id=>[id,id==="member1"?10:0])));
 assert.equal(g.member1.recruitment.xp,240);
 g=selectGroupClass(g,"member1","human","Knight","oathkeeper");
 assert.equal(g.member1.recruitment.level,50);
 assert.equal(g.member1.pathTraining.grimwarden.xp,240);
 assert.ok(validBattleGroup(g));
});
