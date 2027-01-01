# Görevde oyuncunun ayarladığı rüzgâr kalıcı mı: t_ruzgar.py [tekne] [knot]
import sys, os, json
sys.path.insert(0, __import__('os').path.dirname(__import__('os').path.abspath(__file__)))
import shot
from playwright.sync_api import sync_playwright
ID = sys.argv[1] if len(sys.argv) > 1 else 'b76'; KN = int(sys.argv[2]) if len(sys.argv) > 2 else 45; port = shot.serve(); hata = 0
with sync_playwright() as p:
    b = p.chromium.launch(args=['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
    pg = b.new_context(viewport={'width': 844, 'height': 390}, has_touch=True, is_mobile=True).new_page(); logs = []; pg.set_default_timeout(1500000)
    pg.on('pageerror', lambda e: logs.append('PE ' + str(e)[:400])); pg.add_init_script("window.__manual = true;")
    pg.route('https://cdn.jsdelivr.net/**', lambda r: r.fulfill(path=os.path.join(shot.THREE_DIR, r.request.url.split('/')[-1]), content_type='application/javascript', headers={'Access-Control-Allow-Origin': '*'})); pg.route('https://fonts.*/**', lambda r: r.abort()); pg.route('https://*.open-meteo.com/**', lambda r: r.abort())
    pg.goto(f'http://127.0.0.1:{port}/index.html'); pg.wait_for_function("window.__sim && (window.__sim.ready || window.__simError)", timeout=180000)
    def bak(ad, ok, d=''):
        global hata; hata += not ok; print('tamam ' if ok else 'HATA  ', ad, json.dumps(d, ensure_ascii=False), flush=True)
    pg.evaluate("""(id) => { const G = __sim; let t = performance.now(); G.setScale(0.25); G.set.boat = id; window.__log = []; const pu = G.msg.push.bind(G.msg); G.msg.push = (m) => { __log.push(m.text); return pu(m); }; window.__kare = (n = 1) => { for (let i = 0; i < n; i++) G.frame(t += 33); }; window.__sn = (n) => { for (let i = 0; i < n * 30; i++) G.adim(1 / 30); }; __kare(2); document.querySelector('#start [data-start=gorev]').click(); __kare(2);
      window.__vur = []; const c0 = G.gorev.ceza.bind(G.gorev); G.gorev.ceza = (e) => { __vur.push(e.type + ':' + (e.ne || e.kaya || '') + ':' + (e.hiz || 0).toFixed(2)); return c0(e); }; window.__bas = (k) => { const e = document.getElementById(k); if (e.hidden) return ''; const m = e.textContent; e.click(); return m; }; }""", ID)
    r = pg.evaluate("""(kn) => { const G = __sim, e = document.getElementById('r-wind'); __sn(5); const o = G.set.windKn; e.value = kn; e.dispatchEvent(new Event('input', { bubbles: true })); const h = G.set.windKn; __sn(180); return { once: o, hemen: h, sonra: G.set.windKn, esen: +(G.wind.speed / 0.5144).toFixed(1), yazi: document.getElementById('o-wind').textContent, max: e.max }; }""", KN); bak('ayar kalıcı', r['hemen'] == KN and r['sonra'] == KN, r)
    r = pg.evaluate("""() => { const G = __sim, V = G.gorev.V, s = G.s; const d = __bas('g-b1'); let n = 0, mh = 0; while (V.adim !== 'yelken' && n < 1200) { __sn(1); n++; mh = Math.max(mh, Math.abs(s.heel || s.phi || 0)); } return { d, n, adim: V.adim, kn: G.set.windKn, u: +s.u.toFixed(2), vurma: [...__vur], soz: __log.slice(-3) }; }"""); bak('limandan çıkış', r['adim'] == 'yelken' and not r['vurma'], r)
    r = pg.evaluate("""() => { const G = __sim, V = G.gorev.V, s = G.s, d = __bas('g-b1'); let n = 0; while (V.adim === 'yelken' && n < 300) { __sn(1); n++; } const iz = []; let b = 1; for (let i = 0; i < 10; i++) { __sn(20); iz.push([(s.sog / 0.5144).toFixed(1), Math.round((s.heel !== undefined ? s.heel : s.phi) * 57.3), s.L.halyard.toFixed(2), s.L.furl.toFixed(2)].join('/')); b = b && isFinite(s.x + s.u + s.psi); } return { d, n, adim: V.adim, kn: G.set.windKn, saglam: !!b, iz: iz.join(' '), soz: __log.slice(-6), vurma: [...__vur] }; }"""); bak('yelken ve seyir', r['saglam'] and r['kn'] == KN, r)
    r = pg.evaluate("""() => { const G = __sim, k = JSON.parse(JSON.stringify(G.gorev.kaydet())); G.gorev.basla(k); __sn(3); const a = G.set.windKn; G.gorev.basla(); __sn(3); return { yuklenen: a, yeniGorev: G.set.windKn, kayit: k.ruz }; }"""); bak('kayıt ve yeni görev', r['yuklenen'] == KN and r['yeniGorev'] < 25, r)
    print(logs[:3]); print('SONUÇ:', 'hepsi geçti' if not hata and not logs else f'{hata} KALDI'); b.close()
sys.exit(1 if hata or logs else 0)
