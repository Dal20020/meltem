# Balon oyunda: basış, dolu, öpücük, pupa, kavança, indirme. t_balon.py [ETİKET] [görünüşler] (TEKNE=b104, ARAYUZ=1)
import sys, json, time, os
sys.path.insert(0, __import__('os').path.dirname(__import__('os').path.abspath(__file__)))
import shot
from playwright.sync_api import sync_playwright
from PIL import Image
port = shot.serve(); TAG = sys.argv[1] if len(sys.argv) > 1 else 'bal'; SEL = sys.argv[2].split(',') if len(sys.argv) > 2 else None; W, H = 390, 844
# ad, kip, yaw, pitch, uzaklık, işlem
V0 = os.environ.get('KISA')
V = [['bas1', 'takip', 0.5, 0.16, 17, 'bas1'], ['bas2', 'takip', 0.5, 0.16, 17, 'bas2'], ['dolu', 'takip', 0.4, 0.14, 19, 'dolu'], ['on', 'takip', 2.7, 0.10, 21, ''], ['yan', 'takip', 1.5, 0.12, 21, ''], ['dumen', 'dumenci', 0, 0.3, 17, ''], ['pupa', 'takip', 0.15, 0.16, 19, 'pupa'], ['pupa_on', 'takip', 2.9, 0.08, 21, ''], ['opucuk', 'takip', 2.4, 0.12, 19, 'opucuk'], ['apaz', 'takip', 0.7, 0.13, 20, 'apaz'], ['sonuk', 'takip', 0.7, 0.13, 20, 'sonuk'], ['kavanca', 'takip', 0.2, 0.2, 19, 'kavanca'], ['kavanca2', 'takip', 0.2, 0.2, 19, 'kavanca2'], ['indir', 'takip', 0.6, 0.18, 17, 'indir'], ['indir2', 'takip', 2.3, 0.2, 14, '']]
JS = r"""(k) => { const G = __sim, s = G.s, bek = (f, n) => { let i = 0; while (!f() && i++ < n) __run(6); return i; }; let n = 0;
  if (k === 'bas1') { G.crew('balon'); n = bek(() => s.L.balMandar > 0.55, 200); } if (k === 'bas2') n = bek(() => s.bal.dolu > 0.45, 200);
  if (k === 'dolu') { n = bek(() => !G.crewBusy(), 300); __run(200); } if (k === 'pupa') { __don(175, 260); } if (k === 'opucuk') { __don(145, 260); s.autoBal = false; const c = s.bal.yan > 0 ? 'balS' : 'balP'; s.L[c] = s.bal.idS + 0.062; __run(150); }
  if (k === 'apaz') { s.autoBal = true; __don(118, 320); } if (k === 'sonuk') { s.autoBal = false; const c = s.bal.yan > 0 ? 'balS' : 'balP'; s.L[c] = Math.min(1, s.L[c] + 0.35); __run(130); }
  if (k === 'kavanca') { s.autoBal = true; __don(155, 260); G.crew('balonKavanca'); n = bek(() => s.bal.gec > 0, 300); __run(70); } if (k === 'kavanca2') { n = bek(() => !G.crewBusy(), 400); __run(120); } if (k === 'indir') { G.crew('balon'); n = bek(() => s.L.balMandar < 0.62, 300); } return [n, __dur()]; }"""
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', headless=True, args=['--host-resolver-rules=MAP fonts.googleapis.com 127.0.0.1:9, MAP fonts.gstatic.com 127.0.0.1:9', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox', '--no-proxy-server', '--disable-background-networking'])
    pg = b.new_context(viewport={'width': W, 'height': H}, device_scale_factor=2, has_touch=True, is_mobile=True).new_page(); logs = []
    pg.on('pageerror', lambda e: logs.append('PAGEERROR ' + str(e)[:300])); pg.on('console', lambda m: logs.append(m.type + ': ' + m.text[:300]) if m.type in ('error', 'warning') and 'ERR_' not in m.text and 'GPU stall' not in m.text else None); pg.add_init_script("window.__manual = true;")
    pg.goto(f'http://127.0.0.1:{port}/index.html'); pg.wait_for_function("window.__sim && (window.__sim.ready || window.__simError)", timeout=180000); print(pg.evaluate("window.__simError||''"), logs[:4])
    # __run: ucuz kare (çözünürlük çok düşük), __net: tam çözünürlükte birkaç kare
    pg.evaluate("""() => { const G = __sim; let t = performance.now(); window.__run = (n) => { for (let i = 0; i < n; i++) { t += 1000 / 30; G.ff(1 / 30); G.rig.update(G.s, 1 / 30, G.simT, G.model.root.matrixWorld); } }; window.__net = (n) => { for (let i = 0; i < n; i++) { t += 1000 / 60; G.frame(t); } }; document.body.classList.add('ready'); __net(2); }"""); pg.click('#start [data-start=seyir]')
    pg.evaluate("""(u) => { const G = __sim; G.setScale(0.6); if (!u) document.getElementById('hud').style.visibility = 'hidden'; const s = G.s, d = 57.2958;
      window.__dur = () => ({ twa: +(s.twa * d).toFixed(0), awa: +(s.awa * d).toFixed(0), bumba: +(s.boom * d).toFixed(0), dolu: +s.bal.dolu.toFixed(2), kiv: +s.bal.kivrim.toFixed(2), gon: s.bal.gon, gonA: +s.bal.gonA.toFixed(0), yan: s.bal.yan, dis: +s.bal.disari.toFixed(2), h: +s.L.balMandar.toFixed(2), P: +s.L.balP.toFixed(2), S: +s.L.balS.toFixed(2), kn: +(s.sog / 0.5144).toFixed(2), phi: +(s.phi * d).toFixed(0), msg: document.getElementById('toast').textContent });
      window.__don = (twa, n) => { G.pilot = { twa, side: s.twa >= 0 ? 1 : -1 }; __run(n); }; }""", os.environ.get('ARAYUZ')); ims = []
    if os.environ.get('TEKNE'): pg.evaluate("(id) => { __sim.set.boat = id; __sim.changeBoat(id); __net(2); }", os.environ['TEKNE'])
    pg.evaluate("""() => { const G = __sim, s = G.s; G.set.windKn = 12; G.apply.wind(true); G.jumpTo(13300, -30300, true); const W = G.set.windDir * Math.PI / 180; s.psi = W - 2.55; s.u = 2.6; s.autoMain = s.autoJib = s.autoTune = s.autoDumen = true; G.cam.heading = s.psi; __don(145, 200); }""")
    for v in V:
        if V0 and v[0] == V0: break
        t = time.time()
        if v[5]: r = pg.evaluate(JS, v[5]); print('  ', v[5], json.dumps(r, ensure_ascii=False), '%.0f s' % (time.time() - t), flush=True)
        if SEL and v[0] not in SEL: continue
        t = time.time(); pg.evaluate("""(v) => { const G = __sim; G.cam.mode = v[1]; G.cam.yaw = v[2]; G.cam.pitch = v[3]; G.cam.dist = v[4] * (G.BD.spec.boy / 7.6); if (G.ekip) G.ekip.attach(G.model); G.camSnap(); __net(9); }""", v)
        f = f'/tmp/{TAG}_{v[0]}.png'; pg.screenshot(path=f, timeout=240000); ims.append(Image.open(f).convert('RGB').resize((W * 5 // 4, H * 5 // 4))); print(v[0], '%.0f s' % (time.time() - t), flush=True)
    print(pg.evaluate("JSON.stringify((__sim.shaderErrors||[]).slice(0,2))")[:900], list(dict.fromkeys(logs))[:5]); b.close()
w, h = ims[0].size; n = len(ims); c = n if n <= 4 else (n + 1) // 2; S = Image.new('RGB', (w * c, h * ((n + c - 1) // c))); [S.paste(i, ((k % c) * w, (k // c) * h)) for k, i in enumerate(ims)]; S.save(f'/tmp/{TAG}_sheet.png'); print(S.size)
