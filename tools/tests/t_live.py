# Gerçek döngü (requestAnimationFrame) ile açılış: yoklama biter mi, hata var mı, başlat düğmesi çalışır mı
import sys, json, os, time
sys.path.insert(0, __import__('os').path.dirname(__import__('os').path.abspath(__file__)))
import shot
from playwright.sync_api import sync_playwright
port=shot.serve()
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome', headless=True, args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--no-sandbox','--disable-background-networking','--disable-sync','--no-first-run'])
    ctx=b.new_context(viewport={'width':390,'height':844}, device_scale_factor=1, has_touch=True, is_mobile=True)
    pg=ctx.new_page(); logs=[]
    pg.on('console', lambda m: logs.append(m.type+': '+m.text) if m.type in ('error',) else None)
    pg.on('pageerror', lambda e: logs.append('PAGEERROR: '+str(e)))
    pg.route('https://cdn.jsdelivr.net/**', lambda r: r.fulfill(path=os.path.join(shot.THREE_DIR, r.request.url.split('/')[-1]), content_type='application/javascript', headers={'Access-Control-Allow-Origin':'*'}))
    pg.route('https://fonts.googleapis.com/**', lambda r: r.fulfill(body='', content_type='text/css'))
    pg.route('https://fonts.gstatic.com/**', lambda r: r.abort())
    t0=time.time(); pg.goto(f'http://127.0.0.1:{port}/index.html')
    pg.wait_for_function("window.__sim && (window.__sim.ready || window.__simError)", timeout=180000)
    print('ready after', round(time.time()-t0,1), 's', pg.evaluate("JSON.stringify({st: __sim.adaptState(), cls: document.body.className, err: window.__simError || null, res: __sim.stats.res})"))
    for i in range(4):
        time.sleep(2.5)
        print(' +', round(time.time()-t0,1), 's', pg.evaluate("JSON.stringify({st: __sim.adaptState(), cls: document.body.className, fps: +__sim.fps.toFixed(1), res: __sim.stats.res, t: +__sim.t.toFixed(1)})"))
    pg.screenshot(path='/tmp/live_start.png', timeout=120000)
    pg.click('#start [data-start=tam]'); time.sleep(3)
    print(' started', pg.evaluate("JSON.stringify({cls: document.body.className, moored: __sim.s.moored, simT: +__sim.simT.toFixed(1), mode: __sim.mode, shErr: (__sim.shaderErrors||[]).length})"))
    pg.screenshot(path='/tmp/live_tam.png', timeout=120000)
    for l in dict.fromkeys(logs): print('LOG', l[:600])
    b.close()
