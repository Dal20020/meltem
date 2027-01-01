# Uzak dağlar: t_uzak.py ETİKET "x:z:az:fov,..." [hava] [saat]   (env PUS=0 pusu kapatır, YUK=3 göz yüksekliği, DPR)
import sys, json, os
sys.path.insert(0, __import__('os').path.dirname(__import__('os').path.abspath(__file__)))
import shot
from playwright.sync_api import sync_playwright
from PIL import Image
port = shot.serve(); TAG = sys.argv[1]; SEC = [list(map(float, s.split(':'))) for s in sys.argv[2].split(',')]; HAVA = next((a for a in sys.argv[3:] if a in ('acik', 'puslu', 'sisli', 'firtina')), 'acik'); SAAT = next((a for a in sys.argv[3:] if a in ('gunduz', 'altin', 'batim', 'gece', 'sabah')), 'gunduz'); E = os.environ.get
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', headless=True, args=['--host-resolver-rules=MAP fonts.googleapis.com 127.0.0.1:9, MAP fonts.gstatic.com 127.0.0.1:9', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox', '--no-proxy-server'])
    pg = b.new_context(viewport={'width': 844, 'height': 390}, device_scale_factor=float(E('DPR', 2))).new_page(); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)[:300])); pg.on('console', lambda m: errs.append(m.text[:600]) if m.type == 'error' and 'ERR_' not in m.text else None); pg.add_init_script("window.__manual = true;")
    pg.goto(f'http://127.0.0.1:{port}/index.html'); pg.wait_for_function("window.__sim && (window.__sim.ready || window.__simError)", timeout=240000); print(pg.evaluate("window.__simError||''"), errs[:3])
    pg.evaluate("""([h, sa]) => { const G = window.__sim; let t = performance.now(); window.__run = (n, dt = 1/60) => { for (let i = 0; i < n; i++) { t += dt * 1000; G.frame(t); } }; document.body.classList.add('ready', 'playing'); __run(2); G.set.weather = h; G.set.time = sa; G.set.windKn = 12; G.set.windDir = 20; G.apply.time(true); G.start('seyir'); G.apply.weather(true); G.apply.wind(true); for (const el of document.querySelectorAll('#hud, #drawer, #sheet, .hud, #lesson, #toast, #msg')) el.style.visibility = 'hidden'; }""", [HAVA, SAAT])
    L = []
    for i, q in enumerate(SEC):
        x, z, az, fov = q[:4]
        r = pg.evaluate("""([x, z, az, fov, pus, yuk]) => { const G = __sim; const a = az * Math.PI / 180; G.jumpTo(x - Math.sin(a) * 90, z + Math.cos(a) * 90, true); G.s.psi = a + Math.PI; G.freeCam = [x, yuk, z, x + Math.sin(a) * 1000, yuk + 1000 * Math.tan(fov * 0.18 * Math.PI / 180), z - Math.cos(a) * 1000, fov]; if (pus >= 0) { G.env.haze = G.env._haze = pus * 1e-4; } __run(20, 1 / 60); const L = G.geo.nearest ? '' : ''; return JSON.stringify({ haze: G.env.haze, gunes: [G.env.sunEl, G.env.sunAz].map((v) => Math.round(v)) }); }""", [x, z, az, fov, float(E('PUS', -1)), float(E('YUK', 3))])
        f = f'/tmp/{TAG}_{i}.png'; pg.screenshot(path=f, timeout=240000); L.append(f); print(q, r, flush=True)
    print('hatalar:', errs[:3]); b.close()
I = [Image.open(f).convert('RGB') for f in L]; w, h = I[0].size; S = Image.new('RGB', (w, h * len(I)))
for i, m in enumerate(I): S.paste(m, (0, h * i))
S.save(f'/tmp/{TAG}.png'); print('/tmp/' + TAG + '.png', S.size)
