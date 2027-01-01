# Eğitimin baştan sona akış sınaması: her adım "Göster" işleviyle (teknenin kendisi) oynatılır, bilgi kartları kendiliğinden geçilir.
# Her adımın kaç saniyede tamamlandığı yazılır; takılan adım "TAKILDI" diye işaretlenir. Görüntü alınmaz.
import sys, json, os
sys.path.insert(0, __import__('os').path.dirname(__import__('os').path.abspath(__file__)))
import shot
from playwright.sync_api import sync_playwright
port=shot.serve()
ONLY = sys.argv[1] if len(sys.argv) > 1 else ''
JS = r"""
(only) => {
  window.__iz = true;
  const G = window.__sim, s = G.s, D = Math.PI / 180, KN = 0.5144, out = [], T = G.tutorial;
  G.setScale(0.25);
  const $ = (id) => document.getElementById(id);
  const st = () => `twa=${Math.round(s.twa / D)} kn=${(s.sog / KN).toFixed(1)} yatma=${Math.round(Math.abs(s.phi) / D)} ana=${s.L.mainSheet.toFixed(2)}/${s.sheetIdeal.toFixed(2)} flok=${s.L.jibP.toFixed(2)},${s.L.jibS.toFixed(2)}/${s.jibIdeal.toFixed(2)} mandar=${s.L.halyard.toFixed(2)} sarma=${s.L.furl.toFixed(2)} cam=${s.L.reef1.toFixed(1)},${s.L.reef2.toFixed(1)} ruz=${G.set.windKn}`;
  document.querySelector('#start [data-start=egitim]').click(); G.ff(0.1);
  T.autoplay = true;
  const list = T.list(); let bad = 0, total = 0;
  const from = only ? list.findIndex((d, i) => String(i + 1) === only) : 0, to = only ? from + 1 : list.length;
  if (only) T.open(from);
  let lastKey = '', t = 0, tStep = 0, guard = 0;
  out.push(`ders sayısı ${list.length}`);
  while (T.active && T.chapter < to && guard++ < 400000) {
    if (window.__iz && guard % 300 === 0) { const q = G.bagla.olc(), d = G.bagla.V.demir; out.push(`     iz ${T.chapter}:${T.step} ${G.bagla.V.asama} ` + (q ? `kic ${q.kic.toFixed(1)} yan ${q.yan.toFixed(1)} aci ${(q.aci / D).toFixed(0)}` : '-') + ` u ${s.u.toFixed(2)} om ${s.om.toFixed(2)} dum ${s.rudderCmd.toFixed(2)} gaz ${s.motor.gaz.toFixed(2)} pilot ${JSON.stringify(G.pilot)} ` + (d ? `L ${d.L.toFixed(0)} H ${d.H.toFixed(0)}` : '')); }
    const key = T.chapter + ':' + T.step;
    if (key !== lastKey) {
      if (lastKey) { out.push(`   ${lastKey.padEnd(6)} ${tStep.toFixed(1).padStart(6)} s  ${prevDo}`); total++; }
      if (T.step === 0) out.push(`${T.chapter + 1}. ${list[T.chapter].ad}  [${st()}]`);
      lastKey = key; tStep = 0;
    }
    var prevDo = $('l-do').textContent + (T.step === 0 ? '' : '') ;
    // bitiş kartındaysa bir sonraki derse geç
    for (let q = 0; q < 3; q++) G.adim(1 / 30); t += 0.1; tStep += 0.1;
    if (tStep > 150) { out.push(`   ${key.padEnd(6)} TAKILDI  ${$('l-do').textContent} {${$('l-task').textContent}} [${st()}]`); bad++; T.next(); lastKey = ''; tStep = 0; }
  }
  out.push(`bitti: ${total} adım, ${bad} takıldı, benzetim süresi ${(t / 60).toFixed(1)} dk, etkin=${T.active} kip=${G.mode} [${st()}]`);
  out.push('ilerleme: ' + JSON.stringify(G.store('ders')));
  return out;
}
"""
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome', headless=True, args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--no-sandbox','--disable-background-networking','--disable-sync','--no-first-run'])
    ctx=b.new_context(viewport={'width':390,'height':844}, device_scale_factor=1, has_touch=True, is_mobile=True)
    pg=ctx.new_page(); logs=[]
    pg.add_init_script("window.__manual = true;")
    pg.on('console', lambda m: logs.append(m.type+': '+m.text) if m.type in ('error',) else None)
    pg.on('pageerror', lambda e: logs.append('PAGEERROR: '+str(e)))
    pg.route('https://cdn.jsdelivr.net/**', lambda r: r.fulfill(path=os.path.join(shot.THREE_DIR, r.request.url.split('/')[-1]), content_type='application/javascript', headers={'Access-Control-Allow-Origin':'*'}))
    pg.route('https://fonts.googleapis.com/**', lambda r: r.fulfill(body='', content_type='text/css'))
    pg.route('https://fonts.gstatic.com/**', lambda r: r.abort())
    pg.goto(f'http://127.0.0.1:{port}/index.html')
    pg.wait_for_function("window.__sim && (window.__sim.ready || window.__simError)", timeout=180000)
    res = pg.evaluate(JS, ONLY)
    for l in res: print(l)
    for l in dict.fromkeys(logs):
        if 'ERR_FAILED' in l or 'ERR_TUNNEL' in l: continue
        print('LOG', l[:1500])
    b.close()
