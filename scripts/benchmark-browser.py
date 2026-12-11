"""Optional renderer + live-play sample, not the fast gate and not a device certification.
Uses real wall time, not Playwright's virtual clock. Explicit managed mode is recorded.
"""
from pathlib import Path
import os, json, time, platform, threading
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[1]; OUT=ROOT/'test-results'
MODE=os.getenv('IC_BROWSER_MODE','navigation')
if MODE not in ('navigation','managed'): raise SystemExit('Invalid IC_BROWSER_MODE')
class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*args): pass
server=ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=str(ROOT)))
threading.Thread(target=server.serve_forever,daemon=True).start()
SPEED=float(os.getenv('IC_BENCH_SPEED','1'))
if SPEED not in (1,2,4,10): raise SystemExit('Speed must be 1, 2, 4 or 10')
report={'requestedSpeed':SPEED,'build':json.loads((ROOT/'dist/build.json').read_text()),'browserMode':MODE,'resolution':[1440,960],'deviceScaleFactor':1,'scenes':[],'note':'Short headless browser sample in a shared Linux runner, not display-device performance certification. Render CPU, rAF interval, and simulation/wall-time progress are distinct. Managed mode injects identical standalone HTML bytes and does not certify file/HTTP navigation.'}
try:
    with sync_playwright() as p:
        browser=p.chromium.launch(headless=True,executable_path=os.getenv('CHROMIUM') or None,args=['--disable-dev-shm-usage'])
        report['browserVersion']=browser.version
        for mode in os.getenv('IC_BENCH_SCENES','reactorrun,carrier,salvage,endless').split(','):
            ctx=browser.new_context(viewport={'width':1440,'height':960},device_scale_factor=1)
            pg=ctx.new_page(); errors=[]; pg.on('pageerror',lambda e:errors.append(str(e)))
            if MODE=='managed': pg.set_content((ROOT/'PLAY.html').read_text(),wait_until='load')
            else: pg.goto(f'http://127.0.0.1:{server.server_port}/PLAY.html',wait_until='load')
            pg.wait_for_function('!!window.ironChoir')
            warmup=int(os.getenv('IC_BENCH_WARMUP',str(120 if mode=='trench' else 60 if mode=='metropolis' else 20)))
            pg.evaluate('([mode,ticks])=>{ironChoir.scenario(mode,42);ironChoir.step(ticks);}',[mode,warmup*30])
            pg.wait_for_timeout(150)
            result=pg.evaluate('''(requestedSpeed)=>new Promise(resolve=>{
              const a=ironChoir.app, draws=[], frames=[];
              const original=a.renderer.render;
              a.renderer.render=function(...args){const t=performance.now();try{return original.apply(this,args);}finally{draws.push(performance.now()-t);}};
              const started=performance.now(), sim=a.world.time;let last=started,n=0;
              a.world.speed=requestedSpeed;a.world.paused=false;a.accumulator=0;
              function finish(){a.world.paused=true;a.renderer.render=original;
                const stats=xs=>{const s=[...xs].sort((a,b)=>a-b);const q=p=>s[Math.floor((s.length-1)*p)]||0;return{count:s.length,mean:xs.reduce((a,b)=>a+b,0)/Math.max(1,xs.length),p50:q(.5),p95:q(.95),p99:q(.99),max:s.at(-1)||0}};
                resolve({wallSeconds:(performance.now()-started)/1000,simulatedSeconds:a.world.time-sim,renderCpuMs:stats(draws),frameIntervalMs:stats(frames),bodies:a.world.ships.length,parts:a.world.ships.reduce((n,s)=>n+s.parts.length,0),projectiles:a.world.projectiles.length,metrics:a.world.metrics,runtimeErrors:a.runtimeErrors});
              }
              function tick(t){frames.push(t-last);last=t;if(++n>=150||performance.now()-started>15000)finish();else requestAnimationFrame(tick);}
              requestAnimationFrame(tick);
            })''', SPEED)
            result.update(mode=mode,seed=42,initialWarmupSeconds=warmup,pageErrors=errors)
            report['scenes'].append(result)
            pg.screenshot(path=str(OUT/f'v09-live-{mode}.png'))
            print(mode,json.dumps(result),flush=True)
            ctx.close()
        browser.close()
finally:
    server.shutdown()
    (OUT/os.getenv('IC_BENCH_OUTPUT','browser-benchmark.json')).write_text(json.dumps(report,indent=2)+'\n')
