# geo.js'i boş sayfada yükler, verilen js dosyasını (g = createGeo()) çalıştırır, sonucu yazar: geo_js.py betik.js
import sys, os
sys.path.insert(0, __import__('os').path.dirname(__import__('os').path.abspath(__file__)))
import shot
from playwright.sync_api import sync_playwright
port=shot.serve(); js=open(sys.argv[1],encoding='utf8').read()
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome', headless=True, args=['--no-sandbox','--disable-background-networking']); pg=b.new_page(); pg.set_default_timeout(120000)
    pg.route('https://cdn.jsdelivr.net/**', lambda r: r.fulfill(path=os.path.join(shot.THREE_DIR, r.request.url.split('/')[-1]), content_type='application/javascript', headers={'Access-Control-Allow-Origin':'*'}))
    pg.goto(f'http://127.0.0.1:{port}/README.md')
    print(pg.evaluate("async ([port, js]) => { const lib = await import(`http://127.0.0.1:${port}/js/lib.js`); if (lib.loadThree) await lib.loadThree(); const m = await import(`http://127.0.0.1:${port}/js/geo.js`); const g = m.createGeo(), out = []; const log = (...a) => out.push(a.join(' ')); await (new Function('g', 'log', 'port', `return (async () => { ${js} })()`))(g, log, port); return out.join('\\n'); }", [port, js])); b.close()
