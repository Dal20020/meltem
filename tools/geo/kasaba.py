# Sokak ağını ve yapıları üretip assets/kasaba.bin ve kasaba.json dosyalarına yazar; önizleme haritaları çizer.
# Kullanım: python3 tools/geo/kasaba.py [önizleme klasörü] [yalnız bu kasabalar, virgülle]
import base64, json, math, os, sys, time
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(os.path.dirname(HERE)); sys.path.insert(0, '/home/claude/sailtest')
import shot
from playwright.sync_api import sync_playwright
OUT = sys.argv[1] if len(sys.argv) > 1 else '/tmp/kasaba'; SEC = sys.argv[2].split(',') if len(sys.argv) > 2 else None; os.makedirs(OUT, exist_ok=True)
port = shot.serve(); js = open(os.path.join(HERE, 'kasaba.js'), encoding='utf-8').read(); t0 = time.time()
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', headless=True, args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox', '--no-proxy-server', '--host-resolver-rules=MAP fonts.googleapis.com 127.0.0.1:9, MAP fonts.gstatic.com 127.0.0.1:9'])
    pg = b.new_page(); pg.add_init_script("window.__manual = true;"); pg.goto(f'http://127.0.0.1:{port}/index.html'); pg.wait_for_function("window.__sim && (window.__sim.ready || window.__simError)", timeout=240000); print('açıldı %.0f s' % (time.time() - t0), pg.evaluate("window.__simError || ''")[:300])
    pg.evaluate("(s) => { const e = document.createElement('script'); e.textContent = s; document.head.appendChild(e); }", js); pg.set_default_timeout(900000)
    r = json.loads(pg.evaluate("""(sec) => { const t0 = performance.now(), S = kasabaUret(__sim.geo, sec ? { ad: sec } : null); const f = (v, k = 10) => Math.round(v * k) / k;
      const by = new Uint8Array(S.V * S.V / 8); for (let k = 0; k < S.gor.length; k++) if (S.gor[k]) by[k >> 3] |= 1 << (k & 7); let gb = ''; for (let k = 0; k < by.length; k += 4096) gb += String.fromCharCode(...by.subarray(k, k + 4096)); return JSON.stringify({ gor: btoa(gb), V: S.V, ms: Math.round(performance.now() - t0), yollar: S.yollar.map((y) => ({ w: f(y.w), tip: y.tip, on: y.on, em: f(y.em, 100), sahil: y.sahil ? 1 : 0, kir: y.kir ? 1 : 0, meydan: y.meydan ? 1 : 0, p: y.p.map((q) => [f(q[0]), f(q[1])]) })),
        kasabalar: S.kasabalar.map((k) => Object.assign({}, k, { yap: k.yap.map((b) => [f(b.x), f(b.z), f(b.w), f(b.d), f(b.a, 1e4), b.kat, f(b.lo, 100), f(b.hi, 100), (b.cadde ? 1 : 0) | (b.sahil ? 2 : 0) | (b.konak ? 4 : 0) | (b.tasli ? 8 : 0)]), duvar: k.duvar.map((d) => [f(d[0]), f(d[1]), f(d[2]), f(d[3], 1e4), f(d[4], 50)]), meydan: k.meydan.map((m) => m.map((v) => f(v))), anit: k.anit.map((a) => Object.assign({}, a, { x: f(a.x), z: f(a.z), a: f(a.a, 1e4), lo: f(a.lo, 100), hi: f(a.hi, 100) })) })) }); }""", SEC)); b.close()
print('üretim', r['ms'], 'ms · yol', len(r['yollar']), 'nokta', sum(len(y['p']) for y in r['yollar']), '· yapı', sum(len(k['yap']) for k in r['kasabalar']))
for k in r['kasabalar']: print('  %-24s %-9s yapı %5d duvar %5d meydan %d anıt %s' % (k['ad'], k['tarz'], len(k['yap']), len(k['duvar']), len(k['meydan']), ' '.join(a['tur'] for a in k['anit'])))
json.dump(r, open(os.path.join(OUT, 'kasaba_ham.json'), 'w'))
if SEC: sys.exit(0)

# ---- sıkıştırıp oyunun okuyacağı dosyaya yaz (js/kasaba.js açar) ----
import struct
def dp(P, tol):      # Douglas-Peucker: 0,25 m'den az sapan ara noktaları at
    keep = [False] * len(P); keep[0] = keep[-1] = True; st = [(0, len(P) - 1)]
    while st:
        a, b = st.pop(); ax, az = P[a]; dx, dz = P[b][0] - ax, P[b][1] - az; L = math.hypot(dx, dz) or 1e-9; m, mi = 0, -1
        for i in range(a + 1, b):
            d = abs((P[i][0] - ax) * dz - (P[i][1] - az) * dx) / L if L > 1e-6 else math.hypot(P[i][0] - ax, P[i][1] - az)
            if d > m: m, mi = d, i
        if m > tol: keep[mi] = True; st += [(a, mi), (mi, b)]
    return [p for p, k in zip(P, keep) if k]
buf = bytearray(); np_ = 0
for y in r['yollar']:
    P = dp(y['p'], 0.45 if y['kir'] else 0.25); Q = [P[0]]
    for p in P[1:]:      # iki nokta arası en çok 3 km (16 bitlik fark)
        while math.hypot(p[0] - Q[-1][0], p[1] - Q[-1][1]) > 3000: Q.append([Q[-1][0] + (p[0] - Q[-1][0]) * 0.5, Q[-1][1] + (p[1] - Q[-1][1]) * 0.5])
        Q.append(p)
    fl = y['tip'] | y['on'] << 2 | y['sahil'] << 5 | y['kir'] << 6 | (1 if y['em'] > 0.14 else 0) << 7
    buf += struct.pack('<HBB', len(Q), min(255, round(y['w'] * 8)), fl); lx = lz = None
    for x, z in Q:
        X, Z = round(x * 10), round(z * 10)
        if lx is None: buf += struct.pack('<ii', X, Z)
        else: buf += struct.pack('<hh', X - lx, Z - lz)
        lx, lz = X, Z
    np_ += len(Q)
nyol = len(buf); K = []; LK = []
for k in r['kasabalar']:      # geniş alan (kent kıyısı) 3 km'lik karelere bölünür: konumlar 16 bite sığsın
    if k['tarz'] != 'kent': LK.append(k); continue
    kare = {}
    for b in k['yap']: kare.setdefault((math.floor(b[0] / 3000), math.floor(b[1] / 3000)), []).append(b)
    for (i, j), L in sorted(kare.items()): LK.append(dict(k, ad='%s %d %d' % (k['ad'], i, j), x=(i + 0.5) * 3000, z=(j + 0.5) * 3000, r=1700, yap=L))
for k in LK:
    cx, cz = round(k['x']), round(k['z']); o0 = len(buf)
    for x, z, w, d, a, kat, lo, hi, fl in k['yap']: a = math.atan2(math.sin(a), math.cos(a)); buf += struct.pack('<hhBBhB', round((x - cx) * 10), round((z - cz) * 10), min(255, round(w * 8)), min(255, round(d * 8)), round(a * 10000), kat | fl << 3)
    o1 = len(buf); D = k['duvar'] if k['tarz'] not in ('ovakoy',) else []
    if k['tarz'] in ('ova', 'kasaba', 'sayfiye'): D = [d for i, d in enumerate(D) if (i * 7919) % 100 < 62]
    for x, z, L, a, h in D: a = math.atan2(math.sin(a), math.cos(a)); buf += struct.pack('<hhBbB', round((x - cx) * 10), round((z - cz) * 10), min(255, round(L * 8)), max(-127, min(127, round(a / math.pi * 127))), min(255, round(h * 64)))
    K.append(dict(ad=k['ad'], x=cx, z=cz, r=k['r'], tarz=k['tarz'], arac=k['arac'], lx=k['lx'], lz=k['lz'], meydan=k['meydan'], anit=[[a['tur'], a['x'], a['z'], a['w'], a['d'], a['h'], a['a'], a['lo'], a['hi']] for a in k['anit']], yap=[o0, len(k['yap'])], duvar=[o1, len(D)]))
out = os.path.join(ROOT, 'assets', 'kasaba.json'); json.dump(dict(v=1, V=r['V'], gor=r['gor'], yol=[0, len(r['yollar'])], kasabalar=K, b64=base64.b64encode(bytes(buf)).decode()), open(out, 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
print('yazıldı', out, os.path.getsize(out) // 1024, 'KB · ham', len(buf) // 1024, 'KB (yol', nyol // 1024, 'KB,', np_, 'nokta)')
