import test from "node:test";
import assert from "node:assert/strict";
import {setTimeout as delay} from "node:timers/promises";
import {createArenaBoard} from "../site/play/arena-board.mjs";
import {createBattleScreen} from "../site/play/shared-battle-screen.mjs";
import {raidPainter} from "../site/play/raid-playback.mjs";

class Element {
 children=[];style={};dataset={};attrs={};
 setAttribute(name,value){this.attrs[name]=String(value);}
 append(...children){for(const node of children){node.parent=this;this.children.push(node);}}
 replaceChildren(...children){this.children=[];this.append(...children);}
 remove(){const p=this.parent;if(p)p.children=p.children.filter(child=>child!==this);}
}
globalThis.document={createElementNS:()=>new Element(),addEventListener(){},hidden:false};
const find=(root,attr)=>root.children.flatMap(n=>[...(attr in n.attrs?[n]:[]),...find(n,attr)]);
const token=(board,id)=>find(board,"data-fighter").find(n=>n.attrs["data-fighter"]===id);
const deaths=board=>find(board,"data-death-event");
const ids=["player:0","player:1","enemy:0","enemy:1"];
const health=(values)=>Object.fromEntries(ids.map((id,i)=>[id,{x:i,y:0,size:1,hp:values[i],maxHP:10}]));
const e=(values,options={})=>({vitals:health(values),...options});
const model=events=>({events,boardWidth:5,boardHeight:1,names:Object.fromEntries(ids.map(id=>[id,id])),
 formation:ids.map(id=>({id,side:id.split(":")[0]}))});

test("Arena hides a defeated base token and the fall expires with no next frame",async()=>{
 const board=new Element(),renderer=createArenaBoard(board);
 renderer.open(model([e([10,10,10,10]),e([10,10,0,10]),e([10,10,0,0]),e([10,10,0,0])]),true);
 renderer.draw(0);
 renderer.draw(3,undefined,undefined,true);
 assert.equal(token(board,ids[2]).style.visibility,"hidden");
 assert.equal(token(board,ids[3]).style.visibility,"hidden");
 assert.deepEqual(deaths(board).map(n=>n.attrs["data-death-event"]),["1","2"]);
 renderer.draw(3,undefined,undefined,true);
 assert.equal(deaths(board).length,2);
 await delay(410);
 assert.equal(deaths(board).length,0);
 assert.equal(token(board,ids[2]).style.visibility,"hidden");
 renderer.draw(1); // Seeking into old history is not active playback.
 assert.equal(deaths(board).length,0);
 renderer.close();
});

test("an early raid knockout clears while an unrelated attack holds the cursor",async()=>{
 const board=new Element(),root=new Element(),screen=createBattleScreen(root,board);
 const raid=screen.port("raid");
 screen.activate("raid");
 const fight=model([
  e([10,10,10,10]),
  e([10,10,9,10],{actor:ids[0],target:ids[2],damage:1}),
  e([10,10,9,0],{actor:ids[1],target:ids[3],damage:10})
 ]);
 fight.beats=[{at:1500,after:0,steps:{[ids[0]]:{x:1,y:0}},origins:{[ids[0]]:1}}];
 fight.needs=[null,[[ids[0],1]],[]];
 raid.open(fight);
 const paint=raidPainter(raid,fight);
 paint(0,0);
 const view=paint(100,2);
 assert.equal(view.motion.index,0);
 assert.equal(view.frame.positions[ids[3]].hp,0);
 assert.equal(token(board,ids[3]).style.visibility,"hidden");
 assert.deepEqual(deaths(board).map(n=>n.attrs["data-death-event"]),["2"]);
 assert.deepEqual(view.frame.arrows.map(a=>[a.eventIndex,a.amount]),[[2,10]]);
 await delay(410);
 assert.equal(deaths(board).length,0);
 assert.equal(token(board,ids[3]).style.visibility,"hidden");
 assert.equal(paint(110,2).motion.index,0);
 screen.activate("arena");screen.activate("raid");
 assert.equal(deaths(board).length,0);
 assert.equal(token(board,ids[3]).style.visibility,"hidden");
 raid.close();
});

test("a long foreground gap restores the current board without animating skipped deaths",()=>{
 let now=0;
 const board=new Element(),renderer=createArenaBoard(board,()=>now);
 renderer.open(model([e([10,10,10,10]),e([10,10,0,10]),e([10,10,0,0])]),true);
 renderer.draw(0);
 now=1600;
 renderer.draw(2,undefined,undefined,true);
 assert.equal(token(board,ids[2]).style.visibility,"hidden");
 assert.equal(token(board,ids[3]).style.visibility,"hidden");
 assert.equal(deaths(board).length,0);
 renderer.close();
});
