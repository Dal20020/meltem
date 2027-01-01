# Canlı kipin ekranları: açılış (dikey, yatay), hava menüsü, fırtınada bağlı başlangıç
import sys, os, json
sys.path.insert(0, __import__('os').path.dirname(__import__('os').path.abspath(__file__)))
import shot
from playwright.sync_api import sync_playwright
exec(open(__import__('os').path.join(__import__('os').path.dirname(__import__('os').path.abspath(__file__)), 't_canli.py')).read().split("hangi=sys.argv")[0])
S['o']=('2027-01-02T07:30:00Z',12,335,19,2,35,0,30000,0.6,0.5,0.2,190,5)
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome', headless=True, args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--no-sandbox','--disable-background-networking'])
    def ac(w,h,ad):
        ctx=b.new_context(viewport={'width':w,'height':h}, device_scale_factor=2, has_touch=True, is_mobile=True); pg=ctx.new_page(); pg.set_default_timeout(240000)
        pg.add_init_script("window.__manual = true;"); pg.on('pageerror', lambda e: print('HATA', str(e)[:400]))
        pg.route('https://cdn.jsdelivr.net/**', lambda r: r.fulfill(path=os.path.join(shot.THREE_DIR, r.request.url.split('/')[-1]), content_type='application/javascript', headers={'Access-Control-Allow-Origin':'*'})); pg.route('https://fonts.*/**', lambda r: r.abort())
        pg.route('https://*.open-meteo.com/**', lambda r: r.fulfill(body=yanit(ad, r.request.url), content_type='application/json', headers={'Access-Control-Allow-Origin':'*'}))
        pg.goto(f'http://127.0.0.1:{port}/index.html?simdi={S[ad][0]}'); pg.wait_for_function("window.__sim && (window.__sim.ready || window.__simError)"); pg.wait_for_function('__sim.canli.V.al > 0', timeout=30000); pg.wait_for_timeout(500)
        pg.evaluate("() => { const G = __sim; G.setScale(0.67); let t = performance.now(); window.__run = (n) => { for (let i = 0; i < n; i++) { t += 33; G.frame(t); } }; document.body.classList.add('ready'); __run(4); }"); return pg
    pg=ac(390,844,'o'); pg.screenshot(path='/tmp/cs_dikey.png')
    pg.evaluate("() => { document.querySelector('#start [data-start=canli]').click(); for (let i = 0; i < 60; i++) __sim.adim(1/30); __run(3); }"); pg.screenshot(path='/tmp/cs_seyir.png')
    print(pg.evaluate("() => { const a = [...document.querySelectorAll('#menu [data-tab], #menubtn, #btn-menu')].map((e) => e.id + ':' + (e.dataset.tab || '')); return a.join(' '); }"))
    pg.evaluate("() => { const m = document.querySelector('#b-menu, #btnMenu, [data-open=menu]'); if (m) m.click(); __run(1); }"); pg.wait_for_timeout(300); pg.screenshot(path='/tmp/cs_menu.png'); pg.context.close()
    pg=ac(844,390,'o'); pg.screenshot(path='/tmp/cs_yatay.png'); pg.evaluate("() => { document.querySelector('#start [data-start=canli]').click(); for (let i = 0; i < 60; i++) __sim.adim(1/30); __run(3); }"); pg.screenshot(path='/tmp/cs_yatays.png'); pg.context.close()
    pg=ac(390,844,'firtina'); pg.evaluate("() => { document.querySelector('#start [data-start=canli]').click(); for (let i = 0; i < 90; i++) __sim.adim(1/30); __run(4); }"); pg.screenshot(path='/tmp/cs_firtina.png'); print(pg.evaluate("JSON.stringify([__sim.s.moored, __sim.canli.V.bf, __sim.s.L.halyard, __sim.msg.map((m) => m.text)])"))
    b.close()
from PIL import Image
I=[Image.open(f'/tmp/cs_{k}.png').convert('RGB') for k in ('dikey','seyir','menu','firtina')]; h=1000; I=[i.resize((int(i.width*h/i.height),h)) for i in I]; W=Image.new('RGB',(sum(i.width for i in I),h)); x=0
for i in I: W.paste(i,(x,0)); x+=i.width
W.save('/tmp/cs1.png'); I=[Image.open(f'/tmp/cs_{k}.png').convert('RGB') for k in ('yatay','yatays')]; W=Image.new('RGB',(I[0].width,I[0].height*2)); W.paste(I[0],(0,0)); W.paste(I[1],(0,I[0].height)); W.save('/tmp/cs2.png')
