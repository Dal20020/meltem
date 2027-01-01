// Yerleşimler: gerçek kasaba dokusu. Sokak ağı, meydanlar, evler, bahçe duvarları ve anıt yapılar kasaba planından gelir (js/kasaba.js; plan
// tools/geo/kasaba.js ile üretilir): rıhtım yolu, onun ardında çarşı sokağı, yamacı kuşaklayan sokaklar, onları bağlayan merdivenli geçitler.
// Evler sokağa bakar, eski kasabada bitişik, dışarıda bahçelidir; her adanın yapı tarzı ayrıdır. Tek tek gerçek binalar değildir.
// Büyük kentte (Pire, Atina kıyısı) semt semt dönen ızgarada apartman adaları kurulur.
//
// Dünya 1092 m'lik parçalara bölünür. Parça bir kez kurulur (kareler arasına yayılarak), uzaklaşınca bırakılır; görüş alanı dışındaki
// parça çizilmez. Yakında bütün ayrıntı (ek yapı, baca, duvar, balkon), uzakta yalnız gövdeler, kentte çok uzakta yapı adaları çizilir.
// Üstten bakışla iki harita çizilir: yükseklik (gölge için) ve sokak haritası (arazi bunu okuyup asfaltı, taş döşemeyi, avluyu boyar).
import { THREE, U, uni, clamp, canRender } from './lib.js';
import { boxGeometry, plainBoxGeometry, balconyGeometry, cylGeometry, primMaterial, PRIM_LOCAL } from './prims.js';
import { openPlan } from './kasaba.js';
import { anitCiz } from './anit.js';
import { PARCA } from './mendirek.js';

const OCC_N = 2048, OCC_S = 2867.2;        // gölge ve sokak haritası: 2,9 km'lik kare, 1,4 m çözünürlük
const CH = 1092, R_APT = 2200, R_UZAK = 9500, R_EK = 950, R_BALK = 520;
const TILE = [[0.35, 0.170, 0.105], [0.39, 0.220, 0.145], [0.27, 0.140, 0.096], [0.33, 0.190, 0.140], [0.40, 0.250, 0.175], [0.30, 0.190, 0.140], [0.26, 0.180, 0.135]];
const BEYAZ = [0.79, 0.78, 0.75], TASR = [0.42, 0.39, 0.34];
// Yapı tarzları. duvar: renk (doğrusal), ağırlık, taş mı; hip: kiremit çatı oranı; rise: mahya yüksekliği; apt: katlı yapının apartman olma oranı;
// bah: arka bahçe duvarı oranı, tasD: bahçe duvarının taş olma oranı; balk: balkon oranı; duk: rıhtımda ve çarşıda dükkân oranı
const STYLES = {
  // gri taş kaptan konakları ile beyaz badanalı evler yan yana; çatılar kiremit
  hydra:   { duvar: [[0.47, 0.455, 0.42, 3.0, 1], [0.54, 0.50, 0.43, 1.6, 1], [0.80, 0.79, 0.76, 7.5], [0.76, 0.70, 0.55, 0.8], [0.70, 0.71, 0.70, 0.6]], hip: 0.93, rise: 2.1, apt: 0, bah: 0.55, tasD: 0.55, balk: 0.35, duk: 0.8 },
  // Sferia tepesini saran beyaz evler; aralarında aşı boyası, pembe ve uçuk mavi neoklasik cepheler
  poros:   { duvar: [[0.81, 0.80, 0.77, 8], [0.75, 0.66, 0.44, 2.0], [0.70, 0.50, 0.42, 1.2], [0.58, 0.66, 0.72, 0.8], [0.74, 0.71, 0.60, 1.5], [0.45, 0.41, 0.35, 0.6, 1]], hip: 0.92, rise: 1.9, apt: 0, bah: 0.4, tasD: 0.3, balk: 0.6, duk: 0.85 },
  // boyalı neoklasik cepheler: aşı boyası, krem, gül kurusu, uçuk mavi
  egina:   { duvar: [[0.80, 0.78, 0.73, 5], [0.76, 0.64, 0.40, 3.2], [0.74, 0.54, 0.42, 1.8], [0.75, 0.70, 0.58, 3.0], [0.58, 0.67, 0.70, 0.9], [0.46, 0.42, 0.35, 0.6, 1]], hip: 0.72, rise: 1.9, apt: 0.35, bah: 0.45, tasD: 0.35, balk: 0.7, duk: 0.85 },
  // beyaz ve krem kaptan evleri, yüksek bahçe duvarları, kırmızı kiremit
  spetses: { duvar: [[0.81, 0.80, 0.77, 7], [0.77, 0.69, 0.50, 2.4], [0.74, 0.71, 0.63, 1.8], [0.66, 0.45, 0.34, 0.6], [0.48, 0.44, 0.37, 0.8, 1]], hip: 0.94, rise: 2.1, apt: 0, bah: 0.8, tasD: 0.2, balk: 0.45, duk: 0.7 },
  balikci: { duvar: [[0.82, 0.81, 0.78, 8], [0.76, 0.72, 0.62, 1.5], [0.66, 0.71, 0.74, 0.7], [0.46, 0.42, 0.35, 0.8, 1]], hip: 0.55, rise: 1.7, apt: 0.1, bah: 0.4, tasD: 0.4, balk: 0.45, duk: 0.85 },
  koy:     { duvar: [[0.81, 0.80, 0.77, 6], [0.74, 0.69, 0.56, 1.5], [0.46, 0.42, 0.35, 2.4, 1]], hip: 0.75, rise: 1.8, apt: 0.1, bah: 0.55, tasD: 0.6, balk: 0.4, duk: 0.5 },
  sayfiye: { duvar: [[0.81, 0.80, 0.77, 7], [0.76, 0.72, 0.62, 3], [0.74, 0.62, 0.46, 1.2], [0.62, 0.60, 0.56, 0.6]], hip: 0.42, rise: 1.8, apt: 0.6, bah: 0.5, tasD: 0.3, balk: 0.75, duk: 0.6 },
  // Methana: kaplıca kasabası, neoklasik ile 1960'ların pansiyonları karışık; bazı duvarlar kara lav taşı
  kaplica: { duvar: [[0.79, 0.77, 0.72, 5], [0.75, 0.66, 0.46, 2.2], [0.72, 0.60, 0.50, 1.0], [0.16, 0.145, 0.135, 0.8, 1], [0.66, 0.68, 0.68, 0.8]], hip: 0.55, rise: 1.9, apt: 0.5, bah: 0.4, tasD: 0.6, balk: 0.7, duk: 0.75 },
  kasaba:  { duvar: [[0.79, 0.78, 0.75, 6], [0.74, 0.69, 0.58, 3], [0.62, 0.60, 0.56, 1], [0.74, 0.60, 0.44, 1.2], [0.45, 0.41, 0.35, 0.5, 1]], hip: 0.52, rise: 1.9, apt: 0.6, bah: 0.4, tasD: 0.35, balk: 0.65, duk: 0.8 },
  ova:     { duvar: [[0.78, 0.77, 0.74, 6], [0.73, 0.69, 0.58, 3], [0.62, 0.60, 0.56, 1]], hip: 0.5, rise: 1.8, apt: 0.55, bah: 0.35, tasD: 0.3, balk: 0.55, duk: 0.6 },
  kent:    { duvar: [[0.76, 0.75, 0.72, 5], [0.70, 0.66, 0.56, 4], [0.56, 0.55, 0.52, 2], [0.72, 0.62, 0.48, 2], [0.64, 0.49, 0.40, 1], [0.52, 0.55, 0.57, 1]], hip: 0, rise: 0, apt: 1, bah: 0, tasD: 0, balk: 0, duk: 0.8 },
}; STYLES.ovakoy = STYLES.ova;
const EV = 0, APT = 1, ADA = 2;

// Gölge haritası çizimi: üstten bakış, renk = yüzeyin deniz seviyesinden yüksekliği (en yüksek kazanır: en büyük değer karışımı)
const OCC_HOUSE = /* glsl */`
attribute float aPart; attribute vec3 iPos; attribute vec4 iSize; attribute vec4 iCol; attribute vec4 iRoof; attribute float iFlag;
uniform vec4 uOccC; varying float vY;
${PRIM_LOCAL}
void main() {
  vec3 l = primLocal(position, aPart, iSize, iRoof.w, iFlag);
  float c = cos(iCol.w), s = sin(iCol.w);
  vec3 w = vec3(l.x * c + l.z * s, l.y, -l.x * s + l.z * c) + iPos + modelMatrix[3].xyz;
  vY = w.y; gl_Position = vec4((w.xz - uOccC.xy) * uOccC.z, 0.0, 1.0);
}`;
const OCC_FRAG = /* glsl */`
varying float vY;
void main() { gl_FragColor = vec4(vY, 0.0, 0.0, 1.0); }`;
// Sokak haritası: her kanal bir yüzeyin kenarına içeriden uzaklık (0,5 kenar, 16 m'lik aralık): r asfalt, g taş sokak, a rıhtım ve meydan; b: yapı duvarına yakınlık
const YOL_VERT = /* glsl */`
attribute vec2 aK; attribute vec4 iA; attribute vec2 iB; uniform float uS; varying vec2 vP; flat varying vec4 vA; flat varying vec2 vB;
void main() { vec2 d = iA.zw - iA.xy; d /= max(length(d), 1e-3); float e = iB.x + 6.5; vP = mix(iA.xy - d * e, iA.zw + d * e, aK.x) + vec2(-d.y, d.x) * aK.y * e; vA = iA; vB = iB; gl_Position = vec4(vP * uS, 0.0, 1.0); }`;
const YOL_FRAG = /* glsl */`
varying vec2 vP; flat varying vec4 vA; flat varying vec2 vB;
void main() { vec2 a = vP - vA.xy, b = vA.zw - vA.xy; float d = length(a - b * clamp(dot(a, b) / max(dot(b, b), 1e-4), 0.0, 1.0)), v = clamp(0.5 + (vB.x - d) / 16.0, 0.0, 1.0); int k = int(vB.y + 0.5); gl_FragColor = vec4(k == 0 ? v : 0.0, k == 1 ? v : 0.0, 0.0, k == 3 ? v : 0.0); }`;
const AVLU_VERT = /* glsl */`
attribute vec2 aK; attribute vec3 iPos; attribute vec4 iSize; attribute vec4 iCol; uniform float uS; uniform vec4 uOccC; varying vec2 vQ; flat varying vec2 vH;
void main() { vec2 e = iSize.xz * 0.5 + 5.0; vQ = aK * e; vH = iSize.xz * 0.5; float c = cos(iCol.w), s = sin(iCol.w); gl_Position = vec4((vec2(vQ.x * c + vQ.y * s, -vQ.x * s + vQ.y * c) + iPos.xz + modelMatrix[3].xz - uOccC.xy) * uS, 0.0, 1.0); }`;
const AVLU_FRAG = /* glsl */`
varying vec2 vQ; flat varying vec2 vH;
void main() { gl_FragColor = vec4(0.0, 0.0, clamp(1.0 - length(max(abs(vQ) - vH, 0.0)) / 5.0, 0.0, 1.0), 0.0); }`;

function hash2(ix, iz, k) {
  let h = Math.imul(ix, 374761393) + Math.imul(iz, 668265263) + Math.imul(k, 1442695041);
  h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

// örnek biriktirici: yer(3) yüzey(1) boyut(4) duvar rengi + yön(4) çatı rengi + tohum(4)
class Yigin {
  constructor() { this.a = new Float32Array(16 * 256); this.n = 0; }
  koy(x, y, z, sx, sy, sz, cap, w, yaw, r, seed, flag) {
    let o = this.n * 16; if (o + 16 > this.a.length) { const b = new Float32Array(this.a.length * 2); b.set(this.a); this.a = b; } const a = this.a;
    a[o++] = x; a[o++] = y; a[o++] = z; a[o++] = flag; a[o++] = sx; a[o++] = sy; a[o++] = sz; a[o++] = cap; a[o++] = w[0]; a[o++] = w[1]; a[o++] = w[2]; a[o++] = yaw; a[o++] = r[0]; a[o++] = r[1]; a[o++] = r[2]; a[o] = seed; this.n++;
  }
}

export function createTowns(geo, scene, renderer, planJson) {
  const plan = openPlan(planJson, geo), mat = primMaterial(), group = new THREE.Group(); scene.add(group);
  const sirali = (g) => { if (!g.index) { g.index = new Uint16Array(g.pos.length / 3); for (let i = 0; i < g.index.length; i++) g.index[i] = i; } return g; };
  const taban = [boxGeometry(), plainBoxGeometry(), balconyGeometry(), sirali(cylGeometry(20))].map((g) => ({ pos: new THREE.BufferAttribute(g.pos, 3), part: new THREE.BufferAttribute(g.part, 1), index: new THREE.BufferAttribute(g.index, 1), tris: g.index.length / 3 }));
  // gölge haritası (yükseklik) ve sokak haritası: üstten bakış
  const MAXB = { blending: THREE.CustomBlending, blendEquation: THREE.MaxEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendEquationAlpha: THREE.MaxEquation, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneFactor, depthTest: false, depthWrite: false, side: THREE.DoubleSide };
  const occRT = new THREE.WebGLRenderTarget(OCC_N, OCC_N, { type: THREE.HalfFloatType, format: canRender(renderer, 'R16F', 'RED', 'HALF_FLOAT') ? THREE.RedFormat : THREE.RGBAFormat, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false, stencilBuffer: false });
  const yolRT = new THREE.WebGLRenderTarget(OCC_N, OCC_N, { type: THREE.UnsignedByteType, format: THREE.RGBAFormat, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false, stencilBuffer: false });
  const uOccC = { value: new THREE.Vector4(0, 0, 2 / OCC_S, 0) }, uS = { value: 2 / OCC_S }, occScene = new THREE.Scene(), occCam = new THREE.Camera();
  const occMat = new THREE.ShaderMaterial(Object.assign({ uniforms: { uOccC }, vertexShader: OCC_HOUSE, fragmentShader: OCC_FRAG }, MAXB)), yolMat = new THREE.ShaderMaterial(Object.assign({ uniforms: { uS }, vertexShader: YOL_VERT, fragmentShader: YOL_FRAG }, MAXB)), avluMat = new THREE.ShaderMaterial(Object.assign({ uniforms: { uS, uOccC }, vertexShader: AVLU_VERT, fragmentShader: AVLU_FRAG }, MAXB));
  U.uOccTex.value = occRT.texture; uni('uYolTex', null).value = yolRT.texture; U.uOccUV.value.z = 1 / OCC_S;
  let occX = 1e12, occZ = 1e12, occOn = true, occV = -1, floraV = -1, sokakV = -1, occT = 0, version = 0;
  const yolA = { A: new THREE.InstancedBufferAttribute(new Float32Array(9000 * 4), 4), B: new THREE.InstancedBufferAttribute(new Float32Array(9000 * 2), 2) }, yolG = new THREE.InstancedBufferGeometry(); yolA.A.setUsage(THREE.DynamicDrawUsage); yolA.B.setUsage(THREE.DynamicDrawUsage);
  yolG.setAttribute('aK', new THREE.BufferAttribute(new Float32Array([0, -1, 1, -1, 1, 1, 0, 1]), 2)); yolG.setAttribute('position', new THREE.BufferAttribute(new Float32Array(12), 3)); yolG.setIndex([0, 1, 2, 0, 2, 3]); yolG.setAttribute('iA', yolA.A); yolG.setAttribute('iB', yolA.B);
  const yolMesh = new THREE.Mesh(yolG, yolMat), kare = new THREE.BufferAttribute(new Float32Array([-1, -1, 1, -1, 1, 1, -1, 1]), 2), kareI = new THREE.BufferAttribute(new Uint16Array([0, 1, 2, 0, 2, 3]), 1), bosP = new THREE.BufferAttribute(new Float32Array(12), 3); yolMesh.frustumCulled = false;
  const pickW = (st, u) => { let tot = 0; for (const w of st.duvar) tot += w[3]; let a = u * tot; for (const w of st.duvar) { a -= w[3]; if (a <= 0) return w; } return st.duvar[0]; };
  const C4 = [[-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, 0.5]];

  // Bir yapı. yaw: yerel +z sokağa bakar; fl: 1 caddede, 2 rıhtımda, 4 konak, 8 dik sokakta. B: { ana, ek, kutu, balk, sil } yığınları; ox, oz parçanın köşesi
  function emitEv(B, ox, oz, st, x, z, w, d, yaw, kat, fl) {
    const ix = Math.round(x * 2), iz = Math.round(z * 2), H = (k) => hash2(ix, iz, k), c = Math.cos(yaw), s = Math.sin(yaw), X = (lx, lz) => x + lx * c + lz * s, Z = (lx, lz) => z - lx * s + lz * c, yer = (lx, lz) => geo.height(X(lx, lz), Z(lx, lz));
    const u1 = H(1), u5 = H(5), cadde = fl & 1, sahil = fl & 2, konak = fl & 4, apt = kat >= 3 && w > 9 && H(20) < st.apt, tip = apt ? APT : EV; let lo = 1e9, hi = -1e9; for (const q of C4) { const hh = yer(q[0] * w, q[1] * d); if (hh < lo) lo = hh; if (hh > hi) hi = hh; } if (lo < 0.2) lo = 0.2;
    const on = yer(0, d / 2 + 0.4), kot = clamp(on - lo + 0.14, 0.12, hi - lo + 0.4), hip = !apt && u5 < st.hip ? st.rise * (0.8 + 0.4 * u1) * Math.min(1, Math.min(d, w) / 8.5) * (konak ? 1.15 : 1) : 0, FH = apt ? 3 : 2.95, alin = apt ? 0.95 : 0.62, hgt = kat * FH + alin + kot + 1.5;      // zemin kat sokakla aynı kotta; yamaçta altı taş bodrum
    let wc = pickW(st, H(6)); if (konak && st === STYLES.hydra) wc = st.duvar[H(7) < 0.6 ? 0 : 1]; if (apt && wc[4]) wc = st.duvar[0]; const tc = TILE[(H(8) * TILE.length) | 0], tone = 0.92 + 0.14 * H(9), wall = [wc[0] * tone, wc[1] * tone, wc[2] * tone], seed = 1 + u1 * 96, tas = wc[4] ? 100 : 0;
    const duk = (sahil && H(67) < st.duk) || (cadde && H(67) < st.duk * 0.6) ? 1 : 0, balk = !apt && kat >= 2 && H(68) < st.balk ? 2 : 0;
    B.ana.koy(x - ox, lo - 1.5, z - oz, w + 0.25, hgt, d, hip, wall, yaw, tc, seed + tas, tip + kat * 0.1 + (duk + balk) * 0.01);
    const at = (Y, lx, lz, by, sx, sy, sz, cap, col, roof, flag, k, t = 0) => Y.koy(X(lx, lz) - ox, by, Z(lx, lz) - oz, sx, sy, sz, cap, col, yaw, roof, 1 + ((seed * 7.7 + k * 13.1) % 96) + t, flag), bos = (lx, lz, e) => !plan.yapida(X(lx, lz), Z(lx, lz), e) && plan.yolUz(X(lx, lz), Z(lx, lz)) > e && geo.sd(X(lx, lz), Z(lx, lz)) < -6, yD = lo - 1.5 + hgt - alin + (apt ? 0.4 : 0.05), dW = H(56) < st.tasD ? TASR : BEYAZ, dT = dW === TASR ? 7 : 2;
    if (!apt) {
      // arkaya ya da yana yaslanan tek katlı bölüm (plan L biçimi alır)
      const a1 = H(61), a2 = H(62), a3 = H(63);
      if (a1 < 0.5) { const yan = a1 < 0.16, sg = a2 < 0.5 ? -1 : 1, w2 = yan ? w * 0.42 : w * (0.45 + 0.3 * a2), d2 = yan ? d * 0.6 : d * (0.42 + 0.25 * a3), lx = yan ? sg * (w / 2 + w2 / 2 - 0.2) : sg * (w - w2) / 2, lz = yan ? -(d - d2) / 2 : -(d / 2 + d2 / 2 - 0.3); if (bos(lx + sg * (yan ? w2 * 0.42 : 0), lz - (yan ? 0 : d2 * 0.42), 0.15) && bos(lx, lz + (yan ? d2 * 0.3 : -d2 * 0.1), 0.1)) { const gh = yer(lx, lz); if (gh > 0.3 && Math.abs(gh - lo) < 5) at(B.ek, lx, lz, Math.min(gh, lo) - 1.5, w2, 2.95 + 0.62 + 1.65 + Math.max(0, gh - lo) * 0.6, d2, a3 < 0.5 && hip > 0 ? st.rise * 0.6 : 0, wall, tc, 0.1, 1, tas); } }
      if (hip > 0 && H(64) < 0.62) at(B.kutu, (H(65) - 0.5) * w * 0.5, (H(66) - 0.5) * d * 0.3, lo - 1.5 + hgt - 0.3, 0.62, hip * 0.75 + 1.0, 0.62, 0, [wall[0] * 0.88, wall[1] * 0.86, wall[2] * 0.83], tc, 2, 2);
      if (hip === 0) {      // düz damda korkuluk, güneş kolektörü ve su deposu, merdiven evi, asma çardağı
        const cv = 0.95; for (const [lx, lz, sx, sz] of [[0, d / 2 - 0.12, w, 0.24], [0, -d / 2 + 0.12, w, 0.24], [w / 2 - 0.12, 0, 0.24, d], [-w / 2 + 0.12, 0, 0.24, d]]) at(B.kutu, lx, lz, yD + 0.35, sx + 0.2, cv - 0.35, sz, 0, wall, tc, 2, 9);
        if (H(70) < 0.6) { const lx = (H(71) - 0.5) * w * 0.5, lz = (H(72) - 0.5) * d * 0.4; at(B.kutu, lx, lz, yD + 0.35, 1.9, 1.05, 1.1, 0, [0.030, 0.038, 0.060], tc, 2, 10); at(B.kutu, lx, lz - 0.62, yD + 1.15, 1.7, 0.52, 0.5, 0, [0.66, 0.67, 0.68], tc, 2, 11); } if (H(73) < 0.4) at(B.kutu, -w * 0.28, -d * 0.24, yD, 2.6, 2.6, 2.6, 0, wall, tc, 2, 12);
        if (H(74) < 0.35) { at(B.kutu, w * 0.18, d * 0.16, yD + 2.35, w * 0.46, 0.22, d * 0.42, 0, H(75) < 0.6 ? [0.075, 0.125, 0.035] : [0.42, 0.33, 0.20], tc, 2, 13); for (const [i, j] of C4) at(B.kutu, w * 0.18 + i * w * 0.42, d * 0.16 + j * d * 0.38, yD, 0.1, 2.4, 0.1, 0, [0.22, 0.14, 0.08], tc, 2, 14); }
      }
      if (balk) { const nC = Math.max(1, Math.floor((w - 1) / (2.6 + (seed * 1.31 % 1) * 0.8))), cw = (w - 0.9) / nC, col = (Math.floor(nC * 0.5) + 0.5 - nC / 2) * cw; for (let k = 0; k < (kat > 2 && H(58) < 0.5 ? 2 : 1); k++) at(B.balk, col, d / 2, lo - 1.5 + hgt - 0.62 - 2.95 * (k + 1) - 0.12, Math.min(cw * (nC > 2 && H(69) < 0.4 ? 3 : 1) - 0.1, w - 0.6), 1, 1.05, H(57) < 0.22 ? 1 : 0, [0.62, 0.60, 0.56], [0.55, 0.50, 0.40], 6, 3); }
      if (sahil && H(59) < 0.5) at(B.kutu, 0, d / 2 + 0.03, lo - 1.5 + hgt - 0.62 - 2.95 * (kat - 1) - 0.05, w, 0.16, 0.16, 0, BEYAZ, tc, 2, 15);      // kat silmesi
      // arka bahçe duvarı: sokak aralarındaki bahçeleri böler
      if (H(55) < st.bah) { const lz = -(d / 2 + 3.2 + 4.5 * H(54)), ww = w + 1; if (bos(0, lz, 0.2) && bos(ww * 0.45, lz, 0.2) && bos(-ww * 0.45, lz, 0.2)) { const a = yer(-ww * 0.45, lz), b = yer(ww * 0.45, lz), m = Math.min(a, b), M = Math.max(a, b); if (m > 0.3 && M - m < 3) { at(B.kutu, 0, lz, m - 0.8, ww, M - m + 0.8 + 1.5, 0.35, 0, dW, tc, dT, 4); const lx = ww / 2 - 0.15, l2 = -lz - d / 2; at(B.kutu, lx, lz + l2 / 2, m - 0.8, 0.35, M - m + 0.8 + 1.4, l2, 0, dW, tc, dT, 5); } } }
    } else {
      // dam çıkması (merdiven ve asansör kulesi), geri çekilmiş üst kat, kolektörler
      const u2 = H(2), u3 = H(3); at(B.kutu, (H(62) - 0.5) * w * 0.5, (H(63) - 0.5) * d * 0.4, yD - 0.4, 3.4 + 2 * u2, 3.0, 3.0 + 2 * u3, 0, [wall[0] * 0.92, wall[1] * 0.92, wall[2] * 0.92], tc, 2, 1);
      if (H(64) < 0.45) at(B.ek, 0, -d * 0.10, yD - 0.4, w * 0.80, 3.95, d * 0.68, 0, [wall[0] * 0.98, wall[1] * 0.98, wall[2] * 0.98], tc, 1.14, 3); for (let k = 0; k < 3; k++) if (H(90 + k) < 0.6) at(B.kutu, (H(93 + k) - 0.5) * w * 0.8, (H(96 + k) - 0.5) * d * 0.8, yD - 0.4, 1.1 + H(99 + k), 1.5, 1.0, 0, k ? [0.60, 0.61, 0.62] : [0.05, 0.06, 0.09], tc, 2, 4 + k);
    }
  }

  // ---- parçalar: planın yapıları, duvarları ve anıtları parçalara dağıtılır ----
  const chunks = new Map(), N0 = Math.floor(geo.x0 / CH), N1 = Math.ceil((geo.x0 + geo.size) / CH), M0 = Math.floor(geo.z0 / CH), M1 = Math.ceil((geo.z0 + geo.size) / CH), KUME = [], kova = new Map();
  const kv = (x, z) => { const k = Math.floor(x / CH) + ',' + Math.floor(z / CH); let q = kova.get(k); if (!q) kova.set(k, q = { ev: [], du: [], an: [], ri: [], me: [] }); return q; };
  plan.kasabalar.forEach((K, ki) => { for (let i = 0; i < K.Y.n; i++) kv(K.Y.x[i], K.Y.z[i]).ev.push(ki * 65536 + i); for (let i = 0; i < K.D.n; i++) kv(K.D.x[i], K.D.z[i]).du.push(ki * 65536 + i); for (const a of K.anit) kv(a.x, a.z).an.push(a); });
  plan.yollar.forEach((y) => { if (y.sahil) for (let k = 0; k + 1 < y.n; k++) { const x0 = y.p[k * 2], z0 = y.p[k * 2 + 1], x1 = y.p[k * 2 + 2], z1 = y.p[k * 2 + 3], m = Math.max(1, Math.round(Math.hypot(x1 - x0, z1 - z0) / 6)); for (let q = 0; q < m; q++) kv(x0 + (x1 - x0) * (q + 0.5) / m, z0 + (z1 - z0) * (q + 0.5) / m).ri.push(x0 + (x1 - x0) * q / m, z0 + (z1 - z0) * q / m, x0 + (x1 - x0) * (q + 1) / m, z0 + (z1 - z0) * (q + 1) / m); } });
  for (const k of PARCA) { const m = Math.max(1, Math.round(k.a * 2 / 11)); for (let q = 0; q < m; q++) { const f = (q + 0.5) / m, x = k.ax + (k.bx - k.ax) * f, z = k.az + (k.bz - k.az) * f; kv(x, z).me.push({ k, x, z, L: k.a * 2 / m, son: k.son && q === m - 1, bas: q === 0 && k.i > 0 }); } }
  // rıhtım duvarı: yol çizgisinden kıyıya inilir, su kenarı boyunca kesme taş duvar ve harpuşta taşı örülür (arazi ağının yumuşattığı köşe keskinleşir)
  const kiyiya = (x, z) => { for (let k = 0; k < 6; k++) { const d = geo.shore(x, z); if (Math.abs(d) < 0.12) break; const e = 3, gx = geo.sd(x + e, z) - geo.sd(x - e, z), gz = geo.sd(x, z + e) - geo.sd(x, z - e), l = Math.hypot(gx, gz); if (l < 0.5) return null; x -= gx / l * d; z -= gz / l * d; } return Math.abs(geo.shore(x, z)) < 0.8 ? [x, z, 0] : null; };
  const isin = (x, z, nx, nz) => { for (let t = 1.5; t < 46; t += 1.5) if (geo.shore(x + nx * t, z + nz * t) > 0) { let a = t - 1.5, b = t; for (let k = 0; k < 6; k++) { const m = (a + b) / 2; if (geo.shore(x + nx * m, z + nz * m) > 0) b = m; else a = m; } return [x + nx * b, z + nz * b, 0]; } return null; };
  function rihtim(B, ox, oz, ax, az, bx, bz) {
    let a = kiyiya(ax, az), b = kiyiya(bx, bz), L = a && b ? Math.hypot(b[0] - a[0], b[1] - a[1]) : 99;
    if (L < 0.8 || L > 22) {      // kıyıya en kısa yol belirsizse (dar burun, köşe): yola dik, denize doğru
      const l = Math.hypot(bx - ax, bz - az) || 1, cx = (ax + bx) / 2, cz = (az + bz) / 2; let px = -(bz - az) / l, pz = (bx - ax) / l; if (geo.sd(cx + px * 16, cz + pz * 16) < geo.sd(cx - px * 16, cz - pz * 16)) { px = -px; pz = -pz; }
      a = isin(ax, az, px, pz); b = isin(bx, bz, px, pz); L = a && b ? Math.hypot(b[0] - a[0], b[1] - a[1]) : 99; if (L < 0.8 || L > 22) return;
    }
    const dx = b[0] - a[0], dz = b[1] - a[1]; const mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2; if (geo.height((ax + bx) / 2, (az + bz) / 2) > 3.2) return;
    let nx = -dz / L, nz = dx / L; if (geo.sd(mx + nx * 4, mz + nz * 4) < geo.sd(mx - nx * 4, mz - nz * 4)) { nx = -nx; nz = -nz; } const yaw = Math.atan2(nx, nz), h = hash2(Math.round(mx * 2), Math.round(mz * 2), 81), t = 0.88 + 0.24 * h, T0 = [0.36 * t, 0.345 * t, 0.31 * t], T1 = [0.50 * t, 0.48 * t, 0.435 * t];
    B.kutu.koy(mx - nx * 0.95 - ox, -1.7, mz - nz * 0.95 - oz, L + 0.5, 2.86, 2.6, 0, T0, yaw, T0, 1 + h * 96, 3); B.kutu.koy(mx + nx * 0.12 - ox, 1.12, mz + nz * 0.12 - oz, L + 0.35, 0.17, 0.62, 0, T1, yaw, T1, 1 + h * 60, 3);
    if (h < 0.55) { const KD = [0.040, 0.042, 0.048], bo = (y, e, yk, kp) => B.sil.koy(mx - nx * 0.55 - ox, y, mz - nz * 0.55 - oz, e, yk, e, kp, KD, yaw, KD, 1, 2); bo(1.2, 0.40, 0.05, -0.03); bo(1.24, 0.25, 0.30, -0.02); bo(1.53, 0.40, 0.055, -0.085); }      // iskele babası
    if (h > 0.45 && h < 0.7) B.kutu.koy(mx + nx * 0.42 - ox, 0.18, mz + nz * 0.42 - oz, 0.62, 0.62, 0.2, 0, [0.03, 0.03, 0.032], yaw, T1, 1, 2.02);      // lastik usturmaça
  }
  // mendirek: kesme taş ve beton gövde, iki kenarda harpuşta, taş dökme yanında dalga duvarı, iç yanında babalar ve lastikler
  function mendirek(B, ox, oz, J) {
    const { k, x, z, L } = J, nx = -k.uz, nz = k.ux, yaw = Math.atan2(nx, nz), h = hash2(Math.round(x * 2), Math.round(z * 2), 91), t = 0.90 + 0.18 * h, T0 = [0.40 * t, 0.385 * t, 0.35 * t], T1 = [0.52 * t, 0.50 * t, 0.455 * t], BT = [0.46 * t, 0.45 * t, 0.42 * t], en = k.b, kot = k.kot, KY = [0.045, 0.045, 0.05];
    const at = (o, u, y, sx, sy, sz, w, f, a = yaw) => B.kutu.koy(x + nx * o + k.ux * u - ox, y, z + nz * o + k.uz * u - oz, sx, sy, sz, 0, w, a, w, 1 + ((h * 96 + Math.abs(o) * 7 + u * 3) % 95), f);
    at(0, 0, -3.0, L + 0.06, 3.0 + kot - 0.02, 2 * en, T0, 3); at(0, 0, kot - 0.03, L + 0.04, 0.05, 2 * en - 0.9, BT, 3); if (J.bas) at(0, -L / 2, -3.0, en * 1.55, 3.0 + kot - 0.04, en * 1.55, T0, 3, yaw + 0.6);
    for (const s of [1, -1]) { if (k.tas === s) { at(s * (en - 0.30), 0, kot - 0.05, L + 0.08, 1.30, 0.60, T1, 3); continue; } at(s * (en - 0.22), 0, kot - 0.06, L + 0.08, 0.17, 0.60, T1, 3); for (const u of [-0.25, 0.25]) { const o = s * (en - 0.72), bb = (y, e, yk, kp) => B.sil.koy(x + nx * o + k.ux * u * L - ox, kot + y, z + nz * o + k.uz * u * L - oz, e, yk, e, kp, KY, yaw, KY, 1, 2); bb(0.0, 0.40, 0.05, -0.03); bb(0.04, 0.25, 0.30, -0.02); bb(0.33, 0.40, 0.055, -0.085); at(s * (en + 0.10), u * L + 1.6, 0.25, 0.62, 0.62, 0.20, [0.03, 0.03, 0.032], 2.02); } }
    if (k.tas) { const K1 = [0.34 * t, 0.325 * t, 0.29 * t], K2 = [0.27 * t, 0.258 * t, 0.23 * t]; at(k.tas * (en + 1.15), 0, -2.0, L + 0.1, 2.0 + 1.05, 2.7, K1, 7); at(k.tas * (en + 3.25), 0, -2.0, L + 0.1, 2.0 + 0.42, 2.2, K2, 7); if (J.son) for (let i = 0; i < 4; i++) { const a = 0.35 + i * 0.52, c = Math.cos(a) * k.tas, s = Math.sin(a); at(c * (en + 1.1), L / 2 + s * (en + 1.1), -2.0, 4.2, 2.0 + 1.0, 2.6, K1, 7, yaw - a * k.tas); at(c * (en + 3.0), L / 2 + s * (en + 3.0), -2.0, 5.0, 2.0 + 0.40, 2.2, K2, 7, yaw - a * k.tas); } }
    if (J.son) { for (const a of [0, 0.7854]) at(0, L / 2, -3.0, en * 1.66, 3.0 + kot - 0.05, en * 1.66, T0, 3, yaw + a); if (k.tas) for (let i = 0; i < 3; i++) { const a = i * 0.62 - 0.1, c = Math.cos(a) * k.tas, s = Math.sin(a); at(c * (en * 0.92), L / 2 + s * en * 0.92, kot - 0.05, 2.9, 1.30, 0.6, T1, 3, yaw - a * k.tas); } }
  }
  for (let j = M0; j < M1; j++) for (let i = N0; i < N1; i++) {
    const kq = kova.get(i + ',' + j); let kent = 0; for (let b = 0; b < 7; b++) for (let a = 0; a < 7; a++) { const x = (i + (a + 0.5) / 7) * CH, z = (j + (b + 0.5) / 7) * CH; if (geo.sd(x, z) > 40 || geo.urban(x, z) < 0.06) continue; if (plan.kentte(x, z)) kent++; }
    if (kq || kent) KUME.push({ i, j, ev: kq || null, kent, x: (i + 0.5) * CH, z: (j + 0.5) * CH });
  }
  function mesh(kind, Y) {
    const t = taban[kind], g = new THREE.InstancedBufferGeometry(), ib = new THREE.InstancedInterleavedBuffer(Y.a.slice(0, Y.n * 16), 16), at = (n, s, o) => g.setAttribute(n, new THREE.InterleavedBufferAttribute(ib, s, o));
    g.setAttribute('position', t.pos); g.setAttribute('aPart', t.part); g.setIndex(t.index); at('iPos', 3, 0); at('iFlag', 1, 3); at('iSize', 4, 4); at('iCol', 4, 8); at('iRoof', 4, 12); g.instanceCount = Y.n;
    const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.matrixAutoUpdate = m.matrixWorldAutoUpdate = false; m.visible = false; m.userData.n = Y.n; group.add(m);
    if (kind === 0) { const q = new THREE.InstancedBufferGeometry(); q.setAttribute('position', bosP); q.setAttribute('aK', kare); q.setIndex(kareI); q.setAttribute('iPos', g.attributes.iPos); q.setAttribute('iSize', g.attributes.iSize); q.setAttribute('iCol', g.attributes.iCol); q.instanceCount = Y.n; const a = new THREE.Mesh(q, avluMat); a.frustumCulled = false; a.matrixAutoUpdate = a.matrixWorldAutoUpdate = false; m.userData.avlu = a; }
    return m;
  }
  // iş: { q: küme, kind, i } — parça parça ilerler, istenince yarıda bırakılır
  let job = null, queue = [], qx = 1e12, qz = 1e12, shown = 0, shownT = 0; const box = new THREE.Sphere(), frus = new THREE.Frustum(), pm = new THREE.Matrix4(), BOL = 4;
  function step(limit) {      // limit: bitiş zamanı (ms). İş biterse true
    const J = job, ox = J.q.i * CH, oz = J.q.j * CH, B = J.B;
    if (J.kind === EV) {
      const Q = J.q.ev, ne = Q.ev.length, nd = Q.du.length, na = Q.an.length, nr = Q.ri.length / 4, T = ne + nd + na + nr + Q.me.length;
      for (; J.i < T; J.i++) {
        if ((J.i & 7) === 7 && performance.now() > limit) return false;
        if (J.i < ne) { const v = Q.ev[J.i], K = plan.kasabalar[(v / 65536) | 0], Y = K.Y, i = v & 65535; emitEv(B, ox, oz, STYLES[K.tarz], Y.x[i], Y.z[i], Y.w[i], Y.d[i], Y.a[i], Y.kat[i], Y.fl[i]); }
        else if (J.i < ne + nd) {
          const v = Q.du[J.i - ne], K = plan.kasabalar[(v / 65536) | 0], D = K.D, i = v & 65535, st = STYLES[K.tarz], x = D.x[i], z = D.z[i], L = D.L[i], a = D.a[i], c = Math.cos(a), s = Math.sin(a), h0 = geo.height(x - c * L * 0.48, z + s * L * 0.48), h1 = geo.height(x + c * L * 0.48, z - s * L * 0.48), m = Math.min(h0, h1), M = Math.max(h0, h1), hh = hash2(Math.round(x * 2), Math.round(z * 2), 21); if (m < 0.3 || M - m > 4) continue;
          const tasM = hh < st.tasD, w = tasM ? TASR : BEYAZ, par = Math.max(1, Math.ceil((M - m) / 0.9)); for (let k = 0; k < par; k++) { const f = (k + 0.5) / par - 0.5, px = x + c * L * f, pz = z - s * L * f, g = Math.min(geo.height(px - c * L / par / 2, pz + s * L / par / 2), geo.height(px + c * L / par / 2, pz - s * L / par / 2)); B.kutu.koy(px - ox, g - 0.7, pz - oz, L / par + 0.04, D.h[i] + 0.7 + (M - m) / par, 0.34, 0, w, a, w, 1 + hh * 96, tasM ? 7 : 2); }      // yamaçta basamak basamak duvar
        } else if (J.i < ne + nd + na) anitCiz(Q.an[J.i - ne - nd], geo, B, ox, oz); else if (J.i >= ne + nd + na + nr) mendirek(B, ox, oz, Q.me[J.i - ne - nd - na - nr]); else { const i = (J.i - ne - nd - na) * 4; rihtim(B, ox, oz, Q.ri[i], Q.ri[i + 1], Q.ri[i + 2], Q.ri[i + 3]); }
      }
    } else {
      for (; J.i < BOL * BOL; J.i++) {
        if (J.i && performance.now() > limit) return false; const a = J.i % BOL, b = (J.i / BOL) | 0, e = CH / BOL;
        plan.kentAda(ox + a * e, oz + b * e, ox + (a + 1) * e, oz + (b + 1) * e, J.kind === ADA, (x, z, w, d, yaw, kat, h) => {
          if (J.kind === APT) { emitEv(B, ox, oz, STYLES.kent, x, z, w, d, yaw, Math.max(3, kat), h < 0.35 ? 3 : 1); return; }
          // çok uzakta: sıranın bütünü iki üç kütle, boyları ayrı
          const gh = geo.height(x, z); if (gh < 0.3) return; const n = 2, c = Math.cos(yaw), s = Math.sin(yaw); { const h1 = hash2(Math.round(x), Math.round(z), 39), wc = pickW(STYLES.kent, h1), t = 0.86 + 0.26 * h1; if (h1 < 0.86) B.sil.koy(x - ox, gh - 4, z - oz, w * 0.94, (kat + (h1 - 0.5) * 2) * 3 + 5.2, d * 1.15, 0, [wc[0] * t, wc[1] * t, wc[2] * t], yaw, TILE[0], 1 + h1 * 96, 1 + kat * 0.1); } for (let k = 0; k < n; k++) { const h1 = hash2(Math.round(x), Math.round(z), 40 + k), wc = pickW(STYLES.kent, hash2(Math.round(x), Math.round(z), 50 + k)), t = 0.86 + 0.26 * h1, kt = clamp(kat + Math.round((h1 - 0.5) * 3), 2, 8), l = (k + 0.5) / n - 0.5; B.kutu.koy(x + c * w * l - ox, gh - 4, z - s * w * l - oz, w / n, kt * 3 + 5.2, d, 0, [wc[0] * t, wc[1] * t, wc[2] * t], yaw, TILE[0], 1 + h1 * 96, 1 + kt * 0.1); }
        });
      }
    }
    const key = J.q.i + ',' + J.q.j; let c = chunks.get(key); if (!c) { c = { q: J.q, k: [null, null, null], h: 0 }; chunks.set(key, c); }
    const nAna = B.ana.n; if (B.ek.n) { const a = new Yigin(); a.a = new Float32Array((nAna + B.ek.n) * 16); a.a.set(B.ana.a.subarray(0, nAna * 16)); a.a.set(B.ek.a.subarray(0, B.ek.n * 16), nAna * 16); a.n = nAna + B.ek.n; B.ana = a; }
    let h = 0; for (const Y of [B.ana, B.kutu, B.sil]) for (let k = 0; k < Y.n; k++) h = Math.max(h, Y.a[k * 16 + 1] + Y.a[k * 16 + 5]); c.h = Math.max(c.h, h);
    c.k[J.kind] = { nAna, govde: B.ana.n ? mesh(0, B.ana) : null, kutu: B.kutu.n ? mesh(1, B.kutu) : null, balk: B.balk.n ? mesh(2, B.balk) : null, sil: B.sil.n ? mesh(J.kind === ADA ? 1 : 3, B.sil) : null }; version++; job = null; return true;
  }
  const birak = (k) => { if (!k) return; for (const m of [k.govde, k.kutu, k.balk, k.sil]) if (m) { group.remove(m); m.geometry.dispose(); if (m.userData.avlu) m.userData.avlu.geometry.dispose(); } };
  function kur(ax, az) {
    qx = ax; qz = az; queue.length = 0;
    for (const q of KUME) {
      const d = Math.hypot(q.x - ax, q.z - az), c = chunks.get(q.i + ',' + q.j), has = (k) => (c && c.k[k]) || (job && job.q === q && job.kind === k);
      if (d < R_UZAK + CH * 0.7 && q.ev && !has(EV)) queue.push([d, q, EV]);
      if (q.kent) { if (d < R_APT + CH * 0.9 && !has(APT)) queue.push([d, q, APT]); if (d > R_APT - CH * 0.9 && d < R_UZAK + CH * 0.7 && !has(ADA)) queue.push([d + 400, q, ADA]); }
      if (c) { if (d > R_UZAK + CH * 1.8) { c.k.forEach(birak); chunks.delete(q.i + ',' + q.j); } else if (c.k[APT] && d > R_APT + CH * 1.8) { birak(c.k[APT]); c.k[APT] = null; } }
    }
    queue.sort((a, b) => b[0] - a[0]);
  }
  // sokak haritasının çizgileri: harita karesine giren yol parçaları (konumlar haritanın merkezine göre)
  function yolTopla(ax, az) {
    const A = yolA.A.array, Bb = yolA.B.array, h = OCC_S / 2 + 12; let n = 0; const ekle = (x0, z0, x1, z1, hw, k) => { if (n >= 9000) return; A[n * 4] = x0 - ax; A[n * 4 + 1] = z0 - az; A[n * 4 + 2] = x1 - ax; A[n * 4 + 3] = z1 - az; Bb[n * 2] = hw; Bb[n * 2 + 1] = k; n++; };
    for (const y of plan.yollar) {
      if (y.kutu[0] > ax + h || y.kutu[2] < ax - h || y.kutu[1] > az + h || y.kutu[3] < az - h) continue; const hw = y.w / 2;
      for (let q = y.s0; q < y.s0 + y.n - 1; q++) { const a = q * 5, S = plan.seg, x0 = S[a], z0 = S[a + 1], x1 = S[a + 2], z1 = S[a + 3]; if (Math.min(x0, x1) > ax + h || Math.max(x0, x1) < ax - h || Math.min(z0, z1) > az + h || Math.max(z0, z1) < az - h) continue;
        if (y.sahil) { ekle(x0, z0, x1, z1, hw + 2.6, 3); if (y.tip === 2) ekle(x0, z0, x1, z1, y.w > 15 ? 5.6 : 3.2, 0); } else if (y.tip === 3) ekle(x0, z0, x1, z1, hw, 3); else ekle(x0, z0, x1, z1, hw, y.tip === 2 ? 0 : 1); }
    }
    plan.kentYol(ax - h, az - h, ax + h, az + h, (x0, z0, x1, z1, hw) => ekle(x0, z0, x1, z1, hw, 0));
    for (const a of [yolA.A, yolA.B]) { a.clearUpdateRanges(); a.addUpdateRange(0, n * a.itemSize); a.needsUpdate = true; } yolG.instanceCount = n; T.yolSay = n;
  }
  function drawOcc(org, ax, az) {
    occX = ax; occZ = az; uOccC.value.x = occX - org.x; uOccC.value.y = occZ - org.z; const geri = [], avlu = [], half = OCC_S / 2;
    for (const m of group.children) { geri.push([m, m.visible]); m.visible = false; }
    for (const c of chunks.values()) { if (Math.abs(c.q.x - ax) > half + CH / 2 || Math.abs(c.q.z - az) > half + CH / 2) continue; for (const kd of [EV, APT]) { const k = c.k[kd]; if (!k) continue; for (const m of [k.govde, k.kutu, k.sil]) if (m) { m.visible = true; m.material = occMat; m.geometry.instanceCount = m.userData.n; m.matrixWorld.elements[12] = c.q.i * CH - org.x; m.matrixWorld.elements[14] = c.q.j * CH - org.z; if (m.userData.avlu) { m.userData.avlu.matrixWorld.copy(m.matrixWorld); avlu.push(m.userData.avlu); } } } }
    const v0 = group.visible, prev = renderer.getRenderTarget(); group.visible = true; occScene.add(group);
    renderer.setClearColor(0x000000, 0); renderer.setRenderTarget(occRT); renderer.clear(true, false, false); renderer.render(occScene, occCam); scene.add(group); group.visible = v0; for (const [m, v] of geri) { m.visible = v; m.material = mat; }
    if (T.flora) { T.flora.setOrigin(org); T.flora.drawOcc(renderer, occCam, uOccC.value, occX, occZ, half); floraV = T.flora.version; }
    if (T.sokak) { T.sokak.drawOcc(renderer, occCam, occRT, ax, az, OCC_S); sokakV = T.sokak.version; }
    yolTopla(ax, az); for (const a of avlu) occScene.add(a); occScene.add(yolMesh); renderer.setRenderTarget(yolRT); renderer.clear(true, false, false); renderer.render(occScene, occCam); occScene.clear();
    renderer.setRenderTarget(prev); occV = version; occT = performance.now();
  }
  let kR = 1;
  const T = {
    flora: null, sokak: null, plan,           // js/flora.js: ağaç taçları aynı gölge haritasına basılır; js/sokak.js: sokak eşyası
    group, get count() { return shown; }, get houses() { return shown; }, get trees() { return T.flora ? T.flora.counts.agac : 0; }, get pending() { return queue.length + (job ? 1 : 0); }, get parts() { return chunks.size; },
    get tris() { return shownT + (T.flora ? (T.flora.counts.agac + T.flora.counts.cali) * 2 : 0); },
    // (x, z): 0 boş, 1 yapı, 2 yol, 3 yol kenarı (js/kasaba.js)
    zemin: plan.zemin, hasHouse: (x, z) => { const k = plan.zemin(x, z); return k === 1 || k === 2; },
    setVisible(v) { group.visible = v; if (T.flora) T.flora.setVisible(v); if (T.sokak) T.sokak.setVisible(v); occOn = v; }, setRange(k) { kR = k; },
    // ax, az: kameranın mutlak konumu; org: görüntü başlangıcı. now: 0 kare arasına yayılarak, 1 yakındakiler hemen (açılış, sıçrama), 2 hepsi hemen (sınama)
    update(ax, az, org, now, camera) {
      if (Math.hypot(ax - qx, az - qz) > 150) kur(ax, az);
      const lim = performance.now() + (now ? 8 : 2.2);
      while (job || queue.length) {
        if (!job) { const q = queue.pop(); job = { q: q[1], kind: q[2], i: 0, d: q[0], B: { ana: new Yigin(), ek: new Yigin(), kutu: new Yigin(), balk: new Yigin(), sil: new Yigin() } }; }
        if (!step(now === 2 || (now && job.d < 3600) ? 1e15 : lim) || (now !== 2 && !(now && queue.length && queue[queue.length - 1][0] < 3600) && performance.now() > lim)) break;
      }
      shown = shownT = 0;
      if (group.visible && camera) {
        frus.setFromProjectionMatrix(pm.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
        const koy = (m, on, say, d, c) => { if (!m) return; const n = !on ? 0 : say < 0 ? m.userData.n : say; m.visible = n > 0; if (!n) return; m.geometry.instanceCount = n; m.matrixWorld.elements[12] = c.q.i * CH - org.x; m.matrixWorld.elements[14] = c.q.j * CH - org.z; m.renderOrder = 410 + Math.min(0.9, d / 12000); shown += n; shownT += n * m.geometry.index.count / 3; };
        for (const c of chunks.values()) {
          const d = Math.max(0, Math.hypot(c.q.x - ax, c.q.z - az) - CH * 0.62); box.center.set(c.q.x - org.x, c.h * 0.5, c.q.z - org.z); box.radius = CH * 0.72 + c.h * 0.5; const vis = d < R_UZAK * kR && frus.intersectsSphere(box), [ev, apt, ada] = c.k;
          if (ev) { koy(ev.govde, vis, d < R_EK * kR ? -1 : ev.nAna, d, c); koy(ev.kutu, vis && d < R_EK * kR, -1, d, c); koy(ev.balk, vis && d < R_BALK * kR, -1, d, c); koy(ev.sil, vis && d < 5200, -1, d, c); }
          const yakin = apt && (Math.hypot(c.q.x - ax, c.q.z - az) < R_APT || !ada);
          if (apt) { koy(apt.govde, vis && yakin, d < R_EK * 1.6 * kR ? -1 : apt.nAna, d, c); koy(apt.kutu, vis && yakin && d < R_EK * kR, -1, d, c); }
          if (ada) { const orta = d < 3600 * kR; koy(ada.kutu, vis && !yakin && orta, -1, d, c); koy(ada.sil, vis && !yakin && !orta, -1, d, c); }      // çok uzakta her sıra tek kütle
        }
      }
      if (T.sokak) T.sokak.update(ax, az, org, now, camera, kR);
      // gölge ve sokak haritası: tekne 250 m uzaklaşınca ya da yeni parça gelince yenilenir (sık değil)
      if (Math.hypot(ax - occX, az - occZ) > 250 || ((version !== occV || (T.sokak && T.sokak.version !== sokakV) || (T.flora && T.flora.version !== floraV)) && (now || (!job && !queue.length && (!T.flora || T.flora.pending === 0) && performance.now() - occT > 1500)))) drawOcc(org, ax, az);
      U.uOccUV.value.x = occX - org.x; U.uOccUV.value.y = occZ - org.z; U.uOccUV.value.w = occOn ? 1 : 0;
    },
    reset() { qx = qz = 1e12; occX = occZ = 1e12; if (T.sokak) T.sokak.reset(); },
    occ: occRT, yolRT, yolSay: 0,
  };
  return T;
}
