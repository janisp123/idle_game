import test from "node:test";
import assert from "node:assert/strict";
import {initialRecruitGroup,initialBattleGroup,maxRecruitment,previewGroupUpgrade,upgradeBattleGroup,validBattleGroup} from "../site/play/battle-group.mjs";
import {itemPower,nextEquipmentUpgrade,ITEM_GRADES,ITEM_QUALITIES} from "../site/play/smith.mjs";
import {recordSpending,readCoinHistory} from "../site/play/coin-history.mjs";

function party(full=false){
 const group=full?maxRecruitment(initialRecruitGroup()):initialRecruitGroup();
 for(const m of Object.values(group))m.classes[m.selected].mastery.level=50;
 return group;
}
test("every paid step rises with the target tier, for weapons and all armour",()=>{
 const g=party(),before=JSON.stringify(g),result=upgradeBattleGroup(g,1e7,50);
 assert.equal(JSON.stringify(g),before);
 assert.ok(validBattleGroup(result.group));
 assert.equal(result.pending,null);
 assert.equal(result.upgrades.length,31*5+4);
 const tiers=new Map();
 for(const u of result.upgrades){
  assert.deepEqual(u.to,nextEquipmentUpgrade(u.from));
  assert.ok(Number.isSafeInteger(u.cost)&&u.cost>0);
  const step=itemPower(u.to);
  if(tiers.has(step))assert.equal(tiers.get(step),u.cost);
  tiers.set(step,u.cost);
 }
 assert.equal(tiers.size,ITEM_GRADES.length*ITEM_QUALITIES.length);
 assert.equal(tiers.get(0),3);
 for(let i=2;i<32;i++)assert.ok(tiers.get(i)>tiers.get(i-1),"step "+i);
 assert.equal(tiers.get(16),80); // D Masterwork to C Poor
 assert.equal(tiers.get(28),4000);
 assert.equal(tiers.get(31),13500);
 assert.equal(result.spent,result.upgrades.reduce((n,u)=>n+u.cost,0));
 const all=upgradeBattleGroup(party(true),1e7,50);
 assert.equal(all.spent,7*result.spent);
 assert.equal(all.coins+all.spent,1e7);
 assert.equal(all.pending,null);
 assert.equal(upgradeBattleGroup(all.group,1e7,50).spent,0);
});
test("D to C respects both gates, exact funds, old receipts and the existing item",()=>{
 const owned=upgradeBattleGroup(party(),1e6,17).group;
 const q=previewGroupUpgrade(owned,79,25);
 assert.equal(q.quote.cost,80);
 assert.equal(q.quote.reason,"coins");
 assert.equal(upgradeBattleGroup(owned,79,25).spent,0);
 assert.equal(upgradeBattleGroup(owned,1e6,24).spent,0);
 const lower=structuredClone(owned);
 lower.member1.classes[lower.member1.selected].mastery.level=24;
 assert.equal(upgradeBattleGroup(lower,1e6,25).spent,0);
 const paid=upgradeBattleGroup(owned,80,25);
 assert.equal(paid.coins,0);
 assert.equal(paid.upgrades.length,1);
 assert.equal(paid.upgrades[0].cost,q.quote.cost);
 assert.deepEqual(paid.upgrades[0].from,{grade:3,quality:"masterwork"});
 assert.deepEqual(paid.upgrades[0].to,{grade:4,quality:"poor"});
 const old=recordSpending({arenaOnly:true},[{...paid.upgrades[0],cost:885}]);
 const joined=recordSpending(old,paid.upgrades);
 assert.deepEqual(readCoinHistory(JSON.parse(JSON.stringify(joined.coinHistory))).coinHistory.items.map(r=>r.cost),[80,885]);
 assert.equal(upgradeBattleGroup(owned,482,25).spent,400);
 assert.equal(previewGroupUpgrade(initialBattleGroup(),1e6,1).quote.cost,24);
});
