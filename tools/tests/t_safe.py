# Ana ekran uygulaması düzeni: çentik ve ana ekran çizgisi payları (safe-area) taklit edilir.
# iPhone 14 dikey: üst 47, alt 34. Yatay: sol/sağ 47, alt 21.
import sys, json, os
sys.path.insert(0, __import__('os').path.dirname(__import__('os').path.abspath(__file__)))
import shot
from playwright.sync_api import sync_playwright
from PIL import Image
OUT = '/tmp'
def run(tag, w, h, insets):
    port = shot.serve(); logs = []
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path='/usr/bin/google-chrome', headless=True, args=['--host-resolver-rules=MAP fonts.googleapis.com 127.0.0.1:9, MAP fonts.gstatic.com 127.0.0.1:9', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox', '--no-proxy-server'])
        ctx = b.new_context(viewport={'width': w, 'height': h}, device_scale_factor=1, has_touch=True, is_mobile=True)
        pg = ctx.new_page()
        css = ';'.join(f'--{k}:{v}px' for k, v in insets.items())
        pg.add_init_script("window.__manual = true; document.addEventListener('DOMContentLoaded', () => { document.documentElement.style.cssText += '%s'; });" % css)
        pg.on('console', lambda m: logs.append(m.type + ': ' + m.text[:200]) if m.type == 'error' and 'fonts.g' not in (m.location.get('url') or '') and 'ERR_CONNECTION_REFUSED' not in m.text else None)
        pg.on('pageerror', lambda e: logs.append('PAGEERROR: ' + str(e)[:300]))
        pg.goto(f'http://127.0.0.1:{port}/index.html')
        pg.wait_for_function("window.__sim && (window.__sim.ready || window.__simError)", timeout=180000)
        pg.evaluate("""() => { const G = window.__sim; let t = performance.now(); window.__run = (n, dt = 1/60) => { for (let i = 0; i < n; i++) { t += dt * 1000; G.frame(t); } }; document.body.classList.add('ready'); __run(3); window.dispatchEvent(new Event('resize')); }""")
        shots = []
        def snap(name):
            pg.evaluate("__run(4)"); path = f'{OUT}/safe_{tag}_{name}.png'; pg.screenshot(path=path, timeout=120000); shots.append(path)
        snap('1start')
        pg.click('#start [data-start=egitim]'); pg.evaluate("__run(30)"); snap('2tani')
        # çekmecedeki bir halatın dersi (mandar), sonra seyirde bir ders (ana ıskota: trim göstergesi açık), sonra dersler listesi
        pg.evaluate("() => { const T = __sim.tutorial; T.open(1); for (let i = 0; i < 4; i++) T.next(); __run(12); }"); snap('3ders')
        pg.evaluate("() => { const T = __sim.tutorial; T.open(5); T.next(); T.next(); __run(12); }"); snap('3seyir')
        pg.click('#l-menu'); pg.evaluate("__run(6)"); snap('3liste')
        pg.click('#l-skip'); pg.evaluate("__run(10)")
        if pg.evaluate("!document.body.classList.contains('drawer-open')"): pg.click('#b-lines')
        pg.evaluate("__run(20)"); snap('4cekmece')
        pg.click('#b-lines'); pg.click('#b-menu'); pg.evaluate("__run(10)"); snap('5menu')
        pg.click('#m-tabs [data-pane=p-seyir]'); pg.evaluate("__run(6)"); snap('6menu_seyir')
        pg.click('[data-close=menu]'); pg.evaluate("__sim.say('Deneme mesajı: tramola', 'ok', 5); __run(30)"); snap('7seyir')
        pg.click('#b-crew'); pg.evaluate("__run(8)"); snap('8ekip'); pg.click('[data-close=crew]')
        # taşma denetimi: görünür her arayüz öğesi güvenli alanın içinde mi?
        res = pg.evaluate("""(ins) => { const bad = []; const W = innerWidth, H = innerHeight;
          for (const el of document.querySelectorAll('#hud > *, #hud > * *')) { const r = el.getBoundingClientRect(); const cs = getComputedStyle(el);
            if (!r.width || !r.height || cs.visibility === 'hidden' || cs.display === 'none' || el.closest('#start') || el.id === 'gl') continue;
            if (!el.matches('button, input, .rope, #tiller, #spd, #hdg, #lesson, #toast, #dial, #mini, .sheet')) continue;
            if (r.top < ins.st - 0.5 || r.bottom > H - ins.sb + 0.5 || r.left < ins.sl - 0.5 || r.right > W - ins.sr + 0.5) bad.push((el.id || el.className || el.tagName) + ' ' + [r.left, r.top, r.right, r.bottom].map(Math.round).join(',')); }
          return bad; }""", {'st': insets.get('st', 0), 'sb': insets.get('sb', 0), 'sl': insets.get('sl', 0), 'sr': insets.get('sr', 0)})
        b.close()
    ims = [Image.open(s) for s in shots]
    sheet = Image.new('RGB', (sum(i.width for i in ims) + 8 * (len(ims) - 1), max(i.height for i in ims)), (60, 60, 60)); x = 0
    for i in ims: sheet.paste(i, (x, 0)); x += i.width + 8
    return sheet, res, logs
mode = sys.argv[1]
if mode == 'dikey': sheet, res, logs = run('dikey', 390, 844, {'st': 47, 'sb': 34})
else: sheet, res, logs = run('yatay', 844, 390, {'sl': 47, 'sr': 47, 'sb': 21})
if mode == 'dikey': sheet = sheet.resize((sheet.width * 2 // 3, sheet.height * 2 // 3), Image.LANCZOS)
else:
    # yatay kareleri 2 sütun halinde diz
    w, h = 844, 390; n = sheet.width // (w + 8) + 1; grid = Image.new('RGB', (w * 2 + 8, (h + 8) * ((n + 1) // 2)), (60, 60, 60))
    for i in range(n): grid.paste(sheet.crop((i * (w + 8), 0, i * (w + 8) + w, h)), ((i % 2) * (w + 8), (i // 2) * (h + 8)))
    sheet = grid.resize((grid.width * 2 // 3, grid.height * 2 // 3), Image.LANCZOS)
sheet.save(f'{OUT}/safe_{mode}.png')
print('güvenli alan dışına taşan:', res or 'yok'); [print('LOG', l) for l in dict.fromkeys(logs)]
