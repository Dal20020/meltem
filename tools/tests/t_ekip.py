# Çalışan ekip: istenen işi yaptırır, güverteye yakın kameradan ardışık kareler alır. t_ekip.py ETİKET senaryo[,senaryo] (TEKNE=b76, KN=12)
import sys, json, time, os
sys.path.insert(0, __import__('os').path.dirname(__import__('os').path.abspath(__file__)))
import shot
from playwright.sync_api import sync_playwright
from PIL import Image, ImageDraw
port = shot.serve(); TAG = sys.argv[1]; SEN = sys.argv[2].split(','); W, H = int(os.environ.get('EN', 420)), int(os.environ.get('BOY', 420)); KN = os.environ.get('KN', '12')
# senaryo: [hazırlık js, [(kare adı, çalıştırılacak js, saniye)], kamera [x, y, z, bak x, y, z, açı] gerçek metre tekne ekseninde]
Y = 'const G = __sim, s = G.s, ph = G.ph;'
CAM = {'on1': [-0.75, 1.45, 0.30, 0.75, 1.20, 0.85, 34], 'on2': [-0.65, 1.55, 1.10, 0.60, 1.25, 1.75, 34], 'dik1': [1.7, 1.75, -0.9, 0.85, 1.25, 0.0, 40], 'yuz': [-0.45, 1.75, 2.1, 0.55, 1.35, 1.55, 24], 'yuz2': [0.9, 2.0, 2.6, 0.0, 1.35, 1.2, 22], 'el': [1.3, 2.3, -0.1, 0.12, 2.0, -0.78, 26], 'arka': [-3.0, 3.3, 3.9, 0.1, 0.9, 0.3, 48], 'genisK': [1.5, 4.2, 6.6, 0, 0.9, 0.2, 46], 'genis': [6.2, 3.6, 0.6, -0.1, 1.5, -0.9, 50], 'lee': [-2.3, 1.9, -0.5, -0.35, 1.05, 0.65, 44], 'direkS': [2.5, 2.7, 0.9, 0.1, 2.0, -0.75, 50], 'basS': [2.4, 2.6, -1.0, 0, 1.0, -2.5, 52], 'havuz': [-1.9, 2.3, 3.4, 0.2, 0.9, 0.6, 46], 'havuzS': [1.9, 2.3, 3.4, -0.2, 0.9, 0.6, 46], 'direk': [-2.6, 2.4, 1.6, 0, 1.9, -0.8, 50], 'bas': [-2.6, 2.6, -0.4, 0.2, 1.0, -2.6, 50], 'onden': [0.4, 2.2, -3.6, 0, 1.2, 0.6, 50], 'kic': [0.5, 2.4, 4.6, 0, 1.0, 0.4, 50], 'yan': [-4.6, 2.2, 0.6, 0, 1.3, 0.2, 48]}
S = {
  'kalk': ["s.autoJib = false; __k = s.twa > 0 ? 'jibP' : 'jibS'; s.L[__k] = 0.55;", [('0', "G.emir(__k, 0.25);", 0.45)] + [(str(i), '', 0.3) for i in range(1, 12)], 'havuz'],
  'direge': ["s.autoMain = false; s.L.mainSheet = 0.9; s.L.halyard = 0.5; s.L.vang = 0;", [('0', "G.emir('halyard', 0.5);", 0.6)] + [(str(i), '', 0.62) for i in range(1, 12)], 'genis'],
  'donus': ["s.autoMain = false; s.L.mainSheet = 0.9; s.L.halyard = 0.9; s.L.vang = 0; G.emir('halyard', 0.09); __sn(9);", [('0', "s.autoMain = true;", 1.0)] + [(str(i), '', 0.6) for i in range(1, 12)], 'genis'],
  'jest': ["", [('0', "for (const q of G.ekip.gem.Q) if (q.jest) q.jest.t = 0.05;", 0.9)] + [(str(i), "for (const q of G.ekip.gem.Q) if (q.jest && !q.jest.ad) q.jest.t = 0.05;", 1.1) for i in range(1, 8)], 'havuz'],
  'otur': ['', [('otur', '', 3)], 'havuz'],
  'flok': ["s.autoJib = false; __k = s.twa > 0 ? 'jibP' : 'jibS'; s.L[__k] = 0.75;", [('yuru', "__cek = [__k, 0.0]; __cek[1] = 0.35;", 0.7), ('elle', '', 1.0), ('kol', "__cek[1] = 0.22;", 2.2), ('nobet', '__cek = null;', 1.6)], 'lee'],
  'laska': ["s.autoJib = false; __k = s.twa > 0 ? 'jibP' : 'jibS'; s.L[__k] = 0.2;", [('laska1', "__cek = [__k, -0.25];", 1.8), ('laska2', '', 0.5)], 'lee'],
  'ana': ["s.autoMain = false; s.L.mainSheet = 0.6;", [('ana1', "__cek = ['mainSheet', 0.25];", 1.6), ('ana2', '', 0.5)], 'havuz'],
  'mandar': ["s.autoMain = false; s.L.mainSheet = 0.9; s.L.halyard = 0.15;", [('yol', "__cek = ['halyard', 0.16];", 1.6), ('bas1', '', 2.6), ('bas2', '', 0.35), ('bas3', '', 0.35)], 'direkS'],
  'camadan': ["s.autoMain = false; s.L.mainSheet = 0.9; s.L.halyard = 0.85;", [('cam1', "__cek = ['reef1', 0.12];", 4.2), ('cam2', '', 0.5)], 'direkS'],
  'balon': ["", [('yol', "G.crew('balon');", 2.2), ('torba', '', 2.6), ('torba2', '', 0.4), ('vira', '', 3.8), ('vira2', '', 0.4), ('sonra', '', 5)], 'basS'],
  'film': ["", [('0', "G.crew('balon');", 0.8)] + [(str(i), '', 1.5) for i in range(1, 12)], 'genis'],
  'filmk': ["G.balonUcur();", [('0', "G.crew('balonKavanca');", 3)] + [(str(i), '', 1.6) for i in range(1, 12)], 'genis'],
  'filmt': ["s.autoJib = true; s.autoDumen = false; G.pilot = null; G.tillerHeld = true;", [('0', "s.rudderCmd = s.twa > 0 ? 0.75 : -0.75;", 1.2), ('1', '', 1.2), ('2', '', 1.2), ('3', '', 1.0), ('4', "s.rudderCmd = 0; G.tillerHeld = false; s.autoDumen = true; G.dumenTut();", 1.2), ('5', '', 1.2), ('6', '', 1.2), ('7', '', 1.5)], 'genisK'],
  'uc': ["s.autoJib = false; s.autoMain = false; __k = s.twa > 0 ? 'jibP' : 'jibS'; s.L[__k] = 0.75;", [('kol', "__cek = [__k, 0.30];", 3.0), ('ana', "__cek = ['mainSheet', 0.12];", 3.2), ('mandar', "s.L.halyard = 0.3; __cek = ['halyard', 0.10];", 4.4)], 'arka'],
  'bagli': ["s.moored = true; s.moorX = s.x + Math.sin(s.psi) * 7; s.moorZ = s.z - Math.cos(s.psi) * 7;", [('koc', "__ozel = 'koc';", 5), ('koc2', '', 0.4)], 'basS'],
  'kavanca': ["G.balonUcur();", [('gon1', "s.bal.gec = 3.2;", 1.4), ('gon2', '', 0.6)], 'basS'],
  'topla': ["G.balonUcur();", [('top1', "G.crew('balon');", 9), ('top2', '', 1.5), ('top3', '', 0.4), ('top4', '', 2)], 'basS'],
  'sarma': ["s.autoJib = false;", [('sar1', "__cek = ['furl', 0.2];", 2.0), ('sar2', '', 0.4)], 'havuz'],
  'tramola': ["s.autoJib = true; s.autoDumen = false; G.pilot = null; G.tillerHeld = true;", [('t1', "s.rudderCmd = s.twa > 0 ? 0.8 : -0.8;", 1.8), ('t2', '', 1.4), ('t3', '', 1.4), ('t4', "s.rudderCmd = 0; G.tillerHeld = false; s.autoDumen = true; G.dumenTut();", 2.5)], 'kic'],
}
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', headless=True, args=['--host-resolver-rules=MAP fonts.googleapis.com 127.0.0.1:9, MAP fonts.gstatic.com 127.0.0.1:9', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox'])
    pg = b.new_context(viewport={'width': W, 'height': H}, device_scale_factor=2, has_touch=True, is_mobile=True).new_page(); logs = []
    pg.on('pageerror', lambda e: logs.append('PAGEERROR ' + str(e)[:300])); pg.on('console', lambda m: logs.append(m.type + ': ' + m.text[:300]) if m.type in ('error', 'warning') and 'ERR_' not in m.text and 'GPU stall' not in m.text else None); pg.add_init_script("window.__manual = true;")
    pg.goto(f'http://127.0.0.1:{port}/index.html'); pg.wait_for_function("window.__sim && (window.__sim.ready || window.__simError)", timeout=180000); print(pg.evaluate("window.__simError||''"), logs[:4])
    pg.evaluate("""() => { const G = __sim; let t = performance.now(); window.__cek = null; const v = G.model.root.position.clone();
      window.__adim = (dt) => { if (window.__cek) G.haul(__cek[0], __cek[1] * dt * 3); G.ff(dt); if (window.__ozel) G.ekip.gem.is(__ozel, 1); G.ekip.update(G.s, dt, G.simT, G.model.root.matrixWorld, { benim: false, odak: null, kam: null, rig: G.rig }); G.rig.update(G.s, dt, G.simT, G.model.root.matrixWorld); };
      window.__sn = (sn) => { for (let i = 0; i < Math.round(sn * 40); i++) { t += 25; __adim(1 / 40); } };
      window.__kam = (c) => { G.camSnap(); const m = G.model, k = m.k, a = v.clone().set(c[0] / k[0], c[1] / k[1], c[2] / k[2]).applyMatrix4(m.root.matrixWorld), d = v.clone().set(c[3] / k[0], c[4] / k[1], c[5] / k[2]).applyMatrix4(m.root.matrixWorld), o = G.org || { x: 0, z: 0 }; G.freeCam = [a.x + o.x, a.y, a.z + o.z, d.x + o.x, d.y, d.z + o.z, c[6]]; };
      window.__net = (n) => { for (let i = 0; i < n; i++) { t += 1; G.frame(t); } }; }""")
    print(pg.evaluate("() => ({ haul: typeof __sim.haul, org: !!__sim.org })"))
    if os.environ.get('TEKNE'): pg.evaluate("(id) => { __sim.set.boat = id; __sim.changeBoat(id); __net(2); }", os.environ['TEKNE'])
    pg.evaluate("""(kn) => { const G = __sim, s = G.s; G.setScale(0.75); document.getElementById('hud').style.visibility = 'hidden'; G.set.windKn = kn; G.apply.wind(true); G.set.time = 'gunduz'; if (G.apply.time) G.apply.time(true); else if (G.apply.sky) G.apply.sky(); G.jumpTo(13300, -30300, true); }""", int(KN)); ims = []
    for tk, sen in [(k, q) for k in (os.environ.get('TEKNELER') or '-').split(',') for q in SEN]:
        if tk != '-' and tk != globals().get('sonT'): pg.evaluate("(id) => { __sim.set.boat = id; __sim.changeBoat(id); __net(2); }", tk); sonT = tk
        hz, kareler, kam = S[sen]; kam = os.environ.get('KAM', kam); twa = float(os.environ.get('TWA', 150 if sen in ('balon', 'kavanca', 'topla') else 55)); c = CAM[kam]
        pg.evaluate("""([hz, twa]) => { const G = __sim, s = G.s, W = G.set.windDir * Math.PI / 180, t = twa / 57.2958; window.__cek = null; window.__ozel = null; G.s.moored = false; G.tillerHeld = false; s.psi = W - t; s.u = 2.2; s.L.halyard = 1; s.L.reef1 = s.L.reef2 = 0; s.L.furl = 0; s.autoMain = s.autoJib = s.autoTune = s.autoDumen = true; G.pilot = { twa, side: 1 }; for (let i = 0; i < 240; i++) G.ff(1 / 30); s.crew = 1; G.ekip.attach(G.model); __sn(0.2); (0, eval)('var __k; (() => { const G = __sim, s = G.s; ' + hz + ' })()'); __sn(0.1); }""", [hz, twa])
        for ad, js, sn in kareler:
            t0 = time.time(); r = pg.evaluate("""([js, sn, c]) => { (0, eval)('(() => { const G = __sim, s = G.s; ' + js + ' })()'); __sn(sn); const k = Math.cbrt(__sim.model.k[0] * __sim.model.k[1] * __sim.model.k[2]); __kam(c.map((q, i) => i === 6 ? q : i === 1 || i === 4 ? q + (k - 1) * 0.9 : q * (0.55 + 0.45 * k) * (Math.abs(q) > 1.4 || i === 2 || i === 5 ? 1 : 1))); __net(8); const Q = __sim.ekip.gem ? __sim.ekip.gem.Q.slice(1).map((q) => [q.gorev ? q.gorev.id : '-', q.mod, +q.x.toFixed(2), +q.z.toFixed(2), +(q.H.p.y - q.y).toFixed(2), q.ist.diz, q.yol.length]) : 0; const s = __sim.s, d = 57.2958; Q.push({ M: +s.ekipM.toFixed(2), crew: +s.crew.toFixed(2), P: Math.round(s.ekipP), yatma: +(s.phi * d).toFixed(1), kic: +(s.pitch * d).toFixed(2), kn: +(s.u / 0.5144).toFixed(1) }); return Q; }""", [js, sn, c])
            f = f'/tmp/{TAG}_{tk}_{sen}_{ad}.png'; pg.screenshot(path=f, timeout=240000); im = Image.open(f).convert('RGB'); ImageDraw.Draw(im).text((10, 8), f'{tk} {sen}/{ad}', fill=(255, 60, 20)); ims.append(im); print(tk, sen, ad, json.dumps(r, ensure_ascii=False), '%.0f s' % (time.time() - t0), flush=True)
    print(pg.evaluate("JSON.stringify((__sim.shaderErrors||[]).slice(0,2))")[:900], list(dict.fromkeys(logs))[:5]); b.close()
w, h = ims[0].size; n = len(ims); c = int(os.environ.get('SUT', min(4, n))); A = Image.new('RGB', (w * c, h * ((n + c - 1) // c))); [A.paste(i, ((k % c) * w, (k // c) * h)) for k, i in enumerate(ims)]
k = min(1, 2000 / A.size[0]); A = A.resize((int(A.size[0] * k), int(A.size[1] * k))); A.save(f'/tmp/{TAG}_sheet.png'); print(A.size)
