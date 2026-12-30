// Meltem: çevrimdışı önbellek ve güncelleme.
// Aşağıdaki üç sabiti tools/stamp.py yazar; elle değiştirme. Her yayından önce:  python3 tools/stamp.py
const VERSION = '30.12.2026 14:06';
const CONTENT = '168980badb37809d';
const FILES = [["index.html","de40e79312b25febbb8e9f3267aca667ad39b29ce2b870d5ad1a07e0cbb890e0"],["manifest.webmanifest","6c837bab38caee7a0dc6e466d610e83916f639317c42fa5bd3297c8a577a0cc6"],["vendor/three.module.min.js","08fd7545d13d2c7fb65ab691530a802dafefd638596501854f267d0fb13c39e7"],["js/audio.js","28a694cdc1115b3325ce62221b1a17ab5dbf2a6d8b851a437dc3f92d8f817aa1"],["js/boatmodel.js","10b7fd43398d52bea44b0892a76ce62d080e6c7a0c790c75d69b0996b4aa91d4"],["js/hull.js","68e414b67e769e930e1ac4e0d2d9f4bb6a5a2033c2eaa7315031f9414cdbdec1"],["js/lib.js","a3a0434f6d05edd0fa6547d73a319d64ddf277cc51199fd7f994e444e1bf5abf"],["js/main.js","87fa26efab365895d6d23f3a74112c823458da94c45676732a64f69a6f0bb57f"],["js/particles.js","235d4e02018dd1de779800dad8270a78fcf033e16c2dd8dc972a1f7b2b5cecea"],["js/physics.js","5ac832003dfb5efe3225bd07ad8a7b4cf2d7ee9eb94d8b141f299e753b7736f9"],["js/post.js","3657a027dbf9432bfd01aa113f8bf35b6dd0050c0564e8e8931132a0e863f847"],["js/rig.js","9430355dc86972fb37ebac9707913b6f92dc2db80e337fe6568c7ded6f5c4d32"],["js/rt.js","50cc57ccbee81f66489c7a8a884f8953f927bfaa796cf3e460dc8c6079e8ab5c"],["js/sky.js","cf82b0dbd516cc546f1333796988c9c3b40ca4a69f4237e88ce0f7ee715103fb"],["js/textures.js","92f39108035c968666e5c3167a604cb269b9aed954f37189e68d55c7c7fbaf4b"],["js/tutorial.js","89e76bd3df00438cee47800ae24837a83cc2d1884d3a403d75b3c5a7d4bcd6c2"],["js/ui.js","178cfdc42800e794b39f04c984d8614191d149c57bee73bcd0f046c219c928f8"],["js/water.js","92913ccc748a12307e71dc772d0e69005d89df2264f499eb80546e974a780f58"],["js/waves.js","30004a47c814aa0c5c85e09b1a5bcf9a74b13df7d813d6ea9cb9fe0186d6457a"],["js/world.js","cc895bac0e4ec813b975b65a7b652ce40007570233ef2da81c9054e9241c7b29"],["icons/icon-180.png","53ec6c4e04f53bdfe4489fafce401d146aec10172951c3666f54ece73a345ca1"],["icons/icon-192.png","93430c5058fcf5d29f45fadf6ddb51a453091ab90770fd206da3faacd78ddcbe"],["icons/icon-512.png","808ef4573fb8a3a7d49862c138eda86104ae257d78b7967ba2e1088528391e75"]];

const BUILD = CONTENT + '-' + VERSION.replace(/\D/g, '');
const CORE = 'meltem-' + BUILD, FONTS = 'meltem-fonts';
const ROOT = new URL('./', self.location.href).pathname;
const hex = (buf) => Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, '0')).join('');

// Kurulum: bütün dosyalar indirilir ve içerikleri bu sürümün özetleriyle karşılaştırılır. Biri bile tutmazsa
// (sunucu henüz eski dosyayı veriyorsa, bağlantı koptuysa) kurulum iptal olur; çalışan sürüme dokunulmaz.
async function precache() {
  const c = await caches.open(CORE);
  const have = new Set((await c.keys()).map((r) => r.url));
  if (FILES.every(([path]) => have.has(new URL(path, self.location.href).href))) return;      // bu yapı zaten tam: yeniden indirme
  try {
    await Promise.all(FILES.map(async ([path, sum]) => {
      const res = await fetch(path + '?v=' + sum.slice(0, 12), { cache: 'no-store' });
      if (!res.ok) throw new Error(path + ': ' + res.status);
      const body = await res.arrayBuffer();
      if (hex(await crypto.subtle.digest('SHA-256', body)) !== sum) throw new Error(path + ': içerik bu sürümle uyuşmuyor');
      const headers = new Headers(); const type = res.headers.get('content-type'); if (type) headers.set('content-type', type);
      await c.put(new Request(path), new Response(body, { status: 200, headers }));
    }));
  } catch (err) { await caches.delete(CORE); throw err; }
}
self.addEventListener('install', (e) => e.waitUntil(precache()));

self.addEventListener('activate', (e) => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith('meltem-') && k !== CORE && k !== FONTS) await caches.delete(k);
  await self.clients.claim();
})()));

// Yeni sürüm, sayfa "şimdi geç" deyince devralır (açılış ekranında kendiliğinden, seyirde menüdeki düğmeyle).
self.addEventListener('message', (e) => {
  if (e.data === 'skip') self.skipWaiting();
  else if (e.data === 'version' && e.ports && e.ports[0]) e.ports[0].postMessage({ version: VERSION, build: BUILD });
});

let refill = null;
async function local(req, url, e) {
  const c = await caches.open(CORE);
  const page = req.mode === 'navigate' && (url.pathname === ROOT || url.pathname === ROOT + 'index.html');
  const hit = page ? await c.match('index.html') : await c.match(req, { ignoreSearch: true });
  if (hit) return hit;
  // Telefon yer açmak için önbelleği sildiyse sayfa ağdan gelir; önbellek arkada yeniden doldurulur.
  if (page && !refill) { refill = precache().catch(() => {}).then(() => { refill = null; }); e.waitUntil(refill); }
  return fetch(req);
}

// Yazı tipleri: önce önbellek, arkada tazele. İlk açılıştan sonra internetsiz de aynı görünür.
function font(req, e) {
  const net = caches.open(FONTS).then((c) => fetch(req).then((res) => { if (res && (res.ok || res.type === 'opaque')) c.put(req, res.clone()).catch(() => {}); return res; }));
  e.waitUntil(net.catch(() => {}));
  return caches.open(FONTS).then((c) => c.match(req)).then((hit) => hit || net);
}

self.addEventListener('fetch', (e) => {
  const req = e.request; if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin === self.location.origin) e.respondWith(local(req, url, e));
  else if (url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com') e.respondWith(font(req, e));
});
