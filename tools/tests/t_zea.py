# Görev: Zea'dan ayrılış ve kumanya, yatay telefonda yalnız dokunuşla. t_zea.py [tekne]
import os, sys, json, time
sys.path.insert(0, __import__('os').path.dirname(__import__('os').path.abspath(__file__)))
import shot
from playwright.sync_api import sync_playwright
port = shot.serve(); ID = sys.argv[1] if len(sys.argv) > 1 else 'b152'; R = os.environ.get('RESIM', '/tmp'); kotu = 0
def ok(ad, d, ek=''):
    global kotu; kotu += 0 if d else 1; print('  tamam ' if d else '  HATA  ', ad, ek, flush=True)
with sync_playwright() as p:
    b = p.chromium.launch(args=['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
    ctx = b.new_context(viewport={'width':844,'height':390}, device_scale_factor=1, has_touch=True, is_mobile=True); pg = ctx.new_page(); logs = []; pg.set_default_timeout(3000000)
    pg.on('pageerror', lambda e: logs.append('PE ' + str(e)[:400])); pg.add_init_script("window.__manual = true;")
    pg.route('https://cdn.jsdelivr.net/**', lambda r: r.fulfill(path=os.path.join(shot.THREE_DIR, r.request.url.split('/')[-1]), content_type='application/javascript', headers={'Access-Control-Allow-Origin':'*'})); pg.route('https://fonts.*/**', lambda r: r.abort()); pg.route('https://*.open-meteo.com/**', lambda r: r.abort())
    pg.goto(f'http://127.0.0.1:{port}/index.html'); pg.wait_for_function("window.__sim && (window.__sim.ready || window.__simError)", timeout=180000); ev = pg.evaluate
    ev("""(id) => { const G = __sim; G.setScale(0.35); let t = performance.now(); G.frame(t += 40); G.set.boat = id; window.__log = []; const pu = G.msg.push.bind(G.msg); G.msg.push = (m) => { __log.push(m.text); return pu(m); };
      window.__kare = (n = 1) => { for (let i = 0; i < n; i++) G.frame(t += 40); }; window.__git = (sn) => { for (let i = 0; i < sn * 30; i++) G.adim(1 / 30); __kare(2); };
      window.__ust = (sel) => { const e = typeof sel === 'string' ? [...document.querySelectorAll(sel)].find((q) => q.offsetParent && q.getBoundingClientRect().width > 2) : sel; if (!e) return { yok: 1 }; const r = e.getBoundingClientRect(), x = r.x + r.width / 2, y = r.y + r.height / 2, u = document.elementFromPoint(x, y); return { x, y, w: Math.round(r.width), h: Math.round(r.height), t: e.textContent.trim().slice(0, 40), acik: !!u && (u === e || e.contains(u) || u.contains(e)), us: u ? (u.id || u.className || u.tagName) : 'ekran dışı' }; };
      window.__st = () => { const s = G.s, V = G.gorev.V; return { adim: V.adim, baglama: G.bagla.V.asama, x: Math.round(s.x + G.org.x), z: Math.round(s.z + G.org.z), kn: +(s.sog / 0.5144).toFixed(1), gaz: s.motor.gaz, motor: s.motor.on, kart: document.getElementById('g-is').textContent, su: Math.round(G.gorev.K.V.stok.su), para: G.gorev.K.V.para, carpma: G.carpSay && G.carpSay.vurma, pilot: !!G.pilot, soz: __log.slice(-3) }; }; }""", ID)
    def dokun(sel, ad):
        q = ev("(x) => __ust(x)", sel); ok(f'{ad}: düğme görünüyor ve dokunuluyor', not q.get('yok') and q['acik'], json.dumps(q, ensure_ascii=False))
        if q.get('yok'): return False
        pg.touchscreen.tap(q['x'], q['y']); ev("__kare(2)"); return True
    dokun('#start [data-start=gorev]', 'başlangıç: Pire – Hydra'); ev("__git(4)"); pg.screenshot(path=f'{R}/zea1.png'); print('   ', json.dumps(ev("__st()"), ensure_ascii=False))
    d = ev("() => [...document.querySelectorAll('button')].filter((q) => q.offsetParent && q.getBoundingClientRect().width > 2 && q.getBoundingClientRect().right > 0 && q.getBoundingClientRect().left < innerWidth && q.getBoundingClientRect().top < innerHeight).map((q) => q.textContent.trim().slice(0, 26) + (__ust(q).acik ? '' : ' [KAPALI: ' + __ust(q).us + ']')).filter(Boolean)"); print('    ekrandaki düğmeler:', d)
    if os.environ.get('YALNIZ') != 'bak':
        # kumanya
        if dokun('#g-b2', 'kart: erzak'):
            ev("__kare(3)"); time.sleep(0.5); pg.screenshot(path=f'{R}/zea2.png'); s0 = ev("__st()"); ev("() => { const e = document.querySelector('#ku-liste button[data-k=su][data-d=\"1\"]'); if (e) e.scrollIntoView({ block: 'center' }); }"); time.sleep(0.3)
            for i in range(3): dokun('#ku-liste button[data-k=su][data-d="1"]', f'sepete su {i+1}')
            ev("() => { const e = document.querySelector('#ku-liste button[data-k=ekmek][data-d=\"1\"]'); if (e) e.scrollIntoView({ block: 'center' }); }"); time.sleep(0.3); dokun('#ku-liste button[data-k=ekmek][data-d="1"]', 'sepete ekmek'); dokun('#ku-al', 'al'); ev("__kare(3)"); s1 = ev("__st()"); ok('su ve para değişti', s1['su'] > s0['su'] and s1['para'] < s0['para'], f"su {s0['su']}→{s1['su']} para {s0['para']}→{s1['para']}"); pg.screenshot(path=f'{R}/zea3.png'); dokun('#ku-kapat', 'kumanya kapat')
        # ayrılış
        if dokun('#g-b1', 'kart: halatları çöz, çık'):
            son = None
            for i in range(100):
                ev("__git(8)"); q = ev("__st()"); k = (q['adim'], q['baglama'], q['kart'])
                if k != son or i % 8 == 0: print('   ', (i + 1) * 8, 'sn', json.dumps(q, ensure_ascii=False)); son = k
                if q['adim'] in ('yelken', 'seyir'): break
            pg.screenshot(path=f'{R}/zea4.png'); ok('limandan çıkıldı, açık suda', q['adim'] in ('yelken', 'seyir'), json.dumps(q, ensure_ascii=False)); ok('çarpma yok', not q['carpma'])
    print('sayfa hataları', logs[:4]); b.close()
print('SONUÇ:', 'hepsi geçti' if not kotu else f'{kotu} HATA')
