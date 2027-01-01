# JS yığınında kim ne kadar yer tutuyor: canlı ayırmaların örneklemesi (işlev bazında), sonra büyük tipli diziler
import sys, json, time
sys.path.insert(0, __import__('os').path.dirname(__import__('os').path.abspath(__file__)))
import shot
from playwright.sync_api import sync_playwright
port = shot.serve()
AB = """(() => { const L = window.__ab = new Map(); let n = 0; const reg = new FinalizationRegistry((k) => L.delete(k)); const O = ArrayBuffer;
 const wrap = (C) => new Proxy(C, { construct(t, a, nt) { const o = Reflect.construct(t, a, nt); const b = (typeof a[0] === 'number' || Array.isArray(a[0])) ? o.byteLength : 0; if (b > 262144) { const k = ++n; L.set(k, [b, (new Error().stack || '').split('\\n').slice(2, 5).map((s) => s.trim().replace(/^at /, '').replace(/https?:\\/\\/[^/]+\\//, '')).join(' < ')]); reg.register(o, k); } return o; } });
 for (const k of ['Float32Array', 'Uint8Array', 'Uint16Array', 'Uint32Array', 'Int16Array', 'Int32Array', 'Float64Array', 'Uint8ClampedArray', 'Int8Array']) { const C = window[k]; window[k] = wrap(C); C.prototype.constructor = window[k]; } })();"""
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', headless=True, args=['--host-resolver-rules=MAP fonts.googleapis.com 127.0.0.1:9, MAP fonts.gstatic.com 127.0.0.1:9', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox', '--no-proxy-server', '--js-flags=--expose-gc'])
    pg = b.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=1).new_page(); pg.add_init_script("window.__manual = true;" + (AB if 'ab' in sys.argv else ''))
    c = pg.context.new_cdp_session(pg); c.send('HeapProfiler.enable'); c.send('HeapProfiler.startSampling', {'samplingInterval': 32768})
    pg.goto(f'http://127.0.0.1:{port}/index.html'); pg.wait_for_function("window.__sim && (window.__sim.ready || window.__simError)", timeout=240000); print(pg.evaluate("window.__simError||''"))
    pg.evaluate("""() => { const G = __sim; let t = performance.now(); window.__run = (n) => { for (let i = 0; i < n; i++) { t += 1000 / 60; G.frame(t); } }; document.body.classList.add('ready'); __run(2); }"""); pg.click('#start [data-start=seyir]')
    pg.evaluate("([x, z]) => { __sim.jumpTo(x, z, true); __run(3); }", [13300, -30300]); pg.evaluate("gc(); gc()"); time.sleep(0.5)
    u = c.send('Runtime.getHeapUsage'); print({k: round(v / 1048576) for k, v in u.items() if isinstance(v, (int, float))})
    pr = c.send('HeapProfiler.getSamplingProfile')['profile']; S = {}
    def gez(n, yol):
        f = n['callFrame']; ad = f"{f['functionName'] or '(isimsiz)'} {f['url'].split('/')[-1].split('?')[0]}:{f['lineNumber'] + 1}"; y = yol + [ad]
        if n['selfSize']: S[ad] = S.get(ad, [0, '']); S[ad][0] += n['selfSize']; S[ad][1] = ' < '.join(reversed(y[-4:-1]))
        for q in n['children']: gez(q, y)
    gez(pr['head'], [])
    for a, (v, y) in sorted(S.items(), key=lambda q: -q[1][0])[:28]: print(f'{v / 1048576:7.1f} MB  {a:46s} < {y[:150]}')
    if 'ab' in sys.argv:
        L = pg.evaluate("[...__ab.values()].sort((a, b) => b[0] - a[0]).slice(0, 30)"); print('tipli diziler toplam MB', round(pg.evaluate("[...__ab.values()].reduce((a, b) => a + b[0], 0)") / 1048576))
        for v, s in L: print(f'{v / 1048576:7.1f} MB  {s[:190]}')
    b.close()
