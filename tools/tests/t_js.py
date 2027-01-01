# Sayfada JS çalıştırır: t_js.py 'x,z' 'ifade'   (önce oraya ışınlanır, 2 kare çizer)
import sys, time
sys.path.insert(0, __import__('os').path.dirname(__import__('os').path.abspath(__file__)))
import shot
from playwright.sync_api import sync_playwright
port = shot.serve(); X, Z = map(float, sys.argv[1].split(',')); src = open(sys.argv[2]).read() if sys.argv[2].endswith('.js') else sys.argv[2]
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', headless=True, args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox', '--no-proxy-server', '--host-resolver-rules=MAP fonts.googleapis.com 127.0.0.1:9, MAP fonts.gstatic.com 127.0.0.1:9'])
    pg = b.new_context(viewport={'width': 480, 'height': 270}, device_scale_factor=1).new_page(); logs = []; pg.on('console', lambda m: logs.append(m.type + ': ' + m.text)); pg.on('pageerror', lambda e: logs.append('PAGEERROR: ' + str(e)))
    pg.add_init_script("window.__manual = true;"); pg.goto(f'http://127.0.0.1:{port}/index.html'); pg.wait_for_function("window.__sim && (window.__sim.ready || window.__simError)", timeout=240000); pg.set_default_timeout(400000)
    pg.evaluate("""([x, z]) => { const G = __sim; let t = performance.now(); window.__run = (n) => { for (let i = 0; i < n; i++) { t += 1000 / 60; G.frame(t); } }; __run(1); G.jumpTo(x, z, true); __run(2); }""", [X, Z])
    print(pg.evaluate(src)); print([l[:300] for l in logs if 'ReadPixels' not in l and 'CONNECTION_REFUSED' not in l][:6]); b.close()
