// Canlı kip: Atina saati, güneşin ve ayın gerçek yeri, o anki hava ve deniz, yayımlanmış tarifeye göre gemiler.
// Hava ve deniz Open-Meteo'dan gelir (anahtarsız, CC BY 4.0): körfezde altı nokta, on dakikada bir. Tekne neredeyse oranın değeri uygulanır.
// İnternet yoksa son indirilen tahmin sürer; o da yoksa ayın olağan havası kullanılır ve bu ekranda yazar.
import { DEG, clamp, smoothstep } from './lib.js';
import { REEF_MARK } from './physics.js';
import { seaState } from './ocean.js';
import { gunes, ay, ayAdi, dogusBatis, atina, saatYaz } from './takvim.js';
import { tarife } from './tarife.js';

const NOK = [[37.90, 23.62, 'Pire açığı'], [37.72, 23.35, 'Egina'], [37.55, 23.58, 'Poros açığı'], [37.40, 23.50, 'Hydra'], [37.28, 23.22, 'Spetses'], [37.70, 23.80, 'Saronik açığı']];
const SU = 'temperature_2m,relative_humidity_2m,precipitation,weather_code,cloud_cover,cloud_cover_low,cloud_cover_mid,cloud_cover_high,pressure_msl,wind_speed_10m,wind_direction_10m,wind_gusts_10m';
const SA = 'temperature_2m,precipitation,weather_code,cloud_cover,visibility,pressure_msl,wind_speed_10m,wind_direction_10m,wind_gusts_10m';
const DZ = 'wave_height,wave_direction,wave_period,wind_wave_height,swell_wave_height,swell_wave_direction,swell_wave_period,sea_surface_temperature';
const yer = `latitude=${NOK.map((p) => p[0]).join(',')}&longitude=${NOK.map((p) => p[1]).join(',')}&timeformat=unixtime&timezone=GMT&cell_selection=sea`;
const HAVA = `https://api.open-meteo.com/v1/forecast?${yer}&current=${SU}&hourly=${SA}&past_hours=2&forecast_hours=48&wind_speed_unit=kn`, DENIZ = `https://marine-api.open-meteo.com/v1/marine?${yer}&current=${DZ}&hourly=${DZ}&past_hours=2&forecast_hours=48`;
const YON8 = [['yıldız', 'K'], ['poyraz', 'KD'], ['gündoğusu', 'D'], ['keşişleme', 'GD'], ['kıble', 'G'], ['lodos', 'GB'], ['günbatısı', 'B'], ['karayel', 'KB']], AY = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'], GUN = ['Pazar', 'Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi'];
export const yonAdi = (d) => YON8[Math.round((((d % 360) + 360) % 360) / 45) % 8];
export const bofor = (kn) => { const S = [1, 4, 7, 11, 17, 22, 28, 34, 41, 48, 56, 64]; let b = 0; while (b < 12 && kn >= S[b]) b++; return b; };
const virgul = (x, n = 1) => x.toFixed(n).replace('.', ',');
// hava kodu (WMO): ad ve tür
export function havaKodu(k, bulut = 0) { return k >= 95 ? ['gök gürültülü fırtına', 'simsek'] : k >= 80 ? ['sağanak yağmur', 'yagmur'] : k >= 71 && k <= 77 ? ['kar', 'yagmur'] : k >= 61 ? [k === 65 ? 'kuvvetli yağmur' : 'yağmur', 'yagmur'] : k >= 51 ? ['çisenti', 'yagmur'] : k >= 45 ? ['sis', 'sis'] : bulut > 88 ? ['kapalı', 'kapali'] : bulut > 55 ? ['çok bulutlu', 'bulut'] : bulut > 20 ? ['parçalı bulutlu', 'parca'] : ['açık', 'acik']; }
// ayın olağan havası (veri hiç inmediyse): rüzgâr, yön, bulut, hava ve su sıcaklığı
const IKLIM = [[11, 350, 58, 10, 16], [11, 350, 55, 11, 15.5], [10, 340, 50, 13, 15.5], [8, 210, 40, 16, 16.5], [7, 200, 32, 21, 19], [8, 20, 20, 26, 23], [11, 15, 10, 29, 25], [12, 15, 10, 29, 26], [10, 15, 20, 25, 25], [10, 10, 38, 20, 22], [9, 10, 52, 15, 19.5], [11, 355, 58, 12, 17.5]];

export function createCanli(G) {
  const V = { hava: null, deniz: null, al: 0, dene: 0, iste: 0, hata: '', o: null, gun: -1 }; let acik = false, saatT = 0, uiT = 0, ofs = 0, bekle = null, oran = 1, soz7 = 0;
  { const m = /[?&]simdi=([^&]+)/.exec(location.search); if (m) { const t = Date.parse(decodeURIComponent(m[1])); if (isFinite(t)) ofs = t - Date.now(); } const k = G.store('canli'); if (k && k.hava && Date.now() - k.al < 46 * 3600000) { V.hava = k.hava; V.deniz = k.deniz; V.al = k.al; } }
  const simdi = () => Date.now() + ofs, konum = () => { const a = G.abs(); return G.geo.toLatLon(a[0], a[1]); };

  // ---- indirme ----
  const dizi = (j) => (Array.isArray(j) ? j : [j]);
  async function al(u) { const c = new AbortController(), t = setTimeout(() => c.abort(), 14000); try { const r = await fetch(u, { signal: c.signal, cache: 'no-store' }); if (!r.ok) throw new Error('' + r.status); return dizi(await r.json()); } finally { clearTimeout(t); } }
  function indir(zorla) {
    if (bekle) return bekle; if (!zorla && Date.now() - V.al < 540000) return Promise.resolve(true); V.iste = Date.now();
    bekle = (async () => { try { const [h, d] = await Promise.all([al(HAVA), al(DENIZ).catch(() => null)]); if (!h[0] || !h[0].hourly) throw new Error('boş'); V.hava = h.map((p) => ({ su: p.current, s: p.hourly })); V.deniz = d && d.map((p) => ({ su: p.current, s: p.hourly })); V.al = Date.now(); V.hata = ''; G.store('canli', { al: V.al, hava: V.hava, deniz: V.deniz }); oranHesap(); return true; } catch (e) { V.hata = navigator.onLine === false ? 'internet yok' : 'hava servisi yanıt vermedi'; return false; } finally { bekle = null; } })();
    return bekle;
  }
  // ---- okuma: yerde ağırlıklı, zamanda ara değerli. Ölçüm ile tahminin farkı iki saatte erir ----
  function dizide(s, ad, t) { const T = s.time, A = s[ad]; if (!T || !A) return null; let i = 0; while (i + 1 < T.length && T[i + 1] <= t) i++; const j = Math.min(i + 1, T.length - 1), k = j > i ? clamp((t - T[i]) / (T[j] - T[i]), 0, 1) : 0, a = A[i], b = A[j]; return a === null || a === undefined ? (b === undefined ? null : b) : b === null || b === undefined ? a : a + (b - a) * k; }
  function deger(p, ad, t, fark = true) { if (!p) return null; const h = dizide(p.s, ad, t), c = p.su && p.su[ad]; if (c === null || c === undefined || !fark) return h; const dt = Math.abs(t - p.su.time), h0 = dizide(p.s, ad, p.su.time); return h === null ? c : h0 === null ? h : h + (c - h0) * Math.exp(-dt / 7200); }
  const agirlik = (P, lat, lon) => { const w = NOK.map((q, i) => (P[i] ? 1 / (Math.pow(q[0] - lat, 2) + Math.pow((q[1] - lon) * 0.79, 2) + 4e-4) : 0)), T = w.reduce((a, b) => a + b, 0) || 1; return w.map((x) => x / T); };
  function topla(P, W, ad, t, fark) { let s = 0, w = 0; P.forEach((p, i) => { const v = deger(p, ad, t, fark); if (v !== null && isFinite(v)) { s += v * W[i]; w += W[i]; } }); return w > 0 ? s / w : null; }
  function vektor(P, W, hiz, yon, t, fark) { let x = 0, y = 0, w = 0; P.forEach((p, i) => { if (!p) return; const c = p.su, cv = (q) => [q[0] * Math.sin(q[1] * DEG), q[0] * Math.cos(q[1] * DEG)], sa = (tt) => { const T = p.s.time; let k = 0; while (k + 1 < T.length && T[k + 1] <= tt) k++; const j = Math.min(k + 1, T.length - 1), f = j > k ? clamp((tt - T[k]) / (T[j] - T[k]), 0, 1) : 0, a = cv([p.s[hiz][k] || 0, p.s[yon][k] || 0]), b = cv([p.s[hiz][j] || 0, p.s[yon][j] || 0]); return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f]; }; const a = sa(t); if (fark && c && c[hiz] !== null && c[hiz] !== undefined) { const m = cv([c[hiz], c[yon] || 0]), h0 = sa(c.time), k = Math.exp(-Math.abs(t - c.time) / 7200); a[0] += (m[0] - h0[0]) * k; a[1] += (m[1] - h0[1]) * k; } x += a[0] * W[i]; y += a[1] * W[i]; w += W[i]; }); return w > 0 ? [Math.hypot(x, y) / w, ((Math.atan2(x, y) / DEG) + 360) % 360] : null; }
  // ms anında, verilen yerde hava
  function oku(ms, lat, lon) {
    const t = ms / 1000, H = V.hava, T = H && H[0] && H[0].s.time, var_ = T && t > T[0] - 3600 && t < T[T.length - 1] + 5400, a = atina(ms), ik = IKLIM[a.ay - 1];
    if (!var_) { const g = gunes(ms, lat, lon).el, ogl = Math.exp(-Math.pow((a.saat - 15) / 4, 2)); return { yok: true, kn: ik[0] * (0.75 + 0.45 * ogl), yon: ik[1], sag: ik[0] * 1.45, kod: 1, bulut: ik[2], yagis: 0, gorus: 24000, bas: 1016, sic: ik[3] + (g > 0 ? 2.5 : -2), nem: 65, hs: null, hsr: null, olu: 0.15, oluYon: 200, oluT: 5, su: ik[4] }; }
    const W = agirlik(H, lat, lon), rz = vektor(H, W, 'wind_speed_10m', 'wind_direction_10m', t, true), ta = Math.abs(t - H[0].su.time) < 2400, en = W.indexOf(Math.max(...W)), P = H[en];
    const o = { yok: false, kn: rz[0], yon: rz[1], sag: topla(H, W, 'wind_gusts_10m', t, true), sic: topla(H, W, 'temperature_2m', t, true), bas: topla(H, W, 'pressure_msl', t, true), bulut: topla(H, W, 'cloud_cover', t, true), gorus: topla(H, W, 'visibility', t, false), nem: ta ? P.su.relative_humidity_2m : null };
    let i = 0; while (i + 1 < T.length && T[i + 1] <= t + 1800) i++; o.kod = ta ? P.su.weather_code : P.s.weather_code[i]; o.yagis = ta ? (P.su.precipitation || 0) * 3600 / (P.su.interval || 900) : P.s.precipitation[Math.min(i + 1, T.length - 1)] || 0;
    if (ta && P.su.cloud_cover_low !== undefined) { const al = P.su.cloud_cover_low, or = P.su.cloud_cover_mid, yu = P.su.cloud_cover_high; o.kalin = clamp(al + 0.8 * or * (1 - al / 100) + 0.35 * yu * (1 - Math.max(al, or) / 100), 0, 100); } else o.kalin = o.bulut * 0.9;
    const Dn = V.deniz && V.deniz.some((p) => p && p.s && p.s.wave_height && p.s.wave_height.some((x) => x !== null)) ? V.deniz.map((p) => (p && p.s && p.s.wave_height && p.s.wave_height.some((x) => x !== null) ? p : null)) : null;
    if (Dn) { const Wd = agirlik(Dn, lat, lon), ol = vektor(Dn, Wd, 'swell_wave_height', 'swell_wave_direction', t, true); o.hs = topla(Dn, Wd, 'wave_height', t, true); o.hsr = topla(Dn, Wd, 'wind_wave_height', t, true); o.hT = topla(Dn, Wd, 'wave_period', t, true); o.olu = topla(Dn, Wd, 'swell_wave_height', t, true); o.oluYon = ol ? ol[1] : 200; o.oluT = topla(Dn, Wd, 'swell_wave_period', t, true) || 5; o.su = topla(Dn, Wd, 'sea_surface_temperature', t, true); } else { o.hs = o.hsr = null; o.olu = 0.15; o.oluYon = 200; o.oluT = 5; o.su = null; }
    return o;
  }
  // rüzgâr denizinin ölçüme oranı: veri noktasının kendi açık su mesafesiyle bizim hesabımız karşılaştırılır
  function oranHesap() { oran = 1; if (!V.deniz || !G.geo) return; let s = 0, n = 0; const t = simdi() / 1000; V.deniz.forEach((p, i) => { const h = p && p.s && deger(p, 'wind_wave_height', t); if (!h || h < 0.12 || !V.hava[i]) return; const r = vektor(V.hava, NOK.map((_, k) => (k === i ? 1 : 0)), 'wind_speed_10m', 'wind_direction_10m', t, true), q = G.geo.toLocal(NOK[i][0], NOK[i][1]), m = seaState(r[0], G.geo.fetch(q[0], q[1], r[1] * DEG), 0).hs; if (m > 0.08) { s += h / m; n++; } }); if (n) oran = clamp(s / n, 0.6, 1.6); }

  // ---- uygulama ----
  function gokyuzu(ms, lat, lon, o, aninda) {
    const e = G.env, g = gunes(ms, lat, lon), a = ay(ms, lat, lon), c = clamp((o.kalin === undefined ? o.bulut : o.kalin) / 100, 0, 1), yag = o.kod >= 51 || o.yagis > 0.1 ? clamp(0.28 + o.yagis / 5, 0, 1) : 0, sis = o.kod >= 45 && o.kod < 50, gr = clamp(o.gorus || 24000, 150, 60000);
    e._el = g.el; e._az = g.az; e.ayEl = a.el; e.ayAz = a.az; e.ayIsik = a.isik;
    const H = { cloud: 0.10 + 0.86 * Math.pow(c, 1.1), dark: clamp(0.34 * smoothstep(0.72, 1, c) + 0.42 * yag + (o.kod >= 95 ? 0.25 : 0), 0, 0.85), turb: 1.5 + 1.6 * smoothstep(30000, 6000, gr) + 0.7 * c, haze: clamp(2.6 / gr, 0.4e-4, 5e-4), fog: sis ? 0.020 : gr < 5000 ? 0.008 : yag > 0.4 ? 0.0032 : (o.nem || 60) > 88 ? 0.0022 : 0, fogH: sis ? 16 : yag > 0.4 ? 28 : 8, patch: sis ? 0.5 : 0.7, cov: sis ? 0.28 : 0.36, rain: yag };
    for (const k in H) { e['_' + k] = H[k]; if (aninda) e[k] = H[k]; } if (aninda) { e.sunEl = g.el; e.sunAz = g.az; G.snap = true; } V.gunes = g; V.ay = a;
  }
  function uygula(aninda) {
    const ms = simdi(), [lat, lon] = konum(), o = V.o = oku(ms, lat, lon), a = atina(ms), kn = Math.round(clamp(o.kn, 0.3, 60) * 10) / 10, yon = Math.round(o.yon);
    if (G.set.windKn !== kn || G.set.windDir !== yon || aninda) { G.set.windKn = kn; G.set.windDir = yon; G.apply.wind(aninda); }
    G.sagK = clamp(((o.sag || kn * 1.25) / Math.max(3, kn) - 1) / 0.22, 0.5, 2.4); gokyuzu(ms, lat, lon, o, aninda);
    if (V.gun !== a.gun || aninda) { V.gun = a.gun; G.gemiler.tarife(V.trf = tarife(a.ay), a.gun); } const b = bofor(Math.max(o.kn, (o.sag || 0) * 0.8)); V.bf = bofor(o.kn); G.gemiler.bagla(b >= 7, b >= 9); if (b >= 7 && G.t - soz7 > 1800) { soz7 = G.t; if (!aninda) G.say(`Rüzgâr ${b} bofor: hızlı gemiler limanda bağlı.`, 'info', 5); }
    G.world.yelkenSay = yelkenli(a, o);
  }
  // o saatte körfezde kaç yelkenli olur: mevsim, hafta sonu, gün ışığı, rüzgâr, yağmur
  function yelkenli(a, o) { const yaz = a.ay >= 5 && a.ay <= 10, hs = a.gun === 0 || a.gun === 6; let n = (yaz ? 6.5 : 2.6) * (hs ? 1.6 : 1); if (V.gunes && V.gunes.el < 2) n *= yaz ? 0.25 : 0.12; if (o.kn > 21) n *= 0.3; else if (o.kn < 3) n *= 0.7; if (o.kod >= 51) n *= 0.4; return Math.round(clamp(n, 0, 9)); }

  // ---- arayüz ----
  const $ = (id) => document.getElementById(id), yaz = (e, t) => { if (e && e.textContent !== t) e.textContent = t; };
  const IK = { acik: '<circle cx="12" cy="12" r="4.500"/><path d="M12 2.500v2.500M12 19v2.500M2.500 12H5M19 12h2.500M5.300 5.300l1.800 1.800M16.900 16.900l1.800 1.800M18.700 5.300l-1.800 1.800M7.100 16.900l-1.800 1.800"/>', gece: '<path d="M19 14.500A7.500 7.500 0 0 1 9.500 5a7.500 7.500 0 1 0 9.500 9.500z"/>', bulut: '<path d="M7 18.500h10a4 4 0 0 0 .5-7.950A5.500 5.500 0 0 0 7 9.500a4.500 4.500 0 0 0 0 9z"/>', parca: '<circle cx="8" cy="8" r="3"/><path d="M8 2.500V4M2.500 8H4M4.100 4.100l1 1"/><path d="M9 19h8a3.500 3.500 0 0 0 .4-6.970A5 5 0 0 0 9 11.200 3.900 3.900 0 0 0 9 19z"/>', yagmur: '<path d="M7 14.500h10a3.800 3.800 0 0 0 .5-7.550A5.500 5.500 0 0 0 7 6a4.250 4.250 0 0 0 0 8.500z"/><path d="M8.500 17.500l-1 3M12.500 17.500l-1 3M16.500 17.500l-1 3"/>', sis: '<path d="M4 8h16M6 12h12M4 16h16M8 20h8"/>', simsek: '<path d="M7 13.500h10a3.800 3.800 0 0 0 .5-7.550A5.500 5.500 0 0 0 7 5a4.250 4.250 0 0 0 0 8.500z"/><path d="M12.500 13l-2.500 4h3.500l-2 4"/>' }; IK.kapali = IK.bulut;
  const ikon = (tur, gc) => `<svg viewBox="0 0 24 24">${IK[gc && (tur === 'acik' || tur === 'parca') ? 'gece' : tur] || IK.bulut}</svg>`, ok = (d) => `<svg viewBox="0 0 24 24" style="transform:rotate(${Math.round(d + 180)}deg)"><path d="M12 21V4M6.500 9.500L12 4l5.500 5.500"/></svg>`;
  const ozet = (o) => `${Math.round(o.kn)} knot ${yonAdi(o.yon)[0]}, deniz ${o.hs === null ? 'verisi yok' : virgul(o.hs) + ' m'}, ${Math.round(o.sic)}°`;
  const guncel = () => (V.o && V.o.yok ? 'mevsim ortalaması' : V.al ? saatYaz(atina(V.al).saat) : '');
  function panel() {
    const o = V.o; if (!o) return; const ms = simdi(), a = atina(ms), [lat, lon] = konum(), k = havaKodu(o.kod, o.bulut), g = V.gunes, y = yonAdi(o.yon), db = dogusBatis(gunes, ms, lat, lon), n = G.geo.nearest(...G.abs(), 3);
    yaz($('cn-bas'), `${GUN[a.gun]}, ${a.tarih} ${AY[a.ay - 1]} · ${saatYaz(a.saat)}`); yaz($('cn-yer'), (n ? n.yer.ad + (n.uzaklik > 1200 ? ` ${virgul(n.uzaklik / 1852)} mil` : ' önü') : '') + (o.yok ? ' · internetten veri alınamadı: ayın olağan havası' : V.hata ? ` · ${V.hata}, son veri ${guncel()}` : ` · veri ${guncel()}`));
    const S = [['Rüzgâr', `${ok(o.yon)}<b>${Math.round(o.kn)} kn</b> ${y[0]} · ${V.bf} bofor`], ['Sağanak', `<b>${Math.round(o.sag || o.kn)} kn</b>`], ['Deniz', o.hs === null ? 'veri yok' : `<b>${virgul(o.hs)} m</b> · ${Math.round(o.hT || 3)} saniyede bir`], ['Gök', `${ikon(k[1], g && g.el < -1)}${k[0]}${o.yagis > 0.1 ? `, ${virgul(o.yagis)} mm/sa` : ''}`], ['Hava', `<b>${Math.round(o.sic)}°</b>` + (o.su ? ` · su ${Math.round(o.su)}°` : '')], ['Basınç', `<b>${Math.round(o.bas)}</b> hPa`], ['Görüş', `<b>${o.gorus > 20000 ? '20+' : Math.round(o.gorus / 1000)} km</b>`], ['Güneş', `${db.dogus ? saatYaz(atina(db.dogus).saat) : '—'} – ${db.batis ? saatYaz(atina(db.batis).saat) : '—'}`], ['Ay', `${ayAdi(V.ay)}, %${Math.round(V.ay.isik * 100)}`]];
    $('cn-dl').innerHTML = S.map(([p, q]) => `<dt>${p}</dt><dd>${q}</dd>`).join('');
    let h = ''; if (!o.yok) for (let i = 1; i <= 12; i++) { const t = Math.ceil(ms / 3600000 + (i - 1) * 3) * 3600000, q = oku(t, lat, lon); if (q.yok) break; const gg = gunes(t, lat, lon).el < -1, kk = havaKodu(q.kod, q.bulut); h += `<div><span>${saatYaz(atina(t).saat)}</span>${ikon(kk[1], gg)}${ok(q.yon)}<b>${Math.round(q.kn)}</b><small>${Math.round(q.sag || q.kn)}</small><i>${q.hs === null ? '' : virgul(q.hs)}</i></div>`; } $('cn-serit').innerHTML = h; $('cn-serit').hidden = !h;
    const L = G.gemiler.siradaki(a.saat, 5); $('cn-gemi').innerHTML = L.length ? L.map((f) => `<dt>${saatYaz(f.saat)}</dt><dd>${f.geri ? f.ad.split(' – ').reverse().join(' – ') : f.ad} · ${{ hizli: 'katamaran', hidrofil: 'hidrofil', araba: 'araba vapuru', yolcu: 'yolcu gemisi' }[f.tip] || ''}</dd>`).join('') : '<dt>—</dt><dd>Bugün başka sefer yok.</dd>';
    yaz($('cn-kaynak'), `Hava ve deniz: Open-Meteo.com (CC BY 4.0), on dakikada bir yenilenir. Gemiler: yayımlanmış tarifeden (${V.trf ? V.trf.ad : ''}). Denizdeki yelkenliler gerçek tekneler değildir; sayıları güne, saate ve havaya göredir.`);
  }
  function hud() { const o = V.o; if (!o) return; yaz($('cn-h1'), `CANLI ${saatYaz(atina(simdi()).saat)}`); yaz($('cn-h2'), `${Math.round(o.kn)} kn ${yonAdi(o.yon)[1]}` + (o.hs === null ? '' : ` · ${virgul(o.hs)} m`)); $('canli').classList.toggle('eski', !!V.hata || o.yok); }

  const M = {
    // adaların otu: ekim yağmurlarıyla yeşerir, kışın ve ilkbaharda yeşildir, mayısta sararır, haziran–ekim kurudur (0 kuru … 1 yeşil)
    ayNo: () => atina(simdi()).ay,
    yesil() { const a = atina(simdi()), g = (a.ay - 1) * 30.4 + a.tarih, K = [[0, 0.72], [45, 0.95], [95, 1], [122, 0.62], [146, 0.15], [162, 0], [285, 0], [315, 0.35], [345, 0.62], [366, 0.72]]; for (let i = 1; i < K.length; i++) if (g <= K[i][0]) return K[i - 1][1] + (K[i][1] - K[i - 1][1]) * (g - K[i - 1][0]) / (K[i][0] - K[i - 1][0]); return 0.72; },
    get aktif() { return acik; }, V, simdi, oku, indir, uygula, saat: () => atina(simdi()).saat,
    basla() { acik = true; G.world.yelkenSay = 9; document.body.classList.add('canli-on'); V.gun = -1; if (V.hava) oranHesap(); uygula(true); indir().then((t) => { if (acik && t) uygula(false); }); hud(); },
    kapat() { if (!acik) return; acik = false; document.body.classList.remove('canli-on'); G.sagK = 1; G.world.yelkenSay = undefined; const e = G.env; delete e.ayEl; delete e.ayAz; delete e.ayIsik; G.gemiler.tarife(null); G.gemiler.bagla(false, false); G.set.windKn = Math.max(4, Math.round(G.set.windKn)); G.apply.weather(true); G.apply.time(true); G.apply.wind(true); },
    yelken() { const k = G.set.windKn * (0.75 + 0.25 * G.sagK); return k > 34 ? { halyard: REEF_MARK[2], reef1: 1, reef2: 1, furl: 0.60, backstay: 0.9, outhaul: 0.9, cunningham: 0.8 } : k > 26 ? { halyard: REEF_MARK[2], reef1: 1, reef2: 1, furl: 0.42, backstay: 0.9, outhaul: 0.9, cunningham: 0.8 } : k > 19 ? { halyard: REEF_MARK[1], reef1: 1, furl: 0.22, backstay: 0.8, outhaul: 0.85, cunningham: 0.6 } : k > 16.5 ? { furl: 0.14, backstay: 0.75, outhaul: 0.85, cunningham: 0.5 } : {}; },
    selam() { const o = V.o, a = atina(simdi()); G.say(`Canlı: ${a.tarih} ${AY[a.ay - 1]}, saat ${saatYaz(a.saat)}. Rüzgâr ${Math.round(o.kn)} knot ${yonAdi(o.yon)[0]}` + (o.hs === null ? '.' : `, deniz ${virgul(o.hs)} metre.`), 'info', 6); if (o.yok || V.hata) G.say(o.yok ? 'Hava verisi inmedi: ayın olağan havasıyla başlıyoruz, internet gelince gerçeğine döner.' : `Hava servisine ulaşılamadı: son veri ${guncel()}.`, 'warn', 5.5); if (o.kn < 4) G.say('Rüzgâr çok az. Ekip menüsünden motoru çalıştırabilirsin.', 'info', 5); else if (V.bf >= 8) G.say(`${V.bf} bofor. Bu havada denize çıkılmaz: tekne şamandırada, yelkenler inik. Tahmine bak, hava düşünce çık.`, 'warn', 7); else if (V.bf >= 7) G.say('7 bofor. Bu boyda bir tekne için sınır: ekip iki camadan vurdu, flok yarıya sarılı.', 'warn', 6.5); else if (this.yelken().reef1) G.say(`Hava sert: ekip ${this.yelken().reef2 ? 'iki camadan' : 'bir camadan'} vurdu, floku küçülttü. Hafifleyince Halatlar'dan açarsın.`, 'info', 5.5); },
    adim(dt) {
      if (!acik) return; saatT -= dt; if (saatT <= 0) { saatT = 4; uygula(false); if (Date.now() - V.al > 600000 && Date.now() - V.iste > 60000) indir(true).then((t) => { if (acik && t) uygula(false); }); }
      uiT -= dt; if (uiT <= 0) { uiT = 1; hud(); if ($('canlik').classList.contains('show')) panel(); }
    },
    // deniz: ölü denizin yönü, boyu, yüksekliği; rüzgâr denizinin oranı. calm: liman ve koy içinde azalır
    deniz(open, calm) { const o = V.o; if (!o) return null; const [x, z] = G.abs(), f = G.geo.fetch(x, z, o.oluYon * DEG), sig = Math.sqrt(clamp(f / 26000, 0, 1)) * calm * calm, kn = Math.max(0.5, G.set.windKn); return { yon: Math.round(((o.oluYon + 180) % 360) / 4) * 4 * DEG, boy: Math.round(clamp(1.56 * o.oluT * o.oluT, 14, 110) / 4) * 4, oran: Math.round(oran * 20) / 20, olu: Math.round(((o.olu || 0) * sig / 2.83) / (0.05 + 0.006 * kn) * 50) / 50 }; },
    panel, ozet() { const o = oku(simdi(), NOK[0][0], NOK[0][1]); return o.yok ? '' : `Pire açığı ${saatYaz(atina(simdi()).saat)}: ${ozet(o)}.`; },
  };
  return M;
}
