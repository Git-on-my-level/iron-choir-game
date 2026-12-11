"""Optional visual/runtime smoke suite. Requires Playwright + Chromium.
Uses set_content so it also works in test environments whose managed browser
policy blocks URL navigation. This is not a cross-browser certification.
"""
from pathlib import Path
import json, os, time
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'test-results'
OUT.mkdir(exist_ok=True)
results = []

def check(name, fn):
    try:
        fn()
        results.append({'name': name, 'passed': True})
        print('PASS', name)
    except Exception as exc:
        results.append({'name': name, 'passed': False, 'error': str(exc)})
        print('FAIL', name, exc)

def require(value, message='Assertion failed'):
    if not value:
        raise AssertionError(message)

with sync_playwright() as p:
    executable = os.environ.get('CHROMIUM', '/usr/bin/chromium')
    browser = p.chromium.launch(executable_path=executable, headless=True,
                              args=['--no-sandbox', '--disable-dev-shm-usage'])
    page = browser.new_page(viewport={'width': 1500, 'height': 1000})
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.set_content((ROOT / 'PLAY.html').read_text(), wait_until='load')
    check('Standalone HTML boots without network dependencies', lambda: require(page.locator('[data-scenario]').count() == 7))
    page.screenshot(path=str(OUT / 'menu.png'))
    page.locator('[data-scenario="skirmish"]').click()
    page.wait_for_timeout(2500)
    page.evaluate('ironChoir.world.paused = true')
    check('36-ship battle advances and automatic weapons fire', lambda: require(page.evaluate('ironChoir.world.time > 1 && ironChoir.world.metrics.shots > 0')))
    page.screenshot(path=str(OUT / 'battle.png'))
    check('Canvas and HUD fill viewport without horizontal overflow', lambda: require(page.evaluate('document.documentElement.scrollWidth === innerWidth && document.querySelector("#space").getBoundingClientRect().bottom >= innerHeight - 2')))
    page.evaluate("ironChoir.scenario('duel');ironChoir.select(['b1'])")
    page.locator('[data-posture="engines"]').click()
    page.evaluate('ironChoir.step(1)')
    check('Power UI issues validated power intents', lambda: require(page.evaluate('ironChoir.world.ships[0].power.engines > .7')))
    page.locator('#inspect-damage').click()
    page.locator('#damage-engines').click()
    check('Damage lab severs drives while mounted weapons survive', lambda: require(page.evaluate('ironChoir.world.ships[0].cap.thrust === 0 && ironChoir.world.ships[0].cap.armed > 0')))
    page.locator('#damage-cut').click()
    check('Structural cut creates separately simulated bodies', lambda: require(page.evaluate('ironChoir.world.ships.filter(s=>s.team===0).length > 1')))
    page.screenshot(path=str(OUT / 'damage.png'))
    page.locator('#modal-close').click()
    page.locator('#btn-foundry').click()
    page.locator('#design-hull').select_option('needle')
    page.locator('#design-weapon').select_option('beam')
    page.locator('#design-name').fill('Browser-test interceptor')
    page.screenshot(path=str(OUT / 'foundry.png'))
    page.locator('#test-design').click()
    page.evaluate('ironChoir.world.paused = true')
    check('Foundry generates a new fitting and launches a test duel', lambda: require(page.evaluate('ironChoir.world.ships[0].hull === "needle" && ironChoir.world.ships[0].initial.weapon === "beam"')))
    page.evaluate("ironChoir.scenario('duel');ironChoir.select(['b1'])")
    page.locator('#btn-agents').click()
    page.locator('#agent-name').fill('Helm-only specialist')
    page.locator('#create-agent').click()
    check('UI creates an independent movement-only actor', lambda: require(page.evaluate('ironChoir.world.actors.some(a=>a.name==="Helm-only specialist" && a.channels.length===1 && a.channels[0]==="movement")')))
    page.screenshot(path=str(OUT / 'agents.png'))
    page.locator('[data-agent-tab="captain"]').click()
    page.locator('#trust-captain').check()
    page.locator('#captain-file').set_input_files(str(ROOT / 'captains/kite.captain.json'))
    page.wait_for_timeout(400)
    page.locator('#modal-close').click()
    page.evaluate('ironChoir.world.paused=false')
    page.wait_for_timeout(1500)
    page.evaluate('ironChoir.world.paused=true')
    check('Imported TypeScript package executes in isolated worker and updates memory', lambda: require(page.evaluate('ironChoir.world.ships[0].captainMemory?.decisions > 0')))
    page.evaluate("ironChoir.scenario('duel');ironChoir.select(['b1']);ironChoir.app.installCaptain('player',['b1'],'exports.decide=()=>{while(true){}}','timeout test');ironChoir.world.paused=false")
    page.wait_for_timeout(1200)
    page.evaluate('ironChoir.world.paused=true')
    check('Non-terminating captain times out without freezing the game', lambda: require(page.evaluate('ironChoir.world.time > .2 && ironChoir.world.events.some(e=>e.text.includes("fallback after policy failure"))')))
    page.evaluate("ironChoir.scenario('duel');ironChoir.select(['b1']);ironChoir.issue('player',{type:'mission',ships:['b1'],mission:{kind:'hold'}})")
    page.locator('#hero-button').click()
    page.evaluate('ironChoir.world.paused=false')
    page.keyboard.down('w')
    page.wait_for_timeout(450)
    page.keyboard.up('w')
    page.locator('#hero-button').click()
    page.wait_for_timeout(350)
    page.evaluate('ironChoir.world.paused=true')
    check('Hero possession returns to preserved hold mission', lambda: require(page.evaluate('!ironChoir.app.view.hero && ironChoir.world.ships[0].currentMission.kind === "hold"')))
    page.evaluate("ironChoir.scenario('grand')")
    page.evaluate('ironChoir.step(60)')
    check('Grand scenario creates 120 ships and more than 20,000 sections', lambda: require(page.evaluate('ironChoir.world.ships.length >= 120 && ironChoir.world.ships.reduce((n,s)=>n+s.parts.length,0)>20000')))
    page.screenshot(path=str(OUT / 'grand.png'))
    check('All tested desktop interactions had no unhandled page exceptions', lambda: require(not errors, str(errors)))
    mobile = browser.new_page(viewport={'width':390,'height':844},is_mobile=True,has_touch=True)
    mobile.set_content((ROOT / 'PLAY.html').read_text(), wait_until='load')
    mobile.evaluate("ironChoir.scenario('duel')")
    mobile.screenshot(path=str(OUT / 'mobile.png'))
    check('390px touch viewport has no horizontal document overflow', lambda: require(mobile.evaluate('document.documentElement.scrollWidth === innerWidth')))
    browser.close()
report={'passed':sum(t['passed'] for t in results),'total':len(results),'tests':results,'pageErrors':errors,
        'method':'Chromium headless, HTML injected with Playwright set_content. Desktop 1500x1000 and mobile-emulated 390x844. Not tested on physical mobile devices, Safari, Firefox, or a real Claude Code session.'}
(OUT/'browser.json').write_text(json.dumps(report,indent=2))
if report['passed'] != report['total']:
    raise SystemExit(1)
