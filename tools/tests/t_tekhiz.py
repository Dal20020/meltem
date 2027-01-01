# Teknenin kare süresindeki payı (yazılımla çizim; oran için): görünürken ve gizliyken. MELTEM_ROOT ile sürüm seçilir.
import sys, json, os
sys.path.insert(0, __import__('os').path.dirname(__import__('os').path.abspath(__file__)))
import shot
from playwright.sync_api import sync_playwright
port = shot.serve(); W, H = 390, 780; ids = sys.argv[1].split(',') if len(sys.argv) > 1 else ['b76', 'b137']
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', headless=True, args=['--host-resolver-rules=MAP fonts.googleapis.com 127.0.0.1:9, MAP fonts.gstatic.com 127.0.0.1:9', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox', '--no-proxy-server'])
    pg = b.new_context(viewport={'width': W, 'height': H}, device_scale_factor=1).new_page(); pg.add_init_script("window.__manual = true;")
    pg.goto(f'http://127.0.0.1:{port}/index.html'); pg.wait_for_function("window.__sim && (window.__sim.ready || window.__simError)", timeout=120000)
    pg.evaluate("""() => { const G = __sim; let t = performance.now(); window.__run = (n) => { for (let i = 0; i < n; i++) { t += 1000 / 60; G.frame(t); } const gl = G.renderer.getContext(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4)); }; document.body.classList.add('ready'); __run(2); G.start('seyir'); G.setScale(1); __run(2); }""")
    for i in ids:
        for d in (9, 17):
            r = pg.evaluate("""([id, d]) => { const G = __sim; G.set.boat = id; if (G.boat !== id) G.changeBoat(id); G.jumpTo(0, 20000, true); G.cam.mode = 'takip'; G.cam.yaw = 0.5; G.cam.pitch = 0.35; G.cam.dist = d; __run(1); G.camSnap(); __run(3);
              const say = () => { const t0 = performance.now(); __run(5); return (performance.now() - t0) / 5; }, a = say(); G.model.root.visible = false; __run(2); const c = say(); G.model.root.visible = true; __run(1); const a2 = say(); const I = G.renderer.info;
              let n = 0, v = 0; G.model.root.traverse((m) => { if (m.isMesh && m.visible) { n++; v += (m.geometry.index ? m.geometry.index.count : m.geometry.attributes.position.count) / 3 * (m.isInstancedMesh ? m.count : 1); } });
              return { kare: Math.round((a + a2) / 2), teknesiz: Math.round(c), pay: Math.round((a + a2) / 2 - c), ag: n, ucgen: Math.round(v) }; }""", [i, d]); print(os.environ.get('MELTEM_ROOT', 'yeni'), i, d, json.dumps(r))
    b.close()
