# Tramola izi: t_tram_iz.py b65,b76 [rüzgâr kn]  saniye saniye rüzgâr açısı, hız, flok ıskotaları, ekip işleri
import sys, os, json
sys.path.insert(0, __import__('os').path.dirname(__import__('os').path.abspath(__file__)))
import shot
from playwright.sync_api import sync_playwright
port=shot.serve(); kn=float(sys.argv[2]) if len(sys.argv)>2 else 11
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome', headless=True, args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--no-sandbox','--disable-background-networking'])
    ctx=b.new_context(viewport={'width':390,'height':844}, device_scale_factor=1, has_touch=True, is_mobile=True); pg=ctx.new_page(); logs=[]; pg.set_default_timeout(400000)
    pg.add_init_script("window.__manual = true;"); pg.on('pageerror', lambda e: logs.append(str(e)[:300]))
    pg.route('https://cdn.jsdelivr.net/**', lambda r: r.fulfill(path=os.path.join(shot.THREE_DIR, r.request.url.split('/')[-1]), content_type='application/javascript', headers={'Access-Control-Allow-Origin':'*'})); pg.route('https://fonts.*/**', lambda r: r.abort())
    pg.goto(f'http://127.0.0.1:{port}/index.html'); pg.wait_for_function("window.__sim && (window.__sim.ready || window.__simError)")
    for tk in sys.argv[1].split(','):
        r=pg.evaluate("""([id,kn])=>{ const G=__sim,s=G.s,o=[]; G.set.boat=id; G.setScale(0.25); document.querySelector('#start [data-start=seyir]').click(); G.set.windKn=kn; G.apply.wind(true); const run=(n)=>{ for(let i=0;i<n;i++) G.adim(1/30); }; const soz=[]; const s0=G.say; G.say=(m,k,q)=>{ soz.push(m); s0(m,k,q); };
          G.place('seyir',48,G.openSide(48),null); s.autoMain=s.autoJib=s.autoTune=true; G.pilot={twa:48,side:s.twa>=0?1:-1}; run(360); const y=s.twa>=0?1:-1; G.pilot={twa:48,side:-y};
          for(let k=0;k<26;k++){ const D=G.ekip.gem.durum(); o.push(`${k} twa ${Math.round(s.twa*57.3*y)} kn ${(s.sog/0.5144).toFixed(1)} u ${s.u.toFixed(2)} flok ${s.L.jibP.toFixed(2)} ${s.L.jibS.toFixed(2)} ideal ${s.jibIdeal.toFixed(2)} açı ${Math.round(s.jib*57.3)} luff ${s.luffJib.toFixed(2)} ana ${s.L.mainSheet.toFixed(2)}/${s.sheetIdeal.toFixed(2)} dümen ${s.rudderCmd.toFixed(2)} | ` + D.map((d)=>d.is).join(' / ') + (soz.length?'  «'+soz.splice(0).join(' ')+'»':'')); run(30); } G.say=s0; return o; }""",[tk,kn])
        print(tk); print('\n'.join('  '+x for x in r))
    print(logs[:3]); b.close()
