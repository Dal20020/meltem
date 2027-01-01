// Karşılıklı halatlar: on teknede tramola, kavança, trim, camadan boşlaması ve el hareketleri boyunca hiçbir çift aynı anda aynı yöne gitmez,
// ikisi birden gergin kalmaz, yükü biri alınca öbürü bir iki saniye içinde laçka olur.
import { createBoatState, stepBoat, haulLine, presetSailing, setBoat, BOAT, KN, DEG } from '../../js/physics.js';
import { gergin } from '../../js/halat.js';
import { BOATS, derive } from '../../js/boats.js';
const iz = process.argv[2]; let kotu = 0; const ok = (ad, d, ek = '') => { if (!d) kotu++; if (!d || iz) console.log(d ? 'tamam ' : 'HATA  ', ad, ek); };
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const CIFT = [['mainP', 'mainS'], ['jibP', 'jibS']];
for (const d of BOATS) { const sp = derive(d); setBoat(sp); if (iz && iz !== 'hepsi' && iz !== d.id) continue;
  for (const kn of [7, 14]) for (const el of [0, 1]) { const s = createBoatState(), W = { dir: 0, speed: kn * KN }, env = { seaHs: 0.2, seaDir: Math.PI, windAt: () => W, waveHeight: () => 0 };
    presetSailing(s); s.psi = -60 * DEG; s.u = 1.8; s.tackSide = -1; s.boom = -0.4; s.jib = -0.4; s.autoMain = s.autoJib = s.autoTune = !el;
    let t = 0, hedef = 60; const A = {}; for (const [a, b] of CIFT) A[a] = { ayni: 0, enAyni: 0, gergin: 0, enGergin: 0, bos: 0 };
    s.ciftIzle = (a, b, da, db) => { const q = A[a]; if (!q) return; q.ayni = da * db > 0 && Math.min(Math.abs(da), Math.abs(db)) > 2e-4 ? q.ayni + 1 / 60 : 0; q.enAyni = Math.max(q.enAyni, q.ayni); };
    const git = (sn, f) => { for (let i = 0; i < sn * 60; i++) { if (f) f(1 / 60); const e = wrap(s.twa - hedef * DEG), om = Math.max(-0.35, Math.min(0.35, 1.3 * e)); s.rudderCmd = Math.max(-1, Math.min(1, 3.5 * (om - s.om))); stepBoat(s, env, 1 / 60, t); t += 1 / 60; s.events.length = 0;
      for (const [a, b] of CIFT) { const q = A[a], ga = gergin(s, a), gb = gergin(s, b); q.gergin = ga > 0.5 && gb > 0.5 ? q.gergin + 1 / 60 : 0; if (q.gergin > q.enGergin) { q.enGergin = q.gergin; q.ne = `t ${t.toFixed(1)} ${a} ${s.L[a].toFixed(2)} ${b} ${s.L[b].toFixed(2)} bumba ${(s.boom / DEG).toFixed(0)} flok ${(s.jib / DEG).toFixed(0)}`; } }
      if (iz && Math.round(t * 60) % (iz === 'hepsi' ? 1e9 : 60) === 0) console.log(t.toFixed(0).padStart(4), `rüz ${(s.twa / DEG).toFixed(0)} bumba ${(s.boom / DEG).toFixed(0)} P ${s.L.mainP.toFixed(2)} S ${s.L.mainS.toFixed(2)} ${s.mainKey} ideal ${s.sheetIdeal.toFixed(2)} yaprak ${s.luffMain.toFixed(1)} | flok ${(s.jib / DEG).toFixed(0)} P ${s.L.jibP.toFixed(2)} S ${s.L.jibS.toFixed(2)} hız ${(s.sog / KN).toFixed(1)}`); } };
    const o = (k) => (k === 'mainP' ? 'mainS' : k === 'mainS' ? 'mainP' : k === 'jibP' ? 'jibS' : 'jibP'), laf = `${d.id} ${kn} kn ${el ? 'elle' : 'ekip'}`;
    if (!el) { git(25); const q = () => { const k = s.mainKey, j = s.jib > 0 ? 'jibS' : 'jibP'; return [s.L[o(k)], s.L[o(j)], `${k} ${s.L[k].toFixed(2)} ${o(k)} ${s.L[o(k)].toFixed(2)} ${j} ${s.L[j].toFixed(2)} ${o(j)} ${s.L[o(j)].toFixed(2)} bumba ${(s.boom / DEG).toFixed(0)} hız ${(s.sog / KN).toFixed(1)}`]; };
      const bak = (ad) => { const [a, b, m] = q(); ok(`${laf} ${ad}: boştakiler laçka`, a > 0.9 && b > 0.9, m); };
      bak('seyirde'); for (const [ad, h, sn] of [['orsa', 48, 20], ['tramola', -48, 25], ['tramola geri', 48, 25], ['apaz', 95, 20], ['geniş apaz', 150, 20], ['kavança', -150, 30], ['kavança geri', 150, 30], ['orsaya dönüş', 50, 25]]) { hedef = h; git(sn); for (let i = 0; i < 12 && Math.abs(wrap(s.twa - h * DEG)) > 8 * DEG; i++) git(5); git(6); bak(ad); ok(`${laf} ${ad}: yelken dolu`, s.luffMain < 0.5, `yaprak ${s.luffMain.toFixed(2)} ${q()[2]}`); } }
    else { git(4); for (let tur = 0; tur < 2; tur++) for (const k of ['mainP', 'mainS', 'jibP', 'jibS', 'mainS', 'mainP', 'jibS', 'jibP']) { git(2.5, (dt) => haulLine(s, k, 0.9 * dt)); git(1.5); const z = o(k); ok(`${laf} ${k} sonuna kadar kasılınca ${z} laçka`, s.L[z] > 0.85, `${k} ${s.L[k].toFixed(2)} ${z} ${s.L[z].toFixed(2)} bumba ${(s.boom / DEG).toFixed(0)} flok ${(s.jib / DEG).toFixed(0)}`); if (tur) hedef = -hedef; git(tur ? 12 : 1); } }
    for (const [a] of CIFT) { ok(`${laf} ${a} çifti aynı yöne gitmez`, A[a].enAyni < 0.05, A[a].enAyni.toFixed(2) + ' s'); ok(`${laf} ${a} çifti birden gergin kalmaz`, A[a].enGergin < 1.2, `${A[a].enGergin.toFixed(1)} s ${A[a].ne || ''}`); } } }
console.log(kotu ? `SONUÇ: ${kotu} HATA` : 'SONUÇ: hepsi geçti'); process.exit(kotu ? 1 : 0);
