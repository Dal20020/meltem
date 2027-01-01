# Rıhtım duvarı örülmeyen yerler: neden
import sys, os, json
sys.path.insert(0, __import__('os').path.dirname(__import__('os').path.abspath(__file__)))
import shot
from playwright.sync_api import sync_playwright
port = shot.serve(); logs = []
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', headless=True, args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox', '--disable-background-networking']); pg = b.new_context(viewport={'width': 300, 'height': 200}).new_page(); pg.set_default_timeout(300000)
    pg.add_init_script("window.__manual = true; window.__rih = [];"); pg.on('pageerror', lambda e: logs.append('PE ' + str(e)[:300]))
    src = open(shot.ROOT + '/js/town.js').read(); a = "if (geo.height((ax + bx) / 2, (az + bz) / 2) > 3.2) return;"; f = "function rihtim(B, ox, oz, ax, az, bx, bz) {"
    assert src.count(a) == 1 and src.count(f) == 1; src = src.replace(f, f + " window.__n = (window.__n || 0) + 1;").replace(a, "window.__rih.push([mx, mz, L]); " + a)
    pg.route('**/js/town.js*', lambda r: r.fulfill(body=src, content_type='application/javascript'))
    pg.route('https://cdn.jsdelivr.net/**', lambda r: r.fulfill(path=os.path.join(shot.THREE_DIR, r.request.url.split('/')[-1]), content_type='application/javascript', headers={'Access-Control-Allow-Origin': '*'})); pg.route('https://fonts.*/**', lambda r: r.abort()); pg.route('https://*.open-meteo.com/**', lambda r: r.abort())
    pg.goto(f'http://127.0.0.1:{port}/index.html'); pg.wait_for_function("window.__sim && (window.__sim.ready || window.__simError)")
    print(pg.evaluate("""() => { const G = __sim; let t = performance.now(); for (let i = 0; i < 60; i++) { t += 33; G.frame(t); } return JSON.stringify({ cagri: window.__n, orulen: window.__rih.length }); }""")); print(logs[:3]); b.close()
