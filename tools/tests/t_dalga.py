# Baş dalgaya girerken: 26 kn, 1,8 m deniz; serpinti ve köpük (yakın bakış), art arda anlar
import sys, json, time
sys.path.insert(0, __import__('os').path.dirname(__import__('os').path.abspath(__file__)))
import shot
from playwright.sync_api import sync_playwright
from PIL import Image
port = shot.serve(); TAG = sys.argv[1]; YAW = sys.argv[2] if len(sys.argv) > 2 else '2.35'
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', headless=True, args=['--host-resolver-rules=MAP fonts.googleapis.com 127.0.0.1:9, MAP fonts.gstatic.com 127.0.0.1:9', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox', '--no-proxy-server'])
    pg = b.new_context(viewport={'width': 640, 'height': 420}, device_scale_factor=1.5).new_page(); logs = []
    pg.on('pageerror', lambda e: logs.append('PAGEERROR ' + str(e))); pg.add_init_script("window.__manual = true;")
    pg.goto(f'http://127.0.0.1:{port}/index.html'); pg.wait_for_function("window.__sim && (window.__sim.ready || window.__simError)", timeout=120000); print(pg.evaluate("window.__simError||''"))
    pg.evaluate("""() => { const G = __sim; let t = performance.now(); window.__run = (n) => { for (let i = 0; i < n; i++) { t += 1000 / 60; G.frame(t); } }; document.body.classList.add('ready'); __run(2); }"""); pg.click('#start [data-start=seyir]')
    pg.evaluate("""() => { const G = __sim, s = G.s; G.setScale(0.8); document.getElementById('hud').style.visibility = 'hidden'; G.set.time = 'gunduz'; G.apply.time(true); G.set.windKn = 26; G.apply.wind(true); G.jumpTo(6000, 6000, true); s.L.halyard = 0.85; s.L.reef1 = 1; G.ff(20); G.cam.mode = 'takip'; G.cam.yaw = YAW; G.cam.pitch = 0.05; G.cam.dist = 9; __run(1); G.camSnap(); __run(4); }""".replace("YAW", YAW))
    # en sert vuruşu ara
    r = pg.evaluate("""() => { const G = __sim, s = G.s, L = []; let mx = 0; for (let i = 0; i < 60 * 40; i++) { G.ff(1 / 60); L.push([s.basHiz || 0, s.slam, s.guverte || 0, s.pitch * 57.3, s.phi * 57.3, s.y]); } const st = (k) => { const a = L.map((v) => v[k]), m = a.reduce((x, y) => x + y, 0) / a.length; return [Math.min(...a).toFixed(2), m.toFixed(2), Math.max(...a).toFixed(2)]; }; return JSON.stringify({ hs: G.waves.hs, basHiz: st(0), slam: st(1), guverte: st(2), bas: st(3), yatma: st(4), y: st(5), kn: s.sog / 0.5144 }); }"""); print(r)
    ims = []
    for k in range(6):
        q = pg.evaluate("""() => { const G = __sim, s = G.s; let n = 0; while (n < 60 * 12 && !((s.basHiz || 0) > 1.0)) { G.ff(1 / 60); n++; } __run(1); G.camSnap(); __run(13); const o = { hiz: +(s.basHiz || 0).toFixed(2), slam: +s.slam.toFixed(2), n: G.particles.count, pit: +(s.pitch * 57.3).toFixed(1) }; return JSON.stringify(o); }""")
        f = f'/tmp/{TAG}_{k}.png'; pg.screenshot(path=f, timeout=240000); ims.append(Image.open(f).convert('RGB')); print(k, q)
        pg.evaluate("__sim.ff(1.2); __sim.camSnap()")
    print(pg.evaluate("JSON.stringify((__sim.shaderErrors||[]).slice(0,2))")[:900], logs[:3]); b.close()
w, h = ims[0].size; S = Image.new('RGB', (w * 2 + 6, h * 3 + 12)); [S.paste(i, ((k % 2) * (w + 6), (k // 2) * (h + 6))) for k, i in enumerate(ims)]; S.save(f'/tmp/{TAG}_sheet.png'); print(S.size)
