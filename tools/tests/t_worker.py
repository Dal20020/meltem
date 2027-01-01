# Canlı döngüde dalga işçileri: açılıyor mu, kare geliyor mu, gecikme ne, deniz ilerliyor mu?
import sys, json, time
sys.path.insert(0, __import__('os').path.dirname(__import__('os').path.abspath(__file__)))
import shot
from playwright.sync_api import sync_playwright
port = shot.serve()
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', headless=True, args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
    pg = b.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=1, has_touch=True, is_mobile=True).new_page(); errs = []
    pg.on('pageerror', lambda e: errs.append('PAGEERR ' + str(e)[:300])); pg.on('console', lambda m: errs.append(m.text[:300]) if m.type in ('error', 'warning') and 'ERR_' not in m.text else None)
    pg.goto(f'http://127.0.0.1:{port}/index.html' + (sys.argv[1] if len(sys.argv) > 1 else '')); pg.wait_for_function("window.__sim && (window.__sim.ready || window.__simError)", timeout=240000)
    pg.evaluate("""() => { const G = __sim, W = G.waves, u = W.update; window.__wt = { n: 0, sum: 0, max: 0 };
      W.update = function (dt, t, s) { const t0 = performance.now(); u.call(W, dt, t, s); const d = performance.now() - t0; __wt.n++; __wt.sum += d; if (d > __wt.max) __wt.max = d; }; }""")
    out = []
    for k in range(4):
        time.sleep(6)
        out.append(pg.evaluate("""() => { const G = __sim, W = G.waves, i = W.info(), r = { info: i, hs: +W.hs.toFixed(2), capMss: +W.capMss.toFixed(4), simT: +G.simT.toFixed(2), fps: +G.fps.toFixed(1), h: +W.height(10, 20).toFixed(3),
            wake: W.wakeInfo && W.wakeInfo(), upd: __wt.n ? +(__wt.sum / __wt.n).toFixed(3) : 0, updMax: +__wt.max.toFixed(2), n: __wt.n, p3: G.stats.p3, st: G.adaptState() }; __wt.n = 0; __wt.sum = 0; __wt.max = 0; return JSON.stringify(r); }"""))
        print(out[-1][:520])
    print('hatalar:', errs[:6]); b.close()
