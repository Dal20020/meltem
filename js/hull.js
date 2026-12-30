// Gövde formu: tek tanım, iki kullanım. JS tarafı tekne ağını (mesh) üretir; GLSL tarafı
// su gölgelendiricisinde teknenin içindeki suyu ayıklar ve su altındaki karinayı ışın yürüterek bulur.
// Tekne eksenleri: x sancak, y yukarı (0 = su hattı), z kıç. s: 0 kıç aynalık .. 1 baş bodoslama.

export const HULL = { zStern: 3.55, len: 7.6, bMax: 1.27, s0: 0.42, sm: 0.46, draft: 0.44 };
const sstep = (a, b, x) => { const t = Math.min(Math.max((x - a) / (b - a), 0), 1); return t * t * (3 - 2 * t); };

export const zOfS = (s) => HULL.zStern - HULL.len * s;
export const sOfZ = (z) => (HULL.zStern - z) / HULL.len;
export function sheerY(s) { return 0.80 + 0.24 * s * s * s + 0.06 * (1 - s) * (1 - s); }
export function halfBeam(s) {
  if (s >= HULL.s0) { const x = (s - HULL.s0) / (1 - HULL.s0); return HULL.bMax * (1 - Math.pow(x, 1.9)); }
  const x = (HULL.s0 - s) / HULL.s0; return HULL.bMax * (1 - 0.26 * x * x);
}
export function keelY(s) {
  if (s < HULL.sm) { const x = (HULL.sm - s) / HULL.sm; return -HULL.draft + (HULL.draft + 0.10) * Math.pow(x, 1.7); }
  const x = (s - HULL.sm) / (1 - HULL.sm); return -HULL.draft + (1.04 + HULL.draft) * Math.pow(x, 6.0);
}
export function sectionN(s) { return 2.9 - 0.2 * sstep(0, 0.45, s) - 1.35 * sstep(0.55, 1.0, s); }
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

export const HULL_GLSL = /* glsl */`
float hullSheer(float s) { return 0.80 + 0.24 * s * s * s + 0.06 * (1.0 - s) * (1.0 - s); }
float hullBeam(float s) {
  if (s >= 0.42) { float x = (s - 0.42) / 0.58; return 1.27 * (1.0 - pow(x, 1.9)); }
  float x = (0.42 - s) / 0.42; return 1.27 * (1.0 - 0.26 * x * x);
}
float hullKeel(float s) {
  if (s < 0.46) { float x = (0.46 - s) / 0.46; return -0.44 + 0.54 * pow(x, 1.7); }
  float x = (s - 0.46) / 0.54; return -0.44 + 1.48 * pow(x, 6.0);
}
float hullHalfWidth(float s, float y) {
  if (s <= 0.002 || s >= 0.998) return -1.0;
  float yk = hullKeel(s), ys = hullSheer(s);
  if (y < yk) return -1.0;
  float n = 2.9 - 0.2 * smoothstep(0.0, 0.45, s) - 1.35 * smoothstep(0.55, 1.0, s);
  float e = 2.0 / n;
  float yn = clamp((y - yk) / (ys - yk), 0.0, 1.0);
  float c = pow(1.0 - yn, 1.0 / e);
  return hullBeam(s) * pow(max(1.0 - c * c, 0.0), 0.5 * e);
}
`;
