import test from "node:test";
import assert from "node:assert/strict";
import {createArenaPlayback, arenaFrameHoldMs} from "../site/play/arena-playback.mjs";
const board=(key,bout)=>({key,bout,board:{events:[{type:"engage"},{type:"move"},{damage:7},{healing:3},{type:"victory"}]}});
const tick=(play,p,now,index,committed)=>play.advance({preview:p,now,liveIndex:index,committed});

test("late renders still show every event, with extra time to read healing and damage",()=>{
 const a=board("a",0), b=board("b",1), c=board("c",2), play=createArenaPlayback();
 assert.equal(tick(play,a,0,3).index,0);
 assert.equal(tick(play,b,10000,0).index,1);
 let hit=tick(play,b,20000,0); assert.equal(hit.preview,a); assert.equal(hit.index,2);
 assert.equal(tick(play,c,20000+arenaFrameHoldMs(a.board.events[2])-1,1).index,2);
 let heal=tick(play,c,30000,1); assert.equal(heal.preview,a); assert.equal(heal.index,3);
 assert.equal(tick(play,c,40000,1).index,4);
 let next=tick(play,c,50000,1); assert.equal(next.preview,c); assert.equal(next.index,0);
});

test("does not show uncommitted actions or a verdict; a reset can discard stale visuals",()=>{
 const a=board("a",0), play=createArenaPlayback();
 assert.equal(tick(play,a,0,0).index,0);
 assert.equal(tick(play,a,9000,0).index,0);
 assert.equal(tick(play,a,10000,1).index,1);
 assert.equal(tick(play,a,20000,2).index,2);
 assert.equal(tick(play,a,30000,3).index,3);
 assert.equal(tick(play,a,40000,3).index,3);
 assert.equal(tick(play,a,50000,3,"a").index,4);
 play.reset();
 assert.equal(tick(play,a,60000,3).index,0);
});

test("roster replacement in the same bout discards the old board",()=>{
 const play=createArenaPlayback(),a=board("a",0),b=board("b",0);
 tick(play,a,0,2);
 tick(play,a,1000,2);
 const frame=tick(play,b,1001,2);
 assert.equal(frame.preview,b);assert.equal(frame.index,0);
});

test("every movement, hit and heal gets the full two-second Chess Slow interval",()=>{
 for(const frame of [{type:"approach"},{damage:12},{healing:4}])assert.equal(arenaFrameHoldMs(frame),2000);
});

test("Arena names the source and recipient for each recorded hit and heal",async()=>{
 const {arenaActionCaption}=await import("../site/play/arena-playback.mjs");
 const names={"p:0":"Your fighter 1 (Knight)","e:0":"Enemy fighter 1 (Priest)"};
 assert.deepEqual(arenaActionCaption({actor:"p:0",target:"e:0",damage:12},names),{kind:"damage",text:"Your fighter 1 (Knight) → Enemy fighter 1 (Priest): 12 damage"});
 assert.deepEqual(arenaActionCaption({actor:"e:0",target:"e:0",healing:4},names),{kind:"heal",text:"Enemy fighter 1 (Priest) → self: 4 healing"});
 assert.equal(arenaActionCaption({type:"move"},names),null);
});
