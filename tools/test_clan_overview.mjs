import {test} from "node:test";
import assert from "node:assert/strict";
import {rankedClanStyle,renderClanOverview} from "../site/play/clan-overview.mjs";
const element=()=>({textContent:"",hidden:true,dataset:{}});
test("top ten only uses the highest gear style with explicit rank text",()=>{
 const view={summary:element(),name:element(),level:element(),rank:element(),join:element()};
 assert.equal(rankedClanStyle(10),"S");
 for(const bad of [0,11,-1,null,"1",1.5])assert.equal(rankedClanStyle(bad),null);
 renderClanOverview(view,{name:"RealClan",level:1,rank:10});
 assert.equal(view.name.textContent,"RealClan");
 assert.equal(view.name.dataset.gearGrade,"S");
 assert.equal(view.level.textContent,"Lv 1");
 assert.equal(view.rank.textContent,"Clan Wars #10");
 assert.equal(view.summary.hidden,false);
 assert.equal(view.join.hidden,true);
 renderClanOverview(view,{name:"RealClan",level:1,rank:11});
 assert.equal(view.name.dataset.gearGrade,undefined);
 assert.equal(view.rank.textContent,"Clan Wars #11");
 renderClanOverview(view,null);
 assert.equal(view.summary.hidden,true);
 assert.equal(view.join.hidden,false);
 assert.equal(view.name.textContent,"");
 assert.equal(view.rank.hidden,true);
});
test("only present nonnegative World Boss XP is readable in a member's clan panel",()=>{
 const view={summary:element(),name:element(),level:element(),rank:element(),join:element(),xp:element()};
 const clan={name:"RealClan",level:1,rank:null};
 for(const n of [0,2]){renderClanOverview(view,{...clan,worldBossXP:n});
  assert.equal(view.xp.hidden,false);assert.equal(view.xp.textContent,"World Boss XP: "+n);}
 for(const n of [undefined,null,-1,"2",1.3]){renderClanOverview(view,{...clan,worldBossXP:n});
  assert.equal(view.xp.hidden,true);assert.equal(view.xp.textContent,"");}
 renderClanOverview(view,null);assert.equal(view.xp.textContent,"");
});
