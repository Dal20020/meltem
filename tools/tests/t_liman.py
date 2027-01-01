# Liman görüntüleri: en sık bağlı teknelerin önünden. t_liman.py ETİKET yer1,yer2 [uzaklık,yükseklik;…]
import sys, json, time
sys.path.insert(0, __import__('os').path.dirname(__import__('os').path.abspath(__file__)))
import shot
from playwright.sync_api import sync_playwright
from PIL import Image
port = shot.serve(); TAG = sys.argv[1]; YER = sys.argv[2].split(','); GOR = [tuple(float(a) for a in q.split(',')) for q in (sys.argv[3] if len(sys.argv) > 3 else '45,7;120,14').split(';')]; W, H = 900, 520
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', headless=True, args=['--host-resolver-rules=MAP fonts.googleapis.com 127.0.0.1:9, MAP fonts.gstatic.com 127.0.0.1:9', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox', '--no-proxy-server', '--disable-background-networking'])
    pg = b.new_page(viewport={'width': W, 'height': H}); logs = []
    pg.on('pageerror', lambda e: logs.append('PE ' + str(e)[:300])); pg.on('console', lambda m: logs.append(m.type + ': ' + m.text[:300]) if m.type in ('error', 'warning') and 'ERR_' not in m.text and 'GPU stall' not in m.text else None); pg.add_init_script("window.__manual = true;")
    pg.goto(f'http://127.0.0.1:{port}/index.html'); pg.wait_for_function("window.__sim && (window.__sim.ready || window.__simError)", timeout=180000); print(pg.evaluate("window.__simError||''"), logs[:4])
    pg.evaluate("""() => { const G = __sim; let t = performance.now(); window.__run = (n) => { for (let i = 0; i < n; i++) { t += 1000 / 60; G.frame(t); } }; document.body.classList.add('ready'); __run(2); }"""); pg.click('#start [data-start=seyir]')
    pg.evaluate("() => { const G = __sim; G.setScale(1); document.getElementById('hud').style.visibility = 'hidden'; G.set.time = 'gunduz'; G.apply.time(true); G.set.weather = 'acik'; G.apply.weather(true); }"); ims = []
    for y in YER:
        for (uz, yuk) in GOR:
            t = time.time()
            r = pg.evaluate("""([ad, uz, yuk]) => { const G = __sim, S = G.towns.sokak, K = G.towns.plan.kasabalar.find((k) => k.ad.toLowerCase().includes(ad.toLowerCase())); if (!K) return G.towns.plan.kasabalar.map((k) => k.ad).join(', ');
              G.freeCam = null; let a = null; if (window.__yer !== ad) { G.jumpTo(K.lx, K.lz, true); G.s.x += 0; __run(3); window.__yer = ad; } const o = S.kurulu.get(K.ad); if (!o || !o.tekne.length) return 'tekne yok ' + [...S.kurulu.keys()].join();
              let en = null, sk = -1; for (const q of o.tekne) { let n = 0; for (const w of o.tekne) { const d = Math.hypot(w[0] - q[0], w[1] - q[1]); if (d < 45) n += w[3] > 7 ? 1.5 : 0.4; } if (n > sk && q[3] < 20) { sk = n; en = q; } }
              const dx = Math.sin(en[4]), dz = Math.cos(en[4]), nx = -dz, nz = dx, cx = en[0] + dx * uz + nx * uz * 0.35, cz = en[1] + dz * uz + nz * uz * 0.35; G.jumpTo(en[0] + dx * 60, en[1] + dz * 60, true); G.freeCam = [cx, yuk, cz, en[0], 2.6, en[1], 46]; __run(4); const T = S.TUR, say = {}; let tr = 0; for (const k in T) if (T[k].n) { say[k] = T[k].n; tr += T[k].n * T[k].tris; } G.post.resetHistory(); __run(10); return { say, tr, tekne: o.tekne.length }; }""", [y, uz, yuk])
            f = f'/tmp/{TAG}_{y}_{int(uz)}.png'; pg.screenshot(path=f, timeout=240000); ims.append(Image.open(f).convert('RGB')); print(y, uz, json.dumps(r)[:700], '%.0f s' % (time.time() - t), flush=True)
    print(pg.evaluate("JSON.stringify((__sim.shaderErrors||[]).slice(0,2))")[:1500], list(dict.fromkeys(logs))[:5]); b.close()
c = len(GOR); S = Image.new('RGB', (W * c, H * (len(ims) // c))); [S.paste(i, ((k % c) * W, (k // c) * H)) for k, i in enumerate(ims)]; S.save(f'/tmp/{TAG}_liman.png'); print(S.size)
