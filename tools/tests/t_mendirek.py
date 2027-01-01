# Mendirekler ve bağlama yerleri: verilen kameralardan görüntü. t_mendirek.py ETİKET ad,ad,…
import sys, os, json, time
sys.path.insert(0, __import__('os').path.dirname(__import__('os').path.abspath(__file__)))
import shot
from playwright.sync_api import sync_playwright
from PIL import Image
port = shot.serve(); TAG = sys.argv[1]; SEC = sys.argv[2].split(',') if len(sys.argv) > 2 else None; W, H = 900, 520
# ad: (saat ya da '', tekne x, z, kamera x, y, z, bakış x, y, z, açı)
KAM = { 'egina_hava': (-6700,-10250, -6850,95,-10120, -6430,0,-10500, 52), 'egina_agiz': (-6700,-10280, -6690,4,-10290, -6500,4,-10440, 50), 'egina_sapel': (-6600,-10380, -6590,5,-10395, -6545,3,-10462, 48), 'egina_ic': (-6440,-10500, -6420,6,-10480, -6470,2,-10590, 55), 'egina_guney': (-6420,-10420, -6420,5,-10425, -6500,1,-10374, 50),
  'hydra_hava': (-3000,33100, -2960,85,32950, -3010,0,33260, 55), 'hydra_mendirek': (-3000,33090, -2985,4,33080, -3070,2,33145, 52), 'hydra_yer': (-2999,33290, -2999,5,33285, -2999,2,33365, 55), 'poros_yer': (-4190,16540, -4180,5,16530, -4190,2,16600, 55), 'zea_yer': (13010,-31590, 13022,6,-31605, 12990,2,-31552, 55), 'poros_hava': (-4250,16450, -4300,90,16350, -4180,0,16620, 55) }
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', headless=True, args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox', '--disable-background-networking'])
    pg = b.new_page(viewport={'width': W, 'height': H}); logs = []; pg.set_default_timeout(400000)
    pg.on('pageerror', lambda e: logs.append('PE ' + str(e)[:400])); pg.add_init_script("window.__manual = true;")
    pg.route('https://cdn.jsdelivr.net/**', lambda r: r.fulfill(path=os.path.join(shot.THREE_DIR, r.request.url.split('/')[-1]), content_type='application/javascript', headers={'Access-Control-Allow-Origin':'*'})); pg.route('https://fonts.*/**', lambda r: r.abort()); pg.route('https://*.open-meteo.com/**', lambda r: r.abort())
    pg.goto(f'http://127.0.0.1:{port}/index.html'); pg.wait_for_function("window.__sim && (window.__sim.ready || window.__simError)"); print(pg.evaluate("window.__simError||''"), logs[:4])
    pg.evaluate("""() => { const G = __sim; let t = performance.now(); window.__run = (n) => { for (let i = 0; i < n; i++) { t += 33; G.frame(t); } }; document.body.classList.add('ready'); __run(1); G.start('seyir'); G.setScale(1); document.getElementById('hud').style.visibility = 'hidden'; G.set.time = 'gunduz'; G.apply.time(true); G.set.weather = 'acik'; G.apply.weather(true); }"""); I = []
    for ad in SEC or KAM:
        if ad not in KAM: continue
        t = time.time(); k = KAM[ad]; pg.evaluate("""([x, z, cx, cy, cz, tx, ty, tz, a]) => { const G = __sim; G.freeCam = null; G.jumpTo(x, z, true); G.s.u = 0; __run(2); G.freeCam = [cx, cy, cz, tx, ty, tz, a]; __run(5); }""", list(k)); f = f'/tmp/mn_{ad}.png'; pg.screenshot(path=f, timeout=240000); I.append(Image.open(f).convert('RGB')); print(ad, '%.0f sn' % (time.time() - t), flush=True)
    print(pg.evaluate("JSON.stringify((__sim.shaderErrors||[]).slice(0,2))")[:1500], logs[:5]); b.close()
c = 2; S = Image.new('RGB', (W * c, H * ((len(I) + c - 1) // c))); [S.paste(i, ((k % c) * W, (k // c) * H)) for k, i in enumerate(I)]; S.save(f'/tmp/{TAG}.png'); print(S.size)
