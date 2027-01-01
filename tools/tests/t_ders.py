# Eğitim kartı görüntüleri: t_ders.py ETİKET "ders:adım" ...   (ders kimliği ya da sıra no). EN/BOY ortamla değişir. Kart taşması ve sayfa hatası da yazılır.
import sys, os, json
sys.path.insert(0, __import__('os').path.dirname(__import__('os').path.abspath(__file__)))
import shot
from playwright.sync_api import sync_playwright
from PIL import Image
port=shot.serve(); et=sys.argv[1]; istek=sys.argv[2:]; W=int(os.environ.get('EN','390')); H=int(os.environ.get('BOY','844'))
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome', headless=True, args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--no-sandbox','--disable-background-networking','--disable-sync','--no-first-run'])
    ctx=b.new_context(viewport={'width':W,'height':H}, device_scale_factor=2, has_touch=True, is_mobile=True)
    pg=ctx.new_page(); logs=[]
    pg.add_init_script("window.__manual = true; window.__kare = %d;" % int(os.environ.get("KARE", 5)))
    pg.on('console', lambda m: logs.append(m.type+': '+m.text) if m.type=='error' else None); pg.on('pageerror', lambda e: logs.append('PAGEERROR: '+str(e)))
    pg.route('https://cdn.jsdelivr.net/**', lambda r: r.fulfill(path=os.path.join(shot.THREE_DIR, r.request.url.split('/')[-1]), content_type='application/javascript', headers={'Access-Control-Allow-Origin':'*'}))
    pg.route('https://fonts.googleapis.com/**', lambda r: r.fulfill(body='', content_type='text/css')); pg.route('https://fonts.gstatic.com/**', lambda r: r.abort())
    pg.goto(f'http://127.0.0.1:{port}/index.html'); pg.wait_for_function("window.__sim && (window.__sim.ready || window.__simError)", timeout=180000)
    pg.evaluate("()=>{ const G=window.__sim; G.setScale(0.4); document.querySelector('#start [data-start=egitim]').click(); G.ff(0.1); }")
    R=[]
    for q in istek:
        d,a=q.split(':'); sn=0.6
        r=pg.evaluate("""([d,a])=>{ const G=window.__sim,T=G.tutorial,l=T.list(); let i=l.findIndex(x=>x.id===d); if(i<0)i=+d-1; T.open(i); T.autoplay=true; let g=0; while(T.active&&T.chapter===i&&T.step<+a&&g++<9000)G.ff(0.1); T.autoplay=false; G.ff(0.4);
          window.__tt=(window.__tt||performance.now()); { const n=+window.__kare||5; if(n>9) G.setScale(0.2); for(let k=0;k<n;k++){ if(n>9&&k===n-3) G.setScale(0.67); window.__tt+=33.4; G.frame(window.__tt); } }
          const L=document.getElementById('lesson').getBoundingClientRect(), C=document.getElementById('l-ic'), bl=document.getElementById('b-lines').getBoundingClientRect();
          return {ders:l[i].ad, adim:T.step, do:document.getElementById('l-do').textContent, ust:Math.round(L.top), alt:Math.round(L.bottom), sinir:Math.round(bl.top), kayar:C.scrollHeight-C.clientHeight, sure:(g/10).toFixed(0)}; }""",[d,a])
        pg.wait_for_timeout(120); f=f'/tmp/{et}_{d}_{a}.png'; pg.screenshot(path=f, timeout=240000); R.append(f); print('*', json.dumps(r, ensure_ascii=False))
    ims=[Image.open(f).convert('RGB') for f in R]
    for im in ims: im.thumbnail((400,866))
    w=max(i.size[0] for i in ims); h=max(i.size[1] for i in ims); n=min(5,len(ims)); S=Image.new('RGB',(w*n+4*(n-1),(h+4)*((len(ims)+n-1)//n)))
    for k,im in enumerate(ims): S.paste(im,((k%n)*(w+4),(k//n)*(h+4)))
    S.save(f'/tmp/{et}.jpg',quality=88); print(S.size)
    for l in dict.fromkeys(logs):
        if 'ERR_FAILED' in l or 'ERR_TUNNEL' in l: continue
        print('LOG', l[:1200])
    b.close()
