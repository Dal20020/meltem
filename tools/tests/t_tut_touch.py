# Eğitim: gerçek dokunuşlarla sınama. Kilitli halat çekilemez, gösterilen halat çekilir, dümen yalnız dümen adımında çalışır,
# Göster adımı tamamlar, Dersler listesi derse götürür, Eğitimi kapat serbest bırakır.
import sys, os, json
sys.path.insert(0,'/home/claude/sailtest')
import shot
from playwright.sync_api import sync_playwright
port=shot.serve(); res=[]; bad=0
def ok(name, cond, extra=''):
    global bad
    res.append(('  ok  ' if cond else '  HATA ') + name + (' · ' + str(extra) if extra != '' else ''))
    if not cond: bad += 1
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
    pg.evaluate("""() => { const G = window.__sim; G.setScale(0.25); let t = performance.now(); window.__run = (n) => { for (let i = 0; i < n; i++) { t += 50; G.frame(t); } };
      window.__st = () => { const T = G.tutorial; return { ch: T.chapter, st: T.step, on: T.active, do: document.getElementById('l-do').textContent, task: document.getElementById('l-task').textContent, next: document.getElementById('l-next').style.display !== 'none', show: document.getElementById('l-show').style.display !== 'none' }; }; }""")
    ev=lambda js: pg.evaluate(js)
    st=lambda: ev("__st()")
    run=lambda n=4: ev(f"__run({n})")
    def box(sel): return pg.evaluate("(s) => { const r = document.querySelector(s).getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2, r.width, r.height, r.top, r.bottom]; }", sel)
    def drag(sel, dy, steps=6, dx=0):
        x,y,w,h,t,bm=box(sel); pg.mouse.move(x,y); pg.mouse.down()
        for i in range(1,steps+1): pg.mouse.move(x+dx*i/steps, y+dy*i/steps); run(1)
        pg.mouse.up(); run(2)
    pg.click('#start [data-start=egitim]'); run(6)
    s0=st(); ok('eğitim ilk derste açıldı', s0['on'] and s0['ch']==0 and s0['st']==0, s0['do'])
    ok('bilgi kartında İleri var, Göster yok', s0['next'] and not s0['show'])
    # bilgi kartında halat kilitli
    v0=ev("__sim.s.L.mainSheet"); drag('.rope[data-line=mainP]', -60); v1=ev("__sim.s.L.mainSheet")
    ok('bilgi kartında halat oynamaz', abs(v1-v0)<1e-6, f'{v0:.2f}->{v1:.2f}')
    pg.click('#l-next'); run(4)
    s1=st(); ok('2. adım: ekranı sürükle', s1['st']==1 and not s1['next'] and s1['show'], s1['do'])
    ok('sürükleme işareti görünüyor', ev("getComputedStyle(document.getElementById('swipe')).display") in ('block', 'flex'))
    # tuvali sürükle
    pg.mouse.move(195, 420); pg.mouse.down()
    for i in range(1,12): pg.mouse.move(195+i*16, 420); run(1)
    pg.mouse.up(); run(30)
    s2=st(); ok('sürükleyince adım tamamlandı', s2['st']==2, s2)
    for i in range(3): pg.click('#l-next'); run(4)
    s3=st(); ok('6. adım: şeridi yukarı kaydır', s3['st']==5, s3['do'])
    cls=ev("document.querySelector('.rope[data-line=mainP]').className"); ok('ana ıskota şeridi vurgulu, yukarı oklu, hedef çizgili', 'hl' in cls and 'up' in cls and 'goal' in cls, cls)
    ok('iki ana ıskota birlikte vurgulu', 'hl' in ev("document.querySelector('.rope[data-line=mainS]').className"))
    ok('ekranda dört ana halat', ev("[...document.querySelectorAll('#strips .rope')].filter((e) => e.offsetParent).map((e) => e.dataset.line).join()")=='mainP,mainS,jibP,jibS')
    ok('öbür şerit soluk', float(ev("getComputedStyle(document.querySelector('#strips .rope[data-line=jibP]')).opacity"))<0.5)
    # kilitli şerit: flok
    j0=ev("__sim.s.L.jibP"); drag('#strips .rope[data-line=jibP]', 60); j1=ev("__sim.s.L.jibP"); ok('kilitli halat (flok) çekilemez', abs(j1-j0)<1e-6)
    run(6); ok('kilitli halata dokununca uyarı', 'Şimdi sıra' in ev("document.getElementById('toast').textContent"), ev("document.getElementById('toast').textContent"))
    # dümen kilitli
    drag('#tiller', 0, dx=80); ok('dümen kilitli', abs(ev("__sim.s.rudderCmd"))<1e-6)
    # doğru şerit: yukarı kaydır (laşka)
    for k in range(8):
        drag('.rope[data-line=mainP]', -70)
        if st()['st']!=5: break
    run(30); s4=st(); ok('yukarı kaydırınca adım tamamlandı', s4['st']==6, s4); ok('ıskotalar laşka (ikisi)', ev("__sim.s.L.mainP")>0.9 and ev("__sim.s.L.mainS")>0.9, ev("[__sim.s.L.mainP, __sim.s.L.mainS]"))
    cls=ev("document.querySelector('.rope[data-line=mainP]').className"); ok('şimdi aşağı ok', 'dn' in cls, cls)
    for k in range(10):
        drag('.rope[data-line=mainP]', 70)
        if st()['st']!=6: break
    run(30); s5=st(); ok('aşağı çekince adım tamamlandı', s5['st']==7, s5)
    # dümen adımı
    ok('dümen vurgulu', 'hl' in ev("document.getElementById('tiller').className"))
    drag('#tiller', 0, dx=90, steps=5); run(3); drag('#tiller', 0, dx=-90, steps=5); run(30)
    s6=st(); ok('dümeni iki yana kaydırınca ders bitti kartı', s6['st']==8 and s6['next'], s6)
    ok('ilerleme kaydedildi', ev("JSON.parse(localStorage.getItem('meltem.ders')).done.tani")==True)
    pg.click('#l-next'); run(6)
    s7=st(); ok('2. derse geçildi', s7['ch']==1 and s7['st']==0, s7['do'])
    pg.click('#l-next'); run(4)
    # Göster: adımı tekne kendi yapar
    pg.click('#l-show'); run(4); ok('Göster basılınca düğme "Durdur" olur', ev("document.getElementById('l-show').textContent")=='Durdur')
    run(80); s8=st(); ok('Göster adımı tamamladı', s8['ch']==1 and s8['st']==2, s8)
    # çekmece adımı
    ok('çekmece kapalı, düğme yanıp sönüyor', (not ev("document.getElementById('drawer').classList.contains('show')")) and 'hl' in ev("document.getElementById('b-lines').className"))
    pg.click('#b-lines'); run(30); s9=st(); ok('HALATLAR düğmesine dokununca adım tamamlandı', s9['st']==3, s9)
    ok('baskı şeridi çekmecede görünür yerde', ev("(() => { const r = document.querySelector('#drawer .rope[data-line=vang]').getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth; })()"))
    # bağlama düğmesi derste gizli (yelken basılı olsa da)
    ev("__sim.s.L.halyard = 1"); run(8); ok('ayrılma düğmesi bu adımda görünmez', not ev("document.getElementById('action').classList.contains('show')"))
    # Dersler listesi
    pg.click('#l-menu'); run(3)
    n=ev("document.querySelectorAll('#d-list .ders').length"); ok('Dersler listesi en az 22 ders', n>=22, n)
    ok('1. ders tamam işaretli, 2. ders şimdiki', ev("document.querySelectorAll('#d-list .ders')[0].classList.contains('done') && document.querySelectorAll('#d-list .ders')[1].classList.contains('cur')"))
    ev("document.querySelectorAll('#d-list .ders')[5].click()"); run(8)
    s10=st(); ok('listeden 6. derse geçildi (Ana ıskota), tekne seyirde', s10['ch']==5 and s10['st']==0 and not ev("__sim.s.moored") and ev("__sim.s.sog")>2, s10['do'])
    ok('dümen mürettebatta yazısı', ev("getComputedStyle(document.getElementById('t-crew')).display") in ('block', 'flex'))
    twa0=ev("__sim.s.twa"); ev("__sim.ff(8)"); ok('dümenci rotayı tutuyor', abs(abs(ev("__sim.s.twa"))*57.3-90)<8, ev("__sim.s.twa")*57.3)
    # Eğitimi kapat
    pg.click('#l-menu'); run(3); pg.click('#l-skip'); run(8)
    s11=st(); ok('eğitim kapandı', not s11['on'] and not ev("document.getElementById('lesson').classList.contains('show')"))
    ok('kilitler kalktı, vurgular silindi', ev("__sim.lock")==None and not ev("document.body.classList.contains('guide')") and not ev("document.querySelector('.rope.hl')"))
    m0=ev("__sim.s.L.mainP"); m1=ev("__sim.s.L.mainS"); drag('.rope[data-line=mainP]', 60); ok('serbestte iskele ana ıskota tek başına çekilir', abs(ev("__sim.s.L.mainP")-m0)>0.01 and abs(ev("__sim.s.L.mainS")-m1)<1e-6, [m0, ev('__sim.s.L.mainP'), m1, ev('__sim.s.L.mainS')])
    x,y,w,h,t,bm=box('#tiller'); pg.mouse.move(x,y); pg.mouse.down(); pg.mouse.move(x+80,y); run(3); r1=ev("__sim.s.rudderCmd"); pg.mouse.up(); run(2)
    ok('serbestte dümen çalışır, bırakınca ekip rotayı tutar', r1>0.8 and ev("!!__sim.pilot && !__sim.tillerHeld"), [r1, ev('__sim.pilot')])
    a0=ev('__sim.pilot.twa'); ev('__sim.ff(12)'); a1=abs(ev('__sim.s.twa'))*57.3; ok('ekip rüzgâr açısını koruyor', abs(a1-a0)<8, [a0, a1])
    pg.click('#b-crew'); run(2); pg.click('#cr-dumen'); run(2); ok('mürettebat menüsünden kapanır', ev('__sim.pilot')==None and ev('__sim.s.autoDumen')==False); pg.click('[data-close=crew]')
    for r in res: print(r)
    print('SONUÇ:', 'hepsi geçti' if bad==0 else f'{bad} HATA')
    for l in dict.fromkeys(logs):
        if 'ERR_FAILED' in l or 'ERR_TUNNEL' in l: continue
        print('LOG', l[:800])
    b.close()
