import {createCoinHistoryView} from "./coin-history-view.mjs";
import {ARENA_SAMPLE_MS} from "./arena-display.mjs";
import {planningWindow,planningMs} from "./team-focus.mjs";
import {teamBoutMs} from "./team-timeline.mjs?v=group-004";
import {raidAttemptMs} from "./raid-session.mjs";
import {xpToNextLevel} from "./engine.mjs?v=raid-001";
import {newArenaManager,createPersonalResetSnapshot,enableMonsterFarming,chooseMonsterFarmZone,readArenaManager,enterArenaWithoutTestClan as enterArena,retireTestClan,settleArenaLive,chooseArenaClass,startArenaRaid,startArenaTower,stopArenaTowerAfterFloor,chooseArenaPreferences} from "./arena-manager.mjs?v=raid-001";
import {createGroupEditor} from "./battle-group-editor.mjs?v=individual-stats-001";
import {GUEST_SAVE_KEY} from "./manager-save-key.mjs";
import {MANAGER_SAVE_KEY,MANAGER_CLOCK_KEY,RETIRED_MANAGER_KEYS} from "./manager-migration.mjs?v=individual-stats-001";
import {ITEM_GRADES} from "./smith.mjs?v=gear-a3";
import {publicMonsterFarming} from "./farm-mode.mjs";
import {createFarmView} from "./farm-view.mjs";
import {createArenaView} from "./arena-view.mjs?v=shared-battle-001";
import {createRaidView} from "./raid-view.mjs?v=shared-battle-001";
import {cloneRewardGrade} from "./clone-opponents.mjs?v=npc-parity-001";
import {ALPHA_TOOLS_ENABLED,alphaTime,parseAlphaClock,setAlphaSpeed,advanceAlphaClock,alphaMaxStats,alphaGrantCoins,ALPHA_DAY_MS} from "./alpha-tools.mjs?v=individual-stats-001";

import {activeGroupIds,mainClassUnlocked} from "./battle-group.mjs?v=group-001";
import {GROUP_CLASSES} from "./battle-group-classes.mjs?v=group-001";
import {createBattleScreen} from "./shared-battle-screen.mjs";
import {setupWorldBoss} from "./world-boss-view.mjs?v=shared-battle-001";
import {renderArenaOpponentProgress} from "./battle-group-progress-view.mjs?v=individual-stats-001";
import {GROUP_ARENAS} from "./arenas.mjs?v=bal-002";
import {preferenceUnlockAt} from "./arena-preferences.mjs";
const accountLab=window.parent!==window&&location.pathname==="/lab-game/index.html";
if(accountLab) document.querySelector(".manager-top").hidden=true;
const managerStorage=accountLab?sessionStorage:localStorage;
const params=new URLSearchParams(location.search);
const guestPlay=accountLab&&params.get("mode")==="guest";
// A versioned opt-in keeps older account shells and stand-alone play working.
const signedInStartup=accountLab&&!guestPlay&&params.get("startup")==="ready-v1";
let liveReady=!signedInStartup;
const saveKey=guestPlay?GUEST_SAVE_KEY:MANAGER_SAVE_KEY;
const savedLabel=guestPlay?"Guest progress · not saved to an account":"Saved locally";
const $=id=>document.getElementById(id),fmt=n=>Number(n).toLocaleString("en-GB");
let state,stored=null,clock=null,lastVisible=false,chain=Promise.resolve(),blocked=false,resetPending=null;
const now=()=>alphaTime(clock,Date.now());
let inspectedCharacter=0,inspectedTeam="arenaPlayers";
function showFighterProgress(number){
 const group=state?.battleGroup,id=group&&activeGroupIds(group)[number-1];
 if(!id)return;
 inspectedCharacter=number;inspectedTeam="arenaPlayers";
 $("characterClassOptions").hidden=false;
 renderResetButton();
 $("arenaFighterDialog").showModal();
 $("arenaFighterDialog").scrollTop=0;
 editor.select(id);
}
function showOpponentProgress(details){
 if(!details)return;
 inspectedTeam="arenaEnemies";inspectedCharacter=details.number;
 $("characterClassOptions").hidden=true;
 renderArenaOpponentProgress($("arenaFighterProgress"),details);
 $("arenaFighterDialog").showModal();
}
$("arenaFighterDialog").addEventListener("close",()=>{
 if($("arenaFighterDialog").open)return;
 $(inspectedTeam).querySelector('[data-arena-character="'+inspectedCharacter+'"]')?.focus({preventScroll:true});
});
const battleScreen=createBattleScreen($("arenaLiveGrid"),$("arenaLiveBoard"));
const arenaView=createArenaView(showFighterProgress,showOpponentProgress,battleScreen.port("arena"));
const farmView=createFarmView(showFighterProgress,id=>choose((s,t)=>worldView.blocking()?{state:s,reports:[]}:chooseMonsterFarmZone(s,id,t)),battleScreen.port("farm"),difficulty=>choose((s,t)=>worldView.blocking()?{state:s,reports:[]}:chooseMonsterFarmZone(s,s.farmSession.zoneId,t,Math.random,difficulty)));
import {towerProgress,towerAttemptMs} from "./endless-tower.mjs";
import {createTowerView} from "./tower-view.mjs?v=shared-battle-001";
const towerView=createTowerView(battleScreen.port("tower"));
const raidView=createRaidView(level=>choose((s,t)=>worldView.blocking()?{state:s,reports:[]}:startArenaRaid(s,level,t)),battleScreen.port("raid"),now);
const worldView=setupWorldBoss($("worldBossesPanel"),{
 signedIn:accountLab&&!guestPlay,board:battleScreen.port("world"),back:$("worldBossBack"),heading:$("worldBossFightHeading"),
 canEnter:()=>Boolean(state&&!state.raidRun&&!towerProgress(state).run),onChange:render,getParty:()=>{
  const group=state?.battleGroup;
  return group?activeGroupIds(group).map(id=>mainClassUnlocked(group[id])?
    GROUP_CLASSES[group[id].selected].role:"recruit"):[];
 }
});
const editor=createGroupEditor((id,c)=>choose((s,t)=>chooseArenaClass(s,id,c.race,c.mainClass,c.id,t)));
const node=(tag,content)=>{const n=document.createElement(tag);if(content!==undefined)n.textContent=content;return n;};
function text(id,value){$(id).textContent=value;}
function meter(id,skill){const p=$(id);p.max=xpToNextLevel(skill.level);p.value=skill.xp;}
let preferenceDraft=null,preferenceSavedKey=null;
function renderPreferences(){
 const saved=state.arenaPreferences, key=JSON.stringify(saved??null);
 if(key!==preferenceSavedKey){preferenceDraft=[...(saved?.favorites??[])];preferenceSavedKey=key;}
 const left=Math.max(0,preferenceUnlockAt(saved)-Date.now()),locked=left>0;
 for(const b of $("arenaPreferenceChoices").querySelectorAll("button")){const chosen=preferenceDraft.includes(b.dataset.zone);b.setAttribute("aria-pressed",String(chosen));b.textContent=(chosen?"★ ":"☆ ")+GROUP_ARENAS.find(a=>a.id===b.dataset.zone).name;b.disabled=locked||(!chosen&&preferenceDraft.length===3);}
 $("arenaPreferenceSave").disabled=locked||preferenceDraft.length!==3||JSON.stringify([...preferenceDraft].sort())===JSON.stringify([...(saved?.favorites??[])].sort());
 text("arenaPreferenceStatus",locked?"Locked for "+Math.ceil(left/60000)+" min · 3 saved":preferenceDraft.length+"/3 selected"+(saved?" · change and save":""));
}
for(const arena of GROUP_ARENAS){const b=node("button");b.type="button";b.dataset.zone=arena.id;b.style.minHeight="44px";b.addEventListener("click",()=>{if(!state||Date.now()<preferenceUnlockAt(state.arenaPreferences))return;const i=preferenceDraft.indexOf(arena.id);if(i>=0)preferenceDraft.splice(i,1);else if(preferenceDraft.length<3)preferenceDraft.push(arena.id);renderPreferences();});$("arenaPreferenceChoices").append(b);}
$("arenaPreferenceSave").addEventListener("click",()=>{const selected=[...preferenceDraft];choose((s,t)=>Date.now()<preferenceUnlockAt(s.arenaPreferences)?{state:s,reports:[]}:chooseArenaPreferences(s,selected,t));});
$("towerAttempt").addEventListener("click",()=>choose((s,t)=>worldView.blocking()?{state:s,reports:[]}:startArenaTower(s,t)));
$("towerStop").addEventListener("click",()=>choose((s,t)=>stopArenaTowerAfterFloor(s,t)));
function renderTower(){const t=towerProgress(state),run=t.run,next=t.highest+1; text("towerHighest","Highest cleared floor: "+t.highest);text("towerNext","Next floor: "+next+" · "+(next<=50?"Raid unlocks every 10 floors":"Endless challenge"));text("towerLast",t.last?"Floor "+t.last.floor+" · "+t.last.outcome+(t.last.coins?" · +"+fmt(t.last.coins)+" coins":""):"No tower attempts yet.");$("towerAttempt").disabled=Boolean(run||state.raidRun||worldView.blocking());$("towerAttempt").textContent=run?"Fighting floor "+run.floor:"Start at floor "+next;$("towerFight").hidden=!run;const left=run?Math.max(0,run.startedAtMs+towerAttemptMs(run)-state.settledAtMs):0;text("towerFightStatus",run?"Tower floor "+run.floor+" · "+Math.ceil(left/1000)+"s remaining":"");$("towerFightProgress").value=run?100*(1-left/towerAttemptMs(run)):0;
 $("towerStop").hidden=!run||run.autoClimb===undefined;
 $("towerStop").disabled=run?.autoClimb!==true;
 $("towerStop").textContent=run?.autoClimb===false?"Stopping after this floor":"Stop after this floor";
 if(liveReady)towerView.render(run,state.settledAtMs);}
// A rollback can alternate between instant and legacy fights on the same board.
const planningBar=$("fightPlanning");
function renderPlanning(mode){
 if(mode==="farm"){planningBar.hidden=true;return;}
 const run=mode==="raid"?state.raidRun:mode==="tower"?towerProgress(state).run:null;
 const session=mode==="arena"?state.combatSession:run?.frozen;
 let window=null;
 const time=planningMs(session);
 if(time){
  const total=mode==="arena"?teamBoutMs(session):mode==="raid"?raidAttemptMs(run):towerAttemptMs(run);
  const elapsed=mode==="arena"?session.elapsedMs%total:state.settledAtMs-run.startedAtMs;
  window=planningWindow(elapsed,total-time,true);
 }
 const planning=Boolean(window?.planning);
 if(!time)planningBar.remove();
 else if(!planningBar.isConnected)$("arenaLiveGrid").before(planningBar);
 planningBar.hidden=!planning;
 if(planning)$("fightPlanningProgress").value=window.planningProgress;
 $("battleCalculation").hidden=mode==="arena"&&planning;
 $("battlePercent").hidden=mode==="arena"&&planning;
 $("raidProgress").hidden=mode==="raid"&&planning;
 $("towerFightProgress").hidden=mode==="tower"&&planning;
}
const renderSpending=createCoinHistoryView(log=>enqueue(()=>{
 // Acknowledge only what was opened. A later purchase must keep its notice.
 if(!state||blocked||state.coinHistory!==log)return;
 commit({state:{...state,coinHistory:{...log,unread:0}},reports:[]});
}));
function renderResetButton(){
 const supported=!accountLab||guestPlay||window.frameElement?.dataset.progressReset==="1";
 $("resetPersonalProgress").disabled=Boolean(!supported||!liveReady||!state||blocked||resetPending||worldView.blocking());
}
function render(){
 if(!state)return;
 renderResetButton();
 text("character-heading",state.name==="Wanderer"?(state.farmSession?"Your party":"Your Arena"):state.name);
 text("coinWallet",fmt(state.coins)+" coins");
 renderSpending(state.coinHistory);
 editor.render(state.battleGroup);renderPreferences();
 text("arenaStage",state.farmSession?"Monster farming":"Arena difficulty: "+ITEM_GRADES[state.combatSession?.rank?.grade??cloneRewardGrade(state.skills.fighting.level)]);text("fightingLevel","Fighting Lv "+state.skills.fighting.level);meter("fightingXP",state.skills.fighting);
 text("arenaNext",(state.farmSession?"Automatic hunting":"Automatic matchmaking")+" · Teamwork Lv "+state.teamwork.level);
 const mode=worldView.showing()?"world":state.raidRun?"raid":towerProgress(state).run?"tower":state.farmSession?"farm":"arena";
 $("arenaHeading").firstChild.textContent=state.farmSession?"Farming zone ":"Arena ";
 battleScreen.activate(mode);
 const hideArena=mode!=="arena";
 const farm=mode==="farm";$("farmStatusPanel").hidden=!farm;
 $("battleFighters").hidden=hideArena;$("arenaRosters").hidden=hideArena&&!farm;$("arenaNext").hidden=hideArena&&!farm;
 $("arenaEnemyBuffs").hidden=farm;
 $("worldBossFight").hidden=mode!=="world";
 text("worldBossBack",state.farmSession?"Return to farming":"Return to Arena");
 if(liveReady){
  if(mode==="arena")arenaView.render(state);else if(mode==="farm")farmView.render(state);
  raidView.render(state,worldView.blocking());renderPlanning(mode);
 }
 renderTower();worldView.renderControls();
 $("alphaCoins").disabled=Boolean(state.raidRun||towerProgress(state).run);$("alphaMaxStats").disabled=Boolean(state.raidRun||towerProgress(state).run);
 for(const b of document.querySelectorAll("#raceChoice button[data-choice],#mainClassChoice button[data-choice],#specialClassChoice button[data-choice]"))b.disabled=Boolean(state.raidRun||towerProgress(state).run||b.dataset.locked==="true");
 $("alphaSpeed").setAttribute("aria-pressed",String(clock?.speed===10));
}
function lock(fn){return navigator.locks?.request?navigator.locks.request(saveKey,fn):Promise.resolve().then(fn);}
function enqueue(fn){chain=chain.then(()=>lock(fn)).catch(err=>{text("saveStatus","Progress not saved");text("migrationNotice",String(err.message??err));$("migrationNotice").hidden=false;lastVisible=false;
 if(signedInStartup&&!$("saveStatus").hasAttribute("data-game-ready"))window.parent.postMessage("vigil:account-game-load-failed",window.location.origin);
 });return chain;}
// A single localStorage value is the commit boundary for progress and test time.
// Older v2 saves may have a separate clock; read it only when no embedded clock exists.
function savedClock(raw){
 if(raw===null)return null;
 const value=JSON.parse(raw);
 if(!Object.hasOwn(value,"managerClock"))return parseAlphaClock(managerStorage.getItem(MANAGER_CLOCK_KEY));
 if(value.managerClock===null)return null;
 const c=parseAlphaClock(value.managerClock);if(!c)throw Error("Manager clock is unreadable; original save retained.");
 return c;
}
function commit(out,entry=false,newClock=clock){
 if(blocked)throw Error("Save cannot be read. Original data retained.");
 const current=managerStorage.getItem(saveKey);
 if(current!==stored){const newer=retireTestClan(readArenaManager(current));if(!newer)throw Error("Save changed in another tab");const nextClock=savedClock(current);state=newer;arenaView.reset();farmView.reset();stored=current;clock=nextClock;lastVisible=false;render();return false;}
 let savedState=retireTestClan(out.state);
 if(publicMonsterFarming&&!savedState.farmSession&&!savedState.raidRun&&!towerProgress(savedState).run)savedState=enableMonsterFarming(savedState);
 const serialized=JSON.stringify({...savedState,managerClock:newClock});
 if(!out.state.arenaOnly||!readArenaManager(serialized))throw Error("Candidate save failed validation");
 if(newClock!==null&&!parseAlphaClock(newClock))throw Error("Candidate clock failed validation");
 // No separate clock write: quota failure leaves both old values intact.
 managerStorage.setItem(saveKey,serialized);stored=serialized;
 const before=state;state=savedState;clock=newClock;
 // Signal synchronously after committing and before displaying a new raid.
 // A queued postMessage could be dropped when the browser closes this tab.
 if(accountLab&&!guestPlay&&!before?.raidRun&&state.raidRun&&!entry)
  window.frameElement?.dispatchEvent(new Event("vigil:raid-started"));
 arenaView.committed(before,out,entry);render();
 if(out.raidInterrupted){
  text("raidResumeNotice","The previous raid could not be resumed. Your saved progress is intact. You can try the raid again.");
  $("raidResumeNotice").hidden=false;
 }else if(!before?.raidRun&&state.raidRun)$("raidResumeNotice").hidden=true;
 text("saveStatus",savedLabel);return true;
}
function settleForAction(){return lastVisible&&document.visibilityState!=="hidden"?settleArenaLive(state,now()):enterArena(state,now());}
function choose(action){enqueue(()=>{if(!liveReady||!state||blocked)return;if(!lastVisible){if(!commit(enterArena(state,now()),true))return;}const out=action(state,now());if(commit(out))lastVisible=document.visibilityState!=="hidden";});}
$("alphaTools").hidden=accountLab||!ALPHA_TOOLS_ENABLED;
function alpha(fn,description){if(accountLab)return;enqueue(()=>{if(!state||blocked)return;const base=settleForAction();if(!commit(base))return;const out=fn(state);if(commit(out,Boolean(out.entry),out.clock??clock))text("alphaStatus",description);});}
$("alphaCoins").addEventListener("click",()=>alpha(s=>{const r=alphaGrantCoins(s,s.settledAtMs);return {state:r.state};},"Test credit added."));
$("alphaMaxStats").addEventListener("click",()=>alpha(s=>{return alphaMaxStats(s,"none",s.settledAtMs,Math.random,"none");},"Six-month benchmark applied to selected character attributes and equipment."));
$("alphaDay").addEventListener("click",()=>alpha(s=>{const c=advanceAlphaClock(clock,Date.now(),ALPHA_DAY_MS);return {...enterArena(s,alphaTime(c,Date.now())),clock:c,entry:true};},"24 hours simulated."));
$("alphaSpeed").addEventListener("click",()=>alpha(s=>({state:s,clock:setAlphaSpeed(clock,Date.now(),clock?.speed===10?1:10)}),"Test speed changed."));
$("resetPersonalProgress").addEventListener("click",()=>{
 if($("resetPersonalProgress").disabled)return;
 if(!confirm("Reset ALL personal gameplay progress? Your levels, equipment, coins, tower and raid progression will be lost. Your account, name, clan and shared records remain. This cannot be undone."))return;
 enqueue(()=>{
  if(!state||blocked||resetPending||worldView.blocking())return;
  const snapshot=createPersonalResetSnapshot(Date.now()),raw=JSON.stringify(snapshot);
  if(accountLab&&!guestPlay){
   if(window.frameElement?.dataset.progressReset!=="1")return;
   resetPending=raw;lastVisible=false;renderResetButton();
   text("resetPersonalStatus","Resetting account progress…");
   window.frameElement.dispatchEvent(new CustomEvent("vigil:reset-requested",{detail:raw}));
  }else if(commit({state:snapshot,reports:[]},true,null)){
   editor.reset();arenaView.reset();farmView.reset();lastVisible=false;$("arenaFighterDialog").close();render();
  }
 });
});
window.addEventListener("message",event=>{
 if(!resetPending||event.source!==window.parent||event.origin!==location.origin)return;
 if(event.data==="vigil:reset-committed"){
  enqueue(()=>{
   const raw=managerStorage.getItem(saveKey);
   if(raw!==resetPending){blocked=true;throw Error("Account reset response changed. Reload to verify.");}
   const fresh=readArenaManager(raw);if(!fresh){blocked=true;throw Error("Account reset could not be read. Reload to verify.");}
   state=fresh;stored=raw;clock=null;resetPending=null;lastVisible=false;
   editor.reset();arenaView.reset();farmView.reset();$("arenaFighterDialog").close();
   text("resetPersonalStatus","Personal progress reset.");render();
  });
 }else if(event.data==="vigil:reset-failed"){
  blocked=true;renderResetButton();text("resetPersonalStatus","Reset not confirmed. Reload to check your account save.");
 }
});
$("alphaReset").addEventListener("click",()=>{if(!accountLab&&confirm("Reset this manager save?"))enqueue(()=>{stored=managerStorage.getItem(saveKey);blocked=false;editor.reset();arenaView.reset();const t=Date.now();commit(enterArena(newArenaManager(t,true),t),false,null);});});
function tick(){if(!liveReady||resetPending)return;if(document.visibilityState==="hidden"){lastVisible=false;return;}enqueue(()=>{if(!state||blocked||resetPending)return;const out=settleForAction();if(commit(out,!lastVisible))lastVisible=!out.raidInterrupted;});}
if(signedInStartup)window.addEventListener("message",event=>{
 if(liveReady||event.source!==window.parent||event.origin!==window.location.origin||
    event.data!=="vigil:account-game-visible"||$("saveStatus").dataset.gameReady!=="true")return;
 // Allow the newly revealed frame to paint and accept input before running combat.
 requestAnimationFrame(()=>requestAnimationFrame(()=>{
  if(liveReady)return;
  liveReady=true;
  $("saveStatus").dataset.liveReady="true";
 }));
});
document.addEventListener("visibilitychange",()=>{lastVisible=false;if(document.visibilityState!=="hidden")tick();});
window.addEventListener("pagehide",()=>{lastVisible=false;});
window.addEventListener("storage",e=>{if(e.key===saveKey){lastVisible=false;}});
enqueue(()=>{
 stored=managerStorage.getItem(saveKey);
 let retired=false,raidInterrupted=false;
 if(stored){const loaded=readArenaManager(stored);state=retireTestClan(loaded);retired=state!==loaded;if(!state){blocked=true;throw Error("Manager save is unreadable; no data has been overwritten.");}try{clock=savedClock(stored);}catch(error){blocked=true;throw error;}}
 else{clock=null;state=newArenaManager(Date.now(),true);}
 if(!stored||retired||state.raidRun||state.settledAtMs<now()||(publicMonsterFarming&&!state.farmSession&&!towerProgress(state).run)){const out=enterArena(state,now());raidInterrupted=Boolean(out.raidInterrupted);if(!commit(out,true))return;}else render();
 // Only remove this game's retired keys after a valid new-epoch save exists.
 if(!accountLab)for(const key of RETIRED_MANAGER_KEYS)managerStorage.removeItem(key);
 lastVisible=!raidInterrupted&&document.visibilityState!=="hidden";$("saveStatus").setAttribute("data-game-ready","true");text("saveStatus",savedLabel);
 if(accountLab)window.parent.postMessage("vigil:account-game-ready",window.location.origin);
});
setInterval(tick,ARENA_SAMPLE_MS);
