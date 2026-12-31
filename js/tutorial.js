// Eğitim: 22 kısa ders. Her ders tek bir halatı ya da tek bir manevrayı öğretir; her adım tek bir iş ister
// ve tamamlandığını teknenin durumundan anlar. Öğrenci yalnız gösterilen halatla uğraşır: öbür halatlar kilitlidir,
// dümeni (dümen dersleri dışında) mürettebat tutar. "Göster" adımı teknenin kendisine yaptırır.
import { DEG } from './lib.js';
import { KN, LINE_DEF, REEF_MARK } from './physics.js';

const val = (x) => (typeof x === 'function' ? x() : x);
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const cek = (k) => (k === 'mainSheet' ? -1 : LINE_DEF[k].pull);      // 'mainSheet': iki ana ıskota birlikte
const KISA = { preventer: 'Önleyici', halyard: 'Mandar', furl: 'Sarma', vang: 'Palanga', backstay: 'Gergi', outhaul: 'Alt yaka', cunningham: 'Kaningam', reef1: 'Camadan halatı', reef2: 'Camadan halatı' };
const AD = { mainSheet: 'ana ıskotalar', mainP: 'iskele ana ıskota', mainS: 'sancak ana ıskota', preventer: 'bumba önleyici', jibP: 'iskele flok ıskotası', jibS: 'sancak flok ıskotası', halyard: 'mandar', furl: 'sarma halatı', vang: 'pupa palangası', backstay: 'kıç ıstralya gergisi',
  outhaul: 'alt yaka gergisi', cunningham: 'kaningam', traveler: 'ıskota arabası', reef1: '1. camadan halatı', reef2: '2. camadan halatı', tiller: 'dümen', action: 'turuncu düğme', cam: 'ekran', drawer: 'HALATLAR düğmesi' };

export function createTutorial(G) {
  const L = () => G.s.L;
  const twa = () => Math.abs(G.s.twa) / DEG, kn = () => G.s.sog / KN, heel = () => Math.round(Math.abs(G.s.phi) / DEG);
  const side = () => (G.s.twa >= 0 ? 1 : -1);                    // +1: rüzgâr sancaktan geliyor
  const lee = () => (G.s.twa >= 0 ? 'jibP' : 'jibS');            // çalışan (rüzgâraltı) flok ıskotası
  const YAN = { jibP: 'iskele', jibS: 'sancak', mainP: 'iskele', mainS: 'sancak' }, YAN2 = { jibP: 'İskele', jibS: 'Sancak', mainP: 'İskele', mainS: 'Sancak' };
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
  // dir +1: kas (şeridi aşağı çek), -1: laşka et (yukarı kaydır). to: halatın ham değeri.
  function lineStep(dir, key, to, o) {
    const K = () => val(key), T = () => val(to);
    return Object.assign({ key, dir, goal: to,
      check: () => { const k = K(), g = toP(k, T()); return dir > 0 ? Pv(k) >= g - 0.03 : Pv(k) <= g + 0.03; },
      task: () => { const k = K(); return k === 'mainSheet' || k === 'mainP' || k === 'mainS' ? `Bumba ${Math.round(Math.abs(G.s.boom) / DEG)}°` : k === 'jibP' || k === 'jibS' ? (Pv(k) < 0.03 ? 'Iskota boş' : `Iskota ${pct(Pv(k))} kasılı`) : k === 'traveler' ? (L()[k] < 0.03 ? 'Araba ortada' : `Araba ${pct(L()[k])} rüzgâraltında`) : `${KISA[k] || ''} ${pct(L()[k])}`; },
      auto: (dt) => { const k = K(), g = toP(k, T()) + dir * 0.02; pullTo(k, cek(k) > 0 ? g : 1 - g, dt); } }, o);
  }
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
    task: () => (G.s.luffMain > 0.5 ? 'Yapraklıyor: kas' : L().mainSheet < G.s.sheetIdeal - 0.07 ? 'Fazla kasılı: laşka et' : L().mainSheet > G.s.sheetIdeal + 0.07 ? 'Açık: biraz daha kas' : 'İyi: böyle tut') + ` · ${kn().toFixed(1)} kn`,
    auto: (dt) => { pullTo('mainSheet', G.s.sheetIdeal, dt); } }, o);
  const trimJib = (o) => Object.assign({ key: lee, dir: () => dirTo(lee(), G.s.jibIdeal, 0.06), goal: () => G.s.jibIdeal, check: jibOK, hold: 1.5, show: 'trim',
    task: () => (G.s.luffJib > 0.5 ? 'Yapraklıyor: kas' : L()[lee()] < G.s.jibIdeal - 0.09 ? 'Fazla kasılı: laşka et' : L()[lee()] > G.s.jibIdeal + 0.09 ? 'Açık: biraz daha kas' : 'İyi: böyle tut') + ` · ${kn().toFixed(1)} kn`,
    auto: (dt) => { pullTo(lee(), G.s.jibIdeal, dt); } }, o);
  // dümenle rüzgâra göre bir açıya gelinir
  const steer = (deg, tol, o) => Object.assign({ helm: true, key: 'tiller', want: deg, cam: null, hold: 2.5,
    check: () => Math.abs(twa() - deg) <= tol, task: () => `Rüzgâr ${Math.round(twa())}° · hedef ${deg}°` + (Math.abs(twa() - deg) <= tol ? ' · böyle tut' : ''),
    auto: () => steerTo(deg) }, o);
  // camadan vurma adımları (n: 1 ya da 2)
  const reefSteps = (n) => {
    const rk = n === 1 ? 'reef1' : 'reef2', m = REEF_MARK[n];
    return [
      laska('mainSheet', 0.92, { do: 'Ana ıskotayı laşka et', why: 'Yelken boşalsın. Yük altındaki yelken ne iner ne bağlanır. Tekneyi şimdilik flok yürütür.', cam: ['sheetBoom', 0.45, 0.5, 7.5, -1], label: ['sheetBoom', 'Ana ıskota'], check: () => L().mainSheet >= 0.85 && G.s.luffMain > 0.5, enter: () => { G.s.autoMain = false; } }),
      laska('vang', 0, { do: 'Pupa palangasını laşka et', why: 'Bumbanın ucu yükselebilsin: yeni köşe bumbaya inecek.', cam: ['vangBoom', 1.1, 0.3, 5.5, -1], label: ['vangBoom', 'Pupa palangası'] }),
      band('halyard', m - 0.055, m - 0.012, { do: `Mandarı laşka et: işaretin biraz altına, ${pct(m - 0.03)}`, why: `Yelken bir kat iner. ${n}. camadan işareti ${pct(m)}'te: halat bağlanabilsin diye biraz daha boş bırakılır.`, cam: ['mast', 1.0, 0.1, 13, 1], label: ['head', 'Mandar'],
        task: () => `Mandar ${pct(L().halyard)}` + (L().halyard < m - 0.055 ? ' · fazla indi: biraz çek' : L().halyard > m - 0.012 ? ' · biraz daha indir' : ' · tamam') }),
      kas(rk, 1, { do: `${n}. camadan halatını kas: sonuna kadar`, why: 'Yelkenin arka kenarındaki yeni köşeyi bumbaya indirir. Yarım kalırsa yelken torbalanır.', cam: ['boomEnd', 0.7, 0.35, 6, -1], label: ['boomEnd', `${n}. camadan halatı`] }),
      kas('halyard', m, { do: 'Mandarı sık', why: 'Yelkenin ön kenarı yeniden gerilsin. Camadan vuruluyken mandar işaretin üstüne çıkmaz: dayanınca dur.', cam: ['mast', 1.0, 0.1, 13, 1], label: ['head', 'Mandar'], check: () => L().halyard >= m - 0.006, task: () => `Mandar ${pct(L().halyard)}` }),
      kas('vang', 0.35, { do: 'Pupa palangasını al', why: 'Bumba yeniden aşağıda dursun.', cam: ['vangBoom', 1.1, 0.3, 5.5, -1], label: ['vangBoom', 'Pupa palangası'] }),
      trimMain({ do: 'Ana ıskotayı kas: turuncu çizgiye', why: 'Küçülen yelken dolsun. Tekne daha dik, dümen daha hafif, hız neredeyse aynı.', cam: ['mainMid', 0.9, 0.12, 13, 1], label: ['sheetBoom', 'Ana ıskota'] }),
    ];
  };

  let tacked = false, gybed = null, yawAcc = 0, yawPrev = 0, rudL = false, rudR = false, t0 = 0, heel0 = 0, bk = 'jibP', ot = 'jibS', wrongT = 0, wa = 'mainP', za = 'mainS', fw = 'jibP', fl = 'jibS';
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
    { id: 'tani', ad: 'Tekne ve ekran', alt: 'Kamera, halat şeridi, dümen', grup: 'Başlangıç', kur: { yer: 'bagli', wind: 11, lines: { mainSheet: 0.25, vang: 0.6 } },
      son: 'Ekranı tanıdın: şerit yukarı laşka, aşağı kas. Sırada ana yelkeni basmak var.',
      steps: [
        { info: true, cam: [null, 0.9, 0.14, 19], do: 'Bu tekne Meltem', why: '7,6 metrelik bir sloop: tek direk, iki yelken. Arkadaki ana yelken, öndeki flok. İkisi de şu an inik; tekne şamandıraya bağlı.' },
        { key: 'cam', do: 'Ekranı parmağınla sürükle', why: 'Kamera teknenin çevresinde döner. İki parmakla yaklaşıp uzaklaşırsın. Derslerde kamera ilgili halata kendisi bakar.',
          enter: () => { yawAcc = 0; yawPrev = G.cam.yaw; }, tick: () => { yawAcc += Math.abs(wrap(G.cam.yaw - yawPrev)); yawPrev = G.cam.yaw; },
          check: () => yawAcc > 0.7, task: () => 'Tekneyi çevir', auto: (dt) => { G.cam.yaw = wrap(G.cam.yaw + dt * 0.9); } },
        { info: true, cam: [null, 1.15, 0.1, 17], labels: 1, do: 'Teknenin parçaları', why: 'Direği teller tutar: önde baş ıstralya, arkada kıç ıstralya, yanlarda çarmıhlar. Ana yelkenin altındaki yatay direk bumbadır.' },
        { info: true, cam: [null, 0.8, 0.3, 12], labels: 2, do: 'Her halatın işi ayrı', why: 'Seyirde ekranda dört ana halat durur, öbürleri çekmecededir. Ezberleme: hepsinin dersi var, sırayla tek tek kullanacaksın.' },
        { info: true, cam: [null, 0.35, 0.25, 17], spot: 'dial', do: 'Rüzgâr kadranı', why: 'Yukarıdaki kadranda turuncu ok, rüzgârın tekneye geldiği yönü gösterir. Şu an tam pruvadan: şamandıradaki tekne hep rüzgâra bakar.' },
        laska('mainSheet', 0.95, { cam: ['sheetBoom', 0.5, 0.35, 7], label: ['sheetBoom', 'Ana ıskotalar'], do: 'Turuncu şeritlerden birini yukarı kaydır', why: 'Her şerit bir halattır. Bunlar ana yelkenin iki ıskotası: iskele ve sancak. Derslerde ikisi birlikte çalışır. Yukarı kaydırınca halat boşalır: buna laşka etmek denir.' }),
        kas('mainSheet', 0.25, { do: 'Şimdi aşağı çek', why: 'Aşağı çekince halat gelir: buna kasmak denir. Çek, bırak, yine çek: iki ıskota bumbayı ortada tutuyor. Beyaz çizgi turuncu çizgiye varınca tamam.' }),
        { key: 'tiller', cam: ['tiller', 0.35, 0.5, 5.5], label: ['tiller', 'Yeke'], do: 'Dümeni sağa, sonra sola kaydır', why: 'Alttaki sürgü dümendir. Tekne yol alırken onu çevirir; şu an bağlı olduğu için yalnız dümen oynar.',
          enter: () => { rudL = rudR = false; t0 = 0; }, tick: () => { if (G.s.rudderCmd > 0.5) rudR = true; if (G.s.rudderCmd < -0.5) rudL = true; },
          check: () => rudL && rudR, task: () => (rudL || rudR ? 'Şimdi öbür yana' : 'Sürgüyü tut ve kaydır'),
          auto: (dt) => { t0 += dt; G.s.rudderCmd = t0 < 1.2 ? 0.9 : t0 < 2.4 ? -0.9 : 0; } },
      ] },

    { id: 'mandar', ad: 'Mandar: ana yelkeni bas', alt: 'Mandar, ana ıskota, pupa palangası', grup: 'Başlangıç', kur: { yer: 'bagli', wind: 11, lines: { mainSheet: 0.25, vang: 0.6 } },
      son: 'Ana yelken basıldı. Yapraklıyor, çünkü tekne rüzgâra bakıyor ve ıskota boş: şamandırada yelken böyle durmalı.',
      steps: [
        { info: true, cam: ['mast', 0.9, 0.1, 13], rope: ['halyard'], label: ['halyardDeck', 'Mandar'], do: 'Mandar yelkeni direğe çeker', why: 'Direk tepesindeki makaradan geçip güverteye iner. Basmadan önce yelken serbest olmalı: iki hazırlık var.' },
        laska('mainSheet', 0.95, { cam: ['sheetBoom', 0.5, 0.35, 7], label: ['sheetBoom', 'Ana ıskota'], do: 'Ana ıskotaları laşka et', why: 'Bumba serbest sallansın. Iskotalar kasılıysa yelken yükselirken rüzgârla dolar, mandar ağırlaşır.' }),
        { key: 'drawer', label: null, rope: null, do: 'HALATLAR düğmesine dokun', why: 'Ekranda hep dört halat durur: iki ana ıskota, iki flok ıskotası. Mandar ve öbür halatlar bu çekmecededir. Sonraki derslerde çekmece kendisi açılır.',
          enter: () => G.ui.setDrawer(false), check: () => G.ui.drawerOpen(), task: () => 'Sağdaki düğme', auto: () => G.ui.setDrawer(true) },
        laska('vang', 0, { cam: ['vangBoom', 1.0, 0.22, 4.5], label: ['vangBoom', 'Pupa palangası'], do: 'Pupa palangasını laşka et', why: 'Palanga bumbayı aşağı çeker. Kasılıysa yelkenin arka kenarı gerilir, mandar son karışı çıkaramaz. Şeridi yukarı kaydır.' }),
        kas('halyard', 0.5, { cam: ['mast', 0.9, 0.1, 13], label: ['head', 'Mandar'], do: 'Mandarı çek: yelken yarıya', why: 'Çek, bırak, yine çek: gerçekte de kulaç kulaç alınır. Yelken direğe tırmanıyor.', task: () => `Yelken ${pct(L().halyard)}` }),
        kas('halyard', 1, { do: 'Devam et: tepeye kadar', why: 'Yelkenin ön kenarı gerilene kadar. Gevşek kalırsa yelken kırışır, tekne rüzgâra iyi çıkamaz.', check: () => L().halyard >= 0.985, task: () => `Yelken ${pct(L().halyard)}` }),
      ] },

    { id: 'sarma', ad: 'Sarma halatı: floku aç', alt: 'Sarma halatı', grup: 'Başlangıç', kur: { yer: 'bagliAna', wind: 11 },
      son: 'İki yelken de hazır. Flok ıskotaları boş olduğu için yapraklıyor: sırada onlar var.',
      steps: [
        { info: true, cam: ['furlDrum', 2.5, 0.25, 4.5], rope: ['furl'], label: ['furlDrum', 'Sarma tamburu'], do: 'Flok baş ıstralyaya sarılı durur', why: 'Dipteki tambura sarma halatı dolanır. Halat boşalınca flok açılır, çekilince geri sarılır.' },
        laska('furl', 0.5, { cam: ['jibMid', 2.25, 0.12, 10], label: ['furlDrum', 'Sarma halatı'], do: 'Sarma halatını laşka et: flok yarıya', why: 'Floku rüzgâr kendisi açar. Sen halatı kontrollü boşaltırsın.', task: () => `Flok ${pct(1 - L().furl)} açık` }),
        laska('furl', 0, { do: 'Tam aç', why: 'Flok ıskotaları boş, yelken yapraklıyor: şimdilik böyle kalsın.', check: () => L().furl <= 0.04, task: () => `Flok ${pct(1 - L().furl)} açık` }),
        kas('furl', 0.5, { do: 'Geri sar: halatı çek, yarıya', why: 'Sert havada floku böyle küçültürsün. Flok boşken kolay sarılır; doluyken halat çok ağırdır.', task: () => `Flok ${pct(1 - L().furl)} açık` }),
        laska('furl', 0, { do: 'Yeniden tam aç', why: 'Ayrılırken flokun tamamına ihtiyacın olacak.', check: () => L().furl <= 0.04, task: () => `Flok ${pct(1 - L().furl)} açık` }),
      ] },

    { id: 'ayrilis', ad: 'Flok ıskotaları ve ayrılış', alt: 'İskele ve sancak flok ıskotası, baş halatı', grup: 'Başlangıç', kur: { yer: 'bagliYelken', wind: 11, lines: { jibP: 1, jibS: 1, mainSheet: 0.95, vang: 0.2 } },
      son: 'Şamandıradan yelkenle ayrıldın. Dümeni şimdilik mürettebat tutuyor: sıradaki ders dümen.',
      // bk: faça yapılacak (o an rüzgârüstünde kalan) flok ıskotası, ot: öbürü. Şamandıradaki tekne salındığı için yan, adıma girerken seçilir.
      steps: [
        { info: true, cam: ['jibMid', 2.6, 0.3, 12], rope: ['jibP', 'jibS'], label: ['jibClew', 'Flok ıskotaları'], do: 'Flokun iki ıskotası var', why: 'Kırmızı izli iskeleye, yeşil izli sancağa gider. Seyirde yalnız rüzgâraltındaki çalışır, öbürü boş durur.' },
        { info: true, do: 'Plan: floku ters doldur, pruvayı çevir', why: 'Rüzgâra bakan tekne yürümez. Floku rüzgârın geldiği yanda kasarsan rüzgâr ters yüzüne vurur ve pruvayı öbür yana iter. Buna faça denir.' },
        kas(() => bk, 0.04, { enter: () => { bk = G.s.twa <= 0 ? 'jibP' : 'jibS'; ot = bk === 'jibP' ? 'jibS' : 'jibP'; wrongT = 0; }, rope: () => [bk],
          // flok faça olana kadar rüzgâr seçilen yanda kalsın: şamandırada salınan tekne, rüzgâr dönerse öbür yana geçmesin
          tick: (dt) => { const sv = G.s; if (sv.moored && L()[bk] > 0.1 && bkSide() * sv.twa < 6 * DEG) { sv.psi -= (bkSide() * 7 * DEG - sv.twa) * Math.min(1, dt * 1.5); sv.om *= 0.9; } }, label: () => ['jibClew', YAN2[bk] + ' flok ıskotası'],
          do: () => `${YAN2[bk]} flok ıskotasını kas: sonuna kadar`, why: () => `Rüzgâr şu an biraz ${DEN[bk]} geliyor. Flok ${DE[bk]} gerilir ve ters dolar; pruva yavaşça ${YE[ot]} düşmeye başlar. Yarım kasılırsa flok yalnız yapraklar.` }),
        { do: () => `Bekle: pruva ${YE[ot]} düşüyor`, why: () => `Kadrandaki turuncu ok ${YE[bk]} kayıyor. Tekne hâlâ şamandıraya bağlı.`, spot: 'dial', rope: () => [bk],
          check: () => bkSide() * G.s.twa / DEG > 9, hold: 0.3, task: () => { const v = Math.round(bkSide() * G.s.twa / DEG); return v >= 0 ? `Rüzgâr ${v}° ${DE[bk]} · 10° olunca hazır` : `Rüzgâr ${-v}° öbür yanda: pruva ters düşüyor`; }, fail: (dt) => wrongSide(dt) },
        { key: 'action', cam: ['bowCleat', 2.65, 0.3, 6.5], rope: ['moor'], label: ['bowCleat', 'Baş halatı'], do: 'Baş halatını mola et', why: 'Tekneyi şamandıraya bağlayan halat. Soldaki turuncu düğmeye dokun: bırakınca serbestsin.', check: () => !G.s.moored, task: () => 'Düğmeye dokun', auto: () => { G.castOff(); } },
        { cam: ['jibMid', 2.6, 0.3, 12], rope: () => [bk], label: ['jibClew', 'Flok faça'], do: 'Bekle: pruva 50° düşsün', why: 'Faça flok tekneyi döndürmeye devam ediyor. Erken bırakırsan pruva rüzgâra geri döner.', spot: 'dial', check: () => twa() >= 48, hold: 0.2, task: () => `${Math.round(twa())}° · 50° olunca sıra sende` },
        laska(() => bk, 1, { pilot: 60, cam: ['jibMid', 2.6, 0.3, 12], label: () => ['jibClew', YAN2[bk] + ' flok ıskotası'], do: () => `${YAN2[bk]} ıskotayı laşka et`, why: () => `Faça bitti. Flok rüzgâraltına, ${YE[ot]} geçsin.`, check: () => L()[bk] >= 0.9 }),
        trimJib({ key: () => ot, dir: () => dirTo(ot, G.s.jibIdeal, 0.06), label: () => ['jibClew', YAN2[ot] + ' flok ıskotası'], check: () => G.s.luffJib < 0.4 && Math.abs(L()[ot] - G.s.jibIdeal) < 0.09, auto: (dt) => { pullTo(ot, G.s.jibIdeal, dt); },
          show: '', do: () => `${YAN2[ot]} flok ıskotasını kas`, why: 'Yapraklama bitene kadar, turuncu çizgiye. Flok doldu: tekne yürümeye başlıyor.' }),
        trimMain({ show: '', cam: ['sheetBoom', 0.45, 0.5, 7.5, -1], label: ['sheetBoom', 'Ana ıskota'], do: 'Ana ıskotayı kas', why: 'Ana yelken de dolsun. Turuncu çizgi o anki en iyi yeri gösterir.', check: () => mainOK() && kn() > 1.8 }),
      ] },

    { id: 'dumen', ad: 'Dümen: orsa ve boca', alt: 'Dümen', grup: 'Seyir', kur: { yer: 'seyir', twa: 90, wind: 11, oto: 'ana flok ince' },
      son: 'Rüzgâra dönmek orsa, rüzgârdan kaçmak boca. Bundan sonraki derslerde dümeni mürettebat tutar, sen her seferinde tek halatla ilgilenirsin.',
      steps: [
        { info: true, cam: null, spot: 'dial', do: 'Dümen sende, yelkenler mürettebatta', why: 'Kadrandaki turuncu ok rüzgârın geldiği yönü gösterir. Şu an 90°: rüzgâr tam yandan. Bu seyrin adı apaz.' },
        steer(45, 7, { do: 'Orsa et: rüzgâra dön, 45°', why: 'Sürgüyü okun gösterdiği yana kaydır ve kadranı izle. Tekne rüzgâra döndükçe mürettebat yelkenleri kasar.' }),
        steer(22, 6, { hold: 0.5, check: () => twa() < 28, do: 'Daha da orsa: rüzgârın gözüne gir', why: '30°\'nin altında yelkenler yapraklar, tekne yavaşlar. Hiçbir yelkenli rüzgâra karşı gidemez: burası ölü bölge.', task: () => `Rüzgâr ${Math.round(twa())}° · ${kn().toFixed(1)} kn` }),
        steer(45, 8, { hold: 2, check: () => Math.abs(twa() - 45) <= 8 && kn() > 2.5, do: 'Boca et: 45°\'ye geri dön', why: 'Yelkenler dolar, tekne yeniden hızlanır. Orsa seyri budur: rüzgâra gidilebilen en yakın açı.', task: () => `Rüzgâr ${Math.round(twa())}° · ${kn().toFixed(1)} kn` }),
        steer(90, 9, { do: 'Boca et: apaz, 90°', why: 'Rüzgâr tam yandan. Mürettebat ıskotaları laşka ediyor. En rahat, en hızlı seyir.' }),
        steer(135, 10, { do: 'Daha boca: geniş apaz, 135°', why: 'Rüzgâr arka omuzluktan. Tekne dikleşir, rüzgâr hafiflemiş gibi gelir: onunla birlikte gidiyorsun.' }),
        steer(90, 9, { hold: 2, do: 'Orsa et: apaza dön, 90°', why: 'Son bir kez: rüzgâra dönmek orsa, rüzgârdan kaçmak boca.' }),
      ] },

    { id: 'anaiskota', ad: 'Ana ıskota', alt: 'Ana ıskota', grup: 'Seyir', kur: { yer: 'seyir', twa: 90, wind: 11, oto: 'flok ince' }, show: 'trim',
      son: 'Kural tek: yapraklayana kadar laşka et, yapraklama bitene kadar kas. Rota değiştikçe ıskota da değişir.',
      steps: [
        { info: true, cam: ['sheetBoom', 0.45, 0.5, 7.5, -1], rope: ['mainSheet'], label: ['sheetBoom', 'Ana ıskota'], do: 'Ana ıskotalar bumbanın açısını ayarlar', why: 'Yelken rüzgâra doğru açıda durursa çeker. İki ıskota bu derste birlikte çalışır: hangisini çeksen öbürünü ekip alır. Sen yalnız açıya bak.' },
        laska('mainSheet', 0.95, { do: 'Laşka et: yelken yapraklasın', why: 'Bumba dışarı açılır. Yelkenin ön kenarı önce titrer, sonra bütün yelken çırpar: güç gitti, tekne yavaşlıyor.', check: () => G.s.luffMain > 0.6, hold: 0.8, task: () => (G.s.luffMain > 0.6 ? 'Yapraklıyor' : 'Devam et') + ` · ${kn().toFixed(1)} kn` }),
        trimMain({ do: 'Kas: yapraklama bitsin', why: 'Yelken dolduğu an doğru yerdesin. Şeritteki turuncu çizgi orayı gösterir; soldaki ANA yazısı "iyi" olur.' }),
        kas('mainSheet', () => Math.max(0.05, G.s.sheetIdeal - 0.24), { do: 'Fazla kas', why: 'En sık yapılan hata. Yelken dolu görünür ama hava arkasından kopar: tekne yatar ve yavaşlar.', check: () => L().mainSheet < G.s.sheetIdeal - 0.17, hold: 1, task: () => `${kn().toFixed(1)} kn · yatma ${heel()}°` }),
        trimMain({ do: 'Turuncu çizgiye kadar laşka et', why: 'Kuşkudaysan laşka et: yapraklama sınırını bul, oradan bir tutam kas.' }),
        trimMain({ pilot: 135, cam: ['sheetBoom', 0.3, 0.55, 10, -1], do: 'Tekne boca ediyor: ıskotayı laşka et', why: 'Rüzgâr arkaya geçtikçe bumba açılır. Turuncu çizgi kayıyor: onu izle.', check: () => Math.abs(twa() - 135) < 10 && mainOK(), hold: 2 }),
        trimMain({ pilot: 45, cam: ['sheetBoom', 0.45, 0.5, 7.5, -1], do: 'Tekne orsa ediyor: ıskotayı kas', why: 'Orsada bumba neredeyse ortadadır. Yük arttıkça halat ağırlaşır: kısa kısa çek.', check: () => Math.abs(twa() - 45) < 8 && mainOK(), hold: 2 }),
      ] },

    { id: 'ikiana', ad: 'İki ana ıskota: iskele ve sancak', alt: 'İskele ana ıskota, sancak ana ıskota', grup: 'Seyir', kur: { yer: 'seyir', twa: 60, wind: 11, oto: 'flok ince' },
      son: 'Yelkeni rüzgârüstündeki ıskota taşır. Rüzgâraltındaki kasılınca bumba o yanda tutulur, ikisi kasılınca kilitlenir. Açmak için ikisi de boşlanır.',
      // wa: bumbayı tutan (rüzgârüstündeki), za: boştaki (rüzgâraltındaki) ıskota; derse girerken seçilir
      steps: [
        { info: true, cam: ['sheetBoom', 0.12, 0.5, 6.5], rope: ['mainP', 'mainS'], label: ['sheetBoom', 'İki ana ıskota'], enter: () => { wa = G.s.mainKey; za = wa === 'mainP' ? 'mainS' : 'mainP'; G.s.autoMain = false; }, do: 'Bumbaya iki ıskota bağlı', why: () => `Biri iskeleye, biri sancağa iner. Yelken şu an ${YAN[za]} yanda; onu ${YAN[wa]} ıskota tutuyor, ${YAN[za]} ıskota boşta.` },
        kas(() => za, 0, { rope: () => [za], label: () => [za === 'mainP' ? 'anaP' : 'anaS', YAN2[za] + ' ana ıskota'], do: () => `${YAN2[za]} ana ıskotayı kas: sonuna kadar`, why: 'Bumba aşağı çekilir ve kilitlenir: iki yandan da tutuluyor. Orsada, limanda ve camadan vururken bumba böyle sabitlenir.' }),
        laska(() => wa, 0.75, { rope: () => [wa], label: () => [wa === 'mainP' ? 'anaP' : 'anaS', YAN2[wa] + ' ana ıskota'], do: () => `${YAN2[wa]} ana ıskotayı boşla`, why: () => `Bumba açılmıyor: ${YAN[za]} ıskota onu ${YAN[za]} yanda tutuyor. Yelkeni bir yanda tutmak istersen o yandakini kasarsın.` }),
        laska(() => za, 0.75, { rope: () => [za], label: () => [za === 'mainP' ? 'anaP' : 'anaS', YAN2[za] + ' ana ıskota'], do: () => `Şimdi ${YAN[za]} ana ıskotayı da boşla`, why: 'Yelken açılıyor ve yapraklıyor. Boca ederken iki ıskotayı da boşlamak gerekir.', check: () => L()[za] >= 0.72 && G.s.luffMain > 0.5 }),
        kas(() => wa, 0, { rope: () => [wa], label: () => [wa === 'mainP' ? 'anaP' : 'anaS', YAN2[wa] + ' ana ıskota'], do: () => `${YAN2[wa]} ana ıskotayı kas: sonuna kadar`, why: 'Bumba ortaya gelir, sonra rüzgârüstüne geçer. Hafif havada orsada yelkeni ortada tutmak için böyle çekilir.', check: () => L()[wa] <= 0.04 }),
        trimMain({ do: 'İkisini birlikte ayarla: turuncu çizgiye', why: 'Derste öbür ıskotayı yine ekip alıyor. Serbest seyirde ikisi de sende olacak.', cam: ['sheetBoom', 0.45, 0.5, 7.5, -1], label: ['sheetBoom', 'Ana ıskotalar'], enter: () => { L().mainSheet = 0.12; } }),
      ] },

    { id: 'floktrim', ad: 'Flok ıskotası: trim', alt: 'Çalışan flok ıskotası', grup: 'Seyir', kur: { yer: 'seyir', twa: 90, wind: 11, oto: 'ana ince' }, show: 'trim',
      son: 'Flok da aynı kuralla trim edilir. Önce flok, sonra ana yelken: çünkü flokun arkasından çıkan hava ana yelkene gelir.',
      steps: [
        { info: true, cam: ['jibMid', 2.3, 0.15, 10, 1], rope: () => [lee()], label: () => ['jibClew', YAN2[lee()] + ' flok ıskotası'], do: () => `Çalışan ıskota rüzgâraltındaki: ${YAN[lee()]}`, why: 'Rüzgâr öbür yandan geliyor, flok bu yana açılmış. Rüzgârüstündeki ıskota boş durur, ona dokunulmaz.' },
        laska(lee, 0.9, { do: () => `${YAN2[lee()]} flok ıskotasını laşka et`, why: 'Flok yapraklasın. Ön kenarı titrer, sonra bütün yelken çırpar.', check: () => G.s.luffJib > 0.6, hold: 0.8, task: () => (G.s.luffJib > 0.6 ? 'Yapraklıyor' : 'Devam et') + ` · ${kn().toFixed(1)} kn` }),
        trimJib({ do: 'Kas: yapraklama bitsin', why: 'Turuncu çizgiye kadar. Soldaki FLOK yazısı "iyi" olur.' }),
        kas(lee, () => Math.max(0, G.s.jibIdeal - 0.24), { do: 'Fazla kas', why: 'Fazla kasılı flok ana yelkenin arkasına hava basar: ana yelkenin ön kenarı ters dolar, tekne yavaşlar.', check: () => L()[lee()] < G.s.jibIdeal - 0.15, hold: 1, task: () => `${kn().toFixed(1)} kn` }),
        trimJib({ do: 'Turuncu çizgiye kadar laşka et', why: 'Doğru trimde flokun ön kenarındaki kurdeleler iki yüzde de düz akar.' }),
        trimJib({ pilot: 45, do: 'Tekne orsa ediyor: floku kas', why: 'Orsada flok neredeyse sonuna kadar kasılır. Dolu yelkenin halatı ağırdır: gerçekte burada vinç kolu kullanılır.', check: () => Math.abs(twa() - 45) < 8 && jibOK(), hold: 2 }),
      ] },

    { id: 'tramola', ad: 'Tramola', alt: 'Dümen, iki flok ıskotası', grup: 'Seyir', kur: { yer: 'seyir', twa: 45, wind: 11, oto: 'ana ince' },
      son: 'Tramola: dümen, eski ıskota, yeni ıskota. Rüzgâra karşı bir yere böyle zikzak çizerek gidilir.',
      steps: [
        { info: true, cam: null, do: 'Tramola: pruvayı rüzgârdan geçirmek', why: 'Tekne orsada. Dönünce flok öbür yana geçer: eski ıskota bırakılır, yenisi alınır. Ana yelken kendisi geçer.' },
        ...[0, 1].flatMap((n) => [
          { helm: true, key: 'tiller', cam: null, tdir: () => Math.sign(G.s.twa), do: n ? 'Bir tramola daha: dümeni rüzgâra kır' : 'Dümeni rüzgâra kır ve tut', why: n ? 'Aynı sıra: dümen, eski ıskota, yeni ıskota.' : 'Sürgüyü okun yönünde sonuna kadar kaydır. Pruva rüzgârdan geçene kadar bırakma.',
            enter: () => { tacked = false; t0 = side(); }, check: () => tacked || (side() !== t0 && twa() > 25), hold: 0.1, task: () => `Rüzgâr ${Math.round(twa())}°`,
            onTack: () => { G.pilot = { twa: 50, side: -t0 }; }, auto: () => { G.s.rudderCmd = t0; }, label: null },
          laska(() => (side() > 0 ? 'jibS' : 'jibP'), 1, { cam: ['jibMid', 2.5, 0.25, 11], pilot: 50, label: () => ['jibClew', 'Flok: eski ıskota ' + YAN[side() > 0 ? 'jibS' : 'jibP']], do: () => `Eski ıskotayı laşka et: ${YAN[side() > 0 ? 'jibS' : 'jibP']}`, why: 'Flok ters doldu, pruvayı itiyor: dönüşe yardım etti. Şimdi bırak, yeni yana geçsin.', check: () => L()[side() > 0 ? 'jibS' : 'jibP'] >= 0.9 }),
          trimJib({ show: '', pilot: 50, label: () => ['jibClew', 'Flok: yeni ıskota ' + YAN[lee()]], do: () => `Yeni ıskotayı kas: ${YAN[lee()]}`, why: 'Yelken dolmadan hızlı al: boşken hafiftir, dolunca ağırlaşır.', hold: 1 }),
          { pilot: 45, cam: null, label: null, do: 'Bekle: tekne hızlansın', why: 'Tramolada tekne yol kaybeder. Yeniden hızlanmadan ikinci tramolaya girilmez.', check: () => kn() > 3.4 && Math.abs(twa() - 45) < 9, hold: 1.5, task: () => `${kn().toFixed(1)} kn` },
        ]),
      ] },

    { id: 'kavanca', ad: 'Kavança', alt: 'Dümen, ana ıskota', grup: 'Seyir', kur: { yer: 'seyir', twa: 150, wind: 11, oto: 'flok ince' },
      son: 'Kavançada önce ıskota alınır, sonra dönülür, bumba geçince ıskota bırakılır. Sert havada kavança yerine tramola atmak daha güvenlidir.',
      steps: [
        { info: true, cam: null, do: 'Kavança: kıçı rüzgârdan geçirmek', why: 'Rüzgâr arkadan. Dönünce bumba bir yandan öbür yana savrulur. Iskota laşkayken yapılırsa bütün hızıyla geçer: tehlikelidir.' },
        kas('mainSheet', 0.38, { cam: ['sheetBoom', 0.3, 0.55, 10, -1], label: ['sheetBoom', 'Ana ıskota'], do: 'Ana ıskotayı ortaya al', why: 'Bumba ortaya yaklaşsın: geçeceği yol kısalır, darbe küçülür. Halat ağır: kısa kısa çek.', check: () => L().mainSheet <= 0.42, enter: () => { G.s.autoMain = false; } }),
        { helm: true, key: 'tiller', cam: [null, 0.2, 0.4, 15], tdir: () => -Math.sign(G.s.twa), do: 'Dümeni rüzgârdan kaçır ve tut', why: 'Sürgüyü okun yönünde kaydır. Kıç rüzgârdan geçecek; bumba geçene kadar bırakma.',
          enter: () => { gybed = null; t0 = side(); }, check: () => gybed !== null, hold: 0.1, task: () => `Rüzgâr ${Math.round(twa())}°`,
          label: null, onGybe: () => { G.pilot = { twa: 150, side: -t0 }; }, auto: () => { G.s.rudderCmd = -t0; },
          done: () => { if (gybed >= 0.75) G.say('Bumba sert geçti: ıskota yeterince alınmamıştı.', 'warn', 3.5); } },
        trimMain({ cam: ['sheetBoom', 0.3, 0.55, 10, -1], label: ['sheetBoom', 'Ana ıskota'], do: 'Bumba geçti: ıskotayı hemen laşka et', why: 'Yelken yeni yanda açılsın: turuncu çizgiye kadar.' }),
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
        kas('preventer', 1, { cam: [null, 0.5, 0.4, 14], label: ['boomEnd', 'Bumba önleyici'], do: 'Bumba önleyiciyi bağla', why: 'Bumbanın ucundan başa giden halat. Dalgada dümen kaçsa bile bumba karşıya savrulamaz.', check: () => L().preventer >= 0.95 }),
        laska('preventer', 0, { do: 'Bumba önleyiciyi çöz', why: 'Kavança atmadan ya da orsaya dönmeden önce mutlaka çözülür.', check: () => L().preventer <= 0.05 }),
        { key: 'action', cam: [null, 2.75, 0.18, 15], label: null, do: 'Gönderi çıkar', why: 'Ayı bacağı bozulurken önce gönder çıkar.', enter: () => { G.aksiyon = { ad: 'Gönderi çıkar', f: () => { G.s.gonder = 0; } }; }, exit: () => { G.aksiyon = null; }, check: () => G.s.gonder === 0, hold: 0.3, task: () => 'Düğmeye dokun', auto: () => { G.s.gonder = 0; } },
        laska(() => fw, 1, { rope: () => [fw], label: () => ['jibClew', YAN2[fw] + ' flok ıskotası'], do: () => `${YAN2[fw]} flok ıskotasını boşla`, why: 'Flok yeniden geçebilsin.', check: () => L()[fw] >= 0.93 }),
        kas(() => fl, 0.35, { rope: () => [fl], pilot: 150, label: () => ['jibClew', YAN2[fl] + ' flok ıskotası'], do: () => `${YAN2[fl]} flok ıskotasını al`, why: 'Tekne geniş apaza dönüyor: iki yelken yeniden aynı yanda çalışır.', check: () => L()[fl] <= 0.62 && twa() < 158 && G.s.jib * G.s.boom > 0 }),
      ] },

    { id: 'araba', ad: 'Iskota arabası', alt: 'Iskota arabası', grup: 'İnce ayar', kur: { yer: 'seyir', twa: 45, wind: 17, tekne: 'b104', oto: 'ana flok', lines: { traveler: 0, backstay: 0.5, outhaul: 0.7, cunningham: 0.5, vang: 0.4 } },
      son: 'Sağanakta arabayı indirmek, ıskotayla oynamaktan daha temiz bir yoldur: yelkenin biçimi bozulmaz, yalnız açısı açılır.',
      steps: [
        { info: true, cam: ['car', 0.35, 0.55, 6.5, -1], rope: ['traveler'], label: ['car', 'Iskota arabası'], do: 'Bu ders LODOS\'ta: rayı ve arabası olan tekne', why: 'Burada ana ıskota tek halattır, iki ucu iki yana iner; hangisini çeksen aynıdır. Bumbanın yerini ıskotanın bağlı olduğu araba belirler. Rüzgâr 17 knot, tekne fazla yatıyor.' },
        laska('traveler', 0.72, { enter: () => { G.s.autoMain = false; heel0 = heel(); }, do: 'Arabayı laşka et: rüzgâraltına insin', why: 'Bumba dışarı açılır, yelkenin biçimi aynı kalır. Tekne dikleşir, dümen hafifler.', task: () => `Bumba ${Math.round(Math.abs(G.s.boom) / DEG)}° · yatma ${heel()}°` }),
        { do: 'Bekle: tekne dikleşiyor', why: 'Bumba açıldı, yelken rüzgârı biraz boşaltıyor. Hız az düşer, yatma belirgin azalır.', check: () => true, hold: 5, task: () => `Yatma ${heel0}° idi · şimdi ${heel()}° · ${kn().toFixed(1)} kn` },
        kas('traveler', 0, { do: 'Arabayı geri ortaya al', why: 'Rüzgâr hafifleyince araba ortaya gelir: tam güç.', check: () => L().traveler <= 0.05, task: () => `Bumba ${Math.round(Math.abs(G.s.boom) / DEG)}° · yatma ${heel()}°` }),
      ] },

    { id: 'kicistralya', ad: 'Kıç ıstralya gergisi', alt: 'Kıç ıstralya gergisi', grup: 'İnce ayar', kur: { yer: 'seyir', twa: 45, wind: 17, oto: 'ana flok', lines: { backstay: 0.15, traveler: 0, outhaul: 0.7, cunningham: 0.5, vang: 0.4 } }, show: 'trim',
      son: 'Kıç ıstralya: sert havada kas, hafif havada laşka et. İki yelkeni birden düzleştiren tek halat.',
      steps: [
        { info: true, cam: ['backTackle', 0.5, 0.45, 5.5, -1], rope: ['backstay'], label: ['backTackle', 'Kıç ıstralya gergisi'], do: 'Kıç ıstralya direği arkadan tutar', why: 'Gergisi kasılınca direğin tepesi geriye, ortası öne eğilir: ana yelken düzleşir. Baş ıstralya da gerilir: flok da düzleşir.' },
        kas('backstay', 0.85, { cam: ['mast', 1.5, 0.06, 15, 1], do: 'Kas: yelkenler düzleşsin', why: 'Düz yelken az güç üretir. Sert havada tekne az yatar, rüzgâra daha yakın gider. Soldaki TORBA değeri küçülüyor.', task: () => `Gergi ${pct(L().backstay)} · ana yelken torbası ${pct(G.s.depthUp)} · flok ${pct(G.s.depthJib)}` }),
        laska('backstay', 0.15, { do: 'Laşka et: yelkenler torbalansın', why: 'Torbalı yelken güçlüdür: hafif havanın ve dalgalı denizin ayarı.', task: () => `Gergi ${pct(L().backstay)} · ana yelken torbası ${pct(G.s.depthUp)} · flok ${pct(G.s.depthJib)}` }),
        kas('backstay', 0.7, { do: 'Bu rüzgâr için yeniden kas', why: '17 knotta doğru ayar kasılıdır. Böyle bırak.', task: () => `Gergi ${pct(L().backstay)} · torba ${pct(G.s.depthUp)}` }),
      ] },

    { id: 'altabaso', ad: 'Alt yaka', alt: 'Alt yaka gergisi', grup: 'İnce ayar', kur: { yer: 'seyir', twa: 45, wind: 17, oto: 'ana flok', lines: { outhaul: 0.3, backstay: 0.7, traveler: 0, cunningham: 0.5, vang: 0.4 } }, show: 'trim',
      son: 'Alt yaka: orsada ve sert havada kasılı, geniş seyirde ve hafif havada laşka.',
      steps: [
        { info: true, cam: ['clew', 0.6, 0.35, 5.5, -1], rope: ['outhaul'], label: ['clew', 'Alt yaka gergisi'], do: 'Alt yaka gergisi yelkenin eteğini bumba boyunca gerer', why: 'Yelkenin arka alt köşesini bumbanın ucuna doğru çeker. Yelkenin alt üçte birinin torbasını ayarlar.' },
        kas('outhaul', 0.9, { do: 'Kas: etek düzleşsin', why: 'Köşe bumbanın ucuna gider, yelkenin altı tahta gibi olur. Sert havada güç azalır, tekne dikleşir.', task: () => `Alt yaka ${pct(L().outhaul)} · alt torba ${pct(G.s.depthLow)}` }),
        laska('outhaul', 0.3, { do: 'Laşka et: etek torbalansın', why: 'Yelkenin altı kepçe gibi açılır: daha çok güç. Geniş seyirlerde ve hafif havada böyle durur.', task: () => `Alt yaka ${pct(L().outhaul)} · alt torba ${pct(G.s.depthLow)}` }),
        kas('outhaul', 0.8, { do: 'Bu rüzgâr için yeniden kas', why: '17 knot orsada doğru ayar kasılıdır.', task: () => `Alt yaka ${pct(L().outhaul)} · alt torba ${pct(G.s.depthLow)}` }),
      ] },

    { id: 'kaningam', ad: 'Kaningam', alt: 'Kaningam', grup: 'İnce ayar', kur: { yer: 'seyir', twa: 45, wind: 17, oto: 'ana flok', lines: { cunningham: 0, backstay: 0.7, outhaul: 0.8, traveler: 0, vang: 0.4 } }, show: 'trim',
      son: 'Kaningam torbanın derinliğini değil yerini ayarlar: rüzgâr sertleştikçe kasılır.',
      steps: [
        { info: true, cam: ['cunn', 1.2, 0.3, 5, -1], rope: ['cunningham'], label: ['cunn', 'Kaningam'], do: 'Kaningam yelkenin ön kenarını aşağı çeker', why: 'Rüzgâr sertleşince yelkenin torbası arkaya kayar: tekne orsaya kaçmak ister, dümen ağırlaşır. Kaningam torbayı öne geri getirir.' },
        kas('cunningham', 0.8, { do: 'Kas: torba öne gelsin', why: 'Ön kenar gerilir, kırışıklar gider, torbanın en derin yeri direğe yaklaşır.', task: () => `Kaningam ${pct(L().cunningham)} · torba yeri ${pct(G.s.draft)}` + (G.s.draft > 0.49 ? ' · geride' : ' · ortada') }),
        laska('cunningham', 0, { do: 'Laşka et', why: 'Torba yeniden arkaya kayıyor. Hafif havada sorun olmaz: kaningam boş durur.', check: () => L().cunningham <= 0.05, task: () => `Kaningam ${pct(L().cunningham)} · torba yeri ${pct(G.s.draft)}` + (G.s.draft > 0.49 ? ' · geride' : ' · ortada') }),
        kas('cunningham', 0.7, { do: 'Bu rüzgâr için yeniden kas', why: '17 knotta kaningam kasılı durur.', task: () => `Kaningam ${pct(L().cunningham)} · torba yeri ${pct(G.s.draft)}` }),
      ] },

    { id: 'baski', ad: 'Pupa palangası', alt: 'Pupa palangası', grup: 'İnce ayar', kur: { yer: 'seyir', twa: 135, wind: 12, oto: 'ana flok', lines: { vang: 0.5, backstay: 0.2, outhaul: 0.4, cunningham: 0, traveler: 0 } }, show: 'trim',
      son: 'Geniş seyirlerde yelkenin tepesini pupa palangası tutar. Orsada bu işi ıskota yapar; palanga yalnız boşunu alır.',
      steps: [
        { info: true, cam: ['vangBoom', 1.1, 0.3, 5.5, -1], rope: ['vang'], label: ['vangBoom', 'Pupa palangası'], do: 'Pupa palangası bumbayı aşağı tutar', why: 'Tekne geniş apazda, ıskota laşka. Iskota artık bumbayı aşağı çekemez: bu iş yalnız palangaya kalır.' },
        laska('vang', 0, { cam: ['mainMid', 0.12, 0.3, 14], do: 'Tam laşka et', why: 'Bumbanın ucu havaya kalkar, yelkenin tepesi öne doğru açılır ve rüzgârı boşaltır. Soldaki BURK. değeri büyüyor.', check: () => L().vang <= 0.04, task: () => `Palanga ${pct(L().vang)} · burkulma ${Math.round(G.s.twist)}°` }),
        { key: 'vang', dir: () => (twD() > 4 ? 1 : twD() < -3 ? -1 : 0), check: () => twD() <= 4 && twD() >= -3, hold: 1.5, do: 'Kas: tepe kapansın', why: 'BURK. yeşile dönünce dur. Fazlası tepeyi kapatır, hava kopar: o zaman biraz laşka et.',
          task: () => `Burkulma ${Math.round(G.s.twist)}°` + (twD() > 4 ? ' · tepe açık: kas' : twD() < -3 ? ' · fazla kapalı: laşka et' : ' · iyi: böyle tut'),
          auto: (dt) => { const d = twD(); if (d > 3) G.haul('vang', 0.3 * dt); else if (d < -2) G.haul('vang', -0.3 * dt); } },
      ] },

    { id: 'camadan1', ad: 'Camadan vurmak', alt: 'Ana ıskotalar, palanga, mandar, 1. camadan halatı', grup: 'Sert hava', kur: { yer: 'seyir', twa: 60, wind: 21, oto: 'ana flok', lines: { backstay: 0.85, outhaul: 0.9, cunningham: 0.7, traveler: 0, vang: 0.35 } },
      son: 'Sıra hep aynı: boşalt, indir, bağla, ger, doldur. Altın kural: camadan aklına geldiği an vurulur.',
      steps: [
        { info: true, cam: [null, 0.9, 0.2, 16, 1], do: 'Rüzgâr 21 knot: yelken fazla geliyor', why: 'Camadan vurmak ana yelkeni küçültmektir. Yedi kısa adım var; her birinde tek halat. Tekne dar apazda, dümen mürettebatta.' },
        ...reefSteps(1),
      ] },

    { id: 'flokkucult', ad: 'Floku küçültmek', alt: 'Flok ıskotası, sarma halatı', grup: 'Sert hava', kur: { yer: 'seyir', twa: 60, wind: 24, reef: 1, oto: 'ana', lines: { halyard: REEF_MARK[1], reef1: 1, backstay: 0.9, outhaul: 0.9, cunningham: 0.8, traveler: 0, vang: 0.35 } },
      son: 'Yelkenler birlikte küçülür: yalnız ana yelken küçülürse tekne dengesini kaybeder, pruva rüzgârdan kaçmak ister.',
      steps: [
        { info: true, cam: ['jibMid', 2.3, 0.15, 10, 1], rope: ['furl'], label: ['jibMid', 'Flok'], do: 'Rüzgâr 24 knot: flok da küçülmeli', why: 'Sarma halatıyla floku istediğin kadar sararsın. Dolu yelken sarılmaz: önce ıskotası boşaltılır.' },
        laska(lee, 0.85, { label: () => ['jibClew', YAN2[lee()] + ' flok ıskotası'], do: () => `${YAN2[lee()]} flok ıskotasını laşka et`, why: 'Flok yapraklasın, yükü kalksın.', check: () => G.s.luffJib > 0.6, hold: 0.6, task: () => (G.s.luffJib > 0.6 ? 'Yapraklıyor' : 'Devam et') }),
        band('furl', 0.36, 0.5, { label: ['furlDrum', 'Sarma halatı'], do: 'Sarma halatını çek: flok yarıya yakın sarılsın', why: 'Tambur döner, flok baş ıstralyaya dolanır. Turuncu çizgide dur.', task: () => `Flok ${pct(1 - L().furl)} açık` + (L().furl > 0.5 ? ' · fazla sardın: biraz laşka et' : L().furl < 0.36 ? ' · biraz daha sar' : ' · tamam') }),
        trimJib({ show: '', label: () => ['jibClew', YAN2[lee()] + ' flok ıskotası'], do: 'Flok ıskotasını yeniden kas', why: 'Küçülen flok dolsun. Tekne daha dik ve daha rahat.' }),
      ] },

    { id: 'camadan2', ad: 'İkinci camadan', alt: 'Mandar, 2. camadan halatı', grup: 'Sert hava', kur: { yer: 'seyir', twa: 60, wind: 27, reef: 1, oto: 'ana flok', lines: { halyard: REEF_MARK[1], reef1: 1, furl: 0.43, backstay: 0.9, outhaul: 0.9, cunningham: 0.8, traveler: 0, vang: 0.35 } },
      son: 'İki camadanla ana yelken yarıya indi. Bundan sertinde limanda olmak gerekir.',
      steps: [
        { info: true, cam: [null, 0.9, 0.2, 16, 1], do: 'Rüzgâr 27 knot: ikinci camadan', why: 'Aynı yedi adım, bu kez ikinci işaret ve ikinci halat. Birinci camadan halatı yerinde kalır.' },
        ...reefSteps(2),
      ] },

    { id: 'cozmek', ad: 'Camadanı çözmek', alt: 'Camadan halatları, mandar, sarma halatı', grup: 'Sert hava', kur: { yer: 'seyir', twa: 60, wind: 11, reef: 2, oto: 'flok', lines: { halyard: REEF_MARK[2], reef1: 1, reef2: 1, furl: 0.43, backstay: 0.2, outhaul: 0.5, cunningham: 0, traveler: 0, vang: 0.35 } },
      son: 'Tam yelkene döndün. Çözmek, vurmanın tersidir: boşalt, halatları bırak, bas, doldur.',
      steps: [
        { info: true, cam: [null, 0.9, 0.2, 16, 1], do: 'Rüzgâr 11 knota düştü: tam yelkene dön', why: 'Küçük yelkenle tekne ağır kalır. Camadan ters sırayla çözülür.' },
        laska('mainSheet', 0.92, { cam: ['sheetBoom', 0.45, 0.5, 7.5, -1], label: ['sheetBoom', 'Ana ıskota'], do: 'Ana ıskotayı laşka et', why: 'Yelken boşalsın.', check: () => L().mainSheet >= 0.85 && G.s.luffMain > 0.5, enter: () => { G.s.autoMain = false; } }),
        laska('vang', 0, { cam: ['vangBoom', 1.1, 0.3, 5.5, -1], label: ['vangBoom', 'Pupa palangası'], do: 'Pupa palangasını laşka et', why: 'Bumba serbest kalsın.' }),
        laska('reef2', 0, { cam: ['boomEnd', 0.7, 0.35, 6, -1], label: ['boomEnd', '2. camadan halatı'], do: '2. camadan halatını laşka et', why: 'Önce üstteki kat bırakılır.', check: () => L().reef2 <= 0.04 }),
        laska('reef1', 0, { label: ['boomEnd', '1. camadan halatı'], do: '1. camadan halatını laşka et', why: 'Sonra alttaki kat.', check: () => L().reef1 <= 0.04 }),
        kas('halyard', 1, { cam: ['mast', 1.0, 0.1, 13, 1], label: ['head', 'Mandar'], do: 'Mandarı tepeye kadar bas', why: 'Halatlar boşaldı: mandar artık işaretlerin üstüne çıkar.', check: () => L().halyard >= 0.985, task: () => `Yelken ${pct(L().halyard)}` }),
        laska('furl', 0, { cam: ['jibMid', 2.3, 0.15, 10, 1], label: ['furlDrum', 'Sarma halatı'], do: 'Sarma halatını laşka et: flok tam açılsın', why: 'Flokun ıskotası mürettebatta: açıldıkça trim ediyorlar.', check: () => L().furl <= 0.04, task: () => `Flok ${pct(1 - L().furl)} açık` }),
        kas('vang', 0.35, { cam: ['vangBoom', 1.1, 0.3, 5.5, -1], label: ['vangBoom', 'Pupa palangası'], do: 'Pupa palangasını al', why: 'Bumba yeniden aşağıda dursun.' }),
        trimMain({ cam: ['mainMid', 0.9, 0.12, 13, 1], label: ['sheetBoom', 'Ana ıskota'], do: 'Ana ıskotayı kas: turuncu çizgiye', why: 'Tam yelken doldu: tekne hızlanıyor.' }),
      ] },

    { id: 'donus', ad: 'Şamandırayı almak', alt: 'Dümen, ana ıskota, baş halatı', grup: 'Dönüş', kur: { yer: 'seyir', twa: 58, wind: 10, oto: 'ince', ozel: () => approach() },
      son: 'Şamandırayı yelkenle aldın. Yaklaşma hep dar apazdan: o açıda ıskota gaz pedalı gibidir.',
      steps: [
        { info: true, cam: null, slowOK: true, do: 'Şamandırayı yelkenle almak', why: 'Flok sarıldı, tekne yalnız ana yelkenle dar apazda. Bu açıda ıskotayı laşka edince yelken tümüyle boşalır, kasınca dolar: hız senin elinde.' },
        { helm: true, slowOK: true, key: ['tiller', 'mainSheet'], cam: null, tdir: () => bearDir(), do: 'Pruvayı turuncu işarete tut ve yaklaş', why: 'İşaret bağlama şamandırası. Hız 3 knotu geçerse ana ıskotayı laşka et, tekne durursa kas.',
          check: () => moorDist() < 32, hold: 0.2, task: () => `Şamandıra ${Math.round(moorDist())} m · ${kn().toFixed(1)} kn` + (kn() > 3.3 ? ' · hızlısın: laşka et' : kn() < 1.2 ? ' · yavaşsın: kas' : ''),
          auto: (dt) => approachAuto(dt), fail: (dt) => missed(dt) },
        { helm: true, slowOK: true, key: ['tiller', 'mainSheet'], cam: [null, 0.5, 0.45, 13], tdir: () => bearDir(), do: 'Yavaşla: ana ıskotayı laşka et', why: 'Yelken boşalınca tekne süzülür. Şamandıraya 2 knotun altında varmalısın. Kısa kalacaksan ıskotayı bir tutam kas.',
          check: () => G.nearMooring, hold: 0.05, task: () => `Şamandıra ${Math.round(moorDist())} m · ${kn().toFixed(1)} kn` + (kn() > vWant() + 0.5 ? ' · hızlısın: laşka et' : kn() < vWant() - 0.5 ? ' · yavaşsın: kas' : ' · iyi'),
          auto: (dt) => approachAuto(dt), fail: (dt) => missed(dt) },
        { helm: true, slowOK: true, key: ['action', 'tiller', 'mainSheet'], rope: null, tdir: () => bearDir(), do: 'Şamandırayı al', why: 'Pruva şamandırada, tekne yavaş: soldaki turuncu düğmeye dokun.', check: () => G.s.moored, hold: 0.05, task: () => 'Düğmeye dokun',
          auto: (dt) => { approachAuto(dt); G.pickUp(); }, fail: (dt) => missed(dt) },
      ] },

    { id: 'indir', ad: 'Yelkeni indirmek', alt: 'Mandar, ana ıskota, pupa palangası', grup: 'Dönüş', kur: { yer: 'bagliAna', wind: 10, lines: { mainSheet: 0.95, vang: 0 } },
      son: 'Bütün halatları tek tek kullandın. Serbest seyirde hepsi senin elinde; istediğin işi Mürettebat menüsünden devredebilirsin.',
      steps: [
        { info: true, cam: ['mast', 0.9, 0.1, 13], rope: ['halyard'], label: ['head', 'Mandar'], do: 'Seyir bitti: ana yelkeni indir', why: 'Şamandırada tekne rüzgâra bakar, yelken boştur: indirmek için en uygun an.' },
        laska('halyard', 0, { label: ['head', 'Mandar'], do: 'Mandarı laşka et: yelken insin', why: 'Yelken kendi ağırlığıyla iner, bumbanın üstüne katlanır. Denizcilikte buna mayna denir.', check: () => L().halyard <= 0.03, task: () => `Yelken ${pct(L().halyard)}` }),
        kas('mainSheet', 0.25, { cam: ['sheetBoom', 0.5, 0.35, 7], label: ['sheetBoom', 'Ana ıskota'], do: 'Ana ıskotayı kas: bumba sabitlensin', why: 'Boşta sallanan bumba hem tehlikelidir hem donanımı yıpratır.' }),
        kas('vang', 0.6, { cam: ['vangBoom', 1.0, 0.22, 4.5], label: ['vangBoom', 'Pupa palangası'], do: 'Pupa palangasını al', why: 'Bumba iki halatla da tutulsun. Tekne neta: her şey yerinde ve bağlı.' }),
      ] },
  ];

  // ---- şamandıraya yaklaşma (dönüş dersi) ----
  // Tekne şamandıranın 120 m gerisine, dar apaz rotasına konur; ana ıskota boş, tekne ağır ağır süzülür.
  let near = false, missT = 0;
  function approach() {
    const sv = G.s;
    G.place('seyir', 58, G.openSide(58), { furl: 1, jibP: 1, jibS: 1 });
    const fx = Math.sin(sv.psi), fz = -Math.cos(sv.psi);
    sv.x = G.WORLD.mooring[0] - fx * 120; sv.z = G.WORLD.mooring[1] - fz * 120; sv.L.mainSheet = 0.97; sv.u = 1.1; sv.v = 0;
    G.markAt = G.WORLD.mooring; near = false; missT = 0;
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
    missT = kn() < 0.35 && d > 7 ? missT + dt : 0;
    const gone = (near && d > 16) || d > 200;
    if (gone || missT > 25) { G.say(gone ? 'Şamandıra kaçtı. Sorun değil: yeniden yaklaşıyoruz.' : 'Tekne yolda kaldı: yeniden yaklaşıyoruz.', 'warn', 3.5); approach(); G.camSnap(); jump(1); return true; }
    return false;
  }

  // ---- akış ----
  let active = false, ci = 0, si = 0, held = 0, doneT = 0, demo = false, idleT = 0, idleSaid = false, infoT = 0, slowT = 0, shoreT = 0, wind0 = null, bound = false, autoplay = false, ready = true, readyT = 0, waitT = 0;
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
    const r = k.reef || 0, fl = (k.lines && k.lines.furl) || 0;
    return !sv.moored && kn() > 1.5 && reefNow() === r && Math.abs(Lv.halyard - REEF_MARK[r]) < 0.02 && Math.abs(Lv.furl - fl) < 0.12 && G.offshore() > 260;
  }
  // Önceki dersten yürüyerek gelindiyse mürettebat tekneyi önce bu dersin rotasına getirir; o sırada kart bekler.
  const onCourse = () => { const k = CH[ci].kur; return k.yer !== 'seyir' || G.s.moored || (Math.abs(twa() - k.twa) < 9 && kn() > 2.2 && !Object.keys(pend).length); };
  const SEYIR = (d) => (d < 52 ? 'orsa' : d < 75 ? 'dar apaz' : d < 110 ? 'apaz' : d < 160 ? 'geniş apaz' : 'pupa');
  function applyOto() { const k = CH[ci].kur, sv = G.s, has = (w) => !!k.oto && k.oto.split(' ').includes(w); sv.autoMain = has('ana'); sv.autoJib = has('flok'); sv.autoTune = has('ince'); }
  function setCam(c) {
    const cam = G.cam; cam.mode = 'takip';
    if (!c) { cam.focus = null; cam.yaw = 0.35; cam.pitch = 0.22; cam.dist = 17; return; }
    cam.focus = c[0]; cam.yaw = c[1] * (c[4] && !G.s.moored ? c[4] * side() : 1); cam.pitch = c[2]; cam.dist = c[3];          // c[4]: +1 rüzgâraltı yandan, -1 rüzgârüstü yandan
  }
  function openChapter(i, force) {
    leaveStep();
    ci = i; si = 0; const c = CH[ci], k = c.kur, sv = G.s;
    if (k.wind && G.set.windKn !== k.wind) { G.set.windKn = k.wind; G.apply.wind(!!force); }
    for (const key in pend) delete pend[key];
    G.markAt = null; G.ui.point(null, ''); G.msg.length = 0;
    let placed = true; const tk = k.tekne || 'b76'; if (G.boat !== tk) { G.dersTekne(tk); force = true; }      // bazı donanımlar yalnız bazı teknelerde var
    if (k.ozel) k.ozel();
    else if (force || !fits(k)) { if (k.yer === 'seyir') G.place('seyir', k.twa, G.openSide(k.twa), k.lines || null); else G.place(k.yer, 0, 1, k.lines || null); }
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
    const st = cur(), k = CH[ci].kur;
    held = 0; doneT = 0; demo = false; idleT = 0; idleSaid = false; infoT = 0; slowT = 0; missT = 0;
    if (st.enter) st.enter();
    if (st.helm) G.pilot = null;
    else if (st.pilot !== undefined) G.pilot = st.pilot === null ? null : { twa: val(st.pilot), side: side() };
    else if (k.yer === 'seyir' && !G.s.moored) G.pilot = { twa: k.twa, side: side() };
    if (st.cam !== undefined) setCam(st.cam);
    G.ui.setLabels(st.labels || 0);
    if (st.label !== undefined) { const lb = val(st.label); G.ui.point(lb ? lb[0] : null, lb ? lb[1] : ''); }
    pushGuide(); render(false);
  }
  function jump(n) { leaveStep(); si = n; showStep(); }
  function pushGuide() {
    const st = cur(), k = val(st.key), keys = []; let tiller = false, action = false;
    for (const x of (Array.isArray(k) ? k : k ? [k] : [])) { if (x === 'tiller') tiller = true; else if (x === 'action') action = true; else if (x !== 'cam' && x !== 'drawer') keys.push(x); }
    const busy = doneT > 0;
    let tdir = 0;
    if (tiller && !busy) {
      if (st.want !== undefined) { const e = wrap(G.s.twa - st.want * DEG * side()); tdir = Math.abs(e) < 5 * DEG ? 0 : Math.sign(e); }
      else if (st.tdir) tdir = val(st.tdir);
      else tdir = 2;                                                              // iki yöne de
      if (tdir !== 2 && G.set.tillerMode === 'yeke') tdir = -tdir;
    }
    const first = Array.isArray(k) ? k[0] : k;
    G.lock = { keys, tiller: !tiller, action: !action, ad: st.info ? '' : (AD[first] || '') };
    G.ui.guide({ keys, dir: busy ? 0 : (val(st.dir) || 0), goal: st.goal !== undefined && keys.length ? val(st.goal) : null, tiller, tdir, action, spot: st.spot || '', cam: first === 'cam' && !busy, crew: !!G.pilot, drawer: first === 'drawer' && !busy });
    const rope = st.rope !== undefined ? val(st.rope) : (keys.length ? keys : null);
    G.rig.highlight(rope && rope.length ? rope : null, Math.max(0.017, 0.0023 * G.cam.dist));
  }
  function render(done) {
    const st = cur(), c = CH[ci], n = c.steps.length;
    G.ui.lesson({ title: `${ci + 1} · ${c.ad}`, dots: st.final ? '' : `${si + 1} / ${n}`, frac: Math.min(1, (si + (done ? 1 : 0)) / n),
      do: val(st.do), why: val(st.why), task: !ready ? `Mürettebat tekneyi rotaya getiriyor: ${SEYIR(c.kur.twa)} · rüzgâr ${Math.round(twa())}° → ${c.kur.twa}°` : st.info ? '' : (done ? 'Tamam' : (st.task ? st.task() : '')), done, final: !!st.final,
      next: !!st.info && ready, nextLabel: st.nextLabel, demo: !st.info && !!st.auto && !done, demoOn: demo, show: st.show !== undefined ? st.show : (c.show || '') });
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
    leaveStep(); active = false; demo = false; G.lock = null; G.pilot = null; G.markAt = null;
    for (const key in pend) delete pend[key];
    G.ui.lesson(null); G.ui.guide(null); G.ui.point(null, ''); G.ui.setLabels(0); G.rig.highlight(null);
    G.cam.focus = null; if (G.cam.dist < 8) G.cam.dist = 17;
    if (wind0 !== null && G.set.windKn !== wind0) { G.set.windKn = wind0; G.apply.wind(false); }
    wind0 = null;
    const sv = G.s;
    if (!quiet) G.mode = sv.moored ? 'tam' : 'seyir';          // artık serbest seyir: konum kaydı ve şamandıra rotası yeniden çalışır
    if (!quiet && !sv.moored) { sv.autoJib = true; sv.autoTune = true; sv.autoMain = false; sv.autoDumen = true; G.dumenTut(); G.say('Eğitim kapandı. Dümen ve ana ıskotalar sende; flok ve ince ayar mürettebatta.', 'info', 5); }
  }
  const list = () => CH.map((c, i) => ({ ad: c.ad, alt: c.alt, grup: c.grup, done: !!prog.done[c.id], cur: active && i === ci }));

  return {
    get active() { return active; }, get chapter() { return ci; }, get step() { return si; }, get count() { return CH.length; },
    get id() { return CH[ci].id; }, set autoplay(v) { autoplay = !!v; }, get autoplay() { return autoplay; },
    list, next: advance, stop,
    // on: eğitim açılsın mı; from: başlanacak ders (verilmezse bitirilmemiş ilk ders)
    begin(on, from) {
      if (!bound) { G.ui.onLesson({ next: () => advance(), skip: () => stop(), demo: () => { if (!cur().info && cur().auto) { demo = !demo; render(false); } }, menu: () => G.ui.lessons(list()) }); bound = true; }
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
        if (waitT > 45) { G.place('seyir', k.twa, G.openSide(k.twa), k.lines || null); G.pilot = { twa: k.twa, side: side() }; G.camSnap(); readyT = 9; }
        if (readyT > 1.2) { ready = true; applyOto(); }
        pushGuide(); render(false); return;
      }
      if (st.tick) st.tick(dt);
      if (doneT > 0) { doneT -= dt; if (doneT <= 0) advance(); else pushGuide(); return; }
      pushGuide();
      if (st.info) { if (autoplay && (infoT += dt) > 0.3) advance(); return; }
      if ((demo || autoplay) && st.auto) st.auto(dt);
      if (st.fail && st.fail(dt)) return;
      held = st.check() ? held + dt : Math.max(0, held - dt * 2);
      if (held >= (st.hold !== undefined ? st.hold : 0.35)) { doneT = 0.9; demo = false; if (st.done) st.done(); pushGuide(); render(true); return; }
      if (!idleSaid && !demo && st.auto && (idleT += dt) > 22) { idleSaid = true; G.say('Takıldıysan Göster\'e dokun: bu adımı tekne kendi yapar.', 'info', 4.5); }
      render(false);
    },
  };
}
