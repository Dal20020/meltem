// Gemi biçimleri: hidrofil, hızlı katamaran, araba vapuru, büyük yolcu gemisi, kuru yük gemisi. Hepsi burada tasarlandı; hiçbir şirketin gemisi, adı ya da
// boyası değildir. Gövde kesitlerden geçen yumuşak bir kabuktur: baş bodoslama yatık, omuzlar yukarı doğru açılır, su hattı ince girer. Üst yapının katları
// planda önü yuvarlak bloklardır; camlar bu eğriyi izler. +z baş, +x iskele. Ölçüler metredir, y = 0 su hattı.
import { Bicim } from './sokak.js';

const AK = [0.72, 0.725, 0.72], KIRLI = [0.60, 0.60, 0.585], KOYU = [0.020, 0.025, 0.032], GRI = [0.36, 0.37, 0.38], SIYAH = [0.020, 0.020, 0.022], TUR = [0.62, 0.17, 0.022], GUV = [0.105, 0.20, 0.165], ZEHIR = [0.20, 0.030, 0.026];
const ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); }, ara = (a, b, t) => a + (b - a) * t;
const bas = (t, u, p) => (t <= u ? 1 : Math.pow(Math.max(0, Math.cos((t - u) / (1 - u) * 1.5708)), p));

// Kabuk. o: L boy, B en, H güverte yüksekliği, alt su altı, kas: başta yükseliş (k0..k1 arası), egim: baş bodoslamanın yatıklığı, kic: aynalığın yatıklığı,
// ud/us: güvertede ve su hattında başın daralmaya başladığı oran, pd/ps: biçim üsleri, kd/ks: kıçta daralma, kup: küpeşte yüksekliği, ot: yana kayma (katamaran)
function kabuk(b, o, renk) {
  const n = o.n || 26, Q = o.q || [1, 0.86, 0.60, 0.34, 0.10, 0.03, -0.30, -1], L = o.L, H = (t) => o.H + (o.kas || 0) * ss(o.k0 === undefined ? 0.70 : o.k0, o.k1 || 1, t) + (o.sir || 0) * Math.pow(Math.abs(t - 0.42) * 1.6, 2.4);
  const dk = (t) => o.B / 2 * bas(t, o.ud || 0.80, o.pd || 0.60) * ara(o.kd || 0.94, 1, ss(0, 0.12, t)), wl = (t) => o.B / 2 * bas(t, o.us || 0.60, o.ps || 0.95) * ara(o.ks || 0.72, 1, ss(0, 0.20, t)), P = [], kay = o.ot || 0;
  for (let i = 0; i <= n; i++) {
    const t0 = i / n, t = t0 < 0.5 ? t0 : 0.5 + 0.5 * Math.pow((t0 - 0.5) / 0.5, 0.86), h = H(t), R = [];      // başa doğru kesitler sıklaşır
    for (const q of Q) { const u = Math.max(q, 0), zb = L / 2 - (o.egim || 0) * Math.pow(1 - u, 1.35), zs = -L / 2 + (o.kic || 0) * (1 - u), k = Math.pow(u, 1.35), x = q >= 0 ? ara(wl(t), dk(t), k) : wl(t) * (1 - 0.55 * q * q); R.push([x + 0.03 * L / 100, q >= 0 ? h * q : o.alt * q, ara(zs, zb, t)]); }
    P.push(R);
  }
  const I = n, J = Q.length - 1, N = P.map((R, i) => R.map((_, j) => { const a = P[Math.max(0, i - 1)][j], c = P[Math.min(I, i + 1)][j], d = P[i][Math.max(0, j - 1)], e = P[i][Math.min(J, j + 1)], ux = c[0] - a[0], uy = c[1] - a[1], uz = c[2] - a[2], vx = e[0] - d[0], vy = e[1] - d[1], vz = e[2] - d[2]; const m = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx], l = Math.hypot(...m) || 1; return m.map((q) => q / l); }));
  const S = (q, s) => [q[0] * s + kay, q[1], q[2]], SN = (q, s) => [q[0] * s, q[1], q[2]];
  for (let i = 0; i < I; i++) for (let j = 0; j < J; j++) { const [r, m] = renk(j, i / n); for (const s of [1, -1]) { b.ucN(S(P[i][j], s), S(P[i + 1][j], s), S(P[i + 1][j + 1], s), SN(N[i][j], s), SN(N[i + 1][j], s), SN(N[i + 1][j + 1], s), r, m); b.ucN(S(P[i][j], s), S(P[i + 1][j + 1], s), S(P[i][j + 1], s), SN(N[i][j], s), SN(N[i + 1][j + 1], s), SN(N[i][j + 1], s), r, m); } }
  for (let j = 0; j < J; j++) { const [r, m] = renk(j, 0), a = P[0][j], e = P[0][j + 1]; b.dort([-a[0] + kay, a[1], a[2]], [a[0] + kay, a[1], a[2]], [e[0] + kay, e[1], e[2]], [-e[0] + kay, e[1], e[2]], r, m); }      // aynalık
  const kup = o.kup === undefined ? 1.1 : o.kup; for (let i = 0; i < I; i++) { const a = P[i][0], c = P[i + 1][0]; b.dort([-a[0] + kay, a[1] - kup, a[2]], [a[0] + kay, a[1] - kup, a[2]], [c[0] + kay, c[1] - kup, c[2]], [-c[0] + kay, c[1] - kup, c[2]], o.guv || GUV); }
  return { H, yan: (z, y) => { const t = Math.min(1, Math.max(0, (z + L / 2) / L)), q = Math.min(1, Math.max(0, y / H(t))); return ara(wl(t), dk(t), Math.pow(q, 1.35)) + 0.03 * L / 100; } };
}

// Katın planı: düz yanlar, üs 3 süperelips ön. s: kıçtan başlayarak yarım çevre boyunca yol
function plan(z0, z1, w, r) {
  const h = w / 2, n = 9, P = [[h, z0]], us = 2 / 3.0; for (let k = 0; k <= n; k++) { const a = k / n * 1.5708; P.push([h * Math.pow(Math.cos(a), us), z1 - r + r * Math.pow(Math.sin(a), us)]); } P[P.length - 1][0] = 0;
  const S = [0]; for (let i = 1; i < P.length; i++) S.push(S[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1])); const boy = S[S.length - 1];
  return { P, S, boy, yan: z1 - r - z0, at(s) { s = Math.min(boy, Math.max(0, s)); let i = 1; while (i < S.length - 1 && S[i] < s) i++; const k = (s - S[i - 1]) / Math.max(1e-6, S[i] - S[i - 1]), a = P[i - 1], c = P[i], l = Math.hypot(c[0] - a[0], c[1] - a[1]) || 1; return [ara(a[0], c[0], k), ara(a[1], c[1], k), (c[1] - a[1]) / l, -(c[0] - a[0]) / l]; } };
}
// Kat: y taban, h yükseklik, z0 kıç, z1 baş, w en, r: öndeki yuvarlağın derinliği, e: ön yüzün geriye yatıklığı. pen: [cam dibi, cam boyu, adım, doluluk, baştan s0, sona s1]
function kat(b, y, h, z0, z1, w, r, e, renk, pen, m = 1, sac = 0.35) {
  const p = plan(z0, z1, w, r), yat = (z, u) => z - e * u * Math.max(0, (z - (z1 - r)) / r), n = p.P.length, N = p.P.map((_, i) => { const a = p.P[Math.max(0, i - 1)], c = p.P[Math.min(n - 1, i + 1)], l = Math.hypot(c[0] - a[0], c[1] - a[1]) || 1; return i < 2 ? [1, 0, 0] : i === n - 1 ? [0, 0.1, 1] : [(c[1] - a[1]) / l, 0.06, -(c[0] - a[0]) / l]; });
  for (let i = 0; i + 1 < n; i++) for (const s of [1, -1]) { const a = p.P[i], c = p.P[i + 1], A = [a[0] * s, y, a[1]], C = [c[0] * s, y, c[1]], A2 = [a[0] * s, y + h, yat(a[1], 1)], C2 = [c[0] * s, y + h, yat(c[1], 1)], na = [N[i][0] * s, N[i][1], N[i][2]], nc = [N[i + 1][0] * s, N[i + 1][1], N[i + 1][2]]; b.ucN(A, C, C2, na, nc, nc, renk, m); b.ucN(A, C2, A2, na, nc, na, renk, m); }
  b.dort([-w / 2, y, z0], [w / 2, y, z0], [w / 2, y + h, z0], [-w / 2, y + h, z0], renk, m);
  // tavan ve taşan saçak
  const q = plan(z0 - sac, z1 + sac, w + 2 * sac, r + sac); for (let i = 0; i + 1 < q.P.length; i++) { const a = q.P[i], c = q.P[i + 1], za = yat(a[1], 1), zc = yat(c[1], 1), y1 = y + h; b.dort([-a[0], y1 + 0.14, za], [a[0], y1 + 0.14, za], [c[0], y1 + 0.14, zc], [-c[0], y1 + 0.14, zc], KIRLI); for (const s of [1, -1]) { b.dort([a[0] * s, y1, za], [c[0] * s, y1, zc], [c[0] * s, y1 + 0.14, zc], [a[0] * s, y1 + 0.14, za], renk, m); b.dort([a[0] * s, y1, za], [c[0] * s, y1, zc], [c[0] * s * 0.9, y1 - 0.01, zc - 0.3], [a[0] * s * 0.9, y1 - 0.01, za], GRI); } }
  if (pen) camlar(b, p, y, h, yat, pen);
  return p;
}
function camlar(b, p, y, h, yat, [y0, hc, adim, dol, s0 = 1.2, s1 = 0]) {
  const bas0 = s0, son = p.boy - s1, n = Math.max(1, Math.round((son - bas0) / adim)), g = (son - bas0) / n; for (let k = 0; k < n; k++) { const a = bas0 + (k + 0.5 - dol / 2) * g, c = bas0 + (k + 0.5 + dol / 2) * g, A = p.at(a), C = p.at(c), d = 0.05, u0 = y0 / h, u1 = (y0 + hc) / h; for (const s of [1, -1]) b.dort([(A[0] + A[2] * d) * s, y + y0, yat(A[1], u0) + A[3] * d], [(C[0] + C[2] * d) * s, y + y0, yat(C[1], u0) + C[3] * d], [(C[0] + C[2] * d) * s, y + y0 + hc, yat(C[1], u1) + C[3] * d], [(A[0] + A[2] * d) * s, y + y0 + hc, yat(A[1], u1) + A[3] * d], KOYU, 2); }
}
// güverte kenarında küpeşte korkuluğu: iki sıra boru, seyrek dikme
function korkuluk(b, p, y, s0, s1, adim = 3.2, h = 1.05) { const n = Math.max(1, Math.round((s1 - s0) / adim)); let o = null; for (let k = 0; k <= n; k++) { const A = p.at(s0 + (s1 - s0) * k / n); for (const s of [1, -1]) { b.boru(A[0] * s, y, A[1], A[0] * s, y + h, A[1], 0.035, 0.035, 3, AK); if (o) for (const q of [1, 0.55]) b.boru(o[0] * s, y + h * q, o[1], A[0] * s, y + h * q, A[1], 0.03, 0.03, 3, AK); } o = A; } }
// baca: eliptik, geriye yatık; renk kuşağı, üstte is karası ve egzoz boruları
function baca(b, x, y, z, a, c, h, e, renk, kusak) {
  const M = 14, K = [[0, 1.06, renk], [0.52, 1, renk], [0.52, 1.002, kusak], [0.74, 0.985, kusak], [0.74, 0.98, renk], [0.90, 0.96, renk], [0.90, 0.955, SIYAH], [1, 0.93, SIYAH]], P = ([u, k], i) => { const t = i / M * 6.28318; return [x + Math.cos(t) * a * k, y + h * u, z - e * u + Math.sin(t) * c * k]; }, N = (i) => { const t = i / M * 6.28318, l = Math.hypot(Math.cos(t) * c, Math.sin(t) * a); return [Math.cos(t) * c / l, 0.12, Math.sin(t) * a / l]; };
  for (let j = 0; j + 1 < K.length; j++) if (K[j + 1][0] > K[j][0]) for (let i = 0; i < M; i++) { b.ucN(P(K[j], i), P(K[j], i + 1), P(K[j + 1], i + 1), N(i), N(i + 1), N(i + 1), K[j + 1][2], 1); b.ucN(P(K[j], i), P(K[j + 1], i + 1), P(K[j + 1], i), N(i), N(i + 1), N(i), K[j + 1][2], 1); }
  for (let i = 1; i < M - 1; i++) b.uc(P(K[7], 0), P(K[7], i), P(K[7], i + 1), SIYAH, 0); for (const s of [-1, 1]) b.boru(x + s * a * 0.35, y + h, z - e, x + s * a * 0.35, y + h * 1.12, z - e * 1.15, a * 0.18, a * 0.18, 7, [0.10, 0.10, 0.10]);
}
// can filikası: kapalı, turuncu; altta beyaz karina, iki ucunda matafora
function filika(b, x, y, z, L = 8, r = 1.25) { const K = [[-0.5, 0.25], [-0.40, 0.78], [-0.2, 1], [0.2, 1], [0.40, 0.80], [0.5, 0.22]]; for (let i = 0; i + 1 < K.length; i++) { b.boru(x, y + r * 0.95, z + K[i][0] * L, x, y + r * 0.95, z + K[i + 1][0] * L, r * K[i][1], r * K[i + 1][1], 9, TUR, 1); b.boru(x, y + r * 0.55, z + K[i][0] * L, x, y + r * 0.55, z + K[i + 1][0] * L, r * K[i][1] * 0.86, r * K[i + 1][1] * 0.86, 7, AK, 1); } for (const e of [-0.33, 0.33]) { b.kutu(x, y + r * 1.9, z + e * L, r * 2.3, 0.22, 0.28, AK); b.kutu(x - Math.sign(x) * r * 1.15, y, z + e * L, 0.28, r * 2.1, 0.30, AK); } }
// direk: eğik ana boru, serenler, dönen radar kolları, uydu küreleri
function direk(b, y, z, h, k = 1) { b.boru(0, y, z, 0, y + h, z - h * 0.10, 0.30 * k, 0.13 * k, 7, AK, 1); for (const s of [-1, 1]) b.boru(s * 1.1 * k, y, z - 1.4 * k, 0, y + h * 0.62, z - h * 0.065, 0.11 * k, 0.08 * k, 4, AK); b.kutu(0, y + h * 0.46, z + 0.1, 3.4 * k, 0.16, 0.5 * k, AK); b.kutu(0, y + h * 0.66, z - h * 0.05, 5.2 * k, 0.12, 0.22 * k, AK); b.kutu(0.5 * k, y + h * 0.46 + 0.45 * k, z + 0.35 * k, 2.6 * k, 0.24 * k, 0.28 * k, GRI); b.kutu(-0.3 * k, y + h * 0.80, z - h * 0.07, 1.9 * k, 0.18 * k, 0.22 * k, GRI); for (const s of [-1, 1]) kure(b, s * 2.3 * k, y + 0.9 * k, z - 2.2 * k, 0.85 * k); }
function kure(b, x, y, z, r) { const A = [[-0.7, 0.72], [-0.3, 0.95], [0.1, 1], [0.5, 0.87], [0.85, 0.52], [1, 0.05]]; b.boru(x, y - r * 1.2, z, x, y - r * 0.6, z, r * 0.3, r * 0.5, 5, AK); for (let i = 0; i + 1 < A.length; i++) b.boru(x, y + A[i][0] * r, z, x, y + A[i + 1][0] * r, z, A[i][1] * r, A[i + 1][1] * r, 9, AK, 1); }
// demir ve loça: başın iki yanında koyu cep, içinde demir
function demir(b, g, z, y, k) { for (const s of [-1, 1]) { const x = g.yan(z, y) + 0.04; b.kutu(s * x, y - 0.7 * k, z, 0.16, 1.5 * k, 1.3 * k, [0.05, 0.05, 0.055]); b.kutu(s * (x + 0.10), y - 0.9 * k, z, 0.14, 1.3 * k, 0.24 * k, GRI); b.kutu(s * (x + 0.10), y - 1.0 * k, z, 0.16, 0.30 * k, 1.1 * k, GRI); } }
// seyir fenerleri: borda, silyon ve pupa. m = 7: yalnız gece ışır, kendi renginde
function fener(b, x, y, z, ys, zs, zp, yp) { const k = x > 8 ? 0.42 : 0.26; for (const [q, r] of [[1, [1.0, 0.03, 0.02]], [-1, [0.02, 0.85, 0.22]]]) { b.kutu(q * (x + 0.04), y, z, k * 0.7, k, k, r, 7); b.kutu(q * (x - k * 0.45), y - 0.05, z - k * 0.5, 0.06, k * 1.3, k * 2.2, SIYAH); } b.kutu(0, ys, zs, k, k, k, [1, 0.95, 0.85], 7); b.kutu(0, yp, zp, k, k, k * 0.8, [1, 0.95, 0.85], 7); }
// baş güvertesi: ırgatlar, babalar, baş direği
function basust(b, y, z, k) { for (const s of [-1, 1]) { b.boru(s * 1.6 * k - 0.9 * k, y + 0.6 * k, z, s * 1.6 * k + 0.9 * k, y + 0.6 * k, z, 0.5 * k, 0.5 * k, 8, [0.10, 0.20, 0.16]); b.kutu(s * 1.6 * k, y, z, 2.2 * k, 0.5 * k, 1.3 * k, GRI); for (const e of [-3.2, 3.0]) b.boru(s * 3.1 * k, y, z + e * k, s * 3.1 * k, y + 0.7 * k, z + e * k, 0.22 * k, 0.26 * k, 6, SIYAH); } }

// ---- su üstünde giden hidrofil: V kanatlar suyu yarar, gövde yukarıdadır ----
export function hidrofil() {
  const b = new Bicim(), L = 34, y0 = 1.15, bant = [0.34, 0.030, 0.026], t = new Bicim(), g = kabuk(t, { L, B: 5.9, H: 2.35, alt: 0.62, kas: 0.95, k0: 0.45, egim: 3.4, kic: 0.5, ud: 0.66, us: 0.42, pd: 0.62, ps: 0.9, kup: 0.10, kd: 0.96, ks: 0.90, n: 22 }, (j) => (j === 1 ? [bant, 1] : j > 5 ? [[0.50, 0.50, 0.49], 1] : [AK, 1]));
  for (let i = 1; i < t.p.length; i += 3) t.p[i] += y0; b.p = t.p; b.n = t.n; b.c = t.c; const G = (z) => g.H((z + L / 2) / L) + y0 - 0.1;
  kat(b, G(-6), 1.95, -14.8, 1.2, 4.9, 1.2, 0.5, AK, [0.62, 0.86, 1.9, 0.80, 0.8, 1.2], 1, 0.12); kat(b, G(4), 2.05, -0.5, 11.8, 4.7, 4.6, 2.3, AK, [0.66, 0.90, 1.55, 0.86, 2.0, 0], 1, 0.10);      // salonlar: önde akım çizgili
  const kp = kat(b, G(4) + 2.0, 1.55, 0.6, 7.2, 3.7, 2.1, 1.1, AK, [0.48, 0.80, 1.05, 0.90, 1.4, 0], 1, 0.12); void kp; b.kutu(0, G(-6) + 2.05, -8.2, 2.5, 0.55, 5.2, GRI, 0, 0.86); for (const s of [-1, 1]) { b.boru(s * 0.7, G(-6) + 2.0, -10.6, s * 0.7, G(-6) + 3.1, -11.2, 0.34, 0.30, 8, bant, 1); b.boru(s * 0.7, G(-6) + 3.1, -11.2, s * 0.7, G(-6) + 3.35, -11.32, 0.30, 0.28, 8, SIYAH); }
  direk(b, G(4) + 3.6, 3.6, 3.6, 0.42); const pl = plan(-16.6, -2.0, 5.3, 0.6); korkuluk(b, pl, G(-12) + 0.02, 0, 12, 1.7, 0.95);
  // kanatlar: baş ve kıç, V biçimli, dikmeleriyle; uçları suda
  for (const [z, w, ag] of [[9.6, 4.9, 1], [-11.4, 4.4, 0.9]]) for (const s of [-1, 1]) { const A = [s * w, 1.25 * ag, z - 0.5], B = [s * 1.3, -0.85, z]; b.dort([A[0], A[1], A[2] + 0.55], [B[0], B[1], B[2] + 0.75], [B[0], B[1], B[2] - 0.75], [A[0], A[1], A[2] - 0.55], [0.50, 0.52, 0.54], 5); b.dort([0, -0.95, z + 0.75], [B[0], B[1], B[2] + 0.75], [B[0], B[1], B[2] - 0.75], [0, -0.95, z - 0.75], [0.50, 0.52, 0.54], 5); b.boru(s * 2.3, 1.7, z + 0.2, s * 2.9, 0.15, z, 0.13, 0.12, 5, [0.50, 0.52, 0.54], 5); b.boru(s * 1.0, 1.0, z + 0.1, s * 1.2, -0.8, z, 0.13, 0.12, 5, [0.50, 0.52, 0.54], 5); }
  fener(b, 2.2, G(4) + 2.6, 3.0, G(4) + 7.3, 3.2, -L / 2 - 0.1, G(-16) + 0.7); return b.geo();
}

// ---- hızlı katamaran: iki ince gövde, arasında yükseltilmiş köprü, geriye yatık camlı ön ----
export function hizli() {
  const b = new Bicim(), L = 42, ser = [0.012, 0.115, 0.155]; let g = null; for (const s of [-1, 1]) g = kabuk(b, { L, B: 2.9, H: 3.1, alt: 1.4, kas: 0.9, k0: 0.5, egim: 3.0, kic: 0.3, ud: 0.66, us: 0.36, pd: 0.72, ps: 1.0, kup: 0.05, kd: 0.98, ks: 0.94, n: 18, ot: s * 4.05, guv: KIRLI }, (j) => (j === 1 ? [ser, 1] : j > 5 ? [ZEHIR, 0] : [AK, 1])); void g;
  // köprü gövde: ortada hafif V, başı geriye çekik
  kat(b, 1.75, 1.75, -L / 2 + 0.6, 14.6, 10.9, 5.2, -2.0, AK, null, 1, 0.05); kat(b, 3.5, 2.5, -18.2, 13.2, 10.5, 7.4, 3.4, AK, [0.72, 1.12, 2.05, 0.90, 1.4, 0], 1, 0.10); kat(b, 6.1, 2.35, -16.8, 7.4, 9.5, 5.2, 2.5, AK, [0.70, 1.05, 2.0, 0.88, 1.4, 0], 1, 0.10); kat(b, 8.55, 1.95, -2.2, 5.0, 6.9, 2.6, 1.3, AK, [0.62, 0.95, 1.25, 0.90, 2.2, 0], 1, 0.14);
  for (const s of [-1, 1]) { b.kutu(s * 3.9, 8.4, 2.6, 1.9, 0.9, 1.9, AK, 1, 0.9); baca(b, s * 3.5, 6.2, -14.6, 0.75, 1.7, 3.4, 1.0, ser, AK); b.kutu(s * 5.28, 4.0, -19.4, 0.10, 1.0, 1.6, GRI); }
  b.kutu(0, 8.5, -8, 5.2, 0.7, 6.5, KIRLI, 0, 0.9); direk(b, 10.5, 1.0, 4.6, 0.6); korkuluk(b, plan(-20.2, -17, 9.6, 0.5), 3.6, 0, 3, 1.5); korkuluk(b, plan(-16.5, -3, 9.0, 0.5), 8.6, 0, 11, 2.6);
  // su püskürtmeli tahrikin ağızları
  for (const s of [-1, 1]) for (const e of [-0.6, 0.6]) b.boru(s * 4.05 + e, 0.35, -L / 2 - 0.5, s * 4.05 + e, 0.35, -L / 2 + 0.2, 0.42, 0.50, 8, GRI);
  fener(b, 5.0, 9.0, 3.4, 14.6, 0.6, -L / 2 - 0.1, 4.6); return b.geo();
}

// ---- araba vapuru (84 m): adalar arası; kapalı araba güvertesi, üstünde iki yolcu katı, kıçta çift rampa ----
export function arabaVapuru(olcek = 1) {
  const b = new Bicim(), L = 84, mavi = [0.022, 0.060, 0.165], g = kabuk(b, { L, B: 17.4, H: 6.6, alt: 3.6, kas: 2.6, k0: 0.66, egim: 6.5, kic: 0.8, ud: 0.78, us: 0.56, pd: 0.58, ps: 1.0, kup: 1.0, kd: 0.98, ks: 0.90, n: 26 }, (j) => (j < 1 ? [AK, 1] : j < 5 ? [mavi, 1] : [ZEHIR, 0])), G = (z) => g.H((z + L / 2) / L) - 1.0;
  kat(b, 5.5, 3.1, -37.5, 24.5, 17.0, 5.0, 0.9, AK, [1.15, 1.05, 3.0, 0.52, 8, 0], 1, 0.35); const k2 = kat(b, 8.75, 2.9, -26, 22.2, 16.2, 4.6, 0.9, AK, [0.95, 1.15, 2.4, 0.72, 3, 0], 1, 0.45); void k2; const k3 = kat(b, 11.8, 2.75, -8, 19.8, 13.4, 3.8, 1.0, AK, [0.95, 1.05, 2.4, 0.66, 3, 0], 1, 0.4); void k3;
  kat(b, 14.7, 2.6, 9.5, 19.4, 12.6, 3.2, 1.2, AK, [0.95, 1.05, 1.55, 0.90, 3.0, 0], 1, 0.45); for (const s of [-1, 1]) { b.kutu(s * 7.9, 14.7, 15.6, 3.6, 1.15, 2.2, AK, 1, 0.96); b.kutu(s * 7.9, 17.3, 15.6, 3.8, 0.14, 2.6, KIRLI); for (const e of [-1, 1]) b.kutu(s * 9.5, 15.8, 15.6 + e * 0.95, 0.14, 1.5, 0.14, AK); }      // köprü üstü ve kanatları
  // açık yolcu güvertesi: tente, dikmeler, sıra sıra bank
  b.kutu(0, 14.35, -17, 12.6, 0.14, 15.5, [0.60, 0.61, 0.60]); for (let k = 0; k < 6; k++) for (const s of [-1, 1]) b.boru(s * 6.1, 11.8, -24 + k * 2.9, s * 6.1, 14.35, -24 + k * 2.9, 0.07, 0.07, 4, AK); for (let k = 0; k < 7; k++) for (const s of [-1, 1]) b.kutu(s * 3.0, 11.85, -23.6 + k * 2.2, 4.2, 0.45, 0.55, [0.045, 0.10, 0.24]);
  korkuluk(b, plan(-25.8, -8, 15.8, 0.5), 11.8, 0, 17.5, 2.9); korkuluk(b, plan(-37.2, -26, 16.6, 0.5), 8.75, 0, 11, 2.7); korkuluk(b, plan(-7.8, 9, 13.0, 0.5), 14.7, 0, 16.5, 2.8);
  for (const s of [-1, 1]) { baca(b, s * 4.6, 14.6, -3.2, 1.15, 2.3, 5.2, 1.3, mavi, [0.62, 0.46, 0.05]); filika(b, s * 7.7, 12.0, 2.6, 7.2, 1.05); for (let k = 0; k < 4; k++) b.boru(s * 7.5, 12.35, 9.4 + k * 1.35, s * 7.5, 12.35, 10.3 + k * 1.35, 0.38, 0.38, 7, AK, 1); }
  for (const s of [-1, 1]) { b.kutu(s * 4.2, 1.5, -L / 2 - 0.25, 6.6, 6.4, 0.42, GRI, 0, 0.99); for (let q = 0; q < 4; q++) b.kutu(s * 4.2, 2.3 + q * 1.4, -L / 2 - 0.50, 6.2, 0.16, 0.10, [0.24, 0.245, 0.25]); b.kutu(s * 8.1, 1.2, -L / 2 - 0.1, 1.1, 7.4, 1.0, AK, 1); }      // kalkık kıç rampaları
  basust(b, G(31), 30.5, 0.72); demir(b, g, 34.0, 5.6, 0.9); direk(b, 17.4, 14.2, 7.0, 0.85); b.boru(0, G(38), 38, 0, G(38) + 5.5, 38, 0.16, 0.08, 5, AK); fener(b, 9.6, 15.9, 15.6, 24.9, 13.4, -L / 2 - 0.5, 9.4); if (olcek !== 1) for (let i = 0; i < b.p.length; i++) b.p[i] *= olcek; return b.geo();
}

// ---- büyük yolcu gemisi (160 m): Kikladlar ve Girit hattı ----
export function yolcu() {
  const b = new Bicim(), L = 160, lac = [0.014, 0.034, 0.088], g = kabuk(b, { L, B: 25, H: 11.4, alt: 5.8, kas: 3.6, k0: 0.70, egim: 12.5, kic: 1.5, ud: 0.80, us: 0.58, pd: 0.58, ps: 1.05, kup: 1.1, kd: 0.98, ks: 0.88, n: 30 }, (j) => (j < 1 ? [AK, 1] : j < 5 ? [lac, 1] : [ZEHIR, 0])), G = (z) => g.H((z + L / 2) / L) - 1.1;
  const K = [[10.3, -76, 52, 24.8, 8, 1.2, 4.6, 0.44], [13.2, -71, 50, 24.6, 8, 1.2, 3.1, 0.62], [16.1, -66, 48, 24.2, 7.5, 1.2, 3.1, 0.62], [19.0, -52, 46, 23.4, 7, 1.2, 3.1, 0.66], [21.9, -38, 44, 21.8, 6.5, 1.4, 3.4, 0.58]]; for (const [y, z0, z1, w, r, e, ad, dl] of K) kat(b, y, 2.75, z0, z1, w, r, e, AK, [0.95, 1.05, ad, dl, 3.5, 0], 1, 0.45);
  kat(b, 24.9, 3.0, 24, 43.4, 19.5, 5.5, 2.0, AK, [1.05, 1.25, 1.9, 0.92, 4.5, 0], 1, 0.5); for (const s of [-1, 1]) { b.kutu(s * 11.4, 24.9, 36.5, 4.6, 1.2, 3.2, AK, 1, 0.96); b.kutu(s * 11.4, 27.9, 36.5, 4.8, 0.16, 3.6, KIRLI); b.kutu(s * 13.6, 26.1, 36.5, 0.14, 1.8, 3.0, KOYU, 2); b.kutu(s * 11.4, 26.1, 38.1, 4.4, 1.7, 0.10, KOYU, 2); }
  baca(b, 0, 24.7, -26, 4.2, 6.6, 11.5, 4.2, lac, [0.66, 0.66, 0.65]); b.kutu(0, 24.7, -12, 13.5, 2.3, 13, KIRLI, 1, 0.97); b.kutu(0, 24.7, 8, 15.5, 2.6, 20, AK, 1, 0.97); for (let k = 0; k < 7; k++) for (const s of [-1, 1]) b.kutu(s * 7.8, 25.5, 0 + k * 2.7, 0.14, 1.1, 1.6, KOYU, 2);
  for (const s of [-1, 1]) { for (let k = 0; k < 6; k++) filika(b, s * 11.7, 19.3, -38 + k * 11.5, 9.0, 1.35); for (let k = 0; k < 30; k++) { const z = -58 + k * 3.3; b.kutu(s * (g.yan(z, 7.9) + 0.03), 7.4, z, 0.08, 0.85, 0.85, KOYU, 2); } b.kutu(s * (g.yan(-20, 3.6) + 0.04), 2.2, -20, 0.10, 3.0, 4.6, [0.010, 0.026, 0.070], 1); b.kutu(s * (g.yan(10, 4.6) + 0.10), 4.5, 2, 0.30, 0.28, 112, [0.010, 0.026, 0.070], 1); }
  korkuluk(b, plan(-70.6, -52, 23.8, 0.6), 19.0, 0, 18, 3.6); korkuluk(b, plan(-51.6, -38, 22.8, 0.6), 21.9, 0, 13.5, 3.4); korkuluk(b, plan(-37.6, 24, 21.2, 0.6), 24.8, 0, 61, 4.4); korkuluk(b, plan(-75.6, -71, 24.4, 0.6), 13.2, 0, 4.4, 2.2); korkuluk(b, plan(-70.6, -66, 24.0, 0.6), 16.1, 0, 4.4, 2.2);
  for (const s of [-1, 1]) { b.kutu(s * 6.0, 2.0, -L / 2 - 0.3, 8.8, 9.0, 0.5, GRI, 0, 0.99); for (let q = 0; q < 5; q++) b.kutu(s * 6.0, 3.0 + q * 1.6, -L / 2 - 0.58, 8.4, 0.2, 0.12, [0.22, 0.225, 0.23]); }
  basust(b, G(60), 60, 1.15); demir(b, g, 63.5, 9.4, 1.5); direk(b, 28.0, 33, 10.5, 1.5); b.boru(0, G(72), 72, 0, G(72) + 9, 71.4, 0.24, 0.12, 6, AK); fener(b, 13.7, 26.0, 37, 39.2, 31.8, -L / 2 - 0.7, 14); return b.geo();
}

// ---- kuru yük gemisi (178 m): beş ambar, dört vinç, kıçta yaşam mahalli ----
export function yuk() {
  const b = new Bicim(), L = 178, gov = [0.030, 0.032, 0.036], kiz = [0.24, 0.046, 0.034], guv = [0.215, 0.066, 0.046], sari = [0.60, 0.47, 0.17], g = kabuk(b, { L, B: 28, H: 8.4, alt: 7.2, kas: 3.4, k0: 0.915, k1: 0.94, egim: 9.5, kic: 2.6, ud: 0.88, us: 0.76, pd: 0.55, ps: 0.72, kup: 1.0, kd: 0.86, ks: 0.50, n: 32, guv }, (j) => (j < 3 ? [gov, 0] : [kiz, 0])), G = (z) => g.H((z + L / 2) / L) - 1.0;
  for (let k = 0; k < 5; k++) { const z = -35 + k * 22.5; b.kutu(0, 7.4, z, 18.5, 2.0, 17.6, guv, 0, 0.995); for (let q = 0; q < 4; q++) b.kutu(0, 9.4, z - 6.5 + q * 4.35, 19.2, 0.55, 4.15, [0.27, 0.088, 0.060], 0, 0.985); for (const s of [-1, 1]) for (let q = 0; q < 6; q++) b.kutu(s * 9.35, 7.4, z - 7.5 + q * 3, 0.24, 1.9, 0.24, [0.17, 0.05, 0.036]); }
  for (let k = 0; k < 4; k++) { const z = -23.75 + k * 22.5, s = k % 2 ? 1 : -1; b.boru(0, 7.4, z, 0, 16.6, z, 1.35, 1.25, 12, sari, 1); b.kutu(0, 16.6, z, 3.7, 3.9, 4.0, sari, 1, 0.94); b.kutu(s * 1.9, 18.0, z, 0.12, 1.3, 2.2, KOYU, 2); for (const e of [-0.7, 0.7]) b.boru(s * 1.4, 17.4, z + e, s * 12.4, 12.6, z + e * 0.35, 0.30, 0.20, 5, sari, 1); for (let q = 1; q < 6; q++) b.boru(s * (1.4 + q * 2), 17.4 - q * 0.87, z - 0.7 + q * 0.06, s * (1.4 + q * 2), 17.4 - q * 0.87, z + 0.7 - q * 0.06, 0.10, 0.10, 3, sari); b.boru(0, 20.5, z, s * 12.3, 12.9, z, 0.06, 0.06, 3, SIYAH); b.kutu(s * 9.6, 8.6, z, 1.9, 1.8, 1.9, [0.20, 0.17, 0.10], 0, 0.7); }
  // yaşam mahalli, köprü üstü ve kanatları
  kat(b, 7.4, 2.9, -81, -61, 23.5, 1.2, 0.2, AK, [1.1, 0.85, 3.2, 0.34, 3, 0], 1, 0.5); for (let q = 0; q < 4; q++) kat(b, 10.45 + q * 2.95, 2.8, -78, -62.2, 17.4, 0.8, 0.1, AK, [1.05, 0.95, 2.5, 0.42, 3, 0], 1, 0.9); kat(b, 22.3, 2.9, -75, -62.0, 15.5, 1.6, 0.7, AK, [1.05, 1.2, 1.7, 0.90, 4, 0], 1, 0.5); for (const s of [-1, 1]) { b.kutu(s * 10.6, 22.3, -64.4, 6.6, 1.15, 2.4, AK, 1, 0.98); b.boru(s * 13.2, 17.0, -64.4, s * 9.0, 22.2, -64.4, 0.16, 0.16, 4, AK); filika(b, s * 10.3, 13.6, -71, 7.4, 1.2); }
  baca(b, 0, 10.4, -83.2, 2.5, 3.2, 15.6, 0.8, [0.085, 0.095, 0.11], [0.58, 0.43, 0.06]); b.kutu(0, 10.4, -83.2, 9, 6.2, 7.5, AK, 1); direk(b, 25.3, -68, 8.5, 1.15); b.boru(0, G(82), 80.5, 0, G(82) + 11, 80.5, 0.34, 0.16, 7, sari, 1); b.kutu(0, G(82) + 8, 80.5, 2.6, 0.14, 0.3, sari);
  { const A = [0, 15.2, -84.6], B = [0, 11.2, -91.6]; b.boru(...A, ...B, 1.25, 1.15, 9, TUR, 1); b.boru(A[0], A[1] + 0.3, A[2] + 0.6, A[0], A[1], A[2], 0.3, 1.25, 9, TUR, 1); b.boru(...B, B[0], B[1] - 0.5, B[2] - 0.9, 1.15, 0.2, 9, TUR, 1); for (const s of [-1, 1]) { b.boru(s * 1.5, 13.6, -83.5, s * 1.5, 9.6, -91.4, 0.16, 0.16, 4, AK); b.boru(s * 1.5, 7.4, -88.0, s * 1.5, 11.5, -88.0, 0.15, 0.15, 4, AK); } }      // kıçtan kayan serbest düşmeli filika
  korkuluk(b, plan(-88, -62, 22.5, 0.8), 7.45, 0, 25, 3.6); basust(b, G(82), 79.6, 1.05); demir(b, g, 79.5, 7.6, 1.5); fener(b, 13.9, 23.7, -64.4, 34.2, -68.8, -L / 2 - 0.3, 9.4); return b.geo();
}
