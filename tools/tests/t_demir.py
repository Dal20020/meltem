# Serbest demirleme: kumluk koyda demir at, kaloma ver, rüzgârda tut, demir al. t_demir.py [tekne] [kn]
import sys, os, json
sys.path.insert(0, __import__('os').path.dirname(__import__('os').path.abspath(__file__)))
import shot
from playwright.sync_api import sync_playwright
port=shot.serve(); TEK=next((a for a in sys.argv[1:] if a.startswith('b')),'b76'); KN=float(next((a for a in sys.argv[1:] if a.isdigit()),12))
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome', headless=True, args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--no-sandbox','--disable-background-networking'])
    ctx=b.new_context(viewport={'width':390,'height':844}, device_scale_factor=2, has_touch=True, is_mobile=True); pg=ctx.new_page(); logs=[]; pg.set_default_timeout(600000); pg.add_init_script("window.__manual = true;"); pg.on('pageerror', lambda e: logs.append(str(e)[:500]))
    pg.route('https://cdn.jsdelivr.net/**', lambda r: r.fulfill(path=os.path.join(shot.THREE_DIR, r.request.url.split('/')[-1]), content_type='application/javascript', headers={'Access-Control-Allow-Origin':'*'})); pg.route('https://fonts.*/**', lambda r: r.abort()); pg.route('https://*.open-meteo.com/**', lambda r: r.abort())
    pg.goto(f'http://127.0.0.1:{port}/index.html'); pg.wait_for_function("window.__sim && (window.__sim.ready || window.__simError)")
    r=pg.evaluate("""([tekne, kn]) => { const G = __sim, s = G.s, L = []; G.setScale(1); G.set.boat = tekne; let t = performance.now(); window.__run = (n) => { for (let i = 0; i < n; i++) { t += 33; G.frame(t); } }; document.body.classList.add('ready'); __run(1); G.set.windKn = kn; G.set.windDir = 0; G.start('seyir'); G.apply.wind(true);
      // rüzgâraltı kumluk: Moni çevresinde 5–7 m derinlik, 200 m açıklık
      let yer = null; for (let r = 0; r < 60 && !yer; r++) for (let a = 0; a < 6.28 && !yer; a += 0.3) { const x = -4300 + Math.sin(a) * r * 60, z = -3700 - Math.cos(a) * r * 60, d = G.geo.depth(x, z); if (d > 5 && d < 7.5 && G.geo.tehlike(x, z) > 60 && G.geo.depth(x, z + 40) > 2.6 && G.geo.depth(x, z + 25) > 2.6) yer = [x, z, d]; }
      L.push('yer ' + JSON.stringify(yer)); if (!yer) return L; s.L.halyard = 0; s.L.furl = 1; s.areaMain = s.areaJib = 0; G.pilot = null; s.autoMain = s.autoJib = false; G.jumpTo(yer[0], yer[1]); s.psi = 0.05; s.u = s.v = s.om = 0; for (let i = 0; i < 20; i++) G.adim(0.1); L.push('alan ' + s.areaMain + '/' + s.areaJib);
      document.getElementById('cr-demir').click(); L.push('aşama ' + G.bagla.V.asama + ' düğme ' + document.getElementById('cr-demir').textContent);
      for (let k = 0; k < 14; k++) { for (let i = 0; i < 200; i++) G.adim(0.1); const d = G.bagla.V.demir; L.push(`${(k + 1) * 20} sn psi ${(s.psi * 57.3).toFixed(0)}° hız ${(s.sog / 0.5144).toFixed(2)} kn zincir ${d.L.toFixed(1)} u ${d.u.toFixed(1)} H ${d.H.toFixed(0)} N taradı ${d.taradi.toFixed(1)} ${G.aksiyon ? G.aksiyon.ad : ''}`); }
      return L; }""", [TEK, KN]); print('\n'.join(r))
    pg.evaluate("() => { __sim.cam.mode='takip'; __sim.cam.yaw = 2.5; __sim.cam.pitch = 0.16; __sim.cam.dist = 16; __sim.cam.heading = __sim.s.psi; __sim.camSnap(); __run(12); }"); pg.screenshot(path='/tmp/demir1.png')
    r=pg.evaluate("""() => { const G = __sim, s = G.s, L = []; G.motor.calistir(); if (G.aksiyon) G.aksiyon.f(); for (let k = 0; k < 12 && G.bagla.V.asama !== 'yok'; k++) { for (let i = 0; i < 100; i++) { const d = G.bagla.V.demir; s.motor.gaz = d && !d.kalk ? 0.10 : 0; G.adim(0.1); } const d = G.bagla.V.demir; L.push(`${(k + 1) * 10} sn ${G.bagla.V.asama} zincir ${d ? d.L.toFixed(1) : '-'} hız ${(s.sog / 0.5144).toFixed(2)}`); } L.push(__sim.msg.map((m) => m.text).join(' / ')); return L; }"""); print('\n'.join(r)); print(logs[:4]); b.close()
