# Ekip ve öteki tekneler oyunda: takip, dümenci, yakından geçen tekne, gece fenerleri. t_filo.py [ETİKET] [görünüşler]
import sys, json, time, os
sys.path.insert(0, __import__('os').path.dirname(__import__('os').path.abspath(__file__)))
import shot
from playwright.sync_api import sync_playwright
from PIL import Image
port = shot.serve(); TAG = sys.argv[1] if len(sys.argv) > 1 else 'filo'; SEL = sys.argv[2].split(',') if len(sys.argv) > 2 else None; W, H = (int(sys.argv[3]), int(sys.argv[4])) if len(sys.argv) > 4 else (390, 780)
# ad, kip, yaw, pitch, uzaklık, zaman, hava, rüzgâr, öteki tekne [no, uzaklık, yön], serbest kamera
V = [['takip', 'takip', 0.35, 0.2, 13, 'gunduz', 'acik', 12, None], ['dumenci', 'dumenci', 0, 0.2, 17, 'gunduz', 'acik', 12, [3, 42, 0.35]], ['asagi', 'dumenci', 0.1, 0.95, 17, 'gunduz', 'acik', 12, None], ['yan', 'takip', 1.5, 0.12, 14, 'gunduz', 'acik', 12, [1, 38, -1.6]], ['gecen', 'takip', 0.3, 0.12, 17, 'altin', 'acik', 14, [6, 34, 0.5]], ['gece', 'takip', 0.3, 0.12, 17, 'gece', 'acik', 12, [4, 40, 0.5]], ['firtina', 'takip', 0.6, 0.14, 14, 'gunduz', 'firtina', 30, [7, 45, 0.4]]]
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', headless=True, args=['--host-resolver-rules=MAP fonts.googleapis.com 127.0.0.1:9, MAP fonts.gstatic.com 127.0.0.1:9', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox', '--no-proxy-server', '--disable-background-networking'])
    pg = b.new_context(viewport={'width': W, 'height': H}, device_scale_factor=2 if W < 600 else 1, has_touch=True, is_mobile=W < 600).new_page(); logs = []
    pg.on('pageerror', lambda e: logs.append('PAGEERROR ' + str(e)[:300])); pg.on('console', lambda m: logs.append(m.type + ': ' + m.text[:300]) if m.type in ('error', 'warning') and 'ERR_' not in m.text and 'GPU stall' not in m.text else None); pg.add_init_script("window.__manual = true;")
    pg.goto(f'http://127.0.0.1:{port}/index.html'); pg.wait_for_function("window.__sim && (window.__sim.ready || window.__simError)", timeout=180000); print(pg.evaluate("window.__simError||''"), logs[:4])
    pg.evaluate("""() => { const G = __sim; let t = performance.now(); window.__run = (n) => { for (let i = 0; i < n; i++) { t += 1000 / 60; G.frame(t); } }; document.body.classList.add('ready'); __run(2); }"""); pg.click('#start [data-start=seyir]')
    pg.evaluate("""() => { const G = __sim; G.setScale(0.67); document.getElementById('hud').style.visibility = 'hidden'; }"""); ims = []
    if os.environ.get('TEKNE'): pg.evaluate("(id) => { __sim.set.boat = id; __sim.changeBoat(id); __run(2); }", os.environ['TEKNE'])
    for v in V:
        if SEL and v[0] not in SEL: continue
        t = time.time()
        r = pg.evaluate("""(v) => { const G = __sim, s = G.s; G.set.time = v[5]; G.apply.time(true); G.set.weather = v[6]; G.apply.weather(true); G.set.windKn = v[7]; G.apply.wind(true); G.jumpTo(13300, -30300, true); if (v[7] > 20) { s.L.halyard = 0.7; s.L.reef2 = 1; s.L.reef1 = 1; }
          const W = G.set.windDir * Math.PI / 180; s.psi = W - 1.1; s.u = 2.6; s.autoMain = s.autoJib = s.autoTune = true; G.cam.mode = v[1]; G.cam.yaw = v[2]; G.cam.pitch = v[3]; G.cam.dist = v[4]; G.ff(9); if (G.ekip) G.ekip.attach(G.model); G.camSnap(); __run(3);
          if (v[8]) { const b = G.world.ai[v[8][0]], a = s.psi + v[8][2]; b.x = s.x + Math.sin(a) * v[8][1]; b.z = s.z - Math.cos(a) * v[8][1]; b.psi = W + 1.75 * b.tack; b.ilk = false; b.leg = 900; } __run(14); const n = G.renderer.info.render; return { uc: n.triangles, ciz: n.calls, crew: +s.crew.toFixed(2), phi: +(s.phi * 57.3).toFixed(1) }; }""", v)
        f = f'/tmp/{TAG}_{v[0]}.png'; pg.screenshot(path=f, timeout=240000); ims.append(Image.open(f).convert('RGB')); print(v[0], r, '%.0f s' % (time.time() - t), flush=True)
    print(pg.evaluate("JSON.stringify((__sim.shaderErrors||[]).slice(0,2))")[:900], list(dict.fromkeys(logs))[:5]); b.close()
w, h = ims[0].size; n = len(ims); c = n if n <= 4 else (n + 1) // 2; S = Image.new('RGB', (w * c, h * ((n + c - 1) // c))); [S.paste(i, ((k % c) * w, (k // c) * h)) for k, i in enumerate(ims)]; S.save(f'/tmp/{TAG}_sheet.png'); print(S.size)
