import { OceanCore, CASC, NOC, sampleHeight } from '/home/claude/meltem/js/ocean.js';
const core = new OceanCore();
for (const dirDeg of [0, 45, 135, 250]) {
  const st = { kn: 14, fetch: 1e12, swellK: 0, dir: dirDeg * Math.PI / 180 };
  core.setState(st, true); core.step(0, 0, false).forEach((o) => core.recycle(o));
  // enerji ağırlıklı ortalama yön (pusula: x doğu, z güney → yön = atan2(x, -z))
  let sx = 0, sz = 0;
  for (let c = 0; c < 2; c++) { const K = core.casc[c], n = K.n; for (let j = 0; j < n; j++) { const e1 = K.a[j] * K.a[j] * K.x2[j], e2 = K.a[j + n] * K.a[j + n] * K.x2[j + n]; sx += (e1 - e2) * K.ux[j]; sz += (e1 - e2) * K.uz[j]; } }
  const mean = (Math.atan2(sx, -sz) * 180 / Math.PI + 360) % 360;
  let o = core.step(0, 300, false); const phys = []; for (const x of o) phys[x.c] = x.phys.slice(); o.forEach((x) => core.recycle(x));
  const P = []; for (let i = 0; i < 1500; i++) P.push([Math.random() * 3000, Math.random() * 3000]);
  const h0 = P.map(([x, z]) => sampleHeight(phys, x, z, 1));
  o = core.step(0, 300.4, false); const phys2 = []; for (const x of o) phys2[x.c] = x.phys;
  let best = -2, bestA = 0, bestD = 0;
  for (let a = 0; a < 360; a += 5) for (const d of [1.5, 2.3, 3.0]) { const dx = Math.sin(a * Math.PI / 180) * d, dz = -Math.cos(a * Math.PI / 180) * d; let c = 0, n0 = 0, n1 = 0;
    P.forEach(([x, z], i) => { const h1 = sampleHeight(phys2, x + dx, z + dz, 1); c += h0[i] * h1; n0 += h0[i] * h0[i]; n1 += h1 * h1; });
    c /= Math.sqrt(n0 * n1); if (c > best) { best = c; bestA = a; bestD = d; } }
  o.forEach((x) => core.recycle(x));
  console.log('deniz yönü', dirDeg, '| enerji ortalama yönü', mean.toFixed(1), '| 0,4 s sonra en iyi kayma yönü', bestA, 'mesafe', bestD, 'bağıntı', best.toFixed(3));
}
