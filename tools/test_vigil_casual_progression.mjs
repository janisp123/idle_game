import test from "node:test";
import assert from "node:assert/strict";
import {newArenaManager,enterArena,readArenaManager,chooseArenaClass,settleArenaLive} from "../site/play/arena-manager.mjs";
import {settleManagerOffline} from "../site/play/manager-lanes.mjs";
import {GROUP_IDS,activeGroupIds,initialRecruitGroup,groupSnapshots,upgradeBattleGroup,awardGroupPractice,activateGroupPractice,RECRUIT_PRACTICE_RATE,CLASS_PRACTICE_RATE} from "../site/play/battle-group.mjs";
import {tacticRequiredXP} from "../site/play/manager-tactics.mjs";
import {xpToNextLevel} from "../site/play/engine.mjs";

const now=1800000000000, fixed=()=>.5;
const training=ms=>Object.fromEntries(GROUP_IDS.map((id,i)=>[id,i?0:ms]));

test("recruit and selected class get faster credit, old XP survives, locked recruits and alternate classes stay untouched",()=>{
 const group=initialRecruitGroup();
 const m=group.member1;
 m.recruitment.xp=12345;
 const active=m.classes[m.selected];
 active.mastery.xp=54321;
 const snapshots=groupSnapshots(group,{difficulty:0,str:1,dex:1,end:1,skill:1},10);
 const practiced=awardGroupPractice(group,snapshots,training(100_000));
 assert.equal(practiced.member1.recruitment.xp,12345+100_000*RECRUIT_PRACTICE_RATE);
 assert.equal(practiced.member1.classes[m.selected].mastery.xp,54321+100_000*CLASS_PRACTICE_RATE);
 assert.deepEqual(practiced.member2,group.member2);
 const full=awardGroupPractice(practiced,snapshots,training(1e9));
 assert.deepEqual(full.member1.recruitment,{active:true,level:1,xp:tacticRequiredXP(1)});
 assert.deepEqual(full.member1.classes[m.selected].mastery,{level:1,xp:tacticRequiredXP(1)});
 assert.equal(activateGroupPractice(full).member1.recruitment.level,2);
 assert.equal(activateGroupPractice(full).member1.classes[m.selected].mastery.level,2);
});

test("a full offline Fighting bar doesn't stop battles or the fighter XP bars; claiming stays on login",()=>{
 let s=enterArena(newArenaManager(now,true),now,fixed,now).state;
 const m=s.battleGroup.member1;
 s.skills.fighting={level:1,xp:xpToNextLevel(1)};
 const late=now+3_600_000;
 let out=settleManagerOffline(s,late,fixed);
 assert.deepEqual(out.state.skills.fighting,s.skills.fighting);
 assert.equal(out.state.battleGroup.member1.recruitment.level,1);
 assert.ok(out.state.battleGroup.member1.recruitment.xp>m.recruitment.xp);
 assert.ok(out.state.combatSession.prizeCursor>s.combatSession.prizeCursor);
 assert.equal(out.state.combatSession.rank.grade,s.combatSession.rank.grade);
 assert.deepEqual(out.state.battleGroup.member2,s.battleGroup.member2);
 const raw=readArenaManager(JSON.stringify(out.state));
 assert.ok(raw);
 const later=now+86_400_000;
 out=settleManagerOffline(raw,later,fixed);
 assert.equal(out.state.battleGroup.member1.recruitment.xp,tacticRequiredXP(1));
 assert.equal(out.state.battleGroup.member1.recruitment.level,1);
 const resumed=enterArena(out.state,later,fixed,later).state;
 assert.equal(resumed.skills.fighting.level,2);
 assert.equal(resumed.battleGroup.member1.recruitment.level,2);
 assert.deepEqual(settleManagerOffline(out.state,later,fixed).state,out.state);
});

test("mastery stays attached to the individual class through switching and save roundtrips",()=>{
 let s=enterArena(newArenaManager(now,true),now,fixed,now).state;
 s.battleGroup.member1.recruitment.level=30;
 s=chooseArenaClass(s,"member1","human","Knight","grimwarden",now,fixed).state;
 s.battleGroup.member1.classes.grimwarden.mastery={level:50,xp:0};
 s=chooseArenaClass(s,"member1","human","Rogue","longshot",now,fixed).state;
 assert.equal(s.battleGroup.member1.classes.longshot.mastery.level,1);
 assert.equal(s.battleGroup.member1.classes.grimwarden.mastery.level,50);
 assert.equal(readArenaManager(JSON.stringify(s)).battleGroup.member1.classes.grimwarden.mastery.level,50);
});

test("foreground play can take multiple Fighting levels without a login/day limit",()=>{
 let s=enterArena(newArenaManager(now,true),now,fixed,now).state;
 for(let t=now+10_000;t<=now+1_200_000;t+=10_000)s=settleArenaLive(s,t,fixed,t).state;
 assert.ok(s.skills.fighting.level>=4);
 assert.equal(activeGroupIds(s.battleGroup).length>=1,true);
});

test("the roster smith's lower prices do not grant higher grades early or touch legacy prices",()=>{
 const group=initialRecruitGroup();
 const without=structuredClone(group);
 for(const member of Object.values(without))delete member.recruitment;
 const owner=group.member1;
 for(const id of GROUP_IDS.slice(1))assert.equal(group[id].recruitment.active,false);
 assert.equal(owner.classes[owner.selected].equipment.sword_shield?.grade,0);
 const maxWallet=9_000_000;
 let upgraded=upgradeBattleGroup(group,maxWallet,50);
 let legacy=upgradeBattleGroup(without,maxWallet,50);
 assert.equal(upgraded.group.member1.classes[owner.selected].equipment.sword_shield.grade,0);
 assert.ok(upgraded.spent<legacy.spent);
 group.member1.recruitment.level=50;
 owner.classes[owner.selected].mastery.level=50;
 upgraded=upgradeBattleGroup(group,maxWallet,50);
 assert.equal(upgraded.group.member1.classes[owner.selected].equipment.sword_shield.grade,7);
 assert.equal(upgraded.group.member1.classes[owner.selected].equipment.sword_shield.quality,"masterwork");
 assert.equal(upgraded.spent+upgraded.coins,maxWallet);
});

test("returning player donates the clan share before the smith can spend the balance",()=>{
 const initial=enterArena(newArenaManager(now,true),now,fixed,now).state;
 initial.alphaClan.rewardCursor=9;
 const at=now+300_000;
 let settled=settleManagerOffline(initial,at,fixed).state;
 const donation=settled.alphaClan.donated-initial.alphaClan.donated;
 const cost=24; // First missing armour piece.
 assert.ok(donation>0&&settled.coins<cost,"fixture must include a clan share and room to position the wallet");
 initial.coins=cost-settled.coins-1;
 settled=settleManagerOffline(initial,at,fixed).state;
 const returned=enterArena(initial,at,fixed,at);
 const expected=upgradeBattleGroup(settled.battleGroup,settled.coins,returned.state.skills.fighting.level);
 const withoutDonation=upgradeBattleGroup(settled.battleGroup,settled.coins+donation,returned.state.skills.fighting.level);
 assert.ok(withoutDonation.spent>expected.spent,"fixture must distinguish gross from net purchases");
 assert.equal(returned.state.alphaClan.donated,settled.alphaClan.donated);
 assert.equal(returned.autoEquipment.spent,expected.spent);
 assert.equal(returned.state.coins,settled.coins-expected.spent);
});
