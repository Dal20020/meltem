// Meltem: çevrimdışı önbellek ve güncelleme.
// Aşağıdaki üç sabiti tools/stamp.py yazar; elle değiştirme. Her yayından önce:  python3 tools/stamp.py
const VERSION = '30.12.2026 17:01';
const CONTENT = '73e7bba1441224cc';
const FILES = [["index.html","90521cbe94d2a6312bc47492997fdbbdffd380156da8b0211f0a8d758cf6e951"],["manifest.webmanifest","6c837bab38caee7a0dc6e466d610e83916f639317c42fa5bd3297c8a577a0cc6"],["vendor/three.module.min.js","08fd7545d13d2c7fb65ab691530a802dafefd638596501854f267d0fb13c39e7"],["js/audio.js","28a694cdc1115b3325ce62221b1a17ab5dbf2a6d8b851a437dc3f92d8f817aa1"],["js/boatmodel.js","10b7fd43398d52bea44b0892a76ce62d080e6c7a0c790c75d69b0996b4aa91d4"],["js/chart.js","1c194a4f3a4cee8e6d720867155f6d1d9439ea680470e1e2010b5837fd6e2452"],["js/geo.js","9f4ccdf71f18d58a1c370bdf303a354b3648954ecaf85db31ffa4824650a4af9"],["js/geodata.js","e52ff2f887d5e076025de7b3ae63274d02556623d3b077e271fc31e60667e0bd"],["js/geodem.js","718efc479457a987edd5ee594ee2661aa79b6c859395d653cc3fe98499203fbd"],["js/hull.js","68e414b67e769e930e1ac4e0d2d9f4bb6a5a2033c2eaa7315031f9414cdbdec1"],["js/landmarks.js","076c957adc2f4a411ee08f27109ad0df81d2550c5c9416deb4dc2ecd5e0698e7"],["js/lib.js","a3a0434f6d05edd0fa6547d73a319d64ddf277cc51199fd7f994e444e1bf5abf"],["js/main.js","39f62b14f819616de899b7d055070ddeb1175414ea82871be4d4bc64a2352ab3"],["js/particles.js","f3c98d2bc7c7c09d3dafbe125982f705cc6e0308474de523c2c1d48cd1b91448"],["js/physics.js","5ac832003dfb5efe3225bd07ad8a7b4cf2d7ee9eb94d8b141f299e753b7736f9"],["js/post.js","48e53bba98ba543e37b6b7a2896b473016285901ca27389c89e8b4053dde11f6"],["js/prims.js","a059190e59059a0f5db87deb7faa8c26049681cb740e3a3ad04e62dc3dd2e083"],["js/rig.js","9430355dc86972fb37ebac9707913b6f92dc2db80e337fe6568c7ded6f5c4d32"],["js/rt.js","50cc57ccbee81f66489c7a8a884f8953f927bfaa796cf3e460dc8c6079e8ab5c"],["js/sky.js","cf82b0dbd516cc546f1333796988c9c3b40ca4a69f4237e88ce0f7ee715103fb"],["js/terrain.js","78fb127715aacc48b8b6dc75f721c432452dcc6fa12f2afbc187254b822e1d5d"],["js/textures.js","92f39108035c968666e5c3167a604cb269b9aed954f37189e68d55c7c7fbaf4b"],["js/town.js","0e732f86fc54646fb0dc05ba8598668eb20ebb03648a986eaa4e8cc5aa0a6e4c"],["js/tutorial.js","89e76bd3df00438cee47800ae24837a83cc2d1884d3a403d75b3c5a7d4bcd6c2"],["js/ui.js","b59e40f99c3d1d0d3283af42432cbb7a9173d7117b5e268d8df71caf3c2205f9"],["js/water.js","ac1061228bf9f5887472710c0c8edd3ea5fdfbb56194bdaeababe62160e565cc"],["js/waves.js","12475c81675c26b0140d9d8d681a42d157c2758ad4cd268579f6acf5fdb9799b"],["js/world.js","780a4aaf1a631a721a7ddcb17fc5fe95e9dc090869bf3326260305980a2e320a"],["icons/icon-180.png","53ec6c4e04f53bdfe4489fafce401d146aec10172951c3666f54ece73a345ca1"],["icons/icon-192.png","93430c5058fcf5d29f45fadf6ddb51a453091ab90770fd206da3faacd78ddcbe"],["icons/icon-512.png","808ef4573fb8a3a7d49862c138eda86104ae257d78b7967ba2e1088528391e75"]];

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
