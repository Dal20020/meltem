// Eğitim: şamandıradan ayrılıştan camadana, gerçek teknedeki sırayla. Her adım bir işi yaptırır
// ve tamamlandığını teknenin durumundan anlar.
import { DEG } from './lib.js';
import { KN } from './physics.js';

export function createTutorial(G) {
  const twaDeg = () => Math.abs(G.s.twa) / DEG, kn = () => G.s.sog / KN;
  const trimOK = () => G.s.areaMain > 0 && G.s.luffMain < 0.4 && G.s.trimMain > -5 && G.s.trimMain < 8;
  const jibOK = () => G.s.areaJib > 0 && G.s.luffJib < 0.4 && G.s.trimJib > -6 && G.s.trimJib < 9;
  const jibWind = () => (G.s.twa < 0 ? G.s.L.jibP : G.s.L.jibS);          // rüzgârüstü taraftaki flok ıskotası
  const backed = () => twaDeg() > 8 && jibWind() < 0.5;
  let tacked = false, gybe = null, prevWind = 11, flat = 0, flatT = -1, flatKn = 0, flatHeel = 0;
  const twD = () => G.s.twist - G.s.twistOpt;                              // + : güngörmez rüzgârın istediğinden açık

  const STEPS = [
    { title: 'Tekneyi tanı: arma', info: true, labels: 1, cam: [0.9, 0.14, 19],
      body: 'Meltem 7,6 metrelik sabit salmalı bir sloop. Direği ayakta tutan teller sabit armadır: baş ıstralya, kıç ıstralya ve gurcatalardan geçen çarmıhlar. Parmağınla sürükleyip tekneyi çevir, iki parmakla yaklaş.' },
    { title: 'Tekneyi tanı: halatlar', info: true, labels: 2, cam: [0.8, 0.3, 12],
      body: 'Yelkeni kullanan halatlar hareketli armadır. Mavi izli halat ana ıskota, kırmızı izli iskele, yeşil izli sancak flok ıskotası. Mandar yelkeni basar; baskı, kaningam ve altabaşo gergisi yelkene şekil verir.' },
    { title: 'Tekneyi tanı: güverte', info: true, labels: 3, cam: [0.55, 0.55, 10.5],
      body: 'Flok ıskotaları ray arabasından geçip kamara üstündeki vinçlere gelir. Mandar ve camadan halatları direk dibinden halat kilitlerine iner. Dümeni yeke çevirir.' },
    { title: 'Rüzgârı oku', info: true,
      body: 'Kadranda turuncu ok zahiri rüzgâr, soluk ok gerçek rüzgâr. Direk tepesindeki gösterge ve yelkendeki kurdeleler de aynısını söyler. Sudaki koyu, çırpıntılı lekeler sağanaktır: gelmeden görürsün.' },
    { title: 'Ana yelkeni bas', hl: ['mainSheet', 'vang', 'halyard'], hold: 0.5,
      body: 'Tekne şamandırada, pruva rüzgârda. Önce ana ıskotayı ve bumba baskısını laşka et, bumba serbest kalsın. Sonra mandarı aşağı doğru çek, bırak, yine çek: yelken direğe tırmanır.',
      task: () => `Mandar ${Math.round(G.s.L.halyard * 100)}% basılı` + (G.s.L.mainSheet < 0.45 && G.s.L.halyard > 0.1 ? ' · ıskota kasılı, yelken doluyor: laşka et' : ''),
      check: () => G.s.L.halyard >= 0.985 },
    { title: 'Floku aç', hl: ['furl'], hold: 0.5,
      body: 'Sarma halatını laşka et (şeridi yukarı kaydır). Flok baş ıstralyadan açılır ve yapraklar. Iskotaları şimdilik boş bırak.',
      task: () => `Flok ${Math.round((1 - G.s.L.furl) * 100)}% açık`, check: () => G.s.L.furl <= 0.05 },
    { title: 'Şamandıradan ayrıl', hl: ['jibP'], hold: 1.5,
      body: 'İskele flok ıskotasını kas: flok faça olur, pruvayı sancağa iter. Pruva düşmeye başlayınca baş halatını mola et. Floku faça, ana ıskotayı laşka tut; pruva rüzgârdan 50° düşünce iskele ıskotayı boşalt, sancak ıskotayı ve ana ıskotayı al: tekne yürür.',
      task: () => {
        const sv = G.s;
        if (sv.moored) return backed() ? 'Şimdi: baş halatını mola et' : (jibWind() < 0.5 ? 'Flok faça: pruvanın düşmesini bekle' : 'İskele flok ıskotasını kas, pruva düşsün');
        if (kn() >= 1.6 && sv.luffJib < 0.6) return 'Yol aldın';
        if (twaDeg() < 42) return jibWind() < 0.5 ? 'Floku faça tut, pruva düşsün' : (sv.L.mainSheet < 0.5 ? 'Ana ıskotayı laşka et, floku rüzgârüstünde faça yap' : 'Pruva rüzgâra çok yakın: floku rüzgârüstünde faça yap');
        return jibWind() < 0.5 || sv.luffJib > 0.6 ? 'Şimdi: faça ıskotayı laşka et, rüzgâraltı flok ıskotasını ve ana ıskotayı al' : 'Yol alıyor: dümenle dar apazda tut';
      },
      hlNow: () => G.s.moored ? ['jibP'] : ['jibP', 'jibS', 'mainSheet'],
      check: () => !G.s.moored && kn() > 1.6 && G.s.luffJib < 0.6 },
    { title: 'Yelken trimi', hl: ['mainSheet', 'jibS', 'jibP'], hold: 5,
      body: 'Apaz seyrine gel: rüzgâr bordadan, kadranda 90° civarı. Kural: yapraklayana kadar laşka et, yapraklama bitene kadar kas. Ana ıskota şeridindeki yeşil çizgi en iyi açıyı gösterir.',
      task: () => (twaDeg() < 70 ? 'Boca et (rüzgârdan kaç)' : twaDeg() > 115 ? 'Orsa et (rüzgâra dön)' : (trimOK() && jibOK() ? 'İkisi de iyi: böyle tut' : 'Trim göstergesinde ikisi de "iyi" olsun')),
      check: () => twaDeg() > 70 && twaDeg() < 115 && trimOK() && jibOK() && kn() > 3.2 },
    { title: 'Orsa seyri', hl: ['mainSheet', 'jibS', 'jibP', 'traveler', 'backstay'], hold: 5,
      body: 'Dümeni rüzgâra kır (orsa et) ve ıskotaları kas. Tekne rüzgâra 40–45°\'den fazla yaklaşamaz: ötesi rüzgâr gözüdür, yelken yapraklar, tekne durur. Fazla yatarsa arabayı indir, kıç ıstralyayı kas.',
      task: () => (twaDeg() > 55 ? 'Orsa et' : twaDeg() < 36 ? 'Fazla orsa: biraz boca et' : (trimOK() && jibOK() ? `Orsa, ${kn().toFixed(1)} kn: böyle tut` : 'Iskotaları kas')),
      check: () => twaDeg() > 36 && twaDeg() < 54 && kn() > 3.6 && G.s.luffMain < 0.4 && G.s.luffJib < 0.4 },
    { title: 'Torba: yelkenin gücü', hl: ['outhaul', 'backstay'], hold: 1.5, enter: () => { flat = 0; flatT = -1; },
      body: 'Orsada kal. Altabaşo yelkenin eteğini, kıç ıstralya direği eğerek üstünü düzler; trim göstergesindeki TORBA bunu gösterir. Düz yelken az yatırır ve rüzgâra yakın gider ama güçsüzdür: sert havanın ayarıdır. Torbalı yelken güçlüdür: hafif havanın ayarıdır. Önce ikisini de kas, hıza ve yatmaya bak; sonra laşka et.',
      task: () => {
        const d = Math.round(G.s.depthMain * 100);
        if (flat === 0) return flatT < 0 ? `Altabaşo ve kıç ıstralyayı kas · torba %${d}, hedef %10` : `Yelken düz · torba %${d} · hız oturuyor: ${kn().toFixed(1)} kn`;
        return `Düz yelkenle ${flatKn.toFixed(1)} kn, ${flatHeel}° yatma idi. İkisini de laşka et · torba %${d}, hedef %13 · şimdi ${kn().toFixed(1)} kn, ${Math.round(Math.abs(G.s.phi) / DEG)}°`;
      },
      check: () => {
        if (flat === 0) {
          if (G.s.depthMain <= 0.10) { if (flatT < 0) flatT = G.simT; if (G.simT - flatT > 7) { flat = 1; flatKn = kn(); flatHeel = Math.round(Math.abs(G.s.phi) / DEG); } } else flatT = -1;
          return false;
        }
        return G.s.depthMain >= 0.13;
      } },
    { title: 'Tramola', hl: ['jibP', 'jibS'], hold: 3, enter: () => { tacked = false; },
      body: '"Tramolaya hazır ol!" Dümeni rüzgâra kır ve bırakma. Flok yapraklayıp faça olunca eski ıskotayı laşka et, yeni taraftakini hızla al. Yelken yüksüzken halat hafiftir; dolunca vinç ağırlığına biner.',
      task: () => (!tacked ? 'Dümeni rüzgâra kır' : (jibOK() ? 'Yeni kontrada yol al' : 'Eski ıskotayı laşka et, yenisini al')),
      check: () => tacked && twaDeg() > 34 && twaDeg() < 65 && jibOK() && kn() > 2.8 },
    { title: 'Boca ve geniş apaz', hl: ['mainSheet', 'jibS', 'jibP', 'vang'], hold: 4,
      body: 'Dümeni rüzgârdan kaçır (boca et), ıskotaları laşka et. Iskota laşkayken güngörmezi yalnızca bumba baskısı tutar: boşsa bumba ucu havaya kalkar, yelkenin tepesi açılır, güç kaçar ve tekne yalpalar. Baskıyı kas; trim göstergesinde BURK. yeşile dönsün.',
      task: () => (twaDeg() < 125 ? 'Boca et' : twaDeg() > 162 ? 'Biraz orsa et' : (twD() > 4 ? `Bumba baskısını kas · burkulma ${Math.round(G.s.twist)}°, tepe açık` : twD() < -3 ? `Baskı fazla, tepe stol: biraz laşka et · burkulma ${Math.round(G.s.twist)}°` : 'Geniş apaz: böyle tut')),
      check: () => twaDeg() > 125 && twaDeg() < 162 && twD() <= 4 && twD() >= -3 && kn() > 3 },
    { title: 'Kavança', hl: ['mainSheet'], hold: 1, enter: () => { gybe = null; },
      body: 'Kıç rüzgârdan geçecek. Önce ana ıskotayı ortaya doğru al ki bumba kısa yoldan geçsin. Dümeni kır; bumba geçer geçmez ıskotayı laşka et. Iskota laşkayken yapılan kavançada bumba bütün hızıyla savrulur.',
      task: () => (gybe === null ? (G.s.L.mainSheet > 0.5 ? 'Önce ana ıskotayı al' : 'Şimdi dümeni kır: kavança') : (gybe ? 'Bumba sert geçti. Iskotayı daha çok alıp yeniden dene' : 'Yumuşak kavança')),
      check: () => gybe === false },
    { title: 'Sert hava ve camadan', hl: ['backstay', 'outhaul', 'cunningham', 'traveler', 'halyard', 'reef1', 'vang', 'mainSheet'], hold: 6,
      enter: () => { prevWind = G.set.windKn; if (G.set.windKn < 20) { G.set.windKn = 20; G.apply.wind(false); } },
      exit: () => { G.set.windKn = prevWind; G.apply.wind(false); },
      body: 'Rüzgâr 20 knota çıkıyor. Orsaya gel. Tekne fazla bayılırsa: kıç ıstralya, altabaşo ve kaningamı kas, arabayı rüzgâraltına indir. Yetmezse camadan vur: ıskota ve baskı laşka, mandarı %85\'e indir, 1. camadan halatını kas, ıskotayı al.',
      task: () => (twaDeg() > 62 ? 'Orsaya gel' : `Yatma ${Math.round(Math.abs(G.s.phi) / DEG)}° · hedef 24° altı` + (G.s.reefLevel === 1 && G.s.L.reef1 < 0.7 ? ' · camadan halatını kas' : '')),
      check: () => twaDeg() < 62 && Math.abs(G.s.phi) < 24 * DEG && kn() > 3.8 && G.s.luffMain < 0.5 && G.s.tws > 14 * KN },
    { title: 'Şamandıraya dönüş', hold: 0.5, nextLabel: 'Bu adımı geç', canSkip: true,
      body: 'Bağlama şamandırasına rüzgâraltından yaklaş. Son bir iki tekne boyunda pruvayı rüzgâra ver, ıskotaları boşalt: yapraklayan yelken tekneyi çabuk durdurur. Kısa kalırsan boca et, yol al, yeniden dene. 2 knotun altında, pruva şamandıradayken "Şamandırayı al".',
      task: () => (G.s.moored ? 'Bağlandın' : `Şamandıra ${Math.round(Math.hypot(G.s.x - G.WORLD.mooring[0], G.s.z - G.WORLD.mooring[1]))} m · ${kn().toFixed(1)} kn`),
      check: () => G.s.moored },
    { title: 'Eğitim tamam', info: true, nextLabel: 'Seyre devam',
      body: 'Artık serbestsin. Dört turuncu şamandırayı sırayla dönüp bağlama şamandırasına gelirsen rota süren tutulur. Mürettebat menüsünden floku ve ince ayarı devredebilir, Hava menüsünden rüzgârı, saati ve sisi değiştirebilirsin.' },
  ];

  let active = false, i = 0, held = 0, doneT = 0, bound = false;
  function show() {
    const st = STEPS[i];
    if (st.enter) st.enter();
    G.ui.setLabels(st.labels || 0);
    if (st.cam) { G.cam.mode = 'takip'; G.cam.yaw = st.cam[0]; G.cam.pitch = st.cam[1]; G.cam.dist = st.cam[2]; }
    held = 0; doneT = 0; render(false);
    G.ui.highlight(st.hl || null);
  }
  function render(done) {
    const st = STEPS[i];
    G.ui.lesson({ title: st.title, body: st.body, info: !!st.info, task: st.info ? '' : (done ? 'Tamam' : (st.task ? st.task() : '')), done, dots: `${i + 1} / ${STEPS.length}`, next: st.info || st.canSkip || done, nextLabel: st.nextLabel });
  }
  function advance() {
    const st = STEPS[i];
    if (st.exit) st.exit();
    i++;
    if (i >= STEPS.length) { stop(); return; }
    show();
  }
  function stop() { if (active && STEPS[i] && STEPS[i].exit && i < STEPS.length) STEPS[i].exit(); active = false; G.ui.lesson(null); G.ui.highlight(null); G.ui.setLabels(0); }

  return {
    get active() { return active; }, get step() { return i; },
    begin(on) {
      if (!bound) { G.ui.onLesson(() => advance(), () => stop()); bound = true; }
      if (!on) { if (active) stop(); else { G.ui.lesson(null); G.ui.highlight(null); } return; }
      active = true; i = 0; show();
    },
    event(e) { if (e.type === 'tack') tacked = true; if (e.type === 'gybe' && active && STEPS[i].title === 'Kavança') gybe = e.power >= 0.75; },
    update(dt) {
      if (!active) return;
      const st = STEPS[i];
      if (st.info) return;
      if (doneT > 0) { doneT -= dt; if (doneT <= 0) advance(); return; }
      if (st.hlNow) G.ui.highlight(st.hlNow());
      if (st.check()) held += dt; else held = Math.max(0, held - dt * 2);
      if (held >= (st.hold || 1)) { render(true); doneT = 1.6; G.say('Tamam: ' + st.title, 'ok', 1.6); }
      else render(false);
    },
    goto(n) { if (active && STEPS[i].exit) STEPS[i].exit(); active = true; i = n; show(); },
  };
}
