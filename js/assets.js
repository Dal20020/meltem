// Hazır dokuların yüklenmesi (assets/): Blender'da kurulup basılmış ağaç, zemin, duvar ve çatı dokuları. Dosyalar WebP'dir; çözülüp
// ekran kartına ham olarak yüklenir. Renk katmanları sRGB, normal / kapanma / örtü katmanları doğrusal okunur.
import { THREE } from './lib.js';

const BASE = new URL('../assets/', import.meta.url);

async function fetchOk(name) {
  let err = null;
  for (let i = 0; i < 3; i++) {
    try { const r = await fetch(new URL(name, BASE)); if (r.ok) return r; err = new Error(name + ': ' + r.status); } catch (e) { err = e; }
    await new Promise((s) => setTimeout(s, 400 * (i + 1)));
  }
  throw new Error('Doku indirilemedi (' + name + '). İnternet bağlantını kontrol edip yeniden aç.' + (err && err.message ? ' ' + String(err.message).slice(0, 60) : ''));
}
export const loadJSON = async (name) => (await fetchOk(name)).json();
export const loadBin = async (name) => (await fetchOk(name)).arrayBuffer();
// Görüntü dosyası → doğrudan ekran kartına giden doku (işlemcide kopyası tutulmaz). Üst satır v = 0'dır.
export async function loadTexture(name, { srgb = false, aniso = 8, boy = 0 } = {}) {      // boy: küçültülecek kenar (nokta)
  const blob = await (await fetchOk(name)).blob(); let src = null; try { src = await createImageBitmap(blob, Object.assign({ colorSpaceConversion: 'none', premultiplyAlpha: 'none' }, boy ? { resizeWidth: boy, resizeHeight: boy, resizeQuality: 'high' } : {})); } catch (e) { src = null; }
  if (!src) { const url = URL.createObjectURL(blob); src = await new Promise((ok, no) => { const im = new Image(); im.onload = () => ok(im); im.onerror = () => no(new Error('Doku çözülemedi: ' + name)); im.src = url; }); setTimeout(() => URL.revokeObjectURL(url), 4000); }
  const t = new THREE.Texture(src); t.flipY = false; t.premultiplyAlpha = false; t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = aniso; t.needsUpdate = true;
  t.onUpdate = () => { t.onUpdate = null; if (src.close) src.close(); }; return t;
}

// Görüntüyü çöz → { w, h, d: RGBA baytları }
export async function loadPixels(name) {
  const blob = await (await fetchOk(name)).blob(); let src = null, url = null;
  try { src = await createImageBitmap(blob, { colorSpaceConversion: 'none', premultiplyAlpha: 'none' }); } catch (e) { src = null; }
  if (!src) { url = URL.createObjectURL(blob); src = await new Promise((ok, no) => { const im = new Image(); im.onload = () => ok(im); im.onerror = () => no(new Error('Doku çözülemedi: ' + name)); im.src = url; }); }
  const w = src.width, h = src.height, cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  const g = cv.getContext('2d', { willReadFrequently: true }); g.drawImage(src, 0, 0); const d = g.getImageData(0, 0, w, h).data;
  if (src.close) src.close(); if (url) URL.revokeObjectURL(url); cv.width = cv.height = 1;
  return { w, h, d };
}

// Alt alta dizilmiş n kare katmanı doku dizisine çevirir. a: RGB görüntü, b: (isteğe bağlı) kırmızı kanalı alfa olan ikinci görüntü
export function arrayTexture(a, n, { srgb = false, alpha = null, aniso = 8 } = {}) {
  const w = a.w, h = a.h / n, d = new Uint8Array(a.d.buffer, a.d.byteOffset, a.d.byteLength);
  if (alpha) for (let i = 0, k = w * a.h; i < k; i++) d[i * 4 + 3] = alpha.d[i * 4 + (alpha.ch || 0)];
  const t = new THREE.DataArrayTexture(d, w, h, n); t.format = THREE.RGBAFormat; t.type = THREE.UnsignedByteType; t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = aniso; t.needsUpdate = true;
  t.onUpdate = () => { t.image.data = null; t.onUpdate = null; };           // ekran kartına yüklendikten sonra işlemcideki kopya bırakılır
  return t;
}

// Cephe katmanları: dört duvar dokusu (a), dört dükkân içi, tabelalar ve saksılar (b; yedinci bloğu saksıların örtüsüdür) tek dizide
export function yapiDizi(a, b) {
  const w = a.w, K = w * w * 4, d = new Uint8Array(K * 10); d.set(new Uint8Array(a.d.buffer, a.d.byteOffset, K * 4), 0); d.set(new Uint8Array(b.d.buffer, b.d.byteOffset, K * 6), K * 4);
  for (let i = 0, n = w * w; i < n; i++) d[K * 9 + i * 4 + 3] = b.d[K * 6 + i * 4]; return { w, h: w * 10, d };
}

// Ağaç atlası: üç RGB görüntü → iki RGBA doku (A: sağ, sol, üst ışık, örtü; B: alt, arka, ön ışık, gövde). Kutucuklar 16'nın katlarına
// hizalıdır; beş küçültme düzeyi burada hesaplanır ki komşu ağaçlar birbirine karışmasın.
export function atlasTextures(pa, pb, pc) {
  const N = pa.w, M = pa.h, mk = (p, ch) => {
    let d = new Uint8Array(p.d.buffer, p.d.byteOffset, p.d.byteLength); for (let i = 0, k = N * M; i < k; i++) d[i * 4 + 3] = pc.d[i * 4 + ch];
    const mips = [{ data: d, width: N, height: M }]; let n = N, r = M;
    for (let l = 1; l < 5; l++) {
      const m = n >> 1, q2 = r >> 1, o = new Uint8Array(m * q2 * 4), s = d;
      for (let y = 0; y < q2; y++) for (let x = 0; x < m; x++) { const a = (y * 2 * n + x * 2) * 4, b = a + n * 4, q = (y * m + x) * 4; for (let c = 0; c < 4; c++) o[q + c] = (s[a + c] + s[a + 4 + c] + s[b + c] + s[b + 4 + c] + 2) >> 2; }
      mips.push({ data: o, width: m, height: q2 }); d = o; n = m; r = q2;
    }
    const t = new THREE.DataTexture(mips[0].data, N, M, THREE.RGBAFormat, THREE.UnsignedByteType); t.mipmaps = mips; t.generateMipmaps = false; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter;
    t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; t.needsUpdate = true; t.onUpdate = () => { for (const m of t.mipmaps) m.data = null; t.image.data = null; t.onUpdate = null; }; return t;
  };
  return [mk(pa, 0), mk(pb, 1)];
}
