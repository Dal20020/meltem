// three.js yükleyici ve ortak yardımcılar.
// THREE canlı bağlamadır: modüller onu yalnızca fonksiyon içinde kullanır (yükleme bittikten sonra).

export let THREE = null;

const CDN = [
  'https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.min.js',
  'https://unpkg.com/three@0.170.0/build/three.module.min.js',
  'https://cdnjs.cloudflare.com/ajax/libs/three.js/0.170.0/three.module.min.js',
];

// Bağımsız sitede (çevrimdışı da çalışsın diye) önce sitenin kendi kopyası denenir; sayfa adresini window.MELTEM_THREE_URL ile verir.
export async function loadThree() {
  let err = null;
  const local = typeof window !== 'undefined' && window.MELTEM_THREE_URL ? [window.MELTEM_THREE_URL] : [];
  for (const url of [...local, ...CDN]) {
    try { THREE = await import(url); return THREE; } catch (e) { err = e; }
  }
  // üç kaynak da yanıt vermediyse neden büyük olasılıkla bağlantıdır: kullanıcıya ne yapacağını söyle
  throw new Error('Grafik kütüphanesi indirilemedi. İnternet bağlantını kontrol edip sayfayı yeniden aç.' + (err && err.message ? ' (' + String(err.message).slice(0, 80) + ')' : ''));
}

export const DEG = Math.PI / 180;
export const clamp = (x, a, b) => Math.min(Math.max(x, a), b);
export const lerp = (a, b, t) => a + (b - a) * t;
export const sat = (x) => Math.min(Math.max(x, 0), 1);
export function smoothstep(a, b, x) { const t = sat((x - a) / (b - a)); return t * t * (3 - 2 * t); }
export function wrapPi(a) { return Math.atan2(Math.sin(a), Math.cos(a)); }

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function halton(i, b) {
  let f = 1, r = 0;
  while (i > 0) { f /= b; r += f * (i % b); i = Math.floor(i / b); }
  return r;
}

// Tam ekran geçişleri için tek üçgen
export class FSPass {
  constructor() {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
    this.mesh = new THREE.Mesh(geo, null);
    this.mesh.frustumCulled = false;
    this.scene = new THREE.Scene();
    this.scene.add(this.mesh);
    this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  }
  render(renderer, material, target) {
    this.mesh.material = material;
    renderer.setRenderTarget(target || null);
    renderer.render(this.scene, this.cam);
  }
}

export const FS_VERT = /* glsl */`
varying vec2 vUv;
void main() { vUv = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }
`;

// Bütün gölgelendiricilerin paylaştığı uniform'lar (tek nesne, referansla bağlanır)
export const U = {};
export function uni(name, value) { if (!U[name]) U[name] = { value }; return U[name]; }
export function pick(...names) { const o = {}; for (const n of names) { if (!U[n]) throw new Error('uniform yok: ' + n); o[n] = U[n]; } return o; }

// İki nokta arasına silindir yerleştirir (halat, tel, çubuk). Geometri Y ekseni boyunca birim boydadır.
const _v = { a: null, b: null, d: null, q: null, up: null };
export function placeBetween(mesh, ax, ay, az, bx, by, bz, radius) {
  if (!_v.a) { _v.d = new THREE.Vector3(); _v.q = new THREE.Quaternion(); _v.up = new THREE.Vector3(0, 1, 0); }
  const d = _v.d.set(bx - ax, by - ay, bz - az);
  const len = d.length() || 1e-6;
  d.multiplyScalar(1 / len);
  _v.q.setFromUnitVectors(_v.up, d);
  mesh.quaternion.copy(_v.q);
  mesh.position.set((ax + bx) * 0.5, (ay + by) * 0.5, (az + bz) * 0.5);
  if (radius !== undefined) mesh.scale.set(radius, len, radius); else mesh.scale.y = len;
}

// Bu iç biçim çizim hedefi olabiliyor mu? (tek kanallı yarım kayan nokta her tarayıcıda çizilemeyebilir; olmazsa dört kanallısına dönülür)
export function canRender(renderer, internal, format, type) {
  const gl = renderer.getContext(); let ok = false;
  try {
    const t = gl.createTexture(), f = gl.createFramebuffer(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl[internal], 4, 4, 0, gl[format], gl[type], null);
    gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); ok = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.bindTexture(gl.TEXTURE_2D, null); gl.deleteFramebuffer(f); gl.deleteTexture(t); while (gl.getError()) ;
  } catch (e) { ok = false; }
  renderer.resetState(); return ok;
}
