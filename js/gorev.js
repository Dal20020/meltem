// Görev: Pire (Zea) → Egina → Poros → Hydra. Üç ayak, iki uğrak: kumanya eksik çıkılır, yolda biter, limandan alınır.
// Her ayakta gerçekteki sıra: halatları çöz, motorla çık, yelken bas, seyir, yelken indir, gir, demir at, kıçtan kara bağlan.
// Rota noktaları gerçek kılavuz bilgisine göredir: Plakakia açıktan dönülür, Moni batısından geçilir, Poros'a batı geçidinden girilir, kentin
// önündeki boğazdan çıkılır; Skyllaion ile Spathi arası resiftir, derin geçit Spathi ile Skilli arasındadır (16–20 m, dar, hidrofiller hızla çıkar).
// Uzun yolda "İlerlet": ekip vardiyayı sürdürür, tekne haritada yol alır. Hız uydurma değildir: seçilen teknenin o rüzgâr ve açıdaki hızı fizikten
// hesaplanır (kutup); motorla gidiliyorsa yakıt harcanır. Karar gereken yerde güverteye dönülür.
import { DEG, clamp } from './lib.js';
import { createKumanya, MAL, DUKKAN, LIMANLAR, acilis } from './kumanya.js';

const NM = 1852, KN = 0.514444, wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)), mod24 = (h) => ((h % 24) + 24) % 24;
const N = (ad, x, z, r, ek) => ({ ad, x, z, r, ...ek }), A1 = { ara: 1 }, KN1 = { ara: 1, kanal: 1 }, EL = { ara: 1, lim: 1, kanal: 1 };
// ara: kartsız ara nokta. kanal: dar su, noktalar ortasından geçer, sapılmaz. lim: liman içi, 3 knot. elle: kendin geçersin, ilerletilmez. acik: açık su, yelken basılır. giris: yelken burada iner. dur: ilerletmede bu kadar kala güverteye dönülür
export const BACAK = {
  Egina: [N('Zea kanalı', 13115, -31552, 30, EL), N('Zea kanalı', 13180, -31470, 40, EL), N('Zea açığı', 13290, -31060, 140, { acik: 1 }), N('Piraiki açığı', 13180, -30250, 250, A1),
    N('Lagouses güneyi', -1800, -16200, 600, { dur: 700, soz: 'Sancakta Lagouses adacıkları: taşlık, güneyinden geçiyoruz. İskelede Egina\'nın kuzey kıyısı.' }), N('Plakakia açığı', -7900, -14700, 800, { dur: 1000, soz: 'Plakakia feneri iskelede: Egina\'nın kuzeybatı ucu. Önü sığ, açıktan dönüyoruz.' }), N('Egina batısı', -8000, -12200, 500, A1),
    N('Egina açığı', -7100, -10250, 330, { dur: 700, giris: 'Egina', soz: 'Egina limanı. İskelede kuzey mendireği, ucunda beyaz şapel; sancakta güney mendireği. Feribotlar hızlı girip çıkar.' }),
    N('Egina liman ağzı', -6640, -10310, 60, EL), N('Egina limanı', -6530, -10408, 45, EL), N('Egina, kuzey rıhtımı', -6470, -10470, 60, { bagla: 'Egina', elle: 1 })],
  Poros: [N('Egina liman ağzı', -6530, -10408, 45, EL), N('Egina liman ağzı', -6640, -10310, 60, EL), N('Egina açığı', -7150, -10100, 300, { acik: 1 }),
    N('Moni açığı', -7450, -4300, 600, { dur: 800, mola: 1, soz: 'İskelede Moni adacığı, ardında Perdika.' }), N('Dana açığı', -6950, 12800, 500, { dur: 800, soz: 'Dana feneri iskele başta. Poros\'un batı geçidi onun güneyinde; dağların arasında rüzgâr hamle hamle gelir.' }),
    N('Batı geçidi', -6950, 14050, 170, KN1), N('Batı geçidi', -7220, 14600, 150, KN1), N('Batı geçidi', -7050, 15120, 170, KN1), N('Batı geçidi', -6000, 15650, 200, KN1),
    N('Poros koyu', -5250, 15880, 200, { kanal: 1, dur: 260, giris: 'Poros', soz: 'Poros koyundayız: yelkenler burada iner. Kuzey rıhtımının 30 metre açığında, dipte eski bir zincir yatar.' }),
    N('Poros koyu', -4760, 16120, 110, EL), N('Poros koyu', -4480, 16430, 80, EL), N('Poros, kuzey rıhtımı', -4205, 16515, 60, { bagla: 'Poros', elle: 1 })],
  Hydra: [N('Poros boğazı', -4360, 16560, 60, EL), N('Poros boğazı', -4440, 16680, 60, KN1), N('Poros boğazı', -4430, 16805, 60, KN1), N('Poros boğazı', -4310, 16930, 60, KN1), N('Poros boğazı', -4100, 17000, 70, KN1), N('Poros boğazı', -3880, 17050, 60, KN1), N('Poros boğazı', -3740, 17140, 50, KN1), N('Poros boğazı', -3650, 17250, 50, KN1), N('Poros boğazı', -3590, 17310, 50, KN1), N('Poros boğazı', -3480, 17380, 50, KN1), N('Poros boğazı', -3380, 17460, 60, KN1), N('Poros boğazı', -3150, 17500, 80, KN1), N('Poros boğazı', -2700, 17420, 90, KN1), N('Poros boğazı', -2300, 17230, 110, KN1),
    N('Poros doğusu', -1000, 17300, 300, { acik: 1, dur: 320 }), N('Kalaureia güneyi', 1100, 18200, 350, A1), N('Skyllaion yaklaşması', 2500, 20600, 350, { dur: 900, karar: 1, soz: 'Skyllaion Burnu. Spathi ile kara arası resif: geçilmez. Geçit Spathi ile Skilli arasında.' })],
};
const GECIT = [N('Tselevinia yolu', 2720, 22500, 160, KN1), N('Tselevinia yolu', 2880, 23150, 110, KN1), N('Tselevinia yolu', 2925, 23390, 80, KN1), N('Tselevinia geçidi', 2965, 23610, 60, { dar: 1, elle: 1 }), N('Tselevinia geçidi', 3080, 23715, 55, { ara: 1, elle: 1 }), N('Tselevinia geçidi', 3210, 23840, 60, { ara: 1, elle: 1 }), N('Tselevinia geçidi', 3380, 24010, 80, KN1), N('Geçit güneyi', 3450, 24500, 220, A1)];
const DIS = [N('Skilli doğusu', 5050, 22950, 300, A1), N('Skilli güneyi', 4100, 24700, 300, A1)];
const SON = [N('Hydra kanalı', 2700, 25600, 450, A1), N('Hydra açığı', -2700, 31500, 600, { dur: 1000, giris: 'Hydra', soz: 'Hydra: iki yanında toplu tabyalar, sancakta mendirek ve önünde taşlar. Rıhtım kalabalık, demirler birbirinin üstüne düşer.' }), N('Hydra ağzı', -3000, 32500, 140, EL), N('Hydra ağzı', -3062, 32900, 55, EL), N('Hydra ağzı', -3030, 33040, 40, EL), N('Hydra limanı', -2985, 33130, 35, EL), N('Hydra, güney rıhtımı', -2992, 33275, 45, { bagla: 'Hydra', elle: 1 })];
const SIRA = ['Egina', 'Poros', 'Hydra'];

// 20 Temmuz, 37,7° K 23,5° D: güneşin yüksekliği ve yönü (yerel yaz saati)
export function gunes(saat) {
  const d = 20.6 * DEG, f = 37.7 * DEG, H = (saat - 13.53) * 15 * DEG, el = Math.asin(Math.sin(f) * Math.sin(d) + Math.cos(f) * Math.cos(d) * Math.cos(H)), az = Math.atan2(Math.sin(H), Math.cos(H) * Math.sin(f) - Math.tan(d) * Math.cos(f)) + Math.PI;
  return { el: el / DEG, az: ((az / DEG) % 360 + 360) % 360 };
}
// Meltem: sabah hafif, öğleden sonra sertleşir, akşam diner; Hydra kanalında doğuya döner. Günden güne biraz değişir
export function meltem(saat, z) {
  const h = mod24(saat), g = Math.floor(saat / 24), a = Math.exp(-Math.pow((h - 15.6) / 3.3, 2)), kn = 8.5 + 9.5 * a * (1 - 0.12 * g) + 1.2 * Math.sin(saat * 2.1), yon = 14 + 8 * Math.sin(saat * 0.9) + 34 * clamp((z - 21500) / 5000, 0, 1);
  return { kn: Math.round(clamp(kn, 5, 24)), yon: Math.round(yon) };
}
const saatYaz = (s) => { const m = Math.floor(mod24(s) * 60 + 1e-6); return String(Math.floor(m / 60)).padStart(2, '0') + '.' + String(m % 60).padStart(2, '0'); }, para = (x) => x.toFixed(x % 1 ? 2 : 0).replace('.', ',') + ' €';
const sicak = (h) => 24 + 7.5 * Math.exp(-Math.pow((mod24(h) - 15) / 5.2, 2));

export function createGorev(G) {
  const geo = G.geo, s = G.s, el = (id) => document.getElementById(id), K = createKumanya(G);
  const V = { aktif: false, adim: '', bacak: 'Egina', liman: 'Zea', idx: 0, saat: 9, rota: [], yol: 0, defter: [], il: null, enHiz: 0, olay: null, planli: [], tamir: 0, hizU: 0 };
  let t = 0, acikT = 0, son = null, ruzT = 0, dstK = 0, uyariT = 0, kumT = 0, sepet = {};
  const abs = () => [s.x + G.org.x, s.z + G.org.z], hedef = () => V.rota[V.idx] || V.rota[V.rota.length - 1], sonraki = () => { for (let i = V.idx; i < V.rota.length; i++) if (!V.rota[i].ara) return V.rota[i]; return hedef(); };
  const kalan = (dek) => { const [x, z] = abs(); let d = Math.hypot(hedef().x - x, hedef().z - z); for (let i = V.idx; i + 1 < V.rota.length && V.rota[i] !== dek; i++) d += Math.hypot(V.rota[i + 1].x - V.rota[i].x, V.rota[i + 1].z - V.rota[i].z); return d; };
  const yaz = (metin) => { if (V.defter.slice(-4).some((q) => q.m === metin)) return; V.defter.push({ s: (V.saat >= 24 ? `${Math.floor(V.saat / 24) + 1}. gün ` : '') + saatYaz(V.saat), m: metin }); if (V.defter.length > 80) V.defter.shift(); };
  const mil = (m) => (m / NM).toFixed(m < 18520 ? 1 : 0).replace('.', ','), derece = (r) => String(Math.round(((r / DEG) % 360 + 360) % 360) % 360).padStart(3, '0');
  const sure = (sn) => { if (!isFinite(sn)) return '—'; const m = Math.round(sn / 60); return m < 60 ? m + ' dk' : Math.floor(m / 60) + ' sa ' + String(m % 60).padStart(2, '0') + ' dk'; };
  const B = () => G.bagla.V;

  // ---- kart ----
  function kart(is, metin, b1, b2) { el('g-is').textContent = is; el('g-yaz').textContent = metin || ''; for (const [id, b] of [['g-b1', b1], ['g-b2', b2]]) { const e = el(id); e.hidden = !b; if (b) { e.textContent = b[0]; e.onclick = b[1]; } } el('gorev').classList.add('show', 'acik'); acikT = ['bagli', 'yelken', 'giris', 'bagla'].includes(V.adim) || (V.adim === 'liman' && !V.oto) ? 1e9 : 16; }
  function satir() {
    if (!V.aktif) return; el('g-saat').textContent = saatYaz(V.saat); let m = ''; if (V.adim === 'bagla' || ((V.adim === 'liman' || V.adim === 'cik') && G.bagla.etkin && B().asama !== 'bagli')) m = G.bagla.yazi();
    else if (V.adim !== 'bitti' && V.adim !== 'bagli') { const h = sonraki(), [x, z] = abs(), q = hedef(), dx = q.x - x, dz = q.z - z, d = Math.hypot(dx, dz), D = kalan(h), b = Math.atan2(dx, -dz), vx = s.u * Math.sin(s.psi) + s.v * Math.cos(s.psi), vz = -s.u * Math.cos(s.psi) + s.v * Math.sin(s.psi), vmg = d > 1 ? (vx * dx + vz * dz) / d : 0; m = `${derece(b)}° · ${D < 900 ? Math.round(D / 10) * 10 + ' m' : mil(D) + ' mil'}${vmg > 0.4 && D > 900 ? ' · ' + sure(D / vmg) : ''}`; }
    el('g-say').textContent = m; const S = K.V.stok; if (S) { el('g-kum').textContent = `Su ${Math.round(S.su)} L · ${Math.round(K.V.para)} € · ekip ${K.ad().split(',')[0]}`; el('g-kum').classList.toggle('az', S.su < K.V.n * 1.5 || K.V.keyif < 0.45 || K.V.ac > 1); }
  }
  const basYelken = () => { if (!s.motor.on) G.motor.calistir(); G.pilot = { twa: 30, side: s.twa >= 0 ? 1 : -1 }; s.motor.gaz = 0.45; s.autoJib = s.autoDumen = true; V.ekipBas = 1; V.bekT = 0; G.say('Rüzgâra dönüyoruz, ana yelken pruvada basılır.', 'crew', 3); };
  const indirYelken = () => { if (!s.motor.on) G.motor.calistir(); s.motor.gaz = 0.45; G.pilot = { twa: 30, side: s.twa >= 0 ? 1 : -1 }; s.autoDumen = true; V.ekipIndir = 1; V.bekT = 0; G.say('Rüzgâra dönüyoruz, yelkenler inecek.', 'crew', 3); };
  const ilerler = () => { const h = hedef(); return !h.elle && !(G.bagla.etkin && B().demir) && (V.adim === 'cik' ? !['coz', 'ayril', 'bagli'].includes(B().asama) && kalan(sonraki()) > 220 : Math.hypot(h.x - abs()[0], h.z - abs()[1]) > (h.dur && !h.gor ? h.dur : h.r) + 90); };
  const YAZI = { Egina: 'Usturmaçalar asılı. Pruvayı liman ağzına çevir, kıçı kuzey mendireğine ver. Dört beş boy açıkta "Demir at", sonra yavaş tornistan.', Poros: 'Kuzey rıhtımı. 30 metre açıkta dipte eski zincir var: demiri en az 45 metre açığa at, sonra tornistanla gel.', Hydra: 'Güney rıhtımında boş yer turuncu çerçevede. Pruva kuzeye, demir dört beş boy açığa, sonra tornistan.' };
  const adimlar = {
    bagli: () => { const L = LIMANLAR[V.liman]; if (B().asama === 'coz') return kart('Halatlar çözülüyor', 'Önce rüzgâraltı kıç halatı, sonra rüzgârüstü.'); if (V.liman === 'Zea') kart('Zea\'dan ayrıl', 'Tekne kıçtan kara bağlı, motor çalışıyor. Erzakını al, sonra "Çöz ve çık": ekip halatları çözer, demiri alır, tekneyi limandan çıkarır. Gaza ya da yekeye dokunursan sen sürersin.', ['Çöz ve çık', () => cikar()], ['Erzak al', () => ac()]); else kart(`${L.ad}: bağlıyız`, `${L.soz} Su, yakıt, yiyecek ve ekip için limana çık; sonra "Çöz ve çık".`, ['Çöz ve çık', () => cikar()], ['Erzak al', () => ac()]); },
    cik: () => kart('Motorla açık suya', V.bacak === 'Hydra' ? 'Kentin önündeki dar boğazdan doğuya çık. Sancakta Galatas, iskelede Poros; feribotlara yol ver. Dar yerde ortadan git.' : V.oto ? 'Tekneyi ekip çıkarıyor: ağır yol, kanalın ortasından. Gaza ya da yekeye dokunursan sen sürersin.' : 'Kanaldan ortadan ve ağır geç. Tekne durarak değil akarak döner: dümeni erken kır.', V.oto ? (ilerler() ? ['İlerlet', () => ilerlet()] : null) : ['Ekip sürsün', () => otoAc()], !V.oto && ilerler() ? ['İlerlet', () => ilerlet()] : null),
    yelken: () => kart('Yelken bas, motoru durdur', 'Açık sudasın. Pruvayı rüzgâra çevir, ana yelkeni bas, floku aç, sonra motoru durdur.', ['Ekip bassın', basYelken], ['Motorla git', () => { V.motorla = 1; V.idx++; gec('seyir'); }]),
    seyir: () => { const h = sonraki(); kart(h.ad, V.oto ? 'Dümen ekipte: geçidin ortasından gidiyoruz. Yekeye dokunursan dümen senin.' : h.dar ? 'Geçidin ortasından geç. Derinlik 16–20 metre. Hidrofil çıkarsa kıyıya yanaşma, rotanı koru.' : V.ilk ? 'Rotaya devam.' : 'Rotayı tut. İstersen bütün yolu kendin gidersin; istersen vardiyayı ekibe bırak, karar gereken yerde seni çağırırlar.', ilerler() ? ['İlerlet', () => ilerlet()] : hedef().elle && !V.oto ? ['Ekip sürsün', () => otoAc()] : null, V.bacak !== 'Hydra' && V.idx >= 3 && !B().yer ? [`${V.bacak} limanını geç`, () => atla()] : null); V.ilk = 1; },
    karar: () => kart('Geçit mi, dışından mı?', 'Spathi ile Skilli arası derin ama dar; rüzgâr hunilenir, hidrofiller hızla çıkar. Skilli\'nin doğusundan dolanmak 1 mil uzun ve ferahtır; adanın doğu ucundaki resife yaklaşma.', ['Geçitten', () => { V.karar = 'gecit'; V.rota.splice(V.idx + 1, 0, ...GECIT, ...SON); V.idx++; gec('seyir'); const [x, z] = abs(); G.gemiler.cagir('hidrofil', Math.max(90, Math.hypot(2965 - x, 23610 - z) / Math.max(1.8, s.sog) * 0.9), 1); yaz('Karar: Spathi ile Skilli arasından geçiyoruz.'); }], ['Dışından', () => { V.karar = 'dis'; V.rota.splice(V.idx + 1, 0, ...DIS, ...SON); V.idx++; gec('seyir'); yaz('Karar: Skilli\'nin doğusundan dolanıyoruz.'); }]),
    giris: () => kart('Yelkenleri indir, motoru çalıştır', 'Yelken limanın dışında, açık suda iner. Pruva rüzgâra, önce flok sarılır, sonra ana iner.', ['Ekip indirsin', indirYelken]),
    liman: () => { const h = sonraki(), il = ilerler(), yer = hedef().bagla; kart(h.ad, V.oto ? 'Tekneyi ekip sokuyor: ağır yol, ağzın ortasından. Gaza ya da yekeye dokunursan sen sürersin.' : V.bacak === 'Egina' ? 'İki mendireğin arasından ortadan, ağır yolla gir. Ağzın iki yanı sığ.' : V.bacak === 'Poros' ? 'Kentin kuzeyindeki rıhtıma ağır yolla yaklaş.' : 'Sancakta mendirek ve önündeki taşlar. Ortanın biraz doğusundan gir; hidrofil çıkıyorsa bekle.', il ? ['İlerlet', () => ilerlet()] : yer ? ['Ekip bağlasın', () => ekipBaglasin()] : V.oto ? null : ['Ekip soksun', () => otoAc()], V.oto ? null : il || yer ? ['Ekip sürsün', () => otoAc()] : null); },
    bagla: () => kart('Demirle, kıçtan kara', YAZI[V.bacak], ['Ekip bağlasın', () => ekipBaglasin()]),
  };
  function yeni() { uyariT = 0; if (V.olay) olayKart(); else if (adimlar[V.adim]) adimlar[V.adim](); hedefKoy(); satir(); G.saveVoyage && V.aktif && G.saveVoyage(); }
  function hedefKoy() { const h = sonraki(); G.dest = V.adim === 'bitti' || V.adim === 'bagli' ? null : { ad: h.ad, x: h.x, z: h.z, gorev: 1 }; if (G.dest && hedef() !== h) { G.dest.hx = hedef().x; G.dest.hz = hedef().z; } }

  // ---- hava, saat, geçen zaman ----
  // rüzgâr: oyuncu Hava sayfasından ayarladıysa onunki kalır, dokunmadıysa günün meltemi eser
  const esinti = (saat, z) => { const m = meltem(saat, z), r = V.ruz; if (r) { if (r.kn !== undefined) m.kn = r.kn; if (r.yon !== undefined) m.yon = r.yon; } return m; };
  function hava(aninda) { const m = esinti(V.saat, s.z + G.org.z); if (G.set.windKn !== m.kn || G.set.windDir !== m.yon) { G.set.windKn = m.kn; G.set.windDir = m.yon; G.apply.wind(aninda); } const g = gunes(V.saat); G.env._el = g.el; G.env._az = g.az; if (aninda) { G.env.sunEl = g.el; G.env.sunAz = g.az; G.snap = true; } }
  // zaman atlar: perde iner, saat ilerler, tüketim işler, hava ve güneş yeni saate gelir
  function atlat(dk, metin, D = {}) { const t0 = V.saat; V.saat += dk / 60; K.gecen(t0, V.saat, { limanda: V.adim === 'bagli' || D.limanda, sicak: sicak(V.saat), motor: 0, sessiz: 1, ...D }); const p = el('g-perde'); p.querySelector('b').textContent = saatYaz(V.saat); p.querySelector('span').textContent = metin; p.classList.remove('git'); void p.offsetWidth; p.classList.add('git'); hava(true); ruzT = 20; satir(); }

  // ---- liman ----
  const limanda = () => V.adim === 'bagli' || B().asama === 'demirde';
  function vardik(Y, k) {
    const ad = Object.keys(G.bagla.YERLER).find((q) => G.bagla.YERLER[q] === Y); if (!V.aktif || !ad || ad === V.liman && V.adim === 'bagli') return; const L = LIMANLAR[ad]; V.liman = ad; if (k) { V.elle = (V.elle || 0) + 1; if (k.temiz) V.temiz = (V.temiz || 0) + 1; } yaz(`${L.ad}: bağlandık${k && k.temiz ? ', tertemiz' : ''}.`); if (k && k.temiz) K.etki(0.08, 'temiz yanaşma'); const uc = L.ucret * G.BD.spec.boy + (L.sabit || 0); if (uc) { K.ode(uc, 'liman'); yaz(`Bağlama ücreti ${para(Math.round(uc * 100) / 100)}.`); } if (V.tamir) { atlat(V.tamir * 60, 'Dalıp salmaya ve dümene bakıldı'); yaz('Dalıp salmaya bakıldı: çizik var, su almıyor.'); V.tamir = 0; }
    V.adim = 'bagli'; V.idx = 0; if (ad === 'Hydra') { polis(L); bitir(); return; } polis(L); yeni();
  }
  // liman polisi: belge kontrolü, hız ve alkol. Cezalar küçüktür
  function polis(L) { if (!L.polis || K.rnd() > L.polis + (V.hizU > 1 ? 0.4 : 0)) { V.hizU = 0; return; } let c = 0, m = 'Liman polisi belgelere baktı: tamam.'; if (V.hizU > 1) { c = 30; m = 'Liman polisi: liman içinde hız sınırını aştınız. 30 € ceza.'; } if (K.V.alk > 0.55) { c += 50; m = `Liman polisi kaptana üfletti: ${K.V.alk.toFixed(1).replace('.', ',')} promil. ${c} € ceza, uzun bir öğüt.`; } if (c) { K.ode(c, 'ceza'); V.ceza = (V.ceza || 0) + c; K.etki(-0.04, 'ceza'); } V.hizU = 0; atlat(12, 'Liman polisi evraka bakıyor'); G.say(m, c ? 'warn' : 'info', 5); yaz(m); }
  function yolaCik() { if (V.adim !== 'bagli') return; const i = SIRA.indexOf(V.liman); V.bacak = SIRA[i + 1]; V.rota = BACAK[V.bacak].map((r) => ({ ...r })); V.idx = 0; planla(); if (!s.motor.on) { if (K.V.stok.mazot <= 0) { G.say('Depoda yakıt yok: önce yakıt al.', 'warn', 3.5); return; } G.motor.calistir(); } kapatS(); }
  // Ekip çıkarsın: halatlar çözülünce serdümen ağır yolla demire yürür, demir kalkınca kanalı noktadan noktaya izler. Oyuncu gaza ya da yekeye dokununca iş ona geçer
  function cikar() { if (V.adim !== 'bagli' || B().asama !== 'bagli') return; yolaCik(); if (!s.motor.on) return; otoAc(); G.bagla.coz(); yeni(); }
  function otoAc() { V.oto = 1; G.gazEl = 0; if (!s.motor.on && !(V.adim === 'seyir' && s.areaMain + s.areaJib > 1)) { if (K.V.stok.mazot <= 0) { V.oto = 0; G.say('Yakıt yok: yelkenle çıkmak gerek.', 'warn', 3.5); return; } G.motor.calistir(); } s.autoDumen = true; if (V.adim !== 'bagli') { G.say(s.motor.on ? 'Dümen ve gaz bizde, ortadan gidiyoruz.' : 'Dümen bizde, geçidin ortasından gidiyoruz.', 'crew', 3); yeni(); } }
  function otoBirak(soz) { if (!V.oto) return; V.oto = 0; if (soz) G.say(soz, 'crew', 3.5); yeni(); }
  const OTO = { bagli: 1, cik: 1, liman: 1, bagla: 1, seyir: 1 };
  function otoAdim() {
    if (!V.oto) return; if (!OTO[V.adim]) { V.oto = 0; return; } const ba = B().asama; if (G.tillerHeld || G.gazEl) { if (ba === 'coz') { G.gazEl = 0; return; } otoBirak(V.adim === 'seyir' ? 'Dümen sende. Geçidin ortasından.' : V.adim === 'bagla' ? '' : 'Dümen ve gaz sende. Kanalın ortasından, 3 knotu geçme.'); return; }
    if (V.adim === 'bagla') { s.motor.gaz = s.u > 0.3 ? -0.3 : 0; if (s.u <= 0.3) { V.oto = 0; G.say('Yerin önündeyiz, tekne durdu.', 'crew', 3); } return; }      // yerin önünde: tornistanla durulur
    if (V.adim === 'seyir') { const h = hedef(), [x, z] = abs(); if (!h.elle) V.oto = 0; if (!(G.goz && G.goz.eski)) { const psi = Math.atan2(h.x - x, -(h.z - z)), a = wrap(s.twa + s.psi - psi); G.pilot = { psi, twa: Math.max(40, Math.abs(a) / DEG), side: a >= 0 ? 1 : -1 }; } if (!V.oto) yeni(); return; }
    if (ba === 'bagli' || ba === 'coz') { s.motor.gaz = 0; return; } const Y = B().yer, kn = G.set.windKn * (G.siper ? G.siper() : 1), ser = clamp((kn - 12) / 14, 0, 1); let psi, v = 1.35;      // ser: sert havada ekip daha çok gaz verir, rüzgârın attığı kadar yukarı tutar
    if (ba === 'ayril' && Y) { psi = Math.atan2(Y.nx, -Y.nz); const d = B().demir; v = d && d.kalk ? 0.35 + 0.5 * ser : d && d.L < d.D + 9 ? 0.45 + 0.1 * ser : 0.8; }
    else { const h = hedef(), [x, z] = abs(); psi = Math.atan2(h.x - x, -(h.z - z)); v = h.lim || geo.tehlike(x, z) < 175 ? 1.42 + 0.6 * ser : Math.min(motorHizi() * 0.8, 3); if (s.sog > 0.4 && s.u > 0.2) psi -= clamp(wrap(s.cog - s.psi), -0.6, 0.6) * Math.max(ser, 0.3); }
    const e = wrap(psi - s.psi); if (Math.abs(e) > 0.6) v = Math.min(v, 0.95); G.pilot = { psi, twa: 60, side: 1 }; s.motor.gaz = clamp(0.16 + 0.10 * v + (v - s.u) * (0.55 + 0.4 * ser), -0.35, 0.55 + 0.4 * ser);
  }
  function ekipBaglasin() { const ad = V.bacak; s.motor.gaz = 0; G.msg.length = 0; atlat(14, 'Ekip tekneyi bağladı', { motor: 0.2 }); G.bagla.yerlestir(ad); G.cam.heading = s.psi; G.camSnap && G.camSnap(); V.kolay = (V.kolay || 0) + 1; vardik(G.bagla.YERLER[ad], null); }
  function atla() { const k = V.bacak, i = SIRA.indexOf(k); yaz(`${LIMANLAR[k].ad} limanına uğramadan geçiyoruz.`); V.bacak = SIRA[i + 1]; const [x, z] = abs(); V.rota = BACAK[V.bacak].map((r) => ({ ...r })); V.idx = V.rota.findIndex((r) => r.acik); if (k === 'Poros') { V.rota.unshift(N('Poros koyu', -4760, 16120, 110, A1), N('Poros koyu', -4480, 16430, 80, A1)); V.idx = z < 15900 ? 0 : 1; if (z < 12000) { V.rota.unshift(...BACAK.Poros.filter((r) => r.z > 12000 && r.z < 15900).map((r) => ({ ...r, giris: undefined }))); V.idx = 0; } } void x; planla(); gec(s.areaMain > 0 ? 'seyir' : 'cik'); }

  // ---- yolda olaylar: ayak başında planlanır, sırası gelince vardiyayı durdurur ----
  function planla() { V.planli = []; const r = K.rnd; if (V.bacak === 'Egina') { V.planli.push({ at: 0.30 + 0.2 * r(), tur: 'ag' }); } else if (V.bacak === 'Poros') { V.planli.push({ at: 0.55 + 0.2 * r(), tur: r() < 0.5 ? 'sapka' : 'ag' }); } else V.planli.push({ at: 0.35, tur: 'dugum' }); let L = 0; for (let i = 0; i + 1 < V.rota.length; i++) L += Math.hypot(V.rota[i + 1].x - V.rota[i].x, V.rota[i + 1].z - V.rota[i].z); V.boy = L; V.alindi = 0; }
  const OLAY = {
    ag: { ad: 'Önümüzde balıkçı ağı', yazi: 'İki kırmızı şamandıra, arası 300 metre: serili ağ. Pervaneye ya da salmaya dolanırsa kesmek uzun sürer.', a: ['Çevresinden dolan', () => { atlat(9, 'Ağın çevresinden dolandık'); yaz('Ağın çevresinden dolandık.'); }], b: ['Arasından geç', () => { if (K.rnd() < 0.45) { K.etki(-0.09, 'ağ dolandı'); atlat(45, 'Ağ salmaya dolandı, dalıp kestik'); yaz('Ağ salmaya dolandı. Dalıp kestik: 45 dakika.'); G.say('Ağ salmaya dolandı. Biri daldı, kesti: 45 dakika gitti.', 'warn', 5); } else { yaz('Ağın üstünden sorunsuz geçtik.'); G.say('Şanslıydık: üstünden geçti. Balıkçı arkadan el kol yapıyor.', 'crew', 4); } }] },
    sapka: { ad: 'Şapka denize düştü', yazi: 'Rüzgâr dümencinin şapkasını aldı. Denize adam düştü alıştırması yapmak için iyi fırsat: dön, rüzgâraltından yaklaş, kepçeyle al.', a: ['Dön, al', () => { atlat(11, 'Dönüp şapkayı aldık'); K.etki(0.06, 'iyi manevra'); yaz('Şapka için döndük: denize adam düştü alıştırması, 11 dakika.'); G.say('Kepçeyle aldık. Gerçek olsa insan da böyle alınırdı.', 'crew', 4.5); }], b: ['Bırak gitsin', () => { K.etki(-0.03, 'şapka gitti'); yaz('Şapka denizde kaldı.'); }] },
    dugum: { ad: 'Demir zinciri karıştı', yazi: 'Baştaki zincirlikte zincir üst üste binmiş. Hydra\'da demir atarken takılırsa kıç rıhtıma gider.', a: ['Şimdi düzelt', () => { atlat(12, 'Zincir açıldı, istif edildi'); V.zincirNeta = 1; yaz('Zinciri açıp istif ettik.'); }], b: ['Limanda bakarız', () => { V.zincirNeta = 0; yaz('Zincir karışık kaldı.'); }] },
    mola: { ad: 'Moni\'de yüzme molası?', yazi: 'Moni\'nin kuzey koyu kumluk, su beş metre: günübirlik teknelerin durduğu yer. Bir saat demirde yüzmek ekibi dinlendirir.', a: ['Demirle, yüz', () => { atlat(65, 'Moni\'de demirde: herkes suda', { limanda: 1 }); K.etki(0.11, 'yüzme molası'); K.V.yorgun = Math.max(0, K.V.yorgun - 0.12); yaz('Moni\'nin kuzey koyunda demirleyip yüzdük.'); }], b: ['Devam', () => { yaz('Moni\'yi durmadan geçtik.'); }] },
    zincir: { ad: 'Demir eski zincire takıldı', yazi: 'Rıhtımın önünde yatan zinciri yakaladık. Dalgıç on dakikada açar; ya da boşlayıp ters yönden çekmeyi deneriz.', a: ['Dalgıç çağır (60 €)', () => { K.ode(60, 'dalgıç'); atlat(25, 'Dalgıç demiri kurtardı', { limanda: 1 }); if (B().demir) B().demir.kurtul = 1; B().olay = null; yaz('Demir eski zincire takıldı; dalgıç açtı, 60 €.'); }], b: ['Kendimiz deneyelim', () => { const ok = K.rnd() < 0.55; atlat(ok ? 20 : 40, ok ? 'Boşladık, yandan çektik: kurtuldu' : 'Üçüncü denemede kurtuldu', { limanda: 1 }); if (B().demir) B().demir.kurtul = 1; B().olay = null; if (!ok) K.etki(-0.05, 'demir uğraştırdı'); yaz('Demiri eski zincirden kendimiz kurtardık.'); }] },
  };
  function olayKart() { const o = OLAY[V.olay], bit = (f) => () => { V.olay = null; f(); yeni(); }; kart(o.ad, o.yazi, [o.a[0], bit(o.a[1])], [o.b[0], bit(o.b[1])]); acikT = 1e9; }
  function olayAc(tur) { if (V.olay) return; V.olay = tur; if (V.il) ilerleBitir('', 1); yeni(); G.audioEv && G.audioEv('bell'); }

  // ---- ilerletme ----
  const kutup = new Map();
  function hizBul(twa, kn) { const a = Math.round(clamp(twa, 40, 180) / 10) * 10, k = Math.round(kn / 2) * 2, key = G.boat + a + ':' + k; let v = kutup.get(key); if (v === undefined) kutup.set(key, v = G.kutup(a, k)); return v; }
  const motorHizi = () => 6.0 * KN * Math.sqrt(G.BD.spec.boy / 9.5);
  function ilerlet() {
    if (V.il || V.olay) return; const mot = s.motor.on || V.motorla || V.adim !== 'seyir'; if (!mot && s.areaMain <= 0) { G.say('Önce ana yelken: ekip yelkenle yol alacak.', 'crew', 3); return; } if (s.bal.disari > 0.02) { G.say('Vardiyada balon taşınmaz: önce balonu indir.', 'crew', 3.5); return; } if (G.bagla.etkin && B().demir) { G.say('Demir hâlâ dışarıda.', 'crew', 2.5); return; }
    if (mot && !s.motor.on) G.motor.calistir(); const [x, z] = abs(); V.il = { x, z, t: 0, dur: null, esik: clamp(geo.tehlike(x, z) * 0.75, 28, 130), kontra: s.twa >= 0 ? 1 : -1, yon: s.psi, mot }; G.paused = true; document.body.classList.add('vardiya'); if (!G.chart.isOpen) G.chart.open(); G.chart.git(x, z, 0.02); G.chart.izle(true); yaz(`${mot ? 'Motorla' : 'Vardiya:'} ${sonraki().ad} yönünde yol alıyoruz.`); el('g-kes').hidden = false;
  }
  // gerçek saniyede dt kadar ilerler; benzetilen zaman hızı kalan yola göre 40–360 kat
  function ilerleAdim(dt) {
    const I = V.il; let h = hedef(), kal = Math.min(dt, 0.1) * clamp(kalan0(I) / 32, 40, 360) * (I.t < 0.6 ? 0.2 : 1); I.t += dt; const t0 = V.saat;
    while (kal > 0 && !I.dur) {
      const dT = Math.min(kal, 12); kal -= dT; const m = esinti(V.saat, I.z), ruz = m.yon * DEG, dx = h.x - I.x, dz = h.z - I.z, d = Math.hypot(dx, dz), b = Math.atan2(dx, -dz), a = wrap(ruz - b); let twa = Math.abs(a) / DEG, psi = b;
      if (!I.mot) {
        if (twa < 42) { const k = I.kontra; psi = ruz - k * 42 * DEG; twa = 42; if (Math.abs(wrap(ruz + k * 42 * DEG - b)) < 6 * DEG || (I.volta = (I.volta || 0) + dT) > 1500) { I.kontra = -k; I.volta = 0; yaz('Tramola.'); } }
        else if (twa > 168) { const k = I.kontra; psi = ruz - k * 162 * DEG; twa = 162; if ((I.volta = (I.volta || 0) + dT) > 1500) { I.kontra = -k; I.volta = 0; yaz('Kavança.'); } }
        else I.kontra = a >= 0 ? 1 : -1;
        // önü kara ya da taşlıksa kıyıdan uzaklaşan, yelkenle gidilebilir ilk yöne sapar
        if (!h.kanal) { const on = (p) => geo.tehlike(I.x + Math.sin(p) * 280, I.z - Math.cos(p) * 280), u0 = on(psi); if (u0 < 250 && u0 < geo.tehlike(I.x, I.z) + 10) for (const e of [15, -15, 30, -30, 45, -45, 60, -60, 80, -80, 100, -100]) { const p2 = psi + e * DEG, t2 = Math.abs(wrap(ruz - p2)) / DEG; if (t2 >= 42 && on(p2) > u0 + 25) { psi = p2; twa = t2; break; } } }
      }
      const v = I.mot ? (h.lim || (V.rota[V.idx - 1] && V.rota[V.idx - 1].lim) ? 1.5 : motorHizi()) : Math.max(0.5, hizBul(twa, m.kn)) * (0.94 + 0.06 * K.keyif()), nx = I.x + Math.sin(psi) * v * dT, nz = I.z - Math.cos(psi) * v * dT; I.yon = psi; I.twa = twa; I.v = v;
      if (!I.mot) { const kiyi = geo.tehlike(nx, nz); const su = geo.tehlike(I.x, I.z); I.esik = clamp(Math.max(I.esik, su * 0.75), 28, 130); if (kiyi < (h.kanal ? 28 : I.esik) && kiyi < su) { I.kontra = -I.kontra; I.volta = 0; I.takil = (I.takil || 0) + 1; if (I.takil > 40) { I.dur = 'Karaya yaklaştık.'; break; } continue; } }
      I.x = nx; I.z = nz; V.saat += dT / 3600; V.yol += v * dT; V.alindi += v * dT; dstK += v * dT; if (dstK > 400) { dstK = 0; G.track.push([Math.round(I.x), Math.round(I.z)]); if (G.track.length > 600) G.track.splice(0, 100); }
      if (d < (h.dur && !h.gor ? h.dur : h.r) || d < v * dT) { h.gor = 1; if (h.ara && !(V.rota[V.idx + 1] && V.rota[V.idx + 1].elle)) { V.idx++; h = hedef(); } else I.dur = h.soz || h.ad; }
      else if (m.kn >= 18 && !I.mot && !V.camadan) { V.camadan = 1; I.dur = `Rüzgâr ${m.kn} knota çıktı. Camadan zamanı.`; }
      else if (V.planli.length && V.boy && V.alindi / V.boy > V.planli[0].at && d > 1500) { I.olay = V.planli.shift().tur; I.dur = ' '; }
    }
    K.gecen(t0, V.saat, { seyir: 1, motor: I.mot ? 0.7 : 0, sicak: sicak(V.saat) }); if (I.mot && K.V.stok.mazot <= 0) { I.dur = 'Yakıt bitti.'; }
    G.gemiler.guncelle(mod24(V.saat), null, 0); G.chart.yer(I.x, I.z, I.yon, saatYaz(V.saat)); satir(); if (I.dur) { const o = I.olay; ilerleBitir(o ? '' : undefined, o ? 1 : 0); if (o) olayAc(o); }
  }
  const kalan0 = (I) => { let d = Math.hypot(hedef().x - I.x, hedef().z - I.z); for (let i = V.idx; i + 1 < V.rota.length && V.rota[i].ara; i++) d += Math.hypot(V.rota[i + 1].x - V.rota[i].x, V.rota[i + 1].z - V.rota[i].z); return d; };
  function ilerleBitir(neden, sessiz) {
    const I = V.il; if (!I) return; V.il = null; el('g-kes').hidden = true; G.paused = false; document.body.classList.remove('vardiya'); G.chart.izle(false); G.chart.close(); hava(true);
    if (I.mot) { G.jumpTo(I.x, I.z); s.psi = I.yon; s.u = hedef().lim || hedef().bagla ? 1.1 : motorHizi() * 0.8; s.v = s.om = 0; s.motor.on = K.V.stok.mazot > 0; s.motor.gaz = s.motor.on ? (hedef().lim || hedef().bagla ? 0.2 : 0.45) : 0; G.pilot = { psi: s.psi, twa: 60, side: 1 }; s.autoDumen = true; G.cam.heading = s.psi; G.camSnap && G.camSnap(); } else G.sahne(I.x, I.z, I.kontra, I.twa || 120);
    const m = neden === undefined ? I.dur : neden; if (m && m.trim()) { yaz(m); G.say(m, 'warn', 6); } son = null; if (!sessiz) { denetle(true); yeni(); }
  }
  // dümen ekipteyken sıradaki noktanın rüzgâr açısına dönülür (orsada en çok 44°, pupada 172°)
  function rotayaDus(i) { const h = V.rota[i], [x, z] = abs(), a = wrap(G.wind0.dir + G.wind0.shift - Math.atan2(h.x - x, -(h.z - z))); G.pilot = { twa: clamp(Math.abs(a) / DEG, 44, 172), side: a >= 0 ? 1 : -1 }; }

  // ---- adım denetimi (saniyede iki kez) ----
  function gec(ad) { V.adim = ad; yeni(); }
  const hizSor = (z0) => { const kn = s.sog / KN; if (kn > 3.9 && z0 < 150 && t - uyariT > 14 && !V.oto) { uyariT = t; V.hizU++; G.say(`Liman içinde hız sınırı 3 knot, sen ${kn.toFixed(1).replace('.', ',')} yapıyorsun. Gazı kes.`, 'warn', 3.5); } };
  function denetle(sessiz) {
    if (V.olay) return; const [x, z] = abs(), h = hedef(), d = Math.hypot(h.x - x, h.z - z), n = V.rota[V.idx + 1], gecti = n && d < Math.max(2600, h.r * 3) && (x - h.x) * (n.x - h.x) + (z - h.z) * (n.z - h.z) > 0 && !h.dar && d < h.r * 6, vardi = d < h.r || gecti, ba = B().asama;
    if (V.adim === 'bagli') { if (ba !== 'bagli' && ba !== 'coz') { if (!V.rota.length || V.rota[V.rota.length - 1].bagla === V.liman) { const i = V.liman === 'Zea' ? 0 : SIRA.indexOf(V.liman) + 1; V.bacak = SIRA[Math.min(2, i)]; V.rota = BACAK[V.bacak].map((r) => ({ ...r })); planla(); } V.idx = 0; yaz(`${LIMANLAR[V.liman].ad} limanından ayrıldık.`); gec('cik'); } }
    else if (V.adim === 'cik') { hizSor(geo.tehlike(x, z)); if (ba === 'coz' || ba === 'ayril') { V.demirde = 1; return; } if (V.demirde) { V.demirde = 0; yeni(); } if (vardi) { if (h.acik) gec('yelken'); else { V.idx++; if (V.idx % 3 === 0 || V.rota[V.idx].acik || !V.rota[V.idx].elle) yeni(); else hedefKoy(); } } }
    else if (V.adim === 'yelken') {
      if (V.ekipBas === 1 && ((V.bekT += 0.5) > 45 || Math.abs(s.twa) < 44 * DEG)) { V.ekipBas = 2; G.crew('hoist'); }
      const acik = s.areaMain > 0 && s.L.halyard > 0.95 && s.areaJib > 0 && s.L.furl < 0.4 && !G.crewBusy(); if (V.ekipBas === 2 && acik) { V.ekipBas = 0; if (s.motor.on) G.motor.durdur(); rotayaDus(V.idx + 1); }
      if (acik && !s.motor.on) { V.idx++; V.motorla = 0; yaz('Yelkenler basıldı, motor durdu.'); gec('seyir'); }
    }
    else if (V.adim === 'seyir') { if (!vardi) return; if (h.soz && !sessiz) G.say(h.soz, 'crew', 5.5); if (!h.ara) yaz(`${h.ad} geçildi.`); if (h.karar) gec('karar'); else if (h.giris) { V.idx++; if (s.areaMain <= 0 && s.areaJib <= 0 && s.motor.on) gec('liman'); else gec('giris'); } else if (h.mola) { V.idx++; V.adim = 'seyir'; const sa = mod24(V.saat); if (sa > 10 && sa < 18) olayAc('mola'); else yeni(); } else { V.idx++; if (h.ara && !(h.elle && !hedef().elle)) hedefKoy(); else yeni(); } }
    else if (V.adim === 'giris') { if (V.ekipIndir === 1 && ((V.bekT += 0.5) > 45 || Math.abs(s.twa) < 44 * DEG)) { V.ekipIndir = 2; G.crew('douse'); } if (G.crewBusy()) return; if (s.areaMain <= 0 && s.areaJib <= 0 && s.motor.on) { if (V.ekipIndir) { V.ekipIndir = 0; const q = hedef(); G.pilot = { psi: Math.atan2(q.x - x, -(q.z - z)), twa: 60, side: 1 }; } yaz('Yelkenler indi, motorla giriyoruz.'); gec('liman'); } }
    else if (V.adim === 'liman' || V.adim === 'bagla') { hizSor(geo.tehlike(x, z)); if (V.adim === 'liman' && (h.bagla ? d < h.r * 2.2 || ba === 'geri' : vardi)) { if (h.bagla) { if (V.bacak === 'Hydra' && V.zincirNeta === 0 && B().demir === null) B().tak = 1; gec('bagla'); } else { V.idx++; hedefKoy(); if (V.rota[V.idx].bagla) yeni(); } } }
  }
  // karne: altı küçük sınav. Hiçbiri görevi bozmaz; eksik kalanlar deftere yazılır
  function karne() {
    const c = G.carpSay || { vurma: 0, oturma: 0 }, k = K.V, u = (V.elle || 0) + (V.kolay || 0);
    return [[V.elle > 0 && V.temiz === V.elle && V.elle >= u, V.elle ? `Kendin bağladın: ${V.elle}/${u}, tertemiz olan ${V.temiz || 0}` : 'Bütün limanlarda ekip bağladı'], [!(c.vurma + c.oturma), c.vurma + c.oturma ? `Çarpma ${c.vurma}, oturma ${c.oturma}` : 'Çarpma ve oturma yok'], [!V.ceza, V.ceza ? `Liman polisine ${V.ceza} € ceza` : 'Liman polisinden ceza yok'], [!k.eksSu && !k.eksYemek, k.eksSu ? 'Yolda su bitti' : k.eksYemek ? `${k.eksYemek} öğün boş geçti` : 'Su ve yemek hiç bitmedi'], [k.keyif > 0.62, `Ekip ${K.ad()}`], [V.karar === 'gecit', V.karar === 'gecit' ? 'Tselevinia geçidinden geçildi' : 'Geçidin dışından dolanıldı']];
  }
  function bitir() {
    V.adim = 'bitti'; G.dest = null; const sn = (V.saat - V.basla) * 3600, har = K.V.harcama.reduce((a, q) => a + q[1], 0), R = karne(), tam = R.filter((q) => q[0]).length, ek = R.filter((q) => !q[0]).map((q) => q[1]); for (const [ok, m] of R) yaz(`${ok ? '✓' : '·'} ${m}`);
    kart('Hydra. Hoş geldin.', `${mil(V.yol)} mil, ${sure(sn)}; en yüksek ${(V.enHiz / KN).toFixed(1).replace('.', ',')} knot. Harcama ${para(Math.round(har))}, kalan ${para(Math.round(K.V.para))}. Karne ${tam}/6${ek.length ? ': ' + ek.join('. ') + '.' : ', eksiksiz.'}`, ['Seyir defteri', () => defter()], ['Limana çık', () => ac()]); acikT = 1e9; G.saveVoyage && G.saveVoyage();
  }
  function defter() { const e = el('g-defter'); e.querySelector('div').innerHTML = V.defter.map((q) => `<p><b>${q.s}</b> ${q.m.replace(/[<&]/g, '')}</p>`).join(''); e.classList.add('show'); }

  // ---- kumanya sayfası ----
  const kapatS = () => el('kumanya').classList.remove('show'), ac = () => { sepet = {}; ciz(); el('kumanya').classList.add('show'); for (const q of ['ku-go', 'ku-carsi']) el(q).scrollTop = 0; document.querySelector('.ku-dep').scrollTop = 0; };
  function ciz() {
    const S = K.V.stok, D = K.V.depo, n = K.V.n, L = LIMANLAR[V.liman], lim = V.adim === 'bagli' || V.adim === 'bitti', sa = mod24(V.saat); if (!S) return; const cub = (ad, v, m, b) => `<div class="kc"><span>${ad}</span><i><u style="width:${Math.round(clamp(v / m, 0, 1) * 100)}%"></u></i><b>${Math.round(v)} ${b}</b></div>`, og = (v) => (v < n * 0.5 ? '<b class="yok">yok</b>' : `<b>${Math.floor(v / n + 0.25) || 1} öğün</b>`), ad = (v, b) => (v < 1 ? '<b class="yok">yok</b>' : `<b>${Math.floor(v)} ${b}</b>`);
    el('ku-bas').textContent = lim ? L.ad : 'Kumanya'; el('ku-alt').textContent = `${V.saat >= 24 ? `${Math.floor(V.saat / 24) + 1}. gün ` : ''}${saatYaz(V.saat)} · ${n} kişi · ${para(Math.round(K.V.para * 100) / 100)} · ekip ${K.ad()}`;
    el('ku-ambar').innerHTML = cub('Su', S.su, D[0], 'L') + cub('Yakıt', S.mazot, D[1], 'L') + `<div class="kg"><span>Ekmek ${og(S.ekmek)}</span><span>Kahvaltılık ${og(S.kahvalti)}</span><span>Sebze, meyve ${og(S.sebze)}</span><span>Makarna, konserve ${og(S.kuru)}</span><span>Balık ${og(S.balik)}</span><span>Buz ${ad(S.buz, 'kilo')}</span><span>Bira ${ad(S.bira, 'kutu')}</span><span>Şarap ${ad(S.sarap, 'kadeh')}</span><span>Uzo ${ad(S.uzo, 'kadeh')}</span></div>`;
    const ca = el('ku-carsi'); ca.hidden = !(lim && L.dukkan.length); if (!ca.hidden) { let h = '', tut = 0; for (const d of L.dukkan) { const ac1 = K.acik(d, sa); h += `<h5>${DUKKAN[d][0]} <small>${ac1 ? 'açık' : 'kapalı'} · ${acilis(d)}</small></h5>`; if (!ac1) continue; for (const k in MAL) { const m = MAL[k]; if (m.d !== d || (m.yer && m.yer !== V.liman && !(m.yer === 'Poros' && V.liman === 'Hydra'))) continue; const a = sepet[k] || 0; tut += a * m.f; h += `<div class="ks"><span>${m.ad}<small>${m.not}</small></span><em>${para(m.f)}</em><button data-k="${k}" data-d="-1" aria-label="Azalt" ${a ? '' : 'disabled'}>−</button><b>${a}</b><button data-k="${k}" data-d="1" aria-label="Artır">+</button></div>`; } } el('ku-liste').innerHTML = h; el('ku-al').textContent = tut ? `Al, tekneye taşı · ${para(Math.round(tut * 100) / 100)}` : 'Sepet boş: + ile ekle'; el('ku-al').disabled = !tut; } el('ku-al').hidden = ca.hidden;
    const is = []; if (lim) { if (L.su) is.push(['su', `Su doldur · ${L.su} €`]); if (L.mazot) is.push(['mazot', `Yakıt tankeri · ${L.mazot.toFixed(2).replace('.', ',')} €/L`]); if (V.liman !== 'Zea') { if ((sa > 12 && sa < 16) || (sa > 18.5 && sa < 23)) is.push(['taverna', `Taverna · ${n * (sa > 17 ? 24 : 18)} €`]); is.push(['uyu', sa > 19 || sa < 6 ? 'Uyu, sabah 07.00' : 'Sabahı bekle']); } } if (S.bira >= n) is.push(['bira', 'Bira aç']); if (S.sarap >= n) is.push(['sarap', 'Şarap aç']); if (S.uzo >= n && lim) is.push(['uzo', 'Uzo sofrası']); if (!lim) is.push(['mola', '15 dakika mola']); el('ku-ish').hidden = !is.length; el('ku-is').innerHTML = is.map(([k, m]) => `<button class="chip" data-is="${k}">${m}</button>`).join('');
  }
  function yap(k) {
    const L = LIMANLAR[V.liman], sa = mod24(V.saat); let r; if (k === 'su') r = K.suDoldur(L); else if (k === 'mazot') r = K.mazotAl(L); else if (k === 'taverna') r = K.taverna(sa > 17); else if (k === 'uyu') { const h = sa < 6.5 ? 7 - sa : 31 - sa; atlat(h * 60, 'Sabah oldu', { limanda: 1, uyku: sa > 19 || sa < 6 }); if (K.V.mahmurluk) { K.V.mahmur = 5; K.V.mahmurluk = 0; G.say('Sabah: baş biraz ağır. Bol su için.', 'crew', 4); } yaz('Gece limanda geçti.'); ciz(); return; } else if (k === 'mola') { atlat(15, 'Mola: tekne eğlendirildi'); K.V.yorgun = Math.max(0, K.V.yorgun - 0.05); K.etki(0.03, 'mola'); yaz('On beş dakika mola.'); ciz(); return; } else r = K.icki(k);
    if (r.hata) { G.say(r.hata, 'warn', 3.5); return; } atlat(r.dk, r.metin, { limanda: V.adim === 'bagli', taverna: r.taverna }); G.say(r.metin, 'ok', 4.5); yaz(r.metin); ciz(); satir(); G.saveVoyage && G.saveVoyage();
  }
  el('ku-liste').addEventListener('click', (e) => { const b = e.target.closest('button[data-k]'); if (!b) return; const k = b.dataset.k; sepet[k] = clamp((sepet[k] || 0) + +b.dataset.d, 0, 12); ciz(); });
  el('ku-al').addEventListener('click', () => { const r = K.carsi(sepet, V.liman, V.saat); if (r.hata) { G.say(r.hata, 'warn', 3.5); return; } sepet = {}; atlat(r.dk, 'Çarşıdan dönüş', { limanda: 1 }); G.say(r.metin, 'ok', 4.5); yaz(r.metin); ciz(); satir(); G.saveVoyage && G.saveVoyage(); });
  el('ku-is').addEventListener('click', (e) => { const b = e.target.closest('button[data-is]'); if (b) yap(b.dataset.is); }); el('ku-kapat').addEventListener('click', kapatS); el('ku-defter').addEventListener('click', () => { kapatS(); defter(); }); el('g-kum').addEventListener('click', (e) => { e.stopPropagation(); ac(); });

  // ---- bağlama olayları ----
  G.baglandi = (Y, k) => { if (V.aktif) vardik(Y, k); }; G.baglaOlay = (tur) => { if (!V.aktif) return false; if (tur === 'zincir') { olayAc('zincir'); return true; } return false; };

  const A = {
    V, K, gunes, meltem, limanda, ac,
    get aktif() { return V.aktif; }, get vardiya() { return !!V.il; }, rota: () => (V.aktif ? V.rota : null), hedefNo: () => V.idx, defter, ilerlet, birak: () => ilerleBitir('Güverteye döndün.'),
    // çarpma ve oturma: küçük para, küçük keyif kaybı
    ceza(e) { if (!V.aktif || V.il) return; if (e.type === 'oturdu') { if (e.hiz < 0.3) return; K.etki(-0.12, 'karaya oturduk'); V.tamir = Math.min(0.7, V.tamir + 0.4); yaz(`Karaya oturduk: ${e.kaya ? 'kaya' : 'kum'}.`); } else if (e.ne === 'bagli' && e.hiz > 0.5) { const m = Math.round(clamp(40 + e.hiz * 50, 40, 140) / 10) * 10; K.ode(m, 'hasar'); K.etki(-0.10, 'tekneye çarptık'); yaz(`Bağlı tekneye çarptık: sahibine ${m} €.`); G.say(`Teknenin sahibi güverteye çıktı. Çizik için ${m} € verdik.`, 'warn', 5); } else if ((e.ne === 'tekne' || e.ne === 'gemi') && e.hiz > 0.3) { K.etki(-0.14, 'çatışma'); yaz('Çatıştık.'); } else if ((e.ne === 'rihtim' || e.ne === 'kaya') && e.hiz > 0.7) { K.etki(-0.06, 'sert çarptık'); yaz(`${e.ne === 'kaya' ? 'Kayaya' : 'Rıhtıma'} sert değdik.`); } },
    basla(k) {
      const n = Math.max(2, G.ekip && G.ekip.gem ? G.ekip.gem.durum().length : 2); Object.assign(V, { aktif: true, ruz: null, adim: 'bagli', bacak: 'Egina', liman: 'Zea', idx: 0, saat: 8.75, basla: 8.75, rota: BACAK.Egina.map((r) => ({ ...r })), yol: 0, defter: [], il: null, enHiz: 0, karar: null, camadan: 0, ekipBas: 0, ekipIndir: 0, olay: null, tamir: 0, hizU: 0, kolay: 0, motorla: 0, ilk: 0, alindi: 0, oto: 0, zincirNeta: undefined, elle: 0, temiz: 0, ceza: 0 });
      if (k && k.v === 2) { for (const q of ['adim', 'bacak', 'liman', 'idx', 'saat', 'basla', 'yol', 'enHiz', 'karar', 'camadan', 'olay', 'tamir', 'hizU', 'kolay', 'motorla', 'alindi', 'boy', 'zincirNeta', 'elle', 'temiz', 'ceza', 'ruz']) if (k[q] !== undefined) V[q] = k[q]; V.defter = k.defter || []; V.planli = k.planli || []; V.rota = (BACAK[V.bacak] || BACAK.Egina).map((r) => ({ ...r })); if (V.bacak === 'Hydra' && V.karar) V.rota.push(...(V.karar === 'dis' ? DIS : GECIT), ...SON); K.basla(n, V.saat, k.kum); if (V.adim === 'bagli' && B().asama !== 'bagli') V.adim = 'cik'; V.idx = clamp(V.idx, 0, V.rota.length - 1); V.ilk = 1; } else { K.basla(n, V.saat); planla(); yaz('Zea Marina. Su üçte bir, dolapta bir kahvaltı. Market, fırın ve manav burada; balık ile buz Egina\'da.'); }
      son = null; hava(true); document.body.classList.add('gorev-on'); if (V.adim === 'bitti') { V.adim = 'bagli'; } yeni();
    },
    kapat() { V.aktif = false; V.il = null; V.olay = null; el('gorev').classList.remove('show'); el('g-kes').hidden = true; kapatS(); document.body.classList.remove('gorev-on', 'vardiya'); G.moral = 1; },
    ruzgar(d) { if (V.aktif) V.ruz = { ...(V.ruz || {}), ...d }; },
    kaydet: () => (V.aktif ? { v: 2, ruz: V.ruz || undefined, adim: V.adim, bacak: V.bacak, liman: V.liman, idx: V.idx, saat: +V.saat.toFixed(4), basla: V.basla, yol: Math.round(V.yol), defter: V.defter, enHiz: +V.enHiz.toFixed(2), karar: V.karar, camadan: V.camadan, olay: V.olay, tamir: V.tamir, hizU: V.hizU, kolay: V.kolay, motorla: V.motorla, alindi: Math.round(V.alindi || 0), boy: V.boy, planli: V.planli, zincirNeta: V.zincirNeta, elle: V.elle, temiz: V.temiz, ceza: V.ceza, kum: K.kaydet() } : null),
    // simulate içinden: benzetim saniyesi
    adim(dt) {
      if (!V.aktif || V.il) return; const t0 = V.saat; V.saat += dt / 3600; const [x, z] = abs(); if (son) { const d = Math.hypot(x - son[0], z - son[1]); if (d < 60) { V.yol += d; V.alindi += d; } } son = [x, z]; V.enHiz = Math.max(V.enHiz, s.sog); ruzT -= dt; if (ruzT <= 0) { ruzT = 20; hava(false); }
      otoAdim(); kumT += dt; if (kumT > 5) { K.gecen(t0 - (kumT - dt) / 3600, V.saat, { seyir: V.adim !== 'bagli', limanda: V.adim === 'bagli', motor: s.motor.on ? Math.max(0.12, Math.abs(s.motor.n)) : 0, sicak: sicak(V.saat) }); kumT = 0; }
      t += dt; if (Math.floor(t * 2) !== Math.floor((t - dt) * 2)) { denetle(); satir(); } if (acikT > 0 && (acikT -= dt) <= 0 && V.adim !== 'karar' && V.adim !== 'bitti' && !V.olay) el('gorev').classList.remove('acik');
    },
    // her karede (duraklatılmışken de): ilerletme
    kare(dt) { if (V.aktif && V.il) ilerleAdim(dt); },
  };
  el('gorev').addEventListener('click', (e) => { if (e.target.closest('button')) return; el('gorev').classList.toggle('acik'); acikT = el('gorev').classList.contains('acik') ? 20 : 0; });
  el('g-kes').addEventListener('click', () => A.birak()); el('g-kapat').addEventListener('click', () => el('g-defter').classList.remove('show'));
  return A;
}
