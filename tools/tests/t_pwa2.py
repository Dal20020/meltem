# Telefondaki eski sürümden (git kaydı verilir) yenisine geçiş; yarıda kesilen indirmenin kaldığı yerden sürmesi; ilerleme çubuğu.
import functools, http.server, json, os, shutil, socketserver, subprocess, sys, tempfile, threading, time, re
from playwright.sync_api import sync_playwright
SRC = os.environ.get('MELTEM_ROOT', '/home/claude/meltem'); ESKI = sys.argv[1] if len(sys.argv) > 1 else 'f9ef633'
base = tempfile.mkdtemp(prefix='pwa2_'); SITE = os.path.join(base, 'meltem'); os.makedirs(SITE)
subprocess.run(f'git -C /home/claude/meltem archive {ESKI} | tar xf - -C {SITE}', shell=True, check=True)
K = {'kes': 0, 'say': [], 'yavas': 0}
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
    def end_headers(self): self.send_header('Cache-Control', 'max-age=600'); super().end_headers()
    def do_GET(self):
        if 'yeni=1' in self.path:
            K['say'].append(self.path.split('?')[0]); time.sleep(K['yavas'])
            if K['kes'] and len(K['say']) > K['kes']: self.send_error(503); return
        super().do_GET()
socketserver.TCPServer.allow_reuse_address = True
srv = socketserver.ThreadingTCPServer(('127.0.0.1', 0), functools.partial(Q, directory=base)); PORT = srv.server_address[1]; threading.Thread(target=srv.serve_forever, daemon=True).start(); URL = f'http://127.0.0.1:{PORT}/meltem/'; T0 = time.time(); kotu = 0
def ok(ad, d, ek=''):
    global kotu; kotu += 0 if d else 1; print(f'[{time.time() - T0:6.1f}s]', 'tamam ' if d else 'HATA  ', ad, ek, flush=True)
READY = "window.__sim && (window.__sim.ready || window.__simError)"; VER = "(document.querySelector('meta[name=meltem-version]')||{}).content"
def yayin(src):
    for n in os.listdir(SITE): q = os.path.join(SITE, n); shutil.rmtree(q) if os.path.isdir(q) else os.remove(q)
    for n in os.listdir(src):
        if n in ('.git', 'dev'): continue
        q = os.path.join(src, n); shutil.copytree(q, os.path.join(SITE, n)) if os.path.isdir(q) else shutil.copy(q, SITE)
def bekle(pg, ver, sn=200):
    t = time.time()
    while time.time() - t < sn:
        try:
            if pg.evaluate(VER) == ver and pg.evaluate("document.readyState") == 'complete': return True
        except Exception: pass
        time.sleep(0.5)
    return False
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', headless=True, args=['--host-resolver-rules=MAP fonts.googleapis.com 127.0.0.1:9, MAP fonts.gstatic.com 127.0.0.1:9', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox', '--no-proxy-server'])
    ctx = b.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=1, has_touch=True, is_mobile=True, service_workers='allow'); pg = ctx.new_page(); pg.set_default_timeout(240000); log = []; pg.on('pageerror', lambda e: log.append(str(e)[:200]))
    pg.goto(URL); pg.wait_for_function(READY, timeout=240000); pg.wait_for_function("navigator.serviceWorker.controller !== null", timeout=120000); v0 = pg.evaluate(VER); ok('eski sürüm kuruldu', bool(v0), v0)
    yeni = re.search(r"const VERSION = '([^']*)'", open(os.path.join(SRC, 'sw.js'), encoding='utf8').read()).group(1); yayin(SRC)
    # oyuncu uygulamayı kapatıp açar
    pg.close(); pg = ctx.new_page(); pg.on('pageerror', lambda e: log.append(str(e)[:200])); pg.goto(URL); g = bekle(pg, yeni, 240)
    if not g: pg.close(); pg = ctx.new_page(); pg.goto(URL); g = bekle(pg, yeni, 60); print('   ikinci açılışta')
    ok('eski sürümden yenisine geçti', g, f'{v0} -> {pg.evaluate(VER)}, indirilen dosya {len(K["say"])}'); pg.wait_for_function(READY, timeout=240000); time.sleep(3); note = pg.evaluate("(document.getElementById('gunc')||{}).textContent||''"); ok('güncel yazısı', 'güncel' in note, note)
    # yarıda kesilen indirme: bütün js dosyaları değişmiş bir yayın, sunucu 9 dosyadan sonra 503 verir
    for n in os.listdir(os.path.join(SITE, 'js')): open(os.path.join(SITE, 'js', n), 'a', encoding='utf8').write('\n// deneme\n')
    subprocess.run([sys.executable, os.path.join(SITE, 'tools', 'stamp.py'), '--force'], capture_output=True); time.sleep(0.1); y2 = re.search(r"const CONTENT = '([^']*)'", open(os.path.join(SITE, 'sw.js'), encoding='utf8').read()).group(1); K['say'].clear(); K['kes'] = 9; K['yavas'] = 0.25; pg.reload(); pg.wait_for_function(READY, timeout=240000); t = time.time(); notlar = set()
    while time.time() - t < 120 and not (any('yarım kaldı' in q for q in notlar) and any('iniyor' in q for q in notlar)):
        try: notlar.add(pg.evaluate("(document.getElementById('gunc')||{}).textContent||''")); 
        except Exception: pass
        if len(notlar) == 3: pg.screenshot(path='/home/claude/sailtest/pwa_iniyor.png')
        time.sleep(0.12)
    ilk = len(set(K['say'][:9])); ok('ilerleme yazısı', any('iniyor' in q and 'MB' in q for q in notlar), sorted(notlar)[:4]); ok('kesilince yarım kaldı dendi', any('yarım kaldı' in q for q in notlar)); n1 = pg.evaluate("(async () => { let n = 0; for (const k of await caches.keys()) if (k.includes('%s')) n = (await (await caches.open(k)).keys()).length; return n; })()" % y2); ok('inenler duruyor', n1 >= 9, n1)
    K['kes'] = 0; K['say'].clear(); K['yavas'] = 0; pg.evaluate("window.__meltemPwa.check()"); t = time.time(); g = False
    while time.time() - t < 90 and not g:
        try: g = pg.evaluate("document.querySelector('meta[name=meltem-version]').dataset.build || ''").startswith(y2)
        except Exception: pass
        time.sleep(0.5)
    ok('kaldığı yerden sürdü ve kuruldu', g and 0 < len(set(K['say'])) < len(os.listdir(os.path.join(SITE, 'js'))) + 2, f'ikinci denemede inen {len(set(K["say"]))} dosya'); print('sayfa hataları:', log[:3]); b.close(); print('SONUÇ:', 'hepsi geçti' if not kotu else 'HATA'); shutil.rmtree(base, ignore_errors=True)
