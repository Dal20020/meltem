// Halatların birbirine bağlılığı: hangi halat ne zaman gelir, çekilince hangisi laçka olur, gelmiyorsa neden. Çizimden bağımsızdır.
//
//  1. Karşı halat. Aynı yeri öbür yana çeken iki halattan yalnız biri yük taşır. Çekilen halat boşunu alıp gerilince öbürü koyverilir ve
//     laçka olur: iki flok ıskotası, iki ana ıskota, bastonlu balonun iki ıskotası, pupa palangası ile balançina, gönderin üst ve alt baskısı,
//     sarma halatı ile flok ıskotaları, ana ıskota ile bumba önleyicisi. Boşta duran ıskotanın boşunu almak serbesttir: gerilene kadar karşıya dokunmaz.
//  2. Sıra. Bazı halatlar başka bir halat boşlanmadan ya da çekilmeden gelmez; neyin önce yapılacağı bellidir (kisit).
//  3. Yük. Dolu yelkenin halatı elle gelmez, vinçle ağır ağır gelir; yük sınırı aşılınca hiç gelmez, önce yelken boşaltılır.
//
// Bir işi ekip yürütüyorsa (ana ıskota, ince ayar) o halatları sırası gelince ekip boşlar: s.bos süresi boyunca ıskota ve palanga laçka tutulur.
//
// Emir ve el: oyuncu şeridi çekince halat hemen kıpırdamaz, bu bir emirdir (s.emir). Biri halatın başına gider, kilidi açar, insan hızında çeker
// ya da boşlar. Bir kişi aynı anda tek halatla uğraşır. s.elde(key): o an o halatın başında biri var mı (gemici.js söyler); yoksa s.istek ile çağrılır.
import { BOAT, LINE_DEF, REEF_MARK, DEG, acM, acMi, jibSlack, jibSlackInv, sheetToBoomDeg, anaAci, digerAna, boatScale, haulLine } from './physics.js';

const c01 = (x) => Math.min(Math.max(x, 0), 1), P = (v) => '%' + Math.round(v * 100);
export const AD = { mainP: 'iskele ana ıskota', mainS: 'sancak ana ıskota', jibP: 'iskele flok ıskotası', jibS: 'sancak flok ıskotası', halyard: 'mandar', furl: 'sarma halatı', reef1: '1. camadan halatı', reef2: '2. camadan halatı', vang: 'pupa palangası', balanc: 'balançina', backstay: 'kıç ıstralya gergisi', outhaul: 'alt yaka gergisi', cunningham: 'kaningam', traveler: 'araba', flokAraba: 'flok arabası', preventer: 'bumba önleyici', balMandar: 'balon mandarı', balP: 'iskele balon ıskotası', balS: 'sancak balon ıskotası', gonUst: 'gönder üst baskı', gonAlt: 'gönder alt baskı', tack: 'tack halatı' };
const buyuk = (t) => t[0].toLocaleUpperCase('tr') + t.slice(1);
const KARSI = { mainP: 'mainS', mainS: 'mainP', jibP: 'jibS', jibS: 'jibP', balP: 'balS', balS: 'balP' };
const KOS = { mainP: 1.5, mainS: 1.5, jibP: 2.4, jibS: 2.4, balP: 1.8, balS: 1.8, vang: 1.6, balanc: 1.6, preventer: 2.0 };      // koyverilen halatın akma hızı (oran/s)
// halatın boşundan kasılmışına elden geçen boyu (m, 7,6 m teknede; büyükte boyla uzar) ve elin hızı: alma, boşlama (m/s)
export const BOY = { halyard: 9, balMandar: 9.5, jibP: 4.5, jibS: 4.5, balP: 6, balS: 6, mainP: 7, mainS: 7, furl: 5, reef1: 3, reef2: 3.6, vang: 1.4, balanc: 1.6, cunningham: 0.9, outhaul: 0.8, backstay: 1.0, traveler: 1.2, flokAraba: 1.3, tack: 2.4, gonUst: 1.6, gonAlt: 1.6, preventer: 5 };
// Süreler gerçek teknelerden: 10 m'lik teknede ana yelken elle 15 saniyede basılır, flok 3-5 saniyede açılır; camadan 60-90 saniye (alışkın ekip), acemiyle
// 2-3 dakika. Boş halat elle 1-1,5 m/s gelir; vinçte yük artarken 0,17'den 0,05 m/s'ye düşer; kilidi açmak, mandarı vince almak 1-2 saniyedir.
const HIZ = { halyard: [1.15, 1.7], balMandar: [2.0, 1.7], jibP: [1.4, 2.4], jibS: [1.4, 2.4], balP: [1.6, 2.4], balS: [1.6, 2.4], mainP: [1.7, 2.4], mainS: [1.7, 2.4], furl: [1.0, 1.4], reef1: [0.75, 1.5], reef2: [0.75, 1.5], preventer: [1.2, 1.8], vang: [0.5, 0.9], balanc: [0.6, 1.0] };
export const KILIT = { mainP: 0.35, mainS: 0.35, jibP: 0.65, jibS: 0.65, halyard: 1.8, reef1: 1.5, reef2: 1.5, vang: 0.4, balanc: 0.9, furl: 0.6, preventer: 1.2, balMandar: 1.2, balP: 0.6, balS: 0.6 };
const VINC = ['jibP', 'jibS', 'halyard', 'reef1', 'reef2', 'balP', 'balS', 'balMandar', 'furl'];
// o an o halatı bir insan ne hızla alır (yon +) ya da boşlar (yon -): oran/s. Yük, vinç, teknenin boyu ve ekibin isteği içindedir
export function elHizi(s, key, yon, moral = 1) {
  const hz = HIZ[key] || [0.45, 0.8], y = s.load[key] || 0, vn = VINC.includes(key); let v = yon < 0 ? hz[1] * (vn && y > 0.3 ? 0.5 : 1) : vn && y > 0.34 ? 0.17 - 0.12 * Math.min(1, (y - 0.34) / 0.66) : hz[0] * (1 - 1.2 * Math.min(0.55, y));
  if (yon > 0 && key === 'halyard' && s.L.halyard > 0.93) v = Math.min(v, 0.15); if (yon > 0 && (key === 'reef1' || key === 'reef2') && s.L[key] > 0.72) v = Math.min(v, 0.10);      // son karışlar vinçle
  return v * (0.62 + 0.38 * moral) / (BOY[key] * boatScale());
}
export const iste = (s, key, d) => { s.istek[key] = s.cekT; s.istekY[key] = Math.sign(d); };      // bu halata biri gerekiyor
export const isteniyor = (s, key) => s.cekT - (s.istek[key] === undefined ? -9 : s.istek[key]) < 0.25;
export const elVar = (s, key) => !s.elde || s.elde(key);
export const bosUc = (key) => (LINE_DEF[key].pull > 0 ? 0 : 1);      // halatın tam laçka değeri
const alinmis = (s, key) => (LINE_DEF[key].pull > 0 ? s.L[key] : 1 - s.L[key]);

// ---- gerginlik: halat o an bir şey tutuyor mu (0 sarkıyor .. 1 gergin) ----
export function gergin(s, key) {
  const L = s.L, b = s.boom / DEG, j = s.jib / DEG, ana = s.areaMain > 0, flok = s.areaJib > 0;
  switch (key) {
    case 'mainP': case 'mainS': return ana ? c01(1 - (acM(L[key]) + (BOAT.araba ? (L.traveler || 0) * 14 : 0) - Math.abs(b + (key === 'mainP' ? s.kay.mainP : -s.kay.mainS))) / 4) : L[key] < 0.4 ? 1 : 0;
    case 'jibP': case 'jibS': return flok ? c01(1 - (jibSlack(L[key]) - Math.abs(j + (key === 'jibP' ? s.kay.jibP : -s.kay.jibS))) / 5) : 0;
    case 'halyard': return L.halyard > 0.05 ? 1 : 0;
    case 'furl': return L.furl > 0.02 ? (L.furl > 0.97 ? 0.6 : 1) : 0;
    case 'reef1': case 'reef2': return L[key] > 0.5 ? 1 : 0;
    case 'vang': return L.vang < 0.06 ? 0 : !ana || s.leechBy === 'vang' || L.vang > 0.6 ? 1 : 0.4;
    case 'balanc': return !ana || L.balanc > 0.5 ? c01(L.balanc * 1.4) : 0;
    case 'balP': case 'balS': return s.bal.disari > 0.5 ? (s.bal.sim || (s.bal.yan > 0 ? 'balS' : 'balP') === key ? 1 - 0.5 * c01((L[key] - 0.85) * 8) : 0) : 0;
    default: return c01(alinmis(s, key) * 3);
  }
}

// Halatın yükü, kilogram: yelken kuvvetinden (model ölçüsü × K³) ve palanganın kol sayısından yaklaşık
export function yukKg(s, key) {
  const K = boatScale(), q = K * K * K / 9.81, kol = K < 1.15 ? 3 : 4; let n = 0;
  switch (key) {
    case 'mainP': case 'mainS': n = 1.4 * s.fMain * s.load[key] / Math.max(0.05, c01(s.fMain / 1500)) / kol; break;
    case 'jibP': case 'jibS': n = s.load[key] > 0 ? 0.9 * s.fJib : 0; break;
    case 'halyard': n = s.L.halyard > 0.05 ? 60 + 1.0 * s.fMain : 0; break;
    case 'furl': n = 0.35 * s.fJib * (s.L.furl > 0.01 ? 1 : 0.3); break;
    case 'reef1': case 'reef2': n = s.L[key] > 0.2 ? 0.8 * s.fMain : 0; break;
    case 'vang': n = s.leechBy === 'vang' ? 1.1 * s.fMain * s.L.vang / kol : 0; break;
    case 'preventer': n = s.L.preventer > 0.5 && s.kacma > 0 ? 0.8 * s.fMain : 0; break;
    case 'balP': case 'balS': n = s.bal.disari > 0.5 ? 0.6 * s.fBal : 0; break;
    case 'balMandar': n = s.bal.disari > 0.05 ? 0.8 * s.fBal : 0; break;
    default: return 0;
  }
  return n * q;
}

// ---- sıra ve yük: bu yönde çekilince halat nereye kadar gelir ----
// dönen: { sinir: ham değer, m: neden, coz: { halat: +1 kas / -1 boşla }, agir: 1 ise gelir ama çok yavaş } ya da null
export function kisit(s, key, yon) {
  const L = s.L, b = s.bal; let en = null;
  const ekle = (sinir, m, coz) => { const d = LINE_DEF[key].pull * yon; if (!en || (d > 0 ? sinir < en.sinir : sinir > en.sinir)) en = { sinir, m, coz: coz || null }; };      // en dar sınır geçerlidir
  const siki = [], anaBagli = () => { siki.length = 0; for (const k of ['mainP', 'mainS']) if (L[k] < 0.42) siki.push(k); return siki.length > 0; }, anaCoz = () => (siki.length ? Object.fromEntries(siki.map((k) => [k, -1])) : null);
  switch (key) {
    case 'halyard':
      if (yon > 0) {
        if (L.reef2 > 0.5) ekle(REEF_MARK[2], '2. camadan halatı kasılı: mandar bu işaretin üstüne çıkmaz.', { reef2: -1 }); else if (L.reef1 > 0.5) ekle(REEF_MARK[1], '1. camadan halatı kasılı: mandar bu işaretin üstüne çıkmaz.', { reef1: -1 });
        else if (s.kanca) ekle(REEF_MARK[s.kanca], `Ön yaka boyundurukta: ${s.kanca}. camadan için mandar gergin. Tam yelken istiyorsan bırakıp yeniden çek.`);
        if (anaBagli() && !s.autoMain) ekle(0.62, 'Ana ıskota kasılı: bumba kalkamıyor, yelken yukarı gelmez. Önce ıskotayı boşla.', anaCoz());
        if (L.vang > 0.35 && !s.autoTune) ekle(0.93, 'Pupa palangası kasılı: mandar son karışları çıkaramaz.', { vang: -1 });
        if (L.cunningham > 0.35 && !s.autoTune) ekle(0.965, 'Kaningam kasılı: ön yakayı aşağı çekiyor.', { cunningham: -1 });
        if (L.halyard < 0.97 && s.fMain > 330 && s.luffMain < 0.45) ekle(L.halyard, Math.abs(s.awa) > 60 * DEG ? 'Yelken dolu, mandar gelmez: rüzgâra dön.' : 'Yelken dolu, mandar gelmez: ana ıskotayı boşla.', Math.min(L.mainP, L.mainS) < 0.8 ? { [s.mainKey]: -1 } : null);
      } else {
        if (BOAT.balanc && L.balanc < 0.4 && !s.autoTune) ekle(0.94, 'Balançina boş: yelken inince bumba havuzluğa düşer. Önce balançinayı kas.', { balanc: 1 });
        if (L.halyard < 0.97 && s.fMain > 900 && s.luffMain < 0.35) ekle(L.halyard, 'Yelken dolu: arabaları direğe sıkışıyor, inmez. Rüzgâra dön ya da ıskotayı boşla.', { mainP: -1, mainS: -1 });
      } break;
    case 'reef1': case 'reef2': if (yon > 0) { const n = key === 'reef1' ? 1 : 2;
      if (L.halyard > REEF_MARK[n] + 0.03) ekle(0.12, `${n}. camadan halatı gergin, gelmez: önce mandarı ${P(REEF_MARK[n])} işaretine indir.`, { halyard: -1 });
      else { if (anaBagli() && !s.autoMain) ekle(0.35, 'Ana ıskota kasılı: bumba ucu kalkıp yeni köşeye yanaşamıyor.', anaCoz()); if (L.vang > 0.35 && !s.autoTune) ekle(0.35, 'Pupa palangası bumbayı aşağıda tutuyor: köşe bumbaya inemez.', { vang: -1 }); if (s.fMain > 620 && s.luffMain < 0.35) ekle(0.35, 'Yelken dolu: camadan halatı gelmez. Ana ıskotayı boşla.', { mainP: -1, mainS: -1 }); }
    } break;
    case 'flokAraba': if (yon > 0 && s.fJib > 1500 && s.luffJib < 0.4) ekle(L.flokAraba, 'Flok ıskotası yüklü: araba öne gelmez. Iskotayı boşla ya da orsala, yük kalkınca kas.', { [s.jibKey]: -1 }); break;
    case 'furl': if (yon > 0 && s.gonder) ekle(L.furl, 'Gönder flokun yakasında: önce gönderi al.'); break;
    case 'jibP': case 'jibS': if (yon > 0) {
      if (L.furl > 0.93) ekle(0.90, 'Flok sarılı: önce sarma halatını boşla, flok açılsın.', { furl: -1 });
      if (s.gonder && (key === 'jibS' ? 1 : -1) !== s.gonder) ekle(0.72, 'Gönder yakayı öbür yanda tutuyor: önce gönderi al.');
      if (s.fJib > 1900 && s.load[key] > 0.8) ekle(L[key], `Flok ıskotasında ${Math.round(yukKg(s, key))} kg var, vinç almıyor: orsala, yaprakladığı an kas.`);
    } break;
    case 'mainP': case 'mainS': if (yon > 0 && s.fMain > 3000 && s.load[key] > 0.8) ekle(L[key], 'Ana ıskota çok yüklü, gelmiyor: orsala, yaprakladığı an kas.'); break;
    case 'preventer': if (yon > 0 && L.preventer <= 0.5) { if (s.areaMain <= 0) ekle(0, 'Bumba önleyici ana yelken açıkken bağlanır.'); else if (Math.abs(s.boom) < 18 * DEG) ekle(0.2, 'Bumba içeride: önleyici, bumba açılmışken bağlanır. Önce ana ıskotayı boşla.', { [s.mainKey]: -1 }); } break;
    case 'balanc': if (yon > 0 && s.areaMain > 0 && anaBagli() && s.luffMain < 0.4 && !s.autoMain) ekle(0.35, 'Ana ıskota bumbayı aşağıda tutuyor: balançina kaldıramaz.', anaCoz()); break;
    case 'balMandar': if (yon > 0) {
      const a = Math.abs(s.awa) / DEG; if (b.disari < 0.05 && a < 88) ekle(0.05, 'Rüzgâr çok önde: balon basılmaz. Önce boca et, geniş apaza gel.');
      const y = b.yan > 0 ? 'balS' : 'balP'; if (L.balMandar < 0.93 && b.dolu > 0.55) ekle(L.balMandar, 'Balon yarı yolda doldu, mandar gelmez: balon ıskotasını boşla.', { [y]: -1 });
    } break;
    case 'balP': case 'balS': if (yon > 0 && b.hazir && L.balMandar < 0.9 && (b.yan > 0 ? 'balS' : 'balP') === key) ekle(0.62, 'Önce balon mandarı toka: ıskota şimdi kasılırsa balon yarı yolda dolar.', { balMandar: 1 }); break;
    default:
  }
  return en;
}

// ---- karşı halat ----
export function koyver(s, key, neden) {
  if (s.kos[key] || Math.abs(s.L[key] - bosUc(key)) < 0.04) return false;
  s.kos[key] = 1; s.events.push({ type: 'lacka', key, neden }); return true;
}
// karşıdaki halat bırakılana kadar çekilen halat bu değerden öteye gelmez (iki ucu gergin)
function karsiSinir(s, key) {
  const L = s.L; if ((key === 'jibP' || key === 'jibS') && s.areaJib > 0) { const d = s.kay.jibP + s.kay.jibS - jibSlack(L[KARSI[key]]); return d > 3 ? jibSlackInv(d) : 0; }
  if (key === 'mainP' || key === 'mainS') { const d = s.kay.mainP + s.kay.mainS - acM(L[KARSI[key]]); return d > 1 ? acMi(d) : 0; } return 0;
}
function karsiKoyver(s, key) {      // çekilen halat gerildi: karşısında gergin duran koyverilir
  const L = s.L, o = KARSI[key];
  if ((key === 'jibP' || key === 'jibS')) { if (s.areaJib <= 0) return; const kp = s.kay.jibP, ks = s.kay.jibS, lo = Math.max(-kp - jibSlack(L.jibP), ks - jibSlack(L.jibS)), hi = Math.min(-kp + jibSlack(L.jibP), ks + jibSlack(L.jibS)), y = key === 'jibS' ? 1 : -1, ters = s.jib * y < 0.03 && Math.abs(s.jib) / DEG > jibSlack(L[key]) - s.kay[key] - (s.faca > 0.3 ? 12 : 1); if (lo > hi - 1.5 || (ters && L[o] < 0.97)) koyver(s, o, key); return; }      // yelkeni karşıdan çekmeye başlayınca eski ıskota koyverilir
  if (key === 'mainP' || key === 'mainS') {
    const y = Math.sign(s.boom) || 1; if (L[o] < 0.97 && (anaAci(key, L[key], y, s) <= anaAci(o, L[o], y, s) + 0.6 || (s.areaMain > 0 ? gergin(s, key) > 0.6 : L[key] < 0.3))) koyver(s, o, key);      // bumbanın yükü çekilen ıskotaya geçti: öbürü bırakılır
    { const p = acM(L.mainP), q = acM(L.mainS), kp = s.kay.mainP, kq = s.kay.mainS, lo = Math.max(-kp - p, kq - q), hi = Math.min(-kp + p, kq + q); if (lo > hi - 1.2) koyver(s, o, key); }
    if (L.preventer > 0.5 && s.prevYan && key === s.mainKey && sheetToBoomDeg(L[key]) < s.prevAci - 40 * (1 - L.preventer) + 0.5) koyver(s, 'preventer', key);      // bumba içeri çekilirken önleyici onu dışarıda tutamaz
    return;
  }
  if (key === 'balP' || key === 'balS') { if (!s.bal.sim && s.bal.disari > 0.5 && L[key] < 0.62 && L[o] < 0.80) koyver(s, o, key); return; }
  if (key === 'vang') { if (s.areaMain > 0 && L.balanc > 0.25 && L.vang > 0.2) koyver(s, 'balanc', key); return; }      // yelken inikken bumbayı balançina taşır: bırakılmaz, bumba ikisinin arasında sabitlenir
  if (key === 'balanc') { if (L.vang > 0.15) koyver(s, 'vang', key); return; }
  if (key === 'gonUst' || key === 'gonAlt') { const k = key === 'gonUst' ? 'gonAlt' : 'gonUst', f = L.gonUst + L.gonAlt - 1.35; if (f > 0) L[k] = Math.max(0, L[k] - f); return; }
  if (key === 'furl' && s.areaJib > 0) for (const k of ['jibP', 'jibS']) if (L[k] < 0.8 && (s.load[k] > 0.15 || L.furl > 0.5)) koyver(s, k, key);
}

// Halat çekme (amt > 0) ya da boşlama (amt < 0). physics.haulLine çağırır; g: elin gücüne ve yüke göre yol çarpanı
export function cek(s, key, amt, g) {
  const d = LINE_DEF[key], L = s.L, yon = Math.sign(amt), once = L[key]; if (!yon) return;
  if (s.kos[key]) delete s.kos[key];                                  // kaçan halatı eline aldı
  const now = s.cekT; if (key === 'halyard' && s.kanca && yon > 0 && s.kancaG && now - s.kancaT > 0.7) { s.kanca = 0; s.kancaG = false; }      // ikinci kez asıldı: ön yaka boyunduruktan alınır, tam yelken
  if (key === 'halyard') s.kancaT = now;
  if (['halyard', 'reef1', 'reef2'].includes(key) && s.areaMain > 0) s.bos = 1.6;      // ıskotayı ve palangayı ekip tutuyorsa bu iş boyunca boşlar
  const k = kisit(s, key, yon); let nv = once + d.pull * amt * g;
  if (k) { const up = d.pull * yon > 0, sn = up ? Math.max(k.sinir, once) : Math.min(k.sinir, once); if (up ? nv > sn : nv < sn) { nv = sn; s.engel = { key, m: k.m, coz: k.coz, yon, t: now }; if (key === 'halyard' && s.kanca && !s.kancaG) s.kancaG = true; } }
  if (yon > 0 && KARSI[key] && s.elde) { const kr = karsiSinir(s, key); if (nv < kr) { nv = Math.min(once, kr); koyver(s, KARSI[key], key); } }
  L[key] = c01(nv); if (s.engel && s.engel.key === key && Math.abs(L[key] - once) > 1e-5) s.engel = null;
  if (yon > 0) karsiKoyver(s, key);
}

// Karşılıklı iki halat aynı anda aynı yöne gitmez: biri gelirken öbürü gider ya da durur. Bütün yollardan (parmak, ekip, ders, komut) gelen hareket burada
// denetlenir; ikisi birden kasılıyor ya da birden boşalıyorsa biri bekler. Önce koyverilen biter, sonra yükü taşıyan yürür.
const CIFT = [['mainP', 'mainS'], ['jibP', 'jibS'], ['vang', 'balanc'], ['gonUst', 'gonAlt'], ['balP', 'balS']];
export function ciftBekci(s, dt = 1 / 60) {
  const L = s.L, E = s.ciftE || (s.ciftE = {});
  for (const [a, b] of CIFT) {
    const da = L[a] - E[a], db = L[b] - E[b];
    if (da * db > 0 && Math.abs(da) > 1e-6 && Math.abs(db) > 1e-6 && !(a === 'balP' && s.bal.sim)) { const k = s.kos[a] ? b : s.kos[b] ? a : a === 'mainP' ? digerAna(s.mainKey) : a === 'jibP' ? (s.jibKey === a ? b : a) : Math.abs(da) > Math.abs(db) ? b : a; L[k] = E[k]; }
    if (s.ciftIzle) s.ciftIzle(a, b, L[a] - E[a], L[b] - E[b], dt);
    E[a] = L[a]; E[b] = L[b];
  }
}
// Her fizik adımında: koyverilen halatlar akar, boyunduruk takılır
export function halatAdim(s, dt) {
  ciftBekci(s, dt); s.cekT += dt; if (s.bos > 0) s.bos -= dt;
  for (const k in s.kos) { if (Math.abs(bosUc(k) - s.L[k]) < 0.01) { delete s.kos[k]; continue; } if (!elVar(s, k)) { iste(s, k, -1); continue; } const u = bosUc(k), d = u - s.L[k], r = (KOS[k] || 1.5) * dt; if (Math.abs(d) <= r) { s.L[k] = u; delete s.kos[k]; } else s.L[k] += Math.sign(d) * r; }
  // camadan: mandar işaretin biraz altında durunca direkteki kişi ön yakayı boyunduruğa takar; mandar yeniden gerilince işarette durur
  const h = s.L.halyard; let n = 0; if (s.areaMain > 0 && s.L.vang < 0.4) for (const i of [1, 2]) if (h > REEF_MARK[i] - 0.075 && h < REEF_MARK[i] - 0.008) n = i;
  if (n && n !== s.kanca && Math.abs(h - s.kancaH) < 0.002) { s.kancaS += dt; if (s.kancaS > 1.1) { s.kanca = n; s.kancaG = false; s.kancaS = 0; s.events.push({ type: 'kanca', n }); } } else s.kancaS = 0; s.kancaH = h;
  if (h < 0.55) s.kanca = 0; if (s.kanca && h > REEF_MARK[s.kanca] + 0.02) s.kanca = 0;
  const v = s.L.reef2 > 0.5 ? 2 : s.L.reef1 > 0.5 ? 1 : 0; if (v) s.vurulu = v; else if (s.vurulu) { s.vurulu = 0; s.kanca = 0; }      // camadan halatı boşlandı: ön yaka da çözülür
}
// ---- emir ----
// d: şeritte kayan pay (+ kas, - boşla). Hedef parmakla gider; halat, başına biri varınca onu izler.
export function emirVer(s, key, d) {
  const e = s.emir[key] || (s.emir[key] = { h: s.L[key], yas: 0, sira: ++s.emirNo, durdu: 0, vardi: 0 }); e.h = c01(e.h + LINE_DEF[key].pull * d); e.el = 1; e.son = 0; e.durdu = 0; e.yon = Math.sign((e.h - s.L[key]) * LINE_DEF[key].pull) || Math.sign(d); return e;
}
// moral: 0..1 ekibin isteği; keyifsiz ekip geç kalkar, ağır çeker (en çok üçte bir). dönen: biten ya da duran emirlerin listesi
export function emirAdim(s, dt, moral = 1) {
  const bit = [], tepki = 0.35 + 1.6 * (1 - moral);
  for (const key in s.emir) {
    const e = s.emir[key], P1 = LINE_DEF[key].pull, d = (e.h - s.L[key]) * P1; e.yas += dt; e.son += dt; if (e.son > 0.12) e.el = 0; e.yon = Math.sign(d) || e.yon;
    if (Math.abs(d) < 0.006) { if (!e.el) { delete s.emir[key]; bit.push({ key, ok: true, yon: e.yon }); } else if (elVar(s, key)) iste(s, key, e.yon); continue; }
    if (e.yas < tepki) continue; iste(s, key, d); if (!elVar(s, key)) { e.vardi = 0; continue; } e.vardi += dt; if (e.vardi < (s.elde ? KILIT[key] || 0.5 : 0)) continue;      // kilidi açar, halatı kavrar
    const v = elHizi(s, key, d, moral), once = s.L[key]; haulLine(s, key, Math.sign(d) * Math.min(v * dt, Math.abs(d) + 0.0005), 1);
    if ((e.h - s.L[key]) * P1 * d < 0) s.L[key] = e.h;      // hedefi geçmez
    if (Math.abs(s.L[key] - once) < 1e-5 && s.engel && s.engel.key === key) { e.durdu += dt; if (e.durdu > 0.5 && !e.el) { delete s.emir[key]; bit.push({ key, ok: false }); } else if (e.durdu > 0.5) e.h = s.L[key]; } else e.durdu = 0;
  }
  return bit;
}
export function halatSifir(s) { s.ciftE = { ...s.L }; s.emir = {}; s.emirNo = s.emirNo || 0; s.istek = {}; s.istekY = {}; s.tutulan = {}; if (s.moral === undefined) s.moral = 1; if (s.elde === undefined) s.elde = null; s.kos = {}; s.engel = null; s.bos = 0; s.cekT = s.cekT || 0; s.kanca = 0; s.kancaG = false; s.kancaT = -9; s.kancaS = 0; s.kancaH = 0; s.vurulu = 0; }

// ---- arayüz için: halatın o anki durumu ----
// d: 'kilit' (sırası değil), 'akiyor' (koyverildi), 'yuk' (yüklü, vinçte), 'gergin', 'lacka'
export function durum(s, key) {
  if (s.kos[key]) return 'akiyor';
  const up = LINE_DEF[key].pull > 0, v = s.L[key], k = alinmis(s, key) < 0.97 ? kisit(s, key, 1) : null; if (k && (up ? k.sinir <= v + 0.001 || (v < 0.13 && k.sinir <= 0.12) : k.sinir >= v - 0.001)) return 'kilit';
  if (s.load[key] > 0.3 && gergin(s, key) > 0.5) return 'yuk';
  return gergin(s, key) > 0.35 ? 'gergin' : 'lacka';
}
// son çekişte duran halat hâlâ aynı nedenle duruyor mu
export function engelSurer(s) { const e = s.engel; if (!e) return false; const k = kisit(s, e.key, e.yon), up = LINE_DEF[e.key].pull * e.yon > 0; if (k && (up ? k.sinir <= s.L[e.key] + 0.004 : k.sinir >= s.L[e.key] - 0.004)) return true; s.engel = null; return false; }
export { buyuk as buyukAd };
