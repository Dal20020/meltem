# Telefon boyutunda (390×844, 2 kat yoğunluk) oyun görüntüleri: takip, dümenci, yakın tekne.
import sys, json, time, os
sys.path.insert(0, __import__('os').path.dirname(__import__('os').path.abspath(__file__)))
import shot
from playwright.sync_api import sync_playwright
from PIL import Image
port = shot.serve(); TAG = sys.argv[1]; SEL = sys.argv[2].split(',') if len(sys.argv) > 2 else None
V = [['takip', 'takip', 0.35, 0.2, 17, 'gunduz'], ['dumenci', 'dumenci', 0, 0.2, 17, 'gunduz'], ['yakin', 'takip', 0.9, 0.25, 7, 'gunduz'], ['kokpit', 'takip', 0.25, 0.55, 6, 'gunduz'], ['pruva', 'takip', 2.7, 0.12, 9, 'gunduz'], ['altin', 'takip', -0.7, 0.10, 14, 'altin'], ['firtina', 'takip', 0.5, 0.12, 15, 'gunduz', 'firtina', 30], ['gece', 'takip', 0.4, 0.15, 14, 'gece']]
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', headless=True, args=['--host-resolver-rules=MAP fonts.googleapis.com 127.0.0.1:9, MAP fonts.gstatic.com 127.0.0.1:9', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox', '--no-proxy-server'])
    pg = b.new_context(viewport={'width': 390, 'height': 780}, device_scale_factor=2, has_touch=True, is_mobile=True).new_page(); logs = []
    pg.on('pageerror', lambda e: logs.append('PAGEERROR ' + str(e))); pg.add_init_script("window.__manual = true;")
    pg.goto(f'http://127.0.0.1:{port}/index.html'); pg.wait_for_function("window.__sim && (window.__sim.ready || window.__simError)", timeout=120000); print(pg.evaluate("window.__simError||''"))
    pg.evaluate("""() => { const G = __sim; let t = performance.now(); window.__run = (n) => { for (let i = 0; i < n; i++) { t += 1000 / 60; G.frame(t); } }; document.body.classList.add('ready'); __run(2); }"""); pg.click('#start [data-start=seyir]')
    pg.evaluate("""() => { const G = __sim; G.setScale(0.67); document.getElementById('hud').style.visibility = 'hidden'; }"""); ims = []
    if os.environ.get('TEKNE'): pg.evaluate("(id) => { __sim.set.boat = id; __sim.changeBoat(id); __run(2); }", os.environ['TEKNE'])
    for v in V:
        if SEL and v[0] not in SEL: continue
        v = v + [None] * (8 - len(v)); t = time.time()
        pg.evaluate("""(v) => { const G = __sim, s = G.s; G.set.time = v[5]; G.apply.time(true); G.set.weather = v[6] || 'acik'; G.apply.weather(true); G.set.windKn = v[7] || 12; G.apply.wind(true); G.jumpTo(13300, -30300, true); if (v[7] > 20) { s.L.halyard = 0.85; s.L.reef1 = 1; } G.ff(v[7] ? 12 : 4); G.cam.mode = v[1]; G.cam.yaw = v[2]; G.cam.pitch = v[3]; G.cam.dist = v[4]; __run(1); G.camSnap(); __run(16); }""", v)
        f = f'/tmp/{TAG}_{v[0]}.png'; pg.screenshot(path=f, timeout=240000); ims.append(Image.open(f)); print(v[0], '%.0f s' % (time.time() - t))
    print(pg.evaluate("JSON.stringify((__sim.shaderErrors||[]).slice(0,2))")[:900], logs[:3]); b.close()
w, h = ims[0].size; S = Image.new('RGB', (w * len(ims), h)); [S.paste(i, (k * w, 0)) for k, i in enumerate(ims)]; S.save(f'/tmp/{TAG}_sheet.png'); print(S.size)
