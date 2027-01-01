// Filo: küçükten büyüğe on özgün yelkenli. Hiçbiri gerçek bir markanın ya da modelin kopyası değildir;
// ölçüler o boydaki teknelerde alışılmış aralıklardan seçilmiş, biçimler burada tasarlanmıştır.
// Her tekne üç şeyle tanımlanır:
//   gerçek ölçüler  : boy, en, su çekimi, boş ağırlık, mürettebat, borda yüksekliği, direk yüksekliği
//   biçim           : gövde formu (hull.js), arma oranları, güverte ve renkler (boatmodel.js)
//   karakter        : dengelilik (g = GM / en), salma tipi (kc: veter, ar: açıklık oranı)
//   balon           : simetrik (gönderli) ya da asimetrik (bastonlu), renkleri ve deseni; ölçüleri armadan çıkar (derive)
// Görüntü: 7,6 m'lik model üç eksende ayrı ölçeklenir (en, yükseklik, boy). Fizik: tekne boy ölçeğiyle (K = boy / 7,6)
// 7,6 m'lik model tekneye indirgenir (Froude benzerliği); kütle, yelken alanı, doğrultma momenti gibi büyüklükler
// gerçek değerlerinden K'nin kuvvetlerine bölünerek bulunur (derive).
import { setHullForm, hullVolume, hullWaterline, hullHydro, sheerY, zOfS } from './hull.js';
import { balonEn } from './balonbez.js';

// Gövde aileleri. Çizgiler gerçek teknelerde görülen iki ana akımı izler:
//   klasik: uzun baş ve kıç bodoslamalar (su hattı boyun üçte ikisi kadar), dar kıç, yuvarlak kesit, başa ve kıça yükselen küpeşte hattı, ağır gövde;
//   modern: dik baş ve uzun su hattı, genişliğini kıça kadar taşıyan gövde, sintine köşesi (chine), düz küpeşte hattı, yüksek borda.
// wf: su hattı ataleti düzeltmesi. Modern gövdelerde borda su hattından yukarı doğru açılır (su hattı genişliği en büyük genişlikten
// belirgin dardır); modeldeki kesit bunu taşımadığı için biçim dengesi o oranda azaltılır. Klasik gövde su hattında neredeyse en geniş yerindedir.
const SPOR = { wf: 0.80, s0: 0.33, ta: 0.05, pb: 1.7, kb: 15, ks: 0.04, ka: 1.9, n0: 4.6, nA: 1.5, nF: 1.7, shB: 0.05, shS: 0.0 };
const MODERN = { wf: 0.85, s0: 0.36, ta: 0.09, pb: 2.35, kb: 12, ks: 0.02, ka: 1.8, n0: 4.2, nA: 0.9, nF: 1.9, shB: 0.10, shS: 0.0 };
const KLASIK = { wf: 1.25, s0: 0.47, ta: 0.55, pb: 1.65, kb: 3.2, ks: 0.45, ka: 1.05, n0: 2.3, nA: 0.0, nF: 0.95, shB: 0.36, shS: 0.14 };
const ORTA = { wf: 0.95, s0: 0.40, ta: 0.16, pb: 2.05, kb: 8.5, ks: 0.06, ka: 1.7, n0: 3.3, nA: 0.5, nF: 1.45, shB: 0.16, shS: 0.03 };

// bal: safra oranı (safra / boş ağırlık) · kc, ar: salmanın veter ve açıklık oranı (taban tekneye göre) · rudHeel: yatınca dümenin tutuş kaybı (çift dümende az)
export const BOATS = [
  { id: 'b55', flokRay: 0, sertPalanga: true, balon: { tip: 'asim', renk: ['#c2281f', '#f2f1ec', '#16181c'], desen: 'capraz' }, araba: true, yanKol: 0.45, ad: 'İMBAT', tip: 'sportif günlük tekne', boy: 5.5, en: 2.25, sc: 1.30, dep: 620, kisi: 2, fb: 0.56, mastH: 9.0,
    form: SPOR, rig: { frac: 0.84, boom: 3.50, jibFoot: 2.95, roach: 0.62, head: 0.55 }, bal: 0.38, kc: 0.8, ar: 1.2,
    look: { yipranma: 0.8, hull: '#c2281f', stripe: '#f2f1ec', line: '#f2f1ec', foul: '#1b1d20', ink: '#f2f1ec', sail: 'gri', cabinH: 0.20, steer: 'yeke', yeke: 'karbon', yekeBoy: 1.30, rud: 'asma', rails: false, spr: 1, keel: 'bulb', sprit: 0.95, spritR: 0.038, mast: 'karbon', kupeste: 'yok', demir: 'yok', merdiven: false, koc: [0.86], gosterge: 2, supurge: 0.34,
      govde: { tip: 'kose', y0: 0.20, y1: 0.44, s1: 0.86, e: 0.032 },
      boya: { alan: [{ renk: '#f2f1ec', p: [[0.60, 0.156], [0.665, 0.156], [0.80, 0.90], [0.735, 0.90]] }, { renk: '#16181c', p: [[0.685, 0.156], [0.712, 0.156], [0.847, 0.90], [0.82, 0.90]] }, { renk: '#f2f1ec', p: [[0.730, 0.156], [0.743, 0.156], [0.878, 0.90], [0.865, 0.90]] }], yazi: { font: 'italic 800 {b}px "Arial Narrow", "Helvetica Neue", Arial, sans-serif', boy: 74, u: 0.16, y: 0.47 } },
      ayna: { fr: [-0.5, 0.5], frY: 0.30 }, guverte: { jel: [230, 231, 230], sunger: [62, 65, 70] }, don: { gel: '#e9eae8', bez: '#c3c8cd', renk: '#c2281f' },
      yelken: { tip: 'membran', bez: [164, 168, 174], lif: [18, 20, 24, 0.55], no: '0550', noRenk: '#c2281f', amb: 'imbat', ambRenk: '#c2281f', tam: true, balen: [0.14, 0.29, 0.44, 0.59, 0.74, 0.88], takviye: 'rgba(60,64,70,0.75)', uv: null } },
    oz: 'Dik baş, açık kıç, direğe kadar uzanan havuzluk, ayak kayışları, bulblu salma, karbon baş bastonu. Korkuluk yok.',
    not: 'Hafif ve çevik; dalgada çok oynar, erken camadan ister.' },
  { id: 'b65', balon: { tip: 'sim', renk: ['#e07a2e', '#f3ead6', '#3f7f88'], desen: 'serit' }, ad: 'ESİNTİ', tip: 'çift salmalı küçük gezi teknesi', boy: 6.5, en: 2.45, sc: 0.95, dep: 1300, kisi: 2, fb: 0.68, mastH: 8.9,
    form: { wf: 0.95, s0: 0.43, ta: 0.24, pb: 2.1, kb: 6.5, ks: 0.08, ka: 1.7, n0: 3.1, nA: 0.3, nF: 1.4, shB: 0.20, shS: 0.05 }, rig: { frac: 0.86, boom: 3.20, jibFoot: 3.0, roach: 0.44, head: 0.14 }, bal: 0.38, kc: 1.5, ar: 0.55,
    look: { yipranma: 0.55, hull: '#7ea6ad', stripe: '#f3ead6', line: '#8a5230', foul: '#5a2622', ink: '#f3ead6', sail: 'kizil', cover: '#6e3222', cabinH: 0.42, steer: 'yeke', yeke: 'kavisli', yekeBoy: 1.25, rud: 'asma', palaM: 'ahsap', rails: true, spr: 1, keel: 'cift', sprit: 0, demirK: 0.72, irgat: 'gomme', merdiven: -0.52, bayrakX: -0.80, koc: [0.86, 0.36, 0.06],
      govde: { tip: 'kontra', t: [0.40, 0.70] }, citalar: [{ d: 0.165, m: 'ahsap', r: 0.017 }],
      boya: { kusak: { h: 0.165, renk: '#f3ead6' }, yazi: { font: '600 {b}px "Trebuchet MS", Verdana, sans-serif', boy: 34, u: 0.075, y: 0.43, renk: '#f3ead6' } },
      ayna: { ad: [0.53, 50, '#f3ead6', '600 {b}px "Trebuchet MS", Verdana, sans-serif'], liman: [0.38, 24] }, guverte: { jel: [241, 232, 212], gri: [205, 197, 176] }, don: { gel: '#f1e8d4', bez: '#3f5f66', renk: '#2a2d32', toplu: '#8c4630' },
      yelken: { tip: 'capraz', bez: [152, 74, 48], dikis: [64, 26, 14, 0.55], no: '650', noRenk: '#f3ead6', amb: 'esinti', ambRenk: '#f3ead6', takviye: 'rgba(112,50,32,0.9)', uv: null } },
    oz: 'Düz levhalardan yapılmış köşeli gövde, bordadan bordaya yükselen kamara, açılır tavan, çift salma, kızıl yelkenler, takma motor.',
    not: 'Kolay ve bağışlayıcı; sığ koylara girer, rüzgâra pek yaklaşamaz, biraz düşer.' },
  { id: 'b76', balon: { tip: 'sim', renk: ['#14305e', '#f4f3ee', '#e2592a'], desen: 'radyal' }, ad: 'MELTEM', tip: 'eğitim sloopu', boy: 7.6, en: 2.54, sc: 1.60, dep: 1500, kisi: 3, fb: 0.80, mastH: 10.6,
    form: {}, rig: { frac: 0.86, boom: 3.30, jibFoot: 3.05, roach: 0.50, head: 0.16 }, bal: 0.35, kc: 1.0, ar: 1.0,
    look: { hull: '#f2f1ec', stripe: '#14294a', line: '#b8892f', foul: '#7a1d1d', ink: '#14294a', sail: 'beyaz', cabinH: 0.36, steer: 'yeke', rails: true, spr: 1, keel: 'bulb', sprit: 0, koc: [0.55, 0.36, 0.10],
      ayna: { ad: [0.56, 62, '#14294a'], liman: [0.38, 26] } },
    oz: 'Kesirli arma, bulblu salma, yeke; her halatı elinin altında olan yalın bir yerleşim.',
    not: 'Eğitim teknesi: dengeli, her halatı elde.' },
  { id: 'b86', balon: { tip: 'sim', renk: ['#17452f', '#efe3c0', '#b9882f'], desen: 'dilim' }, ad: 'POYRAZ', tip: 'klasik gezi teknesi', boy: 8.6, en: 2.60, sc: 1.40, dep: 3400, kisi: 3, fb: 0.80, mastH: 11.0,
    form: KLASIK, rig: { frac: 0.985, boom: 3.15, jibFoot: 3.25, roach: 0.34, head: 0.10, baston: 0.60 }, bal: 0.42, kc: 2.2, ar: 0.45,
    look: { yipranma: 0.35, hull: '#17372b', stripe: '#efe6cf', line: '#c9a24a', foul: '#7a1d1d', ink: '#c9a24a', sail: 'krem', cover: '#17372b', cabinH: 0.38, steer: 'yeke', yeke: 'kavisli', yekeBoy: 1.10, dumenZ: 2.62, rails: false, spr: 1, keel: 'uzun', skeg: true, sprit: 0, mast: 'ahsap', direkK: 1.12, hirdavat: 'bronz', irgat: 'yatay', fenerTahtasi: true, merdiven: false, bayrakX: 0.0, koc: [0.86, 0.50, 0.05],
      govde: { tip: 'bindirme', n: 9, t0: 0.27, e: 0.020, egim: -0.36 },
      boya: { altin: { d: 0.125, renk: '#cfa94f', en: 2.2, s0: 0.03, s1: 0.785, uc: 'sarmal' }, yazi: { font: 'italic 600 {b}px Georgia, "Times New Roman", serif', boy: 30, u: 0.830, y: 0.84, renk: '#cfa94f' } },
      ayna: { ahsap: true, ad: [0.78, 58, '#e0b95c'], liman: [0.645, 26, 'italic 600 {b}px Georgia, serif'] }, guverte: { tik: [178, 130, 86], agarma: 0.34, kaymaz: [226, 214, 184], jel: [238, 229, 206] }, don: { gel: '#efe6cf', bez: '#6e2a26', ahsap: '#dba993', toplu: '#ece0c2' },
      yelken: { tip: 'dikey', bez: [238, 226, 196], dikis: [150, 128, 88, 0.55], no: '86', noRenk: '#17372b', amb: 'poyraz', ambRenk: '#17372b', takviye: 'rgba(214,196,156,0.9)', uv: null, balen: [0.30, 0.50, 0.68, 0.84] } },
    oz: 'Bindirme kaplama ahşap gövde, uzun bodoslamalar, uzun salma; maun kamara, pirinç lumbozlar, ahşap direk ve cıvadra.',
    not: 'Ağır ve yumuşak; dalgayı yarar, çabuk yatar ama yatınca durur.' },
  { id: 'b95', flokRay: 0, balon: { tip: 'asim', renk: ['#3f86b4', '#eef3f5', '#9fd0d8'], desen: 'dalga' }, ad: 'KIBLE', tip: 'modern aile teknesi', boy: 9.5, en: 3.35, sc: 1.75, dep: 4700, kisi: 4, fb: 1.05, mastH: 14.9,
    form: MODERN, rig: { frac: 0.92, boom: 3.20, jibFoot: 2.70, roach: -0.10, head: 0.06 }, bal: 0.28, kc: 1.3, ar: 0.8, rudHeel: 0.15,
    look: { yipranma: 0.45, hull: '#f3f4f2', stripe: '#2e5d7c', line: '#9fb6c4', foul: '#1b2530', ink: '#2e5d7c', sail: 'beyaz', cover: '#2e5d7c', cabinH: 0.34, hullWin: [[0.300, 0.405, 0.50, 0.60, 0.30], [0.440, 0.655, 0.505, 0.61, 0.30]], steer: 'simit', rud: 2, rails: true, spr: 2, keel: 'fin', sprit: 0, direkK: 1.22, kupeste: 'ince', irgat: 'gomme', demirK: 0.95, merdiven: false, simidi: 'nal', kork: { on: 'acik', arka: 'acik', ara: 0.30 }, koc: [0.88, 0.50, 0.075],
      govde: { tip: 'kose', y0: 0.27, y1: 0.55, s1: 0.95, e: 0.042 },
      boya: { yazi: { font: '300 {b}px "Helvetica Neue", Arial, sans-serif', boy: 46, ara: 9, u: 0.105, y: 0.44 } },
      ayna: { kapak: [0.88, 0.20, 0.87], kol: 1, ad: [0.62, 66, '#2e5d7c', '300 {b}px "Helvetica Neue", Arial, sans-serif', 1.1], liman: [0.40, 27], egzoz: 1.0 }, guverte: { jel: [237, 239, 238], kaymaz: [205, 208, 207], tik: [178, 136, 96], agarma: 0.40 }, don: { gel: '#eceeed', bez: '#38576b', toplu: '#eeeeea' },
      yelken: { tip: 'radyal', bez: [240, 240, 236], dikis: [140, 146, 150, 0.40], no: '950', noRenk: '#2e5d7c', amb: 'kible', ambRenk: '#2e5d7c', uv: 'rgba(46,93,124,0.95)', balen: [] } },
    oz: 'Dik baş, geniş kıç, çift dümen, borda pencereleri; direğe sarılan ana yelken, kendinden tramola atan flok, serpinti körüğü, kıçta katlanan yüzme platformu.',
    not: 'Geniş ve rahat; az yatar, az kişiyle kolay kullanılır.' },
  { id: 'b104', sertPalanga: true, balon: { tip: 'asim', renk: ['#1b1d21', '#c2281f', '#c9ced3'], desen: 'simsek' }, araba: true, ad: 'LODOS', tip: 'performans gezi teknesi', boy: 10.4, en: 3.45, sc: 2.10, dep: 4900, kisi: 5, fb: 1.00, mastH: 15.6,
    form: SPOR, rig: { frac: 0.88, boom: 3.45, jibFoot: 3.0, roach: 0.60, head: 0.42 }, bal: 0.37, kc: 0.85, ar: 1.2,
    look: { yipranma: 0.5, hull: '#b9bec4', stripe: '#16181c', line: '#c2281f', foul: '#1b1d20', ink: '#16181c', sail: 'siyah', cover: '#1c1e22', cabinH: 0.24, steer: 'cift', rails: true, spr: 2, keel: 'bulb', sprit: 0.8, spritR: 0.042, mast: 'karbon', kupeste: 'ince', irgat: 'gomme', demirK: 0.9, merdiven: false, gosterge: 3, supurge: 0.30, simidi: 'nal', bumba: 'canta', kork: { on: 'acik', arka: 'acik', ara: 0.56 }, koc: [0.88, 0.50, 0.06],
      govde: { tip: 'kose', y0: 0.24, y1: 0.50, s1: 0.90, e: 0.036 },
      boya: { alan: [{ renk: '#16181c', p: [[0, 0.156], [0.985, 0.156], [0.985, 0.80], [0.90, 0.62], [0.78, 0.46], [0.62, 0.34], [0.42, 0.26], [0.20, 0.215], [0, 0.20]] }], altin: [], yazi: { font: 'italic 800 {b}px "Helvetica Neue", Arial, sans-serif', boy: 58, ara: 3, u: 0.20, y: 0.56 } },
      ayna: { alt: [0.21, '#16181c'], ad: [0.36, 58, '#16181c', 'italic 800 {b}px "Helvetica Neue", Arial, sans-serif'], egzoz: -0.98 }, guverte: { jel: [213, 217, 220], kaymaz: [172, 178, 183], tik: [158, 138, 116], agarma: 0.72 }, don: { gel: '#dfe2e4', bez: '#2a2d32', canta: '#1d1f23', toplu: '#33363b' },
      yelken: { tip: 'membran', bez: [58, 61, 67], lif: [10, 11, 13, 0.75], no: '1040', noRenk: '#d8dade', amb: 'lodos', ambRenk: '#c2281f', tam: true, balen: [0.13, 0.27, 0.41, 0.55, 0.69, 0.83, 0.93], takviye: 'rgba(24,26,30,0.9)', uv: null } },
    oz: 'Kama kesitli alçak kamara, derin bulblu salma, karbon direk, geniş tepeli siyah yelkenler, çift karbon simit, açık kıç, baş bastonu.',
    not: 'Hızlı ve keskin; orsada çok iyi, ilgi ister.' },
  { id: 'b116', balon: { tip: 'sim', renk: ['#14264a', '#f2f1ec', '#4f93bd'], desen: 'yildiz' }, ad: 'YILDIZ', tip: 'güverte salonlu gezi teknesi', boy: 11.6, en: 3.80, sc: 1.95, dep: 7700, kisi: 4, fb: 1.18, mastH: 16.4,
    form: ORTA, rig: { frac: 0.92, boom: 3.20, jibFoot: 3.05, roach: 0.44, head: 0.16 }, bal: 0.31, kc: 1.3, ar: 0.8,
    look: { yipranma: 0.4, hull: '#14264a', stripe: '#f2f1ec', line: '#f2f1ec', foul: '#7a1d1d', ink: '#f2f1ec', sail: 'beyaz', cabinH: 0.40, hullWin: [[0.350, 0.415, 0.47, 0.57, 0.50], [0.450, 0.515, 0.47, 0.57, 0.50], [0.550, 0.615, 0.475, 0.575, 0.50]], steer: 'simit', rails: true, spr: 2, keel: 'fin', sprit: 0, bumba: 'canta', merdiven: 0.0001, kork: { on: 'kapali', arka: 'acik', ara: 0.55 }, koc: [0.88, 0.62, 0.44, 0.115],
      govde: { tip: 'duz', egim: 0.30 },
      boya: { altin: { d: 0.120, renk: '#f2f1ec', en: 2.2, s0: 0.02, s1: 0.925, uc: 'yildiz' }, yazi: { font: 'italic 700 {b}px Georgia, "Times New Roman", serif', boy: 38, u: 0.115, y: 0.56 } },
      ayna: { egzoz: 0.55 }, guverte: { tik: [176, 130, 88], agarma: 0.42, kaymaz: [231, 227, 214], jel: [240, 237, 228] }, don: { gel: '#f0ede4', bez: '#d9cfb6', canta: '#1b2f57', toplu: '#efece2' },
      yelken: { tip: 'capraz', no: '1160', noRenk: '#14264a', amb: 'yildiz', ambRenk: '#14264a', tam: true, balen: [0.20, 0.38, 0.56, 0.74, 0.89] } },
    oz: 'Lacivert borda, çepeçevre camlı yüksek güverte salonu, krem körük, kolçaklı korunaklı havuzluk, basamaklı kıç, tik güverte.',
    not: 'Dengeli gezi teknesi; uzun yolda rahat, her havada güvenilir.' },
  { id: 'b125', balon: { tip: 'sim', renk: ['#7b2430', '#efe2c4', '#1f4a3a'], desen: 'kusak' }, ad: 'SAMYELİ', tip: 'iki ucu sivri açık deniz teknesi', boy: 12.5, en: 3.70, sc: 1.90, dep: 10600, kisi: 4, fb: 1.16, mastH: 16.2,
    form: { ...KLASIK, ta: 0.965, tb: 3.4, ks: 0.20, kb: 4.0, ka: 1.5, pb: 1.9, n0: 2.7, nA: 0.1, nF: 1.2, shB: 0.30, shS: 0.14 }, rig: { frac: 0.985, boom: 3.10, jibFoot: 3.25, roach: 0.34, head: 0.10, baston: 0.95 }, bal: 0.38, kc: 1.6, ar: 0.65,
    look: { yipranma: 0.6, hull: '#efe6cf', stripe: '#16382c', line: '#c9a24a', foul: '#7a1d1d', ink: '#16382c', sail: 'krem', cover: '#1c4637', cabinH: 0.30, steer: 'simit', rud: 'asma', rails: true, spr: 2, keel: 'fin', skeg: true, sprit: 0, mast: 'boyali', hirdavat: 'bronz', irgat: 'yatay', platform: true, trinket: true, landa: 0.17, kupeste: 'yok', merdiven: false, bayrakX: 0.24, bayrakZ: 0.30, supurge: 0.12, demirK: 1.1, koc: [0.88, 0.62, 0.40, 0.09],
      govde: { tip: 'duz' }, citalar: [{ d: 0.150, m: 'ahsap', r: 0.024 }],
      boya: { kusak: { h: 0.150, renk: '#16382c' }, altin: { d: 0.205, renk: '#c9a24a', en: 1.8, s0: 0.05, s1: 0.91, uc: 'sarmal' }, yazi: { font: 'italic 600 {b}px Georgia, "Times New Roman", serif', boy: 34, u: 0.80, y: 0.70 } },
      ayna: {}, guverte: { tik: [174, 128, 86], agarma: 0.46, kaymaz: [232, 222, 196], jel: [243, 236, 216] }, don: { gel: '#f2ead5', bez: '#1f4a3a', renk: '#16382c', renk2: '#c4461f', toplu: '#ece0c2' },
      yelken: { tip: 'capraz', bez: [238, 228, 202], dikis: [150, 134, 98, 0.45], no: '1250', noRenk: '#16382c', amb: 'samyeli', ambRenk: '#b5862c', uv: 'rgba(28,70,55,0.94)', takviye: 'rgba(212,196,158,0.9)' } },
    oz: 'Kıçı da başı gibi sivri, ağır gövde; parampet, cıvadra, sarılı trinket, pirinç lumbozlar, asma dümen, rüzgâr dümeni, damda ahşap bot.',
    not: 'Ağır açık deniz teknesi; fırtınada en sakin olanı, hafif havada tembel.' },
  { id: 'b137', sertPalanga: true, balon: { tip: 'sim', renk: ['#e0651f', '#2a2d31', '#e9e9e4'], desen: 'gunes' }, ad: 'KARAYEL', tip: 'alüminyum keşif teknesi', boy: 13.7, en: 4.40, sc: 2.20, dep: 11800, kisi: 5, fb: 1.40, mastH: 19.4,
    form: MODERN, rig: { frac: 0.92, boom: 3.20, jibFoot: 3.0, roach: 0.50, head: 0.20 }, bal: 0.28, kc: 1.2, ar: 0.85, rudHeel: 0.15,
    look: { yipranma: 0.9, hull: '#a7acb0', stripe: '#d9601c', line: '#1b1d20', foul: '#1b1d20', ink: '#1b1d20', sail: 'beyaz', cover: '#4a4f55', cabinH: 0.26, hullWin: [[0.395, 0.455, 0.50, 0.60, 0.25], [0.500, 0.560, 0.505, 0.605, 0.25]], steer: 'cift', rud: 2, rails: true, spr: 3, keel: 'fin', sprit: 0, bumba: 'canta', kupeste: 'alu', demirK: 1.25, merdiven: 0.0001, simidi: 'nal', kork: { on: 'kapali', arka: 'acik', ara: 0.60 }, koc: [0.88, 0.64, 0.50, 0.36, 0.085],
      govde: { tip: 'kontra', t: [0.36, 0.60], egim: 0.16 },
      boya: { metal: true, yazi: { font: '700 {b}px "Arial Narrow", "Helvetica Neue", Arial, sans-serif', boy: 52, ara: 6, u: 0.60, y: 0.60 } },
      ayna: { egzoz: -0.7 }, guverte: { jel: [178, 183, 186], gri: [108, 113, 117], tik: [168, 126, 88], agarma: 0.6 }, don: { gel: '#d4d8da', bez: '#3b4046', renk: '#d9601c', renk2: '#d8b21a', canta: '#4a4f55', toplu: '#e8e8e4' },
      yelken: { tip: 'capraz', bez: [236, 236, 232], no: '1370', noRenk: '#1b1d20', amb: 'karayel', ambRenk: '#d9601c', uv: 'rgba(88,94,100,0.95)', tam: true, balen: [0.18, 0.34, 0.50, 0.66, 0.82, 0.93], bant: [0.90, 1.0, 'rgba(217,96,28,0.85)'] } },
    oz: 'Boyasız alüminyum, levha gövde; havuzluğun önünde camlı siper, kıç kemerinde güneş panelleri, radar ve rüzgâr türbini, mataforada bot, çift dümen.',
    not: 'Büyük ve güçlü; sert havayı rahat taşır, her şeyi daha yavaş ve ağır.' },
  { id: 'b152', sertPalanga: true, balon: { tip: 'asim', renk: ['#d8dade', '#26292e', '#c2281f'], desen: 'ok' }, araba: true, ad: 'BORA', tip: 'performans yatı', boy: 15.2, en: 4.55, sc: 2.90, dep: 12800, kisi: 7, fb: 1.38, mastH: 21.0,
    form: SPOR, rig: { frac: 0.90, boom: 3.50, jibFoot: 3.0, roach: 0.62, head: 0.46 }, bal: 0.39, kc: 0.85, ar: 1.25, rudHeel: 0.15,
    look: { yipranma: 0.25, hull: '#26292e', stripe: '#c2281f', line: '#c2281f', foul: '#141518', ink: '#d8dade', sail: 'siyah', cover: '#1c1e22', cabinH: 0.16, hullWin: [[0.430, 0.600, 0.575, 0.640, 0.20]], steer: 'cift', rud: 2, rails: true, spr: 3, keel: 'bulb', sprit: 0.9, spritR: 0.040, mast: 'karbon', bumba: 'v', kupeste: 'ince', demir: 'yok', merdiven: false, gosterge: 3, supurge: 0.26, simidi: 'yok', kork: { on: 'acik', arka: 'acik', ara: 0.84 }, koc: [0.88, 0.50, 0.05],
      govde: { tip: 'kose', y0: 0.30, y1: 0.58, s1: 0.97, e: 0.034 },
      boya: { altin: { d: 0.075, renk: '#c2281f', en: 1.6, s0: 0, s1: 0.985 }, yazi: { font: '300 {b}px "Helvetica Neue", Arial, sans-serif', boy: 74, ara: 22, u: 0.13, y: 0.44 } },
      ayna: { kapak: [0.94, 0.17, 0.82], ad: [0.55, 92, '#d8dade', '300 {b}px "Helvetica Neue", Arial, sans-serif', 1.15], liman: [0.33, 30], fr: [-1.08, 1.08], frY: 0.30 }, guverte: { jel: [203, 206, 208], tik: [182, 138, 96], agarma: 0.30, tikDerz: [30, 28, 27] }, don: { gel: '#d6d9db', bez: '#dcdedf', toplu: '#33363b' },
      yelken: { tip: 'membran', bez: [46, 49, 54], lif: [8, 9, 11, 0.8], no: '1520', noRenk: '#d8dade', amb: 'bora', ambRenk: '#c2281f', tam: true, balen: [0.12, 0.25, 0.38, 0.51, 0.64, 0.77, 0.89], takviye: 'rgba(20,22,26,0.9)', uv: null } },
    oz: 'Baştan kıça düz tik güverte, gömme camlar, karbon direk ve V bumba, siyah yelkenler, derin bulblu salma, iki büyük simit, kıçta bot garajı.',
    not: 'Filonun en hızlısı; güçlü, sert havada bile dik gider.' },
];
export const boatById = (id) => BOATS.find((b) => b.id === id) || BOATS[2];

// 7,6 m'lik taban teknenin değerleri (physics.js'teki BOAT ile aynı)
const B0 = { mTot: 1740, vol: 2.862, lwl: 6.441, sc: 1.6, mainGeo: 15.808, jibGeo: 22.553, tackY: 2.1234, luffDy: 8.2438, jTackY: 1.3265, jLuffDy: 7.3943 };
// Taban teknenin (7,6 m) ölçülüp ayarlanmış dengesi GM = 1,148 m'dir. STAB_C su hattı ataletini bu değere oturtan tek katsayıdır;
// STAB_BMGM0 taban teknedeki BM / GM oranıdır (doğrultma eğrisinin biçimi buna göre ölçeklenir).
const STAB_C = 0.6914, STAB_BMGM0 = 1.1147;
const cache = {};
export function derive(spec) {
  if (cache[spec.id]) return cache[spec.id];
  const K = spec.boy / 7.6, kx = spec.en / 2.54, ky = spec.fb / 0.80, kz = K;
  const mTot = spec.dep + spec.kisi * 80, mr = mTot / (K * K * K) / B0.mTot;
  // karina derinliği: su altı hacmi teknenin ağırlığına uysun (taban tekneyle aynı doluluk oranında)
  const need = B0.vol * mr * K * K / (kx * ky);
  let lo = 0.22, hi = 1.0;
  for (let i = 0; i < 22; i++) { const d = (lo + hi) / 2; setHullForm({ ...spec.form, draft: d }); if (hullVolume() < need) lo = d; else hi = d; }
  const draft = spec.id === 'b76' ? 0.44 : +((lo + hi) / 2).toFixed(3);
  const form = { ...spec.form, draft };
  // arma (model ölçüsünde; yükseklikler bu teknenin küpeşte hattına göre: boatmodel.js setRig ile aynı)
  setHullForm(form); const wl = hullWaterline(), hy = hullHydro(), r = spec.rig, cabinH = spec.look.cabinH, footY = sheerY(0.565) + 0.0704 + cabinH, f0y = sheerY(0.987) + 0.0492 + (r.baston ? 0.05 + 0.05 * r.baston : 0); setHullForm(null);
  // balon ölçüleri (gerçek metre, tekne eksenlerinde): mandar yakasının yeri, gönder boyu ya da baston ucu, etek ve yaka boyları.
  // Simetrik balonda mandar baş ıstralyanın hemen üstünden, bastonlu asimetrikte direk tepesinden çıkar; gönder direk-ıstralya aralığı (J) kadardır.
  const balonOlcu = () => {
    const b = spec.balon, asim = b.tip === 'asim', mb = spec.mastH / ky - footY, f = asim ? 0.975 : Math.min(0.975, r.frac + 0.035), zM = zOfS(0.565), J = (zM + 3.95 + 0.3 * (r.baston || 0)) * kz, y1 = sheerY(1) * ky, dY = sheerY(0.565) * ky, H = [0, (footY + mb * f) * ky, (zM + 0.245 * mb / 9.315 * f - 0.14) * kz];
    const tack = asim ? [0, y1 + (spec.look.sprit ? 0.05 * ky : 0.35 * ky), (zOfS(1) - (spec.look.sprit || 0) - 0.02) * kz] : null, I = H[1] - (asim ? tack[1] : dY + 0.4), Jt = asim ? H[2] - tack[2] : J, orsa = (asim ? 1.06 : 0.95) * Math.hypot(I, Jt), gun = asim ? 0.93 * orsa : orsa, etek = asim ? 1.60 * Jt : 1.80 * J;
    let al = 0; for (let i = 0; i < 40; i++) al += balonEn((i + 0.5) / 40) / 40; return { asim, H, J, gonder: J, tack, orsa, gun, etek, alan: al * etek * (orsa + gun) / 2, ce: (dY + 0.50 * (H[1] - dY)) / K, renk: b.renk, desen: b.desen };
  }; setHullForm(form); const bo = balonOlcu(); setHullForm(null);
  const mast = spec.mastH / ky, mastLen = mast - footY;
  const tackY = footY + 0.09 * mastLen, luffDy = 0.885 * mastLen, F1y = footY + r.frac * mastLen, jTackY = f0y + 0.03 * (F1y - f0y), jLuffDy = 0.9 * (F1y - f0y);
  const mainFoot = r.boom - 0.15;
  const aMain = 18.5 * (luffDy * (0.5 * mainFoot + 0.5252 * r.roach + 0.5 * r.head)) / B0.mainGeo * ky * kz;
  const aJib = 12.5 * (jLuffDy * r.jibFoot) / B0.jibGeo * ky * kz;
  const dr = spec.sc / K / B0.sc, K2 = K * K, K3 = K2 * K, K4 = K2 * K2, lr = wl.lwl / B0.lwl;
  // --- denge: gövdenin biçiminden ve ağırlıkların yerinden ---
  // Görsel gövde gerçek deplasmandan FULL kat hacimlidir (taban teknede ölçülen oran); karina derinliği yukarıda bu orana göre seçildi.
  // BM = su hattı ataleti / deplasman hacmi (biçim dengesi) · KB = hacim merkezi · KG = ağırlık merkezi: safra salmada, gövde ve iç donanım
  // bordanın üçte birinde, arma direğin %40'ında, mürettebat güvertede. GM = KB + BM - KG.
  const FULL = 1.686, tcReal = draft * ky / Math.pow(FULL, 0.75);
  const BM = STAB_C * (spec.form.wf || 1) * FULL * (hy.iwp / hy.vol) * kx * kx / ky, KB = hy.zB * ky / Math.pow(FULL, 0.75);
  const fk = { bulb: 0.85, fin: 0.55, uzun: 0.45, cift: 0.5 }[spec.look.keel], mBal = spec.bal * spec.dep, mRig = 0.035 * spec.dep, mHull = spec.dep - mBal - mRig, mCrew = spec.kisi * 80;
  const zHull = 0.35 * spec.fb - 0.5 * Math.max(0, tcReal - 0.30);          // derin gövdede makine, tanklar ve iç donanım daha aşağıdadır
  const KG = (mBal * -(tcReal + fk * (spec.sc - tcReal)) + mHull * zHull + mRig * (spec.fb + 0.40 * (spec.mastH - spec.fb)) + mCrew * (spec.fb + 0.30)) / mTot;
  const GM = KB + BM - KG;
  // doğrultma kolu eğrisi: yatınca biçim dengesi artar (dik bordalı gövdede GZ = sinφ (GM + ½ BM tan²φ)); taban teknedeki 0,25 katsayısı BM/GM oranıyla
  // ölçeklenir. Küpeşte suya girdikten sonra (phiDeck) biçim dengesi daha fazla artmaz.
  const gzA = Math.min(0.6, 0.25 * (BM / GM) / STAB_BMGM0), phiDeck = Math.atan(spec.fb / (spec.en / 2));
  const phys = {
    mass: spec.dep / K3, crewMass: spec.kisi * 80 / K3,
    sailAreaMain: aMain / K2, sailAreaJib: aJib / K2,
    rightingK: mTot * 9.81 * GM / K4, gzA, phiDeck, crewMomentMax: spec.kisi * 80 * 9.81 * 0.585 * spec.en / K4,
    Izz: 11000 * mr, Ixx: 4200 * mr * (0.5 * Math.pow(spec.en / K / 2.54, 2) + 0.5 * Math.pow(spec.mastH / K / 10.6, 2)),
    keelArea: 1.5 * dr * spec.kc, lateralArea: 5.0 * (0.55 + 0.45 * dr * spec.kc), rudderArea: 0.30 * (0.5 + 0.5 * dr), clrDepth: 0.65 * dr,
    balAlan: bo.alan / K2, balAsim: bo.asim ? 1 : 0, balCe: bo.ce,
    araba: spec.araba ? 1 : 0, flokRay: spec.flokRay === 0 ? 0 : 1, balanc: spec.sertPalanga ? 0 : 1, yanKol: spec.yanKol || 1, keelCLa: 3.6 * (0.55 + 0.45 * spec.ar), keelE: 6.9 * spec.ar,
    hullSpeed: 3.3 * Math.sqrt(lr), resF: Math.sqrt(mr * lr) * Math.pow(5.02 / (5.02 + 1.5 * Math.log10(K)), 2), resW: mr,      // büyük teknede Reynolds sayısı büyür, sürtünme katsayısı düşer (ITTC 1957)
    ceM0: 2.0 * (tackY * ky / K) / B0.tackY, ceMk: 0.37 * 8.2 * (luffDy * ky / K) / B0.luffDy, ceJ0: 1.2 * (jTackY * ky / K) / B0.jTackY, ceJk: 0.36 * 7.4 * (jLuffDy * ky / K) / B0.jLuffDy,
    halfBeam: 1.1 * spec.en / K / 2.54, dampR: Math.pow(mr, 2 / 3), dampY: Math.pow(mr, 0.8), rudHeel: spec.rudHeel === undefined ? 0.6 : spec.rudHeel,
  };
  const out = { spec, K, k: [kx, ky, kz], form, rig: { mast, cabinH, frac: r.frac, boom: r.boom, jibFoot: r.jibFoot, roach: r.roach, head: r.head, baston: r.baston || 0 }, phys, balon: bo,
    real: { boy: spec.boy, en: spec.en, suCekimi: spec.sc, deplasman: spec.dep, kisi: spec.kisi, yelken: aMain + aJib, ana: aMain, flok: aJib, balon: bo.alan, direk: spec.mastH, lwl: wl.lwl * kz, bwl: wl.bwl * kx,
      govdeHizi: 3.3 * Math.sqrt(lr) * Math.sqrt(K) / 0.5144, karina: draft * ky,
      sad: (aMain + aJib) / Math.pow(spec.dep / 1025, 2 / 3), dl: (spec.dep / 1016) / Math.pow(wl.lwl * kz * 3.2808 / 100, 3), gm: GM, bm: BM, kb: KB, kg: KG, gzA, phiDeck, yalpa: 2 * Math.PI * Math.sqrt(phys.Ixx / phys.rightingK) * Math.sqrt(K) } };
  cache[spec.id] = out;
  return out;
}
