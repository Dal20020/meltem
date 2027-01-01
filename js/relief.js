// Arazi kabartması: ölçülmüş yüksekliğin (55 m'lik ızgara) altındaki ayrıntı. Yamaç aşağı inen su yarıkları, kireçtaşı basamakları,
// koy ve burun girintileri, kıyıdaki kaya sahanlığı ve yarlar. Ölçüm değildir; ölçülmüş biçime uyarak üretilir.
// Aynı işlev iki dilde yazılıdır: ekran kartında (GLSL) ve işlemcide (JS). Tamsayı karma kullanıldığı için ikisi aynı sonucu verir:
// tekne, evler, ağaçlar ve suyun kıyı köpüğü hep aynı kıyıyı görür.
// Ekran kartı sonucu, kameranın çevresinde iç içe beş karede (1,7 m'den 27 m'ye) dokuya yazar; kamera yol aldıkça yenilenir.
// Yarıkların yöntemi: her ölçekte, eğime dik uzanan kısa oluklar hücre hücre karıştırılır; bir ölçeğin eğimi sonrakinin yönünü belirler
// (Rune Skovbo Johansen ve Clay John'un yazılarında anlattığı fikir; kod buraya özgüdür).
import { THREE, U, uni, clamp } from './lib.js';
import { KAYA_GLSL, KAYA_MAX, createKayalar } from './kayalar.js';

export const REL_N = 1024, REL_L = 5;

const COMMON = /* glsl */`
uint rHash(ivec2 c, uint k) { uint h = uint(c.x) * 374761393u + uint(c.y) * 668265263u + k * 1442695041u; h = (h ^ (h >> 13)) * 1274126177u; return h ^ (h >> 16); }
vec2 rHash2(ivec2 c, uint k) { uint h = rHash(c, k); return vec2(float(h & 65535u), float(h >> 16)) / 65535.0; }
float rGrad(vec2 p, uint k) {              // eğim gürültüsü, yaklaşık -0,7 .. 0,7
  vec2 i = floor(p), f = p - i, w = f * f * f * (f * (f * 6.0 - 15.0) + 10.0); ivec2 c = ivec2(i);
  vec2 a = rHash2(c, k) * 2.0 - 1.0, b = rHash2(c + ivec2(1, 0), k) * 2.0 - 1.0, d = rHash2(c + ivec2(0, 1), k) * 2.0 - 1.0, e = rHash2(c + ivec2(1, 1), k) * 2.0 - 1.0;
  return mix(mix(dot(a, f), dot(b, f - vec2(1.0, 0.0)), w.x), mix(dot(d, f - vec2(0.0, 1.0)), dot(e, f - vec2(1.0, 1.0)), w.x), w.y);
}`;

const OLUK = /* glsl */`
// eğime dik oluklar: (değer, türev x, türev z)
vec3 groove(vec2 p, vec2 t, uint k) {
  vec2 i = floor(p), f = p - i; ivec2 c = ivec2(i); vec3 s = vec3(0.0); float w = 0.0;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    vec2 r = rHash2(c + ivec2(x, y), k), d = f - vec2(float(x), float(y)) - (r * 0.8 + 0.1);
    float e = max(1.0 - dot(d, d) * 0.8264, 0.0), q = 6.2831853 * (0.68 + 0.64 * fract(r.x * 37.0 + r.y * 11.0)), ph = dot(d, t) * q; e *= e * e;
    s += e * vec3(cos(ph), -sin(ph) * q * t); w += e;
  }
  return s / max(w, 1e-4);
}`;
// uzak arazi kendi piksel ayrıntısını bununla kurar (js/terrain.js)
export const OLUK_GLSL = COMMON + OLUK;

const GEN = /* glsl */`
precision highp int;
uniform sampler2D uGeoTex, uGeoNrm, uGeoKaya;
uniform vec4 uGen;                         // köşe (mutlak, m), doku aralığı (m)
const float GC = 54.6875; const vec2 G0 = vec2(-56000.0, -52000.0);
${COMMON}
${KAYA_GLSL}
// kübik süzgeç (Mitchell): değer ve türev ağırlıkları
void cub(float t, out vec4 w, out vec4 d) {
  vec4 x = vec4(1.0 + t, t, 1.0 - t, 2.0 - t), x2 = x * x, x3 = x2 * x;
  w = vec4((-2.3333333 * x3.x + 12.0 * x2.x - 20.0 * x.x + 10.6666667), (7.0 * x3.y - 12.0 * x2.y + 5.3333333), (7.0 * x3.z - 12.0 * x2.z + 5.3333333), (-2.3333333 * x3.w + 12.0 * x2.w - 20.0 * x.w + 10.6666667)) / 6.0;
  d = vec4((-7.0 * x2.x + 24.0 * x.x - 20.0), (21.0 * x2.y - 24.0 * x.y), -(21.0 * x2.z - 24.0 * x.z), -(-7.0 * x2.w + 24.0 * x.w - 20.0)) / 6.0;
}
// ölçülmüş yüzey: yükseklik, kıyıya uzaklık, eğim
void geoC(vec2 P, out vec2 v, out vec2 g, out vec2 gs) {
  vec2 q = (P - G0) / GC - 0.5, i = floor(q), f = q - i; ivec2 c = ivec2(i); vec4 wx, dx, wy, dy; cub(f.x, wx, dx); cub(f.y, wy, dy);
  v = vec2(0.0); g = vec2(0.0); gs = vec2(0.0);
  for (int b = 0; b < 4; b++) {
    vec2 r = vec2(0.0), rx = vec2(0.0);
    for (int a = 0; a < 4; a++) { vec2 s = texelFetch(uGeoTex, clamp(c + ivec2(a - 1, b - 1), ivec2(0), ivec2(2047)), 0).rg; r += s * wx[a]; rx += s * dx[a]; }
    v += r * wy[b]; g += vec2(rx.r * wy[b], r.r * dy[b]); gs += vec2(rx.g * wy[b], r.g * dy[b]);
  }
  g /= GC;
}
${OLUK}
vec2 arazi(vec2 P, float T) {
  vec2 v, g, gs; geoC(P, v, g, gs); float h = v.x, sd = v.y;
  if (sd > 125.0) return vec2(h, sd);
  float urb = texture(uGeoNrm, (P - G0) / 112000.0).a, wild = 1.0 - smoothstep(0.0, 0.05, urb), sl = length(g), steep = smoothstep(0.10, 0.55, sl);
  // kıyı çizgisi: koylar, sivri burunlar, kaya çıkıntıları (yerleşimde yok: rıhtım düzdür). Kıyının dikliği 50 m içeriden okunur.
  float am = wild * (1.0 - smoothstep(50.0, 120.0, abs(sd)));
  if (am > 0.0) {
    vec2 w1, g1, g2; geoC(P - gs / max(length(gs), 1e-3) * (sd + 50.0), w1, g1, g2); steep = mix(steep, smoothstep(0.10, 0.48, length(g1)), am);
    float n1 = rGrad(P / 104.0, 1u), n2 = rGrad(P / 41.0, 2u), cv = n1 * 18.0 + (abs(n1) * 3.2 - 0.62) * 22.0 + n2 * 10.0 + (abs(n2) * 3.2 - 0.62) * 13.0;
    if (T < 6.0) { float n3 = rGrad(P / 15.3, 3u); cv += n3 * 4.0 + (abs(n3) * 3.2 - 0.62) * 5.0; } if (T < 3.0) cv += rGrad(P / 5.3, 4u) * 2.4;
    sd += cv * am * (0.30 + 0.70 * steep);
  }
  float din = -sd;
  if (din > -3.0) {
    float hb = max(h, 0.3); vec4 kt = texture(uGeoKaya, (P - G0) / 112000.0);           // kaya türü: volkanik, marn, filiş, genç lav
    // volkanik kubbeler ve lav dilleri: iri, yuvarlak kabarıklar
    float vk = kt.x + kt.w;
    if (vk > 0.01) { hb += vk * wild * smoothstep(12.0, 90.0, din) * (rGrad(P / 230.0, 60u) * 20.0 + rGrad(P / 83.0, 61u) * 9.0); if (kt.w > 0.01) { hb += kt.w * wild * smoothstep(4.0, 24.0, din) * ((0.40 - abs(rGrad(P / 46.0, 62u)) * 2.0) * 8.0 + (0.40 - abs(rGrad(P / 17.0, 63u)) * 2.0) * 4.0 * step(T, 6.0)); } hb = max(hb, 0.3); }
    // su yarıkları
    float m = smoothstep(0.04, 0.38, sl) * wild * smoothstep(3.0, 45.0, din);
    if (m > 0.002) {
      vec2 gr = g; float a = 13.0 * smoothstep(3.0, 130.0, hb) * (1.0 - 0.28 * kt.x + 0.18 * kt.y - 0.75 * kt.w), L = 190.0, mk = m;
      for (int o = 0; o < 6; o++) {
        float k = smoothstep(2.6, 5.2, L / T); if (k <= 0.0) break;
        vec2 t = vec2(-gr.y, gr.x) / max(length(gr), 1e-4); vec3 q = groove(P / L, t, 10u + uint(o));
        hb += a * mk * k * q.x; gr += a * mk * q.yz / L; mk *= 0.55 + 0.45 * abs(q.x); a *= 0.52; L *= 0.5;
      }
    }
    // kireçtaşı basamakları: katmanlar hafif eğik; dik yamaçta sıra sıra çıkıntı, araları toprak
    float ks = wild * smoothstep(0.22, 0.60, sl) * smoothstep(6.0, 30.0, din) * smoothstep(-0.12, 0.22, rGrad(P / 140.0, 20u)) * (1.0 - 0.96 * vk - 0.70 * kt.y - 0.35 * kt.z);
    if (ks > 0.002 && T < 7.0) {
      float th = 8.5, q = (hb + dot(P, vec2(0.052, -0.037)) + rGrad(P / 60.0, 21u) * 6.0) / th, fq = q - floor(q), st = smoothstep(0.0, 0.30, fq);
      hb += (st - fq) * th * 0.62 * ks * (1.0 - smoothstep(2.5, 7.0, T));
    }
    // taş ve kaya pürüzü
    float ro = wild * (0.25 + 0.75 * smoothstep(0.12, 0.6, sl) + 1.6 * kt.w) * smoothstep(2.0, 14.0, din) * (1.0 + 1.1 * kt.x - 0.55 * kt.y);
    if (T < 5.0) hb += rGrad(P / 9.3, 30u) * 2.1 * ro; if (T < 2.5) hb += rGrad(P / 4.1, 31u) * 0.95 * ro;
    // kıyı kesiti: su kenarında basamak, dar kaya sahanlığı, ardında yar; rıhtımda duvar
    float quay = smoothstep(0.22, 0.45, urb), n1 = rGrad(P / 31.0, 40u), n2 = rGrad(P / 9.7, 41u);
    float gn = smoothstep(0.66, 0.86, urb); hb = mix(hb, min(hb, mix(1.22, hb, smoothstep(14.5 + 14.0 * gn, 52.0 + 16.0 * gn, din))), quay);                                   // rıhtım düzlüğü: yamaç ardında başlar
    float e0 = mix(0.55 + 0.35 * n1, 1.15, quay), w = max(1.3 * T, 0.9), cliff = mix(mix(0.9, 7.5, steep) * clamp(0.75 + 1.3 * n1, 0.2, 1.7), 1.15, quay);
    float wl = mix(1.5 + 5.0 * clamp(0.5 + n2, 0.0, 1.0) * (1.0 - 0.5 * steep), 0.0, quay), rise = 1.0 + cliff * 0.42;
    float land = e0 + 0.35 * n2 * (1.0 - quay) + (max(max(hb, cliff), e0) - e0) * smoothstep(w + wl, w + wl + rise, din);
    land = mix(land, max(hb, 0.35), smoothstep(14.0, 40.0, din));
    h = din < w ? e0 * clamp(din / w, -1.0, 1.0) : land;
    if (din < 0.0) h = e0 * din / w;
  }
  if (din < 0.0) {
    float n3 = rGrad(P / 11.0, 50u), dd = -din, sea = -(0.45 + dd * (0.22 + 0.55 * steep) * (1.0 + 0.8 * n3 * wild));
    h = mix(sea, min(h, v.x), smoothstep(18.0, 60.0, dd));
    float w = max(1.3 * T, 0.9), e0 = 0.45; if (dd < w) h = min(h, -e0 * dd / w);
    float quay = smoothstep(0.22, 0.45, urb); if (quay > 0.0) h = mix(h, min(h, -(3.1 + 0.9 * rGrad(P / 31.0, 40u) + 0.050 * dd) * smoothstep(0.0, w, dd)), quay);      // rıhtım önü taranmıştır: duvar dibinde 2,6–3,6 m
  }
  return vec2(h, sd);
}
vec2 relief(vec2 P, float T) { vec2 r = arazi(P, T); kayalar(P, T, r); return r; }
void main() {
  vec2 P = uGen.xy + (gl_FragCoord.xy - 0.5) * uGen.z; float T = uGen.z, e = T * 0.75;
  vec2 a = relief(P, T); float hx = relief(P + vec2(e, 0.0), T).x, hz = relief(P + vec2(0.0, e), T).x;
  gl_FragColor = vec4(a.x, a.y, (hx - a.x) / e, (hz - a.x) / e);
}`;

// Okuma: land(p) → (yükseklik, kıyıya uzaklık, eğim x, eğim z). p: görüntü ekseninde xz. En ince kareden başlar, kenarda bir üsttekine karışır.
export const LAND_GLSL = /* glsl */`
uniform highp sampler2DArray uRelTex; uniform vec4 uRelO[${REL_L}];
vec4 relAt(vec2 p, int l) { return textureLod(uRelTex, vec3((p - uRelO[l].xy) * uRelO[l].z, uRelO[l].w), 0.0); }
float relEdge(vec2 p, int l) { vec2 u = (p - uRelO[l].xy) * uRelO[l].z - 0.5; return 2.0 * max(abs(u.x), abs(u.y)); }
vec4 land(vec2 p, int l0) {
  for (int l = l0; l < ${REL_L}; l++) {
    float e = relEdge(p, l);
    if (e < 0.98) { vec4 a = relAt(p, l); float k = smoothstep(0.84, 0.97, e); if (k > 0.0 && l + 1 < ${REL_L}) a = mix(a, relAt(p, l + 1), k); return a; }
  }
  vec2 uv = p * uGeoUV.z + uGeoUV.xy; vec2 hg = textureLod(uGeoTex, uv, 0.0).rg, n = textureLod(uGeoNrm, uv, 0.0).xy * 2.0 - 1.0;
  return vec4(hg, -n / sqrt(max(1.0 - dot(n, n), 0.03)));
}
float landH(vec2 p) { return land(p, 0).x; }`;

export const SHORE_GLSL = /* glsl */`
uniform highp sampler2DArray uRelTex; uniform vec4 uRelO[${REL_L}];
vec2 shoreAt(vec2 p) {
  for (int l = 0; l < 4; l++) { vec2 u = (p - uRelO[l].xy) * uRelO[l].z; if (max(abs(u.x - 0.5), abs(u.y - 0.5)) < 0.485) return textureLod(uRelTex, vec3(u, uRelO[l].w), 0.0).rg; }
  return textureLod(uGeoTex, p * uGeoUV.z + uGeoUV.xy, 0.0).rg;
}`;

export const RELIEF_GEN = GEN;

// ---- işlemci tarafı (GEN ile birebir) ----
const im = Math.imul, H = [0, 0];
function h2(x, y, k) { let h = (im(x, 374761393) + im(y, 668265263) + im(k, 1442695041)) | 0; h = im(h ^ (h >>> 13), 1274126177); h = (h ^ (h >>> 16)) >>> 0; H[0] = (h & 65535) / 65535; H[1] = (h >>> 16) / 65535; }
export function gradN(px, py, k) {
  const ix = Math.floor(px), iy = Math.floor(py), fx = px - ix, fy = py - iy, wx = fx * fx * fx * (fx * (fx * 6 - 15) + 10), wy = fy * fy * fy * (fy * (fy * 6 - 15) + 10);
  h2(ix, iy, k); const a = (H[0] * 2 - 1) * fx + (H[1] * 2 - 1) * fy; h2(ix + 1, iy, k); const b = (H[0] * 2 - 1) * (fx - 1) + (H[1] * 2 - 1) * fy;
  h2(ix, iy + 1, k); const c = (H[0] * 2 - 1) * fx + (H[1] * 2 - 1) * (fy - 1); h2(ix + 1, iy + 1, k); const d = (H[0] * 2 - 1) * (fx - 1) + (H[1] * 2 - 1) * (fy - 1);
  const p = a + (b - a) * wx, q = c + (d - c) * wx; return p + (q - p) * wy;
}
const ss = (a, b, x) => { let t = (x - a) / (b - a); t = t < 0 ? 0 : t > 1 ? 1 : t; return t * t * (3 - 2 * t); };
const Q = [0, 0, 0];
function groove(px, py, tx, ty, k) {
  const ix = Math.floor(px), iy = Math.floor(py), fx = px - ix, fy = py - iy; let s = 0, sx = 0, sy = 0, w = 0;
  for (let y = -1; y <= 1; y++) for (let x = -1; x <= 1; x++) {
    h2(ix + x, iy + y, k); const r0 = H[0], r1 = H[1], dx = fx - x - (r0 * 0.8 + 0.1), dy = fy - y - (r1 * 0.8 + 0.1); let e = 1 - (dx * dx + dy * dy) * 0.8264; if (e <= 0) continue; e *= e * e;
    const fr = r0 * 37 + r1 * 11, q = 6.2831853 * (0.68 + 0.64 * (fr - Math.floor(fr))), ph = (dx * tx + dy * ty) * q, sn = -Math.sin(ph) * q; s += e * Math.cos(ph); sx += e * sn * tx; sy += e * sn * ty; w += e;
  }
  w = Math.max(w, 1e-4); Q[0] = s / w; Q[1] = sx / w; Q[2] = sy / w;
}
const W = new Float64Array(16);
function cub(t, o) {
  const a = 1 + t, b = t, c = 1 - t, d = 2 - t;
  W[o] = (-7 / 3 * a * a * a + 12 * a * a - 20 * a + 32 / 3) / 6; W[o + 1] = (7 * b * b * b - 12 * b * b + 16 / 3) / 6; W[o + 2] = (7 * c * c * c - 12 * c * c + 16 / 3) / 6; W[o + 3] = (-7 / 3 * d * d * d + 12 * d * d - 20 * d + 32 / 3) / 6;
  W[o + 4] = (-7 * a * a + 24 * a - 20) / 6; W[o + 5] = (21 * b * b - 24 * b) / 6; W[o + 6] = -(21 * c * c - 24 * c) / 6; W[o + 7] = -(-7 * d * d + 24 * d - 20) / 6;
}
// geo: createGeo() sonucu (raw: h, sd). Döner: (x, z) mutlak → out [yükseklik, kıyıya uzaklık, taban eğimi x, z]
export function makeRelief(geo) {
  const { N, cell, x0, z0 } = geo, hh = geo.raw.h, sdA = geo.raw.sd, out = [0, 0, 0, 0], C = new Float64Array(6), KT = [0, 0, 0, 0], K = geo.kayalik = createKayalar(geo.toLocal, gradN), kk = [0, 0];
  // C: yükseklik, kıyıya uzaklık, eğimleri
  function geoC(x, z) {
    const qx = (x - x0) / cell - 0.5, qy = (z - z0) / cell - 0.5, ix = Math.floor(qx), iy = Math.floor(qy); cub(qx - ix, 0); cub(qy - iy, 8);
    let h0 = 0, sd = 0, gx = 0, gy = 0, sx = 0, sy = 0;
    for (let b = 0; b < 4; b++) {
      const o = (iy + b - 1 < 0 ? 0 : iy + b - 1 > N - 1 ? N - 1 : iy + b - 1) * N; let r = 0, s = 0, rx = 0, rs = 0;
      for (let a = 0; a < 4; a++) { const k = o + (ix + a - 1 < 0 ? 0 : ix + a - 1 > N - 1 ? N - 1 : ix + a - 1), v = hh[k], u = sdA[k]; r += v * W[a]; s += u * W[a]; rx += v * W[a + 4]; rs += u * W[a + 4]; }
      h0 += r * W[8 + b]; sd += s * W[8 + b]; gx += rx * W[8 + b]; gy += r * W[12 + b]; sx += rs * W[8 + b]; sy += s * W[12 + b];
    }
    C[0] = h0; C[1] = sd; C[2] = gx / cell; C[3] = gy / cell; C[4] = sx; C[5] = sy;
  }
  // yalnız kıyı çizgisi: [girintili kıyıya uzaklık, kıyının dikliği, yerleşim] (taş yerleştirmek için; tam kabartmadan çok daha ucuz)
  relief.kiyi = function (x, z, o) {
    geoC(x, z); const sx = C[4], sy = C[5]; let sd = C[1], steep = ss(0.10, 0.55, Math.hypot(C[2], C[3])); const urb = geo.urban(x, z), am = (1 - ss(0, 0.05, urb)) * (1 - ss(50, 120, Math.abs(sd)));
    if (am > 0) {
      const l = (sd + 50) / Math.max(Math.hypot(sx, sy), 1e-3); geoC(x - sx * l, z - sy * l); steep += (ss(0.10, 0.48, Math.hypot(C[2], C[3])) - steep) * am;
      const n1 = gradN(x / 104, z / 104, 1), n2 = gradN(x / 41, z / 41, 2), n3 = gradN(x / 15.3, z / 15.3, 3); sd += (n1 * 18 + (Math.abs(n1) * 3.2 - 0.62) * 22 + n2 * 10 + (Math.abs(n2) * 3.2 - 0.62) * 13 + n3 * 4 + (Math.abs(n3) * 3.2 - 0.62) * 5 + gradN(x / 5.3, z / 5.3, 4) * 2.4) * am * (0.30 + 0.70 * steep);
    }
    kk[0] = -60; kk[1] = sd; K.ekle(x, z, 1.7, kk); o[0] = sd; o[1] = steep; o[2] = urb; if (kk[1] < sd) { o[0] = K.son.men ? (K.son.dis ? kk[1] : 99) : K.son.tepe < -0.3 ? 99 : kk[1]; o[1] = K.son.men ? 0.72 : 0.9; o[3] = 0; if (K.son.men) { o[2] = 0; o[3] = K.son.dis ? 1 : 0; } } else o[3] = 0; return o;      // batık kayanın üstüne taş konmaz: su yüzüne çıkardı
  };
  return relief;
  function relief(x, z, T = 1.708984375) { arazi(x, z, T); return K.ekle(x, z, T, out); }
  function arazi(x, z, T) {
    geoC(x, z); const h0 = C[0], gx = C[2], gy = C[3], sx = C[4], sy = C[5]; let h = h0, sd = C[1]; out[2] = gx; out[3] = gy;
    if (sd > 125) { out[0] = h; out[1] = sd; return out; }
    const urb = geo.urban(x, z), wild = 1 - ss(0, 0.05, urb), sl = Math.hypot(gx, gy); let steep = ss(0.10, 0.55, sl);
    const am = wild * (1 - ss(50, 120, Math.abs(sd)));
    if (am > 0) {
      const l = (sd + 50) / Math.max(Math.hypot(sx, sy), 1e-3); geoC(x - sx * l, z - sy * l); steep += (ss(0.10, 0.48, Math.hypot(C[2], C[3])) - steep) * am;
      const n1 = gradN(x / 104, z / 104, 1), n2 = gradN(x / 41, z / 41, 2); let cv = n1 * 18 + (Math.abs(n1) * 3.2 - 0.62) * 22 + n2 * 10 + (Math.abs(n2) * 3.2 - 0.62) * 13;
      if (T < 6) { const n3 = gradN(x / 15.3, z / 15.3, 3); cv += n3 * 4 + (Math.abs(n3) * 3.2 - 0.62) * 5; } if (T < 3) cv += gradN(x / 5.3, z / 5.3, 4) * 2.4;
      sd += cv * am * (0.30 + 0.70 * steep);
    }
    const din = -sd;
    if (din > -3) {
      let hb = Math.max(h, 0.3); const kt = geo.kaya(x, z, KT), vk = kt[0] + kt[3];
      if (vk > 0.01) { hb += vk * wild * ss(12, 90, din) * (gradN(x / 230, z / 230, 60) * 20 + gradN(x / 83, z / 83, 61) * 9); if (kt[3] > 0.01) hb += kt[3] * wild * ss(4, 24, din) * ((0.40 - Math.abs(gradN(x / 46, z / 46, 62)) * 2) * 8 + (T <= 6 ? (0.40 - Math.abs(gradN(x / 17, z / 17, 63)) * 2) * 4 : 0)); hb = Math.max(hb, 0.3); }
      const m = ss(0.04, 0.38, sl) * wild * ss(3, 45, din);
      if (m > 0.002) {
        let ax = gx, ay = gy, a = 13 * ss(3, 130, hb) * (1 - 0.28 * kt[0] + 0.18 * kt[1] - 0.75 * kt[3]), L = 190, mk = m;
        for (let o = 0; o < 6; o++) {
          const k = ss(2.6, 5.2, L / T); if (k <= 0) break;
          const l = Math.max(Math.hypot(ax, ay), 1e-4); groove(x / L, z / L, -ay / l, ax / l, 10 + o);
          hb += a * mk * k * Q[0]; ax += a * mk * Q[1] / L; ay += a * mk * Q[2] / L; mk *= 0.55 + 0.45 * Math.abs(Q[0]); a *= 0.52; L *= 0.5;
        }
      }
      if (T < 7) {
        const ks = wild * ss(0.22, 0.60, sl) * ss(6, 30, din);
        if (ks > 0.002) { const kk = ks * ss(-0.12, 0.22, gradN(x / 140, z / 140, 20)); if (kk > 0.002) { const th = 8.5, q = (hb + x * 0.052 - z * 0.037 + gradN(x / 60, z / 60, 21) * 6) / th, fq = q - Math.floor(q); hb += (ss(0, 0.30, fq) - fq) * th * 0.62 * kk * (1 - ss(2.5, 7, T)); } }
      }
      const ro = wild * (0.25 + 0.75 * ss(0.12, 0.6, sl) + 1.6 * kt[3]) * ss(2, 14, din) * (1 + 1.1 * kt[0] - 0.55 * kt[1]);
      if (ro > 0) { if (T < 5) hb += gradN(x / 9.3, z / 9.3, 30) * 2.1 * ro; if (T < 2.5) hb += gradN(x / 4.1, z / 4.1, 31) * 0.95 * ro; }
      if (din < 69) {
        const quay = ss(0.22, 0.45, urb), n1 = gradN(x / 31, z / 31, 40), n2 = gradN(x / 9.7, z / 9.7, 41), mx = (a, b, t) => a + (b - a) * t;
        const gn = ss(0.66, 0.86, urb); hb = mx(hb, Math.min(hb, mx(1.22, hb, ss(14.5 + 14 * gn, 52 + 16 * gn, din))), quay);
        const e0 = mx(0.55 + 0.35 * n1, 1.15, quay), w = Math.max(1.3 * T, 0.9), cliff = mx(mx(0.9, 7.5, steep) * clamp(0.75 + 1.3 * n1, 0.2, 1.7), 1.15, quay), wl = mx(1.5 + 5 * clamp(0.5 + n2, 0, 1) * (1 - 0.5 * steep), 0, quay), rise = 1 + cliff * 0.42;
        let land = e0 + 0.35 * n2 * (1 - quay) + (Math.max(hb, cliff, e0) - e0) * ss(w + wl, w + wl + rise, din); land = mx(land, Math.max(hb, 0.35), ss(14, 40, din));
        h = din < 0 ? e0 * din / w : din < w ? e0 * din / w : land;
      } else h = Math.max(hb, 0.35);
    }
    if (din < 0) {
      const n3 = gradN(x / 11, z / 11, 50), dd = -din, sea = -(0.45 + dd * (0.22 + 0.55 * steep) * (1 + 0.8 * n3 * wild)), k = ss(18, 60, dd), w = Math.max(1.3 * T, 0.9);
      h = sea + (Math.min(h, h0) - sea) * k; if (dd < w) h = Math.min(h, -0.45 * dd / w);
      const quay = ss(0.22, 0.45, urb); if (quay > 0) h += (Math.min(h, -(3.1 + 0.9 * gradN(x / 31, z / 31, 40) + 0.050 * dd) * ss(0, w, dd)) - h) * quay;
    }
    out[0] = h; out[1] = sd; return out;
  }
}

// ---- ekran kartı önbelleği: beş kare + bir yedek katman (yeni içerik yedekte hazırlanır, bitince yer değiştirir) ----
export function initReliefUniforms() { uni('uRelTex', null); uni('uRelO', Array.from({ length: REL_L }, () => new THREE.Vector4(1e9, 1e9, 1, 0))); }

export function createRelief(renderer, geo) {
  const T0 = geo.cell / 32, HF = THREE.HalfFloatType, rt = new THREE.WebGLArrayRenderTarget(REL_N, REL_N, REL_L + 1, { depthBuffer: false, stencilBuffer: false });
  const tx = rt.texture; tx.type = HF; tx.format = THREE.RGBAFormat; tx.minFilter = tx.magFilter = THREE.LinearFilter; tx.wrapS = tx.wrapT = THREE.ClampToEdgeWrapping; tx.generateMipmaps = false;
  U.uRelTex.value = tx;
  const v4 = () => ({ value: Array.from({ length: KAYA_MAX }, () => new THREE.Vector4()) }), uKyA = v4(), uKyB = v4(), uKyN = { value: 0 };
  const uGen = { value: new THREE.Vector4() }, mat = new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, depthTest: false, depthWrite: false, uniforms: { uGen, uKyA, uKyB, uKyN, uGeoTex: U.uGeoTex, uGeoNrm: U.uGeoNrm, uGeoKaya: U.uGeoKaya },
    vertexShader: 'in vec3 position; void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }', fragmentShader: 'precision highp float; precision highp sampler2D; out vec4 oC;\n' + GEN.replace('gl_FragColor', 'oC') });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
  const mesh = new THREE.Mesh(g, mat); mesh.frustumCulled = false; const sc = new THREE.Scene(); sc.add(mesh); const cam = new THREE.Camera();
  const lv = Array.from({ length: REL_L }, (_, l) => ({ T: T0 * Math.pow(2, l), layer: l, cx: 1e12, cz: 1e12, x0: 0, z0: 0, ok: false }));
  let spare = REL_L, job = null;
  const vp = new THREE.Vector4(), sv = new THREE.Vector4();
  function strip(j, y0, y1) {
    uGen.value.set(j.x0, j.z0, j.T, 0); uKyN.value = geo.kayalik.yaz(j.x0, j.z0, REL_N * j.T, j.T, uKyA.value, uKyB.value);
    const prev = renderer.getRenderTarget(); rt.viewport.set(0, 0, REL_N, REL_N); rt.scissor.set(0, y0, REL_N, y1 - y0); rt.scissorTest = true;
    renderer.setRenderTarget(rt, j.layer); renderer.render(sc, cam); rt.scissorTest = false; renderer.setRenderTarget(prev);
  }
  const R = {
    levels: lv, rt, T0, get busy() { return !!job; },
    // cx, cz: kameranın mutlak konumu. now: hepsini hemen kur (başlangıç, sıçrama). Dönüş: içerik değiştiyse true
    update(cx, cz, org, now, budget = 128) {
      let changed = false;
      for (let guard = 0; guard < 64; guard++) {
        if (!job) {
          let pick = -1; for (let l = 0; l < REL_L; l++) { const L = lv[l], S = REL_N * L.T, off = Math.max(Math.abs(cx - L.cx), Math.abs(cz - L.cz)); if (!L.ok || off > S * 0.09) { pick = l; break; } }
          if (pick < 0) break;
          const L = lv[pick], S = REL_N * L.T, a = L.T * 16; job = { l: pick, T: L.T, layer: spare, x0: Math.round((cx - S / 2 - geo.x0) / a) * a + geo.x0, z0: Math.round((cz - S / 2 - geo.z0) / a) * a + geo.z0, cx, cz, y: 0 };
        }
        const y1 = now ? REL_N : Math.min(REL_N, job.y + budget); strip(job, job.y, y1); job.y = y1;
        if (job.y >= REL_N) { const L = lv[job.l]; spare = L.layer; L.layer = job.layer; L.x0 = job.x0; L.z0 = job.z0; L.cx = job.cx; L.cz = job.cz; L.ok = true; job = null; changed = true; }
        if (!now) break;
      }
          const u = U.uRelO.value; for (let l = 0; l < REL_L; l++) u[l].set(lv[l].x0 - 0.5 * lv[l].T - org.x, lv[l].z0 - 0.5 * lv[l].T - org.z, 1 / (REL_N * lv[l].T), lv[l].layer);
      return changed;
    },
    // önbellek kameranın çok uzağında mı (sıçrama): o zaman parça parça değil, hemen kurulur
    cold: (cx, cz) => !lv[0].ok || Math.max(Math.abs(cx - lv[0].cx), Math.abs(cz - lv[0].cz)) > REL_N * T0 * 0.42,
  };
  return R;
}
