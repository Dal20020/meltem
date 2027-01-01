// Körfezin deniz trafiği: Pire'den adalara hidrofil ve hızlı katamaran, Aegina'ya araba vapuru, Kikladlar'a büyük yolcu gemisi, yük gemileri ve
// Pire açığında demirde bekleyen gemiler. Hatlar gerçek yollardır (hidrofil Tselevinia geçidinden, Spathi ile Skilli arasından geçer).
// Yerleri saate bağlıdır: her sefer kalkış saatinden beri aldığı yoldadır; vardiyada zaman atlansa da trafik yerli yerindedir.
// Biçimler burada tasarlanmıştır; hiçbir şirketin adı, boyası ya da gemisi değildir.
import { THREE, DEG, U, uni, clamp } from './lib.js';
import { sokakMalzeme } from './sokak.js';
import { hidrofil, hizli, arabaVapuru, yolcu, yuk } from './gemibicim.js';
import { HYDRA, AEGINA } from './tarife.js';

const KN = 0.514444;
// boy, en, su çekimi (m), hız (knot), iz: köpük izinin gücü, dalga: açtığı dalganın yüksekliği (m)
export const GEMI = {
  hidrofil: { ad: 'hidrofil', boy: 35, en: 9.8, kn: 33, iz: 0.9, dalga: 0.35 },
  hizli: { ad: 'hızlı katamaran', boy: 42, en: 11, kn: 31, iz: 1.0, dalga: 0.55 },
  araba: { ad: 'araba vapuru', boy: 84, en: 17.6, kn: 15.5, iz: 0.8, dalga: 0.6 },
  yolcu: { ad: 'büyük yolcu gemisi', boy: 160, en: 25, kn: 22, iz: 1.0, dalga: 0.9 },
  yuk: { ad: 'yük gemisi', boy: 178, en: 28, kn: 11.5, iz: 0.55, dalga: 0.6 },
};
const KIKLAD = [[10560, -31650], [10500, -29800], [14500, -22000], [24500, -8000], [44000, 9000]];
const YUKH = [[7200, 34000], [11800, 9000], [13600, -9000], [9000, -26500]];
const HAT = [
  { tip: 'hidrofil', yol: HYDRA, git: [8.0, 9.5, 11.33, 13.0, 14.5, 16.25, 18.0], don: [9.25, 10.83, 12.5, 14.17, 15.75, 17.5, 19.0] }, { tip: 'hizli', yol: HYDRA, git: [10.33, 12.08, 15.25, 17.17], don: [11.75, 13.5, 16.58, 18.5] },
  { tip: 'araba', yol: AEGINA, git: [7.5, 8.75, 9.83, 10.75, 12.0, 13.25, 14.5, 15.75, 17.0, 18.5], don: [8.0, 9.25, 10.25, 11.25, 12.5, 13.75, 15.0, 16.25, 17.5, 19.0] },
  { tip: 'yolcu', yol: KIKLAD, git: [7.42, 10.17, 12.5, 17.0, 17.5], don: [9.5, 13.0, 15.5, 18.2, 21.0] }, { tip: 'yuk', yol: YUKH, git: [9.6, 13.2, 17.4], don: [8.4, 11.4, 15.6] },
];
const DEMIR = [[3900, -26800, 0.4], [6100, -25300, 0.7], [7700, -27200, 0.5], [5000, -23700, 0.6], [2300, -25000, 0.55]];      // Pire açığı demir yeri

// köşeleri yumuşatılmış yol: her köşe bir yayla döner
function yolKur(P, r = 420) {
  const Q = [P[0]]; for (let i = 1; i + 1 < P.length; i++) { const [a, b, c] = [P[i - 1], P[i], P[i + 1]], d1 = Math.hypot(b[0] - a[0], b[1] - a[1]), d2 = Math.hypot(c[0] - b[0], c[1] - b[1]), e = Math.min(r, d1 * 0.42, d2 * 0.42), p = [b[0] + (a[0] - b[0]) / d1 * e, b[1] + (a[1] - b[1]) / d1 * e], q = [b[0] + (c[0] - b[0]) / d2 * e, b[1] + (c[1] - b[1]) / d2 * e]; for (let k = 0; k <= 8; k++) { const t = k / 8, u = 1 - t; Q.push([u * u * p[0] + 2 * u * t * b[0] + t * t * q[0], u * u * p[1] + 2 * u * t * b[1] + t * t * q[1]]); } } Q.push(P[P.length - 1]);
  const S = [0]; for (let i = 1; i < Q.length; i++) S.push(S[i - 1] + Math.hypot(Q[i][0] - Q[i - 1][0], Q[i][1] - Q[i - 1][1])); return { Q, S, boy: S[S.length - 1], at(d, o) { d = clamp(d, 0, this.boy); let a = 0, b = S.length - 1; while (b - a > 1) { const m = (a + b) >> 1; if (S[m] <= d) a = m; else b = m; } const t = (d - S[a]) / Math.max(1e-3, S[b] - S[a]); o[0] = Q[a][0] + (Q[b][0] - Q[a][0]) * t; o[1] = Q[a][1] + (Q[b][1] - Q[a][1]) * t; return o; } };
}

export function initGemiUniforms() { uni('uGmA', Array.from({ length: 8 }, () => new THREE.Vector4(1e6, 1e6, 0, 1))); uni('uGmB', Array.from({ length: 8 }, () => new THREE.Vector4(0, 1, 0, 0))); uni('uGmC', Array.from({ length: 8 }, () => new THREE.Vector4(0, 1, 0, 1))); }

export function createGemiler(G, scene) {
  const mat = sokakMalzeme(true), uOff = mat.uniforms.uOff, geo = G.geo, S = {}, BIC = { hidrofil, hizli, araba: arabaVapuru, yolcu, yuk }, OLC = {}, MAX = 7, grup = new THREE.Group(); scene.add(grup);
  for (const k in BIC) {
    const q = BIC[k](), g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(q.p, 3)); g.setAttribute('aN', new THREE.BufferAttribute(q.n, 3)); g.setAttribute('aC', new THREE.BufferAttribute(q.c, 4));
    const ib = new THREE.InstancedInterleavedBuffer(new Float32Array(MAX * 12), 12); ib.setUsage(THREE.DynamicDrawUsage); g.setAttribute('iA', new THREE.InterleavedBufferAttribute(ib, 4, 0)); g.setAttribute('iB', new THREE.InterleavedBufferAttribute(ib, 4, 4)); g.setAttribute('iC', new THREE.InterleavedBufferAttribute(ib, 4, 8)); g.instanceCount = 0;
    const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.matrixAutoUpdate = m.matrixWorldAutoUpdate = false; m.renderOrder = 411; grup.add(m); S[k] = { g, ib, m, n: 0, ucgen: q.p.length / 9 };
  }
  const ss = (a, b, x) => { const q = clamp((x - a) / (b - a), 0, 1); return q * q * (3 - 2 * q); }, yk = [];
  // Kelvin deseni: izin kenarında dalgalar ilerleyişe 35 derece yana yayılır (boyları 2/3·2πU²/g), ortada enine dalgalar hızla birlikte yürür (boyları 2πU²/g)
  function izKur(i, a, v, boy) { const k = 9.81 * 1.5 / (v * v), C = U.uGmC.value[i]; if (v < 1.2) { C.x = 0; return; } C.set(a, k, a * clamp(1.6 * v / Math.sqrt(9.81 * boy) - 0.1, 0.10, 0.8), 6.2832 / k); }
  const L = [], ofs = new Map(), ozel = [], a = [0, 0], b = [0, 0]; let saat = 10.2, sal = 0;
  // seferin o saatteki yeri: x, z (mutlak), rota, hız. Kalkışta ve varışta ağır yol; rıhtımdan tornistanla ayrılır, açıkta döner
  function yer(h, d, geri, anahtar, hiz = h.v) {
    const T = GEMI[h.tip], D = geri ? h.y.boy - d : d, e = 14 + T.boy * 0.3; h.y.at(D - e, a); h.y.at(D + e, b); let psi = Math.atan2(b[0] - a[0], -(b[1] - a[1])); if (geri) psi += Math.PI; if (h.tip !== 'yuk') { const q = clamp((d - 110) / 230, 0, 1), k = q * q * (3 - 2 * q); psi += Math.PI * (1 - k) * (geri ? 1 : -1); } h.y.at(D, a); const o = ofs.get(anahtar); let x = a[0], z = a[1]; if (o) { x += Math.cos(psi) * o.v; z += Math.sin(psi) * o.v; psi += Math.atan2(o.h, Math.max(3, h.v)); }
    return { x, z, psi: Math.atan2(Math.sin(psi), Math.cos(psi)), v: hiz, tip: h.tip, T, k: anahtar, L: T.boy, en: T.en };
  }
  // seferler: kalkıştan önce ve varıştan sonra birkaç dakika rıhtımda durur, limanda ağır yolla girer çıkar. Süre verilmişse hız ona göredir
  const SEF = [], RIHTIM = 280, YAVAS = 700, VY = 4.6, HZ = 70, T1 = (yv) => (yv ? yv / VY + HZ / 2 : 0), agir = (t) => (t < HZ ? VY * t * t / (2 * HZ) : VY * (t - HZ / 2));      // HZ: rıhtımdan kalkıp ağır yola çıkma süresi (sn)
  function hatKur(LISTE) {
    M.HAT = LISTE; SEF.length = 0; ofs.clear(); LISTE.forEach((h, i) => { h.y = h.y || yolKur(h.yol); h.v = GEMI[h.tip].kn * KN; const gecer = h.tip === 'yuk', yv = gecer ? 0 : Math.min(YAVAS, h.y.boy * 0.2);
      const ek = (K, geri) => (K || []).forEach((q) => { const k0 = Array.isArray(q) ? q[0] : q, sn = Array.isArray(q) && q[2] ? q[2] * 60 : 0, v = sn ? clamp((h.y.boy - 2 * yv) / Math.max(60, sn - 2 * T1(yv)), 4, 20) : h.v; SEF.push({ h, k0, geri, v, yv, gecer, gun: Array.isArray(q) ? q[1] : '', sure: (h.y.boy - 2 * yv) / v + 2 * T1(yv), k: i * 1000 + geri * 500 + Math.round(k0 * 20) }); }); ek(h.git, 0); ek(h.don, 1); });
  }
  const sabit = [];      // sınama: verilen yerden düz giden gemiler
  let gun = -1, hizliYok = false, hicYok = false;
  const M = {
    liste: L, grup, S, HAT, SEF, ozelKoy(q) { sabit.length = 0; sabit.push(...q); },
    // canlı kip: yayımlanmış tarife ve o günün seferleri; bogaz: fırtınada bağlanan gemiler (hızlılar 7, hepsi 9 boforda)
    tarife(T, g) { hatKur(T ? T.hat : HAT); gun = T ? g : -1; }, bagla(h, b) { hizliYok = h; hicYok = b; },
    // sıradaki kalkışlar (n tane): { saat, ad, tip, geri }
    siradaki(t, n = 5) { const o = []; for (const f of SEF) { if (f.gecer || !f.h.ad || (gun >= 0 && f.gun && !f.gun.includes(String(gun)))) continue; if (f.k0 > t) o.push({ saat: f.k0, ad: f.h.ad, tip: f.h.tip, geri: f.geri, sure: f.sure / 60 }); } return o.sort((p, q) => p.saat - q.saat).slice(0, n); },
    // geçitte karşılaşma: verilen yönde bir hidrofil, sn saniye sonra yol üstünde en yakın noktada olacak biçimde yola çıkar
    cagir(tip, sn, geri) { const h = HAT.find((q) => q.tip === tip); ozel.length = 0; const [px, pz] = G.abs(); let en = 1e18, dE = 0; for (let d = 0; d < h.y.boy; d += 60) { h.y.at(d, a); const q = Math.hypot(a[0] - px, a[1] - pz); if (q < en) { en = q; dE = d; } } const dd = geri ? h.y.boy - dE : dE; ozel.push({ h, geri, t0: saat - (dd - h.v * sn) / h.v / 3600, k: 'ozel' + Math.round(saat * 100) }); },
    // saat: yerel saat (h). ben: oyuncu { x, z, psi, v } mutlak. dt: benzetim adımı (kaçınma için)
    guncelle(t, ben, dt) {
      saat = t; L.length = 0; for (const f of SEF) {
        let dk = (t - f.k0) * 3600, g = gun; if (dk < -43200) { dk += 86400; g = (gun + 6) % 7; } const rih = f.gecer ? 0 : RIHTIM; if (dk < -rih || dk > f.sure + rih || (gun >= 0 && f.gun && !f.gun.includes(String(g)))) continue; if (dk < 60 && (hicYok || (hizliYok && f.h.tip !== 'araba' && f.h.tip !== 'yolcu' && !f.gecer))) continue;
        const t1 = T1(f.yv); let d, v; if (dk <= 0) { d = 1; v = 0; } else if (dk < t1) { d = agir(dk); v = VY * Math.min(1, dk / HZ); } else if (dk < f.sure - t1) { d = f.yv + f.v * (dk - t1); v = f.v; } else if (dk < f.sure) { d = f.h.y.boy - agir(f.sure - dk); v = VY * Math.min(1, (f.sure - dk) / HZ); } else { d = f.h.y.boy - 1; v = 0; }
        const q = yer(f.h, clamp(d, 1, f.h.y.boy - 1), f.geri, f.k, v); if (!v && L.some((p) => !p.v && Math.hypot(p.x - q.x, p.z - q.z) < 60)) continue; L.push(q);
      }
      for (const g of sabit) { g.x += Math.sin(g.psi) * g.v * (dt || 0); g.z -= Math.cos(g.psi) * g.v * (dt || 0); L.push({ ...g, T: GEMI[g.tip], k: 'sabit', L: GEMI[g.tip].boy, en: GEMI[g.tip].en }); }
      for (const q of ozel) { const d = (t - q.t0) * 3600 * q.h.v; if (d > 0 && d < q.h.y.boy) L.push(yer(q.h, d, q.geri, q.k)); }
      DEMIR.forEach(([x, z, f], i) => { const y = GEMI.yuk; L.push({ x, z, psi: (G.set.windDir + 14 * Math.sin(t * 5 + i * 2)) * DEG, v: 0, tip: 'yuk', T: y, k: 'demir' + i, L: y.boy, en: y.en, demir: 1, ton: f }); });
      // gemi de kaçınır: oyuncuya 90 saniyede çok yakın geçecekse yanından dolanır (açık suda)
      if (ben && dt > 0) for (const g of L) {
        if (g.demir) continue; let o = ofs.get(g.k); const dx = ben.x - g.x, dz = ben.z - g.z, uz = Math.hypot(dx, dz), S1 = Math.sin(g.psi), C1 = Math.cos(g.psi), on = dx * S1 - dz * C1, yan = dx * C1 + dz * S1; let hed = 0;
        if (uz < 2600 && on > -60) { const vb = [Math.sin(ben.psi) * ben.v, -Math.cos(ben.psi) * ben.v], rx = vb[0] - S1 * g.v, rz = vb[1] + C1 * g.v, tt = clamp(-(dx * rx + dz * rz) / (rx * rx + rz * rz + 1e-3), 0, 120), mx = dx + rx * tt, mz = dz + rz * tt, cpa = Math.hypot(mx, mz), gv = 70 + g.L * 0.9; if (cpa < gv && tt > 0) { const y = mx * C1 + mz * S1, yon = Math.abs(y) < 6 ? (yan > 0 ? -1 : 1) : -Math.sign(y); hed = yon * (gv + 25 - Math.abs(y)) + (o ? o.v : 0); if (geo.tehlike(g.x + C1 * hed, g.z + S1 * hed) < 70 || geo.tehlike(g.x + S1 * 500 + C1 * hed, g.z - C1 * 500 + S1 * hed) < 70) hed = o ? o.v : 0; } else hed = o && uz < 500 ? o.v : 0; }
        if (!o) { if (!hed) continue; ofs.set(g.k, o = { v: 0, h: 0 }); } const vh = clamp((hed - o.v) * 0.12, -g.v * 0.16, g.v * 0.16); o.h += clamp(vh - o.h, -0.5 * dt, 0.5 * dt); o.v += o.h * dt;
      }
      return L;
    },
    // çizim: org görüntü başlangıcı, cam kamera; en yakın dördün izi su gölgelendiricisine gider
    ciz(org, cam, night, dt) {
      sal += dt; for (const k in S) S[k].n = 0; const kx = cam.position.x + org.x, kz = cam.position.z + org.z; for (const g of L) g.uz = Math.hypot(g.x - kx, g.z - kz); L.sort((p, q) => p.uz - q.uz);
      for (const g of L) {
        if (g.uz > 16000) continue; const q = S[g.tip]; if (q.n >= MAX) continue; const A = q.ib.array, o = q.n++ * 12, hiz = g.v > 9 ? 1 : 0, y = g.tip === 'hidrofil' ? (hiz ? 0.12 * Math.sin(sal * 1.7) : -1.5) : 0.10 * Math.sin(sal * 0.7 + g.x);
        A[o] = g.x - org.x; A[o + 1] = y; A[o + 2] = g.z - org.z; A[o + 3] = Math.PI - g.psi; A[o + 4] = A[o + 5] = A[o + 6] = 0.8; A[o + 7] = OLC[g.tip] || 1; A[o + 8] = A[o + 9] = A[o + 10] = 0.5; A[o + 11] = 1;
      }
      for (const k in S) { const q = S[k]; q.g.instanceCount = q.n; q.m.visible = q.n > 0; q.ib.clearUpdateRanges(); q.ib.addUpdateRange(0, Math.max(1, q.n) * 12); q.ib.needsUpdate = true; } uOff.value.set(0, 0, 0);
      const uA = U.uGmA.value, uB = U.uGmB.value; let n = 0; for (const g of L) { if (n >= 4) break; if (g.v < 1 || g.uz > 9000) continue; uA[n].set(g.x - org.x, g.z - org.z, Math.sin(g.psi), -Math.cos(g.psi)); uB[n].set(g.L, g.tip === 'hidrofil' && g.v > 9 ? -g.en : g.en, g.v, g.T.iz); izKur(n, g.T.dalga * 0.85 * Math.min(1, Math.pow(g.v / (GEMI[g.tip].kn * KN), 2)), g.v, g.L); n++; } for (; n < 4; n++) uB[n].w = U.uGmC.value[n].x = 0;
      // denizdeki öteki yelkenliler: en yakın dördü de kendi izini bırakır
      const F = G.world && G.world.ai ? G.world.ai : []; yk.length = 0; for (const q of F) { q._u = Math.hypot(q.x - cam.position.x, q.z - cam.position.z); if (q._u < 420) yk.push(q); } yk.sort((p, q) => p._u - q._u);
      for (let i = 0; i < 4; i++) { const q = yk[i], m = i + 4; if (!q || q.sp < 0.8) { uB[m].w = U.uGmC.value[m].x = 0; continue; } const Lb = 7.6 * q.k, fr = q.sp / Math.sqrt(9.81 * Lb); uA[m].set(q.x, q.z, Math.sin(q.psi), -Math.cos(q.psi)); uB[m].set(Lb, Lb * 0.33, q.sp, 0.34); izKur(m, 0.016 * Lb * Math.min(1.6, Math.pow(fr / 0.33, 2)), q.sp, Lb); }
    },
    // su yüzeyinin gemi ve tekne izleriyle yükselmesi (görüntü ekseninde): fizik, öteki tekneler ve parçacıklar aynı dalgayı görür (GLSL eşi: gemiDalga)
    su(x, z) {
      let h = 0; const uA = U.uGmA.value, uB = U.uGmB.value, uC = U.uGmC.value;
      for (let i = 0; i < 8; i++) { const C = uC[i]; if (C.x <= 0) continue; const A = uA[i], B = uB[i], dx = x - A.x, dz = z - A.y, g = B.x * 0.45 - (dx * A.z + dz * A.w), lc = C.w; if (g < 0.1 * lc || g > 1700) continue; const y = Math.abs(dz * A.z - dx * A.w), kw = lc * (0.30 + 0.24 * Math.cbrt(g / lc)), ko = y - 0.3536 * g; if (ko > 2.6 * kw) continue;
        const lt = 1.5 * lc, kt = C.y / 1.5; h += C.x * Math.exp(-(ko / kw) * (ko / kw)) * ss(0.1, 1.2, g / lc) * Math.pow(1 + g / (2 * lc), -0.3333) * Math.exp(-g / (230 * B.z)) * Math.cos(C.y * (0.5774 * y - 0.8165 * g));
        const q = y / (0.27 * g + 0.5 * Math.abs(B.y) + 2); h += C.z * ss(0.1, 0.8, g / lt) * Math.pow(1 + g / lt, -0.5) * Math.exp(-1.6 * q * q - g / (110 * B.z)) * Math.cos(0.6 - kt * g); }
      return h;
    },
    // geçen geminin dalgası: Kelvin kolunun üstündeysek kaç metre dalga ve hangi yönden. yoksa 0
    dalga(x, z) { let h = 0, y = 0; for (const g of L) { if (g.v < 4) continue; const dx = x - g.x, dz = z - g.z, S1 = Math.sin(g.psi), C1 = Math.cos(g.psi), geride = -(dx * S1 - dz * C1), yan = dx * C1 + dz * S1; if (geride < 20 || geride > 1500) continue; const o = Math.abs(yan) / (geride + 20), k = Math.exp(-Math.pow((o - 0.33) / 0.075, 2)) * Math.pow(60 / (geride + 60), 0.5) * g.T.dalga * 1.5; if (k > h) { h = k; y = g.psi + Math.sign(yan) * 1.2; } } return h > 0.03 ? { h, yon: y } : null; },
    // çarpışma için: yakındaki gemiler görüntü ekseninde
    yakin(x, z, R) { const o = []; for (const g of L) if (Math.hypot(g.x - x, g.z - z) < R + g.L / 2) o.push(g); return o; },
  };
  hatKur(HAT); return M;
}
export const GEMI_GLSL = /* glsl */`
uniform vec4 uGmA[8], uGmB[8], uGmC[8];
// gemi ve tekne izlerinin dalgası: x yükseklik, yz eğim. sp: ızgara aralığı (çözülemeyen dalga sönsün; pikselde 0)
vec3 gemiDalga(vec2 p, float sp) {
  vec3 r = vec3(0.0);
  for (int i = 0; i < 8; i++) {
    vec4 C = uGmC[i]; if (C.x <= 0.0) continue; vec4 A = uGmA[i], B = uGmB[i]; vec2 d = p - A.xy; float g = B.x * 0.45 - dot(d, A.zw), lc = C.w; if (g < 0.1 * lc || g > 1700.0) continue;
    float yan = dot(d, vec2(-A.w, A.z)), y = abs(yan), kw = lc * (0.30 + 0.24 * pow(g / lc, 0.3333)), ko = y - 0.3536 * g; if (ko > 2.6 * kw) continue;
    float lt = 1.5 * lc, kt = C.y / 1.5, s1 = 1.0 - smoothstep(0.22, 0.45, sp / lc), e1 = C.x * s1 * exp(-(ko / kw) * (ko / kw)) * smoothstep(0.1, 1.2, g / lc) * pow(1.0 + g / (2.0 * lc), -0.3333) * exp(-g / (230.0 * B.z)), f1 = C.y * (0.5774 * y - 0.8165 * g);
    float q = y / (0.27 * g + 0.5 * abs(B.y) + 2.0), e2 = C.z * s1 * smoothstep(0.1, 0.8, g / lt) * inversesqrt(1.0 + g / lt) * exp(-1.6 * q * q - g / (110.0 * B.z)), f2 = 0.6 - kt * g;
    float dO = -e1 * sin(f1) * 0.8165 * C.y - e2 * sin(f2) * kt, dY = -e1 * sin(f1) * 0.5774 * C.y * sign(yan); r += vec3(e1 * cos(f1) + e2 * cos(f2), A.zw * dO + vec2(-A.w, A.z) * dY);
  }
  return r;
}
// geçen gemilerin izi: pervane suyu (orta şerit), yana açılan kollar. x: köpük, yz: yüzey eğimine katkı
vec3 gemiIzi(vec2 p, float gur) {
  vec3 o = vec3(0.0);
  for (int i = 0; i < 8; i++) {
    vec4 A = uGmA[i], B = uGmB[i]; if (B.w <= 0.0) continue; float ucan = step(B.y, 0.0), en = abs(B.y), L = B.x; vec2 d = p - A.xy; float on = dot(d, A.zw), yan = dot(d, vec2(-A.w, A.z)), ge = -on - L * 0.42; if (ge < -L * 1.1 || ge > 1700.0 || abs(yan) > 0.42 * max(ge, 0.0) + en * 3.0) continue;
    float g0 = max(ge, 0.0), w = en * (0.42 + 0.0042 * g0), y = abs(yan), hiz = smoothstep(3.0, 9.0, B.z), or = exp(-pow(yan / w, 2.0)) * smoothstep(-6.0, 12.0, ge) * exp(-g0 / (26.0 * B.z));
    // bordayı yalayan köpük ve baş dalgası: bodoslamadan iki yana açılıp devrilir, kıça doğru incelir (kanat üstündeki hidrofilde yoktur)
    float t = clamp(on / L + 0.5, 0.0, 1.0), yr = en * 0.5 * (t < 0.58 ? 1.0 : pow(max(cos((t - 0.58) / 0.42 * 1.5708), 0.0), 0.95)), dis = y - yr, bd = L * 0.5 - on, icin = step(-L * 0.5, on) * smoothstep(-0.01 * L, 0.01 * L, bd), kv = bd * (0.10 + 0.006 * B.z), kg = 0.5 + 0.055 * bd;
    float bor = exp(-max(dis - 0.25, 0.0) / (0.9 + 0.022 * bd)) * mix(0.74, 1.12, smoothstep(0.55, 0.95, t)) * icin, bas = exp(-pow((dis - kv) / kg, 2.0)) * smoothstep(0.0, 0.02 * L, bd) * exp(-bd / (0.34 * L)) * (0.85 + 0.8 * gur), ic = smoothstep(kv + kg, kv * 0.4, dis) * step(0.0, dis) * exp(-bd / (0.22 * L)) * 0.55 * icin;
    float yg = max(ge + L * 0.85, 0.0), ko = y - 0.335 * yg, kw = 3.0 + 0.030 * yg, kol = exp(-pow(ko / kw, 2.0)) * smoothstep(4.0, 30.0, yg) * exp(-yg / (15.0 * B.z)); float sirt = uGmC[i].x > 0.0 ? smoothstep(0.55, 0.95, cos(uGmC[i].y * (0.5774 * y - 0.8165 * (B.x * 0.45 - on)))) * smoothstep(0.05, 0.16, uGmC[i].x * uGmC[i].y * pow(1.0 + yg / (2.0 * uGmC[i].w), -0.3333)) : 0.0;
    o.x = max(o.x, B.w * clamp(max(or * (0.90 + 0.50 * gur), max(max(bor * (0.78 + 0.50 * gur), max(bas, ic * (0.4 + gur))) * hiz * (1.0 - ucan), kol * sirt * (0.4 + 0.6 * gur) * 0.9)), 0.0, 1.0));
  }
  return o;
}`;
