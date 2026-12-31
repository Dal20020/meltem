// Mürettebat: dümenci ve ekip. Gövdeler MakeHuman temel ağından üretilir (tools/assets/insan.py; CC0). Duruş her karede hesaplanır:
// leğen ve göğüs dengeye göre dikleşir, eller simidi, yekeyi ya da dizi bulur, ayaklar tabana basar (iki kemikli ters kinematik).
// Ekibin güvertedeki işi, yürüyüşü ve oturuşu gemici.js'dedir. Bütün ölçüler gerçek metredir: insan tekneyle birlikte büyümez.
import { THREE, U, clamp, lerp, smoothstep } from './lib.js';
import { RIG, patchMaterial, deckY } from './boatmodel.js';
import { PLAN, featureAt } from './guverte.js';
import { sOfZ, zOfS, halfBeam } from './hull.js';
import { loadJSON } from './assets.js';
import { createGemici, spec } from './gemici.js';

const v = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const KN_MAX = 4;      // güverteye gölgesi düşen en çok kişi

// Giysi, ten, saç renkleri köşede saklanmaz: durgun duruştaki konumdan bulunur. Sınırlar üçgenlere bağlı kalmaz, yakından da keskindir.
const RENK_GLSL = /* glsl */`
float kH(vec3 p) { p = fract(p * 0.3183099 + 0.1) * 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float kN(vec3 x) { vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f); return mix(mix(mix(kH(i), kH(i + vec3(1, 0, 0)), f.x), mix(kH(i + vec3(0, 1, 0)), kH(i + vec3(1, 1, 0)), f.x), f.y), mix(mix(kH(i + vec3(0, 0, 1)), kH(i + vec3(1, 0, 1)), f.x), mix(kH(i + vec3(0, 1, 1)), kH(i + vec3(1, 1, 1)), f.x), f.y), f.z); }
// kumaş kıvrımı (metre): eklem çevresinde sık ve derin, düz yerde seyrek
float kisiKum(vec3 P) {
  float w = kN(P * 0.62 + 3.1) * 2.6, a = abs(kN(P * vec3(0.75, 1.55, 0.75) + w) * 2.0 - 1.0), b = abs(kN(P * vec3(1.7, 2.6, 1.7) - w + 9.0) * 2.0 - 1.0), ax = abs(P.x);
  float ek = exp(-pow(length(vec3(ax, P.yz) - vec3(3.55, 3.90, 0.19)) / 0.9, 2.0)) + exp(-pow((P.y + 3.1) / 1.0, 2.0)) + 0.8 * exp(-pow((P.y - 0.9) / 1.1, 2.0)) + 0.6 * exp(-pow((P.y + 6.2) / 0.8, 2.0));
  return (0.0055 * (1.0 - a) * (1.0 - a) + 0.0030 * (1.0 - b) * (1.0 - b)) * (0.45 + 0.95 * min(ek, 1.1));
}
vec3 kisiDik(vec3 q, vec3 n, float h) { vec3 sx = dFdx(q), sy = dFdy(q), r1 = cross(sy, n), r2 = cross(n, sx); float d = dot(sx, r1); return normalize(abs(d) * n - sign(d) * (dFdx(h) * r1 + dFdy(h) * r2)); }
varying vec3 vBind; varying float vTur; uniform vec3 uKR[9]; uniform vec2 uKG; uniform vec4 uKO;      // uKO: ölçek, giyim (0 ceket ve yelek, 1 tişört ve şort), kadın, sakal
vec4 kisiRenk() {
  vec3 P = vBind * 10.0 * uKO.x - vec3(0.0, 8.46, 0.0), c = uKR[0]; float ax = abs(P.x), r = 0.62, y = P.y;
  vec3 siyah = vec3(0.018, 0.019, 0.022);
  if (vTur < 0.5) {
    vec3 A = vec3(1.88, 5.82, 0.21), B = vec3(3.55, 3.90, 0.19), C = vec3(4.88, 2.63, 2.07), Q = vec3(ax, P.yz), ab = B - A, bc = C - B;
    float t1 = dot(Q - A, ab) / dot(ab, ab), t2 = dot(Q - B, bc) / dot(bc, bc), d1 = length(Q - A - ab * clamp(t1, 0.0, 1.0)), d2 = length(Q - B - bc * clamp(t2, 0.0, 1.3)); bool kol = (t1 > 0.02 && d1 < 0.95) || (t2 > 0.0 && d2 < 0.95); float tu = t2 > 0.0 && d2 < d1 ? 1.0 + t2 : t1; r = 0.78;
    if (uKO.y < 0.5) {
      if (kol) { c = tu < 0.60 ? uKR[2] : uKR[1]; if (abs(tu - 0.60) < 0.012) c *= 0.55; if (tu > 1.30 && tu < 1.40) { c = vec3(0.80, 0.82, 0.83); r = 0.35; } if (tu > 1.80) { c = siyah; } }
      else if (y > -0.05) {
        c = y > 5.05 ? uKR[2] : uKR[1]; if (abs(y - 5.05) < 0.035) c *= 0.55; if (P.z > 0.2 && ax < 0.045) c = siyah; if (y < 0.10) c *= 0.7;
        if (P.z > 0.2 && y > 0.75 && y < 1.75 && abs(ax - (1.02 - 0.16 * (y - 0.75))) < 0.025) c = siyah;                          // cep fermuarı
        float on = smoothstep(0.30, 0.40, P.z), yel = max(on * smoothstep(0.10, 0.24, ax) * smoothstep(1.12, 0.96, ax - 0.10 * smoothstep(4.0, 6.0, y)) * smoothstep(2.35, 2.55, y), (1.0 - on) * smoothstep(4.75, 5.05, y) * smoothstep(1.45, 1.25, ax));
        if (yel > 0.5) { c = uKR[6]; r = 0.55; float kd = min(min(ax - 0.17, 1.04 + 0.10 * smoothstep(4.0, 6.0, y) - ax), y - 2.45); if (P.z > 0.35 && (abs(kd - 0.10) < 0.022)) c *= 0.62; if (P.z > 0.35 && y > 4.55 && y < 4.85) { c = vec3(0.82, 0.84, 0.85); r = 0.3; } }
        else if (y > 2.03 && y < 2.40) { c = siyah; if (P.z > 0.2 && ax < 0.20 && abs(y - 2.215) < 0.12) { c = vec3(0.45, 0.46, 0.48); r = 0.3; } }      // kemer ve tokası
      }
      else if (y > -7.05) { c = uKR[3]; if (P.z > 0.25 && abs(y + 3.15) < 0.85) c *= 0.74; if (y < -6.93) c *= 0.7; }
      else if (y > -7.98) { c = uKR[4]; r = 0.42; }
      else { c = vec3(0.60, 0.60, 0.57); r = 0.8; }
    } else {
      if (kol) { if (tu < 0.60) { c = uKR[1]; if (tu > 0.545) c = uKR[2]; } else { c = uKR[0]; r = 0.5; } }
      else if (y > 0.10) { c = uKR[1]; if (P.z > 0.0 && ax < 0.10 && y > 5.35) c = uKR[1] * 0.78; if (P.z > 0.2 && abs(P.x - 0.85) < 0.20 && abs(y - 4.75) < 0.12) c = uKR[2]; }
      else if (y > -2.75) { c = uKR[3]; if (y > -0.12) c = siyah * 2.0; if (y < -2.66) c *= 0.72; }
      else if (y > -7.30) { c = uKR[0]; r = 0.5; }
      else if (y > -7.98) { c = uKR[4]; } else { c = vec3(0.78, 0.77, 0.73); r = 0.7; }
    }
  } else if (vTur < 1.5) {
    float gz = 8.22; r = 0.46; bool sac = y > gz + 0.42 || (P.z < 0.30 && y > gz - 0.62 && ax < 0.80) || (uKO.z > 0.5 && P.z < 0.15 && y > gz - 1.0);
    if (sac) { c = uKR[5]; r = 0.7; }
    else { c = mix(c, uKR[5], uKO.w * smoothstep(gz - 0.42, gz - 0.62, y) * smoothstep(0.35, 0.65, P.z) * smoothstep(0.95, 1.05, P.z + 0.6)); c = mix(c, c * vec3(1.06, 0.80, 0.76), 0.5 * exp(-dot(vec2(ax - 0.42, y - gz + 0.36), vec2(ax - 0.42, y - gz + 0.36)) * 14.0));
      float dk = (y - (gz - 0.735)) / (0.060 * (1.0 - pow(ax / 0.25, 2.0)) + 1e-3); if (ax < 0.25 && abs(dk) < 1.0 && P.z > 1.4) c = mix(c, vec3(0.42, 0.13, 0.12), uKO.z > 0.5 ? 0.75 : 0.42); if (abs(y - (gz + 0.27 - 0.25 * pow(ax - 0.28, 2.0))) < 0.035 && ax > 0.12 && ax < 0.50 && P.z > 1.1) c = uKR[5]; }
  } else if (vTur < 2.5) { c = uKR[0]; r = 0.5; if (uKO.y < 0.5 && ax < 4.78) c = siyah; }
  else if (vTur < 3.5) { float lx = (ax - 0.343) / 0.275, ly = (y - 8.205) / 0.175; bool cam = P.z > 1.2 && pow(abs(lx), 2.6) + pow(abs(ly), 2.4) < 1.02;      // koyu cam: üstü göğü, altı denizi yansıtır; çerçeve ve sap mat siyah
    if (cam) { c = mix(vec3(0.016, 0.022, 0.030), vec3(0.075, 0.115, 0.155), smoothstep(-0.25, 0.95, ly + 0.25 * lx)); r = 0.07; } else { c = vec3(0.020, 0.019, 0.018); r = 0.34; } }
  else if (vTur < 4.5) c = uKO.y < 0.5 ? uKR[2] : uKR[1];
  else if (vTur < 5.5) { c = uKR[7]; r = 0.72; }
  else { c = uKR[5]; r = 0.65; }
  // ten: gözenek ve damar lekeleri, güneşte kızaran burun, elmacık ve kulak; göz çukuru ve boyun gölgesi; burun ve alın yağlı
  bool ten = (vTur > 0.5 && vTur < 2.5 && r < 0.6 && r > 0.4) || (vTur < 0.5 && r == 0.5);
  if (ten) {
    float l1 = kN(P * 5.0), l2 = kN(P * 19.0), l3 = kN(P * 47.0); c *= 0.90 + 0.13 * l1 + 0.09 * l2 + 0.07 * l3; c = mix(c, c * vec3(1.10, 0.84, 0.80), 0.45 * smoothstep(0.45, 0.8, l1));
    if (vTur > 0.5 && vTur < 1.5) { float gz = 8.22, bu = exp(-dot(vec2(ax * 2.2, (y - gz + 0.30) * 1.6), vec2(ax * 2.2, (y - gz + 0.30) * 1.6)) * 7.0) * step(1.2, P.z), ku = smoothstep(0.66, 0.80, ax) * smoothstep(0.55, 0.2, abs(y - gz + 0.10)); c = mix(c, c * vec3(1.16, 0.76, 0.70), 0.55 * bu + 0.5 * ku); c *= 1.0 - 0.30 * exp(-dot(vec2(ax - 0.31, (y - gz) * 1.5), vec2(ax - 0.31, (y - gz) * 1.5)) * 26.0) * step(0.9, P.z); c *= 0.80 + 0.20 * smoothstep(gz - 1.25, gz - 0.85, y); r = mix(0.52, 0.36, max(bu, smoothstep(gz + 0.12, gz + 0.32, y) * smoothstep(0.6, 0.2, ax))) + 0.06 * l2; }
    else r = 0.50 + 0.08 * l2;
  } else if (vTur < 0.5 && r > 0.6) { float d1 = kN(P * vec3(34.0, 9.0, 34.0)), d2 = kN(P * vec3(3.1, 2.3, 3.1)); c *= 0.93 + 0.10 * d1 + 0.05 * d2; }      // kumaş dokusu ve solukluk
  return vec4(c, r);
}`;

const srgb = (h) => { const c = new THREE.Color(h); return new THREE.Vector3(c.r, c.g, c.b); };
// ten, üst, üst 2, pantolon, ayakkabı, saç, yelek, şapka
const TAKIM = [
  { kisi: 0, r: ['#b98362', '#b3261e', '#1c2740', '#2b2f36', '#20262e', '#2a1c14', '#e0641a', '#f2f1ec'], sakal: 0.42 },
  { kisi: 2, r: ['#c99572', '#e9ebec', '#1f6f8b', '#39424d', '#e6e4dc', '#4a2f1d', '#c8281f', '#1f6f8b'], sakal: 0 },
  { kisi: 1, r: ['#a9714f', '#f0f0ec', '#16305a', '#1c2b45', '#6a4a30', '#1c1410', '#e0641a', '#16305a'], sakal: 0.10 },
  { kisi: 0, r: ['#c08a68', '#d9a514', '#24282e', '#1f2329', '#2a3038', '#6b5a48', '#1d1f23', '#24282e'], sakal: 0.60 },
];

export async function loadCrew() {
  hazirla();
  const D = await loadJSON('insan.json'), ham = atob(D.veri), B = new Uint8Array(ham.length); for (let i = 0; i < ham.length; i++) B[i] = ham.charCodeAt(i); D.veri = null;
  const geo = D.kisi.map((k) => {
    const n = k.n, q = new Uint16Array(B.buffer, k.of[0], n * 3), a = new Int8Array(B.buffer, k.of[1], n * 4), g = new THREE.BufferGeometry(), P = new Float32Array(n * 3), N = new Float32Array(n * 3), T = new Float32Array(n);
    for (let i = 0; i < n; i++) { for (let c = 0; c < 3; c++) { P[i * 3 + c] = k.mn[c] + q[i * 3 + c] / 65535 * (k.mx[c] - k.mn[c]); N[i * 3 + c] = a[i * 4 + c] / 127; } T[i] = a[i * 4 + 3]; }
    g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setAttribute('tur', new THREE.BufferAttribute(T, 1)); g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(new Uint16Array(new Uint8Array(B.buffer, k.of[2], n * 4)), 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(new Uint8Array(B.buffer.slice(k.of[3], k.of[3] + n * 4)), 4, true));
    g.setIndex(new THREE.BufferAttribute(new Uint16Array(B.buffer.slice(k.of[4], k.of[4] + k.ucgen * 6)), 1)); g.boundingSphere = new THREE.Sphere(v(0, 0.9, 0), 3); return g;
  });
  return createCrew(D, geo);
}

function malzeme(t, k) {
  const m = patchMaterial(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.7, metalness: 0 }), { rt: true, shadowMask: 7, pt: true, gv: 2 }), f0 = m.onBeforeCompile, uK = { value: t.r.map(srgb).concat(v()) }, uG = { value: new THREE.Vector2(1, 0) }, uO = { value: new THREE.Vector4(k.olcek, k.ad.includes('polo') ? 1 : 0, k.ad.includes('kadin') ? 1 : 0, t.sakal) };
  m.customProgramCacheKey = () => 'insan'; m.onBeforeCompile = (sh) => {
    f0(sh); sh.uniforms.uKR = uK; sh.uniforms.uKO = uO; sh.uniforms.uKG = uG;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float tur; varying vec3 vBind; varying float vTur;').replace('#include <begin_vertex>', '#include <begin_vertex>\n  vBind = position; vTur = tur;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\n' + RENK_GLSL).replace('#include <map_fragment>', '#include <map_fragment>\n  float kisiN = fract(52.9829189 * fract(dot(floor(gl_FragCoord.xy), vec2(0.06711056, 0.00583715)))); if (uKG.y > 0.5 && ((vTur > 0.5 && (vTur < 1.5 || vTur > 2.5)) || vViewPosition.z < 0.31)) discard; if (uKG.x < 0.995 && kisiN > uKG.x) discard;\n  vec4 kisiR = kisiRenk(); vec3 kisiP = vBind * 10.0 * uKO.x - vec3(0.0, 8.46, 0.0); float kisiE = length(fwidth(kisiP)), kisiK = vTur < 0.5 ? kisiKum(kisiP) * (uKO.y > 0.5 ? (kisiP.y > -2.75 && abs(kisiP.x) < 2.7 ? 0.75 : 0.0) : 1.0) * smoothstep(0.45, 0.12, kisiE) : 0.0; diffuseColor.rgb = kisiR.rgb * (1.0 - min(0.30, kisiK * 42.0));').replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n  normal = kisiDik(-vViewPosition, normal, kisiK);').replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n  roughnessFactor = kisiR.a;');
  };
  m.userData.gor = uG.value; return m;
}

// üç boyut kütüphanesi bu dosyadan sonra yüklenir: geçici nesneler loadCrew içinde kurulur
let _x, _y, _z, _n, _t, _Y, _hal, _hi = 0;
function hazirla() { if (_x) return; _x = v(); _y = v(); _z = v(); _n = new THREE.Matrix4(); _t = v(); _Y = v(0, 1, 0); _hal = Array.from({ length: 2048 }, () => v()); }
// geçici vektörler: her karede yeniden yaratılmaz, halkadan alınır
const ge = (x = 0, y = 0, z = 0) => _hal[_hi = (_hi + 1) & 2047].set(x, y, z);
// yönlerden dönme matrisi: y ekseni ve ona dik tutulan x ekseni
const cerceve = (m, y, n) => { _y.copy(y).normalize(); _x.copy(n).addScaledVector(_y, -n.dot(_y)).normalize(); _z.crossVectors(_x, _y); return m.makeBasis(_x, _y, _z); };
const duz = (m, up, on) => { _y.copy(up).normalize(); _x.crossVectors(_y, on).normalize(); _z.crossVectors(_x, _y); return m.makeBasis(_x, _y, _z); };      // yukarı ve bakış yönünden

class Kisi {
  constructor(D, geo, t) {
    const k = D.kisi[t.kisi]; this.k = k; this.E = {}; for (const a of D.kemik) this.E[a] = k.eklem[a].map((p) => v(...p)); this.adlar = D.kemik;
    this.kemik = D.kemik.map(() => { const b = new THREE.Bone(); b.matrixAutoUpdate = false; b.matrixWorldAutoUpdate = false; return b; }); this.B = {}; D.kemik.forEach((a, i) => { this.B[a] = this.kemik[i].matrixWorld; });
    this.mesh = new THREE.SkinnedMesh(geo[t.kisi], malzeme(t, k)); this.mesh.bindMode = 'detached'; this.mesh.bind(new THREE.Skeleton(this.kemik, D.kemik.map(() => new THREE.Matrix4())), new THREE.Matrix4()); this.mesh.frustumCulled = false; this.mesh.name = 'murettebat'; this.renk = t.r; this.ko = [k.olcek, k.ad.includes('polo') ? 1 : 0, k.ad.includes('kadin') ? 1 : 0, t.sakal];
    // durgun duruşun çerçeveleri
    this.C0 = {}; const E = this.E; for (const s of ['L', 'R']) { const a = E['kol' + s], b = E['onkol' + s], n = v().crossVectors(_t.copy(a[1]).sub(a[0]), v().copy(b[1]).sub(b[0])).normalize(); for (const q of ['kol', 'onkol']) this.C0[q + s] = cerceve(new THREE.Matrix4(), v().copy(E[q + s][1]).sub(E[q + s][0]), n).invert(); this.C0['el' + s] = cerceve(new THREE.Matrix4(), v().copy(E['el' + s][1]).sub(E['el' + s][0]), v(...k.el[s].yan)).invert(); for (const q of ['uyluk', 'baldir']) this.C0[q + s] = cerceve(new THREE.Matrix4(), v().copy(E[q + s][1]).sub(E[q + s][0]), v(1, 0, 0)).invert(); }
    this.L = { kol: E.kolL[0].distanceTo(E.kolL[1]), on: E.onkolL[0].distanceTo(E.onkolL[1]), uy: E.uylukL[0].distanceTo(E.uylukL[1]), ba: E.baldirL[0].distanceTo(E.baldirL[1]), bilek: E.baldirL[1].y, legen: E.kok[0].y, elB: E.elL[0].distanceTo(E.elL[1]) };
    this.R = { g: new THREE.Matrix4(), k: new THREE.Matrix4(), h: new THREE.Matrix4() }; this.q = [new THREE.Quaternion(), new THREE.Quaternion(), new THREE.Quaternion()]; this.gogus = v(); this.bas = v(); this.diz = [v(), v()]; this.kal = [v(), v()]; this.faz = Math.random() * 9;
  }
  // kemik: durgun başı a0 -> konum p, dönme R
  yaz(ad, p, R, C) { const m = this.B[ad]; m.copy(R); if (C) m.multiply(C); const a = this.E[ad][0]; _t.copy(a).applyMatrix4(m); m.setPosition(p.x - _t.x, p.y - _t.y, p.z - _t.z); return m; }
  uc(ad, m, yer, o) { return o.copy(this.E[ad][yer]).applyMatrix4(this.B[m]); }
  uzuv(a, T, L1, L2, kutup, dirsek) { _x.copy(T).sub(a); let d = _x.length(); const D = clamp(d, Math.abs(L1 - L2) + 0.02, L1 + L2 - 0.004); _x.divideScalar(d || 1); if (d !== D) T.copy(a).addScaledVector(_x, D); d = D; const c = (L1 * L1 - L2 * L2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, L1 * L1 - c * c)); _y.copy(kutup).addScaledVector(_x, -kutup.dot(_x)).normalize(); return dirsek.copy(a).addScaledVector(_x, c).addScaledVector(_y, h); }
  // o: { p, up, on, gup, gon, bak, el: [L, R], elA: [yön], elB: [çubuk ekseni], dir: [kutup], ay: [L, R], ayOn: [yön], diz: [kutup] }
  poz(o) {
    const E = this.E, R = this.R; duz(R.k, o.up, o.on); duz(R.g, o.gup, o.gon); duz(R.h, o.bup || o.gup, o.bak); const [qa, qb, qc] = this.q; qa.setFromRotationMatrix(R.k); qb.setFromRotationMatrix(R.g);
    this.yaz('kok', o.p, R.k); let once = 'kok'; for (const [ad, t] of [['bel', 0.38], ['sirt', 0.72], ['gogus', 1]]) { const p = ge().copy(E[ad][0]).applyMatrix4(this.B[once]); qc.slerpQuaternions(qa, qb, t); _n.makeRotationFromQuaternion(qc); this.yaz(ad, p, _n); once = ad; }
    { const p = ge().copy(E.boyun[0]).applyMatrix4(this.B.gogus); qa.setFromRotationMatrix(R.h); qc.slerpQuaternions(qb, qa, 0.45); _n.makeRotationFromQuaternion(qc); this.yaz('boyun', p, _n); p.copy(E.bas[0]).applyMatrix4(this.B.boyun); this.yaz('bas', p, R.h); this.bas.copy(E.bas[1]).applyMatrix4(this.B.bas); this.gogus.copy(E.gogus[0]).applyMatrix4(this.B.gogus); }
    ['L', 'R'].forEach((s, i) => {
      const h = ge().copy(E['uyluk' + s][0]).applyMatrix4(this.B.kok), A = ge().copy(o.ay[i]), k = ge(); this.uzuv(h, A, this.L.uy, this.L.ba, o.diz[i], k); const N = ge().crossVectors(o.diz[i], _t.copy(A).sub(h)).normalize(); this.diz[i].copy(k); this.kal[i].copy(h);
      cerceve(_n, _t.copy(k).sub(h), N); this.yaz('uyluk' + s, h, _n, this.C0['uyluk' + s]); cerceve(_n, _t.copy(A).sub(k), N); this.yaz('baldir' + s, k, _n, this.C0['baldir' + s]); duz(_n, o.ayU ? o.ayU[i] : _Y, o.ayOn[i]); this.yaz('ayak' + s, A, _n);
    });
    ['L', 'R'].forEach((s, i) => {
      const u = o.ust[i]; if (u > 0) { const t = ge().copy(this.diz[i]).sub(this.kal[i]), l = t.length(); t.divideScalar(l); const n = ge().copy(_Y).addScaledVector(t, -t.y).normalize(), T = ge().copy(this.kal[i]).addScaledVector(t, l * 0.80).addScaledVector(n, 0.112); o.el[i].lerp(T, u); o.elA[i].lerp(t.addScaledVector(n, -0.10), u).normalize(); }
      this.B['omuz' + s].copy(this.B.gogus); const a = ge().copy(E['kol' + s][0]).applyMatrix4(this.B.gogus), W = ge().copy(o.el[i]).addScaledVector(o.elA[i], -this.L.elB * 0.82), d = ge(); this.uzuv(a, W, this.L.kol, this.L.on, o.dir[i], d);
      const n = ge().crossVectors(_t.copy(d).sub(a), ge().copy(W).sub(d)); if (n.lengthSq() < 1e-8) n.set(1, 0, 0); cerceve(_n, _t.copy(d).sub(a), n); this.yaz('kol' + s, a, _n, this.C0['kol' + s]); cerceve(_n, _t.copy(W).sub(d), n); this.yaz('onkol' + s, d, _n, this.C0['onkol' + s]); cerceve(_n, o.elA[i], o.elB[i]); this.yaz('el' + s, W, _n, this.C0['el' + s]);
    });
  }
}

function createCrew(D, geo) {
  const grup = new THREE.Group(); grup.name = 'ekip'; const K = TAKIM.map((t) => new Kisi(D, geo, t)); for (const k of K) grup.add(k.mesh);
  let M = null, kx = 1, ky = 1, kz = 1, yer = null; const up = v(0, 1, 0), O = K.map((_, i) => ({ p: v(), up: v(), on: v(), gup: v(), gon: v(), bak: v(), bup: v(), el: [v(), v()], elA: [v(), v()], elB: [v(), v()], dir: [v(), v()], ay: [v(), v()], ayOn: [v(), v()], ayU: [v(0, 1, 0), v(0, 1, 0)], diz: [v(), v()], ust: [0, 0], q: 0.8, w: 0, sx: 0, cek: 0, cf: 0 }));
  const S = K.map(() => spec());
  const gur = (t, s) => Math.sin(t * 0.31 + s * 7.1) * 0.6 + Math.sin(t * 0.83 + s * 3.7) * 0.3 + Math.sin(t * 1.9 + s) * 0.1;
  const gv = (x, z) => deckY(clamp(sOfZ(z / kz), 0.01, 0.98), x / kx) * ky;      // gerçek metre: o noktada güverte yüksekliği

  // ekibin işi: gemici.js. Dümencinin durduğu yerler boş bırakılır; küçük yekeli teknede ana ıskota dümencinin elindedir
  const C = { K, S, up, ge, grup, sallanti: 0, s: null, yuk: (k) => (C.s && C.s.load[k]) || 0, anaDumencide: () => api.anaD, simit: () => api.simit,
    
    dumenYeri() { const L = []; if (api.simit) for (const w of api.simit) L.push([w.x, w.z + 0.46, 0.62], [w.x, w.z, 0.55]); else if (M.yeke) { const z = (M.yeke.z - M.yeke.L) * kz + (M.yeke.uzatma ? 0.16 : 0.30), xa = PLAN.ic ? Math.max(0.10, PLAN.ic * kx - 0.13) : 0.36; L.push([xa, z, 0.55], [-xa, z, 0.55], [0, z + 0.35, 0.60]); } return L; } }, gem = createGemici(C);
  // oturak yerleri: iki yanda, havuzluğun başından kıça doğru
  // yekede oturan dümencinin yanı boş kalır; yer yoksa görünen kişi azalır
  function yerlestir() {
    const P = PLAN, L = [], z0 = zOfS(P.ic ? P.bs[1] : P.ck[1] - 0.03) * kz + 0.38, z1 = (P.ic ? zOfS(P.bs[0]) : zOfS(0.16)) * kz - 0.30, ara = P.ic ? 0.66 : 0.72; const zd = M.yeke ? (M.yeke.z - M.yeke.L) * kz + (M.yeke.uzatma ? 0.16 : 0.30) : 99; for (let z = z0; z <= z1 && L.length < 4; z += ara) if (Math.abs(z - zd) > 0.62) L.push(z);
    return L;
  }
  const api = {
    grup, kisiler: K, gem, acik: true, anaD: false,
    attach(model) {
      M = model; [kx, ky, kz] = model.k; grup.scale.set(1 / kx, 1 / ky, 1 / kz); model.root.add(grup); yer = yerlestir(); const n = clamp(model.d.spec.kisi, 1, KN_MAX); api.n = n; K.forEach((k, i) => { k.mesh.visible = i < n; O[i].w = 0; O[i].kur = false; }); api.anaD = !!model.yeke && (n === 2 || RIG.travZ > model.yeke.z - model.yeke.L); api.simit = model.wheels.length ? model.wheels.map((w) => ({ x: w.parent.position.x * kx, y: w.parent.position.y * ky, z: w.parent.position.z * kz, R: w.userData.R || 0.45 })).sort((a, b) => a.x - b.x) : null; gem.kur(model, n, yer);
    },
    detach() { if (grup.parent) grup.parent.remove(grup); M = null; },
    goz: v(),      // dümencinin gözü (tekne ekseninde, model birimi)
    // s: tekne durumu, dt: geçen süre, t: zaman, W: teknenin dünya matrisi
    // g.rig: arma (halat uçları ele oradan bağlanır); g.benim: dümencinin gözünden bakılıyor (başı çizilmez); g.kam, g.odak: derste kamera ile gösterilen parça arasına giren kişi silikleşir
    update(s, dt, t, W, g) {
      if (!M || !api.acik) { grup.visible = false; for (let i = 0; i < KN_MAX; i++) U.uKisiA.value[i].set(0, 0, 0, 0); return; } grup.visible = true; const e = W.elements, l0 = Math.hypot(e[0], e[1], e[2]), l1 = Math.hypot(e[4], e[5], e[6]), l2 = Math.hypot(e[8], e[9], e[10]); up.set(e[1] / l0, e[5] / l1, e[9] / l2);      // dünya düşeyi, tekne ekseninde
      const cr = clamp(s.crew || 0, -1, 1), P = PLAN, ani = !O[0].kur;
      C.s = s; C.sallanti += (clamp(Math.abs(s.dphi || 0) * 1.1 + Math.abs(s.dpitch || 0) * 1.6, 0, 1) - C.sallanti) * Math.min(1, dt * 1.5); gem.update(s, ani ? 0 : dt, t, g && g.rig);
      for (let i = 0; i < api.n; i++) {
        const k = K[i], o = i ? S[i] : O[0];
        if (!i) {      // dümenci
          const hedef = clamp(cr * 1.7 - 0.75 * (1 - Math.min(1, Math.abs(cr) * 1.6)), -1, 1), git = Math.sign(hedef) || 1; let qh = Math.abs(hedef) > 0.25 ? git : o.q > 0 ? 1 : -1; if (ani) o.q = qh; else o.q += clamp(qh - o.q, -dt * 0.95, dt * 0.95);
          const g1 = gur(t + k.faz, i), g2 = gur(t * 0.8 + 31 + k.faz, i + 2), q = o.q, sg = q >= 0 ? 1 : -1; if (api.simit) simitDuz(k, o, s, dt, t, q, g1, g2, ani); else yekeDuz(k, o, s, dt, t, q, sg, g1, g2, g && g.rig); k.poz(o);
        }
        const A = U.uKisiA.value[i], B = U.uKisiB.value[i]; _t.copy(o.p).addScaledVector(o.up, -0.05); _t.x /= kx; _t.y /= ky; _t.z /= kz; _t.applyMatrix4(W); A.set(_t.x, _t.y, _t.z, 0.17); _t.copy(k.bas).addScaledVector(o.gup, -0.10); _t.x /= kx; _t.y /= ky; _t.z /= kz; _t.applyMatrix4(W); B.copy(_t);
        let gr = 1; if (i && g && g.benim && k.bas.distanceTo(K[0].bas) < 0.80) gr = 0;      // dümenci gözünde burnunun dibindeki kişi görüşü kapatmasın
        if (g && g.odak) for (let q2 = 0; q2 <= 12 && gr; q2++) { ta.copy(g.kam).lerp(g.odak, q2 / 12); tb.set(A.x, A.y, A.z); tc.copy(B).sub(tb); const u = clamp(ic.copy(ta).sub(tb).dot(tc) / tc.lengthSq(), -0.2, 1.1); if (tb.addScaledVector(tc, u).distanceTo(ta) < 0.46) gr = 0; }
        const G = k.mesh.material.userData.gor; G.x = ani ? gr : G.x + clamp(gr - G.x, -dt * 5, dt * 5); G.y = i === 0 && g && g.benim ? 1 : 0; A.w *= G.x; k.mesh.visible = G.x > 0.01;
      }
      for (let i = api.n; i < KN_MAX; i++) U.uKisiA.value[i].set(0, 0, 0, 0);
      const R0 = K[0].k.olcek; api.goz.set(0, 1.69 / R0, 0.27 / R0).applyMatrix4(K[0].B.bas); api.goz.x /= kx; api.goz.y /= ky; api.goz.z /= kz; O[0].kur = true; void P;
    },
  };
  const el = (o, i, p, a, b) => { o.el[i].copy(p); o.elA[i].copy(a).normalize(); o.elB[i].copy(b).normalize(); };
  const ic = v(), ta = v(), tb = v(), tc = v();

  // simitte ayakta: rüzgârüstündeki simidin arkasında, eller çemberde; tekne yatınca ağırlık merkezi ayakların üstünde kalır
  function simitDuz(k, o, s, dt, t, q, g1, g2, ani) {
    const L = api.simit, W = L.length > 1 ? L[q > 0 ? L.length - 1 : 0] : L[0], hx = W.x + (L.length > 1 ? 0 : clamp(q, -1, 1) * 0.10); o.sx = ani ? hx : o.sx + clamp(hx - o.sx, -dt * 0.9, dt * 0.9); const uz = Math.abs(o.sx - hx), tut = 1 - smoothstep(0.10, 0.42, uz), z = W.z + 0.44, y = gv(o.sx, z), adim = Math.sin(t * 6.5) * (1 - tut);
    o.ust[0] = o.ust[1] = 0; o.up.copy(up).lerp(_Y, 0.12).normalize(); o.on.set(0, 0, -1); o.p.set(o.sx, y, z).addScaledVector(o.up, k.L.legen - 0.035 - 0.02 * (1 + g1) - 0.03 * (1 - tut)); o.gup.copy(o.up).add(ta.set(0.05 * g1, 0, -0.10 + 0.03 * g2)).normalize(); o.gon.set(0.10 * g1, 0, -1); o.bup.copy(o.gup).lerp(_Y, 0.1); o.bak.set(0.28 * g2 + 0.25 * (s.boom || 0), 0.10 + 0.14 * g1, -1);
    // el çemberle birlikte yürür, bilek zorlanınca bırakıp yeniden tutar
    const don = (s.rudder || 0) * 2.4, a0 = ((don + 0.6) % 1.2 + 1.2) % 1.2 - 0.6; o.w = ani ? a0 : o.w + clamp(a0 - o.w, -dt * 4, dt * 4); const R = W.R;
    [-1, 1].forEach((yn, i) => { const th = yn * 0.98 + o.w, sx = Math.sin(th), cy = Math.cos(th); ta.set(W.x + R * sx, W.y + R * cy, W.z + 0.012); tb.set(o.sx + yn * 0.24, o.p.y - 0.05, o.p.z - 0.14); ta.lerp(tb, 1 - tut); tc.set(-yn * 0.18, -0.22 - 0.5 * (1 - tut), -1); el(o, i, ta, tc, ic.set(-yn * Math.abs(cy) - 0.0, Math.abs(sx) + 0.05, 0).lerp(tb.set(0, 0.1, -1), 1 - tut)); o.dir[i].set(yn * 0.75, -0.75, 0.35); });
    [-1, 1].forEach((yn, i) => { const x = o.sx + yn * 0.17, zz = z + yn * 0.05 + adim * yn * 0.12; o.ay[i].set(x, gv(x, zz) + k.L.bilek + Math.max(0, adim * yn) * 0.06, zz); o.ayOn[i].set(yn * 0.22, 0, -1); o.diz[i].set(yn * 0.15, 0, -1); });
  }

  // oturuş: leğen oturakta, sırt kolçağa yakın, ayaklar karşıda; yan değiştirirken eğilerek ortadan geçer
  function oturus(k, o, z, q, sg, ek) {
    const P = PLAN, s0 = clamp(sOfZ(z / kz), 0.02, 0.98), f = featureAt(s0), b = halfBeam(s0), acik = !P.ic, xo = acik ? Math.min(b * kx - 0.20, f.hw * kx + 0.16) : Math.max(P.ic * kx + 0.13, f.hw * kx - 0.21), yo = gv(xo, z), ot = smoothstep(0.50, 0.96, Math.abs(q)), tab = gv(0, z), xa = acik ? 0.36 : Math.max(0.10, P.ic * kx - 0.13);
    const r = smoothstep(0, 0.9, Math.abs(q)); ta.set(sg * xo, yo + 0.105, z); tb.set(q * xo * 0.8, tab + 0.72 + 0.06 * Math.cos(q * 3.1), z - 0.05); o.p.copy(tb).lerp(ta, ot);
    o.up.copy(_Y).lerp(up, 0.62).normalize(); o.up.addScaledVector(ta.set(sg, 0, 0), ot * 0.16); o.up.normalize(); ta.set(-sg, 0, ek.on).normalize(); o.on.set(0, 0, -1).lerp(ta, ot).normalize(); o.gup.copy(_Y).lerp(up, 0.80).addScaledVector(ta.set(-sg * 0.10 * ot, 0, -0.55 * (1 - ot)), 1).normalize(); o.bup.copy(up).lerp(_Y, 0.3).normalize();
    [-1, 1].forEach((yn, i) => { const c = ge().crossVectors(_Y, o.on).multiplyScalar(-yn), za = z + (sg > 0 ? -1 : 1) * 0 + c.z * 0.15 - 0.02, x = lerp(q * xo * 0.7 + yn * -0.12, sg * xa + c.x * 0.05, ot); o.ay[i].set(x, gv(x, za) + k.L.bilek, za + (1 - ot) * yn * 0.10); o.ayOn[i].copy(o.on).addScaledVector(c, 0.15); o.diz[i].copy(o.on).multiplyScalar(0.8).add(ta.set(0, 0.75, 0)).addScaledVector(c, 0.18); }); void r; return { ot, xo, yo, tab };
  }
  // yekede: rüzgârüstünde oturur, bir el yekede ya da uzatmada, öbürü ana ıskotada
  function yekeDuz(k, o, s, dt, t, q, sg, g1, g2, rig) {
    const Y = M.yeke, a = (s.rudder || 0) * 0.6, L = Y.L * kz; ta.set(-Y.L * Math.sin(a) * kx, Y.uc * ky, (Y.z - Y.L * Math.cos(a)) * kz); const uc = ge().copy(ta), z = clamp(uc.z + (Y.uzatma ? 0.16 : 0.30), 0.4, 3.2 * kz), O_ = oturus(k, o, z, q, sg, { on: -0.62 }), ot = O_.ot; void L;
    o.gon.copy(o.on).add(ta.set(0.08 * g1, 0, -0.35)).normalize(); o.bak.set(-sg * (0.10 + 0.25 * g2), 0.12 + 0.12 * g1, -1).normalize(); const onde = sg > 0 ? 1 : 0;      // yekeye yakın el: iskelede oturanın sağ eli... yüzü içeri dönük oturanın kıç yanındaki eli
    const yk = 1 - onde; tb.copy(o.p).addScaledVector(o.on, 0.30).add(tc.set(0, 0.24, 0)); let tut = ge(); if (Y.uzatma) { const d = ge().copy(tb).sub(uc), l = d.length(); tut.copy(uc).addScaledVector(d.divideScalar(l || 1), Math.min(l, 0.62)); Y.uzatma.uc = [uc.x / kx, uc.y / ky, uc.z / kz]; Y.uzatma.el = [tut.x / kx, tut.y / ky, tut.z / kz]; ic.copy(d); } else { tut.copy(uc).lerp(tc.set(0, Y.y * ky, Y.z * kz), 0.10); ic.set(Math.sin(a), -0.1, Math.cos(a)); }
    ta.copy(tut).sub(ge().copy(k.gogus.lengthSq() ? k.gogus : o.p)).normalize(); ta.y -= 0.25; el(o, yk, tut, ta, ic.dot(tb.set(0, 0, -1)) < 0 ? ic.multiplyScalar(-1) : ic); o.dir[yk].set(0, -1, 0).addScaledVector(o.on, -0.3);
    const c = ge().crossVectors(_Y, o.on).multiplyScalar(onde ? -1 : 1); ta.copy(o.p).addScaledVector(o.on, 0.33).addScaledVector(c, 0.12).add(tb.set(0, 0.15, 0)); el(o, onde, ta, tb.copy(o.on).add(tc.set(0, -0.3, 0)), ge().copy(c).negate()); o.dir[onde].copy(c).multiplyScalar(0.8).add(tb.set(0, -0.6, 0));
    // ana ıskota dümencinin elindeyse: boştaki el ıskotayı çeker, yeke eli tutarken öne uzanıp yeniden kavrar
    const A = api.anaD ? gem.anaIs() : null; o.cek += clamp((A && A.t < 1.6 ? 1 : 0) - o.cek, -dt * 2.2, dt * 3.5); o.ust[onde] = ot * (1 - o.cek); o.ust[yk] = 0;
    if (A && o.cek > 0.01) { o.cf += clamp(A.hiz / 0.60, -1.3, 1.5) * dt; const u = ((o.cf % 1) + 1) % 1, x = u < 0.58 ? smoothstep(0, 1, u / 0.58) : 1 - smoothstep(0, 1, (u - 0.58) / 0.42), gs = ge().copy(o.p).addScaledVector(o.gup, 0.34).addScaledVector(o.on, 0.20), L = ge().copy(gs).sub(A.W), l = L.length() || 1; L.divideScalar(l); const p = ge().copy(A.W).addScaledVector(L, lerp(Math.max(0.10, l - 0.42), l - 0.03, x)); o.el[onde].lerp(p, o.cek); o.elA[onde].lerp(ge().copy(p).sub(ge().copy(o.p).addScaledVector(o.gup, 0.47)).normalize(), o.cek).normalize(); o.elB[onde].lerp(ge().copy(L).negate(), o.cek).normalize(); if (rig && o.cek > 0.7) { const e = o.el[onde], y = ge(o.p.x * 0.55, 0, o.p.z - 0.15); y.y = gv(y.x, y.z) + 0.02; rig.tut[A.key] = [e, ge().copy(e).addScaledVector(L, 0.05), y].map((w) => [w.x / kx, w.y / ky, w.z / kz]); } }
    void ot; void zOfS;
  }
  return api;
}
