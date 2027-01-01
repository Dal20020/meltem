import sys, os, json
sys.path.insert(0, __import__('os').path.dirname(__import__('os').path.abspath(__file__)))
import shot
from playwright.sync_api import sync_playwright
port=shot.serve()
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome', headless=True, args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--no-sandbox','--disable-background-networking'])
    ctx=b.new_context(viewport={'width':390,'height':844}, device_scale_factor=1, has_touch=True, is_mobile=True); pg=ctx.new_page(); logs=[]; pg.set_default_timeout(600000); pg.add_init_script("window.__manual = true;"); pg.on('pageerror', lambda e: logs.append(str(e)[:500]))
    pg.route('https://cdn.jsdelivr.net/**', lambda r: r.fulfill(path=os.path.join(shot.THREE_DIR, r.request.url.split('/')[-1]), content_type='application/javascript', headers={'Access-Control-Allow-Origin':'*'})); pg.route('https://fonts.*/**', lambda r: r.abort()); pg.route('https://*.open-meteo.com/**', lambda r: r.abort())
    pg.goto(f'http://127.0.0.1:{port}/index.html'); pg.wait_for_function("window.__sim && (window.__sim.ready || window.__simError)")
    r=pg.evaluate("""() => { const G = __sim, s = G.s, L = []; G.setScale(0.67); let t = performance.now(); for (let i = 0; i < 2; i++) { t += 33; G.frame(t); } document.body.classList.add('ready'); G.start('gorev'); G.bagla.sifirla(); const V = G.gorev.V, K = G.gorev.K; V.adim = 'seyir'; V.idx = 4; G.motor.durdur(); K.V.alk = 1.2; K.V.yorgun = 0.9; s.L.halyard = 1; s.L.balanc = 0; s.L.furl = 0; for (let i = 0; i < 20; i++) G.adim(0.1); G.sahne(9000, -26500, 1, 80); s.autoMain = s.autoJib = false; for (let i = 0; i < 20; i++) G.adim(0.1);
      L.push(['yükler', JSON.stringify(s.load), s.mainKey, K.kayar(), G.gorev.aktif, G.t]);
      for (let i = 0; i < 12; i++) { const m = []; const say0 = G.say; G.emir(s.mainKey, i % 2 ? 0.25 : -0.25); const h0 = s.L[s.mainKey]; let en = 0; for (let k = 0; k < 260; k++) { G.adim(0.1); } L.push([i, s.mainKey, h0.toFixed(2), s.L[s.mainKey].toFixed(2), JSON.stringify(s.emir), G.t.toFixed(0), (s.load[s.mainKey]).toFixed(2), s.autoMain, G.msg.map((m) => m.text).join(' / ')]); G.msg.length = 0; }
      return L; }"""); [print(x) for x in r]; print(logs[:3]); b.close()
