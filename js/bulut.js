// Bulut kubbesi: gök yarıküresindeki bulutlar ayrı bir haritaya, her yönde 100'ü aşkın adımla yürünerek çizilir. Harita karolar hâlinde
// ağır ağır yenilenir (bir tur yaklaşık 1,2 saniye), her karede gök yalnız bu haritayı okur. Böylece telefonda bile bulutun yumruları,
// düz tabanı, kendi üstüne düşen gölgesi çözülür; karıncalanma olmaz. Haritada ışık değil aydınlanma saklanır (doğrudan güneş, çok saçılmış
// güneş, gök ışığı ve örtü): günün rengi değişince harita beklenmeden değişir. Rüzgârla kayma okurken yapılır.
import { THREE, U, uni, pick, FS_VERT } from './lib.js';

const KN = typeof window !== 'undefined' && window.__manual && !window.__tamKubbe ? 768 : 1536, KX = 8, KY = 9;      // harita boyu (işlemciyle çizilen sınamalarda yarısı) ve karo sayısı

export const KUBBE_GLSL = /* glsl */`
uniform sampler2D uKubbe; uniform vec4 uKubbeKay;      // xy: haritanın çizildiği andan bu yana bulutların kayması (bulut yüksekliğine oranla)
// Yarıküre → kare: ufuk karenin kenarı, başucu ortası. Ufka yakın yerlere daha çok nokta düşer.
vec2 kubbeUv(vec3 v) { float m = max(max(abs(v.x), abs(v.z)), 1e-5); return v.xz / m * (1.0 - pow(clamp(v.y, 0.0, 1.0), 0.72)) * 0.5 + 0.5; }
vec4 kubbeOku(vec3 v) {
  float iy = 1.0 / max(v.y, 0.004); vec2 p = kubbeUv(normalize(vec3(v.x * iy + uKubbeKay.x, 1.0, v.z * iy + uKubbeKay.y))) * ${KN}.0 - 0.5;
  // dört okumayla yumuşak (B-spline) büyütme: haritanın noktaları göze batmaz
  vec2 f = fract(p), i = p - f, f2 = f * f, f3 = f2 * f; vec2 w0 = (1.0 - f) * (1.0 - f) * (1.0 - f) / 6.0, w1 = (4.0 - 6.0 * f2 + 3.0 * f3) / 6.0, w3 = f3 / 6.0, w2 = 1.0 - w0 - w1 - w3, g0 = w0 + w1, g1 = w2 + w3;
  vec2 a = (i - 0.5 + w1 / g0) / ${KN}.0, b = (i + 1.5 + w3 / g1) / ${KN}.0;
  return g0.y * (g0.x * textureLod(uKubbe, a, 0.0) + g1.x * textureLod(uKubbe, vec2(b.x, a.y), 0.0)) + g1.y * (g0.x * textureLod(uKubbe, vec2(a.x, b.y), 0.0) + g1.x * textureLod(uKubbe, b, 0.0));
}
`;

const CIZ = /* glsl */`
precision highp sampler3D;
uniform sampler3D uBulutT, uBulutI; uniform sampler2D uNoiseTex, uEski; uniform vec3 uKeyDir; uniform float uCloud;
uniform vec4 uGecmis;      // xy: geçmiş haritanın kayması, z: geçmişin payı, w: kademe tohumu
uniform vec2 uOfs;         // bulut alanının kayması (1500 m birimiyle)
varying vec2 vUv;
const float ALT = 1150.0, KAL = 1300.0, SIG = 0.046;
float covT, ov, guc = 1.0;      // guc: bulutun büyüklüğü; küçük parça dağınık ve saydam kalır, top gibi durmaz
vec2 kubbeUv(vec3 v) { float m = max(max(abs(v.x), abs(v.z)), 1e-5); return v.xz / m * (1.0 - pow(clamp(v.y, 0.0, 1.0), 0.72)) * 0.5 + 0.5; }
// Örtü ve boy: yatayda yerdeki bulut gölgesiyle aynı alan; taban düz. Eşik yükseklikle karesel artar: bulut tabanda dik duvarlı, tepede yuvarlak
// kubbeler hâlinde kabarır. Yüksekte yalnız geniş alan sayılır ki sivri kule ve kopuk damla çıkmasın; kenarın girintisi tabana yakındır.
float zarf(vec2 xz, float h) {
  if (h <= 0.0 || h >= 1.0) return 0.0;
  vec2 u = xz / 1500.0 + uOfs; float g = textureLod(uNoiseTex, u * 0.31 + 0.31, 2.8).g, b = textureLod(uNoiseTex, u * 0.11, 2.4).r * 0.56 + g * 0.34 + 0.055 - covT;
  guc = mix(smoothstep(0.55, 3.4, b * 10.0), 1.0, ov); b = b / 0.17 - 0.10 * (1.0 - ov) - h * (h + 0.24) * mix(3.9, 0.0, ov) - h * 0.50 * ov; if (b <= -0.25) return 0.0;
  b += (textureLod(uNoiseTex, u * 0.31 + 0.31, 1.0).g - g) * 2.0 * (1.0 - smoothstep(0.0, 0.30, h)); if (b <= 0.0) return 0.0;
  return mix(min(b * 1.9, 1.35), smoothstep(0.0, 1.0, b) * 1.40, ov) * smoothstep(0.0, 0.04, h) * (1.0 - smoothstep(0.62, 1.0, h));
}
// Yoğunluk: zarf, yumru gürültüsüyle oyulur; kenarlar ince kıvrımla kemirilir (tepede karnabahar, tabanda tül)
float yog(vec3 q, float h, float z, float lod, float ince, out float w) {
  vec3 p = vec3(q.x + uOfs.x * 1500.0, q.y * 1.12, q.z + uOfs.y * 1500.0); w = textureLod(uBulutT, p / mix(1450.0, 2600.0, ov), lod).r;
  float gu = guc, d = z - (1.0 - w) * mix(mix(1.34, 0.86, gu), 0.62, ov); if (d <= 0.0) return 0.0;
  if (ince > 0.5) {
    float e = textureLod(uBulutI, p / 430.0, lod).r; if (ince > 1.5) e = e * 0.66 + textureLod(uBulutI, p / 147.0 + 0.37, lod).r * 0.34;
    e = mix(e, 1.0 - e, clamp(h * 9.0, 0.0, 1.0)); d -= (1.0 - min(d * 0.8, 1.0)) * e * mix(0.66, 0.50, ov); if (d <= 0.0) return 0.0; w = mix(w, 1.0 - e, 0.55);
  }
  return min(d * mix(0.13, 2.6, gu), 1.0);
}
float isik(vec3 q, vec3 s, float lod) {      // güneşe doğru optik kalınlık
  float o = 0.0, t = 0.0, w; for (int i = 0; i < 6; i++) { float ds = i == 0 ? 34.0 : i == 1 ? 48.0 : i == 2 ? 80.0 : i == 3 ? 140.0 : i == 4 ? 240.0 : 420.0; vec3 p = q + s * (t + ds * 0.5); t += ds; float h = (p.y - ALT) / KAL, z = zarf(p.xz, h); if (z > 0.0) o += yog(p, h, z, lod + float(i) * 0.4, i < 2 ? 1.0 : 0.0, w) * ds; }
  return o * SIG;
}
void main() {
  vec2 pu = vUv * 2.0 - 1.0; float r = max(abs(pu.x), abs(pu.y)), y = pow(max(1.0 - r, 0.0), 1.388889); vec2 yn = normalize(pu + vec2(1e-6, 0.0)) * sqrt(max(1.0 - y * y, 0.0)); vec3 v = vec3(yn.x, y, yn.y);
  ov = smoothstep(0.62, 0.95, uCloud); covT = mix(0.80, 0.30, uCloud) - 0.42 * smoothstep(0.70, 0.92, uCloud);
  const vec4 BOS = vec4(0.62, 0.86, 0.36, 0.0);
  if (y < 0.011) { gl_FragColor = BOS; return; }
  vec3 s = normalize(mix(uKeyDir, vec3(0.0, 1.0, 0.0), ov)); s = normalize(vec3(s.x, max(s.y, 0.02), s.z));
  float t0 = ALT / y, son = min((ALT + KAL) / y, t0 + 15000.0), dt = clamp(t0 * 0.0034, 18.0, 92.0), T = 1.0, lod = clamp(log2(t0 * 0.0016 / 27.0), 0.0, 3.0), ince = t0 < 5200.0 ? 2.0 : t0 < 16000.0 ? 1.0 : 0.0;
  float t = t0 + dt * fract(52.9829189 * fract(dot(gl_FragCoord.xy + uGecmis.w * 5.588238, vec2(0.06711056, 0.00583715)))); int ic = 0; vec3 C = vec3(0.0);
  float taban = 1.0;
  if (uCloud > 0.4) {      // kapalı göğün tabanı: kalın yer koyu, ince yer aydınlık; geniş sıralar ve sarkan parçalar
    vec2 u = v.xz * t0 / 1500.0 + uOfs; float le = clamp(log2(t0 / 4200.0), 0.0, 4.0), s1 = textureLod(uNoiseTex, u * 0.10 + 0.13, 2.0 + le * 0.5).r * 0.52 + textureLod(uNoiseTex, vec2(u.x * 0.62 + u.y * 0.2, u.y * 0.30) + 0.4, 2.3 + le).g * 0.32 + textureLod(uNoiseTex, u * 1.15 + 0.7, 2.4 + le).a * 0.16;
    taban = mix(1.0, mix(2.1, 0.30, smoothstep(0.35, 0.66, s1)), max(ov, 0.25));
  }
  for (int i = 0; i < 168; i++) {
    if (t > son || T < 0.012) break;
    vec3 q = v * t; float h = (q.y - ALT) / KAL, z = zarf(q.xz, h);
    if (z <= 0.0) { if (ic > 0) { ic--; t += dt; } else t += dt * 3.0; continue; }
    if (ic == 0) { ic = 5; t -= dt * 2.0; continue; }
    ic = 5; float w, d = yog(q, h, z, lod, ince, w); t += dt; if (d <= 0.0) continue;
    float o = isik(q, s, lod), a = 1.0 - exp(-d * SIG * dt), l1 = exp(-o), l2 = 1.0 / (1.0 + 0.11 * o);      // l2: çok saçılmış ışık kalın bulutu da geçer (yayınım yaklaşımı)
    float gok = mix(mix(0.34, 0.92, smoothstep(0.0, 0.62, h)) * mix(0.66, 1.16, smoothstep(0.35, 0.95, w)), (0.36 + 0.95 * exp(-o * 0.16)) * taban, ov) * mix(taban, 1.0, max(ov, 0.5));
    C += T * a * vec3(l1, l2, min(gok * 0.5, 1.0)); T *= 1.0 - a;
  }
  float A = 1.0 - T; if (T < 0.012) { C /= A; A = 1.0; C *= A; }
  vec4 yeni = A > 0.002 ? vec4(mix(BOS.rgb, C / A, smoothstep(0.0, 0.04, A)), A) : BOS;
  if (uGecmis.z > 0.0) {      // geçmiş haritayla karıştır: adım gürültüsü birkaç turda erir
    vec3 g = normalize(vec3(v.x / y + uGecmis.x, 1.0, v.z / y + uGecmis.y)); vec4 e = textureLod(uEski, kubbeUv(g), 0.0); float k = uGecmis.z, A2 = mix(yeni.a, e.a, k);
    yeni = vec4(A2 > 0.002 ? mix(yeni.rgb * yeni.a, e.rgb * e.a, k) / A2 : BOS.rgb, A2);
  }
  gl_FragColor = clamp(yeni + (fract(52.9829189 * fract(dot(gl_FragCoord.xy + 17.0, vec2(0.06711056, 0.00583715)))) - 0.5) / 255.0 * vec4(1.0, 1.0, 1.0, step(0.004, yeni.a)), 0.0, 1.0);
}`;

// assets/bulut3d.webp → iki döşenebilir hacim dokusu (96³ yumru, 48³ ince kıvrım)
export function bulutHacmi(im) {
  const al = (S, sut, y0) => {
    const d = new Uint8Array(S * S * S); for (let k = 0; k < S; k++) { const ox = (k % sut) * S, oy = y0 + Math.floor(k / sut) * S; for (let y = 0; y < S; y++) for (let x = 0, i = ((oy + y) * im.w + ox) * 4, o = (k * S + y) * S; x < S; x++, i += 4) d[o + x] = im.d[i + 1]; }
    const t = new THREE.Data3DTexture(d, S, S, S); t.format = THREE.RedFormat; t.type = THREE.UnsignedByteType; t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.unpackAlignment = 1; t.needsUpdate = true; return t;
  };
  U.uBulutT.value = al(96, 12, 0); U.uBulutI.value = al(48, 24, 768);
}
export function initBulutUniforms() { uni('uKubbe', null); uni('uKubbeKay', new THREE.Vector4()); uni('uBulutT', null); uni('uBulutI', null); }

export function createBulut(renderer) {
  const yap = () => { const r = new THREE.WebGLRenderTarget(KN, KN, { type: THREE.UnsignedByteType, format: THREE.RGBAFormat, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false, wrapS: THREE.ClampToEdgeWrapping, wrapT: THREE.ClampToEdgeWrapping }); r.scissorTest = true; return r; };
  let on = yap(), arka = yap(), sira = 0, tur = 0, bas = 0; const ofsOn = new THREE.Vector2(), ofsArka = new THREE.Vector2(), simdi = new THREE.Vector2(), once = new THREE.Vector2(), N = KX * KY;
  const mat = new THREE.ShaderMaterial({ uniforms: Object.assign({ uEski: { value: null }, uGecmis: { value: new THREE.Vector4() }, uOfs: { value: new THREE.Vector2() } }, pick('uBulutT', 'uBulutI', 'uNoiseTex', 'uKeyDir', 'uCloud')), vertexShader: FS_VERT, fragmentShader: CIZ, depthTest: false, depthWrite: false });
  const ORAN = 1500 / 1480;      // kayma, bulutların orta yüksekliğine oranla okunur
  const karo = (pass, a, n) => {      // a'dan başlayarak n karo çiz
    const w = KN / KX, h = Math.ceil(KN / KY), ac = renderer.autoClear; renderer.autoClear = false;
    if (n >= N) { arka.scissor.set(0, 0, KN, KN); pass.render(renderer, mat, arka); } else for (let i = a; i < a + n; i++) { arka.scissor.set((i % KX) * w, Math.floor(i / KX) * h, w, h); pass.render(renderer, mat, arka); }
    renderer.autoClear = ac;
  };
  const degis = () => { const t = on; on = arka; arka = t; ofsOn.copy(ofsArka); U.uKubbe.value = on.texture; tur++; sira = 0; };
  return {
    get harita() { return on; },
    // hepsi: hava ya da saat bir anda değişti, harita tek karede baştan çizilir. sure: kare süresi (sn)
    gunle(pass, sure, hepsi) {
      const t = U.uTime.value, cw = U.uCloudWind.value; simdi.set(cw.x * t, cw.y * t); const at = simdi.distanceTo(once) > 0.25; once.copy(simdi);
      if (hepsi || at || !tur) {
        ofsArka.copy(simdi); mat.uniforms.uOfs.value.copy(ofsArka); mat.uniforms.uGecmis.value.set(0, 0, 0, tur % 64); karo(pass, 0, N); degis(); bas = t;
      } else {
        if (sira === 0) {      // yeni tur: harita, kullanılacağı sürenin ortasındaki an için çizilir
          const gec = Math.min(Math.max(t - bas, 0), 120); bas = t; ofsArka.set(cw.x * (t + gec * 1.5), cw.y * (t + gec * 1.5)); mat.uniforms.uOfs.value.copy(ofsArka); mat.uniforms.uEski.value = on.texture;
          const dx = (ofsArka.x - ofsOn.x) * ORAN, dy = (ofsArka.y - ofsOn.y) * ORAN; mat.uniforms.uGecmis.value.set(dx, dy, 0.62 * Math.exp(-Math.hypot(dx, dy) * 9), tur % 64);
        }
        const n = Math.min(N - sira, Math.max(1, Math.round(N * sure / 1.2))); karo(pass, sira, n); sira += n; if (sira >= N) degis();
      }
      U.uKubbeKay.value.set((simdi.x - ofsOn.x) * ORAN, (simdi.y - ofsOn.y) * ORAN, 0, 0);
    },
  };
}
