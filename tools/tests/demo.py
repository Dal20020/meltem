# Demo: oyuncu gibi, yatay ekranda parmakla uzun oynanış; her durakta ekran görüntüsü ve durum. demo.py TAG tekne senaryo
import os, sys, json, time
sys.path.insert(0, __import__('os').path.dirname(__import__('os').path.abspath(__file__)))
import shot
from playwright.sync_api import sync_playwright
TAG, ID, SEN = sys.argv[1], sys.argv[2], sys.argv[3]; OL = float(os.environ.get('OL', 0.8)); port = shot.serve()
with sync_playwright() as p:
    b = p.chromium.launch(args=['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
    ctx = b.new_context(viewport={'width':844,'height':390}, device_scale_factor=1, has_touch=True, is_mobile=True); pg = ctx.new_page(); logs = []; pg.set_default_timeout(3000000)
    pg.on('pageerror', lambda e: logs.append('PE ' + str(e)[:400])); pg.add_init_script("window.__manual = true;")
    pg.route('https://cdn.jsdelivr.net/**', lambda r: r.fulfill(path=os.path.join(shot.THREE_DIR, r.request.url.split('/')[-1]), content_type='application/javascript', headers={'Access-Control-Allow-Origin':'*'})); pg.route('https://fonts.*/**', lambda r: r.abort()); pg.route('https://*.open-meteo.com/**', lambda r: r.abort())
    pg.goto(f'http://127.0.0.1:{port}/index.html'); pg.wait_for_function("window.__sim && (window.__sim.ready || window.__simError)", timeout=180000); ev = pg.evaluate; cdp = ctx.new_cdp_session(pg)
    ev("""([id, ol]) => { const G = __sim; G.setScale(ol); let t = performance.now(); G.frame(t += 40); G.set.boat = id; window.__log = []; const pu = G.msg.push.bind(G.msg); G.msg.push = (m) => { __log.push(m.text); return pu(m); }; window.__kare = (n = 1) => { for (let i = 0; i < n; i++) G.frame(t += 33); }; window.__git = (sn) => { for (let i = 0; i < sn * 30; i++) G.adim(1 / 30); __kare(5); };
      window.__st = () => { const s = G.s, V = G.gorev.V; return { mod: G.mode, adim: V.aktif ? V.adim + ':' + V.idx : '', twa: Math.round(s.twa * 57.3), kn: +(s.sog / 0.5144).toFixed(1), bumba: Math.round(s.boom * 57.3), flok: Math.round(s.jib * 57.3), cal: s.mainKey + '/' + s.jibKey, P: [+s.L.mainP.toFixed(2), +s.L.mainS.toFixed(2), +s.L.jibP.toFixed(2), +s.L.jibS.toFixed(2)], yat: Math.round(s.phi * 57.3), eko: [s.autoMain, s.autoJib, s.autoDumen].map(Number).join(''), kart: V.aktif ? document.getElementById('g-is').textContent : '', soz: __log.splice(0).slice(-6) }; }; }""", [ID, OL]); n = 0
    def foto(ad):
        global n; n += 1; pg.screenshot(path=f'/tmp/dm_{TAG}_{n}.png'); print(n, ad, json.dumps(ev("__st()"), ensure_ascii=False), flush=True)
    def dokun(sel):
        q = ev("""(sel) => { const e = [...document.querySelectorAll(sel)].find((q) => q.offsetParent && q.getBoundingClientRect().width > 2); if (!e) return null; e.scrollIntoView({ block: 'nearest', inline: 'nearest' }); const r = e.getBoundingClientRect(), x = r.x + r.width / 2, y = r.y + r.height / 2, u = document.elementFromPoint(x, y); return [x, y, !!u && (u === e || e.contains(u) || u.contains(e)), u ? u.id || u.className : '']; }""", sel)
        if not q or not q[2]: print('   DOKUNULAMADI', sel, q, flush=True); return False
        pg.touchscreen.tap(q[0], q[1]); ev("__kare(2)"); return True
    def suru(sel, dx, dy, sn=0.3, bekle=0):      # parmakla sürükle; bekle: parmak basılı kalır (sn)
        bx = ev("(k) => { const e = [...document.querySelectorAll(k)].find((q) => q.offsetParent); if (!e) return null; const r = e.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2, r.width, r.height]; }", sel)
        if not bx: print('   YOK', sel); return
        x, y, w, h = bx; y0 = y - h * 0.25 * (1 if dy > 0 else -1 if dy < 0 else 0); cdp.send('Input.dispatchTouchEvent', {'type':'touchStart','touchPoints':[{'x':x,'y':y0}]})
        for i in range(1, 9): cdp.send('Input.dispatchTouchEvent', {'type':'touchMove','touchPoints':[{'x':x + w * dx * i / 8,'y':y0 + h * dy * i / 8}]}); ev("__sim.adim(1/30)")
        if bekle: ev("(s) => { for (let i = 0; i < s * 30; i++) __sim.adim(1 / 30); }", bekle)
        cdp.send('Input.dispatchTouchEvent', {'type':'touchEnd','touchPoints':[]}); ev("__sim.adim(1/30)")
    ip = lambda k: f'#strips .rope[data-line={k}]'
    if SEN == 'seyir':
        dokun('#start [data-start=seyir]'); ev("__git(5)"); foto('başlangıç')
        suru('#tiller', 0.42 if ev("__sim.s.twa") > 0 else -0.42, 0, bekle=6); ev("__git(3)"); foto('yeke: orsaya')
        y = 1 if ev("__sim.s.boom") > 0 else -1; k = 'mainS' if y > 0 else 'mainP'; [suru(ip(k), 0, 0.5) for _ in range(2)]; ev("__git(8)"); foto('ana kasıldı')
        suru('#tiller', 0.45 if ev("__sim.s.twa") > 0 else -0.45, 0, bekle=9); foto('tramola dümeni'); ev("__git(10)"); foto('tramoladan sonra'); ev("__git(12)"); foto('yeni kontra')
        dokun('#b-crew') or dokun('[aria-label*=ürettebat]'); ev("__kare(3)"); foto('mürettebat menüsü')
    if SEN == 'menu':
        dokun('#start [data-start=seyir]'); ev("__git(5)"); dokun('#b-crew'); ev("__kare(3)"); foto('mürettebat menüsü'); dokun('#cr-ayi'); ev("__git(45)"); foto('ayı bacağı'); ev("__kare(20)"); foto('ayı bacağı, oturmuş kare'); dokun('#b-crew'); ev("__kare(3)"); foto('menü: ayı bacağında'); dokun('#cr-bas'); ev("__git(75)"); ev("__kare(20)"); foto('balon'); dokun('#b-crew'); ev("__kare(3)"); dokun('#cr-bas'); ev("__git(60)"); ev("__kare(20)"); foto('balon indi')
    if SEN in ('gorevtam', 'gorevson'):      # yalnız kartın ilk düğmesine basarak bütün yol: Zea'dan Hydra'ya. gorevson: Poros koyundan sonrası
        dokun('#start [data-start=gorev]'); ev("__git(3)"); son = ''; bos = 0
        if SEN == 'gorevson': print(ev("""() => { const G = __sim; G.gorev.basla({ v: 2, adim: 'seyir', bacak: 'Poros', liman: 'Egina', idx: 9, saat: 14.5, basla: 8.75 }); const V = G.gorev.V, r = V.rota, h = r[V.idx], o = r[V.idx - 1]; G.bagla.sifirla && G.bagla.sifirla(); G.motor.durdur(); const a = Math.atan2(h.x - o.x, h.z - o.z); G.s.L.halyard = 1; G.s.L.furl = 0; G.sahne(h.x - Math.sin(a) * 200, h.z - Math.cos(a) * 200, 1, 100); G.pilot = { psi: Math.atan2(h.x - o.x, -(h.z - o.z)), twa: 60, side: 1 }; G.camSnap(); __git(4); return r.map((q, i) => i + ':' + q.ad + (q.elle ? '*' : '')).join(' | '); }"""))
        for i in range(400):
            q = ev("() => { const V = __sim.gorev.V, b = document.getElementById('g-b1'), c = document.getElementById('g-b2'); return { kart: document.getElementById('g-is').textContent, b1: b.hidden ? '' : b.textContent, b2: c.hidden ? '' : c.textContent, adim: V.adim, bacak: V.bacak, idx: V.idx, var: __sim.gorev.vardiya, olay: V.olay, oto: V.oto, mesgul: __sim.crewBusy(), ekip: [V.ekipBas, V.ekipIndir].join(), bag: __sim.bagla.V.asama }; }"); k = q['kart'] + q['b1'] + q['bacak']
            if k != son: foto(f"{q['kart']} [{q['b1']} | {q['b2']}]"); son = k; bos = 0
            if q['adim'] == 'bitti': break
            if q['var']: ev("() => { for (let i = 0; i < 30; i++) __kare(1); }"); continue
            if q['b1'] and not q['mesgul'] and q['ekip'] in ('0,0', ',') and not (q['adim'] == 'bagli' and q['bag'] == 'coz'): dokun('#g-b1')
            ev("() => { for (let i = 0; i < 240; i++) __sim.adim(1 / 30); __kare(1); }"); bos += 1
            if bos > 60: print('   TAKILDI', json.dumps(q, ensure_ascii=False)); foto('takıldı'); break
    if SEN == 'gorev':
        dokun('#start [data-start=gorev]'); ev("__git(4)"); foto('Zea'); dokun('#g-b1'); ev("__git(60)"); foto('çözüldü'); ev("__git(90)"); foto('kanalda'); ev("__git(120)"); foto('çıkış'); 
        for i in range(12):
            if ev("__sim.gorev.V.adim") == 'yelken': break
            ev("__git(30)")
        foto('açık su'); dokun('#g-b1'); ev("__git(60)"); foto('yelken basılıyor'); ev("__git(40)"); foto('seyirde'); ev("() => { const V = __sim.gorev.V; }"); dokun('#g-b1'); 
        for i in range(60):
            ev("() => { for (let i = 0; i < 20; i++) __kare(1); }")
            if not ev("__sim.gorev.vardiya"): break
        ev("__git(3)"); foto('ilerletmeden sonra')
    print('hatalar', logs[:3]); b.close()
