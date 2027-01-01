// Arazi: dört dallı ağaçla seçilen 32×32'lik parçalar (yakında 1,7 m aralık, uzaklaştıkça iki katına çıkar; parçalar birbirine
// yumuşakça dönüşür, atlama ve çatlak olmaz). Yükseklik ve eğim kabartma önbelleğinden okunur (js/relief.js).
// Zemin: fotoğraf ve Blender dokuları (assets/zemin_*): bantlı kireçtaşı, taşlı yamaç, kuru toprak, çakıl, tepeden maki ve çam.
// Her doku iki ölçekte, birbirine döndürülmüş okunur; tekrarı göze çarpmaz. Doku ölçekleri 1000 m'nin tam bölenidir: görüntü
// başlangıcı 1000 m'lik adımlarla kayınca desen yerinde kalır.
import { THREE, U, uni, pick } from './lib.js';
import { OCC_SHADOW } from './prims.js';
import { LAND_GLSL, OLUK_GLSL, REL_N, REL_L } from './relief.js';
import { PARCA } from './mendirek.js';

const G = 32, MAXN = 720;

const VERT = /* glsl */`
precision highp sampler2DArray;
attribute vec4 iNode;                       // köşe x, z (görüntü ekseni), kenar, düzey
uniform sampler2D uGeoTex, uGeoNrm; uniform vec4 uGeoUV; uniform float uLodK;
varying vec3 vWorld;
${LAND_GLSL}
float hAt(vec2 p, float l) { return l < 4.5 ? land(p, int(l + 0.5)).x : textureLod(uGeoTex, p * uGeoUV.z + uGeoUV.xy, l - 5.0).r; }
void main() {
  float S = iNode.z, sp = S / ${G}.0; vec2 g = floor(position.xy * ${G}.0 + 0.5), p = iNode.xy + g * sp;
  float d = length(p - cameraPosition.xz), m = clamp((d / (uLodK * S) - 0.72) / 0.26, 0.0, 1.0);
  p -= mod(g, 2.0) * sp * m;                // uzak kenarda bir üst düzeyin ızgarasına yaklaşır
  float h = hAt(p, iNode.w); if (m > 0.0) h = mix(h, hAt(p, iNode.w + 1.0), m);
  vWorld = vec3(p.x, h, p.y);
  gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0);
}`;

const FRAG = /* glsl */`
precision highp sampler2DArray; precision highp int;
uniform sampler2D uGeoTex, uGeoNrm, uGeoKaya, uGeoOrtu, uNoiseTex, uYolTex; uniform sampler2DArray uZemA, uZemN;
uniform vec4 uGeoUV; uniform vec3 uKeyDir, uKeyColor, uSkyAmb; uniform vec2 uCloudWind;
uniform float uTime, uCloud, uCloudK, uNight, uTexOn, uNormalOn, uPBROn, uFrame, uYesil;
varying vec3 vWorld;
const float PI = 3.14159265;
${LAND_GLSL}
${OLUK_GLSL}
${OCC_SHADOW}
vec2 px, py;                                 // konumun ekran türevleri
vec4 tA(vec2 uv, vec2 dx, vec2 dy, float l) { return textureGrad(uZemA, vec3(uv, l), dx, dy); }
vec4 tN(vec2 uv, vec2 dx, vec2 dy, float l) { return textureGrad(uZemN, vec3(uv, l), dx, dy); }
vec2 rot(vec2 p, vec2 c) { return vec2(p.x * c.x + p.y * c.y, p.y * c.x - p.x * c.y); }
// zemin dokusu: yakın ölçek × iri ölçek. A: renk ve yükseklik, M: eğim xz, kapanma
void ground(vec2 p, float l, float s, vec2 c2, vec3 mean, out vec4 A, out vec3 M) {
  vec2 q = rot(p, c2) + 0.37, qx = rot(px, c2), qy = rot(py, c2);
  vec4 a1 = tA(p * s, px * s, py * s, l), a2 = tA(q, qx, qy, l), n1 = tN(p * s, px * s, py * s, l), n2 = tN(q, qx, qy, l);
  A = vec4(a1.rgb * mix(vec3(1.0), a2.rgb / mean, 0.72), a1.a * 0.55 + a2.a * 0.45);
  vec2 m2 = n2.xy * 2.0 - 1.0, cs = normalize(c2);
  M = vec3((n1.xy * 2.0 - 1.0) * 0.85 + vec2(m2.x * cs.x - m2.y * cs.y, m2.x * cs.y + m2.y * cs.x) * 0.9, n1.z * mix(1.0, n2.z, 0.7));
}
// düzensiz taş döşeme (hücre deseni): x derze uzaklık (hücre birimi), yz taşın rastgele sayıları
vec2 tash(vec2 c) { return fract(sin(vec2(dot(c, vec2(127.1, 311.7)), dot(c, vec2(269.5, 183.3)))) * 43758.5453); }
vec3 doseme(vec2 q, float oyn) {
  vec2 i = floor(q), f = q - i, id = i; float a = 9.0, b = 9.0;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 g = vec2(float(x), float(y)), o = tash(i + g) * oyn + 0.5 * (1.0 - oyn), r = abs(g + o - f); float d = max(r.x, r.y) * 0.55 + length(r) * 0.45; if (d < a) { b = a; a = d; id = i + g; } else if (d < b) b = d; }
  return vec3(b - a, tash(id + 7.3));
}
// sıra sıra dikdörtgen plaka taş: x derze uzaklık (m), yz taşın rastgele sayıları
vec3 plaka(vec2 q) { float r = floor(q.y), x = q.x + tash(vec2(r, 3.0)).x * 3.7; vec2 id = vec2(floor(x), r), f = vec2(x - id.x, q.y - r); return vec3(min(min(f.x, 1.0 - f.x) * 1.30, min(f.y, 1.0 - f.y) * 0.80), tash(id + 11.7)); }
// arazinin kendi gölgesi: güneşe doğru, adım büyüdükçe daha kaba kareden
float selfShadow(vec3 w, vec3 L, float yum) {
  float t = 3.2, vis = 1.0;
  for (int i = 0; i < 10; i++) {
    vec3 q = w + L * t; float hq = land(q.xz, t < 14.0 ? 0 : t < 50.0 ? 1 : t < 160.0 ? 2 : 3).x;
    vis = min(vis, (q.y - hq) / (t * 0.050 + 0.25 + yum) + 0.75); if (vis <= 0.0) return 0.0; t *= 1.78;
  }
  return clamp(vis, 0.0, 1.0);
}
float lambaHavuz(vec2 P) { P /= 21.0; vec2 c = floor(P), j = fract(sin(vec2(dot(c, vec2(12.99, 78.23)), dot(c, vec2(39.35, 11.14)))) * 43758.5) - 0.5, d = (fract(P) - 0.5 - j * 0.34) * 21.0; return 0.20 + 1.7 * exp(-dot(d, d) / 24.0); }      // sokak lambalarının yerdeki ışık havuzları: 21 metrede bir direk
void main() {
  if (vWorld.y < -1.7) discard;
  vec2 p = vWorld.xz; px = dFdx(p); py = dFdy(p); float fhY = fwidth(vWorld.y), fp = max(length(px), length(py)), dist = length(cameraPosition - vWorld);
  vec4 L = land(p, 0); vec4 L3 = land(p, 3), L4 = land(p, 4); vec4 nc = texture(uGeoNrm, p * uGeoUV.z + uGeoUV.xy);
  vec2 sl = L.zw; float din = -L.y, hgt = vWorld.y, urb = nc.a;
  // uzakta kabartma karesi kabadır (27 m ve ötesi); 190 m'den başlayan su yarıklarının o karede bulunmayan katları ve çalı, kaya benekleri
  // piksel büyüklüğüne kadar burada kurulur. Yakındaki kabartmayla aynı işlev, aynı tohum: yaklaşınca yarıklar yerinde kalır.
  float uzA = smoothstep(1300.0, 2600.0, dist) * (1.0 - smoothstep(0.10, 0.32, urb)) * smoothstep(12.0, 50.0, din), hf = 0.0, ince = 0.0, yum = 0.0;
  if (uzA > 0.01) {
    vec2 P = p + uGeoUV.xy / uGeoUV.z + vec2(-56000.0, -52000.0); float Tk = 54.7; for (int l = 0; l < ${REL_L}; l++) if (relEdge(p, l) < 0.98) { Tk = 1.0 / (uRelO[l].z * ${REL_N}.0); break; }
    float mk = smoothstep(0.04, 0.38, length(sl)) * uzA, a = 13.0 * smoothstep(3.0, 130.0, hgt), Lg = 190.0; vec2 gr = sl;
    for (int o = 0; o < 5; o++) {
      float ek = (1.0 - (Tk > 50.0 ? 0.0 : smoothstep(2.6, 5.2, Lg / Tk))) * smoothstep(2.0, 4.0, Lg / fp);
      if (ek > 0.01) { vec2 t = vec2(-gr.y, gr.x) / max(length(gr), 1e-4); vec3 q = groove(P / Lg, t, 10u + uint(o)); hf += a * mk * ek * q.x; gr += a * mk * ek * q.yz / Lg; mk *= 0.55 + 0.45 * abs(q.x); }
      a *= 0.52; Lg *= 0.5;
    }
    sl = gr; yum = Tk * 0.05;
    float l2 = log2(max(fp, 0.6) * 1.8), i0 = floor(l2), fr = l2 - i0, s0 = exp2(i0); uint k0 = uint(int(i0) + 90);
    ince = (rGrad(P / s0, k0) * (1.0 - fr) + rGrad(P / (s0 * 2.0), k0 + 1u) + rGrad(P / (s0 * 4.0), k0 + 2u) + rGrad(P / (s0 * 8.0), k0 + 3u) * fr) * uzA;
  }
  vec3 Ng = normalize(vec3(-sl.x, 1.0, -sl.y)); float slope = 1.0 - Ng.y;
  float ridge = L.x - L3.x + hf, ridge2 = L3.x - L4.x;                          // sırt +, oyuk -
  // gürültü (1 km, 280 m, 70 m, 16 m, 4 m)
  vec4 nA = texture(uNoiseTex, p * 0.001 + 0.13), nB = texture(uNoiseTex, vec2(p.x * 0.003 + p.y * 0.002, p.y * 0.003 - p.x * 0.002) + 0.41), nC = texture(uNoiseTex, vec2(p.x * 0.012 - p.y * 0.008, p.y * 0.012 + p.x * 0.008) + 0.77), nD = texture(uNoiseTex, p * 0.064), nE = texture(uNoiseTex, vec2(p.x * 0.256 + p.y * 0.064, p.y * 0.256 - p.x * 0.064));
  float nHi = nC.a * 0.45 + nD.r * 0.35 + nE.g * 0.2, wild = 1.0 - smoothstep(0.02, 0.12, urb), quay = smoothstep(0.22, 0.45, urb);

  // ---- kaya türü (volkanik, marn, filiş, genç lav; kalanı kireçtaşı) ve bitki türü (çam, maki, garig, tarım): sınırlar gürültüyle girintili ----
  vec2 gw = p + (nB.rg - 0.5) * 420.0 + (nC.rg - 0.5) * 90.0, guv = gw * uGeoUV.z + uGeoUV.xy; vec4 kt = smoothstep(0.30, 0.70, texture(uGeoKaya, guv)), ot = texture(uGeoOrtu, guv);
  float kir = clamp(1.0 - kt.x - kt.y - kt.z - kt.w, 0.0, 1.0);
  vec3 volk = mix(vec3(0.225, 0.205, 0.190), vec3(0.290, 0.175, 0.120), smoothstep(0.46, 0.66, nB.b * 0.55 + nC.a * 0.45)), lav = mix(vec3(0.095, 0.088, 0.082), vec3(0.21, 0.105, 0.070), smoothstep(0.55, 0.75, nC.b));      // andezit grisi, yer yer kızıl; genç lav kara
  vec3 kayaR = kir * vec3(1.0) + kt.x * volk / 0.40 + kt.y * vec3(1.52, 1.44, 1.26) + kt.z * vec3(0.70, 0.67, 0.56) + kt.w * lav / 0.40;                                      // kaya rengi çarpanı
  vec3 tasR = kir * vec3(1.06, 1.02, 0.95) + kt.x * vec3(0.62, 0.55, 0.50) + kt.y * vec3(1.42, 1.38, 1.26) + kt.z * vec3(0.84, 0.80, 0.68) + kt.w * lav * 3.4;
  vec3 topR = kir * mix(vec3(1.12, 1.02, 0.84), vec3(1.05, 0.76, 0.56), smoothstep(0.42, 0.7, nB.a)) + kt.x * vec3(0.72, 0.60, 0.50) + kt.y * vec3(1.42, 1.36, 1.16) + kt.z * vec3(0.90, 0.82, 0.66) + kt.w * lav * 3.0;       // kireçtaşında yer yer kızıl toprak
  float yer = kt.x + kt.y + kt.w;                                           // katmansız kaya (volkanik, marn): ayrı doku

  // ---- zemin türleri ----
  const vec3 mKaya = vec3(0.40, 0.375, 0.33), mTas = vec3(0.30, 0.25, 0.185), mTop = vec3(0.30, 0.225, 0.14), mCak = vec3(0.36, 0.335, 0.29);
  float veg0 = nc.b * (0.65 + 0.7 * nA.r);
  float kK = smoothstep(0.17, 0.30, slope + (nC.r - 0.5) * 0.16 + (nD.a - 0.5) * 0.08 + ridge * 0.012);                                                      // çıplak kaya
  kK = max(kK, (1.0 - smoothstep(4.0, 9.0, din + (nD.r - 0.5) * 7.0)) * step(0.0, din) * wild * smoothstep(0.05, 0.14, slope + nC.g * 0.12));                    // kıyı sahanlığı
  float beach = (1.0 - smoothstep(7.0, 15.0, din + (nC.g - 0.5) * 9.0)) * (1.0 - smoothstep(0.7, 1.7, hgt)) * (1.0 - smoothstep(0.03, 0.09, L3.z * L3.z + L3.w * L3.w)) * (1.0 - quay);
  float toK = smoothstep(0.40, 0.66, nC.r * 0.45 + nB.g * 0.35 + nD.g * 0.2 - ridge * 0.05 - slope * 0.9 + smoothstep(0.35, 0.7, ot.x) * 0.24 + ot.w * 0.5);                      // toprak: oyuklar, düzlükler, çam altı
  vec4 A = vec4(mTas, 0.5), T; vec3 M = vec3(0.0, 0.0, 1.0), Mt;
  float wSum = 0.0; vec3 alb = vec3(0.0); vec2 dn = vec2(0.0); float mao = 0.0, w;
  w = (1.0 - toK) * (1.0 - kK) * (1.0 - beach);
  if (w > 0.01) { ground(p, 1.0, 0.080, vec2(0.017, 0.006), mTas, T, Mt); w *= 0.35 + T.a * 1.3; alb += T.rgb * tasR * w; dn += Mt.xy * w; mao += Mt.z * w; wSum += w; }
  w = toK * (1.0 - kK) * (1.0 - beach);
  if (w > 0.01) { ground(p, 2.0, 0.250, vec2(0.023, -0.011), mTop, T, Mt); w *= 0.55 + T.a * 0.9; alb += T.rgb * topR * w; dn += Mt.xy * 0.6 * w; mao += Mt.z * w; wSum += w; }
  w = beach;
  if (w > 0.01) { ground(p, 3.0, 0.400, vec2(0.061, 0.022), mCak, T, Mt); w *= 0.8; alb += T.rgb * (kir + kt.y * vec3(1.18, 1.14, 1.04) + kt.x * vec3(0.52, 0.47, 0.44) + kt.z * vec3(0.72, 0.70, 0.62) + kt.w * lav * 2.2) * w; dn += Mt.xy * 0.8 * w; mao += Mt.z * w; wSum += w; }
  vec3 side = vec3(0.0);
  if (kK > 0.01) {
    // kaya: dik yüzde yandan izdüşüm (katmanlar yatay kalır), yatık yüzde üstten; iki yatay eksen karışır
    vec3 an = abs(Ng); float wy = smoothstep(0.72, 0.90, an.y), wx = smoothstep(0.35, 0.65, an.x / max(an.x + an.z, 1e-3)); vec4 a = vec4(0.0); vec3 m = vec3(0.0);
    float ly = yer > 0.5 ? 6.0 : 0.0, warp = (nC.g - 0.5) * 5.0, yy = hgt + warp, dyx = dFdx(yy), dyy = dFdy(yy);
    if (wy < 0.99) {
      float ws = 1.0 - wy;
      if (wx < 0.99) { vec2 u = vec2(p.x, -yy), ux = vec2(px.x, -dyx), uy = vec2(py.x, -dyy); vec4 a1 = tA(u * 0.160, ux * 0.160, uy * 0.160, ly), a2 = tA(u * 0.021 + 0.3, ux * 0.021, uy * 0.021, ly), n1 = tN(u * 0.160, ux * 0.160, uy * 0.160, ly), n2 = tN(u * 0.021 + 0.3, ux * 0.021, uy * 0.021, ly); float q = ws * (1.0 - wx); a += vec4(a1.rgb * mix(vec3(1.0), a2.rgb / mKaya, 0.8), a1.a * 0.5 + a2.a * 0.5) * q; m.z += n1.z * mix(1.0, n2.z, 0.8) * q; vec2 b = (n1.xy * 2.0 - 1.0) * 0.8 + (n2.xy * 2.0 - 1.0) * 1.0; side += vec3(b.x, -b.y, 0.0) * q; }
      if (wx > 0.01) { vec2 u = vec2(p.y, -yy), ux = vec2(px.y, -dyx), uy = vec2(py.y, -dyy); vec4 a1 = tA(u * 0.160 + 0.5, ux * 0.160, uy * 0.160, ly), a2 = tA(u * 0.021 + 0.7, ux * 0.021, uy * 0.021, ly), n1 = tN(u * 0.160 + 0.5, ux * 0.160, uy * 0.160, ly), n2 = tN(u * 0.021 + 0.7, ux * 0.021, uy * 0.021, ly); float q = ws * wx; a += vec4(a1.rgb * mix(vec3(1.0), a2.rgb / mKaya, 0.8), a1.a * 0.5 + a2.a * 0.5) * q; m.z += n1.z * mix(1.0, n2.z, 0.8) * q; vec2 b = (n1.xy * 2.0 - 1.0) * 0.8 + (n2.xy * 2.0 - 1.0) * 1.0; side += vec3(0.0, -b.y, b.x) * q; }
    }
    if (wy > 0.01) { ground(p, ly, 0.125, vec2(0.019, 0.008), mKaya, T, Mt); a += T * wy; m += Mt * wy; }
    a.rgb = mix(a.rgb, a.rgb * vec3(1.16, 0.94, 0.72), smoothstep(0.54, 0.76, nB.b * 0.6 + nD.b * 0.4) * 0.65 * (kir + kt.z)); a.rgb *= kayaR;                                                  // pas rengi damarlar
    a.rgb *= mix(vec3(1.0), vec3(1.12, 1.10, 1.04), smoothstep(0.0, 3.0, ridge));
    w = kK * (0.45 + a.a * 1.1) * 1.25; alb += a.rgb * w; dn += m.xy * w; mao += m.z * w; side *= w; wSum += w;
  }
  float iw = 1.0 / max(wSum, 1e-3); alb *= iw; dn *= iw; mao *= iw; side *= iw;
  alb = mix(alb, alb * vec3(0.74, 0.80, 0.60), smoothstep(0.25, 0.75, nB.r) * (1.0 - kK) * 0.35);                                                                 // kurumuş ot örtüsünün ton farkı
  if (uYesil > 0.01) {      // yağmurlu mevsim: taşların arasında taze ot; oyuklarda, tarlada ve kuzey yamaçta gür, sırtta ve kayada seyrek
    float ot1 = uYesil * (1.0 - kK) * (1.0 - beach) * (1.0 - kt.w * 0.8) * smoothstep(0.16, 0.60, nC.r * 0.30 + nB.a * 0.25 + nD.g * 0.15 + toK * 0.22 + ot.w * 0.25 - ridge * 0.03 + Ng.z * -0.12 + 0.06);
    alb = mix(alb, mix(vec3(0.088, 0.118, 0.036), vec3(0.062, 0.096, 0.026), nA.r) * (0.72 + 0.56 * nE.g), ot1 * 0.80);
  }

  // ---- kıyı kuşakları: ıslak yosunlu bant, kara liken kuşağı, tuzdan ağarmış çıplak kaya ----
  float hs = hgt + (nD.g - 0.5) * 0.7 + (nE.r - 0.5) * 0.35, sea = wild * step(-40.0, din) * (1.0 - smoothstep(26.0, 46.0, din));
  alb = mix(alb, dot(alb, vec3(0.333)) * vec3(1.34, 1.27, 1.12), sea * smoothstep(1.0, 2.2, hs) * (1.0 - smoothstep(4.0, 8.0, hs)) * 0.75);
  float blk = sea * (1.0 - smoothstep(0.75, 1.55, hs)); alb *= mix(vec3(1.0), vec3(0.30, 0.285, 0.25), blk * (1.0 - beach * 0.55));
  float wet = sea * (1.0 - smoothstep(0.12, 0.42, hs)); alb = mix(alb, vec3(0.045, 0.047, 0.026), wet * 0.75 * (1.0 - beach * 0.6));

  // ---- bitki örtüsü: tepeden basılmış maki ve çam. Her bitkinin sırası vardır; örtü oranı arttıkça bitkiler bütün olarak belirir ----
  float bare = smoothstep(0.20, 0.36, slope), saltz = smoothstep(3.0, 9.0, hs) * smoothstep(5.0, 16.0, din);
  float farM = smoothstep(260.0, 520.0, dist), farU = smoothstep(1200.0, 3000.0, dist), obek = smoothstep(0.34, 0.66, nC.r * 0.62 + nC.g * 0.38);      // uzakta tek tek bitki seçilmez; öbekler ve açıklıklar kalır
  float cov = clamp(veg0 * 1.15 + 0.16 * wild - ridge * 0.045 + (nC.b - 0.5) * 0.35, 0.0, 0.96) * (1.0 - 0.80 * bare) * mix(1.0, saltz, sea) * (1.0 - quay) * step(0.02, din) * mix(1.0, 0.40 + 0.95 * obek, farU);
  cov = clamp(cov * (1.0 + ince * 1.5) + ince * 0.30 * uzA, 0.0, 0.97);      // çalı öbekleri ve aralarındaki açıklık
  float pine = smoothstep(0.30, 0.55, ot.x + (nC.a - 0.5) * 0.20) * smoothstep(0.25, 0.5, veg0), farP = smoothstep(1100.0, 2100.0, dist);
  float covM = cov * mix(1.0, 0.55, pine) * mix(0.34, 1.0, farM), covP = clamp(cov * 1.25, 0.0, 0.97) * pine * farP, gsh = 1.0;
  // tek tek dikilen ağaçların menzili bitince (js/flora.js) onların örtüsü zemine geçer: orman yaklaşınca birden belirmesin
  covP = max(covP, clamp((veg0 * 1.45 - 0.08) * (ot.x * 1.35 + ot.y * 0.34 + ot.w * 0.20 + 0.04) * (0.75 + 0.90 * obek) * (1.0 + 1.1 * ince), 0.0, 0.92) * 0.90 * step(0.02, din) * (1.0 - 0.6 * bare) * (1.0 - quay) * farP); vec2 so = uKeyDir.xz / max(uKeyDir.y, 0.22);
  float wd = clamp(fp * 0.16, 0.05, 0.5);
  if (covM > 0.02) {
    vec2 u1 = p * 0.025, u2 = rot(p, vec2(0.020, 0.015)) + 0.43, x1 = px * 0.025, y1 = py * 0.025, x2 = rot(px, vec2(0.020, 0.015)), y2 = rot(py, vec2(0.020, 0.015)); float sel = smoothstep(0.47, 0.53, nB.g);
    vec4 a = sel < 0.5 ? tA(u1, x1, y1, 4.0) : tA(u2, x2, y2, 4.0); vec4 n = sel < 0.5 ? tN(u1, x1, y1, 4.0) : tN(u2, x2, y2, 4.0);
    float th = 1.0 - covM * 0.90, f = mix(smoothstep(th - wd, th + wd, a.a), covM * 0.82, smoothstep(1.6, 6.0, fp));
    if (fp < 2.5) { vec2 s1 = p + so * 0.75; float as = sel < 0.5 ? tA(s1 * 0.025, x1, y1, 4.0).a : tA(rot(s1, vec2(0.020, 0.015)) + 0.43, x2, y2, 4.0).a; gsh = 1.0 - 0.75 * smoothstep(th - wd, th + wd, as) * (1.0 - smoothstep(1.2, 2.5, fp)); }
    vec2 b = n.xy * 2.0 - 1.0; if (sel > 0.5) b = vec2(b.x * 0.8 - b.y * 0.6, b.x * 0.6 + b.y * 0.8);
    vec3 c = a.rgb * mix(mix(vec3(1.02, 1.0, 0.86), vec3(0.82, 0.98, 0.80), nC.g * 0.6 + nA.a * 0.4), mix(mix(vec3(1.75, 1.36, 1.22), vec3(1.45, 1.36, 1.10), nD.r), vec3(1.18, 1.26, 0.90), uYesil * 0.7), clamp(ot.z * 1.5 - ot.y * 0.6, 0.0, 1.0));       // garig kahverengiye çalar
    alb = mix(alb, c, f); dn = mix(dn, b * 0.95, f); side *= 1.0 - f; mao = mix(mao, n.z, f); gsh = mix(gsh, 1.0, f);
  }
  if (covP > 0.02) {
    vec2 u1 = p * 0.015, u2 = rot(p, vec2(0.012, 0.009)) + 0.19; float sel = smoothstep(0.47, 0.53, nB.a);
    vec4 a = sel < 0.5 ? tA(u1, px * 0.015, py * 0.015, 5.0) : tA(u2, rot(px, vec2(0.012, 0.009)), rot(py, vec2(0.012, 0.009)), 5.0), n = sel < 0.5 ? tN(u1, px * 0.015, py * 0.015, 5.0) : tN(u2, rot(px, vec2(0.012, 0.009)), rot(py, vec2(0.012, 0.009)), 5.0);
    float th = 1.0 - covP * 0.95, f = mix(smoothstep(th - wd, th + wd, a.a), covP * 0.88, smoothstep(3.0, 12.0, fp)); vec2 b = n.xy * 2.0 - 1.0; if (sel > 0.5) b = vec2(b.x * 0.8 - b.y * 0.6, b.x * 0.6 + b.y * 0.8);
    alb = mix(alb, a.rgb * mix(0.85, 1.12, nC.g), f); dn = mix(dn, b * 1.05, f); side *= 1.0 - f; mao = mix(mao, n.z, f); gsh = mix(gsh, 1.0, f);
  }

  // ---- normal ----
  vec3 N = Ng;
  if (uNormalOn > 0.5) { float nf = 1.0 - 0.35 * smoothstep(400.0, 3000.0, dist); N = normalize(Ng + (vec3(dn.x, 0.0, dn.y) * 0.9 + side * 0.95) * nf); }

  // ---- yerleşim: sokak haritasından asfalt, taş döşeli geçit, rıhtım, avlu; araları bahçe. Haritanın ötesinde ortalama renk; gece ışıkları ----
  vec3 emis = vec3(0.0); vec2 yc = (p - uOccUV.xy) * uOccUV.z; bool yv = uOccUV.w > 0.5 && max(abs(yc.x), abs(yc.y)) < 0.492; vec4 yl = yv ? textureLod(uYolTex, yc + 0.5, 0.0) : vec4(0.0); float yolN = 0.0;
  if (urb > 0.015 || yl.r + yl.g + yl.a > 0.0) {
    vec2 cp = p / 15.625, ci = floor(cp), cf = fract(cp) - 0.5; vec4 rnd = textureLod(uNoiseTex, (ci + 0.5) / 256.0, 0.0);
    float hash = fract(rnd.r * 7.31 + rnd.a * 3.17 + rnd.g * 5.03), near = yv ? 1.0 - smoothstep(6.0, 18.0, fp) : 0.0, bl = smoothstep(0.38, 0.60, nC.a * 0.55 + nB.g * 0.45), ukent = smoothstep(0.05, 0.28, urb);
    float evUz = smoothstep(5000.0, 9000.0, dist);      // evler çizildiği sürece araları bahçedir; ev çizilmeyecek uzaklıkta evin rengi zemine karışır
    vec3 far = mix(alb, mix(mix(vec3(0.070, 0.086, 0.040), vec3(0.115, 0.125, 0.065), evUz), vec3(0.42, 0.39, 0.34), bl * mix(0.40, 0.7, evUz) + mix(0.06, 0.15, evUz)), ukent * 0.85);
    if (near > 0.0) {
      vec3 iy = (yl.rga - 0.5) * 16.0; vec3 va = step(0.001, yl.rga); float duv = (1.0 - yl.b) * 5.0, vd = step(0.001, yl.b), aa = max(fp * 0.55, 0.035), lt = clamp(dot(alb, vec3(0.333)) / 0.24, 0.45, 1.6), yk = 1.0 - smoothstep(0.10, 0.32, fp);
      float kAs = smoothstep(-aa, aa, iy.x) * va.x, kTa = smoothstep(-aa, aa, iy.y) * va.y, kRi = smoothstep(-aa, aa, iy.z) * va.z, kKa = smoothstep(-2.5 - aa, -2.5 + aa, iy.x) * va.x * smoothstep(0.18, 0.36, urb);
      // bahçe: çimen, ekili toprak, kuru ot; duvar dibinde avlu taşı ve beton
      float gy = smoothstep(0.36, 0.60, nD.r * 0.45 + nC.g * 0.35 + nE.b * 0.2); vec3 z0 = mix(vec3(0.285, 0.215, 0.140), vec3(0.105, 0.140, 0.048), gy) * lt; z0 = mix(z0, vec3(0.32, 0.29, 0.19) * lt, smoothstep(0.55, 0.72, nC.r) * 0.6); vec3 c = mix(alb, z0, ukent * 0.92);
      float av = (1.0 - smoothstep(1.3, 3.0, duv + (nE.r - 0.5) * 1.8)) * vd * step(0.22, hash) * (1.0 - smoothstep(0.30, 0.55, slope)); vec3 bt = mix(vec3(0.47, 0.45, 0.41), vec3(0.40, 0.33, 0.26), step(0.72, hash)) * (0.80 + 0.40 * nE.g);
      vec3 ds = vec3(1.0, 0.5, 0.5), dr = ds; if (yk > 0.0 && (kTa > 0.0 || av > 0.0)) ds = doseme(p / 0.62, 0.82); if (yk > 0.0 && kRi > 0.0) dr = plaka(rot(p, vec2(0.832, 0.555)) / vec2(1.30, 0.80));
      float dz = (1.0 - smoothstep(0.03, 0.03 + max(0.08, fp * 1.6), ds.x)) * yk, dq = (1.0 - smoothstep(0.012, 0.012 + max(0.03, fp * 1.2), dr.x)) * yk; bt *= mix(1.0, 0.82 + 0.36 * ds.y, yk); c = mix(c, mix(bt, bt * 0.55, dz * 0.7), av);
      // taş geçit: düzensiz plaka taş, derzleri badanalı; eğimde basamak (kenarı badanalı, alnı gölgeli)
      vec3 tk = vec3(0.415, 0.395, 0.355) * mix(1.0, 0.78 + 0.44 * ds.y, yk) * (0.84 + 0.32 * nE.r); tk = mix(tk, vec3(0.66, 0.65, 0.61), dz * 0.80); tk = mix(tk, vec3(0.50, 0.485, 0.45), (1.0 - yk) * 0.45);
      float eg = length(sl), bs = smoothstep(0.10, 0.17, eg), bh = hgt / 0.165, fb = fhY / 0.165, bf = fract(bh), bn = 1.0 - smoothstep(0.35, 0.8, fb); if (bs > 0.0) { vec3 b2 = tk * mix(1.0, 0.36, smoothstep(0.30, 0.24, bf)) ; b2 = mix(b2, vec3(0.72, 0.71, 0.68), smoothstep(0.26, 0.32, bf) * (1.0 - smoothstep(0.42, 0.48, bf))); tk = mix(tk, mix(tk * 0.92, b2, bn), bs); }
      c = mix(c, tk, kTa);
      // rıhtım ve meydan: iri kesme taş plakalar; su kenarında harpuşta taşı, dibi yosunlu duvar
      vec3 rk = vec3(0.345, 0.325, 0.285) * mix(1.0, 0.80 + 0.40 * dr.y, yk) * (0.80 + 0.40 * nE.r) * (0.86 + 0.28 * nC.g); rk = mix(rk, vec3(0.20, 0.185, 0.165), dq * 0.65); rk *= 0.94 + 0.12 * nD.g; c = mix(c, rk, kRi);
      // kaldırım ve bordür, asfalt: yamalar, çatlaklar, kenarda toz
      vec3 kd = mix(vec3(0.44, 0.43, 0.41), vec3(0.54, 0.52, 0.49), smoothstep(-0.20 - aa, -0.20 + aa, iy.x)) * (0.86 + 0.28 * nE.r); c = mix(c, kd, kKa * (1.0 - kRi));
      float yama = smoothstep(0.55, 0.63, nC.b * 0.75 + nD.b * 0.25) * 0.7, cat = (1.0 - smoothstep(0.004, 0.016, abs(nD.a - 0.5))) * yk * 0.5; vec3 as = mix(vec3(0.172, 0.167, 0.157), vec3(0.118, 0.117, 0.116), yama) * (0.84 + 0.34 * nE.g) * (1.0 - 0.45 * cat); as = mix(as, vec3(0.24, 0.215, 0.175), (1.0 - smoothstep(0.0, 1.1, iy.x)) * 0.42 * (0.4 + nD.r)); as *= mix(1.0, 0.65, (1.0 - smoothstep(0.02, 0.18, abs(iy.x - 0.08))) * kKa); c = mix(c, as, kAs);
      float ky = max(max(kAs, kTa), max(kRi, max(av, kKa))); c *= mix(1.0, 0.60, (1.0 - smoothstep(0.0, 1.5, duv)) * vd); alb = mix(far, c, near); dn *= 1.0 - 0.9 * ky * near; side *= 1.0 - ky * near; mao = mix(mao, 1.0, ky * near); yolN = max(kAs, max(kTa, kRi)) * near;
      dn += ((ds.yz - 0.5) * 0.10 * (kTa + av * 0.6) + (dr.yz - 0.5) * 0.05 * kRi) * yk * (1.0 - kAs);
    } else { alb = far; dn *= 1.0 - quay; }
    float lamp = step(1.0 - urb * 0.16, fract(hash * 29.3 + 0.7)) * step(0.06, urb), tw = 0.8 + 0.2 * sin(uTime * 1.7 + hash * 40.0), nf = 1.0 - smoothstep(4.0, 14.0, fp);
    vec3 lc = mix(vec3(1.0, 0.70, 0.36), vec3(0.85, 0.92, 1.0), step(0.86, fract(hash * 3.3)));
    emis = lc * (uNight * mix(urb * (0.25 + 0.75 * bl) * (0.5 + nC.g) * 0.10, (yv ? 0.0 : 1.0) * lamp * step(length(cf), 0.2) * 2.4, nf) * tw * 0.42) + (yolN > 0.0 && uNight > 0.02 ? vec3(1.0, 0.62, 0.30) * alb * uNight * yolN * 0.11 * lambaHavuz(p + uGeoUV.xy / uGeoUV.z) * mix(1.0, 0.16, smoothstep(0.05, 0.25, slope)) : vec3(0.0));
    alb *= 1.0 - 0.55 * uNight;
    // rıhtım duvarı: su kenarında kesme taş, altı yosunlu, üstünde harpuşta
    if (quay > 0.01) { float jo = max(1.0 - smoothstep(0.02, 0.06, abs(fract(hgt * 2.2 + 0.5) - 0.5)), 0.0) * (1.0 - smoothstep(0.05, 0.3, fp)); vec3 q = vec3(0.33, 0.31, 0.275) * (0.75 + 0.5 * nE.r) * (1.0 - 0.45 * jo * smoothstep(0.2, 0.5, slope)); q = mix(q, vec3(0.47, 0.45, 0.41) * (0.84 + 0.32 * nE.g), smoothstep(0.92, 1.02, hgt)); q *= mix(vec3(0.34, 0.36, 0.28), vec3(1.0), smoothstep(0.15, 0.65, hs)); alb = mix(alb, q, quay * (1.0 - smoothstep(1.05, 1.20, din))); }
  }
  if (uTexOn < 0.5) alb = mix(vec3(0.34, 0.31, 0.26), vec3(0.08, 0.10, 0.05), cov * 0.6);

  alb *= 1.0 + 0.30 * ince; alb = mix(alb, dot(alb, vec3(0.30, 0.55, 0.15)) * vec3(1.05, 1.0, 0.90), 0.38 * uzA);      // uzakta taş, kuru ot ve çalı tek piksele karışır: toprağın kızılı söner

  // ---- ışık ----
  vec2 cuv = (p - cameraPosition.xz) / 1500.0 + uKeyDir.xz / max(uKeyDir.y, 0.12) + uCloudWind * uTime; float cn = texture(uNoiseTex, cuv * 0.11).r * 0.56 + 0.215, covT = mix(0.80, 0.30, uCloud);
  float sh = (1.0 - uCloudK * smoothstep(covT, covT + 0.22, cn)) * gsh, ndl = max(dot(N, uKeyDir), 0.0), ndg = dot(Ng, uKeyDir);
  if (ndl > 0.0 && uKeyDir.y > 0.0) { sh *= smoothstep(-0.02, 0.10, ndg); if (sh > 0.01) sh *= selfShadow(vec3(vWorld.x, max(vWorld.y, L.x) + 0.25 + hf * 0.5, vWorld.z), uKeyDir, yum); if (sh > 0.01) { vec2 jj = vec2(fract(52.9829189 * fract(dot(gl_FragCoord.xy + 5.588238 * uFrame, vec2(0.06711056, 0.00583715)))), fract(52.9829189 * fract(dot(gl_FragCoord.yx + 31.7 + 3.171 * uFrame, vec2(0.06711056, 0.00583715))))); sh *= occShadowJ(vWorld + vec3(0.0, 0.30, 0.0), uKeyDir, vec3((jj - 0.5) * 2.6, jj.x)); } }
  float occ = clamp(1.0 + ridge * 0.055, 0.45, 1.12) * clamp(1.0 + ridge2 * 0.030, 0.60, 1.10) * occAO(vWorld) * mix(1.0, mao, 0.75);
  vec3 up = uKeyColor * max(uKeyDir.y, 0.0) * 0.30 + uSkyAmb * PI * 0.25;                                                       // çevre yamaçlardan seken ışık
  vec3 E = uKeyColor * ndl * sh + uSkyAmb * PI * (0.52 + 0.40 * N.y) * occ + up * (0.5 - 0.42 * N.y) * occ * vec3(1.0, 0.92, 0.80);
  vec3 col = alb * E * 0.3183 + emis;
  if (wet > 0.01) { vec3 V = normalize(cameraPosition - vWorld), Hh = normalize(V + uKeyDir); col += (uKeyColor * sh * ndl * pow(max(dot(N, Hh), 0.0), 60.0) * 0.5 + uSkyAmb * 0.05) * wet; }      // ıslak kaya parlar
  gl_FragColor = vec4(col, 0.0);
}`;

export function createTerrain(geo) {
  const pos = new Float32Array((G + 1) * (G + 1) * 3), idx = new Uint16Array(G * G * 6);
  let k = 0;
  for (let j = 0; j <= G; j++) for (let i = 0; i <= G; i++) { pos[k++] = i / G; pos[k++] = j / G; pos[k++] = 0; }
  k = 0;
  for (let j = 0; j < G; j++) for (let i = 0; i < G; i++) { const a = j * (G + 1) + i, b = a + 1, c = a + G + 1, d = c + 1; if ((i + j) & 1) { idx[k++] = a; idx[k++] = c; idx[k++] = b; idx[k++] = b; idx[k++] = c; idx[k++] = d; } else { idx[k++] = a; idx[k++] = c; idx[k++] = d; idx[k++] = a; idx[k++] = d; idx[k++] = b; } }
  const g = new THREE.InstancedBufferGeometry(), node = new THREE.InstancedBufferAttribute(new Float32Array(MAXN * 4), 4); node.setUsage(THREE.DynamicDrawUsage);
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setIndex(new THREE.BufferAttribute(idx, 1)); g.setAttribute('iNode', node); g.instanceCount = 0;
  uni('uLodK', 7.4);
  const mat = new THREE.ShaderMaterial({
    uniforms: pick('uGeoTex', 'uGeoNrm', 'uGeoKaya', 'uGeoOrtu', 'uGeoUV', 'uRelTex', 'uRelO', 'uLodK', 'uZemA', 'uZemN', 'uNoiseTex', 'uKeyDir', 'uKeyColor', 'uSkyAmb', 'uCloudWind', 'uTime', 'uCloud', 'uCloudK', 'uNight', 'uYesil', 'uTexOn', 'uNormalOn', 'uPBROn', 'uFrame', 'uOccTex', 'uOccUV', 'uYolTex'),
    vertexShader: VERT, fragmentShader: FRAG, side: THREE.DoubleSide,
  });
  const mesh = new THREE.Mesh(g, mat); mesh.frustumCulled = false; mesh.renderOrder = 400;

  // düğüm başına en yüksek kara (8 m'lik basamaklar, 0: kara yok). Kıyı 30 m kadar yer değiştirebildiği için komşu hücreler de sayılır.
  const N = geo.N, H = geo.raw.h, D = geo.raw.sd, pyr = [];
  { const a = new Uint8Array(N * N), t = new Uint8Array(N * N);
    for (let i = 0; i < N * N; i++) a[i] = D[i] < 45 ? 2 + Math.ceil(Math.max(0, H[i]) / 8) : 0;
    for (const k of geo.kayalik.liste.concat(PARCA.map((q) => ({ x: q.x, z: q.z, a: q.a + q.b, tepe: 3 })))) if (k.tepe > -1.7) { const q = 2 + Math.ceil(Math.max(0, k.tepe * 1.35) / 8), i0 = Math.floor((k.x - k.a - 12 - geo.x0) / geo.cell), i1 = Math.floor((k.x + k.a + 12 - geo.x0) / geo.cell), j0 = Math.floor((k.z - k.a - 12 - geo.z0) / geo.cell), j1 = Math.floor((k.z + k.a + 12 - geo.z0) / geo.cell); for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) if (a[j * N + i] < q) a[j * N + i] = q; }
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const q = j * N + i; let v = a[q]; if (i > 0 && a[q - 1] > v) v = a[q - 1]; if (i < N - 1 && a[q + 1] > v) v = a[q + 1]; t[q] = v; }
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const q = j * N + i; let v = t[q]; if (j > 0 && t[q - N] > v) v = t[q - N]; if (j < N - 1 && t[q + N] > v) v = t[q + N]; a[q] = v; }
    pyr.push(a);
    for (let n = N >> 1; n >= 1; n >>= 1) { const s = pyr[pyr.length - 1], m = n * 2, o = new Uint8Array(n * n); for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const q = j * 2 * m + i * 2; o[j * n + i] = Math.max(s[q], s[q + 1], s[q + m], s[q + m + 1]); } pyr.push(o); } }

  const pl = Array.from({ length: 5 }, () => new Float64Array(4)), pv = new THREE.Matrix4();
  let cnt = 0, K = 7.4, cx = 0, cz = 0, ox = 0, oz = 0;
  function visit(l, i, j) {
    const n = N >> l, m = pyr[l][j * n + i]; if (!m) return;
    const S = geo.cell * (1 << l), x = geo.x0 + i * S - ox, z = geo.z0 + j * S - oz, top = (m - 2) * 8 + 26;
    for (let q = 0; q < 5; q++) { const p = pl[q]; if (p[0] * (p[0] > 0 ? x + S : x) + p[1] * (p[1] > 0 ? top : -3) + p[2] * (p[2] > 0 ? z + S : z) + p[3] < 0) return; }
    if (l > 0) {
      const dx = Math.max(x - cx, 0, cx - x - S), dz = Math.max(z - cz, 0, cz - z - S);
      if (Math.hypot(dx, dz) < K * S * 0.5) {      // yakın çocuk önce: ön yüzey önce çizilir
        const a = cx > x + S / 2 ? 1 : 0, b = cz > z + S / 2 ? 1 : 0; visit(l - 1, i * 2 + a, j * 2 + b); visit(l - 1, i * 2 + 1 - a, j * 2 + b); visit(l - 1, i * 2 + a, j * 2 + 1 - b); visit(l - 1, i * 2 + 1 - a, j * 2 + 1 - b); return;
      }
    }
    if (cnt < MAXN) { const o = cnt++ * 4, A = node.array; A[o] = x; A[o + 1] = z; A[o + 2] = S; A[o + 3] = l; }
  }
  return {
    mesh, get counts() { return { tris: cnt * G * G * 2, nodes: cnt }; },
    get K() { return K; }, set K(v) { K = v; U.uLodK.value = v; },
    // görünen parçaları seç (kamera matrisi hazır olmalı)
    update(camera, org) {
      const e = pv.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse).elements; ox = org.x; oz = org.z; cx = camera.position.x; cz = camera.position.z;
      for (let q = 0; q < 5; q++) { const r = q >> 1, s = q & 1 ? -1 : 1; for (let c = 0; c < 4; c++) pl[q][c] = e[c * 4 + 3] + s * e[c * 4 + r]; }
      cnt = 0; visit(11, 0, 0); g.instanceCount = cnt; if (node.clearUpdateRanges) { node.clearUpdateRanges(); node.addUpdateRange(0, cnt * 4); } node.needsUpdate = true;
    },
  };
}
