// Haritanın 55 m'lik ızgarasına sığmayan gerçek tehlikeler: adacıklar, kayalar, resifler ve sığlıklar.
//
// Konum kaynakları: NGA Pub. 132 (Sailing Directions, Doğu Akdeniz), sea-seek.com, sailingissues.com, sailgreeceguide.com ve
// Yunanca Vikipedi'nin Attika ada ve adacık listesi (koordinatlar). Kaynağın konum verdiği yer 'yer' ile, bir grubun içindeki tek tek
// kayalar grubun konumuna göre 'of' (doğu, kuzey; metre) ile yazılıdır: grup gerçektir, içindeki her taşın tam yeri tahmindir.
// Yükseklik ve derinlik kaynakta varsa odur (Petrokaravo 15 m, Stavros sığlığı 0,6 m, Tselevinia geçidi 1 m'den az); ötekiler tahmindir.
//
// Her tehlike bir elips çekirdekten kurulur; kıyısı ve sırtı gürültüyle girinti çıkıntı kazanır. Aynı biçim iki dilde yazılıdır (GLSL ve JS):
// göz, omurga, kıyı köpüğü ve harita aynı kayayı görür.
import { clamp } from './lib.js';
import { PARCA, HAVUZ, mendirekUz } from './mendirek.js';

const D = (d, m, s = 0) => d + m / 60 + s / 3600;
// tür: 'ada' (adacık), 'kaya' (su üstünde), 'yalı' (su yüzünde, dalgada kapanıp açılan), 'batık' (su altında kaya), 'sığ' (sığlık)
// [tür, doğu m, kuzey m, yarı boy, yarı en, uzun eksenin yönü °, tepe m (su altıysa −)]
export const GRUPLAR = [
  { ad: 'Nisida', soz: 'adacık, çevresi kayalık', yer: [D(37, 46, 31), D(23, 33, 5)], not: 'Aegina\'nın kuzeyinde, kıyıdan 0,2 mil; çevresi kayalık', sapel: 1, uye: [
    ['ada', 0, 0, 78, 44, 80, 4.6], ['kaya', 96, 26, 11, 7, 40, 1.3], ['yalı', 118, -8, 12, 8, 70, -0.1], ['batık', -112, 14, 16, 10, 95, -1.1], ['yalı', -92, -34, 9, 7, 20, 0.2], ['batık', 20, 74, 15, 9, 75, -1.6], ['batık', 40, -72, 13, 9, 60, -1.3]] },
  { ad: 'Tourlos kayası', soz: 'tek kaya', yer: [D(37, 45, 16.3), D(23, 33, 27.4)], not: 'Aegina\'nın doğu kıyısı önünde tek kaya', uye: [['ada', 0, 0, 46, 31, 25, 11], ['yalı', 58, 30, 9, 6, 30, 0.1], ['batık', 34, -58, 12, 8, 60, -1.4]] },
  { ad: 'Tourlos burnu', soz: 'beş adacık, 250 metre açığında taşlık', yer: [D(37, 45, 48.6), D(23, 33, 54.6)], not: 'Beş küçük adacık; burnun 250 m açığında iki sığ ve taşlık alan. Geniş dön.', uye: [
    ['kaya', 78, 42, 17, 11, 20, 3.4], ['kaya', 112, 118, 14, 10, 350, 2.6], ['kaya', 88, 204, 19, 12, 10, 4.2], ['kaya', 138, 262, 12, 8, 40, 2.0], ['kaya', 164, 168, 10, 7, 80, 1.5],
    ['sığ', 268, 84, 46, 27, 15, -2.3], ['yalı', 262, 98, 10, 7, 60, 0.1], ['batık', 284, 58, 12, 8, 120, -0.9], ['sığ', 232, 384, 42, 26, 345, -1.9], ['batık', 240, 396, 11, 8, 30, -0.6], ['batık', 214, 362, 10, 7, 80, -1.2]] },
  { ad: 'Petrokaravo', soz: 'kayalık grup', yer: [D(37, 36, 48.7), D(23, 28, 38.8)], uzak: 1, not: 'Kayalık grubun en büyüğü, 15 m; fener Fl(2) 9s 22m 7M. Yaklaşma.', uye: [
    ['ada', 0, 0, 86, 47, 62, 15], ['kaya', -92, -66, 26, 16, 55, 5.5], ['kaya', 98, 62, 22, 14, 70, 4.2], ['kaya', 60, -58, 12, 8, 20, 1.8], ['yalı', 134, 20, 12, 8, 95, 0.1], ['batık', 128, 98, 15, 10, 45, -1.2], ['batık', -30, 92, 16, 10, 85, -1.5]] },
  { ad: 'Triton', soz: 'kayalık', yer: [D(37, 36, 44.9), D(23, 28, 29.3)], uzak: 1, not: 'Petrokaravo grubunun batıdaki adacığı', uye: [['ada', 0, 0, 44, 27, 50, 8], ['kaya', -50, -38, 13, 8, 40, 2.4], ['yalı', 62, 30, 11, 7, 80, 0], ['batık', -84, -8, 16, 10, 100, -1.0]] },
  { ad: 'Platia', soz: 'alçak adacık, çevresi taşlık', yer: [D(37, 34, 34.5), D(23, 30, 26.3)], not: 'Alçak adacık, 7 m; çevresi kirli dip', uye: [
    ['yalı', 128, 60, 13, 9, 60, 0.1], ['batık', 152, 10, 18, 11, 90, -1.0], ['batık', -128, 30, 17, 11, 20, -1.3], ['yalı', -104, -78, 11, 8, 130, 0.0], ['kaya', 40, 118, 10, 7, 80, 1.1], ['batık', 10, -132, 18, 12, 85, -1.5], ['batık', 96, 128, 14, 9, 45, -1.8]] },
  { ad: 'Skyllaion geçidi', soz: 'resif, bir metreden az su, geçilmez', yer: [D(37, 26, 7), D(23, 31, 30)], xz: [2217, 23810], not: 'Skyllaion Burnu ile Spathi arası resif: 1 m\'den az su. Geçilmez.', uye: [['sığ', 0, 0, 78, 26, 112, -0.8], ['batık', -26, 12, 9, 6, 60, -0.4], ['yalı', 22, -8, 8, 5, 110, 0.1]] },
  { ad: 'Gali', soz: 'adacık', yer: [D(37, 25, 59.8), D(23, 31, 12.6)], not: 'Spathi\'nin batısındaki adacık; demir yeri', uye: [['ada', 0, 0, 56, 33, 70, 9], ['yalı', 66, 22, 10, 6, 70, 0.1]] },
  { ad: 'Skilli resifi', soz: 'resif', yer: [D(37, 26, 34), D(23, 32, 53)], xz: [4178, 22990], not: 'Skilli\'nin doğu yanında resif; güneybatı koyunda taşlar', uye: [
    ['yalı', 46, 6, 12, 8, 100, 0.1], ['batık', 84, -22, 18, 11, 110, -0.8], ['batık', 66, 44, 15, 10, 60, -1.4], ['kaya', 28, -46, 9, 6, 80, 1.2], ['batık', 118, -4, 16, 10, 95, -1.9]] },
  { ad: 'Skilli koyu taşları', soz: 'su altında taşlar', yer: [D(37, 26, 19), D(23, 32, 24)], xz: [3650, 23470], not: 'Güneybatı koyunda resif', uye: [['batık', 0, 0, 16, 10, 20, -0.9], ['yalı', 52, 18, 9, 6, 60, 0.0]] },
  { ad: 'Hydra liman ağzı', soz: 'mendirek önünde taşlar', yer: [D(37, 21, 11), D(23, 27, 53)], xz: [-3110, 33168], not: 'Mendirek önünde ve ağzın iki yanında taşlar', uye: [
    ['kaya', -94, 118, 13, 8, 60, 1.6], ['yalı', -62, 104, 9, 6, 70, 0.1], ['batık', -140, 104, 13, 9, 50, -1.0], ['kaya', 128, 214, 12, 8, 110, 1.9], ['batık', 104, 236, 12, 8, 80, -0.9]] },
  { ad: 'Kivotos', soz: 'alçak adacık ve taşlar', yer: [D(37, 19, 49.7), D(23, 24, 25.6)], not: 'Molos koyunun önünde alçak adacık', uye: [['ada', 0, 0, 62, 34, 60, 4.8], ['kaya', -112, -72, 27, 16, 55, 2.8], ['batık', 78, 24, 14, 9, 60, -1.0], ['yalı', -62, -36, 10, 7, 60, 0.1], ['batık', 40, -60, 13, 9, 30, -1.4]] },
  { ad: 'Palamidas adacığı', soz: 'alçak adacık', yer: [D(37, 20, 8.9), D(23, 25, 34.8)], not: 'Hydra kıyısından 400 m açıkta', uye: [['ada', 0, 0, 48, 28, 65, 5.2], ['yalı', 60, 22, 9, 6, 60, 0.1], ['batık', -64, -14, 13, 9, 80, -1.2]] },
  { ad: 'Stavros sığlığı', soz: 'üstünde yarım metre su', yer: [D(37, 14, 28.8), D(23, 26, 25)], not: 'Stavronisi\'nin 0,8 mil güney-güneybatısında, üstünde 0,6 m su', uye: [['batık', 0, 0, 32, 20, 35, -0.6], ['sığ', 14, -16, 70, 44, 35, -3.2]] },
  { ad: 'Metopi sığlıkları', soz: 'adanın çevresi sığ', yer: [D(37, 43, 26), D(23, 22, 57.7)], not: 'Adanın çevresi kayalık sığlık; geçit 0,4 mil, en az 8,5 m', xz: [-10360, -8210], uye: [
    ['sığ', 630, 168, 52, 28, 100, -1.6], ['yalı', 598, 176, 10, 7, 90, 0.1], ['sığ', -632, -330, 48, 27, 60, -1.4], ['batık', 210, 420, 20, 12, 80, -1.2], ['batık', -60, -330, 22, 13, 70, -1.7]] },
  { ad: 'Kasidis', soz: 'tek kaya', yer: [D(37, 47, 38.5), D(23, 46, 7.7)], not: 'Vouliagmeni\'nin 700 m güneyinde kaya', uye: [['ada', 0, 0, 47, 29, 40, 5.0], ['yalı', 58, -20, 10, 7, 40, 0.1]] },
];
const EGIM = { ada: 0.62, kaya: 0.75, 'yalı': 0.70, 'batık': 0.55, 'sığ': 0.16 };

// GLSL. Doku okunmaz (yalnız tamsayı karma gürültüsü). uKyA: x, z, yarı boy, yarı en · uKyB: eksen x, eksen z, tepe, yamaç
export const KAYA_MAX = 36;
export const KAYA_GLSL = /* glsl */`
uniform vec4 uKyA[${KAYA_MAX}], uKyB[${KAYA_MAX}]; uniform int uKyN;
void kayalar(vec2 P, float T, inout vec2 r) {
  for (int i = 0; i < uKyN; i++) {
    vec4 A = uKyA[i], B = uKyB[i]; vec2 d = P - A.xy; float R = A.z * 1.3 + 78.0; if (abs(d.x) > R || abs(d.y) > R) continue;
    if (B.w < -1.5) { float k = 1.0 - smoothstep(A.z * 0.70, A.z, length(d)); if (r.y > 3.0) r.x = mix(r.x, max(r.x, -(A.w + 1.1 * rGrad(P / 41.0, 72u))), k * smoothstep(3.0, 9.0, r.y)); continue; }      // taranmış liman havuzu
    if (B.w < 0.0) {      // mendirek: düz üst, yuvarlak uç; taş dökme yanında kaya yamacı
      vec2 m = vec2(dot(d, B.xy), dot(d, vec2(-B.y, B.x))); float md = length(vec2(max(abs(m.x) - A.z, 0.0), m.y)) - A.w, s = B.w < -1.1 ? 1.0 : B.w > -0.9 ? -1.0 : 0.0, nk = T < 2.5 ? rGrad(P / 4.3, 73u) : 0.0, ek = abs(s) * 4.8 * smoothstep(-1.5, 1.5, m.y * s) * (1.0 + 0.45 * nk), sm = md - ek, dn = -sm, w = max(1.3 * T, 0.7);
      float h1 = md < 0.0 ? B.z : max((B.z + 0.35) * dn / max(ek, 0.1) + nk * 0.9, 0.3), hm = dn >= 0.0 ? min(h1, dn < w ? 0.9 * dn / w + max(0.0, B.z - 0.9) * step(md, 0.0) : h1) : -(min(1.0, -dn / w) * mix(2.7, 0.5, step(0.5, ek)) - dn * mix(0.90, 0.62, step(0.5, ek)));
      r = vec2(max(r.x, hm), min(r.y, sm)); continue;
    }
    vec2 q = vec2(dot(d, B.xy), dot(d, vec2(-B.y, B.x))), e = q / A.zw; float k0 = length(e), de = k0 < 0.02 ? -A.w : k0 * (k0 - 1.0) / length(e / A.zw), b = A.w;
    float L1 = clamp(b * 1.15, 6.0, 46.0), n1 = L1 > 2.0 * T ? rGrad(P / L1, 70u) : 0.0, n2 = L1 * 0.36 > 2.0 * T ? rGrad(P / (L1 * 0.36), 71u) : 0.0;
    float cv = b * (n1 * 0.55 + (abs(n1) * 3.2 - 0.62) * 0.26 + n2 * 0.24), hr, sr;
    if (B.z > 0.35) {
      if (B.w > 1.0) { float m = 1.0 - smoothstep(A.z + 30.0, A.z + 70.0, length(d)); if (r.x > -14.0) r.x = mix(r.x, -14.0, m); r.y = mix(r.y, max(r.y, 160.0), m); }      // uzaktan görünsün diye kaba ızgaraya da işlenmiştir: yakında yerini bu alır
      sr = de + cv; float din = -sr, w = max(1.3 * T, 0.7), s = clamp(din / (b * 0.80), 0.0, 1.0), hk = B.z * s * (2.0 - s) * (0.74 + 1.15 * abs(n1));
      float ro = min(1.0, B.z / 7.0) * smoothstep(0.4, 5.0, din); if (T < 5.0) hk += rGrad(P / 9.3, 30u) * 1.9 * ro; if (T < 2.5) hk += rGrad(P / 3.7, 31u) * 1.15 * ro;
      float th = 1.7, fq = fract(hk / th + n2 * 0.5); hk += (smoothstep(0.0, 0.32, fq) - fq) * th * 0.55 * ro;
      float e0 = min(0.55, B.z * 0.35); hr = din >= 0.0 ? (din < w ? e0 * din / w : max(hk, e0)) : -(0.45 * min(1.0, -din / w) - din * fract(B.w) * (1.0 + 0.6 * n1) + din * din * 0.02);
    } else {
      float u = max(de + cv * 0.7, 0.0); hr = B.z - 0.55 * min(k0 * k0, 1.0) * min(1.0, 0.5 - B.z) - 0.45 * abs(n2) * min(1.0, 0.4 - B.z) - u * fract(B.w) * (1.0 + 0.6 * n1) - u * u * 0.012;
      float dp = max(-hr, 0.0); sr = hr > 0.0 ? -hr * 2.0 : 0.3 + dp * 1.5 + max(dp - 0.9, 0.0) * 9.0;
    }
    r = vec2(max(r.x, hr), min(r.y, sr));
  }
}`;

const ss = (a, b, x) => { let t = (x - a) / (b - a); t = t < 0 ? 0 : t > 1 ? 1 : t; return t * t * (3 - 2 * t); };

export function createKayalar(toLocal, gradN) {
  const L = [], G = [], H = new Map(), HC = 400;
  for (const g of GRUPLAR) {
    const c = g.xz || toLocal(g.yer[0], g.yer[1]), q = { ad: g.ad, soz: g.soz, not: g.not, x: c[0], z: c[1], uye: [], r: 0, tepe: -9, sapel: g.sapel || 0 }; G.push(q);
    g.uye.forEach(([tur, e, n, a, b, yon, tepe], k) => {
      const y = yon * Math.PI / 180, uzak = g.uzak && k === 0 ? 1 : 0, r = { tur, x: c[0] + e, z: c[1] - n, a, b, ux: Math.sin(y), uz: -Math.cos(y), tepe, eg: EGIM[tur] + uzak, g: q, uzak };
      L.push(r); q.uye.push(r); q.r = Math.max(q.r, Math.hypot(e, n) + a); q.tepe = Math.max(q.tepe, tepe);
      const R = a * 1.3 + 78; for (let j = Math.floor((r.z - R) / HC); j <= Math.floor((r.z + R) / HC); j++) for (let i = Math.floor((r.x - R) / HC); i <= Math.floor((r.x + R) / HC); i++) { const kk = i * 65536 + j; if (!H.has(kk)) H.set(kk, []); H.get(kk).push(r); }
    });
  }
  // mendirekler ve liman havuzları: aynı karma çizelgede, ama tehlike listesine girmez (men 1: duvar, 2: havuz)
  const M = HAVUZ.map(([x, z, r, d]) => ({ men: 2, x, z, a: r, b: d, ux: 1, uz: 0, tepe: 0, eg: -2 })).concat(PARCA.map((k) => ({ men: 1, x: k.x, z: k.z, a: k.a, b: k.b, ux: k.ux, uz: k.uz, tepe: k.kot, tas: k.tas, eg: -1 - 0.25 * k.tas })));
  for (const r of M) { const R = r.a * 1.3 + 78; for (let j = Math.floor((r.z - R) / HC); j <= Math.floor((r.z + R) / HC); j++) for (let i = Math.floor((r.x - R) / HC); i <= Math.floor((r.x + R) / HC); i++) { const kk = i * 65536 + j; if (!H.has(kk)) H.set(kk, []); H.get(kk).push(r); } }
  const at = (x, z) => H.get(Math.floor(x / HC) * 65536 + Math.floor(z / HC));
  const K = {
    liste: L, gruplar: G, son: null,      // son: ekle çağrısında kıyı uzaklığını belirleyen kaya
    // kabartmaya ekle (GLSL'deki kayalar ile birebir): out[0] yükseklik, out[1] kıyıya uzaklık
    ekle(x, z, T, out) {
      const A = at(x, z); if (!A) return out;
      for (const k of A) {
        const dx = x - k.x, dz = z - k.z, R = k.a * 1.3 + 78; if (Math.abs(dx) > R || Math.abs(dz) > R) continue;
        if (k.men === 2) { const q = 1 - ss(k.a * 0.70, k.a, Math.hypot(dx, dz)); if (out[1] > 3) out[0] += (Math.max(out[0], -(k.b + 1.1 * gradN(x / 41, z / 41, 72))) - out[0]) * q * ss(3, 9, out[1]); continue; }
        if (k.men) {
          const mx = dx * k.ux + dz * k.uz, my = dz * k.ux - dx * k.uz, md = Math.hypot(Math.max(Math.abs(mx) - k.a, 0), my) - k.b, nk = T < 2.5 ? gradN(x / 4.3, z / 4.3, 73) : 0, ek = Math.abs(k.tas) * 4.8 * ss(-1.5, 1.5, my * k.tas) * (1 + 0.45 * nk), sm = md - ek, dn = -sm, w = Math.max(1.3 * T, 0.7), es = ek >= 0.5 ? 1 : 0;
          const h1 = md < 0 ? k.tepe : Math.max((k.tepe + 0.35) * dn / Math.max(ek, 0.1) + nk * 0.9, 0.3), hm = dn >= 0 ? Math.min(h1, dn < w ? 0.9 * dn / w + (md <= 0 ? Math.max(0, k.tepe - 0.9) : 0) : h1) : -(Math.min(1, -dn / w) * (es ? 0.5 : 2.7) - dn * (es ? 0.62 : 0.90));
          if (hm > out[0]) out[0] = hm; if (sm < out[1]) { out[1] = sm; K.son = k; k.dis = es; } continue;
        }
        const qx = dx * k.ux + dz * k.uz, qy = -dx * k.uz + dz * k.ux, ex = qx / k.a, ey = qy / k.b, k0 = Math.hypot(ex, ey), de = k0 < 0.02 ? -k.b : k0 * (k0 - 1) / Math.hypot(ex / k.a, ey / k.b), b = k.b, f = k.eg - Math.floor(k.eg);
        const L1 = clamp(b * 1.15, 6, 46), n1 = L1 > 2 * T ? gradN(x / L1, z / L1, 70) : 0, n2 = L1 * 0.36 > 2 * T ? gradN(x / (L1 * 0.36), z / (L1 * 0.36), 71) : 0, cv = b * (n1 * 0.55 + (Math.abs(n1) * 3.2 - 0.62) * 0.26 + n2 * 0.24); let hr, sr;
        if (k.tepe > 0.35) {
          if (k.uzak) { const m = 1 - ss(k.a + 30, k.a + 70, Math.hypot(dx, dz)); if (out[0] > -14) out[0] += (-14 - out[0]) * m; out[1] += (Math.max(out[1], 160) - out[1]) * m; }
          sr = de + cv; const din = -sr, w = Math.max(1.3 * T, 0.7), s = clamp(din / (b * 0.80), 0, 1); let hk = k.tepe * s * (2 - s) * (0.74 + 1.15 * Math.abs(n1));
          const ro = Math.min(1, k.tepe / 7) * ss(0.4, 5, din); if (T < 5) hk += gradN(x / 9.3, z / 9.3, 30) * 1.9 * ro; if (T < 2.5) hk += gradN(x / 3.7, z / 3.7, 31) * 1.15 * ro;
          const th = 1.7, h0 = hk / th + n2 * 0.5, fq = h0 - Math.floor(h0); hk += (ss(0, 0.32, fq) - fq) * th * 0.55 * ro;
          const e0 = Math.min(0.55, k.tepe * 0.35); hr = din >= 0 ? (din < w ? e0 * din / w : Math.max(hk, e0)) : -(0.45 * Math.min(1, -din / w) - din * f * (1 + 0.6 * n1) + din * din * 0.02);
        } else {
          const u = Math.max(de + cv * 0.7, 0); hr = k.tepe - 0.55 * Math.min(k0 * k0, 1) * Math.min(1, 0.5 - k.tepe) - 0.45 * Math.abs(n2) * Math.min(1, 0.4 - k.tepe) - u * f * (1 + 0.6 * n1) - u * u * 0.012;
          const dp = Math.max(-hr, 0); sr = hr > 0 ? -hr * 2 : 0.3 + dp * 1.5 + Math.max(dp - 0.9, 0) * 9;
        }
        if (hr > out[0]) out[0] = hr; if (sr < out[1]) { out[1] = sr; K.son = k; }
      }
      return out;
    },
    // seyir için: en yakın tehlikenin kenarına kaba uzaklık (m). Su üstündekiler ve 3,5 m'den sığ olanlar sayılır.
    uzaklik(x, z, menzil = 900) {
      let m = mendirekUz(x, z, menzil); for (const g of G) { if (Math.abs(x - g.x) > g.r + menzil || Math.abs(z - g.z) > g.r + menzil) continue; for (const k of g.uye) { if (k.tepe < -3.5) continue; const d = Math.hypot(x - k.x, z - k.z) - k.a; if (d < m) m = d; } } return m;
    },
    // en yakın adlı grup: { g, d }
    yakin(x, z, menzil = 1200) { let e = null, b = menzil; for (const g of G) { const d = Math.hypot(x - g.x, z - g.z) - g.r; if (d < b) { b = d; e = g; } } return e ? { g: e, d: b } : null; },
    // dalganın çarptığı su kenarı noktaları (serpinti için): kayanın dalgaya bakan yarısında, kıyı uzaklığı sıfır olan yer. yön: dalganın gittiği yön
    kenar(k, yon, shore) {
      const o = [], n = k.a > 30 ? 12 : k.a > 14 ? 8 : 5, bx = -Math.sin(yon), bz = Math.cos(yon);
      for (let i = 0; i < n; i++) { const a = ((i + 0.5) / n - 0.5) * 2.7, c = Math.cos(a), s = Math.sin(a), ux = bx * c - bz * s, uz = bx * s + bz * c; let r = k.a * 1.35, ok = false; for (let q = 0; q < 26; q++) { const d = shore(k.x + ux * r, k.z + uz * r); if (d < (k.tepe > 0.35 ? 0.4 : 1.7)) { ok = true; break; } r -= clamp(d * 0.6, 0.6, 9); if (r < 1) break; } if (ok) o.push({ x: k.x + ux * r, z: k.z + uz * r, nx: ux, nz: uz, e: 0, s: 0 }); }
      return o;
    },
    // verilen kareye düşen ve o çözünürlükte seçilen kayalar: ekran kartı dizilerine yazar, sayısını döndürür
    yaz(x0, z0, S, T, A, B) {
      let n = 0; for (const q of [M, L]) for (const k of q) { if ((k.men ? k.men === 1 ? k.b * 2 : k.a : k.a) < T * 0.6) continue; const R = k.a * 1.3 + 78; if (k.x + R < x0 || k.x - R > x0 + S || k.z + R < z0 || k.z - R > z0 + S) continue; if (n >= KAYA_MAX) break; A[n].set(k.x, k.z, k.a, k.b); B[n].set(k.ux, k.uz, k.tepe, k.eg); n++; } return n;
    },
  };
  return K;
}
