// Deniz durumu: Gerstner (trokoid) dalgalarının toplamı. İlk NG dalga geometriyi ve tekne fiziğini,
// tamamı (NW) piksel başına normalleri sürer. Dalga boyları sabittir; rüzgâr yalnızca genlikleri
// değiştirir, böylece deniz durumu sıçramadan büyür ve söner.
import { THREE, uni, mulberry32, lerp } from './lib.js';

export const NG = 8, NW = 18;
const LAM = [96, 61, 40, 27, 18, 12, 8.2, 5.6, 3.8, 2.7, 1.95, 1.4, 1.0, 0.74, 0.55, 0.41, 0.31, 0.24];
const SPREAD = [38, -17, 11, -29, 21, -38, 31, -6, 44, -36, 12, -55, 61, -19, 33, -66, 49, -27];
const IRR = [1.0, 0.82, 1.16, 0.74, 1.1, 0.86, 1.05, 0.78];
const G = 9.81, QG = 0.78;

export function createWaves() {
  const rng = mulberry32(2024);
  const K = LAM.map((l) => 2 * Math.PI / l), OM = K.map((k) => Math.sqrt(G * k)), PH = LAM.map(() => rng() * Math.PI * 2);
  const amp = new Float32Array(NW), ampT = new Float32Array(NW), dx = new Float32Array(NW), dz = new Float32Array(NW);
  const DK = [], AP = [];
  for (let i = 0; i < NW; i++) { DK.push(new THREE.Vector4()); AP.push(new THREE.Vector4()); }
  uni('uWaveDK', DK); uni('uWaveAP', AP);
  const W = { hs: 0, seaDir: 0, lamP: 10, windKn: 10, mss: 0, amp, K, dx, dz };

  // dir: dalgaların gittiği yön (rad, pusula). İlk dalga rüzgârdan bağımsız ölü denizdir.
  W.setDirection = function (dir) {
    W.seaDir = dir;
    for (let i = 0; i < NW; i++) {
      const a = dir + SPREAD[i] * Math.PI / 180;
      dx[i] = Math.sin(a); dz[i] = -Math.cos(a);
    }
  };
  // rüzgâr hızından hedef genlikler
  W.setWind = function (kn, instant) {
    W.windKn = kn;
    const lamP = Math.min(90, Math.max(3, 0.25 * Math.pow(kn, 1.7)));
    const hs = 0.0055 * Math.pow(kn, 1.85);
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
    ampT[0] = 0.14 + 0.004 * kn;                        // ölü deniz
    W.lamP = lamP;
    if (instant) amp.set(ampT);
  };
  W.update = function (dt) {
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
      AP[i].set(amp[i], q * amp[i], PH[i], K[i] * amp[i]);
    }
    W.q = q;
  };
  // su yüksekliği (fizik için; yatay kaymayı bir adımda geri alır)
  W.height = function (x, z, t) {
    let ox = 0, oz = 0;
    for (let i = 0; i < NG; i++) {
      const th = K[i] * (dx[i] * x + dz[i] * z) - OM[i] * t + PH[i], c = Math.cos(th) * W.q * amp[i];
      ox += dx[i] * c; oz += dz[i] * c;
    }
    const px = x - ox, pz = z - oz;
    let h = 0;
    for (let i = 0; i < NG; i++) h += amp[i] * Math.sin(K[i] * (dx[i] * px + dz[i] * pz) - OM[i] * t + PH[i]);
    return h;
  };
  W.setDirection(Math.PI);
  W.setWind(12, true);
  W.update(0.016);
  return W;
}

export const WAVE_GLSL = /* glsl */`
#define NG ${NG}
#define NW ${NW}
uniform vec4 uWaveDK[NW];
uniform vec4 uWaveAP[NW];
`;
