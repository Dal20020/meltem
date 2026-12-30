// İzin taşıdığı enerjiden dalga direnci: R = 2 γ E / U (sönüm γ ile dengedeki toplam enerji E). Gerçek teknelerin artık direnciyle karşılaştır.
import { OceanCore, WAKE, GRAV, TAU } from '/home/claude/meltem/js/ocean.js';
const core = new OceanCore([WAKE.C]); core.setState({ kn: 10, fetch: 1e12, swellK: 1, dir: 0 }, true);
const W = core.wake;
function run(U, o) {
  const K = 1, L = WAKE.L0 * K, src = new Float64Array(8), dt = 1 / 60; let x = 100.3, z = 200.7; W.reset = true; W.prev = new Map();
  for (let i = 0; i < 60 / dt; i++) { z -= U * dt; src.set([x, z, 0, -1, o.vol, o.sl, o.sb, o.a]); W.step(dt, K, src, [1], null); }
  let E = 0, P = 0; for (let j = 0; j < W.n; j++) { const e = 2 * (W.Wr[j] ** 2 + W.Wi[j] ** 2 + W.Br[j] ** 2 + W.Bi[j] ** 2) * 0.5; E += e; P += 2 * W.dmp[j] * e; }
  // E: <η²> (PE ve KE ortalaması); enerji = ρ g <η²> L²; sönümle yitirilen güç = Σ 2γ_k e_k ρ g L²
  return { R: 1025 * GRAV * L * L * P / U, eta: Math.sqrt(E) };
}
const lwl = 6.38, B = 2.54, vol = 1500 / 1025;
for (const [nm, o] of [['şimdiki', { vol, sl: 0.12 * lwl, sb: 0.22 * B, a: 0.28 * lwl }], ['dar', { vol, sl: 0.09 * lwl, sb: 0.16 * B, a: 0.30 * lwl }]]) {
  console.log(nm, [2.0, 2.5, 3.0, 3.3, 3.6].map((U) => { const r = run(U, o); return `Fn ${(U / Math.sqrt(GRAV * lwl)).toFixed(2)}: R ${r.R.toFixed(0)} N (${(r.R / (1500 * 9.81) * 100).toFixed(2)} % Δ)`; }).join(' | '));
}
