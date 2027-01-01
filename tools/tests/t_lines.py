# Halat etkilerinin görsel denetimi: baskı boş/kasılı (bumba ucu, burkulma), düz/torbalı yelken, yaka kırışıkları,
# çekilen halatın bildirim satırı ve trim göstergesindeki biçim satırları.
import sys, json
sys.path.insert(0, __import__('os').path.dirname(__import__('os').path.abspath(__file__)))
import shot
from playwright.sync_api import sync_playwright
from PIL import Image
OUT = '/tmp'
port = shot.serve(); logs = []
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', headless=True, args=['--host-resolver-rules=MAP fonts.googleapis.com 127.0.0.1:9, MAP fonts.gstatic.com 127.0.0.1:9', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox', '--no-proxy-server'])
    ctx = b.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=2, has_touch=True, is_mobile=True)
    pg = ctx.new_page()
    pg.add_init_script("window.__manual = true;")
    pg.on('console', lambda m: logs.append(m.type + ': ' + m.text[:300]) if m.type == 'error' and 'fonts.g' not in (m.location.get('url') or '') and 'ERR_CONNECTION_REFUSED' not in m.text else None)
    pg.on('pageerror', lambda e: logs.append('PAGEERROR: ' + str(e)[:400]))
    pg.goto(f'http://127.0.0.1:{port}/index.html')
    pg.wait_for_function("window.__sim && (window.__sim.ready || window.__simError)", timeout=180000)
    pg.evaluate("""() => { const G = window.__sim; let t = performance.now(); window.__run = (n, dt = 1/60) => { for (let i = 0; i < n; i++) { t += dt * 1000; G.frame(t); } }; document.body.classList.add('ready'); __run(3); }""")
    pg.click('#start [data-start=seyir]')
    pg.evaluate("""() => { const G = __sim, s = G.s; G.setScale(1); G.set.time = 'gunduz'; G.apply.time(true); G.set.windKn = 13; G.apply.wind(true); s.autoTune = false; s.autoMain = true; s.autoJib = true;
      window.__hold = (twaDeg, secs) => { const D = Math.PI / 180, n = Math.round(secs * 20); for (let i = 0; i < n; i++) { const e = Math.atan2(Math.sin(s.twa - twaDeg * D), Math.cos(s.twa - twaDeg * D)); const omDes = Math.max(-0.4, Math.min(0.4, 1.3 * e)); G.setRudder(Math.max(-1, Math.min(1, 3.5 * (omDes - s.om)))); G.ff(0.05); } };
      window.__cam = (yaw, pitch, dist) => { G.cam.mode = 'takip'; G.cam.yaw = yaw; G.cam.pitch = pitch; G.cam.dist = dist; G.camSnap(); }; }""")
    shots = []; info = []
    def snap(name, hud=True):
        pg.evaluate("document.getElementById('hud').style.visibility = '%s'; __run(10)" % ('visible' if hud else 'hidden'))
        path = f'{OUT}/ln_{name}.png'; pg.screenshot(path=path, timeout=180000); shots.append(path)
        info.append(name + ' ' + pg.evaluate("JSON.stringify({kn: +(__sim.s.sog / 0.5144).toFixed(2), heel: Math.round(Math.abs(__sim.s.phi) * 57.3), twist: Math.round(__sim.s.twist), opt: Math.round(__sim.s.twistOpt), depth: +(__sim.s.depthMain * 100).toFixed(1), lift: +(__sim.s.boomLift * 57.3).toFixed(1), wr: +__sim.s.wrinkle.toFixed(2), draft: +(__sim.s.draft * 100).toFixed(0), toast: document.getElementById('toast').textContent, trim: document.getElementById('trim').innerText.replace(/\\n/g, ' ')})"))
    # 1-2) apazda baskı boş / kasılı (rüzgâraltı kıçtan bakış)
    pg.evaluate("__sim.s.L.vang = 0; __sim.s.L.outhaul = 0.4; __sim.s.L.backstay = 0.1; __sim.s.L.cunningham = 0; __hold(-105, 22); __cam(2.6, 0.12, 13)")
    snap('1_vang0', False)
    pg.evaluate("__sim.s.L.vang = 0.75; __hold(-105, 14); __cam(2.6, 0.12, 13)")
    snap('2_vang75', False)
    # 3-4) orsada torbalı / düz (kıçtan bakış)
    pg.evaluate("__sim.s.L.vang = 0.3; __sim.s.L.outhaul = 0; __sim.s.L.backstay = 0; __hold(-45, 24); __cam(3.05, 0.2, 11)")
    snap('3_full', False)
    pg.evaluate("__sim.s.L.outhaul = 1; __sim.s.L.backstay = 1; __sim.s.L.cunningham = 1; __hold(-45, 14); __cam(3.05, 0.2, 11)")
    snap('4_flat', False)
    # 5) sert havada kaningam boş: yaka kırışıkları (yakından, rüzgâraltından)
    pg.evaluate("__sim.set.windKn = 20; __sim.apply.wind(true); __sim.s.L.cunningham = 0; __sim.s.L.outhaul = 0.6; __sim.s.L.backstay = 0.5; __hold(-48, 16); __cam(1.9, 0.1, 7.5)")
    snap('5_wrinkle', False)
    # 6) arayüz: çekmece açık, bumba baskısı çekilirken bildirim satırı
    pg.evaluate("__sim.set.windKn = 13; __sim.apply.wind(true); __hold(-105, 12); __cam(2.6, 0.2, 13)")
    pg.evaluate("document.getElementById('hud').style.visibility = 'visible'")
    pg.click('#b-lines'); pg.evaluate("__run(10)")
    box = pg.locator('#drawer .rope[data-line=vang]').bounding_box()
    pg.mouse.move(box['x'] + box['width'] / 2, box['y'] + 40); pg.mouse.down(); pg.mouse.move(box['x'] + box['width'] / 2, box['y'] + 70, steps=4); pg.evaluate("__run(8)")
    snap('6_caption_vang', True)
    pg.mouse.up()
    # 7) camadan halatı mandar yukarıdayken: neden gelmediğini söyler
    box = pg.locator('#drawer .rope[data-line=reef1]').bounding_box()
    pg.mouse.move(box['x'] + box['width'] / 2, box['y'] + 40); pg.mouse.down(); pg.mouse.move(box['x'] + box['width'] / 2, box['y'] + 80, steps=4); pg.evaluate("__run(8)")
    snap('7_caption_reef', True)
    pg.mouse.up()
    b.close()
for i in info: print(i)
ims = [Image.open(s) for s in shots]
w, h = ims[0].size
sheet = Image.new('RGB', (w * 4 + 24, h * 2 + 8), (50, 50, 50))
for k, im in enumerate(ims): sheet.paste(im, ((k % 4) * (w + 8), (k // 4) * (h + 8)))
sheet.resize((sheet.width * 3 // 8, sheet.height * 3 // 8), Image.LANCZOS).save(f'{OUT}/ln_sheet.png')
for l in dict.fromkeys(logs): print('LOG', l)
