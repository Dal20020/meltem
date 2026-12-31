// Meltem: çevrimdışı önbellek ve güncelleme.
// Aşağıdaki üç sabiti tools/stamp.py yazar; elle değiştirme. Her yayından önce:  python3 tools/stamp.py
const VERSION = '31.12.2026 18:47';
const CONTENT = 'a58cb1844343e57b';
const FILES = [["index.html","1d10a5562ad8ee7cf6c8f2125c1d0c39b195ce1988cce6d4e7a91b0d040a8271",56123],["manifest.webmanifest","bd326c3e2186137ea057eded680ebd46c792bcf1d552b7e0a3541b0d381defe1",902],["vendor/three.module.min.js","08fd7545d13d2c7fb65ab691530a802dafefd638596501854f267d0fb13c39e7",691648],["js/anit.js","bf6001007c6b18569d7a0108c606d2dd5e3b3d22e273a0c7132bc3b8543fedee",13105],["js/assets.js","fa0d50e522d22c511ea4beec0a3284863def03760a9a5403a36ba0dedef26fc2",4187],["js/audio.js","8cdf5ac74d78959fc79380a97a167ad99685c077679a449a921b0d0af25b1013",6412],["js/balon.js","8001f72cb0d2b74e2e7bc63d748e3f8d31cf43f8aafb4081505d10d55fee9b43",10684],["js/balonbez.js","6038bd90f8c81a9b37796f2a436ef90bc9ff395dcda139db5c55a5bec54c5dcc",11432],["js/balonciz.js","8ce86d111cdfd20a1d4c94c40cadb59fbbf2bbae3aedb4281b23888129f0fc59",11202],["js/boatmodel.js","a2bc93c3f3e46d5691d2ca5c1ea337417365e223ec84dc7b6d57c80b372ac0f9",61392],["js/boats.js","2c92270b120c8344c9c874fd575036817fcaac0dbba968f5e3e45ccb3425a8f7",26516],["js/catisma.js","8c4ab3bbac6691c8ef5d5d62ee680c53297ff0d6c8c27c2d9e3040e94ddcc0ef",14627],["js/chart.js","1c194a4f3a4cee8e6d720867155f6d1d9439ea680470e1e2010b5837fd6e2452",14438],["js/donanim.js","c85b2aab59bf579fd6c4173661f0922cacc87122aa8fbe6cde9c263abbdfdeb1",51251],["js/flora.js","02627661bd74c65c1b171f70fe38deaafe00c1d7d9d79e73d5a5e3b4cf6ad28a",22259],["js/gemici.js","514bc9da969f33e76030204355fc92c1dcea9bbcf9381e0b7fcf478d31578abb",51415],["js/geo.js","e1206d7550ed136f3671eb7e9b844c79b0873885ca1e22fc794266d640fa74cb",30065],["js/geodata.js","e52ff2f887d5e076025de7b3ae63274d02556623d3b077e271fc31e60667e0bd",114224],["js/geodem.js","718efc479457a987edd5ee594ee2661aa79b6c859395d653cc3fe98499203fbd",1230190],["js/govde.js","38f01115990302cccd2b7638f783c206cf58337b8a51121032f8000fca7736ce",8114],["js/guverte.js","7ef87cb2fad92603b229eba2910fa2479f7beaa220045d599fd31dec8dd11247",20669],["js/hull.js","da46d70a5530cb16c8dc0953ef00ccb9c8688514f3585d0517de3457b8f319d8",6438],["js/jeo.js","12468d3a5c62bb041f612eec00562018d28e4f70be78f637da56ae2a97e126ce",5717],["js/kasaba.js","c64cc8b3481b06ce97bdd95f8e5f445bfb16aaf713a09825648e00e63491b5de",13795],["js/kiyi.js","444206fff64aadbb4f2e3646f2e381ea047d1413329bac71d8f5532d503b5555",11004],["js/landmarks.js","ff96db438711addb583a9410b21362c1a8cfd3f2f43c8ed5aff0e981e369562f",12168],["js/lib.js","2bc755893c7c170e046cc7e535935d62f4d10bb991c5546f6e59afa6f00344f5",4657],["js/main.js","df53772f000f312a10091ad9837053e032b39409ed04e97dd0586989ec278eb7",82541],["js/murettebat.js","74a90f59680abc5e976db15580468fb9f078f39e8c1810c12d71fa9461b44938",28195],["js/ocean.js","9fe9963963d55e3cbed1122522b65ad36c3cb706a5e065d103703e4e0bef7946",26024],["js/oceanworker.js","451de134f0dac5a67110a0c34116d26b9253757bcccecd21b5abda419c9730ef",861],["js/particles.js","87e06677881467ca1376becbe1babbb0ecfb42ccc622547d0232256c9078cc81",12698],["js/physics.js","854bafd4afca3c54281ac37c799a86ba0fe3ec21743c2e35f6ce65a41a686308",44217],["js/post.js","00ed1bed1820acb360b52cc37d218cdd7622da7e316e3dc7df59ab8f25ce85cc",28905],["js/prims.js","ef8a6cf59ee8787a8bcde3d9566a4637dded45e5ad05b8cf7b981744fdfb6e64",32302],["js/relief.js","9b342bcda284641f419f086da12650d6be75dc94c0ac39cc8b2666d602e19e23",21533],["js/rig.js","266560780ba48fbea884f8bf6d1c96b272fbfdd9f010c4898e18c240042a5290",37033],["js/rt.js","08dc1c5cf6cd6aff398af70c1826376cda83bf5536c15a2f1ed834938a72b4b7",11085],["js/sky.js","7614704f59ff662567933ae5b10d330376659c790b196be3aec2e104af16d1aa",21658],["js/sokak.js","fa8fc186528309a348b50c6ac1239d0b5001664713e9ad9bd160d4f7d8dfebdb",39484],["js/terrain.js","e3f7d9a9acb0d3d22f07fd69c3089eaa10aaca0821fbd16eaafbaef9eda5b7df",26668],["js/textures.js","a14015278b55a2c55fc965df53f75522f6cd44204afd60edee5c03c0f7aadc55",71885],["js/town.js","dafb7b539405e22b29f537d98b916169823c269c4afd8fe3d144114c82509891",33942],["js/tutorial.js","6d483b91bc754317c07fed572ae29d2f3146af6fa6ffd6cc4d59d79f60034056",86947],["js/ui.js","2e5a357478c21e10d82ec79cbc8f6f66cdc1b3efd1d4da47c2fa7a67941c4114",57001],["js/water.js","7fd43d04f991e3c8dbb3d482ec01414baa31d8a1d4b273549eb21fbfa771ff7d",28293],["js/waves.js","896de7264094a59905b9a83f3a51ac080c4c6bc07e58b7b44c4aa1957844d77f",15125],["js/world.js","90e8724946edccc0eb29b174a30ff9cb57d868d89c78eed617f72e4e7601a781",16085],["js/yelkenliler.js","a6e53d52cac71cc6f5a33df72653f9efaa2d6e3ba054d9f9a9f01923c3a3a549",9873],["icons/icon-180.png","53ec6c4e04f53bdfe4489fafce401d146aec10172951c3666f54ece73a345ca1",13111],["icons/icon-192.png","93430c5058fcf5d29f45fadf6ddb51a453091ab90770fd206da3faacd78ddcbe",14248],["icons/icon-512.png","808ef4573fb8a3a7d49862c138eda86104ae257d78b7967ba2e1088528391e75",51766],["assets/bitki.json","2f6cdea678264a83899bef26bca746ce26fd36da65a6ce4853948b35e0ab7366",2051],["assets/bitki_a.webp","3c8c59da0f2c71df39012491074a6d509a03424d8264c6435231b75db56cb004",735814],["assets/bitki_b.webp","b14c23f142c3183ab9435565c02daa59bea807e38cfadfa8e36d29020eceb911",650156],["assets/bitki_c.webp","8059090fc8b313c3d1760f312f6374de23eefb0d41f20e1fc5283fcb3d480b50",936352],["assets/insan.json","0de366baba5534010f096b72af45f278503d7c397d6c0857258d217cf16428c2",710026],["assets/kasaba.json","4ad28629bbbbf5ec1497f4fda0b3ae097538647b53faceb1b468eab26a48e9ca",1246856],["assets/kaya.json","e052416dcd2d7db7a2ca42e6daa66d7313afdec6bd75e174f8e2b7d1951feaac",24199],["assets/tekneler.json","d015ff4de2061326e8b10000883779e1548ba64d48ed9c2669ba74adb82abc40",2283336],["assets/tekneler.webp","4c963640366df3d595d1136f625dedff5bcaded8f27fcaaf1c7d713966fe8c88",194292],["assets/yapi_a.webp","ccfde620970edca33df09ee4e77c35c54d23898b09b584a3cc5b6e4fd36a6616",133344],["assets/yapi_n.webp","73f3da313f2878ef18f51d761235e4fcbcb29ac8a718f16ee2cb5feec415ae53",96414],["assets/zemin_a.webp","82c208af900cb604923f9f390bd07aeb64bc2315d3191fb917f2b5afe641b753",1879154],["assets/zemin_h.webp","a94d24f0de4a62e425747b3e47704203f0138ac73f4b6c7ff7384dc89088e798",1347622],["assets/zemin_n.webp","5f20fbc9f754e0d8eb24253bef2154ea63cafa20ce17ffa47619bc35d2fe9d18",514758]];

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
  // Sayfa da aynı önbelleğe indiriyor olabilir (index.html, güncelleme bölümü): sondan başlanır, her dosyadan önce yeniden bakılır.
  // Bir dosya inmezse kurulum bu kez iptal olur ama inenler kalır; sonraki deneme yalnız eksikleri indirir.
  const sira = FILES.slice().reverse(); let hata = null;
  const calis = async () => {
    while (sira.length && !hata) {
      const [path, sum] = sira.shift(), key = new Request(path);
      try {
        if (await c.match(key) || await reuse(path, sum)) continue;
        const res = await fetch(path + '?yeni=1&v=' + sum.slice(0, 12), { cache: 'no-store' });
        if (!res.ok) throw new Error(path + ': ' + res.status);
        const body = await res.arrayBuffer();
        if (hex(await crypto.subtle.digest('SHA-256', body)) !== sum) throw new Error(path + ': içerik bu sürümle uyuşmuyor');
        const headers = new Headers(); const type = res.headers.get('content-type'); if (type) headers.set('content-type', type);
        await c.put(key, new Response(body, { status: 200, headers }));
      } catch (err) { hata = err; }
    }
  };
  await Promise.all([calis(), calis(), calis()]); if (hata) throw hata;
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
  if (url.searchParams.has('yeni')) return;      // güncelleme indirmesi: önbelleğe bakmadan ağdan
  if (url.origin === self.location.origin) e.respondWith(local(req, url, e));
  else if (url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com') e.respondWith(font(req, e));
});
