# Eğitim: gerçek dokunuşlarla sınama. Kilitli halat çekilemez, gösterilen halat çekilir, dümen yalnız dümen adımında çalışır,
# Göster adımı tamamlar, Dersler listesi derse götürür, Eğitimi kapat serbest bırakır.
import sys, os, json
sys.path.insert(0, __import__('os').path.dirname(__import__('os').path.abspath(__file__)))
import shot
from playwright.sync_api import sync_playwright
port=shot.serve(); res=[]; bad=0
def ok(name, cond, extra=''):
    global bad
    print(('  ok  ' if cond else '  HATA ') + name + (' · ' + str(extra) if extra != '' else ''), flush=True)
    if not cond: bad += 1
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome', headless=True, args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--no-sandbox','--disable-background-networking','--disable-sync','--no-first-run'])
    ctx=b.new_context(viewport={'width':390,'height':844}, device_scale_factor=1, has_touch=True, is_mobile=True)
    pg=ctx.new_page(); logs=[]; pg.set_default_timeout(9000)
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
    W=lambda: ev("__sim.s.mainKey")      # yelkeni o an tutan ana ıskota
    bekle=lambda js, sn=20: ev("(() => { let n = 0; while (!(%s) && n < %d) { __run(4); n += 0.2; } return +n.toFixed(1); })()" % (js, sn))
    dersNo=lambda ad: ev("__sim.tutorial.list().findIndex((d) => d.id === '%s')" % ad)
    def derse(ad): pg.click('#l-menu'); run(2); ev("document.querySelectorAll('#d-list .ders')[%d].click()" % dersNo(ad)); run(8)
    pg.click('#start [data-start=egitim]'); run(6)
    s0=st(); ok('eğitim ilk derste açıldı: parçalar', s0['on'] and s0['ch']==0 and s0['st']==0 and dersNo('parca')==0, s0['do'])
    ok('bilgi kartında İleri var, Göster yok', s0['next'] and not s0['show'])
    v0=ev("__sim.s.L.mainSheet"); drag('.rope[data-line=mainP]', -60); run(60); v1=ev("__sim.s.L.mainSheet"); ok('bilgi kartında halat oynamaz', abs(v1-v0)<1e-6, f'{v0:.2f}->{v1:.2f}')
    pg.click('#l-next'); run(4); ok('altı çizili kelime var', ev("document.querySelectorAll('#l-body .tr').length")>0, st()['do'])
    pg.click('#l-body .tr'); run(3); ok('kelimeye dokununca açıklaması çıktı', ev("document.getElementById('sozcuk').classList.contains('show')") and len(ev("document.querySelector('#sozcuk p').textContent"))>10, ev("document.getElementById('sozcuk').textContent"))
    pg.mouse.click(195, 700); run(2); ok('dokununca kapandı', not ev("document.getElementById('sozcuk').classList.contains('show')")); bekle("__sim.tutorial.step === 2", 8); ok('adım tamamlandı', st()['st']==2, st())
    ok('kartta şekil var', ev("!document.getElementById('l-fig').hidden && !!document.querySelector('#l-fig svg')"))
    pg.click('#l-next'); run(3); s1=st(); ok('soru kartı: seçenekler var, İleri yok', ev("document.querySelectorAll('#l-soru button').length")==2 and not s1['next'], s1['do'])
    pg.click('#l-soru button:nth-child(1)'); run(3); ok('yanlış seçilince açıklama çıkar, ilerlemez', st()['st']==3 and not st()['next'] and 'Değil' in ev("document.getElementById('l-body').textContent"), ev("document.getElementById('l-body').textContent"))
    pg.click('#l-soru button:nth-child(2)'); run(3); ok('doğru seçilince İleri çıkar', st()['next'] and 'Doğru' in ev("document.getElementById('l-body').textContent"))
    pg.click('#l-next'); run(3); ok('soru geçildi', st()['st']==4, st()['do']); pg.click('#l-geri'); run(3); ok('geri düğmesi önceki karta döner', st()['st']==3); ev("__sim.tutorial.next()"); run(2)
    # sesli okuma düğmesi (tarayıcıda ses yoksa hata vermez)
    pg.click('#l-ses'); run(2); ok('sesli okuma açıldı', ev("document.getElementById('l-ses').classList.contains('on')")); pg.click('#l-ses'); run(2); ok('kapandı', not ev("document.getElementById('l-ses').classList.contains('on')"))
    # 2. ders: ekran ve kumandalar
    derse('tani'); k=dersNo('tani'); s2=st(); ok('ekran dersi: ekranı sürükle', s2['ch']==k and s2['st']==0 and s2['show'], s2['do']); ok('sürükleme işareti görünüyor', ev("getComputedStyle(document.getElementById('swipe')).display") in ('block', 'flex'))
    pg.mouse.move(195, 470); pg.mouse.down()
    for i in range(1,12): pg.mouse.move(195+i*16, 470); run(1)
    pg.mouse.up(); run(30); ok('sürükleyince adım tamamlandı', st()['st']==1, st())
    for i in range(2): pg.click('#l-next'); run(4)
    s3=st(); ok('4. adım: şeridi yukarı kaydır', s3['st']==3, s3['do'])
    cls=ev("document.querySelector('.rope[data-line=%s]').className" % W()); ok('ana ıskota şeridi vurgulu, yukarı oklu, hedef çizgili', 'hl' in cls and 'up' in cls and 'goal' in cls, cls)
    ok('yalnız yelkeni tutan ana ıskota vurgulu, öbürü değil', 'hl' not in ev("document.querySelector('.rope[data-line=%s]').className" % ('mainS' if W()=='mainP' else 'mainP')))
    ok('ekranda dört ana halat', ev("[...document.querySelectorAll('#strips .rope')].filter((e) => e.offsetParent).map((e) => e.dataset.line).join()")=='mainP,mainS,jibP,jibS')
    ok('öbür şerit soluk', float(ev("getComputedStyle(document.querySelector('#strips .rope[data-line=jibP]')).opacity"))<0.5)
    j0=ev("__sim.s.L.jibP"); drag('#strips .rope[data-line=jibP]', 60); j1=ev("__sim.s.L.jibP"); ok('kilitli halat (flok) çekilemez', abs(j1-j0)<1e-6)
    run(6); ok('kilitli halata dokununca uyarı', 'Şimdi sıra' in ev("document.getElementById('toast').textContent"), ev("document.getElementById('toast').textContent"))
    drag('#tiller', 0, dx=80); ok('dümen kilitli', abs(ev("__sim.s.rudderCmd"))<1e-6)
    def cekerek(dy, adim):
        for k2 in range(8):
            drag('.rope[data-line=%s]' % W(), dy); bekle("__sim.tutorial.step !== %d || !Object.keys(__sim.s.emir).length" % adim, 12)
            if st()['st']!=adim: return
    v0=ev("__sim.s.L.mainSheet"); drag('.rope[data-line=%s]' % W(), -70, steps=3); v1=ev("__sim.s.L.mainSheet"); ok('emir: halat o an kıpırdamadı, kesik çizgi göründü', abs(v1-v0)<0.05 and 'emir' in ev("document.querySelector('.rope[data-line=%s]').className" % W()), [v0, v1])
    cekerek(-70, 3); run(30); s4=st(); ok('yukarı kaydırınca adım tamamlandı', s4['st']==4, s4); ok('ıskotalar boş (ikisi)', ev("__sim.s.L.mainP")>0.9 and ev("__sim.s.L.mainS")>0.9, ev("[__sim.s.L.mainP, __sim.s.L.mainS]"))
    cls=ev("document.querySelector('.rope[data-line=%s]').className" % W()); ok('şimdi aşağı ok', 'dn' in cls, cls)
    cekerek(70, 4); run(30); s5=st(); print('   ', ev("JSON.stringify({ L: [__sim.s.L.mainP, __sim.s.L.mainS], emir: __sim.s.emir, isler: __sim.ekip.gem.durum().map((d) => d.is), engel: __sim.s.engel })"), flush=True); ok('aşağı çekince adım tamamlandı', s5['st']==5, s5)
    # şeridin adına dokununca halat kartı
    x,y,w,h,tt,bm=box('.rope[data-line=mainP] .rl'); pg.mouse.click(x,y); run(3); ok('şeridin adına dokununca halat kartı açıldı', ev("document.getElementById('halatk').classList.contains('show')") and ev("document.querySelectorAll('#hk-dl dd').length")==5, ev("document.getElementById('hk-ad').textContent"))
    pg.click('[data-close=halatk]'); run(30); s5=st(); ok('kart kapanınca adım tamamlandı', s5['st']==6, s5)
    ok('çekmece kapalı, düğme yanıp sönüyor', (not ev("document.getElementById('drawer').classList.contains('show')")) and 'hl' in ev("document.getElementById('b-lines').className"))
    pg.click('#b-lines'); run(30); ok('HALATLAR düğmesine dokununca adım tamamlandı', st()['st']==7, st())
    ok('dümen vurgulu', 'hl' in ev("document.getElementById('tiller').className"))
    drag('#tiller', 0, dx=90, steps=5); run(3); drag('#tiller', 0, dx=-90, steps=5); run(30); ok('dümeni iki yana kaydırınca sıradaki kart', st()['st']==8 and st()['next'], st())
    pg.click('#l-next'); run(4); s6=st(); ok('ders bitti kartı', s6['st']==9 and s6['next'], s6); ok('ilerleme kaydedildi', ev("JSON.parse(localStorage.getItem('meltem.ders')).done.tani")==True)
    pg.click('#l-next'); run(6); s7=st(); ok('sıradaki derse geçildi', s7['ch']==k+1 and s7['st']==0, s7['do'])
    # Göster: adımı ekip yapar
    derse('mandar'); m=dersNo('mandar'); ev("__sim.tutorial.next(); __sim.tutorial.next()"); run(4); ok('mandar dersi: ana ıskotayı boşla', st()['st']==2, st()['do']); pg.click('#l-show'); run(4); ok('Göster basılınca düğme "Durdur" olur', ev("document.getElementById('l-show').textContent")=='Durdur')
    bekle("__sim.tutorial.step === 3", 25); s8=st(); ok('Göster adımı tamamladı', s8['ch']==m and s8['st']==3, s8)
    ok('palanga şeridi çekmecede görünür yerde', ev("(() => { const r = document.querySelector('#drawer .rope[data-line=vang]').getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth; })()"))
    ev("__sim.s.L.halyard = 1"); run(8); ok('ayrılma düğmesi bu adımda görünmez', not ev("document.getElementById('action').classList.contains('show')"))
    # Dersler listesi
    pg.click('#l-menu'); run(3); n=ev("document.querySelectorAll('#d-list .ders').length"); ok('Dersler listesi 30 ders', n>=30, n)
    ok('ekran dersi tamam işaretli, mandar şimdiki', ev("document.querySelectorAll('#d-list .ders')[%d].classList.contains('done') && document.querySelectorAll('#d-list .ders')[%d].classList.contains('cur')" % (k, m)))
    ai=dersNo('anaiskota'); ev("document.querySelectorAll('#d-list .ders')[%d].click()" % ai); run(8)
    s10=st(); ok('listeden ana ıskota dersine geçildi, tekne seyirde', s10['ch']==ai and s10['st']==0 and not ev("__sim.s.moored") and ev("__sim.s.sog")>2, s10['do'])
    ok('dümen ekipte yazısı', ev("getComputedStyle(document.getElementById('t-crew')).display") in ('block', 'flex'))
    ev("__sim.ff(8)"); ok('dümenci rotayı tutuyor', abs(abs(ev("__sim.s.twa"))*57.3-90)<8, ev("__sim.s.twa")*57.3)
    # Eğitimi kapat
    pg.click('#l-menu'); run(3); pg.click('#l-skip'); run(8)
    s11=st(); ok('eğitim kapandı', not s11['on'] and not ev("document.getElementById('lesson').classList.contains('show')"))
    ok('kilitler kalktı, vurgular silindi', ev("__sim.lock")==None and not ev("document.body.classList.contains('guide')") and not ev("document.querySelector('.rope.hl')"))
    m0=ev("__sim.s.L.mainP"); drag('.rope[data-line=mainP]', 60); bekle("!Object.keys(__sim.s.emir).length", 15); ok('serbestte iskele ana ıskota tek başına çekilir', abs(ev("__sim.s.L.mainP")-m0)>0.01, [m0, ev('__sim.s.L.mainP')])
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
