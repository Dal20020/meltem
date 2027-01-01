// Kumanya, ekip ve para: görevde yol boyunca biten ve limandan alınan şeyler, ekibin isteği, küçük cezalar.
//  - Fiyatlar: Aralık 2026 Atina market fiyatları (su, ekmek, makarna, peynir, bira) ve seyir forumlarındaki liman ücretleri (Egina metre başına
//    0,47 avro + KDV, Poros 7 avro, su dolumu 5 avro); balık, buz ve mazot olağan ada fiyatına göre yaklaşıktır.
//  - İnsan: sıcakta kişi başı saatte iki bardak su, günde üç öğün, uzun seyirde yorgunluk. Eksik olunca ekip çalışmayı bırakmaz; geç kalkar, ağır
//    çeker, söylenir. En çok üçte bir yavaşlarlar (js/halat.js). İyi yemek, dinlenme, temiz manevra keyfi geri getirir.
//  - Alkol: limanda keyif, seyirde ağırlık. Kana karışan oran (promil) kişi başı içilenden hesaplanır, saatte 0,15 düşer.
import { clamp } from './lib.js';

export const DEPO = { b55: [40, 12], b65: [60, 20], b76: [80, 40], b86: [120, 60], b95: [160, 80], b104: [200, 110], b116: [240, 130], b125: [300, 160], b137: [400, 200], b152: [500, 250] };      // su, yakıt (litre)
// ad, fiyat, dükkân, ne verir, kilo
export const MAL = {
  ekmek: { ad: 'Köy ekmeği', not: '4 kişilik öğün', f: 1.6, d: 'firin', ver: { ekmek: 4 }, kg: 0.6 }, borek: { ad: 'Peynirli börek', not: '4 kişiye kahvaltı', f: 9, d: 'firin', ver: { kahvalti: 4 }, kg: 0.8 },
  su: { ad: 'İçme suyu, 6 × 1,5 litre', not: '9 litre', f: 2.0, d: 'market', ver: { su: 9 }, kg: 9 }, kahvalti: { ad: 'Peynir, zeytin, yumurta', not: '8 kişilik kahvaltı', f: 13, d: 'market', ver: { kahvalti: 8 }, kg: 2 },
  kuru: { ad: 'Makarna, konserve, zeytinyağı', not: '8 kişilik öğün', f: 9, d: 'market', ver: { kuru: 8 }, kg: 3 }, sebze: { ad: 'Domates, salatalık, karpuz', not: '8 kişilik öğün', f: 9.5, d: 'manav', ver: { sebze: 8 }, kg: 7 },
  balik: { ad: 'Taze balık, 1 kilo', not: '4 kişiye akşam', f: 16, d: 'balikci', ver: { balik: 4 }, kg: 1 }, buz: { ad: 'Buz, 5 kilo', not: 'dolabı 12 saat soğutur', f: 3, d: 'balikci', ver: { buz: 5 }, kg: 5 },
  bira: { ad: 'Bira, altılı', not: '6 kutu', f: 5, d: 'market', ver: { bira: 6 }, kg: 3.2 }, sarap: { ad: 'Şarap, 1,5 litre', not: '10 kadeh', f: 9, d: 'market', ver: { sarap: 10 }, kg: 2 }, uzo: { ad: 'Uzo, 0,7 litre', not: '14 kadeh', f: 13, d: 'market', ver: { uzo: 14 }, kg: 1.2 },
  fistik: { ad: 'Egina fıstığı', not: 'güvertede atıştırmalık', f: 7, d: 'manav', ver: { cerez: 8 }, kg: 0.4, yer: 'Egina' }, badem: { ad: 'Badem kurabiyesi', not: 'Hydra ve Poros işi', f: 8, d: 'firin', ver: { cerez: 8 }, kg: 0.5, yer: 'Poros' },
};
export const DUKKAN = { firin: ['Fırın', [[6.5, 15]]], market: ['Market', [[8, 21]]], manav: ['Manav', [[7.5, 14.5], [17.5, 21]]], balikci: ['Balıkçı', [[7, 13.5]]] };
export const LIMANLAR = {
  Zea: { ad: 'Zea Marina', ucret: 0, su: 4, mazot: 1.72, dukkan: ['market', 'firin', 'manav'], polis: 0, soz: 'Market ve fırın marinanın hemen arkasında. Balık ve buz burada yok: onlar Egina\'da.' },
  Egina: { ad: 'Egina', ucret: 0.58, su: 5, mazot: 1.78, dukkan: ['firin', 'market', 'manav', 'balikci'], polis: 0.55, soz: 'Çarşı rıhtımın hemen ardında: fırın, balıkçılar, kayıkta manav.' },
  Poros: { ad: 'Poros', ucret: 0, sabit: 7, su: 5, mazot: 1.80, dukkan: ['firin', 'market', 'manav', 'balikci'], polis: 0.35, soz: 'Dükkânlar rıhtım boyunca. Su ve elektrik direkten.' },
  Hydra: { ad: 'Hydra', ucret: 0, sabit: 8, su: 0, mazot: 0, dukkan: ['firin', 'market', 'manav'], polis: 0.7, soz: 'Adada araç yok: yükü eşekler taşır. Yakıt ve hortumla su yok.' },
};
const virgul = (x, n = 1) => x.toFixed(n).replace('.', ','), acik = (d, s) => DUKKAN[d][1].some(([a, b]) => s >= a && s < b), saatYaz = (h) => { const m = Math.round(h * 60); return String(Math.floor(m / 60) % 24).padStart(2, '0') + '.' + String(m % 60).padStart(2, '0'); };
export const acilis = (d) => DUKKAN[d][1].map(([a, b]) => `${saatYaz(a)}–${saatYaz(b)}`).join(', ');

export function createKumanya(G) {
  const s = G.s, V = { n: 4, stok: null, para: 0, yorgun: 0, ac: 0, susuz: 0, alk: 0, mahmur: 0, iz: 0, izL: [], soz: {}, neden: '', depo: [80, 40], harcama: [], ogun: {} }; let rast = 7;
  const rnd = () => ((rast = (rast * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
  // olay: ekibin keyfine etkisi. k: −0,3 .. +0,2, birkaç saatte söner
  function etki(k, neden) { V.izL.push({ k, n: neden, t: 0 }); if (V.izL.length > 12) V.izL.shift(); }
  function de(ad, metin, ara = 0.75, tur = 'crew') { if (V.t !== undefined && V.soz[ad] !== undefined && V.t - V.soz[ad] < ara) return; V.soz[ad] = V.t || 0; G.say(metin, tur, 4); }
  function basla(n, saat, kayit) {
    const d = DEPO[G.boat] || DEPO.b76; V.n = n; V.depo = d; Object.assign(V, { yorgun: 0.05, ac: 0, susuz: 0, alk: 0, mahmur: 0, iz: 0, izL: [], soz: {}, harcama: [], ogun: {}, t: saat, eksSu: 0, eksYemek: 0 });
    // yola eksik kumanyayla çıkılır: su üçte bir, yakıt yarıya yakın, dolapta bir kahvaltı
    V.stok = { su: Math.round(d[0] * 0.33), mazot: Math.round(d[1] * 0.45), buz: 0, ekmek: 0, kahvalti: n, sebze: 0, kuru: n, balik: 0, cerez: 0, bira: 0, sarap: 0, uzo: 0 }; V.para = 90 + 45 * n; rast = 7 + Math.floor(saat * 100) + n * 31; if (kayit) { Object.assign(V, kayit); V.depo = d; } keyif(0);
  }
  function ode(m, ne) { V.para = Math.round((V.para - m) * 100) / 100; V.harcama.push([ne, m]); if (V.harcama.length > 40) V.harcama.shift(); }

  // ---- geçen zaman: t0'dan t1'e (saat). durum: { seyir, motor (0..1), sicak, uyku, yatma, limanda } ----
  function gecen(t0, t1, D) {
    const dt = Math.max(0, t1 - t0), S = V.stok; if (!dt || !S) return; V.t = t1; const sa = ((t1 % 24) + 24) % 24, gun = sa > 7 && sa < 23;
    // su, buz, yakıt
    const ihtiyac = V.n * dt * (D.uyku ? 0.05 : gun ? 0.17 + 0.012 * clamp((D.sicak || 27) - 22, 0, 14) : 0.06) * (V.mahmur > 0 ? 1.3 : 1); const al = Math.min(S.su, ihtiyac); S.su -= al; V.susuz = al < ihtiyac * 0.99 ? Math.min(4, V.susuz + dt) : Math.max(0, V.susuz - dt * 6); if (V.susuz > 0.3) V.eksSu = 1;
    S.buz = Math.max(0, S.buz - dt * (0.28 + 0.013 * clamp((D.sicak || 27) - 18, 0, 20))); if (D.motor > 0.02) { S.mazot = Math.max(0, S.mazot - dt * V.depo[1] * (0.012 + 0.052 * D.motor * D.motor * D.motor + 0.02 * D.motor)); if (S.mazot <= 0 && s.motor.on && G.motor) { G.motor.durdur(); de('mazot', 'Yakıt bitti, motor sustu. Yelkenle gideceğiz.', 0.2, 'warn'); } }
    // öğünler
    for (const [h, ad] of [[8, 'kahvaltı'], [13, 'öğle'], [20, 'akşam']]) { const k0 = Math.floor((t0 - h) / 24), k1 = Math.floor((t1 - h) / 24); if (k1 > k0) yemek(ad, D); }
    // yorgunluk ve alkol
    V.yorgun = clamp(V.yorgun + dt * (D.uyku ? -0.16 : D.limanda ? -0.10 : D.seyir ? 0.055 * (1 + 0.5 * V.alk) * (gun ? 1 : 1.5) : 0.02), 0, 1); V.alk = Math.max(0, V.alk - 0.15 * dt); V.mahmur = Math.max(0, V.mahmur - dt); for (const q of V.izL) q.t += dt; V.izL = V.izL.filter((q) => q.t < 6);
    keyif(dt); soylen(sa, D);
  }
  function yemek(ad, D) {
    const S = V.stok, n = V.n, al = (k, m = n) => { if (S[k] >= m * 0.75) { S[k] = Math.max(0, S[k] - m); return true; } return false; }; let p = 0, ne = []; if (D.taverna) return;
    if (ad === 'kahvaltı') { if (al('kahvalti')) { p += 1; ne.push('peynir, zeytin'); } if (al('ekmek')) { p += 1; ne.push('ekmek'); } } else if (ad === 'öğle') { if (al('sebze')) { p += 1; ne.push('salata, karpuz'); } if (al('ekmek')) { p += 1; ne.push('ekmek'); } else if (p && al('cerez')) p += 0.5; } else { const an = al('balik') ? 'balık' : al('kuru') ? 'makarna' : ''; if (an) { p += 1.3; ne.push(an); } if (al('sebze', n * 0.5)) p += 0.4; if (al('ekmek', n * 0.5)) p += 0.4; }
    if (p >= 1.8) { V.ac = 0; etki(0.07, `${ad} güzeldi`); de('yemek', `${ad[0].toLocaleUpperCase('tr') + ad.slice(1)}: ${ne.join(', ')}. Eline sağlık.`, 0.1); } else if (p >= 0.9) { V.ac = Math.max(0, V.ac - 1); de('yemek', `${ad[0].toLocaleUpperCase('tr') + ad.slice(1)}: ${ne.join(', ')}. ${S.ekmek < n * 0.5 ? 'Ekmek de olsa iyiydi.' : 'İdare ettik.'}`, 0.1); } else { V.ac = Math.min(3, V.ac + 1); V.eksYemek = (V.eksYemek || 0) + 1; etki(-0.08, `${ad} yenmedi`); de('yemek', ad === 'öğle' ? 'Öğle oldu, dolapta yiyecek yok. Karnımız zil çalıyor.' : `${ad[0].toLocaleUpperCase('tr') + ad.slice(1)} için bir şey kalmamış.`, 0.1, 'warn'); }
  }
  // ekibin isteği: hedefe birkaç saatte yaklaşır, olaylar hemen etkiler
  function keyif(dt) {
    const S = V.stok, L = [[0.34 * V.yorgun, 'yorgun'], [V.susuz > 0 ? 0.12 + 0.10 * Math.min(2, V.susuz) : S.su < V.n * 1.2 ? 0.05 : 0, 'susuz'], [0.11 * V.ac, 'aç'], [V.mahmur > 0 ? 0.07 : 0, 'başı ağrıyor']]; let h = 0.93; for (const [k] of L) h -= k; L.sort((a, b) => b[0] - a[0]); V.neden = L[0][0] > 0.06 ? L[0][1] : ''; let i = 0; for (const q of V.izL) i += q.k * Math.exp(-q.t / 2.2); V.iz = clamp(i, -0.35, 0.22); if (!V.neden && V.iz < -0.08) V.neden = 'canı sıkkın';
    V.taban = V.taban === undefined || dt === 0 ? h : V.taban + (h - V.taban) * (1 - Math.exp(-dt / 0.9)); const m = clamp(V.taban + V.iz, 0.12, 1); G.moral = m * (1 - 0.30 * sarhos()); V.keyif = m;
  }
  const sarhos = () => clamp((V.alk - 0.45) / 0.9, 0, 1);
  const kayar = () => clamp(0.55 * sarhos() + 0.35 * clamp((V.yorgun - 0.72) / 0.28, 0, 1), 0, 0.6);      // kasılan halatın elden kayma olasılığı
  const ad = () => { const m = V.keyif, y = m > 0.80 ? 'keyifli' : m > 0.62 ? 'iyi' : m > 0.45 ? 'isteksiz' : m > 0.28 ? 'küskün' : 'bezgin'; return y + (V.neden && m < 0.80 ? `, ${V.neden}` : ''); };
  function soylen(sa, D) {
    const S = V.stok; if (D.sessiz) return; if (V.susuz > 0.25) de('su0', 'Su bitti. Dilimiz damağımıza yapıştı.', 0.8, 'warn'); else if (S.su < V.n * 1.5) de('su1', `Depoda ${Math.round(S.su)} litre su kaldı. İlk limanda almalıyız.`, 2.5); if (V.yorgun > 0.72) de('yor', 'Kollar kalmadı. Bir mola versek?', 1.2); else if (V.keyif < 0.40) de('kus', 'Tamam, geliyoruz… Acelesi yok ya.', 0.9); if (S.mazot < V.depo[1] * 0.12 && S.mazot > 0) de('maz', `Yakıt azaldı: ${Math.round(S.mazot)} litre.`, 3);
  }

  // ---- içki, mola, limandaki işler. Dönen: { dk, metin } ya da { hata } ----
  function icki(tur) {
    const S = V.stok, n = V.n, T = { bira: ['bira', 0.27, 'bira'], sarap: ['sarap', 0.24, 'kadeh şarap'], uzo: ['uzo', 0.25, 'kadeh uzo'] }[tur]; if (S[T[0]] < n) return { hata: `Herkese yetecek ${tur === 'bira' ? 'bira' : tur === 'sarap' ? 'şarap' : 'uzo'} yok.` }; const lim = G.gorev.limanda(); if (V.alk > 1.3) return { hata: 'Bu kadarı yeter.' }; if (!lim && tur === 'uzo') return { hata: 'Uzo seyirde içilmez: bağlanınca, balığın yanında.' };
    S[T[0]] -= n; V.alk += T[1]; const buz = S.buz > 0.5; if (tur === 'uzo' && buz) S.buz -= 0.5; etki(lim ? (buz || tur === 'sarap' ? 0.09 : 0.05) : buz ? 0.05 : 0.02, buz ? `soğuk ${tur === 'bira' ? 'bira' : 'içki'}` : 'içki'); keyif(0); if (V.alk > 1.0) V.mahmurluk = 1;
    return { dk: lim ? 25 : 5, metin: lim ? `Herkese birer ${T[2]}${buz ? ', buz gibi' : ', ılık'}. Güzel oldu.` : V.alk > 0.5 ? 'Bir tane daha açıldı. Eller ağırlaştı: manevrada dikkat.' : `Herkese birer ${T[2]}${buz ? ', buz gibi' : ', ılık'}. Seyirdeyiz, bu kadar.` };
  }
  const A = {
    V, MAL, DUKKAN, LIMANLAR, basla, gecen, etki, ode, sarhos, kayar, ad, icki, rnd, acik, acilis, keyif: () => V.keyif,
    kaydet: () => ({ n: V.n, stok: Object.fromEntries(Object.entries(V.stok || {}).map(([k, v]) => [k, +v.toFixed(2)])), para: V.para, yorgun: +V.yorgun.toFixed(3), ac: V.ac, susuz: +V.susuz.toFixed(2), alk: +V.alk.toFixed(3), mahmur: V.mahmur, izL: V.izL, taban: V.taban, t: V.t, harcama: V.harcama, eksSu: V.eksSu, eksYemek: V.eksYemek }),
    // çarşı: sepet { mal: adet }. Süre: yürüyüş, dükkânlar, taşıma. Kapalı dükkân: hata
    carsi(sepet, liman, saat) {
      const sa = ((saat % 24) + 24) % 24, D = new Set(); let tut = 0, kg = 0; for (const k in sepet) { if (!sepet[k]) continue; const m = MAL[k]; if (!acik(m.d, sa)) return { hata: `${DUKKAN[m.d][0]} kapalı (${acilis(m.d)}).` }; D.add(m.d); tut += m.f * sepet[k]; kg += m.kg * sepet[k]; } if (!D.size) return { hata: 'Sepet boş.' }; if (tut > V.para) return { hata: 'Para yetmiyor.' };
      const tas = Math.ceil(kg / (V.n * 11)), dk = Math.round(8 + D.size * 6 + tas * 5); for (const k in sepet) { if (!sepet[k]) continue; for (const q in MAL[k].ver) V.stok[q] = Math.min(q === 'su' ? V.depo[0] + 36 : 999, V.stok[q] + MAL[k].ver[q] * sepet[k]); } ode(tut, 'çarşı'); keyif(0); return { dk, tut, metin: `Çarşı: ${D.size} dükkân, ${Math.round(kg)} kilo${tas > 1 ? `, ${tas} sefer taşıma` : ''}. ${virgul(tut, 2)} €.` };
    },
    suDoldur(L) { const y = V.depo[0] - V.stok.su; if (y < 4) return { hata: 'Depo zaten dolu.' }; if (L.su > V.para) return { hata: 'Para yetmiyor.' }; V.stok.su = V.depo[0]; ode(L.su, 'su'); return { dk: Math.round(8 + y / 9), metin: `Depo doldu: ${V.depo[0]} litre su.` }; },
    mazotAl(L) { const y = Math.floor(V.depo[1] - V.stok.mazot); if (y < 5) return { hata: 'Yakıt deposu dolu.' }; const m = Math.min(y, Math.floor(V.para / L.mazot)); if (m < 5) return { hata: 'Para yetmiyor.' }; V.stok.mazot += m; ode(m * L.mazot, 'yakıt'); return { dk: 30 + Math.round(m / 12), metin: `Tanker rıhtıma geldi: ${m} litre, ${virgul(m * L.mazot, 2)} €.` }; },
    taverna(aksam) { const f = Math.round(V.n * (aksam ? 24 : 18)); if (f > V.para) return { hata: 'Para yetmiyor.' }; ode(f, 'taverna'); V.ac = 0; V.alk += 0.3; etki(0.12, 'taverna'); keyif(0); return { dk: aksam ? 110 : 80, metin: `Tavernada ${aksam ? 'akşam yemeği' : 'öğle yemeği'}: ${f} €. Herkesin yüzü güldü.`, taverna: 1 }; },
  };
  return A;
}
