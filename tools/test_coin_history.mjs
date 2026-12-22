import assert from "node:assert/strict";
import {newArenaManager,enterArenaWithoutTestClan as enter,readArenaManager,settleArenaLive} from "../site/play/arena-manager.mjs";
const now=1800000000000;
const legacy=newArenaManager(now,true);
const read=s=>readArenaManager(JSON.stringify(s));
assert.equal(read(legacy).coinHistory,undefined);
assert.equal(enter(legacy,now).state.coinHistory,undefined);
const first=enter({...legacy,coins:24},now);
assert.equal(first.state.coins,0);
assert.deepEqual(first.state.coinHistory.items,first.autoEquipment.upgrades);
assert.equal(first.state.coinHistory.unread,1);
const batch=settleArenaLive({...first.state,coins:1000},now+1);
const paid=batch.autoEquipment.upgrades;
assert.ok(paid.length>10);
assert.equal(batch.state.coinHistory.unread,paid.length+1);
assert.equal(batch.state.coins,1000-paid.reduce((n,u)=>n+u.cost,0));
assert.deepEqual(batch.state.coinHistory.items,paid.slice(-10).reverse());
const saved=read(batch.state);
assert.deepEqual(saved.coinHistory,batch.state.coinHistory);
assert.deepEqual(enter(saved,now+1).state.coinHistory,saved.coinHistory);
assert.equal(legacy.coinHistory,undefined);
const cleared={...first.state,coinHistory:{...first.state.coinHistory,unread:0}};
assert.equal(read(cleared).coinHistory.unread,0);
const added=enter({...cleared,coins:24},now+1).state.coinHistory;
assert.equal(added.unread,1);
assert.equal(added.items.length,2);
assert.deepEqual(added.items[1],first.state.coinHistory.items[0]);
for(const invalid of [{},null,{items:Array(11).fill(paid[0]),unread:1},
 {items:[{...paid[0],cost:-1}],unread:1},{items:[{...paid[0],itemId:"__proto__"}],unread:0}]){
 const recovered=read({...saved,coinHistory:invalid});
 assert.equal(recovered.coins,saved.coins);
 assert.equal(recovered.coinHistory,undefined);
}
console.log("PASS paid buys, batch order, exact spend, live/return, reload and damaged optional history");
