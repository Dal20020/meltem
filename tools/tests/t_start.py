# Açılış ekranı: on tekne çipi, tekne değiştirince arkadaki tekne ve yazı değişiyor mu; bellek (geometri, doku) birikiyor mu.
import sys, json, time
sys.path.insert(0, '/home/claude/sailtest')
import shot
from playwright.sync_api import sync_playwright
port = shot.serve()
ok = True
def check(name, cond, info=''):
    global ok
    print(('  tamam  ' if cond else '  KALDI  ') + name + (' — ' + str(info) if info != '' else '')); ok = ok and bool(cond)
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', headless=True, args=['--host-resolver-rules=MAP fonts.googleapis.com 127.0.0.1:9, MAP fonts.gstatic.com 127.0.0.1:9', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox', '--no-proxy-server', '--disable-background-networking'])
    pg = b.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=2, has_touch=True, is_mobile=True).new_page()
    errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)[:300]))
    pg.add_init_script("window.__manual = true;")
    pg.goto(f'http://127.0.0.1:{port}/index.html'); pg.wait_for_function("window.__sim && (window.__sim.ready || window.__simError)", timeout=240000)
    pg.evaluate("""() => { const G = window.__sim; let t = performance.now(); window.__run = (n, dt = 1/60) => { for (let i = 0; i < n; i++) { t += dt * 1000; G.frame(t); } }; document.body.classList.add('ready'); __run(3); }""")
    pg.screenshot(path='/home/claude/sailtest/start_b76.png', timeout=240000)
    chips = pg.evaluate("() => [...document.querySelectorAll('#st-boat .chip')].map((b) => b.textContent + (b.classList.contains('on') ? '*' : '')).join(' ')")
    print('  çipler:', chips); check('açılışta on tekne, 7,6 seçili', chips.count(' ') == 9 and '7,6*' in chips)
    m0 = json.loads(pg.evaluate("() => JSON.stringify(__sim.renderer.info.memory)"))
    # çipe dokun: 15,2
    t0 = time.time(); pg.evaluate("() => { const t0 = performance.now(); [...document.querySelectorAll('#st-boat .chip')].find((b) => b.textContent === '15,2').click(); window.__ms = performance.now() - t0; __run(3); }")
    txt = pg.evaluate("() => document.getElementById('st-boat-txt').textContent + ' // ' + document.getElementById('st-boat-name').textContent + ' // ' + __sim.boat + ' ' + Math.round(window.__ms) + ' ms'")
    print('  ', txt.replace('\n', ' | '))
    check('15,2 seçilince tekne BORA oldu', 'BORA' in txt and 'b152' in txt)
    pg.evaluate("() => { __sim.setScale(1); __run(30); }"); pg.screenshot(path='/home/claude/sailtest/start_b152.png', timeout=240000)
    # hepsini iki tur dolaş: bellek birikmemeli
    r = json.loads(pg.evaluate("""() => { const G = __sim, ms = []; for (let k = 0; k < 2; k++) for (const b of G.BOATS) { const t0 = performance.now(); G.set.boat = b.id; G.changeBoat(b.id); ms.push(Math.round(performance.now() - t0)); __run(2); }
      G.set.boat = 'b76'; G.changeBoat('b76'); __run(2); return JSON.stringify({ ms, mem: G.renderer.info.memory, progs: G.renderer.info.programs.length }); }"""))
    print('  tekne kurma süreleri (ms):', r['ms'], ' bellek önce', m0, 'sonra', r['mem'], 'program', r['progs'])
    check('geometri ve doku sayısı birikmiyor', abs(r['mem']['geometries'] - m0['geometries']) <= 4 and abs(r['mem']['textures'] - m0['textures']) <= 4, (m0, r['mem']))
    # seçim kaydı: sayfayı yenile
    pg.evaluate("() => { [...document.querySelectorAll('#st-boat .chip')].find((b) => b.textContent === '5,5').click(); __run(2); }")
    saved = pg.evaluate("() => JSON.parse(localStorage.getItem('meltem.set') || '{}').boat")
    check('seçim kaydedildi', saved == 'b55', saved)
    pg.reload(); pg.wait_for_function("window.__sim && (window.__sim.ready || window.__simError)", timeout=240000)
    st = pg.evaluate("() => __sim.boat + ' ' + __sim.set.boat + ' K=' + __sim.s.K.toFixed(3)")
    check('yeniden açılınca seçili tekne geldi', st.startswith('b55 b55'), st)
    pg.evaluate("""() => { const G = window.__sim; let t = performance.now(); window.__run = (n, dt = 1/60) => { for (let i = 0; i < n; i++) { t += dt * 1000; G.frame(t); } }; document.body.classList.add('ready'); G.setScale(1); __run(30); }""")
    pg.screenshot(path='/home/claude/sailtest/start_b55.png', timeout=240000)
    # eğitim başlat: 7,6 m'ye döner
    pg.evaluate("() => { document.querySelector('#start [data-start=egitim]').click(); __run(3); }")
    st = pg.evaluate("() => __sim.boat + ' ' + __sim.set.boat + ' mode=' + __sim.mode")
    check('eğitim 7,6 m ile başlıyor, seçim duruyor', st.startswith('b76 b55'), st)
    check('sayfa hatası yok', not errs, errs[:3])
    print('  gölgelendirici hatası:', pg.evaluate("(__sim.shaderErrors || []).length"))
    b.close()
print('SONUÇ:', 'hepsi geçti' if ok else 'KALAN VAR'); sys.exit(0 if ok else 1)
