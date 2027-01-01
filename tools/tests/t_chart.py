# Harita ekranı, küçük harita, hedef satırı, konum kaydı ve kayan merkezin sürekliliği.
import sys, json, time
sys.path.insert(0, '/home/claude/sailtest')
import shot
from playwright.sync_api import sync_playwright
from PIL import Image, ImageChops
port = shot.serve()
ok = True
def check(name, cond, info=''):
    global ok
    print(('  tamam  ' if cond else '  HATA   ') + name + (' · ' + str(info) if info != '' else ''))
    if not cond: ok = False
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', headless=True, args=['--host-resolver-rules=MAP fonts.googleapis.com 127.0.0.1:9, MAP fonts.gstatic.com 127.0.0.1:9', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox', '--no-proxy-server'])
    ctx = b.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=2, has_touch=True, is_mobile=True)
    pg = ctx.new_page(); logs = []
    pg.on('console', lambda m: logs.append(m.type + ': ' + m.text) if m.type == 'error' and 'Failed to load resource' not in m.text else None)
    pg.on('pageerror', lambda e: logs.append('PAGEERROR: ' + str(e)))
    pg.add_init_script("window.__manual = true;")
    pg.goto(f'http://127.0.0.1:{port}/index.html'); pg.wait_for_function("window.__sim && (window.__sim.ready || window.__simError)", timeout=240000)
    pg.evaluate("""() => { const G = window.__sim; let t = performance.now(); window.__run = (n, dt = 1/60) => { for (let i = 0; i < n; i++) { t += dt * 1000; G.frame(t); } }; document.body.classList.add('ready'); __run(3); }""")
    check('açılışta "devam et" düğmesi yok', pg.evaluate("document.getElementById('st-resume').hidden") is True)
    pg.click('#start [data-start=seyir]'); pg.evaluate("__sim.setScale(0.6); __run(20)")
    pg.screenshot(path='/home/claude/sailtest/ch_hud.png', timeout=300000)
    # harita
    pg.click('#mini'); pg.evaluate("__run(2)")
    check('harita açıldı', pg.evaluate("!document.getElementById('chart').hidden && __sim.chart.isOpen"))
    pg.screenshot(path='/home/claude/sailtest/ch_1.png', timeout=300000)
    pg.click('#chart-dest .chip[data-v="Hydra"]'); pg.evaluate("__run(2)")
    nav = pg.evaluate("(() => { const n = __sim.nav(); return n ? { ad: n.ad, nm: +(n.dist / 1852).toFixed(1), brg: Math.round(((n.brg * 180 / Math.PI) % 360 + 360) % 360) } : null; })()")
    check('hedef Hydra: kerteriz ve mesafe', nav and nav['ad'] == 'Hydra' and 33 < nav['nm'] < 38 and 185 < nav['brg'] < 200, nav)
    pg.click('#chart-all'); pg.evaluate("__run(2)"); pg.screenshot(path='/home/claude/sailtest/ch_2.png', timeout=300000)
    print('  harita metni:', pg.evaluate("document.getElementById('chart-pos').textContent + ' | ' + document.getElementById('chart-nav').textContent"))
    pg.click('#chart-me'); pg.click('#chart-in'); pg.evaluate("__run(2)"); pg.screenshot(path='/home/claude/sailtest/ch_3.png', timeout=300000)
    pg.click('#chart-x'); pg.evaluate("__run(30)")
    check('harita kapandı, hedef satırı göründü', pg.evaluate("document.getElementById('chart').hidden && document.getElementById('navline').textContent.indexOf('Hydra') === 0"), pg.evaluate("document.getElementById('navline').textContent"))
    pg.screenshot(path='/home/claude/sailtest/ch_hud2.png', timeout=300000)
    # kayan merkez: güneye doğru uzun seyir (rota tutucu ile); mutlak konum sıçramamalı
    r = pg.evaluate("""() => { const G = __sim, s = G.s, D = Math.PI / 180; s.autoMain = s.autoJib = s.autoTune = true; s.autoDumen = false; G.pilot = null;      // dümeni sınama tutuyor
      const a0 = G.abs(), o0 = [G.org.x, G.org.z]; let jumps = 0, maxStep = 0, rebases = 0, prev = G.abs(), po = G.org.x + ',' + G.org.z, maxLocal = 0;
      for (let i = 0; i < 12000; i++) { const e = Math.atan2(Math.sin(200 * D - s.psi), Math.cos(200 * D - s.psi)); G.setRudder(Math.max(-1, Math.min(1, 3.5 * (Math.max(-0.4, Math.min(0.4, 1.3 * e)) - s.om)))); G.ff(1 / 30);
        const a = G.abs(), st = Math.hypot(a[0] - prev[0], a[1] - prev[1]); maxStep = Math.max(maxStep, st); if (st > 0.6) jumps++; prev = a; maxLocal = Math.max(maxLocal, Math.abs(s.x), Math.abs(s.z)); const o = G.org.x + ',' + G.org.z; if (o !== po) { rebases++; po = o; } }
      G.setRudder(0);
      return { from: a0.map(Math.round), to: G.abs().map(Math.round), org1: [G.org.x, G.org.z], rebases, jumps, maxStep: +maxStep.toFixed(3), maxLocal: Math.round(maxLocal), kn: +(s.sog / 0.5144).toFixed(1), track: G.track.length, hs: +G.waves.hs.toFixed(2), fetch: Math.round(G.sea.fetch), moor: [Math.round(G.WORLD.mooring[0] + G.org.x), Math.round(G.WORLD.mooring[1] + G.org.z)] }; }""")
    check('uzun seyirde merkez kaydı, konum sıçramadı, bağlama yeri yerinde', r['rebases'] >= 1 and r['jumps'] == 0 and r['maxLocal'] <= 660 and r['moor'] == [13400, -30800], r)
    # merkez kaymasının tam anında görüntü: kaymadan önce iki kare (gürültü tabanı), zorla kaydırdıktan sonra bir kare
    pg.evaluate("""() => { const G = __sim; G.setScale(0.6); G.camSnap(); __run(40); G.paused = true; __run(40); }"""); pg.screenshot(path='/home/claude/sailtest/ch_rb0.png', timeout=300000)
    pg.evaluate("__run(6)"); pg.screenshot(path='/home/claude/sailtest/ch_rb0b.png', timeout=300000)
    pg.evaluate("""() => { const G = __sim; G.rebase(1000, -1000); __run(6); }"""); pg.screenshot(path='/home/claude/sailtest/ch_rb1.png', timeout=300000)
    pg.evaluate("__sim.rebase()")
    # kayıt ve devam
    pg.evaluate("__sim.paused = false; __sim.saveVoyage()")
    sv = pg.evaluate("JSON.parse(localStorage.getItem('meltem.voyage') || 'null')")
    check('seyir kaydedildi', sv and sv['v'] == 1 and sv['dest'] == 'Hydra' and len(sv['track']) > 3, {k: sv[k] for k in ('x', 'z', 'where', 'dest', 'mode')} if sv else None)
    pos_before = pg.evaluate("__sim.abs().map(Math.round)")
    pg.reload(); pg.wait_for_function("window.__sim && (window.__sim.ready || window.__simError)", timeout=240000)
    pg.evaluate("""() => { const G = window.__sim; let t = performance.now(); window.__run = (n, dt = 1/60) => { for (let i = 0; i < n; i++) { t += dt * 1000; G.frame(t); } }; document.body.classList.add('ready'); __run(3); }""")
    pg.wait_for_function("!document.querySelector('#start [data-start=seyir]').disabled", timeout=20000)
    txt = pg.evaluate("document.getElementById('st-resume').hidden ? '' : document.getElementById('st-resume-txt').textContent")
    check('yeniden açılışta "devam et" düğmesi', txt != '', txt)
    pg.screenshot(path='/home/claude/sailtest/ch_start.png', timeout=300000)
    pg.click('#st-resume'); pg.evaluate("__run(10)")
    pos_after = pg.evaluate("__sim.abs().map(Math.round)")
    st = pg.evaluate("(() => { const G = __sim, s = G.s; return { mode: G.mode, dest: G.dest && G.dest.ad, kn: +(s.sog / 0.5144).toFixed(1), track: G.track.length, halyard: s.L.halyard, moored: s.moored }; })()")
    check('kaldığı yerden devam', abs(pos_after[0] - pos_before[0]) < 60 and abs(pos_after[1] - pos_before[1]) < 60 and st['dest'] == 'Hydra' and st['halyard'] > 0.8, {'önce': pos_before, 'sonra': pos_after, **st})
    pg.evaluate("__sim.setScale(0.6); __run(20)"); pg.screenshot(path='/home/claude/sailtest/ch_resume.png', timeout=300000)
    for l in dict.fromkeys(x[:300] for x in logs):
        if 'ERR_CONNECTION_REFUSED' not in l and 'net::ERR_FAILED' not in l: print('LOG', l); ok = False      # yazı tipi sunucusuna bağlanamamak (sınama ortamı) hata sayılmaz
    b.close()
def frac(p, q):
    d = ImageChops.difference(Image.open(p).convert('RGB'), Image.open(q).convert('RGB')).convert('L'); hi = d.histogram(); return sum(hi[24:]) / sum(hi)
base, moved = frac('/home/claude/sailtest/ch_rb0.png', '/home/claude/sailtest/ch_rb0b.png'), frac('/home/claude/sailtest/ch_rb0b.png', '/home/claude/sailtest/ch_rb1.png')
check('merkez kayınca görüntü değişmedi (farklı piksel oranı: kaymadan / kayınca)', moved < base * 1.6 + 0.004, (round(base, 4), round(moved, 4)))
ims = [Image.open(f'/home/claude/sailtest/{n}.png') for n in ('ch_hud', 'ch_1', 'ch_2', 'ch_3', 'ch_hud2', 'ch_start')]
w, h = ims[0].size; sheet = Image.new('RGB', (w * 3 + 16, h * 2 + 8), (40, 40, 40))
for k, im in enumerate(ims): sheet.paste(im, ((k % 3) * (w + 8), (k // 3) * (h + 8)))
sheet.resize((sheet.width // 2, sheet.height // 2), Image.LANCZOS).save('/home/claude/sailtest/ch_sheet.png')
print('SONUÇ:', 'hepsi tamam' if ok else 'HATA VAR')
