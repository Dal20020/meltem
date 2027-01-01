# Kare süresi karşılaştırması (yazılımla çizim; oran için). MELTEM_ROOT ile sürüm seçilir.
import sys, json, time
sys.path.insert(0, __import__('os').path.dirname(__import__('os').path.abspath(__file__)))
import shot
from playwright.sync_api import sync_playwright
port = shot.serve(); W, H = 780, 360
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', headless=True, args=['--host-resolver-rules=MAP fonts.googleapis.com 127.0.0.1:9, MAP fonts.gstatic.com 127.0.0.1:9', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox', '--no-proxy-server'])
    pg = b.new_context(viewport={'width': W, 'height': H}, device_scale_factor=1).new_page(); pg.add_init_script("window.__manual = true;")
    pg.goto(f'http://127.0.0.1:{port}/index.html'); pg.wait_for_function("window.__sim && (window.__sim.ready || window.__simError)", timeout=120000)
    pg.evaluate("""() => { const G = __sim; let t = performance.now(); window.__run = (n) => { for (let i = 0; i < n; i++) { t += 1000 / 60; G.frame(t); } const gl = G.renderer.getContext(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4)); }; __run(2); }"""); pg.click('#start [data-start=seyir]')
    pg.evaluate("() => { __sim.setScale(1); __run(2); }")
    for n, x, z, y in [('pire', 13400, -30800, 0.4), ('hydra', -1960, 32560, 2.6), ('acik deniz', 0, 20000, 0.4)]:
        r = pg.evaluate("""([x, z, yaw]) => { const G = __sim; G.jumpTo(x, z, true); G.cam.mode = 'takip'; G.cam.yaw = yaw; G.cam.pitch = 0.1; __run(1); G.camSnap(); __run(3); const t0 = performance.now(); __run(6); const a = (performance.now() - t0) / 6;
          const out = { kare: Math.round(a) }, off = (n, f, g) => { f(); __run(2); const t = performance.now(); __run(4); out[n] = Math.round(a - (performance.now() - t) / 4); g(); };
          off('arazi', () => G.terrain.mesh.visible = false, () => G.terrain.mesh.visible = true); off('su', () => G.water.mesh.visible = false, () => G.water.mesh.visible = true);
          if (G.flora) off('bitki', () => G.flora.setVisible(false), () => G.flora.setVisible(true)); if (G.post.ao !== undefined) off('kapanma', () => G.post.ao = false, () => G.post.ao = true); return out; }""", [x, z, y]); print(n, json.dumps(r))
    b.close()
