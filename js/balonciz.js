// Balonun çizimi: kumaş çözümünü (balonbez.js) teknenin donanımına bağlar, ağı ve balon halatlarını her karede günceller.
// Kumaş gerçek ölçüyle (metre, tekne eksenleri) çözülür; ağ tekne kökünün altında olduğu için noktalar tekne ölçeklerine bölünerek yazılır.
import { THREE, U, clamp, lerp, placeBetween } from './lib.js';
import { RIG, deckY } from './boatmodel.js';
import { sOfZ, sheerY, halfBeam, zOfS } from './hull.js';
import { BalonBez, BNU, BNV } from './balonbez.js';
import { iskotaAwa } from './balon.js';

const DEG = Math.PI / 180, NU = BNU * 2, NV = BNV * 2;
export function createBalon(model, root, R, P) {
  const o = model.d.balon, [kx, ky, kz] = model.k, boy = model.d.spec.boy; let bez = null, mesh = null, torba = null, s0 = 1, rTack = 5, rClew = 5, sonH = 0, yanG = 0;
  const yer = (x, z) => { const s = sOfZ(z / kz), mx = x / kx; return s > 0 && s < 1 && Math.abs(mx) < halfBeam(s) - 0.02 ? deckY(clamp(s, 0.01, 0.98), mx) * ky + 0.02 : -0.05; };
  const blok = (y) => [y * (halfBeam(0.055) - 0.04) * kx, (sheerY(0.055) + 0.07) * ky, zOfS(0.055) * kz], vinc = (y) => [y * RIG.winch[0] * kx, (deckY(clamp(sOfZ(RIG.winch[2]), 0.01, 0.98), RIG.winch[0]) + 0.085) * ky, RIG.winch[2] * kz];
  const halka = [0, RIG.mastFoot[1] * ky + Math.min(2.2, 1.0 + 0.06 * boy), RIG.mastFoot[2] * kz - 0.12];      // gönderin direkteki halkası
  const ana = { b: 0, x: 0, z: RIG.goose[2] * kz, L: RIG.mainFoot * kz, y0: (RIG.goose[1] - 0.25) * ky, y1: 9 };
  const uc = [0, 0, 0], hed = [0, 0, 0], e = { W: [0, 0, 0], dolu: 0, kivrim: 0, yan: 1, bas: [0, 0, 0], cik: 0, topla: [0, 0, 0], tack: null, clew: null, clew2: null, tack2: null, yer, phi: 0, ters: false };
  const bagT = { p: uc, r: 0 }, bagC = { p: blok(1), r: 3 }, kur = () => {
    bez = new BalonBez(o); const n = (NU + 1) * (NV + 1), g = new THREE.BufferGeometry(), uv = new Float32Array(n * 2), idx = [];
    for (let j = 0; j <= NV; j++) for (let i = 0; i <= NU; i++) { const k = j * (NU + 1) + i; uv[k * 2] = i / NU; uv[k * 2 + 1] = j / NV; if (i < NU && j < NV) idx.push(k, k + 1, k + NU + 1, k + 1, k + NU + 2, k + NU + 1); }
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(n * 3), 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setIndex(idx);
    mesh = new THREE.Mesh(g, model.balonMalzeme()); mesh.frustumCulled = false; mesh.visible = false; root.add(mesh);
    // balon torbası: yumuşak bez çuval. Dibi oturmuş, gövdesi buruşuk; ağzı ipiyle büzülü, büzgüler boyuna iner, ipin üstünde bez fırfırlanır
    const tg = new THREE.BufferGeometry(); { const K = [[-0.72, 0], [-0.72, 0.55], [-0.68, 0.80], [-0.50, 0.96], [-0.20, 1.02], [0.12, 1.0], [0.40, 0.92], [0.62, 0.74], [0.80, 0.50], [0.93, 0.27], [1.00, 0.17], [1.06, 0.20], [1.16, 0.30], [1.20, 0.26], [1.10, 0]], U = 36, tp = [], ti = [];
      K.forEach(([y, r], a) => { for (let u = 0; u <= U; u++) { const t = u / U * 6.283185, buz = Math.max(0, (y - 0.25) / 0.75), d = r * (1 + 0.055 * Math.sin(t * 3 + y * 4.2) + 0.040 * Math.sin(t * 7 - y * 6.5) * (1 - buz) + 0.16 * Math.min(1, buz) * Math.cos(t * 11 + 0.4 * Math.sin(y * 5))), sar = -0.06 * (1 + Math.sin(t * 2 + 1)) * Math.max(0, 1 - Math.abs(y + 0.15) * 1.6); tp.push(Math.cos(t) * d, y + sar, Math.sin(t) * d); if (u < U && a + 1 < K.length) { const q = a * (U + 1) + u; ti.push(q, q + U + 1, q + 1, q + 1, q + U + 1, q + U + 2); } } });
      tg.setAttribute('position', new THREE.Float32BufferAttribute(tp, 3)); tg.setIndex(ti); tg.computeVertexNormals(); const q = tg.attributes.normal; for (let a = 0; a < K.length; a++) { const l = a * (U + 1), r = l + U, n = [q.getX(l) + q.getX(r), q.getY(l) + q.getY(r), q.getZ(l) + q.getZ(r)], m = Math.hypot(...n) || 1; for (const k of [l, r]) q.setXYZ(k, n[0] / m, n[1] / m, n[2] / m); } }
    torba = new THREE.Mesh(tg, model.M.canta); torba.visible = false; root.add(torba);
  };
  // düğümler -> iki kat sık ağ (Catmull-Rom ara noktaları)
  const TU = new Float32Array((NU + 1) * (BNV + 1) * 3);
  function agYaz() {
    const Q = bez.P, r = BNU + 1, w = NU + 1, pos = mesh.geometry.attributes.position.array, sx = 1 / kx, sy = 1 / ky, sz = 1 / kz;
    for (let j = 0; j <= BNV; j++) for (let i = 0; i <= NU; i++) { const a = i >> 1, q = (j * w + i) * 3; if (!(i & 1)) { const k = (j * r + a) * 3; TU[q] = Q[k]; TU[q + 1] = Q[k + 1]; TU[q + 2] = Q[k + 2]; } else { const k1 = (j * r + a) * 3, k2 = k1 + 3, k0 = a > 0 ? k1 - 3 : -1, k3 = a < BNU - 1 ? k2 + 3 : -1; for (let c = 0; c < 3; c++) { const p1 = Q[k1 + c], p2 = Q[k2 + c], p0 = k0 < 0 ? 2 * p1 - p2 : Q[k0 + c], p3 = k3 < 0 ? 2 * p2 - p1 : Q[k3 + c]; TU[q + c] = (9 * (p1 + p2) - p0 - p3) / 16; } } }
    for (let j = 0; j <= NV; j++) for (let i = 0; i <= NU; i++) { const a = j >> 1, q = (j * w + i) * 3, k1 = (a * w + i) * 3; let x, y, z; if (!(j & 1)) { x = TU[k1]; y = TU[k1 + 1]; z = TU[k1 + 2]; } else { const k2 = k1 + w * 3, k0 = a > 0 ? k1 - w * 3 : -1, k3 = a < BNV - 1 ? k2 + w * 3 : -1, f = (c) => { const p1 = TU[k1 + c], p2 = TU[k2 + c], p0 = k0 < 0 ? 2 * p1 - p2 : TU[k0 + c], p3 = k3 < 0 ? 2 * p2 - p1 : TU[k3 + c]; return (9 * (p1 + p2) - p0 - p3) / 16; }; x = f(0); y = f(1); z = f(2); } pos[q] = x * sx; pos[q + 1] = y * sy; pos[q + 2] = z * sz; }
    mesh.geometry.attributes.position.needsUpdate = true; mesh.geometry.computeVertexNormals();
  }
  const m = (p) => [p[0] / kx, p[1] / ky, p[2] / kz], kose = (i, j) => { const k = (j * (BNU + 1) + i) * 3; return [bez.P[k], bez.P[k + 1], bez.P[k + 2]]; }, yaz = (k, p) => { const q = P[k] || (P[k] = [0, 0, 0]); q[0] = p[0]; q[1] = p[1]; q[2] = p[2]; return q; };
  const zemin = (x, z) => deckY(clamp(sOfZ(z), 0.01, 0.98), x) + 0.012;
  return {
    get mesh() { return mesh; }, get bez() { return bez; },
    // s: tekne, wx: tekne -> dünya; tri: ışın izleme üçgenlerini yazan işlev (sıra, model noktası)
    update(s, dt, t, put, tut = {}) {
      const b = s.bal, L = s.L, h = L.balMandar, var_ = b.hazir || b.disari > 0.01, ucar = b.disari > 0.02; if (var_ && !bez) kur();
      R.balP.mesh.visible = R.balS.mesh.visible = var_; R.balH.mesh.visible = var_; R.tackR.mesh.visible = var_ && !b.sim; U.uSailUp.value.z = ucar && b.disari > 0.25 ? 1 : 0; if (!var_) {
        if (tut.torba && !bez) kur(); if (mesh) { mesh.visible = false; bez.canli = false; torba.visible = !!tut.torba; if (tut.torba) { torba.position.set(...tut.torba); const f = tut.torba.f || 1; torba.scale.set(0.34 * f / kx, 0.26 * f / ky, 0.44 * f / kz); } } sonH = 0; return;      // torba daha başüstüne taşınıyor
      }
      const yan = b.yan || (s.boom > 0 ? 1 : -1), zB = zOfS(0.80) * kz, tp = [yan * 0.45 * halfBeam(0.80) * kx, 0, zB]; tp[1] = yer(tp[0], tp[2]);
      torba.visible = b.disari < 0.93; { const f = 1 - 0.55 * b.disari, q = m([tp[0], tp[1] + 0.12 * f, tp[2]]); torba.position.set(q[0], q[1], q[2]); torba.scale.set(0.34 * f / kx, 0.26 * f / ky, 0.44 * f / kz); }
      // --- köşelerin bağlandığı yerler ---
      if (b.sim) { const y = b.gon || yanG || -yan, az = b.gonA * DEG, el = lerp(-0.04, 0.36, b.gonY), c = Math.cos(el) * o.gonder; uc[0] = halka[0] + Math.sin(az) * c * y; uc[1] = halka[1] + Math.sin(el) * o.gonder; uc[2] = halka[2] - Math.cos(az) * c; if (b.gon) yanG = b.gon; }
      else { uc[0] = o.tack[0]; uc[1] = o.tack[1]; uc[2] = o.tack[2]; }
      if (ucar && !bez.canli) { s0 = b.sim ? (b.gon || -yan) : -yan; bez.torba([tp[0], tp[1] + 0.2, tp[2]], -s0); }
      if (!ucar) bez.canli = false;
      const cy = b.sim ? (b.gon ? -b.gon : -yanG || yan) : yan, as = iskotaAwa(cy > 0 ? L.balS : L.balP), th = (b.sim ? 35 + (as - 95) * 0.55 : 24 + (as - 60) * 0.52) * DEG, kir = o.etek * (b.sim ? 0.68 : 0.70), B1 = blok(cy), hy = b.sim ? uc[1] : B1[1] + 0.13 * o.orsa;
      hed[0] = uc[0] + Math.sin(th) * kir * cy; hed[1] = hy; hed[2] = uc[2] + Math.cos(th) * kir; const Ls = Math.max(0.5, Math.hypot(hed[0] - B1[0], hed[1] - B1[1], hed[2] - B1[2])); rClew += (Ls - rClew) * Math.min(1, dt * 6);
      // --- kumaş ---
      if (bez.canli) {
        const bas = e.bas, yk = clamp(h, 0, 1); bas[0] = lerp(tp[0], o.H[0], yk); bas[1] = lerp(tp[1] + 0.5, o.H[1], yk); bas[2] = lerp(tp[2], o.H[2] - 0.25 * (1 - yk), yk);
        const a = s.awa, w = s.aws; e.W[0] = -Math.sin(a) * w; e.W[1] = 0; e.W[2] = Math.cos(a) * w; e.dolu = b.dolu; e.kivrim = b.kivrim > 0.12 ? (b.kivrim - 0.12) / 0.88 : 0; e.cik = b.disari; e.topla = [tp[0], tp[1] + 0.45, tp[2]]; e.yan = cy; e.phi = s.phi;
        const k0 = b.sim && b.gon && b.gon !== s0 ? BNU : 0; e.ters = k0 !== 0; bagC.p = B1; bagC.r = rClew;
        const cik = b.disari > 0.12; if (b.sim && !b.gon) { bagT.p = blok(-cy); bagT.r = rTack + 0.25; } else { bagT.p = uc; bagT.r = b.sim ? 0 : 0.06 + (1 - L.tack) * 0.14 * o.orsa; if (b.sim) rTack = Math.hypot(uc[0] - blok(-cy)[0], uc[1] - blok(-cy)[1], uc[2] - blok(-cy)[2]); }
        // simetrik balonda hangi köşe gönderde: basıldığı yanın köşesi 0'dır; kavançadan sonra öbür köşe göndere geçer
        const ilk = b.sim && !b.gon ? (s0 === -cy ? 0 : BNU) : k0; e.tack = cik ? (ilk === 0 ? bagT : bagC) : null; e.clew = cik ? (ilk === 0 ? bagC : bagT) : null;
        if (b.gec > 0 && !b.sim) { const f = 1 - b.gec / 2.2, on = [cy * 0.9 * (1 - 2 * f), uc[1] + 1.2, uc[2] - 0.9]; bagC.p = on; bagC.r = 0.35 + 3.2 * Math.abs(1 - 2 * f); }      // eski yandan baş ıstralyanın önünden yeni yana
        e.ana = s.areaMain > 2 ? ana : null; ana.b = s.boom; ana.y1 = (RIG.mainTack[1] + (RIG.mainHead[1] - RIG.mainTack[1]) * L.halyard) * ky;
        bez.adim(dt, e); mesh.visible = true; agYaz();
        const c0 = kose(0, 0), c1 = kose(BNU, 0), hd = kose(BNU >> 1, BNV), g1 = kose(BNU, Math.round(BNV * 0.55)), g0 = kose(0, Math.round(BNV * 0.55)); put(12, m(c0)); put(13, m(c1)); put(14, m(g1)); put(15, m(c0)); put(16, m(hd)); put(17, m(g1)); void g0;
        yaz('balHead', m(hd)); yaz('balTack', m(ilk === 0 ? c0 : c1)); yaz('balClew', m(ilk === 0 ? c1 : c0)); yaz('balMid', m(kose(BNU >> 1, BNV >> 1)));
      } else { mesh.visible = false; yaz('balTack', m(b.sim ? uc : [tp[0], tp[1] + 0.3, tp[2]])); yaz('balClew', m([tp[0], tp[1] + 0.3, tp[2]])); yaz('balHead', m([tp[0], tp[1] + 0.35, tp[2]])); }
      // --- halatlar ---
      const T = P.balTack, C = P.balClew, sar = (r, a, y, bol) => { const q = m(blok(y)), v = m(vinc(y)), k = m([v[0] * kx, 0, (RIG.winch[2] + 0.55) * kz]); k[1] = zemin(k[0], k[2]); let n = r.sag(0, 12, a, q, bol, zemin); n = r.sag(n - 1, 6, q, v, 0.01, zemin); const te = tut[y > 0 ? 'balS' : 'balP']; if (te) { r.setP(n++, te[0]); r.setP(n, te[1]); n = r.sag(n, 4, te[1], te[2], 0.08, zemin); } else n = r.sag(n - 1, 4, v, k, 0.05, zemin); r.commit(n); };
      const rc = cy > 0 ? R.balS : R.balP, rt = cy > 0 ? R.balP : R.balS, yuk = b.yuk; sar(rc, C, cy, (1 - Math.min(1, yuk * 3)) * 0.35);
      if (b.sim) sar(rt, T, -cy, (1 - Math.min(1, yuk * 3)) * 0.25);
      else { const on = m([-cy * 0.10, uc[1] + 0.5, uc[2] - 0.25]), q = m(blok(-cy)), v = m(vinc(-cy)); let n = rt.sag(0, 7, C, on, 0.55, zemin); n = rt.sag(n - 1, 9, on, q, 0.45, zemin); n = rt.sag(n - 1, 6, q, v, 0.01, zemin); rt.commit(n); }      // boştaki ıskota baş ıstralyanın önünden dolanır
      { const tepe = m([0, o.H[1] + 0.12, o.H[2] + 0.12]), hd = P.balHead; R.balH.set(0, tepe[0], tepe[1], tepe[2]); R.balH.set(1, hd[0], hd[1], hd[2]); R.balH.commit(2); }
      if (!b.sim) { const q = m(uc), d = m([0, yer(0, zOfS(0.9) * kz) + 0.02, zOfS(0.9) * kz]); R.tackR.set(0, T[0], T[1], T[2]); R.tackR.set(1, q[0], q[1], q[2]); R.tackR.set(2, d[0], d[1], d[2]); R.tackR.commit(3); }
      sonH = h;
    },
    // gönderin uçları (model ekseninde); yalnız simetrik balonda ve gönder takılıyken
    gonder(s) { const b = s.bal; if (!b.hazir || !b.sim || (!b.gon && b.gec <= 0)) return null; if (!b.gon) { const f = Math.abs(b.gec / 3.2 - 0.5) * 2; return [m(halka), m([lerp(0, uc[0], f), uc[1] - 0.25 * (1 - f), lerp(halka[2] - o.gonder * 0.95, uc[2], f)])]; } return [m(halka), m(uc)]; },
    dispose() { if (mesh) { mesh.geometry.dispose(); torba.geometry.dispose(); } },
  };
}
void placeBetween;
