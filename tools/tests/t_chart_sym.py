import sys, json
sys.path.insert(0, __import__('os').path.dirname(__import__('os').path.abspath(__file__)))
import shot
from playwright.sync_api import sync_playwright
from PIL import Image
port = shot.serve()
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', headless=True, args=['--host-resolver-rules=MAP fonts.googleapis.com 127.0.0.1:9, MAP fonts.gstatic.com 127.0.0.1:9', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox', '--no-proxy-server'])
    pg = b.new_context(viewport={'width': 390, 'height': 760}, device_scale_factor=2).new_page()
    pg.add_init_script("window.__manual = true;")
    pg.goto(f'http://127.0.0.1:{port}/index.html'); pg.wait_for_function("window.__sim && (window.__sim.ready || window.__simError)", timeout=240000)
    pg.evaluate("""() => { const G = window.__sim; let t = performance.now(); window.__run = (n, dt = 1/60) => { for (let i = 0; i < n; i++) { t += dt * 1000; G.frame(t); } }; document.body.classList.add('ready'); __run(3); }""")
    pg.click('#start [data-start=seyir]')
    pg.evaluate("() => { const G = __sim; G.track.length = 0; G.jumpTo(-1500, 28000, true); G.track.length = 0; __run(5); document.getElementById('mini').click(); __run(5); }")
    pg.wait_for_timeout(300); pg.click('#chart-all'); pg.evaluate("() => __run(3)"); pg.screenshot(path='sym0.png', timeout=240000)
    for k in range(1, 4):
        pg.click('#chart-me'); pg.wait_for_timeout(80)
        for _ in range(k * 0 + 1): pass
        pg.click('#chart-all'); pg.wait_for_timeout(80)
        for _ in range(k): pg.click('#chart-in'); pg.wait_for_timeout(80)
        # tekneyi merkeze al: haritayı Hydra çevresine kaydır
        pg.evaluate("() => __run(3)"); pg.screenshot(path=f'sym{k}.png', timeout=240000)
    b.close()
ims = [Image.open(f'sym{k}.png') for k in range(4)]; w, h = ims[0].size
s = Image.new('RGB', (w * 4 + 24, h), (40, 40, 40))
for k, im in enumerate(ims): s.paste(im, (k * (w + 8), 0))
s.resize((s.width // 2, s.height // 2), Image.LANCZOS).save('sym_sheet.png')
