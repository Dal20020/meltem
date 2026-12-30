# Fırtınada deniz: dalgalar ve teknenin hareketi ne kadar belli? Art arda kareler + hareket ölçüsü.
import sys, json
sys.path.insert(0, '/home/claude/sailtest')
import shot
from playwright.sync_api import sync_playwright
from PIL import Image
port = shot.serve()
KN = float(sys.argv[1]) if len(sys.argv) > 1 else 26
TAG = sys.argv[2] if len(sys.argv) > 2 else 'st'
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', headless=True, args=['--host-resolver-rules=MAP fonts.googleapis.com 127.0.0.1:9, MAP fonts.gstatic.com 127.0.0.1:9', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox', '--no-proxy-server'])
    pg = b.new_context(viewport={'width': 390, 'height': 700}, device_scale_factor=1.5).new_page()
    pg.add_init_script("window.__manual = true;")
    pg.goto(f'http://127.0.0.1:{port}/index.html'); pg.wait_for_function("window.__sim && (window.__sim.ready || window.__simError)", timeout=180000)
    pg.evaluate("""() => { const G = window.__sim; let t = performance.now(); window.__run = (n, dt = 1/60) => { for (let i = 0; i < n; i++) { t += dt * 1000; G.frame(t); } }; document.body.classList.add('ready'); __run(3); }""")
    pg.click('#start [data-start=seyir]')
    pg.evaluate("""(kn) => { const G = __sim, s = G.s; G.setScale(1); G.set.time = 'gunduz'; G.apply.time(true); G.set.weather = kn >= 24 ? 'firtina' : 'acik'; G.apply.weather(true); G.set.windKn = kn; G.apply.wind(true); s.autoTune = true; s.autoMain = true; s.autoJib = true; document.getElementById('hud').style.visibility = 'hidden';
      if (kn >= 22) { s.L.halyard = 0.85; s.L.reef1 = 1; }
      s.x = G.WORLD.mooring[0] - 900; s.z = G.WORLD.mooring[1] + 900;
      window.__hold = (twaDeg, secs) => { const D = Math.PI / 180, n = Math.round(secs * 20); let mx = { pitch: 0, heave: 0, roll: 0, slam: 0, n: 0, kn: 0, y0: 1e9, y1: -1e9, p0: 1e9, p1: -1e9 };
        for (let i = 0; i < n; i++) { const e = Math.atan2(Math.sin(s.twa - twaDeg * D), Math.cos(s.twa - twaDeg * D)); const omDes = Math.max(-0.4, Math.min(0.4, 1.3 * e)); G.setRudder(Math.max(-1, Math.min(1, 3.5 * (omDes - s.om)))); G.ff(0.05);
          mx.y0 = Math.min(mx.y0, s.y); mx.y1 = Math.max(mx.y1, s.y); mx.p0 = Math.min(mx.p0, s.pitch); mx.p1 = Math.max(mx.p1, s.pitch); mx.slam = Math.max(mx.slam, s.slam); mx.kn += s.sog / 0.5144; mx.n++; }
        return { heave: +(mx.y1 - mx.y0).toFixed(2), pitchDeg: +((mx.p1 - mx.p0) * 57.3).toFixed(1), slam: +mx.slam.toFixed(2), kn: +(mx.kn / mx.n).toFixed(1), heel: Math.round(Math.abs(s.phi) * 57.3), hs: +G.waves.hs.toFixed(2), lamP: +G.waves.lamP.toFixed(0) }; };
      window.__cam = (yaw, pitch, dist) => { G.cam.mode = 'takip'; G.cam.yaw = yaw; G.cam.pitch = pitch; G.cam.dist = dist; G.camSnap(); }; }""", KN)
    print('build', pg.evaluate("JSON.stringify(__hold(-55, 45))"))
    shots = []
    cams = [(0.35, 0.16, 15), (0.35, 0.16, 15), (0.35, 0.16, 15), (1.6, 0.05, 13), (1.6, 0.05, 13), (2.9, 0.1, 10)]
    for i, cam in enumerate(cams):
        r = pg.evaluate("JSON.stringify(__hold(-55, 1.7))")
        pg.evaluate("__cam(%s, %s, %s); __run(8)" % cam)
        path = f'/home/claude/sailtest/{TAG}_{i}.png'; pg.screenshot(path=path, timeout=180000); shots.append(path)
    print('shader errors:', pg.evaluate("JSON.stringify((__sim.shaderErrors || []).slice(0, 2))")[:600])
    print('upwind', pg.evaluate("JSON.stringify(__hold(-55, 20))"))
    print('down', pg.evaluate("JSON.stringify(__hold(-150, 25))"))
    pg.evaluate("__cam(0.5, 0.2, 15); __run(8)"); path = f'/home/claude/sailtest/{TAG}_6.png'; pg.screenshot(path=path, timeout=180000); shots.append(path)
    b.close()
ims = [Image.open(s) for s in shots]; w, h = ims[0].size
sheet = Image.new('RGB', (w * 4 + 24, h * 2 + 8), (40, 40, 40))
for k, im in enumerate(ims): sheet.paste(im, ((k % 4) * (w + 8), (k // 4) * (h + 8)))
sheet.resize((sheet.width // 2, sheet.height // 2), Image.LANCZOS).save(f'/home/claude/sailtest/{TAG}_sheet.png')
