// Kasaba planı: tools/geo/kasaba.py'nin ürettiği sokak ağı, yapılar, bahçe duvarları ve anıtlar (assets/kasaba.json) açılır; sorular yanıtlanır:
// "burası sokak mı, ev mi, bahçe mi?". Büyük kentte (Pire, Atina kıyısı) plan dosyada değildir: semt semt dönen bir ızgaradan burada kurulur.
import { clamp } from './lib.js';

const GS = 24, YG = 24, KEY = (i, j) => (i + 8192) * 32768 + (j + 8192);

export function openPlan(json, geo) {
  const s = atob(json.b64), bin = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) bin[i] = s.charCodeAt(i); const dv = new DataView(bin.buffer);
  // denizden görünürlük haritası (109 m'lik ızgara, bit başına bir hücre): tepenin ardına hiçbir şey konmaz
  const gb = atob(json.gor || ''), gor = new Uint8Array(gb.length), gV = json.V || 1; for (let i = 0; i < gb.length; i++) gor[i] = gb.charCodeAt(i); const gc = geo.size / gV;
  const gorunur = (x, z) => { if (!gor.length) return true; const k = clamp(Math.floor((z - geo.z0) / gc), 0, gV - 1) * gV + clamp(Math.floor((x - geo.x0) / gc), 0, gV - 1); return ((gor[k >> 3] >> (k & 7)) & 1) === 1; };
  // ---- yollar: parça parça doğrular ----
  const yollar = [], SEG = []; let o = json.yol[0], ns = 0;
  for (let i = 0; i < json.yol[1]; i++) {
    const n = dv.getUint16(o, true), w = dv.getUint8(o + 2) / 8, f = dv.getUint8(o + 3), p = new Float32Array(n * 2); o += 4; let x = dv.getInt32(o, true), z = dv.getInt32(o + 4, true); o += 8; p[0] = x / 10; p[1] = z / 10;
    for (let k = 1; k < n; k++) { x += dv.getInt16(o, true); z += dv.getInt16(o + 2, true); o += 4; p[k * 2] = x / 10; p[k * 2 + 1] = z / 10; }
    let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (let k = 0; k < n; k++) { x0 = Math.min(x0, p[k * 2]); x1 = Math.max(x1, p[k * 2]); z0 = Math.min(z0, p[k * 2 + 1]); z1 = Math.max(z1, p[k * 2 + 1]); }
    yollar.push({ p, n, w, tip: f & 3, on: (f >> 2) & 7, sahil: !!(f & 32), kir: !!(f & 64), dik: !!(f & 128), kutu: [x0, z0, x1, z1] }); ns += n - 1;
  }
  const seg = new Float32Array(ns * 5), segY = new Uint16Array(ns), yolIz = new Map(); { let q = 0; yollar.forEach((y, yi) => { y.s0 = q; for (let k = 0; k + 1 < y.n; k++, q++) { const a = q * 5; seg[a] = y.p[k * 2]; seg[a + 1] = y.p[k * 2 + 1]; seg[a + 2] = y.p[k * 2 + 2]; seg[a + 3] = y.p[k * 2 + 3]; seg[a + 4] = y.w / 2; segY[q] = yi; const e = y.w / 2 + 8, i0 = Math.floor((Math.min(seg[a], seg[a + 2]) - e) / GS), i1 = Math.floor((Math.max(seg[a], seg[a + 2]) + e) / GS), j0 = Math.floor((Math.min(seg[a + 1], seg[a + 3]) - e) / GS), j1 = Math.floor((Math.max(seg[a + 1], seg[a + 3]) + e) / GS);
    const dx = seg[a + 2] - seg[a], dz = seg[a + 3] - seg[a + 1], L = Math.hypot(dx, dz) || 1; for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const cx = (i + 0.5) * GS - seg[a], cz = (j + 0.5) * GS - seg[a + 1], t = clamp((cx * dx + cz * dz) / (L * L), 0, 1); if (Math.hypot(cx - dx * t, cz - dz * t) > e + GS * 0.72) continue; const kk = KEY(i, j), l = yolIz.get(kk); if (l) l.push(q); else yolIz.set(kk, [q]); } } }); }
  let sonYol = -1;
  // (x, z) noktasının en yakın yol kenarına uzaklığı (yolun içinde eksi, en çok 8 m); sonYol: o yolun sırası
  function yolUz(x, z) { const L = yolIz.get(KEY(Math.floor(x / GS), Math.floor(z / GS))); sonYol = -1; if (!L) return 8; let m = 8; for (const q of L) { const a = q * 5, ax = seg[a], az = seg[a + 1], dx = seg[a + 2] - ax, dz = seg[a + 3] - az, t = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz + 1e-9), 0, 1), d = Math.hypot(x - ax - dx * t, z - az - dz * t) - seg[a + 4]; if (d < m) { m = d; sonYol = segY[q]; } } return m; }

  // ---- yapılar ----
  const kasabalar = json.kasabalar.map((k) => {
    const [y0, n] = k.yap, [d0, nd] = k.duvar, Y = { n, x: new Float32Array(n), z: new Float32Array(n), w: new Float32Array(n), d: new Float32Array(n), a: new Float32Array(n), kat: new Uint8Array(n), fl: new Uint8Array(n) }, D = { n: nd, x: new Float32Array(nd), z: new Float32Array(nd), L: new Float32Array(nd), a: new Float32Array(nd), h: new Float32Array(nd) };
    for (let i = 0, q = y0; i < n; i++, q += 9) { Y.x[i] = k.x + dv.getInt16(q, true) / 10; Y.z[i] = k.z + dv.getInt16(q + 2, true) / 10; Y.w[i] = dv.getUint8(q + 4) / 8; Y.d[i] = dv.getUint8(q + 5) / 8; Y.a[i] = dv.getInt16(q + 6, true) / 10000; const b = dv.getUint8(q + 8); Y.kat[i] = b & 7; Y.fl[i] = b >> 3; }
    for (let i = 0, q = d0; i < nd; i++, q += 7) { D.x[i] = k.x + dv.getInt16(q, true) / 10; D.z[i] = k.z + dv.getInt16(q + 2, true) / 10; D.L[i] = dv.getUint8(q + 4) / 8; D.a[i] = dv.getInt8(q + 5) / 127 * Math.PI; D.h[i] = dv.getUint8(q + 6) / 64; }
    return Object.assign({}, k, { Y, D, anit: k.anit.map((a) => ({ tur: a[0], x: a[1], z: a[2], w: a[3], d: a[4], h: a[5], a: a[6], lo: a[7], hi: a[8] })) });
  });
  const yapIz = new Map(), ekle = (x, z, v) => { const k = KEY(Math.floor(x / YG), Math.floor(z / YG)), l = yapIz.get(k); if (l) l.push(v); else yapIz.set(k, [v]); };
  kasabalar.forEach((k, ki) => { for (let i = 0; i < k.Y.n; i++) ekle(k.Y.x[i], k.Y.z[i], ki * 65536 + i); });
  function yapida(x, z, e = 0) {
    const i0 = Math.floor((x - 13) / YG), i1 = Math.floor((x + 13) / YG), j0 = Math.floor((z - 13) / YG), j1 = Math.floor((z + 13) / YG);
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const L = yapIz.get(KEY(i, j)); if (L) for (const v of L) { const Y = kasabalar[(v / 65536) | 0].Y, q = v & 65535, dx = x - Y.x[q], dz = z - Y.z[q]; if (dx * dx + dz * dz > 260) continue; const c = Math.cos(Y.a[q]), s = Math.sin(Y.a[q]); if (Math.abs(dx * c - dz * s) < Y.w[q] / 2 + e && Math.abs(dx * s + dz * c) < Y.d[q] / 2 + e) return true; } }
    for (const k of kasabalar) if (Math.abs(x - k.x) < k.r * 1.3 && Math.abs(z - k.z) < k.r * 1.3) for (const a of k.anit) { const dx = x - a.x, dz = z - a.z, c = Math.cos(a.a), s = Math.sin(a.a); if (Math.abs(dx * c - dz * s) < a.w / 2 + e + 1 && Math.abs(dx * s + dz * c) < a.d / 2 + e + 1) return true; }
    return false;
  }

  // ---- büyük kent: ~900 m'lik semtler (Voronoi hücreleri). Her semtin kendi ızgara yönü vardır; semtlerin sınırı bulvardır ----
  const kentler = geo.towns.filter((t) => t.bicem === 'kent'), SS = 880, semtler = new Map(), h2 = (i, j, k) => { let h = Math.imul(i, 374761393) + Math.imul(j, 668265263) + Math.imul(k, 1442695041); h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16; return (h >>> 0) / 4294967296; };
  const kentte = (x, z) => { let b = 0, u = false; for (const t of geo.towns) { const v = t.yog * Math.exp(-2 * ((x - t.x) * (x - t.x) + (z - t.z) * (z - t.z)) / (t.r * t.r)); if (v > b) { b = v; u = t.bicem === 'kent'; } } return u; };
  function semt(i, j) {
    const k = KEY(i, j); let s = semtler.get(k); if (s) return s; const x = (i + 0.18 + 0.64 * h2(i, j, 301)) * SS, z = (j + 0.18 + 0.64 * h2(i, j, 302)) * SS, e = 90, gx = geo.sd(x + e, z) - geo.sd(x - e, z), gz = geo.sd(x, z + e) - geo.sd(x, z - e), hx = geo.base(x + e, z) - geo.base(x - e, z), hz = geo.base(x, z + e) - geo.base(x, z - e), sl = Math.hypot(hx, hz) / (2 * e);
    const a = geo.sd(x, z) > -900 && Math.hypot(gx, gz) > 40 ? Math.atan2(gx, -gz) : sl > 0.06 ? Math.atan2(hx, -hz) : h2(i, j, 303) * Math.PI;      // kıyıda kıyıya, yamaçta yamaca, düzlükte rastgele
    s = { i, j, x, z, c: Math.cos(a), s: Math.sin(a), a, Pu: 58 + 22 * h2(i, j, 304), Pv: 46 + 9 * h2(i, j, 305), kat: 3.6 + 2.4 * h2(i, j, 306) }; semtler.set(k, s); return s;
  }
  // en yakın semt ve sınır bulvarına uzaklık (m)
  const SM = [null, 0];
  function semtBul(x, z) { const ci = Math.floor(x / SS), cj = Math.floor(z / SS); let a = null, da = 1e18; for (let j = cj - 1; j <= cj + 1; j++) for (let i = ci - 1; i <= ci + 1; i++) { const q = semt(i, j), d = (q.x - x) * (q.x - x) + (q.z - z) * (q.z - z); if (d < da) { da = d; a = q; } } let u = 1e9; for (let j = cj - 1; j <= cj + 1; j++) for (let i = ci - 1; i <= ci + 1; i++) { const q = semt(i, j); if (q === a) continue; const d = (q.x - x) * (q.x - x) + (q.z - z) * (q.z - z), v = (d - da) / (2 * Math.hypot(q.x - a.x, q.z - a.z)); if (v < u) u = v; } SM[0] = a; SM[1] = u; return SM; }
  // kıyı caddesinin cephesi plandan gelir: ada yapısı onunla çakışmasın
  const kiyiEv = (x, z, w, d, a) => { const c = Math.cos(a), s = Math.sin(a); for (const [i, j] of [[0, 0], [-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, 0.5], [0, 0.5], [0, -0.5]]) if (yapida(x + i * w * c + j * d * s, z - i * w * s + j * d * c, 0.5)) return true; return false; };
  // Adaların içi: uzun kenarlarda sırt sırta iki sıra bitişik apartman, ortada avlu. f(x, z, en, derinlik, yön, kat, tohum) her yapı için çağrılır.
  // kaba: çok uzak için her sıra tek kütle
  const YOL = 8.6, BUL = 10.5;
  function kentAda(x0, z0, x1, z1, kaba, f) {
    const i0 = Math.floor((x0 - SS) / SS), i1 = Math.floor((x1 + SS) / SS), j0 = Math.floor((z0 - SS) / SS), j1 = Math.floor((z1 + SS) / SS);
    for (let sj = j0; sj <= j1; sj++) for (let si = i0; si <= i1; si++) {
      const S = semt(si, sj); if (S.x < x0 - SS * 1.25 || S.x > x1 + SS * 1.25 || S.z < z0 - SS * 1.25 || S.z > z1 + SS * 1.25) continue; let u0 = 1e9, u1 = -1e9, v0 = 1e9, v1 = -1e9; for (const [px, pz] of [[x0, z0], [x1, z0], [x1, z1], [x0, z1]]) { const dx = px - S.x, dz = pz - S.z, u = dx * S.c + dz * S.s, v = -dx * S.s + dz * S.c; u0 = Math.min(u0, u); u1 = Math.max(u1, u); v0 = Math.min(v0, v); v1 = Math.max(v1, v); }
      const R = SS * 1.1; u0 = Math.max(u0, -R); u1 = Math.min(u1, R); v0 = Math.max(v0, -R); v1 = Math.min(v1, R);
      for (let bj = Math.floor(v0 / S.Pv); bj * S.Pv < v1; bj++) for (let bi = Math.floor(u0 / S.Pu); bi * S.Pu < u1; bi++) {
        const bu = (bi + 0.5) * S.Pu, bv = (bj + 0.5) * S.Pv, cx = S.x + bu * S.c - bv * S.s, cz = S.z + bu * S.s + bv * S.c; if (cx < x0 - 50 || cx > x1 + 50 || cz < z0 - 50 || cz > z1 + 50) continue; if (semtBul(cx, cz)[0] !== S && SM[1] > 45) continue; const ub = geo.urban(cx, cz); if (ub < 0.07 || !gorunur(cx, cz)) continue; const hb = h2(bi * 7 + si * 131, bj * 5 + sj * 97, 310); if (hb < 0.045) continue;      // küçük park
        const Lu = S.Pu - YOL, Lv = S.Pv - YOL;
        for (const yn of [-1, 1]) {
          const dep = 12.4 + 2.2 * h2(bi, bj, 311 + yn), rv = bv + yn * (Lv - dep) / 2, yaw = -S.a + (yn > 0 ? 0 : Math.PI); let u = -Lu / 2, k = 0;      // yerel +z sokağa bakar
          while (u < Lu / 2 - 7) {
            const h = h2(bi * 31 + k + si * 17, bj * 13 + yn + sj * 29, 312); let w = kaba ? Lu : 11.5 + 7.5 * h; if (!kaba && Lu / 2 - u - w < 8) w = Lu / 2 - u; const m = u + w / 2; u += w; k++; const x = S.x + (bu + m) * S.c - rv * S.s, z = S.z + (bu + m) * S.s + rv * S.c; if (x < x0 || x >= x1 || z < z0 || z >= z1) continue;
            if (!gorunur(x, z) || (geo.sd(x, z) > -90 && kiyiEv(x, z, w, dep, yaw))) continue; const hh = h2(Math.round(x * 3), Math.round(z * 3), 313); if (hh > geo.urban(x, z) * 2.1 + 0.10) continue; if (geo.sd(x, z) > -(dep / 2 + 7) || !kentte(x, z)) continue; if (semtBul(x, z)[0] !== S || SM[1] < BUL + 6) continue; if (yolUz(x, z) < Math.min(7.8, dep * 0.5 + 1.2)) continue;
            const kt = Math.round(clamp(S.kat + (h2(Math.round(x), Math.round(z), 314) - 0.5) * 2.6 - (ub < 0.35 ? 1.4 : 0), 2, 8)); f(x, z, w, dep, yaw, kt, hh);
          }
        }
      }
    }
  }
  // sokak ve bulvarların orta çizgileri: f(ax, az, bx, bz, yarı genişlik)
  function kentYol(x0, z0, x1, z1, f) {
    const i0 = Math.floor((x0 - SS) / SS), i1 = Math.floor((x1 + SS) / SS), j0 = Math.floor((z0 - SS) / SS), j1 = Math.floor((z1 + SS) / SS);
    for (let sj = j0; sj <= j1; sj++) for (let si = i0; si <= i1; si++) {
      const S = semt(si, sj), R = SS * 1.05, nu = Math.ceil(R / S.Pu), nv = Math.ceil(R / S.Pv);
      const ciz = (u0, v0, u1, v1) => { const ax = S.x + u0 * S.c - v0 * S.s, az = S.z + u0 * S.s + v0 * S.c, bx = S.x + u1 * S.c - v1 * S.s, bz = S.z + u1 * S.s + v1 * S.c, mx = (ax + bx) / 2, mz = (az + bz) / 2; if (mx < x0 || mx > x1 || mz < z0 || mz > z1 || geo.urban(mx, mz) < 0.06 || geo.sd(mx, mz) > -14 || !kentte(mx, mz) || semtBul(mx, mz)[0] !== S) return; f(ax, az, bx, bz, 3.5); };
      for (let b = -nv; b <= nv; b++) for (let a = -nu; a <= nu; a++) { ciz(a * S.Pu, b * S.Pv, (a + 1) * S.Pu, b * S.Pv); ciz(a * S.Pu, b * S.Pv, a * S.Pu, (b + 1) * S.Pv); }
      for (const [di, dj] of [[1, 0], [0, 1], [1, 1], [1, -1]]) { const Q = semt(si + di, sj + dj), mx = (S.x + Q.x) / 2, mz = (S.z + Q.z) / 2, tx = -(Q.z - S.z), tz = Q.x - S.x, L = Math.hypot(tx, tz); let p = null; for (let t = -720; t <= 720; t += 24) { const x = mx + tx / L * t, z = mz + tz / L * t, B = semtBul(x, z), ic = B[1] < 1.5 && (B[0] === S || B[0] === Q) && x > x0 && x < x1 && z > z0 && z < z1 && geo.urban(x, z) > 0.06 && geo.sd(x, z) < -20 && kentte(x, z); if (ic && p) f(p[0], p[1], x, z, 7.2); p = ic ? [x, z] : null; } }
    }
  }
  // zemin: 0 boş (bahçe, avlu), 1 yapı, 2 yol, 3 yol kenarı (kaldırım, rıhtım). Ağaç ve çalı dikimi sorar.
  function zemin(x, z) {
    const d = yolUz(x, z); if (d < 0.35) return sonYol >= 0 && yollar[sonYol].sahil && d > -1.6 ? 3 : 2; if (yapida(x, z, 0.9)) return 1; if (d < 2.2) return 3;
    if (kentte(x, z) && geo.urban(x, z) > 0.07) { const B = semtBul(x, z), S = B[0]; if (B[1] < 7.6) return 2; if (B[1] < BUL) return 3; const dx = x - S.x, dz = z - S.z, u = dx * S.c + dz * S.s, v = -dx * S.s + dz * S.c, fu = Math.abs(u / S.Pu - Math.round(u / S.Pu)) * S.Pu, fv = Math.abs(v / S.Pv - Math.round(v / S.Pv)) * S.Pv; if (Math.min(fu, fv) < 3.8) return 2; if (Math.min(fu, fv) < YOL / 2) return 3; if (fv < YOL / 2 + 14.8) return 1; }
    return 0;
  }
  return { gorunur, yollar, seg, segY, kasabalar, yolUz, yapida, zemin, kentte, kentAda, kentYol, get sonYol() { return sonYol; } };
}
