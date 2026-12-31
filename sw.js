// Meltem: çevrimdışı önbellek ve güncelleme.
// Aşağıdaki üç sabiti tools/stamp.py yazar; elle değiştirme. Her yayından önce:  python3 tools/stamp.py
const VERSION = '01.01.2027 00:56';
const CONTENT = 'c2e46394c73ba976';
const FILES = [["index.html","5f8f6d0b6ac12050dfccdbb411eee20d4dc44ccc11b6c2ecc5998568cecb048b",69174],["manifest.webmanifest","bd326c3e2186137ea057eded680ebd46c792bcf1d552b7e0a3541b0d381defe1",902],["vendor/three.module.min.js","08fd7545d13d2c7fb65ab691530a802dafefd638596501854f267d0fb13c39e7",691648],["js/anit.js","bf6001007c6b18569d7a0108c606d2dd5e3b3d22e273a0c7132bc3b8543fedee",13105],["js/assets.js","fa0d50e522d22c511ea4beec0a3284863def03760a9a5403a36ba0dedef26fc2",4187],["js/audio.js","1926c83d4ecbc7b0bc4564c204b5e575d48fdbba46a90997c62f8848d3b67936",7878],["js/balon.js","8001f72cb0d2b74e2e7bc63d748e3f8d31cf43f8aafb4081505d10d55fee9b43",10684],["js/balonbez.js","6038bd90f8c81a9b37796f2a436ef90bc9ff395dcda139db5c55a5bec54c5dcc",11432],["js/balonciz.js","8ce86d111cdfd20a1d4c94c40cadb59fbbf2bbae3aedb4281b23888129f0fc59",11202],["js/boatmodel.js","e368ffb9dfcf580d7cec5debecbd65ba5ff0604249fcc751acbc67c4f9faa68f",61265],["js/boats.js","379caf8c19d3a70600526e014923992296854426f363986a074f77585c4a6f82",26626],["js/canli.js","b903e955e93228210e3ad0803cf5c04c157885d6281affe136364fb3f76aa40c",20302],["js/catisma.js","1a066509c4065f1076b8845c244b78b65aeb4ea6f0d760503bfe27bd23cf6ae6",15407],["js/chart.js","5c02b0ee45d2597fc165991542ad42be7b921438b464dd3eb55c98b90d660f1b",21824],["js/donanim.js","c85b2aab59bf579fd6c4173661f0922cacc87122aa8fbe6cde9c263abbdfdeb1",51251],["js/flora.js","02627661bd74c65c1b171f70fe38deaafe00c1d7d9d79e73d5a5e3b4cf6ad28a",22259],["js/gemici.js","bded470d0ff82375cb72eb037b6e16defb82d939c4fd746b93174349b727b788",59840],["js/gemiler.js","eb54dc130cca35900de08c9fd80e6e392fd26b935beba558dfa0d93d81d79d77",22220],["js/geo.js","86e2239e7bb4895f97f09fff89eda83cc9a2af171ecf534f7530b38b7772198d",31491],["js/geodata.js","e52ff2f887d5e076025de7b3ae63274d02556623d3b077e271fc31e60667e0bd",114224],["js/geodem.js","718efc479457a987edd5ee594ee2661aa79b6c859395d653cc3fe98499203fbd",1230190],["js/gorev.js","b95fd28528c0e573d4dc2f197f0b61adab208f143c538895124ddb1d69aed209",17406],["js/govde.js","38f01115990302cccd2b7638f783c206cf58337b8a51121032f8000fca7736ce",8114],["js/guverte.js","7ef87cb2fad92603b229eba2910fa2479f7beaa220045d599fd31dec8dd11247",20669],["js/halat.js","048a369e6beb299fe0971d78fa746307a10752a19a95fee87a0c18f0af085916",20090],["js/hull.js","da46d70a5530cb16c8dc0953ef00ccb9c8688514f3585d0517de3457b8f319d8",6438],["js/jeo.js","12468d3a5c62bb041f612eec00562018d28e4f70be78f637da56ae2a97e126ce",5717],["js/kasaba.js","c64cc8b3481b06ce97bdd95f8e5f445bfb16aaf713a09825648e00e63491b5de",13795],["js/kayalar.js","442d47b22de060aee3eae3181db9f042d930f77874c1da129690c828a128c891",14204],["js/kiyi.js","bbb8f12506e8079facfdbcc7c71410c4e79c10cfee8e70c3318dd66e30f0c6ce",11009],["js/landmarks.js","82e42e02b626838844aa5a6a3693522a98d56ecf377cd5ad4cb1921ab43071eb",12874],["js/lib.js","2bc755893c7c170e046cc7e535935d62f4d10bb991c5546f6e59afa6f00344f5",4657],["js/main.js","94047151351d08b8a14b0295662763282b88951f0cf857050b6ddfb84111874d",99080],["js/murettebat.js","52e15e838a6ee2ebb51812d244bb94490fb71da4df35c5fb07818d3285716fcf",29787],["js/ocean.js","89b4ccfa568b1c4081a4ba7fe883045c80014fe9dbd94c41eb8919580d456f63",26315],["js/oceanworker.js","451de134f0dac5a67110a0c34116d26b9253757bcccecd21b5abda419c9730ef",861],["js/particles.js","74f456ff0edbaf0e90c89b0e82c32c936a646837b00e83e061a49e2fefdd749f",13839],["js/physics.js","ad7639a7100f8eeff4d474819c3fbf33b57c09bc982c476e4d18cbb9fb9a3d48",46855],["js/post.js","00ed1bed1820acb360b52cc37d218cdd7622da7e316e3dc7df59ab8f25ce85cc",28905],["js/prims.js","ef8a6cf59ee8787a8bcde3d9566a4637dded45e5ad05b8cf7b981744fdfb6e64",32302],["js/relief.js","78c2adec9cca3ebc838d4d42a10b8e32b8af87982cafe94a39181f35d72b8b29",22656],["js/rig.js","bd086dcaa8c9d29231b780de6663cb9a490ec09f98ec85987af02bffe6c4ebb1",38155],["js/rt.js","08dc1c5cf6cd6aff398af70c1826376cda83bf5536c15a2f1ed834938a72b4b7",11085],["js/sekil.js","d2d5118ec3ded86f56e6caf38d6e4c30a641ac627b8cd9568cfdaabcc7735e40",17371],["js/sky.js","7614704f59ff662567933ae5b10d330376659c790b196be3aec2e104af16d1aa",21658],["js/sokak.js","0c96dd091d4ed26854f84a6fdb6c31121485de16753c3d858363f5662506cc97",40042],["js/sozluk.js","b7d86b943f078e8d576ef1e123978b471c8dd90d4a9d4f4f5eafa7f72b618fbf",15984],["js/takvim.js","1ce8fc7530dcdccf2384746eae84ef82bf5f61f4337cd1f88ce42af2dd79b2af",4649],["js/tarife.js","053af1fea03c39eb5c65dd11519216da3a98f41fbed5a423430110261d4520ac",6385],["js/terrain.js","2a948d78ea98bc3c9499f42b166f3d874e78ca54c02416467cb2503f0624e287",27109],["js/textures.js","a14015278b55a2c55fc965df53f75522f6cd44204afd60edee5c03c0f7aadc55",71885],["js/town.js","dafb7b539405e22b29f537d98b916169823c269c4afd8fe3d144114c82509891",33942],["js/tutorial.js","ce9c99a16e76ab600a4332021eff8490fb59cbfac130b023114d0fbce84d2454",107127],["js/ui.js","9d8657bf6a3d81937f028fe57185c1f31d3985c15e23b0079a62e8ba39183a53",68138],["js/water.js","39beddd137ddcf1b38a7d44c2b0c568699d4991b7ef98e81c54fb65d0cf7127c",29273],["js/waves.js","c4efe0a93c61a530fa77c7c7747127b5272d21eaa6fd3f121165f0ea01eb880b",15445],["js/world.js","21c0fde85c8ed6dd9b357971918b4d924737772430129bb9f48097eddf1ec985",16140],["js/yelkenliler.js","a6e53d52cac71cc6f5a33df72653f9efaa2d6e3ba054d9f9a9f01923c3a3a549",9873],["icons/icon-180.png","53ec6c4e04f53bdfe4489fafce401d146aec10172951c3666f54ece73a345ca1",13111],["icons/icon-192.png","93430c5058fcf5d29f45fadf6ddb51a453091ab90770fd206da3faacd78ddcbe",14248],["icons/icon-512.png","808ef4573fb8a3a7d49862c138eda86104ae257d78b7967ba2e1088528391e75",51766],["assets/bitki.json","2f6cdea678264a83899bef26bca746ce26fd36da65a6ce4853948b35e0ab7366",2051],["assets/bitki_a.webp","3c8c59da0f2c71df39012491074a6d509a03424d8264c6435231b75db56cb004",735814],["assets/bitki_b.webp","b14c23f142c3183ab9435565c02daa59bea807e38cfadfa8e36d29020eceb911",650156],["assets/bitki_c.webp","8059090fc8b313c3d1760f312f6374de23eefb0d41f20e1fc5283fcb3d480b50",936352],["assets/insan.json","fd4887f10e5fd11e422b9ad60b8105cc0c15466597571ecdd7d7b048ca27a983",725530],["assets/kasaba.json","4ad28629bbbbf5ec1497f4fda0b3ae097538647b53faceb1b468eab26a48e9ca",1246856],["assets/kaya.json","e052416dcd2d7db7a2ca42e6daa66d7313afdec6bd75e174f8e2b7d1951feaac",24199],["assets/tekneler.json","d015ff4de2061326e8b10000883779e1548ba64d48ed9c2669ba74adb82abc40",2283336],["assets/tekneler.webp","4c963640366df3d595d1136f625dedff5bcaded8f27fcaaf1c7d713966fe8c88",194292],["assets/yapi_a.webp","ccfde620970edca33df09ee4e77c35c54d23898b09b584a3cc5b6e4fd36a6616",133344],["assets/yapi_n.webp","73f3da313f2878ef18f51d761235e4fcbcb29ac8a718f16ee2cb5feec415ae53",96414],["assets/zemin_a.webp","82c208af900cb604923f9f390bd07aeb64bc2315d3191fb917f2b5afe641b753",1879154],["assets/zemin_h.webp","a94d24f0de4a62e425747b3e47704203f0138ac73f4b6c7ff7384dc89088e798",1347622],["assets/zemin_n.webp","5f20fbc9f754e0d8eb24253bef2154ea63cafa20ce17ffa47619bc35d2fe9d18",514758]];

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
