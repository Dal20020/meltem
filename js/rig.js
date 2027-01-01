// Hareketli arma: yelkenler (torba, burkulma, yapraklama, camadan, sarma), bumba, bütün halatlar,
// kurdeleler, rüzgâr göstergesi, bayrak. Işın izleme için yelken üçgenlerini de her karede günceller.
import { THREE, U, lerp, clamp, smoothstep, placeBetween } from './lib.js';
import { RIG, deckY } from './boatmodel.js';
import { sOfZ, sheerY, halfBeam, zOfS } from './hull.js';
import { createBalon } from './balonciz.js';
import { REEF_MARK, acM, BOAT, DEG } from './physics.js';

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
// Arma ölçüleri tekneye göre değişir (boatmodel.js setRig): yaka vektörleri her tekne kurulurken yeniden hesaplanır.
let LUFF = sub(RIG.mainHead, RIG.mainTack), JLUFF = sub(RIG.jibHead, RIG.jibTack);
const mainChord = (v) => RIG.mainFoot * (1 - v) + RIG.roach * Math.sin(Math.PI * v) * (1 - 0.35 * v) + RIG.headW * v;
const jibChord = (v) => Math.max(0.03, RIG.jibFoot * Math.pow(1 - v, 0.95) - 0.10 * Math.sin(Math.PI * v));
function camberProfile(u, draft) { const a = draft / (1 - draft); return Math.pow(u, a) * (1 - u) / (Math.pow(a / (1 + a), a) / (1 + a)); }

// ana yelken yüzeyi: u orsa yakası(0) -> güngörmez(1), v altabaşo(0) -> tepe(1) (tam yelkene göre)
function mainPoint(u, v, st, o) {
  const drop = st.drop, vv = (v - drop) / Math.max(1e-3, 1 - drop);
  const c = mainChord(v), ang = st.boom + st.twist * Math.pow(Math.max(vv, 0), 1.2) * st.side;
  const sn = Math.sin(ang), cs = Math.cos(ang);
  const lx = RIG.mainTack[0] + LUFF[0] * (v - drop), ly = RIG.mainTack[1] + LUFF[1] * (v - drop), lz = RIG.mainTack[2] + LUFF[2] * (v - drop);
  // torba: etekte altabaşo, yukarıda direk eğimi belirler; tepeye doğru incelir
  const vq = clamp(vv, 0, 1), dv = lerp(st.depthLow * 0.9, st.depthUp * (0.62 + 0.38 * Math.sin(Math.PI * vq)), smoothstep(0.0, 0.42, vq));
  let d = dv * c * camberProfile(u, st.draft) * st.camber;
  d += st.luff * 0.09 * c * (0.25 + 0.75 * u) * Math.sin(6.2832 * (2.1 * u - 4.6 * st.t) + v * 9.0) * (0.6 + 0.4 * Math.sin(st.t * 13.0 + v * 5.0));
  // orsa yakası gevşekse yakadan geriye uzanan yatay kırışıklar (kaningam ya da mandar gerilince kaybolur)
  if (st.wrinkle > 0.01) { const q = u / 0.085; d += st.wrinkle * 0.028 * q * Math.exp(1 - q) * Math.sin(6.2832 * (13 * vq - 1.4 * u)) * (0.4 + 0.6 * Math.sin(Math.PI * vq)); }
  o[0] = lx + c * u * sn + cs * d;
  o[1] = ly + st.reefSlack * 0.32 * u * (1 - vq) * (1 - vq) - 0.02 * u * (1 - vv) + Math.sin(st.lift) * c * u * Math.pow(1 - vq, 1.5);
  o[2] = lz + c * u * cs - sn * d;
  return o;
}
function jibPoint(u, v, st, o) {
  const c = jibChord(v) * st.out, ang = st.jib + st.jtwist * v * st.jside;
  const sn = Math.sin(ang), cs = Math.cos(ang);
  const lx = RIG.jibTack[0] + JLUFF[0] * v, ly = RIG.jibTack[1] + JLUFF[1] * v, lz = RIG.jibTack[2] + JLUFF[2] * v;
  let d = st.jdepth * c * camberProfile(u, 0.38) * (0.5 + 0.5 * Math.sin(Math.PI * v) + st.jfoot * 0.75 * (1 - v) * (1 - v)) * st.jcamber;
  d += st.jluff * 0.10 * c * (0.2 + 0.8 * u) * Math.sin(6.2832 * (2.4 * u - 5.2 * st.t) + v * 11.0) * (0.6 + 0.4 * Math.sin(st.t * 15.0 + v * 4.0));
  o[0] = lx + c * u * sn + cs * d;
  o[1] = ly + 0.115 * c * u * (1 - v);
  o[2] = lz + c * u * cs - sn * d;
  return o;
}

function sailMesh(nu, nv, mat, uvFn) {
  const g = new THREE.BufferGeometry(), n = (nu + 1) * (nv + 1);
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3).setUsage(THREE.DynamicDrawUsage));
  g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(n * 3), 3).setUsage(THREE.DynamicDrawUsage));
  g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 2), 2).setUsage(THREE.DynamicDrawUsage));
  const idx = [];
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + 1, c = a + nu + 1, d = c + 1; idx.push(a, b, c, b, d, c); }
  g.setIndex(idx);
  const m = new THREE.Mesh(g, mat); m.frustumCulled = false;
  return { mesh: m, nu, nv, uvFn };
}

// halat: nokta dizisinden altıgen kesitli boru; her karede yeniden yazılır
class Rope {
  constructor(parent, mat, radius, maxPts) {
    this.r = radius; this.r0 = radius; this.mat = mat; this.max = maxPts; this.n = 0;
    const g = new THREE.BufferGeometry(), nv = maxPts * 6;
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(nv * 3), 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(nv * 3), 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(nv * 2), 2).setUsage(THREE.DynamicDrawUsage));
    const idx = [];
    for (let k = 0; k < maxPts - 1; k++) for (let i = 0; i < 6; i++) { const a = k * 6 + i, b = k * 6 + (i + 1) % 6, c = a + 6, d = b + 6; idx.push(a, c, b, b, c, d); }
    g.setIndex(idx);
    this.geo = g; this.mesh = new THREE.Mesh(g, mat); this.mesh.frustumCulled = false; parent.add(this.mesh);
    this.pts = []; for (let i = 0; i < maxPts; i++) this.pts.push([0, 0, 0]);
  }
  set(i, x, y, z) { const p = this.pts[i]; p[0] = x; p[1] = y; p[2] = z; }
  setP(i, a) { const p = this.pts[i]; p[0] = a[0]; p[1] = a[1]; p[2] = a[2]; }
  // a -> b arası sarkan parça: i0'dan başlayarak n nokta yazar
  sag(i0, n, a, b, sagAmt, floorY) {
    for (let k = 0; k < n; k++) {
      const t = k / (n - 1), p = this.pts[i0 + k];
      p[0] = lerp(a[0], b[0], t); p[2] = lerp(a[2], b[2], t);
      p[1] = lerp(a[1], b[1], t) - 4 * sagAmt * t * (1 - t);
      if (floorY !== undefined) { const fy = floorY(p[0], p[2]); if (p[1] < fy) p[1] = fy; }
    }
    return i0 + n;
  }
  commit(n) {
    this.n = n;
    const P = this.pts, pos = this.geo.attributes.position.array, nor = this.geo.attributes.normal.array, uv = this.geo.attributes.uv.array, r = this.r;
    let len = 0, ux = 0, uy = 1, uz = 0;
    for (let k = 0; k < n; k++) {
      const a = P[Math.max(k - 1, 0)], b = P[Math.min(k + 1, n - 1)];
      let tx = b[0] - a[0], ty = b[1] - a[1], tz = b[2] - a[2];
      const tl = Math.hypot(tx, ty, tz) || 1; tx /= tl; ty /= tl; tz /= tl;
      // teğete dik iki eksen
      let ax = uy * tz - uz * ty, ay = uz * tx - ux * tz, az = ux * ty - uy * tx;
      let al = Math.hypot(ax, ay, az);
      if (al < 0.05) { ax = 1; ay = 0; az = 0; const d = tx; ax -= d * tx; ay -= d * ty; az -= d * tz; al = Math.hypot(ax, ay, az); }
      ax /= al; ay /= al; az /= al;
      const bx2 = ty * az - tz * ay, by2 = tz * ax - tx * az, bz2 = tx * ay - ty * ax;
      if (k > 0) len += Math.hypot(P[k][0] - P[k - 1][0], P[k][1] - P[k - 1][1], P[k][2] - P[k - 1][2]);
      for (let i = 0; i < 6; i++) {
        const an = i * 1.0472, c = Math.cos(an), s = Math.sin(an), nx = ax * c + bx2 * s, ny = ay * c + by2 * s, nz = az * c + bz2 * s, o = (k * 6 + i) * 3;
        pos[o] = P[k][0] + nx * r; pos[o + 1] = P[k][1] + ny * r; pos[o + 2] = P[k][2] + nz * r;
        nor[o] = nx; nor[o + 1] = ny; nor[o + 2] = nz;
        const q = (k * 6 + i) * 2; uv[q] = i / 6 * 2; uv[q + 1] = len * 14;
      }
    }
    this.geo.attributes.position.needsUpdate = true; this.geo.attributes.normal.needsUpdate = true; this.geo.attributes.uv.needsUpdate = true;
    this.geo.setDrawRange(0, Math.max(0, n - 1) * 36);
  }
}

// Bumbaya bağlı, tekneye özgü donatım: açık duran tembel çanta (yelken indirilince içine toplanır) ya da geniş V bumba
function bumbaDonat(boom, model, geo) {
  const look = model.d.spec.look, M = model.M, L = RIG.boomLen, [kx, ky] = model.k; if (!look.bumba) return;
  const pos = [], idx = [], n = 22, V = look.bumba === 'v', kes = V ? [[-0.170, 0.150], [-0.160, 0.158], [-0.060, -0.055], [0, -0.070], [0.060, -0.055], [0.160, 0.158], [0.170, 0.150]] : [[-0.150, 0.235], [-0.128, 0.120], [-0.075, 0.020], [-0.052, -0.045], [0.052, -0.045], [0.075, 0.020], [0.128, 0.120], [0.150, 0.235]], m = kes.length;
  for (let i = 0; i <= n; i++) { const t = i / n, z = V ? 0.10 + t * (L - 0.12) : 0.22 + t * (L - 0.34), k = V ? Math.min(1, 0.45 + 1.6 * t) * (1 - 0.30 * Math.max(0, t - 0.7) / 0.3) : 1 - 0.42 * t, dal = V ? 0 : 0.018 * Math.sin(t * 40); for (const [x, y] of kes) pos.push(x * k / kx + (V ? 0 : dal * Math.sign(x) * Math.max(0, y) * 2.2), (y > 0 ? y * k : y) / ky + (V ? 0 : 0.012 * Math.sin(t * 27 + x * 9) * (y > 0.2 ? 1 : 0)), z); }
  for (let i = 0; i < n; i++) for (let j = 0; j < m - 1; j++) { const a = i * m + j, b = a + m; idx.push(a, b, a + 1, a + 1, b, b + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); boom.add(new THREE.Mesh(g, V ? M.alu : M.canta)); if (V) M.alu.side = THREE.DoubleSide; void geo;
}

// Bumba kesiti: dik elips, üstünde yelken yakasının girdiği kanal, altında palanga rayı. Çekme profil baştan sona aynı kesittedir; uçları dökme kapaklıdır.
const kesit = (a) => { const c = Math.cos(a), s = Math.sin(a), e = 0.86; let x = 0.041 * Math.sign(c) * Math.pow(Math.abs(c), e), y = 0.062 * Math.sign(s) * Math.pow(Math.abs(s), e); const u = Math.abs(Math.atan2(Math.cos(a), Math.sin(a))); if (u < 0.30) y += 0.007 * (u > 0.10 ? 1 : -0.8); const v2 = Math.abs(Math.atan2(Math.cos(a), -Math.sin(a))); if (v2 < 0.22) y -= 0.005; return [x, y]; };
function bumbaAg(L) {
  const n = 44, P = [], I = [], z = [0, 0.004, L - 0.075, L - 0.072, L - 0.070, L - 0.022, L - 0.006, L, L], r = [0.97, 1, 1, 1.0, 1.045, 1.045, 1.0, 0.90, 0.0]; const ek = [0, 0.06, 0.12, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9]; const Z = [z[0], z[1], ...ek.slice(1).map((q) => q * (L - 0.08)), ...z.slice(2)], R = [r[0], r[1], ...ek.slice(1).map(() => 1), ...r.slice(2)];
  for (let j = 0; j < Z.length; j++) for (let i = 0; i <= n; i++) { const [x, y] = kesit(i / n * Math.PI * 2); P.push(x * R[j], y * R[j], Z[j]); }
  for (let j = 0; j + 1 < Z.length; j++) for (let i = 0; i < n; i++) { const a = j * (n + 1) + i, b = a + n + 1; I.push(a, a + 1, b, a + 1, b + 1, b); }
  let g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(P.length / 3 * 2), 2)); g.setIndex(I); g = kirik(g, 0.7); return g;
}
// uçtaki makara yuvaları: iki yarık içinde siyah makara
function bumbaUcu(L) { const P = [], I = [], kutu = (x, y, w, h, z0, z1) => { const o = P.length / 3; for (const [a, b, c] of [[-1, -1, z0], [1, -1, z0], [1, 1, z0], [-1, 1, z0], [-1, -1, z1], [1, -1, z1], [1, 1, z1], [-1, 1, z1]]) P.push(x + a * w, y + b * h, c); for (const q of [[4, 5, 6, 7], [1, 0, 3, 2], [0, 4, 7, 3], [5, 1, 2, 6], [3, 7, 6, 2], [0, 1, 5, 4]]) I.push(o + q[0], o + q[1], o + q[2], o + q[0], o + q[2], o + q[3]); }; for (const x of [-0.016, 0.016]) kutu(x, 0, 0.0075, 0.040, L - 0.03, L + 0.0015); let g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(P.length / 3 * 2), 2)); g.setIndex(I); g = g.toNonIndexed(); g.computeVertexNormals(); return g; }
// keskin kenarlarda dikleri ayırır, düz yüzeyde yumuşatır (açı eşiği rad)
function kirik(g, esik) {
  const q = g.toNonIndexed(), p = q.attributes.position, n = p.count, F = [], N = new Float32Array(n * 3), M = new Map(), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(); for (let i = 0; i < n; i += 3) { a.fromBufferAttribute(p, i); b.fromBufferAttribute(p, i + 1).sub(a); c.fromBufferAttribute(p, i + 2).sub(a); F.push(b.clone().cross(c)); }
  for (let i = 0; i < n; i++) { const k = `${Math.round(p.getX(i) * 5e4)},${Math.round(p.getY(i) * 5e4)},${Math.round(p.getZ(i) * 5e4)}`; (M.get(k) || M.set(k, []).get(k)).push(i / 3 | 0); }
  const ce = Math.cos(esik); for (let i = 0; i < n; i++) { const k = `${Math.round(p.getX(i) * 5e4)},${Math.round(p.getY(i) * 5e4)},${Math.round(p.getZ(i) * 5e4)}`, f = F[i / 3 | 0], l = f.length() || 1; a.set(0, 0, 0); for (const j of M.get(k)) { const h = F[j]; if (h.dot(f) >= ce * l * h.length()) a.add(h); } a.normalize(); N[i * 3] = a.x; N[i * 3 + 1] = a.y; N[i * 3 + 2] = a.z; } q.setAttribute('normal', new THREE.BufferAttribute(N, 3)); return q;
}

export function createRig(model, scene) {
  const { root, M, geo } = model, [kx, ky, kz] = model.k;
  LUFF = sub(RIG.mainHead, RIG.mainTack); JLUFF = sub(RIG.jibHead, RIG.jibTack);
  const st = { boom: 0, twist: 0.15, side: 1, camber: 0, depth: 0.12, depthLow: 0.12, depthUp: 0.12, draft: 0.44, drop: 1, luff: 0, t: 0, reefSlack: 0, lift: 0, wrinkle: 0,
    jib: 0, jtwist: 0.2, jfoot: 0, jside: 1, jcamber: 0, jdepth: 0.13, jluff: 0, out: 0 };
  // --- bumba ---
  const boom = new THREE.Group(); boom.position.set(...RIG.goose); boom.rotation.order = 'YXZ'; root.add(boom);
  const bm = new THREE.Mesh(bumbaAg(RIG.boomLen), M.direk || M.alu); boom.add(bm); { const k = new THREE.Mesh(bumbaUcu(RIG.boomLen), M.black); boom.add(k); }
  bumbaDonat(boom, model, geo);
  const bagGeo = new THREE.CylinderGeometry(1, 1, 1, 12, 14);
  { const p = bagGeo.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i), k = 1 + 0.16 * Math.sin(y * 31 + p.getX(i) * 3) + 0.1 * Math.sin(y * 57); p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); } bagGeo.computeVertexNormals(); }
  const bag = new THREE.Mesh(bagGeo, M.sailBag); bag.rotation.x = Math.PI / 2; boom.add(bag);
  const roll = new THREE.Mesh(geo.cyl, M.sailRoll); root.add(roll);

  // tembel ıstralyalar: direkten bumbaya inen ince halatlar, indirilen yelkeni çantanın üstünde tutar
  const TB = model.d.spec.look.bumba ? [[0.55, 0.62], [0.55, 0.36]] : null, tembel = TB ? new THREE.InstancedMesh(geo.cyl6, M.wire, 4) : null, tG = new THREE.Object3D(); if (tembel) { tembel.frustumCulled = false; root.add(tembel); }

  // --- yelkenler ---
  const main = sailMesh(12, 68, M.sailMain), jib = sailMesh(10, 22, M.sailJib);        // ana yelken dikeyde sık: yaka kırışıkları seçilsin
  root.add(main.mesh, jib.mesh);
  { const b = new THREE.Mesh(main.mesh.geometry, M.sailMainB); b.frustumCulled = false; main.mesh.add(b); }      // aynı örgü, öbür yüz
  const tmp = [0, 0, 0], tmp2 = [0, 0, 0];
  function fillSail(S, fn, v0, v1, uvU) {
    const pos = S.mesh.geometry.attributes.position.array, uv = S.mesh.geometry.attributes.uv.array;
    let k = 0, q = 0;
    for (let j = 0; j <= S.nv; j++) {
      const v = lerp(v0, v1, j / S.nv);
      for (let i = 0; i <= S.nu; i++) {
        const u = i / S.nu; fn(u, v, st, tmp);
        pos[k++] = tmp[0]; pos[k++] = tmp[1]; pos[k++] = tmp[2];
        uv[q++] = uvU(u, v); uv[q++] = v;
      }
    }
    S.mesh.geometry.attributes.position.needsUpdate = true; S.mesh.geometry.attributes.uv.needsUpdate = true;
    S.mesh.geometry.computeVertexNormals();
  }

  // --- halatlar ---
  const R = {
    // iki ana ıskota: her biri bumbadan kendi yanındaki makaraya iki kollu palanga, oradan havuzluğa inen kuyruk
    anaP: [new Rope(root, M.rope.mainP, 0.006, 8), new Rope(root, M.rope.mainP, 0.006, 8)], anaS: [new Rope(root, M.rope.mainS, 0.006, 8), new Rope(root, M.rope.mainS, 0.006, 8)],
    anaKP: new Rope(root, M.rope.mainP, 0.006, 8), anaKS: new Rope(root, M.rope.mainS, 0.006, 8),
    prev: new Rope(root, M.rope.plain, 0.005, 14), gUst: new Rope(root, M.rope.back, 0.004, 2), gAlt: new Rope(root, M.rope.vang, 0.004, 2),
    vang: [new Rope(root, M.rope.vang, 0.005, 2), new Rope(root, M.rope.vang, 0.005, 2)],
    jibP: new Rope(root, M.rope.jibP, 0.006, 22), jibS: new Rope(root, M.rope.jibS, 0.006, 22),
    halUp: new Rope(root, M.rope.halyard, 0.005, 2), halDeck: new Rope(root, M.rope.halyard, 0.005, 8),
    reef1: new Rope(root, M.rope.reef1, 0.004, 4), reef2: new Rope(root, M.rope.reef2, 0.004, 4),
    cunn: new Rope(root, M.rope.vang, 0.004, 2), out: new Rope(root, M.rope.plain, 0.004, 2),
    back: [new Rope(root, M.rope.back, 0.005, 2), new Rope(root, M.rope.back, 0.005, 2)],
    balP: new Rope(root, M.rope.balP, 0.006, 24), balS: new Rope(root, M.rope.balS, 0.006, 24), balH: new Rope(root, M.rope.halyard, 0.005, 2), tackR: new Rope(root, M.rope.back, 0.005, 3),
    dirMandar: new Rope(root, M.rope.halyard, 0.005, 5),      // mandarın direkten çıkıp direk dibine inen dış parçası: ekip burada asılır
    balanc: new Rope(root, M.rope.back, 0.0035, 12),      // balançina: direk tepesinden bumba cundasına
    furl: new Rope(root, M.rope.furl, 0.004, 12), trav: new Rope(root, M.rope.trav, 0.004, 4), rayP: new Rope(root, M.rope.trav, 0.0035, 9), rayS: new Rope(root, M.rope.trav, 0.0035, 9),
    moor: new Rope(scene, M.rope.plain, 0.009, 12), kicH: [new Rope(scene, M.rope.plain, 0.010, 12), new Rope(scene, M.rope.plain, 0.010, 12)], zinc: new Rope(scene, M.steel, 0.011, 14),
  };
  const araba = !!model.d.spec.araba, car = new THREE.Mesh(geo.box, M.black); car.scale.set(0.11, 0.05, 0.07); car.visible = araba; root.add(car); R.trav.mesh.visible = araba;
  // gönder: bir ucu direkte, öbür ucu ön yelkenin ıskota yakasında
  const gonder = new THREE.Mesh(geo.cyl, M.alu), gUc = new THREE.Mesh(geo.cyl, M.black); gonder.visible = gUc.visible = false; gonder.frustumCulled = gUc.frustumCulled = false; root.add(gonder, gUc);
  // makaralar: instancing (ıskota palangası, baskı, kıç ıstralya, direk dibi)
  const blockGeo = new THREE.CylinderGeometry(0.03, 0.03, 0.022, 12); blockGeo.rotateZ(Math.PI / 2);
  const blocks = new THREE.InstancedMesh(blockGeo, M.steel, 12); blocks.frustumCulled = false; root.add(blocks);
  // flok ıskotasının arabaları: yan raydaki kızak, üstünde ayakta duran makara, yan yanakları ve kilit pimi
  const flokRay = model.d.phys.flokRay !== 0 && !RIG.ray, rayAr = [-1, 1].map(() => { const g = new THREE.Group(), p = (ge, m, x, y, z, a, b, c) => { const q = new THREE.Mesh(ge, m); q.position.set(x, y, z); q.scale.set(a, b, c); g.add(q); }; p(geo.box, M.black, 0, 0.012, 0, 0.050, 0.026, 0.105); p(blockGeo, M.steel, 0, 0.060, 0.004, 0.9, 1.05, 1.05); for (const e of [-1, 1]) p(geo.box, M.black, e * 0.0155, 0.055, 0.002, 0.007, 0.074, 0.050); p(geo.box, M.steel, 0.019, 0.034, 0.040, 0.008, 0.022, 0.008); g.visible = flokRay; root.add(g); return g; });
  R.rayP.mesh.visible = R.rayS.mesh.visible = flokRay;
  const dm = new THREE.Object3D();
  // usturmaçalar: her bordada üç tane, küpeşteden ince halatla sarkar; yalnız limanda asılır
  const usG = new THREE.CapsuleGeometry(0.115, 0.52, 5, 12), usM = new THREE.MeshStandardMaterial({ color: 0xdedbd2, roughness: 0.52, metalness: 0 }), ustur = new THREE.InstancedMesh(usG, usM, 6), usIp = new THREE.InstancedMesh(geo.cyl6, M.wire, 6); ustur.frustumCulled = usIp.frustumCulled = false; ustur.visible = usIp.visible = false; root.add(ustur, usIp);
  function usturmaca(k) {      // k: 0 içeride .. 1 asılı
    const on = k > 0.02; ustur.visible = usIp.visible = on; if (!on) return; const r = 1 / Math.max(kx, 0.5); let i = 0; for (const yan of [1, -1]) for (const q of [0.24, 0.45, 0.66]) { const e = clamp(k * 3 - (0.66 - q) * 4, 0, 1), x = yan * (halfBeam(q) + 0.10 * r), y1 = sheerY(q) + 0.10, y0 = y1 - (0.52 + 0.10) * e - 0.10, z = zOfS(q); dm.position.set(x, y0, z); dm.rotation.set(0, 0, 0); dm.scale.set(1 / kx, 1 / ky, 1 / kz).multiplyScalar(e * Math.cbrt(kx * ky * kz) * 0.95 + 1e-4); dm.updateMatrix(); ustur.setMatrixAt(i, dm.matrix); dm.position.set(x - yan * 0.03, (y0 + y1) / 2 + 0.16, z); dm.scale.set(0.006, Math.max(0.01, y1 - y0 - 0.2), 0.006); dm.updateMatrix(); usIp.setMatrixAt(i, dm.matrix); i++; }
    dm.scale.set(1, 1, 1); ustur.instanceMatrix.needsUpdate = usIp.instanceMatrix.needsUpdate = true;
  }
  const setBlock = (i, p) => { dm.position.set(p[0], p[1], p[2]); dm.updateMatrix(); blocks.setMatrixAt(i, dm.matrix); };
  // roda edilmiş halat kuyrukları: instancing
  const coilGeo = new THREE.TorusGeometry(0.085, 0.011, 6, 18); coilGeo.rotateX(Math.PI / 2);
  const coilPos = RIG.hal;
  const coils = new THREE.InstancedMesh(coilGeo, M.rope.plain, coilPos.length * 3);
  let ci = 0;
  for (const c of coilPos) for (let k = 0; k < 3; k++) { dm.position.set(c[0] + 0.012 * k, deckY(sOfZ(c[1]), c[0]) + 0.016 + 0.022 * k, c[1] + 0.01 * k); dm.rotation.set(0, k * 0.7, 0); dm.scale.setScalar(1 - 0.08 * k); dm.updateMatrix(); coils.setMatrixAt(ci++, dm.matrix); }
  dm.rotation.set(0, 0, 0); dm.scale.setScalar(1);
  root.add(coils);
  // sabit halat yolları: mandar (direk dibi -> stoper -> vinç), sarma halatı (iskele güverte boyunca)
  const foot = RIG.mastFoot, yC = (x, z) => deckY(sOfZ(z), x) + 0.012;
  { const p = [[0.05, foot[1] + 0.28, foot[2] + 0.07], [0.09, foot[1] + 0.03, foot[2] + 0.12], [0.27, yC(0.27, -0.4), -0.4], [RIG.clutch[0], yC(RIG.clutch[0], RIG.clutch[2]) + 0.03, RIG.clutch[2]], [RIG.mandar[0] - 0.05, yC(RIG.mandar[0] - 0.05, RIG.mandar[2]) + 0.06, RIG.mandar[2]], ...RIG.mandarSon.map((q) => [q[0], yC(q[0], q[1]) + 0.004, q[1]])];
    p.forEach((q, i) => R.halDeck.setP(i, q)); R.halDeck.commit(p.length); R.halDeck.sabit = p; }
  { const pts = [[RIG.jibTack[0] - 0.04, RIG.jibTack[1] - 0.1, RIG.jibTack[2]]];
    for (const s of [0.9, 0.78, 0.61, 0.44, 0.33]) pts.push([-(halfBeam(s) - 0.085), sheerY(s) + 0.035, zOfS(s)]);
    for (const [x, z, h] of RIG.sarma) pts.push([x, yC(x, z) + h, z]);
    pts.forEach((q, i) => R.furl.setP(i, q)); R.furl.commit(pts.length); R.furl.sabit = pts; }
  // sabit halatın kuyruğu: biri çekerken ellerden geçer, bırakınca eski yerine döner
  const kuyruk = (r, T, kes) => { if (!T && !r.elde) return; const p = r.sabit, a = T ? p.length - kes : p.length; for (let i = 0; i < a; i++) r.setP(i, p[i]); if (T) T.forEach((q, i) => r.setP(a + i, q)); r.commit(T ? a + T.length : a); r.elde = !!T; };

  // --- kurdeleler (telltale): flok orsa yakasında üç çift, ana yelken güngörmezinde üç tek ---
  const TT = [];
  for (const v of [0.28, 0.48, 0.68]) { TT.push({ sail: 'jib', u: 0.14, v, side: 1 }); TT.push({ sail: 'jib', u: 0.14, v, side: -1 }); }
  for (const v of [0.38, 0.58, 0.78]) TT.push({ sail: 'main', u: 1.0, v, side: 0 });
  const ttGeo = new THREE.BufferGeometry(), SEG = 4;
  ttGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(TT.length * (SEG + 1) * 2 * 3), 3).setUsage(THREE.DynamicDrawUsage));
  { const col = new Float32Array(TT.length * (SEG + 1) * 2 * 3), idx = [];
    TT.forEach((t, k) => { const c = t.side > 0 ? [0.05, 0.75, 0.25] : t.side < 0 ? [0.9, 0.08, 0.08] : [0.95, 0.35, 0.05];
      for (let i = 0; i <= SEG; i++) for (let e = 0; e < 2; e++) { const o = ((k * (SEG + 1) + i) * 2 + e) * 3; col[o] = c[0]; col[o + 1] = c[1]; col[o + 2] = c[2]; }
      for (let i = 0; i < SEG; i++) { const a = (k * (SEG + 1) + i) * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } });
    ttGeo.setAttribute('color', new THREE.BufferAttribute(col, 3)); ttGeo.setIndex(idx); }
  const ttMat = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide });
  // ince kumaş: ışığı iki yandan alır, kendisi ışımaz (gece ay ve güverte ışığı kadar görünür)
  ttMat.onBeforeCompile = (sh) => { sh.uniforms.uSkyAmb = U.uSkyAmb; sh.uniforms.uKeyColor = U.uKeyColor; sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 uSkyAmb, uKeyColor;').replace('#include <opaque_fragment>', '#include <opaque_fragment>\n  gl_FragColor.rgb *= (uSkyAmb * 2.8 + uKeyColor * 0.55) * 0.26; gl_FragColor.a = 1.0;'); };
  const tt = new THREE.Mesh(ttGeo, ttMat); tt.frustumCulled = false; root.add(tt);

  // --- rüzgâr göstergesi (windex) ve bayrak ---
  const windex = new THREE.Group(); windex.position.set(0, RIG.mastTop[1] + 0.24, RIG.mastTop[2] - 0.32); root.add(windex);
  { const a = new THREE.Mesh(geo.box, M.black); a.scale.set(0.012, 0.004, 0.34); windex.add(a);
    const f = new THREE.Mesh(geo.box, M.orange); f.scale.set(0.004, 0.09, 0.12); f.position.set(0, 0, 0.16); windex.add(f);
    const h = new THREE.Mesh(geo.box, M.black); h.scale.set(0.03, 0.03, 0.05); h.position.set(0, 0, -0.17); windex.add(h); }
  const FN = 10, FM = 6, flagGeo = new THREE.PlaneGeometry(1, 1, FN, FM);
  flagGeo.attributes.position.setUsage(THREE.DynamicDrawUsage);
  const flag = new THREE.Mesh(flagGeo, M.flag); flag.frustumCulled = false; root.add(flag);
  const flagTop = [model.flagTop[0] - 0.003, model.flagTop[1] - 0.05 / ky, model.flagTop[2] - 0.008], flagW = 0.62 / Math.sqrt(kz), flagH = 0.42 / Math.sqrt(ky);      // bayrak teknenin boyuyla aynı oranda büyümez

  const P = {}, w = new THREE.Vector3(), L = (name) => (P[name] || (P[name] = [0, 0, 0]));
  const mLoc = [[0, 0, 0], [0, 0, 0], [0, 0, 0], [0, 0, 0]], jLoc = [[0, 0, 0], [0, 0, 0], [0, 0, 0], [0, 0, 0]];
  const cp = (d, s) => { d[0] = s[0]; d[1] = s[1]; d[2] = s[2]; return d; };
  // bumba üzerindeki nokta; bumba ucu baskı boşken havaya kalkar (st.lift)
  const boomPt = (dist, dy, o) => { const h = Math.cos(st.lift) * dist; o[0] = RIG.goose[0] + Math.sin(st.boom) * h; o[1] = RIG.goose[1] + dy + Math.sin(st.lift) * dist; o[2] = RIG.goose[2] + Math.cos(st.boom) * h; return o; };
  const deckFloor = (x, z) => deckY(clamp(sOfZ(z), 0.01, 0.98), x) + 0.012;
  let mooringWorld = null;
  const balon = createBalon(model, root, R, P);

  const rig = {
    tut: {}, gonYok: true,      // tut: ekibin elinden geçen halat uçları (gemici.js her karede yazar)
    st, boom, main, jib, P, ropes: R, balon,
    setMooring(v) { mooringWorld = v; }, bag: null,      // bag: js/bagla.js'in verdiği kıç halatları, zincir ve usturmaça durumu
    update(s, dt, t, wx) {
      const Ln = s.L;
      // yelken şekil durumu
      st.t = t; st.boom = s.boom; st.side = Math.sign(s.camber) || Math.sign(s.boom) || 1; st.twist = s.twist * DEG;
      st.camber = s.camber; st.depth = s.depthMain; st.depthLow = s.depthLow; st.depthUp = s.depthUp; st.draft = clamp(s.draft, 0.3, 0.6); st.drop = clamp(1 - Ln.halyard, 0, 0.97); st.luff = s.luffMain * Math.min(1, s.aws / 4);
      st.lift = s.boomLift; st.wrinkle = s.wrinkle * Math.min(1, Math.abs(s.camber) * 1.5);
      const needReef = Ln.halyard < 0.93; st.reefSlack = needReef ? 1 - (Ln.halyard > 0.78 ? Ln.reef1 : Ln.reef2) : 0;
      st.jib = s.jib; st.jside = Math.sign(s.jibCamber) || Math.sign(s.jib) || 1; st.jcamber = s.jibCamber; st.jdepth = s.depthJib; st.jluff = s.luffJib * Math.min(1, s.aws / 4);
      st.out = clamp(1 - Ln.furl, 0, 1); st.jtwist = (0.12 + 0.25 * clamp(Math.abs(s.jib) / 1.2, 0, 1)) - 0.26 * clamp(s.flokSapma || 0, -0.8, 0.45); st.jfoot = clamp(s.flokSapma || 0, -0.7, 0.7);
      boom.rotation.y = s.boom; boom.rotation.x = -st.lift;
      const mainUp = Ln.halyard > 0.04, jibUp = st.out > 0.04;
      main.mesh.visible = mainUp; jib.mesh.visible = jibUp;
      if (mainUp) fillSail(main, mainPoint, st.drop, 1, (u, v) => u * mainChord(v) / RIG.mainFoot);
      if (jibUp) fillSail(jib, jibPoint, 0, 1, (u, v) => u * jibChord(v) / RIG.jibFoot);
      // bumbaya toplanmış yelken, ıstralyaya sarılı flok
      const br = 0.03 + 0.13 * Math.sqrt(st.drop);
      bag.visible = st.drop > 0.03; bag.scale.set(br * 0.8, RIG.mainFoot * 0.97, br * 1.15); bag.position.set(0, 0.07 + br * 0.9, RIG.mainFoot * 0.5);
      const rr = 0.012 + 0.05 * (1 - st.out);
      roll.visible = st.out < 0.97; placeBetween(roll, ...RIG.jibTack, ...RIG.jibHead, rr);

      // ışın izleme vekilleri (tekne ekseninde; dünya eksenine aşağıda çevrilir)
      mainPoint(0, st.drop, st, mLoc[0]); mainPoint(1, st.drop, st, mLoc[1]); mainPoint(1, (st.drop + 1) * 0.5, st, mLoc[2]); mainPoint(0, 1, st, mLoc[3]);
      jibPoint(0, 0, st, jLoc[0]); jibPoint(1, 0, st, jLoc[1]); jibPoint(1, 0.5, st, jLoc[2]); jibPoint(0, 1, st, jLoc[3]);
      const tri = U.uTri.value, put = (i, a) => tri[i].set(a[0], a[1], a[2]).applyMatrix4(wx);
      put(0, mLoc[0]); put(1, mLoc[1]); put(2, mLoc[2]); put(3, mLoc[0]); put(4, mLoc[3]); put(5, mLoc[2]);
      put(6, jLoc[0]); put(7, jLoc[1]); put(8, jLoc[2]); put(9, jLoc[0]); put(10, jLoc[3]); put(11, jLoc[2]);
      U.uSailUp.value.x = Ln.halyard > 0.12 ? 1 : 0; U.uSailUp.value.y = st.out > 0.12 ? 1 : 0; balon.update(s, dt, t, put, rig.tut); const tut = rig.tut;
      U.uMastA.value.set(...RIG.mastFoot).applyMatrix4(wx); U.uMastB.value.set(...RIG.mastTop).applyMatrix4(wx);
      boomPt(0, 0, tmp); U.uBoomA.value.set(tmp[0], tmp[1], tmp[2]).applyMatrix4(wx);
      boomPt(RIG.boomLen, 0, tmp); U.uBoomB.value.set(tmp[0], tmp[1], tmp[2]).applyMatrix4(wx);

      if (tembel) { let q = 0; for (const sg of [1, -1]) for (const [f, b] of TB) { const a = RIG.mp(f), e = boomPt(RIG.boomLen * b, 0.16, tmp), ax = a[0] + sg * 0.05, x = e[0] + Math.cos(st.boom) * sg * 0.14 / kx, z = e[2] - Math.sin(st.boom) * sg * 0.14 / kx; placeBetween(tG, ax, a[1], a[2] + 0.04, x, e[1], z, 0.0028); tG.updateMatrix(); tembel.setMatrixAt(q++, tG.matrix); } tembel.instanceMatrix.needsUpdate = true; }

      // --- halatlar ---
      // ana ıskotalar: bumba -> iki yandaki makara (raylı teknede ikisi de arabaya); boştaki sarkar
      const lee = Math.sign(s.boom) || s.tackSide || 1, carX = lee * Ln.traveler * RIG.travHalf, bd = s.boom / DEG;
      car.position.set(carX, RIG.travY + 0.01, RIG.travZ); cp(L('car'), [carX, RIG.travY + 0.05, RIG.travZ]);
      const bs = boomPt(RIG.sheetBoom, -0.075, L('sheetBoom'));
      for (const sg of [-1, 1]) {
        const T = sg < 0 ? R.anaP : R.anaS, K = sg < 0 ? R.anaKP : R.anaKS, v = sg < 0 ? Ln.mainP : Ln.mainS, kf = mainUp ? Math.max(0, Math.min(1, ((sg < 0 ? s.kay.mainP : s.kay.mainS) - 3) / 35)) : 0, kx3 = halfBeam(sOfZ(RIG.travZ)) - 0.16, c = araba ? [carX + sg * 0.035, RIG.travY + 0.05, RIG.travZ] : [sg * RIG.travHalf, RIG.travY + 0.05, RIG.travZ];
        if (kf > 0) { c[0] += (sg * kx3 - c[0]) * kf; c[1] += (Math.max(c[1], sheerY(sOfZ(RIG.travZ)) + 0.05) - c[1]) * kf; }      // karşıdan çekilen ıskota küpeşteden gelir
        const bosD = Math.max(0, acM(v) + (araba ? Ln.traveler * 14 : 0) - Math.abs(bd - sg * (sg < 0 ? s.kay.mainP : s.kay.mainS))), sag = mainUp ? Math.min(0.75, bosD * 0.017) : Math.min(0.5, v * 0.5);
        for (let k = 0; k < 2; k++) { const o = (k - 0.5) * 0.03, r = T[k]; r.sag(0, 8, [bs[0] + sg * 0.018, bs[1], bs[2] + o], [c[0], c[1], c[2] + o], sag * (1 + 0.12 * k), deckFloor); r.commit(8); }
        const kx2 = c[0] * 0.75 + sg * 0.12, kz2 = RIG.travZ + RIG.kuyrukZ, te = tut[sg < 0 ? 'mainP' : 'mainS'] || (sg > 0 && tut.traveler); if (te) { K.sag(0, 3, [c[0], c[1] - 0.02, c[2] + 0.02], te[0], 0.004); K.setP(3, te[1]); K.sag(3, 5, te[1], te[2], 0.10, deckFloor); } else K.sag(0, 8, [c[0], c[1] - 0.02, c[2] + 0.04], [kx2, deckFloor(kx2, kz2) + 0.01, kz2], 0.12, deckFloor); K.commit(8);
        const m = L(sg < 0 ? 'anaP' : 'anaS'); m[0] = (bs[0] + c[0]) / 2; m[1] = (bs[1] + c[1]) / 2 - sag * 0.8; m[2] = (bs[2] + c[2]) / 2; setBlock(sg < 0 ? 1 : 8, c);
      }
      setBlock(0, [bs[0], bs[1] + 0.02, bs[2]]);
      if (araba) { R.trav.set(0, -RIG.travHalf - 0.06, RIG.travY + 0.02, RIG.travZ + 0.03); R.trav.set(1, carX - 0.05, RIG.travY + 0.03, RIG.travZ + 0.03); R.trav.set(2, carX + 0.05, RIG.travY + 0.03, RIG.travZ + 0.03); R.trav.set(3, RIG.travHalf + 0.06, RIG.travY + 0.02, RIG.travZ + 0.03); R.trav.commit(4); }
      // bumba önleyicisi: bumba cundasından başa, oradan küpeşte boyunca havuzluğa
      R.prev.mesh.visible = Ln.preventer > 0.05 && mainUp;
      if (R.prev.mesh.visible) { const y = Ln.preventer > 0.5 ? s.prevYan : lee, e = boomPt(RIG.boomLen * 0.86, -0.06, tmp), q = (u) => [y * (halfBeam(u) - 0.10), sheerY(u) + 0.05, zOfS(u)], gv = (1 - Ln.preventer) * 0.6; let n = R.prev.sag(0, 7, [e[0], e[1], e[2]], q(0.86), 0.04 + gv, deckFloor); if (tut.preventer) { const w = [y * (halfBeam(0.66) - 0.10), sheerY(0.66) + 0.05, zOfS(0.66)]; n = R.prev.sag(n - 1, 4, q(0.86), w, 0.01, deckFloor); for (const e of tut.preventer) R.prev.setP(n++, e); } else { n = R.prev.sag(n - 1, 4, q(0.86), q(0.55), 0.01, deckFloor); n = R.prev.sag(n - 1, 4, q(0.55), q(0.26), 0.01, deckFloor); } R.prev.commit(n); }
      // balançina: yelken inikken bumbayı taşır (gergin); yelken basılıyken laçkadır, güngörmezin arkasında rüzgâraltına sarkar
      R.balanc.mesh.visible = !!BOAT.balanc;
      if (BOAT.balanc) { const e = boomPt(RIG.boomLen - 0.03, 0.05, tmp), top = [RIG.mastTop[0], RIG.mastTop[1] - 0.03, RIG.mastTop[2] + 0.07], bos = clamp(1 - Ln.balanc * 1.5, 0, 1), sag = 0.02 + bos * 0.55, yel = mainUp ? clamp(s.aws / 9, 0, 1) * bos : 0, yy = lee, B2 = R.balanc; for (let k = 0; k < 12; k++) { const u = k / 11, q = 4 * u * (1 - u); B2.set(k, lerp(top[0], e[0], u) + yy * q * (0.10 + 0.34 * yel) * bos + Math.sin(t * 5.1 + u * 7) * 0.03 * q * yel, lerp(top[1], e[1], u) - q * sag * 0.35, lerp(top[2], e[2], u) + q * sag * (0.75 + 0.2 * yel)); } B2.commit(12); const m = L('balanc'); m[0] = B2.pts[7][0]; m[1] = B2.pts[7][1]; m[2] = B2.pts[7][2]; }
      // bumba baskısı
      const vb = boomPt(RIG.vangBoom, -0.07, L('vangBoom')), vm = cp(L('vangMast'), [0, RIG.mastFoot[1] + 0.14, RIG.mastFoot[2] + 0.09]);
      for (let k = 0; k < 2; k++) { const o = (k - 0.5) * 0.03; R.vang[k].set(0, vb[0] + o, vb[1], vb[2]); R.vang[k].set(1, vm[0] + o, vm[1], vm[2]); R.vang[k].commit(2); }
      setBlock(2, vb); setBlock(3, vm);
      // flok ıskotaları: ıskota yakası -> ray arabası -> vinç. Rüzgârüstündeki boşta olan direğin önünden dolanır
      const rayZ = RIG.jibCar[2] + (flokRay ? 0.42 - 0.84 * clamp(Ln.flokAraba, 0, 1) : 0), rayY = deckFloor(RIG.jibCar[0], rayZ);
      cp(L('jibCar'), [(Math.sign(s.jib) || 1) * RIG.jibCar[0], rayY + 0.07, rayZ]);
      const clew = jibUp ? jibPoint(1, 0, st, L('jibClew')) : cp(L('jibClew'), [RIG.jibTack[0], RIG.jibTack[1] + 0.9, RIG.jibTack[2] + 0.35]);
      for (const sg of [1, -1]) {
        const r = sg > 0 ? R.jibS : R.jibP, v = sg > 0 ? Ln.jibS : Ln.jibP;
        if (flokRay) {      // arabayı öne çeken halat: kızaktan rayın önündeki makaraya, oradan geriye koç boynuzuna
          const g = rayAr[sg < 0 ? 0 : 1], q = sg < 0 ? R.rayP : R.rayS, x = sg * RIG.jibCar[0], xi = x - sg * 0.055, z0 = RIG.jibCar[2] - 0.56, z1 = RIG.jibCar[2] + 0.74; g.position.set(x, rayY + 0.022, rayZ);
          q.set(0, x, rayY + 0.034, rayZ - 0.05); q.set(1, x, deckFloor(RIG.jibCar[0], z0) + 0.030, z0); q.set(2, (x + xi) / 2, deckFloor(RIG.jibCar[0], z0) + 0.030, z0 - 0.028); for (let i = 3; i < 9; i++) { const z = z0 + (z1 - z0) * (i - 3) / 5; q.set(i, xi, deckFloor(Math.abs(xi), z) + 0.014, z); } q.commit(9);
        }
        const carP = [sg * RIG.jibCar[0], rayY + (flokRay ? 0.112 : 0.05), rayZ], win = [sg * RIG.winch[0], deckFloor(RIG.winch[0], RIG.winch[2]) + 0.075, RIG.winch[2]];
        const sameSide = clew[0] * sg >= -0.05, loaded = sg > 0 ? s.load.jibS : s.load.jibP;
        const slack = clamp(v * 0.9 - loaded * 0.6, 0, 1) * (jibUp ? 1 : 0.6);
        let n = 0;
        if (sameSide || !jibUp) n = r.sag(0, 10, clew, carP, 0.05 + slack * 0.9, deckFloor);
        else { const fwd = [-sg * 0.02, Math.max(clew[1] - 0.15, RIG.mastFoot[1] + 0.25), RIG.mastFoot[2] - 0.32]; n = r.sag(0, 5, clew, fwd, 0.05 + slack * 0.3, deckFloor); n = r.sag(n - 1, 6, fwd, carP, 0.15 + slack * 0.7, deckFloor); }
        n = r.sag(n - 1, 4, carP, win, 0.01, deckFloor);
        const te = sg > 0 ? tut.jibS : tut.jibP; if (te) { r.setP(n++, te[0]); r.setP(n, te[1]); n = r.sag(n, 5, te[1], te[2], 0.10, deckFloor); } else n = r.sag(n - 1, 5, win, [sg * RIG.kuyruk[0], deckFloor(RIG.kuyruk[0], RIG.kuyruk[1]) + 0.01, RIG.kuyruk[1]], 0.1, deckFloor);
        r.commit(n);
      }
      // gönder: direkteki halkadan ıskota yakasına; üst baskı yukarıdan, alt baskı başüstünden tutar
      const bg = balon.gonder(s), gv = !!bg || (!!s.gonder && jibUp); gonder.visible = gUc.visible = R.gUst.mesh.visible = R.gAlt.mesh.visible = gv; rig.gonYok = !gv;
      if (gv) { const a = bg ? bg[0] : [0, RIG.mastFoot[1] + 1.30 / ky, RIG.mastFoot[2] - 0.10], e = bg ? bg[1] : clew, m = L('gonder'); cp(L('gonA'), a); cp(L('gonB'), e); placeBetween(gonder, ...a, ...e, 0.026); placeBetween(gUc, lerp(a[0], e[0], 0.955), lerp(a[1], e[1], 0.955), lerp(a[2], e[2], 0.955), ...e, 0.034); m[0] = (a[0] + e[0]) / 2; m[1] = (a[1] + e[1]) / 2; m[2] = (a[2] + e[2]) / 2;
        const u = RIG.mp(0.52), o = [lerp(a[0], e[0], 0.9), lerp(a[1], e[1], 0.9) + 0.02, lerp(a[2], e[2], 0.9)]; R.gUst.set(0, u[0], u[1], u[2] - 0.08); R.gUst.setP(1, o); R.gUst.commit(2); const z = zOfS(0.80); R.gAlt.set(0, 0, deckFloor(0, z) + 0.02, z); R.gAlt.setP(1, o); R.gAlt.commit(2); }
      // mandar: direk tepesi makarası -> mandar yakası
      const head = mainUp ? mainPoint(0.02, 1, st, L('head')) : cp(L('head'), [RIG.mainTack[0], RIG.mainTack[1] + 0.25, RIG.mainTack[2] + 0.06]);
      R.halUp.set(0, RIG.mastTop[0], RIG.mastTop[1] - 0.04, RIG.mastTop[2] + 0.06); R.halUp.set(1, head[0], head[1] + 0.03, head[2]); R.halUp.commit(2);
      kuyruk(R.halDeck, tut.piyano, 2); kuyruk(R.furl, tut.furl, 1);
      { const e = tut.direk, yn = e ? Math.sign(e[0][0]) || 1 : 1, y0 = RIG.mastFoot[1], c = R.dirMandar, z = RIG.mastFoot[2]; c.set(0, yn * 0.055, y0 + 2.55 / ky, z + 0.05); let q = 1; if (e) for (const p of e) c.setP(q++, p); c.set(q++, yn * 0.09, y0 + 0.05, z + 0.12); c.commit(q); }
      // camadan halatları: bumba cundası -> güngörmez matafyonu
      const be = boomPt(RIG.boomLen - 0.06, 0.03, L('boomEnd'));
      [[R.reef1, REEF_MARK[1]], [R.reef2, REEF_MARK[2]]].forEach(([r, mark], k) => {
        const vc = Math.max(1 - mark, st.drop);
        if (mainUp) mainPoint(1, vc, st, tmp); else boomPt(mainChord(1 - mark), 0.12, tmp);
        const fr = boomPt(0.5 + k * 0.1, -0.06, tmp2);
        r.set(0, fr[0], fr[1], fr[2]); r.set(1, be[0], be[1] - 0.09, be[2]); r.set(2, be[0], be[1] + 0.02, be[2]); r.set(3, tmp[0], tmp[1], tmp[2]); r.commit(4);
      });
      // kaningam ve altabaşo gergisi
      const tk = mainUp ? mainPoint(0.01, Math.min(0.98, st.drop + 0.035), st, L('cunn')) : cp(L('cunn'), RIG.mainTack);
      R.cunn.set(0, tk[0], tk[1], tk[2]); R.cunn.set(1, RIG.mastFoot[0] + 0.04, RIG.mastFoot[1] + 0.2, RIG.mastFoot[2] + 0.1); R.cunn.commit(2);
      const cl = mainUp ? mainPoint(1, st.drop, st, L('clew')) : boomPt(RIG.mainFoot * 0.95, 0.06, L('clew'));
      R.out.set(0, cl[0], cl[1], cl[2]); R.out.set(1, be[0], be[1], be[2]); R.out.commit(2);
      // kıç ıstralya palangası
      // kıçı açık ya da basamaklı teknede palanganın iki kolu omuzluklara açılır, ortada geçit kalır
      for (let k = 0; k < 2; k++) { const o = (k - 0.5) * 0.035; R.back[k].set(0, RIG.backstayJoin[0] + o, RIG.backstayJoin[1], RIG.backstayJoin[2]); R.back[k].set(1, RIG.backstayDeck[0] + o * 2 + (k ? 1 : -1) * RIG.backAcik, RIG.backstayDeck[1], RIG.backstayDeck[2]); R.back[k].commit(2); }
      setBlock(4, RIG.backstayJoin); setBlock(5, [RIG.backAcik, RIG.backstayDeck[1], RIG.backstayDeck[2]]); setBlock(6, [0.09, RIG.mastFoot[1] + 0.03, RIG.mastFoot[2] + 0.12]); setBlock(7, [-0.09, RIG.mastFoot[1] + 0.03, RIG.mastFoot[2] + 0.12]);
      for (let i = 9; i < 12; i++) setBlock(i, [0, -50, 0]);
      blocks.instanceMatrix.needsUpdate = true;
      // şamandıra halatı (dünya ekseninde)
      const bowL = cp(L('bowCleat'), [0, sheerY(0.955) + 0.06, zOfS(0.955)]);
      if (s.moored && mooringWorld) {
        w.set(bowL[0], bowL[1], bowL[2]).applyMatrix4(wx);
        const a = [w.x, w.y, w.z], b = [mooringWorld.x, mooringWorld.y + 0.35, mooringWorld.z];
        const dist = Math.hypot(a[0] - b[0], a[2] - b[2]);
        R.moor.sag(0, 12, a, b, clamp(((s.moorLen || 4) + 0.6 - dist) * 0.55, 0.03, 1.2), () => -0.08); R.moor.commit(12);
        R.moor.mesh.visible = true;
      } else R.moor.mesh.visible = false;
      // rıhtım halatları ve demir zinciri (dünya ekseninde)
      { const B = rig.bag; usturmaca(B ? B.ust : 0); for (let i = 0; i < 2; i++) { const q = B && B.kic[i], r = R.kicH[i]; r.mesh.visible = !!q; if (!q) continue; const z = zOfS(0.035); w.set(q.yan * halfBeam(0.05) * 0.86, sheerY(0.035) + 0.05, z).applyMatrix4(wx); const d = Math.hypot(w.x - q.b[0], w.z - q.b[2]); r.sag(0, 12, [w.x, w.y, w.z], q.b, clamp(0.02 * d + Math.sqrt(q.bol * d) * 0.55, 0.01, 0.9), () => -0.06); r.commit(12); }
        const D = B && B.demir; R.zinc.mesh.visible = !!D; if (D) { w.set(0, sheerY(0.985) + 0.05, zOfS(0.985) - 0.10).applyMatrix4(wx); const bx = w.x, by = w.y, bz = w.z, dx = D.x - bx, dz = D.z - bz, u = Math.max(0.05, Math.hypot(dx, dz)), hb = D.D + by;
          if (D.asili < 1) { for (let k = 0; k < 14; k++) R.zinc.set(k, bx + dx * k / 13 * 0.04, by - hb * D.asili * k / 13, bz + dz * k / 13 * 0.04); R.zinc.commit(14); }
          else { const a = Math.max(D.H, 4) / D.w, s0 = Math.min(D.L, Math.sqrt(hb * hb + 2 * hb * a)), x0 = Math.min(u, a * Math.acosh(1 + hb / a)); void s0; for (let k = 0; k < 14; k++) { const q = Math.pow(k / 13, 1.5), x = x0 * q, y = a * (Math.cosh((x0 - x) / a) - 1), t0 = a * (Math.cosh(x0 / a) - 1) || 1; R.zinc.set(k, bx + dx / u * x, by - hb + y / t0 * hb, bz + dz / u * x); } R.zinc.commit(14); } } }

      // --- kurdeleler ---
      const tp = ttGeo.attributes.position.array, wind = Math.min(1, s.aws / 3);
      const wSide = s.awa >= 0 ? 1 : -1;                       // rüzgârüstü taraf
      TT.forEach((q, k) => {
        const isJib = q.sail === 'jib', fn = isJib ? jibPoint : mainPoint, vis = isJib ? jibUp : mainUp;
        const vq = isJib ? q.v : Math.max(q.v, st.drop + 0.02);
        fn(q.u, vq, st, tmp); fn(Math.min(1, q.u + 0.05), vq, st, tmp2);
        let dx = tmp2[0] - tmp[0], dz = tmp2[2] - tmp[2];
        if (!isJib) { fn(0.95, vq, st, tmp2); dx = tmp[0] - tmp2[0]; dz = tmp[2] - tmp2[2]; }
        const dl = Math.hypot(dx, dz) || 1; dx /= dl; dz /= dl;
        const nx = dz, nz = -dx;                              // yelken normali (yatay)
        const trim = isJib ? s.trimJib + (s.flokSapma || 0) * 15 * (q.v - 0.5) : s.trimMain;      // araba arkadaysa tepe açıktır: üst kurdele önce kalkar; öndeyse alttaki
        let lift = 0, stall = 0;
        if (isJib) { if (q.side === wSide) lift = smoothstep(-2.5, -6.5, trim); else stall = smoothstep(5, 10, trim); }
        else stall = Math.min(1, smoothstep(5, 11, trim) + smoothstep(1.5, 6, s.twistOpt - s.twist) * (0.35 + 0.65 * q.v));
        const calm = 1 - wind, off = q.side * 0.012;
        for (let i = 0; i <= SEG; i++) {
          const f = i / SEG, len = 0.19 * f;
          const fl = Math.sin(t * (17 + k) + f * 5 + k) * (0.25 * lift + 0.5 * stall + 0.04) * f;
          const up = (lift * 0.85 - stall * 0.5 - calm * 0.9) * f + fl * 0.5;
          const along = Math.cos(up) * (1 - stall * 0.6);
          const px = tmp[0] + nx * off + dx * len * along + nx * fl * 0.08 * q.side, py = tmp[1] + Math.sin(up) * len, pz = tmp[2] + nz * off + dz * len * along + nz * fl * 0.08;
          const o = ((k * (SEG + 1) + i) * 2) * 3, hw = vis ? 0.006 : 0;
          tp[o] = px; tp[o + 1] = py + hw; tp[o + 2] = pz; tp[o + 3] = px; tp[o + 4] = py - hw; tp[o + 5] = pz;
        }
      });
      ttGeo.attributes.position.needsUpdate = true;

      // --- rüzgâr göstergesi ve bayrak ---
      windex.rotation.y = -s.awa;
      const fp = flagGeo.attributes.position.array, fa = Math.atan2(-Math.sin(s.awa), Math.cos(s.awa));
      const fdx = -Math.sin(s.awa), fdz = Math.cos(s.awa), str = Math.min(1, s.aws / 5);
      for (let j = 0; j <= FM; j++) for (let i = 0; i <= FN; i++) {
        const f = i / FN, g = j / FM, o = (j * (FN + 1) + i) * 3;
        const wv = Math.sin(f * 7 - t * (6 + 5 * str) + g * 1.5) * 0.06 * f * (0.3 + str);
        const droop = (1 - str) * f * f * 0.45;
        fp[o] = flagTop[0] + fdx * f * flagW * (1 - droop * 0.5) + fdz * wv;
        fp[o + 1] = flagTop[1] - g * flagH - droop * (0.5 + 0.3 * g) * flagH / 0.42 + 0.02 * Math.sin(f * 5 - t * 7) * f;
        fp[o + 2] = flagTop[2] + fdz * f * flagW * (1 - droop * 0.5) - fdx * wv;
      }
      flagGeo.attributes.position.needsUpdate = true; flagGeo.computeVertexNormals();
      for (const rd of model.rudders) rd.rotation.y = s.rudder * 0.6;
      if (model.yeke && model.yeke.uzatma) { const q = model.yeke.uzatma; placeBetween(q.mesh, ...q.uc, ...q.el, 0.0105); }
      for (const wh of model.wheels) wh.rotation.z = -s.rudder * 2.4;          // simit: bir yandan öbür yana bir buçuk tur
    },
    // tekne değişirken: sahneye doğrudan eklenenleri ve bu armaya özgü malzemeyi bırak (gerisi tekne kökünün altında)
    dispose() { for (const r of [R.moor, R.zinc, ...R.kicH]) { scene.remove(r.mesh); r.geo.dispose(); } usG.dispose(); usM.dispose(); ttMat.dispose(); balon.dispose(); },
    // eğitim: adı verilen halatları parlat ve kalınlaştır (uzaktan seçilsin); null ile eski hâline döner
    highlight(keys, rad = 0.017) {
      const sig = keys ? keys.join() + '|' + rad.toFixed(3) : '';
      if (sig === hlSig) return;
      hlSig = sig;
      for (const k in HL) for (const r of HL[k]) {
        const on = !!keys && keys.includes(k);
        r.mesh.material = on ? M.ropeHL : r.mat; r.r = on ? Math.max(r.r0 * 2.6, rad) : r.r0;
        if (r.n > 1) r.commit(r.n);
      }
    },
    // eğitimdeki etiketler: tekne eksenindeki nokta (güncel)
    anchor(key, out) {
      const a = P[key] || STATIC[key];
      if (!a) return null;
      return out.set(a[0], a[1], a[2]).applyMatrix4(root.matrixWorld);
    },
  };
  const HL = { mainSheet: [...R.anaP, R.anaKP, ...R.anaS, R.anaKS], mainP: [...R.anaP, R.anaKP], mainS: [...R.anaS, R.anaKS], preventer: [R.prev], balMandar: [R.balH], balP: [R.balP], balS: [R.balS], gonUst: [R.gUst], gonAlt: [R.gAlt], tack: [R.tackR], vang: R.vang, jibP: [R.jibP], jibS: [R.jibS], halyard: [R.halUp, R.halDeck], reef1: [R.reef1], reef2: [R.reef2],
    cunningham: [R.cunn], outhaul: [R.out], backstay: R.back, furl: [R.furl], traveler: [R.trav], flokAraba: [R.rayP, R.rayS], moor: [R.moor], balanc: [R.balanc] };
  let hlSig = '';
  const STATIC = {
    mast: RIG.mp(0.6), spreader: [0.5, RIG.mp(0.47)[1], RIG.mp(0.47)[2] + 0.1], forestay: RIG.fs(0.5), backstay: [0, 6.2, 1.6], shroud: [0.95, 3.4, -0.6],
    winch: [RIG.winch[0], RIG.winch[1] + 0.12, RIG.winch[2]], clutch: [-RIG.clutch[0], RIG.clutch[1] + 0.08, RIG.clutch[2]], traveler: [0.3, RIG.travY, RIG.travZ], tiller: [0, 1.12, 2.2], havuz: [0, 0.72, 1.25], keel: [0, -0.9, -0.2], rudder: [0, -0.5, 3.0],
    pulpit: [0, 1.6, -3.9], stanchion: [1.1, 1.25, 0.2], jibCar: [RIG.jibCar[0], RIG.jibCar[1] + 0.06, RIG.jibCar[2]], halyardDeck: [0.3, deckFloor(0.3, -0.4) + 0.05, -0.4], furlDrum: [0, RIG.jibTack[1] - 0.08, RIG.jibTack[2] - 0.02],
    boomMid: [0, RIG.goose[1], RIG.goose[2] + 1.6], mainMid: [0.2, 5.5, 0.2], jibMid: [0.2, 4.2, -2.6], windex: [0, RIG.mastTop[1] + 0.25, RIG.mastTop[2] - 0.3], backTackle: [0, 1.5, 3.44],
  };
  return rig;
}
