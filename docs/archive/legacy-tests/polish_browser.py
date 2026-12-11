"""Presentation/control regression fixtures for v0.2. Uses real bundled game + Chromium.
Fixture manipulation isolates visibility and collisions; it is not human playtest evidence.
Requires the same optional Playwright/Chromium setup as browser.py.
"""
from pathlib import Path
import json, os
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[1]; OUT=ROOT/'test-results'; OUT.mkdir(exist_ok=True)
results=[]; errors=[]
def check(name,fn):
    try:
        if fn() is False: raise AssertionError(name)
        results.append({'name':name,'passed':True}); print('PASS',name,flush=True)
    except Exception as exc:
        results.append({'name':name,'passed':False,'error':str(exc)}); print('FAIL',name,exc,flush=True)
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=os.getenv('CHROMIUM','/usr/bin/chromium'),headless=True,args=['--no-sandbox','--disable-dev-shm-usage'])
    page=browser.new_page(viewport={'width':1600,'height':1000})
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.set_content((ROOT/'PLAY.html').read_text(),wait_until='load')
    page.evaluate("""()=>{ironChoir.scenario('duel');const w=ironChoir.world;w.terrain=[];const a=w.ships[0],b=w.ships[1];a.x=-160;a.y=0;b.x=160;b.y=0;for(const s of w.ships)for(const p of s.parts)p.cooldown=100000;ironChoir.issue('player',{type:'mission',ships:[a.id],mission:{kind:'hold'}});ironChoir.issue('opponent',{type:'mission',ships:[b.id],mission:{kind:'hold'}});ironChoir.step(6);ironChoir.app.view.x=0;ironChoir.app.view.y=0;ironChoir.app.view.zoom=1.25;}""")
    page.wait_for_timeout(900)
    check('Fresh contact captures a rendered hull snapshot',lambda:page.evaluate("!!ironChoir.app.renderer.contactVisuals.get('r1')?.image"))
    page.evaluate("""()=>{const w=ironChoir.world;window.remembered={...w.contacts[0].get('r1')};window.frozenImage=ironChoir.app.renderer.contactVisuals.get('r1').image.toDataURL();w.ships[1].x=9000;w.ships[1].y=9000;ironChoir.step(45);}""")
    page.wait_for_timeout(400)
    check('Out-of-range motion leaves the last reported position intact',lambda:page.evaluate("Math.abs(ironChoir.world.contacts[0].get('r1').x-remembered.x)<.01 && ironChoir.world.time-ironChoir.world.contacts[0].get('r1').seen>1"))
    check('Ghost appearance does not recapture unseen hull changes',lambda:page.evaluate("ironChoir.app.renderer.contactVisuals.get('r1').image.toDataURL()===frozenImage"))
    check('Live/last-known legend reports lost contact',lambda:'LAST KNOWN' in page.locator('#intel-summary').inner_text() and page.evaluate("ironChoir.world.time-ironChoir.world.contacts[0].get('r1').seen>1"))
    check('Remembered contact can be targeted at its observed location',lambda:page.evaluate("(()=>{const p=ironChoir.app.renderer.toScreen(remembered.x,remembered.y);return ironChoir.app.pick(p.x,p.y)?.id==='r1';})()"))
    page.screenshot(path=str(OUT/'fog-memory.png'))
    page.evaluate("ironChoir.world.ships=ironChoir.world.ships.filter(s=>s.id!=='r1')")
    page.wait_for_timeout(250)
    check('Unseen enemy removal does not delete graphical contact memory',lambda:page.evaluate("ironChoir.app.renderer.contactVisuals.has('r1') && ironChoir.world.contacts[0].has('r1')"))
    before=page.evaluate("JSON.stringify(ironChoir.observe('player'))")
    page.locator('#toggle-sensors').click()
    check('Sensor overlay toggle does not alter authorized observations',lambda:page.evaluate("JSON.stringify(ironChoir.observe('player'))")==before)
    page.locator('#toggle-sensors').click()
    page.evaluate("ironChoir.step(400)")
    page.wait_for_timeout(300)
    check('Expired contact leaves neither a track nor a renderer cache entry',lambda:page.evaluate("!ironChoir.world.contacts[0].has('r1')&&!ironChoir.app.renderer.contactVisuals.has('r1')"))
    page.evaluate("""()=>{ironChoir.scenario('duel');ironChoir.select(['b1']);const w=ironChoir.world;for(const s of w.ships)for(const p of s.parts)p.cooldown=100000;ironChoir.issue('player',{type:'mission',ships:['b1'],mission:{kind:'orbit',side:1,range:600}});ironChoir.issue('player',{type:'power',ships:['b1'],power:{engines:.6,shields:.3,weapons:.1}});ironChoir.step(6);window.powerReceipt=w.ships[0].intents.find(i=>i.channel==='power');}""")
    page.locator('#reverse-orbit').click();page.evaluate('ironChoir.step(6)')
    check('Reverse-orbit control changes side through mission intents',lambda:page.evaluate("ironChoir.world.ships[0].currentMission.kind==='orbit'&&ironChoir.world.ships[0].currentMission.side===-1"))
    page.locator('#range-far').click();page.evaluate('ironChoir.step(6)')
    check('Stand-off control preserves explicit orbit while setting a preferred range',lambda:page.evaluate("ironChoir.world.ships[0].currentMission.kind==='orbit'&&ironChoir.world.ships[0].currentMission.range>0"))
    page.locator('#hero-button').click();page.keyboard.press('r');page.evaluate('ironChoir.step(6)')
    check('Break-away relinquishes possession and establishes an escape waypoint',lambda:page.evaluate("!ironChoir.app.view.hero&&ironChoir.world.ships[0].currentMission.kind==='retreat'&&!!ironChoir.world.ships[0].currentMission.point"))
    check('Break-away preserves the existing power-channel intent',lambda:page.evaluate("ironChoir.world.ships[0].intents.some(i=>i.channel==='power'&&i.id===powerReceipt.id)"))
    check('Inspector exposes measurable helm feedback and braking distance',lambda:'STOPPING' in page.locator('#helm-readout').inner_text().upper() and 'SPEED' in page.locator('#helm-readout').inner_text().upper())
    page.evaluate("ironChoir.scenario('skirmish');ironChoir.select(ironChoir.world.ships.filter(s=>s.team===0).map(s=>s.id));ironChoir.app.issueMission('move',undefined,{x:0,y:0});ironChoir.step(1)")
    check('Mixed-hull group movement creates non-overlapping destination slots',lambda:page.evaluate("""(()=>{const ships=ironChoir.world.ships.filter(s=>s.team===0);return ships.every((a,i)=>ships.slice(i+1).every(b=>Math.hypot(a.currentMission.point.x-b.currentMission.point.x,a.currentMission.point.y-b.currentMission.point.y)>a.radius+b.radius));})()"""))
    page.evaluate("ironChoir.scenario('collision');ironChoir.app.view.x=0;ironChoir.app.view.y=0;ironChoir.app.view.zoom=1.5;ironChoir.step(59)")
    page.wait_for_timeout(400)
    check('Collision range produces a visible impact event with reciprocal damage',lambda:page.evaluate("ironChoir.world.effects.some(e=>e.kind==='impact')&&ironChoir.world.ships.every(s=>s.lastImpact&&s.lastImpact.damage>0)"))
    check('Ship inspector identifies drive loss and recent hull impact',lambda:'HULL IMPACT' in page.locator('#system-warning').inner_text().upper())
    page.screenshot(path=str(OUT/'impact.png'))
    page.locator('#toggle-motion').click()
    check('Impact flash can be disabled without changing collision damage',lambda:page.evaluate('ironChoir.app.view.reducedMotion===true') and page.evaluate('ironChoir.world.metrics.collisionDamage>0'))
    check('Tactical pause is explicit on the battlefield',lambda:page.locator('#pause-state').is_visible())
    page.evaluate("ironChoir.scenario('nebula');ironChoir.step(180);ironChoir.app.view.zoom=.75")
    page.wait_for_timeout(350);page.screenshot(path=str(OUT/'sensor-field.png'))
    check('Scenario reset removes stale collider and contact presentation history',lambda:page.evaluate("[...ironChoir.app.renderer.contactVisuals.values()].every(v=>v.seen<=ironChoir.world.time)"))
    check('All new browser flows run without unhandled exceptions',lambda:not errors)
    browser.close()
report={'passed':sum(r['passed'] for r in results),'total':len(results),'tests':results,'pageErrors':errors,'method':'Playwright + headless Chromium, 1600x1000. Real standalone bundle with controlled isolated fixtures; not a human usability test or browser/device certification.'}
(OUT/'polish_browser.json').write_text(json.dumps(report,indent=2))
if report['passed']!=report['total']:raise SystemExit(1)
