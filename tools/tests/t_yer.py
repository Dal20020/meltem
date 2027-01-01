# Demirleme yeri arama: derinlik 5,5-7,5 m, kıyı 90-220 m, kuzeyi kara, güneyi açık
import sys, os, json
sys.path.insert(0, __import__('os').path.dirname(__import__('os').path.abspath(__file__)))
import shot
from playwright.sync_api import sync_playwright
port = shot.serve()
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', headless=True, args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox', '--disable-background-networking']); pg = b.new_context(viewport={'width': 200, 'height': 300}).new_page(); pg.set_default_timeout(600000); pg.add_init_script("window.__manual = true;")
    pg.route('https://cdn.jsdelivr.net/**', lambda r: r.fulfill(path=os.path.join(shot.THREE_DIR, r.request.url.split('/')[-1]), content_type='application/javascript', headers={'Access-Control-Allow-Origin': '*'})); pg.route('https://fonts.*/**', lambda r: r.abort())
    pg.goto(f'http://127.0.0.1:{port}/index.html'); pg.wait_for_function("window.__sim && (window.__sim.ready || window.__simError)")
    print(pg.evaluate("""() => { const G = __sim, g = G.geo, H = [G.s.x + G.org.x, G.s.z + G.org.z], o = []; for (let x = H[0] - 6000; x <= H[0] + 6000; x += 50) for (let z = H[1] - 6000; z <= H[1] + 6000; z += 50) { const d = g.depth(x, z); if (d < 5 || d > 8) continue; const s = g.shore(x, z); if (s < 90 || s > 260) continue; if (g.tehlike(x, z) < 80) continue;
      let k = 0, a = 0; for (let t = 50; t <= 700; t += 50) if (g.sd(x, z - t) < 0) { k = t; break; } for (let t = 50; t <= 900; t += 50) { if (g.sd(x, z + t) < 20) break; a = t; } if (!k || a < 600) continue; let yat = 1e9; for (let q = 0; q < 8; q++) yat = Math.min(yat, g.depth(x + Math.cos(q * .785) * 45, z + Math.sin(q * .785) * 45)); if (yat < 3.6) continue; o.push([Math.round(x), Math.round(z), +d.toFixed(1), Math.round(s), k, a, +yat.toFixed(1), Math.round(Math.hypot(x - H[0], z - H[1]))]); } o.sort((p, q) => p[7] - q[7]); return JSON.stringify({ H, n: o.length, o: o.slice(0, 14), wind: G.set.windDir }); }""")); b.close()
