"""Explicit file/HTTP launch acceptance. Does not replace or relax the normal gate."""
from pathlib import Path
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import hashlib, json, os, threading
from playwright.sync_api import sync_playwright
ROOT = Path(__file__).resolve().parents[1]
class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *args): pass
server = ThreadingHTTPServer(('127.0.0.1', 0), partial(Quiet, directory=str(ROOT)))
threading.Thread(target=server.serve_forever, daemon=True).start()
result = {'artifactHash': hashlib.sha256((ROOT/'PLAY.html').read_bytes()).hexdigest(), 'attempts': []}
try:
    with sync_playwright() as pw:
        browser = pw.chromium.launch(headless=True, executable_path=os.getenv('CHROMIUM') or None, args=['--disable-dev-shm-usage'])
        result['browser'] = browser.version
        for kind, url in [('file', (ROOT/'PLAY.html').as_uri()), ('http', f'http://127.0.0.1:{server.server_port}/dist/index.html')]:
            page=browser.new_page()
            try:
                page.goto(url, wait_until='load', timeout=6000)
                page.wait_for_function('Boolean(window.ironChoir && ironChoir.world)',timeout=6000)
                result['attempts'].append({'transport':kind,'accepted':True})
            except Exception as exc:
                result['attempts'].append({'transport':kind,'accepted':False,'error':str(exc)})
            finally: page.close()
        browser.close()
finally:
    server.shutdown();server.server_close()
    result['accepted']=len(result['attempts'])==2 and all(x['accepted'] for x in result['attempts'])
    (ROOT/'test-results/navigation-acceptance.json').write_text(json.dumps(result,indent=2)+'\n')
    print(json.dumps(result,indent=2))
