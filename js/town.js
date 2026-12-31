// Yerleşimler: üç boyutlu yapılar, tek çizimde çok örnek (instancing). Ağaçlar js/flora.js içindedir.
// Kasabalar gerçek yerlerindedir ve arazinin ölçülmüş eğimine oturur; her birinin yapıları oranın mimarisine göre üretilir
// (Hydra'da taş konaklar ve kiremit çatılar, Poros'ta beyaz evler, Pire kıyısında apartmanlar). Tek tek gerçek binalar değildir:
// parseller sabit bir ızgaradan, yoğunluk yerleşim haritasından gelir; aynı yere her gelişte aynı evler durur.
// Evler yamaçta yüzünü aşağıya, kıyıda denize döner.
// Tekne 250 m yol alınca liste birkaç kareye yayılarak yenilenir.
import { THREE, U, pick, clamp, canRender } from './lib.js';
import { boxGeometry, makePrims, primMaterial, PRIM_LOCAL } from './prims.js';

const MAXH = 30000;
const OCC_N = 2048, OCC_S = 2867.2;        // gölge haritası: 2,9 km'lik kare, 1,4 m çözünürlük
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
];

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
const OCC_FRAG = /* glsl */`
varying float vY;
void main() { gl_FragColor = vec4(vY, 0.0, 0.0, 1.0); }`;

function hash2(ix, iz, k) {
  let h = Math.imul(ix, 374761393) + Math.imul(iz, 668265263) + Math.imul(k, 1442695041);
  h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

export function createTowns(geo, scene, renderer) {
  const mat = primMaterial();
  const houses = makePrims(boxGeometry(), MAXH, mat, true); scene.add(houses.mesh);
  // gölge haritası: evler ve ağaçlar üstten bakışla, yükseklik olarak. Liste yenilenince bir kez çizilir.
  const occRT = new THREE.WebGLRenderTarget(OCC_N, OCC_N, { type: THREE.HalfFloatType, format: canRender(renderer, 'R16F', 'RED', 'HALF_FLOAT') ? THREE.RedFormat : THREE.RGBAFormat, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: true, stencilBuffer: false });
  const uOccC = { value: new THREE.Vector4(0, 0, 2 / OCC_S, 0) }, occScene = new THREE.Scene(), occCam = new THREE.Camera();
  const occH = new THREE.Mesh(houses.geometry, new THREE.ShaderMaterial({ uniforms: { uOccC }, vertexShader: OCC_HOUSE, fragmentShader: OCC_FRAG, side: THREE.DoubleSide }));
  occH.frustumCulled = false; occScene.add(occH);
  U.uOccTex.value = occRT.texture; U.uOccUV.value.z = 1 / OCC_S;
  let occX = 0, occZ = 0, occDirty = false, occOn = true, floraV = -1, floraT = 0;
  function drawOcc(org) {
    // harita merkezi: listenin kurulduğu andaki tekne konumu
    occX = cx; occZ = cz;
    occH.position.set(shownX - org.x, 0, shownZ - org.z); occH.updateMatrixWorld();
    uOccC.value.x = occX - org.x; uOccC.value.y = occZ - org.z;
    const prev = renderer.getRenderTarget();
    renderer.setRenderTarget(occRT); renderer.setClearColor(0x000000, 0); renderer.clear(true, true, false); renderer.render(occScene, occCam); if (T.flora) { T.flora.setOrigin(org); T.flora.drawOcc(renderer, occCam, uOccC.value, occX, occZ, OCC_S / 2); floraV = T.flora.version; } renderer.setRenderTarget(prev);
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

  const hA = houses.arrays();
  let cx = 1e12, cz = 1e12, job = null, shownX = 0, shownZ = 0, countH = 0;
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
  function start(ax, az) {
    job = { ox: Math.round(ax / 546) * 546, oz: Math.round(az / 546) * 546, nh: 0, pass: 0, i: 0 };      // 546 = 14, 26 ve 78'in ortak katı: ızgaralar yerinde kalır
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
        if (J.nh >= MAXH - 4) continue;
        const L = lot(J.pass, ix, iz); if (L) J.nh += emitHouse(L, J.pass, J.nh, J.ox, J.oz, ix, iz);
      }
      if (J.i >= total) { J.pass++; J.i = 0; }
    }
    if (J.pass < PASSES.length) return false;
    houses.upload(hA, J.nh);
    countH = J.nh; shownX = J.ox; shownZ = J.oz; job = null; occDirty = true;
    return true;
  }
  const T = {
    flora: null,                              // js/flora.js: ağaç taçları aynı gölge haritasına basılır
    get count() { return countH; }, get houses() { return countH; }, get trees() { return T.flora ? T.flora.counts.agac : 0; },
    get tris() { return countH * houses.tris + (T.flora ? (T.flora.counts.agac + T.flora.counts.cali) * 2 : 0); },
    // (x, z) noktasında ev parseli var mı
    hasHouse: (x, z) => !!(lot(0, Math.round(x / 14), Math.round(z / 14)) || lot(1, Math.round(x / 26), Math.round(z / 26))),
    setVisible(v) { houses.mesh.visible = v; if (T.flora) T.flora.setVisible(v); occOn = v; },
    // ax, az: teknenin mutlak konumu; org: görüntü başlangıcı. now: tek seferde bitir (başlangıç, kayıttan devam)
    update(ax, az, org, now) {
      if (!job && Math.hypot(ax - cx, az - cz) > 250) start(ax, az);
      if (job) { if (now) while (!work(50000)); else work(6000); }
      houses.mesh.position.set(shownX - org.x, 0, shownZ - org.z);
      // ağaç parselleri sonradan geldiyse harita da yenilenir (sık değil)
      if (T.flora && T.flora.version !== floraV && (now || (T.flora.pending === 0 && performance.now() - floraT > 1500))) { occDirty = true; floraT = performance.now(); }
      if (occDirty) drawOcc(org);
      U.uOccUV.value.x = occX - org.x; U.uOccUV.value.y = occZ - org.z; U.uOccUV.value.w = occOn ? 1 : 0;
    },
    reset() { cx = cz = 1e12; job = null; },
    occ: occRT,
  };
  return T;
}
