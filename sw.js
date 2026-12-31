// Meltem: çevrimdışı önbellek ve güncelleme.
// Aşağıdaki üç sabiti tools/stamp.py yazar; elle değiştirme. Her yayından önce:  python3 tools/stamp.py
const VERSION = '31.12.2026 14:00';
const CONTENT = '7437aa82c4f6707e';
const FILES = [["index.html","2eefc30d0b985473deb8b8968271142f90a4db62a05895cb5c79ed1ae11942db"],["manifest.webmanifest","6c837bab38caee7a0dc6e466d610e83916f639317c42fa5bd3297c8a577a0cc6"],["vendor/three.module.min.js","08fd7545d13d2c7fb65ab691530a802dafefd638596501854f267d0fb13c39e7"],["js/anit.js","bf6001007c6b18569d7a0108c606d2dd5e3b3d22e273a0c7132bc3b8543fedee"],["js/assets.js","fa0d50e522d22c511ea4beec0a3284863def03760a9a5403a36ba0dedef26fc2"],["js/audio.js","16397276289dd1ae3bf432b9beb712d2ec04e2973409e3c8aaaaba57fb703a5b"],["js/boatmodel.js","19f4eed60164d650450ba013d5c8e3fd35740e90e86ea5c49100e5ca4f525cb6"],["js/boats.js","6a43ba637113beb1266db49555041e429f6e0f84a3eff90b3cfb92f78e5e6a17"],["js/chart.js","1c194a4f3a4cee8e6d720867155f6d1d9439ea680470e1e2010b5837fd6e2452"],["js/donanim.js","9e3c5428155a81c5b884b0035de20b40554ce14596944355c40909836bcc58cc"],["js/flora.js","02627661bd74c65c1b171f70fe38deaafe00c1d7d9d79e73d5a5e3b4cf6ad28a"],["js/geo.js","e1206d7550ed136f3671eb7e9b844c79b0873885ca1e22fc794266d640fa74cb"],["js/geodata.js","e52ff2f887d5e076025de7b3ae63274d02556623d3b077e271fc31e60667e0bd"],["js/geodem.js","718efc479457a987edd5ee594ee2661aa79b6c859395d653cc3fe98499203fbd"],["js/govde.js","38f01115990302cccd2b7638f783c206cf58337b8a51121032f8000fca7736ce"],["js/guverte.js","7ef87cb2fad92603b229eba2910fa2479f7beaa220045d599fd31dec8dd11247"],["js/hull.js","da46d70a5530cb16c8dc0953ef00ccb9c8688514f3585d0517de3457b8f319d8"],["js/jeo.js","12468d3a5c62bb041f612eec00562018d28e4f70be78f637da56ae2a97e126ce"],["js/kasaba.js","c64cc8b3481b06ce97bdd95f8e5f445bfb16aaf713a09825648e00e63491b5de"],["js/kiyi.js","444206fff64aadbb4f2e3646f2e381ea047d1413329bac71d8f5532d503b5555"],["js/landmarks.js","ff96db438711addb583a9410b21362c1a8cfd3f2f43c8ed5aff0e981e369562f"],["js/lib.js","2bc755893c7c170e046cc7e535935d62f4d10bb991c5546f6e59afa6f00344f5"],["js/main.js","d971925a7cffd97cc5b759a25b1128a1858889c0ee221ab6b52996195ce5e46b"],["js/murettebat.js","62b5c7df3f427d3eddc7b5a0adda2e3b72ff8cc6aa1c521f9e320d52fabae836"],["js/ocean.js","9fe9963963d55e3cbed1122522b65ad36c3cb706a5e065d103703e4e0bef7946"],["js/oceanworker.js","451de134f0dac5a67110a0c34116d26b9253757bcccecd21b5abda419c9730ef"],["js/particles.js","0abcaa5ad799c36200dc32cd949518186e43f41b938165b217a33cf277a03843"],["js/physics.js","4eb9775b8a79d3f61e71c0e1e35f020033c10851505007a1f5a9ea5cf52e4bcd"],["js/post.js","35217b007e82c8170144ccc39bb0a3fbe118389b2eb04ca4a37ceeb23c6c7644"],["js/prims.js","ef8a6cf59ee8787a8bcde3d9566a4637dded45e5ad05b8cf7b981744fdfb6e64"],["js/relief.js","9b342bcda284641f419f086da12650d6be75dc94c0ac39cc8b2666d602e19e23"],["js/rig.js","a071f43f2856453f90268900b23958414de63e3f0a5454e64e9179d15cef5350"],["js/rt.js","756d78e098e7efd8c375f996d60c3f6435391bf1901b7b4d93655ca597f873b6"],["js/sky.js","c0f282150c9cdab0ec3471e6dc822438e43a23e6f06479c84f2b439cf7201234"],["js/sokak.js","fa8fc186528309a348b50c6ac1239d0b5001664713e9ad9bd160d4f7d8dfebdb"],["js/terrain.js","e3f7d9a9acb0d3d22f07fd69c3089eaa10aaca0821fbd16eaafbaef9eda5b7df"],["js/textures.js","875e43c78f0fd3f087ed2d88f43d5263ec716fa0138388c8713ab99d1f918551"],["js/town.js","dafb7b539405e22b29f537d98b916169823c269c4afd8fe3d144114c82509891"],["js/tutorial.js","7a2f15d40ecc64c0f73b9379b1bad685cb29a24cc30224131114e84d54595c6f"],["js/ui.js","28a003c78cfda7aa9862f3f118237f73a856643b10b1b918f3220653eecab834"],["js/water.js","7fd43d04f991e3c8dbb3d482ec01414baa31d8a1d4b273549eb21fbfa771ff7d"],["js/waves.js","896de7264094a59905b9a83f3a51ac080c4c6bc07e58b7b44c4aa1957844d77f"],["js/world.js","7049de5866e2d4384bd821c79c76f7d6240d4808615c705f94d9f8f0957e94b2"],["js/yelkenliler.js","a6e53d52cac71cc6f5a33df72653f9efaa2d6e3ba054d9f9a9f01923c3a3a549"],["icons/icon-180.png","53ec6c4e04f53bdfe4489fafce401d146aec10172951c3666f54ece73a345ca1"],["icons/icon-192.png","93430c5058fcf5d29f45fadf6ddb51a453091ab90770fd206da3faacd78ddcbe"],["icons/icon-512.png","808ef4573fb8a3a7d49862c138eda86104ae257d78b7967ba2e1088528391e75"],["assets/bitki.json","2f6cdea678264a83899bef26bca746ce26fd36da65a6ce4853948b35e0ab7366"],["assets/bitki_a.webp","3c8c59da0f2c71df39012491074a6d509a03424d8264c6435231b75db56cb004"],["assets/bitki_b.webp","b14c23f142c3183ab9435565c02daa59bea807e38cfadfa8e36d29020eceb911"],["assets/bitki_c.webp","8059090fc8b313c3d1760f312f6374de23eefb0d41f20e1fc5283fcb3d480b50"],["assets/insan.json","0de366baba5534010f096b72af45f278503d7c397d6c0857258d217cf16428c2"],["assets/kasaba.json","4ad28629bbbbf5ec1497f4fda0b3ae097538647b53faceb1b468eab26a48e9ca"],["assets/kaya.json","e052416dcd2d7db7a2ca42e6daa66d7313afdec6bd75e174f8e2b7d1951feaac"],["assets/tekneler.json","d015ff4de2061326e8b10000883779e1548ba64d48ed9c2669ba74adb82abc40"],["assets/tekneler.webp","4c963640366df3d595d1136f625dedff5bcaded8f27fcaaf1c7d713966fe8c88"],["assets/yapi_a.webp","ccfde620970edca33df09ee4e77c35c54d23898b09b584a3cc5b6e4fd36a6616"],["assets/yapi_n.webp","73f3da313f2878ef18f51d761235e4fcbcb29ac8a718f16ee2cb5feec415ae53"],["assets/zemin_a.webp","82c208af900cb604923f9f390bd07aeb64bc2315d3191fb917f2b5afe641b753"],["assets/zemin_h.webp","a94d24f0de4a62e425747b3e47704203f0138ac73f4b6c7ff7384dc89088e798"],["assets/zemin_n.webp","5f20fbc9f754e0d8eb24253bef2154ea63cafa20ce17ffa47619bc35d2fe9d18"]];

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
  // Önceki sürümün önbelleği: içeriği değişmemiş dosya yeniden indirilmez, oradan alınır (güncelleme yalnız değişeni indirir).
  const old = []; for (const k of await caches.keys()) if (k.startsWith('meltem-') && k !== CORE && k !== FONTS) old.push(await caches.open(k));
  const reuse = async (path, sum) => {
    for (const o of old) { const r = await o.match(new Request(path)); if (!r) continue; const b = await r.clone().arrayBuffer(); if (hex(await crypto.subtle.digest('SHA-256', b)) === sum) { await c.put(new Request(path), r); return true; } }
    return false;
  };
  try {
    await Promise.all(FILES.map(async ([path, sum]) => {
      if (await reuse(path, sum)) return;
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
