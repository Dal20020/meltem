# Serpintinin akışı: baş dalgaya girerken gerçek karelerle (parçacıklar da ilerler) art arda dört an.
import sys, json, time
sys.path.insert(0, __import__('os').path.dirname(__import__('os').path.abspath(__file__)))
import shot
from playwright.sync_api import sync_playwright
from PIL import Image
port = shot.serve(); TAG = sys.argv[1]; YAW = sys.argv[2] if len(sys.argv) > 2 else '-2.5'; KN = sys.argv[3] if len(sys.argv) > 3 else '26'; HAVA = sys.argv[4] if len(sys.argv) > 4 else 'acik'; DIST = sys.argv[5] if len(sys.argv) > 5 else '9'
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', headless=True, args=['--host-resolver-rules=MAP fonts.googleapis.com 127.0.0.1:9, MAP fonts.gstatic.com 127.0.0.1:9', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox', '--no-proxy-server'])
    pg = b.new_context(viewport={'width': 640, 'height': 420}, device_scale_factor=1.5).new_page(); logs = []
    pg.on('pageerror', lambda e: logs.append('PAGEERROR ' + str(e))); pg.add_init_script("window.__manual = true;")
    pg.goto(f'http://127.0.0.1:{port}/index.html'); pg.wait_for_function("window.__sim && (window.__sim.ready || window.__simError)", timeout=120000); print(pg.evaluate("window.__simError||''"))
    pg.evaluate("""() => { const G = __sim; let t = performance.now(); window.__run = (n) => { for (let i = 0; i < n; i++) { t += 1000 / 60; G.frame(t); } }; document.body.classList.add('ready'); __run(2); }"""); pg.click('#start [data-start=seyir]')
    pg.evaluate("""([yaw, kn, hava, dist]) => { const G = __sim, s = G.s; G.setScale(0.8); document.getElementById('hud').style.visibility = 'hidden'; G.set.time = 'gunduz'; G.apply.time(true); G.set.weather = hava; G.apply.weather(true); G.set.windKn = +kn; G.apply.wind(true); G.jumpTo(6000, 6000, true); if (+kn > 20) { s.L.halyard = 0.85; s.L.reef1 = 1; } G.ff(20); G.cam.mode = 'takip'; G.cam.yaw = +yaw; G.cam.pitch = 0.04; G.cam.dist = +dist; }""", [YAW, KN, HAVA, DIST])
    ims = []
    print(pg.evaluate("""() => { const G = __sim, s = G.s; let n = 0; while (n < 60 * 30 && !((s.basHiz || 0) > 1.5 && s.pitch < -0.02)) { G.ff(1 / 60); n++; } __run(1); G.camSnap(); return n + ' ' + s.basHiz.toFixed(2) + ' ' + s.slam.toFixed(2); }"""))
    for k in range(6):
        t = time.time(); q = pg.evaluate("""() => { __run(7); const s = __sim.s; return JSON.stringify({ hiz: +s.basHiz.toFixed(2), slam: +s.slam.toFixed(2), n: __sim.particles.count, gem: +s.guverte.toFixed(2) }); }""")
        f = f'/tmp/{TAG}_{k}.png'; pg.screenshot(path=f, timeout=240000); ims.append(Image.open(f).convert('RGB')); print(k, q, '%.0f s' % (time.time() - t))
    print(pg.evaluate("JSON.stringify((__sim.shaderErrors||[]).slice(0,2))")[:900], logs[:3]); b.close()
w, h = ims[0].size; S = Image.new('RGB', (w * 2 + 6, h * 3 + 12)); [S.paste(i, ((k % 2) * (w + 6), (k // 2) * (h + 6))) for k, i in enumerate(ims)]; S.save(f'/tmp/{TAG}_sheet.png'); print(S.size)
