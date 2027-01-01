# Filo görüntüleri: on teknenin her biri aynı yerde, aynı havada; yan, baş omuzluk, kıç ve dümenci görünüşleri. Hata sayımı.
import sys, json, time
sys.path.insert(0, __import__('os').path.dirname(__import__('os').path.abspath(__file__)))
import shot
from playwright.sync_api import sync_playwright
from PIL import Image
port = shot.serve()
which = sys.argv[1] if len(sys.argv) > 1 else 'yan'
import os
STORM = os.environ.get('STORM') == '1'
ids = sys.argv[2].split(',') if len(sys.argv) > 2 else ['b55', 'b65', 'b76', 'b86', 'b95', 'b104', 'b116', 'b125', 'b137', 'b152']
VIEW = {  # yaw, pitch, dist, kamera modu
  'yan': (1.45, 0.06, 13.5, 'takip'), 'bas': (2.45, 0.14, 12.0, 'takip'), 'kic': (0.45, 0.30, 10.5, 'takip'), 'ust': (0.9, 0.95, 15, 'takip'), 'guverte': (2.18, 0.12, 3.3, 'kusbakisi'), 'yakin': (2.0, 0.25, 1.55, 'kusbakisi'), 'basust': (-0.35, -0.42, 2.6, 'kusbakisi'), 'alt': (2.9, -0.62, 2.3, 'kusbakisi'), 'dumen': (0, 0.2, 14, 'dumenci'),
}[which]
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', headless=True, args=['--host-resolver-rules=MAP fonts.googleapis.com 127.0.0.1:9, MAP fonts.gstatic.com 127.0.0.1:9', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox', '--no-proxy-server', '--disable-background-networking'])
    pg = b.new_context(viewport={'width': 760, 'height': 620}, device_scale_factor=1).new_page()
    errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)[:300]))
    pg.on('console', lambda m: errs.append('console: ' + m.text[:300]) if m.type == 'error' and 'ERR_' not in m.text else None)
    pg.add_init_script("window.__manual = true;")
    pg.goto(f'http://127.0.0.1:{port}/index.html'); pg.wait_for_function("window.__sim && (window.__sim.ready || window.__simError)", timeout=240000)
    print('simError:', pg.evaluate("String(window.__simError || '')")[:400])
    pg.evaluate("""() => { const G = window.__sim; let t = performance.now(); window.__run = (n, dt = 1/60) => { for (let i = 0; i < n; i++) { t += dt * 1000; G.frame(t); } }; document.body.classList.add('ready'); document.body.classList.add('playing'); __run(2); }""")
    shots = []
    for bid in ids:
        t0 = time.time()
        r = pg.evaluate("""([id, view, storm, lift]) => { const G = __sim, s = G.s; const t0 = performance.now(); G.set.boat = id; G.set.weather = storm ? 'firtina' : 'acik'; G.set.time = 'gunduz'; G.set.windKn = storm ? 26 : 11; G.set.windDir = storm ? 200 : 20; G.apply.time(true); G.start('seyir'); const tb = performance.now() - t0; G.apply.weather(true); G.apply.wind(true);
          if (storm) { G.jumpTo(8000, 12000, true); s.L.halyard = 0.70; s.L.reef2 = 1; s.L.furl = 0.4; } else G.jumpTo(12600, -30300, true);
          const HD = storm ? 250 : 100; s.psi = HD * Math.PI / 180; s.autoMain = s.autoJib = s.autoTune = true;
          const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
          for (let i = 0; i < (storm ? 700 : 250); i++) { const e = wrap(HD * Math.PI / 180 - s.psi), od = Math.max(-0.4, Math.min(0.4, 1.3 * e)); s.rudderCmd = Math.max(-1, Math.min(1, 3.5 * (od - s.om))); G.ff(0.1); }
          G.setScale(1);
          G.cam.mode = view[3]; G.cam.heading = s.psi; G.cam.yaw = view[0]; G.cam.pitch = view[1]; G.cam.dist = view[2];
          for (const el of document.querySelectorAll('#hud, #drawer, #sheet, .hud, #lesson, #toast, #msg')) el.style.visibility = 'hidden';
          __run(2); G.camSnap(); G.setPhoto(true); G.water.mesh.visible = !lift; if (lift) { s.phi = -0.12; s.pitch = 0; } __run(22); G.setPhoto(false);
          return JSON.stringify({ ms: Math.round(tb), K: +s.K.toFixed(3), kn: +(s.sog / 0.5144).toFixed(1), heel: +(s.phi * 57.3).toFixed(0), y: +s.y.toFixed(2), sh: (G.shaderErrors || []).length }); }""", [bid, list(VIEW), STORM, os.environ.get('LIFT') == '1'])
        path = f'/tmp/fleet_{which}{"_f" if STORM else ""}_{bid}.png'; pg.screenshot(path=path, timeout=240000); shots.append(path)
        print(bid, r, '%.0f s' % (time.time() - t0))
    print('hatalar:', errs[:6])
    b.close()
ims = [Image.open(s).convert('RGB') for s in shots]; w, h = ims[0].size
cols = 2 if len(ims) <= 4 else 3 if len(ims) <= 6 else 5; rows = (len(ims) + cols - 1) // cols
sheet = Image.new('RGB', (w * cols + 4 * (cols - 1), h * rows + 4 * (rows - 1)), (30, 30, 30))
for k, im in enumerate(ims): sheet.paste(im, ((k % cols) * (w + 4), (k // cols) * (h + 4)))
sheet.save(f'/tmp/fleet_{which}{"_f" if STORM else ""}.png')
print('yazıldı', sheet.size)
