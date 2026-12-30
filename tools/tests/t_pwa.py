# Bağımsız site sınaması: ilk açılış, çevrimdışı açılış, açılış ekranında ve seyirde güncelleme,
# bozuk yayın (özet tutmazsa kurulmaz), önbellek silinince kendini onarma.
# Site /meltem/ alt yolunda sunulur (GitHub Pages proje sitesi gibi).
import functools, hashlib, http.server, json, os, shutil, socketserver, subprocess, sys, tempfile, threading, time
os.environ['PW_EXPERIMENTAL_SERVICE_WORKER_NETWORK_EVENTS'] = '1'
from playwright.sync_api import sync_playwright

ROUTE = '--route' in sys.argv          # sınama aracının ağ araya girmesi: Chrome aynı betiği yeniden kurar (savunma sınanır)
SRC = os.environ.get('MELTEM_ROOT', '/home/claude/meltem')
base = tempfile.mkdtemp(prefix='pwa_'); SITE = os.path.join(base, 'meltem')
shutil.copytree(SRC, SITE, ignore=shutil.ignore_patterns('.git'))
import re as _re
NF = len(json.loads(_re.search(r"const FILES = (\[.*?\]);\n", open(os.path.join(SITE, 'sw.js'), encoding='utf-8').read(), _re.S).group(1)))      # önbelleğe alınan dosya sayısı


class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
    def end_headers(self):
        self.send_header('Cache-Control', 'max-age=600'); super().end_headers()      # GitHub Pages gibi 10 dk


socketserver.TCPServer.allow_reuse_address = True
srv = socketserver.ThreadingTCPServer(('127.0.0.1', 0), functools.partial(Q, directory=base)); PORT = srv.server_address[1]
threading.Thread(target=srv.serve_forever, daemon=True).start()
URL = f'http://127.0.0.1:{PORT}/meltem/'
T0 = time.time(); fails = []


def say(*a): print(f'[{time.time() - T0:6.1f}s]', *a, flush=True)
def check(name, ok, extra=''):
    say(('GEÇTİ ' if ok else 'KALDI ') + name, extra)
    if not ok: fails.append(name)
def stamp(force=False): return subprocess.run([sys.executable, os.path.join(SITE, 'tools', 'stamp.py')] + (['--force'] if force else []), capture_output=True, text=True).stdout.strip()
def touch_js(tag):
    with open(os.path.join(SITE, 'js', 'waves.js'), 'a', encoding='utf-8') as f: f.write(f'\n// sınama {tag}\n')


READY = "window.__sim && (window.__sim.ready || window.__simError)"
STATE = """(async () => {
  const keys = await caches.keys(); const out = { keys, n: 0, ver: (document.querySelector('meta[name=meltem-version]')||{}).content, ctl: !!navigator.serviceWorker.controller,
    origin: performance.timeOrigin, err: window.__simError || null, ready: !!(window.__sim && window.__sim.ready), cls: document.body.className, mver: (document.getElementById('m-ver')||{}).textContent };
  for (const k of keys) if (k !== 'meltem-fonts') out.n += (await (await caches.open(k)).keys()).length;
  const reg = await navigator.serviceWorker.getRegistration(); out.reg = reg ? { active: !!reg.active, waiting: !!reg.waiting, installing: !!reg.installing, scope: reg.scope } : null;
  out.three = performance.getEntriesByType('resource').map(e => e.name).filter(n => /three/.test(n));
  out.waves = (await (await fetch('js/waves.js')).text()).split('\\n').filter(l => l.startsWith('// sınama')).pop() || '';
  return out; })()"""


def settle(pg, tag, secs=240):
    """Bekleyen güncelleme kendiliğinden uygulanır; koşullar aynı sayfada art arda üç yoklamada sağlanana kadar bekler."""
    t = time.time(); st = None; streak = 0; origin = None
    while time.time() - t < secs:
        try:
            st = pg.evaluate(STATE)
            ok = st['waves'] == tag and st['ctl'] and st['ready'] and st['n'] == NF and not st['reg']['waiting'] and not st['reg']['installing']
            streak = streak + 1 if ok and st['origin'] == origin else (1 if ok else 0); origin = st['origin']
            if streak >= 3: return st
        except Exception: streak = 0
        time.sleep(1)
    return st

with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', headless=True, args=['--host-resolver-rules=MAP fonts.googleapis.com 127.0.0.1:9, MAP fonts.gstatic.com 127.0.0.1:9', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox', '--disable-background-networking', '--disable-sync', '--no-first-run', '--no-proxy-server'])
    ctx = b.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=1, has_touch=True, is_mobile=True, service_workers='allow')
    if ROUTE:
        ctx.route('https://fonts.googleapis.com/**', lambda r: r.fulfill(body='/* yazı tipi yok */', content_type='text/css', headers={'Access-Control-Allow-Origin': '*'}))
        ctx.route('https://fonts.gstatic.com/**', lambda r: r.abort())
    ext = []
    ctx.on('request', lambda r: ext.append(r.url) if not r.url.startswith(URL[:-8]) and 'fonts.g' not in r.url else None)
    pg = ctx.new_page(); logs = []
    pg.on('console', lambda m: logs.append(m.type + ': ' + m.text + ' @' + (m.location.get('url') or '')[-60:]) if m.type == 'error' and 'fonts.g' not in (m.location.get('url') or '') else None)
    pg.on('pageerror', lambda e: logs.append('PAGEERROR: ' + str(e)))
    loads = []
    pg.on('load', lambda: loads.append(time.time()))

    # 1) ilk açılış
    pg.goto(URL); pg.wait_for_function(READY, timeout=240000)
    pg.wait_for_function("navigator.serviceWorker.controller !== null", timeout=60000)
    st = pg.evaluate(STATE); say('ilk açılış', json.dumps(st, ensure_ascii=False))
    check('ilk açılış: oyun açıldı', st['ready'] and not st['err'])
    check('ilk açılış: önbellek dolu (%d dosya)' % NF, st['n'] == NF, st['n'])
    check('ilk açılış: three.js sitenin kendi kopyasından', len(st['three']) == 1 and '/meltem/vendor/three.module.min.js' in st['three'][0], st['three'])
    check('ilk açılış: dış adrese istek yok', not ext, ext[:4])
    check('ilk açılış: sürüm satırı', (st['mver'] or '').startswith('Sürüm ') and st['ver'] in st['mver'], st['mver'])
    check('kapsam /meltem/', st['reg'] and st['reg']['scope'].endswith('/meltem/'), st['reg'])
    man = pg.evaluate("(async () => { const m = await (await fetch('manifest.webmanifest')).json(); const out = { name: m.short_name, display: m.display, start: m.start_url, icons: [] }; for (const i of m.icons) { const r = await fetch(i.src); out.icons.push([i.src, r.status, r.headers.get('content-type')]); } for (const l of document.querySelectorAll('link[rel=apple-touch-icon], link[rel=apple-touch-startup-image], link[rel=icon]')) { const r = await fetch(l.href); out.icons.push([l.getAttribute('href'), r.status]); } return out; })()")
    check('manifest ve görseller', man['name'] == 'Meltem' and all(i[1] == 200 for i in man['icons']), json.dumps(man))
    n_loads = len(loads)

    # 2) çevrimdışı açılış
    ctx.set_offline(True); pg.reload(); pg.wait_for_function(READY, timeout=240000)
    st = pg.evaluate(STATE)
    check('çevrimdışı: oyun açıldı', st['ready'] and not st['err'], st['err'] or '')
    pg.click('#start [data-start=seyir]'); time.sleep(2)
    check('çevrimdışı: seyir başladı', 'playing' in pg.evaluate('document.body.className'))
    ctx.set_offline(False)

    # 3) açılış ekranında güncelleme: kendiliğinden geçer
    touch_js('A'); say('damga:', stamp())
    n_loads = len(loads); pg.reload()
    st = settle(pg, '// sınama A')
    check('açılışta güncelleme: yeni dosya geldi', st['waves'] == '// sınama A', st['waves'])
    check('açılışta güncelleme: sayfa bir kez yenilendi', len(loads) - n_loads == 2, len(loads) - n_loads)
    check('açılışta güncelleme: tek önbellek kaldı', len([k for k in st['keys'] if k != 'meltem-fonts']) == 1 and st['n'] == NF, st['keys'])
    check('açılışta güncelleme: oyun açıldı', st['ready'] and not st['err'], st['err'] or '')

    # 4) seyirde güncelleme: sayfa yenilenmez; menüdeki düğmeyle geçer
    pg.click('#start [data-start=seyir]'); time.sleep(1.5)
    pg.evaluate("window.__mark = 1")
    touch_js('B'); say('damga:', stamp()); n_loads = len(loads)
    pg.evaluate("window.__meltemPwa.check()")
    pg.wait_for_function("(document.getElementById('m-ver').textContent || '').includes('yeni sürüm hazır')", timeout=240000)
    st = pg.evaluate(STATE)
    check('seyirde güncelleme: sayfa yenilenmedi', pg.evaluate("window.__mark === 1") and len(loads) == n_loads and 'playing' in st['cls'])
    check('seyirde güncelleme: eski sürüm çalışıyor, yenisi bekliyor', st['waves'] == '// sınama A' and st['reg']['waiting'], json.dumps(st['reg']))
    msgs = pg.evaluate("JSON.stringify(window.__sim.msg.map(m => m.text).concat([document.getElementById('toast').textContent]))")
    check('seyirde güncelleme: bildirim', 'Yeni sürüm indi' in msgs, msgs)
    pg.click('#b-menu'); time.sleep(0.4)
    pg.screenshot(path='/home/claude/sailtest/pwa_menu.png')
    pg.click('#m-ver button')
    t = time.time()
    while time.time() - t < 120:
        try:
            if pg.evaluate("window.__mark") is None and pg.evaluate("document.readyState") == 'complete': break
        except Exception: pass
        time.sleep(0.5)
    pg.wait_for_function(READY, timeout=240000); st = pg.evaluate(STATE)
    check('seyirde güncelleme: düğmeyle yeni sürüm', st['waves'] == '// sınama B' and st['ready'], st['waves'])

    # 5) bozuk yayın: sw.js yeni, dosya özeti tutmuyor → kurulmaz, çalışan sürüm kalır
    touch_js('C'); say('damga:', stamp()); touch_js('BOZUK')
    n_loads = len(loads); pg.evaluate("window.__meltemPwa.check()"); time.sleep(12)
    st = pg.evaluate(STATE)
    check('bozuk yayın: kurulmadı', st['reg'] and not st['reg']['waiting'] and not st['reg']['installing'] and len(loads) == n_loads, json.dumps(st['reg']))
    check('bozuk yayın: çalışan sürüm yerinde', st['waves'] == '// sınama B' and st['n'] == NF and len([k for k in st['keys'] if k != 'meltem-fonts']) == 1, st['keys'])
    note = pg.evaluate("(document.querySelector('#start > div:last-child') || {}).textContent || ''")
    check('bozuk yayın: açılış notu temizlendi', 'sürüm' not in note, repr(note))
    say('damga (onarım):', stamp())

    try: pg.reload()
    except Exception: pass                      # güncelleme sayfayı kendi yeniler; sınamanın yenilemesi yarıda kalabilir
    st = settle(pg, '// sınama BOZUK')
    check('onarılan yayın kuruldu', bool(st) and st['waves'] == '// sınama BOZUK' and st['ready'], st and st['waves'])

    # 6) önbellek silinirse: sayfa ağdan açılır, önbellek yeniden dolar
    pg.evaluate("(async () => { for (const k of await caches.keys()) await caches.delete(k); })()")
    n_loads = len(loads); pg.reload(); pg.wait_for_function(READY, timeout=240000)
    st = settle(pg, '// sınama BOZUK')
    check('önbellek silindi: yeniden doldu', bool(st) and st['n'] == NF and st['ready'] and len(loads) - n_loads == 1, json.dumps({'n': st and st['n'], 'keys': st and st['keys'], 'loads': len(loads) - n_loads}, ensure_ascii=False))
    ctx.set_offline(True); pg.reload(); pg.wait_for_function(READY, timeout=240000); st = pg.evaluate(STATE)
    check('önbellek yeniden dolduktan sonra çevrimdışı açılış', st['ready'] and not st['err'], st['err'] or ''); ctx.set_offline(False)

    pg.screenshot(path='/home/claude/sailtest/pwa_start.png')
    seen = set()
    for l in logs:
        if l[:160] in seen: continue
        seen.add(l[:160]); say('LOG', l[:400])
    b.close()
say('MOD:', 'araya girmeli' if ROUTE else 'doğrudan'); say('SONUÇ:', 'hepsi geçti' if not fails else 'KALANLAR: ' + '; '.join(fails))
shutil.rmtree(base, ignore_errors=True)
