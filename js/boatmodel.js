// Tekne modeli (sabit parçalar): gövde, güverte, salma, dümen, direk, sabit arma, güverte donanımı.
// Her şey prosedürel geometri; malzemeler fiziksel tabanlı (PBR) ve ışın izlemeli gölge alır.
import { THREE, U, uni, pick, placeBetween, smoothstep, lerp } from './lib.js';
import { RT_GLSL, RT_UNIS } from './rt.js';
import { HULL, zOfS, sOfZ, sheerY, halfBeam, keelY, sectionPoint, setHullForm } from './hull.js';
import * as TX from './textures.js';

// --- tekne ölçüleri (m, 7,6 m'lik model ölçüsünde; x sancak, y yukarı, z kıç) ---
// Arma tekneden tekneye değişir (setRig): direk boyu, kamara yüksekliği, baş ıstralyanın direğe bağlandığı yükseklik (frac),
// bumba boyu, flok eteği, ana yelkenin sehimi (roach) ve tepe genişliği (head). Nesne hep aynıdır; alanları yeniden doldurulur.
// klasik uzun salma: gövdenin omurga hattından aşağı inen, kıça doğru derinleşen uzun yüzgeç. Üst kenarı gövdeyi izler,
// ön ucu baş bodoslamaya yumuşakça karışır, kıç ucu dümen topuğunda dik biter.
function longKeelGeo(dM) {
  const NS = 26, NY = 5, sA = 0.15, sB = 0.76, pos = [], idx = [];
  for (let side = 0; side < 2; side++) for (let i = 0; i <= NS; i++) {
    const f = i / NS, s = lerp(sA, sB, f), top = Math.min(keelY(s) + 0.05, -0.02), fore = smoothstep(0.62, 1.0, f);
    const bot = lerp(-dM * (1 - 0.16 * f), top - 0.02, fore * fore);
    for (let j = 0; j <= NY; j++) { const v = j / NY, w = 0.105 * Math.sin(Math.PI * (0.07 + 0.93 * f)) * (1 - 0.55 * v); pos.push((side ? -1 : 1) * w, lerp(top, Math.min(bot, top - 0.01), v), zOfS(s)); }
  }
  const at = (side, i, j) => side * (NS + 1) * (NY + 1) + i * (NY + 1) + j;
  for (let side = 0; side < 2; side++) for (let i = 0; i < NS; i++) for (let j = 0; j < NY; j++) {
    const a = at(side, i, j), b = at(side, i + 1, j), c = at(side, i, j + 1), d = at(side, i + 1, j + 1);
    if (side) idx.push(a, b, c, b, d, c); else idx.push(a, c, b, b, c, d);
  }
  for (let i = 0; i < NS; i++) idx.push(at(0, i, NY), at(1, i, NY), at(0, i + 1, NY), at(0, i + 1, NY), at(1, i, NY), at(1, i + 1, NY));      // alt
  for (let j = 0; j < NY; j++) idx.push(at(0, 0, j), at(1, 0, j), at(0, 0, j + 1), at(0, 0, j + 1), at(1, 0, j), at(1, 0, j + 1));            // kıç ucu
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}

export const RIG = {};
// Durağan parçaları malzemesine göre tek ağda toplar: yüzden fazla küçük parça yerine malzeme başına bir çizim (telefonda işlemci yükü azalır)
function birlestir(root, haric) {
  const kume = new Map(), v = new THREE.Vector3(), nm = new THREE.Matrix3();
  for (const m of root.children) { if (!m.isMesh || m.isInstancedMesh || haric.includes(m.material) || !m.geometry.attributes.normal) continue; m.updateMatrix(); if (!kume.has(m.material)) kume.set(m.material, []); kume.get(m.material).push(m); }
  for (const [mat, L] of kume) {
    if (L.length < 2) continue; let nv = 0, ni = 0; for (const m of L) { const g = m.geometry; nv += g.attributes.position.count; ni += g.index ? g.index.count : g.attributes.position.count; }
    const P = new Float32Array(nv * 3), N = new Float32Array(nv * 3), T = new Float32Array(nv * 2), I = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni); let o = 0, q = 0;
    for (const m of L) {
      const g = m.geometry, p = g.attributes.position, n = g.attributes.normal, t = g.attributes.uv, x = g.index; nm.getNormalMatrix(m.matrix); const ters = m.matrix.determinant() < 0;
      for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(m.matrix); P[(o + i) * 3] = v.x; P[(o + i) * 3 + 1] = v.y; P[(o + i) * 3 + 2] = v.z; v.fromBufferAttribute(n, i).applyMatrix3(nm).normalize(); N[(o + i) * 3] = v.x; N[(o + i) * 3 + 1] = v.y; N[(o + i) * 3 + 2] = v.z; if (t) { T[(o + i) * 2] = t.getX(i); T[(o + i) * 2 + 1] = t.getY(i); } }
      const c = x ? x.count : p.count; for (let i = 0; i < c; i += 3) { const a = x ? x.getX(i) : i, b = x ? x.getX(i + 1) : i + 1, d = x ? x.getX(i + 2) : i + 2; I[q++] = o + a; I[q++] = o + (ters ? d : b); I[q++] = o + (ters ? b : d); } o += p.count;
    }
    for (const m of L) root.remove(m);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.BufferAttribute(T, 2)); g.setIndex(new THREE.BufferAttribute(I, 1));
    const m = new THREE.Mesh(g, mat); m.name = 'birlesik'; root.add(m);
  }
}

export function setRig(r) {
  r = { mast: 10.6, cabinH: 0.36, frac: 0.86, boom: 3.30, jibFoot: 3.05, roach: 0.50, head: 0.16, ...(r || {}) };
  // yükseklikler küpeşte hattına göredir: küpeşte hattı değişen teknede (klasik, modern) donanım güverteyle birlikte yer değiştirir
  const zMast = zOfS(0.565), footY = sheerY(0.565) + 0.0704 + r.cabinH, foot = [0, footY, zMast], top = [0, r.mast, zMast + 0.245 * (r.mast - footY) / 9.315];
  const mp = (f, o = [0, 0, 0]) => [foot[0] + (top[0] - foot[0]) * f + o[0], foot[1] + (top[1] - foot[1]) * f + o[1], foot[2] + (top[2] - foot[2]) * f + o[2]];
  const F0 = [0, sheerY(0.987) + 0.0492, -3.95], F1 = mp(r.frac, [0, 0, -0.07]);
  const fs = (f) => [F0[0] + (F1[0] - F0[0]) * f, F0[1] + (F1[1] - F0[1]) * f, F0[2] + (F1[2] - F0[2]) * f];
  const cy = sheerY(0.433) + 0.1012 + r.cabinH;      // kamara üstündeki donanımın yüksekliği
  Object.assign(RIG, {
    mastFoot: foot, mastTop: top, mp, F0, F1, fs, frac: r.frac,
    goose: mp(0.085, [0, 0, 0.075]), boomLen: r.boom,
    mainTack: mp(0.09, [0, 0, 0.07]), mainHead: mp(0.975, [0, 0, 0.055]), mainFoot: r.boom - 0.15, roach: r.roach, headW: r.head,
    jibTack: fs(0.03), jibHead: fs(0.93), jibFoot: r.jibFoot,
    travZ: 1.85, travY: sheerY(0.2237) + 0.0212, travHalf: 0.50, sheetBoom: 2.45, vangBoom: 0.95,
    winch: [0.60, cy, 0.26], clutch: [0.40, cy, -0.02], jibCar: [0.63, cy + 0.01, -0.45],
    cabinS: [0.405, 0.70], cockpitS: [0.05, 0.375], cabinH: r.cabinH, cockpitD: 0.40, cockpitHW: 0.56,
    rudderZ: 3.0, backstayDeck: [0, sheerY(0) + 0.06, 3.50], backstayJoin: [0, sheerY(0) + 1.19, 3.38],
  });
}
setRig(null);

// güverte kabartıları: havuzluk çukuru ve kamara yükseltisi
function featureAt(s) {
  const ck = smoothstep(0.045, 0.06, s) * (1 - smoothstep(0.365, 0.38, s));
  const cb = smoothstep(0.398, 0.412, s) * (1 - smoothstep(0.60, 0.705, s));
  const kc = Math.min(Math.max((s - RIG.cabinS[0]) / (RIG.cabinS[1] - RIG.cabinS[0]), 0), 1);
  const hwCabin = lerp(0.80, 0.56, kc);
  const hw = lerp(RIG.cockpitHW, hwCabin, smoothstep(0.375, 0.405, s));
  return { ck, cb, hw: Math.min(hw, Math.max(0.05, halfBeam(s) - 0.14)), off: cb * RIG.cabinH - ck * RIG.cockpitD };
}
export function deckY(s, x) {
  const b = Math.max(halfBeam(s), 1e-3), f = featureAt(s), ax = Math.abs(x);
  let y = sheerY(s) + 0.07 * (b / HULL.bMax) * (1 - Math.min(1, (ax / b) * (ax / b)));
  const wall = 1 - smoothstep(f.hw - 0.005, f.hw + 0.045, ax);
  y += f.off * wall;
  if (f.cb > 0) y += 0.03 * f.cb * wall * (1 - Math.min(1, (ax / f.hw) * (ax / f.hw)));
  return y;
}
// Güverte planı, gerçek kalıp güvertedeki gibi: kaymaz panolar düz jelkot paylarla ayrılır, köşeleri yuvarlaktır; kaporta, vinç, direk ve
// koç boynuzu çevresi düzdür; ambar kapaklarının ve zincirliğin derzi görünür. 0 jelkot, 1 kaymaz, 2 tik, 3 derz
const DK = { hx: 0.25, hs: 0.25, salon: false, wx: 0.6, wz: 0.26 };
const pano = (u, v, r) => { if (u <= 0 || v <= 0) return false; if (u >= r || v >= r) return true; const a = r - u, b = r - v; return a * a + b * b < r * r; };
const kutu = (dx, dz, hx, hz, r) => { const qx = Math.abs(dx) - hx + r, qz = Math.abs(dz) - hz + r; return Math.hypot(Math.max(qx, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qz), 0) - r; };      // yuvarlak köşeli dikdörtgene uzaklık
const arada = (z, zs, g) => { let m = 9; for (let i = 0; i + 1 < zs.length; i++) if (z < zs[i] && z > zs[i + 1]) m = Math.min(zs[i] - z, z - zs[i + 1]) - g; return m === 9 ? -1 : m; };      // panolar arası düz pay
const sArr = (a) => a.map((s) => zOfS(s)), BOLME = { yan: [0.052, 0.150, 0.262, 0.374, 0.49, 0.60, 0.712], on: [0.714, 0.93], ust: [0.416, 0.60], burun: [0.602, 0.694] };
let bolZ = null;
function deckRegion(x, z) {
  const s = sOfZ(z), ax = Math.abs(x), b = halfBeam(s), f = featureAt(s); if (!bolZ) bolZ = { yan: sArr(BOLME.yan), on: sArr(BOLME.on), ust: sArr(BOLME.ust), burun: sArr(BOLME.burun) };
  if (s < 0.005 || s > 0.995) return 0;
  const dis = b - 0.075 - ax;                                                     // küpeşte dibindeki düz pay
  if (s > 0.932) { const e = Math.abs(dis - 0.045); return (s < 0.982 && dis > 0.041 && (e < 0.004 || Math.abs(z - zOfS(0.936)) < 0.004)) ? 3 : 0; }      // zincirlik kapağı
  if (f.ck > 0.5 && ax < f.hw - 0.03) return 2;
  if (s < 0.712) {
    const ic = ax - (f.hw + 0.085);
    if (ic > 0) {
      if (s > 0.075 && s < 0.355 && b - f.hw > 0.34) { const c = (f.hw + b) / 2 + 0.01, d = kutu(ax - c, z - zOfS(0.215), (b - f.hw) / 2 - 0.12, 0.78, 0.05); if (Math.abs(d) < 0.0042) return 3; if (Math.abs(d) < 0.022) return 0; }      // yan ambar kapağı
      return pano(Math.min(ic, dis), arada(z, bolZ.yan, 0.018), 0.05) ? 1 : 0;
    }
    if (f.cb > 0.9 || (s > 0.60 && s < 0.70 && f.cb > 0.03)) {
      const ust = f.hw - 0.075 - ax; if (kutu(x, z - zOfS(0.455), 0.31 * DK.hx * 4 + 0.05, 0.33 * DK.hs * 4 + 0.05, 0.05) < 0) return 0;
      if (Math.hypot(ax, z - zOfS(0.565)) < 0.12 || Math.hypot(ax - DK.wx, z - DK.wz) < 0.095 || kutu(ax - 0.40, z + 0.02, 0.09, 0.09, 0.03) < 0) return 0;
      if (DK.salon && kutu(x, z - zOfS(0.66), DK.hx + 0.05, DK.hs + 0.05, 0.05) < 0) return 0;
      return pano(ust, Math.max(arada(z, bolZ.ust, 0.012), arada(z, bolZ.burun, 0.012)), 0.05) ? 1 : 0;
    }
    return 0;
  }
  if (kutu(x, z - zOfS(0.80), DK.hx + 0.055, DK.hs + 0.055, 0.05) < 0) return 0;
  return pano(Math.min(dis, ax - 0.014), arada(z, bolZ.on, 0.02), 0.05) ? 1 : 0;
}

// --- malzeme yaması: ışın izlemeli gölge, bir sekmeli dolaylı ışık, yelken geçirgenliği, karina ıslaklığı ---
const PT_GLSL = /* glsl */`
uniform float uPTOn;
// Yelken üçgeni, yaygın ışıyan bir çokgen ışık sayılır; noktaya düşen payı kenarlar boyunca kapalı formülle bulunur (Lambert, ufuk
// kesmesi küre yaklaşımıyla). Rastgele örnek yoktur: güvertede karıncalanma olmaz.
vec3 edgeF(vec3 a, vec3 b) {
  float x = dot(a, b), y = abs(x), v = (0.8543985 + (0.4965155 + 0.0145206 * y) * y) / (3.4175940 + (4.1616724 + y) * y);
  return cross(a, b) * (x > 0.0 ? v : 0.5 * inversesqrt(max(1.0 - x * x, 1e-7)) - v);
}
vec4 sailBounce(vec3 p, vec3 n, vec3 keyDir, vec3 keyCol, vec3 amb) {
  vec4 o = vec4(0.0);
  for (int i = 0; i < 4; i++) {
    if ((i < 2 && uSailUp.x < 0.5) || (i >= 2 && uSailUp.y < 0.5)) continue;
    vec3 a = uTri[3 * i], b = uTri[3 * i + 1], c = uTri[3 * i + 2], g = normalize(cross(b - a, c - a)), va = normalize(a - p), vb = normalize(b - p), vc = normalize(c - p);
    vec3 F = edgeF(va, vb) + edgeF(vb, vc) + edgeF(vc, va); float sd = dot(g, p - a); if (sd > 0.0) F = -F; float l = length(F), f = max((l * l + dot(F, n)) / (l + 1.0), 0.0) * smoothstep(0.02, 0.20, abs(sd));
    o += vec4(rtShadeSail(g, sd > 0.0 ? -g : g, keyDir, keyCol, amb), 1.0) * f;
  }
  return o;
}
vec4 ptBounce(vec3 p, vec3 n, vec2 px, vec3 keyDir, vec3 keyCol, vec3 amb) {
  float r1 = fract(rtNoise(px) + uFrame * 0.61803399), r2 = fract(rtNoise(px.yx + 31.7) + uFrame * 0.75487767);
  float ph = 6.2831853 * r1, sr = sqrt(r2);
  vec3 t1 = normalize(abs(n.y) < 0.95 ? cross(n, vec3(0.0, 1.0, 0.0)) : cross(n, vec3(1.0, 0.0, 0.0))), t2 = cross(n, t1);
  vec3 d = normalize((t1 * cos(ph) + t2 * sin(ph)) * sr + n * sqrt(1.0 - r2));
  if (!rtNearBoat(p, d, 0.0)) return vec4(0.0);
  float tB = 1e9, e; vec3 col = vec3(0.0);
  for (int i = 0; i < 4; i++) {
    if ((i < 2 && uSailUp.x < 0.5) || (i >= 2 && uSailUp.y < 0.5)) continue;
    vec3 a = uTri[3 * i], b = uTri[3 * i + 1], c = uTri[3 * i + 2];
    float t = rayTri(p, d, a, b, c, e);
    if (t > 0.05 && t < tB) { tB = t; col = rtShadeSail(normalize(cross(b - a, c - a)), d, keyDir, keyCol, amb); }
  }
  return tB < 1e8 ? vec4(col, 1.0) : vec4(0.0);
}`;
let LIGHTS_CHUNK = null;

// o: { rt: bool, shadowMask: int, sail: bool, hull: bool, pt: bool, mask: 0|1, thin: yarıçap (m) }
export function patchMaterial(mat, o = {}) {
  const mask = o.mask === undefined ? 1 : o.mask;
  mat.customProgramCacheKey = () => 'sail:' + JSON.stringify(o);
  mat.onBeforeCompile = (sh) => {
    let vs = sh.vertexShader, fs = sh.fragmentShader;
    if (o.thin) {
      sh.uniforms.uPixAngle = U.uPixAngle;
      vs = vs.replace('#include <common>', '#include <common>\nuniform float uPixAngle;')
        .replace('#include <begin_vertex>', `#include <begin_vertex>
  { float dist = -(modelViewMatrix * vec4(position, 1.0)).z;
    float grow = max(dist * uPixAngle * 0.62 - ${o.thin.toFixed(4)}, 0.0);
    ${o.thinScaled ? `transformed.xz += normalize(objectNormal.xz + vec2(1e-5)) * (grow / ${o.thin.toFixed(4)});` : 'transformed += normalize(objectNormal) * grow;'} }`);
    }
    if (o.rt) {
      if (!LIGHTS_CHUNK) LIGHTS_CHUNK = THREE.ShaderChunk.lights_fragment_begin.replace('getDirectionalLightInfo( directionalLight, directLight );', 'getDirectionalLightInfo( directionalLight, directLight );\n\t\tdirectLight.color *= rtVis;');
      Object.assign(sh.uniforms, pick(...RT_UNIS, 'uKeyDir', 'uKeyColor', 'uSkyAmb', 'uTime', 'uPTOn', 'uNoiseTex'));
      vs = vs.replace('#include <common>', '#include <common>\nvarying vec3 vRTWorld;')
        .replace('#include <project_vertex>', '#include <project_vertex>\n  vRTWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;');
      fs = fs.replace('#include <common>', `#include <common>
varying vec3 vRTWorld;
uniform vec3 uKeyDir, uKeyColor, uSkyAmb; uniform float uTime; uniform sampler2D uNoiseTex;
${RT_GLSL}${PT_GLSL}`)
        .replace('#include <lights_fragment_begin>', `float rtVis = rtShadow(vRTWorld + uKeyDir * 0.035, uKeyDir, gl_FragCoord.xy, ${o.shadowMask | 0});\n${LIGHTS_CHUNK}`);
      let extra = '';
      if (o.sail) extra += `
  #if NUM_DIR_LIGHTS > 0
  { float back = max(dot(-geometryNormal, directionalLights[0].direction), 0.0);
    reflectedLight.directDiffuse += directionalLights[0].color * rtVis * back * 0.34 * BRDF_Lambert(material.diffuseColor); }
  #endif`;
      if (o.pt) extra += `
  if (uPTOn > 0.5) {
    vec3 nW = normalize((vec4(geometryNormal, 0.0) * viewMatrix).xyz);
    vec4 gi = uPTOn > 1.5 ? ptBounce(vRTWorld + nW * 0.04, nW, gl_FragCoord.xy, uKeyDir, uKeyColor, uSkyAmb) : sailBounce(vRTWorld, nW, uKeyDir, uKeyColor, uSkyAmb);
    reflectedLight.indirectDiffuse = reflectedLight.indirectDiffuse * (1.0 - 0.7 * gi.a) + gi.rgb * material.diffuseColor;
  }`;
      if (extra) fs = fs.replace('#include <lights_fragment_end>', '#include <lights_fragment_end>' + extra);
      if (o.deck) {
        // Yakından bakınca: kaymaz panonun taneli yüzü, jelkotta silme izi; yağmurda ve serpintide güverte ıslanır (koyulaşır, parlar, göğü yansıtır).
        sh.uniforms.uWet = U.uWet;
        fs = fs.replace('uniform vec3 uKeyDir, uKeyColor, uSkyAmb;', 'uniform vec3 uKeyDir, uKeyColor, uSkyAmb; uniform vec2 uWet;')
          .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
  vec3 bld = (uBoatInv * vec4(vRTWorld, 1.0)).xyz; float kym = smoothstep(0.58, 0.70, roughnessFactor);
  vec4 dn1 = texture2D(uNoiseTex, bld.xz * 1.9 + bld.y), dn2 = texture2D(uNoiseTex, bld.zx * 0.47 + 0.31);
  float islak = clamp(max(uWet.x, uWet.y * smoothstep(1.2, -2.6, bld.z)) * (0.72 + 0.6 * dn2.g), 0.0, 1.0), gol = islak * smoothstep(0.52, 0.66, dn2.r) * (1.0 - kym * 0.6);
  roughnessFactor = mix(roughnessFactor * (0.90 + 0.20 * dn2.a), mix(0.34, 0.16, 1.0 - kym), islak * 0.75); roughnessFactor = mix(roughnessFactor, 0.05, gol * 0.85);
  diffuseColor.rgb *= (0.93 + 0.14 * dn1.a * kym + 0.06 * (dn2.r - 0.5)) * (1.0 - islak * (0.10 + 0.22 * kym));`)
          .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
  { vec3 bxV = normalize((viewMatrix * vec4(vec3(1.0, 0.0, 0.0) * mat3(uBoatInv), 0.0)).xyz), bzV = normalize((viewMatrix * vec4(vec3(0.0, 0.0, 1.0) * mat3(uBoatInv), 0.0)).xyz);
    vec2 pg = texture2D(uNoiseTex, bld.xz * 5.3).ra - texture2D(uNoiseTex, bld.xz * 5.3 + 0.018).ra;
    normal = normalize(normal + (bxV * pg.x + bzV * pg.y) * (kym * 1.7 * (1.0 - islak * 0.6) + 0.05)); }`);
      }
      if (o.hull) {
        fs = fs.replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
  vec3 blh = (uBoatInv * vec4(vRTWorld, 1.0)).xyz;
  float wetH = smoothstep(0.30, 0.03, blh.y + 0.04 * sin(blh.z * 3.1 + uTime * 1.3) + 0.03 * sin(blh.z * 7.3 - uTime * 2.1));
  roughnessFactor = mix(roughnessFactor, 0.05, wetH * 0.8);
  diffuseColor.rgb *= 1.0 - 0.2 * wetH;`)
          .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
  { // sudan bordaya yansıyan ışık ağı: borda yüzeyi boyunca (baş-kıç ve yükseklik) akar, yukarı doğru söner
    vec2 cu = vec2(blh.z * 0.21 + blh.x * 0.08, blh.y * 0.55);
    float c1 = texture2D(uNoiseTex, cu + uTime * vec2(0.017, -0.034)).b, c2 = texture2D(uNoiseTex, cu * 1.7 + vec2(0.37, 0.11) + uTime * vec2(-0.021, -0.027)).b;
    float ca = pow(min(c1, c2) * 1.75, 4.0);
    float band = smoothstep(0.75, 0.02, blh.y) * smoothstep(-0.5, 0.0, blh.y);
    totalEmissiveRadiance += uKeyColor * diffuseColor.rgb * ca * band * 0.05 * max(uKeyDir.y, 0.0); }`);
      }
    }
    fs = fs.replace('#include <opaque_fragment>', `#include <opaque_fragment>\n  gl_FragColor.a = ${mask.toFixed(1)};`);
    sh.vertexShader = vs; sh.fragmentShader = fs;
  };
  return mat;
}

function addTo(parent, geo, mat, name) { const m = new THREE.Mesh(geo, mat); if (name) m.name = name; parent.add(m); return m; }
const V3 = (a) => new THREE.Vector3(a[0], a[1], a[2]);

// gövde: istasyon kesitlerinden örülmüş yüzey
function buildHull() {
  const NS = 64, NT = 22, pos = [], uv = [], idx = [], pt = [0, 0];
  const sAt = (i) => { const u = i / NS; return 0.0 + u * 1.0; };
  for (let side = 0; side < 2; side++) {
    const sg = side ? -1 : 1;
    for (let i = 0; i <= NS; i++) {
      const s = Math.min(sAt(i), 0.9995), z = zOfS(s);
      for (let j = 0; j <= NT; j++) {
        sectionPoint(s, j / NT, pt);
        pos.push(sg * pt[0], pt[1], z);
        uv.push(side ? 0.5 + 0.5 * (1 - s) : 0.5 * s, (pt[1] + 0.6) / 1.75);
      }
    }
    const base = side * (NS + 1) * (NT + 1);
    for (let i = 0; i < NS; i++) for (let j = 0; j < NT; j++) {
      const a = base + i * (NT + 1) + j, b = a + NT + 1, c = a + 1, d = b + 1;
      if (side) idx.push(a, c, b, b, c, d); else idx.push(a, b, c, c, b, d);
    }
  }
  // kıç aynalık
  const tb = pos.length / 3;
  pos.push(0, sheerY(0), zOfS(0)); uv.push(0.001, (sheerY(0) + 0.6) / 1.75);
  for (let side = 0; side < 2; side++) for (let j = 0; j <= NT; j++) {
    sectionPoint(0, j / NT, pt);
    pos.push((side ? -1 : 1) * pt[0], pt[1], zOfS(0)); uv.push(0.001, (pt[1] + 0.6) / 1.75);
  }
  for (let side = 0; side < 2; side++) for (let j = 0; j < NT; j++) {
    const a = tb + 1 + side * (NT + 1) + j;
    if (side) idx.push(tb, a + 1, a); else idx.push(tb, a, a + 1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx); g.computeVertexNormals();
  return g;
}

// güverte: kabartıların kenarları ızgara çizgilerine oturur, böylece duvarlar temiz çıkar
function buildDeck() {
  const rows = new Set();
  for (let s = 0; s <= 0.9801; s += 0.02) rows.add(+s.toFixed(4));
  for (const [a, b, n] of [[0.04, 0.065, 7], [0.36, 0.385, 7], [0.392, 0.418, 8], [0.59, 0.71, 13], [0.93, 0.985, 6]]) for (let i = 0; i <= n; i++) rows.add(+(a + (b - a) * i / n).toFixed(4));
  rows.add(0.0005);
  const S = [...rows].filter((s) => s > 0 && s <= 0.9851).sort((a, b) => a - b);
  const colsHalf = [];   // [bant, oran]: 0 dış bant (küpeşte -> duvar), 1 duvar, 2 iç bant
  for (const f of [0, 0.3, 0.6, 0.85]) colsHalf.push([0, f]);
  for (const f of [0, 0.25, 0.5, 0.75, 1]) colsHalf.push([1, f]);
  for (const f of [0.2, 0.45, 0.72, 1]) colsHalf.push([2, f]);
  const NC = colsHalf.length * 2 - 1, pos = [], uv = [], idx = [];
  for (const s of S) {
    const b = halfBeam(s), f = featureAt(s), z = zOfS(s);
    const xs = colsHalf.map(([band, t]) => band === 0 ? lerp(b, f.hw + 0.05, t) : band === 1 ? lerp(f.hw + 0.05, f.hw - 0.01, t) : lerp(f.hw - 0.01, 0, t));
    for (let c = 0; c < NC; c++) {
      const h = c < colsHalf.length ? c : NC - 1 - c, x = (c < colsHalf.length ? 1 : -1) * xs[h];
      pos.push(x, deckY(s, x), z);
      uv.push(x / 2.8 + 0.5, (z + 4.1) / 7.7);
    }
  }
  for (let i = 0; i < S.length - 1; i++) for (let c = 0; c < NC - 1; c++) {
    const a = i * NC + c, b = a + NC, d = a + 1, e = b + 1;
    idx.push(a, b, d, b, e, d);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx); g.computeVertexNormals();
  return g;
}

// simetrik kanat profili (salma, dümen)
function foilGeo(chordTop, chordBot, span, thick, sweep = 0) {
  const N = 12, prof = [];
  const yt = (u) => 5 * thick * (0.2969 * Math.sqrt(u) - 0.126 * u - 0.3516 * u * u + 0.2843 * u * u * u - 0.1036 * u * u * u * u);
  for (let i = 0; i <= N; i++) { const u = (1 - Math.cos(Math.PI * i / N)) / 2; prof.push([u, yt(u)]); }
  for (let i = N - 1; i > 0; i--) prof.push([prof[i][0], -prof[i][1]]);
  const M = prof.length, pos = [], idx = [], L = 6;
  for (let k = 0; k <= L; k++) {
    const f = k / L, ch = lerp(chordTop, chordBot, f), y = -span * f, z0 = -ch * 0.3 + sweep * f;
    for (const p of prof) pos.push(p[1] * ch, y, z0 + p[0] * ch);
  }
  for (let k = 0; k < L; k++) for (let i = 0; i < M; i++) {
    const a = k * M + i, b = k * M + (i + 1) % M, c = a + M, d = b + M;
    idx.push(a, c, b, b, c, d);
  }
  const cb = pos.length / 3; pos.push(0, -span, -chordBot * 0.3 + sweep + chordBot * 0.4);
  for (let i = 0; i < M; i++) idx.push(cb, L * M + (i + 1) % M, L * M + i);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx); g.computeVertexNormals();
  return g;
}

const SAIL_TINT = { beyaz: [0xffffff, 0.22], krem: [0xf1e6c9, 0.18], gri: [0x9a9fa6, 0.10], siyah: [0x3a3d42, 0.04] };      // bez rengi, ışık geçirgenliği
const hexV = (hex, v) => { const c = new THREE.Color(hex); return v.set(c.r, c.g, c.b); };
const srgbV = (hex, v, k) => { const n = parseInt(hex.slice(1), 16); return v.set((n >> 16 & 255) / 255 * k, (n >> 8 & 255) / 255 * k, (n & 255) / 255 * k); };

// d: boats.js derive çıktısı (ölçek, gövde formu, arma, görünüm). prev: önceki model; malzemeleri ve değişmeyen dokuları yeniden kullanılır.
export function createBoatModel(renderer, d, prev) {
  const spec = d.spec, look = spec.look, [kx, ky, kz] = d.k;
  setHullForm(d.form); setRig(d.rig);
  const aniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  uni('uPixAngle', 0.001); uni('uPTOn', 1); uni('uWet', new THREE.Vector2());
  const root = new THREE.Group(); root.name = 'tekne'; root.scale.set(kx, ky, kz);
  const std = (p) => new THREE.MeshStandardMaterial(p), phys = (p) => new THREE.MeshPhysicalMaterial(p);
  { const h = Math.min(1, 1 / Math.pow(kz, 0.75)); DK.hs = 0.25 * h; DK.hx = 0.25 * h * kz / kx; DK.salon = kz > 1.3; DK.wx = RIG.winch[0]; DK.wz = RIG.winch[2]; bolZ = null; }
  const regionOf = look.deck === 'tik' ? (x, z) => { const r = deckRegion(x, z); return r === 1 ? 2 : r; } : deckRegion;      // klasik teknede bütün güverte tik kaplı
  let T, M;
  if (prev) {
    T = prev.T; M = prev.M;
    for (const t of [T.hull.map, T.hull.rough, T.hull.normal, T.deck.map, T.deck.normal, T.deck.rough]) t.dispose();
    T.hull = TX.makeHullTex(spec.ad, look); T.deck = TX.makeDeckTex(regionOf, 1.4, -4.1, 3.6);
    T.hull.map.anisotropy = aniso;
    M.hull.map = T.hull.map; M.hull.roughnessMap = M.hull.clearcoatRoughnessMap = T.hull.rough; M.hull.normalMap = M.hull.clearcoatNormalMap = T.hull.normal;
    M.deck.map = T.deck.map; M.deck.normalMap = T.deck.normal; M.deck.roughnessMap = T.deck.rough;
    delete M.hull.userData.base; delete M.deck.userData.base;      // özellik anahtarlarının (main.js applyFeatures) sakladığı eski dokuları unut
  } else {
    T = {
      hull: TX.makeHullTex(spec.ad, look), deck: TX.makeDeckTex(regionOf, 1.4, -4.1, 3.6), wood: TX.makeWoodTex(),
      ropeW: TX.makeRopeTex(null), ropeBlue: TX.makeRopeTex('#1d3f8a'), ropeRed: TX.makeRopeTex('#b3202a'), ropeGreen: TX.makeRopeTex('#1c8a4c'), ropeBlack: TX.makeRopeTex('#16181c'),
      sailMain: TX.makeSailTex('main'), sailMainB: TX.makeSailTex('main', true), sailJib: TX.makeSailTex('jib'), flag: TX.makeFlagTex(), inst: TX.makeInstrumentTex(),
    };
    T.hull.map.anisotropy = aniso;
    M = {
      // borda: pürüzlülük haritası jelkotta 0,28 verir (çizik ve sürtünme yerleri mat); cila katının pürüzlülüğü aynı haritanın dörtte biri.
      // Normal haritası kalıp izini ve çizikleri taşır: yansıma gerçek bordadaki gibi hafifçe dalgalanır.
      hull: patchMaterial(phys({ map: T.hull.map, roughnessMap: T.hull.rough, roughness: 1, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.25, clearcoatRoughnessMap: T.hull.rough, normalMap: T.hull.normal, clearcoatNormalMap: T.hull.normal, normalScale: new THREE.Vector2(0.32, 0.32), clearcoatNormalScale: new THREE.Vector2(0.32, 0.32) }), { rt: true, shadowMask: 7, hull: true, pt: true }),
      deck: patchMaterial(std({ map: T.deck.map, normalMap: T.deck.normal, roughnessMap: T.deck.rough, roughness: 1, metalness: 0, normalScale: new THREE.Vector2(0.8, 0.8) }), { rt: true, shadowMask: 7, pt: true, deck: true }),
      gel: patchMaterial(phys({ color: 0xe2e1db, roughness: 0.34, clearcoat: 0.7, clearcoatRoughness: 0.12 }), { rt: true, shadowMask: 7, pt: true, deck: true }),
      keel: patchMaterial(std({ color: 0x6d1c1c, roughness: 0.85 }), { rt: true, shadowMask: 0 }),
      alu: patchMaterial(std({ color: 0xb9bdc4, roughness: 0.36, metalness: 1 }), { rt: true, shadowMask: 3 }),
      steel: patchMaterial(std({ color: 0xd8dade, roughness: 0.16, metalness: 1 }), { rt: true, shadowMask: 7 }),
      wire: patchMaterial(std({ color: 0x9aa0a8, roughness: 0.3, metalness: 1 }), { thin: 0.004 }),
      black: patchMaterial(std({ color: 0x15171a, roughness: 0.55 }), { rt: true, shadowMask: 7 }),
      demir: patchMaterial(std({ color: 0x8b8f93, roughness: 0.52, metalness: 0.75 }), { rt: true, shadowMask: 7 }),      // galvanizli demir
      wood: patchMaterial(phys({ map: T.wood.map, normalMap: T.wood.normal, roughness: 0.42, clearcoat: 0.9, clearcoatRoughness: 0.12, normalScale: new THREE.Vector2(0.4, 0.4) }), { rt: true, shadowMask: 7 }),
      glass: patchMaterial(phys({ color: 0x16222e, roughness: 0.05, metalness: 0.35, clearcoat: 1, emissive: 0xffb45e, emissiveIntensity: 0 }), { rt: true, shadowMask: 7 }),
      rubber: patchMaterial(std({ color: 0x1b1d20, roughness: 0.8 }), {}),
      orange: patchMaterial(std({ color: 0xe85a12, roughness: 0.6 }), { rt: true, shadowMask: 7 }),
      sailMain: patchMaterial(std({ map: T.sailMain.map, normalMap: T.sailMain.normal, roughness: 0.78, metalness: 0, side: THREE.FrontSide, normalScale: new THREE.Vector2(0.5, 0.5) }), { rt: true, shadowMask: 2, sail: true }),
      sailMainB: patchMaterial(std({ map: T.sailMainB.map, normalMap: T.sailMain.normal, roughness: 0.78, metalness: 0, side: THREE.BackSide, normalScale: new THREE.Vector2(0.5, 0.5) }), { rt: true, shadowMask: 2, sail: true }),
      sailJib: patchMaterial(std({ map: T.sailJib.map, normalMap: T.sailJib.normal, roughness: 0.78, metalness: 0, side: THREE.DoubleSide, normalScale: new THREE.Vector2(0.5, 0.5) }), { rt: true, shadowMask: 5, sail: true }),
      sailRoll: patchMaterial(std({ color: 0x1a2c4e, roughness: 0.8 }), { rt: true, shadowMask: 1 }),
      sailBag: patchMaterial(std({ color: 0xe6e2d6, roughness: 0.85 }), { rt: true, shadowMask: 6 }),
      flag: patchMaterial(std({ map: T.flag, roughness: 0.8, side: THREE.DoubleSide }), {}),
      inst: patchMaterial(std({ color: 0x000000, roughness: 0.3, emissive: 0xffffff, emissiveMap: T.inst.tex, emissiveIntensity: 1.2 }), {}),
      navR: patchMaterial(std({ color: 0x200000, emissive: 0xff1a10, emissiveIntensity: 0 }), {}),
      navG: patchMaterial(std({ color: 0x002008, emissive: 0x10ff50, emissiveIntensity: 0 }), {}),
      navW: patchMaterial(std({ color: 0x202020, emissive: 0xfff2d8, emissiveIntensity: 0 }), {}),
      navA: patchMaterial(std({ color: 0x202020, emissive: 0xfff2d8, emissiveIntensity: 0 }), {}),      // direk tepesi demir feneri
    };
    const ropeMat = (tex, color, r) => patchMaterial(std({ map: tex.map, normalMap: tex.normal, color, roughness: 0.9, metalness: 0 }), { thin: r });
    // eğitimde gösterilen halat: turuncu parlar (şiddeti main.js nabız gibi oynatır)
    M.ropeHL = patchMaterial(std({ color: 0x3a1a06, emissive: 0xff6a2a, emissiveIntensity: 3, roughness: 0.9, metalness: 0 }), { thin: 0.02 });
    M.rope = { main: ropeMat(T.ropeBlue, 0xffffff, 0.006), jibP: ropeMat(T.ropeRed, 0xffffff, 0.006), jibS: ropeMat(T.ropeGreen, 0xffffff, 0.006), halyard: ropeMat(T.ropeRed, 0xf4f0e4, 0.005),
      furl: ropeMat(T.ropeW, 0x4a78c8, 0.004), reef1: ropeMat(T.ropeGreen, 0xe8f0e0, 0.004), reef2: ropeMat(T.ropeW, 0xe0c040, 0.004), vang: ropeMat(T.ropeBlack, 0xffffff, 0.005),
      back: ropeMat(T.ropeBlack, 0xdcdcdc, 0.005), plain: ropeMat(T.ropeW, 0xe8e2d0, 0.007), trav: ropeMat(T.ropeW, 0xd03838, 0.004) };

  }
  // tekneye göre renkler: zehirli boya, yelken bezi, flok kılıfı; ışın izleme de aynı renkleri kullanır
  const tint = SAIL_TINT[look.sail] || SAIL_TINT.beyaz;
  M.keel.color.set(look.foul).multiplyScalar(0.9); M.sailRoll.color.set(look.cover || '#1a2c4e');
  // direk ve bumba: eloksallı alüminyum, karbon ya da boyalı (klasik)
  { const mm = { alu: [0xb9bdc4, 1, 0.36], karbon: [0x1d1e21, 0.25, 0.32], boyali: [0xe9e4d6, 0, 0.42] }[look.mast || 'alu']; M.alu.color.setHex(mm[0]); M.alu.metalness = mm[1]; M.alu.roughness = mm[2]; delete M.alu.userData.base; }
  for (const m of [M.sailMain, M.sailMainB, M.sailJib]) m.color.setHex(tint[0]);
  { const c = new THREE.Color(tint[0]); U.uSailCol.value.set(0.86 * c.r, 0.85 * c.g, 0.80 * c.b); U.uSailTrans.value = tint[1]; hexV(look.hull, U.uHullCol.value); srgbV(look.foul, U.uFoulCol.value, 0.63); U.uBoatK.value = kz; }
  // insan boyundaki parçalar tekneyle büyümez: gerçek ölçü (m) -> model ölçüsü
  const rx = (m) => m / kx, ry = (m) => m / ky, rz = (m) => m / kz;

  const cyl = new THREE.CylinderGeometry(1, 1, 1, 10, 1), cyl6 = new THREE.CylinderGeometry(1, 1, 1, 6, 1), box = new THREE.BoxGeometry(1, 1, 1), sph = new THREE.SphereGeometry(1, 14, 10);
  const rod = (parent, a, b, r, mat, geo = cyl) => { const m = new THREE.Mesh(geo, mat); placeBetween(m, a[0], a[1], a[2], b[0], b[1], b[2], r); parent.add(m); return m; };
  const bx = (parent, c, sz, mat) => { const m = new THREE.Mesh(box, mat); m.position.set(c[0], c[1], c[2]); m.scale.set(sz[0], sz[1], sz[2]); parent.add(m); return m; };
  const tube = (parent, pts, r, mat, seg = 24) => { const g = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(V3)), seg, r, 7, false); return addTo(parent, g, mat); };

  // gövde, güverte, salma, bulb
  addTo(root, buildHull(), M.hull, 'govde');
  addTo(root, buildDeck(), M.deck, 'guverte');
  // salma: tekneye göre. 'bulb' dar derin kanat + kurşun bulb, 'fin' gezi teknesinin geniş kanadı, 'uzun' klasik uzun salma.
  // Model ölçüsündeki su çekimi = gerçek su çekimi / yükseklik ölçeği.
  { const dM = spec.sc / ky, yRoot = -(HULL.draft - 0.04), kt = look.keel;
    if (spec.id === 'b76') {
      const keel = addTo(root, foilGeo(1.0, 0.72, 1.0, 0.11, 0.12), M.keel, 'salma'); keel.position.set(0, -0.40, -0.25);
      const bulb = addTo(root, sph, M.keel, 'bulb'); bulb.position.set(0, -1.46, -0.12); bulb.scale.set(0.15, 0.135, 0.66);
    } else if (kt === 'bulb') {
      const span = Math.max(0.3, dM - 0.2 + yRoot);
      const keel = addTo(root, foilGeo(0.86, 0.60, span, 0.11, 0.10), M.keel, 'salma'); keel.position.set(0, yRoot, -0.22);
      const bulb = addTo(root, sph, M.keel, 'bulb'); bulb.position.set(0, -(dM - 0.13), -0.10); bulb.scale.set(0.16 / Math.sqrt(kx / kz), 0.13, 0.74);
    } else if (kt === 'cift') {
      // çift salma (sintine salmaları): sığ su çekimi, tekne kuruda dik durur; dışa doğru açılırlar
      for (const sg of [1, -1]) { const y0 = -(HULL.draft - 0.12), span = Math.max(0.25, (dM - (HULL.draft - 0.12)) / Math.cos(0.27) + 0.04);
        const k = addTo(root, foilGeo(1.15, 0.85, span, 0.11, 0.16), M.keel, 'salma'); k.position.set(sg * 0.44, y0, -0.35); k.rotation.z = sg * 0.27; }
    } else if (kt === 'uzun') {
      addTo(root, longKeelGeo(dM), M.keel, 'salma');
    } else {
      const span = Math.max(0.25, dM + yRoot);
      const keel = addTo(root, foilGeo(1.55, 1.05, span, 0.12, 0.22), M.keel, 'salma'); keel.position.set(0, yRoot, -0.45);
    }
    // ışın izlemedeki salma vekili (elipsoit)
    U.uKeelC.value.set(0, (yRoot - dM) / 2, -0.12); U.uKeelR.value.set(kt === 'cift' ? 0.5 : 0.10, Math.max(0.2, (dM + yRoot) * 0.62), kt === 'uzun' ? 1.3 : kt === 'fin' ? 0.7 : 0.52);
  }

  // küpeşte çıtası (ahşap) ve borda lastiği
  for (const sg of [1, -1]) {
    const pts = []; for (let s = 0.004; s <= 0.992; s += 0.031) pts.push([sg * (halfBeam(s) - 0.012), sheerY(s) + 0.022, zOfS(s)]);
    pts.push([0, sheerY(0.9995) + 0.022, zOfS(0.9995)]);
    const g = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(V3)), 80, 0.022, 6, false);
    g.scale(1, 1, 1); addTo(root, g, M.wood);
  }
  // dümen: pala + yeke + yeke uzatması (aynı mil etrafında döner)
  const rudder = new THREE.Group(); rudder.position.set(0, 0, RIG.rudderZ); root.add(rudder);
  const rudSpan = Math.min(1.12, Math.max(0.45, spec.sc / ky * 0.72));          // dümen palası salmadan sığ kalır
  const rudders = [rudder];
  if (look.rud === 2) {
    // çift dümen: geniş kıçlı teknede yatınca rüzgâraltındaki pala suda kalır. Palalar dışa yatıktır, her biri kendi mili etrafında döner.
    const xr = Math.min(0.62, halfBeam(sOfZ(RIG.rudderZ)) * 0.52);
    for (const sg of [1, -1]) {
      const tilt = new THREE.Group(); tilt.position.set(sg * xr, 0.02, RIG.rudderZ - 0.12); tilt.rotation.z = sg * 0.24; root.add(tilt);
      const turn = new THREE.Group(); tilt.add(turn);
      const b = addTo(turn, foilGeo(0.34, 0.20, rudSpan * 0.92, 0.10, 0.05), M.gel, 'dumen'); b.position.set(0, -0.03, 0.02);
      rudders.push(turn);
    }
    rudders.shift();
  } else {
    const blade = addTo(rudder, foilGeo(0.36, 0.24, rudSpan, 0.10, 0.05), M.gel, 'dumen'); blade.position.set(0, -0.03, 0.02);
    rod(rudder, [0, -0.03, 0], [0, 0.62, 0], 0.022, M.steel);
    // skeg: dümenin önündeki sabit yüzgeç (klasik ve açık deniz teknelerinde dümeni korur)
    if (look.skeg) { const sk = addTo(root, foilGeo(0.62, 0.30, rudSpan * 0.82, 0.10, 0.30), M.keel, 'skeg'); sk.position.set(0, -0.02, RIG.rudderZ - 0.40); }
  }
  const tillerY = deckY(sOfZ(RIG.rudderZ), 0) + 0.24;
  const wheels = [];
  if (look.steer === 'yeke') {
    const tiller = new THREE.Mesh(cyl, M.wood); placeBetween(tiller, 0, tillerY, 0, 0, tillerY + 0.16, -1.15, 0.021); rudder.add(tiller);
    const ext = new THREE.Mesh(cyl, M.black); placeBetween(ext, 0, tillerY + 0.165, -1.12, 0.42, tillerY + 0.30, -0.55, 0.011); rudder.add(ext);
  } else {
    // dümen simidi: kaide + simit (gerçek ölçüsünde; büyük teknede çift)
    const twin = look.steer === 'cift', R = twin ? 0.42 : Math.min(0.52, 0.56 * kx - 0.12), zW = 2.42, sole = RIG.travY - RIG.cockpitD + 0.03, hubY = sole + ry(0.86);
    const wheelGeo = new THREE.TorusGeometry(1, 0.035, 8, 36), spokeGeo = new THREE.CylinderGeometry(0.014, 0.014, 2, 6);
    const xs = twin ? [-(0.56 - rx(R + 0.06)), 0.56 - rx(R + 0.06)] : [0];
    for (const x of xs) {
      const ped = new THREE.Mesh(cyl, M.gel); placeBetween(ped, x, sole, zW + 0.06, x, hubY, zW + 0.05, 1); ped.scale.set(rx(0.075), ped.scale.y, rz(0.075)); root.add(ped);
      bx(root, [x, hubY + ry(0.09), zW + 0.05], [rx(0.2), ry(0.1), rz(0.14)], M.black);        // pusula ve gösterge kutusu
      // dış grup teknenin eksen ölçeğini geri alır, iç grup döner: simit dönerken biçimi bozulmaz
      const outer = new THREE.Group(); outer.position.set(x, hubY, zW - rz(0.06)); outer.scale.set(1 / kx, 1 / ky, 1 / kz); root.add(outer);
      const w = new THREE.Group(); w.scale.setScalar(R); outer.add(w);
      w.add(new THREE.Mesh(wheelGeo, M.steel));
      for (let i = 0; i < 3; i++) { const sp = new THREE.Mesh(spokeGeo, M.steel); sp.rotation.z = i * Math.PI / 3; w.add(sp); }
      const hub = new THREE.Mesh(cyl, M.steel); hub.rotation.x = Math.PI / 2; hub.scale.set(0.09, 0.12, 0.09); w.add(hub);
      wheels.push(w);
    }
  }

  // direk, gurcatalar, sabit arma
  const mastLen = Math.hypot(RIG.mastTop[1] - RIG.mastFoot[1], RIG.mastTop[2] - RIG.mastFoot[2]);
  const mg = new THREE.CylinderGeometry(0.036, 0.062, mastLen, 14, 8); mg.scale(0.74, 1, 1.12);
  const mast = new THREE.Mesh(mg, M.alu); mast.name = 'direk';
  placeBetween(mast, ...RIG.mastFoot, ...RIG.mastTop); mast.scale.set(1, 1, 1); root.add(mast);
  // gurcata takımları: [direk üzerindeki yer, uç yarı genişliği]. Tepe çarmıhı landadan uçlardan geçip ıstralya bağlantısına çıkar;
  // ara çarmıhlar her gurcata ucundan bir üstteki gurcatanın dibine, alt çarmıh ilk gurcatanın altına bağlanır.
  const SPR = look.spr >= 3 ? [[0.25, 0.76], [0.47, 0.66], [0.69, 0.54]] : look.spr === 2 ? [[0.31, 0.74], [0.60, 0.60]] : [[0.47, 0.72]];
  const hounds = RIG.mp(RIG.frac), low = RIG.mp(SPR[0][0] - 0.02);
  for (const sg of [1, -1]) {
    const cp = [sg * (halfBeam(0.54) - 0.09), sheerY(0.54) + 0.03, zOfS(0.54)], cp2 = [sg * (halfBeam(0.56) - 0.1), sheerY(0.56) + 0.03, zOfS(0.585)];
    let prev = cp;
    SPR.forEach(([f, hw], i) => {
      const b = RIG.mp(f), tip = [sg * Math.min(hw, Math.abs(cp[0]) + 0.02), b[1] + 0.03, b[2] + 0.2];
      rod(root, b, tip, 0.016, M.alu);
      rod(root, prev, tip, 0.004, M.wire, cyl6);
      if (i > 0) rod(root, prev, RIG.mp(f - 0.015), 0.0035, M.wire, cyl6);
      prev = tip;
    });
    rod(root, prev, hounds, 0.004, M.wire, cyl6); rod(root, cp2, low, 0.004, M.wire, cyl6);
    rod(root, cp, [cp[0], cp[1] + 0.2, cp[2]], 0.009, M.steel, cyl6); rod(root, cp2, [cp2[0] * 0.992, cp2[1] + 0.2, cp2[2] + 0.004], 0.009, M.steel, cyl6);   // liftin uskurlar
  }
  rod(root, RIG.F0, RIG.F1, 0.005, M.wire, cyl6);                                   // baş ıstralya
  rod(root, RIG.mastTop, RIG.backstayJoin, 0.004, M.wire, cyl6);                    // kıç ıstralya
  rod(root, RIG.mastTop, [0, RIG.goose[1] + 0.12, RIG.goose[2] + RIG.boomLen - 0.05], 0.003, M.wire, cyl6).name = 'balancina';
  // direk tepesi: anten, rüzgâr ölçer
  rod(root, RIG.mastTop, [0, RIG.mastTop[1] + 0.9, RIG.mastTop[2] + 0.02], 0.004, M.black, cyl6);
  rod(root, RIG.mastTop, [0.0, RIG.mastTop[1] + 0.22, RIG.mastTop[2] - 0.32], 0.006, M.alu, cyl6);

  // kamara pencereleri (gece içeriden aydınlanır)
  for (const sg of [1, -1]) for (const [sa, sb] of look.win) {
    const pos = [], n = 20;
    for (let i = 0; i <= n; i++) {
      // uçlara doğru sıklaşan örnekleme + süper elips: köşeleri yuvarlak dikdörtgen lumboz
      const t = 0.5 - 0.5 * Math.cos(Math.PI * i / n), s = lerp(sa, sb, t), f = featureAt(s), x = sg * (f.hw + 0.031), yb = sheerY(s) + 0.07, hgt = RIG.cabinH * f.cb;
      const k = Math.pow(Math.max(0, 1 - Math.pow(Math.abs(2 * t - 1), 3.2)), 1 / 3.2);
      pos.push(x - sg * 0.002, yb + hgt * (0.56 - 0.15 * k), zOfS(s), x - sg * 0.013, yb + hgt * (0.56 + 0.15 * k), zOfS(s));
    }
    const idx = []; for (let i = 0; i < n; i++) { const a = i * 2; if (sg > 0) idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); else idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
    addTo(root, g, M.glass);
    // pencere çerçevesi: camın çevresinde ince siyah lastik ve eloksallı kasa
    const cev = []; for (let i = 0; i <= n; i++) cev.push(new THREE.Vector3(pos[i * 6] + sg * 0.004, pos[i * 6 + 1], pos[i * 6 + 2])); for (let i = n; i >= 0; i--) cev.push(new THREE.Vector3(pos[i * 6 + 3] + sg * 0.004, pos[i * 6 + 4], pos[i * 6 + 5]));
    addTo(root, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(cev, true), 72, 0.0085, 5, true), look.mast === 'boyali' ? M.wood : M.black);
  }
  // kaportalar: baş kaporta, sürgülü kamara kapağı, kapı tahtaları
  const yTop = (s, x = 0) => deckY(s, x);
  // kaporta ölçüleri insan boyundadır: büyük teknede aynı kaporta güverteye göre küçük kalır
  const hs = Math.min(1, 1 / Math.pow(kz, 0.75)), hx = hs * kz / kx;
  bx(root, [0, yTop(0.80) + 0.025, zOfS(0.80)], [0.5 * hx, 0.035, 0.5 * hs], M.alu); bx(root, [0, yTop(0.80) + 0.045, zOfS(0.80)], [0.44 * hx, 0.012, 0.44 * hs], M.glass);
  if (kz > 1.3) { bx(root, [0, yTop(0.66) + 0.025, zOfS(0.66)], [0.5 * hx, 0.035, 0.5 * hs], M.alu); bx(root, [0, yTop(0.66) + 0.045, zOfS(0.66)], [0.44 * hx, 0.012, 0.44 * hs], M.glass); }      // büyük teknede salon kaportası
  bx(root, [0, yTop(0.45) + 0.022, zOfS(0.455)], [0.62 * hx, 0.03, 0.66 * hs], M.gel); bx(root, [0, yTop(0.45) + 0.04, zOfS(0.462)], [0.44 * hx, 0.012, 0.4 * hs], M.glass); bx(root, [0, yTop(0.39, 0) + RIG.cabinH * 0.5 + 0.06, zOfS(0.4035)], [0.52 * hx, RIG.cabinH + 0.0, 0.025], M.wood);
  // pusula ve göstergeler
  const comp = addTo(root, sph, M.black); comp.position.set(0.42, yTop(0.39, 0.42) + 0.3 * RIG.cabinH / 0.36, zOfS(0.403) + 0.04); comp.scale.set(rx(0.06), ry(0.06), rz(0.045));
  const inst = bx(root, [0, RIG.goose[1] + 0.42, RIG.mastFoot[2] + 0.085], [rx(0.26), ry(0.13), 0.03], M.black);
  const scr = addTo(root, new THREE.PlaneGeometry(0.24, 0.11), M.inst); scr.position.set(0, RIG.goose[1] + 0.42, RIG.mastFoot[2] + 0.103); scr.scale.set(1 / kx, 1 / ky, 1);

  // ıskota arabası rayı, vinçler, halat kilitleri (stoper), flok rayları
  rod(root, [-RIG.cockpitHW - 0.02, RIG.travY - 0.03, RIG.travZ], [RIG.cockpitHW + 0.02, RIG.travY - 0.03, RIG.travZ], 0.02, M.alu, box);
  const winchGeo = new THREE.LatheGeometry([[0.0, 0.0], [0.062, 0.0], [0.062, 0.02], [0.048, 0.035], [0.043, 0.085], [0.052, 0.10], [0.058, 0.118], [0.03, 0.125], [0.0, 0.125]].map((p) => new THREE.Vector2(p[0], p[1])), 18);
  for (const sg of [1, -1]) {
    const w = addTo(root, winchGeo, M.steel, 'vinc'); w.position.set(sg * RIG.winch[0], yTop(sOfZ(RIG.winch[2]), RIG.winch[0]), RIG.winch[2]);
    { const ws = Math.pow(kz, 0.55); w.scale.set(ws / kx, ws / ky, ws / kz); }
    for (let i = 0; i < 3; i++) bx(root, [sg * (RIG.clutch[0] - 0.045 + i * 0.045), yTop(sOfZ(RIG.clutch[2]), 0.4) + 0.03, RIG.clutch[2]], [0.036, 0.05, 0.12], M.black);
    rod(root, [sg * RIG.jibCar[0], yTop(sOfZ(-0.95), 0.6) + 0.012, -0.95], [sg * RIG.jibCar[0], yTop(sOfZ(0.0), 0.6) + 0.012, 0.0], 0.012, M.alu, box);
    bx(root, [sg * RIG.jibCar[0], yTop(sOfZ(RIG.jibCar[2]), 0.6) + 0.04, RIG.jibCar[2]], [0.05, 0.05, 0.09], M.black);
  }
  // koç boynuzları ve punteller: instancing
  const cleatGeo = new THREE.CapsuleGeometry(0.014, 0.13, 3, 8); cleatGeo.rotateX(Math.PI / 2);
  const cleatPos = [[0, 0.93, 0.02], [0.36, 0.10, 0.0], [-0.36, 0.10, 0.0], [0.5, 0.36, 0.0], [-0.5, 0.36, 0.0], [0.42, 0.55, 0.0], [-0.42, 0.55, 0.0]];
  const cleats = new THREE.InstancedMesh(cleatGeo, M.steel, cleatPos.length); const dm = new THREE.Object3D();
  cleatPos.forEach((c, i) => { const s = c[1], x = c[0] >= 0 ? Math.min(c[0], 9) : c[0]; const xx = Math.sign(x) * (halfBeam(s) - 0.13); dm.position.set(c[0] === 0 ? 0 : xx, deckY(s, xx) + 0.035, zOfS(s)); dm.rotation.set(0, 0, 0); dm.updateMatrix(); cleats.setMatrixAt(i, dm.matrix); });
  root.add(cleats);
  // kamara üstü tutamaklar: tik çıta, ayaklar üzerinde
  if (spec.boy > 6) for (const sg of [1, -1]) {
    const pts = [], sa = 0.435, sb = 0.60, nA = 5; for (let i = 0; i <= 16; i++) { const q = lerp(sa, sb, i / 16), x = sg * (featureAt(q).hw - 0.105); pts.push([x, deckY(q, x) + ry(0.055), zOfS(q)]); }
    tube(root, pts, 0.0125, M.wood, 32); for (let i = 0; i < nA; i++) { const q = lerp(sa, sb, (i + 0.08) / (nA - 0.84)), x = sg * (featureAt(q).hw - 0.105), y = deckY(q, x); bx(root, [x, y + ry(0.026), zOfS(q)], [rx(0.022), ry(0.056), rz(0.05)], M.wood); }
  }
  // baş makarası ve demir (çapa): üstünde bağlı durur, zinciri ırgata gider
  if (spec.boy > 6) {
    const s0 = 0.985, y0 = sheerY(s0) + 0.05, z0 = zOfS(s0), c0 = [0, y0, z0]; for (const sg of [1, -1]) bx(root, [sg * rx(0.035), y0 + ry(0.02), z0 - rz(0.06)], [rx(0.008), ry(0.075), rz(0.42)], M.steel); rod(root, [-rx(0.035), y0, z0 - rz(0.22)], [rx(0.035), y0, z0 - rz(0.22)], rx(0.028), M.black);
    const g = new THREE.BufferGeometry(), a = [0, -0.17, -0.40], b = [-0.17, 0.02, -0.10], c = [0.17, 0.02, -0.10], d = [0, -0.045, -0.06], e = [0, -0.12, -0.12], q = []; for (const t of [[a, b, d], [a, d, c], [a, e, b], [a, c, e], [b, e, d], [d, e, c]]) for (const v of t) q.push(rx(v[0]), y0 + ry(v[1]), z0 - rz(0.10) + rz(v[2])); g.setAttribute('position', new THREE.Float32BufferAttribute(q, 3)); g.computeVertexNormals(); addTo(root, g, M.demir);
    rod(root, [0, y0 - ry(0.02), z0 - rz(0.20)], [0, y0 + ry(0.055), z0 + rz(0.42)], rx(0.016), M.demir); const zi = []; for (let i = 0; i <= 14; i++) zi.push([Math.sin(i * 1.7) * rx(0.006), lerp(y0 + ry(0.055), deckY(0.925, 0) + 0.02, Math.min(1, i / 4)), lerp(z0 + rz(0.42), zOfS(0.925), i / 14)]); tube(root, zi, rx(0.011), M.demir, 40);
    rod(root, [0, deckY(0.922, 0), zOfS(0.922)], [0, deckY(0.922, 0) + ry(0.16), zOfS(0.922)], rx(0.055), M.steel); rod(root, [0, deckY(0.922, 0) + ry(0.16), zOfS(0.922)], [0, deckY(0.922, 0) + ry(0.19), zOfS(0.922)], rx(0.075), M.black);      // ırgat
  }
  // kıç merdiveni: katlanmış, paslanmaz
  if (look.rails && halfBeam(0.002) > 0.5) {
    const x = rx(0.62) * (halfBeam(0.002) > rx(0.9) ? 1 : 0.55), z = zOfS(0) + 0.035, yb = 0.22, yt = sheerY(0) + 0.05; for (const sg of [-1, 1]) rod(root, [x + sg * rx(0.14), yb, z], [x + sg * rx(0.14), yt, z], rx(0.0125), M.steel, cyl6);
    for (let i = 0; i < 3; i++) { const y = lerp(yb + 0.03, yt - 0.10, i / 2); bx(root, [x, y, z + 0.004], [rx(0.28), ry(0.018), rz(0.045)], M.wood); }
  }
  // direk: arkasındaki yelken kanalı, dipteki körük ve ışık; sancaktaki mandar çıkışları
  { const a = RIG.mp(0.03, [0, 0, 0.066]), b = RIG.mp(0.985, [0, 0, 0.042]); rod(root, a, b, 0.009, M.black, box); rod(root, RIG.mastFoot, RIG.mp(0.012), 0.082, M.black); }
  // Puntel boyu gerçekte hep aynıdır (0,62 m): model ölçüsünde tekne büyüdükçe kısalır, sayısı artar. Spor teknede korkuluk yoktur.
  const RH = ry(0.62), nSt = Math.max(4, Math.round(5 * Math.pow(kz, 0.9))), stS = [], stPts = { 1: [], '-1': [] };
  for (let i = 0; i < nSt; i++) stS.push(0.10 + 0.68 * i / (nSt - 1));
  const bowTop = [0, sheerY(0.985) + (look.rails ? RH + 0.02 : 0.10), zOfS(0.985) - 0.02];
  if (look.rails) {
    const stan = new THREE.InstancedMesh(cyl6, M.steel, stS.length * 2); let si = 0;
    for (const sg of [1, -1]) for (const s of stS) {
      const x = sg * (halfBeam(s) - 0.055), y0 = sheerY(s) + 0.02;
      dm.position.set(x, y0 + RH / 2, zOfS(s)); dm.rotation.set(0, 0, 0); dm.scale.set(0.011, RH, 0.011); dm.updateMatrix(); stan.setMatrixAt(si++, dm.matrix);
      stPts[sg].push([x, y0 + RH, zOfS(s)]);
    }
    root.add(stan);
    { const tb = new THREE.InstancedMesh(cyl, M.steel, stS.length * 2); let k = 0; for (const sg of [1, -1]) for (const q of stS) { const x = sg * (halfBeam(q) - 0.055); dm.position.set(x, sheerY(q) + 0.03, zOfS(q)); dm.scale.set(rx(0.036), 0.016, rz(0.036)); dm.updateMatrix(); tb.setMatrixAt(k++, dm.matrix); } root.add(tb); }      // puntel tabanları
    // baş ve kıç korkuluk, vardavelalar
    const tr = 0.0125 / Math.sqrt(kz);
    for (const sg of [1, -1]) {
      const a = stPts[sg][stS.length - 1], sB = 0.90, pb = [sg * (halfBeam(sB) - 0.05), sheerY(sB) + RH + 0.02, zOfS(sB)];
      tube(root, [a, pb, bowTop], tr, M.steel, 20);
      tube(root, [[pb[0], sheerY(sB) + 0.02, pb[2]], pb], tr, M.steel, 4);
      tube(root, [[sg * 0.06, sheerY(0.975) + 0.02, zOfS(0.975)], [sg * 0.03, sheerY(0.98) + RH * 0.645, zOfS(0.982)], bowTop], tr, M.steel, 8);
      const q = stPts[sg][0], sT = 0.012, pt = [sg * Math.max(0.06, halfBeam(sT) - 0.07), sheerY(sT) + RH + 0.02, zOfS(sT) - 0.02];
      tube(root, [q, [sg * Math.max(0.08, halfBeam(0.04) - 0.04), sheerY(0.04) + RH + 0.02, zOfS(0.04)], pt, [sg * Math.min(0.25, pt[0] * sg * 0.6), sheerY(0) + RH + 0.02, zOfS(0.004)], [0, sheerY(0) + RH + 0.02, zOfS(0.002)]], tr, M.steel, 20);
      tube(root, [[pt[0], sheerY(sT) + 0.02, pt[2]], pt], tr, M.steel, 4);
      for (const h of [0, -RH * 0.48]) for (let i = 0; i < stPts[sg].length - 1; i++) { const p = stPts[sg][i], r = stPts[sg][i + 1]; rod(root, [p[0], p[1] + h, p[2]], [r[0], r[1] + h, r[2]], 0.003, M.wire, cyl6); }
    }
  }
  // baş bastonu (cıvadra): asimetrik balon için karbon boru
  if (look.sprit) rod(root, [0, sheerY(0.93) + 0.05, zOfS(0.93)], [0, sheerY(1) + 0.03, zOfS(1) - look.sprit], 0.045, M.black);
  // can simidi, seyir fenerleri, direk tepesi feneri
  if (look.rails) { const ring = addTo(root, new THREE.TorusGeometry(0.19, 0.045, 8, 20), M.orange); ring.position.set(-Math.max(0.1, Math.min(0.52, halfBeam(0.03) - 0.3)), sheerY(0.03) + RH * 0.68, zOfS(0.022)); ring.rotation.set(0.15, 0.5, 0); ring.scale.set(1 / Math.sqrt(kx), 1 / Math.sqrt(ky), 1 / Math.sqrt(kz)); }
  const navR = addTo(root, sph, M.navR); navR.position.set(-0.07, bowTop[1] - 0.05, bowTop[2] + 0.06); navR.scale.setScalar(0.028);
  const navG = addTo(root, sph, M.navG); navG.position.set(0.07, bowTop[1] - 0.05, bowTop[2] + 0.06); navG.scale.setScalar(0.028);
  const sternY = sheerY(0) + (look.rails ? RH + 0.04 : 0.12);
  const navS = addTo(root, sph, M.navW); navS.position.set(0, sternY, zOfS(0) + 0.02); navS.scale.setScalar(0.028);
  const navM = addTo(root, sph, M.navA); navM.position.set(0, RIG.mastTop[1] + 0.07, RIG.mastTop[2]); navM.scale.setScalar(0.035);
  // bayrak direği
  const fx0 = Math.min(0.32, Math.max(0.05, halfBeam(0.004) - 0.1)), flagTop = [fx0 + 0.04, sheerY(0) + ry(1.25), zOfS(0) + 0.22];
  rod(root, [fx0, sheerY(0) + 0.03, zOfS(0) - 0.03], flagTop, 0.011, M.wood);
  // sarma tamburu, baş mapası
  const drum = addTo(root, cyl, M.black); drum.position.set(RIG.jibTack[0], RIG.jibTack[1] - 0.1, RIG.jibTack[2] - 0.03); drum.scale.set(0.055, 0.07, 0.055);
  rod(root, [0, sheerY(0.955) + 0.02, zOfS(0.955)], [0, sheerY(0.955) + 0.07, zOfS(0.955)], 0.02, M.steel);
  birlestir(root, [M.hull, M.deck]);

  return { root, M, T, rudder, rudders, wheels, geo: { cyl, cyl6, box, sph }, rod, bx, tube, navLights: [M.navR, M.navG, M.navW, M.navA], sternLight: [0, sternY, zOfS(0) + 0.02], flagTop, featureAt, d, k: d.k };
}
