// Mürettebat: dümenci ve ekip. Gövdeler MakeHuman temel ağından üretilir (tools/assets/insan.py; CC0). Duruş her karede hesaplanır:
// leğen ve göğüs dengeye göre dikleşir, eller simidi, yekeyi ya da dizi bulur, ayaklar tabana basar (iki kemikli ters kinematik).
// Ekibin güvertedeki işi, yürüyüşü ve oturuşu gemici.js'dedir. Bütün ölçüler gerçek metredir: insan tekneyle birlikte büyümez.
import { THREE, U, clamp, lerp, smoothstep } from './lib.js';
import { RIG, patchMaterial, deckY } from './boatmodel.js';
import { PLAN, featureAt } from './guverte.js';
import { sOfZ, zOfS, halfBeam } from './hull.js';
import { loadBin, loadTexture } from './assets.js';
import { createGemici, spec } from './gemici.js';

const v = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const KN_MAX = 4;      // güverteye gölgesi düşen en çok kişi

// Yüzeyin türü (tur): 0 kumaş, 1 yüz ve boyun, 2 el, kol, bacak, 3 gözlük camı, 4 ayakkabı, 5 şapka, 6 saç ve kaş (alfa), 7 göz, 8 gözlük çerçevesi, 9 can yeleği
const KISI_VAR = /* glsl */`
varying vec3 vBind; varying float vTur; uniform vec4 uAgiz; uniform vec3 uKG, uBasY;      // uKG: görünürlük, dümencinin gözünden bakılıyor, gözlük takılı; uBasY: başın tepesi (bağ duruşunda)
float kisiPur(float t) { return t < 0.5 ? 0.86 : t < 1.5 ? 0.50 : t < 2.5 ? 0.54 : t < 3.5 ? 0.06 : t < 4.5 ? 0.50 : t < 5.5 ? 0.84 : t < 6.5 ? 0.58 : t < 7.5 ? 0.10 : t < 8.5 ? 0.32 : 0.52; }`;

// ad: ekip.bin içindeki kişi. Sıra: dümenci, sonra ekip
const TAKIM = ['kaptan', 'kadin', 'genc', 'adam'];
let BUF = null, OFS = 0; const AG = new Map(), DOKU = new Map();
// kişinin o kılıktaki ağı (yaz: hafif giysi; kis: yelkenci ceketi, can yeleği, eldiven)
function ag(k, kl) {
  const key = k.ad + kl; if (AG.has(key)) return AG.get(key); const q = k.kilik[kl], n = q.n, o = (i) => OFS + q.of[i], g = new THREE.BufferGeometry(), P = new Float32Array(n * 3), N = new Float32Array(n * 3), T = new Float32Array(n), p = new Uint16Array(BUF, o(0), n * 3), a = new Int8Array(BUF, o(1), n * 4);
  for (let i = 0; i < n; i++) { for (let c = 0; c < 3; c++) { P[i * 3 + c] = q.mn[c] + p[i * 3 + c] / 65535 * (q.mx[c] - q.mn[c]); N[i * 3 + c] = a[i * 4 + c] / 127; } T[i] = a[i * 4 + 3]; }
  // şapkalıda saç kasketin altında kalır: kenarın üstündeki teller içeri çekilir
  { let ust = -1, cz = 0, c = 0, ry = 9; for (let i = 0; i < n; i++) if (T[i] === 5) ust = Math.max(ust, P[i * 3 + 1]); if (ust > 0) { for (let i = 0; i < n; i++) if (T[i] === 5 && P[i * 3 + 1] > ust - 0.05) { cz += P[i * 3 + 2]; c++; } cz /= Math.max(c, 1); for (let i = 0; i < n; i++) if (T[i] === 5 && P[i * 3 + 2] < cz) ry = Math.min(ry, P[i * 3 + 1]);
    for (let i = 0; i < n; i++) if (T[i] === 6) { const u = clamp((P[i * 3 + 1] - ry + 0.014) / 0.034, 0, 1), f = u * u * (3 - 2 * u); P[i * 3] *= 1 - 0.17 * f; P[i * 3 + 2] = cz + (P[i * 3 + 2] - cz) * (1 - 0.17 * f); P[i * 3 + 1] -= 0.018 * f; } } }
  g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setAttribute('tur', new THREE.BufferAttribute(T, 1)); g.setAttribute('uv', new THREE.BufferAttribute(new Uint16Array(BUF.slice(o(2), o(2) + n * 4)), 2, true)); g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(new Uint16Array(new Uint8Array(BUF, o(3), n * 4)), 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(new Uint8Array(BUF.slice(o(4), o(4) + n * 4)), 4, true));
  // üç ayrıntı düzeyi aynı köşeleri kullanır: yakında bütün üçgenler, uzaklaştıkça seyrek listeler
  g.userData.ix = [new THREE.BufferAttribute(new Uint16Array(BUF.slice(o(5), o(5) + q.ucgen * 6)), 1), ...(q.uz || []).map(([y, u]) => new THREE.BufferAttribute(new Uint16Array(BUF.slice(OFS + y, OFS + y + u * 6)), 1))]; g.userData.du = 0; g.setIndex(g.userData.ix[0]); g.boundingSphere = new THREE.Sphere(v(0, 0.9, 0), 3); AG.set(key, g); return g;
}
const dokular = (kl) => { if (!DOKU.has(kl)) DOKU.set(kl, Promise.all([loadTexture(`ekip_${kl}_renk.webp`, { srgb: true }), loadTexture(`ekip_${kl}_dik.webp`)])); return DOKU.get(kl); };

export async function loadCrew(kilik = 'yaz') {
  hazirla(); const [buf, dk] = await Promise.all([loadBin('ekip.bin'), dokular(kilik)]); const n = new DataView(buf).getUint32(0, true), D = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n))); BUF = buf; OFS = 4 + n; return createCrew(D, kilik, dk);
}

function malzeme(dk) {
  const m = patchMaterial(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, metalness: 0, map: dk[0], normalMap: dk[1], side: THREE.DoubleSide }), { rt: true, shadowMask: 7, pt: true, gv: 2 }), f0 = m.onBeforeCompile, uG = { value: new THREE.Vector3(1, 0, 1) }, uB = { value: new THREE.Vector3(0, 1.75, 0) }, uA = { value: new THREE.Vector4(1.58, 0.10, 0, 1) };      // uA: ağız çizgisinin yüksekliği, yüzün önü, açıklık, ölçek
  m.customProgramCacheKey = () => 'insan5'; m.onBeforeCompile = (sh) => {
    f0(sh); sh.uniforms.uKG = uG; sh.uniforms.uBasY = uB; sh.uniforms.uAgiz = uA;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float tur; varying vec3 vBind; varying float vTur; uniform vec4 uAgiz;').replace('#include <begin_vertex>', `#include <begin_vertex>
  vBind = position; vTur = tur;
  if (uAgiz.z > 0.001 && tur > 0.5 && tur < 1.5) {      // konuşurken alt çene iner: alt dudak ve çene ucu, boyna doğru söner
    float c = smoothstep(0.003, -0.006, position.y - uAgiz.x) * smoothstep(-0.085, -0.045, position.y - uAgiz.x) * smoothstep(uAgiz.y - 0.045, uAgiz.y + 0.01, position.z) * smoothstep(0.055, 0.025, abs(position.x));
    transformed.y -= 0.009 * uAgiz.z * c; transformed.z -= 0.0035 * uAgiz.z * c; }`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\n' + KISI_VAR)
      .replace('#include <map_fragment>', `
  float kisiN = fract(52.9829189 * fract(dot(floor(gl_FragCoord.xy), vec2(0.06711056, 0.00583715)))); vec4 kisiM = texture2D(map, vMapUv); vec4 kisiD = texture2D(uNoiseTex, vMapUv * 33.0), kisiE = texture2D(uNoiseTex, vMapUv.yx * 71.0 + 0.37);
  if (uKG.y > 0.5 && ((vTur > 0.5 && vTur < 1.5) || (vTur > 2.5 && vTur < 3.5) || (vTur > 4.5 && vTur < 8.5) || vViewPosition.z < 0.31)) discard;
  if (uKG.z < 0.5 && ((vTur > 2.5 && vTur < 3.5) || (vTur > 7.5 && vTur < 8.5))) discard; if (uKG.x < 0.995 && kisiN > uKG.x) discard;
  if (vTur > 5.5 && vTur < 6.5) { if (kisiM.a < 0.34 + 0.30 * kisiN) discard; }
  bool kisiTen = vTur > 0.5 && vTur < 2.5, kisiKumas = vTur < 0.5 || vTur > 8.5 || (vTur > 4.5 && vTur < 5.5);
  // saç: teller başın tepesinden aşağı iner. Tutamlar ve tek tek teller tepe çevresindeki açıya bağlı gürültüden gelir; parlama telin boyunca uzar
  bool kisiSac = vTur > 5.5 && vTur < 6.5; vec3 sacQ = vBind - uBasY; float sacB = length(sacQ.xz) + max(-sacQ.y, 0.0), sacF = atan(sacQ.x, sacQ.z + 1e-5) / 6.2831853, sacL = clamp(log2(max(vViewPosition.z, 0.05) * 1.7), 0.0, 6.0), sacTel = 0.0, sacD = 0.0;
  vec3 sac1 = dFdx(-vViewPosition), sac2 = dFdy(-vViewPosition); vec2 sacG = vec2(dFdx(sacB), dFdy(sacB));
  if (kisiSac) { vec2 u1 = vec2(sacF * 2.0, sacB * 0.8), u2 = vec2(sacF * 7.0 + 0.3, sacB * 1.7); float a1 = textureLod(uNoiseTex, u1, sacL).r, a2 = textureLod(uNoiseTex, u2, sacL + 1.0).g; sacTel = ((a1 - 0.5) * 1.1 + (a2 - 0.5) * 1.0) * (1.0 - smoothstep(4.0, 16.0, vViewPosition.z)); sacD = (textureLod(uNoiseTex, u1 + vec2(0.006, 0.0), sacL).r - a1) * 2.2 + (textureLod(uNoiseTex, u2 + vec2(0.008, 0.0), sacL + 1.0).g - a2) * 1.6; diffuseColor.rgb *= clamp(1.0 + 1.25 * sacTel, 0.35, 1.9); }
  diffuseColor.rgb *= kisiM.rgb; diffuseColor.rgb *= kisiKumas ? 0.90 + 0.12 * kisiD.a + 0.08 * kisiE.r : kisiTen ? 0.94 + 0.07 * kisiD.r + 0.05 * kisiE.a : 1.0;
  float kisiIc = vTur > 0.5 && vTur < 1.5 && (!gl_FrontFacing || (vBind.z < uAgiz.y + 0.004 && vBind.z > uAgiz.y - 0.06 && abs(vBind.x) < 0.015 && abs(vBind.y - uAgiz.x) < 0.018)) ? 1.0 : 0.0;      // ağzın içi: karanlık
  if (vTur > 0.5 && vTur < 1.5 && uAgiz.z > 0.01) diffuseColor.rgb *= 1.0 - 0.86 * smoothstep(0.0055, 0.0018, abs(vBind.y - uAgiz.x + 0.0022)) * smoothstep(0.023, 0.013, abs(vBind.x)) * smoothstep(0.02, 0.30, uAgiz.z) * step(uAgiz.y, vBind.z);`)
      .replace('#include <normal_fragment_maps>', `
  vec3 sacR1 = cross(sac2, normal), sacR2 = cross(normal, sac1), sacT3 = sacR1 * sacG.x + sacR2 * sacG.y; sacT3 *= sign(dot(sac1, sacR1)) / max(length(sacT3), 1e-9);
  { vec3 kn = texture2D(normalMap, vNormalMapUv).xyz * 2.0 - 1.0; kn.y = -kn.y; vec2 kd = vec2(kisiD.r - texture2D(uNoiseTex, vMapUv * 33.0 + vec2(0.006, 0.0)).r, kisiD.r - texture2D(uNoiseTex, vMapUv * 33.0 + vec2(0.0, 0.006)).r); kn.xy = kn.xy * (kisiKumas ? 1.25 : 1.0) + kd * (kisiKumas ? 1.1 : kisiTen ? 0.5 : 0.0); normal = normalize(tbn * kn);
    if (kisiSac) { vec3 sN = cross(normal, sacT3); normal = normalize(normal + sN * clamp(sacD * 1.6, -0.7, 0.7) * (1.0 - smoothstep(3.0, 10.0, vViewPosition.z))); } }`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = kisiPur(vTur) + (kisiTen ? 0.10 * (kisiD.a - 0.5) : 0.0);')
      .replace(/gl_FragColor\.a = 1\.0;/, 'gl_FragColor.a = 0.9;')      // görüntü hattı insanı ayırır: temas gölgesi yerine gölge haritası
      // ten: ışık derinin içinde dağılır, gölge sınırı kızıllaşır. Kumaş: sıyıran ışıkta tüylerin parlaması
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
  #if NUM_DIR_LIGHTS > 0
  { float nl = dot(normal, directionalLights[0].direction), nv = clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0);
    if (kisiTen) { vec3 w = vec3(0.26, 0.12, 0.07), sar = max(vec3(nl) + w, 0.0) / (1.0 + w) - max(nl, 0.0); reflectedLight.directDiffuse += directionalLights[0].color * max(sar, 0.0) * (0.12 + 0.88 * rtVis) * BRDF_Lambert(material.diffuseColor) * vec3(0.75, 0.60, 0.55); }
    else if (kisiSac) { vec3 hv = normalize(directionalLights[0].direction + normalize(vViewPosition)), tt = normalize(sacT3 + normal * (0.10 + sacTel * 0.30)); float th = dot(tt, hv), tp = sqrt(max(1.0 - th * th, 0.0)); reflectedLight.directSpecular *= 0.35; reflectedLight.directDiffuse *= 0.82; reflectedLight.directSpecular += directionalLights[0].color * rtVis * clamp(nl * 1.6 + 0.3, 0.0, 1.0) * (0.028 * pow(tp, 60.0) + material.diffuseColor * 0.065 * pow(tp, 12.0)) * clamp(1.0 + 1.6 * sacTel, 0.2, 2.4); }
    else if (kisiKumas) { float tuy = pow(1.0 - nv, 3.0); reflectedLight.indirectDiffuse *= 1.0 + 0.55 * tuy; reflectedLight.directDiffuse *= 1.0 + 0.35 * tuy; } }
  #endif
  if (kisiIc > 0.5) { reflectedLight.directDiffuse *= 0.05; reflectedLight.indirectDiffuse *= 0.07; reflectedLight.directSpecular *= 0.0; reflectedLight.indirectSpecular *= 0.03; }`);
  };
  m.userData.gor = uG.value; m.userData.bas = uB.value; m.userData.agiz = uA.value; return m;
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
  constructor(D, ad, kilik, dk) {
    const k = D.kisi.find((q) => q.ad === ad); this.k = k; this.E = {}; for (const a of D.kemik) this.E[a] = k.eklem[a].map((p) => v(...p)); this.adlar = D.kemik;
    this.kemik = D.kemik.map(() => { const b = new THREE.Bone(); b.matrixAutoUpdate = false; b.matrixWorldAutoUpdate = false; return b; }); this.B = {}; D.kemik.forEach((a, i) => { this.B[a] = this.kemik[i].matrixWorld; });
this.mesh = new THREE.SkinnedMesh(ag(k, kilik), malzeme(dk)); this.mesh.bindMode = 'detached'; this.mesh.bind(new THREE.Skeleton(this.kemik, D.kemik.map(() => new THREE.Matrix4())), new THREE.Matrix4()); this.mesh.frustumCulled = false; this.mesh.name = 'murettebat'; this.mesh.material.userData.bas.set(0, this.E.bas[1].y + 0.005, this.E.bas[1].z - 0.025);
    // durgun duruşun çerçeveleri
    this.C0 = {}; const E = this.E; for (const s of ['L', 'R']) { const a = E['kol' + s], b = E['onkol' + s], n = v().crossVectors(_t.copy(a[1]).sub(a[0]), v().copy(b[1]).sub(b[0])).normalize(); for (const q of ['kol', 'onkol']) this.C0[q + s] = cerceve(new THREE.Matrix4(), v().copy(E[q + s][1]).sub(E[q + s][0]), n).invert(); this.C0['el' + s] = cerceve(new THREE.Matrix4(), v().copy(E['el' + s][1]).sub(E['el' + s][0]), v(...k.el[s].yan)).invert(); for (const q of ['uyluk', 'baldir']) this.C0[q + s] = cerceve(new THREE.Matrix4(), v().copy(E[q + s][1]).sub(E[q + s][0]), v(1, 0, 0)).invert(); }
    this.L = { kol: E.kolL[0].distanceTo(E.kolL[1]), on: E.onkolL[0].distanceTo(E.onkolL[1]), uy: E.uylukL[0].distanceTo(E.uylukL[1]), ba: E.baldirL[0].distanceTo(E.baldirL[1]), bilek: E.baldirL[1].y, legen: E.kok[0].y, elB: E.elL[0].distanceTo(E.elL[1]) };
    this.R = { g: new THREE.Matrix4(), k: new THREE.Matrix4(), h: new THREE.Matrix4() }; this.q = [new THREE.Quaternion(), new THREE.Quaternion(), new THREE.Quaternion()]; this.gogus = v(); this.bas = v(); this.diz = [v(), v()]; this.kal = [v(), v()]; this.faz = Math.random() * 9; this.agiz = this.mesh.material.userData.agiz; { const g = this.mesh.geometry.attributes, P = g.position, T = g.tur; let zb = -1, yb = 1.6; for (let i = 0; i < P.count; i++) if (T.getX(i) === 1 && Math.abs(P.getX(i)) < 0.012 && P.getZ(i) > zb && P.getY(i) > this.E.bas[0].y - 0.06) { zb = P.getZ(i); yb = P.getY(i); } this.agiz.set(yb - 0.027, zb - 0.045, 0, 1); }      // burnun ucundan bulunur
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

function createCrew(D, kilik0, dk0) {
  const grup = new THREE.Group(); grup.name = 'ekip'; const K = TAKIM.map((ad) => new Kisi(D, ad, kilik0, dk0)); for (const k of K) grup.add(k.mesh);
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
    grup, kisiler: K, gem, acik: true, anaD: false, kilik: kilik0, gozluk: 1,
    // giysi havaya göre: serin, sert ya da yağışlı havada yelkenci ceketi ve can yeleği; dokular inince değişir
    giy(kl) { if (kl === api.kilik || api._giy === kl) return; api._giy = kl; dokular(kl).then((dk) => { if (api._giy !== kl) return; const eski = api.kilik; api.kilik = kl; api._giy = null; for (const k of K) { k.mesh.geometry = ag(k.k, kl); const m = k.mesh.material; m.map = dk[0]; m.normalMap = dk[1]; if (m.userData.base) { m.userData.base.map = dk[0]; m.userData.base.normalMap = dk[1]; } } DOKU.get(eski).then((e) => e.forEach((x) => x.dispose())); DOKU.delete(eski); for (const k of K) ag(k.k, eski).dispose(); }).catch((e) => { api._giy = null; console.warn('giysi yüklenemedi', e); }); },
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
      C.cev = g && g.cev; C.s = s; C.sallanti += (clamp(Math.abs(s.dphi || 0) * 1.1 + Math.abs(s.dpitch || 0) * 1.6, 0, 1) - C.sallanti) * Math.min(1, dt * 1.5); gem.update(s, ani ? 0 : dt, t, g && g.rig);
      for (let i = 0; i < api.n; i++) {
        const k = K[i], o = i ? S[i] : O[0];
        if (!i) {      // dümenci
          const hedef = clamp(cr * 1.7 - 0.75 * (1 - Math.min(1, Math.abs(cr) * 1.6)), -1, 1), git = Math.sign(hedef) || 1; let qh = Math.abs(hedef) > 0.25 ? git : o.q > 0 ? 1 : -1; if (ani) o.q = qh; else o.q += clamp(qh - o.q, -dt * 0.95, dt * 0.95);
          const g1 = gur(t + k.faz, i), g2 = gur(t * 0.8 + 31 + k.faz, i + 2), q = o.q, sg = q >= 0 ? 1 : -1; if (api.simit) simitDuz(k, o, s, dt, t, q, g1, g2, ani); else yekeDuz(k, o, s, dt, t, q, sg, g1, g2, g && g.rig); { const sm = api.simit, mek = sm ? (o.tutE = Math.abs(o.sx - (o.sx0 === undefined ? o.sx : o.sx0)) > 0.004 || Math.abs(s.rudder || 0) > 0.45 ? 2 : o.tutE === 0 || o.tutE === 1 ? o.tutE : (Math.random() < 0.7 ? 0 : 1)) : o.cek > 0.05 || Math.abs(q) < 0.96 ? 2 : sg > 0 ? 0 : 1; o.sx0 = o.sx; gem.dumen(o, k, ani ? 0 : dt, sm ? 0 : Math.atan2(o.on.x, -o.on.z), sg, mek, !!(g && g.benim)); } k.poz(o); gem.yas.esyaCiz(0, o, k);
        }
        const A = U.uKisiA.value[i], B = U.uKisiB.value[i]; _t.copy(o.p).addScaledVector(o.up, -0.05); _t.x /= kx; _t.y /= ky; _t.z /= kz; _t.applyMatrix4(W); A.set(_t.x, _t.y, _t.z, 0.17); _t.copy(k.bas).addScaledVector(o.gup, -0.10); _t.x /= kx; _t.y /= ky; _t.z /= kz; _t.applyMatrix4(W); B.copy(_t);
        let gr = 1; if (i && g && g.benim && k.bas.distanceTo(K[0].bas) < 0.80) gr = 0;      // dümenci gözünde burnunun dibindeki kişi görüşü kapatmasın
        if (g && g.kam && !g.benim) { tb.set(A.x, A.y, A.z); tc.copy(B).sub(tb); const u = clamp(ta.copy(g.kam).sub(tb).dot(tc) / Math.max(tc.lengthSq(), 0.01), -0.1, 1.2); if (tb.addScaledVector(tc, u).distanceTo(g.kam) < 0.66) gr = 0; }      // güverteden bakarken kameraya değecek kadar yaklaşan
        if (g && g.odak) for (let q2 = 0; q2 <= 12 && gr; q2++) { ta.copy(g.kam).lerp(g.odak, q2 / 12); tb.set(A.x, A.y, A.z); tc.copy(B).sub(tb); const u = clamp(ic.copy(ta).sub(tb).dot(tc) / tc.lengthSq(), -0.2, 1.1); if (tb.addScaledVector(tc, u).distanceTo(ta) < 0.46) gr = 0; }
        const G = k.mesh.material.userData.gor; G.x = ani ? gr : G.x + clamp(gr - G.x, -dt * 5, dt * 5); G.y = i === 0 && g && g.benim ? 1 : 0; G.z = api.gozluk; A.w *= G.x; k.mesh.visible = G.x > 0.01;
        if (g && g.kam) { const e = k.mesh.geometry, uz = Math.hypot(g.kam.x - A.x, g.kam.y - A.y, g.kam.z - A.z) * (g.odakK || 1), du = Math.min(e.userData.ix.length - 1, uz > 45 ? 2 : uz > 14 ? 1 : 0); if (du !== e.userData.du) { e.userData.du = du; e.setIndex(e.userData.ix[du]); } }
      }
      for (let i = api.n; i < KN_MAX; i++) U.uKisiA.value[i].set(0, 0, 0, 0);
      const R0 = K[0].k.olcek; api.goz.set(0, 1.69 / R0, 0.27 / R0).applyMatrix4(K[0].B.bas);
      // önünde çalışan biri varsa dümenci başını yana eğip yanından bakar
      { let e = 0; for (let i = 1; i < api.n; i++) { const dx = K[i].bas.x - api.goz.x, f = api.goz.z - K[i].bas.z, gerek = 0.34 + f * 0.24; if (f > 0.3 && f < 3.2 && Math.abs(dx - e) < gerek) e = Math.abs(dx - gerek) < Math.abs(dx + gerek) ? dx - gerek : dx + gerek; } e = clamp(e, -0.75, 0.75); api.egik = ani ? e : (api.egik || 0) + clamp(e - (api.egik || 0), -dt * 0.9, dt * 0.9); api.goz.x += api.egik; api.goz.y -= Math.abs(api.egik) * 0.10; }
      api.goz.x /= kx; api.goz.y /= ky; api.goz.z /= kz; O[0].kur = true; void P;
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
