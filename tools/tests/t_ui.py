# Dokunmatik etkileşim ve eğitim akışı testi (görüntüsüz, hızlı)
import sys, json, os
sys.path.insert(0,'/home/claude/sailtest')
import shot
from playwright.sync_api import sync_playwright
port=shot.serve()
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome', headless=True, args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--no-sandbox','--disable-background-networking','--disable-sync','--no-first-run'])
    ctx=b.new_context(viewport={'width':390,'height':844}, device_scale_factor=1, has_touch=True, is_mobile=True)
    pg=ctx.new_page(); logs=[]
    pg.add_init_script("window.__manual = true;")
    pg.on('console', lambda m: logs.append(m.type+': '+m.text) if m.type in ('error',) else None)
    pg.on('pageerror', lambda e: logs.append('PAGEERROR: '+str(e)))
    pg.route('https://cdn.jsdelivr.net/**', lambda r: r.fulfill(path=os.path.join(shot.THREE_DIR, r.request.url.split('/')[-1]), content_type='application/javascript', headers={'Access-Control-Allow-Origin':'*'}))
    pg.route('https://fonts.googleapis.com/**', lambda r: r.fulfill(body='', content_type='text/css'))
    pg.route('https://fonts.gstatic.com/**', lambda r: r.abort())
    pg.goto(f'http://127.0.0.1:{port}/index.html')
    pg.wait_for_function("window.__sim && (window.__sim.ready || window.__simError)", timeout=180000)
    pg.evaluate("""() => { const G = window.__sim; G.setScale(0.3); let t = performance.now(); window.__run = (n, dt = 1/60) => { for (let i = 0; i < n; i++) { t += dt * 1000; G.frame(t); } }; window.__st = () => { const s = G.s; return { halyard: +s.L.halyard.toFixed(2), main: +s.L.mainSheet.toFixed(2), furl: +s.L.furl.toFixed(2), jibP: +s.L.jibP.toFixed(2), jibS: +s.L.jibS.toFixed(2), rud: +s.rudderCmd.toFixed(2), moored: s.moored, kn: +(s.sog/0.5144).toFixed(1), twa: Math.round(s.twa*57.3), heel: Math.round(s.phi*57.3), step: document.getElementById('l-title').textContent, task: document.getElementById('l-task').textContent, info: document.body.classList.contains('info') }; }; }""")
    def drag(sel, dx, dy, steps=8):
        box=pg.locator(sel).first.bounding_box()
        x=box['x']+box['width']/2; y=box['y']+box['height']/2
        pg.mouse.move(x,y); pg.mouse.down()
        for i in range(1,steps+1): pg.mouse.move(x+dx*i/steps, y+dy*i/steps)
        pg.mouse.up()
    out=[]
    pg.click('#start [data-start=egitim]'); pg.evaluate("__run(3)")
    out.append(('start', pg.evaluate("__st()")))
    for i in range(3): pg.click('#l-next'); pg.evaluate("__run(2)")
    pg.click('#l-next'); pg.evaluate("__run(2)")
    out.append(('after info', pg.evaluate("__st()")))
    # mandar: şeridi aşağı çek (birkaç kez)
    for i in range(14):
        drag('.rope[data-line=halyard]', 0, 70); pg.evaluate("__sim.ff(0.3); __run(1)")
    out.append(('hoisted', pg.evaluate("__st()")))
    pg.evaluate("__sim.ff(3); __run(2)")
    out.append(('step?', pg.evaluate("__st()")))
    for i in range(6):
        drag('.rope[data-line=furl]', 0, -70); pg.evaluate("__sim.ff(0.3); __run(1)")
    pg.evaluate("__sim.ff(3); __run(2)")
    out.append(('unfurled', pg.evaluate("__st()")))
    # iskele flok ıskotasını kas -> pruva düşer -> mola
    for i in range(4): drag('#strips .rope[data-line=jibP]', 0, 60); pg.evaluate("__sim.ff(0.5); __run(1)")
    pg.evaluate("__sim.ff(9); __run(2)")
    out.append(('backed jib', pg.evaluate("__st()")))
    pg.click('#action'); pg.evaluate("__run(2)")
    for i in range(4): drag('#strips .rope[data-line=jibP]', 0, -70); pg.evaluate("__run(1)")
    for i in range(3): drag('#strips .rope[data-line=jibS]', 0, 60); pg.evaluate("__sim.ff(0.5); __run(1)")
    for i in range(3): drag('#strips .rope[data-line=mainSheet]', 0, 50); pg.evaluate("__sim.ff(0.5); __run(1)")
    pg.evaluate("__sim.ff(10); __run(2)")
    out.append(('sailing', pg.evaluate("__st()")))
    # yeke
    box=pg.locator('#tiller').bounding_box(); pg.mouse.move(box['x']+box['width']/2, box['y']+38); pg.mouse.down(); pg.mouse.move(box['x']+box['width']/2+50, box['y']+38); pg.evaluate("__run(2)")
    out.append(('tiller held', pg.evaluate("__st()"))); pg.mouse.up(); pg.evaluate("__run(2)")
    out.append(('tiller released', pg.evaluate("__st()")))
    # menü
    pg.click('#b-menu'); pg.evaluate("__run(2)"); pg.click('#m-tabs [data-pane=p-grafik]'); pg.evaluate("__run(2)")
    out.append(('gstat', pg.evaluate("document.getElementById('g-stat').textContent")))
    n=pg.evaluate("document.querySelectorAll('#g-feat .tg').length")
    for i in range(n):
        pg.evaluate(f"document.querySelectorAll('#g-feat .tg')[{i}].click(); __run(2)")
    out.append(('all off', pg.evaluate("JSON.stringify(__sim.set.feat) + ' err=' + (__sim.shaderErrors||[]).length")))
    for i in range(n):
        pg.evaluate(f"document.querySelectorAll('#g-feat .tg')[{i}].click(); __run(2)")
    out.append(('all on', pg.evaluate("JSON.stringify(__sim.set.feat) + ' err=' + (__sim.shaderErrors||[]).join('|').slice(0,800)")))
    pg.screenshot(path='/home/claude/sailtest/ui_menu.png')
    pg.click('#menu [data-close=menu]'); pg.click('#b-crew'); pg.evaluate("__run(2)"); pg.screenshot(path='/home/claude/sailtest/ui_crew.png')
    pg.click('#crew [data-crew=reef1]'); pg.evaluate("__sim.ff(25); __run(2)")
    out.append(('reef1', pg.evaluate("JSON.stringify({h: __sim.s.L.halyard.toFixed(2), r1: __sim.s.L.reef1.toFixed(2), lvl: __sim.s.reefLevel, area: __sim.s.areaMain.toFixed(1)})")))
    for o in out: print(o[0], '=>', json.dumps(o[1], ensure_ascii=False))
    for l in dict.fromkeys(logs): print('LOG', l[:1500])
    b.close()
