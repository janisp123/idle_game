"""Focused localhost check of the actual generated farming entry; synthetic saves only."""
import functools, http.server, json, os, pathlib, subprocess, threading
from playwright.sync_api import sync_playwright
root = pathlib.Path(__file__).resolve().parents[1]
out = pathlib.Path(os.environ.get('FARM_CHECK_OUTPUT', root / 'browser-smoke-results/farm-slots'))
out.mkdir(parents=True, exist_ok=True)
class Handler(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *_): pass
server = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Handler, directory=str(root / 'site')))
threading.Thread(target=server.serve_forever, daemon=True).start()
origin = f'http://127.0.0.1:{server.server_port}'
fixed = 1800000000000
results = []
try:
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=os.environ.get('CHROME_BIN', '/usr/bin/chromium'), headless=True)
        for n, width in [(1, 390), (7, 1440)]:
            source = '''import {newArenaManager,enableMonsterFarming} from './site/play/manager-lanes.mjs';
import {syncRecruitment} from './site/play/battle-group.mjs';
let s=newArenaManager(%d,true);if(%d===7){s.skills.fighting.level=30;s.battleGroup=syncRecruitment(s.battleGroup,30);}
s=enableMonsterFarming(s);s.managerClock=null;for(const a of s.farmSession.actors)a.recovery=100;
console.log(JSON.stringify(s));''' % (fixed, n)
            fixture = json.loads(subprocess.check_output(['node', '--input-type=module', '-e', source], cwd=root, text=True))
            context = browser.new_context(viewport={'width': width, 'height': 900})
            context.route('**/*', lambda route: route.continue_() if route.request.url.startswith(origin + '/') else route.abort())
            context.add_init_script('window.farmTestNow=%d;Date.now=()=>window.farmTestNow;localStorage.setItem("idle-game-manager-v2",%s);' % (fixed, json.dumps(json.dumps(fixture))))
            page = context.new_page(); errors = []
            page.on('pageerror', lambda e: errors.append(str(e)))
            page.goto(origin + '/play/', wait_until='networkidle')
            page.wait_for_function('document.querySelector("#saveStatus")?.dataset.gameReady === "true"')
            page.evaluate('if(document.querySelector("#loginReport")?.open)document.querySelector("#loginReportDismiss").click();document.querySelector("#farmZonePanel").open=true;')
            assert page.locator('#arenaEnemies .battle-fighter').count() == 2*n
            assert page.locator('#farmDifficultyChoices button').count() == 3
            assert page.evaluate('document.documentElement.scrollWidth <= innerWidth+1')
            page.locator('[data-farm-difficulty="hard"]').click()
            page.wait_for_function('JSON.parse(localStorage.getItem("idle-game-manager-v2")).farmSession.difficulty === "hard"')
            page.locator('[data-farm-zone="dense_forest"]').click()
            page.wait_for_function('JSON.parse(localStorage.getItem("idle-game-manager-v2")).farmSession.zoneId === "dense_forest"')
            saved = page.evaluate('localStorage.getItem("idle-game-manager-v2")')
            state = json.loads(saved)
            assert state['farmSession']['difficulty'] == 'hard'
            assert len([a for a in state['farmSession']['actors'] if a['side']=='enemy']) == 2*n
            # Reopen using the actual saved state, not the original seed script.
            second = browser.new_context(viewport={'width': width, 'height':900})
            second.route('**/*', lambda route: route.continue_() if route.request.url.startswith(origin + '/') else route.abort())
            second.add_init_script('Date.now=()=>%d;localStorage.setItem("idle-game-manager-v2",%s);' % (fixed, json.dumps(saved)))
            reopened = second.new_page(); reopened.on('pageerror', lambda e: errors.append(str(e)))
            reopened.goto(origin + '/play/', wait_until='networkidle')
            reopened.wait_for_function('document.querySelector("#saveStatus")?.dataset.gameReady === "true"')
            assert 'Hard' in reopened.locator('#farmZoneName').inner_text()
            assert reopened.locator('#arenaEnemies .battle-fighter').count() == 2*n
            reopened.screenshot(path=str(out / ('farm-%d.png'%n)), full_page=True)
            assert not errors, errors
            results.append({'party':n, 'monsters':2*n, 'viewport':width, 'difficulty':'hard', 'zone':'dense_forest', 'save_reopen':True, 'runtime_errors':len(errors)})
            second.close(); context.close()
        browser.close()
finally:
    server.shutdown(); server.server_close()
(out / 'results.json').write_text(json.dumps(results, indent=2)+'\n')
print(json.dumps(results))
