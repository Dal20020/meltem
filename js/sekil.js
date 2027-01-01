// Eğitim şekilleri: kartın içinde duran sade çizimler (SVG). Renkler: rüzgâr mavi, o an anlatılan şey turuncu, iskele kırmızı, sancak yeşil.
const K = { kagit: '#f3efe5', sol: 'rgba(243,239,229,0.42)', cok: 'rgba(243,239,229,0.20)', tur: '#ff8a4c', ruz: '#8cc4f2', isk: '#ff6b6b', san: '#4fd694', su: 'rgba(90,150,190,0.22)' };
const D = Math.PI / 180, f = (x) => x.toFixed(1);
const svg = (w, h, ic) => `<svg viewBox="0 0 ${w} ${h}" role="img" aria-hidden="true">${ic}</svg>`;
const yaz = (x, y, t, o = {}) => `<text x="${f(x)}" y="${f(y)}" fill="${o.r || K.kagit}" font-size="${o.b || 12.5}" text-anchor="${o.a || 'middle'}" font-weight="${o.k || 600}">${t}</text>`;
const ciz = (d, r, k = 2, o = '') => `<path d="${d}" fill="none" stroke="${r}" stroke-width="${k}" stroke-linecap="round" stroke-linejoin="round" ${o}/>`;
// ok: (x0,y0)'dan (x1,y1)'e
function ok(x0, y0, x1, y1, r, k = 3, u = 8) {
  const a = Math.atan2(y1 - y0, x1 - x0), bx = x1 - Math.cos(a) * u * 0.9, by = y1 - Math.sin(a) * u * 0.9;
  return ciz(`M${f(x0)} ${f(y0)}L${f(bx)} ${f(by)}`, r, k) + `<path d="M${f(x1)} ${f(y1)}L${f(x1 - Math.cos(a - 0.5) * u * 1.35)} ${f(y1 - Math.sin(a - 0.5) * u * 1.35)}L${f(x1 - Math.cos(a + 0.5) * u * 1.35)} ${f(y1 - Math.sin(a + 0.5) * u * 1.35)}Z" fill="${r}"/>`;
}
const dalga = (x0, x1, y, n, g, r, k = 2) => { let d = `M${f(x0)} ${f(y)}`; const s = (x1 - x0) / n; for (let i = 0; i < n; i++) d += `q${f(s / 2)} ${f((i % 2 ? -1 : 1) * g * 2)} ${f(s)} 0`; return ciz(d, r, k); };
// üstten görünen tekne. yon: pruvanın yönü (derece, yukarı 0, saat yönünde), sac: bumbanın açısı (+ sancağa), hal: 'dolu' | 'cirp' | 'yok'
function tekne(x, y, yon, sac, o = {}) {
  const b = o.boy || 1, r = o.r || K.kagit, h = o.hal || 'dolu', s = Math.sin(sac * D), c = Math.cos(sac * D), L = 15, g = (sac >= 0 ? 1 : -1) * 4.2; let y1 = '', y2 = '';
  if (h !== 'yok') {
    const uc = [s * L, -2 + c * L], or = [s * L * 0.45 + c * g, -2 + c * L * 0.45 - s * g];
    y1 = h === 'cirp' ? ciz(`M0 -2q${f(3.2)} ${f(L * 0.25)} 0 ${f(L * 0.5)}t0 ${f(L * 0.5)}`, K.kagit, 2.1, `transform="rotate(${f(-sac)} 0 -2)"`) : ciz(`M0 -2Q${f(or[0])} ${f(or[1])} ${f(uc[0])} ${f(uc[1])}`, o.yr || K.kagit, 2.3);
    const l2 = 11, uc2 = [s * l2 * 0.95, -15 + c * l2], or2 = [s * l2 * 0.45 + c * g * 0.7, -15 + c * l2 * 0.45 - s * g * 0.7];
    y2 = h === 'cirp' ? ciz(`M0 -15q2.4 2.6 0 5.2t0 5.2`, K.kagit, 1.7, `transform="rotate(${f(-sac)} 0 -15)"`) : ciz(`M0 -15Q${f(or2[0])} ${f(or2[1])} ${f(uc2[0])} ${f(uc2[1])}`, o.yr || K.kagit, 1.9);
  }
  return `<g transform="translate(${f(x)} ${f(y)}) rotate(${f(yon)}) scale(${b})" opacity="${o.op || 1}"><path d="M0 -17C6 -8 7 3 4.600 14L-4.600 14C-7 3 -6 -8 0 -17Z" fill="${o.dol || 'rgba(243,239,229,0.13)'}" stroke="${r}" stroke-width="1.6"/>${y1}${y2}</g>`;
}
const ruzgar = (x, y, n = 3, ar = 16, boy = 17, t = 'rüzgâr') => { let o = ''; for (let i = 0; i < n; i++) o += ok(x + (i - (n - 1) / 2) * ar, y, x + (i - (n - 1) / 2) * ar, y + boy, K.ruz, 2.4, 6); return o + (t ? yaz(x + ((n - 1) / 2) * ar + 9, y + 11, t, { r: K.ruz, a: 'start', b: 12 }) : ''); };
// rüzgâra göre bumba açısı
const bumba = (a) => Math.min(80, Math.max(7, (Math.abs(a) - 36) * 0.62));

export const SEKIL = {
  // ön, arka, sol, sağ
  taraf() {
    return svg(330, 122, `<g transform="translate(165 60) rotate(90)"><path d="M0 -92C24 -52 30 6 20 66L-20 66C-30 6 -24 -52 0 -92Z" fill="rgba(243,239,229,0.10)" stroke="${K.kagit}" stroke-width="2"/><path d="M0 -92C-24 -52 -30 6 -20 66" fill="none" stroke="${K.isk}" stroke-width="5"/><path d="M0 -92C24 -52 30 6 20 66" fill="none" stroke="${K.san}" stroke-width="5"/><circle cx="0" cy="-18" r="4" fill="${K.kagit}"/></g>`
      + yaz(290, 64, 'PRUVA', { b: 13 }) + yaz(290, 78, 'ön', { b: 11.5, r: K.sol }) + yaz(62, 64, 'KIÇ', { b: 13 }) + yaz(62, 78, 'arka', { b: 11.5, r: K.sol })
      + yaz(165, 18, 'İSKELE · sol', { r: K.isk, b: 13.5 }) + yaz(165, 114, 'SANCAK · sağ', { r: K.san, b: 13.5 }) + `<circle cx="122" cy="60" r="5" fill="${K.tur}"/>` + ok(131, 60, 156, 60, K.tur, 2.4, 6) + yaz(140, 51, 'sen', { b: 11, r: K.tur }));
  },
  // rüzgâra göre yönler. a: vurgulanan açı
  yonler(a = 0) {
    const cx = 112, cy = 92, R = 50; let o = ruzgar(cx, 2, 3, 15, 16);
    o += `<path d="M${cx} ${cy}L${f(cx - Math.sin(40 * D) * 66)} ${f(cy - Math.cos(40 * D) * 66)}A66 66 0 0 1 ${f(cx + Math.sin(40 * D) * 66)} ${f(cy - Math.cos(40 * D) * 66)}Z" fill="${a === 1 ? 'rgba(255,107,107,0.5)' : 'rgba(255,107,107,0.24)'}"/>` + yaz(cx, cy - 42, 'gidilmez', { b: 10.5, r: '#ffc2c2' });
    const ad = [[45, 'Orsa', '45°'], [90, 'Apaz', '90°'], [135, 'Geniş apaz', '135°'], [178, 'Pupa', '180°']];
    ad.forEach(([q, t, d], i) => {
      const on = !a || Math.abs(a - q) < 12, sec = a && Math.abs(a - q) < 12;
      for (const y of [1, -1]) if (q < 170 || y > 0) o += tekne(cx + Math.sin(q * D) * R * y * 1.18, cy - Math.cos(q * D) * R * 1.06, q * y, bumba(q) * y, { boy: 0.86, op: y > 0 ? (on ? 1 : 0.38) : 0.28, r: sec && y > 0 ? K.tur : K.kagit });
      o += yaz(206, 40 + i * 28, t, { a: 'start', b: 14, r: sec ? K.tur : on ? K.kagit : K.sol }) + yaz(324, 40 + i * 28, d, { a: 'end', b: 13, r: sec ? K.tur : K.sol });
    });
    return svg(330, 160, o);
  },
  // yelkenin çekişi, salma ve sonuç
  itme() {
    let o = ruzgar(60, 6, 3, 18, 24);
    o += `<g><path d="M262 84C222 60 150 56 92 66L92 102C150 112 222 108 262 84Z" fill="rgba(243,239,229,0.10)" stroke="${K.kagit}" stroke-width="2"/><circle cx="184" cy="84" r="4" fill="${K.kagit}"/>` + ciz('M184 84Q158 116 124 122', K.kagit, 4) + '</g>';
    o += ok(154, 108, 184, 148, K.tur, 4, 10) + yaz(192, 148, 'yelkenin çekişi', { a: 'start', r: K.tur }) + ok(176, 84, 176, 46, K.ruz, 4, 10) + yaz(184, 46, 'salma yana kaydırmaz', { a: 'start', r: K.ruz }) + ok(268, 84, 316, 84, K.san, 5, 12) + yaz(292, 74, 'ileri', { r: K.san, b: 14 });
    return svg(330, 158, o);
  },
  // aynı rüzgârda üç ayar
  uc(v = '') {
    const p = (x, ad, alt, s, hal, ileri, yan, on) => {
      const r = on ? K.tur : K.kagit; let o = `<g opacity="${v && !on ? 0.42 : 1}">` + ok(x - 24, 4, x - 24, 20, K.ruz, 2.4, 6) + ok(x - 8, 4, x - 8, 20, K.ruz, 2.4, 6);
      o += tekne(x, 58, 90, s, { boy: 1.55, hal, r });
      if (ileri) o += ok(x + 30, 58, x + 30 + ileri, 58, K.san, 4, 9); if (yan) o += ok(x - 6, 78, x - 6, 78 + yan, K.isk, 3, 7);
      return o + yaz(x, 118, ad, { b: 13.5, r }) + yaz(x, 133, alt, { b: 11.5, r: K.sol }) + '</g>';
    };
    return svg(330, 140, p(55, 'BOŞ', 'çırpar, çekmez', 88, 'cirp', 0, 0, v === 'bos') + p(163, 'DOĞRU', 'ileri çeker', 38, 'dolu', 24, 8, v === 'dogru') + p(271, 'FAZLA KASILI', 'yana iter, yatırır', 6, 'dolu', 9, 22, v === 'fazla'));
  },
  // salma tekneyi doğrultur (arkadan bakış)
  yatma() {
    let o = `<rect x="0" y="92" width="330" height="60" fill="${K.su}"/>` + ciz('M0 92H330', K.ruz, 1.4, 'opacity="0.6"'); for (let i = 0; i < 3; i++) o += ok(18, 22 + i * 18, 66, 22 + i * 18, K.ruz, 2.6, 7);
    o += yaz(42, 84, 'rüzgâr yatırır', { r: K.ruz, b: 12 }) + `<g transform="translate(160 92) rotate(20)"><path d="M-30 -12C-26 6 -12 13 0 14C12 13 26 6 30 -12Z" fill="rgba(243,239,229,0.16)" stroke="${K.kagit}" stroke-width="2"/>` + ciz('M0 -12V-86', K.kagit, 3) + `<path d="M0 -84Q14 -44 6 -16L0 -16Z" fill="rgba(243,239,229,0.30)" stroke="${K.kagit}" stroke-width="1.4"/><path d="M-3 14L-4 42L4 42L3 14Z" fill="${K.sol}"/><ellipse cx="0" cy="46" rx="11" ry="6" fill="${K.tur}"/></g>`;
    o += ok(143, 136, 143, 150, K.tur, 3.4, 8) + yaz(196, 132, 'salmanın ağırlığı', { a: 'start', r: K.tur }) + yaz(196, 146, 'tekneyi geri doğrultur', { a: 'start', r: K.tur });
    return svg(330, 152, o);
  },
  // karşı halat
  karsi() {
    return svg(330, 118, ciz('M26 84L128 40', K.tur, 5) + `<path d="M144 42C172 90 196 30 224 74S280 92 304 84" fill="none" stroke="${K.sol}" stroke-width="4" stroke-linecap="round"/>` + `<circle cx="136" cy="38" r="10" fill="none" stroke="${K.kagit}" stroke-width="4"/><circle cx="24" cy="85" r="5.500" fill="${K.kagit}"/><circle cx="306" cy="85" r="5.500" fill="${K.kagit}"/>`
      + ok(118, 18, 82, 32, K.kagit, 2.6, 7) + yaz(134, 16, 'köşe bu yana gelir', { a: 'start', b: 12 }) + yaz(16, 112, 'çekilen halat: gergin', { a: 'start', r: K.tur, b: 13 }) + yaz(316, 112, 'karşı halat: laçka', { a: 'end', r: K.sol, b: 13 }));
  },
  // teknenin yandan görünüşü: hangi halat nereyi çeker. k: vurgulanan halat
  donanim(k = '') {
    const T = [150, 12], B = [60, 122], on = (n) => k === n || (Array.isArray(k) && k.includes(n)), h = (n, d, ek = '') => ciz(d, on(n) ? K.tur : K.cok, on(n) ? 3.6 : 1.5) + (on(n) ? ek : ''), bal = ['balMandar', 'balIs', 'gonUst', 'gonAlt', 'tack', 'balon'].some(on), kc = on('reef1') || on('reef2');
    let o = `<rect x="0" y="152" width="330" height="26" fill="${K.su}"/><path d="M34 138C90 143 210 143 286 134C276 150 250 158 214 160L74 160C52 158 38 150 34 138Z" fill="rgba(243,239,229,0.16)" stroke="${K.kagit}" stroke-width="1.8"/><path d="M96 139L104 131H188L204 139Z" fill="rgba(243,239,229,0.12)" stroke="${K.sol}" stroke-width="1.2"/>`;
    o += ciz(`M${T}V138`, K.kagit, 3.4) + ciz(`M150 120L${B}`, K.kagit, 3.2) + ciz('M150 14L280 135', K.sol, 1.4);
    const bas = kc ? (on('reef2') ? 62 : 38) : 18, bx = 146 - (118 - bas) * 0.72;
    o += `<path d="M147 ${bas}L147 117L${f(Math.max(64, bx))} 119Q${f(Math.max(78, bx + 14))} ${f(bas + 48)} 147 ${bas}Z" fill="rgba(243,239,229,${on('main') ? 0.42 : 0.24})" stroke="${on('main') ? K.tur : K.sol}" stroke-width="1.4"/>`;
    if (kc) o += `<path d="M148 116Q120 128 66 118" fill="none" stroke="${K.kagit}" stroke-width="4" stroke-dasharray="7 4" opacity="0.8"/>`;
    if (!bal) o += `<path d="M156 24L270 128L172 122Q178 74 156 24Z" fill="rgba(243,239,229,${on('flok') ? 0.40 : 0.20})" stroke="${on('flok') ? K.tur : K.sol}" stroke-width="1.4"/>`;
    else o += `<path d="M152 18C212 10 292 54 296 112C262 128 214 126 186 118C190 84 176 48 152 18Z" fill="rgba(255,138,76,${on('balon') ? 0.45 : 0.24})" stroke="${on('balon') ? K.tur : K.sol}" stroke-width="1.4"/>`;
    o += h('halyard', 'M154 14V137', ok(136, 52, 136, 24, K.kagit, 2.6, 8)) + h('balanc', `M${T}L${B}`, ok(44, 116, 44, 92, K.kagit, 2.6, 8)) + h('backstay', `M${T}L36 137`, ok(134, 10, 112, 12, K.kagit, 2.6, 8));
    o += h('vang', 'M148 137L122 120', ok(110, 104, 110, 116, K.kagit, 2.6, 8)) + h('mainSheet', 'M76 121L80 138', ok(92, 128, 92, 140, K.kagit, 2.6, 8)) + h('outhaul', 'M84 120L60 122', ok(72, 110, 52, 112, K.kagit, 2.6, 8)) + h('cunningham', 'M146 108V130', ok(160, 104, 160, 122, K.kagit, 2.6, 8));
    o += h('reef1', `M${f(Math.max(64, bx))} 119L66 121L144 124`, ok(54, 92, 54, 112, K.kagit, 2.6, 8)) + h('reef2', `M${f(Math.max(64, bx))} 119L66 121L144 124`, ok(54, 92, 54, 112, K.kagit, 2.6, 8));
    o += h('furl', 'M278 132C230 140 150 142 92 139', ok(290, 116, 276, 124, K.kagit, 2.6, 8)) + h('jib', 'M172 122L168 137L104 139', ok(182, 128, 166, 131, K.kagit, 2.6, 8)) + h('preventer', `M${B}L70 134L268 135`, ok(66, 108, 92, 110, K.kagit, 2.6, 8));
    if (bal) o += ciz('M150 96L296 112', on('gonUst') || on('gonAlt') ? K.kagit : K.sol, 3) + h('balMandar', 'M154 14L157 137', ok(170, 44, 160, 22, K.kagit, 2.6, 8)) + h('gonUst', 'M150 48L232 105', ok(244, 92, 244, 74, K.kagit, 2.6, 8)) + h('gonAlt', 'M232 105L240 137', ok(254, 112, 254, 128, K.kagit, 2.6, 8)) + h('balIs', 'M188 118L60 134', ok(196, 128, 172, 130, K.kagit, 2.6, 8)) + h('tack', 'M296 112L286 134', ok(306, 112, 306, 130, K.kagit, 2.6, 8));
    return svg(330, 178, o);
  },
  // ray ve araba, üstten: araba rüzgâraltına inince bumba dışarı açılır
  araba() {
    let o = ruzgar(40, 4, 3, 15, 20) + `<path d="M300 76C250 40 150 32 50 44L50 110C150 122 250 112 300 76Z" fill="rgba(243,239,229,0.10)" stroke="${K.kagit}" stroke-width="1.8"/><circle cx="214" cy="76" r="4.500" fill="${K.kagit}"/>` + ciz('M214 76L104 78', K.sol, 3, 'stroke-dasharray="6 5"') + ciz('M214 76L108 100', K.kagit, 4) + ciz('M104 48V108', K.kagit, 3) + `<rect x="98" y="92" width="12" height="15" rx="3" fill="${K.tur}"/>` + ok(90, 66, 90, 92, K.tur, 3, 8);
    return svg(330, 132, o + yaz(118, 60, 'ray', { a: 'start', b: 12 }) + yaz(120, 128, 'araba rüzgâraltında: bumba açılır', { a: 'start', r: K.tur, b: 12 }));
  },
  // flok arabası: önde, doğru yerde, arkada. Iskotanın çizgisi uzatılınca ön kenarın neresine baktığı anlatılır
  flokaraba() {
    const p = (x, ad, k, alt, r) => { const b = [x - 34, 104], t = [x + 8, 12], y = [x + 26, 88], ar = x + 30 + k * 13, uz = k < 0 ? 0.74 : k > 0 ? 0.24 : 0.5, h = [b[0] + (t[0] - b[0]) * uz, b[1] + (t[1] - b[1]) * uz];
      return ciz(`M${b[0]} ${b[1]}L${t[0]} ${t[1]}Q${f(t[0] + 14 + k * 5)} ${f(50 + k * 4)} ${y[0]} ${y[1]}Q${f(x - 4)} ${f(k < 0 ? 104 : k > 0 ? 94 : 99)} ${b[0]} ${b[1]}Z`, K.kagit, 2.2) + ciz(`M${b[0] - 6} 116H${x + 52}`, K.sol, 2) + ciz(`M${x + 12} 113H${x + 50}`, K.kagit, 3) + ciz(`M${f(ar)} 110L${y[0]} ${y[1]}`, r, 2.8) + ciz(`M${y[0]} ${y[1]}L${f(h[0])} ${f(h[1])}`, r, 1.6, 'stroke-dasharray="4 4"') + `<rect x="${f(ar - 6)}" y="107" width="12" height="9" rx="2.5" fill="${r}"/>` + yaz(x + 4, 132, ad, { b: 12.5, r }) + alt.split('|').map((t, i) => yaz(x + 4, 146 + i * 13, t, { b: 11, r: K.sol })).join(''); };
    return svg(330, 164, p(54, 'önde', -1, 'alt torbalı|tepe kapalı', K.ruz) + p(162, 'doğru', 0, 'kurdeleler|birlikte kalkar', K.tur) + p(270, 'arkada', 1, 'alt düz|tepe açık', K.ruz));
  },
  // tramola ya da kavança: üç an
  donus(t = 'tramola') {
    const tr = t === 'tramola', p = (x, n, yon, sac, hal, ad) => tekne(x, 74, yon, sac, { boy: 1.35, hal }) + `<circle cx="${x - 36}" cy="44" r="9" fill="${K.tur}"/>` + yaz(x - 36, 48.5, n, { b: 12.5, r: '#1b0d05', k: 700 }) + yaz(x, 128, ad, { b: 12, r: K.kagit });
    return svg(330, 134, ruzgar(165, 4, 5, 26, 16, '') + (tr ? p(58, 1, 45, 9, 'dolu', 'orsada hızlı') + p(165, 2, 0, 0, 'cirp', 'pruva rüzgârda') + p(272, 3, -45, -9, 'dolu', 'öbür yanda dolu') : p(58, 1, 150, 66, 'dolu', 'ıskotayı ortala') + p(165, 2, 180, 4, 'dolu', 'kıç rüzgârda') + p(272, 3, -150, -66, 'dolu', 'hemen boşla')) + ok(96, 74, 122, 74, K.sol, 2.4, 7) + ok(203, 74, 229, 74, K.sol, 2.4, 7));
  },
  // rüzgâra karşı bir yere zikzakla gidilir
  zikzak() {
    const w = ruzgar(48, 4, 3, 15, 18); return svg(330, 150, w + `<circle cx="165" cy="16" r="7" fill="none" stroke="${K.tur}" stroke-width="3"/>` + yaz(178, 20, 'hedef', { a: 'start', r: K.tur }) + ciz('M165 142V32', K.isk, 2, 'stroke-dasharray="3 6"') + yaz(156, 122, 'dümdüz gidilmez', { a: 'end', r: K.isk, b: 11.5 }) + ciz('M165 142L228 84L132 44L160 22', K.kagit, 2.4, 'stroke-dasharray="6 5"') + tekne(202, 108, 47, 9, { boy: 1.1 }) + tekne(178, 63, -62, -10, { boy: 1.1 }) + yaz(246, 88, 'tramola', { a: 'start', b: 12 }) + yaz(122, 48, 'tramola', { a: 'end', b: 12 }));
  },
  // camadan: önce, sonra
  camadan() {
    const p = (x, tam) => { const y = tam ? 14 : 46, bx = tam ? 58 : 45; return ciz(`M${x} 8V118`, K.kagit, 3.2) + ciz(`M${x} 100L${x - 66} 102`, K.kagit, 3) + `<path d="M${x - 2} ${y}L${x - 2} 98L${x - bx} 100Q${x - bx + 14} ${y + 44} ${x - 2} ${y}Z" fill="rgba(243,239,229,0.30)" stroke="${K.sol}" stroke-width="1.4"/>` + (tam ? ciz(`M${x - 2} 72L${x - 45} 72`, K.tur, 1.6, 'stroke-dasharray="4 4"') : `<path d="M${x - 2} 97Q${x - 30} 108 ${x - 58} 100" fill="none" stroke="${K.kagit}" stroke-width="5" stroke-dasharray="7 4"/>` + ok(x - 58, 78, x - 48, 96, K.tur, 3, 8)); };
    return svg(330, 142, p(110, true) + p(280, false) + ok(144, 60, 184, 60, K.sol, 3, 9) + yaz(80, 136, 'tam yelken', { b: 13 }) + yaz(250, 136, 'camadanlı', { b: 13, r: K.tur }) + yaz(56, 70, 'yeni alt', { a: 'end', b: 11, r: K.tur }) + yaz(56, 82, 'kenar', { a: 'end', b: 11, r: K.tur }));
  },
  // yol verme. t: 'kontra' | 'ust' | 'yetisen'
  yol(t = 'kontra') {
    const w = ruzgar(165, 2, 5, 26, 14, '');
    if (t === 'kontra') return svg(330, 146, w + tekne(84, 100, 48, 9, { boy: 1.25, r: K.isk }) + tekne(246, 100, -48, -9, { boy: 1.25, r: K.san }) + ciz('M100 86L150 42', K.isk, 2, 'stroke-dasharray="4 5"') + ciz('M230 86L170 34', K.san, 2, 'stroke-dasharray="4 5"') + ok(102, 104, 150, 118, K.tur, 3, 8) + yaz(66, 138, 'iskele kontra: yol verir', { b: 12, r: K.isk, a: 'start' }).replace('x="66.0"', 'x="6.0"') + yaz(324, 138, 'sancak kontra: düz gider', { b: 12, r: K.san, a: 'end' }));
    if (t === 'ust') return svg(330, 146, w + tekne(120, 62, 62, 14, { boy: 1.2, r: K.isk }) + tekne(150, 112, 50, 9, { boy: 1.2, r: K.san }) + ok(136, 46, 168, 34, K.tur, 3, 8) + yaz(182, 58, 'rüzgârüstündeki: yol verir', { a: 'start', b: 12, r: K.isk }) + yaz(182, 116, 'rüzgâraltındaki: düz gider', { a: 'start', b: 12, r: K.san }));
    return svg(330, 146, w + tekne(86, 104, 70, 26, { boy: 1.2, r: K.isk }) + tekne(200, 74, 70, 26, { boy: 1.2, r: K.san }) + ciz('M108 98C150 78 170 116 250 104', K.isk, 2.2, 'stroke-dasharray="5 5"') + yaz(8, 138, 'arkadan yetişen: açığından geçer', { a: 'start', b: 12, r: K.isk }) + yaz(324, 50, 'öndeki: düz gider', { a: 'end', b: 12, r: K.san }));
  },
  // dümen suyu saptırır
  // gaz kolu ve pervane
  motor() {
    const kol = (x, y, t, a, r, v) => `<rect x="${x - 13}" y="22" width="26" height="84" rx="13" fill="rgba(243,239,229,0.08)" stroke="${K.cok}" stroke-width="1.5"/><line x1="${x - 7}" y1="64" x2="${x + 7}" y2="64" stroke="${K.sol}" stroke-width="1.5"/><rect x="${x - 17}" y="${y - 8}" width="34" height="16" rx="6" fill="${r}"/>` + yaz(x, 16, t, { b: 12.5, r }) + (v ? ok(x + 30, v > 0 ? 82 : 46, x + 30, v > 0 ? 46 : 82, r, 3, 7) : ciz(`M${x + 24} 64h12`, K.sol, 3)) + yaz(x + 7, 121, a, { b: 11.5, r: K.sol });
    return svg(330, 126, kol(52, 42, 'İLERİ', 'tekne ileri', K.san, 1) + kol(160, 64, 'BOŞ', 'pervane durur', K.kagit, 0) + kol(268, 86, 'TORNİSTAN', 'geri, fren', K.tur, -1));
  },
  // demir: yandan görünüş. Zincir dipte yatar, derinliğin beş katı
  demir() {
    const y = 34, dip = 104; let o = `<rect x="0" y="${y}" width="330" height="${dip - y}" fill="${K.su}"/>` + dalga(0, 330, y, 22, 1.2, K.ruz, 1.6) + `<path d="M0 ${dip}L330 ${dip}L330 126L0 126Z" fill="rgba(214,186,130,0.30)"/>`;
    o += `<g transform="translate(262 ${y - 2})"><path d="M-34 -7L30 -9L26 5L-28 6Z" fill="rgba(243,239,229,0.16)" stroke="${K.kagit}" stroke-width="1.8"/><line x1="-6" y1="-8" x2="-4" y2="-30" stroke="${K.kagit}" stroke-width="2"/></g>`;
    o += ciz(`M228 ${y - 7}C212 70 190 ${dip - 4} 150 ${dip - 1}L62 ${dip}`, K.tur, 3) + `<g transform="translate(56 ${dip + 2})"><path d="M8 -2L-10 2M-10 2L-16 -7M-10 2L-14 10L-2 6" fill="none" stroke="${K.kagit}" stroke-width="3" stroke-linecap="round"/></g>`;
    o += ok(300, 66, 300, y + 3, K.sol, 1.8, 5) + ok(300, 74, 300, dip - 2, K.sol, 1.8, 5) + yaz(313, 73, '6 m', { b: 11.5 }) + yaz(92, 90, 'kaloma: 30 metre zincir', { r: K.tur, b: 12.5 }) + yaz(92, 121, 'demir dipte yatar, zincir yatay çeker', { b: 11.5, a: 'start' }) + ok(20, 16, 48, 16, K.ruz, 2.4, 6) + yaz(74, 20, 'rüzgâr', { r: K.ruz, b: 11.5 });
    return svg(330, 128, o);
  },
  // kıçtan kara: üstten görünüş
  kictan() {
    let o = `<rect x="0" y="0" width="330" height="126" fill="${K.su}"/><rect x="0" y="0" width="34" height="126" fill="rgba(214,200,170,0.34)" stroke="${K.sol}" stroke-width="1.5"/>` + `<text transform="translate(21 63) rotate(-90)" fill="${K.kagit}" font-size="12" text-anchor="middle" font-weight="600">rıhtım</text>`;
    for (const q of [22, 104]) o += `<g transform="translate(78 ${q}) rotate(90)" opacity="0.45"><path d="M0 -34C12 -16 13 6 9 27L-9 27C-13 6 -12 -16 0 -34Z" fill="rgba(243,239,229,0.12)" stroke="${K.kagit}" stroke-width="1.4"/></g>`;
    o += `<g transform="translate(80 63) rotate(90)"><path d="M0 -34C12 -16 13 6 9 27L-9 27C-13 6 -12 -16 0 -34Z" fill="rgba(243,239,229,0.22)" stroke="${K.kagit}" stroke-width="2"/></g>`;
    o += ciz('M53 55L36 46', K.san, 3) + ciz('M53 71L36 80', K.isk, 3) + `<circle cx="35" cy="45" r="3.5" fill="${K.kagit}"/><circle cx="35" cy="81" r="3.5" fill="${K.kagit}"/>` + ciz('M114 63L262 63', K.tur, 2.6, 'stroke-dasharray="6 5"') + `<g transform="translate(270 63)"><path d="M-6 0L8 0M8 0L13 -8M8 0L13 8" fill="none" stroke="${K.kagit}" stroke-width="3" stroke-linecap="round"/></g>`;
    return svg(330, 128, o + yaz(190, 55, 'zincir: dört beş tekne boyu', { r: K.tur, b: 12 }) + yaz(276, 87, 'demir', { b: 12 }) + yaz(166, 40, 'iki kıç halatı', { b: 12 }) + ciz('M122 38L50 50', K.sol, 1.4));
  },
  dumen() {
    const p = (x, r, ad) => `<g transform="translate(${x} 62)"><path d="M0 -44C17 -20 18 10 12 36L-12 36C-18 10 -17 -20 0 -44Z" fill="rgba(243,239,229,0.13)" stroke="${K.kagit}" stroke-width="1.8"/>` + ciz('M0 36V54', K.tur, 5, `transform="rotate(${r} 0 36)"`) + '</g>' + yaz(x, 134, ad, { b: 12 }) + (r ? ok(x + (r > 0 ? -8 : 8), 14, x + (r > 0 ? -40 : 40), 30, K.san, 3, 8) : '');
    return svg(330, 140, p(56, 28, 'sola döner') + p(165, 0, 'düz gider') + p(274, -28, 'sağa döner'));
  },
  // flokun iki ıskotası, üstten
  flok2() {
    let o = ruzgar(40, 4, 3, 15, 20) + `<path d="M290 74C240 40 150 36 60 46L60 102C150 112 240 108 290 74Z" fill="rgba(243,239,229,0.10)" stroke="${K.kagit}" stroke-width="1.8"/>` + ciz('M286 74Q252 112 214 106', K.kagit, 4) + `<circle cx="214" cy="106" r="4.500" fill="${K.tur}"/>` + ciz('M214 106L104 98', K.tur, 3.6) + `<path d="M214 104C206 70 176 88 160 62S126 60 104 50" fill="none" stroke="${K.sol}" stroke-width="3" stroke-linecap="round"/>`;
    return svg(330, 134, o + yaz(98, 122, 'yelken bu yanda: çalışan ıskota', { a: 'start', r: K.tur, b: 12 }) + yaz(104, 36, 'öbür ıskota laçka', { a: 'start', r: K.sol, b: 12 }));
  },
};
export const sekil = (o) => { if (!o) return ''; const a = Array.isArray(o) ? o : [o], g = SEKIL[a[0]]; return g ? g(...a.slice(1)) : ''; };
