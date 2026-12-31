// Balon kumaşı: gerçek ölçüleriyle dikilmiş yelkenin düğüm ağı, rüzgâr basıncı altında kısıtlarla çözülür (küçük adımlı konum tabanlı kumaş).
// Köşeler gerçek donanıma bağlıdır: mandar yakası direğe, tack köşesi gönderin ucuna ya da bastona, ıskota yakası boyu ıskotayla değişen halata.
// Torba, yakanın kıvrılması, sönme, basılırken ip gibi yükselip patlayarak açılma ve indirilirken toplanma bu çözümden çıkar.
// Ölçüler metre, eksenler tekneninkidir (x sancak, y yukarı, z kıç). Çizimden bağımsızdır (rig.js kullanır).
const cl = (x, a, b) => (x < a ? a : x > b ? b : x), lp = (a, b, t) => a + (b - a) * t, ss = (a, b, x) => { const t = cl((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export const BNU = 12, BNV = 16;      // enine ve boyuna göz sayısı
// yelkenin v yüksekliğindeki kumaş eni (etek eni 1): omuzlu, tepede dar
export const balonEn = (v) => Math.pow(Math.max(0, 1 - Math.pow(v, 3.2)), 0.86) * (1 + 0.06 * Math.sin(Math.PI * v)) * 0.985 + 0.015;

export class BalonBez {
  // o: { etek, orsa, gun } (m): etek eni, orsa yakası ve güngörmez uzunluğu; karin: ortadaki boyuna fazlalık
  constructor(o) {
    const N = (BNU + 1) * (BNV + 1); this.N = N; this.o = o; this.P = new Float32Array(N * 3); this.V = new Float32Array(N * 3); this.Q = new Float32Array(N * 3); this.F = new Float32Array(N * 3); this.A = new Float32Array(N); this.t = 0; this.canli = false; this.top = 0;
    const id = (i, j) => j * (BNU + 1) + i, C = []; this.id = id;
    const L = (u) => lp(o.orsa, o.gun, u) * (1 + (o.karin || 0.12) * Math.sin(Math.PI * u)) / BNV, W = (j) => o.etek * balonEn(j / BNV) / BNU;
    // kısıt: a, b, boy, esneklik, tür (0 enine: toplanınca kısalır, 1 boyuna, 2 çapraz, 3 bükülme)
    for (let j = 0; j <= BNV; j++) for (let i = 0; i <= BNU; i++) {
      if (i < BNU) C.push([id(i, j), id(i + 1, j), W(j), 0, 0]); if (j < BNV) C.push([id(i, j), id(i, j + 1), L(i / BNU), 0, 1]);
      if (i < BNU && j < BNV) { const w = (W(j) + W(j + 1)) / 2, l = (L(i / BNU) + L((i + 1) / BNU)) / 2, d = Math.hypot(w, l) * 1.015; C.push([id(i, j), id(i + 1, j + 1), d, 2e-6, 2], [id(i + 1, j), id(i, j + 1), d, 2e-6, 2]); }
      if (i < BNU - 1) C.push([id(i, j), id(i + 2, j), 2 * W(j), 6e-4, 3]); if (j < BNV - 1) C.push([id(i, j), id(i, j + 2), 2 * L(i / BNU), 6e-4, 3]);
    }
    this.nC = C.length; this.cA = new Uint16Array(C.map((c) => c[0])); this.cB = new Uint16Array(C.map((c) => c[1])); this.cL = new Float32Array(C.map((c) => c[2])); this.cE = new Float32Array(C.map((c) => c[3])); this.cT = new Uint8Array(C.map((c) => c[4]));
    let al = 0; for (let j = 0; j < BNV; j++) al += (W(j) + W(j + 1)) / 2 * BNU * (o.orsa + o.gun) / 2 / BNV; this.alan = al; this.pin = new Uint8Array(N);
  }
  // yelken torbada: başüstünde katlı; yan: ıskota yakasının yanı (yakalar karışmasın, yelken dönmeden açılsın)
  torba(p, yan = 1) { const P = this.P; for (let k = 0; k < this.N; k++) { const j = (k / (BNU + 1)) | 0, i = k % (BNU + 1), w = (i / BNU - 0.5) * 0.7 * balonEn(j / BNV); P[k * 3] = p[0] + w * yan; P[k * 3 + 1] = p[1] + 0.015 * j; P[k * 3 + 2] = p[2] + 0.10 * Math.cos(i * 1.6 + j) - 0.25 * j / BNV; } this.V.fill(0); this.top = 1; this.ilk = true; this.canli = true; }
  kose(ad) { const k = ad === 'tack' ? 0 : ad === 'clew' ? BNU : this.id(BNU >> 1, BNV); return k * 3; }
  // e: { W: [x, y, z] zahiri rüzgâr (m/s), dolu, kivrim, yan (ıskota yakasının yanı), bas: [x,y,z] mandar yakasının yeri, cik (0-1: torbadan çıkan bölüm), topla: [x,y,z] kumaşın toplandığı yer,
  //      tack: {p, r}, clew: {p, r} (halatın bağlandığı yer ve boyu; r = 0: çakılı), clew2, tack2 (ikinci ıskotalar), yer(x, z): güverte/su yüksekliği, phi: yatma, ayna: tack iskelede mi (-1) sancakta mı (+1) }
  adim(dt, e) {
    if (!this.canli) return; const n = dt > 0.024 ? 9 : 6, h = Math.min(dt, 0.05) / n; for (let k = 0; k < n; k++) this.alt(h, e);
  }
  alt(h, e) {
    const { P, V, Q, F, A, N, cA, cB, cL, cE, cT, nC, pin, o } = this, R = BNU + 1; this.t += h; const t = this.t, W = e.W, ws = Math.hypot(W[0], W[1], W[2]) || 1e-3;
    const dol = cl(e.dolu, 0, 1), topHedef = (e.cik < 0.97 ? (this.ilk ? 1 : 0.72) : 0.26) * (1 - ss(0.05, 0.45, dol)); this.top += cl(topHedef - this.top, -h * 1.7, h * 0.9);      // basılırken kumaş ip gibi, dolunca açılır; sönünce kat kat çırpınır
    if (dol > 0.7) this.ilk = false;
    // --- hava ---
    const el = 0.045, ek = 1.2 * 0.22 * Math.sqrt(this.alan) * lp(0.22, 1, dol), mA = el + ek, gk = 9.81 * el / mA, gx = gk * Math.sin(e.phi || 0), gy = -gk * Math.cos(e.phi || 0), basinc = lp(0.05, 1.18, dol), cirp = this.ilk ? 0 : 0.85 * (1 - ss(0.15, 0.6, dol));
    for (let j = 0; j <= BNV; j++) for (let i = 0; i < R; i++) {
      const k = j * R + i, a = (j * R + Math.max(0, i - 1)) * 3, b = (j * R + Math.min(BNU, i + 1)) * 3, c = (Math.max(0, j - 1) * R + i) * 3, d = (Math.min(BNV, j + 1) * R + i) * 3, q = k * 3;
      const ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[d] - P[c], vy = P[d + 1] - P[c + 1], vz = P[d + 2] - P[c + 2]; let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const l = Math.hypot(nx, ny, nz);
      const uu = e.ters ? 1 - i / BNU : i / BNU, vv = j / BNV, gr = 0.84 + 0.30 * vv, tur = (1 - dol) * 0.45, tx = Math.sin(t * 7.1 + j * 0.9 + i * 0.5) * tur, tz = Math.sin(t * 5.3 + j * 1.3 - i * 0.8 + 2) * tur, wx = W[0] * gr + ws * tx - V[q], wy = W[1] * gr + ws * 0.4 * tz - V[q + 1], wz = W[2] * gr + ws * tz - V[q + 2];
      if (l < 1e-6) { F[q] = gx; F[q + 1] = gy; F[q + 2] = 0; continue; } nx /= l; ny /= l; nz /= l;
      const vn = wx * nx + wy * ny + wz * nz, va = Math.hypot(wx, wy, wz), kos = vn / (va + 1e-3); let p = 0.6125 * va * va * basinc * cl(kos / 0.30, -1, 1) * lp(Math.abs(kos), 1, dol * 0.75);
      // rüzgârüstü yaka kıvrılıyor (öpücük): akış yakanın dış yüzüne vurur
      if (e.kivrim > 0.02) { const yk = (1 - ss(0.03, 0.22, uu)) * ss(0.22, 0.45, vv) * (1 - ss(0.80, 0.97, vv)); p *= 1 - yk * e.kivrim * (1.75 + 0.5 * Math.sin(t * 6.0 + vv * 5)); }
      // sönük yelken çırpınır: orsa yakasından güngörmeze yürüyen dalgalar
      if (cirp > 0.01) p += 0.6125 * va * va * cirp * (0.25 + uu) * Math.sin(t * (5.5 + 0.35 * ws) - uu * 8.5 + vv * 5.0 + 1.6 * Math.sin(t * 1.9 + vv * 7));
      const f = p / mA, sf = 0.02 * va / mA; F[q] = nx * f + wx * sf + gx; F[q + 1] = ny * f + wy * sf + gy; F[q + 2] = nz * f + wz * sf;
    }
    // dolan yelken yakalarından açılır: kapanmış ya da dönmüş sıralar iki yakanın doğrultusunda gerilir
    if (dol > 0.15) {
      let ax = P[BNU * 3] - P[0], az = P[BNU * 3 + 2] - P[2]; const al = Math.hypot(ax, az); if (al > 0.8) { ax /= al; az /= al; } else { ax = e.yan || 1; az = 0; } const g = 1.6 * dol * Math.min(40, 0.6125 * ws * ws / mA);
      for (let j = 0; j < BNV; j++) { const a = j * R * 3, b = (j * R + BNU) * 3, w = (P[b] - P[a]) * ax + (P[b + 2] - P[a + 2]) * az, k = cl(1 - w / (0.50 * o.etek * balonEn(j / BNV)), 0, 1.6); if (k > 0) for (let i = 0; i < R; i++) { const q = (j * R + i) * 3, m = (i / BNU - 0.5) * 2 * k * g; F[q] += ax * m; F[q + 2] += az * m; } }
    }
    const son = 1 - 0.6 * h; for (let k = 0; k < N * 3; k++) { V[k] = V[k] * son + F[k] * h; Q[k] = P[k]; P[k] += V[k] * h; }
    // ilk açılışta sıralar iki köşenin doğrultusunda tutulur: yelken dönüp ortadan boğulmasın (kum saati)
    if (this.ilk && e.cik > 0.1) {
      let ax = P[BNU * 3] - P[0], az = P[BNU * 3 + 2] - P[2]; const al = Math.hypot(ax, az), w1 = ss(0.4, 1.6, al), ys = e.yan || 1; ax = lp(ys, ax / (al + 1e-6), w1); az = lp(0, az / (al + 1e-6), w1); const an = Math.hypot(ax, az) || 1; ax /= an; az /= an; const m = Math.min(0.5, h * 14);
      for (let j = 1; j < BNV; j++) { let cx = 0, cy = 0, cz = 0; for (let i = 0; i < R; i++) { const q = (j * R + i) * 3; cx += P[q]; cy += P[q + 1]; cz += P[q + 2]; } cx /= R; cy /= R; cz /= R; const w = o.etek * balonEn(j / BNV) * (1 - 0.86 * this.top) * 0.62;
        for (let i = 0; i < R; i++) { const q = (j * R + i) * 3, u = i / BNU - 0.5, k = m * Math.max(this.top, 0.25), dik = (P[q] - cx) * -az + (P[q + 2] - cz) * ax; P[q] += (cx + ax * u * w - az * dik - P[q]) * k; P[q + 1] += (cy - P[q + 1]) * k * this.top; P[q + 2] += (cz + az * u * w + ax * dik - P[q + 2]) * k; } }
    }
    // --- çakılı ve toplanmış düğümler ---
    pin.fill(0); const bas = e.bas, js = BNV * (1 - cl(e.cik, 0, 1));
    for (let i = 0; i < R; i++) { const q = (BNV * R + i) * 3; P[q] = bas[0]; P[q + 1] = bas[1]; P[q + 2] = bas[2]; pin[BNV * R + i] = 1; }
    if (js > 0.02 && e.topla) for (let j = 0; j < BNV && j < js; j++) for (let i = 0; i < R; i++) { const k = j * R + i, q = k * 3, m = Math.min(1, h * 9); P[q] += (e.topla[0] + 0.05 * Math.sin(k * 2.1) - P[q]) * m; P[q + 1] += (e.topla[1] + 0.05 + 0.01 * (k % 7) - P[q + 1]) * m; P[q + 2] += (e.topla[2] + 0.05 * Math.cos(k * 1.3) - P[q + 2]) * m; if (j < js - 1) pin[k] = 2; }
    this.bag(0, e.tack); this.bag(0, e.tack2); this.bag(BNU, e.clew); this.bag(BNU, e.clew2);
    // --- kumaş ---
    const h2 = h * h, dar = 1 - 0.86 * this.top;
    for (let s = 0; s < nC; s++) {
      const a = cA[s] * 3, b = cB[s] * 3, tp = cT[s], pa = pin[cA[s]], pb = pin[cB[s]], wa = pa ? 0 : 1, wb = pb ? 0 : 1; if (wa + wb === 0) continue;
      const dx = P[b] - P[a], dy = P[b + 1] - P[a + 1], dz = P[b + 2] - P[a + 2], d = Math.sqrt(dx * dx + dy * dy + dz * dz) + 1e-9, L = tp === 0 || tp === 3 ? cL[s] * (tp === 0 ? dar : 1) : cL[s];
      let c = d - L; if (tp === 3) { if (c > 0 || this.top > 0.3) continue; } else if (c < 0) { c *= tp === 2 ? 0.02 : 0.05; }      // kumaş çekmeye çalışır, itmez
      const g = c / d / (wa + wb + cE[s] / h2 * mA * 0.2), x = dx * g, y = dy * g, z = dz * g; P[a] += x * wa; P[a + 1] += y * wa; P[a + 2] += z * wa; P[b] -= x * wb; P[b + 1] -= y * wb; P[b + 2] -= z * wb;
    }
    this.bag(0, e.tack); this.bag(BNU, e.clew);
    // ana yelken: balon onun içinden geçemez, hep önünde (rüzgâraltında) kalır. Düzlem direkten bumba yönünde açılır.
    if (e.ana) { const a = e.ana, sb = Math.sin(a.b), cb = Math.cos(a.b), yn = a.b >= 0 ? 1 : -1; for (let k = 0; k < N; k++) { const q = k * 3, y = P[q + 1]; if (y < a.y0 || y > a.y1) continue; const x = P[q] - a.x, z = P[q + 2] - a.z, r = x * sb + z * cb, en = a.L * (1 - 0.9 * (y - a.y0) / (a.y1 - a.y0)) + 0.3; if (r < -0.05 || r > en) continue; const D = yn * (cb * x - sb * z), f = cl(r / en, 0, 1), D0 = 0.12 + 0.68 * en * f * (1 - f); if (D < D0) { const g = Math.min(D0 - D, 0.6); P[q] += yn * cb * g; P[q + 2] -= yn * sb * g; } } }
    if (e.yer) for (let k = 0; k < N; k++) { const q = k * 3, y = e.yer(P[q], P[q + 2]); if (P[q + 1] < y) { P[q + 1] = y; } }
    const hx = 1 / h, vm = 14 + ws * 1.5; for (let k = 0; k < N * 3; k++) V[k] = cl((P[k] - Q[k]) * hx, -vm, vm);
  }
  // köşe k, halatla p noktasına bağlı (r: halatın boyu; 0: çakılı)
  bag(k, b) { if (!b) return; const P = this.P, q = k * 3, dx = P[q] - b.p[0], dy = P[q + 1] - b.p[1], dz = P[q + 2] - b.p[2], d = Math.hypot(dx, dy, dz); if (b.r <= 0) { P[q] = b.p[0]; P[q + 1] = b.p[1]; P[q + 2] = b.p[2]; this.pin[k] = 1; } else if (d > b.r) { const g = b.r / d; P[q] = b.p[0] + dx * g; P[q + 1] = b.p[1] + dy * g; P[q + 2] = b.p[2] + dz * g; } }
}
