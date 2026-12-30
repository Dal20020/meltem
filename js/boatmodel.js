// Tekne modeli (sabit parçalar): gövde, güverte, salma, dümen, direk, sabit arma, güverte donanımı.
// Her şey prosedürel geometri; malzemeler fiziksel tabanlı (PBR) ve ışın izlemeli gölge alır.
import { THREE, U, uni, pick, placeBetween, smoothstep, lerp } from './lib.js';
import { RT_GLSL, RT_UNIS } from './rt.js';
import { HULL, zOfS, sOfZ, sheerY, halfBeam, keelY, sectionPoint } from './hull.js';
import * as TX from './textures.js';

// --- tekne ölçüleri (m; x sancak, y yukarı, z kıç) ---
export const RIG = (() => {
  const zMast = zOfS(0.565), foot = [0, 1.285, zMast], top = [0, 10.6, zMast + 0.245];
  const mp = (f, o = [0, 0, 0]) => [foot[0] + (top[0] - foot[0]) * f + o[0], foot[1] + (top[1] - foot[1]) * f + o[1], foot[2] + (top[2] - foot[2]) * f + o[2]];
  const F0 = [0, 1.08, -3.95], F1 = mp(0.86, [0, 0, -0.07]);
  const fs = (f) => [F0[0] + (F1[0] - F0[0]) * f, F0[1] + (F1[1] - F0[1]) * f, F0[2] + (F1[2] - F0[2]) * f];
  return {
    mastFoot: foot, mastTop: top, mp, F0, F1, fs,
    goose: mp(0.085, [0, 0, 0.075]), boomLen: 3.30,
    mainTack: mp(0.09, [0, 0, 0.07]), mainHead: mp(0.975, [0, 0, 0.055]), mainFoot: 3.15,
    jibTack: fs(0.03), jibHead: fs(0.93), jibFoot: 3.05,
    travZ: 1.85, travY: 0.86, travHalf: 0.50, sheetBoom: 2.45, vangBoom: 0.95,
    winch: [0.60, 1.30, 0.26], clutch: [0.40, 1.30, -0.02], jibCar: [0.63, 1.31, -0.45],
    cabinS: [0.405, 0.70], cockpitS: [0.05, 0.375], cabinH: 0.36, cockpitD: 0.40, cockpitHW: 0.56,
    rudderZ: 3.0, backstayDeck: [0, 0.92, 3.50], backstayJoin: [0, 2.05, 3.38],
  };
})();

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
// güverte dokusu bölgeleri: 0 jelkot, 1 kaymaz, 2 tik
function deckRegion(x, z) {
  const s = sOfZ(z), ax = Math.abs(x), b = halfBeam(s), f = featureAt(s);
  if (s < 0.005 || s > 0.995 || ax > b - 0.06) return 0;
  if (f.ck > 0.5) return ax < f.hw - 0.03 ? 2 : (ax > f.hw + 0.09 ? 1 : 0);
  if (f.cb > 0.9) return (ax < f.hw - 0.07 || ax > f.hw + 0.10) ? 1 : 0;
  if (f.cb > 0.02 || f.ck > 0.02) return 0;
  if (s > 0.93) return 0;
  return 1;
}

// --- malzeme yaması: ışın izlemeli gölge, bir sekmeli dolaylı ışık, yelken geçirgenliği, karina ıslaklığı ---
const PT_GLSL = /* glsl */`
uniform float uPTOn;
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
    vec4 gi = ptBounce(vRTWorld + nW * 0.04, nW, gl_FragCoord.xy, uKeyDir, uKeyColor, uSkyAmb);
    reflectedLight.indirectDiffuse = reflectedLight.indirectDiffuse * (1.0 - 0.7 * gi.a) + gi.rgb * material.diffuseColor;
  }`;
      if (extra) fs = fs.replace('#include <lights_fragment_end>', '#include <lights_fragment_end>' + extra);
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

export function createBoatModel(renderer) {
  const aniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  uni('uPixAngle', 0.001); uni('uPTOn', 1);
  const root = new THREE.Group(); root.name = 'tekne';
  const T = {
    hull: TX.makeHullTex('MELTEM'), deck: TX.makeDeckTex(deckRegion, 1.4, -4.1, 3.6), wood: TX.makeWoodTex(),
    ropeW: TX.makeRopeTex(null), ropeBlue: TX.makeRopeTex('#1d3f8a'), ropeRed: TX.makeRopeTex('#b3202a'), ropeGreen: TX.makeRopeTex('#1c8a4c'), ropeBlack: TX.makeRopeTex('#16181c'),
    sailMain: TX.makeSailTex('main'), sailMainB: TX.makeSailTex('main', true), sailJib: TX.makeSailTex('jib'), flag: TX.makeFlagTex(), inst: TX.makeInstrumentTex(),
  };
  for (const k of ['hull']) T[k].anisotropy = aniso;
  const std = (p) => new THREE.MeshStandardMaterial(p), phys = (p) => new THREE.MeshPhysicalMaterial(p);
  const M = {
    hull: patchMaterial(phys({ map: T.hull, roughness: 0.28, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.07 }), { rt: true, shadowMask: 7, hull: true, pt: true }),
    deck: patchMaterial(std({ map: T.deck.map, normalMap: T.deck.normal, roughnessMap: T.deck.rough, roughness: 1, metalness: 0, normalScale: new THREE.Vector2(0.9, 0.9) }), { rt: true, shadowMask: 7, pt: true }),
    gel: patchMaterial(phys({ color: 0xeeede8, roughness: 0.3, clearcoat: 0.8, clearcoatRoughness: 0.1 }), { rt: true, shadowMask: 7, pt: true }),
    keel: patchMaterial(std({ color: 0x6d1c1c, roughness: 0.85 }), { rt: true, shadowMask: 0 }),
    alu: patchMaterial(std({ color: 0xb9bdc4, roughness: 0.36, metalness: 1 }), { rt: true, shadowMask: 3 }),
    steel: patchMaterial(std({ color: 0xd8dade, roughness: 0.16, metalness: 1 }), { rt: true, shadowMask: 7 }),
    wire: patchMaterial(std({ color: 0x9aa0a8, roughness: 0.3, metalness: 1 }), { thin: 0.004, thinScaled: true }),
    black: patchMaterial(std({ color: 0x15171a, roughness: 0.55 }), { rt: true, shadowMask: 7 }),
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
  M.rope = { main: ropeMat(T.ropeBlue, 0xffffff, 0.006), jibP: ropeMat(T.ropeRed, 0xffffff, 0.006), jibS: ropeMat(T.ropeGreen, 0xffffff, 0.006), halyard: ropeMat(T.ropeRed, 0xf4f0e4, 0.005),
    furl: ropeMat(T.ropeW, 0x4a78c8, 0.004), reef1: ropeMat(T.ropeGreen, 0xe8f0e0, 0.004), reef2: ropeMat(T.ropeW, 0xe0c040, 0.004), vang: ropeMat(T.ropeBlack, 0xffffff, 0.005),
    back: ropeMat(T.ropeBlack, 0xdcdcdc, 0.005), plain: ropeMat(T.ropeW, 0xe8e2d0, 0.007), trav: ropeMat(T.ropeW, 0xd03838, 0.004) };

  const cyl = new THREE.CylinderGeometry(1, 1, 1, 10, 1), cyl6 = new THREE.CylinderGeometry(1, 1, 1, 6, 1), box = new THREE.BoxGeometry(1, 1, 1), sph = new THREE.SphereGeometry(1, 14, 10);
  const rod = (parent, a, b, r, mat, geo = cyl) => { const m = new THREE.Mesh(geo, mat); placeBetween(m, a[0], a[1], a[2], b[0], b[1], b[2], r); parent.add(m); return m; };
  const bx = (parent, c, sz, mat) => { const m = new THREE.Mesh(box, mat); m.position.set(c[0], c[1], c[2]); m.scale.set(sz[0], sz[1], sz[2]); parent.add(m); return m; };
  const tube = (parent, pts, r, mat, seg = 24) => { const g = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(V3)), seg, r, 7, false); return addTo(parent, g, mat); };

  // gövde, güverte, salma, bulb
  addTo(root, buildHull(), M.hull, 'govde');
  addTo(root, buildDeck(), M.deck, 'guverte');
  const keel = addTo(root, foilGeo(1.0, 0.72, 1.0, 0.11, 0.12), M.keel, 'salma'); keel.position.set(0, -0.40, -0.25);
  const bulb = addTo(root, sph, M.keel, 'bulb'); bulb.position.set(0, -1.46, -0.12); bulb.scale.set(0.15, 0.135, 0.66);

  // küpeşte çıtası (ahşap) ve borda lastiği
  for (const sg of [1, -1]) {
    const pts = []; for (let s = 0.004; s <= 0.992; s += 0.031) pts.push([sg * (halfBeam(s) - 0.012), sheerY(s) + 0.022, zOfS(s)]);
    pts.push([0, sheerY(0.9995) + 0.022, zOfS(0.9995)]);
    const g = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(V3)), 80, 0.022, 6, false);
    g.scale(1, 1, 1); addTo(root, g, M.wood);
  }
  // dümen: pala + yeke + yeke uzatması (aynı mil etrafında döner)
  const rudder = new THREE.Group(); rudder.position.set(0, 0, RIG.rudderZ); root.add(rudder);
  const blade = addTo(rudder, foilGeo(0.36, 0.24, 1.12, 0.10, 0.05), M.gel, 'dumen'); blade.position.set(0, -0.03, 0.02);
  rod(rudder, [0, -0.03, 0], [0, 0.62, 0], 0.022, M.steel);
  const tillerY = deckY(sOfZ(RIG.rudderZ), 0) + 0.24;
  const tiller = new THREE.Mesh(cyl, M.wood); placeBetween(tiller, 0, tillerY, 0, 0, tillerY + 0.16, -1.15, 0.021); rudder.add(tiller);
  const ext = new THREE.Mesh(cyl, M.black); placeBetween(ext, 0, tillerY + 0.165, -1.12, 0.42, tillerY + 0.30, -0.55, 0.011); rudder.add(ext);

  // direk, gurcatalar, sabit arma
  const mastLen = Math.hypot(RIG.mastTop[1] - RIG.mastFoot[1], RIG.mastTop[2] - RIG.mastFoot[2]);
  const mg = new THREE.CylinderGeometry(0.036, 0.062, mastLen, 14, 8); mg.scale(0.74, 1, 1.12);
  const mast = new THREE.Mesh(mg, M.alu); mast.name = 'direk';
  placeBetween(mast, ...RIG.mastFoot, ...RIG.mastTop); mast.scale.set(1, 1, 1); root.add(mast);
  const spr = RIG.mp(0.47), hounds = RIG.mp(0.86), low = RIG.mp(0.45);
  for (const sg of [1, -1]) {
    const tip = [sg * 0.72, spr[1] + 0.03, spr[2] + 0.2];
    rod(root, spr, tip, 0.016, M.alu);
    const cp = [sg * (halfBeam(0.54) - 0.09), sheerY(0.54) + 0.03, zOfS(0.54)], cp2 = [sg * (halfBeam(0.56) - 0.1), sheerY(0.56) + 0.03, zOfS(0.585)];
    rod(root, cp, tip, 0.004, M.wire, cyl6); rod(root, tip, hounds, 0.004, M.wire, cyl6); rod(root, cp2, low, 0.004, M.wire, cyl6);
    rod(root, cp, [cp[0], cp[1] + 0.2, cp[2]], 0.009, M.steel, cyl6); rod(root, cp2, [cp2[0] * 0.992, cp2[1] + 0.2, cp2[2] + 0.004], 0.009, M.steel, cyl6);   // liftin uskurlar
  }
  rod(root, RIG.F0, RIG.F1, 0.005, M.wire, cyl6);                                   // baş ıstralya
  rod(root, RIG.mastTop, RIG.backstayJoin, 0.004, M.wire, cyl6);                    // kıç ıstralya
  rod(root, RIG.mastTop, [0, RIG.goose[1] + 0.12, RIG.goose[2] + RIG.boomLen - 0.05], 0.003, M.wire, cyl6).name = 'balancina';
  // direk tepesi: anten, rüzgâr ölçer
  rod(root, RIG.mastTop, [0, RIG.mastTop[1] + 0.9, RIG.mastTop[2] + 0.02], 0.004, M.black, cyl6);
  rod(root, RIG.mastTop, [0.0, RIG.mastTop[1] + 0.22, RIG.mastTop[2] - 0.32], 0.006, M.alu, cyl6);

  // kamara pencereleri (gece içeriden aydınlanır)
  for (const sg of [1, -1]) for (const [sa, sb] of [[0.44, 0.515], [0.535, 0.60]]) {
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
  }
  // kaportalar: baş kaporta, sürgülü kamara kapağı, kapı tahtaları
  const yTop = (s, x = 0) => deckY(s, x);
  bx(root, [0, yTop(0.80) + 0.025, zOfS(0.80)], [0.5, 0.035, 0.5], M.alu); bx(root, [0, yTop(0.80) + 0.045, zOfS(0.80)], [0.44, 0.012, 0.44], M.glass);
  bx(root, [0, yTop(0.45) + 0.022, zOfS(0.455)], [0.62, 0.03, 0.66], M.gel); bx(root, [0, yTop(0.45) + 0.04, zOfS(0.462)], [0.44, 0.012, 0.4], M.glass); bx(root, [0, yTop(0.39, 0) + 0.24, zOfS(0.4035)], [0.52, 0.36, 0.025], M.wood);
  // pusula ve göstergeler
  const comp = addTo(root, sph, M.black); comp.position.set(0.42, yTop(0.39, 0.42) + 0.3, zOfS(0.403) + 0.04); comp.scale.set(0.06, 0.06, 0.045);
  const inst = bx(root, [0, RIG.goose[1] + 0.42, RIG.mastFoot[2] + 0.085], [0.26, 0.13, 0.03], M.black);
  const scr = addTo(root, new THREE.PlaneGeometry(0.24, 0.11), M.inst); scr.position.set(0, RIG.goose[1] + 0.42, RIG.mastFoot[2] + 0.103);

  // ıskota arabası rayı, vinçler, halat kilitleri (stoper), flok rayları
  rod(root, [-RIG.cockpitHW - 0.02, RIG.travY - 0.03, RIG.travZ], [RIG.cockpitHW + 0.02, RIG.travY - 0.03, RIG.travZ], 0.02, M.alu, box);
  const winchGeo = new THREE.LatheGeometry([[0.0, 0.0], [0.062, 0.0], [0.062, 0.02], [0.048, 0.035], [0.043, 0.085], [0.052, 0.10], [0.058, 0.118], [0.03, 0.125], [0.0, 0.125]].map((p) => new THREE.Vector2(p[0], p[1])), 18);
  for (const sg of [1, -1]) {
    const w = addTo(root, winchGeo, M.steel, 'vinc'); w.position.set(sg * RIG.winch[0], yTop(sOfZ(RIG.winch[2]), RIG.winch[0]), RIG.winch[2]);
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
  const stS = [0.10, 0.27, 0.44, 0.61, 0.78], stPts = { 1: [], '-1': [] };
  const stan = new THREE.InstancedMesh(cyl6, M.steel, stS.length * 2); let si = 0;
  for (const sg of [1, -1]) for (const s of stS) {
    const x = sg * (halfBeam(s) - 0.055), y0 = sheerY(s) + 0.02;
    dm.position.set(x, y0 + 0.31, zOfS(s)); dm.rotation.set(0, 0, 0); dm.scale.set(0.011, 0.62, 0.011); dm.updateMatrix(); stan.setMatrixAt(si++, dm.matrix);
    stPts[sg].push([x, y0 + 0.62, zOfS(s)]);
  }
  root.add(stan);
  // baş ve kıç korkuluk, vardavelalar
  const bowTop = [0, sheerY(0.985) + 0.64, zOfS(0.985) - 0.02];
  for (const sg of [1, -1]) {
    const a = stPts[sg][stS.length - 1], sB = 0.90, pb = [sg * (halfBeam(sB) - 0.05), sheerY(sB) + 0.64, zOfS(sB)];
    tube(root, [a, pb, bowTop], 0.0125, M.steel, 20);
    tube(root, [[pb[0], sheerY(sB) + 0.02, pb[2]], pb], 0.0125, M.steel, 4);
    tube(root, [[sg * 0.06, sheerY(0.975) + 0.02, zOfS(0.975)], [sg * 0.03, sheerY(0.98) + 0.4, zOfS(0.982)], bowTop], 0.0125, M.steel, 8);
    const q = stPts[sg][0], sT = 0.012, pt = [sg * (halfBeam(sT) - 0.07), sheerY(sT) + 0.64, zOfS(sT) - 0.02];
    tube(root, [q, [sg * (halfBeam(0.04) - 0.04), sheerY(0.04) + 0.64, zOfS(0.04)], pt, [sg * 0.25, sheerY(0) + 0.64, zOfS(0.004)], [0, sheerY(0) + 0.64, zOfS(0.002)]], 0.0125, M.steel, 20);
    tube(root, [[pt[0], sheerY(sT) + 0.02, pt[2]], pt], 0.0125, M.steel, 4);
    for (const h of [0, -0.3]) for (let i = 0; i < stPts[sg].length - 1; i++) { const p = stPts[sg][i], r = stPts[sg][i + 1]; rod(root, [p[0], p[1] + h, p[2]], [r[0], r[1] + h, r[2]], 0.003, M.wire, cyl6); }
  }
  // can simidi, seyir fenerleri, direk tepesi feneri
  const ring = addTo(root, new THREE.TorusGeometry(0.19, 0.045, 8, 20), M.orange); ring.position.set(-0.52, sheerY(0.03) + 0.42, zOfS(0.022)); ring.rotation.set(0.15, 0.5, 0);
  const navR = addTo(root, sph, M.navR); navR.position.set(-0.07, bowTop[1] - 0.05, bowTop[2] + 0.06); navR.scale.setScalar(0.028);
  const navG = addTo(root, sph, M.navG); navG.position.set(0.07, bowTop[1] - 0.05, bowTop[2] + 0.06); navG.scale.setScalar(0.028);
  const navS = addTo(root, sph, M.navW); navS.position.set(0, sheerY(0) + 0.66, zOfS(0) + 0.02); navS.scale.setScalar(0.028);
  const navM = addTo(root, sph, M.navA); navM.position.set(0, RIG.mastTop[1] + 0.07, RIG.mastTop[2]); navM.scale.setScalar(0.035);
  // bayrak direği
  rod(root, [0.32, sheerY(0) + 0.03, zOfS(0) - 0.03], [0.36, sheerY(0) + 1.25, zOfS(0) + 0.22], 0.011, M.wood);
  // sarma tamburu, baş mapası
  const drum = addTo(root, cyl, M.black); drum.position.set(RIG.jibTack[0], RIG.jibTack[1] - 0.1, RIG.jibTack[2] - 0.03); drum.scale.set(0.055, 0.07, 0.055);
  rod(root, [0, sheerY(0.955) + 0.02, zOfS(0.955)], [0, sheerY(0.955) + 0.07, zOfS(0.955)], 0.02, M.steel);

  return { root, M, T, rudder, geo: { cyl, cyl6, box, sph }, rod, bx, tube, navLights: [M.navR, M.navG, M.navW, M.navA], sternLight: [0, sheerY(0) + 0.66, zOfS(0) + 0.02], featureAt };
}
