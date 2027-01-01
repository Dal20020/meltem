# Gök ve ışık denetimi: telefon kadrajında serbest kamera. t_gok.py ETİKET '[[ad, hava, saat, {env}, bakış azimutu, yüksekliği, açı], ...]'
import sys, json, os
sys.path.insert(0, __import__('os').path.dirname(__import__('os').path.abspath(__file__)))
import shot
from playwright.sync_api import sync_playwright
from PIL import Image
port = shot.serve(); out = sys.argv[1]; C = json.loads(sys.argv[2]); E = os.environ.get; W, H = int(E('EN', 390)), int(E('BOY', 844)); X, Z = float(E('X', 13600)), float(E('Z', -30300)); KN = float(E('RUZ', 12)); YON = float(E('YON', 20))
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', headless=True, args=['--host-resolver-rules=MAP fonts.googleapis.com 127.0.0.1:9, MAP fonts.gstatic.com 127.0.0.1:9', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox', '--no-proxy-server'])
    pg = b.new_context(viewport={'width': W, 'height': H}, device_scale_factor=float(E('DPR', 1)), has_touch=True, is_mobile=True).new_page(); errs = []
    pg.on('pageerror', lambda e: errs.append('PAGEERROR ' + str(e)[:500])); pg.on('console', lambda m: errs.append(m.text[:900]) if m.type == 'error' and 'ERR_' not in m.text else None); pg.add_init_script("window.__manual = true;")
    pg.goto(f'http://127.0.0.1:{port}/index.html'); pg.wait_for_function("window.__sim && (window.__sim.ready || window.__simError)", timeout=240000); print(pg.evaluate("window.__simError||''"), errs[:3])
    pg.evaluate("""([x, z, kn, yon]) => { const G = window.__sim; let t = performance.now(); window.__run = (n, dt = 1/60) => { for (let i = 0; i < n; i++) { t += dt * 1000; G.frame(t); } }; document.body.classList.add('ready', 'playing'); __run(2); G.set.windKn = kn; G.set.windDir = yon; G.start('seyir'); G.apply.wind(true); G.setScale(1); G.jumpTo(x, z, true); const s = G.s; s.autoMain = s.autoJib = s.autoTune = true; for (let i = 0; i < 100; i++) G.ff(0.1); }""", [X, Z, KN, YON])
    ims = []
    for c in C:
        ad, hava, saat, env, az, el, fov = c
        r = pg.evaluate("""([w, tm, env, az, el, fov]) => { const G = __sim, s = G.s; G.set.weather = w; G.set.time = tm; G.apply.weather(true); G.apply.time(true); for (const k in env) { if (k === '_el') G.env._el = G.env.sunEl = env[k]; else if (k === '_az') G.env._az = G.env.sunAz = env[k]; else G.env[k] = env[k]; } G.snap = true; const [x, z] = G.abs(), D = Math.PI / 180;
          for (const q of document.querySelectorAll('#hud, #drawer, #sheet, .hud, #lesson, #toast, #msg')) q.style.visibility = 'hidden';
          if (az !== null) { const a = az * D, e = el * D, d = env._on ? -40 : 13, cx = x - Math.sin(a) * d, cz = z + Math.cos(a) * d, cy = 3.4; G.freeCam = [cx, cy, cz, cx + Math.sin(a) * 50 * Math.cos(e), cy + 50 * Math.sin(e), cz - Math.cos(a) * 50 * Math.cos(e), fov]; } else { G.freeCam = null; G.cam.mode = 'takip'; G.cam.yaw = 0.35; G.cam.pitch = 0.2; G.cam.dist = 17; G.camSnap(); }
          __run(3); G.snap = true; __run(34); for (const k in env) delete G.env[k === '_el' || k === '_az' ? '_' : k]; const m = G.uni ? 0 : 0; return JSON.stringify({ poz: +G.L.exposure.toFixed(2), key: +G.L.keyLum.toFixed(4), amb: +G.L.ambLum.toFixed(4), gece: +G.L.night.toFixed(2) }); }""", [hava, saat, env, az, el, fov])
        pg.screenshot(path=f'/tmp/gok_{out}_{ad}.png', timeout=240000); ims.append(Image.open(f'/tmp/gok_{out}_{ad}.png').convert('RGB').resize((W, H))); print(ad, r, flush=True)
    n = len(ims); k = int(E('SUTUN', min(n, 4))); sh = Image.new('RGB', (k * (W + 4), ((n + k - 1) // k) * (H + 4))); [sh.paste(im, ((i % k) * (W + 4), (i // k) * (H + 4))) for i, im in enumerate(ims)]; sh.save(f'/tmp/gok_{out}.png'); print('hatalar:', errs[:3]); b.close()
