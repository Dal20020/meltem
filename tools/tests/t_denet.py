# Görüntü denetimi: oyuncunun gördüğü gibi (HUD kapalı) sahneler. t_denet.py ETİKET sahne,sahne… [ölçek] [kare]
import sys, os, json, time
sys.path.insert(0, __import__('os').path.dirname(__import__('os').path.abspath(__file__)))
import shot
from playwright.sync_api import sync_playwright
from PIL import Image
port = shot.serve(); TAG = sys.argv[1]; SEC = sys.argv[2].split(','); OLC = float(sys.argv[3]) if len(sys.argv) > 3 else 1.0; KARE = int(sys.argv[4]) if len(sys.argv) > 4 else 16; W, H = 390, 844
# ad: tekne, x, z (null: başlangıç), hava, saat, rüzgâr kn, yön, kamera yaw, pitch, dist, mod, twa
S = {
 'ogle': ('b76', None, 'acik', 'gunduz', 12, 350, 0.5, 0.20, 15, 'takip', 70),
 'ogleden': ('b104', None, 'acik', 'altin', 16, 20, -0.7, 0.16, 20, 'takip', 95),
 'gurup': ('b76', None, 'acik', 'batim', 11, 340, 2.6, 0.14, 16, 'takip', 80),
 'gece': ('b95', None, 'acik', 'gece', 10, 350, 0.6, 0.2, 17, 'takip', 80),
 'kapali': ('b116', None, 'puslu', 'gunduz', 15, 200, 0.7, 0.18, 22, 'takip', 60),
 'firtina': ('b125', None, 'firtina', 'gunduz', 30, 190, 0.6, 0.18, 22, 'takip', 100),
 'guverte': ('b116', None, 'acik', 'gunduz', 12, 350, 0, 0.2, 10, 'dumenci', 60),
 'hydra': ('b86', (-3100, 32300), 'acik', 'gunduz', 11, 20, 0.35, 0.16, 16, 'takip', 160),
 'hydrag': ('b86', (-3100, 32600), 'acik', 'batim', 9, 20, 0.35, 0.16, 16, 'takip', 160),
 'poros': ('b137', (-4900, 15900), 'acik', 'gunduz', 9, 340, -0.5, 0.18, 22, 'takip', 120),
 'egina': ('b152', (-6900, -10300), 'acik', 'gunduz', 12, 350, 0.6, 0.16, 24, 'takip', 95),
 'gecit': ('b76', (2850, 22900), 'acik', 'gunduz', 14, 20, 0.5, 0.18, 15, 'takip', 150),
 'yakin': ('b76', None, 'acik', 'gunduz', 14, 350, 0.9, 0.25, 7, 'takip', 60),
 'dalga': ('b104', (12000, -14000), 'acik', 'gunduz', 22, 10, 1.4, 0.12, 14, 'takip', 90),
 'dumen76': ('b76', None, 'acik', 'gunduz', 12, 350, 0, 0, 0, 'dumenci', 60), 'dumen95': ('b95', None, 'acik', 'altin', 13, 20, 0, 0, 0, 'dumenci', 80), 'dumen86': ('b86', None, 'acik', 'gunduz', 14, 20, 0, 0, 0, 'dumenci', 100),
 'sabah': ('b65', None, 'sisli', 'altin', 6, 350, 0.4, 0.15, 13, 'takip', 90),
}
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', headless=True, args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox', '--disable-background-networking'])
    ctx = b.new_context(viewport={'width': W, 'height': H}, device_scale_factor=2, has_touch=True, is_mobile=True); pg = ctx.new_page(); logs = []; pg.set_default_timeout(600000)
    pg.on('pageerror', lambda e: logs.append('PE ' + str(e)[:400])); pg.add_init_script("window.__manual = true;" + ("window.__tamKubbe = true;" if os.environ.get("TAM") else ""))
    pg.route('https://cdn.jsdelivr.net/**', lambda r: r.fulfill(path=os.path.join(shot.THREE_DIR, r.request.url.split('/')[-1]), content_type='application/javascript', headers={'Access-Control-Allow-Origin':'*'})); pg.route('https://fonts.*/**', lambda r: r.abort()); pg.route('https://*.open-meteo.com/**', lambda r: r.abort())
    if os.environ.get('YESIL'):      # mevsim denemesi: canlı kip açılmadan otun yeşilliği
        src = open(shot.ROOT + '/js/main.js').read(); a = 'G.canli.yesil() : 0;'; assert src.count(a) == 1; src = src.replace(a, 'G.canli.yesil() : ' + os.environ['YESIL'] + ';'); pg.route('**/js/main.js*', lambda r: r.fulfill(body=src, content_type='application/javascript'))
    pg.goto(f'http://127.0.0.1:{port}/index.html'); pg.wait_for_function("window.__sim && (window.__sim.ready || window.__simError)"); print(pg.evaluate("window.__simError||''"), logs[:4]); I = []
    pg.evaluate("() => { let t = performance.now(); window.__run = (n) => { for (let i = 0; i < n; i++) { t += 33; __sim.frame(t); } }; document.body.classList.add('ready'); __run(1); document.getElementById('hud').style.visibility = 'hidden'; }")
    print(pg.evaluate("JSON.stringify([Object.keys(__sim.HAVA || {}), Object.keys(__sim.SAAT || {})])"))
    for ad in SEC:
        t = time.time(); q = S[ad]
        r = pg.evaluate("""([id, yer, hava, saat, kn, yon, yaw, pitch, dist, mod, twa, olc, kare]) => { const G = __sim, s = G.s; G.set.boat = id; G.set.weather = hava; G.set.time = saat; G.set.windKn = kn; G.set.windDir = yon; G.start('seyir'); G.apply.weather(true); G.apply.time(true); G.apply.wind(true); if (yer) { G.jumpTo(yer[0], yer[1], true); } G.setScale(olc); const sg = 1; s.psi = Math.atan2(Math.sin((yon - sg * twa) * Math.PI / 180), Math.cos((yon - sg * twa) * Math.PI / 180)); G.pilot = { twa, side: sg }; s.autoMain = true; const x = s.x, z = s.z; for (let i = 0; i < 260; i++) G.adim(1 / 15); s.x = x; s.z = z; G.cam.mode = mod; G.cam.yaw = yaw; G.cam.pitch = pitch; G.cam.dist = dist; G.cam.heading = s.psi; G.camSnap(); __run(kare); return { kn: (s.sog / 0.5144).toFixed(1), yat: (s.phi * 57.3).toFixed(0), el: G.env.sunEl.toFixed(0), twa: (s.twa * 57.3).toFixed(0) }; }""", [q[0], list(q[1]) if q[1] else None, q[2], q[3], q[4], q[5], q[6], q[7], q[8], q[9], q[10], OLC, KARE])
        f = f'/tmp/dn_{ad}.png'; pg.screenshot(path=f, timeout=240000); I.append(Image.open(f).convert('RGB')); print(ad, json.dumps(r), '%.0f sn' % (time.time() - t), flush=True)
    print(pg.evaluate("JSON.stringify((__sim.shaderErrors||[]).slice(0,2))")[:1500], logs[:5]); b.close()
w = 585; h = 1266; S2 = Image.new('RGB', (w * len(I), h)); [S2.paste(i.resize((w, h), Image.LANCZOS), (k * w, 0)) for k, i in enumerate(I)]; S2.save(f'/tmp/{TAG}.png'); print(S2.size)
