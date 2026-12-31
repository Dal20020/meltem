// Görev: Pire (Zea) → Hydra. Motorla limandan çıkış, yelken basma, Aegina'nın doğusundan güneye, Tselevinia geçidi, Hydra limanına demirle kıçtan kara.
// Rota noktaları gerçek kılavuz bilgisine göredir: Tourlos burnu geniş dönülür (250 m açığında sığ var), Platia ve Modi iskelede değil sancakta,
// kıyıdan uzakta bırakılır; Skyllaion ile Spathi arası resiftir, derin geçit Spathi ile Skilli arasındadır (16–20 m, dar; hidrofiller hızla çıkar).
// Uzun ayaklarda "ilerlet": ekip vardiyayı sürdürür, tekne haritada yol alır. Hız uydurma değildir: seçilen teknenin o rüzgâr ve açıdaki hızı
// fizikten hesaplanır (kutup). Karar gereken yerde güverteye dönülür.
import { DEG, clamp } from './lib.js';

const NM = 1852, KN = 0.514444, wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
export const BASLA = { x: 13094, z: -31668, psi: 146 * DEG };      // Zea iç havuzu, pruva kanala
// z: nokta; r: varış yarıçapı; dur: ilerletmede bu kadar kala güverteye dönülür
export const ROTA = [
  { ad: 'Zea kanalı', x: 13188, z: -31470, r: 45 },
  { ad: 'Zea açığı', x: 13370, z: -30700, r: 260 },
  { ad: 'Tourlos açığı', x: 8400, z: -12700, r: 700, dur: 2400, soz: 'Tourlos burnu sancakta. Beş adacık ve 250 metre açığında sığlık var; geniş dönüyoruz.' },
  { ad: 'Platia açığı', x: 3300, z: 8500, r: 700, dur: 2600, soz: 'Sancakta alçak Platia, ardında Petrokaravo ve feneri. İkisinin de çevresi taşlık.' },
  { ad: 'Modi açığı', x: 4400, z: 15600, r: 600, dur: 1500, soz: 'Modi sancakta: yatan aslana benzeyen kaya. Önümüz Tselevinia.' },
  { ad: 'Skyllaion yaklaşması', x: 3900, z: 21900, r: 450, dur: 1500, soz: 'Skyllaion Burnu. Spathi ile kara arası resif: geçilmez. Geçit Spathi ile Skilli arasında.' },
  { ad: 'Tselevinia geçidi', x: 3112, z: 23684, r: 95, dar: 1 },
  { ad: 'Geçit güneyi', x: 2700, z: 24620, r: 260 },
  { ad: 'Hydra açığı', x: -2960, z: 32330, r: 420, dur: 1300, soz: 'Hydra limanı önümüzde. Mendirek önünde ve ağzın iki yanında taşlar var.' },
  { ad: 'Hydra limanı', x: -3010, z: 33190, r: 85 },
];
const DIS = [{ ad: 'Skilli doğusu', x: 5050, z: 22950, r: 300 }, { ad: 'Skilli güneyi', x: 4100, z: 24700, r: 300 }];      // geçide girmeden Skilli'nin dışından

// 20 Temmuz, 37,7° K 23,5° D: güneşin yüksekliği ve yönü (yerel yaz saati)
export function gunes(saat) {
  const d = 20.6 * DEG, f = 37.7 * DEG, H = (saat - 13.53) * 15 * DEG, el = Math.asin(Math.sin(f) * Math.sin(d) + Math.cos(f) * Math.cos(d) * Math.cos(H)), az = Math.atan2(Math.sin(H), Math.cos(H) * Math.sin(f) - Math.tan(d) * Math.cos(f)) + Math.PI;
  return { el: el / DEG, az: ((az / DEG) % 360 + 360) % 360 };
}
// Meltem: sabah hafif, öğleden sonra sertleşir, akşam diner; Hydra kanalında doğuya döner
export function meltem(saat, z) {
  const a = Math.exp(-Math.pow((saat - 15.6) / 3.3, 2)), kn = 8.5 + 9.5 * a + 1.2 * Math.sin(saat * 2.1), yon = 14 + 8 * Math.sin(saat * 0.9) + 34 * clamp((z - 21500) / 5000, 0, 1);
  return { kn: Math.round(clamp(kn, 6, 24)), yon: Math.round(yon) };
}
const saatYaz = (s) => { const m = Math.floor((s % 24) * 60 + 1e-6); return String(Math.floor(m / 60)).padStart(2, '0') + '.' + String(m % 60).padStart(2, '0'); };

export function createGorev(G) {
  const geo = G.geo, s = G.s, el = (id) => document.getElementById(id);
  const V = { aktif: false, adim: '', idx: 0, saat: 10, rota: [], yol: 0, defter: [], uyariT: 0, bit: null, il: null, enHiz: 0, kapi: false };
  let t = 0, acikT = 0, son = null, ruzT = 0, dstK = 0;
  const abs = () => [s.x + G.org.x, s.z + G.org.z], hedef = () => V.rota[V.idx];
  const kalan = () => { const [x, z] = abs(); let d = Math.hypot(hedef().x - x, hedef().z - z); for (let i = V.idx + 1; i < V.rota.length; i++) d += Math.hypot(V.rota[i].x - V.rota[i - 1].x, V.rota[i].z - V.rota[i - 1].z); return d; };
  const yaz = (metin) => { V.defter.push({ s: saatYaz(V.saat), m: metin }); if (V.defter.length > 60) V.defter.shift(); };
  const mil = (m) => (m / NM).toFixed(m < 18520 ? 1 : 0).replace('.', ','), derece = (r) => String(Math.round(((r / DEG) % 360 + 360) % 360) % 360).padStart(3, '0');
  const sure = (sn) => { if (!isFinite(sn)) return '—'; const m = Math.round(sn / 60); return m < 60 ? m + ' dk' : Math.floor(m / 60) + ' sa ' + String(m % 60).padStart(2, '0') + ' dk'; };

  // ---- kart ----
  function kart(is, metin, b1, b2) { el('g-is').textContent = is; el('g-yaz').textContent = metin || ''; for (const [id, b] of [['g-b1', b1], ['g-b2', b2]]) { const e = el(id); e.hidden = !b; if (b) { e.textContent = b[0]; e.onclick = b[1]; } } el('gorev').classList.add('show', 'acik'); acikT = 14; }
  function satir() {
    if (!V.aktif) return; const h = hedef(), [x, z] = abs(), dx = h.x - x, dz = h.z - z, d = Math.hypot(dx, dz), b = Math.atan2(dx, -dz), vx = s.u * Math.sin(s.psi) + s.v * Math.cos(s.psi), vz = -s.u * Math.cos(s.psi) + s.v * Math.sin(s.psi), vmg = d > 1 ? (vx * dx + vz * dz) / d : 0;
    el('g-saat').textContent = saatYaz(V.saat); el('g-say').textContent = V.adim === 'bitti' ? '' : `${derece(b)}° · ${d < 900 ? Math.round(d / 10) * 10 + ' m' : mil(d) + ' mil'}${vmg > 0.4 && d > 900 ? ' · ' + sure(d / vmg) : ''}`;
  }
  const adimlar = {
    liman: () => kart('Motorla limandan çık', 'Gaz kolunu hafifçe ileri al, kanaldan geç. Limanda hız sınırı 3 knot. Tekne durarak değil, akarak döner: dümeni erken kır.'),
    yelken: () => kart('Yelken bas, motoru durdur', 'Açık sudasın. Pruvayı rüzgâra çevir, ana yelkeni bas, floku aç, sonra motoru durdur.', ['Ekip bassın', () => { if (!s.motor.on) G.motor.calistir(); G.pilot = { twa: 30, side: s.twa >= 0 ? 1 : -1 }; s.motor.gaz = 0.45; s.autoJib = s.autoDumen = true; V.ekipBas = 1; V.bekT = 0; G.say('Rüzgâra dönüyoruz, ana yelken pruvada basılır.', 'crew', 3); }]),
    seyir: () => { const h = hedef(); kart(h.ad, V.idx === 2 ? 'Rotayı tut. İstersen bütün yolu kendin gidersin; istersen vardiyayı ekibe bırak, tehlikeli yere gelince seni çağırırlar.' : h.dar ? 'Geçidin ortasından geç. Derinlik 16–20 metre. Hidrofil çıkarsa kıyıya yanaşma, rotanı koru.' : 'Rotaya devam.', V.idx >= 2 && !h.dar && V.idx !== 7 && V.idx < V.rota.length - 1 ? ['İlerlet', () => ilerlet()] : null); },
    karar: () => kart('Geçit mi, dışından mı?', 'Spathi ile Skilli arası derin ama dar; rüzgâr hunilenir, hidrofiller hızla çıkar. Skilli\'nin doğusundan dolanmak 1 mil uzun ve ferahtır; adanın doğu ucundaki resife yaklaşma.', ['Geçitten', () => { V.karar = 'gecit'; V.adim = 'seyir'; V.idx = 6; yeni(); { const [x, z] = abs(); G.gemiler.cagir('hidrofil', Math.max(60, Math.hypot(ROTA[6].x - x, ROTA[6].z - z) / Math.max(1.6, s.sog) * 0.82), 1); } yaz('Karar: Spathi ile Skilli arasından geçiyoruz.'); }], ['Dışından', () => { V.karar = 'dis'; V.rota.splice(6, 2, ...DIS); V.adim = 'seyir'; V.idx = 6; yeni(); yaz('Karar: Skilli\'nin doğusundan dolanıyoruz.'); }]),
    giris: () => kart('Yelkenleri indir, motoru çalıştır', 'Hydra limanı dar ve kalabalık: yelken dışarıda iner. Ağzın iki yanındaki taşlara dikkat, ortadan gir.', ['Ekip indirsin', () => { if (!s.motor.on) G.motor.calistir(); s.motor.gaz = 0.45; G.pilot = { twa: 30, side: s.twa >= 0 ? 1 : -1 }; s.autoDumen = true; V.ekipIndir = 1; V.bekT = 0; G.say('Rüzgâra dönüyoruz, yelkenler inecek.', 'crew', 3); }]),
    bagla: () => kart('Demirle, kıçtan kara', 'Pruvayı liman ağzına çevir, kıçı güney rıhtımına ver. Rıhtıma dört boy kala "Demir at", sonra yavaş tornistan. Kıç iki metreye gelince halatlar verilir.'),
  };
  function yeni() { V.uyariT = 0; if (adimlar[V.adim]) adimlar[V.adim](); hedefKoy(); satir(); G.saveVoyage && V.aktif && G.saveVoyage(); }
  function hedefKoy() { const h = hedef(); G.dest = V.adim === 'bitti' ? null : { ad: h.ad, x: h.x, z: h.z, gorev: 1 }; }

  // ---- hava ve saat ----
  function hava(aninda) { const m = meltem(V.saat, s.z + G.org.z); if (G.set.windKn !== m.kn || G.set.windDir !== m.yon) { G.set.windKn = m.kn; G.set.windDir = m.yon; G.apply.wind(aninda); } const g = gunes(V.saat); G.env._el = g.el; G.env._az = g.az; if (aninda) { G.env.sunEl = g.el; G.env.sunAz = g.az; G.snap = true; } }

  // ---- ilerletme ----
  const kutup = new Map();      // rüzgâr (2 knot) ve açı (10°) başına tekne hızı: fizikten
  function hizBul(twa, kn) { const a = Math.round(clamp(twa, 40, 180) / 10) * 10, k = Math.round(kn / 2) * 2, key = G.boat + a + ':' + k; let v = kutup.get(key); if (v === undefined) kutup.set(key, v = G.kutup(a, k)); return v; }
  function ilerlet() {
    if (V.il) return; if (s.moored || s.areaMain <= 0) { G.say('Önce ana yelken: ekip yelkenle yol alacak.', 'crew', 3); return; } if (s.motor.on) G.motor.durdur();
    if (s.bal.disari > 0.02) { G.say('Vardiyada balon taşınmaz: önce balonu indir.', 'crew', 3.5); return; }
    const [x, z] = abs(); V.il = { x, z, t: 0, dur: null, kontra: s.twa >= 0 ? 1 : -1, basS: V.saat, log: 0, yon: s.psi }; G.paused = true; document.body.classList.add('vardiya'); if (!G.chart.isOpen) G.chart.open(); G.chart.git(x, z, 0.02); G.chart.izle(true); yaz(`Vardiya: ${hedef().ad} yönünde yol alıyoruz.`); el('g-kes').hidden = false;
  }
  // gerçek saniyede dt kadar ilerler; benzetilen zaman hızı kalan yola göre 60–360 kat
  function ilerleAdim(dt) {
    const I = V.il, h = hedef(); let kal = Math.min(dt, 0.1) * clamp(Math.hypot(h.x - I.x, h.z - I.z) / 32, 60, 360) * (I.t < 0.6 ? 0.2 : 1); I.t += dt;
    while (kal > 0 && !I.dur) {
      const dT = Math.min(kal, 15); kal -= dT; const m = meltem(V.saat, I.z), ruz = m.yon * DEG, dx = h.x - I.x, dz = h.z - I.z, d = Math.hypot(dx, dz), b = Math.atan2(dx, -dz); let a = wrap(ruz - b), twa = Math.abs(a) / DEG, psi = b;
      if (twa < 42) { const k = I.kontra; psi = ruz - k * 42 * DEG; twa = 42; if (Math.abs(wrap(ruz + k * 42 * DEG - b)) < 6 * DEG || (I.volta = (I.volta || 0) + dT) > 1500) { I.kontra = -k; I.volta = 0; yaz('Tramola.'); } }
      else if (twa > 168) { const k = I.kontra; psi = ruz - k * 162 * DEG; twa = 162; if ((I.volta = (I.volta || 0) + dT) > 1500) { I.kontra = -k; I.volta = 0; yaz('Kavança.'); } }
      else I.kontra = a >= 0 ? 1 : -1;
      const v = Math.max(0.5, hizBul(twa, m.kn)), nx = I.x + Math.sin(psi) * v * dT, nz = I.z - Math.cos(psi) * v * dT; I.yon = psi; I.twa = twa; I.v = v;
      const kiyi = geo.tehlike(nx, nz); if (kiyi < 240 && kiyi < geo.tehlike(I.x, I.z)) { I.kontra = -I.kontra; I.volta = 0; I.takil = (I.takil || 0) + 1; if (I.takil > 40) { I.dur = 'Karaya yaklaştık.'; break; } continue; }
      I.x = nx; I.z = nz; V.saat += dT / 3600; V.yol += v * dT; dstK += v * dT; if (dstK > 400) { dstK = 0; G.track.push([Math.round(I.x), Math.round(I.z)]); if (G.track.length > 600) G.track.splice(0, 100); }
      if (d < (h.dur || h.r)) I.dur = h.soz || h.ad;
      else if (m.kn >= 18 && !I.uyardi && !V.camadan) { I.uyardi = 1; V.camadan = 1; I.dur = `Rüzgâr ${m.kn} knota çıktı. Camadan zamanı.`; }
    }
    G.gemiler.guncelle(V.saat, null, 0); G.chart.yer(I.x, I.z, I.yon, saatYaz(V.saat)); if (I.dur) ilerleBitir();
  }
  function ilerleBitir(neden) { const I = V.il; if (!I) return; V.il = null; el('g-kes').hidden = true; G.paused = false; document.body.classList.remove('vardiya'); G.chart.izle(false); G.chart.close(); hava(true); G.sahne(I.x, I.z, I.kontra, I.twa || 120); const m = neden || I.dur; if (m) { yaz(m); G.say(m, 'warn', 6); } denetle(true); yeni(); }

  // dümen ekipteyken sıradaki noktanın rüzgâr açısına dönülür (orsada en çok 44°, pupada 172°)
  function rotayaDus(i) { const h = V.rota[i], [x, z] = abs(), a = wrap(G.wind0.dir + G.wind0.shift - Math.atan2(h.x - x, -(h.z - z))); G.pilot = { twa: clamp(Math.abs(a) / DEG, 44, 172), side: a >= 0 ? 1 : -1 }; }

  // ---- adım denetimi (saniyede iki kez) ----
  function gec(ad) { V.adim = ad; yeni(); }
  function denetle(sessiz) {
    const [x, z] = abs(), h = hedef(), d = Math.hypot(h.x - x, h.z - z), kn = s.sog / KN;
    if (V.adim === 'liman') { if (V.idx === 0 && (d < h.r || z > h.z + 40)) { V.idx = 1; G.say('Kanaldasın. Dışarıda pruvayı rüzgâra çevir, yelken basacağız.', 'crew', 4); hedefKoy(); } else if (V.idx === 1 && (d < h.r || (geo.tehlike(x, z) > 150 && z > -31250))) { yaz('Zea\'dan çıktık.'); gec('yelken'); } if (kn > 3.8 && geo.tehlike(x, z) < 160 && t - V.uyariT > 14) { V.uyariT = t; G.say(`Limanda hız sınırı 3 knot, sen ${kn.toFixed(1).replace('.', ',')} yapıyorsun. Gazı kes.`, 'warn', 3.5); } }
    else if (V.adim === 'yelken') {
      // ekip basıyorsa: önce pruva rüzgâra, sonra mandar; yelkenler dolunca motor susar, rotaya düşülür
      if (V.ekipBas === 1 && ((V.bekT += 0.5) > 45 || Math.abs(s.twa) < 44 * DEG)) { V.ekipBas = 2; G.crew('hoist'); }
      const acik = s.areaMain > 0 && s.L.halyard > 0.95 && s.areaJib > 0 && s.L.furl < 0.4 && !G.crewBusy(); if (V.ekipBas === 2 && acik) { V.ekipBas = 0; if (s.motor.on) G.motor.durdur(); rotayaDus(2); }
      if (acik && !s.motor.on) { V.idx = 2; yaz('Yelkenler basıldı, motor durdu.'); gec('seyir'); }
    }
    else if (V.adim === 'seyir') { const gecti = V.idx < V.rota.length - 1 && d < 2600 && (() => { const n = V.rota[V.idx + 1], ax = n.x - h.x, az = n.z - h.z; return (x - h.x) * ax + (z - h.z) * az > 0; })(); if (d < h.r || (gecti && !h.dar)) { if (h.soz && !sessiz) G.say(h.soz, 'crew', 5.5); yaz(`${h.ad} geçildi.`); if (V.idx === 5) gec('karar'); else if (h.ad === 'Hydra açığı') { V.idx++; gec('giris'); } else { V.idx++; gec('seyir'); } } else if (h.dar && z > h.z + 260) { V.idx++; gec('seyir'); } }
    else if (V.adim === 'giris') { if (V.ekipIndir === 1 && ((V.bekT += 0.5) > 45 || Math.abs(s.twa) < 44 * DEG)) { V.ekipIndir = 2; G.crew('douse'); } if (G.crewBusy()) return; if (s.areaMain <= 0 && s.areaJib <= 0 && s.motor.on) { if (V.ekipIndir) { V.ekipIndir = 0; G.pilot = null; } yaz('Yelkenler indi, motorla giriyoruz.'); gec('bagla'); } }
    else if (V.adim === 'bagla') { const B = G.bagla ? G.bagla.durum() : null; if (B && B.bagli) bitir(); else if (!B && d < h.r && kn < 1) bitir(); if (kn > 3.8 && geo.tehlike(x, z) < 160 && t - V.uyariT > 14) { V.uyariT = t; G.say('Liman içinde hız sınırı 3 knot. Gazı kes.', 'warn', 3); } }
  }
  function bitir() {
    V.adim = 'bitti'; yaz('Hydra\'ya bağlandık.'); G.dest = null; const sn = (V.saat - V.basla) * 3600, ort = V.yol / Math.max(1, sn) / KN; const c = G.carpSay || { vurma: 0, oturma: 0 };
    kart('Hydra. Hoş geldin.', `${saatYaz(V.basla)} – ${saatYaz(V.saat)} · ${mil(V.yol)} mil · ortalama ${ort.toFixed(1).replace('.', ',')} knot · en yüksek ${(V.enHiz / KN).toFixed(1).replace('.', ',')} knot. ${c.vurma + c.oturma ? `Çarpma ${c.vurma}, oturma ${c.oturma}.` : 'Çarpma ve oturma yok.'}`, ['Seyir defteri', () => defter()]); G.saveVoyage && G.saveVoyage();
  }
  function defter() { const e = el('g-defter'); e.querySelector('div').innerHTML = V.defter.map((q) => `<p><b>${q.s}</b> ${q.m.replace(/[<&]/g, '')}</p>`).join(''); e.classList.add('show'); }

  const A = {
    V, gunes, meltem,
    get aktif() { return V.aktif; }, get vardiya() { return !!V.il; }, rota: () => (V.aktif ? V.rota : null), hedefNo: () => V.idx, defter, ilerlet, birak: () => ilerleBitir('Güverteye döndün.'),
    basla(k) {
      Object.assign(V, { aktif: true, adim: 'liman', idx: 0, saat: 10, basla: 10, rota: ROTA.map((r) => ({ ...r })), yol: 0, defter: [], bit: null, il: null, enHiz: 0, karar: null, camadan: 0, ekipBas: 0, ekipIndir: 0 });
      if (k && k.rota) { V.adim = k.adim; V.idx = k.idx; V.saat = k.saat; V.basla = k.basla; V.yol = k.yol; V.defter = k.defter || []; V.enHiz = k.enHiz || 0; V.karar = k.karar; V.camadan = k.camadan; if (k.karar === 'dis') V.rota.splice(6, 2, ...DIS); } else yaz('Zea Marina\'dan ayrılıyoruz.');
      son = null; hava(true); document.body.classList.add('gorev-on'); yeni();
    },
    kapat() { V.aktif = false; V.il = null; el('gorev').classList.remove('show'); el('g-kes').hidden = true; document.body.classList.remove('gorev-on', 'vardiya'); },
    kaydet: () => (V.aktif ? { adim: V.adim, idx: V.idx, saat: +V.saat.toFixed(4), basla: V.basla, yol: Math.round(V.yol), defter: V.defter, enHiz: +V.enHiz.toFixed(2), karar: V.karar, camadan: V.camadan, rota: 1 } : null),
    // simulate içinden: benzetim saniyesi
    adim(dt) {
      if (!V.aktif || V.il) return; V.saat += dt / 3600; const [x, z] = abs(); if (son) { const d = Math.hypot(x - son[0], z - son[1]); if (d < 60) V.yol += d; } son = [x, z]; V.enHiz = Math.max(V.enHiz, s.sog); ruzT -= dt; if (ruzT <= 0) { ruzT = 20; hava(false); }
      t += dt; if (Math.floor(t * 2) !== Math.floor((t - dt) * 2)) { denetle(); satir(); } if (acikT > 0 && (acikT -= dt) <= 0 && V.adim !== 'karar' && V.adim !== 'bitti') el('gorev').classList.remove('acik');
    },
    // her karede (duraklatılmışken de): ilerletme
    kare(dt) { if (V.aktif && V.il) ilerleAdim(dt); },
  };
  el('gorev').addEventListener('click', (e) => { if (e.target.closest('button')) return; el('gorev').classList.toggle('acik'); acikT = el('gorev').classList.contains('acik') ? 20 : 0; });
  el('g-kes').addEventListener('click', () => A.birak()); el('g-kapat').addEventListener('click', () => el('g-defter').classList.remove('show'));
  return A;
}
