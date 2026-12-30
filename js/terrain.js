// Arazi: kameraya bağlı kutupsal ızgara (deniz ızgarasıyla aynı açı aralığı). Yükseklik geo dokusundan okunur;
// yakında ince ayrıntı eklenir. Aydınlatma: güneş/ay + gök, arazinin kendi gölgesi, bulut gölgesi.
// Renk: eğime ve bitki yoğunluğuna göre kaya / kuru toprak / maki / çam; yerleşimlerde yapı lekeleri ve gece ışıkları.
// Gürültü dokusu koordinatları 1000 m'nin ikiye bölünen katlarıdır: görüntü başlangıcı 1000 m'lik adımlarla kayınca desen yerinde kalır.
import { THREE, pick } from './lib.js';
import { OCC_SHADOW } from './prims.js';

const NA = 200, NR = 400, R0 = 6.0, RK = 9.5;

const VERT = /* glsl */`
uniform vec3 uGridOrigin; uniform float uGridYaw, uGridHalf;
uniform sampler2D uGeoTex, uGeoNrm, uNoiseTex; uniform vec4 uGeoUV;
varying vec3 vWorld;
void main() {
  float t = position.y;
  float r = ${R0.toFixed(1)} * (exp(${RK.toFixed(2)} * t) - 1.0);
  float ang = uGridYaw + position.x * uGridHalf;
  vec2 xz = uGridOrigin.xz + r * vec2(sin(ang), -cos(ang));
  float space = 0.5 * ((r + ${R0.toFixed(1)}) * ${(RK / NR).toFixed(5)} + r * uGridHalf * ${(2 / NA).toFixed(5)});
  vec2 uv = xz * uGeoUV.z + uGeoUV.xy;
  float lod = log2(max(space / uGeoUV.w, 1.0));
  vec2 hg = textureLod(uGeoTex, uv, lod).rg;
  float h = hg.r, urbv = textureLod(uGeoNrm, uv, lod).a;
  // ince ayrıntı: kıyıda sıfır, yükseldikçe artar; ızgara aralığına göre süzülür
  // yerleşimlerde ayrıntı eklenmez: yapılar yükseklik ızgarasına oturur
  float amp = smoothstep(0.5, 14.0, h) * clamp(h * 0.035, 0.8, 9.0) * (1.0 - smoothstep(0.02, 0.05, urbv));
  float d = (textureLod(uNoiseTex, xz / 250.0, log2(max(space / 0.98, 1.0))).r - 0.5)
          + (textureLod(uNoiseTex, xz / 62.5 + 0.37, log2(max(space / 0.24, 1.0))).g - 0.5) * 0.45
          + (textureLod(uNoiseTex, xz / 15.625 + 0.71, log2(max(space / 0.061, 1.0))).r - 0.5) * 0.16;
  h += d * amp;
  // Kıyı kesiti: yükseklik verisi (55 m) su kenarını yumuşak ve yeri belirsiz bir yokuş yapar. Kıyıya uzaklık alanı ise keskindir:
  // kıyı çizgisi tam orada sıfırdan geçirilir; yerleşimde rıhtım duvarı, başka yerde kaya basamağı yükselir.
  // Geçiş şeridi ızgara aralığı kadar geniştir (yakında dik duvar, uzakta yokuş): çizgi ızgara köşelerine takılıp basamaklanmaz.
  float din = -hg.g;
  if (din > -60.0 && din < 60.0 && lod < 3.0) {
    float rn = textureLod(uNoiseTex, xz / 31.25 + 0.21, 0.0).g, rn2 = textureLod(uNoiseTex, xz / 7.8125 + 0.63, 0.0).r;
    float quayK = smoothstep(0.22, 0.45, urbv);
    float edgeH = mix(0.7 + 2.2 * rn, 1.15, quayK);                                   // su kenarındaki basamağın yüksekliği
    float w = max(1.3 * space, 0.8), e = clamp(din / w, -1.0, 1.0);
    float landH = max(h, edgeH + (rn2 - 0.5) * 0.8 * (1.0 - quayK));
    float inH = mix(edgeH, landH, smoothstep(w, w + 12.0, din));
    float outH = mix(-edgeH, min(h, -0.35), smoothstep(w, 3.0 * w + 4.0, -din));
    h = din >= 0.0 ? (din < w ? edgeH * e : inH) : (din > -w ? edgeH * e : outH);
  }
  vWorld = vec3(xz.x, h, xz.y);
  gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0);
}`;

const FRAG = /* glsl */`
uniform sampler2D uGeoTex, uGeoNrm, uNoiseTex;
uniform vec4 uGeoUV; uniform vec3 uKeyDir, uKeyColor, uSkyAmb; uniform vec2 uCloudWind;
uniform float uTime, uCloud, uCloudK, uNight, uTexOn, uNormalOn, uPBROn;
varying vec3 vWorld;
const float PI = 3.14159265;
${OCC_SHADOW}
void main() {
  if (vWorld.y < -2.4) discard;
  vec2 uv = vWorld.xz * uGeoUV.z + uGeoUV.xy;
  vec4 nc = texture(uGeoNrm, uv);
  vec2 nxz = nc.xy * 2.0 - 1.0;
  vec3 N = vec3(nxz.x, sqrt(max(1.0 - dot(nxz, nxz), 0.03)), nxz.y);
  float slope = 1.0 - N.y;
  vec2 p = vWorld.xz;
  float dist = length(cameraPosition - vWorld);
  float fp = max(length(dFdx(p)), length(dFdy(p)));

  // Çok ölçekli gürültü: 1 km, 280 m, 70 m, 16 m ve 4 m'lik döşemeler; birbirine göre döndürülmüş ki tekrar fark edilmesin.
  // (Katsayılar 0.001'in katı: görüntü başlangıcı 1000 m kayınca desen yerinde kalır.)
  vec4 nA = texture(uNoiseTex, p * 0.001 + 0.13);
  vec4 nB = texture(uNoiseTex, vec2(p.x * 0.003 + p.y * 0.002, p.y * 0.003 - p.x * 0.002) + 0.41);
  vec4 nC = texture(uNoiseTex, vec2(p.x * 0.012 - p.y * 0.008, p.y * 0.012 + p.x * 0.008) + 0.77);
  vec4 nD = texture(uNoiseTex, p * 0.064);
  vec4 nE = texture(uNoiseTex, vec2(p.x * 0.256 + p.y * 0.064, p.y * 0.256 - p.x * 0.064));
  float nLo = nA.g * 0.6 + nB.r * 0.4, nMid = nB.g * 0.5 + nC.r * 0.5, nHi = nC.a * 0.45 + nD.r * 0.35 + nE.g * 0.2;
  // ayrıntı normali: uzakta sırt ve yarıkların iri dokusu, yakında kaya yüzeyi
  vec3 Nd = N;
  if (uNormalOn > 0.5) {
    float k0 = (1.1 + 2.6 * slope), k1 = (1.0 - smoothstep(8.0, 70.0, fp)) * (0.4 + 1.2 * slope), k2 = (1.0 - smoothstep(0.5, 6.0, fp)) * 0.55;
    Nd = normalize(N + vec3(nB.a - 0.5, 0.0, nB.b - 0.5) * (0.5 * k0) + vec3(nC.g - 0.5, 0.0, nC.b - 0.5) * (0.55 * k0)
                     + vec3(nD.g - 0.5, 0.0, nD.a - 0.5) * k1 + vec3(nE.r - 0.5, 0.0, nE.a - 0.5) * k2);
  }

  // ---- zemin: açık gri kireçtaşı, kuru ot ve kızıl toprak (doğrusal yansıtma değerleri) ----
  vec2 hgF = texture(uGeoTex, uv).rg; float dinF = -hgF.g;
  // kıyı şeridinde yüzeyin gerçek eğimi (rıhtım duvarı, kaya basamağı) geometriden okunur
  float shoreZ = (1.0 - smoothstep(14.0, 30.0, dinF)) * (1.0 - smoothstep(6.0, 20.0, fp));
  if (shoreZ > 0.01) { vec3 Ng = normalize(cross(dFdx(vWorld), dFdy(vWorld))); if (Ng.y < 0.0) Ng = -Ng; N = normalize(mix(N, Ng, shoreZ)); Nd = normalize(mix(Nd, Ng, shoreZ * 0.8)); slope = 1.0 - N.y; }
  float strata = texture(uNoiseTex, vec2(vWorld.y * 0.11 + nB.r * 1.7, p.x * 0.004 + p.y * 0.003)).b;        // yatay katmanlar (yarlarda belirir)
  float crack = smoothstep(0.60, 0.72, nD.a) * (1.0 - smoothstep(1.5, 8.0, fp));
  vec3 rock = mix(vec3(0.27, 0.255, 0.23), vec3(0.50, 0.48, 0.43), nMid * 0.45 + nHi * 0.55);
  rock *= mix(1.0, 0.78 + 0.44 * strata, smoothstep(0.16, 0.42, slope)) * (1.0 - 0.35 * crack);
  rock = mix(rock, rock * vec3(1.10, 0.94, 0.78), smoothstep(0.55, 0.8, nB.b) * 0.6);                        // pas rengi damarlar
  vec3 soil = mix(mix(vec3(0.20, 0.15, 0.095), vec3(0.34, 0.28, 0.17), nLo), vec3(0.24, 0.125, 0.075), smoothstep(0.55, 0.8, nB.a) * 0.7);
  soil = mix(soil, vec3(0.40, 0.35, 0.21), nHi * 0.45 * (1.0 - smoothstep(0.12, 0.3, slope)));              // kuru ot
  float rocky = smoothstep(0.07, 0.30, slope + (nMid - 0.5) * 0.30 + (nHi - 0.5) * 0.16 + smoothstep(350.0, 800.0, vWorld.y) * 0.12);
  vec3 ground = mix(soil, rock, rocky);
  // ---- bitki: maki ve çalı öbekleri tek tek (yakında nokta nokta, uzakta ortalaması), sık ormanda kesintisiz örtü ----
  float veg = nc.b * (0.6 + 0.8 * nA.r);
  float cov = clamp(veg * 1.25, 0.0, 0.96) * (1.0 - 0.75 * smoothstep(0.32, 0.6, slope));
  float pat = nD.g * 0.55 + nE.b * 0.45, th = 1.0 - cov;
  float dots = smoothstep(th - 0.04, th + 0.05, pat);
  // güneşe bakan yanı aydınlık, öbür yanı gölgeli: öbeklere hacim verir
  vec2 so = uKeyDir.xz * 1.3;
  float pat2 = texture(uNoiseTex, (p + so) * 0.064).g * 0.55 + texture(uNoiseTex, vec2((p.x + so.x) * 0.256 + (p.y + so.y) * 0.064, (p.y + so.y) * 0.256 - (p.x + so.x) * 0.064)).b * 0.45;
  float emb = clamp((pat2 - pat) * 5.0, -1.0, 1.0);
  float nearV = 1.0 - smoothstep(1.5, 9.0, fp);
  float vm = mix(cov * 0.92, dots, nearV);
  vec3 scrub = mix(vec3(0.040, 0.058, 0.024), vec3(0.105, 0.125, 0.050), nE.r * 0.6 + nHi * 0.4);
  vec3 pine = mix(vec3(0.022, 0.042, 0.020), vec3(0.050, 0.078, 0.032), nMid);
  vec3 vegC = mix(scrub, pine, smoothstep(0.45, 0.8, nc.b) * (0.4 + 0.6 * nLo));
  vegC *= 1.0 + 0.55 * emb * nearV * dots;
  vec3 alb = mix(ground, vegC, vm);
  alb = mix(alb, alb * vec3(0.80, 0.92, 0.66), cov * 0.35 * (1.0 - vm));                                     // öbek aralarında ot
  alb *= 1.0 - 0.30 * nearV * (1.0 - dots) * smoothstep(th - 0.16, th - 0.04, pat) * step(0.02, cov);        // öbeğin dibindeki gölge
  // kıyı şeridi: ıslak koyu kaya, üstünde açık kaya ve çakıl; rıhtımda taş duvar
  float shoreK = 1.0 - smoothstep(0.3, 3.2, vWorld.y);
  vec3 shoreC = mix(vec3(0.33, 0.31, 0.27), rock * 1.05, 0.5 + 0.5 * rocky);
  shoreC = mix(shoreC, vec3(0.30, 0.295, 0.28) * (0.8 + 0.4 * strata), smoothstep(0.22, 0.45, nc.a));      // rıhtım taşı
  alb = mix(alb, shoreC, shoreK * 0.85);
  alb *= mix(0.42, 1.0, smoothstep(0.02, 0.75, vWorld.y + (nD.r - 0.5) * 0.4));
  // çukurlar koyu, sırtlar açık: yakın çevrenin ortalamasına göre yükseklik farkı
  float du = 2.2 * uGeoUV.w * uGeoUV.z;
  float hHere = textureLod(uGeoTex, uv, 0.0).r, hAvg = 0.25 * (textureLod(uGeoTex, uv + vec2(du, 0.0), 0.0).r + textureLod(uGeoTex, uv - vec2(du, 0.0), 0.0).r + textureLod(uGeoTex, uv + vec2(0.0, du), 0.0).r + textureLod(uGeoTex, uv - vec2(0.0, du), 0.0).r);
  float occ = clamp(1.0 + (hHere - hAvg) / 26.0, 0.55, 1.12);

  // yerleşim: yakında tek tek yapı lekeleri, uzakta yapı adaları; gece pencere ışıkları
  float urb = nc.a;
  vec3 emis = vec3(0.0);
  if (urb > 0.015) {
    vec2 cp = p / 15.625, ci = floor(cp), cf = fract(cp) - 0.5;
    vec4 rnd = textureLod(uNoiseTex, (ci + 0.5) / 256.0, 0.0);
    float hash = fract(rnd.r * 7.31 + rnd.a * 3.17 + rnd.g * 5.03);
    float has = step(1.0 - urb * 0.92, fract(hash * 13.7 + 0.31));
    float foot = has * step(max(abs(cf.x), abs(cf.y)), 0.30 + 0.12 * rnd.g);
    vec3 wall = mix(vec3(0.50, 0.48, 0.43), vec3(0.66, 0.64, 0.60), rnd.a);
    vec3 roof = mix(vec3(0.30, 0.13, 0.08), vec3(0.42, 0.21, 0.13), rnd.g);
    vec3 bld = mix(wall, roof, step(0.62, hash));
    float near = 1.0 - smoothstep(4.0, 14.0, fp);
    // uzaktan: yapı adaları (açık) ile sokak ve ağaç araları (koyu). Yakında yapılar üç boyutludur (js/town.js); zeminde sokak ve avlu kalır.
    float blk = smoothstep(0.38, 0.60, nC.a * 0.55 + nB.g * 0.45);
    vec3 far = mix(alb, mix(vec3(0.20, 0.19, 0.17), vec3(0.50, 0.47, 0.42), blk), urb * 0.85);
    vec3 street = mix(alb, mix(vec3(0.17, 0.165, 0.155), vec3(0.30, 0.285, 0.26), rnd.g * 0.6 + nE.r * 0.4), 0.92 * smoothstep(0.08, 0.40, urb));
    alb = mix(far, street, near);
    float lamp = step(1.0 - urb * 0.16, fract(hash * 29.3 + 0.7)) * step(0.06, urb);           // sokak lambaları
    float tw = 0.8 + 0.2 * sin(uTime * 1.7 + hash * 40.0);
    vec3 lc = mix(vec3(1.0, 0.70, 0.36), vec3(0.85, 0.92, 1.0), step(0.86, fract(hash * 3.3)));
    emis = lc * (uNight * mix(urb * (0.25 + 0.75 * blk) * (0.5 + nC.g) * 0.16, lamp * step(length(cf), 0.2) * 2.4, near) * tw * 0.42);
    alb *= 1.0 - 0.55 * uNight;        // gece zemin ay ışığında parlamasın, ışıklar öne çıksın
  }
  if (uTexOn < 0.5) alb = mix(vec3(0.34, 0.31, 0.26), vec3(0.08, 0.10, 0.05), veg * 0.6);

  // gölgeler: bulut + arazinin kendi gölgesi (alçak güneşte)
  vec2 cuv = (vWorld.xz - cameraPosition.xz) / 1500.0 + uKeyDir.xz / max(uKeyDir.y, 0.12) + uCloudWind * uTime;
  float cn = texture(uNoiseTex, cuv * 0.11).r * 0.56 + 0.215;
  float covT = mix(0.80, 0.30, uCloud);
  float sh = 1.0 - uCloudK * smoothstep(covT, covT + 0.22, cn);
  if (uKeyDir.y < 0.7 && uKeyDir.y > 0.0) {
    float t = 70.0, vis = 1.0;
    for (int i = 0; i < 8; i++) {
      vec3 q = vWorld + uKeyDir * t;
      // en ince düzey okunur: kaba düzeyler sırtları yüksek gösterecek biçimde süzülmüştür, gölgeyi abartır
      float hq = textureLod(uGeoTex, q.xz * uGeoUV.z + uGeoUV.xy, 0.0).r;
      vis = min(vis, clamp((q.y - hq) / (t * 0.045) + 0.7, 0.0, 1.0));
      t *= 1.7;
    }
    sh *= vis;
  }
  float ndl = max(dot(Nd, uKeyDir), 0.0);
  // yapıların ve ağaçların yere düşen gölgesi; yapılar arasında gök ışığı azalır
  if (ndl > 0.0) sh *= occShadow(vWorld + vec3(0.0, 0.35, 0.0), uKeyDir);
  occ *= occAO(vWorld);
  vec3 E = uKeyColor * ndl * sh + uSkyAmb * PI * (0.50 + 0.42 * Nd.y) * occ;
  vec3 col = alb * E * 0.3183 + emis;
  gl_FragColor = vec4(col, 0.0);
}`;

export function createTerrain() {
  const pos = new Float32Array((NA + 1) * (NR + 1) * 3), idx = new Uint32Array(NA * NR * 6);
  let k = 0;
  for (let j = 0; j <= NR; j++) for (let i = 0; i <= NA; i++) { pos[k++] = i / NA * 2 - 1; pos[k++] = j / NR; pos[k++] = 0; }
  k = 0;
  for (let j = 0; j < NR; j++) for (let i = 0; i < NA; i++) {
    const a = j * (NA + 1) + i, b = a + 1, c = a + NA + 1, d = c + 1;
    idx[k++] = a; idx[k++] = c; idx[k++] = b; idx[k++] = b; idx[k++] = c; idx[k++] = d;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setIndex(new THREE.BufferAttribute(idx, 1));
  const mat = new THREE.ShaderMaterial({
    uniforms: pick('uGridOrigin', 'uGridYaw', 'uGridHalf', 'uGeoTex', 'uGeoNrm', 'uGeoUV', 'uNoiseTex', 'uKeyDir', 'uKeyColor', 'uSkyAmb', 'uCloudWind', 'uTime', 'uCloud', 'uCloudK', 'uNight', 'uTexOn', 'uNormalOn', 'uPBROn', 'uOccTex', 'uOccUV'),
    vertexShader: VERT, fragmentShader: FRAG, side: THREE.DoubleSide,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false; mesh.renderOrder = 400;
  return { mesh, counts: { tris: NA * NR * 2 } };
}
