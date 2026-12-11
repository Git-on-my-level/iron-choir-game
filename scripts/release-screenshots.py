"""Optional captures of actual v0.9 gameplay, not synthetic art or performance evidence.
Managed mode is explicit; snapshots advance real fixed simulation ticks, not elapsed wall time.
"""
import json, os, sys
from datetime import datetime, timezone
from pathlib import Path
from playwright.sync_api import sync_playwright
ROOT = Path(__file__).resolve().parents[1]
report = {'build': json.loads((ROOT/'dist/build.json').read_text()), 'mode': 'managed-artifact-bytes',
          'note': 'Played simulation states; virtual clock used for reproducible screenshots, not FPS measurements.', 'scenes': []}
if sys.argv[1:] and (ROOT/'test-results/screenshots-v09.json').exists():
    previous=json.loads((ROOT/'test-results/screenshots-v09.json').read_text())
    if previous.get('build')==report['build']:
        report['scenes']=[scene for scene in previous['scenes'] if scene['mode'] not in sys.argv[1:]]
with sync_playwright() as p:
    browser = p.chromium.launch(headless=True, executable_path=os.getenv('CHROMIUM') or None,
                               args=['--disable-dev-shm-usage'])
    for mode in (sys.argv[1:] or ['alienfleet', 'salvage', 'reactorrun']):
        context = browser.new_context(viewport={'width': 1600, 'height': 1000}, device_scale_factor=1)
        page = context.new_page()
        errors = []
        page.on('pageerror', lambda error: errors.append(str(error)))
        stamp = datetime(2026, 1, 1, tzinfo=timezone.utc)
        page.clock.install(time=stamp)
        page.clock.pause_at(stamp)
        page.set_content((ROOT/'PLAY.html').read_text(), wait_until='load')
        page.wait_for_function('!!window.ironChoir')
        state = page.evaluate('''mode => {
          const a=ironChoir.app;ironChoir.scenario(mode,42);const w=a.world;
          if(mode==='salvage') {for(let i=0;i<180*30;i++){ironChoir.step(1);if(w.metrics.wreckReleases>0)break;}}
          else ironChoir.step((mode==='alienfleet'?70:42)*30);
          const chosen=w.ships.find(s=>s.team===0&&s.parts.length&&
            (mode==='alienfleet'?s.hull==='seraph':mode==='salvage'?!!s.grapple:s.hull==='umbra'))||w.ships[0];
          ironChoir.select([chosen.id]);document.body.classList.add('hide-fleet','hide-events','hide-intel');
          if(mode==='alienfleet'){const foe=w.ships.find(s=>s.hull==='dominion'&&s.id===s.root);a.view.x=(chosen.x+(foe?.x||6000))/2;a.view.y=(chosen.y+(foe?.y||-4000))/2+900;a.view.zoom=.064;document.body.classList.add('hide-inspector');}
          if(mode==='salvage'){a.view.x=-300;a.view.y=0;a.view.zoom=.050;}
          if(mode==='reactorrun'){a.view.x=-1300;a.view.y=0;a.view.zoom=.064;}
          a.view.sensorWash=false;a.view.traces=mode==='salvage';w.paused=false;a.accumulator=0;a.renderUI(true);
          return {mode,seconds:w.time,selected:chosen.id,metrics:w.metrics,
            selectedTelemetry:chosen.combat,camera:{x:a.view.x,y:a.view.y,zoom:a.view.zoom}};
        }''', mode)
        page.clock.run_for(64)
        page.screenshot(path=str(ROOT/f'test-results/v09-release-{mode}.png'))
        state['pageErrors'] = errors
        report['scenes'].append(state)
        print(mode, state['seconds'], errors, flush=True)
        context.close()
    browser.close()
(ROOT/'test-results/screenshots-v09.json').write_text(json.dumps(report, indent=2)+'\n')
