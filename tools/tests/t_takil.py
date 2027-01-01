# Yanlış yapan öğrenci: her adımda önce açık olan halatlar sonuna kadar kasılır ya da salınır, dümen kırılır; sonra adım "Göster" ile tamamlanabiliyor mu.
# Hiçbir ders kilitlenmemeli. t_takil.py [ders numarası] [tohum]
import sys, os, json
sys.path.insert(0, __import__('os').path.dirname(__import__('os').path.abspath(__file__)))
import shot
from playwright.sync_api import sync_playwright
port=shot.serve(); ONLY=int(sys.argv[1]) if len(sys.argv)>1 else 0; TOH=int(sys.argv[2]) if len(sys.argv)>2 else 7
JS=r"""
([only, toh]) => {
  const G = __sim, s = G.s, T = G.tutorial, $ = (i) => document.getElementById(i), out = []; let r = toh * 7919 + 13; const rnd = () => ((r = (r * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff); G.setScale(0.25);
  const st = () => `rüz ${Math.round(s.twa * 57.3)} hız ${(s.sog / 0.5144).toFixed(1)} P ${s.L.mainP.toFixed(2)} S ${s.L.mainS.toFixed(2)} ideal ${s.sheetIdeal.toFixed(2)} flok ${s.L.jibP.toFixed(2)},${s.L.jibS.toFixed(2)}`;
  document.querySelector('#start [data-start=egitim]').click(); G.ff(0.1); const L = T.list(), A = only ? only - 1 : 0, B = only ? only : L.length; let adim = 0, tak = 0, kurt = 0; const s0 = G.say; G.say = (m, ...q) => { if (/Rüzgârda kaldık. Ekip/.test(m)) kurt++; s0(m, ...q); };
  for (let c = A; c < B; c++) { T.open(c); G.ff(0.2); let guard = 0;
    while (T.active && T.chapter === c && guard++ < 60) { const k = T.step; adim++; T.autoplay = false; const acik = G.lock ? G.lock.keys.slice() : [], dumen = G.lock && !G.lock.tiller;
      if (acik.length || dumen) for (let tur = 0; tur < 3 && T.step === k && T.chapter === c; tur++) { const q = acik.length ? acik[(rnd() * acik.length) | 0] : null, yon = rnd() < 0.5 ? 1 : -1, d = rnd() < 0.5 ? 1 : -1; for (let i = 0; i < 40 && T.step === k && T.chapter === c; i++) { if (q) G.haul(q, yon * 0.06); if (dumen) { G.tillerHeld = true; G.setRudder(d); } G.ff(0.1); } if (dumen) { G.setRudder(0); G.tillerHeld = false; } G.ff(2); }
      T.autoplay = true; let t = 0; while (T.active && T.chapter === c && T.step === k && t < 150) { G.ff(0.25); t += 0.25; }
      if (T.chapter === c && T.step === k) { tak++; out.push(`TAKILDI ${c + 1}:${k + 1} ${L[c].ad} «${$('l-do').textContent}» {${$('l-task').textContent}} [${st()}]`); T.next(); G.ff(0.2); } } T.autoplay = false; }
  out.push(`${adim} adım, ${tak} takıldı, ${kurt} kez ekip kurtardı`); return out; }
"""
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome', headless=True, args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--no-sandbox','--disable-background-networking'])
    pg=b.new_context(viewport={'width':390,'height':844}, device_scale_factor=1, has_touch=True, is_mobile=True).new_page(); logs=[]; pg.set_default_timeout(2400000); pg.add_init_script("window.__manual = true;"); pg.on('pageerror', lambda e: logs.append(str(e)[:300]))
    pg.route('https://cdn.jsdelivr.net/**', lambda r: r.fulfill(path=os.path.join(shot.THREE_DIR, r.request.url.split('/')[-1]), content_type='application/javascript', headers={'Access-Control-Allow-Origin':'*'})); pg.route('https://fonts.*/**', lambda r: r.abort())
    pg.goto(f'http://127.0.0.1:{port}/index.html'); pg.wait_for_function("window.__sim && (window.__sim.ready || window.__simError)")
    R=pg.evaluate(JS,[ONLY,TOH]); print('\n'.join(R[-40:])); print('sayfa hataları',logs[:3]); print('SONUÇ:', 'hepsi geçti' if not any('TAKILDI' in q for q in R) and not logs else 'HATA'); b.close()
