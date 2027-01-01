// Yunuslar. Açıkta yol alan teknenin pruva dalgasına arada bir küçük bir sürü gelir: yan yana yüzer, sırayla sırtını gösterip nefes alır,
// biri sıçrar, bir iki dakika sonra dalıp gider. Gövde, kendi izlediği yolun üstünde bükülür: burun nereden geçtiyse kuyruk da oradan geçer.
// Ölçüler ve renk şişe burunlu yunusa (Tursiops truncatus) göredir; Saronik'te görülen tür.
import { THREE, clamp, smoothstep } from './lib.js';

const BOY = 2.5, K = BOY / 2.3, HAL = 34, NOK = 16, ADET = 5;
// [boy boyunca yer, sırt, karın, yarı en] (m, 2,3 m'lik gövde)
const KESIT = [[0, 0.010, 0.010, 0.012], [0.03, 0.022, 0.020, 0.030], [0.075, 0.031, 0.029, 0.036], [0.105, 0.072, 0.046, 0.062], [0.15, 0.108, 0.076, 0.095], [0.22, 0.138, 0.116, 0.130], [0.32, 0.163, 0.150, 0.153], [0.42, 0.173, 0.165, 0.163], [0.52, 0.163, 0.160, 0.153], [0.65, 0.130, 0.124, 0.114], [0.78, 0.090, 0.084, 0.068], [0.90, 0.055, 0.050, 0.030], [0.97, 0.026, 0.022, 0.014], [1.0, 0.012, 0.012, 0.010]];
function kesit(s, o) { let i = 0; while (i + 2 < KESIT.length && KESIT[i + 1][0] < s) i++; const a = KESIT[i], b = KESIT[i + 1], t = clamp((s - a[0]) / (b[0] - a[0]), 0, 1), k = t * t * (3 - 2 * t) * 0.5 + t * 0.5; for (let j = 0; j < 3; j++) o[j] = a[j + 1] + (b[j + 1] - a[j + 1]) * k; return o; }
// gövde ekseninde ağ: her nokta (s, yan, dik), normali (ileri, yan, dik), rengi
function govde() {
  const P = [], N = [], C = [], I = [], o = [0, 0, 0], q = [0, 0, 0];
  for (let i = 0; i <= HAL; i++) {
    const u = i / HAL, s = u < 0.35 ? u * u * 1.15 + u * 0.30 : 0.2459 + (u - 0.35) * 1.1602, e = 0.012; kesit(s, o); kesit(Math.min(1, s + e), q); const eg = ((q[0] + q[1]) - (o[0] + o[1])) / 2 / (e * 2.3);
    for (let j = 0; j < NOK; j++) {
      const a = j / NOK * 6.28319, cy = Math.cos(a), sx = Math.sin(a), h = cy > 0 ? o[0] : o[1], x = sx * o[2], y = cy * h; P.push(s, x, y); let nx = sx / Math.max(o[2], 1e-3), ny = cy / Math.max(h, 1e-3); const l = Math.hypot(nx, ny); nx /= l; ny /= l; const m = Math.hypot(1, eg); N.push(eg / m, nx / m, ny / m);      // ileri + yönü burun
      // sırt koyu, böğür açık gri, karın kirli beyaz; ağız çizgisi ve göz çevresi koyu
      const t = cy + 0.12 * Math.sin(s * 9), sr = smoothstep(0.15, 0.62, t), kr = smoothstep(-0.18, -0.62, t); let r = 0.118, g = 0.113, b = 0.106; r += (0.031 - r) * sr; g += (0.030 - g) * sr; b += (0.029 - b) * sr; r += (0.43 - r) * kr; g += (0.41 - g) * kr; b += (0.37 - b) * kr;
      const goz = Math.exp(-(Math.pow((s - 0.128) * 2.3 / 0.020, 2) + Math.pow((y + 0.008) / 0.016, 2))) * (Math.abs(sx) > 0.7 ? 1 : 0), ag = s < 0.13 ? Math.exp(-Math.pow((y + 0.006 - (s > 0.08 ? (s - 0.08) * 0.35 : 0)) / 0.005, 2)) * 0.7 : 0, kk = 1 - 0.85 * Math.max(goz, ag); C.push(r * kk, g * kk, b * kk);
    }
  }
  for (let i = 0; i < HAL; i++) for (let j = 0; j < NOK; j++) { const a = i * NOK + j, b = i * NOK + (j + 1) % NOK, c = a + NOK, d = b + NOK; I.push(a, c, b, b, c, d); }
  // yüzgeçler: iki yüzlü ince kanat. f(v): [ön s, arka s, yan, dik]; kal: kök kalınlığı
  const kanat = (f, kal, yatay, n = 7) => {
    const yn = yatay ? Math.sign(f(1)[2]) : -1; for (const yuz of [1, -1]) {
      const b0 = P.length / 3; for (let i = 0; i <= n; i++) { const v = i / n, w = f(v); for (let j = 0; j <= 4; j++) { const u = j / 4, s = w[0] + (w[1] - w[0]) * u, k = kal * (1 - v * 0.8) * Math.sqrt(Math.max(0, u * (1 - u))) * 2 * (1 - 0.45 * u) * yuz; P.push(s, yatay ? w[2] : w[2] + k, yatay ? w[3] + k : w[3]); N.push(0.25 * (0.4 - u), yatay ? 0 : yuz, yatay ? yuz : 0); const kn = yatay && yuz < 0 ? 0.11 : 0.032; C.push(kn, kn * 0.97, kn * 0.93); } }
      for (let i = 0; i < n; i++) for (let j = 0; j < 4; j++) { const a = b0 + i * 5 + j, c = a + 5; if (yn * yuz > 0) I.push(a, a + 1, c, a + 1, c + 1, c); else I.push(a, c, a + 1, a + 1, c, c + 1); }
    }
  };
  kanat((v) => [0.455 + 0.145 * Math.pow(v, 0.85), 0.600 + 0.040 * v - 0.030 * Math.sin(v * 3.1), 0, 0.140 + 0.235 * v], 0.014, false);
  for (const y of [1, -1]) { kanat((v) => [0.235 + 0.095 * Math.pow(v, 0.9), 0.300 + 0.060 * v, y * (0.100 + 0.20 * v), -0.085 - 0.15 * v], 0.010, true, 5); kanat((v) => [0.955 + 0.085 * Math.pow(v, 1.15), 1.005 + 0.062 * v - 0.030 * Math.sin(v * 2.6), y * 0.275 * v, 0], 0.011, true, 6); }
  return { P, N, C, I, n: P.length / 3 };
}

export function createYunus(G, scene) {
  const B = govde(), n = B.n, geo = new THREE.BufferGeometry(), pos = new Float32Array(n * 3 * ADET), nor = new Float32Array(n * 3 * ADET), ren = new Float32Array(n * 3 * ADET), ix = [];
  for (let k = 0; k < ADET; k++) { for (let i = 0; i < n; i++) { const t = 0.86 + 0.07 * k; ren[(k * n + i) * 3] = B.C[i * 3] * t; ren[(k * n + i) * 3 + 1] = B.C[i * 3 + 1] * t; ren[(k * n + i) * 3 + 2] = B.C[i * 3 + 2] * t; } for (const q of B.I) ix.push(q + k * n); }
  const aP = new THREE.BufferAttribute(pos, 3), aN = new THREE.BufferAttribute(nor, 3); aP.setUsage(THREE.DynamicDrawUsage); aN.setUsage(THREE.DynamicDrawUsage); geo.setAttribute('position', aP); geo.setAttribute('normal', aN); geo.setAttribute('color', new THREE.BufferAttribute(ren, 3)); geo.setIndex(ix);
  const mat = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.42, metalness: 0, clearcoat: 0.9, clearcoatRoughness: 0.12, envMapIntensity: 0.62, side: THREE.DoubleSide }), mesh = new THREE.Mesh(geo, mat); mesh.frustumCulled = false; mesh.visible = false; scene.add(mesh);
  const hd = new THREE.Vector3(), hq = new THREE.Vector3(); let hdT = 0, gosT = 1.5;
  const Y = []; let t = 0, bekle = 260 + Math.random() * 380, kip = 'yok', sure = 0, adet = 0, soylendi = false; const rnd = (a, b) => a + Math.random() * (b - a), SU = new THREE.Vector4(0, 0, 1, 0), ST = [new THREE.Vector4(0, 0, 1, 0), new THREE.Vector4(0, 0, 1, 0)];
  // pruvanın önünde ve omuzluklarda yerler: [ileri, yan] (tekne boyuna göre)
  const SLOT = [[0.62, 1.5], [0.80, -1.9], [0.45, -3.4], [1.02, 0.5], [0.34, 4.2]];
  function cagir(yakin) {
    const s = G.s, L = G.BD.spec.boy, yn = Math.random() < 0.5 ? 1 : -1, S = Math.sin(s.psi), C = Math.cos(s.psi); adet = 3 + ((Math.random() * (ADET - 2)) | 0); kip = 'gel'; sure = 0; soylendi = false; Y.length = 0;
    for (let k = 0; k < adet; k++) { const on = yakin ? SLOT[k][0] * L : rnd(40, 75), ya = yakin ? SLOT[k][1] : yn * rnd(60, 95) + k * 3; Y.push({ x: s.x + S * on + C * ya, z: s.z - C * on + S * ya, vx: S * Math.max(2, s.u), vz: -C * Math.max(2, s.u), D: 0, yaylar: [], son: rnd(0, 7), derin: rnd(0.9, 1.3), h: 0, su: 0, faz: rnd(0, 6), olcek: rnd(0.86, 1.06), sonraki: rnd(1, 14), dis: false, ust: -9 }); }
    mesh.visible = true;
  }
  // yolun üstünde, gidilen D uzaklığında derinlik (su yüzüne göre, +yukarı)
  function dik(y, D) { let h = -y.derin; for (const a of y.yaylar) { const u = (D - a.D0) / a.yari; if (u > -1 && u < 1) { const b = 1 - u * u; h = Math.max(h, -y.derin + (a.tepe + y.derin) * b * b); } } return h; }
  const api = {
    mesh, cagir, damga: ST, get kip() { return kip; }, get suru() { return Y; },
    shift(dx, dz) { for (const y of Y) { y.x -= dx; y.z -= dz; } },
    update(dt, waves) {
      if (G.paused) return; const s = G.s; if (kip !== 'yok' && Y.length && Math.hypot(Y[0].x - s.x, Y[0].z - s.z) > 420) { kip = 'yok'; Y.length = 0; bekle = rnd(200, 600); }      // tekne zaman atlayınca sürü geride kalır
      ST[0].w *= Math.exp(-dt * 2.2); ST[1].w *= Math.exp(-dt * 2.2);
      if (kip === 'yok') {
        mesh.visible = false; const a = G.abs(); if (!G.started || G.demo || (G.tutorial && G.tutorial.active) || s.u < 1.8 || G.L.night > 0.35 || G.env.rain > 0.3) return;
        bekle -= dt; if (bekle > 0) return; if (G.geo.sd(a[0], a[1]) < 500) { bekle = 20; return; } cagir(false); return;
      }
      t += dt; sure += dt; const L = G.BD.spec.boy, S = Math.sin(s.psi), C = Math.cos(s.psi), bx = S * s.u + C * (s.v || 0), bz = -C * s.u + S * (s.v || 0);
      if (kip === 'gel' && sure > 24) { kip = 'yuz'; sure = 0; } if (kip === 'yuz' && (sure > 62 + adet * 11 || s.u < 1.3 || s.moored)) { kip = 'git'; sure = 0; } if (kip === 'git' && sure > 17) { kip = 'yok'; bekle = rnd(520, 1300); Y.length = 0; mesh.visible = false; return; }
      for (let k = 0; k < Y.length; k++) {
        const y = Y[k], q = SLOT[k], sal = Math.sin(t * 0.31 + y.faz) * 1.3, on = q[0] * L + 1.2 + Math.sin(t * 0.23 + y.faz * 2) * 1.6, ya = q[1] * Math.max(1, L / 9) + sal; let hx, hz, vmax = 8.6;
        if (kip === 'git') { const yn = q[1] > 0 ? 1 : -1; hx = bx * 1.1 + C * yn * 5.5 + S * 2.5; hz = bz * 1.1 + S * yn * 5.5 - C * 2.5; } else { const dx = s.x + S * on + C * ya - y.x, dz = s.z - C * on + S * ya - y.z, d = Math.hypot(dx, dz), g = Math.min(1, d / 14); hx = bx + dx * 0.55 + (d > 20 ? dx / d * 3 : 0) * g; hz = bz + dz * 0.55 + (d > 20 ? dz / d * 3 : 0) * g; }
        // birbirine değmesinler, tekneye girmesinler
        for (let j = 0; j < Y.length; j++) if (j !== k) { const ex = y.x - Y[j].x, ez = y.z - Y[j].z, e = Math.hypot(ex, ez) || 1; if (e < 1.7) { hx += ex / e * (1.7 - e) * 2.2; hz += ez / e * (1.7 - e) * 2.2; } }
        { const ex = y.x - s.x, ez = y.z - s.z, f = ex * S - ez * C, r = ex * C + ez * S, gen = L * 0.19 + 0.75; if (Math.abs(f) < L * 0.56 && Math.abs(r) < gen) { const i = (r >= 0 ? 1 : -1) * (gen - Math.abs(r)) * 4; hx += C * i; hz += S * i; } }
        let hv = Math.hypot(hx, hz) || 1; const lim = clamp(hv, 2.2, vmax); hx *= lim / hv; hz *= lim / hv; const kt = Math.min(1, dt * 1.6); y.vx += (hx - y.vx) * kt; y.vz += (hz - y.vz) * kt; y.x += y.vx * dt; y.z += y.vz * dt; const v = Math.hypot(y.vx, y.vz) || 1; y.D += v * dt;
        // sıradaki çıkış: çoğu sırt gösterip nefes almak, arada bir sıçrayış (hızlıyken ve sürü keyifliyken)
        if (y.D > y.sonraki) { const sic = v > 3.6 && Math.random() < (kip === 'gel' ? 0.34 : 0.16), yari = sic ? clamp(v * 0.62, 2.6, 4.2) : clamp(v * 0.42, 1.5, 2.6); y.yaylar.push({ D0: y.D + yari, yari, tepe: sic ? rnd(0.75, 1.25) : rnd(0.02, 0.10), sic }); if (y.yaylar.length > 3) y.yaylar.shift(); y.sonraki = y.D + 2 * yari + v * rnd(1.6, 5.5); }
        y.su += ((waves ? waves.height(y.x, y.z) : 0) - y.su) * Math.min(1, dt * 9); y.h = dik(y, y.D); const ust = y.h > -0.12;
        if (ust && !y.dis) { const a = y.yaylar[y.yaylar.length - 1], g = a && a.sic ? 1 : 0.35; sicrat(y, v, g, true); } if (!ust && y.dis) { const a = y.yaylar[y.yaylar.length - 1], g = a && a.sic ? 1 : 0.25; sicrat(y, v, g, false); } y.dis = ust; kur(y, k, v);
      }
      for (let k = Y.length; k < ADET; k++) pos.fill(0, k * n * 3, (k + 1) * n * 3);
      aP.needsUpdate = aN.needsUpdate = true;
      // ekip de görür: boştaki biri eliyle gösterir, ötekiler bakar
      let en = null, ed = 42; for (const y of Y) { const d = Math.hypot(y.x - s.x, y.z - s.z); if (y.dis && d < ed) { ed = d; en = y; } } hdT -= dt; gosT -= dt;
      if (en) { const dx = en.x - s.x, dz = en.z - s.z; hq.set(dx * C + dz * S, en.su + en.h - (s.y || 0), dz * C - dx * S); if (hdT > 0) hd.lerp(hq, Math.min(1, dt * 5)); else hd.copy(hq); hdT = 2.5; if (gosT <= 0 && G.ekip && G.ekip.gem && G.ekip.gem.goster) { gosT = rnd(4.5, 10); G.ekip.gem.goster(hd, 3.4); } }
      if (!soylendi && (kip === 'yuz' || Y.some((y) => y.dis && Math.hypot(y.x - s.x, y.z - s.z) < 45))) { soylendi = true; G.say('Yunuslar! Pruvaya geliyorlar.', 'crew', 4); }
    },
  };
  function sicrat(y, v, g, cikis) {
    const ux = y.vx / v, uz = y.vz / v, px = y.x, pz = y.z; if (G.particles) { G.particles.yarilma(px + ux * 0.1, y.su + 0.03, pz + uz * 0.1, y.vx, y.vz, g, cikis); if (cikis) G.particles.soluk(px - ux * 0.35, y.su + 0.25, pz - uz * 0.35, y.vx, y.vz); } const d = ST[0].w < ST[1].w ? ST[0] : ST[1]; d.set(px, pz, 0.30 + 0.35 * g, 0.35 + 0.55 * g);
    if (G.audioEv) { const q = [px, y.su, pz]; if (cikis) G.audioEv('nefes', q); else G.audioEv('suya', [px, y.su, pz, g]); }
  }
  // gövdeyi yolun üstüne oturt
  function kur(y, k, v) {
    const ux = y.vx / v, uz = y.vz / v, rx = -uz, rz = ux, o = k * n * 3, O = y.olcek, LL = BOY * O, kuy = 0.055 * O, w = 2 * Math.PI * clamp(v * 0.42, 1.1, 2.9);
    // s başına eksen: nokta, ileri (burna doğru) ve yukarı yönü. Kuyruk vuruşu dikine, geriye doğru büyür.
    // Gövde yolu tam izleyecek kadar bükülmez: yarısı düz kalır.
    const D0 = y.D - 0.45 * LL, h0 = dik(y, D0), m0 = (dik(y, D0 + 0.12) - dik(y, D0 - 0.12)) / 0.24, ek = (s) => { const D = y.D - s * LL; return dik(y, D) * 0.48 + (h0 + m0 * (D - D0)) * 0.52 + kuy * s * s * Math.sin(w * t - s * 4.2 + y.faz); };
    let sonS = -9, cy = 0, fx = 1, fy = 0; const P = B.P, Q = B.N;
    for (let i = 0; i < n; i++) {
      const s = P[i * 3]; if (s !== sonS) { sonS = s; cy = ek(s); const e = 0.03, dy = (ek(s - e) - ek(s + e)) / (2 * e * LL), l = Math.hypot(1, dy); fx = 1 / l; fy = dy / l; }
      const yan = P[i * 3 + 1] * K * O, di = P[i * 3 + 2] * K * O, g = -s * LL - fy * di, j = o + i * 3; pos[j] = y.x + ux * g + rx * yan; pos[j + 1] = y.su + cy + fx * di; pos[j + 2] = y.z + uz * g + rz * yan;
      const na = Q[i * 3], nb = Q[i * 3 + 1], nc = Q[i * 3 + 2], ni = na * fx - nc * fy; nor[j] = ux * ni + rx * nb; nor[j + 1] = na * fy + nc * fx; nor[j + 2] = uz * ni + rz * nb;
    }
  }
  return api;
}
