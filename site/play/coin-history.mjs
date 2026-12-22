// Display receipts only. Balances and equipment always come from settlement.
import {GROUP_IDS} from "./battle-group.mjs?v=group-001";
import {GROUP_CLASSES,isGroupClass} from "./battle-group-classes.mjs?v=group-001";
import {ARMOUR_SLOTS,ARMOUR_TIER_LABELS} from "./armour.mjs?v=bal-002";
import {ITEM_GRADES,isEquipmentItem} from "./smith.mjs?v=gear-a3";

const LIMIT=10;
const item=value=>value&&({grade:value.grade,quality:value.quality});
function receipt({member,classId,itemId,from,to,cost}){
 return {member,classId,itemId,from:item(from),to:item(to),cost};
}
export function recordSpending(state,purchases){
 if(!state.arenaOnly||!purchases.length)return state;
 const latest=purchases.slice(-LIMIT).reverse().map(receipt);
 const items=latest.concat(state.coinHistory?.items??[]).slice(0,LIMIT);
 const unread=Math.min(Number.MAX_SAFE_INTEGER,(state.coinHistory?.unread??0)+purchases.length);
 return {...state,coinHistory:{items,unread}};
}
function valid(row){
 if(!row||!GROUP_IDS.includes(row.member)||!isGroupClass(row.classId)||
    !Number.isSafeInteger(row.cost)||row.cost<=0||!isEquipmentItem(row.to)||
    (row.from!==null&&!isEquipmentItem(row.from)))return false;
 const c=GROUP_CLASSES[row.classId];
 return row.itemId===c.loadout||ARMOUR_SLOTS.some(slot=>row.itemId===slot.id+":"+c.armour);
}
export function readCoinHistory(log){
 // Missing or malformed optional receipts must never lock a player out.
 if(!Number.isSafeInteger(log?.unread)||log.unread<0||!Array.isArray(log.items)||!log.items.length||
    log.items.length>LIMIT||!log.items.every(valid))return {};
 return {coinHistory:{unread:log.unread,items:log.items.map(receipt)}};
}
export function describePurchase(row){
 const c=GROUP_CLASSES[row.classId];
 const slot=ARMOUR_SLOTS.find(s=>row.itemId===s.id+":"+c.armour);
 const name=slot?({head:"Helmet",arms:"Arm guards",torso:"Body armour",legs:"Leg guards"})[slot.id]+" · "+ARMOUR_TIER_LABELS[c.armour]:c.weaponLabel;
 const gear=v=>v?(v.grade?ITEM_GRADES[v.grade]+" · ":"")+v.quality[0].toUpperCase()+v.quality.slice(1):"New";
 return {name,owner:"Fighter "+(GROUP_IDS.indexOf(row.member)+1),
  change:gear(row.from)+" → "+gear(row.to),price:"−"+row.cost.toLocaleString("en-GB")+(row.cost===1?" coin":" coins")};
}
