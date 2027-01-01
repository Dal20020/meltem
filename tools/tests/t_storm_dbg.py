import sys, json
sys.path.insert(0, __import__('os').path.dirname(__import__('os').path.abspath(__file__)))
import shot
from playwright.sync_api import sync_playwright
port = shot.serve()
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', headless=True, args=['--host-resolver-rules=MAP fonts.googleapis.com 127.0.0.1:9, MAP fonts.gstatic.com 127.0.0.1:9', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox', '--no-proxy-server'])
    pg = b.new_context(viewport={'width': 390, 'height': 700}).new_page()
    pg.add_init_script("window.__manual = true;")
    pg.goto(f'http://127.0.0.1:{port}/index.html'); pg.wait_for_function("window.__sim && (window.__sim.ready || window.__simError)", timeout=180000)
    pg.evaluate("""() => { const G = window.__sim; let t = performance.now(); window.__run = (n, dt = 1/60) => { for (let i = 0; i < n; i++) { t += dt * 1000; G.frame(t); } }; document.body.classList.add('ready'); __run(3); }""")
    pg.click('#start [data-start=seyir]')
    out = pg.evaluate("""() => { const G = __sim, s = G.s, D = Math.PI / 180, o = []; G.setScale(0.25); G.set.weather = 'firtina'; G.apply.weather(true); G.set.windKn = 26; G.apply.wind(true); s.autoTune = true; s.autoMain = true; s.autoJib = true;
      s.L.halyard = 0.85; s.L.reef1 = 1; s.x = G.WORLD.mooring[0] - 900; s.z = G.WORLD.mooring[1] + 900;
      for (let i = 0; i < 1200; i++) { const e = Math.atan2(Math.sin(s.twa + 55 * D), Math.cos(s.twa + 55 * D)); const omDes = Math.max(-0.4, Math.min(0.4, 1.3 * e)); G.setRudder(Math.max(-1, Math.min(1, 3.5 * (omDes - s.om)))); G.ff(0.05);
        if (i % 60 === 0) o.push(`t=${(i * 0.05).toFixed(0)} twa=${Math.round(s.twa / D)} awa=${Math.round(s.awa / D)} kn=${(s.sog / 0.5144).toFixed(1)} u=${s.u.toFixed(1)} heel=${Math.round(s.phi / D)} rud=${s.rudder.toFixed(2)} main=${s.L.mainSheet.toFixed(2)} boom=${Math.round(s.boom / D)} lM=${s.luffMain.toFixed(2)} lJ=${s.luffJib.toFixed(2)} jP=${s.L.jibP.toFixed(2)} jS=${s.L.jibS.toFixed(2)} jib=${Math.round(s.jib / D)} tws=${(s.tws / 0.5144).toFixed(0)} aM=${s.areaMain.toFixed(0)} aJ=${s.areaJib.toFixed(0)} hs=${G.waves.hs.toFixed(1)} drive=${Math.round(s.driveN)} autoM=${s.autoMain} moored=${s.moored} msg=${G.msg.map(m => m.text).join('|').slice(0, 60)}`); }
      return o; }""")
    for l in out: print(l)
    b.close()
