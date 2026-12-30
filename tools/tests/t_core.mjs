import { OceanCore, CASC, NOC, CHOP, GRAV, TAU, KM, sampleHeight, sampleDisp, seaState, texLen } from '/home/claude/meltem/js/ocean.js';
const core = new OceanCore();
const st = { kn: 14, fetch: 1e12, swellK: 1, dir: Math.PI * 0.25 };
let t0 = performance.now(); core.setState(st, true); console.log('hedef genlikler', (performance.now() - t0).toFixed(2), 'ms');
for (let c = 0; c < NOC; c++) console.log('ölçek', c, 'L', CASC[c].L, 'bileşen çifti', core.casc[c].n, 'k', CASC[c].kLo.toFixed(3), '-', CASC[c].kHi.toFixed(2), 'dalga boyu', (TAU / CASC[c].kHi).toFixed(3), 'm');
let out = core.step(1 / 60, 100.0, true);
const S = core.stats, ss = seaState(st.kn, st.fetch, st.swellK);
console.log('Hs hedef', ss.hs.toFixed(3), 'gerçekleşen', S.hs.toFixed(3), 'lamP', ss.lamP.toFixed(1), 'mss', S.mss.map((v) => v.toFixed(4)).join(' '), 'toplam', S.mss.reduce((a, b) => a + b, 0).toFixed(4), 'kılcal', S.cap.toFixed(4), 'CoxMunk', (0.003 + 0.00512 * ss.u10).toFixed(4), 'bs', S.bs.toFixed(4));
// 1) doğrudan toplamla karşılaştır (ölçek 1, birkaç nokta)
for (const c of [0, 1]) {
  const K = core.casc[c], C = CASC[c], N = C.N, f = out.find((o) => o.c === c).phys, n = K.n, t = 100.0;
  let err = 0, mx = 0;
  for (const [ix, iz] of [[0, 0], [5, 9], [77, 31], [127, 64]]) {
    const x = ix * C.L / N, z = iz * C.L / N; let h = 0, dx = 0, dz = 0;
    for (let j = 0; j < n; j++) for (let q = 0; q < 2; q++) {
      const sgn = q ? -1 : 1, kx = sgn * K.kx[j], kz = sgn * K.kz[j], a = K.a[j + q * n], ph0 = Math.atan2(K.xi[j + q * n], K.xr[j + q * n]), mag = Math.hypot(K.xr[j + q * n], K.xi[j + q * n]);
      const th = kx * x + kz * z - K.om[j] * TAU * t + ph0, amp = 2 * a * mag;
      h += amp * Math.cos(th); dx += -CHOP * amp * kx / K.kk[j] * Math.sin(th); dz += -CHOP * amp * kz / K.kk[j] * Math.sin(th);
    }
    const i = iz * N + ix;
    err = Math.max(err, Math.abs(f[i] - h), Math.abs(f[N * N + i] - dx), Math.abs(f[2 * N * N + i] - dz)); mx = Math.max(mx, Math.abs(h));
  }
  console.log('ölçek', c, 'doğrudan toplam farkı', err.toExponential(2), 'en büyük yükseklik', mx.toFixed(3));
}
// 2) istatistik: yükseklik rms, eğim (dokudan), sıkışma
function half2f(h) { const s = (h & 0x8000) ? -1 : 1, e = (h >> 10) & 31, m = h & 1023; if (e === 0) return s * m * Math.pow(2, -24); if (e === 31) return m ? NaN : s * Infinity; return s * (1 + m / 1024) * Math.pow(2, e - 15); }
for (const o of out) {
  const C = CASC[o.c], N = C.N; let s2 = 0, cmx = 0, cm2 = 0, h2 = 0;
  for (let i = 0; i < N * N; i++) { const sx = half2f(o.tex2[4 * i]), sz = half2f(o.tex2[4 * i + 1]), cp = half2f(o.tex2[4 * i + 2]); s2 += sx * sx + sz * sz; cmx = Math.max(cmx, cp); cm2 += cp * cp; if (o.phys) h2 += o.phys[i] * o.phys[i]; }
  // kademe 1'in ilk değeri = kademe 0'ın 2x2 ortalaması mı?
  const a = (half2f(o.tex2[0]) + half2f(o.tex2[4]) + half2f(o.tex2[4 * N]) + half2f(o.tex2[4 * N + 4])) / 4, b = half2f(o.tex2[4 * N * N]);
  console.log('ölçek', o.c, 'eğim varyansı', (s2 / N / N).toFixed(5), '(beklenen', core.stats.mss[o.c].toFixed(5) + ')', 'sıkışma rms', Math.sqrt(cm2 / N / N).toFixed(3), 'en çok', cmx.toFixed(3), o.phys ? 'Hs ' + (4 * Math.sqrt(h2 / N / N)).toFixed(3) : '', 'kademe', a.toFixed(4), b.toFixed(4));
}
// 3) hız
for (const gfx of [true, false]) {
  for (let i = 0; i < 20; i++) { const o = core.step(1 / 60, 100 + i / 60, gfx); o.forEach((x) => core.recycle(x)); }
  t0 = performance.now(); const R = 100;
  for (let i = 0; i < R; i++) { const o = core.step(1 / 60, 101 + i / 60, gfx); o.forEach((x) => core.recycle(x)); }
  console.log(gfx ? 'tam kare (çizim + fizik)' : 'yalnız fizik', ((performance.now() - t0) / R).toFixed(2), 'ms');
}
// 4) ilerleme yönü: dalgalar rüzgâr yönüne (dir) gidiyor mu? Yükseklik alanının zaman-uzay bağıntısı
{ const phys = []; let o = core.step(0, 200, false); for (const x of o) phys[x.c] = x.phys;
  const P = []; for (let i = 0; i < 400; i++) P.push([Math.random() * 2000, Math.random() * 2000]);
  const h0 = P.map(([x, z]) => sampleHeight(phys, x, z, 1));
  const copy = phys.map((f) => f && f.slice());
  o = core.step(0, 200.5, false); const phys2 = []; for (const x of o) phys2[x.c] = x.phys;
  let best = -2, bestA = 0;
  for (let a = 0; a < 360; a += 15) { const dx = Math.sin(a * Math.PI / 180) * 3, dz = -Math.cos(a * Math.PI / 180) * 3; let c = 0, n0 = 0, n1 = 0;
    P.forEach(([x, z], i) => { const h1 = sampleHeight(phys2, x + dx, z + dz, 1); c += h0[i] * h1; n0 += h0[i] * h0[i]; n1 += h1 * h1; });
    c /= Math.sqrt(n0 * n1); if (c > best) { best = c; bestA = a; } }
  console.log('0,5 s sonra en iyi eşleşme yönü', bestA, '° (deniz yönü', (st.dir * 180 / Math.PI).toFixed(0), '°), bağıntı', best.toFixed(3)); }
