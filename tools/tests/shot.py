# Başsız Chrome ile sayfayı açar, kare üretir, ekran görüntüsü alır, hataları yazar.
import sys, json, http.server, socketserver, threading, os, functools, time
from playwright.sync_api import sync_playwright
ROOT=os.environ.get('MELTEM_ROOT','/home/claude/meltem'); THREE_DIR='/home/claude/sailtest/node_modules/three/build'
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*a): pass
    def end_headers(self):
        self.send_header('Cache-Control','no-store'); super().end_headers()
def serve():
    h=functools.partial(Q, directory=ROOT)
    socketserver.TCPServer.allow_reuse_address=True
    srv=socketserver.TCPServer(('127.0.0.1',0),h); port=srv.server_address[1]
    threading.Thread(target=srv.serve_forever,daemon=True).start(); return port
def run(page_path, shots, w=390, h=844, dpr=1, wait_ready='window.__ready===true', timeout=120000):
    port=serve(); out=[]
    with sync_playwright() as p:
        b=p.chromium.launch(executable_path='/usr/bin/google-chrome', headless=True, args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--enable-webgl','--no-sandbox','--disable-background-networking','--disable-sync','--disable-component-update','--no-first-run','--autoplay-policy=no-user-gesture-required'])
        ctx=b.new_context(viewport={'width':w,'height':h}, device_scale_factor=dpr, has_touch=True, is_mobile=True)
        pg=ctx.new_page(); logs=[]
        pg.on('console', lambda m: logs.append(m.type+': '+m.text) if m.type in ('error','warning') else None)
        pg.on('pageerror', lambda e: logs.append('PAGEERROR: '+str(e)))
        def route(r):
            name=r.request.url.split('/')[-1]
            r.fulfill(path=os.path.join(THREE_DIR,name), content_type='application/javascript', headers={'Access-Control-Allow-Origin':'*'})
        pg.route('https://cdn.jsdelivr.net/**', route)
        pg.route('https://fonts.googleapis.com/**', lambda r: r.fulfill(body='', content_type='text/css'))
        pg.route('https://fonts.gstatic.com/**', lambda r: r.abort())
        pg.goto(f'http://127.0.0.1:{port}/{page_path}')
        pg.wait_for_function(wait_ready, timeout=timeout)
        for s in shots:
            if 'js' in s:
                try: res=pg.evaluate(s['js']); out.append(res)
                except Exception as e: out.append('EVALERR '+str(e)[:600])
            if 'png' in s: pg.screenshot(path=s['png'])
        b.close()
    return out, logs
if __name__=='__main__':
    cfg=json.loads(sys.argv[1])
    out,logs=run(cfg['page'], cfg['shots'], cfg.get('w',390), cfg.get('h',844), cfg.get('dpr',1))
    for o in out: print('OUT', json.dumps(o)[:3000] if not isinstance(o,str) else o[:3000])
    seen=set()
    for l in logs:
        k=l[:200]
        if k in seen: continue
        seen.add(k); print('LOG', l[:2500])
