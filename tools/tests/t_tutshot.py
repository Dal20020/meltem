# Eğitim ekranlarının görüntüleri: verilen ders ve adımlara gidip ekran görüntüsü alır.  Kullanım: t_tutshot.py "ders:adım,ders:adım,..." [genişlik yükseklik]
import sys, os
sys.path.insert(0, __import__('os').path.dirname(__import__('os').path.abspath(__file__)))
import shot
from playwright.sync_api import sync_playwright
port=shot.serve()
want=[tuple(int(x) for x in w.split(':')) for w in sys.argv[1].split(',')]
W=int(sys.argv[2]) if len(sys.argv)>2 else 390; H=int(sys.argv[3]) if len(sys.argv)>3 else 844
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome', headless=True, args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--no-sandbox','--disable-background-networking','--disable-sync','--no-first-run'])
    ctx=b.new_context(viewport={'width':W,'height':H}, device_scale_factor=2, has_touch=True, is_mobile=True)
    pg=ctx.new_page(); logs=[]
    pg.add_init_script("window.__manual = true;")
    pg.on('console', lambda m: logs.append(m.type+': '+m.text) if m.type in ('error',) else None)
    pg.on('pageerror', lambda e: logs.append('PAGEERROR: '+str(e)))
    pg.route('https://cdn.jsdelivr.net/**', lambda r: r.fulfill(path=os.path.join(shot.THREE_DIR, r.request.url.split('/')[-1]), content_type='application/javascript', headers={'Access-Control-Allow-Origin':'*'}))
    pg.route('https://fonts.googleapis.com/**', lambda r: r.fulfill(body='', content_type='text/css'))
    pg.route('https://fonts.gstatic.com/**', lambda r: r.abort())
    pg.goto(f'http://127.0.0.1:{port}/index.html')
    pg.wait_for_function("window.__sim && (window.__sim.ready || window.__simError)", timeout=180000)
    pg.evaluate("""() => { const G = window.__sim; G.setScale(0.5); let t = performance.now(); window.__run = (n) => { for (let i = 0; i < n; i++) { t += 33; G.frame(t); } }; }""")
    pg.click('#start [data-start=egitim]'); pg.evaluate("__run(4)")
    for (c, st) in want:
        if c < 0:
            pg.evaluate("() => { document.getElementById('l-menu').click(); __run(3); }")
            pg.screenshot(path='/tmp/tut_menu.png'); print('menu'); pg.evaluate("() => document.querySelector('[data-close=dersler]').click()"); continue
        r = pg.evaluate("""([c, st]) => { const G = window.__sim, T = G.tutorial; T.open(c); G.ff(0.2); let g = 0; while (T.chapter === c && T.step < st && g++ < 60) { T.next(); G.ff(0.3); } G.ff(1.2); __run(14);
          return T.chapter + ':' + T.step + ' ' + document.getElementById('l-do').textContent + ' | ' + document.getElementById('l-task').textContent; }""", [c, st])
        pg.screenshot(path=f'/tmp/tut_{c}_{st}.png'); print(r)
    for l in dict.fromkeys(logs):
        if 'ERR_FAILED' in l or 'ERR_TUNNEL' in l: continue
        print('LOG', l[:800])
    b.close()
