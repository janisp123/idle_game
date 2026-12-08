import {GROUP_IDS,initialBattleGroup,selectGroupClass,groupSnapshots} from "../site/play/battle-group.mjs";
import {GROUP_CLASSES} from "../site/play/battle-group-classes.mjs";
import {ARMOUR_SLOTS} from "../site/play/armour.mjs";
import {expertiseThreshold} from "../site/play/expertise.mjs";
import {blankCharacterEffort,awardCharacterEffort} from "../site/play/character-attributes.mjs";
import {TEAM_SIX_MONTH_BUILD} from "../site/play/alpha-tools.mjs";
import {GROUP_ARENAS} from "../site/play/arenas.mjs";
import {resolveTeamBattle} from "../site/play/team-combat.mjs";
import {arenaTile,ARENA_TACTICS_VERSION} from "../site/play/arena-tactics.mjs";
const names=["ranged","brawlers","skirmishers"];
const each={
 ranged:["oathkeeper","lifekeeper","runesage","longshot","blackbow","flameweaver","galescourge"],
 brawlers:["oathkeeper","lifekeeper","runesage","blademaster","linebreaker","ragebreaker","nightblade"],
 skirmishers:["oathkeeper","lifekeeper","runesage","trickblade","swiftblade","windbow","frostweaver"]
};
const seeds=[20261208,20261217,20261231,20270113,20270129,20270207,20270219,20270301];
const opts={player:50,enemy:50,groupCombatRules:10,arenaTactics:ARENA_TACTICS_VERSION,partyWideBuffs:true};
function roster(ids){
 let g=initialBattleGroup();
 for(const [i,id] of GROUP_IDS.entries()){
  const c=GROUP_CLASSES[ids[i]];g=selectGroupClass(g,id,c.race,c.mainClass,c.id);
  const m=g[id],p=m.classes[c.id],item={grade:7,quality:"masterwork"};
  p.mastery={level:50,xp:0};m.stances.balanced={level:50,xp:0};
  p.equipment=Object.fromEntries([c.loadout,...ARMOUR_SLOTS.map(s=>s.id+":"+c.armour)].map(k=>[k,{...item}]));
  p.expertise[c.loadout]=expertiseThreshold(7);p.expertise[c.armour]=expertiseThreshold(7);p.expertiseActive={...p.expertise};
  p.attributeEffort=awardCharacterEffort(blankCharacterEffort(),c.id,TEAM_SIX_MONTH_BUILD.productiveHours*3600000);
  p.attributeEffortActive={...p.attributeEffort};
 }
 return Object.values(groupSnapshots(g,{str:141,dex:141,end:129,skill:52,difficulty:7},10));
}
const teams=Object.fromEntries(names.map(k=>[k,roster(each[k])]));
const pairs=[["ranged","brawlers"],["ranged","skirmishers"],["brawlers","skirmishers"]];
const output=[];
for(const zone of GROUP_ARENAS){
 const row={zone:zone.name,pairs:[]};
 for(const [l,r] of pairs){
  const res={label:l+" vs "+r,outcomes:[0,0,0],firstHit:0};
  for(const seed of seeds)for(const flip of [false,true]){
   const battle=resolveTeamBattle(teams[flip?r:l],teams[flip?l:r],seed,zone,opts);
   if(!row.geometry){
    const map=battle.arenaMap,tiles=Array.from({length:map.width*map.height},(_,i)=>arenaTile(map,i%map.width,Math.floor(i/map.width)));
    const who=battle.events[0].vitals;
    const frontGap=Math.min(...Object.entries(who).filter(([id])=>id.startsWith("enemy")).map(([,s])=>s.x))-Math.max(...Object.entries(who).filter(([id])=>id.startsWith("player")).map(([,s])=>s.x));
    row.geometry={width:map.width,height:map.height,wall:tiles.filter(t=>t==="wall").length,tree:tiles.filter(t=>t==="tree").length,mud:tiles.filter(t=>t==="mud").length,frontGap,minBackspace:Math.min(...Object.entries(who).filter(([id])=>id.startsWith("player")).map(([,s])=>s.x))};
   }
   const ix=battle.outcome==="double_death"?2:((battle.outcome==="victory")!==flip?0:1);res.outcomes[ix]++;
   res.firstHit+=battle.events.find(e=>e.damage>0)?.round??battle.rounds;
  }
  res.firstHit/=16;
  row.pairs.push(res);
 }
 output.push(row);
}
console.log(JSON.stringify({version:ARENA_TACTICS_VERSION,seeds,each,pairs,bouts:output.length*3*16,output},null,2));
