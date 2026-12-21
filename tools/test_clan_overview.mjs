import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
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

test("Barracks is the visible default and slots follow its earned level",()=>{
 const view={summary:element(),name:element(),level:element(),rank:element(),join:element(),xp:element()};
 const clan={name:"RealClan",rank:null,activeBuilding:"barracks"};
 renderClanOverview(view,{...clan,level:1,barracksLevel:0,memberCapacity:10,worldBossXP:9});
 assert.equal(view.level.textContent,"Lv 1 · Barracks Lv 0 · 10 member slots");
 renderClanOverview(view,{...clan,level:2,barracksLevel:1,memberCapacity:15,worldBossXP:10});
 assert.equal(view.level.textContent,"Lv 2 · Barracks Lv 1 · 15 member slots");
 renderClanOverview(view,{name:"RealClan",level:1,rank:null});
 assert.equal(view.level.textContent,"Lv 1");
});

test("clan overview binds the shipped page and refreshes with or without XP",async t=>{
 const html=readFileSync(new URL("../site/play/index.html",import.meta.url),"utf8");
 const nodes=new Map();
 for(const [,id,attrs] of html.matchAll(/<[^<>]+? id="([^"]+)"([^<>]*)>/g)){
  nodes.set(id,{...element(),hidden:/\bhidden\b/.test(attrs)});
 }
 const panel=nodes.get("alphaClanPanel"),summary=nodes.get("clanOverview");
 let toggle,requests=0,clan={name:"RealClan",level:1,rank:7};
 panel.addEventListener=(event,listener)=>{assert.equal(event,"toggle");toggle=listener;};
 t.mock.method(globalThis,"fetch",async path=>{
  assert.equal(path,"/clans/mine/");requests++;
  return {ok:true,json:async()=>({clan})};
 });
 for(const [key,value] of Object.entries({
  window:{parent:{}},location:{pathname:"/lab-game/index.html",search:""},
  document:{getElementById:id=>nodes.get(id)??null}
 })){
  const previous=Object.getOwnPropertyDescriptor(globalThis,key);
  Object.defineProperty(globalThis,key,{configurable:true,value});
  t.after(()=>previous?Object.defineProperty(globalThis,key,previous):delete globalThis[key]);
 }
 await import("../site/play/clan-overview.mjs?shipped-page");
 assert.equal(typeof toggle,"function","shipped markup must bind clan refresh");
 assert.equal(requests,0,"closed panel must not fetch");
 const xp=nodes.get("clanOverviewWorldBossXP");
 assert.equal(xp.hidden,true,"XP must start hidden in shipped markup");
 panel.open=true;
 await toggle();
 assert.equal(summary.hidden,false);
 assert.equal(nodes.get("clanOverviewName").textContent,"RealClan");
 assert.equal(nodes.get("clanOverviewRank").textContent,"Clan Wars #7");
 assert.equal(xp.hidden,true);
 clan={...clan,activeBuilding:"barracks",barracksLevel:1,memberCapacity:15,level:2,worldBossXP:10};
 await toggle();
 assert.equal(requests,2);
 assert.equal(xp.hidden,false);
 assert.equal(xp.textContent,"World Boss XP: 10");
 assert.equal(nodes.get("clanOverviewLevel").textContent,"Lv 2 · Barracks Lv 1 · 15 member slots");
 clan={name:"RealClan",level:1,rank:7};
 await toggle();
 assert.equal(requests,3);
 assert.equal(summary.hidden,false);
 assert.equal(xp.hidden,true);
 assert.equal(xp.textContent,"");
});
