# Halat mantığının ekranda görünüşü: laçka, yüklü, kilitli şeritler; engel nedeni ve önce el atılacak halat. Çıktı: /tmp/hg_*.png
import sys, os, json
sys.path.insert(0, __import__('os').path.dirname(__import__('os').path.abspath(__file__)))
import shot
from playwright.sync_api import sync_playwright
port=shot.serve()
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome', headless=True, args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--no-sandbox','--disable-background-networking'])
    ctx=b.new_context(viewport={'width':390,'height':844}, device_scale_factor=2, has_touch=True, is_mobile=True); pg=ctx.new_page(); logs=[]; pg.set_default_timeout(240000)
    pg.add_init_script("window.__manual = true;"); pg.on('pageerror', lambda e: logs.append(str(e)[:300])); pg.on('console', lambda m: logs.append(m.text[:300]) if m.type=='error' and 'ERR_' not in m.text else None)
    pg.route('https://cdn.jsdelivr.net/**', lambda r: r.fulfill(path=os.path.join(shot.THREE_DIR, r.request.url.split('/')[-1]), content_type='application/javascript', headers={'Access-Control-Allow-Origin':'*'})); pg.route('https://fonts.*/**', lambda r: r.abort())
    pg.goto(f'http://127.0.0.1:{port}/index.html'); pg.wait_for_function("window.__sim && (window.__sim.ready || window.__simError)")
    pg.evaluate("() => { const G = __sim; G.setScale(0.6); let t = performance.now(); window.__run = (n) => { for (let i = 0; i < n; i++) G.adim(1 / 30); for (let i = 0; i < 4; i++) { t += 33; G.frame(t); } }; window.__w = (n) => { for (let i = 0; i < n; i++) G.adim(1 / 30); }; }")
    pg.evaluate("() => { document.querySelector('#start [data-start=seyir]').click(); __run(30); const s = __sim.s; s.autoMain = s.autoJib = false; __sim.ff(3); __run(20); }"); pg.screenshot(path='hg_seyir.png')
    # boştaki flok ıskotasını sonuna kadar çek: çalışan laçka olur
    def cek(key, dy, adim=10):
        el=pg.locator(f'#strips .rope[data-line={key}], #drawer .rope[data-line={key}]').locator('visible=true').first; bb=el.bounding_box(); x=bb['x']+bb['width']/2; y=bb['y']+40 if dy>0 else bb['y']+bb['height']-20
        pg.evaluate("([x,y,dy,n,k]) => { const el = [...document.querySelectorAll(`.rope[data-line=${k}]`)].find(e => e.offsetParent); const f = (t, yy) => el.dispatchEvent(new PointerEvent(t, { pointerId: 7, clientX: x, clientY: yy, bubbles: true, cancelable: true })); el.setPointerCapture = () => {}; f('pointerdown', y); for (let i = 1; i <= n; i++) { f('pointermove', y + dy * i / n); __w(2); } f('pointerup', y + dy); }", [x,y,dy,adim,key])
    z=pg.evaluate("() => __sim.s.jib < 0 ? 'jibS' : 'jibP'"); cek(z, 260, 30); pg.evaluate("__run(4)"); pg.screenshot(path='hg_emir.png'); pg.evaluate("() => { for (let i = 0; i < 40 && Object.keys(__sim.s.emir).length; i++) __w(10); __run(2); }"); pg.screenshot(path='hg_karsi.png'); print('karşı', pg.evaluate("() => JSON.stringify([__sim.s.L.jibP.toFixed(2), __sim.s.L.jibS.toFixed(2), document.getElementById('toast').textContent, [...document.querySelectorAll('#strips .rope')].filter(e=>e.offsetParent).map(e=>e.dataset.line+':'+e.className+':'+e.querySelector('.rv').textContent)])"))
    # çekmece: camadan halatı kilitli
    pg.evaluate("() => { __sim.ui.setDrawer(true); __run(10); }"); cek('reef1', 60, 8); pg.evaluate("() => { for (let i = 0; i < 40 && !(__sim.s.engel); i++) __w(6); __run(6); }"); pg.screenshot(path='hg_kilit.png'); print('kilit', pg.evaluate("() => JSON.stringify([document.getElementById('toast').textContent, [...document.querySelectorAll('#drawer .rope')].filter(e=>e.offsetParent).map(e=>e.dataset.line+':'+e.className)])"))
    # bağlı, tam elle: mandar ıskota kasılıyken
    pg.evaluate("() => { document.querySelector('#start [data-start=tam]').click(); __run(10); const s = __sim.s; s.L.mainSheet = 0.2; s.L.vang = 0.6; __sim.ui.setDrawer(true); __run(20); }"); cek('halyard', 420, 40); pg.evaluate("() => { for (let i = 0; i < 60 && !(__sim.s.engel); i++) __w(8); __run(6); }"); pg.screenshot(path='hg_mandar.png'); print('mandar', pg.evaluate("() => JSON.stringify([__sim.s.L.halyard, document.getElementById('toast').textContent])")); print('hatalar', logs[:5]); b.close()
