// Yapı taşları: tek çizimde çok sayıda kutu (kırma çatılı ya da düz) ve silindir (koni ya da kubbe başlıklı) basar.
// Evler (js/town.js), fenerler ve tapınaklar (js/landmarks.js) bunlarla kurulur. Aydınlatma araziyle aynıdır:
// güneş/ay + gök + zeminden yansıyan ışık, bulut gölgesi ve arazinin gölgesi (örnek başına bir kez, köşe aşamasında).
// Örnek verisi: iPos (taban merkezi), iSize (en, yükseklik, derinlik, çatı/başlık yüksekliği; silindirde eksi: kubbe),
// iCol (duvar rengi, yön açısı), iRoof (çatı rengi, tohum), iFlag (yüzey türü: 0 ev, 1 apartman, 2 düz, 3 taş, 4 mermer sütun, 5 cam).
import { THREE, pick } from './lib.js';

export const TERRAIN_SHADOW = /* glsl */`
uniform sampler2D uGeoTex; uniform vec4 uGeoUV;
float terrainShadow(vec3 w, vec3 L) {
  float vis = 1.0;
  if (L.y < 0.7 && L.y > 0.0) {
    float t = 70.0;
    for (int i = 0; i < 8; i++) {
      vec3 q = w + L * t;
      float hq = textureLod(uGeoTex, q.xz * uGeoUV.z + uGeoUV.xy, 0.0).r;
      vis = min(vis, clamp((q.y - hq) / (t * 0.045) + 0.7, 0.0, 1.0));
      t *= 1.7;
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
// saçak hizası düz değildir, mahya ortada durmaz ve bir ucu düşüktür. Apartmanlarda etki dörtte bir; fener ve tapınak parçalarında yok.
// (Gölge haritası çizimi de aynı işlevi kullanır.)
export const PRIM_LOCAL = /* glsl */`
float primHash(float n, float seed) { return fract(sin(n * 12.9898 + seed * 78.233) * 43758.5453); }
vec3 primLocal(vec3 pos, float part, vec4 size, float seed, float flag) {
  vec3 l = vec3(pos.x * size.x, pos.y * size.y, pos.z * size.z);
  if (part > 2.5) {                                    // silindir başlığı: koni (w > 0) ya da kubbe (w < 0)
    float t = pos.y - 1.0, rr = size.w < 0.0 ? sqrt(max(1.0 - t * t, 0.0)) : 1.0 - t;
    l.xz = pos.xz * size.xz * rr * 1.04; l.y = size.y + t * abs(size.w);
    return l;
  }
  bool roof = part > 0.5 && part < 1.5;
  if (roof) {                                          // kırma çatı; düz çatılı yapıda gövdenin içine gömülür
    l.xz *= 1.07;
    l.y = size.w > 0.05 ? size.y - 0.12 + (pos.y - 1.0) * size.w : size.y - 0.4;
  }
  float k = flag < 0.5 ? 1.0 : (flag < 1.5 ? 0.25 : 0.0);
  if (k > 0.0) {
    float cid = step(0.0, pos.x) + 2.0 * step(0.0, pos.z);
    if (roof && pos.y > 1.5) {                         // mahya: yana kaymış, bir ucu düşük
      l.z += (primHash(31.0, seed) - 0.5) * 0.9 * k;
      l.y += (primHash(33.0 + step(0.0, pos.x), seed) - 0.6) * 0.55 * k;
    } else {
      l.xz += (vec2(primHash(cid + 1.0, seed), primHash(cid + 5.0, seed)) - 0.5) * 0.9 * k;
      if (pos.y > 0.5) l.y += (primHash(cid + 20.0, seed) - 0.5) * 0.34 * k;
    }
    l.x += (primHash(11.0, seed) - 0.5) * 0.034 * k * l.y; l.z += (primHash(12.0, seed) - 0.5) * 0.034 * k * l.y;
  }
  return l;
}`;

const VERT = /* glsl */`
attribute float aPart;
attribute vec3 iPos; attribute vec4 iSize; attribute vec4 iCol; attribute vec4 iRoof; attribute float iFlag;
uniform vec3 uKeyDir;
varying vec3 vL, vW; varying float vPart; flat varying vec3 vWall, vRoofC; flat varying float vSeed, vTop, vFlag, vSh;
${TERRAIN_SHADOW}
${PRIM_LOCAL}
void main() {
  vec3 l = primLocal(position, aPart, iSize, iRoof.w, iFlag);
  float c = cos(iCol.w), s = sin(iCol.w);
  vec3 base = iPos + modelMatrix[3].xyz;
  vec3 w = vec3(l.x * c + l.z * s, l.y, -l.x * s + l.z * c) + base;
  vL = l; vW = w; vWall = iCol.rgb; vRoofC = iRoof.rgb; vPart = aPart; vSeed = iRoof.w; vTop = iSize.y; vFlag = iFlag;
  vSh = terrainShadow(base + vec3(0.0, iSize.y * 0.6 + 2.0, 0.0), uKeyDir);
  gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0);
}`;

const FRAG = /* glsl */`
uniform vec3 uKeyDir, uKeyColor, uSkyAmb; uniform vec2 uCloudWind; uniform sampler2D uNoiseTex;
uniform float uTime, uCloud, uCloudK, uNight, uTexOn;
varying vec3 vL, vW; varying float vPart; flat varying vec3 vWall, vRoofC; flat varying float vSeed, vTop, vFlag, vSh;
const float PI = 3.14159265;
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
${CLOUD_SHADOW}
${OCC_SHADOW}
void main() {
  vec3 n = normalize(cross(dFdx(vW), dFdy(vW)));
  if (dot(n, cameraPosition - vW) < 0.0) n = -n;
  vec3 nl = normalize(cross(dFdx(vL), dFdy(vL)));
  vec3 alb, emis = vec3(0.0);
  float ao = 1.0;
  bool roofPart = (vPart > 0.5 && vPart < 1.5) || vPart > 2.5;
  float hz = abs(nl.x) > abs(nl.z) ? vL.z : vL.x;                  // duvar boyunca yatay konum
  vec4 nz = texture(uNoiseTex, vec2(hz * 0.11 + vSeed, vL.y * 0.11 + vSeed * 0.37));
  if (vFlag < 0.5) {
    // ---- ada evi: küçük pencereler, panjurlar, kiremit ----
    if (roofPart) {
      float rw = texture(uNoiseTex, vec2(hz * 0.05 + vSeed, vL.y * 0.05)).g;
      float rows = 0.84 + 0.16 * step(0.45, fract(vL.y * 3.4 + hz * 0.15 + rw * 1.5));        // sıralar dalgalı: eski çatı
      float wth = fract(vSeed * 2.17);                                             // eskimiş kiremit: soluk ve grimsi
      vec3 tile = mix(vRoofC, vec3(dot(vRoofC, vec3(0.4))) * vec3(1.15, 1.0, 0.9), wth * 0.45) * (0.82 + 0.36 * wth);
      float rfade = 1.0 - smoothstep(0.1, 0.6, fwidth(vL.y * 3.4));
      alb = tile * mix(1.0, rows, rfade) * (0.84 + 0.32 * nz.g);
      alb = mix(alb, alb * vec3(0.50, 0.56, 0.42), smoothstep(0.52, 0.8, texture(uNoiseTex, vec2(hz, vL.y) * 0.085 + vSeed).b) * 0.7 * wth);      // yosun ve is
      alb *= 1.0 + 0.4 * step(0.93, hash(floor(vec2(hz / 0.85, vL.y * 1.7)) + vSeed)) * rfade;                                               // sonradan değişmiş kiremitler
    } else if (abs(nl.y) > 0.7) {
      alb = vWall * 0.82 * (0.9 + 0.2 * nz.r);                                  // düz dam: badanalı teras
    } else {
      vec2 g = vec2(hz / (3.3 + fract(vSeed * 1.31) * 1.1) + vSeed * 0.61, (vL.y - 1.9) / 2.95), cell = floor(g), f = fract(g);
      float fw = max(fwidth(g.x), fwidth(g.y)), fade = 1.0 - smoothstep(0.2, 0.7, fw);
      float has = step(hash(cell + vSeed * 7.0), 0.62) * step(0.0, g.y) * step(cell.y + 0.5, floor((vTop - 1.6) / 2.95));      // yarım kalan kata pencere çizilmez
      float wx = abs(f.x - 0.5), wy = abs(f.y - 0.52);
      float win = has * step(wx, 0.135) * step(wy, 0.215), shut = has * step(0.135, wx) * step(wx, 0.21) * step(wy, 0.215);
      float sk = fract(vSeed * 3.71);
      vec3 shutC = sk < 0.4 ? vec3(0.07, 0.15, 0.30) : sk < 0.65 ? vec3(0.06, 0.16, 0.10) : sk < 0.85 ? vec3(0.16, 0.10, 0.06) : vec3(0.30, 0.33, 0.35);
      alb = vWall * (0.88 + 0.24 * nz.r);
      // ---- yıpranma: solmuş boya, zeminden yürüyen nem, saçak altı akıntı izi, dökük sıva, çatlak ----
      float age = fract(vSeed * 4.13), hgd = vL.y - 1.5, m2 = 1.0 - smoothstep(0.03, 0.2, fw * 3.0);
      vec2 wuv = vec2(hz, vL.y);
      vec4 w1 = texture(uNoiseTex, wuv * 0.031 + vSeed * 0.7), w2 = texture(uNoiseTex, wuv * 0.14 + vSeed * 1.3);
      alb *= 0.90 + 0.20 * w1.b;
      alb = mix(alb, alb * vec3(0.62, 0.66, 0.58), (1.0 - smoothstep(0.1, 0.8 + 1.1 * w2.g, hgd)) * (0.2 + 0.6 * age));
      float streak = texture(uNoiseTex, vec2(hz * 0.85 + vSeed, vL.y * 0.025)).r;
      alb *= 1.0 - 0.26 * age * smoothstep(vTop - 2.6, vTop - 0.3, vL.y) * smoothstep(0.5, 0.78, streak);
      float patchK = smoothstep(0.66 - 0.14 * age, 0.72 - 0.14 * age, w1.g * 0.55 + w2.r * 0.45) * step(0.4, age);
      alb = mix(alb, vec3(0.38, 0.34, 0.28) * (0.75 + 0.5 * w2.b), patchK * 0.65);
      alb *= 1.0 - 0.5 * (1.0 - smoothstep(0.0, 0.010, abs(texture(uNoiseTex, wuv * 0.06 + vSeed * 1.9).a - 0.5))) * age * m2;
      alb = mix(alb, shutC, shut * fade + (1.0 - fade) * has * 0.05);
      alb = mix(alb, vec3(0.035, 0.045, 0.055), win * fade + (1.0 - fade) * has * 0.06);
      float lit = step(0.60, hash(cell + vSeed * 17.0 + 3.1));
      emis = vec3(1.0, 0.66, 0.34) * (uNight * lit * (win * fade + (1.0 - fade) * has * 0.07) * 0.42);
      ao = 0.78 + 0.22 * smoothstep(0.0, 2.2, vL.y);                              // zemine yakın: sokak gölgesi
      ao *= 1.0 - 0.25 * smoothstep(vTop - 0.5, vTop, vL.y);                       // saçak altı
    }
  } else if (vFlag < 1.5) {
    // ---- apartman: her katta balkon, geri çekilmiş koyu açıklıklar, tente ----
    if (abs(nl.y) > 0.7 || roofPart) {
      vec4 r2 = texture(uNoiseTex, vL.xz * 0.045 + vSeed);
      alb = vec3(0.40, 0.39, 0.37) * (0.8 + 0.3 * r2.r) * mix(1.0, 0.55, step(0.72, r2.g));      // beton dam, asansör kulesi, güneş panelleri
    } else {
      vec2 g = vec2(hz / 3.6 + vSeed * 0.43, vL.y / 3.0), cell = floor(g), f = fract(g);
      float fw = max(fwidth(g.x), fwidth(g.y)), fade = 1.0 - smoothstep(0.2, 0.7, fw);
      float inRows = step(cell.y + 0.5, floor((vTop - 0.3) / 3.0));
      float slab = step(f.y, 0.07) * inRows, rail = step(0.07, f.y) * step(f.y, 0.36) * inRows, open = step(0.36, f.y) * step(f.y, 0.93) * step(abs(f.x - 0.5), 0.33) * inRows;
      float awn = open * step(0.74, f.y) * step(hash(cell + vSeed * 5.0), 0.34);
      float ak = fract(vSeed * 5.3 + cell.x * 0.37);
      vec3 awnC = ak < 0.45 ? vec3(0.07, 0.22, 0.12) : ak < 0.75 ? vec3(0.50, 0.24, 0.07) : vec3(0.55, 0.50, 0.38);
      vec3 wall = vWall * (0.9 + 0.2 * nz.r);
      // balkon altlarından inen akıntı izleri, yama yama solmuş boya
      wall *= 1.0 - 0.22 * smoothstep(0.5, 0.8, texture(uNoiseTex, vec2(hz * 0.6 + vSeed, vL.y * 0.02)).r) * (0.4 + 0.6 * fract(vSeed * 4.13));
      wall *= 0.90 + 0.20 * texture(uNoiseTex, vec2(hz, vL.y) * 0.02 + vSeed).b;
      vec3 det = wall;
      det = mix(det, wall * 1.08, slab);
      det = mix(det, wall * 0.90, rail);
      det = mix(det, vec3(0.05, 0.055, 0.06), open);
      det = mix(det, awnC, awn);
      alb = mix(wall * 0.80, det, fade);
      float lh = hash(cell + vSeed * 17.0 + 3.1), lit = step(0.72, lh) * (0.25 + 0.75 * fract(lh * 91.7));
      emis = mix(vec3(1.0, 0.66, 0.36), vec3(0.86, 0.92, 1.0), step(0.80, fract(lh * 37.3))) * (uNight * lit * (open * (1.0 - awn) * fade * 0.30 + (1.0 - fade) * 0.045));
      ao = 0.8 + 0.2 * smoothstep(0.0, 4.0, vL.y);
    }
  } else if (vFlag < 2.5) {
    alb = roofPart ? vRoofC : vWall;                                               // düz yüzey
    alb *= 0.93 + 0.14 * nz.r;
  } else if (vFlag < 3.5) {
    // ---- taş örgü: sıra sıra bloklar ----
    alb = roofPart ? vRoofC : vWall;
    vec2 g = vec2(hz / 0.9 + step(0.5, fract(vL.y / 0.9)) * 0.5, vL.y / 0.45), f = fract(g);
    float joint = (1.0 - step(0.06, f.x) * step(0.10, f.y)) * (1.0 - smoothstep(0.1, 0.5, max(fwidth(g.x), fwidth(g.y))));
    alb *= (0.82 + 0.3 * hash(floor(g) + vSeed)) * (1.0 - 0.3 * joint) * (roofPart ? 1.0 : 0.9 + 0.2 * nz.g);
  } else if (vFlag < 4.5) {
    // ---- mermer sütun: yivler ----
    alb = vWall * (0.9 + 0.16 * nz.r);
    float ang = atan(vL.z, vL.x), fl = 0.5 + 0.5 * cos(ang * 20.0);
    alb *= mix(1.0, 0.80 + 0.2 * fl, (1.0 - smoothstep(0.3, 1.2, fwidth(ang * 20.0))) * step(abs(nl.y), 0.7));
  } else {
    alb = vec3(0.03, 0.04, 0.05); emis = vec3(1.0, 0.85, 0.55) * uNight * 0.25;   // fener camı
  }
  if (uTexOn < 0.5) { alb = roofPart ? vRoofC : vWall; }
  float ndl = max(dot(n, uKeyDir), 0.0);
  float sh = cloudShadow(vW) * vSh;
  // komşu yapıların gölgesi: yürüyüş yüzeyden biraz açıkta başlar (harita 2 m çözünürlükte; yapı kendi duvarını gölgelemesin)
  float so = ndl > 0.0 ? occShadow(vW + n * 2.6 + vec3(0.0, 0.4, 0.0), uKeyDir) : 1.0;
  // güneş + gök (duvar göğün yarısını görür) + zeminden seken güneş ışığı
  vec3 E = uKeyColor * ndl * sh * so
         + uSkyAmb * PI * (0.46 + 0.40 * n.y) * ao
         + uKeyColor * (max(uKeyDir.y, 0.0) * sh * 0.24 * (0.5 - 0.5 * n.y) * ao);
  // gece: beyaz duvarlar ay ışığında parlamasın; alt katlara sokak lambalarının sıcak ışığı vurur
  vec3 col = alb * E * 0.3183 * (1.0 - 0.72 * uNight * step(vFlag, 1.5));
  col += alb * vec3(1.0, 0.60, 0.28) * (uNight * 0.035 * step(vFlag, 1.5) * (1.0 - smoothstep(0.0, 9.0, vL.y)));
  gl_FragColor = vec4(col + emis, 0.0);
}`;

// Kutu: dört duvar + düz tavan + kırma çatı (iki yamuk, iki üçgen)
export function boxGeometry() {
  const P = [], A = [];
  const quad = (a, b, c, d, part) => { for (const v of [a, b, c, a, c, d]) { P.push(v[0], v[1], v[2]); A.push(part); } };
  const tri = (a, b, c, part) => { for (const v of [a, b, c]) { P.push(v[0], v[1], v[2]); A.push(part); } };
  const h = 0.5, r = 0.22;
  quad([-h, 0, h], [h, 0, h], [h, 1, h], [-h, 1, h], 0); quad([h, 0, -h], [-h, 0, -h], [-h, 1, -h], [h, 1, -h], 0);
  quad([h, 0, h], [h, 0, -h], [h, 1, -h], [h, 1, h], 0); quad([-h, 0, -h], [-h, 0, h], [-h, 1, h], [-h, 1, -h], 0);
  quad([-h, 1, h], [h, 1, h], [h, 1, -h], [-h, 1, -h], 2);
  quad([-h, 1, h], [h, 1, h], [r, 2, 0], [-r, 2, 0], 1); quad([h, 1, -h], [-h, 1, -h], [-r, 2, 0], [r, 2, 0], 1);
  tri([h, 1, h], [h, 1, -h], [r, 2, 0], 1); tri([-h, 1, -h], [-h, 1, h], [-r, 2, 0], 1);
  return { pos: new Float32Array(P), part: new Float32Array(A) };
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

export function primMaterial() {
  return new THREE.ShaderMaterial({ uniforms: pick('uKeyDir', 'uKeyColor', 'uSkyAmb', 'uCloudWind', 'uNoiseTex', 'uTime', 'uCloud', 'uCloudK', 'uNight', 'uTexOn', 'uGeoTex', 'uGeoUV', 'uOccTex', 'uOccUV'), vertexShader: VERT, fragmentShader: FRAG, side: THREE.DoubleSide });
}

// max örneklik küme. set(i, x, y, z, sx, sy, sz, cap, wall[3], yaw, roof[3], seed, flag)
export function makePrims(gm, max, mat, dynamic) {
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(gm.pos, 3));
  g.setAttribute('aPart', new THREE.BufferAttribute(gm.part, 1));
  const mk = (n) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(max * n), n); if (dynamic) a.setUsage(THREE.DynamicDrawUsage); return a; };
  const A = { pos: mk(3), size: mk(4), col: mk(4), roof: mk(4), flag: mk(1) };
  g.setAttribute('iPos', A.pos); g.setAttribute('iSize', A.size); g.setAttribute('iCol', A.col); g.setAttribute('iRoof', A.roof); g.setAttribute('iFlag', A.flag);
  g.instanceCount = 0;
  const mesh = new THREE.Mesh(g, mat); mesh.frustumCulled = false; mesh.renderOrder = 410;
  return {
    mesh, max, attrs: A, geometry: g, tris: gm.pos.length / 9,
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
