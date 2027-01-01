# Açılış ekranı ve menülerin görüntüsü: t_acilis.py ETİKET [tekne,tekne] 
import sys, os, json, time
sys.path.insert(0, __import__('os').path.dirname(__import__('os').path.abspath(__file__)))
import shot
from playwright.sync_api import sync_playwright
from PIL import Image
port = shot.serve(); TAG = sys.argv[1]; TEK = (sys.argv[2] if len(sys.argv) > 2 else 'b76').split(','); I = []; logs = []
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', headless=True, args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox', '--disable-background-networking']); pg = b.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=2, has_touch=True, is_mobile=True).new_page(); pg.set_default_timeout(600000)
    pg.on('pageerror', lambda e: logs.append('PE ' + str(e)[:500])); pg.add_init_script("window.__manual = true; window.__tamKubbe = true;")
    pg.route('https://cdn.jsdelivr.net/**', lambda r: r.fulfill(path=os.path.join(shot.THREE_DIR, r.request.url.split('/')[-1]), content_type='application/javascript', headers={'Access-Control-Allow-Origin': '*'})); pg.route('https://fonts.*/**', lambda r: r.abort()); pg.route('https://*.open-meteo.com/**', lambda r: r.abort())
    pg.goto(f'http://127.0.0.1:{port}/index.html'); pg.wait_for_function("window.__sim && (window.__sim.ready || window.__simError)"); print(pg.evaluate("window.__simError||''"), logs[:4])
    for t in TEK:
        t0 = time.time(); pg.evaluate("""(t) => { const G = __sim; document.body.classList.add('ready'); if (G.set.boat !== t && G.sec) G.sec(t); G.setScale(1.4); let q = performance.now(); for (let i = 0; i < 16; i++) { q += 33; G.frame(q); } }""", t); f = f'/tmp/ac_{t}.png'; pg.screenshot(path=f, timeout=240000); I.append(Image.open(f).convert('RGB')); print(t, '%.0f sn' % (time.time() - t0), flush=True)
    print(pg.evaluate("JSON.stringify((__sim.shaderErrors||[]).slice(0,2))")[:1500], logs[:4]); b.close()
w, h = 585, 1266; S = Image.new('RGB', (w * len(I), h)); [S.paste(i.resize((w, h), Image.LANCZOS), (w * k, 0)) for k, i in enumerate(I)]; S.save(f'/tmp/{TAG}.png'); print(S.size)
