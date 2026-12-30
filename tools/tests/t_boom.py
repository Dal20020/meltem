import sys
sys.path.insert(0, '/home/claude/sailtest')
import shot
from playwright.sync_api import sync_playwright
from PIL import Image
port = shot.serve()
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', headless=True, args=['--host-resolver-rules=MAP fonts.googleapis.com 127.0.0.1:9, MAP fonts.gstatic.com 127.0.0.1:9', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox', '--no-proxy-server'])
    pg = b.new_context(viewport={'width': 844, 'height': 520}, device_scale_factor=1.5).new_page()
    pg.add_init_script("window.__manual = true;")
    pg.goto(f'http://127.0.0.1:{port}/index.html'); pg.wait_for_function("window.__sim && (window.__sim.ready || window.__simError)", timeout=180000)
    pg.evaluate("""() => { const G = window.__sim; let t = performance.now(); window.__run = (n, dt = 1/60) => { for (let i = 0; i < n; i++) { t += dt * 1000; G.frame(t); } }; document.body.classList.add('ready'); __run(3); }""")
    pg.click('#start [data-start=seyir]')
    pg.evaluate("""() => { const G = __sim, s = G.s; G.setScale(1); G.set.time = 'gunduz'; G.apply.time(true); G.set.windKn = 13; G.apply.wind(true); s.autoTune = false; s.autoMain = true; s.autoJib = true; document.getElementById('hud').style.visibility = 'hidden';
      window.__hold = (twaDeg, secs) => { const D = Math.PI / 180, n = Math.round(secs * 20); for (let i = 0; i < n; i++) { const e = Math.atan2(Math.sin(s.twa - twaDeg * D), Math.cos(s.twa - twaDeg * D)); const omDes = Math.max(-0.4, Math.min(0.4, 1.3 * e)); G.setRudder(Math.max(-1, Math.min(1, 3.5 * (omDes - s.om)))); G.ff(0.05); } };
      window.__cam = (yaw, pitch, dist) => { G.cam.mode = 'takip'; G.cam.yaw = yaw; G.cam.pitch = pitch; G.cam.dist = dist; G.camSnap(); }; }""")
    out = []
    for name, js, cam in [('a_vang0', "__sim.s.L.vang = 0; __hold(-120, 20)", (1.2, 0.06, 9)), ('b_vang80', "__sim.s.L.vang = 0.8; __hold(-120, 12)", (1.2, 0.06, 9)),
                          ('c_full', "__sim.s.L.vang = 0.3; __sim.s.L.outhaul = 0; __sim.s.L.backstay = 0; __sim.s.L.cunningham = 0; __hold(-50, 20)", (0.0, 0.5, 8.5)), ('d_flat', "__sim.s.L.outhaul = 1; __sim.s.L.backstay = 1; __sim.s.L.cunningham = 1; __hold(-50, 12)", (0.0, 0.5, 8.5)),
                          ('e_wr', "__sim.set.windKn = 20; __sim.apply.wind(true); __sim.s.L.cunningham = 0; __sim.s.L.outhaul = 0.6; __sim.s.L.backstay = 0.5; __hold(-50, 14)", (1.75, 0.02, 6.5)), ('f_nowr', "__sim.s.L.cunningham = 1; __hold(-50, 8)", (1.75, 0.02, 6.5))]:
        pg.evaluate(js); pg.evaluate("__cam(%s, %s, %s); __run(12)" % cam)
        pg.screenshot(path=f'/home/claude/sailtest/bm_{name}.png', timeout=180000); out.append(f'/home/claude/sailtest/bm_{name}.png')
        print(name, pg.evaluate("JSON.stringify({lift: +(__sim.s.boomLift * 57.3).toFixed(1), twist: Math.round(__sim.s.twist), depth: +(__sim.s.depthMain * 100).toFixed(1), wr: +__sim.s.wrinkle.toFixed(2), err: (__sim.shaderErrors || []).length})"))
    b.close()
ims = [Image.open(o) for o in out]; w, h = ims[0].size
sheet = Image.new('RGB', (w * 2 + 8, h * 3 + 16), (40, 40, 40))
for k, im in enumerate(ims): sheet.paste(im, ((k % 2) * (w + 8), (k // 2) * (h + 8)))
sheet.resize((sheet.width // 2, sheet.height // 2), Image.LANCZOS).save('/home/claude/sailtest/bm_sheet.png')
