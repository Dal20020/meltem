// Sokak ve rıhtım yaşamı: sokak lambaları, park etmiş arabalar (Hydra'da yok: adada araba yasaktır), kahve masaları ve şemsiyeler, banklar, saksılar,
// yürüyen ve oturan insanlar; rıhtıma kıçtan bağlı yelkenliler, balıkçı kayıkları. Hepsi az üçgenli, burada tasarlanmış biçimlerdir ve tek çizimde
// çok örnek olarak basılır. Yerleri sokak planından çıkar (js/kasaba.js): lamba yol boyunca, araba asfalt kenarında, masa rıhtım cephesinde,
// tekneler rıhtımın deniz yanında. Yalnız kameranın yakınındakiler çizilir.
import { THREE, U, pick, clamp, lerp } from './lib.js';
import { CLOUD_SHADOW, OCC_SHADOW } from './prims.js';
import { limanAg, BORDA_V } from './yelkenliler.js';
import { BOATS } from './boats.js';
import { PARCA, YERLER } from './mendirek.js';
import { loadBin, loadTexture } from './assets.js';
import { arabaVapuru } from './gemibicim.js';      // (karşılıklı bağ: orası buradan yalnız Bicim'i alır, ikisi de çalışırken kullanılır)

const h2 = (i, j, k) => { let h = Math.imul(i, 374761393) + Math.imul(j, 668265263) + Math.imul(k, 1442695041); h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16; return (h >>> 0) / 4294967296; };
// malzeme: 0 mat, 1 örnek rengi (boya), 2 cam, 3 lamba camı, 4 örnek rengi (kumaş), 5 metal, 6 ikinci örnek rengi (şerit)
export class Bicim {
  constructor() { this.p = []; this.n = []; this.c = []; }
  uc(a, b, c, r, m) { const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2]; let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const l = Math.hypot(nx, ny, nz) || 1; for (const v of [a, b, c]) { this.p.push(v[0], v[1], v[2]); this.n.push(nx / l, ny / l, nz / l); this.c.push(r[0], r[1], r[2], m); } }
  dort(a, b, c, d, r, m = 0) { this.uc(a, b, c, r, m); this.uc(a, c, d, r, m); return this; }
  // kutu: merkez x, taban y, merkez z
  kutu(x, y, z, w, h, d, r, m = 0, ust = 1) { const X = w / 2, Z = d / 2, U = X * ust, V = Z * ust, A = [[x - X, y, z - Z], [x + X, y, z - Z], [x + X, y, z + Z], [x - X, y, z + Z]], B = [[x - U, y + h, z - V], [x + U, y + h, z - V], [x + U, y + h, z + V], [x - U, y + h, z + V]]; for (let k = 0; k < 4; k++) { const j = (k + 1) % 4; this.dort(A[j], A[k], B[k], B[j], r, m); } this.dort(B[3], B[2], B[1], B[0], r, m); return this; }
  boru(x0, y0, z0, x1, y1, z1, r0, r1, seg, r, m = 0) { const d = new THREE.Vector3(x1 - x0, y1 - y0, z1 - z0).normalize(), a = new THREE.Vector3(Math.abs(d.y) > 0.9 ? 1 : 0, Math.abs(d.y) > 0.9 ? 0 : 1, 0).cross(d).normalize(), b = d.clone().cross(a), P = (k, x, y, z, R) => { const t = k / seg * 6.28318, c = Math.cos(t) * R, s = Math.sin(t) * R; return [x + a.x * c + b.x * s, y + a.y * c + b.y * s, z + a.z * c + b.z * s]; }; for (let k = 0; k < seg; k++) this.dort(P(k, x0, y0, z0, r0), P(k + 1, x0, y0, z0, r0), P(k + 1, x1, y1, z1, r1), P(k, x1, y1, z1, r1), r, m); return this; }
  // üç köşesi ayrı diklikli üçgen: eğri yüzeyler köşeli görünmez
  ucN(a, b, c, na, nb, nc, r, m) { for (const [v, n] of [[a, na], [b, nb], [c, nc]]) { this.p.push(v[0], v[1], v[2]); this.n.push(n[0], n[1], n[2]); this.c.push(r[0], r[1], r[2], m); } }
  // kesitlerden gövde: K = [[z, [[x, y], ...]], ...]; her kesit aynı sayıda nokta (sancak yarısı aynalanır). Diklikler komşu noktalardan yumuşatılır
  govde(K, renk) {
    const P = K.map(([z, A]) => A.map((q) => [q[0], q[1], q[2] === undefined ? z : q[2]])), I = P.length - 1, J = P[0].length - 1, N = P.map((R, i) => R.map((_, j) => {
      const a = P[Math.max(0, i - 1)][j], b = P[Math.min(I, i + 1)][j], c = P[i][Math.max(0, j - 1)], e = P[i][Math.min(J, j + 1)], ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = e[0] - c[0], vy = e[1] - c[1], vz = e[2] - c[2]; let n = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx]; const l = Math.hypot(...n); if (l < 1e-9) return [0, 1, 0]; n = n.map((q) => q / l); return n; }));
    for (let i = 0; i < I; i++) for (let j = 0; j < J; j++) { const [r, m] = renk(j, i), a = P[i][j], b = P[i + 1][j], c = P[i + 1][j + 1], e = P[i][j + 1], na = N[i][j], nb = N[i + 1][j], nc = N[i + 1][j + 1], ne = N[i][j + 1], x = (q) => [-q[0], q[1], q[2]];
      this.ucN(a, b, c, na, nb, nc, r, m); this.ucN(a, c, e, na, nc, ne, r, m); this.ucN(x(e), x(c), x(b), x(ne), x(nc), x(nb), r, m); this.ucN(x(e), x(b), x(a), x(ne), x(nb), x(na), r, m); }
    return this;
  }
  geo() { const g = { p: new Float32Array(this.p), n: new Float32Array(this.n), c: new Float32Array(this.c) }; return g; }
}
const SIYAH = [0.035, 0.036, 0.038], DEMIR = [0.06, 0.065, 0.07], AHSAP = [0.27, 0.165, 0.085], BEYAZ = [0.76, 0.75, 0.72], CELIK = [0.42, 0.43, 0.44];

function lamba() { const b = new Bicim(); b.boru(0, 0, 0, 0, 0.5, 0, 0.11, 0.07, 6, DEMIR); b.boru(0, 0.5, 0, 0, 3.7, 0, 0.05, 0.035, 6, DEMIR); b.kutu(0, 3.7, 0, 0.26, 0.06, 0.26, DEMIR); b.kutu(0, 3.76, 0, 0.20, 0.34, 0.20, [0.9, 0.85, 0.7], 3, 1.45); b.kutu(0, 4.10, 0, 0.36, 0.14, 0.36, DEMIR, 0, 0.2); return b.geo(); }
function araba() {
  // beş kapılı küçük araba: kesitlerden geçen yumuşak gövde (burun −z), yatık camlar, çamurluk boşluğu, lastik ve jant, farlar
  // [z, alt, yarı en, omuz yüksekliği, cam dibi yarı eni, tavan yarı eni, tavan (ya da kaput) yüksekliği]
  const b = new Bicim(), S = [[-2.01, 0.40, 0.50, 0.58, 0.46, 0.34, 0.60], [-1.95, 0.30, 0.72, 0.66, 0.66, 0.50, 0.69], [-1.78, 0.24, 0.82, 0.76, 0.74, 0.58, 0.81], [-1.40, 0.22, 0.86, 0.85, 0.77, 0.60, 0.91], [-0.98, 0.22, 0.865, 0.90, 0.78, 0.62, 0.98], [-0.62, 0.22, 0.865, 0.92, 0.79, 0.66, 1.22], [-0.24, 0.22, 0.865, 0.93, 0.80, 0.66, 1.415], [0.30, 0.22, 0.865, 0.94, 0.80, 0.66, 1.475], [0.90, 0.22, 0.865, 0.95, 0.79, 0.65, 1.46], [1.34, 0.23, 0.86, 0.96, 0.78, 0.62, 1.38], [1.70, 0.25, 0.84, 0.95, 0.75, 0.60, 1.08], [1.90, 0.30, 0.78, 0.88, 0.68, 0.54, 0.95], [1.99, 0.42, 0.60, 0.72, 0.52, 0.40, 0.75]];
  const K = S.map(([z, a, w, o, g, t, u]) => [z, [[0, a], [w * 0.88, a], [w * 0.985, a + 0.10], [w, a + (o - a) * 0.55], [w * 0.975, o], [g, o + Math.min(0.025, (u - o) * 0.3)], [lerp(g, t, 0.86), o + (u - o) * 0.84], [t * 0.80, u - 0.012], [0, u + 0.012]]]).map(([z, A]) => [z, A.slice().reverse()]);
  // sıra tavandan tabana: 0-1 tavan, 2 yan cam, 3 omuz, 4-5 kapı, 6-7 alt
  b.govde(K, (j, i) => (j === 2 && i >= 4 && i <= 9) || (j <= 2 && (i === 4 || i === 5 || i === 9 || i === 10)) ? [SIYAH, 2] : j >= 6 ? [[0.045, 0.046, 0.05], 0] : [[1, 1, 1], 1]);
  for (const s of [1, -1]) for (const z of [-1.27, 1.26]) { b.boru(s * 0.866, 0.325, z, s * 0.8665, 0.325, z, 0.365, 0.01, 14, [0.016, 0.016, 0.018]); b.boru(s * 0.66, 0.305, z, s * 0.884, 0.305, z, 0.305, 0.300, 16, [0.030, 0.030, 0.032]); b.boru(s * 0.884, 0.305, z, s * 0.888, 0.305, z, 0.300, 0.205, 16, [0.034, 0.034, 0.036]); b.boru(s * 0.888, 0.305, z, s * 0.876, 0.305, z, 0.205, 0.01, 14, [0.055, 0.056, 0.06]); for (let k = 0; k < 5; k++) { const a = k * 1.2566 + 0.3, c = Math.cos(a), e = Math.sin(a), q = 0.032; b.dort([s * 0.887, 0.305 - c * q, z + e * q], [s * 0.887, 0.305 + c * q, z - e * q], [s * 0.889, 0.305 + e * 0.2 + c * q * 0.8, z + c * 0.2 - e * q * 0.8], [s * 0.889, 0.305 + e * 0.2 - c * q * 0.8, z + c * 0.2 + e * q * 0.8], [0.30, 0.305, 0.31], 0); } b.boru(s * 0.8895, 0.305, z, s * 0.8905, 0.305, z, 0.055, 0.005, 8, [0.26, 0.265, 0.27]); }
  for (const s of [1, -1]) { b.kutu(s * 0.60, 0.615, -1.885, 0.27, 0.085, 0.10, [0.62, 0.64, 0.66], 2, 0.9); b.kutu(s * 0.66, 0.74, 1.865, 0.16, 0.20, 0.10, [0.34, 0.018, 0.014], 1, 0.9); b.kutu(s * 0.925, 0.93, -0.66, 0.15, 0.10, 0.09, [1, 1, 1], 1, 0.8); b.kutu(s * 0.868, 0.74, 0.22, 0.012, 0.022, 0.13, [0.06, 0.06, 0.065]); b.kutu(s * 0.868, 0.75, 1.00, 0.012, 0.022, 0.13, [0.06, 0.06, 0.065]); b.kutu(s * 0.867, 0.30, 0.56, 0.006, 0.60, 0.012, [0.03, 0.03, 0.032]); b.kutu(s * 0.867, 0.30, -0.30, 0.006, 0.60, 0.012, [0.03, 0.03, 0.032]); }
  b.kutu(0, 0.34, -2.005, 0.92, 0.15, 0.03, [0.025, 0.025, 0.028]); b.kutu(0, 0.50, -2.012, 0.50, 0.105, 0.012, [0.72, 0.73, 0.72]); b.kutu(0, 0.56, 1.985, 0.50, 0.105, 0.03, [0.72, 0.73, 0.72]); return b.geo();
}
function masa() {      // kare şemsiye, altında masa ve dört sandalye
  const b = new Bicim(); b.boru(0, 0, 0, 0, 2.62, 0, 0.03, 0.03, 5, AHSAP); const R = 1.42, y = 2.18, t = [0, 2.72, 0], Q = [[-R, y, -R], [R, y, -R], [R, y, R], [-R, y, R]]; for (let k = 0; k < 4; k++) { const j = (k + 1) % 4; b.uc(Q[j], Q[k], t, [1, 1, 1], 4); b.uc(Q[k], Q[j], [0, 2.66, 0], [0.8, 0.8, 0.8], 4); b.dort([Q[j][0], y, Q[j][2]], [Q[j][0], y - 0.16, Q[j][2]], [Q[k][0], y - 0.16, Q[k][2]], [Q[k][0], y, Q[k][2]], [0.94, 0.94, 0.94], 4); }
  b.kutu(0, 0.70, 0, 0.78, 0.04, 0.78, BEYAZ); b.kutu(0, 0.36, 0, 0.80, 0.34, 0.80, [1, 1, 1], 6, 0.98); for (const [x, z, a] of [[0, 0.72, 0], [0, -0.72, 1], [0.72, 0, 2], [-0.72, 0, 3]]) { b.kutu(x, 0.43, z, 0.42, 0.04, 0.42, AHSAP); const dx = a === 2 ? 0.2 : a === 3 ? -0.2 : 0, dz = a === 0 ? 0.2 : a === 1 ? -0.2 : 0; b.kutu(x + dx, 0.45, z + dz, a > 1 ? 0.04 : 0.42, 0.46, a > 1 ? 0.42 : 0.04, AHSAP); for (const [i, j] of [[-0.18, -0.18], [0.18, -0.18], [0.18, 0.18], [-0.18, 0.18]]) b.kutu(x + i, 0, z + j, 0.035, 0.43, 0.035, AHSAP); } return b.geo();
}
function bank() { const b = new Bicim(); for (const x of [-0.7, 0.7]) { b.kutu(x, 0, 0, 0.08, 0.42, 0.40, DEMIR); b.kutu(x, 0.42, -0.2, 0.06, 0.42, 0.05, DEMIR); } for (const z of [-0.14, 0, 0.14]) b.kutu(0, 0.42, z, 1.75, 0.035, 0.11, AHSAP); for (const y of [0.58, 0.72]) b.kutu(0, y, -0.225, 1.75, 0.10, 0.03, AHSAP); return b.geo(); }
function saksi() {      // büyük toprak saksı, içinde çiçekli çalı
  const b = new Bicim(); b.boru(0, 0, 0, 0, 0.52, 0, 0.22, 0.34, 8, [0.42, 0.20, 0.11]); const C = [[0, 0.95, 0, 0.44], [0.18, 1.18, 0.10, 0.30], [-0.20, 1.12, -0.08, 0.30]]; for (const [x, y, z, r] of C) for (let i = 0; i < 3; i++) for (let k = 0; k < 6; k++) { const P = (a, c) => { const t = a / 6 * 6.283, f = -1.57 + c / 3 * 3.1416, q = r * (0.88 + 0.24 * h2(a % 6, c, 3)); return [x + Math.cos(t) * Math.cos(f) * q, y + Math.sin(f) * q, z + Math.sin(t) * Math.cos(f) * q]; }; b.dort(P(k + 1, i), P(k, i), P(k, i + 1), P(k + 1, i + 1), h2(i, k, 5) < 0.45 ? [1, 1, 1] : [0.075, 0.13, 0.04], h2(i, k, 5) < 0.45 ? 4 : 0); } return b.geo();
}
function insan(otur) {      // ayakta (ya da oturan) kişi: gömlek örnek rengi, pantolon ikinci renk
  const b = new Bicim(), ten = [0.46, 0.28, 0.19], sac = [0.05, 0.035, 0.025], y = otur ? -0.36 : 0; if (otur) { for (const x of [-0.09, 0.09]) { b.boru(x, 0.47, -0.02, x, 0.47, 0.40, 0.075, 0.065, 5, [1, 1, 1], 6); b.boru(x, 0.45, 0.40, x, 0.04, 0.44, 0.06, 0.05, 5, [1, 1, 1], 6); b.kutu(x, 0, 0.48, 0.09, 0.08, 0.24, SIYAH); } } else for (const [x, z] of [[-0.09, 0.07], [0.09, -0.07]]) { b.boru(x, 0.86, 0, x, 0.06, z, 0.085, 0.055, 5, [1, 1, 1], 6); b.kutu(x, 0, z + 0.05, 0.09, 0.08, 0.25, SIYAH); }
  b.boru(0, 0.82 + y, 0, 0, 1.18 + y, 0, 0.15, 0.17, 7, [1, 1, 1], 1); b.boru(0, 1.18 + y, 0, 0, 1.44 + y, 0, 0.175, 0.09, 7, [1, 1, 1], 1); b.boru(0, 1.42 + y, 0, 0, 1.52 + y, 0, 0.05, 0.05, 5, ten); b.boru(0, 1.50 + y, 0.01, 0, 1.62 + y, 0.01, 0.075, 0.10, 7, ten); b.boru(0, 1.62 + y, 0, 0, 1.75 + y, -0.01, 0.105, 0.05, 7, sac); for (const s of [-1, 1]) { b.boru(s * 0.19, 1.38 + y, 0, s * 0.24, 1.10 + y, 0.02 - s * 0.05, 0.05, 0.045, 5, [1, 1, 1], 1); b.boru(s * 0.24, 1.10 + y, 0.02 - s * 0.05, s * 0.22, 0.84 + y, 0.12 - s * 0.05, 0.04, 0.035, 5, ten); } return b.geo();
}
// tekne kesiti: genişlik, borda üstü, su hattı altı
export function tekneK(L, B, sheer, alt, n, uc) { const K = []; for (let i = 0; i <= n; i++) { const t = i / n, z = -L / 2 + L * t, w = B / 2 * uc(t), y = sheer(t); K.push([z, [[w, y], [w * 0.99, y * 0.72], [w * 0.93, y * 0.34], [w * 0.80, 0.02], [w * 0.42, -alt * 0.7], [0, -alt]]]); } return K; }
const NK = 22;
// Ege kayığı: iki ucu sivri, karnı dolgun, başı ve kıçı kalkık. Bodoslama güverteden yukarı taşar; küpeşte tahtası, renkli kuşak, su hattı çizgisi,
// kıçta dümen ve yeke, ortada makine kaportası, başta ağ yığını. Kimi kamaralıdır. Kıç −z, baş +z; y = 0 su
function kayik(kam) {
  const b = new Bicim(), L = 5.9, B = 2.1, D = 0.42, N = 24, ss = (a, c, x) => { x = Math.min(1, Math.max(0, (x - a) / (c - a))); return x * x * (3 - 2 * x); }, sh = (t) => 0.55 + 2.15 * Math.pow(Math.abs(t - 0.43), 2.15), en = (t) => 0.028 + B / 2 * Math.pow(Math.max(0, Math.sin(Math.PI * Math.pow(t, 0.96))), 0.80) * (1 - 0.30 * ss(0.84, 0.98, t)), ue = (t) => ss(0.80, 1, t) * 0.62 - ss(0.20, 0, t) * 0.44, zt = (t) => -L / 2 + 0.22 + (L - 0.5) * t;
  // u: omurgadan (0) küpeşteye (1)
  const nk = (t, u) => { const s = sh(t), y = -D * (1 - 0.55 * ss(0.78, 1, t) - 0.35 * ss(0.16, 0, t)) + (s + D) * u * 1.0, us = 1.35 + 2.3 * Math.pow(Math.sin(Math.PI * t), 0.8), x = en(t) * (1 - Math.pow(1 - u, us)) * (0.965 + 0.05 * u); return [x, Math.min(y, s), zt(t) + ue(t) * (u - 0.42)]; };
  const U = [1, 0.90, 0.80, 0.66, 0.53, 0.46, 0.40, 0.26, 0.12, 0], K = []; for (let i = 0; i <= N; i++) K.push([0, U.map((u) => nk(i / N, u))]);
  b.govde(K, (q) => q === 0 ? [[1, 1, 1], 6] : q < 4 ? [[1, 1, 1], 1] : q === 4 ? [[1, 1, 1], 6] : [[0.23, 0.045, 0.03], 0]);
  // küpeşte tahtası, kuşak çıtası, parampet içi, güverte
  const ic = [0.60, 0.57, 0.50], gv = [0.43, 0.30, 0.17], dg = (t) => sh(t) - 0.20;
  for (let i = 0; i < N; i++) { const a = i / N, c = (i + 1) / N, A = nk(a, 1), C = nk(c, 1), A2 = nk(a, 0.885), C2 = nk(c, 0.885), q = (P) => Math.max(0.0, P[0] - 0.085); for (const s of [1, -1]) { const d = (...e) => { const r = e.pop(), m = e.pop(); if (s < 0) e.reverse(); b.dort(...e, r, m); };
    d([s * (A[0] + 0.03), A[1] + 0.035, A[2]], [s * q(A), A[1] + 0.035, A[2]], [s * q(C), C[1] + 0.035, C[2]], [s * (C[0] + 0.03), C[1] + 0.035, C[2]], 0, AHSAP); d([s * (A[0] + 0.03), A[1] - 0.01, A[2]], [s * (A[0] + 0.03), A[1] + 0.035, A[2]], [s * (C[0] + 0.03), C[1] + 0.035, C[2]], [s * (C[0] + 0.03), C[1] - 0.01, C[2]], 0, AHSAP);
    d([s * (A2[0] + 0.035), A2[1] - 0.045, A2[2]], [s * (A2[0] + 0.035), A2[1] + 0.03, A2[2]], [s * (C2[0] + 0.035), C2[1] + 0.03, C2[2]], [s * (C2[0] + 0.035), C2[1] - 0.045, C2[2]], 0, AHSAP); d([s * (A2[0] + 0.035), A2[1] + 0.03, A2[2]], [s * (A2[0] - 0.02), A2[1] + 0.045, A2[2]], [s * (C2[0] - 0.02), C2[1] + 0.045, C2[2]], [s * (C2[0] + 0.035), C2[1] + 0.03, C2[2]], 0, AHSAP);
    d([s * q(A), A[1] + 0.035, A[2]], [s * q(A), dg(a), A[2]], [s * q(C), dg(c), C[2]], [s * q(C), C[1] + 0.035, C[2]], 0, ic); }
    b.dort([-q(A), dg(a), A[2]], [q(A), dg(a), A[2]], [q(C), dg(c), C[2]], [-q(C), dg(c), C[2]], i % 2 ? gv : gv.map((e) => e * 0.90)); }
  // bodoslamalar: gövdenin ucu boyunca çıkar, güverteden yukarı kıvrılır
  for (const [t, uz, geri] of [[1, 0.50, -0.10], [0, 0.26, 0.05]]) { const s = t ? 1 : -1; let o = nk(t, 0.16); for (const u of [0.35, 0.55, 0.75, 0.93]) { const q = nk(t, u); b.boru(0, o[1], o[2] + s * 0.02, 0, q[1], q[2] + s * 0.02, 0.055, 0.055, 6, AHSAP); o = q; } const q = nk(t, 1); b.boru(0, o[1], o[2] + s * 0.02, 0, q[1] + uz * 0.5, q[2] + s * 0.10, 0.056, 0.055, 6, AHSAP); b.boru(0, q[1] + uz * 0.5, q[2] + s * 0.10, 0, q[1] + uz, q[2] + s * 0.10 + geri, 0.055, 0.045, 6, AHSAP); }
  // dümen ve yeke
  { const u = nk(0, 0.9), a = nk(0, 0.1); for (const s of [1, -1]) { const e = [[s * 0.022, a[1] - 0.05, a[2] - 0.06], [s * 0.022, u[1] + 0.1, u[2] - 0.08], [s * 0.022, u[1] + 0.1, u[2] - 0.34], [s * 0.022, a[1] - 0.05, a[2] - 0.46]]; if (s > 0) e.reverse(); b.dort(...e, [1, 1, 1], 1); } b.dort([0.022, u[1] + 0.1, u[2] - 0.08], [-0.022, u[1] + 0.1, u[2] - 0.08], [-0.022, u[1] + 0.1, u[2] - 0.34], [0.022, u[1] + 0.1, u[2] - 0.34], AHSAP); b.dort([-0.022, a[1] - 0.05, a[2] - 0.46], [0.022, a[1] - 0.05, a[2] - 0.46], [0.022, u[1] + 0.1, u[2] - 0.34], [-0.022, u[1] + 0.1, u[2] - 0.34], [1, 1, 1], 1); b.boru(0, u[1] + 0.07, u[2] - 0.20, 0, u[1] + 0.30, u[2] + 0.95, 0.03, 0.022, 6, AHSAP); }
  const ta = sh(0.45) - 0.20, kub = (x, y, z, rx, ry, rz, r, tn) => { for (let i = 0; i < 4; i++) for (let k = 0; k < 9; k++) { const P = (a, c) => { const e = a / 9 * 6.2832, f = c / 4 * 1.5708, j = 1 + 0.16 * (h2((a % 9) + tn, c, 5) - 0.5); return [x + Math.cos(e) * Math.cos(f) * rx * j, y + Math.sin(f) * ry * j, z + Math.sin(e) * Math.cos(f) * rz * j]; }; b.dort(P(k + 1, i), P(k, i), P(k, i + 1), P(k + 1, i + 1), r.map((e) => e * (0.8 + 0.4 * h2(i, k, tn)))); } };
  kub(0.05, sh(0.76) - 0.21, 1.50, 0.46, 0.34, 0.44, [0.46, 0.25, 0.05], 3); kub(-0.30, sh(0.70) - 0.20, 1.05, 0.26, 0.20, 0.24, [0.10, 0.20, 0.22], 7); for (let i = 0; i < 5; i++) b.boru(0.34 + 0.07 * (i % 2), sh(0.72) - 0.10 + 0.055 * (i >> 1), 1.02 + 0.08 * i, 0.34 + 0.07 * (i % 2), sh(0.72) - 0.06 + 0.055 * (i >> 1), 1.05 + 0.08 * i, 0.05, 0.05, 6, [0.62, 0.22, 0.03]);
  b.boru(-0.72, ta + 0.12, -1.35, -0.72, ta + 0.56, -1.35, 0.028, 0.028, 6, AHSAP); b.boru(0.66, ta + 0.12, 0.62, 0.66, ta + 0.50, 0.62, 0.028, 0.028, 6, AHSAP);
  if (kam) {      // kaptan köşkü: eğik ön cam, yuvarlak kenarlı dam, direk
    const z0 = -1.15, z1 = 0.30, w = 0.60, h = 1.42, y = ta - 0.02, n = 0.10; for (const s of [1, -1]) { const d = (...e) => { const r = e.pop(), m = e.pop(); if (s < 0) e.reverse(); b.dort(...e, r, m); }; d([s * w, y, z0], [s * w * 0.93, y + h, z0], [s * w * 0.93, y + h, z1 - n], [s * w, y, z1], 0, BEYAZ); d([s * (w * 0.965 + 0.006), y + 0.78, z0 + 0.22], [s * (w * 0.945 + 0.006), y + 1.24, z0 + 0.22], [s * (w * 0.945 + 0.006), y + 1.24, z1 - 0.20], [s * (w * 0.965 + 0.006), y + 0.78, z1 - 0.16], 2, SIYAH); d([s * (w + 0.006), y + 0.66, z0], [s * (w * 0.97 + 0.006), y + 0.74, z0], [s * (w * 0.97 + 0.006), y + 0.74, z1 - 0.05], [s * (w + 0.006), y + 0.66, z1 - 0.04], 6, [1, 1, 1]); }
    b.dort([w, y, z1], [w * 0.93, y + h, z1 - n], [-w * 0.93, y + h, z1 - n], [-w, y, z1], BEYAZ); for (const s of [-1, 1]) b.dort([s * 0.29 + 0.235, y + 0.80, z1 - 0.046], [s * 0.28 + 0.225, y + 1.25, z1 - 0.080], [s * 0.28 - 0.225, y + 1.25, z1 - 0.080], [s * 0.29 - 0.235, y + 0.80, z1 - 0.046], SIYAH, 2); b.dort([-w, y, z0], [-w * 0.93, y + h, z0], [w * 0.93, y + h, z0], [w, y, z0], BEYAZ); b.dort([-0.26, y + 0.02, z0 - 0.008], [-0.25, y + 1.28, z0 - 0.008], [0.25, y + 1.28, z0 - 0.008], [0.26, y + 0.02, z0 - 0.008], [0.20, 0.12, 0.06]);
    b.kutu(0, y + h, (z0 + z1) / 2 - 0.02, 1.34, 0.045, z1 - z0 + 0.20, [1, 1, 1], 6, 0.99); b.kutu(0, y + h + 0.045, (z0 + z1) / 2 - 0.02, 1.24, 0.045, z1 - z0 + 0.10, BEYAZ, 0, 0.90); b.boru(0, y + h + 0.05, -0.55, 0, y + h + 1.35, -0.60, 0.030, 0.018, 6, BEYAZ); b.boru(-0.30, y + h + 0.98, -0.585, 0.30, y + h + 0.98, -0.585, 0.014, 0.014, 5, BEYAZ); b.kutu(0, y + h + 1.34, -0.60, 0.07, 0.10, 0.07, [0.9, 0.85, 0.7], 3); b.boru(0.34, y + h + 0.06, 0.05, 0.34, y + h + 0.20, 0.05, 0.075, 0.075, 8, BEYAZ); b.boru(-0.42, y + h + 0.05, -0.95, -0.42, y + h + 2.0, -1.05, 0.008, 0.004, 4, BEYAZ);
  } else {      // açık kayık: makine kaportası, oturak tahtaları, fener direği, kasalar, kürekler
    b.kutu(0, ta - 0.02, -0.55, 0.66, 0.44, 1.0, BEYAZ, 0, 0.93); b.kutu(0, ta + 0.42, -0.55, 0.70, 0.035, 1.02, [1, 1, 1], 6); b.kutu(0, ta + 0.10, 0.42, 1.55, 0.045, 0.24, AHSAP); b.kutu(0, sh(0.14) - 0.14, -2.02, 0.95, 0.045, 0.34, AHSAP); b.boru(0, ta, 0.60, 0, ta + 1.75, 0.55, 0.032, 0.022, 6, AHSAP); b.boru(0, ta + 1.55, 0.55, 0.22, ta + 1.55, 0.55, 0.010, 0.010, 4, DEMIR); b.boru(0.22, ta + 1.34, 0.55, 0.22, ta + 1.54, 0.55, 0.055, 0.03, 7, [0.9, 0.85, 0.7], 3);
    b.kutu(0.50, ta, -1.42, 0.42, 0.20, 0.56, [0.05, 0.16, 0.30]); b.kutu(-0.46, ta, -1.30, 0.40, 0.16, 0.34, [0.50, 0.46, 0.38]); for (const s of [-1, 1]) b.boru(s * 0.72, ta + 0.16, -1.5, s * 0.60, ta + 0.26, 1.15, 0.022, 0.020, 5, [0.50, 0.36, 0.20]);
  }
  return b.geo();
}
function yelkenli(cift) {      // rıhtıma bağlı gezi yelkenlisi (11,5 m): gövde, güverte, kamara, direk, bumba ve sarılı ana yelken, sarılı flok, körük, serpinti tentesi
  const b = new Bicim(), L = 11.5, B = 3.8, uc = (t) => t < 0.55 ? 0.80 + 0.20 * Math.sin(t / 0.55 * 1.5708) : Math.pow(Math.max(0, Math.cos((t - 0.55) / 0.45 * 1.5708)), 0.78) + 0.004, sh = (t) => 1.05 + 0.30 * t * t, K = tekneK(L, B, sh, 0.55, 14, uc);
  b.govde(K, (j) => j < 3 ? [[1, 1, 1], j === 1 ? 6 : 1] : [[0.035, 0.05, 0.10], 0]); { const [z, A] = K[0]; b.dort([A[0][0], A[0][1], z], [A[3][0], A[3][1], z], [-A[3][0], A[3][1], z], [-A[0][0], A[0][1], z], [0.74, 0.74, 0.72]); }
  for (let i = 0; i < 14; i++) { const [za, A] = K[i], [zb, C] = K[i + 1]; b.dort([-A[0][0], A[0][1], za], [A[0][0], A[0][1], za], [C[0][0], C[0][1], zb], [-C[0][0], C[0][1], zb], i < 5 ? [0.36, 0.25, 0.15] : [0.66, 0.655, 0.63]); }
  const kas = [[-1.6, 1.12, 0.62], [-1.5, 1.30, 0.62], [1.2, 1.26, 0.42], [2.9, 0.80, 0.10]]; for (let i = 0; i + 1 < kas.length; i++) { const [z0, w0, h0] = kas[i], [z1, w1, h1] = kas[i + 1], y0 = sh(0.5) - 0.02; b.dort([-w0 * 0.86, y0 + h0, z0], [w0 * 0.86, y0 + h0, z0], [w1 * 0.86, y0 + h1, z1], [-w1 * 0.86, y0 + h1, z1], [0.68, 0.675, 0.65]); for (const s of [1, -1]) { const q = [[s * w0, y0, z0], [s * w1, y0, z1], [s * w1 * 0.86, y0 + h1, z1], [s * w0 * 0.86, y0 + h0, z0]]; if (s < 0) q.reverse(); b.dort(...q, i === 1 ? SIYAH : [0.68, 0.675, 0.65], i === 1 ? 2 : 0); } }
  b.kutu(0, 0.75, -3.5, 1.5, 0.32, 3.2, [0.30, 0.21, 0.13]); for (const s of [-1, 1]) b.kutu(s * 1.15, 1.02, -3.4, 0.62, 0.34, 3.1, [0.68, 0.675, 0.65]);
  const m = 0.9; b.boru(0, 1.6, m, 0, 15.6, m, 0.095, 0.07, 6, CELIK, 5); b.boru(0, 2.75, m - 0.1, 0, 2.65, m - 4.6, 0.07, 0.06, 6, CELIK, 5); b.boru(0, 3.02, m - 0.2, 0, 2.90, m - 4.5, 0.20, 0.13, 7, [1, 1, 1], 4); b.boru(0, 1.75, L / 2 - 0.3, 0, 14.6, m + 0.35, 0.06, 0.035, 5, [0.80, 0.79, 0.76], 0); b.boru(0, 15.5, m, 0, 1.2, -L / 2 + 0.2, 0.013, 0.013, 3, CELIK, 5); for (const s of [-1, 1]) { b.boru(s * 1.72, 1.2, m - 0.2, s * 0.95, 9.2, m, 0.012, 0.012, 3, CELIK, 5); b.boru(s * 0.95, 9.2, m, 0, 14.9, m, 0.012, 0.012, 3, CELIK, 5); b.boru(0, 9.2, m, s * 0.95, 9.2, m, 0.035, 0.025, 4, CELIK, 5); }
  { const P = [[-1.05, 1.62, -1.75], [1.05, 1.62, -1.75], [1.0, 2.32, -1.55], [-1.0, 2.32, -1.55]], Q = [[-1.05, 1.62, -0.75], [1.05, 1.62, -0.75]]; b.dort(P[3], P[2], Q[1], Q[0], [1, 1, 1], 4); b.dort(P[1], [1.05, 1.62, -0.75], P[2], P[2], [1, 1, 1], 4); b.dort([-1.05, 1.62, -0.75], P[0], P[3], P[3], [1, 1, 1], 4); } if (cift) { for (const [x, z] of [[-1.45, -2.2], [1.45, -2.2], [1.45, -4.6], [-1.45, -4.6]]) b.boru(x, 1.2, z, x * 0.93, 3.2, z, 0.02, 0.02, 4, CELIK, 5); b.kutu(0, 3.2, -3.4, 2.9, 0.06, 2.7, [1, 1, 1], 4); }
  for (const s of [-1, 1]) for (let i = 1; i < 6; i++) { const z = -L / 2 + 0.6 + i * 1.65, t = (z + L / 2) / L, w = B / 2 * uc(t) - 0.06; b.boru(s * w, sh(t), z, s * w, sh(t) + 0.62, z, 0.014, 0.014, 3, CELIK, 5); } b.boru(-0.5, 1.35, L / 2 - 0.9, 0, 2.0, L / 2 - 0.05, 0.018, 0.018, 4, CELIK, 5); b.boru(0.5, 1.35, L / 2 - 0.9, 0, 2.0, L / 2 - 0.05, 0.018, 0.018, 4, CELIK, 5); b.kutu(0, 0.25, -L / 2 - 0.55, 0.42, 0.05, 1.9, [0.40, 0.30, 0.19]); return b.geo();      // pasarella
}

function yelkenliU() {      // uzaktaki yelkenli: gövde, kamara, direk, sarılı yelkenler
  const b = new Bicim(), L = 11.5, B = 3.8, uc = (t) => t < 0.55 ? 0.80 + 0.20 * Math.sin(t / 0.55 * 1.5708) : Math.pow(Math.max(0, Math.cos((t - 0.55) / 0.45 * 1.5708)), 0.78) + 0.004, sh = (t) => 1.05 + 0.30 * t * t, K = tekneK(L, B, sh, 0.5, 4, uc).map(([z, A]) => [z, [A[0], A[1], A[3]]]);
  b.govde(K, (j) => j === 0 ? [[1, 1, 1], 6] : [[1, 1, 1], 1]); for (let i = 0; i < 4; i++) { const [za, A] = K[i], [zb, C] = K[i + 1]; b.dort([-A[0][0], A[0][1], za], [A[0][0], A[0][1], za], [C[0][0], C[0][1], zb], [-C[0][0], C[0][1], zb], [0.62, 0.61, 0.58]); } b.kutu(0, 1.1, 0.2, 2.2, 0.5, 3.6, [0.60, 0.595, 0.57], 0, 0.8); b.boru(0, 1.4, 0.9, 0, 15.6, 0.9, 0.11, 0.08, 3, CELIK, 5); b.kutu(0, 2.75, -1.4, 0.34, 0.42, 4.4, [1, 1, 1], 4); b.boru(0, 1.7, L / 2 - 0.3, 0, 14.6, 1.25, 0.07, 0.05, 3, [0.8, 0.79, 0.76]); return b.geo();
}
function kayikU() { const b = new Bicim(), L = 5.8, B = 2.05, uc = (t) => Math.pow(Math.max(0, Math.sin(Math.PI * Math.pow(t, 0.92))), 0.55) * 0.98 + 0.02, sh = (t) => 0.52 + 0.75 * Math.pow(Math.abs(t - 0.42) * 1.72, 2.2), K = tekneK(L, B, sh, 0.3, 5, uc).map(([z, A]) => [z, [A[0], A[1], A[3]]]); b.govde(K, (j) => j === 0 ? [[1, 1, 1], 6] : [[1, 1, 1], 1]); for (let i = 0; i < 5; i++) { const [za, A] = K[i], [zb, C] = K[i + 1]; b.dort([-A[0][0], A[0][1] - 0.1, za], [A[0][0], A[0][1] - 0.1, za], [C[0][0], C[0][1] - 0.1, zb], [-C[0][0], C[0][1] - 0.1, zb], [0.40, 0.30, 0.20]); } b.kutu(0, 0.45, 0.4, 0.95, 1.1, 1.1, BEYAZ); return b.geo(); }
const VERT = /* glsl */`
#ifdef TEKNE
attribute vec4 renk; varying vec2 vUv2; varying vec3 vBoya;
#ifdef HALK
flat varying float vLum;
#endif
#else
attribute vec3 aN; attribute vec4 aC;
#endif
attribute vec4 iA; attribute vec4 iB; attribute vec4 iC; uniform float uTime, uHs; uniform vec3 uOff; varying vec3 vW, vN; varying vec4 vC; flat varying float vKur;
#ifdef GEMI
varying vec3 vO;
#endif
void main() {
#ifdef GEMI
  vO = position;
#endif
  vec3 l = position * iB.w;
#ifdef TEKNE
  vec3 n = normal; vUv2 = uv; vBoya = iB.rgb;
#ifdef HALK
  vBoya = renk.r < 0.12 ? vec3(-1.0) : renk.r < 0.37 ? iC.rgb * 1.1 + 0.03 : renk.r < 0.75 ? iB.rgb : iC.rgb; vLum = renk.g * renk.g;
#endif
#else
  vec3 n = aN;
#endif
  float c = cos(iA.w), s = sin(iA.w), y = iA.y, tur = floor(iC.w + 0.5), f = fract(iC.w * 7.13 + iA.x * 0.137) * 6.283;
  if (tur > 1.5 && tur < 2.5) {      // yüzen tekne: ağır ağır salınır
    float a = clamp(uHs * 0.35, 0.02, 0.22), r = (0.012 + a * 0.10) * sin(uTime * 1.35 + f), q = (0.006 + a * 0.05) * sin(uTime * 1.02 + f * 1.7); y += a * 0.35 * sin(uTime * 1.12 + f * 2.3); l = vec3(l.x * cos(r) - l.y * sin(r), l.y * cos(r) + l.x * sin(r), l.z); l.yz = vec2(l.y - l.z * q, l.z + l.y * q);
  }
#ifdef HALK
  if (tur < 0.5) {      // duran ya da oturan kişi: gövdesini çevirir, çevresine ve yanındakine bakar, arada elini kaldırıp konuşur
    float T = uTime * (0.8 + 0.4 * fract(f * 2.7)) + f * 37.0, k = smoothstep(0.62, 1.30, position.y), a = (0.30 * sin(T * 0.31) + 0.24 * sin(T * 0.77 + 1.3) + 0.08 * sin(T * 1.9)) * k, kb = smoothstep(1.30, 1.50, position.y), b = a + kb * (0.34 * sin(T * 0.53 + 2.1) + 0.16 * sin(T * 1.27)), cb = cos(b), sb = sin(b);
    l.xz = vec2(l.x * cb + l.z * sb, l.z * cb - l.x * sb); n.xz = vec2(n.x * cb + n.z * sb, n.z * cb - n.x * sb); l.x += 0.020 * sin(T * 0.43) * k; l.z += (0.018 * sin(T * 0.37 + 0.7) + 0.004 * sin(T * 1.6)) * k;
    float el = smoothstep(0.19, 0.25, abs(position.x)) * smoothstep(1.42, 0.86, position.y) * step(0.66, position.y), ko = smoothstep(0.35, 0.95, sin(T * 0.41 + (position.x > 0.0 ? 1.9 : 0.0))); l.z += el * ko * (0.15 + 0.045 * sin(T * 5.1)) ; l.y += el * ko * (0.085 + 0.03 * sin(T * 4.3 + 1.0)); }
#endif
  vec3 p = vec3(iA.x, y, iA.z); if (tur > 2.5) { float w = 9.0 + 7.0 * fract(f), t = mod(uTime * (0.9 + 0.3 * fract(f * 3.1)) + f * 20.0, 2.0 * w), d = t < w ? t : 2.0 * w - t; if (t >= w) { l.xz = -l.xz; n.xz = -n.xz; } p += vec3(s, 0.0, c) * (d - w * 0.5); l.y += abs(sin(uTime * 5.2 + f)) * 0.025; 
#ifdef HALK
    float ad = uTime * 5.2 + f + (position.x > 0.0 ? 3.1416 : 0.0), b1 = clamp((0.92 - position.y) / 0.92, 0.0, 1.0); l.z += sin(ad) * 0.34 * b1; l.y += max(cos(ad), 0.0) * 0.10 * b1 * b1 - abs(sin(ad)) * 0.045 * b1; if (abs(position.x) > 0.19 && position.y > 0.68 && position.y < 1.44) l.z -= sin(ad) * 0.24 * smoothstep(1.44, 0.74, position.y) * smoothstep(0.19, 0.25, abs(position.x));
#else
    if (position.y < 0.9) l.z += sin(uTime * 5.2 + f + (position.x > 0.0 ? 3.14 : 0.0)) * 0.22 * (0.9 - position.y);
#endif
  }      // yürüyen kişi: bir ileri bir geri
  vec3 w = vec3(l.x * c + l.z * s, l.y, -l.x * s + l.z * c) + p + uOff; vN = vec3(n.x * c + n.z * s, n.y, -n.x * s + n.z * c); vW = w; vKur = f;
#ifdef TEKNE
#ifdef HALK
  vC = vec4(1.0, 1.0, 1.0, renk.a);
#else
  vC = vec4(renk.rgb * (renk.rgb * (renk.rgb * 0.305306 + 0.682171) + 0.012523), renk.a);
#endif
#else
  int m = int(aC.a + 0.5); vC = vec4(m == 1 || m == 4 ? aC.rgb * iB.rgb : m == 6 ? aC.rgb * iC.rgb : aC.rgb, aC.a);
#endif
  gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0);
}`;
const FRAG = /* glsl */`
uniform vec3 uKeyDir, uKeyColor, uSkyAmb; uniform vec2 uCloudWind; uniform sampler2D uNoiseTex, uEnvTex; uniform float uTime, uCloud, uCloudK, uNight, uFrame; varying vec3 vW, vN; varying vec4 vC; flat varying float vKur;
#ifdef TEKNE
uniform sampler2D uTek; varying vec2 vUv2; varying vec3 vBoya;
#ifdef HALK
flat varying float vLum;
#endif
#endif
#ifdef GEMI
varying vec3 vO;
#endif
vec2 equirectUV(vec3 d) { return vec2(atan(d.z, d.x) * 0.15915494 + 0.5, asin(clamp(d.y, -1.0, 1.0)) * 0.31830989 + 0.5); }
${CLOUD_SHADOW}
${OCC_SHADOW}
void main() {
  vec3 V = normalize(cameraPosition - vW), n = normalize(vN); if (dot(n, V) < 0.0) n = -n;
#ifdef TEKNE
  vec3 dk = texture(uTek, vUv2).rgb;
#ifdef HALK
  int m = 0; vec3 alb = vBoya.r < -0.2 ? dk : vBoya * clamp(dot(dk, vec3(0.2126, 0.7152, 0.0722)) / max(vLum, 0.012), 0.22, 1.75);      // giysiler kişiden kişiye başka renktedir; kıvrım ve çizgi dokudan gelir
#else
  int m = 0; vec3 alb = vC.rgb * dk * (vUv2.y > BORDA ? vBoya : vec3(1.0));
#endif
  float met = step(0.5, vC.a), ruz = clamp((vC.a - 0.51 * met) / 0.49, 0.05, 1.0);
#else
  int m = int(vC.a + 0.5); vec3 alb = vC.rgb;
#ifdef GEMI
  { // saç gövde: levha ekleri, tuz ve pas akıntıları, su hattında yosun
    float fw = length(fwidth(vO)), ld = max(log2(fw * 24.0), 0.0), yan = 1.0 - abs(n.y); vec2 so = vec2(vO.z + vO.x * 0.6, vO.y);
    if (m < 2) {
      float g1 = textureLod(uNoiseTex, so * vec2(0.095, 0.011) + 0.3, ld).g, g2 = textureLod(uNoiseTex, so * 0.019, ld * 0.5).r, g3 = textureLod(uNoiseTex, so * vec2(0.27, 0.024) + 0.6, ld + 1.0).a;
      float cz = (1.0 - smoothstep(0.0, fw * 1.2 + 0.015, abs(fract(vO.y / 2.35 + 0.37) - 0.5) * 2.35)) + (1.0 - smoothstep(0.0, fw * 1.2 + 0.015, abs(fract(vO.z / 8.2) - 0.5) * 8.2)); alb *= 1.0 - 0.13 * min(cz, 1.0) * yan * (1.0 - smoothstep(0.06, 0.45, fw));
      alb *= 1.0 - 0.20 * yan * smoothstep(0.42, 0.85, g1) - 0.16 * (g2 - 0.5); float pas = yan * smoothstep(0.60, 0.84, g3 * 0.55 + g1 * 0.45) * smoothstep(0.40, 0.70, g2); alb = mix(alb, vec3(0.21, 0.085, 0.032), pas * 0.38);
      alb = mix(alb, vec3(0.045, 0.060, 0.030), (1.0 - smoothstep(0.10, 0.75, vO.y + (g3 - 0.5) * 0.7)) * 0.60 * yan);
    }
  }
#endif
#endif
  float jn = fract(52.9829189 * fract(dot(gl_FragCoord.xy + 5.588238 * uFrame, vec2(0.06711056, 0.00583715))));
  float ndl = max(dot(n, uKeyDir), 0.0), sh = cloudShadow(vW) * occShadowJ(vW + vec3(0.0, 0.5, 0.0) + n * 0.25, uKeyDir, vec3(cos(jn * 6.283), sin(jn * 6.283), jn) * vec3(0.6, 0.6, 1.0)); vec3 E = uKeyColor * ndl * sh + uSkyAmb * 3.14159 * (0.50 + 0.40 * n.y) + uKeyColor * max(uKeyDir.y, 0.0) * sh * 0.22 * (0.5 - 0.5 * n.y);
  if (m == 4) E += uKeyColor * max(dot(-n, uKeyDir), 0.0) * sh * 0.35;                     // kumaş ışığı geçirir
  vec3 col = alb * E * 0.3183 * (1.0 - 0.55 * uNight), R = reflect(-V, n), H = normalize(V + uKeyDir); float F = pow(1.0 - max(dot(n, V), 0.0), 5.0);
#ifdef TEKNE
  vec3 ort = textureLod(uEnvTex, equirectUV(R), ruz * 4.0).rgb; float par = pow(max(dot(n, H), 0.0), mix(260.0, 14.0, ruz)) * mix(1.6, 0.05, ruz) * step(0.001, ndl);
  col = met > 0.5 ? alb * (E * 0.12 + ort * 0.9) + uKeyColor * sh * par : col + ort * (0.04 + 0.5 * F) * (1.0 - ruz) * (1.0 - ruz) + uKeyColor * sh * par;
#endif
  if (m == 1 || m == 6) col += texture(uEnvTex, equirectUV(R)).rgb * (0.04 + 0.5 * F) * 0.8 + uKeyColor * sh * pow(max(dot(n, H), 0.0), 220.0) * 1.6 * step(0.001, ndl);
  else if (m == 2) col = alb * E * 0.3 + texture(uEnvTex, equirectUV(R)).rgb * (0.06 + 0.94 * F) + uKeyColor * sh * pow(max(dot(n, H), 0.0), 400.0) * 3.0 + vec3(1.0, 0.7, 0.4) * uNight * 0.05;
  else if (m == 5) col = alb * (E * 0.12 + texture(uEnvTex, equirectUV(R)).rgb * 0.9) + uKeyColor * sh * pow(max(dot(n, H), 0.0), 90.0) * 0.6;
  else if (m == 3) col = mix(alb * E * 0.3183, vec3(1.0, 0.74, 0.40) * 3.4, uNight);
  else if (m == 7) col = mix(alb * E * 0.3183 * 0.35, vC.rgb * 6.0, uNight);      // seyir feneri: kendi renginde
  gl_FragColor = vec4(col, 0.0);
}`;

// limana bağlanan tasarımlar ve bordalarının uzaktan görünen rengi; açık bordalı olanlar başka renklere de boyanır
const LIMAN = ['b95', 'b116', 'b104', 'b76', 'b152', 'b95', 'b86', 'b125', 'b104', 'b137', 'b65', 'b95', 'b116', 'b76', 'b55'], BRENK = { b55: [0.42, 0.02, 0.02], b65: [0.34, 0.52, 0.55], b76: [0.70, 0.69, 0.65], b86: [0.012, 0.06, 0.035], b95: [0.70, 0.70, 0.68], b104: [0.70, 0.70, 0.68], b116: [0.012, 0.03, 0.11], b125: [0.60, 0.56, 0.44], b137: [0.36, 0.37, 0.38], b152: [0.02, 0.022, 0.03] };
const ACIK = { b76: 1, b95: 1, b104: 1, b137: 1 }, TINT = [[1, 1, 1], [1, 1, 1], [1, 1, 1], [1, 1, 1], [0.045, 0.075, 0.19], [0.50, 0.52, 0.55], [0.045, 0.14, 0.09], [0.32, 0.035, 0.045], [0.94, 0.86, 0.66], [0.05, 0.05, 0.055]];
const TB = Object.fromEntries(BOATS.map((b) => [b.id, [b.boy, b.en]]));

// aynı gölgelendiriciyle başka biçimler (js/gemiler.js)
export const sokakMalzeme = (gemi) => new THREE.ShaderMaterial({ defines: gemi ? { GEMI: 1 } : {}, uniforms: Object.assign({ uOff: { value: new THREE.Vector3() }, uHs: { value: 0.3 } }, pick('uKeyDir', 'uKeyColor', 'uSkyAmb', 'uCloudWind', 'uNoiseTex', 'uEnvTex', 'uTime', 'uCloud', 'uCloudK', 'uNight', 'uFrame', 'uOccTex', 'uOccUV')), vertexShader: VERT, fragmentShader: FRAG, side: THREE.DoubleSide });

// tk: teknelerin ağları (yelkenliler.js); yüklenemediyse eski yalın yelkenli çizilir
// Rıhtımdaki insanlar: ekibin modellerinden bükülmüş dört kişi, dört duruş (assets/halk.bin; tools/assets/halk.py). 85 m'den yakında bunlar çizilir,
// uzakta yalın biçim yeter. Doku ekibin dokusudur, küçültülmüş.
export async function loadHalk() {
  const [buf, doku] = await Promise.all([loadBin('halk.bin'), loadTexture('ekip_yaz_renk.webp', { srgb: true, boy: 1024 })]), n = new DataView(buf).getUint32(0, true), D = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n))), o = 4 + n, L = [];
  for (const k of D.kisi) for (const a of D.poz) { const q = k.poz[a], p = new Uint16Array(buf, o + q.P, k.n * 3), P = new Float32Array(k.n * 3); for (let i = 0; i < k.n * 3; i++) P[i] = q.mn[i % 3] + p[i] / 65535 * (q.mx[i % 3] - q.mn[i % 3]); L.push({ kisi: k.ad, poz: a, tekne: true, P, N: new Int8Array(buf, o + q.N, k.n * 4), R: new Uint8Array(buf, o + k.R, k.n * 4), U: new Uint16Array(buf, o + k.U, k.n * 2), I: new Uint16Array(buf, o + k.I, k.ucgen * 3) }); }
  return { doku, L };
}
const HR = 85;      // gerçek insan biçiminin görüldüğü uzaklık (m)

export function createStreet(geo, scene, plan, tk) {
  const uOff = { value: new THREE.Vector3() }, uHs = { value: 0.3 }, mat = new THREE.ShaderMaterial({ uniforms: Object.assign({ uOff, uHs }, pick('uKeyDir', 'uKeyColor', 'uSkyAmb', 'uCloudWind', 'uNoiseTex', 'uEnvTex', 'uTime', 'uCloud', 'uCloudK', 'uNight', 'uFrame', 'uOccTex', 'uOccUV')), vertexShader: VERT, fragmentShader: FRAG, side: THREE.DoubleSide });
  const group = new THREE.Group(); scene.add(group);
  // tür: biçim, en çok örnek, görüş uzaklığı (m)
  const TUR = { lamba: [lamba(), 700, 620], araba: [araba(), 420, 560], masa: [masa(), 260, 420], bank: [bank(), 160, 300], saksi: [saksi(), 260, 300], ayakta: [insan(false), 200, 340], oturan: [insan(true), 200, 260], kayik: [kayik(false), 90, 200], kayikK: [kayik(true), 60, 200], yat: [yelkenli(false), 60, 240], yatT: [yelkenli(true), 44, 240], yatU: [yelkenliU(), 420, 2600], kayikU: [kayikU(), 260, 1300], feribot: [arabaVapuru(62 / 84), 14, 6000] };
  const matT = tk ? new THREE.ShaderMaterial({ uniforms: Object.assign({}, mat.uniforms, { uTek: { value: tk.doku } }), defines: { TEKNE: 1, BORDA: BORDA_V.toFixed(6) }, vertexShader: VERT, fragmentShader: FRAG, side: THREE.DoubleSide }) : null, KIM = {};
  if (tk) { delete TUR.yat; delete TUR.yatT; const E = Object.assign({}, TUR); for (const k in TUR) delete TUR[k]; for (const id in TB) { TUR['y_' + id] = [limanAg(tk, id, ['kaba', 'bagli'], TB[id][0]), 14, 90]; TUR['i_' + id] = [limanAg(tk, id, ['ince'], TB[id][0], TB[id][1]), 8, 60]; TUR['m_' + id] = [limanAg(tk, id, ['orta'], TB[id][0]), 34, 260]; for (const a of 'yim') KIM[a + '_' + id] = id; } Object.assign(TUR, E); }
  const ekleTur = (k, [g0, max, R], mt) => {
    const g = new THREE.InstancedBufferGeometry();
    if (g0.tekne) { g.setAttribute('position', new THREE.BufferAttribute(g0.P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(g0.N, 4, true)); g.setAttribute('renk', new THREE.BufferAttribute(g0.R, 4, true)); g.setAttribute('uv', new THREE.BufferAttribute(g0.U, 2, true)); g.setIndex(new THREE.BufferAttribute(g0.I, 1)); }
    else { g.setAttribute('position', new THREE.BufferAttribute(g0.p, 3)); g.setAttribute('aN', new THREE.BufferAttribute(g0.n, 3)); g.setAttribute('aC', new THREE.BufferAttribute(g0.c, 4)); }
    const ib = new THREE.InstancedInterleavedBuffer(new Float32Array(max * 12), 12); ib.setUsage(THREE.DynamicDrawUsage); g.setAttribute('iA', new THREE.InterleavedBufferAttribute(ib, 4, 0)); g.setAttribute('iB', new THREE.InterleavedBufferAttribute(ib, 4, 4)); g.setAttribute('iC', new THREE.InterleavedBufferAttribute(ib, 4, 8)); g.instanceCount = 0;
    const m = new THREE.Mesh(g, mt || (g0.tekne ? matT : mat)); m.frustumCulled = false; m.matrixAutoUpdate = m.matrixWorldAutoUpdate = false; m.renderOrder = 412; m.visible = false; group.add(m); TUR[k] = { ad: k, max, R, ib, g, m, tris: g0.tekne ? g0.I.length / 3 : g0.p.length / 9, L: [] };
  };
  for (const k in TUR) ekleTur(k, TUR[k]);
  const ARABA = [[0.62, 0.62, 0.61], [0.62, 0.62, 0.61], [0.30, 0.31, 0.32], [0.05, 0.05, 0.055], [0.30, 0.035, 0.03], [0.04, 0.09, 0.22], [0.36, 0.33, 0.27], [0.12, 0.16, 0.15]], KUMAS = [[0.72, 0.70, 0.64], [0.72, 0.70, 0.64], [0.70, 0.62, 0.46], [0.10, 0.22, 0.42], [0.46, 0.09, 0.06], [0.10, 0.26, 0.16]], GOMLEK = [[0.70, 0.70, 0.68], [0.10, 0.18, 0.36], [0.52, 0.10, 0.08], [0.62, 0.52, 0.30], [0.16, 0.34, 0.30], [0.05, 0.05, 0.06], [0.44, 0.52, 0.62]], PANT = [[0.07, 0.09, 0.15], [0.30, 0.26, 0.19], [0.05, 0.05, 0.055], [0.55, 0.53, 0.48]], KAYIK = [[0.74, 0.73, 0.70], [0.74, 0.73, 0.70], [0.14, 0.32, 0.50], [0.10, 0.28, 0.20], [0.62, 0.46, 0.12]], SERIT = [[0.06, 0.16, 0.38], [0.45, 0.06, 0.04], [0.08, 0.28, 0.16], [0.70, 0.50, 0.08], [0.70, 0.70, 0.68]], CICEK = [[0.62, 0.05, 0.26], [0.70, 0.12, 0.10], [0.72, 0.70, 0.66], [0.62, 0.05, 0.26]], YATS = [[0.06, 0.14, 0.32], [0.70, 0.70, 0.68], [0.32, 0.05, 0.05], [0.05, 0.05, 0.06], [0.10, 0.24, 0.30]];
  const sec = (A, u) => A[Math.min(A.length - 1, (u * A.length) | 0)];

  const kpB = new Map(), kapali = (x, z) => { const k = Math.round(x / 40) + ',' + Math.round(z / 40); let v = kpB.get(k); if (v === undefined) kpB.set(k, v = geo.sd(x, z) > 0 ? geo.enclosure(x, z) : 0); return v; };
  // oyuncuya ayrılmış bağlama yerleri: rıhtımda, önünde altmış metreye kadar şerit boş kalır
  const bosYer = (x, z, en) => { for (const k in YERLER) { const Y = YERLER[k], dx = x - Y.x, dz = z - Y.z, o = dx * Y.nx + dz * Y.nz, y = Math.abs(dz * Y.nx - dx * Y.nz); if (o > -6 && o < 60 && y < (Y.en + en) / 2) return true; } return false; };
  // ---- bir kasabanın eşyası: yollar boyunca bir kez yerleştirilir ----
  const kurulu = new Map();
  function kur(K) {
    const L = {}; for (const k in TUR) if (!TUR[k].sec) L[k] = []; const ek = (tur, x, y, z, a, r, s = 1, r2 = r, mod = 0) => L[tur].push(x, y, z, a, r[0], r[1], r[2], s, r2[0], r2[1], r2[2], mod); const R = K.r * 1.25, teknem = [];
    plan.yollar.forEach((y, yi) => {
      if (y.kir || y.kutu[0] > K.x + R || y.kutu[2] < K.x - R || y.kutu[1] > K.z + R || y.kutu[3] < K.z - R) return; const p = y.p; let s = 0, lam = 6 + 9 * h2(yi, 1, 1), ar = 5, ms = 4, tk = 3, bn = 14, gr = 0, grT = 0, ins = 3;
      for (let k = 0; k + 1 < y.n; k++) {
        const ax = p[k * 2], az = p[k * 2 + 1], dx = p[k * 2 + 2] - ax, dz = p[k * 2 + 3] - az, l = Math.hypot(dx, dz); if (l < 0.01) continue; const ux = dx / l, uz = dz / l; let nx = -uz, nz = ux; if (K.kare ? (Math.floor(ax / KK) !== K.kare[0] || Math.floor(az / KK) !== K.kare[1]) : (y.w > 15 || Math.hypot(ax - K.x, az - K.z) > R)) { s += l; continue; } if (y.sahil && geo.sd(ax + nx * 6, az + nz * 6) < geo.sd(ax - nx * 6, az - nz * 6)) { nx = -nx; nz = -nz; }      // n: rıhtımda denize doğru
        const at = (t, o) => [ax + ux * (t - s) + nx * o, az + uz * (t - s) + nz * o], yaw = Math.atan2(ux, uz), H = (q, j) => h2(Math.round(ax * 3 + q * 7), Math.round(az * 3 + q * 5), j), hw = y.w / 2;
        for (; lam < s + l; lam += y.sahil ? 21 : y.on >= 4 ? 25 : 34) { const yan = y.sahil ? 1 : H(lam, 2) < 0.5 ? 1 : -1, q = at(lam, yan * (y.sahil ? hw + 0.4 : hw - 0.22)), sd = geo.sd(q[0], q[1]); if (sd > -0.7) continue; ek('lamba', q[0], geo.height(q[0], q[1]) - 0.05, q[1], yaw, BEYAZ); }
        if (y.tip === 2 && K.arac > 0.02 && !y.dik) for (; ar < s + l; ar += 5.3) { const u = H(ar, 3); if (u > K.arac * (y.sahil ? 0.50 : y.w > 4.4 ? 0.42 : 0.10)) continue; const yan = y.sahil ? (H(ar, 4) < 0.5 ? 1 : -1) : H(ar, 4) < 0.5 ? 1 : -1, of = y.sahil ? yan * 2.35 : yan * (hw - 0.92), q = at(ar, of); if (geo.sd(q[0], q[1]) > -2) continue; ek('araba', q[0], geo.height(q[0], q[1]), q[1], yaw + (H(ar, 5) < 0.5 ? Math.PI : 0), sec(ARABA, H(ar, 6)), 0.94 + 0.12 * H(ar, 7)); }
        if (y.sahil) {
          // kahve ve lokanta masaları: rıhtımın kara yanında öbek öbek
          for (; ms < s + l; ms += 3.0) { if (h2(yi, Math.floor(ms / 26), 11) > 0.52) continue; const hue = sec(KUMAS, h2(yi, Math.floor(ms / 26), 12)); for (const o of y.tip === 2 ? [-(hw + 0.6)] : [-(hw - 0.4), -(hw - 3.4)]) { if (H(ms + o, 13) < 0.14) continue; const q = at(ms, o); if (plan.yapida(q[0], q[1], 0.9) || geo.sd(q[0], q[1]) > -5) continue; const gy = geo.height(q[0], q[1]); ek('masa', q[0], gy, q[1], yaw + (H(ms, 14) - 0.5) * 0.2, hue, 1, sec([[0.70, 0.70, 0.68], [0.10, 0.22, 0.42], [0.62, 0.10, 0.08]], h2(yi, Math.floor(ms / 26), 15))); for (let t = 0; t < 4; t++) if (H(ms + o, 20 + t) < 0.42) { const a = t * Math.PI / 2, e = 0.74, c = Math.cos(yaw), sn = Math.sin(yaw), lx = Math.sin(a) * e, lz = Math.cos(a) * e; ek('oturan', q[0] + lx * c + lz * sn, gy, q[1] - lx * sn + lz * c, yaw + a + Math.PI, sec(GOMLEK, H(ms, 24 + t)), 1, sec(PANT, H(ms, 28 + t))); } } }
          for (; bn < s + l; bn += 27) { const q = at(bn, hw + 0.2); if (geo.sd(q[0], q[1]) > -1.4 || H(bn, 31) < 0.3) continue; ek('bank', q[0], geo.height(q[0], q[1]), q[1], Math.atan2(nx, nz), AHSAP); }
          for (; ins < s + l; ins += 6.5) { if (H(ins, 32) > 0.36) continue; const q = at(ins, -hw + 1 + H(ins, 33) * (y.w - 0.5)); if (geo.sd(q[0], q[1]) > -1.2) continue; const yur = H(ins, 34) < 0.6; ek('ayakta', q[0], geo.height(q[0], q[1]), q[1], yur ? yaw : H(ins, 35) * 6.28, sec(GOMLEK, H(ins, 36)), 0.93 + 0.12 * H(ins, 37), sec(PANT, H(ins, 38)), yur ? 3 : 0); }
          // rıhtıma bağlı tekneler: kıçtan kara yelkenliler ve kayıklar, öbek öbek; liman çevresinde sık
          for (; tk < s + l;) {
            const q0 = at(tk, 0); let t = -geo.sd(q0[0], q0[1]), kx = q0[0] + nx * t, kz = q0[1] + nz * t; for (let r = 0; r < 4; r++) { const e = geo.shore(kx, kz); kx -= nx * e; kz -= nz * e; } let lim = 1e9; for (const c of K.rihtim || []) lim = Math.min(lim, Math.hypot(kx - c[0], kz - c[1]) / c[2]); if (K.kare) { const e = kapali(kx + nx * 60, kz + nz * 60); lim = e > 0.72 ? 0.3 : e > 0.55 ? 0.8 : 9; } const ticari = kx > 10400 && kx < 12720 && kz > -34200 && kz < -32050, dol = ticari ? 0 : lim < 0.55 ? 0.78 : lim < 0.95 ? 0.42 : K.kare ? 0 : 0.06; if (ticari && kapali(kx + nx * 60, kz + nz * 60) > 0.6 && geo.sd(kx + nx * 72, kz + nz * 72) > 14) { tk += 19; let u = 1e9; for (const o of teknem) u = Math.min(u, Math.hypot(o[0] - kx - nx * 37, o[1] - kz - nz * 37)); if (u > 30 && H(tk, 60) < 0.7) { teknem.push([kx + nx * 37, kz + nz * 37, 14, 62, Math.atan2(nx, nz)]); ek('feribot', kx + nx * 37, 0, kz + nz * 37, Math.atan2(nx, nz), BEYAZ, 1, BEYAZ, 2); } continue; } if (tk >= grT) { gr = h2(yi, Math.round(tk), 41); grT = tk + 16 + 30 * h2(yi, Math.round(tk), 42); } const buyuk = gr < (K.kare ? 0.74 : 0.46), tas0 = buyuk && tk ? sec(LIMAN, H(tk, 43)) : null, tas = tas0 === 'b55' && H(tk, 57) > 0.35 ? 'b76' : tas0, ad = tas ? 'y_' + tas : buyuk ? (H(tk, 43) < 0.55 ? 'yat' : 'yatT') : H(tk, 43) < 0.6 ? 'kayik' : 'kayikK', olc = tas ? 1 : buyuk ? 0.86 + 0.30 * H(tk, 44) : 0.86 + 0.42 * H(tk, 44), boy = tas ? TB[tas][0] : (buyuk ? 11.5 : 5.8) * olc, en = (tas ? TB[tas][1] : (buyuk ? 3.8 : 2.05) * olc) + (buyuk ? 0.75 : 0.55);
            tk += en; if (gr > 0.86 || H(tk, 45) > dol) { tk += 1.5; continue; }
            if (Math.abs(geo.shore(kx, kz)) > 1.6 || Math.hypot(kx - q0[0], kz - q0[1]) > 80 || (K.kare && Math.max(Math.abs(kx - K.x), Math.abs(kz - K.z)) > KK / 2 + 60)) continue;      // izdüşüm rıhtıma oturmadıysa (karşı koya atladıysa) orada tekne olmaz
            const of = boy / 2 + (tas === 'b137' ? 3.2 : buyuk ? 1.9 : 0.9), x = kx + nx * of, z = kz + nz * of; if (geo.sd(x + nx * boy * 0.5, z + nz * boy * 0.5) < 2.5 || geo.shore(x, z) < boy * 0.30) continue; let cak = bosYer(x, z, en); if (!cak) for (const o of teknem) if (Math.hypot(o[0] - x, o[1] - z) < (o[2] + en) * 0.5 + 0.2) { cak = true; break; } if (cak) continue; teknem.push([x, z, en, boy, Math.atan2(nx, nz)]);
            if (tas) ek(ad, x, 0, z, Math.atan2(nx, nz) + (H(tk, 46) - 0.5) * 0.06, ACIK[tas] ? sec(TINT, H(tk, 47)) : TINT[0], 1, sec(YATS, H(tk, 48)), 2); else if (buyuk) ek(ad, x, 0, z, Math.atan2(nx, nz) + (H(tk, 46) - 0.5) * 0.06, sec(ARABA, 0.1 + 0.05 * H(tk, 47)), olc, sec(YATS, H(tk, 48)), 2); else ek(ad, x, 0, z, Math.atan2(nx, nz) + (H(tk, 46) - 0.5) * 0.12 + (H(tk, 49) < 0.3 ? Math.PI : 0), sec(KAYIK, H(tk, 47)), olc, sec(SERIT, H(tk, 48)), 2);
          }
        } else if (y.tip === 1) for (; bn < s + l; bn += 9) { if (H(bn, 51) > 0.34) continue; const yan = H(bn, 52) < 0.5 ? 1 : -1, q = at(bn, yan * (hw - 0.32)); if (plan.yapida(q[0], q[1], 0.05)) continue; ek('saksi', q[0], geo.height(q[0], q[1]) - 0.04, q[1], H(bn, 53) * 6.28, sec(CICEK, H(bn, 54)), 0.62 + 0.5 * H(bn, 55)); }
        s += l;
      }
    });
    // mendirek: iç yanında kıçtan kara yelkenliler ve kayıklar, üstünde lambalar, balıkçılar, gezinenler
    if (!K.kare) for (const m of PARCA) { if (Math.hypot(m.x - K.x, m.z - K.z) > R + 260) continue; let yk = null; for (const k2 of plan.kasabalar) if (k2.tarz !== 'kent' && (!yk || Math.hypot(m.x - k2.x, m.z - k2.z) < Math.hypot(m.x - yk.x, m.z - yk.z))) yk = k2; if (yk !== K) continue;
      const I = m.m.ic, nx = -m.uz * I, nz = m.ux * I, B0 = m.a * 2, yaw = Math.atan2(m.ux, m.uz), at = (t, o) => [m.ax + m.ux * t + nx * o, m.az + m.uz * t + nz * o], H = (q, j) => h2(Math.round(m.ax + q * 7), Math.round(m.az + q * 5), j), gy = m.kot + 0.02;
      for (let q = 7; q < B0 - 3; q += 23) { const p = at(q, -(m.b - 1.1) * (m.tas ? -0.2 : 1)); ek('lamba', p[0], gy, p[1], yaw, BEYAZ); }
      for (let q = 5; q < B0 - 4; q += 8.5) { if (H(q, 71) > 0.34) continue; const kn = H(q, 72) < 0.5, p = at(q, kn ? m.b - 0.6 : (H(q, 73) - 0.5) * m.b); ek('ayakta', p[0], gy, p[1], kn ? Math.atan2(nx, nz) : yaw + (H(q, 74) < 0.5 ? Math.PI : 0), sec(GOMLEK, H(q, 75)), 0.93 + 0.12 * H(q, 76), sec(PANT, H(q, 77)), kn ? 0 : 3); }
      for (let q = (m.i ? 9 : 16); q < B0 - 9;) { const u = H(q, 80), tas0 = u < 0.72 ? sec(LIMAN, H(q, 81)) : null, tas = tas0 === 'b55' ? 'b76' : tas0, boy = tas && TB[tas] ? TB[tas][0] : 6.2, en = (tas && TB[tas] ? TB[tas][1] : 2.2) + 0.8; q += en / 2; const p = at(q, m.b + boy / 2 + (tas === 'b137' ? 3.2 : tas ? 1.7 : 0.8)), a = Math.atan2(nx, nz); q += en / 2; if (H(q, 82) > 0.80) { q += 2.4; continue; } if (bosYer(p[0], p[1], en) || geo.shore(p[0], p[1]) < boy * 0.42) continue; let c = false; for (const o of teknem) if (Math.hypot(o[0] - p[0], o[1] - p[1]) < (o[2] + en) * 0.5 + 0.3) { c = true; break; } if (c) continue; teknem.push([p[0], p[1], en, boy, a]);
        if (tas && TB[tas]) ek('y_' + tas, p[0], 0, p[1], a + (H(q, 83) - 0.5) * 0.05, ACIK[tas] ? sec(TINT, H(q, 84)) : TINT[0], 1, sec(YATS, H(q, 85)), 2); else ek('kayik', p[0], 0, p[1], a + (H(q, 83) - 0.5) * 0.1, sec(KAYIK, H(q, 84)), boy / 5.8, sec(SERIT, H(q, 85)), 2); }
    }
    const o = { K, tekne: teknem }; for (const k in L) o[k] = new Float32Array(L[k]); return o;
  }
  // büyük kentin kıyısı: 900 m'lik kareler, her biri kendi eşyasını taşır; tekneler yalnız kapalı koylarda (yat limanları) bağlanır
  const KK = 900, yerler = plan.kasabalar.filter((k) => k.tarz !== 'kent'), kk = new Set(); for (const y of plan.yollar) if (y.sahil && y.w > 15) for (let k = 0; k < y.n; k++) { const i = Math.floor(y.p[k * 2] / KK), j = Math.floor(y.p[k * 2 + 1] / KK), ad = 'kent ' + i + ' ' + j; if (kk.has(ad)) continue; kk.add(ad); yerler.push({ ad, x: (i + 0.5) * KK, z: (j + 0.5) * KK, r: 640, arac: 0.9, kare: [i, j], rihtim: [] }); }
  const bugun = new THREE.Vector2(1e12, 1e12); let kR0 = 1, halkVar = false;
  function topla(ax, az, kR) {      // kameranın yakınındaki örnekler tek tampona
    bugun.set(ax, az); kR0 = kR; const UZ = { yatU: tk ? Object.keys(TB).map((i) => 'y_' + i) : ['yat', 'yatT'], kayikU: ['kayik', 'kayikK'] };
    for (const k in TUR) {
      const T = TUR[k], A = T.ib.array, kim = KIM[k], src = kim ? ['y_' + kim] : T.src || UZ[k] || [k], ic = (q) => { if (halkVar && (k === 'ayakta' || k === 'oturan')) return HR * Math.max(kR, 0.6); if (kim) return k[0] === 'm' ? TUR['y_' + kim].son : 0; if (!UZ[k]) return 0; const t = TUR[KIM[q] ? 'm_' + KIM[q] : q]; return t.son || t.R; }; let R = T.R * Math.max(kR, 0.6), n = 0;
      for (let tur = 0; tur < 4; tur++) {      // sığmazsa yarıçap küçülür: önce en yakındakiler
        n = 0; let say = 0; const R2 = R * R; for (const o of kurulu.values()) { if (!o || Math.hypot(o.K.x - ax, o.K.z - az) > o.K.r * 1.3 + R) continue; for (const q0 of src) { const a = o[q0], i2 = ic(q0) * ic(q0); for (let i = 0; i < a.length; i += 12) { if (T.sec && !T.sec(a, i)) continue; const dx = a[i] - ax, dz = a[i + 2] - az, d2 = dx * dx + dz * dz; if (d2 > R2 || d2 < i2) continue; say++; if (n >= T.max) continue; const q = n * 12; for (let c = 0; c < 12; c++) A[q + c] = a[i + c]; A[q] = dx; A[q + 2] = dz; if (k === 'yatU' && KIM[q0]) { const id = KIM[q0], b = BRENK[id]; A[q + 4] *= b[0]; A[q + 5] *= b[1]; A[q + 6] *= b[2]; A[q + 7] = TB[id][0] / 11.5; } n++; } } }
        if (say <= T.max) break; R *= Math.min(0.92, Math.sqrt(T.max / say));
      }
      T.son = R; T.g.instanceCount = n; T.m.visible = n > 0; T.ib.clearUpdateRanges(); T.ib.addUpdateRange(0, n * 12); T.ib.needsUpdate = true; T.n = n;
    }
  }
  // bağlı teknelerin yükseklik haritasındaki izi: biçimli dörtgen, renk = üst yüzeyin yüksekliği
  const tkMat = new THREE.ShaderMaterial({ uniforms: { uS: { value: 1 } }, vertexShader: 'attribute vec4 iT; attribute vec2 iU; uniform float uS; varying vec2 vQ; flat varying float vH; void main() { vQ = position.xy * 2.0; vec2 l = vec2(position.x * iT.z, position.y * iT.w); float c = cos(iU.x), s = sin(iU.x); vH = iU.y; gl_Position = vec4((vec2(l.x * c + l.y * s, -l.x * s + l.y * c) + iT.xy) * uS, 0.0, 1.0); }',
    fragmentShader: 'varying vec2 vQ; flat varying float vH; void main() { float w = vQ.y < 0.1 ? 1.0 : sqrt(max(1.0 - (vQ.y - 0.1) * (vQ.y - 0.1) / 0.81, 0.0)); if (abs(vQ.x) > w) discard; gl_FragColor = vec4(vH, 0.0, 0.0, 1.0); }', blending: THREE.CustomBlending, blendEquation: THREE.MaxEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, depthTest: false, depthWrite: false, side: THREE.DoubleSide });
  const tkG = new THREE.InstancedBufferGeometry(), tA = new THREE.InstancedBufferAttribute(new Float32Array(900 * 4), 4), tB = new THREE.InstancedBufferAttribute(new Float32Array(900 * 2), 2), tkS = new THREE.Scene(); tA.setUsage(THREE.DynamicDrawUsage); tB.setUsage(THREE.DynamicDrawUsage); tkG.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0]), 3)); tkG.setIndex([0, 1, 2, 0, 2, 3]); tkG.setAttribute('iT', tA); tkG.setAttribute('iU', tB); { const m = new THREE.Mesh(tkG, tkMat); m.frustumCulled = false; tkS.add(m); }
  function drawOcc(renderer, cam, rt, ax, az, boy) {
    let n = 0; const h = boy / 2 + 40; for (const o of kurulu.values()) if (o) for (const t of o.tekne) { const dx = t[0] - ax, dz = t[1] - az; if (Math.abs(dx) > h || Math.abs(dz) > h || n >= 900) continue; tA.array.set([dx, dz, t[2] * 0.86, t[3]], n * 4); tB.array[n * 2] = t[4]; tB.array[n * 2 + 1] = t[3] > 30 ? 9.5 : t[3] > 8.5 ? 1.35 : 0.85; n++; }
    if (!n) return; for (const a of [tA, tB]) { a.clearUpdateRanges(); a.addUpdateRange(0, n * a.itemSize); a.needsUpdate = true; } tkG.instanceCount = n; tkMat.uniforms.uS.value = 2 / boy; const ac = renderer.autoClear; renderer.autoClear = false; renderer.setRenderTarget(rt); renderer.render(tkS, cam); renderer.autoClear = ac;
  }
  // ayakta ve oturanların yere düşen gölgesi: dik kapsülün güneş yönünde uzayan, uzadıkça yumuşayan izi
  function golgeKur() {
    const g = new THREE.InstancedBufferGeometry(), M = 240, ib = new THREE.InstancedInterleavedBuffer(new Float32Array(M * 4), 4); ib.setUsage(THREE.DynamicDrawUsage); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.setAttribute('iG', new THREE.InterleavedBufferAttribute(ib, 4, 0)); g.instanceCount = 0;
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: Object.assign({ uOff }, pick('uKeyDir', 'uNoiseTex', 'uCloudWind', 'uTime', 'uCloud', 'uCloudK', 'uNight', 'uOccTex', 'uOccUV')), transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.ZeroFactor, blendDst: THREE.SrcColorFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4, side: THREE.DoubleSide,
      vertexShader: 'attribute vec4 iG; uniform vec3 uKeyDir, uOff; varying vec2 vQ; varying vec3 vW; flat varying float vL; void main() { vec2 d = -normalize(uKeyDir.xz + 1e-5), y = vec2(-d.y, d.x); float L = min(iG.w * length(uKeyDir.xz) / max(uKeyDir.y, 0.05), 9.0), b = 0.55 + L * 0.06; vL = L; vQ = vec2(position.x * b, mix(-0.5, L + 0.6, position.y)); vW = vec3(iG.x, iG.y + 0.03, iG.z) + uOff; vec3 w = vW + vec3(d.x * vQ.y + y.x * vQ.x, 0.0, d.y * vQ.y + y.y * vQ.x); gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0); }',
      fragmentShader: `uniform vec3 uKeyDir; uniform vec2 uCloudWind; uniform sampler2D uNoiseTex; uniform float uTime, uCloud, uCloudK, uNight; varying vec2 vQ; varying vec3 vW; flat varying float vL;\n${CLOUD_SHADOW}\n${OCC_SHADOW}\nvoid main() { float t = clamp(vQ.y / max(vL, 0.01), 0.0, 1.0), r = mix(0.24, 0.15, t), d = length(vec2(vQ.x, vQ.y - clamp(vQ.y, 0.0, vL))), p = 0.05 + 0.035 * max(vQ.y, 0.0), a = 1.0 - smoothstep(r - p, r + p, d), te = 0.45 * exp(-dot(vQ, vQ) * 9.0), sh = cloudShadow(vW) * occShadowJ(vW + vec3(0.0, 0.9, 0.0), uKeyDir, vec3(0.0)); gl_FragColor = vec4(vec3((1.0 - 0.62 * a * sh * smoothstep(0.03, 0.12, uKeyDir.y) * (1.0 - 0.7 * uNight)) * (1.0 - te)), 1.0); }` }));
    m.frustumCulled = false; m.matrixAutoUpdate = m.matrixWorldAutoUpdate = false; m.renderOrder = 430; m.visible = false; group.add(m);
    return { doldur() { let n = 0; for (const k in TUR) if (TUR[k].sec) { const T = TUR[k], A = T.ib.array; for (let i = 0; i < T.n && n < M; i++, n++) ib.array.set([A[i * 12], A[i * 12 + 1], A[i * 12 + 2], T.oturan ? 1.15 : 1.6 * A[i * 12 + 7]], n * 4); } g.instanceCount = n; m.visible = n > 0; ib.clearUpdateRanges(); ib.addUpdateRange(0, n * 4); ib.needsUpdate = true; } };
  }
  let insanGolge = null;
  // gerçek insan biçimleri yüklenince devreye girer
  function halkEkle(h) {
    const mH = new THREE.ShaderMaterial({ uniforms: Object.assign({}, mat.uniforms, { uTek: { value: h.doku } }), defines: { TEKNE: 1, HALK: 1, BORDA: '2.0' }, vertexShader: VERT, fragmentShader: FRAG, side: THREE.DoubleSide }), kim = ['kaptan', 'kadin', 'genc', 'adam'], sans = (a, i, k) => h2(Math.round(a[i] * 10), Math.round(a[i + 2] * 10), k);
    for (const g0 of h.L) { const k = 'h_' + g0.kisi + '_' + g0.poz, pi = kim.indexOf(g0.kisi), ot = g0.poz === 'otur', yu = g0.poz === 'yuru', iki = g0.poz === 'dur2'; ekleTur(k, [g0, 36, HR], mH); TUR[k].src = [ot ? 'oturan' : 'ayakta']; TUR[k].oturan = ot; TUR[k].sec = (a, i) => Math.min(3, sans(a, i, 91) * 4 | 0) === pi && (ot || (yu ? a[i + 11] > 2.5 : a[i + 11] < 2.5 && (sans(a, i, 92) < 0.5) === iki)); }
    insanGolge = golgeKur(); halkVar = true; bugun.set(1e12, 1e12);
  }
  for (const K of plan.kasabalar) { const t = geo.towns.find((q) => q.ad === K.ad); K.rihtim = t && t.rihtim && t.rihtim.length ? t.rihtim : [[K.lx, K.lz, Math.min(260, K.r * 0.5)]]; }
  const S = {
    group, TUR, kurulu, drawOcc, halkEkle, version: 0, setVisible(v) { group.visible = v; }, reset() { bugun.set(1e12, 1e12); }, get tris() { let t = 0; for (const k in TUR) t += TUR[k].n * TUR[k].tris || 0; return t; }, set hs(v) { uHs.value = v; },
    // en yakın bağlı tekne: çarpışma denetimi için [x, z, en, boy, yön] listesi
    yakinTekne(x, z, R) { const L = []; for (const o of kurulu.values()) { if (!o || Math.hypot(o.K.x - x, o.K.z - z) > o.K.r * 1.3 + R + 60) continue; for (const t of o.tekne) if (Math.hypot(t[0] - x, t[1] - z) < R) L.push(t); } return L; },
    update(ax, az, org, now, camera, kR) {
      let yeni = false; for (const K of yerler) { const d = Math.hypot(K.x - ax, K.z - az) - K.r; if (d < 2600 && !kurulu.has(K.ad)) { kurulu.set(K.ad, kur(K)); yeni = true; if (!now) break; } else if (d > 5200 && kurulu.has(K.ad)) kurulu.delete(K.ad); } if (yeni) S.version++;
      if (yeni || Math.hypot(ax - bugun.x, az - bugun.y) > (halkVar ? 18 : 45) || kR !== kR0) { topla(ax, az, kR); if (insanGolge) insanGolge.doldur(); } uOff.value.set(bugun.x - org.x, 0, bugun.y - org.z);
    },
  };
  return S;
}
