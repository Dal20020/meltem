// Arka plan işçisi: kendisine verilen ölçeklerin dalga alanlarını hesaplar, tamponları kopyalamadan ana iş parçacığına aktarır.
// Ana iş parçacığı kullanmadığı tamponları bir sonraki istekle geri yollar (bellek ayrılmaz, çöp birikmez).
import { OceanCore } from './ocean.js';

let core = null;
self.onmessage = (e) => {
  const d = e.data;
  if (d.type === 'init') { core = new OceanCore(d.mine); self.postMessage({ type: 'ready' }); return; }
  if (d.type !== 'frame' || !core) return;
  for (const b of d.back) core.recycle(b);
  core.setState(d.st, d.instant);
  const out = core.step(d.dt, d.t, true, d.wk), tr = [];
  for (const o of out) { if (o.phys) tr.push(o.phys.buffer); if (o.tex1) tr.push(o.tex1.buffer); if (o.tex2) tr.push(o.tex2.buffer); }
  self.postMessage({ type: 'frame', t: d.t, out, stats: core.stats }, tr);
};
