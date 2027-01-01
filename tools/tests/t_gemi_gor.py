# Gemilerin denizden görünüşü. t_gemi_gor.py ETİKET [tip,...]
import sys, json, os
sys.path.insert(0, __import__('os').path.dirname(__import__('os').path.abspath(__file__)))
import shot
from playwright.sync_api import sync_playwright
port = shot.serve(); out = sys.argv[1]; SEC = sys.argv[2].split(',') if len(sys.argv) > 2 else ['hidrofil', 'hizli', 'araba', 'yolcu', 'yuk']; E = os.environ.get; W, H = int(E('EN', 844)), int(E('BOY', 390))
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', headless=True, args=['--host-resolver-rules=MAP fonts.googleapis.com 127.0.0.1:9, MAP fonts.gstatic.com 127.0.0.1:9', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox', '--no-proxy-server'])
    pg = b.new_context(viewport={'width': W, 'height': H}, device_scale_factor=float(E('DPR', 1)), has_touch=True, is_mobile=True).new_page(); errs = []
    pg.on('pageerror', lambda e: errs.append('PAGEERROR ' + str(e)[:500])); pg.on('console', lambda m: errs.append(m.text[:900]) if m.type == 'error' and 'ERR_' not in m.text else None); pg.add_init_script("window.__manual = true; window.__yakin = %s; window.__arka = %s;" % (E("YAKIN", "1"), E("ARKA", "0")))
    pg.goto(f'http://127.0.0.1:{port}/index.html'); pg.wait_for_function("window.__sim && (window.__sim.ready || window.__simError)", timeout=240000); print(pg.evaluate("window.__simError||''"), errs[:3])
    pg.evaluate("""(sa) => { const G = window.__sim; let t = performance.now(); window.__run = (n, dt = 1/60) => { for (let i = 0; i < n; i++) { t += dt * 1000; G.frame(t); } }; document.body.classList.add('ready', 'playing'); __run(2); G.set.weather = 'acik'; G.set.time = sa; G.set.windKn = 12; G.set.windDir = 20; G.apply.time(true); G.start('seyir'); G.apply.weather(true); G.apply.wind(true); G.setScale(+(%s)); }""" % E('OLCEK', '1'), E('SAAT', 'gunduz'))
    for ad in SEC:
        r = pg.evaluate("""(ad) => { const G = __sim, s = G.s, M = G.gemiler; let sec = null, saat = 10; for (let t = 9; t < 19 && !sec; t += 0.02) { G.saat = () => t; const L = M.guncelle(t, null, 0); for (const g of L) { if (g.tip !== ad || g.v < 1) continue; const d = G.geo.tehlike(g.x, g.z); if (d > 1500 && G.geo.inside(g.x, g.z, 3000)) { sec = { ...g }; saat = t; break; } } } if (!sec) return 'yok';
          G.saat = () => saat + (window.__sg || 0); const S = Math.sin(sec.psi), C = Math.cos(sec.psi), P = (on, yan) => [sec.x + S * on + C * yan, sec.z - C * on + S * yan], L = sec.L, Y = window.__yakin || 1, AR = window.__arka ? -1 : 1, a = P((L * 1.15 + 14) * Y * AR, (L * 0.95 + 22) * Y), k = P(-L * 0.15 * (Y < 1 ? (Y - 0.4) : 1) * AR, 0), t = P(L * 2.2 + 40, L * 1.8 + 50); G.jumpTo(t[0], t[1], true); s.psi = sec.psi + 2.6;
          G.freeCam = [a[0], 4.5 + L * 0.035, a[1], k[0], L * 0.05, k[1], 46]; for (const el of document.querySelectorAll('#hud, #drawer, #sheet, .hud, #lesson, #toast, #msg')) el.style.visibility = 'hidden'; __run(24, 1 / 60); return JSON.stringify({ kn: +(sec.v / 0.5144).toFixed(0), uz: M.liste.slice(0, 3).map((g) => g.tip + ' ' + Math.round(g.uz)), ucgen: Math.round(M.S[ad].ucgen), saat: +saat.toFixed(2) }); }""", ad)
        pg.screenshot(path=f'/tmp/{out}_{ad}.png', timeout=240000); print(ad, r, flush=True)
    print('hatalar:', errs[:3]); b.close()
