// Gök takvimi: verilen anda güneşin ve ayın yeri, ayın evresi, doğuş ve batış; Atina saati. Çizimden bağımsızdır.
// Güneş: ±0,01°, ay: ±0,3° (Astronomical Almanac'ın düşük duyarlıklı dizileri). Yükseklikler kırılma ve ayda paralaks düzeltmelidir.
const D = Math.PI / 180, sn = (x) => Math.sin(x * D), cs = (x) => Math.cos(x * D), mod = (a, b) => ((a % b) + b) % b;
const gunJ = (ms) => ms / 86400000 - 10957.5;      // J2000'den gün
const egik = (d) => 23.439 - 3.6e-7 * d;
// ekliptik (boylam l, enlem b) -> gökte yükseklik ve pusula yönü
function ufuk(l, b, d, lat, lon) {
  const e = egik(d), ra = Math.atan2(sn(l) * cs(e) - Math.tan(b * D) * sn(e), cs(l)) / D, dec = Math.asin(sn(b) * cs(e) + cs(b) * sn(e) * sn(l)) / D;
  const H = mod(280.46061837 + 360.98564736629 * d + lon - ra + 180, 360) - 180, el = Math.asin(sn(lat) * sn(dec) + cs(lat) * cs(dec) * cs(H)) / D;
  return { el, az: mod(Math.atan2(-sn(H) * cs(dec), sn(dec) * cs(lat) - cs(dec) * cs(H) * sn(lat)) / D, 360) };
}
const kirilma = (el) => (el > -1.2 ? 0.0167 / Math.tan((el + 10.3 / (el + 5.11)) * D) * 1.02 : 0);
const gunesBoy = (d) => { const g = 357.529 + 0.98560028 * d; return 280.459 + 0.98564736 * d + 1.915 * sn(g) + 0.020 * sn(2 * g); };
export function gunes(ms, lat, lon) { const d = gunJ(ms), o = ufuk(gunesBoy(d), 0, d, lat, lon); o.el += kirilma(o.el); return o; }
// isik: aydınlık yüzün payı (0..1). artan: hilalden dolunaya gidiyor mu
export function ay(ms, lat, lon) {
  const d = gunJ(ms), T = d / 36525;
  const l = 218.32 + 481267.881 * T + 6.29 * sn(135.0 + 477198.87 * T) - 1.27 * sn(259.3 - 413335.36 * T) + 0.66 * sn(235.7 + 890534.22 * T) + 0.21 * sn(269.9 + 954397.74 * T) - 0.19 * sn(357.5 + 35999.05 * T) - 0.11 * sn(186.5 + 966404.03 * T);
  const b = 5.13 * sn(93.3 + 483202.02 * T) + 0.28 * sn(228.2 + 960400.89 * T) - 0.28 * sn(318.3 + 6003.15 * T) - 0.17 * sn(217.6 - 407332.21 * T);
  const px = 0.9508 + 0.0518 * cs(135.0 + 477198.87 * T) + 0.0095 * cs(259.3 - 413335.36 * T) + 0.0078 * cs(235.7 + 890534.22 * T) + 0.0028 * cs(269.9 + 954397.74 * T);
  const o = ufuk(l, b, d, lat, lon), u = l - gunesBoy(d), k = (1 - cs(b) * cs(u)) / 2; o.el -= px * cs(o.el); o.el += kirilma(o.el); o.isik = k; o.artan = sn(u) > 0; o.yas = mod(u, 360) / 360 * 29.53; return o;
}
export function ayAdi(a) { const y = a.yas / 29.53; return y < 0.03 || y > 0.97 ? 'Yeni ay' : y < 0.22 ? 'Hilal, büyüyor' : y < 0.28 ? 'İlk dördün' : y < 0.47 ? 'Şişkin ay, büyüyor' : y < 0.53 ? 'Dolunay' : y < 0.72 ? 'Şişkin ay, küçülüyor' : y < 0.78 ? 'Son dördün' : 'Hilal, küçülüyor'; }
// o günün (Atina günü) doğuş ve batış anları: { dogus, batis } ms ya da null. f: gunes ya da ay
export function dogusBatis(f, ms, lat, lon) {
  const g0 = ms - atina(ms).saat * 3600000, h0 = f === ay ? 0.0 : -0.27, o = { dogus: null, batis: null }; let once = f(g0, lat, lon).el - h0;
  for (let i = 1; i <= 96; i++) { const t = g0 + i * 900000, y = f(t, lat, lon).el - h0; if (once < 0 !== y < 0) { let a = t - 900000, b = t, ya = once; for (let k = 0; k < 14; k++) { const m = (a + b) / 2, ym = f(m, lat, lon).el - h0; if (ya < 0 !== ym < 0) b = m; else { a = m; ya = ym; } } if (once < 0) o.dogus = o.dogus || a; else o.batis = o.batis || a; } once = y; }
  return o;
}
// Atina saati: { saat: 0..24 ondalık, gun: 0 Pazar..6 Cumartesi, yil, ay, tarih }
let bicim = null; try { bicim = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Athens', hour12: false, weekday: 'short', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric' }); } catch (e) { /* aşağıdaki kural */ }
const GUN = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };
export function atina(ms) {
  if (bicim) { const p = {}; for (const q of bicim.formatToParts(new Date(ms))) p[q.type] = q.value; return { saat: (+p.hour % 24) + p.minute / 60 + p.second / 3600, gun: GUN[p.weekday], yil: +p.year, ay: +p.month, tarih: +p.day }; }
  // Avrupa yaz saati: mart sonundan ekim sonuna, pazar 01.00 UTC
  const y = new Date(ms).getUTCFullYear(), son = (m) => { const t = new Date(Date.UTC(y, m + 1, 0, 1)); return t.getTime() - t.getUTCDay() * 86400000; }, t = new Date(ms + (ms >= son(2) && ms < son(9) ? 3 : 2) * 3600000);
  return { saat: t.getUTCHours() + t.getUTCMinutes() / 60 + t.getUTCSeconds() / 3600, gun: t.getUTCDay(), yil: t.getUTCFullYear(), ay: t.getUTCMonth() + 1, tarih: t.getUTCDate() };
}
export const saatYaz = (h) => { const m = Math.round(mod(h, 24) * 60) % 1440; return String(Math.floor(m / 60)).padStart(2, '0') + '.' + String(m % 60).padStart(2, '0'); };
