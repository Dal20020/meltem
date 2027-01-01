# Kaba maliyet karşılaştırması (yazılım çizici: yalnızca oran anlamlıdır): yapılar/ağaçlar açık ve kapalıyken kare süresi.
import sys, json, time
sys.path.insert(0, __import__('os').path.dirname(__import__('os').path.abspath(__file__)))
import shot
from playwright.sync_api import sync_playwright
port = shot.serve()
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', headless=True, args=['--host-resolver-rules=MAP fonts.googleapis.com 127.0.0.1:9, MAP fonts.gstatic.com 127.0.0.1:9', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox', '--no-proxy-server'])
    pg = b.new_context(viewport={'width': 390, 'height': 700}, device_scale_factor=1).new_page()
    pg.add_init_script("window.__manual = true;")
    pg.goto(f'http://127.0.0.1:{port}/index.html'); pg.wait_for_function("window.__sim && (window.__sim.ready || window.__simError)", timeout=240000)
    pg.evaluate("""() => { const G = window.__sim; let t = performance.now(); window.__run = (n, dt = 1/60) => { for (let i = 0; i < n; i++) { t += dt * 1000; G.frame(t); } }; document.body.classList.add('ready'); __run(3); }""")
    pg.click('#start [data-start=seyir]')
    for name, ax, az, hdg in (('Pire', 13400, -30800, 340), ('Hydra limanı', -3050, 32950, 180), ('açık deniz', 5000, 5000, 180)):
        r = pg.evaluate("""([ax, az, hdg]) => { const G = __sim, gl = G.renderer ? G.renderer.getContext() : document.querySelector('canvas').getContext('webgl2'); G.setScale(1); G.jumpTo(ax, az, true); G.s.psi = hdg * Math.PI / 180; G.cam.mode = 'takip'; G.cam.heading = G.s.psi; G.cam.yaw = 0; __run(12);
          const time = (n) => { const t0 = performance.now(); __run(n); gl.finish(); return (performance.now() - t0) / n; };
          const out = {}; out.acik = time(10); G.set.feat.inst = false; G.apply.features(); __run(3); out.kapali = time(10); G.set.feat.inst = true; G.apply.features(); __run(3);
          out.ev = G.towns.houses; out.agac = G.towns.trees; out.ucgen = G.towns.tris; return JSON.stringify(out); }""", [ax, az, hdg])
        r = json.loads(r); print('%-13s yapılar açık %.0f ms/kare, kapalı %.0f ms/kare (fark %%%.0f) · %d ev, %d ağaç kümesi, %d üçgen' % (name, r['acik'], r['kapali'], 100 * (r['acik'] / r['kapali'] - 1), r['ev'], r['agac'], r['ucgen']))
    b.close()
