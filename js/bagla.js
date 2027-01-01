// Rıhtıma kıçtan kara bağlanma ve demirleme, gerçekte yapıldığı gibi: usturmaçalar asılır, pruva açığa çevrilir, dört beş boy açıkta demir atılır,
// tornistanla gerilerken zincir (kaloma) verilir, kıç iki üç metreye gelince önce rüzgârüstü sonra rüzgâraltı kıç halatı verilir, zincirin boşu
// ırgatla alınır; tekne zincirle iki halat arasında asılı kalır. Ayrılırken sırası terstir.
//  - zincir: gerçek zincir eğrisi (katenar). Yerde yatan kısmı çeker, kalkınca sertleşir. Çapa ağırlığının yirmi katı kadar tutar; kaloma derinliğin
//    dört katından azsa ya da zincir dipten kalkarsa tutuşu düşer ve tarar.
//  - halatlar: yaylı ve sönümlü çeker, itmez. Bütün kuvvetler gerçek birimdedir (N) ve teknenin kütlesine uygulanır (js/catisma.js darbe).
//  - insanlar: demir başüstünde, halatlar kıçta verilir; az kişilik teknede aynı kişi önce başa sonra kıça yürür, süre ona göre uzar.
import { DEG, clamp } from './lib.js';
import { YERLER } from './mendirek.js';

const KN = 0.514444, sarA = (a) => Math.atan2(Math.sin(a), Math.cos(a));
// çapa (kg), zincir (N/m, suda), zincirlikteki boy (m; küçük teknede ucu halattır)
const CAPA = { b55: [6, 9, 40], b65: [8, 9, 42], b76: [10, 11.5, 45], b86: [15, 11.5, 50], b95: [16, 11.5, 50], b104: [20, 18.8, 55], b116: [20, 18.8, 60], b125: [25, 18.8, 65], b137: [32, 18.8, 70], b152: [40, 27, 80] };
// yatay uzaklık u, düşey h, zincir boyu L, birim ağırlık w: yatay çekiş (N) ve zincirin ucunun dipten kalkma oranı
function zincir(u, h, L, w) {
  if (u <= L - h || L <= h) return L <= h && u > 0.4 ? [w * h * Math.min(6, u), 1] : [0, 0]; const H1 = w * (L * L - h * h) / (2 * h), uz = (H) => { const s0 = Math.sqrt(h * h + 2 * h * H / w); return L - s0 + (H / w) * Math.acosh(1 + w * h / H); }, u1 = uz(H1);
  if (u >= u1) { const um = Math.sqrt(L * L - h * h) * 0.999; return [H1 + (u - u1) / Math.max(0.05, um - u1) * H1 * 1.6 + Math.max(0, u - um) * 9000, 0.3 + clamp((u - u1) / Math.max(0.05, um - u1), 0, 1) * 0.7]; }
  let a = 1e-3, b = H1; for (let i = 0; i < 16; i++) { const m = (a + b) / 2; if (uz(m) < u) a = m; else b = m; } return [(a + b) / 2, 0];
}

export function createBagla(G) {
  const s = G.s, geo = G.geo;
  // asama: yok | yanas (yer yakın) | geri (demir atıldı, geriliyor) | halat (kıç halatları veriliyor) | bagli | coz | ayril (demir alınıyor)
  const V = { asama: 'yok', yer: null, demir: null, kic: [], ust: 0, sayac: 0, olay: null, sonDemir: null, carpma: 0, kalite: null };
  let T = 0, KS = 4000, CS = 2500, hazirSoz = 0, L = 7.6, en = 2.5;
  const boat = () => { L = G.BD.spec.boy; en = G.BD.spec.en; const m = G.carp.kutle(); KS = m * 2.6; CS = 1.1 * Math.sqrt(KS * m); };
  const abs = (a, b) => { const p = G.carp.dunya(a, b); return [p[0] + G.org.x, p[1] + G.org.z]; };
  // bağlama yerleri kabartmanın gerçek kıyı çizgisine oturtulur; dik, kıyının kendisinden okunur
  for (const k in YERLER) { const Y = YERLER[k]; for (let i = 0; i < 12; i++) { const d = geo.shore(Y.x, Y.z); if (Math.abs(d) < 0.03) break; Y.x -= Y.nx * d * 0.9; Y.z -= Y.nz * d * 0.9; } let gx = 0, gz = 0; for (const o of [2.5, 4, 6]) { const x = Y.x + Y.nx * o, z = Y.z + Y.nz * o; gx += geo.shore(x + 2, z) - geo.shore(x - 2, z); gz += geo.shore(x, z + 2) - geo.shore(x, z - 2); } const l = Math.hypot(gx, gz); if (l > 1 && (gx * Y.nx + gz * Y.nz) / l > 0.8) { Y.nx = gx / l; Y.nz = gz / l; } }
  const psiN = (Y) => Math.atan2(Y.nx, -Y.nz);      // pruva açığa bakarken rota
  // teknenin bağlama yerine göre durumu: kıçın rıhtıma uzaklığı, yana kaçıklık (+ yerin denize bakınca sağında), açı farkı
  function olc(Y) { const [kx, kz] = abs(-L / 2, 0), dx = kx - Y.x, dz = kz - Y.z, [bx, bz] = abs(L * 0.47, 0); return { kic: dx * Y.nx + dz * Y.nz, yan: -dx * Y.nz + dz * Y.nx, bas: (bx - Y.x) * Y.nx + (bz - Y.z) * Y.nz, aci: sarA(s.psi - psiN(Y)), uz: Math.hypot(s.x + G.org.x - Y.x, s.z + G.org.z - Y.z) }; }
  const enYakin = () => { let e = null, m = 340; const x = s.x + G.org.x, z = s.z + G.org.z; for (const k in YERLER) { const Y = YERLER[k], d = Math.hypot(x - Y.x, z - Y.z); if (d < m) { m = d; e = Y; } } return e; };
  const capa = () => CAPA[G.boat] || CAPA.b76;
  const ekipSay = () => (G.ekip && G.ekip.acik && G.ekip.gem ? G.ekip.gem.durum().length : 1);
  const gemi = (ad, sn) => { if (G.ekip && G.ekip.gem) G.ekip.gem.is(ad, sn); }, orda = (ad) => !G.ekip || !G.ekip.gem || !G.ekip.acik || ekipSay() < 2 || G.ekip.gem.vardi(ad);
  const m1 = (x) => x.toFixed(1).replace('.', ',');

  // ---- fizik (her alt adım) ----
  function fizik(h) {
    const d = V.demir, c = G.carp; if (d) {
      const a = L * 0.47, [px, pz] = abs(a, 0), dx = d.x - px, dz = d.z - pz, u = Math.hypot(dx, dz) || 1e-3, hb = d.D + d.fb;
      if (d.dus > 0) { d.dus -= h; d.L = Math.max(d.L, hb * (1 - Math.max(0, d.dus) / d.dusT)); d.H = 0; }
      else if (d.kalk > 0) { d.kalk -= h; d.H = 0; if (d.kalk <= 0) V.demir = null; }
      else {
        const [vx, vz] = c.hizi(a, 0), vn = (vx * dx + vz * dz) / u;      // demire doğru hız
        if (d.ver) { const ist = Math.min(d.kal, Math.hypot(u, hb) + 1.0 + 0.10 * u); if (ist > d.L) d.L = Math.min(ist, d.L + (d.yavas ? 0.45 : 1.4) * h); else if (V.asama === 'demirde' && d.L < d.kal) d.L = Math.min(d.kal, d.L + 0.22 * h); }      // serbest demirde kaloma tekne durunca da verilir
        if (d.cek > 0) d.L = Math.max(Math.min(hb * 0.985, d.L), d.L - d.cek * h * clamp(1.6 - d.H / (d.kg * 60), 0.05, 1));
        let [H, kalk] = zincir(u, hb, d.L, d.w); if (d.ver && d.L < d.kal) H = Math.min(H, 60 + d.kg * (d.yavas ? 13 : 4)); if (H > 1) H = Math.max(0, H - vn * d.kg * 26 * Math.min(1, H / 200)); d.kalkik = kalk;
        const tut = d.kg * 9.81 * d.dip * (0.30 + 0.70 * d.tuttu) * clamp((d.L / hb - 1) / 3, 0.12, 1.15) * (1 - 0.55 * kalk); if (H > tut * 0.03 && H < tut) d.tuttu = Math.min(1, d.tuttu + h * 0.22 * Math.min(1, H / (tut * 0.22)));      // demir çekildikçe gömülür: az çekişte yavaş, güçlü tornistanda birkaç saniyede
        if (H > tut) { const v = Math.min(1.2, (H - tut) / tut * 1.4 + 0.05); d.x -= dx / u * v * h; d.z -= dz / u * v * h; d.taradi += v * h; d.tuttu = Math.max(0, d.tuttu - h * 0.30); H = tut; }
        d.H = H; d.u = u; if (H > 0.5) c.darbe(dx / u * H * h, dz / u * H * h, a, 0, -0.15);
      }
    }
    for (const k of V.kic) { if (!(k.on >= 1)) continue; const [px, pz] = abs(k.a, k.b), dx = k.bx - px, dz = k.bz - pz, u = Math.hypot(dx, dz) || 1e-3; k.u = u; k.F = 0; if (u > k.l) { const [vx, vz] = c.hizi(k.a, k.b), vn = (vx * dx + vz * dz) / u; k.F = clamp(KS * (u - k.l) - CS * vn, 0, KS * 1.2); c.darbe(dx / u * k.F * h, dz / u * k.F * h, k.a, k.b, 0.25); } }
    if (V.asama === 'bagli' || V.asama === 'halat') { const e = Math.exp(-h * (V.asama === 'bagli' ? 0.5 : 0.2)); s.u *= e; s.v *= e; s.om *= e; }
  }

  // ---- komutlar ----
  function demirAt() {
    if (V.demir) return; const Y = V.yer, a = L * 0.47, [x, z] = abs(a, 0), D = geo.depth(x, z), [kg, w, boy] = capa(), fb = 0.9 * Math.cbrt(L / 7.6) + 0.1;
    if (D > boy * 0.45) { G.say(`Burada su ${Math.round(D)} metre: zincirimiz ${boy} metre, yetmez. Daha sığ yerde at.`, 'warn', 4.5); return; } if (s.sog > 2.6) { G.say('Tekne çok hızlı: demir tutmaz. Önce yavaşla.', 'warn', 3.5); return; }
    const q = Y ? olc(Y) : null, kaya = geo.kayalik && geo.kayalik.uzaklik(x, z, 40) < 6; V.demir = { x, z, D, fb, kg, w, boy, L: 0, kal: boy, dus: D / 1.1 + 0.4, dusT: D / 1.1 + 0.4, ver: true, cek: 0, tuttu: 0.15, H: 0, kalkik: 0, taradi: 0, u: 0, dip: kaya ? 9 : 21, kaya, kalk: 0, uzak: q ? q.bas : 0, zincirde: !!(Y && Y.zincir && q && Math.abs(q.yan) < 40 && q.bas > Y.zincir - 9 && q.bas < Y.zincir + 8) };
    G.audioEv('zincir'); gemi('koc', 60); V.sonDemir = [x, z]; if (Y) { V.asama = 'geri'; G.say(`Demir dipte, su ${m1(D)} metre. Yavaş tornistan: zincir biz gerilerken verilir.`, 'crew', 4.5); } else { V.asama = 'demirde'; V.demir.kal = Math.min(boy, D * 5 + 3); G.say(`Demir dipte, su ${m1(D)} metre. Geri kay: ${Math.round(V.demir.kal)} metre kaloma vereceğiz.`, 'crew', 4.5); }
  }
  // iki kıç halatı: rüzgârüstü olan önce verilir. Koç boynuzu omuzlukta, baba rıhtımda aynı yanda, yarım metre dışarıda
  function halatHazir(Y) {
    const t = en / 2 + 0.7, ust = Math.sin(G.wind.dir + G.wind.shift - s.psi) >= 0 ? 1 : -1, tx = -Y.nz, tz = Y.nx;
    V.kic = [ust, -ust].map((yan) => ({ yan, a: -L * 0.46, b: yan * en * 0.37, bx: Y.x - Y.nx * 0.7 + tx * yan * t, bz: Y.z - Y.nz * 0.7 + tz * yan * t, l: 9, on: 0, F: 0, u: 0 }));
  }
  function coz() { if (V.asama !== 'bagli') return; if (!s.motor.on) { G.say('Önce motoru çalıştır: halatlar çözülünce tekne rüzgâra kalır.', 'crew', 3.5); return; } V.asama = 'coz'; V.sayac = 3.5; gemi('kicHalat', 14); G.say('Rüzgâraltı halatı çözülüyor, sonra rüzgârüstü.', 'crew', 3); }
  function demirAl() { const d = V.demir; if (!d || d.cek || d.kalk) return; d.ver = false; d.cek = (L > 9 ? 0.42 : 0.55) * (0.7 + 0.3 * G.moral); gemi('koc', 90); G.say(L > 9 ? 'Irgat zinciri alıyor. Ağır ağır demire yürü.' : 'Zinciri elle alıyoruz. Ağır ağır demire yürü.', 'crew', 3.5); if (V.asama === 'demirde' || V.asama === 'yanas' || V.asama === 'geri') V.asama = 'ayril'; }
  // hemen bağlı duruma koy (görev başlangıcı, gece, "ekip bağlasın")
  function yerlestir(ad) {
    const Y = YERLER[ad]; if (!Y) return false; V.yer = Y; boat(); const psi = psiN(Y), o = 1.35 + L / 2; G.jumpTo(Y.x + Y.nx * o, Y.z + Y.nz * o); s.psi = psi; s.u = s.v = s.om = s.phi = s.dphi = s.sog = 0; s.moored = false; halatHazir(Y);
    for (const k of V.kic) { const [px, pz] = abs(k.a, k.b); k.on = 1; k.l = Math.hypot(k.bx - px, k.bz - pz); } const [kg, w, boy] = capa(), B = o + L * 0.47, uz = Math.min(boy * 0.8, Math.max(B + 16, 4.4 * L)), x = Y.x + Y.nx * uz, z = Y.z + Y.nz * uz, D = Math.max(2.5, geo.depth(x, z)), fb = 0.9 * Math.cbrt(L / 7.6) + 0.1, u = uz - B;
    let Lz = u + (D + fb) * 0.4; for (let i = 0; i < 60; i++) { if (zincir(u, D + fb, Lz, w)[0] < kg * 16) break; Lz += 0.15; } V.demir = { x, z, D, fb, kg, w, boy, L: Lz, kal: Lz, dus: 0, dusT: 1, ver: false, cek: 0, tuttu: 1, H: 0, kalkik: 0, taradi: 0, u, dip: 21, kaya: false, kalk: 0, uzak: uz, zincirde: false };
    V.asama = 'bagli'; V.ust = 1; V.kalite = null; G.pilot = null; V.q = olc(Y); return true;
  }
  function sifirla() { V.asama = 'yok'; V.yer = null; V.demir = null; V.kic = []; V.ust = 0; }

  // ---- saniyede dört kez: aşama, ekip, düğme ----
  function denetle(dt) {
    boat(); let Y0 = enYakin(); const hz = s.sog; if (V.cikis && Y0 !== V.cikis) V.cikis = null; if (V.cikis) Y0 = null;      // az önce ayrıldığımız yer: yeniden yanaşıyoruz sanılmaz
    if (V.asama === 'yok' || V.asama === 'yanas') { if (Y0 && (s.motor.on || hz < 1.5) && !s.moored && (G.mode !== 'egitim' || G.limanDers)) { V.yer = Y0; if (V.asama === 'yok') { V.asama = 'yanas'; if (G.t - hazirSoz > 90) { hazirSoz = G.t; G.say(`${Y0.ad}: usturmaçalar asılıyor, kıç halatları hazırlanıyor.`, 'crew', 3.5); gemi('kicHalat', 8); } } } else if (V.asama === 'yanas') { V.asama = 'yok'; V.yer = null; } }
    V.ust += clamp((V.asama === 'yok' || V.asama === 'demirde' ? 0 : 1) - V.ust, -dt * 0.15, dt * 0.12); const Y = V.yer, q = Y ? olc(Y) : null, d = V.demir; V.q = q; let A = null;
    if (V.asama === 'yanas' && q && q.uz < 170 && q.bas > 2.1 * L + 4 && q.bas < Math.min(95, capa()[2] * 0.9 + L * 0.9) && Math.abs(q.yan) < 26 && s.areaMain < 3) A = { ad: 'Demir at', f: demirAt, bagla: 1 };
    else if (V.asama === 'geri') {
      if (d && !d.soz && d.dus <= 0 && d.L >= d.boy - 0.2 && q.kic > 4.5) { d.soz = 1; G.say(`Zincir bitti, kıç rıhtıma daha ${Math.round(q.kic)} metre: demiri fazla açığa attık. Al, daha yakından at.`, 'warn', 5); }
      if (d && d.dus <= 0 && orda('koc')) gemi('koc', 3); if (q.kic < 7 && !V.kicSoz) { V.kicSoz = 1; G.say('Kıçta hazırız. Son metreler: boşa al, ağır gir.', 'crew', 3); gemi('kicHalat', 30); }
      if (d && V.tak && d.L > 11 && !d.tk) { d.tk = 7; d.ver = false; V.tak = 0; G.say('Zincir baş makarada takıldı! Boşa al, açıyoruz.', 'warn', 4); } if (d && d.tk > 0 && (d.tk -= dt) <= 0) { d.tk = -1; d.ver = true; G.say('Zincir açıldı, devam.', 'crew', 2); }
      if (d) d.yavas = q.kic < 5.5;      // rıhtıma yaklaşınca zincir ağır verilir: tekneyi frenler
      if (q.kic < 3.2 && Math.abs(q.yan) < 2.8 && Math.abs(q.aci) < 34 * DEG && hz < 0.85) { V.asama = 'halat'; V.kicSoz = 0; halatHazir(Y); V.sayac = 3 + (orda('kicHalat') ? 0 : 5); if (d) { d.ver = false; d.kal = d.L; } G.say('Halat rıhtımda! Gazı boşa al.', 'crew', 2.6); gemi('kicHalat', 25); }
      else if (d && d.dus <= 0) A = { ad: 'Demiri geri al', f: demirAl, bagla: 1, soluk: 1 };
    } else if (V.asama === 'halat') {
      const i = V.kic.findIndex((k) => k.on < 1); V.sayac -= dt; if (i >= 0) { if (V.sayac <= 0 && (orda('kicHalat') || V.sayac < -22)) { const k = V.kic[i], [px, pz] = abs(k.a, k.b), u = Math.hypot(k.bx - px, k.bz - pz); if (u < 7.5) { k.on = 1; k.l = u + 0.15; V.sayac = 5.5; G.audioEv('kos'); G.say(i ? 'İkinci halat da volta.' : `${k.yan > 0 ? 'Sancak' : 'İskele'} kıç halatı volta (rüzgârüstü).`, 'crew', 2.4); } else if (V.sayac < -34) { V.asama = 'geri'; G.say('Halat yetişmedi, tekne açıldı. Yeniden yanaş.', 'warn', 3.5); } } }
      else { let hazir = true; for (const k of V.kic) { const hed = 2.15 + en * 0.12; if (k.l > hed + 0.05 && k.u > hed) { k.l = Math.max(hed, k.l - 0.22 * dt); if (k.u > hed + 0.45) hazir = false; } } if (d && d.H < d.kg * 20) { d.cek = 0.16; if (d.H < d.kg * 9) hazir = false; } else if (d) d.cek = 0; if (!d) hazir = hazir && hz < 0.2; V.bag = (V.bag || 0) + dt; if ((hazir && hz < 0.25) || V.bag > 40) { V.asama = 'bagli'; V.bag = 0; if (d) { d.cek = 0; d.kal = d.L; } kaliteYaz(Y); } }
    } else if (V.asama === 'bagli') { if (d) d.cek = (q.kic < 1.0 || Math.abs(q.aci) > 6 * DEG) && d.H < d.kg * 48 ? 0.05 : 0; A = s.motor.on ? { ad: 'Halatları çöz', f: coz, bagla: 1, soluk: 1 } : null; }
    else if (V.asama === 'coz') { V.sayac -= dt; if (V.sayac <= 0) { const i = V.kic.length - 1; if (i >= 0) { V.kic.pop(); G.audioEv('kos'); V.sayac = 4; } if (!V.kic.length) { V.asama = 'ayril'; G.say('Halatlar içeride. Ağır yol ileri, demire doğru.', 'crew', 3.5); demirAl(); } } }
    else if (V.asama === 'demirde') { if (d && d.ver && d.L >= d.kal - 0.1) { d.ver = false; G.say(`${Math.round(d.L)} metre kaloma dışarıda. ${d.L / (d.D + d.fb) < 3.5 ? 'Az: hava sertleşirse tarar.' : 'Kerteriz al: tekne yerinde duruyorsa demir tutmuştur.'}`, 'crew', 4); } if (d && !d.cek && d.dus <= 0) A = { ad: 'Demir al', f: demirAl, bagla: 1, soluk: 1 }; }
    else if (V.asama === 'ayril') {
      if (!d) { V.cikis = V.yer; V.asama = 'yok'; V.yer = null; G.say('Demir yerinde, bağlandı. Yolumuza.', 'crew', 3); }
      else if (!d.kalk && d.L <= d.D + d.fb + 0.25) {
        if (d.zincirde && !d.kurtul) { if (V.olay !== 'zincir') { V.olay = 'zincir'; d.cek = 0; if (G.baglaOlay && G.baglaOlay('zincir')) { V.sayac = 1e9; return; } G.say('Demir dipteki eski zincire takıldı. Boşlayıp yandan çekiyoruz.', 'warn', 4.5); V.sayac = 25; } else if ((V.sayac -= dt) <= 0) { d.kurtul = 1; V.olay = null; G.say('Kurtuldu.', 'ok', 2); } }
        else { d.kalk = (d.D + d.fb) / 0.45; G.say('Demir dipten koptu, geliyor.', 'crew', 2.5); gemi('koc', d.kalk + 4); }
      } else if (d.cek > 0) gemi('koc', 3);
    }
    if (d && V.asama !== 'ayril' && d.taradi > 3 && !d.tSoz) { d.tSoz = 1; G.say(d.L / (d.D + d.fb) < 3 ? 'Demir tarıyor: kaloma kısa. Al, daha açıktan at.' : 'Demir tarıyor, tutmadı.', 'warn', 4); }
    if (A && (!G.aksiyon || G.aksiyon.bagla)) { if (!G.aksiyon || G.aksiyon.ad !== A.ad) G.aksiyon = A; } else if (!A && G.aksiyon && G.aksiyon.bagla) G.aksiyon = null;
  }
  function kaliteYaz(Y) { const d = V.demir, o = d ? d.L / (d.D + d.fb) : 0, temiz = V.carpma < 0.45 && (!d || (o > 2.8 && d.taradi < 4)); V.kalite = { temiz, carpma: V.carpma, oran: o, taradi: d ? d.taradi : 0 }; V.carpma = 0; G.say(temiz ? `Bağlandık, tertemiz. ${Y.ad}. Motoru durdurabilirsin.` : `Bağlandık. ${Y.ad}. Motoru durdurabilirsin.`, 'ok', 4); if (G.baglandi) G.baglandi(Y, V.kalite); }

  const A = {
    V, YERLER, olc: () => (V.yer ? olc(V.yer) : null), fizik, demirAt, demirAl, coz, yerlestir, sifirla,
    get etkin() { return V.asama !== 'yok'; }, durum: () => ({ bagli: V.asama === 'bagli', asama: V.asama, yer: V.yer, demir: V.demir, q: V.q }),
    adim(dt) { T += dt; if (T >= 0.25) { denetle(T); T = 0; } },
    carpti(hiz) { V.carpma = Math.max(V.carpma, hiz); },
    // kart için kısa okuma
    yazi() { const q = V.q, d = V.demir; if (V.asama === 'bagli') return 'bağlı'; const [x, z] = abs(0, 0), o = [`su ${m1(geo.depth(x, z))} m`]; if (q && V.yer && q.uz < 200) { o.unshift(`kıç ${q.kic < 10 ? m1(Math.max(0, q.kic)) : Math.round(q.kic)} m`); if (Math.abs(q.yan) > 1.2) o.push(`${Math.round(Math.abs(q.yan))} m ${Math.cos(s.psi - psiN(V.yer)) * q.yan > 0 ? 'sancağa' : 'iskeleye'} kaçık`); } if (d) o.push(`zincir ${Math.round(d.L)} m`); return o.join(' · '); },
    kaydet: () => (V.asama === 'bagli' ? { yer: Object.keys(YERLER).find((k) => YERLER[k] === V.yer) } : null),
    // görüntü: halatlar ve zincir (js/rig.js çizer), görüntü ekseninde
    ciz() { if (!V.demir && !V.kic.length && V.ust < 0.02) return null; const o = { ust: V.ust, kic: V.kic.filter((k) => k.on >= 1).map((k) => ({ yan: k.yan, b: [k.bx - G.org.x, 1.55, k.bz - G.org.z], bol: Math.max(0, k.l - k.u), F: k.F })), demir: null }; const d = V.demir; if (d) { const u = Math.max(0.5, d.u || 1), dx = (d.x - G.org.x), dz = (d.z - G.org.z); o.demir = { x: dx, z: dz, D: d.D, H: d.H, asili: d.dus > 0 ? 1 - d.dus / d.dusT : d.kalk > 0 ? d.kalk / ((d.D + d.fb) / 0.45) : 1, L: d.L, u, w: d.w }; } return o; },
  };
  return A;
}
