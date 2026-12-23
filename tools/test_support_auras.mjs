import test from "node:test";
import assert from "node:assert/strict";
import {prepareSupport,teamAura,drainHeal} from "../site/play/support-auras.mjs";
import {kitHeal,healingFactor,partyGuardPower,partyBuffPower,partySupportReadout,kitStrikeModifiers} from "../site/play/class-effects.mjs";
import {openPartySupport,tryKitAction} from "../site/play/class-ability-policy.mjs";
import {classTacticalInfo} from "../site/play/class-tactical-info.mjs";
import {buildGroupCloneTeam} from "../site/play/battle-group-clones.mjs";
import {rankProfile} from "../site/play/battle-group-rank.mjs";
import {resolveTeamBattle} from "../site/play/team-combat.mjs";
import {GROUP_ARENAS} from "../site/play/arenas.mjs";
const actor=(classId,extra={})=>({classId,id:classId,side:"player",hp:100,maxHP:100,classLevel:50,recruitLevel:30,
 groupCombatRules:10,classKitRevision:3,partyWideBuffs:true,teamInstincts:1,armour:[],shield:{hp:0},...extra});
const begin=party=>{
 prepareSupport(party);
 for(const a of party)if(a.hp>0)openPartySupport(a,party,()=>{});
};
test("five openings have distinct party benefits and matching level 30 guidance",()=>{
 const roles=["runesage","war_dancer","hexchief","wardchanter","warcaller"],team=roles.map(id=>actor(id));
 const x=actor("longshot"),y=actor("swiftblade",{side:"enemy"});
 begin([...team,x,y]);
 for(const id of roles){
  assert.ok(classTacticalInfo(id,8,true,3).opening.effect.includes("%"));
  assert.equal(classTacticalInfo(id,8,true,2).opening,undefined);
 }
 assert.deepEqual(partySupportReadout([x]),{attack:45,ward:22,tempo:1,spellTempo:0,mending:25,cut:40,drain:20});
 assert.equal(partyBuffPower(y),0);
 assert.equal(partyGuardPower(y),0);
 for(const recovery of [2,3])assert.equal(kitStrikeModifiers(x,y,{type:"blunt",recovery},0).recovery,recovery===3?-1:0);
});
test("only the strongest living trained source at the opening counts, independently per side",()=>{
 const strong=actor("warcaller"),weak=actor("warcaller",{id:"copy",classLevel:1}),enemy=actor("warcaller",{side:"enemy",classLevel:1});
 begin([weak,strong,enemy]);
 assert.equal(teamAura(weak),false);
 assert.equal(partyBuffPower(weak),.10);
 assert.equal(partyBuffPower(enemy),.05);
 strong.hp=0;
 weak.hp=50;
 assert.equal(drainHeal(weak,10,1),2);
 assert.equal(drainHeal(strong,100,1),0);
 for(const extra of [{recruitLevel:29},{novice:true},{hp:0},{classKitRevision:2},{recruitLevel:null}]){
  const copy=actor("warcaller",extra),ally=actor("longshot",{hp:20,drain:.5});
  prepareSupport([copy,ally]);
  assert.ok(!teamAura(copy));
  assert.equal(drainHeal(ally,100,1),0);
 }
});
test("healing boosts and suppression apply once at the half HP boundary and never revive",()=>{
 const ally=actor("longshot",{hp:50}),enemy=actor("hexchief",{side:"enemy"}),caster=actor("runesage"),healer=actor("bloodsage");
 begin([ally,caster,healer,enemy]);
 assert.equal(healingFactor(ally),.75);
 assert.equal(kitHeal(healer,ally,.20,1),15);
 assert.equal(healingFactor(ally),1.25);
 assert.equal(kitHeal(healer,ally,.20,2),0);
 assert.equal(kitHeal(healer,ally,.20,3),25);
 ally.hp=0;
 assert.equal(kitHeal(healer,ally,1,6),0);
 assert.equal(healingFactor(enemy),1);
});
test("life drain respects missing HP and the per-hit cap without consuming a healer lock",()=>{
 const a=actor("nightblade",{hp:40,nextHealRound:9});
 begin([a,actor("warcaller")]);
 assert.equal(drainHeal(a,0,1),0);
 assert.equal(drainHeal(a,10,.5),1);
 assert.equal(drainHeal(a,999,1),3);
 a.hp=99;
 assert.equal(drainHeal(a,50,1),1);
 assert.equal(a.hp,100);
 assert.equal(a.nextHealRound,9);
});
test("clean hit heals use actual damage, replay matches settlement and fallen relay supports stay out",()=>{
 const {envelope,shared}=rankProfile(7),bank=new Map();
 for(let i=0;i<60;i++)for(const a of buildGroupCloneTeam(envelope,shared,i,10,7,Array(7).fill(50),true,true,true))bank.set(a.classId,a);
 const p=["warcaller","linebreaker","war_dancer","runesage","oathkeeper","hexchief","longshot"].map(id=>bank.get(id)),q=p.slice().reverse();
 const rules={player:50,enemy:50,groupCombatRules:10,arenaLayoutRevision:1,arenaTactics:1,
  teamInstincts:1,teamFocus:1,classInstincts:true,partyWideBuffs:true,classKitRevision:3};
 const fight=extra=>resolveTeamBattle(p,q,47,GROUP_ARENAS[0],{...rules,...extra});
 const full=fight(),brief=fight({settlementOnly:true});
 for(const key of ["outcome","reason","rounds"])assert.equal(brief[key],full[key]);
 assert.deepEqual(fight().events,full.events);
 assert.ok(full.events.some(e=>e.source==="life_chant"));
 assert.ok(!fight({classKitRevision:2}).events.some(e=>e.source==="life_chant"));
 for(const [i,e] of full.events.entries())if(e.source==="life_chant"){
  const before=full.events[i-1],hit=before.source==="blood_pact"?full.events[i-2]:before;
  assert.ok(["hit","finisher"].includes(hit.type));
  assert.equal(e.fromDamage,hit.damage);
  assert.equal(e.actor,e.target);
  assert.equal(e.actor,hit.actor);
  assert.equal(e.vitals[e.actor].hp-before.vitals[e.actor].hp,e.healing);
  assert.ok(e.healing<=Math.floor(e.vitals[e.actor].maxHP*.03));
 }
 const hp=Object.values(full.events[0].vitals).slice(0,7).map((v,i)=>i?v.hp:0);
 const relay=fight({settlementOnly:true,rankedCarryHP:{side:"player",hp}});
 assert.equal(relay.deathRounds[0],0);
});
test("older non-instinct fights still cast timed support on a normal turn",()=>{
 const old={classKitRevision:undefined,teamInstincts:undefined,groupCombatRules:8,x:1,y:2};
 const a=actor("war_dancer",{...old,kitReady:{primary:1,secondary:1},recovery:0}),b=actor("nightblade",old),
  foe=actor("longshot",{...old,side:"enemy",x:7});
 assert.ok(tryKitAction(a,foe,[a,b,foe],1,{range:0},{terrain:GROUP_ARENAS[0],record:()=>{}}));
 assert.equal(partyBuffPower(b),.12);
 assert.equal(b.partySupport.get(a.id).until,4);
});

test("War Dance tempo works in mixed-level parties but preserves pre-revision novice combat",()=>{
 const source=actor("war_dancer"),hit={type:"blunt",recovery:3};
 for(const [a,b] of [[true,false],[false,true],[true,true]]){
  const ally=actor("linebreaker",{novice:a}),enemy=actor("longshot",{novice:b,side:"enemy"});
  begin([source,ally,enemy]);
  assert.equal(kitStrikeModifiers(ally,enemy,hit,0).recovery,-1);
  ally.classKitRevision=2;
  assert.equal(kitStrikeModifiers(ally,enemy,hit,0).recovery,0);
 }
});
test("already specialized legacy parties cannot stack seven copies in new fights",()=>{
 const team=Array.from({length:7},(_,i)=>actor("runesage",{id:"member"+i,recruitLevel:undefined}));
 begin(team);
 assert.equal(partyBuffPower(team[0]),.14);
 assert.equal(healingFactor(team[0]),1.25);
 assert.equal(team[0].partySupport.size,1);
});
