# Arazi sentezini doğrudan görüntüle: yükseklik ızgarasından gölgeli kabartma (render'dan bağımsız).
import sys, json
sys.path.insert(0, '/home/claude/sailtest')
import shot
from playwright.sync_api import sync_playwright
port = shot.serve()
regions = json.loads(sys.argv[1]) if len(sys.argv) > 1 else [['hydra', -3000, 33500, 9000], ['egina', -2000, -9000, 9000], ['attika', 20000, -30000, 16000], ['methana_poros', -8000, 11000, 12000]]
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', headless=True, args=['--host-resolver-rules=MAP fonts.googleapis.com 127.0.0.1:9, MAP fonts.gstatic.com 127.0.0.1:9', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox', '--no-proxy-server'])
    pg = b.new_context(viewport={'width': 700, 'height': 700}, device_scale_factor=1).new_page()
    pg.add_init_script("window.__manual = true;")
    pg.goto(f'http://127.0.0.1:{port}/index.html'); pg.wait_for_function("window.__sim && (window.__sim.ready || window.__simError)", timeout=240000)
    for name, cx, cz, half in regions:
        info = pg.evaluate("""([cx, cz, half]) => { const g = __sim.geo, S = 700, cv = document.createElement('canvas'); cv.width = cv.height = S; cv.id = 'relief'; cv.style.cssText = 'position:fixed;left:0;top:0;z-index:99999';
          const old = document.getElementById('relief'); if (old) old.remove(); document.body.appendChild(cv); const c = cv.getContext('2d'), im = c.createImageData(S, S), d = im.data, m = 2 * half / S; let mx = 0;
          for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) { const x = cx - half + (i + 0.5) * m, z = cz - half + (j + 0.5) * m, h = g.height(x, z), k = (j * S + i) * 4;
            if (h <= 0) { d[k] = 20; d[k + 1] = 50; d[k + 2] = 80; d[k + 3] = 255; continue; }
            mx = Math.max(mx, h);
            const e = Math.max(m, 30), gx = (g.height(x + e, z) - g.height(x - e, z)) / (2 * e), gz = (g.height(x, z + e) - g.height(x, z - e)) / (2 * e), inv = 1 / Math.sqrt(gx * gx + gz * gz + 1);
            const sh = Math.max(0, (-gx * -0.6 + 1 * 0.55 + -gz * -0.58) * inv), t = Math.min(1, h / 700), v = 40 + 215 * sh;
            d[k] = v * (0.75 + 0.25 * t); d[k + 1] = v * (0.8 - 0.1 * t); d[k + 2] = v * (0.6 - 0.2 * t); d[k + 3] = 255; }
          c.putImageData(im, 0, 0); return mx; }""", [cx, cz, half])
        pg.screenshot(path=f'/home/claude/sailtest/relief_{name}.png'); print(name, 'en yüksek', round(info))
    b.close()
