// Yapı taşları: tek çizimde çok sayıda kutu (kırma çatılı ya da düz) ve silindir (koni ya da kubbe başlıklı) basar.
// Evler (js/town.js), fenerler ve tapınaklar (js/landmarks.js) bunlarla kurulur. Aydınlatma araziyle aynıdır:
// güneş/ay + gök + zeminden yansıyan ışık, bulut gölgesi ve arazinin gölgesi (örnek başına bir kez, köşe aşamasında).
// Örnek verisi: iPos (taban merkezi), iSize (en, yükseklik, derinlik, çatı/başlık yüksekliği; silindirde eksi: kubbe),
// iCol (duvar rengi, yön açısı), iRoof (çatı rengi, tohum; +100: moloz taş duvarlı),
// iFlag: tam kısmı yüzey türü (0 ev, 1 apartman, 2 düz, 3 kesme taş, 4 mermer sütun, 5 cam, 6 balkon, 7 moloz taş duvar),
// ilk ondalığı kat sayısı, ikincisi işaretler (1: zemini dükkân, 2: ön yüzü balkonlu, 4: çatı katı, altında dükkân yok).
// Pencere, kapı, balkon ve dükkânlar duvar düzleminin içine doğru gerçek derinliktedir: bakış ışını açıklığın içinde yürütülür (söve, lento
// altı, cam, perde ayrı ayrı bulunur), güneş de aynı biçimde izlenir; saçağın, panjurun ve üst balkonun gölgesi duvara düşer.
import { THREE, pick } from './lib.js';

export const TERRAIN_SHADOW = /* glsl */`
uniform sampler2D uGeoTex; uniform vec4 uGeoUV;
float terrainShadow(vec3 w, vec3 L) {
  float vis = 1.0;
  if (L.y < 0.7 && L.y > 0.0) {
    bool uzak = distance(w.xz, cameraPosition.xz) > 2200.0; float t = uzak ? 90.0 : 70.0, bk = uzak ? 2.7 : 1.7; int n = uzak ? 4 : 8;      // uzaktaki yapıda daha seyrek adım
    for (int i = 0; i < n; i++) {
      vec3 q = w + L * t;
      float hq = textureLod(uGeoTex, q.xz * uGeoUV.z + uGeoUV.xy, 0.0).r;
      vis = min(vis, clamp((q.y - hq) / (t * 0.045) + 0.7, 0.0, 1.0));
      t *= bk;
    }
  }
  return vis;
}`;

// Yapıların ve ağaçların gölgesi: üstten bakışla çizilmiş bir yükseklik haritasında (js/town.js) güneşe doğru yürünür.
// p: gölgelenen nokta, L: ışık yönü. 0 gölge .. 1 aydınlık. occAO: çevresi yapılarla sarılı zeminin gök ışığı azalır.
export const OCC_SHADOW = /* glsl */`
uniform sampler2D uOccTex; uniform vec4 uOccUV;
// j: nokta nokta değişen küçük kayma (m) ve adım kayması; gölge kenarı merdiven gibi durmaz, zamansal biriktirme yumuşatır
float occShadowJ(vec3 p, vec3 L, vec3 j) {
  if (uOccUV.w < 0.5 || L.y <= 0.02) return 1.0;
  vec2 c = (p.xz - uOccUV.xy) * uOccUV.z;
  if (max(abs(c.x), abs(c.y)) > 0.485) return 1.0;
  float vis = 1.0, t = 1.0 + 0.5 * j.z;
  for (int i = 0; i < 9; i++) {
    vec3 q = p + L * t;
    float ho = textureLod(uOccTex, (q.xz + j.xy * (1.0 + t * 0.02) - uOccUV.xy) * uOccUV.z + 0.5, 0.0).r;
    vis = min(vis, clamp((q.y - ho) / (0.5 + t * 0.06) + 1.0, 0.0, 1.0));
    t *= 1.55;
  }
  return vis;
}
float occShadow(vec3 p, vec3 L) { return occShadowJ(p, L, vec3(0.0)); }
float occAO(vec3 p) {
  if (uOccUV.w < 0.5) return 1.0;
  vec2 c = (p.xz - uOccUV.xy) * uOccUV.z;
  if (max(abs(c.x), abs(c.y)) > 0.485) return 1.0;
  vec2 uv = c + 0.5; float e = 3.5 * uOccUV.z, y = p.y + 0.5;
  float a = max(texture(uOccTex, uv + vec2(e, 0.0)).r - y, 0.0) + max(texture(uOccTex, uv - vec2(e, 0.0)).r - y, 0.0) + max(texture(uOccTex, uv + vec2(0.0, e)).r - y, 0.0) + max(texture(uOccTex, uv - vec2(0.0, e)).r - y, 0.0);
  return 1.0 - 0.42 * clamp(a / 22.0, 0.0, 1.0);
}`;

export const CLOUD_SHADOW = /* glsl */`
float cloudShadow(vec3 w) {
  vec2 cuv = (w.xz - cameraPosition.xz) / 1500.0 + uKeyDir.xz / max(uKeyDir.y, 0.12) + uCloudWind * uTime;
  float cn = texture(uNoiseTex, cuv * 0.11).r * 0.56 + 0.215, covT = mix(0.80, 0.30, uCloud);
  return 1.0 - uCloudK * smoothstep(covT, covT + 0.22, cn);
}`;

// Örnek yerel konumu. Evler kusursuz kutu değildir: köşeler yerinden oynar (plan tam dikdörtgen olmaz), duvarlar hafifçe yatıktır,
// saçak hizası düz değildir, mahya ortada durmaz ve bir ucu düşüktür; üç evden biri beşik çatılıdır. Apartmanlarda etki dörtte bir;
// fener ve tapınak parçalarında yok. (Gölge haritası çizimi de aynı işlevi kullanır.)
// part: 0 duvar, 1 çatı ve saçak, 2 düz dam, 3 silindir başlığı, 6 balkon döşemesi, 7 korkuluk, 8 tente
export const PRIM_LOCAL = /* glsl */`
float primHash(float n, float seed) { return fract(sin(n * 12.9898 + seed * 78.233) * 43758.5453); }
vec3 primLocal(vec3 pos, float part, vec4 size, float seed0, float flag0) {
  float seed = mod(seed0, 100.0), flag = floor(flag0 + 0.001); vec3 l = pos * size.xyz;
  if (part > 5.5) return part > 7.5 && size.w < 0.5 ? vec3(0.0) : vec3(pos.x * size.x, pos.y, pos.z * size.z);
  if (part > 2.5) {                                    // silindir başlığı: koni (w > 0) ya da kubbe (w < 0)
    float t = pos.y - 1.0, rr = size.w < 0.0 ? sqrt(max(1.0 - t * t, 0.0)) : 1.0 - t;
    l.xz = pos.xz * size.xz * rr * 1.04; l.y = size.y + t * abs(size.w);
    return l;
  }
  bool roof = part > 0.5 && part < 1.5, sirt = roof && pos.y > 1.5;
  if (roof) {                                          // çatı; düz damlı yapıda gövdenin içine gömülür
    if (sirt) { if (flag < 0.5 && primHash(41.0, seed) > 0.68) l.x = sign(pos.x) * (size.x * 0.5 + 0.30); } else l.xz += sign(pos.xz) * min(vec2(0.42), size.xz * 0.05);
    l.y = size.w > 0.05 ? size.y - 0.10 + max(pos.y - 1.0, 0.0) * size.w - (pos.y < 0.95 ? 0.15 : 0.0) : size.y - 0.5;
  }
  float k = flag < 0.5 ? 1.0 : (flag < 1.5 ? 0.25 : 0.0);
  if (k > 0.0) {
    float cid = step(0.0, pos.x) + 2.0 * step(0.0, pos.z);
    if (sirt) {                                        // mahya: yana kaymış, bir ucu düşük
      l.z += (primHash(31.0, seed) - 0.5) * 0.9 * k;
      l.y += (primHash(33.0 + step(0.0, pos.x), seed) - 0.6) * 0.45 * k;
    } else {
      l.xz += (vec2(primHash(cid + 1.0, seed), primHash(cid + 5.0, seed)) - 0.5) * 0.7 * k;
      if (pos.y > 0.5) l.y += (primHash(cid + 20.0, seed) - 0.5) * 0.26 * k;
    }
    l.x += (primHash(11.0, seed) - 0.5) * 0.03 * k * l.y; l.z += (primHash(12.0, seed) - 0.5) * 0.03 * k * l.y;
  }
  return l;
}`;

const VERT = /* glsl */`
attribute float aPart;
attribute vec3 iPos; attribute vec4 iSize; attribute vec4 iCol; attribute vec4 iRoof; attribute float iFlag;
uniform vec3 uKeyDir;
varying vec3 vL, vW; varying float vPart; flat varying vec3 vWall, vRoofC, vYon; flat varying vec4 vOlcu; flat varying float vSeed, vTop, vTas, vSh; flat varying int vTip, vIm;
${TERRAIN_SHADOW}
${PRIM_LOCAL}
void main() {
  vec3 l = primLocal(position, aPart, iSize, iRoof.w, iFlag);
  float c = cos(iCol.w), s = sin(iCol.w);
  vec3 base = iPos + modelMatrix[3].xyz;
  vec3 w = vec3(l.x * c + l.z * s, l.y, -l.x * s + l.z * c) + base;
  vL = l; vW = w; vWall = iCol.rgb; vRoofC = iRoof.rgb; vPart = aPart; vSeed = mod(iRoof.w, 100.0); vTas = step(100.0, iRoof.w); vTop = iSize.y;
  float fl = iFlag + 0.001; vTip = int(floor(fl)); float on = floor(fract(fl) * 10.0); vIm = int(floor(fract(fl * 10.0) * 10.0)); vOlcu = vec4(iSize.x, iSize.z, on, iSize.w); vYon = vec3(c, s, 0.0);
  vSh = terrainShadow(base + vec3(0.0, min(iSize.y, 30.0) * 0.6 + 2.0, 0.0), uKeyDir);
  gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0);
}`;

const FRAG = /* glsl */`
precision highp sampler2DArray;
uniform vec3 uKeyDir, uKeyColor, uSkyAmb; uniform vec2 uCloudWind; uniform sampler2D uNoiseTex, uEnvTex; uniform sampler2DArray uYapA, uYapN;
uniform float uTime, uCloud, uCloudK, uNight, uTexOn, uFrame; uniform vec4 uGeoUV;
varying vec3 vL, vW; varying float vPart; flat varying vec3 vWall, vRoofC, vYon; flat varying vec4 vOlcu; flat varying float vSeed, vTop, vTas, vSh; flat varying int vTip, vIm;
const float PI = 3.14159265;
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
vec2 equirectUV(vec3 d) { return vec2(atan(d.z, d.x) * 0.15915494 + 0.5, asin(clamp(d.y, -1.0, 1.0)) * 0.31830989 + 0.5); }
${CLOUD_SHADOW}
${OCC_SHADOW}
vec2 gQx, gQy; vec3 gNt;                                              // doku türevleri (dallardan önce alınır), son okunan normal
vec3 doku(vec2 q, float S, float kat) { vec3 u = vec3(q / S, kat); gNt = textureGrad(uYapN, u, gQx / S, gQy / S).rgb; gNt.xy = gNt.xy * 2.0 - 1.0; return textureGrad(uYapA, u, gQx / S, gQy / S).rgb; }
float gur(vec2 u, float lod, int k) { return textureLod(uNoiseTex, u, lod)[k]; }
vec4 katman(vec2 u, vec2 S, float k) { return textureGrad(uYapA, vec3(u, k), gQx / S, gQy / S); }
// dükkânın içi: camın 1,5 m ardında duran basılmış görüntü; bakış kaydıkça içerisi de kayar. k: 4 fırın, 5 market, 6 kahve, 7 denizci
vec3 dukIc(vec2 p, vec2 vd, float k, float ay) { vec2 P = p - vd * 1.5; return katman(clamp(vec2(P.x * ay / 3.84 + 0.5, (2.75 - P.y) / 3.0), 0.015, 0.985), vec2(3.84, 3.0), k).rgb; }
// saksılar (9. katman, örtülü): q sprite'ın alt ortasına göre yer (b ile ölçeklenmiş), c: hangisi (0,0 sardunya; .5,0 fesleğen tenekeleri; 0,.5 tek saksı; .5,.5 begonvil)
vec4 saksi(vec2 q, vec2 c, float b) { q /= b; if (abs(q.x) > 0.49 || q.y < 0.01 || q.y > 0.99) return vec4(0.0); return katman(c + vec2(q.x + 0.5, 1.0 - q.y) * 0.5, vec2(2.0 * b), 9.0); }
// tabela: 8 sıra; x: -1..1, y: 0..1 (alttan)
vec3 tabela(vec2 q, float sira, vec2 S) { return katman(vec2(q.x * 0.5 + 0.5, (sira + 1.0 - clamp(q.y, 0.03, 0.97)) * 0.125), vec2(S.x, S.y * 8.0), 8.0).rgb; }
// vitrin: doğrama, kapı kanadı, etek tahtası, cam ve içerisi. P: doğrama düzlemindeki nokta. .a: cam payı
vec4 vitrin(vec2 P, vec2 vd, float hw, float y0, float y1, float k, float ay, vec3 renk, vec3 icI, out float oy) {
  float X = P.x * ay, kx = hw - 0.98, orta = hw > 1.35 ? abs(X - (kx - hw) * 0.5) : 9.0, et = X < kx ? y0 + 0.46 : y0 + 0.30, tr = y1 - 0.42, c = min(min(min(hw - abs(P.x), abs(X - kx)), min(orta, y1 - P.y)), P.y > et - 0.2 ? min(abs(P.y - et), X > kx || hw > 1.0 ? abs(P.y - tr) : 9.0) : 9.0);
  oy = 1.0; if (P.y < et) { float e = min(min(hw - abs(P.x), abs(X - kx)), min(et - P.y, P.y - y0)); oy = smoothstep(0.05, 0.075, e) * (1.0 - smoothstep(0.085, 0.11, e)); return vec4(renk * (0.92 - 0.35 * oy), 0.0); }
  if (X > kx && abs(X - kx - 0.12) < 0.022 && abs(P.y - 1.08) < 0.14) return vec4(0.30, 0.27, 0.20, 0.0);      // kapı kolu
  if (c < 0.045) { oy = smoothstep(0.0, 0.03, c); return vec4(renk * (0.80 + 0.35 * oy), 0.0); }
  return vec4(dukIc(P, vd, k, ay) * icI * (0.62 + 0.38 * smoothstep(0.04, 0.22, c)), 1.0);
}
vec3 dogRenk(float a) { return a < 0.22 ? vec3(0.045, 0.11, 0.085) : a < 0.44 ? vec3(0.05, 0.12, 0.24) : a < 0.66 ? vec3(0.17, 0.095, 0.045) : a < 0.82 ? vec3(0.60, 0.59, 0.55) : vec3(0.075, 0.08, 0.085); }
vec3 tenteRenk(float a) { return a < 0.24 ? vec3(0.09, 0.19, 0.36) : a < 0.44 ? vec3(0.38, 0.075, 0.05) : a < 0.64 ? vec3(0.075, 0.21, 0.12) : a < 0.82 ? vec3(0.62, 0.54, 0.38) : vec3(0.46, 0.20, 0.07); }

float lambaHavuz(vec2 P) { P /= 21.0; vec2 c = floor(P), j = fract(sin(vec2(dot(c, vec2(12.99, 78.23)), dot(c, vec2(39.35, 11.14)))) * 43758.5) - 0.5, d = (fract(P) - 0.5 - j * 0.34) * 21.0; return 0.20 + 1.7 * exp(-dot(d, d) / 24.0); }      // sokak lambalarının yerdeki ışık havuzları: 21 metrede bir direk
void main() {
  vec3 n = normalize(cross(dFdx(vW), dFdy(vW))), Vv = cameraPosition - vW; if (dot(n, Vv) < 0.0) n = -n;
  if (vPart > 2.5 && vPart < 3.5 && vOlcu.w < 0.0) { vec3 k = vec3(vL.x / (vOlcu.x * vOlcu.x * 0.27), max(vL.y - vTop, 0.0) / (vOlcu.w * vOlcu.w), vL.z / (vOlcu.y * vOlcu.y * 0.27)), d = normalize(vec3(k.x * vYon.x + k.z * vYon.y, k.y, -k.x * vYon.y + k.z * vYon.x)); if (dot(d, Vv) > 0.0) n = d; }      // kubbe: pürüzsüz
  float dist = length(Vv), c = vYon.x, s = vYon.y; vec3 V = Vv / dist, up = vec3(0.0, 1.0, 0.0), nl = vec3(n.x * c - n.z * s, n.y, n.x * s + n.z * c);
  bool cati = vPart > 0.5 && vPart < 1.5 && nl.y > 0.22, yatay = abs(nl.y) > 0.7 && !cati, yan = abs(nl.x) > abs(nl.z);
  vec3 T = yan ? vec3(s, 0.0, c) : vec3(c, 0.0, -s), B = up; float hz = yan ? vL.z : vL.x, W = yan ? vOlcu.y : vOlcu.x; vec2 q = vec2(hz, vL.y);
  if (cati) { vec3 h = normalize(vec3(nl.z, 0.0, -nl.x) + vec3(1e-5, 0.0, 0.0)), e = cross(nl, h); if (e.y < 0.0) { e = -e; } q = vec2(dot(vL, h), dot(vL, e)); T = vec3(h.x * c + h.z * s, h.y, -h.x * s + h.z * c); B = vec3(e.x * c + e.z * s, e.y, -e.x * s + e.z * c); }
  else if (yatay) { q = vL.xz; T = vec3(c, 0.0, -s); B = vec3(s, 0.0, c); }
  gQx = dFdx(q); gQy = dFdy(q); gQx.y = -gQx.y; gQy.y = -gQy.y; float fw = max(length(gQx), length(gQy)), lod = clamp(log2(fw * 28.0), 0.0, 7.0);      // fw: pikselin duvardaki boyu (m)
  vec2 qt = vec2(q.x, -q.y);
  vec3 alb = vWall, emis = vec3(0.0), N = n, ek = vec3(0.0); float ao = 1.0, sun = 1.0, sd = vSeed, age = pow(fract(sd * 4.13), 2.2), nk = 1.0 - smoothstep(0.05, 0.5, fw);

  if (cati && vTip < 3) {
    // ---- kiremit çatı: basılmış doku (sıra sıra oluklu kiremit), eskimiş ve değişmiş kiremitler, yosun, mahya kireci ----
    float wth = fract(sd * 2.17); vec3 t = doku(qt + sd * 5.3, 3.2, 0.0) / 0.36; vec3 nt = gNt;
    float g1 = gur(q * 0.045 + sd, lod - 2.0, 1), g2 = gur(q * 0.085 + sd, lod - 1.0, 2);
    alb = mix(vRoofC, vec3(dot(vRoofC, vec3(0.36))) * vec3(1.18, 1.0, 0.86), wth * 0.42) * (0.80 + 0.40 * wth) * t * (0.80 + 0.40 * g1);
    alb = mix(alb, vec3(0.13, 0.13, 0.085) * (0.7 + 0.6 * g1), smoothstep(0.50, 0.80, g2) * 0.65 * wth); N = normalize(n + (T * nt.x - B * nt.y) * 0.85); ao = nt.z;
    float mah = vTop - 0.10 + vOlcu.w - vL.y; alb = mix(alb, vec3(0.50, 0.44, 0.38), (1.0 - smoothstep(0.10, 0.17, mah)) * 0.6 * nk);
  } else if (vTip == 0 || vTip == 1) {
    bool ev = vTip == 0;
    if (yatay) {      // düz dam: evde badanalı teras, apartmanda beton, su yalıtımı, parapet dibi
      vec3 t = doku(qt + sd, 3.4, 2.0) / 0.6; float g1 = gur(q * 0.05 + sd, lod - 2.0, 0); alb = (ev ? vWall * 0.80 : mix(vec3(0.36, 0.35, 0.33), vec3(0.50, 0.49, 0.47), step(0.5, fract(sd * 3.3)))) * t * (0.78 + 0.40 * g1);
      ao = 0.72 + 0.28 * smoothstep(0.0, 0.9, min(0.5 * vOlcu.x - abs(vL.x), 0.5 * vOlcu.y - abs(vL.z)));
    } else {
      // ---- duvar ----
      float FH = ev ? 2.95 : 3.0, kat = vOlcu.z, yT = vTop - (ev ? 0.62 : 0.95) - vL.y, r = floor(yT / FH), y = FH - (yT - r * FH);        // r: üstten kat sırası, y: kat tabanından yükseklik
      bool on = !yan && nl.z > 0.0, govde = yT > 0.0 && r < kat && vPart < 0.5, zemin = r > kat - 1.5, kaide = ev && r >= kat;
      float yk = (yan ? 17.0 : 0.0) + (yan ? step(0.0, nl.x) : step(0.0, nl.z)) * 31.0;
      vec3 K = uKeyDir; float vn = max(dot(V, n), 0.07), ln = dot(K, n); vec2 vd = vec2(dot(V, T), V.y) / vn, ld = vec2(dot(K, T), K.y) / max(ln, 0.05);
      vec3 t; float kN = 0.9;
      if (vTas > 0.5 || kaide) { t = doku(qt + sd * 3.1, 3.6, 1.0) / 0.36; if (kaide) alb = mix(vec3(0.40, 0.37, 0.32), vWall, vTas); } else { t = doku(qt + sd * 2.3, 3.4, 2.0) / 0.6; t *= textureGrad(uYapA, vec3(qt / 11.0 + sd * 0.7, 2.0), gQx / 11.0, gQy / 11.0).rgb / 0.6; t = mix(vec3(1.03), t, (ev ? 0.24 : 0.16) + 0.60 * age); kN = ev ? 0.30 : 0.10; }
      vec3 nt = gNt; alb *= t; ao = mix(1.0, nt.z, 0.8); N = normalize(n + (T * nt.x - up * nt.y) * kN);
      // yıpranma: zeminden yürüyen nem, saçak altı akıntı izi, dökük sıva
      float w1 = gur(q * 0.031 + sd * 0.7, lod - 3.0, 1), w2 = gur(q * 0.14 + sd * 1.3, lod - 1.0, 0), ak = gur(vec2(hz * 0.85 + sd, vL.y * 0.025), lod, 0), zem = vL.y - 1.5;
      alb *= 0.93 + 0.12 * w1; alb = mix(alb, alb * vec3(0.60, 0.63, 0.55), (1.0 - smoothstep(0.1, 0.8 + 1.1 * w2, zem)) * (0.16 + 0.6 * age)); alb *= 1.0 - 0.34 * age * smoothstep(vTop - 2.8, vTop - 0.3, vL.y) * smoothstep(0.5, 0.78, ak);
      if (vTas < 0.5 && !kaide && ev) { float pk = smoothstep(0.705 - 0.13 * age, 0.745 - 0.13 * age, w1 * 0.55 + w2 * 0.45) * step(0.36, age) * nk; alb = mix(alb, vec3(0.36, 0.32, 0.26) * (0.6 + 0.8 * w2), pk * 0.75); }
      // saçak gölgesi (kırma çatı 0,4 m, düz dam ve parapet silmesi 0,12 m dışarı taşar)
      float sac = vOlcu.w > 0.05 ? 0.40 : 0.12, st = vTop - (vOlcu.w > 0.05 ? 0.25 : 0.05) - vL.y; if (ev) { sun *= smoothstep(-0.03, 0.05, st - sac * ld.y); ao *= 0.70 + 0.30 * smoothstep(0.0, 0.7, st); }

      // mimari: köşe plasteri, kat silmesi, saçak altı profili; boyası duvardan açık ya da taş renginde
      float stil = fract(sd * 12.71), kx = 0.5 * W - abs(hz); vec3 sr = mix(min(vWall * 1.22 + 0.05, vec3(0.80)), vec3(0.60, 0.55, 0.46), step(0.72, fract(sd * 19.3)));
      if (ev && vTas < 0.5 && !kaide && uTexOn > 0.5 && fw < 1.1) {
        float pl = stil > 0.45 ? 1.0 - smoothstep(0.34 - fw, 0.34 + fw, kx) : 0.0, sl = stil > 0.30 && r < kat - 1.0 && r >= 0.0 ? 1.0 - smoothstep(0.15 - fw, 0.15 + fw, y) : 0.0, st2 = vTop - (vOlcu.w > 0.05 ? 0.25 : 0.05) - vL.y, ss = stil > 0.30 ? 1.0 - smoothstep(0.30 - fw, 0.30 + fw, st2) : 0.0, m = max(max(pl, sl), ss);
        alb = mix(alb, sr * (0.90 + 0.14 * w2), m * 0.85); if (nk > 0.0 && m > 0.0) { N = normalize(mix(N, n + up * (sl > 0.0 ? 0.55 * sin((y - 0.02) * 42.0) : ss > 0.0 ? 0.55 * sin(st2 * 40.0) : 0.0) + T * sign(hz) * (pl > 0.0 ? 0.8 * (1.0 - smoothstep(0.0, 0.05, abs(kx - 0.34))) : 0.0), m * nk)); ao *= 1.0 - 0.25 * sl * smoothstep(0.10, 0.15, y); }
        if (stil > 0.30 && r < kat && r >= 0.0 && ln > 0.0) { float g = FH - y; if (r >= 1.0) sun *= mix(1.0, smoothstep(-0.02, 0.03, g - 0.07 * ld.y), 1.0 - smoothstep(0.1, 0.4, fw)); }      // silmenin gölgesi
      }
      if (fw < 0.09 && age > 0.35) { float cz = abs(w2 * 0.6 + gur(q * 0.41 + sd * 2.0, max(lod - 1.0, 0.0), 1) * 0.4 - 0.5); alb *= 1.0 - 0.42 * (1.0 - smoothstep(0.0, 0.006 + fw * 0.4, cz)) * smoothstep(0.35, 0.75, age) * (1.0 - smoothstep(0.02, 0.09, fw)); }      // kılcal çatlak
      float by = sign(fract(sd * 21.7) - 0.5) * (0.5 * W - (ev ? 0.52 : 0.28)); bool boru = false; if (fw < 0.2 && fract(sd * 15.3) > 0.35) { float bx = abs(hz - by); boru = bx < 0.055 && vL.y < vTop - 0.3 && vPart < 0.5 && uTexOn > 0.5 && fw < 0.16; if (bx < 0.16 && ln > 0.0) sun *= mix(1.0, 0.35, step(abs(hz - by + ld.x * 0.08), 0.05) * (1.0 - smoothstep(0.08, 0.2, fw))); }

      if (govde && uTexOn > 0.5) {
        float nC = max(1.0, floor((W - 1.0) / (ev ? 2.6 + fract(sd * 1.31) * 0.8 : 3.5))), cw = (W - (ev ? 0.9 : 0.3)) / nC, gx = (hz + 0.5 * cw * nC) / cw, ci = floor(gx), dx = (gx - ci - 0.5) * cw; bool ic = ci >= 0.0 && ci < nC;
        vec2 hc = vec2(ci + yk, r) + vec2(sd * 7.0, sd * 3.0); float h1 = hash(hc), h2 = hash(hc + 5.3), h3 = hash(hc + 11.9), lit = step(ev ? 0.64 : 0.69, h3) * mix(0.10, 0.80, pow(fract(h3 * 71.0), 1.8));      // her evde başka ışık: kiminde gece lambası, kiminde avize
        vec3 isik = mix(mix(vec3(1.0, 0.50, 0.19), vec3(1.0, 0.70, 0.40), fract(h3 * 53.7)), vec3(0.52, 0.66, 0.92) * 0.7, step(0.90, fract(h3 * 37.3))) * uNight * lit;
        float yakin = 1.0 - smoothstep(0.22, 0.60, fw), gece = 1.0 - smoothstep(1.4, 3.0, fw);      // gece: uzakta da ışık yalnız pencerenin kendisinden gelir
        if (ev) {
          float sk = fract(sd * 3.71), kc = floor(fract(sd * 9.7) * nC), oc = floor(nC * 0.5); vec3 pan = sk < 0.38 ? vec3(0.055, 0.12, 0.25) : sk < 0.62 ? vec3(0.05, 0.14, 0.09) : sk < 0.84 ? vec3(0.17, 0.10, 0.055) : vec3(0.34, 0.37, 0.38), dog = sk < 0.5 ? vec3(0.72) : pan;
          bool dukkan = (vIm & 1) == 1 && on && zemin, kapi = on && zemin && ci == kc && !dukkan, balk = (vIm & 2) == 2 && on && !zemin && ci == oc, var = ic && (kapi || balk || dukkan || h1 < (on ? 0.93 : yan ? 0.50 : 0.58)) && !(zemin && !on && h2 > 0.6);
          float hw = 0.40 + 0.13 * fract(sd * 5.7), y0 = 0.95, y1 = 2.30, D = mix(0.15, 0.30, vTas); if (kapi) { hw = 0.55; y0 = 0.0; } if (balk) { hw = 0.52; y0 = 0.02; } if (dukkan) { hw = cw * 0.5 - 0.20; y0 = 0.05; y1 = 2.22; D = 0.12; }
          float dk2 = hash(vec2(floor(ci * 0.5), sd * 3.0)), dTip = floor(dk2 * 4.0), dAy = fract(dk2 * 37.0) < 0.5 ? -1.0 : 1.0; bool dAcik = h2 > 0.14, tnt = fract(sd * 2.9 + ci * 0.5) < 0.62; vec3 dR = dogRenk(fract(dk2 * 11.0)), icI = !dukkan ? vec3(0.0) : uSkyAmb * 0.62 + uKeyColor * 0.045 * max(uKeyDir.y, 0.0) + vec3(1.0, 0.72, 0.46) * (0.03 + 0.15 * uNight);
          float ps = fract(sd * 6.31), ax = abs(dx); bool panj = !kapi && !dukkan && ps < 0.80, kapali = panj && h2 < 0.16;
          if (var && yakin > 0.0) {
            vec2 p = vec2(dx, y); bool ic0 = ax < hw && y > y0 && y < y1;
            if (ic0) {
              vec2 P = p - vd * D, Q = P + ld * D; float gs = ln > 0.0 && abs(Q.x) < hw && Q.y > y0 && Q.y < y1 ? 1.0 : 0.0; sun *= gs; ao = 0.62;
              if (kapali && !balk) { P = p - vd * 0.03; alb = pan * (0.75 + 0.35 * step(0.35, fract(P.y * 14.0)) * nk) * (abs(P.x) < 0.012 ? 0.4 : 1.0); N = n; sun = ln > 0.0 ? 1.0 : 0.0; ao = 0.9; }
              else if (P.y > y1) { alb = vWall * 0.8; N = -up; sun = 0.0; ao = 0.50; }                                                     // lento altı
              else if (P.y < y0) { alb = vWall * 0.95; N = up; float tt = (p.y - y0) / max(vd.y, 1e-3); vec2 S = p - vd * tt; sun = ln > 0.0 && abs(S.x + ld.x * tt) < hw ? 1.0 : 0.0; ao = 0.8; }      // denizlik
              else if (dukkan && dAcik && abs(P.x) < hw) { float oy; vec4 v = vitrin(P, vd, hw, y0, y1, 4.0 + dTip, dAy, dR, icI, oy); N = n; if (v.a < 0.5) { alb = v.rgb * (0.9 + 0.2 * w2); ao = 0.8; } else { vec3 nj = normalize(n + (vec3(hash(hc + 1.7), hash(hc + 2.9), hash(hc + 4.1)) - 0.5) * 0.03), R = reflect(-V, nj); alb = vec3(0.0); emis += v.rgb; ek += textureLod(uEnvTex, equirectUV(R), 1.0).rgb * (0.055 + 0.945 * pow(1.0 - max(dot(V, nj), 0.0), 5.0)); } }
              else if (dukkan && abs(P.x) < hw) { alb = (fract(dk2 * 5.0) < 0.5 ? dR : vec3(0.36, 0.37, 0.38)) * (0.72 + 0.38 * smoothstep(0.1, 0.5, abs(fract(P.y * 11.0) - 0.5)) * nk); N = normalize(n + up * (fract(P.y * 11.0) - 0.5) * 0.9 * nk); ao = 0.85; }      // kepenk inik
              else if (abs(P.x) > hw) { float sg = sign(P.x); alb = vWall * 0.9; N = -T * sg; float tt = (hw - p.x * sg) / max(-vd.x * sg, 1e-3); vec2 S = p - vd * tt; sun = dot(K, N) > 0.0 && S.y + ld.y * tt < y1 ? 1.0 : 0.0; ao = 0.6; }      // söve
              else if (kapi) { alb = (sk < 0.5 ? pan : vec3(0.16, 0.085, 0.04)) * (0.8 + 0.4 * w2); N = n; float pn = max(abs(abs(P.x) - hw * 0.5) - hw * 0.36, abs(abs(P.y - 1.05) - 0.52) - 0.42); alb *= pn > 0.0 && pn < 0.03 ? 0.45 : 1.0; if (P.y > 1.98) { alb = vec3(0.03); ek += textureLod(uEnvTex, equirectUV(reflect(-V, n)), 1.0).rgb * 0.06; } }
              else {      // cam, çerçeve, perde
                float cer = min(min(hw - abs(P.x), abs(P.x)), min(y1 - P.y, min(P.y - y0, abs(P.y - y1 + 0.42)))); N = n;
                if (cer < 0.045 && !dukkan) alb = dog * 0.9; else {
                  bool perde = h2 > 0.55 && !dukkan && abs(P.x) > hw * (0.25 + 0.5 * fract(h2 * 9.0)); alb = perde ? vec3(0.34, 0.33, 0.30) : vec3(0.018, 0.020, 0.022); sun *= perde ? 0.6 : 1.0; vec3 nj = normalize(n + (vec3(hash(hc + 1.7), hash(hc + 2.9), hash(hc + 4.1)) - 0.5) * 0.05), R = reflect(-V, nj);
                  float F = 0.05 + 0.95 * pow(1.0 - max(dot(V, nj), 0.0), 5.0); ek += textureLod(uEnvTex, equirectUV(R), 1.0).rgb * F; emis += isik * (perde ? 0.34 : 0.42) * (dukkan ? 1.6 : 1.0); } }
            } else {
              // pencere çevresi: söve bandı, denizlik taşı, açık panjur; panjurun ve denizliğin duvara düşen gölgesi
              float dy = max(y0 - y, y - y1), band = step(0.45, fract(sd * 8.9)); bool pj = panj && !kapali && !balk && ax < hw * 2.0 && dy < 0.0; if (balk && panj) pj = ax < hw * 2.0 && dy < 0.0;
              if (pj) { float px = ax - hw; alb = pan * (0.70 + 0.42 * step(0.36, fract(y * 13.0)) * nk + 0.15 * (1.0 - nk)) * (px < 0.04 || px > hw - 0.05 || dy > -0.05 ? 1.25 : 1.0) * (0.85 + 0.3 * w2); N = n; ao = 1.0; }
              else if (!kapi && !dukkan && !balk && y < y0 && y > y0 - 0.07 && ax < hw + 0.09) { alb = vec3(0.62, 0.60, 0.56); N = normalize(n + up * 0.5); }
              else {
                if ((band > 0.5 && !panj || kapi) && !dukkan && ax < hw + 0.15 && y > y0 - 0.02 && y < y1 + 0.17) { float sv = max(ax - hw, y - y1); alb = mix(alb, sr * (0.92 + 0.16 * w2), 0.9); N = normalize(n + (T * sign(dx) * step(hw, ax) + up * step(y1, y)) * (smoothstep(0.11, 0.15, sv) - 0.6 * (1.0 - smoothstep(0.0, 0.03, sv))) * 0.9); }
                else if (!kapi && !dukkan && !balk && y < y0 - 0.07) { float ax2 = abs(ax - hw + 0.05), iz = gur(vec2(hz * 1.9 + sd, vL.y * 0.05), lod, 1); alb *= 1.0 - (0.10 + 0.34 * age) * smoothstep(0.42, 0.72, iz) * exp(-(y0 - y) * 1.3) * (1.0 - smoothstep(hw, hw + 0.25, ax)) * (0.6 + 0.8 * (1.0 - smoothstep(0.0, 0.12, ax2))); }      // denizlikten süzülen yağmur izi
                vec2 g = p + ld * 0.05; float ga = abs(g.x); if (ln > 0.0 && ((panj && !kapali && ga > hw && ga < hw * 2.0 && g.y > y0 && g.y < y1) || (!kapi && !dukkan && !balk && g.y < y0 && g.y > y0 - 0.07 && ga < hw + 0.09))) sun *= 0.15;
              }
            }
            if (dukkan) {
              // tente: eğimli bez, kıvrımlar, dalgalı etek; üstünde ya da yerinde tabela
              float ta = tnt ? 2.655 : 2.27, et = 2.02 + 0.045 * abs(sin(hz * 11.2)) * nk; bool tb = (nC < 1.5 || mod(ci, 2.0) < 0.5);
              if (tnt && y > et && y < 2.63) { float dz = step(2.17, y), sr2 = step(0.5, fract(hz * 1.79)) * step(0.35, fract(sd * 2.9 + 0.3)); alb = mix(tenteRenk(fract(dk2 * 23.0)), vec3(0.68, 0.66, 0.60), sr2) * (0.86 + 0.18 * w2); N = normalize(n * (dz > 0.5 ? 0.55 : 1.0) + up * 0.85 * dz + T * sin(hz * 22.4) * 0.10 * nk); sun = 1.0; ao = 0.92; ek = vec3(0.0); emis = vec3(0.0); if (ln < 0.0 && dot(K, up) > 0.0) alb *= 1.15; }
              else if (tb && y > ta && y < ta + (tnt ? 0.27 : 0.38) && ax < min(hw, 1.62)) { float hh = tnt ? 0.27 : 0.38; alb = tabela(vec2(dx / min(hw, 1.62), (y - ta) / hh), dTip * 2.0 + step(0.5, fract(dk2 * 91.0)), vec2(2.0 * min(hw, 1.62), hh)); N = n; sun = 1.0; ao = 1.0; ek = vec3(0.0); emis = alb * vec3(1.0, 0.8, 0.55) * uNight * 0.12; }
              if (tnt && y < et) sun *= smoothstep(0.0, 0.1, 2.02 - 1.2 * ld.y - y);
            }
          }
          // saksılar: pencere önünde sardunya ya da teneke fesleğen, kapı yanında toprak saksı, kimi evde kapıyı saran begonvil
          if (yakin > 0.0 && fw < 0.30) {
            vec4 sk4 = vec4(0.0); vec2 s0 = vec2(0.0), c0 = vec2(0.0); float b0 = 0.0;
            if (var && !kapi && !dukkan && !balk && !kapali && fract(h1 * 41.0) < 0.34) { s0 = vec2(dx, y - y0 + 0.03); c0 = vec2(fract(h1 * 97.0) < 0.3 ? 0.5 : 0.0, 0.0); b0 = 1.0; }
            else if (on && zemin && !dukkan && abs(ci - kc) < 1.5) { float xk = (kc + 0.5 - 0.5 * nC) * cw, yn = fract(sd * 29.0) < 0.5 ? -1.0 : 1.0; s0 = vec2(hz - xk - yn * 0.98, y); if (fract(sd * 31.0) < 0.6) { c0 = vec2(0.0, 0.5); b0 = 0.9; } }
            if (b0 > 0.0) { sk4 = saksi(s0, c0, b0); if (ln > 0.0) sun *= 1.0 - 0.75 * saksi(s0 + ld * 0.12, c0, b0).a; }
            if (on && fract(sd * 23.1) < 0.20 && vIm == 0) { float xk = (kc + 0.5 - 0.5 * nC) * cw, yn = fract(sd * 37.0) < 0.5 ? -1.0 : 1.0; vec2 bq = vec2((hz - xk) * yn - 1.35, vL.y - 1.5 - 0.7 - 0.15 * yn), bw = vec2(gur(q * 0.21 + sd, 0.0, 0), gur(q * 0.21 + sd + 0.4, 0.0, 1)) - 0.5; vec4 b4 = saksi(bq + bw * 0.5, vec2(0.5), 2.9), b5 = saksi(vec2(bq.x + 1.25, bq.y - 1.15) + bw * 0.5, vec2(0.5), 1.9); b4 = b5.a > b4.a ? b5 : b4; if (ln > 0.0) sun *= 1.0 - 0.6 * saksi(bq + bw * 0.5 + ld * 0.2, vec2(0.5), 2.9).a; sk4 = mix(sk4, b4, b4.a); }
            if (sk4.a > 0.02) { float a = smoothstep(0.25, 0.65, sk4.a); alb = mix(alb, sk4.rgb, a); N = normalize(mix(N, n + up * 0.35, a)); ao = mix(ao, 0.95, a); sun = mix(sun, ln > 0.0 ? 1.0 : 0.0, a); ek *= 1.0 - a; emis *= 1.0 - a; }
          }
          if (yakin < 1.0) { float ks = var ? 2.0 * hw * (y1 - y0) / (cw * FH) : 0.0; vec3 ort = mix(vWall * 0.93, vec3(0.04), ks * 0.8); ort = mix(ort, pan, panj && var ? ks * 0.8 : 0.0); alb = mix(ort * (0.9 + 0.2 * h2), alb, yakin); emis = mix(isik * mix(ks * 0.36, var && ax < min(hw, 0.7) && y > y0 && y < y1 ? 0.40 : 0.0, gece), emis, yakin); ek *= yakin; }
        } else {
          // ---- apartman: 1,2 m derin balkonlar, sürgülü kapılar, yarı inik kepenkler, tenteler; yan yüz çoğu kez sağır ----
          float ks = hash(vec2(ci, sd * 13.0)), rs = fract(sd * 5.3), D = 1.20; bool zemA = zemin && (vIm & 4) == 0, acik = !yan && ks > 0.22 && !zemA, tente = acik && h2 < 0.30; vec2 p = vec2(dx, y);
          vec3 kor = rs < 0.45 ? vWall * 0.94 : rs < 0.55 ? vec3(0.30, 0.20, 0.14) : vec3(0.10, 0.11, 0.12), tc = tenteRenk(fract(sd * 7.7 + floor(h1 * 3.0) * 0.17));
          vec3 det = alb; float ds = sun, da = ao; vec3 dn = N, de = vec3(0.0), dk = vec3(0.0);
          if (yakin > 0.0 && ic) {
            if (acik) {
              bool dol = rs < 0.55; float cub = dol ? 1.0 : mix(0.38, step(fract(hz * 8.5), 0.26), 1.0 - smoothstep(0.02, 0.05, fw));
              if (y < 0.17) { det = vWall * 1.04; dn = n; }
              else if (y < 1.10 && (cub > 0.99 || y > 1.05)) { det = kor * (0.92 + 0.16 * w2); dn = n; }
              else if (tente && y > 1.95 - 0.25 * h1 + 0.035 * abs(sin(hz * 11.2)) * nk && abs(dx) < cw * 0.5 - 0.06) { float ty = y - 1.95 + 0.25 * h1, dz = step(0.17, ty); det = mix(tc, mix(vec3(0.66, 0.63, 0.56), tc * 0.5, step(0.9, fract(h2 * 31.0))), step(0.5, fract(hz * 2.6)) * step(0.5, fract(h2 * 17.0))) * (0.86 + 0.20 * w2) * (1.0 - 0.45 * smoothstep(0.45, 0.95, ty)); dn = normalize(n * (dz > 0.5 ? 0.6 : 1.0) + up * 0.8 * dz + T * sin(hz * 19.0) * 0.08 * nk); ds = ln > 0.0 ? 1.0 : 0.0; }
              else {
                vec2 P = p - vd * D; dn = n; da = 0.52;
                if (P.y > 2.86) { det = vWall * 0.86; dn = -up; ds = 0.0; da = 0.55; }                                    // üst balkonun altı
                else if (abs(P.x) > cw * 0.5) { det = vWall * 0.80; dn = -T * sign(P.x); ds = 0.0; da = 0.5; }              // ara bölme
                else if (P.y < 0.17) { det = vec3(0.42, 0.40, 0.37); dn = up; ds = 0.0; da = 0.5; }                       // döşeme
                else {
                  float ys = P.y + ld.y * D, xs = P.x + ld.x * D; ds = ln > 0.0 && ys < 2.84 && !(tente && ys > 1.7) && (!dol || ys > 1.10) ? 1.0 : 0.0; float kap = 1.0 + 0.25 * h1;
                  if (abs(P.x) < kap && P.y < 2.35) {
                    float kep = 0.25 + 2.3 * h3 * h3 + step(0.7, h2) * 2.0; if (P.y > kep) { det = (fract(sd * 11.0) < 0.6 ? vec3(0.62, 0.60, 0.55) : vec3(0.24, 0.27, 0.22)) * (0.82 + 0.25 * step(0.3, fract(P.y * 18.0)) * nk); }
                    else if (abs(abs(P.x) - kap * 0.5) > kap * 0.5 - 0.05) { det = vec3(0.60); } else { det = vec3(0.022, 0.024, 0.027); vec3 R = reflect(-V, n); dk = textureLod(uEnvTex, equirectUV(R), 1.0).rgb * (0.05 + 0.95 * pow(1.0 - vn, 5.0)); de = isik * 0.32; }
                  } else {
                    det = vWall * 0.90 * t; vec2 kl = vec2(P.x - (h1 < 0.5 ? -1.0 : 1.0) * (cw * 0.5 - 0.50), P.y - 2.22);      // klima dış ünitesi
                    if (h3 < 0.62 && h3 > 0.14 && abs(kl.x) < 0.40 && abs(kl.y) < 0.27) { float fr = length(kl - vec2(-0.10, 0.0)); det = vec3(0.66, 0.65, 0.61) * (fr < 0.21 ? 0.34 + 0.22 * step(0.5, fract(fr * 32.0)) * nk : 1.0) * (abs(kl.y) > 0.245 || abs(kl.x) > 0.375 ? 0.7 : 1.0); }
                    else if (h3 < 0.62 && h3 > 0.14 && abs(kl.x) < 0.40 && kl.y < -0.27 && kl.y > -0.42) det *= 0.72;
                  }
                }
                // korkuluğun ardında saksılar ve kat sahibinin eşyası
                if (!dol && fw < 0.2 && y < 1.5) { float sx = hz + sd * 3.0 - vd.x * 0.25, sc = floor(sx / 1.05), sh2 = hash(vec2(sc, r + sd * 17.0)); if (sh2 < 0.42) { vec4 s4 = saksi(vec2(mod(sx, 1.05) - 0.525, P.y * 0.0 + y - 0.17), sh2 < 0.20 ? vec2(0.0, 0.5) : sh2 < 0.33 ? vec2(0.0) : vec2(0.5, 0.0), 1.0); float a = smoothstep(0.25, 0.65, s4.a); det = mix(det, s4.rgb, a); dn = normalize(mix(dn, n + up * 0.3, a)); da = mix(da, 0.85, a); ds = mix(ds, ln > 0.0 && !(tente && y > 1.2) ? 1.0 : 0.0, a); dk *= 1.0 - a; de *= 1.0 - a; } }
                if (y < 1.10 && !dol) { det = mix(det, kor, cub); dk *= 1.0 - cub; de *= 1.0 - cub; }
              }
              // dolu korkuluğun üstünden taşan çiçekler
              if (dol && fw < 0.2 && y > 0.80 && y < 1.75) { float sx = hz + sd * 5.0, sc = floor(sx / 0.98), sh2 = hash(vec2(sc, r + sd * 23.0)); if (sh2 < 0.34) { vec4 s4 = saksi(vec2(mod(sx, 0.98) - 0.49, y - 0.93), vec2(sh2 < 0.10 ? 0.5 : 0.0, 0.0), 1.0); float a = smoothstep(0.25, 0.65, s4.a); det = mix(det, s4.rgb, a); dn = normalize(mix(dn, n + up * 0.3, a)); da = mix(da, 1.0, a); ds = mix(ds, ln > 0.0 ? 1.0 : 0.0, a); dk *= 1.0 - a; de *= 1.0 - a; } }
            } else {
              // düz sıva yüz: kepenkli pencere; zemin katta dükkân; yan yüzlerin yarısı penceresiz
              bool duk = zemA && !yan; float hw = duk ? cw * 0.5 - 0.22 : 0.70, y0 = duk ? 0.06 : 1.0, y1 = duk ? 2.46 : 2.35, Dp = duk ? 0.22 : 0.12; bool varA = duk || (yan ? ks < 0.40 && h1 < 0.8 : true);
              float dh = hash(vec2(ci, sd * 5.0 + 1.0)), dTip = floor(fract(dh * 7.3) * 4.0), dAy = fract(dh * 37.0) < 0.5 ? -1.0 : 1.0; int tur = dh < 0.60 ? 0 : dh < 0.80 ? 1 : 2;      // 0 dükkân, 1 inik kepenk ya da garaj, 2 apartman girişi
              vec3 mer = mix(vec3(0.58, 0.55, 0.50), vec3(0.30, 0.27, 0.24), step(0.6, fract(sd * 8.3)));
              if (duk) { det = mer * (0.86 + 0.24 * w2) * (1.0 - 0.3 * (1.0 - smoothstep(0.0, 0.012, abs(fract(y * 1.25) - 0.5) - 0.49)) * nk); dn = n; }      // zemin katın mermer kaplaması
              if (varA && abs(dx) < hw && y > y0 && y < y1) {
                vec2 P = p - vd * Dp, Q = P + ld * Dp; ds = ln > 0.0 && abs(Q.x) < hw && Q.y < y1 ? ds : 0.0; da = 0.6; dn = n;
                if (P.y > y1) { det = vWall * 0.7; dn = -up; ds = 0.0; } else if (abs(P.x) > hw) { det = (duk ? mer : vWall) * 0.8; dn = -T * sign(P.x); }
                else if (duk && tur == 0) { float oy; vec3 icI = uSkyAmb * 0.62 + uKeyColor * 0.045 * max(uKeyDir.y, 0.0) + vec3(1.0, 0.76, 0.52) * (0.03 + 0.15 * uNight); vec4 v = vitrin(P, vd, hw, y0, y1, 4.0 + dTip, dAy, dogRenk(0.4 + 0.6 * fract(dh * 11.0)), icI, oy); if (v.a < 0.5) { det = v.rgb; da = 0.8; } else { det = vec3(0.0); de = v.rgb; dk = textureLod(uEnvTex, equirectUV(reflect(-V, n)), 1.0).rgb * (0.055 + 0.945 * pow(1.0 - vn, 5.0)); } }
                else if (duk && tur == 1) { det = (fract(dh * 5.0) < 0.5 ? vec3(0.38, 0.39, 0.40) : vec3(0.20, 0.24, 0.28)) * (0.70 + 0.40 * smoothstep(0.08, 0.5, abs(fract(P.y * 9.0) - 0.5))) * (0.85 + 0.3 * w2); dn = normalize(n + up * (fract(P.y * 9.0) - 0.5) * 0.9 * nk); }
                else if (duk) { float kp = abs(P.x) - 0.75; if (kp > 0.0) { det = mer * 1.1 * (0.9 + 0.2 * w2); vec2 pk = vec2((abs(P.x) - 1.12) / 0.20, (P.y - 1.35) / 0.26); if (max(abs(pk.x), abs(pk.y)) < 1.0) det = vec3(0.50, 0.42, 0.24) * (0.6 + 0.5 * step(0.25, abs(fract(pk.y * 3.0) - 0.5))); } else { float c = min(min(-kp, abs(P.x)), min(abs(P.y - 2.02), y1 - P.y)); if (c < 0.05) det = vec3(0.24, 0.20, 0.15); else { det = vec3(0.035, 0.038, 0.04); dk = textureLod(uEnvTex, equirectUV(reflect(-V, n)), 1.0).rgb * (0.055 + 0.945 * pow(1.0 - vn, 5.0)); de = vec3(1.0, 0.72, 0.42) * (0.08 * uNight); } } }
                else if (P.y > y0 + 1.5 * h3) det = vec3(0.60, 0.58, 0.53) * (0.82 + 0.25 * step(0.3, fract(P.y * 18.0)) * nk);
                else { det = vec3(0.022); dk = textureLod(uEnvTex, equirectUV(reflect(-V, n)), 1.0).rgb * (0.05 + 0.95 * pow(1.0 - vn, 5.0)); de = isik * 0.36; }
              } else if (duk && y > 2.50 && y < 2.93) {
                if (tur == 0) { float qx = dx / (hw + 0.1); det = abs(qx) < 1.0 ? tabela(vec2(qx, (y - 2.50) / 0.43), dTip * 2.0 + step(0.5, fract(dh * 91.0)), vec2(2.0 * hw + 0.2, 0.43)) : mer; de = abs(qx) < 1.0 ? det * vec3(1.0, 0.85, 0.65) * uNight * 0.16 : vec3(0.0); dn = n; ds = ln > 0.0 ? 1.0 : 0.0; da = 1.0; }
              } else if (!duk && fw < 0.2) { vec2 kl = vec2(dx - 1.02, y - 0.62); if (h2 < 0.42 && abs(kl.x) < 0.40 && abs(kl.y) < 0.27 && cw > 2.7) { float fr = length(kl - vec2(-0.10, 0.0)); det = vec3(0.68, 0.67, 0.63) * (fr < 0.21 ? 0.34 + 0.22 * step(0.5, fract(fr * 32.0)) * nk : 1.0) * (abs(kl.y) > 0.245 || abs(kl.x) > 0.375 ? 0.7 : 1.0); dn = n; } else if (h2 < 0.42 && ln > 0.0 && cw > 2.7) { vec2 g = kl + ld * 0.30; if (abs(g.x) < 0.40 && abs(g.y) < 0.27) ds *= 0.25; } }
            }
          }
          // uzakta: hücre hücre değişen ortalama (kepenk, tente, gölge oranı evden eve başka); cephe tek düz renk olmaz
          float hv = 1.0 - smoothstep(1.2, 3.6, fw); vec3 ort = (acik ? mix(vWall * 0.62, mix(vWall * 0.84, tc, 0.55), tente ? 1.0 : 0.0) : vWall * 0.90) * (1.0 + (h1 - 0.5) * 0.42 * hv); if (acik) ort = mix(ort, mix(vWall * 0.98, ort * 0.72, step(1.10, y)), 1.0 - smoothstep(0.5, 1.4, fw)); if (!acik && !ic) ort = vWall * 0.92;
          ort = mix(vWall * (yan ? 0.88 : 0.72), ort, hv); alb = mix(ort, det, yakin); sun = mix(sun, ds, yakin); ao = mix(ao * 0.9, da, yakin); N = normalize(mix(n, dn, yakin)); emis = mix(isik * mix(acik ? 0.050 : 0.02, abs(dx) < (acik ? 1.0 : 0.6) && y > 0.4 && y < 2.2 ? 0.24 : 0.0, gece), de, yakin); ek = dk * yakin;
        }
      }
      if (boru) { float u = clamp((hz - by) / 0.055, -1.0, 1.0); alb = (fract(sd * 33.0) < 0.5 ? vWall * 0.9 : vec3(0.42, 0.40, 0.36)) * (abs(fract(vL.y * 0.42) - 0.5) > 0.485 ? 0.6 : 1.0); N = normalize(n * sqrt(max(1.0 - u * u, 0.05)) + T * u); emis = ek = vec3(0.0); ao = 0.9; sun = ln > -0.2 ? max(sun, 0.9) : 0.0; }      // yağmur borusu ve kelepçeleri
      ao *= 0.76 + 0.24 * smoothstep(0.0, 2.6, zem);                                  // zemine yakın: sokak gölgesi
    }
  } else if (vTip == 2 && vIm == 2) {      // lastik usturmaça: kutu değil halka
    vec2 lp = vec2(vL.x, vL.y - 0.31); float lr = length(lp); if (abs(nl.z) > 0.5 ? lr > 0.31 : false) discard; if (abs(nl.z) < 0.5) discard; float lt = clamp((lr - 0.225) / 0.085, -1.0, 1.0); alb = lr < 0.14 ? vec3(0.006) : vWall * (0.8 + 0.5 * gur(q * 0.4, lod, 0)) * (1.0 - 0.35 * step(0.86, fract(atan(lp.y, lp.x) * 5.0)) * step(0.25, lt)); N = normalize(n + (T * lp.x + up * lp.y) / max(lr, 0.01) * lt * 0.9);
  } else if (vTip == 2) { alb = cati || vPart > 2.5 ? vRoofC : vWall; alb *= doku(qt + sd, 3.4, 2.0) / 0.6; N = normalize(n + (T * gNt.x - B * gNt.y) * 0.5); }
  else if (vTip == 3) {      // ---- kesme taş ----
    alb = cati || vPart > 0.5 ? vRoofC : vWall; alb *= doku(qt + sd, 2.4, 3.0) / 0.5 * (0.86 + 0.28 * gur(q * 0.11 + sd, lod, 1)); N = normalize(n + (T * gNt.x - B * gNt.y) * 0.8);
  } else if (vTip == 4) {      // ---- mermer sütun: yivler ----
    float ang = atan(vL.z, vL.x), fl = 0.5 + 0.5 * cos(ang * 20.0); alb = vWall * (0.88 + 0.2 * gur(q * 0.11 + sd, lod, 0)) * mix(1.0, 0.80 + 0.2 * fl, nk * step(abs(nl.y), 0.7));
  } else if (vTip == 5) { alb = vec3(0.03, 0.04, 0.05); emis = vec3(1.0, 0.85, 0.55) * uNight * 0.25; ek = textureLod(uEnvTex, equirectUV(reflect(-V, n)), 1.0).rgb * 0.12; }      // fener camı
  else if (vTip == 7) { alb = vWall * doku(qt + sd * 3.1, 3.6, 1.0) / 0.36; N = normalize(n + (T * gNt.x - B * gNt.y) * 0.9); ao = gNt.z * (0.7 + 0.3 * smoothstep(0.0, 1.5, vL.y - 1.0)); if (yatay) alb = mix(alb, vWall * 1.1, 0.5); }
  else {      // ---- balkon: döşeme, demir korkuluk, tente ----
    if (vPart > 7.5) { alb = vRoofC * mix(1.0, 0.65, step(0.5, fract(vL.x * 2.4))); N = normalize(n + up * 0.3); }
    else if (vPart > 6.5) { float a = 1.0 - smoothstep(0.02, 0.05, fw), k = vL.y > 1.0 || vL.y < 0.20 ? 1.0 : mix(0.34, step(fract(hz * 8.5), 0.24), a); if (hash(gl_FragCoord.xy + mod(uFrame, 64.0) * 3.7) > k) discard; alb = vec3(0.05, 0.055, 0.06); }
    else alb = vWall * (0.9 + 0.2 * gur(q * 0.2 + sd, lod, 0)) * (nl.y < -0.5 ? 0.85 : 1.0);
  }
  if (uTexOn < 0.5) { alb = cati ? vRoofC : vWall; N = n; }

  float ndl = max(dot(N, uKeyDir), 0.0) * step(0.0, dot(n, uKeyDir) + (dot(N, n) < 0.5 ? 1.0 : 0.0)), sh = cloudShadow(vW) * vSh;
  // komşu yapıların gölgesi: yürüyüş yüzeyden biraz açıkta başlar (yapı kendi duvarını gölgelemesin)
  float jn = fract(52.9829189 * fract(dot(gl_FragCoord.xy + 5.588238 * uFrame, vec2(0.06711056, 0.00583715)))), so = ndl > 0.0 ? occShadowJ(vW + n * 2.3 + vec3(0.0, 0.4, 0.0), uKeyDir, vec3(cos(jn * 6.283), sin(jn * 6.283), jn) * vec3(0.8, 0.8, 1.0)) : 1.0;
  // güneş + gök (duvar göğün yarısını görür) + zeminden seken güneş ışığı
  vec3 E = uKeyColor * (ndl * sh * so * sun)
         + uSkyAmb * PI * (0.46 + 0.40 * N.y) * ao
         + uKeyColor * (max(uKeyDir.y, 0.0) * sh * 0.24 * (0.5 - 0.5 * N.y) * ao);
  // gece: beyaz duvarlar ay ışığında parlamasın; alt katlara sokak lambalarının sıcak ışığı vurur
  float konut = vTip < 2 ? 1.0 : 0.0; vec3 col = alb * E * 0.3183 * (1.0 - 0.72 * uNight * konut);
  col += alb * vec3(1.0, 0.60, 0.28) * (uNight < 0.02 || konut < 0.5 || ((vIm & 4) == 4 && vTip == 1) ? 0.0 : uNight * 0.046 * (1.0 - smoothstep(0.0, 8.0, vL.y)) * lambaHavuz(vW.xz + n.xz * 1.6 + uGeoUV.xy / uGeoUV.z));
  gl_FragColor = vec4(col + emis + ek * (0.35 + 0.65 * so), 0.0);
}`;

// Gövde: dört duvar, düz dam, saçak alnı ve çatı (iki yamuk, iki üçgen). Köşeler ortaktır (22 köşe, 24 üçgen); yüz normali gölgelendiricide bulunur.
export function boxGeometry() {
  const P = [], A = [], I = [], C = [[-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, 0.5]];
  const ring = (y, part) => { const k = P.length / 3; for (const c of C) { P.push(c[0], y, c[1]); A.push(part); } return k; };
  const band = (a, b) => { for (let k = 0; k < 4; k++) { const j = (k + 1) % 4; I.push(a + k, b + k, b + j, a + k, b + j, a + j); } };
  const a0 = ring(0, 0), a1 = ring(1, 0); band(a0, a1);
  const t = ring(1, 2); I.push(t, t + 2, t + 1, t, t + 3, t + 2);
  const e0 = ring(0.9, 1), e1 = ring(1, 1), r = P.length / 3; band(e0, e1); P.push(-0.22, 2, 0, 0.22, 2, 0); A.push(1, 1);
  I.push(e1, r, r + 1, e1, r + 1, e1 + 1, e1 + 2, r + 1, r, e1 + 2, r, e1 + 3, e1 + 1, r + 1, e1 + 2, e1 + 3, r, e1);
  return { pos: new Float32Array(P), part: new Float32Array(A), index: new Uint16Array(I) };
}
// Düz kutu: bahçe duvarı, baca, su deposu, dam çıkması (8 köşe, 10 üçgen; altı yok)
export function plainBoxGeometry() {
  const P = [], A = [], I = [], C = [[-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, 0.5]];
  for (const y of [0, 1]) for (const c of C) { P.push(c[0], y, c[1]); A.push(0); }
  for (let k = 0; k < 4; k++) { const j = (k + 1) % 4; I.push(k, 4 + k, 4 + j, k, 4 + j, j); } I.push(4, 6, 5, 4, 7, 6);
  return { pos: new Float32Array(P), part: new Float32Array(A), index: new Uint16Array(I) };
}
// Ev balkonu: döşeme (0-0,14 m), demir korkuluk (1,06 m), isteğe bağlı tente. x en, z duvardan dışarı.
export function balconyGeometry() {
  const P = [], A = [], I = [], q = (a, b, c, d, part) => { const k = P.length / 3; for (const v of [a, b, c, d]) { P.push(...v); A.push(part); } I.push(k, k + 1, k + 2, k, k + 2, k + 3); }, h = 0.5, z0 = -0.5, y = 0.14;
  q([-h, y, 1], [h, y, 1], [h, y, z0], [-h, y, z0], 6); q([-h, 0, z0], [h, 0, z0], [h, 0, 1], [-h, 0, 1], 6); q([-h, 0, 1], [h, 0, 1], [h, y, 1], [-h, y, 1], 6); q([h, 0, 1], [h, 0, z0], [h, y, z0], [h, y, 1], 6); q([-h, 0, z0], [-h, 0, 1], [-h, y, 1], [-h, y, z0], 6);
  q([-0.49, y, 0.97], [0.49, y, 0.97], [0.49, 1.06, 0.97], [-0.49, 1.06, 0.97], 7); q([0.49, y, 0.97], [0.49, y, 0], [0.49, 1.06, 0], [0.49, 1.06, 0.97], 7); q([-0.49, y, 0], [-0.49, y, 0.97], [-0.49, 1.06, 0.97], [-0.49, 1.06, 0], 7);
  q([-h, 2.72, 0], [h, 2.72, 0], [h, 2.10, 1.05], [-h, 2.10, 1.05], 8); q([-h, 2.10, 1.05], [h, 2.10, 1.05], [h, 1.90, 1.05], [-h, 1.90, 1.05], 8);
  return { pos: new Float32Array(P), part: new Float32Array(A), index: new Uint16Array(I) };
}
// Silindir: yan yüz + başlık (dört halka; biçimi gölgelendirici verir)
export function cylGeometry(seg = 14) {
  const P = [], A = [];
  const ring = (k) => [0.5 * Math.cos(k / seg * Math.PI * 2), 0.5 * Math.sin(k / seg * Math.PI * 2)];
  for (let k = 0; k < seg; k++) {
    const a = ring(k), b = ring(k + 1);
    for (const v of [[a[0], 0, a[1]], [b[0], 0, b[1]], [b[0], 1, b[1]], [a[0], 0, a[1]], [b[0], 1, b[1]], [a[0], 1, a[1]]]) { P.push(...v); A.push(0); }
    const T = [0, 0.4, 0.75, 1];
    for (let q = 0; q < 3; q++) for (const v of [[a[0], 1 + T[q], a[1]], [b[0], 1 + T[q], b[1]], [b[0], 1 + T[q + 1], b[1]], [a[0], 1 + T[q], a[1]], [b[0], 1 + T[q + 1], b[1]], [a[0], 1 + T[q + 1], a[1]]]) { P.push(...v); A.push(3); }
  }
  return { pos: new Float32Array(P), part: new Float32Array(A) };
}

export const PRIM_UNIS = ['uKeyDir', 'uKeyColor', 'uSkyAmb', 'uCloudWind', 'uNoiseTex', 'uEnvTex', 'uYapA', 'uYapN', 'uTime', 'uCloud', 'uCloudK', 'uNight', 'uTexOn', 'uFrame', 'uGeoTex', 'uGeoUV', 'uOccTex', 'uOccUV'];
export function primMaterial() {
  return new THREE.ShaderMaterial({ uniforms: pick(...PRIM_UNIS), vertexShader: VERT, fragmentShader: FRAG, side: THREE.DoubleSide });
}

// max örneklik küme. set(i, x, y, z, sx, sy, sz, cap, wall[3], yaw, roof[3], seed, flag)
export function makePrims(gm, max, mat, dynamic) {
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(gm.pos, 3));
  g.setAttribute('aPart', new THREE.BufferAttribute(gm.part, 1)); if (gm.index) g.setIndex(new THREE.BufferAttribute(gm.index, 1));
  const mk = (n) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(max * n), n); if (dynamic) a.setUsage(THREE.DynamicDrawUsage); return a; };
  const A = { pos: mk(3), size: mk(4), col: mk(4), roof: mk(4), flag: mk(1) };
  g.setAttribute('iPos', A.pos); g.setAttribute('iSize', A.size); g.setAttribute('iCol', A.col); g.setAttribute('iRoof', A.roof); g.setAttribute('iFlag', A.flag);
  g.instanceCount = 0;
  const mesh = new THREE.Mesh(g, mat); mesh.frustumCulled = false; mesh.renderOrder = 410;
  return {
    mesh, max, attrs: A, geometry: g, tris: gm.index ? gm.index.length / 3 : gm.pos.length / 9,
    write(arr, i, x, y, z, sx, sy, sz, cap, wall, yaw, roof, seed, flag) {
      const p = arr.pos, s = arr.size, c = arr.col, r = arr.roof;
      p[i * 3] = x; p[i * 3 + 1] = y; p[i * 3 + 2] = z; s[i * 4] = sx; s[i * 4 + 1] = sy; s[i * 4 + 2] = sz; s[i * 4 + 3] = cap;
      c[i * 4] = wall[0]; c[i * 4 + 1] = wall[1]; c[i * 4 + 2] = wall[2]; c[i * 4 + 3] = yaw;
      r[i * 4] = roof[0]; r[i * 4 + 1] = roof[1]; r[i * 4 + 2] = roof[2]; r[i * 4 + 3] = seed; arr.flag[i] = flag;
    },
    arrays(n = max) { return { pos: new Float32Array(n * 3), size: new Float32Array(n * 4), col: new Float32Array(n * 4), roof: new Float32Array(n * 4), flag: new Float32Array(n) }; },
    upload(arr, count) {
      A.pos.array.set(arr.pos.subarray(0, count * 3)); A.size.array.set(arr.size.subarray(0, count * 4)); A.col.array.set(arr.col.subarray(0, count * 4)); A.roof.array.set(arr.roof.subarray(0, count * 4)); A.flag.array.set(arr.flag.subarray(0, count));
      for (const k in A) { if (A[k].clearUpdateRanges) A[k].clearUpdateRanges(); A[k].needsUpdate = true; }
      g.instanceCount = count;
    },
  };
}
