// Öteki yelkenliler: denizde seyreden ve rıhtıma bağlı tekneler. Oyundaki on tekne tasarımının hafifletilmiş ağları (assets/tekneler.json,
// tools/assets/tekne_lod.py): gövde, güverte, kamara, arma, yelken ve üstünde ekibi. Renk, pürüzlülük ve ortam örtülmesi köşededir.
import { THREE, U } from './lib.js';
import { loadJSON, loadPixels } from './assets.js';
import { patchMaterial } from './boatmodel.js';

// Ekip ağında kim nerede: birbirine değen üçgenler bir kişidir. Köşeye kişinin ekseni (x, z), başının tepesi ve sırası yazılır; kıpırtı gölgelendiricide
function kisiler(g) {
  const P = g.attributes.position, I = g.index, n = P.count, U0 = new Int32Array(n).map((_, i) => i), kok = (i) => { while (U0[i] !== i) i = U0[i] = U0[U0[i]]; return i; }, H = new Map();
  for (let i = 0; i < n; i++) { const k = Math.round(P.getX(i) * 500) + ',' + Math.round(P.getY(i) * 500) + ',' + Math.round(P.getZ(i) * 500), j = H.get(k); if (j === undefined) H.set(k, i); else U0[kok(i)] = kok(j); } for (let i = 0; i < I.count; i += 3) { const a = kok(I.getX(i)); U0[kok(I.getX(i + 1))] = a; U0[kok(I.getX(i + 2))] = a; }
  const B = new Map(); for (let i = 0; i < n; i++) { const k = kok(i); let b = B.get(k); if (!b) B.set(k, b = { x: 0, z: 0, n: 0, y: -9 }); b.x += P.getX(i); b.z += P.getZ(i); b.n++; b.y = Math.max(b.y, P.getY(i)); } const L = []; for (const b of [...B.values()].sort((p, q) => q.n - p.n)) { b.x /= b.n; b.z /= b.n; let en = null, eu = 1e9; for (const k of L) { const u = Math.hypot(k.x - b.x, k.z - b.z); if (u < eu) { eu = u; en = k; } } if (en && (eu < 0.42 || b.n < 90)) { b.k = en; en.y = Math.max(en.y, b.y); } else { b.k = b; L.push(b); } }
  const A = new Float32Array(n * 4); for (let i = 0; i < n; i++) { const k = B.get(kok(i)).k; A[i * 4] = k.x; A[i * 4 + 1] = k.z; A[i * 4 + 2] = k.y; A[i * 4 + 3] = L.indexOf(k) * 1.7 + 0.37 * k.z; } g.setAttribute('aKis', new THREE.BufferAttribute(A, 4)); return L.length;
}
// duran kişinin kıpırtısı: göğüs ve baş ayrı ayrı döner, ağırlık yer değiştirir, arada el kalkar
const KIPIR = /* glsl */`
attribute vec4 aKis; uniform float uTime;
vec2 kipirAci(vec3 p) { float T = uTime * (0.8 + 0.4 * fract(aKis.w * 2.7)) + aKis.w * 37.0, d = aKis.z - p.y; return vec2((0.20 * sin(T * 0.31) + 0.17 * sin(T * 0.77 + 1.3) + 0.06 * sin(T * 1.9)) * smoothstep(0.85, 0.35, d) + smoothstep(0.31, 0.21, d) * (0.42 * sin(T * 0.53 + 2.1) + 0.18 * sin(T * 1.27)), T); }
vec3 kipirN(vec3 p, vec3 n) { float a = kipirAci(p).x, c = cos(a), s = sin(a); return vec3(n.x * c + n.z * s, n.y, n.z * c - n.x * s); }
vec3 kipirP(vec3 p) { vec2 k = kipirAci(p); float c = cos(k.x), s = sin(k.x), T = k.y, d = aKis.z - p.y, g = smoothstep(0.90, 0.40, d); vec2 q = p.xz - aKis.xy; float kol = smoothstep(0.18, 0.25, length(q)) * smoothstep(0.34, 0.60, d) * smoothstep(1.02, 0.86, d) * smoothstep(0.45, 0.95, sin(T * 0.37 + (q.x > 0.0 ? 1.9 : 0.0)));
  q = vec2(q.x * c + q.y * s, q.y * c - q.x * s); return vec3(aKis.x + q.x + 0.022 * sin(T * 0.43) * g, p.y + kol * (0.10 + 0.035 * sin(T * 4.6)), aKis.y + q.y + 0.020 * sin(T * 0.37 + 0.7) * g); }`;

export const PARCA = ['kaba', 'ince', 'seyir', 'ekip', 'bagli', 'orta'];

// { b76: { kaba, ince, seyir, ekip, bagli }, … }: her biri BufferGeometry (gerçek metre; x sancak, z kıç, y = 0 su)
export async function loadTekneler() {
  const [D, r] = await Promise.all([loadJSON('tekneler.json'), loadPixels('tekneler.webp')]), ham = atob(D.veri), B = new Uint8Array(ham.length); for (let i = 0; i < ham.length; i++) B[i] = ham.charCodeAt(i); D.veri = null;
  const R = {};
  for (const T of D.tekne) {
    const o = R[T.id] = {};
    for (const ad of PARCA) {
      const k = T[ad]; if (!k) continue; const n = k.n, q = new Uint16Array(B.buffer, k.of[0], n * 3), P = new Float32Array(n * 3), g = new THREE.BufferGeometry(); for (let i = 0; i < n; i++) for (let c = 0; c < 3; c++) P[i * 3 + c] = k.mn[c] + q[i * 3 + c] / 65535 * (k.mx[c] - k.mn[c]);
      g.setAttribute('position', new THREE.BufferAttribute(P, 3)); const nn = new Int8Array(n * 4), n3 = new Int8Array(B.buffer, k.of[1], n * 3); for (let i = 0; i < n; i++) { nn[i * 4] = n3[i * 3]; nn[i * 4 + 1] = n3[i * 3 + 1]; nn[i * 4 + 2] = n3[i * 3 + 2]; } g.setAttribute('normal', new THREE.BufferAttribute(nn, 4, true)); g.setAttribute('renk', new THREE.BufferAttribute(new Uint8Array(B.buffer.slice(k.of[2], k.of[2] + n * 4)), 4, true));
      let uv = null; if (k.uv) { uv = new Uint16Array(n * 2); for (let i = 0; i < n; i++) uv.set(k.uv, i * 2); } else uv = new Uint16Array(B.buffer.slice(k.of[4], k.of[4] + n * 4)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2, true));
      g.setIndex(new THREE.BufferAttribute(new Uint16Array(B.buffer.slice(k.of[3], k.of[3] + k.u * 6)), 1)); if (ad === 'ekip') kisiler(g); o[ad] = g;
    }
  }
  const t = new THREE.DataTexture(new Uint8Array(r.d.buffer), r.w, r.h, THREE.RGBAFormat, THREE.UnsignedByteType); t.colorSpace = THREE.SRGBColorSpace; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; t.onUpdate = () => { t.image.data = null; t.onUpdate = null; };
  return { tekne: R, doku: t };
}

// renk: rgb sRGB; a: pürüzlülük x 0,49, metalse + 0,51. yelken: kumaşın içinden gün ışığı geçer
export function tekneMalzeme(doku, yelken, o) {
  const m = patchMaterial(new THREE.MeshStandardMaterial({ color: 0xffffff, map: doku, roughness: 0.6, metalness: 0, side: yelken ? THREE.DoubleSide : THREE.FrontSide }), Object.assign({ mask: 0.2 }, o || {})), f0 = m.onBeforeCompile, k0 = m.customProgramCacheKey.bind(m);
  m.customProgramCacheKey = () => 'tekne' + (yelken ? 'y' : '') + k0(); m.onBeforeCompile = (sh, r) => {
    f0(sh, r);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 renk; varying vec4 vRenk;').replace('#include <begin_vertex>', '#include <begin_vertex>\n  vRenk = vec4(renk.rgb * (renk.rgb * (renk.rgb * 0.305306 + 0.682171) + 0.012523), renk.a);');
    if (o && o.ekip) { sh.uniforms.uTime = U.uTime; sh.vertexShader = sh.vertexShader.replace('void main() {', KIPIR + '\nvoid main() {').replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\n  objectNormal = kipirN(position, objectNormal);').replace('#include <begin_vertex>', '#include <begin_vertex>\n  transformed = kipirP(position);'); }
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec4 vRenk;').replace('#include <map_fragment>', '#include <map_fragment>\n  diffuseColor.rgb *= vRenk.rgb;').replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n  float metalK = step(0.5, vRenk.a); roughnessFactor = clamp((vRenk.a - 0.51 * metalK) / 0.49, 0.05, 1.0);').replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\n  metalnessFactor = metalK;');
    if (yelken) sh.fragmentShader = sh.fragmentShader.replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
  #if NUM_DIR_LIGHTS > 0
  reflectedLight.directDiffuse += directionalLights[0].color * max(dot(-geometryNormal, directionalLights[0].direction), 0.0) * 0.34 * BRDF_Lambert(material.diffuseColor);
  #endif`);
  };
  return m;
}

// ---- denizde seyreden tekneler ----
// Her biri ayrı tasarımdır ve oyuncunun teknesiyle aynı olmaz. İnce donanım yalnız yakında, ekip 600 m'ye kadar çizilir.
export const FILO = ['b76', 'b104', 'b55', 'b137', 'b86', 'b65', 'b116', 'b125', 'b95', 'b152'];
export function createFilo(T, scene, n) {
  const mG = tekneMalzeme(T.doku, false), mY = tekneMalzeme(T.doku, true), mE = tekneMalzeme(T.doku, false, { ekip: true }), L = [], grup = new THREE.Group(); scene.add(grup);
  for (let i = 0; i < n; i++) { const g = new THREE.Group(), o = { g, once: new THREE.Matrix4(), uz: 0, id: null, kaba: new THREE.Mesh(undefined, mG), ince: new THREE.Mesh(undefined, mG), seyir: new THREE.Mesh(undefined, mY), ekip: new THREE.Mesh(undefined, mE) }; g.rotation.order = 'YXZ'; for (const a of ['kaba', 'ince', 'seyir', 'ekip']) { o[a].visible = false; g.add(o[a]); } grup.add(g); L.push(o); }
  return {
    grup, L, M: { filoG: mG, filoY: mY, filoE: mE },
    sec(i, id) { const o = L[i], G = T.tekne[id]; if (o.id === id || !G) return; o.id = id; for (const a of ['kaba', 'ince', 'seyir', 'ekip']) { o[a].geometry = G[a]; if (!G[a].boundingSphere) G[a].computeBoundingSphere(); if (!G[a].boundingBox) G[a].computeBoundingBox(); } o.kaba.visible = o.seyir.visible = true; },
    // camadan (0…1): sert havada yelken küçülür. b: konum, yön, yatma; yan: +1 yelken sancakta (rüzgâr iskeleden) … -1 yelken iskelede
    yaz(i, b, bas, yan, d, camadan) { const o = L[i], g = o.g; g.position.set(b.x, b.y, b.z); g.rotation.set(bas, -b.psi, -b.heel, 'YXZ'); o.seyir.scale.x = Math.abs(yan) < 0.04 ? 0.04 * (yan < 0 ? -1 : 1) : yan; o.seyir.scale.y = camadan; o.seyir.position.y = 0.18 * o.seyir.geometry.boundingBox.max.y * (1 - camadan); o.ekip.scale.x = yan < 0 ? -1 : 1; o.ince.visible = d < 170; o.ekip.visible = d < 600 && Math.abs(yan) > 0.5; },
  };
}

// ---- rıhtıma bağlı tekneler ----
// sokak.js bunları çok örnekli basar. Ağ ortalanır ve pruvası +z'ye çevrilir; borda adsız dokuya kaydırılır (HB: o dokunun başladığı yer).
const HB = 1624 / 2264; export const BORDA_V = HB - 0.5 / 2264;
// bağ: kıç halatları rıhtıma, baştan suya inen demir zinciri, iki yanda usturmaçalar (yalnız ince donanımla, yakında görünür)
function bagTakimi(boy, en, yari) {
  const P = [], N = [], R = [], I = [], kose = (p, n, c) => { P.push(...p); N.push(...n.map((v) => Math.round(v * 127)), 0); R.push(...c, 150); };
  const boru = (a, b, r, c, seg = 4) => { const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(...d), y = d.map((v) => v / l), u = Math.abs(y[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0]; let x = [y[1] * u[2] - y[2] * u[1], y[2] * u[0] - y[0] * u[2], y[0] * u[1] - y[1] * u[0]]; const k = Math.hypot(...x); x = x.map((v) => v / k); const z = [x[1] * y[2] - x[2] * y[1], x[2] * y[0] - x[0] * y[2], x[0] * y[1] - x[1] * y[0]], o = P.length / 3;
    for (let i = 0; i <= seg; i++) { const t = i / seg * 6.2832, n = [0, 1, 2].map((q) => x[q] * Math.cos(t) + z[q] * Math.sin(t)); for (const e of [a, b]) kose([0, 1, 2].map((q) => e[q] + n[q] * r), n, c); } for (let i = 0; i < seg; i++) { const q = o + i * 2; I.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); } };
  // usturmaça: iki ucu yuvarlak silindir; uçlarındaki halat gözleri koyu lastik, gövde çıplak PVC ya da lacivert kılıf
  const balon = (x, y, z, r, h, c, uc) => { const o = P.length / 3, K = [[-h - r * 0.75, 0.16, -0.9, 1], [-h - r * 0.55, 0.42, -0.85, 1], [-h - r * 0.34, 0.72, -0.62, 0], [-h, 0.97, -0.2, 0], [0, 1, 0, 0], [h, 0.97, 0.2, 0], [h + r * 0.34, 0.72, 0.62, 0], [h + r * 0.55, 0.42, 0.85, 1], [h + r * 0.75, 0.16, 0.9, 1]], m = 9; for (const [dy, k, ny, u] of K) for (let i = 0; i <= m; i++) { const a = i / m * 6.2832, e = Math.sqrt(1 - ny * ny); kose([x + Math.cos(a) * r * k, y + dy, z + Math.sin(a) * r * k], [Math.cos(a) * e, ny, Math.sin(a) * e], u ? uc : c); } for (let j = 0; j < K.length - 1; j++) for (let i = 0; i < m; i++) { const q = o + j * (m + 1) + i; I.push(q, q + m + 1, q + 1, q + 1, q + m + 1, q + m + 2); } };
  const L = boy / 2, y = 0.55 + 0.045 * boy, h = en / 2, kilif = Math.round(boy * 10) % 2 ? [34, 48, 84] : [188, 190, 188]; for (const s of [-1, 1]) { boru([s * h * 0.62, y, -L + 0.25], [s * h * 1.05, y * 0.5 + 0.55 - 0.10, -L - 1.0], 0.012, [222, 216, 198]); boru([s * h * 1.05, y * 0.5 + 0.45, -L - 1.0], [s * h * 1.35, 1.12, -L - 2.3], 0.012, [222, 216, 198]); for (const z of [-0.20, -0.02, 0.15]) { const t = 0.085 + 0.0028 * boy, h2 = 0.26 + 0.008 * boy, x = s * (yari(z * boy, y) + t * 0.9), ym = y - 0.16 - h2; balon(x, ym, z * boy, t, h2, kilif, [26, 40, 78]); boru([x, ym + h2 + t * 0.55, z * boy], [x - s * 0.12, y + 0.45, z * boy], 0.007, [196, 194, 184]); } }
  boru([0.05, y + 0.25, L - 0.05], [0.05, -0.9, L + 3.4], 0.016, [120, 124, 128]); return { P, N, R, I };
}
export function limanAg(T, id, parca, boy, en) {
  const G = parca.map((a) => T.tekne[id][a]), n = G.reduce((t, g) => t + g.attributes.position.count, 0), P = new Float32Array(n * 3), N = new Int8Array(n * 4), R = new Uint8Array(n * 4), U2 = new Uint16Array(n * 2), I = []; let o = 0; const kay = 0.25 * boy / 7.6, dv = Math.round(HB * 65535);
  for (const g of G) {
    const p = g.attributes.position.array, m = g.attributes.normal.array, r = g.attributes.renk.array, u = g.attributes.uv.array, k = g.attributes.position.count;
    for (let i = 0; i < k; i++) { const j = o + i; P[j * 3] = -p[i * 3]; P[j * 3 + 1] = p[i * 3 + 1]; P[j * 3 + 2] = -(p[i * 3 + 2] + kay); N[j * 4] = -m[i * 4]; N[j * 4 + 1] = m[i * 4 + 1]; N[j * 4 + 2] = -m[i * 4 + 2]; U2[j * 2] = u[i * 2]; U2[j * 2 + 1] = u[i * 2 + 1] < 18525 ? u[i * 2 + 1] + dv : u[i * 2 + 1]; }
    R.set(r, o * 4); for (const i of g.index.array) I.push(i + o); o += k;
  }
  if (!parca.includes('ince')) return { tekne: true, P, N, R, U: U2, I: new Uint16Array(I) };
  const kp = T.tekne[id].kaba.attributes.position.array, yari = (z, y) => { let e = 0; for (let i = 0; i < kp.length; i += 3) if (Math.abs(-(kp[i + 2] + kay) - z) < 0.45 && kp[i + 1] > y * 0.35 && kp[i + 1] < y + 0.15) e = Math.max(e, Math.abs(kp[i])); return e || en * 0.45; };
  const b = bagTakimi(boy, en, yari), m = b.P.length / 3, u = T.tekne[id].ince.attributes.uv.array, kat = (A, B) => { const r = new A.constructor(A.length + B.length); r.set(A); r.set(B, A.length); return r; }; const u2 = new Uint16Array(m * 2); for (let i = 0; i < m; i++) { u2[i * 2] = u[0]; u2[i * 2 + 1] = u[1]; }
  return { tekne: true, P: kat(P, b.P), N: kat(N, b.N), R: kat(R, b.R), U: kat(U2, u2), I: new Uint16Array([...I, ...b.I.map((i) => i + n)]) };
}
