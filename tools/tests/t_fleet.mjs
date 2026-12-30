// Filo fiziği (tarayıcısız): her tekne aynı rüzgârda ve aynı dalgada. Hız, yatma, düşme, baş kıç vurma.
import { BOATS, derive } from '../../js/boats.js';
import { createBoatState, stepBoat, presetSailing, setBoat, BOAT } from '../../js/physics.js';
const D = Math.PI / 180, KN = 0.5144, wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
function run(b, kn, twaDeg, hsWave = 0, opts = {}) {
  const d = derive(b); setBoat(d);
  const s = createBoatState(); presetSailing(s); s.autoMain = s.autoJib = s.autoTune = true;
  if (opts.reef) { s.L.halyard = opts.reef === 1 ? 0.85 : 0.70; s.L['reef' + opts.reef] = 1; }
  const T = 5.5, lam = 1.56 * T * T, kw = 2 * Math.PI / lam, om = 2 * Math.PI / T;      // ölü deniz: 5,5 s periyot
  const env = { seaHs: hsWave, seaDir: 0, windAt: () => ({ speed: kn * KN, dir: 0 }), waveHeight: (x, z, t) => hsWave * 0.5 * Math.sin(kw * z + om * t) };
  s.psi = twaDeg * D; s.u = 2;                                         // rüzgâr kuzeyden (dir 0): psi = -twa ... twa = dir - psi
  s.psi = -twaDeg * D;
  let v = 0, h = 0, hmax = 0, lee = 0, pit = 0, n = 0, acc = 0, pdy = 0;
  const dt = 1 / 60;
  for (let i = 0; i < 150 / dt; i++) {
    const e = wrap(s.twa - twaDeg * D), omDes = Math.max(-0.4, Math.min(0.4, 1.3 * e));
    s.rudderCmd = Math.max(-1, Math.min(1, 3.5 * (omDes - s.om)));
    stepBoat(s, env, dt, i * dt);
    if (i * dt > 90) { v += s.sog; h += Math.abs(s.phi); hmax = Math.max(hmax, Math.abs(s.phi)); lee += Math.abs(s.leeway); pit += Math.abs(s.pitch); acc += Math.abs(s.dy - pdy) / dt; n++; }
    pdy = s.dy;
  }
  return { kn: v / n / KN, heel: h / n / D, hmax: hmax / D, lee: lee / n / D, pitch: pit / n / D, acc: acc / n, twa: s.twa / D };
}
const f = (v, d = 1) => (+v).toFixed(d).padStart(5);
const mode = process.argv[2] || 'tablo';
if (mode === 'tablo') {
  for (const [title, twa] of [['ORSA 45°', 45], ['APAZ 90°', 90], ['GENİŞ APAZ 135°', 135]]) {
    console.log(`\n${title}: hız kn / yatma ° (düz su)`); console.log('tekne   ' + [6, 10, 14, 18, 22, 26].map((k) => `${k} kn`.padStart(12)).join(''));
    for (const b of BOATS) console.log(b.id.padEnd(6), ...[6, 10, 14, 18, 22, 26].map((kn) => { const r = run(b, kn, twa); return `${f(r.kn)}/${f(r.heel, 0)}`; }));
  }
  console.log('\nDALGA: 22 kn orsa 50°, ölü deniz 2,0 m / 5,5 s karşıdan: hız, yatma, baş kıç vurma °, dikey ivme m/s²');
  for (const b of BOATS) { const r = run(b, 22, 50, 2.0); console.log(b.id.padEnd(6), f(r.kn), f(r.heel, 0), f(r.pitch, 2), f(r.acc, 2)); }
}
