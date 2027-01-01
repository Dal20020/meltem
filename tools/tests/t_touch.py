# Dokunmatik hareket testi: çekmece yatay kayıyor mu, dikey çekiş halatı çekiyor mu (gerçek dokunma hareketi, CDP ile)
import sys, json, os, time
sys.path.insert(0, __import__('os').path.dirname(__import__('os').path.abspath(__file__)))
import shot
from playwright.sync_api import sync_playwright
port=shot.serve()
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome', headless=True, args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--no-sandbox','--disable-background-networking','--disable-sync','--no-first-run'])
    ctx=b.new_context(viewport={'width':390,'height':844}, device_scale_factor=1, has_touch=True, is_mobile=True)
    pg=ctx.new_page(); logs=[]
    pg.add_init_script("window.__manual = true;")
    pg.on('pageerror', lambda e: logs.append('PAGEERROR: '+str(e)))
    pg.route('https://cdn.jsdelivr.net/**', lambda r: r.fulfill(path=os.path.join(shot.THREE_DIR, r.request.url.split('/')[-1]), content_type='application/javascript', headers={'Access-Control-Allow-Origin':'*'}))
    pg.route('https://fonts.googleapis.com/**', lambda r: r.fulfill(body='', content_type='text/css'))
    pg.route('https://fonts.gstatic.com/**', lambda r: r.abort())
    pg.goto(f'http://127.0.0.1:{port}/index.html')
    pg.wait_for_function("window.__sim && (window.__sim.ready || window.__simError)", timeout=180000)
    pg.evaluate("""() => { const G = window.__sim; G.setScale(0.25); let t = performance.now(); window.__run = (n, dt = 0.05) => { for (let i = 0; i < n; i++) { t += dt * 1000; G.frame(t); } }; }""")
    pg.tap('#start [data-start=tam]'); pg.evaluate("__run(6)")
    cdp=ctx.new_cdp_session(pg)
    st=lambda: pg.evaluate("JSON.stringify({scroll: document.getElementById('drawer-scr').scrollLeft, hal: +__sim.s.L.halyard.toFixed(3), vang: +__sim.s.L.vang.toFixed(3), main: +__sim.s.L.mainSheet.toFixed(3), rud: +__sim.s.rudderCmd.toFixed(2), order: [...document.getElementById('drawer-scr').children].map(c => c.dataset.line).join(',')})")
    print('initial', st())
    box=pg.locator('#drawer .rope[data-line=furl]').bounding_box(); x=box['x']+box['width']/2; y=box['y']+box['height']*0.55
    cdp.send('Input.dispatchTouchEvent', {'type':'touchStart','touchPoints':[{'x':x,'y':y}]})
    for i in range(1,13):
        cdp.send('Input.dispatchTouchEvent', {'type':'touchMove','touchPoints':[{'x':x-i*12,'y':y+ (i%2)}]}); time.sleep(0.016)
    cdp.send('Input.dispatchTouchEvent', {'type':'touchEnd','touchPoints':[]}); time.sleep(0.3)
    print('ta', pg.evaluate("JSON.stringify({rope: getComputedStyle(document.querySelector('#drawer .rope[data-line=furl]')).touchAction, rt: getComputedStyle(document.querySelector('#drawer .rope[data-line=furl] .rt')).touchAction, scr: getComputedStyle(document.getElementById('drawer-scr')).touchAction, sw: document.getElementById('drawer-scr').scrollWidth, cw: document.getElementById('drawer-scr').clientWidth, ox: getComputedStyle(document.getElementById('drawer-scr')).overflowX})"))
    pg.evaluate("__run(3)"); print('after horizontal swipe on a strip', st())
    box=pg.locator('#drawer .rope[data-line=vang]').bounding_box(); x=box['x']+box['width']/2; y=box['y']+box['height']*0.35
    # dikey çekiş: parmak aşağı (halat çekilir)
    cdp.send('Input.dispatchTouchEvent', {'type':'touchStart','touchPoints':[{'x':x,'y':y}]})
    for i in range(1,9): cdp.send('Input.dispatchTouchEvent', {'type':'touchMove','touchPoints':[{'x':x,'y':y+i*8}]})
    cdp.send('Input.dispatchTouchEvent', {'type':'touchEnd','touchPoints':[]})
    pg.evaluate("__run(3)"); print('after vertical pull on vang', st())
    # ana ıskota şeridi (ana sıra): yukarı kaydır = laşka zaten 1; aşağı çek = kas
    box=pg.locator('#strips .rope[data-line=mainP]').bounding_box(); x=box['x']+box['width']/2; y=box['y']+box['height']*0.3
    cdp.send('Input.dispatchTouchEvent', {'type':'touchStart','touchPoints':[{'x':x,'y':y}]})
    for i in range(1,9): cdp.send('Input.dispatchTouchEvent', {'type':'touchMove','touchPoints':[{'x':x,'y':y+i*8}]})
    cdp.send('Input.dispatchTouchEvent', {'type':'touchEnd','touchPoints':[]})
    pg.evaluate("__run(3)"); print('after vertical pull on main sheet', st())
    # yeke: sağa sürükle
    box=pg.locator('#tiller').bounding_box(); x=box['x']+box['width']/2; y=box['y']+box['height']/2
    cdp.send('Input.dispatchTouchEvent', {'type':'touchStart','touchPoints':[{'x':x,'y':y}]})
    for i in range(1,7): cdp.send('Input.dispatchTouchEvent', {'type':'touchMove','touchPoints':[{'x':x+i*9,'y':y}]})
    pg.evaluate("__run(2)"); print('tiller held right', st())
    cdp.send('Input.dispatchTouchEvent', {'type':'touchEnd','touchPoints':[]}); pg.evaluate("__run(2)"); print('tiller released', st())
    # kamera: tek parmak sürükle + iki parmak yakınlaştır
    c0=pg.evaluate("JSON.stringify({yaw: +__sim.cam.yaw.toFixed(3), pitch: +__sim.cam.pitch.toFixed(3), dist: +__sim.cam.dist.toFixed(2)})")
    cdp.send('Input.dispatchTouchEvent', {'type':'touchStart','touchPoints':[{'x':200,'y':330}]})
    for i in range(1,7): cdp.send('Input.dispatchTouchEvent', {'type':'touchMove','touchPoints':[{'x':200+i*10,'y':330+i*4}]})
    cdp.send('Input.dispatchTouchEvent', {'type':'touchEnd','touchPoints':[]})
    c1=pg.evaluate("JSON.stringify({yaw: +__sim.cam.yaw.toFixed(3), pitch: +__sim.cam.pitch.toFixed(3), dist: +__sim.cam.dist.toFixed(2)})")
    cdp.send('Input.dispatchTouchEvent', {'type':'touchStart','touchPoints':[{'x':150,'y':330,'id':1},{'x':250,'y':330,'id':2}]})
    for i in range(1,7): cdp.send('Input.dispatchTouchEvent', {'type':'touchMove','touchPoints':[{'x':150-i*8,'y':330,'id':1},{'x':250+i*8,'y':330,'id':2}]})
    cdp.send('Input.dispatchTouchEvent', {'type':'touchEnd','touchPoints':[]})
    c2=pg.evaluate("JSON.stringify({yaw: +__sim.cam.yaw.toFixed(3), pitch: +__sim.cam.pitch.toFixed(3), dist: +__sim.cam.dist.toFixed(2)})")
    print('camera before', c0, 'after drag', c1, 'after pinch-out', c2)
    for l in dict.fromkeys(logs): print('LOG', l[:600])
    b.close()
