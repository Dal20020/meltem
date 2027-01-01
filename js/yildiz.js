// Gerçek yıldızlar: Hipparcos'tan 6. kadire kadar 5044 yıldız (assets/yildiz.bin), dört gezegen ve samanyolu. Yerleri yıldız zamanından ve enlemden çıkar:
// Kutup Yıldızı kuzeyde, enlem kadar (37–38°) yüksekte durur, gök onun çevresinde döner. Canlı kipte o gecenin göğüdür; öbür kiplerde 15 Temmuz'un.
// Her yıldız bir nokta olarak çizilir: kadri parlaklığa, B−V rengi sıcaklığa çevrilir; ufka yaklaştıkça hava onu söndürür, kızartır ve titretir. Bulut örter.
import { THREE, U, uni, pick } from './lib.js';
import { KUBBE_GLSL } from './bulut.js';

const D = Math.PI / 180, GZ = 4;
// JPL, 1800–2050 için yaklaşık yörüngeler: a, e, i, L, ϖ, Ω ve yüzyıllık değişimleri; H: mutlak kadir
const YER = [[1.00000261, 0.01671123, -0.00001531, 100.46457166, 102.93768193, 0], [0.00000562, -0.00004392, -0.01294668, 35999.37244981, 0.32327364, 0]];
const GEZ = [
  { ad: 'Venüs', H: -4.4, bv: 0.82, e: [[0.72333566, 0.00677672, 3.39467605, 181.9790995, 131.60246718, 76.67984255], [0.0000039, -0.00004107, -0.0007889, 58517.81538729, 0.00268329, -0.27769418]] },
  { ad: 'Mars', H: -1.52, bv: 1.43, e: [[1.52371034, 0.0933941, 1.84969142, -4.55343205, -23.94362959, 49.55953891], [0.00001847, 0.00007882, -0.00813131, 19140.30268499, 0.44441088, -0.29257343]] },
  { ad: 'Jüpiter', H: -9.4, bv: 0.83, e: [[5.202887, 0.04838624, 1.30439695, 34.39644051, 14.72847983, 100.47390909], [-0.00011607, -0.00013253, -0.00183714, 3034.74612775, 0.21252668, 0.20469106]] },
  { ad: 'Satürn', H: -8.9, bv: 1.04, e: [[9.53667594, 0.05386179, 2.48599187, 49.95424423, 92.59887831, 113.66242448], [-0.0012506, -0.00050991, 0.00193609, 1222.49362201, -0.41897216, -0.28867794]] },
];
function gunesMerkezli([A, B], T) {
  const [a, e, i, L, w, O] = A.map((v, k) => v + B[k] * T), M = ((L - w) % 360) * D, om = (w - O) * D, Om = O * D, I = i * D; let E = M; for (let k = 0; k < 6; k++) E -= (E - e * Math.sin(E) - M) / (1 - e * Math.cos(E));
  const x = a * (Math.cos(E) - e), y = a * Math.sqrt(1 - e * e) * Math.sin(E), c = Math.cos(om), s = Math.sin(om), C = Math.cos(Om), S = Math.sin(Om), ci = Math.cos(I), si = Math.sin(I);
  return [(c * C - s * S * ci) * x + (-s * C - c * S * ci) * y, (c * S + s * C * ci) * x + (-s * S + c * C * ci) * y, s * si * x + c * si * y];
}
export function gezegenler(ms) {      // her biri: ad, ekvator düzleminde birim yön, kadir
  const T = (ms / 86400000 - 10957.5) / 36525, y = gunesMerkezli(YER, T), eg = 23.439 * D;
  return GEZ.map((g) => { const p = gunesMerkezli(g.e, T), d = p.map((v, k) => v - y[k]), r = Math.hypot(...p), u = Math.hypot(...d), al = Math.acos(Math.min(1, Math.max(-1, (r * r + u * u - 1) / (2 * r * u)))) / D, n = [d[0] / u, (d[1] * Math.cos(eg) - d[2] * Math.sin(eg)) / u, (d[1] * Math.sin(eg) + d[2] * Math.cos(eg)) / u]; return { ad: g.ad, n, bv: g.bv, m: g.H + 5 * Math.log10(r * u) + (g.ad === 'Venüs' ? 0.0009 * al + 0.000239 * al * al - 6.5e-7 * al * al * al : g.ad === 'Mars' ? 0.016 * al : 0) }; });
}
// ekvator düzleminden dünyaya (x doğu, y yukarı, z güney)
export function gokDonusu(ms, lat, lon, m) {
  const d = ms / 86400000 - 10957.5, t = ((280.46061837 + 360.98564736629 * d + lon) % 360) * D, s = Math.sin(t), c = Math.cos(t), sf = Math.sin(lat * D), cf = Math.cos(lat * D); return m.set(-s, c, 0, cf * c, cf * s, sf, sf * c, sf * s, -cf);
}
const KGK = [-0.8676661, -0.1980764, 0.4559838], GMK = [-0.0548756, -0.8734371, -0.4838350];      // samanyolunun kuzey kutbu ve merkezi (ekvator düzleminde)

const VERT = KUBBE_GLSL + /* glsl */`
attribute vec3 aD; uniform mat3 uGok; uniform float uTime, uNight, uPixAngle, uCloud; uniform vec4 uYz;      // uYz: x güç, y sınır kadir
varying vec3 vR; varying float vS;
void main() {
  vec3 d = uGok * position; float m = aD.x, el = d.y; vR = vec3(0.0); vS = 1.0;
  if (el < 0.003 || uNight < 0.01) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); gl_PointSize = 1.0; return; }
  float X = min(1.0 / (el + 0.025 * exp(-11.0 * el)), 30.0), me = m + 0.21 * X, gor = 1.0 - smoothstep(uYz.y - 0.9, uYz.y + 0.5, me);
  float tit = aD.z < 0.5 ? 0.0 : mix(0.07, 0.46, 1.0 - exp(-(X - 1.0) * 0.28)), f = aD.z * 6.2831, t = uTime; float pir = 1.0 + tit * (sin(t * (9.0 + f) + f * 7.0) * 0.55 + sin(t * (15.0 + 2.0 * f) + f * 3.0) * 0.45);
  float par = 2.1 * pow(10.0, -0.37 * me) * gor * pir, bv = aD.y;
  vec3 r = bv < 0.4 ? mix(vec3(0.70, 0.80, 1.0), vec3(0.97, 0.97, 1.0), smoothstep(-0.3, 0.4, bv)) : mix(vec3(0.97, 0.97, 1.0), vec3(1.0, 0.70, 0.42), smoothstep(0.4, 1.7, bv)); r *= exp(-vec3(0.004, 0.020, 0.052) * (X - 1.0));
  vec4 k = textureLod(uKubbe, kubbeUv(d), 0.0); float ac = 1.0 - k.a * smoothstep(0.01, 0.06, el); ac *= ac;
  float pr = 1.0 / uPixAngle, ol = clamp(pr / 1600.0, 0.35, 2.0), b = smoothstep(0.25, 3.0, par); vS = mix(0.66, 1.05, b) * sqrt(ol); vR = r * min(par, 7.0) * ac * uYz.x * uNight * ol * ol / (ol * mix(1.0, 1.6, b));
  gl_PointSize = ceil(vS * 3.2) * 2.0 + 1.0; gl_Position = projectionMatrix * vec4(mat3(viewMatrix) * d, 1.0); gl_Position.z = gl_Position.w;
}`;
const FRAG = /* glsl */`
varying vec3 vR; varying float vS; uniform float uYb;
void main() { vec2 q = (gl_PointCoord - 0.5) * (ceil(vS * 3.2) * 2.0 + 1.0); float d = dot(q, q); gl_FragColor = vec4(vR * exp(-d / (2.0 * vS * vS)), 0.0); if (max(gl_FragColor.r, max(gl_FragColor.g, gl_FragColor.b)) < 1e-4) discard; }`;

export function initYildizUniforms() { uni('uGalK', new THREE.Vector3(0, 1, 0)); uni('uGalM', new THREE.Vector3(1, 0, 0)); uni('uSaman', 0); uni('uYildizK', 1); }
export function createYildizlar(scene, buf) {
  const V = new DataView(buf), n = Math.floor(buf.byteLength / 6), P = new Float32Array((n + GZ) * 3), A = new Float32Array((n + GZ) * 3);
  for (let i = 0; i < n; i++) { const o = i * 6, ra = V.getUint16(o, true) / 65535 * 2 * Math.PI, de = V.getInt16(o + 2, true) / 32767 * Math.PI / 2; P[i * 3] = Math.cos(de) * Math.cos(ra); P[i * 3 + 1] = Math.cos(de) * Math.sin(ra); P[i * 3 + 2] = Math.sin(de); A[i * 3] = V.getUint8(o + 4) / 30 - 2; A[i * 3 + 1] = V.getUint8(o + 5) / 80 - 0.5; A[i * 3 + 2] = 0.55 + 0.45 * ((i * 0.61803) % 1); }
  const g = new THREE.BufferGeometry(), pa = new THREE.BufferAttribute(P, 3), da = new THREE.BufferAttribute(A, 3); g.setAttribute('position', pa); g.setAttribute('aD', da);
  const mat = new THREE.ShaderMaterial({ uniforms: Object.assign({ uGok: { value: new THREE.Matrix3() }, uYz: { value: new THREE.Vector4(1, 6, 0, 0) } }, pick('uKubbe', 'uKubbeKay', 'uTime', 'uNight', 'uPixAngle', 'uCloud')), vertexShader: VERT, fragmentShader: FRAG, depthTest: true, depthWrite: false, transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor });
  const mesh = new THREE.Points(g, mat); mesh.frustumCulled = false; mesh.renderOrder = 905; mesh.visible = false; scene.add(mesh); U.uYildizK.value = 0; let son = -1e18, liste = []; const v = new THREE.Vector3();
  return {
    mesh, get gezegen() { return liste; },
    // ms: an (UTC), lat, lon: yer; guc: 0..1 ay ve bulutun bıraktığı; sinir: gözün seçtiği en sönük kadir
    guncelle(ms, lat, lon, guc, sinir) {
      mesh.visible = U.uNight.value > 0.01; if (!mesh.visible) { U.uSaman.value = 0; return; } const M = mat.uniforms.uGok.value; gokDonusu(ms, lat, lon, M); mat.uniforms.uYz.value.set(0.55 + 0.45 * guc, sinir, 0, 0);
      if (Math.abs(ms - son) > 600000) { son = ms; liste = gezegenler(ms); liste.forEach((q, k) => { const o = (n + k) * 3; P.set(q.n, o); A[o] = q.m; A[o + 1] = q.bv; A[o + 2] = 0; }); pa.needsUpdate = da.needsUpdate = true; }
      U.uGalK.value.copy(v.set(...KGK).applyMatrix3(M)); U.uGalM.value.copy(v.set(...GMK).applyMatrix3(M)); U.uSaman.value = Math.max(0, Math.min(1, (sinir - 4.9) / 1.3));
    },
    yon(x, y, z) { return v.set(x, y, z).applyMatrix3(mat.uniforms.uGok.value).toArray(); },
  };
}
