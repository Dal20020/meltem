# Eğitim kamera açılarını denemek için: bir derste verilen açıların her biri için görüntü alır ve tek sayfada toplar.
import sys, os, json
sys.path.insert(0, __import__('os').path.dirname(__import__('os').path.abspath(__file__)))
import shot
from PIL import Image, ImageDraw
from playwright.sync_api import sync_playwright
port=shot.serve()
ch=int(sys.argv[1]); st=int(sys.argv[2]); specs=json.loads(sys.argv[3]); out=sys.argv[4]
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
    pg.evaluate("""() => { const G = window.__sim; G.setScale(0.7); let t = performance.now(); window.__run = (n) => { for (let i = 0; i < n; i++) { t += 33; G.frame(t); } }; }""")
    pg.click('#start [data-start=egitim]'); pg.evaluate("__run(3)")
    pg.evaluate("""([c, st]) => { const G = window.__sim, T = G.tutorial; T.open(c); G.ff(0.2); let g = 0; while (T.chapter === c && T.step < st && g++ < 60) { T.next(); G.ff(0.3); } G.ff(6); }""", [ch, st])
    tiles=[]
    for sp in specs:
        info = pg.evaluate("""(sp) => { const G = window.__sim, c = G.cam, side = G.s.twa >= 0 ? 1 : -1; c.mode = 'takip'; c.focus = sp[0]; c.yaw = sp[1] * (sp[4] ? side : 1); c.pitch = sp[2]; c.dist = sp[3]; G.camSnap(); __run(7); return 'yatma ' + Math.round(Math.abs(G.s.phi) * 57.3) + ' twa ' + Math.round(G.s.twa * 57.3) + ' bias ' + (c.bias || 0).toFixed(2); }""", sp)
        pg.screenshot(path='/tmp/_cs.png'); im=Image.open('/tmp/_cs.png').convert('RGB')
        d=ImageDraw.Draw(im); d.rectangle([0,812,390,844], fill=(0,0,0)); d.text((6,822), json.dumps(sp)+'  '+info, fill=(255,255,255))
        tiles.append(im.copy())
    W=len(tiles)*390; sheet=Image.new('RGB',(W,844)); 
    for i,t in enumerate(tiles): sheet.paste(t,(i*390,0))
    sheet.save(out); print('ok', out, len(tiles))
    for l in logs: print(l)
    b.close()
