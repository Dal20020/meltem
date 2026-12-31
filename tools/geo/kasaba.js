// Kasaba üretici: her yerleşimin sokak ağını ve yapı parsellerini kurar (tarayıcıda, oyunun kendi arazi işlevleriyle çalışır; tools/geo/kasaba.py çağırır).
// Sokaklar elle çizilmiş gerçek harita değildir: gerçek kasabanın dokusunu izleyen kurallarla üretilir. Yöntem: her noktada bir "ana doğrultu"
// bulunur (kıyıda kıyı boyunca, yamaçta eş yükselti boyunca, düzlükte kasabanın ızgarası); bu alan boyunca ve ona dik, belirli aralıklarla
// akış çizgileri çekilir. Sonuç: rıhtım yolu, ona koşut çarşı sokağı, yamacı kuşaklayan sokaklar ve onları bağlayan dik, merdivenli geçitler.
// Yapılar sokağa bakar, bitişik ya da aralıklı dizilir; hiçbiri sokağın, denizin ya da başka yapının üstüne binmez.
window.kasabaUret = function (geo, secim) {
  const ss = (a, b, x) => { const t = Math.min(Math.max((x - a) / (b - a), 0), 1); return t * t * (3 - 2 * t); }, clamp = (v, a, b) => Math.min(Math.max(v, a), b), hyp = Math.hypot;
  const mul = (a) => () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  // d1: eş yükselti sokaklarının aralığı, d2: dik sokakların aralığı, g: ara sokak genişliği, sahil: rıhtım yolu genişliği ve türü (1 taş, 2 asfalt, 3 rıhtım döşemesi),
  // bit: bitişik nizam oranı, geri: ön bahçe, en/boy/kat: yapı ölçüleri, izgara: düz ızgaraya bağlılık, esik: kasabanın bittiği yoğunluk, eg: yapı kurulabilen en dik zemin
  const TARZ = {
    hydra:    { d1: 27, d2: 33, g: [2.4, 3.2], sahil: [11, 3], bit: 0.70, geri: [0, 0.4], en: [7.5, 12.5], boy: [7, 10], kat: [2, 2.6], izgara: 0.12, esik: 0.115, eg: 7.0, arac: 0, konak: 0.10 },
    poros:    { d1: 24, d2: 29, g: [2.2, 3.0], sahil: [12, 2], bit: 0.78, geri: [0, 0.3], en: [6.5, 10.5], boy: [6.5, 9], kat: [1.6, 2.7], izgara: 0.12, esik: 0.115, eg: 6.0, arac: 0.5, konak: 0.05 },
    egina:    { d1: 30, d2: 46, g: [3.4, 4.6], sahil: [13, 2], bit: 0.66, geri: [0, 0.8], en: [7.5, 13], boy: [8, 11], kat: [1.4, 2.7], izgara: 0.55, esik: 0.10, eg: 4.5, arac: 0.7, konak: 0.07 },
    spetses:  { d1: 38, d2: 52, g: [3.0, 4.2], sahil: [8.5, 3], bit: 0.30, geri: [0.6, 5], en: [9, 14.5], boy: [8.5, 12], kat: [1.7, 2.4], izgara: 0.18, esik: 0.10, eg: 5.0, arac: 0.05, konak: 0.10 },
    balikci:  { d1: 27, d2: 38, g: [2.8, 3.6], sahil: [9, 3], bit: 0.70, geri: [0, 0.5], en: [6.5, 10.5], boy: [6.5, 9], kat: [1, 2.3], izgara: 0.2, esik: 0.12, eg: 5.0, arac: 0.4, konak: 0 },
    koy:      { d1: 40, d2: 52, g: [3.0, 4.0], sahil: [6.5, 2], bit: 0.25, geri: [0.8, 4], en: [7.5, 12], boy: [7, 10], kat: [1, 2.2], izgara: 0.2, esik: 0.12, eg: 5.0, arac: 0.6, konak: 0 },
    sayfiye:  { d1: 46, d2: 62, g: [5.0, 6.0], sahil: [10, 2], bit: 0.12, geri: [2.5, 7], en: [10, 19], boy: [9, 14], kat: [1.6, 3.4], izgara: 0.5, esik: 0.12, eg: 4.5, arac: 0.9, konak: 0 },
    kaplica:  { d1: 34, d2: 50, g: [4.0, 5.5], sahil: [13, 2], bit: 0.52, geri: [0, 2], en: [9, 16], boy: [9, 12], kat: [1.7, 3.7], izgara: 0.5, esik: 0.12, eg: 4.5, arac: 0.8, konak: 0.08 },
    kasaba:   { d1: 42, d2: 64, g: [5.0, 6.5], sahil: [12, 2], bit: 0.42, geri: [0, 3.5], en: [9, 14], boy: [9, 12], kat: [1.3, 3.5], izgara: 0.7, esik: 0.13, eg: 4.5, arac: 0.9, konak: 0 },
    ovakoy:   { d1: 120, d2: 170, g: [5.5, 7.0], sahil: [9, 2], bit: 0.2, geri: [1.5, 9], en: [9, 15], boy: [9, 13], kat: [1, 3.0], izgara: 0.9, esik: 0.20, eg: 4.0, arac: 0.9, konak: 0 },
    kent:     { d1: 60, d2: 80, g: [8, 10], sahil: [16, 2], bit: 0.93, geri: [0, 0], en: [12, 18], boy: [12, 15], kat: [3.2, 6.4], izgara: 1, esik: 0.10, eg: 5, arac: 1, konak: 0, kent: true },
    ova:      { d1: 54, d2: 82, g: [5.5, 7.0], sahil: [9, 2], bit: 0.25, geri: [1.5, 7], en: [9, 15], boy: [9, 13], kat: [1, 3.0], izgara: 0.9, esik: 0.17, eg: 4.0, arac: 0.9, konak: 0 },
  };
  const YER = { 'Hydra': 'hydra', 'Kamini': 'hydra', 'Poros': 'poros', 'Egina': 'egina', 'Agia Marina': 'sayfiye', 'Souvala': 'sayfiye', 'Perdika': 'balikci', 'Skala (Angistri)': 'sayfiye', 'Megalochori (Angistri)': 'koy', 'Methana': 'kaplica', 'Galatas': 'kasaba', 'Spetses': 'spetses',
    'Ermioni': 'kasaba', 'Kranidi': 'kasaba', 'Porto Heli': 'sayfiye', 'Kosta': 'koy', 'Salamina': 'kasaba', 'Selinia': 'sayfiye', 'Megara': 'ovakoy', 'Nea Peramos': 'ova', 'Agioi Theodoroi': 'sayfiye', 'Kineta': 'sayfiye', 'Isthmia': 'sayfiye', 'Korfos': 'balikci', 'Nea Epidavros': 'koy', 'Palaia Epidavros': 'balikci',
    'Varkiza': 'sayfiye', 'Lavrio': 'kasaba', 'Anavyssos': 'sayfiye', 'Saronida': 'sayfiye', 'Lagonisi': 'sayfiye', 'Koropi-Markopoulo': 'ovakoy',
    'Pire': 'kent', 'Faliro-Kallithea': 'kent', 'Alimos-Elliniko': 'kent', 'Glyfada': 'kent', 'Voula-Vouliagmeni': 'kent', 'Perama-Keratsini': 'kent', 'Elefsina': 'kent' };
  const S = {};                                     // çıktı: yollar ve yapılar
  const yollar = [], kasabalar = [];

  // ---- denizden görünürlük: tepenin ardında kalan yere ev, yol, ağaç konmaz ----
  // Her kara hücresinden 40 yöne yürünür; yol boyunca arazinin görüş çizgisini kestiği en dik açı tutulur; deniz hücresindeki göz (yakında 12 m,
  // uzakta 40 m yüksekte) bu açının üstünde kalıyorsa hücre görünür. Sonuç bir hücre genişletilir.
  const V = 1024, vc = geo.size / V, vh = new Float32Array(V * V), vs = new Uint8Array(V * V), gor = new Uint8Array(V * V), ustu = secim && secim.ustu || 10;
  { const q = geo.N / V; for (let j = 0; j < V; j++) for (let i = 0; i < V; i++) { let h = 0, d = 0; for (let b = 0; b < q; b++) for (let a = 0; a < q; a++) { const k = (j * q + b) * geo.N + i * q + a; h += geo.raw.h[k]; d += geo.raw.sd[k] > 0 ? 1 : 0; } vh[j * V + i] = Math.max(0, h / (q * q)); vs[j * V + i] = d * 2 > q * q ? 1 : 0; }
    const eng = new Float32Array(V * V), kentM = new Uint8Array(V * V);      // büyük kentte ön sıradaki apartmanlar arkadakileri örter
    for (let j = 0; j < V; j++) for (let i = 0; i < V; i++) { const k = j * V + i; eng[k] = vh[k]; if (vs[k]) continue; const x = geo.x0 + (i + 0.5) * vc, z = geo.z0 + (j + 0.5) * vc; if (geo.urban(x, z) < 0.10) continue; let b = 0, u = false; for (const t of geo.towns) { const v = t.yog * Math.exp(-2 * ((x - t.x) * (x - t.x) + (z - t.z) * (z - t.z)) / (t.r * t.r)); if (v > b) { b = v; u = t.bicem === 'kent'; } } if (u) { kentM[k] = 1; eng[k] += 13; } }
    const YN = 40, ham = new Uint8Array(V * V); for (let j = 0; j < V; j++) for (let i = 0; i < V; i++) { const k = j * V + i; if (vs[k]) continue; const Ht = vh[k] + (kentM[k] ? 19 : ustu); let ok = 0; for (let y = 0; y < YN && !ok; y++) { const a = y / YN * 6.28318, dx = Math.cos(a), dz = Math.sin(a); let m = -1e9; for (let s = 1; s < 80; s++) { const x = Math.round(i + dx * s), z = Math.round(j + dz * s); if (x < 0 || z < 0 || x >= V || z >= V) break; const D = s * vc, q = z * V + x; if (vs[q]) { const e = 12 + Math.min(kentM[k] ? 40 : 28, D * 0.05); if ((e - Ht) / D >= m) { ok = 1; break; } } const t = (eng[q] - Ht) / D; if (t > m) m = t; } } ham[k] = ok; }
    for (let j = 0; j < V; j++) for (let i = 0; i < V; i++) { let v = 0; for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) { const x = i + a, z = j + b; if (x >= 0 && z >= 0 && x < V && z < V && ham[z * V + x]) v = 1; } gor[j * V + i] = v; } }
  const gorunur = (x, z) => gor[clamp(Math.floor((z - geo.z0) / vc), 0, V - 1) * V + clamp(Math.floor((x - geo.x0) / vc), 0, V - 1)] === 1;

  // ---- yol aralaması ve yapılar için karma ızgaralar ----
  const GS = 12, key = (i, j) => (i + 8192) * 32768 + (j + 8192);
  const yolIz = new Map(), yapIz = new Map();
  function yolEkle(y) {
    yollar.push(y); const p = y.p, hw = y.w / 2;
    for (let k = 0; k + 1 < p.length; k++) { const [ax, az] = p[k], [bx, bz] = p[k + 1], i0 = Math.floor((Math.min(ax, bx) - hw - 9) / GS), i1 = Math.floor((Math.max(ax, bx) + hw + 9) / GS), j0 = Math.floor((Math.min(az, bz) - hw - 9) / GS), j1 = Math.floor((Math.max(az, bz) + hw + 9) / GS); for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const q = key(i, j); if (!yolIz.has(q)) yolIz.set(q, []); yolIz.get(q).push([ax, az, bx, bz, hw]); } }
  }
  // noktanın en yakın yol kenarına uzaklığı (yolun içinde eksi; 9 m'den uzaksa 9)
  function yolUz(x, z) { const L = yolIz.get(key(Math.floor(x / GS), Math.floor(z / GS))); if (!L) return 9; let m = 9; for (const [ax, az, bx, bz, hw] of L) { const dx = bx - ax, dz = bz - az, t = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz + 1e-9), 0, 1), d = hyp(x - ax - dx * t, z - az - dz * t) - hw; if (d < m) m = d; } return m; }

  // ---- kasabalar arası yollar: eğimi ve denizi pahalı sayan en kısa yol (A*), sonra yumuşatma ----
  const N = geo.N, cell = geo.cell, H = geo.raw.h, SD = geo.raw.sd;
  function astar(a, b, opt = {}) {
    const ix = (x) => clamp(Math.floor((x - geo.x0) / cell), 1, N - 2), iz = (z) => clamp(Math.floor((z - geo.z0) / cell), 1, N - 2), A = iz(a[1]) * N + ix(a[0]), B = iz(b[1]) * N + ix(b[0]), bx = B % N, by = (B / N) | 0;
    const g = new Map([[A, 0]]), from = new Map(), heap = [[0, A]], done = new Set(), push = (v) => { heap.push(v); let i = heap.length - 1; while (i > 0) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } }, pop = () => { const r = heap[0], l = heap.pop(); if (heap.length) { heap[0] = l; let i = 0; for (;;) { let c = 2 * i + 1; if (c >= heap.length) break; if (c + 1 < heap.length && heap[c + 1][0] < heap[c][0]) c++; if (heap[i][0] <= heap[c][0]) break; [heap[c], heap[i]] = [heap[i], heap[c]]; i = c; } } return r; };
    const D = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1], [2, 1], [2, -1], [-2, 1], [-2, -1], [1, 2], [1, -2], [-1, 2], [-1, -2]]; let n = 0;
    while (heap.length && n++ < 900000) {
      const [, k] = pop(); if (done.has(k)) continue; done.add(k); if (k === B) break; const i = k % N, j = (k / N) | 0;
      for (const [di, dj] of D) {
        const q = (j + dj) * N + i + di; if (q < 0 || q >= N * N || done.has(q)) continue; const s = SD[q]; if (s > -6 && q !== B) continue; if (Math.abs(di) + Math.abs(dj) === 3) { const m = (j + (dj / 2 | 0)) * N + i + (di / 2 | 0); if (SD[m] > 0) continue; }
        const L = hyp(di, dj) * cell, e = Math.abs(H[q] - H[k]) / L, ki = -s, c = L * (1 + 60 * e * e + 9 * Math.max(0, e - 0.10) + (opt.kiyi ? 0.9 * ss(60, 420, ki) : 0) + (ki < 20 ? 0.6 : 0)), ng = g.get(k) + c;
        if (ng < (g.has(q) ? g.get(q) : 1e18)) { g.set(q, ng); from.set(q, k); push([ng + hyp(i + di - bx, j + dj - by) * cell, q]); }
      }
    }
    if (!from.has(B) && A !== B) return null; const P = []; let k = B; while (k !== undefined) { P.push([geo.x0 + (k % N + 0.5) * cell, geo.z0 + (((k / N) | 0) + 0.5) * cell]); if (k === A) break; k = from.get(k); } P.reverse();
    // önce kaba ortalama, sonra köşe kesme
    let Q = P.map((p, i) => { let x = 0, z = 0, w = 0; for (let d = -2; d <= 2; d++) { const r = P[clamp(i + d, 0, P.length - 1)], v = 3 - Math.abs(d); x += r[0] * v; z += r[1] * v; w += v; } return [x / w, z / w]; }); Q[0] = P[0]; Q[Q.length - 1] = P[P.length - 1];
    for (let r = 0; r < 2; r++) { const O = [Q[0]]; for (let i = 0; i + 1 < Q.length; i++) { const a = Q[i], b = Q[i + 1]; O.push([a[0] * 0.75 + b[0] * 0.25, a[1] * 0.75 + b[1] * 0.25], [a[0] * 0.25 + b[0] * 0.75, a[1] * 0.25 + b[1] * 0.75]); } O.push(Q[Q.length - 1]); Q = O; }
    return Q;
  }
  const say = (P, h) => { const O = [P[0]]; let acc = 0; for (let i = 1; i < P.length; i++) { acc += hyp(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]); if (acc >= h || i === P.length - 1) { O.push(P[i]); acc = 0; } } return O; };

  const IZ = [new Map(), new Map()], KS = 10; let kimlik = 0, engel = [], gec = [];
  const engelde = (x, z) => { for (const e of engel) { const dx = x - e[0], dz = z - e[1]; if (Math.abs(dx * e[2] - dz * e[3]) < e[4] && Math.abs(dx * e[3] + dz * e[2]) < e[5]) return true; } return false; };
  function gecici(y) { const p = y.p, hw = y.w / 2; for (let k = 0; k + 1 < p.length; k++) { const [ax, az] = p[k], [bx, bz] = p[k + 1], sg = [ax, az, bx, bz, hw]; for (let j = Math.floor((Math.min(az, bz) - hw - 9) / GS); j <= Math.floor((Math.max(az, bz) + hw + 9) / GS); j++) for (let i = Math.floor((Math.min(ax, bx) - hw - 9) / GS); i <= Math.floor((Math.max(ax, bx) + hw + 9) / GS); i++) { const q = key(i, j); if (!yolIz.has(q)) yolIz.set(q, []); yolIz.get(q).push(sg); gec.push([q, sg]); } } }
  function geciciSil() { for (const [q, sg] of gec) { const L = yolIz.get(q), i = L.indexOf(sg); if (i >= 0) L.splice(i, 1); } gec = []; }
  // kasabanın merkezine karadan bağlı hücreler: sokaklar boğazın öte yakasına atlamaz
  function bagli(t) { const R = t.r * 1.9, M = new Set(), ci = Math.floor((t.x - geo.x0) / cell), cj = Math.floor((t.z - geo.z0) / cell); let st = -1, bd = 1e9; for (let j = cj - 6; j <= cj + 6; j++) for (let i = ci - 6; i <= ci + 6; i++) { const k = j * N + i, d = hyp(i - ci, j - cj); if (SD[k] <= 0 && d < bd) { bd = d; st = k; } } if (st < 0) return M; const Q = [st]; M.add(st); while (Q.length) { const k = Q.pop(), i = k % N, j = (k / N) | 0; for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const q = (j + dj) * N + i + di; if (M.has(q) || SD[q] > 0) continue; if (hyp(geo.x0 + (i + di + 0.5) * cell - t.x, geo.z0 + (j + dj + 0.5) * cell - t.z) > R) continue; M.add(q); Q.push(q); } } return M; }
  // ---- bir kasaba ----
  function kur(t) {
    const tz = TARZ[YER[t.ad]]; if (!tz) return null; const R0 = mul(Math.round(t.x * 7 + t.z * 13)), hs = (x, z) => (geo.base(x, z) * 2 + geo.base(x + 26, z) + geo.base(x - 26, z) + geo.base(x, z + 26) + geo.base(x, z - 26)) / 6;
    const lm = t.liman || [t.x, t.z];
    // kasabanın sınırı: yoğunluk; komşu kent dokusuna girme
    const MB = bagli(t), bg = (x, z) => { const i = Math.floor((x - geo.x0) / cell), j = Math.floor((z - geo.z0) / cell); for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) if (MB.has((j + b) * N + i + a)) return true; return false; };
    const yog = (x, z) => t.yog * Math.exp(-2 * (Math.pow(x - t.x, 2) + Math.pow(z - t.z, 2)) / (t.r * t.r)), ic = (x, z, k = 1, kd = 7.5) => geo.sd(x, z) < -kd && gorunur(x, z) && !engelde(x, z) && geo.urban(x, z) > tz.esik * 0.55 * k && yog(x, z) > tz.esik * k && bg(x, z), gen = (x, z) => 1 + 0.85 * (1 - ss(tz.esik, 0.60, yog(x, z)));      // gen: dışa doğru seyrekleşen sokaklar
    // ızgara açısı: limanın önündeki kıyı doğrultusu
    const gs = (x, z, e = 70) => [geo.sd(x + e, z) - geo.sd(x - e, z), geo.sd(x, z + e) - geo.sd(x, z - e)]; let g0 = gs(lm[0], lm[1], 160); if (hyp(...g0) < 20) g0 = [1, 0]; const th0 = Math.atan2(g0[0], -g0[1]);
    const nz = (x, z) => Math.sin(x * 0.011 + 1.3 + Math.sin(z * 0.007) * 1.7) * 0.6 + Math.sin(z * 0.017 - x * 0.006 + 2.1) * 0.4;
    function yon(x, z) {
      const e = 24, hx = (hs(x + e, z) - hs(x - e, z)) / (2 * e), hz = (hs(x, z + e) - hs(x, z - e)) / (2 * e), sl = hyp(hx, hz), [cx, cz] = gs(x, z, 45); let a = 0, b = 0; const ek = (tx, tz_, w) => { const n = tx * tx + tz_ * tz_; if (n < 1e-9) return; a += w * (tx * tx - tz_ * tz_) / n; b += w * 2 * tx * tz_ / n; };
      ek(-hz, hx, 2.4 * ss(0.035, 0.20, sl)); ek(-cz, cx, 1.8 * Math.exp(geo.sd(x, z) / 80) + 0.10); ek(Math.cos(th0), Math.sin(th0), tz.izgara); return 0.5 * Math.atan2(b, a) + (1 - tz.izgara) * 0.20 * nz(x, z);
    }
    const cizgiler = [[], []];
    const izKoy = (f, x, z, id, n) => { const k = key(Math.floor(x / KS), Math.floor(z / KS)); if (!IZ[f].has(k)) IZ[f].set(k, []); IZ[f].get(k).push([x, z, id, n]); };
    const enYakin = (f, x, z, r, id, n) => { let m = 1e9; const i0 = Math.floor((x - r) / KS), i1 = Math.floor((x + r) / KS), j0 = Math.floor((z - r) / KS), j1 = Math.floor((z + r) / KS); for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const L = IZ[f].get(key(i, j)); if (L) for (const p of L) { if (p[2] === id && Math.abs(p[3] - n) < 26) continue; const d = hyp(p[0] - x, p[1] - z); if (d < m) m = d; } } return m; };
    function akis(f, x, z, sep) {      // f: 0 ana doğrultu, 1 dik
      const id = ++kimlik, P = [[x, z]], h = 4.5;
      for (const yn of [1, -1]) {
        let px = x, pz = z, a = yon(x, z) + (f ? Math.PI / 2 : 0) + (yn < 0 ? Math.PI : 0), n = 0, dx = Math.cos(a), dz = Math.sin(a);
        for (let i = 0; i < 520; i++) {
          let b = yon(px + dx * h * 0.5, pz + dz * h * 0.5) + (f ? Math.PI / 2 : 0), ex = Math.cos(b), ez = Math.sin(b); if (ex * dx + ez * dz < 0) { ex = -ex; ez = -ez; } ex = ex * 0.7 + dx * 0.3; ez = ez * 0.7 + dz * 0.3; const l = hyp(ex, ez); dx = ex / l; dz = ez / l; const qx = px + dx * h, qz = pz + dz * h;
          if (!ic(qx, qz, 0.9)) break; if (Math.abs(hs(qx, qz) - hs(px, pz)) / h > 0.62) break; n += yn; const sp = sep * gen(qx, qz), y = enYakin(f, qx, qz, sp * 0.62, id, n); if (y < sp * 0.60) break;
          px = qx; pz = qz; if (yn > 0) P.push([px, pz]); else P.unshift([px, pz]); izKoy(f, px, pz, id, n);
        }
      }
      izKoy(f, x, z, id, 0); if (P.length < 6) return null; const c = { id, f, p: P }; cizgiler[f].push(c); return c;
    }
    // 1) rıhtım yolu: kıyıya koşut, sabit uzaklıkta
    const rih = (x, z) => tz.kent ? 1 : ss(0.20, 0.40, geo.urban(x, z)), cU = (x, z) => tz.sahil[0] / 2 + (tz.kent ? 9 : 1.6) + (1 - rih(x, z)) * 7; const kiyi = [];
    {
      const otele = (x, z) => { for (let k = 0; k < 40; k++) { const e = 20, gx = (geo.sd(x + e, z) - geo.sd(x - e, z)) / (2 * e), gz = (geo.sd(x, z + e) - geo.sd(x, z - e)) / (2 * e), g2 = gx * gx + gz * gz; if (g2 < 1e-4) return null; const d = geo.sd(x, z) + cU(x, z); if (Math.abs(d) < 0.15) break; const st = clamp(d / g2, -18 / Math.sqrt(g2), 18 / Math.sqrt(g2)); x -= gx * st; z -= gz * st; } return Math.abs(geo.sd(x, z) + cU(x, z)) < 2.5 ? [x, z] : null; };
      const dene = [[lm[0], lm[1]]]; for (let a = 0; a < 24; a++) for (const r of [0.35, 0.7, 1.05]) dene.push([t.x + Math.cos(a / 24 * 6.2832) * t.r * r, t.z + Math.sin(a / 24 * 6.2832) * t.r * r]);
      for (const q of dene) {
        const s = otele(q[0], q[1]); if (!s || !ic(s[0], s[1], 0.8, 3) || hyp(s[0] - q[0], s[1] - q[1]) > 260 || enYakin(0, s[0], s[1], 60, -1, 0) < 60) continue; const id = ++kimlik, P = [s]; let halka = false;
        for (const yn of [1, -1]) { if (halka) break; let [x, z] = s, n = 0, dx = 0, dz = 0; for (let i = 0; i < 1500; i++) { const e = 14, gx = geo.sd(x + e, z) - geo.sd(x - e, z), gz = geo.sd(x, z + e) - geo.sd(x, z - e), l = hyp(gx, gz); if (l < 1) break; let tx = -gz / l * yn, tz_ = gx / l * yn; if (i && tx * dx + tz_ * dz < 0) { tx = -tx; tz_ = -tz_; } dx = tx; dz = tz_; const w = otele(x + dx * 6, z + dz * 6); if (!w || !ic(w[0], w[1], 0.7, 3) || hyp(w[0] - x, w[1] - z) < 1.5 || hyp(w[0] - x, w[1] - z) > 16) break; n += yn; if (i > 30 && hyp(w[0] - s[0], w[1] - s[1]) < 8) { P.push(P[0]); halka = true; break; } if (enYakin(0, w[0], w[1], 9, id, n) < 8) break; [x, z] = w; if (yn > 0) P.push(w); else P.unshift(w); izKoy(0, x, z, id, n); } }
        if (P.length > 7) { let Q = P; for (let r = 0; r < 3; r++) Q = Q.map((p, i) => (i === 0 || i === Q.length - 1) ? p : [(Q[i - 1][0] + p[0] * 2 + Q[i + 1][0]) / 4, (Q[i - 1][1] + p[1] * 2 + Q[i + 1][1]) / 4]); const c = { id, f: 0, p: Q, sahil: true, halka }; cizgiler[0].push(c); kiyi.push(c); }
      }
    }
    if (tz.kent) {      // büyük kentte yalnız kıyı caddesi burada; yapı adaları ve sokak ızgarası oyun içinde kurulur (js/kent.js)
      const out = []; for (const c of kiyi) { const y = { p: say(c.p, 9), w: tz.sahil[0], tip: 2, on: 5, em: 0, sahil: true, kent: true, uz: 0 }; out.push(y); yolEkle(y); } return { t, tz, lm, yol: out, R0, meydan: [], anit: [], kent: true };
    }
    // meydan: liman başında, rıhtımın hemen ardında; büyük kasabada içeride bir tane daha
    for (const c of kiyi) { const w = rih(c.p[c.p.length >> 1][0], c.p[c.p.length >> 1][1]) > 0.5 ? tz.sahil[0] : 5.6; gecici({ p: c.p, w: tz.sahil[0] }); }
    const meydan = [], anit = [], ice = (x, z, d) => { for (let k = 0; k < 80; k++) { const e = 14, gx = geo.sd(x + e, z) - geo.sd(x - e, z), gz = geo.sd(x, z + e) - geo.sd(x, z - e), l = hyp(gx, gz); if (geo.sd(x, z) < -d || l < 0.5) break; x -= gx / l * 3; z -= gz / l * 3; } return [x, z]; };
    if (t.r > 260) { const r = tz === TARZ.egina || tz === TARZ.spetses || tz === TARZ.kasaba ? 17 : 12.5, [mx, mz] = ice(lm[0], lm[1], tz.sahil[0] + r + 3); if (bg(mx, mz) && geo.sd(mx, mz) < -r) meydan.push([mx, mz, r]); if (t.r > 800) { const q = [mx + (t.x - mx) * 0.7 + 60, mz + (t.z - mz) * 0.7 - 40]; if (ic(q[0], q[1]) && hyp(q[0] - mx, q[1] - mz) > 120) meydan.push([q[0], q[1], 15]); } }
    for (const m of meydan) yolEkle({ p: [[m[0] - m[2] * 0.35, m[1]], [m[0] + m[2] * 0.35, m[1]]], w: m[2] * 1.6, tip: 3, on: 6, em: 0, sahil: false, meydan: true, uz: 0 });
    let tepe = null, tb = -1e9; for (let a = 0; a < 48; a++) for (let r = 0.1; r < 0.75; r += 0.08) { const x = t.x + Math.cos(a / 48 * 6.2832) * t.r * r, z = t.z + Math.sin(a / 48 * 6.2832) * t.r * r; if (!ic(x, z, 1.6)) continue; const v = hs(x, z) - hyp(x - lm[0], z - lm[1]) * 0.03; if (v > tb) { tb = v; tepe = [x, z]; } }
    for (const M of geo.marks) if (M.tur === 'şapel' && hyp(M.x - t.x, M.z - t.z) < t.r * 1.2) { const b = { x: M.x, z: M.z, w: 14, d: 10, a: 0.2, y: null, anit: true }; b.q = kose(b); koy(b); }      // elde kurulan şapelin yeri boş kalsın
    anitKur({ t, tz, tepe, meydan }, anitYer(tz, anit), [lm[0], lm[1]]); geciciSil();
    engel = anit.map((b) => [b.x, b.z, Math.cos(b.a), Math.sin(b.a), b.w / 2 + 3.2, b.d / 2 + 3.2]).concat(meydan.map((m) => [m[0], m[1], 1, 0, m[2] * 0.8, m[2] * 0.6]));
    // 2) ana doğrultuda sokaklar: var olan çizgilerden d1 uzaklıkta yeni tohumlar; sonra dik sokaklar d2 aralıkla
    const tara = (f, sep) => { const kuy = cizgiler[f].slice(); while (kuy.length) { const c = kuy.shift(), adim = Math.max(1, Math.round(sep * 0.35 / 5)); for (let i = 0; i < c.p.length; i += adim) { const a = c.p[Math.max(0, i - 1)], b = c.p[Math.min(c.p.length - 1, i + 1)], l = hyp(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / l, nz_ = (b[0] - a[0]) / l; for (const sg of [1, -1]) { const sp = sep * gen(c.p[i][0], c.p[i][1]), x = c.p[i][0] + nx * sg * sp * 1.01, z = c.p[i][1] + nz_ * sg * sp * 1.01; if (!ic(x, z) || enYakin(f, x, z, sp, -1, 0) < sp * 0.97) continue; const y = akis(f, x, z, sep); if (y) kuy.push(y); } } } };
    if (!cizgiler[0].length) for (let k = 0; k < 40 && !cizgiler[0].length; k++) { const a = k * 2.399, r = 26 + k * 7; akis(0, t.x + Math.cos(a) * r, t.z + Math.sin(a) * r, tz.d1); } tara(0, tz.d1); { const b = kiyi.length ? kiyi[0].p[kiyi[0].p.length >> 1] : [t.x, t.z]; let s0 = [lm[0], lm[1]]; if (!ic(...s0)) s0 = b; if (!akis(1, s0[0], s0[1], tz.d2)) for (let k = 0; k < 40 && !cizgiler[1].length; k++) { const a = k * 2.399, r = 26 + k * 7; akis(1, t.x + Math.cos(a) * r, t.z + Math.sin(a) * r, tz.d2); } tara(1, tz.d2); }
    // 3) sokak türleri: çarşı (rıhtımın ardındaki ilk sokak ve limandan içeri giren ana yol), ara sokaklar; dik ve taşıt giremeyen sokaklar taş merdiven
    const limU = (p) => hyp(p[0] - lm[0], p[1] - lm[1]), out = [];
    for (const c of cizgiler[0].concat(cizgiler[1])) {
      let P = c.p; const L = P.length * 4.5; if (!c.sahil && L < 26) continue; let em = 0, k = 0; for (let i = 0; i + 3 < P.length; i += 3) { em += Math.abs(hs(...P[i + 3]) - hs(...P[i])) / Math.max(1, hyp(P[i + 3][0] - P[i][0], P[i + 3][1] - P[i][1])); k++; } em /= Math.max(1, k);
      const yk = Math.min(...P.map(limU)), sdO = P.reduce((s, p) => s - geo.sd(p[0], p[1]), 0) / P.length; let w = tz.g[0] + (tz.g[1] - tz.g[0]) * R0(), tip = tz.arac > 0.3 ? 2 : 1, on = 1;
      if (c.sahil) { w = tz.sahil[0]; tip = tz.sahil[1]; on = 5; } else if (c.f === 0 && sdO < tz.d1 * 2.1 && yk < t.r * 0.75) { w = tz.g[1] * 1.15; on = 4; tip = tz.arac > 0.6 && tz.d1 > 40 ? 2 : 1; } else if (c.f === 1 && yk < tz.d2 * 0.9 && L > 90) { w = tz.g[1] * 1.45; on = 4; }
      if (em > 0.14 && !c.sahil) { tip = 1; w = Math.min(w, 3.4); } if (tz.arac < 0.3 && !c.sahil) tip = 1; if (tz.arac > 0.3 && tz.arac < 0.75 && !c.sahil && on < 4 && R0() < 0.45) tip = 1;
      if (c.sahil) {      // yerleşim içinde geniş rıhtım, dışında dar kıyı yolu
        let a = 0; const q = P.map((p) => rih(p[0], p[1]) > 0.5); for (let i = 1; i <= q.length; i++) if (i === q.length || (q[i] !== q[a] && i - a > 9)) { const pc = P.slice(a, Math.min(P.length, i + 1)); if (pc.length > 2) out.push(q[a] ? { p: pc, w, tip, on: 5, em, sahil: true, uz: yk } : { p: say(pc, 8), w: tz.arac > 0.3 ? 5.6 : 3.0, tip: tz.arac > 0.3 ? 2 : 1, on: 2, em, sahil: false, kiyi: true, uz: yk + 200 }); a = i; }
        continue;
      }
      if (!c.sahil && on < 4 && R0() < (yk > t.r * 0.5 ? 0.12 : 0.05)) continue;      // çıkmazlar, birleşmiş adalar
      out.push({ p: say(P, 8.8), w, tip, on, em, sahil: false, uz: yk });
    }
    out.sort((a, b) => b.on - a.on || a.uz - b.uz); for (const y of out) yolEkle(y);
    engel = []; return { t, tz, lm, yol: out, R0, meydan, anit };
  }

  // Anıt yapılar sokaklardan önce yerleşir (sokaklar çevresinden dolaşır). En yakın boş, yeterince düz yer aranır; yüzleri denize döner.
  // on: 1 ise rıhtım yolunun hemen ardına dayanır
  function anitYer(tz, anit) {
    return (tur, x0, z0, w, d, h, opt = {}) => {
      let best = null, bc = 1e9; for (let r = 0; r <= (opt.R || 90); r += 4) { const n = Math.max(1, Math.round(r * 1.1)); for (let a = 0; a < n; a++) { const q = a / n * 6.2832, x = x0 + Math.cos(q) * r, z = z0 + Math.sin(q) * r; if (geo.sd(x, z) > -(d / 2 + 4)) continue; const e = 36, gx = geo.sd(x + e, z) - geo.sd(x - e, z), gz = geo.sd(x, z + e) - geo.sd(x, z - e), y0 = Math.atan2(gx, gz); for (const da of [0, 0.3, -0.3]) { const o = { x, z, w: w + 1, d: d + 1, a: y0 + da, y: null, anit: true }; if (!bos(o, opt.eg || 3.4)) continue; const c = r + Math.abs(da) * 20 - (opt.yuk ? geo.base(x, z) * opt.yuk : 0) + (opt.on ? Math.abs(yolUz(x + Math.sin(o.a) * (d / 2 + 1), z + Math.cos(o.a) * (d / 2 + 1)) - 0.5) * 9 : 0); if (c < bc) { bc = c; best = o; } } } if (best && !opt.yuk && !opt.on && r > bc + 6) break; }
      if (!best) return null; koy(best); anit.push({ tur, x: best.x, z: best.z, w, d, h, a: best.a, lo: best.lo, hi: best.hi }); return best; };
  }
  // ---- anıt yapılar: her kasabanın denizden tanınan yapıları (tür, yer, ölçü); biçimleri js/anit.js çizer ----
  function anitKur(K, koyA, lm) {
    const { t, tz, tepe, meydan } = K, m0 = meydan[0] || [lm[0], lm[1], 12], kil = (x, z, o) => koyA('kilise', x, z, 11, 19, 8.5, o);
    if (t.ad === 'Hydra') { koyA('manastir', lm[0], lm[1] + 22, 40, 14, 9, { R: 80, on: 1, eg: 6.5 }); koyA('tabya', lm[0] - 150, lm[1] - 230, 17, 11, 4, { R: 120, eg: 6 }); koyA('tabya', lm[0] + 60, lm[1] - 330, 17, 11, 4, { R: 130, eg: 6 }); kil(t.x + 180, t.z + 210, { R: 160 }); kil(t.x - 240, t.z + 60, { R: 160 }); for (const [a, b] of [[-90, -60], [95, -30], [-60, 120], [140, 90]]) koyA('konak', lm[0] + a, lm[1] + b, 20, 13, 11.5, { R: 110, eg: 7 }); }
    else if (t.ad === 'Kamini') { koyA('sapel', lm[0], lm[1], 6, 9, 4.5, { R: 120 }); koyA('degirmen', t.x + 130, t.z - 60, 7, 7, 8, { R: 150, yuk: 1.2, eg: 5 }); koyA('degirmen', t.x + 190, t.z - 20, 7, 7, 8, { R: 150, yuk: 1.0, eg: 5 }); }
    else if (t.ad === 'Poros') { koyA('saatkule', tepe ? tepe[0] : t.x, tepe ? tepe[1] : t.z, 6, 6, 12, { R: 120, yuk: 1.2, eg: 5 }); kil(t.x, t.z, { R: 170 }); koyA('okul', lm[0] + 150, lm[1] - 120, 26, 13, 8, { R: 170, on: 1, eg: 4 }); kil(t.x + 150, t.z - 160, { R: 160 }); }
    else if (t.ad === 'Egina') { koyA('ikizkule', lm[0] + 80, lm[1] + 230, 15, 27, 11, { R: 170, on: 1, eg: 4 }); kil(t.x + 150, t.z - 80, { R: 170 }); koyA('okul', lm[0] - 60, lm[1] - 150, 30, 13, 9, { R: 150, on: 1, eg: 4 }); kil(t.x - 60, t.z + 420, { R: 200 }); }
    else if (t.ad === 'Spetses') { koyA('otel', lm[0] - 90, lm[1] - 120, 58, 17, 15.5, { R: 170, on: 1, eg: 4.5 }); koyA('ikizkule', -29560, 43010, 13, 24, 10, { R: 260 }); kil(t.x + 120, t.z + 60, { R: 200 }); koyA('konak', lm[0] + 60, lm[1] + 70, 22, 16, 11.5, { R: 140 }); koyA('konak', lm[0] - 90, lm[1] + 60, 22, 15, 11.5, { R: 140 }); }
    else if (t.ad === 'Skala (Angistri)') { koyA('mavikubbe', lm[0], lm[1], 15, 19, 8.5, { R: 170, on: 1 }); }
    else if (t.ad === 'Methana') { koyA('kaplica', lm[0], lm[1] + 160, 46, 18, 8, { R: 230, on: 1, eg: 4.5 }); kil(t.x, t.z, { R: 170 }); }
    else if (t.ad === 'Perdika') { koyA('sapel', lm[0] + 40, lm[1], 6, 9, 4.5, { R: 160 }); }
    else if (t.r >= 300) { kil(m0[0] + (t.x - m0[0]) * 0.35, m0[1] + (t.z - m0[1]) * 0.35, { R: 200 }); if (t.r > 700) kil(t.x + t.r * 0.35, t.z + t.r * 0.2, { R: 220 }); }
    // tepelere ve sokak aralarına küçük beyaz şapeller
    const n = t.r > 800 ? 5 : t.r > 400 ? 3 : 1; for (let k = 0; k < n; k++) { const a = k * 2.4 + t.x * 0.01, r = t.r * (0.45 + 0.12 * k); koyA('sapel', t.x + Math.cos(a) * r, t.z + Math.sin(a) * r, 5.5, 8, 4.2, { R: 80, eg: 3.5 }); }
  }

  // ---- yapıların yere oturması: deniz, eğim, sokak ve komşu yapı denetimi ----
  const YG = 9;
  const kose = (b, e = 0) => { const c = Math.cos(b.a), s = Math.sin(b.a), w = b.w / 2 + e, d = b.d / 2 + e; return [[-w, -d], [w, -d], [w, d], [-w, d]].map(([x, z]) => [b.x + x * c + z * s, b.z - x * s + z * c]); };
  const ayr = (A, B) => { for (const P of [A, B]) for (let i = 0; i < 2; i++) { const ex = P[i + 1][0] - P[i][0], ez = P[i + 1][1] - P[i][1], l = hyp(ex, ez), nx = ex / l, nz = ez / l; let a0 = 1e9, a1 = -1e9, b0 = 1e9, b1 = -1e9; for (const p of A) { const v = p[0] * nx + p[1] * nz; a0 = Math.min(a0, v); a1 = Math.max(a1, v); } for (const p of B) { const v = p[0] * nx + p[1] * nz; b0 = Math.min(b0, v); b1 = Math.max(b1, v); } if (a1 < b0 + 0.12 || b1 < a0 + 0.12) return true; } return false; };
  const bos = (b, eg) => {
    if (!gorunur(b.x, b.z)) return null; const Q = kose(b, -0.05); let lo = 1e9, hi = -1e9; for (const p of Q) { if (geo.sd(p[0], p[1]) > -5.5) return null; const h = geo.height(p[0], p[1]); lo = Math.min(lo, h); hi = Math.max(hi, h); } if (lo < 0.4 || hi - lo > eg) return null;
    // sokakla çakışma: çevre boyunca örnekler
    for (let i = 0; i < 4; i++) { const p = Q[i], q = Q[(i + 1) % 4], n = Math.ceil(hyp(q[0] - p[0], q[1] - p[1]) / 2.2); for (let k = 0; k < n; k++) if (yolUz(p[0] + (q[0] - p[0]) * k / n, p[1] + (q[1] - p[1]) * k / n) < 0.05) return null; } if (yolUz(b.x, b.z) < 1) return null;
    const r = hyp(b.w, b.d) / 2 + 13, i0 = Math.floor((b.x - r) / YG), i1 = Math.floor((b.x + r) / YG), j0 = Math.floor((b.z - r) / YG), j1 = Math.floor((b.z + r) / YG); for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const L = yapIz.get(key(i, j)); if (L) for (const o of L) if (hyp(o.x - b.x, o.z - b.z) < (hyp(o.w, o.d) + hyp(b.w, b.d)) / 2 && !ayr(Q, o.q)) return null; }
    b.q = Q; b.lo = lo; b.hi = hi; return b;
  };
  const koy = (b) => { const k = key(Math.floor(b.x / YG), Math.floor(b.z / YG)); if (!yapIz.has(k)) yapIz.set(k, []); yapIz.get(k).push(b); };

  // ---- yapılar: sokak boyunca iki yana dizilir ----
  function diz(K) {
    const { t, tz, lm, R0 } = K, yap = [], duvar = [];
    for (const y of K.yol) for (const sg of y.sahil ? [-1, 1] : R0() < 0.5 ? [1, -1] : [-1, 1]) {
      const P = y.p; let i = 0, s = 1 + R0() * 4, L = []; let acc = 0; for (let k = 0; k < P.length; k++) { if (k) acc += hyp(P[k][0] - P[k - 1][0], P[k][1] - P[k - 1][1]); L.push(acc); } const T = acc; let bitis = false, oncekiKat = 0;
      const nokta = (u) => { while (i < P.length - 2 && L[i + 1] < u) i++; while (i > 0 && L[i] > u) i--; const f = clamp((u - L[i]) / Math.max(1e-6, L[i + 1] - L[i]), 0, 1); return [P[i][0] + (P[i + 1][0] - P[i][0]) * f, P[i][1] + (P[i + 1][1] - P[i][1]) * f]; };
      while (s < T - 3) {
        const u = R0(), v = R0(), cars = y.on >= 4, konak = cars && y.sahil && R0() < tz.konak * 2.2 || R0() < tz.konak * 0.35; let w = tz.en[0] + (tz.en[1] - tz.en[0]) * u, d = tz.boy[0] + (tz.boy[1] - tz.boy[0]) * v; if (konak) { w = Math.min(22, w * 1.55 + 1.5); d = Math.min(16, d * 1.35 + 1); }
        const m = nokta(s + w / 2), a = nokta(s), b = nokta(Math.min(T, s + w)), tx = b[0] - a[0], tz_ = b[1] - a[1], l = hyp(tx, tz_); if (l < 1) break; const ux = tx / l, uz = tz_ / l, nx = -uz * sg, nz = ux * sg, dns = t.yog * Math.exp(-2 * (Math.pow(m[0] - t.x, 2) + Math.pow(m[1] - t.z, 2)) / (t.r * t.r));
        const cek = cars ? 0.05 : tz.geri[0] + (tz.geri[1] - tz.geri[0]) * R0(), of = y.w / 2 + 0.12 + cek + d / 2; const o = { x: m[0] + nx * of, z: m[1] + nz * of, w, d, a: Math.atan2(-nx, -nz), y, konak };      // yerel +z sokağa bakar
        if (R0() > ss(tz.esik * 0.7, 0.78, dns) * 1.04 + (cars ? 0.30 : 0.035)) { const L0 = w * (0.7 + R0()); if (R0() < 0.62) duvar.push([m[0] + nx * (y.w / 2 + 0.25), m[1] + nz * (y.w / 2 + 0.25), Math.min(14, L0 + 0.6), Math.atan2(-nx, -nz), 0.9 + R0() * (tz === TARZ.spetses || tz === TARZ.hydra ? 1.7 : 0.7)]); s += L0; bitis = false; continue; }
        if (!bos(o, tz.eg)) { // dar parsele sığmadıysa küçült, olmazsa biraz ilerle
          o.w = Math.max(5.2, w * 0.68); o.d = Math.max(5.6, d * 0.76); const o2 = y.w / 2 + 0.12 + cek * 0.4 + o.d / 2, m2 = nokta(s + o.w / 2); o.x = m2[0] + nx * o2; o.z = m2[1] + nz * o2; if (!bos(o, tz.eg)) { s += 2.4; bitis = false; continue; } }
        o.cadde = cars; o.sahil = y.sahil; o.tasli = y.em > 0.14; let k = tz.kat[0] + (tz.kat[1] - tz.kat[0]) * R0(); if (cars) k += 0.45; if (y.sahil) k += 0.35; if (konak) k = Math.max(k, 2.2) + 0.5; if (dns < tz.esik * 2) k -= 0.5; o.kat = clamp(Math.floor(k), 1, 5); if (bitis && R0() < 0.5) o.kat = oncekiKat; oncekiKat = o.kat; koy(o); yap.push(o);
        const sey = 1 - ss(0.25, 0.7, dns), bt = R0() < tz.bit * (cars ? 1.15 : 1) * (1 - 0.6 * sey), ara = bt ? 0.02 : 1.2 + R0() * R0() * (6 + 12 * sey); if (!bt && ara > 2.2 && R0() < 0.72) { const q = nokta(Math.min(T, s + o.w + ara / 2)); duvar.push([q[0] + nx * (y.w / 2 + 0.25), q[1] + nz * (y.w / 2 + 0.25), ara + 0.5, Math.atan2(-nx, -nz), 1.1 + R0() * (tz === TARZ.spetses || tz === TARZ.hydra ? 1.5 : 0.8)]); } s += o.w + ara; bitis = bt;
      }
    }
    return [yap, duvar.filter((d) => geo.sd(d[0], d[1]) < -4 && geo.sd(d[0], d[1]) > -650)];
  }

  const LINK = secim && secim.yolsuz ? [] : [['Egina', 'Souvala', 1], ['Egina', 'Perdika', 1], ['Souvala', 'Agia Marina', 1], ['Egina', 'Agia Marina', 0], ['Skala (Angistri)', 'Megalochori (Angistri)', 1], ['Methana', 'Galatas', 0], ['Galatas', 'Ermioni', 1], ['Ermioni', 'Kranidi', 0], ['Kranidi', 'Porto Heli', 0], ['Porto Heli', 'Kosta', 0], ['Galatas', 'Palaia Epidavros', 0], ['Palaia Epidavros', 'Nea Epidavros', 0], ['Nea Epidavros', 'Korfos', 0], ['Korfos', 'Isthmia', 0], ['Isthmia', 'Agioi Theodoroi', 1], ['Agioi Theodoroi', 'Kineta', 1], ['Kineta', 'Megara', 1], ['Megara', 'Nea Peramos', 0], ['Nea Peramos', 'Elefsina', 1], ['Salamina', 'Selinia', 0], ['Varkiza', 'Lagonisi', 1], ['Lagonisi', 'Saronida', 1], ['Saronida', 'Anavyssos', 1], ['Anavyssos', 'Lavrio', 0], ['Voula-Vouliagmeni', 'Varkiza', 1], ['Koropi-Markopoulo', 'Lavrio', 0], ['Koropi-Markopoulo', 'Varkiza', 0]];
  const bul = (ad) => geo.towns.find((t) => t.ad === ad), sec = geo.towns.filter((t) => YER[t.ad] && (!secim || !secim.ad || secim.ad.includes(t.ad)));
  for (const [a, b, k] of LINK) { const A = bul(a), B = bul(b); if (!A || !B || (secim && secim.ad && !secim.ad.includes(a) && !secim.ad.includes(b))) continue; const P0 = astar([A.x, A.z], [B.x, B.z], { kiyi: !!k }); if (!P0) continue; const sik = (p) => geo.towns.some((t) => (t === A || t === B) && YER[t.ad] && hyp(p[0] - t.x, p[1] - t.z) < t.r * 0.80); let i0 = 0, i1 = P0.length - 1; while (i0 < i1 && sik(P0[i0])) i0++; while (i1 > i0 && sik(P0[i1])) i1--; const P = P0.slice(i0, i1 + 1); let bs = -1; for (let i = 0; i <= P.length; i++) { const g = i < P.length && gorunur(P[i][0], P[i][1]); if (g && bs < 0) bs = i; if (!g && bs >= 0) { if (i - bs > 8) yolEkle({ p: P.slice(bs, i), w: 6.4, tip: 2, on: 3, em: 0, sahil: false, kir: true }); bs = -1; } } }      // yalnız denizden görünen kesimler
  // Spetses ve Egina kıyı yolu, Attika sahil yolu ve Pire rıhtımları: kentte kıyıya koşut cadde
  const KL = []; for (const t of sec) { const K = kur(t); if (K) KL.push(K); }
  for (const K of KL) { const [yap, duvar0] = diz(K), duvar = K.kent ? [] : duvar0, anit = K.anit; /* büyük kentte yalnız kıyı caddesinin cephesi */ kasabalar.push({ ad: K.t.ad, x: K.t.x, z: K.t.z, r: K.t.r, tarz: YER[K.t.ad], arac: K.tz.arac, lx: Math.round(K.lm[0]), lz: Math.round(K.lm[1]), meydan: K.meydan, yap, duvar, anit }); }
  S.gor = gor; S.V = V; S.yollar = yollar; S.kasabalar = kasabalar; S.yolUz = yolUz; return S;
};
