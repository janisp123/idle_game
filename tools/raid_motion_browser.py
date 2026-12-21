"""Foreground Chromium test. Only disposable saves and the real bundled game."""
import json
import os
import subprocess
from django.conf import settings
from django.test import LiveServerTestCase, override_settings
from playwright.sync_api import sync_playwright, expect
from vigil_lab.models import PlayerSave, WorldBossSpawn
from vigil_lab.tests import account

# Observe the requested transforms themselves. Do not fake requestAnimationFrame,
# performance.now(), the 500 ms manager interval, CSS or the combat resolver.
OBSERVE = """() => {
  const board = document.querySelector('#arenaLiveBoard');
  const prev = new Map();
  window.trace = {moves:[], cues:[], cleared:[]};
  const scan = () => {
    const now = performance.now();
    for(const el of board.querySelectorAll('[data-fighter]')){
      const id = el.dataset.fighter, to = el.style.transform;
      if(prev.has(id) && prev.get(id)!==to)
        trace.moves.push([id,now,prev.get(id),to,getComputedStyle(el).transitionDuration]);
      prev.set(id,to);
    }
  };
  scan();
  new MutationObserver(records=>{
    scan(); const paint = performance.now();
    for(const record of records)for(const el of record.removedNodes){
      if(el.dataset?.action)trace.cleared.push([+el.dataset.event,paint]);
    }
    for(const record of records)for(const el of record.addedNodes){
      const d = el.dataset;
      if(!d?.action)continue;
      trace.cues.push([+d.event,d.action,d.source,d.target,el.textContent,paint,
                       el.querySelector('path,circle,line')?.getAttribute('stroke')]);
    }
  }).observe(board,{attributes:true,attributeFilter:['style'],childList:true,subtree:true});
}"""


@override_settings(VIGIL_WORLD_BOSS=True)
class RaidMotionCheck(LiveServerTestCase):
    def test_bundled_dash_and_queen(self):
        snapshot, v1, v2 = json.loads(subprocess.check_output(
            ["node", "--input-type=module", "-e", """
              import {newArenaManager,enterArena} from "./site/play/arena-manager.mjs";
              import {beginRaid} from "./site/play/raid-session.mjs";
              import {resolveRaid} from "./site/play/raid-encounters.mjs";
              import {GROUP_IDS} from "./site/play/battle-group.mjs";
              const t=1800000000000;
              const s={...enterArena(newArenaManager(t),t,()=>.5,t).state,managerClock:null};
              // Put the healer next to the tank for a real Queen Ant heal.
              const ids=Object.keys(s.battleGroup), party=[1,0,4,3,2,5,6];
              const battleGroup=Object.fromEntries(ids.map((id,i)=>[id,s.battleGroup[ids[party[i]]]]));
              const v1=beginRaid(s,50,42,undefined,1),v2=structuredClone(v1);
              const run=v2.raidRun,f=run.frozen;
              run.version=2;
              run.durationMs=resolveRaid(GROUP_IDS.map(id=>f.players[id]),run.level,f.seed,f.teamworkLevel,
                run.buff,t,f.groupCombatRules,run.clanBonus??null,f.staffEquipment===true,
                f.classInstincts===true,f.teamInstincts,f.teamFocus,run.version).durationMs;
              console.log(JSON.stringify([{...s,battleGroup},v1,v2]));
            """], text=True))
        user = account("raid-motion@example.test")
        PlayerSave.objects.create(owner=user, revision=1, snapshot=snapshot)
        WorldBossSpawn.objects.create(slug="queen-ant-alpha-1", max_hp=800, remaining_hp=800)
        self.client.force_login(user)
        session = self.client.cookies[settings.SESSION_COOKIE_NAME]
        cookie = {"name": session.key, "value": session.value, "url": self.live_server_url}
        with sync_playwright() as runtime:
            browser = runtime.chromium.launch(executable_path=os.environ.get("CHROMIUM_PATH"))
            for width, reduced, raid in [(1280, "no-preference", v1), (390, "reduce", v2)]:
                with browser.new_context(viewport={"width": width, "height": 844}, reduced_motion=reduced) as ctx:
                    page = ctx.new_page()
                    # Resume just before the recorded two-square dash at 10 s.
                    page.add_init_script("""
                        localStorage.setItem("idle-game-manager-v2",%s);
                        const origin=performance.now();
                        Date.now=()=>1800000009500+Math.floor(performance.now()-origin);
                    """ % json.dumps(json.dumps(raid)))
                    page.goto(self.live_server_url + "/lab-game/index.html?mode=guest")
                    expect(page.locator("#arenaLiveGrid")).to_have_attribute("data-mode", "raid")
                    page.evaluate(OBSERVE)
                    page.wait_for_function("trace.moves.filter(m=>m[0]==='enemy:6').length>=2", timeout=4500)
                    trace = page.evaluate("trace")
                    a, b = [m for m in trace["moves"] if m[0] == "enemy:6"][:2]
                    self.assertEqual(a[2:4], ["translate(540px, 140px)", "translate(540px, 220px)"])
                    self.assertEqual(b[2:4], [a[3], "translate(540px, 300px)"])
                    self.assertEqual(a[4], "0s" if reduced == "reduce" else "0.18s")
                    gap = b[1] - a[1]
                    self.assertTrue(750 <= gap < 950, trace)
                    self.assertGreater(sum(m[1] == a[1] for m in trace["moves"]), 1)
                    effects = [cue[:5] + [cue[6]] for cue in trace["cues"] if cue[0] >= 40]
                    self.assertEqual(effects, [[49, "damage", "enemy:4", "player:1", "−65", "#ff7777"]])
                    self.assertTrue(page.evaluate("document.documentElement.scrollWidth <= innerWidth"))
                    print("Dash", width, reduced, a[4], round(gap, 1), "ms", flush=True)

            with browser.new_context(**runtime.devices["Pixel 7"]) as ctx:
                ctx.add_cookies([cookie])
                page = ctx.new_page()
                posts = []
                page.on("request", lambda r: posts.append(r) if r.method == "POST"
                        and r.url.endswith("/api/world-boss/") else None)
                page.goto(self.live_server_url + "/account-lab/")
                page.get_by_role("button", name="Close", exact=True).click()
                expect(page.locator("#accountStatus")).to_contain_text("Saved to account")
                page.get_by_role("button", name="Updates", exact=True).click()
                dialog = page.get_by_role("dialog", name="What’s new")
                entries = dialog.locator("li")
                expect(entries.first).to_contain_text("Arena zones now favor different teams")
                expect(entries.nth(1)).to_contain_text("New personal raids play actions at Arena pace")
                expect(entries.filter(has_text="Flameweaver can burn groups with Fire Ring")).to_have_count(1)
                expect(entries.filter(has_text="stay on the board for about five seconds")).to_have_count(1)
                expect(entries.filter(has_text="shared Queen Ant fight can now continue past round 24")).to_have_count(1)
                expect(entries.first.locator("time")).to_have_attribute("datetime", "2026-12-21")
                expect(entries.filter(has_text="0.75 seconds")).to_have_count(1)
                self.assertTrue(entries.count() == 10)
                page.keyboard.press("Escape")
                game = page.locator("#game").element_handle().content_frame()
                game.get_by_text("World Bosses", exact=True).click()
                with page.expect_response(lambda r: r.request.method == "POST" and
                                          r.url.endswith("/api/world-boss/")) as receipt:
                    game.locator("#worldBossAttack").click()
                board = receipt.value.json()["board"]
                self.assertEqual(board.get("encoding"), "vitals-delta-1")
                events = board["events"]
                wanted = [[i, kind, e["actor"], e["target"], sign + str(e[field])]
                          for i, e in enumerate(events)
                          for field, kind, sign in [("damage", "damage", "−"), ("healing", "heal", "+")]
                          if e.get(field, 0) > 0]
                self.assertEqual({a[1] for a in wanted}, {"damage", "heal"})
                game.locator("#worldBossBack").click()
                game.evaluate(OBSERVE)
                game.locator("#worldBossReplay").click()
                # Stall a real foreground frame across several recorded impacts.
                game.evaluate("setTimeout(()=>{const end=performance.now()+625;while(performance.now()<end){}},1250)")
                expect(game.locator("#worldBossFightStatus")).to_contain_text("Replay complete", timeout=30000)
                game.wait_for_function("trace.cues.length && !document.querySelector('#arenaLiveBoard [data-action]')", timeout=2500)
                trace = game.evaluate("trace")
                self.assertEqual([a[:5] for a in trace["cues"]], wanted)
                for cue in trace["cues"]:
                    self.assertEqual(cue[6], "#ff7777" if cue[1] == "damage" else "#78e6a3")
                final_index = trace["cues"][-1][0]
                cleared = [stamp for i, stamp in trace["cleared"] if i == final_index]
                self.assertEqual(len(cleared), 1)
                dwell = cleared[0] - trace["cues"][-1][5]
                self.assertTrue(490 <= dwell < 750, dwell)
                last = {}
                for actor, stamp, *_ in trace["moves"]:
                    if actor in last:
                        self.assertGreaterEqual(stamp - last[actor], 750)
                    last[actor] = stamp
                times = [a[5] for a in trace["cues"]]
                self.assertTrue(any(0 < b-a < 750 for a,b in zip(times,times[1:])))
                self.assertLess(len(set(times)), len(times))
                first, second = [m for m in trace["moves"] if m[0] == "player:0"]
                gap = second[1] - first[1]
                self.assertTrue(750 <= gap < 950, trace["moves"])
                self.assertEqual(first[4], "0.18s")
                self.assertTrue(any(m[0] == "player:1" and m[1] == first[1] for m in trace["moves"]))
                self.assertEqual(len(posts), 1)
                self.assertTrue(game.evaluate("document.documentElement.scrollWidth <= innerWidth"))
                print("Last World cue dwell", round(dwell, 1), "ms", flush=True)
                print("Queen Ant", round(gap, 1), "ms", len(wanted), "cues, one POST, replay gaps", [
                      round(b-a,1) for a,b in zip(times,times[1:])][:12], flush=True)
            browser.close()

    def test_action_pace_and_shared_board_reopen(self):
        from pathlib import Path
        script = Path(__file__).with_name("raid_pace_browser.mjs").read_text()
        with sync_playwright() as runtime:
            browser = runtime.chromium.launch(executable_path=os.environ.get("CHROMIUM_PATH"))
            for width in (390, 1280):
                page = browser.new_page(viewport={"width": width, "height": 844})
                page.goto(self.live_server_url + "/lab-game/index.html?mode=guest")
                expect(page.locator("#arenaLiveGrid")).to_have_attribute("data-mode", "arena")
                data = page.evaluate(script)
                for mode, batches in data["times"].items():
                    onsets = [round(entry[0], 1) for entry in batches]
                    gaps = [b-a for a, b in zip(onsets, onsets[1:])]
                    print("Pace", width, mode, onsets, flush=True)
                    self.assertEqual(len(onsets), 19)
                    self.assertTrue(0 <= onsets[0] < 650)
                    self.assertTrue(all(350 < g < 650 for g in gaps), gaps)
                    if mode != "arena":
                        self.assertEqual([i for _, ids in batches for i in ids], list(range(1, 77)))
                self.assertTrue(data["inactive"])
                self.assertEqual(data["restored"], [["4", 0, True]] * 2)
                self.assertTrue(data["survived"] and data["expired"] and data["closed"])
                page.close()
            browser.close()
