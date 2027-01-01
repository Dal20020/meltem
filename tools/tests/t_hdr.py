# HDR (ton eşlemeden önceki) kareleri dosyaya alır: renk ve pozlama ayarı bunların üstünde denenir.
import sys, json, time, base64, numpy as np
sys.path.insert(0, __import__('os').path.dirname(__import__('os').path.abspath(__file__)))
import shot
from playwright.sync_api import sync_playwright
port = shot.serve(); W, H = 640, 360
SC = [
 ['hydra', "toLL(37.349, 23.480, 340, 120, 48)", 'gunduz'], ['egina', "toLL(37.728, 23.450, 255, 260, 48)", 'gunduz'], ['poros_altin', "toLL(37.505, 23.470, 190, 200, 48)", 'altin'], ['pire_batim', "[13400, -30800, 3, 13000, 20, -31800, 48]", 'batim'],
 ['tekne', "tekne(0.9, 0.16, 11)", 'gunduz'], ['tekne2', "tekne(-2.3, 0.12, 12)", 'altin'],
]
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', headless=True, args=['--host-resolver-rules=MAP fonts.googleapis.com 127.0.0.1:9, MAP fonts.gstatic.com 127.0.0.1:9', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox', '--no-proxy-server'])
    pg = b.new_context(viewport={'width': W, 'height': H}, device_scale_factor=1).new_page(); logs = []
    pg.on('pageerror', lambda e: logs.append(str(e))); pg.add_init_script("window.__manual = true;")
    pg.goto(f'http://127.0.0.1:{port}/index.html'); pg.wait_for_function("window.__sim && (window.__sim.ready || window.__simError)", timeout=120000); print(pg.evaluate("window.__simError||''"))
    pg.evaluate("""() => { const G = __sim; let t = performance.now(); window.__run = (n) => { for (let i = 0; i < n; i++) { t += 1000 / 60; G.frame(t); } }; document.body.classList.add('ready'); __run(2); }"""); pg.click('#start [data-start=seyir]')
    pg.evaluate("""() => { const G = __sim; G.setScale(1);
      window.toLL = (lat, lon, yon, uz, fov) => { const g = G.geo, t = g.toLocal(lat, lon), a = yon * Math.PI / 180, ux = Math.sin(a), uz_ = -Math.cos(a); let d = 0; while (d < 9000 && g.sd(t[0] + ux * d, t[1] + uz_ * d) <= 0) d += 10; d += uz; return [t[0] + ux * d, t[1] + uz_ * d, 3, t[0], Math.max(12, g.base(t[0], t[1]) * 0.55), t[1], fov]; };
      window.tekne = (yaw, pitch, dist) => ({ yaw, pitch, dist });
      window.__cek = (v, saat) => { G.set.time = saat; G.apply.time(true); if (Array.isArray(v)) { G.freeCam = null; G.jumpTo(v[0] - 90, v[1] + 60, true); G.apply.wind(true); G.freeCam = [v[0], v[2], v[1], v[3], v[4], v[5], v[6]]; __run(1); }
        else { G.freeCam = null; G.jumpTo(13400, -30800, true); G.apply.wind(true); G.ff(3); G.cam.mode = 'takip'; G.cam.yaw = v.yaw; G.cam.pitch = v.pitch; G.cam.dist = v.dist; __run(1); G.camSnap(); }
        G.post.resetHistory(); __run(14); const rt = G.post.hist(), w = rt.width, h = rt.height, buf = new Float32Array(w * h * 4), gl = G.renderer.getContext(); G.renderer.setRenderTarget(rt); gl.readPixels(0, 0, w, h, gl.RGBA, gl.FLOAT, buf); G.renderer.setRenderTarget(null);
        const by = new Uint8Array(buf.buffer); let s = ''; for (let i = 0; i < by.length; i += 32768) s += String.fromCharCode.apply(null, by.subarray(i, i + 32768)); return { w, h, ex: G.post.exposure, key: G.L.keyLum, amb: G.L.ambLum, d: btoa(s) }; }; }""")
    out = {}
    for n, v, saat in SC:
        r = pg.evaluate("([v, s]) => __cek(eval(v), s)", [v, saat]); a = np.frombuffer(base64.b64decode(r['d']), np.float32).reshape(r['h'], r['w'], 4)[::-1, :, :3]; out[n] = a; out[n + '_ex'] = np.array([r['ex'], r['key'], r['amb']]); print(n, a.shape, 'pozlama', round(r['ex'], 3), 'güneş', round(r['key'], 2), 'gök', round(r['amb'], 3), 'ort', a.mean((0, 1)).round(3))
    np.savez('/tmp/hdr.npz', **out); print(logs[:3]); b.close()
