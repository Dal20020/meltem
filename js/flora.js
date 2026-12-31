// Bitki örtüsü: Blender'da dal dal, iğne iğne kurulup basılmış ağaçlar (kızılçam, zeytin, selvi, çınar, palmiye) ve çalılar (maki, katırtırnağı).
// Her ağaç 4-8 yönden, altı ayrı ışıkla basılmıştır (assets/bitki_*); oyunda güneş hangi yöndeyse o ışıklar karışır: ağacın aydınlık ve
// gölgeli yüzü, yapraktan süzülen ışık gerçektir. Çizimde kameraya dönen tek yüzey kullanılır; en yakın iki bakış noktalı geçişle karışır.
// Yerleşim: 328 m'lik parsellerde, konumdan türeyen karmayla: aynı yere her gelişte aynı ağaç durur. Yükseklik kabartma önbelleğinden okunur.
import { THREE, U, uni, pick, clamp } from './lib.js';
import { OCC_SHADOW, TERRAIN_SHADOW, CLOUD_SHADOW } from './prims.js';
import { LAND_GLSL } from './relief.js';

const CELLS = 6;                                   // parsel = 6 × 6 harita hücresi (328 m)
const R_TREE = 2500, R_BUSH = 620;                 // ağaçların ve çalıların görüldüğü uzaklık (m)

// tür sırası: 0-2 çam, 3-4 zeytin, 5 selvi, 6 çınar, 7 palmiye, 8 fıstık, 9 limon, 10 ardıç, 11 ağaç boyunda maki (delice, pırnal);
// çalılar (BUSH'tan başlar): 12-14 maki, 15-16 katırtırnağı, 17-18 garig yastıkları, 19 ardıç fidanı
const ORDER = ['cam1', 'cam2', 'cam3', 'zeytin1', 'zeytin2', 'selvi', 'cinar', 'palmiye', 'fistik', 'limon', 'ardic', 'maki2', 'maki1', 'maki2', 'maki3', 'calili1', 'calili2', 'garig1', 'garig2', 'ardic'], BUSH = 12, NT = 20, NK = 112;
const TINT = { fistik: [0.170, 0.225, 0.075], limon: [0.082, 0.140, 0.040], ardic: [0.098, 0.132, 0.058], garig: [0.215, 0.185, 0.108], cam: [0.150, 0.205, 0.066], zeytin: [0.225, 0.250, 0.165], selvi: [0.085, 0.130, 0.052], cinar: [0.150, 0.235, 0.062], palmiye: [0.150, 0.205, 0.080], maki: [0.125, 0.165, 0.062], calili: [0.285, 0.285, 0.130] };

const VERT = /* glsl */`
precision highp sampler2DArray;
attribute vec4 iA, iB;                             // iA: x, z (parsele göre), tür, dönüş; iB: ölçek, ton, sıklık, rastgele
uniform sampler2D uGeoNrm; uniform vec4 uTur[${NT}], uKare[${NK}]; uniform vec3 uKeyDir; uniform float uTime; uniform vec2 uWindVec; uniform float uWindKn;
uniform sampler2D uNoiseTex; uniform vec2 uCloudWind; uniform float uCloud, uCloudK; uniform vec2 uMenzil;      // ağaç ve çalı sınırı (m)
varying vec2 vQ; flat varying vec4 vK0, vK1; flat varying vec3 vL; flat varying vec4 vI; varying float vSh; flat varying float vMix, vFlip, vD;
${TERRAIN_SHADOW}
${LAND_GLSL}
${CLOUD_SHADOW}
${OCC_SHADOW}
void main() {
  int tp = int(iA.z + 0.5); vec4 tu = uTur[tp]; float s = iB.x; vec2 b = modelMatrix[3].xz + iA.xy;
  vec4 G = land(b, 0); vec3 base = vec3(b.x, G.x, b.y), tc = cameraPosition - base; float dh = max(length(tc.xz), 0.01), d = length(tc); vec2 dir = tc.xz / dh;
  bool bush = tp >= ${BUSH}; float R = bush ? uMenzil.y : uMenzil.x, fade = 1.0 - smoothstep(R * 0.80, R * 0.98, dh + iB.w * R * 0.06);
  if (G.x < 0.45 || fade <= 0.001) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
  s *= bush ? 0.35 + 0.65 * fade : 0.55 + 0.45 * fade;
  // hangi bakış: kameranın ağacın kendi eksenindeki yönü (Blender x = dünya x, Blender y = -z)
  float n = tu.w, v = (atan(-dir.y, dir.x) - iA.w) * 0.15915494 * n; v = mod(v, n); float v0 = floor(v); vFlip = iB.w > 0.5 ? 1.0 : 0.0;
  if (vFlip > 0.5) { v = mod(n - v, n); v0 = floor(v); }
  int k = int(tu.z + 0.5); vK0 = uKare[k + int(v0)]; vK1 = uKare[k + int(mod(v0 + 1.0, n))]; vMix = v - v0;
  vec3 right = vec3(dir.y, 0.0, -dir.x); float el = atan(tc.y - tu.y * s * 0.5, dh), tl = clamp(el, 0.0, 1.4) * 0.62;
  vec3 up = vec3(-dir.x * sin(tl), cos(tl), -dir.y * sin(tl));
  float w = tu.x * s, h = tu.y * s; vec2 q = vec2(position.x, position.y);
  // rüzgâr: tepe salınır, sağanakta daha çok
  float sw = (sin(uTime * (1.1 + iB.w * 0.7) + b.x * 0.05 + b.y * 0.04) * 0.6 + sin(uTime * 2.7 + iB.w * 40.0) * 0.3) * uWindKn * 0.0011 * h * q.y * q.y * (bush ? 0.5 : 1.0);
  vec3 W = base + right * (q.x * w) + up * (q.y * h) + vec3(uWindVec.x, 0.0, uWindVec.y) * sw; W.y -= bush ? 0.10 * h : 0.02 * h;
  vQ = vec2(vFlip > 0.5 ? 0.5 - q.x : q.x + 0.5, 1.0 - q.y);
  // ışık yönü kamera eksenlerinde (x sağ, y yukarı, z kameraya)
  vL = vec3(dot(uKeyDir, right), uKeyDir.y, uKeyDir.x * dir.x + uKeyDir.z * dir.y); if (vFlip > 0.5) vL.x = -vL.x;
  float sh = 0.0;
  if (uKeyDir.y > 0.0) {
    vec3 P = base + vec3(0.0, h * (0.12 + 0.80 * q.y), 0.0) + right * (q.x * w * 0.35); sh = terrainShadow(base + vec3(0.0, h * 0.6 + 1.0, 0.0), uKeyDir) * cloudShadow(base);
    // yamacın ve komşu ağaçların gölgesi: kendi tacının dışından başlar
    float t = 4.0; vec3 P1 = P + vec3(0.0, 1.0, 0.0); for (int i = 0; i < 5; i++) { vec3 g = P1 + uKeyDir * t; sh = min(sh, clamp((g.y - land(g.xz, i < 2 ? 1 : 2).x) / (0.4 + t * 0.06) + 0.8, 0.0, 1.0)); t *= 2.0; }
    sh *= mix(1.0, occShadow(P + uKeyDir * (w * 0.62 + 1.5), uKeyDir), 0.85);
  }
  vSh = sh; vI = vec4(float(tp), iB.y, iB.z, iB.w); vD = d;
  gl_Position = projectionMatrix * viewMatrix * vec4(W, 1.0);
}`;

const FRAG = /* glsl */`
uniform sampler2D uBitA, uBitB; uniform vec3 uKeyDir, uKeyColor, uSkyAmb, uTint[${NT}]; uniform float uNight, uFrame, uOlcek, uTexOn; uniform vec2 uAtlas;
varying vec2 vQ; flat varying vec4 vK0, vK1; flat varying vec3 vL; flat varying vec4 vI; varying float vSh; flat varying float vMix, vFlip, vD;
const float PI = 3.14159265;
float ign(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }
void main() {
  float r1 = ign(gl_FragCoord.xy + 5.588238 * uFrame), r2 = ign(gl_FragCoord.yx + 17.3 + 3.171 * uFrame);
  vec4 K = r2 < vMix ? vK1 : vK0;                                         // iki bakış arasında noktalı geçiş
  vec2 dx = dFdx(vQ) * K.zw, dy = dFdy(vQ) * K.zw; vec2 ax = dx * uAtlas, ay = dy * uAtlas; float lod = clamp(0.5 * log2(max(dot(ax, ax), dot(ay, ay))), 0.0, 4.0); vec2 px = exp2(lod) * 0.5 / uAtlas;
  vec2 uv = clamp(K.xy + vQ * K.zw, K.xy + px, K.xy + K.zw - px);
  vec4 a = textureLod(uBitA, uv, lod); float al = a.a;
  // yaprak kenarı: yakında keskin, uzakta örtü oranı kadar noktalı (zamansal biriktirme yumuşatır)
  if (al < mix(0.36 + 0.28 * r1, 0.06 + 0.88 * r1, clamp(lod * 0.45 + 0.1, 0.0, 1.0))) discard;
  vec4 b = textureLod(uBitB, uv, lod); float ia = 1.0 / max(al, 0.12);
  vec3 A = a.rgb * a.rgb * uOlcek * ia, B = b.rgb * b.rgb * uOlcek * ia; float bark = clamp(b.a * ia, 0.0, 1.0);
  vec3 L = normalize(vL), w = L * L, sp = step(0.0, L);
  float sun = w.x * mix(A.y, A.x, sp.x) + w.y * mix(B.x, A.z, sp.y) + w.z * mix(B.y, B.z, sp.z), side = A.x + A.y + B.y + B.z;
  float hy = 1.0 - vQ.y, dens = vI.z, ao = mix(1.0, 0.42 + 0.58 * smoothstep(0.05, 0.85, hy), dens);
  float amb = (0.42 * A.z + 0.145 * side) * ao, gnd = 0.42 * B.x + 0.06 * side;
  vec3 gr = (uKeyColor * max(uKeyDir.y, 0.0) * mix(0.75, 0.25, dens) * 0.3183 + uSkyAmb * 0.6) * vec3(0.30, 0.25, 0.17);
  vec3 E = uKeyColor * (sun * vSh * mix(1.0, 0.55 + 0.45 * smoothstep(0.0, 0.7, hy), dens)) + uSkyAmb * (PI * amb) + gr * (PI * gnd);
  int tp = int(vI.x + 0.5); float to = vI.y; vec3 leaf = uTint[tp] * mix(vec3(0.80, 0.86, 0.92), vec3(1.24, 1.12, 0.86), to) * (0.86 + 0.28 * fract(to * 7.13));
  vec3 tint = mix(leaf / 0.44, vec3(0.34, 0.27, 0.20) / 0.30, bark); if (uTexOn < 0.5) tint = vec3(0.3);
  gl_FragColor = vec4(E * tint, 0.0);
}`;

// üstten yükseklik haritasına (js/town.js, uOccTex) ağaç tacı: yere ve evlere gölge düşürür
const OCC_VERT = /* glsl */`
precision highp sampler2DArray;
attribute vec4 iA, iB; uniform sampler2D uGeoNrm, uGeoTex; uniform vec4 uGeoUV, uTur[${NT}], uOccC; varying vec2 vC; flat varying vec3 vH;
${LAND_GLSL}
void main() {
  int tp = int(iA.z + 0.5); vec4 tu = uTur[tp]; vec2 b = modelMatrix[3].xz + iA.xy; float g = landH(b), s = iB.x; if (tp >= ${BUSH} || g < 0.45) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
  float r = tu.x * s * 0.40; vC = vec2(position.x * 2.0, position.y * 2.0 - 1.0); vH = vec3(g, tu.y * s, r); vec2 w = b + vC * r;
  gl_Position = vec4((w - uOccC.xy) * uOccC.z, 1.0 - (g + tu.y * s) / 700.0, 1.0);
}`;
const OCC_FRAG = /* glsl */`
varying vec2 vC; flat varying vec3 vH;
void main() { float r = dot(vC, vC); if (r > 1.0) discard; gl_FragColor = vec4(vH.x + vH.y * (0.45 + 0.52 * sqrt(1.0 - r)), 0.0, 0.0, 1.0); }`;

function hash2(ix, iz, k) { let h = Math.imul(ix, 374761393) + Math.imul(iz, 668265263) + Math.imul(k, 1442695041); h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16; return (h >>> 0) / 4294967296; }

export function initFloraUniforms() { uni('uBitA', null); uni('uBitB', null); }

// kent: js/town.js (zemin(x, z): 0 bahçe, 1 yapı, 2 yol, 3 yol kenarı; plan.gorunur(x, z): denizden görünür mü)
export function createFlora(geo, scene, atlas, tex, kent) {
  const lot = kent ? kent.hasHouse : null, zemin = kent ? kent.zemin : () => 0, gorunur = kent ? kent.plan.gorunur : () => true;
  U.uBitA.value = tex[0]; U.uBitB.value = tex[1];
  const tur = Array.from({ length: NT }, () => new THREE.Vector4()), kare = Array.from({ length: NK }, () => new THREE.Vector4()), tint = Array.from({ length: NT }, () => new THREE.Vector3(0.1, 0.1, 0.05)); let kn = 0;
  ORDER.forEach((ad, i) => { const t = atlas.tur.find((q) => q.ad === ad); if (t.k0 === undefined) { t.k0 = kn; for (const [x, y] of t.xy) kare[kn++].set(x / atlas.N, y / atlas.M, t.pw / atlas.N, t.ph / atlas.M); } tur[i].set(t.w, t.h, t.k0, t.xy.length); tint[i].set(...TINT[ad.replace(/\d/, '')]); });
  const uM = { value: new THREE.Vector2(R_TREE, R_BUSH) }, uOccC = { value: new THREE.Vector4() }, uTur = { value: tur };
  const mat = new THREE.ShaderMaterial({ uniforms: Object.assign({ uTur, uKare: { value: kare }, uTint: { value: tint }, uMenzil: uM, uOlcek: { value: atlas.olcek }, uAtlas: { value: new THREE.Vector2(atlas.N, atlas.M) } },
    pick('uBitA', 'uBitB', 'uGeoTex', 'uGeoNrm', 'uGeoUV', 'uRelTex', 'uRelO', 'uKeyDir', 'uKeyColor', 'uSkyAmb', 'uTime', 'uWindVec', 'uWindKn', 'uNoiseTex', 'uCloudWind', 'uCloud', 'uCloudK', 'uNight', 'uFrame', 'uTexOn', 'uOccTex', 'uOccUV')), vertexShader: VERT, fragmentShader: FRAG, side: THREE.DoubleSide });
  const occMat = new THREE.ShaderMaterial({ uniforms: Object.assign({ uTur, uOccC }, pick('uGeoTex', 'uGeoNrm', 'uGeoUV', 'uRelTex', 'uRelO')), vertexShader: OCC_VERT, fragmentShader: OCC_FRAG, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendEquation: THREE.MaxEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendEquationAlpha: THREE.MaxEquation, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneFactor, depthTest: false, depthWrite: false });
  const quad = new THREE.BufferAttribute(new Float32Array([-0.5, 0, 0, 0.5, 0, 0, 0.5, 1, 0, -0.5, 1, 0]), 3), qi = new THREE.BufferAttribute(new Uint16Array([0, 1, 2, 0, 2, 3]), 1);
  const group = new THREE.Group(); scene.add(group);
  const S = geo.cell * CELLS, NC = Math.ceil(geo.size / S), chunks = new Map(), box = new THREE.Sphere(), frus = new THREE.Frustum(), pm = new THREE.Matrix4();
  const bufA = new Float32Array(24000 * 4), bufB = new Float32Array(24000 * 4); let kR = 1, qual = 1, version = 0;

  // Bir parselin bitkileri. Hangi türün nerede durduğu bölge haritasından gelir (js/jeo.js): çam ormanı, makilik, garig, zeytinlik, fıstık
  // bahçesi, limonluk, ardıçlık. Tarım ağaçları tarla tarla aynı türdür ve sıra sıra dikilir. Ağaçlar önce, çalılar sonra yazılır; her bölüm
  // rastgele sıradadır (uzakta baştan bir kısmı çizilir).
  const oa = [0, 0, 0, 0], ob = [0, 0, 0, 0];
  function build(ci, cj, withBush) {
    const x0 = geo.x0 + ci * S, z0 = geo.z0 + cj * S; let n = 0, hmax = -1; const T = 6.3, nx = Math.ceil(S / T);
    const put = (x, z, tp, sc, ton, den, r, rot) => { if (n >= 24000) return; const o = n++ * 4; bufA[o] = x - x0; bufA[o + 1] = z - z0; bufA[o + 2] = tp; bufA[o + 3] = rot; bufB[o] = sc; bufB[o + 1] = ton; bufB[o + 2] = den; bufB[o + 3] = r; };
    const iX = Math.round(x0 / T), iZ = Math.round(z0 / T);
    for (let j = 0; j < nx; j++) for (let i = 0; i < nx; i++) {
      const gx = iX + i, gz = iZ + j; let x = gx * T, z = gz * T; const sd = geo.sd(x, z); if (sd > -7) continue;
      if (!gorunur(x, z)) continue; const veg = geo.veg(x, z), urb = geo.urban(x, z), h = geo.base(x, z); if (h > hmax) hmax = h; geo.ortu(x, z, oa, ob);
      const e = 14, sl = Math.hypot(geo.base(x + e, z) - geo.base(x - e, z), geo.base(x, z + e) - geo.base(x, z - e)) / (2 * e);
      const c1 = hash2(Math.floor(x / 47), Math.floor(z / 47), 71), c2 = hash2(Math.floor(x / 19 + 0.5), Math.floor(z / 19), 72), clump = 0.50 + 0.65 * c1 + 0.35 * c2;       // öbekleşme: açıklıklar ve koruluklar
      const near = clamp((-sd - 7) / 22, 0.15, 1), u = hash2(gx, gz, 33), town = urb > 0.10, a = hash2(gx, gz, 41), a2 = hash2(gx, gz, 42), rot = hash2(gx, gz, 43) * 6.2832; let tp, sc, p, jit = 0.95;
      const tar = sl < 0.42 ? oa[3] : oa[3] * clamp(1.6 - sl * 2, 0, 1), field = tar > 0.12 && hash2(Math.floor(x / 105 + 0.3), Math.floor(z / 88), 73) < tar * 1.25;
      if (town) {
        // kasabada: bahçede limon, zeytin, selvi, tek tük çam; rıhtım ve cadde boyunda palmiye ile küçük ağaçlar; yapıya ve yola dikilmez
        const zk = zemin(x + (hash2(gx, gz, 31) - 0.5) * jit * T, z + (hash2(gx, gz, 32) - 0.5) * jit * T); if (zk === 1 || zk === 2) continue;
        if (zk === 3) { p = 0.44; tp = a < 0.36 ? 7 : a < 0.50 ? 6 : a < 0.80 ? 9 : a2 < 0.5 ? 3 : 4; } else { p = 0.62 + 0.30 * veg; tp = a < 0.30 ? 9 : a < 0.54 ? (a2 < 0.5 ? 3 : 4) : a < 0.72 ? 5 : a < 0.84 ? (a2 < 0.5 ? 0 : 1) : a < 0.92 ? 7 : 6; } if (tp === 6 && h > 60) tp = 3;
      } else if (field) {
        // tarla: tür tarla karmasından; ağaçlar ızgarada düzgün sıralı, araları açık
        const q = hash2(Math.floor(x / 105 + 0.3), Math.floor(z / 88), 74) * (ob[0] + ob[1] + ob[2] + 1e-4); tp = q < ob[0] ? (a2 < 0.5 ? 3 : 4) : q < ob[0] + ob[1] ? 8 : 9; p = tp === 9 ? 0.96 : 0.84; jit = tp <= 4 ? 0.32 : 0.12; if (tp !== 9 && ((gx + gz) & 1) && tp <= 4) p *= 0.35;
      } else {
        const wc = oa[0] * 1.35, wm = oa[1] * 0.24, wa = ob[3] * 0.75, wz = oa[3] * 0.12, ws = 0.012, wt = wc + wm + wa + wz + ws; p = clamp((veg * 1.45 - 0.08) * wt * clump * (oa[0] > 0.45 ? 1.35 : 1), 0, 0.97); let q = a * wt;
        if ((q -= wc) < 0) tp = a2 < 0.36 ? 0 : a2 < 0.68 ? 1 : 2; else if ((q -= wm) < 0) tp = 11; else if ((q -= wa) < 0) tp = 10; else if ((q -= wz) < 0) tp = a2 < 0.5 ? 3 : 4; else tp = 5;
      }
      p *= near * (sl > 0.75 ? clamp(1.9 - sl * 1.2, 0, 1) : 1); if (u > p) continue;
      x += (hash2(gx, gz, 31) - 0.5) * jit * T; z += (hash2(gx, gz, 32) - 0.5) * jit * T; if (x < x0 || z < z0 || x >= x0 + S || z >= z0 + S || geo.sd(x, z) > -7) continue; if (!town && lot && lot(x, z)) continue;
      const g = hash2(gx, gz, 44); sc = tp <= 2 ? 0.60 + 0.54 * g : tp <= 4 ? 0.72 + 0.45 * g : tp === 5 ? 0.62 + 0.62 * g : tp === 8 ? 0.80 + 0.30 * g : tp === 9 ? 0.78 + 0.30 * g : tp === 10 ? 0.65 + 0.60 * g : tp === 11 ? 1.5 + 1.1 * g : 0.75 + 0.40 * g; if (!town && !field && oa[0] < 0.4 && tp <= 2) sc *= 0.84; if (near < 1) sc *= 0.72 + 0.28 * near;
      put(x, z, tp, sc, hash2(gx, gz, 45), town ? 0.25 : clamp((p - 0.25) * 1.3, 0, 1), hash2(gx, gz, 46), rot);
    }
    shuffle(0, n); const nT = n;
    if (withBush) {
      const B = 2.7, nb = Math.ceil(S / B), bX = Math.round(x0 / B), bZ = Math.round(z0 / B);
      for (let j = 0; j < nb; j++) for (let i = 0; i < nb; i++) {
        const gx = bX + i, gz = bZ + j, u = hash2(gx, gz, 133); if (u > 0.86) continue; const x = (gx + hash2(gx, gz, 131) - 0.5) * B, z = (gz + hash2(gx, gz, 132) - 0.5) * B; if (x < x0 || z < z0 || x >= x0 + S || z >= z0 + S) continue;
        const sd = geo.sd(x, z); if (sd > -5 || !gorunur(x, z)) continue; const urb = geo.urban(x, z), bahce = urb > 0.10; if (bahce && (u > 0.34 || zemin(x, z) !== 0)) continue; const veg = geo.veg(x, z); geo.ortu(x, z, oa, ob); const c1 = hash2(Math.floor(x / 31), Math.floor(z / 31), 171), c2 = hash2(Math.floor(x / 11), Math.floor(z / 11), 172);
        const wm = oa[1] + 0.30 * oa[0], wg = oa[2] * 1.5 + 0.10, wa = ob[3] * 0.5, wt = wm + wg + wa, p = clamp((0.16 + veg * 0.80) * clamp(wt * 1.35, 0.15, 1.3) * (0.35 + 0.75 * c1 + 0.55 * c2) * clamp((-sd - 4) / 12, 0.12, 1) * (1 - 0.75 * oa[3]), 0, 0.86); if (!bahce && (u > p || (lot && lot(x, z)))) continue;
        let q = hash2(gx, gz, 141) * wt; const r2 = hash2(gx, gz, 142), g = hash2(gx, gz, 144); let tp, sc;
        if ((q -= wm) < 0) { tp = 12 + Math.floor(r2 * 2.999); sc = 0.42 + 0.76 * Math.pow(g, 1.5); } else if ((q -= wg) < 0) { tp = r2 < 0.22 ? 15 : r2 < 0.40 ? 16 : r2 < 0.70 ? 17 : 18; sc = tp <= 16 ? 0.55 + 0.6 * g : 0.75 + 1.05 * g; } else { tp = 19; sc = 0.22 + 0.36 * g; }
        put(x, z, tp, sc, hash2(gx, gz, 145), clamp((p - 0.3) * 0.9, 0, 0.7), hash2(gx, gz, 146), hash2(gx, gz, 143) * 6.2832);
      }
      shuffle(nT, n);
    }
    return { n, nT, hmax, A: bufA.slice(0, n * 4), B: bufB.slice(0, n * 4) };
  }
  function shuffle(a, b) { for (let i = b - 1; i > a; i--) { const j = a + Math.floor(hash2(i, b - a, 7) * (i - a + 1)); if (i === j) continue; for (let c = 0; c < 4; c++) { let t = bufA[i * 4 + c]; bufA[i * 4 + c] = bufA[j * 4 + c]; bufA[j * 4 + c] = t; t = bufB[i * 4 + c]; bufB[i * 4 + c] = bufB[j * 4 + c]; bufB[j * 4 + c] = t; } } }
  function make(ci, cj, withBush) {
    const r = build(ci, cj, withBush), key = ci + ',' + cj, old = chunks.get(key); if (old && old.mesh) { group.remove(old.mesh); old.mesh.geometry.dispose(); }
    const c = { ci, cj, bush: withBush, n: r.n, nT: r.nT, hmax: r.hmax, mesh: null, cx: geo.x0 + (ci + 0.5) * S, cz: geo.z0 + (cj + 0.5) * S };
    if (r.n) {
      const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', quad); g.setIndex(qi); g.setAttribute('iA', new THREE.InstancedBufferAttribute(r.A, 4)); g.setAttribute('iB', new THREE.InstancedBufferAttribute(r.B, 4)); g.instanceCount = r.n;
      const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.renderOrder = 411; m.matrixAutoUpdate = m.matrixWorldAutoUpdate = false; m.visible = false; c.mesh = m; group.add(m);
    }
    chunks.set(key, c); version++; return c;
  }
  let ox = 0, oz = 0, queue = [], qx = 1e12, qz = 1e12, shown = 0, shownB = 0, shownC = 0, on = true;
  const F = {
    group, get counts() { return { parsel: chunks.size, agac: shown, cali: shownB, cizim: shownC, kuyruk: queue.length }; }, get version() { return version; }, get pending() { return queue.length; },
    setVisible(v) { on = v; group.visible = v; }, setQuality(q) { qual = q; }, setRange(k) { kR = k; uM.value.set(R_TREE * k, R_BUSH * k); },
    // cx, cz: kameranın mutlak konumu. now: kuyruğu hemen bitir (başlangıç, sıçrama)
    update(camera, org, now) {
      ox = org.x; oz = org.z; const cx = camera.position.x + ox, cz = camera.position.z + oz;
      if (Math.hypot(cx - qx, cz - qz) > 60) {
        qx = cx; qz = cz; queue.length = 0; const R = R_TREE * kR + S * 0.75, a0 = Math.max(0, Math.floor((cx - R - geo.x0) / S)), a1 = Math.min(NC - 1, Math.floor((cx + R - geo.x0) / S)), b0 = Math.max(0, Math.floor((cz - R - geo.z0) / S)), b1 = Math.min(NC - 1, Math.floor((cz + R - geo.z0) / S));
        for (let j = b0; j <= b1; j++) for (let i = a0; i <= a1; i++) {
          const d = Math.hypot(geo.x0 + (i + 0.5) * S - cx, geo.z0 + (j + 0.5) * S - cz); if (d > R) continue; const c = chunks.get(i + ',' + j), bush = d < R_BUSH * kR + S * 0.75;
          if (!c || (bush && !c.bush)) queue.push([d, i, j, bush || (c && c.bush)]);
        }
        queue.sort((a, b) => b[0] - a[0]);
        for (const [k, c] of chunks) if (Math.hypot(c.cx - cx, c.cz - cz) > R + S * 2) { if (c.mesh) { group.remove(c.mesh); c.mesh.geometry.dispose(); } chunks.delete(k); }
      }
      const t0 = performance.now(); while (queue.length && (now || performance.now() - t0 < 2.5)) { const q = queue.pop(); make(q[1], q[2], q[3]); }
      // görünürlük ve uzaklığa göre seyreltme
      frus.setFromProjectionMatrix(pm.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)); shown = shownB = shownC = 0;
      for (const c of chunks.values()) {
        const m = c.mesh; if (!m) continue; m.matrixWorld.elements[12] = geo.x0 + c.ci * S - ox; m.matrixWorld.elements[14] = geo.z0 + c.cj * S - oz; const d = Math.hypot(c.cx - cx, c.cz - cz); box.center.set(c.cx - ox, Math.max(0, c.hmax) * 0.5, c.cz - oz); box.radius = S * 0.74 + Math.max(0, c.hmax) * 0.5 + 14;
        if (d > R_TREE * kR + S * 0.72 || !frus.intersectsSphere(box)) { m.visible = false; continue; }
        const near = Math.max(0, d - S * 0.7), f = (near < 900 ? 1 : 1 - 0.52 * clamp((near - 900) / 1300, 0, 1)) * (0.45 + 0.55 * qual), nT = Math.ceil(c.nT * f), bush = c.bush && near < R_BUSH * kR && f === 1, nb = bush ? c.n - c.nT : 0;
        m.geometry.instanceCount = bush ? c.n : nT; m.visible = m.geometry.instanceCount > 0; m.renderOrder = 411 + Math.min(0.9, d / 4000); shown += nT; shownB += nb; shownC++;
      }
    },
    // tekne çevresindeki ağaç taçlarını gölge haritasına bas (js/town.js çağırır)
    drawOcc(renderer, cam, occC, ax, az, half) {
      uOccC.value.copy(occC); const vis = [];
      for (const c of chunks.values()) { const m = c.mesh; if (!m) continue; vis.push([m, m.visible, m.geometry.instanceCount]); m.matrixWorld.elements[12] = geo.x0 + c.ci * S - ox; m.matrixWorld.elements[14] = geo.z0 + c.cj * S - oz; const inR = Math.abs(c.cx - ax) < half + S / 2 && Math.abs(c.cz - az) < half + S / 2; m.visible = inR && c.nT > 0; m.geometry.instanceCount = c.nT; m.material = occMat; }
      const v0 = group.visible; group.visible = true; const par = group.parent; occScene.add(group); renderer.render(occScene, cam); par.add(group); group.visible = v0;
      for (const [m, v, n] of vis) { m.visible = v; m.geometry.instanceCount = n; m.material = mat; }
    },
    cold: (camera, org) => Math.hypot(camera.position.x + org.x - qx, camera.position.z + org.z - qz) > 1500,
    reset() { qx = 1e12; },
    setOrigin(org) { ox = org.x; oz = org.z; },
  };
  const occScene = new THREE.Scene();
  return F;
}
