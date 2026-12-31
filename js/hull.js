// Gövde formu: tek tanım, iki kullanım. JS tarafı tekne ağını (mesh) üretir; GLSL tarafı
// su gölgelendiricisinde teknenin içindeki suyu ayıklar ve su altındaki karinayı ışın yürüterek bulur.
// Tekne eksenleri: x sancak, y yukarı (0 = su hattı), z kıç. s: 0 kıç aynalık .. 1 baş bodoslama.

// Form parametreleri tekneden tekneye değişir (setHullForm). Hepsi 7,6 m'lik model ölçüsündedir; tekne dünyaya ölçeklenerek yerleşir.
//   s0: en geniş yerin konumu · ta: kıça doğru daralma (0 = kıç en geniş yer kadar) · tb: daralmanın üssü (büyük = dolgun başlar, uçta toplanır: sivri kıç) · pb: başın dolgunluğu (büyük = dolgun)
//   kb: baş bodoslamanın dikliği (büyük = dik baş, küçük = uzun bodoslama) · ks: kıç aynalığın su üstündeki yüksekliği
//   n0, nA, nF: kesit üssü kıçta n0, ortada n0 - nA, başta n0 - nA - nF (büyük = köşeli sintine, küçük = V kesit)
//   ka: kıç omurga hattının üssü (küçük = uzun kıç bodoslama) · draft: karinanın (salmasız gövdenin) su çekimi
//   shB, shS: küpeşte hattının başa ve kıça doğru yükselmesi (klasik teknede belirgin, modern teknede düze yakın)
import { uni } from './lib.js';
const FORM0 = { s0: 0.42, ta: 0.26, pb: 1.9, kb: 6.0, ks: 0.10, ka: 1.7, n0: 2.9, nA: 0.2, nF: 1.35, draft: 0.44, shB: 0.24, shS: 0.06, tb: 2 };
export const HULL = { zStern: 3.55, len: 7.6, bMax: 1.27, sm: 0.46, ...FORM0 };
const hf0 = uni('uHf0', new Float32Array(4)), hf1 = uni('uHf1', new Float32Array(4)), hf2 = uni('uHf2', new Float32Array(4)), hf3 = uni('uHf3', new Float32Array(4));
export const HULL_UNIS = ['uHf0', 'uHf1', 'uHf2', 'uHf3'];
export function setHullForm(f) {
  Object.assign(HULL, FORM0, f || {});
  hf0.value.set([HULL.s0, HULL.ta, HULL.pb, HULL.kb]); hf1.value.set([HULL.ks, HULL.n0, HULL.nA, HULL.nF]); hf2.value.set([HULL.draft, HULL.ka, HULL.shB, HULL.shS]); hf3.value.set([HULL.tb, 0, 0, 0]);
}
setHullForm(null);
const sstep = (a, b, x) => { const t = Math.min(Math.max((x - a) / (b - a), 0), 1); return t * t * (3 - 2 * t); };

export const zOfS = (s) => HULL.zStern - HULL.len * s;
export const sOfZ = (z) => (HULL.zStern - z) / HULL.len;
export function sheerY(s) { return 0.80 + HULL.shB * s * s * s + HULL.shS * (1 - s) * (1 - s); }
export function halfBeam(s) {
  if (s >= HULL.s0) { const x = (s - HULL.s0) / (1 - HULL.s0); return HULL.bMax * (1 - Math.pow(x, HULL.pb)); }
  const x = (HULL.s0 - s) / HULL.s0; return HULL.bMax * (1 - HULL.ta * Math.pow(x, HULL.tb));
}
export function keelY(s) {
  if (s < HULL.sm) { const x = (HULL.sm - s) / HULL.sm; return -HULL.draft + (HULL.draft + HULL.ks) * Math.pow(x, HULL.ka); }
  const x = (s - HULL.sm) / (1 - HULL.sm); return -HULL.draft + (0.80 + HULL.shB + HULL.draft) * Math.pow(x, HULL.kb);
}
export function sectionN(s) { return HULL.n0 - HULL.nA * sstep(0, 0.45, s) - HULL.nF * sstep(0.55, 1.0, s); }
// kesit: t 0 (omurga hattı) .. 1 (küpeşte) -> [yarı genişlik, yükseklik]
export function sectionPoint(s, t, out) {
  const e = 2 / sectionN(s), th = t * Math.PI / 2, yk = keelY(s), ys = sheerY(s);
  out[0] = halfBeam(s) * Math.pow(Math.sin(th), e);
  out[1] = yk + (ys - yk) * (1 - Math.pow(Math.cos(th), e));
  return out;
}
export function hullHalfWidth(s, y) {
  if (s <= 0 || s >= 1) return -1;
  const yk = keelY(s), ys = sheerY(s);
  if (y < yk) return -1;
  const e = 2 / sectionN(s), yn = Math.min(Math.max((y - yk) / (ys - yk), 0), 1), c = Math.pow(1 - yn, 1 / e);
  return halfBeam(s) * Math.pow(Math.max(1 - c * c, 0), 0.5 * e);
}

// Su altında kalan hacim (model ölçüsünde, m³): teknenin ağırlığına göre karina derinliğini seçmek için.
export function hullVolume() {
  let V = 0; const N = 80, M = 40;
  for (let i = 0; i < N; i++) {
    const s = (i + 0.5) / N, yk = keelY(s); if (yk >= 0) continue;
    let A = 0; for (let j = 0; j < M; j++) { const y = yk * (1 - (j + 0.5) / M); A += Math.max(0, hullHalfWidth(s, y)); }
    V += 2 * A * (-yk / M) * (HULL.len / N);
  }
  return V;
}
// Hidrostatik (model ölçüsünde): su altı hacmi, hacim merkezinin derinliği (zB, eksi), su hattı alanının enine atalet momenti (iwp).
// Denge hesabı bunlardan çıkar: BM = iwp / hacim; geniş su hattı biçim dengesi verir, dar gövde ağırlığına (safrasına) güvenir.
export function hullHydro() {
  let V = 0, Mz = 0, I = 0, A = 0; const N = 120, M = 40, dz = HULL.len / N;
  for (let i = 0; i < N; i++) {
    const s = (i + 0.5) / N, yk = keelY(s); if (yk >= 0) continue;
    const dy = -yk / M; let a = 0, m = 0;
    for (let j = 0; j < M; j++) { const y = yk * (1 - (j + 0.5) / M), w = Math.max(0, hullHalfWidth(s, y)); a += 2 * w * dy; m += 2 * w * dy * y; }
    V += a * dz; Mz += m * dz;
    const w0 = Math.max(0, hullHalfWidth(s, 0)); I += (2 / 3) * w0 * w0 * w0 * dz; A += 2 * w0 * dz;
  }
  return { vol: V, zB: V > 0 ? Mz / V : 0, iwp: I, awp: A };
}
// Su hattı boyu ve su hattındaki en büyük genişlik (model ölçüsünde)
export function hullWaterline() {
  let s0 = 1, s1 = 0, b = 0;
  for (let i = 0; i <= 400; i++) { const s = i / 400; if (keelY(s) < 0) { s0 = Math.min(s0, s); s1 = Math.max(s1, s); b = Math.max(b, hullHalfWidth(Math.min(Math.max(s, 0.001), 0.999), 0)); } }
  return { lwl: (s1 - s0) * HULL.len, bwl: 2 * b };
}

export const HULL_GLSL = /* glsl */`
uniform vec4 uHf0, uHf1, uHf2, uHf3;      // gövde formu (hull.js setHullForm)
float hullSheer(float s) { return 0.80 + uHf2.z * s * s * s + uHf2.w * (1.0 - s) * (1.0 - s); }
float hullBeam(float s) {
  float s0 = uHf0.x;
  if (s >= s0) { float x = (s - s0) / (1.0 - s0); return 1.27 * (1.0 - pow(max(x, 1e-5), uHf0.z)); }
  float x = (s0 - s) / s0; return 1.27 * (1.0 - uHf0.y * pow(max(x, 1e-5), uHf3.x));
}
float hullKeel(float s) {
  float d = uHf2.x;
  if (s < 0.46) { float x = (0.46 - s) / 0.46; return -d + (d + uHf1.x) * pow(max(x, 1e-5), uHf2.y); }
  float x = (s - 0.46) / 0.54; return -d + (0.80 + uHf2.z + d) * pow(max(x, 1e-5), uHf0.w);
}
float hullHalfWidth(float s, float y) {
  if (s <= 0.002 || s >= 0.998) return -1.0;
  float yk = hullKeel(s), ys = hullSheer(s);
  if (y < yk) return -1.0;
  float n = uHf1.y - uHf1.z * smoothstep(0.0, 0.45, s) - uHf1.w * smoothstep(0.55, 1.0, s);
  float e = 2.0 / n;
  float yn = clamp((y - yk) / (ys - yk), 0.0, 1.0);
  float c = pow(1.0 - yn, 1.0 / e);
  return hullBeam(s) * pow(max(1.0 - c * c, 0.0), 0.5 * e);
}
`;
