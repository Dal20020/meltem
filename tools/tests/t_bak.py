# Serbest kamerayla kıyı bakışları. Kullanım: t_bak.py ETIKET 'JSON görünümler' [en] [boy] [oran]
# görünüm: [ad, x, z, yükseklik, bakılan x, y, z, görüş açısı, saat, hava]   (x, z mutlak metre)
import sys, json, time
sys.path.insert(0, __import__('os').path.dirname(__import__('os').path.abspath(__file__)))
import shot
from playwright.sync_api import sync_playwright
from PIL import Image
port = shot.serve(); TAG = sys.argv[1]; VIEWS = json.loads(open(sys.argv[2]).read() if sys.argv[2].endswith('.json') else sys.argv[2]); W = int(sys.argv[3]) if len(sys.argv) > 3 else 900; H = int(sys.argv[4]) if len(sys.argv) > 4 else 520; COLS = int(sys.argv[5]) if len(sys.argv) > 5 else 2
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', headless=True, args=['--host-resolver-rules=MAP fonts.googleapis.com 127.0.0.1:9, MAP fonts.gstatic.com 127.0.0.1:9', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox', '--no-proxy-server'])
    pg = b.new_context(viewport={'width': W, 'height': H}, device_scale_factor=1).new_page(); logs = []
    pg.on('console', lambda m: logs.append(m.type + ': ' + m.text) if m.type in ('error', 'warning') else None); pg.on('pageerror', lambda e: logs.append('PAGEERROR: ' + str(e) + ' ' + str(e.stack)[:300]))
    pg.add_init_script("window.__manual = true; window.__time = 'gunduz';")
    t0 = time.time(); pg.goto(f'http://127.0.0.1:{port}/index.html'); 
    for _ in range(240):
        try: ok = pg.evaluate("!!(window.__sim && (window.__sim.ready || window.__simError))")
        except Exception: ok = False
        bad = [l for l in logs if 'PAGEERROR' in l]
        if ok or bad: break
        time.sleep(0.5)
    if bad: print(bad[0][:900]); raise SystemExit(1)
    err = pg.evaluate("window.__simError || ''"); print('açılış %.1f s' % (time.time() - t0), err[:900])
    if err: raise SystemExit(1)
    pg.evaluate("""() => { const G = __sim; let t = performance.now(); window.__run = (n) => { for (let i = 0; i < n; i++) { t += 1000 / 60; G.frame(t); } }; document.body.classList.add('ready'); __run(2); }"""); pg.click('#start [data-start=seyir]')
    pg.evaluate("""() => { const G = __sim; G.setScale(1); document.getElementById('hud').style.visibility = 'hidden'; G.set.time = 'gunduz'; G.apply.time(true); }""")
    shots = []
    for v in VIEWS:
        if isinstance(v, dict):      # hedef enlem/boylam, hedeften bakılan yön (yon: kameranın hedefe göre pusula yönü), kıyıdan uzaklık (uz)
            v = pg.evaluate("""(q) => { const g = __sim.geo, t = g.toLocal(q.lat, q.lon), a = q.yon * Math.PI / 180, ux = Math.sin(a), uz = -Math.cos(a); let d = 0, in_ = g.sd(t[0], t[1]) <= 0; while (d < 9000 && (g.sd(t[0] + ux * d, t[1] + uz * d) <= 0 || !in_)) { if (g.sd(t[0] + ux * d, t[1] + uz * d) <= 0) in_ = true; d += 10; if (!in_ && d > 3000) break; } d += q.uz; const x = t[0] + ux * d, z = t[1] + uz * d; let hx = t[0], hz = t[1]; return [q.ad, x, z, q.y || 3, hx, q.hy !== undefined ? q.hy : Math.max(12, g.base(hx, hz) * 0.55), hz, q.fov || 48, q.saat || null, q.hava || null]; }""", v)
        v = v + [None] * (10 - len(v)); t1 = time.time()
        r = pg.evaluate("""(v) => { const G = __sim; if (v[8]) { G.set.time = v[8]; G.apply.time(true); } else { G.set.time = 'gunduz'; G.apply.time(true); } if (v[9]) { G.set.weather = v[9]; G.apply.weather(true); } else { G.set.weather = 'acik'; G.apply.weather(true); }
          G.freeCam = null; G.jumpTo(v[1] - 90, v[2] + 60, true); G.apply.wind(true); G.freeCam = [v[1], v[3], v[2], v[4], v[5], v[6], v[7] || 48]; __run(1); G.post.resetHistory(); __run(12); return JSON.stringify({ org: [G.org.x, G.org.z], sd: Math.round(G.geo.sd(v[1], v[2])), towns: [G.towns.houses, G.towns.trees], arazi: G.terrain.counts, bitki: G.flora ? G.flora.counts : 0 }); }""", v)
        f = f'/tmp/{TAG}_{v[0]}.png'; pg.screenshot(path=f, timeout=240000); shots.append(f); print(v[0], r, '%.1f s' % (time.time() - t1))
    print('gölgelendirici hataları:', pg.evaluate("JSON.stringify((__sim.shaderErrors || []).slice(0, 3))")[:1800])
    for l in dict.fromkeys(x[:300] for x in logs if 'ReadPixels' not in x and 'CONNECTION_REFUSED' not in x): print('LOG', l)
    b.close()
ims = [Image.open(s) for s in shots]; w, h = ims[0].size; n = len(ims); cols = min(COLS, n); rows = (n + cols - 1) // cols
sheet = Image.new('RGB', (w * cols + 6 * (cols - 1), h * rows + 6 * (rows - 1)), (40, 40, 40))
for k, im in enumerate(ims): sheet.paste(im, ((k % cols) * (w + 6), (k // cols) * (h + 6)))
sheet.save(f'/tmp/{TAG}_sheet.png')
