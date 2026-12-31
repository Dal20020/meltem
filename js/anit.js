// Anıt yapılar: her kasabanın denizden tanınan yapısı. Hydra'nın rıhtımdaki manastırı ve mermer çan kulesi, liman ağzındaki toplu tabyalar, taş
// kaptan konakları; Poros'un tepedeki saat kulesi; Egina'nın çift kuleli kilisesi; Spetses'in büyük oteli; Angistri'nin mavi kubbeli kilisesi;
// Methana'nın kaplıcası; kasaba kiliseleri, küçük beyaz şapeller, değirmenler. Genel biçim ve yer gerçeğe göredir, ölçüler yaklaşıktır.
// Yerleri kasaba planındadır (js/kasaba.js); parçalar kutu ve silindirdir (js/prims.js).
const BEYAZ = [0.80, 0.79, 0.76], KREM = [0.76, 0.69, 0.54], TASG = [0.46, 0.44, 0.40], MERMER = [0.76, 0.74, 0.69], KIREMIT = [0.40, 0.19, 0.115], ARDUVAZ = [0.17, 0.19, 0.21], MAVI = [0.16, 0.33, 0.55], KOYU = [0.05, 0.05, 0.055], AHSAP = [0.15, 0.085, 0.045];

// K: { ana, kutu, sil } yığınları; koy(yığın, x, y, z, en, boy, derinlik, çatı, duvar, çatı rengi, yüzey) — yerel eksenler: +z ön yüz (denize), x yana
export function anitCiz(A, geo, K, ox, oz) {
  const c = Math.cos(A.a), s = Math.sin(A.a), X = (x, z) => A.x + x * c + z * s, Z = (x, z) => A.z - x * s + z * c, yer = (x, z) => geo.height(X(x, z), Z(x, z)), W = A.w, D = A.d, H = A.h; let n = 0; const tohum = Math.abs(A.x * 0.37 + A.z * 0.71) % 90;
  const zem = Math.max(yer(0, D / 2), yer(0, 0) - 1.2) + 0.15, dip = Math.min(A.lo, yer(-W / 2, -D / 2), yer(W / 2, -D / 2), yer(W / 2, D / 2), yer(-W / 2, D / 2)) - 1.2;      // zem: ön kapı kotu, dip: temel
  const ko = (Y, x, y, z, sx, sy, sz, cap, w, r, f) => Y.koy(X(x, z) - ox, y, Z(x, z) - oz, sx, sy, sz, cap, w, A.a, r, 1 + (tohum + n++ * 7.31) % 96, f);
  const kut = (x, y, z, sx, sy, sz, w, f = 2) => ko(K.kutu, x, zem + y, z, sx, sy, sz, 0, w, w, f), cat = (x, y, z, sx, sy, sz, cap, w, r = KIREMIT, f = 2) => ko(K.ana, x, zem + y, z, sx, sy, sz, cap, w, r, f), sil = (x, y, z, d, h, cap, w, r = KIREMIT, f = 2) => ko(K.sil, x, zem + y, z, d, h, d, cap, w, r, f);
  const temel = (w, d, col = TASG, x = 0, z = 0) => ko(K.kutu, x, dip, z, w, zem - dip + 0.02, d, 0, col, col, 7);                   // yamaçta açıkta kalan taş temel
  const cam = (x, y, z, w, h, on = 1) => { kut(x, y, z + on * 0.03, w, h, 0.10, [0.03, 0.035, 0.04], 5); kut(x, y - 0.12, z + on * 0.06, w + 0.3, 0.12, 0.2, MERMER); }, yanCam = (x, y, z, w, h, on) => kut(x + on * 0.03, y, z, 0.10, h, w, [0.03, 0.035, 0.04], 5);
  const kapi = (x, z, w, h) => { kut(x, 0, z + 0.03, w, h, 0.12, AHSAP); kut(x, h, z + 0.08, w + 0.5, 0.22, 0.26, MERMER); kut(x - w / 2 - 0.16, 0, z + 0.05, 0.22, h, 0.2, MERMER); kut(x + w / 2 + 0.16, 0, z + 0.05, 0.22, h, 0.2, MERMER); kut(x, -0.35, z + 0.6, w + 1.6, 0.36, 1.2, MERMER, 3); };
  // çan kulesi: gövde, silme, açık çan katları (dört ayak, içinde çan), külah
  const kule = (x, z, e, h, kat, w, r, kub = false, tas = 2) => {
    kut(x, 0, z, e, h, e, w, tas); kut(x, h, z, e + 0.45, 0.28, e + 0.45, MERMER); let y = h + 0.28, q = e - 0.1;
    for (let k = 0; k < kat; k++) { const a = q / 2 - 0.32, hh = 2.5 - k * 0.25; for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) kut(x + i * a, y, z + j * a, 0.64, hh, 0.64, w, tas); sil(x, y + hh * 0.38, z, 0.75, 0.55, -0.35, [0.22, 0.17, 0.08], [0.22, 0.17, 0.08]); kut(x, y + hh, z, q + 0.4, 0.26, q + 0.4, MERMER); y += hh + 0.26; q -= 0.5; }
    if (kub) sil(x, y, z, q * 0.95, 0.5, -q * 0.5, w, r); else cat(x, y - 0.05, z, q, 0.15, q, q * 0.42, w, r); kut(x, y + q * 0.5, z, 0.06, 1.1, 0.06, KOYU); kut(x, y + q * 0.5 + 0.72, z, 0.5, 0.06, 0.06, KOYU);
  };
  const kubbe = (x, z, y, d, h, w, r) => { sil(x, y, z, d, h, -d * 0.5, w, r); for (let k = 0; k < 8; k++) { const a = k * 0.7854 + 0.39; kut(x + Math.sin(a) * d * 0.485, y + h * 0.18, z + Math.cos(a) * d * 0.485, 0.42, h * 0.66, 0.42, [0.03, 0.035, 0.04], 5); } kut(x, y + h + d * 0.5, z, 0.08, 1.4, 0.08, KOYU); kut(x, y + h + d * 0.5 + 0.9, z, 0.7, 0.08, 0.08, KOYU); };
  const bayrak = (x, z, y, h) => { kut(x, y, z, 0.09, h, 0.09, [0.7, 0.7, 0.7]); kut(x + 0.85, y + h - 1.15, z, 1.6, 0.24, 0.04, [0.05, 0.16, 0.42]); kut(x + 0.85, y + h - 0.91, z, 1.6, 0.24, 0.04, [0.75, 0.76, 0.78]); kut(x + 0.85, y + h - 0.67, z, 1.6, 0.24, 0.04, [0.05, 0.16, 0.42]); kut(x + 0.85, y + h - 0.43, z, 1.6, 0.24, 0.04, [0.75, 0.76, 0.78]); };
  const agacsiz = 0; void agacsiz;

  if (A.tur === 'kilise') {
    const u = (tohum * 7.7) % 1, w = u < 0.62 ? BEYAZ : u < 0.85 ? KREM : TASG, f = w === TASG ? 3 : 2; temel(W + 0.6, D + 0.6);
    cat(0, 0, 0, W * 0.72, H * 0.80, D, 1.9, w, KIREMIT, f); cat(0, 0, -D * 0.04, W * 1.0, H * 0.72, D * 0.42, 1.7, w, KIREMIT, f); kubbe(0, -D * 0.04, H * 0.86, W * 0.46, 2.5, w, u < 0.35 ? MAVI : KIREMIT); sil(0, 0, -D / 2, W * 0.46, H * 0.58, -W * 0.2, w, KIREMIT);
    kule(-W * 0.36 - 1.4, D / 2 - 1.8, 3.1, H * 1.05, u < 0.5 ? 2 : 1, w, KIREMIT, u > 0.6, f); kapi(0, D / 2, 1.9, 3.0); cam(-W * 0.24, 1.6, D / 2, 0.8, 2.2); cam(W * 0.24, 1.6, D / 2, 0.8, 2.2); cam(0, 4.4, D / 2, 1.2, 1.3); for (const k of [-0.36, -0.2, 0.28, 0.4]) for (const q of [-1, 1]) yanCam(q * (k > -0.25 && k < 0.18 ? W * 0.5 : W * 0.36), 2.0, k * D, 0.8, 2.3, q);
    kut(0, -0.3, D / 2 + 3.0, W + 3, 0.32, 5.4, [0.52, 0.50, 0.46], 3);
  } else if (A.tur === 'sapel') {
    const u = (tohum * 5.3) % 1; temel(W + 0.4, D + 0.4, BEYAZ); cat(0, 0, 0, W, H * 0.78, D, u < 0.55 ? 1.25 : 0, BEYAZ, KIREMIT); sil(0, 0, -D / 2, W * 0.5, H * 0.5, -W * 0.22, BEYAZ, BEYAZ); if (u > 0.35) sil(0, H * 0.78 + (u < 0.55 ? 0.7 : 0), -0.6, W * 0.50, 0.9, -W * 0.25, BEYAZ, u > 0.7 ? MAVI : BEYAZ);
    kut(-0.62, H * 0.8 + 0.6, D / 2 - 0.22, 0.34, 1.7, 0.44, BEYAZ); kut(0.62, H * 0.8 + 0.6, D / 2 - 0.22, 0.34, 1.7, 0.44, BEYAZ); cat(0, H * 0.8 + 2.3, D / 2 - 0.22, 1.75, 0.2, 0.6, 0.4, BEYAZ, BEYAZ); sil(0, H * 0.8 + 1.35, D / 2 - 0.22, 0.46, 0.4, -0.2, [0.22, 0.17, 0.08], [0.22, 0.17, 0.08]); kapi(0, D / 2, 1.0, 2.1); yanCam(W / 2, 1.3, 0, 0.5, 0.9, 1); yanCam(-W / 2, 1.3, 0, 0.5, 0.9, -1);
  } else if (A.tur === 'manastir') {
    // rıhtım cephesi: iki katlı uzun yapı, zemini kemerli geçit; ortasında mermer çan ve saat kulesi; ardında avlu ve kubbeli bazilika
    temel(W, D); cat(-W * 0.29, 0, D / 2 - 3.6, W * 0.42, 8.2, 7.2, 1.7, BEYAZ, KIREMIT, 0.22); cat(W * 0.29, 0, D / 2 - 3.6, W * 0.42, 8.2, 7.2, 1.7, BEYAZ, KIREMIT, 0.22); kut(0, 0, D / 2 - 3.2, W * 0.17, 5.2, 6.2, MERMER, 3); kut(0, 0, D / 2 - 0.02, 2.4, 3.6, 0.2, KOYU);
    kule(0, D / 2 - 3.2, 4.3, 14.5, 2, MERMER, MERMER, true, 3); kut(0, 11.6, D / 2 - 3.2 + 2.16, 1.7, 1.7, 0.10, BEYAZ); kut(0, 12.4, D / 2 - 3.2 + 2.22, 0.10, 0.70, 0.05, KOYU); kut(0.24, 12.4, D / 2 - 3.2 + 2.22, 0.55, 0.10, 0.05, KOYU);
    cat(-3, 0, -D * 0.30, 12, 8.4, D * 0.52, 1.8, BEYAZ, KIREMIT); kubbe(-3, -D * 0.30, 9.4, 6.2, 2.6, BEYAZ, KIREMIT); cat(W * 0.30, 0, -D * 0.28, W * 0.30, 6.0, D * 0.42, 1.3, BEYAZ, KIREMIT, 0.2);
  } else if (A.tur === 'tabya') {
    temel(W, D, TASG); kut(0, -0.2, 0, W, 0.4, D, [0.46, 0.44, 0.40], 3); for (let k = 0; k < 6; k++) kut(-W / 2 + 1.4 + k * (W - 2.8) / 5, 0.2, D / 2 - 0.55, 1.7, 1.15, 1.1, TASG, 7); kut(-W / 2 + 0.5, 0.2, 0, 1.0, 1.1, D, TASG, 7); kut(W / 2 - 0.5, 0.2, 0, 1.0, 1.1, D, TASG, 7);
    for (let k = 0; k < 4; k++) { const x = -W / 2 + 3 + k * (W - 6) / 3; kut(x, 0.85, D / 2 - 1.5, 0.34, 0.34, 2.7, KOYU); kut(x, 0.7, D / 2 - 2.6, 0.46, 0.48, 0.7, KOYU); kut(x - 0.38, 0.2, D / 2 - 2.2, 0.12, 0.85, 1.1, AHSAP); kut(x + 0.38, 0.2, D / 2 - 2.2, 0.12, 0.85, 1.1, AHSAP); } bayrak(W / 2 - 1.6, -D / 2 + 1.6, 0.2, 9); kut(-W * 0.2, 0.2, -D / 2 + 2.2, 6.5, 3.2, 3.6, TASG, 7);
  } else if (A.tur === 'konak') {
    // kaptan konağı: üç katlı gri taş gövde, kırma çatı, yanında alçak kanat, önünde yüksek taş avlu duvarı
    temel(W, D, TASG); const t = [0.49, 0.47, 0.43]; ko(K.ana, W * 0.10, dip, -0.6, W * 0.74, zem - dip + 9.6, D - 1.2, 2.4, t, KIREMIT, 0.3 + 0.02); ko(K.ana, -W * 0.36, dip, -1.6, W * 0.30, zem - dip + 6.6, D * 0.66, 1.6, t, KIREMIT, 0.2); K.ana.a[(K.ana.n - 1) * 16 + 15] += 100; K.ana.a[(K.ana.n - 2) * 16 + 15] += 100;
    ko(K.kutu, 0, dip, D / 2 + 1.6, W, zem - dip + 2.9, 0.5, 0, t, t, 7); kut(W * 0.12, 0, D / 2 + 1.9, 1.9, 2.5, 0.2, [0.08, 0.17, 0.30]); kut(W * 0.12, 2.9, D / 2 + 1.6, 3.0, 0.5, 0.8, MERMER, 3);
  } else if (A.tur === 'saatkule') {
    temel(8, 8, TASG); kut(0, 0, 0, 6.2, 0.5, 6.2, MERMER, 3); kut(0, 0.5, 0, 4.4, 3.1, 4.4, [0.62, 0.66, 0.70]); kut(0, 3.6, 0, 4.8, 0.3, 4.8, BEYAZ); kut(0, 3.9, 0, 3.3, 5.4, 3.3, [0.62, 0.70, 0.76]); for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) kut(i * 1.6, 3.9, j * 1.6, 0.36, 5.4, 0.36, BEYAZ); kut(0, 9.3, 0, 3.9, 0.3, 3.9, BEYAZ);
    for (const [i, j] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) { kut(i * 1.66, 7.0, j * 1.66, i ? 0.08 : 1.7, 1.7, i ? 1.7 : 0.08, [0.85, 0.84, 0.80]); kut(i * 1.72, 7.75, j * 1.72, i ? 0.05 : 0.09, 0.72, i ? 0.09 : 0.05, KOYU); } for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) kut(i * 1.25, 9.6, j * 1.25, 0.45, 2.0, 0.45, BEYAZ); sil(0, 10.3, 0, 0.9, 0.6, -0.4, [0.22, 0.17, 0.08], [0.22, 0.17, 0.08]); cat(0, 11.6, 0, 3.4, 0.25, 3.4, 1.7, BEYAZ, ARDUVAZ); kapi(0, 2.2, 1.2, 2.3); bayrak(4.6, 0, 0, 7);
  } else if (A.tur === 'okul') {
    const w = (tohum | 0) % 2 ? KREM : [0.74, 0.58, 0.46]; temel(W, D); cat(0, 0, -0.6, W, H + 0.6, D - 1.2, 2.0, w, KIREMIT, 0.21); cat(0, 0, D / 2 - 1.8, W * 0.30, H + 1.2, 3.4, 1.7, BEYAZ, KIREMIT, 0.21); for (const x of [-1.5, -0.5, 0.5, 1.5]) sil(x * W * 0.075, 0, D / 2 + 1.5, 0.62, H * 0.62, 0.2, MERMER, MERMER, 4); kut(0, H * 0.62 + 0.2, D / 2 + 0.9, W * 0.30, 0.5, 2.2, MERMER, 3); kut(0, -0.4, D / 2 + 2.0, W * 0.34, 0.42, 3.2, MERMER, 3);
    for (const x of [-W / 2 + 0.25, W / 2 - 0.25]) kut(x, 0, D / 2 - 1.05, 0.5, H + 0.4, 0.3, BEYAZ); kut(0, H * 0.5, D / 2 - 1.12, W + 0.1, 0.22, 0.2, BEYAZ);
  } else if (A.tur === 'ikizkule') {
    temel(W + 0.6, D + 0.6); const w = [0.78, 0.73, 0.60]; cat(0, 0, -1, W * 0.66, H, D - 2, 2.4, w, KIREMIT); cat(0, 0, -D * 0.12, W, H * 0.86, D * 0.34, 2.0, w, KIREMIT); kubbe(0, -D * 0.12, H + 0.6, W * 0.44, 3.2, w, [0.40, 0.42, 0.42]); sil(0, 0, -D / 2, W * 0.42, H * 0.62, -W * 0.2, w, KIREMIT); cat(0, 0, D / 2 - 1.6, W * 0.40, H + 1.4, 3.2, 1.6, w, KIREMIT);
    for (const q of [-1, 1]) { kule(q * (W / 2 - 2.0), D / 2 - 2.2, 4.0, H + 2.6, 3, w, [0.40, 0.42, 0.42], true); kut(q * (W / 2 - 2.0), H - 1.4, D / 2 - 0.16, 1.5, 1.5, 0.1, BEYAZ); cam(q * (W / 2 - 2.0), 3.2, D / 2 - 0.2, 1.0, 2.6); for (const k of [-0.36, -0.12, 0.14, 0.28]) yanCam(q * (k < 0.05 && k > -0.29 ? W * 0.5 : W * 0.33), 3.0, k * D, 1.0, 3.0, q); } kapi(0, D / 2, 2.2, 3.6); cam(0, 6.2, D / 2, 2.0, 2.2); kut(0, -0.35, D / 2 + 2.6, W + 2, 0.36, 5, MERMER, 3);
  } else if (A.tur === 'otel') {
    // yüzyıl başından büyük otel: uzun cephe, iki uçta ve ortada yüksek köşkler, dik arduvaz çatılar
    const w = [0.80, 0.74, 0.62]; temel(W, D); cat(0, 0, -0.8, W - 4, 13.2, D - 3, 2.6, w, ARDUVAZ, 0.41); for (const q of [-1, 1]) { cat(q * (W / 2 - 6.2), 0, 0, 12.4, 14.4, D, 4.2, w, ARDUVAZ, 0.41); for (const k of [-1, 1]) kut(q * (W / 2 - 6.2) + k * 6.1, 0, D / 2 - 0.1, 0.5, 14.2, 0.4, BEYAZ); } cat(0, 0, 0.3, 13, 15.2, D + 0.4, 4.8, w, ARDUVAZ, 0.43); kut(0, 4.0, D / 2 + 1.4, 13, 0.3, 2.6, BEYAZ); for (let k = 0; k < 5; k++) sil(-5.6 + k * 2.8, 0, D / 2 + 2.3, 0.5, 4.0, 0.1, BEYAZ, BEYAZ, 4); kut(0, 4.3, D / 2 + 2.6, 13, 0.9, 0.12, BEYAZ); kut(0, 13.6, D / 2 - 1.0, W - 26, 0.35, 0.8, BEYAZ); kut(0, -0.5, D / 2 + 5.4, W * 0.8, 0.52, 7.5, [0.60, 0.55, 0.46], 3); bayrak(0, 0, 19, 5); kapi(0, D / 2 + 0.5, 2.2, 3.0);
  } else if (A.tur === 'mavikubbe') {
    const m = [0.20, 0.42, 0.62]; temel(W + 0.5, D + 0.5, BEYAZ); cat(0, 0, 0, W, H * 0.80, D * 0.56, 0, BEYAZ); cat(0, 0, 0, W * 0.62, H * 0.86, D, 0, BEYAZ); kubbe(0, 0, H * 0.86, W * 0.52, 2.4, BEYAZ, m); for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) sil(i * W * 0.38, H * 0.80, j * D * 0.20, 2.5, 0.9, -1.25, BEYAZ, m); sil(0, 0, -D / 2, W * 0.44, H * 0.66, -W * 0.22, BEYAZ, m); kule(W * 0.5 + 0.4, D * 0.36, 2.9, H * 1.05, 2, BEYAZ, m, true); kapi(0, D / 2, 1.9, 2.9); for (const q of [-1, 1]) { cam(q * W * 0.2, 1.6, D / 2, 0.7, 2.0); yanCam(q * W * 0.5, 2, 0, 0.8, 2.2, q); yanCam(q * W * 0.5, 2, D * 0.16, 0.8, 2.2, q); } kut(0, -0.3, D / 2 + 3, W + 3, 0.32, 5.6, [0.62, 0.60, 0.56], 3);
  } else if (A.tur === 'kaplica') {
    const w = [0.79, 0.76, 0.66]; temel(W, D); cat(0, 0, -1, W - 2, 6.8, D - 4, 0, w, w, 0.21); cat(0, 0, 0, W * 0.30, 9.0, D, 0, BEYAZ, BEYAZ, 0.21); for (const q of [-1, 1]) cat(q * (W / 2 - 4), 0, 0, 8, 7.6, D - 1, 0, BEYAZ, BEYAZ, 0.21); for (let k = 0; k < 6; k++) sil(-W * 0.13 + k * W * 0.052, 0, D / 2 + 1.9, 0.7, 5.8, 0.1, MERMER, MERMER, 4); kut(0, 5.8, D / 2 + 1.1, W * 0.31, 0.8, 2.6, BEYAZ); kut(0, -0.4, D / 2 + 2.6, W * 0.40, 0.42, 4.4, MERMER, 3); bayrak(0, 0, 9, 5);
  } else if (A.tur === 'degirmen') {
    temel(7.5, 7.5); sil(0, -1, 0, 6.2, 7.8, 2.8, [0.66, 0.64, 0.60], [0.20, 0.16, 0.11]); kut(0, 6.4, 3.5, 0.22, 0.22, 1.6, AHSAP); kut(0, 1.9, 4.2, 0.10, 9.2, 0.10, AHSAP); kut(0, 6.45, 4.2, 9.2, 0.10, 0.10, AHSAP); kapi(0, 3.02, 1.0, 2.1); cam(0, 4.2, 3.0, 0.5, 0.7);
  }
}
