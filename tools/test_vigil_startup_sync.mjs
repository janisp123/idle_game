import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import vm from "node:vm";

const source=readFileSync(new URL("../account_lab/vigil_lab/client.mjs",import.meta.url),"utf8").replace(/\r\n/g,"\n").replace(/^import[^\n]*\n/,"");
const turn=()=>new Promise(resolve=>setImmediate(resolve));

async function setup({refuseWrites=false,device=new Map(),remote,context="ctx",holdWrite,refuseAt,refusalStatus=409}={}){
 const origin="https://vigil.example.test",listeners=new Map(),storage=new Map(),elements=new Map(),events=[];
 let ready=false,attempts=0; const posted=[];
 const el=id=>{
  if(!elements.has(id))elements.set(id,{textContent:"",hidden:false,disabled:false,dataset:{},
   addEventListener:(type,fn)=>listeners.set(id+":"+type,fn),querySelector:()=>({})});
  return elements.get(id);
 };
 const notice=el("#accountAlert"),classes=new Set();
 notice.setAttribute=(key,value)=>{notice[key]=String(value);};
 notice.classList={toggle(name,on){if(on)classes.add(name);else classes.delete(name);return on;},
  contains:name=>classes.has(name)};
 const game=el("#game"),form=el("#logout");
 const area=map=>({getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v),removeItem:k=>map.delete(k)});
 game.contentWindow={postMessage(data,target){
  assert.equal(target,origin);
  posted.push(data);
 }};
 game.contentDocument={querySelector:()=>ready?{}:null};
 form.elements={csrfmiddlewaretoken:{value:"local-csrf"}};
 form.submit=()=>events.push("logout");
 const window={location:{origin},confirm:()=>false,addEventListener:(type,fn)=>listeners.set("window:"+type,fn)};
 const initial={settledAtMs:1000,coins:0}, settled={settledAtMs:2000,coins:42};
 vm.runInNewContext(source,{
  window,location:window.location,document:{querySelector:id=>["[data-clan-presence]","#playerNameForm","#guestSaveChoice","#accountClanWars","#accountCasualPvp"].includes(id)?null:el(id),getElementById:()=>null}, GUEST_SAVE_KEY:"guest",MANAGER_SAVE_KEY:"manager",
  sessionStorage:area(storage),localStorage:area(device),Date,TextEncoder,
  setTimeout:()=>({}),clearTimeout:()=>{},setInterval:()=>({}),clearInterval:()=>{},
  fetch:async(_url,options)=>{
   if(options.method==="GET")return {ok:true,json:async()=>(remote??{context,revision:7,snapshot:initial})};
   attempts++;
   const data=JSON.parse(options.body);events.push({method:options.method,data});
   if(holdWrite)await holdWrite;
   return refuseWrites||attempts===refuseAt?{ok:false,status:refuseWrites?503:refusalStatus}:{ok:true,json:async()=>({revision:data.revision+1})};
  },
 });
 await turn();
 function signal({origin:from=origin,validSource=true}={}) {
  listeners.get("window:message")({origin:from,source:validSource?game.contentWindow:{},data:"vigil:account-game-ready"});
 }
 return {events,storage,initial,settled,signal,posted,get attempts(){return attempts;},el,
  requestReset(snapshot){listeners.get("#game:vigil:reset-requested")?.({detail:JSON.stringify(snapshot)});},
  finish(){ready=true;storage.set("manager",JSON.stringify(settled));},
  startRaid(snapshot){storage.set("manager",JSON.stringify(snapshot));listeners.get("#game:vigil:raid-started")?.();},
  logout(){listeners.get("#logout:submit")({preventDefault(){}});},
  load(){listeners.get("#game:load")();},
 };
}

test("login uploads the settled snapshot once without a timer or manual sync",async()=>{
 const x=await setup();
 x.signal();await turn();assert.equal(x.attempts,0,"must not upload the server snapshot before settlement");
 x.finish();
 x.signal({origin:"https://another.example.test"});x.signal({validSource:false});
 await turn();assert.equal(x.attempts,0);
 x.signal();x.load();await turn();
 assert.equal(x.attempts,1);
 assert.deepEqual(x.events[0].data,{context:"ctx",revision:7,snapshot:x.settled});
 assert.match(x.el("#accountStatus").textContent,/Saved to account/);
});

test("logout during startup waits for actual settlement before submitting",async()=>{
 const x=await setup();x.logout();await turn();assert.deepEqual(x.events,[]);
 x.finish();x.signal();await turn();
 assert.equal(x.events.length,2);
 assert.deepEqual(x.events[0].data.snapshot,x.settled);
 assert.equal(x.events[1],"logout");assert.equal(x.storage.has("manager"),false);
});

test("failed immediate upload prevents automatic logout and retains the settled snapshot",async()=>{
 const x=await setup({refuseWrites:true});x.logout();x.finish();x.signal();await turn();
 assert.equal(x.events.includes("logout"),false);
 assert.equal(x.storage.get("manager"),JSON.stringify(x.settled));
 assert.match(x.el("#accountStatus").textContent,/unavailable/);
});

function openRules({now,account="first",session="session-a",device=new Map(),tab=new Map()}={}){
 const rules={dataset:{rulesContext:session,rulesPreference:account},shown:false,
  addEventListener(type,fn){if(type==="close")this.onClose=fn;},
  showModal(){this.shown=true;}};
 const area=map=>({getItem:key=>map.get(key)??null,setItem:(key,value)=>map.set(key,value),removeItem:key=>map.delete(key)});
 const handling=source.slice(source.indexOf("const rules ="),source.indexOf("\n\nconst status"));
 vm.runInNewContext(handling,{document:{getElementById:()=>rules},Date:{now:()=>now},localStorage:area(device),sessionStorage:area(tab)});
 return {shown:rules.shown,choose(value){rules.returnValue=value;rules.onClose();}};
}
test("24-hour rules snooze survives a new sign-in, is account-specific and expires",()=>{
 const now=1_800_000_000_000,device=new Map(),hours=24*60*60*1000;
 const x=openRules({now,device});assert.equal(x.shown,true);x.choose("snooze");
 assert.equal(openRules({now:now+hours-1,device,session:"session-b"}).shown,false);
 assert.equal(openRules({now:now+1000,device,account:"different-account"}).shown,true);
 assert.equal(openRules({now:now+hours,device,session:"session-c"}).shown,true);
});
test("ordinary Close hides the rules for the current sign-in only",()=>{
 const now=1_800_000_000_000,device=new Map(),tab=new Map();
 openRules({now,device,tab}).choose("close");
 assert.equal(device.size,0);
 assert.equal(openRules({now,device,tab}).shown,false);
 assert.equal(openRules({now,device,tab,session:"new-sign-in"}).shown,true);
});

const raidSnapshot={settledAtMs:2000,coins:42,raidRun:{startedAtMs:2000,level:10}};
test("starting a raid immediately sends the new save without pressing Sync save",async()=>{
 const device=new Map(),x=await setup({device});x.finish();x.signal();await turn();
 x.startRaid(raidSnapshot);
 assert.equal(device.size,1,"persist before a browser can close");
 await turn();
 assert.deepEqual(x.events.at(-1).data.snapshot,raidSnapshot);
 assert.equal(x.events.at(-1).data.revision,8);
 assert.equal(device.size,0,"remove only after the save is acknowledged");
});
test("reopening with the same account session can recover a raid not yet uploaded",async()=>{
 const device=new Map(),x=await setup({device,refuseWrites:true});x.finish();x.signal();await turn();
 x.startRaid(raidSnapshot);
 const reopened=await setup({device});
 assert.deepEqual(JSON.parse(reopened.storage.get("manager")),raidSnapshot);
 const other=await setup({device,context:"other"});
 assert.deepEqual(JSON.parse(other.storage.get("manager")),other.initial);
 assert.equal(device.size,1,"other sessions cannot consume this checkpoint");
 const newer={settledAtMs:3000,coins:100};
 const conflict=await setup({device,remote:{context:"ctx",revision:9,snapshot:newer}});
 assert.deepEqual(JSON.parse(conflict.storage.get("manager")),newer,"never overwrite a different newer save");
});

test("an opening save that reaches the server just before close does not lose the raid",async()=>{
 const device=new Map();
 let complete;
 const holdWrite=new Promise(resolve=>{complete=resolve;});
 const x=await setup({device,holdWrite});x.finish();x.signal();await turn();
 x.startRaid(raidSnapshot);
 const reopened=await setup({device,remote:{context:"ctx",revision:8,snapshot:{coins:42,settledAtMs:2000}}});
 assert.deepEqual(JSON.parse(reopened.storage.get("manager")),raidSnapshot);
 complete();await turn();
});

test("if a raid write reached the server before its acknowledgement, load it once",async()=>{
 const device=new Map(),x=await setup({device,refuseWrites:true});x.finish();x.signal();await turn();
 x.startRaid(raidSnapshot);
 const reopened=await setup({device,remote:{context:"ctx",revision:8,snapshot:raidSnapshot}});
 assert.deepEqual(JSON.parse(reopened.storage.get("manager")),raidSnapshot);
 assert.equal(device.size,0,"the server copy supersedes the pending checkpoint");
});

// The real account client must serialize a fresh personal reset and acknowledge
// only the revision-protected server response. No production credentials.
test("reset replaces the personal snapshot only after the account PUT",async()=>{
 const device=new Map(),x=await setup({device});x.finish();x.signal();await turn();
 const fresh={settledAtMs:3000,coins:0}; x.requestReset(fresh); await turn();
 assert.deepEqual(x.events.at(-1).data,{context:"ctx",revision:8,snapshot:fresh});
 assert.deepEqual(JSON.parse(x.storage.get("manager")),fresh);
 assert.ok(x.posted.includes("vigil:reset-committed"));
});

test("failed personal reset keeps the saved state and is not acknowledged",async()=>{
 const x=await setup({refuseWrites:true});x.finish();x.signal();await turn();
 const prior=x.storage.get("manager");x.requestReset({settledAtMs:3000,coins:0});await turn();
 assert.equal(x.storage.get("manager"),prior);
 assert.ok(x.posted.includes("vigil:reset-failed"));
 assert.ok(!x.posted.includes("vigil:reset-committed"));
 assert.equal(x.el("#game").inert,true,"ambiguous reply must reload, never replay old progress");
});

test("reset cannot consume a different account's pending raid checkpoint",async()=>{
 const device=new Map(),raid=JSON.stringify({context:"other",revision:7,snapshot:JSON.stringify(raidSnapshot),savedAt:Date.now()});
 device.set("vigil-pending-personal-raid-v1",raid);
 const x=await setup({device});x.finish();x.signal();await turn();x.requestReset({settledAtMs:3000,coins:0});await turn();
 assert.ok(x.posted.includes("vigil:reset-committed"));
 assert.equal(device.get("vigil-pending-personal-raid-v1"),raid);
});

test("stale reset revision cannot overwrite the account or replay an old save",async()=>{
 const x=await setup({refuseAt:2});x.finish();x.signal();await turn();
 const prior=x.storage.get("manager");x.requestReset({settledAtMs:3000,coins:0});await turn();
 assert.equal(x.events.at(-1).data.revision,8);assert.equal(x.storage.get("manager"),prior);
 assert.ok(x.posted.includes("vigil:reset-failed"));assert.equal(x.el("#game").inert,true);
 assert.equal(x.el("#accountAlert").role,"alert");
 assert.match(x.el("#accountAlert").textContent,/Reset could not be confirmed/);
 x.requestReset({settledAtMs:4000,coins:0});await turn();assert.equal(x.attempts,2);
});

test("successful reset removes only its previous pending raid checkpoint",async()=>{
 const device=new Map(),x=await setup({device});x.finish();x.signal();await turn();
 device.set("vigil-pending-personal-raid-v1",JSON.stringify({context:"ctx",revision:8,snapshot:JSON.stringify(raidSnapshot),savedAt:Date.now()}));
 x.requestReset({settledAtMs:3000,coins:0});await turn();
 assert.ok(x.posted.includes("vigil:reset-committed"));assert.equal(device.size,0);
});

test("conflicting ordinary saves freeze sync with a neutral notice",async()=>{
 const x=await setup({refuseAt:1});x.finish();x.signal();await turn();
 const notice=x.el("#accountAlert");
 assert.equal(notice.role,"status");
 assert.ok(notice.classList.contains("vigil-save-info"));
 assert.match(notice.textContent,/hasn’t synced/);
 assert.equal(x.el("#game").inert,true);
});
