// Yerleşimler ve ağaçlar: üç boyutlu, tek çizimde çok örnek (instancing).
// Kasabalar gerçek yerlerindedir ve arazinin ölçülmüş eğimine oturur; her birinin yapıları oranın mimarisine göre üretilir
// (Hydra'da taş konaklar ve kiremit çatılar, Poros'ta beyaz evler, Pire kıyısında apartmanlar). Tek tek gerçek binalar değildir:
// parseller sabit bir ızgaradan, yoğunluk yerleşim haritasından gelir; aynı yere her gelişte aynı evler durur.
// Evler yamaçta yüzünü aşağıya, kıyıda denize döner. Ağaçlar bitki örtüsü haritasından: çam, zeytin, selvi, maki.
// Tekne 250 m yol alınca liste birkaç kareye yayılarak yenilenir.
import { THREE, U, pick, clamp } from './lib.js';
import { boxGeometry, makePrims, primMaterial, TERRAIN_SHADOW, CLOUD_SHADOW, PRIM_LOCAL } from './prims.js';

const MAXH = 30000, MAXT = 15000;
const OCC_N = 1280, OCC_S = 2880;          // gölge haritası: 2880 m'lik kare, 2,25 m çözünürlük
const TILE = [[0.40, 0.19, 0.11], [0.46, 0.24, 0.14], [0.34, 0.16, 0.10], [0.43, 0.22, 0.15]];
// biçemler: en, derinlik, kat aralıkları; kırma çatı oranı ve yüksekliği; duvar renkleri (doğrusal) ve ağırlıkları; yoğunluk çarpanı
const STYLES = {
  hydra:   { w: [8.5, 13], d: [7, 10], fl: [2, 2.45], hip: 0.9, rise: 2.2, walls: [[0.46, 0.44, 0.39, 3], [0.56, 0.53, 0.47, 3], [0.78, 0.77, 0.74, 6], [0.70, 0.60, 0.40, 2]], dens: 1.25 },
  poros:   { w: [7, 11], d: [6, 9], fl: [1, 2.6], hip: 0.88, rise: 1.9, walls: [[0.80, 0.79, 0.76, 8], [0.74, 0.68, 0.54, 2], [0.66, 0.52, 0.47, 1]], dens: 1.3 },
  spetses: { w: [9, 14], d: [8, 11], fl: [2, 2], hip: 0.9, rise: 2.1, walls: [[0.78, 0.77, 0.74, 7], [0.68, 0.61, 0.46, 2], [0.60, 0.42, 0.34, 1]], dens: 0.9 },
  ada:     { w: [8, 13], d: [7, 10], fl: [1, 2], hip: 0.7, rise: 2.0, walls: [[0.76, 0.75, 0.71, 4], [0.74, 0.66, 0.47, 3], [0.72, 0.56, 0.48, 2], [0.62, 0.68, 0.70, 1]], dens: 1.05 },
  kasaba:  { w: [8, 14], d: [8, 11], fl: [1, 3], hip: 0.45, rise: 1.9, walls: [[0.76, 0.75, 0.72, 5], [0.70, 0.66, 0.56, 3], [0.58, 0.57, 0.54, 1]], dens: 0.9 },
  kent:    { w: [15, 22], d: [13, 19], fl: [4, 7], hip: 0, rise: 0, walls: [[0.72, 0.71, 0.68, 5], [0.66, 0.63, 0.56, 3], [0.54, 0.53, 0.51, 2], [0.68, 0.60, 0.50, 1]], dens: 1.15 },
};
const SKEY = Object.keys(STYLES), KENT = SKEY.indexOf('kent');
const PASSES = [
  { kind: 'ev', cell: 14, R: 3000 },                 // ada ve kasaba evleri
  { kind: 'apt', cell: 26, R: 2300 },                // kent: apartmanlar
  { kind: 'ada', cell: 78, R0: 2300, R: 6000 },      // kent, uzak: yapı adaları tek kütle
  { kind: 'agac', cell: 13, R: 1700 },               // ağaçlar (yakındakiler birkaç yaprak kümesinden kurulur)
];

const TREE_VERT = /* glsl */`
attribute vec3 iPos; attribute vec4 iDim; attribute vec3 iTint;
uniform vec3 uKeyDir;
varying vec3 vN, vW, vL; varying float vH; flat varying vec3 vTint; flat varying float vSh, vSeed;
${TERRAIN_SHADOW}
void main() {
  vec3 p = position; float seed = iDim.w;
  float wob = sin(p.x * 9.0 + seed * 6.3) * sin(p.z * 8.0 + seed * 4.1) + 0.5 * sin(p.y * 11.0 + seed * 2.7);
  vec3 l = vec3(p.x * iDim.x * (1.0 + 0.30 * wob), p.y * iDim.y * (1.0 + 0.10 * wob), p.z * iDim.z * (1.0 - 0.25 * wob));
  vec3 base = iPos + modelMatrix[3].xyz;
  vW = l + base; vL = l; vH = p.y; vTint = iTint; vSeed = seed;
  vN = normalize(vec3(p.x * iDim.y, (p.y - 0.45) * 1.2 * iDim.x, p.z * iDim.y) + vec3(0.0, 0.15, 0.0));
  vSh = terrainShadow(base + vec3(0.0, iDim.y * 0.6 + 1.0, 0.0), uKeyDir);
  gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.0);
}`;
const TREE_FRAG = /* glsl */`
uniform vec3 uKeyDir, uKeyColor, uSkyAmb; uniform vec2 uCloudWind; uniform sampler2D uNoiseTex;
uniform float uTime, uCloud, uCloudK, uNight, uTexOn;
varying vec3 vN, vW, vL; varying float vH; flat varying vec3 vTint; flat varying float vSh, vSeed;
const float PI = 3.14159265;
${CLOUD_SHADOW}
void main() {
  vec3 n0 = normalize(vN), V = normalize(cameraPosition - vW);
  vec2 tuv = vec2(vL.x + vL.y * 0.7, vL.z - vL.y * 0.7);
  float nz = 0.5, nz2 = 0.5;
  if (uTexOn > 0.5) { nz = texture(uNoiseTex, tuv * 0.085 + vSeed).r; nz2 = texture(uNoiseTex, tuv * 0.41 + vSeed * 1.7).g; }
  // yaprak kümeleri: kenar çizgisi girintili çıkıntılı (düzgün top gibi durmasın)
  float fr = abs(dot(n0, V));
  if (nz2 + nz * 0.5 < (0.52 - fr) * 2.0) discard;
  vec3 n = normalize(n0 + (vec3(nz, nz2, nz * nz2 * 2.0) - 0.5) * 1.1);
  float ndl = dot(n, uKeyDir), wrap = clamp(ndl * 0.6 + 0.4, 0.0, 1.0);
  float back = pow(clamp(dot(-V, uKeyDir), 0.0, 1.0), 3.0) * 0.35;                                 // arkadan vuran ışık yapraktan süzülür
  float ao = mix(0.45, 1.0, smoothstep(0.0, 0.7, vH)) * (0.55 + 0.5 * nz + 0.4 * nz2) * smoothstep(0.10, 0.42, nz2 + 0.12);     // dip ve küme araları koyu
  float sh = cloudShadow(vW) * vSh;
  // güneş (yaprak kümesinde sarılı) + gök + zeminden ve komşu yapraklardan seken ışık
  vec3 E = uKeyColor * (wrap * wrap + back) * sh + uSkyAmb * PI * (0.55 + 0.30 * n.y) + uKeyColor * (max(uKeyDir.y, 0.0) * sh * 0.16);
  gl_FragColor = vec4(vTint * ao * E * 0.3183, 0.0);
}`;

// Gölge haritası çizimi: üstten bakış, renk = yüzeyin deniz seviyesinden yüksekliği (en yüksek kazanır)
const OCC_HOUSE = /* glsl */`
attribute float aPart; attribute vec3 iPos; attribute vec4 iSize; attribute vec4 iCol; attribute vec4 iRoof; attribute float iFlag;
uniform vec4 uOccC; varying float vY;
${PRIM_LOCAL}
void main() {
  vec3 l = primLocal(position, aPart, iSize, iRoof.w, iFlag);
  float c = cos(iCol.w), s = sin(iCol.w);
  vec3 w = vec3(l.x * c + l.z * s, l.y, -l.x * s + l.z * c) + iPos + modelMatrix[3].xyz;
  vY = w.y; gl_Position = vec4((w.xz - uOccC.xy) * uOccC.z, 1.0 - w.y / 700.0, 1.0);
}`;
const OCC_TREE = /* glsl */`
attribute vec3 iPos; attribute vec4 iDim;
uniform vec4 uOccC; varying float vY;
void main() {
  vec3 p = position; float seed = iDim.w;
  float wob = sin(p.x * 9.0 + seed * 6.3) * sin(p.z * 8.0 + seed * 4.1) + 0.5 * sin(p.y * 11.0 + seed * 2.7);
  vec3 w = vec3(p.x * iDim.x * (1.0 + 0.30 * wob), p.y * iDim.y * (1.0 + 0.10 * wob), p.z * iDim.z * (1.0 - 0.25 * wob)) + iPos + modelMatrix[3].xyz;
  vY = w.y; gl_Position = vec4((w.xz - uOccC.xy) * uOccC.z, 1.0 - w.y / 700.0, 1.0);
}`;
const OCC_FRAG = /* glsl */`
varying float vY;
void main() { gl_FragColor = vec4(vY, 0.0, 0.0, 1.0); }`;

function hash2(ix, iz, k) {
  let h = Math.imul(ix, 374761393) + Math.imul(iz, 668265263) + Math.imul(k, 1442695041);
  h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

// Yaprak kümesi: alt uç, üç halka, tepe (30 üçgen). Ağaç bir ya da birkaç kümeden kurulur.
function treeGeometry() {
  const R = [[0.20, 0.40], [0.56, 0.50], [0.86, 0.30]], S = 5, P = [];
  const v = (ri, k) => { const a = k / S * Math.PI * 2 + ri * 0.63; return [R[ri][1] * Math.cos(a), R[ri][0], R[ri][1] * Math.sin(a)]; };
  for (let k = 0; k < S; k++) {
    P.push(0, 0, 0, ...v(0, k + 1), ...v(0, k));
    for (let r = 0; r < 2; r++) { const a = v(r, k), b = v(r, k + 1), c = v(r + 1, k + 1), d = v(r + 1, k); P.push(...a, ...c, ...b, ...a, ...d, ...c); }
    P.push(...v(2, k), 0, 1, 0, ...v(2, k + 1));
  }
  return new Float32Array(P);
}

export function createTowns(geo, scene, renderer) {
  const mat = primMaterial();
  const houses = makePrims(boxGeometry(), MAXH, mat, true); scene.add(houses.mesh);
  const tg = new THREE.InstancedBufferGeometry();
  tg.setAttribute('position', new THREE.BufferAttribute(treeGeometry(), 3));
  const mk = (n) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(MAXT * n), n); a.setUsage(THREE.DynamicDrawUsage); return a; };
  const tPos = mk(3), tDim = mk(4), tTint = mk(3);
  tg.setAttribute('iPos', tPos); tg.setAttribute('iDim', tDim); tg.setAttribute('iTint', tTint); tg.instanceCount = 0;
  const trees = new THREE.Mesh(tg, new THREE.ShaderMaterial({ uniforms: pick('uKeyDir', 'uKeyColor', 'uSkyAmb', 'uCloudWind', 'uNoiseTex', 'uTime', 'uCloud', 'uCloudK', 'uNight', 'uTexOn', 'uGeoTex', 'uGeoUV'), vertexShader: TREE_VERT, fragmentShader: TREE_FRAG, side: THREE.DoubleSide }));
  trees.frustumCulled = false; trees.renderOrder = 411; scene.add(trees);

  // gölge haritası: evler ve ağaçlar üstten bakışla, yükseklik olarak. Liste yenilenince bir kez çizilir.
  const occRT = new THREE.WebGLRenderTarget(OCC_N, OCC_N, { type: THREE.HalfFloatType, format: THREE.RGBAFormat, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: true, stencilBuffer: false });
  const uOccC = { value: new THREE.Vector4(0, 0, 2 / OCC_S, 0) }, occScene = new THREE.Scene(), occCam = new THREE.Camera();
  const occH = new THREE.Mesh(houses.geometry, new THREE.ShaderMaterial({ uniforms: { uOccC }, vertexShader: OCC_HOUSE, fragmentShader: OCC_FRAG, side: THREE.DoubleSide }));
  const occT = new THREE.Mesh(tg, new THREE.ShaderMaterial({ uniforms: { uOccC }, vertexShader: OCC_TREE, fragmentShader: OCC_FRAG, side: THREE.DoubleSide }));
  occH.frustumCulled = occT.frustumCulled = false; occScene.add(occH, occT);
  U.uOccTex.value = occRT.texture; U.uOccUV.value.z = 1 / OCC_S;
  let occX = 0, occZ = 0, occDirty = false, occOn = true;
  function drawOcc(org) {
    // harita merkezi: listenin kurulduğu andaki tekne konumu
    occX = cx; occZ = cz;
    occH.position.set(shownX - org.x, 0, shownZ - org.z); occT.position.copy(occH.position); occH.updateMatrixWorld(); occT.updateMatrixWorld();
    uOccC.value.x = occX - org.x; uOccC.value.y = occZ - org.z;
    const prev = renderer.getRenderTarget();
    renderer.setRenderTarget(occRT); renderer.setClearColor(0x000000, 0); renderer.clear(true, true, false); renderer.render(occScene, occCam); renderer.setRenderTarget(prev);
    occDirty = false;
  }

  // hangi yer hangi biçemde: kaba ızgara (her hücrede en etkili yerleşim)
  const SG = 224, sgrid = new Uint8Array(SG * SG), sc = geo.size / SG;
  for (let j = 0; j < SG; j++) for (let i = 0; i < SG; i++) {
    const x = geo.x0 + (i + 0.5) * sc, z = geo.z0 + (j + 0.5) * sc; let best = 0, bi = SKEY.indexOf('kasaba');
    for (const t of geo.towns) { const v = t.yog * Math.exp(-2 * (Math.pow(x - t.x, 2) + Math.pow(z - t.z, 2)) / (t.r * t.r)); if (v > best) { best = v; bi = Math.max(0, SKEY.indexOf(t.bicem)); } }
    sgrid[j * SG + i] = bi;
  }
  const styleIdx = (x, z) => sgrid[clamp(((z - geo.z0) / sc) | 0, 0, SG - 1) * SG + clamp(((x - geo.x0) / sc) | 0, 0, SG - 1)];
  const pickW = (st, u) => { let tot = 0; for (const w of st.walls) tot += w[3]; let a = u * tot; for (const w of st.walls) { a -= w[3]; if (a <= 0) return w; } return st.walls[0]; };

  // Bir parselde ev var mı? (ev ve ağaç taramaları aynı soruyu sorar: ağaç evin içine dikilmez)
  function lot(pass, ix, iz) {
    const cell = PASSES[pass].cell, x = (ix + (hash2(ix, iz, 1 + pass) - 0.5) * 0.5) * cell, z = (iz + (hash2(ix, iz, 2 + pass) - 0.5) * 0.5) * cell;
    const urb = geo.urban(x, z); if (urb < 0.06) return null;
    const si = styleIdx(x, z); if ((si === KENT) !== (pass > 0)) return null;
    const st = STYLES[SKEY[si]];
    if (hash2(ix, iz, 3 + pass) > urb * st.dens) return null;
    if (geo.sd(x, z) > -18) return null;
    return { x, z, st };
  }

  const hA = houses.arrays(), nT = { pos: new Float32Array(MAXT * 3), dim: new Float32Array(MAXT * 4), tint: new Float32Array(MAXT * 3) };
  let cx = 1e12, cz = 1e12, job = null, shownX = 0, shownZ = 0, countH = 0, countT = 0;
  const C4 = [[-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, 0.5]];

  function emitHouse(L, pass, n, ox, oz, ix, iz) {
    const st = L.st, x = L.x, z = L.z, far = pass === 2, k0 = 10 + pass * 10;
    const u1 = hash2(ix, iz, k0 + 1), u2 = hash2(ix, iz, k0 + 2), u3 = hash2(ix, iz, k0 + 3), u4 = hash2(ix, iz, k0 + 4), u5 = hash2(ix, iz, k0 + 5);
    let w = st.w[0] + (st.w[1] - st.w[0]) * u1, d = st.d[0] + (st.d[1] - st.d[0]) * u2, fl = st.fl[0] + Math.floor((st.fl[1] - st.fl[0] + 0.999) * u3);
    if (far) { w = 50 + 16 * u1; d = 46 + 16 * u2; }                       // yapı adası: birkaç apartman tek kütle
    // yamaçta yüzünü aşağıya, kıyı düzlüğünde denize çevir; iç düzlükte sokak ızgarasına otur
    const e = 12, gx = geo.height(x + e, z) - geo.height(x - e, z), gz = geo.height(x, z + e) - geo.height(x, z - e), sl = Math.hypot(gx, gz) / (2 * e);
    let yaw;
    if (sl > 0.07) yaw = Math.atan2(gx, gz) + Math.PI + (u4 - 0.5) * 0.3;
    else { const sx = geo.sd(x + 30, z) - geo.sd(x - 30, z), sz = geo.sd(x, z + 30) - geo.sd(x, z - 30); yaw = geo.sd(x, z) > -160 && Math.hypot(sx, sz) > 20 ? Math.atan2(sx, sz) + (u4 - 0.5) * 0.2 : (hash2((ix / 6) | 0, (iz / 6) | 0, 5) - 0.5) * 1.4 + (u4 < 0.5 ? 0 : Math.PI / 2); }
    const c = Math.cos(yaw), s = Math.sin(yaw); let lo = 1e9, hi = -1e9;
    for (const q of C4) { const hh = geo.height(x + q[0] * w * c + q[1] * d * s, z - q[0] * w * s + q[1] * d * c); if (hh < lo) lo = hh; if (hh > hi) hi = hh; }
    if (lo < 0.35 || hi - lo > 9) return 0;                                   // köşesi suda ya da zemin fazla dik: yapı yok
    const hgt = fl * 2.95 + 0.75 + (hi - lo) + 1.5, hip = !far && u5 < st.hip ? st.rise * (0.8 + 0.4 * u1) * Math.min(1, d / 9) : 0;
    const wc = pickW(st, hash2(ix, iz, k0 + 6)), tc = TILE[(hash2(ix, iz, k0 + 7) * TILE.length) | 0], tone = 0.9 + 0.2 * hash2(ix, iz, k0 + 8);
    const wall = [wc[0] * tone, wc[1] * tone, wc[2] * tone], seed = 1 + u1 * 96;
    houses.write(hA, n, x - ox, lo - 1.5, z - oz, w, hgt, d, hip, wall, yaw, tc, seed, pass > 0 ? 1 : 0);
    let m = 1;
    const put = (lx, lz, by, sx, sy, sz, cap, col, flag, k) => { if (n + m >= MAXH) return; houses.write(hA, n + m, x + lx * c + lz * s - ox, by, z - lx * s + lz * c - oz, sx, sy, sz, cap, col, yaw, tc, 1 + ((seed * 7.7 + k * 13.1) % 96), flag); m++; };
    if (pass === 0) {
      // ek yapı: yana ya da öne yaslanmış tek katlı bölüm (plan L biçimi alır); bazısı teras damlı
      const a1 = hash2(ix, iz, 61), a2 = hash2(ix, iz, 62), a3 = hash2(ix, iz, 63);
      if (a1 < 0.42) {
        const w2 = w * (0.42 + 0.22 * a2), d2 = d * (0.5 + 0.3 * a3), side = a2 < 0.5 ? -1 : 1, front = a1 < 0.14;
        const lx = front ? (a3 - 0.5) * w * 0.4 : side * (w / 2 + w2 / 2 - 0.5), lz = front ? d / 2 + d2 / 2 - 0.5 : (a3 - 0.5) * (d - d2);
        const gh = geo.height(x + lx * c + lz * s, z - lx * s + lz * c);
        if (gh > 0.35 && Math.abs(gh - lo) < 4.5) put(lx, lz, Math.min(gh, lo) - 1.5, w2, 3.4 + 1.5 + Math.max(0, gh - lo) * 0.5, d2, a3 < 0.4 && hip > 0 ? st.rise * 0.6 : 0, wall, 0, 1);
      }
      // baca
      if (hip > 0 && hash2(ix, iz, 64) < 0.45) put((hash2(ix, iz, 65) - 0.5) * w * 0.5, (hash2(ix, iz, 66) - 0.5) * d * 0.35, lo - 1.5 + hgt - 0.3, 0.6, hip * 0.75 + 0.9, 0.6, 0, [wall[0] * 0.85, wall[1] * 0.83, wall[2] * 0.8], 2, 2);
    } else if (pass === 1) {
      // dam çıkması (merdiven ve asansör kulesi), bazısında su deposu
      if (hash2(ix, iz, 61) < 0.8) put((hash2(ix, iz, 62) - 0.5) * w * 0.5, (hash2(ix, iz, 63) - 0.5) * d * 0.5, lo - 1.5 + hgt - 0.2, 3.4 + 2 * u2, 2.7, 3.0 + 2 * u3, 0, [wall[0] * 0.92, wall[1] * 0.92, wall[2] * 0.92], 2, 1);
      if (hash2(ix, iz, 64) < 0.4) put((hash2(ix, iz, 65) - 0.5) * w * 0.6, (hash2(ix, iz, 66) - 0.5) * d * 0.6, lo - 1.5 + hgt - 0.2, 1.6, 1.5, 1.6, 0, [0.55, 0.56, 0.58], 2, 2);
    }
    return m;
  }
  const TREES = [   // yarıçap, boy, renk (doğrusal), tabanın yerden yüksekliği (boyun oranı)
    { r: [2.6, 4.4], h: [5.5, 9.5], c: [0.085, 0.140, 0.055], lift: 0.16 },   // çam
    { r: [2.2, 3.4], h: [3.6, 5.2], c: [0.165, 0.185, 0.125], lift: 0.10 },   // zeytin
    { r: [0.9, 1.4], h: [7.0, 12.0], c: [0.045, 0.080, 0.045], lift: 0.02 },  // selvi
    { r: [1.3, 2.4], h: [1.3, 2.4], c: [0.100, 0.130, 0.065], lift: 0.0 },    // maki
  ];
  function emitTree(x, z, n, ox, oz, ix, iz, urb, veg, dist) {
    const hgt = geo.height(x, z); if (hgt < 0.8 || hgt > 900 || geo.sd(x, z) > -10) return 0;
    const e = 10, sl = Math.hypot(geo.height(x + e, z) - geo.height(x - e, z), geo.height(x, z + e) - geo.height(x, z - e)) / (2 * e);
    if (sl > 1.1) return 0;
    const u = hash2(ix, iz, 41), u2 = hash2(ix, iz, 42), u3 = hash2(ix, iz, 43);
    let ty;
    if (urb > 0.1) ty = u < 0.28 ? 2 : u < 0.62 ? 0 : 1;
    else if (sl > 0.35) ty = u < 0.72 ? 3 : 0;
    else if (veg > 0.55) ty = u < 0.80 ? 0 : u < 0.92 ? 3 : 1;
    else ty = u < 0.42 ? 1 : u < 0.74 ? 3 : u < 0.95 ? 0 : 2;
    const T = TREES[ty], r = T.r[0] + (T.r[1] - T.r[0]) * u2, h = T.h[0] + (T.h[1] - T.h[0]) * u3, tone = 0.8 + 0.4 * hash2(ix, iz, 44);
    let m = 0;
    const blob = (dx, dy, dz, rx, hh, rz, k) => {
      const q = n + m; if (q >= MAXT) return;
      nT.pos[q * 3] = x + dx - ox; nT.pos[q * 3 + 1] = hgt + dy - 0.2; nT.pos[q * 3 + 2] = z + dz - oz;
      nT.dim[q * 4] = rx * 2; nT.dim[q * 4 + 1] = hh; nT.dim[q * 4 + 2] = rz * 2; nT.dim[q * 4 + 3] = 1 + ((u * 50 + m * 7.3) % 50);
      nT.tint[q * 3] = T.c[0] * tone * k; nT.tint[q * 3 + 1] = T.c[1] * tone * k; nT.tint[q * 3 + 2] = T.c[2] * tone * k; m++;
    };
    const near = dist < 520, a0 = u * 6.283;
    if (ty === 0 && near) {           // çam: yukarıda ana küme, altında iki üç yan küme
      blob(0, h * 0.34, 0, r * 0.82, h * 0.66, r * 0.82, 1);
      const nb = 2 + (u2 > 0.5 ? 1 : 0);
      for (let k = 0; k < nb; k++) { const a = a0 + k * 6.283 / nb + 0.4, q = 0.55 + 0.25 * hash2(ix + k, iz, 46); blob(Math.sin(a) * r * 0.62, h * (0.16 + 0.10 * q), Math.cos(a) * r * 0.62, r * q, h * 0.52, r * q, 0.86); }
    } else if (ty === 1 && near) {    // zeytin: yan yana iki küme
      blob(Math.sin(a0) * r * 0.42, h * T.lift, Math.cos(a0) * r * 0.42, r * 0.74, h * (1 - T.lift), r * 0.74, 1);
      blob(-Math.sin(a0) * r * 0.46, h * T.lift * 0.8, -Math.cos(a0) * r * 0.46, r * 0.66, h * 0.82, r * 0.66, 0.9);
    } else blob(0, h * T.lift, 0, r, h * (1 - T.lift), r * (0.85 + 0.3 * hash2(ix, iz, 45)), 1);
    return m;
  }

  function start(ax, az) {
    job = { ox: Math.round(ax / 546) * 546, oz: Math.round(az / 546) * 546, nh: 0, nt: 0, pass: 0, i: 0 };      // 546 = 14, 26, 78 ve 13'ün ortak katı: ızgaralar yerinde kalır
    cx = ax; cz = az;
  }
  // budget: bu çağrıda taranacak hücre sayısı. Bittiğinde true döner.
  function work(budget) {
    const J = job; if (!J) return true;
    while (budget > 0 && J.pass < PASSES.length) {
      const Pp = PASSES[J.pass], cell = Pp.cell, N = Math.ceil(Pp.R / cell), side = 2 * N + 1, total = side * side, bx0 = Math.round(J.ox / cell), bz0 = Math.round(J.oz / cell);
      for (; J.i < total && budget > 0; J.i++, budget--) {
        const ix = bx0 + (J.i % side) - N, iz = bz0 + ((J.i / side) | 0) - N, dist = Math.hypot(ix * cell - cx, iz * cell - cz);
        if (dist > Pp.R || (Pp.R0 && dist <= Pp.R0)) continue;
        if (Pp.kind !== 'agac') {
          if (J.nh >= MAXH - 4) continue;
          const L = lot(J.pass, ix, iz); if (L) J.nh += emitHouse(L, J.pass, J.nh, J.ox, J.oz, ix, iz);
        } else {
          if (J.nt >= MAXT - 4) continue;
          const x = (ix + (hash2(ix, iz, 31) - 0.5) * 0.8) * cell, z = (iz + (hash2(ix, iz, 32) - 0.5) * 0.8) * cell;
          const urb = geo.urban(x, z), veg = geo.veg(x, z), thin = 1 - 0.55 * (dist / Pp.R) * (dist / Pp.R);
          const p = (urb > 0.1 ? 0.10 + 0.22 * (1 - urb) + 0.3 * veg : clamp(veg * 1.3 - 0.07, 0, 0.92)) * thin;
          if (hash2(ix, iz, 33) > p) continue;
          if (urb > 0.06 && (lot(0, Math.round(x / 14), Math.round(z / 14)) || lot(1, Math.round(x / 26), Math.round(z / 26)))) continue;
          J.nt += emitTree(x, z, J.nt, J.ox, J.oz, ix, iz, urb, veg, dist);
        }
      }
      if (J.i >= total) { J.pass++; J.i = 0; }
    }
    if (J.pass < PASSES.length) return false;
    houses.upload(hA, J.nh);
    tPos.array.set(nT.pos.subarray(0, J.nt * 3)); tDim.array.set(nT.dim.subarray(0, J.nt * 4)); tTint.array.set(nT.tint.subarray(0, J.nt * 3));
    for (const a of [tPos, tDim, tTint]) { if (a.clearUpdateRanges) a.clearUpdateRanges(); a.needsUpdate = true; }
    tg.instanceCount = J.nt;
    countH = J.nh; countT = J.nt; shownX = J.ox; shownZ = J.oz; job = null; occDirty = true;
    return true;
  }
  return {
    get count() { return countH + countT; }, get houses() { return countH; }, get trees() { return countT; },
    get tris() { return countH * houses.tris + countT * 30; },
    setVisible(v) { houses.mesh.visible = trees.visible = v; occOn = v; },
    // ax, az: teknenin mutlak konumu; org: görüntü başlangıcı. now: tek seferde bitir (başlangıç, kayıttan devam)
    update(ax, az, org, now) {
      if (!job && Math.hypot(ax - cx, az - cz) > 250) start(ax, az);
      if (job) { if (now) while (!work(50000)); else work(6000); }
      houses.mesh.position.set(shownX - org.x, 0, shownZ - org.z); trees.position.copy(houses.mesh.position);
      if (occDirty) drawOcc(org);
      U.uOccUV.value.x = occX - org.x; U.uOccUV.value.y = occZ - org.z; U.uOccUV.value.w = occOn && countH + countT > 0 ? 1 : 0;
    },
    reset() { cx = cz = 1e12; job = null; },
    occ: occRT,
  };
}
