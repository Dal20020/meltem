# Başlangıçta ana yelken ayarı: seyre başla, saniye saniye ıskota/ideal/araba/rüzgâr. t_ana.py b152,...
import sys, os, json
sys.path.insert(0, __import__('os').path.dirname(__import__('os').path.abspath(__file__)))
import shot
from playwright.sync_api import sync_playwright
port=shot.serve()
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome', headless=True, args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--no-sandbox','--disable-background-networking'])
    ctx=b.new_context(viewport={'width':390,'height':844}, device_scale_factor=1, has_touch=True, is_mobile=True); pg=ctx.new_page(); logs=[]; pg.set_default_timeout(400000)
    pg.add_init_script("window.__manual = true;"); pg.on('pageerror', lambda e: logs.append(str(e)[:300]))
    pg.route('https://cdn.jsdelivr.net/**', lambda r: r.fulfill(path=os.path.join(shot.THREE_DIR, r.request.url.split('/')[-1]), content_type='application/javascript', headers={'Access-Control-Allow-Origin':'*'})); pg.route('https://fonts.*/**', lambda r: r.abort())
    pg.goto(f'http://127.0.0.1:{port}/index.html'); pg.wait_for_function("window.__sim && (window.__sim.ready || window.__simError)")
    for tk in sys.argv[1].split(','):
        r=pg.evaluate("""(id)=>{ const G=__sim,s=G.s; G.set.boat=id; G.setScale(0.25); G.testCiz=false; document.querySelector('#start [data-start=seyir]').click(); const o=[]; for(let k=0;k<14;k++){ o.push([k*2, +s.L.mainSheet.toFixed(2), +s.sheetIdeal.toFixed(2), +s.L.traveler.toFixed(2), Math.round(s.twa*57.3), +(s.tws/0.5144).toFixed(1), +(s.sog/0.5144).toFixed(1), +s.luffMain.toFixed(2), Math.round(s.phi*57.3), G.pilot?Math.round(G.pilot.twa):null].join(' ')); for(let i=0;i<60;i++) G.adim(1/30); } return o; }""", tk)
        print(tk); print('\n'.join('  '+x for x in r))
    print(logs[:3]); b.close()
