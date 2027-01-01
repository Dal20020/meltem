// Çatışma ve oturma: tekne gerçek kütlesiyle çarpar, döner, yatar. Bütün büyüklükler gerçek birimdedir (m, kg, N·s).
//  - gövde: su kesimi çevresinde noktalar; başka tekneye, rıhtıma, kayalık kıyıya ve şamandıraya değince itme + sürtünme darbesi (Coulomb)
//  - salma ve dümen palası: dibe değince taban onu yaylı bir zemin gibi taşır; tekne yükselir, sürtünmeyle durur, başı dalar, yana yatar
//  - öteki yelkenliler Denizde Çatışmayı Önleme Tüzüğü'nün 12, 13, 16 ve 17. kurallarına uyar
// Sonuç hız değişimidir: physics.js'deki u, v, om, dphi, dpitch, dy doğrudan değişir.
import { clamp } from './lib.js';
import { HULL, halfBeam, zOfS } from './hull.js';
import { BOAT, boatScale } from './physics.js';
import { boatById } from './boats.js';

const G9 = 9.81, sarA = (a) => Math.atan2(Math.sin(a), Math.cos(a));
// başka teknelerin su üstü biçimi: ortası dolgun, başı sivri, kıçı kesik (yarı en, t: kıç 0 … baş 1)
const bicim = (t) => t <= 0 || t >= 1 ? 0 : t < 0.42 ? 0.80 + 0.20 * Math.sin(t / 0.42 * Math.PI / 2) : Math.pow(Math.cos((t - 0.42) / 0.58 * Math.PI / 2), 0.62);

export function createCatisma(o) {
  // o: { s, geo, org, olay(e), tekneler(x, z, R): [x, z, en, boy, açı] bağlı tekneler, gem() }
  const s = o.s; let B = null, K = 1, m = 1, Iz = 1, Ix = 1, Iy = 1, L = 7.6, en = 2.5, sc = 1.6, P = [], hb = null, KP = [], kiyiT = 0, kiyi = 999, sonDip = 0, bagT = 0, bagli = [];
  const st = { karada: 0, dipT: 0, sert: 0, zemin: '', surt: 0, son: {} };      // karada: salmanın taşıdığı ağırlık oranı

  function kur(BD) {
    B = BOAT; K = boatScale(); m = (B.mass + B.crewMass) * K * K * K; const k5 = Math.pow(K, 5); Iz = B.Izz * k5; Ix = B.Ixx * k5; Iy = (B.mass + B.crewMass) * 6.8 * k5; const [kx, , kz] = BD.k; L = BD.spec.boy; en = BD.spec.en; sc = BD.spec.sc;
    P = []; for (let i = 0; i <= 12; i++) { const q = i / 12, a = -zOfS(q) * kz, b = halfBeam(Math.min(0.995, Math.max(0.005, q))) * kx; if (b < 0.06) P.push([a, 0]); else P.push([a, b], [a, -b]); } P.push([-zOfS(1) * kz + 0.04, 0]);
    hb = (a) => { const q = (HULL.zStern + a / kz) / HULL.len; return q <= 0 || q >= 1 ? 0 : halfBeam(q) * kx; };
    // dibe değen yerler: salmanın önü, ortası, arkası; dümen palasının ucu; baş bodoslama. [ileri, yan, derinlik]
    const cift = BD.id === 'b65', kf = BD.spec.look.salma === 'uzun' || BD.id === 'b86' || BD.id === 'b125' ? 0.30 : 0.13; KP = cift ? [[0.05 * L, 0.24 * en, sc], [0.05 * L, -0.24 * en, sc], [-0.42 * L, 0, sc * 0.86]] : [[(0.02 + kf * 0.5) * L, 0, sc * (kf > 0.2 ? 0.80 : 0.97)], [0.02 * L, 0, sc], [(0.02 - kf * 0.5) * L, 0, sc], [-0.40 * L, 0, sc * 0.74]]; KP.push([0.40 * L, 0, 0.22]);
    st.karada = 0; kiyiT = 0;
  }
  const dunya = (a, b) => { const S = Math.sin(s.psi), C = Math.cos(s.psi); return [s.x + S * a + C * b, s.z - C * a + S * b]; };
  // dünya ekseninde darbe (Jx, Jz) teknenin (a ileri, b sancak) noktasına, yüksekliği h (ağırlık merkezine göre)
  function darbe(Jx, Jz, a, b, h) {
    const S = Math.sin(s.psi), C = Math.cos(s.psi), Jf = Jx * S - Jz * C, Jr = Jx * C + Jz * S;
    s.u += Jf / (m * 1.08); s.v += Jr / (m * 1.6); s.om += (a * Jr - b * Jf) / Iz; s.dphi = clamp(s.dphi + Jr * h / Ix, -1.6, 1.6); s.dpitch = clamp(s.dpitch - Jf * h / Iy * 0.5, -0.8, 0.8);
  }
  const hizi = (a, b) => { const S = Math.sin(s.psi), C = Math.cos(s.psi), f = s.u - b * s.om, r = s.v + a * s.om; return [S * f + C * r, -C * f + S * r]; };
  // noktanın normal yönündeki etkin kütlesinin tersi
  const tersK = (nx, nz, a, b) => { const S = Math.sin(s.psi), C = Math.cos(s.psi), nf = nx * S - nz * C, nr = nx * C + nz * S, k = a * nr - b * nf; return nf * nf / (m * 1.08) + nr * nr / (m * 1.6) + k * k / Iz; };
  // değme: n karşıdan bize; giris iç içe girme; Q karşı cismin hızı ve ters kütlesi { vx, vz, ters, uygula(Jx, Jz) }
  function temas(a, b, nx, nz, giris, Q, e, mu, h) {
    const [vx, vz] = hizi(a, b), dx = vx - Q.vx, dz = vz - Q.vz, vn = dx * nx + dz * nz, k1 = tersK(nx, nz, a, b), k = k1 + Q.ters; let siddet = 0;
    if (vn < 0) {
      const j = -(1 + (vn < -0.35 ? e : 0)) * vn / k, tx = dx - nx * vn, tz = dz - nz * vn, tl = Math.hypot(tx, tz); let Jx = nx * j, Jz = nz * j; if (tl > 1e-3) { const jt = Math.min(mu * j, tl / (tersK(tx / tl, tz / tl, a, b) + Q.ters)); Jx -= tx / tl * jt; Jz -= tz / tl * jt; }
      darbe(Jx, Jz, a, b, h); if (Q.uygula) Q.uygula(-Jx, -Jz); siddet = -vn;
    }
    const pay = k1 / k, g = Math.min(giris, 0.6) * 0.5; s.x += nx * g * pay; s.z += nz * g * pay; if (Q.it) Q.it(-nx * g * (1 - pay), -nz * g * (1 - pay)); return siddet;
  }
  // iki gövde: bizim noktalarımız onun biçiminde, onun noktaları bizimkinde. en derin değme döner
  function govdeler(T) {      // T: { x, z, psi, L, en }
    const S = Math.sin(T.psi), C = Math.cos(T.psi), yari = T.en / 2; let g = 0, R = null; const w = (t) => yari * bicim(t / T.L + 0.5);
    for (const [a, b] of P) { const [px, pz] = dunya(a, b), dx = px - T.x, dz = pz - T.z, t = dx * S - dz * C, u = dx * C + dz * S, h = w(t); if (h <= 0 || Math.abs(u) >= h) continue; const d1 = h - Math.abs(u), d2 = Math.min(T.L / 2 - t, T.L / 2 + t), d = Math.min(d1, d2 + 0.02); if (d > g) { g = d; const eg = (w(t + 0.1) - w(t - 0.1)) / 0.2, sg = Math.sign(u) || 1; let nf, nr; if (d2 < d1 * 0.7 && t < 0) { nf = -1; nr = 0; } else { nf = -eg; nr = sg; } const l = Math.hypot(nf, nr); nf /= l; nr /= l; R = { a, b, nx: S * nf + C * nr, nz: -C * nf + S * nr, g: d }; } }
    const S1 = Math.sin(s.psi), C1 = Math.cos(s.psi); for (let i = 0; i <= 10; i++) for (const y of i === 10 ? [0] : [-1, 1]) { const q = i / 10, t = (q - 0.5) * T.L * 0.995, u = y * w(t * 0.999), px = T.x + S * t + C * u, pz = T.z - C * t + S * u, dx = px - s.x, dz = pz - s.z, a = dx * S1 - dz * C1, b = dx * C1 + dz * S1, h = hb(a); if (h <= 0 || Math.abs(b) >= h) continue; const d = h - Math.abs(b); if (d > g) { g = d; const eg = (hb(a + 0.1) - hb(a - 0.1)) / 0.2, sg = Math.sign(b) || 1, l = Math.hypot(eg, 1), nf = eg / l, nr = -sg / l; R = { a, b, nx: S1 * nf + C1 * nr, nz: -C1 * nf + S1 * nr, g: d }; } }
    return R;
  }
  const bildir = (ne, hiz, ek) => { const t = o.zaman(); if (hiz < 0.10 || t - (st.son[ne] || -9) < (hiz > 0.8 ? 1.2 : 3.5)) return; st.son[ne] = t; o.olay({ type: 'carpti', ne, hiz, ...ek }); };

  // denizdeki öteki yelkenliler (world.js): kütleleri boylarının küpüyle; darbeden sonra dümen suyunda savrulup yola dönerler
  function denizdekiler(ai) {
    for (const b of ai) {
      if (b.gizli) continue; const q = boatById(b.id).spec || boatById(b.id), T = { x: b.x, z: b.z, psi: b.psi, L: q.boy, en: q.en }; if (Math.hypot(b.x - s.x, b.z - s.z) > (T.L + L) / 2 + 0.6) continue; const R = govdeler(T); if (!R) continue;
      const mb = q.dep + 160, Ib = mb * T.L * T.L / 13, [px, pz] = dunya(R.a, R.b), rx = px - b.x, rz = pz - b.z, V = Math.sin(b.psi) * (b.hizi || 0) + (b.cx || 0), W = -Math.cos(b.psi) * (b.hizi || 0) + (b.cz || 0), kk = rx * R.nz - rz * R.nx, ters = 1 / (mb * 1.3) + kk * kk / Ib;
      const h = temas(R.a, R.b, R.nx, R.nz, R.g, { vx: V - (b.com || 0) * rz, vz: W + (b.com || 0) * rx, ters, uygula(Jx, Jz) { b.cx = (b.cx || 0) + Jx / (mb * 1.3); b.cz = (b.cz || 0) + Jz / (mb * 1.3); b.com = clamp((b.com || 0) + (rx * Jz - rz * Jx) / Ib, -1.2, 1.2); b.heel += clamp((Jx * Math.cos(b.psi) + Jz * Math.sin(b.psi)) / mb * 0.10, -0.25, 0.25); b.sars = 6; }, it(x, z) { b.x += x; b.z += z; } }, 0.12, 0.28, 0.35 * K);
      bildir('tekne', h, { ad: boatById(b.id).ad, i: ai.indexOf(b) });
    }
  }
  // gemiler: kütlesi sonsuz sayılır, kendi hızıyla sürükler
  let gemT = -9, gemi = []; function gemilerle(ax, az) { if (!o.gemiler) return; if (o.zaman() - gemT > 0.5 || gemT > o.zaman()) { gemT = o.zaman(); gemi = o.gemiler(ax, az, 60); } for (const g of gemi) { const T = { x: g.x - o.org.x, z: g.z - o.org.z, psi: g.psi, L: g.L, en: g.en }; if (Math.hypot(T.x - s.x, T.z - s.z) > (T.L + L) / 2 + 1) continue; const R = govdeler(T); if (R) bildir('gemi', temas(R.a, R.b, R.nx, R.nz, R.g, { vx: Math.sin(g.psi) * g.v, vz: -Math.cos(g.psi) * g.v, ters: 0 }, 0.15, 0.3, 0.4 * K), { ad: g.T.ad }); } }
  // bağlı tekneler ve rıhtım: yerinden oynamaz; usturmaça varmış gibi yumuşak
  const SABIT = { vx: 0, vz: 0, ters: 0 };
  function baglilar(ax, az) { if (o.zaman() - bagT > 0.2 || bagT > o.zaman()) { bagT = o.zaman(); bagli = o.tekneler(ax, az, L / 2 + 38); } for (const t of bagli) { if (Math.hypot(t[0] - ax, t[1] - az) > (t[3] + L) / 2 + 0.5) continue; const R = govdeler({ x: t[0] - o.org.x, z: t[1] - o.org.z, psi: Math.PI - t[4], L: t[3], en: t[2] }); if (R) bildir('bagli', temas(R.a, R.b, R.nx, R.nz, R.g, SABIT, 0.10, 0.25, 0.35 * K)); } }
  function kiyida(ax, az) {
    const g = o.geo; let en_ = null, eg = 0; for (const [a, b] of P) { const [px, pz] = dunya(a, b), d = g.shore(px + o.org.x, pz + o.org.z); if (d < 0.05 && 0.05 - d > eg) { eg = 0.05 - d; en_ = [a, b, px + o.org.x, pz + o.org.z]; } } if (!en_) return;
    const [a, b, x, z] = en_, nx = g.shore(x + 1.2, z) - g.shore(x - 1.2, z), nz = g.shore(x, z + 1.2) - g.shore(x, z - 1.2), l = Math.hypot(nx, nz) || 1, dik = g.depth(x + nx / l * 1.6, z + nz / l * 1.6) > 1.0; bildir(dik ? 'rihtim' : 'kaya', temas(a, b, nx / l, nz / l, eg, SABIT, dik ? 0.12 : 0.08, dik ? 0.35 : 0.6, 0.25 * K)); void ax; void az;
  }
  // salma, dümen, bodoslama: taban yaylı ve sönümlü; sürtünme hızı kesebilir ama ters çeviremez
  function dipte(ax, az, dt, su) {
    const g = o.geo, cp = Math.cos(s.phi), sp = Math.sin(s.phi), kayalik = o.kayalik(ax, az), k = m * G9 / (kayalik ? 0.018 : 0.05), c = 2 * Math.sqrt(k * m * 1.9) * 0.55; let top = 0, enH = 0, x0 = 0;
    for (let i = 0; i < KP.length; i++) {
      const [a, b0, d0] = KP[i], b = b0 * cp - d0 * sp, [px, pz] = dunya(a, b), X = px + o.org.x, Z = pz + o.org.z, dip = g.depth(X, Z), yk = s.y + Math.sin(s.pitch) * a - d0 * cp - b0 * sp, giris = -dip - yk; if (giris <= 0) continue;
      const vy = s.dy + s.dpitch * a, N = Math.min(m * G9 * 4, Math.max(0, k * giris - c * vy)), gx = (g.depth(X + 1.5, Z) - g.depth(X - 1.5, Z)) / 3, gz = (g.depth(X, Z + 1.5) - g.depth(X, Z - 1.5)) / 3, gl = Math.hypot(gx, gz), eg = Math.min(gl, 1.6), J = N * dt; top += N;
      s.dy += J / (m * 1.9); s.dpitch = clamp(s.dpitch + J * a / Iy, -0.8, 0.8); s.dphi = clamp(s.dphi - J * b / Ix, -1.2, 1.2);
      const [vx, vz] = hizi(a, b), v = Math.hypot(vx, vz), mu = kayalik ? 0.50 : 0.62; let Jx = gl > 1e-4 ? gx / gl * eg * J : 0, Jz = gl > 1e-4 ? gz / gl * eg * J : 0; if (v > 1e-3) { const jt = Math.min(mu * J, v / (tersK(vx / v, vz / v, a, b))); Jx -= vx / v * jt; Jz -= vz / v * jt; } darbe(Jx, Jz, a, b, -d0);
      if (v > enH) { enH = v; x0 = i; }
    }
    st.karada += ((top > 0 ? Math.min(1.5, top / (m * G9)) : 0) - st.karada) * Math.min(1, dt * 3); if (top > 0) { st.dipT = o.zaman(); if (o.zaman() - sonDip > 3 && enH > 0.05) o.olay({ type: 'oturdu', hiz: enH, kaya: kayalik, dumen: KP.length > 4 && x0 === 3, bas: x0 === KP.length - 1, kum: !kayalik }); if (enH > 0.05) { sonDip = o.zaman(); st.surt = Math.min(1, enH * 0.6); } } else st.surt = 0; void su;
  }

  return {
    st, kur, govdeler, dunya, darbe, hizi, kutle: () => m,
    // her fizik adımından sonra (1/120 s)
    adim(dt, ai, marks) {
      if (!B) return; const ax = s.x + o.org.x, az = s.z + o.org.z; if (ai) denizdekiler(ai); gemilerle(ax, az);
      // şamandıralar: 60 kg'lık yüzen top, tonozuna yaylı
      if (marks) for (const q of marks) { const dx = s.x - q[0] - (q.ox || 0), dz = s.z - q[1] - (q.oz || 0); if (Math.hypot(dx, dz) > L / 2 + 1) continue; const S = Math.sin(s.psi), C = Math.cos(s.psi), a = -(dx * S - dz * C), b = -(dx * C + dz * S), h = hb(a), r = 0.45; if (h <= 0 && a < L / 2 && a > -L / 2) continue; const uc = a > 0 ? Math.max(0, a - L / 2 + 0.2) : 0; if (Math.abs(b) > h + r || uc > r) continue; const sg = Math.sign(b) || 1, nx = -sg * C, nz = -sg * S; bildir('samandira', temas(clamp(a, -L / 2, L / 2), sg * h, nx, nz, 0, { vx: q.vx || 0, vz: q.vz || 0, ters: 1 / 60, uygula(Jx, Jz) { q.vx = clamp((q.vx || 0) + Jx / 60, -4, 4); q.vz = clamp((q.vz || 0) + Jz / 60, -4, 4); } }, 0.3, 0.15, 0.1)); q.ox = (q.ox || 0) - nx * (h + r - Math.abs(b)); q.oz = (q.oz || 0) - nz * (h + r - Math.abs(b)); }
      if (s.moored) { st.karada = 0; return; } kiyiT -= dt; if (kiyiT <= 0) { kiyi = o.geo.shore(ax, az); kiyiT = clamp((kiyi - L) / 12, 0.05, 4); st.kiyi = kiyi; } if (kiyi > 420) { st.karada = 0; return; }
      if (kiyi < L + 6) kiyida(ax, az); if (o.geo.depth(ax, az) < sc + 3.5 || kiyi < 40) dipte(ax, az, dt); else { st.karada *= 1 - Math.min(1, dt * 3); st.surt = 0; } if (kiyi < L + 42) baglilar(ax, az);
    },
    samandira(q, dt) { if (!q.ox && !q.oz && !q.vx && !q.vz) return; q.vx = ((q.vx || 0) - (q.ox || 0) * 0.5 * dt) * Math.exp(-dt * 0.9); q.vz = ((q.vz || 0) - (q.oz || 0) * 0.5 * dt) * Math.exp(-dt * 0.9); q.ox = clamp((q.ox || 0) + q.vx * dt, -6, 6); q.oz = clamp((q.oz || 0) + q.vz * dt, -6, 6); },
  };
}

// ---- yol verme ----
// A, B: { x, z, psi, v (m/s), L, r: rüzgârın geldiği yan (+1 sancak kontra, -1 iskele kontra), wdir }
// dönen: { t, d } en yakın geçiş; veren: 'A' | 'B'; kural: 'yetisen' | 'kontra' | 'ruzgarustu'
export function yolHakki(A, B) {
  const vx = Math.sin(A.psi) * A.v - Math.sin(B.psi) * B.v, vz = -Math.cos(A.psi) * A.v + Math.cos(B.psi) * B.v, dx = B.x - A.x, dz = B.z - A.z, vv = vx * vx + vz * vz, t = vv > 1e-4 ? (dx * vx + dz * vz) / vv : -1, u = Math.max(0, t), d = Math.hypot(dx - vx * u, dz - vz * u), uz = Math.hypot(dx, dz);
  const kB = Math.abs(sarA(Math.atan2(dx, -dz) - A.psi)), kA = Math.abs(sarA(Math.atan2(-dx, dz) - B.psi));      // B'nin A'dan kerterizi, A'nın B'den kerterizi
  let veren, kural; if (!!A.mot !== !!B.mot && !(kA > 1.963 && A.v > B.v * 1.04) && !(kB > 1.963 && B.v > A.v * 1.04)) { veren = A.mot ? 'A' : 'B'; kural = 'motor'; } else if (kA > 1.963 && A.v > B.v * 1.04) { veren = 'A'; kural = 'yetisen'; } else if (kB > 1.963 && B.v > A.v * 1.04) { veren = 'B'; kural = 'yetisen'; } else if (A.r !== B.r) { veren = A.r < 0 ? 'A' : 'B'; kural = 'kontra'; } else { const w = dx * Math.sin(A.wdir) - dz * Math.cos(A.wdir); veren = w > 0 ? 'B' : 'A'; kural = 'ruzgarustu'; }
  return { t, d, uz, veren, kural, kB: sarA(Math.atan2(dx, -dz) - A.psi) };
}
// A'nın B'ye yol vermek için kıracağı rota: önce küçük sapma, B'nin pruvasından geçmek pahalı, orsaya 42 dereceden fazla girilmez
export function kacis(A, B, guven, dip) {
  let en = null; for (const d of [0, 0.35, -0.35, 0.7, -0.7, 1.05, -1.05, 1.5, -1.5, 2.1, -2.1]) {
    const psi = A.psi + d, ra = Math.abs(sarA(A.wdir - psi)); let c = Math.abs(d) * 14; if (ra < 0.73) c += 400; if (ra > 2.95) c += 25; const r2 = sarA(A.wdir - psi) >= 0 ? 1 : -1; if (r2 !== A.r) c += 16;
    let mn = 1e9, on = false; for (let t = 4; t <= 72; t += 4) { const ax = A.x + Math.sin(psi) * A.v * t, az = A.z - Math.cos(psi) * A.v * t, bx = B.x + Math.sin(B.psi) * B.v * t, bz = B.z - Math.cos(B.psi) * B.v * t, u = Math.hypot(ax - bx, az - bz); if (u < mn) { mn = u; on = (ax - bx) * Math.sin(B.psi) - (az - bz) * Math.cos(B.psi) > 0; } if (dip && t % 12 === 0 && dip(ax, az)) c += 260 / t * 12; }
    if (mn < guven) c += (guven - mn) * 9 + 60; if (on && mn < guven * 2.2) c += 40; if (!en || c < en.c) en = { psi, c, mn };
  } return en;
}
