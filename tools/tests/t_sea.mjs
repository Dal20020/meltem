import { OceanCore, CASC, NOC, seaState, TAU } from '/home/claude/meltem/js/ocean.js';
const core = new OceanCore();
for (const [kn, fetch, sw] of [[4, 1e12, 1], [8, 1e12, 1], [12, 1e12, 1], [14, 8000, 0.3], [18, 1e12, 1], [26, 30000, 0.6], [34, 1e12, 1]]) {
  const st = { kn, fetch, swellK: sw, dir: 0.5 };
  const t0 = performance.now(); core.setState(st, true); const tt = performance.now() - t0;
  const out = core.step(1 / 60, 50, true), S = core.stats, ss = seaState(kn, fetch, sw);
  let line = `${kn} kn fetch ${fetch > 1e9 ? 'açık' : fetch} | Hs hedef ${ss.hs.toFixed(2)} ölü deniz ${ss.swell.toFixed(2)} → gerçekleşen ${S.hs.toFixed(2)} (rüzgâr denizi+ölü deniz beklenen ${(4 * Math.sqrt(ss.hs * ss.hs / 16 + ss.swell * ss.swell / 2)).toFixed(2)}) lamP ${ss.lamP.toFixed(1)} | mss ${S.mss.map((v) => v.toFixed(4)).join(' ')} + ${S.cap.toFixed(4)} = ${(S.mss.reduce((a, b) => a + b, 0) + S.cap).toFixed(4)} CM ${(0.003 + 0.00512 * ss.u10).toFixed(4)} | bs ${S.bs.toFixed(4)} | hedef ${tt.toFixed(1)} ms`;
  // sıkışma istatistiği (ölçek 0-2 toplamı, rastgele noktalar yerine doku ortak ızgarasında yaklaşık: bağımsız say)
  const h2f = (h) => { const s = (h & 0x8000) ? -1 : 1, e = (h >> 10) & 31, m = h & 1023; return e === 0 ? s * m * Math.pow(2, -24) : s * (1 + m / 1024) * Math.pow(2, e - 15); };
  const v = [0, 0, 0, 0], mxh = [0, 0];
  for (const o of out) { const N = CASC[o.c].N; let q = 0; for (let i = 0; i < N * N; i++) { const c = h2f(o.tex2[4 * i + 2]); q += c * c; } v[o.c] = q / N / N; if (o.phys) { let m = 0; for (let i = 0; i < N * N; i++) m = Math.max(m, Math.abs(o.phys[i])); mxh[o.c] = m; } }
  line += ` | sıkışma rms ${Math.sqrt(v[0] + v[1] + v[2]).toFixed(3)} | en yüksek ${mxh.map((x) => x.toFixed(2)).join(' ')}`;
  console.log(line); out.forEach((o) => core.recycle(o));
}
