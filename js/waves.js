// Deniz durumu: Gerstner (trokoid) dalgalarının toplamı. İlk NG dalga geometriyi ve tekne fiziğini,
// tamamı (NW) piksel başına normalleri sürer. Dalga boyları sabittir; rüzgâr yalnızca genlikleri
// değiştirir, böylece deniz durumu sıçramadan büyür ve söner.
import { THREE, uni, mulberry32, lerp } from './lib.js';

export const NG = 8, NW = 18;
const LAM = [96, 61, 40, 27, 18, 12, 8.2, 5.6, 3.8, 2.7, 1.95, 1.4, 1.0, 0.74, 0.55, 0.41, 0.31, 0.24];
const SPREAD = [38, -17, 11, -29, 21, -38, 31, -6, 44, -36, 12, -55, 61, -19, 33, -66, 49, -27];
const IRR = [1.0, 0.82, 1.16, 0.74, 1.1, 0.86, 1.05, 0.78];
const G = 9.81, QG = 0.78;
// Düzensizlik: gerçek denizde dalga sırtları cetvelle çizilmiş gibi düz ve eşit aralıklı değildir. Faz hesaplanırken konum, dünyaya
// sabit ve yavaş değişen bir alanla kaydırılır: sırtlar kıvrılır, dalga boyu yer yer uzar kısalır, sıralar birbirine karışır.
// Fizik (height) ve görüntü (gölgelendirici) aynı alanı kullanır. Satır: [kx, kz, faz, x genliği, z genliği] (m, rad/m).
export const NWARP = 6;
const WARP = [[0.0211, 0.0127, 1.3, 6.5, -4.0], [-0.0093, 0.0262, 4.1, 5.0, 5.5], [0.0619, -0.0371, 2.2, 2.2, 1.6], [0.0283, 0.0747, 5.0, -1.5, 2.4],
  [0.149, 0.061, 0.6, 1.0, -0.7], [-0.083, 0.171, 3.3, 0.7, 0.9]];
// Dalga grupları: her dalganın genliği iki yavaş zarfla büyüyüp küçülür (ortalama enerji aynı kalır). Zarflar dalga yönüne çapraz
// durur, bu yüzden sırtlar kısa kalır; grup hızıyla (faz hızının yarısı) ilerler. Katsayılar: 0,909 (1 + 0,55 z1 + 0,35 z2).
const GRP_ROT = [57, -38], GRP_LEN = [5.3, 8.7];

export function createWaves() {
  const rng = mulberry32(2024);
  const K = LAM.map((l) => 2 * Math.PI / l), OM = K.map((k) => Math.sqrt(G * k)), PH = LAM.map(() => rng() * Math.PI * 2);
  const amp = new Float32Array(NW), ampT = new Float32Array(NW), dx = new Float32Array(NW), dz = new Float32Array(NW);
  const DK = [], AP = [];
  for (let i = 0; i < NW; i++) { DK.push(new THREE.Vector4()); AP.push(new THREE.Vector4()); }
  uni('uWaveDK', DK); uni('uWaveAP', AP);
  const WK = [], WA = []; for (let j = 0; j < NWARP; j++) { WK.push(new THREE.Vector3(WARP[j][0], WARP[j][1], WARP[j][2])); WA.push(new THREE.Vector2(WARP[j][3], WARP[j][4])); }
  uni('uWarpK', WK); uni('uWarpA', WA);
  const GA = [], GB = [], GPH = []; for (let i = 0; i < NG; i++) { GA.push(new THREE.Vector3()); GB.push(new THREE.Vector3()); GPH.push([rng() * 6.283, rng() * 6.283]); }
  uni('uGrpA', GA); uni('uGrpB', GB);
  const grp = [];      // [kx, kz, faz hızı] x 2, her geometri dalgası için; yön değişince yeniden hesaplanır
  const setGroups = () => { for (let i = 0; i < NG; i++) { const o = []; for (let m = 0; m < 2; m++) { const a = GRP_ROT[m] * Math.PI / 180, c = Math.cos(a), sn = Math.sin(a), kg = K[i] / GRP_LEN[m];
    const gx = (dx[i] * c - dz[i] * sn) * kg, gz = (dx[i] * sn + dz[i] * c) * kg; o.push([gx, gz, (gx * dx[i] + gz * dz[i]) * OM[i] / (2 * K[i])]); } grp[i] = o; } };
  const grpGain = (i, X, Z, t) => 0.909 * (1 + 0.55 * Math.sin(grp[i][0][0] * X + grp[i][0][1] * Z - grp[i][0][2] * t + GPH[i][0]) + 0.35 * Math.sin(grp[i][1][0] * X + grp[i][1][1] * Z - grp[i][1][2] * t + GPH[i][1]));
  const W = { hs: 0, seaDir: 0, lamP: 10, windKn: 10, mss: 0, amp, K, dx, dz, fetch: 1e12, swellK: 1, att: null, ox: 0, oz: 0 };
  const TAU = Math.PI * 2;

  // dir: dalgaların gittiği yön (rad, pusula). İlk dalga rüzgârdan bağımsız ölü denizdir.
  W.setDirection = function (dir) {
    W.seaDir = dir;
    for (let i = 0; i < NW; i++) {
      const a = dir + SPREAD[i] * Math.PI / 180;
      dx[i] = Math.sin(a); dz[i] = -Math.cos(a);
    }
    setGroups();
  };
  // Rüzgâr hızından hedef genlikler. fetch: rüzgârüstündeki açık su mesafesi (m). Kısa mesafede deniz büyüyemez:
  // dalga yüksekliği ve tepe dalga boyu JONSWAP bağıntılarıyla sınırlanır (kıyı altında düz su, açıldıkça büyüyen deniz).
  // swellK: açık denize kapalı sularda ölü denizin payı (0..1).
  W.setWind = function (kn, instant, fetch, swellK) {
    W.windKn = kn;
    if (fetch !== undefined) W.fetch = fetch;
    if (swellK !== undefined) W.swellK = swellK;
    let lamP = Math.min(90, Math.max(3, 0.25 * Math.pow(kn, 1.7)));
    let hs = 0.0055 * Math.pow(kn, 1.85);
    const u10 = kn * 0.5144, X = W.fetch;
    if (X < 1e9 && u10 > 0.5) {
      hs = Math.min(hs, 0.0016 * u10 * Math.sqrt(X / G));
      const Tp = u10 / (3.5 * G) * Math.pow(G * X / (u10 * u10), 0.33);
      lamP = Math.min(lamP, Math.max(1.0, G * Tp * Tp / TAU));
    }
    let sum = 0;
    const g = new Float32Array(NW);
    for (let i = 1; i < NW; i++) {
      const x = LAM[i] / lamP;
      g[i] = x > 1 ? Math.exp(-Math.pow(Math.log(x), 2) / (2 * 0.30 * 0.30)) : Math.pow(x, 0.22);
      if (i >= NG) g[i] *= 1.25;                       // kısa dalgalar: gözle görülen çırpıntı
      sum += Math.pow(LAM[i] * g[i], 2);
    }
    const c = hs / (4 * Math.sqrt(sum / 2));
    for (let i = 1; i < NW; i++) ampT[i] = Math.min(c * LAM[i] * g[i] * IRR[i % 8], 0.105 / K[i]);
    ampT[0] = (0.05 + 0.006 * kn) * W.swellK;           // ölü deniz: açık denize bakan sularda
    W.lamP = lamP; W.hsT = hs;
    if (instant) amp.set(ampT);
  };
  // görüntü başlangıcı (kayan merkez): dalga fazları mutlak konuma göre hesaplanır
  W.setOrigin = function (ox, oz) { W.ox = ox; W.oz = oz; };
  W.update = function (dt, t = 0) {
    const k = Math.min(1, dt / 14);
    let e = 0, steep = 0, mss = 0;
    for (let i = 0; i < NW; i++) {
      amp[i] += (ampT[i] - amp[i]) * k;
      e += amp[i] * amp[i] * 0.5; steep += K[i] * amp[i]; mss += Math.pow(K[i] * amp[i], 2) * 0.5;
    }
    W.hs = 4 * Math.sqrt(e); W.mss = mss;
    const q = Math.min(QG, 0.92 / Math.max(steep, 1e-3));
    for (let i = 0; i < NW; i++) {
      DK[i].set(dx[i], dz[i], K[i], OM[i]);
      // faz: çift duyarlıkta (mutlak konum ve saat) hesaplanıp 0..2π'ye sarılır; gölgelendirici yalnızca yerel konumu ekler
      let ph = (PH[i] + K[i] * (dx[i] * W.ox + dz[i] * W.oz) - OM[i] * t) % TAU; if (ph < 0) ph += TAU;
      AP[i].set(amp[i], q * amp[i], ph, K[i] * amp[i]);
    }
    W.q = q;
    // kaydırma alanının fazı: mutlak konuma göre (çift duyarlıkta), gölgelendirici yerel konumu ekler
    for (let j = 0; j < NWARP; j++) { let ph = (WARP[j][2] + WARP[j][0] * W.ox + WARP[j][1] * W.oz) % TAU; if (ph < 0) ph += TAU; WK[j].z = ph; }
    for (let i = 0; i < NG; i++) { const g = grp[i]; for (let m = 0; m < 2; m++) { let ph = (GPH[i][m] + g[m][0] * W.ox + g[m][1] * W.oz - g[m][2] * t) % TAU; if (ph < 0) ph += TAU; (m ? GB : GA)[i].set(g[m][0], g[m][1], ph); } }
  };
  // su yüksekliği (fizik için; yatay kaymayı bir adımda geri alır)
  W.height = function (x, z, t) {
    const a = W.att ? W.att(x, z) : 1;
    let X = x + W.ox, Z = z + W.oz, wx = 0, wz = 0;
    for (let j = 0; j < NWARP; j++) { const q = WARP[j], sn = Math.sin(q[0] * X + q[1] * Z + q[2]); wx += q[3] * sn; wz += q[4] * sn; }
    X += wx; Z += wz;               // kaydırma alanı tekne boyunda neredeyse sabittir: iki adımda da aynı değer kullanılır
    let ox = 0, oz = 0;
    for (let i = 0; i < NG; i++) {
      const th = K[i] * (dx[i] * X + dz[i] * Z) - OM[i] * t + PH[i], c = Math.cos(th) * W.q * amp[i] * a * Math.min(grpGain(i, X, Z, t), 1);
      ox += dx[i] * c; oz += dz[i] * c;
    }
    const px = X - ox, pz = Z - oz;
    let h = 0;
    for (let i = 0; i < NG; i++) h += amp[i] * grpGain(i, px, pz, t) * Math.sin(K[i] * (dx[i] * px + dz[i] * pz) - OM[i] * t + PH[i]);
    return h * a;
  };
  W.setDirection(Math.PI);
  W.setWind(12, true);
  W.update(0.016);
  return W;
}

export const WAVE_GLSL = /* glsl */`
#define NG ${NG}
#define NW ${NW}
#define NWARP ${NWARP}
uniform vec4 uWaveDK[NW];
uniform vec4 uWaveAP[NW];
uniform vec3 uWarpK[NWARP]; uniform vec2 uWarpA[NWARP];
uniform vec3 uGrpA[NG]; uniform vec3 uGrpB[NG];
// dalga grubu zarfı (yalnız ilk NG dalga): genlik yer yer büyür küçülür, sırtlar kısa kalır
float waveGroup(int i, vec2 p) { return 0.909 * (1.0 + 0.55 * sin(dot(uGrpA[i].xy, p) + uGrpA[i].z) + 0.35 * sin(dot(uGrpB[i].xy, p) + uGrpB[i].z)); }
// dalga fazının hesaplandığı konum: yavaş değişen bir alanla kaydırılır (sırtlar düz çizgi olmaz)
vec2 waveWarp(vec2 p) { vec2 w = vec2(0.0); for (int j = 0; j < NWARP; j++) w += uWarpA[j] * sin(dot(uWarpK[j].xy, p) + uWarpK[j].z); return p + w; }
`;
