"""Fast shipping-artifact invariants. Requires pinned Playwright + one installed browser.
Default: actual file:// and localhost HTTP navigation. No silent skip/fallback.
IC_BROWSER_MODE=managed is an explicit exception for a managed browser blocking ALL
navigation: identical HTML is injected into new blank pages; transport checks are NOT certified.
All timing is virtual. Screenshots are evidence, not brittle full-image golden assertions.
"""
from pathlib import Path
from datetime import datetime, timezone, timedelta
import hashlib, json, os, sys, time, threading, tempfile, subprocess
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from playwright.sync_api import sync_playwright
ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'test-results'; OUT.mkdir(exist_ok=True)
ARTIFACT = Path(os.environ.get('IC_TEST_HTML', str(ROOT / 'PLAY.html'))).resolve()
HTML = ARTIFACT.read_text()
CATALOG = json.loads(subprocess.check_output(['node','-e',"const c=require('./dist/modules/core/content');console.log(JSON.stringify({scenarios:Object.keys(require('./dist/modules/core/scenarios').SCENARIOS).filter(k=>k!=='custom'),hulls:Object.keys(c.HULLS).length,weapons:Object.keys(c.WEAPONS).length,utilities:Object.keys(c.UTILITIES).length,fittings:c.FITTINGS.length}))"],cwd=ROOT))
SCENARIO_IDS=CATALOG['scenarios']
MODE = os.environ.get('IC_BROWSER_MODE', 'navigation')
if MODE not in ('navigation', 'managed'): raise SystemExit('IC_BROWSER_MODE must be navigation or managed')
START = time.perf_counter(); RESULTS = []; ERRORS = []; CONSOLE = []; NETWORK = []; MEASURES = {}
STAMP = datetime(2026, 1, 1, tzinfo=timezone.utc)

def require(value, note='invariant failed'):
    if not value: raise AssertionError(note)

def shot(pg, filename):
    # Pixel assertions are mandatory; PNG compression is supplemental and opt-in.
    if os.getenv('IC_TEST_SCREENSHOTS') == '1': pg.screenshot(path=str(OUT/filename))

def check(name, fn):
    start = time.perf_counter()
    try:
        result = fn()
        require(result is not False, name)
        RESULTS.append({'name': name, 'passed': True, 'ms': round((time.perf_counter()-start)*1000)})
        print('PASS', name, flush=True)
    except Exception as exc:
        RESULTS.append({'name': name, 'passed': False, 'error': str(exc), 'ms': round((time.perf_counter()-start)*1000)})
        print('FAIL', name, str(exc), flush=True)

class QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self, *args): pass

server = ThreadingHTTPServer(('127.0.0.1', 0), partial(QuietHandler, directory=str(ROOT)))
threading.Thread(target=server.serve_forever, daemon=True).start()
URL = f'http://127.0.0.1:{server.server_port}/dist/index.html'
contexts = []
try:
    with sync_playwright() as pw:
        browser_name = os.environ.get('IC_BROWSER', 'chromium')
        engine = getattr(pw, browser_name)
        executable = os.environ.get('CHROMIUM') if browser_name == 'chromium' else None
        options = {'headless': True}
        if executable: options['executable_path'] = executable
        if browser_name == 'chromium': options['args'] = ['--disable-dev-shm-usage']
        browser = engine.launch(**options)
        MEASURES['browser'] = {'engine': browser_name, 'version': browser.version}

        def load(hidden=False, http=False, viewport=None, dpr=1):
            ctx = browser.new_context(viewport=viewport or {'width':1568, 'height':986}, device_scale_factor=dpr)
            contexts.append(ctx)
            pg = ctx.new_page(); pg.set_default_timeout(4000); pg.set_default_navigation_timeout(6000)
            pg.on('pageerror', lambda e: ERRORS.append(str(e)))
            pg.on('console', lambda m: CONSOLE.append(m.text) if m.type == 'error' else None)
            pg.on('request', lambda r: NETWORK.append(r.url) if r.url.startswith(('https://','http://')) and not r.url.startswith('http://127.0.0.1:') else None)
            # Freeze before loading game code. Starting at the same instant can race real
            # scheduler time between the two protocol calls under CPU load. The blank
            # page starts a day earlier, then pauses at the exact shared fixture epoch.
            pg.clock.install(time=STAMP - timedelta(days=1)); pg.clock.pause_at(STAMP)
            content = HTML
            if hidden: content = content.replace('<script>', '<style id="deferred-layout">#app{display:none!important}</style><script>', 1)
            if MODE == 'managed':
                pg.set_content(content, wait_until='load')
            elif hidden:
                with tempfile.NamedTemporaryFile(mode='w', suffix='.html', prefix='ic-lifecycle-', dir=OUT, delete=False) as f:
                    f.write(content); fixture = Path(f.name)
                try: pg.goto(fixture.as_uri(), wait_until='load')
                finally: fixture.unlink(missing_ok=True)
            else:
                pg.goto(URL if http else ARTIFACT.as_uri(), wait_until='load')
            pg.wait_for_function('!!window.ironChoir')
            pg.evaluate((ROOT/'tests/render-probes.js').read_text())
            # Exercise the real main-menu route, including the deferred-layout fixture.
            pg.evaluate("""document.querySelector('[data-action="sandbox"]').click()""")
            return pg

        page = load(hidden=True)
        check('Browser clock freezes at the exact shared fixture epoch before gameplay',lambda:page.evaluate('Date.now()')==int(STAMP.timestamp()*1000))
        def hidden_start():
            page.clock.run_for(160)
            require(page.evaluate('ironChoir.app.renderer.status') == 'waiting-layout')
            require(page.evaluate('ironChoir.world.tick') == 0)
            require(not ERRORS, str(ERRORS))
        check('Zero-sized startup is a waiting state, not a drawImage exception', hidden_start)

        def reveal():
            page.evaluate('document.querySelector("#deferred-layout").remove()')
            page.clock.run_for(32)
            page.locator('[data-scenario="tutorial"]').click(force=True)
            page.clock.run_for(520)
            require(page.evaluate('ironChoir.world.tick') > 4, 'simulation never started')
            probe = page.evaluate('renderProbe.surface()'); ships = page.evaluate('renderProbe.ships()')
            MEASURES['hiddenReveal'] = {'surface':probe, 'vessels':ships}
            require(probe['width']>100 and probe['lit']>1000 and probe['range']>40, str(probe))
            require(ships['changed']>80, 'background is visible, but vessels are not')
            require(page.evaluate('renderProbe.minimap()')>5, 'minimap has no vessel pixels')
            require(page.evaluate('ironChoir.app.runtimeErrors.length') == 0)
        check('Reveal without a window-resize event starts real ship pixels, minimap and simulation', reveal)

        def raf_progress():
            before = page.evaluate('({tick:ironChoir.world.tick,frames:ironChoir.app.renderer.renderedFrames,x:ironChoir.world.ships[0].x})')
            page.keyboard.press('m')
            page.locator('#space').click(position={'x':760, 'y':550}, force=True)
            page.clock.run_for(1000)
            after = page.evaluate('({tick:ironChoir.world.tick,frames:ironChoir.app.renderer.renderedFrames,x:ironChoir.world.ships[0].x})')
            require(after['tick']>before['tick']+10 and after['frames']>before['frames']+10, str(after))
            require(abs(after['x']-before['x'])>1, 'waypoint input did not move the ship')
        check('Animation lifecycle advances ticks and visible waypoint movement, not only UI counters', raf_progress)

        def pause():
            page.keyboard.press('Space'); t=page.evaluate('ironChoir.world.tick')
            page.clock.fast_forward(2000)
            require(page.evaluate('ironChoir.world.tick')==t)
            require(page.locator('#pause-state').is_visible())
            page.keyboard.press('Space');page.clock.run_for(64)
            require(0<page.evaluate('ironChoir.world.tick')-t<5, 'unpausing fast-forwarded hidden time')
        check('Tactical pause freezes physics; resume does not catch up paused wall time', pause)

        def container_resize():
            page.evaluate("document.querySelector('#app').style.cssText='width:1100px;height:760px;position:relative'")
            page.clock.run_for(64); v=page.evaluate('renderProbe.surface()')
            require(abs(v['width']-v['cssWidth'])<2 and abs(v['height']-v['cssHeight'])<2, str(v))
            page.evaluate("document.querySelector('#app').style.display='none'");page.clock.run_for(32)
            t=page.evaluate('ironChoir.world.tick');page.clock.fast_forward(1000)
            require(page.evaluate('ironChoir.world.tick')==t)
            page.evaluate("document.querySelector('#app').removeAttribute('style')");page.clock.run_for(64)
            require(page.evaluate('renderProbe.ships().changed')>80)
        check('Container-only resize and hide/reveal preserve a nonzero surface without invisible simulation',container_resize)

        def negative_ship():
            page.evaluate('window.savedDraw=ironChoir.app.renderer.drawVessel;ironChoir.app.renderer.drawVessel=()=>{}')
            try:
                require(page.evaluate('renderProbe.ships().changed')==0, 'probe would accept a background-only scene')
            finally: page.evaluate('()=>{ironChoir.app.renderer.drawVessel=savedDraw;}')
        check('Negative control: vessel-pixel assertion rejects a live background with every ship draw removed',negative_ship)

        def negative_black():
            page.evaluate("const c=document.querySelector('#space'),ctx=c.getContext('2d');ctx.save();ctx.setTransform(1,0,0,1,0,0);ctx.fillStyle='black';ctx.fillRect(0,0,c.width,c.height);ctx.restore()")
            require(page.evaluate('renderProbe.surface().lit')==0, 'probe would accept an all-black battlefield')
            page.clock.run_for(32);require(page.evaluate('renderProbe.surface().lit')>1000)
        check('Negative control: blank-surface assertion rejects black pixels even while HUD and counters exist',negative_black)

        def recover_fault():
            page.evaluate("()=>{window.savedRender=ironChoir.app.renderer.render;ironChoir.app.renderer.render=()=>{throw Error('TEST_INJECTED_DRAW_FAULT')};}")
            page.clock.run_for(32)
            require(page.locator('#runtime-fault').is_visible())
            require(page.evaluate('ironChoir.world.paused&&!!ironChoir.app.fault'))
            t=page.evaluate('ironChoir.world.tick');page.clock.run_for(80);require(page.evaluate('ironChoir.world.tick')==t)
            page.evaluate('()=>{ironChoir.app.renderer.render=savedRender;}')
            page.locator('#recover-render').click(force=True);page.clock.run_for(64)
            require(not page.locator('#runtime-fault').is_visible())
            require(page.evaluate('ironChoir.world.paused'))
            require(page.evaluate('renderProbe.ships().changed')>80)
            require(page.evaluate('ironChoir.app.diagnostics().errors.some(e=>e.message.includes("TEST_INJECTED_DRAW_FAULT"))'))
        check('A drawing exception pauses safely, explains the failure, survives RAF, and recovers visible ships',recover_fault)

        def context_loss():
            page.evaluate("document.querySelector('#space').dispatchEvent(new Event('contextlost',{cancelable:true}))")
            require(page.locator('#runtime-fault').is_visible())
            require(page.evaluate('ironChoir.world.paused'))
            page.evaluate("document.querySelector('#space').dispatchEvent(new Event('contextrestored'))")
            page.locator('#recover-render').click(force=True);page.clock.run_for(32)
            require(page.evaluate('renderProbe.ships().changed')>80)
        check('Context-loss event path surfaces a recoverable graphics fault (synthetic lifecycle fixture)',context_loss)

        def report():
            with page.expect_download() as info: page.locator('#btn-report').click(force=True)
            data=json.loads(Path(info.value.path()).read_text())
            require(data['sourceHash']==json.loads((ROOT/'dist/build.json').read_text())['sourceHash'])
            require(data['version']==json.loads((ROOT/'dist/build.json').read_text())['version'] and data['tick']>=0 and data['renderer']['width']>0)
            require('errors' in data and 'observation' in data and 'commands' in data)
            require('token' not in data and 'url' not in data and 'code' not in data)
            MEASURES['reportBytes']=len(json.dumps(data))
        check('Report button downloads parseable build-linked diagnostics with no credential fields',report)
        page.close()

        page = load()
        check('Shipping standalone initializes every registered scenario card without fetching remote assets',lambda: page.locator('[data-scenario]').count()==len(SCENARIO_IDS) and not NETWORK)
        scenarios=SCENARIO_IDS
        for mode in scenarios:
            def start_scenario(mode=mode):
                page.evaluate('(mode)=>ironChoir.scenario(mode)',mode)
                page.clock.run_for(32)
                require(page.evaluate('renderProbe.ships().changed')>80)
                page.evaluate('ironChoir.step(2)');page.clock.run_for(32)
                require(page.evaluate('ironChoir.world.tick')==2)
                require(page.evaluate('ironChoir.app.runtimeErrors.length')==0)
                if mode in ['convoy','relay']: require(page.evaluate('!!ironChoir.observe().objective'))
            check(f'{mode}: shipping renderer draws the scenario and survives its first physics steps',start_scenario)

        def fitting():
            page.evaluate("ironChoir.scenario('duel')")
            page.locator('#btn-foundry').click(force=True)
            require(page.locator('#design-hull option').count()==CATALOG['hulls'])
            require(page.locator('#design-weapon option').count()==CATALOG['weapons'])
            require(page.locator('#design-utility option').count()==CATALOG['utilities'])
            for i in range(CATALOG['fittings']):
                page.locator('#design-preset').select_option(str(i))
                probe=page.evaluate("renderProbe.surface('#design-preview')")
                require(probe['colorful']>20 and probe['range']>40, str(probe))
                require(page.locator('#weapon-description').inner_text().strip())
                require(page.locator('#utility-description').inner_text().strip())
            page.locator('#design-preset').select_option('1') # torpedo Lancer
            page.locator('#test-design').click(force=True);page.clock.run_for(64)
            require(page.evaluate("ironChoir.world.ships[0].initial.hull==='lancer' && ironChoir.world.ships[0].parts.some(p=>p.kind==='torpedo')"))
            require(page.evaluate('renderProbe.ships().changed')>80)
        check('Every new fitting has a nonblank preview; fitting-to-battle preserves physical modules',fitting)

        def livefire():
            page.evaluate("ironChoir.scenario('tutorial')")
            page.locator('#tutorial-next').click(force=True)
            page.locator('#tutorial-next').click(force=True)
            page.evaluate('ironChoir.step(300)');page.clock.run_for(32)
            require(page.evaluate('ironChoir.world.metrics.shots')>0)
            page.evaluate("ironChoir.scenario('siege');ironChoir.step(240)")
            page.clock.run_for(64)
            require(page.evaluate('ironChoir.world.metrics.shots')>0)
            require(page.evaluate('renderProbe.ships().changed')>80)
            shot(page,'v09-siege.png')
        check('Tutorial enables live fire explicitly; mixed-weapon battle remains rendered after combat',livefire)

        def fog():
            page.evaluate("""()=>{ironChoir.scenario('duel');const w=ironChoir.world;w.terrain=[];w.ships[0].x=-160;w.ships[1].x=160;for(const s of w.ships)for(const p of s.parts)p.cooldown=99999;ironChoir.step(6)}""")
            page.clock.run_for(32)
            require(page.evaluate("!!ironChoir.app.renderer.contactVisuals.get('r1')?.image"))
            page.evaluate("window.oldContact={...ironChoir.world.contacts[0].get('r1')};ironChoir.world.ships[1].x=9000;ironChoir.step(40)")
            page.clock.run_for(32)
            require(page.evaluate("ironChoir.world.contacts[0].get('r1').x===oldContact.x && ironChoir.app.renderer.contactVisuals.has('r1')"))
            page.evaluate("ironChoir.world.ships=ironChoir.world.ships.filter(s=>s.id!=='r1')")
            page.clock.run_for(32)
            require(page.evaluate("ironChoir.app.renderer.contactVisuals.has('r1')"))
        check('Remembered fog contact survives unseen movement and unseen removal without following truth',fog)

        def enemy_pixels():
            page.evaluate("ironChoir.scenario('duel');ironChoir.step(30)")
            page.clock.run_for(900)
            require(page.evaluate('renderProbe.contacts().changed')>100,'reported enemy silhouette is invisible')
            page.evaluate('()=>{window.savedContactDraw=ironChoir.app.renderer.drawContacts;ironChoir.app.renderer.drawContacts=()=>{};}')
            try:require(page.evaluate('renderProbe.contacts().changed')==0,'enemy probe accepts absent contact pixels')
            finally:page.evaluate('()=>{ironChoir.app.renderer.drawContacts=savedContactDraw;}')
        check('Enemy silhouettes contribute actual pixels; suppressing contact drawing fails the same probe',enemy_pixels)

        def hero():
            page.evaluate("ironChoir.scenario('duel');ironChoir.select(['b1']);ironChoir.issue('player',{type:'mission',ships:['b1'],mission:{kind:'orbit',range:600}})")
            page.locator('#hero-button').click(force=True);require(page.evaluate("ironChoir.app.view.hero==='b1'"))
            page.keyboard.press('r');page.evaluate('ironChoir.step(6)')
            require(page.evaluate("!ironChoir.app.view.hero && ironChoir.world.ships[0].currentMission.kind==='retreat'"))
        check('Hero possession and break-away preserve the command handoff',hero)

        def battle_drawing():
            page.evaluate("ironChoir.scenario('skirmish');ironChoir.step(180)")
            page.clock.run_for(64)
            require(page.evaluate('renderProbe.minimap()')>30)
            shot(page,'v09-fleet.png')
        check('Mixed fleet produces main-view and minimap evidence without a render fault',battle_drawing)
        def capital_design():
            page.evaluate("ironChoir.scenario('duel')")
            page.locator('#btn-foundry').click(force=True)
            page.locator('#design-hull').select_option('sovereign')
            page.locator('#design-plant').select_option('pulse')
            page.locator('#design-layout').select_option('spaced')
            page.locator('#design-layers').select_option('3')
            page.locator('#design-tiles').select_option('bulkheads')
            require(page.evaluate("renderProbe.surface('#design-preview').colorful")>20)
            page.locator('#test-design').click(force=True);page.clock.run_for(64)
            require(page.evaluate("ironChoir.world.ships[0].initial.reactorType==='pulse' && ironChoir.world.ships[0].initial.armorLayout==='spaced' && ironChoir.world.ships[0].initial.armorLayers===3"))
            require(page.evaluate("ironChoir.world.ships[0].radius>3000 && ironChoir.world.ships[0].parts.length<2000"))
            require(page.evaluate('renderProbe.ships().changed')>80)
        check('Kilometer hull fitting changes produce visible physical layers and real pulse storage',capital_design)

        def focus_without_zoom():
            page.evaluate("ironChoir.scenario('scale');ironChoir.app.view.zoom=.03;ironChoir.select(['b16'])")
            require(page.evaluate("ironChoir.app.view.zoom===.03 && Math.abs(ironChoir.app.view.x-ironChoir.world.ships.find(s=>s.id==='b16').x)<.1"))
            page.evaluate('ironChoir.app.focus()');page.clock.run_for(32)
            require(page.evaluate('ironChoir.app.view.zoom<.15'))
            require(page.evaluate('renderProbe.ships().changed')>80)
        check('Selection centers a capital without equalizing ship sizes; Focus fits its actual bounds',focus_without_zoom)

        def cached_bound():
            page.evaluate("ironChoir.scenario('station');ironChoir.step(120)");page.clock.run_for(32)
            require(page.evaluate("[...ironChoir.app.renderer.cache.values()].every(c=>c.image.width<=768&&c.image.height<=768)"))
            require(page.evaluate("[...ironChoir.app.renderer.contactVisuals.values()].every(c=>!c.image||c.image.width<=768)"))
            shot(page,'v09-station.png')
        check('Capital and contact rendering caches bound texture dimensions independently of world size',cached_bound)

        def power_and_policy():
            page.evaluate("ironChoir.scenario('reactors');ironChoir.select(['b2']);document.body.classList.remove('hide-inspector');ironChoir.app.renderUI(true)")
            page.locator('[data-energy="burst"]').click(force=True)
            page.locator('#target-policy').select_option('nearest');page.evaluate('ironChoir.step(7)')
            require(page.evaluate("ironChoir.world.ships.find(s=>s.id==='b2').power.mode==='burst'"))
            require(page.evaluate("ironChoir.world.ships.find(s=>s.id==='b2').intents.some(i=>i.targetPolicy==='nearest')"))
            require('MJ stored' in page.locator('#energy-readout').inner_text())
        check('Visible reserve controls and target policy issue real validated game commands',power_and_policy)

        def noise():
            page.evaluate("ironChoir.scenario('collision');ironChoir.step(160)");page.clock.run_for(32)
            require('HULL IMPACT' not in page.locator('#event-feed').inner_text())
            require(page.evaluate('ironChoir.world.metrics.collisionDamage')>0)
        check('Impact remains physical without noisy floating or feed labels',noise)
        page.close()

        page=load()
        def visible_modes():
            page.evaluate("ironChoir.scenario('metropolis')")
            require(page.locator('#visibility-mode').input_value()=='civic')
            require(page.evaluate('ironChoir.observe().chart.structures.length')==1)
            require(page.evaluate('ironChoir.app.selected().every(s=>!s.neutral)'))
            page.locator('#visibility-mode').select_option('open');page.clock.run_for(32)
            require(page.evaluate("ironChoir.observe().visibility==='open' && ironChoir.observe('opponent').visibility==='open'"))
            page.locator('#visibility-mode').select_option('sensors');page.clock.run_for(32)
            require(page.evaluate("ironChoir.world.visibility==='sensors' && !ironChoir.world.omniscient"))
            require(page.evaluate('ironChoir.observe().chart.structures.length')==1)
        check('Visible sandbox controls switch both AI teams while retaining a public station survey',visible_modes)

        def station_pixels():
            page.evaluate("ironChoir.scenario('metropolis');ironChoir.visibility('open');ironChoir.app.frameMap();ironChoir.app.view.selected.clear();ironChoir.app.view.x=0;ironChoir.app.view.y=0;ironChoir.app.view.zoom=.019")
            result=page.evaluate("""()=>{
                const a=ironChoir.app,r=a.renderer,w=a.world,c=r.ctx,fn=r.drawVessel,t=performance.now()/1000;
                try{r.render(w,t);r.render(w,t);const actual=c.getImageData(0,0,c.canvas.width,c.canvas.height).data;
                  r.drawVessel=function(ctx,s,...rest){if(!s.compound)return fn.call(this,ctx,s,...rest);};r.render(w,t);
                  const empty=c.getImageData(0,0,c.canvas.width,c.canvas.height).data;let changed=0,voidChanged=0;
                  for(let y=0;y<c.canvas.height;y++)for(let x=0;x<c.canvas.width;x++){
                    const i=(y*c.canvas.width+x)*4,d=Math.abs(actual[i]-empty[i])+Math.abs(actual[i+1]-empty[i+1])+Math.abs(actual[i+2]-empty[i+2]);
                    if(d>16){changed++;if(Math.abs(x-c.canvas.width/2)<100*r.dpr&&Math.abs(y-c.canvas.height/2)<26*r.dpr)voidChanged++;}
                  }return{changed,voidChanged};
                }finally{r.drawVessel=fn;r.render(w,t);}
            }""")
            require(result['changed']>3000,str(result));require(result['voidChanged']<10,str(result))
            MEASURES['habitatPixels']=result
            # Empty space inside a giant bounding circle must remain clickable space, not a station hit.
            require(page.evaluate("(()=>{const a=ironChoir.app,p=a.renderer.toScreen(0,0);return !a.pick(p.x,p.y);})()"))
            shot(page,'v09-basilica.png')
        check('The station contributes actual wall pixels but does not fill or intercept clicks in the nave',station_pixels)

        def broadside_controls():
            page.evaluate("ironChoir.scenario('broadside');ironChoir.select(['b1']);document.body.classList.remove('hide-inspector');ironChoir.app.renderUI(true)")
            page.locator('#broadside-port').click(force=True);page.evaluate('ironChoir.step(6)')
            require(page.evaluate("ironChoir.world.ships[0].currentMission.kind==='broadside' && ironChoir.world.ships[0].currentMission.side===-1"))
            require('km' in page.locator('#gunnery-status').inner_text())
            page.locator('#broadside-starboard').click(force=True);page.evaluate('ironChoir.step(6)')
            require(page.evaluate("ironChoir.world.ships[0].currentMission.side===1"))
            page.evaluate('ironChoir.step(180);ironChoir.app.frameMap()');page.clock.run_for(32)
            require(page.evaluate('ironChoir.world.metrics.shots')>20)
            require(page.evaluate('renderProbe.ships().changed')>80)
            shot(page,'v09-broadsides.png')
        check('Port/starboard controls and gunnery readouts drive actual lateral fleet fire',broadside_controls)

        def new_fittings():
            page.locator('#btn-foundry').click(force=True)
            page.locator('#design-hull').select_option('regent')
            page.locator('#design-battery').select_option('broadside')
            page.locator('#design-weapon').select_option('bomb')
            page.locator('#test-design').click(force=True);page.clock.run_for(32)
            require(page.evaluate("ironChoir.world.ships[0].initial.batteryLayout==='broadside' && ironChoir.world.ships[0].parts.some(p=>p.kind==='bomb')"))
            page.locator('#frame-map').click(force=True)
            require(page.evaluate('Number.isFinite(ironChoir.app.view.zoom) && ironChoir.app.view.zoom>0'))
        check('Foundry battery and bomb controls persist into real fitted hardware',new_fittings)

        def wide_escape():
            page.evaluate("ironChoir.scenario('ramming');ironChoir.select(['b1']);ironChoir.app.breakAway();ironChoir.step(6)")
            require(page.evaluate("(()=>{const s=ironChoir.world.ships[0];return s.currentMission.kind==='retreat' && Math.hypot(s.currentMission.point.x-s.x,s.currentMission.point.y-s.y)<5000})()"))
            require(page.evaluate('ironChoir.app.runtimeErrors.length')==0)
        check('Escape controls do not clamp a distant run-up ship back into the obsolete 14 km map',wide_escape)
        def curated_catalogue():
            page.locator('#scenario-button').click(force=True)
            require(page.locator('.scenario-labs').count()==1)
            require(page.locator('.scenario-labs').get_attribute('open') is None)
            require(page.locator('[data-scenario="carrier"]').is_visible())
            require(not page.locator('[data-scenario="ramming"]').is_visible())
            page.locator('.scenario-labs summary').click(force=True)
            require(page.locator('[data-scenario="ramming"]').is_visible())
            page.locator('[data-scenario="carrier"]').click(force=True)
        check('Curated operations are visible while focused legacy labs remain deliberately expandable',curated_catalogue)

        def wing_controls():
            page.evaluate("ironChoir.scenario('carrier');ironChoir.select(['b1']);document.body.classList.remove('hide-inspector');ironChoir.app.renderUI(true)")
            page.locator('[data-flight="hold"]').click(force=True)
            page.evaluate("ironChoir.step(1);for(const s of ironChoir.world.ships)for(const p of s.parts)if(p.deck)p.deck.progress=p.deck.cycle;ironChoir.step(16)")
            require(page.evaluate("ironChoir.world.ships[0].flight.stock===36 && ironChoir.world.ships[0].flight.mode==='hold'"))
            page.locator('[data-flight="auto"]').click(force=True)
            page.evaluate('ironChoir.step(16);ironChoir.app.frameMap()');page.clock.run_for(32)
            require(page.evaluate("ironChoir.world.ships.some(s=>s.sortie&&s.team===0)"))
            require(page.evaluate("renderProbe.ships().changed")>100)
            require('reserve' in page.locator('#flight-count').inner_text())
            page.locator('[data-flight="recall"]').click(force=True);page.evaluate('ironChoir.step(6)')
            require(page.evaluate("ironChoir.world.ships.filter(s=>s.sortie&&s.team===0).every(s=>s.currentMission.kind==='escort')"))
            page.locator('#select-wing').click(force=True)
            require(page.evaluate("[...ironChoir.app.view.selected].every(id=>ironChoir.world.ships.find(s=>s.id===id)?.sortie)"))
            page.evaluate("ironChoir.select(['b1']);ironChoir.app.frameMap();ironChoir.app.renderUI(true)")
            shot(page,'v09-carrier.png')
        check('Visible carrier controls preserve reserve, launch actual vessel pixels, recall, and select the wing',wing_controls)

        def alien_fitting():
            page.locator('#btn-foundry').click(force=True)
            page.locator('#design-hull').select_option('aureole')
            page.locator('#design-utility').select_option('resonator')
            page.locator('#design-weapon').select_option('shard')
            require('OPEN PLANFORM' in page.locator('#design-stats').inner_text())
            shot(page,'v09-foundry.png')
            page.locator('#design-hull').select_option('eidolon')
            page.locator('#design-utility').select_option('carrier')
            page.locator('#design-wing').select_option('bomber')
            page.locator('#test-design').click(force=True)
            require(page.evaluate("ironChoir.world.ships[0].parts.filter(p=>p.deck).every(p=>p.deck.wing==='bomber'&&p.deck.stock===8)"))
            require(page.evaluate('renderProbe.ships().changed')>100)
        check('Foundry material/field readouts and bomber-wing selection persist into real hardware',alien_fitting)

        def hollow_court():
            page.evaluate("ironChoir.scenario('halo');ironChoir.select(['r1']);ironChoir.app.view.selected.clear();ironChoir.app.view.x=0;ironChoir.app.view.y=0;ironChoir.app.view.zoom=.13;ironChoir.app.renderUI(true)")
            require(page.evaluate("renderProbe.ships().changed")>1000)
            require(page.evaluate("(()=>{const a=ironChoir.app,p=a.renderer.toScreen(0,1300);return !a.pick(p.x,p.y);})()"))
            require(page.evaluate('ironChoir.app.runtimeErrors.length')==0)
            page.clock.run_for(32);shot(page,'v09-ring.png')
        check('The ring has actual visible material and its empty court does not intercept ship selection',hollow_court)

        def ten_times_speed():
            page.evaluate("ironChoir.scenario('tutorial');ironChoir.world.paused=true")
            page.locator('[data-speed="10"]').click(force=True)
            require(page.evaluate('ironChoir.world.speed')==10)
            page.keyboard.press('Space');page.clock.run_for(1000)
            result=page.evaluate('({tick:ironChoir.world.tick,actual:ironChoir.app.effectiveSpeed,speed:ironChoir.world.speed})')
            require(200<result['tick']<=320,str(result))
            require(0<=result['actual']<=10,str(result))
            page.keyboard.press('Space');tick=page.evaluate('ironChoir.world.tick');page.clock.run_for(300)
            require(page.evaluate('ironChoir.world.tick')==tick)
            page.evaluate("ironChoir.scenario('duel')");page.clock.run_for(32)
            require(page.evaluate('ironChoir.app.effectiveSpeed')>=0)
            require(page.evaluate('renderProbe.ships().changed')>80)
            MEASURES['tenTimesSpeed']=result
        check('10x advances fixed ticks faster, remains visibly rendered, pauses safely, and reports actual progress',ten_times_speed)

        def new_command_controls():
            page.evaluate("ironChoir.scenario('carrier');ironChoir.select(['b1']);document.body.classList.remove('hide-inspector');ironChoir.app.renderUI(true)")
            for mode in ['defend','assault']:
                page.locator(f'[data-flight="{mode}"]').click(force=True);page.evaluate('ironChoir.step(1)')
                require(page.evaluate('ironChoir.world.ships[0].flight.mode')==mode)
            page.locator('#focus-reactors').click(force=True);page.evaluate('ironChoir.step(6)')
            require(page.evaluate("ironChoir.world.ships[0].intents.some(i=>i.actor==='player'&&i.focus==='reactors')"))
            require(page.evaluate('ironChoir.world.metrics.rejected')==0)
        check('Defend/Assault and Reactor focus buttons emit valid real commands without bypassing permissions',new_command_controls)

        def destructible_rock_pixels():
            page.evaluate("""()=>{ironChoir.scenario('nebula');const a=ironChoir.app,w=ironChoir.world,t=w.terrain.find(t=>t.kind==='asteroid');
              window.rockFixture=t;t.vx=22;t.vy=-9;a.view.x=t.x;a.view.y=t.y;a.view.zoom=1.3;a.view.sensorWash=false;a.view.selected.clear();
            }""")
            result=page.evaluate("""()=>{const a=ironChoir.app,w=ironChoir.world,r=a.renderer,c=r.ctx,t=performance.now()/1000,terrain=w.terrain;
              r.render(w,t);const before=c.getImageData(0,0,c.canvas.width,c.canvas.height).data;
              try{w.terrain=[];r.render(w,t);const after=c.getImageData(0,0,c.canvas.width,c.canvas.height).data;let changed=0;
                for(let i=0;i<before.length;i+=4)if(Math.abs(before[i]-after[i])+Math.abs(before[i+1]-after[i+1])+Math.abs(before[i+2]-after[i+2])>20)changed++;
                return{changed,x:rockFixture.x,y:rockFixture.y,id:rockFixture.id};
              }finally{w.terrain=terrain;r.render(w,t);}}
            """)
            require(result['changed']>300,str(result))
            page.evaluate('ironChoir.step(3)')
            require(page.evaluate('rockFixture.x')>result['x']+1)
            page.evaluate('rockFixture.hp=0;ironChoir.step(1)');page.clock.run_for(32)
            require(not page.evaluate('(id)=>ironChoir.world.terrain.some(t=>t.id===id)',result['id']))
            require(page.evaluate('(id)=>ironChoir.world.rockBodies.has(id)',result['id']) is False)
            require(page.evaluate('ironChoir.world.metrics.rocksFractured')>0)
            require(page.evaluate('ironChoir.app.runtimeErrors.length')==0)
            MEASURES['rockPixels']=result
        check('Physical drifting rocks contribute actual pixels; breaking one removes its original visual and collider',destructible_rock_pixels)

        def aperture_pixels():
            page.evaluate("ironChoir.scenario('reactorrun');ironChoir.select(['b1']);ironChoir.step(90);ironChoir.app.frameMap();ironChoir.app.renderUI(true)")
            require(page.evaluate("ironChoir.world.objective.kind==='reactor' && ironChoir.world.ships[0].assault.kind==='reactor'"))
            require(page.evaluate('renderProbe.contacts().changed')>1000)
            require(page.evaluate('renderProbe.ships().changed')>80)
            require(page.evaluate("(()=>{const a=ironChoir.app,p=a.renderer.toScreen(-4200,0);return !a.pick(p.x,p.y);})()"))
            page.clock.run_for(32);shot(page,'v09-aperture.png')
            require(page.evaluate('ironChoir.app.runtimeErrors.length')==0)
        check('Reactor-run rendering shows the real fortress, clear trench and an observed weak-point route',aperture_pixels)

        page.close()

        page=load(viewport={'width':1024,'height':768},dpr=2)
        def hidpi():
            page.locator('.scenario-labs summary').click(force=True);page.locator('[data-scenario="convoy"]').click(force=True);page.clock.run_for(64)
            v=page.evaluate('renderProbe.surface()');require(abs(v['width']-2*v['cssWidth'])<2)
            require(page.evaluate('renderProbe.ships().changed')>200)
            require(page.evaluate('ironChoir.app.runtimeErrors.length')==0)
            MEASURES['hiDpi']=v
        check('Landscape-tablet viewport at DPR 2 draws ships at the correct backing resolution',hidpi)
        def compact_panels():
            require(not page.locator('#inspector').is_visible())
            require(not page.locator('.fleet-panel').is_visible())
            page.locator('[data-panel="inspector"]').click(force=True)
            require(page.locator('#inspector').is_visible())
            page.locator('[data-panel="inspector"]').click(force=True)
            require(not page.locator('#inspector').is_visible())
            page.keyboard.press('Tab')
            require(page.evaluate("document.body.classList.contains('clean-view')"))
            require(page.evaluate('renderProbe.ships().changed')>80)
            page.keyboard.press('Tab')
            require(not page.evaluate("document.body.classList.contains('clean-view')"))
            shot(page,'v09-compact.png')
        check('Small screens default to an unobstructed view; individual panels and clean view are reversible',compact_panels)
        page.close()

        if MODE == 'navigation':
            page=load(http=True)
            def served():
                require(page.url==URL)
                page.locator('.scenario-labs summary').click(force=True);page.locator('[data-scenario="duel"]').click(force=True);page.clock.run_for(400)
                require(page.evaluate('ironChoir.world.tick')>0)
                require(page.evaluate('renderProbe.ships().changed')>80)
            check('Actual localhost-served dist artifact renders and advances independently of file mode',served)
            page.close()
        else:
            MEASURES['transportLimitation']='Managed browser blocks file:// and HTTP navigation. Tested exact artifact by set_content; not a file/HTTP navigation certification. Default check mode requires both transports and cannot silently fall back.'

        page=load()
        def siege_ui():
            page.evaluate("ironChoir.scenario('endless');ironChoir.select(['b1']);ironChoir.app.world.paused=true;ironChoir.step(60)")
            page.clock.run_for(32)
            require('SIEGE 1' in page.locator('#objective-status').inner_text())
            require('sheltered ports' in page.locator('#flight-status').inner_text())
            page.locator('.combat-receipt summary').click(force=True)
            require(page.locator('#combat-receipt').is_visible())
            require('MAIN / DEFENSE SHOTS' in page.locator('#combat-receipt').inner_text())
            require(page.evaluate('renderProbe.ships().changed')>80)
        check('Siege status, protected decks, and optional contribution readouts render on the actual artifact',siege_ui)

        def pusher_ui():
            page.evaluate("ironChoir.scenario('salvage');ironChoir.select(['b1']);ironChoir.app.world.paused=true;ironChoir.app.view.x=-5500;ironChoir.app.view.y=0;ironChoir.app.view.zoom=.055")
            page.clock.run_for(32)
            page.locator("#tactic-toggle").click(force=True)
            page.locator('[data-order="push"]').click(force=True)
            require(page.evaluate('ironChoir.app.view.pending')=='push')
            # Selecting the tool alone must not order a premature ram or silently mutate state.
            require(page.evaluate('ironChoir.world.ships[0].currentMission.kind')!='ram')
            canvas_box=page.locator('#space').bounding_box()
            pos=page.evaluate("(()=>{const s=ironChoir.world.ships.find(s=>s.id==='ammunition');return ironChoir.app.renderer.toScreen(s.x,s.y)})()")
            page.mouse.click(canvas_box['x']+pos['x'],canvas_box['y']+pos['y'])
            require(page.evaluate('ironChoir.app.pushTarget')=='ammunition')
            goal=page.evaluate('ironChoir.app.renderer.toScreen(2000,2000)')
            page.mouse.click(canvas_box['x']+goal['x'],canvas_box['y']+goal['y'])
            require(page.evaluate("ironChoir.world.ships[0].intents.some(i=>i.mission?.kind==='push'&&i.mission.target==='ammunition'&&Math.abs(i.mission.point.x-2000)<5)"))
            page.evaluate('ironChoir.step(90)')
            page.clock.run_for(32)
            require(page.evaluate("ironChoir.world.ships[0].currentMission.kind==='push'"))
            require(page.evaluate("!!ironChoir.world.ships[0].pushPlan"))
            require(page.evaluate('renderProbe.ships().changed')>80)
            shot(page,'v09-pusher.png')
        check('Push tool and command protocol plan a real observed wreck on a drawn battlefield',pusher_ui)

        def defense_and_ballistic_ui():
            page.evaluate("ironChoir.scenario('salvage');ironChoir.select(['b1']);ironChoir.world.paused=true;ironChoir.step(60);ironChoir.app.renderUI(true);document.querySelector('details.combat-receipt').open=true")
            require('INITIAL RUNWAY' in page.locator('#combat-receipt').inner_text())
            require('14.4 km' in page.locator('#combat-receipt').inner_text())
            require(page.evaluate('renderProbe.ships().changed')>80)
            page.evaluate("ironChoir.scenario('endless');ironChoir.select(['b1']);ironChoir.world.paused=true;ironChoir.step(1);ironChoir.app.renderUI(true);document.querySelector('details.combat-receipt').open=true")
            require(page.evaluate("ironChoir.world.ships.find(s=>s.hull==='umbra').cap.reserveCraft") == 288)
            require('DEFENSE COOLING' in page.locator('#combat-receipt').inner_text())
            require('ACQUIRING TRACK' in page.locator('#combat-receipt').inner_text())
            require(page.evaluate('renderProbe.ships().changed')>100)
        check('Real inspector exposes ballistic runway, finite 288-craft fortress stock, and defense windows',defense_and_ballistic_ui)


        def living_foundry():
            page.evaluate("ironChoir.scenario('nervecut');ironChoir.select(['b1']);ironChoir.world.paused=true")
            page.locator('#btn-foundry').click(force=True)
            page.locator('#design-preset').select_option('25')
            require(page.locator('#design-hull').input_value()=='myriarch')
            require(page.locator('#design-defense').input_value()=='none')
            require(page.locator('#design-defense').is_disabled())
            require('finite fabrication biomass' in page.locator('#utility-description').inner_text())
            require(page.evaluate("renderProbe.surface('#design-preview').colorful")>100)
            page.locator('#modal-close').click(force=True)
        check('Living Foundry fits are genuinely unshielded, with finite biomass and visible anatomy',living_foundry)

        def living_pulse_and_brain():
            page.evaluate("ironChoir.scenario('nervecut');ironChoir.select(['b1']);ironChoir.world.paused=true;const s=ironChoir.world.ships[0];ironChoir.app.view.x=s.x;ironChoir.app.view.y=s.y;ironChoir.app.view.zoom=.34;ironChoir.app.view.internals=true;ironChoir.app.renderUI(true)")
            page.clock.run_for(32)
            page.evaluate("""window.tissuePulseProbe=()=>{
              const r=ironChoir.app.renderer,original=ironChoir.world.ships.find(s=>s.id==='b1');
              const s={...original,id:'pulse-probe',x:0,y:0,cap:{...original.cap,acceleration:0},throttle:0};
              const canvas=document.createElement('canvas');canvas.width=1024;canvas.height=768;const c=canvas.getContext('2d'),z=Math.min(450/s.radius,320/s.radius);
              function draw(time){c.setTransform(1,0,0,1,0,0);c.clearRect(0,0,1024,768);c.translate(512,360);c.scale(z,z);r.drawVessel(c,s,z,true,false,time);return c.getImageData(0,0,1024,768).data;}
              const a=draw(0),b=draw(.7);let changed=0,lit=0;for(let i=0;i<a.length;i+=4){if(a[i+3])lit++;if(Math.abs(a[i]-b[i])+Math.abs(a[i+1]-b[i+1])+Math.abs(a[i+2]-b[i+2])>12)changed++;}return {changed,lit};
            }""")
            alive=page.evaluate('tissuePulseProbe()');require(alive['changed']>25 and alive['lit']>1000,str(alive))
            require('NEURAL CONTROL' in page.locator('#inspector').inner_text())
            shot(page,'living-anatomy.png')
            page.locator('#inspect-damage').click(force=True)
            require('POWERED BRAINS' in page.locator('#damage-stats').inner_text())
            page.locator('#damage-brain').click(force=True)
            require(page.evaluate("ironChoir.world.ships.find(s=>s.id==='b1').cap.brains")==0)
            require(page.evaluate("ironChoir.world.ships.find(s=>s.id==='b1').cap.acceleration")==0)
            dead=page.evaluate('tissuePulseProbe()');require(dead['changed']==0 and dead['lit']>1000,str(dead))
            MEASURES['livingPulse']={'alive':alive,'brainless':dead}
            shot(page,'living-neural-cut.png')
            page.locator('#modal-close').click(force=True)
        check('Real ganglion destruction stops living pulses and active capability without removing the body',living_pulse_and_brain)

        def cosmetic_cache():
            result=page.evaluate("""()=>{const r=ironChoir.app.renderer,original=ironChoir.world.ships.find(s=>s.id==='b1'),s={...original,id:'cosmetic-probe',cap:{...original.cap,controlledFraction:1},parts:original.parts.map(p=>({...p}))};const c=document.createElement('canvas').getContext('2d');
              const key=s.id+':0';r.drawVessel(c,s,.25,false,false,100);const first=r.cache.get(key).image;
              s.revision++;s.parts[0].hp-=.5;r.drawVessel(c,s,.25,false,false,100.03);const coalesced=first===r.cache.get(key).image;
              r.drawVessel(c,s,.25,false,false,100.2);const refreshed=first!==r.cache.get(key).image,second=r.cache.get(key).image;
              s.materialRevision++;r.drawVessel(c,s,.25,false,false,100.21);const structural=second!==r.cache.get(key).image,third=r.cache.get(key).image;
              s.cap.controlledFraction=0;r.drawVessel(c,s,.25,false,false,100.22);return {coalesced,refreshed,structural,neural:third!==r.cache.get(key).image};}""")
            require(all(result.values()),str(result));MEASURES['cosmeticCache']=result
        check('Cosmetic healing refreshes coalesce; structural and neural changes invalidate the sprite immediately',cosmetic_cache)

        def first_hunger_late():
            page.evaluate("ironChoir.scenario('firsthunger',42);ironChoir.world.paused=true;ironChoir.step(900);ironChoir.app.frameMap();ironChoir.app.renderUI(true)")
            page.clock.run_for(32)
            require(page.evaluate('ironChoir.world.metrics.shots')>50)
            require(page.evaluate('ironChoir.world.metrics.repaired')>100)
            require(page.evaluate("ironChoir.world.ships.some(s=>s.cap.brains===0&&s.parts.length>0)"))
            require(page.evaluate('renderProbe.ships().changed')>80)
            require(page.evaluate('ironChoir.app.runtimeErrors.length')==0)
            shot(page,'first-hunger.png')
        check('First Hunger remains drawn after 30 seconds of healing, live fire, fragmentation and neural loss',first_hunger_late)

        def second_nature_menu():
            page.locator('#brand').click(force=True)
            page.locator('[data-scenario="secondnature"]').click(force=True)
            page.evaluate("ironChoir.world.paused=true;ironChoir.select(['b1']);ironChoir.step(7)")
            require(page.evaluate("ironChoir.world.mode==='secondnature'"))
            page.locator('#ai-decisions summary').click(force=True)
            require('MELEE' in page.locator('#tactical-status').inner_text())
            require('utility' in page.locator('#tactical-options').inner_text())
            require(page.evaluate('renderProbe.ships().changed')>100)
            shot(page,'v011-second-nature.png')
        check('Second Nature launches from its visible card and exposes real scored captain decisions',second_nature_menu)

        def regrowth_lab():
            page.evaluate("ironChoir.scenario('nervecut');ironChoir.select(['b1']);ironChoir.world.paused=true;const s=ironChoir.world.ships[0];ironChoir.world.ships=[s];ironChoir.world.terrain=[];ironChoir.world.chart=undefined;ironChoir.app.view.x=s.x;ironChoir.app.view.y=s.y;ironChoir.app.view.zoom=.30;ironChoir.app.view.internals=true")
            page.locator('#inspect-damage').click(force=True)
            page.locator('#damage-tissue').click(force=True)
            missing=page.evaluate('ironChoir.world.ships[0].cap.missingTissue')
            require(missing>0)
            page.locator('#modal-close').click(force=True)
            page.evaluate("window.regrowthInk=()=>{const s={...ironChoir.world.ships[0],growth:undefined},r=ironChoir.app.renderer,c=document.createElement('canvas').getContext('2d');c.canvas.width=1024;c.canvas.height=768;c.translate(512,384);c.scale(.32,.32);r.drawVessel(c,s,.32,true,false,50);const a=c.getImageData(0,0,1024,768).data;let lit=0;for(let i=3;i<a.length;i+=4)if(a[i]>0)lit++;return lit;}")
            before=page.evaluate('regrowthInk()')
            stock=page.evaluate('ironChoir.world.ships[0].cap.repairStock')
            page.evaluate("ironChoir.issue('player',{type:'mission',ships:['b1'],mission:{kind:'hold'}});ironChoir.step(600);ironChoir.app.renderUI(true);document.querySelector('#ai-decisions').open=true")
            grown=page.evaluate('ironChoir.world.metrics.regrownParts||0')
            after=page.evaluate('regrowthInk()')
            require(grown>0 and after>before+30,str({'grown':grown,'before':before,'after':after}))
            require(page.evaluate('ironChoir.world.ships[0].cap.missingTissue')<missing)
            require(page.evaluate('ironChoir.world.ships[0].cap.repairStock')<stock)
            require('sections regrown' in page.locator('#growth-status').inner_text())
            MEASURES['regrowth']={'grown':grown,'pixelsBefore':before,'pixelsAfter':after,'initialMissing':missing}
            page.clock.run_for(32);shot(page,'v011-regrowth.png')
        check('Excising tissue through the lab regrows real drawn anatomy and consumes finite biomass',regrowth_lab)

        def damage_response_controls():
            page.evaluate("ironChoir.scenario('secondnature');ironChoir.world.paused=true;window.screenId=ironChoir.world.ships.find(s=>s.team===0&&s.hull==='bulwark').id;ironChoir.select([screenId])")
            page.locator('#inspect-damage').click(force=True);page.locator('#damage-weapons').click(force=True);page.locator('#modal-close').click(force=True)
            page.evaluate('ironChoir.step(7);document.querySelector("#ai-decisions").open=true')
            require(page.evaluate("ironChoir.world.ships.find(s=>s.id===screenId).tactical.role")== 'screen')
            require('SCREEN' in page.locator('#tactical-status').inner_text())
            page.evaluate("window.ramId=ironChoir.world.ships.find(s=>s.team===0&&s.hull==='lancer').id;ironChoir.select([ramId])")
            page.locator('#inspect-damage').click(force=True);page.locator('#damage-weapons').click(force=True);page.locator('#modal-close').click(force=True)
            page.evaluate('ironChoir.step(7);document.querySelector("#ai-decisions").open=true')
            require(page.evaluate("ironChoir.world.ships.find(s=>s.id===ramId).tactical.role")== 'ram')
            require(page.evaluate("ironChoir.world.ships.find(s=>s.id===ramId).power.engines")>.9)
            require('RAM' in page.locator('#tactical-status').inner_text())
            shot(page,'v011-last-argument.png')
        check('Destroy-all-weapons lab control produces shield support or a ram from surviving hardware',damage_response_controls)

        def carrier_waypoint_control():
            page.evaluate("ironChoir.scenario('carrier');ironChoir.world.paused=true;ironChoir.select(['b1']);const s=ironChoir.world.ships[0];window.carrierStart={x:s.x,y:s.y};ironChoir.app.frameMap();ironChoir.app.renderUI(true)")
            page.locator('[data-order="move"]').click(force=True)
            box=page.locator('#space').bounding_box()
            p=page.evaluate('ironChoir.app.renderer.toScreen(carrierStart.x+1000,carrierStart.y+200)')
            page.mouse.click(box['x']+p['x'],box['y']+p['y'])
            page.evaluate('ironChoir.step(600)')
            state=page.evaluate("(()=>{const s=ironChoir.world.ships[0];return{mission:s.currentMission.kind,distance:Math.hypot(s.x-carrierStart.x,s.y-carrierStart.y),power:s.power.engines}})()")
            require(state['mission']=='move' and state['distance']>150 and state['power']>.7,str(state))
            MEASURES['carrierWaypoint']=state
        check('Twelve Little Suns carrier responds to a real clicked waypoint with transit power and displacement',carrier_waypoint_control)

        def expansion_menu():
            page.locator('#brand').click(force=True)
            page.locator('[data-scenario="counterpoint"]').click(force=True)
            page.evaluate("ironChoir.world.paused=true;ironChoir.step(7);ironChoir.app.frameMap()")
            roster=page.evaluate("[...new Set(ironChoir.world.ships.filter(s=>s.team===0).map(s=>s.hull))]")
            require(set(['saros','moraine','hospice','bellwether','censer','veilfin']).issubset(roster),str(roster))
            require(page.evaluate('renderProbe.ships().changed')>100)
            shot(page,'v012-counterpoint.png')
        check('Counterpoint visible card launches all six new hulls with real drawn material',expansion_menu)

        def expansion_foundry():
            page.evaluate("ironChoir.select([ironChoir.world.ships.find(s=>s.hull==='saros').id])")
            page.locator('#refit-ship').click(force=True)
            for select,values in {'#design-hull':['saros','moraine','hospice','bellwether','censer','veilfin'],'#design-weapon':['lance','sabot','flechette','siphon'],'#design-utility':['nanoforge','firecontrol','heatsink','relay'],'#design-doctrine':['triage','picket','crossfire','siege']}.items():
                actual=page.locator(select+' option').evaluate_all('(xs)=>xs.map(x=>x.value)')
                require(set(values).issubset(actual),select)
            page.locator('#design-hull').select_option('veilfin')
            page.locator('#design-weapon').select_option('siphon')
            page.locator('#design-utility').select_option('relay')
            page.clock.run_for(32)
            require(page.evaluate("renderProbe.surface('#design-preview').lit")>50)
            shot(page,'v012-foundry.png')
            page.locator('#modal-close').click(force=True)
        check('Foundry exposes every new hull, weapon, module and doctrine and redraws a mixed fitting',expansion_foundry)

        def triage_browser():
            page.evaluate("""()=>{ironChoir.scenario('manyhands',42);const w=ironChoir.world,s=w.ships.find(s=>s.hull==='hospice'),a=w.ships.find(s=>s.hull==='saros'),e=w.ships.find(s=>s.team===1);w.paused=true;w.ships=[s,a,e];w.terrain=[];w.bounds=undefined;w.chart=undefined;
              s.x=a.x=0;s.y=-750;a.y=0;s.angle=a.angle=0;e.x=25000;e.y=0;
              for(const p of a.parts)if(p.kind==='armor')p.hp*=.5;a.revision++;
              for(const q of w.ships){q.vx=q.vy=q.omega=0;ironChoir.issue(q.team?'opponent':'player',{type:'mission',ships:[q.id],mission:{kind:'hold'}});for(const p of q.parts)p.cooldown=9999;}
              window.serviceShipId=s.id;window.serviceStart=s.parts.filter(p=>p.kind==='nanoforge').reduce((n,p)=>n+p.charge,0);ironChoir.select([s.id]);ironChoir.step(120);ironChoir.app.view.x=0;ironChoir.app.view.y=-350;ironChoir.app.view.zoom=.45;ironChoir.app.renderUI(true);document.querySelector('#ai-decisions').open=true;}""")
            result=page.evaluate("(()=>{const s=ironChoir.world.ships.find(s=>s.id===serviceShipId);return {...s.support,spent:serviceStart-s.support.stock,effects:ironChoir.world.effects.filter(e=>e.kind==='repair'&&e.to).length}})()")
            require(result['restored']>100 and abs(result['restored']-result['spent'])<.001,str(result))
            require(result['effects']>0)
            require('HP restored' in page.locator('#service-status').inner_text())
            MEASURES['alliedService']=result
            difference=page.evaluate("""()=>{const w=ironChoir.world,r=ironChoir.app.renderer,c=r.ctx,time=100;r.render(w,time);const real=c.getImageData(0,0,c.canvas.width,c.canvas.height).data,all=w.effects;w.effects=all.filter(e=>!(e.kind==='repair'&&e.to));r.render(w,time);const none=c.getImageData(0,0,c.canvas.width,c.canvas.height).data;w.effects=all;r.render(w,time);let changed=0;for(let i=0;i<real.length;i+=4)if(Math.abs(real[i]-none[i])+Math.abs(real[i+1]-none[i+1])+Math.abs(real[i+2]-none[i+2])>20)changed++;return changed;}""")
            require(difference>20,str(difference));MEASURES['serviceBeamPixels']=difference
            page.clock.run_for(32);shot(page,'v012-allied-service.png')
        check('Actual maintenance work spends finite stock, reaches the UI and paints a surface-delivery beam',triage_browser)

        def service_power_cut():
            before=page.evaluate('ironChoir.world.metrics.remoteRepaired')
            page.evaluate("const s=ironChoir.world.ships.find(s=>s.id===serviceShipId);for(const p of s.parts){if(p.kind==='reactor')p.output=0;if(p.kind==='capacitor')p.charge=0;}s.revision++;ironChoir.step(60);ironChoir.app.renderUI(true)")
            result=page.evaluate("(()=>{const s=ironChoir.world.ships.find(s=>s.id===serviceShipId);return {beforeRestored:s.support.restored,metric:ironChoir.world.metrics.remoteRepaired,phase:s.support.phase,text:document.querySelector('#service-status').textContent,expanded:document.querySelector('#ai-decisions').open,effects:ironChoir.world.effects.filter(e=>e.kind==='repair'&&e.to).length}})()")
            MEASURES['servicePowerCut']={'before':before,**result}
            require(abs(result['metric']-before)<.0001,str(result))
            require(result['phase']=='offline' and 'OFFLINE' in result['text'],str(result))
            require(result['effects']==0,str(result))
            require(result['expanded'],'Forced telemetry refresh collapsed the selected captain diagnostics')
        check('Removing real tender generation and stored energy stops repair and its visible delivery beam',service_power_cut)

        def lance_charge_pixels():
            page.evaluate("""()=>{ironChoir.scenario('counterpoint');const w=ironChoir.world,s=w.ships.find(s=>s.hull==='saros'),a=w.ships.find(s=>s.hull==='atlas');w.paused=true;w.ships=[s,a];w.bounds=undefined;w.chart=undefined;w.terrain=[];s.x=0;s.y=0;s.angle=0;a.x=2300;a.y=0;a.angle=Math.PI;
              for(const q of w.ships){q.vx=q.vy=q.omega=0;ironChoir.issue(q.team?'opponent':'player',{type:'mission',ships:[q.id],mission:{kind:'hold'}});for(const p of q.parts)p.cooldown=q===s&&p.primary?0:9999;}
              ironChoir.visibility('open');ironChoir.select([s.id]);ironChoir.step(22);ironChoir.app.view.x=s.x;ironChoir.app.view.y=s.y;ironChoir.app.view.zoom=.9;window.lanceId=s.id;}""")
            result=page.evaluate("""()=>{const w=ironChoir.world,s=w.ships.find(s=>s.id===lanceId),r=ironChoir.app.renderer,c=r.ctx,states=s.parts.map(p=>p.fireWarmup),active=states.filter(Boolean).length;r.render(w,100);const real=c.getImageData(0,0,c.canvas.width,c.canvas.height).data;for(const p of s.parts)p.fireWarmup=undefined;r.render(w,100);const none=c.getImageData(0,0,c.canvas.width,c.canvas.height).data;s.parts.forEach((p,i)=>p.fireWarmup=states[i]);r.render(w,100);let changed=0;for(let i=0;i<real.length;i+=4)if(Math.abs(real[i]-none[i])+Math.abs(real[i+1]-none[i+1])+Math.abs(real[i+2]-none[i+2])>20)changed++;return {active,changed,primary:s.combat?.primaryShots||0};}""")
            require(result['active']>0 and result['changed']>15 and result['primary']==0,str(result))
            page.evaluate('ironChoir.step(100)')
            require(page.evaluate("ironChoir.world.ships.find(s=>s.id===lanceId).combat.primaryShots")>0)
            MEASURES['lanceCharge']=result
            shot(page,'v012-lance.png')
        check('A real powered lance track draws a charging cue before its first resolved shot',lance_charge_pixels)

        def specialist_doctrine_control():
            page.evaluate("ironChoir.scenario('counterpoint');ironChoir.world.paused=true;ironChoir.select([ironChoir.world.ships.find(s=>s.hull==='saros').id])")
            page.locator('#doctrine-select').select_option('crossfire')
            page.evaluate('ironChoir.step(7);document.querySelector("#ai-decisions").open=true')
            require('CROSSFIRE' in page.locator('#tactical-status').inner_text())
            page.locator('#doctrine-select').select_option('siege')
            page.evaluate('ironChoir.step(450);ironChoir.app.frameMap()')
            require(page.evaluate('ironChoir.world.metrics.shots')>0)
            require(page.evaluate('renderProbe.ships().changed')>80)
            shot(page,'v012-counterpoint-live.png')
        check('Specialist doctrine controls change real captain selection and survive a live mixed engagement',specialist_doctrine_control)

        # v0.13: real controls, separate resources, living state and current artifact pixels.
        def regenerative_inspector():
            page.evaluate("ironChoir.scenario('ebbandrend',42);ironChoir.world.paused=true;window.livingId=ironChoir.world.ships.find(s=>s.hull==='gnath').id;ironChoir.select([livingId]);ironChoir.step(1)")
            require(page.locator('#regen-section').is_visible())
            require(page.locator('#regen-bar').get_attribute('max') == '1')
            require('intrinsic' in page.locator('#regen-readout').inner_text().lower())
            require(page.evaluate('ironChoir.version')==json.loads((ROOT/'dist/build.json').read_text())['version'])
            MEASURES['regenerativeInspector']=page.locator('#regen-readout').inner_text()
        check('Living inspector exposes a distinct native surge-reserve meter in v0.13',regenerative_inspector)

        def hold_regeneration():
            page.locator('[data-regeneration="hold"]').click(force=True)
            page.evaluate("ironChoir.step(7);const s=ironChoir.world.ships.find(s=>s.id===livingId);window.heldCharge=s.parts.reduce((n,p)=>n+(p.regenCharge||0),0)")
            require(page.evaluate("ironChoir.world.ships.find(s=>s.id===livingId).power.regeneration")=='hold')
            result=page.evaluate("""() => {const w=ironChoir.world,s=w.ships.find(s=>s.id===livingId);w.ships=[s,w.ships.find(q=>q.team===1)];w.ships[1].x=1e6;w.terrain=[];w.chart=undefined;w.bounds=undefined;for(const p of s.parts)if(p.kind==='armor')p.hp*=.4;s.revision++;s.lastHullDamage=w.time;const hp=()=>s.parts.reduce((n,p)=>n+p.hp,0),before=hp();ironChoir.step(30);return{restored:hp()-before,charge:s.parts.reduce((n,p)=>n+(p.regenCharge||0),0),surge:s.regeneration.burstRestored,passive:s.regeneration.passiveRestored}}""")
            require(result['restored']>0 and result['surge']==0,str(result))
            require(abs(result['charge']-page.evaluate('heldCharge'))<1e-6)
            MEASURES['holdRegeneration']=result
        check('Hold reserve is a real power order: passive mending continues without spending surge',hold_regeneration)

        def burst_regeneration():
            before=page.evaluate("ironChoir.world.ships.find(s=>s.id===livingId).parts.filter(p=>p.kind==='repair').reduce((n,p)=>n+p.charge,0)")
            page.locator('[data-regeneration="burst"]').click(force=True)
            page.evaluate('ironChoir.step(30);ironChoir.app.renderUI(true)')
            result=page.evaluate("""() => {const s=ironChoir.world.ships.find(s=>s.id===livingId);return{...s.regeneration,stock:s.parts.filter(p=>p.kind==='repair').reduce((n,p)=>n+p.charge,0),command:s.power.regeneration}}""")
            require(result['command']=='burst' and result['burstRestored']>result['passiveRestored']*4,str(result))
            require(result['charge']<result['capacity'])
            require(abs(before-result['stock'])<1e-6,'mending incorrectly consumed fabrication mass')
            require('surging' in page.locator('#regen-readout').inner_text().lower())
            MEASURES['burstRegeneration']=result
            page.evaluate("const s=ironChoir.world.ships.find(s=>s.id===livingId);ironChoir.app.view.x=s.x;ironChoir.app.view.y=s.y;ironChoir.app.view.zoom=2.2;document.body.classList.add('hide-fleet','hide-events','hide-intel');ironChoir.app.renderUI(true)")
            page.clock.run_for(32);shot(page,'v013-regenerative-surge.png')
        check('Mend now spends regenerative work, heals visible tissue and preserves finite substrate',burst_regeneration)

        def brain_stops_regeneration():
            page.locator('#inspect-damage').click(force=True)
            page.locator('#damage-brain').click(force=True)
            page.keyboard.press('Escape')
            page.evaluate('ironChoir.step(2)')
            result=page.evaluate("""() => {const w=ironChoir.world,s=w.ships.find(s=>s.id===livingId),old=s.parts.reduce((n,p)=>n+(p.regenCharge||0),0),healed=w.metrics.repaired;ironChoir.step(30);return{brains:s.cap.brains,phase:s.regeneration?.phase,charge:s.parts.reduce((n,p)=>n+(p.regenCharge||0),0)-old,restored:w.metrics.repaired-healed}}""")
            require(result['brains']==0 and result['phase']=='inert',str(result))
            require(result['charge']==0 and result['restored']==0)
        check('Brain destruction through the actual Systems Lab stops both passive and surge healing',brain_stops_regeneration)

        def hollow_balance_scenario():
            page.evaluate("ironChoir.scenario('glassandiron',42);ironChoir.world.paused=true;ironChoir.select([ironChoir.world.ships[0].id]);ironChoir.step(1)")
            require(not page.locator('#regen-section').is_visible())
            result=page.evaluate("""() => {const w=ironChoir.world,blue=w.ships.filter(s=>s.team===0),red=w.ships.filter(s=>s.team===1);return{blue:blue.map(s=>s.hull),red:red.map(s=>s.hull),blueShield:blue.reduce((n,s)=>n+s.cap.shieldMax.reduce((a,b)=>a+b,0),0),redShield:red.reduce((n,s)=>n+s.cap.shieldMax.reduce((a,b)=>a+b,0),0),backed:blue.reduce((n,s)=>n+s.parts.filter(p=>p.armored).length,0)}}""")
            require(result['blue']==['lyra','lyra'] and result['red']==['atlas','atlas','atlas'])
            require(result['blueShield']>result['redShield'] and result['backed']>0)
            page.evaluate('ironChoir.step(450);ironChoir.app.frameMap();ironChoir.app.renderUI(true)')
            page.clock.run_for(32)
            require(page.evaluate('renderProbe.ships().changed')>80)
            shot(page,'v013-glass-and-iron.png');MEASURES['glassAndIron']=result
        check('Glass and Iron renders real hollow defenses without showing a false organic resource bar',hollow_balance_scenario)

        def canonical_browser_orders():
            result=page.evaluate("""() => {ironChoir.scenario('duel',0);const w=ironChoir.world,id=w.ships.find(s=>s.team===0).id,before=w.nextId;
                const rejected=[{type:'release',ships:[id],channels:'movement'},{type:'mission',ships:[id],mission:{kind:'move',point:null}}].map(o=>ironChoir.issue('player',o));
                return {rejected:rejected.every(r=>r.ok===false),sameId:before===w.nextId,orders:w.commandLog.length,seed:w.seed,version:ironChoir.version};}""")
            require(result['rejected'] and result['sameId'] and result['orders']==0)
            require(result['seed']==0 and result['version']==json.loads((ROOT/'dist/build.json').read_text())['version'])
            MEASURES['boundaryCommands']=result
        check('Shipping command boundary rejects malformed payloads without crashes or partial application',canonical_browser_orders)

        def browser_step_boundary():
            result=page.evaluate("""() => {const w=ironChoir.world,t=w.tick;let failures=0;for(const n of [-1,NaN,.1,Infinity])try{ironChoir.step(n);}catch{failures++;}ironChoir.step(0);return{failures,unchanged:w.tick===t};}""")
            require(result['failures']==4 and result['unchanged'])
        check('Browser stepping rejects invalid counts before mutating simulated time',browser_step_boundary)

        def fog_report_download():
            page.evaluate("""() => {ironChoir.scenario('duel',42);ironChoir.visibility('sensors');const w=ironChoir.world;
              for(const team of [0,1])ironChoir.issue(team?'opponent':'player',{type:'mission',ships:[w.ships.find(s=>s.team===team).id],mission:{kind:'hold'}});
            }""")
            with page.expect_download() as info: page.locator('#btn-report').click(force=True)
            data=json.loads(Path(info.value.path()).read_text())
            require(data['metrics'] is None)
            require(len(data['commands'])==1 and all(e['actor']=='player' for e in data['commands']))
            require(data['commandHistory']['completeReplay'] is False)
            require(data['version']==json.loads((ROOT/'dist/build.json').read_text())['version'])
            MEASURES['scopedReport']={'metrics':data['metrics'],'orders':len(data['commands']),'history':data['commandHistory']}
        check('Actual Report download withholds hidden live counters and opposing order payloads',fog_report_download)

        def detached_browser_order():
            result=page.evaluate("""() => {const w=ironChoir.world,id=w.ships.find(s=>s.team===0).id,o={type:'mission',ships:[id],mission:{kind:'move',point:{x:180,y:240}}};o.unknown=o;
                const r=ironChoir.issue('player',o);o.mission.point.x=999;const logged=w.commandLog.at(-1).order;
                return{ok:r.ok,canonical:!('unknown' in logged),detached:logged.mission.point.x===180};}""")
            require(all(result.values()))
            page.evaluate('ironChoir.step(30);ironChoir.app.frameMap()');page.clock.run_for(32)
            require(page.evaluate('renderProbe.ships().changed')>80)
            shot(page,'v014-keystone-live.png')
        check('Canonical browser orders detach transport data and preserve live rendering',detached_browser_order)

        check('No unhandled exceptions or unexpected console errors in all browser fixtures',lambda: not ERRORS and not [e for e in CONSOLE if 'TEST_INJECTED_DRAW_FAULT' not in e and '[IRON CHOIR] graphics The graphics context was lost.' not in e])
        check('Standalone gameplay and tests do not request external services or model APIs',lambda:not NETWORK)
        browser.close()
except Exception as exc:
    RESULTS.append({'name':'Browser suite setup/execution','passed':False,'error':str(exc)})
    print('FAIL browser suite',exc,flush=True)
finally:
    server.shutdown();server.server_close()
    report={'passed':sum(r['passed'] for r in RESULTS),'total':len(RESULTS),'durationMs':round((time.perf_counter()-START)*1000),'mode':MODE,'artifactHash':hashlib.sha256(ARTIFACT.read_bytes()).hexdigest(),'tests':RESULTS,'pageErrors':ERRORS,'consoleErrors':CONSOLE,'externalRequests':NETWORK,'measurements':MEASURES}
    (OUT/'rendering.json').write_text(json.dumps(report,indent=2)+'\n')
    print(f"\n{report['passed']}/{report['total']} rendering checks passed ({report['durationMs']} ms; {MODE})",flush=True)
    if report['passed']!=report['total']:sys.exit(1)
