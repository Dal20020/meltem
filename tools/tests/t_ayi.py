# Pupa ve ayı bacağı oyunda: sönük flok, ekip komutu, gönder, kavança; halat şeritleri görünür. t_ayi.py [ETİKET] [görünüşler] (TEKNE=b116)
import sys, json, time, os
sys.path.insert(0, __import__('os').path.dirname(__import__('os').path.abspath(__file__)))
import shot
from playwright.sync_api import sync_playwright
from PIL import Image
port = shot.serve(); TAG = sys.argv[1] if len(sys.argv) > 1 else 'ayi'; SEL = sys.argv[2].split(',') if len(sys.argv) > 2 else None; W, H = 390, 844
# ad, kip, yaw, pitch, uzaklık, hazırlık
V = [['pupa', 'takip', 0.25, 0.22, 15, 'pupa'], ['ayi', 'takip', 0.25, 0.22, 15, 'ayi'], ['ayi_on', 'takip', 2.9, 0.14, 15, ''], ['ayi_ust', 'takip', 0.6, 0.75, 13, ''], ['ayi_dumen', 'dumenci', 0, 0.2, 17, ''], ['on', 'takip', 1.5, 0.35, 13, 'on'], ['orta', 'takip', 0.1, 0.55, 9, 'orta'], ['rustu', 'takip', 0.1, 0.55, 9, 'rustu']]
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', headless=True, args=['--host-resolver-rules=MAP fonts.googleapis.com 127.0.0.1:9, MAP fonts.gstatic.com 127.0.0.1:9', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox', '--no-proxy-server', '--disable-background-networking'])
    pg = b.new_context(viewport={'width': W, 'height': H}, device_scale_factor=2, has_touch=True, is_mobile=True).new_page(); logs = []
    pg.on('pageerror', lambda e: logs.append('PAGEERROR ' + str(e)[:300])); pg.on('console', lambda m: logs.append(m.type + ': ' + m.text[:300]) if m.type in ('error', 'warning') and 'ERR_' not in m.text and 'GPU stall' not in m.text else None); pg.add_init_script("window.__manual = true;")
    pg.goto(f'http://127.0.0.1:{port}/index.html'); pg.wait_for_function("window.__sim && (window.__sim.ready || window.__simError)", timeout=180000); print(pg.evaluate("window.__simError||''"), logs[:4])
    pg.evaluate("""() => { const G = __sim; let t = performance.now(); window.__run = (n) => { for (let i = 0; i < n; i++) { t += 1000 / 60; G.frame(t); } }; document.body.classList.add('ready'); __run(2); }"""); pg.click('#start [data-start=seyir]')
    pg.evaluate("""() => { const G = __sim; G.setScale(0.6);
      window.__dur = () => { const s = G.s, d = 57.2958; return { twa: +(s.twa * d).toFixed(0), awa: +(s.awa * d).toFixed(0), bumba: +(s.boom * d).toFixed(0), flok: +(s.jib * d).toFixed(0), gonder: s.gonder, ayi: s.ayi, kel: !!s.kelebek, ort: +(s.ort || 0).toFixed(2), kn: +(s.sog / 0.5144).toFixed(2), phi: +(s.phi * d).toFixed(0), mk: s.mainKey, jk: s.jibKey, L: [s.L.mainP, s.L.mainS, s.L.jibP, s.L.jibS].map((x) => +x.toFixed(2)), on: +s.L.preventer.toFixed(2) }; };
      window.__seyir = (twa, sn) => { const s = G.s; G.pilot = { twa: Math.abs(twa), side: twa >= 0 ? 1 : -1 }; for (let i = 0; i < sn; i++) { G.ff(1); } }; }"""); ims = []
    if os.environ.get('TEKNE'): pg.evaluate("(id) => { __sim.set.boat = id; __sim.changeBoat(id); __run(2); }", os.environ['TEKNE'])
    pg.evaluate("""() => { const G = __sim, s = G.s; G.set.windKn = 13; G.apply.wind(true); G.jumpTo(13300, -30300, true); const W = G.set.windDir * Math.PI / 180; s.psi = W - 3.0; s.u = 2.6; s.autoMain = s.autoJib = s.autoTune = true; G.cam.heading = s.psi; __seyir(174, 14); }""")
    for v in V:
        if v[5]:
            r = pg.evaluate("""(k) => { const G = __sim, s = G.s; if (k === 'ayi') { G.crew('ayi'); for (let i = 0; i < 16; i++) G.ff(1); } if (k === 'on') { G.crew('onleyici'); for (let i = 0; i < 6; i++) G.ff(1); }
              if (k === 'orta' || k === 'rustu') { G.crew('onleyici'); for (let i = 0; i < 5; i++) G.ff(1); if (s.kelebek) { G.crew('ayi'); for (let i = 0; i < 6; i++) G.ff(1); } __seyir(60, 14); s.autoMain = false; if (k === 'orta') { s.L.mainP = s.L.mainS = 0; } else { const w = s.twa > 0 ? 'mainS' : 'mainP', z = w === 'mainS' ? 'mainP' : 'mainS'; s.L[w] = 0; s.L[z] = 0.9; } for (let i = 0; i < 5; i++) G.ff(1); }
              return __dur(); }""", v[5]); print('  ', v[5], json.dumps(r), flush=True)
        if SEL and v[0] not in SEL: continue
        t = time.time()
        r = pg.evaluate("""(v) => { const G = __sim; G.cam.mode = v[1]; G.cam.yaw = v[2]; G.cam.pitch = v[3]; G.cam.dist = v[4]; if (G.ekip) G.ekip.attach(G.model); G.camSnap(); __run(12); return __dur(); }""", v)
        f = f'/tmp/{TAG}_{v[0]}.png'; pg.screenshot(path=f, timeout=240000); ims.append(Image.open(f).convert('RGB').resize((W * 5 // 4, H * 5 // 4))); print(v[0], json.dumps(r), '%.0f s' % (time.time() - t), flush=True)
    print(pg.evaluate("JSON.stringify((__sim.shaderErrors||[]).slice(0,2))")[:900], list(dict.fromkeys(logs))[:5]); b.close()
w, h = ims[0].size; n = len(ims); c = n if n <= 4 else (n + 1) // 2; S = Image.new('RGB', (w * c, h * ((n + c - 1) // c))); [S.paste(i, ((k % c) * w, (k // c) * h)) for k, i in enumerate(ims)]; S.save(f'/tmp/{TAG}_sheet.png'); print(S.size)
