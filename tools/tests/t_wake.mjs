// İz dalgaları: düz giden bir teknenin arkasındaki desen Kelvin izine uyuyor mu?
// Beklenen: iz yarı açısı 19,47° (hızdan bağımsız), tam arkadaki enine dalga boyu 2πU²/g.
import { OceanCore, WAKE, GRAV, TAU } from '/home/claude/meltem/js/ocean.js';
const core = new OceanCore([WAKE.C]);
core.setState({ kn: 10, fetch: 1e12, swellK: 1, dir: 0 }, true);
const W = core.wake, N = WAKE.N;
function run(U, K = 1, T = 22, psi = 0) {
  const L = WAKE.L0 * K, LWL = 6.4 * K, vol = 2.4 * K * K * K, src = new Float64Array(8), ids = [1], dt = 1 / 60, hx = Math.sin(psi), hz = -Math.cos(psi);
  let x = 1000.3, z = 2000.7; W.reset = true; W.prev = new Map();
  const tex = new Uint16Array(4 * 22000);
  let tt = 0, nst = 0;
  for (let i = 0; i < T / dt; i++) {
    x += hx * U * dt; z += hz * U * dt;
    src.set([x, z, hx, hz, vol, 0.12 * LWL, 0.22 * 2.5 * K, 0.28 * LWL]);
    const t0 = performance.now(); W.step(dt, K, src, ids, i === Math.round(T / dt) - 1 || i % 7 === 0 ? tex : null); tt += performance.now() - t0; nst++;
  }
  const h = W.height, tx = L / N;
  const at = (px, pz) => { const u = ((px / L) % 1 + 1) % 1 * N, v = ((pz / L) % 1 + 1) % 1 * N, i = Math.floor(u), j = Math.floor(v), fu = u - i, fv = v - j, M = N - 1;
    return (h[(j & M) * N + (i & M)] * (1 - fu) + h[(j & M) * N + ((i + 1) & M)] * fu) * (1 - fv) + (h[((j + 1) & M) * N + (i & M)] * (1 - fu) + h[((j + 1) & M) * N + ((i + 1) & M)] * fu) * fv; };
  // tekne ekseninde (arkada) enine dalga boyu: sıfır geçişleri
  const ax = []; for (let d = 2 * K; d < 0.4 * L; d += 0.1 * K) ax.push(at(x - hx * d, z - hz * d));
  let zc = []; for (let i = 1; i < ax.length; i++) if (ax[i - 1] < 0 && ax[i] >= 0) zc.push(i * 0.1 * K);
  const lam = zc.length > 1 ? (zc[zc.length - 1] - zc[0]) / (zc.length - 1) : NaN;
  // iz açısı: arkada sabit mesafelerde enine kesitte dalga enerjisinin dış sınırı
  let angs = [];
  for (const d of [0.14 * L, 0.18 * L, 0.22 * L, 0.26 * L]) {
    let best = 0, prof = [];
    for (let y = 0; y < d * 0.75; y += 0.08 * K) { const px = x - hx * d + hz * y, pz = z - hz * d - hx * y; let e = 0; for (let q = -6; q <= 6; q++) { const v = at(px - hx * q * 0.3 * K, pz - hz * q * 0.3 * K); e += v * v; } prof.push([y, Math.sqrt(e / 13)]); if (Math.sqrt(e / 13) > best) best = Math.sqrt(e / 13); }
    // dış sınır: en büyük değerin %25'ine düştüğü en dış nokta
    let edge = 0; for (const [y, e] of prof) if (e > 0.25 * best) edge = y;
    angs.push(Math.atan2(edge, d) * 180 / Math.PI);
  }
  let mx = 0; for (let i = 0; i < N * N; i++) mx = Math.max(mx, Math.abs(h[i]));
  return { lam, lamT: TAU * U * U / GRAV, ang: angs, mx, ms: tt / nst };
}
for (const [U, K] of [[2.0, 1], [3.0, 1], [3.5, 1], [4.5, 2]]) {
  const r = run(U, K);
  console.log(`U ${U} m/s (${(U / 0.5144).toFixed(1)} kn) K ${K} Fn ${(U / Math.sqrt(GRAV * 6.4 * K)).toFixed(2)} | enine dalga boyu ${r.lam.toFixed(2)} m (kuram ${r.lamT.toFixed(2)}) | iz yarı açısı ${r.ang.map((a) => a.toFixed(1)).join(' ')}° (kuram 19,5) | en büyük yükseklik ${r.mx.toFixed(3)} m | adım ${r.ms.toFixed(2)} ms`);
}
// duran tekne: yüzey düz kalmalı
{ const src = new Float64Array([500, 500, 0, -1, 2.4, 0.77, 0.55, 1.8]); W.reset = true; W.prev = new Map(); const tex = new Uint16Array(4 * 22000); for (let i = 0; i < 120; i++) W.step(1 / 60, 1, src, [1], tex); let mx = 0; for (let i = 0; i < N * N; i++) mx = Math.max(mx, Math.abs(W.height[i])); console.log('duran tekne: en büyük yükseklik', mx.toExponential(2), 'm'); }
