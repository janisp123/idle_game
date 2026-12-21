import {NEW_TEAM_FOCUS,planningMs} from "./team-focus.mjs";
import {NEW_TEAM_INSTINCTS} from "./arena-tactics.mjs";
// One saved, deterministic raid attempt; no separate save key or clock.
import {RAID_LEVELS,RAID_ROUND_MS,RAID_MAX_ROUNDS,RAID_PACED_ATTEMPT_VERSION,RAID_PACED_TAIL_MS,validRaidAttemptVersion,raidAttemptRules,validRaidBuff,raidDefinition,raidVictoryBuff} from "./raid-rules.mjs?v=raid-002";
import {resolveRaid} from "./raid-encounters.mjs?v=raid-002";
import {raidTimeline} from "./raid-board-model.mjs";
import {ARENA_SAMPLE_MS} from "./arena-display.mjs";
import {startGroupSession,validGroupSession} from "./battle-group-timeline.mjs?v=raid-001";
import {GROUP_IDS} from "./battle-group.mjs?v=group-001";
import {clanBonuses,validClanCombat} from "./alpha-clan.mjs";
// Verify the paced reader live before deploying this writer.
const NEW_RAID_ATTEMPT_VERSION=RAID_PACED_ATTEMPT_VERSION;
const count=n=>Number.isSafeInteger(n)&&n>=0;
export const raidAttemptMs=run=>run.durationMs+planningMs(run.frozen);
const validDuration=(version,duration)=>count(duration)&&(version===RAID_PACED_ATTEMPT_VERSION?
 duration>=ARENA_SAMPLE_MS+RAID_PACED_TAIL_MS&&duration<=RAID_MAX_ROUNDS*15000+RAID_PACED_TAIL_MS&&duration%50===0:
 duration>=RAID_ROUND_MS&&duration<=RAID_ROUND_MS*RAID_MAX_ROUNDS&&duration%RAID_ROUND_MS===0);
export function validRaidRun(r){return r===null||Boolean(r&&validRaidAttemptVersion(r.version)&&RAID_LEVELS.includes(r.level)&&count(r.startedAtMs)&&validDuration(r.version,r.durationMs)&&count(r.startedAtMs+raidAttemptMs(r))&&validRaidBuff(r.buff)&&validGroupSession(r.frozen)&&[4,5].includes(r.frozen.groupCombatRules)&&r.frozen.elapsedMs===0&&(r.clanBonus===undefined||validClanCombat(r.clanBonus)));}
export const validRaidLast=r=>r===null||Boolean(r&&RAID_LEVELS.includes(r.level)&&count(r.finishedAtMs)&&["victory","defeat","double_death"].includes(r.outcome)&&r.coins===(r.outcome==="victory"?raidDefinition(r.level).coins:0));
function resolveAttempt(version,...args){
 const result=resolveRaid(...args,raidAttemptRules(version));
 if(version!==RAID_PACED_ATTEMPT_VERSION)return result;
 const pacedTimeline=raidTimeline(result,true);
 return {...result,durationMs:pacedTimeline.durationMs,pacedTimeline};
}
let cachedKey="",cachedResult=null;
// Presentation may omit an unreproducible replay, but settlement must never pay it.
export function raidPlaybackResult(run){
 if(!validRaidRun(run)||!run)throw new RangeError("Invalid raid attempt");
 const key=JSON.stringify([run.version,run.level,run.startedAtMs,run.buff,run.frozen,run.clanBonus??null]);
 if(key!==cachedKey){cachedResult=resolveAttempt(run.version,GROUP_IDS.map(id=>run.frozen.players[id]),run.level,run.frozen.seed,run.frozen.teamworkLevel,run.buff,run.startedAtMs,run.frozen.groupCombatRules,run.clanBonus??null,run.frozen.staffEquipment===true,run.frozen.classInstincts===true,run.frozen.teamInstincts,run.frozen.teamFocus);cachedKey=key;}
 return cachedResult.durationMs===run.durationMs?cachedResult:null;
}
export function raidResult(run){
 const result=raidPlaybackResult(run);
 if(!result)throw new RangeError("Raid duration does not match frozen combat");
 return result;
}
export function beginRaid(s,level,seed=s.settledAtMs>>>0,teamFocus=NEW_TEAM_FOCUS,attemptVersion=NEW_RAID_ATTEMPT_VERSION){
 if(attemptVersion!==1&&attemptVersion!==RAID_PACED_ATTEMPT_VERSION)throw new RangeError("Unsupported personal raid writer version");
 if(!s.arenaOnly||s.raidRun||Object.values(s.battleGroup).some(m=>m.recruitment?.active===false))throw new RangeError("Cannot begin raid");
 const d=raidDefinition(level),frozen=startGroupSession(s.battleGroup,{difficulty:d.grade,str:1,dex:1,end:1,skill:s.skills.fighting.level},s.teamwork.level,seed,{rules:5,classInstincts:true,teamInstincts:NEW_TEAM_INSTINCTS,teamFocus});
 const buff=s.raidBuff??null,clanBonus=s.alphaClan?clanBonuses(s.alphaClan).combat:null,result=resolveAttempt(attemptVersion,GROUP_IDS.map(id=>frozen.players[id]),level,seed,s.teamwork.level,buff,s.settledAtMs,frozen.groupCombatRules,clanBonus,frozen.staffEquipment===true,frozen.classInstincts===true,frozen.teamInstincts,frozen.teamFocus);
 const raidRun={version:attemptVersion,level,startedAtMs:s.settledAtMs,durationMs:result.durationMs,buff,frozen,...(clanBonus?{clanBonus}:{})};
 if(!validRaidRun(raidRun))throw new RangeError("Invalid raid start");
 cachedKey=JSON.stringify([raidRun.version,level,raidRun.startedAtMs,buff,frozen,clanBonus]);cachedResult=result;
 return {...s,raidRun};
}
export function advanceRaid(s,now){
 if(!validRaidRun(s.raidRun)||!s.raidRun||!count(now))throw new RangeError("Invalid raid clock");
 const run=s.raidRun,end=run.startedAtMs+raidAttemptMs(run),time=Math.max(s.settledAtMs,now);
 const result=raidPlaybackResult(run);
 // Keep all pre-existing save data and preserve the original Arena downtime.
 if(!result)return {state:{...s,settledAtMs:Math.min(time,end),raidRun:null},finished:null,interrupted:true};
 if(time<end)return {state:{...s,settledAtMs:time},finished:null};
 const coins=result.outcome==="victory"?raidDefinition(run.level).coins:0,total=s.coins+coins;
 if(!count(total))throw new RangeError("Raid reward overflow");
 const raidLast={level:run.level,finishedAtMs:end,outcome:result.outcome,coins};
 const raidBuff=coins?raidVictoryBuff(s.raidBuff??null,run.level,end):s.raidBuff??null;
 return {state:{...s,settledAtMs:end,coins:total,raidRun:null,raidLast,raidBuff},finished:raidLast};
}
