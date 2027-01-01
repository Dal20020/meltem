# Canlı kipte sert hava: her rüzgârda ilk iki dakika; açı, yatma, hız, olay
import sys, os, json
sys.path.insert(0, __import__('os').path.dirname(__import__('os').path.abspath(__file__)))
import shot, importlib.util
from playwright.sync_api import sync_playwright
spec=importlib.util.spec_from_file_location('tc','/tmp/t_canli.py')
src=open(__import__('os').path.join(__import__('os').path.dirname(__import__('os').path.abspath(__file__)), 't_canli.py')).read().split("hangi=sys.argv")[0]; exec(src)
RUZ=[(16,22),(20,28),(24,34),(28,39),(32,44)]
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome', headless=True, args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--no-sandbox','--disable-background-networking'])
    ctx=b.new_context(viewport={'width':320,'height':600}, device_scale_factor=1); pg=ctx.new_page(); logs=[]; pg.set_default_timeout(240000)
    pg.add_init_script("window.__manual = true;"); pg.on('pageerror', lambda e: logs.append(str(e)[:400]))
    pg.route('https://cdn.jsdelivr.net/**', lambda r: r.fulfill(path=os.path.join(shot.THREE_DIR, r.request.url.split('/')[-1]), content_type='application/javascript', headers={'Access-Control-Allow-Origin':'*'})); pg.route('https://fonts.*/**', lambda r: r.abort())
    S['x']=('2027-01-03T10:30:00Z',20,190,28,3,60,0,20000,1.0,0.9,0.3,190,5)
    pg.route('https://*.open-meteo.com/**', lambda r: r.fulfill(body=yanit('x', r.request.url), content_type='application/json', headers={'Access-Control-Allow-Origin':'*'}))
    pg.goto(f'http://127.0.0.1:{port}/index.html?simdi={S["x"][0]}'); pg.wait_for_function("window.__sim && (window.__sim.ready || window.__simError)"); pg.wait_for_function('__sim.canli.V.al > 0', timeout=30000)
    for tekne in (sys.argv[1].split(',') if len(sys.argv)>1 else ['b55','b76','b116']):
        for kn,sag in RUZ:
            r=pg.evaluate("""([id, kn, sag]) => { const G = __sim, s = G.s; G.setScale(0.3); G.set.boat = id; const V = G.canli.V; for (const p of V.hava) { p.su.wind_speed_10m = kn; p.su.wind_gusts_10m = sag; p.s.wind_speed_10m = p.s.wind_speed_10m.map(() => kn); p.s.wind_gusts_10m = p.s.wind_gusts_10m.map(() => sag); }
              G.start('canli'); const o = []; let yat = 0, mn = 1e9, mx = 0, ev = {}; for (let i = 0; i < 3600; i++) { G.adim(1 / 30); yat = Math.max(yat, Math.abs(s.phi * 57.3)); const a = Math.abs(s.twa * 57.3); mn = Math.min(mn, a); mx = Math.max(mx, a); for (const e of s.events) ev[e.type] = (ev[e.type] || 0) + 1; if (i % 450 === 449) o.push(`${Math.round(s.twa * 57.3)}/${Math.round(Math.abs(s.phi * 57.3))}/${(s.sog / 0.5144).toFixed(1)}`); }
              return { bf: V.bf, bagli: s.moored, camadan: [s.L.reef1, s.L.reef2, +s.L.furl.toFixed(2), +s.L.halyard.toFixed(2)], yat: Math.round(yat), twa: [Math.round(mn), Math.round(mx)], iz: o.join('  '), ana: s.areaMain.toFixed(1), flok: s.areaJib.toFixed(1), msg: G.msg.slice(-3).map((m) => m.text) }; }""", [tekne, kn, sag])
            print(tekne, kn, sag, json.dumps(r, ensure_ascii=False), flush=True)
    print(logs[:4]); b.close()
