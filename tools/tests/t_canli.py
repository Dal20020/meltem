# Canlı kip: sahte Open-Meteo yanıtıyla saat, güneş, ay, rüzgâr, deniz, gemiler, internet kesintisi; görüntüleri /tmp/canli_*.png
import sys, os, json, math, datetime as dt
sys.path.insert(0, __import__('os').path.dirname(__import__('os').path.abspath(__file__)))
import shot
from playwright.sync_api import sync_playwright
port=shot.serve(); kotu=0
def ok(ad,d,ek=''):
    global kotu; kotu+=0 if d else 1; print('  tamam ' if d else '  HATA  ',ad,ek,flush=True)
S={ # ad: (UTC an, rüzgâr kn, yön, sağanak, kod, bulut, yağış mm/15dk, görüş, hs, hsr, ölü, ölü yön, ölü periyot)
 'gece': ('2027-01-01T19:40:00Z',14,315,22,2,45,0,24000,0.6,0.5,0.25,190,5),
 'ogle': ('2027-01-02T10:30:00Z',9,20,13,1,18,0,40000,0.3,0.25,0.1,190,4),
 'firtina': ('2027-01-03T13:00:00Z',36,180,52,95,100,1.6,6000,2.4,2.1,1.2,175,7),
 'sis': ('2027-01-04T06:10:00Z',3,90,5,45,100,0,300,0.1,0.05,0.1,190,4),
 'aksam': ('2027-01-05T15:05:00Z',11,340,16,2,38,0,30000,0.45,0.4,0.15,190,5) }
def yanit(ad, url):
    an,kn,yon,sag,kod,bul,yag,gor,hs,hsr,olu,oy,ot=S[ad]; t0=int(dt.datetime.fromisoformat(an.replace('Z','+00:00')).timestamp()); s0=t0-t0%3600-2*3600; T=[s0+3600*i for i in range(51)]; o=[]
    for i in range(6):
        q=1+0.06*math.sin(i*2.1)
        if 'marine' in url:
            cur=dict(time=t0-t0%900,interval=900,wave_height=hs*q,wave_direction=yon,wave_period=ot-1,wind_wave_height=hsr*q,swell_wave_height=olu,swell_wave_direction=oy,swell_wave_period=ot,sea_surface_temperature=17.2)
            hr=dict(time=T,**{k:[(None if i==5 and j>45 else cur[k]*(1+0.02*math.sin(j)) if 'direction' not in k else cur[k]) for j in range(51)] for k in cur if k not in('time','interval')})
            if i==1: hr={k:(v if k=='time' else [None]*51) for k,v in hr.items()}; cur={k:(v if k in('time','interval') else None) for k,v in cur.items()}
        else:
            cur=dict(time=t0-t0%900,interval=900,temperature_2m=11.4,relative_humidity_2m=96 if kod==45 else 68,precipitation=yag,weather_code=kod,cloud_cover=bul,cloud_cover_low=bul*0.6,cloud_cover_mid=bul*0.4,cloud_cover_high=bul*0.5,pressure_msl=1018.3,wind_speed_10m=kn*q,wind_direction_10m=yon,wind_gusts_10m=sag*q)
            hr=dict(time=T,temperature_2m=[11+2*math.sin(j/4) for j in range(51)],precipitation=[yag*4]*51,weather_code=[kod]*51,cloud_cover=[bul]*51,visibility=[gor]*51,pressure_msl=[1018-j*0.1 for j in range(51)],wind_speed_10m=[kn*q*(1+0.15*math.sin(j/5)) for j in range(51)],wind_direction_10m=[(yon+j)%360 for j in range(51)],wind_gusts_10m=[sag*q*(1+0.15*math.sin(j/5)) for j in range(51)])
        o.append(dict(latitude=37.9,longitude=23.6,current=cur,hourly=hr))
    return json.dumps(o)
hangi=sys.argv[1].split(',') if len(sys.argv)>1 else list(S)
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome', headless=True, args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--no-sandbox','--disable-background-networking'])
    for ad in hangi+(['kesik'] if len(sys.argv)<2 else []):
        ctx=b.new_context(viewport={'width':390,'height':844}, device_scale_factor=2, has_touch=True, is_mobile=True); pg=ctx.new_page(); logs=[]; pg.set_default_timeout(240000)
        pg.add_init_script("window.__manual = true;"); pg.on('pageerror', lambda e: logs.append(str(e)[:400])); pg.on('console', lambda m: logs.append(m.text[:300]) if m.type=='error' and 'ERR_' not in m.text else None)
        pg.route('https://cdn.jsdelivr.net/**', lambda r: r.fulfill(path=os.path.join(shot.THREE_DIR, r.request.url.split('/')[-1]), content_type='application/javascript', headers={'Access-Control-Allow-Origin':'*'})); pg.route('https://fonts.*/**', lambda r: r.abort())
        sn='gece' if ad=='kesik' else ad; url=[]
        pg.route('https://*.open-meteo.com/**', (lambda r: r.abort()) if ad=='kesik' else (lambda r: (url.append(r.request.url), r.fulfill(body=yanit(sn, r.request.url), content_type='application/json', headers={'Access-Control-Allow-Origin':'*'}))))
        pg.goto(f'http://127.0.0.1:{port}/index.html?simdi={S[sn][0]}'); pg.wait_for_function("window.__sim && (window.__sim.ready || window.__simError)"); pg.wait_for_timeout(300)
        if ad!='kesik': pg.wait_for_function('__sim.canli.V.al > 0', timeout=30000); pg.wait_for_timeout(400)
        print('   veri', pg.evaluate("JSON.stringify([!!__sim.canli.V.hava, !!__sim.canli.V.deniz, __sim.canli.V.hata])"), len(url))
        dug=pg.evaluate("document.getElementById('st-canli-txt').textContent"); print(f'— {ad}: {dug}')
        r=pg.evaluate("""() => { const G = __sim, s = G.s; G.setScale(0.67); document.querySelector('#start [data-start=canli]').click(); let t = performance.now(); window.__run = (n) => { for (let i = 0; i < n; i++) { t += 33; G.frame(t); } }; window.__w = (n) => { for (let i = 0; i < n; i++) G.adim(1 / 30); }; __w(150); const o = G.canli.V.o; __run(3);
          return { saat: +G.saat().toFixed(2), kn: G.set.windKn, yon: G.set.windDir, sagK: +G.sagK.toFixed(2), el: +G.env.sunEl.toFixed(1), az: +G.env.sunAz.toFixed(0), ayEl: +G.env.ayEl.toFixed(1), ayIsik: +G.env.ayIsik.toFixed(2), bulut: +G.env.cloud.toFixed(2), yagmur: +G.env.rain.toFixed(2), sis: +G.env.fog.toFixed(3), hs: G.waves.hsT, olu: G.waves.swellK, yelken: G.world.yelkenSay, gemi: G.gemiler.liste.filter((g) => !g.demir).map((g) => g.tip + ' ' + (g.v / 0.5144).toFixed(0)), bf: G.canli.V.bf, mod: G.mode, twa: Math.round(s.twa * 57.3), hiz: +(s.sog / 0.5144).toFixed(1), msg: G.msg.map((m) => m.text), hud: document.getElementById('canli').innerText, hata: G.canli.V.hata }; }""")
        print('  ', json.dumps(r, ensure_ascii=False)); an,kn,yon,sag,kod,bul,yag,gor,hs,hsr,olu,oy,ot=S[sn]; bk=dt.datetime.fromisoformat(an.replace('Z','+00:00')); saat=(bk.hour+2+bk.minute/60)%24
        ok('Atina saati', abs(r['saat']-saat)<0.05, r['saat'])
        if ad!='kesik': ok('rüzgâr ölçümden', abs(r['kn']-kn)<kn*0.09+0.3 and abs((r['yon']-yon+180)%360-180)<3, (r['kn'],r['yon'])); ok('istek adresinde altı nokta', len(url)>=2 and url[0].count('%2C')+url[0].count(',')>10, url[0][:150])
        else: ok('internet yokken de açılıyor', r['kn']>3 and r['mod']=='canli', r['hata'])
        pg.evaluate("__run(10)"); pg.screenshot(path=f'/tmp/canli_{ad}.png')
        pg.evaluate("() => { document.getElementById('canli').click(); __run(2); }"); pg.screenshot(path=f'/tmp/canlip_{ad}.png'); print('   panel:', pg.evaluate("document.getElementById('canlik').innerText.replace(/\\n+/g,' | ')")[:900])
        pg.evaluate("() => { document.querySelector('[data-close=canlik]').click(); }"); print('   sayfa hataları', logs[:4]); ok('sayfa hatası yok', not logs); ctx.close()
    b.close(); print('SONUÇ:', 'hepsi geçti' if not kotu else f'{kotu} HATA')
