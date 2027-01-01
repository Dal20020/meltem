import sys, json
sys.path.insert(0, __import__('os').path.dirname(__import__('os').path.abspath(__file__)))
import shot
from playwright.sync_api import sync_playwright
# shot.run ile aynı, ama sayfa yüklenmeden önce elle döngü bayrağı kurulur
def run(steps, w=390, h=844, dpr=1, page='index.html'):
    port=shot.serve(); out=[]; logs=[]
    with sync_playwright() as p:
        b=p.chromium.launch(executable_path='/usr/bin/google-chrome', headless=True, args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--enable-webgl','--no-sandbox','--disable-background-networking','--disable-sync','--disable-component-update','--no-first-run','--autoplay-policy=no-user-gesture-required'])
        ctx=b.new_context(viewport={'width':w,'height':h}, device_scale_factor=dpr, has_touch=True, is_mobile=True)
        pg=ctx.new_page()
        pg.add_init_script("window.__manual = true;")
        pg.on('console', lambda m: logs.append(m.type+': '+m.text) if m.type in ('error','warning') and 'GPU stall' not in m.text else None)
        pg.on('pageerror', lambda e: logs.append('PAGEERROR: '+str(e)))
        import os
        def route(r):
            name=r.request.url.split('/')[-1]
            r.fulfill(path=os.path.join(shot.THREE_DIR,name), content_type='application/javascript', headers={'Access-Control-Allow-Origin':'*'})
        pg.route('https://cdn.jsdelivr.net/**', route)
        pg.route('https://fonts.googleapis.com/**', lambda r: r.fulfill(body='', content_type='text/css'))
        pg.route('https://fonts.gstatic.com/**', lambda r: r.abort())
        pg.goto(f'http://127.0.0.1:{port}/{page}')
        try:
            pg.wait_for_function("window.__sim && (window.__sim.ready || window.__simError)", timeout=180000)
        except Exception as e:
            logs.append('TIMEOUT waiting ready: '+str(e)[:200])
        pg.evaluate("""() => { const G = window.__sim; let t = performance.now(); window.__run = (n, dt = 1/60) => { for (let i = 0; i < n; i++) { t += dt * 1000; G.frame(t); } return { simT: +G.simT.toFixed(2), kn: +(G.s.sog / 0.5144).toFixed(2), err: (G.shaderErrors || []).slice(0, 3), sErr: window.__simError || null }; }; }""")
        for s in steps:
            if 'js' in s:
                try: out.append(pg.evaluate(s['js']))
                except Exception as e: out.append('EVALERR '+str(e)[:700])
            if 'tap' in s: pg.click(s['tap'])
            if 'png' in s: pg.screenshot(path=s['png'], timeout=180000)
        b.close()
    return out, logs
if __name__=='__main__':
    cfg=json.loads(sys.argv[1])
    out,logs=run(cfg['steps'], cfg.get('w',390), cfg.get('h',844), cfg.get('dpr',1))
    for o in out: print('OUT', (json.dumps(o, ensure_ascii=False) if not isinstance(o,str) else o)[:2500])
    seen=set()
    for l in logs:
        k=l[:160]
        if k in seen: continue
        seen.add(k); print('LOG', l[:3000])
