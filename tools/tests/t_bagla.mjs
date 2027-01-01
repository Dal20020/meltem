// Kıçtan kara bağlanma sınaması (tarayıcı gerekmez): on tekne, değişik rüzgârlar; demir, tornistan, halatlar, bağlı bekleme, ayrılma.
import { createBoatState, stepBoat, presetMoored, setBoat, boatScale, KN, DEG } from '../../js/physics.js';
import { createCatisma } from '../../js/catisma.js';
import { createBagla } from '../../js/bagla.js';
import { BOATS, derive } from '../../js/boats.js';
let kotu = 0; const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)), kis = (x, a, b) => Math.max(a, Math.min(b, x)), H = 1 / 120;
// düz rıhtım: kıyı z = 0'da, kara güneyde; su 0,8 metrede 1 m, üç metreden sonra 4,6 m
const geo = { shore: (x, z) => -z, sd: (x, z) => -z, depth: (x, z) => (z > 0 ? 0 : Math.min(4.6 + 0.02 * -z, -z * 1.6)), kayalik: null };
function kur(spec, kn, yon) {
  const s = createBoatState(), D = derive(spec), W = { dir: yon * DEG, speed: kn * KN, shift: 0 }, org = { x: 0, z: 0 }, G = { s, geo, org, wind: W, t: 0, simT: 0, boat: spec.id, BD: D, mode: 'seyir', moral: 1, aksiyon: null, soz: [], say: (m) => G.soz.push(`${G.t.toFixed(0)}: ${m}`), audioEv() {}, ekip: null, jumpTo(x, z) { s.x = x; s.z = z; }, pilot: null };
  setBoat(D); presetMoored(s); s.moored = false; const c = G.carp = createCatisma({ s, geo, org, zaman: () => G.t, tekneler: () => [], kayalik: () => false, olay: (e) => { G.bagla.carpti(e.hiz); G.carpti = Math.max(G.carpti || 0, e.hiz); } }); c.kur(D); G.bagla = createBagla(G); s.motor.on = true;
  const env = { seaHs: 0.05, seaDir: 0, windAt: () => W, waveHeight: () => 0 }; let q = 0; G.git = (sn, f) => { for (let i = 0; i < sn * 30; i++) { const r = f && f(); if (r) return i / 30; for (let k = 0; k < 4; k++) { stepBoat(s, env, H, G.simT); c.adim(H); G.bagla.fizik(H); G.simT += H; } s.events.length = 0; G.t += 1 / 30; q += 1 / 30; G.bagla.adim(1 / 30); } return sn; }; return G;
}
const YER = 'Hydra'; const mod = await import('../../js/mendirek.js'); Object.assign(mod.YERLER, { Hydra: { liman: 'Hydra', ad: 'Rıhtım', x: 0, z: 0, nx: 0, nz: -1, en: 6.6 } }); for (const k in mod.YERLER) if (k !== YER) delete mod.YERLER[k];
const arg = process.argv.slice(2), sec = arg[0] ? BOATS.filter((b) => arg[0].split(',').includes(b.id)) : BOATS, RUZ = arg[1] ? arg[1].split(';').map((q) => q.split(',').map(Number)) : [[4, 0], [10, 0], [10, 90], [14, 300], [10, 180], [18, 20]];
for (const spec of sec) for (const [kn, yon] of RUZ) {
  const G = kur(spec, kn, yon), { s, bagla: B } = G, L = spec.boy, V = B.V, o = 3.6 * L + 9; s.x = 0; s.z = -o; s.psi = 0.08; let demirT = 0; const iz = [];
  const t = G.git(260, () => {
    const q = B.olc() || { kic: o - L / 2, yan: 0, aci: 0 }, st = V.asama; if (st === 'bagli') return true;
    if (st === 'yok' || st === 'yanas') { s.motor.gaz = -0.12; s.rudderCmd = 0; if (G.aksiyon && G.aksiyon.ad === 'Demir at') { G.aksiyon.f(); demirT = G.t; } }
    else if (st === 'geri') { const e = wrap(q.aci - kis(q.yan * 0.05, -0.4, 0.4)); s.rudderCmd = kis((e * 2.4 + s.om * 3) * (s.u < -0.03 ? 1 : -1), -1, 1); const vh = q.kic > 14 ? 1.1 : q.kic > 6 ? 0.7 : 0.38; s.motor.gaz = kis((-vh - s.u) * 1.1, -0.8, 0.6); } else { s.motor.gaz = 0; s.rudderCmd = 0; }
    if (Math.floor(G.t * 30) % 300 === 0) iz.push(`${st}:${q.kic.toFixed(1)}/${q.yan.toFixed(1)}/${(q.aci / DEG).toFixed(0)}/${s.u.toFixed(2)}`);
  });
  const bag = V.asama === 'bagli'; let r = ''; if (bag) { G.git(60); const q = B.olc(), d = V.demir; let en = 0; const p0 = q.kic; G.git(60, () => { const w = B.olc(); en = Math.max(en, Math.abs(w.kic - p0), Math.abs(w.yan - q.yan)); }); r = `kıç ${q.kic.toFixed(2)} yan ${q.yan.toFixed(2)} açı ${(q.aci / DEG).toFixed(0)} salınım ${en.toFixed(2)} zincir ${d.L.toFixed(1)} çekiş ${d.H.toFixed(0)} taradı ${d.taradi.toFixed(1)} halat ${V.kic.map((k) => k.F.toFixed(0)).join('/')}`; const iyi = q.kic > 0.5 && q.kic < 3.2 && Math.abs(q.yan) < 2.2 && en < 1.2 && Math.abs(q.aci) < 25 * DEG; if (!iyi) kotu++; r = (iyi ? 'iyi ' : 'KÖTÜ ') + r;
    G.soz.length = 0; G.git(0.6); if (!G.aksiyon) { r += ' | düğme yok'; kotu++; } else { G.aksiyon.f(); const t2 = G.git(200, () => { const d2 = V.demir; if (V.asama === 'yok') return true; s.motor.gaz = V.asama === 'ayril' && s.u < 0.8 ? 0.25 : 0; const q2 = B.olc(); s.rudderCmd = q2 ? kis(-(q2.aci * 2 + s.om * 3), -1, 1) * (s.u >= 0 ? 1 : -1) * -1 : 0; void d2; }); if (V.asama !== 'yok') { kotu++; r += ` | AYRILAMADI ${V.asama} L ${V.demir && V.demir.L.toFixed(1)} H ${V.demir && V.demir.H.toFixed(0)}`; } else r += ` | ayrılma ${t2.toFixed(0)} sn`; }
  } else kotu++;
  console.log(`${spec.id} ${kn} kn ${yon}°: ${bag ? `bağlandı ${(t).toFixed(0)} sn` : 'BAĞLANAMADI ' + V.asama} çarpma ${(G.carpti || 0).toFixed(2)} ${r}`); if (!bag || arg[2]) console.log('   ', iz.slice(-16).join(' ')), console.log('   ', G.soz.slice(-8).join(' | '));
}
console.log(kotu ? `SONUÇ: ${kotu} HATA` : 'SONUÇ: hepsi geçti');
