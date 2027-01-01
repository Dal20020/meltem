# Açılış ekranında tekne seçimi görüntüsü: t_ekran.py b137,b125 [en boy]
import sys, os
sys.path.insert(0, __import__('os').path.dirname(__import__('os').path.abspath(__file__)))
import shot
from playwright.sync_api import sync_playwright
from PIL import Image
port = shot.serve(); ids = sys.argv[1].split(','); W = int(sys.argv[2]) if len(sys.argv) > 2 else 390; H = int(sys.argv[3]) if len(sys.argv) > 3 else 844
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', headless=True, args=['--host-resolver-rules=MAP fonts.googleapis.com 127.0.0.1:9, MAP fonts.gstatic.com 127.0.0.1:9', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox', '--no-proxy-server'])
    pg = b.new_context(viewport={'width': W, 'height': H}, device_scale_factor=2, has_touch=True, is_mobile=True).new_page(); pg.add_init_script("window.__manual = true;"); logs = []; pg.on('pageerror', lambda e: logs.append(str(e)[:300]))
    pg.goto(f'http://127.0.0.1:{port}/index.html'); pg.wait_for_function("window.__sim && (window.__sim.ready || window.__simError)", timeout=120000)
    pg.evaluate("() => { const G = __sim; let t = performance.now(); window.__run = (n) => { for (let i = 0; i < n; i++) { t += 1000 / 60; G.frame(t); } }; document.body.classList.add('ready'); __run(3); G.setScale(0.6); }"); ims = []
    for i in ids:
        pg.evaluate("(id) => { const G = __sim; const k = [...document.querySelectorAll('#st-boat button, #st-boat .chip')].find((e) => e.dataset.v === id); k.click(); __run(8); }", i); f = f'/tmp/ek_{i}.png'; pg.screenshot(path=f, timeout=200000); ims.append(Image.open(f).convert('RGB'))
    print(logs[:3]); b.close()
S = Image.new('RGB', (sum(i.width for i in ims) + 8 * (len(ims) - 1), ims[0].height), (20, 20, 20)); x = 0
for i in ims: S.paste(i, (x, 0)); x += i.width + 8
S = S.resize((S.width // 2, S.height // 2)); S.save('/tmp/ekran.png'); print(S.size)
