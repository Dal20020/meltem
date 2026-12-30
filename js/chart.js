// Harita ekranı: gerçek kıyı çizgisi, enlem/boylam ağı, yer adları, tekne, iz, hedefe kerteriz ve mesafe.
// Sürükle: kaydır. İki parmak ya da + / −: yakınlaş. Yer adına dokun: hedef seç.
import { DEG, clamp } from './lib.js';
import { fmtLatLon } from './geo.js';

const $ = (id) => document.getElementById(id);
const NM = 1852;
const nm = (m) => (m / NM).toFixed(m < 18520 ? 1 : 0).replace('.', ',');
const deg3 = (rad) => String(Math.round(((rad / DEG) % 360 + 360) % 360) % 360).padStart(3, '0');
function dur(sec) { if (!isFinite(sec)) return '—'; const m = Math.round(sec / 60); return m < 60 ? m + ' dk' : Math.floor(m / 60) + ' sa ' + String(m % 60).padStart(2, '0') + ' dk'; }

export function initChart(G) {
  const geo = G.geo, el = $('chart'), cv = $('chart-cv'), c = cv.getContext('2d');
  const view = { x: 0, z: 0, k: 0.01, follow: true };          // merkez (mutlak m), ölçek (CSS px / m)
  let W = 1, H = 1, dpr = 1, isOpen = false, redrawT = 0, hits = [];
  const X = (x) => (x - view.x) * view.k + W / 2, Y = (z) => (z - view.z) * view.k + H / 2;

  // görünen kutudaki kara halkalarını tek yolda çizer (iç boşluklar çift-tek kuralıyla açılır)
  function landPath(ctx, fx, fy, x0, z0, x1, z1) {
    ctx.beginPath();
    for (const r of geo.rings) {
      if (r.bb[2] < x0 || r.bb[0] > x1 || r.bb[3] < z0 || r.bb[1] > z1) continue;
      const p = r.pts; ctx.moveTo(fx(p[0]), fy(p[1]));
      for (let i = 1; i < r.n; i++) ctx.lineTo(fx(p[i * 2]), fy(p[i * 2 + 1]));
      ctx.closePath();
    }
  }
  function size() {
    dpr = Math.min(window.devicePixelRatio || 1, 3); W = Math.max(1, cv.clientWidth); H = Math.max(1, cv.clientHeight);
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
  }
  function fitAll() { view.follow = false; view.x = geo.x0 + geo.size / 2; view.z = geo.z0 + geo.size / 2; view.k = Math.min(W, H) / geo.size * 1.02; }
  function zoom(f, px, py) {
    const k0 = view.k, k1 = clamp(k0 * f, Math.min(W, H) / geo.size * 0.6, 0.6);
    if (px !== undefined) { const ax = (px - W / 2) / k0 + view.x, az = (py - H / 2) / k0 + view.z; view.x = ax - (px - W / 2) / k1; view.z = az - (py - H / 2) / k1; view.follow = false; }
    view.k = k1;
  }

  function draw() {
    const s = G.s, org = G.org, bx = s.x + org.x, bz = s.z + org.z;
    if (view.follow) { view.x = bx; view.z = bz; }
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.fillStyle = '#0a1c29'; c.fillRect(0, 0, W, H);
    const x0 = view.x - W / 2 / view.k, x1 = view.x + W / 2 / view.k, z0 = view.z - H / 2 / view.k, z1 = view.z + H / 2 / view.k;
    // harita alanının dışı
    c.fillStyle = '#06121c'; c.fillRect(0, 0, W, Math.max(0, Y(geo.z0))); c.fillRect(0, Y(geo.z1), W, Math.max(0, H - Y(geo.z1))); c.fillRect(0, 0, Math.max(0, X(geo.x0)), H); c.fillRect(X(geo.x1), 0, Math.max(0, W - X(geo.x1)), H);
    // kara
    landPath(c, X, Y, x0, z0, x1, z1);
    c.fillStyle = '#4a4633'; c.fill('evenodd'); c.strokeStyle = '#d9c88f'; c.lineWidth = 1; c.lineJoin = 'round'; c.stroke();
    // enlem / boylam ağı
    const span = Math.max(x1 - x0, z1 - z0) / 1852 / 60;          // derece (yaklaşık)
    const step = [1 / 60, 2 / 60, 5 / 60, 10 / 60, 0.5].find((v) => span / v < 7) || 0.5;
    const ll0 = geo.toLatLon(x0, z1), ll1 = geo.toLatLon(x1, z0);
    c.strokeStyle = 'rgba(243,239,229,0.13)'; c.fillStyle = 'rgba(243,239,229,0.55)'; c.lineWidth = 1; c.font = '500 12px "Barlow Condensed", "Arial Narrow", sans-serif'; c.textBaseline = 'top'; c.textAlign = 'left';
    const lab = (v, a, b) => { const d = Math.floor(v + 1e-9), m = Math.round((v - d) * 60); return String(d).padStart(a, '0') + '°' + String(m).padStart(2, '0') + '′' + b; };
    for (let la = Math.ceil(ll0[0] / step) * step; la < ll1[0]; la += step) { const p = geo.toLocal(la, (ll0[1] + ll1[1]) / 2), y = Y(p[1]); c.beginPath(); c.moveTo(0, y); c.lineTo(W, y); c.stroke(); c.fillText(lab(la, 2, 'K'), 6, y + 2); }
    for (let lo = Math.ceil(ll0[1] / step) * step; lo < ll1[1]; lo += step) { const p = geo.toLocal((ll0[0] + ll1[0]) / 2, lo), x = X(p[0]); c.beginPath(); c.moveTo(x, 0); c.lineTo(x, H); c.stroke(); c.fillText(lab(lo, 3, 'D'), x + 3, H - 16); }
    // iz
    if (G.track.length > 1) {
      c.strokeStyle = 'rgba(255,106,42,0.75)'; c.lineWidth = 1.6; c.setLineDash([5, 4]); c.beginPath();
      G.track.forEach((p, i) => { if (i) c.lineTo(X(p[0]), Y(p[1])); else c.moveTo(X(p[0]), Y(p[1])); });
      c.lineTo(X(bx), Y(bz)); c.stroke(); c.setLineDash([]);
    }
    // bağlama şamandırası
    { const mx = G.WORLD.mooring[0] + org.x, mz = G.WORLD.mooring[1] + org.z; c.strokeStyle = '#f3efe5'; c.lineWidth = 1.5; c.beginPath(); c.arc(X(mx), Y(mz), 4, 0, 6.2832); c.stroke(); }
    // hedef çizgisi
    const nav = G.nav();
    if (nav) { const d = G.dest, tx = d.hx !== undefined ? d.hx : d.x, tz = d.hz !== undefined ? d.hz : d.z; c.strokeStyle = '#ff6a2a'; c.lineWidth = 2; c.beginPath(); c.moveTo(X(bx), Y(bz)); c.lineTo(X(tx), Y(tz)); c.stroke(); c.beginPath(); c.arc(X(tx), Y(tz), 6, 0, 6.2832); c.stroke(); }
    // zirveler (ölçülmüş yükseklik), fenerler (ışık karakteri) ve denizden tanınan yapılar
    c.textBaseline = 'middle'; c.textAlign = 'left';
    if (view.k >= 0.0045) for (const p of geo.peaks) {
      const x = X(p.x), y = Y(p.z); if (x < -30 || x > W + 30 || y < -20 || y > H + 20) continue;
      c.strokeStyle = 'rgba(243,239,229,0.55)'; c.lineWidth = 1.2; c.beginPath(); c.moveTo(x, y - 5); c.lineTo(x + 5, y + 4); c.lineTo(x - 5, y + 4); c.closePath(); c.stroke();
      c.font = '500 12px "Barlow Condensed", "Arial Narrow", sans-serif'; c.fillStyle = 'rgba(243,239,229,0.6)'; c.fillText((view.k >= 0.011 ? p.ad + ' ' : '') + p.h, x + 8, y);
    }
    if (view.k >= 0.02) for (const m of geo.marks) {
      const x = X(m.x), y = Y(m.z); if (x < -30 || x > W + 30 || y < -20 || y > H + 20) continue;
      c.strokeStyle = '#9fd4e6'; c.lineWidth = 1.4; c.strokeRect(x - 3.5, y - 3.5, 7, 7);
      if (view.k >= 0.045) { c.font = '500 12px "Barlow Condensed", "Arial Narrow", sans-serif'; c.lineWidth = 3; c.strokeStyle = 'rgba(6,18,28,0.85)'; c.strokeText(m.ad, x + 8, y - 9); c.fillStyle = '#9fd4e6'; c.fillText(m.ad, x + 8, y - 9); }
    }
    for (const l of geo.lights) {
      if (l.sinif === 'liman' && view.k < 0.02) continue;
      const x = X(l.x), y = Y(l.z); if (x < -30 || x > W + 30 || y < -20 || y > H + 20) continue;
      // harita işareti: siyah nokta ve mor ışık damlası
      c.save(); c.translate(x, y); c.rotate(0.6); c.fillStyle = 'rgba(232,92,200,0.9)'; c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(7, -7, 2.5, -17); c.quadraticCurveTo(-2, -8, 0, 0); c.fill(); c.restore();
      c.fillStyle = l.renk === 'G' ? '#4ee08a' : l.renk === 'R' ? '#ff5a4a' : '#ffe9a8'; c.beginPath(); c.arc(x, y, 2.6, 0, 6.2832); c.fill();
      if (view.k >= 0.011) { const t = view.k >= 0.02 ? l.ad + '  ' + l.kar : l.kar; c.font = '500 12px "Barlow Condensed", "Arial Narrow", sans-serif'; c.lineWidth = 3; c.strokeStyle = 'rgba(6,18,28,0.85)'; c.strokeText(t, x + 8, y + 9); c.fillStyle = '#e9b6dc'; c.fillText(t, x + 8, y + 9); }
    }
    // yer adları
    hits = [];
    const rankMax = view.k < 0.0045 ? 2 : view.k < 0.011 ? 3 : view.k < 0.03 ? 4 : 9;
    c.textBaseline = 'middle';
    for (const p of geo.places) {
      if (p.onem > rankMax && !(G.dest && G.dest.ad === p.ad)) continue;
      const x = X(p.x), y = Y(p.z); if (x < -40 || x > W + 40 || y < -20 || y > H + 20) continue;
      const big = p.onem <= 1, isDest = G.dest && G.dest.ad === p.ad, sel = p.hx !== undefined;
      c.font = (big ? '600 17px' : '500 14px') + ' "Barlow Condensed", "Arial Narrow", sans-serif';
      if (p.tur === 'ada' || p.tur === 'adacik' || p.tur === 'sehir') { c.textAlign = 'center'; c.fillStyle = 'rgba(243,239,229,0.62)'; c.fillText(p.ad.toUpperCase(), x, y); }
      else {
        c.fillStyle = isDest ? '#ff6a2a' : '#f3efe5'; c.beginPath(); c.arc(x, y, sel ? 3 : 2, 0, 6.2832); c.fill();
        c.textAlign = 'left'; c.lineWidth = 3; c.strokeStyle = 'rgba(6,18,28,0.85)'; c.strokeText(p.ad, x + 7, y); c.fillText(p.ad, x + 7, y);
      }
      if (sel) hits.push({ ad: p.ad, x, y, w: c.measureText(p.ad).width + 12 });
    }
    // tekne: pruva yönü ve bir saatlik yol çizgisi
    {
      const x = X(bx), y = Y(bz), vx = s.u * Math.sin(s.psi) + s.v * Math.cos(s.psi), vz = -s.u * Math.cos(s.psi) + s.v * Math.sin(s.psi);
      if (Math.hypot(vx, vz) > 0.3) { c.strokeStyle = 'rgba(243,239,229,0.7)'; c.lineWidth = 1.4; c.setLineDash([3, 3]); c.beginPath(); c.moveTo(x, y); c.lineTo(X(bx + vx * 3600), Y(bz + vz * 3600)); c.stroke(); c.setLineDash([]); }
      c.save(); c.translate(x, y); c.rotate(s.psi); c.fillStyle = '#f3efe5'; c.strokeStyle = '#06121c'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(0, -13); c.lineTo(7, 9); c.lineTo(0, 5); c.lineTo(-7, 9); c.closePath(); c.fill(); c.stroke(); c.restore();
    }
    // rüzgâr oku (estiği yöne) ve ölçek
    {
      const wd = G.wind.dir; c.save(); c.translate(W - 34, 86); c.rotate(wd + Math.PI); c.strokeStyle = '#ff6a2a'; c.fillStyle = '#ff6a2a'; c.lineWidth = 3; c.beginPath(); c.moveTo(0, 15); c.lineTo(0, -9); c.stroke(); c.beginPath(); c.moveTo(0, -17); c.lineTo(7, -6); c.lineTo(-7, -6); c.fill(); c.restore();
      c.fillStyle = '#f3efe5'; c.textAlign = 'center'; c.textBaseline = 'top'; c.font = '600 13px "Barlow Condensed", "Arial Narrow", sans-serif'; c.fillText(G.set.windKn + ' kn', W - 34, 108);
      const target = 90 / view.k / NM, bar = [0.1, 0.2, 0.5, 1, 2, 5, 10, 20].reduce((a, b) => (Math.abs(b - target) < Math.abs(a - target) ? b : a)), bw = bar * NM * view.k, by = H - 30;
      c.strokeStyle = '#f3efe5'; c.lineWidth = 2; c.beginPath(); c.moveTo(14, by - 5); c.lineTo(14, by); c.lineTo(14 + bw, by); c.lineTo(14 + bw, by - 5); c.stroke();
      c.textAlign = 'left'; c.textBaseline = 'bottom'; c.fillText(String(bar).replace('.', ',') + ' mil', 18, by - 3);
    }
    // metinler
    const cog = Math.atan2(s.u * Math.sin(s.psi) + s.v * Math.cos(s.psi), s.u * Math.cos(s.psi) - s.v * Math.sin(s.psi));
    $('chart-pos').textContent = G.latlon() + ' · rota ' + deg3(s.sog > 0.2 ? cog : s.psi) + '° · ' + (s.sog / 0.5144).toFixed(1).replace('.', ',') + ' kn';
    $('chart-nav').textContent = nav ? `${nav.ad}: kerteriz ${deg3(nav.brg)}° · ${nm(nav.dist)} mil · yaklaşma ${(Math.max(0, nav.vmg) / 0.5144).toFixed(1).replace('.', ',')} kn · varış ${dur(nav.eta)}` : 'Hedef seçmek için aşağıdan bir liman seç ya da haritada adına dokun.';
  }

  // hedef çipleri
  const box = $('chart-dest');
  const mk = (ad, text) => { const b = document.createElement('button'); b.className = 'chip'; b.textContent = text; b.dataset.v = ad; b.addEventListener('click', () => { G.setDest(ad || null); mark(); draw(); }); box.appendChild(b); };
  mk('', 'Hedef yok');
  for (const p of geo.places) if (p.hx !== undefined) mk(p.ad, p.ad);
  const mark = () => box.querySelectorAll('.chip').forEach((b) => b.classList.toggle('on', (G.dest ? G.dest.ad : '') === b.dataset.v));

  // dokunma: sürükle, iki parmakla yakınlaş, dokun
  const pts = new Map(); let moved = 0, pinch = 0;
  cv.addEventListener('pointerdown', (e) => { cv.setPointerCapture(e.pointerId); pts.set(e.pointerId, [e.offsetX, e.offsetY]); moved = 0; if (pts.size === 2) { const a = [...pts.values()]; pinch = Math.hypot(a[0][0] - a[1][0], a[0][1] - a[1][1]); } });
  cv.addEventListener('pointermove', (e) => {
    const p = pts.get(e.pointerId); if (!p) return;
    const dx = e.offsetX - p[0], dy = e.offsetY - p[1]; p[0] = e.offsetX; p[1] = e.offsetY; moved += Math.abs(dx) + Math.abs(dy);
    if (pts.size === 1) { if (moved > 6) { view.follow = false; view.x -= dx / view.k; view.z -= dy / view.k; } }
    else if (pts.size === 2) { const a = [...pts.values()], d = Math.hypot(a[0][0] - a[1][0], a[0][1] - a[1][1]); if (pinch > 0 && d > 0) zoom(d / pinch, (a[0][0] + a[1][0]) / 2, (a[0][1] + a[1][1]) / 2); pinch = d; }
    draw();
  });
  const up = (e) => {
    const p = pts.get(e.pointerId); pts.delete(e.pointerId); pinch = 0;
    if (p && moved <= 6 && e.type === 'pointerup') {
      let best = null, bd = 1e9;
      for (const h of hits) { const dx = p[0] - h.x, dy = p[1] - h.y, d = (dx > -14 && dx < h.w + 10 && Math.abs(dy) < 16) ? Math.abs(dy) : Math.hypot(dx, dy); if (d < 22 && d < bd) { bd = d; best = h; } }
      if (best) { G.setDest(best.ad); mark(); draw(); }
    }
  };
  cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
  cv.addEventListener('wheel', (e) => { e.preventDefault(); zoom(e.deltaY < 0 ? 1.25 : 0.8, e.offsetX, e.offsetY); draw(); }, { passive: false });
  $('chart-in').addEventListener('click', () => { zoom(1.6); draw(); });
  $('chart-out').addEventListener('click', () => { zoom(1 / 1.6); draw(); });
  $('chart-me').addEventListener('click', () => { view.follow = true; if (view.k < 0.02) view.k = 0.035; draw(); });
  $('chart-all').addEventListener('click', () => { fitAll(); draw(); });
  $('chart-x').addEventListener('click', () => api.close());
  $('chart-src').textContent = geo.kaynak + '. Derinlikler ölçüm değildir (kıyının biçiminden türetilir); gerçek seyirde kullanılmaz.';
  window.addEventListener('resize', () => { if (isOpen) setTimeout(() => { size(); draw(); }, 80); });

  const api = {
    landPath,
    get isOpen() { return isOpen; },
    open() {
      isOpen = true; el.hidden = false; document.body.classList.add('chart-on'); size();
      // ilk açılış: tekne ile hedef (yoksa yakın çevre) birlikte görünsün
      view.follow = true; view.k = 0.03;
      const nav = G.nav(); if (nav && nav.dist > 2000) { const d = G.dest, bx = G.s.x + G.org.x, bz = G.s.z + G.org.z, tx = d.hx !== undefined ? d.hx : d.x, tz = d.hz !== undefined ? d.hz : d.z; view.follow = false; view.x = (bx + tx) / 2; view.z = (bz + tz) / 2; view.k = clamp(Math.min(W / (Math.abs(tx - bx) + 6000), (H - 220) / (Math.abs(tz - bz) + 6000)), Math.min(W, H) / geo.size * 0.9, 0.05); }
      mark(); draw();
    },
    close() { isOpen = false; el.hidden = true; document.body.classList.remove('chart-on'); },
    update(dt) { if (!isOpen) return; redrawT -= dt; if (redrawT <= 0) { redrawT = 0.5; draw(); } },
    // göstergedeki kısa satır
    navLine() { const n = G.nav(); return n ? `${n.ad} ${deg3(n.brg)}° · ${nm(n.dist)} mil` : ''; },
  };
  return api;
}
