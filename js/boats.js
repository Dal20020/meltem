// Filo: küçükten büyüğe on özgün yelkenli. Hiçbiri gerçek bir markanın ya da modelin kopyası değildir;
// ölçüler o boydaki teknelerde alışılmış aralıklardan seçilmiş, biçimler burada tasarlanmıştır.
// Her tekne üç şeyle tanımlanır:
//   gerçek ölçüler  : boy, en, su çekimi, boş ağırlık, mürettebat, borda yüksekliği, direk yüksekliği
//   biçim           : gövde formu (hull.js), arma oranları, güverte ve renkler (boatmodel.js)
//   karakter        : dengelilik (g = GM / en), salma tipi (kc: veter, ar: açıklık oranı)
// Görüntü: 7,6 m'lik model üç eksende ayrı ölçeklenir (en, yükseklik, boy). Fizik: tekne boy ölçeğiyle (K = boy / 7,6)
// 7,6 m'lik model tekneye indirgenir (Froude benzerliği); kütle, yelken alanı, doğrultma momenti gibi büyüklükler
// gerçek değerlerinden K'nin kuvvetlerine bölünerek bulunur (derive).
import { setHullForm, hullVolume, hullWaterline, hullHydro, sheerY } from './hull.js';

// Gövde aileleri. Çizgiler gerçek teknelerde görülen iki ana akımı izler:
//   klasik: uzun baş ve kıç bodoslamalar (su hattı boyun üçte ikisi kadar), dar kıç, yuvarlak kesit, başa ve kıça yükselen küpeşte hattı, ağır gövde;
//   modern: dik baş ve uzun su hattı, genişliğini kıça kadar taşıyan gövde, sintine köşesi (chine), düz küpeşte hattı, yüksek borda.
// wf: su hattı ataleti düzeltmesi. Modern gövdelerde borda su hattından yukarı doğru açılır (su hattı genişliği en büyük genişlikten
// belirgin dardır); modeldeki kesit bunu taşımadığı için biçim dengesi o oranda azaltılır. Klasik gövde su hattında neredeyse en geniş yerindedir.
const SPOR = { wf: 0.80, s0: 0.33, ta: 0.05, pb: 1.7, kb: 15, ks: 0.04, ka: 1.9, n0: 4.6, nA: 1.5, nF: 1.7, shB: 0.05, shS: 0.0 };
const MODERN = { wf: 0.85, s0: 0.36, ta: 0.09, pb: 2.35, kb: 12, ks: 0.02, ka: 1.8, n0: 4.2, nA: 0.9, nF: 1.9, shB: 0.10, shS: 0.0 };
const KLASIK = { wf: 1.25, s0: 0.47, ta: 0.55, pb: 1.65, kb: 3.2, ks: 0.45, ka: 1.05, n0: 2.3, nA: 0.0, nF: 0.95, shB: 0.36, shS: 0.14 };
const ORTA = { wf: 0.95, s0: 0.40, ta: 0.16, pb: 2.05, kb: 8.5, ks: 0.06, ka: 1.7, n0: 3.3, nA: 0.5, nF: 1.45, shB: 0.16, shS: 0.03 };

// bal: safra oranı (safra / boş ağırlık) · kc, ar: salmanın veter ve açıklık oranı (taban tekneye göre) · rudHeel: yatınca dümenin tutuş kaybı (çift dümende az)
export const BOATS = [
  { id: 'b55', ad: 'İMBAT', tip: 'sportif günlük tekne', boy: 5.5, en: 2.25, sc: 1.30, dep: 620, kisi: 2, fb: 0.56, mastH: 9.0,
    form: SPOR, rig: { frac: 0.84, boom: 3.50, jibFoot: 2.95, roach: 0.62, head: 0.55 }, bal: 0.38, kc: 0.8, ar: 1.2,
    look: { hull: '#c2281f', stripe: '#f2f1ec', line: '#f2f1ec', foul: '#1b1d20', ink: '#f2f1ec', sail: 'gri', cabinH: 0.20, win: [[0.47, 0.56]], steer: 'yeke', rails: false, spr: 1, keel: 'bulb', sprit: 0.95 },
    oz: 'Dik baş, kıça kadar geniş gövde, açık havuzluk, kaldırılabilir bulblu salma, baş bastonu. Korkuluk yok.',
    not: 'Hafif ve çevik; dalgada çok oynar, erken camadan ister.' },
  { id: 'b65', ad: 'ESİNTİ', tip: 'çift salmalı küçük gezi teknesi', boy: 6.5, en: 2.45, sc: 0.95, dep: 1300, kisi: 2, fb: 0.68, mastH: 8.9,
    form: { wf: 0.95, s0: 0.43, ta: 0.24, pb: 2.1, kb: 6.5, ks: 0.08, ka: 1.7, n0: 3.1, nA: 0.3, nF: 1.4, shB: 0.20, shS: 0.05 }, rig: { frac: 0.86, boom: 3.20, jibFoot: 3.0, roach: 0.44, head: 0.14 }, bal: 0.38, kc: 1.5, ar: 0.55,
    look: { hull: '#f2f1ec', stripe: '#2f6ea8', line: '#2f6ea8', foul: '#7a1d1d', ink: '#2f6ea8', sail: 'beyaz', cabinH: 0.42, win: [[0.45, 0.59]], steer: 'yeke', rails: true, spr: 1, keel: 'cift', sprit: 0 },
    oz: 'Yüksek kamara, çift salma: sığ koylara girer, kuruda dik durur.',
    not: 'Kolay ve bağışlayıcı; rüzgâra pek yaklaşamaz, biraz düşer.' },
  { id: 'b76', ad: 'MELTEM', tip: 'eğitim sloopu', boy: 7.6, en: 2.54, sc: 1.60, dep: 1500, kisi: 3, fb: 0.80, mastH: 10.6,
    form: {}, rig: { frac: 0.86, boom: 3.30, jibFoot: 3.05, roach: 0.50, head: 0.16 }, bal: 0.35, kc: 1.0, ar: 1.0,
    look: { hull: '#f2f1ec', stripe: '#14294a', line: '#b8892f', foul: '#7a1d1d', ink: '#14294a', sail: 'beyaz', cabinH: 0.36, win: [[0.44, 0.515], [0.535, 0.60]], steer: 'yeke', rails: true, spr: 1, keel: 'bulb', sprit: 0 },
    oz: 'Kesirli arma, bulblu salma, yeke.',
    not: 'Eğitim teknesi: dengeli, her halatı elde.' },
  { id: 'b86', ad: 'POYRAZ', tip: 'klasik gezi teknesi', boy: 8.6, en: 2.60, sc: 1.40, dep: 3400, kisi: 3, fb: 0.80, mastH: 11.0,
    form: KLASIK, rig: { frac: 0.985, boom: 3.15, jibFoot: 3.25, roach: 0.34, head: 0.10 }, bal: 0.42, kc: 2.2, ar: 0.45,
    look: { hull: '#17372b', stripe: '#efe6cf', line: '#c9a24a', foul: '#7a1d1d', ink: '#c9a24a', sail: 'krem', cabinH: 0.38, win: [[0.435, 0.475], [0.50, 0.54], [0.565, 0.605]], steer: 'yeke', rails: true, spr: 1, keel: 'uzun', skeg: true, sprit: 0, mast: 'boyali', deck: 'tik' },
    oz: 'Uzun bodoslamalar, dar kıç, uzun salma, tik güverte, direk tepesine bağlı baş ıstralya.',
    not: 'Ağır ve yumuşak; dalgayı yarar, çabuk yatar ama yatınca durur.' },
  { id: 'b95', ad: 'KIBLE', tip: 'modern aile teknesi', boy: 9.5, en: 3.35, sc: 1.75, dep: 4700, kisi: 4, fb: 1.05, mastH: 14.9,
    form: MODERN, rig: { frac: 0.92, boom: 3.20, jibFoot: 2.70, roach: -0.10, head: 0.06 }, bal: 0.28, kc: 1.3, ar: 0.8, rudHeel: 0.15,
    look: { hull: '#f2f1ec', stripe: '#6b7178', line: '#6b7178', foul: '#1b1d20', ink: '#3a3f45', sail: 'beyaz', cabinH: 0.34, win: [[0.43, 0.61]], hullWin: true, steer: 'simit', rud: 2, rails: true, spr: 2, keel: 'fin', sprit: 0 },
    oz: 'Dik baş, geniş kıç, çift dümen, borda pencereleri; direğe sarılan ana yelken, kendinden tramola atan flok.',
    not: 'Geniş ve rahat; az yatar, az kişiyle kolay kullanılır.' },
  { id: 'b104', ad: 'LODOS', tip: 'performans gezi teknesi', boy: 10.4, en: 3.45, sc: 2.10, dep: 4900, kisi: 5, fb: 1.00, mastH: 15.6,
    form: SPOR, rig: { frac: 0.88, boom: 3.45, jibFoot: 3.0, roach: 0.60, head: 0.42 }, bal: 0.37, kc: 0.85, ar: 1.2,
    look: { hull: '#b9bec4', stripe: '#16181c', line: '#c2281f', foul: '#1b1d20', ink: '#16181c', sail: 'siyah', cabinH: 0.24, win: [[0.43, 0.60]], steer: 'cift', rails: true, spr: 2, keel: 'bulb', sprit: 0.8, mast: 'karbon' },
    oz: 'Alçak kamara, derin bulblu salma, yüksek arma, geniş tepeli ana yelken, çift simit, baş bastonu.',
    not: 'Hızlı ve keskin; orsada çok iyi, ilgi ister.' },
  { id: 'b116', ad: 'YILDIZ', tip: 'gezi teknesi', boy: 11.6, en: 3.80, sc: 1.95, dep: 7700, kisi: 4, fb: 1.18, mastH: 16.4,
    form: ORTA, rig: { frac: 0.92, boom: 3.20, jibFoot: 3.05, roach: 0.44, head: 0.16 }, bal: 0.31, kc: 1.3, ar: 0.8,
    look: { hull: '#14264a', stripe: '#f2f1ec', line: '#f2f1ec', foul: '#7a1d1d', ink: '#f2f1ec', sail: 'beyaz', cabinH: 0.40, win: [[0.42, 0.66]], steer: 'simit', rails: true, spr: 2, keel: 'fin', sprit: 0 },
    oz: 'Lacivert borda, yüksek salonlu kamara ve boydan boya pencere, tek simit.',
    not: 'Dengeli gezi teknesi; uzun yolda rahat, her havada güvenilir.' },
  { id: 'b125', ad: 'SAMYELİ', tip: 'klasik açık deniz teknesi', boy: 12.5, en: 3.70, sc: 1.90, dep: 10600, kisi: 4, fb: 1.16, mastH: 16.2,
    form: { ...KLASIK, ta: 0.76, ks: 0.32, kb: 4.0, ka: 1.2, pb: 1.9, n0: 2.9, nA: 0.2, nF: 1.3, shB: 0.30, shS: 0.12 }, rig: { frac: 0.985, boom: 3.10, jibFoot: 3.25, roach: 0.34, head: 0.10 }, bal: 0.38, kc: 1.6, ar: 0.65,
    look: { hull: '#efe6cf', stripe: '#16382c', line: '#16382c', foul: '#7a1d1d', ink: '#16382c', sail: 'krem', cabinH: 0.30, win: [[0.435, 0.47], [0.49, 0.525], [0.545, 0.58], [0.60, 0.635]], steer: 'simit', rails: true, spr: 2, keel: 'fin', skeg: true, sprit: 0, deck: 'tik' },
    oz: 'Sivrilen kıç, ağır gövde, skegli dümen, tik güverte, dört lumboz.',
    not: 'Ağır açık deniz teknesi; fırtınada en sakin olanı, hafif havada tembel.' },
  { id: 'b137', ad: 'KARAYEL', tip: 'modern büyük gezi teknesi', boy: 13.7, en: 4.40, sc: 2.20, dep: 11800, kisi: 5, fb: 1.40, mastH: 19.4,
    form: MODERN, rig: { frac: 0.92, boom: 3.20, jibFoot: 3.0, roach: 0.50, head: 0.20 }, bal: 0.28, kc: 1.2, ar: 0.85, rudHeel: 0.15,
    look: { hull: '#eef0f2', stripe: '#2b2f36', line: '#2b2f36', foul: '#1b1d20', ink: '#2b2f36', sail: 'beyaz', cabinH: 0.26, win: [[0.43, 0.62]], hullWin: true, steer: 'cift', rud: 2, rails: true, spr: 3, keel: 'fin', sprit: 0.45 },
    oz: 'Dolgun baş, baştan kıça sintine köşesi, çift simit, çift dümen, borda pencereleri.',
    not: 'Büyük ve güçlü; sert havayı rahat taşır, her şeyi daha yavaş ve ağır.' },
  { id: 'b152', ad: 'BORA', tip: 'performans yatı', boy: 15.2, en: 4.55, sc: 2.90, dep: 12800, kisi: 7, fb: 1.38, mastH: 21.0,
    form: SPOR, rig: { frac: 0.90, boom: 3.50, jibFoot: 3.0, roach: 0.62, head: 0.46 }, bal: 0.39, kc: 0.85, ar: 1.25, rudHeel: 0.15,
    look: { hull: '#2b2f36', stripe: '#c2281f', line: '#c2281f', foul: '#1b1d20', ink: '#d8dade', sail: 'siyah', cabinH: 0.16, win: [[0.43, 0.61]], steer: 'cift', rud: 2, rails: true, spr: 3, keel: 'bulb', sprit: 0.9, mast: 'karbon' },
    oz: 'Düz güverte, karbon direk, derin bulblu salma, çift simit, çift dümen, baş bastonu.',
    not: 'Filonun en hızlısı; güçlü, sert havada bile dik gider.' },
];
export const boatById = (id) => BOATS.find((b) => b.id === id) || BOATS[2];

// 7,6 m'lik taban teknenin değerleri (physics.js'teki BOAT ile aynı)
const B0 = { mTot: 1740, vol: 2.862, lwl: 6.441, sc: 1.6, mainGeo: 15.808, jibGeo: 22.553, tackY: 2.1234, luffDy: 8.2438, jTackY: 1.3265, jLuffDy: 7.3943 };
// Taban teknenin (7,6 m) ölçülüp ayarlanmış dengesi GM = 1,148 m'dir. STAB_C su hattı ataletini bu değere oturtan tek katsayıdır;
// STAB_BMGM0 taban teknedeki BM / GM oranıdır (doğrultma eğrisinin biçimi buna göre ölçeklenir).
const STAB_C = 0.6914, STAB_BMGM0 = 1.1147;
const cache = {};
export function derive(spec) {
  if (cache[spec.id]) return cache[spec.id];
  const K = spec.boy / 7.6, kx = spec.en / 2.54, ky = spec.fb / 0.80, kz = K;
  const mTot = spec.dep + spec.kisi * 80, mr = mTot / (K * K * K) / B0.mTot;
  // karina derinliği: su altı hacmi teknenin ağırlığına uysun (taban tekneyle aynı doluluk oranında)
  const need = B0.vol * mr * K * K / (kx * ky);
  let lo = 0.22, hi = 1.0;
  for (let i = 0; i < 22; i++) { const d = (lo + hi) / 2; setHullForm({ ...spec.form, draft: d }); if (hullVolume() < need) lo = d; else hi = d; }
  const draft = spec.id === 'b76' ? 0.44 : +((lo + hi) / 2).toFixed(3);
  const form = { ...spec.form, draft };
  // arma (model ölçüsünde; yükseklikler bu teknenin küpeşte hattına göre: boatmodel.js setRig ile aynı)
  setHullForm(form); const wl = hullWaterline(), hy = hullHydro(), r = spec.rig, cabinH = spec.look.cabinH, footY = sheerY(0.565) + 0.0704 + cabinH, f0y = sheerY(0.987) + 0.0492; setHullForm(null);
  const mast = spec.mastH / ky, mastLen = mast - footY;
  const tackY = footY + 0.09 * mastLen, luffDy = 0.885 * mastLen, F1y = footY + r.frac * mastLen, jTackY = f0y + 0.03 * (F1y - f0y), jLuffDy = 0.9 * (F1y - f0y);
  const mainFoot = r.boom - 0.15;
  const aMain = 18.5 * (luffDy * (0.5 * mainFoot + 0.5252 * r.roach + 0.5 * r.head)) / B0.mainGeo * ky * kz;
  const aJib = 12.5 * (jLuffDy * r.jibFoot) / B0.jibGeo * ky * kz;
  const dr = spec.sc / K / B0.sc, K2 = K * K, K3 = K2 * K, K4 = K2 * K2, lr = wl.lwl / B0.lwl;
  // --- denge: gövdenin biçiminden ve ağırlıkların yerinden ---
  // Görsel gövde gerçek deplasmandan FULL kat hacimlidir (taban teknede ölçülen oran); karina derinliği yukarıda bu orana göre seçildi.
  // BM = su hattı ataleti / deplasman hacmi (biçim dengesi) · KB = hacim merkezi · KG = ağırlık merkezi: safra salmada, gövde ve iç donanım
  // bordanın üçte birinde, arma direğin %40'ında, mürettebat güvertede. GM = KB + BM - KG.
  const FULL = 1.686, tcReal = draft * ky / Math.pow(FULL, 0.75);
  const BM = STAB_C * (spec.form.wf || 1) * FULL * (hy.iwp / hy.vol) * kx * kx / ky, KB = hy.zB * ky / Math.pow(FULL, 0.75);
  const fk = { bulb: 0.85, fin: 0.55, uzun: 0.45, cift: 0.5 }[spec.look.keel], mBal = spec.bal * spec.dep, mRig = 0.035 * spec.dep, mHull = spec.dep - mBal - mRig, mCrew = spec.kisi * 80;
  const zHull = 0.35 * spec.fb - 0.5 * Math.max(0, tcReal - 0.30);          // derin gövdede makine, tanklar ve iç donanım daha aşağıdadır
  const KG = (mBal * -(tcReal + fk * (spec.sc - tcReal)) + mHull * zHull + mRig * (spec.fb + 0.40 * (spec.mastH - spec.fb)) + mCrew * (spec.fb + 0.30)) / mTot;
  const GM = KB + BM - KG;
  // doğrultma kolu eğrisi: yatınca biçim dengesi artar (dik bordalı gövdede GZ = sinφ (GM + ½ BM tan²φ)); taban teknedeki 0,25 katsayısı BM/GM oranıyla
  // ölçeklenir. Küpeşte suya girdikten sonra (phiDeck) biçim dengesi daha fazla artmaz.
  const gzA = Math.min(0.6, 0.25 * (BM / GM) / STAB_BMGM0), phiDeck = Math.atan(spec.fb / (spec.en / 2));
  const phys = {
    mass: spec.dep / K3, crewMass: spec.kisi * 80 / K3,
    sailAreaMain: aMain / K2, sailAreaJib: aJib / K2,
    rightingK: mTot * 9.81 * GM / K4, gzA, phiDeck, crewMomentMax: spec.kisi * 80 * 9.81 * 0.585 * spec.en / K4,
    Izz: 11000 * mr, Ixx: 4200 * mr * (0.5 * Math.pow(spec.en / K / 2.54, 2) + 0.5 * Math.pow(spec.mastH / K / 10.6, 2)),
    keelArea: 1.5 * dr * spec.kc, lateralArea: 5.0 * (0.55 + 0.45 * dr * spec.kc), rudderArea: 0.30 * (0.5 + 0.5 * dr), clrDepth: 0.65 * dr,
    keelCLa: 3.6 * (0.55 + 0.45 * spec.ar), keelE: 6.9 * spec.ar,
    hullSpeed: 3.3 * Math.sqrt(lr), resF: Math.sqrt(mr * lr), resW: mr,
    ceM0: 2.0 * (tackY * ky / K) / B0.tackY, ceMk: 0.37 * 8.2 * (luffDy * ky / K) / B0.luffDy, ceJ0: 1.2 * (jTackY * ky / K) / B0.jTackY, ceJk: 0.36 * 7.4 * (jLuffDy * ky / K) / B0.jLuffDy,
    halfBeam: 1.1 * spec.en / K / 2.54, dampR: Math.pow(mr, 2 / 3), dampY: Math.pow(mr, 0.8), rudHeel: spec.rudHeel === undefined ? 0.6 : spec.rudHeel,
  };
  const out = { spec, K, k: [kx, ky, kz], form, rig: { mast, cabinH, frac: r.frac, boom: r.boom, jibFoot: r.jibFoot, roach: r.roach, head: r.head }, phys,
    real: { boy: spec.boy, en: spec.en, suCekimi: spec.sc, deplasman: spec.dep, kisi: spec.kisi, yelken: aMain + aJib, ana: aMain, flok: aJib, direk: spec.mastH, lwl: wl.lwl * kz, bwl: wl.bwl * kx,
      govdeHizi: 3.3 * Math.sqrt(lr) * Math.sqrt(K) / 0.5144, karina: draft * ky,
      sad: (aMain + aJib) / Math.pow(spec.dep / 1025, 2 / 3), dl: (spec.dep / 1016) / Math.pow(wl.lwl * kz * 3.2808 / 100, 3), gm: GM, bm: BM, kb: KB, kg: KG, gzA, phiDeck, yalpa: 2 * Math.PI * Math.sqrt(phys.Ixx / phys.rightingK) * Math.sqrt(K) } };
  cache[spec.id] = out;
  return out;
}
