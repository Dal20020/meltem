# Oyuncunun gördüğü kare: dikey telefon, varsayılan takip kamerası. Görüntü kalitesini eleştirel gözle incelemek için.
import sys, json, os
sys.path.insert(0, __import__('os').path.dirname(__import__('os').path.abspath(__file__)))
import shot
from playwright.sync_api import sync_playwright
port = shot.serve()
out = sys.argv[1] if len(sys.argv) > 1 else 'look'
cases = json.loads(sys.argv[2]) if len(sys.argv) > 2 else [['acik', 'gunduz', 12, 20, 9000, -20000, 110, 0.35, 0.2, 17, 'takip']]
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', headless=True, args=['--host-resolver-rules=MAP fonts.googleapis.com 127.0.0.1:9, MAP fonts.gstatic.com 127.0.0.1:9', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox', '--no-proxy-server', '--disable-background-networking'])
    pg = b.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=2, has_touch=True, is_mobile=True).new_page(); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)[:300]))
    pg.add_init_script("window.__manual = true;")
    pg.goto(f'http://127.0.0.1:{port}/index.html'); pg.wait_for_function("window.__sim && (window.__sim.ready || window.__simError)", timeout=240000)
    pg.evaluate("""() => { const G = window.__sim; let t = performance.now(); window.__run = (n, dt = 1/60) => { for (let i = 0; i < n; i++) { t += dt * 1000; G.frame(t); } }; document.body.classList.add('ready'); document.body.classList.add('playing'); __run(2); }""")
    for k, c in enumerate(cases):
        r = pg.evaluate("""(c) => { const G = __sim, s = G.s, [w, tm, kn, wd, x, z, hd, yaw, pitch, dist, mode, boat, scale] = c; G.set.boat = boat || 'b76'; G.set.weather = w; G.set.time = tm; G.set.windKn = kn; G.set.windDir = wd; G.apply.time(true); G.start('seyir'); G.apply.weather(true); G.apply.wind(true);
          G.jumpTo(x, z, true); s.psi = hd * Math.PI / 180; s.autoMain = s.autoJib = s.autoTune = true; const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
          for (let i = 0; i < 300; i++) { const e = wrap(hd * Math.PI / 180 - s.psi), od = Math.max(-0.4, Math.min(0.4, 1.3 * e)); s.rudderCmd = Math.max(-1, Math.min(1, 3.5 * (od - s.om))); G.ff(0.1); }
          G.setScale(scale || 0.67); G.cam.mode = mode; G.cam.heading = s.psi; G.cam.yaw = yaw; G.cam.pitch = pitch; G.cam.dist = dist;
          for (const el of document.querySelectorAll('#hud, #drawer, #sheet, .hud, #lesson, #toast, #msg')) el.style.visibility = 'hidden';
          __run(2); G.camSnap(); __run(40);
          return JSON.stringify({ kn: +(s.sog / 0.5144).toFixed(1), heel: +(s.phi * 57.3).toFixed(0), hs: +G.waves.hs.toFixed(2), st: G.adaptState() }); }""", c)
        path = f'/tmp/{out}_{k}.png'; pg.screenshot(path=path, timeout=240000); print(k, c[:4], r)
    print('hatalar:', errs[:3]); b.close()
