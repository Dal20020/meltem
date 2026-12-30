// Görüntü hattı: HDR sahne -> hacimsel sis ve atmosfer -> zamansal yeniden oluşturma (düşük çözünürlükte
// çiz, kareler arası biriktirerek tam çözünürlüğe çıkar) -> bloom -> ton eşleme ve keskinleştirme.
import { THREE, U, uni, pick, FSPass, FS_VERT, halton } from './lib.js';
import { RT_GLSL, RT_UNIS } from './rt.js';

const LIT_FRAG = `precision highp sampler3D;\n` + RT_GLSL + /* glsl */`
uniform sampler2D uScene, uDepth, uEnvTex; uniform sampler3D uNoise3D;
uniform mat4 uInvViewProjJ;
uniform vec3 uCamPos, uKeyDir, uKeyColor, uSkyAmb, uFogWind, uBeamDir, uBeamCol;
uniform vec4 uFog, uFog2, uBeam; uniform vec2 uFogOrg;
uniform float uTime, uVolSteps, uNight;
uniform vec4 uPLPos[6]; uniform vec3 uPLCol[6];
varying vec2 vUv;
const float PI = 3.14159265;

vec2 equirectUV(vec3 d) { return vec2(atan(d.z, d.x) * 0.15915494 + 0.5, asin(clamp(d.y, -1.0, 1.0)) * 0.31830989 + 0.5); }
float hg(float c, float g) { float g2 = g * g; return (1.0 - g2) / (12.566371 * pow(1.0 + g2 - 2.0 * g * c, 1.5)); }
// üstel yükseklik sisinde ışın boyunca yoğunluk integrali
float expInt(float y0, float dy, float t, float H) {
  float a = dy / H, e0 = exp(-max(y0, 0.0) / H);
  if (abs(a) < 1e-5) return e0 * t;
  return (e0 - exp(-max(y0 + dy * t, 0.0) / H)) / a;
}
float fogBank(vec3 q) {
  float hf = exp(-max(q.y, 0.0) / uFog.w);
  vec3 u = vec3(q.x + uFogOrg.x, q.y * 2.6, q.z + uFogOrg.y) * uFog2.z + uFogWind * uTime;
  float n = texture(uNoise3D, u).r * 0.7 + texture(uNoise3D, u * 2.9 + 0.37).r * 0.3;
  return uFog.z * hf * mix(1.0, smoothstep(uFog2.y, uFog2.y + 0.30, n) * 1.9, uFog2.x);
}
void clipHalf(float e0, float en, inout float t0, inout float t1) {
  if (en > 1e-6) t0 = max(t0, -e0 / en);
  else if (en < -1e-6) t1 = min(t1, -e0 / en);
  else if (e0 < 0.0) t1 = -1.0;
}
// görüş ışınının, üçgenin gölge prizması içinde kalan aralığı
vec2 shadowSpan(vec3 ro, vec3 rd, vec3 a, vec3 b, vec3 c, vec3 L, float tMax) {
  float t0 = 0.0, t1 = tMax;
  vec3 nt = cross(b - a, c - a); if (dot(nt, L) < 0.0) nt = -nt;
  clipHalf(-dot(nt, ro - a), -dot(nt, rd), t0, t1);
  vec3 n = cross(b - a, L); if (dot(n, c - a) < 0.0) n = -n; clipHalf(dot(n, ro - a), dot(n, rd), t0, t1);
  n = cross(c - b, L); if (dot(n, a - b) < 0.0) n = -n; clipHalf(dot(n, ro - b), dot(n, rd), t0, t1);
  n = cross(a - c, L); if (dot(n, b - c) < 0.0) n = -n; clipHalf(dot(n, ro - c), dot(n, rd), t0, t1);
  return vec2(t0, max(t1, t0));
}
vec3 beamGlow(vec3 ro, vec3 rd, float tS, vec3 P0, vec3 B, float dens) {
  vec3 w0 = ro - P0;
  float b = dot(rd, B), d = dot(rd, w0), e = dot(B, w0), den = max(1.0 - b * b, 2e-3);
  float t = clamp((b * e - d) / den, 0.0, tS);
  float s = dot(w0 + rd * t, B);
  if (s < 3.0) return vec3(0.0);
  vec3 c = w0 + rd * t - B * s;
  float r = 0.5 + s * 0.009;
  float g = exp(-dot(c, c) / (2.0 * r * r)) * 2.5066 * r / sqrt(den);
  return uBeamCol * dens * g / (s * s) * exp(-dens * (s + t) * 0.6);
}

void main() {
  vec4 sc = texture(uScene, vUv);
  float d = texture(uDepth, vUv).r;
  vec4 w4 = uInvViewProjJ * vec4(vUv * 2.0 - 1.0, d * 2.0 - 1.0, 1.0);
  vec3 rd = w4.xyz / w4.w - uCamPos;
  float tS = length(rd); rd /= tS;
  if (d >= 0.999999) tS = 60000.0;

  float cs = dot(rd, uKeyDir);
  vec3 src = uKeyColor * (0.62 * hg(cs, 0.74) + 0.38 * hg(cs, -0.1)) + uSkyAmb;
  vec3 hazeSrc = texture(uEnvTex, equirectUV(normalize(vec3(rd.x, 0.04, rd.z)))).rgb;
  float covAvg = 1.0 - uFog2.x * 0.5;
  vec3 ins = vec3(0.0); float T = 1.0;
  float tV = min(tS, 420.0);

  if (uFog2.w > 0.5 && uFog.z > 1e-6) {
    float jit = rtNoise(gl_FragCoord.xy + uFrame * 7.31);
    int n = int(uVolSteps);
    float fn = float(n);
    for (int i = 0; i < 16; i++) {
      if (i >= n) break;
      float f = (float(i) + jit) / fn;
      float t = tV * f * f, dt = tV * 2.0 * f / fn;
      float dens = fogBank(uCamPos + rd * t);
      float a = 1.0 - exp(-dens * dt);
      ins += T * a * src; T *= 1.0 - a;
    }
    // yelkenlerin sis içindeki gölge hüzmeleri (ışın izlemeli, analitik)
    if (uRTOn > 0.5 && uKeyDir.y > 0.02) {
      vec3 oc = uBoatSphere.xyz - uKeyDir * 30.0 - uCamPos; float tca = dot(oc, rd);
      if (dot(oc, oc) - tca * tca < 48.0 * 48.0) {
        float lost = 0.0;
        for (int i = 0; i < 4; i++) {
          if ((i < 2 && uSailUp.x < 0.5) || (i >= 2 && uSailUp.y < 0.5)) continue;
          vec2 sp = shadowSpan(uCamPos, rd, uTri[3 * i], uTri[3 * i + 1], uTri[3 * i + 2], uKeyDir, tV);
          if (sp.y > sp.x) { float tm = 0.5 * (sp.x + sp.y); lost += fogBank(uCamPos + rd * tm) * (sp.y - sp.x) * exp(-uFog.z * covAvg * tm * 0.5); }
        }
        ins -= min(lost * (1.0 - uSailTrans), 0.85) * uKeyColor * (0.62 * hg(cs, 0.74) + 0.38 * hg(cs, -0.1)) * T;
        ins = max(ins, vec3(0.0));
      }
    }
    float tauFar = uFog.z * covAvg * (expInt(uCamPos.y, rd.y, tS, uFog.w) - expInt(uCamPos.y, rd.y, tV, uFog.w));
    float aF = 1.0 - exp(-max(tauFar, 0.0));
    ins += T * aF * mix(src, hazeSrc, 0.5); T *= 1.0 - aF;
  } else {
    float tau = uFog.z * covAvg * expInt(uCamPos.y, rd.y, tS, uFog.w);
    float aF = 1.0 - exp(-tau);
    ins = aF * mix(src, hazeSrc, 0.5); T = 1.0 - aF;
  }
  // atmosfer pusu (hava perspektifi)
  float aH = 1.0 - exp(-uFog.x * expInt(uCamPos.y, rd.y, tS, uFog.y));
  ins = ins * (1.0 - aH * 0.5) + hazeSrc * aH * mix(1.0, T, 0.5);
  T *= 1.0 - aH;

  // yerel ışıkların sis içindeki halesi ve fener hüzmesi
  if (uNight > 0.02 || uBeam.w > 0.5) {
    for (int i = 0; i < 6; i++) {
      vec4 pl = uPLPos[i];
      if (pl.w <= 0.0) continue;
      vec3 lp = pl.xyz - uCamPos; float tc = dot(lp, rd);
      float hh = sqrt(max(dot(lp, lp) - tc * tc, 0.02));
      float dl = uFog.x * exp(-max(pl.y, 0.0) / uFog.y) + uFog.z * covAvg * exp(-max(pl.y, 0.0) / uFog.w);
      ins += uPLCol[i] * dl * (atan((tS - tc) / hh) + atan(tc / hh)) / hh * 0.0796 * exp(-dl * max(tc, 0.0));
    }
    if (uBeam.w > 0.5) {
      float dl = uFog.x * 0.9 + uFog.z * covAvg * exp(-uBeam.y / uFog.w) + 2e-5;
      ins += beamGlow(uCamPos, rd, tS, uBeam.xyz, uBeamDir, dl) + beamGlow(uCamPos, rd, tS, uBeam.xyz, -uBeamDir, dl);
    }
  }
  gl_FragColor = vec4(sc.rgb * T + ins, sc.a);
}`;

const TAA_FRAG = /* glsl */`
uniform sampler2D uLit, uDepth, uHist;
uniform vec2 uJitter, uLitTexel;
uniform mat4 uInvViewProjJ, uPrevViewProj, uBoatReproj;
uniform float uBlend, uReset, uPhoto;
varying vec2 vUv;
vec3 tm(vec3 c) { return c / (1.0 + max(c.r, max(c.g, c.b))); }
vec3 itm(vec3 c) { return c / max(1.0 - max(c.r, max(c.g, c.b)), 1e-4); }
void main() {
  vec2 t = vUv + uJitter;
  vec4 c4 = texture(uLit, t);
  vec3 cur = tm(c4.rgb);
  vec3 mn = cur, mx = cur, m1 = cur, m2 = cur * cur;
  for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
    if (i == 0 && j == 0) continue;
    vec3 s = tm(texture(uLit, t + vec2(float(i), float(j)) * uLitTexel).rgb);
    mn = min(mn, s); mx = max(mx, s); m1 += s; m2 += s * s;
  }
  vec3 mu = m1 / 9.0, sg = sqrt(max(m2 / 9.0 - mu * mu, vec3(0.0)));
  vec3 lo = max(mn, mu - 1.3 * sg), hi = min(mx, mu + 1.3 * sg);
  float d = texture(uDepth, t).r;
  vec4 wp = uInvViewProjJ * vec4(t * 2.0 - 1.0, d * 2.0 - 1.0, 1.0);
  wp /= wp.w;
  vec4 pw = c4.a > 0.75 ? uBoatReproj * vec4(wp.xyz, 1.0) : vec4(wp.xyz, 1.0);
  vec4 pc = uPrevViewProj * pw;
  vec2 puv = pc.xy / pc.w * 0.5 + 0.5;
  float blend = uBlend;
  if (c4.a > 0.25 && c4.a < 0.75) blend = max(blend, 0.2);
  vec3 o = cur;
  if (uReset < 0.5 && pc.w > 0.0 && puv.x > 0.0 && puv.x < 1.0 && puv.y > 0.0 && puv.y < 1.0) {
    vec3 hist = tm(texture(uHist, puv).rgb);
    if (uPhoto < 0.5) hist = clamp(hist, lo, hi);
    o = mix(hist, cur, blend);
  }
  gl_FragColor = vec4(itm(o), 1.0);
}`;

const COPY_FRAG = /* glsl */`
uniform sampler2D uLit; varying vec2 vUv;
void main() { gl_FragColor = vec4(texture(uLit, vUv).rgb, 1.0); }`;

const BLOOM_PRE = /* glsl */`
uniform sampler2D uSrc; uniform vec2 uTexel; uniform float uExposure;
varying vec2 vUv;
void main() {
  vec3 c = (texture(uSrc, vUv + uTexel * vec2(-0.5, -0.5)).rgb + texture(uSrc, vUv + uTexel * vec2(0.5, -0.5)).rgb
          + texture(uSrc, vUv + uTexel * vec2(-0.5, 0.5)).rgb + texture(uSrc, vUv + uTexel * vec2(0.5, 0.5)).rgb) * 0.25;
  c = min(c * uExposure, vec3(60.0));
  float l = max(c.r, max(c.g, c.b));
  float k = clamp((l - 1.45) / 1.6, 0.0, 1.0);
  gl_FragColor = vec4(c * k * k / max(uExposure, 1e-4), 1.0);
}`;
const BLOOM_DOWN = /* glsl */`
uniform sampler2D uSrc; uniform vec2 uTexel; varying vec2 vUv;
void main() {
  vec3 c = texture(uSrc, vUv).rgb * 4.0;
  c += texture(uSrc, vUv + uTexel * vec2(-1.0, -1.0)).rgb + texture(uSrc, vUv + uTexel * vec2(1.0, -1.0)).rgb;
  c += texture(uSrc, vUv + uTexel * vec2(-1.0, 1.0)).rgb + texture(uSrc, vUv + uTexel * vec2(1.0, 1.0)).rgb;
  gl_FragColor = vec4(c * 0.125, 1.0);
}`;
const BLOOM_UP = /* glsl */`
uniform sampler2D uSrc, uAdd; uniform vec2 uTexel; uniform float uSpread; varying vec2 vUv;
void main() {
  vec3 c = texture(uSrc, vUv + uTexel * vec2(-1.0, 0.0)).rgb + texture(uSrc, vUv + uTexel * vec2(1.0, 0.0)).rgb
         + texture(uSrc, vUv + uTexel * vec2(0.0, -1.0)).rgb + texture(uSrc, vUv + uTexel * vec2(0.0, 1.0)).rgb;
  c = c * 0.166667 + (texture(uSrc, vUv + uTexel * vec2(-0.7, -0.7)).rgb + texture(uSrc, vUv + uTexel * vec2(0.7, -0.7)).rgb
         + texture(uSrc, vUv + uTexel * vec2(-0.7, 0.7)).rgb + texture(uSrc, vUv + uTexel * vec2(0.7, 0.7)).rgb) * 0.083333;
  gl_FragColor = vec4(texture(uAdd, vUv).rgb + c * uSpread, 1.0);
}`;

const FINAL_FRAG = /* glsl */`
uniform sampler2D uSrc, uBloom; uniform vec2 uTexel; uniform float uExposure, uBloomK, uTime, uSharp, uVignette, uP3;
varying vec2 vUv;
vec3 fit(vec3 v) { vec3 a = v * (v + 0.0245786) - 0.000090537; vec3 b = v * (0.983729 * v + 0.4329510) + 0.238081; return a / b; }
void main() {
  vec3 c = texture(uSrc, vUv).rgb;
  vec3 nb = (texture(uSrc, vUv + vec2(uTexel.x, 0.0)).rgb + texture(uSrc, vUv - vec2(uTexel.x, 0.0)).rgb
           + texture(uSrc, vUv + vec2(0.0, uTexel.y)).rgb + texture(uSrc, vUv - vec2(0.0, uTexel.y)).rgb) * 0.25;
  c = max(c + clamp((c - nb) * uSharp, -0.35 * c, 0.6 * c), vec3(0.0));
  c += texture(uBloom, vUv).rgb * uBloomK;
  c *= uExposure / 0.6;
  // Film eğrisi. Kanal başına ACES (Hill) parlak renkleri beyaza soldurur: alçak güneşte gök ve sudaki parlama altın yerine
  // beyaz çıkar. Bu yüzden renk tonunu koruyan eşlemeyle karıştırılır: parlaklık aynı eğriden geçer, renk oranı korunur,
  // yalnız ekranın gösteremeyeceği kadar parlak renkler beyaza yaklaşır.
  vec3 a = mat3(0.59719, 0.07600, 0.02840, 0.35458, 0.90834, 0.13383, 0.04823, 0.01566, 0.83777) * c;
  a = fit(a);
  a = mat3(1.60475, -0.10208, -0.00327, -0.53108, 1.10813, -0.07276, -0.07367, -0.00605, 1.07602) * a;
  float li = max(dot(c, vec3(0.2126, 0.7152, 0.0722)), 1e-5), lo = fit(vec3(li)).g;
  vec3 hp = c * (lo / li);
  float mx = max(hp.r, max(hp.g, hp.b));
  if (mx > 1.0) hp = mix(hp, vec3(lo), clamp((mx - 1.0) / max(mx - lo, 1e-4), 0.0, 1.0));
  c = mix(a, hp, 0.55);
  // renk: film eğrisinin soldurduğu doygunluğu geri ver (doğrusal uzayda; kırpmadan önce)
  c = mix(vec3(dot(c, vec3(0.2126, 0.7152, 0.0722))), c, 1.14);
  // Geniş renk gamı: ekran Display P3 ise (iPhone) sRGB'ye sığmayan renkler kırpılmaz, ekranın gösterebildiği kadarıyla çizilir.
  // sRGB'ye sığan renkler iki ekranda da aynı görünür.
  if (uP3 > 0.5) c = mat3(0.8224621, 0.0331941, 0.0170827, 0.1775380, 0.9668058, 0.0723974, 0.0, 0.0, 0.9105199) * c;
  c = clamp(c, 0.0, 1.0);
  c = mix(c * 12.92, 1.055 * pow(c, vec3(0.41666)) - 0.055, step(0.0031308, c));
  // orta ton kontrastı (gölgeler ve parlaklar yerinde kalır)
  c = mix(c, c * c * (3.0 - 2.0 * c), 0.16);
  vec2 q = vUv - 0.5;
  c *= 1.0 - uVignette * pow(dot(q, q) * 2.2, 1.4);
  c += (fract(52.9829189 * fract(dot(gl_FragCoord.xy + mod(uTime, 10.0) * 61.0, vec2(0.06711056, 0.00583715)))) - 0.5) * (1.6 / 255.0);
  gl_FragColor = vec4(c, 1.0);
}`;

export function initPostUniforms() {
  uni('uInvViewProjJ', new THREE.Matrix4()); uni('uCamPos', new THREE.Vector3());
  uni('uFog', new THREE.Vector4(1e-4, 1200, 0, 12)); uni('uFog2', new THREE.Vector4(0.6, 0.35, 1 / 95, 1));
  uni('uFogWind', new THREE.Vector3(0.01, 0, 0.005)); uni('uFogOrg', new THREE.Vector2()); uni('uVolSteps', 8); uni('uNoise3D', null);
  uni('uBeam', new THREE.Vector4(0, 30, 0, 0)); uni('uBeamDir', new THREE.Vector3(1, 0, 0)); uni('uBeamCol', new THREE.Vector3(2.4e4, 2.2e4, 1.6e4));
  uni('uExposure', 0.3); uni('uP3', 0);
}

export function createPost(renderer) {
  const pass = new FSPass();
  const HF = THREE.HalfFloatType;
  const rt = (w, h, lin = true) => new THREE.WebGLRenderTarget(w, h, { type: HF, format: THREE.RGBAFormat, minFilter: lin ? THREE.LinearFilter : THREE.NearestFilter, magFilter: lin ? THREE.LinearFilter : THREE.NearestFilter, depthBuffer: false });
  let ow = 2, oh = 2, iw = 2, ih = 2;
  let sceneRT = null, litRT = null, histA = null, histB = null, bloom = [], bloomUp = [];
  let frame = 0, reset = 1, photoN = 0;
  const prevVP = new THREE.Matrix4(), curVP = new THREE.Matrix4(), unjProj = new THREE.Matrix4(), tmp = new THREE.Matrix4();
  const boatPrev = new THREE.Matrix4(), boatReproj = new THREE.Matrix4();
  const mk = (frag, uniforms) => new THREE.ShaderMaterial({ uniforms, vertexShader: FS_VERT, fragmentShader: frag, depthTest: false, depthWrite: false });

  const litMat = mk(LIT_FRAG, { uScene: { value: null }, uDepth: { value: null },
    ...pick('uEnvTex', 'uNoise3D', 'uInvViewProjJ', 'uCamPos', 'uKeyDir', 'uKeyColor', 'uSkyAmb', 'uFogWind', 'uFogOrg', 'uBeamDir', 'uBeamCol', 'uFog', 'uFog2', 'uBeam', 'uTime', 'uVolSteps', 'uNight', 'uPLPos', 'uPLCol', ...RT_UNIS) });
  const taaMat = mk(TAA_FRAG, { uLit: { value: null }, uDepth: { value: null }, uHist: { value: null }, uJitter: { value: new THREE.Vector2() }, uLitTexel: { value: new THREE.Vector2() },
    uInvViewProjJ: U.uInvViewProjJ, uPrevViewProj: { value: prevVP }, uBoatReproj: { value: boatReproj }, uBlend: { value: 0.1 }, uReset: { value: 1 }, uPhoto: { value: 0 } });
  const copyMat = mk(COPY_FRAG, { uLit: { value: null } });
  const preMat = mk(BLOOM_PRE, { uSrc: { value: null }, uTexel: { value: new THREE.Vector2() }, uExposure: U.uExposure });
  const downMat = mk(BLOOM_DOWN, { uSrc: { value: null }, uTexel: { value: new THREE.Vector2() } });
  const upMat = mk(BLOOM_UP, { uSrc: { value: null }, uAdd: { value: null }, uTexel: { value: new THREE.Vector2() }, uSpread: { value: 1 } });
  const finalMat = mk(FINAL_FRAG, { uSrc: { value: null }, uBloom: { value: null }, uTexel: { value: new THREE.Vector2() }, uExposure: U.uExposure, uBloomK: { value: 0.06 }, uTime: U.uTime, uSharp: { value: 0.70 }, uVignette: { value: 0.20 }, uP3: U.uP3 });

  const P = {
    pass, taa: true, bloomOn: true, bloomK: 0.06, photo: false,
    get frame() { return frame; }, get internal() { return [iw, ih]; }, get output() { return [ow, oh]; }, get photoSamples() { return photoN; },
    // çıktı çözünürlüğü (tuval) ve iç çizim ölçeği
    setSize(w, h, scale) {
      const niw = Math.max(64, Math.round(w * scale)), nih = Math.max(64, Math.round(h * scale));
      if (w !== ow || h !== oh) {
        ow = w; oh = h;
        for (const r of [histA, histB, ...bloom, ...bloomUp]) if (r) r.dispose();
        histA = rt(ow, oh); histB = rt(ow, oh);
        bloom = []; bloomUp = [];
        let bw = ow >> 1, bh = oh >> 1;
        for (let i = 0; i < 6 && bw > 8 && bh > 8; i++) { bloom.push(rt(bw, bh)); bloomUp.push(rt(bw, bh)); bw >>= 1; bh >>= 1; }
        reset = 1;
      }
      if (niw !== iw || nih !== ih || !sceneRT) {
        iw = niw; ih = nih;
        if (sceneRT) { sceneRT.depthTexture.dispose(); sceneRT.dispose(); litRT.dispose(); }
        const dt = new THREE.DepthTexture(iw, ih, THREE.UnsignedIntType);
        dt.minFilter = dt.magFilter = THREE.NearestFilter;
        sceneRT = new THREE.WebGLRenderTarget(iw, ih, { type: HF, format: THREE.RGBAFormat, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: true, depthTexture: dt, stencilBuffer: false });
        litRT = rt(iw, ih);
      }
    },
    resetHistory() { reset = 1; photoN = 0; },
    // görüntü başlangıcı (dx, dz) kadar kaydı: önceki karenin matrisleri yeni eksene taşınır, zamansal birikim bozulmaz
    shift(dx, dz) { tmp.makeTranslation(dx, 0, dz); prevVP.multiply(tmp); tmp.makeTranslation(-dx, 0, -dz); boatPrev.premultiply(tmp); },
    // kameraya alt-piksel kaydırma uygula ve bu karenin matrislerini hazırla
    begin(camera) {
      frame++;
      camera.aspect = iw / ih;
      camera.clearViewOffset(); camera.updateProjectionMatrix();
      unjProj.copy(camera.projectionMatrix);
      if (P.taa) {
        const n = P.photo ? 1024 : 16, i = (frame % n) + 1;
        camera.setViewOffset(iw, ih, halton(i, 2) - 0.5, halton(i, 3) - 0.5, iw, ih);
        camera.updateProjectionMatrix();
      }
      camera.updateMatrixWorld();
      const pj = camera.projectionMatrix.elements, pu = unjProj.elements;
      taaMat.uniforms.uJitter.value.set(-0.5 * (pj[8] - pu[8]), -0.5 * (pj[9] - pu[9]));
      tmp.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
      U.uInvViewProjJ.value.copy(tmp).invert();
      curVP.multiplyMatrices(unjProj, camera.matrixWorldInverse);
      U.uCamPos.value.copy(camera.position);
      U.uInvProj.value.copy(camera.projectionMatrixInverse); U.uCamWorld.value.copy(camera.matrixWorld);
      U.uFrame.value = P.taa ? frame % 64 : 0;
      return sceneRT;
    },
    render(scene, camera, boatMatrix) {
      renderer.setRenderTarget(sceneRT);
      renderer.setClearColor(0x000000, 0);
      renderer.clear(true, true, false);
      renderer.render(scene, camera);
      // sis + atmosfer
      litMat.uniforms.uScene.value = sceneRT.texture; litMat.uniforms.uDepth.value = sceneRT.depthTexture;
      pass.render(renderer, litMat, litRT);
      // zamansal yeniden oluşturma
      let src;
      if (P.taa) {
        boatReproj.copy(boatMatrix).invert().premultiply(boatPrev);
        const u = taaMat.uniforms;
        u.uLit.value = litRT.texture; u.uDepth.value = sceneRT.depthTexture; u.uHist.value = histA.texture;
        u.uLitTexel.value.set(1 / iw, 1 / ih); u.uReset.value = reset;
        if (P.photo) { photoN++; u.uPhoto.value = 1; u.uBlend.value = 1 / Math.min(photoN, 4096); }
        else { photoN = 0; u.uPhoto.value = 0; u.uBlend.value = 0.1; }
        pass.render(renderer, taaMat, histB);
        const t = histA; histA = histB; histB = t;
        src = histA.texture; reset = 0;
      } else {
        copyMat.uniforms.uLit.value = litRT.texture;
        pass.render(renderer, copyMat, histA);
        src = histA.texture;
      }
      prevVP.copy(curVP); boatPrev.copy(boatMatrix);
      // bloom
      let bloomTex = null;
      if (P.bloomOn && bloom.length) {
        preMat.uniforms.uSrc.value = src; preMat.uniforms.uTexel.value.set(1 / ow, 1 / oh);
        pass.render(renderer, preMat, bloom[0]);
        for (let i = 1; i < bloom.length; i++) {
          downMat.uniforms.uSrc.value = bloom[i - 1].texture; downMat.uniforms.uTexel.value.set(1 / bloom[i - 1].width, 1 / bloom[i - 1].height);
          pass.render(renderer, downMat, bloom[i]);
        }
        let up = bloom[bloom.length - 1];
        for (let i = bloom.length - 2; i >= 0; i--) {
          upMat.uniforms.uSrc.value = up.texture; upMat.uniforms.uAdd.value = bloom[i].texture; upMat.uniforms.uTexel.value.set(1 / up.width, 1 / up.height);
          pass.render(renderer, upMat, bloomUp[i]);
          up = bloomUp[i];
        }
        bloomTex = up.texture;
      }
      finalMat.uniforms.uSrc.value = src; finalMat.uniforms.uBloom.value = bloomTex || src;
      finalMat.uniforms.uBloomK.value = bloomTex ? P.bloomK : 0; finalMat.uniforms.uTexel.value.set(1 / ow, 1 / oh);
      pass.render(renderer, finalMat, null);
      camera.clearViewOffset(); camera.updateProjectionMatrix();
      // parçacık katmanı: biriktirmeden sonra, kaydırmasız kamerayla doğrudan ekrana
      if (P.overlay && P.overlay.mesh.visible) {
        const u = P.overlay.material.uniforms;
        u.uDepth.value = sceneRT.depthTexture; u.uOutSize.value.set(ow, oh);
        renderer.setRenderTarget(null);
        renderer.render(P.overlay.scene, camera);
      }
    },
    finalMat,
  };
  return P;
}
