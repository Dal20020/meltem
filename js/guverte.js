// Güverte planı: her teknenin havuzluğu, oturakları, kamarası, kıçı ve düz alanları ayrı tasarlanmıştır (TASARIM). Yükseklik tek işlevden gelir (deckY):
// güverte ağı, kaplama dokusu, donanımın yeri ve halatların oturduğu yüzey hep aynı biçimi görür.
// Ölçüler 7,6 m'lik model eksenindedir (x yarı genişlik, en geniş yer 1,27; s kıçtan başa 0..1; yükseklik m); tekne dünyaya ölçeklenerek yerleşir.
import { smoothstep, lerp, clamp } from './lib.js';
import { HULL, zOfS, sOfZ, sheerY, halfBeam } from './hull.js';

// ck: havuzluğun kıç ve baş sınırı · ckW: yarı genişliği (s, x noktaları) · ckD: derinliği · acik: kıçı açık · ic: oturak iç kenarı (0: oturaksız)
// bk: oturağın tabandan yüksekliği · bs: oturağın s aralığı · kol, kolW: havuzluk kenarı yükseltisi (kolçak) ve üst genişliği
// kb: kamara boy kesiti (s, yükseklik oranı; direk dibinde 1) · kbW: kamara yarı genişliği ('tam': bordadan bordaya) · eg: yan duvarın yatıklığı (m) · bom: damın bombesi
// ust: damın üstünde ikinci kademe { s: [a, b], w, h, eg, on } · kic: kıçta basamaklar { s, y: [...] } · zin: zincirlik kapağının yeri
// kap: güverte kaplaması (1 kaymaz, 2 tik, 4 koyu sünger, 5 gri kaymaz) · dam: kamara üstünün kaplaması · ckK: havuzluk kaplaması · otK: oturak kaplaması
// don: donanım yerleri [x, z]: winch, clutch, jibCar; trav { z, y: 'ck' taban | 'gv' güverte hizası | 'dam', h yarı boyu }; dum { x, z } dümencinin gözü; hal: roda edilmiş halatlar
const PLAN0 = {
  ck: [0.05, 0.375], ckW: [[0, 0.56], [1, 0.56]], ckD: 0.40, acik: 0, ic: 0.30, bk: 0.20, bs: [0.105, 0.366], kol: 0, kolW: 0.10,
  kb: [[0.398, 0], [0.412, 1], [0.60, 1], [0.6525, 0.5], [0.705, 0]], kbW: [[0.405, 0.80], [0.70, 0.56]], eg: 0.05, bom: 0.03, ust: null, kic: null, zin: 0.932,
  kap: 1, dam: 0, ckK: 2, otK: 0, pay: 0.14, don: {},
};
const DON0 = { winch: [0.60, 0.26], clutch: [0.40, -0.02], jibCar: [0.63, -0.45], trav: { z: 1.85, y: 'gv', h: 0.50 }, hal: [[0.36, 1.05], [-0.36, 1.05], [0.3, 2.6], [-0.38, 1.6]], kuyruk: [0.44, 1.01], back: 0 };
export const TASARIM = {
  // İMBAT: açık kıçlı spor tekne. Havuzluk direğe kadar uzanır, oturak yok (yan güvertede asılınır); önde alçak, yatık bir kabarık
  b55: { ck: [-0.02, 0.485], ckW: [[0, 0.74], [0.22, 0.84], [0.485, 0.70]], ckD: 0.36, acik: 1, ic: 0, kb: [[0.488, 0], [0.506, 1], [0.575, 1], [0.68, 0.62], [0.80, 0]], kbW: [[0.49, 0.58], [0.60, 0.46], [0.80, 0.10]], eg: 0.22, bom: 0.05, zin: 0.955, kap: 4, ckK: 4,
    don: { ray: 'yok', mandarSon: [[0.46, -0.05], [0.50, 0.30]], sarma: [[-0.93, 0.9, 0.03], [-0.90, 1.2, 0.01]], winch: [0.40, -0.40], clutch: [0.24, -0.46], jibCar: [0.80, -0.60], trav: { z: 1.62, y: 'ck', h: 0.46 }, hal: [[0.30, 0.55], [-0.30, 0.55], [0.4, 2.2], [-0.45, 1.3]], kuyruk: [0.5, 0.6], back: 0.55 } },
  // ESİNTİ: kontrplak küçük gezi teknesi; güverte kamarada bordadan bordaya yükselir, üstünde açılır tavan
  b65: { ck: [0.045, 0.372], ckW: [[0, 0.60], [1, 0.62]], ckD: 0.44, ic: 0.31, bk: 0.22, bs: [0.085, 0.363], kb: [[0.384, 0], [0.397, 1], [0.70, 0.96], [0.775, 0.55], [0.83, 0]], kbW: 'tam', eg: 0.05, bom: 0.05, ust: { s: [0.404, 0.548], w: 0.42, h: 0.13, eg: 0.05 }, pay: 0.075, zin: 0.935, kap: 5, dam: 5, ckK: 5,
    don: { mandarSon: [[0.66, 0.50], [0.52, 0.92]], sarma: [[-0.80, 1.0, 0.02], [-0.76, 1.4, 0]], winch: [0.72, 0.20], clutch: [0.56, -0.10], jibCar: [0.86, -0.55], hal: [[0.42, 1.05], [-0.42, 1.05], [0.42, 2.3], [-0.42, 1.8]], kuyruk: [0.44, 1.0] } },
  // MELTEM: eğitim sloopu
  b76: {},
  // POYRAZ: klasik; dar uzun ahşap kamara, dik yanlı, kıçında yüksekçe bir kademe; dar havuzluk, cilalı ahşap kolçak
  b86: { ck: [0.085, 0.352], ckW: [[0, 0.44], [0.352, 0.54]], ckD: 0.42, ic: 0.25, bk: 0.21, bs: [0.13, 0.343], kol: 0.03, kolW: 0.05, kb: [[0.366, 0], [0.373, 1], [0.725, 1], [0.739, 0]], kbW: [[0.37, 0.75], [0.56, 0.68], [0.739, 0.40]], eg: 0.016, bom: 0.06, ust: { s: [0.373, 0.472], w: 0.63, h: 0.09, eg: 0.02 }, kap: 2, dam: 1, ckK: 2, otK: 2, zin: 0.945,
    don: { vinc2: [0.44, 0.42], mandarSon: [[0.46, 0.68], [0.38, 1.10]], sarma: [[-0.74, 1.0, 0.03], [-0.70, 1.5, 0.02]], winch: [0.66, 0.92], clutch: [0.34, -0.12], jibCar: [0.98, -0.30], trav: { z: 2.93, y: 'dam', h: 0.40 }, hal: [[0.36, 1.15], [-0.36, 1.15], [0.3, 2.4], [-0.95, 0.7]], kuyruk: [0.40, 1.45] } },
  // KIBLE: modern aile teknesi; geniş havuzluk, kıçta kapalı duran yüzme platformu, öne uzun eğimle inen kamara
  b95: { ck: [0.022, 0.388], ckW: [[0, 0.70], [0.16, 0.74], [0.388, 0.68]], ckD: 0.40, ic: 0.38, bk: 0.21, bs: [0.135, 0.379], kol: 0.07, kolW: 0.13, kb: [[0.396, 0], [0.405, 1], [0.595, 1], [0.665, 0.64], [0.755, 0.30], [0.80, 0]], kbW: [[0.40, 0.84], [0.60, 0.72], [0.80, 0.42]], eg: 0.10, bom: 0.04, zin: 0.94, kap: 1, dam: 1, ckK: 2, otK: 2,
    don: { ray: 'enine', mandarSon: [[0.56, 0.50], [0.56, 0.95]], sarma: [[-0.96, 1.0, 0.02], [-0.86, 1.4, 0.01]], winch: [0.55, 0.36], clutch: [0.40, 0.10], jibCar: [0.50, -1.02], trav: { z: 0.10, y: 'dam', h: 0.40 }, hal: [[0.52, 1.0], [-0.52, 1.0], [0.52, 1.9], [-0.52, 1.6]], kuyruk: [0.55, 1.05], back: 0.62 } },
  // LODOS: kama kesitli alçak kamara, yatık yanlar; kıçı açık, çift simitli geniş havuzluk
  b104: { ck: [-0.02, 0.402], ckW: [[0, 0.76], [0.20, 0.80], [0.402, 0.64]], ckD: 0.36, acik: 1, ic: 0.40, bk: 0.19, bs: [0.225, 0.392], kb: [[0.408, 0], [0.418, 1.12], [0.565, 1], [0.70, 0.62], [0.80, 0]], kbW: [[0.41, 0.70], [0.565, 0.60], [0.80, 0.16]], eg: 0.26, bom: 0.045, zin: 0.945, kap: 1, dam: 1, ckK: 2, otK: 2,
    don: { vinc2: [0.42, 0.33], mandarSon: [[0.44, 0.52], [0.52, 0.90]], sarma: [[-0.95, 0.8, 0.02], [-0.92, 1.3, 0]], winch: [0.93, 0.98], clutch: [0.38, 0.16], jibCar: [0.62, -0.62], trav: { z: 2.02, y: 'ck', h: 0.60 }, hal: [[0.54, 0.95], [-0.54, 0.95], [0.3, 2.9], [-0.54, 1.5]], kuyruk: [0.56, 1.5], back: 0.80 } },
  // YILDIZ: güverte salonlu; çepeçevre camlı yüksek salon direğin önüne kadar, ardından alçak kamara; kolçaklı korunaklı havuzluk, basamaklı kıç
  b116: { ck: [0.110, 0.378], ckW: [[0, 0.56], [0.38, 0.60]], ckD: 0.40, ic: 0.30, bk: 0.20, bs: [0.185, 0.369], kol: 0.12, kolW: 0.15, kb: [[0.386, 0], [0.396, 1.10], [0.565, 1.0], [0.615, 0.97], [0.682, 0.36], [0.785, 0.30], [0.806, 0]], kbW: [[0.39, 0.80], [0.60, 0.68], [0.70, 0.56], [0.806, 0.36]], eg: 0.12, bom: 0.05, kic: { s: 0.088, y: [0.22, 0.43, 0.64] }, kap: 2, dam: 1, ckK: 2, otK: 2, zin: 0.94,
    don: { vinc2: [0.40, 0.42], mandarSon: [[0.44, 0.55], [0.44, 1.05]], sarma: [[-0.92, 1.2, 0.02], [-0.78, 1.7, 0.01]], winch: [0.725, 1.06], clutch: [0.36, 0.14], jibCar: [0.98, -0.30], trav: { z: 0.36, y: 'dam', h: 0.42 }, hal: [[0.44, 1.2], [-0.44, 1.2], [0.44, 1.9], [-0.44, 1.7]], kuyruk: [0.45, 1.6], back: 0.70 } },
  // SAMYELİ: iki ucu sivri açık deniz teknesi; parampet, uzun dar kamara, kıçında alçak kademe, küçük ve derin havuzluk
  b125: { ck: [0.140, 0.336], ckW: [[0, 0.42], [0.336, 0.48]], ckD: 0.44, ic: 0.22, bk: 0.21, bs: [0.172, 0.327], kol: 0.13, kolW: 0.11, kb: [[0.350, 0], [0.358, 1], [0.765, 0.94], [0.779, 0]], kbW: [[0.355, 0.70], [0.565, 0.62], [0.779, 0.38]], eg: 0.016, bom: 0.06, ust: { s: [0.359, 0.458], w: 0.56, h: 0.12, eg: 0.03 }, kap: 2, dam: 1, ckK: 2, otK: 2, pay: 0.20, zin: 0.945,
    don: { vinc2: [0.44, 0.52], mandarSon: [[0.44, 0.78], [0.33, 1.15]], sarma: [[-0.86, 1.0, 0.03], [-0.62, 1.7, 0.01]], winch: [0.585, 1.42], clutch: [0.30, -0.10], jibCar: [1.0, -0.20], trav: { z: 2.70, y: 'dam', h: 0.30 }, hal: [[0.34, 1.35], [-0.34, 1.35], [0.9, 0.4], [-0.9, 0.2]], kuyruk: [0.34, 1.85], back: 0 } },
  // KARAYEL: çıplak alüminyum keşif teknesi; köşeli yalın kamara, havuzluğun önünde sabit camlı siper, kıçta kemer ve basamak
  b137: { ck: [0.100, 0.372], ckW: [[0, 0.60], [0.372, 0.60]], ckD: 0.40, ic: 0.32, bk: 0.20, bs: [0.200, 0.364], kol: 0.10, kolW: 0.13, kb: [[0.378, 0], [0.386, 1.05], [0.565, 1], [0.70, 0.92], [0.728, 0]], kbW: [[0.38, 0.72], [0.565, 0.66], [0.728, 0.50]], eg: 0.08, bom: 0.02, kic: { s: 0.062, y: [0.24, 0.50] }, kap: 5, dam: 5, ckK: 5, otK: 2, zin: 0.945,
    don: { vinc2: [0.52, 0.34], mandarSon: [[0.50, 0.56], [0.46, 1.05]], sarma: [[-0.96, 1.0, 0.02], [-0.80, 1.6, 0.01]], winch: [0.755, 1.22], clutch: [0.52, -0.22], jibCar: [0.94, -0.38], trav: { z: 0.02, y: 'dam', h: 0.42 }, hal: [[0.46, 1.2], [-0.46, 1.2], [0.46, 1.8], [-0.46, 1.6]], kuyruk: [0.46, 1.7], back: 0.84 } },
  // BORA: düz güverte; kamara neredeyse yok, ince uzun cam; kıçta düz güverte ve bot garajı, çift simit, iki uzun oturak
  b152: { ck: [0.088, 0.362], ckW: [[0, 0.78], [0.362, 0.66]], ckD: 0.32, ic: 0.40, bk: 0.16, bs: [0.222, 0.354], kol: 0.045, kolW: 0.16, kb: [[0.366, 0], [0.392, 1.1], [0.565, 1], [0.69, 0.62], [0.83, 0]], kbW: [[0.37, 0.66], [0.565, 0.56], [0.83, 0.14]], eg: 0.36, bom: 0.03, zin: 0.955, kap: 2, dam: 2, ckK: 2, otK: 2,
    don: { vinc2: [0.36, 0.52], mandarSon: [[0.40, 0.68], [0.54, 0.95]], sarma: [[-1.0, 1.0, 0.02], [-0.90, 1.7, 0.01]], winch: [0.86, 1.32], clutch: [0.34, 0.30], jibCar: [0.72, -0.60], trav: { z: 2.02, y: 'ck', h: 0.62 }, hal: [[0.56, 1.1], [-0.56, 1.1], [0.56, 1.6], [-0.56, 1.4]], kuyruk: [0.58, 1.75], back: 0.86 } },
};
export const PLAN = {};
let cabinH = 0.36;
export function setPlan(id, h, k = [1, 1, 1]) {      // k: tekne eksen ölçekleri (kaporta gibi gerçek ölçülü parçalar için)
  for (const k in PLAN) delete PLAN[k];
  Object.assign(PLAN, PLAN0, TASARIM[id] || {}); PLAN.don = { ...DON0, ...PLAN.don }; PLAN.k = k; cabinH = h; bol = null; DK.kaporta.length = 0; return PLAN;
}
const egri = (P, s) => {      // noktalar arası; dik geçişler yumuşak köşeli
  if (s <= P[0][0]) return P[0][1];
  for (let i = 1; i < P.length; i++) if (s <= P[i][0]) { const a = P[i - 1], b = P[i], d = b[0] - a[0], t = (s - a[0]) / Math.max(1e-6, d); return a[1] + (b[1] - a[1]) * (d < 0.03 ? t * t * (3 - 2 * t) : t); }
  return P[P.length - 1][1];
};
// kabartıların o kesitteki değeri: ck havuzluk (0..1), cb kamara yüksekliği oranı, hw duvarın yeri, eg duvar eni, off güverteden fark
export function featureAt(s) {
  const P = PLAN, ck = (P.acik ? 1 : smoothstep(P.ck[0] - 0.005, P.ck[0] + 0.01, s)) * (1 - smoothstep(P.ck[1] - 0.010, P.ck[1] + 0.005, s)), kb0 = P.kb[0][0], kb1 = P.kb[P.kb.length - 1][0], cb = s > kb0 && s < kb1 ? egri(P.kb, s) : 0;
  const b = halfBeam(s), kw = P.kbW === 'tam' ? b - P.pay : egri(P.kbW, s), cw = egri(P.ckW, s), k = smoothstep(P.ck[1], kb0 + 0.004, s), hw = Math.min(lerp(cw, kw, k), Math.max(0.05, b - (P.acik && k < 0.5 ? 0.10 : P.pay)));
  return { ck, cb, hw, eg: lerp(0.05, P.eg, k), off: cb * cabinH - ck * P.ckD };
}
// damın ikinci kademesi (açılır tavan, kıç kademesi)
const ustAt = (s) => { const u = PLAN.ust; return u ? smoothstep(u.s[0] - 0.003, u.s[0] + 0.005, s) * (1 - smoothstep(u.s[1] - 0.008, u.s[1] + 0.008, s)) : 0; };
export const kademeler = () => PLAN.kic ? PLAN.kic.y : [];
export function deckY(s, x) {
  const P = PLAN, b = Math.max(halfBeam(s), 1e-3), f = featureAt(s), ax = Math.abs(x);
  let y = sheerY(s) + 0.07 * (b / HULL.bMax) * (1 - Math.min(1, (ax / b) * (ax / b)));
  const wall = 1 - smoothstep(f.hw - 0.1 * f.eg, f.hw + 0.9 * f.eg, ax);
  y += f.off * wall;
  if (f.cb > 0) {
    y += P.bom * Math.min(1, f.cb) * wall * (1 - Math.min(1, (ax / f.hw) * (ax / f.hw)));
    const u = ustAt(s); if (u > 0) y += P.ust.h * u * (1 - smoothstep(P.ust.w - 0.1 * P.ust.eg, P.ust.w + 0.9 * P.ust.eg, ax));
  }
  if (f.ck > 0) {
    if (P.ic && ax < f.hw + 0.02) y += f.ck * P.bk * smoothstep(P.ic - 0.008, P.ic + 0.008, ax) * smoothstep(P.bs[0] - 0.006, P.bs[0] + 0.006, s) * (1 - smoothstep(P.bs[1] - 0.001, P.bs[1] + 0.003, s));
    if (P.kol) y += P.kol * f.ck * (1 - smoothstep(f.hw + 0.03 + P.kolW, f.hw + 0.12 + P.kolW, ax)) * smoothstep(f.hw - 0.02, f.hw + 0.03, ax) * smoothstep(P.ck[0] + 0.005, P.ck[0] + 0.045, s);
  }
  if (P.kic && s < P.kic.s) {      // kıç basamakları: iki yanda borda duvarı kalır
    const n = P.kic.y.length, t = s / P.kic.s * n, i = Math.min(n - 1, Math.floor(t)), h = i < n - 1 ? lerp(P.kic.y[i], P.kic.y[i + 1], smoothstep(0.88, 1.0, t - i)) : P.kic.y[i];
    y = lerp(y, h, (1 - smoothstep(0.965, 1.0, s / P.kic.s)) * (1 - smoothstep(b - 0.13, b - 0.075, ax)));
  }
  return y;
}
// ağın satırları: kabartı kenarlarında sık
export function satirlar() {
  const P = PLAN, R = new Set([0.0005]), ek = (s) => R.add(+s.toFixed(4)), sik = (c, w, n) => { for (let i = 0; i <= n; i++) ek(c - w + 2 * w * i / n); };
  for (let s = 0; s <= 0.9801; s += 0.02) ek(s);
  for (let i = 0; i <= 6; i++) ek(0.93 + 0.055 * i / 6);
  if (!P.acik) sik(P.ck[0] + 0.0025, 0.0125, 7);
  sik(P.ck[1] - 0.0025, 0.0125, 7);
  for (let i = 0; i < P.kb.length; i++) { const a = P.kb[i][0]; ek(a); if (i) { const n = P.kb[i][0] - P.kb[i - 1][0] < 0.03 ? 6 : 4; for (let k = 1; k < n; k++) ek(lerp(P.kb[i - 1][0], a, k / n)); } }
  if (P.ic) { sik(P.bs[0], 0.008, 5); sik(P.bs[1] + 0.001, 0.004, 4); }
  if (P.kol) for (let i = 0; i <= 4; i++) ek(P.ck[0] + 0.005 + 0.01 * i);
  if (P.ust) { sik(P.ust.s[0] + 0.001, 0.006, 5); sik(P.ust.s[1], 0.010, 6); }
  if (P.kic) { const n = P.kic.y.length, w = P.kic.s / n; for (let i = 1; i <= n; i++) for (const t of i < n ? [-0.125, -0.09, -0.06, -0.03, -0.001, 0.02] : [-0.11, -0.08, -0.05, -0.02, 0.001, 0.02]) ek(w * (i + t)); }
  return [...R].filter((s) => s > 0 && s <= 0.9851).sort((a, b) => a - b);
}
// ağın sütunları (sancak yarısı, bordadan ortaya); sayısı her satırda aynıdır
export function sutunlar(s) {
  const P = PLAN, b = halfBeam(s), f = featureAt(s), d0 = Math.min(f.hw + 0.9 * f.eg + 0.005, b), d1 = f.hw - 0.1 * f.eg - 0.005, X = [b];
  if (P.kic && s < P.kic.s + 0.002) { for (const x of [b - 0.03, b - 0.07, b - 0.085, b - 0.10, b - 0.115, b - 0.135]) X.push(Math.max(0.02, x)); while (X.length < 15) X.push(X[X.length - 1] * 0.72); X[14] = 0; return X; }
  if (f.ck > 0.02 && P.kol) { const u = f.hw + 0.03 + P.kolW; for (const x of [u + 0.095, u + 0.045, u - 0.005, f.hw + 0.05]) X.push(Math.min(Math.max(x, d0), b - 0.001)); } else for (const t of [0.3, 0.6, 0.8, 0.92]) X.push(lerp(b, d0, t));
  for (const t of [0, 0.25, 0.5, 0.75, 1]) X.push(lerp(d0, d1, t));
  const u = ustAt(s), ot = f.ck > 0.02 && P.ic, q = ot ? P.ic : u > 0 ? P.ust.w + 0.4 * P.ust.eg : f.hw * 0.52, w = ot ? 0.010 : u > 0 ? 0.55 * P.ust.eg : 0.08;
  X.push(Math.max(lerp(d1, q, 0.5), Math.min(q + w, d1))); X.push(Math.min(q + w, d1)); X.push(Math.min(q - w, d1 * 0.98)); X.push(Math.min(q - w, d1 * 0.98) * 0.5); X.push(0); return X;
}

// ---- kaplama planı, gerçek kalıp güvertedeki gibi: kaymaz panolar düz jelkot paylarla ayrılır, köşeleri yuvarlaktır; kaporta, vinç, direk ve
// koç boynuzu çevresi düzdür; ambar kapaklarının ve zincirliğin derzi görünür. 0 jelkot, 1 kaymaz, 2 tik, 3 derz, 4 koyu sünger, 5 gri kaymaz ----
export const DK = { kaporta: [] };      // [x, z, yarı en, yarı boy]: donanım yerleştirilirken doldurulur
let bol = null;
const pano = (u, v, r) => { if (u <= 0 || v <= 0) return false; if (u >= r || v >= r) return true; const a = r - u, b = r - v; return a * a + b * b < r * r; };
const kutu = (dx, dz, hx, hz, r) => { const qx = Math.abs(dx) - hx + r, qz = Math.abs(dz) - hz + r; return Math.hypot(Math.max(qx, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qz), 0) - r; };      // yuvarlak köşeli dikdörtgene uzaklık
const arada = (z, zs, g) => { let m = 9; for (let i = 0; i + 1 < zs.length; i++) if (z < zs[i] && z > zs[i + 1]) m = Math.min(zs[i] - z, z - zs[i + 1]) - g; return m === 9 ? -1 : m; };      // panolar arası düz pay
function satirKur(z) {
  const P = PLAN; if (!bol) { const a = P.kb[P.kb.length - 1][0], k0 = P.kb[1][0], Z = (L) => L.map((q) => zOfS(q)); bol = { yan: Z([0.05, 0.150, 0.262, P.ck[1], 0.49, 0.60, a]), on: Z([a + 0.004, (a + P.zin) / 2, P.zin - 0.004]), ust: Z([k0 + 0.004, 0.50, 0.60, a - 0.012]) }; }
  SR.z = z; SR.s = sOfZ(z); SR.b = halfBeam(SR.s); SR.f = featureAt(SR.s); SR.yan = arada(z, bol.yan, 0.018); SR.on = arada(z, bol.on, 0.02); SR.ust = arada(z, bol.ust, P.dam ? 0.014 : 0.012); SR.kap = DK.kaporta.filter((k) => Math.abs(z - k[1]) < k[3] + 0.12);
}
// aynı satırda (aynı z) değişmeyen her şey bir kez hesaplanır: doku satır satır doldurulur
const SR = { z: NaN, s: 0, b: 0, f: null, yan: 0, on: 0, ust: 0, kap: [] };
export function deckRegion(x, z) {
  const P = PLAN; if (z !== SR.z || !bol) satirKur(z);
  const s = SR.s, ax = Math.abs(x), b = SR.b, f = SR.f, kap = P.kap, D = P.don; if (s < 0.004 || s > 0.995) return P.acik || P.kic ? P.ckK : 0;
  const dis = b - 0.075 - ax;                                          // küpeşte dibindeki düz pay
  if (P.kic && s < P.kic.s) { const n = P.kic.y.length, t = s / P.kic.s * n; return ax < b - 0.155 && t - Math.floor(t) < 0.84 && t - Math.floor(t) > 0.05 ? P.ckK : 0; }
  if (s > P.zin) { const e = Math.abs(dis - 0.045); return (s < 0.982 && dis > 0.041 && (e < 0.004 || Math.abs(z - zOfS(P.zin + 0.004)) < 0.004)) ? 3 : kap === 2 && dis > 0.045 ? 2 : 0; }      // zincirlik kapağı
  if (f.ck > 0.02 && ax < f.hw + 0.02 && (s > P.ck[1] - 0.0112 || (!P.acik && s < P.ck[0] + 0.0112))) return 0;      // havuzluğun baş ve kıç duvarı düz jelkottur
  if (f.ck > 0.5 && ax < f.hw - 0.025) {
    if (P.ic && s > P.bs[0] - 0.008 && s < P.bs[1]) {
      if (Math.abs(ax - P.ic) < 0.020) return 0;
      if (ax > P.ic) return s > P.bs[0] + 0.008 && ax < f.hw - 0.045 ? (P.otK || (Math.abs(z - zOfS((P.bs[0] + P.bs[1]) / 2)) < 0.004 ? 3 : 0)) : 0;      // oturak
    }
    return P.ckK === 4 && Math.abs(ax - 0.30) < 0.008 ? 0 : P.ckK;
  }
  if (!P.acik && !P.kic && s < P.ck[0] - 0.004) return pano(Math.min(dis, zOfS(0.006) - z, z - zOfS(P.ck[0] - 0.006)), kap === 2 ? 1 : ax - 0.014, 0.05) ? kap : 0;      // kıç güverte
  for (const k of SR.kap) if (kutu(x - k[0], z - k[1], k[2] + 0.045, k[3] + 0.045, 0.05) < 0) return 0;
  if (f.cb > 0.03 && ax < f.hw + 0.9 * f.eg) {
    if (Math.hypot(ax, z - zOfS(0.565)) < 0.12) return 0; for (const q of [D.winch, D.clutch]) if (Math.hypot(ax - q[0], z - q[1]) < 0.10) return 0;
    if (P.ust && s > P.ust.s[0] - 0.01 && s < P.ust.s[1] + 0.012 && Math.abs(ax - P.ust.w - 0.02) < 0.05) return 0;
    if (P.kbW === 'tam' && ax > f.hw - 0.09) return 0;
    if (P.dam === 2) return ax < f.hw - 0.08 ? 2 : 0;
    return P.dam && pano(f.hw - 0.10 * f.eg - 0.05 - ax, SR.ust, 0.05) ? P.dam : P.dam ? 0 : pano(f.hw - 0.075 - ax, SR.ust, 0.05) ? 1 : 0;
  }
  const kd = P.kol && f.ck > 0.5 ? 0.13 + P.kolW : 0.085;
  if (s < P.kb[P.kb.length - 1][0]) {
    const ic = ax - (f.hw + kd); if (ic <= 0) return 0;
    if (kap !== 2 && !P.acik && s > 0.075 && s < 0.355 && b - f.hw - kd > 0.26) { const c = (f.hw + kd - 0.08 + b) / 2 + 0.01, d = kutu(ax - c, z - zOfS(0.215), (b - f.hw - kd + 0.08) / 2 - 0.12, 0.78, 0.05); if (Math.abs(d) < 0.0042) return 3; if (Math.abs(d) < 0.022) return 0; }      // yan ambar kapağı
    return pano(Math.min(ic, dis), kap === 2 ? 1 : SR.yan, 0.05) ? kap : 0;
  }
  return pano(Math.min(dis, kap === 2 ? 1 : ax - 0.014), kap === 2 ? 1 : SR.on, 0.05) ? kap : 0;
}

// ---- yüzey üstünde nokta ve dik doğrultu: camlar, kapaklar, çizgiler güverteye ve kamara duvarına buradan oturur ----
export function duvarNokta(s, h, sg, out) {      // h: 0 duvar dibi .. 1 dam kenarı
  const f = featureAt(s), q = clamp(1 - h, 0, 1), t = 0.5 - Math.sin(Math.asin(1 - 2 * q) / 3), ax = lerp(f.hw - 0.1 * f.eg, f.hw + 0.9 * f.eg, t);
  out[0] = sg * ax; out[1] = deckY(s, ax); out[2] = zOfS(s); return out;
}
const _a = [0, 0, 0], _b = [0, 0, 0], _c = [0, 0, 0], _d = [0, 0, 0];
const dik = (n) => { const ux = _b[0] - _a[0], uy = _b[1] - _a[1], uz = _b[2] - _a[2], vx = _d[0] - _c[0], vy = _d[1] - _c[1], vz = _d[2] - _c[2]; n[0] = uy * vz - uz * vy; n[1] = uz * vx - ux * vz; n[2] = ux * vy - uy * vx; const l = Math.hypot(n[0], n[1], n[2]) || 1; n[0] /= l; n[1] /= l; n[2] /= l; return n; };
export function duvarDik(s, h, sg, n) { const e = 0.05, ds = 0.002; duvarNokta(s - ds, h, sg, _a); duvarNokta(s + ds, h, sg, _b); duvarNokta(s, Math.max(0.02, h - e), sg, _c); duvarNokta(s, Math.min(0.98, h + e), sg, _d); dik(n); if (n[0] * sg < 0) { n[0] = -n[0]; n[1] = -n[1]; n[2] = -n[2]; } return n; }
export function yuzeyDik(s, x, n) { const e = 0.004, ds = 0.0008; const P = (o, a, b) => { o[0] = b; o[1] = deckY(a, b); o[2] = zOfS(a); }; P(_a, s - ds, x); P(_b, s + ds, x); P(_c, s, x - e); P(_d, s, x + e); dik(n); if (n[1] < 0) { n[0] = -n[0]; n[1] = -n[1]; n[2] = -n[2]; } return n; }
