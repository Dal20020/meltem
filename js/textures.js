// Prosedürel dokular ve normal haritaları. Hiçbir görsel dosya yok: hepsi burada hesaplanır.
import { THREE, mulberry32 } from './lib.js';
import { sheerY, sectionPoint } from './hull.js';

const fade = (t) => t * t * t * (t * (t * 6 - 15) + 10);
export function makePerm(seed) {
  const rng = mulberry32(seed), a = new Uint8Array(256), p = new Uint8Array(512);
  for (let i = 0; i < 256; i++) a[i] = i;
  for (let i = 255; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); const t = a[i]; a[i] = a[j]; a[j] = t; }
  for (let i = 0; i < 512; i++) p[i] = a[i & 255];
  return p;
}
const mod = (a, n) => ((a % n) + n) % n;
function g2(h, x, y) { const an = h * 0.02454369; return Math.cos(an) * x + Math.sin(an) * y; }
// periyodik gradyan gürültüsü (döşenebilir)
export function pnoise2(x, y, per, p) {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
  const x0 = mod(xi, per) & 255, x1 = mod(xi + 1, per) & 255, y0 = mod(yi, per) & 255, y1 = mod(yi + 1, per) & 255;
  const u = fade(xf), v = fade(yf);
  const a = g2(p[p[x0] + y0], xf, yf), b = g2(p[p[x1] + y0], xf - 1, yf);
  const c = g2(p[p[x0] + y1], xf, yf - 1), d = g2(p[p[x1] + y1], xf - 1, yf - 1);
  return (a + (b - a) * u) + ((c + (d - c) * u) - (a + (b - a) * u)) * v;
}
export function fbm2(x, y, per, oct, p) {
  let s = 0, a = 0.5, f = 1, n = 0;
  for (let o = 0; o < oct; o++) { s += a * pnoise2(x * f, y * f, per * f, p); n += a; a *= 0.5; f *= 2; }
  return s / n;
}
function g3(h, x, y, z) {
  switch (h & 15) {
    case 0: return x + y; case 1: return -x + y; case 2: return x - y; case 3: return -x - y;
    case 4: return x + z; case 5: return -x + z; case 6: return x - z; case 7: return -x - z;
    case 8: return y + z; case 9: return -y + z; case 10: return y - z; case 11: return -y - z;
    case 12: return y + x; case 13: return -y + z; case 14: return y - x; default: return -y - z;
  }
}
function pnoise3(x, y, z, per, p) {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z), xf = x - xi, yf = y - yi, zf = z - zi;
  const x0 = mod(xi, per), x1 = mod(xi + 1, per), y0 = mod(yi, per), y1 = mod(yi + 1, per), z0 = mod(zi, per), z1 = mod(zi + 1, per);
  const u = fade(xf), v = fade(yf), w = fade(zf);
  const h = (a, b, c) => p[p[p[a & 255] + (b & 255)] + (c & 255)];
  const l = (a, b, t) => a + (b - a) * t;
  return l(l(l(g3(h(x0, y0, z0), xf, yf, zf), g3(h(x1, y0, z0), xf - 1, yf, zf), u),
             l(g3(h(x0, y1, z0), xf, yf - 1, zf), g3(h(x1, y1, z0), xf - 1, yf - 1, zf), u), v),
           l(l(g3(h(x0, y0, z1), xf, yf, zf - 1), g3(h(x1, y0, z1), xf - 1, yf, zf - 1), u),
             l(g3(h(x0, y1, z1), xf, yf - 1, zf - 1), g3(h(x1, y1, z1), xf - 1, yf - 1, zf - 1), u), v), w);
}
// döşenebilir hücresel (Worley) gürültü: en yakın nokta uzaklığı
function worley(size, cells, seed) {
  const rng = mulberry32(seed), px = new Float32Array(cells * cells), py = new Float32Array(cells * cells);
  for (let i = 0; i < cells * cells; i++) { px[i] = rng(); py[i] = rng(); }
  const out = new Float32Array(size * size);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const fx = x / size * cells, fy = y / size * cells, cx = Math.floor(fx), cy = Math.floor(fy);
    let best = 9;
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
      const ix = mod(cx + i, cells), iy = mod(cy + j, cells), k = iy * cells + ix;
      const dx = cx + i + px[k] - fx, dy = cy + j + py[k] - fy, d = dx * dx + dy * dy;
      if (d < best) best = d;
    }
    out[y * size + x] = Math.sqrt(best);
  }
  return out;
}
function normalize01(a) {
  let lo = 1e9, hi = -1e9;
  for (let i = 0; i < a.length; i++) { if (a[i] < lo) lo = a[i]; if (a[i] > hi) hi = a[i]; }
  const k = 1 / Math.max(1e-6, hi - lo);
  for (let i = 0; i < a.length; i++) a[i] = (a[i] - lo) * k;
  return a;
}
function dataTex(data, w, h, opts = {}) {
  const t = new THREE.DataTexture(data, w, h, opts.format || THREE.RGBAFormat, THREE.UnsignedByteType);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = opts.noMip ? THREE.LinearFilter : THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = !opts.noMip;
  if (opts.aniso) t.anisotropy = opts.aniso;
  t.needsUpdate = true;
  return t;
}

// Genel gürültü dokusu: R/G/A farklı ölçekte fbm, B hücresel
export function makeNoiseTex() {
  const S = 256, d = new Uint8Array(S * S * 4);
  const p1 = makePerm(11), p2 = makePerm(23), p3 = makePerm(37);
  const r = new Float32Array(S * S), g = new Float32Array(S * S), a = new Float32Array(S * S);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const u = x / S, v = y / S, i = y * S + x;
    r[i] = fbm2(u * 4, v * 4, 4, 6, p1); g[i] = fbm2(u * 8, v * 8, 8, 5, p2); a[i] = fbm2(u * 16, v * 16, 16, 4, p3);
  }
  normalize01(r); normalize01(g); normalize01(a);
  const b = normalize01(worley(S, 14, 5));
  for (let i = 0; i < S * S; i++) { d[i * 4] = r[i] * 255; d[i * 4 + 1] = g[i] * 255; d[i * 4 + 2] = (1 - b[i]) * 255; d[i * 4 + 3] = a[i] * 255; }
  return dataTex(d, S, S);
}

// Sis için 3B gürültü hacmi
export function makeNoise3D() {
  const S = 40, d = new Uint8Array(S * S * S), p = makePerm(71), f = new Float32Array(S * S * S);
  let i = 0;
  for (let z = 0; z < S; z++) for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const u = x / S, v = y / S, w = z / S;
    f[i++] = pnoise3(u * 4, v * 4, w * 4, 4, p) * 0.55 + pnoise3(u * 8, v * 8, w * 8, 8, p) * 0.3 + pnoise3(u * 16, v * 16, w * 16, 16, p) * 0.15;
  }
  normalize01(f);
  for (i = 0; i < f.length; i++) d[i] = f[i] * 255;
  const t = new THREE.Data3DTexture(d, S, S, S);
  t.format = THREE.RedFormat; t.type = THREE.UnsignedByteType;
  t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping;
  t.minFilter = t.magFilter = THREE.LinearFilter;
  t.unpackAlignment = 1; t.needsUpdate = true;
  return t;
}

// Sağanak alanı: fizik (JS) ve su gölgelendiricisi aynı veriyi okur
export function makeGustField() {
  const S = 128, f = new Float32Array(S * S), p = makePerm(97);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) f[y * S + x] = pnoise2(x / S * 3, y / S * 3, 3, p) + 0.45 * pnoise2(x / S * 6 + 3.3, y / S * 6, 6, p);
  normalize01(f);
  const d = new Uint8Array(S * S * 4);
  for (let i = 0; i < S * S; i++) { const v = Math.round(f[i] * 255); f[i] = v / 255; d[i * 4] = d[i * 4 + 1] = d[i * 4 + 2] = v; d[i * 4 + 3] = 255; }
  const tex = dataTex(d, S, S, { noMip: true });
  function sample(u, v) {
    const x = u * S - 0.5, y = v * S - 0.5, xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi;
    const x0 = mod(xi, S), x1 = mod(xi + 1, S), y0 = mod(yi, S), y1 = mod(yi + 1, S);
    const a = f[y0 * S + x0], b = f[y0 * S + x1], c = f[y1 * S + x0], e = f[y1 * S + x1];
    return (a + (b - a) * fx) + ((c + (e - c) * fx) - (a + (b - a) * fx)) * fy;
  }
  return { tex, sample };
}

// Su yüzeyi için döşenebilir normal haritası: yönlü (rüzgâra dik sırtlı) çok oktavlı gürültü
export function makeWaterNormal() {
  const S = 256, p1 = makePerm(404), p2 = makePerm(405), h = new Float32Array(S * S);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const u = x / S, v = y / S;
    let a = 0, amp = 1, fx = 3, fy = 7, n = 0;
    for (let o = 0; o < 5; o++) {
      // her oktavda hafif farklı yön: sırtlar birbirini keser
      const w = 0.35 * pnoise2(u * 2 + o * 1.7, v * 2, 2, p2);
      a += amp * Math.abs(pnoise2(u * fx + w, v * fy + w * 0.5, o % 2 ? fy : fx, o % 2 ? p2 : p1) * 2) ; n += amp;
      amp *= 0.55; fx *= 2; fy *= 2;
    }
    h[y * S + x] = 1 - a / n;
  }
  normalize01(h);
  const d = new Uint8Array(S * S * 4);
  let mx = 1e-6; const gx = new Float32Array(S * S), gy = new Float32Array(S * S);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const i = y * S + x;
    gx[i] = h[y * S + mod(x + 1, S)] - h[y * S + mod(x - 1, S)]; gy[i] = h[mod(y + 1, S) * S + x] - h[mod(y - 1, S) * S + x];
    mx = Math.max(mx, Math.abs(gx[i]), Math.abs(gy[i]));
  }
  for (let i = 0; i < S * S; i++) { d[i * 4] = (gx[i] / mx * 0.5 + 0.5) * 255; d[i * 4 + 1] = (gy[i] / mx * 0.5 + 0.5) * 255; d[i * 4 + 2] = 255; d[i * 4 + 3] = h[i] * 255; }
  return dataTex(d, S, S, { aniso: 4 });
}

// Köpük dokusu: iki ölçekli kabarcık dantel + fbm
// hücre kenarına uzaklık (ikinci en yakın çekirdek - en yakın çekirdek): kenarda sıfır, hücre ortasında büyük. Döşenebilir.
function worleyEdge(size, cells, seed) {
  const rng = mulberry32(seed), px = new Float32Array(cells * cells), py = new Float32Array(cells * cells);
  for (let i = 0; i < cells * cells; i++) { px[i] = rng(); py[i] = rng(); }
  const out = new Float32Array(size * size);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const fx = x / size * cells, fy = y / size * cells, cx = Math.floor(fx), cy = Math.floor(fy);
    let f1 = 9, f2 = 9;
    for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) {
      const ix = mod(cx + i, cells), iy = mod(cy + j, cells), k = iy * cells + ix;
      const dx = cx + i + px[k] - fx, dy = cy + j + py[k] - fy, d = Math.sqrt(dx * dx + dy * dy);
      if (d < f1) { f2 = f1; f1 = d; } else if (d < f2) f2 = d;
    }
    out[y * size + x] = f2 - f1;
  }
  return out;
}
// değerleri sıralarına göre 0..1'e yayar: dokuda her değer eşit sıklıkta bulunur (eşik = örtülen alan oranı)
function equalize(a) {
  const idx = new Uint32Array(a.length); for (let i = 0; i < a.length; i++) idx[i] = i;
  idx.sort((p, q) => a[p] - a[q]);
  const out = new Float32Array(a.length); for (let r = 0; r < a.length; r++) out[idx[r]] = r / (a.length - 1);
  return out;
}
// Köpük dokusu: hücresel dantel. Değer hücre kenarlarında yüksek, ortalarında düşüktür; üç ölçek iç içedir. Gölgelendirici bunu
// köpük yoğunluğuyla eşikler: seyrek köpükte yalnız ince çizgiler, yoğunlaştıkça kalınlaşan bir ağ, en yoğunda küçük gözenekler kalır.
export function makeFoamTex() {
  const S = 256, p = makePerm(55), p2 = makePerm(56), d = new Uint8Array(S * S * 4), ch = [];
  for (const sd of [3, 71]) {
    const a = worleyEdge(S, 6, sd), b = worleyEdge(S, 14, sd + 5), c = worleyEdge(S, 33, sd + 10), f = new Float32Array(S * S);
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const i = y * S + x, u = x / S, v = y / S;
      // hücreleri düzensizleştir: örnekleme noktasını gürültüyle kaydır
      const wx = fbm2(u * 4 + sd, v * 4, 4, 3, p) * 22, wy = fbm2(u * 4 + 5.2, v * 4 + 1.3 + sd, 4, 3, p2) * 22;
      const j = mod(Math.round(y + wy), S) * S + mod(Math.round(x + wx), S), k = mod(Math.round(y + wy * 0.5), S) * S + mod(Math.round(x + wx * 0.5), S);
      f[i] = a[j] * 0.50 + b[k] * 0.32 + c[i] * 0.18 + (fbm2(u * 8, v * 8, 8, 3, p) * 0.5 + 0.5) * 0.10;
    }
    const e = equalize(f); for (let i = 0; i < S * S; i++) e[i] = 1 - e[i];
    ch.push(e);
  }
  for (let i = 0; i < S * S; i++) { d[i * 4] = ch[0][i] * 255; d[i * 4 + 1] = ch[1][i] * 255; d[i * 4 + 2] = 0; d[i * 4 + 3] = 255; }
  return dataTex(d, S, S, { aniso: 4 });
}

// ---------- tuval (canvas) tabanlı renk dokuları ----------
function canvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
const lerpS = (a, b, t) => a + (b - a) * t;
function colorTex(c, aniso = 8, repeat = false) {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = aniso;
  t.wrapS = t.wrapT = repeat ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  return t;
}
// yükseklik alanından normal haritası
export function heightToNormal(h, w, hgt, strength, repeat = true) {
  const d = new Uint8Array(w * hgt * 4);
  for (let y = 0; y < hgt; y++) for (let x = 0; x < w; x++) {
    const xl = repeat ? mod(x - 1, w) : Math.max(0, x - 1), xr = repeat ? mod(x + 1, w) : Math.min(w - 1, x + 1);
    const yu = repeat ? mod(y - 1, hgt) : Math.max(0, y - 1), yd = repeat ? mod(y + 1, hgt) : Math.min(hgt - 1, y + 1);
    let nx = (h[y * w + xl] - h[y * w + xr]) * strength, ny = (h[yu * w + x] - h[yd * w + x]) * strength;
    const l = 1 / Math.sqrt(nx * nx + ny * ny + 1), i = (y * w + x) * 4;
    d[i] = (nx * l * 0.5 + 0.5) * 255; d[i + 1] = (ny * l * 0.5 + 0.5) * 255; d[i + 2] = (l * 0.5 + 0.5) * 255; d[i + 3] = 255;
  }
  const t = dataTex(d, w, hgt, { aniso: 8 });
  if (!repeat) t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
  t.flipY = false;
  return t;
}
function canvasHeight(c) {
  const id = c.getContext('2d').getImageData(0, 0, c.width, c.height).data, h = new Float32Array(c.width * c.height);
  for (let i = 0; i < h.length; i++) h[i] = id[i * 4] / 255;
  return h;
}

// Her teknenin kendi borda çizimi: düz boya yerine o teknenin karakterini taşıyan çizgiler
function bordaDeseni(g, b, look, W, H, yOf) {
  const X = (s, sg) => sg ? W - 0.5 * W * s : 0.5 * W * s, yol = (sg, pts) => { g.beginPath(); pts.forEach(([s, m], i) => i ? g.lineTo(X(s, sg), yOf(m)) : g.moveTo(X(s, sg), yOf(m))); g.closePath(); g.fill(); }, rn = mulberry32(77);
  const kup = (d) => { const L = []; for (let i = 0; i <= 60; i++) L.push([i / 60, sheerY(i / 60) - d]); return L; };      // küpeşteye d kadar alttan koşut çizgi
  if (b.metal) {
    // çıplak alüminyum: fırça izi, levha ekleri ve kaynak dikişleri, dövülmüş yüzeyin ton farkı
    for (let i = 0; i < 5200; i++) { const v = rn() < 0.5 ? 255 : 60; g.fillStyle = `rgba(${v},${v},${v + 4 > 255 ? 255 : v + 4},${0.015 + rn() * 0.035})`; g.fillRect(rn() * W, yOf(0.16 + rn() * 0.95), 14 + rn() * 90, 0.6 + rn() * 0.8); }
    for (const sg of [0, 1]) { for (const s of [0.11, 0.235, 0.36, 0.485, 0.61, 0.735, 0.85]) { const x = X(s, sg); g.fillStyle = 'rgba(70,74,78,0.35)'; g.fillRect(x - 0.8, 0, 1.6, H); g.fillStyle = 'rgba(255,255,255,0.35)'; g.fillRect(x + 0.9, 0, 0.7, H); for (let y = 0; y < H; y += 2.2) { g.fillStyle = `rgba(235,238,240,${0.10 + rn() * 0.18})`; g.fillRect(x - 1.6, y, 3.2, 1.0); } }
      for (let i = 0; i < 9; i++) { g.fillStyle = `rgba(${rn() < 0.5 ? '90,96,102' : '220,224,228'},0.10)`; const s0 = Math.floor(rn() * 8) * 0.125; g.fillRect(Math.min(X(s0, sg), X(s0 + 0.125, sg)), yOf(0.9), 0.0625 * W, yOf(0.35) - yOf(0.9)); } }
    g.fillStyle = 'rgba(60,64,68,0.30)'; g.fillRect(0, yOf(0.415), W, 1.4);
  }
  // bindirme kaplama: her tahtanın alt kenarında gölge çizgisi, üstünde ince ışık
  if (b.tahta) { const { n: N, t0 } = b.tahta, q = [0, 0]; for (const sg of [0, 1]) for (let k = 0; k < N; k++) { const t = t0 + (1 - t0) * k / N; for (const [dy, renk, en] of [[-0.006, 'rgba(0,0,0,0.42)', 1.7], [0.008, 'rgba(255,255,255,0.07)', 1.2]]) { g.strokeStyle = renk; g.lineWidth = en; g.beginPath(); for (let i = 1; i < 60; i++) { sectionPoint(i / 60, t, q); if (i === 1) g.moveTo(X(i / 60, sg), yOf(q[1] + dy)); else g.lineTo(X(i / 60, sg), yOf(q[1] + dy)); } g.stroke(); } } }
  for (const sg of [0, 1]) {
    for (const d of b.alan || []) { g.fillStyle = d.renk; yol(sg, d.p); }                    // çokgen boya alanları [s, yükseklik]
    if (b.kusak) { g.fillStyle = b.kusak.renk; yol(sg, [...kup(-0.2), ...kup(b.kusak.h).reverse()]); }
    for (const a of [].concat(b.altin || [])) {
      const L = kup(a.d).filter((q) => q[0] >= (a.s0 || 0.02) && q[0] <= (a.s1 || 0.955)); g.strokeStyle = a.renk; g.lineWidth = a.en || 1.6; g.lineJoin = 'round'; g.beginPath(); L.forEach((q, i) => i ? g.lineTo(X(q[0], sg), yOf(q[1])) : g.moveTo(X(q[0], sg), yOf(q[1]))); g.stroke();
      const e = L[L.length - 1], x = X(e[0], sg), y = yOf(e[1]), k = sg ? -1 : 1; g.fillStyle = a.renk;
      if (a.uc === 'ok') { g.beginPath(); g.moveTo(x + k * 15, y); g.lineTo(x - k * 2, y - 4.6); g.quadraticCurveTo(x + k * 3, y, x - k * 2, y + 4.6); g.fill(); }
      if (a.uc === 'yildiz') { g.beginPath(); for (let i = 0; i < 10; i++) { const r = i & 1 ? 3.4 : 8.4, t = -Math.PI / 2 + i * Math.PI / 5; g.lineTo(x + k * 13 + Math.cos(t) * r, y + Math.sin(t) * r); } g.closePath(); g.fill(); }
      if (a.uc === 'sarmal') { g.lineWidth = 1.5; g.beginPath(); for (let i = 0; i <= 44; i++) { const t = i / 44 * 4.6 * Math.PI, r = 9.5 * (1 - i / 48); g.lineTo(x + k * (9 + Math.sin(t) * r), y - Math.cos(t) * r + 9.5 - 9.5 * (i / 48) - 0.0); } g.stroke(); g.beginPath(); g.moveTo(x - k * 26, y); g.quadraticCurveTo(x - k * 12, y - 11, x + k * 3, y - 9); g.stroke(); }
    }
  }
}

// Borda: u boyunca tekne boyu (sol yarı sancak, sağ yarı iskele), v yükseklik (-0.6 .. 1.15 m)
// look: { hull, foul, stripe, line, ink, hullWin } — borda boyası, zehirli boya, su hattı şeridi, ince çizgi, ad rengi, borda penceresi
// boya: tekneye özgü borda tasarımı. kusak: küpeşte altındaki renkli tahta { h, renk } · altin: küpeşteye koşut ince süs çizgisi { d, renk, uc }
// desen: spor boyası · metal: çıplak alüminyum · yazi: { u, y, boy, renk, font, ara } ad yazısı
export function makeHullTex(name, look = {}) {
  const W = 2048, H = 256, c = canvas(W * 2, H * 2), g = c.getContext('2d'); g.scale(2, 2);      // renk haritası iki kat ince: ad ve çizgiler yakından da keskin
  const boya = look.boya || {};
  const yOf = (m) => H - ((m + 0.6) / 1.75) * H;       // metre -> piksel (v yukarı)
  const rng = mulberry32(9);
  const hullCol = look.hull || '#f2f1ec', lum = (() => { const v = parseInt(hullCol.slice(1), 16); return (0.3 * (v >> 16 & 255) + 0.59 * (v >> 8 & 255) + 0.11 * (v & 255)) / 255; })(), darkHull = lum < 0.5;
  g.fillStyle = hullCol; g.fillRect(0, 0, W, H);                         // jelkot
  g.fillStyle = look.foul || '#7a1d1d'; g.fillRect(0, yOf(0.035), W, H - yOf(0.035)); // zehirli boya (karina)
  g.fillStyle = look.stripe || '#14294a'; g.fillRect(0, yOf(0.135), W, yOf(0.035) - yOf(0.135)); // su hattı şeridi
  g.fillStyle = look.line || '#b8892f'; g.fillRect(0, yOf(0.155), W, 2);
  if (darkHull && !look.boya) { g.fillStyle = look.line || '#c9a24a'; g.fillRect(0, yOf(0.74), W, 2); }      // koyu bordada küpeşte altı süs çizgisi
  if (look.boya) bordaDeseni(g, look.govde && look.govde.tip === 'bindirme' ? { ...boya, tahta: look.govde } : boya, look, W, H, yOf);
  // hafif kir ve akıntı izleri
  for (let i = 0; i < 260; i++) {
    const x = rng() * W, y0 = yOf(0.2 + rng() * 0.5), len = 8 + rng() * 40;
    g.fillStyle = darkHull ? `rgba(214,218,220,${0.02 + rng() * 0.04})` : `rgba(90,96,100,${0.015 + rng() * 0.03})`; g.fillRect(x, y0, 1 + rng() * 2, len);
  }
  for (let i = 0; i < 1400; i++) {
    g.fillStyle = `rgba(${rng() < 0.5 ? '50,70,60' : '120,50,40'},${0.03 + rng() * 0.07})`; g.beginPath();
    g.ellipse(rng() * W, yOf(0.01 - rng() * 0.5), 1.5 + rng() * 4, 1 + rng() * 3, 0, 0, 7); g.fill();
  }
  // tekne adı: iki bordada da düz okunur; yeri, yazı biçimi ve boyu tekneye göre
  { const Y = { u: 0.085, y: 0.52, boy: 34, font: 'italic 700 {b}px Georgia, "Times New Roman", serif', ara: 0, en: 1, ...(boya.yazi || {}) };
    g.font = Y.font.replace('{b}', Y.boy); g.textBaseline = 'middle'; g.fillStyle = Y.renk || look.ink || '#14294a'; if (Y.ara && 'letterSpacing' in g) g.letterSpacing = Y.ara + 'px';
    for (const sg of [0, 1]) { g.save(); g.translate(sg ? W - W * 0.5 * Y.u : W * 0.5 * Y.u, yOf(Y.y)); g.scale(Y.en, 1); g.textAlign = sg ? 'right' : 'left'; g.fillText(name, 0, 0); g.restore(); }
    if ('letterSpacing' in g) g.letterSpacing = '0px'; }

  // ---- yıpranma: birkaç sezon denizde kalmış tekne. Pürüzlülük (rc) ve yükseklik (hc) haritaları da aynı izleri taşır:
  // çizik ve sürtünme yerleri mat kalır, yansıma orada bozulur. Baş x = W/2'de, kıçlar iki uçta.
  const rc = canvas(W, H), rg = rc.getContext('2d'), hc = canvas(W, H), hg = hc.getContext('2d'), rw = mulberry32(21), pn = makePerm(53);
  rg.fillStyle = boya.metal ? 'rgb(0,118,0)' : boya.mat ? 'rgb(0,132,0)' : 'rgb(0,71,0)'; rg.fillRect(0, 0, W, H);                  // G: pürüzlülük 0,28 (jelkot); fırçalı alüminyum ve mat boya daha pürüzlü
  rg.fillStyle = 'rgb(0,190,0)'; rg.fillRect(0, yOf(0.035), W, H);        // zehirli boya mat
  // kalıp izi: bordanın yansımasını hafifçe dalgalandıran geniş kabarıklıklar
  { const ST = 8, GW = W / ST + 2, GH = H / ST + 2, gm = new Float32Array(GW * GH);          // geniş kabarıklık: 8 piksellik ızgaradan okunur
    for (let j = 0; j < GH; j++) for (let i = 0; i < GW; i++) gm[j * GW + i] = 128 + 46 * fbm2(i * ST / W * 16, j * ST / H * 2, 16, 3, pn);
    const id = hg.createImageData(W, H);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const gi = x / ST, gj = y / ST, i0 = gi | 0, j0 = gj | 0, fu = gi - i0, fv = gj - j0, q = j0 * GW + i0;
      const v = (gm[q] * (1 - fu) + gm[q + 1] * fu) * (1 - fv) + (gm[q + GW] * (1 - fu) + gm[q + GW + 1] * fu) * fv; const i = (y * W + x) * 4; id.data[i] = id.data[i + 1] = id.data[i + 2] = v; id.data[i + 3] = 255; }
    hg.putImageData(id, 0, 0); }
  const both = (fn) => { fn(g, 1); fn(rg, 2); fn(hg, 3); }, yip = look.yipranma === undefined ? 1 : look.yipranma;      // yip: ne kadar kullanılmış (0 yeni .. 1 birkaç sezon)
  // 1) güverte kenarından inen akıntı izleri (yağmur kiri): küpeşte dibinden aşağı, solarak; kenarı yumuşak, yolu hafif kıvrık
  for (let i = 0; i < 150; i++) {
    const x = rw() * W, y0 = yOf(1.04 - rw() * 0.1), len = (0.15 + rw() * 0.6) / 1.75 * H, wd = 0.8 + rw() * 2.6, a = 0.05 + rw() * 0.14, kv = (rw() - 0.5) * 3;
    const sc = darkHull ? '216,220,222' : '66,70,68';      // koyu bordada tuz izi açık renk kalır
    const gr = g.createLinearGradient(0, y0, 0, y0 + len); gr.addColorStop(0, `rgba(${sc},${a * 0.42 * (darkHull ? 0.7 : 1)})`); gr.addColorStop(1, `rgba(${sc},0)`);
    g.strokeStyle = gr; g.lineCap = 'round'; for (const q of [1.7, 1, 0.45]) { g.lineWidth = wd * q; g.beginPath(); g.moveTo(x, y0); g.quadraticCurveTo(x + kv, y0 + len * 0.5, x + kv * 0.4, y0 + len); g.stroke(); }
  }
  // 2) pas akıntıları: çarmıh landalarının, baş ve kıç donanımının altında (alüminyum paslanmaz)
  if (!boya.metal) for (const half of [-1, 1]) for (const uu of [0.03, 0.40, 0.45, 0.50, 0.96]) {
    const x = W / 2 + half * uu * W / 2 + (rw() - 0.5) * 10, y0 = yOf(1.02), len = (0.18 + rw() * 0.4) / 1.75 * H;
    const gr = g.createLinearGradient(0, y0, 0, y0 + len); gr.addColorStop(0, `rgba(150,82,28,${0.22 + rw() * 0.2})`); gr.addColorStop(1, 'rgba(150,82,28,0)');
    g.fillStyle = gr; g.fillRect(x, y0, 2 + rw() * 2.5, len);
  }
  // 3) su hattı kiri: şeridin üstünde sarı kahverengi iz, başta "bıyık"; zehirli boyanın üst kenarında yosun
  for (let i = 0; i < 5200; i++) {
    const x = rw() * W, bow = Math.exp(-Math.pow((x - W / 2) / (W * 0.09), 2)), m = 0.16 + Math.pow(rw(), 2.2) * (0.14 + 0.34 * bow);
    g.fillStyle = `rgba(150,128,70,${0.022 + 0.03 * rw() + 0.03 * bow})`; g.beginPath(); g.ellipse(x, yOf(m), 3 + rw() * 9, 1 + rw() * 2.5, 0, 0, 7); g.fill();
  }
  // yosun: su hattında sık, yukarı seyrelen ince tüyler ve aralarında yumuşak yeşil lekeler; öbek öbek
  { const ob = Array.from({ length: 26 }, () => [rw() * W, 20 + rw() * 90]), yer = () => { const [x, r] = ob[(rw() * ob.length) | 0]; return rw() < 0.45 ? rw() * W : x + (rw() + rw() + rw() - 1.5) * r; };
    for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(${rw() < 0.7 ? '58,88,50' : '104,106,66'},${0.03 + rw() * 0.05})`; g.beginPath(); g.ellipse(yer(), yOf(0.13 - rw() * 0.16), 1.5 + rw() * 7, 0.8 + rw() * 2.2, 0, 0, 7); g.fill(); }
    for (let i = 0; i < 3200; i++) { const x = yer(), y = yOf(0.012 + rw() * rw() * 0.10), h = 1.2 + rw() * rw() * 7; g.strokeStyle = `rgba(${rw() < 0.75 ? '44,76,40' : '92,98,56'},${0.06 + rw() * 0.13})`; g.lineWidth = 0.3 + rw() * 0.5; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + (rw() - 0.5) * 1.6, y + h * 0.5, x + (rw() - 0.5) * 2.6, y + h); g.stroke(); } }
  // zehirli boya: solmuş yamalar, eski katın mavisi, kekamoz
  for (let i = 0; i < 90; i++) { g.fillStyle = `rgba(${rw() < 0.6 ? '170,96,88' : '40,60,110'},${0.05 + rw() * 0.08})`; g.beginPath(); g.ellipse(rw() * W, yOf(-0.05 - rw() * 0.5), 6 + rw() * 40, 3 + rw() * 10, 0, 0, 7); g.fill(); }
  for (let i = 0; i < 700; i++) { g.fillStyle = `rgba(214,210,196,${0.25 + rw() * 0.4})`; g.fillRect(rw() * W, yOf(-0.02 - rw() * 0.55), 1 + rw() * 1.6, 1 + rw() * 1.6); }
  // 4) çizikler: kıl inceliğinde, iki ucu silinerek biter. İskeleye ya da başka tekneye sürtünen yerde birkaçı birden, yan yana; başta
  // zincir ve demirden dikine. Kirli çizik koyu, taze çizik açık ve mat.
  const cizik = (x, y, len, ang, wd, dark, a) => {
    const x1 = x + Math.cos(ang) * len, y1 = y + Math.sin(ang) * len, ko = dark && !darkHull ? '58,60,64' : darkHull ? '196,202,206' : '255,255,255', eg = (rw() - 0.5) * len * 0.06;
    both((cx, k) => {
      cx.lineCap = 'butt'; cx.lineWidth = k === 1 ? wd : wd + 0.5; const c0 = k === 1 ? ko : k === 2 ? '0,205,0' : '60,60,60', al = k === 1 ? a : k === 2 ? 0.55 : 0.30;
      const gr = cx.createLinearGradient(x, y, x1, y1); gr.addColorStop(0, `rgba(${c0},0)`); gr.addColorStop(0.18 + 0.2 * rw(), `rgba(${c0},${al})`); gr.addColorStop(0.6 + 0.2 * rw(), `rgba(${c0},${al * 0.8})`); gr.addColorStop(1, `rgba(${c0},0)`); cx.strokeStyle = gr;
      cx.beginPath(); cx.moveTo(x, y); cx.quadraticCurveTo((x + x1) / 2 - Math.sin(ang) * eg, (y + y1) / 2 + Math.cos(ang) * eg, x1, y1); cx.stroke();
    });
  };
  for (let i = 0; i < 120 * yip; i++) { const bas = rw() < 0.22, x = bas ? W / 2 + (rw() - 0.5) * W * 0.07 : rw() * W; cizik(x, yOf(0.10 + Math.pow(rw(), 1.2) * 0.85), 6 + rw() * rw() * (bas ? 34 : 70), bas ? 1.25 + (rw() - 0.5) * 0.6 : (rw() - 0.5) * 0.5, 0.22 + rw() * 0.34, rw() < 0.5, (darkHull ? 0.16 : 0.22) + rw() * 0.22); }
  for (let i = 0; i < 15 * yip; i++) {
    const x0 = rw() * W, m0 = 0.28 + rw() * 0.5, yon = (rw() - 0.5) * 0.22, dk = rw() < 0.6, n = 3 + ((rw() * 6) | 0), L0 = 16 + rw() * 74;
    for (let k = 0; k < n; k++) cizik(x0 + (rw() - 0.5) * L0 * 0.5, yOf(m0 + (rw() - 0.5) * 0.06), L0 * (0.35 + rw() * 0.75), yon + (rw() - 0.5) * 0.05, 0.20 + rw() * 0.36, dk, (darkHull ? 0.14 : 0.18) + rw() * 0.20);
  }
  // 5) usturmaça ve iskele sürtünmeleri: en geniş yerde, lastik karası ya da karşı teknenin boyası. Tek kalem çizgi değil, üst üste binen onlarca
  // ince iz: ortası yoğun, uçları seyrek; orada jelkot matlaşır
  for (let i = 0; i < 11; i++) {
    const x = W / 2 + (rw() < 0.5 ? -1 : 1) * W * (0.14 + rw() * 0.26), y = yOf(0.32 + rw() * 0.4), len = 26 + rw() * 96, col = rw() < 0.6 ? '30,32,36' : rw() < 0.5 ? '40,62,118' : '130,36,30', a = 0.035 + rw() * 0.06, kal = 2 + rw() * 5, n = 14 + ((rw() * 16) | 0), yon = (rw() - 0.5) * 0.06;
    for (let k = 0; k < n; k++) { const u = (rw() + rw() + rw()) / 3, l2 = len * (0.18 + rw() * 0.55), xa = x + (u - 0.5) * len * 1.3, ya = y + (rw() + rw() - 1) * kal + (xa - x) * yon, wd = 0.4 + rw() * 1.1;
      both((cx, q) => { const c0 = q === 1 ? col : q === 2 ? '0,175,0' : '112,112,112', al = q === 1 ? a * (0.6 + rw() * 0.9) : q === 2 ? 0.16 : 0.10, gr = cx.createLinearGradient(xa - l2 / 2, 0, xa + l2 / 2, 0); gr.addColorStop(0, `rgba(${c0},0)`); gr.addColorStop(0.3 + rw() * 0.2, `rgba(${c0},${al})`); gr.addColorStop(1, `rgba(${c0},0)`); cx.strokeStyle = gr; cx.lineWidth = wd; cx.lineCap = 'butt'; cx.beginPath(); cx.moveTo(xa - l2 / 2, ya); cx.quadraticCurveTo(xa, ya + (rw() - 0.5) * 2, xa + l2 / 2, ya + (rw() - 0.5) * 2 + l2 * yon); cx.stroke(); }); }
  }
  // 6) jelkot tamiri: tonu tutmamış bir yama; sararmış geniş bölgeler
  { const x = W * 0.5 + W * 0.21, y = yOf(0.78), w2 = 58, h2 = 30; // fırçayla sürülmüş, kenarı zımparalanıp yedirilmiş
    for (const [cx, kn, q] of [[g, darkHull ? '255,255,255' : '250,251,255', darkHull ? 0.07 : 0.42], [rg, '0,118,0', 0.7]]) { cx.save(); cx.translate(x + w2 / 2, y + h2 / 2); cx.rotate(0.06); cx.scale(1, h2 / w2); const gr = cx.createRadialGradient(0, 0, w2 * 0.28, 0, 0, w2 * 0.56); gr.addColorStop(0, `rgba(${kn},${q})`); gr.addColorStop(1, `rgba(${kn},0)`); cx.fillStyle = gr; cx.beginPath(); cx.arc(0, 0, w2 * 0.56, 0, 7); cx.fill(); cx.restore(); } }
  // açık bordada sararma, koyu bordada tebeşirlenme
  for (let i = 0; i < 26; i++) { g.fillStyle = darkHull ? `rgba(226,228,232,${0.012 + rw() * 0.025})` : `rgba(214,196,130,${0.02 + rw() * 0.035})`; g.beginPath(); g.ellipse(rw() * W, yOf(0.25 + rw() * 0.7), 40 + rw() * 160, 10 + rw() * 30, 0, 0, 7); g.fill(); }
  // borda pencereleri (modern gezi tekneleri): koyu, parlak, hafif gömük cam şeritleri
  if (look.hullWin) for (const half of [0, 1]) for (const [sa, sb, wa = 0.46, wb = 0.60, wr = 0.45] of look.hullWin) {
    const xa = half ? W - 0.5 * W * sb : 0.5 * W * sa, wd = 0.5 * W * (sb - sa), y0 = yOf(wb), hh = yOf(wa) - y0, r = hh * wr;
    both((cx, k) => { cx.fillStyle = k === 1 ? '#0e151c' : k === 2 ? 'rgb(0,20,0)' : 'rgb(96,96,96)'; cx.beginPath(); cx.moveTo(xa + r, y0); cx.arcTo(xa + wd, y0, xa + wd, y0 + hh, r); cx.arcTo(xa + wd, y0 + hh, xa, y0 + hh, r); cx.arcTo(xa, y0 + hh, xa, y0, r); cx.arcTo(xa, y0, xa + wd, y0, r); cx.closePath(); cx.fill(); });
    g.strokeStyle = 'rgba(190,196,202,0.5)'; g.lineWidth = 1; g.stroke();
  }
  const t = colorTex(c); t.flipY = true;
  const rough = new THREE.CanvasTexture(rc); rough.flipY = true; rough.anisotropy = 4;
  const normal = heightToNormal(canvasHeight(hc), W, H, 1.1, false); normal.flipY = true;
  return { map: t, rough, normal };
}

// Güverte: plan görünüşü. regions(x, z) -> 0 jelkot, 1 kaymaz, 2 tik, 3 derz
// Tekne değişince yeniden üretilir; hızlı olsun diye gürültü alanları piksel başına hesaplanmaz:
// kir alanları 8 piksellik ızgaradan, tik lifi 256x256'lık döşenebilir tablodan çift doğrusal okunur (bir kez üretilir, saklanır).
let DECK_NOISE = null;
function deckNoise(W, H, xHalf, zMin, zMax) {
  if (DECK_NOISE) return DECK_NOISE;
  const p = makePerm(31), p2 = makePerm(77), ST = 8, GW = W / ST + 2, GH = H / ST + 2, g1 = new Float32Array(GW * GH), g2 = new Float32Array(GW * GH);
  for (let j = 0; j < GH; j++) for (let i = 0; i < GW; i++) {
    const mx = (i * ST / W * 2 - 1) * xHalf, mz = zMin + (j * ST / H) * (zMax - zMin);
    g1[j * GW + i] = fbm2(mx * 1.1 + 3.1, mz * 1.1, 256, 3, p2) * 0.5 + 0.5; g2[j * GW + i] = fbm2(mx * 5.5, mz * 5.5 + 7.7, 256, 2, p2) * 0.5 + 0.5;
  }
  const TN = 256, grain = new Float32Array(TN * TN);          // lif: 32 birimlik döşenebilir alan, birim başına 8 örnek
  for (let j = 0; j < TN; j++) for (let i = 0; i < TN; i++) grain[j * TN + i] = fbm2(i / 8, j / 8, 32, 3, p) * 0.5 + 0.5;
  return (DECK_NOISE = { ST, GW, g1, g2, TN, grain });
}
// pal: { jel, kaymaz, tik, sunger, gri } renkleri (0..255); her teknenin güvertesi kendi renk takımıyla boyanır
export const GUVERTE_RENK = { jel: [226, 226, 221], kaymaz: [191, 193, 189], tik: [168, 124, 84], tikDerz: [44, 38, 33], sunger: [47, 50, 54], gri: [128, 132, 134], agarma: 0.5 };
export function makeDeckTex(regions, xHalf, zMin, zMax, pal) {
  const C = { ...GUVERTE_RENK, ...(pal || {}) };
  const W = 1024, H = 2816, c = canvas(W, H), g = c.getContext('2d'), h = new Float32Array(W * H);
  const img = g.createImageData(W, H), rc = canvas(W, H), rg = rc.getContext('2d'), rimg = rg.createImageData(W, H);
  const NZ = deckNoise(W, H, xHalf, zMin, zMax), { ST, GW, g1, g2, TN, grain: GT } = NZ;
  const grainAt = (u, v) => { u = ((u * 8) % TN + TN) % TN; v = ((v * 8) % TN + TN) % TN; const i0 = u | 0, j0 = v | 0, fu = u - i0, fv = v - j0, i1 = (i0 + 1) % TN, j1 = (j0 + 1) % TN;
    return (GT[j0 * TN + i0] * (1 - fu) + GT[j0 * TN + i1] * fu) * (1 - fv) + (GT[j1 * TN + i0] * (1 - fu) + GT[j1 * TN + i1] * fu) * fv; };
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const mx = (x / W * 2 - 1) * xHalf, mz = zMin + (y / H) * (zMax - zMin), i = (y * W + x) * 4;
    const reg = regions(mx, mz);
    let r, gg, b, hgt = 0.5, rough = 0.42;
    if (reg === 2) {
      // tik kaplama: 50 mm çıta, siyah derz, lif dokusu
      const plank = mx / 0.05, pi = Math.floor(plank), pf = plank - pi;
      const seam = pf < 0.08 || pf > 0.92;
      const grain = grainAt(mx * 70 + pi * 7.3, mz * 6);
      const tone = 0.90 + 0.10 * (((pi * 9301 + 49297) % 233) / 233) + (grain - 0.5) * 0.22;
      const butt = Math.abs(((mz + pi * 0.63) % 2.3 + 2.3) % 2.3 - 1.15) < 0.003;
      if (seam || butt) { r = C.tikDerz[0]; gg = C.tikDerz[1]; b = C.tikDerz[2]; hgt = 0.3; rough = 0.7; }
      else { r = C.tik[0] * tone; gg = C.tik[1] * tone; b = C.tik[2] * tone; hgt = 0.55 + (grain - 0.5) * 0.2; rough = 0.72; }
    } else if (reg === 1) {
      // kaymaz güverte: elmas desen
      const sq = 0.012, a = (mx + mz) / sq, bq = (mx - mz) / sq;
      const dmn = Math.max(Math.abs(a - Math.floor(a) - 0.5), Math.abs(bq - Math.floor(bq) - 0.5));
      const bump = dmn < 0.32 ? 1 : 0;
      const v = 1 + bump * 0.036;
      r = v * C.kaymaz[0]; gg = v * C.kaymaz[1]; b = v * C.kaymaz[2]; hgt = 0.40 + bump * 0.32; rough = 0.80;
    } else if (reg === 4) {
      // EVA sünger kaplama: koyu, mat; 60 mm'de bir ince yiv
      const q = mx / 0.06, qf = q - Math.floor(q), yiv = qf < 0.055 || qf > 0.945, gn = grainAt(mx * 130, mz * 130), v = yiv ? 1.9 : 0.93 + 0.16 * gn;
      r = v * C.sunger[0]; gg = v * C.sunger[1]; b = v * C.sunger[2]; hgt = yiv ? 0.28 : 0.52 + (gn - 0.5) * 0.12; rough = 0.90;
    } else if (reg === 5) {
      // kalın taneli kaymaz boya ya da yapıştırma lastik: köşeleri yuvarlak kabartı taneleri
      const sq = 0.016, ax = mx / sq, az = mz / (sq * 1.7) + (Math.floor(ax) & 1) * 0.5, u = Math.abs(ax - Math.floor(ax) - 0.5), w = Math.abs(az - Math.floor(az) - 0.5), bump = u * u + w * w < 0.13 ? 1 : 0, v = 0.94 + bump * 0.10;
      r = v * C.gri[0]; gg = v * C.gri[1]; b = v * C.gri[2]; hgt = 0.38 + bump * 0.36; rough = 0.86;
    } else if (reg === 3) { r = 74; gg = 72; b = 66; hgt = 0.05; rough = 0.62; }      // derz: conta ve kir
    else { r = C.jel[0]; gg = C.jel[1]; b = C.jel[2]; hgt = 0.5; rough = 0.34; }
    // yıpranma: kir köşelerde ve geniş lekeler hâlinde birikir; tik güneşte ağarır, su lekesi koyulaşır; kirli yer mattır
    const gi = x / ST, gj = y / ST, i0 = gi | 0, j0 = gj | 0, fu = gi - i0, fv = gj - j0, q = j0 * GW + i0;
    const gr1 = (g1[q] * (1 - fu) + g1[q + 1] * fu) * (1 - fv) + (g1[q + GW] * (1 - fu) + g1[q + GW + 1] * fu) * fv;
    const gr2 = (g2[q] * (1 - fu) + g2[q + 1] * fu) * (1 - fv) + (g2[q + GW] * (1 - fu) + g2[q + GW + 1] * fu) * fv;
    const grime = Math.min(1, Math.max(0, gr1 * 0.7 + gr2 * 0.3 - 0.40) * 2.2);
    if (reg === 2) {
      const grey = (r + gg + b) / 3 * 1.06, k = 0.36 * C.agarma + 1.1 * C.agarma * gr1;
      r += (grey - r) * k; gg += (grey - gg) * k; b += (grey + 5 - b) * k;
      const dk = 1 - 0.28 * grime; r *= dk; gg *= dk; b *= dk;
    } else if (reg === 4) { const dk = 1 + 0.30 * grime; r *= dk; gg *= dk; b *= dk * 0.97; }      // koyu süngerde tuz ve toz açık durur
    else if (reg === 1 || reg === 5) { const dk = 1 - 0.17 * grime; r *= dk; gg *= dk * 0.995; b *= dk * 0.97; }
    else { const dk = 1 - 0.10 * grime; r *= dk; gg *= dk * 0.995; b *= dk * 0.96; }
    rough = Math.min(1, rough + 0.16 * grime);
    img.data[i] = r; img.data[i + 1] = gg; img.data[i + 2] = b; img.data[i + 3] = 255;
    h[y * W + x] = hgt;
    rimg.data[i] = 255; rimg.data[i + 1] = rough * 255; rimg.data[i + 2] = 0; rimg.data[i + 3] = 255;
  }
  g.putImageData(img, 0, 0); rg.putImageData(rimg, 0, 0);
  // ayakkabı izleri, sürtünme çizikleri, donanım diplerinde pas lekesi
  {
    const rw = mulberry32(88), X = (m) => (m / xHalf + 1) / 2 * W, Z = (m) => (m - zMin) / (zMax - zMin) * H;
    g.lineCap = 'round';
    for (let i = 0; i < 70; i++) {            // koyu taban izi: kısa kavisli çizgi
      const mx = (rw() - 0.5) * 2 * xHalf * 0.8, mz = zMin + rw() * (zMax - zMin), a = rw() * 6.28, len = 6 + rw() * 22;
      g.strokeStyle = `rgba(30,30,32,${0.05 + rw() * 0.10})`; g.lineWidth = 1.5 + rw() * 3; g.beginPath(); g.moveTo(X(mx), Z(mz)); g.quadraticCurveTo(X(mx) + Math.cos(a) * len * 0.5 + (rw() - 0.5) * 8, Z(mz) + Math.sin(a) * len * 0.5, X(mx) + Math.cos(a) * len, Z(mz) + Math.sin(a) * len); g.stroke();
    }
    for (let i = 0; i < 160; i++) {           // ince çizikler (vinç kolu, şakıllar, zincir)
      const mx = (rw() - 0.5) * 2 * xHalf * 0.9, mz = zMin + rw() * (zMax - zMin), a = rw() * 6.28, len = 4 + rw() * rw() * 60;
      g.strokeStyle = rw() < 0.5 ? `rgba(70,70,72,${0.08 + rw() * 0.14})` : `rgba(255,255,255,${0.12 + rw() * 0.2})`; g.lineWidth = 0.6 + rw() * 0.8; g.beginPath(); g.moveTo(X(mx), Z(mz)); g.lineTo(X(mx) + Math.cos(a) * len, Z(mz) + Math.sin(a) * len); g.stroke();
      rg.strokeStyle = 'rgba(255,215,0,0.7)'; rg.lineWidth = 1.4; rg.beginPath(); rg.moveTo(X(mx), Z(mz)); rg.lineTo(X(mx) + Math.cos(a) * len, Z(mz) + Math.sin(a) * len); rg.stroke();
    }
    for (let i = 0; i < 22; i++) {            // pas: bir noktadan kıça doğru akan iz
      const side = rw() < 0.5 ? -1 : 1, mx = side * xHalf * (0.55 + rw() * 0.38), mz = zMin + rw() * (zMax - zMin), x = X(mx), y = Z(mz), rr = 3 + rw() * 7;
      const gd = g.createRadialGradient(x, y, 0, x, y, rr); gd.addColorStop(0, `rgba(150,80,26,${0.25 + rw() * 0.25})`); gd.addColorStop(1, 'rgba(150,80,26,0)');
      g.fillStyle = gd; g.beginPath(); g.ellipse(x, y, rr, rr * (1.5 + rw() * 2), 0, 0, 7); g.fill();
    }
  }
  const map = colorTex(c); map.flipY = false;
  const normal = heightToNormal(h, W, H, 1.6, false);
  const rough = new THREE.CanvasTexture(rc); rough.flipY = false; rough.anisotropy = 4;
  return { map, normal, rough };
}

// Yelken bezi: yatay paneller, dikişler, balenalar, camadan sıraları, yelken numarası
// back: ana yelkenin sancak yüzü. Numaralar iki yüzde ayrı yükseklikte durur (sancak üstte); öbür yüzünki bezden soluk ve ters görünür.
// Kıç aynası: x -1,27..1,27 m, y -0,6..1,15 m. Ad ve bağlama limanı, açılır platformun ya da bot garajının derzleri, frengiler, egzoz çıkışı.
// a: { ad: [y, boy, renk, font], liman: [y, boy], kapak: [x yarı genişliği, y alt, y üst], fr: frengi yüksekliği, ahsap: maun ayna }
export function makeTransomTex(name, look) {
  const W = 1024, H = 706, c = canvas(W, H), g = c.getContext('2d'), a = look.ayna || {}, X = (m) => (m / 2.54 + 0.5) * W, Y = (m) => H - ((m + 0.6) / 1.75) * H, rn = mulberry32(63), B = look.boya || {};
  g.fillStyle = look.hull; g.fillRect(0, 0, W, H);
  if (a.ahsap) {      // cilalı maun ayna: yatay tahtalar
    for (let k = 0; k < 12; k++) { const y = k * H / 12, t = rn(); g.fillStyle = `rgb(${104 + t * 26},${50 + t * 16},${26 + t * 9})`; g.fillRect(0, y, W, H / 12); for (let i = 0; i < 60; i++) { g.fillStyle = `rgba(${rn() < 0.5 ? '58,24,10' : '176,96,52'},${0.06 + rn() * 0.10})`; g.fillRect(rn() * W, y + rn() * H / 12, 60 + rn() * 300, 0.7 + rn() * 1.3); } g.fillStyle = 'rgba(40,18,8,0.7)'; g.fillRect(0, y, W, 1.4); }
  }
  if (B.metal) for (let i = 0; i < 2600; i++) { const v = rn() < 0.5 ? 255 : 60; g.fillStyle = `rgba(${v},${v},${v},${0.02 + rn() * 0.035})`; g.fillRect(rn() * W, rn() * H, 20 + rn() * 120, 0.8 + rn()); }
  if (B.kusak && !a.ahsap) { g.fillStyle = B.kusak.renk; g.fillRect(0, 0, W, Y(0.80 - B.kusak.h)); }
  if (a.alt) { g.fillStyle = a.alt[1]; g.fillRect(0, Y(a.alt[0]), W, H); }
  g.fillStyle = look.stripe; g.fillRect(0, Y(0.135), W, Y(0.035) - Y(0.135)); g.fillStyle = look.line || look.stripe; g.fillRect(0, Y(0.158), W, 3); g.fillStyle = look.foul; g.fillRect(0, Y(0.035), W, H);
  const derz = (x0, y0, x1, y1, r) => { g.strokeStyle = 'rgba(12,14,16,0.85)'; g.lineWidth = 3; g.beginPath(); g.roundRect(X(x0), Y(y1), X(x1) - X(x0), Y(y0) - Y(y1), r); g.stroke(); g.strokeStyle = 'rgba(255,255,255,0.35)'; g.lineWidth = 1.2; g.beginPath(); g.roundRect(X(x0) + 3, Y(y1) + 3, X(x1) - X(x0) - 6, Y(y0) - Y(y1) - 6, r); g.stroke(); };
  if (a.kapak) { const [w, y0, y1] = a.kapak; derz(-w, y0, w, y1, 12); for (const sg of [-1, 1]) { g.fillStyle = 'rgba(16,18,20,0.9)'; g.fillRect(X(sg * w * 0.62) - 16, Y(y0) - 5, 32, 10); } if (a.kol) { g.fillStyle = 'rgba(205,210,214,0.95)'; g.fillRect(X(0) - 26, Y(y1) + 12, 52, 7); } }
  for (const x of a.fr || []) { g.fillStyle = '#0c0e10'; g.beginPath(); g.ellipse(X(x), Y(a.frY || 0.24), 8, 8, 0, 0, 7); g.fill(); g.strokeStyle = 'rgba(200,204,208,0.9)'; g.lineWidth = 2.5; g.stroke(); }
  if (a.egzoz) { g.fillStyle = '#0b0c0e'; g.beginPath(); g.ellipse(X(a.egzoz), Y(0.20), 13, 13, 0, 0, 7); g.fill(); g.strokeStyle = 'rgba(190,195,200,0.95)'; g.lineWidth = 4; g.stroke(); const gr = g.createRadialGradient(X(a.egzoz), Y(0.24), 4, X(a.egzoz), Y(0.24), 60); gr.addColorStop(0, 'rgba(20,20,20,0.35)'); gr.addColorStop(1, 'rgba(20,20,20,0)'); g.fillStyle = gr; g.fillRect(X(a.egzoz) - 60, Y(0.24) - 60, 120, 120); }
  if (a.ad) { const [y, boy, renk, font = 'italic 700 {b}px Georgia, "Times New Roman", serif', kx = 1] = a.ad; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = renk; const yaz = (t, yy, b, f) => { g.font = f.replace('{b}', b); g.save(); g.translate(X(0), Y(yy)); g.scale(kx, 1); g.fillText(t, 0, 0); g.restore(); }; yaz(name, y, boy, font); if (a.liman) yaz('İSTANBUL', a.liman[0], a.liman[1], a.liman[2] || '600 {b}px Arial, sans-serif'); }
  // akıntı izi, tuz, egzoz isi: kıç aynası borda gibi kirlenir
  for (let i = 0; i < 90; i++) { const x = rn() * W, y0 = rn() * H * 0.4, len = 20 + rn() * 170, gr = g.createLinearGradient(0, y0, 0, y0 + len); gr.addColorStop(0, `rgba(70,74,72,${0.03 + rn() * 0.07})`); gr.addColorStop(1, 'rgba(70,74,72,0)'); g.fillStyle = gr; g.fillRect(x, y0, 1.5 + rn() * 4, len); }
  for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(150,128,70,${0.03 + rn() * 0.05})`; g.beginPath(); g.ellipse(rn() * W, Y(0.15 + Math.pow(rn(), 2) * 0.12), 4 + rn() * 14, 1.5 + rn() * 3, 0, 0, 7); g.fill(); }
  const t = colorTex(c); t.flipY = true; return t;
}
// Yelken amblemleri: tekne adının (rüzgârların) işareti; hiçbir gerçek sınıfın ya da markanın amblemi değildir. (0,0) merkez, birim ~ yarıçap
const AMBLEM = {
  meltem(g) { for (const [y, w] of [[0.15, 1], [0.55, 0.78]]) { g.beginPath(); g.moveTo(-w, y); g.quadraticCurveTo(0, y - 0.95, w, y); g.stroke(); } },
  imbat(g) { for (const k of [0, 1, 2]) { g.beginPath(); g.moveTo(-0.9 + k * 0.62, 0.7); g.lineTo(-0.3 + k * 0.62, 0); g.lineTo(-0.9 + k * 0.62, -0.7); g.stroke(); } },
  esinti(g) { for (const y of [-0.5, 0, 0.5]) { g.beginPath(); g.moveTo(-1, y); g.bezierCurveTo(-0.55, y - 0.42, -0.4, y + 0.42, 0, y); g.bezierCurveTo(0.4, y - 0.42, 0.55, y + 0.42, 1, y); g.stroke(); } },
  poyraz(g) { for (let i = 0; i < 8; i++) { const t = i * Math.PI / 4, r = i & 1 ? 0.62 : 1; g.beginPath(); g.moveTo(Math.cos(t) * r, Math.sin(t) * r); g.lineTo(Math.cos(t + 0.39) * 0.24, Math.sin(t + 0.39) * 0.24); g.lineTo(0, 0); g.closePath(); g.fill(); } g.beginPath(); g.arc(0, 0, 0.78, 0, 7); g.stroke(); },
  kible(g) { g.beginPath(); g.arc(0, 0, 0.95, 0, 7); g.stroke(); g.beginPath(); g.moveTo(0, 0.72); g.lineTo(0.30, -0.50); g.lineTo(0, -0.26); g.lineTo(-0.30, -0.50); g.closePath(); g.fill(); },
  lodos(g) { g.beginPath(); g.moveTo(-1, 0.55); g.bezierCurveTo(-0.5, 0.5, -0.45, -0.75, 0.30, -0.70); g.bezierCurveTo(0.85, -0.65, 0.80, 0.02, 0.40, -0.02); g.bezierCurveTo(0.55, 0.45, 0.80, 0.55, 1, 0.55); g.closePath(); g.fill(); },
  yildiz(g) { g.beginPath(); for (let i = 0; i < 10; i++) { const r = i & 1 ? 0.40 : 1, t = -Math.PI / 2 + i * Math.PI / 5; g.lineTo(Math.cos(t) * r, Math.sin(t) * r); } g.closePath(); g.fill(); },
  samyeli(g) { g.beginPath(); g.arc(0, 0, 0.42, 0, 7); g.fill(); for (let i = 0; i < 12; i++) { const t = i * Math.PI / 6; g.beginPath(); g.moveTo(Math.cos(t) * 0.58, Math.sin(t) * 0.58); g.lineTo(Math.cos(t) * 0.98, Math.sin(t) * 0.98); g.stroke(); } },
  karayel(g) { g.beginPath(); g.moveTo(-1, 0.7); g.lineTo(-0.28, -0.62); g.lineTo(0.08, 0.02); g.lineTo(0.34, -0.36); g.lineTo(1, 0.7); g.closePath(); g.stroke(); g.beginPath(); g.moveTo(-0.52, -0.18); g.lineTo(-0.28, -0.62); g.lineTo(-0.03, -0.18); g.lineTo(-0.2, -0.02); g.lineTo(-0.32, -0.16); g.closePath(); g.fill(); },
  bora(g) { for (const [y, a, b] of [[-0.6, -0.4, 1], [-0.2, -0.8, 0.8], [0.2, -0.6, 1], [0.6, -1, 0.5]]) { g.beginPath(); g.moveTo(a, y); g.lineTo(b, y); g.lineTo(b + 0.22, y - 0.18); g.stroke(); } },
};
// Yelken kesimleri. capraz: yatay bez panolar (dakron) · dikey: güngörmeze koşut dar panolar (geleneksel) · radyal: köşelerden açılan dilimler
// membran: köşelere giden yük boyunca yatırılmış lifler (yarış yelkeni). d: { tip, bez, lif, dikis, no, noRenk, amb, ambRenk, uv, balen, camadan, bant }
const YELKEN0 = { tip: 'capraz', bez: [236, 234, 226], dikis: [150, 147, 136, 0.32], no: '1923', noRenk: '#b3202a', amb: 'meltem', ambRenk: '#14294a', uv: 'rgba(20,41,74,0.92)', balen: [0.3, 0.5, 0.68, 0.84], tam: false, camadan: [0.15, 0.30], bant: null, takviye: 'rgba(200,196,182,0.85)' };
export function makeSailTex(kind, back = false, des = null) {
  const D = { ...YELKEN0, ...(des || {}) }, W = 512, H = 1024, c = canvas(W, H), g = c.getContext('2d'), hc = canvas(W, H), hg = hc.getContext('2d');
  const rng = mulberry32(kind === 'main' ? 5 : 6), B = D.bez, koyu = (B[0] + B[1] + B[2]) / 3 < 110, ton = (k) => `rgb(${Math.min(255, B[0] * k) | 0},${Math.min(255, B[1] * k) | 0},${Math.min(255, B[2] * k) | 0})`, dik = (a = 1) => `rgba(${D.dikis[0]},${D.dikis[1]},${D.dikis[2]},${D.dikis[3] * a})`;
  g.fillStyle = ton(1); g.fillRect(0, 0, W, H);
  hg.fillStyle = '#808080'; hg.fillRect(0, 0, W, H);
  const cizgi = (x0, y0, x1, y1, w = 1.5) => { g.strokeStyle = dik(); g.lineWidth = w; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke(); hg.strokeStyle = '#909090'; hg.lineWidth = 3; hg.beginPath(); hg.moveTo(x0, y0); hg.lineTo(x1, y1); hg.stroke(); };
  if (D.tip === 'capraz') {
    const panels = kind === 'main' ? 13 : 11;
    for (let i = 0; i < panels; i++) {
      const y0 = H - (i + 1) * H / panels; g.fillStyle = ton(0.985 + rng() * 0.042); g.fillRect(0, y0, W, H / panels);
      g.fillStyle = dik(); g.fillRect(0, y0, W, 1.5); g.fillStyle = `rgba(255,255,255,${koyu ? 0.06 : 0.22})`; g.fillRect(0, y0 + 2, W, 1); hg.fillStyle = '#909090'; hg.fillRect(0, y0 - 1, W, 3);
    }
  } else if (D.tip === 'dikey') {
    // geleneksel dar dikey panolar: güngörmeze koşut, orsa yakasına doğru yatık
    const n = 15; for (let i = -9; i <= n; i++) { const x0 = i * W / n, x1 = x0 + W * 0.62; g.fillStyle = ton(0.965 + rng() * 0.075); g.beginPath(); g.moveTo(x1, H); g.lineTo(x1 + W / n, H); g.lineTo(x0 + W / n - W * 0.02, 0); g.lineTo(x0 - W * 0.02, 0); g.fill(); cizgi(x1, H, x0 - W * 0.02, 0, 1.8); }
  } else if (D.tip === 'radyal') {
    // köşelerden açılan dilimler: ıskota köşesi, karula köşesi ve tepe; ortada geniş panolar
    const kos = (cx, cy, a0, a1, n, r) => { for (let i = 0; i < n; i++) { const t0 = lerpS(a0, a1, i / n), t1 = lerpS(a0, a1, (i + 1) / n); g.fillStyle = ton(0.955 + rng() * 0.085); g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + Math.cos(t0) * r, cy + Math.sin(t0) * r); g.lineTo(cx + Math.cos(t1) * r, cy + Math.sin(t1) * r); g.fill(); cizgi(cx, cy, cx + Math.cos(t0) * r, cy + Math.sin(t0) * r, 1.2); } };
    kos(0, 0, Math.PI * 0.18, Math.PI * 0.5, 7, H * 0.62); kos(W, H, Math.PI * 1.0, Math.PI * 1.56, 9, H * 0.52); kos(0, H, -Math.PI * 0.5, 0, 6, H * 0.34);
    for (const y of [0.36, 0.50, 0.63]) cizgi(0, H * y, W, H * (y + 0.02), 1.4);
  } else {
    // membran: lifler yük yolları boyunca eğri çizilir; koyu film, köşelerde yoğunlaşır
    for (let i = 0; i < 26; i++) { g.fillStyle = `rgba(${koyu ? '120,126,134' : '255,255,255'},${0.02 + rng() * 0.05})`; const y = rng() * H; g.fillRect(0, y, W, 20 + rng() * 60); }
    const L = D.lif || [14, 15, 17, 0.55]; const lif = (x0, y0, x1, y1, e, a) => { const mx = (x0 + x1) / 2 + e * W, my = (y0 + y1) / 2; g.strokeStyle = `rgba(${L[0]},${L[1]},${L[2]},${a})`; g.lineWidth = 0.7 + rng() * 0.9; g.beginPath(); g.moveTo(x0, y0); g.quadraticCurveTo(mx, my, x1, y1); g.stroke(); };
    for (let i = 0; i < 150; i++) { const f = i / 149; lif(W * 0.02 + f * W * 0.10, 0, W * (0.55 + 0.45 * f), H, 0.16 + 0.24 * f, L[3] * (0.35 + 0.65 * rng())); lif(f * W * 0.05, 0, f * W * 0.55, H, -0.02 + 0.10 * f, L[3] * (0.3 + 0.6 * rng())); }
    for (let i = 0; i < 90; i++) { const f = i / 89; lif(W, H * (1 - 0.02 * f), 0, H * (0.30 + 0.68 * f), -0.06 * (1 - f), L[3] * (0.3 + 0.6 * rng())); }
    for (const y of [0.17, 0.34, 0.51, 0.68, 0.85]) { g.fillStyle = koyu ? 'rgba(200,206,214,0.10)' : 'rgba(90,92,96,0.16)'; g.fillRect(0, H * y, W, 2.2); hg.fillStyle = '#8c8c8c'; hg.fillRect(0, H * y - 1, W, 4); }
  }
  // dokuma izi
  for (let i = 0; i < 9000; i++) { g.fillStyle = `rgba(${rng() < 0.5 ? (koyu ? '150,154,160' : '255,255,255') : koyu ? '0,0,0' : '150,148,138'},${koyu ? 0.035 : 0.05})`; g.fillRect(rng() * W, rng() * H, 1 + rng() * 10, 1); }
  if (kind === 'main') {
    if (D.bant) { g.fillStyle = D.bant[2]; g.fillRect(0, H * (1 - D.bant[1]), W, H * (D.bant[1] - D.bant[0])); }      // tepe bandı
    // balenalar (güngörmezden içeri; gezi teknesinde orsa yakasına kadar tam boy)
    for (const v of D.balen) {
      const y = H * (1 - v), x0 = D.tam ? 0 : W * 0.18;
      g.fillStyle = koyu ? 'rgba(186,192,200,0.20)' : 'rgba(120,120,122,0.28)'; g.fillRect(x0, y - 2, W - x0, 4);
      hg.fillStyle = '#a2a2a2'; hg.fillRect(x0, y - 3, W - x0, 6);
    }
    // camadan sıraları (matafyonlar) ve takviyeler
    for (const v of D.camadan) {
      const y = H * (1 - v);
      g.fillStyle = koyu ? 'rgba(96,100,106,0.55)' : `rgba(${B[0] * 0.94 | 0},${B[1] * 0.93 | 0},${B[2] * 0.91 | 0},0.75)`; g.fillRect(0, y - 7, W, 14);
      for (let x = 24; x < W; x += 44) { g.fillStyle = '#6c6f73'; g.beginPath(); g.arc(x, y, 3.2, 0, 7); g.fill(); g.fillStyle = '#20262c'; g.beginPath(); g.arc(x, y, 1.4, 0, 7); g.fill(); }
      hg.fillStyle = '#8c8c8c'; hg.fillRect(0, y - 7, W, 14);
    }
    // yelken numarası ve işaret. Doku eni altabaşo boyu, yüksekliği orsa yakası kadar: harfler yatayda genişletilir ki
    // yelkende doğal oranda dursun (0,30 m harf yüksekliği). Yazı o yükseklikteki kirişe sığacak yerde, orsa tarafında durur.
    g.fillStyle = D.noRenk; g.font = '700 46px Arial, "Helvetica Neue", sans-serif'; g.textAlign = 'center';
    const txt = (str, y, wide, mirror, alpha) => { const sx = wide * W / Math.max(1, g.measureText(str).width); g.save(); g.globalAlpha = alpha; g.translate(W * 0.285, y); g.scale(mirror ? -sx : sx, 1); g.fillText(str, 0, 0); g.restore(); };
    const gec = koyu ? 0 : 0.17; txt('TUR', H * 0.436, 0.24, true, back ? 1 : gec); txt(D.no, H * 0.482, 0.29, true, back ? 1 : gec);          // sancak yüzü (üstte)
    txt('TUR', H * 0.570, 0.24, false, back ? gec : 1); txt(D.no, H * 0.616, 0.29, false, back ? gec : 1);        // iskele yüzü (altta)
    g.save(); g.translate(W * 0.262, H * 0.350); g.scale(W * 0.115, H * 0.032); g.strokeStyle = g.fillStyle = D.ambRenk; g.lineWidth = 0.16; g.lineCap = g.lineJoin = 'round'; (AMBLEM[D.amb] || AMBLEM.meltem)(g); g.restore();
  } else if (D.uv) {
    // UV koruma şeridi (güngörmez ve altabaşo)
    g.fillStyle = D.uv; g.fillRect(0, H - 34, W, 34);
  }
  // köşe takviyeleri
  // köşelerde üst üste dikilmiş yamalar: her kat bir öncekinden küçük, kenarı zikzak dikişli
  { const t = D.takviye.match(/[\d.]+/g).map(Number), yama = (cx, cy, dx, dy, w, h, n) => { for (let k = 0; k < n; k++) { const f = 1 - k * 0.24, L = []; for (let i = 0; i <= 8; i++) { const a = i / 8 * Math.PI / 2; L.push([cx + dx * w * f * Math.cos(a) * (1 - 0.10 * Math.sin(2 * a)), cy + dy * h * f * Math.sin(a) * (1 - 0.10 * Math.sin(2 * a))]); } g.fillStyle = `rgba(${t[0]},${t[1]},${t[2]},${t[3] * 0.24})`; g.beginPath(); g.moveTo(cx, cy); for (const q of L) g.lineTo(q[0], q[1]); g.closePath(); g.fill(); g.strokeStyle = dik(1.1); g.lineWidth = 1.2; g.beginPath(); L.forEach((q, i) => i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1])); g.stroke(); hg.strokeStyle = '#949494'; hg.lineWidth = 2.5; hg.beginPath(); L.forEach((q, i) => i ? hg.lineTo(q[0], q[1]) : hg.moveTo(q[0], q[1])); hg.stroke(); } };
    yama(0, H, 1, -1, W * 0.22, H * 0.075, 4); yama(W, H, -1, -1, W * 0.26, H * 0.085, 4); yama(0, 0, 1, 1, W * 0.20, H * 0.075, 4); }
  // ---- yıpranma: birkaç sezonluk yelken. Orsa yakası x = 0, güngörmez x = W, altabaşo y = H. ----
  {
    const rs = mulberry32(kind === 'main' ? 41 : 42);
    // güneşte sararma: güngörmeze doğru artar
    const gr = g.createLinearGradient(W * 0.5, 0, W, 0); gr.addColorStop(0, 'rgba(188,166,104,0)'); gr.addColorStop(1, 'rgba(188,166,104,0.15)'); g.fillStyle = gr; g.fillRect(0, 0, W, H);
    // katlama izleri: bumbaya katlanan yelkende kalan yatay kırıklar
    for (let i = 0; i < 16; i++) {
      const y = H * (0.05 + i * 0.057 + rs() * 0.02), j = (rs() - 0.5) * 10;
      g.strokeStyle = `rgba(112,108,96,${0.06 + rs() * 0.09})`; g.lineWidth = 1; g.beginPath(); g.moveTo(0, y); for (let x = 32; x <= W; x += 32) g.lineTo(x, y + j * x / W + (rs() - 0.5) * 4); g.stroke();
      hg.strokeStyle = 'rgba(84,84,84,0.55)'; hg.lineWidth = 2; hg.beginPath(); hg.moveTo(0, y); hg.lineTo(W, y + j); hg.stroke();
    }
    // köşelerden yayılan kırışıklar (ıskota ve karula köşesi)
    for (let i = 0; i < 30; i++) {
      const clew = i % 2 === 0, x0 = clew ? W : 0, a = clew ? Math.PI + 0.12 + rs() * 1.0 : -0.15 - rs() * 1.1, len = 70 + rs() * 300, x1 = x0 + Math.cos(a) * len, y1 = H + Math.sin(a) * len;
      g.strokeStyle = `rgba(118,114,102,${0.05 + rs() * 0.08})`; g.lineWidth = 1; g.beginPath(); g.moveTo(x0, H - rs() * 30); g.lineTo(x1, y1); g.stroke();
      hg.strokeStyle = `rgba(${rs() < 0.5 ? '170,170,170' : '90,90,90'},0.4)`; hg.lineWidth = 2.5; hg.beginPath(); hg.moveTo(x0, H - rs() * 30); hg.lineTo(x1, y1); hg.stroke();
    }
    // küf benekleri (alt yaka, katların içi) ve su lekeleri
    for (let i = 0; i < 1100; i++) { g.fillStyle = `rgba(74,84,72,${0.05 + rs() * 0.10})`; g.fillRect(rs() * W, H - Math.pow(rs(), 2.2) * H * 0.3, 1 + rs() * 2, 1 + rs() * 2); }
    for (let i = 0; i < 14; i++) { const x = rs() * W, y = rs() * H, rr = 14 + rs() * 50; g.strokeStyle = `rgba(150,138,104,${0.05 + rs() * 0.07})`; g.lineWidth = 1.2; g.beginPath(); g.ellipse(x, y, rr, rr * (0.5 + rs() * 0.6), rs() * 3, 0, 7); g.stroke(); }
    // pas lekeleri: matafyon gözlerinin ve köşe halkalarının çevresinde
    for (let i = 0; i < 12; i++) { const x = rs() < 0.6 ? 24 + Math.floor(rs() * 11) * 44 : rs() * W, y = rs() < 0.6 ? H * (1 - (rs() < 0.5 ? 0.15 : 0.30)) : H - rs() * 40, rr = 4 + rs() * 8; const gd = g.createRadialGradient(x, y, 0, x, y, rr); gd.addColorStop(0, `rgba(160,86,30,${0.20 + rs() * 0.2})`); gd.addColorStop(1, 'rgba(160,86,30,0)'); g.fillStyle = gd; g.beginPath(); g.ellipse(x, y + rr * 0.6, rr * 0.8, rr * 1.6, 0, 0, 7); g.fill(); }
    // yama: tonu daha beyaz bir dikdörtgen, çevresinde zikzak dikiş
    if (!koyu && D.tip !== 'membran' && !D.yamasiz) { const x = W * (0.48 + rs() * 0.2), y = H * (0.66 + rs() * 0.1), w2 = 54, h2 = 40; g.fillStyle = `rgba(${Math.min(255, B[0] * 1.03) | 0},${Math.min(255, B[1] * 1.034) | 0},${Math.min(255, B[2] * 1.045) | 0},0.55)`; g.fillRect(x, y, w2, h2); g.strokeStyle = 'rgba(120,118,110,0.55)'; g.lineWidth = 1; g.beginPath(); for (let q = 0; q <= 2 * (w2 + h2); q += 4) { const e = q % 8 === 0 ? 1.6 : -1.6; let px, py; if (q < w2) { px = x + q; py = y + e; } else if (q < w2 + h2) { px = x + w2 + e; py = y + q - w2; } else if (q < 2 * w2 + h2) { px = x + w2 - (q - w2 - h2); py = y + h2 + e; } else { px = x + e; py = y + h2 - (q - 2 * w2 - h2); } if (q) g.lineTo(px, py); else g.moveTo(px, py); } g.stroke(); hg.fillStyle = 'rgba(150,150,150,0.8)'; hg.fillRect(x, y, w2, h2); }
  }
  const map = colorTex(c); map.flipY = true;
  if (back) return { map };                                              // öbür yüz aynı kabartıyı kullanır
  const normal = heightToNormal(canvasHeight(hc), W, H, 1.6, false); normal.flipY = true;
  return { map, normal };
}

// Balon bezi: ince naylon, tepeden ve iki alt köşeden açılan dilimler (üç radyal kesim), ortada enine panolar. Her teknenin rengi ve deseni ayrıdır.
// Doku: x etek boyunca (0: ilk köşe, 1: öbür köşe), y tepeden eteğe. o: { etek, orsa, renk: [a, b, c], desen }
export function makeBalonTex(o) {
  const W = 512, H = 1024, c = canvas(W, H), g = c.getContext('2d'), hc = canvas(W, H), hg = hc.getContext('2d'), [A, B, C] = o.renk, rng = mulberry32(91), px = W / o.etek, py = H / (o.orsa * 1.1);      // px, py: metre başına piksel (şekiller yelkende bozulmasın)
  hg.fillStyle = '#808080'; hg.fillRect(0, 0, W, H); const y1 = 0.36, y2 = 0.64, DN = o.desen, GN = 10;
  const pol = (renk, p) => { g.fillStyle = renk; g.beginPath(); p.forEach(([x, y], i) => (i ? g.lineTo(x * W, y * H) : g.moveTo(x * W, y * H))); g.closePath(); g.fill(); };
  const tepe = (k) => ({ radyal: k % 2 ? B : A, dilim: k % 2 ? B : A, serit: k % 2 ? B : A, capraz: A, dalga: k % 3 === 1 ? C : A, simsek: A, yildiz: A, kusak: A, gunes: k % 2 ? C : A, ok: k % 2 ? A : A }[DN]);
  const orta = (j) => ({ radyal: B, dilim: null, serit: j % 2 ? B : C, capraz: B, dalga: B, simsek: A, yildiz: A, kusak: B, gunes: C, ok: A }[DN]);
  const kose = (k, sag) => ({ radyal: k % 2 ? B : C, dilim: null, serit: k % 2 ? C : B, capraz: sag ? A : C, dalga: k % 2 ? A : B, simsek: C, yildiz: k % 2 ? B : C, kusak: C, gunes: k % 2 ? A : B, ok: B }[DN]);
  for (let k = 0; k < GN; k++) pol(tepe(k), [[k / GN, 0], [(k + 1) / GN + 0.002, 0], [(k + 1) / GN + 0.002, y1 + 0.002], [k / GN, y1 + 0.002]]);
  for (let j = 0; j < 4; j++) { const r = orta(j); if (r) pol(r, [[0, lerpS(y1, y2, j / 4)], [1, lerpS(y1, y2, j / 4)], [1, lerpS(y1, y2, (j + 1) / 4) + 0.002], [0, lerpS(y1, y2, (j + 1) / 4) + 0.002]]); }
  const F = [[0, y2], [0.13, y2], [0.26, y2], [0.39, y2], [0.5, y2], [0.5, 0.76], [0.5, 0.88], [0.5, 1]];
  for (let k = 0; k < F.length - 1; k++) for (const sag of [false, true]) { const r = kose(k, sag), M = (p) => (sag ? [1 - p[0], p[1]] : p); if (r) pol(r, [M([0, 1]), M(F[k]), M(F[k + 1])]); }
  if (DN === 'dilim') for (let k = 0; k < GN; k++) pol(k % 2 ? B : A, [[k / GN, 0], [(k + 1) / GN + 0.002, 0], [(k + 1) / GN + 0.002, 1], [k / GN, 1]]);
  // --- desen: büyük, uzaktan okunan biçimler (metre ölçüsünde çizilir) ---
  const ciz = (x, y, f) => { g.save(); g.translate(x * W, y * H); g.scale(px, py); f(g); g.restore(); }, R = o.etek;
  if (DN === 'dilim') ciz(0.5, 0.52, (q) => { q.fillStyle = B; q.beginPath(); q.arc(0, 0, R * 0.17, 0, 7); q.fill(); q.fillStyle = C; q.beginPath(); for (let i = 0; i < 16; i++) { const a = i / 16 * 6.2832 - 1.5708, r = R * (i % 2 ? 0.065 : 0.15); q.lineTo(Math.cos(a) * r, Math.sin(a) * r); } q.fill(); });
  if (DN === 'yildiz') ciz(0.5, 0.50, (q) => { q.fillStyle = B; q.beginPath(); for (let i = 0; i < 10; i++) { const a = i / 10 * 6.2832 - 1.5708, r = R * (i % 2 ? 0.115 : 0.29); q.lineTo(Math.cos(a) * r, Math.sin(a) * r); } q.fill(); });
  if (DN === 'gunes') ciz(0.5, 0.60, (q) => { q.fillStyle = A; for (let i = 0; i < 18; i++) { const a = i / 18 * 6.2832, d = 0.075; q.beginPath(); q.moveTo(Math.cos(a - d) * R * 0.25, Math.sin(a - d) * R * 0.25); q.lineTo(Math.cos(a) * R * 0.40, Math.sin(a) * R * 0.40); q.lineTo(Math.cos(a + d) * R * 0.25, Math.sin(a + d) * R * 0.25); q.fill(); } q.beginPath(); q.arc(0, 0, R * 0.22, 0, 7); q.fill(); });
  if (DN === 'capraz') { pol(A, [[0, 0.62], [1, 0.30], [1, 0.62], [0, 0.94]]); pol(C, [[0, 0.70], [1, 0.38], [1, 0.45], [0, 0.77]]); }
  if (DN === 'simsek') { pol(B, [[0.62, 0], [0.86, 0], [0.55, 0.36], [0.80, 0.36], [0.22, 1], [0.42, 0.52], [0.16, 0.52]]); pol(C, [[0.89, 0], [0.93, 0], [0.63, 0.345], [0.59, 0.345]]); }
  if (DN === 'ok') { for (let k = 0; k < 3; k++) { const y = 0.30 + k * 0.17, d = 0.085; pol(k === 1 ? C : B, [[0, y], [0.5, y + 0.20], [1, y], [1, y + d], [0.5, y + 0.20 + d], [0, y + d]]); } }
  if (DN === 'kusak') { for (const [y, h2, r] of [[0.355, 0.012, '#c9a24a'], [0.632, 0.012, '#c9a24a']]) { g.fillStyle = r; g.fillRect(0, y * H, W, h2 * H); } ciz(0.5, 0.50, (q) => { for (const [n, r0, r1, kay, renk] of [[4, 0.045, 0.125, 0.7854, C], [4, 0.045, 0.19, 0, A]]) { q.fillStyle = renk; q.beginPath(); for (let i = 0; i < n * 2; i++) { const a = i / (n * 2) * 6.2832 - 1.5708 + kay, r = R * (i % 2 ? r0 : r1); q.lineTo(Math.cos(a) * r, Math.sin(a) * r); } q.fill(); } q.strokeStyle = '#c9a24a'; q.lineWidth = R * 0.008; q.beginPath(); q.arc(0, 0, R * 0.145, 0, 7); q.stroke(); }); }      // pusula gülü
  if (DN === 'dalga') { for (let k = 0; k < 3; k++) { g.fillStyle = [C, A, '#2f6f9c'][k]; g.beginPath(); g.moveTo(0, H); for (let x = 0; x <= W; x += 8) g.lineTo(x, H * (0.60 + k * 0.115) + Math.sin(x / W * 6.2832 * 1.5 + k * 1.9) * H * 0.028); g.lineTo(W, H); g.fill(); } }
  if (DN === 'radyal') ciz(0.5, 0.50, (q) => { q.strokeStyle = A; q.lineWidth = R * 0.030; q.lineCap = 'round'; for (let k = 0; k < 2; k++) { q.beginPath(); q.moveTo(-R * 0.20, R * (0.03 + k * 0.085)); q.quadraticCurveTo(-R * 0.06, R * (-0.11 + k * 0.085), R * 0.05, R * (-0.01 + k * 0.085)); q.quadraticCurveTo(R * 0.12, R * (0.05 + k * 0.085), R * 0.21, R * (-0.02 + k * 0.085)); q.stroke(); } });
  // --- dikişler: üst üste binen iki kat naylon ışığı daha az geçirir (koyu ince bant) ---
  const dik = (p, q, w = 3) => { g.strokeStyle = 'rgba(20,20,24,0.20)'; g.lineWidth = w; g.beginPath(); g.moveTo(p[0] * W, p[1] * H); g.lineTo(q[0] * W, q[1] * H); g.stroke(); g.strokeStyle = 'rgba(255,255,255,0.16)'; g.lineWidth = 1; g.beginPath(); g.moveTo(p[0] * W + 1.6, p[1] * H + 1.6); g.lineTo(q[0] * W + 1.6, q[1] * H + 1.6); g.stroke(); hg.strokeStyle = '#9c9c9c'; hg.lineWidth = w + 1; hg.beginPath(); hg.moveTo(p[0] * W, p[1] * H); hg.lineTo(q[0] * W, q[1] * H); hg.stroke(); };
  for (let k = 1; k < GN; k++) dik([k / GN, 0], [k / GN, y1]); for (let j = 0; j <= 4; j++) dik([0, lerpS(y1, y2, j / 4)], [1, lerpS(y1, y2, j / 4)]); for (const f of F.slice(1)) { dik([0, 1], f); dik([1, 1], [1 - f[0], f[1]]); } dik([0.5, y2], [0.5, 1]);
  // köşe takviyeleri ve yaka bantları
  g.fillStyle = 'rgba(20,20,24,0.16)'; for (let k = 0; k < 4; k++) { const r = 1 - k * 0.22; for (const [x, y, sx, sy] of [[0, H, 1, -1], [W, H, -1, -1]]) { g.beginPath(); g.moveTo(x, y); g.lineTo(x + sx * 78 * r, y); g.lineTo(x + sx * 52 * r, y + sy * 62 * r); g.lineTo(x, y + sy * 96 * r); g.fill(); } g.fillRect(0, 0, W, 46 * r); }
  g.strokeStyle = 'rgba(16,16,20,0.42)'; g.lineWidth = 7; g.strokeRect(0, 0, W, H); hg.strokeStyle = '#a8a8a8'; hg.lineWidth = 7; hg.strokeRect(0, 0, W, H);
  // --- buruşukluk: torbada katlanan ince naylonun kırıkları ve köşelerden yayılan yük çizgileri ---
  for (let i = 0; i < 2600; i++) { const x = rng() * W, y = rng() * H, a = rng() * 6.283, l = 5 + rng() * 26; hg.strokeStyle = `rgba(${rng() < 0.5 ? '176,176,176' : '84,84,84'},0.20)`; hg.lineWidth = 1 + rng() * 2; hg.beginPath(); hg.moveTo(x, y); hg.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l * 1.3); hg.stroke(); }
  for (let i = 0; i < 90; i++) { const s = i % 3, x = s === 0 ? 0 : s === 1 ? W : W / 2 + (rng() - 0.5) * W * 0.6, y = s === 2 ? 0 : H, a = s === 0 ? -rng() * 1.5 : s === 1 ? Math.PI + rng() * 1.5 : 1.57 + (rng() - 0.5) * 0.7, l = 90 + rng() * 330; hg.strokeStyle = `rgba(${rng() < 0.5 ? '180,180,180' : '80,80,80'},0.24)`; hg.lineWidth = 2.5; hg.beginPath(); hg.moveTo(x, y); hg.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); hg.stroke(); }
  for (let i = 0; i < 5000; i++) { g.fillStyle = `rgba(${rng() < 0.5 ? '255,255,255' : '0,0,0'},0.028)`; g.fillRect(rng() * W, rng() * H, 1 + rng() * 7, 1); }
  const map = colorTex(c); map.flipY = true; const normal = heightToNormal(canvasHeight(hc), W, H, 1.5, false); normal.flipY = true;
  // ortalama renk (yansımada ve güverteye seken ışıkta kullanılır)
  const k = canvas(8, 8), q = k.getContext('2d'); q.drawImage(c, 0, 0, 8, 8); const d = q.getImageData(0, 0, 8, 8).data, ort = [0, 0, 0]; for (let i = 0; i < 64; i++) for (let j = 0; j < 3; j++) ort[j] += Math.pow(d[i * 4 + j] / 255, 2.2) / 64;
  return { map, normal, ort };
}

// Halat: çift örgü kılıf. fleck verilirse renkli izleyici iplikler eklenir.
// güneş paneli: lacivert-siyah gözeler, ince gümüş hatlar, yatay toplayıcı çubuklar
export function makeSolarTex() {
  const W = 256, H = 256, c = canvas(W, H), g = c.getContext('2d'), rn = mulberry32(12); g.fillStyle = '#0a0f1a'; g.fillRect(0, 0, W, H);
  for (let j = 0; j < 6; j++) for (let i = 0; i < 6; i++) { const x = i * W / 6 + 2, y = j * H / 6 + 2, w = W / 6 - 4, t = rn(); g.fillStyle = `rgb(${11 + t * 7},${17 + t * 9},${34 + t * 14})`; g.beginPath(); g.moveTo(x + 5, y); g.lineTo(x + w - 5, y); g.lineTo(x + w, y + 5); g.lineTo(x + w, y + w - 5); g.lineTo(x + w - 5, y + w); g.lineTo(x + 5, y + w); g.lineTo(x, y + w - 5); g.lineTo(x, y + 5); g.closePath(); g.fill(); g.fillStyle = 'rgba(170,182,196,0.32)'; for (let k = 1; k < 9; k++) g.fillRect(x, y + k * w / 9, w, 0.5); g.fillStyle = 'rgba(196,204,212,0.75)'; for (const k of [0.25, 0.5, 0.75]) g.fillRect(x + w * k, y, 1.1, w); }
  return colorTex(c, 8, false);
}
export function makeRopeTex(fleck) {
  const W = 64, H = 64, c = canvas(W, H), g = c.getContext('2d'), img = g.createImageData(W, H), h = new Float32Array(W * H);
  const fc = fleck ? [parseInt(fleck.slice(1, 3), 16), parseInt(fleck.slice(3, 5), 16), parseInt(fleck.slice(5, 7), 16)] : null;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const u = x / W, v = y / H, a = u * 8 + v * 4, b = u * 8 - v * 4;
    const sa = Math.abs((a % 1 + 1) % 1 - 0.5), sb = Math.abs((b % 1 + 1) % 1 - 0.5);
    const over = (Math.floor(a) + Math.floor(b)) % 2 === 0;
    const hgt = over ? 1 - sa * 1.6 : 1 - sb * 1.6;
    const i = y * W + x; h[i] = hgt;
    let r = 232, gg = 228, bb = 216;
    const sh = 0.72 + 0.28 * hgt;
    if (fc && ((over && mod(Math.floor(a), 4) === 0) || (!over && mod(Math.floor(b), 4) === 2))) { r = fc[0]; gg = fc[1]; bb = fc[2]; }
    img.data[i * 4] = r * sh; img.data[i * 4 + 1] = gg * sh; img.data[i * 4 + 2] = bb * sh; img.data[i * 4 + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  const map = colorTex(c, 4, true);
  const normal = heightToNormal(h, W, H, 1.8, true);
  return { map, normal };
}

// Ahşap (yeke, küpeşte, kapı tahtası): vernikli tik lifleri, v boyunca uzanır
export function makeWoodTex() {
  const W = 256, H = 256, c = canvas(W, H), g = c.getContext('2d'), img = g.createImageData(W, H), p = makePerm(19), h = new Float32Array(W * H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const u = x / W, v = y / H;
    const warp = fbm2(u * 2, v * 2, 2, 3, p) * 0.6;
    const fine = fbm2(u * 48 + warp * 6, v * 3, 256, 3, p) * 0.5 + 0.5, band = fbm2(u * 7 + warp, v * 1, 256, 2, p) * 0.5 + 0.5;
    const t = 0.78 + 0.22 * band + (fine - 0.5) * 0.22, i = y * W + x;
    img.data[i * 4] = 158 * t; img.data[i * 4 + 1] = 96 * t; img.data[i * 4 + 2] = 54 * t; img.data[i * 4 + 3] = 255; h[i] = fine * 0.6 + band * 0.4;
  }
  g.putImageData(img, 0, 0);
  return { map: colorTex(c, 4, true), normal: heightToNormal(h, W, H, 0.5, true) };
}

// Kaya ve ada: renk + normal
export function makeRockTex() {
  const S = 512, c = canvas(S, S), g = c.getContext('2d'), img = g.createImageData(S, S), p = makePerm(63), p2 = makePerm(64), h = new Float32Array(S * S);
  const cell = worley(S, 12, 21);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const u = x / S, v = y / S, i = y * S + x;
    const n = fbm2(u * 6, v * 6, 6, 6, p) * 0.5 + 0.5, m = fbm2(u * 24, v * 24, 24, 4, p2) * 0.5 + 0.5;
    const crack = Math.min(1, cell[i] * 2.2);
    const hgt = n * 0.6 + m * 0.2 + crack * 0.35; h[i] = hgt;
    const t = 0.55 + 0.6 * n + (m - 0.5) * 0.3;
    const warm = fbm2(u * 3 + 9, v * 3, 3, 3, p2) * 0.5 + 0.5;
    img.data[i * 4] = (118 + warm * 34) * t * (0.6 + 0.4 * crack);
    img.data[i * 4 + 1] = (110 + warm * 22) * t * (0.6 + 0.4 * crack);
    img.data[i * 4 + 2] = (98 + warm * 6) * t * (0.6 + 0.4 * crack);
    img.data[i * 4 + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  return { map: colorTex(c, 8, true), normal: heightToNormal(h, S, S, 5.0, true) };
}

// Fener kulesi: kırmızı-beyaz kuşaklar, yağmur izleri
export function makeLighthouseTex() {
  const W = 256, H = 512, c = canvas(W, H), g = c.getContext('2d'), rng = mulberry32(88);
  for (let i = 0; i < 5; i++) { g.fillStyle = i % 2 ? '#b3261f' : '#ece8de'; g.fillRect(0, i * H / 5, W, H / 5 + 1); }
  for (let i = 0; i < 500; i++) { g.fillStyle = `rgba(60,55,50,${0.02 + rng() * 0.05})`; g.fillRect(rng() * W, rng() * H, 1 + rng() * 2, 10 + rng() * 60); }
  // pencereler
  g.fillStyle = '#1b2026';
  for (const y of [0.28, 0.52, 0.76]) { g.fillRect(W * 0.24, H * y, 9, 22); g.fillRect(W * 0.74, H * (y - 0.1), 9, 22); }
  const t = colorTex(c, 4, true); t.flipY = true; return t;
}

// Bayrak (kıçta): Türk bayrağı
export function makeFlagTex() {
  const W = 300, H = 200, c = canvas(W, H), g = c.getContext('2d');
  g.fillStyle = '#e30a17'; g.fillRect(0, 0, W, H);
  g.fillStyle = '#fff'; g.beginPath(); g.arc(W * 0.375, H * 0.5, H * 0.25, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#e30a17'; g.beginPath(); g.arc(W * 0.4167, H * 0.5, H * 0.2, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#fff'; g.beginPath();
  const cx = W * 0.5417, cy = H * 0.5, R = H * 0.125;
  for (let i = 0; i < 10; i++) { const r = i % 2 ? R * 0.382 : R, a = Math.PI + i * Math.PI / 5; g.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r); }
  g.fill();
  const t = colorTex(c, 4); t.flipY = true; return t;
}

// Parçacık lekesi: yumuşak daire
// Serpinti atlası (2×2): 0 tek damla, 1 damla öbeği, 2 uzayan su parmakları, 3 ince pus. Gerçek serpintide tek tek yuvarlak top görünmez:
// binlerce ince damla, aralarında kopan su ipleri ve arkada kalan pus vardır.
export function makeSpriteTex() {
  const S = 128, c = canvas(S * 2, S * 2), g = c.getContext('2d'), rng = mulberry32(4242), gs = () => { let a = 0; for (let i = 0; i < 4; i++) a += rng(); return (a - 2) / 1.15; };
  const nok = (x, y, r, a) => { const q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, `rgba(255,255,255,${a})`); q.addColorStop(0.45, `rgba(255,255,255,${a * 0.6})`); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); };
  const kir = (kx, ky, f) => { g.save(); g.beginPath(); g.rect(kx * S + 1, ky * S + 1, S - 2, S - 2); g.clip(); g.translate(kx * S + S / 2, ky * S + S / 2); f(); g.restore(); };
  kir(0, 0, () => nok(0, 0, S * 0.46, 1));
  kir(1, 0, () => { for (let i = 0; i < 260; i++) { const x = gs() * S * 0.36, y = gs() * S * 0.36, d = Math.hypot(x, y) / (S * 0.5); if (d > 0.96) continue; nok(x, y, 0.8 + rng() * rng() * 4.2, (0.35 + 0.65 * rng()) * (1 - d * 0.7)); } nok(0, 0, S * 0.34, 0.16); });
  kir(0, 1, () => { g.lineCap = 'round'; for (let i = 0; i < 26; i++) { const x = gs() * S * 0.24, y0 = -S * 0.40 + rng() * S * 0.25, y1 = y0 + S * (0.18 + 0.42 * rng()), w = 0.7 + rng() * 2.0; g.strokeStyle = `rgba(255,255,255,${0.20 + 0.5 * rng()})`; g.lineWidth = w; g.beginPath(); g.moveTo(x, y0); g.quadraticCurveTo(x + gs() * 7, (y0 + y1) / 2, x + gs() * 9, y1); g.stroke(); nok(x + gs() * 7, y1 + 3, 1.2 + rng() * 2.6, 0.9); } for (let i = 0; i < 90; i++) nok(gs() * S * 0.34, gs() * S * 0.40, 0.7 + rng() * 2.2, 0.4 + 0.5 * rng()); });
  kir(1, 1, () => { for (let i = 0; i < 34; i++) nok(gs() * S * 0.24, gs() * S * 0.24, S * (0.08 + 0.14 * rng()), 0.10); for (let i = 0; i < 120; i++) nok(gs() * S * 0.34, gs() * S * 0.34, 0.6 + rng() * 1.2, 0.22 * rng()); });
  const t = new THREE.CanvasTexture(c); t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; return t;
}

// Kamara kapısının yanındaki pano: üç gösterge (hız, derinlik, görünür rüzgâr; gerçek değerler), motor panosu, hava ızgarası, hoparlör, priz.
// Göstergeler gündüz güneşte okunan sıvı kristaldir (açık zemin, koyu rakam); gece aynı harita kehribar arka ışıkla yanar.
export function makePanoTex() {
  const c = canvas(512, 256), g = c.getContext('2d'), t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; let last = '';
  const yz = (q, x, y, f, al = 'center', r = '#11150f') => { g.font = f; g.textAlign = al; g.textBaseline = 'middle'; g.fillStyle = r; g.fillText(q, x, y); }, dr = (x, y, r, f) => { g.fillStyle = f; g.beginPath(); g.arc(x, y, r, 0, 6.2832); g.fill(); };
  // motor panosu: devir saati, kontak, düğme, uyarı ışıkları
  g.fillStyle = '#1b1d20'; g.fillRect(384, 0, 128, 128); g.strokeStyle = '#3a3d42'; g.lineWidth = 3; g.strokeRect(387, 3, 122, 122); dr(430, 46, 37, '#8d9096'); dr(430, 46, 33, '#eceae2');
  for (let i = 0; i <= 8; i++) { const a = 2.36 + i * 0.589; g.strokeStyle = '#1a1a1a'; g.lineWidth = i % 2 ? 1.5 : 3; g.beginPath(); g.moveTo(430 + Math.cos(a) * 31, 46 + Math.sin(a) * 31); g.lineTo(430 + Math.cos(a) * 25, 46 + Math.sin(a) * 25); g.stroke(); if (i % 2 === 0) yz(String(i * 5), 430 + Math.cos(a) * 18, 46 + Math.sin(a) * 18, '700 9px Arial'); } g.strokeStyle = '#c0281c'; g.lineWidth = 2.5; g.beginPath(); g.moveTo(430, 46); g.lineTo(430 + Math.cos(2.36) * 27, 46 + Math.sin(2.36) * 27); g.stroke(); dr(430, 46, 4, '#222');
  dr(410, 105, 11, '#9ea1a6'); dr(410, 105, 8, '#3b3d40'); g.fillStyle = '#c9cbce'; g.fillRect(408, 98, 4, 14); dr(446, 105, 10, '#0c0d0e'); dr(446, 105, 7, '#1d5d2c'); for (let i = 0; i < 4; i++) dr(487, 22 + i * 20, 5, ['#5a1c16', '#5a3e12', '#14401e', '#5a1c16'][i]); yz('MOTOR', 484, 108, '700 10px Arial', 'center', '#b9bcc0');
  // hava ızgarası: aşağı bakan kanatlar
  g.fillStyle = '#d6d6d0'; g.fillRect(0, 128, 256, 128); for (let i = 0; i < 7; i++) { const y = 140 + i * 15.5, k = g.createLinearGradient(0, y, 0, y + 13); k.addColorStop(0, '#e6e6e0'); k.addColorStop(0.55, '#b9bab4'); k.addColorStop(0.62, '#15171a'); k.addColorStop(1, '#0c0d0f'); g.fillStyle = k; g.fillRect(16, y, 224, 13); } for (const [x, y] of [[7, 135], [249, 135], [7, 249], [249, 249]]) { dr(x, y, 4, '#8f9296'); g.strokeStyle = '#4a4c50'; g.lineWidth = 1.4; g.beginPath(); g.moveTo(x - 3, y - 1); g.lineTo(x + 3, y + 1); g.stroke(); }
  // hoparlör ve priz
  g.fillStyle = '#d9d9d3'; g.fillRect(256, 128, 256, 128); dr(320, 192, 60, '#c9cac5'); dr(320, 192, 54, '#16181b'); for (let y = -48; y <= 48; y += 8) for (let x = -48; x <= 48; x += 8) if (x * x + y * y < 2300) dr(320 + x + (y / 8 % 2 ? 4 : 0), 192 + y, 2.2, '#4b4e53'); dr(448, 192, 40, '#111315'); dr(448, 192, 31, '#2a2c30'); dr(448, 192, 24, '#0a0b0c'); yz('12V', 448, 192, '700 15px Arial', 'center', '#7d8086');
  function draw(hiz, der, aci, rkn) {
    const key = hiz + '|' + der + '|' + aci + '|' + rkn; if (key === last) return; last = key;
    for (let i = 0; i < 3; i++) { const x = i * 128, k = g.createLinearGradient(0, 0, 0, 128); k.addColorStop(0, '#b4bda9'); k.addColorStop(1, '#9fa996'); g.fillStyle = k; g.fillRect(x, 0, 128, 128); g.strokeStyle = 'rgba(20,24,18,0.5)'; g.lineWidth = 2; g.strokeRect(x + 4, 4, 120, 120); }
    yz('HIZ', 14, 18, '700 17px Arial', 'left'); yz('kn', 114, 18, '700 17px Arial', 'right'); yz(hiz, 64, 74, '700 62px "Arial Narrow", Arial'); yz('DERİNLİK', 142, 18, '700 17px Arial', 'left'); yz('m', 242, 18, '700 17px Arial', 'right'); yz(der, 192, 74, '700 ' + (der.length > 3 ? 50 : 62) + 'px "Arial Narrow", Arial');
    yz('RÜZGÂR', 270, 18, '700 17px Arial', 'left'); yz(Math.abs(aci) + '°', 320, 56, '700 42px "Arial Narrow", Arial'); yz(rkn + ' kn', 320, 98, '700 30px "Arial Narrow", Arial'); g.fillStyle = '#11150f'; g.beginPath(); if (aci >= 0) { g.moveTo(374, 46); g.lineTo(374, 66); g.lineTo(362, 56); } else { g.moveTo(266, 46); g.lineTo(266, 66); g.lineTo(278, 56); } g.fill();
    t.needsUpdate = true;
  }
  draw('0.0', '--', 0, '0'); return { tex: t, draw };
}

// Pusula kartı: her beş derecede çizgi, otuz derecede sayı, kuzeyde kırmızı uçlu ok. Kart teknede değil, kuzeyde sabittir (main.js döndürür)
export function makePusulaTex() {
  const S = 256, c = canvas(S, S), g = c.getContext('2d'); g.fillStyle = '#0b0d0f'; g.fillRect(0, 0, S, S); g.translate(S / 2, S / 2); g.textAlign = 'center'; g.textBaseline = 'middle';
  for (let d = 0; d < 360; d += 5) { const b = d % 30 === 0 ? 20 : d % 10 === 0 ? 13 : 7; g.save(); g.rotate(d * Math.PI / 180); g.strokeStyle = d === 0 ? '#ff5a3c' : '#f1efe6'; g.lineWidth = d % 30 === 0 ? 3.6 : d % 10 === 0 ? 2.4 : 1.5; g.beginPath(); g.moveTo(0, -122); g.lineTo(0, -122 + b); g.stroke(); if (d % 30 === 0) { const y = { 0: 'N', 90: 'E', 180: 'S', 270: 'W' }[d]; g.fillStyle = d === 0 ? '#ff6a48' : '#f6f4ec'; g.font = y ? '700 40px Arial, sans-serif' : '700 25px Arial, sans-serif'; g.fillText(y || String(d / 10), 0, y ? -78 : -84); } g.restore(); }
  g.fillStyle = '#c9c6bb'; g.beginPath(); g.moveTo(0, -52); g.lineTo(9, 0); g.lineTo(0, 46); g.lineTo(-9, 0); g.closePath(); g.fill(); g.fillStyle = '#d8442a'; g.beginPath(); g.moveTo(0, -52); g.lineTo(9, 0); g.lineTo(-9, 0); g.closePath(); g.fill(); g.fillStyle = '#8a8d90'; g.beginPath(); g.arc(0, 0, 7, 0, 7); g.fill();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}

// Gösterge ekranı (direk üstü): hız / rüzgâr; her karede değil, değer değişince yeniden çizilir
export function makeInstrumentTex() {
  const c = canvas(256, 128), g = c.getContext('2d');
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  let last = '';
  function draw(spd, hdg) {
    const key = spd + '|' + hdg; if (key === last) return; last = key;
    g.fillStyle = '#05080a'; g.fillRect(0, 0, 256, 128);
    g.fillStyle = '#ffb84a'; g.font = '700 62px "Arial Narrow", Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(spd, 68, 70); g.fillText(hdg, 190, 70);
    g.font = '600 17px Arial, sans-serif'; g.fillStyle = '#c98a2a'; g.fillText('HIZ kn', 68, 18); g.fillText('ROTA', 190, 18);
    t.needsUpdate = true;
  }
  draw('0.0', '000');
  return { tex: t, draw };
}
