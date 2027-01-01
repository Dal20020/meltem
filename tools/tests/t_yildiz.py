# Yıldızlı gök: t_yildiz.py ETİKET az:el:açı[:saat],… [yer x:z]     Kutup Yıldızı'nın ve gezegenlerin yeri de yazılır
import sys, os, json
sys.path.insert(0, __import__('os').path.dirname(__import__('os').path.abspath(__file__)))
import shot
from playwright.sync_api import sync_playwright
from PIL import Image
port = shot.serve(); TAG = sys.argv[1]; SEC = [list(map(float, q.split(':'))) for q in sys.argv[2].split(',')]; YER = list(map(float, (sys.argv[3] if len(sys.argv) > 3 else '-3000:29500').split(':'))); logs = []; I = []; W, H = int(os.environ.get('EN', 480)), int(os.environ.get('BOY', 760))
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', headless=True, args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox', '--disable-background-networking']); pg = b.new_context(viewport={'width': W, 'height': H}, device_scale_factor=float(os.environ.get('DPR', 1.5)), has_touch=True, is_mobile=True).new_page(); pg.set_default_timeout(300000)
    pg.on('pageerror', lambda e: logs.append('PE ' + str(e)[:500])); pg.on('console', lambda m: logs.append(m.text[:900]) if m.type in ('error', 'warning') and 'ERR_' not in m.text and 'GPU stall' not in m.text and 'Failed to load' not in m.text else None); pg.add_init_script("window.__manual = true;")
    pg.route('https://cdn.jsdelivr.net/**', lambda r: r.fulfill(path=os.path.join(shot.THREE_DIR, r.request.url.split('/')[-1]), content_type='application/javascript', headers={'Access-Control-Allow-Origin': '*'})); pg.route('https://fonts.*/**', lambda r: r.abort()); pg.route('https://*.open-meteo.com/**', lambda r: r.abort())
    pg.goto(f'http://127.0.0.1:{port}/index.html'); pg.wait_for_function("window.__sim && (window.__sim.ready || window.__simError)"); print(pg.evaluate("window.__simError||''"), logs[:2])
    pg.evaluate("""([x, z]) => { const G = __sim; let t = performance.now(); window.__net = (n, d = 33) => { for (let i = 0; i < n; i++) { t += d; G.frame(t); } }; document.body.classList.add('ready'); __net(1); G.set.weather = 'acik'; G.set.time = 'gece'; G.set.windKn = 7; G.start('seyir'); G.apply.weather(true); G.apply.time(true); G.apply.wind(true); G.setScale(1); document.getElementById('hud').style.visibility = 'hidden'; G.jumpTo(x, z, true); __net(2); }""", YER)
    pg.wait_for_function("window.__sim.yildiz", timeout=20000)
    for q in SEC:
        az, el, fov = q[:3]; sa = q[3] if len(q) > 3 else None
        r = pg.evaluate("""([az, el, fov, sa]) => { const G = __sim, D = Math.PI / 180, [x, z] = G.abs(); if (sa !== null) G.saat = () => sa; G.mevsimle(); const c = [Math.sin(az * D) * Math.cos(el * D), Math.sin(el * D), -Math.cos(az * D) * Math.cos(el * D)]; G.freeCam = [x, 6, z, x + c[0] * 100, 6 + c[1] * 100, z + c[2] * 100, fov]; __net(8);
          const yon = (v) => 'az ' + ((Math.atan2(v[0], -v[2]) / D + 360) % 360).toFixed(1) + ' yük ' + (Math.asin(v[1]) / D).toFixed(1), R = (ra, de) => [Math.cos(de * D) * Math.cos(ra * D), Math.cos(de * D) * Math.sin(ra * D), Math.sin(de * D)];
          return JSON.stringify({ saat: +G.saat().toFixed(2), kutup: yon(G.yildiz.yon(...R(37.95, 89.26))), vega: yon(G.yildiz.yon(...R(279.23, 38.78))), antares: yon(G.yildiz.yon(...R(247.35, -26.43))), gez: G.yildiz.gezegen.map((g) => g.ad + ' ' + g.m.toFixed(1) + ' ' + yon(G.yildiz.yon(...g.n))) }); }""", [az, el, fov, sa])
        pg.screenshot(path=f'/tmp/_yz.png', timeout=240000); I.append(Image.open('/tmp/_yz.png').convert('RGB')); print(q, r, flush=True)
    print(pg.evaluate("JSON.stringify((__sim.shaderErrors||[]).slice(0,2))")[:1800], list(dict.fromkeys(logs))[:3]); b.close()
w, h = I[0].size; S = Image.new('RGB', (w * len(I), h)); [S.paste(i, (w * k, 0)) for k, i in enumerate(I)]; k = min(1, 2400 / S.size[0]); S = S.resize((int(S.size[0] * k), int(h * k)), Image.LANCZOS); S.save(f'/tmp/{TAG}.png'); print(S.size)
