# Fırtınada tekneler: aynı deniz, aynı rota. Küçük tekne daha çok savrulmalı, büyük tekne sakin kalmalı.
import sys, json, time
sys.path.insert(0, __import__('os').path.dirname(__import__('os').path.abspath(__file__)))
import shot
from playwright.sync_api import sync_playwright
port = shot.serve()
ids = sys.argv[1].split(',') if len(sys.argv) > 1 else ['b55', 'b76', 'b104', 'b125', 'b152']
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', headless=True, args=['--host-resolver-rules=MAP fonts.googleapis.com 127.0.0.1:9, MAP fonts.gstatic.com 127.0.0.1:9', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox', '--no-proxy-server', '--disable-background-networking'])
    pg = b.new_context(viewport={'width': 390, 'height': 700}, device_scale_factor=1).new_page()
    errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)[:300]))
    pg.add_init_script("window.__manual = true;")
    pg.goto(f'http://127.0.0.1:{port}/index.html'); pg.wait_for_function("window.__sim && (window.__sim.ready || window.__simError)", timeout=240000)
    pg.evaluate("""() => { const G = window.__sim; let t = performance.now(); window.__run = (n, dt = 1/60) => { for (let i = 0; i < n; i++) { t += dt * 1000; G.frame(t); } }; document.body.classList.add('ready'); document.body.classList.add('playing'); G.setScale(0.3); __run(2); }""")
    print('tekne   Hs    hız  yatma(ort/en)  başkıç(ort/en)  dikey ivme  dalma  twa')
    for bid in ids:
        r = pg.evaluate("""(id) => { const G = __sim, s = G.s, D = Math.PI / 180; G.set.boat = id; G.set.weather = 'firtina'; G.set.windKn = 26; G.set.windDir = 200; G.set.time = 'gunduz'; G.start('seyir'); G.apply.weather(true); G.apply.wind(true);
          G.jumpTo(8000, 12000, true); s.autoMain = s.autoJib = s.autoTune = true; s.L.halyard = 0.70; s.L.reef2 = 1; s.L.furl = 0.4;
          const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)), T = 50 * D;
          const steer = () => { const e = wrap(s.twa - T), od = Math.max(-0.4, Math.min(0.4, 1.3 * e)); s.rudderCmd = Math.max(-1, Math.min(1, 3.5 * (od - s.om))); };
          s.psi = wrap(200 * D - T); for (let i = 0; i < 900; i++) { steer(); G.ff(0.1); }
          let v = 0, h = 0, hm = 0, pt = 0, pm = 0, acc = 0, n = 0, slam = 0, py = s.dy, tw = 0;
          for (let i = 0; i < 3600; i++) { steer(); G.ff(1 / 30); v += s.sog; h += Math.abs(s.phi); hm = Math.max(hm, Math.abs(s.phi)); pt += Math.abs(s.pitch); pm = Math.max(pm, Math.abs(s.pitch)); acc += Math.abs(s.dy - py) * 30; py = s.dy; slam += s.slam > 0.25 ? 1 : 0; tw += Math.abs(s.twa); n++; }
          return JSON.stringify({ hs: +G.waves.hs.toFixed(2), kn: +(v / n / 0.5144).toFixed(1), heel: +(h / n / D).toFixed(0), heelMax: +(hm / D).toFixed(0), pitch: +(pt / n / D).toFixed(1), pitchMax: +(pm / D).toFixed(1), acc: +(acc / n).toFixed(2), slam: +(slam / n * 100).toFixed(0), twa: +(tw / n / D).toFixed(0) }); }""", bid)
        d = json.loads(r); print(bid.ljust(6), f"{d['hs']:4.2f}  {d['kn']:4.1f}   {d['heel']:3.0f} / {d['heelMax']:3.0f}      {d['pitch']:4.1f} / {d['pitchMax']:4.1f}      {d['acc']:5.2f}     %{d['slam']:3.0f}   {d['twa']:3.0f}")
    print('hatalar:', errs[:4])
    b.close()
