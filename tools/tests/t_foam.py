# Köpük haritası ve sıkışma dağılımı: fırtınada kırılan tepe var mı?
import sys, json
sys.path.insert(0, __import__('os').path.dirname(__import__('os').path.abspath(__file__)))
import shot
from playwright.sync_api import sync_playwright
port = shot.serve()
kn = float(sys.argv[1]) if len(sys.argv) > 1 else 26
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', headless=True, args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
    pg = b.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=1, has_touch=True, is_mobile=True).new_page(); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)[:300])); pg.on('console', lambda m: errs.append(m.text[:300]) if m.type in ('error', 'warning') else None)
    pg.add_init_script("window.__manual = true;")
    pg.goto(f'http://127.0.0.1:{port}/index.html'); pg.wait_for_function("window.__sim && (window.__sim.ready || window.__simError)", timeout=240000)
    r = pg.evaluate("""(kn) => { const G = __sim; let t = performance.now(); const run = (n) => { for (let i = 0; i < n; i++) { t += 1000 / 60; G.frame(t); } };
      document.querySelector('#st-go') && document.querySelector('#st-go').click();
      G.set.weather = kn > 20 ? 'firtina' : 'acik'; G.set.windKn = kn; G.set.windDir = 200; G.apply.weather(true); G.apply.wind(true); G.jumpTo(8000, 12000, true); G.setScale(0.3);
      run(240);
      const wt = G.water.wakeTarget(), buf = new Uint8Array(512 * 512 * 4); G.renderer.readRenderTargetPixels(wt, 0, 0, 512, 512, buf);
      let f0 = 0, f1 = 0, f5 = 0, mx = 0, wk = 0; for (let i = 0; i < 512 * 512; i++) { const g = buf[4 * i + 1]; if (g > 0) f0++; if (g > 25) f1++; if (g > 128) f5++; if (g > mx) mx = g; if (buf[4 * i] > 25) wk++; }
      return JSON.stringify({ hs: +G.waves.hs.toFixed(2), started: G.started, mode: G.waves.info(), foamAny: +(f0 / 262144 * 100).toFixed(2), foam10: +(f1 / 262144 * 100).toFixed(2), foam50: +(f5 / 262144 * 100).toFixed(2), max: mx, wake10: +(wk / 262144 * 100).toFixed(2), foamJ: G.U ? 0 : 0 }); }""", kn)
    print(r); print(errs[:5]); b.close()
