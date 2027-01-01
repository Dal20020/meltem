# Bordaya yakından: t_borda.py ETİKET b76,b116 [gunduz|altin] ; env YAN=1 (sancak) -1 (iskele), UZ (m)
import sys, json, os
sys.path.insert(0, __import__('os').path.dirname(__import__('os').path.abspath(__file__)))
import shot
from playwright.sync_api import sync_playwright
from PIL import Image
port = shot.serve(); TAG = sys.argv[1]; SEC = sys.argv[2].split(','); SAAT = sys.argv[3] if len(sys.argv) > 3 else 'gunduz'; E = os.environ.get; L = []
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', headless=True, args=['--host-resolver-rules=MAP fonts.googleapis.com 127.0.0.1:9, MAP fonts.gstatic.com 127.0.0.1:9', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox', '--no-proxy-server'])
    pg = b.new_context(viewport={'width': 844, 'height': 390}, device_scale_factor=float(E('DPR', 2))).new_page(); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)[:400])); pg.on('console', lambda m: errs.append(m.text[:600]) if m.type == 'error' and 'ERR_' not in m.text else None); pg.add_init_script("window.__manual = true;")
    pg.goto(f'http://127.0.0.1:{port}/index.html'); pg.wait_for_function("window.__sim && (window.__sim.ready || window.__simError)", timeout=240000); print(pg.evaluate("window.__simError||''"), errs[:3])
    pg.evaluate("""(sa) => { const G = window.__sim; let t = performance.now(); window.__run = (n, dt = 1/60) => { for (let i = 0; i < n; i++) { t += dt * 1000; G.frame(t); } }; document.body.classList.add('ready', 'playing'); __run(2); G.set.weather = 'acik'; G.set.time = sa; G.set.windKn = 9; G.set.windDir = 20; }""", SAAT)
    for tk in SEC:
        for yn in ([float(E('YAN'))] if E('YAN') else [1, -1]):
            pg.evaluate("""([tk, yn, uz]) => { const G = __sim, s = G.s; G.set.boat = tk; if (G.boat !== tk) G.changeBoat(tk); G.apply.time(true); G.start('seyir'); G.apply.weather(true); G.apply.wind(true); G.jumpTo(5000, -20000, true); for (let i = 0; i < 200; i++) G.adim(1 / 30); for (const el of document.querySelectorAll('#hud, #drawer, #sheet, .hud, #lesson, #toast, #msg')) el.style.visibility = 'hidden'; const kam = () => { const S = Math.sin(s.psi), C = Math.cos(s.psi), O = G.abs(), L = G.BD.spec.boy, P = (x, y, z) => [O[0] + C * x - S * z, y, O[1] + S * x + C * z]; G.freeCam = [...P(yn * (L * 0.17 + uz), 0.95, -L * 0.12), ...P(0, 0.55, -L * 0.16), 44]; }; for (let k = 0; k < 16; k++) { kam(); __run(1, 1 / 240); } }""", [tk, yn, float(E('UZ', 3.4))])
            f = f'/tmp/{TAG}_{tk}_{int(yn)}.png'; pg.screenshot(path=f, timeout=240000); L.append(f)
    print('hatalar:', errs[:3]); b.close()
I = [Image.open(f).convert('RGB') for f in L]; w, h = I[0].size; S = Image.new('RGB', (w, h * len(I)))
for i, m in enumerate(I): S.paste(m, (0, h * i))
S.save(f'/tmp/{TAG}.png'); print('/tmp/' + TAG + '.png', S.size)
