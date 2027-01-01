// Tekne modeli (sabit parçalar): gövde, güverte, salma, dümen, direk, sabit arma, güverte donanımı.
// Her şey prosedürel geometri; malzemeler fiziksel tabanlı (PBR) ve ışın izlemeli gölge alır.
import { golgeKur, EKIP_GLSL } from './golge.js';
import { THREE, U, uni, pick, placeBetween, smoothstep, lerp } from './lib.js';
import { loadPixels } from './assets.js';
import { RT_GLSL, RT_UNIS } from './rt.js';
import { HULL, zOfS, sOfZ, sheerY, halfBeam, keelY, setHullForm } from './hull.js';
import { PLAN, setPlan, deckY, deckRegion, featureAt } from './guverte.js';
import { buildHull, buildDeck, buildTransom, zK } from './govde.js';
import { takim, DONAT } from './donanim.js';
import * as TX from './textures.js';
export { deckY };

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

// id: tekne; k: eksen ölçekleri [en, yükseklik, boy]. Donanım yerleri güverte planından gelir (guverte.js TASARIM.don)
export function setRig(r, id = 'b76', k = [1, 1, 1]) {
  r = { mast: 10.6, cabinH: 0.36, frac: 0.86, boom: 3.30, jibFoot: 3.05, roach: 0.50, head: 0.16, baston: 0, ...(r || {}) };
  const P = setPlan(id, r.cabinH, k), D = P.don;
  // yükseklikler küpeşte hattına göredir: küpeşte hattı değişen teknede (klasik, modern) donanım güverteyle birlikte yer değiştirir
  const zMast = zOfS(0.565), footY = sheerY(0.565) + 0.0704 + r.cabinH, foot = [0, footY, zMast], top = [0, r.mast, zMast + 0.245 * (r.mast - footY) / 9.315];
  const mp = (f, o = [0, 0, 0]) => [foot[0] + (top[0] - foot[0]) * f + o[0], foot[1] + (top[1] - foot[1]) * f + o[1], foot[2] + (top[2] - foot[2]) * f + o[2]];
  // baş ıstralya: baş bodoslamaya, cıvadralı klasik teknede cıvadranın ucuna bağlanır
  const F0 = [0, sheerY(0.987) + 0.0492 + (r.baston ? 0.05 + 0.05 * r.baston : 0), -3.95 - r.baston], F1 = mp(r.frac, [0, 0, -0.07]);
  const fs = (f) => [F0[0] + (F1[0] - F0[0]) * f, F0[1] + (F1[1] - F0[1]) * f, F0[2] + (F1[2] - F0[2]) * f];
  const at = (q) => [q[0], deckY(sOfZ(q[1]), q[0]), q[1]], w = at(D.winch), c = at(D.clutch), j = at(D.jibCar), goose = mp(0.085, [0, 0, 0.075]), tz = D.trav.z;
  const travY = D.trav.y === 'gv' ? sheerY(sOfZ(tz)) + 0.0212 : deckY(sOfZ(tz), 0) + (D.trav.y === 'ck' ? 0.045 : 0.075);
  Object.assign(RIG, {
    mastFoot: foot, mastTop: top, mp, F0, F1, fs, frac: r.frac, baston: r.baston,
    goose, boomLen: r.boom,
    mainTack: mp(0.09, [0, 0, 0.07]), mainHead: mp(0.975, [0, 0, 0.055]), mainFoot: r.boom - 0.15, roach: r.roach, headW: r.head,
    jibTack: fs(0.03), jibHead: fs(0.93), jibFoot: r.jibFoot,
    travZ: tz, travY, travHalf: D.trav.h, sheetBoom: Math.min(r.boom - 0.18, Math.max(0.75, tz - goose[2] - 0.12)), vangBoom: 0.95,
    winch: w, clutch: c, jibCar: [j[0], j[1] + 0.01, j[2]], hal: D.hal, kuyruk: D.kuyruk, kuyrukZ: D.kuyrukZ === undefined ? 0.62 : D.kuyrukZ,
    mandar: at(D.vinc2 || D.winch), mandarSon: D.mandarSon || [[0.44, 0.44], [0.42, 0.95]], sarma: D.sarma || [[-0.68, 1.3, 0.02], [-0.66, 1.55, 0]],
    cockpitD: P.ckD, cockpitHW: P.ckW[0][1], taban: (z) => deckY(sOfZ(z), 0),
    rudderZ: 3.0, backstayDeck: [0, sheerY(0) + 0.06, 3.50], backstayJoin: [0, sheerY(0) + 1.19, 3.38], backAcik: D.back || 0,
  });
}
setRig(null);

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
  for (int i = 0; i < 6; i++) {
    if ((i < 2 ? uSailUp.x : i < 4 ? uSailUp.y : uSailUp.z) < 0.5) continue;
    vec3 a = uTri[3 * i], b = uTri[3 * i + 1], c = uTri[3 * i + 2], g = normalize(cross(b - a, c - a)), va = normalize(a - p), vb = normalize(b - p), vc = normalize(c - p);
    vec3 F = edgeF(va, vb) + edgeF(vb, vc) + edgeF(vc, va); float sd = dot(g, p - a); if (sd > 0.0) F = -F; float l = length(F), f = max((l * l + dot(F, n)) / (l + 1.0), 0.0) * smoothstep(0.02, 0.20, abs(sd));
    o += vec4(rtShadeBez(i < 4 ? uSailCol : uBalCol, g, sd > 0.0 ? -g : g, keyDir, keyCol, amb), 1.0) * f;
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
  for (int i = 0; i < 6; i++) {
    if ((i < 2 ? uSailUp.x : i < 4 ? uSailUp.y : uSailUp.z) < 0.5) continue;
    vec3 a = uTri[3 * i], b = uTri[3 * i + 1], c = uTri[3 * i + 2];
    float t = rayTri(p, d, a, b, c, e);
    if (t > 0.05 && t < tB) { tB = t; col = rtShadeBez(i < 4 ? uSailCol : uBalCol, normalize(cross(b - a, c - a)), d, keyDir, keyCol, amb); }
  }
  return tB < 1e8 ? vec4(col, 1.0) : vec4(0.0);
}`;
let LIGHTS_CHUNK = null;
// Güverte yükseklik haritası: kamara, kolçak, oturak, körük ve kapakların güneşte güverteye düşürdüğü gölge. Güneşe doğru birkaç adım yürünür;
// ışın haritadaki yüksekliğin altında kalırsa nokta gölgededir. Kenar yumuşaklığı engele uzaklıkla artar.
const GV_GLSL = /* glsl */`
uniform sampler2D uGvH; uniform float uGvMax;
float gvGolge(vec3 wp, vec3 L, vec2 px) {
  vec3 p = (uBoatInv * vec4(wp, 1.0)).xyz, d = mat3(uBoatInv) * L; if (d.y < 0.01) return 1.0;
  float tm = min((uGvMax - p.y) / d.y, 5.0); if (tm <= 0.0) return 1.0;
  float s = 1.0, j = fract(rtNoise(px) + uFrame * 0.61803399);
  for (int i = 0; i < 14; i++) {
    float f = (float(i) + j) / 14.0, t = 0.012 + tm * f * f; vec3 q = p + d * t; vec2 uv = vec2(q.x / 2.8 + 0.5, (q.z + 4.1) / 7.7);
    if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) break;
    s = min(s, 0.5 + (q.y - textureLod(uGvH, uv, 0.0).r + 0.010) / (0.012 + 0.05 * t)); if (s <= 0.0) return 0.0;
  }
  return smoothstep(0.0, 1.0, s);
}`;
// güvertedeki insanların gölgesi: leğenden başa uzanan kapsül; yumuşaklık uzaklıkla artar
// Parlak metal (dikme, vinç, bumba, direk) altındaki güverteyi yansıtır: aşağı giden yansıma ışını güverte yükseklik haritasında aranır, gövdenin
// içine düşerse deniz yerine güneş alan güvertenin rengi görünür. Bu olmadan paslanmaz çelik mavi boyalı gibi durur.
const YANS_GLSL = /* glsl */`
uniform vec3 uGvRenk;
vec3 guverteYansi(vec3 rad, vec3 wp, vec3 rW, float pur) {
  vec3 p = (uBoatInv * vec4(wp, 1.0)).xyz, d = normalize(mat3(uBoatInv) * rW); float k = smoothstep(0.06 + 0.40 * pur, -0.05 - 0.25 * pur, d.y); if (k <= 0.001) return rad;
  float h = 0.85, t = 0.0, ic = 0.0;
  for (int i = 0; i < 3; i++) { t = clamp((p.y - h) / max(-d.y, 0.07), 0.0, 6.0); vec3 q = p + d * t; vec2 uv = vec2(q.x / 2.8 + 0.5, (q.z + 4.1) / 7.7); h = textureLod(uGvH, uv, 0.0).r; ic = uv.x > 0.0 && uv.x < 1.0 && uv.y > 0.0 && uv.y < 1.0 && h > -0.4 ? 1.0 : 0.0; if (ic < 0.5) h = 0.75; }
  k *= ic * smoothstep(6.0, 3.0, t); return mix(rad, uGvRenk * (uSkyAmb * 0.9 + uKeyColor * (0.24 * max(uKeyDir.y, 0.0))), k);
}`;
const KISI_GLSL = /* glsl */`
uniform vec4 uKisiA[4]; uniform vec3 uKisiB[4];
float kisiGolge(vec3 p, vec3 L) {
  float s = 1.0;
  for (int i = 0; i < 4; i++) {
    vec4 A = uKisiA[i]; if (A.w < 0.01) continue; vec3 ba = uKisiB[i] - A.xyz, oa = p - A.xyz; float oad = dot(L, oa), dba = dot(L, ba), bb = dot(ba, ba), oab = dot(oa, ba);
    vec2 h = vec2(-oad * bb + dba * oab, oab - oad * dba) / max(bb - dba * dba, 1e-4); h.x = max(h.x, 1e-3); h.y = clamp(h.y, 0.0, 1.0); float d = length(A.xyz + ba * h.y - p - L * h.x) - A.w;
    s = min(s, clamp(0.5 + d / (0.05 + 0.10 * h.x), 0.0, 1.0));
  }
  return s * s * (3.0 - 2.0 * s);
}`;
const GX = 192, GZ = 528, gvY = new Float32Array(GX * GZ);
function haritaKur() {
  golgeKur(); if (U.uGvH) return; uni('uKisiA', Array.from({ length: 4 }, () => new THREE.Vector4())); uni('uKisiB', Array.from({ length: 4 }, () => new THREE.Vector3())); const t = new THREE.DataTexture(new Uint16Array(GX * GZ * 2), GX, GZ, THREE.RGFormat, THREE.HalfFloatType); t.minFilter = t.magFilter = THREE.LinearFilter; t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; t.needsUpdate = true; uni('uGvH', t); uni('uGvMax', 1.4); uni('uGvRenk', new THREE.Vector3(0.72, 0.70, 0.64)); uni('uIsik', isikBos()); uni('uIsikK', new THREE.Vector4(1, 1, 1, 0));
}
function haritaCiz(root, M) {
  for (let j = 0; j < GZ; j++) { const z = (j + 0.5) / GZ * 7.7 - 4.1, q = sOfZ(z), b = q > 0.001 && q < 0.999 ? halfBeam(q) : 0; for (let i = 0; i < GX; i++) { const x = ((i + 0.5) / GX - 0.5) * 2.8; gvY[j * GX + i] = Math.abs(x) < b ? deckY(q, x) : -1; } }
  const kat = new Set([M.gel, M.black, M.wood, M.bez, M.renk, M.renk2, M.mavi, M.boyali, M.glass, M.bronz, M.gunes]), a = new THREE.Vector3(), V = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
  for (const m of root.children) {
    if (!m.isMesh || m.isInstancedMesh || !kat.has(m.material) || m.userData.yuksek || m.name === 'direk') continue; m.updateMatrix(); const P = m.geometry.attributes.position, I = m.geometry.index, n = I ? I.count : P.count;
    for (let k = 0; k < n; k += 3) {
      for (let c = 0; c < 3; c++) { a.fromBufferAttribute(P, I ? I.getX(k + c) : k + c).applyMatrix4(m.matrix); V[c][0] = (a.x / 2.8 + 0.5) * GX - 0.5; V[c][1] = (a.z + 4.1) / 7.7 * GZ - 0.5; V[c][2] = a.y; }
      const [A, B, C] = V, x0 = Math.max(0, Math.floor(Math.min(A[0], B[0], C[0]))), x1 = Math.min(GX - 1, Math.ceil(Math.max(A[0], B[0], C[0]))), z0 = Math.max(0, Math.floor(Math.min(A[1], B[1], C[1]))), z1 = Math.min(GZ - 1, Math.ceil(Math.max(A[1], B[1], C[1]))), D = (B[1] - C[1]) * (A[0] - C[0]) + (C[0] - B[0]) * (A[1] - C[1]);
      if (x1 < x0 || z1 < z0) continue;
      if (Math.abs(D) < 0.4) { for (const q of V) { const i = Math.round(q[0]), j = Math.round(q[1]); if (i >= 0 && j >= 0 && i < GX && j < GZ) { const o = j * GX + i; if (gvY[o] > -0.9 && q[2] > gvY[o] && q[2] < gvY[o] + 1.1) gvY[o] = q[2]; } } continue; }
      for (let j = z0; j <= z1; j++) for (let i = x0; i <= x1; i++) { const u = ((B[1] - C[1]) * (i - C[0]) + (C[0] - B[0]) * (j - C[1])) / D, v = ((C[1] - A[1]) * (i - C[0]) + (A[0] - C[0]) * (j - C[1])) / D, w = 1 - u - v; if (u < -0.05 || v < -0.05 || w < -0.05) continue; const y = u * A[2] + v * B[2] + w * C[2], o = j * GX + i; if (gvY[o] > -0.9 && y > gvY[o] && y < gvY[o] + 1.1) gvY[o] = y; }
    }
  }
  let mx = 0; const D = U.uGvH.value.image.data, h = THREE.DataUtils.toHalfFloat; const tx = 0.0146, YN = []; for (let a = 0; a < 10; a++) for (const r of [1.6, 4, 9]) YN.push([Math.round(Math.cos(a * 0.628 + r) * r), Math.round(Math.sin(a * 0.628 + r) * r)]);
  for (let i = 0; i < gvY.length; i++) { D[i * 2] = h(gvY[i]); if (gvY[i] > mx) mx = gvY[i]; let v = 1; if (gvY[i] > -0.9) { const x = i % GX, y = (i / GX) | 0, y0 = gvY[i]; let s = 0; for (let a = 0; a < 30; a += 3) { let m = 0; for (let b = 0; b < 3; b++) { const o = YN[a + b], X = x + o[0], Z = y + o[1]; if (X < 0 || Z < 0 || X >= GX || Z >= GZ) continue; const f = (gvY[Z * GX + X] - y0 - 0.004) / (Math.hypot(o[0], o[1]) * tx); if (f > m) m = f; } s += m * m / (1 + m * m); } v = 1 - s / 10; } D[i * 2 + 1] = h(v); } U.uGvH.value.needsUpdate = true; U.uGvMax.value = mx + 0.02;
}


// --- ışık hacmi: her noktanın göğü ve denizi ne kadar gördüğü ---
// Bilgisayarda ışın izleyerek hesaplandı (assets/isik_*.webp): teknenin çevresindeki 48×32×128 hücrenin her birinden 192 ışın atıldı, tekneye çarpmadan
// çıkanların ortalaması ve yönü saklandı. Gök ışığı ancak açıklık kadar girer; kapalı yönlerden onun yerine teknenin kendi yüzeylerinden
// sekmiş ışık gelir (tik güverte sıcak, beyaz kamara açık yansıtır). Yansıma da kapalı yönde göğü değil tekneyi görür.
function isikBos() { const t = new THREE.Data3DTexture(new Uint8Array([255, 128, 128, 128]), 1, 1, 1); t.format = THREE.RGBAFormat; t.type = THREE.UnsignedByteType; t.minFilter = t.magFilter = THREE.LinearFilter; t.unpackAlignment = 1; t.needsUpdate = true; return t; }
const isikD = new Map(); let isikId = '';
async function isikYukle(id, k) {
  isikId = id; U.uIsikK.value.w = 0;
  try {
    if (!isikD.has(id)) {
      const { d } = await loadPixels('isik_' + id + '.webp'), NX = 48, NY = 32, NZ = 128, D = new Uint8Array(NX * NY * NZ * 4);
      for (let c = 0; c < 4; c++) for (let y = 0; y < NY; y++) { const X = (c & 1) * 512 + (y & 3) * 128, Y = (c >> 1) * 384 + (y >> 2) * 48; for (let x = 0; x < NX; x++) for (let z = 0; z < NZ; z++) D[((z * NY + y) * NX + x) * 4 + c] = d[((Y + x) * 1024 + X + z) * 4]; }
      const t = new THREE.Data3DTexture(D, NX, NY, NZ); t.format = THREE.RGBAFormat; t.type = THREE.UnsignedByteType; t.minFilter = t.magFilter = THREE.LinearFilter; t.wrapS = t.wrapT = t.wrapR = THREE.ClampToEdgeWrapping; t.needsUpdate = true; isikD.set(id, t);
    }
    if (isikId === id) { U.uIsik.value = isikD.get(id); U.uIsikK.value.set(k[0], k[1], k[2], 1); }
  } catch (e) { /* dosya gelmezse açık hava sayılır */ }
}
const ISIK_GLSL = /* glsl */`
uniform highp sampler3D uIsik; uniform vec4 uIsikK;
vec4 isikOku(vec3 wp, vec3 n) {
  if (uIsikK.w < 0.5) return vec4(1.0, 0.0, 0.0, 0.0);
  vec3 p = (uBoatInv * vec4(wp + n * (0.034 * uIsikK.z), 1.0)).xyz, q = vec3(p.x / 2.8 + 0.5, (p.y + 0.16) / 1.76, (p.z + 4.1) / 7.7);
  float d = max(smoothstep(1.25, 1.60, p.y), smoothstep(0.0, 0.3, max(abs(p.x) - 1.4, max(p.z - 3.6, -4.1 - p.z)))); if (d >= 1.0) return vec4(1.0, 0.0, 0.0, 0.0);
  vec4 s = textureLod(uIsik, clamp(q, 0.0, 1.0), 0.0); s.yzw = (s.yzw - 0.50196) * 3.0; return mix(s, vec4(1.0, 0.0, 0.0, 0.0), d);
}
vec3 isikYon(vec3 d) { return (mat3(uBoatInv) * d) * uIsikK.xyz; }`;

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
      Object.assign(sh.uniforms, pick(...RT_UNIS, 'uKeyDir', 'uKeyColor', 'uSkyAmb', 'uTime', 'uPTOn', 'uNoiseTex')); if (o.gv) Object.assign(sh.uniforms, pick('uGvH', 'uGvMax', 'uEGt', 'uEGm', 'uEGon')); if (o.gv === true) Object.assign(sh.uniforms, pick('uKisiA', 'uKisiB'));
      vs = vs.replace('#include <common>', '#include <common>\nvarying vec3 vRTWorld;')
        .replace('#include <project_vertex>', '#include <project_vertex>\n  vRTWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;');
      fs = fs.replace('#include <common>', `#include <common>
varying vec3 vRTWorld;
uniform vec3 uKeyDir, uKeyColor, uSkyAmb; uniform float uTime; uniform sampler2D uNoiseTex;
${RT_GLSL}${PT_GLSL}${o.gv ? GV_GLSL + EKIP_GLSL : ''}${o.gv === true ? KISI_GLSL : ''}`)
        .replace('#include <lights_fragment_begin>', `float rtVis = rtShadow(vRTWorld + uKeyDir * 0.035, uKeyDir, gl_FragCoord.xy, ${o.shadowMask | 0});\n${o.gv ? 'if (uRTOn > 0.5 && rtVis > 0.004) rtVis *= gvGolge(vRTWorld + (vec4(normal, 0.0) * viewMatrix).xyz * 0.03, uKeyDir, gl_FragCoord.xy)' + (o.gv === true ? ' * (uEGon > 0.5 ? ekipGolge(vRTWorld, (vec4(normal, 0.0) * viewMatrix).xyz) : kisiGolge(vRTWorld, uKeyDir))' : ' * (uEGon > 0.5 ? ekipGolge(vRTWorld, (vec4(normal, 0.0) * viewMatrix).xyz) : 1.0)') + ';\n' : ''}${LIGHTS_CHUNK}`);
      Object.assign(sh.uniforms, pick('uIsik', 'uIsikK', 'uGvRenk'));
      fs = fs.replace('void main() {', ISIK_GLSL + (o.met ? '' : '\nuniform vec3 uGvRenk;') + '\nvoid main() {').replace('#include <lights_fragment_maps>', `#include <lights_fragment_maps>
  { vec3 iN = normalize((vec4(normal, 0.0) * viewMatrix).xyz); vec4 iS = isikOku(vRTWorld, iN); float iV = clamp(iS.x + 0.6667 * dot(iS.yzw, isikYon(iN)), 0.0, 1.0);
    vec3 iR = uGvRenk * (uSkyAmb * (0.9 * clamp(iS.x + 0.6667 * iS.z, 0.0, 1.0)) + uKeyColor * (0.24 * max(uKeyDir.y, 0.0) * mix(0.30, 1.0, rtVis) * smoothstep(0.10, 0.80, iS.x + dot(iS.yzw, isikYon(uKeyDir)))));
    ${o.gv ? 'vec3 iB = (uBoatInv * vec4(vRTWorld, 1.0)).xyz; vec2 iH = textureLod(uGvH, vec2(iB.x / 2.8 + 0.5, (iB.z + 4.1) / 7.7), 0.0).rg; iV *= mix(1.0, iH.y, smoothstep(0.040, 0.010, abs(iB.y - iH.x)) * smoothstep(0.2, 0.7, iN.y));' : ''}
    iblIrradiance = iblIrradiance * iV + iR * (PI * (1.0 - iV));
    float iO = smoothstep(0.05, 0.50, iS.x + dot(iS.yzw, isikYon(reflect(normalize(vRTWorld - cameraPosition), iN)))); radiance = mix(iR, radiance, iO);
    #ifdef USE_CLEARCOAT
    clearcoatRadiance = mix(iR, clearcoatRadiance, iO);
    #endif
  }`);
      if (o.met) { sh.uniforms.uGvRenk = U.uGvRenk; if (!o.gv) sh.uniforms.uGvH = U.uGvH; fs = fs.replace('uniform vec3 uKeyDir, uKeyColor, uSkyAmb;', 'uniform vec3 uKeyDir, uKeyColor, uSkyAmb;' + (o.gv ? '' : ' uniform sampler2D uGvH;')).replace('void main() {', YANS_GLSL + '\nvoid main() {').replace('#include <lights_fragment_maps>', '#include <lights_fragment_maps>\n  radiance = guverteYansi(radiance, vRTWorld, reflect(normalize(vRTWorld - cameraPosition), normalize((vec4(normal, 0.0) * viewMatrix).xyz)), roughnessFactor);'); }
      let extra = '';
      if (o.sail) extra += `
  #if NUM_DIR_LIGHTS > 0
  { float back = max(dot(-geometryNormal, directionalLights[0].direction), 0.0);
    reflectedLight.directDiffuse += directionalLights[0].color * rtVis * back * ${(o.sail === true ? 0.34 : o.sail).toFixed(2)} * BRDF_Lambert(material.diffuseColor); }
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
    // dalganın sırtları ışığı ince, kıvrılan çizgilere toplar; iki ağ üst üste kayar, kesiştikleri yer parlar
    vec2 cu = vec2(blh.z * 0.155 + blh.x * 0.06, blh.y * 0.42); cu += (texture2D(uNoiseTex, cu * 0.5 + uTime * 0.006).rg - 0.5) * 0.16;
    float c1 = 1.0 - abs(2.0 * texture2D(uNoiseTex, cu + uTime * vec2(0.013, -0.026)).b - 1.0), c2 = 1.0 - abs(2.0 * texture2D(uNoiseTex, cu * 1.45 + vec2(0.37, 0.11) + uTime * vec2(-0.016, -0.021)).g - 1.0);
    float ca = (pow(c1, 11.0) + 0.8 * pow(c2, 13.0)) * 0.9 + 3.2 * pow(c1 * c2, 7.0);
    float band = smoothstep(0.75, 0.02, blh.y) * smoothstep(-0.5, 0.0, blh.y);
    totalEmissiveRadiance += uKeyColor * diffuseColor.rgb * ca * band * 0.05 * max(uKeyDir.y, 0.0); }`);
      }
    }
    // tül: saydam pencere bezi ve siper camı. Ardındaki görünür, sıyırarak bakınca yansıtır; güneşin parıltısı örtüsünden bağımsız eklenir
    if (o.tul) fs = fs.replace('#include <opaque_fragment>', `#include <opaque_fragment>\n  { float kr = pow(1.0 - clamp(abs(dot(normal, normalize(vViewPosition))), 0.0, 1.0), 4.0), op = ${o.tul.toFixed(2)} + 0.50 * kr; gl_FragColor = vec4(gl_FragColor.rgb * op + reflectedLight.directSpecular * (1.0 - op), op); }`);
    else fs = fs.replace('#include <opaque_fragment>', `#include <opaque_fragment>\n  gl_FragColor.a = ${mask.toFixed(1)};`);
    sh.vertexShader = vs; sh.fragmentShader = fs;
  };
  if (o.tul) Object.assign(mat, { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor });
  return mat;
}

function addTo(parent, geo, mat, name) { const m = new THREE.Mesh(geo, mat); if (name) m.name = name; parent.add(m); return m; }
const V3 = (a) => new THREE.Vector3(a[0], a[1], a[2]);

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

const SAIL_TINT = { beyaz: [0xffffff, 0.22], krem: [0xf1e6c9, 0.18], gri: [0x9a9fa6, 0.10], siyah: [0x3a3d42, 0.04], kizil: [0xa8553a, 0.10] };      // bez rengi, ışık geçirgenliği (ışın izlemede)
const hexV = (hex, v) => { const c = new THREE.Color(hex); return v.set(c.r, c.g, c.b); };
const srgbV = (hex, v, k) => { const n = parseInt(hex.slice(1), 16); return v.set((n >> 16 & 255) / 255 * k, (n >> 8 & 255) / 255 * k, (n & 255) / 255 * k); };

// d: boats.js derive çıktısı (ölçek, gövde formu, arma, görünüm). prev: önceki model; malzemeleri ve değişmeyen dokuları yeniden kullanılır.
export function createBoatModel(renderer, d, prev) {
  const spec = d.spec, look = spec.look, [kx, ky, kz] = d.k, G = look.govde || {}, DN = () => PLAN.don;
  setHullForm(d.form); setRig(d.rig, spec.id, d.k);
  const aniso = Math.min(8, renderer.capabilities.getMaxAnisotropy()), cift = THREE.DoubleSide;
  uni('uPixAngle', 0.001); uni('uPTOn', 1); uni('uWet', new THREE.Vector2()); haritaKur();
  isikYukle(spec.id, d.k); const root = new THREE.Group(); root.name = 'tekne'; root.scale.set(kx, ky, kz);
  const std = (p) => new THREE.MeshStandardMaterial(p), phys = (p) => new THREE.MeshPhysicalMaterial(p);
  let T, M;
  const yelken = look.yelken || null;
  if (prev) {
    T = prev.T; M = prev.M;
    for (const t of [T.hull.map, T.hull.rough, T.hull.normal, T.deck.map, T.deck.normal, T.deck.rough, T.ayna, T.sailMain.map, T.sailMain.normal, T.sailMainB.map, T.sailJib.map, T.sailJib.normal]) t.dispose();
  } else {
    T = { wood: TX.makeWoodTex(), ropeW: TX.makeRopeTex(null), ropeBlue: TX.makeRopeTex('#1d3f8a'), ropeRed: TX.makeRopeTex('#b3202a'), ropeGreen: TX.makeRopeTex('#1c8a4c'), ropeBlack: TX.makeRopeTex('#16181c'), flag: TX.makeFlagTex(), inst: TX.makeInstrumentTex(), pano: TX.makePanoTex(), pusula: TX.makePusulaTex(), gunes: TX.makeSolarTex() };
  }
  T.hull = TX.makeHullTex(spec.ad, look); T.ayna = TX.makeTransomTex(spec.ad, look); T.sailMain = TX.makeSailTex('main', false, yelken); T.sailMainB = TX.makeSailTex('main', true, yelken); T.sailJib = TX.makeSailTex('jib', false, yelken); T.hull.map.anisotropy = aniso;
  if (!prev) {
    T.deck = { map: null, normal: null, rough: null };
    M = {
      // borda: pürüzlülük haritası jelkotta 0,28 verir (çizik ve sürtünme yerleri mat); cila katının pürüzlülüğü aynı haritanın dörtte biri.
      // Normal haritası kalıp izini ve çizikleri taşır: yansıma gerçek bordadaki gibi hafifçe dalgalanır.
      hull: patchMaterial(phys({ map: T.hull.map, roughnessMap: T.hull.rough, roughness: 1, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.25, clearcoatRoughnessMap: T.hull.rough, normalMap: T.hull.normal, clearcoatNormalMap: T.hull.normal, normalScale: new THREE.Vector2(0.32, 0.32), clearcoatNormalScale: new THREE.Vector2(0.32, 0.32) }), { rt: true, shadowMask: 7, hull: true, pt: true }),
      deck: patchMaterial(std({ map: T.deck.map, normalMap: T.deck.normal, roughnessMap: T.deck.rough, roughness: 1, metalness: 0, normalScale: new THREE.Vector2(0.8, 0.8) }), { rt: true, gv: true, shadowMask: 7, pt: true, deck: true }),
      gel: patchMaterial(phys({ color: 0xe2e1db, roughness: 0.34, clearcoat: 0.7, clearcoatRoughness: 0.12, side: cift }), { rt: true, gv: true, shadowMask: 7, pt: true, deck: true }),
      keel: patchMaterial(std({ color: 0x6d1c1c, roughness: 0.85 }), { rt: true, shadowMask: 0 }),
      alu: patchMaterial(std({ color: 0xc6c9cd, roughness: 0.50, metalness: 0.62 }), { rt: true, shadowMask: 3, met: true }),
      steel: patchMaterial(std({ color: 0xd8dade, roughness: 0.16, metalness: 1, side: cift }), { rt: true, gv: true, shadowMask: 7, met: true }),
      wire: patchMaterial(std({ color: 0x9aa0a8, roughness: 0.3, metalness: 1 }), { thin: 0.004 }),
      black: patchMaterial(std({ color: 0x15171a, roughness: 0.55 }), { rt: true, gv: true, shadowMask: 7 }),
      demir: patchMaterial(std({ color: 0x74787b, roughness: 0.58, metalness: 0.55, side: cift }), { rt: true, gv: true, shadowMask: 7 }),      // galvanizli demir
      wood: patchMaterial(phys({ side: cift, map: T.wood.map, normalMap: T.wood.normal, roughness: 0.42, clearcoat: 0.9, clearcoatRoughness: 0.12, normalScale: new THREE.Vector2(0.4, 0.4) }), { rt: true, gv: true, shadowMask: 7 }),
      glass: patchMaterial(phys({ color: 0x16222e, roughness: 0.05, metalness: 0.35, clearcoat: 1, emissive: 0xffb45e, emissiveIntensity: 0 }), { rt: true, gv: true, shadowMask: 7 }),
      rubber: patchMaterial(std({ color: 0x1b1d20, roughness: 0.8 }), {}),
      orange: patchMaterial(std({ color: 0xe85a12, roughness: 0.6 }), { rt: true, gv: true, shadowMask: 7 }),
      sailMain: patchMaterial(std({ map: T.sailMain.map, normalMap: T.sailMain.normal, roughness: 0.78, metalness: 0, side: THREE.FrontSide, normalScale: new THREE.Vector2(0.5, 0.5) }), { rt: true, shadowMask: 2, sail: true }),
      sailMainB: patchMaterial(std({ map: T.sailMainB.map, normalMap: T.sailMain.normal, roughness: 0.78, metalness: 0, side: THREE.BackSide, normalScale: new THREE.Vector2(0.5, 0.5) }), { rt: true, shadowMask: 2, sail: true }),
      sailJib: patchMaterial(std({ map: T.sailJib.map, normalMap: T.sailJib.normal, roughness: 0.78, metalness: 0, side: THREE.DoubleSide, normalScale: new THREE.Vector2(0.5, 0.5) }), { rt: true, shadowMask: 5, sail: true }),
      sailRoll: patchMaterial(std({ color: 0x1a2c4e, roughness: 0.8 }), { rt: true, shadowMask: 1 }),
      sailBag: patchMaterial(std({ color: 0xe6e2d6, roughness: 0.85 }), { rt: true, shadowMask: 6 }),
      flag: patchMaterial(std({ map: T.flag, roughness: 0.8, side: THREE.DoubleSide }), {}),
      inst: patchMaterial(std({ color: 0x000000, roughness: 0.3, emissive: 0xffffff, emissiveMap: T.inst.tex, emissiveIntensity: 1.2 }), {}),
      pano: patchMaterial(std({ map: T.pano.tex, roughness: 0.32, metalness: 0, emissive: 0xff8a3c, emissiveMap: T.pano.tex, emissiveIntensity: 0 }), { rt: true, gv: true, shadowMask: 7 }),
      pusula: patchMaterial(std({ map: T.pusula, roughness: 0.55, metalness: 0, emissive: 0xff3a22, emissiveMap: T.pusula, emissiveIntensity: 0 }), { rt: true, shadowMask: 7 }),
      kubbe: patchMaterial(std({ color: 0x20262b, roughness: 0.04, metalness: 0, side: cift }), { rt: true, shadowMask: 7, tul: 0.06 }),
      navR: patchMaterial(std({ color: 0x200000, emissive: 0xff1a10, emissiveIntensity: 0 }), {}),
      navG: patchMaterial(std({ color: 0x002008, emissive: 0x10ff50, emissiveIntensity: 0 }), {}),
      navW: patchMaterial(std({ color: 0x202020, emissive: 0xfff2d8, emissiveIntensity: 0 }), {}),
      navA: patchMaterial(std({ color: 0x202020, emissive: 0xfff2d8, emissiveIntensity: 0 }), {}),      // direk tepesi demir feneri
    };
    // tekneye özgü donatım malzemeleri: renkleri her teknede yeniden verilir
    Object.assign(M, {
      ayna: patchMaterial(phys({ map: T.ayna, roughness: 0.30, clearcoat: 1, clearcoatRoughness: 0.08 }), { rt: true, shadowMask: 7, hull: true }),
      bronz: patchMaterial(std({ color: 0x9c6d34, roughness: 0.38, metalness: 1, side: cift }), { rt: true, shadowMask: 7, gv: true, met: true }),
      bez: patchMaterial(std({ color: 0x2b3f5c, roughness: 0.93, side: cift }), { rt: true, shadowMask: 7, pt: true, gv: true }),
      saydam: patchMaterial(std({ color: 0x8fa3ab, roughness: 0.06, metalness: 0.2, side: cift }), { rt: true, shadowMask: 7, tul: 0.20 }),
      gunes: patchMaterial(phys({ map: T.gunes, roughness: 0.22, metalness: 0.15, clearcoat: 1, clearcoatRoughness: 0.04 }), { rt: true, shadowMask: 7 }),
      deri: patchMaterial(std({ color: 0x2c2622, roughness: 0.78 }), { rt: true, shadowMask: 7 }),
      renk: patchMaterial(std({ color: 0x2c3a4c, roughness: 0.42, side: cift }), { rt: true, shadowMask: 7, gv: true }), renk2: patchMaterial(std({ color: 0xd9a514, roughness: 0.55, side: cift }), { rt: true, shadowMask: 7, gv: true }), mavi: patchMaterial(std({ color: 0x1f4f9a, roughness: 0.55 }), { rt: true, shadowMask: 7, gv: true }),
      boyali: patchMaterial(std({ color: 0xb4b8bb, roughness: 0.46, metalness: 0.75, side: cift }), { rt: true, shadowMask: 7, gv: true, met: true }),
      canta: patchMaterial(std({ color: 0x1a2c4e, roughness: 0.9, side: cift }), { rt: true, shadowMask: 6 }),
      lastikGri: patchMaterial(std({ color: 0x8f969b, roughness: 0.72 }), { rt: true, shadowMask: 7 }),
    });
    const ropeMat = (tex, color, r) => patchMaterial(std({ map: tex.map, normalMap: tex.normal, color, roughness: 0.9, metalness: 0 }), { thin: r });
    // eğitimde gösterilen halat: turuncu parlar (şiddeti main.js nabız gibi oynatır)
    M.ropeHL = patchMaterial(std({ color: 0x3a1a06, emissive: 0xff6a2a, emissiveIntensity: 3, roughness: 0.9, metalness: 0 }), { thin: 0.02 });
    M.rope = { mainP: ropeMat(T.ropeBlue, 0xffc4bc, 0.006), mainS: ropeMat(T.ropeBlue, 0xbdf0ca, 0.006), jibP: ropeMat(T.ropeRed, 0xffffff, 0.006), jibS: ropeMat(T.ropeGreen, 0xffffff, 0.006), balP: ropeMat(T.ropeRed, 0xffd9a8, 0.006), balS: ropeMat(T.ropeGreen, 0xffe2a0, 0.006), halyard: ropeMat(T.ropeRed, 0xf4f0e4, 0.005),
      furl: ropeMat(T.ropeW, 0x4a78c8, 0.004), reef1: ropeMat(T.ropeGreen, 0xe8f0e0, 0.004), reef2: ropeMat(T.ropeW, 0xe0c040, 0.004), vang: ropeMat(T.ropeBlack, 0xffffff, 0.005),
      back: ropeMat(T.ropeBlack, 0xdcdcdc, 0.005), plain: ropeMat(T.ropeW, 0xe8e2d0, 0.007), trav: ropeMat(T.ropeW, 0xd03838, 0.004) };

  }
  { const bagla = (m, o) => { Object.assign(m, o); delete m.userData.base; m.needsUpdate = true; };      // özellik anahtarlarının (main.js applyFeatures) sakladığı eski dokular unutulur
    bagla(M.hull, { map: T.hull.map, roughnessMap: T.hull.rough, clearcoatRoughnessMap: T.hull.rough, normalMap: T.hull.normal, clearcoatNormalMap: T.hull.normal }); bagla(M.ayna, { map: T.ayna });
    bagla(M.sailMain, { map: T.sailMain.map, normalMap: T.sailMain.normal }); bagla(M.sailMainB, { map: T.sailMainB.map, normalMap: T.sailMain.normal }); bagla(M.sailJib, { map: T.sailJib.map, normalMap: T.sailJib.normal });
    const mt = look.boya || {}; M.hull.clearcoat = M.ayna.clearcoat = mt.metal ? 0.12 : mt.mat ? 0.25 : 1; M.hull.metalness = M.ayna.metalness = mt.metal ? 0.55 : 0; M.ayna.roughness = mt.metal ? 0.46 : 0.30; }
  // tekneye göre renkler: zehirli boya, yelken bezi, flok kılıfı; ışın izleme de aynı renkleri kullanır
  const tint = SAIL_TINT[look.sail] || SAIL_TINT.beyaz, D2 = look.don || {};
  M.keel.color.set(look.foul).multiplyScalar(0.9); M.sailRoll.color.set(look.cover || '#1a2c4e'); M.sailBag.color.set(D2.toplu || '#e6e2d6'); M.canta.color.set(D2.canta || '#1a2c4e');
  M.gel.color.set(D2.gel || '#e2e1db'); M.bez.color.set(D2.bez || '#2b3f5c'); M.renk.color.set(D2.renk || '#2c3a4c'); M.renk2.color.set(D2.renk2 || '#d9a514'); { const w = new THREE.Color(D2.ahsap || '#ffffff'); M.wood.color.copy(w); }
  // direk, bumba, gurcata: eloksallı alüminyum, karbon, boyalı ya da cilalı ahşap
  { const mm = { alu: [0xc6c9cd, 0.62, 0.50], karbon: [0x1d1e21, 0.25, 0.32], boyali: [0xe9e4d6, 0, 0.42], ahsap: [0xc6c9cd, 0.62, 0.50] }[look.mast || 'alu']; M.alu.color.setHex(mm[0]); M.alu.metalness = mm[1]; M.alu.roughness = mm[2]; delete M.alu.userData.base; }
  M.direk = look.mast === 'ahsap' ? M.wood : M.alu; const HRD = look.hirdavat === 'bronz' ? M.bronz : M.steel;
  { const c = new THREE.Color(tint[0]); U.uSailCol.value.set(0.86 * c.r, 0.85 * c.g, 0.80 * c.b); U.uSailTrans.value = tint[1]; hexV(look.hull, U.uHullCol.value); srgbV(look.foul, U.uFoulCol.value, 0.63); U.uBoatK.value = kz; }
  // insan boyundaki parçalar tekneyle büyümez: gerçek ölçü (m) -> model ölçüsü
  const rx = (m) => m / kx, ry = (m) => m / ky, rz = (m) => m / kz;

  const cyl = new THREE.CylinderGeometry(1, 1, 1, 10, 1), cyl6 = new THREE.CylinderGeometry(1, 1, 1, 6, 1), box = new THREE.BoxGeometry(1, 1, 1), sph = new THREE.SphereGeometry(1, 14, 10);
  const vincGeo = new THREE.LatheGeometry([[0.0, 0.0], [0.066, 0.0], [0.066, 0.018], [0.050, 0.032], [0.043, 0.055], [0.043, 0.078], [0.055, 0.096], [0.061, 0.104], [0.061, 0.120], [0.034, 0.126], [0.0, 0.126]].map((p) => new THREE.Vector2(p[0], p[1])), 20);
  const rod = (parent, a, b, r, mat, geo = cyl) => { const m = new THREE.Mesh(geo, mat); placeBetween(m, a[0], a[1], a[2], b[0], b[1], b[2], r); parent.add(m); return m; };
  const bx = (parent, c, sz, mat) => { const m = new THREE.Mesh(box, mat); m.position.set(c[0], c[1], c[2]); m.scale.set(sz[0], sz[1], sz[2]); parent.add(m); return m; };
  const tube = (parent, pts, r, mat, seg = 24) => { const g = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(V3)), seg, r, 7, false); return addTo(parent, g, mat); };
  const wheels = [], pusulalar = [], ctx = { root, M, spec, look, d, kx, ky, kz, RIG, geo: { cyl, cyl6, box, sph }, vincGeo, wheels, pusulalar }, P = takim(ctx), N = P.N;

  // gövde, kıç aynası, güverte
  addTo(root, buildHull(G), M.hull, 'govde'); addTo(root, buildTransom(G), M.ayna, 'ayna');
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

  // küpeşte: ahşap çıta, delikli alüminyum ray, ince lastik; parampetli teknede donatım kurar
  { const tip = look.kupeste || 'ahsap', mat = tip === 'ahsap' ? M.wood : tip === 'lastik' ? M.black : M.alu;
    if (tip !== 'yok') for (const sg of [1, -1]) {
      const pts = [], s1 = 0.992; for (let q = 0.004; q <= s1; q += 0.031) pts.push([sg * (halfBeam(q) - 0.012), sheerY(q) + (tip === 'lastik' ? 0.008 : 0.018), zOfS(q)]);
      if (tip === 'alu') { P.tahta(pts.map((q) => [q[0] - sg * 0.012, q[1] - 0.012, q[2]]), 0.050, 0.007, mat); P.boru(pts.map((q) => [q[0], q[1] - 0.012, q[2]]), rx(0.013), mat, 80, false, 5); }
      else { pts.push([0, sheerY(0.9995) + (tip === 'lastik' ? 0.008 : 0.022), zOfS(0.9995)]); P.boru(pts, tip === 'ahsap' ? 0.022 : rx(0.018), mat, 80, false, 6); }
    } }
  for (const q of look.citalar || []) P.citalar(q.d, rx(q.r || 0.016), { ahsap: M.wood, siyah: M.black, celik: M.steel, renk: M.renk }[q.m || 'ahsap'], q.s0, q.s1);

  // dümen: pala + yeke + yeke uzatması (aynı mil etrafında döner)
  const asma = look.rud === 'asma', zAsma = zK(0, 0.3) + rz(0.07), rudder = new THREE.Group(); if (look.dumenZ) RIG.rudderZ = look.dumenZ; rudder.position.set(0, 0, asma ? zAsma : RIG.rudderZ); root.add(rudder);
  const rudSpan = Math.min(1.12, Math.max(0.45, spec.sc / ky * 0.72)), rudders = [rudder], sD = sOfZ(RIG.rudderZ), yT0 = asma ? sheerY(0) + ry(0.10) : Math.max(deckY(sD, 0) + 0.24, sheerY(sD) - 0.02);          // dümen palası salmadan sığ kalır
  if (asma) {
    // kıç aynasına asılı dümen: menteşeler, üst yanak, suya inen pala
    const pm = look.palaM === 'ahsap' ? M.wood : M.gel, b = addTo(rudder, foilGeo(0.40, 0.25, rudSpan + 0.12, 0.10, 0.06), pm, 'dumen'); b.position.set(0, 0.12, 0.10); bx(rudder, [0, (0.10 + yT0) / 2, 0.06], [rx(0.055), yT0 - 0.08, rz(0.26)], pm); for (const y of [0.22, yT0 - 0.12]) rod(rudder, [0, y - ry(0.03), -rz(0.035)], [0, y + ry(0.03), -rz(0.035)], rx(0.028), HRD);
  } else if (look.rud === 2) {
    // çift dümen: geniş kıçlı teknede yatınca rüzgâraltındaki pala suda kalır. Palalar dışa yatıktır, her biri kendi mili etrafında döner.
    const xr = Math.min(0.62, halfBeam(sOfZ(RIG.rudderZ)) * 0.52);
    for (const sg of [1, -1]) {
      const tilt = new THREE.Group(); tilt.position.set(sg * xr, 0.02, RIG.rudderZ - 0.12); tilt.rotation.z = sg * 0.24; root.add(tilt);
      const turn = new THREE.Group(); tilt.add(turn);
      const b = addTo(turn, foilGeo(0.34, 0.20, rudSpan * 0.92, 0.10, 0.05), M.keel, 'dumen'); b.position.set(0, -0.03, 0.02);
      rudders.push(turn);
    }
    rudders.shift();
  } else {
    const blade = addTo(rudder, foilGeo(0.36, 0.24, rudSpan, 0.10, 0.05), M.keel, 'dumen')      /* zehirli boyalı: kıç dalga çukurunda su üstünde görünür */; blade.position.set(0, -0.03, 0.02);
    if (look.steer === 'yeke') rod(rudder, [0, -0.03, 0], [0, yT0, 0], rx(0.022), HRD);
  }
  // skeg: dümenin önündeki sabit yüzgeç (klasik ve açık deniz teknelerinde dümeni korur)
  if (look.skeg) { const sk = addTo(root, foilGeo(0.62, 0.30, rudSpan * 0.82, 0.10, 0.30), M.keel, 'skeg'); sk.position.set(0, -0.02, (asma ? zAsma + 0.05 : RIG.rudderZ) - 0.40); }
  let yeke = null;
  if (look.steer === 'yeke') {
    const L = look.yekeBoy || 1.15, y = yT0; yeke = { L, y, z: rudder.position.z, uc: y + (look.yeke === 'kavisli' ? 0.02 + 0.30 * Math.sin(1.35) : 0.13), uzatma: null };
    if (look.yeke === 'kavisli') { const pts = []; for (let i = 0; i <= 12; i++) { const t = i / 12; pts.push([0, y + 0.02 + 0.30 * Math.sin(t * 1.35) * t, -L * t]); } const g = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(V3)), 24, 0.026, 8, false); addTo(rudder, g, M.wood); bx(rudder, [0, y + 0.012, -0.05], [0.055, 0.075, 0.16], HRD); }
    else { rod(rudder, [0, y, 0.03], [0, y + 0.13, -L], look.yeke === 'karbon' ? 0.019 : 0.021, look.yeke === 'karbon' ? M.black : M.wood); { const g = new THREE.Group(), u = new THREE.Mesh(cyl, M.black); g.add(u); root.add(g); yeke.uzatma = { mesh: u, uc: [0, y + 0.135, yeke.z - L], el: [0.42, y + 0.27, yeke.z - L + 0.55] }; } }      // uzatma: ucu yekede, öbür ucu dümencinin elinde (murettebat.js)
  }

  // direk, gurcatalar, sabit arma
  const mastLen = Math.hypot(RIG.mastTop[1] - RIG.mastFoot[1], RIG.mastTop[2] - RIG.mastFoot[2]), mk = look.direkK || 1;
  const mg = new THREE.CylinderGeometry(0.036 * mk, 0.062 * mk, mastLen, 14, 8); if (look.mast !== 'ahsap') mg.scale(0.74, 1, 1.12); { const uv = mg.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 0.5, uv.getY(i) * mastLen * ky); }
  const mast = new THREE.Mesh(mg, M.direk); mast.name = 'direk';
  placeBetween(mast, ...RIG.mastFoot, ...RIG.mastTop); mast.scale.set(1, 1, 1); root.add(mast);
  // gurcata takımları: [direk üzerindeki yer, uç yarı genişliği]. Tepe çarmıhı landadan uçlardan geçip ıstralya bağlantısına çıkar;
  // ara çarmıhlar her gurcata ucundan bir üstteki gurcatanın dibine, alt çarmıh ilk gurcatanın altına bağlanır.
  const SPR = look.spr >= 3 ? [[0.25, 0.76], [0.47, 0.66], [0.69, 0.54]] : look.spr === 2 ? [[0.31, 0.74], [0.60, 0.60]] : [[0.47, 0.72]], sup = look.supurge === undefined ? 0.2 : look.supurge;
  const hounds = RIG.mp(RIG.frac), low = RIG.mp(SPR[0][0] - 0.02), cIc = look.landa || 0.09;
  for (const sg of [1, -1]) {
    const cp = [sg * (halfBeam(0.54) - cIc), deckY(0.54, halfBeam(0.54) - cIc) - 0.01, zOfS(0.54)], cp2 = [sg * (halfBeam(0.56) - cIc - 0.01), deckY(0.585, halfBeam(0.585) - cIc - 0.01) - 0.01, zOfS(0.585)];
    let prevP = cp;
    SPR.forEach(([f, hw], i) => {
      const b = RIG.mp(f), tip = [sg * Math.min(hw, Math.abs(cp[0]) + 0.02), b[1] + 0.03, b[2] + sup];
      rod(root, b, tip, 0.016, M.direk);
      rod(root, prevP, tip, 0.004, M.wire, cyl6);
      if (i > 0) rod(root, prevP, RIG.mp(f - 0.015), 0.0035, M.wire, cyl6);
      prevP = tip;
    });
    rod(root, prevP, hounds, 0.004, M.wire, cyl6); rod(root, cp2, low, 0.004, M.wire, cyl6);
    rod(root, cp, [cp[0], cp[1] + 0.2, cp[2]], 0.009, HRD, cyl6); rod(root, cp2, [cp2[0] * 0.992, cp2[1] + 0.2, cp2[2] + 0.004], 0.009, HRD, cyl6);   // liftin uskurlar
    if (look.fenerTahtasi) { const p = [lerp(cp2[0], low[0], 0.24), lerp(cp2[1], low[1], 0.24), lerp(cp2[2], low[2], 0.24)]; bx(root, [p[0], p[1], p[2]], [rx(0.022), ry(0.20), rz(0.44)], M.wood); bx(root, [p[0] + sg * rx(0.055), p[1] - ry(0.085), p[2]], [rx(0.10), ry(0.018), rz(0.40)], M.wood); const f = addTo(root, sph, sg > 0 ? M.navG : M.navR); f.position.set(p[0] + sg * rx(0.06), p[1] - ry(0.02), p[2]); f.scale.set(rx(0.035), ry(0.05), rz(0.035)); }
  }
  rod(root, RIG.F0, RIG.F1, 0.005, M.wire, cyl6);                                   // baş ıstralya
  { const bj = RIG.backstayJoin; rod(root, RIG.mastTop, bj, 0.004, M.wire, cyl6); }                    // kıç ıstralya
  // cıvadra: baş bodoslamadan öne uzanan seren; su hattına inen zincir ıstralya, iki yanda bıyıklar
  if (RIG.baston) {
    const e = RIG.baston, y1 = RIG.F0[1] - 0.012, a = [0, deckY(0.93, 0) + ry(0.06), zOfS(0.93)], b = [0, y1, RIG.F0[2] - rz(0.05)], w = look.platform ? 0.17 : 0.065;
    if (look.platform) { const pts = []; for (const sg of [1, -1]) pts.push(sg); const g = [], ix = [], n = 14; for (let i = 0; i <= n; i++) { const t = i / n, z = lerp(zOfS(0.955), b[2], t), y = lerp(deckY(0.955, 0) + ry(0.03), y1, t), ww = rx(w) * (t > 0.86 ? Math.sqrt(Math.max(0.05, 1 - Math.pow((t - 0.86) / 0.14, 2) * 0.72)) : 1); for (const [sx, dy] of [[1, 0.035], [-1, 0.035], [-1, 0], [1, 0]]) g.push(sx * ww, y + ry(dy), z); } for (let i = 0; i < n; i++) for (let k = 0; k < 4; k++) { const p = i * 4 + k, q = i * 4 + (k + 1) % 4; ix.push(p, p + 4, q, q, p + 4, q + 4); } ix.push(n * 4, n * 4 + 3, n * 4 + 1, n * 4 + 1, n * 4 + 3, n * 4 + 2); const bg = new THREE.BufferGeometry(); bg.setAttribute('position', new THREE.Float32BufferAttribute(g, 3)); bg.setIndex(ix); const nb = bg.toNonIndexed(); nb.computeVertexNormals(); const uv = [], ps = nb.attributes.position; for (let i = 0; i < ps.count; i++) uv.push(ps.getX(i) * 2, ps.getZ(i)); nb.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); addTo(root, nb, M.wood, 'platform'); void pts; }
    else { const m = rod(root, a, b, 1, M.wood); m.scale.set(rx(w), m.scale.y, rz(w)); const h = rod(root, [0, b[1], b[2] + rz(0.12)], [0, b[1] + 0.002, b[2] + rz(0.02)], 1, HRD); h.scale.set(rx(w * 1.12), h.scale.y, rz(w * 1.12)); }
    const su = [0, 0.10, zOfS(0.985)]; { let q = 0.99; while (q > 0.7 && keelY(q) > 0.12) q -= 0.002; su[2] = zOfS(q) - 0.01; su[1] = 0.12; } rod(root, su, [0, y1 - 0.02, b[2] + rz(0.05)], rx(0.010), look.hirdavat === 'bronz' ? M.demir : M.steel, cyl6);
    for (const sg of [1, -1]) rod(root, [sg * (halfBeam(0.925) - 0.005), sheerY(0.925) - 0.05, zOfS(0.925)], [0, y1, b[2] + rz(0.06)], 0.004, M.wire, cyl6);
  }
  // iç ıstralya ve üstüne sarılı trinket (kotra armalı teknede)
  if (look.trinket) { const a = [0, deckY(0.945, 0) + ry(0.08), zOfS(0.945)], b = RIG.mp(0.70, [0, 0, -0.07]), f = (t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)]; rod(root, a, b, 0.0045, M.wire, cyl6); const m = rod(root, f(0.05), f(0.90), 1, M.sailRoll); const g = new THREE.CylinderGeometry(0.018, 0.052, 1, 10, 1); m.geometry = g; m.scale.x = m.scale.z = 1; const dr = rod(root, f(0.018), f(0.034), rx(0.075), M.black); void dr; for (const sg of [1, -1]) rod(root, f(0.09), [sg * 0.62, deckY(0.70, 0.62) + 0.03, zOfS(0.70)], 0.005, M.rope.plain, cyl6); }
  // direk tepesi: anten, rüzgâr ölçer
  rod(root, RIG.mastTop, [0, RIG.mastTop[1] + 0.9, RIG.mastTop[2] + 0.02], 0.004, M.black, cyl6);
  rod(root, RIG.mastTop, [0.0, RIG.mastTop[1] + 0.22, RIG.mastTop[2] - 0.32], 0.006, M.alu, cyl6);
  // direk: arkasındaki yelken kanalı, dipteki körük
  { const a = RIG.mp(0.03, [0, 0, 0.066 * mk]), b = RIG.mp(0.985, [0, 0, 0.042 * mk]); rod(root, a, b, 0.009, look.mast === 'ahsap' ? M.bronz : M.black, box); rod(root, [RIG.mastFoot[0], RIG.mastFoot[1] - 0.02, RIG.mastFoot[2]], RIG.mp(0.012), 0.082 * mk, look.mast === 'ahsap' ? M.wood : M.black); }
  // göstergeler: direkte
  { const n = look.gosterge || 1, x0 = -(n - 1) * rx(0.145); for (let i = 0; i < n; i++) { const x = x0 + i * rx(0.29); if (i) bx(root, [x, RIG.goose[1] + 0.42, RIG.mastFoot[2] + 0.085], [rx(0.26), ry(0.13), 0.03], M.black); } bx(root, [0, RIG.goose[1] + 0.42, RIG.mastFoot[2] + 0.085], [rx(0.26), ry(0.13), 0.03], M.black); }
  const scr = addTo(root, new THREE.PlaneGeometry(0.24, 0.11), M.inst); scr.position.set(0, RIG.goose[1] + 0.42, RIG.mastFoot[2] + 0.103); scr.scale.set(1 / kx, 1 / ky, 1);

  // ıskota arabası rayı, vinçler, halat kilitleri (stoper), flok rayları
  const D = DN(), sTr = sOfZ(RIG.travZ), hTr = RIG.travHalf + 0.08;
  if (D.trav.y === 'gv') { rod(root, [-hTr, RIG.travY - 0.03, RIG.travZ], [hTr, RIG.travY - 0.03, RIG.travZ], 0.02, M.alu, box); } else { const k = rz(0.022) / 7.6; P.levha(M.alu, sTr - k, sTr + k, -hTr, hTr, 0.036, 12); for (const sg of [1, -1]) P.kutu([sg * hTr, deckY(sTr, hTr) + ry(0.035), RIG.travZ], [0.06, 0.05, 0.10], M.black); }
  const vk = Math.pow(kz, 0.55); P.vinc(RIG.winch[0], RIG.winch[2], vk, HRD); if (D.vinc2) P.vinc(D.vinc2[0], D.vinc2[1], vk * 0.86, HRD); if (D.vinc3) P.vinc(D.vinc3[0], D.vinc3[1], vk * 0.92, HRD);
  for (const sg of [1, -1]) {
    const n = kz > 1.2 ? 4 : 3; for (let i = 0; i < n; i++) { const x = RIG.clutch[0] - rx(0.045) * (n - 1) / 2 + i * rx(0.045); bx(root, [sg * x, deckY(sOfZ(RIG.clutch[2]), x) + ry(0.030), RIG.clutch[2]], [rx(0.036), ry(0.055), rz(0.12)], M.black); }
    const jx = RIG.jibCar[0], jz = RIG.jibCar[2];
    if (D.ray !== 'enine' && D.ray !== 'yok') { const s0 = sOfZ(jz + 0.46), s1 = sOfZ(jz - 0.50), w = rx(0.013); P.levha(M.alu, s0, s1, sg * jx - w, sg * jx + w, 0.022, 1); }
    if (D.ray) bx(root, [sg * jx, deckY(sOfZ(jz), jx) + ry(0.045), jz], [rx(0.05), ry(0.05), rz(0.09)], M.black);      // boyuna raydaki araba kayar: js/rig.js
  }
  if (D.ray === 'enine') { const L = []; for (let i = 0; i <= 14; i++) { const u = i / 7 - 1, x = RIG.jibCar[0] * 1.12 * u, z = RIG.jibCar[2] - 0.10 * (1 - u * u); L.push([x, deckY(sOfZ(z), x) + ry(0.022), z]); } P.tahta(L.map((q) => [q[0], q[1] - ry(0.02), q[2]]), 0.034, 0.030, M.alu); }      // kendinden tramola atan flokun kavisli rayı
  // koç boynuzları: instancing
  const cleatGeo = (() => {      // boynuz: ortası kalın, uçları incelip hafifçe kalkan çubuk; iki ayak ve taban
    const g = new THREE.CylinderGeometry(0.0075, 0.0075, 0.20, 8, 10); g.rotateX(Math.PI / 2); const q = g.attributes.position; for (let i = 0; i < q.count; i++) { const t = Math.abs(q.getZ(i)) / 0.10, f = 1.45 - 0.75 * t; q.setXYZ(i, q.getX(i) * f, q.getY(i) * f + 0.010 * t * t + 0.012, q.getZ(i)); }
    const L = [g]; for (const e of [-1, 1]) { const a = new THREE.CylinderGeometry(0.0095, 0.013, 0.040, 8); a.translate(0, -0.008, e * 0.028); L.push(a); } const b = new THREE.BoxGeometry(0.040, 0.007, 0.105); b.translate(0, -0.030, 0); L.push(b);
    const P = [], NR = [], I = []; for (const k of L) { k.computeVertexNormals(); const o = P.length / 3; P.push(...k.attributes.position.array); NR.push(...k.attributes.normal.array); for (const i of k.index.array) I.push(o + i); } const r = new THREE.BufferGeometry(); r.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); r.setAttribute('normal', new THREE.Float32BufferAttribute(NR, 3)); r.setIndex(I); return r; })();
  const kY = look.koc || [0.955, 0.50, 0.10], cleatPos = [[0, 0.93]]; for (const q of kY) for (const sg of [1, -1]) cleatPos.push([sg, Math.min(q, 0.90)]);
  const cleats = new THREE.InstancedMesh(cleatGeo, HRD, cleatPos.length), dm = new THREE.Object3D();
  cleatPos.forEach(([sg, q], i) => { const xx = sg * (halfBeam(q) - 0.13); const ck = Math.pow(kz, 0.45); dm.position.set(xx, deckY(q, xx) + ry(0.032 * ck), zOfS(q)); dm.rotation.set(0, 0, 0); dm.scale.set(ck / kx, ck / ky, ck / kz); dm.updateMatrix(); cleats.setMatrixAt(i, dm.matrix); });
  dm.scale.setScalar(1); root.add(cleats);
  // baş makarası ve demir (çapa): üstünde bağlı durur, zinciri ırgata gider
  if (look.demir !== 'yok') {
    const e = RIG.baston && look.platform ? RIG.baston * 0.45 : 0, s0 = 0.985, y0 = sheerY(s0) + 0.05 + (e ? 0.03 : 0), z0 = zOfS(s0) - e, xk = RIG.baston ? rx(0.13) : 0, dk = look.demirK || 1; for (const sg of [1, -1]) bx(root, [xk + sg * rx(0.035), y0 + ry(0.02), z0 - rz(0.06)], [rx(0.008), ry(0.075), rz(0.42)], M.steel); rod(root, [xk - rx(0.035), y0, z0 - rz(0.22)], [xk + rx(0.035), y0, z0 - rz(0.22)], rx(0.028), M.black);
    const g = new THREE.BufferGeometry(), a = [0, -0.31, -0.10], b = [-0.125, -0.06, 0.02], c = [0.125, -0.06, 0.02], d1 = [0, -0.03, -0.12], e1 = [0, -0.13, 0.035], q = []; for (const t of [[a, d1, b], [a, c, d1], [a, b, e1], [a, e1, c], [b, d1, e1], [d1, c, e1]]) for (const v of t) q.push(xk + rx(v[0] * dk), y0 + ry(v[1] * dk), z0 - rz(0.24) + rz(v[2] * dk)); g.setAttribute('position', new THREE.Float32BufferAttribute(q, 3)); g.computeVertexNormals(); addTo(root, g, M.demir);
    const zi0 = zOfS(0.925); rod(root, [xk, y0 - ry(0.02), z0 - rz(0.20)], [xk, y0 + ry(0.055), z0 + rz(0.42)], rx(0.016), M.demir); const zi = []; for (let i = 0; i <= 14; i++) zi.push([xk * (1 - i / 14) + Math.sin(i * 1.7) * rx(0.006), lerp(y0 + ry(0.055), deckY(0.925, 0) + 0.02, Math.min(1, i / 4)), lerp(z0 + rz(0.42), zi0, i / 14)]); tube(root, zi, rx(0.011), M.demir, 40);
    const yI = deckY(0.922, 0), zI = zOfS(0.922);
    if (look.irgat === 'yatay') { P.kutu([0, yI + ry(0.09), zI], [0.16, 0.18, 0.20], HRD); rod(root, [-rx(0.20), yI + ry(0.12), zI], [rx(0.20), yI + ry(0.12), zI], ry(0.022), HRD); for (const sg of [1, -1]) { const m = rod(root, [sg * rx(0.12), yI + ry(0.12), zI], [sg * rx(0.21), yI + ry(0.12), zI], 1, HRD); m.scale.set(ry(0.065), m.scale.y, rz(0.065)); } }
    else if (look.irgat === 'gomme') P.levha(M.gel, 0.900, 0.918, -rx(0.17), rx(0.17), 0.012, 3);
    else { rod(root, [0, yI, zI], [0, yI + ry(0.16), zI], rx(0.055), HRD); rod(root, [0, yI + ry(0.16), zI], [0, yI + ry(0.19), zI], rx(0.075), M.black); }
  }
  // kıç merdiveni: katlanmış, paslanmaz
  if (look.merdiven !== false && halfBeam(0.002) > 0.5) {
    const x = (look.merdiven || 0.62) * (Math.abs(rx(look.merdiven || 0.62)) + rx(0.2) < halfBeam(0.002) ? rx(1) : rx(0.55)), yb = 0.22, yt = sheerY(0) + 0.05, zA = (y) => zK(0, y) + 0.035; for (const sg of [-1, 1]) rod(root, [x + sg * rx(0.14), yb, zA(yb)], [x + sg * rx(0.14), yt, zA(yt)], rx(0.0125), M.steel, cyl6);
    for (let i = 0; i < 3; i++) { const y = lerp(yb + 0.03, yt - 0.10, i / 2); bx(root, [x, y, zA(y) + 0.004], [rx(0.28), ry(0.018), rz(0.045)], M.wood); }
  }
  // Puntel boyu gerçekte hep aynıdır (0,62 m): model ölçüsünde tekne büyüdükçe kısalır, sayısı artar. Spor teknede korkuluk yoktur.
  const KR = { on: 'kapali', arka: 'kapali', ...(look.kork || {}) }, RH = ry(0.62), nSt = Math.max(4, Math.round(5 * Math.pow(kz, 0.9))), stS = [], stPts = { 1: [], '-1': [] };
  for (let i = 0; i < nSt; i++) stS.push(0.10 + 0.68 * i / (nSt - 1));
  const punX = (q) => { const f = featureAt(q); return PLAN.kbW === 'tam' && f.cb > 0.1 ? f.hw - 0.05 : halfBeam(q) - (look.landa ? 0.075 : 0.055); }, punY = (q) => deckY(q, punX(q)) - 0.005;
  const zU = RIG.baston && look.platform ? RIG.F0[2] + rz(0.16) : zOfS(0.985) - 0.02, bowTop = [0, (RIG.baston && look.platform ? RIG.F0[1] : sheerY(0.985)) + (look.rails ? RH + 0.02 : 0.10), zU];
  if (look.rails) {
    const stan = new THREE.InstancedMesh(cyl6, M.steel, stS.length * 2); let si = 0;
    for (const sg of [1, -1]) for (const q of stS) { const x = sg * punX(q), y0 = punY(q); dm.position.set(x, y0 + RH / 2, zOfS(q)); dm.rotation.set(0, 0, 0); dm.scale.set(rx(0.0125), RH, rz(0.0125)); dm.updateMatrix(); stan.setMatrixAt(si++, dm.matrix); stPts[sg].push([x, y0 + RH, zOfS(q)]); }
    root.add(stan);
    { const tb = new THREE.InstancedMesh(cyl, M.steel, stS.length * 2); let k = 0; for (const sg of [1, -1]) for (const q of stS) { dm.position.set(sg * punX(q), punY(q) + 0.012, zOfS(q)); dm.scale.set(rx(0.036), 0.016, rz(0.036)); dm.updateMatrix(); tb.setMatrixAt(k++, dm.matrix); } root.add(tb); }      // puntel tabanları
    // baş ve kıç korkuluk, vardavelalar
    const tr = 0.0125 / Math.sqrt(kz);
    for (const sg of [1, -1]) {
      const a = stPts[sg][stS.length - 1], sB = 0.90, pb = [sg * (halfBeam(sB) - 0.05), sheerY(sB) + RH + 0.02, zOfS(sB)];
      if (KR.on === 'acik') { const uc = [sg * rx(0.17), sheerY(0.975) + RH + 0.01, zOfS(0.974)]; tube(root, [a, pb, [lerp(pb[0], uc[0], 0.65), uc[1] + 0.005, lerp(pb[2], uc[2], 0.62)], uc, [uc[0], uc[1] - RH * 0.10, uc[2] - rz(0.02)], [uc[0], sheerY(0.972) + 0.03, uc[2] + rz(0.05)]], tr, M.steel, 34); }
      else { tube(root, [a, pb, ...(RIG.baston && look.platform ? [[sg * rx(0.24), bowTop[1], zOfS(0.985)], [sg * rx(0.20), bowTop[1], bowTop[2] + rz(0.10)]] : []), bowTop], tr, M.steel, 26); const sD = RIG.baston && look.platform ? [sg * rx(0.15), RIG.F0[1] + 0.02, zU + rz(0.10)] : [sg * 0.06, sheerY(0.975) + 0.02, zOfS(0.975)]; tube(root, [sD, [sD[0] * 0.8, sD[1] + RH * 0.62, sD[2] - rz(0.03)], [RIG.baston && look.platform ? sg * rx(0.16) : 0, bowTop[1], bowTop[2] + (RIG.baston && look.platform ? rz(0.03) : 0)]], tr, M.steel, 8); }
      tube(root, [[pb[0], sheerY(sB) + 0.02, pb[2]], pb], tr, M.steel, 4);
      const q = stPts[sg][0], sT = 0.012, pt = [sg * Math.max(0.06, halfBeam(sT) - 0.07), sheerY(sT) + RH + 0.02, zOfS(sT) - 0.02];
      const kose = [q, [sg * Math.max(0.08, halfBeam(0.04) - 0.055), sheerY(0.04) + RH + 0.02, zOfS(0.04)], pt];
      if (KR.arka === 'acik') { const xi = sg * Math.max(0.12, (KR.ara || 0.42)); tube(root, [...kose, [lerp(pt[0], xi, 0.6), pt[1], zOfS(0.004)], [xi, pt[1], zOfS(0.004)], [xi, pt[1] - RH * 0.12, zOfS(0.004)], [xi, deckY(0.006, xi) + 0.02, zOfS(0.006)]], tr, M.steel, 34); for (const h of [0, RH * 0.48]) if (sg > 0) rod(root, [xi, pt[1] - RH * 0.06 - h, zOfS(0.004)], [-xi, pt[1] - RH * 0.06 - h, zOfS(0.004)], 0.003, M.wire, cyl6); }
      else tube(root, [...kose, [sg * Math.min(0.25, pt[0] * sg * 0.6), sheerY(0) + RH + 0.02, zOfS(0.004)], [0, sheerY(0) + RH + 0.02, zOfS(0.002)]], tr, M.steel, 20);
      tube(root, [[pt[0], sheerY(sT) + 0.02, pt[2]], pt], tr, M.steel, 4);
      { const o = 0.52; tube(root, [[q[0], q[1] - RH * o, q[2]], [kose[1][0], kose[1][1] - RH * o, kose[1][2]], [pt[0], pt[1] - RH * o, pt[2]]], tr * 0.85, M.steel, 14); }
      for (const h of [0, -RH * 0.48]) { for (let i = 0; i < stPts[sg].length - 1; i++) { const p = stPts[sg][i], r = stPts[sg][i + 1]; rod(root, [p[0], p[1] + h, p[2]], [r[0], r[1] + h, r[2]], 0.003, M.wire, cyl6); } if (h) rod(root, [a[0], a[1] + h, a[2]], [pb[0], pb[1] + h - 0.02, pb[2]], 0.003, M.wire, cyl6); }
    }
  }
  // baş bastonu: asimetrik balon için karbon boru
  if (look.sprit) { const a = [0, sheerY(0.93) + 0.05, zOfS(0.93)], b = [0, sheerY(1) + 0.03, zOfS(1) - look.sprit]; rod(root, a, b, look.spritR || 0.045, M.black); rod(root, [0, b[1], b[2] + 0.05], [0, b[1] + 0.001, b[2] - 0.005], (look.spritR || 0.045) * 1.12, M.alu); }
  // can simidi: turuncu halka ya da at nalı
  if (look.rails && look.simidi !== 'yok') { const ac = KR.arka === 'acik', nal = look.simidi === 'nal', ring = addTo(root, new THREE.TorusGeometry(nal ? 0.20 : 0.19, nal ? 0.062 : 0.045, 8, 24, nal ? 4.9 : Math.PI * 2), nal ? M.renk2 : M.orange), q = ac ? 0.055 : 0.022; ring.scale.set(1 / Math.sqrt(kx), 1 / Math.sqrt(ky), 1 / Math.sqrt(kz)); if (ac) { ring.position.set(-(halfBeam(q) - 0.045), sheerY(q) + RH * 0.66, zOfS(q)); ring.rotation.set(0, Math.PI / 2, nal ? 0.7 : 0); } else { ring.position.set(-Math.max(0.1, Math.min(0.52, halfBeam(0.03) - 0.3)), sheerY(0.03) + RH * 0.68, zOfS(q)); ring.rotation.set(0.15, 0.5, nal ? 0.7 : 0); } }
  // seyir fenerleri, direk tepesi feneri
  if (!look.fenerTahtasi) for (const [sg, m] of [[-1, M.navR], [1, M.navG]]) { const f = addTo(root, sph, m), ac = look.rails && KR.on === 'acik'; f.position.set(ac ? sg * rx(0.19) : sg * 0.07, ac ? sheerY(0.975) + RH * 0.86 : bowTop[1] - 0.05, ac ? zOfS(0.974) - rz(0.02) : bowTop[2] + 0.06); f.scale.setScalar(0.028); }
  const sternY = sheerY(0) + (look.rails ? RH + 0.04 : 0.12), sx = KR.arka === 'acik' && look.rails ? Math.max(0.12, KR.ara || 0.42) : 0;
  const navS = addTo(root, sph, M.navW); navS.position.set(sx, sternY - (sx ? 0.05 : 0), zOfS(0) + 0.02); navS.scale.setScalar(0.028);
  const navM = addTo(root, sph, M.navA); navM.position.set(0, RIG.mastTop[1] + 0.07, RIG.mastTop[2]); navM.scale.setScalar(0.035);
  // bayrak direği
  const fx0 = look.bayrakX !== undefined ? look.bayrakX : KR.arka === 'acik' || !look.rails && halfBeam(0.004) > 0.6 ? halfBeam(0.004) - 0.12 : Math.min(0.32, Math.max(0.05, halfBeam(0.004) - 0.1)), flagTop = [fx0 + 0.04, sheerY(0) + ry(1.25), zOfS(0) + 0.22];
  { const bz = look.bayrakZ || 0; flagTop[2] -= bz; rod(root, [fx0, deckY(sOfZ(zOfS(0) - 0.03 - bz), fx0) + (PLAN.kic ? 0.30 : 0), zOfS(0) - 0.03 - bz], flagTop, rx(0.0125), M.wood); }
  // sarma tamburu, baş mapası
  const drum = addTo(root, cyl, M.black); drum.position.set(RIG.jibTack[0], RIG.jibTack[1] - 0.1, RIG.jibTack[2] - 0.03); drum.scale.set(0.055, 0.07, 0.055);
  rod(root, [0, sheerY(0.955) + 0.02, zOfS(0.955)], [0, sheerY(0.955) + 0.07, zOfS(0.955)], 0.02, HRD);

  // teknenin kendi donatımı (donanim.js); kaportaların yeri bilinince güverte kaplaması çizilir, sonra yükseklik haritası çıkarılır
  if (DONAT[spec.id]) DONAT[spec.id](P, ctx);
  { const g = look.guverte || {}, tikli = PLAN.kap === 2 && g.tik, ana = PLAN.kap === 4 ? g.sunger : PLAN.kap === 5 ? g.gri : null, r = ana ? ana.map((q) => q * 1.15) : tikli ? g.tik.map((q) => q * 0.92 + 22 * (g.agarma || 0)) : (g.kaymaz || g.jel || [226, 224, 216]).map((q) => q * 0.96), li = (q) => Math.pow(Math.min(255, q) / 255, 2.2), c = r.map(li), gri = 0.21 * c[0] + 0.72 * c[1] + 0.07 * c[2], k = tikli && !ana ? 0.62 : 0.92; U.uGvRenk.value.set(...c.map((q) => (q * 0.72 + gri * 0.28) * k)); }      // metalin yansıttığı güverte rengi
  const cizilen = TX.makeDeckTex(deckRegion, 1.4, -4.1, 3.6, look.guverte); T.deck = cizilen; Object.assign(M.deck, { map: cizilen.map, normalMap: cizilen.normal, roughnessMap: cizilen.rough }); delete M.deck.userData.base; M.deck.needsUpdate = true;
  haritaCiz(root, M);
  birlestir(root, [M.hull, M.deck, M.ayna]);

  // dümencinin gözü: yekede rüzgârüstünde oturur, simitte simidin arkasında ayakta durur
  const w0 = wheels.length ? wheels[0].parent.position : null, dz = w0 ? w0.z + 0.55 / kz : look.steer === 'yeke' ? (asma ? 2.35 : 2.45) : 2.6, dum = { x: wheels.length > 1 ? Math.abs(w0.x) : 0.55 * (wheels.length ? 0.6 : 1), y: deckY(sOfZ(Math.min(dz, 3.4)), 0) + (w0 ? 1.62 : 1.46) / ky, z: dz };
  // balon bezi ilk donatılışta çizilir (doku 512 x 1024); tekne değişince yeniden
  const balonMalzeme = () => {
    if (T.balonId !== spec.id || !M.sailBal) {
      if (T.balon) { T.balon.map.dispose(); T.balon.normal.dispose(); } T.balon = TX.makeBalonTex(d.balon); T.balonId = spec.id;
      if (!M.sailBal) M.sailBal = patchMaterial(std({ map: T.balon.map, normalMap: T.balon.normal, roughness: 0.50, metalness: 0, side: cift, normalScale: new THREE.Vector2(0.9, 0.9) }), { rt: true, shadowMask: 5, sail: 0.60 });
      else { M.sailBal.map = T.balon.map; M.sailBal.normalMap = T.balon.normal; delete M.sailBal.userData.base; M.sailBal.needsUpdate = true; }
    }
    U.uBalCol.value.fromArray(T.balon.ort); return M.sailBal;
  };
  return { root, M, T, balonMalzeme, rudder, rudders, wheels, pusulalar, yeke, dum, geo: { cyl, cyl6, box, sph }, rod, bx, tube, takim: P, navLights: [M.navR, M.navG, M.navW, M.navA], sternLight: [sx, sternY, zOfS(0) + 0.02], flagTop, featureAt, d, k: d.k };
}
