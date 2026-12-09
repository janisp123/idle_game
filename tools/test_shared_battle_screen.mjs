import test from "node:test";
import assert from "node:assert/strict";
import {createBattleScreen} from "../site/play/shared-battle-screen.mjs";

test("one renderer switches between modes; inactive draws and closes cannot replace or clear the current fight",()=>{
 const calls=[],host={dataset:{},setAttribute(){}},root={dataset:{},hidden:true};
 const screen=createBattleScreen(root,host, {open:m=>calls.push(["open",m]),draw:i=>{calls.push(["draw",i]);return i;},close:()=>calls.push(["close"])});
 const arena=screen.port("arena"),raid=screen.port("raid"),world=screen.port("world"),tower=screen.port("tower");
 screen.activate("arena");arena.open("arena model");arena.draw(0);
 screen.activate("world");world.open("world model");world.draw(2);
 assert.equal(root.dataset.mode,"world");assert.equal(root.hidden,false);
 arena.draw(99);tower.close();raid.open("raid model");raid.draw(42);
 assert.deepEqual(calls.slice(-2),[["open","world model"],["draw",2]]);
 screen.activate("raid");raid.draw(3);
 assert.deepEqual(calls.slice(-2),[["open","raid model"],["draw",3]]);
 world.close();assert.equal(root.hidden,false);
 screen.activate("arena");arena.draw(7);
 assert.deepEqual(calls.slice(-2),[["open","arena model"],["draw",7]]);
 assert.equal(host.dataset.frame,"7");
});
