// Halat mantığı sınaması (tarayıcı gerekmez): karşı halat laçka oluyor mu, sırası gelmeyen halat duruyor mu, her engelin çözümü yapılabiliyor mu.
import { createBoatState, stepBoat, haulLine, presetSailing, presetMoored, setBoat, BOAT, LINE_DEF, LINE_KEYS, REEF_MARK, KN, DEG } from '../../js/physics.js';
import { kisit, durum, gergin, yukKg } from '../../js/halat.js';
import { BOATS, derive } from '../../js/boats.js';
let kotu = 0; const ok = (ad, d, ek = '') => { if (!d) kotu++; console.log(d ? 'tamam ' : 'HATA  ', ad, ek); };
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
function kur(kn, twa, moored) {
  const s = createBoatState(), W = { dir: 0, speed: kn * KN }, env = { seaHs: 0.2, seaDir: Math.PI, windAt: () => W, waveHeight: () => 0 };
  if (moored) { presetMoored(s); s.psi = 0.03; } else { presetSailing(s); s.psi = -twa * DEG; s.u = 1.8; s.tackSide = twa > 0 ? -1 : 1; s.boom = -0.4 * Math.sign(twa); s.jib = -0.4 * Math.sign(twa); }
  let t = 0; const o = { s, env, hedef: twa, ev: [] };
  o.git = (sn, f) => { for (let i = 0; i < sn * 60; i++) { if (f) f(1 / 60); if (!moored) { const e = wrap(s.twa - o.hedef * DEG), om = Math.max(-0.4, Math.min(0.4, 1.3 * e)); s.rudderCmd = Math.max(-1, Math.min(1, 3.5 * (om - s.om))); } else { s.psi = 0.03; s.u = s.v = s.om = 0; } stepBoat(s, env, 1 / 60, t); t += 1 / 60; for (const q of s.events) o.ev.push(q); s.events.length = 0; } };
  o.cek = (key, amt, sn = 1.5) => o.git(sn, (dt) => haulLine(s, key, amt * dt / sn)); return o;
}
// 1) bağlı tekne: yelken basma sırası
{ setBoat(null); const o = kur(8, 0, true), { s } = o, L = s.L; L.mainSheet = 0.25; L.vang = 0.6; L.balanc = 1;
  o.cek('halyard', 6, 4); ok('ıskota kasılıyken mandar yarıda durur', L.halyard < 0.63 && s.engel && /ıskota/i.test(s.engel.m), `${L.halyard.toFixed(2)} ${s.engel && s.engel.m}`); ok('mandar şeridi kilitli görünür', durum(s, 'halyard') === 'kilit');
  L.mainSheet = 0.95; o.cek('halyard', 6, 4); ok('palanga kasılıyken son karış gelmez', Math.abs(L.halyard - 0.93) < 0.01 && /palanga/i.test(s.engel.m), `${L.halyard.toFixed(2)} ${s.engel && s.engel.m}`);
  o.cek('vang', -3, 1); o.cek('halyard', 4, 3); ok('ikisi boşlanınca tepeye çıkar', L.halyard > 0.99, L.halyard.toFixed(2)); o.cek('balanc', -3, 1); ok('balançina boşlanır', L.balanc < 0.03);
  o.cek('halyard', -3, 2); ok('balançina boşken yelken indirilmez', L.halyard > 0.93 && /[Bb]alançina/.test(s.engel.m), `${L.halyard.toFixed(2)} ${s.engel && s.engel.m}`); o.cek('balanc', 3, 1.5); o.cek('halyard', -5, 4); ok('balançina kasılınca iner', L.halyard < 0.03, L.halyard.toFixed(2));
  o.cek('vang', 3, 1.5); ok('yelken inikken palanga balançinayı düşürmez', L.balanc > 0.97 && L.vang > 0.3, `palanga ${L.vang.toFixed(2)} balançina ${L.balanc.toFixed(2)}`); o.cek('vang', -3, 1);
  o.cek('jibP', 3, 1.5); ok('sarılı flokun ıskotası kasılmaz', L.jibP >= 0.899 && /sarılı/.test(s.engel.m), `${L.jibP.toFixed(2)} ${s.engel && s.engel.m}`); }
// 2) seyir: karşı halat
for (const sg of [1, -1]) { const o = kur(11, 60 * sg), { s } = o, L = s.L; s.autoMain = s.autoJib = s.autoTune = true; o.git(20); s.autoMain = s.autoJib = false; const w = s.jib < 0 ? 'jibP' : 'jibS', z = w === 'jibP' ? 'jibS' : 'jibP';
  ok(`(${sg > 0 ? 'sancak' : 'iskele'} kontra) çalışan ıskota gergin, öbürü laçka`, gergin(s, w) > 0.6 && gergin(s, z) < 0.1, `${w} ${gergin(s, w).toFixed(2)} ${z} ${gergin(s, z).toFixed(2)} yük ${yukKg(s, w).toFixed(0)} kg`);
  o.ev.length = 0; const v0 = L[w]; o.cek(z, 0.55, 1.0); ok('  boşunu almak öbürünü bırakmaz', L[w] === v0 && !o.ev.some((e) => e.type === 'lacka'), `${z} ${L[z].toFixed(2)}`);
  o.cek(z, 1.5, 2.5); ok('  gerilince öbürü laçka olur', L[w] > 0.97 && o.ev.some((e) => e.type === 'lacka' && e.key === w), `${w} ${L[w].toFixed(2)} ${z} ${L[z].toFixed(2)} flok ${(s.jib / DEG).toFixed(0)}°`);
  o.ev.length = 0; o.cek(w, 3, 4); ok('  geri çekince roller döner', L[z] > 0.97 && L[w] < 0.4, `${w} ${L[w].toFixed(2)} ${z} ${L[z].toFixed(2)}`);
  const mw = s.mainKey, mz = mw === 'mainP' ? 'mainS' : 'mainP'; o.cek(mw, -1, 0.5); o.cek(mw, 1.5, 2); o.cek(mz, 3, 4); ok('  ana ıskota: biri kasılınca öbürü laçka', L[mz] < 0.2 && gergin(s, mw) < 0.15 && durum(s, mw) === 'lacka', `${mw} ${L[mw].toFixed(2)} ${mz} ${L[mz].toFixed(2)} bumba ${(s.boom / DEG).toFixed(0)}°`); o.cek(mw, 4, 5); ok('  ana ıskota: geri', L[mw] < 0.2 && gergin(s, mz) < 0.15, `bumba ${(s.boom / DEG).toFixed(0)}°`); }
// 3) camadan: sıra, boyunduruk, yeniden tam yelken
{ const o = kur(20, 60), { s } = o, L = s.L; s.autoMain = s.autoJib = s.autoTune = true; o.git(20); s.autoMain = s.autoTune = false; o.cek('reef1', 3, 1.5); ok('camadan halatı mandar inmeden gelmez', L.reef1 <= 0.121 && /mandar/.test(s.engel.m), s.engel && s.engel.m);
  o.cek('halyard', -2, 1.5); ok('balançina boşken camadana inilmez', L.halyard > 0.93, s.engel && s.engel.m); L.mainSheet = 0.95; o.cek('vang', -2, 1); o.git(3); o.cek('balanc', 3, 1.5); o.git(1.5, (dt) => { if (L.halyard > 0.82) haulLine(s, 'halyard', -0.4 * dt); }); while (L.halyard > 0.825) o.cek('halyard', -0.05, 0.1); o.git(1.6); ok('ön yaka boyunduruğa takıldı', s.kanca === 1 && o.ev.some((e) => e.type === 'kanca'), 'mandar ' + L.halyard.toFixed(3));
  o.cek('halyard', 2, 2); ok('mandar işarette durur', Math.abs(L.halyard - REEF_MARK[1]) < 0.004, L.halyard.toFixed(3)); o.cek('reef1', 5, 3); ok('camadan halatı şimdi gelir', L.reef1 > 0.95, L.reef1.toFixed(2)); o.git(1); o.cek('halyard', 2, 1.5); ok('camadan vuruluyken mandar çıkmaz', Math.abs(L.halyard - REEF_MARK[1]) < 0.004);
  o.cek('reef1', -3, 1.5); o.git(1); o.cek('halyard', 4, 4); ok('kaningam kasılıyken son karış gelmez', L.halyard < 0.97 && /[Kk]aningam/.test(s.engel.m), s.engel && s.engel.m); o.cek('cunningham', -3, 1); o.cek('halyard', 4, 3); ok('çözülünce tam yelken', L.halyard > 0.98, `${L.halyard.toFixed(2)} ${s.engel ? s.engel.m : ''} kuvvet ${s.fMain.toFixed(0)} yaprak ${s.luffMain.toFixed(2)}`); }
// 4) önleyici ile ana ıskota
{ const o = kur(11, 170), { s } = o, L = s.L; s.autoMain = s.autoJib = s.autoTune = true; o.git(25); s.autoMain = false; o.cek('preventer', 3, 1.5); ok('önleyici bumba açıkken bağlanır', L.preventer > 0.9, `bumba ${(s.boom / DEG).toFixed(0)}°`); o.ev.length = 0; o.cek(s.mainKey, 2.5, 3); ok('ıskota kasılınca önleyici laçka olur', L.preventer < 0.05 && o.ev.some((e) => e.key === 'preventer'), `${L.preventer.toFixed(2)} bumba ${(s.boom / DEG).toFixed(0)}°`);
  o.hedef = 50; s.autoMain = true; o.git(15); s.autoMain = false; o.cek('preventer', 3, 1); ok('bumba içerideyken bağlanmaz', L.preventer < 0.3, s.engel && s.engel.m); }
// 5) rastgele el: hiçbir durumda NaN, iki ucu birden gergin ıskota ya da çözümsüz engel kalmaz
{ let r = 12345; const rnd = () => ((r = (r * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff); let nan = 0, cift = 0, coz = 0, sayi = 0; const cozsuz = new Set();
  for (const d of BOATS) { setBoat(derive(d)); for (let tur = 0; tur < 3; tur++) { const o = kur(6 + rnd() * 18, (rnd() < 0.5 ? -1 : 1) * (45 + rnd() * 120)), { s } = o, L = s.L; s.autoMain = rnd() < 0.3; s.autoJib = rnd() < 0.3; s.autoTune = rnd() < 0.4; o.git(8);
    for (let i = 0; i < 40; i++) { const k = LINE_KEYS[(rnd() * LINE_KEYS.length) | 0]; if (k.startsWith('jib')) s.autoJib = false; if (k.startsWith('main')) s.autoMain = false; o.cek(k, (rnd() < 0.62 ? 1 : -1) * (0.3 + rnd() * 3), 0.8); if (rnd() < 0.2) o.hedef = (rnd() < 0.5 ? -1 : 1) * (45 + rnd() * 125);
      for (const q of ['x', 'psi', 'u', 'v', 'phi', 'boom', 'jib']) if (!Number.isFinite(s[q])) nan++;
      if (s.areaJib > 0 && gergin(s, 'jibP') > 0.95 && gergin(s, 'jibS') > 0.95 && !s.kos.jibP && !s.kos.jibS) { const lo = 12 - 3 - 110 * Math.pow(L.jibS, 1.3), hi = -12 + 3 + 110 * Math.pow(L.jibP, 1.3); if (lo > hi + 2) cift++; }
      const acik = (kk, y, n) => { const e2 = kisit(s, kk, y), v = L[kk], up = LINE_DEF[kk].pull * y > 0; if (!e2 || (up ? e2.sinir > v + 0.02 : e2.sinir < v - 0.02) || (y < 0 && Math.abs(v - (LINE_DEF[kk].pull > 0 ? 0 : 1)) < 0.12)) return true; if (!e2.coz) return /rüzgâr|[Oo]rsa|boşla|gönder/.test(e2.m); return n > 0 && Object.entries(e2.coz).some(([k3, y3]) => acik(k3, y3, n - 1)); };
      for (const q of LINE_KEYS) { const e = kisit(s, q, 1); if (!e || !e.coz || durum(s, q) !== 'kilit') continue; sayi++; if (!Object.entries(e.coz).some(([kk, y]) => acik(kk, y, 4))) { coz++; cozsuz.add(`${q}: ${e.m} ← ${JSON.stringify(e.coz)}`); } } } } } setBoat(null);
  ok('rastgele 1200 halat hareketi: sayılar sağlam', nan === 0, nan); ok('iki flok ıskotası birden kasılı kalmıyor', cift === 0, cift); ok('her engelin çözümü yapılabilir', coz === 0, `${sayi} engel, çözümsüz ${coz} ${[...cozsuz].slice(0, 4).join(' | ')}`); }
console.log(kotu ? `SONUÇ: ${kotu} HATA` : 'SONUÇ: hepsi geçti'); process.exit(kotu ? 1 : 0);
