// Prosedürel dokular ve normal haritaları. Hiçbir görsel dosya yok: hepsi burada hesaplanır.
import { THREE, mulberry32 } from './lib.js';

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
export function makeFoamTex() {
  const S = 256, a = worley(S, 7, 3), b = worley(S, 17, 8), c = worley(S, 41, 13), p = makePerm(55), p2 = makePerm(56), d = new Uint8Array(S * S * 4);
  const f = new Float32Array(S * S), g = new Float32Array(S * S);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const i = y * S + x, u = x / S, v = y / S;
    // hücreleri düzensizleştir: örnekleme noktasını gürültüyle kaydır
    const wx = fbm2(u * 4, v * 4, 4, 3, p) * 26, wy = fbm2(u * 4 + 5.2, v * 4 + 1.3, 4, 3, p2) * 26;
    const j = (mod(Math.round(y + wy), S)) * S + mod(Math.round(x + wx), S), k = (mod(Math.round(y + wy * 0.5), S)) * S + mod(Math.round(x + wx * 0.5), S);
    const n = fbm2(u * 6, v * 6, 6, 4, p) * 0.5 + 0.5;
    f[i] = (1 - a[j] * 1.25) * 0.42 + (1 - b[k] * 1.4) * 0.30 + (1 - c[i] * 1.5) * 0.16 + n * 0.55;
    g[i] = (1 - c[k] * 1.6) * 0.6 + (1 - b[j] * 1.4) * 0.25 + n * 0.3;
  }
  normalize01(f); normalize01(g);
  for (let i = 0; i < S * S; i++) { d[i * 4] = f[i] * 255; d[i * 4 + 1] = g[i] * 255; d[i * 4 + 2] = 0; d[i * 4 + 3] = 255; }
  return dataTex(d, S, S);
}

// ---------- tuval (canvas) tabanlı renk dokuları ----------
function canvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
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

// Borda: u boyunca tekne boyu (sol yarı sancak, sağ yarı iskele), v yükseklik (-0.6 .. 1.15 m)
export function makeHullTex(name) {
  const W = 2048, H = 256, c = canvas(W, H), g = c.getContext('2d');
  const yOf = (m) => H - ((m + 0.6) / 1.75) * H;       // metre -> piksel (v yukarı)
  const rng = mulberry32(9);
  g.fillStyle = '#f2f1ec'; g.fillRect(0, 0, W, H);                       // jelkot beyazı
  g.fillStyle = '#7a1d1d'; g.fillRect(0, yOf(0.035), W, H - yOf(0.035)); // zehirli boya (karina)
  g.fillStyle = '#14294a'; g.fillRect(0, yOf(0.135), W, yOf(0.035) - yOf(0.135)); // su hattı şeridi
  g.fillStyle = '#b8892f'; g.fillRect(0, yOf(0.155), W, 2);
  // hafif kir ve akıntı izleri
  for (let i = 0; i < 260; i++) {
    const x = rng() * W, y0 = yOf(0.2 + rng() * 0.5), len = 8 + rng() * 40;
    g.fillStyle = `rgba(90,96,100,${0.015 + rng() * 0.03})`; g.fillRect(x, y0, 1 + rng() * 2, len);
  }
  for (let i = 0; i < 1400; i++) {
    g.fillStyle = `rgba(${rng() < 0.5 ? '50,70,60' : '120,50,40'},${0.03 + rng() * 0.07})`;
    g.fillRect(rng() * W, yOf(0.02 - rng() * 0.5), 2 + rng() * 6, 2 + rng() * 5);
  }
  // tekne adı: kıç omuzluklarda, iki bordada da düz okunur
  g.font = 'italic 700 34px Georgia, "Times New Roman", serif'; g.textBaseline = 'middle';
  const yT = yOf(0.52);
  g.fillStyle = '#14294a';
  g.textAlign = 'left'; g.fillText(name, W * 0.5 * 0.085, yT);
  g.textAlign = 'right'; g.fillText(name, W - W * 0.5 * 0.085, yT);
  const t = colorTex(c); t.flipY = true;
  return t;
}

// Güverte: plan görünüşü. regions(x, z) -> 0 jelkot, 1 kaymaz, 2 tik
export function makeDeckTex(regions, xHalf, zMin, zMax) {
  const W = 1024, H = 2816, c = canvas(W, H), g = c.getContext('2d'), h = new Float32Array(W * H);
  const img = g.createImageData(W, H), rc = canvas(W, H), rg = rc.getContext('2d'), rimg = rg.createImageData(W, H);
  const p = makePerm(31), p2 = makePerm(77);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const mx = (x / W * 2 - 1) * xHalf, mz = zMin + (y / H) * (zMax - zMin), i = (y * W + x) * 4;
    const reg = regions(mx, mz);
    let r, gg, b, hgt = 0.5, rough = 0.42;
    if (reg === 2) {
      // tik kaplama: 50 mm çıta, siyah derz, lif dokusu
      const plank = mx / 0.05, pi = Math.floor(plank), pf = plank - pi;
      const seam = pf < 0.08 || pf > 0.92;
      const grain = fbm2(mx * 70 + pi * 7.3, mz * 6, 256, 3, p) * 0.5 + 0.5;
      const tone = 0.90 + 0.10 * (((pi * 9301 + 49297) % 233) / 233) + (grain - 0.5) * 0.22;
      const butt = Math.abs(((mz + pi * 0.63) % 2.3 + 2.3) % 2.3 - 1.15) < 0.003;
      if (seam || butt) { r = 44; gg = 38; b = 33; hgt = 0.3; rough = 0.7; }
      else { r = 168 * tone; gg = 124 * tone; b = 84 * tone; hgt = 0.55 + (grain - 0.5) * 0.2; rough = 0.72; }
    } else if (reg === 1) {
      // kaymaz güverte: elmas desen
      const sq = 0.012, a = (mx + mz) / sq, bq = (mx - mz) / sq;
      const dmn = Math.max(Math.abs(a - Math.floor(a) - 0.5), Math.abs(bq - Math.floor(bq) - 0.5));
      const bump = dmn < 0.32 ? 1 : 0;
      const v = 216 + bump * 7;
      r = v * 0.98; gg = v * 0.99; b = v * 0.97; hgt = 0.38 + bump * 0.4; rough = 0.78;
    } else { r = 238; gg = 238; b = 234; hgt = 0.5; rough = 0.32; }
    img.data[i] = r; img.data[i + 1] = gg; img.data[i + 2] = b; img.data[i + 3] = 255;
    h[y * W + x] = hgt;
    rimg.data[i] = 255; rimg.data[i + 1] = rough * 255; rimg.data[i + 2] = 0; rimg.data[i + 3] = 255;
  }
  g.putImageData(img, 0, 0); rg.putImageData(rimg, 0, 0);
  const map = colorTex(c); map.flipY = false;
  const normal = heightToNormal(h, W, H, 1.6, false);
  const rough = new THREE.CanvasTexture(rc); rough.flipY = false; rough.anisotropy = 4;
  return { map, normal, rough };
}

// Yelken bezi: yatay paneller, dikişler, balenalar, camadan sıraları, yelken numarası
// back: ana yelkenin sancak yüzü. Numaralar iki yüzde ayrı yükseklikte durur (sancak üstte); öbür yüzünki bezden soluk ve ters görünür.
export function makeSailTex(kind, back = false) {
  const W = 512, H = 1024, c = canvas(W, H), g = c.getContext('2d'), hc = canvas(W, H), hg = hc.getContext('2d');
  const rng = mulberry32(kind === 'main' ? 5 : 6);
  g.fillStyle = '#eeebe2'; g.fillRect(0, 0, W, H);
  hg.fillStyle = '#808080'; hg.fillRect(0, 0, W, H);
  const panels = kind === 'main' ? 13 : 11;
  for (let i = 0; i < panels; i++) {
    const y0 = H - (i + 1) * H / panels, tone = 232 + Math.floor(rng() * 10);
    g.fillStyle = `rgb(${tone},${tone - 2},${tone - 9})`; g.fillRect(0, y0, W, H / panels);
    g.fillStyle = 'rgba(150,147,136,0.32)'; g.fillRect(0, y0, W, 1.5);        // dikiş
    g.fillStyle = 'rgba(255,255,255,0.22)'; g.fillRect(0, y0 + 2, W, 1);
    hg.fillStyle = '#909090'; hg.fillRect(0, y0 - 1, W, 3);
  }
  // dokuma izi
  for (let i = 0; i < 9000; i++) { g.fillStyle = `rgba(${rng() < 0.5 ? '255,255,255' : '150,148,138'},0.05)`; g.fillRect(rng() * W, rng() * H, 1 + rng() * 10, 1); }
  if (kind === 'main') {
    // balenalar (güngörmezden içeri)
    for (const v of [0.3, 0.5, 0.68, 0.84]) {
      const y = H * (1 - v);
      g.fillStyle = 'rgba(120,120,122,0.28)'; g.fillRect(W * 0.18, y - 2, W * 0.82, 4);
      hg.fillStyle = '#a2a2a2'; hg.fillRect(W * 0.18, y - 3, W * 0.82, 6);
    }
    // camadan sıraları (matafyonlar) ve takviyeler
    for (const v of [0.15, 0.30]) {
      const y = H * (1 - v);
      g.fillStyle = 'rgba(222,218,206,0.75)'; g.fillRect(0, y - 7, W, 14);
      for (let x = 24; x < W; x += 44) { g.fillStyle = '#6c6f73'; g.beginPath(); g.arc(x, y, 3.2, 0, 7); g.fill(); g.fillStyle = '#20262c'; g.beginPath(); g.arc(x, y, 1.4, 0, 7); g.fill(); }
      hg.fillStyle = '#8c8c8c'; hg.fillRect(0, y - 7, W, 14);
    }
    // yelken numarası ve sınıf işareti. Doku eni altabaşo boyu, yüksekliği orsa yakası kadar: harfler yatayda genişletilir ki
    // yelkende doğal oranda dursun (0,30 m harf yüksekliği). Yazı o yükseklikteki kirişe sığacak yerde, orsa tarafında durur.
    g.fillStyle = '#b3202a'; g.font = '700 46px Arial, "Helvetica Neue", sans-serif'; g.textAlign = 'center';
    const txt = (str, y, wide, mirror, alpha) => { const sx = wide * W / Math.max(1, g.measureText(str).width); g.save(); g.globalAlpha = alpha; g.translate(W * 0.285, y); g.scale(mirror ? -sx : sx, 1); g.fillText(str, 0, 0); g.restore(); };
    txt('TUR', H * 0.436, 0.24, true, back ? 1 : 0.17); txt('1923', H * 0.482, 0.29, true, back ? 1 : 0.17);          // sancak yüzü (üstte)
    txt('TUR', H * 0.570, 0.24, false, back ? 0.17 : 1); txt('1923', H * 0.616, 0.29, false, back ? 0.17 : 1);        // iskele yüzü (altta)
    g.strokeStyle = '#14294a'; g.lineWidth = 6; g.beginPath(); g.moveTo(W * 0.13, H * 0.362); g.quadraticCurveTo(W * 0.26, H * 0.318, W * 0.39, H * 0.362); g.stroke();
    g.beginPath(); g.moveTo(W * 0.16, H * 0.380); g.quadraticCurveTo(W * 0.26, H * 0.344, W * 0.36, H * 0.380); g.stroke();
  } else {
    // UV koruma şeridi (güngörmez ve altabaşo)
    g.fillStyle = 'rgba(20,41,74,0.92)'; g.fillRect(0, H - 34, W, 34);
  }
  // köşe takviyeleri
  g.fillStyle = 'rgba(200,196,182,0.85)';
  g.beginPath(); g.moveTo(0, H); g.lineTo(W * 0.24, H); g.lineTo(0, H * 0.9); g.fill();
  const map = colorTex(c); map.flipY = true;
  const normal = heightToNormal(canvasHeight(hc), W, H, 1.6, false); normal.flipY = true;
  return { map, normal };
}

// Halat: çift örgü kılıf. fleck verilirse renkli izleyici iplikler eklenir.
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
export function makeSpriteTex() {
  const S = 64, c = canvas(S, S), g = c.getContext('2d'), gr = g.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.35, 'rgba(255,255,255,0.65)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, S, S);
  const t = new THREE.CanvasTexture(c); return t;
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
