import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import vm from "node:vm";

const source=readFileSync(new URL("../account_lab/vigil_lab/client.mjs",import.meta.url),"utf8").replace(/^import[^\n]*\n/,"");
const turn=()=>new Promise(resolve=>setImmediate(resolve));

async function setup({refuseWrites=false}={}){
 const origin="https://vigil.example.test",listeners=new Map(),storage=new Map(),elements=new Map(),events=[];
 let ready=false,attempts=0;
 const el=id=>{
  if(!elements.has(id))elements.set(id,{textContent:"",hidden:false,disabled:false,
   addEventListener:(type,fn)=>listeners.set(id+":"+type,fn),querySelector:()=>({})});
  return elements.get(id);
 };
 const game=el("#game"),form=el("#logout");
 game.contentWindow={};game.contentDocument={querySelector:()=>ready?{}:null};
 form.elements={csrfmiddlewaretoken:{value:"local-csrf"}};
 form.submit=()=>events.push("logout");
 const window={location:{origin},confirm:()=>false,addEventListener:(type,fn)=>listeners.set("window:"+type,fn)};
 const initial={settledAtMs:1000,coins:0}, settled={settledAtMs:2000,coins:42};
 vm.runInNewContext(source,{
  window,document:{querySelector:el,getElementById:()=>null}, GUEST_SAVE_KEY:"guest",MANAGER_SAVE_KEY:"manager",
  sessionStorage:{getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)},
  setTimeout:()=>({}),clearTimeout:()=>{},setInterval:()=>({}),clearInterval:()=>{},
  fetch:async(_url,options)=>{
   if(options.method==="GET")return {ok:true,json:async()=>({context:"ctx",revision:7,snapshot:initial})};
   attempts++;
   const data=JSON.parse(options.body);events.push({method:options.method,data});
   return refuseWrites?{ok:false,status:503}:{ok:true,json:async()=>({revision:8})};
  },
 });
 await turn();
 function signal({origin:from=origin,validSource=true}={}) {
  listeners.get("window:message")({origin:from,source:validSource?game.contentWindow:{},data:"vigil:account-game-ready"});
 }
 return {events,storage,initial,settled,signal,get attempts(){return attempts;},el,
  finish(){ready=true;storage.set("manager",JSON.stringify(settled));},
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
