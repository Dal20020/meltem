// Güverte donanımı. Parça kitaplığı (takim) ve her teknenin kendi donatımı (DONAT). Parçalar gerçek ölçüleriyle (m) verilir; tekne büyüse de
// vinç, simit, kaporta, koltuk insan boyunda kalır. Biçimler o türden teknelerde görülen çözümlerden yola çıkılarak burada çizilmiştir.
import { THREE, lerp, smoothstep, clamp, placeBetween } from './lib.js';
import { zOfS, sOfZ, sheerY, halfBeam, hullHalfWidth } from './hull.js';
import { PLAN, DK, deckY, featureAt, duvarNokta, duvarDik, yuzeyDik, satirlar } from './guverte.js';
import { zK } from './govde.js';

const V3 = (a) => new THREE.Vector3(a[0], a[1], a[2]), fnk = (f, s) => typeof f === 'function' ? f(s) : f;

export function takim(c) {
  const { root, M, kx, ky, kz, RIG } = c, rx = (m) => m / kx, ry = (m) => m / ky, rz = (m) => m / kz, SAT = satirlar(), n3 = [0, 0, 0], p3 = [0, 0, 0];
  const cyl = c.geo.cyl, cyl6 = c.geo.cyl6, box = c.geo.box, sph = c.geo.sph;
  const T = {
    rx, ry, rz,
    // güvertede nokta (s, x), h: yüzeyden gerçek yükseklik
    N: (s, x, h = 0) => [x, deckY(s, x) + ry(h), zOfS(s)],
    ekle(geo, mat, ad) { const m = new THREE.Mesh(geo, mat); if (ad) m.name = ad; root.add(m); return m; },
    ag(pos, idx, mat, uv) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); if (uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return T.ekle(g, mat); },
    cubuk(a, b, r, mat = M.steel, geo = cyl) { const m = new THREE.Mesh(geo, mat); placeBetween(m, a[0], a[1], a[2], b[0], b[1], b[2], r); root.add(m); return m; },
    kutu(p, sz, mat, ry_ = 0, rx_ = 0) { const m = new THREE.Mesh(box, mat); m.position.set(p[0], p[1], p[2]); m.scale.set(rx(sz[0]), ry(sz[1]), rz(sz[2])); if (ry_ || rx_) m.rotation.set(rx_, ry_, 0); root.add(m); return m; },
    kure(p, r, mat) { const m = new THREE.Mesh(sph, mat); m.position.set(p[0], p[1], p[2]); m.scale.set(rx(r[0] || r), ry(r[1] || r), rz(r[2] || r)); root.add(m); return m; },
    boru(pts, r, mat = M.steel, seg = 24, kapali = false, yan = 7) { return T.ekle(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(V3), kapali, 'centripetal'), seg, r, yan, kapali), mat); },
    // yüzeye serilen levha: güvertenin ya da damın biçimini izler; h: kalınlık (gerçek m). Kenarları aşağı iner.
    levha(mat, sa, sb, xa, xb, h = 0.012, nx = 4) {
      const R = [sa, ...SAT.filter((s) => s > sa + 5e-4 && s < sb - 5e-4), sb], C = nx + 1, pos = [], uv = [], idx = [], off = ry(h);
      for (const s of R) { const a = fnk(xa, s), b = fnk(xb, s); for (let i = 0; i <= nx; i++) { const x = lerp(a, b, i / nx); yuzeyDik(s, x, n3); pos.push(x + n3[0] * off, deckY(s, x) + n3[1] * off, zOfS(s) + n3[2] * off); uv.push((x - a) * kx, (s - sa) * 7.6 * kz); } }
      for (let i = 0; i < R.length - 1; i++) for (let j = 0; j < nx; j++) { const p = i * C + j, r = p + C; idx.push(p, p + 1, r, p + 1, r + 1, r); }
      const m = R.length - 1, kenar = []; for (let j = 0; j <= nx; j++) kenar.push(j); for (let i = 1; i <= m; i++) kenar.push(i * C + nx); for (let j = nx - 1; j >= 0; j--) kenar.push(m * C + j); for (let i = m - 1; i > 0; i--) kenar.push(i * C);
      const b0 = pos.length / 3; for (const k of kenar) { const x = pos[k * 3], y = pos[k * 3 + 1], z = pos[k * 3 + 2]; pos.push(x, y, z, x, y - off * 1.6 - 0.002, z); uv.push(0, 0, 0, 0.03); }
      for (let i = 0; i < kenar.length; i++) { const p = b0 + 2 * i, r = b0 + 2 * ((i + 1) % kenar.length); idx.push(p, p + 1, r, p + 1, r + 1, r); }
      return T.ag(pos, idx, mat, uv);
    },
    // kamara duvarında cam ya da kaplama (iki bordada). ha, hb: duvar yüksekliği oranları (sayı ya da f(t)); us: köşe yuvarlaklığı üssü (0: dik köşe); egik: uçların yatıklığı
    duvar(mat, sa, sb, ha, hb, o = {}) {
      const { us = 3.2, off = 0.006, n = 22, m = 4, egik = 0, cerceve = null, r = 0.0085, uv: uK = 1, yan = [1, -1] } = o;
      for (const sg of yan) {
        const pos = [], uv = [], idx = [], ust = [], alt = [];
        for (let i = 0; i <= n; i++) {
          const t = us ? 0.5 - 0.5 * Math.cos(Math.PI * i / n) : i / n, k = us ? Math.pow(Math.max(0, 1 - Math.pow(Math.abs(2 * t - 1), us)), 1 / us) : 1, lo = fnk(ha, t), hi = fnk(hb, t), hm = (lo + hi) / 2, hh = (hi - lo) / 2 * k;
          for (let j = 0; j <= m; j++) { const h = lerp(hm - hh, hm + hh, j / m), s = lerp(sa, sb, t) + egik * (h - hm); duvarNokta(s, h, sg, p3); duvarDik(s, h, sg, n3); const q = [p3[0] + n3[0] * off, p3[1] + n3[1] * off, p3[2] + n3[2] * off]; pos.push(...q); uv.push((p3[1] - 0.8) * ky * uK, (s - sa) * 7.6 * kz * uK); if (j === 0) alt.push(q); if (j === m) ust.push(q); }
        }
        for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const p = i * (m + 1) + j, q = p + m + 1; if (sg > 0) idx.push(p, q, p + 1, p + 1, q, q + 1); else idx.push(p, p + 1, q, p + 1, q + 1, q); }
        T.ag(pos, idx, mat, uv);
        if (cerceve) { const L = [...alt, ...ust.reverse()].map((q) => [q[0] + sg * 0.002, q[1], q[2]]), F = []; for (const q of L) if (!F.length || Math.hypot(q[0] - F[F.length - 1][0], q[1] - F[F.length - 1][1], q[2] - F[F.length - 1][2]) > 0.006) F.push(q); T.boru(F, r, cerceve, 72, true, 5); }
      }
    },
    // yuvarlak ya da oval lumboz: döküm halka ve cam
    lumboz(s, h, bo, yu, mat = M.steel, kal = 0.013) {
      for (const sg of [1, -1]) {
        const C = [0, 0, 0], N_ = [0, 0, 0], A = [0, 0, 0], B = [0, 0, 0]; duvarNokta(s, h, sg, C); duvarDik(s, h, sg, N_); duvarNokta(s + 0.004, h, sg, A); duvarNokta(s - 0.004, h, sg, B);
        const ts = [A[0] - B[0], A[1] - B[1], A[2] - B[2]], l = Math.hypot(...ts); for (let i = 0; i < 3; i++) ts[i] /= l; const th = [N_[1] * ts[2] - N_[2] * ts[1], N_[2] * ts[0] - N_[0] * ts[2], N_[0] * ts[1] - N_[1] * ts[0]]; if (th[1] < 0) for (let i = 0; i < 3; i++) th[i] = -th[i];
        const P = (a, e, k) => { const u = Math.cos(a) * rz(bo) * k, v = Math.sin(a) * ry(yu) * k; return [0, 1, 2].map((i) => C[i] + N_[i] * e + ts[i] * u + th[i] * v); }, L = []; for (let i = 0; i < 20; i++) L.push(P(i / 20 * Math.PI * 2, 0.006, 1)); T.boru(L, rx(kal), mat, 28, true, 6);
        const pos = [...P(0, 0.005, 0)], idx = []; for (let i = 0; i <= 20; i++) pos.push(...P(i / 20 * Math.PI * 2, 0.005, 0.98)); for (let i = 1; i <= 20; i++) if (sg < 0) idx.push(0, i + 1, i); else idx.push(0, i, i + 1); T.ag(pos, idx, M.glass);
      }
    },
    // kaporta: w en, l boy (gerçek m). tip: alu (çerçeveli), gomme (güverteyle aynı düzeyde koyu cam), ahsap (ahşap kasa, cam)
    kaporta(s, x, w, l, tip = 'alu') {
      const hw = rx(w / 2), hl = rz(l / 2) / 7.6; DK.kaporta.push([x, zOfS(s), hw, hl * 7.6]);
      if (tip === 'gomme') { T.levha(M.black, s - hl, s + hl, x - hw, x + hw, 0.006); T.levha(M.glass, s - hl * 0.95, s + hl * 0.95, x - hw * 0.95, x + hw * 0.95, 0.010); return; }
      const ah = tip === 'ahsap'; T.levha(ah ? M.wood : M.alu, s - hl, s + hl, x - hw, x + hw, ah ? 0.075 : 0.034); T.levha(M.glass, s - hl * 0.84, s + hl * 0.84, x - hw * 0.84, x + hw * 0.84, ah ? 0.080 : 0.041);
      for (const e of [-1, 1]) { const q = T.N(s - hl * 0.9, x + e * hw * 0.6, ah ? 0.09 : 0.048); T.kutu(q, [0.05, 0.016, 0.03], ah ? M.bronz : M.steel); }
      if (ah) for (let i = -1; i <= 1; i++) { const a = T.N(s - hl * 0.8, x + i * hw * 0.42, 0.10), b = T.N(s + hl * 0.8, x + i * hw * 0.42, 0.10); T.cubuk(a, b, rx(0.006), M.bronz, cyl6); }
    },
    // kelebek ışıklık: iki yana açılan camlı çatı, pirinç çubuklu
    isiklik(s, w, l, h = 0.20) {
      const hw = rx(w / 2), hl = rz(l / 2), z = zOfS(s), y0 = deckY(s, hw) - ry(0.02); DK.kaporta.push([0, z, hw, hl]); const y1 = y0 + ry(h * 0.55), y2 = y0 + ry(h), pos = [], idx = [], Q = (a, b, c2, d) => { const i = pos.length / 3; pos.push(...a, ...b, ...c2, ...d); idx.push(i, i + 1, i + 2, i, i + 2, i + 3); };
      for (const e of [1, -1]) { Q([hw, y0, z + e * hl], [hw, y1, z + e * hl], [-hw, y1, z + e * hl], [-hw, y0, z + e * hl]); Q([hw, y1, z + e * hl], [0, y2, z + e * hl], [0, y2, z + e * hl], [-hw, y1, z + e * hl]); Q([e * hw, y0, z - hl], [e * hw, y1, z - hl], [e * hw, y1, z + hl], [e * hw, y0, z + hl]); Q([e * hw * 1.06, y1 - 0.004, z - hl * 1.04], [0, y2 + 0.004, z - hl * 1.04], [0, y2 + 0.004, z + hl * 1.04], [e * hw * 1.06, y1 - 0.004, z + hl * 1.04]); }
      const m = T.ag(pos, idx, M.wood); const cam = [], ci = []; for (const e of [1, -1]) for (const [a, b] of [[-0.92, -0.05], [0.05, 0.92]]) { const i = cam.length / 3, f = (u, v) => [e * hw * lerp(0.96, 0.12, u), lerp(y1, y2, lerp(0.09, 0.88, u)) + 0.010, z + hl * v]; cam.push(...f(0, a), ...f(1, a), ...f(1, b), ...f(0, b)); if (e > 0) ci.push(i, i + 2, i + 1, i, i + 3, i + 2); else ci.push(i, i + 1, i + 2, i, i + 2, i + 3); } T.ag(cam, ci, M.glass);
      for (const e of [1, -1]) for (let k = 0; k < 7; k++) { const zz = z + hl * lerp(-0.84, 0.84, k / 6); T.cubuk([e * hw * 0.90, lerp(y1, y2, 0.10) + ry(0.028), zz], [e * hw * 0.14, lerp(y1, y2, 0.86) + ry(0.028), zz], rx(0.0055), M.bronz, cyl6); } return m;
    },
    // tutamak: ayaklar üstünde çıta (ahşap) ya da boru (çelik)
    tutamak(sa, sb, xf, mat = M.wood, n = 5, h = 0.06) {
      for (const sg of [1, -1]) { const L = []; for (let i = 0; i <= 16; i++) { const s = lerp(sa, sb, i / 16); L.push(T.N(s, sg * fnk(xf, s), h)); } T.boru(L, rx(0.0135), mat, 32); for (let i = 0; i < n; i++) { const s = lerp(sa, sb, (i + 0.12) / (n - 0.76)), p = T.N(s, sg * fnk(xf, s)); if (mat === M.wood) T.kutu([p[0], p[1] + ry(h * 0.45), p[2]], [0.024, h, 0.06], mat); else T.cubuk(p, [p[0], p[1] + ry(h), p[2]], rx(0.010), mat, cyl6); } }
    },
    // yol boyunca dikilen tahta (kolçak, ayaklık, bank sırtı)
    tahta(pts, h, t, mat = M.wood) {
      const pos = [], idx = [], n = pts.length, tx = rx(t) / 2, H = ry(h), uv = []; let L = 0;
      for (let i = 0; i < n; i++) { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)], dx = b[0] - a[0], dz = b[2] - a[2], l = Math.hypot(dx, dz) || 1, ux = dz / l * tx, uz = -dx / l * tx, p = pts[i]; if (i) L += Math.hypot((p[0] - pts[i - 1][0]) * kx, (p[2] - pts[i - 1][2]) * kz); pos.push(p[0] - ux, p[1], p[2] - uz, p[0] - ux, p[1] + H, p[2] - uz, p[0] + ux, p[1] + H, p[2] + uz, p[0] + ux, p[1], p[2] + uz); uv.push(0, L, h, L, h + t, L, 0, L); }
      const Y = []; for (let i = 0; i < n - 1; i++) for (let k = 0; k < 4; k++) { const a = i * 4 + k, b = i * 4 + (k + 1) % 4; Y.push([a, b, a + 4, b + 4]); } const P2 = [], U2 = []; const it = (k) => { const j = P2.length / 3; P2.push(pos[k * 3], pos[k * 3 + 1], pos[k * 3 + 2]); U2.push(uv[k * 2], uv[k * 2 + 1]); return j; };
      for (const [a, b, d, e] of Y) { const A = it(a), B = it(b), D = it(d), E = it(e); idx.push(A, D, B, B, D, E); } for (const k of [0, (n - 1) * 4]) { const A = it(k), B = it(k + 1), C = it(k + 2), D = it(k + 3); if (k) idx.push(A, C, B, A, D, C); else idx.push(A, B, C, A, C, D); } return T.ag(P2, idx, mat, U2);
    },
    // vinç: r gövde yarıçapı (gerçek m)
    vinc(x, z, k = 1, mat = M.steel) { for (const sg of [1, -1]) { const m = T.ekle(c.vincGeo, mat, 'vinc'); m.position.set(sg * x, deckY(sOfZ(z), x) - 0.002, z); m.scale.set(k / kx, k / ky, k / kz); const kol = T.ekle(c.vincGeo, M.black); kol.position.set(sg * x, deckY(sOfZ(z), x) + ry(0.108 * k), z); kol.scale.set(0.62 * k / kx, 0.16 * k / ky, 0.62 * k / kz); } },
    // düz levhalı kaporta kapağı (sürgülü giriş kapağı) ve kapı
    giris({ w = 0.62, l = 0.62, mat = M.gel, kapi = M.wood, cam = false, surgu = true } = {}) {
      const P = PLAN, s0 = P.kb[1][0] + 0.002, hw = rx(w / 2), sl = rz(l) / 7.6, y = P.ck[1] + 0.0045; if (surgu) { DK.kaporta.push([0, zOfS(s0 + sl / 2), hw, sl * 3.8]); T.levha(mat, s0, s0 + sl, -hw, hw, 0.045); } if (cam) T.levha(M.glass, s0 + sl * 0.12, s0 + sl * 0.86, -hw * 0.82, hw * 0.82, 0.052);
      if (surgu) for (const sg of [1, -1]) T.levha(mat === M.wood ? M.wood : M.alu, s0, s0 + sl * 1.75, sg > 0 ? hw * 1.02 : -hw * 1.02 - rx(0.03), sg > 0 ? hw * 1.02 + rx(0.03) : -hw * 1.02, 0.036, 1);      // sürgü rayları
      const x1 = hw * 0.90, x0 = hw * 0.80, sA = P.kb[0][0] + 0.0012, sB = P.kb[1][0] - 0.0008; T.levha(kapi, sA, sB, -x0, x0, 0.012); for (const sg of [1, -1]) T.levha(mat === M.wood ? M.wood : M.black, sA, sB, sg > 0 ? x0 : -x1, sg > 0 ? x1 : -x0, 0.018, 1);
      if (kapi === M.wood) for (const k of [0.36, 0.68]) T.levha(M.black, lerp(sA, sB, k) - 0.00025, lerp(sA, sB, k) + 0.00025, -x0, x0, 0.0135, 2); return y;
    },
    // kamaranın havuzluğa bakan duvarı: sancakta göstergeler (n adet), iskelede motor panosu ve hava ızgarası, altta hoparlör. w: kapının eni (gerçek m)
    pano({ w = 0.62, n = 3, motor = true, cer = M.black } = {}) {
      const P = PLAN, sA = P.kb[0][0] + 0.0012, sB = P.kb[1][0] - 0.0008, xo = rx(w / 2 + 0.16), boyD = Math.hypot((deckY(sB, xo) - deckY(sA, xo)) * ky, (zOfS(sB) - zOfS(sA)) * kz), ic = w / 2 + 0.085, dis = featureAt(lerp(sA, sB, 0.6)).hw * kx - 0.075, yer = dis - ic; T.panoBoy = [boyD, yer];
      if (boyD < 0.15 || yer < 0.11) return;
      // duvarda parça: x (gerçek m, + sancak), f: duvarın boyunda yeri (0 dip, 1 dam), off: duvardan çıkıntı; r: harita dikdörtgeni
      const koy = (x, f, off, en, boy, kal, mat, r) => {
        const sm = lerp(sA, sB, f), mx = rx(x), e = 7e-4; let uy = (deckY(sm + e, mx) - deckY(sm - e, mx)) * ky, uz = (zOfS(sm + e) - zOfS(sm - e)) * kz; const l = Math.hypot(uy, uz); uy /= l; uz /= l; const ny = -uz, nz = uy, g = r ? new THREE.PlaneGeometry(1, 1) : new THREE.BoxGeometry(1, 1, 1);
        if (r) { const q = g.attributes.uv; for (let i = 0; i < 4; i++) q.setXY(i, lerp(r[0], r[2], q.getX(i)), lerp(1 - r[3], 1 - r[1], q.getY(i))); }
        g.applyMatrix4(new THREE.Matrix4().set(en / kx, 0, 0, mx, 0, uy * boy / ky, ny * kal / ky, deckY(sm, mx) + ry(ny * off), 0, uz * boy / kz, nz * kal / kz, zOfS(sm) + rz(nz * off), 0, 0, 0, 1)); return T.ekle(g, mat);
      };
      const k = Math.min(1, boyD / 0.27), g = 0.112 * k, ar = 0.130 * k, say = Math.min(n, Math.max(1, Math.floor((yer + 0.02) / ar))), f0 = clamp(1 - (g * 0.5 + 0.045) / boyD, 0.45, 0.72);
      for (let i = 0; i < say; i++) { const x = ic + g / 2 + i * ar; koy(x, f0, 0.011, g, g, 0.022, cer); koy(x, f0, 0.0226, g * 0.84, g * 0.84, 1, M.pano, [i * 0.25 + 0.01, 0.01, i * 0.25 + 0.24, 0.49]); }
      if (motor && yer > 0.16) { const e = Math.min(0.155 * k, yer); koy(-(ic + e / 2), f0, 0.006, e, e, 0.012, M.black); koy(-(ic + e / 2), f0, 0.0126, e * 0.96, e * 0.96, 1, M.pano, [0.75, 0, 1, 0.5]); if (yer > e + 0.26) koy(-(ic + e + 0.05 + 0.115 * k), f0, 0.004, 0.23 * k, 0.115 * k, 1, M.pano, [0, 0.5, 0.5, 1]); }
      else if (yer > 0.2) koy(-(ic + 0.12 * k), f0, 0.004, 0.23 * k, 0.115 * k, 1, M.pano, [0, 0.5, 0.5, 1]);
      if (boyD > 0.40 && yer > 0.24) for (const sg of [1, -1]) koy(sg * (ic + yer * 0.55), clamp(0.10 / boyD + 0.10, 0.18, 0.36), 0.004, 0.17, 0.17, 1, M.pano, [0.5, 0.5, 0.75, 1]);
    },
    // pusula: kase, içinde kuzeyi gösteren kart, pruva çizgisi, üstünde cam kubbe. r gerçek yarıçap, egim: karta bakan göze doğru yatıklık (rad)
    pusulaKur(p, r = 0.065, egim = 0.45, kase = M.black) {
      const G = new THREE.Group(), E = new THREE.Group(), ek = (g, m, ust = E) => { const q = new THREE.Mesh(g, m); ust.add(q); return q; }; G.position.set(p[0], p[1], p[2]); G.scale.set(1 / kx, 1 / ky, 1 / kz); E.rotation.x = egim; G.add(E); root.add(G);
      const g1 = new THREE.CylinderGeometry(r * 1.16, r * 0.92, r * 0.75, 26, 1); g1.translate(0, -r * 0.42, 0); ek(g1, kase); const g2 = new THREE.TorusGeometry(r * 1.06, r * 0.11, 8, 30); g2.rotateX(Math.PI / 2); ek(g2, kase);
      const D = new THREE.Group(); D.position.y = r * 0.06; E.add(D); const g3 = new THREE.CircleGeometry(r * 0.90, 40); g3.rotateX(-Math.PI / 2); ek(g3, M.pusula, D); const g4 = new THREE.BoxGeometry(r * 0.05, r * 0.16, r * 0.26); g4.translate(0, r * 0.15, -r * 0.84); ek(g4, M.renk2 || M.gel);
      const g5 = new THREE.SphereGeometry(r * 0.99, 26, 9, 0, Math.PI * 2, 0, Math.PI / 2); g5.scale(1, 0.72, 1); g5.translate(0, r * 0.05, 0); ek(g5, M.kubbe); c.pusulalar.push(D); return G;
    },
    // dümen simidi. tip: celik | karbon | ahsap; R gerçek yarıçap
    simit(x, z, R, tip = 'celik', kaide = 'sutun') {
      const s = sOfZ(z), sole = deckY(s, 0) + 0.0, hub = sole + ry(Math.max(0.86, R + 0.20)), mr = tip === 'karbon' ? M.black : M.steel; const zk = z - rz(0.10);
      if (kaide === 'sutun') { T.kutu([x, sole + ry(0.03), zk], [0.26, 0.06, 0.26], M.gel); const m = T.cubuk([x, sole, zk], [x, hub + ry(0.06), zk], 1, M.gel); m.scale.set(rx(0.075), m.scale.y, rz(0.075)); T.kutu([x, hub + ry(0.13), zk], [0.22, 0.13, 0.20], M.gel); T.pusulaKur([x, hub + ry(0.225), zk], 0.072, 0.42); T.boru([[x - rx(0.17), sole + ry(0.35), zk - rz(0.10)], [x - rx(0.17), hub + ry(0.24), zk - rz(0.14)], [x, hub + ry(0.30), zk - rz(0.15)], [x + rx(0.17), hub + ry(0.24), zk - rz(0.14)], [x + rx(0.17), sole + ry(0.35), zk - rz(0.10)]], rx(0.013)); }
      else if (kaide === 'konsol') { const g = T.kutu([x, sole + ry(0.42), zk], [0.34, 0.84, 0.20], M.gel, 0, 0.16); T.kutu([x, hub + ry(0.08), zk - rz(0.05)], [0.36, 0.20, 0.12], M.gel, 0, -0.75); T.kutu([x, hub + ry(0.125), zk - rz(0.015)], [0.27, 0.006, 0.17], M.glass, 0, 0.55); T.pusulaKur([x, hub + ry(0.20), zk - rz(0.12)], 0.055, 0.50); void g; }
      else { const m = T.cubuk([x, sole, zk + rz(0.02)], [x, hub, zk], 1, kaide === 'ince' ? M.black : M.wood); m.scale.set(rx(kaide === 'ince' ? 0.05 : 0.14), m.scale.y, rz(kaide === 'ince' ? 0.09 : 0.12)); T.kutu([x, hub + ry(0.05), zk - rz(0.03)], kaide === 'ince' ? [0.18, 0.05, 0.16] : [0.32, 0.22, 0.24], kaide === 'ince' ? M.black : M.wood); if (kaide !== 'ince') T.pusulaKur([x, hub + ry(0.225), zk - rz(0.03)], 0.078, 0.38, M.bronz); else T.pusulaKur([x, hub + ry(0.115), zk - rz(0.03)], 0.050, 0.50); }
      // dış grup teknenin eksen ölçeğini geri alır, iç grup döner: simit dönerken biçimi bozulmaz
      const outer = new THREE.Group(); outer.position.set(x, hub, z); outer.scale.set(1 / kx, 1 / ky, 1 / kz); root.add(outer); const w = new THREE.Group(); outer.add(w);
      const ag = (geo, mat) => { const m = new THREE.Mesh(geo, mat); w.add(m); return m; };
      ag(new THREE.TorusGeometry(R, tip === 'ahsap' ? 0.017 : 0.015, 8, 44), tip === 'ahsap' ? M.wood : tip === 'karbon' ? M.black : M.steel); if (tip === 'celik') { const g = new THREE.TorusGeometry(R, 0.0185, 8, 44); ag(g, M.deri); }
      const nk = tip === 'karbon' ? 3 : tip === 'ahsap' ? 8 : 5, kg = new THREE.CylinderGeometry(tip === 'karbon' ? 0.016 : 0.009, tip === 'karbon' ? 0.026 : 0.010, R, 6); kg.translate(0, R / 2, 0); if (tip === 'karbon') kg.scale(1.5, 1, 0.5);
      for (let i = 0; i < nk; i++) { const m = ag(kg, tip === 'ahsap' ? M.wood : mr); m.rotation.z = i * Math.PI * 2 / nk; if (tip === 'ahsap') { const t = new THREE.CapsuleGeometry(0.016, 0.09, 3, 8); t.translate(0, R + 0.075, 0); ag(t, M.wood).rotation.z = i * Math.PI * 2 / nk; } }
      const hubG = new THREE.CylinderGeometry(0.05, 0.05, 0.10, 14); hubG.rotateX(Math.PI / 2); ag(hubG, tip === 'ahsap' ? M.bronz : mr); w.userData.R = R; c.wheels.push(w); return hub;
    },
    // havuzluk masası: orta gövde, iki yana sarkan kanat, çelik tutamak
    masa(z, l = 0.95, mat = M.wood, w = 0.24) { (T.masalar = T.masalar || []).push([z, l, w]); const y = deckY(sOfZ(z), 0), h = 0.66; T.kutu([0, y + ry(h * 0.48), z], [w, h * 0.80, l * 0.9], M.gel); T.kutu([0, y + ry(h), z], [w + 0.05, 0.035, l], mat); for (const sg of [1, -1]) T.kutu([sg * rx(w / 2 + 0.035), y + ry(h - 0.17), z], [0.024, 0.32, l * 0.97], mat); const zb = z - rz(l / 2 + 0.03); T.boru([[-rx(w / 2), y + ry(0.02), zb], [-rx(w / 2), y + ry(h + 0.10), zb], [0, y + ry(h + 0.15), zb], [rx(w / 2), y + ry(h + 0.10), zb], [rx(w / 2), y + ry(0.02), zb]], rx(0.0135), M.steel, 26); },
    // serpinti körüğü: bez, önünde ve yanlarında saydam pencereler, içinde çelik kemer
    koruk({ on, arka, w0, w1, h = 0.62, mat = M.bez } = {}) {
      T.korukY = { on, arka, w: Math.max(w0, w1) };
      const nV = 16, nU = 40, sK = PLAN.kb[1][0] + 0.006, yr = (s, w) => deckY(Math.max(s, sK), w), P = (v, u) => { const s = lerp(on, arka, v), w = lerp(w0, w1, smoothstep(0, 0.55, v)), H = ry(h) * Math.pow(Math.sin(Math.min(1, v / 0.60) * Math.PI / 2), 0.85) * (1 - 0.05 * smoothstep(0.7, 1, v)), a = u * Math.PI / 2, y0 = yr(s, w) - ry(0.015); return [w * Math.sign(a) * Math.pow(Math.abs(Math.sin(a)), 0.62), y0 + H * Math.pow(Math.max(0, Math.cos(a)), 0.55) + 0.004, zOfS(s)]; };
      const pos = [], uv = [], idx = [], cam = []; for (let i = 0; i <= nV; i++) for (let j = 0; j <= nU; j++) { pos.push(...P(i / nV, j / nU * 2 - 1)); uv.push(j / nU * 3, i / nV); }
      for (let i = 0; i < nV; i++) for (let j = 0; j < nU; j++) { const v = (i + 0.5) / nV, u = Math.abs((j + 0.5) / nU * 2 - 1), on_ = v > 0.10 && v < 0.50 && (u < 0.22 || (u > 0.28 && u < 0.62)), yan = v > 0.56 && v < 0.90 && u > 0.66 && u < 0.93, a = i * (nU + 1) + j, b = a + nU + 1, L = on_ || yan ? cam : idx; L.push(a, a + 1, b, a + 1, b + 1, b); }
      T.ag(pos, idx, mat, uv).userData.dam = 1; const g = T.ag(pos, cam, M.saydam); g.userData.dam = 0;
      for (const v of [0.60, 1]) { const L = []; for (let j = 0; j <= 20; j++) { const q = P(v, j / 10 - 1); L.push([q[0] * 0.985, q[1] - 0.012, q[2]]); } T.boru(L, rx(0.0125), M.steel, 40); }
      return P;
    },
    // katlanmış tente (bimini): geriye yatırılmış iki kemer, üstünde rulo bez
    tente(s, w, hy = 1.05, geri = 0.55) { const z = zOfS(s), y0 = deckY(s, w) + ry(0.02); for (const [k, r] of [[1, 0.0125], [0.86, 0.011]]) T.boru([[-w, y0, z], [-w * 0.98, y0 + ry(hy * k * 0.72), z + rz(geri * k * 0.7)], [-w * 0.80, y0 + ry(hy * k), z + rz(geri * k)], [0, y0 + ry(hy * k + 0.04), z + rz(geri * k + 0.03)], [w * 0.80, y0 + ry(hy * k), z + rz(geri * k)], [w * 0.98, y0 + ry(hy * k * 0.72), z + rz(geri * k * 0.7)], [w, y0, z]], rx(r), M.steel, 44); const L = []; for (let i = 0; i <= 12; i++) { const u = i / 6 - 1; L.push([w * 0.80 * u, y0 + ry(hy * 0.93 + 0.055 * (1 - u * u)), z + rz(geri * 0.93 + 0.02)]); } T.boru(L, rx(0.062), M.bez, 30, false, 9); for (const e of [-0.7, -0.25, 0.25, 0.7]) { const q = L[Math.round((e + 1) * 6)]; T.kutu(q, [0.03, 0.135, 0.135], M.black); } },
    // şık davlumbaz (dorade): ahşap kutu, dönen boyunlu havalandırma
    davlumbaz(s, x, yon = 1, mat = M.steel, kutuM = M.wood) { const p = T.N(s, x); T.kutu([p[0], p[1] + ry(0.06), p[2]], [0.20, 0.12, 0.30], kutuM); const a = [p[0], p[1] + ry(0.12), p[2] - rz(0.07)]; T.boru([a, [a[0], a[1] + ry(0.13), a[2]], [a[0], a[1] + ry(0.20), a[2] - yon * rz(0.03)], [a[0], a[1] + ry(0.22), a[2] - yon * rz(0.09)]], rx(0.050), mat, 14, false, 12); const g = new THREE.CylinderGeometry(0.115, 0.055, 0.10, 16, 1, true); g.rotateX(-Math.PI / 2 * yon); const m = T.ekle(g, mat === M.steel ? M.steel : M.bronz); m.position.set(a[0], a[1] + ry(0.225), a[2] - yon * rz(0.12)); m.scale.set(1 / kx, 1 / ky, 1 / kz); T.boru([[a[0] - rx(0.13), p[1], a[2]], [a[0] - rx(0.13), a[1] + ry(0.30), a[2]], [a[0], a[1] + ry(0.38), a[2]], [a[0] + rx(0.13), a[1] + ry(0.30), a[2]], [a[0] + rx(0.13), p[1], a[2]]], rx(0.011), M.steel, 24); },
    // güneş paneli: h yüksekte duran levha; p orta nokta (model), en × boy (gerçek), eğim
    panel(p, en, boy, egim = 0, ror = 0) { const m = T.kutu(p, [en, 0.03, boy], M.alu, ror, egim); m.userData.yuksek = 1; const g = new THREE.PlaneGeometry(1, 1); g.rotateX(-Math.PI / 2); const q = T.ekle(g, M.gunes); q.position.set(p[0], p[1] + ry(0.017), p[2]); q.rotation.set(egim, ror, 0); q.scale.set(rx(en * 0.965), 1, rz(boy * 0.965)); q.userData.yuksek = 1; },
    // esnek güneş paneli: yüzeye yapışık
    gunes(sa, sb, xa, xb) { T.levha(M.gunes, sa, sb, xa, xb, 0.006, 6); },
    radar(p, r = 0.24) { const m = T.ekle(cyl, M.gel); m.position.set(p[0], p[1], p[2]); m.scale.set(rx(r), ry(0.20), rz(r)); T.kure([p[0], p[1] + ry(0.10), p[2]], [r * 0.97, 0.05, r * 0.97], M.gel); m.userData.yuksek = 1; },
    // takma motor: kalkık durumda; p kıç aynasındaki yuvası
    motor(p) {
      const x = p[0], y = p[1], z = p[2], e = -0.72, ce = Math.cos(e), se = Math.sin(e), Y = (u, v) => [y + ry(u * ce - v * se), z + rz(u * se + v * ce)];      // u: gövde boyunca yukarı, v: kıça doğru; bütün motor e kadar kalkık
      T.kutu([x, y - ry(0.02), z + rz(0.03)], [0.18, 0.24, 0.05], M.black); T.kutu([x, y + ry(0.10), z - rz(0.005)], [0.24, 0.05, 0.10], M.steel);
      const g = new THREE.SphereGeometry(1, 20, 14), q = g.attributes.position; for (let i = 0; i < q.count; i++) { const f = (t, n) => Math.sign(t) * Math.pow(Math.abs(t), n), a = f(q.getX(i), 0.42) * 0.108, b = f(q.getY(i), 0.50) * 0.135, d = f(q.getZ(i), 0.45) * 0.175 * (q.getY(i) > 0 ? 1 - 0.18 * q.getY(i) : 1); q.setXYZ(i, a, b, d); } g.computeVertexNormals();
      const kap = T.ekle(g, M.renk), k0 = Y(0.30, 0.13); kap.position.set(x, k0[0], k0[1]); kap.scale.set(1 / kx, 1 / ky, 1 / kz); kap.rotation.x = e; const s1 = Y(0.245, 0.13), sr = T.kutu([x, s1[0], s1[1]], [0.222, 0.018, 0.350], M.steel, 0, e); void sr;
      const s2 = Y(0.13, 0.12); T.kutu([x, s2[0], s2[1]], [0.15, 0.10, 0.24], M.black, 0, e); const a = Y(0.10, 0.12), b = Y(-0.52, 0.12), m = T.cubuk([x, a[0], a[1]], [x, b[0], b[1]], 1, M.renk); m.scale.set(rx(0.030), m.scale.y, rz(0.055)); const s3 = Y(-0.40, 0.17); T.kutu([x, s3[0], s3[1]], [0.17, 0.010, 0.26], M.renk, 0, e);
      const c0 = Y(-0.54, 0.02), c1 = Y(-0.54, 0.26), h = T.cubuk([x, c0[0], c0[1]], [x, c1[0], c1[1]], 1, M.renk); h.scale.set(rx(0.034), h.scale.y, ry(0.034)); const s4 = Y(-0.62, 0.08); T.kutu([x, s4[0], s4[1]], [0.012, 0.13, 0.11], M.renk, 0, e);
      for (let i = 0; i < 3; i++) { const t = i * 2.094 + 0.4, u = Y(-0.54 + 0.052 * Math.sin(t), 0.262), w = T.kure([x + rx(0.052) * Math.cos(t), u[0], u[1]], [0.050, 0.030, 0.006], M.black); w.rotation.set(e, 0.5, t); }      // pervane kanatları
      const t0 = Y(0.24, -0.04), t1 = Y(0.30, -0.30); T.cubuk([x, t0[0], t0[1]], [x - rx(0.03), t1[0], t1[1]], rx(0.016), M.black);
    },
    // şişme bot: iki yan tüp, sivrilen baş, tahta aynalık. p orta nokta, yon: boy ekseni (0: tekne boyunca, π/2: enine), L boy
    bot(p, L = 2.6, W = 1.45, yon = Math.PI / 2, mat = M.lastikGri) { const r = 0.20, R = (u, v, y) => { const c1 = Math.cos(yon), s1 = Math.sin(yon); return [p[0] + rx(u * c1 + v * s1), p[1] + ry(y), p[2] + rz(-u * s1 + v * c1)]; }, w = W / 2 - r, pts = [R(-w, L / 2, 0.02), R(-w, L * 0.10, 0), R(-w, -L * 0.22, 0.02), R(-w * 0.55, -L * 0.41, 0.09), R(0, -L * 0.47, 0.13), R(w * 0.55, -L * 0.41, 0.09), R(w, -L * 0.22, 0.02), R(w, L * 0.10, 0), R(w, L / 2, 0.02)], g = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(V3)), 60, r, 12, false), at = g.attributes.position; { const cv = new THREE.CatmullRomCurve3(pts.map(V3)); for (let i = 0; i <= 60; i++) { const q = cv.getPointAt(i / 60); for (let j = 0; j <= 12; j++) { const k = i * 13 + j; at.setXYZ(k, q.x + (at.getX(k) - q.x) / kx, q.y + (at.getY(k) - q.y) / ky, q.z + (at.getZ(k) - q.z) / kz); } } } g.computeVertexNormals(); const m = T.ekle(g, mat); m.userData.yuksek = 1;
      { const D = pts.map((q, i) => { const cx = p[0], cz = p[2], dx = q[0] - cx, dz = q[2] - cz, l = Math.hypot(dx * kx, dz * kz) || 1, w2 = Math.abs(Math.sin(yon)) > 0.5 ? dz * kz : dx * kx, k = i > 2 && i < 6 ? 1 : 0; return k ? [q[0] + rx(dx * kx / l * r * 0.98), q[1] + ry(0.02), q[2] + rz(dz * kz / l * r * 0.98)] : Math.abs(Math.sin(yon)) > 0.5 ? [q[0], q[1] + ry(0.02), q[2] + rz(Math.sign(w2) * r * 0.99)] : [q[0] + rx(Math.sign(w2) * r * 0.99), q[1] + ry(0.02), q[2]]; }); T.boru(D, rx(0.026), M.black, 60, false, 6).userData.yuksek = 1; }      // borda lastiği
      for (const e of [-1, 1]) { const q = R(e * w, L / 2 + 0.02, 0.02), g2 = new THREE.SphereGeometry(r, 12, 8), k = T.ekle(g2, mat); k.position.set(...q); k.scale.set(1 / kx, 1 / ky, 1 / kz); k.userData.yuksek = 1; }
      const pos = [], idx = []; for (const [u, v, y] of [[-w, L * 0.44, -0.10], [w, L * 0.44, -0.10], [w * 0.95, -L * 0.20, -0.08], [-w * 0.95, -L * 0.20, -0.08], [0, L * 0.44, -0.24], [0, -L * 0.36, -0.02]]) pos.push(...R(u, v, y)); idx.push(0, 4, 3, 3, 4, 5, 4, 1, 2, 4, 2, 5); T.ag(pos, idx, M.gel).userData.yuksek = 1;
      const a = R(-w, L * 0.36, 0.06), b = R(w, L * 0.36, 0.06); T.cubuk(a, b, ry(0.14), M.wood, box).userData.yuksek = 1; return R; },
    // kıç kemeri ayağı vb. için çift boru
    kelepce(a, b, r, mat = M.steel) { const m = T.cubuk(a, b, r, mat); m.userData.yuksek = 1; return m; },
    // borda boyunca çıta: d küpeşteden aşağı uzaklık (m); s0..s1
    citalar(d, r, mat, s0 = 0.003, s1 = 0.985, dis = 0.004) { for (const sg of [1, -1]) { const L = []; for (let i = 0; i <= 44; i++) { const s = lerp(s0, s1, i / 44), y = sheerY(s) - d, x = hullHalfWidth(clamp(s, 0.003, 0.997), y); if (x <= 0) continue; L.push([sg * (x + dis), y, zK(s, y)]); } T.boru(L, r, mat, 90, false, 6); } },
    // küpeşte boyunca nokta (s, içeri d, yukarı h model)
    kup: (s, sg, d = 0, h = 0) => [sg * Math.max(0, halfBeam(s) - d), sheerY(s) + h, zOfS(s)],
    // oturak minderi
    minder(sa, sb, xa, xb, mat = M.bez, h = 0.05) { for (const sg of [1, -1]) T.levha(mat, sa, sb, sg > 0 ? xa : -xb, sg > 0 ? xb : -xa, h, 3); },
    // usturmaça sepeti ve usturmaçalar
    usturmaca(p, n = 3, mat = M.gel) { for (let i = 0; i < n; i++) { const g = new THREE.CapsuleGeometry(0.10, 0.42, 5, 12), m = T.ekle(g, mat); m.position.set(p[0], p[1] + ry(0.30), p[2] - rz(0.23 * i)); m.scale.set(1 / kx, 1 / ky, 1 / kz); } for (const h of [0.16, 0.46]) T.boru([[p[0] - rx(0.12), p[1] + ry(h), p[2] + rz(0.13)], [p[0] + rx(0.12), p[1] + ry(h), p[2] + rz(0.13)], [p[0] + rx(0.12), p[1] + ry(h), p[2] - rz(0.23 * n - 0.10)], [p[0] - rx(0.12), p[1] + ry(h), p[2] - rz(0.23 * n - 0.10)]], rx(0.008), M.steel, 30, true, 6); },
    // can salı bidonu
    cansali(p, ror = 0) { const g = new THREE.CapsuleGeometry(0.17, 0.42, 6, 16); g.rotateZ(Math.PI / 2); g.scale(1, 0.82, 1.25); const m = T.ekle(g, M.gel); m.position.set(p[0], p[1] + ry(0.16), p[2]); m.scale.set(1 / kx, 1 / ky, 1 / kz); m.rotation.y = ror; for (const e of [-0.16, 0.16]) T.kutu([p[0] + rx(e), p[1] + ry(0.16), p[2]], [0.03, 0.30, 0.45], M.black); },
    // bidonlar: küpeşteye bağlı yedek yakıt ve su
    bidon(s, sg, n, renkler) { for (let i = 0; i < n; i++) { const q = s + i * rz(0.36) / 7.6, p = T.kup(q, sg, rx(0.20), 0.03); T.kutu([p[0], p[1] + ry(0.23), p[2]], [0.17, 0.44, 0.32], renkler[i % renkler.length]); T.kutu([p[0], p[1] + ry(0.475), p[2] + rz(0.02)], [0.05, 0.05, 0.16], renkler[i % renkler.length]); T.kutu([p[0], p[1] + ry(0.25), p[2]], [0.18, 0.03, 0.33], M.black); } const a = T.kup(s - rz(0.22) / 7.6, sg, rx(0.10), 0.03), b = T.kup(s + ((n - 1) * rz(0.36) + rz(0.22)) / 7.6, sg, rx(0.10), 0.03); T.cubuk([a[0], a[1] + ry(0.16), a[2]], [b[0], b[1] + ry(0.16), b[2]], ry(0.07), M.wood, box); },
  };
  return T;
}

// ---- Teknelerin kendi donatımı ----
export const DONAT = {
  // İMBAT: çıplak ve hafif. Ayak kayışları, orta konsol, balon torbası, dirsek destekleri
  b55(T, c) {
    const { M, RIG } = c, { N, rx, ry, rz } = T;
    for (const sg of [1, -1]) {
      const L = []; for (let i = 0; i <= 14; i++) { const t = i / 14, s = lerp(0.045, 0.45, t); L.push([sg * lerp(0.34, 0.30, t), deckY(s, 0) + ry(0.055 + 0.10 * Math.sin(Math.PI * t)), zOfS(s)]); } T.tahta(L, 0.006, 0.055, M.bez);      // ayak kayışı
      const F = []; for (let i = 0; i <= 10; i++) { const s = lerp(0.06, 0.44, i / 10); F.push(N(s, sg * 0.50, 0.045)); } T.boru(F, rx(0.018), M.black, 30); for (const s of [0.08, 0.20, 0.32, 0.43]) T.cubuk(N(s, sg * 0.50), N(s, sg * 0.50, 0.045), rx(0.014), M.black);      // ayak borusu
      T.kutu(N(0.40, sg * 0.86, 0.02), [0.07, 0.035, 0.12], M.black);
    }
    T.kutu([0, deckY(0.47, 0) + ry(0.16), zOfS(0.470)], [0.20, 0.32, 0.30], M.gel); T.kutu([0, deckY(0.47, 0) + ry(0.335), zOfS(0.470)], [0.22, 0.03, 0.34], M.black); for (const x of [-0.06, 0, 0.06]) T.kutu([rx(x), deckY(0.47, 0) + ry(0.365), zOfS(0.462)], [0.03, 0.04, 0.09], M.renk);      // kaldırılabilir salma başlığı ve kilitler
    { const L = []; for (const [s, x] of [[0.925, 0.20], [0.88, 0.27], [0.80, 0.40], [0.70, 0.53], [0.60, 0.68], [0.52, 0.80]]) L.push(N(s, x, 0.035)); const cb = T.boru(L, rx(0.046), M.black, 44, false, 10), at = cb.geometry.attributes.position, cv = new THREE.CatmullRomCurve3(L.map(V3), false, 'centripetal'); for (let i = 0; i <= 44; i++) { const q = cv.getPointAt(i / 44), k = i / 44, f = (k > 0.90 ? Math.sqrt(Math.max(0.0004, (1 - k) / 0.10)) : 1) * (1 + 0.10 * Math.sin(k * 60)); for (let j = 0; j <= 10; j++) { const o = i * 11 + j; at.setXYZ(o, q.x + (at.getX(o) - q.x) * f, q.y + (at.getY(o) - q.y) * f * 0.8, q.z + (at.getZ(o) - q.z) * f); } } cb.geometry.computeVertexNormals(); const g = new THREE.TorusGeometry(0.105, 0.016, 8, 20), h = T.ekle(g, M.black), p = N(0.935, 0.18, 0.09); h.position.set(...p); h.scale.set(1 / c.kx, 1 / c.ky, 1 / c.kz); h.rotation.set(0.25, 0.25, 0); }      // balon çorabı ve ağzı
    T.kaporta(0.60, 0, 0.36, 0.30, 'gomme');
    for (const sg of [1, -1]) { const p = N(0.14, sg * 0.98, 0.0); T.kutu([p[0], p[1] + ry(0.012), p[2]], [0.16, 0.02, 0.7], M.black); }
    void RIG;
  },
  // ESİNTİ: kontrplak ve vernik; açılır tavan, küçük kare camlar, takma motor
  b65(T, c) {
    const { M } = c, { N, rx, ry, rz } = T;
    for (const [a, b] of [[0.425, 0.475], [0.505, 0.555], [0.60, 0.645]]) T.duvar(M.glass, a, b, 0.36, 0.72, { us: 5, cerceve: M.wood, r: 0.010 });
    T.giris({ w: 0.60, surgu: false, mat: M.wood, kapi: M.wood }); T.pano({ w: 0.60, n: 1, motor: false }); T.tutamak(0.42, 0.70, (s) => Math.min(featureAt(s).hw - 0.14, 0.86), M.wood, 6); T.tutamak(0.420, 0.530, 0.30, M.wood, 3);
    T.kaporta(0.745, 0, 0.46, 0.46, 'ahsap'); T.gunes(0.470, 0.533, -0.16, 0.16);
    for (const sg of [1, -1]) { const L = []; for (let i = 0; i <= 12; i++) { const s = lerp(0.384, 0.80, i / 12); L.push([sg * (featureAt(s).hw + 0.045), sheerY(s) + 0.10 + 0.0 * i, zOfS(s)]); } void L; }
    const zt = zK(0, sheerY(0)) + rz(0.02); T.motor([rx(0.62), sheerY(0) - ry(0.02), zt]);
    // direk tabanındaki menteşeli yuva: direk indirilebilir
    for (const e of [-1, 1]) T.kutu([e * rx(0.075), c.RIG.mastFoot[1] + ry(0.13), c.RIG.mastFoot[2]], [0.012, 0.28, 0.16], M.steel); T.cubuk([-rx(0.09), c.RIG.mastFoot[1] + ry(0.22), c.RIG.mastFoot[2] + rz(0.03)], [rx(0.09), c.RIG.mastFoot[1] + ry(0.22), c.RIG.mastFoot[2] + rz(0.03)], ry(0.012));
    T.minder(0.095, 0.355, PLAN.ic + 0.03, 0.585);
  },
  // MELTEM: eğitim teknesi. Sade donatım; ders kamerası bu yerleşime göre ayarlıdır
  b76(T, c) {
    const { M, RIG } = c, { N, rx, ry } = T;
    for (const [a, b] of [[0.44, 0.515], [0.535, 0.60]]) T.duvar(M.glass, a, b, 0.42, 0.74, { cerceve: M.black });
    T.giris({ w: 0.62, l: 0.66, cam: true }); T.pano({ w: 0.62, n: 2 }); T.kaporta(0.80, 0, 0.5, 0.5); T.tutamak(0.435, 0.60, (s) => featureAt(s).hw - 0.105);
    { const z = zOfS(0.403) + 0.085, y = deckY(0.39, 0.42) + 0.27; T.pusulaKur([-0.665, y, z], 0.056, 0.85); T.kutu([-0.665, y - 0.05, z - 0.06], [0.06, 0.05, 0.10], M.black); } void N; void rx; void ry; void RIG;
  },
  // POYRAZ: maun kamara yanları, pirinç lumbozlar, kelebek ışıklık, kıvrımlı kolçaklar
  b86(T, c) {
    const { M, RIG } = c, { N, rx, ry, rz } = T, K = PLAN.kb;
    T.duvar(M.wood, K[1][0] + 0.0005, K[2][0] - 0.0005, 0.02, 0.985, { us: 0, off: 0.004, n: 40, m: 5 });      // cilalı maun yanlar
    for (const s of [0.425, 0.482, 0.539, 0.630, 0.685]) T.lumboz(s, 0.52, 0.115, 0.070, M.bronz);
    // kıç kademesinin yan camları
    for (const sg of [1, -1]) { const u = PLAN.ust, z0 = zOfS(u.s[0] + 0.012), z1 = zOfS(u.s[1] - 0.014), x = sg * (u.w + 0.013), y = deckY(0.42, 0.55) - 0.012; void z0; void z1; void x; void y; }
    T.levha(M.wood, K[0][0] + 0.001, K[1][0] - 0.0008, -featureAt(0.374).hw * 0.98, featureAt(0.374).hw * 0.98, 0.006, 8); T.giris({ w: 0.58, l: 0.62, mat: M.wood, kapi: M.wood }); T.pano({ w: 0.58, n: 3, cer: M.bronz });
    T.isiklik(0.515, 0.62, 0.62); T.kaporta(0.665, 0, 0.52, 0.52, 'ahsap'); T.tutamak(0.48, 0.71, (s) => featureAt(s).hw - 0.10, M.wood, 7); for (const sg of [1, -1]) T.davlumbaz(0.612, sg * 0.34, 1, M.bronz);
    // kolçak: havuzluğu çepeçevre saran bükme maun tahta
    { const L = []; const a = 0.350, b = PLAN.ck[0] + 0.012; for (let i = 0; i <= 14; i++) { const s = lerp(a, b, i / 14); L.push([featureAt(s).hw + 0.045, sheerY(s) + 0.035, zOfS(s)]); } const e = L[L.length - 1], n = 8, R = L.slice(); for (let i = 1; i < n; i++) { const t = i / n * Math.PI / 2; R.push([e[0] * Math.pow(Math.cos(t), 0.55), e[1], e[2] + 0.10 * Math.sin(t)]); } const S = R.slice().reverse().map((p) => [-p[0], p[1], p[2]]); T.tahta([...R, ...S], 0.155, 0.024, M.wood); }
    // bumba sehpası
    { const s = 0.075, x = 0.46, z = zOfS(s), y0 = deckY(s, x), h = 0.86; for (const sg of [1, -1]) T.cubuk([sg * x, y0, z], [sg * x * 0.94, y0 + ry(h), z], rx(0.026), M.wood); const L = []; for (let i = 0; i <= 12; i++) { const u = i / 6 - 1; L.push([x * 0.97 * u, y0 + ry(h + 0.02 - 0.055 * Math.cos(u * 6.2) * (1 - Math.abs(u) * 0.6)), z]); } T.tahta(L, 0.07, 0.045, M.wood); }
    // fener tahtaları: alt çarmıhlarda, eski usul
    void N; void rz;
    { const L = []; for (let i = 0; i <= 10; i++) { const t = i / 10; L.push([0, 0, 0]); } void L; }
  },
  // KIBLE: geniş ve rahat. Boydan cam, serpinti körüğü, katlı tente, masa, platform
  b95(T, c) {
    const { M } = c, { N, rx, ry, rz } = T;
    T.duvar(M.glass, 0.420, 0.700, (t) => 0.34 + 0.10 * t, (t) => 0.80 - 0.16 * t, { us: 7, n: 40, egik: 0.012, off: 0.007 }); T.duvar(M.glass, 0.715, 0.765, 0.30, 0.66, { us: 4 });
    T.levha(M.glass, 0.608, 0.652, (s) => -featureAt(s).hw * 0.62, (s) => featureAt(s).hw * 0.62, 0.008, 8);      // ön cam
    T.giris({ w: 0.66, l: 0.60, cam: true, kapi: M.glass }); T.pano({ w: 0.66 }); for (const sg of [1, -1]) T.kaporta(0.50, sg * 0.36, 0.42, 0.42); T.kaporta(0.700, 0, 0.42, 0.34); T.kaporta(0.848, 0, 0.58, 0.58);
    T.tutamak(0.445, 0.700, (s) => featureAt(s).hw - 0.13, M.steel, 5); T.koruk({ on: 0.480, arka: 0.376, w0: 0.60, w1: 0.72, h: 0.58 }); T.tente(0.125, 0.98, 1.25, 0.70);
    T.simit(0, 2.78, 0.46, 'celik', 'konsol'); T.masa(1.62, 1.05); T.minder(0.150, 0.368, PLAN.ic + 0.03, 0.665);
    // kıçta iki dümenci oturağı, ortada açılır geçit
    for (const sg of [1, -1]) { const y = deckY(0.05, 0.3); T.kutu([sg * 0.46, y + ry(0.42), zOfS(0.034)], [0.66, 0.05, 0.36], M.wood); T.kutu([sg * 0.46, y + ry(0.20), zOfS(0.034)], [0.60, 0.40, 0.30], M.gel); }
    T.gunes(0.545, 0.588, -0.52, -0.18); T.gunes(0.545, 0.588, 0.18, 0.52); void N; void rx; void rz;
  },
  // LODOS: koyu, gömme ve keskin. Çift karbon simit, gömme kaportalar, ayak dayamaları
  b104(T, c) {
    const { M } = c, { N, rx, ry, rz } = T;
    T.duvar(M.glass, 0.428, 0.742, (t) => 0.36 + 0.12 * t, (t) => 0.76 - 0.14 * t, { us: 9, n: 46, egik: 0.016, off: 0.007 });
    T.giris({ w: 0.60, l: 0.62, mat: M.gel, cam: true, kapi: M.glass }); T.pano({ w: 0.60 }); for (const sg of [1, -1]) T.kaporta(0.508, sg * 0.30, 0.40, 0.40, 'gomme'); T.kaporta(0.655, 0, 0.46, 0.46, 'gomme'); T.kaporta(0.852, 0, 0.56, 0.56, 'gomme');
    for (const x of [0.46, -0.46]) T.simit(x, 2.52, 0.48, 'karbon', 'ince'); T.tutamak(0.435, 0.545, (s) => featureAt(s).hw - 0.05, M.black, 3);
    for (const sg of [1, -1]) { for (const z of [2.86, 3.02]) T.cubuk([sg * 0.20, deckY(sOfZ(z), 0) + ry(0.05), z], [sg * 0.70, deckY(sOfZ(z), 0) + ry(0.05), z], ry(0.018), M.wood, c.geo.box); }      // dümencinin ayak çıtaları
    { const y = deckY(0.30, 0); T.kutu([0, y + ry(0.20), zOfS(0.315)], [0.16, 0.40, 0.95], M.gel); T.kutu([0, y + ry(0.415), zOfS(0.315)], [0.20, 0.03, 1.0], M.wood); T.cubuk([-rx(0.12), y + ry(0.50), zOfS(0.315) - rz(0.42)], [-rx(0.12), y + ry(0.50), zOfS(0.315) + rz(0.42)], rx(0.013)); }      // alçak orta ayaklık
    void N;
  },
  // YILDIZ: güverte salonu. Çepeçevre cam, ön cam, krem körük, pusula kaideli simit, radar, basamaklı kıç
  b116(T, c) {
    const { M, RIG } = c, { N, rx, ry, rz } = T;
    for (const [a, b] of [[0.408, 0.482], [0.488, 0.556], [0.562, 0.622]]) T.duvar(M.glass, a, b, 0.32, 0.88, { us: 10, n: 18, off: 0.008 }); T.duvar(M.black, 0.402, 0.630, 0.27, 0.93, { us: 12, n: 40, off: 0.004 });
    for (const [a, b] of [[-0.96, -0.36], [-0.32, 0.32], [0.36, 0.96]]) T.levha(M.glass, 0.624, 0.668, (s) => featureAt(s).hw * a * 0.94, (s) => featureAt(s).hw * b * 0.94, 0.010, 6);      // ön camlar
    for (const s of [0.712, 0.752]) T.lumboz(s, 0.55, 0.15, 0.065, M.steel); T.giris({ w: 0.64, l: 0.56, mat: M.gel, kapi: M.wood }); T.pano({ w: 0.64 });
    for (const sg of [1, -1]) T.kaporta(0.505, sg * 0.40, 0.44, 0.44); T.kaporta(0.735, 0, 0.44, 0.44); T.kaporta(0.862, 0, 0.60, 0.60); T.tutamak(0.42, 0.60, (s) => featureAt(s).hw - 0.10, M.steel, 5);
    T.koruk({ on: 0.462, arka: 0.370, w0: 0.58, w1: 0.70, h: 0.52 }); T.simit(0, 2.24, 0.50, 'celik', 'sutun'); T.masa(1.38, 1.0); T.minder(0.200, 0.360, PLAN.ic + 0.03, 0.555);
    { const y = deckY(0.13, 0); T.kutu([0, y + ry(0.24), zOfS(0.122)], [0.70, 0.44, 0.26], M.gel); T.kutu([0, y + ry(0.485), zOfS(0.122)], [0.74, 0.045, 0.30], M.wood); }      // dümenci oturağı
    for (const sg of [1, -1]) T.davlumbaz(0.690, sg * 0.36, 1, M.steel, M.gel);
    // direk dibinde tutunma kemerleri
    for (const sg of [1, -1]) { const x = sg * rx(0.42), z = RIG.mastFoot[2], y = deckY(0.565, 0.3); T.boru([[x, y, z + rz(0.30)], [x, y + ry(0.72), z + rz(0.26)], [x, y + ry(0.86), z], [x, y + ry(0.72), z - rz(0.26)], [x, y, z - rz(0.30)]], rx(0.015), M.steel, 26); }
    T.cansali(N(0.712, 0, 0.0)); { const p = RIG.mp(0.30, [0, 0, -rz(0.42)]); T.radar(p, 0.24); T.kutu([p[0], p[1] - ry(0.12), p[2] + rz(0.16)], [0.10, 0.03, 0.36], M.alu); }
    { const p = T.kup(0.105, -1, rx(0.18), 0.02); T.usturmaca(p, 3); }
  },
  // SAMYELİ: açık deniz. Parampet, tik kapak tahtası, pirinç lumbozlar, rüzgâr dümeni, damda ters duran bot
  b125(T, c) {
    const { M, RIG } = c, { N, rx, ry, rz } = T, K = PLAN.kb;
    for (const s of [0.398, 0.443, 0.490, 0.600, 0.650, 0.700]) T.lumboz(s, 0.55, 0.125, 0.075, M.bronz, 0.015); T.duvar(M.wood, K[1][0] + 0.001, K[2][0] - 0.001, 0.90, 0.985, { us: 0, off: 0.010, n: 36, m: 2 }); T.duvar(M.wood, K[1][0] + 0.001, K[2][0] - 0.001, 0.02, 0.07, { us: 0, off: 0.010, n: 36, m: 2 });
    T.giris({ w: 0.62, l: 0.60, mat: M.wood, kapi: M.wood }); T.pano({ w: 0.62, cer: M.bronz }); T.isiklik(0.505, 0.66, 0.70, 0.22); T.kaporta(0.845, 0, 0.60, 0.60, 'ahsap'); T.tutamak(0.475, 0.745, (s) => featureAt(s).hw - 0.10, M.wood, 8);
    for (const sg of [1, -1]) { T.davlumbaz(0.590, sg * 0.40, 1, M.bronz); T.davlumbaz(0.470, sg * 0.46, -1, M.bronz); } T.simit(0, 2.14, 0.44, 'ahsap', 'kutu'); T.minder(0.180, 0.318, PLAN.ic + 0.03, 0.44);
    // damda ters bağlı ahşap bot
    { const L = 2.35, W = 1.12, sA = 0.690, z = zOfS(sA), y0 = deckY(sA, 0.1) + ry(0.02), nU = 12, nV = 16, pos = [], idx = [], ps = []; for (let i = 0; i <= nV; i++) for (let j = 0; j <= nU; j++) { const v = i / nV, a = (j / nU * 2 - 1) * Math.PI / 2, w = W / 2 * Math.pow(Math.sin(Math.PI * (0.17 + 0.83 * v) * 0.999), 0.62) * (v > 0.98 ? 0.35 : 1), h = 0.40 * (0.86 + 0.14 * Math.sin(Math.PI * v)); pos.push(rx(w) * Math.sin(a), y0 + ry(h) * Math.pow(Math.cos(a), 0.62), z + rz(L / 2 - L * v)); }
      for (let i = 0; i < nV; i++) for (let j = 0; j < nU; j++) { const a = i * (nU + 1) + j, b = a + nU + 1; idx.push(a, a + 1, b, a + 1, b + 1, b); } T.ag(pos, idx, M.gel); for (let i = 0; i <= nV; i++) ps.push([pos[i * (nU + 1) * 3], y0 + 0.012, pos[i * (nU + 1) * 3 + 2]]); for (const e of [1, -1]) T.boru(ps.map((p) => [e * p[0] * 1.01, p[1], p[2]]), rx(0.022), M.wood, 30); T.cubuk([0, y0 + ry(0.40), z + rz(L * 0.45)], [0, y0 + ry(0.41), z - rz(L * 0.44)], rx(0.022), M.wood); for (const v of [-0.55, 0.45]) T.boru([[-rx(0.62), y0 - ry(0.02), z + rz(v)], [-rx(0.50), y0 + ry(0.30), z + rz(v)], [0, y0 + ry(0.435), z + rz(v)], [rx(0.50), y0 + ry(0.30), z + rz(v)], [rx(0.62), y0 - ry(0.02), z + rz(v)]], rx(0.011), M.black, 24); }
    // parampet: güverte kenarından yükselen borda ve üstünde tik kapak tahtası
    { const n = 60, hB = ry(0.13); for (const sg of [1, -1]) { const L = [], U = []; for (let i = 0; i <= n; i++) { const s = lerp(0.002, 0.991, i / n), p = T.kup(s, sg, 0.012, -0.01); L.push(p); U.push([p[0] - sg * rx(0.012), p[1] + hB + 0.01, p[2]]); } T.tahta(L, 0.15, 0.030, M.renk); const pos = [], idx = []; for (let i = 0; i <= n; i++) { const p = U[i], d = Math.min(rx(0.060), Math.abs(p[0])); pos.push(p[0] + sg * rx(0.055), p[1] + ry(0.004), p[2], p[0] + sg * rx(0.055), p[1] + ry(0.030), p[2], p[0] - sg * d, p[1] + ry(0.030), p[2], p[0] - sg * d, p[1] + ry(0.004), p[2]); } for (let i = 0; i < n; i++) for (let k = 0; k < 4; k++) { const a = i * 4 + k, b = i * 4 + (k + 1) % 4; if (sg > 0) idx.push(a, a + 4, b, b, a + 4, b + 4); else idx.push(a, b, a + 4, b, b + 4, a + 4); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); const h = g.toNonIndexed(); h.computeVertexNormals(); T.ekle(h, M.wood); } }
    // rüzgâr dümeni: kıç bodoslamaya bağlı boru iskelet, yaprak kanat, suya inen kürek
    { const z = zK(0, 0.8) + rz(0.10), y = sheerY(0), k = [0, y + ry(0.42), z + rz(0.34)]; for (const e of [-1, 1]) { T.boru([[e * rx(0.22), y + ry(0.10), z - rz(0.42)], [e * rx(0.16), y + ry(0.36), z], [e * rx(0.05), k[1], k[2] - rz(0.05)]], rx(0.016)); T.boru([[e * rx(0.05), y - ry(0.55), z + rz(0.02)], [e * rx(0.05), y - ry(0.25), z + rz(0.24)], [e * rx(0.05), k[1] - ry(0.05), k[2] - rz(0.03)]], rx(0.016)); } T.kutu([k[0], k[1] + ry(0.02), k[2]], [0.16, 0.16, 0.20], M.steel); T.cubuk([0, k[1] + ry(0.10), k[2]], [0, k[1] + ry(0.38), k[2]], rx(0.018)); const kan = T.kutu([0, k[1] + ry(0.80), k[2]], [0.012, 0.95, 0.24], M.renk2); kan.rotation.x = 0.06; T.cubuk([0, k[1], k[2] + rz(0.02)], [0, -ry(0.62), k[2] + rz(0.06)], rx(0.024)); T.kutu([0, -ry(0.45), k[2] + rz(0.07)], [0.035, 0.90, 0.17], M.renk2); }
    // direk basamakları ve çarmıh ıskalaraları
    for (let i = 0; i < 17; i++) for (const sg of [1, -1]) { const p = RIG.mp(0.10 + i * 0.045 + (sg > 0 ? 0 : 0.0225)); T.boru([[p[0] + sg * rx(0.05), p[1] + ry(0.02), p[2]], [p[0] + sg * rx(0.18), p[1] + ry(0.02), p[2]], [p[0] + sg * rx(0.18), p[1] - ry(0.09), p[2]], [p[0] + sg * rx(0.05), p[1] - ry(0.11), p[2]]], rx(0.008), M.steel, 10, false, 5); }
    void rz; void N;
  },
  // KARAYEL: uzak denizler için. Camlı sabit siper, kemerde güneş panelleri, rüzgâr türbini ve radar, matafora ile bot, bidonlar
  b137(T, c) {
    const { M, RIG } = c, { N, rx, ry, rz } = T, B = c.geo.box;
    for (const [a, b] of [[0.418, 0.470], [0.482, 0.534], [0.596, 0.640]]) T.duvar(M.glass, a, b, 0.36, 0.74, { us: 6, cerceve: M.black, r: 0.007 }); for (const s of [0.40, 0.435, 0.47, 0.505, 0.54, 0.60, 0.65, 0.69]) void s;
    T.giris({ w: 0.66, l: 0.52, mat: M.alu, kapi: M.glass }); T.pano({ w: 0.66 }); for (const sg of [1, -1]) T.kaporta(0.512, sg * 0.34, 0.42, 0.42); T.kaporta(0.655, 0, 0.50, 0.50); T.kaporta(0.850, 0, 0.62, 0.62); T.tutamak(0.47, 0.70, (s) => featureAt(s).hw - 0.09, M.steel, 6);
    // sabit siper: alüminyum direkler, düz camlar, tavan
    { const sF = 0.452, sT = 0.432, sA = 0.352, w0 = 0.60, w1 = 0.545, wA = 0.70, y0 = deckY(sF, w0 * 0.8), yT = deckY(0.42, 0) + ry(0.80), yA = deckY(sA, featureAt(sA).hw + 0.08), zF = zOfS(sF), zT = zOfS(sT), zA = zOfS(sA), kx3 = [-w0, -w0 * 0.40, w0 * 0.40, w0], kt = [-w1, -w1 * 0.40, w1 * 0.40, w1], q = rx(0.024);
      const cam = (a, b, d, e) => { T.ag([...a, ...b, ...d, ...e], [0, 1, 2, 0, 2, 3], M.saydam); };
      for (let i = 0; i < 3; i++) { const eg = i === 1 ? 0 : 0.0; void eg; cam([kx3[i], y0, zF + (i === 0 ? rz(0.0) : 0)], [kx3[i + 1], y0, zF], [kt[i + 1], yT, zT], [kt[i], yT, zT]); } for (let i = 0; i < 4; i++) T.cubuk([kx3[i], y0 - 0.02, zF], [kt[i], yT, zT], q, M.boyali, B);
      for (const sg of [1, -1]) { const a = [sg * w0, y0, zF], b = [sg * wA, yA + ry(0.10), zA], d = [sg * wA * 0.92, yT + ry(0.03), zA], e = [sg * w1, yT, zT]; if (sg > 0) cam(a, b, d, e); else cam(b, a, e, d); T.cubuk([sg * wA, yA, zA], d, q, M.boyali, B); T.cubuk(a, [sg * wA, yA + ry(0.06), zA], q, M.boyali, B); const m = [sg * lerp(w0, wA, 0.5), lerp(a[1], b[1], 0.5), lerp(zF, zA, 0.5)], u = [sg * lerp(w1, wA * 0.92, 0.5), yT + ry(0.015), lerp(zT, zA, 0.5)]; T.cubuk(m, u, q * 0.8, M.boyali, B); }
      const pos = [], idx = [], nx = 8; for (const [zz, w] of [[zT - rz(0.10), w1 + rx(0.06)], [zT + rz(0.05), w1 + rx(0.08)], [zA + rz(0.12), wA * 0.92 + rx(0.06)]]) for (let i = 0; i <= nx; i++) { const u = i / nx * 2 - 1; pos.push(u * w, yT + ry(0.015 + 0.05 * (1 - u * u)) + (zz > zT + 0.1 ? ry(0.03) : 0), zz); } const n1 = pos.length / 3; for (let k = 0; k < n1; k++) pos.push(pos[k * 3], pos[k * 3 + 1] + ry(0.045), pos[k * 3 + 2]); for (let j = 0; j < 2; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i, b = a + nx + 1; idx.push(a, b, a + 1, a + 1, b, b + 1); idx.push(n1 + a, n1 + a + 1, n1 + b, n1 + a + 1, n1 + b + 1, n1 + b); } for (const j of [0, 2]) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i; if (j) idx.push(a, n1 + a + 1, n1 + a, a, a + 1, n1 + a + 1); else idx.push(a, n1 + a, n1 + a + 1, a, n1 + a + 1, a + 1); } for (const i of [0, nx]) for (let j = 0; j < 2; j++) { const a = j * (nx + 1) + i, b = a + nx + 1; if (i) idx.push(a, b, n1 + a, b, n1 + b, n1 + a); else idx.push(a, n1 + a, b, b, n1 + a, n1 + b); } T.ag(pos, idx, M.boyali).userData.dam = 1; T.boru([[-rx(0.55), yT + ry(0.02), zA + rz(0.10)], [-rx(0.5), yT - ry(0.03), zA + rz(0.11)], [rx(0.5), yT - ry(0.03), zA + rz(0.11)], [rx(0.55), yT + ry(0.02), zA + rz(0.10)]], rx(0.015)); }
    for (const x of [0.36, -0.36]) T.simit(x, 2.50, 0.44, 'celik', 'konsol'); T.minder(0.212, 0.356, PLAN.ic + 0.03, 0.555); T.masa(1.30, 0.8, M.wood, 0.20);
    // kıç kemeri: iki eğik levha ayak, üst kirişler, iki güneş paneli, radar, rüzgâr türbini, antenler
    { const s0 = 0.072, xa = halfBeam(s0) - 0.10, y0 = sheerY(s0) + 0.02, H = ry(1.98), z0 = zOfS(s0), zt = z0 + rz(0.30), yt = y0 + H, xt = xa - rx(0.12); for (const sg of [1, -1]) { T.kelepce([sg * xa, y0, z0 - rz(0.26)], [sg * xt, yt, zt - rz(0.30)], rx(0.034), M.boyali); T.kelepce([sg * xa, y0, z0 + rz(0.22)], [sg * xt, yt, zt + rz(0.42)], rx(0.034), M.boyali); for (const t of [0.33, 0.62]) T.kelepce([sg * lerp(xa, xt, t), lerp(y0, yt, t), lerp(z0 - rz(0.26), zt - rz(0.30), t)], [sg * lerp(xa, xt, t), lerp(y0, yt, t), lerp(z0 + rz(0.22), zt + rz(0.42), t)], rx(0.018), M.boyali); }
      for (const e of [-0.30, 0.42]) T.kelepce([-xt, yt, zt + rz(e)], [xt, yt, zt + rz(e)], rx(0.034), M.boyali); for (const sg of [1, -1]) T.panel([sg * rx(0.92), yt + ry(0.07), zt + rz(0.10)], 1.62, 1.02, -0.10);
      T.radar([rx(1.02), yt + ry(0.36), zt - rz(0.42)], 0.25); T.kelepce([rx(1.02), yt, zt - rz(0.34)], [rx(1.02), yt + ry(0.28), zt - rz(0.42)], rx(0.03), M.boyali);
      { const x = -xt, y1 = yt + ry(1.25), zz = zt - rz(0.30); T.kelepce([x, yt, zz], [x, y1, zz], rx(0.028), M.boyali); const g = T.kutu([x, y1 + ry(0.02), zz + rz(0.10)], [0.15, 0.16, 0.46], M.gel); g.userData.yuksek = 1; const ku = T.kutu([x, y1 + ry(0.12), zz + rz(0.42)], [0.015, 0.30, 0.22], M.gel); ku.userData.yuksek = 1; for (let i = 0; i < 3; i++) { const a = i * 2.094 + 0.5, k = T.kutu([x + rx(0.30) * Math.cos(a), y1 + ry(0.02) + ry(0.30) * Math.sin(a), zz - rz(0.15)], [0.56, 0.055, 0.014], M.black); k.rotation.z = a; k.userData.yuksek = 1; } }
      for (const [x, r] of [[0.45, 0.055], [0.10, 0.045], [-0.30, 0.05]]) { const m = T.kure([rx(x), yt + ry(0.11), zt - rz(0.30)], [r, r * 0.9, r], M.gel); m.userData.yuksek = 1; T.kelepce([rx(x), yt, zt - rz(0.30)], [rx(x), yt + ry(0.10), zt - rz(0.30)], rx(0.012)); } T.kelepce([rx(1.45), yt, zt - rz(0.30)], [rx(1.48), yt + ry(1.6), zt - rz(0.26)], rx(0.007), M.gel);
      // mataforalar ve bot
      const zb = zK(0, 0.8) + rz(1.02), yb = sheerY(0) + ry(0.42); for (const sg of [1, -1]) { T.kelepce([sg * rx(0.72), yt - ry(0.02), zt + rz(0.42)], [sg * rx(0.72), yt + ry(0.02), zb + rz(0.05)], rx(0.030), M.boyali); T.kelepce([sg * rx(0.72), yt + ry(0.0), zb], [sg * rx(0.72), yb + ry(0.05), zb], rx(0.007), M.rope ? M.black : M.black); } T.bot([0, yb, zb], 2.7, 1.5); }
    // küpeştede bidonlar, kıçta halat makaraları
    T.bidon(0.60, 1, 3, [M.renk2, M.renk2, M.mavi]); T.bidon(0.62, -1, 2, [M.mavi, M.renk2]); for (const sg of [1, -1]) { const p = T.kup(0.022, sg, rx(0.26), 0.0); const g = new THREE.CylinderGeometry(0.15, 0.15, 0.26, 18); g.rotateZ(Math.PI / 2); const m = T.ekle(g, sg > 0 ? M.renk2 : M.mavi); m.position.set(p[0], p[1] + ry(0.52), p[2]); m.scale.set(1 / c.kx, 1 / c.ky, 1 / c.kz); for (const e of [-1, 1]) { const d = new THREE.CylinderGeometry(0.19, 0.19, 0.012, 20); d.rotateZ(Math.PI / 2); const q = T.ekle(d, M.steel); q.position.set(p[0] + e * rx(0.14), p[1] + ry(0.52), p[2]); q.scale.set(1 / c.kx, 1 / c.ky, 1 / c.kz); } }
    for (const sg of [1, -1]) { const x = sg * rx(0.46), z = RIG.mastFoot[2], y = deckY(0.565, 0.3); T.boru([[x, y, z + rz(0.32)], [x, y + ry(0.74), z + rz(0.28)], [x, y + ry(0.88), z], [x, y + ry(0.74), z - rz(0.28)], [x, y, z - rz(0.32)]], rx(0.017), M.steel, 26); } void N;
  },
  // BORA: tertemiz düz güverte. Gömme camlar, ince konsollarda büyük karbon simitler, iki masa, arka güvertede garaj kapağı
  b152(T, c) {
    const { M } = c, { N, rx, ry, rz } = T;
    T.duvar(M.glass, 0.420, 0.770, (t) => 0.34 + 0.16 * t, (t) => 0.80 - 0.12 * t, { us: 14, n: 50, egik: 0.020, off: 0.006 }); T.giris({ w: 0.70, l: 0.85, mat: M.black, kapi: M.glass }); T.pano({ w: 0.70 });
    for (const [s, x, w, l] of [[0.500, 0.30, 0.50, 0.50], [0.500, -0.30, 0.50, 0.50], [0.640, 0.20, 0.44, 0.44], [0.640, -0.20, 0.44, 0.44], [0.735, 0, 0.44, 0.44], [0.868, 0, 0.64, 0.64], [0.800, 0.32, 0.30, 0.30], [0.800, -0.32, 0.30, 0.30]]) T.kaporta(s, x, w, l, 'gomme');
    for (const x of [0.50, -0.50]) T.simit(x, 2.36, 0.56, 'karbon', 'ince'); for (const sg of [1, -1]) { const y = deckY(0.29, 0), z = zOfS(0.292); void y; void z; for (const zz of [2.66, 2.80]) T.cubuk([sg * 0.24, deckY(sOfZ(zz), 0) + ry(0.05), zz], [sg * 0.72, deckY(sOfZ(zz), 0) + ry(0.05), zz], ry(0.018), M.wood, c.geo.box); }
    T.masa(zOfS(0.292), 1.35, M.wood, 0.30); T.minder(0.232, 0.346, PLAN.ic + 0.03, 0.665); { const p = N(0.215, 0, 0); const m = T.ekle(c.vincGeo, M.black); m.position.set(0, p[1] + ry(0.28), p[2]); m.scale.set(1.5 / c.kx, 1.5 / c.ky, 1.5 / c.kz); T.kutu([0, p[1] + ry(0.14), p[2]], [0.30, 0.28, 0.30], M.gel); }      // orta ıskota vinci
    // arka güvertede garaj kapağının derzi ve güneşlenme minderi
    for (const sg of [1, -1]) T.levha(M.black, 0.006, 0.080, sg > 0 ? 0.86 : -0.866, sg > 0 ? 0.866 : -0.86, 0.002, 1); T.levha(M.black, 0.0795, 0.0803, -0.86, 0.86, 0.002, 4); T.levha(M.bez, 0.030, 0.074, -0.56, 0.56, 0.06, 6); void rx; void rz;
  },
};
