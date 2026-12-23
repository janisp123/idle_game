// Fixed seventh-slot comparison. Run with Node, no account, saves or network.
import assert from "node:assert/strict";
import {parseArgs} from "node:util";
import {GROUP_CLASSES,GROUP_CLASS_IDS} from "../site/play/battle-group-classes.mjs";
import {buildGroupCloneTeam} from "../site/play/battle-group-clones.mjs";
import {rankProfile} from "../site/play/battle-group-rank.mjs";
import {seededCombatRandom} from "../site/play/combat.mjs";
import {GROUP_ARENAS} from "../site/play/arenas.mjs";
import {resolveTeamBattle} from "../site/play/team-combat.mjs";
const {values}=parseArgs({options:{
  seed:{type:"string",default:"20261223"},cycles:{type:"string",default:"1"},
  revision:{type:"string",default:"2"},part:{type:"string",default:"0"},parts:{type:"string",default:"1"}
}});
const [seed,cycles,revision,part,parts]=["seed","cycles","revision","part","parts"].map(k=>Number(values[k]));
assert([seed,cycles,revision,part,parts].every(Number.isInteger)&&seed>=0&&seed<=0xffffffff&&
 cycles>=1&&cycles<=50&&[2,3].includes(revision)&&part>=0&&part<parts&&parts<=64);
const bank=new Map(),{shared,envelope}=rankProfile(7);
for(let i=0;i<200&&bank.size<GROUP_CLASS_IDS.length;i++){
 for(const a of buildGroupCloneTeam(envelope,shared,i,10,7,Array(7).fill(50),true,true,true)){
  assert.equal(a.classLevel,50);bank.set(a.classId,a);
 }
}
assert.equal(bank.size,GROUP_CLASS_IDS.length);
const rules={player:50,enemy:50,groupCombatRules:10,arenaLayoutRevision:1,arenaTactics:1,
 teamInstincts:1,teamFocus:1,classInstincts:true,partyWideBuffs:true,classKitRevision:revision,settlementOnly:true};
const cores={
 mixed:["oathkeeper","lifekeeper","blademaster","longshot","flameweaver","beastcaller"],
 physical:["dreadguard","bloodsage","linebreaker","ragebreaker","nightblade","windbow"],
 caster:["grimwarden","wellspring","frostweaver","galescourge","gravebinder","spiritcaller"]
};
const opponents={
 burst:["grovewarden","trickblade","blademaster","longshot","flameweaver","blackbow","ironfist"],
 balanced:["dreadguard","lifekeeper","linebreaker","longshot","frostweaver","shadebinder","war_dancer"],
 sustain:["oathkeeper","bloodsage","wellspring","ragebreaker","flameweaver","windbow","wardchanter"]
};
const supports=GROUP_CLASS_IDS.filter(id=>GROUP_CLASSES[id].role==="support");
assert.equal(supports.length,5);
const rows=[],roll=seededCombatRandom(seed);
let index=0;
for(let cycle=0;cycle<cycles;cycle++)for(const [core,base] of Object.entries(cores))
 for(const [enemy,rivals] of Object.entries(opponents))for(const arena of GROUP_ARENAS){
  const matchSeed=Math.floor(roll()*2**32);
  const rotate=ids=>{const open=ids.filter(id=>!base.includes(id));return open[Math.floor(roll()*open.length)];};
  const slots={...Object.fromEntries(supports.map(id=>[id,id])),
   damage:rotate(["swiftblade","ragebreaker","longshot","flameweaver","blackbow","linebreaker","nightblade","galescourge"]),
   healer:rotate(["lifekeeper","wellspring","bloodsage"]),tank:rotate(["grovewarden","grimwarden","oathkeeper","dreadguard"])};
  if(index++%parts!==part)continue;
  for(const level of [30,40,50]){
   const roster=ids=>ids.map((id,i)=>({...bank.get(id),name:"Member "+(i+1),recruitLevel:level}));
   const other=roster(rivals);
   for(const [slot,id] of Object.entries(slots)){
    const team=roster([...base,id]);
    for(const mirror of [0,1]){
     const r=resolveTeamBattle(...(mirror?[other,team]:[team,other]),matchSeed,arena,rules);
     const cap=r.reason==="simulation_limit";
     if(cap)assert.equal(r.outcome,"double_death");
     const outcome=r.outcome==="double_death"?(cap?"cap":"draw"):
       r.outcome===(mirror?"defeat":"victory")?"win":"loss";
     rows.push({revision,matchSeed,core,enemy,arena:arena.id,level,slot,id,mirror,outcome,rounds:r.rounds});
    }
   }
  }
 }
process.stdout.write(JSON.stringify(rows)+"\n");
