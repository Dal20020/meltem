import sys
sys.path.insert(0, '/home/claude/sailtest')
import shot
from playwright.sync_api import sync_playwright
port = shot.serve()
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', headless=True, args=['--host-resolver-rules=MAP fonts.googleapis.com 127.0.0.1:9, MAP fonts.gstatic.com 127.0.0.1:9', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox', '--no-proxy-server'])
    pg = b.new_context(viewport={'width': 844, 'height': 390}, device_scale_factor=2, has_touch=True, is_mobile=True).new_page()
    pg.add_init_script("window.__manual = true;")
    pg.add_style_tag if False else None
    pg.goto(f'http://127.0.0.1:{port}/index.html'); pg.wait_for_function("window.__sim && (window.__sim.ready || window.__simError)", timeout=240000)
    pg.add_style_tag(content=':root { --st: 0px !important; --sb: 21px !important; --sl: 47px !important; --sr: 47px !important; }')
    pg.evaluate("""() => { const G = window.__sim; let t = performance.now(); window.__run = (n, dt = 1/60) => { for (let i = 0; i < n; i++) { t += dt * 1000; G.frame(t); } }; document.body.classList.add('ready'); __run(3); }""")
    pg.click('#start [data-start=seyir]'); pg.evaluate("__sim.setScale(0.5); __run(14)")
    pg.screenshot(path='/home/claude/sailtest/chl_hud.png', timeout=300000)
    pg.evaluate("__sim.chart.open(); __sim.setDest('Hydra'); document.getElementById('chart-all').click(); __run(2)")
    pg.screenshot(path='/home/claude/sailtest/chl_chart.png', timeout=300000)
    r = pg.evaluate("""() => { const W = innerWidth, H = innerHeight, out = []; for (const id of ['chart-x', 'chart-in', 'chart-out', 'chart-me', 'chart-all', 'chart-nav', 'chart-pos']) { const b = document.getElementById(id).getBoundingClientRect(); if (b.left < 47 - 1 || b.right > W - 47 + 1 || b.bottom > H - 21 + 1 || b.top < -1) out.push(id + ':' + [b.left, b.top, b.right, b.bottom].map(Math.round).join(',')); } return out.join(' | ') || 'yok'; }""")
    print('harita: güvenli alan dışına taşan:', r)
    b.close()
from PIL import Image
a, c = Image.open('/home/claude/sailtest/chl_hud.png'), Image.open('/home/claude/sailtest/chl_chart.png')
s = Image.new('RGB', (a.width, a.height * 2 + 8)); s.paste(a, (0, 0)); s.paste(c, (0, a.height + 8)); s.resize((s.width // 2, s.height // 2)).save('/home/claude/sailtest/chl_sheet.png')
