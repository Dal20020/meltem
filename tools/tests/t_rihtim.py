# Rıhtıma yakından bakış: t_rihtim.py ETİKET yer[:uzaklık[:yan[:yükseklik[:açı]]]],… [saat] [hava]
import sys, os, json, time
sys.path.insert(0, __import__('os').path.dirname(__import__('os').path.abspath(__file__)))
import shot
from playwright.sync_api import sync_playwright
from PIL import Image
port = shot.serve(); TAG = sys.argv[1]; SEC = sys.argv[2].split(','); SAAT = next((a for a in sys.argv[3:] if a in ('gunduz', 'altin', 'batim', 'gece')), 'gunduz'); HAVA = next((a for a in sys.argv[3:] if a in ('acik', 'puslu', 'firtina', 'sisli')), 'acik'); W, H = int(os.environ.get('EN', 600)), int(os.environ.get('BOY', 440)); I = []; logs = []; KARE = int(os.environ.get('KARE', 14))
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', headless=True, args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox', '--disable-background-networking']); pg = b.new_context(viewport={'width': W, 'height': H}, device_scale_factor=float(os.environ.get('DPR', 2)), has_touch=True, is_mobile=True).new_page(); pg.set_default_timeout(600000)
    pg.on('pageerror', lambda e: logs.append('PE ' + str(e)[:500])); pg.on('console', lambda m: logs.append(m.text[:700]) if m.type in ('error', 'warning') and 'ERR_' not in m.text and 'GPU stall' not in m.text and 'Failed to load' not in m.text else None); pg.add_init_script("window.__manual = true;")
    pg.route('https://cdn.jsdelivr.net/**', lambda r: r.fulfill(path=os.path.join(shot.THREE_DIR, r.request.url.split('/')[-1]), content_type='application/javascript', headers={'Access-Control-Allow-Origin': '*'})); pg.route('https://fonts.*/**', lambda r: r.abort()); pg.route('https://*.open-meteo.com/**', lambda r: r.abort())
    pg.goto(f'http://127.0.0.1:{port}/index.html'); pg.wait_for_function("window.__sim && (window.__sim.ready || window.__simError)"); print(pg.evaluate("window.__simError||''"), logs[:4])
    for q in SEC:
        t0 = time.time(); a = q.split(':'); ad = a[0]; uz, yan, yuk, fov = [float(a[i]) if len(a) > i and a[i] else d for i, d in ((1, 26), (2, 0), (3, 2.6), (4, 46))]
        r = pg.evaluate("""async ([ad, uz, yan, yuk, fov, saat, hava, kare]) => { const G = __sim, M = await import('/js/mendirek.js'), Y = M.YERLER[ad]; if (!Y) return Object.keys(M.YERLER); let t = performance.now(); G.set.weather = hava; G.set.time = saat; G.set.windKn = 8; G.start('seyir'); G.apply.weather(true); G.apply.time(true); G.apply.wind(true); G.jumpTo(Y.x + Y.nx * 220, Y.z + Y.nz * 220, true); G.setScale(1.3); document.body.classList.add('ready', 'playing'); const h = document.getElementById('hud'); if (h) h.style.visibility = 'hidden';
          const tx = -Y.nz, tz = Y.nx; G.freeCam = [Y.x + Y.nx * uz + tx * yan, yuk, Y.z + Y.nz * uz + tz * yan, Y.x + tx * yan, 1.6, Y.z + tz * yan, fov]; for (let i = 0; i < kare; i++) { t += 33; G.frame(t); } const T = G.towns.sokak.TUR; return JSON.stringify(Object.fromEntries(Object.keys(T).filter((k) => T[k].n && /^(h_|ayakta|oturan)/.test(k)).map((k) => [k, T[k].n]))); }""", [ad, uz, yan, yuk, fov, SAAT, HAVA, KARE])
        for s in ('#drawer', '#sheet', '#toast'): pg.evaluate("(s) => { const e = document.querySelector(s); if (e) e.style.visibility = 'hidden'; }", s)
        f = f'/tmp/rh_{ad}_{len(I)}.png'; pg.screenshot(path=f, timeout=240000); I.append(Image.open(f).convert('RGB')); print(q, str(r)[:400], '%.0f sn' % (time.time() - t0), flush=True)
    print(pg.evaluate("JSON.stringify((__sim.shaderErrors||[]).slice(0,2))")[:1800], list(dict.fromkeys(logs))[:4]); b.close()
w, h = I[0].size; k = min(len(I), 2); S = Image.new('RGB', (w * k, h * ((len(I) + k - 1) // k))); [S.paste(i, (w * (n % k), h * (n // k))) for n, i in enumerate(I)]; S.save(f'/tmp/{TAG}.png'); print(S.size)
