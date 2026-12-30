// Meltem: çevrimdışı önbellek ve güncelleme.
// Aşağıdaki üç sabiti tools/stamp.py yazar; elle değiştirme. Her yayından önce:  python3 tools/stamp.py
const VERSION = '30.12.2026 20:44';
const CONTENT = '9c0969bc5e10ac4d';
const FILES = [["index.html","3db9650e2c0e5a76719551ee4146da5d55179bbefc65b325430c1eff5b45359b"],["manifest.webmanifest","6c837bab38caee7a0dc6e466d610e83916f639317c42fa5bd3297c8a577a0cc6"],["vendor/three.module.min.js","08fd7545d13d2c7fb65ab691530a802dafefd638596501854f267d0fb13c39e7"],["js/audio.js","28a694cdc1115b3325ce62221b1a17ab5dbf2a6d8b851a437dc3f92d8f817aa1"],["js/boatmodel.js","de6283bf0c9be3598cb8ea185c6fc581efc79d1c497d8b1bfb6b88ecf1919292"],["js/boats.js","d20007be58442d8a71da058c5246e067710f4783d32c3b86ebbf139c19324db7"],["js/chart.js","1c194a4f3a4cee8e6d720867155f6d1d9439ea680470e1e2010b5837fd6e2452"],["js/geo.js","9f4ccdf71f18d58a1c370bdf303a354b3648954ecaf85db31ffa4824650a4af9"],["js/geodata.js","e52ff2f887d5e076025de7b3ae63274d02556623d3b077e271fc31e60667e0bd"],["js/geodem.js","718efc479457a987edd5ee594ee2661aa79b6c859395d653cc3fe98499203fbd"],["js/hull.js","7c2b44ddf7206ed7f3e064dbaa45ef917353d5171667a49c5270068fe1923f43"],["js/landmarks.js","076c957adc2f4a411ee08f27109ad0df81d2550c5c9416deb4dc2ecd5e0698e7"],["js/lib.js","a3a0434f6d05edd0fa6547d73a319d64ddf277cc51199fd7f994e444e1bf5abf"],["js/main.js","b55d1c0fc165f4745dc3c28d78a30941b6c26ba206b8dd3dd1e703f8d7c7cce4"],["js/ocean.js","27b149b1cd1b520c2ab5953039d88c0628a54e4ba9bb47c335ebeb0d781f010d"],["js/oceanworker.js","d583a291bc1c7155a90ab551ea92e949abafb4233ee4ebefed7ce204d449e180"],["js/particles.js","76ad8ffd3d613d061dba9b81a15e0978f21f0768a1e662ec71d05eff61905ff4"],["js/physics.js","dad48df214d19886c81dc9d0d510c3ef61d42aafacd90d2786d2b8d1efecda2f"],["js/post.js","5213fa77ab22995f72235b59edda69688f9bd8b05abf89e0bd665b29207a9893"],["js/prims.js","a2f5af88cdd0ccb875db37948cbb591277ab9f7328b28da847f25fa3e52d8f34"],["js/rig.js","30c2add6ebb2a986dab6061926feb4ab8d503a37db364a5ec43c5dea05e0f1c9"],["js/rt.js","3958a21e2693857b0e8e9dca1762df7724d06cc4f172735e8be7eebd91145b22"],["js/sky.js","3dc816aaa4b5e93a1422a763d59a0929e46f84ba74aad188190dd8a221f0ff0e"],["js/terrain.js","78fb127715aacc48b8b6dc75f721c432452dcc6fa12f2afbc187254b822e1d5d"],["js/textures.js","f9ae16e9e28fd24c5f41640fa0f549d2f1a2f9674d567b30ccaa95a52af69f65"],["js/town.js","501a3ad1dbc6727d1e2e7ec3a66ea3955ea1a198bc5d6cbf0f755bc8d7df200a"],["js/tutorial.js","89e76bd3df00438cee47800ae24837a83cc2d1884d3a403d75b3c5a7d4bcd6c2"],["js/ui.js","045a3432ea718d94c28a57737dd3fb31b1cc69897220505ab40eb7955a9eb829"],["js/water.js","391e919cf944ca928c2ed496fe08e1456db9d744d48f6658d0d9fc62b62d9c80"],["js/waves.js","11f4c33cdc5c0f2ce8b4ced9b1d5823aaa959ffa86160dba154708c38b6844eb"],["js/world.js","597eeab9170c9589073d296ea563b7f3a924daa66e59bb15b9d6a0508dcc6f32"],["icons/icon-180.png","53ec6c4e04f53bdfe4489fafce401d146aec10172951c3666f54ece73a345ca1"],["icons/icon-192.png","93430c5058fcf5d29f45fadf6ddb51a453091ab90770fd206da3faacd78ddcbe"],["icons/icon-512.png","808ef4573fb8a3a7d49862c138eda86104ae257d78b7967ba2e1088528391e75"]];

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
