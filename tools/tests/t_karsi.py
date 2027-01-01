# Karşılıklı halatlar, gerçek ekiple: hiçbir çift aynı anda aynı yöne gitmez, ikisi birden gergin kalmaz. Kullanım: t_karsi.py b76,b55 | t_karsi.py ders
import sys, os, json
sys.path.insert(0, __import__('os').path.dirname(__import__('os').path.abspath(__file__)))
import shot
from playwright.sync_api import sync_playwright
port=shot.serve(); ne=sys.argv[1] if len(sys.argv)>1 else 'b76,b55'; kotu=0
def ok(ad,d,ek=''):
    global kotu; kotu+=0 if d else 1; print('  tamam ' if d else '  HATA  ',ad,ek,flush=True)
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome', headless=True, args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--no-sandbox','--disable-background-networking'])
    ctx=b.new_context(viewport={'width':390,'height':844}, device_scale_factor=1, has_touch=True, is_mobile=True); pg=ctx.new_page(); logs=[]; pg.set_default_timeout(3000000)
    pg.add_init_script("window.__manual = true;"); pg.on('pageerror', lambda e: logs.append(str(e)[:300])); pg.on('console', lambda m: logs.append(m.text[:300]) if m.type=='error' and 'ERR_' not in m.text else None)
    pg.route('https://cdn.jsdelivr.net/**', lambda r: r.fulfill(path=os.path.join(shot.THREE_DIR, r.request.url.split('/')[-1]), content_type='application/javascript', headers={'Access-Control-Allow-Origin':'*'})); pg.route('https://fonts.*/**', lambda r: r.abort())
    pg.goto(f'http://127.0.0.1:{port}/index.html'); pg.wait_for_function("window.__sim && (window.__sim.ready || window.__simError)")
    pg.evaluate("""async () => { const G = __sim, H = await import('/js/halat.js'), s = G.s; G.setScale(0.25); G.testCiz = false; let t = performance.now(); window.__run = (n) => { for (let i = 0; i < n; i++) { t += 33.4; G.adim(1 / 30); } }; G.frame(t + 33);
      window.__bekle = (f, sn) => { let n = 0; while (!f() && n < sn * 30) { __run(1); n++; } return n / 30; };
      const C = {}; window.__ne = ''; window.__iz = {}; window.__son = {};
      s.ciftIzle = (a, b, da, db, dt) => { const q = C[a] || (C[a] = { ay: 0, ge: 0 }), k = window.__ne + ' ' + a + '/' + b; const not = (tur, sn) => { const r = (__iz[k] = __iz[k] || { ayni: 0, gergin: 0 }); if (sn > r[tur]) { r[tur] = sn; r.L = `${a} ${s.L[a].toFixed(2)} ${b} ${s.L[b].toFixed(2)} bumba ${Math.round(s.boom * 57.3)} flok ${Math.round(s.jib * 57.3)} ruz ${Math.round(s.twa * 57.3)}`; } };
        q.ay = da * db > 0 && Math.min(Math.abs(da), Math.abs(db)) > 1e-4 ? q.ay + dt : 0; if (q.ay > 0.1 && !(a === 'balP' && s.bal.sim)) not('ayni', q.ay);
        if (a === 'balP' || a === 'gonUst' || (a[0] === 'm' || a === 'vang' ? s.areaMain <= 0 : a[0] === 'j' ? s.areaJib <= 0 : false)) return; const ga = H.gergin(s, a), gb = H.gergin(s, b); q.ge = ga > 0.5 && gb > 0.5 ? q.ge + dt : 0; if (q.ge > 2) not('gergin', q.ge); };
      window.__al = () => { const o = Object.entries(__iz).filter(([k, v]) => v.ayni > 0.1 || v.gergin > 2).map(([k, v]) => `${k}: aynı yön ${v.ayni.toFixed(1)} s, birden gergin ${v.gergin.toFixed(1)} s (${v.L})`); __iz = {}; return o; }; }""")
    if ne.startswith('ders'):
        ar=[int(q) for q in ne.split(':')[1].split('-')] if ':' in ne else [1,99]
        r=pg.evaluate("""([A0, A1]) => { const G = __sim, s = G.s, T = G.tutorial, $ = (i) => document.getElementById(i), out = []; document.querySelector('#start [data-start=egitim]').click(); G.adim(0.1); T.autoplay = true; const L = T.list(); if (A0 > 1) T.open(A0 - 1); let t = 0, son = '', tk = 0, adim = 0; while (T.active && T.chapter < Math.min(L.length, A1) && t < 14000) { const k = T.chapter + 1 + ':' + (T.step + 1); if (k !== son) { son = k; tk = 0; adim++; } __ne = `${k} ${L[T.chapter].ad} «${$('l-do').textContent.slice(0, 40)}»`; __run(1); t += 1 / 30; tk += 1 / 30; if (tk > 170) { out.push('TAKILDI ' + __ne + ' {' + $('l-task').textContent + '} emir ' + JSON.stringify(s.emir) + ' engel ' + (s.engel ? s.engel.key + ': ' + s.engel.m : '') + ' P ' + s.L.mainP.toFixed(2) + ' S ' + s.L.mainS.toFixed(2) + ' ' + s.mainKey + ' rüz ' + Math.round(s.twa * 57.3) + ' yaprak ' + s.luffMain.toFixed(1)); T.next(); tk = 0; } } return { adim, sn: Math.round(t), out, v: __al() }; }""", ar)
        print(json.dumps({k:r[k] for k in ('adim','sn','out')}, ensure_ascii=False)); ok('36 derste karşılıklı halatlar', not r['v'], '\n          '+'\n          '.join(r['v'][:40])); ok('gerçek ekiple takılan ders yok', not r['out'], '\n          '+'\n          '.join(r['out']))
    else:
        for tk in ne.split(','):
            pg.evaluate("(id) => { __sim.set.boat = id; }", tk); pg.evaluate("() => { document.querySelector('#start [data-start=seyir]').click(); __ne = 'başlangıç'; __run(200); }"); print(tk, flush=True)
            r=pg.evaluate("""() => { const G = __sim, s = G.s, o = (k) => ({ mainP: 'mainS', mainS: 'mainP', jibP: 'jibS', jibS: 'jibP' })[k], out = [], yaz = (ad) => { const m = s.mainKey, j = s.jib > 0 ? 'jibS' : 'jibP'; out.push([ad, +s.L[o(m)].toFixed(2), +s.L[o(j)].toFixed(2), s.areaJib > 0, `${m} ${s.L[m].toFixed(2)} bumba ${Math.round(s.boom * 57.3)} rüz ${Math.round(s.twa * 57.3)}`]); };
              s.autoMain = s.autoJib = s.autoTune = true; const git = (ad, a, y, sn) => { __ne = ad; G.pilot = { twa: a, side: y }; __bekle(() => Math.abs(s.twa * 57.3 - a * y) < 8, 70); __bekle(() => false, sn); yaz(ad); }; const y = s.twa >= 0 ? 1 : -1;
              git('orsa', 48, y, 12); git('tramola', 48, -y, 14); git('apaz', 90, -y, 10); git('geniş apaz', 150, -y, 12); git('kavança', 150, y, 14); git('orsa 2', 50, y, 12);
              for (const k of ['mainP', 'mainS', 'jibP', 'jibS', 'mainS', 'mainP', 'jibS', 'jibP']) { __ne = 'elle ' + k; G.emir(k, 1); __bekle(() => !s.emir[k], 45); __bekle(() => false, 2); const z = o(k); out.push(['elle ' + k, +s.L[z].toFixed(2), 1, true, `${k} ${s.L[k].toFixed(2)} ${z} ${s.L[z].toFixed(2)} ${(s.engel && s.engel.m) || ''}`]); }
              s.autoMain = s.autoJib = s.autoTune = true; git('yeniden ekip', 60, y, 34);
              for (const c of ['reef1', 'shake', 'douse', 'hoist']) { __ne = c; G.pilot = { twa: c === 'hoist' ? 40 : 60, side: y }; G.crew(c); __bekle(() => false, 3); __bekle(() => !G.crewBusy(), 120); __bekle(() => false, 8); yaz(c); }
              return { out, v: __al() }; }""")
            for ad,a,f,jv,m in r['out']: 
                if ad!='douse': ok(f'{ad}: karşı halat laçka', a>0.85 and (f>0.85 or not jv), f'ana {a} flok {f} · {m}')
            ok('hiçbir çift birlikte kasılmıyor, birlikte boşalmıyor', not r['v'], '\n          '+'\n          '.join(r['v'][:20]))
    print('sayfa hataları', logs[:4]); b.close(); print('SONUÇ:', 'hepsi geçti' if not kotu else f'{kotu} HATA')
