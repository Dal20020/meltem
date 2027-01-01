# Arazi kabartması: ekran kartı ile işlemci aynı sonucu veriyor mu; kabartma resimleri.
import sys, base64, json
sys.path.insert(0, __import__('os').path.dirname(__import__('os').path.abspath(__file__)))
import shot
from playwright.sync_api import sync_playwright
port = shot.serve(); PTS = json.loads(sys.argv[1]) if len(sys.argv) > 1 else [['hydra', -1900, 33600, 0], ['hydra1', -1900, 33600, 1], ['hydra3', -1900, 33600, 3], ['poros', -7200, 15300, 0]]
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', headless=True, args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox', '--no-proxy-server'])
    pg = b.new_context().new_page(); logs = []
    pg.on('console', lambda m: logs.append(m.text) if m.type in ('error', 'warning') else None); pg.on('pageerror', lambda e: logs.append('PAGEERROR ' + str(e)))
    import os
    pg.route('https://cdn.jsdelivr.net/**', lambda r: r.fulfill(path=os.path.join(shot.THREE_DIR, r.request.url.split('/')[-1]), content_type='application/javascript', headers={'Access-Control-Allow-Origin': '*'}))
    pg.goto(f'http://127.0.0.1:{port}/dev/relief.html')
    try: pg.wait_for_function('window.__ok', timeout=60000)
    except Exception as e: print('açılmadı', logs[:5]); raise SystemExit(1)
    fail = 0
    for n, x, z, l in PTS:
        r = pg.evaluate('(a) => __run(a[0], a[1], a[2])', [x, z, l]); print(n, json.dumps(r)); fail += r['ort'] > 1.2 or r['kiyi'] > 0.6
        open(f'/tmp/rel_{n}.png', 'wb').write(base64.b64decode(pg.evaluate('__img').split(',')[1]))
    for q in dict.fromkeys(logs): print('LOG', q[:1500])
    b.close(); logs = [q for q in logs if 'ReadPixels' not in q]; print('SONUÇ:', 'hepsi geçti' if not fail and not logs else 'HATA'); sys.exit(1 if fail or logs else 0)
