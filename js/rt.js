// Işın izleme (ray tracing) çekirdeği: gölgelendirici içinde analitik ışın kesişimleri.
// Yelkenler dört üçgen, direk ve bumba kapsül, gövde elipsoit + analitik karina, şamandıralar küre.
// Kullanım: su yüzeyindeki yansıma ve kırılma, teknenin kendi üstündeki ve sudaki gölgeler,
// sis içindeki gölge hüzmeleri, bir sekmeli dolaylı ışık (path tracing örneklemesi).
import { THREE, uni } from './lib.js';
import { HULL_GLSL } from './hull.js';

export function initRTUniforms() {
  const tri = []; for (let i = 0; i < 18; i++) tri.push(new THREE.Vector3(0, -100, 0));
  uni('uTri', tri);
  uni('uBoatInv', new THREE.Matrix4()); uni('uBoatMat', new THREE.Matrix4());
  uni('uBoatSphere', new THREE.Vector4(0, 5, 0, 8));
  uni('uMastA', new THREE.Vector3()); uni('uMastB', new THREE.Vector3());
  uni('uBoomA', new THREE.Vector3()); uni('uBoomB', new THREE.Vector3());
  uni('uHullC', new THREE.Vector3(0, 0.12, -0.2)); uni('uHullR', new THREE.Vector3(1.22, 0.74, 3.85));
  uni('uKeelC', new THREE.Vector3(0, -0.98, -0.12)); uni('uKeelR', new THREE.Vector3(0.10, 0.62, 0.52));
  const sph = [], col = [];
  for (let i = 0; i < 6; i++) { sph.push(new THREE.Vector4(0, -100, 0, 0)); col.push(new THREE.Vector3(1, 0.4, 0.1)); }
  uni('uObjSph', sph); uni('uObjCol', col);
  uni('uLhA', new THREE.Vector4(0, -100, 0, 1)); uni('uLhB', new THREE.Vector4(0, -90, 0, 1));
  uni('uRTOn', 1); uni('uSailTrans', 0.22); uni('uFrame', 0); uni('uSoft', 1);
  uni('uSailUp', new THREE.Vector3(1, 1, 0));     // ana yelken / flok / balon basılı mı (0..1)
  // tekneye göre değişenler: boy ölçeği (direk ve bumba kalınlığı için), yelken bezi, borda ve karina boyası
  uni('uBoatK', 1); uni('uSailCol', new THREE.Vector3(0.86, 0.85, 0.80)); uni('uBalCol', new THREE.Vector3(0.8, 0.4, 0.2)); uni('uHullCol', new THREE.Vector3(0.88, 0.88, 0.85)); uni('uFoulCol', new THREE.Vector3(0.30, 0.055, 0.05));
}
export const RT_UNIS = ['uTri', 'uBoatInv', 'uBoatMat', 'uBoatSphere', 'uMastA', 'uMastB', 'uBoomA', 'uBoomB', 'uHullC', 'uHullR',
  'uKeelC', 'uKeelR', 'uObjSph', 'uObjCol', 'uLhA', 'uLhB', 'uRTOn', 'uSailTrans', 'uFrame', 'uSoft', 'uSailUp', 'uHf0', 'uHf1', 'uHf2', 'uHf3', 'uBoatK', 'uSailCol', 'uBalCol', 'uHullCol', 'uFoulCol'];

export const RT_GLSL = HULL_GLSL + /* glsl */`
uniform vec3 uTri[18];
uniform mat4 uBoatInv, uBoatMat;
uniform vec4 uBoatSphere;
uniform vec3 uMastA, uMastB, uBoomA, uBoomB, uHullC, uHullR, uKeelC, uKeelR;
uniform vec4 uObjSph[6]; uniform vec3 uObjCol[6];
uniform vec4 uLhA, uLhB;
uniform float uRTOn, uSailTrans, uFrame, uSoft, uBoatK;
uniform vec3 uSailCol, uBalCol, uHullCol, uFoulCol;
uniform vec3 uSailUp;

float rtNoise(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }

// Möller–Trumbore. e: dış kenarlara barisentrik uzaklık (ortak köşegen a-c sayılmaz)
float rayTri(vec3 ro, vec3 rd, vec3 a, vec3 b, vec3 c, out float e) {
  e = 0.0;
  vec3 e1 = b - a, e2 = c - a, pv = cross(rd, e2);
  float det = dot(e1, pv);
  if (abs(det) < 1e-7) return -1.0;
  float inv = 1.0 / det;
  vec3 tv = ro - a;
  float u = dot(tv, pv) * inv;
  if (u < 0.0 || u > 1.0) return -1.0;
  vec3 qv = cross(tv, e1);
  float v = dot(rd, qv) * inv;
  if (v < 0.0 || u + v > 1.0) return -1.0;
  float t = dot(e2, qv) * inv;
  e = min(v, 1.0 - u - v);
  return t > 1e-3 ? t : -1.0;
}
// Pürüzlü yansıma: piksel altında kalan çırpıntı yansıyan ışını bir koni kadar dağıtır. Koninin üçgeni ne kadar örttüğü, isabet noktasının
// kenarlara uzaklığından bulunur; rastgele ışın yoktur, sudaki yelken yansıması karıncalanmaz. rg: eğim dağılımının genişliği.
float coneTri(vec3 ro, vec3 rd, vec3 a, vec3 b, vec3 c, float rg, out float t) {
  vec3 e1 = b - a, e2 = c - a, N = cross(e1, e2); float A2 = max(dot(N, N), 1e-6), dn = dot(N, rd); t = -1.0; if (abs(dn) < 1e-6) return 0.0;
  t = dot(N, a - ro) / dn; if (t < 1e-3) return 0.0;
  vec3 q = ro + rd * t - a; float A = sqrt(A2), wc = dot(cross(e1, q), N) / A2, wb = dot(cross(q, e2), N) / A2;
  float d = min(min(wc * A / length(e1), wb * A / length(e2)), (1.0 - wb - wc) * A / length(e2 - e1)), k = 0.012 + rg * t * 1.5, ri = A / (length(e1) + length(e2) + length(e2 - e1)); return smoothstep(-k, k, d) * min(1.0, 2.0 * ri / k);      // koni üçgenden büyükse örtme payı küçülür (ışık çoğalmaz)
}
float rayCapsule(vec3 ro, vec3 rd, vec3 pa, vec3 pb, float r) {
  vec3 ba = pb - pa, oa = ro - pa;
  float baba = dot(ba, ba), bard = dot(ba, rd), baoa = dot(ba, oa), rdoa = dot(rd, oa), oaoa = dot(oa, oa);
  float a = baba - bard * bard, b = baba * rdoa - baoa * bard, c = baba * oaoa - baoa * baoa - r * r * baba;
  float h = b * b - a * c;
  if (h >= 0.0 && a > 1e-6) {
    float t = (-b - sqrt(h)) / a, y = baoa + t * bard;
    if (y > 0.0 && y < baba) return t;
    vec3 oc = (y <= 0.0) ? oa : ro - pb;
    b = dot(rd, oc); c = dot(oc, oc) - r * r; h = b * b - c;
    if (h > 0.0) return -b - sqrt(h);
  }
  return -1.0;
}
float rayEllipsoid(vec3 ro, vec3 rd, vec3 c, vec3 rad, out vec3 nrm) {
  nrm = vec3(0.0, 1.0, 0.0);
  vec3 o = (ro - c) / rad, d = rd / rad;
  float a = dot(d, d), b = dot(o, d), cc = dot(o, o) - 1.0, h = b * b - a * cc;
  if (h < 0.0) return -1.0;
  float t = (-b - sqrt(h)) / a;
  if (t < 0.0) return -1.0;
  nrm = normalize((o + d * t) / rad);
  return t;
}
bool rtNearBoat(vec3 p, vec3 d, float pad) {
  vec3 oc = uBoatSphere.xyz - p;
  float tca = dot(oc, d), r = uBoatSphere.w + pad;
  return (dot(oc, oc) - tca * tca < r * r) && (tca > -r);
}
// güneş diski içinde piksel ve kareye göre değişen yön: yumuşak gölge zamansal biriktirmeyle yakınsar
vec3 rtJitterDir(vec3 L, vec2 px) {
  float a = rtNoise(px + uFrame * 5.588238) * 6.2831853;
  float rr = sqrt(rtNoise(px.yx * 1.37 + 17.0 + uFrame * 3.117)) * 0.011 * uSoft;
  vec3 t1 = normalize(cross(L, vec3(0.0, 1.0, 0.12))), t2 = cross(L, t1);
  return normalize(L + (t1 * cos(a) + t2 * sin(a)) * rr);
}
// mask bitleri: 1 ana yelken, 2 flok ve balon, 4 direk + bumba, 8 gövde
float rtShadow(vec3 p, vec3 L, vec2 px, int mask) {
  if (uRTOn < 0.5 || !rtNearBoat(p, L, 0.0)) return 1.0;
  vec3 Ld = rtJitterDir(L, px);
  float vis = 1.0, e;
  for (int i = 0; i < 6; i++) {
    if (i < 2 && ((mask & 1) == 0 || uSailUp.x < 0.5)) continue;
    if (i >= 2 && ((mask & 2) == 0 || (i < 4 ? uSailUp.y : uSailUp.z) < 0.5)) continue;
    float t = rayTri(p, Ld, uTri[3 * i], uTri[3 * i + 1], uTri[3 * i + 2], e);
    if (t > 0.0) vis = min(vis, mix(1.0, uSailTrans, smoothstep(0.0, 0.015, e)));
  }
  if ((mask & 4) != 0) {
    if (rayCapsule(p, Ld, uMastA, uMastB, 0.065 * uBoatK) > 0.0) vis = min(vis, 0.04);
    if (rayCapsule(p, Ld, uBoomA, uBoomB, 0.085 * uBoatK) > 0.0) vis = min(vis, 0.04);
  }
  if ((mask & 8) != 0) {
    vec3 n; vec3 lo = (uBoatInv * vec4(p, 1.0)).xyz, ld = mat3(uBoatInv) * Ld;
    if (rayEllipsoid(lo, ld, uHullC, uHullR, n) > 0.0) vis = 0.0;
  }
  return vis;
}
vec3 rtShadeBez(vec3 bez, vec3 n, vec3 rd, vec3 keyDir, vec3 keyCol, vec3 amb) {
  if (dot(n, rd) > 0.0) n = -n;
  float ndl = dot(n, keyDir);
  // dolaylı ışık: düşey yüzey ufuk parlaklığını ve denizden/güverteden seken ışığı da alır (doğrudan görünümle aynı düzey)
  return bez * (keyCol * (max(ndl, 0.0) * 0.30 + max(-ndl, 0.0) * 0.11 + 0.05) + amb * 1.5);
}
vec3 rtShadeSail(vec3 n, vec3 rd, vec3 keyDir, vec3 keyCol, vec3 amb) { return rtShadeBez(uSailCol, n, rd, keyDir, keyCol, amb); }
// yansıyan ışın: rgb = örtme oranıyla çarpılmış ışıma, a = örtme oranı. rg: yansıtan yüzeyin pürüzü (0 ayna)
vec4 rtTrace(vec3 p, vec3 R, vec3 keyDir, vec3 keyCol, vec3 amb, float rg) {
  if (uRTOn < 0.5) return vec4(0.0);
  float tBest = 1e9, al = 0.0; vec3 col = vec3(0.0);
  if (rtNearBoat(p, R, 0.0)) {
    for (int q = 0; q < 3; q++) {
      if ((q == 0 ? uSailUp.x : q == 1 ? uSailUp.y : uSailUp.z) < 0.5) continue; float cv = 0.0, t; vec3 sh = vec3(0.0);
      for (int k = 0; k < 2; k++) { int i = q * 2 + k; vec3 a = uTri[3 * i], b = uTri[3 * i + 1], c = uTri[3 * i + 2]; float w = coneTri(p, R, a, b, c, rg, t); if (w > 0.001) { sh += rtShadeBez(q < 2 ? uSailCol : uBalCol, normalize(cross(b - a, c - a)), R, keyDir, keyCol, amb) * w; cv += w; } }
      if (cv > 0.001) { sh /= cv; cv = min(cv, 1.0); col = col * (1.0 - cv) + sh * cv; al = cv + al * (1.0 - cv); }
    }
    float mr = 0.075 * uBoatK, mg = mr + rg * length(0.5 * (uMastA + uMastB) - p) * 0.5, tm = rayCapsule(p, R, uMastA, uMastB, mg);
    if (tm > 0.0) { float w = min(1.0, 1.4 * mr / mg); col = col * (1.0 - w) + vec3(0.60, 0.62, 0.66) * (keyCol * 0.14 + amb * 1.4) * w; al = w + al * (1.0 - w); }
#ifndef TEKNE_YANSI
    vec3 n; vec3 lo = (uBoatInv * vec4(p, 1.0)).xyz, ld = mat3(uBoatInv) * R;
    float th = rayEllipsoid(lo, ld, uHullC, uHullR, n);
    if (th > 0.0 && th < tBest) {
      tBest = th; vec3 hp = lo + ld * th; vec3 nw = normalize(n * mat3(uBoatInv));         // tekne eksenlere göre farklı ölçeklenmiş olabilir: normal ters devrikle döner
      vec3 alb = hp.y > 0.16 ? uHullCol : vec3(0.05, 0.09, 0.17);                         // borda boyası, altında su hattı şeridi
      col = alb * (keyCol * (max(dot(nw, keyDir), 0.0) * 0.30 + 0.05) + amb * 1.5); al = 1.0;
    }
#endif
  }
  for (int i = 0; i < 6; i++) {
    vec4 s = uObjSph[i];
    if (s.w <= 0.0) continue;
    vec3 o = p - s.xyz; float b = dot(o, R), c = dot(o, o) - s.w * s.w, h = b * b - c;
    if (h > 0.0) {
      float t = -b - sqrt(h);
      if (t > 0.0 && t < tBest) { tBest = t; vec3 n = normalize(o + R * t); col = uObjCol[i] * (keyCol * max(dot(n, keyDir), 0.0) * 0.30 + amb); al = 1.0; }
    }
  }
  float tl = rayCapsule(p, R, uLhA.xyz, uLhB.xyz, uLhA.w);
  if (tl > 0.0 && tl < tBest) { tBest = tl; col = vec3(0.78, 0.62, 0.58) * (keyCol * 0.14 + amb); al = 1.0; }
  return vec4(col, al);
}
// kırılan ışın: su altındaki karina, salma ve bulb. rgb = renk, a = görünürlük
vec4 rtUnder(vec3 p, vec3 T, vec3 keyCol, vec3 amb) {
  if (uRTOn < 0.5 || !rtNearBoat(p, T, -1.5 * uBoatK)) return vec4(0.0);
  // lo, ld tekne ekseninde (model ölçüsü); ld boylanmadığı için t dünya metresidir. Adımlar tekne boyuyla büyür.
  vec3 lo = (uBoatInv * vec4(p, 1.0)).xyz, ld = mat3(uBoatInv) * T;
  float tHit = -1.0; vec3 col = vec3(0.0);
  float t = 0.03 * uBoatK;
  for (int i = 0; i < 14; i++) {
    vec3 q = lo + ld * t;
    float s = (3.55 - q.z) / 7.6;
    float hw = hullHalfWidth(s, q.y);
    if (hw > 0.0 && abs(q.x) < hw) { tHit = t; break; }
    float dEst = hw > 0.0 ? abs(q.x) - hw : 0.25;
    t += clamp(dEst * 0.7, 0.035, 0.3) * uBoatK;
    if (t > 3.2 * uBoatK) break;
  }
  vec3 n;
  float tk = rayEllipsoid(lo, ld, uKeelC, uKeelR, n);
  vec3 alb = uFoulCol;
  if (tk > 0.0 && (tHit < 0.0 || tk < tHit)) { tHit = tk; alb = uFoulCol * 0.75; }
  if (tHit < 0.0) return vec4(0.0);
  float depth = max(-(lo.y + ld.y * tHit), 0.0) * uBoatK;
  vec3 tint = exp(-vec3(0.55, 0.14, 0.10) * (tHit + depth * 1.3));
  col = alb * (keyCol * 0.16 + amb * 0.9) * tint;
  return vec4(col, exp(-tHit * 0.22));
}
`;
