// Balon (spinnaker): kuvvet, donanım ve ekip. Çizimden bağımsızdır; kumaşın kendisi balonbez.js'te çözülür.
//
// Donanım gerçek teknedeki gibidir.
//   Simetrik balon (direkte gönderi olan tekneler): iki köşesinde birer ıskota. Rüzgârüstündeki gönderin ucundan geçer: kasılınca gönder kıça
//   gelir ("gönder göstermek"), boşlanınca başa gider ("gönder koyvermek"). Rüzgâraltındaki asıl trim ıskotasıdır. Gönderin yüksekliğini
//   üst baskı ile alt baskı tutar.
//   Asimetrik balon (baş bastonu olan tekneler ve KIBLE): tack köşesi baş bastonuna tack halatıyla bağlıdır, tek ıskota çalışır, gönder yoktur.
// Trim kuralı: ıskota, rüzgârüstü yaka hafifçe içe kıvrılana ("öpücük") kadar boşlanır, sonra bir tutam alınır. Fazla boşlanırsa ya da tekne
// fazla orsalarsa balon söner; fazla kasılırsa hava arkasından kopar, tekne yatar ve yavaşlar. Gönder zahiri rüzgâra dik durur.
// Kuvvet katsayıları ORC hız tahmin yönteminin simetrik / asimetrik balon eğrileri düzeyindedir (tam trimde); trim hataları onları düşürür.
const DEG = Math.PI / 180, KN = 0.514444, c01 = (x) => Math.min(Math.max(x, 0), 1), sm = (a, b, x) => { const t = c01((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const BALON_LINES = {
  balMandar: { pull: +1, init: 0 },      // balon mandarı: 0 = torbada, 1 = tepede (toka)
  balP: { pull: -1, init: 1 },           // iskele balon ıskotası: 0 = tam kasılı, 1 = boş
  balS: { pull: -1, init: 1 },           // sancak balon ıskotası
  gonUst: { pull: +1, init: 0.5 },       // gönder üst baskı: çekince gönderin ucu yükselir
  gonAlt: { pull: +1, init: 0.6 },       // gönder alt baskı: gönderi aşağıda tutar; boşsa rüzgârda gönder havaya kalkar
  tack: { pull: +1, init: 1 },           // tack halatı (asimetrik): 1 = tack köşesi bastonun ucunda; boşlanınca yükselir
};
const AW = [28, 41, 50, 60, 67, 75, 100, 115, 130, 150, 170, 180];
const T = { sD: [.213, .321, .425, .587, .598, .619, .850, .911, .935, .935, .935, .935], sL: [0, .978, 1.241, 1.454, 1.456, 1.437, 1.190, .951, .706, .425, .12, 0],
  aD: [.191, .280, .366, .523, .448, .556, .757, .790, .776, .620, .430, .400], aL: [.026, 1.018, 1.277, 1.471, 1.513, 1.444, 1.137, .829, .560, .250, .05, 0] };
const oku = (A, x) => { if (x <= AW[0]) return A[0]; for (let i = 1; i < AW.length; i++) if (x <= AW[i]) return A[i - 1] + (A[i] - A[i - 1]) * (x - AW[i - 1]) / (AW[i] - AW[i - 1]); return A[A.length - 1]; };
// ıskotanın en iyi çalıştığı zahiri rüzgâr açısı ve tersi; rüzgârüstü ıskotanın gönderi tuttuğu açı (baş yönünden, derece) ve tersi
export const iskotaAwa = (v) => 58 + 155 * v, awaIskota = (a) => c01((a - 58) / 155);
export const gonderAci = (v) => 4 + 86 * (1 - v), aciGonder = (a) => c01(1 - (a - 4) / 86);
export const gonderIdeal = (awa) => Math.min(82, Math.max(5, awa - 90));

export function balonState() {
  return { sim: true, hazir: false, yan: 0, gon: 0, gec: 0, dolu: 0, kivrim: 0, disari: 0, suda: 0, topla: true, gonY: 0.4, gonA: 5, fazla: 0, c: 0, verim: 1, idS: 0.5, idG: 1, yuk: 0, sondu: 0, nefes: 0, patla: 0, uctu: false };
}
// halat boylarının anahtarı: çalışan ıskota ve (simetrikte) gönderi tutan rüzgârüstü ıskota
export const calisan = (b) => (b.yan > 0 ? 'balS' : 'balP'), karsi = (b) => (b.yan > 0 ? 'balP' : 'balS');

// Bir adım. Model ölçeğinde (7,6 m tekne). af, ar: zahiri rüzgâr (ileri, sancak); awa: derece (mutlak); lee: rüzgâraltı (+1 sancak)
// bum: bumbanın yanı; sonuç o: f, r (kuvvet), mag, ce (yükseklik), x (boyuna yer), lat (yanal kol), yal (pupa yalpası)
export function balonStep(s, B, af, ar, aws, awa, lee, bum, dt, o) {
  const b = s.bal, L = s.L, h = L.balMandar; o.f = o.r = o.mag = 0; o.ce = B.balCe || 5.4; o.x = 1.7; o.lat = 0; o.yal = 0; b.patla = Math.max(0, b.patla - dt);
  b.sim = !B.balAsim; if (h > b.disari) b.disari = h; b.idG = aciGonder(gonderIdeal(awa)); b.idS = awaIskota(Math.min(178, awa) - 1.5);
  if (b.disari < 0.02) { b.dolu = b.kivrim = 0; b.yuk = 0; b.suda = 0; if (!b.gon && b.sim && b.hazir) b.gon = -bum; b.yan = b.sim && b.gon ? -b.gon : bum; b.gonA += ((b.gon ? gonderAci(L[karsi(b)]) : 5) - b.gonA) * Math.min(1, dt * 2); return o; }
  if (h > 0.5) b.uctu = true;
  // --- yan değiştirme ---
  if (b.sim) {
    if (b.gon) b.yan = -b.gon;
    if (b.gec > 0) { b.gec -= dt; if (b.gec <= 0) { b.gec = 0; b.gon = -bum; b.yan = bum; s.events.push({ type: 'gondertakildi' }); } }      // başüstü gönderi öbür yana alıyor: bu sürede balon iki ıskotayla uçar
    else if (!b.gon && !b.elde) b.yan = bum;
  } else if (b.gec > 0) { b.gec -= dt; if (b.gec <= 0) { b.gec = 0; b.yan = -b.yan; } }
  else { const y = calisan(b), k = karsi(b); if (lee !== b.yan && awa > 120 && L[y] > 0.72 && L[k] < 0.80) b.gec = 2.2; }      // eski ıskota boş, yenisi alınıyor: yelken baş ıstralyanın önünden geçer
  const v = L[calisan(b)], g = L[karsi(b)], as = iskotaAwa(v);
  b.gonA += ((b.gon ? gonderAci(g) : 5) - b.gonA) * Math.min(1, dt * 5);
  const kalk = b.gon ? (1 - c01(L.gonAlt * 1.6)) * b.yuk * 0.6 : 0; b.gonY += (c01(L.gonUst * 0.8 + kalk) - b.gonY) * Math.min(1, dt * 3);
  // --- trim: yelken hangi rüzgâra göre duruyor ---
  const ters = lee !== b.yan && awa < 172;                                                   // rüzgâr yelkenin arkasından geliyor
  let c = (as - awa) / 9; if (b.sim && b.gon) c = Math.max(c, (b.gonA + 90 - awa - 12) / 12);      // ıskota fazla boş; gönder fazla kıçta
  if (b.sim && !b.gon) c = Math.max(c, (150 - awa) / 10);                                     // göndersiz balon yalnız pupada durur
  c = Math.max(c, ((b.sim ? 68 : 54) - awa) / 7); if (ters) c = Math.max(c, (180 - awa) / 9);
  if (!b.sim) c = Math.max(c, bum === b.yan && s.areaMain > 4 ? (awa - 164) / 9 : 0);         // asimetrik balon tam pupada ana yelkenin arkasında söner
  c = Math.max(c, L.furl < 0.5 && s.jib * b.yan > 0 ? 0.35 : 0);                              // flok açıkken balonun önünü keser
  b.c = c; b.kivrim += (c01(c + 0.15) * (b.dolu > 0.3 ? 1 : 0) - b.kivrim) * Math.min(1, dt * 4);
  const fz = awa - as, gz = b.sim && b.gon ? awa - 90 - b.gonA : 0; b.fazla = fz;
  const pyI = 0.36 + 0.24 * sm(6, 17, aws / KN), pyE = b.sim ? Math.abs(b.gonY - pyI) : 0, tkE = b.sim ? 0 : Math.abs((1 - L.tack) - 0.7 * sm(115, 150, awa));
  b.verim = (1 - 0.50 * sm(4, 48, fz)) * (1 - 0.35 * sm(10, 62, gz)) * (1 - 0.30 * c01(pyE * 1.6)) * (1 - 0.14 * c01(tkE)) * (1 - 0.35 * b.kivrim);
  // --- dolma ve sönme ---
  const basili = sm(0.62, 0.92, h), dolar = c < (b.dolu > 0.5 ? 1.35 : 0.55) && aws > 0.9 && b.gec <= 0 && !b.suda, hedef = dolar ? basili : b.gec > 0 ? (b.sim ? 0.55 * basili : 0.12) : 0.05;
  const once = b.dolu; b.dolu += (hedef - b.dolu) * Math.min(1, dt * (hedef > b.dolu ? Math.min(2.2, 0.5 + aws * 0.22) : 1.9));
  if (once < 0.62 && b.dolu >= 0.62) { b.patla = 0.5; s.events.push({ type: 'balondoldu', aws }); }
  if (once > 0.45 && b.dolu <= 0.45 && h > 0.8) s.events.push({ type: 'balonsondu', neden: ters ? 'ters' : (b.sim ? 68 : 54) > awa ? 'orsa' : b.sim && b.gon && b.gonA + 90 - awa > 14 ? 'gonder' : 'iskota' });
  b.sondu = b.dolu < 0.4 && h > 0.8 ? b.sondu + dt : 0;
  // --- indirme: mandardan boşlanan kumaşı başüstü güverteye toplar; yetişemezse balon suya düşer ---
  if (h < b.disari) {
    const bol = b.disari - h; if (b.topla && !b.suda) b.disari = Math.max(h, b.disari - dt * (b.dolu > 0.5 ? 0.03 : 0.34));
    if (bol > 0.42 && !b.suda) { b.suda = 1; s.events.push({ type: 'balonsuda' }); }
    if (b.suda) { b.disari = Math.max(h, b.disari - dt * 0.07); if (b.disari - h < 0.05) b.suda = 0; o.f -= 260 * (b.disari - h) * s.u * Math.abs(s.u); o.r += 0; }
    if (b.disari < 0.03) { b.disari = 0; if (b.uctu) s.events.push({ type: 'balonindi' }); b.uctu = false; }
  }
  // --- kuvvet ---
  const A = (B.balAlan || 38) * h * h, q = 0.5 * 1.225 * aws * aws * A, sp = Math.max(0.05, Math.hypot(af, ar)), nf = af / sp, nr = ar / sp; let lf = -nr, lr = nf; if (lf < 0) { lf = -lf; lr = -lr; }
  const D = b.sim ? T.sD : T.aD, Lt = b.sim ? T.sL : T.aL, CD = oku(D, awa) * (1 + 0.18 * sm(0, 40, fz)), CL = oku(Lt, awa) * b.verim, k = b.dolu * b.dolu;
  const cd = CD * k * (0.55 + 0.45 * b.verim) + 0.10 * (1 - b.dolu), cl = CL * k; o.f += q * (cd * nf + cl * lf); o.r += q * (cd * nr + cl * lr); o.mag = Math.hypot(o.f, o.r);
  o.ce *= 0.55 + 0.45 * h; o.lat = b.yan * (b.sim ? 1.9 - 2.1 * c01(b.gonA / 85) : 1.3) * b.dolu;
  // tam pupada, ıskotası fazla boş ve gönderi fazla kıçta balon bir yandan öbür yana savrulur: tekne yalpaya girer
  o.yal = b.dolu * sm(158, 178, awa) * sm(5, 9, aws) * (0.35 + 0.9 * b.kivrim + (b.sim ? 0.4 * sm(0.5, 0.9, b.gonY) : 0));
  b.yuk = c01(o.mag / 1500); const ld = s.load; ld.balMandar = c01(0.10 + b.yuk * 0.9); ld[calisan(b)] = b.yuk * 0.9; ld[karsi(b)] = b.sim && b.gon ? b.yuk * 0.75 : 0; ld.gonUst = 0.1 + 0.2 * b.yuk; ld.gonAlt = 0.1 + 0.4 * b.yuk; ld.tack = b.yuk * 0.6;
  return o;
}

const yak = (x, t, r, dt) => x + Math.sign(t - x) * Math.min(Math.abs(t - x), r * dt);
// Ekip balonu kullanır: gönderi rüzgâra dik tutar, ıskotayı öpücüğe kadar boşlayıp geri alır, kavançada gönderi öbür yana takar.
export function balonEkip(s, B, awa, lee, bum, dt) {
  const b = s.bal, L = s.L; if (L.balMandar < 0.05 || b.suda) return; const y = calisan(b), k = karsi(b);
  if (b.sim) {
    if (b.gon && b.gon === bum && awa > 140 && b.gec <= 0) { b.gon = 0; b.gec = 3.2; s.events.push({ type: 'gondergec' }); }      // bumba geçti: gönder rüzgâraltında kaldı
    if (b.gec > 0) { L.balP = yak(L.balP, 0.45, 0.5, dt); L.balS = yak(L.balS, 0.45, 0.5, dt); return; }
    if (b.gon) L[k] = yak(L[k], b.idG, 0.35, dt);
    L.gonUst = yak(L.gonUst, (0.36 + 0.24 * sm(6, 17, s.aws / KN)) / 0.8, 0.2, dt); L.gonAlt = yak(L.gonAlt, 0.8, 0.3, dt);
  } else {
    if (b.gec > 0) { L[y] = yak(L[y], 1, 1.6, dt); L[k] = yak(L[k], 0.35, 1.0, dt); return; }
    if (lee !== b.yan && awa > 125) { L[y] = yak(L[y], 1, 1.4, dt); L[k] = yak(L[k], 0.5, 1.1, dt); return; }
    L[k] = yak(L[k], 1, 1.2, dt); L.tack = yak(L.tack, 1 - 0.7 * sm(115, 150, awa), 0.2, dt);
  }
  if (L.balMandar < 0.95) { L[y] = yak(L[y], 1, 0.9, dt); return; }      // baş tepeye varmadan ıskota kasılmaz: balon yarı yolda dolarsa mandar gelmez
  // öpücük: yaka kıvrılana dek ağır ağır boşla, kıvrılınca bir tutam al
  if (b.dolu < 0.4) { L[y] = yak(L[y], Math.max(0.02, b.idS - 0.10), 0.5, dt); return; }
  const e = b.idS + 0.055 - L[y]; if (b.nefes > 0) { b.nefes -= dt; L[y] = yak(L[y], b.idS - 0.02, 0.10, dt); } else if (b.kivrim > 0.42) b.nefes = 1.4; else L[y] = yak(L[y], b.idS + 0.055, Math.abs(e) > 0.09 ? 0.3 : 0.022, dt);
}
