// Eğitim: 36 kısa ders. İlk dördü hiç yelken bilmeyen içindir: parçalar, ekran, rüzgâr ve yönler, halatların mantığı. Sonra her ders tek bir
// halatı ya da tek bir manevrayı öğretir: önce şekil (ne işe yarar), sonra halat kartı (ne zaman kasılır, ne zaman boşlanır), sonra elle yapılır.
// Kartta geçen her denizci kelimesi dokununca açıklanır (sozluk.js). Her adım tek bir iş ister ve tamamlandığını teknenin durumundan anlar. Öğrenci yalnız gösterilen halatla uğraşır: öbür halatlar kilitlidir,
// dümeni (dümen dersleri dışında) mürettebat tutar. "Göster" adımı teknenin kendisine yaptırır.
import { DEG } from './lib.js';
import { KN, LINE_DEF, REEF_MARK, boomDegToSheet, digerAna } from './physics.js';
import { gonderIdeal } from './balon.js';

const val = (x) => (typeof x === 'function' ? x() : x);
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const cek = (k) => (k === 'mainSheet' ? -1 : LINE_DEF[k].pull);      // 'mainSheet': o an bumbayı tutan ana ıskota
const KISA = { balMandar: 'Balon mandarı', gonUst: 'Üst baskı', gonAlt: 'Alt baskı', tack: 'Tack halatı', preventer: 'Önleyici', halyard: 'Mandar', furl: 'Sarma', vang: 'Palanga', balanc: 'Balançina', backstay: 'Gergi', outhaul: 'Alt yaka', cunningham: 'Kaningam', flokAraba: 'Flok arabası', reef1: 'Camadan halatı', reef2: 'Camadan halatı' };
const AD = { balMandar: 'balon mandarı', balP: 'iskele balon ıskotası', balS: 'sancak balon ıskotası', gonUst: 'gönder üst baskı', gonAlt: 'gönder alt baskı', tack: 'tack halatı', mainSheet: 'ana ıskota', mainP: 'iskele ana ıskota', mainS: 'sancak ana ıskota', preventer: 'bumba önleyici', jibP: 'iskele flok ıskotası', jibS: 'sancak flok ıskotası', halyard: 'mandar', furl: 'sarma halatı', vang: 'pupa palangası', balanc: 'balançina', backstay: 'kıç ıstralya gergisi',
  outhaul: 'alt yaka gergisi', cunningham: 'kaningam', traveler: 'ıskota arabası', flokAraba: 'flok arabası', reef1: '1. camadan halatı', reef2: '2. camadan halatı', gaz: 'gaz kolu', tiller: 'dümen', action: 'turuncu düğme', cam: 'ekran', drawer: 'HALATLAR düğmesi', kart: 'ANA İSKELE yazısı', soz: 'altı çizili kelime' };

export function createTutorial(G) {
  const L = () => G.s.L;
  const twa = () => Math.abs(G.s.twa) / DEG, kn = () => G.s.sog / KN, heel = () => Math.round(Math.abs(G.s.phi) / DEG);
  const side = () => (G.s.twa >= 0 ? 1 : -1);                    // +1: rüzgâr sancaktan geliyor
  const lee = () => (G.s.twa >= 0 ? 'jibP' : 'jibS');            // çalışan (rüzgâraltı) flok ıskotası
  const YAN = { jibP: 'iskele', jibS: 'sancak', mainP: 'iskele', mainS: 'sancak', balP: 'iskele', balS: 'sancak' }, YAN2 = { jibP: 'İskele', jibS: 'Sancak', mainP: 'İskele', mainS: 'Sancak', balP: 'İskele', balS: 'Sancak' };
  const Pv = (key) => (cek(key) > 0 ? L()[key] : 1 - L()[key]);          // 0: boş, 1: sonuna kadar kasılı
  const toP = (key, v) => (cek(key) > 0 ? v : 1 - v);
  const pct = (v) => '%' + Math.round(v * 100);
  const mainOK = () => G.s.areaMain > 0 && G.s.luffMain < 0.4 && Math.abs(L().mainSheet - G.s.sheetIdeal) < 0.07;
  const jibOK = () => G.s.areaJib > 0 && G.s.luffJib < 0.4 && Math.abs(L()[lee()] - G.s.jibIdeal) < 0.09;
  const twD = () => G.s.twist - G.s.twistOpt;                    // + : yelkenin tepesi rüzgârın istediğinden açık
  const moorDist = () => { const sv = G.s, bx = sv.x + Math.sin(sv.psi) * 3.7, bz = sv.z - Math.cos(sv.psi) * 3.7; return Math.hypot(bx - G.WORLD.mooring[0], bz - G.WORLD.mooring[1]); };
  // halatı gerçek el hızında hedefe götürür (Göster); hedefe varınca true
  function pullTo(key, target, dt, rate = 0.55) {
    const d = toP(key, target) - Pv(key);
    if (Math.abs(d) < 0.012) return true;
    G.haul(key, Math.sign(d) * Math.min(rate * dt, Math.abs(d) * 0.6 + 0.004));
    return false;
  }
  const steerTo = (deg) => { G.pilot = { twa: deg, side: side() }; };

  // ---- adım kalıpları ----
  // dir +1: kas (şeridi aşağı çek), -1: boşla (yukarı kaydır). to: halatın ham değeri.
  function lineStep(dir, key, to, o) {
    const K = () => val(key), T = () => val(to);
    return Object.assign({ key, dir, goal: to,
      check: () => { const k = K(), g = toP(k, T()); return dir > 0 ? Pv(k) >= g - 0.03 : Pv(k) <= g + 0.03; },
      task: () => { const k = K(), g = k === 'mainSheet' ? G.s.mainKey : k; return G.s.emir[g] && G.s.elde && !G.s.elde(g) ? 'Emir verildi: biri halata gidiyor' : k === 'mainSheet' || k === 'mainP' || k === 'mainS' ? `Bumba ${Math.round(Math.abs(G.s.boom) / DEG)}°` : k === 'jibP' || k === 'jibS' || k === 'balP' || k === 'balS' ? (Pv(k) < 0.03 ? 'Iskota boş' : `Iskota ${pct(Pv(k))} kasılı`) : k === 'traveler' ? (L()[k] < 0.03 ? 'Araba ortada' : `Araba ${pct(L()[k])} rüzgâraltında`) : `${KISA[k] || ''} ${pct(L()[k])}`; },
      auto: (dt) => { const k = K(), g = toP(k, T()) + dir * 0.02; pullTo(k, cek(k) > 0 ? g : 1 - g, dt); } }, o);
  }
  // soru kartı: s seçenekler, d doğrusu, n açıklaması. Yanlışta açıklama çıkar, doğrusu seçilince ileri gidilir
  const soru = (q, s, d, n, o) => Object.assign({ soru: { s, d }, neden: n, do: q, why: '', rope: null, label: null }, o);
  // tekneyi ekip kullanır, öğrenci izler: rüzgâra göre deg açısına gelinir
  const izle = (deg, o) => Object.assign({ pilot: deg, izle: true, slowOK: true, fig: ['yonler', deg], rope: null, label: null, hold: 2.5, check: () => Math.abs(twa() - deg) < 9, task: () => `Rüzgâr ${Math.round(twa())}°` + (Math.abs(twa() - deg) < 9 ? '' : ` · ${deg}° olacak`) + ` · ${kn().toFixed(1)} kn` }, o);
  const kas = (key, to, o) => lineStep(+1, key, to, o);
  const laska = (key, to, o) => lineStep(-1, key, to, o);
  // değer [lo, hi] aralığına getirilir (iki yönde de çekilebilir)
  const band = (key, lo, hi, o) => Object.assign({ key, goal: (lo + hi) / 2,
    dir: () => { const v = Pv(key), a = Math.min(toP(key, lo), toP(key, hi)), b = Math.max(toP(key, lo), toP(key, hi)); return v < a ? 1 : v > b ? -1 : 0; },
    check: () => L()[key] >= lo && L()[key] <= hi, hold: 0.7, task: () => `${KISA[key] || ''} ${pct(L()[key])}`,
    auto: (dt) => { pullTo(key, (lo + hi) / 2, dt); } }, o);
  const dirTo = (key, target, tol) => { const d = toP(key, target) - Pv(key); return Math.abs(d) < tol ? 0 : Math.sign(d); };
  // ana yelken / flok yeşil çizgiye getirilir
  const trimMain = (o) => Object.assign({ key: 'mainSheet', dir: () => dirTo('mainSheet', G.s.sheetIdeal, 0.05), goal: () => G.s.sheetIdeal, check: mainOK, hold: 1.5, show: 'trim',
    task: () => (Math.abs(G.s.twa) < 32 * DEG && kn() < 2 ? 'Rüzgârda kaldık: ıskotayı boşla' : G.s.luffMain > 0.5 ? 'Çırpıyor: kas' : L().mainSheet < G.s.sheetIdeal - 0.07 ? 'Fazla kasılı: boşla' : L().mainSheet > G.s.sheetIdeal + 0.07 ? 'Açık: biraz daha kas' : 'İyi: böyle tut') + ` · ${kn().toFixed(1)} kn`,
    auto: (dt) => { pullTo('mainSheet', G.s.sheetIdeal, dt); } }, o);
  const trimJib = (o) => Object.assign({ key: lee, dir: () => dirTo(lee(), G.s.jibIdeal, 0.06), goal: () => G.s.jibIdeal, check: jibOK, hold: 1.5, show: 'trim',
    task: () => (G.s.luffJib > 0.5 ? 'Çırpıyor: kas' : L()[lee()] < G.s.jibIdeal - 0.09 ? 'Fazla kasılı: boşla' : L()[lee()] > G.s.jibIdeal + 0.09 ? 'Açık: biraz daha kas' : 'İyi: böyle tut') + ` · ${kn().toFixed(1)} kn`,
    auto: (dt) => { pullTo(lee(), G.s.jibIdeal, dt); } }, o);
  // balon: çalışan (rüzgâraltı) ıskota, gönderin geçtiği rüzgârüstü ıskota
  const bc = () => (G.s.bal.yan > 0 ? 'balS' : 'balP'), bg = () => (G.s.bal.yan > 0 ? 'balP' : 'balS'), Bl = () => G.s.bal, gonHata = () => Bl().gonA - gonderIdeal(Math.abs(G.s.awa) / DEG);
  const balOK = () => Bl().dolu > 0.7 && Bl().kivrim < 0.62 && Bl().fazla < 15;
  const trimBal = (o) => Object.assign({ key: bc, dir: () => dirTo(bc(), Bl().idS, 0.05), goal: () => Bl().idS, check: balOK, hold: 1.5, show: 'trim',
    task: () => (Bl().dolu < 0.4 ? 'Balon sönük: kas' : Bl().kivrim > 0.62 ? 'Yaka kıvrıldı: bir tutam kas' : Bl().fazla > 15 ? 'Fazla kasılı: boşla' : 'İyi: böyle tut') + ` · ${kn().toFixed(1)} kn`, auto: (dt) => { pullTo(bc(), Bl().idS - (Bl().dolu < 0.5 ? 0.12 : 0.02), dt); } }, o);
  const trimGonder = (o) => Object.assign({ key: bg, dir: () => { const h = gonHata(); return h < -8 ? 1 : h > 8 ? -1 : 0; }, goal: () => Bl().idG, check: () => Math.abs(gonHata()) < 9, hold: 0.8,
    task: () => `Gönder ${Math.round(Bl().gonA)}° · ` + (gonHata() < -8 ? 'kıça al: kas' : gonHata() > 8 ? 'başa ver: boşla' : 'rüzgâra dik'), auto: (dt) => { pullTo(bg(), Bl().idG, dt); } }, o);
  // dümenle rüzgâra göre bir açıya gelinir
  const steer = (deg, tol, o) => Object.assign({ helm: true, key: 'tiller', want: deg, cam: null, hold: 2.5,
    check: () => Math.abs(twa() - deg) <= tol, task: () => `Rüzgâr ${Math.round(twa())}° · hedef ${deg}°` + (Math.abs(twa() - deg) <= tol ? ' · böyle tut' : ''),
    auto: () => steerTo(deg) }, o);
  // çatışma rotasındaki tekne: geçip gidene kadar izlenir; değilse ya da çok yakından geçildiyse yeniden gelir
  const kD = { mn: 999, sap: 0, psi: undefined, d: 0, once: 0 };
  const gemi = (twb, kb, sn, o) => { const koy = () => { G.karsi(twb, kb, sn, o.gec || 0); Object.assign(kD, { mn: 999, sap: 0, psi: undefined, d: 999, gec: 0 }); }; return Object.assign({ helm: true, key: 'tiller', tdir: 2, cam: [null, 0.3, 0.42, 26], rope: null, label: null, hold: 0.3, enter: koy,
    tick: (dt) => { const y = G.karsiDurum(); kD.d = y.uz; kD.t = y.t; kD.en = y.d; kD.mn = Math.min(kD.mn, y.uz); if (y.uz < 150) kD.sap = Math.max(kD.sap, Math.abs(twa() - 70)); kD.gec = y.t < 0 && y.uz > 30 ? kD.gec + dt : 0; if (kD.gec > 1.5 && !o.iyi()) { G.say(kD.mn < 13 ? 'Çok yakından geçtin. Baştan: daha erken dön.' : 'Rotanı değiştirdin: yolu olan tekne düz gider. Baştan.', 'warn', 3.5); koy(); } },
    check: () => kD.gec > 1.5 && o.iyi(), task: () => (kD.gec > 0 ? `Geçti · en yakın ${Math.round(kD.mn)} m` : `Uzaklık ${Math.round(kD.d)} m · böyle gidersen ${Math.round(kD.en || 0)} m yakınından geçersin`) }, o); };
  // ---- liman dersleri: gaz kolu öğrencide, dümen ekipte ----
  const gz = () => G.s.motor.gaz, geriKn = () => -G.s.u / KN, dmr = () => G.bagla.V.demir, asm = () => G.bagla.V.asama, kicUz = () => { const q = G.bagla.olc(); return q ? q.kic : 99; }, hz1 = () => kn().toFixed(1).replace('.', ',') + ' kn';
  const gazaGit = (v, dt) => { const m = G.s.motor, d = v - m.gaz; m.gaz = Math.abs(d) < 0.02 ? v : m.gaz + Math.sign(d) * Math.min(dt * 0.7, Math.abs(d)); }, hizaGit = (v, dt, lo = -0.7, hi = 0.6) => gazaGit(Math.max(lo, Math.min(hi, (v - G.s.u) * 1.5 + v * 0.40)), dt);      // v: istenen hız (m/s, + ileri)
  const gazla = (o) => Object.assign({ key: 'gaz', slowOK: true, cam: [null, 0.9, 0.34, 17], rope: null, label: null, hold: 0.4 }, o);
  const dugme = (ad, f, o) => Object.assign({ key: 'action', slowOK: true, cam: [null, 0.5, 0.36, 15], rope: null, label: null, hold: 0.05, task: () => 'Düğmeye dokun', enter: () => { G.aksiyon = { ad, f }; }, exit: () => { if (G.aksiyon && G.aksiyon.ad === ad) G.aksiyon = null; }, auto: () => { if (G.aksiyon && G.aksiyon.ad === ad) { const a = G.aksiyon; G.aksiyon = null; a.f(); } } }, o);
  // camadan vurma adımları (n: 1 ya da 2)
  const reefSteps = (n) => {
    const rk = n === 1 ? 'reef1' : 'reef2', m = REEF_MARK[n];
    return [
      laska('mainSheet', 0.92, { do: 'Ana ıskotayı boşla', why: 'Yelken boşalsın, çırpsın. Rüzgârla dolu yelken ne iner ne bağlanır. Tekneyi şimdilik flok yürütür.', cam: ['sheetBoom', 0.45, 0.5, 7.5, -1], label: ['sheetBoom', 'Ana ıskota'], check: () => L().mainSheet >= 0.85 && G.s.luffMain > 0.5, enter: () => { G.s.autoMain = false; } }),
      laska('vang', 0, { do: 'Pupa palangasını boşla', why: 'Bu halat bumbayı aşağı çekiyordu. Bumbanın ucu yükselebilsin ki yelkenin yeni köşesi ona insin.', cam: ['vangBoom', 1.1, 0.3, 5.5, -1], label: ['vangBoom', 'Pupa palangası'] }),
      kas('balanc', 0.9, { do: 'Balançinayı kas', why: 'Birazdan mandar inecek ve yelken bumbayı taşıyamayacak. Bumbayı bu halat havada tutar, kimsenin başına düşmez.', cam: ['mast', 0.8, 0.12, 14, 1], label: ['balanc', 'Balançina'], check: () => L().balanc >= 0.85 }),
      band('halyard', m - 0.055, m - 0.012, { do: `Mandarı boşla: ${pct(m - 0.03)} olunca dur`, why: `Yelken bir kat iner. Direkteki kişi yelkenin ön kenarındaki yeni köşeyi kancaya takar: buna boyunduruk denir. Halat kıpırdamazsa takabilir.`, cam: ['mast', 1.0, 0.1, 13, 1], label: ['head', 'Mandar'], hold: 0.2,
        check: () => G.s.kanca === n, task: () => `Mandar ${pct(L().halyard)}` + (L().halyard < m - 0.07 ? ' · fazla indi: biraz çek' : L().halyard > m - 0.012 ? ' · biraz daha indir' : ' · bekle: köşe kancaya takılıyor') }),
      kas('halyard', m, { do: 'Mandarı yeniden ger', why: 'Yelkenin ön kenarı gergin dursun. Köşe kancada olduğu için mandar bu işaretin üstüne çıkmaz: dayanınca tamam.', cam: ['mast', 1.0, 0.1, 13, 1], label: ['head', 'Mandar'], check: () => L().halyard >= m - 0.006, task: () => `Mandar ${pct(L().halyard)}` }),
      kas(rk, 1, { do: `${n}. camadan halatını kas: sonuna kadar`, why: 'Yelkenin arka kenarındaki yeni köşeyi bumbaya indirip geriye gerer. Son karışlar vinçle gelir. Yarım kalırsa yelken torbalanır.', cam: ['boomEnd', 0.7, 0.35, 6, -1], label: ['boomEnd', `${n}. camadan halatı`], check: () => L()[rk] >= 0.96 }),
      laska('balanc', 0, { do: 'Balançinayı boşla', why: 'Yelken yeniden gergin: bumbayı artık o taşıyor. Bu halat gergin kalırsa yelken biçimini bulamaz.', cam: ['mast', 0.8, 0.12, 14, 1], label: ['balanc', 'Balançina'], check: () => L().balanc <= 0.06 }),
      trimMain({ do: 'Ana ıskotayı kas: turuncu çizgiye', why: 'Küçülen yelken dolsun. Tekne daha dik, dümen daha hafif, hız neredeyse aynı.', cam: ['mainMid', 0.9, 0.12, 13, 1], label: ['sheetBoom', 'Ana ıskota'] }),
      kas('vang', 0.35, { do: 'Pupa palangasını al', why: 'Bumba yeniden aşağıda dursun. Camadan bitti.', cam: ['vangBoom', 1.1, 0.3, 5.5, -1], label: ['vangBoom', 'Pupa palangası'], check: () => L().vang >= 0.31 }),
    ];
  };

  const KAC = ['', '', 'iki', 'üç', 'dört', 'beş', 'altı', 'yedi', 'sekiz'], ekipN = () => (G.ekip ? G.ekip.gem.durum().length : 3);
  let say0 = 0, tacked = false, gybed = null, yawAcc = 0, yawPrev = 0, rudL = false, rudR = false, t0 = 0, heel0 = 0, bk = 'jibP', ot = 'jibS', wrongT = 0, wa = 'mainP', za = 'mainS', fw = 'jibP', fl = 'jibS';
  const DEN = { jibP: 'iskeleden', jibS: 'sancaktan' }, DE = { jibP: 'iskelede', jibS: 'sancakta' }, YE = { jibP: 'iskeleye', jibS: 'sancağa' };
  const bkSide = () => (bk === 'jibP' ? -1 : 1);                 // faça yanında rüzgârın işareti
  // Ayrılışta pruva yanlış yana düştüyse (rüzgâr dönmüş, flok faça değil): tekne yeniden rüzgâra bakar, adım baştan
  function wrongSide(dt) {
    wrongT = bkSide() * G.s.twa / DEG < -7 ? wrongT + dt : 0;
    if (wrongT < 5) return false;
    wrongT = 0; G.say('Pruva öbür yana düştü: flok faça olmadı. Baştan alıyoruz.', 'warn', 3.5);
    G.place('bagliYelken', 0, 1, CH[ci].kur.lines); G.camSnap(); jump(2); return true;
  }

  // ---- dersler ----
  // kur: yer ('bagli' | 'bagliAna' | 'bagliYelken' | 'seyir'), twa (seyirde rüzgâr açısı), wind (knot), oto (mürettebatın tuttuğu işler), lines (halat düzeni)
  const CH = [
    { id: 'parca', ad: 'Teknenin parçaları', alt: 'Ön ve arka, direk, bumba, yelkenler, dümen', grup: 'Sıfırdan', kur: { yer: 'bagli', wind: 9, lines: { mainSheet: 0.25, vang: 0.6 } },
      son: 'Parçaları tanıdın. Ezberlemen gerekmez: altı çizili kelimeye her zaman dokunabilirsin.',
      steps: [
        { info: true, cam: [null, 0.9, 0.14, 19], do: 'Hiç bilmiyorsan doğru yerdesin', why: 'Her kartta tek bir şey var, hiçbirinde süre tutulmaz. Sağ üstteki hoparlöre dokunursan kart sesli okunur.' },
        { key: 'soz', rope: null, label: null, do: 'Altı çizili kelimeye dokun', why: 'Tekne şu an bir şamandıraya bağlı duruyor.', enter: () => { say0 = G.ui.sozSayi; }, check: () => G.ui.sozSayi > say0, hold: 1.2, task: () => 'Kelimeye dokun', auto: () => { const b = document.querySelector('#l-body .tr'); if (b && G.ui.sozSayi <= say0) b.click(); }, exit: () => { if (autoplay) G.ui.sozKapat(); } },
        { info: true, fig: 'taraf', cam: [null, 0.02, 0.6, 16], do: 'Ön, arka, sol, sağ', why: 'Denizde bunların ayrı adı var. Ön uç pruva, arka taraf kıç. Yüzün öne dönükken sol iskele, sağ sancak. İskele kırmızı, sancak yeşildir.' },
        soru('Yüzün öne dönük. Sağ tarafın adı ne?', ['İskele', 'Sancak'], 1, 'Sağ taraf sancak, rengi yeşil. Sol taraf iskele, rengi kırmızı.'),
        { info: true, cam: ['mast', 0.9, 0.1, 14], label: ['mast', 'Direk'], do: 'Direk', why: 'Yelkenler bu uzun boruya çekilir. Dört yandan çelik tellerle tutulur; onlar olmasa ilk rüzgârda devrilir.' },
        { info: true, cam: ['boomMid', 0.7, 0.3, 8], label: ['boomMid', 'Bumba'], do: 'Bumba', why: 'Ana yelkenin altındaki yatay boru. Rüzgârla bir yandan öbür yana savrulur. Teknede ayaktayken ilk kural: başını bumbadan koru.' },
        { info: true, cam: ['boomMid', 0.95, 0.35, 6.5], label: ['boomMid', 'Ana yelken: katlı'], do: 'Ana yelken', why: 'Teknenin büyük yelkeni. Şimdi bumbanın üstünde katlı duruyor. Mandar denen halatla direğe çekilince açılır.' },
        { info: true, cam: ['jibMid', 2.3, 0.15, 11], label: ['jibMid', 'Flok: sarılı'], do: 'Flok', why: 'Öndeki yelken. Şimdi direği öne bağlayan tele perde gibi sarılı duruyor.' },
        { info: true, fig: 'yatma', cam: [null, 0.35, 0.06, 15], label: null, do: 'Salma: suyun altındaki ağırlık', why: 'Teknenin altında ağır bir yüzgeç var. Rüzgâr tekneyi yatırır, bu ağırlık geri doğrultur. Teknenin yatması bu yüzden korkutmasın: olağandır.' },
        { info: true, fig: 'dumen', cam: ['tiller', 0.35, 0.5, 6], label: ['tiller', 'Yeke'], do: 'Dümen ve yeke', why: 'Arkada, suyun içinde bir pala var: dümen. Onu yeke denen kol çevirir. Tekne yürürken pala suyu bir yana iter ve tekne döner.' },
        soru('Tekne duruyor. Dümeni çevirirsen ne olur?', ['Tekne döner', 'Hiçbir şey olmaz'], 1, 'Dümen, üstünden su akarken iş görür. Duran tekne dümen dinlemez.'),
        { info: true, cam: ['havuz', 0.3, 0.6, 7], label: ['havuz', 'Havuzluk'], do: 'Havuzluk', why: 'Arkadaki çukur bölüm: burada oturulur. Halatların uçları buraya gelir, tekne buradan kullanılır.' },
        { info: true, cam: [null, 0.5, 0.35, 11], label: null, do: () => `Teknede ${KAC[ekipN()] || ekipN()} kişisiniz`, why: 'Biri dümende, öbürleri halatlarda. Ne istersen onu yaparlar, ama insan gibi: kalkar, halata yürür, kilidini açar, sonra çekerler.' },
        soru('Hangisi yatay duran boru?', ['Direk', 'Bumba', 'Salma'], 1, 'Yatay olan bumba: ana yelkenin altındadır. Direk dikeydir, salma suyun altındadır.'),
      ] },

    { id: 'tani', ad: 'Ekran ve kumandalar', alt: 'Kamera, göstergeler, halat şeridi, dümen', grup: 'Sıfırdan', kur: { yer: 'bagli', wind: 11, lines: { mainSheet: 0.25, vang: 0.6 } },
      son: 'Şerit yukarı: halat boşlanır. Şerit aşağı: halat kasılır. Şeridin adına dokununca o halatın ne işe yaradığı yazar.',
      steps: [
        { key: 'cam', cam: [null, 0.9, 0.14, 19], do: 'Ekranı parmağınla sürükle', why: 'Kamera teknenin çevresinde döner. İki parmakla yaklaşıp uzaklaşırsın. Derslerde kamera ilgili yere kendisi bakar.',
          enter: () => { yawAcc = 0; yawPrev = G.cam.yaw; }, tick: () => { yawAcc += Math.abs(wrap(G.cam.yaw - yawPrev)); yawPrev = G.cam.yaw; },
          check: () => yawAcc > 0.7, task: () => 'Tekneyi çevir', auto: (dt) => { G.cam.yaw = wrap(G.cam.yaw + dt * 0.9); } },
        { info: true, cam: [null, 0.35, 0.25, 17], spot: 'inst', do: 'Sol üst: hızın', why: 'Denizde hız knot ile ölçülür. 1 knot saatte 1,85 kilometredir: 3 knot hızlı yürüyüş, 6 knot hafif koşu kadar. Bu tekne için 6 knot iyi hızdır.' },
        { info: true, cam: [null, 0.35, 0.25, 17], spot: 'dial', do: 'Üst orta: rüzgâr kadranı', why: 'Ortadaki şekil tekne, turuncu ok rüzgârın geldiği yön. Şu an tam önden geliyor: şamandıraya bağlı tekne hep rüzgâra bakar.' },
        laska('mainSheet', 0.95, { cam: ['sheetBoom', 0.5, 0.35, 7], label: ['sheetBoom', 'Ana ıskota'], do: 'Turuncu şeridi yukarı kaydır', why: 'Her şerit bir halattır. Yukarı kaydırmak halatı salmaktır: buna boşlamak ya da laşka etmek denir. Kesik çizgi emrindir; ekip halatı oraya getirir.', task: () => `Halat ${pct(1 - L().mainSheet)} kasılı` }),
        kas('mainSheet', 0.25, { task: () => `Halat ${pct(1 - L().mainSheet)} kasılı`, do: 'Şimdi aşağı çek', why: 'Aşağı çekmek halatı germektir: buna kasmak denir. Çek, bırak, yine çek. Beyaz çizgi turuncu çizgiye varınca tamam.' }),
        { key: 'kart', rope: null, label: null, do: 'ANA İSKELE yazısına dokun', why: 'Şeridin adına dokununca o halatın kartı açılır: ne işe yarar, ne zaman kasılır, ne zaman boşlanır. Okuyunca Kapat. Seyirde de her halata böyle bakabilirsin.', enter: () => { say0 = G.ui.kartSayi; }, check: () => G.ui.kartSayi > say0 && !document.querySelector('#halatk.show'), hold: 0.2, task: () => 'Aşağıdaki şeridin adı', auto: () => { if (G.ui.kartSayi <= say0) G.ui.halatKarti('mainP'); else G.ui.kapat(); } },
        { key: 'drawer', label: null, rope: null, do: 'HALATLAR düğmesine dokun', why: 'Seyirde en çok kullanılan dört halat hep ekranda. Öbürleri bu düğmenin altında. Derslerde gerekince kendisi açılır.',
          enter: () => G.ui.setDrawer(false), check: () => G.ui.drawerOpen(), task: () => 'Sağdaki düğme', auto: () => G.ui.setDrawer(true) },
        { key: 'tiller', cam: ['tiller', 0.35, 0.5, 5.5], label: ['tiller', 'Yeke'], enter: () => { G.ui.setDrawer(false); rudL = rudR = false; t0 = 0; }, do: 'Dümeni sağa, sonra sola kaydır', why: 'Alttaki sürgü dümendir. Tekne yürürken sağa kaydırırsan sağa döner. Şu an bağlı olduğu için yalnız dümen oynar.',
          tick: () => { if (G.s.rudderCmd > 0.5) rudR = true; if (G.s.rudderCmd < -0.5) rudL = true; },
          check: () => rudL && rudR, task: () => (rudL || rudR ? 'Şimdi öbür yana' : 'Sürgüyü tut ve kaydır'),
          auto: (dt) => { t0 += dt; G.s.rudderCmd = t0 < 1.2 ? 0.9 : t0 < 2.4 ? -0.9 : 0; } },
        { info: true, cam: [null, 0.6, 0.2, 17], label: null, do: 'Takılırsan', why: 'Göster düğmesine dokun: o adımı ekip yapar, sen izlersin. Dersler düğmesinden istediğin derse geçer, eskisine dönersin.' },
      ] },

    { id: 'yonler', ad: 'Rüzgâr ve yönler', alt: 'Yelken nasıl çeker, tekne nereye gidebilir', grup: 'Sıfırdan', kur: { yer: 'seyir', twa: 90, wind: 11, oto: 'ana flok ince' },
      son: 'Orsa 45°, apaz 90°, geniş apaz 135°, pupa 180°. Rüzgârın tam geldiği yöne hiçbir yelkenli gidemez.',
      steps: [
        { info: true, cam: [null, 0.35, 0.22, 17], spot: 'dial', rope: null, label: null, do: 'Önce sor: rüzgâr nereden?', why: 'Yelkenlinin motoru rüzgârdır. Turuncu ok geldiği yönü gösterir. Gerçekte yüzünle hissedersin; dalgacıklar da o yönden gelir. Bu derste tekneyi ekip kullanıyor, sen izle.' },
        { info: true, fig: 'itme', do: 'Yelken nasıl çeker', why: 'Arabanın camından elini çıkar, biraz eğ: hava elini iter. Yelken de öyledir. İtiş hem yana hem ileridir. Yana olanı salma tutar, geriye ileri gitmek kalır.' },
        { info: true, cam: [null, 0.1, 0.3, 14], do: 'Rüzgârüstü, rüzgâraltı', why: 'Rüzgârın geldiği yan rüzgârüstü, gittiği yan rüzgâraltı. Yelkenler rüzgâraltına açılır, tekne o yana yatar. Ekip dengelemek için karşı yana oturur.' },
        soru('Rüzgâr sağdan geliyor. Yelkenler hangi yana açılır?', ['Sağa', 'Sola'], 1, 'Yelken rüzgârın gittiği yana açılır: rüzgâr sağdan geliyorsa sola.'),
        izle(90, { cam: [null, 0.25, 0.6, 19], do: 'Apaz: rüzgâr tam yandan', why: 'En rahat, çoğu zaman en hızlı seyir. Yelkenler yarı açık durur.' }),
        izle(45, { do: 'Orsa: rüzgâra doğru', why: 'Tekne rüzgâra yaklaşıyor. Ekip yelkenleri içeri çekiyor, tekne daha çok yatıyor. Rüzgâra bundan fazla yaklaşılamaz.' }),
        izle(27, { fig: ['yonler', 1], hold: 1, check: () => twa() < 33 && (G.s.luffMain > 0.35 || kn() < 3.4), do: 'Ölü bölge: rüzgârın gözü', why: 'Daha da yaklaştık. Yelkenler bayrak gibi çırpıyor, tekne yavaşlıyor. Bu yöne hiçbir yelkenli gidemez.', task: () => `Rüzgâr ${Math.round(twa())}° · ${kn().toFixed(1)} kn` }),
        izle(90, { hold: 1.5, check: () => Math.abs(twa() - 90) < 12 && kn() > 3, do: 'Rüzgârdan uzaklaş: yeniden yürüsün', why: 'Çare hep budur: pruvayı rüzgârdan uzağa çevir, yelkenler dolsun, tekne hızlansın.' }),
        izle(135, { do: 'Geniş apaz: rüzgâr arka omuzdan', why: 'Yelkenler dışarı açılıyor. Tekne dikleşti, rüzgâr azalmış gibi: çünkü onunla aynı yöne gidiyorsun.' }),
        izle(172, { fig: ['yonler', 178], do: 'Pupa: rüzgâr tam arkadan', why: 'Yelkenler sonuna kadar açık. Kolay görünür ama dikkat ister: rüzgâr öbür yana kaçarsa bumba birden karşıya savrulur.' }),
        { info: true, fig: 'zikzak', do: 'Rüzgârın geldiği yere nasıl gidilir?', why: 'Dümdüz gidilemez. 45 derecelik açılarla bir sağa bir sola, zikzak çizilir. Her dönüşe tramola denir; dersi ileride.' },
        soru('Hedef tam rüzgârın geldiği yönde. Ne yaparsın?', ['Dümdüz giderim', 'Zikzak çizerim', 'Rüzgârın dönmesini beklerim'], 1, 'Bir yana 45 derece, sonra öbür yana 45 derece: zikzakla her yere varılır.'),
        soru('Rüzgâr tam yandan geliyor. Bu seyrin adı ne?', ['Orsa', 'Apaz', 'Pupa'], 1, 'Yandan: apaz. Önden çapraz: orsa. Tam arkadan: pupa.'),
      ] },

    { id: 'halatmantik', ad: 'Halatlar nasıl çalışır', alt: 'Kasmak, boşlamak, laçka, kilit, vinç', grup: 'Sıfırdan', kur: { yer: 'bagli', wind: 9, lines: { mainSheet: 0.25, vang: 0.6 } },
      son: 'Çekilen halat gerilir, karşısındaki laçka olur. Kilitli halatın sırası gelmemiştir. Yük vinçle alınır. Gerisi alıştırma.',
      steps: [
        { info: true, cam: [null, 0.5, 0.35, 11], rope: null, label: null, do: 'Şerit bir emirdir', why: 'Şeridi kaydırınca kesik çizgi oraya gider: emir verildi. Biri kalkar, halata yürür, sonra halat o çizgiye gelir. Başında kimse yoksa şeritte "gidiyor" yazar.' },
        { info: true, fig: 'karsi', do: 'Halat yalnız çeker, itmez', why: 'Bir halatla bir şeyi kendine çekersin ama itemezsin. İki yana da oynayacak bir parça için iki halat gerekir: biri sağa, biri sola. Teknede böyle birkaç çift var.' },
        kas('mainP', 0.02, { cam: ['sheetBoom', 0.12, 0.5, 6.5], rope: ['mainP', 'mainS'], label: ['anaP', 'İskele ana ıskota'], do: 'İskele ana ıskotayı kas', why: 'Bumba iskeleye geliyor. Yandaki sancak şeridine bak: dalgalı ve soluk oldu. Ekip onu bıraktı, boş sarkıyor. Buna laçka denir.', check: () => L().mainP <= 0.06 && L().mainS >= 0.85, hold: 0.8, task: () => (L().mainS >= 0.85 ? 'Sancaktaki laçka oldu' : 'Sonuna kadar kas') }),
        kas('mainS', 0.02, { label: ['anaS', 'Sancak ana ıskota'], do: 'Şimdi sancaktakini kas', why: 'Roller değişti: bumba sancağa geliyor, bu kez iskeledeki laçka oldu. Biri gelirken öbürü salınmak zorunda.', check: () => L().mainS <= 0.06 && L().mainP >= 0.85, hold: 0.8, task: () => (L().mainP >= 0.85 ? 'İskeledeki laçka oldu' : 'Sonuna kadar kas') }),
        soru('Neden ikisi birden gergin kalmıyor?', ['Halatın boyu yetmediği için', 'Aynı parçayı ters yöne çektikleri için'], 1, 'İkisi de çekse bumba kıpırdamaz, halat boşuna zorlanır. Biri çekilirken öbürü bırakılır.'),
        { key: 'jibS', dir: 1, goal: 0.4, cam: ['jibMid', 2.3, 0.15, 11], rope: ['jibS'], label: ['jibMid', 'Flok: sarılı'], do: 'Sancak flok ıskotasını kasmayı dene', why: 'Gelmeyecek. Flok hâlâ sarılı, çekilecek yelken yok. Şeridin üstünde kilit var, altta nedeni yazıyor: sırası gelmedi.', check: () => !!G.s.engel && G.s.engel.key === 'jibS', hold: 1.6, task: () => (G.s.engel && G.s.engel.key === 'jibS' ? 'Gelmiyor: önce sarma halatı' : 'Şeridi aşağı çek'), auto: (dt) => { pullTo('jibS', 0.4, dt); } },
        laska('furl', 0.5, { label: ['furlDrum', 'Sarma halatı'], do: 'Önce sarma halatını boşla', why: 'Flok yarıya açılsın. Halatların bir sırası var: kilitli bir halata dokunursan, önce el atman gereken halat ekranda parlar.', task: () => `Flok ${pct(1 - L().furl)} açık` }),
        kas('jibS', 0.6, { label: ['jibClew', 'Sancak flok ıskotası'], do: 'Şimdi flok ıskotası geliyor', why: 'Yelken açıldı, kilit kalktı. Aynı halat, doğru sırada.' }),
        { info: true, cam: ['clutch', 0.2, 0.7, 4.5], label: ['clutch', 'Halat kilitleri'], do: 'Halat kilitleri', why: 'Bu mandallar halatı çekildiği yerde tutar, kimsenin elinde durması gerekmez. Boşlamak için önce mandal açılır.' },
        { info: true, cam: ['winch', 0.5, 0.45, 4.5], label: ['winch', 'Vinç'], do: 'Vinç: yükü o alır', why: 'Rüzgârla dolan yelken halatı yüzlerce kiloyla çeker, elle gelmez. Halat vince birkaç tur sarılır, kol çevrilir: yavaş ama güçlü. Yüklü halatın şeridi turuncu çerçevelidir.' },
        soru('Şeridin üstünde kilit var. Ne yaparsın?', ['Daha sert çekerim', 'Önce parlayan halatla ilgilenirim'], 1, 'Kilitli halatın sırası gelmemiştir. Parlayan halatı ayarla, kilit kendiliğinden kalkar.'),
        soru('Emir verdin, halat hemen kıpırdamadı. Neden?', ['Biri oraya yürüyor', 'Oyun takıldı'], 0, 'Halatın başına bir insan gidiyor, kilidi açıyor. Birkaç saniye sürer: manevrayı bunu hesaba katarak başlat.'),
      ] },

    { id: 'mandar', ad: 'Mandar: ana yelkeni aç', alt: 'Mandar, ana ıskota, pupa palangası, balançina', grup: 'Yelken açmak', kur: { yer: 'bagli', wind: 11, lines: { mainSheet: 0.25, vang: 0.6, balanc: 1 } },
      son: 'Ana yelken açıldı. Çırpıyor, çünkü tekne rüzgâra bakıyor ve ıskota boş: şamandırada yelken böyle durmalı.',
      steps: [
        { info: true, fig: ['donanim', 'halyard'], cam: ['mast', 0.9, 0.1, 13], rope: ['halyard'], label: ['halyardDeck', 'Mandar'], do: 'Mandar: yelkeni direğe çeker', why: 'Yelkenin tepesinden çıkar, direğin ucundaki makaradan döner, güverteye iner. Aşağıdan çektikçe yelken yukarı çıkar. Yelken açmaya yelken basmak denir.' },
        { info: true, kart: 'halyard', do: 'Mandarın kartı', why: '' },
        laska('mainSheet', 0.95, { cam: ['sheetBoom', 0.5, 0.35, 7], label: ['sheetBoom', 'Ana ıskota'], do: 'Hazırlık 1: ana ıskotayı boşla', why: 'Bumba serbest sallansın. Kasılıysa yelken yükselirken rüzgârla dolar, mandar ağırlaşır.' }),
        laska('vang', 0, { cam: ['vangBoom', 1.0, 0.22, 4.5], label: ['vangBoom', 'Pupa palangası'], do: 'Hazırlık 2: pupa palangasını boşla', why: 'Bu halat bumbayı aşağı çeker. Kasılı kalırsa mandar son karışı çıkaramaz.' }),
        { info: true, fig: ['donanim', 'balanc'], cam: ['mast', 0.8, 0.12, 14], rope: ['balanc'], label: ['balanc', 'Balançina'], do: 'Balançina şimdi bumbayı taşıyor', why: 'Yelken inikken bumbayı havada bu halat tutar, yoksa havuzluğa düşerdi. Yelken açılınca işi biter: birazdan boşlayacağız.' },
        kas('halyard', 0.5, { cam: ['mast', 0.9, 0.1, 13], label: ['head', 'Mandar'], do: 'Mandarı çek: yelken yarıya', why: 'Direkteki kişi kulaç kulaç çeker, ötekisi boşunu alır. Yelken direğe tırmanıyor.', task: () => `Yelken ${pct(L().halyard)}` }),
        kas('halyard', 1, { do: 'Devam et: tepeye kadar', why: 'Son karışlar ağırdır, vinçle gelir. Yelkenin ön kenarı gerilene kadar: gevşek kalırsa kırışır, tekne rüzgâra iyi yaklaşamaz.', check: () => L().halyard >= 0.985, task: () => `Yelken ${pct(L().halyard)}` }),
        laska('balanc', 0, { cam: ['mast', 0.8, 0.12, 14], label: ['balanc', 'Balançina'], do: 'Balançinayı boşla', why: 'Bumbayı artık yelkenin kendisi taşıyor. Balançina gergin kalırsa yelkenin arka kenarı kapanmaz, güç kaçar.', check: () => L().balanc <= 0.06 }),
        soru('Yelken basmadan önce ne boşlanır?', ['Ana ıskota ve pupa palangası', 'Balançina', 'Hiçbiri'], 0, 'İkisi de bumbayı aşağıda tutar. Kasılıyken yelken yukarı gelmez. Balançina en sonda, yelken tepeye çıkınca boşlanır.'),
      ] },

    { id: 'sarma', ad: 'Sarma halatı: floku aç', alt: 'Sarma halatı', grup: 'Yelken açmak', kur: { yer: 'bagliAna', wind: 11 },
      son: 'İki yelken de hazır. Flok ıskotaları boş olduğu için çırpıyor: sırada onlar var.',
      steps: [
        { info: true, fig: ['donanim', 'furl'], cam: ['furlDrum', 2.5, 0.25, 4.5], rope: ['furl'], label: ['furlDrum', 'Sarma tamburu'], do: 'Flok öndeki tele sarılı durur', why: 'Direği öne bağlayan tele baş ıstralya denir. Dibindeki makarada sarma halatı dolanır: halat boşalınca flok açılır, çekilince geri sarılır.' },
        { info: true, kart: 'furl', do: 'Sarma halatının kartı', why: '' },
        laska('furl', 0.5, { cam: ['jibMid', 2.25, 0.12, 10], label: ['furlDrum', 'Sarma halatı'], do: 'Sarma halatını boşla: flok yarıya', why: 'Floku rüzgâr kendisi açar. Halat elden kontrollü salınır: birden bırakılırsa yelken şiddetle açılır.', task: () => `Flok ${pct(1 - L().furl)} açık` }),
        laska('furl', 0, { do: 'Tam aç', why: 'Flok ıskotaları boş, yelken bayrak gibi çırpıyor. Denizde buna yapraklamak denir. Şimdilik böyle kalsın.', check: () => L().furl <= 0.04, task: () => `Flok ${pct(1 - L().furl)} açık` }),
        kas('furl', 0.5, { do: 'Geri sar: halatı çek, yarıya', why: 'Sert havada floku böyle küçültürsün. Flok boşken kolay sarılır; doluyken halat çok ağırdır.', task: () => `Flok ${pct(1 - L().furl)} açık` }),
        laska('furl', 0, { do: 'Yeniden tam aç', why: 'Ayrılırken flokun tamamına ihtiyacın olacak.', check: () => L().furl <= 0.04, task: () => `Flok ${pct(1 - L().furl)} açık` }),
      ] },

    { id: 'ayrilis', ad: 'Flok ıskotaları ve ayrılış', alt: 'İskele ve sancak flok ıskotası, baş halatı', grup: 'Yelken açmak', kur: { yer: 'bagliYelken', wind: 11, lines: { jibP: 1, jibS: 1, mainSheet: 0.95, vang: 0.2 } },
      son: 'Şamandıradan yelkenle ayrıldın. Dümeni şimdilik mürettebat tutuyor: sıradaki ders dümen.',
      // bk: faça yapılacak (o an rüzgârüstünde kalan) flok ıskotası, ot: öbürü. Şamandıradaki tekne salındığı için yan, adıma girerken seçilir.
      steps: [
        { info: true, fig: 'flok2', cam: ['jibMid', 2.6, 0.3, 12], rope: ['jibP', 'jibS'], label: ['jibClew', 'Flok ıskotaları'], do: 'Flokun iki ıskotası var', why: 'Yelkenin alt köşesinden çıkarlar: kırmızı izli iskeleye, yeşil izli sancağa gider. Yelken hangi yana açıksa o yandaki çalışır, öbürü laçka durur.' },
        { info: true, do: 'Sorun: tekne rüzgâra bakıyor', why: 'Bu durumda yürüyemez, ölü bölgede. Önce pruvayı çevirmek gerek. Floku rüzgârın geldiği yanda kasarsan rüzgâr ters yüzüne vurur ve pruvayı öbür yana iter. Buna faça denir.' },
        kas(() => bk, 0.04, { enter: () => { bk = G.s.twa <= 0 ? 'jibP' : 'jibS'; ot = bk === 'jibP' ? 'jibS' : 'jibP'; wrongT = 0; }, rope: () => [bk],
          // flok faça olana kadar rüzgâr seçilen yanda kalsın: şamandırada salınan tekne, rüzgâr dönerse öbür yana geçmesin
          tick: (dt) => { const sv = G.s; if (sv.moored && L()[bk] > 0.1 && bkSide() * sv.twa < 6 * DEG) { sv.psi -= (bkSide() * 7 * DEG - sv.twa) * Math.min(1, dt * 1.5); sv.om *= 0.9; } }, label: () => ['jibClew', YAN2[bk] + ' flok ıskotası'],
          do: () => `${YAN2[bk]} flok ıskotasını kas: sonuna kadar`, why: () => `Rüzgâr şu an biraz ${DEN[bk]} geliyor. Flok ${DE[bk]} gerilir ve ters dolar; pruva yavaşça ${YE[ot]} düşmeye başlar. Yarım kasılırsa flok yalnız yapraklar.` }),
        { do: () => `Bekle: pruva ${YE[ot]} düşüyor`, why: () => `Kadrandaki turuncu ok ${YE[bk]} kayıyor. Tekne hâlâ şamandıraya bağlı.`, spot: 'dial', rope: () => [bk],
          check: () => bkSide() * G.s.twa / DEG > 9, hold: 0.3, task: () => { const v = Math.round(bkSide() * G.s.twa / DEG); return v >= 0 ? `Rüzgâr ${v}° ${DE[bk]} · 10° olunca hazır` : `Rüzgâr ${-v}° öbür yanda: pruva ters düşüyor`; }, fail: (dt) => wrongSide(dt) },
        { key: 'action', cam: ['bowCleat', 2.65, 0.3, 6.5], rope: ['moor'], label: ['bowCleat', 'Baş halatı'], do: 'Baş halatını mola et', why: 'Mola etmek, bağlı halatı çözüp bırakmaktır. Bu halat tekneyi şamandıraya bağlıyor. Soldaki turuncu düğmeye dokun: bırakınca serbestsin.', check: () => !G.s.moored, task: () => 'Düğmeye dokun', auto: () => { G.castOff(); } },
        { cam: ['jibMid', 2.6, 0.3, 12], rope: () => [bk], label: ['jibClew', 'Flok faça'], bekler: 26, do: 'Bekle: pruva 50° düşsün', why: 'Faça flok tekneyi döndürmeye devam ediyor. Erken bırakırsan pruva rüzgâra geri döner.', spot: 'dial', check: () => twa() >= 48, hold: 0.2, task: () => `${Math.round(twa())}° · 50° olunca sıra sende` },
        laska(() => bk, 1, { pilot: 60, cam: ['jibMid', 2.6, 0.3, 12], label: () => ['jibClew', YAN2[bk] + ' flok ıskotası'], do: () => `${YAN2[bk]} ıskotayı boşla`, why: () => `Faça bitti. Flok rüzgâraltına, ${YE[ot]} geçsin.`, check: () => L()[bk] >= 0.9 }),
        trimJib({ key: () => ot, dir: () => dirTo(ot, G.s.jibIdeal, 0.06), label: () => ['jibClew', YAN2[ot] + ' flok ıskotası'], check: () => G.s.luffJib < 0.4 && Math.abs(L()[ot] - G.s.jibIdeal) < 0.09, auto: (dt) => { pullTo(ot, G.s.jibIdeal, dt); },
          show: '', do: () => `${YAN2[ot]} flok ıskotasını kas`, why: 'Çırpma bitene kadar, turuncu çizgiye. Flok doldu: tekne yürümeye başlıyor.' }),
        trimMain({ show: '', cam: ['sheetBoom', 0.45, 0.5, 7.5, -1], label: ['sheetBoom', 'Ana ıskota'], do: 'Ana ıskotayı kas', why: 'Ana yelken de dolsun. Turuncu çizgi o anki en iyi yeri gösterir.', check: () => mainOK() && Math.abs(twa()) > 34 && kn() > 1.5 }),
      ] },

    { id: 'dumen', ad: 'Dümen: orsa ve boca', alt: 'Dümen', grup: 'Seyir', kur: { yer: 'seyir', twa: 90, wind: 11, oto: 'ana flok ince' },
      son: 'Rüzgâra dönmek orsa, rüzgârdan kaçmak boca. Bundan sonraki derslerde dümeni mürettebat tutar, sen her seferinde tek halatla ilgilenirsin.',
      steps: [
        { info: true, fig: 'dumen', cam: null, do: 'Dümen sende, yelkenler ekipte', why: 'Sürgüyü sağa kaydırırsan tekne sağa döner. Dönüş hemen başlamaz ve bırakınca hemen durmaz: azar azar ver, erken bırak.' },
        { info: true, fig: ['yonler', 90], cam: null, spot: 'dial', do: 'Kadrana göre gidilir', why: 'Yelkenlide yön, rüzgâra göre söylenir. Şu an 90°: rüzgâr tam yandan, apaz. Rüzgâra doğru dönmek orsa, rüzgârdan uzaklaşmak boca.' },
        steer(45, 7, { do: 'Orsa et: rüzgâra dön, 45°', why: 'Sürgüyü okun gösterdiği yana kaydır ve kadranı izle. Tekne rüzgâra döndükçe mürettebat yelkenleri kasar.' }),
        steer(22, 6, { hold: 0.5, check: () => twa() < 28, do: 'Daha da orsa: rüzgârın gözüne gir', why: '30°\'nin altında yelkenler yapraklar, tekne yavaşlar. Hiçbir yelkenli rüzgâra karşı gidemez: burası ölü bölge.', task: () => `Rüzgâr ${Math.round(twa())}° · ${kn().toFixed(1)} kn` }),
        steer(45, 8, { hold: 2, check: () => Math.abs(twa() - 45) <= 8 && kn() > 2.5, do: 'Boca et: 45°\'ye geri dön', why: 'Yelkenler dolar, tekne yeniden hızlanır. Orsa seyri budur: rüzgâra gidilebilen en yakın açı.', task: () => `Rüzgâr ${Math.round(twa())}° · ${kn().toFixed(1)} kn` }),
        steer(90, 9, { do: 'Boca et: apaz, 90°', why: 'Rüzgâr tam yandan. Mürettebat ıskotaları laşka ediyor. En rahat, en hızlı seyir.' }),
        steer(135, 10, { do: 'Daha boca: geniş apaz, 135°', why: 'Rüzgâr arka omuzluktan. Tekne dikleşir, rüzgâr hafiflemiş gibi gelir: onunla birlikte gidiyorsun.' }),
        steer(90, 9, { hold: 2, do: 'Orsa et: apaza dön, 90°', why: 'Son bir kez: rüzgâra dönmek orsa, rüzgârdan kaçmak boca.' }),
      ] },

    { id: 'anaiskota', ad: 'Ana ıskota', alt: 'Ana ıskota', grup: 'Seyir', kur: { yer: 'seyir', twa: 90, wind: 11, oto: 'flok ince' }, show: 'trim',
      son: 'Kural tek: çırpana kadar boşla, çırpma bitene kadar kas. Rota değiştikçe ıskota da değişir.',
      steps: [
        { info: true, fig: ['donanim', 'mainSheet'], cam: ['sheetBoom', 0.45, 0.5, 7.5, -1], rope: ['mainSheet'], label: ['sheetBoom', 'Ana ıskota'], do: 'Ana ıskota: teknenin gaz pedalı', why: 'Bumbayı tutar, yelkenin açısını ayarlar. İki tanedir: biri iskeleye, biri sancağa iner. Yelken hangi yandaysa onu o yandaki tutar; öbürü laçka sarkar. Yanan şerit tutandır.' },
        { info: true, fig: ['uc', ''], do: 'Üç durum var', why: 'Yelken çok boşsa çırpar, çekmez. Çok kasılıysa tekneyi yana yatırır, ileri az iter. Doğrusu tam arasıdır: çırpmanın bittiği yer.' },
        { info: true, kart: 'mainP', do: 'Ana ıskotanın kartı', why: '' },
        laska('mainSheet', 0.95, { fig: ['uc', 'bos'], do: 'Boşla: yelken çırpsın', why: 'Bumba dışarı açılır. Yelkenin ön kenarı önce titrer, sonra hepsi çırpar: güç gitti, tekne yavaşlıyor.', check: () => G.s.luffMain > 0.6, hold: 0.8, task: () => (G.s.luffMain > 0.6 ? 'Çırpıyor' : 'Devam et') + ` · ${kn().toFixed(1)} kn` }),
        trimMain({ fig: ['uc', 'dogru'], do: 'Kas: çırpma bitsin', why: 'Yelken dolduğu an doğru yerdesin. Şeritteki turuncu çizgi orayı gösterir; soldaki ANA yazısı "iyi" olur. Hıza bak: arttı.' }),
        kas('mainSheet', () => Math.max(0.05, G.s.sheetIdeal - 0.24), { fig: ['uc', 'fazla'], do: 'Şimdi bilerek fazla kas', why: 'En sık yapılan hata. Yelken dolu görünür ama tekneyi yana iter: yatma artar, hız düşer.', check: () => L().mainSheet < G.s.sheetIdeal - 0.17, hold: 1, task: () => `${kn().toFixed(1)} kn · yatma ${heel()}°` }),
        trimMain({ fig: ['uc', 'dogru'], do: 'Turuncu çizgiye kadar boşla', why: 'Kural: kuşkudaysan boşla. Çırpmanın başladığı sınırı bul, oradan bir tutam kas.' }),
        trimMain({ pilot: 135, cam: ['sheetBoom', 0.3, 0.55, 10, -1], do: 'Tekne rüzgârdan uzaklaşıyor: boşla', why: 'Rüzgâr arkaya geçtikçe bumba açılır. Turuncu çizgi kayıyor: onu izle.', check: () => Math.abs(twa() - 135) < 10 && mainOK(), hold: 2 }),
        trimMain({ pilot: 45, cam: ['sheetBoom', 0.45, 0.5, 7.5, -1], do: 'Tekne rüzgâra dönüyor: kas', why: 'Orsada bumba neredeyse ortadadır. Yük arttıkça halat ağırlaşır, vinçle ağır ağır gelir.', check: () => Math.abs(twa() - 45) < 8 && mainOK(), hold: 2 }),
      ] },

    { id: 'ikiana', ad: 'İki ana ıskota: iskele ve sancak', alt: 'İskele ana ıskota, sancak ana ıskota', grup: 'Seyir', kur: { yer: 'seyir', twa: 60, wind: 11, oto: 'flok ince' },
      son: 'Yelken hangi yandaysa o yandaki ıskota çalışır, karşıdaki laçka durur. Flokta da aynıdır: ikisi hep birlikte taraf değiştirir.',
      // wa: yelkenin yanındaki (çalışan), za: karşıdaki (rüzgârüstündeki, laçka) ıskota; derse girerken seçilir
      steps: [
        { info: true, fig: 'karsi', cam: ['sheetBoom', 0.12, 0.5, 6.5], rope: ['mainP', 'mainS'], label: ['sheetBoom', 'İki ana ıskota'], enter: () => { wa = G.s.boom > 0 ? 'mainS' : 'mainP'; za = wa === 'mainP' ? 'mainS' : 'mainP'; G.s.autoMain = false; }, do: 'Bumbaya iki ıskota bağlı', why: () => `Biri iskeleye, biri sancağa iner. Yelken şu an ${YAN[wa]} yanda: onu ${YAN[wa]} ıskota tutuyor. ${YAN2[za]} ıskota laçka. Flokta da kural aynı.` },
        laska(() => wa, 0.8, { rope: () => [wa], label: () => [wa === 'mainP' ? 'anaP' : 'anaS', YAN2[wa] + ' ana ıskota'], do: () => `${YAN2[wa]} ana ıskotayı boşla`, why: 'Yelkeni tutan oydu: bumba açıldı, yelken çırpıyor. Sağanakta tekne çok yatarsa ilk yapılacak budur.', check: () => L()[wa] >= 0.76 && G.s.luffMain > 0.5 }),
        trimMain({ do: 'Yeniden kas: turuncu çizgiye', why: () => `Bumba içeri geldi, yelken doldu. Seyirde işin hepsi bu halatta: ${YAN[wa]} ana ıskota.`, cam: ['sheetBoom', 0.45, 0.5, 7.5, -1], label: ['sheetBoom', 'Ana ıskota'] }),
        kas(() => za, 0, { rope: () => [za, wa], label: () => [za === 'mainP' ? 'anaP' : 'anaS', YAN2[za] + ' ana ıskota'], cam: ['sheetBoom', 0.12, 0.5, 6.5], do: () => `Şimdi karşıdakini, ${YAN[za]} ana ıskotayı kas`, why: () => `Ekip ${YAN[wa]} ıskotayı bıraktı. Bumba ortayı geçip rüzgârüstüne geliyor: yelken ters dolar. Hıza bak: tekne yol kaybeder, pruvası döner.`, check: () => G.s.anaFaca && L()[wa] >= 0.8, hold: 2.5, task: () => `${YAN2[wa]}: ` + (L()[wa] >= 0.8 ? 'laçka' : 'gergin') + ` · bumba ${Math.round(Math.abs(G.s.boom) / DEG)}° · ${kn().toFixed(1)} kn` }),
        laska(() => za, 0.98, { rope: () => [za], label: () => [za === 'mainP' ? 'anaP' : 'anaS', YAN2[za] + ' ana ıskota'], do: () => `${YAN2[za]} ana ıskotayı boşla: sonuna kadar`, why: 'Yelken rüzgârla kendi yanına döner. Karşıdaki ıskota seyirde hep böyle boş durmalı.', check: () => L()[za] >= 0.94 && !G.s.anaFaca }),
        trimMain({ do: 'Yelkenin yanındakini kas: turuncu çizgiye', why: () => `Yelkeni yine ${YAN[wa]} ıskota tutuyor. Tekne yeniden yol alır.`, cam: ['sheetBoom', 0.45, 0.5, 7.5, -1], label: ['sheetBoom', 'Ana ıskota'] }),
        soru('Yelken iskele yanda açık. Onu hangi ıskota tutuyor?', ['İskele', 'Sancak'], 0, 'Yelken hangi yandaysa o yandaki ıskota çalışır. Karşıdaki laçka durur.'),
        soru('Tramola attın, yelkenler sancağa geçti. Hangileri çalışır?', ['Ana iskele, flok sancak', 'İkisi de sancak'], 1, 'Ana da flok da aynı yandadır: iki sancak ıskotası çalışır, iki iskele ıskotası laçka durur.'),
      ] },

    { id: 'floktrim', ad: 'Flok ıskotası: trim', alt: 'Çalışan flok ıskotası', grup: 'Seyir', kur: { yer: 'seyir', twa: 90, wind: 11, oto: 'ana ince' }, show: 'trim',
      son: 'Flok da aynı kuralla ayarlanır: çırpana kadar boşla, bitene kadar kas. Önce flok, sonra ana yelken: flokun arkasından çıkan hava ana yelkene gelir.',
      steps: [
        { info: true, fig: 'flok2', cam: ['jibMid', 2.3, 0.15, 10, 1], rope: () => [lee()], label: () => ['jibClew', YAN2[lee()] + ' flok ıskotası'], do: () => `Çalışan ıskota: ${YAN[lee()]}`, why: () => `Flok şu an ${YAN[lee()]} yana açık, onu ${YAN[lee()]} ıskota tutuyor. Öbürünü gerersen flok ters dolar ve bu ıskota laçka olur: seyirde ona dokunulmaz.` },
        { info: true, kart: 'jibP', do: 'Flok ıskotasının kartı', why: '' },
        laska(lee, 0.9, { do: () => `${YAN2[lee()]} flok ıskotasını boşla`, why: 'Flok çırpsın. Önce ön kenarı titrer, sonra bütün yelken çırpar.', check: () => G.s.luffJib > 0.6, hold: 0.8, task: () => (G.s.luffJib > 0.6 ? 'Çırpıyor' : 'Devam et') + ` · ${kn().toFixed(1)} kn` }),
        trimJib({ do: 'Kas: çırpma bitsin', why: 'Turuncu çizgiye kadar. Soldaki FLOK yazısı "iyi" olur.' }),
        kas(lee, () => Math.max(0, G.s.jibIdeal - 0.24), { do: 'Fazla kas', why: 'Fazla kasılı flok ana yelkenin arkasına hava basar: ana yelkenin ön kenarı ters dolar, tekne yavaşlar.', check: () => L()[lee()] < G.s.jibIdeal - 0.15, hold: 1, task: () => `${kn().toFixed(1)} kn` }),
        trimJib({ do: 'Turuncu çizgiye kadar boşla', why: 'Flokun ön kenarında küçük ipler var: kurdele. Ayar doğruyken iki yüzdekiler de düz akar.' }),
        trimJib({ pilot: 45, do: 'Tekne rüzgâra dönüyor: floku kas', why: 'Orsada flok neredeyse sonuna kadar kasılır. Halat ağır: ekip vinç kolunu çeviriyor.', check: () => Math.abs(twa() - 45) < 8 && jibOK(), hold: 2 }),
      ] },

    { id: 'tramola', ad: 'Tramola', alt: 'Dümen, iki flok ıskotası', grup: 'Seyir', kur: { yer: 'seyir', twa: 45, wind: 11, oto: 'ana ince' },
      son: 'Tramola: dümen, eski ıskota, yeni ıskota. Rüzgâra karşı bir yere böyle zikzak çizerek gidilir.',
      steps: [
        { info: true, fig: 'zikzak', cam: null, do: 'Tramola: zikzağın dönüş noktası', why: 'Rüzgâra doğru giderken yön, pruva rüzgârın içinden geçirilerek değiştirilir. Tekne ölü bölgeden hızıyla geçer: bu yüzden tramolaya hızlı girilir.' },
        { info: true, fig: ['donus', 'tramola'], cam: null, do: 'Üç iş var', why: 'Bir: dümeni rüzgâra kır. İki: flok ters dolunca eski ıskotayı bırak. Üç: öbür yandaki ıskotayı kas. Ana yelken kendisi geçer.' },
        ...[0, 1].flatMap((n) => [
          { helm: true, key: 'tiller', cam: null, tdir: () => Math.sign(G.s.twa), do: n ? 'Bir tramola daha: dümeni rüzgâra kır' : 'Dümeni rüzgâra kır ve tut', why: n ? 'Aynı sıra: dümen, eski ıskota, yeni ıskota.' : 'Sürgüyü okun yönünde sonuna kadar kaydır. Pruva rüzgârdan geçene kadar bırakma.',
            enter: () => { tacked = false; t0 = side(); }, check: () => tacked || (side() !== t0 && twa() > 25), hold: 0.1, task: () => `Rüzgâr ${Math.round(twa())}°`,
            onTack: () => { G.pilot = { twa: 50, side: -t0 }; }, auto: () => { G.s.rudderCmd = t0; }, label: null },
          laska(() => (side() > 0 ? 'jibS' : 'jibP'), 1, { cam: ['jibMid', 2.5, 0.25, 11], pilot: 50, label: () => ['jibClew', 'Flok: eski ıskota ' + YAN[side() > 0 ? 'jibS' : 'jibP']], do: () => `Eski ıskotayı bırak: ${YAN[side() > 0 ? 'jibS' : 'jibP']}`, why: 'Flok ters doldu, pruvayı itti: dönüşe yardım etti. Şimdi bırak, yeni yana geçsin.', check: () => L()[side() > 0 ? 'jibS' : 'jibP'] >= 0.9 }),
          trimJib({ show: '', pilot: 50, label: () => ['jibClew', 'Flok: yeni ıskota ' + YAN[lee()]], do: () => `Yeni ıskotayı kas: ${YAN[lee()]}`, why: 'Yelken dolmadan hızlı al: boşken hafiftir, dolunca ağırlaşır.', hold: 1 }),
          { pilot: 45, cam: null, label: null, do: 'Bekle: tekne hızlansın', why: 'Tramolada tekne yol kaybeder. Yeniden hızlanmadan ikinci tramolaya girilmez.', check: () => kn() > 3.4 && Math.abs(twa() - 45) < 9, hold: 1.5, task: () => `${kn().toFixed(1)} kn` },
        ]),
      ] },

    { id: 'kavanca', ad: 'Kavança', alt: 'Dümen, ana ıskota', grup: 'Seyir', kur: { yer: 'seyir', twa: 150, wind: 11, oto: 'flok ince' },
      son: 'Kavançada önce ıskota alınır, sonra dönülür, bumba geçince ıskota bırakılır. Sert havada kavança yerine tramola atmak daha güvenlidir.',
      steps: [
        { info: true, fig: ['donus', 'kavanca'], cam: null, do: 'Kavança: kıçı rüzgârdan geçirmek', why: 'Rüzgâr arkadan gelirken yön böyle değişir. Bumba bir yandan öbür yana geçer. Iskota boşken yapılırsa bütün hızıyla savrulur: en tehlikeli an budur. Bu yüzden önce ortalanır.' },
        kas('mainSheet', 0.38, { cam: ['sheetBoom', 0.3, 0.55, 10, -1], label: ['sheetBoom', 'Ana ıskota'], do: 'Ana ıskotayı ortaya al', why: 'Bumba ortaya yaklaşsın: geçeceği yol kısalır, darbe küçülür. Halat ağır: kısa kısa çek.', check: () => L().mainSheet <= 0.42, enter: () => { G.s.autoMain = false; } }),
        { helm: true, key: 'tiller', cam: [null, 0.2, 0.4, 15], tdir: () => -Math.sign(G.s.twa), do: 'Dümeni rüzgârdan kaçır ve tut', why: 'Sürgüyü okun yönünde kaydır. Kıç rüzgârdan geçecek; bumba geçene kadar bırakma.',
          enter: () => { gybed = null; t0 = side(); }, check: () => gybed !== null, hold: 0.1, task: () => `Rüzgâr ${Math.round(twa())}°`,
          label: null, onGybe: () => { G.pilot = { twa: 150, side: -t0 }; }, auto: () => { G.s.rudderCmd = -t0; },
          done: () => { if (gybed >= 0.75) G.say('Bumba sert geçti: ıskota yeterince alınmamıştı.', 'warn', 3.5); } },
        trimMain({ cam: ['sheetBoom', 0.3, 0.55, 10, -1], label: ['sheetBoom', 'Ana ıskota'], do: 'Bumba geçti: ıskotayı hemen boşla', why: 'Yelken yeni yanda açılsın: turuncu çizgiye kadar.' }),
      ] },

    { id: 'ayibacagi', ad: 'Pupa ve ayı bacağı', alt: 'İki flok ıskotası, gönder, bumba önleyici', grup: 'Seyir', kur: { yer: 'seyir', twa: 178, wind: 11, oto: 'ana ince' },
      son: 'Ayı bacağı: ana yelken bir yanda, flok öbür yanda. Flok sönerse boca et, bumba kıpırdarsa orsa et; rüzgârı kıçta tut.',
      // fl: rüzgâraltındaki (söndüğü yandaki), fw: rüzgârüstündeki flok ıskotası
      steps: [
        { info: true, cam: [null, 2.75, 0.18, 15], rope: null, label: ['jibMid', 'Sönük flok'], enter: () => { fl = G.s.boom > 0 ? 'jibS' : 'jibP'; fw = fl === 'jibS' ? 'jibP' : 'jibS'; G.s.autoJib = false; G.s.ayi = false; G.s.gonder = 0; }, do: 'Pupa: rüzgâr tam kıçtan', why: 'Ana yelken arkadan gelen rüzgârı keser, aynı yandaki flok onun gölgesinde söner. Floku öbür yana alacağız.' },
        laska(() => fl, 1, { rope: () => [fl], label: () => ['jibClew', YAN2[fl] + ' flok ıskotası'], do: () => `${YAN2[fl]} flok ıskotasını boşla: sonuna kadar`, why: 'Flokun şu an durduğu yandaki ıskota. Kasılı kalırsa flok karşıya geçemez.', check: () => L()[fl] >= 0.93 }),
        kas(() => fw, 0, { rope: () => [fw], label: () => ['jibClew', YAN2[fw] + ' flok ıskotası'], do: () => `${YAN2[fw]} flok ıskotasını kas`, why: 'Flokun arka köşesi direğin önünden öbür yana geçer, yelken rüzgârla dolar. Yalnız flok kavança attı, ana yelken yerinde.', check: () => G.s.jib * (fw === 'jibS' ? 1 : -1) > 0.16 && G.s.jibCamber * G.s.jib > 0, hold: 0.5, task: () => (G.s.jib * (fw === 'jibS' ? 1 : -1) > 0 ? 'Flok geçti, doluyor' : 'Çek: flok geçsin') }),
        laska(() => fw, 0.62, { rope: () => [fw], do: 'Flok doldu: ıskotayı yavaşça boşla', why: 'Flok yana doğru açılsın. Ana yelken bir yanda, flok öbür yanda: tekne iki kanadını açtı.', check: () => Math.abs(G.s.jib) > 60 * DEG && G.s.kelebek, task: () => `Flok ${Math.round(Math.abs(G.s.jib) / DEG)}° açık` }),
        { key: 'action', cam: [null, 0.15, 0.22, 16], rope: null, label: null, do: 'Gönderi tak', why: 'Gönder bir ucu direkte, öbür ucu flokun yakasında duran çubuktur: dalgada flok sönmez, geniş açı kaldırır. Soldaki turuncu düğmeye dokun.', enter: () => { G.aksiyon = { ad: 'Gönderi tak', f: () => G.gonderTak() }; }, exit: () => { G.aksiyon = null; }, check: () => G.s.gonder !== 0, hold: 0.4, task: () => 'Düğmeye dokun', auto: () => { G.gonderTak(); } },
        steer(177, 9, { cam: null, label: null, hold: 9, do: 'Dümen sende: rüzgârı kıçta tut', why: 'Flok sönmeye başlarsa boca et. Bumba kıpırdarsa rüzgâr öbür yana kaçıyordur: hemen orsa et, yoksa istemsiz kavança olur.', task: () => `Rüzgâr ${Math.round(twa())}° · ${kn().toFixed(1)} kn` + (G.s.kacma > 3 ? ' · kaçıyor: orsa et' : twa() < 165 ? ' · boca et' : ' · iyi') }),
        { info: true, kart: 'preventer', cam: [null, 0.5, 0.4, 14], label: ['boomEnd', 'Bumba önleyici'], do: 'Bumba önleyici', why: '' },
        kas('preventer', 1, { cam: [null, 0.5, 0.4, 14], label: ['boomEnd', 'Bumba önleyici'], do: 'Bumba önleyiciyi bağla', why: 'Bumbanın ucundan başa giden halat. Dalgada dümen kaçsa bile bumba karşıya savrulamaz.', check: () => L().preventer >= 0.95 }),
        laska('preventer', 0, { do: 'Bumba önleyiciyi çöz', why: 'Kavança atmadan ya da orsaya dönmeden önce mutlaka çözülür.', check: () => L().preventer <= 0.05 }),
        { key: 'action', cam: [null, 2.75, 0.18, 15], label: null, do: 'Gönderi çıkar', why: 'Ayı bacağı bozulurken önce gönder çıkar.', enter: () => { G.aksiyon = { ad: 'Gönderi çıkar', f: () => { G.s.gonder = 0; } }; }, exit: () => { G.aksiyon = null; }, check: () => G.s.gonder === 0, hold: 0.3, task: () => 'Düğmeye dokun', auto: () => { G.s.gonder = 0; } },
        laska(() => fw, 1, { rope: () => [fw], label: () => ['jibClew', YAN2[fw] + ' flok ıskotası'], do: () => `${YAN2[fw]} flok ıskotasını boşla`, why: 'Flok yeniden geçebilsin.', check: () => L()[fw] >= 0.93 }),
        kas(() => fl, 0.35, { rope: () => [fl], pilot: 150, label: () => ['jibClew', YAN2[fl] + ' flok ıskotası'], do: () => `${YAN2[fl]} flok ıskotasını al`, why: 'Tekne geniş apaza dönüyor: iki yelken yeniden aynı yanda çalışır.', check: () => L()[fl] <= 0.62 && twa() < 158 && G.s.jib * G.s.boom > 0 }),
      ] },

    { id: 'yolver', ad: 'Yol verme kuralları', alt: 'İskele kontra, rüzgârüstü, yetişen', grup: 'Seyir', kur: { yer: 'seyir', twa: 70, yan: -1, wind: 11, oto: 'ana flok ince' },
      son: 'İskele kontra yol verir. Aynı kontrada rüzgârüstündeki yol verir. Yetişen her zaman yol verir. Yol veren erken ve belirgin döner; yolu olan rotasını korur.',
      steps: [
        { info: true, fig: ['yol', 'kontra'], cam: [null, 0.3, 0.3, 17], rope: null, label: null, do: 'Kontra: rüzgâr hangi yandan', why: 'Rüzgâr soldan geliyorsa iskele kontra, sağdan geliyorsa sancak kontra gidiyorsun. İki yelkenli karşılaşınca iskele kontra olan yol verir (Kural 12). Şu an sen iskele kontrasın.' },
        gemi(70, 5, 28, { do: 'Sancak kontra tekne geliyor: kıçından geç', why: 'Yol onun. Erken ve belirgin dön ki ne yapacağın uzaktan anlaşılsın: boca et, onun kıçına doğru git.', iyi: () => kD.mn > 13, auto: () => { if (kD.psi === undefined) kD.psi = G.karsiDurum().kac(); G.pilot = { twa: Math.min(175, Math.abs(wrap(G.wind.dir + G.wind.shift - kD.psi)) / DEG), side: wrap(G.wind.dir + G.wind.shift - kD.psi) >= 0 ? 1 : -1 }; } }),
        steer(70, 8, { cam: [null, 0.3, 0.3, 17], do: 'Eski rotana dön: rüzgâr 70°', why: 'Tehlike geçti. Yol verdikten sonra yeniden rotana gelirsin.' }),
        { info: true, fig: ['yol', 'ust'], cam: [null, 0.3, 0.3, 17], rope: null, label: null, do: 'Aynı kontrada rüzgârüstündeki yol verir', why: 'İki tekne de rüzgârı aynı yandan alıyorsa rüzgâraltındakinin yolu vardır: rüzgârüstündeki açılır.' },
        gemi(-103, 5.5, 30, { do: 'Rüzgârüstünden tekne geliyor: rotanı koru', why: 'Yol senin. Rotanı ve hızını koru: öteki, senin ne yapacağını bilsin de ona göre dönsün. Rüzgârı 70°de tut.', gec: 13, iyi: () => kD.sap < 16, auto: () => steerTo(70) }),
        { info: true, fig: ['yol', 'yetisen'], cam: [null, 0.3, 0.3, 17], rope: null, label: null, exit: () => G.karsiBitir(), do: 'Yetişen yol verir', why: 'Arkadan gelip geçen tekne, kontrası ne olursa olsun açığından geçer (Kural 13). Yolu olan da çarpışma kaçınılmaz görünürse son anda kaçınır (Kural 17). Dümen ekipteyse bu kurallara kendisi uyar.' },
      ] },

    { id: 'eglendirme', ad: 'Eğlendirme: tekneyi durdurmak', alt: 'Flok faça, ana boş, dümen orsada', grup: 'Seyir', kur: { yer: 'seyir', twa: 52, wind: 16, oto: 'ince' },
      son: 'Flok faça, ana ıskota yarı boş, dümen orsada: tekne yelkenle durur. Dinlenmek, camadan vurmak, denizden adam almak için.',
      steps: [
        { info: true, cam: [null, 0.6, 0.35, 17], rope: null, label: null, enter: () => { fl = lee(); fw = fl === 'jibS' ? 'jibP' : 'jibS'; }, do: 'Yelkenle durmak', why: 'Flok bir yana, dümen öbür yana çalışırsa tekne ne ilerler ne döner. Sert havada dinlenmek, camadan vurmak, adam almak için yapılır.' },
        laska(() => fl, 1, { cam: ['jibClew', 2.4, 0.3, 11], rope: () => [fl], label: () => ['jibClew', YAN2[fl] + ' flok ıskotası'], do: () => `${YAN2[fl]} flok ıskotasını boşla`, why: 'Rüzgâraltındaki ıskota floku dolduruyordu.', check: () => L()[fl] >= 0.9 }),
        kas(() => fw, 0.03, { cam: ['jibClew', 2.4, 0.3, 11], rope: () => [fw], label: () => ['jibClew', YAN2[fw] + ' flok ıskotası'], do: () => `${YAN2[fw]} flok ıskotasını kas: flok ters dolsun`, why: 'Rüzgârüstüne gerilen floku rüzgâr tersinden doldurur: faça flok. Artık tekneyi ileri çekmez, pruvayı açar.', check: () => G.s.faca > 0.8, hold: 0.5, task: () => (G.s.faca > 0.8 ? 'Flok faça' : `Iskota ${pct(Pv(fw))} kasılı`) }),
        laska('mainSheet', () => boomDegToSheet(29), { cam: ['sheetBoom', 0.45, 0.5, 9], label: ['sheetBoom', 'Ana ıskota'], do: 'Ana ıskotayı yarıya boşla', why: 'Ana yelken yalnız pruvayı orsaya çevirecek kadar çeksin.', check: () => Math.abs(G.s.boom) > 23 * DEG }),
        { key: 'action', pilot: null, cam: [null, 0.5, 0.3, 16], rope: null, label: null, do: 'Dümeni orsaya bağla', why: 'Dümen pruvayı rüzgâra, faça flok rüzgârdan açmaya çalışır: ikisi birbirini tutar. Soldaki turuncu düğmeye dokun.', enter: () => { G.aksiyon = { ad: 'Dümeni bağla', f: () => G.dumenBagla(true) }; }, exit: () => { G.aksiyon = null; }, check: () => G.sabitDumen !== 0 && kn() < 3.4, hold: 5, task: () => (G.sabitDumen ? `Hız ${kn().toFixed(1)} kn · rüzgâr ${Math.round(twa())}°` : 'Düğmeye dokun'), auto: () => { if (!G.sabitDumen) G.dumenBagla(true); } },
        { info: true, pilot: null, cam: [null, 0.5, 0.3, 16], rope: null, label: null, do: 'Tekne eğleniyor', why: 'İleri 2 knot kadar, rüzgâraltına 1–1,5 knot düşüyor. Rüzgârüstünde bıraktığı düz su dalgayı yumuşatır. Rüzgâraltında yer olduğundan hep emin ol.' },
        laska(() => fw, 1, { pilot: null, cam: ['jibClew', 2.4, 0.3, 11], rope: () => [fw], label: () => ['jibClew', YAN2[fw] + ' flok ıskotası'], enter: () => { G.dumenBagla(false); }, do: () => `Yola devam: ${YAN2[fw].toLocaleLowerCase('tr')} flok ıskotasını boşla`, why: 'Faça bozulur. Dümen çözüldü.', check: () => L()[fw] >= 0.9 }),
        kas(() => fl, 0.32, { pilot: 62, cam: ['jibClew', 2.4, 0.3, 11], rope: () => [fl], label: () => ['jibClew', YAN2[fl] + ' flok ıskotası'], enter: () => { G.s.autoMain = true; }, do: () => `${YAN2[fl]} flok ıskotasını al`, why: 'Flok yeniden rüzgâraltında dolar, tekne yürür.', check: () => L()[fl] <= 0.55 && kn() > 3.2, task: () => `Iskota ${pct(Pv(fl))} kasılı · ${kn().toFixed(1)} kn` }),
      ] },

    { id: 'balonbas', ad: 'Balon: donatmak ve basmak', alt: 'Gönder, balon mandarı, balon ıskotaları', grup: 'Balon', kur: { yer: 'seyir', twa: 145, wind: 10, oto: 'ana flok ince' },
      son: 'Sıra: donat, gönderi rüzgâra dik tut, mandarı ara vermeden bas, rüzgâraltı ıskotayı kas, floku sar.',
      steps: [
        { info: true, fig: ['donanim', 'balon'], cam: [null, 2.5, 0.16, 16], rope: null, label: null, do: 'Balon: rüzgâr arkadayken açılan yelken', why: 'İnce naylondan, çok büyük, bombeli bir yelken. Rüzgâr yandan ya da arkadan gelirken açılır. Rüzgâra yakın giderken kullanılmaz: önü kapanır, söner.' },
        { info: true, kart: 'balMandar', do: 'Balon mandarının kartı', why: '' },
        { key: 'action', cam: ['jibMid', 2.4, 0.3, 12], do: 'Balonu donat', why: 'Başüstündeki ekip torbayı getirir; mandarı, iki ıskotayı takar, gönderi kaldırır. Soldaki turuncu düğmeye dokun.', enter: () => { G.aksiyon = { ad: 'Balonu donat', f: () => { if (!G.crewBusy() && !Bl().hazir) G.crew('balonDonat'); } }; }, exit: () => { G.aksiyon = null; }, check: () => Bl().hazir, hold: 1, task: () => (G.crewBusy() ? 'Ekip çalışıyor' : 'Düğmeye dokun'), auto: () => { if (!G.crewBusy() && !Bl().hazir) G.crew('balonDonat'); } },
        { info: true, cam: ['gonder', 0.5, 0.35, 9], rope: ['gonUst', 'gonAlt'], label: ['gonder', 'Gönder'], enter: () => { G.s.autoBal = false; }, fig: ['donanim', ['gonUst', 'gonAlt']], do: 'Gönder rüzgârüstü köşeyi dışarıda tutar', why: 'Bir ucu direkte, öbür ucu balonun köşesinde. Rüzgârüstü ıskota ucundan geçer. Üst baskı yukarı, alt baskı aşağı çeker: gönder denize koşut durur.' },
        trimGonder({ cam: ['gonder', 0.35, 0.6, 11], rope: () => [bg()], label: ['gonder', 'Gönder'], do: () => `${YAN2[bg()]} balon ıskotasını kas: gönderi kıça al`, why: 'Kural: gönder rüzgâra dik durur. Kasınca kıça gelir (gönder göstermek), boşlayınca başa gider (gönder koyvermek). Turuncu çizgiye getir.' }),
        kas('balMandar', 1, { cam: ['mast', 0.75, 0.10, 16], rope: ['balMandar'], label: ['balHead', 'Balon mandarı'], do: 'Balon mandarını bas: tepeye kadar', why: 'Ara verme. Yarı yolda dolan balon ağırlaşır, mandar zor gelir. Tepeye varınca toka denir.', check: () => L().balMandar >= 0.985, task: () => `Balon ${pct(L().balMandar)}` }),
        kas(bc, () => Bl().idS - 0.06, { cam: [null, 2.75, 0.14, 17], rope: () => [bc()], label: () => ['balClew', YAN2[bc()] + ' balon ıskotası'], do: () => `${YAN2[bc()]} balon ıskotasını kas: balon dolsun`, why: 'Rüzgâraltındaki ıskota asıl trim halatıdır. Balon hışırdarken kas: patlayarak açılır.', check: () => Bl().dolu > 0.75, hold: 0.6, task: () => (Bl().dolu > 0.6 ? 'Doldu' : 'Kas: hışırdıyor') + ` · ${kn().toFixed(1)} kn` }),
        kas('furl', 1, { rope: ['furl'], cam: [null, 2.5, 0.16, 16], label: ['furlDrum', 'Sarma halatı'], enter: () => { G.s.autoJib = false; G.s.autoBal = true; L().jibP = L().jibS = 1; }, do: 'Floku sar', why: 'Açık flok balonun önünü keser. Bundan sonra ana sırada flok yerine balon ıskotaları durur.', check: () => L().furl >= 0.97, task: () => `Flok ${pct(1 - L().furl)} açık` }),
      ] },

    { id: 'balontrim', ad: 'Balon trimi: öpücük', alt: 'Rüzgâraltı balon ıskotası, gönder', grup: 'Balon', kur: { yer: 'seyir', twa: 145, wind: 10, balon: true, oto: 'ana ince' }, show: 'trim',
      son: 'Balon trimi hiç bitmez: yaka kıvrılana dek boşla, kıvrılınca bir tutam kas. Gönder rüzgâra dik.',
      steps: [
        { info: true, kart: 'balP', cam: [null, 2.75, 0.12, 17], rope: () => [bc()], label: null, enter: () => { G.s.autoBal = false; }, do: 'Balon ıskotalarının kartı', why: '' },
        { info: true, cam: [null, 2.75, 0.12, 17], rope: () => [bc()], label: () => ['balClew', YAN2[bc()] + ' balon ıskotası'], do: 'Balonun kenarına bak', why: 'Rüzgârüstündeki kenar, gönderden tepeye çıkan yakadır. Balon en çok, bu yaka kıvrılmanın eşiğindeyken çeker.' },
        laska(bc, () => Bl().idS + 0.05, { do: 'Iskotayı yavaşça boşla: yaka kıvrılsın', why: 'Yakanın üst yarısı içe döner: buna öpücük denir. Sınır burası. Daha fazla boşlarsan balon söner.', check: () => Bl().kivrim > 0.55, hold: 0.4, task: () => (Bl().kivrim > 0.5 ? 'Kıvrıldı' : 'Azar azar boşla') + ` · ${kn().toFixed(1)} kn` }),
        kas(bc, () => Bl().idS - 0.02, { do: 'Bir tutam kas: kıvrım açılsın', why: 'Yalnız kıvrım gidene kadar. Balonu elinde tutan kişi bunu durmadan yapar.', check: () => Bl().kivrim < 0.32 && Bl().dolu > 0.8, hold: 0.8, task: () => (Bl().kivrim < 0.35 ? 'İyi' : 'Bir tutam daha') + ` · ${kn().toFixed(1)} kn` }),
        kas(bc, () => Bl().idS - 0.26, { do: 'Fazla kas', why: 'Balon dolu ve güzel görünür ama hava arkasından kopar: hız düşer, tekne yatmaya başlar. En sık yapılan hata.', check: () => Bl().fazla > 24, hold: 1.5, task: () => `${kn().toFixed(1)} kn · yatma ${heel()}°` }),
        trimBal({ do: 'Yeniden kıvrılma sınırına kadar boşla', why: 'Kuşkudaysan boşla. Yaka kıvrılıyorsa bir tutam al.' }),
        trimGonder({ pilot: 118, show: '', cam: ['gonder', 0.35, 0.6, 12], rope: () => [bg()], label: ['gonder', 'Gönder'], do: () => `Tekne orsa ediyor: ${YAN[bg()]} ıskotayı boşla, gönder başa gitsin`, why: 'Rüzgâr öne geldikçe gönder baş ıstralyaya yaklaşır.', check: () => Math.abs(twa() - 118) < 10 && Math.abs(gonHata()) < 9 }),
        trimBal({ pilot: 118, cam: [null, 2.75, 0.12, 17], label: () => ['balClew', YAN2[bc()] + ' balon ıskotası'], do: 'Rüzgâraltı ıskotayı kas', why: 'Orsaya döndükçe ıskota alınır. Tekne burada daha çok yatar: sağanakta önce balon ıskotası boşlanır.', hold: 2 }),
        trimGonder({ pilot: 160, show: '', cam: ['gonder', 0.35, 0.6, 12], rope: () => [bg()], label: ['gonder', 'Gönder'], do: 'Tekne boca ediyor: gönderi kıça al', why: 'Pupaya yaklaştıkça gönder teknenin yanına açılır, balon ana yelkenin gölgesinden çıkar.', check: () => Math.abs(twa() - 160) < 9 && Math.abs(gonHata()) < 9 }),
        trimBal({ pilot: 160, cam: [null, 2.75, 0.12, 17], label: () => ['balClew', YAN2[bc()] + ' balon ıskotası'], do: 'Rüzgâraltı ıskotayı boşla', why: 'Kıvrılma sınırına kadar.', hold: 2 }),
      ] },

    { id: 'balonkavanca', ad: 'Balonla kavança', alt: 'Dümen, gönder, iki balon ıskotası', grup: 'Balon', kur: { yer: 'seyir', twa: 155, wind: 9, balon: true, oto: 'ana ince balon' },
      son: 'Kavançada balon hiç sönmez: tekne pupada düz tutulur, gönder öbür yana takılır, ıskotalar görev değiştirir.',
      steps: [
        { info: true, cam: [null, 0.15, 0.3, 17], do: 'Kavançada gönder yer değiştirir', why: 'Gönder hep rüzgârüstündedir. Rüzgâr öbür yana geçince başüstü onu söküp yeni rüzgârüstü köşeye takar. O arada balon iki ıskotayla uçar.' },
        steer(174, 6, { cam: [null, 0.15, 0.35, 17], do: 'Boca et: pupaya gel, 174°', why: 'Yavaş dön. Balon teknenin önünde kalsın.', hold: 1.2 }),
        { helm: true, key: 'tiller', cam: [null, 0.15, 0.35, 17], tdir: () => -Math.sign(G.s.twa), do: 'Dümeni biraz daha kaçır: kıç rüzgârdan geçsin', why: 'Ana yelken geçince ekip gönderi değiştirir. Ani dönme: balon ters dolar.', enter: () => { gybed = null; t0 = side(); }, check: () => gybed !== null, hold: 0.1, task: () => `Rüzgâr ${Math.round(twa())}°`, onGybe: () => { G.pilot = { twa: 165, side: -t0 }; }, auto: () => { G.s.rudderCmd = -0.35 * t0; } },
        { cam: ['gonder', 0.4, 0.5, 13], label: ['gonder', 'Gönder'], pilot: 165, do: 'Bekle: başüstü gönderi değiştiriyor', why: 'Eski rüzgârüstü ıskota artık trim ıskotası oldu, eski trim ıskotası gönderin ucundan geçiyor.', check: () => Bl().gec <= 0 && Bl().gon * Bl().yan < 0 && Bl().gon === side(), hold: 1.2, task: () => (Bl().gec > 0 ? 'Gönder sökülüyor' : 'Takılıyor') },
        trimGonder({ pilot: 150, enter: () => { G.s.autoBal = false; L()[bg()] = Math.min(1, Bl().idG + 0.22); L()[bc()] = Math.max(0, Bl().idS - 0.1); }, rope: () => [bg()], label: ['gonder', 'Gönder'], do: () => `${YAN2[bg()]} balon ıskotasını kas: gönder rüzgâra dik`, why: 'Yeni rüzgârüstü ıskota. Tekne geniş apaza dönüyor.', check: () => Math.abs(twa() - 150) < 9 && Math.abs(gonHata()) < 9 }),
        trimBal({ pilot: 150, cam: [null, 2.75, 0.12, 17], label: () => ['balClew', YAN2[bc()] + ' balon ıskotası'], do: () => `${YAN2[bc()]} balon ıskotasını trim et`, why: 'Kıvrılma sınırına kadar boşla ya da kas.', hold: 2 }),
      ] },

    { id: 'balonindir', ad: 'Balonu indirmek', alt: 'Sarma halatı, balon ıskotaları, balon mandarı', grup: 'Balon', kur: { yer: 'seyir', twa: 155, wind: 10, balon: true, oto: 'ana ince' },
      son: 'Sıra: flok aç, boca et, ıskotaları koyver, balon sönünce mandarı ekibin topladığı hızda boşla.',
      steps: [
        laska('furl', 0, { cam: [null, 2.5, 0.16, 16], label: ['furlDrum', 'Sarma halatı'], enter: () => { G.s.autoBal = false; G.s.autoJib = true; }, do: 'Önce floku aç', why: 'Flok balonun rüzgârını keser: balon güçsüz iner, floku siper alarak güverteye toplanır.', check: () => L().furl <= 0.04, task: () => `Flok ${pct(1 - L().furl)} açık` }),
        laska(bg, 1, { rope: () => [bg()], label: ['gonder', 'Gönder'], cam: ['gonder', 0.35, 0.55, 12], do: () => `${YAN2[bg()]} balon ıskotasını boşla: gönder başa gitsin`, why: 'Rüzgârüstü köşe serbest kalınca balon bayrak gibi rüzgâraltına savrulur.', check: () => L()[bg()] >= 0.93 }),
        laska(bc, 1, { cam: [null, 2.75, 0.14, 17], rope: () => [bc()], label: () => ['balClew', YAN2[bc()] + ' balon ıskotası'], do: () => `${YAN2[bc()]} balon ıskotasını koyver`, why: 'Balon söner. Dolu balon indirilemez: mandar elinden kaçar.', check: () => Bl().dolu < 0.35, hold: 0.5, task: () => (Bl().dolu < 0.4 ? 'Söndü' : 'Boşla') }),
        laska('balMandar', 0, { cam: [null, 0.9, 0.2, 15], rope: ['balMandar'], label: ['balHead', 'Balon mandarı'], do: 'Balon mandarını yavaşça boşla', why: 'Başüstü kumaşı floku siper alıp güverteye toplar. Hızlı boşlarsan balon suya düşer ve tekneyi durdurur.', check: () => Bl().disari < 0.04 && L().balMandar < 0.05, hold: 0.4, task: () => (Bl().suda ? 'Suya düştü: ekip topluyor' : `Balon ${pct(L().balMandar)} · ekip topluyor`), auto: (dt) => { if (Bl().disari - L().balMandar < 0.24) pullTo('balMandar', 0, dt, 0.24); } }),
        { key: 'action', cam: ['gonder', 0.5, 0.35, 11], rope: null, label: null, do: 'Gönderi ve torbayı kaldır', why: 'Güverte neta: her şey yerinde.', enter: () => { G.aksiyon = { ad: 'Balonu kaldır', f: () => { if (!G.crewBusy() && Bl().hazir) G.crew('balonDonat'); } }; }, exit: () => { G.aksiyon = null; }, check: () => !Bl().hazir, hold: 0.4, task: () => (G.crewBusy() ? 'Ekip topluyor' : 'Düğmeye dokun'), auto: () => { if (!G.crewBusy() && Bl().hazir) G.crew('balonDonat'); } },
      ] },

    { id: 'bastonlu', ad: 'Bastonlu balon (asimetrik)', alt: 'Tack halatı, iki balon ıskotası', grup: 'Balon', kur: { yer: 'seyir', twa: 130, wind: 10, tekne: 'b104', balon: true, oto: 'ana ince' },
      son: 'Asimetrik balonda gönder yoktur: tek ıskota çalışır, kavançada eski ıskota boşlanır, yenisi alınır.',
      steps: [
        { info: true, cam: [null, 2.6, 0.14, 24], rope: ['tack'], label: ['balTack', 'Tack köşesi: bastonda'], enter: () => { G.s.autoBal = false; }, fig: ['donanim', 'tack'], do: 'Bu ders LODOS\'ta: baş bastonu olan tekne', why: 'Baston, baştan öne uzanan sabit çubuktur. Balonun ön köşesi onun ucuna bağlanır: gönder gerekmez, yalnız rüzgâraltındaki ıskota ayarlanır.' },
        { info: true, kart: 'tack', do: 'Tack halatının kartı', why: '' },
        trimBal({ cam: [null, 2.75, 0.12, 25], label: () => ['balClew', YAN2[bc()] + ' balon ıskotası'], enter: () => { L()[bc()] = Math.max(0, Bl().idS - 0.25); }, do: () => `${YAN2[bc()]} balon ıskotasını boşla: kıvrılma sınırına`, why: 'Kural aynı: yaka kıvrılana dek boşla, bir tutam kas.' }),
        band('tack', 0.35, 0.62, { pilot: 148, cam: ['balTack', 2.2, 0.15, 14], rope: ['tack'], label: ['balTack', 'Tack halatı'], do: 'Tekne boca ediyor: tack halatını biraz boşla', why: 'Ön köşe yükselir, balon rüzgârüstüne döner ve ana yelkenin gölgesinden çıkar.' }),
        { helm: true, key: 'tiller', cam: [null, 0.15, 0.3, 24], label: null, rope: null, enter: () => { gybed = null; t0 = side(); G.s.autoMain = true; }, tdir: () => -Math.sign(G.s.twa), do: 'Kavança: dümeni kaçır, kıç rüzgârdan geçsin', why: 'Ana yelken öbür yana geçer. Balon hâlâ eski yanda: sırada ıskotalar var.', check: () => gybed !== null, hold: 0.1, task: () => `Rüzgâr ${Math.round(twa())}°`, onGybe: () => { G.pilot = { twa: 155, side: -t0 }; }, auto: () => { G.s.rudderCmd = -0.4 * t0; } },
        laska(() => ot, 1, { pilot: 155, enter: () => { ot = Bl().yan > 0 ? 'balS' : 'balP'; bk = ot === 'balS' ? 'balP' : 'balS'; }, cam: [null, 2.75, 0.2, 25], rope: () => [ot], label: () => ['balClew', 'Eski ıskota: ' + YAN[ot]], do: () => `Eski ıskotayı boşla: ${YAN[ot]}`, why: 'Balon söner ve baş ıstralyanın önünden geçmeye hazırlanır.', check: () => L()[ot] >= 0.9 }),
        kas(() => bk, () => 0.40, { pilot: 145, rope: () => [bk], label: () => ['balClew', 'Yeni ıskota: ' + YAN[bk]], do: () => `Yeni ıskotayı kas: ${YAN[bk]}`, why: 'Hızlı al: balon ıstralyanın önünden yeni yana geçer ve dolar.', check: () => (Bl().yan > 0 ? 'balS' : 'balP') === bk && Bl().dolu > 0.7 && Bl().gec <= 0, hold: 0.8, task: () => (Bl().gec > 0 ? 'Balon geçiyor' : Bl().dolu > 0.6 ? 'Doldu' : 'Kas') }),
        trimBal({ pilot: 140, label: () => ['balClew', YAN2[bc()] + ' balon ıskotası'], do: 'Yeni yanda trim et', why: 'Turuncu çizgiye.', hold: 2 }),
      ] },

    { id: 'araba', ad: 'Iskota arabası', alt: 'Iskota arabası', grup: 'İnce ayar', kur: { yer: 'seyir', twa: 45, wind: 17, tekne: 'b104', oto: 'ana flok', lines: { traveler: 0, backstay: 0.5, outhaul: 0.7, cunningham: 0.5, vang: 0.4 } },
      son: 'Sağanakta arabayı indirmek, ıskotayla oynamaktan daha temiz bir yoldur: yelkenin biçimi bozulmaz, yalnız açısı açılır.',
      steps: [
        { info: true, cam: ['car', 0.35, 0.55, 6.5, -1], rope: ['traveler'], label: ['car', 'Iskota arabası'], fig: 'araba', do: 'Bu ders LODOS\'ta: rayı ve arabası olan tekne', why: 'Burada ana ıskota tek halattır, bir arabaya bağlıdır. Araba, tekneyi enine kesen rayda sağa sola kayar. Rüzgâr 17 knot, tekne fazla yatıyor: arabayı indireceğiz.' },
        { info: true, kart: 'traveler', do: 'Iskota arabasının kartı', why: '' },
        laska('traveler', 0.72, { enter: () => { G.s.autoMain = false; heel0 = heel(); }, do: 'Arabayı boşla: rüzgâraltına insin', why: 'Bumba dışarı açılır, yelkenin biçimi aynı kalır. Tekne dikleşir, dümen hafifler.', task: () => `Bumba ${Math.round(Math.abs(G.s.boom) / DEG)}° · yatma ${heel()}°` }),
        { do: 'Bekle: tekne dikleşiyor', why: 'Bumba açıldı, yelken rüzgârı biraz boşaltıyor. Hız az düşer, yatma belirgin azalır.', check: () => true, hold: 5, task: () => `Yatma ${heel0}° idi · şimdi ${heel()}° · ${kn().toFixed(1)} kn` },
        kas('traveler', 0, { do: 'Arabayı geri ortaya al', why: 'Rüzgâr hafifleyince araba ortaya gelir: tam güç.', check: () => L().traveler <= 0.05, task: () => `Bumba ${Math.round(Math.abs(G.s.boom) / DEG)}° · yatma ${heel()}°` }),
      ] },

    { id: 'flokaraba', ad: 'Flok arabası', alt: 'Flok arabası, flok ıskotası', grup: 'İnce ayar', kur: { yer: 'seyir', twa: 45, wind: 11, oto: 'ana flok', lines: { flokAraba: 0.06, backstay: 0.35, outhaul: 0.5, cunningham: 0.2, vang: 0.35 } },
      son: 'Kural kurdelelerde: üstteki önce kalkıyorsa araba öne, alttaki önce kalkıyorsa arkaya. Flok sarılıp küçüldükçe araba da öne gelir.',
      steps: [
        { info: true, cam: ['jibCar', 0.95, 0.50, 3.6, 1], rope: ['flokAraba'], label: ['jibCar', 'Flok arabası'], fig: 'flokaraba', do: 'Yan raydaki makara: flok arabası', why: 'Flok ıskotası yakadan bu makaraya iner, oradan vince gider. Makara öne arkaya kayar. Iskotanın yelkeni aşağı mı, geriye mi çekeceğini onun yeri belirler.' },
        { info: true, kart: 'flokAraba', do: 'Flok arabasının kartı', why: '' },
        kas('flokAraba', 0.5, { cam: ['jibMid', 1.85, 0.02, 8.5, -1], do: 'Kas: araba öne, ortaya gelsin', why: 'Şimdi fazla arkada: yelkenin tepesi açık, üstteki kurdele havalanıyor. Araba öne geldikçe tepe kapanır, kurdeleler birlikte akar.', check: () => L().flokAraba >= 0.42, task: () => `Araba ${pct(L().flokAraba)} · ` + (G.s.flokSapma < -0.16 ? 'tepe açık' : 'kurdeleler birlikte') + ` · ${kn().toFixed(1)} kn` }),
        kas('flokAraba', 0.97, { cam: ['jibMid', 1.85, 0.02, 8.5, -1], do: 'Sonuna kadar öne al, farkı gör', why: 'Arka kenar içe döner, alt yaka torbalanır, flok rüzgârı ana yelkenin ön kenarına basar. Hız artmaz, düşer.', check: () => L().flokAraba >= 0.90, task: () => `Araba ${pct(L().flokAraba)} · ` + (G.s.flokSapma > 0.16 ? 'tepe kapalı, alttaki kurdele kalkıyor' : 'yaklaşıyor') + ` · ${kn().toFixed(1)} kn` }),
        laska('flokAraba', 0.5, { cam: ['jibMid', 1.85, 0.02, 8.5, -1], do: 'Boşla: doğru yere dönsün', why: 'Iskotanın yükü arabayı kendiliğinden geriye götürür, halatı yavaş ver. 11 knotta yeri orta.', check: () => L().flokAraba <= 0.58 && L().flokAraba >= 0.36, task: () => `Araba ${pct(L().flokAraba)} · ` + (Math.abs(G.s.flokSapma) < 0.16 ? 'kurdeleler birlikte' : 'biraz daha') }),
        soru('Rüzgâr 20 knota çıktı, tekne fazla yatıyor. Flok arabası nereye?', ['Arkaya: alt kenar düzleşir, tepe açılıp rüzgârı boşaltır', 'Öne: yelken daha torbalı olur'], 0, 'Arabayı arkaya almak floku düzleştirir ve tepesini açar: güç azalır, tekne dikleşir. Yetmezse flok sarılarak küçültülür.'),
      ] },

    { id: 'kicistralya', ad: 'Kıç ıstralya gergisi', alt: 'Kıç ıstralya gergisi', grup: 'İnce ayar', kur: { yer: 'seyir', twa: 45, wind: 17, oto: 'ana flok', lines: { backstay: 0.15, traveler: 0, outhaul: 0.7, cunningham: 0.5, vang: 0.4 } }, show: 'trim',
      son: 'Kıç ıstralya: sert havada kas, hafif havada boşla. İki yelkeni birden düzleştiren tek halat.',
      steps: [
        { info: true, cam: ['backTackle', 0.5, 0.45, 5.5, -1], rope: ['backstay'], label: ['backTackle', 'Kıç ıstralya gergisi'], fig: ['donanim', 'backstay'], do: 'Kıç ıstralya: direği arkadan tutan tel', why: 'Gergisi kasılınca direk yay gibi eğilir ve ana yelkenin bombesi azalır. Öndeki tel de gerilir: flok da düzleşir.' },
        { info: true, kart: 'backstay', do: 'Kıç ıstralya gergisinin kartı', why: '' },
        kas('backstay', 0.85, { cam: ['mast', 1.5, 0.06, 15, 1], do: 'Kas: yelkenler düzleşsin', why: 'Yelkenin bombesine torba denir. Düz yelken az güç üretir. Sert havada tekne az yatar, rüzgâra daha yakın gider. Soldaki TORBA değeri küçülüyor.', task: () => `Gergi ${pct(L().backstay)} · ana yelken torbası ${pct(G.s.depthUp)} · flok ${pct(G.s.depthJib)}` }),
        laska('backstay', 0.15, { do: 'Boşla: yelkenler torbalansın', why: 'Torbalı yelken güçlüdür: hafif havanın ve dalgalı denizin ayarı.', task: () => `Gergi ${pct(L().backstay)} · ana yelken torbası ${pct(G.s.depthUp)} · flok ${pct(G.s.depthJib)}` }),
        kas('backstay', 0.7, { do: 'Bu rüzgâr için yeniden kas', why: '17 knotta doğru ayar kasılıdır. Böyle bırak.', task: () => `Gergi ${pct(L().backstay)} · torba ${pct(G.s.depthUp)}` }),
      ] },

    { id: 'altabaso', ad: 'Alt yaka', alt: 'Alt yaka gergisi', grup: 'İnce ayar', kur: { yer: 'seyir', twa: 45, wind: 17, oto: 'ana flok', lines: { outhaul: 0.3, backstay: 0.7, traveler: 0, cunningham: 0.5, vang: 0.4 } }, show: 'trim',
      son: 'Alt yaka: orsada ve sert havada kasılı, geniş seyirde ve hafif havada laşka.',
      steps: [
        { info: true, cam: ['clew', 0.6, 0.35, 5.5, -1], rope: ['outhaul'], label: ['clew', 'Alt yaka gergisi'], fig: ['donanim', 'outhaul'], do: 'Alt yaka: yelkenin alt kenarını gerer', why: 'Yelkenin arka alt köşesini bumbanın ucuna doğru çeker. Yelkenin alt bölümünün ne kadar bombeli olacağını ayarlar.' },
        { info: true, kart: 'outhaul', do: 'Alt yaka gergisinin kartı', why: '' },
        kas('outhaul', 0.9, { do: 'Kas: alt kenar düzleşsin', why: 'Köşe bumbanın ucuna gider, yelkenin altı tahta gibi olur. Sert havada güç azalır, tekne dikleşir.', task: () => `Alt yaka ${pct(L().outhaul)} · alt torba ${pct(G.s.depthLow)}` }),
        laska('outhaul', 0.3, { do: 'Boşla: alt kenar torbalansın', why: 'Yelkenin altı kepçe gibi açılır: daha çok güç. Geniş seyirlerde ve hafif havada böyle durur.', task: () => `Alt yaka ${pct(L().outhaul)} · alt torba ${pct(G.s.depthLow)}` }),
        kas('outhaul', 0.8, { do: 'Bu rüzgâr için yeniden kas', why: '17 knot orsada doğru ayar kasılıdır.', task: () => `Alt yaka ${pct(L().outhaul)} · alt torba ${pct(G.s.depthLow)}` }),
      ] },

    { id: 'kaningam', ad: 'Kaningam', alt: 'Kaningam', grup: 'İnce ayar', kur: { yer: 'seyir', twa: 45, wind: 17, oto: 'ana flok', lines: { cunningham: 0, backstay: 0.7, outhaul: 0.8, traveler: 0, vang: 0.4 } }, show: 'trim',
      son: 'Kaningam torbanın derinliğini değil yerini ayarlar: rüzgâr sertleştikçe kasılır.',
      steps: [
        { info: true, cam: ['cunn', 1.2, 0.3, 5, -1], rope: ['cunningham'], label: ['cunn', 'Kaningam'], fig: ['donanim', 'cunningham'], do: 'Kaningam: yelkenin ön kenarını aşağı çeker', why: 'Rüzgâr sertleşince yelkenin bombesi arkaya kayar: tekne rüzgâra kaçmak ister, dümen ağırlaşır. Kaningam bombeyi öne geri getirir.' },
        { info: true, kart: 'cunningham', do: 'Kaningamın kartı', why: '' },
        kas('cunningham', 0.8, { do: 'Kas: torba öne gelsin', why: 'Ön kenar gerilir, kırışıklar gider, torbanın en derin yeri direğe yaklaşır.', task: () => `Kaningam ${pct(L().cunningham)} · torba yeri ${pct(G.s.draft)}` + (G.s.draft > 0.49 ? ' · geride' : ' · ortada') }),
        laska('cunningham', 0, { do: 'Boşla', why: 'Torba yeniden arkaya kayıyor. Hafif havada sorun olmaz: kaningam boş durur.', check: () => L().cunningham <= 0.05, task: () => `Kaningam ${pct(L().cunningham)} · torba yeri ${pct(G.s.draft)}` + (G.s.draft > 0.49 ? ' · geride' : ' · ortada') }),
        kas('cunningham', 0.7, { do: 'Bu rüzgâr için yeniden kas', why: '17 knotta kaningam kasılı durur.', task: () => `Kaningam ${pct(L().cunningham)} · torba yeri ${pct(G.s.draft)}` }),
      ] },

    { id: 'baski', ad: 'Pupa palangası', alt: 'Pupa palangası', grup: 'İnce ayar', kur: { yer: 'seyir', twa: 135, wind: 12, oto: 'ana flok', lines: { vang: 0.5, backstay: 0.2, outhaul: 0.4, cunningham: 0, traveler: 0 } }, show: 'trim',
      son: 'Geniş seyirlerde yelkenin tepesini pupa palangası tutar. Orsada bu işi ıskota yapar; palanga yalnız boşunu alır.',
      steps: [
        { info: true, cam: ['vangBoom', 1.1, 0.3, 5.5, -1], rope: ['vang'], label: ['vangBoom', 'Pupa palangası'], fig: ['donanim', 'vang'], do: 'Pupa palangası: bumbayı aşağı tutar', why: 'Tekne geniş apazda, ıskota boş. Bumba dışarıdayken ıskota onu aşağı çekemez: bu iş yalnız palangaya kalır.' },
        { info: true, kart: 'vang', do: 'Pupa palangasının kartı', why: '' },
        laska('vang', 0, { cam: ['mainMid', 0.12, 0.3, 14], do: 'Sonuna kadar boşla', why: 'Bumbanın ucu havaya kalkar, yelkenin tepesi açılır ve rüzgârı kaçırır. Tepenin bu dönüşüne burkulma denir: soldaki BURK. büyüyor.', check: () => L().vang <= 0.04, task: () => `Palanga ${pct(L().vang)} · burkulma ${Math.round(G.s.twist)}°` }),
        { key: 'vang', dir: () => (twD() > 4 ? 1 : twD() < -3 ? -1 : 0), check: () => twD() <= 4 && twD() >= -3, hold: 1.5, do: 'Kas: tepe kapansın', why: 'BURK. yeşile dönünce dur. Fazlası tepeyi kapatır, hava kopar: o zaman biraz boşla.',
          task: () => `Burkulma ${Math.round(G.s.twist)}°` + (twD() > 4 ? ' · tepe açık: kas' : twD() < -3 ? ' · fazla kapalı: boşla' : ' · iyi: böyle tut'),
          auto: (dt) => { const d = twD(); if (d > 3) G.haul('vang', 0.3 * dt); else if (d < -2) G.haul('vang', -0.3 * dt); } },
      ] },

    { id: 'camadan1', ad: 'Camadan vurmak', alt: 'Ana ıskotalar, palanga, mandar, 1. camadan halatı', grup: 'Sert hava', kur: { yer: 'seyir', twa: 60, wind: 21, oto: 'ana flok', lines: { backstay: 0.85, outhaul: 0.9, cunningham: 0.7, traveler: 0, vang: 0.35 } },
      son: 'Camadan tamam. Altın kural: camadan aklına geldiği an vurulur, geç kalan zor vurur.',
      steps: [
        { info: true, fig: 'camadan', cam: [null, 0.9, 0.2, 16, 1], do: 'Rüzgâr 21 knot: yelken fazla geliyor', why: 'Tekne çok yatıyor, dümen ağır. Çare yelkeni küçültmek: buna camadan vurmak denir. Yelken bir kat iner, kalan bölüm bumbaya bağlanır.' },
        { info: true, kart: 'reef1', cam: ['boomEnd', 0.7, 0.35, 6, -1], label: ['boomEnd', 'Camadan halatları'], do: 'Camadan halatının kartı', why: '' },
        { info: true, cam: [null, 0.9, 0.2, 16, 1], label: null, do: 'Dokuz kısa adım, hep aynı sıra', why: 'Boşalt, bumbayı tut, indir, kancaya tak, ger, bağla, bırak, doldur, sıkıştır. Alışkın ekip bir dakikada bitirir. Tekne dar apazda, dümen ekipte.' },
        ...reefSteps(1),
      ] },

    { id: 'flokkucult', ad: 'Floku küçültmek', alt: 'Flok ıskotası, sarma halatı', grup: 'Sert hava', kur: { yer: 'seyir', twa: 60, wind: 24, reef: 1, oto: 'ana', lines: { halyard: REEF_MARK[1], reef1: 1, backstay: 0.9, outhaul: 0.9, cunningham: 0.8, traveler: 0, vang: 0.35 } },
      son: 'Yelkenler birlikte küçülür: yalnız ana yelken küçülürse tekne dengesini kaybeder, pruva rüzgârdan kaçmak ister.',
      steps: [
        { info: true, cam: ['jibMid', 2.3, 0.15, 10, 1], rope: ['furl'], label: ['jibMid', 'Flok'], do: 'Rüzgâr 24 knot: flok da küçülmeli', why: 'Sarma halatıyla floku istediğin kadar sararsın. Dolu yelken sarılmaz: önce ıskotası boşaltılır.' },
        laska(lee, 0.85, { label: () => ['jibClew', YAN2[lee()] + ' flok ıskotası'], do: () => `${YAN2[lee()]} flok ıskotasını boşla`, why: 'Flok çırpsın, yükü kalksın.', check: () => G.s.luffJib > 0.6, hold: 0.6, task: () => (G.s.luffJib > 0.6 ? 'Çırpıyor' : 'Devam et') }),
        band('furl', 0.36, 0.5, { label: ['furlDrum', 'Sarma halatı'], do: 'Sarma halatını çek: flok yarıya yakın sarılsın', why: 'Tambur döner, flok baş ıstralyaya dolanır. Turuncu çizgide dur.', task: () => `Flok ${pct(1 - L().furl)} açık` + (L().furl > 0.5 ? ' · fazla sardın: biraz boşla' : L().furl < 0.36 ? ' · biraz daha sar' : ' · tamam') }),
        trimJib({ show: '', label: () => ['jibClew', YAN2[lee()] + ' flok ıskotası'], do: 'Flok ıskotasını yeniden kas', why: 'Küçülen flok dolsun. Tekne daha dik ve daha rahat.' }),
      ] },

    { id: 'camadan2', ad: 'İkinci camadan', alt: 'Mandar, 2. camadan halatı', grup: 'Sert hava', kur: { yer: 'seyir', twa: 60, wind: 27, reef: 1, oto: 'ana flok', lines: { halyard: REEF_MARK[1], reef1: 1, furl: 0.43, backstay: 0.9, outhaul: 0.9, cunningham: 0.8, traveler: 0, vang: 0.35 } },
      son: 'İki camadanla ana yelken yarıya indi. Bundan sertinde limanda olmak gerekir.',
      steps: [
        { info: true, cam: [null, 0.9, 0.2, 16, 1], do: 'Rüzgâr 27 knot: ikinci camadan', why: 'Aynı dokuz adım, bu kez ikinci işaret ve ikinci halat. Birinci camadan halatı yerinde kalır.' },
        ...reefSteps(2),
      ] },

    { id: 'cozmek', ad: 'Camadanı çözmek', alt: 'Camadan halatları, mandar, sarma halatı', grup: 'Sert hava', kur: { yer: 'seyir', twa: 60, wind: 11, reef: 2, oto: 'flok', lines: { halyard: REEF_MARK[2], reef1: 1, reef2: 1, furl: 0.43, backstay: 0.2, outhaul: 0.5, cunningham: 0, traveler: 0, vang: 0.35 } },
      son: 'Tam yelkene döndün. Çözmek, vurmanın tersidir: boşalt, halatları bırak, bas, doldur.',
      steps: [
        { info: true, cam: [null, 0.9, 0.2, 16, 1], do: 'Rüzgâr 11 knota düştü: tam yelkene dön', why: 'Küçük yelkenle tekne ağır kalır. Camadan, vurulduğunun tersi sırayla çözülür.' },
        laska('mainSheet', 0.92, { cam: ['sheetBoom', 0.45, 0.5, 7.5, -1], label: ['sheetBoom', 'Ana ıskota'], do: 'Ana ıskotayı boşla', why: 'Yelken boşalsın.', check: () => L().mainSheet >= 0.85 && G.s.luffMain > 0.5, enter: () => { G.s.autoMain = false; } }),
        laska('vang', 0, { cam: ['vangBoom', 1.1, 0.3, 5.5, -1], label: ['vangBoom', 'Pupa palangası'], do: 'Pupa palangasını boşla', why: 'Bumba serbest kalsın.' }),
        kas('balanc', 0.9, { cam: ['mast', 0.8, 0.12, 14, 1], label: ['balanc', 'Balançina'], do: 'Balançinayı kas', why: 'Camadan halatları bırakılınca bumba bir an sahipsiz kalır: onu bu halat tutsun.', check: () => L().balanc >= 0.85 }),
        laska('reef2', 0, { cam: ['boomEnd', 0.7, 0.35, 6, -1], label: ['boomEnd', '2. camadan halatı'], do: '2. camadan halatını boşla', why: 'Önce üstteki kat bırakılır.', check: () => L().reef2 <= 0.04 }),
        laska('reef1', 0, { label: ['boomEnd', '1. camadan halatı'], do: '1. camadan halatını boşla', why: 'Sonra alttaki kat. Direkteki kişi ön köşeyi de kancadan alır.', check: () => L().reef1 <= 0.04 }),
        kas('halyard', 1, { cam: ['mast', 1.0, 0.1, 13, 1], label: ['head', 'Mandar'], do: 'Mandarı tepeye kadar bas', why: 'Halatlar boşaldı: mandar artık işaretlerin üstüne çıkar.', check: () => L().halyard >= 0.985, task: () => `Yelken ${pct(L().halyard)}` }),
        laska('balanc', 0, { cam: ['mast', 0.8, 0.12, 14, 1], label: ['balanc', 'Balançina'], do: 'Balançinayı boşla', why: 'Bumbayı yeniden yelken taşıyor.', check: () => L().balanc <= 0.06 }),
        laska('furl', 0, { cam: ['jibMid', 2.3, 0.15, 10, 1], label: ['furlDrum', 'Sarma halatı'], do: 'Sarma halatını boşla: flok tam açılsın', why: 'Flokun ıskotası ekipte: açıldıkça ayarlıyorlar.', check: () => L().furl <= 0.04, task: () => `Flok ${pct(1 - L().furl)} açık` }),
        kas('vang', 0.35, { cam: ['vangBoom', 1.1, 0.3, 5.5, -1], label: ['vangBoom', 'Pupa palangası'], do: 'Pupa palangasını al', why: 'Bumba yeniden aşağıda dursun.' }),
        trimMain({ cam: ['mainMid', 0.9, 0.12, 13, 1], label: ['sheetBoom', 'Ana ıskota'], do: 'Ana ıskotayı kas: turuncu çizgiye', why: 'Tam yelken doldu: tekne hızlanıyor.' }),
      ] },

    { id: 'donus', ad: 'Şamandırayı almak', alt: 'Dümen, ana ıskota, baş halatı', grup: 'Dönüş', kur: { yer: 'seyir', twa: 58, wind: 10, oto: 'ince', ozel: () => approach() },
      son: 'Şamandırayı yelkenle aldın. Yaklaşma hep dar apazdan: o açıda ıskota gaz pedalı gibidir.',
      steps: [
        { info: true, cam: null, slowOK: true, do: 'Şamandırayı yelkenle almak', why: 'Yelkenlinin freni yoktur: durmak için yelken boşaltılır, tekne süzülerek yavaşlar. Flok sarıldı. Bu açıda ana ıskotayı boşlayınca yelken tümüyle boşalır, kasınca dolar: hız senin elinde.' },
        { helm: true, slowOK: true, key: ['tiller', 'mainSheet'], cam: null, tdir: () => bearDir(), do: 'Pruvayı turuncu işarete tut ve yaklaş', why: 'İşaret bağlama şamandırası. Hız 3 knotu geçerse ana ıskotayı boşla, tekne durursa kas.',
          check: () => moorDist() < 32, hold: 0.2, task: () => `Şamandıra ${Math.round(moorDist())} m · ${kn().toFixed(1)} kn` + (kn() > 3.3 ? ' · hızlısın: boşla' : kn() < 1.2 ? ' · yavaşsın: kas' : ''),
          auto: (dt) => approachAuto(dt), fail: (dt) => missed(dt) },
        { helm: true, slowOK: true, key: ['tiller', 'mainSheet'], cam: [null, 0.5, 0.45, 13], tdir: () => bearDir(), do: 'Yavaşla: ana ıskotayı boşla', why: 'Yelken boşalınca tekne süzülür. Şamandıraya 2 knotun altında varmalısın. Kısa kalacaksan ıskotayı bir tutam kas.',
          check: () => G.nearMooring, hold: 0.05, task: () => `Şamandıra ${Math.round(moorDist())} m · ${kn().toFixed(1)} kn` + (kn() > vWant() + 0.5 ? ' · hızlısın: boşla' : kn() < vWant() - 0.5 ? ' · yavaşsın: kas' : ' · iyi'),
          auto: (dt) => approachAuto(dt), fail: (dt) => missed(dt) },
        { helm: true, slowOK: true, key: ['action', 'tiller', 'mainSheet'], rope: null, tdir: () => bearDir(), do: 'Şamandırayı al', why: 'Pruva şamandırada, tekne yavaş: soldaki turuncu düğmeye dokun.', check: () => G.s.moored, hold: 0.05, task: () => 'Düğmeye dokun',
          auto: (dt) => { approachAuto(dt); G.pickUp(); }, fail: (dt) => missed(dt) },
      ] },

    { id: 'indir', ad: 'Yelkeni indirmek', alt: 'Balançina, mandar, ana ıskota', grup: 'Dönüş', kur: { yer: 'bagliAna', wind: 10, lines: { mainSheet: 0.95, vang: 0, balanc: 0 } },
      son: 'Bütün halatları tek tek kullandın. Serbest seyirde hepsi senin elinde; istediğin işi ekip menüsünden devredebilirsin.',
      steps: [
        { info: true, fig: ['donanim', ['balanc', 'halyard']], cam: ['mast', 0.9, 0.1, 13], rope: ['balanc', 'halyard'], label: ['head', 'Mandar'], do: 'Seyir bitti: ana yelkeni indir', why: 'Tekne rüzgâra bakıyor, yelken boş: indirmek için en uygun an. Şimdi bumbayı yelken taşıyor; yelken inince kim taşıyacak? Balançina.' },
        kas('balanc', 0.95, { cam: ['mast', 0.8, 0.12, 14], label: ['balanc', 'Balançina'], do: 'Balançinayı kas', why: 'Önce bu. Unutulursa mandar boşlanınca bumba havuzluktakilerin üstüne düşer.', check: () => L().balanc >= 0.88 }),
        laska('halyard', 0, { cam: ['mast', 0.9, 0.1, 13], label: ['head', 'Mandar'], do: 'Mandarı boşla: yelken insin', why: 'Yelken kendi ağırlığıyla iner, ekip bumbanın üstüne katlar. Denizde buna yelken mayna etmek denir.', check: () => L().halyard <= 0.03, task: () => `Yelken ${pct(L().halyard)}` }),
        kas('mainSheet', 0.25, { cam: ['sheetBoom', 0.5, 0.35, 7], label: ['sheetBoom', 'Ana ıskota'], do: 'Ana ıskotayı kas: bumba sabitlensin', why: 'Yukarıdan balançina, aşağıdan ıskota tutar. Boşta sallanan bumba hem tehlikelidir hem donanımı yıpratır.' }),
        soru('Yelkeni indirmeden önce hangi halat kasılır?', ['Pupa palangası', 'Balançina', 'Flok ıskotası'], 1, 'Balançina: yelken inince bumbayı o taşır. Pupa palangası ise aşağı çeker, işi tersidir.'),
      ] },

    { id: 'motor', ad: 'Motor ve gaz kolu', alt: 'İleri, boş, tornistan: limanda hız', grup: 'Liman', kur: { yer: 'liman', wind: 7, ozel: () => G.dersYeri('motor'), dumen: () => ({ psi: G.s.psi, twa: 90, side: 1 }) },
      son: 'Limanda altın kural: erken boşa al, yavaş gir, tornistanı hazır tut.',
      steps: [
        { info: true, fig: 'motor', cam: [null, 0.9, 0.34, 17], do: 'Limana motorla girilir', why: 'Yelkenliler limanda yelkenleri indirir, motoru çalıştırır. Solda gaz kolu var: yukarı itince tekne ileri gider, ortada pervane durur (buna boş denir), aşağı çekince geri gider: adı tornistan. Bu derslerde dümeni ekip tutar, gaz sende.' },
        gazla({ do: 'Kolu yukarı it: yarım yol ileri', why: 'Tekne araba gibi fırlamaz: tonlarca ağırlığın suda yol alması zaman ister. Kolu yarıda tut, hızın artışını izle.', check: () => gz() > 0.25 && kn() > 2.4, task: () => `Hız ${hz1()} · 2,5 olacak`, auto: (dt) => gazaGit(0.6, dt) }),
        gazla({ do: 'Kolu ortaya getir: boş', why: 'Pervane durdu ama tekne duruyor mu? Yelkenlinin freni yoktur: kendi ağırlığıyla süzülür gider. Limanda her şey bu yüzden erken ve yavaş yapılır.', check: () => Math.abs(gz()) < 0.06 && kn() < 2.0, hold: 0.6, task: () => `Hız ${hz1()}` + (Math.abs(gz()) < 0.06 ? ' · süzülüyor' : ' · kol ortaya'), auto: (dt) => gazaGit(0, dt) }),
        gazla({ do: 'Dur: tornistan ver', why: 'Kolu aşağı çek: pervane geri çalışır, tekneyi tutar. Freni budur. Hız sıfıra inince kolu hemen ortaya al, yoksa tekne geri yürümeye başlar.', check: () => kn() < 0.4, hold: 0.1, task: () => `Hız ${hz1()} · 0 olacak`, auto: (dt) => gazaGit(-0.55, dt) }),
        gazla({ do: 'Ağır ağır geri git', why: 'Geri giderken dümen ancak su akınca dinler: önce biraz yol gerekir. Pervane bu arada kıçı bir yana iter; buna pervanenin yana çekmesi denir, her teknede aynı yöne olur. Rıhtıma yaklaşırken bunu hesaba kat.', check: () => geriKn() > 0.8, hold: 0.6, task: () => `Geri ${Math.max(0, geriKn()).toFixed(1).replace('.', ',')} kn · 1 yeter`, auto: (dt) => gazaGit(-0.4, dt) }),
        gazla({ do: 'Kolu ortaya al', why: 'Tekne geri geri süzülür ve yavaşlar. Gerekirse kısa bir ileri gazla durdurulur.', check: () => Math.abs(gz()) < 0.06 && Math.abs(geriKn()) < 0.7, task: () => `Hız ${hz1()}`, auto: (dt) => gazaGit(0, dt) }),
        soru('3 knotla rıhtıma yaklaşıyorsun. Ne yaparsın?', ['Son anda tam tornistan', 'Erken boşa alır, süzülürken tornistanla yavaşlatırım', 'Dümeni kırıp beklerim'], 1, 'Tekne hemen durmaz. Erken boşa alınır, kalan hız kısa tornistanlarla kesilir. Son ana kalan tornistan yetmez.'),
      ] },

    { id: 'demir', ad: 'Demirlemek', alt: 'Demir, zincir, kaloma, tornistan', grup: 'Liman', kur: { yer: 'liman', wind: 9, ozel: () => G.dersYeri('demir'), dumen: () => ({ psi: G.wind.dir + G.wind.shift, twa: 0, side: 1 }) },
      son: 'Demirledin ve demir aldın. Yemek molası da geceleme de böyledir.',
      steps: [
        { info: true, fig: 'demir', cam: [null, 2.2, 0.16, 19], do: 'Demir nasıl tutar?', why: 'Ağırlığıyla değil, dibe saplanarak. Zincir dipte yatarsa çekiş yatay gelir, demir daha derine girer. Zincir kısa kalırsa demiri yukarı çeker ve söker. Bu yüzden derinliğin beş katı zincir verilir: buna kaloma denir.' },
        { info: true, cam: [null, 0.9, 0.5, 30], do: 'Yer seçmek', why: 'Faliro koyundayız: su altı metre, dip kum, rüzgâr karadan esiyor, deniz düz. Rüzgâr dönerse tekne demirin çevresinde dolaşır: dört yanda zincir boyu kadar boş yer olmalı. Yelkenler indi, demir başüstünde hazır.' },
        gazla({ do: 'Ağır yol ileri', why: 'Demir yerine rüzgâra karşı gidilir: durunca rüzgâr tekneyi geri iter, zincir kendiliğinden önümüze serilir. Dümeni ekip rüzgâra tutuyor.', check: () => gz() > 0.05 && kn() > 1.3, task: () => `Hız ${hz1()} · 1,5 yeter`, auto: (dt) => gazaGit(0.35, dt) }),
        gazla({ do: 'Tekneyi durdur', why: 'Kolu aşağı çek, tekne durunca ortaya al. Demir duran tekneden atılır; ilerlerken atılırsa zincir teknenin altında kalır.', check: () => Math.abs(G.s.u) < 0.2, hold: 0.3, task: () => `Hız ${hz1()} · dur`, auto: (dt) => hizaGit(0, dt) }),
        dugme('Demir at', () => G.bagla.demirAt(), { cam: [null, 2.5, 0.2, 13], do: 'Demir at', why: 'Baştaki kişi zinciri bırakır, demir dibe iner. Soldaki turuncu düğmeye dokun.', check: () => !!dmr() }),
        gazla({ do: 'Ağır tornistan: zincir serilsin', why: 'Zincir biz gerilerken verilir. Bir knotu geçme: zincir gerilir, demir tutmadan sürüklenir.', cam: [null, 2.2, 0.22, 18], check: () => !!dmr() && dmr().dus <= 0 && !dmr().ver, task: () => { const d = dmr(); return d ? `Zincir ${Math.round(d.L)} / ${Math.round(d.kal)} m · ${hz1()}` : 'Demir iniyor'; }, auto: (dt) => hizaGit(-0.55, dt) }),
        gazla({ do: 'Demiri oturt: tornistanı artır ve tut', why: 'Tekne zincirin ucuna gelir ve geri gidemez olur: demir saplanıyor. Kıyıda iki işareti üst üste gör; ayrılmıyorlarsa demir tutmuştur. Buna kerteriz almak denir.', check: () => gz() < -0.25 && Math.abs(G.s.u) < 0.16 && !!dmr() && dmr().tuttu > 0.6, hold: 3, task: () => (gz() > -0.25 ? 'Kolu aşağı çek' : Math.abs(G.s.u) < 0.16 ? `Demir saplanıyor ${pct(dmr() ? dmr().tuttu : 0)}: böyle tut` : `Geri ${geriKn().toFixed(1).replace('.', ',')} kn · zincir geriliyor`), auto: (dt) => gazaGit(-0.45, dt) }),
        gazla({ do: 'Kolu ortaya al', why: 'Pruva rüzgârda, tekne zincirle tutunuyor. Yatmadan önce kerterize bir daha bakılır.', check: () => Math.abs(gz()) < 0.06, auto: (dt) => gazaGit(0, dt), task: () => 'Boş' }),
        soru('Su altı metre. En az ne kadar zincir verirsin?', ['Altı metre', 'On iki metre', 'Otuz metre'], 2, 'Derinliğin beş katı: otuz metre. Sert havada yedi katı.'),
        dugme('Demir al', () => G.bagla.demirAl(), { cam: [null, 2.5, 0.2, 13], do: 'Demir al', why: 'Ayrılırken zincire motorla asılınmaz: ekip zinciri alır, tekne demire doğru ağır ağır yürür.', check: () => !dmr() || dmr().cek > 0 }),
        gazla({ do: 'Ağır yol ileri: demire yürü', why: 'Zincirin boşu alındıkça tekne demirin üstüne gelir. Zincir dikleşince demir dipten kopar.', cam: [null, 2.2, 0.22, 18], check: () => !dmr(), task: () => { const d = dmr(); return d ? (d.kalk > 0 ? 'Demir geliyor' : `Zincir ${Math.round(d.L)} m`) : 'Demir yerinde'; }, auto: (dt) => hizaGit(0.35, dt, -0.3, 0.3) }),
      ] },

    { id: 'kictan', ad: 'Kıçtan kara', alt: 'Demir, tornistan, iki kıç halatı', grup: 'Liman', kur: { yer: 'liman', wind: 6, ozel: () => G.dersYeri('kictan'), dumen: () => ({ kic: true, twa: 0, side: 1 }) },
      son: 'Kıçtan kara bağlandın ve çıktın. Görevde Egina, Poros ve Hydra rıhtımlarında aynısını yapacaksın.',
      steps: [
        { info: true, fig: 'kictan', cam: [null, 0.5, 0.6, 30], do: 'Kıçtan kara bağlanmak', why: 'Ege limanlarında tekneler rıhtıma yandan değil, kıçtan bağlanır: daha çok tekne sığar, kıçtan yürüyüp inersin. Önden demir çeker, arkadan iki halat tutar. Tekne arada asılı kalır, rıhtıma değmez.' },
        { info: true, cam: [null, 0.3, 0.5, 26], do: 'Hazırlık', why: 'Usturmaçalar iki bordada asılı, kıç halatları kıçta hazır, demir başta hazır. Pruva açığa, kıç rıhtımdaki yerimize bakıyor: kırk metre açıktayız. Dümeni ekip tutuyor; gaz ve demir sende.' },
        gazla({ cam: [null, 0.3, 0.45, 22], do: 'Ağır tornistan', why: 'Önce biraz geri yol: dümen geri giderken de ancak su akınca dinler.', check: () => geriKn() > 0.45, task: () => `Geri ${Math.max(0, geriKn()).toFixed(1).replace('.', ',')} kn · yarım yeter`, auto: (dt) => gazaGit(-0.35, dt) }),
        dugme('Demir at', () => G.bagla.demirAt(), { cam: [null, 2.5, 0.22, 15], do: 'Demir at', why: 'Rıhtıma dört beş tekne boyu kala atılır. Erken atarsan zincir yetmez, geç atarsan demir tutacak yer bulamaz.', check: () => !!dmr() }),
        gazla({ cam: [null, 0.25, 0.42, 19], do: 'Geri gel: kıç üç metreye', why: 'Zincir biz gerilerken verilir. Uzakta bir knot yeter; on metreden sonra yarım knot. Hız fazlaysa kolu ortaya al, gerekirse biraz ileri ver.', check: () => asm() === 'halat' || asm() === 'bagli', hold: 0.05, task: () => `Kıç ${kicUz() < 10 ? kicUz().toFixed(1).replace('.', ',') : Math.round(kicUz())} m · ${hz1()}` + (kicUz() < 9 && geriKn() > 1.2 ? ' · hızlısın' : ''), auto: (dt) => { const k = kicUz(); hizaGit(k > 12 ? -0.9 : k > 5 ? -0.55 : -0.32, dt, -0.7, 0.5); } }),
        gazla({ cam: [null, 0.25, 0.5, 14], do: 'Kolu ortaya al: halatlar veriliyor', why: 'Önce rüzgârüstü kıç halatı, sonra rüzgâraltı. Ardından zincirin boşu alınır, tekne ortada durur.', check: () => asm() === 'bagli' && Math.abs(gz()) < 0.06, task: () => { const n = G.bagla.V.kic.filter((q) => q.on >= 1).length; return Math.abs(gz()) > 0.06 ? 'Kol ortaya' : n === 0 ? 'Halat atılıyor' : n === 1 ? 'Birinci halat volta' : 'Zincirin boşu alınıyor'; }, auto: (dt) => gazaGit(0, dt) }),
        soru('Hangi kıç halatı önce verilir?', ['Rüzgârüstündeki', 'Rüzgâraltındaki', 'Fark etmez'], 0, 'Rüzgâr tekneyi yana iter: önce rüzgârüstündeki halat tutar, yoksa kıç yandaki tekneye savrulur.'),
        dugme('Halatları çöz', () => G.bagla.coz(), { cam: [null, 0.25, 0.5, 14], do: 'Çıkış: halatları çöz', why: 'Aynı işin tersi. Motor çalışır, önce rüzgâraltı, en son rüzgârüstü halat çözülür.', check: () => asm() === 'coz' || asm() === 'ayril' }),
        gazla({ cam: [null, 0.3, 0.45, 22], do: 'Ağır yol ileri: demire doğru', why: 'Ekip zinciri alırken sen tekneyi demire yürüt. Zincir dikleşince demir kopar: yoldasın.', check: () => !dmr(), task: () => { const d = dmr(); return asm() === 'coz' ? 'Halatlar çözülüyor: bekle' : d ? (d.kalk > 0 ? 'Demir geliyor' : `Zincir ${Math.round(d.L)} m`) : 'Demir yerinde'; }, auto: (dt) => (asm() === 'coz' ? gazaGit(0, dt) : hizaGit(0.4, dt, -0.3, 0.32)) }),
      ] },
  ];

  // ---- şamandıraya yaklaşma (dönüş dersi) ----
  // Tekne şamandıranın 120 m gerisine, dar apaz rotasına konur; ana ıskota boş, tekne ağır ağır süzülür.
  let near = false, missT = 0, ustT = 0;
  function approach() {
    const sv = G.s;
    G.place('seyir', 58, G.openSide(58), { furl: 1, jibP: 1, jibS: 1 });
    const fx = Math.sin(sv.psi), fz = -Math.cos(sv.psi);
    sv.x = G.WORLD.mooring[0] - fx * 120; sv.z = G.WORLD.mooring[1] - fz * 120; sv.L.mainSheet = 0.97; sv.u = 1.1; sv.v = 0;
    G.markAt = G.WORLD.mooring; near = false; missT = ustT = 0;
  }
  // şamandıraya dönmek için teknenin döneceği yön (+ sancak)
  const bearErr = () => { const sv = G.s; return wrap(Math.atan2(G.WORLD.mooring[0] - sv.x, -(G.WORLD.mooring[1] - sv.z)) - sv.psi); };
  const bearDir = () => { const e = bearErr(); return Math.abs(e) < 5 * DEG ? 0 : Math.sign(e); };
  const vWant = () => Math.min(3.0, Math.max(1.1, 0.75 + moorDist() * 0.05));          // şamandıraya uzaklığa göre uygun hız (knot)
  function approachAuto(dt) {
    const sv = G.s; if (sv.moored) return;
    sv.rudderCmd = Math.max(-1, Math.min(1, 3.5 * (Math.max(-0.4, Math.min(0.4, 1.6 * bearErr())) - sv.om)));
    pullTo('mainSheet', kn() > vWant() ? 0.97 : sv.sheetIdeal, dt, 0.9);
  }
  // şamandıra kaçtıysa ya da tekne yolda kaldıysa baştan
  function missed(dt) {
    const d = moorDist();
    if (d < 9) near = true;
    missT = kn() < 0.35 && d > 7 ? missT + dt : kn() < 0.95 && d > 11 ? missT + dt * 0.8 : Math.max(0, missT - dt * 2);
    // rüzgâraltına düşen tekne şamandıraya yelkenle çıkamaz: yönü artık rüzgâr gözünün içindedir
    { const sv = G.s, b = Math.atan2(G.WORLD.mooring[0] - sv.x, -(G.WORLD.mooring[1] - sv.z)), a = Math.abs(wrap(G.wind.dir + G.wind.shift - b)); ustT = a < 37 * DEG && d > 11 && kn() < 2.2 ? ustT + dt : Math.max(0, ustT - dt); }
    const gone = (near && d > 16) || d > 200, ust = ustT > 7;
    if (gone || ust || missT > 20) { G.say(ust ? 'Rüzgâraltına düştün: şamandıra artık rüzgârın gözünde, yelkenle oraya düz gidilmez. Yeniden yaklaşıyoruz.' : gone ? 'Şamandıra kaçtı. Sorun değil: yeniden yaklaşıyoruz.' : 'Tekne yolda kaldı: yeniden yaklaşıyoruz.', 'warn', ust ? 6 : 3.5); approach(); G.camSnap(); jump(1); return true; }
    return false;
  }

  // ---- rüzgârda kalma ----
  // Derste tekne rüzgâra dönüp durursa adım tamamlanamaz. Ekip floku ters tutar, ana yelkeni boşlar, pruvayı açar; tekne yol alınca adım yeniden başlar.
  const KR = { t: 0, on: 0, y: 1, sn: 0 };
  function gozBekci(st, k, dt) {
    const sv = G.s, a = Math.abs(sv.twa) / DEG, L0 = L(), yurur = sv.areaJib > 0 || sv.areaMain > 0;
    if (!KR.on) {
      const kaldi = !sv.moored && !sv.motor.on && yurur && k.yer !== 'liman' && !k.ozel && !st.slowOK && !st.info && !st.soru && a < 31 && kn() < 2.1;
      KR.t = kaldi ? KR.t + dt : Math.max(0, KR.t - dt * 2); if (KR.t < (st.bekler || 5)) return false;
      KR.on = 1; KR.sn = 0; KR.y = G.pilot && G.pilot.side ? G.pilot.side : a > 3 ? Math.sign(sv.twa) : sv.tackSide < 0 ? 1 : -1; for (const q in sv.emir) delete sv.emir[q];
      G.say('Rüzgârda kaldık. Ekip floku ters tutup pruvayı açıyor.', 'crew', 4);
    }
    KR.sn += dt; const y = KR.y, v = y * sv.twa / DEG, ust = y > 0 ? 'jibS' : 'jibP', alt = y > 0 ? 'jibP' : 'jibS', git = (q, h, hz) => { L0[q] += Math.sign(h - L0[q]) * Math.min(Math.abs(h - L0[q]), hz * dt); };
    git(digerAna(sv.mainKey), 1, 1.2); git(sv.mainKey, 0.95, 0.8); if (v < 42) { git(alt, 1, 1.6); if (L0[alt] > 0.6) git(ust, 0.03, 0.9); } else { git(ust, 1, 1.8); if (L0[ust] > 0.6) git(alt, sv.jibIdeal, 0.8); }
    const w = Math.min(1, KR.sn / 1.5) * Math.max(0, Math.min(1, (64 - v) / 18)) * 13 * DEG; sv.psi -= y * w * dt; sv.om *= 0.9; sv.rudderCmd = 0;
    if ((v > 56 && L0[ust] > 0.9) || KR.sn > 14) {
      KR.on = 0; KR.t = 0; sv.u = Math.max(sv.u, 1.1); const key = val(st.key), jb = (Array.isArray(key) ? key[0] : key); if (jb === 'jibP' || jb === 'jibS') L0[jb] = 1; if (!sv.autoMain && !(Array.isArray(key) ? key : [key]).includes('mainSheet') && jb !== 'mainP' && jb !== 'mainS') L0[sv.mainKey] = Math.min(0.95, sv.sheetIdeal + 0.05);
      if (!(st.check && st.check())) showStep(); if (!st.helm) G.pilot = { twa: Math.max(58, st.pilot ? val(st.pilot) : k.yer === 'seyir' ? Math.min(k.twa, 120) : 60), side: y };
    }
    return true;
  }

  // ---- akış ----
  let yanlis = [], soruD = false, active = false, ci = 0, si = 0, held = 0, doneT = 0, demo = false, idleT = 0, idleSaid = false, infoT = 0, slowT = 0, shoreT = 0, wind0 = null, bound = false, autoplay = false, ready = true, readyT = 0, waitT = 0;
  const prog = Object.assign({ done: {}, last: '' }, G.store('ders') || {});
  const pend = {};
  const save = () => G.store('ders', prog);
  const finalStep = () => { const c = CH[ci], nx = CH[ci + 1]; return { info: true, final: true, cam: null, rope: null, label: null, do: 'Ders tamam', why: c.son + (nx ? '' : ' Eğitim bitti.'), nextLabel: nx ? 'Sıradaki: ' + nx.ad : 'Serbest seyre çık' }; };
  const cur = () => (si < CH[ci].steps.length ? CH[ci].steps[si] : finalStep());
  const reefNow = () => (L().reef2 > 0.5 ? 2 : L().reef1 > 0.5 ? 1 : 0);
  function fits(k) {
    const sv = G.s, Lv = sv.L;
    if (k.yer === 'bagli') return sv.moored && Lv.halyard < 0.03 && Lv.furl > 0.97;
    if (k.yer === 'bagliAna') return sv.moored && Lv.halyard > 0.98 && Lv.furl > 0.97;
    if (k.yer === 'bagliYelken') return sv.moored && Lv.halyard > 0.98 && Lv.furl < 0.03;
    const r = k.reef || 0, fl = (k.lines && k.lines.furl) || (k.balon ? 1 : 0);
    if (!!k.balon !== (sv.bal.disari > 0.9) || (!k.balon && sv.bal.hazir)) return false;
    return !sv.moored && kn() > 1.5 && reefNow() === r && Math.abs(Lv.halyard - REEF_MARK[r]) < 0.02 && Math.abs(Lv.furl - fl) < 0.12 && G.offshore() > 260;
  }
  // Önceki dersten yürüyerek gelindiyse mürettebat tekneyi önce bu dersin rotasına getirir; o sırada kart bekler.
  const onCourse = () => { const k = CH[ci].kur; return k.yer !== 'seyir' || G.s.moored || (Math.abs(twa() - k.twa) < 9 && kn() > 2.2 && !Object.keys(pend).length); };
  const SEYIR = (d) => (d < 52 ? 'orsa' : d < 75 ? 'dar apaz' : d < 110 ? 'apaz' : d < 160 ? 'geniş apaz' : 'pupa');
  const k0 = (c) => !!c.kur.balon;
  function applyOto() { const k = CH[ci].kur, sv = G.s, has = (w) => !!k.oto && k.oto.split(' ').includes(w); sv.autoMain = has('ana'); sv.autoJib = has('flok'); sv.autoTune = has('ince'); sv.autoBal = !k0(CH[ci]) || has('balon'); }
  function setCam(c) {
    const cam = G.cam; cam.mode = 'takip';
    if (!c) { cam.focus = null; cam.yaw = 0.35; cam.pitch = 0.22; cam.dist = 17; return; }
    cam.focus = c[0]; cam.yaw = c[1] * (c[4] && !G.s.moored ? c[4] * side() : 1); cam.pitch = c[2]; cam.dist = c[3];          // c[4]: +1 rüzgâraltı yandan, -1 rüzgârüstü yandan
  }
  function openChapter(i, force) {
    leaveStep(); KR.on = 0; KR.t = 0;
    ci = i; si = 0; const c = CH[ci], k = c.kur, sv = G.s;
    if (k.wind && G.set.windKn !== k.wind) { G.set.windKn = k.wind; G.apply.wind(!!force); }
    for (const key in pend) delete pend[key];
    G.markAt = null; G.ui.point(null, ''); G.msg.length = 0; if (k.yer !== 'liman' && (sv.motor.on || G.limanDers)) { G.limanBitir(); force = true; }
    let placed = true; const tk = k.tekne || 'b76'; if (G.boat !== tk) { G.dersTekne(tk); force = true; }      // bazı donanımlar yalnız bazı teknelerde var
    if (k.ozel) k.ozel();
    else if (force || !fits(k) || (k.yan && side() !== k.yan)) { if (k.yer === 'seyir') { G.place('seyir', k.twa, k.yan || G.openSide(k.twa), k.lines || null); if (k.balon) G.balonUcur(); } else G.place(k.yer, 0, 1, k.lines || null); }
    else { placed = false; if (k.lines) for (const key in k.lines) if (!['halyard', 'reef1', 'reef2', 'furl'].includes(key)) pend[key] = k.lines[key]; }
    applyOto();
    G.pilot = k.yer === 'seyir' ? { twa: k.twa, side: side() } : null;
    ready = placed || onCourse(); readyT = 0; waitT = 0;
    if (!ready) { sv.autoMain = true; sv.autoJib = true; }          // rota değişirken ıskotaları mürettebat tutar
    prog.last = c.id; save();
    showStep();
    if (placed) G.camSnap();
  }
  function leaveStep() { if (!active) return; const st = cur(); if (st && st.exit) st.exit(); }
  function showStep() {
    const st = cur(), k = CH[ci].kur; for (const q in G.s.emir) delete G.s.emir[q];      // önceki adımın yarım kalan emri sürmesin
    yanlis = []; soruD = false; held = 0; doneT = 0; demo = false; idleT = 0; idleSaid = false; infoT = 0; slowT = 0; missT = 0;
    if (st.enter) st.enter();
    if (st.helm) G.pilot = null;
    else if (st.pilot !== undefined) G.pilot = st.pilot === null ? null : { twa: val(st.pilot), side: side() };
    else if (k.dumen) G.pilot = k.dumen();
    else if (k.yer === 'seyir' && !G.s.moored) G.pilot = { twa: k.twa, side: side() };
    if (st.cam !== undefined) setCam(st.cam);
    G.ui.setLabels(st.labels || 0);
    if (st.label !== undefined) { const lb = val(st.label); G.ui.point(lb ? lb[0] : null, lb ? lb[1] : ''); }
    pushGuide(); render(false);
  }
  function jump(n) { leaveStep(); si = n; showStep(); }
  function pushGuide() {
    const st = cur(), k = val(st.key), keys = []; let tiller = false, action = false, gaz = false;
    for (const x of (Array.isArray(k) ? k : k ? [k] : [])) { if (x === 'tiller') tiller = true; else if (x === 'action') action = true; else if (x === 'gaz') gaz = true; else if (x !== 'cam' && x !== 'drawer' && x !== 'kart' && x !== 'soz') keys.push(x); }
    const busy = doneT > 0;
    let tdir = 0;
    if (tiller && !busy) {
      if (st.want !== undefined) { const e = wrap(G.s.twa - st.want * DEG * side()); tdir = Math.abs(e) < 5 * DEG ? 0 : Math.sign(e); }
      else if (st.tdir) tdir = val(st.tdir);
      else tdir = 2;                                                              // iki yöne de
      if (tdir !== 2 && G.set.tillerMode === 'yeke') tdir = -tdir;
    }
    const first = Array.isArray(k) ? k[0] : k;
    G.lock = { keys, tiller: !tiller, action: !action, gaz: !gaz, ad: st.info ? '' : (AD[first] || '') };
    G.ui.guide({ keys, dir: busy ? 0 : (val(st.dir) || 0), goal: st.goal !== undefined && keys.length ? val(st.goal) : null, tiller, tdir, action, gaz: gaz && !busy, liman: CH[ci].kur.yer === 'liman', spot: st.spot || '', cam: first === 'cam' && !busy, crew: !!G.pilot, drawer: first === 'drawer' && !busy });
    const rope = st.rope !== undefined ? val(st.rope) : (keys.length ? keys : null);
    G.rig.highlight(rope && rope.length ? rope : null, Math.max(0.017, 0.0023 * G.cam.dist));
  }
  // soru: yanlış seçenek silinir ve açıklama çıkar; doğrusu seçilince "İleri" görünür
  function sec(i) { const st = cur(); if (!st.soru || soruD) return; if (i === st.soru.d) soruD = true; else if (!yanlis.includes(i)) yanlis.push(i); render(false); }
  const okunur = (n) => { const st = CH[ci].steps[n]; return !!st && (!!st.info || !!st.soru); }, geriVar = () => si > 0 && si < CH[ci].steps.length && okunur(si) && okunur(si - 1);
  const geri = () => { if (geriVar()) jump(si - 1); };
  function render(done) {
    const st = cur(), c = CH[ci], n = c.steps.length, sr = st.soru;
    G.ui.lesson({ title: `${ci + 1} · ${c.ad}`, dots: st.final ? '' : `${si + 1} / ${n}`, frac: Math.min(1, (si + (done ? 1 : 0)) / n),
      do: val(st.do), why: sr ? (soruD ? 'Doğru. ' + st.neden : yanlis.length ? 'Değil. ' + st.neden : '') : val(st.why), fig: val(st.fig) || '', kart: st.kart || '', geri: geriVar(), soru: sr ? { s: sr.s, y: yanlis, d: soruD ? sr.d : -1, sec } : null, task: KR.on ? `Ekip pruvayı açıyor: rüzgâr ${Math.round(Math.abs(twa()))}° · 55° olunca sıra sende` : !ready ? `Mürettebat tekneyi rotaya getiriyor: ${SEYIR(c.kur.twa)} · rüzgâr ${Math.round(twa())}° → ${c.kur.twa}°` : st.info || sr ? '' : (done ? 'Tamam' : (st.task ? st.task() : '')), done, final: !!st.final,
      next: (!!st.info || soruD) && ready, nextLabel: st.nextLabel, demo: !st.info && !st.izle && !!st.auto && !done, demoOn: demo, show: st.show !== undefined ? st.show : (c.show || '') });
  }
  function advance() {
    const c = CH[ci];
    if (si >= c.steps.length) {                 // "Ders tamam" kartından ileri
      if (ci + 1 < CH.length) openChapter(ci + 1, false); else { stop(true); G.start('seyir'); }
      return;
    }
    leaveStep(); si++;
    if (si === c.steps.length) { prog.done[c.id] = true; save(); G.say('Ders tamam: ' + c.ad, 'ok', 2); }
    showStep();
  }
  function stop(quiet) {
    if (!active) { G.ui.lesson(null); G.ui.guide(null); return; }
    leaveStep(); active = false; demo = false; G.lock = null; G.pilot = null; G.markAt = null; G.limanDers = 0;
    for (const key in pend) delete pend[key];
    G.ui.lesson(null); G.ui.guide(null); G.ui.point(null, ''); G.ui.setLabels(0); G.rig.highlight(null);
    G.cam.focus = null; if (G.cam.dist < 8) G.cam.dist = 17;
    if (wind0 !== null && G.set.windKn !== wind0) { G.set.windKn = wind0; G.apply.wind(false); }
    wind0 = null;
    const sv = G.s;
    if (!quiet) G.mode = sv.moored ? 'tam' : 'seyir';          // artık serbest seyir: konum kaydı ve şamandıra rotası yeniden çalışır
    if (!quiet && !sv.moored) { sv.autoJib = true; sv.autoTune = true; sv.autoMain = false; sv.autoDumen = true; G.dumenTut(); G.say('Eğitim kapandı. Dümen ve ana ıskotalar sende; flok ve ince ayar mürettebatta.', 'info', 5); }
  }
  const list = () => CH.map((c, i) => ({ id: c.id, ad: c.ad, alt: c.alt, grup: c.grup, done: !!prog.done[c.id], cur: active && i === ci }));

  return {
    get active() { return active; }, get chapter() { return ci; }, get step() { return si; }, get count() { return CH.length; },
    get id() { return CH[ci].id; }, set autoplay(v) { autoplay = !!v; }, get autoplay() { return autoplay; },
    list, next: advance, stop,
    // on: eğitim açılsın mı; from: başlanacak ders (verilmezse bitirilmemiş ilk ders)
    begin(on, from) {
      if (!bound) { G.ui.onLesson({ next: () => advance(), skip: () => stop(), demo: () => { if (!cur().info && cur().auto) { demo = !demo; render(false); } }, menu: () => G.ui.lessons(list()), geri }); bound = true; }
      if (!on) { stop(true); return; }
      if (wind0 === null) wind0 = G.set.windKn;
      let i = from;
      if (i === undefined || i === null) { i = CH.findIndex((c) => !prog.done[c.id]); if (i < 0) i = 0; }
      if (active) leaveStep(); G.s.autoDumen = false;
      active = false; openChapter(i, true); active = true;
    },
    open(i) { if (!active) { G.start('egitim', i); return; } openChapter(i, true); },
    event(e) {
      if (!active) return; const st = cur();
      if (e.type === 'tack') { tacked = true; if (st.onTack) st.onTack(e); }
      if (e.type === 'gybe') { gybed = e.power; if (st.onGybe) st.onGybe(e); }
    },
    update(dt) {
      if (!active) return;
      const st = cur(), sv = G.s, k = CH[ci].kur;
      for (const key in pend) { const d = pend[key] - sv.L[key]; if (Math.abs(d) < 0.01) { sv.L[key] = pend[key]; delete pend[key]; } else sv.L[key] += Math.sign(d) * Math.min(Math.abs(d), dt * 0.5); }
      // kıyı yaklaştıysa ya da tekne durduysa mürettebat toparlar
      if (!sv.moored && !k.ozel && (shoreT -= dt) <= 0) { shoreT = 1.5; if (G.offshore() < 170) { G.recenter(); G.say('Kıyı yaklaştı: tekne açık suya alındı.', 'info', 3.5); } }
      if (k.yer === 'seyir' && !sv.moored) {
        if (!st.slowOK && kn() < 0.7) { if ((slowT += dt) > 7) { slowT = 0; G.say('Tekne durdu: mürettebat yeniden yol aldırdı.', 'info', 3.5); const tw = st.want || k.twa; G.place('seyir', tw, G.openSide(tw), k.lines || null); applyOto(); G.camSnap(); showStep(); return; } } else slowT = 0;
      }
      if (!ready) {
        readyT = onCourse() ? readyT + dt : 0; waitT += dt;
        if (waitT > 45) { G.place('seyir', k.twa, k.yan || G.openSide(k.twa), k.lines || null); G.pilot = { twa: k.twa, side: side() }; G.camSnap(); readyT = 9; }
        if (readyT > 1.2) { ready = true; applyOto(); }
        pushGuide(); render(false); return;
      }
      if (!(doneT > 0) && gozBekci(st, k, dt)) { G.lock = { keys: [], tiller: true, action: true, gaz: true, ad: '' }; render(false); return; }
      if (st.tick) st.tick(dt);
      if (doneT > 0) { doneT -= dt; if (doneT <= 0) advance(); else pushGuide(); return; }
      pushGuide();
      if (st.info) { if (autoplay && (infoT += dt) > 0.3) advance(); return; }
      if (st.soru) { if (autoplay && (infoT += dt) > 0.3) { if (soruD) advance(); else sec(st.soru.d); infoT = 0; } return; }
      if ((demo || autoplay) && st.auto) st.auto(dt);
      if (st.fail && st.fail(dt)) return;
      held = st.check() ? held + dt : Math.max(0, held - dt * 2);
      if (held >= (st.hold !== undefined ? st.hold : 0.35)) { doneT = 0.9; demo = false; if (st.done) st.done(); pushGuide(); render(true); return; }
      if (!idleSaid && !demo && st.auto && (idleT += dt) > 22) { idleSaid = true; G.say('Takıldıysan Göster\'e dokun: bu adımı tekne kendi yapar.', 'info', 4.5); }
      render(false);
    },
  };
}
