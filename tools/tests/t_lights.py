# Fenerler: çakma düzeni ışık karakterine uyuyor mu (grup sayısı, periyot), gündüz sönük mü, harita işaretleri çiziliyor mu.
import sys, json
sys.path.insert(0, __import__('os').path.dirname(__import__('os').path.abspath(__file__)))
import shot
from playwright.sync_api import sync_playwright
port = shot.serve()
ok = True
def check(name, cond, info=''):
    global ok
    print(('  tamam  ' if cond else '  KALDI  ') + name + (' — ' + str(info) if info else '')); ok = ok and bool(cond)
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', headless=True, args=['--host-resolver-rules=MAP fonts.googleapis.com 127.0.0.1:9, MAP fonts.gstatic.com 127.0.0.1:9', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox', '--no-proxy-server'])
    pg = b.new_context(viewport={'width': 390, 'height': 700}, device_scale_factor=1).new_page()
    errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.add_init_script("window.__manual = true;")
    pg.goto(f'http://127.0.0.1:{port}/index.html'); pg.wait_for_function("window.__sim && (window.__sim.ready || window.__simError)", timeout=240000)
    pg.evaluate("""() => { const G = window.__sim; let t = performance.now(); window.__run = (n, dt = 1/60) => { for (let i = 0; i < n; i++) { t += dt * 1000; G.frame(t); } }; document.body.classList.add('ready'); __run(3); }""")
    pg.click('#start [data-start=seyir]')
    r = json.loads(pg.evaluate("""() => { const G = __sim; G.set.time = 'gece'; G.apply.time(true); G.jumpTo(7600, 30700, true); __run(20);
      const L = G.landmarks.lamps, seq = L.map(() => []), T = 60, dt = 0.05;
      for (let k = 0; k < T / dt; k++) { __run(1, dt); L.forEach((l, i) => seq[i].push(l.lit > 0.5 ? 1 : 0)); }
      const out = L.map((l, i) => { const a = seq[i]; let rises = 0, on = 0; for (let k = 1; k < a.length; k++) { if (a[k] && !a[k - 1]) rises++; on += a[k]; } return { ad: l.L.ad, kar: l.L.kar, grup: l.L.grup, per: l.L.per, uzun: l.L.uzun, cakma: rises, acik: +(on * dt).toFixed(1), menzil: +(l.range / 1852).toFixed(1), y: +l.y.toFixed(1), zemin: +G.geo.height(l.x, l.z).toFixed(1) }; });
      G.set.time = 'gunduz'; G.apply.time(true); __run(20);
      return JSON.stringify({ night: 1, out, gunduz: L.map((l) => l.lit), beam: G.U ? 0 : 0 }); }"""))
    for o in r['out']:
        expect = 60 / o['per'] * o['grup']
        check('%-20s %-22s 60 s içinde %d çakma (beklenen %.0f±%d), açık kalma %.1f s, menzil %.1f mil, ışık %s m (zemin %s m)' % (o['ad'], o['kar'], o['cakma'], expect, o['grup'], o['acik'], o['menzil'], o['y'], o['zemin']), abs(o['cakma'] - expect) <= o['grup'])
        if o['uzun']: check('  uzun çakma süresi', abs(o['acik'] - 60 / o['per'] * o['uzun']) < 2.5, o['acik'])
    check('gündüz fenerler sönük', max(r['gunduz']) == 0, r['gunduz'])
    # harita: fener ve zirve işaretleri
    pg.evaluate("() => { const G = __sim; G.set.time = 'gunduz'; G.apply.time(true); G.jumpTo(-3050, 32000, true); __run(5); document.getElementById('mini').click(); __run(5); }")
    pg.wait_for_timeout(300)
    for _ in range(3): pg.click('#chart-in'); pg.wait_for_timeout(100)
    pg.evaluate("() => __run(3)")
    pg.screenshot(path='/tmp/lights_chart.png', timeout=240000)
    for _ in range(2): pg.click('#chart-in'); pg.wait_for_timeout(100)
    pg.evaluate("() => __run(3)")
    pg.screenshot(path='/tmp/lights_chart2.png', timeout=240000)
    check('sayfa hatası yok', not errs, errs[:2])
    b.close()
print('SONUÇ:', 'hepsi geçti' if ok else 'KALAN VAR')
sys.exit(0 if ok else 1)
