# Serbest seyirde balon ve ayı bacağı: oyuncunun yaptığı gibi, menüden ve parmakla. t_serbest.py [tekne] [akış,akış…]
import os, sys, json, time
sys.path.insert(0, __import__('os').path.dirname(__import__('os').path.abspath(__file__)))
import shot
from playwright.sync_api import sync_playwright
port = shot.serve(); ID = sys.argv[1] if len(sys.argv) > 1 else 'b76'; AK = sys.argv[2].split(',') if len(sys.argv) > 2 else ['balonMenu', 'balonParmak', 'ayiMenu', 'ayiParmak']; kotu = 0
def ok(ad, d, ek=''):
    global kotu; kotu += 0 if d else 1; print('  tamam ' if d else '  HATA  ', ad, ek, flush=True)
with sync_playwright() as p:
    b = p.chromium.launch(args=['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
    ctx = b.new_context(viewport={'width':844,'height':390} if os.environ.get('YATAY') else {'width':390,'height':844}, device_scale_factor=1, has_touch=True, is_mobile=True); pg = ctx.new_page(); logs = []; pg.set_default_timeout(3000000)
    pg.on('pageerror', lambda e: logs.append('PE ' + str(e)[:400])); pg.add_init_script("window.__manual = true;")
    pg.route('https://cdn.jsdelivr.net/**', lambda r: r.fulfill(path=os.path.join(shot.THREE_DIR, r.request.url.split('/')[-1]), content_type='application/javascript', headers={'Access-Control-Allow-Origin':'*'})); pg.route('https://fonts.*/**', lambda r: r.abort()); pg.route('https://*.open-meteo.com/**', lambda r: r.abort())
    pg.goto(f'http://127.0.0.1:{port}/index.html'); pg.wait_for_function("window.__sim && (window.__sim.ready || window.__simError)", timeout=180000); cdp = ctx.new_cdp_session(pg)
    pg.evaluate("""(id) => { const G = __sim, s = G.s; G.setScale(0.25); let t = performance.now(); G.frame(t += 40); G.set.boat = id; window.__log = []; const pu = G.msg.push.bind(G.msg); G.msg.push = (m) => { __log.push([+(G.simT - __t0).toFixed(0), m.text]); return pu(m); }; window.__t0 = 0;
      window.__son = () => ({ sn: Math.round(G.simT - __t0), twa: Math.round(s.twa * 57.3), kn: +(s.sog / 0.5144).toFixed(1), bumba: Math.round(s.boom * 57.3), flok: Math.round(s.jib * 57.3), kel: !!s.kelebek, ayi: !!s.ayi, gon: s.gonder || 0, bal: +s.L.balMandar.toFixed(2), dis: +s.bal.disari.toFixed(2), dolu: +s.bal.dolu.toFixed(2), furl: +s.L.furl.toFixed(2), eng: s.engel ? s.engel.m : '' });
      window.__git = (sn, her = 5) => { const o = []; for (let i = 0; i < sn * 30; i++) { G.adim(1 / 30); if (i % (her * 30) === her * 30 - 1) o.push(__son()); } return o; };
      window.__basla = (twa) => { document.querySelector('#start [data-start=seyir]').click(); G.frame(t += 40); __git(3); if (twa) { const y = s.twa >= 0 ? 1 : -1; G.pilot = { twa, side: y }; let n = 0; while (Math.abs(Math.abs(s.twa * 57.3) - twa) > 5 && n++ < 1800) G.adim(1 / 30); __git(4); } __t0 = G.simT; __log.length = 0; return __son(); }; window.__kare = () => { G.frame(t += 40); }; }""", ID)
    def yaz(ad, o, son=3):
        print(f'--- {ad}'); [print('   ', json.dumps(q, ensure_ascii=False)) for q in (o[:1] + o[-son:] if len(o) > son + 1 else o)]; print('    sözler:', ' | '.join(f'{a}s {m}' for a, m in pg.evaluate("__log")), flush=True)
    def cek(key, oran):      # şeritte parmağı aşağı (kas) ya da yukarı (boşla) sürükler; oran: şeridin boyuna göre
        pg.evaluate("(k) => { const e = [...document.querySelectorAll(`.rope[data-line=${k}]`)].find((q) => q.offsetParent); if (e) e.scrollIntoView({ inline: 'center', block: 'nearest' }); }", key); time.sleep(0.1); bx = pg.evaluate("(k) => { const e = [...document.querySelectorAll(`.rope[data-line=${k}]`)].find((q) => q.offsetParent); if (!e) return null; const r = e.getBoundingClientRect(); return [r.x + r.width / 2, r.y, r.height]; }", key)
        if not bx: return False
        x, y0, h = bx; y = y0 + h * (0.25 if oran > 0 else 0.8); cdp.send('Input.dispatchTouchEvent', {'type':'touchStart','touchPoints':[{'x':x,'y':y}]})
        for i in range(1, 11): cdp.send('Input.dispatchTouchEvent', {'type':'touchMove','touchPoints':[{'x':x,'y':y + h * oran * i / 10}]}); pg.evaluate("__sim.adim(1/30)")
        cdp.send('Input.dispatchTouchEvent', {'type':'touchEnd','touchPoints':[]}); pg.evaluate("__sim.adim(1/30)"); return True
    for ak in AK:
        if ak.startswith('balonMenu'):
            a0 = int(ak.split(':')[1]) if ':' in ak else 0; s0 = pg.evaluate("(a) => __basla(a)", a0); print('başlangıç', json.dumps(s0, ensure_ascii=False)); pg.evaluate("__sim.crew('balon')"); o = pg.evaluate("__git(95, 5)"); yaz(ak, o); e = o[-1]; ok(f'{ak}: balon basıldı, doldu', e['dis'] > 0.9 and e['dolu'] > 0.5, f"{s0['twa']}° → {e['twa']}°"); ok(f'{ak}: flok sarıldı', e['furl'] > 0.9)
            pg.evaluate("__log.length = 0; __sim.crew('balon')"); o = pg.evaluate("__git(75, 5)"); yaz(ak + ' indir', o); e = o[-1]; ok(f'{ak}: balon indi, torbada', e['dis'] < 0.03 and e['bal'] < 0.03)
        elif ak == 'balonParmak':
            s0 = pg.evaluate("() => __basla(140)"); print('başlangıç', json.dumps(s0, ensure_ascii=False)); pg.evaluate("__sim.crew('balonDonat')"); o = pg.evaluate("__git(22, 5)"); yaz('donat', o); pg.evaluate("() => { const b = document.getElementById('b-lines'); if (b && !document.body.classList.contains('dr')) b.click(); __kare(); }"); pg.evaluate("__log.length = 0")
            for i in range(9):
                r = cek('balMandar', 0.62); o = pg.evaluate("__git(4, 2)"); 
                if not r: print('    balMandar şeridi görünmüyor'); break
                if o[-1]['bal'] > 0.97: break
            yaz('mandar elle', o); e = pg.evaluate("__git(14, 7)")[-1]; ok('parmakla: mandar tepede', e['bal'] > 0.95, str(e['bal'])); ok('parmakla: balon doldu', e['dolu'] > 0.5, json.dumps(e, ensure_ascii=False))
        elif ak.startswith('ayiMenu'):
            a0 = int(ak.split(':')[1]) if ':' in ak else 0; s0 = pg.evaluate("(a) => __basla(a)", a0); print('başlangıç', json.dumps(s0, ensure_ascii=False)); pg.evaluate("__sim.crew('ayi')"); o = pg.evaluate("__git(80, 5)"); yaz(ak, o); e = o[-1]; ok(f'{ak}: flok bumbanın karşısında dolu', e['flok'] * e['bumba'] < 0 and abs(e['flok']) > 45 and abs(e['bumba']) > 45, f"bumba {e['bumba']} flok {e['flok']}"); ok(f'{ak}: gönder takılı', e['gon'] != 0)
        elif ak == 'ayiParmak':
            s0 = pg.evaluate("() => __basla(172)"); print('başlangıç', json.dumps(s0, ensure_ascii=False)); ruz = 'jibS' if s0['bumba'] < 0 else 'jibP'; alt = 'jibP' if ruz == 'jibS' else 'jibS'; cek(alt, -0.6); pg.evaluate("__git(1)")
            for i in range(6):
                cek(ruz, 0.6); o = pg.evaluate("__git(3, 1)")
                if abs(o[-1]['flok']) > 40 and o[-1]['flok'] * o[-1]['bumba'] < 0: break
            o = pg.evaluate("__git(15, 5)"); yaz('ayı bacağı elle', o); e = o[-1]; ok('parmakla: flok karşıda dolu', e['flok'] * e['bumba'] < 0 and abs(e['flok']) > 40, f"bumba {e['bumba']} flok {e['flok']}")
    print('sayfa hataları', logs[:4]); b.close()
print('SONUÇ:', 'hepsi geçti' if not kotu else f'{kotu} HATA')
