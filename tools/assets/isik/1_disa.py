# 1/3: teknelerin duran parçalarını (yelken, halat, direk, bumba, dümen dışında) üçgen olarak dışarı alır. Sıra: 1_disa.py, 2_pisir.py b55,b65,…, 3_paket.py
import os, sys, json, base64, numpy as np
BU = os.path.dirname(os.path.abspath(__file__)); CIK = os.environ.get('ISIK_ARA', '/tmp/isik'); os.makedirs(CIK, exist_ok=True); sys.path.insert(0, os.path.join(BU, '../../tests'))
import shot
from playwright.sync_api import sync_playwright
port = shot.serve(); IDS = sys.argv[1].split(',') if len(sys.argv) > 1 else ['b55','b65','b76','b86','b95','b104','b116','b125','b137','b152']
JS = """(id) => { const G = __sim; G.set.boat = id; G.start('seyir'); __run(1); const R = G.model, M = R.M, root = R.root, ad = {}; for (const k in M) if (M[k] && M[k].isMaterial) ad[M[k].uuid] = k;
  const dis = new Set(['keel','wire','ropeHL','sailMain','sailMainB','sailJib','sailRoll','sailBag','sailBal','flag','inst','navR','navG','navW','navA','kubbe','canta','steel','alu','rubber','orange','demir','direk','?']);
  const T = [], A = [], C = [], say = {}; const c1 = document.createElement('canvas'); c1.width = c1.height = 8; const cx = c1.getContext('2d', { willReadFrequently: true });
  const renk = {}; const lin = (v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
  for (const m of root.children) { if (!m.isMesh || m.isInstancedMesh || !m.visible) continue; const k = ad[m.material.uuid] || '?'; if (dis.has(k) || k.startsWith('rope') || m.name === 'direk') { say['-' + k + ':' + (m.name || '')] = (say['-' + k + ':' + (m.name || '')] || 0) + 1; continue; }
    if (!renk[k]) { const c = m.material.color, r = [c.r, c.g, c.b]; if (m.material.map && m.material.map.image) { try { cx.drawImage(m.material.map.image, 0, 0, 8, 8); const d = cx.getImageData(0, 0, 8, 8).data; let s = [0, 0, 0]; for (let i = 0; i < 64; i++) for (let q = 0; q < 3; q++) s[q] += lin(d[i * 4 + q]) / 64; for (let q = 0; q < 3; q++) r[q] *= s[q]; } catch (e) { } } renk[k] = r; }
    m.updateMatrix(); const P = m.geometry.attributes.position, I = m.geometry.index, n = I ? I.count : P.count, e = m.matrix.elements; say[k] = (say[k] || 0) + n / 3;
    for (let i = 0; i < n; i++) { const j = I ? I.getX(i) : i, x = P.getX(j), y = P.getY(j), z = P.getZ(j); T.push(e[0]*x+e[4]*y+e[8]*z+e[12], e[1]*x+e[5]*y+e[9]*z+e[13], e[2]*x+e[6]*y+e[10]*z+e[14]); if (i % 3 === 0) { A.push(...renk[k]); C.push(k === 'saydam' ? 1 : 0); } } }
  const b = (a) => { const u = new Uint8Array(new Float32Array(a).buffer); let s = ''; for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode.apply(null, u.subarray(i, i + 32768)); return btoa(s); };
  return { k: R.k, say, renk, gv: __sim.U ? null : null, T: b(T), A: b(A), C: b(C) }; }"""
with sync_playwright() as p:
    b = p.chromium.launch(args=['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
    pg = b.new_page(viewport={'width':200,'height':300}, device_scale_factor=1); logs=[]
    pg.on('pageerror', lambda e: logs.append('PE ' + str(e)[:400])); pg.add_init_script("window.__manual = true;")
    pg.route('https://cdn.jsdelivr.net/**', lambda r: r.fulfill(path=os.path.join(shot.THREE_DIR, r.request.url.split('/')[-1]), content_type='application/javascript', headers={'Access-Control-Allow-Origin':'*'})); pg.route('https://fonts.*/**', lambda r: r.abort()); pg.route('https://*.open-meteo.com/**', lambda r: r.abort())
    pg.goto(f'http://127.0.0.1:{port}/index.html'); pg.wait_for_function("window.__sim && (window.__sim.ready || window.__simError)", timeout=120000)
    pg.evaluate("() => { let t = performance.now(); window.__run = (n) => { for (let i = 0; i < n; i++) { t += 33; __sim.frame(t); } }; document.body.classList.add('ready'); __run(1); }")
    for id in IDS:
        r = pg.evaluate(JS, id); T = np.frombuffer(base64.b64decode(r['T']), np.float32).reshape(-1, 3, 3); A = np.frombuffer(base64.b64decode(r['A']), np.float32).reshape(-1, 3)
        np.savez(CIK + '/%s.npz' % id, T=T, A=A, C=np.frombuffer(base64.b64decode(r['C']), np.float32), k=np.array(r['k'])); print(id, T.shape[0], [round(x,3) for x in r['k']], T.reshape(-1,3).min(0).round(2), T.reshape(-1,3).max(0).round(2), json.dumps(r['say'])[:700] if id in ('b76','b116') else '', flush=True)
    print(logs[:3]); b.close()
