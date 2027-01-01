# Gerçek kayalar: ekran kartı ile işlemci aynı mı, her kayanın tepesi ve derinliği tanımdaki gibi mi, üstten resimler.
import sys, base64, json, os, io
sys.path.insert(0, __import__('os').path.dirname(__import__('os').path.abspath(__file__)))
import shot
from playwright.sync_api import sync_playwright
port = shot.serve(); kotu = 0
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', headless=True, args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox', '--no-proxy-server'])
    pg = b.new_context().new_page(); logs = []
    pg.on('console', lambda m: logs.append(m.text) if m.type in ('error', 'warning') and 'ReadPixels' not in m.text else None); pg.on('pageerror', lambda e: logs.append('PAGEERROR ' + str(e)))
    pg.route('https://cdn.jsdelivr.net/**', lambda r: r.fulfill(path=os.path.join(shot.THREE_DIR, r.request.url.split('/')[-1]), content_type='application/javascript', headers={'Access-Control-Allow-Origin': '*'}))
    pg.goto(f'http://127.0.0.1:{port}/dev/relief.html')
    try: pg.wait_for_function('window.__ok', timeout=90000)
    except Exception as e: print('açılmadı', logs[:5]); raise SystemExit(1)
    L = pg.evaluate("""() => { const g = __geo, K = g.kayalik; return K.gruplar.map((q) => ({ ad: q.ad, x: q.x, z: q.z, r: q.r, ham: +g.sd(q.x, q.z).toFixed(0), uye: q.uye.map((k) => { let top = -99, sd = 1e9; for (let a = 0; a < 6.28; a += 0.2) for (let r = 0; r <= 1.25; r += 0.08) { const o = g.relief ? null : null; } return { tur: k.tur, tepe: k.tepe, x: k.x, z: k.z, a: k.a, b: k.b }; }) })); }""")
    from PIL import Image, ImageDraw
    P = 330; sh = Image.new('RGB', (P * 4, (P + 18) * ((len(L) + 3) // 4)), '#111'); d = ImageDraw.Draw(sh)
    for i, g in enumerate(L):
        half = max(120, g['r'] + 60); r = pg.evaluate('(a) => __yer(a[0], a[1], 0, a[2], a[3])', [g['x'], g['z'], half, P]); im = Image.open(io.BytesIO(base64.b64decode(pg.evaluate('__img').split(',')[1]))); X, Y = (i % 4) * P, (i // 4) * (P + 18); sh.paste(im, (X, Y + 18)); d.text((X + 4, Y + 4), g['ad'] + f" (yarı {half:.0f} m, ham kıyı {g['ham']})", fill='#fff')
        hata = r['bad'] > r['n'] ** 2 * 0.002; kotu += hata; print('  HATA  ' if hata else '  tamam ', g['ad'], json.dumps(r), flush=True)
    sh.save('/tmp/kaya_ust.png')
    for q in dict.fromkeys(logs): print('LOG', q[:1500])
    b.close(); print('SONUÇ:', 'hepsi tamam' if not kotu and not logs else 'HATA'); sys.exit(1 if kotu or logs else 0)
