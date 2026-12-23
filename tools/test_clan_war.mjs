import {test} from "node:test";
import assert from "node:assert/strict";
import {spawnSync} from "node:child_process";
import {fileURLToPath} from "node:url";
import {newArenaManager} from "../site/play/manager-lanes.mjs";
import {initialBattleGroup,selectGroupClass,GROUP_IDS} from "../site/play/battle-group.mjs";
import {resolveTeamBattle} from "../site/play/team-combat.mjs";
import {freezeCasualRoster,resolveClanWar,resolveRankedMatch} from "./pvp-casual.mjs";

function save(size=7,healers=false) {
  const state=newArenaManager(1770000000000,true);
  state.managerClock=null;
  state.privateMarker="Never send the save to a spectator";
  state.battleGroup=initialBattleGroup();
  if (healers) for (const id of GROUP_IDS) {
    state.battleGroup=selectGroupClass(state.battleGroup,id,"human","Cleric","lifekeeper");
  }
  for (const [i,id] of GROUP_IDS.entries()) {
    const m=state.battleGroup[id];
    m.recruitment={active:i<size,level:i<size?50:1,xp:0};
    m.classes[m.selected].mastery.level=50;
  }
  state.teamwork={level:50,xp:0};
  return state;
}

function run(fields,code=0) {
  const runner=fileURLToPath(new URL("./pvp-lab-runner.mjs",import.meta.url));
  const result=spawnSync(process.execPath,["--max-old-space-size=96",runner],{
    input:JSON.stringify({operation:"war",seed:137,...fields}),encoding:"utf8",
    timeout:8000,maxBuffer:512*1024,
  });
  assert.equal(result.status,code);
  assert.equal(result.stderr,"");
  if (code) return assert.equal(result.stdout,"");
  assert.ok(!result.stdout.includes("Never send"));
  assert.ok(Buffer.byteLength(result.stdout)<=512*1024);
  return JSON.parse(result.stdout);
}

function checkRelay(result,first,second) {
  let i=0,j=0,carry=[null,null];
  for (const leg of result.legs) {
    assert.ok(i<first.length&&j<second.length);
    assert.deepEqual([leg.first,leg.second],[i,j]);
    const {units,frames,playerCount}=leg.replay;
    const max=units.map(u=>u[3]),hp=leg.start.flat();
    assert.deepEqual(leg.start,[carry[0]??max.slice(0,playerCount),carry[1]??max.slice(playerCount)]);
    let prior=0;
    for (const [round,,id,,,value] of frames) {
      assert.ok(round>=prior&&round<=leg.rounds);
      prior=round;
      assert.ok(value>=0&&value<=max[id]);
      if (hp[id]===0) assert.equal(value,0);
      hp[id]=value;
    }
    assert.deepEqual(hp,leg.end.flat());
    if (leg.reason==="simulation_limit") {
      assert.equal(leg,result.legs.at(-1));
      assert.ok(leg.end.every(side=>side.some(Boolean)));
      assert.equal(result.outcome,"double_death");
      assert.equal(result.reason,"simulation_limit");
      return;
    }
    assert.equal(leg.reason,"knockout");
    const [a,b]=leg.end.map(side=>side.some(Boolean));
    assert.ok(!a||!b);
    assert.equal(leg.outcome,a?"victory":b?"defeat":"double_death");
    if (!a) i++;
    if (!b) j++;
    carry=[a?leg.end[0]:null,b?leg.end[1]:null];
  }
  assert.ok(i===first.length||j===second.length);
  assert.equal(result.outcome,i<first.length?"victory":j<second.length?"defeat":"double_death");
  assert.equal(result.reason,"relay_complete");
}

test("a fresh leg matches ranked play and the winner carries only remaining HP in either direction",()=>{
  const s=save(),a=[s,s,s],b=[s,s,s],original=JSON.stringify(s);
  // Under the new openings 137 carries an injured but intact second team.
  // 77 still demonstrates a knockout on each side before the first exchange ends.
  for(const seed of [137,77]){
    const result=resolveClanWar(a,b,seed);
    checkRelay(result,a,b);
    const {first,second,start,end,...opener}=result.legs[0];
    assert.deepEqual(opener,resolveRankedMatch(s,s,seed));
    assert.equal(JSON.stringify(s),original);
    assert.deepEqual(resolveClanWar(a,b,seed),result);
    if(seed===77){
      assert.ok(result.legs.some(l=>l.first===0&&l.second===1&&l.start[0].includes(0)));
      assert.ok(result.legs.some(l=>l.first===1&&l.second===1&&l.start[1].includes(0)));
    }else{
      assert.ok(result.legs.some(l=>l.first===0&&l.second===1&&l.start[0].includes(0)));
      assert.ok(result.legs.some(l=>l.first===2&&l.second===1&&l.start[1].includes(0)));
    }
  }
});

test("uneven clans fight to elimination, no queued member enters after the result",()=>{
  const a=[save(7),save(3),save(1)],b=[save(1)];
  for (const [first,second] of [[a,b],[b,a]]) {
    const result=run({first,second});
    checkRelay(result,first,second);
    assert.equal(result.legs.length,1);
  }
});

test("large clan replay keeps exact health even after frame reduction in the bounded worker",()=>{
  const s=save(),first=Array(32).fill(s),second=Array(32).fill(s);
  assert.ok(JSON.stringify({first,second}).length>512*1024);
  // Keep the original compressed 32v32 fixture and verify its new draw.
  // Exercise uninterrupted elimination as a separate full-size replay.
  const capped=run({first,second,seed:137});
  checkRelay(capped,first,second);
  assert.equal(capped.reason,"simulation_limit");
  assert.equal(capped.legs.length,10);
  assert.equal(capped.legs.at(-1).rounds,1024);
  assert.ok(capped.legs[0].replay.frames.length<resolveRankedMatch(s,s,137).replay.frames.length);
  const completed=run({first,second,seed:77});
  checkRelay(completed,first,second);
  assert.equal(completed.reason,"relay_complete");
  assert.equal(completed.legs.length,61);
});

test("a capped battle with survivors halts the war without awarding a knockout",()=>{
  const healer=save(7,true),first=[healer,save()],second=[healer];
  const result=run({first,second});
  checkRelay(result,first,second);
  assert.equal(result.reason,"simulation_limit");
  assert.equal(result.legs.length,1);
  assert.equal(result.legs[0].rounds,1024);
});

test("no caller HP, forged teams, empty sides, invalid seeds or out-of-range carry",()=>{
  const s=save(),a=[s];
  run({first:a,second:a,hp:[1]},1);
  assert.throws(()=>resolveClanWar(a,[s,{}],137),RangeError);
  assert.throws(()=>resolveClanWar([],a,137),RangeError);
  assert.throws(()=>resolveClanWar(a,a,-1),RangeError);
  const {fighters,combat}=freezeCasualRoster(s);
  for (const hp of [[10],Array(7).fill(0),Array(7).fill(-1),Array(7).fill(999999),Array(7).fill(1.5)]) {
    assert.throws(()=>resolveTeamBattle(fighters,fighters,137,{id:"open_field"},{
      ...combat,classKitRevision:2,settlementOnly:true,player:50,enemy:50,rankedCarryHP:{side:"player",hp},
    }),/Invalid clan relay health/);
  }
});
