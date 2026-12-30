# Eğitimin baştan sona akış testi: halat ve dümen girdileri kullanıcı gibi verilir (G.haul / G.setRudder), görüntü alınmaz.
import sys, json, os
sys.path.insert(0,'/home/claude/sailtest')
import shot
from playwright.sync_api import sync_playwright
port=shot.serve()
JS = r"""
() => {
  const G = window.__sim, s = G.s, D = Math.PI / 180, KN = 0.5144, out = [];
  G.setScale(0.25);
  const title = () => document.getElementById('l-title').textContent, task = () => document.getElementById('l-task').textContent;
  const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
  const info = (tag) => { out.push(`${tag} | t=${G.simT.toFixed(0)} [${title()}] {${task()}} twa=${Math.round(s.twa / D)} awa=${Math.round(s.awa / D)} kn=${(s.sog / KN).toFixed(1)} heel=${Math.round(s.phi / D)} lee=${Math.round(s.leeway / D)} main=${s.L.mainSheet.toFixed(2)} jP=${s.L.jibP.toFixed(2)} jS=${s.L.jibS.toFixed(2)} hal=${s.L.halyard.toFixed(2)} tM=${s.trimMain.toFixed(0)} tJ=${s.trimJib.toFixed(0)} lM=${s.luffMain.toFixed(2)} lJ=${s.luffJib.toFixed(2)} rud=${s.rudder.toFixed(2)} tws=${(s.tws / KN).toFixed(0)} moored=${s.moored}`); };
  // işaretler: dümen ve halat yönü
  let t0 = title();
  let ft = performance.now(); const frame = () => { for (let k = 0; k < 4; k++) { ft += 50; G.frame(ft); } };
  const click = (sel) => { frame(); document.querySelector(sel).click(); };
  const waitStep = (name, maxS, fn) => { const n = Math.round(maxS * 10); for (let i = 0; i < n; i++) { if (fn) fn(i); G.ff(0.1); if (title() !== name) return true; } return false; };
  let RS = 1;
  const steerTwa = (T) => { let e = wrap(s.twa - T * D); const omDes = Math.max(-0.4, Math.min(0.4, 1.3 * e)); G.setRudder(Math.max(-1, Math.min(1, RS * 3.5 * (omDes - s.om)))); };
  const steerHdg = (psiT) => { let e = wrap(psiT - s.psi); const omDes = Math.max(-0.4, Math.min(0.4, 1.3 * e)); G.setRudder(Math.max(-1, Math.min(1, RS * 3.5 * (omDes - s.om)))); };
  const trim = () => {
    const d = s.sheetIdeal - s.L.mainSheet; if (Math.abs(d) > 0.02) G.haul('mainSheet', d < 0 ? 0.03 : -0.03);
    const work = s.twa < 0 ? 'jibS' : 'jibP', lazy = s.twa < 0 ? 'jibP' : 'jibS';
    if (s.L[lazy] < 0.98) G.haul(lazy, -0.2);
    if (s.trimJib < -1 || s.luffJib > 0.3) G.haul(work, 0.03); else if (s.trimJib > 5) G.haul(work, -0.02);
  };
  // 0-3 bilgi adımları
  click('#start [data-start=egitim]'); G.ff(0.2); info('start');
  for (let i = 0; i < 4; i++) { click('#l-next'); G.ff(0.1); }
  info('step4');
  // 4 ana yelkeni bas
  let pulls = 0;
  for (let i = 0; i < 6; i++) { G.haul('mainSheet', -0.3); G.haul('vang', -0.3); }
  while (s.L.halyard < 0.99 && pulls < 400) { G.haul('halyard', 0.35); pulls++; G.ff(0.25); }
  info('hoisted pulls=' + pulls);
  if (!waitStep('Ana yelkeni bas', 6)) info('STUCK hoist');
  // 5 floku aç
  pulls = 0; while (s.L.furl > 0.02 && pulls < 200) { G.haul('furl', -0.35); pulls++; G.ff(0.2); }
  info('unfurled pulls=' + pulls);
  if (!waitStep('Floku aç', 6)) info('STUCK furl');
  // 6 şamandıradan ayrıl: iskele flok ıskotasını kas
  pulls = 0; while (s.L.jibP > 0.12 && pulls < 80) { G.haul('jibP', 0.3); pulls++; G.ff(0.2); }
  info('jib backed pulls=' + pulls);
  let maxTwa = 0;
  for (let i = 0; i < 300; i++) { G.ff(0.1); maxTwa = Math.max(maxTwa, Math.abs(s.twa / D)); if (i % 50 === 0) info('  moored swing'); if (s.twa / D < -9 && i > 20) break; }
  info('before cast off, maxTwa=' + maxTwa.toFixed(0));
  click('#action'); G.ff(0.1); info('cast off');
  let k = 0; while (Math.abs(s.twa / D) < 50 && k < 600) { G.ff(0.1); k++; if (k % 30 === 0) info('  falling off'); }
  info('fell off after ' + (k / 10) + ' s');
  let ok = waitStep('Şamandıradan ayrıl', 60, (i) => { trim(); steerTwa(s.twa < 0 ? -62 : 62); if (i % 30 === 0) info('  leaving'); });
  info(ok ? 'left ok' : 'STUCK leaving');
  // 7 yelken trimi (apaz)
  ok = waitStep('Yelken trimi', 90, (i) => { trim(); steerTwa(s.twa < 0 ? -92 : 92); if (i % 100 === 0) info('  reach'); });
  info(ok ? 'reach ok' : 'STUCK reach');
  // 8 orsa
  ok = waitStep('Orsa seyri', 90, (i) => { trim(); steerTwa(s.twa < 0 ? -45 : 45); if (i % 100 === 0) info('  beat'); });
  info(ok ? 'beat ok' : 'STUCK beat');
  // 8b torba: önce düzle, hız otursun, sonra laşka et
  ok = waitStep('Torba: yelkenin gücü', 150, (i) => {
    trim(); steerTwa(s.twa < 0 ? -45 : 45);
    const flatPhase = !task().includes('laşka et');
    if (flatPhase) { if (s.L.outhaul < 0.98) G.haul('outhaul', 0.06); if (s.L.backstay < 0.98) G.haul('backstay', 0.06); }
    else { if (s.L.outhaul > 0.2) G.haul('outhaul', -0.06); if (s.L.backstay > 0.1) G.haul('backstay', -0.06); }
    if (i % 40 === 0) info('  depth ' + (s.depthMain * 100).toFixed(1));
  });
  info(ok ? 'depth ok' : 'STUCK depth');
  // 9 tramola
  const side = s.twa < 0 ? 1 : -1; let tMin = 99;
  ok = waitStep('Tramola', 60, (i) => { steerTwa(side * 46); if (Math.sign(s.twa) === side) trim(); tMin = Math.min(tMin, s.sog / KN); if (i % 20 === 0) info('  tack'); });
  info((ok ? 'tack ok' : 'STUCK tack') + ' minKn=' + tMin.toFixed(1));
  // 10 boca ve geniş apaz
  ok = waitStep('Boca ve geniş apaz', 90, (i) => { trim(); steerTwa(s.twa < 0 ? -145 : 145); const dTw = s.twist - s.twistOpt; if (dTw > 3) G.haul('vang', 0.04); else if (dTw < -2) G.haul('vang', -0.04); if (i % 100 === 0) info('  broad twist=' + s.twist.toFixed(0) + ' opt=' + s.twistOpt.toFixed(0) + ' lift=' + (s.boomLift * 57.3).toFixed(1)); });
  info(ok ? 'broad ok' : 'STUCK broad');
  // 11 kavança: önce ıskotayı al
  pulls = 0; while (s.L.mainSheet > 0.38 && pulls < 200) { G.haul('mainSheet', 0.06); pulls++; steerTwa(s.twa < 0 ? -165 : 165); G.ff(0.1); }
  info('main in for gybe pulls=' + pulls);
  const gs = s.twa < 0 ? 1 : -1; let gy = [];
  const evHook = G.say; 
  ok = waitStep('Kavança', 60, (i) => { steerTwa(gs * 150); if (Math.sign(s.twa) === gs) trim(); if (i % 20 === 0) info('  gybe'); });
  info(ok ? 'gybe ok' : 'STUCK gybe');
  // 12 güç boşaltmak ve camadan
  let maxHeel = 0, reefed = false, tt = 0;
  ok = waitStep('Sert hava ve camadan', 240, (i) => {
    steerTwa(s.twa < 0 ? -47 : 47); tt += 0.1; maxHeel = Math.max(maxHeel, Math.abs(s.phi / D));
    if (!reefed) trim();
    if (tt > 20 && tt < 40) { if (s.L.backstay < 0.9) G.haul('backstay', 0.05); if (s.L.outhaul < 0.9) G.haul('outhaul', 0.05); if (i % 50 === 0) info('  depower flat'); }
    if (tt > 40 && tt < 60) { G.haul('traveler', -0.05); if (i % 50 === 0) info('  depower traveler'); }
    if (tt >= 60 && !reefed) {
      for (let k = 0; k < 12; k++) { G.haul('mainSheet', -0.2); G.haul('vang', -0.2); } G.ff(1);
      let p = 0; while (s.L.halyard > 0.855 && p < 100) { G.haul('halyard', -0.05); p++; G.ff(0.1); }
      info('  halyard eased p=' + p);
      p = 0; while (s.L.reef1 < 0.97 && p < 300) { G.haul('reef1', 0.2); p++; G.ff(0.15); }
      info('  reef line in p=' + p + ' lvl=' + s.reefLevel + ' area=' + s.areaMain.toFixed(1));
      reefed = true;
    }
    if (reefed) trim();
    if (i % 100 === 0) info('  heavy');
  });
  info((ok ? 'heavy ok' : 'STUCK heavy') + ' maxHeel=' + maxHeel.toFixed(0) + ' reefed=' + reefed);
  // 13 şamandıraya dönüş: rüzgâraltından, pruva rüzgârda süzülerek. Önce uzaktan (kısa kalması beklenir), sonra yakından.
  const wd = G.wind.dir, mx = G.WORLD.mooring[0], mz = G.WORLD.mooring[1];
  if (s.moored) out.push('!! still moored before coast test');
  const approach = (dist, spd) => {
    s.x = mx - Math.sin(wd) * dist; s.z = mz + Math.cos(wd) * dist; s.psi = wd; s.u = spd * KN; s.v = 0; s.om = 0; s.phi = 0;
    for (let k = 0; k < 12; k++) { G.haul('mainSheet', -0.3); G.haul('jibP', -0.3); G.haul('jibS', -0.3); }
    let minD = 99, x0 = s.x, z0 = s.z, travelled = 0;
    for (let i = 0; i < 160; i++) {
      steerHdg(Math.atan2(mx - s.x, -(mz - s.z))); G.ff(0.1);
      const bx = s.x + Math.sin(s.psi) * 3.7, bz = s.z - Math.cos(s.psi) * 3.7, d = Math.hypot(bx - mx, bz - mz); minD = Math.min(minD, d);
      if (s.sog / KN > 0.5) travelled = Math.hypot(s.x - x0, s.z - z0);
      if (G.nearMooring) { frame(); document.querySelector('#action').click(); G.ff(0.2); return { picked: s.moored, at: +(i / 10).toFixed(1), minD: +minD.toFixed(1), kn: +(s.sog / KN).toFixed(1), btn: document.querySelector('#action').textContent }; }
    }
    return { picked: false, minD: +minD.toFixed(1), coast: +travelled.toFixed(1) };
  };
  out.push('approach 34 m @3 kn: ' + JSON.stringify(approach(34, 3)));
  if (!s.moored) out.push('approach 16 m @2.6 kn: ' + JSON.stringify(approach(16, 2.6)));
  if (!s.moored) out.push('approach 11 m @2 kn: ' + JSON.stringify(approach(11, 2)));
  G.ff(3); info('after pickup');
  waitStep('Şamandıraya dönüş', 6); info('end');
  click('#l-next'); G.ff(0.5); out.push('lesson shown after finish: ' + document.getElementById('lesson').classList.contains('show') + ' mode=' + G.mode + ' best=' + G.course.best);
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
    res = pg.evaluate(JS)
    for l in res: print(l)
    for l in dict.fromkeys(logs): print('LOG', l[:1500])
    b.close()
