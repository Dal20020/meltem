// Meltem: çevrimdışı önbellek ve güncelleme.
// Aşağıdaki üç sabiti tools/stamp.py yazar; elle değiştirme. Her yayından önce:  python3 tools/stamp.py
const VERSION = '01.01.2027 11:05';
const CONTENT = 'cff33910343382ca';
const FILES = [["index.html","c254e18ec658da4bafe451e4ebf9e7c3f36350551341e6b3a1fa0916c7328059",73321],["manifest.webmanifest","bd326c3e2186137ea057eded680ebd46c792bcf1d552b7e0a3541b0d381defe1",902],["vendor/three.module.min.js","08fd7545d13d2c7fb65ab691530a802dafefd638596501854f267d0fb13c39e7",691648],["js/anit.js","bf6001007c6b18569d7a0108c606d2dd5e3b3d22e273a0c7132bc3b8543fedee",13105],["js/assets.js","01c5c2e579514a28c59f56910f80071f1937bf4d1db6b43323d014c3551c1307",5503],["js/audio.js","496a58e202e4c50e8397612708c00d299fd64c5978b772099d18baffbd7c00f2",20527],["js/bagla.js","8667869edc93384c9a0b50b2688dc61b97bc7120ab311a305d4a9b5e32f90daf",17844],["js/balon.js","8001f72cb0d2b74e2e7bc63d748e3f8d31cf43f8aafb4081505d10d55fee9b43",10684],["js/balonbez.js","6038bd90f8c81a9b37796f2a436ef90bc9ff395dcda139db5c55a5bec54c5dcc",11432],["js/balonciz.js","096a0cbabe8c14cf93ae55e2d172ec34afd9e0c234df78040b8bba9b802fedc2",12294],["js/boatmodel.js","494b546016dc96adf29716598f3b538671c92d127644d5a97438eab0bbc39893",65141],["js/boats.js","cdd8111ae28360ffc1860e6878788d4bf047ab612af3f58a38c3d7d722ef1598",26832],["js/bulut.js","34a60f822e140f676882bb956c9af41a38ef2882e20368d061e130563c5dc72b",11662],["js/canli.js","1d4b24ba8328878bbe6c4c830445d496b3a37466f9194be05d1eeec0652fb4b3",20845],["js/catisma.js","2ac0c18585690e4629c24b86e775d81e793c04db7eb43c86fddbc8909c0f68d2",15443],["js/chart.js","a244163c25c1bb024f4ecfc00f0127f0369b19c55477c17de2c13d27dec6f47d",22421],["js/donanim.js","289750ab2af0b0cea35e9a972b86f4b12d2dff8d97cf144985af26632e83a3ba",55336],["js/flora.js","02627661bd74c65c1b171f70fe38deaafe00c1d7d9d79e73d5a5e3b4cf6ad28a",22259],["js/gemibicim.js","5a4f22155f07ef64b2cee4b8075a3d946e92a6e79f91440c5d3eef79a088d0f5",23686],["js/gemici.js","b7c3c3f64e28ca78edc7813904fe14822d176a2c462e5a0a680f70555c5a3ada",61947],["js/gemiler.js","5c36e7920729558dc0034b749b18fc60a0be4efc6af39511d35a815b4575f620",14849],["js/geo.js","0f9d2f344eea5dfffc43854241831a3c508cae15ca0bafccbc60c1dd33771065",32418],["js/geodata.js","e52ff2f887d5e076025de7b3ae63274d02556623d3b077e271fc31e60667e0bd",114224],["js/geodem.js","718efc479457a987edd5ee594ee2661aa79b6c859395d653cc3fe98499203fbd",1230190],["js/golge.js","1e0b8e3b1e27ccc5b97a71f90b869e2e62610a119df80062d3904c32885e7d0e",3131],["js/gorev.js","4c82ae1a803f61bb360eb939d1ee552c13916a9e1e5c37c04540b39d437522cb",41681],["js/govde.js","38f01115990302cccd2b7638f783c206cf58337b8a51121032f8000fca7736ce",8114],["js/guverte.js","f34d9d82658331341b7e17f311da5ee90c01aae15c8cfa87f46b2e52d1140e8a",20669],["js/halat.js","79d5d59a692c8ec677908d0d0e15b87fc7b5d776bcd63ebfea007f658bc682ef",21547],["js/hull.js","da46d70a5530cb16c8dc0953ef00ccb9c8688514f3585d0517de3457b8f319d8",6438],["js/jeo.js","12468d3a5c62bb041f612eec00562018d28e4f70be78f637da56ae2a97e126ce",5717],["js/kasaba.js","c64cc8b3481b06ce97bdd95f8e5f445bfb16aaf713a09825648e00e63491b5de",13795],["js/kayalar.js","a3a1329a11c8e0e2d44ece25e9a1a9a9c7052c092556eddcb3673e6d18c18448",16949],["js/kiyi.js","e4b8830e35259d684fe23571c35a9826cee704124c9b672b10a67fdd4067d525",11828],["js/kumanya.js","9e351eb44a9213857771889d50fe0db28c33871a08f8f07e7f48f946001a357d",13562],["js/landmarks.js","d29890e9ed869306851478637d1b8c76f417bb13366a0ec988ee2d6035015a34",13229],["js/lib.js","2bc755893c7c170e046cc7e535935d62f4d10bb991c5546f6e59afa6f00344f5",4657],["js/main.js","680260234c9c10ba9255e8d103b503d0fe1f2f9dbdfb6b541edebfdbb8702e3b",106946],["js/mendirek.js","86ad9be2f24bb10533368fe4b49f322ae0f2528d78be88cedd53de34313eb19d",3664],["js/murettebat.js","31665e828171ff90278d971d5c4e8d3e6391d12db48f43c6f364fd372afcaa8b",29441],["js/ocean.js","89b4ccfa568b1c4081a4ba7fe883045c80014fe9dbd94c41eb8919580d456f63",26315],["js/oceanworker.js","451de134f0dac5a67110a0c34116d26b9253757bcccecd21b5abda419c9730ef",861],["js/particles.js","da4ca07f8cc5a6d8eff603bae437cc7ddfb3fed21e273060a19901fe51073e8f",15293],["js/physics.js","1a5fce99c51bd5902f7f62d4c22e45e73597882dff688a0278eec11b24b5d1d4",50254],["js/post.js","bafc0167e50a774f00787894ee20a155ea909127f053b59d556e5363a1743f62",30263],["js/prims.js","f9db62c5a450d37839e4d48e159cb9cbc26b1de7494c85dd24dd48b4cadea7cf",32438],["js/relief.js","07999f0d0d037a4ce4e50a80b1affd2f49f8e28464f396d1c7685799d3c2f467",22943],["js/rig.js","e7577c6547e0f2b08ef911a74e82089bfc7f14668274ee30984876ce2e1bde81",46540],["js/rt.js","957e5d9a82b5fe3bad9975b17db5fffe69810e97a0c5517833b586be778b6199",11112],["js/sekil.js","6241108aec9b42d7d520056874f0a8918dbab627ae80ec8d20b5ea3ae9f68516",21921],["js/sky.js","5c3f5b31f1da23068bfc4bed89daa7d98c6239a3ebbb5c13b85710d58933c0c4",22426],["js/sokak.js","98cc6ba2b44305f87211fe17179a115090cca37d9ba8ead84c5ca2b0c5fa77a0",51023],["js/sozluk.js","e09e1bc5f9f0748a11446a0d308235e59345b851c852480e78c1d9dc8b30b90d",17172],["js/takvim.js","1ce8fc7530dcdccf2384746eae84ef82bf5f61f4337cd1f88ce42af2dd79b2af",4649],["js/tarife.js","384d3aae709381f9ab95f9edab682b65a5f25e76731a5a3de7d4f75ed97e6ff1",6946],["js/terrain.js","ada820978c7c492621af8aa50d8f0621a4b2d885391b19cf670cd7f6f75ebd20",30265],["js/textures.js","d820c9c143b220b7673bfdfed261f80a71954358c74f8bcd714ec5ea377d16f9",78183],["js/town.js","a305ebaad4974c53892541741d6411c6f23acb60f35b93416359995ae5228c89",37402],["js/tutorial.js","8441f8e0a8bd3e1b6c40829a96ee595139484762b31842cff16a5915e9b116cd",123744],["js/ui.js","6499db855772be83b1b21364c162e28661c4f48e6a98b20db71749c97b2856f9",74314],["js/water.js","7fbf3d7d72ee5895abd6ec307d955b90d842871109947002fcd539aec8a8d118",33894],["js/waves.js","a08aa79cad372ef72ded53ddad8cbb1511fc9a707d61a5000910a491179c5828",15773],["js/world.js","8faf16c673b2eca092cfc291ba80417b40ccd4a5304904e1f70b638cee67c24a",16238],["js/yelkenliler.js","1ba399abf1d94129da32fe45258251f74a5e5011ee6d2168769d4950fe72f737",10745],["js/yildiz.js","8c31d244f5a5e77b7cb456a69d4271c2f57cf0b80e2a6a76f8b3d03c6f737623",7937],["js/yunus.js","f554dd72bffdd3f15ac3903e0eaeb01254d7470ce8ef349676a1a3fe2c4c8d3c",13250],["icons/icon-180.png","53ec6c4e04f53bdfe4489fafce401d146aec10172951c3666f54ece73a345ca1",13111],["icons/icon-192.png","93430c5058fcf5d29f45fadf6ddb51a453091ab90770fd206da3faacd78ddcbe",14248],["icons/icon-512.png","808ef4573fb8a3a7d49862c138eda86104ae257d78b7967ba2e1088528391e75",51766],["assets/bitki.json","2f6cdea678264a83899bef26bca746ce26fd36da65a6ce4853948b35e0ab7366",2051],["assets/bitki_a.webp","3c8c59da0f2c71df39012491074a6d509a03424d8264c6435231b75db56cb004",735814],["assets/bitki_b.webp","b14c23f142c3183ab9435565c02daa59bea807e38cfadfa8e36d29020eceb911",650156],["assets/bitki_c.webp","8059090fc8b313c3d1760f312f6374de23eefb0d41f20e1fc5283fcb3d480b50",936352],["assets/bulut3d.webp","ed008f42dca91efdc46de13dea513ae4743e6e1e274f3ee3d570c2ddb1fb0be2",165282],["assets/ekip.bin","9260e1dcd8a4eaf72dbe4a02e486baa4b12c0e6bbfae64856abfea225db9d66e",3724436],["assets/ekip_kis_dik.webp","c5e497720f0269c47772fcc468b714377558624f7be442cf66f1794e6e2b0c96",293932],["assets/ekip_kis_renk.webp","e5bd41fdc6fcbb100cdb43ab956b189a9e80d833254ceaa1048af41257727084",381606],["assets/ekip_yaz_dik.webp","89cae14ee55224ee26c6e2b56c3030771c563f045d1736cc23d9a895158a3305",200580],["assets/ekip_yaz_renk.webp","39d682af3d1e8e8531bda4f473ba27ee779e008e5a71f6336b5fb019349e109e",490536],["assets/halk.bin","f98ccd69a886769af79c391d731d82a2aa8a0d82a073bfff13fb32652089a290",302660],["assets/kasaba.json","4ad28629bbbbf5ec1497f4fda0b3ae097538647b53faceb1b468eab26a48e9ca",1246856],["assets/kaya.json","e052416dcd2d7db7a2ca42e6daa66d7313afdec6bd75e174f8e2b7d1951feaac",24199],["assets/ses.bin","0272356e16517cdaf086c8f5fa0502560721f3739700bdf01774a9f8f2391417",1900180],["assets/tekneler.json","d015ff4de2061326e8b10000883779e1548ba64d48ed9c2669ba74adb82abc40",2283336],["assets/tekneler.webp","4c963640366df3d595d1136f625dedff5bcaded8f27fcaaf1c7d713966fe8c88",194292],["assets/yapi_a.webp","ccfde620970edca33df09ee4e77c35c54d23898b09b584a3cc5b6e4fd36a6616",133344],["assets/yapi_n.webp","73f3da313f2878ef18f51d761235e4fcbcb29ac8a718f16ee2cb5feec415ae53",96414],["assets/yildiz.bin","8aaba7ebc694d3e388347e3f31ab76859261a819d844bf9d788897392f9edd45",30264],["assets/zemin_a.webp","82c208af900cb604923f9f390bd07aeb64bc2315d3191fb917f2b5afe641b753",1879154],["assets/zemin_h.webp","a94d24f0de4a62e425747b3e47704203f0138ac73f4b6c7ff7384dc89088e798",1347622],["assets/zemin_n.webp","5f20fbc9f754e0d8eb24253bef2154ea63cafa20ce17ffa47619bc35d2fe9d18",514758]];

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
