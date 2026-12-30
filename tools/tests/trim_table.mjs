// Halat etki tablosu: her ince ayar halatı tek başına 0 ve 1 yapıldığında durağan seyirde
// hız, yatma, dümen açısı ve (orsada) VMG ne kadar değişiyor?
//   node tools/tests/trim_table.mjs [physics.js yolu] [kısa]
// Dümeni bir otopilot tutar (gerçek rüzgâr açısı sabit); ıskotaları mürettebat trim eder.
import { pathToFileURL } from 'node:url';
import path from 'node:path';

const file = process.argv[2] && process.argv[2].endsWith('.js') ? process.argv[2] : path.join(path.dirname(new URL(import.meta.url).pathname), '..', '..', 'js', 'physics.js');
const P = await import(pathToFileURL(path.resolve(file)).href);
const { KN, DEG, createBoatState, stepBoat, presetSailing } = P;

const BASE = { vang: 0.3, backstay: 0.3, outhaul: 0.5, cunningham: 0.2, traveler: 0 };
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

export function run(twsKn, twaDeg, lines, opt = {}) {
  const s = createBoatState();
  presetSailing(s);
  Object.assign(s.L, BASE, lines);
  s.autoMain = opt.autoMain !== false; s.autoJib = true; s.autoTune = !!opt.autoTune;
  if (opt.sheet !== undefined) { s.autoMain = false; s.L.mainSheet = opt.sheet; }
  const env = { windAt: () => ({ speed: twsKn * KN, dir: 0 }), waveHeight: () => 0, seaHs: 0, seaDir: 0 };
  s.psi = -twaDeg * DEG; s.u = 2.5;
  const dt = 1 / 60, T = opt.T || 80, avgFrom = T - 20;
  let n = 0, kn = 0, heel = 0, rud = 0, vmg = 0, lee = 0, luff = 0, tw = 0, dep = 0, dr = 0, twa = 0;
  for (let t = 0; t < T; t += dt) {
    const err = wrap(-twaDeg * DEG - s.psi);
    s.rudderCmd = Math.max(-1, Math.min(1, 2.2 * err - 1.6 * s.om));
    stepBoat(s, env, dt, t);
    s.events.length = 0;
    if (t >= avgFrom) { n++; kn += s.sog / KN; heel += Math.abs(s.phi) / DEG; rud += s.rudder; vmg += s.vmg / KN; lee += Math.abs(s.leeway) / DEG; luff += Math.max(s.luffMain, s.luffJib); tw += s.twist; dep += s.depthMain; dr += s.draft; twa += Math.abs(s.twa) / DEG; }
  }
  // dümen: + değer orsa kaçmayı (rüzgâra dönme eğilimini) karşılamak için tutulan açı
  return { kn: kn / n, heel: heel / n, rud: -(rud / n) * 34 * Math.sign(twaDeg || 1), vmg: vmg / n, lee: lee / n, luff: luff / n, twist: tw / n, depth: dep / n * 100, draft: dr / n * 100, twa: twa / n, L: { ...s.L } };
}

// orsada en iyi VMG: açı taranır
export function bestVmg(twsKn, lines, opt) {
  let best = null;
  for (let a = 34; a <= 56; a += 2) { const r = run(twsKn, a, lines, opt); if (!best || r.vmg > best.vmg) best = { ...r, at: a }; }
  return best;
}

const f = (x, d = 1) => (x >= 0 ? ' ' : '') + x.toFixed(d);
const d = (x, d = 1) => (x >= 0 ? '+' : '') + x.toFixed(d);
if (process.argv[1] && process.argv[1].endsWith('trim_table.mjs')) {
  const short = process.argv.includes('kısa') || process.argv.includes('kisa');
  const cases = short ? [[6, 45, 0.19], [6, 110], [11, 42, 0.19], [11, 100], [16, 42, 0.19], [20, 42, 0.19]] : [[6, 45, 0.19], [6, 110], [11, 42], [11, 42, 0.19], [11, 75], [11, 100], [11, 150], [16, 42], [16, 42, 0.19], [20, 42, 0.19], [20, 110], [20, 150]];
  for (const [w, a, sheet] of cases) {
    const opt = sheet === undefined ? {} : { sheet };
    const b = run(w, a, {}, opt);
    console.log(`\n== ${w} kn, rüzgâr açısı ${a}°${sheet === undefined ? '' : ' (ana ıskota sabit)'} ==  temel: ${f(b.kn)} kn  yatma ${f(b.heel, 0)}°  dümen ${f(b.rud, 0)}°  düşme ${f(b.lee, 0)}°  burkulma ${f(b.twist, 0)}°  torba %${b.depth.toFixed(0)}  torba yeri %${b.draft.toFixed(0)}${b.luff > 0.3 ? '  (yapraklıyor)' : ''}`);
    for (const k of Object.keys(BASE)) {
      const r = [0, 0.5, 1].map((v) => run(w, a, { [k]: v }, opt));
      const kn = r.map((x) => x.kn), heel = r.map((x) => x.heel), rud = r.map((x) => x.rud);
      const span = Math.max(...kn) - Math.min(...kn), sh = Math.max(...heel) - Math.min(...heel), sr = Math.max(...rud) - Math.min(...rud);
      const mark = span >= 0.3 || sh >= 4 || sr >= 3 ? 'BELİRGİN' : span >= 0.12 || sh >= 2 || sr >= 1.5 ? 'hafif' : 'yok gibi';
      console.log(`  ${k.padEnd(10)} 0·½·1:  hız ${kn.map((x) => x.toFixed(2)).join(' ')}  yatma ${heel.map((x) => x.toFixed(0)).join(' ')}  dümen ${rud.map((x) => x.toFixed(0)).join(' ')}  burk ${r.map((x) => x.twist.toFixed(0)).join(' ')}  torba ${r.map((x) => x.depth.toFixed(0)).join(' ')}   ${mark}`);
    }
  }
  if (!short) {
    console.log('\n== Orsada en iyi VMG (açı taranır) ==');
    for (const w of [6, 11, 16, 20]) {
      const full = bestVmg(w, { backstay: 0, outhaul: 0, cunningham: 0 }), flat = bestVmg(w, { backstay: 1, outhaul: 1, cunningham: 1 }), crew = bestVmg(w, {}, { autoTune: true });
      console.log(`  ${String(w).padStart(2)} kn  torbalı: VMG ${f(full.vmg, 2)} @${full.at}° yatma ${f(full.heel, 0)}°   düz: VMG ${f(flat.vmg, 2)} @${flat.at}° yatma ${f(flat.heel, 0)}°   mürettebat: VMG ${f(crew.vmg, 2)} @${crew.at}° yatma ${f(crew.heel, 0)}°`);
    }
  }
}
