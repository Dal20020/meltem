# Gerçek harita: açılış, hata, arazi görüntüleri (Pire, Egina, Hydra), harita ekranı.
import sys, json, time
sys.path.insert(0, '/home/claude/sailtest')
import shot
from playwright.sync_api import sync_playwright
from PIL import Image
port = shot.serve()
TAG = sys.argv[1] if len(sys.argv) > 1 else 'map'
VIEWS = json.loads(sys.argv[2]) if len(sys.argv) > 2 else None
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', headless=True, args=['--host-resolver-rules=MAP fonts.googleapis.com 127.0.0.1:9, MAP fonts.gstatic.com 127.0.0.1:9', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox', '--no-proxy-server'])
    pg = b.new_context(viewport={'width': 390, 'height': 700}, device_scale_factor=1.5).new_page()
    logs = []
    pg.on('console', lambda m: logs.append(m.type + ': ' + m.text) if m.type in ('error', 'warning') else None)
    pg.on('pageerror', lambda e: logs.append('PAGEERROR: ' + str(e)))
    pg.add_init_script("window.__manual = true; window.__time = '" + (sys.argv[3] if len(sys.argv) > 3 else "gunduz") + "';")
    t0 = time.time()
    pg.goto(f'http://127.0.0.1:{port}/index.html'); pg.wait_for_function("window.__sim && (window.__sim.ready || window.__simError)", timeout=240000)
    print('açılış süresi %.1f s' % (time.time() - t0), 'hata:', pg.evaluate("window.__simError || ''")[:800])
    pg.evaluate("""() => { const G = window.__sim; let t = performance.now(); window.__run = (n, dt = 1/60) => { for (let i = 0; i < n; i++) { t += dt * 1000; G.frame(t); } }; document.body.classList.add('ready'); __run(3); }""")
    print('shader errors:', pg.evaluate("JSON.stringify((__sim.shaderErrors || []).slice(0, 3))")[:1500])
    print('geo', pg.evaluate("""() => { const G = __sim, g = G.geo, a = G.abs(); const pk = g.peaks.map((p) => Math.round(g.height(p[0], p[1]))); return JSON.stringify({ abs: a.map(Math.round), sd: Math.round(g.sd(a[0], a[1])), latlon: G.latlon(), hmax: Math.round(g.hmax), fetch: Math.round(G.sea.fetch), open: Math.round(G.sea.open), hs: +G.waves.hs.toFixed(2), peaks: pk.slice(0, 12), eros: Math.round(g.height(g.peaks.find((p) => p[2] === 588)[0], g.peaks.find((p) => p[2] === 588)[1])), where: G.whereText() }); }"""))
    pg.click('#start [data-start=seyir]')
    pg.evaluate("""() => { const G = __sim, s = G.s; G.setScale(1); G.set.time = (window.__time || 'gunduz'); G.apply.time(true); document.getElementById('hud').style.visibility = 'hidden';
      window.__view = (ax, az, hdgDeg, mode, yaw, pitch, dist, time, weather, wdir, wkn) => { if (time) { G.set.time = time; G.apply.time(true); } if (weather) { G.set.weather = weather; G.apply.weather(true); } if (wkn) { G.set.windDir = wdir; G.set.windKn = wkn; } G.jumpTo(ax, az, true); G.apply.wind(true); if (wkn > 20) { s.L.halyard = 0.85; s.L.reef1 = 1; } G.ff(wkn ? 25 : 0); G.jumpTo(ax, az, true); s.psi = hdgDeg * Math.PI / 180; s.u = 2.5; G.cam.mode = mode || 'takip'; G.cam.heading = s.psi; G.cam.yaw = yaw || 0; G.cam.pitch = pitch === undefined ? 0.12 : pitch; G.cam.dist = dist || 16; __run(2); G.camSnap(); __run(10); return JSON.stringify({ abs: G.abs().map(Math.round), org: [G.org.x, G.org.z], sd: Math.round(G.geo.sd(...G.abs())), hs: +G.waves.hs.toFixed(2), fetch: Math.round(G.sea.fetch) }); }; }""")
    views = VIEWS or [
        ['pire_kuzey', 13400, -30800, 0, 'takip', 0, 0.10, 16],
        ['pire_kus', 13400, -30800, 0, 'kusbakisi', 0, 0.5, 60],
        ['egina_yaklas', 300, -17000, 215, 'takip', 0, 0.08, 16],
        ['hydra_kuzeyden', -3070, 31800, 180, 'takip', 0, 0.08, 16],
        ['hydra_yakin', -3070, 32700, 180, 'dumenci', 0, 0.2, 16],
        ['poros_bogaz', -5200, 16500, 110, 'takip', 0, 0.08, 16],
    ]
    shots = []
    for v in views:
        r = pg.evaluate("(v) => __view(v[1], v[2], v[3], v[4], v[5], v[6], v[7], v[8], v[9], v[10], v[11])", v)
        path = f'/home/claude/sailtest/{TAG}_{v[0]}.png'; pg.screenshot(path=path, timeout=240000); shots.append(path); print(v[0], r)
    print('shader errors:', pg.evaluate("JSON.stringify((__sim.shaderErrors || []).slice(0, 3))")[:1500])
    for l in dict.fromkeys(x[:300] for x in logs): print('LOG', l)
    b.close()
ims = [Image.open(s) for s in shots]; w, h = ims[0].size; n = len(ims); cols = 3; rows = (n + cols - 1) // cols
sheet = Image.new('RGB', (w * cols + 8 * (cols - 1), h * rows + 8 * (rows - 1)), (40, 40, 40))
for k, im in enumerate(ims): sheet.paste(im, ((k % cols) * (w + 8), (k // cols) * (h + 8)))
sheet.resize((sheet.width * 2 // 3, sheet.height * 2 // 3), Image.LANCZOS).save(f'/home/claude/sailtest/{TAG}_sheet.png')
