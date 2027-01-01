import sys, json
sys.path.insert(0, __import__('os').path.dirname(__import__('os').path.abspath(__file__)))
import shot
from playwright.sync_api import sync_playwright
port = shot.serve()
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', headless=True, args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
    pg = b.new_context(viewport={'width': 390, 'height': 844}).new_page()
    pg.add_init_script("window.__manual = true;")
    pg.goto(f'http://127.0.0.1:{port}/index.html'); pg.wait_for_function("window.__sim && (window.__sim.ready || window.__simError)", timeout=240000)
    print(pg.evaluate("""async () => { const L = await import('./js/lib.js'); const d = L.U.uNoiseTex.value.image.data, n = d.length / 4, out = {};
      for (const [nm, o] of [['r', 0], ['g', 1], ['b', 2], ['a', 3]]) { let s = 0, s2 = 0; for (let i = 0; i < n; i++) { const v = d[4 * i + o] / 255; s += v; s2 += v * v; } const m = s / n; out[nm] = [+m.toFixed(3), +Math.sqrt(s2 / n - m * m).toFixed(3)]; }
      let s = 0, s2 = 0; for (let i = 0; i < n; i++) { const v = (d[4 * i + 3] + d[4 * ((i * 7 + 12345) % n) + 1]) / 255 - 1; s += v; s2 += v * v; } out.sum = [+(s / n).toFixed(3), +Math.sqrt(s2 / n - (s / n) ** 2).toFixed(3)];
      return JSON.stringify(out); }"""))
    b.close()
