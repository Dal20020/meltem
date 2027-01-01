# Gölgelendirici sınırları: her programın parça ve köşe aşamasında kullanılan doku sayısı, ara değişken sayısı. iPhone: aşama başına 16 doku.
# Kaynak metin önişlenir, main'den ulaşılan işlevler toplanır; başsız Chrome'un sınırı 32 olduğu için aşım burada kendiliğinden görünmez.
import sys, re
sys.path.insert(0, __import__('os').path.dirname(__import__('os').path.abspath(__file__)))
import shot
from playwright.sync_api import sync_playwright
port = shot.serve()
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', headless=True, args=['--host-resolver-rules=MAP fonts.googleapis.com 127.0.0.1:9, MAP fonts.gstatic.com 127.0.0.1:9', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox', '--no-proxy-server'])
    pg = b.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=1).new_page(); pg.add_init_script("window.__manual = true;")
    pg.goto(f'http://127.0.0.1:{port}/index.html'); pg.wait_for_function("window.__sim && (window.__sim.ready || window.__simError)", timeout=240000)
    pg.evaluate("""() => { const G = __sim; let t = performance.now(); window.__run = (n) => { for (let i = 0; i < n; i++) { t += 1000 / 60; G.frame(t); } }; document.body.classList.add('ready'); __run(2); }"""); pg.click('#start [data-start=seyir]')
    pg.evaluate("([x, z]) => { __sim.jumpTo(x, z, true); __run(4); }", [13300, -30300])
    S = pg.evaluate("() => { const g = __sim.renderer.getContext(); return __sim.renderer.info.programs.map((p) => [g.getShaderSource(p.vertexShader), g.getShaderSource(p.fragmentShader)]); }")
    b.close()
def sade(t): return re.sub(r'/\*.*?\*/', '', re.sub(r'//[^\n]*', '', t), flags=re.S)
def onislem(t):
    D = {}; out = []; st = []
    for l in t.split('\n'):
        m = re.match(r'\s*#\s*(\w+)\s*(.*)', l)
        if m:
            k, r = m[1], m[2].strip()
            ak = all(s[0] for s in st)
            if k == 'define' and ak:
                q = re.match(r'(\w+)(\([^)]*\))?\s*(.*)', r); D[q[1]] = q[3]
            elif k == 'undef' and ak: D.pop(r, None)
            elif k == 'ifdef': st.append([r in D, r in D])
            elif k == 'ifndef': st.append([r not in D, r not in D])
            elif k == 'if': v = deger(r, D); st.append([v, v])
            elif k == 'elif': v = (not st[-1][1]) and deger(r, D); st[-1] = [v, st[-1][1] or v]
            elif k == 'else': st[-1] = [not st[-1][1], True]
            elif k == 'endif': st.pop()
            continue
        if all(s[0] for s in st): out.append(l)
    return '\n'.join(out), D
def deger(r, D):
    r = re.sub(r'defined\s*\(\s*(\w+)\s*\)|defined\s+(\w+)', lambda m: '1' if (m[1] or m[2]) in D else '0', r)
    for _ in range(4): r = re.sub(r'\b[A-Za-z_]\w*\b', lambda m: (D[m[0]] or '0') if m[0] in D else '0', r)
    r = r.replace('&&', ' and ').replace('||', ' or '); r = re.sub(r'!(?!=)', ' not ', r)
    try: return bool(eval(r, {'__builtins__': {}}))
    except Exception: return False
def erisilen(t):   # main'den ulaşılan işlevlerin gövdeleri
    F = {}; i = 0
    for m in re.finditer(r'\b(?:void|float|vec[234]|mat[234]|int|bool|ivec[234]|uint|uvec[234])\s+(\w+)\s*\(([^;{]*)\)\s*\{', t):
        d = 1; j = m.end()
        while d and j < len(t): d += (t[j] == '{') - (t[j] == '}'); j += 1
        F.setdefault(m[1], []).append(t[m.start():j])
    gor, yig = set(), ['main']
    while yig:
        f = yig.pop()
        if f in gor: continue
        gor.add(f)
        for g in F.get(f, []):
            for k in re.findall(r'\b(\w+)\s*\(', g):
                if k in F and k not in gor: yig.append(k)
    return '\n'.join(x for f in gor for x in F.get(f, []))
L = []
for v, f in S:
    o = []
    for t in (v, f):
        q, D = onislem(sade(t)); g = erisilen(q)
        for a, bb in D.items():
            if re.search(r'\b' + a + r'\b', g): g += ' ' + bb
        smp = [n for m in re.finditer(r'uniform\s+(?:highp\s+|mediump\s+|lowp\s+)?[iu]?sampler\w+\s+([^;]+);', q) for n in re.split(r'\s*,\s*', m[1].strip())]
        o.append(sorted(set(n for n in smp if re.search(r'\b' + re.escape(n.split('[')[0]) + r'\b', g))))
        vr = [n for m in re.finditer(r'^\s*(?:flat\s+|centroid\s+)?(?:in|varying)\s+(?:highp\s+|mediump\s+|lowp\s+)?(float|vec[234]|mat[34]|int|ivec[234]|uint)\s+([^;]+);', q, flags=re.M) for n in re.split(r'\s*,\s*', m[2].strip())]
    o.append([n for n in vr if re.search(r'\b' + re.escape(n.split('[')[0]) + r'\b', g)]); L.append(o)
L.sort(key=lambda o: -len(o[1]))
for o in L[:6]: print('parça %2d  köşe %2d  varying %2d | %s | köşe: %s' % (len(o[1]), len(o[0]), len(o[2]), ' '.join(o[1]), ' '.join(o[0])))
print('en çok: parça', max(len(o[1]) for o in L), 'köşe', max(len(o[0]) for o in L), 'varying', max(len(o[2]) for o in L), ' program', len(L))

if max(len(o[1]) for o in L) > 16 or max(len(o[0]) for o in L) > 16 or max(len(o[2]) for o in L) > 15: print('HATA: iPhone sınırı aşıldı'); sys.exit(1)
