// Gökyüzü: atmosfer saçılması (Rayleigh + Mie), prosedürel bulutlar, güneş, ay, yıldızlar.
// Aynı fonksiyon hem arka planı hem de yansıma / ortam ışığı (IBL) haritasını üretir.
import { THREE, U, uni, pick, FS_VERT, smoothstep, lerp, DEG } from './lib.js';

export const SKY_GLSL = /* glsl */`
uniform vec3 uSunDir, uMoonDir, uSunE, uMoonE, uSkyFill, uKeyDir, uKeyColor, uSkyAmb;
uniform float uTurb, uCloud, uCloudDark, uTime, uNight;
uniform vec2 uCloudWind;
uniform sampler2D uNoiseTex;
const float PI = 3.14159265;
const vec3 BR = vec3(5.8e-6, 13.5e-6, 33.1e-6);

float airmass(float c) { c = clamp(c, 0.0, 1.0); return 1.0 / (c + 0.50572 * pow(6.07995 + asin(c) * 57.29578, -1.6364)); }
float hgPhase(float c, float g) { float g2 = g * g; return (1.0 - g2) / (12.566371 * pow(1.0 + g2 - 2.0 * g * c, 1.5)); }

vec3 atmosphere(vec3 v, vec3 sd, vec3 sunE) {
  vec3 tR = BR * 8400.0; float tM = 2.1e-5 * uTurb * 1250.0;      // başucu optik derinlikleri
  vec3 tau0 = tR + tM;
  vec3 ext = exp(-tau0 * airmass(v.y));
  float cs = dot(v, sd);
  float pR = 0.0596831 * (1.0 + cs * cs);
  float pM = 0.7 * hgPhase(cs, 0.76) + 0.3 * hgPhase(cs, 0.93);
  vec3 scat = (tR * pR + tM * pM) / tau0;
  // güneş ışığının saçılma noktasına kadar kat ettiği hava: başucuna bakarken daha az (gün batımında tepe mavi kalır)
  vec3 Ts = exp(-tau0 * airmass(max(sd.y, 0.035)) * mix(0.55, 0.07, sqrt(clamp(v.y, 0.0, 1.0))));
  vec3 L = sunE * Ts * (1.0 - ext) * (scat * vec3(0.92, 1.0, 1.12) + vec3(0.0028, 0.0062, 0.0135));
  return L * 1.55;
}

float cloudField(vec2 uv) {
  return texture(uNoiseTex, uv * 0.11).r * 0.56 + texture(uNoiseTex, uv * 0.29 + 0.31).g * 0.27 + texture(uNoiseTex, uv * 0.77 + 0.17).a * 0.17;
}

vec3 starField(vec3 v) {
  vec3 p = v * 170.0, ip = floor(p), fp = fract(p) - 0.5;
  float h = fract(sin(dot(ip, vec3(127.1, 311.7, 74.7))) * 43758.5453);
  vec3 off = vec3(fract(h * 17.0), fract(h * 31.0), fract(h * 57.0)) - 0.5;
  float d = length(fp - off * 0.6);
  float tw = 0.75 + 0.25 * sin(uTime * (2.0 + h * 40.0) + h * 100.0);
  return vec3(1.0, 0.95, 0.88 + 0.12 * fract(h * 91.0)) * step(0.9905, h) * smoothstep(0.11, 0.0, d) * tw * (0.25 + 1.7 * fract(h * 211.0));
}

// discs: 1 ise güneş ve ay diski çizilir (arka plan), 0 ise çizilmez (yansıma haritası)
vec3 skyColor(vec3 dir, float discs) {
  vec3 v = normalize(vec3(dir.x, max(dir.y, 0.0), dir.z));
  vec3 L = atmosphere(v, uSunDir, uSunE);
  L += uSkyFill * (1.0 + 1.6 * pow(1.0 - v.y, 3.0));
  vec3 ext = exp(-(BR * 8400.0 + 2.1e-5 * uTurb * 1250.0) * airmass(v.y));
  if (uNight > 0.01) {
    L += atmosphere(v, uMoonDir, uMoonE);
    L += starField(v) * uNight * ext * 0.5;
  }
  float covT = mix(0.80, 0.30, uCloud);
  vec4 cl = vec4(0.0);
  if (v.y > 0.012) {
    vec2 uv = v.xz / (v.y + 0.09) + uCloudWind * uTime;
    float n = cloudField(uv);
    float d = smoothstep(covT, covT + 0.22, n);
    // ince yüksek bulutlar
    float ci = texture(uNoiseTex, v.xz / (v.y + 0.3) * 0.045 + uCloudWind * uTime * 0.2 + 0.5).g;
    float cirrus = smoothstep(0.52, 0.85, ci) * 0.22 * (1.0 - uCloud * 0.5);
    if (d > 0.002) {
      vec2 ld = normalize(uKeyDir.xz + vec2(1e-4)) * 0.33 * (1.0 - abs(uKeyDir.y) * 0.5);
      float n2 = cloudField(uv + ld);
      float sh = exp(-3.4 * smoothstep(covT - 0.08, covT + 0.30, n2));
      float cs = dot(v, uKeyDir);
      vec3 lit = uKeyColor * (0.055 + 0.115 * sh + hgPhase(cs, 0.6) * 0.30 * sh) * (1.0 - 0.65 * uCloudDark);
      vec3 amb = uSkyAmb * (0.5 + 0.5 * (1.0 - d)) * (1.0 - 0.45 * uCloudDark);
      cl = vec4(lit + amb, d);
    }
    vec3 cirCol = uKeyColor * 0.10 + uSkyAmb * 0.7;
    cl.rgb = mix(cirCol, cl.rgb, cl.a / max(cl.a + cirrus * (1.0 - cl.a), 1e-4));
    cl.a = cl.a + cirrus * (1.0 - cl.a);
    float aer = exp(-0.055 / (v.y + 0.025));
    cl.rgb = mix(L, cl.rgb, aer);
    cl.a *= smoothstep(0.012, 0.10, v.y);
  }
  if (discs > 0.5) {
    float cs = dot(normalize(dir), uSunDir);
    float disc = smoothstep(0.999978, 0.999988, cs);
    L += uSunE * ext * disc * 900.0 * pow(1.0 - cl.a, 3.0);
    L += uSunE * ext * pow(max(cs, 0.0), 900.0) * 1.2 * (1.0 - cl.a * 0.7);
    float cm = dot(normalize(dir), uMoonDir);
    float md = smoothstep(0.99995, 0.99997, cm);
    float mar = 0.75 + 0.25 * texture(uNoiseTex, dir.xy * 9.0).g;
    L += uMoonE * md * 420.0 * mar * (1.0 - cl.a) + uMoonE * pow(max(cm, 0.0), 400.0) * 4.0;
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
varying vec3 vDir;
void main() {
  vec3 c = skyColor(normalize(vDir), 1.0);
  gl_FragColor = vec4(min(c, vec3(6000.0)), 0.0);
}`;

const ENV_FRAG = SKY_GLSL + /* glsl */`
varying vec2 vUv;
void main() {
  float phi = (vUv.x - 0.5) * 6.2831853, th = (vUv.y - 0.5) * PI;
  vec3 d = vec3(cos(phi) * cos(th), sin(th), sin(phi) * cos(th));
  vec3 c = skyColor(d, 0.0);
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
  uni('uTurb', 2); uni('uCloud', 0.4); uni('uCloudDark', 0); uni('uTime', 0); uni('uNight', 0);
  uni('uCloudWind', new THREE.Vector2(0.004, 0.002)); uni('uNoiseTex', null);
  uni('uInvProj', new THREE.Matrix4()); uni('uCamWorld', new THREE.Matrix4());
}
const SKY_UNIS = ['uSunDir', 'uMoonDir', 'uSunE', 'uMoonE', 'uSkyFill', 'uKeyDir', 'uKeyColor', 'uSkyAmb', 'uTurb', 'uCloud', 'uCloudDark', 'uTime', 'uNight', 'uCloudWind', 'uNoiseTex'];

export function createSky(renderer) {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
  const mat = new THREE.ShaderMaterial({
    uniforms: pick(...SKY_UNIS, 'uInvProj', 'uCamWorld'), vertexShader: SKY_VERT, fragmentShader: SKY_FRAG,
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
  const envMat = new THREE.ShaderMaterial({ uniforms: pick(...SKY_UNIS), vertexShader: FS_VERT, fragmentShader: ENV_FRAG, depthTest: false, depthWrite: false });
  const pmrem = new THREE.PMREMGenerator(renderer);
  let pm = null;
  return {
    mesh, envRT,
    renderEnv(pass) { pass.render(renderer, envMat, envRT); },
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
const BRJ = [5.8e-6, 13.5e-6, 33.1e-6];
function extJS(c, turb, k, out) { const m = airmassJS(c) * k, bM = 2.1e-5 * turb; for (let i = 0; i < 3; i++) out[i] = Math.exp(-(BRJ[i] * 8400 + bM * 1250) * m); return out; }
function atmJS(vy, cs, sdy, sunE, turb, out) {
  const tM = 2.1e-5 * turb * 1250, m = airmassJS(vy), mS = airmassJS(Math.max(sdy, 0.035)) * (0.55 + (0.07 - 0.55) * Math.sqrt(Math.min(Math.max(vy, 0), 1)));
  const pR = 0.0596831 * (1 + cs * cs);
  const hg = (g) => (1 - g * g) / (12.566371 * Math.pow(1 + g * g - 2 * g * cs, 1.5));
  const pM = 0.7 * hg(0.76) + 0.3 * hg(0.93), ms = [0.0028, 0.0062, 0.0135], sc = [0.92, 1.0, 1.12];
  for (let i = 0; i < 3; i++) {
    const tR = BRJ[i] * 8400, tau0 = tR + tM, ext = Math.exp(-tau0 * m), Ts = Math.exp(-tau0 * mS);
    out[i] = sunE[i] * Ts * (1 - ext) * ((tR * pR + tM * pM) / tau0 * sc[i] + ms[i]) * 1.55;
  }
  return out;
}
const _t = [0, 0, 0], _a = [0, 0, 0], _b = [0, 0, 0];
const lum = (c) => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];

// env: { sunAz, sunEl (derece), turb, cloud, dark } -> uniform'ları ve L (ışık özeti) günceller
export function updateLighting(env, L) {
  const el = env.sunEl * DEG, az = env.sunAz * DEG;
  const sd = U.uSunDir.value.set(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el));
  const maz = az + 2.6;
  const night = 1 - smoothstep(-0.22, -0.04, sd.y);
  const mel = (34 + 8 * Math.sin(az)) * DEG;
  const md = U.uMoonDir.value.set(Math.sin(maz) * Math.cos(mel), Math.sin(mel), -Math.cos(maz) * Math.cos(mel));
  const skyFade = smoothstep(-0.13, 0.02, sd.y), keyFade = smoothstep(-0.055, 0.05, sd.y);
  const sunE = [22 * skyFade, 21.3 * skyFade, 20.2 * skyFade];
  U.uSunE.value.set(sunE[0], sunE[1], sunE[2]);
  const moonK = 0.055 * night;
  const moonE = [0.72 * moonK, 0.84 * moonK, 1.0 * moonK];
  U.uMoonE.value.set(moonE[0], moonE[1], moonE[2]);
  const tw = smoothstep(-0.26, -0.02, sd.y) * (1 - smoothstep(-0.02, 0.22, sd.y));
  U.uSkyFill.value.set(0.010 * tw + 0.0005 * night, 0.024 * tw + 0.0009 * night, 0.062 * tw + 0.0021 * night);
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
    U.uKeyDir.value.copy(md);
  }
  U.uKeyColor.value.set(key[0], key[1], key[2]);
  // ortalama gök parlaklığı (ortam ışığı)
  atmJS(0.85, 0.2, sd.y, sunE, env.turb, _a); atmJS(0.18, 0.1, sd.y, sunE, env.turb, _b);
  const amb = [0, 0, 0], fill = U.uSkyFill.value;
  const f = [fill.x, fill.y, fill.z];
  if (night > 0.01) { atmJS(0.6, 0.2, md.y, moonE, env.turb, _t); }
  for (let i = 0; i < 3; i++) {
    let a = 0.5 * _a[i] + 0.5 * _b[i] + f[i] * 1.6 + (night > 0.01 ? _t[i] : 0);
    const cloudCol = key[i] * 0.10 + a * 0.75;
    a = lerp(a, cloudCol, Math.min(1, env.cloud * 0.8)) * (1 - 0.35 * env.dark);
    amb[i] = a;
  }
  U.uSkyAmb.value.set(amb[0], amb[1], amb[2]);
  L.night = night; L.sunVis = sunVis;
  L.keyLum = lum(key); L.ambLum = lum(amb);
  L.exposure = Math.min(14, Math.max(0.08, 1.0 / (L.keyLum * 0.27 + L.ambLum * 1.5 + 1e-4))) * (1 - 0.42 * env.dark * (1 - night));
  return L;
}
