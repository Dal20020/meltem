# Teknenin iz dalgaları: sakin suda sabit hızla giden tekne, yukarıdan ve arkadan. İz görünüyor mu?
import sys, json
sys.path.insert(0, __import__('os').path.dirname(__import__('os').path.abspath(__file__)))
import shot
from playwright.sync_api import sync_playwright
port = shot.serve()
U = float(sys.argv[1]) if len(sys.argv) > 1 else 3.0
kn = float(sys.argv[2]) if len(sys.argv) > 2 else 3
views = [[0.2, 1.0, 40], [0.5, 0.35, 16], [2.4, 0.3, 16]]
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', headless=True, args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
    pg = b.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=2, has_touch=True, is_mobile=True).new_page(); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)[:300]))
    pg.add_init_script("window.__manual = true;")
    pg.goto(f'http://127.0.0.1:{port}/index.html' + (sys.argv[3] if len(sys.argv) > 3 else '')); pg.wait_for_function("window.__sim && (window.__sim.ready || window.__simError)", timeout=240000)
    r = pg.evaluate("""([U, kn]) => { const G = __sim, s = G.s; let t = performance.now(); window.__run = (n, dt = 1/60) => { for (let i = 0; i < n; i++) { t += dt * 1000; s.u = U; s.v = 0; s.om = 0; s.psi = 1.9; G.frame(t); } };
      document.body.classList.add('ready'); document.querySelector('#st-go') && document.querySelector('#st-go').click();
      G.set.weather = 'acik'; G.set.time = 'gunduz'; G.set.windKn = kn; G.set.windDir = 20; G.apply.weather(true); G.apply.time(true); G.apply.wind(true); G.jumpTo(9000, -20000, true); G.setScale(0.67);
      for (const el of document.querySelectorAll('#hud, #drawer, #sheet, .hud, #lesson, #toast, #msg')) el.style.visibility = 'hidden';
      for (let i = 0; i < 1500; i++) { s.u = U; s.v = 0; s.om = 0; s.psi = 1.9; G.ff(1 / 60); }
      __run(4); return JSON.stringify({ wake: G.waves.wakeInfo(), kn: +(s.sog / 0.5144).toFixed(1), hs: +G.waves.hs.toFixed(2) }); }""", [U, kn])
    print(r)
    for k, v in enumerate(views):
        pg.evaluate("""(v) => { const G = __sim, s = G.s; G.cam.mode = 'takip'; G.cam.heading = s.psi; G.cam.yaw = v[0]; G.cam.pitch = v[1]; G.cam.dist = v[2]; __run(2); G.camSnap(); __run(24); }""", v)
        pg.screenshot(path=f'/tmp/wv_{k}.png', timeout=240000)
    print('hatalar:', errs[:3]); b.close()
