// Saronik Körfezi: ölçülmüş yükseklik (SRTM, yaklaşık 90 m) ve ondan çıkan kıyı çizgisi, kıyıya uzaklık alanı, yer adları, enlem/boylam.
// Kıyı çizgisi js/geodata.js, yükseklik js/geodem.js içindedir. Verinin altındaki ince doku (kaya, taş) ölçüm değildir, görünüm içindir.
// Deniz derinliği ölçüm değildir: kıyıya uzaklıktan türetilir (gerçek harita derinliği değil).
// Koordinatlar: x doğu, z güney, metre; başlangıç 37.65°K 23.50°D (enine Merkator, WGS84).
import { THREE, uni, DEG, clamp, smoothstep, mulberry32 } from './lib.js';
import { GEO, GEO_KIYI } from './geodata.js';
import { DEM_N, DEM_B64 } from './geodem.js';
import { KAYA, ORTU, TABAN } from './jeo.js';
import { MENDIREK, mendirekIsin } from './mendirek.js';
import { GRUPLAR } from './kayalar.js';

export const GEO_N = 2048;
// Kıyı verisinde yapısı olmayan fener. Kaynak: Yunan fener listesi (4230), NGA Pub. 132
const EK_FENER = [{ ad: 'Petrokaravo', yer: [37.61353, 23.47744], kar: 'Fl(2) W 9s 22m 7M', renk: 'W', grup: 2, per: 9, uzun: null, odak: 22, kule: 'kafes', boy: 7, krenk: 'beyaz', kubbe: 'beyaz', ev: false, sinif: 'ana', menzil: 7 }];

// ---- enine Merkator (WGS84, Krüger serisi) ----
export function makeTM(lat0, lon0) {
  const a = 6378137, f = 1 / 298.257223563, n = f / (2 - f), n2 = n * n, n3 = n2 * n;
  const A = a / (1 + n) * (1 + n2 / 4 + n2 * n2 / 64), e2 = 2 * Math.sqrt(n) / (1 + n);
  const al = [n / 2 - 2 * n2 / 3 + 5 * n3 / 16, 13 * n2 / 48 - 3 * n3 / 5, 61 * n3 / 240];
  const be = [n / 2 - 2 * n2 / 3 + 37 * n3 / 96, n2 / 48 + n3 / 15, 17 * n3 / 480];
  const de = [2 * n - 2 * n2 / 3 - 2 * n3, 7 * n2 / 3 - 8 * n3 / 5, 56 * n3 / 15];
  const fwd = (lat, lon) => {
    const ph = lat * DEG, dl = (lon - lon0) * DEG, sp = Math.sin(ph);
    const t = Math.sinh(Math.atanh(sp) - e2 * Math.atanh(e2 * sp));
    const xi = Math.atan2(t, Math.cos(dl)), eta = Math.atanh(Math.sin(dl) / Math.sqrt(1 + t * t));
    let E = eta, Nn = xi;
    for (let j = 1; j <= 3; j++) { E += al[j - 1] * Math.cos(2 * j * xi) * Math.sinh(2 * j * eta); Nn += al[j - 1] * Math.sin(2 * j * xi) * Math.cosh(2 * j * eta); }
    return [A * E, A * Nn];
  };
  const N0 = fwd(lat0, lon0)[1];
  return {
    toLocal(lat, lon) { const p = fwd(lat, lon); return [p[0], -(p[1] - N0)]; },
    toLatLon(x, z) {
      const xi = (-z + N0) / A, eta = x / A; let xp = xi, ep = eta;
      for (let j = 1; j <= 3; j++) { xp -= be[j - 1] * Math.sin(2 * j * xi) * Math.cosh(2 * j * eta); ep -= be[j - 1] * Math.cos(2 * j * xi) * Math.sinh(2 * j * eta); }
      const chi = Math.asin(Math.sin(xp) / Math.cosh(ep)); let ph = chi;
      for (let j = 1; j <= 3; j++) ph += de[j - 1] * Math.sin(2 * j * chi);
      return [ph / DEG, lon0 + Math.atan2(Math.sinh(ep), Math.cos(xp)) / DEG];
    },
  };
}

// 37°55,6′K 023°39,1′D biçimi
export function fmtLatLon(lat, lon) {
  const f = (v, pos, neg, w) => { const a = Math.abs(v), d = Math.floor(a), m = (a - d) * 60; return String(d).padStart(w, '0') + '°' + m.toFixed(1).padStart(4, '0').replace('.', ',') + '′' + (v >= 0 ? pos : neg); };
  return f(lat, 'K', 'G', 2) + ' ' + f(lon, 'D', 'B', 3);
}

export function decodeRings() {
  const bin = atob(GEO_KIYI), raw = new Int16Array(bin.length >> 1);
  for (let i = 0; i < raw.length; i++) { let v = bin.charCodeAt(i * 2) | (bin.charCodeAt(i * 2 + 1) << 8); if (v & 0x8000) v -= 0x10000; raw[i] = v; }
  const rings = []; let o = 0;
  for (const c of GEO.halkalar) {
    const n = Math.abs(c), pts = new Float32Array(n * 2); let x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9;
    for (let k = 0; k < n; k++) { const x = raw[o++] * GEO.q, z = raw[o++] * GEO.q; pts[k * 2] = x; pts[k * 2 + 1] = z; if (x < x0) x0 = x; if (x > x1) x1 = x; if (z < z0) z0 = z; if (z > z1) z1 = z; }
    rings.push({ n, hole: c < 0, pts, bb: [x0, z0, x1, z1] });
  }
  return rings;
}

// Yükseklik verisini aç (kodlama: tools/geo/build.py encode_dem). Her hücre sol + üst − sol üst kestiriminden farkıyla yazılıdır.
export function decodeDem() {
  const bin = atob(DEM_B64), n = DEM_N, q = new Float32Array(n * n), T = n * n;
  let i = 0, k = 0;
  const rv = () => { let v = 0, sft = 0, c; do { c = bin.charCodeAt(i++); v |= (c & 127) << sft; sft += 7; } while (c > 127); return v; };
  while (k < T) { const v = rv(); if (v === 0) k += rv() + 1; else q[k++] = (v & 1) ? -((v + 1) >> 1) : (v >> 1); }
  for (let x = 1; x < n; x++) q[x] += q[x - 1];
  for (let j = 1; j < n; j++) { const o = j * n; q[o] += q[o - n]; for (let x = 1; x < n; x++) q[o + x] += q[o + x - 1] + q[o + x - n] - q[o + x - n - 1]; }
  return q;
}
// n×n ızgarayı N×N'ye büyüt (Catmull-Rom, iki geçiş): veri noktaları korunur, aralar düzgün dolar
function upsample(src, n, N) {
  const idx = new Int32Array(N), w = new Float32Array(N * 4), tmp = new Float32Array(n * N), out = new Float32Array(N * N);
  for (let x = 0; x < N; x++) { const f = (x + 0.5) * n / N - 0.5, i = Math.floor(f), t = f - i, t2 = t * t, t3 = t2 * t; idx[x] = i; w[x * 4] = -0.5 * t + t2 - 0.5 * t3; w[x * 4 + 1] = 1 - 2.5 * t2 + 1.5 * t3; w[x * 4 + 2] = 0.5 * t + 2 * t2 - 1.5 * t3; w[x * 4 + 3] = -0.5 * t2 + 0.5 * t3; }
  const cl = (v) => v < 0 ? 0 : v > n - 1 ? n - 1 : v;
  for (let j = 0; j < n; j++) { const o = j * n, p = j * N; for (let x = 0; x < N; x++) { const i = idx[x], q = x * 4; tmp[p + x] = src[o + cl(i - 1)] * w[q] + src[o + cl(i)] * w[q + 1] + src[o + cl(i + 1)] * w[q + 2] + src[o + cl(i + 2)] * w[q + 3]; } }
  for (let y = 0; y < N; y++) { const i = idx[y], q = y * 4, a = cl(i - 1) * N, b = cl(i) * N, c = cl(i + 1) * N, d = cl(i + 2) * N, p = y * N; for (let x = 0; x < N; x++) out[p + x] = tmp[a + x] * w[q] + tmp[b + x] * w[q + 1] + tmp[c + x] * w[q + 2] + tmp[d + x] * w[q + 3]; }
  return out;
}

// Tek boyutlu karesel uzaklık dönüşümü (Felzenszwalb & Huttenlocher)
function edt1d(f, n, v, z, d) {
  let k = 0; v[0] = 0; z[0] = -1e20; z[1] = 1e20;
  for (let q = 1; q < n; q++) {
    let s;
    do { const r = v[k]; s = (f[q] - f[r] + q * q - r * r) / (2 * (q - r)); } while (s <= z[k] && --k > -1);
    k++; v[k] = q; z[k] = s; z[k + 1] = 1e20;
  }
  k = 0;
  for (let q = 0; q < n; q++) { while (z[k + 1] < q) k++; const r = v[k]; d[q] = f[r] + (q - r) * (q - r); }
}
function edt2d(grid, n) {
  const f = new Float64Array(n), d = new Float64Array(n), v = new Int32Array(n), z = new Float64Array(n + 1);
  for (let x = 0; x < n; x++) { for (let y = 0; y < n; y++) f[y] = grid[y * n + x]; edt1d(f, n, v, z, d); for (let y = 0; y < n; y++) grid[y * n + x] = d[y]; }
  for (let y = 0; y < n; y++) { const o = y * n; for (let x = 0; x < n; x++) f[x] = grid[o + x]; edt1d(f, n, v, z, d); for (let x = 0; x < n; x++) grid[o + x] = d[x]; }
}

// Düzgün gürültü: rastgele kafes değerleri kübik B-spline ile yumuşatılır (ızgara yönünde iz bırakmaz). out += gain·n, n yaklaşık −1..1
function splineNoise(M, cells, seed, out, gain) {
  const rng = mulberry32(seed), L = Math.ceil(M / cells) + 4, lat = new Float32Array(L * L);
  for (let i = 0; i < lat.length; i++) lat[i] = rng() - 0.5;
  const xi = new Int32Array(M), w = new Float32Array(M * 4), row = new Float32Array(L);
  for (let x = 0; x < M; x++) { const f = x / cells, i = Math.floor(f), t = f - i, t2 = t * t, t3 = t2 * t; xi[x] = i; w[x * 4] = (1 - 3 * t + 3 * t2 - t3) / 6; w[x * 4 + 1] = (4 - 6 * t2 + 3 * t3) / 6; w[x * 4 + 2] = (1 + 3 * t + 3 * t2 - 3 * t3) / 6; w[x * 4 + 3] = t3 / 6; }
  for (let y = 0; y < M; y++) {
    const r0 = xi[y] * L, o = y * 4;
    for (let c = 0; c < L; c++) row[c] = lat[r0 + c] * w[o] + lat[r0 + L + c] * w[o + 1] + lat[r0 + 2 * L + c] * w[o + 2] + lat[r0 + 3 * L + c] * w[o + 3];
    for (let x = 0; x < M; x++) { const i = xi[x], q = x * 4; out[y * M + x] += gain * 2.4 * (row[i] * w[q] + row[i + 1] * w[q + 1] + row[i + 2] * w[q + 2] + row[i + 3] * w[q + 3]); }
  }
}

export function createGeo() {
  const N = GEO_N, size = GEO.size, cell = size / N, x0 = GEO.x0, z0 = GEO.z0, NN = N * N;
  const tm = makeTM(GEO.lat0, GEO.lon0), rings = decodeRings();

  // ---- kıyı çokgenlerini ızgaraya boya (kenar yumuşatmalı), kıyıya işaretli uzaklığı çıkar ----
  const cv = document.createElement('canvas'); cv.width = cv.height = N;
  const g = cv.getContext('2d', { willReadFrequently: true });
  g.fillStyle = '#000'; g.fillRect(0, 0, N, N); g.fillStyle = '#fff';
  const kk = N / size; let open = false;
  for (const r of rings) {
    if (!r.hole) { if (open) g.fill('evenodd'); g.beginPath(); open = true; }
    for (let i = 0; i < r.n; i++) { const x = (r.pts[i * 2] - x0) * kk, y = (r.pts[i * 2 + 1] - z0) * kk; if (i) g.lineTo(x, y); else g.moveTo(x, y); }
    g.closePath();
  }
  if (open) g.fill('evenodd');
  const img = g.getImageData(0, 0, N, N).data;
  let outer = new Float32Array(NN), inner = new Float32Array(NN);
  for (let i = 0; i < NN; i++) {
    const a = img[i * 4] / 255;
    outer[i] = a >= 1 ? 0 : a <= 0 ? 1e20 : Math.pow(Math.max(0, 0.5 - a), 2);
    inner[i] = a >= 1 ? 1e20 : a <= 0 ? 0 : Math.pow(Math.max(0, a - 0.5), 2);
  }
  cv.width = cv.height = 1;
  edt2d(outer, N); edt2d(inner, N);
  const sd = new Float32Array(NN);       // metre: denizde +, karada −
  for (let i = 0; i < NN; i++) sd[i] = (Math.sqrt(outer[i]) - Math.sqrt(inner[i])) * cell;
  outer = inner = null;

  // ---- arazi: ölçülmüş yükseklik (SRTM) + verinin çözünürlüğünün altındaki ince doku ----
  const dem = upsample(decodeDem(), DEM_N, N);
  // Yarım çözünürlükte (110 m) düzgün gürültü: bitki örtüsü dağılımı (nB) ve ince yüzey dokusu (fine)
  const M2 = N >> 1, MM = M2 * M2, nB = new Float32Array(MM), fine = new Float32Array(MM);
  splineNoise(M2, 7.5, 12, nB, 1.0); splineNoise(M2, 3.2, 13, nB, 0.55);
  splineNoise(M2, 1.6, 21, fine, 0.6); splineNoise(M2, 0.9, 22, fine, 0.4);
  const half = (arr, i, j) => {       // yarım çözünürlüklü ızgaradan çift doğrusal örnek
    const fx = Math.min(M2 - 1.001, Math.max(0, (i - 0.5) * 0.5)), fy = Math.min(M2 - 1.001, Math.max(0, (j - 0.5) * 0.5)), xi = fx | 0, yi = fy | 0, tx = fx - xi, ty = fy - yi, o = yi * M2 + xi;
    return (arr[o] * (1 - tx) + arr[o + 1] * tx) * (1 - ty) + (arr[o + M2] * (1 - tx) + arr[o + M2 + 1] * tx) * ty;
  };
  const h = new Float32Array(NN), dere = new Float32Array(NN);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const k = j * N + i, d = sd[k];
    if (d > 0) continue;
    // Kıyı çizgisinde yükseklik sıfırdan başlar, 60 m içeride veriye kavuşur (veri hücresi 73 m: kıyıdaki yarlar dik kalır).
    // İnce doku: eğimle artar (kayalık yamaç pürüzlüdür, ova düzdür).
    const din = -d, il = i > 0 ? k - 1 : k, ir = i < N - 1 ? k + 1 : k, ju = j > 0 ? k - N : k, jd = j < N - 1 ? k + N : k;
    const sl = Math.hypot(dem[ir] - dem[il], dem[jd] - dem[ju]) / (2 * cell), ramp = 1 - Math.exp(-din / 22);
    h[k] = Math.max(0.25 + 0.012 * Math.min(din, 150), (dem[k] + half(fine, i, j) * (0.6 + 9 * Math.min(sl, 0.9))) * ramp);
  }
  // ---- deniz dibi: ölçüm yok. Kıyı ne kadar dikse su o kadar çabuk derinleşir (yar dibinde derin, kumsal önünde sığ); liman içleri derindir.
  // Kıyı şeridinin ortalama eğimi yarım çözünürlükte (110 m) hesaplanır ve çevreye yayılır.
  {
    let a = new Float32Array(MM), w = new Float32Array(MM), t1 = new Float32Array(MM), t2 = new Float32Array(MM);
    for (let j = 0; j < M2; j++) for (let i = 0; i < M2; i++) { const k = (j * 2) * N + i * 2, d = sd[k]; if (d <= -50 && d >= -260) { a[j * M2 + i] = h[k] / (20 - d); w[j * M2 + i] = 1; } }
    const R = 3, blur = (src, dst, step, len, lines, lstep) => { for (let l = 0; l < lines; l++) { const o = l * lstep; let acc = 0; for (let i = -R; i < len; i++) { if (i + R < len) acc += src[o + (i + R) * step]; if (i - R - 1 >= 0) acc -= src[o + (i - R - 1) * step]; if (i >= 0) dst[o + i * step] = acc; } } };
    blur(a, t1, 1, M2, M2, M2); blur(t1, a, M2, M2, M2, 1); blur(w, t2, 1, M2, M2, M2); blur(t2, w, M2, M2, M2, 1);
    t1 = t2 = null;
    const hb = new Uint8Array(MM);
    for (const p of GEO.yerler) if (p.tur === 'liman' || p.tur === 'marina') { const r = Math.ceil(380 / (cell * 2)), ci = Math.floor((p.x - x0) / (cell * 2)), cj = Math.floor((p.z - z0) / (cell * 2)); for (let j = cj - r; j <= cj + r; j++) for (let i = ci - r; i <= ci + r; i++) if (i >= 0 && j >= 0 && i < M2 && j < M2) hb[j * M2 + i] = 1; }
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const k = j * N + i, d = sd[k]; if (d <= 0) continue;
      const q = (j >> 1) * M2 + (i >> 1), sl = hb[q] ? 0.6 : w[q] > 0.5 ? clamp(a[q] / w[q] * 0.9, 0.035, 0.6) : 0.08;
      h[k] = -Math.min(1.2 + 120 * (1 - Math.exp(-d / 1400)), 0.4 + d * sl);
    }
  }
  // ---- dere yatakları: su kıyıdan içeri doğru "taşkın" sırasıyla izlenir (çukurda takılmaz), akışın toplandığı yerler bulunur ----
  // Arazi oyulmaz (vadiler veride vardır); yalnızca bitki örtüsü dere boylarında sıklaşır. Yarım çözünürlükte hesaplanır.
  {
    const M = M2, hh = new Float32Array(MM), isL = new Uint8Array(MM);
    for (let j = 0; j < M; j++) for (let i = 0; i < M; i++) { const a = (j * 2) * N + i * 2, k = j * M + i; hh[k] = (h[a] + h[a + 1] + h[a + N] + h[a + N + 1]) * 0.25; isL[k] = (sd[a] + sd[a + 1] + sd[a + N] + sd[a + N + 1]) <= 0 ? 1 : 0; }
    const fill = new Float32Array(MM), recv = new Int32Array(MM).fill(-1), st = new Uint8Array(MM), heap = new Int32Array(MM), order = new Int32Array(MM);
    let hn = 0, on = 0;
    const push = (k) => { let i = hn++; while (i > 0) { const p = (i - 1) >> 1; if (fill[heap[p]] <= fill[k]) break; heap[i] = heap[p]; i = p; } heap[i] = k; };
    const pop = () => { const top = heap[0], k = heap[--hn]; let i = 0; for (;;) { let c = i * 2 + 1; if (c >= hn) break; if (c + 1 < hn && fill[heap[c + 1]] < fill[heap[c]]) c++; if (fill[heap[c]] >= fill[k]) break; heap[i] = heap[c]; i = c; } heap[i] = k; return top; };
    for (let j = 1; j < M - 1; j++) for (let i = 1; i < M - 1; i++) { const k = j * M + i; if (isL[k] && !(isL[k - 1] && isL[k + 1] && isL[k - M] && isL[k + M])) { fill[k] = hh[k]; st[k] = 1; push(k); } }
    const NB = [-M - 1, -M, -M + 1, -1, 1, M - 1, M, M + 1], ND = [1.414, 1, 1.414, 1, 1, 1.414, 1, 1.414];
    while (hn > 0) {
      const k = pop(); order[on++] = k; const i = k % M, j = (k / M) | 0;
      if (i < 1 || j < 1 || i > M - 2 || j > M - 2) continue;
      for (let n = 0; n < 8; n++) { const q = k + NB[n]; if (!isL[q] || st[q]) continue; st[q] = 1; fill[q] = Math.max(hh[q], fill[k] + 0.01 * ND[n]); recv[q] = k; push(q); }
    }
    const acc = new Float32Array(MM);
    for (let q = on - 1; q >= 0; q--) { const k = order[q]; acc[k] += 1; if (recv[k] >= 0) acc[recv[k]] += acc[k]; }
    let wet = new Float32Array(MM), tmp = new Float32Array(MM);
    for (let q = 0; q < on; q++) { const k = order[q]; wet[k] = Math.min(1, Math.max(0, (Math.pow(acc[k], 0.40) - 1.6) / 3.2)); }
    for (let pass = 0; pass < 2; pass++) {            // dere yatağını yanlara doğru genişlet
      for (let j = 1; j < M - 1; j++) for (let i = 1; i < M - 1; i++) { const k = j * M + i; tmp[k] = (wet[k] * 2 + wet[k - 1] + wet[k + 1] + wet[k - M] + wet[k + M]) / 6; }
      const t = wet; wet = tmp; tmp = t;
    }
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const k = j * N + i; if (sd[k] <= 0) dere[k] = half(wet, i, j); }
  }
  // haritada olmayan ama uzaktan seçilen adacıklar (Petrokaravo grubu): kaba ızgaraya kaba biçimi işlenir, yakında ayrıntısı gelir (js/kayalar.js)
  for (const gr of GRUPLAR) if (gr.uzak) {
    const c = gr.xz || tm.toLocal(gr.yer[0], gr.yer[1]), [, , , a, b, yon, tepe] = gr.uye[0], y = yon * DEG, ux = Math.sin(y), uz = -Math.cos(y), ci = Math.floor((c[0] - x0) / cell), cj = Math.floor((c[1] - z0) / cell);
    for (let j = cj - 2; j <= cj + 2; j++) for (let i = ci - 2; i <= ci + 2; i++) { const dx = x0 + (i + 0.5) * cell - c[0], dz = z0 + (j + 0.5) * cell - c[1], r = Math.hypot((dx * ux + dz * uz) / a, (dz * ux - dx * uz) / b); if (r < 1.15 || (i === ci && j === cj)) { const k = j * N + i; h[k] = Math.max(1, tepe * (1 - 0.5 * r * r)); sd[k] = -6; } }
  }
  let hmax = 0; for (let k = 0; k < NN; k++) if (h[k] > hmax) hmax = h[k];

  // ---- kaya türü ve bitki örtüsü bölgeleri (js/jeo.js), 219 m'lik ızgarada ----
  // kaya: volkanik, marn, filiş, genç lav. ortu: çam, maki, garig, tarım. ortu2 (yalnız işlemcide): zeytin, fıstık, narenciye, ardıç
  const C = 512, veg = new Float32Array(C * C), cc = size / C, kaya = new Uint8Array(C * C * 4), ortu = new Uint8Array(C * C * 4), ortu2 = new Uint8Array(C * C * 4);
  {
    const kw = new Float32Array(C * C * 5), ow = new Float32Array(C * C * 9), KI = { V: 0, M: 1, F: 2, L: 3 };
    for (let k = 0; k < C * C; k++) { kw[k * 5 + 4] = 1; ow[k * 9 + 8] = 1; ow[k * 9 + 7] = TABAN.siklik; for (let q = 0; q < 7; q++) ow[k * 9 + q] = TABAN.oran[q]; }
    const each = (lat, lon, r, pw, fn) => { const c = tm.toLocal(lat, lon), R = r * 1000 * 1.75, i0 = Math.max(0, Math.floor((c[0] - R - x0) / cc)), i1 = Math.min(C - 1, Math.floor((c[0] + R - x0) / cc)), j0 = Math.max(0, Math.floor((c[1] - R - z0) / cc)), j1 = Math.min(C - 1, Math.floor((c[1] + R - z0) / cc)); for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const d = Math.hypot(x0 + (i + 0.5) * cc - c[0], z0 + (j + 0.5) * cc - c[1]) / (r * 1000), w = Math.exp(-Math.pow(d, pw)); if (w > 1e-3) fn(j * C + i, w); } };
    for (const [lat, lon, r, t, g = 1] of KAYA) each(lat, lon, r, 6, (k, w) => { const a = w * g * (t === 'L' ? 60 : 12); kw[k * 5 + KI[t]] += a; kw[k * 5 + 4] += a; });
    for (const [lat, lon, r, d, o] of ORTU) { const g = 9 * Math.pow(3 / r, 1.2); each(lat, lon, r, 4, (k, w) => { const a = w * g; for (let q = 0; q < 7; q++) ow[k * 9 + q] += a * o[q]; ow[k * 9 + 7] += a * d; ow[k * 9 + 8] += a; }); }
    for (let k = 0; k < C * C; k++) {
      const a = 1 / kw[k * 5 + 4], b = 1 / ow[k * 9 + 8], o = (q) => ow[k * 9 + q] * b * 255; for (let q = 0; q < 4; q++) kaya[k * 4 + q] = Math.round(kw[k * 5 + q] * a * 255);
      ortu[k * 4] = o(0); ortu[k * 4 + 1] = o(1); ortu[k * 4 + 2] = o(2); ortu[k * 4 + 3] = Math.min(255, o(3) + o(4) + o(5)); ortu2[k * 4] = o(3); ortu2[k * 4 + 1] = o(4); ortu2[k * 4 + 2] = o(5); ortu2[k * 4 + 3] = o(6); veg[k] = ow[k * 9 + 7] * b;
    }
  }
  // yerleşimler ince ızgarada doğrudan (küçük kasabalar kaba ızgarada kaybolur)
  const urbF = new Float32Array(NN);
  // fener ve nirengi yapılarının çevresi: yerleşim sayılmaz, ama arazi burada ince ayrıntı eklemez (yapı zemine otursun)
  for (const m of GEO.fenerler.concat(GEO.nirengiler)) { const ci = Math.floor((m.x - x0) / cell), cj = Math.floor((m.z - z0) / cell); for (let j = cj - 1; j <= cj + 1; j++) for (let i = ci - 1; i <= ci + 1; i++) if (i >= 0 && j >= 0 && i < N && j < N && sd[j * N + i] <= 0) urbF[j * N + i] = 0.05; }
  // Bir yerleşimin yoğunluğu yalnızca merkezine karadan bağlı hücrelere yayılır (karşı adaya ya da boğazın öte yakasına taşmaz).
  {
    const mark = new Uint16Array(NN), queue = new Int32Array(Math.ceil(Math.PI * Math.pow(Math.max(...GEO.yerlesimler.map((t) => t.r)) * 1.9 / cell + 3, 2)) + 64);
    GEO.yerlesimler.forEach((t, ti) => {
      const R = t.r * 1.9, R2 = R * R, ci = clamp(Math.floor((t.x - x0) / cell), 2, N - 3), cj = clamp(Math.floor((t.z - z0) / cell), 2, N - 3);
      let start = -1, bd = 1e9;
      for (let j = cj - 6; j <= cj + 6; j++) for (let i = ci - 6; i <= ci + 6; i++) { if (i < 0 || j < 0 || i >= N || j >= N) continue; const k = j * N + i, dd = (i - ci) * (i - ci) + (j - cj) * (j - cj); if (sd[k] <= 0 && dd < bd) { bd = dd; start = k; } }
      if (start < 0) return;
      let qh = 0, qt = 0; queue[qt++] = start; mark[start] = ti + 1;
      while (qh < qt) {
        const k = queue[qh++], i = k % N, j = (k / N) | 0, dx = x0 + (i + 0.5) * cell - t.x, dz = z0 + (j + 0.5) * cell - t.z, v = t.yog * Math.exp(-2.0 * (dx * dx + dz * dz) / (t.r * t.r));
        if (v > urbF[k]) urbF[k] = v;
        for (const q of [k - 1, k + 1, k - N, k + N]) { if (q < 0 || q >= NN || mark[q] === ti + 1 || sd[q] > 0) continue; const qi = q % N; if (Math.abs(qi - i) > 1) continue; const ex = x0 + (qi + 0.5) * cell - t.x, ez = z0 + (((q / N) | 0) + 0.5) * cell - t.z; if (ex * ex + ez * ez > R2) continue; mark[q] = ti + 1; queue[qt++] = q; }
      }
    });
  }
  // liman çevresinde kıyı rıhtımdır: yamaç dik olsa da su kenarı düzlenmiş, taş duvarla çevrilmiştir. [yarıçap m] ya da [x, z, yarıçap] listesi;
  // yalnız yarıçap verilirse liman, kasaba merkezine en yakın kıyıdır. Sonuç yerleşimin kendisine yazılır: liman (nokta), rihtim (daireler)
  const RIHTIM = { Hydra: [[-3010, 33345, 390]], Kamini: 90, Poros: [[-4080, 16800, 640]], Egina: [[-6290, -10590, 640]], Spetses: [[-30266, 42640, 470], [-29640, 43250, 330]], Perdika: 210, Souvala: 230, 'Agia Marina': 190, Methana: 380, Galatas: 420, Ermioni: 420, 'Skala (Angistri)': 230, 'Megalochori (Angistri)': 160, Salamina: 560, Selinia: 380, Korfos: 260, 'Palaia Epidavros': 300, 'Porto Heli': 460, Lavrio: 620 }, rih = new Uint8Array(NN);
  for (const t of GEO.yerlesimler) {
    let L = RIHTIM[t.ad], n = Math.ceil(t.r * 1.2 / cell); const ci = Math.floor((t.x - x0) / cell), cj = Math.floor((t.z - z0) / cell); let bd = 1e9, p = null;
    for (let j = Math.max(1, cj - n); j <= Math.min(N - 2, cj + n); j++) for (let i = Math.max(1, ci - n); i <= Math.min(N - 2, ci + n); i++) { const k = j * N + i, d = Math.hypot(i - ci, j - cj); if (sd[k] <= 0 && sd[k] > -62 && urbF[k] > 0.05 && d < bd) { bd = d; p = [x0 + (i + 0.5) * cell, z0 + (j + 0.5) * cell]; } }
    t.liman = Array.isArray(L) ? [L[0][0], L[0][1]] : p; t.rihtim = Array.isArray(L) ? L : L && p ? [[p[0], p[1], L]] : [];
    if (t.bicem === 'kent' && /Pire|Perama|Faliro|Alimos/.test(t.ad)) { const m = Math.ceil(t.r * 1.15 / cell); for (let j = Math.max(1, cj - m); j <= Math.min(N - 2, cj + m); j++) for (let i = Math.max(1, ci - m); i <= Math.min(N - 2, ci + m); i++) { const k = j * N + i; if (Math.abs(sd[k]) < 80 && (sd[k] > 0 || urbF[k] > 0.05) && Math.hypot(i - ci, j - cj) < m) rih[k] = 2; } }
    for (const [cx, cz, R] of t.rihtim) { const ai = Math.floor((cx - x0) / cell), aj = Math.floor((cz - z0) / cell), m = Math.ceil(R / cell) + 1; for (let j = aj - m; j <= aj + m; j++) for (let i = ai - m; i <= ai + m; i++) { if (i < 1 || j < 1 || i >= N - 1 || j >= N - 1) continue; const k = j * N + i; if (Math.abs(sd[k]) < 80 && (sd[k] > 0 || urbF[k] > 0.05) && Math.hypot(x0 + (i + 0.5) * cell - cx, z0 + (j + 0.5) * cell - cz) < R) rih[k] = 1; } }
  }
  const bil = (arr, n, u, v) => { const fx = clamp(u * n - 0.5, 0, n - 1.001), fy = clamp(v * n - 0.5, 0, n - 1.001), xi = fx | 0, yi = fy | 0, tx = fx - xi, ty = fy - yi, o = yi * n + xi; return (arr[o] * (1 - tx) + arr[o + 1] * tx) * (1 - ty) + (arr[o + n] * (1 - tx) + arr[o + n + 1] * tx) * ty; };

  // ---- dokular: (yükseklik, kıyı uzaklığı) yarım kayan nokta + (normal, bitki, yerleşim) 8 bit ----
  const toH = THREE.DataUtils.toHalfFloat;
  const dth = mulberry32(909);
  const nrm = new Uint8Array(NN * 4), l0 = new Uint16Array(NN * 2);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const k = j * N + i, il = i > 0 ? k - 1 : k, ir = i < N - 1 ? k + 1 : k, ju = j > 0 ? k - N : k, jd = j < N - 1 ? k + N : k;
    const gx = (h[ir] - h[il]) / ((ir - il) * cell || cell), gz = (h[jd] - h[ju]) / (((jd - ju) / N) * cell || cell), inv = 1 / Math.sqrt(gx * gx + gz * gz + 1);
    // 8 bitlik normalde yumuşak yamaçlar şerit şerit görünmesin diye nicemleme rastgele kaydırılır
    nrm[k * 4] = Math.round(clamp(-gx * inv * 0.5 + 0.5, 0, 1) * 255 + dth() - 0.5); nrm[k * 4 + 1] = Math.round(clamp(-gz * inv * 0.5 + 0.5, 0, 1) * 255 + dth() - 0.5);
    const slope = 1 - inv, land = sd[k] <= 0;
    // bitki: bölgesel yoğunluk × dağılım gürültüsü; dere boyları ve kuzeye bakan yamaçlar daha yeşil, sarp ve yüksek yerler çıplak
    const north = clamp(gz * 2.2, -0.45, 0.6);
    const vg = land ? clamp((bil(veg, C, (i + 0.5) / N, (j + 0.5) / N) * (0.5 + 1.1 * clamp(half(nB, i, j) * 0.5 + 0.5, 0, 1)) * (1 + north) + 0.5 * dere[k]) * (1 - smoothstep(0.30, 0.58, slope)) * (1 - 0.6 * smoothstep(500, 1000, h[k])), 0, 1) : 0;
    let ub = land ? (urbF[k] <= 0.05 ? urbF[k] : clamp(urbF[k] * (1 - smoothstep(0.13, 0.36, slope)) * (1 - smoothstep(170, 430, h[k])), 0, 1)) : 0;
    if (rih[k]) ub = rih[k] === 2 ? 0.95 : 0.60;      // rıhtım; büyük kentte (0,95) düzlük daha geniştir (js/relief.js)
    nrm[k * 4 + 2] = Math.round(vg * 255); nrm[k * 4 + 3] = Math.round(ub * 255);
    l0[k * 2] = toH(h[k]); l0[k * 2 + 1] = toH(clamp(sd[k], -30000, 30000));
  }
  const mips = [{ data: l0, width: N, height: N }];
  { // yükseklikte ortalama ile en yükseğin karışımı: uzakta küçük adalar ve sırtlar kaybolmaz
    let ph = h, ps = sd, n = N;
    while (n > 1) {
      const m = n >> 1, nh = new Float32Array(m * m), ns = new Float32Array(m * m), d = new Uint16Array(m * m * 2);
      for (let j = 0; j < m; j++) for (let i = 0; i < m; i++) {
        const a = (j * 2) * n + i * 2, b = a + 1, c = a + n, e = c + 1, k = j * m + i;
        const avg = (ph[a] + ph[b] + ph[c] + ph[e]) * 0.25, mx = Math.max(ph[a], ph[b], ph[c], ph[e]);
        nh[k] = avg + (mx - avg) * 0.6; ns[k] = (ps[a] + ps[b] + ps[c] + ps[e]) * 0.25;
        d[k * 2] = toH(nh[k]); d[k * 2 + 1] = toH(clamp(ns[k], -30000, 30000));
      }
      mips.push({ data: d, width: m, height: m }); ph = nh; ps = ns; n = m;
    }
  }
  const tex = new THREE.DataTexture(l0, N, N, THREE.RGFormat, THREE.HalfFloatType);
  tex.mipmaps = mips; tex.generateMipmaps = false; tex.minFilter = THREE.LinearMipmapLinearFilter; tex.magFilter = THREE.LinearFilter;
  tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping; tex.needsUpdate = true;
  const ntex = new THREE.DataTexture(nrm, N, N, THREE.RGBAFormat, THREE.UnsignedByteType);
  ntex.generateMipmaps = true; ntex.minFilter = THREE.LinearMipmapLinearFilter; ntex.magFilter = THREE.LinearFilter; ntex.wrapS = ntex.wrapT = THREE.ClampToEdgeWrapping; ntex.needsUpdate = true;
  const rtex = (d) => { const t = new THREE.DataTexture(d, C, C, THREE.RGBAFormat, THREE.UnsignedByteType); t.minFilter = t.magFilter = THREE.LinearFilter; t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; t.needsUpdate = true; return t; };
  uni('uGeoKaya', rtex(kaya)); uni('uGeoOrtu', rtex(ortu));
  uni('uGeoTex', tex); uni('uGeoNrm', ntex);
  uni('uOccTex', null); uni('uOccUV', new THREE.Vector4(0, 0, 1, 0));       // yapı ve ağaç gölgeleri (js/town.js doldurur)
  const uv = uni('uGeoUV', new THREE.Vector4(0, 0, 1 / size, cell)).value;

  const samp = (arr, x, z) => {
    const fx = clamp((x - x0) / cell - 0.5, 0, N - 1.001), fz = clamp((z - z0) / cell - 0.5, 0, N - 1.001), xi = fx | 0, zi = fz | 0, tx = fx - xi, tz = fz - zi, o = zi * N + xi;
    return (arr[o] * (1 - tx) + arr[o + 1] * tx) * (1 - tz) + (arr[o + N] * (1 - tx) + arr[o + N + 1] * tx) * tz;
  };
  const chan = (x, z, c) => { const fx = clamp((x - x0) / cell - 0.5, 0, N - 1.001), fz = clamp((z - z0) / cell - 0.5, 0, N - 1.001), xi = fx | 0, zi = fz | 0, tx = fx - xi, tz = fz - zi, o = (zi * N + xi) * 4 + c; return ((nrm[o] * (1 - tx) + nrm[o + 4] * tx) * (1 - tz) + (nrm[o + N * 4] * (1 - tx) + nrm[o + N * 4 + 4] * tx) * tz) / 255; };
  const reg = (arr, x, z, out) => { const fx = clamp((x - x0) / cc - 0.5, 0, C - 1.001), fz = clamp((z - z0) / cc - 0.5, 0, C - 1.001), xi = fx | 0, zi = fz | 0, tx = fx - xi, tz = fz - zi, o = (zi * C + xi) * 4, a = (1 - tx) * (1 - tz) / 255, b = tx * (1 - tz) / 255, c = (1 - tx) * tz / 255, d = tx * tz / 255; for (let q = 0; q < 4; q++) out[q] = arr[o + q] * a + arr[o + 4 + q] * b + arr[o + C * 4 + q] * c + arr[o + C * 4 + 4 + q] * d; return out; };
  const places = GEO.yerler.map((p) => Object.assign({}, p));
  const geo = {
    N, size, cell, x0, z0, x1: x0 + size, z1: z0 + size, rings, places, towns: GEO.yerlesimler, peaks: GEO.zirveler, lights: GEO.fenerler.concat(EK_FENER.map((f) => { const c = tm.toLocal(f.yer[0], f.yer[1]); return { ...f, x: c[0], z: c[1] }; }), MENDIREK.filter((m) => m.fener).map((m) => { const q = m.p[m.p.length - 1], k = m.fener === 'kirmizi', d = m.ad.includes('Hydra') ? 2 : 1; return { ad: m.ad.replace('mendireği', 'mendirek'), x: q[0], z: q[1], kar: `Fl${d > 1 ? '(2)' : ''} ${k ? 'R' : 'G'} ${d > 1 ? 6 : 3}s 7m`, renk: k ? 'R' : 'G', grup: d, per: d > 1 ? 6 : 3, uzun: null, odak: 7, kule: 'yuvarlak', boy: 5.4, krenk: k ? 'kırmızı' : 'yeşil', kubbe: k ? 'kırmızı' : 'yeşil', ev: false, sinif: 'liman', menzil: 4 }; })).map((p) => Object.assign({}, p)), marks: GEO.nirengiler.concat(GRUPLAR.filter((g) => g.sapel).map((g) => { const c = tm.toLocal(g.yer[0], g.yer[1]); return { tur: 'şapel', ad: 'Zoodochos Pigi', x: c[0] - 14, z: c[1] + 2 }; }), MENDIREK.filter((m) => m.sapel).map((m) => { const a = m.p[m.p.length - 2], b = m.p[m.p.length - 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / L, uz = (b[1] - a[1]) / L; return { tur: 'şapel', ad: 'Agios Nikolaos', x: b[0] - ux * 21, z: b[1] - uz * 21, yaw: Math.atan2(-uz, ux), beyaz: 1 }; })).map((p) => Object.assign({}, p)), hmax, kaynak: GEO.kaynak, tex, ntex, raw: { h, sd },
    toLatLon: tm.toLatLon, toLocal: tm.toLocal,
    // kıyıya işaretli uzaklık (m): denizde +, karada −
    sd: (x, z) => samp(sd, x, z),
    // ölçülmüş yüzey (m; denizde eksi). Ayrıntılı yüzey için height: js/relief.js kurulunca onunla değişir.
    base: (x, z) => samp(h, x, z),
    height: (x, z) => samp(h, x, z),
    shore: (x, z) => samp(sd, x, z),
    // yerleşim yoğunluğu (0..1)
    urban: (x, z) => chan(x, z, 3),
    // bitki örtüsü yoğunluğu (0..1)
    veg: (x, z) => chan(x, z, 2),
    // kaya türü oranları: out = [volkanik, marn, filiş, genç lav]
    kaya: (x, z, out) => reg(kaya, x, z, out),
    // bitki türü oranları: a = [çam, maki, garig, tarım], b = [zeytin, fıstık, narenciye, ardıç]
    ortu: (x, z, a, b) => { reg(ortu, x, z, a); reg(ortu2, x, z, b); },
    // su derinliği (m): ölçüm değil; kıyıya uzaklıktan ve kıyının dikliğinden türetilir
    depth: (x, z) => Math.max(0, -samp(h, x, z)),
    inside: (x, z, m = 0) => x > x0 + m && x < x0 + size - m && z > z0 + m && z < z0 + size - m,
    // görüntüleme başlangıcı (kayan merkez) değişince doku koordinatı kayması
    setOrigin(ox, oz) { uv.x = (ox - x0) / size; uv.y = (oz - z0) / size; },
    // Tek yönde açık su mesafesi (m): kıyıya uzaklık alanında adım adım ilerler. Harita dışı açık deniz sayılır (güney ve doğu daha açık).
    ray(x, z, a, maxD = 2.5e5) {
      const ux = Math.sin(a), uz = -Math.cos(a), kes = (q) => mendirekIsin(x, z, ux, uz, q); let t = 0;
      for (let i = 0; i < 500 && t < maxD; i++) {
        const px = x + ux * t, pz = z + uz * t;
        if (px < x0 || px > x0 + size || pz < z0 || pz > z0 + size) return kes(Math.min(maxD, t + (pz > z0 + size ? 1.0e5 : px > x0 + size ? 6.0e4 : 2.5e4)));
        const d = samp(sd, px, pz); if (d <= 0) return kes(t);
        t += Math.max(45, d * 0.85);
      }
      return kes(Math.min(t, maxD));
    },
    // Rüzgârüstündeki etkin açık su mesafesi (m). from: rüzgârın geldiği pusula yönü (rad).
    // ±40° içindeki dokuz yönün karekök ortalaması: dalga yüksekliği mesafenin kareköküyle büyür, dar bir ağızdan giren dalga yayılır.
    fetch(x, z, from) {
      let sum = 0, ws = 0;
      for (let k = -4; k <= 4; k++) { const da = k * 0.175, w = Math.cos(da * 1.6); sum += w * Math.sqrt(geo.ray(x, z, from + da)); ws += w; }
      return Math.pow(sum / ws, 2);
    },
    // Çevrenin ne kadarı yakın kıyıyla kapalı (0 açık .. 1 her yanı 500 m içinde kara): liman ve koy içi sakinliği
    enclosure(x, z) { let n = 0; for (let k = 0; k < 16; k++) if (geo.ray(x, z, k * 0.3927, 600) < 500) n++; return n / 16; },
    // en yakın yer adı
    nearest(x, z, maxRank = 9) { let best = null, bd = 1e18; for (const p of places) { if (p.onem > maxRank) continue; const d = Math.hypot(p.x - x, p.z - z); if (d < bd) { bd = d; best = p; } } return best ? { yer: best, uzaklik: bd } : null; },
    place: (ad) => places.find((p) => p.ad === ad) || null,
  };
  return geo;
}
