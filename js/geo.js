// Saronik Körfezi: gerçek kıyı çizgisi, kıyıya uzaklık alanı, bilinen zirvelerden üretilen arazi, yer adları, enlem/boylam.
// Kıyı çizgisi veriden gelir (js/geodata.js). Arazi yüksekliği ölçüm değildir: zirvelerin bilinen yükseklikleri ve
// kıyıya uzaklıktan üretilir. Deniz derinliği de kıyıya uzaklıktan türetilir (gerçek harita derinliği değil).
// Koordinatlar: x doğu, z güney, metre; başlangıç 37.65°K 23.50°D (enine Merkator, WGS84).
import { THREE, uni, DEG, clamp, smoothstep, mulberry32 } from './lib.js';
import { GEO, GEO_KIYI } from './geodata.js';

export const GEO_N = 2048;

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

  // ---- arazi: zirveler + kıyıdan içeri yükselen taban + sırtlı gürültü ----
  const P = new Float32Array(NN), core = new Float32Array(NN), PL = new Float32Array(NN);
  // Komşu zirvelerin etekleri üst üste binince tepe noktaları şişer: her zirvenin genliği, kendi merkezinde
  // toplam alan bilinen yüksekliğe eşit olacak biçimde ayarlanır.
  const pks = GEO.zirveler.map((p) => p.slice()), amp = pks.map((p) => p[2]);
  const fieldAt = (x, z) => { let sum = 0; pks.forEach((q, i) => { const sa = Math.sin(q[5] * DEG), ca = Math.cos(q[5] * DEG), dx = x - q[0], dz = z - q[1], u = (dx * sa - dz * ca) / q[3], v = (dx * ca + dz * sa) / q[4], gq = amp[i] * Math.exp(-(u * u + v * v)); sum += gq * gq * Math.sqrt(gq); }); return Math.pow(sum, 0.4); };
  for (let it = 0; it < 6; it++) pks.forEach((q, i) => { amp[i] *= q[2] / Math.max(1, fieldAt(q[0], q[1])); });
  pks.forEach((q, i) => { q[2] = amp[i]; });
  for (const pk of pks) {
    const [px, pz, ph, ra, rb, az] = pk, sa = Math.sin(az * DEG), ca = Math.cos(az * DEG), R = 2.6 * Math.max(ra, rb), Lk = clamp(0.14 * rb, 45, 320);       // dar kütlelerde kıyı daha dik yükselir
    const i0 = Math.max(0, Math.floor((px - R - x0) / cell)), i1 = Math.min(N - 1, Math.ceil((px + R - x0) / cell));
    const j0 = Math.max(0, Math.floor((pz - R - z0) / cell)), j1 = Math.min(N - 1, Math.ceil((pz + R - z0) / cell));
    for (let j = j0; j <= j1; j++) {
      const dz = z0 + (j + 0.5) * cell - pz;
      for (let i = i0; i <= i1; i++) {
        const k = j * N + i; if (sd[k] > 0) continue;
        const dx = x0 + (i + 0.5) * cell - px, u = (dx * sa - dz * ca) / ra, v = (dx * ca + dz * sa) / rb, e = u * u + v * v;
        if (e > 6.5) continue;
        const gq = ph * Math.exp(-e), g25 = gq * gq * Math.sqrt(gq); P[k] += g25; PL[k] += g25 * Lk;
        const c = Math.exp(-3.2 * e); if (c > core[k]) core[k] = c;
      }
    }
  }
  // Yarım çözünürlükte (110 m) gürültü: geniş dalgalanma (2 km), orta (800 m ve 350 m)
  const M2 = N >> 1, MM = M2 * M2, nA = new Float32Array(MM), nB = new Float32Array(MM), fine = new Float32Array(MM);
  splineNoise(M2, 20, 11, nA, 1.0); splineNoise(M2, 7.5, 12, nB, 1.0); splineNoise(M2, 3.2, 13, nB, 0.55);
  splineNoise(M2, 9, 21, fine, 0.5); splineNoise(M2, 4.2, 22, fine, 0.3);
  const half = (arr, i, j) => {       // yarım çözünürlüklü ızgaradan çift doğrusal örnek
    const fx = Math.min(M2 - 1.001, Math.max(0, (i - 0.5) * 0.5)), fy = Math.min(M2 - 1.001, Math.max(0, (j - 0.5) * 0.5)), xi = fx | 0, yi = fy | 0, tx = fx - xi, ty = fy - yi, o = yi * M2 + xi;
    return (arr[o] * (1 - tx) + arr[o + 1] * tx) * (1 - ty) + (arr[o + M2] * (1 - tx) + arr[o + M2 + 1] * tx) * ty;
  };
  const h = new Float32Array(NN), ramp = new Float32Array(NN), dere = new Float32Array(NN);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const k = j * N + i, d = sd[k];
    if (d > 0) { h[k] = Math.max(-3, -0.08 * d); continue; }
    const din = -d, B = 14 + Math.min(230, 0.045 * din), b25 = B * B * Math.sqrt(B), R = 1 - Math.exp(-din * (P[k] + b25) / (PL[k] + b25 * 320));
    const Mm = Math.pow(P[k] + b25, 0.4);
    const fac = 1 + (0.16 * half(nA, i, j) + 0.09 * half(nB, i, j)) * (1 - core[k]);
    h[k] = Math.max(0.02 * din, Mm * R * fac); ramp[k] = R;
  }
  // ---- vadiler: su kıyıdan içeri doğru "taşkın" sırasıyla izlenir (çukurda takılmaz), biriken akış kadar oyulur ----
  // Gerçek akarsu ağı değildir; yamaçlara sırttan kıyıya inen, kollara ayrılan dere yataklarının biçimini verir.
  // Yarım çözünürlükte hesaplanır, oyma derinliği ince ızgaraya örneklenir.
  {
    const M = M2, hh = new Float32Array(MM), isL = new Uint8Array(MM);
    for (let j = 0; j < M; j++) for (let i = 0; i < M; i++) { const a = (j * 2) * N + i * 2, k = j * M + i; hh[k] = (h[a] + h[a + 1] + h[a + N] + h[a + N + 1]) * 0.25 * (1 + 0.05 * nB[k]) + 1.5 * fine[k]; isL[k] = (sd[a] + sd[a + 1] + sd[a + N] + sd[a + N + 1]) <= 0 ? 1 : 0; }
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
    let carve = new Float32Array(MM), tmp = new Float32Array(MM);
    for (let q = 0; q < on; q++) { const k = order[q]; carve[k] = Math.min(150, 20 * (Math.pow(acc[k], 0.40) - 1)); }
    for (let pass = 0; pass < 2; pass++) {            // dere yatağını yanlara doğru genişlet
      for (let j = 1; j < M - 1; j++) for (let i = 1; i < M - 1; i++) { const k = j * M + i; tmp[k] = (carve[k] * 2 + carve[k - 1] + carve[k + 1] + carve[k - M] + carve[k + M]) / 6; }
      const t = carve; carve = tmp; tmp = t;
    }
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const k = j * N + i; if (sd[k] > 0) continue;
      const cv0 = half(carve, i, j), hv = h[k], cut = Math.min(0.6 * hv, cv0 * ramp[k] * (1 - 0.45 * core[k]) * Math.min(1, hv / 60));
      dere[k] = Math.min(1, cv0 / 45);          // dere yatağı: bitki örtüsü burada sıklaşır
      h[k] = Math.max(0.02 * -sd[k], hv - cut + (2.5 + 0.02 * hv) * half(fine, i, j) * ramp[k]);
    }
  }
  let hmax = 0; for (let k = 0; k < NN; k++) if (h[k] > hmax) hmax = h[k];

  // ---- bitki örtüsü ve yerleşim yoğunluğu (kaba ızgarada, sonra örneklenir) ----
  const C = 256, veg = new Float32Array(C * C), urb = new Float32Array(C * C), cc = size / C;
  for (let j = 0; j < C; j++) for (let i = 0; i < C; i++) {
    const x = x0 + (i + 0.5) * cc, z = z0 + (j + 0.5) * cc; let sv = GEO.bitkiTaban, sw = 1, u = 0;
    for (const b of GEO.bitki) { const w = Math.exp(-(Math.pow(x - b[0], 2) + Math.pow(z - b[1], 2)) / (b[2] * b[2])) * 4; sv += w * b[3]; sw += w; }
    veg[j * C + i] = sv / sw;
  }
  // yerleşimler ince ızgarada doğrudan (küçük kasabalar kaba ızgarada kaybolur)
  const urbF = new Float32Array(NN);
  for (const t of GEO.yerlesimler) {
    const R = t.r * 1.9, i0 = Math.max(0, Math.floor((t.x - R - x0) / cell)), i1 = Math.min(N - 1, Math.ceil((t.x + R - x0) / cell)), j0 = Math.max(0, Math.floor((t.z - R - z0) / cell)), j1 = Math.min(N - 1, Math.ceil((t.z + R - z0) / cell));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const k = j * N + i; if (sd[k] > 0) continue;
      const dx = x0 + (i + 0.5) * cell - t.x, dz = z0 + (j + 0.5) * cell - t.z, v = t.yog * Math.exp(-2.0 * (dx * dx + dz * dz) / (t.r * t.r));
      if (v > urbF[k]) urbF[k] = v;
    }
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
    const vg = land ? clamp((bil(veg, C, (i + 0.5) / N, (j + 0.5) / N) * (0.5 + 1.1 * clamp(half(nB, i, j) * 0.5 + 0.5, 0, 1)) + 0.55 * dere[k]) * (1 - smoothstep(0.32, 0.6, slope)) * (1 - 0.6 * smoothstep(500, 1000, h[k])), 0, 1) : 0;
    const ub = land ? clamp(urbF[k] * (1 - smoothstep(0.10, 0.34, slope)) * (1 - smoothstep(170, 430, h[k])), 0, 1) : 0;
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
  uni('uGeoTex', tex); uni('uGeoNrm', ntex);
  const uv = uni('uGeoUV', new THREE.Vector4(0, 0, 1 / size, cell)).value;

  const samp = (arr, x, z) => {
    const fx = clamp((x - x0) / cell - 0.5, 0, N - 1.001), fz = clamp((z - z0) / cell - 0.5, 0, N - 1.001), xi = fx | 0, zi = fz | 0, tx = fx - xi, tz = fz - zi, o = zi * N + xi;
    return (arr[o] * (1 - tx) + arr[o + 1] * tx) * (1 - tz) + (arr[o + N] * (1 - tx) + arr[o + N + 1] * tx) * tz;
  };
  const places = GEO.yerler.map((p) => Object.assign({}, p));
  const geo = {
    N, size, cell, x0, z0, x1: x0 + size, z1: z0 + size, rings, places, towns: GEO.yerlesimler, peaks: GEO.zirveler, hmax, kaynak: GEO.kaynak, tex, ntex,
    toLatLon: tm.toLatLon, toLocal: tm.toLocal,
    // kıyıya işaretli uzaklık (m): denizde +, karada −
    sd: (x, z) => samp(sd, x, z),
    // arazi yüksekliği (m); denizde eksi
    height: (x, z) => samp(h, x, z),
    // su derinliği (m): kıyıya uzaklıktan türetilir
    depth: (x, z) => { const d = samp(sd, x, z); return d <= 0 ? 0 : 1.2 + 120 * (1 - Math.exp(-d / 1400)); },
    inside: (x, z, m = 0) => x > x0 + m && x < x0 + size - m && z > z0 + m && z < z0 + size - m,
    // görüntüleme başlangıcı (kayan merkez) değişince doku koordinatı kayması
    setOrigin(ox, oz) { uv.x = (ox - x0) / size; uv.y = (oz - z0) / size; },
    // Tek yönde açık su mesafesi (m): kıyıya uzaklık alanında adım adım ilerler. Harita dışı açık deniz sayılır (güney ve doğu daha açık).
    ray(x, z, a, maxD = 2.5e5) {
      const ux = Math.sin(a), uz = -Math.cos(a); let t = 0;
      for (let i = 0; i < 500 && t < maxD; i++) {
        const px = x + ux * t, pz = z + uz * t;
        if (px < x0 || px > x0 + size || pz < z0 || pz > z0 + size) return Math.min(maxD, t + (pz > z0 + size ? 1.0e5 : px > x0 + size ? 6.0e4 : 2.5e4));
        const d = samp(sd, px, pz); if (d <= 0) return t;
        t += Math.max(45, d * 0.85);
      }
      return Math.min(t, maxD);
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
