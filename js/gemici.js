// Ekibin işi: kim, nerede, ne yapıyor. Halatların, balonun ve gönderin durumunu izler; kıpırdayan her halata bir el gönderir.
// Kişi güvertede ayak basarak yürür (basılan ayak kaymaz), yerine varınca işi yapar: halatı el el üstüne alır, yük binince vincin kolunu takıp
// çevirir, direkte mandarı asılarak basar, gönderi tutar, başüstünde balon torbasını açar ya da balonu toplar, camadanda yelkeni boyunduruğa indirir.
// Boşta kalan rüzgârüstünde oturur, yanındakiyle konuşur, çevresine bakar (js/yasam.js). Bütün ölçüler gerçek metre, tekne eksenindedir (x sancak, y yukarı, z kıç).
import { THREE, clamp, lerp, smoothstep, U } from './lib.js';
import { RIG, deckY } from './boatmodel.js';
import { PLAN, featureAt } from './guverte.js';
import { sOfZ, zOfS, halfBeam, sheerY } from './hull.js';
import { BOY, isteniyor } from './halat.js';
import { LINE_DEF } from './physics.js';
import { createYasam } from './yasam.js';

const v = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), sarA = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const yum = (x) => { x = clamp(x, 0, 1); return x * x * x * (x * (x * 6 - 15) + 10); };
const GOV = 0.47;      // leğen-omuz
export const spec = () => ({ p: v(), up: v(0, 1, 0), on: v(0, 0, -1), gup: v(0, 1, 0), gon: v(0, 0, -1), bak: v(0, 0, -1), bup: v(0, 1, 0), el: [v(), v()], elA: [v(), v()], elB: [v(), v()], dir: [v(), v()], ay: [v(), v()], ayOn: [v(), v()], ayU: [v(0, 1, 0), v(0, 1, 0)], diz: [v(), v()], ust: [0, 0] });
const liste = (o) => [o.p, o.up, o.on, o.gup, o.gon, o.bak, o.bup, ...o.el, ...o.elA, ...o.elB, ...o.dir, ...o.diz, ...o.ayOn, ...o.ayU];

// görevler: her kişinin önce baktığı işler. Küçük teknede bir kişi hepsini yapar.
const ROL = { 2: [['trim', 'ana', 'piyano', 'bas']], 3: [['trim', 'ana', 'piyano', 'bas'], ['bas', 'piyano', 'ana', 'trim']], 4: [['trim', 'piyano', 'ana', 'bas'], ['bas', 'piyano', 'trim', 'ana'], ['ana', 'piyano', 'trim', 'bas']] };
const ROL_AD = { 2: ['Trimci ve başüstü'], 3: ['Trimci', 'Başüstü'], 4: ['Trimci', 'Başüstü', 'Ana yelkenci'] };
const HALAT = { jibP: 'iskele flok ıskotasını', jibS: 'sancak flok ıskotasını', balP: 'iskele balon ıskotasını', balS: 'sancak balon ıskotasını', mainP: 'iskele ana ıskotayı', mainS: 'sancak ana ıskotayı', halyard: 'ana mandarı', balMandar: 'balon mandarını', reef1: '1. camadan halatını', reef2: '2. camadan halatını', vang: 'pupa palangasını', balanc: 'balançinayı', cunningham: 'kaningamı', outhaul: 'alt yakayı', tack: 'tack halatını', gonUst: 'gönderin üst baskısını', gonAlt: 'gönderin alt baskısını', furl: 'sarma halatını', backstay: 'kıç ıstralyayı', traveler: 'ıskota arabasını', flokAraba: 'flok arabasını', preventer: 'bumba önleyiciyi' };
const PIYANO = ['halyard', 'balMandar', 'reef1', 'reef2', 'vang', 'balanc', 'cunningham', 'outhaul', 'tack', 'gonUst', 'gonAlt'];

export function createGemici(C) {
  const adimlar = [];      // yere basan ayaklar: ses buradan alır (js/audio.js)
  // C: { K kişiler, S gösterilen duruşlar, up (dünya düşeyi), ge (geçici vektör) }
  const { K, S, up, ge } = C, Y = v(0, 1, 0); let M = null, kx = 1, ky = 1, kz = 1, n = 1, yer = [], Q = [], rig = null, kollar = [], z0 = 0, z1 = 3, hwc = 0.6, ic = 0.3, zm = -0.7, sonS = null, saat = 0;
  const ist = {}, act = {}, ozel = []; let koruk = null, engel = [];      // engel: havuzlukta çevresinden dolaşılan kutular [x yarı, z baş, z kıç] (masa, simit ayağı)
  const gv = (x, z) => deckY(clamp(sOfZ(z / kz), 0.01, 0.98), x / kx) * ky, ileri = (a, o = ge()) => o.set(Math.sin(a), 0, -Math.cos(a)), sagi = (a, o = ge()) => o.set(Math.cos(a), 0, Math.sin(a));
  const nokta = (ad, o = ge()) => { const p = rig && rig.P[ad]; return p ? o.set(p[0] * kx, p[1] * ky, p[2] * kz) : null; };
  const yanX = (z) => { const s = clamp(sOfZ(z / kz), 0.02, 0.97), f = featureAt(s), b = halfBeam(s); return (f.cb > 0.04 && s < 0.9 ? (Math.min(f.hw, b - 0.2) + b) / 2 : Math.max(0.12, Math.min(b - 0.38, b * 0.55))) * kx; };
  const havuzda = (x, z) => z > z0 - 0.02 && z < z1 + 0.1 && Math.abs(x) < hwc + 0.03;

  // ---- duracak yer: ellerin çalışacağı noktaya gövdeyi eğerek erişilebilen, dümenciye ve simide çarpmayan en rahat yer ----
  function durak(T, k = {}) {
    let en = null; const kac = C.dumenYeri();
    const dene = (x, z, diz, y, ek) => {
      const d = Math.hypot(T.x - x, T.z - z), h = T.y - y, Hm = diz ? 0.52 : 0.885, ct = clamp((h + 0.36 - Hm) / GOV, diz ? 0.34 : 0.55, 0.985), er = 0.27 + GOV * Math.sin(Math.acos(ct)) + (k.uzak || 0), H = h + 0.36 - GOV * ct;
      let c = ek + (diz ? 0.10 : 0); if (d < er - 0.14) c += (er - 0.14 - d) * 1.6; if (d > er + 0.20) c += (d - er - 0.20) * 2.2; if (H < (diz ? 0.44 : 0.56)) c += ((diz ? 0.44 : 0.56) - H) * 1.2; if (h > (diz ? 0.95 : 1.45)) c += (h - (diz ? 0.95 : 1.45)) * 1.2;
      if (koruk && z < koruk[1] + 0.12 && z > koruk[0] && Math.abs(x) < koruk[2]) c += 0.7 + 1.6 * (koruk[1] + 0.12 - z);      // serpinti körüğünün altında ayakta durulmaz: gerisinde durup altına uzanılır
      if (!diz) for (const e of engel) if (Math.abs(x) < e[0] - 0.06 && z > e[1] + 0.05 && z < e[2] - 0.05) c += 0.8;
      for (const q of (k.uzakta ? kac.concat([k.uzakta]) : kac)) { const u = Math.hypot(x - q[0], z - q[1]); if (u < q[2]) c += (q[2] - u) * 1.8; } if (k.yaw !== undefined) c += 0.25 * (1 - Math.cos(sarA(Math.atan2(T.x - x, -(T.z - z)) - k.yaw)));
      if (!en || c < en.c) en = { x, z, y, diz, c };
    };
    const xi = ic ? Math.max(0.06, ic - 0.14) : hwc - 0.20;
    for (let z = z0 + 0.17; z < z1 - 0.25; z += 0.09) if (Math.abs(z - T.z) < 1.2) { for (let i = -3; i <= 3; i++) dene(xi * i / 3, z, 0, gv(xi * i / 3, z), 0); if (ic && hwc - ic > 0.24) for (const sg of [-1, 1]) { const x = sg * (ic + hwc) / 2; if (Math.abs(gv(x, z) - gv(0, z)) > 0.06) dene(x, z, 1, gv(x, z), 0.02); } if (!ic) for (const sg of [-1, 1]) dene(sg * (hwc - 0.24), z, 1, gv(sg * (hwc - 0.24), z), 0.02); }
    if (!k.havuz) for (let z = T.z - 0.9; z <= T.z + 0.9; z += 0.12) for (const sg of [-1, 1]) { const x = sg * yanX(z); if (havuzda(x, z)) continue; dene(x, z, 1, gv(x, z), 0.22); dene(x, z, 0, gv(x, z), 0.26); }
    en.yaw = Math.atan2(T.x - en.x, -(T.z - en.z)); return en;
  }
  const yerel = (x, z, yaw, diz = 0) => ({ x, z, y: gv(x, z), yaw, diz });

  function kur(model, n_, yer_) {
    M = model; [kx, ky, kz] = model.k; n = n_; yer = yer_; const P = PLAN; z0 = zOfS(P.ck[1]) * kz; z1 = zOfS(Math.max(0.01, P.ck[0])) * kz; hwc = featureAt((P.ck[1] + Math.max(0, P.ck[0])) / 2).hw * kx; ic = P.ic * kx; zm = RIG.mastFoot[2] * kz; for (const k in act) delete act[k]; ozel.length = 0; sonS = null; yas.kur(n); gezi.i = -1;
    engel = (model.takim.masalar || []).map(([z, l, w]) => [w / 2 + 0.24, z * kz - l / 2 - 0.20, z * kz + l / 2 + 0.16]); if (C.simit() && C.simit().length === 1) { const w = C.simit()[0]; engel.push([0.42, w.z - 0.22, w.z + 0.18]); }
    { const q = model.takim.korukY; koruk = q ? [zOfS(q.on) * kz, zOfS(q.arka) * kz, q.w * kx + 0.10] : null; }
    const vk = Math.pow(kz, 0.55), tepe = (x, z, k) => v(x * kx, (deckY(sOfZ(z), x)) * ky + 0.126 * k, z * kz);
    // vinçler ve halat yerleri: iki yan için ayrı
    ist.vinc = {}; for (const sg of [-1, 1]) { const W = tepe(sg * RIG.winch[0], RIG.winch[2], vk), T = W.clone(); T.y += 0.06; ist.vinc[sg] = { W, R: kz < 1.05 ? 0.20 : 0.254, cek: durak(v(W.x, W.y + 0.14, W.z), { uzak: 0.22 }), kol: durak(T) }; }
    { const W = tepe(RIG.mandar[0], RIG.mandar[2], RIG.mandar[2] === RIG.winch[2] ? vk : vk * 0.86), T = W.clone(); T.y += 0.06; ist.piyano = { W, R: kz < 1.05 ? 0.20 : 0.254, cek: durak(v(W.x, W.y + 0.14, W.z), { uzak: 0.20, havuz: true }), kol: durak(T, { havuz: true }) }; }
    { const y = -1, a = RIG.sarma[0], b = RIG.sarma[1] || a, W = v(a[0] * kx, gv(a[0] * kx, a[1] * kz) + 0.05, a[1] * kz), T = v(b[0] * kx * 0.9, W.y + 0.24, b[1] * kz + 0.05); ist.sarma = { W, cek: durak(T, { uzak: 0.05, yaw: 0 }) }; void y; }
    ist.ana = {}; for (const sg of [-1, 1]) { const W = v(sg * RIG.travHalf * kx * (model.d.spec.araba ? 0.35 : 1), (RIG.travY + 0.06) * ky, RIG.travZ * kz), dam = PLAN.don.trav.y === 'dam' && W.z < z0 + 0.05; if (dam) { W.z = Math.max(W.z, z0 - 0.10); W.x *= 0.8; W.y = Math.max(gv(W.x, W.z - 0.12), gv(W.x, W.z)) + 0.07; ist.ana[sg] = { W, cek: durak(v(W.x, Math.min(W.y - 0.02, gv(0, z0 + 0.3) + 1.25), z0 + 0.06), { uzak: 0.18, havuz: true }) }; } else ist.ana[sg] = { W, cek: durak(v(W.x, W.y + 0.22, W.z), { uzak: 0.30 }) }; }      // kamara üstündeki rayda ıskota damın kıç kenarından havuzluğa iner
    { const W = v(RIG.backstayDeck[0], (RIG.backstayDeck[1] + 0.45) * ky, RIG.backstayDeck[2] * kz), T = v(0.25, W.y + 0.25, W.z - 0.1); ist.kic = { W, cek: durak(T, { uzak: 0.20 }) }; }
    // yer başkasındaysa ikinci duruş yeri
    { const y2 = (I, T, k) => { I.cek2 = durak(T, { ...k, uzakta: [I.cek.x, I.cek.z, 0.60] }); if (I.kol) I.kol2 = durak(v(I.W.x, I.W.y + 0.06, I.W.z), { ...k, uzakta: [I.cek.x, I.cek.z, 0.60] }); }; for (const sg of [-1, 1]) { y2(ist.vinc[sg], v(ist.vinc[sg].W.x, ist.vinc[sg].W.y + 0.14, ist.vinc[sg].W.z), { uzak: 0.22 }); const A = ist.ana[sg]; y2(A, v(A.W.x, Math.min(A.W.y + 0.10, gv(0, z0 + 0.3) + 1.25), A.W.z), { uzak: 0.24 }); } y2(ist.piyano, v(ist.piyano.W.x, ist.piyano.W.y + 0.14, ist.piyano.W.z), { uzak: 0.20, havuz: true }); }
    ist.direk = {}; for (const sg of [-1, 1]) { const dam = Math.min(0.48, Math.max(0.36, featureAt(0.565).hw * kx - 0.14)), z = zm + 0.04; ist.direk[sg] = yerel(sg * dam, z, Math.atan2(-sg, -(-0.10))); ist.direk[sg].yaw = -sg * 1.45; }
    ist.gozcu = {}; for (const sg of [-1, 1]) { const dam = Math.min(0.52, Math.max(0.40, featureAt(0.565).hw * kx - 0.10)), z = zm + 0.30; ist.gozcu[sg] = yerel(sg * dam, z, sg * 0.42); ist.gozcu[sg].tut = v(sg * 0.085, ist.gozcu[sg].y + 1.28, zm + 0.06); }
    ist.boyun = {}; for (const sg of [-1, 1]) { const x = sg * Math.min(0.50, Math.max(0.40, featureAt(0.52).hw * kx - 0.16)), z = zm + 0.40; ist.boyun[sg] = yerel(x, z, Math.atan2(-x, -(RIG.goose[2] * kz + 0.10 - z))); }
    { const z = zOfS(0.945) * kz, x = 0.0; ist.bas = yerel(0.16, z + 0.62, Math.atan2(-0.16, 0.62), 1); void x; }
    // vinç kolu: kişi başına bir tane, kullanılmazken torbasındadır (çizilmez)
    for (const k of kollar) C.grup.remove(k.g); kollar = []; for (let i = 0; i < n; i++) { const g = new THREE.Group(), cift = kz > 1.3 ? 0.20 : 0.115, ek = (geo, mat, x, y, sx, sy, sz) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, 0); m.scale.set(sx, sy, sz); g.add(m); }; ek(model.geo.box, model.M.alu, 0.5, 0.012, 1, 0.022, 0.036); ek(model.geo.cyl, model.M.steel, 0, 0.0, 0.026, 0.045, 0.026); ek(model.geo.cyl, model.M.black, 1, 0.02 + cift / 2, 0.0175, cift, 0.0175); g.visible = false; g.name = 'kol'; C.grup.add(g); kollar.push({ g, cift }); }
    Q = []; for (let i = 0; i < n; i++) { const F = () => ({ p: v(), a: v(), b: v(), t: 1, sn: 0.3, yuk: 0.05, on: v(0, 0, -1), a0: v(), b0: v(0, 0, -1) }); Q.push({ i, x: 0, z: z0 + 0.6, y: 0, yaw: 0, yol: [], hiz: 0, vx: 0, vz: 0, gorev: null, ist: null, yan: i % 2 ? 1 : -1, mod: '', modT: 9, faz: 0, a: 0, w: 0, gay: 0, H: spec(), off: null, offT: 9, offS: 0.5, ay: [F(), F()], kur: false, sal: Math.random() * 9, kalk: 0, bakT: v(0, 3, -2), egil: 0, basla: 0 }); }
  }

  // havuzluk içinde: masa ve simit ayağının çevresinden (köşeler üzerinden en kısa yol)
  function icYol(ax, az, bx, bz, L) {
    const kes = (x0, y0, x1, y1) => engel.some((e) => { const w = e[0] - 0.03; let a = 0, b = 1; const d = [x1 - x0, y1 - y0]; for (const [p, q0, lo, hi] of [[x0, d[0], -w, w], [y0, d[1], e[1] + 0.03, e[2] - 0.03]]) { if (Math.abs(q0) < 1e-6) { if (p < lo || p > hi) return false; } else { let u = (lo - p) / q0, k = (hi - p) / q0; if (u > k) [u, k] = [k, u]; a = Math.max(a, u); b = Math.min(b, k); if (a > b) return false; } } return true; });
    if (!engel.length || !kes(ax, az, bx, bz)) { L.push([bx, bz]); return; }
    const N = [[ax, az]]; for (const e of engel) for (const s of [-1, 1]) for (const z of [e[1], e[2]]) if (z > z0 + 0.05 && z < z1 - 0.05 && e[0] < hwc) N.push([s * Math.min(e[0], hwc - 0.06), z]); N.push([bx, bz]); const n1 = N.length - 1, D = N.map(() => 99), O = N.map(() => -1), G = new Set(); D[0] = 0;
    for (;;) { let k = -1; for (let i = 0; i <= n1; i++) if (!G.has(i) && D[i] < 99 && (k < 0 || D[i] < D[k])) k = i; if (k < 0 || k === n1) break; G.add(k); for (let i = 1; i <= n1; i++) if (!G.has(i)) { const c = D[k] + Math.hypot(N[k][0] - N[i][0], N[k][1] - N[i][1]) + (kes(...N[k], ...N[i]) ? 6 : 0); if (c < D[i]) { D[i] = c; O[i] = k; } } }
    const Y0 = []; for (let i = n1; i > 0; i = O[i]) Y0.unshift(N[i]); L.push(...Y0);
  }

  // ---- yürüyüş yolu: havuzluktan yan güverteye, direğe, başüstüne ----
  function yolBul(q, H, ruz) {
    const L = [], kA = havuzda(q.x, q.z), kB = havuzda(H.x, H.z), xi = ic ? Math.max(0.05, ic - 0.16) : hwc * 0.5; const son = [H.x, H.z];
    if (kA && kB) { icYol(q.x, q.z, H.x, H.z, L); return L; }
    if (kA && H.z > z1) { const xa = clamp(H.x, -hwc + 0.12, hwc - 0.12); icYol(q.x, q.z, Math.abs(xa) < 0.3 && engel.length ? 0.55 * (Math.sign(xa) || ruz) * Math.min(1, hwc) : xa, z1 - 0.12, L); L.push(son); return L; }
    if (kB && q.z > z1) { const xa = clamp(q.x, -hwc + 0.12, hwc - 0.12); L.push([xa, z1 - 0.12]); icYol(xa, z1 - 0.12, H.x, H.z, L); return L; }
    const sg = !kB && Math.abs(H.x) > 0.12 && H.z > zm - 0.8 ? Math.sign(H.x) : !kA && Math.abs(q.x) > 0.12 && q.z > zm - 0.8 ? Math.sign(q.x) : ruz, xs = (z) => sg * yanX(z);
    if (kA) L.push([sg * xi, z0 + 0.32], [sg * (ic ? (ic + hwc) / 2 : hwc - 0.16), z0 + 0.12], [xs(z0 - 0.34), z0 - 0.34]);
    let z = kA ? z0 - 0.34 : q.z; const zh = kB ? z0 - 0.34 : H.z, yon = Math.sign(zh - z); for (let u = z + yon * 0.6; (zh - u) * yon > 0.35; u += yon * 0.6) L.push([xs(u), u]);
    if (kB) L.push([xs(z0 - 0.34), z0 - 0.34], [sg * (ic ? (ic + hwc) / 2 : hwc - 0.16), z0 + 0.12], [sg * xi, z0 + 0.32]);
    L.push(son); return L;
  }

  // ---- gövde: ellerin ortalama yerine (T) göre leğen, sırt ve ayakların isteği ----
  // e: { onde: omuzun elden gerideliği, ine, kay, yanl: gövde salınımı, don: göğsün dönmesi, dik: en çok dik duruş, acik: ayak aralığı }
  function govde(q, k, T, e = {}) {
    const H = q.H, f = ileri(q.yaw), r = sagi(q.yaw), diz = q.ist && q.vardi ? q.ist.diz : 0, Hm = diz ? 0.52 : 0.885, h = T.y - q.y, ct = clamp((h + 0.36 - Hm) / GOV, diz ? 0.34 : 0.55, 0.985), st = Math.sqrt(1 - ct * ct);
    const eg = ge().copy(up).addScaledVector(Y, -up.y), taban = ge(q.x, q.y, q.z); eg.y = 0;      // dünya düşeyinin güverteye göre yatıklığı: gövde düşey kalmaya çalışır
    H.gup.set(0, ct, 0).addScaledVector(f, st + (e.egik || 0)).addScaledVector(eg, 0.75).addScaledVector(r, e.yat || 0).normalize();
    const om = ge().copy(T).addScaledVector(f, -(e.onde === undefined ? 0.27 : e.onde)).addScaledVector(Y, 0.36);
    H.p.copy(om).addScaledVector(H.gup, -GOV).addScaledVector(f, e.kay || 0).addScaledVector(r, e.yanl || 0); H.p.y -= e.ine || 0;
    // bacaklar yetişsin, denge bozulmasın
    const b = ge().copy(H.p).sub(taban), Hh = clamp(b.y, diz ? 0.40 : 0.50, Hm), df = clamp(b.dot(f) - eg.dot(f) * Hh * 0.6, -0.17, e.kayMax || 0.22), dr = clamp(b.dot(r) - eg.dot(r) * Hh * 0.6, -0.15, 0.15); H.p.copy(taban).addScaledVector(f, df + eg.dot(f) * Hh * 0.6).addScaledVector(r, dr + eg.dot(r) * Hh * 0.6); H.p.y = q.y + Hh;
    H.up.copy(Y).addScaledVector(eg, 0.75).lerp(H.gup, 0.42).normalize(); H.on.copy(f); H.gon.copy(f).addScaledVector(r, e.don || 0); H.bup.copy(H.gup).lerp(up, 0.65).normalize();
    [-1, 1].forEach((s, i) => {      // sol, sağ
      const a = (e.acik || 0.25) / 2;
      if (diz) { const x = q.x - f.x * 0.36 + r.x * s * 0.11, z = q.z - f.z * 0.36 + r.z * s * 0.11; H.ay[i].set(x, Math.max(q.y, gv(x, z) > q.y + 0.3 ? q.y : gv(x, z)) + 0.105, z); H.ayOn[i].copy(f).multiplyScalar(0.22).addScaledVector(Y, -1); H.ayU[i].copy(f); H.diz[i].copy(f).addScaledVector(Y, -0.75).addScaledVector(r, s * 0.22); }
      else { const o = i ? -0.05 : 0.06, x = q.x + r.x * s * a + f.x * o, z = q.z + r.z * s * a + f.z * o; H.ay[i].set(x, gv(x, z) + k.L.bilek, z); H.ayOn[i].copy(f).addScaledVector(r, s * 0.24); H.ayU[i].copy(Y); H.diz[i].copy(f).addScaledVector(r, s * 0.20); }
      H.dir[i].copy(Y).multiplyScalar(-0.75).addScaledVector(r, s * 0.62).addScaledVector(f, -0.35); H.ust[i] = 0;
    });
  }
  const elKoy = (H, i, p, a, b) => { H.el[i].copy(p); H.elA[i].copy(a).normalize(); H.elB[i].copy(b).normalize(); };
  const omuz = (H, i, o = ge()) => { const r = ge().crossVectors(H.on, H.gup).normalize(); return o.copy(H.p).addScaledVector(H.gup, GOV + 0.02).addScaledVector(r, i ? 0.17 : -0.17); };
  // bakış: nokta p; baş göğüsten 75 dereceden fazla dönmez
  function bakis(q, p, dt) { q.bakT.lerp(p, Math.min(1, dt * 3.2)); const H = q.H, d = ge().copy(q.bakT).sub(H.p).addScaledVector(H.gup, -0.66), yw = clamp(sarA(Math.atan2(d.x, -d.z) - q.yaw), -1.25, 1.25), yt = Math.hypot(d.x, d.z), pt = clamp(Math.atan2(d.y, yt || 0.1), -1.0, 0.95); ileri(q.yaw + yw, H.bak).multiplyScalar(Math.cos(pt)); H.bak.y = Math.sin(pt); }

  // ---- el el üstüne çekme: W halatın geldiği yer; eller W ile göğüs arasında sırayla gider gelir. hiz: saniyede elden geçen metre (- : kaçırma) ----
  function elEl(q, k, W, hiz, yuk, dt, key, e = {}) {
    const f = ileri(q.yaw), H = q.H, stroke = 0.34; q.faz += clamp(hiz / (stroke * 1.7), -1.7, 2.1) * dt; const kuv = clamp(yuk * 1.3, 0, 1);
    const ph = (x) => { x = ((x % 1) + 1) % 1; return x < 0.56 ? smoothstep(0, 1, x / 0.56) : 1 - smoothstep(0, 1, (x - 0.56) / 0.44); }, a = ph(q.faz), b = ph(q.faz + 0.5), ort = Math.sin(q.faz * 6.2832);
    const T = ge().copy(W).addScaledVector(f, -(e.d || 0.37)); T.y += lerp(0.16, -0.16, smoothstep(0.98, 1.38, W.y - q.y));
    govde(q, k, T, { onde: 0.47, kay: -0.045 * kuv + 0.03 * Math.cos(q.faz * 12.566), ine: 0.03 * kuv * Math.abs(ort), don: 0.24 * (b - a), acik: 0.34, egik: -0.10 * kuv });
    const L = ge().copy(om(H)).addScaledVector(f, 0.20).sub(W); L.y -= 0.24; const l = L.length() || 1; L.divideScalar(l); const u0 = Math.max(0.16, l - 0.46), u1 = l - 0.04;
    [a, b].forEach((x, i) => { const p = ge().copy(W).addScaledVector(L, lerp(u0, u1, x)), yn = ge().copy(p).sub(omuz(H, i)).normalize(); yn.y -= 0.12; elKoy(H, i, p, yn, ge().copy(L).negate()); });
    halat(key, W, L, lerp(u0, u1, Math.min(a, b)), lerp(u0, u1, Math.max(a, b)), q); return L;
  }
  const om = (H) => ge().copy(H.p).addScaledVector(H.gup, GOV);
  // elden geçen halatın ucu: arma çizimi kuyruğu bu noktalardan geçirir (model ekseninde)
  function halat(key, W, L, u0, u1, q) { if (!key || !rig || q.offT < q.offS * 0.6) return; const a = ge().copy(W).addScaledVector(L, u0), b = ge().copy(W).addScaledVector(L, u1), c = ge(q.x + ileri(q.yaw).x * 0.16, 0, q.z + ileri(q.yaw).z * 0.16); c.y = gv(c.x, c.z) + 0.02; rig.tut[PIYANO.includes(key) ? 'piyano' : key] = [a, b, c].map((p) => [p.x / kx, p.y / ky, p.z / kz]); }

  // ---- vinç kolu: iki el sapta, gövde kolla birlikte salınır ----
  function kolCevir(q, k, I, hiz, yuk, dt) {
    const H = q.H, agir = yuk > 0.55, w = Math.abs(hiz) > 0.004 ? (agir ? -4.4 : 7.4) * (0.55 + 0.45 * Math.min(1, Math.abs(hiz) * 3)) : 0; q.w += clamp(w - q.w, -dt * 16, dt * 16); q.a += q.w * dt; const c = Math.cos(q.a), s = Math.sin(q.a), kl = kollar[q.i], T = ge().copy(I.W); T.y += 0.06 + kl.cift * 0.4;
    govde(q, k, T, { onde: 0.24, kay: 0.05 * s, yanl: 0.05 * c, ine: 0.02 * s, don: -0.20 * c, acik: 0.44 });
    const g = ge(I.W.x + Math.sin(q.a) * I.R, I.W.y + 0.03, I.W.z - Math.cos(q.a) * I.R); [0, 1].forEach((i) => { const p = ge().copy(g); p.y += kl.cift * (kl.cift > 0.15 ? (i ? 0.78 : 0.28) : (i ? 0.95 : 0.35)); const yn = ge().copy(p).sub(omuz(H, i)).normalize(); yn.y *= 0.45; elKoy(H, i, p, yn, Y); });
    kl.g.visible = q.offT > q.offS * 0.5; kl.g.position.copy(I.W); kl.g.position.y += 0.005; kl.g.rotation.y = Math.PI / 2 - q.a; kl.g.scale.set(I.R, 1, 1);
  }
  // laşka: bir el tamburun üstünde sargıları yoklar, öbürü kuyruğu azar azar verir
  function lasker(q, k, I, hiz, dt, key) {
    const H = q.H, f = ileri(q.yaw), r = sagi(q.yaw); q.faz += clamp(Math.abs(hiz) / 0.42, 0, 1.8) * dt; const u = ((q.faz % 1) + 1) % 1, x = u < 0.78 ? smoothstep(0, 1, u / 0.78) : 1 - smoothstep(0, 1, (u - 0.78) / 0.22), T = ge().copy(I.W).addScaledVector(f, -0.12); T.y += 0.08;
    govde(q, k, T, { onde: 0.34, acik: 0.32, don: -0.12, kay: 0.02 * x }); const p0 = ge().copy(I.W).addScaledVector(f, -0.045).addScaledVector(r, -0.03); p0.y -= 0.005; elKoy(H, 0, p0, ge().copy(f).addScaledVector(Y, -0.55), ge().copy(r));
    const L = ge().copy(f).multiplyScalar(-1).addScaledVector(r, 0.42).addScaledVector(Y, 0.18).normalize(), d = lerp(0.40, 0.17, x), p1 = ge().copy(I.W).addScaledVector(L, d); elKoy(H, 1, p1, ge().copy(p1).sub(omuz(H, 1)).normalize(), ge().copy(L).negate()); halat(key, I.W, L, d - 0.02, d + 0.03, q);
  }
  // nöbet: kuyruk elde, gözü yelkende
  function nobet(q, k, I, key) { const H = q.H, f = ileri(q.yaw), r = sagi(q.yaw), T = ge().copy(I.W).addScaledVector(f, -0.36); T.y = Math.max(T.y + 0.10, q.y + (q.ist.diz ? 0.5 : 0.92)); const g = Math.sin(saat * 1.3 + q.sal) * 0.012; govde(q, k, T, { onde: 0.30, acik: 0.32 }); const L = ge().copy(T).sub(I.W), l = L.length(); L.divideScalar(l || 1); [0, 1].forEach((i) => { const p = ge().copy(I.W).addScaledVector(L, l - (i ? 0.0 : 0.15)); p.y += g; elKoy(H, i, p, ge().copy(p).sub(omuz(H, i)).normalize(), ge().copy(L).negate()); }); halat(key, I.W, L, l - 0.15, l, q); void r; }

  // ---- direkte mandar: yukarı uzan, asıl, bele kadar indir; yük artınca iki el birlikte, dizler kırılarak ----
  function mandarBas(q, k, sg, hiz, yuk, dt, key) {
    const H = q.H, f = ileri(q.yaw), x = sg * 0.115, W = ge(x, 0, zm + 0.02), agir = smoothstep(0.25, 0.55, yuk); q.faz += clamp(hiz / lerp(0.95, 0.62, agir), -1.4, 1.5) * dt;
    const ph = (t) => { t = ((t % 1) + 1) % 1; return t < 0.55 ? smoothstep(0, 1, t / 0.55) : 1 - smoothstep(0, 1, (t - 0.55) / 0.45); }, a = ph(q.faz), b = ph(q.faz + 0.5 * (1 - agir) + 0.03 * agir), ort = (a + b) / 2, y0 = q.y + 2.02, y1 = q.y + 1.00, T = ge(W.x, q.y + 1.22, W.z);
    govde(q, k, T, { onde: 0.30, ine: agir * (0.20 * ort) + 0.02, kay: -0.05 * agir * ort, don: 0.26 * (b - a), acik: 0.30, egik: -0.06 - 0.10 * agir * ort });
    [a, b].forEach((t, i) => { const p = ge(W.x, lerp(y0, y1, t) + (i ? 0.05 : -0.03) * agir, W.z), yn = ge().copy(p).sub(omuz(H, i)).normalize(); elKoy(H, i, p, yn, Y); });
    if (rig && q.offT > q.offS * 0.6) rig.tut.direk = [H.el[0], H.el[1]].map((p) => [p.x / kx, p.y / ky, p.z / kz]).sort((p, r) => r[1] - p[1]); void key; void f;
  }
  // camadan / ana yelken mayna: orsa yakasını aşağı çekip boyunduruğa takar
  function boyunduruk(q, k, hiz, dt) { const H = q.H, G = ge(RIG.goose[0], RIG.goose[1] * ky, RIG.goose[2] * kz + 0.05); q.faz += clamp(0.35 + Math.abs(hiz) * 2.2, 0, 1.1) * dt; const ph = (t) => { t = ((t % 1) + 1) % 1; return t < 0.6 ? smoothstep(0, 1, t / 0.6) : 1 - smoothstep(0, 1, (t - 0.6) / 0.4); }, a = ph(q.faz), b = ph(q.faz + 0.5), T = ge(G.x, Math.min(G.y + 0.30, q.y + 1.45), G.z); govde(q, k, T, { onde: 0.33, ine: 0.05 * Math.max(a, b), don: 0.2 * (b - a), acik: 0.32 }); [a, b].forEach((t, i) => { const p = ge(G.x + (i ? 0.03 : -0.03), G.y + lerp(Math.min(0.72, q.y + 1.95 - G.y), 0.10, t), G.z + 0.05); elKoy(H, i, p, ge().copy(p).sub(omuz(H, i)).normalize(), Y); }); }
  // gönder: iki el gönderin üstünde
  function gonderTut(q, k, dt) { const H = q.H, A = nokta('gonA'), B = nokta('gonB'); if (!A || !B || rig.gonYok) { const T = ge(q.x, q.y + 1.15, q.z).addScaledVector(ileri(q.yaw), 0.45); govde(q, k, T); const r = sagi(q.yaw); [0, 1].forEach((i) => elKoy(H, i, ge().copy(T).addScaledVector(r, i ? 0.16 : -0.16), ileri(q.yaw), Y)); return; }
    const d = ge().copy(B).sub(A), l = d.length(); d.divideScalar(l || 1); const u = clamp(ge(q.x, q.y + 1.2, q.z).sub(A).dot(d), 0.35, Math.min(l - 0.2, 1.5)), T = ge().copy(A).addScaledVector(d, u), Tg = ge().copy(T); Tg.y = Math.min(Tg.y, q.y + 1.10); govde(q, k, Tg, { onde: 0.34, acik: 0.36 }); const r = sagi(q.yaw), s = Math.sign(d.dot(r)) || 1; [0, 1].forEach((i) => { const p = ge().copy(T).addScaledVector(d, (i ? 1 : -1) * s * 0.21); elKoy(H, i, p, ge().copy(p).sub(omuz(H, i)).normalize(), ge().copy(d).multiplyScalar(i ? -s : s)); }); void dt; }
  // balon torbası: mandar ve ıskotaları takar; indirmede balonu kucaklayıp torbaya basar
  function torba(q, k, W, topla, dt) { const H = q.H, f = ileri(q.yaw), r = sagi(q.yaw); q.faz += dt * (topla ? 0.95 : 0.55); const T = ge().copy(W); T.y += topla ? 0.42 : 0.20; if (rig && !topla && sonD && !sonD.bal.hazir) rig.tut.torba = [W.x / kx, (W.y + 0.12) / ky, W.z / kz];
    if (!topla) { govde(q, k, T, { onde: 0.30, don: 0.08 * Math.sin(saat * 2.1) }); [0, 1].forEach((i) => { const s = i ? 1 : -1, p = ge().copy(T).addScaledVector(r, s * (0.10 + 0.03 * Math.sin(saat * 5.1 + i * 2))).addScaledVector(f, 0.05 * Math.sin(saat * 3.7 + i * 1.7)); p.y += 0.025 * Math.sin(saat * 6.3 + i); elKoy(H, i, p, ge().copy(f).addScaledVector(Y, -0.8).addScaledVector(r, -s * 0.35), ge().copy(r).multiplyScalar(-s).addScaledVector(f, 0.4)); }); return; }
    // kumaşa uzan, kucağına çek, torbaya bas
    const C0 = nokta('balMid') || nokta('balClew') || ge().copy(T).addScaledVector(f, 1), Dd = ge().copy(C0).sub(om(H)), l = Dd.length() || 1; Dd.divideScalar(l); if (Dd.y < 0.1) Dd.y = 0.1; const uz = ge().copy(om(H)).addScaledVector(Dd, Math.min(0.62, l)), ph = (t) => { t = ((t % 1) + 1) % 1; return t < 0.6 ? smoothstep(0, 1, t / 0.6) : 1 - smoothstep(0, 1, (t - 0.6) / 0.4); }, a = ph(q.faz), b = ph(q.faz + 0.42);
    govde(q, k, ge().copy(T).lerp(uz, 0.25), { onde: 0.32, don: 0.22 * (b - a), ine: 0.05 * Math.max(a, b) }); [a, b].forEach((t, i) => { const e = ge().copy(W).addScaledVector(r, i ? 0.10 : -0.10); e.y += 0.24; const p = ge().copy(uz).addScaledVector(r, i ? 0.08 : -0.08).lerp(e, t); elKoy(H, i, p, ge().copy(p).sub(omuz(H, i)).normalize(), ge().copy(r).multiplyScalar(i ? -1 : 1)); }); }
  // baş koçboynuzu: tonoz halatını çözer ya da volta eder
  function kocboynuzu(q, k, dt) { const H = q.H, W = nokta('bowCleat') || ge(0, q.y, q.z - 0.4), r = sagi(q.yaw), f = ileri(q.yaw), T = ge().copy(W); T.y += 0.07; govde(q, k, T, { onde: 0.30 }); q.faz += dt * 0.9; [0, 1].forEach((i) => { const w = q.faz * 6.283 + i * Math.PI, p = ge().copy(T).addScaledVector(r, 0.09 * Math.cos(w)).addScaledVector(f, 0.05 * Math.sin(w)); p.y += 0.02 * Math.sin(w * 2); elKoy(H, i, p, ge().copy(f).addScaledVector(Y, -0.9), ge().copy(r).multiplyScalar(i ? -1 : 1)); }); }

  // ---- yürürken: bir el tekneye, bir el kendine ----
  function yurur(q, k, dt) {
    const H = q.H, f = ileri(q.yaw), r = sagi(q.yaw), hv = havuzda(q.x, q.z), sall = C.sallanti, cok = hv ? 0.02 : 0.04 + 0.13 * sall, T = ge(q.x, q.y + (hv ? 1.0 : 0.86) - cok, q.z).addScaledVector(f, 0.30 + (hv ? 0 : 0.10)), ad = q.ay[0].t < 1 ? 1 : q.ay[1].t < 1 ? -1 : 0; q.yalpa = lerp(q.yalpa || 0, ad, Math.min(1, dt * 7));
    govde(q, k, T, { ine: 0.03 + cok, yanl: 0.035 * q.yalpa, don: 0.10 * q.yalpa, egik: hv ? 0.02 : 0.07 + 0.10 * sall, onde: 0.24 });
    [0, 1].forEach((i) => { const s = i ? 1 : -1, one = -0.15 * s * q.yalpa, p = ge().copy(H.p).addScaledVector(H.gup, 0.45).addScaledVector(r, s * (0.25 + 0.03 * sall)).addScaledVector(f, 0.09 + one); p.y -= 0.53 - 0.10 * Math.max(0, one / 0.15); elKoy(H, i, p, ge().copy(Y).negate().addScaledVector(f, 0.30 + one), ge().copy(f).addScaledVector(r, -s * 0.35)); H.dir[i].copy(f).multiplyScalar(-1).addScaledVector(r, s * 0.30).addScaledVector(Y, -0.25); });
    if (q.gorev && q.gorev.id === 'torba' && sonD && !sonD.bal.hazir) {      // balon torbası kucakta
      const p = ge().copy(H.p).addScaledVector(H.gup, 0.16).addScaledVector(f, 0.34); if (rig && q.offT > q.offS * 0.5) { rig.tut.torba = [p.x / kx, p.y / ky, p.z / kz]; rig.tut.torba.f = 0.82; } [0, 1].forEach((i) => { const s = i ? 1 : -1, e = ge().copy(p).addScaledVector(r, s * 0.20).addScaledVector(f, 0.10); e.y -= 0.17; elKoy(H, i, e, ge().copy(f).addScaledVector(Y, 0.25).addScaledVector(r, -s * 0.55), ge().copy(Y).addScaledVector(r, s * 0.4)); H.dir[i].copy(Y).multiplyScalar(-0.8).addScaledVector(r, s * 0.6).addScaledVector(f, -0.5); });
    } else if (!hv && q.z > zOfS(0.80) * kz) {      // tutamak: kamara üstünün kenarı, yoksa vardavela
      const sg = Math.sign(q.x) || 1, s = clamp(sOfZ(q.z / kz), 0.02, 0.97), F = featureAt(s), iY = sg * r.x > 0 ? 0 : 1, tz = q.z - 0.22 * Math.sign(-f.z || 1), tut = Math.round(tz / 0.5) * 0.5; if (q.tutZ === undefined || Math.abs(q.tutZ - tz) > 0.42) q.tutZ = tut; const px = sg * Math.max(0.05, F.hw * kx - 0.06), p = ge(px, gv(px, q.tutZ) + 0.05, q.tutZ); if (F.cb > 0.2 && p.y - q.y < 1.0 && p.distanceTo(omuz(H, iY)) < 0.72) { q.tutP = q.tutP || v().copy(p); q.tutP.lerp(p, Math.min(1, dt * 9)); elKoy(H, iY, q.tutP, ge(-sg * 0.6, -0.8, 0), ge(0, 0, -1)); } else q.tutP = null;
    } else { q.tutZ = undefined; q.tutP = null; }
    bakis(q, ge(q.x, q.y + 1.0, q.z).addScaledVector(f, 2.2), dt);
  }

  // ---- oturduğu yerden kalkış: önce öne eğilir, ağırlığını ayaklarına verir, elleriyle dizinden ve oturaktan iter, sonra doğrulur ----
  function kalkis(q, k, dt) {
    const H = q.H, u = clamp(1 - q.kalk / q.kalkS, 0, 1), f = ge().copy(q.kalkF), yat = smoothstep(0, 0.55, u), dik = smoothstep(0.30, 1, u), eg = Math.sin(Math.PI * Math.min(1, u * 1.12)); f.y = 0; f.normalize(); const r = ge().crossVectors(f, Y);
    const T = ge(q.x, q.y + 1.0, q.z).addScaledVector(f, 0.30); govde(q, k, T, { onde: 0.26 }); const son = ge().copy(H.p), gu = ge().copy(H.gup);
    H.p.set(lerp(q.kalkP.x, son.x, yat), lerp(q.kalkP.y, son.y, dik), lerp(q.kalkP.z, son.z, yat)); H.on.copy(f); H.gon.copy(f); H.gup.copy(Y).lerp(up, 0.6).addScaledVector(f, 0.95 * eg + 0.05).normalize().lerp(gu, dik * dik).normalize(); H.up.copy(Y).addScaledVector(f, 0.35 * eg).normalize(); H.bup.copy(H.gup).lerp(up, 0.7).normalize();
    [-1, 1].forEach((s, i) => { const p = ge().copy(H.p).addScaledVector(H.gup, 0.20 - 0.10 * dik).addScaledVector(r, s * 0.24).addScaledVector(f, 0.20 * (1 - dik)); H.ust[i] = 1 - smoothstep(0.42, 0.72, u); elKoy(H, i, p, ge().copy(Y).negate().addScaledVector(f, 0.4), ge().copy(f).addScaledVector(r, -s * 0.35)); H.dir[i].copy(f).multiplyScalar(-1).addScaledVector(r, s * 0.45).addScaledVector(Y, -0.2); H.diz[i].copy(f).addScaledVector(r, s * 0.22).addScaledVector(Y, 0.25 * (1 - dik)); });
    bakis(q, ge(q.x, q.y + 1.1, q.z).addScaledVector(ileri(q.yaw), 1.6), dt);
  }

  // ---- küçük insan hareketleri: boşta ya da nöbette arada bir; biri bir yeri gösterince yanındakiler oraya bakar ----
  const JEST = { gozluk: 1.9, sapka: 1.8, siper: 3.6, ense: 2.3, isaret: 2.9, kol: 2.4 }; const dikkat = { t: 0, p: null, kim: -1 };
  function jest(q, k, m, dt) {
    const J = q.jest || (q.jest = { ad: '', u: 0, t: 4 + Math.random() * 10, el: 1 }), H = q.H, uygun = m === 'otur' || m === 'nobet' || m === 'hazir' || m === 'gozcu' || m === 'dumen';
    if (!uygun || !k.bas.lengthSq()) { J.ad = ''; J.u = 0; return; }
    if (!J.ad) return;
    J.u += dt / JEST[J.ad]; if (J.u >= 1) { J.ad = ''; J.canli = null; return; } if (J.canli) J.p.copy(J.canli);
    const w = smoothstep(0, 0.24, J.u) * (1 - smoothstep(0.76, 1, J.u)), i = J.el, sg = i ? 1 : -1, f = ge().copy(H.bak).normalize(), r = ge().crossVectors(f, H.bup).normalize(), B = k.bas, T = ge(), A = ge(), E = ge().copy(r).multiplyScalar(-sg), kip = Math.sin(J.u * 34);
    if (J.ad === 'gozluk') { T.copy(B).addScaledVector(H.bup, -0.135).addScaledVector(f, 0.105).addScaledVector(r, sg * (0.055 + 0.004 * kip)); A.copy(H.bup).addScaledVector(r, -sg * 0.55).addScaledVector(f, -0.25); }
    else if (J.ad === 'sapka') { T.copy(B).addScaledVector(H.bup, -0.055 + 0.006 * kip).addScaledVector(f, 0.165).addScaledVector(r, sg * 0.045); A.copy(H.bup).addScaledVector(r, -sg * 0.5).addScaledVector(f, -0.35); }
    else if (J.ad === 'siper') { T.copy(B).addScaledVector(H.bup, -0.10).addScaledVector(f, 0.150).addScaledVector(r, sg * 0.045); A.copy(r).multiplyScalar(-sg).addScaledVector(H.bup, 0.35).addScaledVector(f, 0.10); E.copy(H.bup).multiplyScalar(-1).addScaledVector(f, 0.3); }
    else if (J.ad === 'ense') { T.copy(B).addScaledVector(H.bup, -0.225 + 0.010 * kip).addScaledVector(f, -0.118).addScaledVector(r, sg * 0.085); A.copy(r).multiplyScalar(-sg).addScaledVector(H.bup, 0.10).addScaledVector(f, -0.12); E.copy(f).addScaledVector(r, -sg * 0.25); }      // avuç enseye dayalı, parmaklar ensenin arkasından öbür yana
    else if (J.ad === 'isaret') { const O = omuz(H, i), d = ge().copy(J.p).sub(O).normalize(); T.copy(O).addScaledVector(d, 0.60); A.copy(d); if (w > 0.3) { dikkat.t = 0.6; dikkat.p = J.p; dikkat.kim = q.i; } }
    else { T.copy(H.el[1 - i]).addScaledVector(H.elA[1 - i], -0.17 + 0.05 * kip); T.y += 0.045; A.copy(T).sub(omuz(H, i)).normalize(); }
    H.ust[i] *= 1 - w; H.el[i].lerp(T, w); H.elA[i].lerp(A.normalize(), w).normalize(); H.elB[i].lerp(E, w).normalize(); H.dir[i].lerp(ge().copy(r).multiplyScalar(sg * 0.8).addScaledVector(Y, -0.7), w);
  }

  // uğraşlardan biri jest ise buradan başlatılır; gösterilecek yer: yelken, geçen tekne ya da ufukta bir nokta
  const jestAc = (q) => (ad, el) => { const J = q.jest || (q.jest = { ad: '', u: 0, t: 9, el: 1 }); J.ad = ad; J.u = 0; J.el = el; J.canli = null; if (ad === 'isaret') { J.p = J.p || v(); const L = (C.cev && C.cev.cevre) || [], r = Math.random(), y = r < 0.35 ? nokta('jibMid') || nokta('mainMid') : null; if (y) J.p.copy(y); else if (L.length && r < 0.8) { const c = L[(Math.random() * L.length) | 0]; J.canli = c.p; J.p.copy(c.p); } else J.p.set((Math.random() - 0.5) * 22, 1.0, q.z - 16); } };
  // ayakta bekleyen: eller iki yanda serbest; gözcünün bir eli direkte
  function ayakta(q, k, m) {
    const H = q.H, f = ileri(q.yaw), r = sagi(q.yaw), t = saat + q.sal, ag = Math.sin(t * 0.23) * 0.6 + Math.sin(t * 0.097 + 2) * 0.4, T = ge(q.x, q.y + 1.04, q.z).addScaledVector(f, 0.30); govde(q, k, T, { onde: 0.27, yanl: 0.045 * ag, don: 0.05 * ag });      // ağırlık bir bacaktan öbürüne geçer
    [0, 1].forEach((e) => { const s = e ? 1 : -1; elKoy(H, e, ge().copy(H.p).addScaledVector(r, s * 0.245).addScaledVector(f, 0.065).addScaledVector(Y, -0.015), ge().copy(Y).multiplyScalar(-1).addScaledVector(f, 0.28), ge().copy(f).addScaledVector(r, -s * 0.35)); H.dir[e].copy(f).multiplyScalar(-1).addScaledVector(r, s * 0.45).addScaledVector(Y, -0.2); });
    q.tk = -1; if (m === 'gozcu' && q.ist && q.ist.tut) { const W = q.ist.tut, e = r.dot(ge().copy(W).sub(H.p)) > 0 ? 1 : 0; q.tk = e; elKoy(H, e, ge().copy(W), ge().copy(W).sub(omuz(H, e)).normalize(), Y); H.dir[e].copy(Y).multiplyScalar(-0.8).addScaledVector(r, e ? 0.5 : -0.5); }
  }

  // ---- oturuş: rüzgârüstünde, sırtı kolçakta, ayakları karşı oturağın dibinde ----
  function otur(q, k, s, dt) {
    if (q.ist.dam) return damOtur(q, k, dt); const H = q.H, z = q.ist.oz, sg = q.ist.yan, P = PLAN, s0 = clamp(sOfZ(z / kz), 0.02, 0.98), F = featureAt(s0), b = halfBeam(s0), acik = !P.ic, xo = acik ? Math.min(b * kx - 0.20, F.hw * kx + 0.16) : Math.max(ic + 0.13, F.hw * kx - 0.21), yo = gv(xo, z), xa = acik ? 0.36 : Math.max(0.10, ic - 0.13), t = saat + q.sal, g1 = gur(t, q.i), g2 = gur(t * 0.8 + 31, q.i + 2);
    H.p.set(sg * xo, yo + 0.105, z); H.up.copy(Y).lerp(up, 0.62).addScaledVector(ge(sg, 0, 0), 0.16).normalize(); H.on.set(-sg, 0, -0.42).normalize(); H.gup.copy(Y).lerp(up, 0.80).addScaledVector(ge(-sg * 0.10, 0, 0), 1).normalize(); H.bup.copy(up).lerp(Y, 0.3).normalize(); H.gon.copy(H.on).add(ge(0.10 * g1, 0, -0.25)).normalize();
    [-1, 1].forEach((yn, i) => { const c = ge().crossVectors(Y, H.on).multiplyScalar(-yn), za = z + c.z * 0.15 - 0.02, x = sg * xa + c.x * 0.05; H.ay[i].set(x, gv(x, za) + k.L.bilek, za); H.ayOn[i].copy(H.on).addScaledVector(c, 0.15); H.ayU[i].copy(Y); H.diz[i].copy(H.on).multiplyScalar(0.8).add(ge(0, 0.75, 0)).addScaledVector(c, 0.18); const p = ge().copy(H.p).addScaledVector(H.on, 0.33 + 0.02 * g1).addScaledVector(c, 0.13); p.y += 0.135; H.ust[i] = 1; elKoy(H, i, p, ge().copy(H.on).add(ge(0, -0.35, 0)), ge().copy(c).negate()); H.dir[i].copy(c).multiplyScalar(0.8).add(ge(0, -0.6, 0)).addScaledVector(H.on, -0.4); });
    void s; void g2; void dt;
  }
  function damOtur(q, k, dt) {
    const H = q.H, I = q.ist, f = ileri(I.yaw), r = sagi(I.yaw), t = saat + q.sal, g1 = gur(t, q.i), g2 = gur(t * 0.8 + 31, q.i + 2), h = clamp(I.oy - I.y, 0.12, 0.7); H.p.set(I.ox, I.oy + 0.105, I.oz); H.up.copy(Y).lerp(up, 0.6).addScaledVector(f, -0.10).normalize(); H.on.copy(f); H.gup.copy(Y).lerp(up, 0.85).addScaledVector(f, 0.20 + 0.03 * g1).normalize(); H.gon.copy(f).addScaledVector(r, 0.08 * g2); H.bup.copy(up).lerp(Y, 0.3).normalize();
    [-1, 1].forEach((s, i) => { const u = 0.40 - 0.10 * clamp((h - 0.35) / 0.3, 0, 1) + (i ? 0.02 : -0.02), x = I.ox + f.x * u + r.x * s * 0.14, z = I.oz + f.z * u + r.z * s * 0.14, lim = halfBeam(clamp(sOfZ(z / kz), 0.02, 0.97)) * kx - 0.10, x2 = clamp(x, -lim, lim); H.ay[i].set(x2, gv(x2, z) + k.L.bilek, z); H.ayOn[i].copy(f).addScaledVector(r, s * 0.18); H.ayU[i].copy(Y); H.diz[i].copy(f).multiplyScalar(0.8).add(ge(0, 0.75, 0)).addScaledVector(r, s * 0.16); H.dir[i].copy(r).multiplyScalar(s * 0.8).add(ge(0, -0.6, 0)).addScaledVector(f, -0.4);
      const p = ge().copy(H.p).addScaledVector(f, 0.33).addScaledVector(r, s * 0.13); p.y += 0.135; H.ust[i] = 1; elKoy(H, i, p, ge().copy(f).add(ge(0, -0.35, 0)), ge().copy(r).multiplyScalar(-s)); });
    // rüzgâr yanındaki el tutamakta
    const tk = f.z * r.x > 0 ? 0 : 1, p = ge(I.ox - I.yan * 0.10, I.oy + 0.06, I.oz + 0.30); H.ust[tk] = 0; elKoy(H, tk, p, ge(0, -0.85, 0.5), ge(-I.yan, 0, 0).multiplyScalar(-1)); H.dir[tk].set(I.yan * 0.3, 0.1, 1);
    q.tk = tk; void dt;
  }
  const gur = (t, s) => Math.sin(t * 0.31 + s * 7.1) * 0.6 + Math.sin(t * 0.83 + s * 3.7) * 0.3 + Math.sin(t * 1.9 + s) * 0.1;
  // havuzlukta yer kalmazsa kamara üstünün kenarına oturulur: ayaklar yan güvertede, yüz dışarı ve başa dönük
  const damYer = (j, yan) => { let z = z0 - 0.55 - 0.62 * j; const s = clamp(sOfZ(z / kz), 0.02, 0.97), F = featureAt(s), x = yan * (F.hw * kx - 0.13), y = gv(x, z), a = yan * Math.min((F.hw + 0.06) * kx + 0.12, halfBeam(s) * kx - 0.14); return { x: a, z: z - 0.05, oz: z, ox: x, oy: y, yan, y: gv(a, z), yaw: yan * 1.02, diz: 0, otur: true, dam: true, i: j }; };
  const oturYer = (i, yan) => { if (i > yer.length) return damYer(i - yer.length - 1, yan); const oz = yer[(i - 1) % Math.max(1, yer.length)] || z0 + 0.6, xa = PLAN.ic ? Math.max(0.10, ic - 0.13) : 0.36; return { x: yan * xa, z: oz, oz, yan, y: gv(yan * xa, oz), yaw: Math.atan2(-yan, 0.42), diz: 0, otur: true }; };

  // ---- halatların kıpırtısı ----
  const INCE = { vang: 0.09, balanc: 0.09, cunningham: 0.12, outhaul: 0.12, backstay: 0.10, traveler: 0.07, flokAraba: 0.10, mainP: 0.03, mainS: 0.03 };
  const IZ = Object.keys(BOY);
  function izle(s, dt) {
    if (!sonS) sonS = {}; for (const k of IZ) { const L = s.L[k], a = act[k] || (act[k] = { r: 0, t: 99, y: 0, top: 0, sira: 0, kos: 0 }); if (sonS[k] === undefined || dt <= 0) { sonS[k] = L; continue; } const r = (L - sonS[k]) / dt; sonS[k] = L; if (Math.abs(r) > 6 || (s.devir && (k === 'mainP' || k === 'mainS'))) continue;      // ayar sıfırlaması ya da yükün tramolada öbür ıskotaya geçişi: el işi değil
      a.kos = !isteniyor(s, k) ? 0 : s.kos[k] ? 4.2 : s.emir[k] ? 1.5 : s.tutulan[k] ? 1.2 : 0; a.sira = s.emir[k] ? s.emir[k].sira : 1e9;      // öncelik: koyverilecek halat, oyuncunun emri, süren komut, ekibin kendi ince ayarı
      a.r += (r - a.r) * Math.min(1, dt * 9); a.top = a.top * Math.exp(-dt / 2.2) + Math.abs(r) * dt; if (Math.abs(r) > 0.012 && (a.t < 1.5 || a.top > (INCE[k] || 0.022))) { a.t = 0; a.y = Math.sign(a.r) || Math.sign(r); } else a.t += dt;      // ekibin sürekli ince ayarı için kimse yerinden kalkmaz
      // emir ya da istek: halat daha kıpırdamadan biri başına gider; hazır ol: derste sıradaki halatın başında beklenir
      if (isteniyor(s, k)) { a.t = Math.min(a.t, 0.3); a.y = (s.istekY[k] || 1) * LINE_DEF[k].pull; } else if (s.hazirol && s.hazirol.includes(k)) { a.t = Math.min(a.t, 0.55); if (!a.y) a.y = LINE_DEF[k].pull; } }
  }
  // boşlanınca büyüyen halatlar (ıskotalar) ile çekilince büyüyenler ayrıdır: sonuç hep "elden geçen metre", + alınıyor
  const TERS = { jibP: -1, jibS: -1, balP: -1, balS: -1, mainP: -1, mainS: -1 }, metre = (k) => (act[k] ? act[k].r : 0) * (TERS[k] || 1) * BOY[k] * kz, al = (k) => act[k] && act[k].t < 0.35 ? Math.sign(metre(k)) : 0, sure = (k) => act[k] ? act[k].t : 99;

  function isListesi(s, ruz) {
    const L = [], b = s.bal, ekle = (id, rol, on, I, yap, key) => L.push({ id, rol, on, I, yap, key });
    // ön yelken ve balon ıskotaları: aynı vinç
    for (const sg of [-1, 1]) { const j = sg < 0 ? 'jibP' : 'jibS', bl = sg < 0 ? 'balP' : 'balS', bv = b.hazir && (s.L.balMandar > 0.1 || sure(bl) < 4.5), k = bv && sure(bl) < sure(j) + 0.5 ? bl : j, t = sure(k), kas = act[k] && act[k].y * (TERS[k] || 1) > 0; if (t < (kas ? 4.5 : 2.2)) ekle('vinc' + sg, 'trim', (t < 0.6 ? (kas ? 7 : 6) : 2.5) + act[k].kos, ist.vinc[sg], 'vinc', k); }
    // ana ıskotalar
    { const kP = sure('mainP'), kS = sure('mainS'), k = kP < kS - 0.05 ? 'mainP' : kS < kP - 0.05 ? 'mainS' : ruz < 0 ? 'mainP' : 'mainS', t = Math.min(kP, kS); if (t < 3.2 && !C.anaDumencide()) ekle('ana', 'ana', (t < 0.6 ? 5.5 : 2.2) + act[k].kos, ist.ana[k === 'mainP' ? -1 : 1], 'elel', k); }
    // mandarlar: direkte asılan, kamara üstünde kuyruğu alan
    for (const k of ['halyard', 'balMandar']) { const t = sure(k); if (t > 2.4) continue; const cik = act[k].y > 0; if (n > 2 || !cik) { if (cik) ekle('direk', 'bas', t < 0.6 ? 8 : 3, ist.direk[ruz], 'mandar', k); else if (k === 'halyard') ekle('boyun', 'bas', t < 0.6 ? 8 : 3, ist.boyun[ruz], 'boyun', k); } ekle('piyano', 'piyano', (t < 0.6 ? 7.5 : 2.8) + act[k].kos, ist.piyano, 'vinc', k); }
    { let k = null; for (const q of PIYANO) if (q !== 'halyard' && q !== 'balMandar' && sure(q) < 1.6 && (!k || sure(q) < sure(k) - 0.02 || (sure(q) < sure(k) + 0.02 && act[q].sira < act[k].sira))) k = q; if (k && !L.some((q) => q.id === 'piyano')) ekle('piyano', 'piyano', (sure(k) < 0.6 ? 7 : 2.6) + act[k].kos, ist.piyano, k === 'reef1' || k === 'reef2' ? 'vinc' : 'elel', k); if ((k === 'reef1' || k === 'reef2') && n > 2) ekle('boyun', 'bas', 7.2, ist.boyun[ruz], 'boyun', k); }
    if (sure('furl') < 2.0) ekle('sarma', 'piyano', (sure('furl') < 0.6 ? 6.5 : 2.4) + act.furl.kos, ist.sarma, 'elel', 'furl');
    if (sure('backstay') < 2.0) ekle('kic', 'ana', (sure('backstay') < 0.6 ? 6 : 2) + act.backstay.kos, ist.kic, 'elel', 'backstay');
    if (M.d.spec.araba && sure('traveler') < 2.0) ekle('ana', 'ana', 5.8, ist.ana[ruz], 'elel', 'traveler');
    // başüstü
    const by = b.yan || (s.boom > 0 ? 1 : -1);
    if (b.gec > 0 && b.sim) ekle('gonder', 'bas', 8.5, gonderYeri(), 'gonder'); else if (b.suda || (b.disari > 0.02 && s.L.balMandar < 0.97 && act.balMandar && act.balMandar.y < 0 && sure('balMandar') < 6)) { ekle('topla', 'bas', 8.6, torbaYeri(by), 'topla'); }
    if (sure('preventer') < 2.5) ekle('onleyici', 'bas', 6, onleyiciYeri(s), 'elel', 'preventer');
    if (M.d.phys.flokRay !== 0 && sure('flokAraba') < 1.8) ekle('ray', 'trim', (sure('flokAraba') < 0.6 ? 6.2 : 2.2) + act.flokAraba.kos, rayYeri(s), 'elel', 'flokAraba');
    for (const o of ozel) if (!L.some((q) => q.id === o.id)) ekle(o.id, o.rol, 9, o.I(), o.yap);
    for (const k of L) if (Q.some((q) => q.gorev && q.gorev.id === k.id)) k.on += 0.7;      // başlanan iş yarım bırakılmaz
    L.sort((p, q) => q.on - p.on); return L;
  }
  const torbaP = (y, o = ge()) => { const s = 0.80, x = y * 0.45 * halfBeam(s) * kx, z = zOfS(s) * kz; return o.set(x, gv(x, z), z); };
  const _yt = {}, torbaYeri = (y) => { const W = torbaP(y, v()), x = W.x - y * 0.40, z = W.z + 0.26; const I = _yt.t && _yt.ty === y ? _yt.t : (_yt.ty = y, _yt.t = { W, cek: yerel(x, z, Math.atan2(W.x - x, -(W.z - z)), 2) }); return I; };
  const gonderYeri = () => { const A = nokta('gonA'), B = nokta('gonB'); let x = 0.30, z = zm - 0.95, yaw = 0; if (A && B) { const d = ge().copy(B).sub(A); d.y = 0; d.normalize(); const nx = -d.z * Math.sign(d.x || 1), nz = d.x * Math.sign(d.x || 1) * -1, px = A.x + d.x * 0.95, pz = A.z + d.z * 0.95; x = px - Math.abs(nx) * 0.42 * Math.sign(d.x || 1); z = pz + Math.abs(nz) * 0.46; const bh = halfBeam(clamp(sOfZ(z / kz), 0.02, 0.96)) * kx - 0.35; x = clamp(x, -bh, bh); yaw = Math.atan2(px - x, -(pz - z)); } if (!_yt.g || Math.hypot(_yt.g.cek.x - x, _yt.g.cek.z - z) > 0.55) _yt.g = { cek: yerel(x, z, yaw) }; _yt.g.cek.yaw += clamp(sarA(yaw - _yt.g.cek.yaw), -0.05, 0.05); return _yt.g; };
  // flok arabası: yan güvertede, rayın kıç ucunda diz çökülür; el arabanın halatında
  const rayYeri = (s) => { const y = Math.sign(s.jib) || sonR || 1; if (!_yt.r || _yt.ry !== y) { const z = (RIG.jibCar[2] + 0.66) * kz, x = y * yanX(z), xc = y * RIG.jibCar[0] * kx; _yt.ry = y; _yt.r = { W: v(xc, 0, 0), cek: yerel(x, z, Math.atan2((xc - x) * 0.4, 0.5 * kz), gv(xc, RIG.jibCar[2] * kz) - gv(x, z) > 0.18 ? 0 : 1) }; }      // ray kamara üstündeyse ayakta eğilir
    const W = _yt.r.W; W.z = (RIG.jibCar[2] + 0.50 - 0.84 * s.L.flokAraba) * kz; W.y = gv(W.x, W.z) + 0.09; return _yt.r; };
  const onleyiciYeri = (s) => { const y = s.prevYan || Math.sign(s.boom) || 1, z = zm - 0.35, x = y * yanX(z), W = v(y * (halfBeam(clamp(sOfZ((z - 0.75) / kz), 0.02, 0.97)) - 0.10) * kx, 0, z - 0.75); W.y = (sheerY(sOfZ(W.z / kz)) + 0.05) * ky; if (!_yt.o || _yt.oy !== y) { _yt.oy = y; _yt.o = { W, cek: yerel(x, z, Math.atan2(W.x - x, 0.75), 1) }; } return _yt.o; };

  // ---- iş dağıtımı ----
  function dagit(s, ruz, dt) {
    const L = isListesi(s, ruz), bos = []; for (let i = 1; i < n; i++) bos.push(Q[i]); const R = ROL[Math.min(4, Math.max(2, n))];
    for (const is of L) { let en = null, ec = 9; for (const q of bos) { const r = R[q.i - 1].indexOf(is.rol); let c = r < 0 ? 5 : r; if (q.gorev && q.gorev.id === is.id) c -= 1.6; const H = is.I.cek || is.I; c += 0.16 * Math.hypot(q.x - H.x, q.z - H.z); if (c < ec) { ec = c; en = q; } } if (!en) break; if (is.on < 3.4 && (!en.gorev || en.gorev.id !== is.id)) continue; bos.splice(bos.indexOf(en), 1); ver(en, is, ruz); }
    // boştakiler oturur; hafif havada dengeyi tutmak için ikiye bölünür
    const cr = clamp(s.crew || 0, -1, 1); for (const q of bos) { const h = clamp(cr * 1.7 + (q.i % 2 ? 0.75 : -0.75) * (1 - Math.min(1, Math.abs(cr) * 1.6)), -1, 1); if (Math.abs(h) > 0.25) q.yan = Math.sign(h); q.bekle = q.gorev ? 0 : (q.bekle || 0) + dt; ver(q, gezi.i === q.i ? { id: 'gez', rol: '', on: 0.5, I: ist.gozcu[ruz], yap: 'gozcu', key: null } : null, ruz); }
    // arada biri kalkıp direğin dibine gider, çevreye bakar, döner; iş çıkarsa bırakır
    { const rahat = n > 2 && !L.length && C.cev && !C.cev.ders && C.sallanti < 0.30 && Math.abs(s.phi) < 0.30 && !ozel.length; if (gezi.i < 0) { if (rahat) gezi.t -= dt; if (gezi.t <= 0) { const A = bos.filter((q) => q.vardi && q.ist && q.ist.otur && !(yas.KN.ak && yas.KN.kim.includes(q.i))); if (A.length) { gezi.i = A[(Math.random() * A.length) | 0].i; gezi.sn = 13 + Math.random() * 24; } else gezi.t = 4; } } else { if (Q[gezi.i] && Q[gezi.i].vardi) gezi.sn -= dt; if (gezi.sn <= 0 || !rahat) { gezi.i = -1; gezi.t = 45 + Math.random() * 90; } } }
  }
  const gezi = { i: -1, t: 25 + Math.random() * 40, sn: 0 };
  function ver(q, is, ruz) {
    const once = q.gorev; q.gorev = is; let H;
    if (!is) { H = q.ist && q.ist.otur && q.ist.yan === q.yan && q.ist.i === q.i ? q.ist : Object.assign(oturYer(q.i, q.yan), { i: q.i }); }
    else if (is.yap === 'vinc') {      // yük binince kolu takar, yük kalkana ya da iş bitene kadar kolun başında kalır
      const alir = metre(is.key) > 0.02 || (sonD && isteniyor(sonD, is.key) && sonD.istekY[is.key] > 0), kol = alir && C.yuk(is.key) > 0.34, once2 = q.kolda; q.kolda = kol || (once2 && !alir && sure(is.key) < 1.2) || (once2 && C.yuk(is.key) > 0.20 && alir); H = q.kolda ? is.I.kol : is.I.cek; }
    else H = is.I.cek || is.I;
    if (is && is.I.cek2 && H !== q.ist) {      // biri zaten oradaysa yanına geçer
      const H2 = H === is.I.kol ? is.I.kol2 : is.I.cek2, dolu = (h) => Q.some((p) => p !== q && p.i && p.ist && Math.hypot(p.ist.x - h.x, p.ist.z - h.z) < 0.44); if (q.ist === H2 || (dolu(H) && !dolu(H2))) H = H2;
    }
    if (H !== q.ist) { const eski = q.ist; q.ist = H; const d = Math.hypot(H.x - q.x, H.z - q.z); q.yol = d < 0.05 ? [] : yolBul(q, H, ruz); q.acele = is ? (is.on > 6 ? 1.35 : 1.1) : 0.85; if (eski && eski.otur && !H.otur && q.kur) { q.kalk = q.kalkS = 0.72 + 0.5 * (1 - (sonD ? sonD.moral : 1)) + (is && is.on > 7 ? -0.14 : 0); q.kalkP = (q.kalkP || v()).copy(S[q.i].p); q.kalkF = (q.kalkF || v()).copy(S[q.i].on); } } void once;
  }

  // ---- adım atan ayaklar: basılan ayak güvertede kalır, geride kalınca öne basar ----
  function ayaklar(q, dt, yuru) {
    const H = q.H, sp = S[q.i]; for (let i = 0; i < 2; i++) {
      const F = q.ay[i], D = q.ay[1 - i], h = H.ay[i]; if (F.kur !== true) { F.p.copy(h); F.on.copy(H.ayOn[i]); F.kur = true; }
      if (F.t < 1) { F.t = Math.min(1, F.t + dt / F.sn); if (F.t === 1 && F.yuk > 0.06 && adimlar.length < 8) adimlar.push([F.p.x, F.p.y, F.p.z, yuru ? 1 : 0.5]); if (yuru) { F.b.x = h.x + q.vx * 0.27; F.b.z = h.z + q.vz * 0.27; F.b.y = gv(F.b.x, F.b.z) + (h.y - gv(h.x, h.z)); } else F.b.copy(h); const e = yum(F.t); F.p.lerpVectors(F.a, F.b, e); F.p.y += F.yuk * 4 * F.t * (1 - F.t); F.on.lerpVectors(F.a0, H.ayOn[i], e); }
      else { const d = Math.hypot(F.p.x - h.x, F.p.y - h.y, F.p.z - h.z), es = yuru ? 0.27 : q.ist && (q.ist.otur || q.ist.diz) ? 0.05 : 0.11, dn = F.on.angleTo(H.ayOn[i]) > 0.5; if ((d > es || dn) && (D.t > 0.62 || (q.ist && q.ist.otur && !yuru)) && !(D.t >= 1 && Math.hypot(D.p.x - H.ay[1 - i].x, D.p.z - H.ay[1 - i].z) > d + 0.02)) { F.a.copy(F.p); F.a0.copy(F.on); F.b.copy(h); F.t = 0; F.sn = (clamp(0.27 + 0.22 * d, 0.27, 0.46) + 0.55 * Math.min(0.45, Math.abs(h.y - F.p.y))) / (yuru ? clamp(Math.hypot(q.vx, q.vz) / 1.1, 0.85, 1.35) : 1); F.yuk = 0.045 + 0.05 * Math.min(1, d) + 0.34 * Math.abs(h.y - F.p.y); } }
      sp.ay[i].copy(F.p); sp.ayOn[i].copy(F.on);
    }
  }

  const yas = createYasam({ K, S, up, ge, grup: C.grup, Y, GOV, bakis, omuz, elKoy, nokta, gv, ileri, sagi, sarA, C, dikkat }), YASAR = { otur: 1, nobet: 1, hazir: 1, gozcu: 1 }; let Q0 = null;
  // ---- her kare ----
  const api = {
    yas,
    // dümenci: dümen başındaki duruşu murettebat.js kurar; bakışı, konuşması ve boşta kalan elinin işi burada eklenir. mek: dümeni tutan el (2: iki eli de dolu)
    dumen(o, k, dt, yaw, yan, mek, gizli) { if (!Q0) Q0 = { i: 0, H: o, yaw, x: 0, z: 0, bakT: v(0, 1.6, -3), mod: 'dumen', ist: { yan }, sal: 0, jest: { ad: '', u: 0, t: 9, el: 1 } }; yas.dum.ak = !gizli; if (gizli) { yas.birak(0); Q0.jest.ad = ''; return; } Q0.H = o; Q0.yaw = yaw; Q0.x = o.p.x; Q0.z = o.p.z; Q0.ist.yan = yan; yas.uygula(Q0, k, 'dumen', dt, jestAc(Q0), mek, !!Q0.jest.ad); yas.egBas(o); jest(Q0, k, 'dumen', dt); },
    // denizde görülen bir şey (yunus): boştaki biri eliyle gösterir, ötekiler oraya bakar. p: tekne ekseninde, her kare yenilenen nokta
    goster(p, sn = 3) { const L = Q.filter((q) => q.jest && !q.jest.ad && !q.gorev && Math.abs(sarA(Math.atan2(p.x - q.x, -(p.z - q.z)) - q.yaw)) < 2.1), q = L[(Math.random() * L.length) | 0]; dikkat.t = Math.max(dikkat.t, sn); dikkat.p = p; dikkat.kim = -1; if (q) { const J = q.jest; J.ad = 'isaret'; J.u = 0; J.canli = p; J.p = (J.p || v()).copy(p); J.el = p.x > q.x ? 1 : 0; dikkat.kim = q.i; } },
    adimlar, get isler() { return Q.map((q) => q.gorev ? q.gorev.id : 'otur'); }, get Q() { return Q; }, ist,
    kur,
    // çarpma ya da oturma: herkes sendeler, dizleri kırılır, tutunur
    sars(g) { sarsG = Math.min(1.6, Math.max(sarsG, g)); sarsT = 0; },
    // main.js'den doğrudan iş (halat daha kıpırdamadan yerine geçsin): direk, boyun, piyano, torba, topla, gonder, onleyici, koc. sn saniye sürer
    is(ad, sn = 4) {
      if (!M) return; if (ad === 'direk' && n < 3) ad = 'piyano'; const v0 = ozel.find((q) => q.id === ad); if (v0) { v0.sn = Math.max(v0.sn, sn); return; } const s = sonD, y = s ? s.bal.yan || Math.sign(s.boom) || 1 : 1;
      const T = { direk: ['bas', 'hazir', () => ist.direk[sonR]], boyun: ['bas', 'hazir', () => ist.boyun[sonR]], piyano: ['piyano', 'hazir', () => ist.piyano], torba: ['bas', 'torba', () => torbaYeri(y)], topla: ['bas', 'torba', () => torbaYeri(y)], gonder: ['bas', 'gonder', gonderYeri], onleyici: ['bas', 'hazir', () => onleyiciYeri(sonD)], koc: ['bas', 'koc', () => ist.bas], kicHalat: ['ana', 'hazir', () => ist.kic] }[ad]; for (let i = ozel.length - 1; i >= 0; i--) if (n < 3 || ozel[i].rol === T[0]) ozel.splice(i, 1); ozel.push({ id: ad, sn, rol: T[0], yap: T[1], I: T[2] });      // yeni emir eskisinin yerine geçer
    },
    // ana ıskota: hangi ucu, ne hızla, nereden (dümenci kendi alıyorsa murettebat.js sorar)
    anaIs() { if (!act.mainP) return null; const kP = sure('mainP'), kS = sure('mainS'), k = kP < kS - 0.05 ? 'mainP' : kS < kP - 0.05 ? 'mainS' : sonR < 0 ? 'mainP' : 'mainS'; return { t: Math.min(kP, kS), hiz: metre(k), W: ist.ana[k === 'mainP' ? -1 : 1].W, key: k }; },
    // mürettebat menüsü: kim ne yapıyor
    durum() {
      const R = ROL_AD[Math.min(4, Math.max(2, n))], D = [{ rol: 'Dümenci', is: '' }]; for (let i = 1; i < n; i++) { const q = Q[i], g = q.gorev, h = g && HALAT[g.key]; let is = yas.neYapiyor(i) || 'rüzgârüstünde oturuyor, ağırlığıyla tekneyi dengeliyor';
        if (g) is = !q.vardi ? 'işinin başına gidiyor' : g.id === 'topla' ? 'balonu torbaya topluyor' : g.yap === 'torba' ? 'balon torbasını hazırlıyor' : g.yap === 'gonder' ? 'gönderi tutuyor' : g.yap === 'koc' ? 'başüstünde, demirin ve baş halatının başında' : g.id === 'kicHalat' ? 'kıçta, halatı rıhtıma verecek' : g.yap === 'gozcu' ? 'direğin dibinde, çevreyi gözlüyor' : g.yap === 'hazir' ? 'yerinde, komut bekliyor' : g.yap === 'boyun' ? (g.key === 'halyard' ? 'direkte yelkeni indiriyor' : 'direkte camadan yakasını takıyor') : g.yap === 'mandar' ? `direkte ${h} basıyor` : sure(g.key) > 0.6 ? `${h} tutuyor, yelkeni izliyor` : metre(g.key) < 0 ? `${h} boşluyor` : q.mod === 'kol' ? `${h} vinç koluyla kasıyor` : `${h} elle alıyor`; else if (!q.vardi) is = 'yerine dönüyor';
        D.push({ rol: R[i - 1], is }); } return D;
    },
    // halatın başında biri var mı (varmış, yerleşmiş); kimde: o halata giden ya da başında duran kişinin görevi ('' ise herkesin eli dolu)
    basinda(key) { if (!M || n < 2) return true; const ana = key === 'mainP' || key === 'mainS'; if (ana && C.anaDumencide()) return true; for (let i = 1; i < n; i++) { const q = Q[i]; if (q && q.kur && q.vardi && !(q.kalk > 0) && q.gorev && (q.gorev.key === key || (ana && q.gorev.id === 'ana' && q.gorev.key !== 'traveler'))) return true; } return false; },
    kimde(key) { const ana = key === 'mainP' || key === 'mainS'; if (ana && C.anaDumencide()) return 'Dümenci'; const R = ROL_AD[Math.min(4, Math.max(2, n))]; for (let i = 1; i < n; i++) { const q = Q[i]; if (q && q.gorev && (q.gorev.key === key || (ana && q.gorev.id === 'ana'))) return R[i - 1] || 'Gemici'; } return ''; },
    // o işin başındaki kişi yerine vardı mı
    vardi(id) { if (id === 'direk' && n < 3) id = 'piyano'; return Q.some((q) => q.i && q.gorev && q.gorev.id === id && q.vardi); },
    update(s, dt, t, rg) {
      rig = rg; saat = t; sonD = s; if (rig) { rig.tut = {}; } izle(s, dt); if (sarsG > 0) { sarsT += dt; sarsG *= Math.exp(-dt * 1.3); if (sarsG < 0.01) sarsG = 0; } for (let i = ozel.length - 1; i >= 0; i--) { ozel[i].sn -= dt; if (ozel[i].sn <= 0) ozel.splice(i, 1); }
      const cr = clamp(s.crew || 0, -1, 1);
      // rüzgârüstü yan: biri direk dibinde ya da ıskotanın başında çalışırken yan değişmez, yoksa durmadan karşıya geçer; öbür türlü yeni yan iki saniye sürmeli
      { const yeni = Math.abs(cr) > 0.25 ? Math.sign(cr) : Math.abs(s.boom) > 0.1 ? -Math.sign(s.boom) : sonR; if (yeni === sonR || Q.some((q) => q && q.i && q.gorev && (q.gorev.id === 'direk' || q.gorev.id === 'boyun'))) sonRT = 0; else if ((sonRT += dt) > 1.6 || dt <= 0) { sonR = yeni; sonRT = 0; } }
      yas.kare(dt, t, Q, n, C.cev, s.stuck === true); dagit(s, sonR, dt); for (const k of kollar) k.g.visible = false;
      for (let i = 1; i < n; i++) {
        const q = Q[i], k = K[i], H = q.H, D = S[i]; if (!q.kur) { q.x = q.ist.x; q.z = q.ist.z; q.y = q.ist.y; q.yaw = q.ist.yaw; q.yol = []; q.vardi = true; }
        // yürü
        let yuru = false; const x0 = q.x, z00 = q.z; q.vardi = !q.yol.length;
        if (q.kalk > 0) q.kalk -= dt;
        else if (q.yol.length) {
          let top = 0, px = q.x, pz = q.z; for (const p of q.yol) { top += Math.hypot(p[0] - px, p[1] - pz); px = p[0]; pz = p[1]; }
          // yalpalayan güvertede insan 0,8 m/s, havuzlukta 0,95 m/s yürür; acelesi varsa üçte bir hızlanır, basamakta ve kolçakta yavaşlar
          const hv = havuzda(q.x, q.z), y0 = gv(q.x, q.z), il = q.yol[0], id = Math.hypot(il[0] - q.x, il[1] - q.z) || 1, on = Math.min(0.42, id), dy = Math.max(Math.abs(gv(q.x + (il[0] - q.x) / id * on, q.z + (il[1] - q.z) / id * on) - y0), Math.abs(q.ay[0].p.y - q.ay[1].p.y)), hm = (hv ? 0.95 : 0.80) * q.acele * (1 - 0.58 * smoothstep(0.10, 0.34, dy)) * (0.75 + 0.25 * s.moral) / (1 + 0.6 * C.sallanti + 0.6 * Math.abs(s.phi)); q.hiz += clamp(Math.min(hm, Math.sqrt(2 * 2.4 * top) + 0.08) - q.hiz, -dt * 6, dt * 2.6); let m = q.hiz * dt;
          while (m > 0 && q.yol.length) { const p = q.yol[0], dx = p[0] - q.x, dz = p[1] - q.z, d = Math.hypot(dx, dz); if (d <= m) { q.x = p[0]; q.z = p[1]; m -= d; q.yol.shift(); } else { q.x += dx / d * m; q.z += dz / d * m; m = 0; const hy = Math.atan2(dx, -dz); if (top > 0.45) q.yaw += clamp(sarA(hy - q.yaw), -dt * 5.5, dt * 5.5); else q.yaw += clamp(sarA(q.ist.yaw - q.yaw), -dt * 5, dt * 5); } }
          yuru = top > 0.30; if (!q.yol.length) { q.hiz = 0; q.vardi = true; }
        }
        if (q.vardi) { q.yaw += clamp(sarA(q.ist.yaw - q.yaw), -dt * 5, dt * 5); }
        q.vx = dt > 0 ? (q.x - x0) / dt : 0; q.vz = dt > 0 ? (q.z - z00) / dt : 0; let yh = q.vardi && q.ist && q.ist.diz ? q.ist.y : gv(q.x, q.z);
        if (q.kur && !(q.vardi && q.ist && (q.ist.diz || q.ist.otur))) { const a0 = q.ay[0].p.y - k.L.bilek, a1 = q.ay[1].p.y - k.L.bilek, lo = Math.min(a0, a1), hi = Math.max(a0, a1); if (hi - lo > 0.05 || !q.vardi) yh = Math.min(lo + (hi - lo) * 0.40, lo + 0.30); }      // bir ayak aşağıdayken gövde ona yetişecek kadar alçalır: bacak havada sallanmaz
        q.y = q.kur ? q.y + clamp((yh - q.y) * Math.min(1, dt * 11), -dt * 1.7, dt * 1.4) : yh;
        // duruş
        const is = q.gorev, m = !q.vardi || q.kalk > 0 ? 'yuru' : !is ? 'otur' : is.yap === 'vinc' ? (metre(is.key) < -0.02 ? 'laska' : q.kolda ? 'kol' : sure(is.key) < 0.5 ? 'cek' : 'nobet') : is.yap === 'elel' ? (sure(is.key) < 0.5 ? 'elel' : 'nobet') : is.yap;
        if (m !== q.mod) { q.mod = m; q.gec = true; }
        const hz = is && is.key ? metre(is.key) : 0, yk = is && is.key ? C.yuk(is.key) : 0;
        if (dikkat.t > 0 && i === 1) dikkat.t -= dt; q.modS = q.gec ? 0 : (q.modS || 0) + dt;
        if (m === 'yuru' && q.kalk > 0) kalkis(q, k, dt);
        else if (m === 'yuru') yurur(q, k, dt);
        else if (m === 'otur') otur(q, k, s, dt);
        else if (m === 'kol') { kolCevir(q, k, is.I, hz, yk, dt); bakis(q, ge().copy(is.I.W).addScaledVector(Y, 0.1), dt); }
        else if (m === 'cek' || m === 'elel') { elEl(q, k, is.I.W, hz, yk, dt, is.key, is.yap === 'vinc' ? {} : { d: 0.42 }); bakis(q, is.I.W, dt); }
        else if (m === 'laska') { lasker(q, k, is.I, hz, dt, is.key); const y = nokta(is.key[0] === 'b' ? 'balMid' : 'jibClew'); if (y) y.y += 1.5; bakis(q, y || is.I.W, dt); }
        else if (m === 'nobet') { nobet(q, k, is.I, is.key); const y = nokta(is.key[0] === 'b' ? 'balMid' : is.key.startsWith('main') ? 'clew' : 'jibClew'); if (y) y.y += 2; bakis(q, y || ge(0, 4, zm - 2), dt); }
        else if (m === 'mandar') { mandarBas(q, k, Math.sign(q.ist.x) || 1, hz, yk, dt, is.key); const y = nokta(is.key === 'halyard' ? 'head' : 'balHead') || ge(0, 6, zm); bakis(q, y, dt); }
        else if (m === 'boyun') { boyunduruk(q, k, hz, dt); bakis(q, ge(0, RIG.goose[1] * ky + 0.4, RIG.goose[2] * kz + 0.2), dt); }
        else if (m === 'gonder') { gonderTut(q, k, dt); bakis(q, nokta('gonB') || ge(0, 2, zm - 3), dt); }
        else if (m === 'torba' || m === 'topla') { torba(q, k, is.I.W, m === 'topla', dt); bakis(q, m === 'topla' ? nokta('balMid') || is.I.W : is.I.W, dt); }
        else if (m === 'koc') { kocboynuzu(q, k, dt); bakis(q, nokta('bowCleat') || ge(0, 1, -5), dt); }
        else ayakta(q, k, m);
        // otururken önce öne eğilip kendini bırakır, sonra yaslanır; ayaktakinin nefesi, dizlerde dalgayı karşılayan yaylanma
        if (m === 'otur' && q.modS < 1.1) { const e = Math.sin(Math.PI * clamp(q.modS / 1.1, 0, 1)); H.gup.addScaledVector(H.on, 0.62 * e).normalize(); H.bup.copy(H.gup).lerp(up, 0.6).normalize(); }
        { const nf = Math.sin(saat * 1.45 + q.sal), ivme = clamp((s.dpitch || 0) * (q.z - 0.5) * 0.35 + (s.dphi || 0) * q.x * 0.35, -0.10, 0.10); q.yay = lerp(q.yay || 0, ivme, Math.min(1, dt * 6)); H.gup.addScaledVector(H.gon, 0.006 * nf).normalize(); if (m !== 'otur') H.p.y -= Math.abs(q.yay) * 0.45 + 0.004 * (1 + nf); }
        if (YASAR[m]) yas.uygula(q, k, m, dt, jestAc(q), m === 'otur' ? (q.ist.dam && (C.sallanti > 0.12 || Math.abs(s.phi) > 0.16) ? q.tk : -1) : m === 'gozcu' ? q.tk : m === 'nobet' ? (yk > 0.45 ? 2 : q.i % 2) : -1, !!(q.jest && q.jest.ad)); else yas.sifirla(i); yas.egBas(H);
        jest(q, k, m, dt);
        // bumba geçerken eğil
        { const B = s.boom, zz = q.z - RIG.goose[2] * kz, xb = Math.sin(B) * zz, yb = RIG.goose[1] * ky - 0.12, by = q.y + 1.76, yak = zz > 0.2 && zz < RIG.boomLen * kz * Math.cos(B) + 0.3 ? 1 - smoothstep(0.35, 0.95, Math.abs(xb - q.x)) : 0, e = q.ist && q.ist.otur && q.vardi ? 0 : yak * smoothstep(-0.10, 0.12, by - yb); q.egil += clamp(e - q.egil, -dt * 2, dt * 4); if (q.egil > 0.01) { const d = Math.min(0.42, Math.max(0, by - yb + 0.12)) * q.egil; H.p.y -= d * 0.34; H.gup.addScaledVector(ileri(q.yaw), 0.95 * q.egil).normalize(); H.bup.copy(H.gup).lerp(up, 0.7).normalize(); } }
        if (sarsG > 0.01) { const w = sarsG * Math.sin(Math.min(1, sarsT * 3.2) * 1.5708) * Math.cos(sarsT * 4.5 + q.i); H.p.y -= 0.13 * sarsG * Math.exp(-sarsT * 1.5); H.gup.addScaledVector(ileri(q.yaw), 0.35 * w).addScaledVector(sagi(q.yaw), 0.22 * w * (q.i % 2 ? 1 : -1)).normalize(); }
        // duruş değişince fark yumuşakça erir: el ve gövde sıçramaz
        const A = liste(H), B = liste(D); if (!q.off) q.off = A.map(() => v()); if (q.gec) { q.gec = false; if (q.kur) { A.forEach((a, j) => q.off[j].copy(B[j]).sub(a)); q.offT = 0; q.offS = m === 'otur' ? 0.95 : q.eskiOtur ? 0.22 : m === 'yuru' ? 0.42 : 0.50; } q.eskiOtur = m === 'otur'; }
        q.offT += dt; const w = 1 - yum(q.offT / q.offS); A.forEach((a, j) => { B[j].copy(a); if (w > 0.0005) B[j].addScaledVector(q.off[j], w); }); for (let e = 0; e < 2; e++) D.ust[e] = q.kur ? D.ust[e] + clamp(H.ust[e] - D.ust[e], -dt * 2.6, dt * 2.6) : H.ust[e];
        ayaklar(q, q.kur ? dt : 0, yuru); q.kur = true; k.poz(D); yas.esyaCiz(i, D, k);
      }
      // ağırlık merkezi: herkes yerinde otururken yan pay s.crew ile aynıdır; biri rüzgâraltı vincine ya da başüstüne gidince tekne ona yatar
      { let X = cr, Zf = 0; for (let i = 1; i < n; i++) { const q = Q[i], p = S[i].p, o = oturYer(i, 1), x0 = o.dam ? o.ox : PLAN.ic ? Math.max(ic + 0.13, featureAt(clamp(sOfZ(o.oz / kz), 0.02, 0.98)).hw * kx - 0.21) : hwc + 0.12, w = q.gorev || !q.vardi ? 1 : 0; q.ag = lerp(q.ag === undefined ? w : q.ag, w, Math.min(1, dt * 2.5)); X += lerp(cr, clamp(p.x / Math.max(0.3, x0), -1.3, 1.3), q.ag); Zf += (p.z - o.oz) * q.ag; } s.ekipM = X / n; s.ekipP = 80 * 9.81 * Zf; s.ekipYas = 0; }
    },
  };
  let sonD = null, sonR = 1, sonRT = 0, sarsG = 0, sarsT = 9; void U; return api;
}
