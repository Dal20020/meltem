// Arayüz: göstergeler, rüzgâr kadranı, yeke, halat şeritleri, menüler, etiketler, harita.
import { THREE, DEG, clamp } from './lib.js';
import { KN, pointOfSail, REEF_MARK, LINE_DEF, reefBlocked, BOAT } from './physics.js';
import { durum, engelSurer, yukKg, AD as HALAT_AD, buyukAd } from './halat.js';
import { initChart } from './chart.js';
import { SOZLUK, HALAT, SATIR, isaretle } from './sozluk.js';
import { sekil } from './sekil.js';

const $ = (id) => document.getElementById(id);
const pct = (v) => Math.round(v * 100) + '%';
export const LINE_UI = {
  mainP: { ad: 'ANA İSKELE', rc: 'rgba(29,63,138,0.7)', yan: 'p', travel: 250, fmt: (v) => v > 0.97 ? 'laçka' : pct(1 - v) },
  mainS: { ad: 'ANA SANCAK', rc: 'rgba(29,63,138,0.7)', yan: 's', travel: 250, fmt: (v) => v > 0.97 ? 'laçka' : pct(1 - v) },
  jibP: { ad: 'FLOK İSKELE', rc: 'rgba(179,32,42,0.7)', yan: 'p', travel: 230, fmt: (v) => v > 0.97 ? 'laçka' : pct(1 - v) },
  jibS: { ad: 'FLOK SANCAK', rc: 'rgba(28,138,76,0.7)', yan: 's', travel: 230, fmt: (v) => v > 0.97 ? 'laçka' : pct(1 - v) },
  halyard: { ad: 'MANDAR', rc: 'rgba(179,32,42,0.6)', travel: 440, fmt: pct },
  furl: { ad: 'SARMA', rc: 'rgba(74,120,200,0.8)', travel: 420, fmt: (v) => v < 0.03 ? 'açık' : pct(v) },
  vang: { ad: 'PUPA PALANGASI', kisa: 'PUPA<small>PALANGASI</small>', rc: 'rgba(22,24,28,0.8)', travel: 200, fmt: pct },
  balanc: { ad: 'BALANÇİNA', rc: 'rgba(130,140,150,0.75)', travel: 200, fmt: (v) => v < 0.03 ? 'laçka' : pct(v) },
  backstay: { ad: 'KIÇ ISTRALYA', rc: 'rgba(22,24,28,0.6)', travel: 200, fmt: pct },
  outhaul: { ad: 'ALT YAKA', rc: 'rgba(120,110,90,0.7)', travel: 200, fmt: pct },
  cunningham: { ad: 'KANİNGAM', rc: 'rgba(22,24,28,0.7)', travel: 200, fmt: pct },
  traveler: { ad: 'ARABA', rc: 'rgba(208,56,56,0.7)', travel: 200, fmt: (v) => v < 0.03 ? 'orta' : pct(v) },
  flokAraba: { ad: 'FLOK ARABASI', kisa: 'FLOK<small>ARABASI</small>', rc: 'rgba(208,56,56,0.7)', travel: 200, fmt: (v) => (v > 0.62 ? 'önde' : v < 0.38 ? 'arkada' : 'orta') },
  preventer: { ad: 'BUMBA ÖNLEYİCİ', kisa: 'BUMBA<small>ÖNLEYİCİ</small>', rc: 'rgba(120,90,40,0.7)', travel: 200, fmt: (v) => v < 0.03 ? 'yok' : v > 0.5 ? 'bağlı' : pct(v) },
  balMandar: { ad: 'BALON MANDARI', kisa: 'BALON<small>MANDARI</small>', rc: 'rgba(200,60,50,0.7)', travel: 330, fmt: pct },
  balP: { ad: 'BALON İSKELE', kisa: 'BALON<small>İSKELE</small>', rc: 'rgba(214,110,40,0.75)', yan: 'p', travel: 250, fmt: (v) => v > 0.97 ? 'laçka' : pct(1 - v) },
  balS: { ad: 'BALON SANCAK', kisa: 'BALON<small>SANCAK</small>', rc: 'rgba(120,150,40,0.75)', yan: 's', travel: 250, fmt: (v) => v > 0.97 ? 'laçka' : pct(1 - v) },
  gonUst: { ad: 'GÖNDER ÜST BASKI', kisa: 'GÖNDER<small>ÜST BASKI</small>', rc: 'rgba(90,90,100,0.7)', travel: 200, fmt: pct },
  gonAlt: { ad: 'GÖNDER ALT BASKI', kisa: 'GÖNDER<small>ALT BASKI</small>', rc: 'rgba(60,60,70,0.7)', travel: 200, fmt: pct },
  tack: { ad: 'TACK HALATI', kisa: 'TACK<small>HALATI</small>', rc: 'rgba(60,60,70,0.7)', travel: 200, fmt: pct },
  reef1: { ad: 'CAMADAN 1', rc: 'rgba(28,138,76,0.6)', travel: 220, fmt: pct },
  reef2: { ad: 'CAMADAN 2', rc: 'rgba(224,192,64,0.8)', travel: 220, fmt: pct },
};
const LABELS = [
  ['Arma ve yelkenler', [['mainMid', 'Ana yelken'], ['jibMid', 'Flok'], ['mast', 'Direk'], ['boomMid', 'Bumba'], ['spreader', 'Gurcata'], ['forestay', 'Baş ıstralya'], ['backstay', 'Kıç ıstralya'], ['shroud', 'Çarmıh'], ['windex', 'Rüzgâr göstergesi'], ['keel', 'Salma'], ['rudder', 'Dümen palası']]],
  ['Halatlar', [['head', 'Mandar'], ['anaP', 'İskele ana ıskota'], ['anaS', 'Sancak ana ıskota'], ['vangBoom', 'Pupa palangası'], ['balanc', 'Balançina'], ['jibClew', 'Flok ıskotası'], ['balClew', 'Balon ıskotası'], ['balHead', 'Balon mandarı'], ['boomEnd', 'Camadan halatları'], ['cunn', 'Kaningam'], ['clew', 'Alt yaka gergisi'], ['backTackle', 'Kıç ıstralya gergisi'], ['furlDrum', 'Sarma tamburu ve halatı']]],
  ['Güverte donanımı', [['winch', 'Vinç'], ['clutch', 'Halat kilitleri'], ['jibCar', 'Flok ıskotasının arabası'], ['tiller', 'Yeke'], ['pulpit', 'Baş korkuluk'], ['stanchion', 'Puntel ve vardavela'], ['bowCleat', 'Koç boynuzu'], ['halyardDeck', 'Mandarın güverte yolu']]],
];
const FEATS = [['model', '3D model', 'Kapalıyken tel kafes görünür: bütün geometri kodla üretilir.'], ['tex', 'Prosedürel doku', 'Tik güverte, yelken bezi, halat örgüsü, köpük, bulut: görsel dosyası yok.'],
  ['normal', 'Normal map', 'Su çırpıntısı, güverte kaymazı, halat örgüsü, yelken dikişleri.'], ['pbr', 'PBR', 'Jelkot, alüminyum, paslanmaz, vernikli ahşap; suda Fresnel ve GGX parlaması.'],
  ['inst', 'Instancing', 'Şamandıralar, kayalar, martılar, tekneler, ışıklar: her tür tek çizim.'], ['emissive', 'Emissive', 'Seyir fenerleri, fener lambası, kamara ışığı, gösterge ekranı, bloom.'],
  ['refl', 'Reflection', 'Suda gök ve tekne yansıması; govdeCizde ve paslanmazda ortam yansıması.'], ['particles', 'Particle system', 'Pruva serpintisi, yağmur, dalga püskürtüsü, gece yakamoz.'],
  ['volfog', 'Volumetric fog', 'Hacim içinde yürütülen sis; güneş, fener ve seyir fenerleri sisi aydınlatır.'], ['rt', 'Ray tracing', 'Sudaki tekne yansıması, gölgeler, su altı karinası ve sis hüzmeleri ışın izlenir.'],
  ['pt', 'Seken ışık (path tracing)', 'Yelkenden güverteye ve bordaya seken ışık. Oyunda kapalı formülle hesaplanır (karıncasız); fotoğraf kipinde rastgele ışınlarla, kare kare birikerek.'], ['taa', 'Zamansal yeniden oluşturma', 'Düşük çözünürlükte çizilir, kareler biriktirilerek tam çözünürlüğe çıkar (DLSS mantığı).']];

// 'mainSheet': o an bumbayı tutan ana ıskota (yalnız o yanar, öbürü laçka durur)
let S0 = null; const ac = (keys) => keys.map((k) => (k === 'mainSheet' ? S0.mainKey : k)), ANA = ['mainSheet', 'mainP', 'mainS', 'jibP', 'jibS'], BALON = ['balMandar', 'balP', 'balS', 'gonUst', 'gonAlt', 'tack'];
export function initUI(G) {
  const s = S0 = G.s, body = document.body;
  const strips = {};
  let gd = null;                 // eğitimin o anki yönlendirmesi (hangi halat, hangi yön, hedef)
  // Çekilen halatın o an tekneye ne yaptığı: şeride dokunulurken ve bıraktıktan kısa süre sonra bildirim satırında yazar.
  const cap = { key: null, t: 0, tick: 0, txt: '' }; let touching = 0;
  const P = (v) => '%' + Math.round(v * 100);
  const KARSIT = { mainP: 'mainS', mainS: 'mainP', jibP: 'jibS', jibS: 'jibP', balP: 'balS', balS: 'balP', furl: 'jibP' };
  const VINCLI = ['mainP', 'mainS', 'jibP', 'jibS', 'halyard', 'reef1', 'reef2', 'balP', 'balS', 'balMandar'];
  // sırası gelmeyen halatta neden; karşı halat koyverildiyse o; yoksa halatın etkisi ve yükü
  function lineInfo(key) {
    if (s.engel && s.engel.key === key && engelSurer(s)) return s.engel.m; const em = s.emir[key]; if (em && s.elde && !s.elde(key)) { const kim = G.ekip && G.ekip.gem.kimde(key); return kim ? `${kim} gidiyor: ${HALAT_AD[key]}` : `Ekibin elleri dolu: ${HALAT_AD[key]} sırada`; } if (s.kos[KARSIT[key]]) return `${buyukAd(HALAT_AD[KARSIT[key]])} laçka ediliyor, sonra ${HALAT_AD[key]} gelir`;
    let m = halatBilgi(key); const q = G.sonLacka, kg = yukKg(s, key); if (q && q.neden === key && s.cekT - q.t < 3.5) m = `${buyukAd(HALAT_AD[q.key])} laçka · ` + m;
    return kg >= 12 ? `${m} · ${kg < 100 ? Math.round(kg) : Math.round(kg / 10) * 10} kg` + (s.load[key] > 0.3 && VINCLI.includes(key) ? ', vinçte' : '') : m;
  }
  function halatBilgi(key) {
    const L = s.L, kn = s.aws / KN, heel = Math.abs(s.phi) / DEG, mainUp = s.areaMain > 0, jibUp = s.areaJib > 0;
    const trimWord = (d, tol, luff) => (luff > 0.5 ? 'yapraklıyor: kas' : d < -tol ? 'açık: kas' : d > tol ? 'fazla kasılı: boşla' : 'iyi');
    switch (key) {
      case 'mainP': case 'mainS': {
        const p = key === 'mainP', ad = p ? 'İskele' : 'Sancak', b = Math.round(Math.abs(s.boom) / DEG), yer = b < 3 ? 'ortada' : `${b}° ${s.boom > 0 ? 'sancakta' : 'iskelede'}`;
        if (!mainUp) return `${ad} ana ıskota · yelken inik`;
        if (s.ikiGergin) return `${ad} ana ıskota · iki ıskota da gergin: bumba ${yer} kilitli`;
        if (key === s.mainKey && b > 82 && durum(s, key) === 'lacka') return `${ad} ana ıskota · bumba çarmıha dayandı, ıskota boşta: bir karış kas`;
        if (key === s.mainKey && s.anaFaca) return `${ad} ana ıskota · yelken rüzgârüstünde, ters dolu: tekne yavaşlıyor`;
        if (key === s.mainKey && s.bosGergin) return `${ad} ana ıskota · bumbayı rüzgârüstüne çekiyor, şimdi ${yer}`;
        if (key === s.mainKey) return `${ad} ana ıskota · yelkeni tutuyor, bumba ${yer} · ` + trimWord(s.sheetIdeal - L[key], 0.07, s.luffMain);
        return `${ad} ana ıskota · laçka: yelken ${p ? 'sancakta' : 'iskelede'}, onu ${p ? 'sancaktaki' : 'iskeledeki'} tutuyor`;
      }
      case 'jibP': case 'jibS': {
        const ad = key === 'jibP' ? 'İskele' : 'Sancak';
        if (!jibUp) return `${ad} flok ıskotası · flok sarılı`;
        const work = s.jib > 0.02 ? 'jibS' : s.jib < -0.02 ? 'jibP' : null, kelebek = Math.abs(s.awa) > 115 * DEG && s.jib * s.awa > 0;
        if (kelebek && work === key) return `${ad} flok ıskotası · ayı bacağı: flok rüzgârüstünde ` + (s.jibCamber * s.jib < 0 ? 'ters doldu, boca et' : 'dolu');
        if (s.ort > 0.5) return `${ad} flok ıskotası · flok ana yelkenin arkasında sönük`;
        if (work && work !== key) return L[key] < 0.6 ? `${ad} flok ıskotası · rüzgârüstüne çekiyor: flok faça, tekne yavaşlar` : `${ad} flok ıskotası · rüzgârüstünde, boş dursun`;
        return `${ad} flok ıskotası · ${trimWord(s.jibIdeal - L[key], 0.09, s.luffJib)}`;
      }
      case 'halyard': {
        const mark = L.reef2 > 0.5 ? 2 : L.reef1 > 0.5 ? 1 : 0;
        if (mark && L.halyard >= REEF_MARK[mark] - 0.005) return `Mandar ${P(L.halyard)} · ${mark}. camadan vurulu: işaretin üstüne çıkmaz`;
        if (s.load.halyard > 0.6 && L.halyard < 0.98) return `Mandar ${P(L.halyard)} · yelken dolu, ağır: ıskotayı boşla`;
        return `Mandar ${P(L.halyard)} · ` + (L.halyard > 0.985 ? 'tam basılı' : Math.abs(L.halyard - REEF_MARK[1]) < 0.02 ? '1. camadan işaretinde' : Math.abs(L.halyard - REEF_MARK[2]) < 0.02 ? '2. camadan işaretinde' : `alan ${s.areaMain.toFixed(0)} m²`);
      }
      case 'reef1': case 'reef2': {
        const n = key === 'reef1' ? 1 : 2;
        if (reefBlocked(s, n)) return `${n}. camadan · halat gergin, gelmez: önce mandarı ${P(REEF_MARK[n])} işaretine indir`;
        return `${n}. camadan ${P(L[key])}` + (L[key] > 0.9 ? ' · vuruldu, mandarı sık' : ' · kas: yeni ıskota yakası bumbaya insin');
      }
      case 'furl': return `Sarma · flok ${P(1 - L.furl)} açık` + (s.load.furl > 0.5 ? ' · flok dolu, ağır: ıskotasını boşla' : '');
      case 'vang': {
        if (!mainUp) return `Pupa palangası ${P(L.vang)} · yelken inik`;
        const d = s.twist - s.twistOpt, tw = `burkulma ${Math.round(s.twist)}°`;
        if (s.leechBy === 'sheet' && L.vang < 0.98) return `Pupa palangası ${P(L.vang)} · ${tw} · şu an güngörmezi ıskota tutuyor`;
        return `Pupa palangası ${P(L.vang)} · ${tw} · ` + (d > 4 ? 'tepe açık, güç kaçıyor: kas' : d < -3 ? 'güngörmez kapalı, tepe stol: boşla' : 'iyi');
      }
      case 'balanc': return !mainUp ? `Balançina ${P(L.balanc)} · ` + (L.balanc > 0.5 ? 'bumbayı taşıyor' : 'laçka: bumba ıskotaya ve palangaya kaldı') : `Balançina ${P(L.balanc)} · ` + (L.balanc > 0.35 ? (L.halyard > 0.97 ? 'gergin: bumbayı kaldırıyor, yelkenin arka kenarı açık. Boşla' : 'bumbayı taşıyor') : 'laçka, yelken bumbayı kendisi taşıyor');
      case 'backstay': return `Kıç ıstralya ${P(L.backstay)} · torba ${P(s.depthUp)} · flok ${P(s.depthJib)}` + (heel > 22 && L.backstay < 0.7 ? ' · tekne bastırılıyor: kas' : kn < 10 && L.backstay > 0.5 ? ' · hafif havada güç yer: boşla' : '');
      case 'outhaul': return `Alt yaka ${P(L.outhaul)} · alt torba ${P(s.depthLow)}` + (heel > 22 && L.outhaul < 0.7 ? ' · tekne bastırılıyor: kas' : kn < 10 && L.outhaul > 0.6 ? ' · hafif havada güç yer: boşla' : '');
      case 'cunningham': return `Kaningam ${P(L.cunningham)} · torba yeri ${P(s.draft)}` + (s.draft > 0.49 ? ' · geride, orsaya kaçırır: kas' : s.draft < 0.39 ? ' · fazla önde: boşla' : ' · ortada');
      case 'traveler': return L.traveler < 0.03 ? `Araba ortada · bumba ${Math.round(Math.abs(s.boom) / DEG)}°` : `Araba ${P(L.traveler)} rüzgâraltında · bumba ${Math.round(Math.abs(s.boom) / DEG)}°` + (heel > 22 ? ' · yatma azalır' : '');
      case 'flokAraba': { const d = s.flokSapma || 0, yr = L.flokAraba > 0.62 ? 'önde' : L.flokAraba < 0.38 ? 'arkada' : 'ortada';
        return !s.areaJib ? `Flok arabası ${yr}` : `Flok arabası ${yr} · ` + (d > 0.16 ? 'fazla önde: alttaki kurdele önce kalkıyor, tepe kapalı. Boşla' : d < -0.16 ? 'fazla arkada: üstteki kurdele önce kalkıyor, tepe açık. Kas' : 'kurdeleler birlikte kalkıyor: iyi'); }
      case 'preventer': return L.preventer > 0.5 ? `Bumba önleyici bağlı · bumba ${Math.round(s.prevAci)}° ${s.prevYan > 0 ? 'sancakta' : 'iskelede'} tutuluyor` : 'Bumba önleyici · kas: bumba bulunduğu yanda bağlanır, kavança atamaz';
      case 'balMandar': return `Balon mandarı ${P(L.balMandar)} · ` + (L.balMandar > 0.97 ? 'toka' : L.balMandar < 0.03 ? 'balon torbada' : s.bal.dolu > 0.5 ? 'balon dolu, ağır' : 'ara verme: tepeye kadar bas');
      case 'balP': case 'balS': {
        const b = s.bal, ad = (key === 'balP' ? 'İskele' : 'Sancak') + ' balon ıskotası', calis = (b.yan > 0 ? 'balS' : 'balP') === key;
        if (L.balMandar < 0.03) return `${ad} · balon torbada`;
        if (!calis) { if (!b.sim) return `${ad} · boşta (kavançada bu alınır)`; if (!b.gon) return `${ad} · gönder takılı değil`; const g = Math.abs(s.awa) / DEG - 90 - b.gonA; return `${ad} · gönder ${Math.round(b.gonA)}° · ` + (g > 12 ? 'gönder göster: kas' : g < -9 ? 'gönder koyver: boşla' : 'rüzgâra dik, iyi'); }
        return `${ad} · ` + (b.dolu < 0.4 ? 'balon sönük: kas, dolsun' : b.kivrim > 0.62 ? 'yaka kıvrıldı: bir tutam kas' : b.fazla > 16 ? 'fazla kasılı: yaka kıvrılana dek boşla' : 'iyi: yaka kıvrılma sınırında');
      }
      case 'gonUst': case 'gonAlt': { const b = s.bal, y = b.gonY; return `Gönder ${key === 'gonUst' ? 'üst' : 'alt'} baskı ${P(L[key])} · ` + (L.gonAlt < 0.3 && b.dolu > 0.4 ? 'alt baskı boş: gönder havaya kalkıyor' : y > 0.72 ? 'gönder fazla yüksek' : y < 0.22 ? 'gönder fazla alçak' : 'gönder denize koşut'); }
      case 'tack': return `Tack halatı ${P(L.tack)} · ` + (Math.abs(s.awa) / DEG > 135 && L.tack > 0.75 ? 'geniş seyir: biraz boşla, balon rüzgârüstüne açılsın' : L.tack < 0.7 && Math.abs(s.awa) / DEG < 115 ? 'dar açı: kas, köşe bastona insin' : 'iyi');
      default: return '';
    }
  }
  // ---- eğitim kilidi: derste yalnız gösterilen halat ve dümen çalışır (G.lock'u eğitim kurar) ----
  const locked = (key) => !!G.lock && (key === 'tiller' ? G.lock.tiller : key === 'action' ? G.lock.action : !ac(G.lock.keys).includes(key));
  let denyT = 0, denyM = '';
  function deny(el) {
    el.classList.remove('no'); void el.offsetWidth; el.classList.add('no');
    const now = performance.now(), m = G.lock && G.lock.ad ? 'Şimdi sıra: ' + G.lock.ad : 'Bu adımda bir şeye dokunma: kartı oku'; if (m === denyM && now - denyT < 2600) return; denyT = now; denyM = m;
    G.say(m, 'info', 2);
  }
  // ---- halat gelmedi: şerit titrer, önce boşlanacak ya da çekilecek halat oklarla gösterilir ----
  let onceT = 0;
  function onceSil() { for (const k in strips) for (const st of strips[k]) if (st.once) { st.el.classList.remove('once', 'up', 'dn'); st.once = false; } $('b-lines').classList.remove('once'); }
  function durGoster(el) {
    el.classList.remove('no'); void el.offsetWidth; el.classList.add('no'); cap.t = 4; const c = s.engel.coz; onceSil(); if (!c || gd) return; onceT = 4;
    for (const k in c) for (const st of strips[k] || []) { if (st.el.style.display === 'none') continue; st.once = true; st.el.classList.add('once', c[k] > 0 ? 'dn' : 'up'); if (!anaSira(k)) { if (drawer.classList.contains('show')) { if (st.el.parentNode === dscr) dscr.scrollLeft = Math.max(0, st.el.offsetLeft - (dscr.clientWidth - st.el.offsetWidth) / 2); } else $('b-lines').classList.add('once'); } }
  }
  // ---- halat şeridi ----
  function makeStrip(key, parent, short) {
    const d = LINE_UI[key], el = document.createElement('div');
    el.className = 'rope' + (d.yan ? ' y' + d.yan : ''); el.dataset.line = key; el.style.setProperty('--rc', d.rc);
    el.setAttribute('role', 'slider'); el.setAttribute('aria-label', d.ad); el.tabIndex = 0;
    el.innerHTML = `<span class="rl">${short || d.kisa || d.ad}</span><div class="rtw"><div class="rt"></div><div class="ra"></div><div class="rg"></div><div class="re"></div><div class="rm"></div><div class="ri"></div></div><span class="rv">0</span>`;
    parent.appendChild(el);
    const rt = el.querySelector('.rt'), rm = el.querySelector('.rm'), ri = el.querySelector('.ri'), rv = el.querySelector('.rv'), rg = el.querySelector('.rg');
    let lastY = 0, active = false, durdu = false, adT = 0, adY = 0;
    el.addEventListener('pointerdown', (e) => { adT = e.target.closest && e.target.closest('.rl') ? performance.now() : 0; adY = e.clientY; if (locked(key)) { if (adT) return; deny(el); e.preventDefault(); return; } if (!active) touching++; active = true; durdu = false; lastY = e.clientY; cap.key = key; cap.t = 2.6; el.setPointerCapture(e.pointerId); e.preventDefault(); });
    el.addEventListener('pointermove', (e) => { if (!active) return; const dy = e.clientY - lastY; lastY = e.clientY; if (dy !== 0) { G.emir(key, dy / d.travel); cap.key = key; cap.t = 2.6; if (!durdu && s.engel && s.engel.key === key) { durdu = true; durGoster(el); } } e.preventDefault(); });
    const end = () => { if (active) touching = Math.max(0, touching - 1); active = false; };
    el.addEventListener('pointerup', (e) => { end(); if (adT && performance.now() - adT < 420 && Math.abs(e.clientY - adY) < 7) halatKarti(key); adT = 0; }); el.addEventListener('pointercancel', end);
    el.addEventListener('keydown', (e) => { if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return; if (locked(key)) { deny(el); return; } G.emir(key, e.key === 'ArrowDown' ? 0.04 : -0.04); cap.key = key; cap.t = 2.6; });
    const st = { el, rt, rm, ri, rv, rg, re: el.querySelector('.re'), key, last: -1, lastTxt: '', goal: -1, em: -1 };
    (strips[key] = strips[key] || []).push(st);
    return st;
  }
  const main = $('strips');
  makeStrip('mainP', main, 'ANA<small>İSKELE</small>'); makeStrip('mainS', main, 'ANA<small>SANCAK</small>'); makeStrip('jibP', main, 'FLOK<small>İSKELE</small>'); makeStrip('jibS', main, 'FLOK<small>SANCAK</small>'); makeStrip('balP', main); makeStrip('balS', main);
  const dscr = $('drawer-scr');
  // balon donatılınca halatları çekmecenin başına gelir; balon basılıyken ana sırada flok yerine balon ıskotaları durur, flok ıskotaları çekmeceye geçer
  for (const k of ['balMandar', 'balP', 'balS', 'gonUst', 'gonAlt', 'tack', 'jibP', 'jibS']) makeStrip(k, dscr);
  // sıra: önce yelken basma ve camadan halatları, sonra ince ayarlar
  for (const k of ['halyard', 'balanc', 'reef1', 'reef2', 'furl', 'flokAraba', 'vang', 'preventer', 'backstay', 'outhaul', 'traveler', 'cunningham']) makeStrip(k, dscr, LINE_UI[k].kisa || LINE_UI[k].ad.replace(' ', '<br>'));
  let balDz = -1, durT = 0; const CIFT = ['mainP', 'mainS', 'jibP', 'jibS', 'balP', 'balS'];
  // halat şu an ana sırada mı (balon basılıyken flok ıskotaları çekmecededir)
  const anaSira = (k) => { const u = s.bal.disari > 0.02 || s.L.balMandar > 0.02; return k === 'jibP' || k === 'jibS' ? !u : k === 'balP' || k === 'balS' ? u : ANA.includes(k); };
  let gMk = ''; function refreshStrips(dt = 0) {
    if (gd && gd.keys.includes('mainSheet') && gMk !== s.mainKey) { gMk = s.mainKey; G.ui.guide(gd); }      // yükü öbür ıskota aldı: yanan şerit de değişir
    if (onceT > 0) { onceT -= dt; if (onceT <= 0) onceSil(); } if (G.sonRed && G.sonRed.yeni && s.engel) { G.sonRed.yeni = false; const st = (strips[G.sonRed.key] || []).find((q) => q.el.offsetParent); if (st) durGoster(st.el); }
    // halatın durumu: laçka olan dalgalı, yüklü olan parlak, sırası gelmeyen kilitli görünür (saniyede sekiz kez bakılır)
    durT -= dt; if (durT <= 0) { durT = 0.12; for (const key in strips) { const d = durum(s, key), bos = d === 'lacka' || d === 'akiyor', sn = (key === 'jibP' || key === 'jibS') && key === s.jibKey && s.ort > 0.5 && s.areaJib > 0; for (const st of strips[key]) if (st.d !== d || st.sn !== sn || (bos && st.last === -1)) { if (st.d !== d || st.sn !== sn) st.last = -1; st.d = d; st.sn = sn; st.el.classList.toggle('lacka', bos); st.el.classList.toggle('kilit', d === 'kilit'); } } }
    for (const key in strips) for (const st of strips[key]) {
      const v = s.L[key], pulled = LINE_DEF[key].pull > 0 ? v : 1 - v;
      if (Math.abs(v - st.last) > 0.0015) {
        st.last = v; const h = st.rt.clientHeight || 100;
        st.rm.style.transform = `translateY(${(pulled * (h - 3)).toFixed(1)}px)`;
        st.rt.style.backgroundPositionY = (pulled * 220).toFixed(0) + 'px';
        const txt = (key === 'jibP' || key === 'jibS') && key === s.jibKey && s.ort > 0.5 && s.areaJib > 0 ? 'sönük' : (st.d === 'lacka' || st.d === 'akiyor') && CIFT.includes(key) ? 'laçka' : LINE_UI[key].fmt(v); if (txt !== st.lastTxt) { st.rv.textContent = txt; st.lastTxt = txt; }
        st.el.setAttribute('aria-valuenow', Math.round(pulled * 100));
      }
      st.el.classList.toggle('load', s.load[key] > 0.55);
      // emir: parmağın bıraktığı yer çizgiyle durur, halat ona doğru gider; başında kimse yoksa "gidiyor"
      const em = s.emir[key], eh = em ? (LINE_DEF[key].pull > 0 ? em.h : 1 - em.h) : -1; if (Math.abs(eh - st.em) > 0.002) { if ((eh < 0) !== (st.em < 0)) st.el.classList.toggle('emir', eh >= 0); st.em = eh; if (eh >= 0) st.re.style.transform = `translateY(${(eh * ((st.rt.clientHeight || 100) - 3)).toFixed(1)}px)`; }
      const gid = !!em && !!s.elde && !s.elde(key); if (gid !== st.gid) { st.gid = gid; st.el.classList.toggle('gid', gid); st.last = -1; if (gid) { st.rv.textContent = st.lastTxt = 'gidiyor'; st.last = v; } } if (gid) continue;
      if (gd && gd.goal !== null && ac(gd.keys).includes(key) && (gd.keys[0] === key || gd.keys[0] === 'mainSheet')) {
        const gp = LINE_DEF[key].pull > 0 ? gd.goal : 1 - gd.goal;
        if (Math.abs(gp - st.goal) > 0.004) { st.goal = gp; st.rg.style.transform = `translateY(${(gp * ((st.rt.clientHeight || 100) - 3)).toFixed(1)}px)`; }
      }
    }
    // bumbayı tutan ana ıskotada ideal trim işareti
    for (const k of ['mainP', 'mainS']) for (const st of strips[k]) { const h = st.rt.clientHeight || 100; st.ri.style.display = s.areaMain > 0 && k === s.mainKey ? 'block' : 'none'; st.ri.style.transform = `translateY(${((1 - s.sheetIdeal) * (h - 2)).toFixed(1)}px)`; }
    for (const st of strips.jibP.concat(strips.jibS)) st.el.classList.toggle('auto', s.autoJib);
    for (const st of strips.mainP.concat(strips.mainS)) st.el.classList.toggle('auto', s.autoMain);
    for (const st of strips.traveler) st.el.style.display = BOAT.araba ? '' : 'none'; for (const st of strips.flokAraba) st.el.style.display = BOAT.flokRay ? '' : 'none'; for (const st of strips.balanc) st.el.style.display = BOAT.balanc ? '' : 'none';
    // balon: hangi halatlar nerede görünür
    const b = s.bal, ucar = b.disari > 0.02 || s.L.balMandar > 0.02, dz = (b.hazir ? 1 : 0) + (ucar ? 2 : 0) + (b.sim ? 4 : 0);
    if (dz !== balDz) { balDz = dz; const g = (st, on) => { st.el.style.display = on ? '' : 'none'; };
      for (const k of ['jibP', 'jibS']) { g(strips[k][0], !ucar); g(strips[k][1], ucar); } for (const k of ['balP', 'balS']) { g(strips[k][0], ucar); g(strips[k][1], b.hazir && !ucar); }
      g(strips.balMandar[0], b.hazir); for (const k of ['gonUst', 'gonAlt']) g(strips[k][0], b.hazir && b.sim); g(strips.tack[0], b.hazir && !b.sim); for (const k in strips) for (const st of strips[k]) st.last = -1; }
    if (ucar) for (const k of ['balP', 'balS']) for (const st of strips[k]) { const cal = (b.yan > 0 ? 'balS' : 'balP') === k, id = cal ? b.idS : b.idG, on = cal || (b.sim && b.gon !== 0); st.el.classList.toggle('auto', s.autoBal); st.ri.style.display = on ? 'block' : 'none'; if (on) st.ri.style.transform = `translateY(${((1 - id) * ((st.rt.clientHeight || 100) - 2)).toFixed(1)}px)`; }
  }

  // ---- yeke ----
  const til = $('tiller'), knob = $('t-knob'), rudEl = $('t-rud');
  let tilActive = false, tilV = 0; const tCrew = $('t-crew');
  const tilSet = (e) => { const r = til.getBoundingClientRect(), half = r.width / 2 - 30; tilV = clamp((e.clientX - (r.left + r.width / 2)) / half, -1, 1); G.setRudder(tilV); };
  til.addEventListener('pointerdown', (e) => { if (locked('tiller')) { deny(til); e.preventDefault(); return; } tilActive = true; G.tillerHeld = true; if (G.dumenGecici && !G.crewBusy()) { G.dumenGecici = false; s.autoDumen = false; G.pilot = null; } til.setPointerCapture(e.pointerId); tilSet(e); e.preventDefault(); });
  til.addEventListener('pointermove', (e) => { if (tilActive) { tilSet(e); e.preventDefault(); } });
  const tilEnd = () => { if (!tilActive) return; tilActive = false; G.tillerHeld = false; tilV = 0; G.setRudder(0); if (s.autoDumen) G.dumenTut(); };
  til.addEventListener('pointerup', tilEnd); til.addEventListener('pointercancel', tilEnd);
  til.addEventListener('keydown', (e) => { if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return; if (locked('tiller')) { deny(til); return; } G.tillerHeld = true; G.setRudder(e.key === 'ArrowLeft' ? -0.6 : 0.6); });
  til.addEventListener('keyup', () => { if (G.tillerHeld && !tilActive) { G.tillerHeld = false; G.setRudder(0); if (s.autoDumen) G.dumenTut(); } });

  // ---- kamera: sürükle döndür, iki parmakla yakınlaş ----
  const cv = $('gl'), pts = new Map(); let pinch = 0;
  cv.addEventListener('pointerdown', (e) => { pts.set(e.pointerId, [e.clientX, e.clientY]); cv.setPointerCapture(e.pointerId); if (pts.size === 2) { const a = [...pts.values()]; pinch = Math.hypot(a[0][0] - a[1][0], a[0][1] - a[1][1]); } });
  cv.addEventListener('pointermove', (e) => {
    const p = pts.get(e.pointerId); if (!p) return;
    if (pts.size === 1) G.camInput(-(e.clientX - p[0]) * 0.006, (e.clientY - p[1]) * 0.005);
    p[0] = e.clientX; p[1] = e.clientY;
    if (pts.size === 2) { const a = [...pts.values()], d = Math.hypot(a[0][0] - a[1][0], a[0][1] - a[1][1]); if (pinch > 0 && d > 0) G.camZoom(pinch / d); pinch = d; }
  });
  const cvEnd = (e) => { pts.delete(e.pointerId); pinch = 0; };
  cv.addEventListener('pointerup', cvEnd); cv.addEventListener('pointercancel', cvEnd);
  cv.addEventListener('wheel', (e) => { G.camZoom(e.deltaY > 0 ? 1.08 : 0.93); e.preventDefault(); }, { passive: false });
  // klavye (masaüstü)
  const keys = {};
  window.addEventListener('keydown', (e) => {
    keys[e.key] = true;
    if (e.key === 'c') G.nextCam(); else if (e.key === 'l') toggleLabels();
    if (['a', 'ArrowLeft', 'd', 'ArrowRight'].includes(e.key) && document.activeElement === document.body && !locked('tiller')) { G.tillerHeld = true; G.setRudder(['a', 'ArrowLeft'].includes(e.key) ? -0.7 : 0.7); }
  });
  window.addEventListener('keyup', (e) => { keys[e.key] = false; if (['a', 'd', 'ArrowLeft', 'ArrowRight'].includes(e.key) && G.tillerHeld && !tilActive) { G.tillerHeld = false; G.setRudder(0); } });

  // ---- düğmeler ve menüler ----
  const sheets = { menu: $('menu'), crew: $('crew'), dersler: $('dersler'), halatk: $('halatk'), canlik: $('canlik') };
  const openSheet = (n) => { for (const k in sheets) sheets[k].classList.toggle('show', k === n); if (n === 'menu') refreshMenu(); if (n === 'crew') refreshCrew(); };
  // halat kartı (şeridin adına dokununca) ve dokunulan kelimenin açıklaması
  const kartYaz = (dl, h) => { dl.innerHTML = ''; for (const [ad, k] of SATIR) { const a = document.createElement('dt'), b = document.createElement('dd'); a.textContent = ad; b.innerHTML = isaretle(h[k]); dl.append(a, b); } };
  let kartAcildi = 0, kartDers = '';
  function halatKarti(key) { const h = HALAT[key]; if (!h) return; kartAcildi++; kartDers = h.ders; $('hk-ad').textContent = h.ad; $('hk-fig').innerHTML = sekil(h.sek); kartYaz($('hk-dl'), h); $('hk-ders').style.display = G.lock ? 'none' : ''; openSheet('halatk'); }
  $('hk-ders').addEventListener('click', () => { const i = G.tutorial.list().findIndex((d) => d.id === kartDers); openSheet(''); if (i >= 0) { body.classList.add('playing'); G.tutorial.open(i); marks.forEach((m) => m()); windUI(); } });
  $('canli').addEventListener('click', () => { openSheet('canlik'); G.canli.panel(); }); $('cn-yenile').addEventListener('click', () => { const b = $('cn-yenile'); b.textContent = 'Yenileniyor'; G.canli.indir(true).then((t) => { if (G.canli.aktif) { G.canli.uygula(false); G.canli.panel(); } b.textContent = t ? 'Yenilendi' : 'Ulaşılamadı'; setTimeout(() => { b.textContent = 'Yenile'; }, 1800); }); });
  const soz = $('sozcuk'); let sozAcildi = 0;
  document.addEventListener('click', (e) => { const b = e.target.closest && e.target.closest('.tr'); if (b) { const q = SOZLUK[+b.dataset.t]; soz.children[0].textContent = q[0]; soz.children[1].textContent = q[2]; soz.classList.add('show'); sozAcildi++; e.stopPropagation(); e.preventDefault(); } else if (soz.classList.contains('show')) soz.classList.remove('show'); }, true);
  { const dl = $('sz-liste'); [...SOZLUK].sort((a, b) => a[0].localeCompare(b[0], 'tr')).forEach((q) => { const a = document.createElement('dt'), b = document.createElement('dd'); a.textContent = q[0]; b.textContent = q[2]; dl.append(a, b); }); }
  $('b-menu').addEventListener('click', () => openSheet(sheets.menu.classList.contains('show') ? '' : 'menu'));
  $('b-crew').addEventListener('click', () => openSheet(sheets.crew.classList.contains('show') ? '' : 'crew'));
  $('b-cam').addEventListener('click', () => G.nextCam());
  // etiketler: kapalı -> arma -> halatlar -> güverte -> kapalı
  function setLabelGroup(n) {
    G.set.labels = n; $('b-label').classList.toggle('on', n > 0); labBox.style.display = n > 0 || ptr.on ? 'block' : 'none'; labCap.style.display = n > 0 ? '' : 'none';
    labs.forEach((L) => { if (L.group < -1) return; const on = L.group === n - 1; L.on = on; if (!on) { L.el.style.display = 'none'; L.dot.style.display = 'none'; L.line.style.display = 'none'; } });
    if (n > 0) labCap.textContent = LABELS[n - 1][0];
  }
  function toggleLabels() { setLabelGroup(((G.set.labels | 0) + 1) % (LABELS.length + 1)); }
  $('b-label').addEventListener('click', toggleLabels);
  document.querySelectorAll('[data-close]').forEach((b) => b.addEventListener('click', () => openSheet('')));
  const drawer = $('drawer'), bl = $('b-lines');
  // bağlama düğmesi
  const act = $('action'); let actMode = '';
  act.addEventListener('click', () => { if (locked('action')) { deny(act); return; } if (actMode === 'cast') G.castOff(); else if (actMode === 'pick') G.pickUp(); });
  // eğitim kartı göstergelerin altından başlar, düğme sırasına taşmaz; sığmayan metin kartın içinde kayar
  const landQ = window.matchMedia('(orientation: landscape) and (max-height: 520px)');
  let lesBot = 150;
  function fitLesson() {
    const L = $('lesson'), B = $('l-ic');
    if (!L.classList.contains('show')) { lesBot = 150; return; }
    B.style.maxHeight = '';
    L.style.top = landQ.matches ? '' : Math.round($('inst').getBoundingClientRect().bottom + 8) + 'px';
    const limit = Math.min(bl.getBoundingClientRect().top, !landQ.matches && act.classList.contains('show') ? act.getBoundingClientRect().top : 1e9) - 8;
    const over = L.getBoundingClientRect().bottom - limit;
    if (over > 0) B.style.maxHeight = Math.max(60, B.offsetHeight - over) + 'px'; B.scrollTop = 0;
    lesBot = landQ.matches ? 60 : L.getBoundingClientRect().bottom;
    camBias();
  }
  // derste kameranın baktığı nokta, kart ile kontroller arasında kalan boşluğun ortasına gelsin
  function camBias() {
    const H = window.innerHeight;
    if (!$('lesson').classList.contains('show') || landQ.matches) { G.cam.bias = 0; return; }
    const bot = drawer.classList.contains('show') ? drawer.getBoundingClientRect().top : $('strips').getBoundingClientRect().top;
    G.cam.bias = clamp((H / 2 - (lesBot + bot) / 2) / (H / 2), -0.3, 0.3);
  }
  // çekmece açıkken düğmesi ve bağlama düğmesi çekmecenin üstündeki sıraya taşınır (üst üste binmesinler)
  const placeDrawerBtn = () => {
    const on = drawer.classList.contains('show');
    body.classList.toggle('drawer-open', on);
    if (!on) { bl.style.bottom = ''; act.style.bottom = ''; $('toast').style.bottom = ''; fitLesson(); return; }
    const y = (parseFloat(getComputedStyle(drawer).bottom) || 0) + drawer.offsetHeight + 6;
    bl.style.bottom = y + 'px'; act.style.bottom = y + 'px';
    $('toast').style.bottom = landQ.matches ? '' : (y + 44) + 'px';
    fitLesson();
  };
  const setDrawer = (on) => { drawer.classList.toggle('show', on); bl.classList.toggle('pri', on); bl.setAttribute('aria-expanded', on ? 'true' : 'false'); for (const k in strips) for (const st of strips[k]) st.last = -1; placeDrawerBtn(); };
  window.addEventListener('resize', () => setTimeout(placeDrawerBtn, 60));
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => placeDrawerBtn()).catch(() => {});      // yazı tipi geç gelirse ölçüler değişir
  bl.addEventListener('click', () => setDrawer(!drawer.classList.contains('show')));
  document.querySelectorAll('[data-start]').forEach((b) => b.addEventListener('click', () => { body.classList.add('playing'); openSheet(''); G.start(b.dataset.start); if (b.dataset.start !== 'egitim') setDrawer(b.dataset.start === 'tam'); marks.forEach((m) => m()); windUI(); }));
  // seçenek çipleri
  function chips(box, items, get, set) {
    box.innerHTML = '';
    for (const [v, ad] of items) { const b = document.createElement('button'); b.className = 'chip'; b.textContent = ad; b.dataset.v = v; b.addEventListener('click', () => { set(v); mark(); }); box.appendChild(b); }
    const mark = () => box.querySelectorAll('.chip').forEach((b) => b.classList.toggle('on', String(get()) === b.dataset.v)); mark(); return mark;
  }
  const marks = [];
  marks.push(chips($('c-weather'), Object.entries(G.WEATHER).map(([k, w]) => [k, w.ad]), () => G.set.weather, (v) => { G.set.weather = v; G.apply.weather(false); if (v === 'firtina' && G.set.windKn < 24) { G.set.windKn = 26; G.set.windDir = 200; G.gorev.ruzgar({ kn: 26, yon: 200 }); G.apply.wind(true); windUI(); G.say('Fırtına: lodos, 26 knot. Güneyden gelen rüzgâr açık denizden dalga getirir.', 'info', 5); } G.saveSettings(); }));
  marks.push(chips($('c-time'), Object.entries(G.TIMES).map(([k, w]) => [k, w.ad]), () => G.set.time, (v) => { G.set.time = v; G.apply.time(false); G.saveSettings(); }));
  marks.push(chips($('c-quality'), Object.entries(G.QUALITY).map(([k, w]) => [k, w.ad]), () => G.set.quality, (v) => { G.set.quality = v; G.qualityLock = true; G.apply.quality(); G.saveSettings(); }));
  const bindChips = (box, get, set) => { const mark = () => box.querySelectorAll('.chip').forEach((b) => b.classList.toggle('on', String(get()) === b.dataset.v)); box.querySelectorAll('.chip').forEach((b) => b.addEventListener('click', () => { set(b.dataset.v); marks.forEach((m) => m()); })); marks.push(mark); mark(); };
  bindChips($('c-gor'), () => G.set.gor, (v) => { G.set.gor = +v; G.apply.quality(); G.saveSettings(); }); bindChips($('c-kare'), () => G.set.kare, (v) => { G.set.kare = +v; G.apply.quality(); G.saveSettings(); });
  bindChips($('c-tiller'), () => G.set.tillerMode, (v) => { G.set.tillerMode = v; G.saveSettings(); });
  bindChips($('st-tiller'), () => G.set.tillerMode, (v) => { G.set.tillerMode = v; G.saveSettings(); });
  // tekne: açılışta ve menüde on tekne (boats.js). Seçilen tekne hemen kurulur; seyirde bulunduğu yerde o tekneyle sürer.
  const boatTxt = () => {
    const d = G.boatSpec(G.set.boat), r = d.real, sp = d.spec, f = (v, n = 1) => v.toFixed(n).replace('.', ',');
    const t = `${sp.ad} · ${f(r.boy)} m ${sp.tip}\nEn ${f(r.en, 2)} m · su çekimi ${f(r.suCekimi, 2)} m · ${r.deplasman >= 1000 ? f(r.deplasman / 1000) + ' t' : r.deplasman + ' kg'} · yelken ${Math.round(r.yelken)} m² · direk ${f(r.direk)} m · govdeCiz hızı ${f(r.govdeHizi)} kn\n${sp.oz} ${sp.not}`;
    $('c-boat-txt').style.whiteSpace = 'pre-line'; $('c-boat-txt').textContent = t + '\nEğitim hep 7,6 m\'lik MELTEM ile yapılır.';
    // açılış ekranı: ad ve tür büyük, altında ölçüler ve teknenin huyu
    $('st-boat-ad').textContent = sp.ad; $('st-boat-name').textContent = f(r.boy) + ' m ' + sp.tip;
    $('st-boat-txt').textContent = `En ${f(r.en, 1)} m · su çekimi ${f(r.suCekimi, 1)} m · ${r.deplasman >= 1000 ? f(r.deplasman / 1000) + ' t' : r.deplasman + ' kg'} · yelken ${Math.round(r.yelken)} m². ${sp.not}`;
    const c = $('st-boat').querySelector('.chip.on'); if (c && c.offsetParent) { const k = $('st-boat'); k.scrollTo({ left: c.offsetLeft - k.offsetLeft - (k.clientWidth - c.offsetWidth) / 2, behavior: 'smooth' }); }
  };
  const boatItems = G.BOATS.map((b) => [b.id, String(b.boy).replace('.', ',')]);
  let kurT = 0; const pickBoat = (v) => { if (v === G.set.boat) return; G.set.boat = v; G.saveSettings(); marks.forEach((m) => m()); boatTxt(); clearTimeout(kurT); if (G.demo && !G.manualLoop) kurT = setTimeout(() => G.demo && G.changeBoat(G.set.boat), 70); else G.changeBoat(v); };      // açılışta ad hemen değişir; art arda dokununca yalnız son seçilen kurulur
  const kaydir = (d) => { const n = G.BOATS.length, i = G.BOATS.findIndex((b) => b.id === G.set.boat); pickBoat(G.BOATS[(i + d + n) % n].id); }; $('st-prev').addEventListener('click', () => kaydir(-1)); $('st-next').addEventListener('click', () => kaydir(1));
  // açılışta parmakla sürükleyince kamera teknenin çevresinde döner
  { const st = $('start'); let id = null, x = 0, y = 0; st.addEventListener('pointerdown', (e) => { if (e.target.closest('button, #st-boat')) return; id = e.pointerId; x = e.clientX; y = e.clientY; try { st.setPointerCapture(id); } catch (_) { /* yok say */ } }); st.addEventListener('pointermove', (e) => { if (e.pointerId !== id) return; G.vitrin && G.vitrin(e.clientX - x, e.clientY - y); x = e.clientX; y = e.clientY; }); for (const t of ['pointerup', 'pointercancel']) st.addEventListener(t, (e) => { if (e.pointerId === id) id = null; }); }
  marks.push(chips($('st-boat'), boatItems, () => G.set.boat, pickBoat));
  marks.push(chips($('c-boat'), boatItems, () => G.set.boat, pickBoat));
  boatTxt();
  bindChips($('c-sound'), () => (G.set.sound ? 1 : 0), (v) => { G.set.sound = v === '1'; G.audioMute && G.audioMute(!G.set.sound); G.saveSettings(); });
  const BEAU = [[1, 'sakin'], [4, 'hafif esinti'], [7, 'hafif rüzgâr'], [11, 'tatlı rüzgâr'], [17, 'mutedil rüzgâr'], [22, 'sert rüzgâr'], [28, 'kuvvetli rüzgâr'], [34, 'fırtınamsı'], [99, 'fırtına']];
  const COMP = ['K', 'KKD', 'KD', 'DKD', 'D', 'DGD', 'GD', 'GGD', 'G', 'GGB', 'GB', 'BGB', 'B', 'BKB', 'KB', 'KKB'];
  const rw = $('r-wind'), rd = $('r-dir');
  function windUI() { rw.value = G.set.windKn; rd.value = G.set.windDir; $('o-wind').textContent = G.set.windKn + ' kn · ' + BEAU.find((b) => G.set.windKn < b[0])[1]; $('o-dir').textContent = G.set.windDir + '° ' + COMP[Math.round(G.set.windDir / 22.5) % 16]; }
  const canliMi = () => { if (!(G.canli && G.canli.aktif)) return false; windUI(); G.say('Canlı kipte rüzgâr gerçek ölçümden gelir. Kendin ayarlamak için serbest seyirde ya da görevde değiştir.', 'info', 4); return true; };
  rw.addEventListener('input', () => { if (canliMi()) return; G.set.windKn = +rw.value; G.gorev.ruzgar({ kn: +rw.value }); G.apply.wind(false); windUI(); G.saveSettings(); });
  rw.addEventListener('change', () => { if (!(G.canli && G.canli.aktif)) G.apply.wind(true); });      // parmak kalkınca deniz de o rüzgârın denizi olur
  rd.addEventListener('input', () => { if (canliMi()) return; G.set.windDir = +rd.value; G.gorev.ruzgar({ yon: +rd.value }); G.apply.wind(true); windUI(); G.saveSettings(); });
  windUI();
  // grafik anahtarları
  const gf = $('g-feat');
  for (const [k, ad, acik] of FEATS) {
    const b = document.createElement('button'); b.className = 'tg'; b.innerHTML = `<span class="sw"></span><span><b>${ad}</b><small>${acik}</small></span>`;
    b.addEventListener('click', () => { G.set.feat[k] = !G.set.feat[k]; b.classList.toggle('on', G.set.feat[k]); G.apply.features(); G.saveSettings(); });
    b.classList.toggle('on', !!G.set.feat[k]); b.setAttribute('aria-pressed', G.set.feat[k] ? 'true' : 'false'); gf.appendChild(b);
  }
  $('m-tabs').querySelectorAll('.chip').forEach((b) => b.addEventListener('click', () => { $('m-tabs').querySelectorAll('.chip').forEach((x) => x.classList.toggle('on', x === b)); document.querySelectorAll('.pane').forEach((p) => p.classList.toggle('show', p.id === b.dataset.pane)); refreshMenu(); }));
  function refreshMenu() {
    const c = G.world.counts, total = c.marks + c.boats + c.gulls + 60 + (G.towns ? G.towns.count : 0);
    const wi = G.waves ? G.waves.info() : null;
    $('g-stat').textContent = `İç çizim ${G.stats.res || ''} · ${Math.round(G.fps)} kare/sn${G.stats.refresh === 30 ? ' (tarayıcı 30\'a sınırlıyor: düşük güç modu olabilir)' : ''} · ${total} instanced nesne · ${G.stats.particles || 0} parçacık · dalga hesabı ${wi && wi.mode === 'worker' ? 'arka planda 2 çekirdekte' : 'ana çekirdekte'} · renk ${G.stats.p3 ? 'geniş gam (P3)' : 'sRGB'}. Kare hızı tam tutuyorsa iç çözünürlük kendiliğinden yükselir, düşerse iner.`;
    $('s-best').textContent = G.course.best ? `En iyi rota süren: ${G.fmtTime(G.course.best)}` : 'Rota: dört turuncu şamandırayı sırayla dön, bağlama şamandırasına geri gel.';
    marks.forEach((m) => m());
  }
  $('b-photo').addEventListener('click', () => { openSheet(''); body.classList.add('photo'); G.setPhoto(true); });
  $('photo-exit').addEventListener('click', () => { body.classList.remove('photo'); G.setPhoto(false); });
  // mürettebat
  const crewT = [['cr-balon', 'autoBal'], ['cr-dumen', 'autoDumen'], ['cr-jib', 'autoJib'], ['cr-tune', 'autoTune'], ['cr-main', 'autoMain']];
  // kim ne yapıyor: menü açıkken yarım saniyede bir yenilenir
  let ekipSay = 0; const ekipYaz = () => { const el = $('cr-ekip'), D = G.ekip ? G.ekip.gem.durum() : []; if (!D.length) { el.style.display = 'none'; return; } el.style.display = ''; const p = G.pilot, a = p ? Math.round(p.twa) : 0; D[0].is = s.moored ? 'şamandırada, dümen boşta' : p && !G.tillerHeld ? `rotayı tutuyor: rüzgâr ${a}° ${p.side > 0 ? 'sancaktan' : 'iskeleden'}` : 'dümen sende'; while (el.children.length > D.length * 2) el.lastChild.remove(); while (el.children.length < D.length * 2) el.append(document.createElement(el.children.length % 2 ? 'dd' : 'dt')); D.forEach((d, i) => { const x = el.children[i * 2], y = el.children[i * 2 + 1]; if (x.textContent !== d.rol) x.textContent = d.rol; if (y.textContent !== d.is) y.textContent = d.is; }); };
  function refreshCrew() { ekipYaz(); for (const [id, k] of crewT) $(id).classList.toggle('on', !!s[k]); $('cr-eglen').textContent = G.sabitDumen ? 'Eğlenmeyi bitir' : 'Eğlen (tekneyi durdur)'; $('cr-ayi').textContent = s.kelebek || s.ayi ? 'Ayı bacağını boz' : 'Ayı bacağı yap'; $('cr-gonder').textContent = s.gonder ? 'Gönderi çıkar' : 'Gönderi tak'; $('cr-bas').textContent = s.L.balMandar > 0.05 ? 'Balonu indir' : 'Balonu bas'; $('cr-hazir').textContent = s.bal.hazir ? 'Balonu kaldır' : 'Balonu donat'; $('cr-hazir').style.display = s.bal.disari > 0.02 ? 'none' : ''; $('cr-kav').style.display = s.bal.disari > 0.5 ? '' : 'none'; $('cr-on').textContent = s.L.preventer > 0.5 ? 'Bumba önleyiciyi çöz' : 'Bumba önleyici bağla'; }
  for (const [id, k] of crewT) $(id).addEventListener('click', () => { s[k] = !s[k]; if (k === 'autoDumen') { if (s[k]) G.dumenTut(); else { G.pilot = null; G.setRudder(0); } } refreshCrew(); });
  document.querySelectorAll('[data-crew]').forEach((b) => b.addEventListener('click', () => { G.crew(b.dataset.crew); openSheet(''); }));

  // ---- etiketler ----
  const labBox = $('labels'), labSvg = $('lab-svg'), labCap = $('lab-cap'); labBox.style.display = 'none';
  const labs = [];
  LABELS.forEach(([, items], gi) => items.forEach(([key, ad]) => {
    const el = document.createElement('div'); el.className = 'lab'; el.textContent = ad; labBox.appendChild(el);
    const dot = document.createElement('div'); dot.className = 'dot'; labBox.appendChild(dot);
    const line = document.createElementNS('http://www.w3.org/2000/svg', 'line'); labSvg.appendChild(line);
    labs.push({ key, el, dot, line, group: gi, on: false, w: ad.length * 7.3 + 14 });
  }));
  // eğitimde tek bir parçayı gösteren işaret (etiket kümelerinden bağımsız)
  const ptr = (() => { const el = document.createElement('div'); el.className = 'lab'; labBox.appendChild(el); const dot = document.createElement('div'); dot.className = 'dot'; labBox.appendChild(dot);
    const line = document.createElementNS('http://www.w3.org/2000/svg', 'line'); labSvg.appendChild(line); const o = { key: '', el, dot, line, group: -9, on: false, w: 0 }; labs.push(o); return o; })();
  const v = new THREE.Vector3(), placed = [];
  function updateLabels(camera, W, H) {
    placed.length = 0;
    const les = body.classList.contains('lesson-on'), top = les ? lesBot + 8 : 150, bot = les ? bl.getBoundingClientRect().top - 30 : H - 278;
    for (const L of labs) {
      if (!L.on) continue;
      const p = G.rig.anchor(L.key, v);
      let ok = !!p;
      if (ok) { v.project(camera); ok = v.z < 1 && Math.abs(v.x) < 0.98 && Math.abs(v.y) < 0.98; }
      if (!ok) { L.el.style.display = 'none'; L.dot.style.display = 'none'; L.line.style.display = 'none'; continue; }
      const ax = (v.x * 0.5 + 0.5) * W, ay = (-v.y * 0.5 + 0.5) * H, right = ax < W * 0.5;
      // etiketi tekneden dışarı, boş kenara doğru aç
      let x = right ? Math.min(ax + 46, W - L.w - 6) : Math.max(ax - 46 - L.w, 6), y = clamp(ay - 10, top, bot);
      for (let k = 0; k < 8; k++) { let hit = false; for (const q of placed) if (Math.abs(q[1] - y) < 22 && x < q[0] + q[2] && x + L.w > q[0]) { y = q[1] + 22; hit = true; } if (!hit) break; }
      placed.push([x, y, L.w]);
      L.el.style.display = 'block'; L.el.style.transform = `translate(${x.toFixed(0)}px,${y.toFixed(0)}px)`;
      L.dot.style.display = 'block'; L.dot.style.transform = `translate(${ax.toFixed(0)}px,${ay.toFixed(0)}px)`;
      L.line.style.display = 'block'; L.line.setAttribute('x1', ax.toFixed(0)); L.line.setAttribute('y1', ay.toFixed(0)); L.line.setAttribute('x2', (right ? x : x + L.w).toFixed(0)); L.line.setAttribute('y2', (y + 10).toFixed(0));
    }
  }

  // ---- kadran ve harita ----
  const dial = $('dial').getContext('2d'), mini = $('mini').getContext('2d');
  // harita ekranı: küçük haritaya ya da menüdeki düğmeye dokununca açılır
  // ---- gaz kolu: yukarı ileri, aşağı tornistan, ortada boşta (çentikli) ----
  const gkol = $('mt-kol'), gtop = $('mt-top'), mCiz = () => { const g = s.motor.gaz, r = gkol.clientHeight / 2 - 22; gtop.style.transform = `translateY(${(-g * r).toFixed(1)}px)`; gkol.setAttribute('aria-valuenow', Math.round(g * 100)); };
  let mAktif = false; const mSet = (e) => { const b = gkol.getBoundingClientRect(), v = clamp(-((e.clientY - b.top) - b.height / 2) / (b.height / 2 - 22), -1, 1); G.motor.gaz(Math.abs(v) < 0.10 ? 0 : (v - Math.sign(v) * 0.10) / 0.90); mCiz(); };
  gkol.addEventListener('pointerdown', (e) => { if (G.lock && G.lock.gaz) { deny(gkol); return; } mAktif = true; gkol.setPointerCapture(e.pointerId); mSet(e); e.preventDefault(); }); gkol.addEventListener('pointermove', (e) => { if (mAktif) mSet(e); }); for (const n of ['pointerup', 'pointercancel']) gkol.addEventListener(n, () => { mAktif = false; });
  gkol.addEventListener('keydown', (e) => { if (e.key === 'ArrowUp' || e.key === 'ArrowDown') { G.motor.gaz(clamp(s.motor.gaz + (e.key === 'ArrowUp' ? 0.1 : -0.1), -1, 1)); e.preventDefault(); e.stopPropagation(); } });
  $('mt-dur').addEventListener('click', () => G.motor.durdur()); $('cr-motor').addEventListener('click', () => { if (s.motor.on) G.motor.durdur(); else G.motor.calistir(); openSheet(''); });
  $('cr-demir').addEventListener('click', () => { openSheet(''); const B = G.bagla, d = B.V.demir; if (B.V.asama === 'bagli') B.coz(); else if (d) B.demirAl(); else if (s.moored) G.say('Şamandıraya bağlıyız: demire gerek yok.', 'crew', 3); else if (s.areaMain > 3 || s.areaJib > 3 || s.bal.disari > 0.02) G.say('Önce yelkenler insin: demir yelkensiz atılır.', 'crew', 3.5); else B.demirAt(); });
  G.motorCiz = () => { if (!s.motor.on) return; mCiz(); const n = s.motor.n, y = Math.round(Math.abs(n) * 100); setTxt($('mt-d'), n > 0.03 ? 'İleri %' + y : n < -0.03 ? 'Tornistan %' + y : 'Boşta'); setTxt($('mt-rpm'), Math.round((850 + 2150 * Math.abs(n)) / 50) * 50 + ' d/dk'); };
  const chart = initChart(G), navEl = $('navline');
  G.chart = chart;
  $('mini').addEventListener('click', () => { openSheet(''); chart.open(); });
  $('mini').addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); chart.open(); } });
  $('b-chart').addEventListener('click', () => { openSheet(''); chart.open(); });
  navEl.addEventListener('click', () => { openSheet(''); chart.open(); });
  const tws = $('o-tws'); let twsY = '';
  function drawDial() {
    { const k = G.set.windKn, bf = [1, 4, 7, 11, 17, 22, 28, 34, 41, 48, 56, 64].findIndex((q) => k < q), y = Math.round(k) + ' kn · ' + (bf < 0 ? 12 : bf) + ' bofor'; if (y !== twsY) tws.textContent = twsY = y; }      // gerçek rüzgâr: ayarlanan ya da ölçülen değer
    const c = dial, R = 104, cx = 116, cy = 116;
    c.clearRect(0, 0, 232, 232); c.lineCap = 'round';
    c.strokeStyle = 'rgba(243,239,229,0.38)'; c.lineWidth = 2; c.beginPath(); c.arc(cx, cy, R, 0, 6.2832); c.stroke();
    const arc = (a0, a1, col) => { c.strokeStyle = col; c.lineWidth = 7; c.beginPath(); c.arc(cx, cy, R - 6, (a0 - 90) * DEG, (a1 - 90) * DEG); c.stroke(); };
    arc(22, 58, 'rgba(52,211,132,0.85)'); arc(-58, -22, 'rgba(255,82,82,0.85)');
    c.strokeStyle = 'rgba(243,239,229,0.5)'; c.lineWidth = 2;
    for (let a = 0; a < 360; a += 30) { const sn = Math.sin(a * DEG), cs = -Math.cos(a * DEG); c.beginPath(); c.moveTo(cx + sn * (R - 14), cy + cs * (R - 14)); c.lineTo(cx + sn * (R - (a % 90 ? 20 : 26)), cy + cs * (R - (a % 90 ? 20 : 26))); c.stroke(); }
    // tekne
    c.fillStyle = 'rgba(243,239,229,0.16)'; c.strokeStyle = 'rgba(243,239,229,0.9)'; c.lineWidth = 2.2;
    c.beginPath(); c.moveTo(cx, cy - 46); c.bezierCurveTo(cx + 19, cy - 18, cx + 17, cy + 22, cx + 12, cy + 42); c.lineTo(cx - 12, cy + 42); c.bezierCurveTo(cx - 17, cy + 22, cx - 19, cy - 18, cx, cy - 46); c.fill(); c.stroke();
    // yelkenler
    c.lineWidth = 4; c.strokeStyle = '#f3efe5';
    if (s.areaJib > 0) { c.beginPath(); c.moveTo(cx, cy - 44); c.quadraticCurveTo(cx + Math.sin(s.jib) * 20 + Math.cos(s.jib) * 6 * Math.sign(s.jib), cy - 44 + Math.cos(s.jib) * 20, cx + Math.sin(s.jib) * 36, cy - 44 + Math.cos(s.jib) * 36); c.stroke(); }
    if (s.areaMain > 0) { c.beginPath(); c.moveTo(cx, cy - 8); c.quadraticCurveTo(cx + Math.sin(s.boom) * 22 + Math.cos(s.boom) * 7 * Math.sign(s.boom), cy - 8 + Math.cos(s.boom) * 22, cx + Math.sin(s.boom) * 44, cy - 8 + Math.cos(s.boom) * 44); c.stroke(); }
    if (s.bal.disari > 0.3) { const b = s.bal, y = b.yan, ga = b.sim && b.gon ? b.gonA * DEG : 0.05, x0 = cx - (b.sim ? y : 0) * Math.sin(ga) * 34, y0 = b.sim ? cy - 8 - Math.cos(ga) * 34 : cy - 54, x1 = cx + y * 34, y1 = cy - 26 + 14 * (b.sim ? Math.cos(ga) : 1), d = 20 * b.dolu + 3; c.strokeStyle = '#ffb066'; c.lineWidth = 4.5; c.beginPath(); c.moveTo(x0, y0); c.quadraticCurveTo((x0 + x1) / 2 + y * d * 0.6, (y0 + y1) / 2 - d * 1.5, x1, y1); c.stroke(); if (b.sim && b.gon) { c.strokeStyle = 'rgba(243,239,229,0.8)'; c.lineWidth = 2.5; c.beginPath(); c.moveTo(cx, cy - 8); c.lineTo(x0, y0); c.stroke(); } }
    const arrow = (ang, col, len, w) => {
      const sn = Math.sin(ang), cs = -Math.cos(ang), x0 = cx + sn * (R - 2), y0 = cy + cs * (R - 2), x1 = cx + sn * (R - len), y1 = cy + cs * (R - len);
      c.strokeStyle = col; c.fillStyle = col; c.lineWidth = w; c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.stroke();
      c.beginPath(); c.moveTo(x1, y1); c.lineTo(x1 + sn * 12 - cs * 8, y1 + cs * 12 + sn * 8); c.lineTo(x1 + sn * 12 + cs * 8, y1 + cs * 12 - sn * 8); c.fill();
    };
    arrow(s.twa, 'rgba(243,239,229,0.75)', 24, 3);
    arrow(s.awa, '#ff6a2a', 34, 5);
    c.fillStyle = '#f3efe5'; c.font = '600 21px "Barlow Condensed", "Arial Narrow", sans-serif'; c.textAlign = 'center';
    c.fillText(Math.round(Math.abs(s.awa) / DEG) + '°', cx, cy + 78);
  }
  // küçük harita: teknenin 1,5 km çevresi (gerçek kıyı), rota şamandıraları, hedef yönü. Dokununca büyük harita açılır.
  let mSc = 3000;      // haritanın gösterdiği genişlik (m): limanda plan görünüşüne iner
  function drawMini() {
    const B = G.bagla, lim = B && B.etkin && B.V.yer && B.V.asama !== 'demirde', hed = lim ? clamp((B.V.q ? B.V.q.uz : 100) * 2.6, 90, 700) : 3000; mSc += (hed - mSc) * 0.22; if (Math.abs(hed - mSc) > 900) mSc = hed;
    const c = mini, S = 184, sc = S / mSc, cx = S / 2, cy = S / 2, org = G.org, ax = s.x + org.x, az = s.z + org.z;
    c.clearRect(0, 0, S, S);
    const X = (x) => cx + (x - s.x) * sc, Y = (z) => cy + (z - s.z) * sc;
    c.fillStyle = 'rgba(160,150,120,0.9)';
    chart.landPath(c, (x) => cx + (x - ax) * sc, (z) => cy + (z - az) * sc, ax - 1700, az - 1700, ax + 1700, az + 1700); c.fill('evenodd'); chart.duvar(c, (x) => cx + (x - ax) * sc, (z) => cy + (z - az) * sc, sc, 'rgba(178,168,138,0.95)', ax, az, mSc);
    if (mSc < 900) { limanPlani(c, sc, cx, cy, ax, az, S); return; }
    const nav = G.nav();
    if (nav) { c.strokeStyle = '#ff6a2a'; c.lineWidth = 2.5; c.setLineDash([7, 6]); c.beginPath(); c.moveTo(cx, cy); c.lineTo(cx + Math.sin(nav.brg) * S, cy - Math.cos(nav.brg) * S); c.stroke(); c.setLineDash([]); }
    G.WORLD.marks.forEach((m, i) => { const next = G.course.idx === i; c.fillStyle = '#ff6a2a'; c.beginPath(); c.arc(X(m[0]), Y(m[1]), next ? 6 : 4, 0, 6.2832); c.fill(); if (next) { c.strokeStyle = '#f3efe5'; c.lineWidth = 2; c.beginPath(); c.arc(X(m[0]), Y(m[1]), 10, 0, 6.2832); c.stroke(); } });
    c.fillStyle = '#f3efe5'; c.beginPath(); c.arc(X(G.WORLD.mooring[0]), Y(G.WORLD.mooring[1]), 4, 0, 6.2832); c.fill();
    c.fillStyle = 'rgba(243,239,229,0.55)'; for (const b of G.world.ai) if (!b.gizli) c.fillRect(X(b.x) - 2, Y(b.z) - 2, 4, 4);
    c.save(); c.translate(cx, cy); c.rotate(s.psi); c.fillStyle = '#f3efe5'; c.beginPath(); c.moveTo(0, -11); c.lineTo(6, 8); c.lineTo(-6, 8); c.fill(); c.restore();
    // rüzgâr oku (estiği yöne doğru)
    c.save(); c.translate(24, 24); c.rotate(s.twd + Math.PI); c.strokeStyle = '#ff6a2a'; c.fillStyle = '#ff6a2a'; c.lineWidth = 3; c.beginPath(); c.moveTo(0, 13); c.lineTo(0, -8); c.stroke(); c.beginPath(); c.moveTo(0, -15); c.lineTo(6, -5); c.lineTo(-6, -5); c.fill(); c.restore();
  }

  // liman planı: bağlı tekneler, boş yer, demir ve zincir, kendi teknemiz kendi boyunda
  function limanPlani(c, sc, cx, cy, ax, az, S) {
    const B = G.bagla, V = B.V, Y = V.yer, X = (x) => cx + (x - ax) * sc, Z = (z) => cy + (z - az) * sc, L = G.BD.spec.boy, en = G.BD.spec.en, tk = G.towns && G.towns.sokak ? G.towns.sokak.yakinTekne(ax, az, mSc * 0.8) : [];
    const govdeCiz = (w, h) => { c.beginPath(); c.moveTo(0, -h / 2); c.quadraticCurveTo(w * 0.62, -h * 0.10, w * 0.46, h / 2); c.lineTo(-w * 0.46, h / 2); c.quadraticCurveTo(-w * 0.62, -h * 0.10, 0, -h / 2); c.closePath(); };
    c.fillStyle = 'rgba(243,239,229,0.62)'; for (const t of tk) { c.save(); c.translate(X(t[0]), Z(t[1])); c.rotate(Math.PI - t[4]); govdeCiz(t[2] * sc, t[3] * sc); c.fill(); c.restore(); }
    if (Y) { const t = [-Y.nz, Y.nx], w = Y.en / 2, d = L + 1.5, P = (o, y) => [X(Y.x + Y.nx * o + t[0] * y), Z(Y.z + Y.nz * o + t[1] * y)]; c.strokeStyle = '#ff6a2a'; c.lineWidth = 2; if (V.asama !== 'bagli') { c.setLineDash([5, 4]); c.beginPath(); for (const [i, q] of [P(0.3, -w), P(d, -w), P(d, w), P(0.3, w)].entries()) if (i) c.lineTo(...q); else c.moveTo(...q); c.stroke(); c.setLineDash([]); } if (Y.zincir) { c.strokeStyle = '#ff8f7a'; c.setLineDash([2, 4]); c.beginPath(); c.moveTo(...P(Y.zincir, -60)); c.lineTo(...P(Y.zincir, 60)); c.stroke(); c.setLineDash([]); } }
    const C = Math.cos(s.psi), Sn = Math.sin(s.psi); if (V.demir) { const d = V.demir, dx = X(d.x), dz = Z(d.z); c.strokeStyle = 'rgba(243,239,229,0.75)'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(cx + Sn * L * 0.47 * sc, cy - C * L * 0.47 * sc); c.lineTo(dx, dz); c.stroke(); c.lineWidth = 2; c.beginPath(); c.moveTo(dx, dz - 7); c.lineTo(dx, dz + 5); c.moveTo(dx - 5, dz + 1); c.quadraticCurveTo(dx, dz + 9, dx + 5, dz + 1); c.stroke(); }
    c.strokeStyle = '#f3efe5'; c.lineWidth = 1.5; for (const k of V.kic) if (k.on >= 1) { c.beginPath(); c.moveTo(cx + (Sn * k.a + C * k.b) * sc, cy + (-C * k.a + Sn * k.b) * sc); c.lineTo(X(k.bx), Z(k.bz)); c.stroke(); }
    c.save(); c.translate(cx, cy); c.rotate(s.psi); c.fillStyle = '#ffffff'; c.strokeStyle = '#06121c'; c.lineWidth = 1.5; govdeCiz(Math.max(5, en * sc), Math.max(13, L * sc)); c.fill(); c.stroke(); c.restore();
    c.save(); c.translate(24, 24); c.rotate(s.twd + Math.PI); c.strokeStyle = '#ff6a2a'; c.fillStyle = '#ff6a2a'; c.lineWidth = 3; c.beginPath(); c.moveTo(0, 13); c.lineTo(0, -8); c.stroke(); c.beginPath(); c.moveTo(0, -15); c.lineTo(6, -5); c.lineTo(-6, -5); c.fill(); c.restore(); void S;
  }

  // ---- bildirimler, eğitim kartı ----
  const toast = $('toast'); let toastT = 0;
  // ileti görev kartının üstüne binerse önce altına, olmazsa (yatay ekranda) soluna, o da olmazsa üstüne kayar
  const toastYer = () => {
    toast.style.transform = ''; const k = $('gorev'); if (!k || !k.offsetWidth) return; const c = k.getBoundingClientRect(), t = toast.getBoundingClientRect(); if (t.right < c.left || t.left > c.right || t.bottom < c.top || t.top > c.bottom) return;
    const bos = (dx, dy) => t.left + dx > 6 && t.top + dy > 6 && ['action', 'b-lines', 'drawer', 'strips', 'motor'].every((id) => { const e = $(id); if (!e || !e.offsetWidth) return true; const r = e.getBoundingClientRect(); return t.right + dx < r.left - 2 || t.left + dx > r.right + 2 || t.bottom + dy < r.top - 2 || t.top + dy > r.bottom + 2; });
    for (const [dx, dy] of [[0, c.bottom + 5 - t.top], [c.left - 8 - t.right, 0], [0, c.top - 6 - t.bottom]]) if (bos(dx, dy)) { toast.style.transform = `translate(calc(-50% + ${dx.toFixed(0)}px), ${dy.toFixed(0)}px)`; return; }
  };
  const lesson = { el: $('lesson'), title: $('l-title'), doEl: $('l-do'), bodyEl: $('l-body'), task: $('l-task'), dots: $('l-dots'), bar: $('l-bar'), next: $('l-next'), show: $('l-show'), menu: $('l-menu'), geri: $('l-geri'), fig: $('l-fig'), kart: $('l-kart'), soru: $('l-soru'), ses: $('l-ses') };
  // kartı sesli okuma: telefonun kendi Türkçe sesi
  let sesli = !!G.store('sesli'), sesSon = '';
  const sesUI = () => { lesson.ses.classList.toggle('on', sesli); lesson.ses.setAttribute('aria-pressed', sesli); };
  function oku(t) { const S = window.speechSynthesis; if (!S || t === sesSon) return; sesSon = t; S.cancel(); if (!sesli || !t) return; const u = new SpeechSynthesisUtterance(t); u.lang = 'tr-TR'; u.rate = 1.0; const v = S.getVoices().find((q) => q.lang && q.lang.startsWith('tr')); if (v) u.voice = v; S.speak(u); }
  lesson.ses.addEventListener('click', () => { sesli = !sesli; G.store('sesli', sesli); sesUI(); const t = sesSon; sesSon = ''; if (sesli) oku(t || kartMetni); else if (window.speechSynthesis) window.speechSynthesis.cancel(); }); let kartMetni = ''; sesUI();
  const mk = $('marker'), mkT = $('mk-t');
  const el = { spd: $('v-spd'), hdg: $('v-hdg'), tws: $('v-tws'), heel: $('v-heel'), vmg: $('v-vmg'), lee: $('v-lee'), pos: $('v-pos'), tack: $('v-tack'), trM: $('tr-m'), trJ: $('tr-j'), trD: $('tr-d'), trT: $('tr-t') };
  const setTxt = (e, t) => { if (e.textContent !== t) e.textContent = t; };
  let slow = 0, frameN = 0, gSig = '', lesSig = '';
  // dersler listesi
  const dList = $('d-list');
  function showLessons(list) {
    dList.innerHTML = ''; let grup = '';
    list.forEach((d, i) => {
      if (d.grup !== grup) { grup = d.grup; const h = document.createElement('h4'); h.textContent = grup; dList.appendChild(h); }
      const b = document.createElement('button'); b.className = 'ders' + (d.done ? ' done' : '') + (d.cur ? ' cur' : '');
      const n = document.createElement('i'); n.textContent = d.done ? '\u2713' : String(i + 1);
      const t = document.createElement('span'), t1 = document.createElement('b'), t2 = document.createElement('small'); t1.textContent = d.ad; t2.textContent = d.alt; t.append(t1, t2);
      b.append(n, t); b.addEventListener('click', () => { openSheet(''); body.classList.add('playing'); G.tutorial.open(i); marks.forEach((m) => m()); windUI(); });
      dList.appendChild(b);
    });
    openSheet('dersler');
    const c = dList.querySelector('.cur'); if (c) c.scrollIntoView({ block: 'center' });
  }
  $('b-dersler').addEventListener('click', () => showLessons(G.tutorial.list()));
  const trimTxt = (d, tol, area, luff) => area <= 0 ? ['inik', ''] : luff > 0.5 ? ['yaprak: kas', 'w'] : d < -tol ? ['kas', 'w'] : d > tol ? ['boşla', 'w'] : ['iyi', 'g'];

  const ui = {
    strips,
    // ders kartı. o: { title, dots, frac, do, why, task, done, final, next, nextLabel, demo, demoOn, show }
    lesson(o) {
      body.classList.toggle('lesson-on', !!o);
      if (!o) { oku(''); if (lesSig) { lesson.el.classList.remove('show'); lesSig = ''; body.classList.remove('les-trim', 'les-inst'); for (const k in strips) for (const st of strips[k]) st.last = -1; placeDrawerBtn(); G.cam.bias = 0; } return; }
      lesson.el.classList.add('show'); lesson.el.classList.toggle('ok', !!o.done); lesson.el.classList.toggle('fin', !!o.final);
      setTxt(lesson.title, o.title); setTxt(lesson.dots, o.dots || ''); lesson.bar.style.width = Math.round((o.frac || 0) * 100) + '%';
      setTxt(lesson.task, o.task || ''); lesson.task.classList.toggle('done', !!o.done);
      lesson.next.style.display = o.next ? '' : 'none'; setTxt(lesson.next, o.nextLabel || 'İleri');
      lesson.show.style.display = o.demo ? '' : 'none'; lesson.show.classList.toggle('on', !!o.demoOn); setTxt(lesson.show, o.demoOn ? 'Durdur' : 'Göster');
      body.classList.toggle('les-trim', o.show === 'trim'); body.classList.toggle('les-inst', o.show === 'inst');
      lesson.geri.style.display = o.geri ? '' : 'none';
      const sig = [o.title, o.do, o.why, !!o.next, !!o.demo, !!o.task, o.show, o.fig || '', o.kart || '', o.soru ? o.soru.s.join() + o.soru.y.join() + o.soru.d : ''].join('|');
      if (sig !== lesSig) {
        lesSig = sig; setTxt(lesson.doEl, o.do || ''); lesson.bodyEl.innerHTML = isaretle(o.why || '');
        const fg = o.fig ? sekil(o.fig) : ''; lesson.fig.hidden = !fg; if (lesson.fig.dataset.s !== String(o.fig || '')) { lesson.fig.dataset.s = String(o.fig || ''); lesson.fig.innerHTML = fg; }
        lesson.kart.hidden = !o.kart; if (o.kart) kartYaz(lesson.kart, HALAT[o.kart]);
        lesson.soru.hidden = !o.soru; if (o.soru) { lesson.soru.innerHTML = ''; o.soru.s.forEach((t, i) => { const b = document.createElement('button'); b.textContent = t; if (o.soru.d === i) b.className = 'd'; else if (o.soru.y.includes(i)) b.className = 'y'; b.addEventListener('click', () => o.soru.sec(i)); lesson.soru.append(b); }); }
        fitLesson(); kartMetni = (o.do || '') + '. ' + (o.why || '') + (o.kart ? ' ' + SATIR.map(([a, k]) => a.toLocaleLowerCase('tr') + ': ' + HALAT[o.kart][k]).join(' ') : '') + (o.soru ? ' ' + o.soru.s.join(', ya da ') + '?' : ''); if (o.soru && o.soru.d >= 0) kartMetni = 'Doğru.'; oku(kartMetni);
      }
    },
    onLesson(h) { lesson.next.onclick = h.next; $('l-skip').onclick = () => { openSheet(''); h.skip(); }; lesson.show.onclick = h.demo; lesson.menu.onclick = h.menu; lesson.geri.onclick = h.geri; },
    halatKarti, get kartSayi() { return kartAcildi; }, get sozSayi() { return sozAcildi; }, sozKapat: () => soz.classList.remove('show'), kapat: () => openSheet(''),
    lessons: showLessons,
    // Yönlendirme. g: { keys: gösterilen halatlar, dir: +1 kas / -1 laşka / 0, goal: ilk halatın hedef değeri ya da null,
    //   tiller: dümen öğrencide mi, tdir: dümen oku (-1 sol, +1 sağ, 2 iki yön, 0 yok), action: bağlama düğmesi, spot: 'dial', cam: ekranı sürükle işareti }
    guide(g) {
      gd = g;
      body.classList.toggle('les-gaz', !!g && !!g.liman); gkol.classList.toggle('hl', !!g && !!g.gaz);
      const sig = g ? [g.keys.join(), g.dir, g.goal === null ? '' : 1, g.tiller, g.tdir, g.action, g.spot, g.cam, g.crew, g.drawer, g.keys.includes('mainSheet') ? s.mainKey : ''].join('|') : '';
      if (sig === gSig) return;
      const keysSig = g ? g.keys.join() : '', oldKeys = gSig.split('|')[0];
      gSig = sig;
      body.classList.toggle('guide', !!g); body.classList.toggle('cam-hint', !!g && !!g.cam);
      for (const k in strips) for (const st of strips[k]) {
        const on = !!g && ac(g.keys).includes(k), first = on && (g.keys[0] === k || g.keys[0] === 'mainSheet');
        st.el.classList.toggle('hl', on); st.el.classList.toggle('dn', on && g.dir > 0); st.el.classList.toggle('up', on && g.dir < 0);
        st.el.classList.toggle('goal', first && g.goal !== null); if (!first) st.goal = -1;
      }
      til.classList.toggle('lock', !!g && !g.tiller); til.classList.toggle('crew', !!g && !!g.crew); til.classList.toggle('hl', !!g && g.tiller);
      til.classList.toggle('tr', !!g && g.tiller && g.tdir === 1); til.classList.toggle('tl', !!g && g.tiller && g.tdir === -1); til.classList.toggle('tb2', !!g && g.tiller && g.tdir === 2);
      act.classList.toggle('hl', !!g && g.action);
      $('dialwrap').classList.toggle('spot', !!g && g.spot === 'dial'); $('inst').classList.toggle('spot', !!g && g.spot === 'inst');
      if (!g) return;
      if (keysSig !== oldKeys || !oldKeys) {
        // gösterilen halat çekmecedeyse çekmece açılır ve o halat görünür yere kayar; değilse kapanır (görüş açık kalsın)
        const need = g.keys.some((k) => !anaSira(k));
        if (need !== drawer.classList.contains('show')) setDrawer(need);
        const first = [...dscr.children].find((c) => g.keys.includes(c.dataset.line));
        if (first) dscr.scrollLeft = Math.max(0, first.offsetLeft - (dscr.clientWidth - first.offsetWidth) / 2);
      }
    },
    drawerOpen: () => drawer.classList.contains('show'),
    setDrawer: (on) => setDrawer(on),
    // eğitimde tek bir parçayı adıyla göster (key: arma noktası; null: kaldır)
    point(key, text) {
      ptr.on = !!key; ptr.key = key || ''; ptr.el.textContent = text || ''; ptr.w = (text || '').length * 7.3 + 14;
      if (!ptr.on) { ptr.el.style.display = 'none'; ptr.dot.style.display = 'none'; ptr.line.style.display = 'none'; }
      labBox.style.display = G.set.labels > 0 || ptr.on ? 'block' : 'none';
    },
    setLabels(n) { setLabelGroup(n | 0); },
    update(dt, camera) {
      if (sheets.crew.classList.contains('show')) { ekipSay -= dt; if (ekipSay <= 0) { ekipSay = 0.5; ekipYaz(); } }
      frameN++;
      const W = window.innerWidth, H = window.innerHeight;
      if (!body.classList.contains('playing')) return;
      refreshStrips(dt);
      knob.style.transform = `translateX(${(tilV * (til.clientWidth / 2 - 30)).toFixed(1)}px)`;
      const tut = !!G.pilot && !gd && !G.tillerHeld && !s.moored; if (til.classList.contains('tut') !== tut) til.classList.toggle('tut', tut); if (tut) { setTxt(tCrew.firstChild, 'EKİPTE'); setTxt(tCrew.lastChild, G.pilot.psi !== undefined ? 'ROTA ' + String(Math.round((G.pilot.psi / DEG + 360) % 360) % 360).padStart(3, '0') + '°' : Math.round(G.pilot.twa) + '°'); } else if (gd) { setTxt(tCrew.firstChild, 'DÜMEN'); setTxt(tCrew.lastChild, 'EKİPTE'); }
      G.motorCiz(); setTxt($('cr-motor'), s.motor.on ? 'Motoru durdur' : 'Motoru çalıştır'); if (G.bagla) setTxt($('cr-demir'), G.bagla.V.asama === 'bagli' ? 'Halatları çöz' : G.bagla.V.demir ? 'Demir al' : 'Demir at');
      rudEl.style.transform = `translateX(${(s.rudder * (G.set.tillerMode === 'yeke' ? -1 : 1) * (til.clientWidth / 2 - 30)).toFixed(1)}px)`;
      bl.classList.toggle('hl', !!gd && !drawer.classList.contains('show') && (!!gd.drawer || gd.keys.some((k) => !anaSira(k))));
      if (!locked('mainP')) { if (keys.w) G.haul('mainSheet', dt * 0.5); if (keys.s) G.haul('mainSheet', -dt * 0.5); }
      if (G.set.labels || ptr.on) updateLabels(camera, W, H);
      // sıradaki şamandıra işareti
      const c = G.course, tgt = G.markAt ? (s.moored ? null : G.markAt) : c.running ? (c.idx < G.WORLD.marks.length ? G.WORLD.marks[c.idx] : G.WORLD.mooring) : (!s.moored && G.mode !== 'egitim' && G.mode !== 'canli' && G.mode !== 'gorev' ? G.WORLD.marks[0] : null);
      if (tgt && !G.photo) {
        v.set(tgt[0], 3.2, tgt[1]).project(camera);
        let x = v.x, y = v.y; if (v.z > 1) { x = -x; y = -1; }
        x = clamp(x, -0.86, 0.86); y = clamp(y, -0.34, 0.62);
        mk.style.display = 'block'; mk.style.transform = `translate(${clamp((x * 0.5 + 0.5) * W - 34, W > H && y < 0.5 ? 172 : 6, W > H ? W - 290 : W - 76).toFixed(0)}px,${((-y * 0.5 + 0.5) * H - 14).toFixed(0)}px)`;
        if (frameN % 12 === 0) setTxt(mkT, (G.markAt ? 'Şamandıra ' : c.idx < G.WORLD.marks.length ? (c.idx + 1) + '. ' : 'Bağlama ') + Math.round(Math.hypot(tgt[0] - s.x, tgt[1] - s.z)) + ' m');
      } else mk.style.display = 'none';
      // bildirim satırı: halat çekilirken o halatın etkisi, yoksa sıradaki bildirim
      if (cap.key && (touching > 0 || cap.t > 0)) {
        if (touching === 0) cap.t -= dt;
        cap.tick -= dt;
        if (cap.tick <= 0 || !toast.classList.contains('cap')) { cap.tick = 0.1; const txt = lineInfo(cap.key); if (txt !== cap.txt || !toast.classList.contains('cap')) { cap.txt = txt; toast.textContent = txt; toast.className = 'sh show cap'; } }
      } else {
        if (toast.classList.contains('cap')) { toast.className = 'sh'; cap.key = null; cap.txt = ''; toastT = 0.15; }
        toastT -= dt;
        if (toastT <= 0) { if (G.msg.length) { const m = G.msg.shift(); toast.textContent = m.text; toast.className = 'sh show ' + m.kind; toastT = m.secs; toastYer(); } else if (toast.classList.contains('show')) toast.classList.remove('show'); }
      }
      slow += dt; if (slow < 0.1) return; slow = 0;
      setTxt(el.spd, (s.sog / KN).toFixed(1)); setTxt(el.hdg, String(Math.round(((s.psi / DEG) % 360 + 360) % 360)).padStart(3, '0'));
      setTxt(el.tws, Math.round(s.tws / KN) + ' kn'); setTxt(el.heel, Math.round(Math.abs(s.phi) / DEG) + '°'); setTxt(el.vmg, (s.vmg / KN).toFixed(1)); setTxt(el.lee, Math.abs(s.leeway / DEG).toFixed(0) + '°');
      const sails = s.areaMain > 0 || s.areaJib > 0;
      const bg = G.bagla ? G.bagla.V.asama : 'yok', dem = bg === 'demirde' || bg === 'geri' || bg === 'halat'; setTxt(el.pos, s.moored ? 'Şamandırada' : bg === 'bagli' || bg === 'coz' ? 'Rıhtımda' : dem && !s.motor.on ? 'Demirde' : (sails ? (s.kelebek ? 'Ayı bacağı' : pointOfSail(s.twa)) : s.motor.on ? 'Motorla' : 'Yelkensiz'));
      setTxt(el.tack, s.moored ? 'pruva rüzgârda' : bg === 'bagli' || bg === 'coz' ? 'kıçtan kara bağlı' : dem ? 'demir dışarıda' : (sails ? (s.kacma > 0 ? 'kaçıyor: kavança yakın' : s.tackSide < 0 ? 'sancak kontra' : 'iskele kontra') : s.motor.on ? (s.motor.n < -0.03 ? 'tornistan' : s.motor.n > 0.03 ? 'ileri yol' : 'boşta') : 'sürükleniyor'));
      const tm = trimTxt(s.sheetIdeal - s.L.mainSheet, 0.07, s.areaMain, s.luffMain), tj = s.ort > 0.5 && s.areaJib > 0 ? ['sönük', 'w'] : trimTxt(s.jibIdeal - s.L[s.jibKey], 0.09, s.areaJib, s.luffJib);
      setTxt(el.trM, tm[0]); el.trM.className = tm[1]; const bl2 = s.bal, bu = bl2.disari > 0.02; setTxt(el.trJ, bu ? (bl2.suda ? 'suda' : bl2.dolu < 0.4 ? (s.L.balMandar < 0.9 ? 'basılıyor' : 'sönük') : bl2.kivrim > 0.62 ? 'kıvrıldı: kas' : bl2.fazla > 16 ? 'boşla' : 'iyi') : tj[0]); el.trJ.className = bu ? (bl2.dolu > 0.4 && bl2.kivrim <= 0.62 && bl2.fazla <= 16 ? 'g' : 'w') : tj[1]; setTxt(el.trJ.previousElementSibling, bu ? 'BALON' : 'FLOK');
      // ana yelkenin biçimi: torba derinliği ve burkulma (rüzgârın istediğine yakınsa yeşil)
      if (s.areaMain > 0) { const dTw = s.twist - s.twistOpt; setTxt(el.trD, '%' + Math.round(s.depthMain * 100)); setTxt(el.trT, Math.round(s.twist) + '°' + (dTw > 4 ? ' açık' : dTw < -3 ? ' kapalı' : '')); el.trT.className = dTw > 4 || dTw < -3 ? 'w' : 'g'; }
      else { setTxt(el.trD, '—'); setTxt(el.trT, '—'); el.trT.className = ''; }
      drawDial(); drawMini(); chart.update(0.1);
      setTxt(navEl, chart.navLine() || (landQ.matches ? 'Harita' : ''));
      // bağlama düğmesi
      const want = G.aksiyon && !(G.aksiyon.bagla && locked('action')) && !(G.aksiyon.ad === 'Halatları çöz' && G.gorev && G.gorev.aktif) ? 'ozel' : locked('action') ? '' : s.moored && (s.areaMain > 4 || s.areaJib > 4) ? 'cast' : (G.nearMooring ? 'pick' : '');
      if (want !== actMode) { actMode = want; act.classList.toggle('show', !!want); body.classList.toggle('ak', !!want); act.textContent = want === 'ozel' ? G.aksiyon.ad : want === 'cast' ? 'Baş halatını mola et' : 'Şamandırayı al'; fitLesson(); }
      if (sheets.menu.classList.contains('show') && frameN % 30 === 0) refreshMenu();
    },
  };
  // hazır olunca başlat düğmelerini aç
  const enable = () => {
    if (!G.ready) { setTimeout(enable, 100); return; }
    // kayıtlı seyir varsa (ve tekne bağlama yerinden uzaktaysa) açılışta "devam et" çıkar
    const v = G.savedVoyage && G.savedVoyage(), home = G.WORLD.mooring, far = v && Math.hypot(v.x - (home[0] + G.org.x), v.z - (home[1] + G.org.z)) > 400;
    if (far) { $('st-resume').hidden = false; $('st-resume-txt').textContent = (v.where || 'Kayıtlı konum') + (v.dest ? ' · hedef ' + v.dest : '') + ' · ' + new Date(v.at).toLocaleString('tr-TR', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' }); }
    { const cy = () => { const m = G.canli.ozet(); if (m) $('st-canli-txt').textContent = m; }; cy(); G.canli.indir(false).then(cy); }      // açılışta o anki hava düğmenin altında yazar
    document.querySelectorAll('#start [data-start]').forEach((b) => { b.disabled = false; }); $('st-gorev').hidden = false; document.querySelector('#start .go').classList.add('dort');
    const ls = G.tutorial.list(), nDone = ls.filter((d) => d.done).length, nx = ls.findIndex((d) => !d.done); $('st-egitim-txt').textContent = `${ls.length} kısa ders: her halat için ayrı, her adımda tek iş.`;
    if (nDone > 0) $('st-egitim-txt').textContent = nx < 0 ? 'Bütün dersler tamam. Baştan başlar; istediğin derse Dersler düğmesinden geçersin.' : `Kaldığın yerden: ${nx + 1}. ders, ${ls[nx].ad}. ${nDone} / ${ls.length} ders tamam.`;
  };
  enable();
  return ui;
}
