// Deniz yüzeyinin hesap çekirdeği. three.js'e bağlı değildir: ana iş parçacığında, arka plan işçisinde ve Node'da aynı kod çalışır.
//
// Deniz, rüzgârın ürettiği dalga tayfından kurulur. Tayf dört ölçeğe (yüzlerce metrelik ölü denizden santimetrelik çırpıntıya)
// bölünür; her ölçekte 128x128'lik bir kafes üzerinde binlerce dalga bileşeni vardır. Her bileşenin kendi boyu, yönü, genliği
// ve fazı vardır ve kendi hızıyla ilerler (derin su dağılma bağıntısı; kısa çırpıntıda yüzey gerilimi de hesaba katılır):
// uzun dalgalar kısaları geçer, gruplar oluşur ve dağılır, hiçbir an bir öncekinin kopyası olmaz.
// Her karede bileşenler ters Fourier dönüşümüyle toplanır: yükseklik, yatay kayma (sivri tepe, yayvan çukur), eğim ve sıkışma.
// Çizim de tekne fiziği de aynı alanları kullanır.
export const GRAV = 9.81, TAU = Math.PI * 2;
export const KM = 370;           // yerçekimi-kılcal geçiş dalga sayısı (rad/m)
export const CHOP = 0.9;         // yatay kayma katsayısı (1: tam trokoid)
export const KCAP = 480;         // bunun ötesindeki kılcal dalgalar viskoziteyle söner

// Ölçekler: L döşeme boyu (m), N kafes, geom: geometriyi ve fiziği sürer, rot: iki kopyanın birbirine göre dönüklüğü (derece).
// Dalga boyu aralıkları: 15,9 m ve üstü · 2,1-15,9 m · 0,28-2,1 m · 3,7-28 cm. Dalga başına en az dört kafes noktası düşer.
export const CASC = [
  { L: 509, N: 128, geom: true, rot: 0, chop: true },
  { L: 67.3, N: 128, geom: true, rot: 6.5, chop: true },
  { L: 8.9, N: 128, geom: false, rot: -7.5, chop: true },
  { L: 1.17, N: 128, geom: false, rot: 8.5, chop: false },
];
export const NOC = CASC.length, LEVELS = 6;            // doku kademeleri: 128, 64, 32, 16, 8, 4
for (let c = 0; c < NOC; c++) {
  const C = CASC[c], R = C.N / 4;
  C.R = R; C.texel = C.L / C.N; C.dk = TAU / C.L;
  C.kHi = C.dk * R; C.kLo = c ? CASC[c - 1].kHi : 0;
  const a = C.rot * Math.PI / 360;                     // kopyalar ±rot/2 döner
  C.rc = [Math.cos(-a), Math.cos(a)]; C.rs = [Math.sin(-a), Math.sin(a)];
  C.copies = C.rot ? 2 : 1;
  // karışım alanı: iki kopyanın ağırlığı yavaşça değişir (yer yer biri, yer yer öbürü baskın). Desen kendini yinelemez.
  const la = 4.3 * C.L, lb = 6.1 * C.L;
  C.qa = [TAU / la * Math.cos(0.6 + c), TAU / la * Math.sin(0.6 + c)]; C.qb = [TAU / lb * Math.cos(2.1 + 1.7 * c), TAU / lb * Math.sin(2.1 + 1.7 * c)];
  C.fa = 1.3 + 2.1 * c; C.fb = 4.2 + 0.9 * c;
}
export const MIXA = 0.36;

function mulberry32(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

// ---- yarım duyarlıklı (16 bit) kayan noktaya hızlı çevirim: telefonun ekran kartı 32 bitlik dokuyu süzemez ----
const HB = new Uint16Array(512), HS = new Uint8Array(512);
for (let i = 0; i < 256; i++) {
  const e = i - 127;
  if (e < -27) { HB[i] = 0; HB[i | 256] = 0x8000; HS[i] = HS[i | 256] = 24; }
  else if (e < -14) { HB[i] = 0x0400 >> (-e - 14); HB[i | 256] = (0x0400 >> (-e - 14)) | 0x8000; HS[i] = HS[i | 256] = -e - 1; }
  else if (e <= 15) { HB[i] = (e + 15) << 10; HB[i | 256] = ((e + 15) << 10) | 0x8000; HS[i] = HS[i | 256] = 13; }
  else { HB[i] = 0x7c00; HB[i | 256] = 0xfc00; HS[i] = HS[i | 256] = e < 128 ? 24 : 13; }
}
function toHalf(src, dst, n) {
  const u = new Uint32Array(src.buffer, src.byteOffset, n);
  for (let i = 0; i < n; i++) { const f = u[i], e = (f >>> 23) & 511; dst[i] = HB[e] + ((f & 0x7fffff) >> HS[e]); }
}

// ---- deniz durumu: rüzgâr hızı (knot) ve rüzgârüstündeki açık su mesafesinden (m) dalga yüksekliği ve tepe dalga boyu ----
// Kısa mesafede deniz büyüyemez (JONSWAP bağıntıları): kıyı altında düz su, açıldıkça büyüyen deniz.
export function seaState(kn, fetch, swellK) {
  let lamP = Math.min(90, Math.max(3, 0.25 * Math.pow(kn, 1.7)));
  let hs = 0.0055 * Math.pow(kn, 1.85);
  const u10 = kn * 0.5144;
  if (fetch < 1e9 && u10 > 0.5) {
    hs = Math.min(hs, 0.0016 * u10 * Math.sqrt(fetch / GRAV));
    const Tp = u10 / (3.5 * GRAV) * Math.pow(GRAV * fetch / (u10 * u10), 0.33);
    lamP = Math.min(lamP, Math.max(1.0, GRAV * Tp * Tp / TAU));
  }
  return { kn, u10, hs, lamP, swell: (0.05 + 0.006 * kn) * swellK };
}
export const SWELL_LAM = 96, SWELL_OFF = 38 * Math.PI / 180;

const TRIG = 4096, COS = new Float32Array(TRIG), SIN = new Float32Array(TRIG);
for (let i = 0; i < TRIG; i++) { COS[i] = Math.cos(TAU * i / TRIG); SIN[i] = Math.sin(TAU * i / TRIG); }

// 2B ters Fourier dönüşümü (yerinde, giriş ters bit sırasında). rows: dolu satırlar; boş satırlar atlanır.
function ifft2(N, cosT, sinT, rows, re, im) {
  for (let q = 0; q < rows.length; q++) {
    const o = rows[q] * N;
    for (let len = 2; len <= N; len <<= 1) {
      const half = len >> 1, step = N / len;
      for (let i = 0; i < N; i += len) {
        for (let j = 0, t = 0; j < half; j++, t += step) {
          const wr = cosT[t], wi = sinT[t], a = o + i + j, b = a + half;
          const xr = re[b] * wr - im[b] * wi, xi = re[b] * wi + im[b] * wr;
          re[b] = re[a] - xr; im[b] = im[a] - xi; re[a] += xr; im[a] += xi;
        }
      }
    }
  }
  for (let len = 2; len <= N; len <<= 1) {
    const half = len >> 1, step = N / len;
    for (let i = 0; i < N; i += len) {
      for (let j = 0, t = 0; j < half; j++, t += step) {
        const wr = cosT[t], wi = sinT[t], ra = (i + j) * N, rb = ra + half * N;
        if (t === 0) for (let c = 0; c < N; c++) { const a = ra + c, b = rb + c, xr = re[b], xi = im[b]; re[b] = re[a] - xr; im[b] = im[a] - xi; re[a] += xr; im[a] += xi; }
        else for (let c = 0; c < N; c++) { const a = ra + c, b = rb + c, xr = re[b] * wr - im[b] * wi, xi = re[b] * wi + im[b] * wr; re[b] = re[a] - xr; im[b] = im[a] - xi; re[a] += xr; im[a] += xi; }
      }
    }
  }
}

class Cascade {
  constructor(ci) {
    const C = CASC[ci], N = C.N, R = C.R;
    this.ci = ci; this.C = C; this.N = N; this.NN = N * N;
    const bits = Math.log2(N), rev = new Uint16Array(N);
    for (let i = 0; i < N; i++) { let r = 0; for (let b = 0; b < bits; b++) if (i & (1 << b)) r |= 1 << (bits - 1 - b); rev[i] = r; }
    this.cosT = new Float32Array(N / 2); this.sinT = new Float32Array(N / 2);
    for (let i = 0; i < N / 2; i++) { this.cosT[i] = Math.cos(TAU * i / N); this.sinT[i] = Math.sin(TAU * i / N); }
    // dalga bileşenleri: (k, -k) çiftleri. Her çiftte iki bağımsız dalga vardır: biri k yönüne, öbürü tersine gider.
    const rng = mulberry32(90210 + 7919 * ci), L = [];
    for (let mz = 0; mz <= R; mz++) for (let mx = -R; mx <= R; mx++) {
      if (mz === 0 && mx <= 0) continue;
      const kx = C.dk * mx, kz = C.dk * mz, kk = Math.hypot(kx, kz);
      if (kk < C.kLo || kk >= C.kHi) continue;
      L.push([mx, mz, kx, kz, kk]);
    }
    const n = this.n = L.length, F = (k) => new Float32Array(k);
    this.kx = F(n); this.kz = F(n); this.kk = F(n); this.ux = F(n); this.uz = F(n); this.om = new Float64Array(n);
    this.iP = new Uint32Array(n); this.iN = new Uint32Array(n);
    this.xr = F(2 * n); this.xi = F(2 * n); this.x2 = F(2 * n);       // rastgele faz ve genlik çarpanı: [k yönü..., -k yönü...]
    this.a = F(2 * n); this.aT = F(2 * n);                             // genlik (şimdiki ve hedef)
    this.P = F(n); this.Q = F(n); this.Rr = F(n); this.S = F(n);
    for (let j = 0; j < n; j++) {
      const [mx, mz, kx, kz, kk] = L[j];
      this.kx[j] = kx; this.kz[j] = kz; this.kk[j] = kk; this.ux[j] = kx / kk; this.uz[j] = kz / kk;
      this.om[j] = Math.sqrt(GRAV * kk * (1 + (kk / KM) * (kk / KM))) / TAU;      // devir/s
      this.iP[j] = rev[(mz + N) % N] * N + rev[(mx + N) % N];
      this.iN[j] = rev[(N - mz) % N] * N + rev[(N - mx) % N];
      for (let q = 0; q < 2; q++) { const ph = rng() * TAU, m2 = 0.6 + 0.8 * rng(), m = Math.sqrt(m2); this.xr[j + q * n] = Math.cos(ph) * m; this.xi[j + q * n] = Math.sin(ph) * m; this.x2[j + q * n] = m2; }
    }
    // dönüşümde dolu olan satırlar (ters bit sırasındaki yerleri)
    const rows = []; for (let m = -R; m <= R; m++) rows.push(rev[(m + N) % N]);
    this.rows = Uint16Array.from(rows.sort((p, q) => p - q));
    this.w = [F(this.NN), F(this.NN), F(this.NN)];                     // iş dizileri: A'nın sanal kısmı (sıkışma), C'nin gerçek ve sanal kısmı (eğim)
    this.loc = C.geom ? null : [F(this.NN), F(this.NN), F(this.NN)];   // geometri sürmeyen ölçekte yükseklik ve kayma dışarı verilmez
    this.mip = F(4 * (this.NN + this.NN / 3 | 0) + 64);
    this.m0 = 0; this.mss = 0;
  }
  // P, Q, R, S: zamanla dönen iki dalganın toplamını iki çarpımla veren katsayılar
  fold() {
    const n = this.n, a = this.a, xr = this.xr, xi = this.xi;
    let m0 = 0, mss = 0;
    for (let j = 0; j < n; j++) {
      const ar = a[j] * xr[j], ai = a[j] * xi[j], br = a[j + n] * xr[j + n], bi = a[j + n] * xi[j + n];
      this.P[j] = ar + br; this.Q[j] = ai + bi; this.Rr[j] = ai - bi; this.S[j] = br - ar;
      const v = 2 * (a[j] * a[j] * this.x2[j] + a[j + n] * a[j + n] * this.x2[j + n]);
      m0 += v; mss += v * this.kk[j] * this.kk[j];
    }
    this.m0 = m0; this.mss = mss;
  }
  ifft(re, im) { ifft2(this.N, this.cosT, this.sinT, this.rows, re, im); }
  // t anındaki yüzey. phys: Float32Array(3 NN) = yükseklik, x kayması, z kayması (geometri ölçeklerinde dışarı verilir).
  // tex1/tex2: yarım duyarlıklı RGBA dokular, bütün kademeleriyle (yoksa doldurulmaz).
  run(t, phys, tex1, tex2) {
    const C = this.C, n = this.n, NN = this.NN, geom = C.geom, gfx = !!tex2;
    const needA = geom || (gfx && C.chop), needB = geom, needC = gfx;
    const Ar = geom ? phys.subarray(0, NN) : this.loc[0], Br = geom ? phys.subarray(NN, 2 * NN) : this.loc[1], Bi = geom ? phys.subarray(2 * NN, 3 * NN) : this.loc[2];
    const Ai = this.w[0], Cr = this.w[1], Ci = this.w[2];
    if (needA) { Ar.fill(0); Ai.fill(0); } if (needB) { Br.fill(0); Bi.fill(0); } if (needC) { Cr.fill(0); Ci.fill(0); }
    const kx = this.kx, kz = this.kz, kk = this.kk, ux = this.ux, uz = this.uz, om = this.om, iP = this.iP, iN = this.iN, P = this.P, Q = this.Q, Rr = this.Rr, S = this.S;
    for (let j = 0; j < n; j++) {
      const p = P[j], q = Q[j];
      if (p === 0 && q === 0 && S[j] === 0 && Rr[j] === 0) continue;
      const cyc = om[j] * t, ti = ((cyc - Math.floor(cyc)) * TRIG) | 0, c = COS[ti], s = SIN[ti];
      const hr = p * c + q * s, hi = Rr[j] * c + S[j] * s, a = iP[j], b = iN[j];
      if (needA) { const lk = CHOP * kk[j]; Ar[a] = hr - lk * hi; Ai[a] = hi + lk * hr; Ar[b] = hr + lk * hi; Ai[b] = lk * hr - hi; }
      if (needB) { const x = CHOP * ux[j], z = CHOP * uz[j]; Br[a] = -x * hi - z * hr; Bi[a] = x * hr - z * hi; Br[b] = z * hr - x * hi; Bi[b] = -x * hr - z * hi; }
      if (needC) { const x = kx[j], z = kz[j]; Cr[a] = -x * hi - z * hr; Ci[a] = x * hr - z * hi; Cr[b] = z * hr - x * hi; Ci[b] = -x * hr - z * hi; }
    }
    if (needA) this.ifft(Ar, Ai); if (needB) this.ifft(Br, Bi); if (needC) this.ifft(Cr, Ci);
    if (!gfx) return;
    if (tex1) this.pack(tex1, Br, Ar, Bi, null);
    if (!C.chop) Ai.fill(0);
    this.pack(tex2, Cr, Ci, Ai, true);
  }
  // dört alanı RGBA'ya dizer, kademeleri (2x2 ortalama) üretir, yarım duyarlığa çevirir. sq: dördüncü kanal = eğimin karesi
  // (kademelerde ortalaması alınır; süzülmüş eğimle farkı, pikselin altında kalan dalgaların pürüzünü verir).
  pack(dst, f0, f1, f2, sq) { packTex(this.N, this.mip, dst, f0, f1, f2, sq); }
}
// dört alanı RGBA'ya dizer, kademeleri (2x2 ortalama) üretir, yarım duyarlığa çevirir. sq true ise dördüncü kanal eğimin karesi,
// bir dizi ise o alan, yoksa 1.
function packTex(N, m, dst, f0, f1, f2, sq) {
  {
    const NN = N * N, f3 = sq && sq !== true ? sq : null;
    for (let i = 0, o = 0; i < NN; i++, o += 4) { const a = f0[i], b = f1[i]; m[o] = a; m[o + 1] = b; m[o + 2] = f2[i]; m[o + 3] = f3 ? f3[i] : sq ? a * a + b * b : 1; }
    let src = 0, w = N;
    for (let lv = 1; lv < LEVELS; lv++) {
      const dst0 = src + w * w * 4, h = w >> 1;
      for (let y = 0; y < h; y++) {
        let a = src + (2 * y * w) * 4, b = a + w * 4, o = dst0 + y * h * 4;
        for (let x = 0; x < h; x++, a += 8, b += 8, o += 4) {
          m[o] = (m[a] + m[a + 4] + m[b] + m[b + 4]) * 0.25; m[o + 1] = (m[a + 1] + m[a + 5] + m[b + 1] + m[b + 5]) * 0.25;
          m[o + 2] = (m[a + 2] + m[a + 6] + m[b + 2] + m[b + 6]) * 0.25; m[o + 3] = (m[a + 3] + m[a + 7] + m[b + 3] + m[b + 7]) * 0.25;
        }
      }
      src = dst0; w = h;
    }
    toHalf(m, dst, texLen(N));
  }
}
export function texLen(N) { let n = 0, w = N; for (let l = 0; l < LEVELS; l++) { n += w * w * 4; w >>= 1; } return n; }

// ---- Teknenin yarattığı dalgalar (iz) ----
// Tekne suyun içinde bir çukur açar (taşırdığı hacim kadar). Durgunken çukur gövdenin altında kalır ve yüzey düzdür; tekne
// yürüyünce çukur da yürür ve suyu yerinden eder. Yüzeyin buna tepkisi her dalga bileşeni için ayrı çözülür: bileşen, çukurun
// kendi katsayısındaki değişimle itilir ve kendi frekansıyla (dağılma bağıntısı) serbestçe salınır. Teknenin hızıyla aynı fazda
// ilerleyebilen bileşenler birikir: pruva dalgası, arkadaki V biçimli iz (yarı açısı hızdan bağımsız 19,5°) ve enine dalgalar
// kendiliğinden oluşur; dalga boyu hızın karesiyle büyür, dönüşte iz kıvrılır, tekne durunca dalgalar uzaklaşıp söner.
// Alan dünyaya sabit, döşemeli bir kafeste tutulur (kenarı 80 K metre, K = tekne boyu / 7,6); çizim onu yalnız teknenin çevresinde kullanır.
export const WAKE = { N: 128, R: 48, L0: 80, TAU: 14, NU: 0.02, C: NOC, SRC: 8, MAXSRC: 5 };
class WakeField {
  constructor() {
    const N = WAKE.N, R = WAKE.R; this.N = N; this.NN = N * N;
    const bits = Math.log2(N), rev = new Uint16Array(N);
    for (let i = 0; i < N; i++) { let r = 0; for (let b = 0; b < bits; b++) if (i & (1 << b)) r |= 1 << (bits - 1 - b); rev[i] = r; }
    this.cosT = new Float32Array(N / 2); this.sinT = new Float32Array(N / 2);
    for (let i = 0; i < N / 2; i++) { this.cosT[i] = Math.cos(TAU * i / N); this.sinT[i] = Math.sin(TAU * i / N); }
    const L = [];
    for (let mz = 0; mz <= R; mz++) for (let mx = -R; mx <= R; mx++) { if ((mz === 0 && mx <= 0) || mx * mx + mz * mz > R * R) continue; L.push([mx, mz]); }
    const n = this.n = L.length, F = (k) => new Float32Array(k);
    this.mx = Int16Array.from(L, (v) => v[0]); this.mz = Int16Array.from(L, (v) => v[1]);
    this.iP = Uint32Array.from(L, (v) => rev[(v[1] + N) % N] * N + rev[(v[0] + N) % N]); this.iN = Uint32Array.from(L, (v) => rev[(N - v[1]) % N] * N + rev[(N - v[0]) % N]);
    this.kx = F(n); this.kz = F(n); this.kk = F(n); this.om = F(n); this.dmp = F(n);
    this.Wr = F(n); this.Wi = F(n); this.Br = F(n); this.Bi = F(n); this.Dr = F(n); this.Di = F(n);      // dalga, hız / frekans, çukurun önceki katsayısı
    const rows = []; for (let m = -R; m <= R; m++) rows.push(rev[(m + N) % N]);
    this.rows = Uint16Array.from(rows.sort((p, q) => p - q));
    this.w = [F(this.NN), F(this.NN), F(this.NN), F(this.NN)]; this.mip = F(4 * (this.NN + this.NN / 3 | 0) + 64);
    this.K = 0; this.reset = true; this.prev = new Map();
  }
  setScale(K) {
    if (K === this.K) return;
    this.K = K; const dk = TAU / (WAKE.L0 * K);
    for (let j = 0; j < this.n; j++) { const kx = dk * this.mx[j], kz = dk * this.mz[j], k = Math.hypot(kx, kz); this.kx[j] = kx; this.kz[j] = kz; this.kk[j] = k; this.om[j] = Math.sqrt(GRAV * k); this.dmp[j] = 1 / (WAKE.TAU * Math.sqrt(K)) + WAKE.NU * k * k; }
    this.reset = true;
  }
  // src: kaynak başına 8 sayı [x, z, baş yönü x, baş yönü z, hacim, boyuna yayılım, enine yayılım, boyuna aralık]; ids: kaynak kimlikleri.
  // tex: yarım duyarlıklı RGBA doku (eğim x, eğim z, sıkışma, yükseklik), bütün kademeleriyle.
  step(dt, K, src, ids, tex) {
    this.setScale(K);
    const n = this.n, ns = ids.length, S = WAKE.SRC, L = WAKE.L0 * K, iL2 = 1 / (L * L);
    // ışınlanma (konum sıçraması) ya da yeni kaynak: sıçramanın dalgası olmasın
    const seen = new Map(); let jump = this.reset;
    for (let q = 0; q < ns; q++) { const p = this.prev.get(ids[q]), x = src[q * S], z = src[q * S + 1]; if (p && Math.hypot(x - p[0], z - p[1]) > 6 * K) jump = true; seen.set(ids[q], [x, z]); }
    this.prev = seen; this.reset = false;
    const [Ar, Ai, Cr, Ci] = this.w;
    Ar.fill(0); Ai.fill(0); Cr.fill(0); Ci.fill(0);
    const Wr = this.Wr, Wi = this.Wi, Br = this.Br, Bi = this.Bi, Dr = this.Dr, Di = this.Di, kxA = this.kx, kzA = this.kz, kkA = this.kk, om = this.om, dmp = this.dmp, iP = this.iP, iN = this.iN;
    for (let j = 0; j < n; j++) {
      const kx = kxA[j], kz = kzA[j];
      let dr = 0, di = 0;
      for (let q = 0; q < ns; q++) {
        const o = q * S, hx = src[o + 2], hz = src[o + 3], kl = kx * hx + kz * hz, kb = kz * hx - kx * hz, sl = src[o + 5], sb = src[o + 6];
        const e = 0.5 * (kl * kl * sl * sl + kb * kb * sb * sb);
        if (e > 12) continue;
        const g = src[o + 4] * iL2 * Math.exp(-e) * (0.4 + 0.6 * Math.cos(kl * src[o + 7])), ph = kx * src[o] + kz * src[o + 1];
        dr += g * Math.cos(ph); di -= g * Math.sin(ph);
      }
      let wr = 0, wi = 0, br = 0, bi = 0;
      if (!jump) { wr = Wr[j] + dr - Dr[j]; wi = Wi[j] + di - Di[j]; br = Br[j]; bi = Bi[j]; }
      Dr[j] = dr; Di[j] = di;
      const th = om[j] * dt, c = Math.cos(th), sn = Math.sin(th), f = 1 - Math.min(0.5, dmp[j] * dt);
      const hr = (wr * c + br * sn) * f, hi = (wi * c + bi * sn) * f;
      Wr[j] = hr; Wi[j] = hi; Br[j] = (br * c - wr * sn) * f; Bi[j] = (bi * c - wi * sn) * f;
      if (!tex) continue;
      const a = iP[j], b = iN[j], lk = CHOP * kkA[j];
      Ar[a] = hr - lk * hi; Ai[a] = hi + lk * hr; Ar[b] = hr + lk * hi; Ai[b] = lk * hr - hi;
      Cr[a] = -kx * hi - kz * hr; Ci[a] = kx * hr - kz * hi; Cr[b] = kz * hr - kx * hi; Ci[b] = -kx * hr - kz * hi;
    }
    if (!tex) return;
    ifft2(this.N, this.cosT, this.sinT, this.rows, Ar, Ai); ifft2(this.N, this.cosT, this.sinT, this.rows, Cr, Ci);
    packTex(this.N, this.mip, tex, Cr, Ci, Ai, Ar);
  }
  // sınama için: son hesaplanan yükseklik alanı
  get height() { return this.w[0]; }
}

// Çekirdek: bütün ölçeklerin genliklerini bilir (dalga yüksekliğini tam tutturmak için), yalnız kendine verilen ölçekleri hesaplar.
export class OceanCore {
  constructor(mine) {
    this.casc = CASC.map((_, c) => new Cascade(c));
    this.mine = mine || CASC.map((_, c) => c).concat([WAKE.C]);
    this.st = null; this.key = ''; this.fresh = true; this.pool = CASC.map(() => []).concat([[]]);
    this.wake = this.mine.includes(WAKE.C) ? new WakeField() : null;
    this.stats = { hs: 0, m0: 0, mss: [0, 0, 0, 0], cap: 0.003, bs: 0.002, lamP: 10 };
  }
  // st: { kn, fetch, swellK, dir } (dir: dalgaların gittiği yön, pusula radyanı)
  setState(st, instant) {
    const key = [st.kn.toFixed(2), Math.round(Math.min(st.fetch, 1e9) / 50), st.swellK.toFixed(3), st.dir.toFixed(4), (st.sY === undefined ? 'y' : st.sY.toFixed(2)), (st.sL || 0).toFixed(0), (st.hsK || 1).toFixed(2)].join('|');
    if (key !== this.key) { this.key = key; this.st = st; this.targets(); }
    if (instant) this.fresh = true;
  }
  // tayftan hedef genlikler
  targets() {
    const st = this.st, ss = seaState(st.kn, st.fetch, st.swellK);
    const kp = TAU / ss.lamP, wx = Math.sin(st.dir), wz = -Math.cos(st.dir), gam = 3.3;
    // ölü deniz: canlı kipte yönü (sY, gittiği yön), dalga boyu (sL) ve rüzgâr denizinin düzeltmesi (hsK) ölçümden gelir
    const sd = st.sY !== undefined ? st.sY : st.dir + SWELL_OFF, ks = TAU / (st.sL || SWELL_LAM), sx = ks * Math.sin(sd), sz = -ks * Math.cos(sd), sg = 1 / (2 * Math.pow(0.10 * ks, 2));
    let m0 = 0, mssP = 0, sw = 0, mT = 0;
    const tmp = [];
    for (let c = 0; c < NOC; c++) {
      const K = this.casc[c], n = K.n, C = K.C, base = C.dk * C.dk / 2;
      const vp = new Float32Array(2 * n), vt = new Float32Array(2 * n), vs = c === 0 ? new Float32Array(2 * n) : null;
      for (let j = 0; j < n; j++) {
        const k = K.kk[j], x = k / kp;
        // tepe çevresi: JONSWAP biçimi; kuyruk: doygunluk düzeyi (kısa dalgalar)
        const r = Math.exp(-Math.pow(Math.sqrt(x) - 1, 2) / (2 * (x < 1 ? 0.0049 : 0.0081)));
        const Pk = Math.exp(-1.25 / (x * x)) * Math.pow(gam, r) / Math.sqrt(1 + x * x / 25);
        const x3 = x * x / 9, Tk = (1 - Math.exp(-x3 * x3)) * Math.exp(-Math.pow(k / KCAP, 2));      // tepenin altında enerji yok
        // yön dağılımı: tepe dalgaları dar bir yelpazede (uzun sırtlar), kısaldıkça her yöne açılır
        const s = Math.max(1.5, x < 1 ? 20 * Math.pow(x, 2.6) : 20 * Math.pow(x, -1.4));
        const dn = Math.sqrt(s + 0.25) / 3.5449077, cd = Math.max(-1, Math.min(1, (K.kx[j] * wx + K.kz[j] * wz) / k)), k4 = base / (k * k * k * k);
        const dP = dn * Math.pow(0.5 * (1 + cd), s), dN = dn * Math.pow(0.5 * (1 - cd), s);
        vp[j] = Pk * dP * k4; vp[j + n] = Pk * dN * k4; vt[j] = Tk * dP * k4; vt[j + n] = Tk * dN * k4;
        const ep = 2 * (vp[j] * K.x2[j] + vp[j + n] * K.x2[j + n]);
        m0 += ep; mssP += ep * k * k; mT += 2 * (vt[j] * K.x2[j] + vt[j + n] * K.x2[j + n]);
        if (vs) { const ex = K.kx[j] - sx, ez = K.kz[j] - sz, fx = K.kx[j] + sx, fz = K.kz[j] + sz; vs[j] = Math.exp(-(ex * ex + ez * ez) * sg); vs[j + n] = Math.exp(-(fx * fx + fz * fz) * sg); sw += vs[j] + vs[j + n]; }
      }
      tmp.push([vp, vt, vs]);
    }
    // İki bilinmeyen: tepe düzeyi A ve kısa dalga düzeyi bs. Koşullar: rüzgâr denizinin toplam varyansı (Hs/4)² olsun;
    // toplam eğim varyansı Cox-Munk ölçümlerine (0,003 + 0,00512 U10) otursun.
    const m0T = Math.pow(ss.hs * (st.hsK || 1) / 4, 2), cm = 0.003 + 0.00512 * ss.u10, lg = Math.max(1.5, Math.log(KCAP / (3 * kp))), BS0 = 0.0008;
    let A = 0, bs = BS0;
    if (m0 > 0) {
      A = Math.max(0, (m0T - cm * mT / lg) / (m0 - mssP * mT / lg)); bs = (cm - A * mssP) / lg;
      if (!(bs > BS0)) { bs = BS0; A = Math.max(0, (m0T - bs * mT) / m0); }
    }
    const swV = ss.swell * ss.swell / 2;
    for (let c = 0; c < NOC; c++) {
      const K = this.casc[c], n = K.n, [vp, vt, vs] = tmp[c];
      for (let j = 0; j < 2 * n; j++) K.aT[j] = Math.sqrt(A * vp[j] + bs * vt[j] + (vs && sw > 0 ? swV * vs[j] / sw / 2 : 0));
    }
    this.stats.bs = bs; this.stats.cap = 0.8 * bs; this.stats.lamP = ss.lamP; this.stats.hsT = ss.hs;
  }
  // genlikler hedefe yavaşça yaklaşır: deniz sıçramadan büyür ve söner
  relax(dt) {
    const k = this.fresh ? 1 : Math.min(1, dt / 14);
    this.fresh = false;
    let m0 = 0;
    for (let c = 0; c < NOC; c++) {
      const K = this.casc[c], a = K.a, aT = K.aT, n2 = 2 * K.n;
      if (k > 0) for (let j = 0; j < n2; j++) a[j] += (aT[j] - a[j]) * k;
      K.fold(); m0 += K.m0; this.stats.mss[c] = K.mss;
    }
    this.stats.m0 = m0; this.stats.hs = 4 * Math.sqrt(m0);
  }
  alloc(c, gfx) {
    const p = this.pool[c]; if (p.length) return p.pop();
    if (c === WAKE.C) return { c, phys: null, tex1: null, tex2: new Uint16Array(texLen(WAKE.N)) };
    const K = this.casc[c], n = texLen(K.N);
    return { c, phys: K.C.geom ? new Float32Array(3 * K.NN) : null, tex1: gfx && K.C.geom ? new Uint16Array(n) : null, tex2: gfx ? new Uint16Array(n) : null };
  }
  recycle(o) { if (o && this.pool[o.c].length < 4) this.pool[o.c].push(o); }
  // bir kare: çıktılar { c, phys, tex1, tex2 } listesi. wk: { K, src, ids } teknelerin iz kaynakları (yoksa iz hesaplanmaz).
  step(dt, t, gfx, wk) {
    if (!this.st) return [];
    this.relax(dt);
    const out = [];
    for (const c of this.mine) {
      if (c === WAKE.C) {
        if (!wk) continue;
        if (gfx) { const o = this.alloc(c, true); this.wake.step(dt, wk.K, wk.src, wk.ids, o.tex2); out.push(o); } else this.wake.step(dt, wk.K, wk.src, wk.ids, null);
        continue;
      }
      const K = this.casc[c];
      if (!gfx && !K.C.geom) continue;
      const o = this.alloc(c, gfx);
      if (gfx && !o.tex2) { o.tex2 = new Uint16Array(texLen(K.N)); if (K.C.geom) o.tex1 = new Uint16Array(texLen(K.N)); }
      K.run(t, o.phys, gfx ? o.tex1 : null, gfx ? o.tex2 : null);
      out.push(o);
    }
    return out;
  }
}

// ---- fizik için örnekleme: çizimle aynı alanlar, aynı doğrusal ara değerleme ----
// phys[c]: geometri ölçeklerinin dizileri (yükseklik, x kayması, z kayması). X, Z mutlak konum (m).
const _d = [0, 0, 0];
function tap(C, f, off, u, v) {
  const N = C.N, M = N - 1, fx = (u - Math.floor(u)) * N, fz = (v - Math.floor(v)) * N, ix = fx | 0, iz = fz | 0, tx = fx - ix, tz = fz - iz;
  const i0 = off + (iz & M) * N, i1 = off + ((iz + 1) & M) * N, x0 = ix & M, x1 = (ix + 1) & M;
  const a = f[i0 + x0], b = f[i0 + x1], c = f[i1 + x0], d = f[i1 + x1];
  return a + (b - a) * tx + (c + (d - c) * tx - a - (b - a) * tx) * tz;
}
export function mixWeight(C, X, Z) { return 0.5 + MIXA * Math.sin(C.qa[0] * X + C.qa[1] * Z + C.fa) * Math.sin(C.qb[0] * X + C.qb[1] * Z + C.fb); }
// (X, Z) noktasındaki kayma ve yükseklik: out = [dx, h, dz]
export function sampleDisp(phys, X, Z, out) {
  let dx = 0, h = 0, dz = 0;
  for (let c = 0; c < NOC; c++) {
    const f = phys[c]; if (!f) continue;
    const C = CASC[c], NN = C.N * C.N, m = C.copies === 2 ? mixWeight(C, X, Z) : 1;
    for (let r = 0; r < C.copies; r++) {
      const cr = C.rc[r], sr = C.rs[r], u = (cr * X - sr * Z) / C.L, v = (sr * X + cr * Z) / C.L, w = C.copies === 2 ? Math.sqrt(r ? 1 - m : m) : 1;
      const ax = tap(C, f, NN, u, v), az = tap(C, f, 2 * NN, u, v);
      h += w * tap(C, f, 0, u, v); dx += w * (cr * ax + sr * az); dz += w * (cr * az - sr * ax);
    }
  }
  out[0] = dx; out[1] = h; out[2] = dz; return out;
}
// (X, Z) düşeyindeki su yüksekliği: yatay kayma iki adımda geri alınır (çizilen yüzeyle aynı nokta)
export function sampleHeight(phys, X, Z, att) {
  sampleDisp(phys, X, Z, _d);
  sampleDisp(phys, X - att * _d[0], Z - att * _d[2], _d);
  sampleDisp(phys, X - att * _d[0], Z - att * _d[2], _d);
  return _d[1] * att;
}
