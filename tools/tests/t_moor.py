# Şamandırada ve seyirde tekne değişimi: halat boyu ölçekli mi, tekne bağlı kalıyor mu; seyirde konum korunuyor mu; kayıtta tekne var mı; devamda aynı tekne geliyor mu.
import sys, json
sys.path.insert(0, __import__('os').path.dirname(__import__('os').path.abspath(__file__)))
import shot
from playwright.sync_api import sync_playwright
port = shot.serve()
ok = True
def check(name, cond, info=''):
    global ok
    print(('  tamam  ' if cond else '  KALDI  ') + name + (' — ' + str(info) if info != '' else '')); ok = ok and bool(cond)
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', headless=True, args=['--host-resolver-rules=MAP fonts.googleapis.com 127.0.0.1:9, MAP fonts.gstatic.com 127.0.0.1:9', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox', '--no-proxy-server', '--disable-background-networking'])
    pg = b.new_context(viewport={'width': 390, 'height': 700}).new_page(); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)[:300]))
    pg.add_init_script("window.__manual = true;")
    pg.goto(f'http://127.0.0.1:{port}/index.html'); pg.wait_for_function("window.__sim && (window.__sim.ready || window.__simError)", timeout=240000)
    pg.evaluate("() => { document.body.classList.add('ready'); document.body.classList.add('playing'); __sim.setScale(0.3); }")
    for bid in ['b55', 'b152']:
        r = json.loads(pg.evaluate("""(id) => { const G = __sim, s = G.s; G.set.boat = id; G.set.weather = 'acik'; G.set.windKn = 16; G.set.windDir = 20; G.start('tam'); G.apply.wind(true); let dmax = 0; for (let i = 0; i < 600; i++) { G.ff(0.1); dmax = Math.max(dmax, Math.hypot(s.x - s.moorX, s.z - s.moorZ)); }
          return JSON.stringify({ moored: s.moored, K: s.K, len: s.moorLen, dmax, y: s.y, heel: s.phi * 57.3, depth: G.depthAt ? G.depthAt() : null }); }""", bid))
        lim = (4.0 + 3.7) * r['K'] + 0.6
        check(f'{bid} şamandırada bağlı, halat boyu {r["len"]:.1f} m, en uzak {r["dmax"]:.1f} m (sınır {lim:.1f})', r['moored'] and abs(r['len'] - 4 * r['K']) < 0.05 and r['dmax'] < lim, '')
    r = json.loads(pg.evaluate("""() => { const G = __sim, s = G.s, out = {}; G.set.boat = 'b104'; G.set.windKn = 12; G.start('seyir'); G.apply.wind(true); G.jumpTo(9000, -20000, true); G.ff(20);
      const x0 = s.x + G.org.x, z0 = s.z + G.org.z, kn0 = s.sog / 0.5144; G.set.boat = 'b55'; const ch = G.changeBoat('b55'); out.ch = ch; out.dpos = Math.hypot(s.x + G.org.x - x0, s.z + G.org.z - z0); out.kn0 = kn0; out.kn1 = s.sog / 0.5144; out.boat = G.boat;
      G.ff(30); out.kn2 = s.sog / 0.5144; out.heel = s.phi * 57.3; out.moored = s.moored; G.saveVoyage(); out.saved = JSON.parse(localStorage.getItem('meltem.voyage') || '{}').boat;
      G.set.boat = 'b137'; G.start('devam'); out.resumed = G.boat; out.setBoat = G.set.boat; return JSON.stringify(out); }"""))
    print('   ', r)
    check('seyirde tekne değişti, konum aynı', r['ch'] and r['dpos'] < 1.0 and r['boat'] == 'b55', r['dpos'])
    check('hız yeni boya göre ölçeklendi ve tekne yürümeye devam etti', r['kn1'] < r['kn0'] and r['kn2'] > 2.0, (round(r['kn0'], 1), round(r['kn1'], 1), round(r['kn2'], 1)))
    check('kayıtta tekne var, devamda kayıttaki tekne geldi', r['saved'] == 'b55' and r['resumed'] == 'b55', (r['saved'], r['resumed']))
    check('sayfa hatası yok', not errs, errs[:3])
    b.close()
print('SONUÇ:', 'hepsi geçti' if ok else 'KALAN VAR'); sys.exit(0 if ok else 1)
