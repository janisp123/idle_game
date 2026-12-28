// Developer-only real Chrome smoke. No npm dependency, external website,
// user save, credentials or remote browser control. Serve the site tree and named historical UI fixtures.
import assert from "node:assert/strict";
import {createServer} from "node:http";
import {spawn} from "node:child_process";
import {mkdtemp,readFile,writeFile,mkdir,rm} from "node:fs/promises";
import {tmpdir} from "node:os";
import {resolve,extname,join} from "node:path";
import {setTimeout as delay} from "node:timers/promises";
import {browserFixtureFile} from "./fixtures/browser-fixture-file.mjs";

const root=resolve("site"),output=resolve("browser-smoke-results");
const farmOnly=process.argv.includes("--farm");
const profile=await mkdtemp(join(tmpdir(),"idle-chrome-"));
await mkdir(output,{recursive:true});
const types={".html":"text/html",".mjs":"text/javascript",".js":"text/javascript",".css":"text/css",
  ".svg":"image/svg+xml",".webp":"image/webp",".png":"image/png",".woff2":"font/woff2"};
const failures=[];
const server=createServer(async(req,res)=>{
  try{
    const file=browserFixtureFile(root,req.url);
    let bytes=await readFile(file);
    const url=new URL(req.url,"http://127.0.0.1"), historical=["manager","main-unlock","specialization-unlock","manager-legacy","arena-result","raid-resume"].some(k=>url.searchParams.has(k));
    // Historical Arena-specific UI fixtures only. Production and farm smoke use the actual bundle.
    if(historical&&file===resolve(root,"play/index.html"))bytes=Buffer.from(bytes.toString("utf8").replace(/<script type="module" src="\.\/play\.bundle\.mjs\?v=[a-f0-9]+"><\/script>/,'<script type="module">import "./vigil-style.mjs";import "./clan-overview.mjs";import "./manager-app.mjs";</script>'));
    res.writeHead(200,{"Content-Type":types[extname(file)]??"application/octet-stream","Cache-Control":"no-store"});
    res.end(bytes);
  }catch{failures.push(req.url);res.writeHead(404);res.end();}
});
await new Promise(r=>server.listen(0,"127.0.0.1",r));
const origin="http://127.0.0.1:"+server.address().port;
const chrome=spawn(process.env.CHROME_BIN||"google-chrome",[
  "--headless=new",...(process.platform==="win32"?[]:["--no-sandbox"]),"--disable-dev-shm-usage","--disable-background-networking",
  "--disable-component-update","--no-first-run","--no-default-browser-check",
  "--remote-debugging-address=127.0.0.1","--remote-debugging-port=0","--user-data-dir="+profile,"about:blank"
],{stdio:"ignore"});
let socket,spawnError;
chrome.on("error",error=>spawnError=error);
async function until(fn,label){
  let last;
  for(let i=0;i<160;i++){
    if(spawnError)throw spawnError;
    try{last=await fn();if(last)return last;}catch(error){last=String(error);}
    await delay(100);
  }
  throw Error("Timed out: "+label+" ("+String(last)+")");
}
const pending=new Map(),runtimeErrors=[];
let seq=0;
function send(method,params={}){
  const id=++seq;
  return new Promise((resolve,reject)=>{
    const timeout=setTimeout(()=>{pending.delete(id);reject(Error("CDP timeout "+method));},15000);
    pending.set(id,{resolve:value=>{clearTimeout(timeout);resolve(value);},reject:error=>{clearTimeout(timeout);reject(error);}});
    socket.send(JSON.stringify({id,method,params}));
  });
}
async function evaluate(expression){
  const result=await send("Runtime.evaluate",{expression,awaitPromise:true,returnByValue:true,userGesture:true});
  if(result.exceptionDetails)throw Error(result.exceptionDetails.exception?.description??result.exceptionDetails.text);
  return result.result.value;
}
async function navigate(label,storage=null,beforeStart="",keepReport=false){
  const url=origin+"/play/?legacy=1&smoke="+label;
  // pagehide saves the old running character. Install synthetic fixtures on
  // the NEW document before modules start, not into the departing page.
  const inject=(storage||beforeStart)?await send("Page.addScriptToEvaluateOnNewDocument",{source:
    "if(location.href==="+JSON.stringify(url)+"){for(const [key,value] of Object.entries("+JSON.stringify(storage??{})+")){if(value===null)localStorage.removeItem(key);else localStorage.setItem(key,value);}"+beforeStart+"}"}):null;
  const result=await send("Page.navigate",{url});
  assert.equal(result.errorText,undefined);
  await until(()=>evaluate(`location.href===${JSON.stringify(url)}&&document.readyState==="complete"&&document.getElementById("saveStatus")?.getAttribute("data-game-ready")==="true"`),"app loaded "+label);
  if(inject)await send("Page.removeScriptToEvaluateOnNewDocument",{identifier:inject.identifier});
  if(!keepReport)await evaluate('(()=>{if(document.getElementById("loginReport").open)document.getElementById("loginReportDismiss").click();})()');
}
async function shot(name){
  const r=await send("Page.captureScreenshot",{format:"png",captureBeyondViewport:false});
  await writeFile(join(output,name+".png"),Buffer.from(r.data,"base64"));
}
const fixedNow=1800000000000;
const saveKey="idle-game-prototype-v1";
const clockKey="idle-game-alpha-clock-v1";
try{
  const port=await until(async()=>Number((await readFile(join(profile,"DevToolsActivePort"),"utf8")).split("\n")[0]),"Chrome startup");
  const target=await until(async()=>(await (await fetch("http://127.0.0.1:"+port+"/json/list")).json()).find(t=>t.type==="page"),"Chrome tab");
  socket=new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((resolve,reject)=>{socket.addEventListener("open",resolve,{once:true});socket.addEventListener("error",reject,{once:true});});
  socket.addEventListener("message",message=>{
    const value=JSON.parse(message.data);
    if(value.id){const p=pending.get(value.id);pending.delete(value.id);if(p)value.error?p.reject(Error(value.error.message)):p.resolve(value.result);}
    if(value.method==="Runtime.exceptionThrown")runtimeErrors.push(value.params.exceptionDetails.exception?.description??value.params.exceptionDetails.text);
  });
  await send("Page.enable");await send("Runtime.enable");
  await send("Page.addScriptToEvaluateOnNewDocument",{source:"Date.now=()=>"+fixedNow+";"});
  // Exercise the real compiled public entry point, not historical fixtures.
  for(const width of [390,1440]){
    await send("Emulation.setDeviceMetricsOverride",{width,height:width===390?844:1000,deviceScaleFactor:1,mobile:width===390});
    const url=origin+"/play/?farm-public="+width,key="idle-game-manager-v2";
    const inject=await send("Page.addScriptToEvaluateOnNewDocument",{source:"if(location.href==="+JSON.stringify(url)+"){localStorage.removeItem("+JSON.stringify(key)+");localStorage.removeItem('idle-game-manager-clock-v2');Date.now=()=>"+fixedNow+";}"});
    await send("Page.navigate",{url});
    await until(()=>evaluate('document.getElementById("saveStatus")?.getAttribute("data-game-ready")==="true"'),"public farm ready "+width);
    await send("Page.removeScriptToEvaluateOnNewDocument",{identifier:inject.identifier});
    const state=()=>evaluate('JSON.parse(localStorage.getItem("idle-game-manager-v2"))');
    // Compatibility build: require a legacy start, then reopen an existing farm save.
    const bridge=await evaluate('document.querySelector("script[type=module]")?.src.endsWith("v=6319782b8282a8f6")');
    if(bridge){
      const legacy=await state();
      assert.ok(legacy.combatSession && !legacy.farmSession,"bridge must not migrate an Arena save");
      assert.equal(await evaluate('document.getElementById("resetPersonalProgress").disabled'),true);
      const {enableMonsterFarming}=await import("../site/play/arena-manager.mjs");
      const fixture=enableMonsterFarming(legacy);
      const reopen=url+"&resume=1";
      const seed=await send("Page.addScriptToEvaluateOnNewDocument",{source:"if(location.href==="+JSON.stringify(reopen)+"){localStorage.setItem("+JSON.stringify(key)+","+JSON.stringify(JSON.stringify(fixture))+");}"});
      await send("Page.navigate",{url:reopen});
      await until(()=>evaluate('location.href==='+JSON.stringify(reopen)+'&&document.getElementById("saveStatus")?.dataset.gameReady==="true"'),"bridge reopens farm "+width);
      await send("Page.removeScriptToEvaluateOnNewDocument",{identifier:seed.identifier});
      assert.deepEqual(await state(),JSON.parse(JSON.stringify(fixture)),"bridge preserves the snapshot");
    }
    const start=await state();
    assert.ok(start.farmSession);assert.equal(start.combatSession,null);
    assert.equal(await evaluate('document.querySelectorAll("#farmZoneChoices button").length'),8);
    assert.equal(await evaluate('document.querySelectorAll("#arenaEnemies .battle-fighter").length'),2);
    assert.equal(await evaluate('document.getElementById("farmStatusPanel").hidden'),false);
    assert.ok(await evaluate(`(()=>{
      const p=document.getElementById("arenaPreferencePanel"),summary=p.querySelector("summary");
      if(!summary.checkVisibility()||!summary.textContent.includes("PvP"))return false;
      summary.click();
      const choices=[...p.querySelectorAll("button[data-zone]")];
      if(choices.length!==8||choices.some(b=>!b.checkVisibility()||b.disabled))return false;
      choices.slice(0,3).forEach(b=>b.click());
      document.getElementById("arenaPreferenceSave").click();p.open=false;return true;
    })()`),"PvP terrain editor accessible while farming");
    await until(async()=>(await state()).arenaPreferences?.favorites.length===3,"PvP terrain preferences saved");
    assert.equal((await state()).farmSession.zoneId,start.farmSession.zoneId);
    assert.ok(await evaluate('document.documentElement.scrollWidth<=innerWidth+1'),"no horizontal overflow");
    await evaluate('Date.now=()=>'+(fixedNow+90000));
    await until(async()=>{const s=await state();return s.farmSession.kills>0;},"monster kill rewards");
    const hunted=await state();assert.ok(hunted.coins>0);assert.ok(hunted.farmSession.round>start.farmSession.round);
    const zone=await evaluate('(()=>{const b=document.querySelectorAll("#farmZoneChoices button")[1];b.click();return b.dataset.farmZone})()');
    await until(async()=>(await state()).farmSession.zoneId===zone,"zone chosen");
    assert.equal((await state()).farmSession.kills,hunted.farmSession.kills);
    if(width===390){
      await send("Emulation.setDeviceMetricsOverride",{width:360,height:640,deviceScaleFactor:1,mobile:true});
      await send("Emulation.setTouchEmulationEnabled",{enabled:true});
      await evaluate('document.querySelector("#arenaPlayers button").click()');
      const inspect=()=>evaluate(`(()=>{
        const d=document.getElementById("arenaFighterDialog"),b=document.getElementById("resetPersonalProgress");
        const r=b.getBoundingClientRect(),box=d.getBoundingClientRect();
        return {top:d.scrollTop,range:d.scrollHeight-d.clientHeight,visible:r.height>=44&&r.top>=box.top&&r.bottom<=box.bottom&&document.elementFromPoint(r.left+r.width/2,r.top+r.height/2)===b};
      })()`);
      const first=await inspect();
      console.log("Character progress 360x640",first);
      assert.ok(first.visible && first.range>0,"reset reachable on first screen");
      const swipe=async(from,to)=>{
        const touch=(type,y)=>send("Input.dispatchTouchEvent",{type,touchPoints:y==null?[]:[{x:180,y}]});
        await touch("touchStart",from);
        for(let i=1;i<=12;i++){await touch("touchMove",from+(to-from)*i/12);await delay(24);}
        await touch("touchEnd");
      };
      await swipe(510,130);
      await until(async()=>(await inspect()).top>80,"swipe down character details");
      await delay(500);
      assert.ok((await inspect()).top>80,"progress updates preserve scrolling");
      for(let i=0;i<6 && (await inspect()).top>0;i++){await swipe(130,510);await delay(220);}
      await until(async()=>(await inspect()).visible,"swipe back to reset");
      await evaluate('document.querySelector("#arenaFighterDialog form button").click()');
      await send("Emulation.setTouchEmulationEnabled",{enabled:false});
      await send("Emulation.setDeviceMetricsOverride",{width,height:844,deviceScaleFactor:1,mobile:true});
    }
    await evaluate('(()=>{document.querySelector("#arenaPlayers button").click();window.confirm=()=>false;document.getElementById("resetPersonalProgress").click()})()');
    assert.ok((await state()).farmSession.kills>0,"cancel preserves progress");
    await evaluate('window.confirm=()=>true;document.getElementById("resetPersonalProgress").click()');
    if(bridge){
      assert.equal(await evaluate('document.getElementById("resetPersonalProgress").disabled'),true);
      const preserved=await state();
      assert.equal(preserved.farmSession.kills,hunted.farmSession.kills);
      assert.equal(preserved.coins,hunted.coins);
      assert.deepEqual(preserved.skills,hunted.skills);
    }else{
      await until(async()=>{const s=await state();return s.farmSession.kills===0&&s.coins===0;},"confirmed reset committed");
      const reset=await state();assert.equal(reset.skills.fighting.level,1);
    }
    await shot("farm-public-"+width);
    console.log("Farm resume and reset policy passed "+width+"px");
  }
  if(!farmOnly) for(const width of [390,1440]){
    await send("Emulation.setDeviceMetricsOverride",{width,height:width===390?844:1000,deviceScaleFactor:1,mobile:width===390});
    const landingUrl=origin+"/?smoke=landing-"+width;
    const landingNav=await send("Page.navigate",{url:landingUrl});
    assert.equal(landingNav.errorText,undefined);
    await until(()=>evaluate(`location.href===${JSON.stringify(landingUrl)}&&document.readyState==="complete"&&document.querySelector(".hero-art img")?.naturalWidth>0`),"landing page loaded "+width);
    const landing=await evaluate(`(()=>{const play=document.querySelector(".button-play"),art=document.querySelector(".hero-art img"),box=play.getBoundingClientRect();
      return {title:document.title,heading:document.querySelector("h1").textContent,copy:document.body.innerText,href:play.getAttribute("href"),width:box.width,height:box.height,visible:box.top>=0&&box.bottom<=innerHeight,
        artWidth:art.naturalWidth,artHeight:art.naturalHeight,artSrc:art.getAttribute("src"),artFits:art.getBoundingClientRect().width<=innerWidth&&Math.abs(art.getBoundingClientRect().width/art.getBoundingClientRect().height-1672/941)<.02,featureFirst:!!(document.getElementById("vision").compareDocumentPosition(document.getElementById("hobby"))&Node.DOCUMENT_POSITION_FOLLOWING),overflow:document.documentElement.scrollWidth-innerWidth};})()`);
    assert.match(landing.title,/The Long Vigil/);assert.match(landing.heading,/The world is cruel/);
    assert.match(landing.copy,/Coins and combat experience/);assert.match(landing.copy,/may be reset/);
    assert.equal(landing.href,"./account/");assert.ok(landing.width>0&&landing.height>=40&&landing.visible,"Play Now must be visible above the fold");
    assert.equal(landing.artWidth,1672);assert.equal(landing.artHeight,941);assert.equal(landing.artSrc,"./assets/gladiator-shield-clash.png");assert.ok(landing.artFits&&landing.featureFirst&&landing.overflow<=2,"landing artwork sizing, order or overflow");
    await shot("landing-"+width);
    const hobby=await evaluate(`(()=>{const section=document.getElementById("hobby");section.scrollIntoView({block:"start",behavior:"instant"});const box=section.querySelector("h2").getBoundingClientRect();return {copy:section.innerText,items:section.querySelectorAll("li").length,heading:box.top>=0&&box.bottom<=innerHeight,overflow:document.documentElement.scrollWidth-innerWidth};})()`);
    assert.match(hobby.copy,/personal hobby project, not a business model/);assert.doesNotMatch(hobby.copy,/It will always be 100% free/);
    assert.match(hobby.copy,/loss of progress are possible/);
    assert.match(hobby.copy,/reliable servers/);
    assert.equal(hobby.items,0);assert.ok(hobby.heading,"hobby heading in viewport: "+JSON.stringify(hobby));assert.ok(hobby.overflow<=2,"hobby horizontal overflow: "+hobby.overflow);
    await shot("hobby-"+width);
    await evaluate(`document.querySelector(".button-play").click()`);
    await until(()=>evaluate(`location.pathname==="/account/"&&document.readyState==="complete"`),"account gate "+width);
    const account=await evaluate(`(()=>{const guest=document.querySelector(".guest"),box=guest.getBoundingClientRect();return {heading:document.querySelector("h1").textContent,disabled:[...document.querySelectorAll("button")].every(b=>b.disabled),buttons:document.querySelectorAll("button").length,fields:document.querySelectorAll("form,input").length,href:guest.getAttribute("href"),height:box.height,overflow:document.documentElement.scrollWidth-innerWidth};})()`);
    assert.match(account.heading,/Enter the Vigil/);assert.equal(account.buttons,2);assert.ok(account.disabled);assert.equal(account.fields,0);assert.equal(account.href,"../play/");assert.ok(account.height>=44&&account.overflow<=2,"account gate touch target and layout");
    await shot("account-"+width);
    await evaluate(`document.querySelector(".guest").click()`);
    await until(()=>evaluate(`location.pathname==="/play/"&&document.readyState==="complete"`),"local alpha entry "+width);
    await navigate("clean-"+width,{[saveKey]:null,[clockKey]:null});
    const fresh=await evaluate(`(()=>{const s=JSON.parse(localStorage.getItem(${JSON.stringify(saveKey)}));return {activity:s.activity,route:s.wagons,transition:s.transition,difficulty:s.difficulties.fighting??0,coins:s.coins,level:s.skills.fighting.level,second:s.teamSecond?.combatLoadout,teamwork:s.teamwork,combat:!document.getElementById("teamBattleReadout").hidden};})()`);
    assert.equal(fresh.activity,"fighting");assert.deepEqual(fresh.route,[{activity:"fighting",plannedMs:null}]);assert.equal(fresh.transition,null);assert.equal(fresh.difficulty,0);assert.equal(fresh.level,1);assert.equal(fresh.coins,0);assert.equal(fresh.second,"bow");assert.deepEqual(fresh.teamwork,{level:1,xp:0});// Fixed clock does not create a combat session until positive time elapses.
    await evaluate(`(()=>{Date.now=()=>${fixedNow+1000};document.dispatchEvent(new Event("visibilitychange"));})()`);
    await until(()=>evaluate('!document.getElementById("teamBattleReadout").hidden && document.querySelectorAll(".team-fighter").length===4'),"first automatic team bout "+width);
    const teamView=await evaluate(`(()=>{const $=id=>document.getElementById(id),s=JSON.parse(localStorage.getItem(${JSON.stringify(saveKey)}));return {count:document.querySelectorAll(".team-fighter").length,players:document.querySelectorAll(\'.team-fighter[data-fighter^="player"]\').length,overflow:document.documentElement.scrollWidth-innerWidth,teamwork:$("teamworkStatus").textContent};})()`);
    assert.equal(teamView.count,4);assert.equal(teamView.players,2);assert.ok(teamView.overflow<=2);assert.match(teamView.teamwork,/Teamwork Lv 1/);
    const choices=await evaluate(`(()=>{const $=id=>document.getElementById(id);$("armourCabinet").open=true;const selector=$("teamFighterChoice");selector.value="second";selector.dispatchEvent(new Event("change"));document.querySelector(\'[data-loadout="hammer"]\').click();const s=JSON.parse(localStorage.getItem(${JSON.stringify(saveKey)}));selector.value="first";selector.dispatchEvent(new Event("change"));return {first:s.combatLoadout,second:s.teamSecond.combatLoadout,frozen:s.combatSession.players.second.loadout,overflow:document.documentElement.scrollWidth-innerWidth};})()`);
    assert.equal(choices.first,"greatsword");assert.equal(choices.second,"hammer");assert.equal(choices.frozen,"bow");assert.ok(choices.overflow<=2);
    await shot("team-"+width);
    await evaluate(`Date.now=()=>${fixedNow}`);
    const apprentice=await evaluate(`(()=>{const menu=document.getElementById("apprenticeMenu");menu.querySelector("summary").click();const result={open:menu.open,text:menu.innerText,locked:[...menu.querySelectorAll("input")].every(i=>i.disabled),overflow:document.documentElement.scrollWidth-innerWidth};menu.querySelector("summary").click();return result;})()`);
    assert.ok(apprentice.open&&apprentice.locked&&apprentice.overflow<=2);assert.match(apprentice.text,/0 earned levels/i);assert.match(apprentice.text,/Always active/);assert.match(apprentice.text,/upgrades automatically/);assert.match(apprentice.text,/1 \/ 5 activity slots unlocked/);
    const teamMax=await evaluate(`(()=>{const $=id=>document.getElementById(id);$("alphaTools").open=true;$("alphaFamily").value="plate";$("alphaSecondFamily").value="leather";$("alphaMaxStats").click();const s=JSON.parse(localStorage.getItem(${JSON.stringify(saveKey)}));return {first:s.expertise,second:s.teamSecond.expertise,coins:s.coins};})()`);
    assert.equal(teamMax.first.greatsword,3400*14400000);assert.equal(teamMax.first.plate,3400*14400000);assert.equal(teamMax.second.hammer,3400*14400000);assert.equal(teamMax.second.leather,3400*14400000);assert.equal(teamMax.second.bow,0);assert.equal(teamMax.coins,0);
    const old=await evaluate(`(()=>{const s=JSON.parse(localStorage.getItem(${JSON.stringify(saveKey)}));s.version=16;s.name="Old alpha";return JSON.stringify(s);})()`);
    await navigate("reset-"+width,{[saveKey]:old,[clockKey]:JSON.stringify({version:1,realAnchorMs:0,gameAnchorMs:0,speed:10})});
    const notice=await evaluate('({hidden:document.getElementById("saveResetNotice").hidden,text:document.getElementById("saveResetNotice").textContent})');
    assert.equal(notice.hidden,false);
    assert.match(notice.text,/Alpha progression was reset/);
    assert.equal(await evaluate(`localStorage.getItem(${JSON.stringify(clockKey)})`),null);
    assert.equal(await evaluate('document.getElementById("character-heading").textContent'),"Wanderer");
    await evaluate('document.getElementById("dismissSaveReset").click()');
    assert.equal(await evaluate('document.getElementById("saveResetNotice").hidden'),true);
    const compact=await evaluate(`(()=>{const panel=document.getElementById("resourcesPanel"),list=document.getElementById("resourceList"),summary=panel.querySelector("summary");const closed=!panel.open;summary.click();const opened=panel.open&&list.getBoundingClientRect().height>0;summary.click();const folded=!panel.open;const skill=document.querySelector(".skill-focus");return {closed,opened,folded,combined:skill.contains(document.getElementById("masterStatus"))&&skill.contains(document.getElementById("skillXp"))&&!document.getElementById("visitMaster"),overflow:document.documentElement.scrollWidth-innerWidth};})()`);
    assert.ok(compact.closed&&compact.opened&&compact.folded&&compact.combined&&compact.overflow<=2,"compact skill and resources layout");
    const clan=await evaluate(`(()=>{const menu=document.getElementById("clanMenu"),summary=menu.querySelector("summary");const closed=!menu.open;summary.click();menu.scrollIntoView({block:"start"});return {closed,open:menu.open,text:menu.innerText,disabled:[...menu.querySelectorAll("button")].every(b=>b.disabled),count:menu.querySelectorAll("button").length,overflow:document.documentElement.scrollWidth-innerWidth};})()`);
    assert.ok(clan.closed&&clan.open&&clan.disabled&&clan.count===2&&clan.overflow<=2);
    assert.match(clan.text,/not available in this browser-only alpha/);
    assert.match(clan.text,/Search clans/);assert.match(clan.text,/Create a clan/);
    await shot("clan-"+width);
    await evaluate('document.getElementById("clanMenu").querySelector("summary").click()');
    // Preserve the original single-fighter economy regression as a legacy
    // save fixture; fresh team behavior is verified separately above.
    const soloFixture=await evaluate(`(async()=>{const e=await import("./engine.mjs?v=team-004");return JSON.stringify(e.chooseActivity(e.newGame(Date.now()),"fighting",Date.now(),()=>.5).state);})()`);
    await navigate("legacy-solo-regression-"+width,{[saveKey]:soloFixture,[clockKey]:null});
    const result=await evaluate(`(()=>{const $=id=>document.getElementById(id);
      $("alphaTools").open=true;$("alphaFamily").value="leather";
      $("alphaMaxStats").click();$("alphaCoins").click();$("alphaCoins").click();
      const s=JSON.parse(localStorage.getItem(${JSON.stringify(saveKey)}));
      $("alphaTools").scrollIntoView({block:"start"});return {s,hidden:$("alphaTools").hidden,
        status:$("alphaStatus").textContent,overflow:document.documentElement.scrollWidth-innerWidth};})()`);
    assert.equal(result.hidden,false);assert.equal(result.s.version,17);assert.equal(result.s.skills.fighting.level,52);
    assert.equal(result.s.coins,200000);assert.equal(result.s.expertise.greatsword,4235*14400000);
    assert.equal(result.s.expertise.leather,4213*14400000);assert.equal(result.s.expertise.plate,0);
    assert.match(result.status,/100,000/);assert.ok(result.overflow<=2,"horizontal page overflow: "+result.overflow);
    await shot("alpha-"+width);
    const statView=await evaluate(`(()=>{
      const panel=document.getElementById("characterStatsPanel"),equipment=document.getElementById("armourCabinet");
      panel.open=true;equipment.open=true;panel.dispatchEvent(new Event("toggle"));
      const sheet=document.getElementById("characterStatsBreakdown");
      const count=sheet.querySelectorAll("details").length,initiallyClosed=sheet.querySelectorAll("details[open]").length===0;
      sheet.querySelector('details[data-stat-key="primary-attack"]').open=true;
      const before=sheet.textContent;
      document.querySelector('[data-loadout="bow"]').click();
      const after=sheet.textContent;
      return {open:panel.open,equipment:equipment.open,before,after,count,initiallyClosed,
        keptOpen:sheet.querySelector('details[data-stat-key="primary-attack"]').open,
        othersClosed:sheet.querySelectorAll("details[open]").length===1,overflow:document.documentElement.scrollWidth-innerWidth};
    })()`);
    assert.ok(statView.open&&statView.equipment);
    assert.ok(statView.initiallyClosed&&statView.count>=20&&statView.keptOpen&&statView.othersClosed);
    assert.match(statView.before,/Attack power · swing/);
    assert.match(statView.after,/Attack power · shot/);
    assert.match(statView.after,/Attack power · dagger/);
    assert.match(statView.after,/Activity modifiers/);
    assert.match(statView.after,/No direct gear bonus/i);
    assert.notEqual(statView.before,statView.after);
    assert.ok(statView.overflow<=2,"stat sheet horizontal overflow");
    await shot("stats-"+width);
    // Online automation now runs while the previous page is open, so a
    // funded selected bow cannot be assumed to remain unupgraded until reload.
    // Explicitly verify the foreground path, then use an independent pristine
    // funded fixture for the login-report debit and no-repeat assertions.
    await evaluate(`(()=>{const key=${JSON.stringify(saveKey)},s=JSON.parse(localStorage.getItem(key));s.coins=200000;s.combatLoadout="bow";s.equipment.bow={grade:0,quality:"poor"};s.equipment.greatsword={grade:0,quality:"poor"};const value=JSON.stringify(s);localStorage.setItem(key,value);dispatchEvent(new StorageEvent("storage",{key,newValue:value}));})()`);
    await until(()=>evaluate(`(()=>{const s=JSON.parse(localStorage.getItem(${JSON.stringify(saveKey)}));return s.combatLoadout==="bow"&&s.equipment.bow.grade===6&&s.equipment.bow.quality==="poor"&&s.coins===8750&&s.equipment.greatsword.grade===0;})()`),"foreground exact bow upgrades "+width);
    const fundedBow=await evaluate(`(()=>{const s=JSON.parse(localStorage.getItem(${JSON.stringify(saveKey)}));s.coins=200000;s.combatLoadout="bow";s.equipment.bow={grade:0,quality:"poor"};s.equipment.greatsword={grade:0,quality:"poor"};return JSON.stringify(s);})()`);
    await navigate("persist-"+width,{[saveKey]:fundedBow},"",true);
    const report=await evaluate(`(()=>{const d=document.getElementById("loginReport"),b=d.getBoundingClientRect();return {open:d.open,modal:d.matches(":modal"),width:b.width,height:b.height,viewportW:innerWidth,viewportH:innerHeight,body:document.getElementById("loginReportBody").innerText,countdown:document.getElementById("loginReportCountdown").textContent,overflow:d.scrollWidth-d.clientWidth};})()`);
    assert.ok(report.open&&report.modal&&report.width===report.viewportW&&report.height===report.viewportH&&report.overflow<=2,JSON.stringify(report));
    assert.match(report.body,/Encounters/);assert.match(report.body,/Victories/);assert.match(report.body,/Losses/);assert.match(report.body,/191,250/);assert.match(report.body,/8,750/);assert.match(report.body,/Bow/);assert.match(report.countdown,/Auto-close in (10|9)s/);
    await shot("login-report-"+width);
    await evaluate('document.getElementById("loginReportDismiss").click()');assert.equal(await evaluate('document.getElementById("loginReport").open'),false);
    await evaluate('document.getElementById("loginReportReopen").click()');assert.equal(await evaluate('document.getElementById("loginReport").open'),true);
    assert.match(await evaluate('document.getElementById("loginReportCountdown").textContent'),/Review mode/);
    await evaluate('document.getElementById("loginReportDismiss").click()');
    const upgrade=await evaluate(`(()=>{const $=id=>document.getElementById(id),s=JSON.parse(localStorage.getItem(${JSON.stringify(saveKey)}));
      $("apprenticeMenu").open=true;document.querySelector('[data-loadout="bow"]').click();const report=$("apprenticeEquipmentReport");
      return {s,report:report.textContent,hidden:report.hidden,status:$("apprenticeEquipmentStatus").textContent,next:$("apprenticeEquipmentNext").textContent,cost:$("apprenticeEquipmentCost").textContent,
        controls:$("apprenticeEquipmentStatus").parentElement.querySelectorAll("input,button,select").length,disabled:$("smithBuy").disabled};})()`);
    assert.equal(upgrade.s.coins,8750);assert.equal(upgrade.s.combatLoadout,"bow");
    assert.equal(upgrade.s.equipment.bow.grade,6);assert.equal(upgrade.s.equipment.bow.quality,"poor");
    assert.equal(upgrade.s.equipment.greatsword.grade,0);
    assert.equal(upgrade.hidden,false);assert.match(upgrade.report,/191,250 coins/);
    assert.match(upgrade.status,/Active/);assert.match(upgrade.next,/Bow/);assert.match(upgrade.cost,/8,750/);
    assert.equal(upgrade.controls,0);assert.equal(upgrade.disabled,true);
    await shot("auto-equipment-"+width);
    await navigate("equipment-repeat-"+width);
    const repeat=await evaluate(`(()=>({s:JSON.parse(localStorage.getItem(${JSON.stringify(saveKey)})),hidden:document.getElementById("apprenticeEquipmentReport").hidden}))()`);
    assert.deepEqual(repeat.s.equipment,upgrade.s.equipment);assert.equal(repeat.s.coins,upgrade.s.coins);assert.equal(repeat.hidden,true);
    const failureFixture=await evaluate(`(async()=>{const e=await import("./engine.mjs?v=apprentice-a4");const s=e.newGame(Date.now());s.skills.fighting.level=11;s.coins=1000;return JSON.stringify(s);})()`);
    await navigate("equipment-write-fail-"+width,{[saveKey]:failureFixture,[clockKey]:null},
      "const realSet=Storage.prototype.setItem;Storage.prototype.setItem=function(k,v){if(k==="+JSON.stringify(saveKey)+")throw new Error('synthetic write failure');return realSet.call(this,k,v);};",true);
    const failReport=await evaluate('document.getElementById("loginReportBody").innerText');
    assert.match(failReport,/Progress could not be saved/);assert.match(failReport,/No upgrades purchased/);
    await evaluate('document.getElementById("loginReportDismiss").click()');
    const failed=await evaluate(`(()=>{const $=id=>document.getElementById(id);return {s:JSON.parse(localStorage.getItem(${JSON.stringify(saveKey)})),reportHidden:$("apprenticeEquipmentReport").hidden,notice:$("apprenticeEquipmentStatus").textContent,wallet:$("coinWallet").textContent};})()`);
    assert.equal(failed.s.coins,1000);assert.equal(failed.s.equipment.greatsword.quality,"poor");assert.equal(failed.reportHidden,true);assert.match(failed.notice,/Unavailable/);assert.match(failed.wallet,/1,000 coins/);
    await navigate("equipment-write-recover-"+width,{[saveKey]:failureFixture,[clockKey]:null});
    const recovered=await evaluate(`(()=>({s:JSON.parse(localStorage.getItem(${JSON.stringify(saveKey)})),hidden:document.getElementById("apprenticeEquipmentReport").hidden}))()`);
    assert.equal(recovered.s.coins,755);assert.equal(recovered.s.equipment.greatsword.quality,"masterwork");assert.equal(recovered.hidden,false);
    await navigate("equipment-no-lock-"+width,{[saveKey]:failureFixture,[clockKey]:null},"Object.defineProperty(navigator,'locks',{value:undefined});");
    const unavailable=await evaluate(`(()=>({s:JSON.parse(localStorage.getItem(${JSON.stringify(saveKey)})),status:document.getElementById("apprenticeEquipmentStatus").textContent,hidden:document.getElementById("apprenticeEquipmentReport").hidden}))()`);
    assert.equal(unavailable.s.coins,755);assert.equal(unavailable.hidden,false);assert.match(unavailable.status,/Active/);
    const analyticsFixture=await evaluate(`(async()=>{const e=await import("./engine.mjs?v=apprentice-a4");const s=e.newGame(Date.now()-3600000);s.skills.fighting.level=11;s.coins=1000;return JSON.stringify(e.chooseActivity(s,"fighting",s.settledAtMs,()=>.5).state);})()`);
    await navigate("analytics-timer-"+width,{[saveKey]:analyticsFixture,[clockKey]:null},"",true);
    const shown=await evaluate(`(()=>({open:document.getElementById("loginReport").open,started:performance.now(),text:document.getElementById("loginReportBody").innerText}))()`);
    assert.ok(shown.open);assert.match(shown.text,/Coin ledger/);assert.match(shown.text,/Equipment expertise/);assert.match(shown.text,/Attributes/);
    await delay(8000);assert.equal(await evaluate('document.getElementById("loginReport").open'),true);
    await until(()=>evaluate('!document.getElementById("loginReport").open'),"10-second auto dismissal");
    const closedAt=await evaluate("performance.now()");assert.ok(closedAt-shown.started>=8000&&closedAt-shown.started<=11500,"timer elapsed "+(closedAt-shown.started));
    console.log(JSON.stringify({width,loginAnalytics:true,autoDismissMs:Math.round(closedAt-shown.started)}));
    const capped=await evaluate(`(async()=>{const e=await import("./engine.mjs?v=cap-001");const start=Date.now()-86400000;
      const s=e.chooseActivity(e.newGame(start),"mining",start,()=>.5).state;return JSON.stringify(e.settle(s,Date.now(),()=>.5).state);})()`);
    await navigate("capped-"+width,{[saveKey]:capped,[clockKey]:null});
    const pause=await evaluate(`(()=>{const key=${JSON.stringify(saveKey)},before=JSON.parse(localStorage.getItem(key));
      document.getElementById("alphaDay").click();const after=JSON.parse(localStorage.getItem(key));
      return {before,after,notice:document.getElementById("skillXp").textContent,reset:document.getElementById("saveResetNotice").hidden};})()`);
    assert.equal(pause.reset,true);assert.ok(pause.before.skills.mining.level>=2);assert.equal(pause.after.skills.mining.level,pause.before.skills.mining.level);assert.equal(pause.after.skills.mining.xp,40*pause.after.skills.mining.level);
    await shot("capped-"+width);
    const veteran=await evaluate(`(async()=>{const e=await import("./engine.mjs?v=apprentice-a2");let s=e.newGame(Date.now());s.skills.fishing.level=51;s.skills.mining.xp=e.xpToNextLevel(1);s.items.stone=12;s.items.log=3;s.coins=44;return JSON.stringify(s);})()`);
    await navigate("master-automatic-"+width,{[saveKey]:veteran,[clockKey]:null});
    const claimed=await evaluate(`(()=>{const s=JSON.parse(localStorage.getItem(${JSON.stringify(saveKey)})),p=document.getElementById("apprenticeMasterReport");return {s,report:p.textContent,hidden:p.hidden,toggle:!!document.getElementById("apprenticeAutoMaster")};})()`);
    assert.equal(claimed.s.skills.mining.level,2);assert.equal(claimed.s.skills.mining.xp,0);assert.equal(claimed.s.items.stone,0);assert.equal(claimed.s.items.log,3);assert.equal(claimed.s.coins,44);assert.equal(claimed.hidden,false);assert.equal(claimed.toggle,false);assert.match(claimed.report,/Mining LvL 2/);assert.match(claimed.report,/12 Stone/i);
    await navigate("master-repeat-"+width);
    assert.equal(await evaluate(`JSON.parse(localStorage.getItem(${JSON.stringify(saveKey)})).skills.mining.level`),2);
    for(const mode of ["impressive_victory","humiliation"]){
      // Only synthetic saves created by production functions in this temporary
      // browser. Pick an actual resolved qualifying final event, never fake it.
      const setup=await evaluate(`(async()=>{
        const e=await import("./engine.mjs?v=cap-001");
        const a=await import("./alpha-tools.mjs?v=cap-001");
        const c=await import("./combat.mjs?v=bal-002");
        const v=await import("./combat-verdict.mjs?v=alpha-gear-a5");
        const mode=${JSON.stringify(mode)},now=Date.now(),start=now-c.BOUT_MS+1;
        let s=e.newGame(start);
        if(mode==="impressive_victory"){
          s=a.alphaMaxStats(s,"plate",start,()=>.5).state;s={...s,coins:4000000};
          for(const slot of ["head","torso","arms","legs"])s=e.buyEquipment(s,slot+":plate",{grade:0,quality:"poor"},start,()=>.5).state;
          s=e.enterGameWithApprentice(s,start,()=>.5).state;
        }else{s.skills.fighting.level=2;s.difficulties.fighting=7;s.autoFight.stage=7;}
        s=e.chooseActivity(s,"fighting",start,()=>.5).state;
        s=e.settle(s,now,()=>.5).state;
        const expected=v.combatVerdict(c.combatAtTime(s.combatSession).event);
        if(expected?.category!==mode)throw Error("Fixture did not resolve desired verdict "+JSON.stringify(expected));
        if(!e.readSave(JSON.stringify(s)))throw Error("Fixture save invalid");
        return {save:JSON.stringify(s),label:expected.label};
      })()`);
      await navigate(mode+"-"+width,{[saveKey]:setup.save,[clockKey]:null});
      await until(()=>evaluate('document.getElementById("sceneImage").complete&&document.getElementById("sceneImage").naturalWidth>0'),"verdict image loaded");
      const view=await evaluate(`(()=>{const $=id=>document.getElementById(id);$("combatPanel").scrollIntoView({block:"center"});
        return {title:$("combatEventTitle").textContent,result:$("playerResult").textContent,src:$("sceneImage").getAttribute("src"),
        overflow:document.documentElement.scrollWidth-innerWidth};})()`);
      assert.equal(new URL(view.src,origin+"/play/").pathname,"/play/assets/combat/"+(mode==="impressive_victory"?"impressive-victory":"humiliation")+".webp");
      assert.equal(await evaluate('document.getElementById("sceneImage").naturalWidth'),960);
      assert.equal(await evaluate('document.getElementById("sceneImage").naturalHeight'),640);
      assert.ok(view.title.includes(setup.label),JSON.stringify(view));
      assert.ok(view.result.includes(setup.label),JSON.stringify(view));
      assert.ok(view.overflow<=2,"verdict horizontal overflow");
      await shot(mode+"-"+width);
      console.log(JSON.stringify({width,mode,...view}));
    }

    // Real production winning bout at a known boundary; no synthetic verdicts.
    const autoFixture=await evaluate(`(async()=>{
      const e=await import("./engine.mjs?v=auto-fight-03"),c=await import("./combat.mjs?v=gear-a3");
      const now=Date.now();let s=e.chooseActivity(e.newGame(now),"fighting",now,()=>.5).state;
      s.skills.fighting={level:50,xp:0};s.autoFight={stage:0,streak:9,blocked:1,highest:0};
      const player=e.desiredArenaPlayer(s);
      for(let seed=1;seed<2000;seed++){
        const session={...c.startCombatSession(player,seed),elapsedMs:c.BOUT_MS-500,prizeCursor:0};
        if(c.combatAtTime(session).outcome==="victory"){s.combatSession=session;break;}
      }
      if(!s.combatSession||!e.readSave(s))throw Error("Invalid auto-fight fixture");
      return JSON.stringify(s);
    })()`);
    await navigate("auto-fight-online-"+width,{[saveKey]:autoFixture,[clockKey]:null});
    const initial=await evaluate(`(()=>{const $=id=>document.getElementById(id),p=$("autoFightProgress");
      p.scrollIntoView({block:"center"});return {hidden:p.hidden,stage:$("autoFightStage").textContent,highest:$("autoFightHighest").textContent,next:$("autoFightNext").textContent,
      meter:$("autoFightMeter").getAttribute("aria-valuenow"),controls:p.querySelectorAll("button,input,select").length,overflow:document.documentElement.scrollWidth-innerWidth};})()`);
    assert.equal(initial.hidden,false);assert.equal(initial.stage,"Non-grade");assert.equal(initial.highest,"Non-grade");
    assert.match(initial.next,/Retry F.*9 \/ 10/);assert.equal(initial.meter,"90");assert.equal(initial.controls,0);assert.ok(initial.overflow<=2);
    await shot("auto-fight-retry-"+width);
    // No player input: a normal visible tick completes the tenth retry win.
    await evaluate("new Promise(resolve=>setTimeout(resolve,550))");
    await evaluate(`Date.now=()=>${fixedNow+500}`);
    await until(()=>evaluate(`JSON.parse(localStorage.getItem(${JSON.stringify(saveKey)})).autoFight.stage===1`),"automatic live advance "+width);
    const passive=await evaluate(`JSON.parse(localStorage.getItem(${JSON.stringify(saveKey)}))`);
    assert.equal(passive.coins,12);assert.equal(passive.autoFight.highest,0);
    assert.equal(passive.combatLoadout,"greatsword");assert.equal(passive.autoFight.streak,0);
    await navigate("auto-fight-gear-"+width,{[saveKey]:autoFixture,[clockKey]:null});
    // Wait for the ordinary real foreground heartbeat, then make the next
    // gear action cross the bout boundary synchronously in the same task.
    await evaluate("new Promise(resolve=>setTimeout(resolve,550))");
    const online=await evaluate(`(()=>{const key=${JSON.stringify(saveKey)},before=JSON.parse(localStorage.getItem(key));
      Date.now=()=>${fixedNow+500};document.querySelector('[data-loadout="bow"]').click();
      const after=JSON.parse(localStorage.getItem(key));return {before,after,stage:document.getElementById("autoFightStage").textContent,next:document.getElementById("autoFightNext").textContent};})()`);
    assert.equal(online.after.autoFight.stage,1);assert.equal(online.after.autoFight.streak,0);
    assert.equal(online.after.coins-online.before.coins,12);assert.equal(online.after.combatLoadout,"bow");
    assert.equal(online.stage,"F");assert.match(online.next,/Next: E.*0 \/ 3/);
    await navigate("auto-fight-reload-"+width);
    const reload=await evaluate(`JSON.parse(localStorage.getItem(${JSON.stringify(saveKey)}))`);
    assert.deepEqual(reload.autoFight,online.after.autoFight);assert.equal(reload.coins,online.after.coins);
    // Returning from an absent interval pays the same old-grade reward but
    // never completes the retry, including visibility catch-up.
    await navigate("auto-fight-offline-"+width,{[saveKey]:autoFixture,[clockKey]:null});
    const hidden=await evaluate(`(()=>{const key=${JSON.stringify(saveKey)},before=JSON.parse(localStorage.getItem(key));
      Object.defineProperty(document,"visibilityState",{configurable:true,value:"hidden"});
      document.dispatchEvent(new Event("visibilitychange"));Date.now=()=>${fixedNow+500};
      Object.defineProperty(document,"visibilityState",{configurable:true,value:"visible"});
      document.dispatchEvent(new Event("visibilitychange"));delete document.visibilityState;
      const after=JSON.parse(localStorage.getItem(key));return {before,after,next:document.getElementById("autoFightNext").textContent};})()`);
    assert.deepEqual(hidden.after.autoFight,hidden.before.autoFight);assert.equal(hidden.after.coins-hidden.before.coins,12);
    assert.match(hidden.next,/Retry F.*9 \/ 10/);
    const idle=await evaluate(`(()=>{const key=${JSON.stringify(saveKey)},before=JSON.parse(localStorage.getItem(key));document.getElementById("alphaDay").click();return {before,after:JSON.parse(localStorage.getItem(key))};})()`);
    assert.deepEqual(idle.before.autoFight,idle.after.autoFight);
    console.log(JSON.stringify({width,autoFight:true,liveStage:online.after.autoFight.stage,offlineStage:hidden.after.autoFight.stage,liveCoins:online.after.coins,offlineCoins:hidden.after.coins}));
    console.log("Browser smoke passed at "+width+"px: reset notice, alpha controls, persistence and real verdicts.");
    // Actual public manager route (legacy fixtures above remain independent).
    const managerKey="idle-game-manager-v2";
    const url=origin+"/play/?manager="+width;
    const script=await send("Page.addScriptToEvaluateOnNewDocument",{source:`if(location.href===${JSON.stringify(url)}){localStorage.removeItem(${JSON.stringify(managerKey)});localStorage.removeItem("idle-game-manager-clock-v2");localStorage.setItem("idle-game-manager-v1","retired player progress");localStorage.setItem("idle-game-manager-clock-v1","retired clock");localStorage.setItem(${JSON.stringify(saveKey)},"retired prototype progress");localStorage.setItem("idle-game-alpha-clock-v1","retired prototype clock");localStorage.setItem("unrelated-storage-test","keep");Date.now=()=>${fixedNow};}`});
    await send("Page.navigate",{url});
    await until(async()=>{const status=await evaluate(`({ready:document.getElementById("saveStatus")?.getAttribute("data-game-ready"),notice:document.getElementById("migrationNotice")?.textContent,status:document.getElementById("saveStatus")?.textContent})`);if(status?.status==="Progress not saved")throw Error(status.notice);if(runtimeErrors.length)throw Error(runtimeErrors.at(-1));return status?.ready==="true";},"manager loaded "+width);
    await send("Emulation.setEmulatedMedia",{features:[{name:"prefers-reduced-motion",value:"no-preference"}]});
    assert.ok(await evaluate(`!new URL(location.href).searchParams.has("legacy") &&
      [...document.styleSheets].some(sheet=>sheet.href&&new URL(sheet.href).pathname==="/play/manager-ui.css")`),
      "defeat and raid-cue smoke must run with the actual game stylesheet");
    const defeat=await evaluate(`(async()=>{
      const {createBattleScreen}=await import("./shared-battle-screen.mjs");
      const ns="http://www.w3.org/2000/svg";
      const names={"player:0":"Ally","enemy:0":"Boss"};
      const frame=(hp,ally=7)=>({"player:0":{x:0,y:0,hp:ally,maxHP:10,size:1},"enemy:0":{x:1,y:0,hp,maxHP:10,size:1}});
      const fight={names,boardWidth:3,boardHeight:1,formation:[{id:"player:0",side:"player"},{id:"enemy:0",side:"enemy"}],
        events:[{vitals:frame(10)},{actor:"player:0",target:"enemy:0",damage:10,vitals:frame(0)},{actor:"player:0",target:"player:0",healing:3,vitals:frame(0,10)}]};
      const run=mode=>{
        const holder=document.createElement("section"),board=document.createElementNS(ns,"svg");
        holder.dataset.vigilTheme="grim";board.style.width="120px";holder.append(board);document.body.append(holder);
        const screen=createBattleScreen(holder,board);screen.activate(mode);
        const port=screen.port(mode);port.open(fight);port.draw(0);
        if(mode==="arena"){port.draw(2);port.draw(2);}else{port.draw(2,1);port.draw(2,1);}
        const effect=board.querySelector("[data-death-event]");
        return {holder,board,before:{count:board.querySelectorAll("[data-death-event]").length,
          hidden:getComputedStyle(board.querySelector('[data-fighter="enemy:0"]')).visibility==="hidden",
          animation:effect&&getComputedStyle(effect.querySelector(".arena-death-fall")).animationName,
          cues:[...board.querySelectorAll("[data-event]")].map(cue=>({
            kind:cue.dataset.action,text:cue.textContent,source:cue.dataset.source,target:cue.dataset.target,
            stroke:parseFloat(getComputedStyle(cue.querySelector("path,circle")).strokeWidth),
            size:parseFloat(getComputedStyle(cue.querySelector("text")).fontSize)
          }))}};
      };
      const cases=["arena","raid","world"].map(run);
      await new Promise(resolve=>setTimeout(resolve,450));
      const lingering=cases.map(({board})=>{
        const corpse=board.querySelector('[data-death-event]');
        return {count:board.querySelectorAll('[data-death-event]').length,
          corpse:!!corpse&&Number(getComputedStyle(corpse.querySelector(".arena-death-fall")).opacity)>.5,
          blood:!!corpse&&Number(getComputedStyle(corpse.querySelector(".arena-death-trace")).opacity)>.5,
          label:corpse?.querySelector("[data-death-label]").textContent,
          below:!!corpse&&!!(corpse.compareDocumentPosition(board.querySelector('[data-fighter]'))&Node.DOCUMENT_POSITION_FOLLOWING)};
      });
      await new Promise(resolve=>setTimeout(resolve,4800));
      return cases.map(({holder,board,before},i)=>{const left=board.querySelectorAll("[data-death-event]").length;
        holder.remove();return {...before,lingering:lingering[i],left};});
    })()`);
    for(const cue of defeat)assert.deepEqual({count:cue.count,hidden:cue.hidden,animation:cue.animation,lingering:cue.lingering,left:cue.left},
      {count:1,hidden:true,animation:"arena-death-fall",lingering:{count:1,corpse:true,blood:true,label:"E1",below:true},left:0});
    assert.deepEqual(defeat[0].cues,[]);
    const cueSize=width<=500?24:21;
    for(const view of defeat.slice(1))assert.deepEqual(view.cues,[
      {kind:"damage",text:"−10",source:"player:0",target:"enemy:0",stroke:2.25,size:cueSize},
      {kind:"heal",text:"+3",source:"player:0",target:"player:0",stroke:2.25,size:cueSize}]);
    assert.deepEqual(await evaluate('Array.from(document.querySelectorAll("details#alphaClanPanel,details#pvpPanel,details#leaderboardPanel,details#endlessTowerPanel,details#raidPanel,details#worldBossesPanel"), panel => panel.id)'),["alphaClanPanel","pvpPanel","leaderboardPanel","endlessTowerPanel","raidPanel","worldBossesPanel"],"game panels follow the requested reading order");
    await send("Page.removeScriptToEvaluateOnNewDocument",{identifier:script.identifier});
    await evaluate('document.querySelector("#arenaPlayers button").click()');
    assert.equal(await evaluate('document.getElementById("arenaFighterDialog").open && document.getElementById("mainClassChoice").checkVisibility() && document.getElementById("raceChoice").checkVisibility() && !document.querySelector("#battleGroupPanel,#progressPanel,#stanceInfoDialog,#tacticButtons")'),true);
    const locked=await evaluate(`(()=>({main:[...document.querySelectorAll("#mainClassChoice [data-choice]")].every(b=>b.disabled&&b.dataset.locked==="true"&&b.textContent.includes("Unlock Lv 10")&&b.getAttribute("aria-pressed")==="false"),special:[...document.querySelectorAll("#specialClassChoice [data-choice]")].every(b=>b.disabled&&b.dataset.locked==="true"&&b.getAttribute("aria-pressed")==="false"&&b.textContent.includes("Unlock Lv 30")&&getComputedStyle(b).backgroundColor==="rgb(39, 39, 39)"&&getComputedStyle(b).color==="rgb(181, 181, 181)"&&b.getBoundingClientRect().height>=44),players:document.getElementById("arenaPlayers").children.length,enemies:document.getElementById("arenaEnemies").children.length}))()`);
    assert.equal(locked.main,true);assert.equal(locked.special,true);assert.equal(locked.players,7);assert.equal(locked.enemies,7);
    const rosterLocked=await evaluate(`(()=>["arenaPlayers","arenaEnemies"].map(id=>{const grim=document.documentElement.dataset.vigilTheme==="grim",root=document.getElementById(id),cards=[...root.querySelectorAll(".arena-slot-locked")];return {active:root.querySelectorAll(".battle-fighter").length,levels:cards.map(c=>Number(c.dataset.unlockLevel)),labels:cards.every(c=>c.textContent.includes("Fighting Lv "+c.dataset.unlockLevel)&&getComputedStyle(c).backgroundColor===(grim?"rgb(24, 24, 28)":"rgb(39, 39, 39)")&&getComputedStyle(c).color===(grim?"rgb(189, 183, 183)":"rgb(181, 181, 181)")&&getComputedStyle(c).borderTopStyle==="dashed"&&getComputedStyle(c.querySelector("strong"),"::after").backgroundImage!=="none"&&c.checkVisibility()&&!c.querySelector("svg,progress")),overflow:document.documentElement.scrollWidth-innerWidth}}))()`);
    for(const side of rosterLocked){assert.equal(side.active,1);assert.deepEqual(side.levels,[5,10,15,20,25,30]);assert.equal(side.labels,true);assert.ok(side.overflow<=2);}
    assert.equal(await evaluate('["idle-game-manager-v1","idle-game-manager-clock-v1","idle-game-prototype-v1","idle-game-alpha-clock-v1"].every(k=>localStorage.getItem(k)===null)&&localStorage.getItem("unrelated-storage-test")==="keep"'),true,"old game saves retired, unrelated storage retained");
    const lockedInfo=await evaluate(`(()=>{const before=localStorage.getItem(${JSON.stringify(managerKey)}),b=document.querySelector("#specialClassChoice [data-choice]");b.click();const info=document.querySelector("#specialClassChoice [data-class-info]");info.click();const open=document.getElementById("classInfoDialog").open;document.getElementById("classInfoClose").click();return {open,unchanged:before===localStorage.getItem(${JSON.stringify(managerKey)})}})()`);
    assert.deepEqual(lockedInfo,{open:true,unchanged:true},"locked choices cannot commit; their class guides remain readable");
    const lockedMainInfo=await evaluate(`(()=>{const key=${JSON.stringify(managerKey)},before=localStorage.getItem(key),b=document.querySelector("#mainClassChoice [data-main-info=Warrior]");if(!b||b.disabled)return false;b.click();const d=document.getElementById("mainInfoDialog"),paths=[...d.querySelectorAll("[data-path-info]")];const good=d.open&&document.getElementById("mainInfoUnlockLevel")?.textContent==="10"&&document.getElementById("mainInfoSkill").textContent==="Power Strike"&&paths.map(p=>p.dataset.pathInfo).join(",")==="blademaster,linebreaker"&&b.getBoundingClientRect().width>=44&&b.getBoundingClientRect().height>=44&&d.scrollWidth<=d.clientWidth+2;paths[0].click();const detail=document.getElementById("classInfoDialog").open&&document.getElementById("classInfoHeading").textContent==="Blademaster";document.getElementById("classInfoClose").click();document.getElementById("mainInfoClose").click();return good&&detail&&before===localStorage.getItem(key);})()`);
    assert.equal(lockedMainInfo,true,"locked main class guide and nested specialization are read-only");
    assert.ok(await evaluate('document.getElementById("arenaFighterProgress").textContent.includes("Main class unlocks at 10")'));
    assert.equal(await evaluate('(()=>{const icons=[...document.querySelectorAll("#raceChoice [data-race-emblem]")];return icons.length===5&&new Set(icons.map(x=>x.querySelector("path").getAttribute("d"))).size===5&&icons.every(x=>x.getAttribute("aria-hidden")==="true"&&x.getBoundingClientRect().width>=22)})()'),true,"each picker race has a distinct big icon and a visible label");
    assert.equal(await evaluate('["#arenaPlayers","#arenaEnemies"].every(id=>{const area=document.querySelector(id);return [...area.querySelectorAll(".battle-fighter")].every(card=>{const badge=card.querySelector("[data-race-emblem]");return badge?.getAttribute("aria-label")?.endsWith(" race")&&card.querySelectorAll(".arena-fighter-icons .arena-token").length===1})&&!area.querySelector(".arena-slot-locked [data-race-emblem]")})'),true,"both teams show race alongside role only on unlocked cards");
    await shot("recruitment-"+width);
    await evaluate('document.querySelector("#arenaFighterDialog form button").click()');
    // Exact boundary fixtures: character 1 unlocks main class at 10, specialization at 30.
    const mainSave=await evaluate(`(()=>{const s=JSON.parse(localStorage.getItem(${JSON.stringify(managerKey)}));s.battleGroup.member1.recruitment={active:true,level:10,xp:0};return JSON.stringify(s)})()`);
    const mainUrl=origin+"/play/?main-unlock="+width;
    const mainInject=await send("Page.addScriptToEvaluateOnNewDocument",{source:`if(location.href===${JSON.stringify(mainUrl)}){localStorage.setItem(${JSON.stringify(managerKey)},${JSON.stringify(mainSave)});Date.now=()=>${fixedNow};}`});
    await send("Page.navigate",{url:mainUrl});await until(()=>evaluate('document.getElementById("saveStatus")?.getAttribute("data-game-ready")==="true"'),"level 10 main class loaded");
    await send("Page.removeScriptToEvaluateOnNewDocument",{identifier:mainInject.identifier});
    await evaluate('document.querySelector("#arenaPlayers button").click()');
    assert.equal(await evaluate('(()=>[...document.querySelectorAll("#mainClassChoice [data-choice]")].every(b=>!b.disabled&&b.title.includes("Cooldown: 5 rounds"))&&document.getElementById("classChoiceStatus").textContent.includes("Active class skill:")&&[...document.querySelectorAll("#specialClassChoice [data-choice]")].every(b=>b.disabled&&b.textContent.includes("Unlock Lv 30")))()'),true);
    assert.ok(await evaluate('document.getElementById("arenaFighterProgress").textContent.includes("Character level 10 · Specialization unlocks at 30")'));
    assert.equal(await evaluate('Array.from(document.querySelectorAll("#characterClassOptions .class-info-button")).every(button=>button.querySelector(".class-info-mark")?.textContent==="i"&&button.getAttribute("aria-label")&&button.getBoundingClientRect().width>=44)'),true,"class info has a font-safe icon and keeps its accessible name and tap target");
    await shot("character-class-sheet-"+width);
    await evaluate('document.querySelector("#arenaFighterDialog form button").click()');
    const unlockSave=await evaluate(`(()=>{const s=JSON.parse(localStorage.getItem(${JSON.stringify(managerKey)}));s.battleGroup.member1.recruitment={active:true,level:30,xp:0};return JSON.stringify(s)})()`);
    const unlockUrl=origin+"/play/?specialization-unlock="+width;
    const unlockInject=await send("Page.addScriptToEvaluateOnNewDocument",{source:`if(location.href===${JSON.stringify(unlockUrl)}){localStorage.setItem(${JSON.stringify(managerKey)},${JSON.stringify(unlockSave)});Date.now=()=>${fixedNow};}`});
    await send("Page.navigate",{url:unlockUrl});await until(()=>evaluate('document.getElementById("saveStatus")?.getAttribute("data-game-ready")==="true"'),"level 30 specialization loaded");
    await send("Page.removeScriptToEvaluateOnNewDocument",{identifier:unlockInject.identifier});
    await evaluate('document.querySelector("#arenaPlayers button").click()');
    const unlocked=await evaluate('(()=>{const buttons=[...document.querySelectorAll("#specialClassChoice [data-choice]")];return buttons.length===2&&buttons.every(b=>!b.disabled&&b.dataset.locked==="false"&&!b.textContent.includes("Unlock Lv 30")&&getComputedStyle(b).backgroundColor!=="rgb(39, 39, 39)")&&buttons.some(b=>b.getAttribute("aria-pressed")==="true")})()');
    assert.equal(unlocked,true,"level 30 restores active specialization styling and selection");
    await evaluate('document.querySelector("#specialClassChoice [data-choice=grimwarden]").click()');
    await until(()=>evaluate(`JSON.parse(localStorage.getItem(${JSON.stringify(managerKey)})).battleGroup.member1.selected==="grimwarden"`),"level 30 specialization choice saved");
    await evaluate('document.querySelector("#raceChoice [data-choice=orc]").click()');
    await until(()=>evaluate(`(()=>{const m=JSON.parse(localStorage.getItem(${JSON.stringify(managerKey)})).battleGroup.member1;return m.selected==="ragebreaker"&&m.recruitment.level===1&&m.raceProgress.human.level===30})()`),"new Orc race starts at level 1");
    assert.equal(await evaluate('[...document.querySelectorAll("#mainClassChoice [data-choice],#specialClassChoice [data-choice]")].every(b=>b.disabled)'),true,"untrained Orc cannot pick a main or specialized class");
    await evaluate('document.querySelector("#raceChoice [data-choice=human]").click()');
    await until(()=>evaluate(`(()=>{const m=JSON.parse(localStorage.getItem(${JSON.stringify(managerKey)})).battleGroup.member1;return m.selected==="grimwarden"&&m.recruitment.level===30&&m.raceProgress.orc.level===1})()`),"returning to Human restores its specialization and level");
    await shot("specialization-unlocked-"+width);
    // Inject a full-roster regression fixture directly into the new test namespace; production never imports retired saves.
    const legacySave=await evaluate(`(async()=>{const m=await import("/play/arena-manager.mjs");const {startGroupSession}=await import("/play/battle-group-timeline.mjs"),{desiredArenaPlayer}=await import("/play/engine.mjs");const s=m.enterArena(m.newArenaManager(${fixedNow}),${fixedNow},()=>.5).state;s.combatSession=startGroupSession(s.battleGroup,desiredArenaPlayer(s),s.teamwork.level,${fixedNow}>>>0,{rules:10,arenaTactics:1,classInstincts:true});return JSON.stringify(s)})()`);
    const legacyUrl=origin+"/play/?manager-legacy="+width;
    const legacyInject=await send("Page.addScriptToEvaluateOnNewDocument",{source:`if(location.href===${JSON.stringify(legacyUrl)}){localStorage.removeItem("vigil-visual-style-v1");localStorage.setItem(${JSON.stringify(managerKey)},${JSON.stringify(legacySave)});}`});
    await send("Page.navigate",{url:legacyUrl});await until(()=>evaluate('document.getElementById("saveStatus")?.getAttribute("data-game-ready")==="true"'),"legacy full roster loaded");
    await send("Page.removeScriptToEvaluateOnNewDocument",{identifier:legacyInject.identifier});
    const defaultStyle=await evaluate('(()=>{const b=document.getElementById("vigilStyle");return {name:document.documentElement.dataset.vigilTheme,label:b.textContent,height:b.getBoundingClientRect().height,overflow:document.documentElement.scrollWidth-innerWidth,background:getComputedStyle(document.body).backgroundImage};})()');
    assert.equal(defaultStyle.name,"blue");assert.equal(defaultStyle.label,"Style: Blue");assert.ok(defaultStyle.height>=44&&defaultStyle.overflow<=2);assert.match(defaultStyle.background,/rgb\(36, 57, 78\)/);
    assert.deepEqual(await evaluate('(()=>{const b=document.getElementById("vigilStyle");b.click();return [document.documentElement.dataset.vigilTheme,b.getAttribute("aria-pressed"),localStorage.getItem("vigil-visual-style-v1")];})()'),["grim","true","grim"]);
    const themedUrl=legacyUrl+"&style-reopen=1";
    await send("Page.navigate",{url:themedUrl});
    await until(()=>evaluate(`location.href===${JSON.stringify(themedUrl)}&&document.readyState==="complete"&&document.getElementById("saveStatus")?.getAttribute("data-game-ready")==="true"`),"theme reopened "+width);
    assert.equal(await evaluate('document.documentElement.dataset.vigilTheme'),"grim","the chosen style persists on a new document");
    assert.deepEqual(await evaluate('(()=>{const b=document.getElementById("vigilStyle");b.click();return [document.documentElement.dataset.vigilTheme,b.getAttribute("aria-pressed")];})()'),["blue","false"]);
    const check=await evaluate(`(()=>({selects:document.querySelectorAll("select").length,counts:["raceChoice","mainClassChoice","specialClassChoice"].map(id=>document.getElementById(id).querySelectorAll("button[data-choice]").length),manual:!!document.getElementById("weaponButtons")||!!document.getElementById("armourButtons"),overflow:document.documentElement.scrollWidth-innerWidth,activity:JSON.parse(localStorage.getItem(${JSON.stringify(managerKey)})).activity,arenaOnly:JSON.parse(localStorage.getItem(${JSON.stringify(managerKey)})).arenaOnly,removed:["currentWork","workXP","resourceList","activityLevels"].every(id=>!document.getElementById(id))}))()`);
    assert.equal(check.selects,0);assert.deepEqual(check.counts,[0,0,0]);assert.equal(check.manual,false);assert.ok(check.overflow<=2);assert.equal(check.activity,"fighting");assert.equal(check.arenaOnly,true);assert.equal(check.removed,true);
    const placement=await evaluate(`(()=>{const grid=document.querySelector(".manager-grid"),arena=grid.querySelector(".arena-card"),rect=arena.getBoundingClientRect();return {first:grid.firstElementChild===arena,full:Math.abs(rect.width-grid.getBoundingClientRect().width)<=2,above:rect.bottom<=document.getElementById("alphaClanPanel").getBoundingClientRect().top};})()`);
    assert.deepEqual(placement,{first:true,full:true,above:true},"arena first and full-width");
    const retiredClan=await evaluate(`(()=>{const p=document.getElementById("alphaClanPanel");p.open=true;const s=JSON.parse(localStorage.getItem(${JSON.stringify(managerKey)})),link=document.getElementById("openRealClans");return {active:s.alphaClan??null,retired:s.retiredTestClan?.id,link:link.href,target:link.target,hasOldControls:!!document.getElementById("clanJoinRaid"),oldCopy:p.textContent.includes("Automatically joined on login"),overflow:document.documentElement.scrollWidth-document.documentElement.clientWidth};})()`);
    assert.deepEqual(retiredClan,{active:null,retired:"ashen_covenant",link:"https://idlegame.paegle.dev/clans/",target:"_blank",hasOldControls:false,oldCopy:false,overflow:0},"old test clan retires without auto-enrolling anyone in a real clan");
    const pref=await evaluate(`(()=>{const p=document.getElementById("arenaPreferencePanel");p.open=true;const buttons=[...p.querySelectorAll("[data-zone]")],save=document.getElementById("arenaPreferenceSave");return {count:buttons.length,visible:buttons.every(b=>b.checkVisibility()&&b.getBoundingClientRect().height>=44),disabled:save.disabled};})()`);
    assert.deepEqual(pref,{count:8,visible:true,disabled:true});
    await evaluate('(()=>{const b=[...document.querySelectorAll("#arenaPreferenceChoices button")];b.slice(0,3).forEach(x=>x.click());document.getElementById("arenaPreferenceSave").click();})()');
    await until(()=>evaluate(`JSON.parse(localStorage.getItem(${JSON.stringify(managerKey)})).arenaPreferences?.favorites?.length===3`),"arena preference saved");
    await evaluate('document.getElementById("arenaPreferencePanel").open=false');
    const futurePanels=await evaluate(`(()=>{const ids=["pvpPanel","clanWarsPanel"],panels=ids.map(id=>document.getElementById(id)),before=localStorage.getItem(${JSON.stringify(managerKey)});for(const p of panels)p.querySelector("summary").click();const checks=panels.every(p=>p.open&&p.checkVisibility()&&p.querySelector("summary").getBoundingClientRect().height>=44&&p.querySelector("summary").textContent.includes(p.id==="pvpPanel"?"Ranked Arena":"Ranked")&&!p.querySelector("button,input,select,textarea"));const world=document.getElementById("worldBossesPanel");world.open=true;const boss=world.querySelector("h3").textContent,joinHidden=document.getElementById("worldBossAttack").hidden;const nested=document.getElementById("alphaClanPanel").contains(document.getElementById("clanWarsPanel"));return {checks,boss,joinHidden,nested,unchanged:before===localStorage.getItem(${JSON.stringify(managerKey)}),overflow:document.documentElement.scrollWidth-document.documentElement.clientWidth};})()`);
    assert.deepEqual(futurePanels,{checks:true,boss:"Queen Ant",joinHidden:true,nested:true,unchanged:true,overflow:0},"account Arena and Clan Wars");
    assert.equal(await evaluate('document.querySelector("#pvpPanel a")?.getAttribute("href")'),"https://idlegame.paegle.dev/pvp/","Arena leads to the signed-in player list");
    await shot("coming-soon-"+width);
    assert.equal(await evaluate('document.querySelector("#leaderboardPanel a")?.getAttribute("href")'),"https://idlegame.paegle.dev/leaderboard/","Fighting leaderboard points to the live account service");
    await evaluate('for(const id of ["leaderboardPanel","pvpPanel","worldBossesPanel","clanWarsPanel"])document.getElementById(id).open=false');
    await shot("alpha-clan-"+width);await evaluate('document.getElementById("alphaClanPanel").open=false');
    const untouchedCharacter=await evaluate(`JSON.parse(localStorage.getItem(${JSON.stringify(managerKey)})).battleGroup.member1.selected`);
    await evaluate('document.querySelectorAll("#arenaPlayers button")[1].click();document.querySelector("#raceChoice [data-choice=orc]").click();document.querySelector("#raceChoice [data-choice=human]").click()');
    assert.equal(await evaluate('document.querySelector("#raceChoice [data-choice=human]").getAttribute("aria-pressed")'),"true","race browsing can return to initial race");
    await evaluate('document.querySelector("#raceChoice [data-choice=orc]").click();document.querySelector("#mainClassChoice [data-choice=Raider]").click()');
    assert.equal(await evaluate(`JSON.parse(localStorage.getItem(${JSON.stringify(managerKey)})).battleGroup.member2.selected`),"blademaster","race and main class browsing must not change the active class");
    assert.equal(await evaluate('document.getElementById("characterStatsPanel")===null && document.querySelectorAll("#arenaFighterProgress [data-character-attribute]").length===6'),true,"individual six stats only");
    // This guide previews new Arena openings even when browsing a legacy roster.
    const guide=await evaluate(`(async()=>{const {GROUP_RACES,groupMainClasses,groupSpecializations}=await import("/play/battle-group-classes.mjs");const {NEW_ARENA_CLASS_KIT,SUPPORT_KIT_REVISION}=await import("/play/class-kits.mjs");const {classTacticalInfo}=await import("/play/class-tactical-info.mjs");const {NEW_TEAM_INSTINCTS}=await import("/play/arena-tactics.mjs");const timing=a=>a.opening?"Battle opening":a.cooldown+" combat rounds";let count=0;const before=JSON.parse(localStorage.getItem(${JSON.stringify(managerKey)}));for(const race of GROUP_RACES){document.querySelector("#raceChoice [data-choice="+race+"]").click();for(const main of groupMainClasses(race)){document.querySelector("#mainClassChoice [data-choice="+main+"]").click();for(const c of groupSpecializations(race,main)){const b=document.querySelector("[data-class-info="+c.id+"]");if(!b)throw Error("missing info "+c.id);const r=b.getBoundingClientRect();if(r.width<44||r.height<44)throw Error("small info target");b.click();const info=classTacticalInfo(c.id,8,Boolean(NEW_TEAM_INSTINCTS),NEW_ARENA_CLASS_KIT),changed={flameweaver:"Fire Ring",linebreaker:"Long Sweep",bloodsage:"Blood Pact"};
      if(NEW_ARENA_CLASS_KIT===SUPPORT_KIT_REVISION&&NEW_TEAM_INSTINCTS){
        const opening={war_dancer:"War Dance",wardchanter:"Sheltering Song",runesage:"Renewal",hexchief:"Withering Seal",warcaller:"Life Chant"}[c.id];
        if(opening&&(document.querySelector("#classSkillPath li strong")?.textContent!==opening||
          !document.getElementById("classInfoAction").textContent.includes("do not stack")))throw Error("incorrect support opening "+c.id);
      }
      const dialog=document.getElementById("classInfoDialog");if(!dialog.open||document.getElementById("classInfoHeading").textContent!==c.name||!document.getElementById("classInfoEquipment").textContent.includes(c.weaponLabel)||!document.getElementById("classInfoEquipment").textContent.includes(c.armour)||["classInfoAction","classInfoAttributes","classInfoGrowth","classInfoPassiveEffect","classInfoPrimaryEffect","classInfoSecondaryEffect","classInfoStrong","classInfoBest","classInfoWeak","classInfoWorst"].some(id=>!document.getElementById(id).textContent)||document.getElementById("classInfoPassiveName").textContent!==info.passive.name||document.getElementById("classInfoPrimaryName").textContent!==info.abilities[0].name||document.getElementById("classInfoSecondaryName").textContent!==(NEW_ARENA_CLASS_KIT&&changed[c.id]||info.abilities[1].name)||document.getElementById("classInfoPrimaryCooldown").textContent!==timing(info.abilities[0])||document.getElementById("classInfoSecondaryCooldown").textContent!==timing(info.abilities[1])||dialog.scrollWidth>dialog.clientWidth+2)throw Error("incorrect class guide "+c.id);document.getElementById("classInfoClose").click();count++;}}}const after=JSON.parse(localStorage.getItem(${JSON.stringify(managerKey)}));return {count,unchanged:JSON.stringify(before.battleGroup)===JSON.stringify(after.battleGroup)&&before.coins===after.coins,overflow:document.documentElement.scrollWidth-innerWidth};})()`);
    const mainGuide=await evaluate(`(async()=>{const {GROUP_RACES,groupMainClasses,groupSpecializations,RACE_LABELS}=await import("/play/battle-group-classes.mjs"),{MAIN_CLASS_SKILLS}=await import("/play/class-kits.mjs");const {NEW_TEAM_INSTINCTS}=await import("/play/arena-tactics.mjs");const key=${JSON.stringify(managerKey)},before=JSON.parse(localStorage.getItem(key));let count=0,paths=0;for(const race of GROUP_RACES){document.querySelector("#raceChoice [data-choice="+race+"]").click();for(const main of groupMainClasses(race)){const b=document.querySelector("#mainClassChoice [data-main-info="+main+"]");if(!b||b.disabled||b.getBoundingClientRect().width<44||b.getBoundingClientRect().height<44)throw Error("missing main info "+race+" "+main);b.click();const d=document.getElementById("mainInfoDialog"),a=MAIN_CLASS_SKILLS[main],items=[...d.querySelectorAll("[data-path-info]")];if(!d.open||document.getElementById("mainInfoHeading").textContent!==RACE_LABELS[race]+" "+main||document.getElementById("mainInfoSkill").textContent!==a.name||document.getElementById("mainInfoCooldown").textContent!==(NEW_TEAM_INSTINCTS&&a.type==="support_buff"?"Battle opening":a.cooldown+" combat rounds")||document.getElementById("mainInfoSkillEffect").textContent!==(NEW_TEAM_INSTINCTS&&a.type==="support_buff"?"Boosts the entire party at battle start. Buffs stack and last the whole fight, even if the caster falls.":a.description)||items.map(x=>x.dataset.pathInfo).join(",")!==groupSpecializations(race,main).map(x=>x.id).join(",")||d.scrollWidth>d.clientWidth+2)throw Error("invalid main guide "+race+" "+main);for(const item of items){item.click();if(!document.getElementById("classInfoDialog").open||!d.open)throw Error("missing nested guide");document.getElementById("classInfoClose").click();paths++;}document.getElementById("mainInfoClose").click();count++;}}const after=JSON.parse(localStorage.getItem(key));return {count,paths,unchanged:JSON.stringify(before.battleGroup)===JSON.stringify(after.battleGroup)&&before.coins===after.coins};})()`);
    assert.deepEqual(mainGuide,{count:18,paths:31,unchanged:true},"all race-specific main class guides and paths");
    assert.equal(guide.count,31);assert.equal(guide.unchanged,true);assert.ok(guide.overflow<=2);
    await evaluate('document.querySelector("#raceChoice [data-choice=orc]").click();document.querySelector("#mainClassChoice [data-choice=Raider]").click();document.querySelector("#specialClassChoice [data-choice=ragebreaker]").click()');
    await until(()=>evaluate(`JSON.parse(localStorage.getItem(${JSON.stringify(managerKey)})).battleGroup.member2.selected==="ragebreaker"`),"manager class");
    await evaluate('document.querySelector("#arenaFighterDialog form button").click()');
    await until(()=>evaluate(`(()=>{const s=JSON.parse(localStorage.getItem(${JSON.stringify(managerKey)}));return s.battleGroup.member2.selected==="ragebreaker"&&s.battleGroup.member1.selected===${JSON.stringify(untouchedCharacter)}&&s.combatSession.classInstincts===true;})()`),"class change affects only the selected character, with stance-free combat");
    const planningDelay=await evaluate('(async()=>((await import("/play/team-focus.mjs")).INSTANT_FIGHTS_ENABLED?0:5000))()');
    const liveBoutMs=10000+planningDelay;
    // A large clock jump is an offline return, not a foreground fight.
    const advanceLive=async(start,end)=>{
      for(let clock=start;clock<end;){
        clock=Math.min(end,clock+5000);
        await evaluate(`Date.now=()=>${clock}`);
        await until(()=>evaluate(`JSON.parse(localStorage.getItem(${JSON.stringify(managerKey)})).settledAtMs===${clock}`),"live save reached clock "+clock);
      }
    };
    await advanceLive(fixedNow,fixedNow+liveBoutMs);
    await until(()=>evaluate(`JSON.parse(localStorage.getItem(${JSON.stringify(managerKey)})).combatSession.prizeCursor===1`),"first live bout committed");
    await advanceLive(fixedNow+liveBoutMs,fixedNow+2*liveBoutMs);
    await until(()=>evaluate(`(()=>{const s=JSON.parse(localStorage.getItem(${JSON.stringify(managerKey)}));if(document.getElementById("saveStatus").textContent==="Progress not saved")throw Error(document.getElementById("migrationNotice").textContent);return s.combatSession.prizeCursor===2&&s.arenaOnly&&s.managerWork===undefined&&s.skills.hunting.xp===0&&Object.values(s.items).every(v=>v===0)&&s.skills.fighting.xp>0&&document.querySelectorAll(".battle-fighter").length===14;})()`),"manager combat only");
    const arena=await evaluate(`(()=>({phase:document.getElementById("battleFighters").dataset.phase,percent:document.getElementById("battleCalculation").value,environment:document.getElementById("arenaEnvironment").textContent,bars:document.querySelectorAll(".battle-fighter progress").length,players:document.getElementById("arenaPlayers").children.length,enemies:document.getElementById("arenaEnemies").children.length,icons:document.querySelectorAll(".arena-match svg").length,overflow:document.documentElement.scrollWidth-innerWidth}))()`);
    assert.ok([planningDelay?"planning":"calculating","resolved"].includes(arena.phase));assert.ok(arena.percent>=0&&arena.percent<=100);assert.notEqual(arena.environment,"—");assert.equal(arena.bars,0);assert.equal(arena.players,7);assert.equal(arena.enemies,7);assert.equal(await evaluate('document.querySelectorAll(".arena-slot-locked").length'),0);assert.ok(arena.icons>=15);assert.ok(arena.overflow<=2);
    assert.ok(await evaluate(`(()=>{
      const board=document.getElementById("arenaLiveBoard"),teams=document.getElementById("arenaRosters");
      return document.querySelectorAll("#arenaLiveBoard").length===1 && board.checkVisibility() &&
        teams.checkVisibility() && board.getBoundingClientRect().bottom<=teams.getBoundingClientRect().top;
    })()`),"the single live board is above the Arena rosters");
    const buffLegend=await evaluate(`(async()=>{
      const {renderBuffIcons}=await import("/play/arena-buff-icons.mjs");
      const button=document.getElementById("arenaBuffInfo"),dialog=document.getElementById("arenaBuffDialog");
      const row=document.getElementById("arenaBuffs"),enemy=document.getElementById("arenaEnemyBuffs");
      const saved=localStorage.getItem(${JSON.stringify(managerKey)}),previous=row.cloneNode(true),other=enemy.innerHTML;
      const all={attack:42,ward:22,tempo:2,spellTempo:1,mending:25,drain:20,cut:40};
      const check=(ok,message)=>{if(!ok)throw Error(message)};
      try{
        renderBuffIcons(row,all);
        const icons=[...row.querySelectorAll('svg[role=img]')],box=button.getBoundingClientRect();
        check(icons.length===7&&icons.every(svg=>svg.getAttribute("aria-label")&&svg.getBoundingClientRect().width>=24),"buff images");
        check(enemy.innerHTML===other&&row.scrollWidth<=row.clientWidth+1&&box.height>=44&&box.width>=44,"buff layout");
        renderBuffIcons(row,{...all,attack:15});
        check(row.firstElementChild===icons[0],"unchanged buff set repainted");
        button.focus();button.click();
        const key=[...dialog.querySelectorAll("li")];
        check(dialog.open&&dialog.querySelector("button")===document.activeElement&&key.length===7,"buff legend");
        check(!/[0-9%×+]/.test(dialog.innerText)&&dialog.scrollWidth<=dialog.clientWidth+1,"buff legend text");
        for(const [i,item] of key.entries()){
          check(item.querySelector("strong").textContent===icons[i].getAttribute("aria-label")&&
            item.querySelector("path").getAttribute("d")===icons[i].querySelector("path").getAttribute("d"),"buff key mismatch");
        }
        dialog.querySelector("button").click();
        renderBuffIcons(row,null);
        check(!row.querySelector("svg")&&row.innerText==="No buffs"&&!dialog.open,"buff reset");
        return localStorage.getItem(${JSON.stringify(managerKey)})===saved;
      }finally{
        row.replaceChildren(...previous.childNodes);
        row.dataset.effects=previous.dataset.effects;
      }
    })()`);
    assert.equal(buffLegend,true,"the party buff key never edits the save");
    await shot("manager-"+width);
    await evaluate('document.getElementById("alphaTools").open=true;document.getElementById("alphaCoins").click()');
    await until(()=>evaluate('document.getElementById("alphaStatus").textContent==="Test credit added."'),"manager test coins");
    await until(()=>evaluate(`(()=>{const s=JSON.parse(localStorage.getItem(${JSON.stringify(managerKey)}));return Object.keys(s.battleGroup.member2.classes.ragebreaker.equipment).length===5;})()`),"manager automatic class armour acquisition");
    await evaluate('document.querySelectorAll("#arenaPlayers button")[1].click()');
    const retained=await evaluate('document.querySelector("#specialClassChoice [data-choice=ragebreaker]").getAttribute("aria-pressed")==="true" && document.querySelector("#raceChoice [data-choice=orc]").getAttribute("aria-pressed")==="true"');
    assert.equal(retained,true,"selected loadout survives collapse and automation");
    await evaluate('document.querySelector("#arenaFighterDialog form button").click()');
    assert.ok(await evaluate("document.documentElement.scrollWidth-innerWidth<=2"));
    // Follow an actual frozen bout from formation to the prize boundary.
    const resultUrl=origin+"/play/?arena-result="+width, resultStart=fixedNow+2*liveBoutMs;
    const setup=await evaluate(`(async()=>{const key=${JSON.stringify(managerKey)},s=JSON.parse(localStorage.getItem(key));
      const m=await import("/play/manager-lanes.mjs"),e=await import("/play/engine.mjs"),t=await import("/play/battle-group-timeline.mjs");
      s.groupAnalytics=(await import("/play/battle-group-analytics.mjs")).blankGroupAnalytics();s.skills.fighting.level=52;s.skills.fighting.xp=0;s.progressMs=0;s.settledAtMs=${resultStart};
      s.combatSession=t.startGroupSession(s.battleGroup,e.desiredArenaPlayer(s),s.teamwork.level,73,{rules:10,classInstincts:true,teamInstincts:1,teamFocus:1,arenaFavorites:[]});
      if(!m.readManagerGame(s))throw Error("Invalid fixture");
      const r=t.settleGroupSession(s.combatSession,${liveBoutMs}),outcome=r.victories?"victory":r.defeats?"defeat":"double_death";
      const {advanceGroupRank}=await import("/play/battle-group-rank.mjs");
      return {save:JSON.stringify(s),outcome,coins:r.coins,nextRank:advanceGroupRank(s.combatSession.rank,outcome)};})()`);
    const inject=await send("Page.addScriptToEvaluateOnNewDocument",{source:`if(location.href===${JSON.stringify(resultUrl)}){localStorage.setItem(${JSON.stringify(managerKey)},${JSON.stringify(setup.save)});Date.now=()=>${resultStart};}`});
    await send("Page.navigate",{url:resultUrl});
    await until(()=>evaluate('document.getElementById("saveStatus")?.getAttribute("data-game-ready")==="true" && document.getElementById("arenaLiveBoard").dataset.frame==="0"'),"live Arena starting formation");
    await send("Page.removeScriptToEvaluateOnNewDocument",{identifier:inject.identifier});
    assert.equal(await evaluate('document.querySelector("#fightPlanning")?.checkVisibility()??null'),planningDelay?true:null);
    const starting=await evaluate(`(()=>{const b=document.getElementById("arenaLiveBoard");return {
      frame:Number(b.dataset.frame),bout:b.dataset.bout,
      tokens:b.querySelectorAll("[data-role-glyph]").length,visible:b.checkVisibility(),
      positions:[...b.querySelectorAll("[data-fighter]")].map(f=>f.style.transform).join("|"),
      noDuplicate:!document.querySelector("#battleResult,#arenaFightLatest")
    };})()`);
    assert.equal(starting.frame,0);assert.equal(starting.tokens,14);assert.ok(starting.visible&&starting.noDuplicate);
    const fighterProgress=await evaluate(`(()=>{const $=id=>document.getElementById(id),
      cards=[...$("arenaPlayers").querySelectorAll('button[aria-controls="arenaFighterDialog"]')],
      dialog=$("arenaFighterDialog"),body=$("arenaFighterProgress"),close=dialog.querySelector("form button"),
      old=localStorage.getItem(${JSON.stringify(managerKey)});
      const read=(button)=>{button.focus();button.querySelector(".arena-fighter-icons").click();
       const data={open:dialog.open,back:close.textContent,dialogHeading:$("arenaFighterHeading").textContent,heading:body.querySelector(".vigil-class-identity strong")?.textContent,
        classXP:!!body.querySelector('progress[aria-label$=" class experience"]'),hasGear:!!body.querySelector("[data-gear-grade]"),
        single:body.querySelectorAll(".stat-section").length===1,overflow:dialog.scrollWidth-dialog.clientWidth};
       close.click();return {...data,closed:!dialog.open,returnsFocus:document.activeElement===button};};
      return {cards:cards.length,cardsFit:cards.every(c=>c.getBoundingClientRect().height>=44),first:read(cards[0]),second:read(cards[1]),
        opponentCards:$("arenaEnemies").querySelectorAll("button").length,unchanged:old===localStorage.getItem(${JSON.stringify(managerKey)})};})()`);
    assert.equal(fighterProgress.cards,7);assert.equal(fighterProgress.opponentCards,7);assert.ok(fighterProgress.cardsFit&&fighterProgress.unchanged);
    for(const [i,d] of [fighterProgress.first,fighterProgress.second].entries()){
      assert.match(d.heading,new RegExp(" "+(i+1)+" · "));assert.equal(d.back,"Back");assert.equal(d.dialogHeading,"Character progress");assert.ok(d.open&&d.closed&&d.returnsFocus&&d.single&&d.classXP&&d.hasGear&&d.overflow<=2);
    }
    const enemyProgress=await evaluate(`(()=>{const $=id=>document.getElementById(id),
      button=$("arenaEnemies").querySelector("button"),dialog=$("arenaFighterDialog"),body=$("arenaFighterProgress"),
      old=localStorage.getItem(${JSON.stringify(managerKey)});
      button.focus();button.querySelector(".arena-fighter-icons").click();
      const rank=button.querySelector(".group-class-label").textContent.split(" · ").at(-1);
      const data={open:dialog.open,enemy:body.querySelector("[data-arena-opponent]")?.dataset.arenaOpponent,
       level:body.textContent.includes("Class Lv "+rank),gear:!!body.querySelector("[data-gear-grade]"),
       noInventedXP:!body.querySelector("progress"),fit:dialog.scrollWidth<=dialog.clientWidth+2};
      dialog.querySelector("form button").click();
      return {...data,back:document.activeElement===button,unchanged:old===localStorage.getItem(${JSON.stringify(managerKey)})};})()`);
    assert.deepEqual(enemyProgress,{open:true,enemy:"1",level:true,gear:true,noInventedXP:true,fit:true,back:true,unchanged:true});
    await advanceLive(resultStart,resultStart+planningDelay+5000);
    await until(()=>evaluate('Number(document.getElementById("arenaLiveBoard").dataset.frame)>0'),"live Arena advances before settlement");
    const midway=await evaluate(`(()=>{const b=document.getElementById("arenaLiveBoard"),s=JSON.parse(localStorage.getItem(${JSON.stringify(managerKey)}));return {
      bout:b.dataset.bout,positions:[...b.querySelectorAll("[data-fighter]")].map(f=>f.style.transform).join("|"),
      cursor:s.combatSession.prizeCursor,outcome:document.getElementById("battleFighters").dataset.outcome
    };})()`);
    assert.equal(midway.bout,starting.bout);assert.notEqual(midway.positions,starting.positions);
    assert.equal(midway.cursor,0);assert.equal(midway.outcome,"");
    await shot("arena-live-"+width);
    await evaluate(`Date.now=()=>${resultStart+liveBoutMs-100}`);
    await until(()=>evaluate('document.getElementById("battleCalculation").value===99'),"arena 99% before the prize boundary");
    await evaluate('window.__arenaOpener=document.querySelector("#arenaPlayers [data-arena-character]");window.__arenaOpener.focus();window.__arenaOpener.click()');
    assert.equal(await evaluate('document.getElementById("arenaFighterDialog").open'),true);
    await evaluate(`Date.now=()=>${resultStart+liveBoutMs}`);
    if(planningDelay){
      await until(()=>evaluate(`JSON.parse(localStorage.getItem(${JSON.stringify(managerKey)})).combatSession.prizeCursor===1`),"arena prize committed once");
      const duringNextPlan=await evaluate(`(()=>{const s=JSON.parse(localStorage.getItem(${JSON.stringify(managerKey)}));return {rank:s.combatSession.rank,phase:document.getElementById("battleFighters").dataset.phase,outcome:document.getElementById("battleFighters").dataset.outcome};})()`);
      assert.deepEqual(duringNextPlan,{rank:setup.nextRank,phase:"planning",outcome:""},"next planning phase hides the previous overlay without suppressing its result");
    }else{
      await until(()=>evaluate('document.getElementById("battleFighters").dataset.phase==="resolved"'),"arena committed verdict");
      const verdict=await evaluate(`(()=>({outcome:document.getElementById("battleFighters").dataset.outcome,value:document.getElementById("battleCalculation").value,cursor:JSON.parse(localStorage.getItem(${JSON.stringify(managerKey)})).combatSession.prizeCursor,reward:document.getElementById("arenaReward").textContent}))()`);
      assert.deepEqual(await evaluate(`JSON.parse(localStorage.getItem(${JSON.stringify(managerKey)})).combatSession.rank`),setup.nextRank);
      assert.equal(verdict.outcome,setup.outcome);assert.equal(verdict.value,100);assert.equal(verdict.cursor,1);if(setup.coins)assert.match(verdict.reward,new RegExp("\\+"+setup.coins));
    }
    await shot("arena-result-"+width);
    const reportsOff=await evaluate(`(()=>({
      panel:!!document.querySelector("#progressPanel,#loginReport,#arenaFightDialog,#arenaFightList"),
      loaded:performance.getEntriesByType("resource").some(r=>/arena-(fight-history|replay)[.]mjs/.test(r.name)),
      liveBoard:!!document.querySelector("#arenaLiveBoard [data-role-glyph]")
    }))()`);
    assert.deepEqual(reportsOff,{panel:false,loaded:false,liveBoard:true});
    const analyticsOff=await evaluate(`(()=>{const s=JSON.parse(localStorage.getItem(${JSON.stringify(managerKey)}));return {
      panel:!!document.getElementById("battleAnalyticsPanel"),
      rendererLoaded:performance.getEntriesByType("resource").some(r=>/analytics-view[.]mjs/.test(r.name)),
      total:s.groupAnalytics.all.outcomes.reduce((a,b)=>a+b,0),coins:s.groupAnalytics.all.coins
    };})()`);
    assert.deepEqual(analyticsOff,{panel:false,rendererLoaded:false,total:0,coins:0});
    await until(()=>evaluate('document.getElementById("battleFighters").dataset.phase==='+JSON.stringify(planningDelay?"planning":"calculating")),"arena next bout");
    assert.equal(await evaluate('document.getElementById("battleCalculation").value'),0);
    assert.equal(await evaluate('document.getElementById("arenaLiveBoard").dataset.frame'),"0");
    assert.equal(await evaluate('!window.__arenaOpener.isConnected'),true,"the next bout replaced the original card");
    await evaluate('document.querySelector("#arenaFighterDialog form button").click()');
    await until(()=>evaluate('!document.getElementById("arenaFighterDialog").open && document.activeElement===document.querySelector("#arenaPlayers [data-arena-character]")'),"Back restores focus to the current card");

    assert.equal(await evaluate(`JSON.parse(localStorage.getItem(${JSON.stringify(managerKey)})).combatSession.prizeCursor`),1);
    await evaluate('document.querySelector("#raidPanel > summary").click()');
    assert.equal(await evaluate('document.querySelectorAll("#raidChoices button[data-raid-level]").length'),5);
    assert.equal(await evaluate('Array.from(document.querySelectorAll("#raidChoices button")).every(b=>b.disabled)'),true);
    await evaluate('document.getElementById("endlessTowerPanel").open=true;document.getElementById("towerAttempt").click()');
    await until(()=>evaluate('!document.getElementById("towerFight").hidden && document.getElementById("towerAttempt").disabled'),"tower attempt rendered");
    assert.ok(await evaluate('document.getElementById("arenaLiveBoard").checkVisibility() && document.getElementById("arenaLiveGrid").dataset.mode==="tower" && document.getElementById("arenaRosters").hidden && document.querySelectorAll("#arenaLiveBoard [data-role-glyph]").length===14 && document.getElementById("arenaLiveBoard").dataset.floor==="1"'));
    assert.ok(await evaluate(`(()=>{
      const tower=document.querySelector("#arenaLiveBoard"),room=tower.closest('[data-mode="tower"]'),
        arena=document.getElementById("arenaLiveBoard");
      if(!room || !room.checkVisibility() || arena!==tower || document.querySelectorAll(".arena-card svg.arena-board").length!==1) return false;
      const style=getComputedStyle(room);
      const towerTile=tower.querySelector(".arena-replay-tile:not([style]),.arena-replay-tile[style='']");
      return style.backgroundImage!=="none" && Number.parseFloat(style.paddingLeft)>0
        && room.getBoundingClientRect().right<=innerWidth+1
        && (!towerTile || getComputedStyle(towerTile).fill==="rgb(67, 63, 54)" ||
            getComputedStyle(towerTile).fill==="rgb(52, 48, 41)");
    })()`),"Tower has a visible masonry room frame on desktop and phone; Arena is unchanged");
    const expectedTower=await evaluate(`(async()=>{const {resolveTower}=await import("/play/endless-tower.mjs");return resolveTower(JSON.parse(localStorage.getItem(${JSON.stringify(managerKey)})).tower.run).outcome;})()`);
    await advanceLive(resultStart+liveBoutMs,resultStart+liveBoutMs+planningDelay+5000);
    await until(()=>evaluate('Number(document.getElementById("arenaLiveBoard").dataset.frame)>0'),"Tower board advances on the saved floor clock");
    await shot("tower-"+width);
    await evaluate(`Date.now=()=>${resultStart+2*liveBoutMs}`);
    await until(()=>evaluate(`(()=>{const s=JSON.parse(localStorage.getItem(${JSON.stringify(managerKey)}));return s.tower?.last?.floor===1&&s.tower.last.outcome===${JSON.stringify(expectedTower)};})()`),"tower floor settles exactly once");
    if(expectedTower==="victory"){
      await until(()=>evaluate('document.getElementById("arenaLiveBoard").dataset.floor==="2"'),"a win opens floor two automatically");
      await evaluate('document.getElementById("towerStop").click()');
      await until(()=>evaluate('document.getElementById("towerStop").disabled'),"stop after floor recorded");
      await advanceLive(resultStart+2*liveBoutMs,resultStart+3*liveBoutMs);
      await until(()=>evaluate('document.getElementById("towerFight").hidden'),"Tower returns to the Arena after the requested stop");
    }else{
      assert.ok(await evaluate('document.getElementById("towerFight").hidden'),"a loss or draw ends the climb");
    }
    await evaluate(`(()=>{const key=${JSON.stringify(managerKey)},s=JSON.parse(localStorage.getItem(key));s.tower={version:1,highest:10,legacyAccess:0,run:null,last:null};const value=JSON.stringify(s);localStorage.setItem(key,value);dispatchEvent(new StorageEvent("storage",{key,newValue:value}));})()`);
    await until(()=>evaluate('!document.querySelector("#raidChoices button").disabled'),"floor 10 raid unlock");
    assert.equal(await evaluate('Array.from(document.querySelectorAll("#raidChoices button")).filter(b=>!b.disabled).length'),1);
    await evaluate('document.getElementById("raidChoices").querySelector("button").click()');
    await until(()=>evaluate(`document.getElementById("arenaLiveBoard").checkVisibility() && document.querySelectorAll("#arenaLiveBoard [data-team=enemy][data-size='1']").length===6`),"live raid board rendered");
    assert.ok(await evaluate(`(()=>{
      const board=document.getElementById("arenaLiveBoard"),room=board.closest('[data-mode="raid"]');
      const boss=board.querySelector("[data-boss=raid][data-size='3']");
      const size=boss?.querySelector(".raid-board-boss").getBBox();
      const tile=board.querySelector(".arena-replay-tile");
      return board.querySelectorAll("[data-team=player][data-size='1']").length===7
        && boss.querySelector("title").textContent.includes("Ironjaw")
        && size.width===118 && size.height===118 && tile.getBBox().width===80 && tile.getBBox().height===80
        && getComputedStyle(room).backgroundImage!=="none"
        && getComputedStyle(tile).fill==="rgb(74, 49, 56)"
        && getComputedStyle(tile.nextElementSibling).fill==="rgb(55, 40, 49)"
        && tile.nextElementSibling.getBBox().x-tile.getBBox().x===80
        && document.getElementById("raidBossHealth").textContent.includes("boss HP")
        && document.getElementById("battleFighters").hidden && document.getElementById("arenaRosters").hidden && !document.querySelector(".raid-match")
        && room.getBoundingClientRect().right<=innerWidth+1 && document.documentElement.scrollWidth-innerWidth<=2;
    })()`),"raid room, original boss footprint and logical grid replace old cards without overflow");
    const raidSave=await evaluate(`JSON.parse(localStorage.getItem(${JSON.stringify(managerKey)}))`);
    const raid=raidSave.raidRun;
    const raidRules=await evaluate('(async()=>Boolean((await import("/play/arena-tactics.mjs")).NEW_TEAM_INSTINCTS))()');
    assert.equal(raid.frozen.teamInstincts,raidRules?1:undefined);
    assert.equal(raid.version,3);
    const legacyRaidDuration=await evaluate(`(async()=>{const {raidResult}=await import("/play/raid-session.mjs");
      const run=JSON.parse(localStorage.getItem(${JSON.stringify(managerKey)})).raidRun;
      return raidResult(run).rounds*5000;})()`);
    assert.ok(raid.durationMs<legacyRaidDuration,"new personal raid uses a shorter authoritative clock");
    assert.ok(await evaluate('document.getElementById("raidTimer").textContent.includes("remaining") && !document.getElementById("raidTimer").textContent.includes("until limit")'));
    assert.equal(raid.frozen.teamFocus,1);
    assert.equal(raid.frozen.fightTiming,planningDelay?undefined:1);
    assert.equal(raid.frozen.arenaTactics,planningDelay?3:4);
    await evaluate(`Date.now=()=>${raid.startedAtMs+planningDelay+Math.min(2600,Math.floor(raid.durationMs/2))}`);
    await until(()=>evaluate('Number(document.getElementById("arenaLiveBoard").dataset.frame)>0'),"raid board advances on recorded combat clock");
    assert.ok(await evaluate(`Array.from(document.querySelectorAll("#arenaLiveBoard [data-action]")).every(el=>["damage","heal"].includes(el.dataset.action))`),"raid effects never show movement arrows");
    await shot("raid-"+width);
    await evaluate(`Date.now=()=>${raid.startedAtMs+planningDelay+raid.durationMs+500}`);
    await until(()=>evaluate('document.getElementById("raidBattle").hidden && !document.getElementById("battleFighters").hidden && document.getElementById("arenaLiveGrid").dataset.mode==="arena" && !document.querySelector("#arenaLiveBoard [data-boss=raid]")'),"raid settles and releases the board");
    // Reload with the same shape as the production report: an otherwise
    // valid raid save whose duration no longer matches deterministic replay.
    const broken=structuredClone(raidSave);
    broken.raidRun.durationMs+=500;
    const recoveryUrl=origin+"/play/?raid-resume="+width;
    const recovery=await send("Page.addScriptToEvaluateOnNewDocument",{source:`if(location.href===${JSON.stringify(recoveryUrl)}){localStorage.setItem(${JSON.stringify(managerKey)},${JSON.stringify(JSON.stringify(broken))});Date.now=()=>${raid.startedAtMs};}`});
    await send("Page.navigate",{url:recoveryUrl});
    await until(()=>evaluate(`(()=>{
      const s=JSON.parse(localStorage.getItem(${JSON.stringify(managerKey)}));
      const note=document.getElementById("raidResumeNotice");
      return document.getElementById("saveStatus")?.dataset.gameReady==="true"&&s.raidRun===null
       && !note.hidden && note.textContent.includes("You can try the raid again")
       && document.getElementById("migrationNotice").hidden && !document.getElementById("battleFighters").hidden
       && s.skills.fighting.level===${broken.skills.fighting.level};
    })()`),"reload recovers a mismatched raid without blocking the Arena");
    await send("Page.removeScriptToEvaluateOnNewDocument",{identifier:recovery.identifier});
    console.log("Manager public route, arena and raid screen passed "+width+"px");
    // Exercise the real account shell in disposable frames, without touching any account.
    const clientSource=await readFile("account_lab/vigil_lab/client.mjs","utf8");
    const shellStyle=await readFile("site/play/account-shell.css","utf8");
    const fixtureSource=clientSource.replace(/^import .*manager-save-key\.mjs";/m,
      'const GUEST_SAVE_KEY="fixture-guest", MANAGER_SAVE_KEY="fixture-manager";');
    for(const code of [401,403,409,500]){
      const html=`<style>${shellStyle}</style>
        <form id="logout"><input name="csrfmiddlewaretoken"></form>
        <span id="accountStatus"></span><button id="saveAccount"></button>
        <iframe id="game" hidden></iframe><div class="vigil-save-alert" id="accountAlert" role="alert" hidden></div>
        <script type="module">
          const fetch=async (url,options)=>{
            if(url!=="/api/save/"||options.method!=="GET") throw Error("Unexpected request");
            return {status:${code},ok:false};
          };
          ${fixtureSource}
        </script>`;
      const state=await evaluate(`(async()=>{
        const frame=document.createElement("iframe");
        frame.style.width="100%";
        const ready=new Promise(resolve=>frame.onload=resolve);
        frame.srcdoc=${JSON.stringify(html)};
        document.body.append(frame);
        await ready;
        const doc=frame.contentDocument, notice=doc.querySelector("#accountAlert");
        const values=[notice.hidden,notice.getAttribute("role"),doc.querySelector("#saveAccount").disabled,
          doc.querySelector("#game").inert,frame.contentWindow.getComputedStyle(notice).backgroundColor,notice.textContent];
        frame.remove();
        return values;
      })()`);
      const freeze=code!==500;
      assert.deepEqual(state.slice(0,5),[false,freeze?"status":"alert",freeze,freeze,
        freeze?"rgb(34, 51, 73)":"rgb(85, 45, 51)"]);
      assert.match(state[5],code===409?/hasn’t synced/:freeze?/Session ended/:/unavailable/);
    }


  }
  assert.deepEqual(runtimeErrors,[],"browser runtime errors");
  assert.deepEqual(failures,[],"missing local resources");
  console.log("Real Chromium smoke passed at mobile and desktop widths.");
}finally{
  socket?.close();chrome.kill();
  await new Promise(r=>server.close(r));
  await rm(profile,{recursive:true,force:true,maxRetries:5,retryDelay:100});
}
