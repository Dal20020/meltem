# Ekran kartı belleği tahmini: WebGL çağrıları sayılarak (doku, çizim hedefi, tampon). Telefon ekranı 390×844 @3.
import sys, json, time
sys.path.insert(0, __import__('os').path.dirname(__import__('os').path.abspath(__file__)))
import shot
from playwright.sync_api import sync_playwright
port = shot.serve()
JS = """(() => { const P = WebGL2RenderingContext.prototype, M = window.__mem = { tex: new Map(), buf: new Map(), rb: new Map() }; const B = new Map();
 const bpp = (f) => ({ 0x8058: 4, 0x8C43: 4, 0x881A: 8, 0x822D: 2, 0x822F: 4, 0x8229: 1, 0x822B: 2, 0x8814: 16, 0x822E: 4, 0x8230: 8, 0x88F0: 4, 0x8CAC: 4, 0x81A6: 4, 0x81A5: 2, 0x8CAD: 8, 0x8C3A: 4, 0x8051: 3, 0x8C41: 3 }[f] || 4);
 let unit = 0; const at = P.activeTexture; P.activeTexture = function (u) { unit = u; return at.call(this, u); };
 const bt = P.bindTexture; P.bindTexture = function (t, x) { B.set(unit + ':' + t, x); return bt.call(this, t, x); };
 const rec = (t, l, f, w, h, d) => { const x = B.get(unit + ':' + (t >= 0x8515 && t <= 0x851A ? 0x8513 : t)); if (!x) return; const o = M.tex.get(x) || {}; o[l + ':' + (t >= 0x8515 && t <= 0x851A ? t : 0)] = w * h * d * bpp(f); o.info = o.info && l > 0 ? o.info : w + 'x' + h + (d > 1 ? 'x' + d : '') + ' ' + f.toString(16); M.tex.set(x, o); };
 const t2 = P.texImage2D; P.texImage2D = function (...a) { if (a.length >= 9) rec(a[0], a[1], a[2], a[3], a[4], 1); else if (a[5]) rec(a[0], a[1], a[2], a[5].width || 1, a[5].height || 1, 1); return t2.apply(this, a); };
 const s2 = P.texStorage2D; P.texStorage2D = function (t, n, f, w, h) { for (let l = 0; l < n; l++) rec(t, l, f, Math.max(1, w >> l), Math.max(1, h >> l), t === 0x8513 ? 6 : 1); return s2.call(this, t, n, f, w, h); };
 const s3 = P.texStorage3D; P.texStorage3D = function (t, n, f, w, h, d) { for (let l = 0; l < n; l++) rec(t, l, f, Math.max(1, w >> l), Math.max(1, h >> l), t === 0x806F ? Math.max(1, d >> l) : d); return s3.call(this, t, n, f, w, h, d); };
 const t3 = P.texImage3D; P.texImage3D = function (...a) { rec(a[0], a[1], a[2], a[3], a[4], a[5]); return t3.apply(this, a); };
 const dt = P.deleteTexture; P.deleteTexture = function (x) { M.tex.delete(x); return dt.call(this, x); };
 const bb = P.bindBuffer; let cur = {}; P.bindBuffer = function (t, b) { cur[t] = b; return bb.call(this, t, b); };
 const bd = P.bufferData; P.bufferData = function (t, d, ...r) { const b = cur[t]; if (b) M.buf.set(b, typeof d === 'number' ? d : d ? d.byteLength : 0); return bd.call(this, t, d, ...r); };
 const db = P.deleteBuffer; P.deleteBuffer = function (b) { M.buf.delete(b); return db.call(this, b); };
 let rb = null; const br = P.bindRenderbuffer; P.bindRenderbuffer = function (t, r) { rb = r; return br.call(this, t, r); };
 const rs = P.renderbufferStorage; P.renderbufferStorage = function (t, f, w, h) { M.rb.set(rb, w * h * bpp(f)); return rs.call(this, t, f, w, h); };
 const rm = P.renderbufferStorageMultisample; P.renderbufferStorageMultisample = function (t, s, f, w, h) { M.rb.set(rb, w * h * bpp(f) * s); return rm.call(this, t, s, f, w, h); };
 const dr = P.deleteRenderbuffer; P.deleteRenderbuffer = function (r) { M.rb.delete(r); return dr.call(this, r); };
 window.__memSum = () => { const L = []; let T = 0; for (const o of M.tex.values()) { let s = 0; for (const k in o) if (k !== 'info') s += o[k]; T += s; L.push([+(s / 1048576).toFixed(1), o.info]); } L.sort((a, b) => b[0] - a[0]); let bu = 0; for (const v of M.buf.values()) bu += v; let r = 0; for (const v of M.rb.values()) r += v; return JSON.stringify({ doku: +(T / 1048576).toFixed(0), tampon: +(bu / 1048576).toFixed(0), derinlik: +(r / 1048576).toFixed(0), sayi: M.tex.size, buyuk: L.slice(0, 22) }); }; })();"""
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', headless=True, args=['--host-resolver-rules=MAP fonts.googleapis.com 127.0.0.1:9, MAP fonts.gstatic.com 127.0.0.1:9', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox', '--no-proxy-server'])
    pg = b.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=3).new_page(); pg.add_init_script("window.__manual = true;" + JS)
    pg.goto(f'http://127.0.0.1:{port}/index.html'); pg.wait_for_function("window.__sim && (window.__sim.ready || window.__simError)", timeout=240000); print(pg.evaluate("window.__simError||''"))
    pg.evaluate("""() => { const G = __sim; let t = performance.now(); window.__run = (n) => { for (let i = 0; i < n; i++) { t += 1000 / 60; G.frame(t); } }; document.body.classList.add('ready'); __run(2); }"""); pg.click('#start [data-start=seyir]')
    for ad, x, z in (('Pire', 13300, -30300), ('Hydra', -3250, 32480), ('Pire yeniden', 13300, -30300)):
        pg.evaluate("([x, z]) => { __sim.jumpTo(x, z, true); __run(3); }", [x, z]); r = json.loads(pg.evaluate("__memSum()")); print(ad, {k: v for k, v in r.items() if k != 'buyuk'}, 'JS yığını MB', round(pg.evaluate("performance.memory ? performance.memory.usedJSHeapSize / 1048576 : 0")))
    for v in r['buyuk']: print('  ', v)
    b.close()
