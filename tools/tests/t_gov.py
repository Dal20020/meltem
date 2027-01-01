# İç çözünürlük denetimi: kare hızı tam tutuyorsa yükseliyor, yükselişten sonra düşerse geri alıp tavanı hatırlıyor mu?
import sys, json
sys.path.insert(0, __import__('os').path.dirname(__import__('os').path.abspath(__file__)))
import shot
from playwright.sync_api import sync_playwright
port = shot.serve()
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', headless=True, args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
    pg = b.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=3).new_page()
    pg.add_init_script("window.__manual = true;")
    pg.goto(f'http://127.0.0.1:{port}/index.html'); pg.wait_for_function("window.__sim && (window.__sim.ready || window.__simError)", timeout=240000)
    r = pg.evaluate("""() => { const G = __sim, out = [], st = () => { const a = G.adaptState(); return a.dynScale + '@' + a.q + (a.boostCeil < 9 ? ' tavan ' + a.boostCeil : ''); };
      out.push('başlangıç ' + st() + ' ' + G.stats.res);
      for (let i = 0; i < 40; i++) G.adapt(60); out.push('40 sn 60 kare: ' + st() + ' ' + G.stats.res);
      G.adapt(55.5); out.push('yükselişten hemen sonra 55,5: ' + st());
      for (let i = 0; i < 30; i++) G.adapt(60); out.push('30 sn daha 60: ' + st());
      for (let i = 0; i < 3; i++) G.adapt(36); out.push('3 sn 36 kare: ' + st());
      for (let i = 0; i < 3; i++) G.adapt(36); out.push('3 sn daha 36: ' + st());
      for (let i = 0; i < 60; i++) G.adapt(60); out.push('60 sn 60: ' + st() + ' ' + G.stats.res);
      return out; }""")
    print('\n'.join(r)); b.close()
