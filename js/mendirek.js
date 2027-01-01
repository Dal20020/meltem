// Mendirekler: kıyı verisinde (55 m'lik ızgara) kaybolan liman yapıları. Egina ve Hydra'nın gerçek düzenine göre yerleştirildi:
//  - Egina: ağız 37°44,62' K 23°25,53' D (noonsite), yatlar kuzey mendireğinin iç yanına kıçtan kara bağlanır (CruisersWiki), feribotlar dış yanına
//    yanaşır, ucunda beyaz Aziz Nikolas şapeli durur; güney mendireği havuzu güneyden kapatır. İç havuz 2,5–5 m.
//  - Hydra: kuzey mendireğinin önü taşlıktır, yatlar güney rıhtımına ya da mendireğin iç yanına bağlanır, doğu rıhtımı gemilerindir (Yacht Digest).
// Uçların tam yeri tahmindir. Biçim kabartmaya işlenir (js/kayalar.js): göz, omurga, dalga siperi ve harita aynı duvarı görür.
// p: dünya ekseninde noktalar (m), kökten uca. en: yarı genişlik. kot: üst kot. ic: iç (liman) yanı, tas: taş dökme dış yan (+1: kökten uca giderken
// sancak, −1: iskele, 0: yok). fener: uçtaki fenerin rengi (A bölgesi: girişte iskelede kırmızı, sancakta yeşil).
export const MENDIREK = [
  { ad: 'Egina kuzey mendireği', p: [[-6388, -10636], [-6500, -10562], [-6556, -10446]], en: 7, kot: 1.45, ic: -1, tas: 0, fener: 'kirmizi', sapel: 1 },
  { ad: 'Egina güney mendireği', p: [[-6142, -10362], [-6330, -10350], [-6496, -10376]], en: 4.5, kot: 1.55, ic: 1, tas: -1, fener: 'yesil' },
  { ad: 'Hydra mendireği', p: [[-3120, 33170], [-3062, 33147], [-3020, 33141]], en: 5, kot: 1.5, ic: 1, tas: -1, fener: 'yesil' },
];
// taranmış liman havuzu: [x, z, yarıçap, derinlik]. Dip buradan derinse yükseltilir.
export const HAVUZ = [[-6330, -10470, 190, 4.6], [-6460, -10440, 120, 5.4], [-6560, -10380, 120, 7.5]];
export const PARCA = [];
for (const m of MENDIREK) for (let i = 0; i + 1 < m.p.length; i++) { const [a, b] = [m.p[i], m.p[i + 1]], L = Math.hypot(b[0] - a[0], b[1] - a[1]); PARCA.push({ m, i, son: i + 2 === m.p.length, ax: a[0], az: a[1], bx: b[0], bz: b[1], x: (a[0] + b[0]) / 2, z: (a[1] + b[1]) / 2, a: L / 2, b: m.en, ux: (b[0] - a[0]) / L, uz: (b[1] - a[1]) / L, kot: m.kot, tas: m.tas }); }
// bağlama yerleri: rıhtım kenarı, denize doğru dik (nx, nz). en: boş bırakılan yer. zincir: rıhtımdan bu kadar açıkta dipte eski zincir (m)
export const YERLER = {
  Zea: { liman: 'Zea', ad: 'Zea Marina', x: 12990, z: -31554, nx: 0.447, nz: -0.894, en: 6.6 },
  Egina: { liman: 'Egina', ad: 'Egina, kuzey rıhtımı', x: -6452.2, z: -10585.6, nx: 0.551, nz: 0.834, en: 6.6 },
  Poros: { liman: 'Poros', ad: 'Poros, kuzey rıhtımı', x: -4188, z: 16593.2, nx: -0.068, nz: -0.998, en: 6.6, zincir: 30 },
  Hydra: { liman: 'Hydra', ad: 'Hydra, güney rıhtımı', x: -2999, z: 33359, nx: 0.03, nz: -1, en: 6.6 },
};
// mendirek kenarına uzaklık (m, içinde eksi)
export function mendirekUz(x, z, menzil = 900) { let m = 1e9; for (const k of PARCA) { const dx = x - k.x, dz = z - k.z; if (Math.abs(dx) > k.a + menzil || Math.abs(dz) > k.a + menzil) continue; const q = dx * k.ux + dz * k.uz, r = dz * k.ux - dx * k.uz, d = Math.hypot(Math.max(Math.abs(q) - k.a, 0), r) - k.b; if (d < m) m = d; } return m; }
// (x, z)'den (ux, uz) yönünde giden ışın t metreden önce bir mendireğe çarpıyorsa çarptığı uzaklık
export function mendirekIsin(x, z, ux, uz, t) { for (const k of PARCA) { const rx = k.x - x, rz = k.z - z, o = rx * ux + rz * uz; if (o < -k.a || o - k.a > t || Math.abs(rx * uz - rz * ux) > k.a) continue; const ex = k.bx - k.ax, ez = k.bz - k.az, D = ux * ez - uz * ex; if (Math.abs(D) < 1e-6) continue; const wx = k.ax - x, wz = k.az - z, s = (wx * ez - wz * ex) / D, q = (wx * uz - wz * ux) / D; if (s > 0 && s < t && q >= 0 && q <= 1) t = s; } return t; }
