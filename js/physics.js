// Yelken fiziği. Her halat ayrı bir durumdur ve yelkenin şeklini gerçek teknedeki gibi değiştirir:
// ıskotalar hücum açısını, bumba baskısı ve ıskota arabası burkulmayı (twist), altabaşo alt torbayı,
// kıç ıstralya direk eğimiyle üst torbayı ve baş ıstralya sarkmasını (flok torbasını), kaningam torbanın
// yerini, mandar ve camadan halatları yelken alanını belirler. Biçim de kuvveti belirler:
// torbalı yelken güçlü ama sürtünmeli ve erken yapraklar; düz yelken az yatırır ve rüzgâra daha yakın gider;
// kapalı güngörmez hafif havada tepeyi stol eder, açık güngörmez gücü ve yatırma kolunu düşürür;
// geriye kaymış torba sürtünmeyi ve orsa kaçmayı artırır.
// Kuvvetler: yelken kaldırma + sürükleme, omurga ve dümen hidrodinamiği, gövde direnci,
// yatma dengesi, düşme (leeway), orsa kaçma eğilimi, dalga tepkisi, şamandıra halatı.
// Tekne ~7,6 m sabit salmalı sloop. Birimler SI.
// Başka boylar (5,5 / 10,4 / 13,7 m) aynı tasarımın büyütülmüş ya da küçültülmüş hâlidir ve Froude benzerliğiyle çözülür:
// bu dosyadaki model hep 7,6 m'lik tekneyi hesaplar; stepBoat çevreyi ve durumu ölçekleyip geri çevirir (aşağıda).

import { BALON_LINES, balonState, balonStep, balonEkip } from './balon.js';
import { cek, halatAdim, halatSifir, iste, isteniyor, koyver, elHizi } from './halat.js';
import { HULL, setHullForm, keelY, sheerY, halfBeam, hullHalfWidth, zOfS } from './hull.js';
export const KN = 0.514444;
export const DEG = Math.PI / 180;

export const BOAT = {
  mass: 1500, crewMass: 240,
  Izz: 11000, Ixx: 4200,
  sailAreaMain: 18.5, sailAreaJib: 12.5,
  clrDepth: 0.65,
  xMain: -0.80, xJib: 1.85, xKeel: 0.18, xRudder: -3.25, xBow: 3.7,
  keelArea: 1.5, rudderArea: 0.30, lateralArea: 5.0,
  rightingK: 19600, crewMomentMax: 3500,
  hullSpeed: 3.3, rudderMax: 34 * DEG,
  mooringLine: 4.0,
  // tekneye göre değişen katsayılar (taban teknede 1 ya da buradaki değer; boats.js derive doldurur)
  resF: 1, resW: 1,                     // sürtünme ve dalga direnci çarpanı (ıslak alan, deplasman)
  keelCLa: 3.6, keelE: 6.9,             // salmanın kaldırma eğimi ve indüklenmiş direnç paydası (açıklık oranı)
  ceM0: 2.0, ceMk: 0.37 * 8.2, ceJ0: 1.2, ceJk: 0.36 * 7.4,      // yelken kuvvet merkezlerinin yüksekliği
  halfBeam: 1.1, dampR: 1, dampY: 1,    // yalpa örnekleme yarı genişliği, yalpa ve savrulma sönümü çarpanı
  rudHeel: 0.6,                         // çok yatınca dümen palasının sudan çıkmasıyla tutuş kaybı (çift dümende az)
  balanc: 1,                            // 1: bumbayı balançina taşır; 0: sert (dirsekli) palanga taşır, balançina yoktur
  flokRay: 1,                           // 1: flok ıskotasının arabası yan güvertedeki rayda öne arkaya kayar; 0: sabit halka ya da kendinden tramola atan kavisli ray
  araba: 0,                             // 1: ana ıskota tek halattır (iki ucu iki yana iner), ray üstünde arabası vardır; 0: iki yanda iki ayrı ana ıskota
  yanKol: 1,                            // açılmış yelkenin tekneyi yandan itmesi (geniş ve hafif gövdede dümen daha rahat karşılar)
  balAlan: 39, balAsim: 0, balCe: 5.5,  // balon: alanı (model ölçüsünde), 1: asimetrik (bastonlu, gönderi yok), kuvvet merkezinin yüksekliği
  gzA: 0.25, phiDeck: 1.5,              // doğrultma kolu eğrisi: yatınca artan biçim dengesi; küpeştenin suya girdiği açıdan sonra artmaz
};
const BOAT0 = { ...BOAT };

// Halatlar. pull: +1 ise çekmek değeri artırır, -1 ise azaltır.
export const LINE_DEF = {
  mainP:      { pull: -1, init: 1.0 },   // iskele ana ıskota: 0 = tam kasılı, 1 = tam laşka
  mainS:      { pull: -1, init: 1.0 },   // sancak ana ıskota
  jibP:       { pull: -1, init: 1.0 },   // iskele flok ıskotası
  jibS:       { pull: -1, init: 1.0 },   // sancak flok ıskotası
  halyard:    { pull: +1, init: 0.0 },   // ana yelken mandarı: 0 = inik, 1 = tam basılı
  furl:       { pull: +1, init: 1.0 },   // flok sarma halatı: 1 = tam sarılı
  reef1:      { pull: +1, init: 0.0 },
  reef2:      { pull: +1, init: 0.0 },
  vang:       { pull: +1, init: 0.1 },   // pupa palangası (bumbayı aşağı çeker)
  balanc:     { pull: +1, init: 1.0 },   // balançina: direk tepesinden bumba cundasına; yelken inikken bumbayı taşır, yelken basılınca laçka edilir
  backstay:   { pull: +1, init: 0.1 },   // kıç ıstralya gergisi
  outhaul:    { pull: +1, init: 0.4 },   // alt yaka gergisi
  cunningham: { pull: +1, init: 0.0 },   // kaningam
  traveler:   { pull: -1, init: 0.0 },   // ana yelken arabası: 0 = ortada, 1 = rüzgâraltında (yalnız raylı teknelerde)
  flokAraba:  { pull: +1, init: 0.5 },   // flok ıskotasının yan raydaki arabası: 0 = arkada, 1 = önde (kas: öne gelir; yalnız boyuna raylı teknelerde)
  preventer:  { pull: +1, init: 0.0 },   // bumba önleyicisi: bumba cundasından başa gider, kasılınca bumba karşıya geçemez
  ...BALON_LINES,
};
export const LINE_KEYS = Object.keys(LINE_DEF);

// ---- tekne seçimi ----
// K = boy / 7,6. Geometrik benzer teknede uzunluklar K, hızlar ve süreler √K, kütle ve kuvvetler K³ ile ölçeklenir.
// Tekneler birbirinin büyütülmüşü değildir: her birinin ağırlığı, yelken alanı, dengesi ve salması farklıdır.
// boats.js bu gerçek değerleri model ölçüsüne indirger (kütle / K³, alan / K², moment / K⁴) ve buraya verir.
// Sonuç gerçektekiyle aynı yöndedir: küçük tekne aynı dalgada daha çok savrulur ve erken camadan ister,
// büyük tekne daha hızlıdır (gövde hızı su hattı boyunun kareköküyle artar), aynı rüzgârda daha az yatar,
// dümene ve halata daha ağır yanıt verir.
let K = 1, RK = 1;
export function setBoat(d) {
  K = d && d.K > 0 ? d.K : 1; RK = Math.sqrt(K);
  Object.assign(BOAT, BOAT0, d ? d.phys : null);
  dilimKur(d);
}

// ---- Dalgadaki hareket: dilim yöntemi ----
// Gövde boyuna DN dilime bölünür. Her dilimde, iskele ve sancakta ayrı ayrı, o andaki su yüksekliğine kadar batan kesit alanı bulunur;
// kaldırma kuvveti batan hacimden çıkar (yay sabiti değil, gövdenin gerçek biçimi). Dilimlerin toplamı dalıp çıkmayı, momentleri
// baş-kıç vurmayı, su yüzünün boyuna eğimi dalganın itip çekmesini, enine eğimi yalpayı ve savrulmayı verir. Kısa dalgalar tekne boyunca
// kendiliğinden birbirini götürür: büyük tekne çırpıntıda kıpırdamaz, küçük tekne her dalgayla oynar. Baş suya hızla inerse vurma kuvveti
// (sürat karesiyle) başı fırlatır; küpeşte suya girerse su güverteye çıkar.
const DN = 12, DM = 18, RHOG = 1025 * 9.81;
const DL = { f: new Float64Array(DN), b: new Float64Array(DN), b3: new Float64Array(DN), yk: new Float64Array(DN), ys: new Float64Array(DN), c: new Float64Array(DN), A: new Float64Array(DN * (DM + 1)), dz: 1, kal: 1, M0: 0, kTheta: 1, B3: 1 };
function kesit(i, h) {      // dilimin bir yanında, h su yüksekliğine (kesit ekseninde) kadar batan alan
  const u = (h - DL.yk[i]) / (DL.ys[i] - DL.yk[i]) * DM; if (u <= 0) return 0; if (u >= DM) return DL.A[i * (DM + 1) + DM]; const j = u | 0, o = i * (DM + 1) + j; return DL.A[o] + (DL.A[o + 1] - DL.A[o]) * (u - j);
}
function dilimKur(d) {
  const eski = { ...HULL }; setHullForm(d ? d.form : null); const rX = d ? d.k[0] / d.K : 1, rY = d ? d.k[1] / d.K : 1, m = BOAT.mass + BOAT.crewMass; DL.dz = HULL.len / DN; let F0 = 0, M0 = 0, Aw = 0, Iw = 0, B3 = 0, Mx = 0;
  for (let i = 0; i < DN; i++) {
    const q = (i + 0.5) / DN, yk = keelY(q), ys = sheerY(q); DL.f[i] = -zOfS(q); DL.b[i] = halfBeam(q) * rX; DL.b3[i] = Math.pow(DL.b[i], 3); DL.yk[i] = yk * rY; DL.ys[i] = ys * rY; let a = 0; DL.A[i * (DM + 1)] = 0;
    for (let j = 0; j < DM; j++) { const y = yk + (ys - yk) * (j + 0.5) / DM; a += Math.max(0, hullHalfWidth(q, y)) * rX * (ys - yk) / DM * rY; DL.A[i * (DM + 1) + j + 1] = a; }
    const A0 = 2 * kesit(i, 0), w0 = 2 * Math.max(0, hullHalfWidth(q, 0.02)) * rX; F0 += A0 * DL.dz; M0 += A0 * DL.dz * DL.f[i]; Aw += w0 * DL.dz; Mx += w0 * DL.dz * DL.f[i]; Iw += w0 * DL.dz * DL.f[i] * DL.f[i]; B3 += DL.b3[i]; DL.c[i] = w0;
  }
  DL.kal = m * 9.81 / (RHOG * F0); DL.M0 = DL.kal * RHOG * M0; DL.kTheta = DL.kal * RHOG * Iw; DL.B3 = B3;
  const w = Math.sqrt(DL.kal * RHOG * Aw / (m * 1.9)), c = 2 * 0.36 * w * m * 1.9 / (Aw / DL.dz); for (let i = 0; i < DN; i++) DL.c[i] *= c;      // sönüm: dalga yayımı, kritik sönümün üçte biri
  setHullForm(eski);
}
const _D = { Fz: 0, My: 0, X: 0, Y: 0, N: 0, egim: 0, vur: 0, bas: 0, basHiz: 0, guverte: 0, H: new Float64Array(DN), a: new Float64Array(DN), e: new Float64Array(DN) };
function dilimler(s, env, fx, fz, rx, rz, dt, t) {
  const o = _D, sp = Math.sin(s.pitch), yeni = !s.dal || s.dal.length !== DN * 2; if (yeni) s.dal = new Float64Array(DN * 2); const im = s.dal, kr = DL.kal * RHOG * DL.dz; o.Fz = o.My = o.X = o.Y = o.N = o.egim = o.vur = o.basHiz = o.guverte = 0; const lp = Math.min(1, dt * 28);
  for (let i = 0; i < DN; i++) {
    const f = DL.f[i], bo = DL.b[i] * 0.55, px = s.x + fx * f, pz = s.z + fz * f, hp = env.waveHeight(px - rx * bo, pz - rz * bo, t), hs = env.waveHeight(px + rx * bo, pz + rz * bo, t), yc = s.y + sp * f, ap = kesit(i, hp - yc), as = kesit(i, hs - yc), h = 0.5 * (hp + hs), d = h - yc;
    if (yeni) im[i] = d; const hiz = Math.max(-4, Math.min(4, (d - im[i]) / dt)); im[i] = d; im[DN + i] += (hiz - im[DN + i]) * lp; const r = im[DN + i], isl = Math.max(0, Math.min(1, (d - DL.yk[i]) / 0.10));
    let F = kr * (ap + as) + DL.c[i] * r * isl;
    if (r > 0.7 && d > DL.yk[i] && d < DL.yk[i] + 0.42 && i > DN * 0.55) { const q = 0.5 * 1025 * 2.6 * 2 * DL.b[i] * DL.dz * (r - 0.7) * (r - 0.7); F += q; o.vur += q; }      // baş suya vuruyor
    o.H[i] = h; o.a[i] = ap + as; o.e[i] = (hs - hp) / (2 * bo); o.Fz += F; o.My += F * f; o.egim -= DL.b3[i] * o.e[i];
    if (i >= DN - 3) { o.basHiz = Math.max(o.basHiz, r * isl); o.guverte = Math.max(o.guverte, d - DL.ys[i]); }
  }
  for (let i = 0; i < DN; i++) { const a = Math.max(0, i - 1), b = Math.min(DN - 1, i + 1), e = (o.H[b] - o.H[a]) / ((b - a) * DL.dz), y = -kr * o.a[i] * o.e[i]; o.X -= kr * o.a[i] * e; o.Y += y; o.N += y * DL.f[i]; }
  o.egim /= DL.B3; return o;
}
export function boatScale() { return K; }
export const REEF_MARK = [1.0, 0.85, 0.70];   // mandar işaretleri: tam, 1. camadan, 2. camadan

// --- Yelken kutupsal eğrileri (hücum açısına göre CL / CD), 5° adımlı ---
const CL_T = [0, 0.42, 0.86, 1.22, 1.42, 1.48, 1.42, 1.30, 1.18, 1.08, 0.98, 0.87, 0.76, 0.64, 0.52, 0.39, 0.26, 0.13, 0.0];
const CD_T = [0.05, 0.06, 0.085, 0.13, 0.20, 0.30, 0.42, 0.54, 0.66, 0.77, 0.88, 0.97, 1.06, 1.13, 1.19, 1.23, 1.26, 1.275, 1.28];
function tab(T, deg) {
  const x = Math.min(Math.max(deg, 0), 90) / 5;
  const i = Math.min(Math.floor(x), 17);
  return T[i] + (T[i + 1] - T[i]) * (x - i);
}
export function sailCL(a) { const b = Math.abs(a); return b <= 90 ? tab(CL_T, b) : -0.7 * tab(CL_T, 180 - b); }
export function sailCD(a) { const b = Math.abs(a); return b <= 90 ? tab(CD_T, b) : 0.9 * tab(CD_T, 180 - b) + 0.02; }

// Her zahiri rüzgâr açısı için en çok ileri itki veren yelken açısı
const BEST = new Float32Array(181);
for (let awa = 0; awa <= 180; awa++) {
  let best = -1e9, bb = 2;
  for (let b = 2; b <= 88 && b <= awa; b += 0.5) {
    const al = awa - b;
    const drive = sailCL(al) * Math.sin(awa * DEG) - sailCD(al) * Math.cos(awa * DEG);
    if (drive > best) { best = drive; bb = b; }
  }
  BEST[awa] = bb;
}
export function bestBoomAngle(awaAbsDeg) {
  const a = Math.min(Math.max(awaAbsDeg, 0), 180), i = Math.min(Math.floor(a), 179);
  return BEST[i] + (BEST[i + 1] - BEST[i]) * (a - i);
}

const c01 = (x) => Math.min(Math.max(x, 0), 1);
function sm(a, b, x) { const t = c01((x - a) / (b - a)); return t * t * (3 - 2 * t); }
// ---- ana ıskota ----
// Geniş apazda ve pupada da yelkeni ıskota tutar: bumba çarmıha değmeden önce durdurulur (değerse yelken çarmıhta aşınır, ıskota boşa düşer).
export const BUMBA_EN = 75, CARMIH = 84;
// Çift ıskota: biri iskelede biri sancakta. Kural flok ıskotalarındakiyle aynıdır: yelken hangi yandaysa onu o yandaki ıskota tutar, karşıdaki laçkadır.
// Yelken iskeledeyken iskele ıskotası kasılınca bumba ortaya gelir, boşlanınca açılır. Karşıdaki (rüzgârüstündeki) kasılırsa önce boşu alınır, sonra
// bumba ortayı geçip onun yanına çekilir: yelken faça olur, tekne yol kaybeder, pruvası döner; eski ıskota o anda koyverilir.
// Her ıskotanın çektiği bir nokta vardır (s.kay, derece, kendi yanında): olağan seyirde ortaya yakındır (B1); karşıdan çekilirken el ıskotayı
// küpeşteye doğru alır, nokta dışarı kayar (BR). Flokta nokta rayın yeridir (J1); pupada yaka dışarıdan çekilir (J3): ayı bacağı böyle dolar.
export const B1 = 3, BR = 38, J1 = 12, J2 = 24, J3 = 56;
export const acM = (v) => 1 + 101 * Math.pow(c01(v), 1.5); export const acMi = (d) => Math.pow(c01((d - 1) / 101), 1 / 1.5);
// çalışan ıskotanın izin verdiği açı ve tersi
export const sheetToBoomDeg = (v) => acM(v) + B1, boomDegToSheet = (d) => acMi(d - B1);
export const digerAna = (k) => (k === 'mainP' ? 'mainS' : 'mainP'), anaYan = (y) => (y > 0 ? 'mainS' : 'mainP');      // yelkenin yanındaki ıskota
const yani = (k) => (k === 'mainS' || k === 'jibS' ? 1 : -1);
// k ıskotası v kadar boşken bumba y yanına (+ sancak) en çok kaç derece açılır (eksi: karşı yanda tutulur); ve tersi
export const anaAci = (k, v, y, s) => acM(v) + (yani(k) === y ? 1 : -1) * (s ? s.kay[k] : B1);
export const anaIskota = (k, d, y, s) => acMi(d - (yani(k) === y ? 1 : -1) * (s ? s.kay[k] : B1));
// bumba y yanında d derece: o yandaki ıskota tutar, karşıdaki laçka
export function anaKur(s, d, y) { const k = anaYan(y); s.kay.mainP = s.kay.mainS = B1; s.mainKey = k; s.L[k] = anaIskota(k, d, y); s.L[digerAna(k)] = 1; }
const _lim = { lo: 0, hi: 0 };
function anaSinir(s, trav) {      // iki ıskotanın (ve önleyicinin) bumbaya bıraktığı aralık, derece (+ sancak)
  const L = s.L, o = _lim;
  { const p = acM(L.mainP) + trav, q = acM(L.mainS) + trav, kp = s.kay.mainP, kq = s.kay.mainS; o.lo = Math.max(-kp - p, kq - q); o.hi = Math.min(-kp + p, kq + q); if (o.lo > o.hi) o.lo = o.hi = (o.lo + o.hi) / 2; }
  if (L.preventer > 0.5 && s.prevYan) { const a = s.prevAci - 40 * (1 - L.preventer); if (s.prevYan > 0) { o.lo = Math.max(o.lo, a); o.hi = Math.max(o.hi, o.lo); } else { o.hi = Math.min(o.hi, -a); o.lo = Math.min(o.lo, o.hi); } }
  return o;
}
// Akışın yelkeni hangi yana ittiği (-1 … +1). b: yelkenin açısı, bw: rüzgâr gülünün göstereceği açı (derece, + sancak).
// Rüzgâr önden ya da yandansa yelken onun ardına düşer. Kıçtansa yelken bulunduğu yanda kalır: rüzgâr kıçtan lam derece öbür yana kaçınca
// bile dolu durur, kritik açıyı (lc) geçince ters dolar ve karşıya savrulur (kavança; flokta sönme).
function itis(b, bw, lc, U, p, w) {
  const aw = Math.abs(bw), sd = bw >= 0 ? 1 : -1; if (aw <= 90) return Math.max(-1, Math.min(1, (bw - b) / w));
  return Math.max(-1, Math.min(1, (b + sd * Math.max(180 - aw, U * Math.pow((180 - aw) / lc, p))) / 12));      // yelken, akışın geldiği yönü geçmeden öbür yana dolmaz
}
export const jibSlack = (v) => 3 + 110 * Math.pow(c01(v), 1.3);                 // ıskota boşluğu -> derece
export const jibSlackInv = (d) => Math.pow(c01((d - 3) / 110), 1 / 1.3);

// k ıskotasının çektiği nokta: yelken karşı yandayken (ya da rüzgâr onu karşıya iterken) kasılıyorsa dışarı kayar; boşlandıkça geri gelir. Yelken kendi
// yanında rüzgârla dolunca nokta ağır ağır yerine döner, ıskotanın boyu o kadar uzar: yelken kıpırdamaz. b: yelkenin açısı, f: akışın ittiği yön, dis: en dış nokta
function kayAdim(s, k, b, f, ic, dis, vBas, vSon, ac, aci, dt) {
  const L = s.L, y = yani(k), v = L[k], once = s.kayO[k] === undefined ? v : s.kayO[k]; s.kayO[k] = v; if (dt <= 0) return; const kw = ic + (dis - ic) * sm(vBas, vSon, v);
  if (b * y < -1 || f * y < -0.15) s.kay[k] = v < once - 1e-6 ? Math.min(s.kay[k] + 55 * dt, Math.max(s.kay[k], kw)) : Math.min(s.kay[k], Math.max(ic, kw));
  else if (s.kay[k] < ic) s.kay[k] = Math.min(ic, s.kay[k] + 26 * dt);      // ayı bacağı: yaka karşıda doldu, çekiş yeri dışarı alınır
  else if (s.kay[k] > ic) { const d = Math.min(s.kay[k] - ic, 22 * dt); s.kay[k] -= d; if (v < 0.985) { L[k] = Math.min(1, aci(ac(v) + d)); s.kayO[k] = L[k]; } }
}

const devirAc = (s, y) => { const al = anaYan(y), es = digerAna(al); if (s.areaMain > 0 && s.L[es] < 0.9 && s.L[al] > s.L[es] + 0.03) s.devir = { al, es, v: s.L[es], t: 0 }; };

export function createBoatState() {
  const L = {};
  for (const k of LINE_KEYS) L[k] = LINE_DEF[k].init;
  const s = {
    x: 0, z: 0, psi: 0, u: 0, v: 0, om: 0,
    phi: 0, dphi: 0, pitch: 0, dpitch: 0, y: 0, dy: 0,
    kayO: {}, devir: null, manevra: 0, facaT: 0, facaJ: 0, faca: 0, anaFaca: false, boom: 0, jib: 0, camber: 0, jibCamber: 0, luffMain: 1, luffJib: 1, crew: 0,
    rudder: 0, rudderCmd: 0,
    motor: { on: false, gaz: 0, n: 0, itis: 0 },      // yardımcı motor: gaz −1 (tornistan) .. +1 (tam yol), n pervane devri (oran)
    L, load: Object.fromEntries(LINE_KEYS.map((k) => [k, 0])),
    autoMain: false, autoJib: false, autoTune: false, autoDumen: false, autoBal: true,
    bal: balonState(), fBal: 0,
    moored: false, moorX: 0, moorZ: 0, moorTension: 0, moorLen: BOAT.mooringLine,
    // türetilmiş
    awa: 0, aws: 0, twa: 0, tws: 0, twd: 0, sog: 0, cog: 0, vmg: 0, leeway: 0,
    areaMain: 0, areaJib: 0, twist: 10, depthMain: 0.12, depthJib: 0.13, draft: 0.44,
    depthLow: 0.12, depthUp: 0.12, twistOpt: 6, leechBy: 'sheet', boomLift: 0, sag: 0.3, wrinkle: 0, over: 0, rollT: 0,
    alphaMain: 0, alphaJib: 0, alphaOpt: 0, trimMain: 0, trimJib: 0, sheetIdeal: 0.4, jibIdeal: 0.5,
    eMain: 1, reefLevel: 0, slam: 0, tackSide: 1, events: [],
    fMain: 0, fJib: 0, driveN: 0, heelMoment: 0,
    ekipM: 0, ekipP: 0, ekipYas: 9,        // güvertedeki ekibin yan ağırlık payı, boyuna momenti (N·m, + kıça) ve bilginin yaşı (s)
    mainKey: 'mainS', jibKey: 'jibS',      // o an yelkeni tutan ıskotalar
    kay: { mainP: B1, mainS: B1, jibP: J1, jibS: J1 },      // her ıskotanın çektiği nokta (derece, kendi yanında)
    gonAci: -99,                           // gönderin yakayı ittiği açı (takılırken büyür)
    ayi: false,                            // ekip ayı bacağı tutuyor (flok, ana yelkenin karşı yanında)
    gonder: 0,                             // gönder: 0 yok, -1 iskelede, +1 sancakta flokun ıskota yakasını dışarıda tutar
    prevYan: 0, prevAci: 0, ort: 0, kacma: 0,      // önleyicinin yanı ve açısı; ana yelkenin floku örtmesi; rüzgârın kıçtan öbür yana kaçması (derece)
  };
  // 'mainSheet': bumbayı o an tutan ana ıskota; yazılınca öbürü laçka olur
  halatSifir(s);
  Object.defineProperty(L, 'mainSheet', { get() { return L[s.mainKey]; }, set(v) { const k = s.mainKey; L[k] = v; L[digerAna(k)] = 1; }, enumerable: false });
  return s;
}

// Camadan halatı ancak mandar o camadanın işaretine indirilince kasılabilir.
export function reefBlocked(s, level) { return s.L.halyard > REEF_MARK[level] + 0.03; }

// Halat çekme / laşka. amt > 0: çek (al), amt < 0: laşka. Yük altında çekmek ağırlaşır (vinç). Halatların birbirine bağlılığı halat.js'tedir.
export function haulLine(s, key, amt, elG) {      // elG: hız dışarıda hesaplandıysa (halat.js elHizi) yol çarpanı 1
  if (key === 'mainSheet') key = s.mainKey;      // bumbayı tutan
  if ((BALON_LINES[key] && !s.bal.hazir) || (key === 'balanc' && !BOAT.balanc)) return;                    // balon donatılmadan halatları takılı değildir
  let g = 1;
  if (amt > 0) g = 1 / (1 + 6 * s.load[key]);
  else g = 1 + 1.5 * s.load[key];
  g *= amt > 0 ? 1 / K : 1 / RK; if (elG) g = elG;          // büyük teknede halat uzundur: aynı el hareketi yelkeni daha az oynatır
  const prev = s.L.preventer; cek(s, key, amt, g);
  if (key === 'preventer' && prev <= 0.5 && s.L.preventer > 0.5) { s.prevYan = Math.sign(s.boom) || s.tackSide; s.prevAci = Math.abs(s.boom) / DEG; }      // bumbanın o anki yerinde bağlanır
}

function sailForce(af, ar, beta, area, clK, cdK, extraCD, out) {
  const sp2 = af * af + ar * ar, sp = Math.sqrt(sp2);
  if (sp < 0.05 || area <= 0) { out.f = 0; out.r = 0; out.alpha = 0; out.mag = 0; return; }
  const nf = af / sp, nr = ar / sp;
  const cf = -Math.cos(beta), cr = Math.sin(beta);       // kiriş: orsa yakasından güngörmeze
  const dotc = nf * cf + nr * cr;
  const crossc = cf * nr - cr * nf;
  const alpha = Math.atan2(Math.abs(crossc), dotc) / DEG;
  const CL = sailCL(alpha) * clK, CD = sailCD(alpha) * cdK + extraCD;
  const wf = nf - dotc * cf, wr = nr - dotc * cr;         // akışın yelkeni ittiği yön
  let lf = -nr, lr = nf;
  if (lf * wf + lr * wr < 0) { lf = -lf; lr = -lr; }
  const q = 0.5 * 1.225 * sp2 * area;
  out.f = q * (CL * lf + CD * nf);
  out.r = q * (CL * lr + CD * nr);
  out.alpha = alpha * (crossc * (beta >= 0 ? 1 : -1) >= 0 ? 1 : 1);
  out.mag = Math.hypot(out.f, out.r);
}
const _m = { f: 0, r: 0, alpha: 0, mag: 0 }, _j = { f: 0, r: 0, alpha: 0, mag: 0 }, _b = { f: 0, r: 0, mag: 0, ce: 5, x: 1.7, lat: 0, yal: 0 };

function approach(cur, target, up, down, dt) {
  const d = target - cur;
  return cur + Math.sign(d) * Math.min(Math.abs(d), (d > 0 ? up : down) * dt);
}

// ekibin yürüttüğü halat: ölü bölge içindeki sapma için kimse yerinden kalkmaz; dışına çıkınca biri halatın başına çağrılır, varınca halat kıpırdar
function ekipAl(s, key, tgt, up, down, dt, olu = 0.045) {
  if (s.tutulan[key]) return;      // o halat o an bir komutun parçası (yelken basma, camadan): ince ayar beklesin
  if (s.elde) { const d = tgt - s.L[key]; if (Math.abs(d) < (isteniyor(s, key) ? 0.006 : olu)) return; iste(s, key, d * LINE_DEF[key].pull); if (!s.elde(key)) return; const v = elHizi(s, key, d * LINE_DEF[key].pull, s.moral) * RK; s.L[key] = approach(s.L[key], tgt, v, v, dt); return; }
  s.L[key] = approach(s.L[key], tgt, up, down, dt);
}

// env: { windAt(x,z,t) -> {speed, dir}, waveHeight(x,z,t), seaHs, seaDir }
// Durum (s) hep dünya birimlerindedir. Tekne 7,6 m değilse çevre ve durum model ölçeğine çevrilir, adım atılır, geri çevrilir.
const _envS = { seaHs: 0, seaDir: 0, windAt: null, waveHeight: null }, _wS = { speed: 0, dir: 0 };
let _envRef = null;
_envS.windAt = (x, z, t) => { const w = _envRef.windAt(x * K, z * K, t * RK); _wS.speed = w.speed / RK; _wS.dir = w.dir; return _wS; };
_envS.waveHeight = (x, z, t) => _envRef.waveHeight(x * K, z * K, t * RK) / K;
const S_LEN = ['x', 'z', 'y', 'moorX', 'moorZ', 'moorLen'], S_SPD = ['u', 'v', 'dy', 'sog', 'aws', 'tws', 'vmg'], S_RATE = ['om', 'dphi', 'dpitch'];
export function stepBoat(s, env, dt, t) {
  if (K === 1) { stepModel(s, env, dt, t); return; }
  for (const f of S_LEN) s[f] /= K;
  for (const f of S_SPD) s[f] /= RK;
  for (const f of S_RATE) s[f] *= RK;
  _envRef = env; _envS.seaHs = env.seaHs / K; _envS.seaDir = env.seaDir;
  stepModel(s, _envS, dt / RK, t / RK);
  for (const f of S_LEN) s[f] *= K;
  for (const f of S_SPD) s[f] *= RK;
  for (const f of S_RATE) s[f] /= RK;
}
function stepModel(s, env, dt, t) {
  const B = BOAT, L = s.L; halatAdim(s, dt);
  const sinP = Math.sin(s.psi), cosP = Math.cos(s.psi);
  const fx = sinP, fz = -cosP, rx = cosP, rz = sinP;       // ileri ve sancak birim vektörleri (x doğu, z güney)

  // --- rüzgâr ---
  const w = env.windAt(s.x, s.z, t);
  const wx = -Math.sin(w.dir) * w.speed, wz = Math.cos(w.dir) * w.speed;
  const vx = s.u * fx + s.v * rx, vz = s.u * fz + s.v * rz;
  const ax = wx - vx, az = wz - vz;
  const af = ax * fx + az * fz;
  const arFlat = ax * rx + az * rz;
  const cosPhi = Math.cos(s.phi);
  const ar = arFlat * cosPhi;
  const aws = Math.hypot(af, ar);
  const awa = Math.atan2(-ar, -af);                        // + : rüzgâr sancaktan
  s.aws = aws; s.awa = awa; s.tws = w.speed; s.twd = w.dir;
  let twa = w.dir - s.psi; twa = Math.atan2(Math.sin(twa), Math.cos(twa)); s.twa = twa;
  const awaAbs = Math.abs(awa) / DEG;
  const side = awa >= 0 ? -1 : 1;                          // rüzgâraltı taraf (+ sancak)
  const heelDeg = Math.abs(s.phi) / DEG;
  const awsKn = aws / KN;
  const up = 1 - sm(60, 115, awaAbs);

  // --- yelken şekli: halatlardan ---
  const hoist = L.halyard;
  const jibOut = 1 - L.furl;
  s.areaMain = hoist < 0.06 ? 0 : B.sailAreaMain * hoist * hoist;
  s.areaJib = jibOut < 0.05 ? 0 : B.sailAreaJib * Math.pow(jibOut, 1.4);
  let slack = Math.min(Math.abs(hoist - 1), Math.abs(hoist - REEF_MARK[1]), Math.abs(hoist - REEF_MARK[2]));
  const eLuff = 1 - 0.3 * sm(0.02, 0.09, slack);
  let eClew = 1, reefT = 1, reefLevel = 0;
  if (hoist < 0.93) {
    reefLevel = hoist > 0.78 ? 1 : 2;
    reefT = reefLevel === 1 ? L.reef1 : L.reef2;
    eClew = 0.55 + 0.45 * reefT;
  }
  s.reefLevel = reefLevel;
  // Rüzgâr baskısı bezi gerer: torbayı derinleştirir ve geriye iter, baş ıstralyayı sarkıtır.
  const press = sm(4, 22, awsKn);
  // Ana yelken torbası: alt üçte biri altabaşo, orta ve üstü direk eğimi (kıç ıstralya) belirler.
  const dLow = 0.175 - 0.115 * L.outhaul;
  const dUp = 0.150 - 0.070 * L.backstay + 0.015 * press * (1 - L.cunningham);
  let depthM = 0.4 * dLow + 0.6 * dUp;
  if (reefLevel) depthM = 0.19 + (depthM - 0.19) * reefT;
  // Torba yeri: sertleşen rüzgârda geriye kayar, kaningam (orsa yakası gerginliği) öne çeker.
  const draft = 0.44 + 0.09 * press + 0.03 * L.backstay - 0.12 * L.cunningham;
  const dOff = draft - 0.44;
  // Burkulma: ıskota kasılıyken güngörmezi ıskota, laşkayken bumba baskısı tutar. Araba, bumba açısını
  // güngörmez gerginliğini bozmadan değiştirir; eğilen direk güngörmezi biraz açar.
  const travDeg = B.araba ? L.traveler * 14 : 0;
  const boomDegNow = Math.abs(s.boom) / DEG;
  let sheetT = 0, gP = 1, gS = 1;
  {      // gerili ıskota bumbayı ancak bağlantı noktasının üstündeyken aşağı çeker; yana açıldıkça yalnız içeri çeker. Raylı teknede araba o noktayı bumbanın altına getirir
    const b = s.boom / DEG, dp = Math.max(0, Math.abs(b + s.kay.mainP) - travDeg), ds = Math.max(0, Math.abs(b - s.kay.mainS) - travDeg); gP = c01(1 - (acM(L.mainP) - dp) / 3); gS = c01(1 - (acM(L.mainS) - ds) / 3);
    sheetT = Math.max(gP * c01(1 - (dp - 12) / 26), gS * c01(1 - (ds - 12) / 26));
  }
  const leechT = Math.max(L.vang, sheetT) * (1 - 0.55 * (B.balanc ? sm(0.35, 0.9, L.balanc) : 0));      // yelken basılıyken gergin kalan balançina bumbayı kaldırır, güngörmezi açar
  const twist = 3 + 21 * (1 - leechT) + 3 * L.backstay;
  // Rüzgâr yukarıda daha hızlı ve daha kıçtan eser: hafif havada tepe 13° kadar açık olmalı, sertleştikçe 7°.
  const twOpt = 7 + 6 * (1 - sm(5, 12, awsKn));
  const twErr = twist - twOpt;
  const kTwL = twErr < 0 ? 1 + 0.022 * twErr : 1 - 0.012 * twErr;     // kapalı güngörmez tepeyi stol eder, açık güngörmez boşaltır
  const kTwD = twErr < 0 ? 1 - 0.030 * twErr : 1;
  const kTwH = twErr > 0 ? 1 - 0.020 * twErr : 1;                       // açık güngörmez kuvvet merkezini indirir
  const kTwA = twErr > 0 ? 1 - 0.009 * twErr : 1;                       // öne savrulan tepe rüzgâra daha az alan gösterir
  s.twist += (twist - s.twist) * Math.min(1, dt * 4);
  s.twistOpt = twOpt; s.leechBy = L.vang >= sheetT ? 'vang' : 'sheet';
  s.depthMain = depthM; s.depthLow = reefLevel ? 0.19 + (dLow - 0.19) * reefT : dLow; s.depthUp = dUp; s.draft = draft; s.eMain = eLuff * eClew;
  // ıskota laşkayken bumbayı yalnızca baskı aşağıda tutar: baskı boşsa bumba ucu havaya kalkar
  s.boomLift += ((1 - leechT) * 0.115 * Math.min(1, aws / 4) * (s.areaMain > 0 ? 1 : 0) - s.boomLift) * Math.min(1, dt * 3);
  // orsa yakası gerginliği rüzgâra yetmiyorsa yaka boyunca yatay kırışıklar çıkar
  s.wrinkle = c01(1.5 * (press * (1 - L.cunningham) - 0.18) + (1 - eLuff) * 2);
  const kDepL = 1 + 5.0 * (depthM - 0.133), kDepD = 1 + 6.0 * (depthM - 0.133);          // 0.133: hazır seyir düzenindeki torba
  const clM = 0.94 * kDepL * kTwL * kTwA * eLuff * eClew;
  const cdM = (0.95 * kDepD * kTwD * (1 + 14 * dOff * dOff) + (1 - eLuff * eClew) * 0.5) * kTwA;
  const ceM = B.ceM0 + B.ceMk * hoist * kTwH;
  let luffLoM = 2.5 + 26 * (depthM - 0.133) * (0.44 / draft);          // torbalı, öne yüklü yelken daha erken yapraklar
  // Flok: kıç ıstralya boşsa baş ıstralya yük altında rüzgâraltına sarkar; flok torbalanır, girişi kabalaşır.
  const sag = (1 - 0.85 * L.backstay) * (0.35 + 0.65 * press);
  const depthJ = 0.10 + 0.07 * sag;
  s.depthJib = depthJ; s.sag = sag;
  // Flok arabası ıskotanın çekiş yönünü belirler. Öne alınınca arka kenar gerilir, alt yaka torbalanır: güç artar, çok öndeyse tepe stol olur, flokun
  // akışı ana yelkene basar. Arkaya gidince alt yaka düzleşir, tepe burkulup açılır: güç ve yatma azalır. Doğru yer: kurdeleler aşağıdan yukarıya birlikte kalkar.
  // Hafif havada ve apazda önde, sert havada arkada; sarılarak küçülen flokta yaka yükselip öne gider, araba da öne alınır.
  s.over += (Math.max(sm(15, 25, heelDeg), sm(17, 27, awsKn)) - s.over) * Math.min(1, dt * 0.5);     // ne kadar fazla güç var
  s.flokYer = c01(0.50 + 0.14 * (1 - sm(5, 10, awsKn)) + 0.26 * sm(58, 105, awaAbs) - 0.36 * s.over * up + 0.45 * sm(0.05, 0.6, L.furl));
  const dA = B.flokRay && s.areaJib > 0 ? L.flokAraba - s.flokYer : 0, aOn = Math.max(0, dA), aAr = Math.max(0, -dA); s.flokSapma = dA;
  const clJ = 0.987 * (1 + 5.0 * (depthJ - 0.139)) * (0.85 + 0.15 * jibOut) * (1 - 0.20 * aOn * aOn - 0.55 * aAr * aAr);
  const cdJ = 0.985 * (1 + 6.0 * (depthJ - 0.139)) * (1 + 0.25 * (sag * press - 0.28)) * (1 + 1.1 * aOn * aOn + 0.25 * aAr * aAr);
  const ceJ = B.ceJ0 + B.ceJk * Math.sqrt(Math.max(jibOut, 0)) * (1 - 0.14 * aAr + 0.04 * aOn);
  const luffLoJ = 2.5 + 40 * (depthJ - 0.139);
  luffLoM += 3.0 * aOn * up;      // araba çok öndeyse iki yelkenin arası daralır, flok ana yelkenin ön kenarına rüzgâr basar

  // --- mürettebat yardımı ---
  const bestBoom = bestBoomAngle(awaAbs);
  const depower = sm(24, 38, heelDeg) * 0.35;
  // Dümen rüzgârdan kaçmaya basılı ama tekne yol alıp dönemiyorsa (tramola sonrası, dalgada) ana yelken
  // tekneyi orsaya çekiyordur: mürettebat ıskotayı boşaltır, tekne düşüp yol alınca geri alır.
  const stuck = sm(0.5, 0.95, -Math.sign(twa || 1) * s.rudder) * (1 - sm(2.0, 4.0, s.sog / KN)) * (1 - sm(48, 66, Math.abs(twa) / DEG));
  // rüzgârın kıçtan ne kadar uzakta olduğu; ana yelken rüzgâr yanında kaldıysa eksi (kaçma)
  const lam = 180 - awaAbs, bSide = Math.abs(s.boom) > 0.03 ? Math.sign(s.boom) : s.tackSide || side; s.kacma = awaAbs > 90 && bSide !== side ? lam : 0;
  // Iskotaların çektiği noktalar. Akışın ittiği yön geçen adımdan kalır
  { const dJ = J2 + (J3 - J2) * sm(118, 152, awaAbs), fM = s.itM || 0, fJ = s.itJ || 0; for (const k of ['mainP', 'mainS']) { if (s.areaMain > 0) kayAdim(s, k, s.boom / DEG, fM, B1, BR, 0.55, 0.05, acM, acMi, dt); else { s.kay[k] = B1 + 14 * sm(0.5, 0.05, L[k]); s.kayO[k] = L[k]; } } for (const k of ['jibP', 'jibS']) kayAdim(s, k, s.jib / DEG, fJ, awaAbs > 118 && s.areaMain > 0 && s.boom * yani(k) < 0 && s.jib * yani(k) > 0 ? dJ : J1, dJ, 0.60, 0.12, jibSlack, jibSlackInv, dt); }      // ayı bacağında flokun yakası dışarıdan çekilir
  // bumbayı o an tutan ıskota: akışın ittiği yana daha az açılmasına izin veren. Olağan seyirde yelkenin kendi yanındaki
  const itY = Math.abs(s.itM || 0) > 0.12 ? Math.sign(s.itM) : bSide, kendi = anaYan(itY), karsi = digerAna(kendi), hedefA = Math.min(BUMBA_EN, Math.max(2, bestBoom - travDeg)), ekA = depower + 0.3 * stuck + 0.6 * (1 - sm(20, 34, Math.abs(twa) / DEG)) * (1 - sm(1.3, 2.6, s.sog / KN));      // rüzgârda durmuş teknede ana yelken boşlanır: kasılırsa pruvayı rüzgârda tutar
  { const ak = anaAci(karsi, L[karsi], itY, s); s.mainKey = ak < anaAci(kendi, L[kendi], itY, s) + (s.mainKey === karsi ? 0.8 : -0.8) && ak + travDeg < s.boom / DEG * itY + 3 ? karsi : kendi; }      // karşıdaki ancak gerilip bumbayı gerçekten tutuyorsa
  // ana yelken faça: rüzgârüstüne çekilmiş, akış onu ters yüzünden itiyor
  s.anaFaca = s.areaMain > 0 && awaAbs < 150 && s.boom * side < -5 * DEG;
  { const el = s.sog > 0.8 && Math.abs(s.om) < 0.16; s.facaT = s.anaFaca && el && !s.autoMain ? s.facaT + dt : 0; if (s.facaT > 1 && s.facaT - dt <= 1) s.events.push({ type: 'anaFaca' }); s.facaJ = s.faca > 0.6 && el && !s.autoJib ? s.facaJ + dt : 0; if (s.facaJ > 1.5 && s.facaJ - dt <= 1.5) s.events.push({ type: 'flokFaca' }); }
  s.sheetIdeal = Math.min(1, (s.mainKey === kendi || s.anaFaca ? boomDegToSheet(hedefA) : anaIskota(s.mainKey, hedefA, itY, s)) + ekA);
  if (s.autoMain && s.areaMain > 0) {
    // kavançaya dönülüyorsa ekip bumbayı önceden ortaya alır: üç saniye sonra rüzgâr öbür yana geçecek mi
    const lamS = bSide === side ? lam : -lam, dl = -s.om * bSide / DEG, gecti = awaAbs > 120 && lamS < -4 && Math.abs(s.boom) < 9 * DEG, hazir = awaAbs > 120 && lamS < 28 && lamS + dl * 3 < 1 && !s.ayi && !gecti;      // gecti: rüzgâr karşıya geçti, bumba ortada: yeni yandaki ıskota alır, eskisi koyverilir
    // yelken hangi yandaysa o yandaki ıskota çalışır. Rüzgâr pruvadan geçince eskisi koyverilir, yenisi alınır
    const yA = awaAbs < 90 || gecti ? side : bSide, tut = anaYan(yA), bos = digerAna(tut), ideal = Math.min(1, boomDegToSheet(hedefA) + ekA), hedef = s.bos > 0 ? Math.max(0.85, ideal) : hazir ? boomDegToSheet(8) : ideal;      // mandar ya da camadan halatı çekilirken ekip ıskotayı boşlar
    if (!(s.kos[bos] && hedef > L[tut])) ekipAl(s, tut, hedef, 1.6, 0.5 / (1 + 2 * s.load[tut]), dt);
    if (hazir && L[tut] < hedef + 0.06) ekipAl(s, bos, boomDegToSheet(8), 1.6, 1.4, dt);      // kavança: bumba ortada iki ıskotayla kilitlenir
    else if (!hazir && L[bos] < 0.97 && !s.tutulan[bos] && (yA !== bSide || awaAbs < 90 || L[tut] < hedef + 0.05 || anaAci(tut, L[tut], yA, s) < anaAci(bos, L[bos], yA, s) + 1.5)) { if (s.elde) koyver(s, bos, tut); else L[bos] = Math.min(1, L[bos] + 1.5 * dt); }
  }
  // tramola ve kavança: bumba ortadan geçerken iki ıskota aynı boydadır; yük yeni yandakine geçer, eskisi laçka olur
  if (s.devir) { const d = s.devir, sn = 3.2 * dt; d.t += dt; if (d.t > 2 || (s.emir && (s.emir[d.al] || s.emir[d.es]))) s.devir = null; else { if (L[d.al] > d.v) L[d.al] = Math.max(d.v, L[d.al] - sn); L[d.es] = Math.min(1, L[d.es] + sn); if (L[d.es] >= 1 && L[d.al] <= d.v) s.devir = null; } }
  // çalışan flok ıskotasının o anki en iyi yeri (eğitimde şeritteki hedef çizgisi de bunu gösterir)
  const wantDeg = Math.min(79, Math.max(9, bestBoom + 5));
  const jSd = Math.abs(s.jib) > 0.05 ? Math.sign(s.jib) : side, kelebek = awaAbs > 115 && jSd !== side;      // flok rüzgârüstünde duruyor (ayı bacağı)
  s.jibKey = jSd > 0 ? 'jibS' : 'jibP'; const tgt = s.areaJib > 0 ? jibSlackInv(kelebek ? 74 - s.kay[s.jibKey] : wantDeg - 12) : 1;
  s.jibIdeal = tgt;
  if (s.ayi) {      // rüzgâr kıçtan ayrıldıysa ya da flok sönüp döndüyse ekip ayı bacağını bozar
    const kr = lam > (s.gonder ? 46 : 17) || awaAbs < 100 || s.areaJib <= 0; s.ayiT = kr ? (s.ayiT || 0) + dt : 0; if (s.ayiT > 2.5) { s.ayi = false; s.ayiT = 0; s.events.push({ type: 'ayibozuldu' }); }
  }
  if (s.autoJib && s.ayi) {
    const y = s.areaMain > 0 ? -bSide : -side, k = y > 0 ? 'jibS' : 'jibP', o = y > 0 ? 'jibP' : 'jibS', gecti = s.jib * y > 0.20;
    ekipAl(s, o, 1, 1.8, 1.8, dt); if (gecti) ekipAl(s, k, jibSlackInv(74 - s.kay[k]), 0.45, 0.45, dt); else if (L[o] > 0.6) ekipAl(s, k, 0, 1.4, 0.8, dt);      // önce çek, flok karşıda dolunca boşla
  } else if (s.autoJib) {
    const wk = side > 0 ? 'jibS' : 'jibP', bz = side > 0 ? 'jibP' : 'jibS';
    if (s.elde && L[bz] < 0.86) { if (!s.tutulan[bz]) koyver(s, bz, wk); } else ekipAl(s, bz, 1, 1.8, 1.8, dt, 0.15);      // eski ıskota bir kerede koyverilir, sonra yenisi alınır
    const trimRate = s.luffJib > 0.45 ? 0.9 : 0.12;      // yüksüzken elle hızlı, yüklüyken vinçle yavaş
    if (L[bz] > 0.6 || jSd === side) ekipAl(s, wk, tgt, 1.2, trimRate, dt);
  }
  // manevra: tramolaya ya da kavançaya dönülürken ve sonrasında eller flokta ve anadadır, ince ayar bekler
  s.manevra = (awaAbs < 90 && -side * s.om > 0.05 && Math.abs(twa) < 60 * DEG) || (awaAbs > 120 && lam < 25 && side * s.om > 0.04) ? 9 : Math.max(0, s.manevra - dt);
  if (s.autoTune) {
    // Mürettebat: sertleşen rüzgârda orsada direği eğer ve yelkeni düzler, apazda torbayı bırakır;
    // torba yerini ortada tutar; ıskota laşkayken baskıyla burkulmayı rüzgârın istediği açıda tutar.
    if (!(s.manevra > 0)) {
      ekipAl(s, 'backstay', (0.1 + 0.9 * s.over) * (0.25 + 0.75 * up), 0.25, 0.25, dt, 0.12);
      ekipAl(s, 'outhaul', up > 0.5 ? 0.3 + 0.7 * s.over : 0.15 + 0.35 * s.over, 0.25, 0.25, dt, 0.12);
      ekipAl(s, 'cunningham', c01((0.09 * press + 0.03 * L.backstay) / 0.12), 0.25, 0.25, dt, 0.12);
      ekipAl(s, 'traveler', sm(18, 30, heelDeg) * up, 0.2, 0.2, dt, 0.12);
      if (B.flokRay && s.areaJib > 0) ekipAl(s, 'flokAraba', s.flokYer, 0.2, 0.2, dt, 0.14);
    }
    const wantTw = twOpt + 6 * sm(24, 34, heelDeg);                    // fazla yatınca tepeyi açar
    if (B.balanc) ekipAl(s, 'balanc', s.bos > 0 || hoist < 0.6 ? 1 : 0, 1.0, 1.0, dt);
    ekipAl(s, 'vang', s.bos > 0 ? 0 : hoist > 0.5 ? c01(1 - (wantTw - 3 - 3 * L.backstay) / 21) : 0, s.bos > 0 ? 1 : 0.25, s.bos > 0 ? 1 : 0.25, dt, s.bos > 0 ? 0.03 : 0.12);
  }

  // --- yelken açıları ---
  // Yelkeni akış iter, halat durdurur. bw: rüzgâr gülünün yelken ekseninde göstereceği açı.
  const swing = 40 + 14 * aws, bw = -awa / DEG, prevBoom = s.boom;
  { let b = s.boom / DEG; const o = anaSinir(s, travDeg);
    if (s.areaMain > 0) { s.itM = itis(b, bw, 22, 80, 1.35, 18); b += s.itM * swing * dt; } else { s.itM = 0; b -= b * Math.min(1, dt * 6); }
    b = Math.max(-84, Math.min(84, Math.min(Math.max(b, o.lo), o.hi))); s.boom = b * DEG; }      // 84°: bumba çarmıha dayanır
  // ana yelken arkadan gelen rüzgârı aynı yandaki flokun önünde keser
  const ayni = Math.sign(s.jib) === Math.sign(s.boom) && Math.abs(s.jib) > 0.03;
  s.ort = s.areaMain > 0 ? sm(132, 168, Math.abs(twa) / DEG) * sm(14, 50, Math.abs(s.boom) / DEG) * Math.min(1, s.areaMain / (0.7 * B.sailAreaMain)) * (ayni ? 1 : 0.05) : 0;
  { let b = s.jib / DEG; const dP = jibSlack(L.jibP), dS = jibSlack(L.jibS), kP = s.kay.jibP, kS = s.kay.jibS; let lo = Math.max(-kP - dP, kS - dS), hi = Math.min(-kP + dP, kS + dS); if (lo > hi) lo = hi = (lo + hi) * 0.5;
    s.itJ = s.areaJib > 0 ? itis(b, bw, s.gonder ? 48 : 17, 75, s.gonder ? 2 : 4, 15) : 0; b += s.itJ * swing * 1.2 * (1 - 0.75 * s.ort) * dt;
    b = Math.max(-86, Math.min(86, Math.min(Math.max(b, lo), hi)));
    // gönder ıskota yakasını dışarı iter ve içeri bırakmaz: ekip onu yanı başından 40°'ye kadar iterek yerleştirir
    if (s.gonder && s.areaJib > 0) { s.gonAci = Math.min(40, (s.gonAci > -90 ? s.gonAci : s.jib * s.gonder / DEG) + 16 * dt); b = s.gonder * Math.max(s.gonAci, b * s.gonder); } else s.gonAci = -99;
    s.jib = b * DEG; }

  // tramola: rüzgâr pruvadan geçer. kavança: rüzgâr arkadayken yelken karşıya geçer. (Bumbayı ıskotayla ortadan geçirmek ikisi de değildir.)
  if (s.areaMain > 0 || s.areaJib > 0) {
    if (Math.abs(twa) <= 115 * DEG) { if (side !== s.tackSide && Math.abs(awa) > 4 * DEG) { s.tackSide = side; s.events.push({ type: 'tack' }); devirAc(s, side); } }
    else {
      const ref = s.areaMain > 0 ? s.boom : s.jib, ns = Math.abs(ref) > 0.02 ? Math.sign(ref) : s.tackSide;
      if (ns !== s.tackSide) {
        const o = _lim, yol = ns > 0 ? o.hi : -o.lo, hard = s.areaMain > 0 ? Math.min(1.5, Math.max(0.05, yol) / 48) * Math.min(1.5, aws / 7) : 0;      // bumbanın karşıda gidebileceği yol: ıskota kasılıysa kısa
        s.tackSide = ns; devirAc(s, ns); s.events.push({ type: 'gybe', power: hard }); if (s.areaMain > 0) s.dphi += ns * 0.30 * hard;
      }
    }
  }

  // arayüz için: ayı bacağı mı, boştaki ana ıskota bumbayı tutuyor mu, ikisi birden gergin mi
  s.kelebek = s.areaMain > 0 && s.areaJib > 0 && awaAbs > 115 && !ayni && Math.abs(s.jib) > 0.35 && Math.abs(s.boom) > 0.35;
  { const b = s.boom / DEG, bp = acM(L.mainP) + travDeg - Math.abs(b + s.kay.mainP) < 1.2, bq = acM(L.mainS) + travDeg - Math.abs(b - s.kay.mainS) < 1.2; s.ikiGergin = bp && bq; s.bosGergin = s.areaMain > 0 && !s.anaFaca && s.mainKey !== anaYan(bSide); }

  // --- yelken kuvvetleri ---
  // faça flok: rüzgârüstüne gerilen flokun kırdığı akış ana yelkenin rüzgâraltı yüzüne vurur, itişini keser (eğlendirme bununla olur)
  const faca = s.areaJib > 0 && awaAbs < 100 ? sm(2, 6, -s.jib / DEG * side) : 0; s.faca = faca;
  sailForce(af, ar, s.boom, s.areaMain, clM * (1 - 0.15 * faca), cdM * (1 + 0.3 * faca), 0, _m);
  const luffM = s.areaMain > 0 ? 1 - sm(luffLoM, luffLoM + 6.5, Math.min(_m.alpha, 180 - _m.alpha)) : 0;
  if (luffM > 0) { const q = 0.5 * 1.225 * aws * s.areaMain * 0.10 * luffM; _m.f += q * af; _m.r += q * ar; }
  sailForce(af, ar, s.jib, s.areaJib, clJ, cdJ, 0.2 * faca, _j);
  const luffJ = s.areaJib > 0 ? 1 - sm(luffLoJ, luffLoJ + 6.5, Math.min(_j.alpha, 180 - _j.alpha)) : 0;
  if (luffJ > 0) { const q = 0.5 * 1.225 * aws * s.areaJib * 0.10 * luffJ; _j.f += q * af; _j.r += q * ar; }
  // balon
  if (s.autoBal) balonEkip(s, B, awaAbs, side, bSide, dt);
  balonStep(s, B, af, ar, aws, awaAbs, side, bSide, dt, _b); s.fBal = _b.mag;
  const jibK = (1 - 0.80 * s.ort) * (1 - 0.6 * s.bal.dolu * (s.jib * s.bal.yan > 0 ? 1 : 0.3));
  _j.f *= jibK; _j.r *= jibK;
  s.luffMain += (luffM - s.luffMain) * Math.min(1, dt * 6);
  s.luffJib += (Math.max(luffJ, 0.75 * s.ort) - s.luffJib) * Math.min(1, dt * 6);
  s.alphaMain = _m.alpha; s.alphaJib = _j.alpha;
  s.alphaOpt = awaAbs - bestBoom;
  s.trimMain = s.areaMain > 0 ? _m.alpha - s.alphaOpt : 0;        // + : fazla kasılı, - : yapraklıyor
  s.trimJib = s.areaJib > 0 ? (kelebek ? 0 : _j.alpha - s.alphaOpt) : 0;
  const fill = 0.75 + 0.25 * Math.min(1, aws / 6);
  // torba, akışın bezin hangi yüzüne vurduğuna göre döner (faça yelkende ve ayı bacağında da doğru yana)
  const yuz = (b) => (af * Math.sin(b) + ar * Math.cos(b) >= 0 ? 1 : -1);
  s.camber += (yuz(s.boom) * sm(1.5, 7, Math.min(_m.alpha, 180 - _m.alpha)) * fill - s.camber) * Math.min(1, dt * 5);
  s.jibCamber += (yuz(s.jib) * sm(1.5, 7, Math.min(_j.alpha, 180 - _j.alpha)) * fill * (1 - 0.7 * s.ort) - s.jibCamber) * Math.min(1, dt * 5);
  s.fMain = _m.mag; s.fJib = _j.mag;

  // gövde, direk ve donanımın rüzgâr direnci (yelkenler inikken tekneyi sürükleyen kuvvet)
  const qa = 0.5 * 1.225 * Math.hypot(af, arFlat);
  const Xwd = qa * af * 1.1, Ywd = qa * arFlat * 3.4;

  const Fsf = _m.f + _j.f + _b.f + Xwd;
  const FsrSail = _m.r + _j.r + _b.r;
  s.driveN = _m.f + _j.f + 0.55 * _b.f;      // balon başı biraz da yukarı çeker

  // halat yükleri (arayüz ve çekme ağırlığı için)
  const ld = s.load;
  { const y = c01(_m.mag / 1500) * (1 - luffM); ld.mainP = s.mainKey === 'mainP' ? y : 0; ld.mainS = s.mainKey === 'mainS' ? y : 0; ld.preventer = L.preventer > 0.5 ? 0.2 + 0.8 * (s.kacma > 0 ? y : 0) : 0; }
  const wkLoad = c01(_j.mag / 1000) * (1 - luffJ * 0.8);
{ const j = s.jib / DEG, z = Math.min(1, wkLoad * (1 + 0.5 * s.faca) + 0.15 * s.faca); ld.jibS = z * c01(1 - (jibSlack(L.jibS) - Math.abs(j - s.kay.jibS)) / 5); ld.jibP = z * c01(1 - (jibSlack(L.jibP) - Math.abs(j + s.kay.jibP)) / 5); }      // yükü gergin olan taşır; yelkeni rüzgârüstüne çekmek daha ağırdır
  ld.halyard = c01(0.12 + _m.mag / 420);
  ld.furl = c01(_j.mag / 450);
  ld.vang = c01(_m.mag / 2200) * (1 - up * 0.6); ld.backstay = 0.35; ld.outhaul = c01(_m.mag / 2500);
  ld.cunningham = 0.2; ld.reef1 = ld.reef2 = c01(0.1 + _m.mag / 800); ld.traveler = c01(_m.mag / 1800); ld.flokAraba = c01(_j.mag / 1800);

  // --- su tarafı ---
  const u = s.u, v = s.v, V2 = u * u + v * v, rhoW = 1025, ua = Math.abs(u);
  const gam = Math.atan2(-v, ua + 0.02);
  const CLk = B.keelCLa * gam / Math.sqrt(1 + Math.pow(gam / 0.30, 4));
  const qk = 0.5 * rhoW * B.keelArea * V2 * Math.max(0.35, Math.cos(s.phi * 0.9));
  const Yk = qk * CLk;
  // sapma büyüyünce (8–20°) salma akımı kopar: direnci sinüs kareyle artar. Yavaş teknede, tramola çıkışında ve eğlendirmede tekneyi bu tutar
  const Xi = -qk * (CLk * CLk / B.keelE + 0.6 * sm(0.13, 0.35, Math.abs(gam)) * Math.pow(Math.sin(gam), 2)) * Math.sign(u || 1);
  const Ycf = -0.5 * rhoW * B.lateralArea * 0.9 * v * Math.abs(v);
  const fr = ua / B.hullSpeed;
  let R = 28 * B.resF * ua * ua + 56 * B.resW * ua * ua * Math.pow(fr, 6);
  R *= 1 + 0.35 * Math.pow(Math.sin(s.phi), 2);
  // dalgada ek direnç: dalga yüksekliğinin karesiyle artar. Model ölçüsünde dalga, tekne küçüldükçe büyür (Hs / K):
  // aynı denizde küçük tekne her dalgada durur, büyük tekne yarıp geçer.
  R += 120 * env.seaHs * env.seaHs * Math.max(0, Math.cos(env.seaDir + Math.PI - s.psi)) * ua;
  const Xh = -R * Math.sign(u || 1);
  const mTot = B.mass + B.crewMass;
  // Yardımcı motor. Bağlama itişi ağırlığın %8,5'i (büyük teknede daha azı); tekne pervane adımının hızına yaklaştıkça itiş düşer. Tornistanda
  // verim %45'tir ve sağa dönen pervane kıçı iskeleye çeker. İleride pervane suyu dümen palasına çarpar: tekne dururken de dümen tutar.
  let Xp = 0, Yp = 0, uw2 = 0; const mo = s.motor;
  if (mo.on || Math.abs(mo.n) > 0.004) {
    mo.n += Math.max(-dt * 1.1, Math.min(dt * 1.1, (mo.on ? mo.gaz : 0) - mo.n)); const n = mo.n, T0 = 0.085 * mTot * 9.81 * Math.pow(K, -0.3), ic = K > 1.2 ? 1 : 0;      // ic: içten motor, pervane dümenin önünde; küçük teknede kıça takılı motor
    Xp = T0 * (n >= 0 ? 1 : 0.45) * Math.abs(n) * (n - u / ((n >= 0 ? 1.45 : 0.85) * B.hullSpeed)); Yp = n < 0 ? -(ic ? 0.17 : 0.09) * Math.abs(Xp) : (ic ? 0.03 : 0) * Xp;
    if (n > 0) uw2 = (ic ? 0.0030 : 0.0015) * Math.max(0, Xp);
  } else mo.n = 0;
  mo.itis = Xp;
  // dümen
  const vr = v + s.om * B.xRudder;
  const flowR = Math.atan2(-vr, Math.sqrt(ua * ua + uw2) + 0.05);
  const uSign = u >= 0 ? 1 : -1;
  const aR = (-s.rudder * B.rudderMax) * uSign + flowR * 0.85;
  const CLr = 3.2 * aR / Math.sqrt(1 + Math.pow(aR / 0.38, 4));
  const qr = 0.5 * rhoW * B.rudderArea * (u * u + uw2 + vr * vr) * (1 - B.rudHeel * sm(32, 55, heelDeg));
  const Yr = qr * CLr;
  const Xr = -qr * (0.012 + CLr * CLr / 8.5 + 0.9 * Math.pow(Math.sin(aR), 2)) * uSign;
  // dalga
  const dl = dilimler(s, env, fx, fz, rx, rz, dt, t);
  const Xw = dl.X * 0.85 - dl.vur * 0.22, Yw = dl.Y * 0.35, Nw = dl.N * 0.30;      // dalganın itişi, savurması; baş vurunca tekne yavaşlar

  // şamandıra halatı: baş mapasından şamandıraya yay + sönüm
  let Xm = 0, Ym = 0, Nm = 0;
  s.moorTension = 0;
  if (s.moored) {
    const bx = s.x + fx * B.xBow, bz = s.z + fz * B.xBow;
    const dx = bx - s.moorX, dz = bz - s.moorZ, d = Math.hypot(dx, dz);
    // şamandıra yeni alındıysa halat uzundur; mürettebat boşunu alarak kısaltır
    if (s.moorLen > B.mooringLine) s.moorLen = Math.max(B.mooringLine, s.moorLen - 0.5 * dt);
    if (d > s.moorLen) {
      const nx = dx / d, nz = dz / d;
      const bvx = vx + s.om * B.xBow * rx, bvz = vz + s.om * B.xBow * rz;
      const T = Math.max(0, (5200 * (d - s.moorLen) + 3800 * (bvx * nx + bvz * nz)) * mTot / 1740);
      s.moorTension = T;
      const Fx = -T * nx, Fz = -T * nz;
      Xm = Fx * fx + Fz * fz; Ym = Fx * rx + Fz * rz; Nm = Ym * B.xBow;
    }
  }

  // --- hareket denklemleri ---
  const X = Fsf + Xh + Xi + Xr + Xw + Xm + Xp;
  const Y = FsrSail * cosPhi + Ywd + Yk + Ycf + Yr + Ym + Yw + Yp;
  s.u += (X / (mTot * 1.08) + s.v * s.om) * dt;
  s.v += (Y / (mTot * 1.6) - s.u * s.om) * dt;
  const ceAvg = (_m.mag * ceM + _j.mag * ceJ + _b.mag * _b.ce) / Math.max(1, _m.mag + _j.mag + _b.mag);
  // torba geriye kaydıkça ana yelkenin kuvveti de kıça kayar: tekne orsaya kaçar
  let N = _m.r * cosPhi * (B.xMain - 1.2 * dOff) + _j.r * cosPhi * B.xJib + _b.r * cosPhi * _b.x + Ywd * 0.55
        + (Yk + Ycf * 0.3) * B.xKeel + (Yr + Yp * 0.92) * B.xRudder + Nm + Nw
        - (_m.f + _j.f + _b.f) * ceAvg * Math.sin(s.phi)
        - (_m.f * 0.65 * Math.sin(s.boom) + _j.f * 0.5 * Math.sin(s.jib) + _b.f * _b.lat) * cosPhi * B.yanKol      // açılmış yelken tekneyi kendi yanından iter: tek yanda açık yelken orsaya kaçırır, ayı bacağı dengelidir
        - 70 * Math.sin(s.phi) * u * ua;
  N += (-(2600 * ua + 900) * s.om - 9000 * s.om * Math.abs(s.om)) * B.dampY;
  s.om += (N / B.Izz) * dt;
  s.psi += s.om * dt;
  if (s.psi > Math.PI) s.psi -= 2 * Math.PI; else if (s.psi < -Math.PI) s.psi += 2 * Math.PI;
  s.x += (s.u * fx + s.v * rx) * dt;
  s.z += (s.u * fz + s.v * rz) * dt;

  // --- yatma ---
  // Pupa yalpası: bumba baskısı boşken tepe öne savrulur ve rüzgârüstüne çeker; tekne kendi yalpa
  // periyodunda bir o yana bir bu yana yatar. Baskı kasılınca kesilir.
  const rollAmp = sm(138, 160, Math.abs(twa) / DEG) * sm(11, 21, s.twist) * (s.areaMain > 2 ? 1 : 0) * Math.min(1.6, aws * aws / 36) * (kelebek ? 0.55 : 1);
  s.rollT += dt * 0.95 * Math.sqrt(B.rightingK / B.Ixx);          // teknenin kendi yalpa periyodu
  const Mheel = _m.r * (ceM + B.clrDepth) + _j.r * (ceJ + B.clrDepth) + _b.r * (_b.ce + B.clrDepth) + Ywd * 1.4 + 1500 * (B.rightingK / 19600) * (rollAmp + 1.6 * _b.yal * Math.min(2, aws * aws / 36)) * Math.sin(s.rollT);
  s.heelMoment = Mheel;
  // mürettebat yatmaya göre rüzgârüstüne asılır (12° yatmada tam asılma)
  const crewT = Math.max(-1, Math.min(1, -s.phi / (12 * DEG)));
  s.crew += Math.max(-dt * 0.7, Math.min(dt * 0.7, crewT - s.crew));
  // ekip görünüyorsa ağırlığı gerçekten bulunduğu yerdedir (gemici.js); görünmüyorsa rüzgârüstünde sayılır
  s.ekipYas += dt; const eW = 1 - Math.min(1, Math.max(0, (s.ekipYas - 0.25) / 0.3)), Mcrew = (s.crew + (s.ekipM - s.crew) * eW) * B.crewMomentMax * Math.cos(s.phi);
  // broş: balon doluyken tekne bayılır, dümen sudan çıkar ve tekne orsaya kaçar
  s.brosT = s.bal.dolu > 0.4 && heelDeg > 27 && Math.abs(s.rudder) > 0.9 && awaAbs < 125 ? (s.brosT || 0) + dt : Math.min(0, (s.brosT || 0)) + dt * 0.1 * (s.brosT < 0 ? 10 : 0); if (s.brosT > 1.2) { s.brosT = -9; s.events.push({ type: 'bros' }); }
  const waveRoll = Math.atan(dl.egim), dWave = Math.max(-1.2, Math.min(1.2, (waveRoll - (s.egim === undefined ? waveRoll : s.egim)) / dt)); s.egim = waveRoll; s.degim = (s.degim || 0) + (dWave - (s.degim || 0)) * Math.min(1, dt * 20);
  // doğrultma momenti: deplasman x GZ(φ). GZ = GM sinφ (1 + gzA sin²φ); küpeşte suya girince (phiDeck) biçim dengesi artmayı keser.
  const Mright = -B.rightingK * Math.sin(s.phi - waveRoll * 0.92) * (1 + B.gzA * Math.pow(Math.sin(Math.min(Math.abs(s.phi), B.phiDeck)), 2));
  const sailDamp = 260 * aws * (s.areaMain + s.areaJib + 0.5 * B.balAlan * s.bal.dolu) / 31;
  const Mdamp = -4300 * B.dampR * (s.dphi - 0.6 * s.degim) - sailDamp * s.dphi;      // su dönerken gövdeyi de sürükler; yelken havaya göre sönümler
  s.dphi += ((Mheel + Mcrew + Mright + Mdamp) / B.Ixx) * dt;
  s.phi += s.dphi * dt;
  if (s.phi > 1.25) { s.phi = 1.25; s.dphi = Math.min(0, s.dphi); }
  if (s.phi < -1.25) { s.phi = -1.25; s.dphi = Math.max(0, s.dphi); }

  // --- baş-kıç vurma, dalma ---
  // kaldırma momenti + yelkenin öne yatıran momenti (kuvvet yukarıda, direnç aşağıda) + hızla başın kalkması: gövde kendi baş dalgasına tırmanır,
  // suyun basıncı başı kaldırır (gövde hızının üstünde 3–4°). Yelkenin başa bastırması bununla dengelenir, tekne burnuna dikilmez.
  const Mp = dl.My - DL.M0 - Math.max(-400, s.driveN || 0) * (ceAvg + B.clrDepth) * 0.9 + DL.kTheta * (0.002 + 0.062 * sm(0.6, 1.3, fr)) + s.ekipP / (K * K * K * K) * eW;
  s.dpitch += Mp / (mTot * 6.8) * dt; s.dpitch = Math.max(-2, Math.min(2, s.dpitch)); s.pitch += s.dpitch * dt; if (Math.abs(s.pitch) > 0.6) { s.pitch = Math.sign(s.pitch) * 0.6; s.dpitch = 0; }
  s.dy += (dl.Fz - mTot * 9.81) / (mTot * 1.9) * dt; s.y += s.dy * dt;
  s.slam = Math.max(s.slam * Math.exp(-7 * dt), Math.min(1.5, dl.vur / (mTot * 9.81) * 1.6)); s.basHiz = dl.basHiz; s.guverte = Math.max(0, dl.guverte);

  // --- göstergeler ---
  s.sog = Math.hypot(vx, vz);
  s.cog = Math.atan2(vx, -vz);
  s.leeway = Math.atan2(v, ua + 0.05);
  s.vmg = vx * Math.sin(w.dir) - vz * Math.cos(w.dir);
  const dr = s.rudderCmd - s.rudder;
  s.rudder += Math.sign(dr) * Math.min(Math.abs(dr), 3.2 * dt);
}

export function pointOfSail(twaRad) {
  const a = Math.abs(twaRad) / DEG;
  if (a < 30) return 'Rüzgâr gözü';
  if (a < 55) return 'Orsa';
  if (a < 80) return 'Dar apaz';
  if (a < 110) return 'Apaz';
  if (a < 152) return 'Geniş apaz';
  return 'Pupa';
}

// Hazır seyir düzeni: yelkenler basılı, apaz seyri
export function presetSailing(s) {
  const L = s.L;
  L.halyard = 1; L.furl = 0; L.mainSheet = 0.5; L.jibP = 1; L.jibS = 1;
  L.vang = 0.35; L.balanc = 0; L.backstay = 0.2; L.outhaul = 0.5; L.cunningham = 0.1; L.traveler = 0; L.flokAraba = 0.5; L.reef1 = 0; L.reef2 = 0;
  s.moored = false; donanimSifir(s);
}
// gönder, ayı bacağı, bumba önleyici ve balon kaldırılır
function donanimSifir(s) { halatSifir(s); s.kay.mainP = s.kay.mainS = B1; s.kay.jibP = s.kay.jibS = J1; s.kayO = {}; s.devir = null; s.gonder = 0; s.ayi = false; s.L.preventer = 0; for (const k in BALON_LINES) s.L[k] = BALON_LINES[k].init; s.bal = balonState(); s.bal.sim = !BOAT.balAsim; s.autoBal = true; }
export function presetMoored(s) {
  for (const k of LINE_KEYS) s.L[k] = LINE_DEF[k].init; donanimSifir(s);
  s.moored = true; s.u = s.v = s.om = 0; s.boom = 0; s.jib = 0;
  s.moorLen = BOAT.mooringLine * K;
}

dilimKur(null);
