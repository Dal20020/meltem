// Gövde, kıç aynası ve güverte ağları. Her teknenin yapım biçimi ayrıdır (look.govde):
//   duz      : yuvarlak kesitli kalıp gövde
//   kose     : modern polyester gövde; kıçtan başa doğru sönen sintine köşesi (chine) { y0, y1, s1, e }
//   bindirme : ahşap bindirme kaplama; her tahta alttakinin üstüne biner { n, t0, e }
//   kontra   : düz levhalardan yapılmış gövde (kontrplak, alüminyum); köşeler kesit üstündeki t noktalarındadır { t: [...] }
//   egim     : kıç aynasının eğimi (+ alt tarafı geride, − alt tarafı önde)
// Dik doğrultular yüzeyin türevinden hesaplanır: köşeler keskin, aralar pürüzsüz kalır.
import { THREE, lerp, smoothstep, clamp } from './lib.js';
import { zOfS, sheerY, keelY, sectionPoint, sectionN } from './hull.js';
import { deckY, satirlar, sutunlar } from './guverte.js';

let EG = 0;
// kıç ucunda boy ekseni: eğimli aynada alt taraf üsttekinden geride ya da öndedir
export const zK = (s, y) => zOfS(s) + (s < 0.10 && EG ? EG * clamp(1 - y / sheerY(0), 0, 1.4) * (1 - s / 0.10) * (1 - s / 0.10) : 0);

const _p = [0, 0], _q = [0, 0], _r = [0, 0];
const tOfY = (s, y) => { const e = 2 / sectionN(s), yk = keelY(s), yn = clamp((y - yk) / (sheerY(s) - yk), 0.02, 1); return Math.acos(Math.pow(1 - yn, 1 / e)) * 2 / Math.PI; };
// kesit eğrisinin t noktasındaki dışa dik doğrultusu
function kesitDik(s, t, n) { sectionPoint(s, Math.max(0, t - 0.004), _q); sectionPoint(s, Math.min(1, t + 0.004), _r); const dx = _r[0] - _q[0], dy = _r[1] - _q[1], l = Math.hypot(dx, dy) || 1; n[0] = dy / l; n[1] = -dx / l; return n; }

// yapım biçimine göre dilimler: [satır sayısı, F(s, q, out)]; q dilim içinde alttan üste 0..1
export function dilimler(G) {
  const tip = G.tip || 'duz', L = [], n = [0, 0];
  if (tip === 'kose') {
    const { y0 = 0.30, y1 = 0.52, s1 = 0.75, e = 0.035 } = G, yc = (s) => lerp(y0, y1, Math.pow(Math.min(1, s / s1), 2)), ek = (s) => e * smoothstep(s1, s1 * 0.55, s);
    L.push([14, (s, q, o) => sectionPoint(s, q * tOfY(s, yc(s)), o)]);
    L.push([1, (s, q, o) => { sectionPoint(s, tOfY(s, yc(s)), o); o[0] += ek(s) * q; o[1] += 0.006 * q; return o; }]);
    L.push([11, (s, q, o) => { const tc = tOfY(s, yc(s)); sectionPoint(s, lerp(tc, 1, q), o); o[0] += ek(s) * Math.pow(1 - q, 0.8); o[1] += 0.006 * (1 - q); return o; }]);
  } else if (tip === 'bindirme') {
    const { n: N = 9, t0 = 0.26, e = 0.020 } = G, ek = (s) => e * smoothstep(0.985, 0.93, s), at = (s, t, k, o) => { sectionPoint(s, t, o); kesitDik(s, Math.min(t, 0.985), n); o[0] += n[0] * k; o[1] += n[1] * k; return o; };
    L.push([8, (s, q, o) => sectionPoint(s, q * t0, o)]);
    for (let k = 0; k < N; k++) { const a = lerp(t0, 1, k / N), b = lerp(t0, 1, (k + 1) / N); L.push([1, (s, q, o) => at(s, a, ek(s) * lerp(k ? 0.12 : 0, 1, q), o)]); L.push([2, (s, q, o) => at(s, lerp(a, b, q), ek(s) * lerp(1, k === N - 1 ? 0 : 0.12, q), o)]); }
  } else if (tip === 'kontra') {
    const B = [0, ...(G.t || [0.40, 0.70]), 1], sehim = (s, a, b) => { sectionPoint(s, a, _q); sectionPoint(s, b, _r); const x0 = _q[0], y0 = _q[1], dx = _r[0] - x0, dy = _r[1] - y0, l = Math.hypot(dx, dy) || 1; sectionPoint(s, (a + b) / 2, _q); return ((_q[0] - x0) * dy - (_q[1] - y0) * dx) / l; };
    const kos = (s, k, o) => { sectionPoint(s, B[k], o); if (k > 0 && k < B.length - 1) { const d = 0.30 * (Math.max(0, sehim(s, B[k - 1], B[k])) + Math.max(0, sehim(s, B[k], B[k + 1]))); kesitDik(s, B[k], n); o[0] += n[0] * d; o[1] += n[1] * d; } return o; };
    for (let k = 0; k < B.length - 1; k++) L.push([4, (s, q, o) => { const a = [0, 0], b = [0, 0]; kos(s, k, a); kos(s, k + 1, b); o[0] = lerp(a[0], b[0], q); o[1] = lerp(a[1], b[1], q); return o; }]);
  } else L.push([22, (s, q, o) => sectionPoint(s, q, o)]);
  return L;
}

function istasyonlar() { const S = new Set([0, 0.004, 0.009, 0.9935, 0.9975, 0.9995]); for (let i = 0; i < 64; i++) S.add(i / 64); return [...S].sort((a, b) => a - b); }

export function buildHull(G = {}) {
  EG = G.egim || 0; const S = istasyonlar(), D = dilimler(G), pos = [], nor = [], uv = [], idx = [], o = [0, 0], a = [0, 0], b = [0, 0];
  for (let side = 0; side < 2; side++) for (const [N, F] of D) {
    const sg = side ? -1 : 1, base = pos.length / 3;
    for (const s of S) for (let j = 0; j <= N; j++) {
      const q = j / N; F(s, q, o); const x = o[0], y = o[1];
      // dik doğrultu: dilimin kendi türevleri (köşede tek yanlı)
      const q0 = Math.max(0, q - 0.02), q1 = Math.min(1, q + 0.02); F(s, q0, a); F(s, q1, b); const qx = b[0] - a[0], qy = b[1] - a[1], qz = zK(s, b[1]) - zK(s, a[1]);
      const s0 = Math.max(0, s - 0.002), s1 = Math.min(0.9995, s + 0.002); F(s0, q, a); F(s1, q, b); const tx = b[0] - a[0], ty = b[1] - a[1], tz = zK(s1, b[1]) - zK(s0, a[1]);
      let nx = qy * tz - qz * ty, ny = qz * tx - qx * tz, nz = qx * ty - qy * tx; const l = Math.hypot(nx, ny, nz) || 1; nx /= -l; ny /= -l; nz /= -l;
      pos.push(sg * x, y, zK(s, y)); nor.push(sg * nx, ny, nz); uv.push(side ? 0.5 + 0.5 * (1 - s) : 0.5 * s, (y + 0.6) / 1.75);
    }
    for (let i = 0; i < S.length - 1; i++) for (let j = 0; j < N; j++) { const p = base + i * (N + 1) + j, r = p + N + 1; if (side) idx.push(p, p + 1, r, r, p + 1, r + 1); else idx.push(p, r, p + 1, p + 1, r, r + 1); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); return g;
}

// kıç aynası: gövde kesiti ile güverte kesiti arasındaki yüzey (açık kıçta havuzluk tabanına, basamaklı kıçta basamağa kadar)
export function buildTransom(G = {}) {
  const D = dilimler(G), o = [0, 0], alt = [], P = []; for (const [N, F] of D) for (let j = 0; j <= N; j++) { F(0, j / N, o); if (!alt.length || Math.hypot(o[0] - alt[alt.length - 1][0], o[1] - alt[alt.length - 1][1]) > 1e-4) alt.push([o[0], o[1]]); }
  for (const p of alt) P.push(new THREE.Vector2(p[0], p[1]));                                  // sancak: omurgadan küpeşteye
  const X = sutunlar(0.0005).filter((x, i, A) => i === 0 || A[i - 1] - x > 1e-4), kenar = alt[alt.length - 1][0]; for (const x of X) if (x < kenar - 1e-3) P.push(new THREE.Vector2(x, deckY(0.0005, x)));
  for (const x of X.slice().reverse()) if (x > 1e-4 && x < kenar - 1e-3) P.push(new THREE.Vector2(-x, deckY(0.0005, x)));
  for (let i = alt.length - 1; i > 0; i--) P.push(new THREE.Vector2(-alt[i][0], alt[i][1]));
  const F = THREE.ShapeUtils.triangulateShape(P, []), pos = [], uv = [], idx = []; for (const p of P) { pos.push(p.x, p.y, zK(0, p.y) + 0.0005); uv.push(p.x / 2.54 + 0.5, (p.y + 0.6) / 1.75); }
  for (const f of F) { const [i, j, k] = f, c = (P[j].x - P[i].x) * (P[k].y - P[i].y) - (P[j].y - P[i].y) * (P[k].x - P[i].x); if (c > 0) idx.push(i, j, k); else idx.push(i, k, j); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
}

// güverte: kabartıların kenarları ızgara çizgilerine oturur, böylece duvarlar temiz çıkar
export function buildDeck() {
  const S = satirlar(), H = sutunlar(0.3).length, NC = H * 2 - 1, pos = [], uv = [], idx = [];
  for (const s of S) { const X = sutunlar(s); for (let c = 0; c < NC; c++) { const h = c < H ? c : NC - 1 - c, x = (c < H ? 1 : -1) * X[h], y = deckY(s, x), z = zOfS(s), z1 = s < 0.001 ? zK(0, y) + 0.0006 : zK(s, y); pos.push(x, y, z1);      // ilk satır aynaya değer, arada çatlak kalmaz
     uv.push(x / 2.8 + 0.5, (z + 4.1) / 7.7); } }
  for (let i = 0; i < S.length - 1; i++) for (let c = 0; c < NC - 1; c++) { const a = i * NC + c, b = a + NC; idx.push(a, b, a + 1, b, b + 1, a + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
