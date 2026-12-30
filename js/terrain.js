// Arazi: kameraya bağlı kutupsal ızgara (deniz ızgarasıyla aynı açı aralığı). Yükseklik geo dokusundan okunur;
// yakında ince ayrıntı eklenir. Aydınlatma: güneş/ay + gök, arazinin kendi gölgesi, bulut gölgesi.
// Renk: eğime ve bitki yoğunluğuna göre kaya / kuru toprak / maki / çam; yerleşimlerde yapı lekeleri ve gece ışıkları.
// Gürültü dokusu koordinatları 1000 m'nin ikiye bölünen katlarıdır: görüntü başlangıcı 1000 m'lik adımlarla kayınca desen yerinde kalır.
import { THREE, pick } from './lib.js';

const NA = 200, NR = 400, R0 = 6.0, RK = 9.5;

const VERT = /* glsl */`
uniform vec3 uGridOrigin; uniform float uGridYaw, uGridHalf;
uniform sampler2D uGeoTex, uNoiseTex; uniform vec4 uGeoUV;
varying vec3 vWorld;
void main() {
  float t = position.y;
  float r = ${R0.toFixed(1)} * (exp(${RK.toFixed(2)} * t) - 1.0);
  float ang = uGridYaw + position.x * uGridHalf;
  vec2 xz = uGridOrigin.xz + r * vec2(sin(ang), -cos(ang));
  float space = 0.5 * ((r + ${R0.toFixed(1)}) * ${(RK / NR).toFixed(5)} + r * uGridHalf * ${(2 / NA).toFixed(5)});
  vec2 uv = xz * uGeoUV.z + uGeoUV.xy;
  float lod = log2(max(space / uGeoUV.w, 1.0));
  float h = textureLod(uGeoTex, uv, lod).r;
  // ince ayrıntı: kıyıda sıfır, yükseldikçe artar; ızgara aralığına göre süzülür
  float amp = smoothstep(0.5, 14.0, h) * clamp(h * 0.06, 1.0, 16.0);
  float d = (textureLod(uNoiseTex, xz / 250.0, log2(max(space / 0.98, 1.0))).r - 0.5)
          + (textureLod(uNoiseTex, xz / 62.5 + 0.37, log2(max(space / 0.24, 1.0))).g - 0.5) * 0.45
          + (textureLod(uNoiseTex, xz / 15.625 + 0.71, log2(max(space / 0.061, 1.0))).r - 0.5) * 0.16;
  h += d * amp;
  vWorld = vec3(xz.x, h, xz.y);
  gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0);
}`;

const FRAG = /* glsl */`
uniform sampler2D uGeoTex, uGeoNrm, uNoiseTex;
uniform vec4 uGeoUV; uniform vec3 uKeyDir, uKeyColor, uSkyAmb; uniform vec2 uCloudWind;
uniform float uTime, uCloud, uCloudK, uNight, uTexOn, uNormalOn, uPBROn;
varying vec3 vWorld;
const float PI = 3.14159265;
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

  // zemin: kireçtaşı, kuru ot ve kızıl toprak; bitki: maki ve çam (doğrusal yansıtma değerleri)
  vec3 rock = mix(vec3(0.20, 0.195, 0.185), vec3(0.43, 0.415, 0.385), nMid * 0.6 + nHi * 0.4);
  vec3 soil = mix(mix(vec3(0.17, 0.125, 0.085), vec3(0.25, 0.21, 0.14), nLo), vec3(0.33, 0.29, 0.19), smoothstep(0.45, 0.75, nB.a));
  float rocky = smoothstep(0.10, 0.36, slope + (nMid - 0.5) * 0.30 + (nHi - 0.5) * 0.14 + smoothstep(350.0, 800.0, vWorld.y) * 0.12);
  vec3 ground = mix(soil, rock, rocky);
  float veg = nc.b * (0.55 + 0.9 * nA.r);
  float vn = nMid * 0.5 + nHi * 0.5;
  float vm = smoothstep(0.80 - 0.74 * veg, 0.90 - 0.74 * veg, vn) * (1.0 - 0.8 * smoothstep(0.30, 0.55, slope));
  vec3 scrub = mix(vec3(0.045, 0.062, 0.027), vec3(0.11, 0.12, 0.05), nHi);
  vec3 pine = mix(vec3(0.020, 0.038, 0.018), vec3(0.042, 0.066, 0.028), nMid);
  vec3 alb = mix(ground, mix(scrub, pine, smoothstep(0.42, 0.8, nc.b) * (0.35 + 0.65 * nLo)), vm);
  // kıyı şeridi: açık kaya ve çakıl; su hizasında ıslak
  float shoreK = 1.0 - smoothstep(0.2, 2.6, vWorld.y);
  alb = mix(alb, mix(vec3(0.36, 0.33, 0.27), rock * 1.08, rocky), shoreK * 0.8);
  alb *= mix(0.45, 1.0, smoothstep(0.05, 0.9, vWorld.y + (nD.r - 0.5) * 0.5));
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
    // uzaktan: yapı adaları (açık) ile sokak ve ağaç araları (koyu)
    float blk = smoothstep(0.38, 0.60, nC.a * 0.55 + nB.g * 0.45);
    vec3 far = mix(alb, mix(vec3(0.20, 0.19, 0.17), vec3(0.50, 0.47, 0.42), blk), urb * 0.85);
    alb = mix(far, mix(alb * 0.8, bld, foot), near);
    float lit = step(1.0 - urb * 0.5, fract(hash * 29.3 + 0.7));
    float tw = 0.8 + 0.2 * sin(uTime * 1.7 + hash * 40.0);
    vec3 lc = mix(vec3(1.0, 0.70, 0.36), vec3(0.85, 0.92, 1.0), step(0.86, fract(hash * 3.3)));
    emis = lc * (uNight * mix(urb * (0.25 + 0.75 * blk) * (0.5 + nC.g) * 0.16, lit * step(length(cf), 0.22) * 2.4, near) * tw * 0.42);
    alb *= 1.0 - 0.55 * uNight;        // gece yapılar ay ışığında parlamasın, ışıklar öne çıksın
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
    uniforms: pick('uGridOrigin', 'uGridYaw', 'uGridHalf', 'uGeoTex', 'uGeoNrm', 'uGeoUV', 'uNoiseTex', 'uKeyDir', 'uKeyColor', 'uSkyAmb', 'uCloudWind', 'uTime', 'uCloud', 'uCloudK', 'uNight', 'uTexOn', 'uNormalOn', 'uPBROn'),
    vertexShader: VERT, fragmentShader: FRAG, side: THREE.DoubleSide,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false; mesh.renderOrder = 400;
  return { mesh, counts: { tris: NA * NR * 2 } };
}
