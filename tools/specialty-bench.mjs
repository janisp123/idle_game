// Developer-only paired Arena sample. --battles counts measured fights PER revision.
// Use --battles 10000 --seed 20261222 for a larger sample. No saves or UI.
import assert from "node:assert/strict";
import {parseArgs} from "node:util";
import {performance} from "node:perf_hooks";
import {GROUP_CLASS_IDS} from "../site/play/battle-group-classes.mjs";
import {buildGroupCloneTeam} from "../site/play/battle-group-clones.mjs";
import {rankProfile} from "../site/play/battle-group-rank.mjs";
import {seededCombatRandom} from "../site/play/combat.mjs";
import {GROUP_ARENAS} from "../site/play/arenas.mjs";
import {BASE_CLASS_KIT_REVISION as base,SPECIALIZATION_KIT_REVISION as candidate} from "../site/play/class-kits.mjs";
import {resolveTeamBattle} from "../site/play/team-combat.mjs";

const {values}=parseArgs({options:{seed:{type:"string",default:"20261222"},battles:{type:"string",default:"96"},level:{type:"string"}}});
const only=values.level===undefined?null:Number(values.level);
assert(only===null||[30,40,50].includes(only));
const seed=Number(values.seed),battles=Number(values.battles);
assert(Number.isInteger(seed)&&seed>=0&&seed<=0xffffffff,"Use an unsigned 32-bit seed");
assert(Number.isInteger(battles)&&battles>=2&&battles<=100000&&battles%2===0,"Use an even battle count from 2 to 100000");
const roll=seededCombatRandom(seed),levels=[30,40,50],bank=new Map();
// Hold rank, equipment and mastery fixed. Only the recruit level varies.
const {shared,envelope}=rankProfile(7);
for(let i=0;i<200&&bank.size<GROUP_CLASS_IDS.length;i++){
  const roster=buildGroupCloneTeam(envelope,shared,i,10,7,Array(7).fill(50),true,true,true);
  for(const a of roster){
    assert.equal(a.classLevel,50);
    bank.set(a.classId,a);
  }
}
assert.equal(bank.size,GROUP_CLASS_IDS.length);
const rules={player:50,enemy:50,groupCombatRules:10,arenaLayoutRevision:1,arenaTactics:1,
  teamInstincts:1,teamFocus:1,classInstincts:true,partyWideBuffs:true};
const empty=()=>({wins:0,losses:0,draws:0,caps:0,rounds:0,ms:0});
const rows=levels.map(level=>({level,classes:new Set(),changed:0,[base]:empty(),[candidate]:empty()}));
const verified=new Set();
function verify(args,settings,result){
  const replay=resolveTeamBattle(...args,{...settings,settlementOnly:false});
  const deathRounds=args[0].map((_,i)=>replay.events.find(e=>e.vitals["player:"+i].hp===0)?.round??null);
  const {outcome,reason,rounds}=replay;
  assert.deepEqual(result,{outcome,reason,rounds,deathRounds},"Replay and settlement diverged");
  assert.deepEqual(result,resolveTeamBattle(...args,settings),"Unstable settlement");
}
let deck,cursor,matchSeed,terrain,size,teams;
for(let pair=0;pair<battles/2;pair++){
  const row=rows[pair%3],scenario=Math.floor(pair/3);
  if(pair%3===0){
    size=scenario%2?7:3;
    terrain=GROUP_ARENAS[Math.floor(scenario/2)%GROUP_ARENAS.length];
    matchSeed=Math.floor(roll()*2**32);
    if(scenario%GROUP_CLASS_IDS.length===0){
      deck=[...GROUP_CLASS_IDS];cursor=0;
      for(let i=deck.length-1;i>0;i--){
        const j=Math.floor(roll()*(i+1));
        [deck[i],deck[j]]=[deck[j],deck[i]];
      }
    }
    teams=[[],[]];
    for(let i=0;i<size*2;i++)teams[i%2].push(deck[cursor++%deck.length]);
  }
  if(only&&row.level!==only)continue;
  const [a,b]=teams.map(ids=>ids.map((id,i)=>{
    row.classes.add(id);
    return {...bank.get(id),name:"Member "+(i+1),recruitLevel:row.level};
  }));
  for(const mirror of [0,1]){
    const args=mirror?[b,a,matchSeed,terrain]:[a,b,matchSeed,terrain];
    const results={};
    for(const revision of (pair+mirror)%2?[candidate,base]:[base,candidate]){
      const settings={...rules,classKitRevision:revision,settlementOnly:true},stats=row[revision];
      if(pair<6&&mirror===0)resolveTeamBattle(...args,settings);
      const start=performance.now(),result=resolveTeamBattle(...args,settings);
      stats.ms+=performance.now()-start;
      results[revision]=result;
      stats.rounds+=result.rounds;
      if(result.reason==="simulation_limit"){
        assert.equal(result.outcome,"double_death");
        stats.caps++;
        if(teams.some(t=>t.includes("grovewarden")))stats.withGrovewarden=(stats.withGrovewarden??0)+1;
      }else{
        assert.equal(result.reason,"knockout");
        const field={victory:"wins",defeat:"losses",double_death:"draws"}[result.outcome];
        assert(field);stats[field]++;
      }
    }
    for(const revision of [base,candidate]){
      const key=[terrain.id,size,row.level,revision].join("/");
      if(!verified.has(key)){
        verify(args,{...rules,classKitRevision:revision,settlementOnly:true},results[revision]);
        verified.add(key);
      }
    }
    if(row.level===30)assert.deepEqual(results[candidate],results[base],"A later unlock affected level 30");
    if(JSON.stringify(results[base])!==JSON.stringify(results[candidate]))row.changed++;
  }
}
console.log(JSON.stringify({seed,scheduledPerRevision:battles,only,paritySamples:verified.size,
  rows:rows.filter(r=>!only||r.level===only).map(({classes,...row})=>{
    for(const stats of [row[base],row[candidate]])stats.ms=Math.round(stats.ms*10)/10;
    return {...row,classes:classes.size};
  })}));
