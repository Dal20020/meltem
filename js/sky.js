// Gökyüzü: atmosfer saçılması (Rayleigh + Mie), prosedürel bulutlar, güneş, ay, yıldızlar.
// Aynı fonksiyon hem arka planı hem de yansıma / ortam ışığı (IBL) haritasını üretir.
import { THREE, U, uni, pick, FS_VERT, smoothstep, lerp, DEG } from './lib.js';
import { KUBBE_GLSL, initBulutUniforms } from './bulut.js';
import { initYildizUniforms } from './yildiz.js';

export const SKY_GLSL = /* glsl */`
uniform float uFrame, uKalite;
uniform vec3 uSunDir, uMoonDir, uSunE, uMoonE, uSkyFill, uKeyDir, uKeyColor, uSkyAmb;
uniform float uTurb, uCloud, uCloudDark, uTime, uNight;
uniform vec2 uCloudWind; uniform vec3 uAyYuz; uniform float uYildiz, uAyParlak, uAlaca, uSaman, uYildizK; uniform vec3 uGalK, uGalM;      // ay yüzünün parlaklığı, yıldızların gücü, evreye göre ayın aydınlığı (0..1)
uniform sampler2D uNoiseTex;
const float PI = 3.14159265;
const vec3 BR = vec3(5.8e-6, 13.5e-6, 33.1e-6);

float airmass(float c) { c = clamp(c, 0.0, 1.0); return 1.0 / (c + 0.50572 * pow(6.07995 + asin(c) * 57.29578, -1.6364)); }
float hgPhase(float c, float g) { float g2 = g * g; return (1.0 - g2) / (12.566371 * pow(1.0 + g2 - 2.0 * g * c, 1.5)); }
` + KUBBE_GLSL + /* glsl */`

vec3 atmosphere(vec3 v, vec3 sd, vec3 sunE) {
  vec3 tR = BR * 8400.0; float tM = 2.1e-5 * uTurb * 1250.0;      // başucu optik derinlikleri
  vec3 tau0 = tR + tM;
  vec3 ext = exp(-tau0 * airmass(v.y));
  float cs = dot(v, sd);
  float pR = 0.0596831 * (1.0 + cs * cs);
  float pM = 0.80 * hgPhase(cs, 0.72) + 0.20 * hgPhase(cs, 0.95);
  // güneş ışığının saçılma noktasına kadar kat ettiği hava: başucuna bakarken daha az (gün batımında tepe mavi kalır)
  // Ozon (Chappuis soğurması): güneş alçakken yeşili ve sarıyı yutar; alacakaranlıkta gök yeşile çalmaz, tepe mavi kalır
  // Hava molekülleri yüksektedir (8 km), toz ve nem alçakta (1,2 km): tepede bile güneş ışığı toza uzun yoldan gelir, o yüzden güneşin
  // çevresindeki hale yukarıya doğru bir sütun gibi uzamaz, güneşin çevresinde kalır.
  float am = airmass(max(sd.y, 0.035)), q = sqrt(clamp(v.y, 0.0, 1.0)); vec3 oz = vec3(0.0098, 0.0280, 0.0013) * am * 0.85, tR1 = exp(-tau0 * am * mix(0.55, 0.07, q) - oz), tM1 = exp(-tau0 * am * mix(0.58, 0.46, q) - oz);
  vec3 L = sunE * (1.0 - ext) * ((tR1 * tR * pR + tM1 * tM * pM) / tau0 * vec3(0.84, 1.0, 1.12) + tR1 * vec3(0.0028, 0.0062, 0.0135));
  return L * 1.55;
}

// Yıldızlar: gök küresi 0,34 derecelik gözlere bölünür; gözdeki yıldız küreye izdüşürülür. Parlaklık dağılımı gerçek gökteki gibidir:
// birkaç parlak yıldız, çok sayıda sönük (her kadirde yaklaşık üç kat fazla). Ufka yakın yıldız havadan dolayı daha çok titrer.
vec3 starField(vec3 v) {
  vec3 ip = floor(v * 170.0);
  float h = fract(sin(dot(ip, vec3(127.1, 311.7, 74.7))) * 43758.5453); if (h < 0.9905) return vec3(0.0);
  vec3 off = vec3(fract(h * 1717.0), fract(h * 3131.0), fract(h * 5757.0)) - 0.5;
  float d = length(v - normalize(ip + 0.5 + off * 0.5)) * 170.0, ren = fract(h * 9191.0);
  float tw = 1.0 - mix(0.12, 0.42, exp(-v.y * 5.0)) * (0.5 + 0.5 * sin(uTime * (5.0 + fract(h * 777.0) * 9.0) + h * 1000.0));
  float u = clamp((h - 0.9905) / 0.0095, 0.0006, 1.0), par = min(0.030 * pow(u, -0.80), 3.0), r = 0.105 + 0.045 * smoothstep(0.2, 1.6, par);
  return mix(vec3(1.0, 0.84, 0.66), vec3(0.78, 0.88, 1.0), smoothstep(0.15, 0.75, ren)) * exp(-d * d / (r * r)) * tw * par;
}

// Hacimsel bulutlar: kubbe haritasından okunur (js/bulut.js). Haritada aydınlanma payları var; güneşin rengi, yönü ve gök ışığı burada girer:
// güneşe karşı ince kenarlar ışır (ileri saçılma), güneşi arkamıza alınca bulutun aydınlık yüzü apak görünür.
vec2 ayrintiYer(vec3 v, float t) { float iy = 1.0 / max(v.y, 0.03); return kubbeUv(normalize(vec3(v.x * iy + uCloudWind.x * t, 1.0, v.z * iy + uCloudWind.y * t))) * 8.6; }
vec4 clouds(vec3 v) {
  vec4 m = kubbeOku(v); if (m.a < 0.003) return vec4(0.0); float cs = dot(v, uKeyDir), ov = smoothstep(0.62, 0.95, uCloud);
  float kd = smoothstep(0.06, 0.24, v.y) * (1.0 - ov);
  if (kd > 0.0) {      // haritanın çözemediği ince yumrular ve kenar tüyleri. Desen bulutla birlikte kayar; iki evre ağır ağır birbirine geçer (bulut kendini yeniler)
    float ev = fract(uTime / 48.0), pay = abs(ev * 2.0 - 1.0); vec2 p1 = ayrintiYer(v, ev * 48.0), p2 = ayrintiYer(v, fract(ev + 0.5) * 48.0) + 0.43, ls = kubbeUv(normalize(vec3(uKeyDir.x, max(uKeyDir.y, 0.05), uKeyDir.z))) * 8.6 - p1; ls *= 0.016 / max(length(ls), 1e-3);
    vec4 n = mix(textureLod(uNoiseTex, p1, 0.0), textureLod(uNoiseTex, p2, 0.0), pay), n2 = mix(textureLod(uNoiseTex, p1 + ls, 0.5), textureLod(uNoiseTex, p2 + ls, 0.5), pay);
    float e = 4.0 * m.a * (1.0 - m.a), q = n.g * 0.55 + n.b * 0.27 + n.a * 0.18 - 0.5;
    m.a = mix(m.a, smoothstep(0.10, 0.90, clamp(m.a + q * 2.3 * e, 0.0, 1.0)), kd); if (m.a < 0.003) return vec4(0.0);
    float isk = ((n.b - n2.b) * 0.55 + (n.g - n2.g) * 0.9) * kd; m.r *= 1.0 + clamp(isk, -0.5, 0.5); m.g *= 1.0 + clamp(isk * 0.5, -0.25, 0.25); m.b *= 1.0 + (n.b - 0.55) * 0.30 * kd;
  }
  float f1 = min(mix(hgPhase(cs, 0.80), hgPhase(cs, -0.20), 0.35) * 2.5, 2.0), f2 = mix(hgPhase(cs, 0.35), 0.0796, 0.5) * 2.0; vec3 kc = uKeyColor * (1.0 - 0.60 * uCloudDark), am = uSkyAmb * (1.0 - 0.45 * uCloudDark);
  return vec4((kc * (m.r * f1 + m.g * f2) * mix(1.0, 0.10, ov) + am * m.b * 2.0) * m.a, m.a);
}

// Ayın görünen yüzü (birim daire, y ay kuzeyi): karanlık düzlükler (denizler) ve parlak ışınlı Tycho. 0..1 aklık
float benek(vec2 q, vec2 c, vec2 r) { vec2 d = (q - c) / r; return exp(-dot(d, d) * 1.1); }
float ayYuzu(vec2 q) {
  float m = benek(q, vec2(-0.30, 0.50), vec2(0.30, 0.27)) + benek(q, vec2(0.24, 0.45), vec2(0.19, 0.18)) + benek(q, vec2(0.40, 0.15), vec2(0.25, 0.20)) + benek(q, vec2(0.76, 0.29), vec2(0.10, 0.13)) + benek(q, vec2(0.71, -0.08), vec2(0.14, 0.20))
    + 0.9 * benek(q, vec2(0.50, -0.27), vec2(0.10, 0.10)) + benek(q, vec2(-0.66, 0.20), vec2(0.22, 0.42)) + 0.9 * benek(q, vec2(-0.56, -0.41), vec2(0.12, 0.13)) + 0.9 * benek(q, vec2(-0.22, -0.33), vec2(0.24, 0.17)) + 0.7 * benek(q, vec2(0.02, 0.80), vec2(0.50, 0.07)) + 0.6 * benek(q, vec2(0.06, 0.24), vec2(0.10, 0.08));
  float ty = 0.20 * benek(q, vec2(-0.12, -0.68), vec2(0.30, 0.26)) + 0.25 * benek(q, vec2(-0.12, -0.68), vec2(0.06, 0.06));
  return clamp(0.96 - 0.46 * min(m, 1.0) + ty + (texture(uNoiseTex, q * 0.13 + 0.3).g - 0.5) * 0.22, 0.25, 1.15);
}
// discs: 1 ise güneş ve ay diski çizilir (arka plan), 0 ise çizilmez (yansıma haritası), -1 ise bulut da yoktur (pusun rengi)
vec3 skyColor(vec3 dir, float discs) {
  vec3 v = normalize(vec3(dir.x, max(dir.y, 0.0), dir.z));
  vec3 L = atmosphere(v, uSunDir, uSunE);
  L += uSkyFill * (1.0 + 1.6 * pow(1.0 - v.y, 3.0));
  // alacakaranlık kuşağı: güneş battıktan sonra ufkun altından gelen kızıl ışık batış yönünde ince bir şerit kalır, üstü sarıya ve yeşile döner
  if (uAlaca > 0.0) { float yn = dot(normalize(v.xz + 1e-5), normalize(uSunDir.xz + 1e-5)) * 0.5 + 0.5; yn = pow(yn, 3.5); L += uAlaca * yn * (vec3(1.0, 0.36, 0.11) * exp(-v.y * 15.0) + vec3(0.42, 0.36, 0.17) * exp(-v.y * 6.5) * 0.55); }
  vec3 ext = exp(-(BR * 8400.0 + 2.1e-5 * uTurb * 1250.0) * airmass(v.y));
  if (uNight > 0.01) {
    L += atmosphere(v, uMoonDir, uMoonE) * 0.30;      // gece göğü koyudur: ay ışığının havada saçılan payı gündüzkü orandan az gösterilir
    if (uYildizK > 0.5) L += starField(v) * uNight * ext * uYildiz;      // katalog inmediyse
    if (uSaman > 0.0) {      // samanyolu: gökada düzlemi boyunca, merkeze (Yay) doğru parlak ve geniş; ortasından karanlık toz yarığı geçer
      float gb = dot(v, uGalK), cl = dot(normalize(v - gb * uGalK), uGalM), gl = atan(dot(v, cross(uGalK, uGalM)), dot(v, uGalM)), en = mix(0.085, 0.17, smoothstep(0.2, 1.0, cl)); vec2 gq = vec2(gl * 0.56, gb * 1.5);
      float n1 = textureLod(uNoiseTex, gq * vec2(0.5, 0.8) + 0.2, 1.0).r, n2 = textureLod(uNoiseTex, gq * vec2(1.7, 2.3) + 0.6, 0.5).g, tz = smoothstep(0.50, 0.72, n1 * 0.45 + n2 * 0.55 + 0.20 * exp(-pow(gb / 0.045, 2.0)) * smoothstep(-0.3, 0.8, cl));
      L += uSaman * uNight * uYildiz * ext * vec3(0.92, 0.95, 1.0) * (0.0062 * exp(-pow(gb / en, 2.0)) * mix(0.34, 1.0, smoothstep(-0.7, 1.0, cl)) * (0.55 + 0.9 * n2) * (1.0 - 0.72 * tz));
    }
  }
  float ov = smoothstep(0.62, 0.95, uCloud); L = mix(L, uSkyAmb * (0.44 + 0.50 * pow(1.0 - v.y, 4.0)), ov * 0.96);      // kapalı havada bulut altındaki hava doğrudan güneş almaz: mavi değil gri
  vec4 cl = vec4(0.0);
  if (v.y > 0.012 && discs > -0.5) {
    // ince yüksek bulutlar (sirrus): rüzgârla taranmış buz lifleri. Geniş öbekler içinde uzayan, kıvrılan, uçları dağılan teller
    vec2 cu = v.xz / (v.y + 0.11) * 0.052 + uCloudWind * uTime * 0.2 + 0.5; vec2 eg = vec2(texture(uNoiseTex, cu * 0.42 + 0.2).r, texture(uNoiseTex, cu * 0.42 + 0.7).g) - 0.5, ca = vec2(cu.x * 0.80 + cu.y * 0.60, cu.y * 0.80 - cu.x * 0.60) + eg * 0.10;
    float ci = texture(uNoiseTex, ca * vec2(0.36, 1.5), 1.0).r * 0.46 + texture(uNoiseTex, ca * vec2(1.3, 4.1) + 0.31, 1.0).g * 0.32 + texture(uNoiseTex, ca * vec2(4.3, 9.0) + 0.62, 1.0).a * 0.22, ob = smoothstep(0.50, 0.74, texture(uNoiseTex, cu * 0.30 + 0.83).r);
    float cirrus = ob * smoothstep(0.36, 0.84, ci) * 0.44 * (1.0 - uCloud * 0.5) * (1.0 - ov); vec3 cirCol = uKeyColor * vec3(0.95, 0.99, 1.05) * (0.120 + 0.24 * hgPhase(dot(v, uKeyDir), 0.62)) + uSkyAmb * 0.75;
    vec4 cm = clouds(v);
    cl.a = cm.a + cirrus * (1.0 - cm.a); cl.rgb = (cm.rgb + cirCol * cirrus * (1.0 - cm.a)) / max(cl.a, 1e-4);
    float aer = exp(-0.050 / (v.y + 0.022)); cl.rgb = mix(L, cl.rgb, aer); cl.a *= smoothstep(0.012, 0.07, v.y);
  }
  if (discs > 0.5) {
    float cs = dot(normalize(dir), uSunDir);
    float disc = smoothstep(0.999978, 0.999988, cs);
    L += uSunE * ext * disc * 900.0 * pow(1.0 - cl.a, 3.0);
    L += uSunE * ext * pow(max(cs, 0.0), 900.0) * 1.2 * (1.0 - cl.a * 0.7);
    float cm = dot(normalize(dir), uMoonDir);
    // Ay: yarıçapı 0,29° (gerçeği 0,26°). Evresi güneşin yönünden çıkar; yüzü ay kuzeyi gök kutbuna bakacak biçimde döner
    if (cm > 0.9975 && uNight > 0.005) {
      vec3 dn = normalize(dir), kut = vec3(0.0, 0.6115, -0.7912), up = normalize(kut - uMoonDir * dot(kut, uMoonDir)), rt = cross(uMoonDir, up); vec2 q = vec2(dot(dn, rt), dot(dn, up)) / 0.00506; float r2 = dot(q, q), ac = sqrt(max(1.0 - r2, 0.0));
      float md = smoothstep(1.06, 0.94, sqrt(r2)), is = smoothstep(-0.02, 0.16, dot(rt * q.x + up * q.y - uMoonDir * ac, uSunDir));
      L = mix(L, uAyYuz * ext / max(max(ext.r, ext.g), 0.05) * vec3(1.0, 0.97, 0.90) * ayYuzu(q) * (is + 0.012), md * (1.0 - cl.a) * uNight);
      float g = max(cm - 0.9975, 0.0) / 0.0025; L += uAyYuz * uNight * uAyParlak * (0.030 * pow(max(cm, 0.0), 12000.0) + 0.0040 * pow(max(cm, 0.0), 1500.0)) * (1.0 - cl.a) * g;
    }
  }
  return mix(L, cl.rgb, cl.a);
}
`;

const SKY_VERT = /* glsl */`
uniform mat4 uInvProj; uniform mat4 uCamWorld;
varying vec3 vDir;
void main() {
  vec4 pv = uInvProj * vec4(position.xy, 1.0, 1.0);
  vDir = mat3(uCamWorld) * (pv.xyz / pv.w);
  gl_Position = vec4(position.xy, 1.0, 1.0);
}`;

const SKY_FRAG = SKY_GLSL + /* glsl */`
varying vec3 vDir; uniform vec4 uSimsek;
void main() {
  vec3 c = skyColor(normalize(vDir), 1.0); if (uSimsek.w > 0.0) c += vec3(0.78, 0.86, 1.0) * uSimsek.w * (0.12 + 1.5 * exp(-7.0 * (1.0 - dot(normalize(vDir), uSimsek.xyz)))) * (0.35 + 1.3 * smoothstep(0.0, 1.0, dot(c, vec3(0.333)) / max(dot(c, vec3(0.333)) + 0.5 * uSimsek.w, 1e-4)));      // bulutun içinden aydınlanan gök
  gl_FragColor = vec4(min(c, vec3(6000.0)), 0.0);
}`;

const ENV_FRAG = (bulutlu) => SKY_GLSL + /* glsl */`
varying vec2 vUv;
void main() {
  float phi = (vUv.x - 0.5) * 6.2831853, th = (vUv.y - 0.5) * PI;
  vec3 d = vec3(cos(phi) * cos(th), sin(th), sin(phi) * cos(th));
  vec3 c = skyColor(d, ${bulutlu ? '0.0' : '-1.0'});
  if (d.y < 0.0) {
    vec3 water = uSkyAmb * vec3(0.20, 0.34, 0.44) + uKeyColor * max(uKeyDir.y, 0.0) * vec3(0.002, 0.010, 0.016);
    c = mix(c * 0.55, water, smoothstep(0.0, -0.22, d.y));
  }
  gl_FragColor = vec4(c, 1.0);
}`;

export function initSkyUniforms() {
  uni('uSunDir', new THREE.Vector3(0, 1, 0)); uni('uMoonDir', new THREE.Vector3(0, 1, 0));
  uni('uSunE', new THREE.Vector3()); uni('uMoonE', new THREE.Vector3()); uni('uSkyFill', new THREE.Vector3());
  uni('uKeyDir', new THREE.Vector3(0, 1, 0)); uni('uKeyColor', new THREE.Vector3(1, 1, 1)); uni('uSkyAmb', new THREE.Vector3(0.3, 0.4, 0.5));
  uni('uAlaca', 0); uni('uAyYuz', new THREE.Vector3()); uni('uYildiz', 0.5); uni('uAyParlak', 1);
  uni('uSimsek', new THREE.Vector4(0, 0.3, -1, 0)); uni('uCak', 0); uni('uTurb', 2); uni('uCloud', 0.4); uni('uCloudDark', 0); uni('uTime', 0); uni('uNight', 0); uni('uYesil', 0);
  uni('uCloudWind', new THREE.Vector2(0.004, 0.002)); uni('uNoiseTex', null); uni('uFrame', 0); uni('uKalite', 0);
  initBulutUniforms(); initYildizUniforms(); uni('uHavaTex', null); uni('uInvProj', new THREE.Matrix4()); uni('uCamWorld', new THREE.Matrix4());
}
const SKY_UNIS = ['uSaman', 'uYildizK', 'uGalK', 'uGalM', 'uAlaca', 'uAyYuz', 'uYildiz', 'uAyParlak', 'uKubbe', 'uKubbeKay', 'uFrame', 'uKalite', 'uSunDir', 'uMoonDir', 'uSunE', 'uMoonE', 'uSkyFill', 'uKeyDir', 'uKeyColor', 'uSkyAmb', 'uTurb', 'uCloud', 'uCloudDark', 'uTime', 'uNight', 'uCloudWind', 'uNoiseTex'];

export function createSky(renderer) {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
  const mat = new THREE.ShaderMaterial({
    uniforms: pick(...SKY_UNIS, 'uInvProj', 'uCamWorld', 'uSimsek'), vertexShader: SKY_VERT, fragmentShader: SKY_FRAG,
    depthWrite: false, depthTest: true,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false; mesh.renderOrder = 900;

  const half = renderer.capabilities.isWebGL2 && (renderer.extensions.has('EXT_color_buffer_half_float') || renderer.extensions.has('EXT_color_buffer_float'));
  const envRT = new THREE.WebGLRenderTarget(256, 128, {
    type: half ? THREE.HalfFloatType : THREE.UnsignedByteType, format: THREE.RGBAFormat,
    minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false,
    wrapS: THREE.RepeatWrapping, wrapT: THREE.ClampToEdgeWrapping,
  });
  envRT.texture.mapping = THREE.EquirectangularReflectionMapping;
  const envMat = new THREE.ShaderMaterial({ uniforms: pick(...SKY_UNIS), vertexShader: FS_VERT, fragmentShader: ENV_FRAG(true), depthTest: false, depthWrite: false });
  // pusun ve sisin rengi: bulutsuz göğün küçük haritası (bulutlu haritadan okunsaydı uzaktaki pusta bulutların kaba izleri belirirdi)
  const havaRT = new THREE.WebGLRenderTarget(128, 64, { type: envRT.texture.type, format: THREE.RGBAFormat, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false, wrapS: THREE.RepeatWrapping, wrapT: THREE.ClampToEdgeWrapping }), havaMat = new THREE.ShaderMaterial({ uniforms: pick(...SKY_UNIS), vertexShader: FS_VERT, fragmentShader: ENV_FRAG(false), depthTest: false, depthWrite: false }); U.uHavaTex.value = havaRT.texture;
  const pmrem = new THREE.PMREMGenerator(renderer);
  let pm = null;
  return {
    mesh, envRT,
    renderEnv(pass) { pass.render(renderer, envMat, envRT); pass.render(renderer, havaMat, havaRT); },
    // ortam ışığı (IBL) haritasını yeniden süz: ışık koşulu değişince çağrılır
    refreshIBL(scene) {
      const next = pmrem.fromEquirectangular(envRT.texture);
      scene.environment = next.texture;
      if (pm) pm.dispose();
      pm = next;
    },
  };
}

// ---- JS tarafı: ışık durumu (gölgelendiricideki formüllerin eşi) ----
function airmassJS(c) { c = Math.min(Math.max(c, 0), 1); return 1 / (c + 0.50572 * Math.pow(6.07995 + Math.asin(c) * 57.29578, -1.6364)); }
const BRJ = [5.8e-6, 13.5e-6, 33.1e-6], OZ = [0.0098, 0.0280, 0.0013];
function extJS(c, turb, k, out) { const m = airmassJS(c) * k, bM = 2.1e-5 * turb; for (let i = 0; i < 3; i++) out[i] = Math.exp(-(BRJ[i] * 8400 + bM * 1250) * m); return out; }
function atmJS(vy, cs, sdy, sunE, turb, out) {
  const tM = 2.1e-5 * turb * 1250, m = airmassJS(vy), am = airmassJS(Math.max(sdy, 0.035)), q = Math.sqrt(Math.min(Math.max(vy, 0), 1)), mR = am * (0.55 - 0.48 * q), mM = am * (0.58 - 0.12 * q);
  const pR = 0.0596831 * (1 + cs * cs);
  const hg = (g) => (1 - g * g) / (12.566371 * Math.pow(1 + g * g - 2 * g * cs, 1.5));
  const pM = 0.80 * hg(0.72) + 0.20 * hg(0.95), ms = [0.0028, 0.0062, 0.0135], sc = [0.84, 1.0, 1.12];
  for (let i = 0; i < 3; i++) {
    const tR = BRJ[i] * 8400, tau0 = tR + tM, ext = Math.exp(-tau0 * m), oz = OZ[i] * am * 0.85, T1 = Math.exp(-tau0 * mR - oz), T2 = Math.exp(-tau0 * mM - oz);
    out[i] = sunE[i] * (1 - ext) * ((T1 * tR * pR + T2 * tM * pM) / tau0 * sc[i] + T1 * ms[i]) * 1.55;
  }
  return out;
}
const _t = [0, 0, 0], _a = [0, 0, 0], _b = [0, 0, 0];
const lum = (c) => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];

// env: { sunAz, sunEl (derece), turb, cloud, dark } -> uniform'ları ve L (ışık özeti) günceller
export function updateLighting(env, L) {
  const el = env.sunEl * DEG, az = env.sunAz * DEG;
  const sd = U.uSunDir.value.set(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el));
  // ay: canlı kipte gerçek yeri (env.ayAz, env.ayEl) ve aydınlığı (env.ayIsik); yoksa güneşin karşısında dolunay
  const maz = env.ayAz !== undefined ? env.ayAz * DEG : az + 2.6;
  const night = 1 - smoothstep(-0.22, -0.04, sd.y);
  const mel = env.ayEl !== undefined ? env.ayEl * DEG : (34 + 8 * Math.sin(az)) * DEG, ayI = env.ayIsik !== undefined ? env.ayIsik : 1;
  const md = U.uMoonDir.value.set(Math.sin(maz) * Math.cos(mel), Math.sin(mel), -Math.cos(maz) * Math.cos(mel));
  const skyFade = smoothstep(-0.13, 0.02, sd.y), keyFade = smoothstep(-0.055, 0.05, sd.y);
  const sunE = [22 * skyFade, 21.3 * skyFade, 20.2 * skyFade];
  U.uSunE.value.set(sunE[0], sunE[1], sunE[2]);
  const ayUst = smoothstep(-0.01, 0.05, md.y), moonK = 0.055 * night * ayI * ayUst;
  const moonE = [0.72 * moonK, 0.84 * moonK, 1.0 * moonK];
  U.uMoonE.value.set(moonE[0], moonE[1], moonE[2]);
  const tw = smoothstep(-0.26, -0.02, sd.y) * (1 - smoothstep(-0.02, 0.22, sd.y));
  U.uSkyFill.value.set(0.0135 * tw + 0.0005 * night, 0.0255 * tw + 0.0009 * night, 0.0530 * tw + 0.0021 * night);
  U.uAlaca.value = env.sunEl > 3 ? 0 : 0.20 * Math.pow(10, Math.min(env.sunEl, 0) * 0.112) * (1 - smoothstep(0, 3, env.sunEl)) * (1 - 0.85 * smoothstep(0.5, 0.95, env.cloud));
  U.uTurb.value = env.turb; U.uCloud.value = env.cloud; U.uCloudDark.value = env.dark; U.uNight.value = night;
  const sunVis = 1 - 0.92 * Math.pow(env.cloud, 2.2) - 0.05 * env.dark;
  let key;
  if (sd.y > -0.055) {
    extJS(Math.max(sd.y, 0.035), env.turb, 1, _t);
    key = [22 * keyFade * _t[0] * sunVis, 21.3 * keyFade * _t[1] * sunVis, 20.2 * keyFade * _t[2] * sunVis];
    U.uKeyDir.value.copy(sd); if (U.uKeyDir.value.y < 0.03) { U.uKeyDir.value.y = 0.03; U.uKeyDir.value.normalize(); }
  } else {
    extJS(md.y, env.turb, 1, _t);
    key = [moonE[0] * _t[0] * sunVis, moonE[1] * _t[1] * sunVis, moonE[2] * _t[2] * sunVis];
    if (md.y > 0.03) U.uKeyDir.value.copy(md); else U.uKeyDir.value.set(0.30, 0.90, 0.32).normalize();      // aysız gece: yön önemsiz, ışık yıldızlardan
  }
  U.uKeyColor.value.set(key[0], key[1], key[2]);
  // ortalama gök parlaklığı (ortam ışığı)
  atmJS(0.85, 0.2, sd.y, sunE, env.turb, _a); atmJS(0.18, 0.1, sd.y, sunE, env.turb, _b);
  const amb = [0, 0, 0], fill = U.uSkyFill.value;
  const f = [fill.x, fill.y, fill.z];
  if (night > 0.01) { atmJS(0.6, 0.2, md.y, moonE, env.turb, _t); }
  for (let i = 0; i < 3; i++) {
    let a = 0.5 * _a[i] + 0.5 * _b[i] + f[i] * 1.6 + (night > 0.01 ? _t[i] * 0.30 : 0);
    const cloudCol = key[i] * 0.10 + a * 0.75;
    a = lerp(a, cloudCol, Math.min(1, env.cloud * 0.8)) * (1 - 0.35 * env.dark);
    amb[i] = a;
  }
  // kapalı havada gök ışığı bulutlardan süzülür: mavi değil, gri
  { const g = lum(amb), k = 0.92 * smoothstep(0.45, 0.95, env.cloud) * (1 - night), t = [0.97, 1.0, 1.05]; for (let i = 0; i < 3; i++) amb[i] = lerp(amb[i], g * t[i], k); }
  // güneş alçakken gölgeler mora kaçar; gözün beyaz dengesi bunu bir ölçüde giderir
  { const g = lum(amb), k = 0.34 * smoothstep(0.30, 0.02, sd.y) * smoothstep(-0.20, -0.02, sd.y); for (let i = 0; i < 3; i++) amb[i] = lerp(amb[i], g, k); }
  U.uSkyAmb.value.set(amb[0], amb[1], amb[2]);
  L.night = night; L.sunVis = sunVis;
  L.keyLum = lum(key); L.ambLum = lum(amb);
  // Pozlama. Gündüz ortalama parlaklık sabit tutulur; güneş battıkça görüntü de kararır (göz ve kamera geceyi gündüz gibi göstermez):
  // ufukta 0,9, 4° altta 0,34, 8° altta 0,14, gecede 0,10. Ay parlaksa aynı pozda yelken ve su seçilir, gök koyu kalır.
  const y = sd.y, T = y > 0.10 ? 1 : y > 0 ? lerp(0.86, 1, y / 0.10) : y > -0.07 ? lerp(0.34, 0.86, smoothstep(-0.07, 0.0, y)) : y > -0.14 ? lerp(0.13, 0.34, smoothstep(-0.14, -0.07, y)) : lerp(0.10, 0.13, smoothstep(-0.24, -0.14, y));
  L.exposure = Math.min(lerp(14, 8, night), Math.max(0.08, T / (L.keyLum * 0.27 + L.ambLum * 1.5 + 1e-4))) * (1 - 0.42 * env.dark * (1 - night));
  { const k = 1.12 / (Math.max(L.exposure, 0.5) * 1.75); U.uAyYuz.value.set(k, k, k); U.uYildiz.value = (1 - 0.55 * ayI * ayUst) * (1 - env.cloud * 0.5); U.uAyParlak.value = ayI; }
  return L;
}

// Işık ölçer: video kamerası gibi, kameranın baktığı yöndeki gök ve denizin ortalama parlaklığı. Güneşe dönünce pozlama kısılır:
// güneşin çevresi bembeyaz yanmaz, gün batımının rengi görünür.
export function meterView(cam) {
  const m = cam.matrixWorld.elements, th = Math.tan(cam.fov * DEG / 2) * 0.85, asp = cam.aspect, sd = U.uSunDir.value, E = U.uSunE.value, A = U.uSkyAmb.value;
  const sE = [E.x, E.y, E.z], amb = 0.2126 * A.x + 0.7152 * A.y + 0.0722 * A.z, cl = smoothstep(0.62, 0.95, U.uCloud.value), turb = U.uTurb.value; let s = 0, w = 0;
  for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) {
    const x = i * 0.5 * th * asp, y = j * 0.5 * th, dx = m[0] * x + m[4] * y - m[8], dy = m[1] * x + m[5] * y - m[9], dz = m[2] * x + m[6] * y - m[10], l = 1 / Math.hypot(dx, dy, dz);
    const vy = Math.abs(dy * l), cs = (dx * sd.x + dz * sd.z) * l + vy * sd.y, g = 1 / (1 + 0.35 * (i * i + j * j));
    let v = lerp(lum(atmJS(Math.max(vy, 0.03), cs, sd.y, sE, turb, _a)), amb, cl); v = Math.min(v, amb * 16);
    if (dy < 0) v = v * (0.03 + 0.62 * Math.pow(1 - vy, 5)) + amb * 0.04;
    s += v * g; w += g;
  }
  return s / w;
}
