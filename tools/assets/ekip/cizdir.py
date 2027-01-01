# ağları başsız Chrome'da çizer: ciz([[ad, [(konum, uv, üçgen, doku, normal, renk, alfa)]]...], 'çıktı.png', [açılar], bak=(y0, y1))
import sys, os, json, threading, http.server, functools
import numpy as np
BU = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.join(BU, '..', '..', 'tests'))
import shot
from playwright.sync_api import sync_playwright
KOK = BU
def dikler(V, T):
    n = np.zeros_like(V); a = np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]])
    for k in range(3): np.add.at(n, T[:, k], a)
    return n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9)
def acil(V, F, U, uv):      # köşe-uv çiftlerini ayırır, dörtgenleri böler
    m = {}; P = []; Q = []; T = []
    for f, u in zip(F, U):
        k = []
        for a, b in zip(f, u):
            if (a, b) not in m: m[(a, b)] = len(P); P.append(a); Q.append(b)
            k.append(m[(a, b)])
        T.append([k[0], k[1], k[2]]);
        if len(k) == 4: T.append([k[0], k[2], k[3]])
    return np.array(P), np.array(Q), np.array(T)
HTML = """<!doctype html><body style="margin:0;background:#8fb1cf"><canvas id=c></canvas><script type="importmap">{"imports":{"three":"/three.js"}}</script><script type="module">
import * as THREE from 'three'; const D = await (await fetch('/sahne.json')).json(); const W = D.w, H = D.h, nK = D.kisi.length, nA = D.aci.length; const r = new THREE.WebGLRenderer({ canvas: document.getElementById('c'), antialias: true, preserveDrawingBuffer: true }); r.setSize(W * nK * nA > 4000 ? W * nK * nA : W * nK * nA, H); r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap; r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.0; r.setScissorTest(true);
const L = new THREE.TextureLoader(), dok = {}; const dk = async (p, s) => { if (!p) return null; const k = p + s; if (!dok[k]) { const t = await L.loadAsync('/dosya' + p); t.colorSpace = s ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.anisotropy = 8; dok[k] = t; } return dok[k]; };
const buf = await (await fetch('/sahne.bin')).arrayBuffer();
for (let i = 0; i < nK; i++) { const S = new THREE.Scene(); S.background = new THREE.Color(0x9fbdd6); const gun = new THREE.DirectionalLight(0xfff1dc, 3.4); gun.position.set(4, 6, 5); gun.castShadow = true; gun.shadow.mapSize.set(2048, 2048); const c = gun.shadow.camera; c.left = c.bottom = -1.2; c.right = c.top = 1.2; c.near = 1; c.far = 14; gun.shadow.normalBias = 0.012; gun.target.position.set(0, 0.95, 0); S.add(gun, gun.target, new THREE.HemisphereLight(0xb9d3ee, 0x6d7a80, 1.5));
  for (const m of D.kisi[i].m) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(buf, m.p, m.n * 3), 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(buf, m.d, m.n * 3), 3)); g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(buf, m.u, m.n * 2), 2)); g.setIndex(new THREE.BufferAttribute(new Uint32Array(buf, m.t, m.k * 3), 1)); const M = new THREE.MeshStandardMaterial({ map: await dk(m.doku, 1), normalMap: await dk(m.nor, 0), color: m.renk || 0xffffff, roughness: m.r ?? 0.8, side: m.alfa ? THREE.DoubleSide : THREE.FrontSide, alphaTest: m.alfa ? 0.45 : 0 }); if (m.nor) M.normalScale.set(m.ns || 1, m.ns || 1); const q = new THREE.Mesh(g, M); q.castShadow = q.receiveShadow = true; S.add(q); }
  D.aci.forEach((a, j) => { const cam = new THREE.PerspectiveCamera(D.fov, W / H, 0.05, 50), y = (D.bak[0] + D.bak[1]) / 2, h = D.bak[1] - D.bak[0], d = h / 2 / Math.tan(D.fov * Math.PI / 360) * 1.06; cam.position.set(Math.sin(a) * d, y + d * 0.10, Math.cos(a) * d); cam.lookAt(0, y, D.bz || 0); const x = (i * nA + j) * W; r.setViewport(x, 0, W, H); r.setScissor(x, 0, W, H); r.render(S, cam); }); }
document.title = 'hazir'; </script>"""
def ciz(kisiler, cikti, aci=(0.5, 2.6), bak=(0, 1.75), w=330, h=640, fov=24, bz=0):
    B = b''; K = []
    for ad, L in kisiler:
        M = []
        for m in L:
            P, U, T = np.asarray(m['p'], np.float32), np.asarray(m['uv'], np.float32), np.asarray(m['t'], np.uint32); N = np.asarray(m['n'] if 'n' in m else dikler(P.astype(float), T), np.float32); q = {'n': len(P), 'k': len(T)}
            for a, X in (('p', P), ('d', N), ('u', U), ('t', T)): q[a] = len(B); B += X.tobytes()
            for a in ('doku', 'nor', 'renk', 'alfa', 'r', 'ns'):
                if a in m: q[a] = m[a]
            M.append(q)
        K.append({'ad': ad, 'm': M})
    S = json.dumps({'w': w, 'h': h, 'fov': fov, 'kisi': K, 'aci': list(aci), 'bak': bak, 'bz': bz}).encode()
    class E(http.server.BaseHTTPRequestHandler):
        def do_GET(s):
            p = s.path.split('?')[0]; tip = 'application/octet-stream'
            if p == '/': d, tip = HTML.encode(), 'text/html; charset=utf-8'
            elif p == '/sahne.json': d, tip = S, 'application/json'
            elif p == '/sahne.bin': d = B
            elif p == '/three.js': d, tip = open(os.path.join(shot.THREE_DIR, 'three.module.min.js'), 'rb').read(), 'text/javascript'
            elif p.startswith('/dosya'): d, tip = open(p[6:], 'rb').read(), 'image/png' if p.endswith('png') else 'image/jpeg'
            elif os.path.exists(os.path.join(shot.THREE_DIR, p[1:])): d, tip = open(os.path.join(shot.THREE_DIR, p[1:]), 'rb').read(), 'text/javascript'
            else: s.send_response(404); s.end_headers(); return
            s.send_response(200); s.send_header('Content-Type', tip); s.send_header('Content-Length', str(len(d))); s.end_headers(); s.wfile.write(d)
        def log_message(s, *a): pass
    sv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), E); threading.Thread(target=sv.serve_forever, daemon=True).start()
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path='/usr/bin/google-chrome', headless=True, args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox', '--disable-background-networking']); n = len(K) * len(aci); pg = b.new_page(viewport={'width': w * n, 'height': h}); L = []; pg.on('pageerror', lambda e: L.append(str(e))); pg.on('console', lambda m: L.append(m.text) if m.type == 'error' else None); pg.goto(f'http://127.0.0.1:{sv.server_port}/')
        try: pg.wait_for_function("document.title === 'hazir'", timeout=120000)
        except Exception as e: print('HATA', str(e)[:200], L[:4])
        pg.screenshot(path=cikti); b.close()
    sv.shutdown()
    if L: print(L[:3])
