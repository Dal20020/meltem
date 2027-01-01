# Görüntü denetimi: oyuncunun gördüğü gibi (HUD kapalı) sahneler. t_denet.py ETİKET sahne,sahne… [ölçek] [kare]
import os, sys, os, json, time
sys.path.insert(0, __import__('os').path.dirname(__import__('os').path.abspath(__file__)))
import shot
from playwright.sync_api import sync_playwright
from PIL import Image
port = shot.serve(); TAG = sys.argv[1]; SEC = sys.argv[2].split(','); OLC = float(sys.argv[3]) if len(sys.argv) > 3 else 1.0; KARE = int(sys.argv[4]) if len(sys.argv) > 4 else 16; W, H = int(os.environ.get('EN', 390)), int(os.environ.get('BOY', 844))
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
 'hydrage': ('b76', (-3100, 32600), 'acik', 'gece', 8, 20, 2.9, 0.16, 14, 'takip', 90),
 'sisli': ('b104', None, 'sisli', 'gunduz', 14, 350, 0.6, 0.15, 18, 'takip', 75),
 'safak': ('b116', (2850, 22900), 'acik', 'altin', 9, 20, -0.9, 0.14, 20, 'takip', 100),
 'lZea': ('b76', (13009.2, -31605.9), 'acik', 'altin', 9, 350, 0.6, 0.2, 15, 'takip', 80, [13063.8, 7.0, -31623.3, 12972.1, 9.0, -31518.2, 52]),
 'lEgina': ('b76', (-6416.9, -10543.0), 'acik', 'altin', 9, 350, 0.6, 0.2, 15, 'takip', 80, [-6429.0, 7.0, -10487.1, -6474.2, 9.0, -10619.0, 52]),
 'lPoros': ('b76', (-4197.7, 16538.7), 'acik', 'gunduz', 9, 350, 0.6, 0.2, 15, 'takip', 80, [-4159.5, 7.0, 16496.0, -4185.3, 9.0, 16633.1, 52]),
 'lHydra': ('b76', (-3003.3, 33303.8), 'acik', 'gunduz', 9, 350, 0.6, 0.2, 15, 'takip', 80, [-2961.2, 7.0, 33265.1, -3000.2, 9.0, 33399.0, 52]),
 'ekran7': ('b76', None, 'acik', 'altin', 11, 350, 0.5, 0.30, 9, 'takip', 60),
 'tel76': ('b76', None, 'acik', 'gunduz', 12, 350, 0, 0.25, 10, 'guverte', 60),
 'tel116': ('b116', None, 'acik', 'altin', 13, 20, 0, 0.25, 10, 'guverte', 75),
 'tel104': ('b104', (-3100, 32600), 'acik', 'gunduz', 14, 20, 0, 0.25, 10, 'guverte', 110),
 'gemi': ('b76', (4000, -20000), 'acik', 'gunduz', 9, 350, 0.15, 0.24, 24, 'takip', 75),
 'gemiust': ('b76', (4000, -20000), 'acik', 'altin', 6, 350, 0.1, 0.24, 24, 'takip', 75, [3990.0, 95.0, -19900.0, 4060.0, 0.0, -20120.0, 60]),
 'simsek': ('b116', None, 'firtina', 'gunduz', 28, 190, 0.5, 0.06, 22, 'takip', 100),
 'sabah': ('b65', None, 'sisli', 'altin', 6, 350, 0.4, 0.15, 13, 'takip', 90),
}
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', headless=True, args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox', '--disable-background-networking'])
    ctx = b.new_context(viewport={'width': W, 'height': H}, device_scale_factor=float(os.environ.get('DPR', 2)), has_touch=True, is_mobile=True); pg = ctx.new_page(); logs = []; pg.set_default_timeout(600000)
    pg.on('pageerror', lambda e: logs.append('PE ' + str(e)[:400])); pg.add_init_script("window.__manual = true; window.__DT = " + os.environ.get('DT', '33') + ";" + ("window.__tamKubbe = true;" if os.environ.get("TAM") else ""))
    pg.route('https://cdn.jsdelivr.net/**', lambda r: r.fulfill(path=os.path.join(shot.THREE_DIR, r.request.url.split('/')[-1]), content_type='application/javascript', headers={'Access-Control-Allow-Origin':'*'})); pg.route('https://fonts.*/**', lambda r: r.abort()); pg.route('https://*.open-meteo.com/**', lambda r: r.abort())
    if os.environ.get('YESIL'):      # mevsim denemesi: canlı kip açılmadan otun yeşilliği
        src = open(shot.ROOT + '/js/main.js').read(); a = 'G.canli.yesil() : 0;'; assert src.count(a) == 1; src = src.replace(a, 'G.canli.yesil() : ' + os.environ['YESIL'] + ';'); pg.route('**/js/main.js*', lambda r: r.fulfill(body=src, content_type='application/javascript'))
    pg.goto(f'http://127.0.0.1:{port}/index.html'); pg.wait_for_function("window.__sim && (window.__sim.ready || window.__simError)"); print(pg.evaluate("window.__simError||''"), logs[:4]); I = []
    pg.evaluate("() => { let t = performance.now(); window.__run = (n) => { for (let i = 0; i < n; i++) { t += __DT; __sim.frame(t); } }; document.body.classList.add('ready'); __run(1); document.getElementById('hud').style.visibility = 'hidden'; }")
    print(pg.evaluate("JSON.stringify([Object.keys(__sim.HAVA || {}), Object.keys(__sim.SAAT || {})])"))
    for ad in SEC:
        t = time.time(); q = S[ad]
        pg.evaluate('(k) => { window.__kamd = k; }', q[11] if len(q) > 11 else None)
        pg.evaluate('(q) => { window.__cak = q; }', ad == 'simsek')
        if ad in ('gemi', 'gemiust'): pg.evaluate('() => { window.__gemiKur = 1; }')
        r = pg.evaluate("""([id, yer, hava, saat, kn, yon, yaw, pitch, dist, mod, twa, olc, kare]) => { const G = __sim, s = G.s; G.set.boat = id; G.set.weather = hava; G.set.time = saat; G.set.windKn = kn; G.set.windDir = yon; G.start('seyir'); G.apply.weather(true); G.apply.time(true); G.apply.wind(true); if (yer) { G.jumpTo(yer[0], yer[1], true); } G.setScale(olc); const sg = 1; s.psi = Math.atan2(Math.sin((yon - sg * twa) * Math.PI / 180), Math.cos((yon - sg * twa) * Math.PI / 180)); G.pilot = { twa, side: sg }; s.autoMain = true; const x = s.x, z = s.z; for (let i = 0; i < 260; i++) G.adim(1 / 15); s.x = x; s.z = z; if (window.__gemiKur && G.gemiler.ozelKoy) { const S = Math.sin(s.psi), C = Math.cos(s.psi), X = s.x + G.org.x, Z = s.z + G.org.z; G.gemiler.ozelKoy([{ tip: 'araba', x: X + S * 190 + C * 60, z: Z - C * 190 + S * 60, psi: s.psi + 1.25, v: 8 }]); for (let i = 0; i < 4; i++) G.adim(1 / 15); } G.cam.mode = mod; G.cam.yaw = yaw; G.cam.pitch = pitch; G.cam.dist = dist; G.cam.heading = s.psi; G.camSnap(); if (id[0] === 'G') void 0; const KAMD = window.__kamd; if (KAMD) G.freeCam = KAMD; else G.freeCam = null; __run(kare); if (window.__cak) { G.env.fog = 0.0012; const V = G.simsek.V; let n = 0; do { G.simsek.cak(G.camera, 3.2, 0.13); } while (!V.inen && n++ < 80); __run(1); console.log('SIMSEK', V.inen, V.sn.toFixed(3), JSON.stringify(V.vurus)); } return { kn: (s.sog / 0.5144).toFixed(1), yat: (s.phi * 57.3).toFixed(0), el: G.env.sunEl.toFixed(0), twa: (s.twa * 57.3).toFixed(0) }; }""", [q[0], list(q[1]) if q[1] else None, q[2], q[3], q[4], q[5], q[6], q[7], q[8], q[9], q[10], OLC, KARE])
        f = f'/tmp/dn_{ad}.png'; pg.screenshot(path=f, timeout=240000); I.append(Image.open(f).convert('RGB')); print(ad, json.dumps(r), '%.0f sn' % (time.time() - t), flush=True)
    print(pg.evaluate("JSON.stringify((__sim.shaderErrors||[]).slice(0,2))")[:1500], logs[:5]); b.close()
w = 585; h = int(585 * H / W); S2 = Image.new('RGB', (w * len(I), h)); [S2.paste(i.resize((w, h), Image.LANCZOS), (k * w, 0)) for k, i in enumerate(I)]; S2.save(f'/tmp/{TAG}.png'); print(S2.size)
