// Körfezin deniz trafiği: Pire'den adalara hidrofil ve hızlı katamaran, Aegina'ya araba vapuru, Kikladlar'a büyük yolcu gemisi, yük gemileri ve
// Pire açığında demirde bekleyen gemiler. Hatlar gerçek yollardır (hidrofil Tselevinia geçidinden, Spathi ile Skilli arasından geçer).
// Yerleri saate bağlıdır: her sefer kalkış saatinden beri aldığı yoldadır; vardiyada zaman atlansa da trafik yerli yerindedir.
// Biçimler burada tasarlanmıştır; hiçbir şirketin adı, boyası ya da gemisi değildir.
import { THREE, DEG, U, uni, clamp } from './lib.js';
import { Bicim, tekneK, feribot, sokakMalzeme } from './sokak.js';
import { HYDRA, AEGINA } from './tarife.js';

const KN = 0.514444, AK = [0.78, 0.78, 0.76], KOYU = [0.030, 0.034, 0.040], GRI = [0.40, 0.41, 0.42];
// boy, en, su çekimi (m), hız (knot), iz: köpük izinin gücü, dalga: açtığı dalganın yüksekliği (m)
export const GEMI = {
  hidrofil: { ad: 'hidrofil', boy: 35, en: 9.8, kn: 33, iz: 0.9, dalga: 0.35 },
  hizli: { ad: 'hızlı katamaran', boy: 42, en: 11, kn: 31, iz: 1.0, dalga: 0.55 },
  araba: { ad: 'araba vapuru', boy: 84, en: 17.6, kn: 15.5, iz: 0.8, dalga: 0.6 },
  yolcu: { ad: 'büyük yolcu gemisi', boy: 160, en: 25, kn: 22, iz: 1.0, dalga: 0.9 },
  yuk: { ad: 'yük gemisi', boy: 178, en: 28, kn: 11.5, iz: 0.55, dalga: 0.6 },
};
const pencere = (b, x, y0, z0, z1, h, n, bosluk = 0.35) => { const L = (z1 - z0) / n; for (let k = 0; k < n; k++) for (const s of [-1, 1]) b.kutu(s * x, y0, z0 + (k + 0.5) * L, 0.08, h, L * (1 - bosluk), KOYU, 2); };

// su üstünde giden hidrofil: V kanatlar suyu yarar, gövde yukarıda
function hidrofil() {
  const b = new Bicim(), L = 34, y0 = 1.15, bant = [0.30, 0.035, 0.03], uc = (t) => t < 0.62 ? 0.94 + 0.06 * Math.sin(t / 0.62 * 1.57) : Math.pow(Math.max(0, Math.cos((t - 0.62) / 0.38 * 1.5708)), 0.62) + 0.012;
  const K = tekneK(L, 5.7, (t) => 2.35 + 0.75 * Math.pow(t, 2.2), 0.55, 14, uc).map(([z, A]) => [z, A.map(([x, y]) => [x, y + y0])]); b.govde(K, (j) => j < 1 ? [AK, 0] : j < 2 ? [bant, 0] : [AK, 0]); for (let i = 0; i < 14; i++) { const [za, A] = K[i], [zb, C] = K[i + 1]; b.dort([-A[0][0], A[0][1] - 0.05, za], [A[0][0], A[0][1] - 0.05, za], [C[0][0], C[0][1] - 0.05, zb], [-C[0][0], C[0][1] - 0.05, zb], [0.50, 0.51, 0.50]); }
  { const A = K[0][1], z = K[0][0]; b.dort([A[0][0], A[0][1], z], [A[3][0], A[3][1], z], [-A[3][0], A[3][1], z], [-A[0][0], A[0][1], z], AK); }
  // salonlar: önde alçak, ortada yüksek, arkada; kavisli büyük camlar
  b.kutu(0, 3.45, 5.2, 4.6, 1.75, 11.5, AK, 0, 0.93); b.kutu(0, 3.45, -6.6, 4.8, 1.95, 11.0, AK, 0, 0.94); pencere(b, 2.24, 4.0, 0.0, 10.4, 0.80, 7, 0.22); pencere(b, 2.36, 4.05, -11.6, -1.6, 0.85, 7, 0.22);
  b.kutu(0, 5.15, 6.4, 3.7, 1.55, 4.0, AK, 0, 0.86); b.kutu(0, 5.62, 8.36, 3.1, 0.75, 0.16, KOYU, 2); for (const s of [-1, 1]) b.kutu(s * 1.76, 5.62, 6.7, 0.08, 0.72, 2.9, KOYU, 2);      // köprü üstü
  b.kutu(0, 5.35, -7.2, 2.6, 0.9, 5.0, GRI, 0, 0.8); b.kutu(-0.7, 6.2, -8.2, 0.7, 0.8, 1.2, bant, 0, 0.8); b.kutu(0.7, 6.2, -8.2, 0.7, 0.8, 1.2, bant, 0, 0.8); b.boru(0, 6.6, 5.6, 0, 9.6, 5.0, 0.10, 0.05, 5, AK); b.kutu(0, 8.4, 5.2, 1.8, 0.14, 0.3, AK);
  for (const s of [-1, 1]) { for (let i = 0; i < 9; i++) { const z = -15.5 + i * 1.6; b.boru(s * 2.55, 3.45, z, s * 2.55, 4.4, z, 0.03, 0.03, 3, AK, 5); } b.boru(s * 2.55, 4.4, -15.5, s * 2.55, 4.4, -2.7, 0.025, 0.025, 3, AK, 5); }
  // kanatlar: baş ve kıç, V biçimli, dikmeleriyle; uçları suda
  for (const [z, w] of [[9.6, 4.9], [-11.8, 4.6]]) for (const s of [-1, 1]) { b.dort([s * 1.5, 1.9, z + 0.6], [s * 1.5, 1.9, z - 0.6], [s * w, -0.35, z - 0.75], [s * w, -0.35, z + 0.45], [0.46, 0.47, 0.48], 5); b.dort([s * 0.2, -0.7, z + 0.6], [s * 0.2, -0.7, z - 0.6], [s * w, 0.55, z - 0.7], [s * w, 0.55, z + 0.4], [0.42, 0.43, 0.44], 5); b.boru(s * 1.9, 2.4, z, s * 2.2, -0.6, z - 0.2, 0.16, 0.10, 5, [0.42, 0.43, 0.44], 5); }
  fener(b, 2.4, 5.4, 6.0, 9.4, 5.0, -16.8, 3.7); return b.geo();
}
// yan yana iki ince gövde, üstünde iki katlı salon
function hizli() {
  const b = new Bicim(), L = 41, serit = [0.02, 0.13, 0.17], uc = (t) => t < 0.70 ? 1 : Math.pow(Math.max(0, Math.cos((t - 0.70) / 0.30 * 1.5708)), 0.6) + 0.01;
  const K = tekneK(L, 2.7, (t) => 3.0 + 0.9 * t * t, 1.3, 12, uc); for (const s of [-1, 1]) { const H = K.map(([z, A]) => [z, A]); b.ot = s * 4.05; for (let i = 0; i < 12; i++) { const [za, A] = H[i], [zb, C] = H[i + 1]; for (let j = 0; j + 1 < A.length; j++) for (const m of [-1, 1]) { const q = [[m * A[j][0] + s * 4.05, A[j][1], za], [m * C[j][0] + s * 4.05, C[j][1], zb], [m * C[j + 1][0] + s * 4.05, C[j + 1][1], zb], [m * A[j + 1][0] + s * 4.05, A[j + 1][1], za]]; b.dort(...(m > 0 ? q : q.reverse()), j < 1 ? serit : j < 3 ? AK : [0.10, 0.03, 0.03]); } } b.kutu(s * 4.05, 0.1, -L / 2, 2.6, 2.9, 0.15, AK); }
  b.kutu(0, 2.7, -3.0, 10.7, 0.8, 34, AK, 0, 0.99); b.kutu(0, 3.5, -3.6, 10.0, 2.5, 29, AK, 0, 0.95); b.kutu(0, 6.0, -5.2, 9.0, 2.4, 22, AK, 0, 0.93); b.kutu(0, 8.35, 1.4, 6.6, 1.9, 6.4, AK, 0, 0.82); b.kutu(0, 3.2, 14.2, 9.6, 1.7, 7.0, AK, 0, 0.55);
  pencere(b, 4.94, 4.2, -17.6, 10.4, 1.05, 14, 0.16); pencere(b, 4.42, 6.7, -15.6, 5.2, 1.0, 11, 0.16); b.kutu(0, 4.3, 10.95, 7.8, 1.1, 0.16, KOYU, 2); b.kutu(0, 6.7, 5.72, 7.0, 1.0, 0.16, KOYU, 2); b.kutu(0, 9.0, 4.46, 5.2, 0.85, 0.16, KOYU, 2); for (const s of [-1, 1]) { b.kutu(s * 3.05, 9.0, 1.8, 0.10, 0.8, 4.8, KOYU, 2); b.kutu(s * 3.6, 6.2, -17.2, 1.3, 3.4, 2.6, serit, 0, 0.75); }
  b.boru(0, 10.2, 0.4, 0, 14.4, -0.4, 0.14, 0.07, 5, AK); b.kutu(0, 12.2, 0, 2.6, 0.18, 0.35, AK); fener(b, 5.2, 7.6, 4.0, 14.2, -0.4, -20.4, 4.4); return b.geo();
}
function yolcu() {
  const b = new Bicim(), L = 158, govde = [0.018, 0.045, 0.11], uc = (t) => t < 0.10 ? 0.90 + t : t < 0.68 ? 1 : Math.pow(Math.max(0, Math.cos((t - 0.68) / 0.32 * 1.5708)), 0.72) + 0.008, K = tekneK(L, 25, (t) => 9.6 + 2.6 * Math.pow(Math.max(0, t - 0.6) / 0.4, 2), 5.5, 18, uc);
  b.govde(K, (j) => j < 2 ? [govde, 0] : [[0.20, 0.03, 0.028], 0]); { const A = K[0][1], z = K[0][0]; b.dort([A[0][0], A[0][1], z], [A[3][0], A[3][1], z], [-A[3][0], A[3][1], z], [-A[0][0], A[0][1], z], govde); } for (let i = 0; i < 18; i++) { const [za, A] = K[i], [zb, C] = K[i + 1]; b.dort([-A[0][0], A[0][1] - 0.6, za], [A[0][0], A[0][1] - 0.6, za], [C[0][0], C[0][1] - 0.6, zb], [-C[0][0], C[0][1] - 0.6, zb], [0.14, 0.24, 0.20]); }
  const kat = [[9.4, -2, 118, 24.4], [12.2, -3, 114, 24.2], [15.0, -4, 108, 23.6], [17.8, 2, 92, 22.6], [20.6, 10, 66, 20.8]]; for (const [y, z, d, w] of kat) { b.kutu(0, y, z, w, 2.8, d, AK, 0, 0.995); b.kutu(0, y + 2.62, z, w + 0.9, 0.16, d + 1.2, [0.70, 0.70, 0.69]); pencere(b, w / 2 + 0.02, y + 0.95, z - d / 2 + 4, z + d / 2 - 4, 1.0, Math.round(d / 4.6), 0.42); }
  b.kutu(0, 23.4, 36, 18, 3.0, 13, AK, 0, 0.94); b.kutu(0, 24.4, 42.3, 16.4, 1.2, 0.2, KOYU, 2); for (const s of [-1, 1]) { b.kutu(s * 8.7, 24.4, 37, 0.12, 1.15, 10, KOYU, 2); b.kutu(s * 11.0, 23.3, 38, 4.6, 0.3, 3.2, AK); for (let k = 0; k < 6; k++) { b.kutu(s * 11.9, 17.2, -34 + k * 12, 1.9, 1.7, 8.0, [0.62, 0.22, 0.04], 0, 0.86); b.kutu(s * 11.9, 18.9, -34 + k * 12, 1.5, 0.6, 7.0, AK, 0, 0.8); } }
  b.kutu(0, 23.2, -24, 7.6, 8.4, 11, govde, 0, 0.82); b.kutu(0, 30.6, -24, 6.6, 1.1, 9.4, [0.03, 0.03, 0.03], 0, 0.95); b.kutu(0, 26.6, -24, 7.4, 1.5, 10.6, [0.70, 0.70, 0.68], 0, 0.97); b.boru(0, 26.2, 34, 0, 37, 32.6, 0.4, 0.16, 6, AK); b.kutu(0, 32, 33.2, 6, 0.3, 0.7, AK); b.kutu(0, 9, -76, 15, 5.4, 0.6, [0.44, 0.45, 0.45]); fener(b, 12, 24.2, 40, 36.6, 32.6, -78.4, 13); return b.geo();
}
function yuk() {
  const b = new Bicim(), L = 176, govde = [0.035, 0.037, 0.042], uc = (t) => t < 0.12 ? 0.72 + 2.3 * t : t < 0.80 ? 1 : Math.pow(Math.max(0, Math.cos((t - 0.80) / 0.20 * 1.5708)), 0.62) + 0.01, K = tekneK(L, 28, (t) => 7.2 + (t > 0.93 ? 2.6 : 0), 7, 22, uc);
  b.govde(K, (j) => j < 2 ? [govde, 0] : [[0.21, 0.035, 0.03], 0]); { const A = K[0][1], z = K[0][0]; b.dort([A[0][0], A[0][1], z], [A[3][0], A[3][1], z], [-A[3][0], A[3][1], z], [-A[0][0], A[0][1], z], govde); } for (let i = 0; i < 22; i++) { const [za, A] = K[i], [zb, C] = K[i + 1]; b.dort([-A[0][0], A[0][1] - 0.4, za], [A[0][0], A[0][1] - 0.4, za], [C[0][0], C[0][1] - 0.4, zb], [-C[0][0], C[0][1] - 0.4, zb], [0.21, 0.075, 0.05]); }
  for (let k = 0; k < 5; k++) { b.kutu(0, 6.8, -38 + k * 23, 18, 2.4, 17.5, [0.24, 0.10, 0.07]); b.kutu(0, 9.2, -38 + k * 23, 18.6, 0.35, 18.1, [0.30, 0.13, 0.09]); } for (let k = 0; k < 4; k++) { const z = -26.5 + k * 23; b.kutu(0, 6.8, z, 2.3, 11, 2.3, [0.62, 0.50, 0.20]); b.boru(0, 17.6, z, k % 2 ? 11 : -11, 21, z + 2, 0.55, 0.3, 5, [0.62, 0.50, 0.20]); }
  b.kutu(0, 6.8, -70, 22, 5.6, 15, AK); b.kutu(0, 12.4, -70, 17, 11.4, 12, AK, 0, 0.97); b.kutu(0, 23.8, -68.6, 24, 2.7, 8, AK, 0, 0.95); b.kutu(0, 24.7, -64.65, 21, 1.1, 0.2, KOYU, 2); for (let q = 0; q < 4; q++) { b.kutu(0, 13.6 + q * 2.75, -63.95, 14.5, 0.95, 0.14, KOYU, 2); pencere(b, 8.42, 13.6 + q * 2.75, -75, -65, 0.95, 4, 0.5); }
  b.kutu(0, 12.4, -80, 6.4, 13.5, 6.4, [0.10, 0.11, 0.13], 0, 0.9); b.kutu(0, 20.5, -80, 6.3, 2.0, 6.3, [0.55, 0.42, 0.06], 0, 0.97); b.boru(0, 26, -68, 0, 34, -68, 0.35, 0.14, 5, AK); b.boru(0, 9, 80, 0, 20, 80, 0.35, 0.18, 5, [0.62, 0.50, 0.20]); for (const s of [-1, 1]) b.kutu(s * 10.6, 13.2, -72, 2.0, 1.7, 7, [0.62, 0.22, 0.04], 0, 0.86); fener(b, 12, 24.6, -66, 33.6, -68, -87.8, 9); return b.geo();
}
// seyir fenerleri: borda (kırmızı iskele −x? z ileri: sancak −x), silyon ve pupa. m = 7: yalnız gece ışır, kendi renginde
function fener(b, x, y, z, ys, zs, zp, yp) { b.kutu(x, y, z, 0.5, 0.45, 0.6, [1.0, 0.03, 0.02], 7); b.kutu(-x, y, z, 0.5, 0.45, 0.6, [0.02, 0.85, 0.22], 7); b.kutu(0, ys, zs, 0.5, 0.5, 0.5, [1, 0.95, 0.85], 7); b.kutu(0, yp, zp, 0.5, 0.5, 0.4, [1, 0.95, 0.85], 7); }

// hatlar: noktalar (mutlak m). saatler: gidiş ve dönüş kalkışları
const KIKLAD = [[10560, -31650], [10500, -29800], [14500, -22000], [24500, -8000], [44000, 9000]];
const YUKH = [[7200, 34000], [11800, 9000], [13600, -9000], [9000, -26500]];
const HAT = [
  { tip: 'hidrofil', yol: HYDRA, git: [8.0, 9.5, 11.33, 13.0, 14.5, 16.25, 18.0], don: [9.25, 10.83, 12.5, 14.17, 15.75, 17.5, 19.0] }, { tip: 'hizli', yol: HYDRA, git: [10.33, 12.08, 15.25, 17.17], don: [11.75, 13.5, 16.58, 18.5] },
  { tip: 'araba', yol: AEGINA, git: [7.5, 8.75, 9.83, 10.75, 12.0, 13.25, 14.5, 15.75, 17.0, 18.5], don: [8.0, 9.25, 10.25, 11.25, 12.5, 13.75, 15.0, 16.25, 17.5, 19.0] },
  { tip: 'yolcu', yol: KIKLAD, git: [7.42, 10.17, 12.5, 17.0, 17.5], don: [9.5, 13.0, 15.5, 18.2, 21.0] }, { tip: 'yuk', yol: YUKH, git: [9.6, 13.2, 17.4], don: [8.4, 11.4, 15.6] },
];
const DEMIR = [[3900, -26800, 0.4], [6100, -25300, 0.7], [7700, -27200, 0.5], [5000, -23700, 0.6], [2300, -25000, 0.55]];      // Pire açığı demir yeri

// köşeleri yumuşatılmış yol: her köşe bir yayla döner
function yolKur(P, r = 420) {
  const Q = [P[0]]; for (let i = 1; i + 1 < P.length; i++) { const [a, b, c] = [P[i - 1], P[i], P[i + 1]], d1 = Math.hypot(b[0] - a[0], b[1] - a[1]), d2 = Math.hypot(c[0] - b[0], c[1] - b[1]), e = Math.min(r, d1 * 0.42, d2 * 0.42), p = [b[0] + (a[0] - b[0]) / d1 * e, b[1] + (a[1] - b[1]) / d1 * e], q = [b[0] + (c[0] - b[0]) / d2 * e, b[1] + (c[1] - b[1]) / d2 * e]; for (let k = 0; k <= 8; k++) { const t = k / 8, u = 1 - t; Q.push([u * u * p[0] + 2 * u * t * b[0] + t * t * q[0], u * u * p[1] + 2 * u * t * b[1] + t * t * q[1]]); } } Q.push(P[P.length - 1]);
  const S = [0]; for (let i = 1; i < Q.length; i++) S.push(S[i - 1] + Math.hypot(Q[i][0] - Q[i - 1][0], Q[i][1] - Q[i - 1][1])); return { Q, S, boy: S[S.length - 1], at(d, o) { d = clamp(d, 0, this.boy); let a = 0, b = S.length - 1; while (b - a > 1) { const m = (a + b) >> 1; if (S[m] <= d) a = m; else b = m; } const t = (d - S[a]) / Math.max(1e-3, S[b] - S[a]); o[0] = Q[a][0] + (Q[b][0] - Q[a][0]) * t; o[1] = Q[a][1] + (Q[b][1] - Q[a][1]) * t; return o; } };
}

export function initGemiUniforms() { uni('uGmA', Array.from({ length: 4 }, () => new THREE.Vector4(1e6, 1e6, 0, 1))); uni('uGmB', Array.from({ length: 4 }, () => new THREE.Vector4(0, 1, 0, 0))); }

export function createGemiler(G, scene) {
  const mat = sokakMalzeme(), uOff = mat.uniforms.uOff, geo = G.geo, S = {}, BIC = { hidrofil, hizli, araba: feribot, yolcu, yuk }, OLC = { araba: 84 / 62 }, MAX = 7, grup = new THREE.Group(); scene.add(grup);
  for (const k in BIC) {
    const q = BIC[k](), g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(q.p, 3)); g.setAttribute('aN', new THREE.BufferAttribute(q.n, 3)); g.setAttribute('aC', new THREE.BufferAttribute(q.c, 4));
    const ib = new THREE.InstancedInterleavedBuffer(new Float32Array(MAX * 12), 12); ib.setUsage(THREE.DynamicDrawUsage); g.setAttribute('iA', new THREE.InterleavedBufferAttribute(ib, 4, 0)); g.setAttribute('iB', new THREE.InterleavedBufferAttribute(ib, 4, 4)); g.setAttribute('iC', new THREE.InterleavedBufferAttribute(ib, 4, 8)); g.instanceCount = 0;
    const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.matrixAutoUpdate = m.matrixWorldAutoUpdate = false; m.renderOrder = 411; grup.add(m); S[k] = { g, ib, m, n: 0, ucgen: q.p.length / 9 };
  }
  const L = [], ofs = new Map(), ozel = [], a = [0, 0], b = [0, 0]; let saat = 10.2, sal = 0;
  // seferin o saatteki yeri: x, z (mutlak), rota, hız. Kalkışta ve varışta ağır yol; rıhtımdan tornistanla ayrılır, açıkta döner
  function yer(h, d, geri, anahtar, hiz = h.v) {
    const T = GEMI[h.tip], D = geri ? h.y.boy - d : d, e = 14 + T.boy * 0.3; h.y.at(D - e, a); h.y.at(D + e, b); let psi = Math.atan2(b[0] - a[0], -(b[1] - a[1])); if (geri) psi += Math.PI; if (h.tip !== 'yuk') { const q = clamp((d - 110) / 230, 0, 1), k = q * q * (3 - 2 * q); psi += Math.PI * (1 - k) * (geri ? 1 : -1); } h.y.at(D, a); const o = ofs.get(anahtar); let x = a[0], z = a[1]; if (o) { x += Math.cos(psi) * o.v; z += Math.sin(psi) * o.v; psi += Math.atan2(o.h, Math.max(3, h.v)); }
    return { x, z, psi: Math.atan2(Math.sin(psi), Math.cos(psi)), v: hiz, tip: h.tip, T, k: anahtar, L: T.boy, en: T.en };
  }
  // seferler: kalkıştan önce ve varıştan sonra birkaç dakika rıhtımda durur, limanda ağır yolla girer çıkar. Süre verilmişse hız ona göredir
  const SEF = [], RIHTIM = 280, YAVAS = 700, VY = 4.6, HZ = 70, T1 = (yv) => (yv ? yv / VY + HZ / 2 : 0), agir = (t) => (t < HZ ? VY * t * t / (2 * HZ) : VY * (t - HZ / 2));      // HZ: rıhtımdan kalkıp ağır yola çıkma süresi (sn)
  function hatKur(LISTE) {
    M.HAT = LISTE; SEF.length = 0; ofs.clear(); LISTE.forEach((h, i) => { h.y = h.y || yolKur(h.yol); h.v = GEMI[h.tip].kn * KN; const gecer = h.tip === 'yuk', yv = gecer ? 0 : Math.min(YAVAS, h.y.boy * 0.2);
      const ek = (K, geri) => (K || []).forEach((q) => { const k0 = Array.isArray(q) ? q[0] : q, sn = Array.isArray(q) && q[2] ? q[2] * 60 : 0, v = sn ? clamp((h.y.boy - 2 * yv) / Math.max(60, sn - 2 * T1(yv)), 4, 20) : h.v; SEF.push({ h, k0, geri, v, yv, gecer, gun: Array.isArray(q) ? q[1] : '', sure: (h.y.boy - 2 * yv) / v + 2 * T1(yv), k: i * 1000 + geri * 500 + Math.round(k0 * 20) }); }); ek(h.git, 0); ek(h.don, 1); });
  }
  let gun = -1, hizliYok = false, hicYok = false;
  const M = {
    liste: L, grup, S, HAT, SEF,
    // canlı kip: yayımlanmış tarife ve o günün seferleri; bogaz: fırtınada bağlanan gemiler (hızlılar 7, hepsi 9 boforda)
    tarife(T, g) { hatKur(T ? T.hat : HAT); gun = T ? g : -1; }, bagla(h, b) { hizliYok = h; hicYok = b; },
    // sıradaki kalkışlar (n tane): { saat, ad, tip, geri }
    siradaki(t, n = 5) { const o = []; for (const f of SEF) { if (f.gecer || !f.h.ad || (gun >= 0 && f.gun && !f.gun.includes(String(gun)))) continue; if (f.k0 > t) o.push({ saat: f.k0, ad: f.h.ad, tip: f.h.tip, geri: f.geri, sure: f.sure / 60 }); } return o.sort((p, q) => p.saat - q.saat).slice(0, n); },
    // geçitte karşılaşma: verilen yönde bir hidrofil, sn saniye sonra yol üstünde en yakın noktada olacak biçimde yola çıkar
    cagir(tip, sn, geri) { const h = HAT.find((q) => q.tip === tip); ozel.length = 0; const [px, pz] = G.abs(); let en = 1e18, dE = 0; for (let d = 0; d < h.y.boy; d += 60) { h.y.at(d, a); const q = Math.hypot(a[0] - px, a[1] - pz); if (q < en) { en = q; dE = d; } } const dd = geri ? h.y.boy - dE : dE; ozel.push({ h, geri, t0: saat - (dd - h.v * sn) / h.v / 3600, k: 'ozel' + Math.round(saat * 100) }); },
    // saat: yerel saat (h). ben: oyuncu { x, z, psi, v } mutlak. dt: benzetim adımı (kaçınma için)
    guncelle(t, ben, dt) {
      saat = t; L.length = 0; for (const f of SEF) {
        let dk = (t - f.k0) * 3600, g = gun; if (dk < -43200) { dk += 86400; g = (gun + 6) % 7; } const rih = f.gecer ? 0 : RIHTIM; if (dk < -rih || dk > f.sure + rih || (gun >= 0 && f.gun && !f.gun.includes(String(g)))) continue; if (dk < 60 && (hicYok || (hizliYok && f.h.tip !== 'araba' && f.h.tip !== 'yolcu' && !f.gecer))) continue;
        const t1 = T1(f.yv); let d, v; if (dk <= 0) { d = 1; v = 0; } else if (dk < t1) { d = agir(dk); v = VY * Math.min(1, dk / HZ); } else if (dk < f.sure - t1) { d = f.yv + f.v * (dk - t1); v = f.v; } else if (dk < f.sure) { d = f.h.y.boy - agir(f.sure - dk); v = VY * Math.min(1, (f.sure - dk) / HZ); } else { d = f.h.y.boy - 1; v = 0; }
        const q = yer(f.h, clamp(d, 1, f.h.y.boy - 1), f.geri, f.k, v); if (!v && L.some((p) => !p.v && Math.hypot(p.x - q.x, p.z - q.z) < 60)) continue; L.push(q);
      }
      for (const q of ozel) { const d = (t - q.t0) * 3600 * q.h.v; if (d > 0 && d < q.h.y.boy) L.push(yer(q.h, d, q.geri, q.k)); }
      DEMIR.forEach(([x, z, f], i) => { const y = GEMI.yuk; L.push({ x, z, psi: (G.set.windDir + 14 * Math.sin(t * 5 + i * 2)) * DEG, v: 0, tip: 'yuk', T: y, k: 'demir' + i, L: y.boy, en: y.en, demir: 1, ton: f }); });
      // gemi de kaçınır: oyuncuya 90 saniyede çok yakın geçecekse yanından dolanır (açık suda)
      if (ben && dt > 0) for (const g of L) {
        if (g.demir) continue; let o = ofs.get(g.k); const dx = ben.x - g.x, dz = ben.z - g.z, uz = Math.hypot(dx, dz), S1 = Math.sin(g.psi), C1 = Math.cos(g.psi), on = dx * S1 - dz * C1, yan = dx * C1 + dz * S1; let hed = 0;
        if (uz < 2600 && on > -60) { const vb = [Math.sin(ben.psi) * ben.v, -Math.cos(ben.psi) * ben.v], rx = vb[0] - S1 * g.v, rz = vb[1] + C1 * g.v, tt = clamp(-(dx * rx + dz * rz) / (rx * rx + rz * rz + 1e-3), 0, 120), mx = dx + rx * tt, mz = dz + rz * tt, cpa = Math.hypot(mx, mz), gv = 70 + g.L * 0.9; if (cpa < gv && tt > 0) { const y = mx * C1 + mz * S1, yon = Math.abs(y) < 6 ? (yan > 0 ? -1 : 1) : -Math.sign(y); hed = yon * (gv + 25 - Math.abs(y)) + (o ? o.v : 0); if (geo.tehlike(g.x + C1 * hed, g.z + S1 * hed) < 70 || geo.tehlike(g.x + S1 * 500 + C1 * hed, g.z - C1 * 500 + S1 * hed) < 70) hed = o ? o.v : 0; } else hed = o && uz < 500 ? o.v : 0; }
        if (!o) { if (!hed) continue; ofs.set(g.k, o = { v: 0, h: 0 }); } const vh = clamp((hed - o.v) * 0.12, -g.v * 0.16, g.v * 0.16); o.h += clamp(vh - o.h, -0.5 * dt, 0.5 * dt); o.v += o.h * dt;
      }
      return L;
    },
    // çizim: org görüntü başlangıcı, cam kamera; en yakın dördün izi su gölgelendiricisine gider
    ciz(org, cam, night, dt) {
      sal += dt; for (const k in S) S[k].n = 0; const kx = cam.position.x + org.x, kz = cam.position.z + org.z; for (const g of L) g.uz = Math.hypot(g.x - kx, g.z - kz); L.sort((p, q) => p.uz - q.uz);
      for (const g of L) {
        if (g.uz > 16000) continue; const q = S[g.tip]; if (q.n >= MAX) continue; const A = q.ib.array, o = q.n++ * 12, hiz = g.v > 9 ? 1 : 0, y = g.tip === 'hidrofil' ? (hiz ? 0.12 * Math.sin(sal * 1.7) : -1.5) : 0.10 * Math.sin(sal * 0.7 + g.x);
        A[o] = g.x - org.x; A[o + 1] = y; A[o + 2] = g.z - org.z; A[o + 3] = Math.PI - g.psi; A[o + 4] = A[o + 5] = A[o + 6] = 0.8; A[o + 7] = OLC[g.tip] || 1; A[o + 8] = A[o + 9] = A[o + 10] = 0.5; A[o + 11] = 1;
      }
      for (const k in S) { const q = S[k]; q.g.instanceCount = q.n; q.m.visible = q.n > 0; q.ib.clearUpdateRanges(); q.ib.addUpdateRange(0, Math.max(1, q.n) * 12); q.ib.needsUpdate = true; } uOff.value.set(0, 0, 0);
      const uA = U.uGmA.value, uB = U.uGmB.value; let n = 0; for (const g of L) { if (n >= 4) break; if (g.v < 1 || g.uz > 9000) continue; uA[n].set(g.x - org.x, g.z - org.z, Math.sin(g.psi), -Math.cos(g.psi)); uB[n].set(g.L, g.en, g.v, g.T.iz); n++; } for (; n < 4; n++) uB[n].w = 0;
    },
    // geçen geminin dalgası: Kelvin kolunun üstündeysek kaç metre dalga ve hangi yönden. yoksa 0
    dalga(x, z) { let h = 0, y = 0; for (const g of L) { if (g.v < 4) continue; const dx = x - g.x, dz = z - g.z, S1 = Math.sin(g.psi), C1 = Math.cos(g.psi), geride = -(dx * S1 - dz * C1), yan = dx * C1 + dz * S1; if (geride < 20 || geride > 1500) continue; const o = Math.abs(yan) / (geride + 20), k = Math.exp(-Math.pow((o - 0.33) / 0.075, 2)) * Math.pow(60 / (geride + 60), 0.5) * g.T.dalga * 1.5; if (k > h) { h = k; y = g.psi + Math.sign(yan) * 1.2; } } return h > 0.03 ? { h, yon: y } : null; },
    // çarpışma için: yakındaki gemiler görüntü ekseninde
    yakin(x, z, R) { const o = []; for (const g of L) if (Math.hypot(g.x - x, g.z - z) < R + g.L / 2) o.push(g); return o; },
  };
  hatKur(HAT); return M;
}
export const GEMI_GLSL = /* glsl */`
uniform vec4 uGmA[4], uGmB[4];
// geçen gemilerin izi: pervane suyu (orta şerit), yana açılan kollar. x: köpük, yz: yüzey eğimine katkı
vec3 gemiIzi(vec2 p, float gur) {
  vec3 o = vec3(0.0);
  for (int i = 0; i < 4; i++) {
    vec4 A = uGmA[i], B = uGmB[i]; if (B.w <= 0.0) continue; vec2 d = p - A.xy; float on = dot(d, A.zw), yan = dot(d, vec2(-A.w, A.z)), ge = -on - B.x * 0.42; if (ge < -B.x || ge > 1700.0 || abs(yan) > 0.42 * max(ge, 0.0) + B.y * 3.0) continue;
    float g0 = max(ge, 0.0), w = B.y * (0.42 + 0.0042 * g0), or = exp(-pow(yan / w, 2.0)) * smoothstep(-6.0, 12.0, ge) * exp(-g0 / (26.0 * B.z)), bas = exp(-pow((on - B.x * 0.40) / (B.x * 0.10), 2.0)) * exp(-pow((abs(yan) - B.y * 0.42) / (B.y * 0.22), 2.0));
    float yg = max(ge + B.x * 0.85, 0.0), ko = abs(yan) - 0.335 * yg, kw = 3.0 + 0.030 * yg, kol = exp(-pow(ko / kw, 2.0)) * smoothstep(4.0, 30.0, yg) * exp(-yg / (15.0 * B.z)); float dl = 6.2831853 / (4.0 + 0.030 * yg + B.z * 0.35), ph = ko * dl;
    o.x = max(o.x, B.w * clamp(max(or * (0.62 + 0.55 * gur), max(bas * 0.95, kol * (0.25 + 0.75 * smoothstep(0.1, 0.9, sin(ph + 1.2) * 0.5 + 0.5)) * 0.75)), 0.0, 1.0)); o.yz += vec2(-A.w, A.z) * sign(yan) * (cos(ph) * kol * 0.16 * B.w);
  }
  return o;
}`;
