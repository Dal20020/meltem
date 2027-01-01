# Aynı an, farklı ayarlar: gürültünün ve lekelerin kaynağını bulmak için (tekne çevresi büyütülür).
import sys, json, time
sys.path.insert(0, __import__('os').path.dirname(__import__('os').path.abspath(__file__)))
import shot
from playwright.sync_api import sync_playwright
from PIL import Image
port = shot.serve(); TAG = sys.argv[1]; V = json.loads(sys.argv[2]); AB = json.loads(sys.argv[3]); BOX = json.loads(sys.argv[4]) if len(sys.argv) > 4 else [180, 900, 640, 1320]; K = float(sys.argv[5]) if len(sys.argv) > 5 else 2
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', headless=True, args=['--host-resolver-rules=MAP fonts.googleapis.com 127.0.0.1:9, MAP fonts.gstatic.com 127.0.0.1:9', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox', '--no-proxy-server'])
    pg = b.new_context(viewport={'width': 390, 'height': 780}, device_scale_factor=2, has_touch=True, is_mobile=True).new_page(); logs = []
    pg.on('pageerror', lambda e: logs.append('PAGEERROR ' + str(e))); pg.add_init_script("window.__manual = true;")
    pg.goto(f'http://127.0.0.1:{port}/index.html'); pg.wait_for_function("window.__sim && (window.__sim.ready || window.__simError)", timeout=120000); print(pg.evaluate("window.__simError||''"))
    pg.evaluate("""() => { const G = __sim; let t = performance.now(); window.__run = (n) => { for (let i = 0; i < n; i++) { t += 1000 / 60; G.frame(t); } }; document.body.classList.add('ready'); __run(2); }"""); pg.click('#start [data-start=seyir]')
    pg.evaluate("""() => { const G = __sim; G.setScale(0.67); document.getElementById('hud').style.visibility = 'hidden'; }"""); ims = []
    v = V + [None] * (8 - len(V))
    pg.evaluate("""(v) => { const G = __sim, s = G.s; G.set.time = v[5]; G.apply.time(true); G.set.weather = v[6] || 'acik'; G.apply.weather(true); G.set.windKn = v[7] || 12; G.apply.wind(true); G.jumpTo(13300, -30300, true); if (v[7] > 20) { s.L.halyard = 0.85; s.L.reef1 = 1; } G.ff(v[7] ? 12 : 4); G.cam.mode = v[1]; G.cam.yaw = v[2]; G.cam.pitch = v[3]; G.cam.dist = v[4]; __run(1); G.camSnap(); __run(6); }""", v)
    for k, js in enumerate(AB):
        t = time.time(); r = pg.evaluate("(js) => { const G = __sim; const r = (0, eval)(js); __run(10); return (r === undefined ? '' : String(r)) + ' poz ' + __sim.renderer && ''; }", js)
        f = f'/tmp/{TAG}_{k}.png'; pg.screenshot(path=f, timeout=240000); im = Image.open(f).convert('RGB').crop(BOX); ims.append(im.resize((int(im.width * K), int(im.height * K)), Image.NEAREST)); print(js, '%.0f s' % (time.time() - t))
    print(pg.evaluate("JSON.stringify((__sim.shaderErrors||[]).slice(0,2))")[:900], logs[:3]); b.close()
w, h = ims[0].size; n = len(ims); c = 2 if n > 1 else 1; r = (n + c - 1) // c; S = Image.new('RGB', (w * c + 6 * (c - 1), h * r + 6 * (r - 1))); [S.paste(i, ((k % c) * (w + 6), (k // c) * (h + 6))) for k, i in enumerate(ims)]; S.save(f'/tmp/{TAG}.png'); print(S.size)
