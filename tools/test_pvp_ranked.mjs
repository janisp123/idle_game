import {NEW_ARENA_CLASS_KIT} from "../site/play/class-kits.mjs";
import {test} from "node:test";
import assert from "node:assert/strict";
import {spawnSync} from "node:child_process";
import {fileURLToPath} from "node:url";
import {newArenaManager} from "../site/play/manager-lanes.mjs";
import {initialBattleGroup,selectGroupClass,GROUP_IDS} from "../site/play/battle-group.mjs";
import {GROUP_CLASSES} from "../site/play/battle-group-classes.mjs";
import {resolveTeamBattle} from "../site/play/team-combat.mjs";
import {choosePreferredGroupArena} from "../site/play/arena-preferences.mjs";
import {seededCombatRandom} from "../site/play/combat.mjs";
import {resolveRankedMatch,freezeCasualRoster,rankedReplay} from "./pvp-casual.mjs";

function save(size, classes=[]) {
  const state=newArenaManager(1770000000000,true);
  state.managerClock=null;
  state.name="Private marker";
  state.battleGroup=initialBattleGroup();
  for (const [i,id] of classes.entries()) {
    const c=GROUP_CLASSES[id];
    state.battleGroup=selectGroupClass(state.battleGroup,GROUP_IDS[i],c.race,c.mainClass,id);
  }
  for(const [i,m] of Object.values(state.battleGroup).entries()){
    m.recruitment={active:i<size,level:i<size?50:1,xp:0};
    m.classes[m.selected].mastery.level=50;
  }
  state.teamwork={level:50,xp:0};
  return state;
}
if(process.argv.includes("--preview")){
  process.stdout.write(JSON.stringify(resolveRankedMatch(save(7),save(7),137)));
}
else {
  function run(input,code=0){
    const runner=fileURLToPath(new URL("./pvp-lab-runner.mjs",import.meta.url));
    const result=spawnSync(process.execPath,["--max-old-space-size=96",runner],{
      input:JSON.stringify(input),encoding:"utf8",timeout:8000,maxBuffer:256*1024,
      env:{PATH:process.env.PATH},
    });
    assert.equal(result.status,code);
    assert.equal(result.stderr,"");
    if (code) return assert.equal(result.stdout,"");
    assert.ok(Buffer.byteLength(result.stdout)<180*1024);
    return JSON.parse(result.stdout);
  }

  function arenaFight(first,second,seed,revision=NEW_ARENA_CLASS_KIT) {
    const a=freezeCasualRoster(first), b=freezeCasualRoster(second);
    const arena=choosePreferredGroupArena(a.favorites,seededCombatRandom((seed^0x749ae237)>>>0),b.favorites);
    return resolveTeamBattle(a.fighters,b.fighters,seed,arena,{
      ...a.combat, player:a.teamwork, enemy:b.teamwork, classKitRevision:revision,
    });
  }

  // Reconstruct from the regular visual replay independently of the stream.
  function assertParity(first,second,seed) {
    const {events,outcome,reason,rounds,arenaMap}=arenaFight(first,second,seed);
    const ids=Object.keys(events[0].vitals),frames=[];
    const classes=[first,second].flatMap(s=>freezeCasualRoster(s).fighters.map(f=>f.classId));
    const units=ids.map((id,i)=>{
      const {x,y,hp,maxHP}=events[0].vitals[id];
      assert.equal(hp,maxHP);
      return [classes[i],x,y,maxHP];
    });
    let moved=false,hurt=false,healed=false;
    for(let n=1;n<events.length;n++){
      const e=events[n];
      for(const [i,id] of ids.entries()){
        const {x,y,hp}=e.vitals[id],prev=events[n-1].vitals[id];
        if(x===prev.x&&y===prev.y&&hp===prev.hp)continue;
        moved ||= x!==prev.x||y!==prev.y;
        hurt ||= hp<prev.hp;
        healed ||= hp>prev.hp;
        frames.push([e.round,ids.indexOf(e.actor),i,x,y,hp]);
      }
    }
    const result=resolveRankedMatch(first,second,seed);
    assert.deepEqual(result,{arena:arenaMap.id,outcome,reason,rounds,replay:{
      width:arenaMap.width,height:arenaMap.height,playerCount:freezeCasualRoster(first).fighters.length,units,frames,
    }});
    assert.ok(moved && hurt);
    return {result,healed};
  }

  test("asymmetric and full teams match the seeded Arena, including every move, hit and heal",()=>{
    const first=save(3,["ragebreaker","war_dancer","beastcaller"]),second=save(7);
    first.arenaPreferences={favorites:["open_field","marshland","dense_forest"],changedAtMs:1};
    second.arenaPreferences={favorites:["walled_courtyard","grand_hall","ruined_streets"],changedAtMs:1};
    first.teamwork.level=21;
    const original=JSON.stringify([first,second]);
    const a=assertParity(first,second,137),b=assertParity(second,first,137);
    assert.equal(a.result.arena,b.result.arena);
    assert.equal(JSON.stringify([first,second]),original);
    const {result,healed}=assertParity(second,second,137);
    assert(healed);
    assert.deepEqual(run({operation:"ranked",first:second,second,seed:137}),result);
  });

  test("new ranked teams use all five support openings even if both saved bouts predate them",()=>{
    assert.equal(NEW_ARENA_CLASS_KIT,3);
    const first=save(7,["warcaller","linebreaker","war_dancer","runesage","wardchanter","hexchief","longshot"]);
    const second=save(7,["lifekeeper","bloodsage","oathkeeper","nightblade","flameweaver","windbow","spiritcaller"]);
    for(const s of [first,second])Object.assign(s.combatSession,{classKitRevision:2,arenaTactics:14});
    const before=JSON.stringify([first,second]);
    const seed=47;
    const played=arenaFight(first,second,seed),old=arenaFight(first,second,seed,2);
    assert.ok(played.events.some(e=>e.source==="life_chant"));
    assert.ok(!old.events.some(e=>e.source==="life_chant"));
    for(const id of ["war_dance","sheltering_song","blessing","withering_seal","life_chant"]){
      assert.equal(played.events.filter(e=>e.permanent&&e.ability===id).length,7);
    }
    const {result}=assertParity(first,second,seed);
    assert.deepEqual(run({operation:"ranked",first,second,seed}),result);
    assert.equal(JSON.stringify([first,second]),before);
  });

  test("both saves use current specialties even with an older frozen fight, never caller settings",()=>{
    const first=save(7),second=save(7);
    const result=resolveRankedMatch(first,second,137);
    assert.notEqual(result.rounds,arenaFight(first,second,137,1).rounds);
    Object.assign(first.combatSession,{classKitRevision:1,arenaTactics:13});
    Object.assign(first,{combat:{classKitRevision:1},playerBonus:{damage:10000},fighters:[],seed:99});
    assert.deepEqual(resolveRankedMatch(first,second,137),result);
    assert.deepEqual(resolveRankedMatch(second,first,137),result);
    assert(!JSON.stringify(result).includes("Private marker"));
    assert.deepEqual(Object.keys(result.replay).sort(),["frames","height","playerCount","units","width"]);
    for(const [id,...nums] of result.replay.units){
      assert(Object.hasOwn(GROUP_CLASSES,id));
      assert(nums.length===3&&nums.every(Number.isSafeInteger));
    }
    for(const row of result.replay.frames)assert(row.length===6&&row.every(Number.isSafeInteger));
  });

  test("invalid snapshots and non-server control fields fail without a result or private details",()=>{
    const s=save(3);
    for(const invalid of [null,{},freezeCasualRoster(s),{...s,battleGroup:null},{...s,arenaOnly:false}]){
      assert.throws(()=>resolveRankedMatch(invalid,s,137),RangeError);
      assert.throws(()=>resolveRankedMatch(s,invalid,137),RangeError);
    }
    for(const seed of [-1,0x100000000,1.5,"1",null])assert.throws(()=>resolveRankedMatch(s,s,seed),RangeError);
    run({operation:"ranked",first:s,second:s,seed:137,outcome:"victory"},1);
    run({operation:"ranked",first:s,second:null,seed:137},1);
  });

  test("a long replay retains the exact terminal state below the worker payload ceiling",()=>{
    const team=freezeCasualRoster(save(7)).fighters;
    const stream=rankedReplay(team,team);
    const last=[];
    for(let round=0;round<=1024;round++)for(let i=0;i<14;i++){
      const values=[(round+i)%15,i%7,10000-round-i];
      stream.observe(round,i,i,...values,10000-i,15,7);
      last[i]=values;
    }
    const replay=stream.finish();
    assert.ok(replay.frames.length<=4096);
    assert.ok(Buffer.byteLength(JSON.stringify(replay))<180*1024);
    const board=replay.units.map(row=>row.slice(1));
    let prior=0;
    for(const [round,source,i,...values] of replay.frames){
      assert.ok(round>=prior&&round<=1024);
      assert.equal(source,-1);
      prior=round;
      board[i]=values;
    }
    assert.deepEqual(board,last);
  });

  test("seven healers per side cannot convert a simulation cap to a win",()=>{
    const s=save(7,Array(7).fill("lifekeeper"));
    const result=run({operation:"ranked",first:s,second:s,seed:137});
    assert.equal(result.reason,"simulation_limit");
    assert.equal(result.outcome,"double_death");
    assert.equal(result.rounds,1024);
    assert.equal(result.replay.units.length,14);
    assert(result.replay.frames.length<=4096);
  });
}
