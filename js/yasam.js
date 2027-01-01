// Ekibin boş zamanı. Halat beklemeyen insan put gibi durmaz: yanındakiyle konuşur, elini kolunu kullanır, dinlerken başını sallar, güler;
// yelkene, ufka, geçen tekneye bakar; su içer, dürbünle çevreyi tarar, gerinir, oturuşunu değiştirir, tekne yatınca kolçağa tutunur.
// Hiçbiri kayıtlı bir hareket değildir: el, gövde ve bakış her karede hedeften hesaplanır. Sıra, hız, el ve genişlik her seferinde yeniden seçilir,
// kişi son yaptıklarını hemen yinelemez. Halat işi gelince hepsi yarıda kesilir (js/gemici.js).
import { THREE, clamp, lerp, smoothstep, U } from './lib.js';
import { patchMaterial, RIG } from './boatmodel.js';

const rnd = (a, b) => a + Math.random() * (b - a), sec = (L) => L[(Math.random() * L.length) | 0], v = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), P2 = Math.PI * 2;
// 0 → 1 → 0: a'ya kadar yükselir, b'den sonra iner
const pen = (u, a, b) => smoothstep(0, a, u) * (1 - smoothstep(b, 1, u));

export function createYasam(A) {
  const { K, S, up, ge, grup, Y, GOV, bakis, omuz, elKoy, nokta, gv, ileri, sagi, sarA, C } = A;
  const kisi = [], KN = { ak: false, t: rnd(2, 6), kim: [], kon: -1, son: -1, sn: 0, sira: 0 }, dum = { q: null, ak: false }; let cevre = [], saat = 0, hava = { gece: false, yagmur: false, gunes: true, soguk: false }, E = null, sonCev = 0;
  const yeni = (i) => ({ i, dur: 'dizde', durT: rnd(2, 9), eskiD: [], ug: null, ugT: rnd(1.0, 6), once: [], hiz: rnd(0.86, 1.18), can: rnd(0.7, 1.05), sag: Math.random() < 0.86 ? 1 : 0, h: v(0, 2, -9), hT: 0, hc: null, had: '', hk: -1, kip: v(), kipT: 0, bas: null, faz: rnd(0, 60), don: 0, jst: null, agiz: 0, F: null, sel: new WeakSet(), yanB: rnd(-1, 1) });
  const yk = (i) => kisi[i] || (kisi[i] = yeni(i));

  // ---- eldeki eşya: matara, dürbün, telefon ----
  function esya() {
    if (E) return; const mt = (c, r, m = 0, em = 0) => patchMaterial(new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m, emissive: em }), { rt: true, gv: true, shadowMask: 7 }), kara = mt(0x15171a, 0.5), cyl = new THREE.CylinderGeometry(1, 1, 1, 16), box = new THREE.BoxGeometry(1, 1, 1);
    const ek = (g, geo, m, p, s, r) => { const e = new THREE.Mesh(geo, m); e.position.set(...p); e.scale.set(...s); if (r) e.rotation.set(...r); g.add(e); }, gr = () => { const g = new THREE.Group(); g.visible = false; grup.add(g); return g; };
    E = { su: [0xb9c4c9, 0x1f5f6b, 0xc4572a, 0x2c3a4c].map((c) => { const g = gr(), m = mt(c, 0.34, 0.45); ek(g, cyl, m, [0, 0, 0], [0.034, 0.17, 0.034]); ek(g, cyl, m, [0, 0.095, 0], [0.026, 0.022, 0.026]); ek(g, cyl, kara, [0, 0.118, 0], [0.021, 0.026, 0.021]); return g; }) };
    { const g = E.durbun = gr(); for (const s of [-1, 1]) { ek(g, cyl, kara, [s * 0.034, 0, -0.045], [0.029, 0.075, 0.029], [Math.PI / 2, 0, 0]); ek(g, cyl, kara, [s * 0.032, 0, 0.022], [0.019, 0.06, 0.019], [Math.PI / 2, 0, 0]); } ek(g, box, kara, [0, 0.004, -0.01], [0.05, 0.022, 0.06]); }
    { const g = E.telefon = gr(); ek(g, box, kara, [0, 0, 0], [0.072, 0.150, 0.009]); ek(g, box, mt(0x0b1016, 0.12, 0, 0x1b2a36), [0, 0, 0.0052], [0.066, 0.142, 0.001]); }
  }
  const _m = new THREE.Matrix4(), _a = v(), _b = v(), _c = v();
  // nesneyi yerleştir: y ekseni ve ona dik z ekseni
  function koy(g, p, yEk, zEk) { _b.copy(yEk).normalize(); _c.copy(zEk).addScaledVector(_b, -zEk.dot(_b)).normalize(); _a.crossVectors(_b, _c); _m.makeBasis(_a, _b, _c); g.quaternion.setFromRotationMatrix(_m); g.position.copy(p); g.visible = true; }

  // ---- bakış: başın gövdeye göre sağa sola ve aşağı yukarı açısı hedefe yaylanır; boyun 78 dereceden çok dönmez, kalanı göğsün işidir ----
  function cev(q, y, p, dt, w = 8.5) {
    const H = q.H, b = ge().copy(H.p).addScaledVector(H.gup, 0.66), d = ge().copy(p).sub(b); if (y.modC !== q.mod || y.ya === undefined) { const g = q.i ? S[q.i].bak : H.bak; y.ya = clamp(sarA(Math.atan2(g.x, -g.z) - q.yaw), -1.9, 1.9); y.pi = Math.asin(clamp(g.y, -0.9, 0.9)); y.vy = y.vp = 0; y.modC = q.mod; }
    let a = sarA(Math.atan2(d.x, -d.z) - q.yaw); if (Math.abs(a) > 2.4 && a * y.ya < 0) a = -a; a = clamp(a, Math.max(-1.9, y.don - 1.36), Math.min(1.9, y.don + 1.36)); const e = clamp(Math.atan2(d.y, Math.hypot(d.x, d.z) || 0.1), -1.0, 0.95), m = Math.max(1, Math.ceil(dt / 0.034)), h = dt / m;      // arkada kalan hedefe dönüş yönü değişmez
    for (let i = 0; i < m; i++) { y.vy = clamp((y.vy + (a - y.ya) * w * w * h) / (1 + 2 * w * h), -6.5, 6.5); y.ya += y.vy * h; y.vp = clamp((y.vp + (e - y.pi) * w * w * h) / (1 + 2 * w * h), -4, 4); y.pi += y.vp * h; }
    ileri(q.yaw + y.ya, H.bak).multiplyScalar(Math.cos(y.pi)); H.bak.y = Math.sin(y.pi); q.bakT.copy(b).addScaledVector(H.bak, 3);
  }
  // gözün gideceği yer: yelken, ufuk, yakındaki tekne, rüzgârüstü deniz, arkadaşının yüzü, kendi önü
  function gozSec(q, y, n) {
    const z = q.z, yan = (q.ist && q.ist.yan) || Math.sign(q.x) || 1, dm = q.i === 0; y.hc = null; y.had = ''; y.hk = -1; let r = Math.random(); y.hT = rnd(1.6, 5.2);
    if (cevre.length && Math.random() < (dm ? 0.16 : 0.27)) { y.hc = sec(cevre); y.hT = rnd(2.0, 6.0); return; }
    if (dm) { if (r < 0.58) { y.h.set(rnd(-3, 3), rnd(0.8, 2.0), z - 24); y.hT = rnd(2.5, 7); } else if (r < 0.78) y.had = sec(['jibClew', 'jibMid', 'mainMid', 'head']); else if (r < 0.88) { y.h.set(rnd(-0.3, 0.3), 0.75, z - 1.1); y.hT = rnd(0.7, 1.4); } else if (r < 0.94) y.h.set(-yan * rnd(6, 16), 0.4, z - rnd(4, 12)); else { y.h.set(rnd(-9, 9), 0.6, z + 12); y.hT = rnd(0.9, 1.8); } return; }
    if (r < 0.20) { y.had = sec(['jibClew', 'jibMid', 'mainMid', 'clew', 'head']); return; }
    if (r < 0.46) { y.h.set(rnd(-11, 11), rnd(0.4, 2.4), z - rnd(13, 30)); return; }
    if (r < 0.62) { y.h.set(yan * rnd(8, 20), rnd(0.0, 1.0), z - rnd(-5, 14)); return; }
    if (r < 0.74) { y.h.set(-yan * rnd(5, 18), rnd(0.2, 1.4), z - rnd(-2, 12)); return; }
    if (r < 0.90 && n > 1) { const L = []; for (let i = 0; i < n; i++) if (i !== q.i) L.push(i); y.hk = sec(L); y.hT = rnd(0.9, 2.4); return; }
    y.h.copy(q.H.p).addScaledVector(ileri(q.yaw), rnd(0.5, 1.2)); y.h.y += rnd(-0.1, 0.3); y.hT = rnd(0.8, 2.4);
  }
  const yuz = (i, o = ge()) => o.copy(K[i].bas).addScaledVector(Y, -0.11);
  function hedef(q, y) { if (y.hk >= 0) return yuz(y.hk); if (y.hc) return ge().copy(y.hc.p); if (y.had) { const p = nokta(y.had); if (p) { p.y += y.had === 'jibClew' || y.had === 'clew' ? 1.6 : 0; return p; } } return ge().copy(y.h); }

  // ---- sohbet: kim konuşuyor, kim dinliyor ----
  function sohbet(dt, Q, n, engelli) {
    const bos = (i) => { if (i === 0) return dum.ak; const q = Q[i]; return !!(q && q.kur && q.vardi && !(q.kalk > 0) && (q.mod === 'otur' || q.mod === 'nobet' || q.mod === 'hazir' || q.mod === 'gozcu')); }, sakin = clamp(1 - C.sallanti * 1.3, 0.25, 1);
    if (KN.ak) {
      if (engelli || !KN.kim.every(bos)) { KN.ak = false; KN.kon = -1; KN.t = rnd(1.5, 6) / sakin; return; } KN.sn -= dt;
      if (KN.sn <= 0) {
        if (KN.kon >= 0) { KN.son = KN.kon; KN.kon = -1; KN.sn = rnd(0.2, 1.0); if (Math.random() < 0.17) { for (const i of KN.kim) yk(i).bas = { ad: 'gul', t: -rnd(0, 0.35), sn: rnd(1.1, 2.3) }; KN.sn += rnd(0.9, 1.6); } KN.sira--; }
        else if (KN.sira <= 0) { KN.ak = false; KN.t = rnd(3, 13) / sakin; }
        else { const L = KN.kim.filter((i) => i !== KN.son); KN.kon = Math.random() < 0.16 && KN.son >= 0 ? KN.son : sec(L); KN.sn = (Math.random() < 0.34 ? rnd(0.6, 1.5) : rnd(1.8, 5.8)) * (KN.kon === 0 ? 0.6 : 1); yk(KN.kon).jst = null; }
      }
      if (KN.kon >= 0) for (const i of KN.kim) { const y = yk(i); if (i !== KN.kon && !y.bas && Math.random() < dt * 0.42) y.bas = { ad: Math.random() < 0.80 ? 'evet' : sec(['hayir', 'kas', 'gul']), t: 0, sn: rnd(0.6, 1.4), k: rnd(0.6, 1.2) }; }
      return;
    }
    if (n < 2 || engelli) { KN.t = Math.max(KN.t, 1.5); return; } KN.t -= dt; if (KN.t > 0) return; const L = []; for (let i = 1; i < n; i++) if (bos(i)) L.push(i); if (!L.length) { KN.t = rnd(1, 3); return; }
    const a = sec(L), uz = (i) => K[i].bas.distanceTo(K[a].bas), es = [0, 1, 2, 3].filter((i) => i < n && i !== a && bos(i) && uz(i) < (i ? 3.6 : 3.0)).sort((p, r) => uz(p) + (p ? 0 : 0.7) - uz(r) - (r ? 0 : 0.7)); if (!es.length) { KN.t = rnd(2, 5); return; }
    KN.kim = [a, es[0]]; if (es[1] !== undefined && Math.random() < 0.55) KN.kim.push(es[1]); KN.ak = true; KN.kon = a; KN.son = -1; KN.sn = rnd(1.2, 4); KN.sira = 3 + (Math.random() * 11 | 0); for (const i of KN.kim) yk(i).jst = null;
  }

  // ---- oturuş biçimleri: eller, sırt, ayaklar ----
  const DURUS = {
    dizde() { },
    one(q, y, H, f, r) { H.gup.addScaledVector(f, 0.66).normalize(); [0, 1].forEach((i) => { const s = i ? 1 : -1; H.ust[i] = 0; elKoy(H, i, ge().copy(H.p).addScaledVector(f, 0.47 + (i ? 0.02 : 0)).addScaledVector(r, s * 0.030).addScaledVector(Y, 0.20), ge().copy(f).addScaledVector(r, -s * 0.50).addScaledVector(Y, -0.30), ge().copy(Y).addScaledVector(r, -s * 0.2).addScaledVector(f, 0.3)); H.dir[i].copy(r).multiplyScalar(s * 0.9).addScaledVector(Y, -0.5); }); },
    geri(q, y, H, f, r) { const i = y.tutEl === undefined ? (y.tutEl = y.i % 2) : y.tutEl, s = i ? 1 : -1; H.gup.addScaledVector(f, -0.20).normalize(); dayan(q, H, f, r, i, s); },
    kavusuk(q, y, H, f, r) { const o = ge().copy(H.p).addScaledVector(H.gup, GOV), g = ge().copy(H.gon).normalize(); [0, 1].forEach((i) => { const s = i ? 1 : -1; H.ust[i] = 0; elKoy(H, i, ge().copy(o).addScaledVector(H.gup, i ? -0.175 : -0.225).addScaledVector(g, i ? 0.235 : 0.205).addScaledVector(r, -s * 0.095), ge().copy(r).multiplyScalar(-s).addScaledVector(H.gup, 0.14).addScaledVector(g, -0.10), ge().copy(H.gup).addScaledVector(g, 0.15)); H.dir[i].copy(Y).multiplyScalar(-0.9).addScaledVector(r, s * 0.55).addScaledVector(g, 0.15); }); },
    uzat(q, y, H, f, r) { const s = y.i % 2 ? 1 : -1, i = s > 0 ? 1 : 0; H.gup.addScaledVector(f, -0.12).normalize(); H.ust[i] = 0; elKoy(H, i, ge().copy(H.p).addScaledVector(r, s * 0.265).addScaledVector(Y, -0.055).addScaledVector(f, -0.02), ge().copy(f).multiplyScalar(0.8).addScaledVector(Y, -0.25).addScaledVector(r, s * 0.35), ge().copy(r).multiplyScalar(-s)); H.dir[i].copy(r).multiplyScalar(s * 0.7).addScaledVector(f, -0.5).addScaledVector(Y, -0.1); [0, 1].forEach((e) => { const a = H.ay[e], x = a.x + f.x * 0.16 - r.x * (e ? 0.10 : -0.03), z = a.z + f.z * 0.16 - r.z * (e ? 0.10 : -0.03); if (Math.abs(gv(x, z) - gv(a.x, a.z)) < 0.03) { a.set(x, a.y + (e ? 0.045 : 0), z); H.ayU[e].copy(Y).addScaledVector(f, -0.35); } }); },
    donuk(q, y, H, f, r) { const s = y.i % 2 ? -1 : 1, i = s > 0 ? 1 : 0; H.gon.addScaledVector(r, s * 0.34).normalize(); H.gup.addScaledVector(f, 0.16).normalize(); H.ust[i] = 0; const d = 1 - i, k = ge().copy(H.p).addScaledVector(f, 0.36).addScaledVector(r, (d ? 1 : -1) * 0.08).addScaledVector(Y, 0.175); elKoy(H, i, k, ge().copy(f).addScaledVector(r, -s * 0.8).addScaledVector(Y, -0.2), ge().copy(r).multiplyScalar(-s).addScaledVector(f, -0.6)); H.dir[i].copy(r).multiplyScalar(s * 0.7).addScaledVector(Y, -0.6); },
  };
  // kolçağa, kamara kenarına ya da küpeşteye dayanan el: yüzey nereye denk geliyorsa oraya konur
  function dayan(q, H, f, r, i, s) {
    let en = null; for (const [a, b] of [[0.46, -0.16], [0.34, -0.24], [0.50, 0.04], [0.30, -0.05]]) { const p = ge().copy(H.p).addScaledVector(r, s * a).addScaledVector(f, b); p.y = gv(p.x, p.z) + 0.035; const h = p.y - H.p.y; if (h > -0.16 && h < 0.42) { en = p; break; } } if (!en) return false;
    H.ust[i] = 0; elKoy(H, i, en, ge().copy(r).multiplyScalar(s * 0.8).addScaledVector(f, -0.25).addScaledVector(Y, -0.35), ge().copy(f).addScaledVector(r, s * 0.25)); H.dir[i].copy(Y).multiplyScalar(-0.35).addScaledVector(f, -0.7).addScaledVector(r, s * 0.4); return true;
  }

  // ---- konuşanın elleri: her vuruşta yeni yer, yeni avuç yönü ----
  function elDili(q, y, H, r, dt, tut) {
    let j = y.jst; if (!j) j = y.jst = { i: tut === y.sag ? 1 - y.sag : y.sag, iki: tut < 0 && Math.random() < 0.38, t: 9, sn: 0, n: 0, x: 0.16, y: -0.2, z: 0.3, tip: 0, dur: true, bek: rnd(0.0, 0.5) };
    if ((j.bek -= dt) > 0) return; j.t += dt;
    if (j.t > j.sn) { j.t = 0; j.n++; j.sn = rnd(0.30, 0.82) / y.hiz; if (Math.random() < 0.18) j.sn += rnd(0.3, 0.8); j.dur = Math.random() < 0.20; const k = y.can; j.x = lerp(0.15, rnd(0.02, 0.34), k); j.y = lerp(-0.22, rnd(-0.29, 0.01), k); j.z = rnd(0.24, 0.30 + 0.12 * k); j.tip = (Math.random() * 5) | 0; if (j.n > 3 && Math.random() < 0.16) { j.iki = tut < 0 && !j.iki; if (!j.iki && tut < 0 && Math.random() < 0.4) j.i = 1 - j.i; } }
    if (j.dur) return; const o = ge().copy(H.p).addScaledVector(H.gup, GOV), g = ge().copy(H.gon).normalize(), rr = ge().crossVectors(g, H.gup).normalize();
    for (const i of j.iki ? [0, 1] : [j.i]) {
      if (i === tut) continue; const s = i ? 1 : -1, v1 = 0.016 * Math.sin((saat + y.faz) * 17.5 + i), p = ge().copy(o).addScaledVector(rr, s * (j.iki ? 0.06 + 0.8 * j.x : j.x)).addScaledVector(H.gup, j.y + v1 + (j.iki && i !== j.i ? -0.02 : 0)).addScaledVector(g, j.z), a = ge(), b = ge();
      if (j.tip === 0) { a.copy(g).multiplyScalar(0.85).addScaledVector(rr, s * 0.40).addScaledVector(H.gup, 0.15); b.copy(rr).multiplyScalar(s * 0.85).addScaledVector(H.gup, 0.45); }      // avuç yukarı: "ne yapalım"
      else if (j.tip === 1) { a.copy(g).addScaledVector(H.gup, 0.30).addScaledVector(rr, -s * 0.15); b.copy(H.gup).addScaledVector(rr, s * 0.15); }      // dikey el: vurgu
      else if (j.tip === 2) { a.copy(g).addScaledVector(rr, -s * 0.25); b.copy(rr).multiplyScalar(-s * 0.95).addScaledVector(H.gup, 0.25); }      // avuç aşağı: "sakin"
      else if (j.tip === 3) { p.addScaledVector(rr, s * 0.10).addScaledVector(g, 0.06).addScaledVector(H.gup, 0.06); a.copy(p).sub(omuz(H, i)).normalize(); b.copy(H.gup).addScaledVector(rr, s * 0.3); }      // bir yönü gösterir gibi
      else { p.addScaledVector(g, -0.07).addScaledVector(rr, -s * 0.05); a.copy(rr).multiplyScalar(-s * 0.6).addScaledVector(H.gup, 0.55).addScaledVector(g, 0.3); b.copy(g).addScaledVector(H.gup, 0.4); }      // elini göğsüne toplar
      H.ust[i] = 0; elKoy(H, i, p, a, b); H.dir[i].copy(Y).multiplyScalar(-0.8).addScaledVector(rr, s * 0.55).addScaledVector(g, -0.3); y.hizli = 12.5;
    }
  }

  // ---- uğraşlar. a: { u: 0..1, sn, el, ... } ----
  const agizP = (k, H, fb) => ge().copy(k.bas).addScaledVector(H.bup, -0.198).addScaledVector(fb, 0.112);
  const UG = {
    su: { sn: () => rnd(6.5, 10.5), bas(a) { a.yudum = 1 + (Math.random() * 3 | 0); }, adim(q, y, a, H, f, r, k) {
      const i = a.el, s = i ? 1 : -1, u = a.u, fb = ge().copy(H.bak).normalize(), e = E.su[q.i % 4], kal = ge().copy(H.p).addScaledVector(r, s * 0.27).addScaledVector(f, -0.03), o = ge().copy(H.p).addScaledVector(H.gup, GOV - 0.20).addScaledVector(H.gon, 0.27).addScaledVector(r, s * 0.05), ic = smoothstep(0.36, 0.46, u) * (1 - smoothstep(0.70, 0.79, u)), yud = ic * (0.55 + 0.45 * Math.sin((u - 0.46) / 0.24 * Math.PI * (2 * a.yudum - 1) - 1.2)), ek = ge().copy(up).multiplyScalar(lerp(1, -0.28 - 0.30 * yud, ic)).addScaledVector(fb, -0.95 * ic).normalize(), ag = agizP(k, H, fb).addScaledVector(ek, -0.135);
      const al = smoothstep(0.08, 0.22, u), p = ge().copy(kal).lerp(o, al).lerp(ag, ic); if (u > 0.80) p.copy(o).lerp(kal, smoothstep(0.80, 0.93, u)); H.ust[i] = 0; elKoy(H, i, p, ge().copy(r).multiplyScalar(-s * 0.75).addScaledVector(fb, 0.35 * (1 - ic)).addScaledVector(up, 0.25 + 0.3 * ic), ek); H.dir[i].copy(Y).multiplyScalar(-0.7).addScaledVector(r, s * 0.75);
      if (u > 0.22 && u < 0.36 && a.ikiel) { const d = 1 - i, t = ge().copy(p).addScaledVector(ek, 0.125); H.ust[d] = 0; elKoy(H, d, t, ge().copy(r).multiplyScalar(s * 0.8).addScaledVector(Y, -0.35), ge().copy(H.gon)); H.dir[d].copy(Y).multiplyScalar(-0.7).addScaledVector(r, -s * 0.7); }      // öbür el kapağı açar
      y.egB = 0.36 * yud; if (ic > 0.25 && !a.yon) { a.yon = fb.clone(); a.yon.y = 0; a.yon.normalize(); } if (ic > 0.25) y.bakO = ge().copy(k.bas).addScaledVector(a.yon, 6).addScaledVector(Y, -0.5).clone(); a.nes = u > 0.09 && u < 0.92 ? { g: e, i, ek: ek.clone(), d: 0 } : null; y.hizli = 9; } },
    durbun: { iki: true, sn: () => rnd(7.5, 14), bas(a, q) { const c = cevre.length && Math.random() < 0.75 ? sec(cevre) : null; a.c = c; a.az = rnd(-0.9, 0.9); a.h = rnd(0.10, 0.28) * (Math.random() < 0.5 ? -1 : 1); }, adim(q, y, a, H, f, r, k) {
      const u = a.u, ic = smoothstep(0.10, 0.20, u) * (1 - smoothstep(0.86, 0.95, u)), fb = ge().copy(H.bak).normalize(), rb = ge().crossVectors(fb, H.bup).normalize(), g = ge().copy(k.bas).addScaledVector(H.bup, -0.100).addScaledVector(fb, 0.105), al = ge().copy(H.p).addScaledVector(r, 0.20).addScaledVector(f, 0.10).addScaledVector(Y, 0.02);
      [0, 1].forEach((i) => { const s = i ? 1 : -1, p = ge().copy(g).addScaledVector(fb, 0.062).addScaledVector(rb, s * 0.062).addScaledVector(H.bup, -0.012), d = ge().copy(al).addScaledVector(r, s * 0.05); H.ust[i] = 1 - smoothstep(0, 0.06, Math.min(u, 1 - u)); elKoy(H, i, d.lerp(p, ic), ge().copy(H.bup).multiplyScalar(0.85).addScaledVector(rb, -s * 0.55), ge().copy(fb).multiplyScalar(-1)); H.dir[i].copy(Y).multiplyScalar(-0.9).addScaledVector(r, s * 0.45); });
      y.bakO = a.c ? a.c.p : ge().copy(H.p).add(ge().copy(ileri(q.yaw + a.az + a.h * Math.sin(u * 7))).multiplyScalar(30)).clone(); y.bakW = ic > 0.5 ? 3.2 : 7; a.nes = u > 0.07 && u < 0.97 ? { g: E.durbun, orta: true, ek: null, d: 1 } : null; y.hizli = 9; } },
    telefon: { iki: true, sn: () => rnd(7, 15), bas(a) { a.ara = rnd(0.35, 0.6); a.tik = rnd(0, 9); }, adim(q, y, a, H, f, r, k, dt) {
      const i = a.el, s = i ? 1 : -1, d = 1 - i, u = a.u, ic = pen(u, 0.12, 0.88), o = ge().copy(H.p).addScaledVector(H.gup, GOV), p = ge().copy(o).addScaledVector(H.gon, 0.30).addScaledVector(H.gup, -0.20).addScaledVector(r, s * 0.045), ceb = ge().copy(H.p).addScaledVector(r, s * 0.19).addScaledVector(f, 0.10).addScaledVector(Y, 0.06), gz = ge().copy(k.bas).addScaledVector(H.bup, -0.10).addScaledVector(H.bak, 0.10), n = ge().copy(gz).sub(p).normalize(), yu = ge().copy(up).addScaledVector(H.gon, 0.35);
      H.gup.addScaledVector(f, 0.10 * ic).normalize(); H.ust[i] = 0; elKoy(H, i, ceb.lerp(p, ic), ge().copy(yu).multiplyScalar(0.9).addScaledVector(r, -s * 0.35), ge().copy(r).multiplyScalar(s).addScaledVector(n, 0.25)); H.dir[i].copy(Y).multiplyScalar(-0.9).addScaledVector(r, s * 0.5);
      a.tik += dt * (0.6 + 0.8 * (Math.sin(saat * 1.3 + y.faz) > 0)); const tk = Math.max(0, Math.sin(a.tik * 9)); if (ic > 0.6) { H.ust[d] = 0; elKoy(H, d, ge().copy(p).addScaledVector(n, 0.055 + 0.012 * tk).addScaledVector(yu, 0.02 + 0.025 * Math.sin(a.tik * 2.1)).addScaledVector(r, -s * 0.045), ge().copy(r).multiplyScalar(s * 0.7).addScaledVector(n, -0.5).addScaledVector(Y, 0.25), ge().copy(up).addScaledVector(n, 0.3)); H.dir[d].copy(Y).multiplyScalar(-0.9).addScaledVector(r, -s * 0.5); }
      const ba = Math.abs(u - a.ara) < 0.07; y.bakO = ba ? null : p.clone(); a.nes = u > 0.06 && u < 0.95 ? { g: E.telefon, i, n: n.clone(), yu: yu.clone(), d: 2 } : null; y.hizli = 8; } },
    esne: { iki: true, sn: () => rnd(3.2, 4.8), bas(a) { a.g = rnd(0.75, 1.1); a.yan = rnd(-0.12, 0.12); }, adim(q, y, a, H, f, r) { const w = pen(a.u, 0.38, 0.66); H.gup.addScaledVector(f, -0.24 * w).addScaledVector(r, a.yan * w).normalize(); [0, 1].forEach((i) => { const s = i ? 1 : -1, o = omuz(H, i), p = ge().copy(o).addScaledVector(H.gup, 0.50 * a.g * w - 0.20 * (1 - w)).addScaledVector(r, s * lerp(0.10, 0.20, w)).addScaledVector(H.gon, lerp(0.22, -0.02, w)); H.ust[i] = 1 - smoothstep(0, 0.10, Math.min(a.u, 1 - a.u)); elKoy(H, i, p, ge().copy(p).sub(o).normalize(), ge().copy(H.gon).addScaledVector(r, -s * 0.4)); H.dir[i].copy(r).multiplyScalar(s).addScaledVector(H.gon, -0.3); }); y.egB = 0.22 * w; y.agizT = 0.85 * smoothstep(0.25, 0.5, a.u) * (1 - smoothstep(0.62, 0.78, a.u)); y.hizli = 6.5; } },
    krem: { iki: true, sn: () => rnd(4.5, 8), bas(a) { a.d = rnd(4.6, 6.4); }, adim(q, y, a, H, f, r) { const w = pen(a.u, 0.12, 0.9), c = a.u < 0.5 ? a.el : 1 - a.el, i = c, s = i ? 1 : -1, d = 1 - i, o = ge().copy(H.p).addScaledVector(H.gup, GOV), p = ge().copy(o).addScaledVector(H.gon, 0.40).addScaledVector(H.gup, -0.27).addScaledVector(r, s * 0.03), dr = ge().copy(omuz(H, i)).addScaledVector(H.gup, -0.24).addScaledVector(H.gon, 0.08).addScaledVector(r, s * 0.05), x = 0.5 + 0.42 * Math.sin(saat * a.d + y.faz); H.ust[i] = H.ust[d] = 1 - smoothstep(0, 0.1, Math.min(a.u, 1 - a.u)); elKoy(H, i, p, ge().copy(p).sub(dr).normalize(), ge().copy(r).multiplyScalar(-s)); const e = ge().copy(p).lerp(dr, 0.18 + 0.62 * x).addScaledVector(Y, 0.048); elKoy(H, d, e, ge().copy(r).multiplyScalar(s * 0.9).addScaledVector(H.gon, 0.2), ge().copy(H.gon).addScaledVector(r, s * 0.2)); for (const t of [0, 1]) H.dir[t].copy(Y).multiplyScalar(-0.85).addScaledVector(r, (t ? 1 : -1) * 0.6); y.bakO = e.clone(); y.hizli = 11; void w; } },
    saat: { iki: false, sol: true, sn: () => rnd(1.7, 2.6), adim(q, y, a, H, f, r) { const w = pen(a.u, 0.28, 0.72), o = ge().copy(H.p).addScaledVector(H.gup, GOV), p = ge().copy(o).addScaledVector(H.gon, 0.29).addScaledVector(H.gup, -0.15).addScaledVector(r, 0.07); H.ust[0] = 1 - smoothstep(0, 0.14, Math.min(a.u, 1 - a.u)); if (w > 0.05) { elKoy(H, 0, p, ge().copy(r).addScaledVector(H.gup, 0.15), ge().copy(H.gup).addScaledVector(H.gon, 0.5)); H.dir[0].copy(Y).multiplyScalar(-0.6).addScaledVector(r, -0.8); y.bakO = p.clone(); } y.hizli = 10; } },
    arka: { iki: false, sn: () => rnd(2.6, 5.2), bas(a) { a.p = v(rnd(-5, 5), 0.5, 14); }, adim(q, y, a, H, f, r) { const i = f.z < 0 === (q.x > 0) ? 1 : 0; if (a.u > 0.06 && a.u < 0.94) { y.bakO = a.p; y.donK = 0.62; dayan(q, H, f, r, i, i ? 1 : -1); } } },
    alt: { iki: false, sn: () => rnd(2.4, 4.6), bas(a, q) { const yn = (q.ist && q.ist.yan) || 1; a.p = v(-yn * rnd(14, 24), 0.4, q.z - rnd(8, 18)); }, adim(q, y, a, H, f) { const w = pen(a.u, 0.25, 0.8), d = ge().copy(a.p).sub(H.p); d.y = 0; d.normalize(); H.gup.addScaledVector(d, 0.42 * w).addScaledVector(f, 0.16 * w).normalize(); y.bakO = a.p; } },      // rüzgâraltına, bumbanın altından bakar
    selam: { iki: false, sn: () => rnd(2.4, 3.8), bas(a) { a.hz = rnd(1.5, 2.1); a.g = rnd(0.07, 0.12); }, adim(q, y, a, H, f, r) { const i = a.el, s = i ? 1 : -1, w = pen(a.u, 0.20, 0.80), t = a.u * a.sn, sal = Math.sin(t * P2 * a.hz), o = omuz(H, i), p = ge().copy(o).addScaledVector(H.gup, 0.40).addScaledVector(H.gon, 0.14).addScaledVector(ge().crossVectors(H.gon, H.gup).normalize(), s * 0.12 + a.g * sal * w); H.ust[i] = 1 - smoothstep(0, 0.12, Math.min(a.u, 1 - a.u)); if (w > 0.02) { const rr = ge().crossVectors(H.gon, H.gup).normalize(); elKoy(H, i, p, ge().copy(H.gup).addScaledVector(rr, 0.55 * sal), ge().copy(rr).multiplyScalar(-s)); H.dir[i].copy(rr).multiplyScalar(s * 0.8).addScaledVector(Y, -0.7); } if (a.c) y.bakO = a.c.p; y.hizli = 15; } },
    tik: { iki: false, sn: () => rnd(2.2, 5), bas(a) { a.hz = rnd(2.2, 3.4); }, adim(q, y, a, H, f) { const i = a.el, t = a.u * a.sn, w = pen(a.u, 0.1, 0.9), p = ge().copy(H.el[i]); if (H.ust[i] > 0.5) { const o = ge().copy(H.p).addScaledVector(f, 0.34).addScaledVector(Y, 0.165 + 0.028 * w * Math.max(0, Math.sin(t * P2 * a.hz))); o.addScaledVector(ge().crossVectors(f, Y), (i ? 1 : -1) * 0.12); H.ust[i] = 1 - w; H.el[i].copy(o); } void p; y.hizli = 20; y.bas = y.bas || null; } },      // dizinde tempo tutar
  };
  // ad → ağırlık; havaya, saate ve işe göre
  function ugSec(q, y, m, dinler) {
    const ot = m === 'otur', sk = C.sallanti, dm = q.i === 0, L = [], ek = (ad, w) => { if (w > 0 && !y.once.includes(ad) && !kisi.some((o) => o && o !== y && o.ug && o.ug.ad === ad && ad !== 'sapka')) L.push([ad, w]); }, gun = !hava.gece && !hava.yagmur;
    const es = (q.H.elS === undefined); void es;
    if (ot && sk < 0.55) { ek('su', dinler ? 0.5 : 1.3); if (!dinler) { ek('durbun', gun && n_ > 1 ? 1.0 : 0); ek('telefon', sk < 0.32 && !hava.yagmur ? 0.7 : 0); ek('krem', hava.gunes && !hava.soguk ? 0.45 : hava.soguk ? 0.5 : 0); ek('arka', 0.9); ek('alt', 0.9); } ek('esne', dinler ? 0.12 : 0.55); ek('saat', 0.35); ek('tik', 0.6); }
    if (dm) ek('su', sk < 0.35 ? 0.5 : 0); ek('sapka', 0.8); ek('gozluk', gun ? 0.7 : 0); ek('siper', gun && !dinler ? 0.7 : 0); ek('ense', m === 'otur' || dm ? 0.6 : 0); ek('kol', ot ? 0.5 : 0); if (!dinler) ek('isaret', dm ? 0.2 : 0.8);
    if (!L.length) return ''; let t = 0; for (const [, w] of L) t += w; let r = Math.random() * t; for (const [ad, w] of L) if ((r -= w) <= 0) return ad; return L[0][0];
  }
  let n_ = 1;
  function basla(q, y, ad, jest) {
    y.once.push(ad); if (y.once.length > 5) y.once.shift(); const bosEl = y.meKol >= 0 ? 1 - y.meKol : y.sag; if (!UG[ad]) { jest(ad, bosEl); y.ug = { ad, u: 0, sn: 3.4, el: bosEl, dis: true }; return; }
    const T = UG[ad], a = y.ug = { ad, u: 0, sn: T.sn() / y.hiz, el: T.sol ? 0 : bosEl, ikiel: y.meKol < 0 }; if (T.bas) T.bas(a, q, y);
  }
  function birak(y) { if (y.ug && y.ug.nes) { const g = y.ug.nes.g; if (g) g.visible = false; } y.ug = null; }

  // ---- başın küçük hareketleri: onay, itiraz, gülme, konuşurken vurgu ----
  function basEk(q, y, k, dt, kon) {
    const H = q.H; let pt = 0, yw = 0, rl = 0; const t = saat + y.faz; if (y.bas) { const b = y.bas; b.t += dt; if (b.t > b.sn) y.bas = null; else if (b.t > 0) { const u = b.t / b.sn, w = Math.sin(Math.PI * Math.min(1, u * 1.15)) * (b.k || 1); if (b.ad === 'evet') pt -= 0.13 * w * (0.45 + Math.sin(b.t * P2 * 2.0 - 0.6)); else if (b.ad === 'hayir') yw += 0.17 * w * Math.sin(b.t * P2 * 1.7); else if (b.ad === 'kas') pt += 0.13 * w; else { const s = Math.sin(b.t * P2 * 4.7); pt += (0.12 + 0.03 * s) * w; rl += 0.06 * w * y.yanB; H.gup.addScaledVector(H.gon, (-0.05 + 0.022 * s) * w).normalize(); H.p.y += 0.004 * s * w; y.agizT = Math.max(y.agizT || 0, 0.55 * w * (0.7 + 0.3 * s)); } } }
    if (kon) { pt += 0.040 * Math.sin(t * 5.3) * Math.sin(t * 1.1) - 0.02; yw += 0.045 * Math.sin(t * 2.9) * Math.sin(t * 0.7); rl += 0.035 * Math.sin(t * 1.9); } else rl += 0.02 * Math.sin(t * 0.37) + (KN.ak && KN.kim.includes(q.i) ? 0.05 * y.yanB : 0); pt += y.egB || 0;
    if (pt || yw || rl) { const b = H.bak, r = ge().crossVectors(b, H.bup).normalize(); b.addScaledVector(r, yw); b.addScaledVector(H.bup, pt); if (b.y > 0.94) b.y = 0.94; b.normalize(); H.bup.addScaledVector(r, rl).normalize(); }
    // ağız: konuşurken hece hızında açılıp kapanır
    const he = kon ? clamp(0.42 + 0.58 * Math.sin(t * 27.5), 0, 1) * (0.45 + 0.55 * Math.abs(Math.sin(t * 4.1) * Math.sin(t * 2.3 + 1))) * (Math.sin(t * 1.7) + 0.9 > 0 ? 1 : 0.15) : 0, hd = Math.max(he, y.agizT || 0); y.agiz += (hd - y.agiz) * Math.min(1, dt * 22); if (k.agiz) k.agiz.z = y.agiz;
  }

  // baş bakılan yere eğilir ya da kalkar: yükün beşte birini göz karşılar
  const egBas = (H) => { const d = H.bup.dot(H.bak); H.bup.addScaledVector(H.bak, -d * 0.82).normalize(); };

  // ---- hedefleri yumuşatan süzgeç: el sıçramaz, yavaş başlar yavaş durur ----
  // dümende: tutan el doğrudan dümeni izler, boş el yalnız uğraş sırasında süzülür
  function suzEl(q, y, H, dt, mek) {
    let F = y.F; if (!F) F = y.F = { el: [v(), v()], V: [v(), v()], A: [v(), v()], B: [v(), v()], d: [v(), v()], g: v(), gV: v(), o: v() }; y.serb = y.ug || y.jst ? 1 : Math.max(0, (y.serb || 0) - dt * 0.9); if (!y.ustE) y.ustE = [H.ust[0], H.ust[1]];
    for (const i of [0, 1]) { y.ustE[i] += clamp(H.ust[i] - y.ustE[i], -dt * 2.4, dt * 2.4); if (i !== mek) H.ust[i] = y.ustE[i]; else y.ustE[i] = H.ust[i]; if (i === mek || (y.serb <= 0 && F.el[i].distanceTo(H.el[i]) < 0.05)) { F.el[i].copy(H.el[i]); F.V[i].set(0, 0, 0); F.A[i].copy(H.elA[i]); F.B[i].copy(H.elB[i]); F.d[i].copy(H.dir[i]); continue; } const w = Math.max(y.hizli, lerp(16, 9, y.serb)), m = Math.max(1, Math.ceil(dt / 0.034)), h = dt / m, k = 1 - Math.exp(-dt * w * 0.75); for (let e = 0; e < m; e++) { F.V[i].addScaledVector(ge().copy(H.el[i]).sub(F.el[i]), w * w * h).multiplyScalar(1 / (1 + 2 * w * h)); F.el[i].addScaledVector(F.V[i], h); } F.A[i].lerp(H.elA[i], k).normalize(); F.B[i].lerp(H.elB[i], k).normalize(); F.d[i].lerp(H.dir[i], k); H.el[i].copy(F.el[i]); H.elA[i].copy(F.A[i]); H.elB[i].copy(F.B[i]); H.dir[i].copy(F.d[i]); }
  }
  function suz(q, y, H, dt) {
    let F = y.F; if (!F || F.q !== q.mod || q.gec) { F = y.F = F || { el: [v(), v()], V: [v(), v()], A: [v(), v()], B: [v(), v()], d: [v(), v()], g: v(), gV: v(), o: v() }; F.q = q.mod; for (const i of [0, 1]) { F.el[i].copy(H.el[i]); F.V[i].set(0, 0, 0); F.A[i].copy(H.elA[i]); F.B[i].copy(H.elB[i]); F.d[i].copy(H.dir[i]); } F.g.copy(H.gup); F.gV.set(0, 0, 0); F.o.copy(H.gon); return; }
    const w = y.hizli, m = Math.max(1, Math.ceil(dt / 0.034)), h = dt / m, k = 1 - Math.exp(-dt * w * 0.75); for (let e = 0; e < m; e++) { for (const i of [0, 1]) { F.V[i].addScaledVector(ge().copy(H.el[i]).sub(F.el[i]), w * w * h).multiplyScalar(1 / (1 + 2 * w * h)); F.el[i].addScaledVector(F.V[i], h); } F.gV.addScaledVector(ge().copy(H.gup).sub(F.g), 30 * h).multiplyScalar(1 / (1 + 11 * h)); F.g.addScaledVector(F.gV, h); }
    for (const i of [0, 1]) { F.A[i].lerp(H.elA[i], k).normalize(); F.B[i].lerp(H.elB[i], k).normalize(); F.d[i].lerp(H.dir[i], 1 - Math.exp(-dt * 7)); H.el[i].copy(F.el[i]); H.elA[i].copy(F.A[i]); H.elB[i].copy(F.B[i]); H.dir[i].copy(F.d[i]); } H.gup.copy(F.g).normalize(); F.o.lerp(H.gon, 1 - Math.exp(-dt * 5)); H.gon.copy(F.o).normalize();
  }

  // ---- kişi başına ----
  // m: otur, nobet, hazir, gozcu, dumen; meKol: meşgul el (-1 yok, 2: ikisi de)
  function uygula(q, k, m, dt, jest, meKol = -1, jestVar = false) {
    const y = yk(q.i), H = q.H, f = ge().copy(H.on); f.y = 0; f.normalize(); const r = ge().crossVectors(f, Y).normalize(), kon = KN.ak && KN.kon === q.i, sohb = KN.ak && KN.kim.includes(q.i), ot = m === 'otur', yat = Math.abs(up.x), sert = C.sallanti > 0.45 || yat > 0.30;
    y.egB = 0; y.agizT = 0; y.bakO = null; y.bakW = 8; y.hizli = 7.5; y.donK = 0; y.meKol = meKol; if (dt > 0 && !k.bas.lengthSq()) return;
    // oturuş
    if (ot) { const dam = q.ist && q.ist.dam; if ((y.durT -= dt) <= 0 || (sert && !['geri', 'one', 'dizde'].includes(y.dur))) { const L = (dam ? ['dizde', 'one'] : sert ? ['geri', 'geri', 'dizde', 'one'] : ['dizde', 'one', 'geri', 'kavusuk', 'uzat', 'donuk']).filter((d) => d !== y.dur && !(y.eskiD.includes(d) && !dam && !sert)); y.eskiD.push(y.dur); if (y.eskiD.length > 2) y.eskiD.shift(); y.dur = sec(L.length ? L : ['dizde']); y.durT = rnd(9, 32); y.tutEl = Math.random() < 0.5 ? 0 : 1; } if (!(dam && y.dur !== 'one')) DURUS[y.dur](q, y, H, f, r); }
    // uğraş
    if (y.ug) { const a = y.ug; if (a.dis) { a.u += dt / a.sn; if (!jestVar && a.u > 0.15) y.ug = null; } else if (!ot && !(m === 'dumen' && (a.ad === 'su' || a.ad === 'selam')) && !(a.ad === 'selam' && m !== 'nobet')) birak(y); else { a.u += dt / a.sn; if (a.u >= 1) birak(y); else UG[a.ad].adim(q, y, a, H, f, r, k, dt); } if (!y.ug) y.ugT = rnd(1.6, sohb ? 9 : 6.5) * (1 + C.sallanti); }
    else if (meKol < 2 && dt > 0) {
      // geçen tekneye el sallanır
      if (!kon && !hava.gece) for (const c of cevre) if (c.tip === 'yelkenli' && c.uz < 95 && !y.sel.has(c.o)) { y.sel.add(c.o); if (Math.random() < 0.7 && (q.i !== 0 || Math.random() < 0.4)) { basla(q, y, 'selam', jest); if (y.ug) y.ug.c = c; } break; }
      if (!y.ug && !kon && (y.ugT -= dt) <= 0) { const ad = ugSec(q, y, m, sohb); y.ugT = rnd(1.5, 6); if (ad) basla(q, y, ad, jest); }
    }
    // konuşanın elleri
    if (kon && !y.ug && meKol < 2) elDili(q, y, H, r, dt, meKol); else if (!kon) y.jst = null;
    // bakış
    { const J = q.jest; if (jestVar && J && J.ad === 'isaret' && J.p && J.u > 0.08) y.bakO = J.p; else if (jestVar && J && J.ad === 'siper') { if (y.sipN !== y.ug) { y.sipN = y.ug; y.sipA = rnd(-0.8, 0.8); } y.bakO = ge(q.x, 3, q.z).addScaledVector(ileri(q.yaw + y.sipA), 40); y.bakW = 5; } }
    let p = y.bakO; if (!p && sohb && !(y.ug && y.ug.ad === 'isaret')) { const o = KN.kon >= 0 && !kon ? KN.kon : KN.kim.find((i) => i !== q.i && i === KN.son) ?? KN.kim.find((i) => i !== q.i); if ((y.kipT -= dt) <= 0) { y.uzak = Math.random() < (q.i === 0 ? 0.62 : kon ? 0.42 : 0.20); y.kipT = y.uzak ? rnd(0.7, kon ? 2.4 : 1.6) : rnd(1.2, 3.8); if (y.uzak) { gozSec(q, y, 1); if (q.i === 0) y.h.set(rnd(-3, 3), 1.2, q.z - 24), y.hc = null, y.had = '', y.kipT = rnd(1.5, 3.5); } } p = y.uzak ? hedef(q, y) : yuz(o); y.donK = y.uzak ? 0.1 : 0.42; }
    if (!p) { if ((y.hT -= dt) <= 0) gozSec(q, y, n_); p = hedef(q, y); if (!y.donK) y.donK = 0.20; if (y.had || y.hk >= 0) y.bakW = 7; }
    if (A.dikkat.t > 0 && A.dikkat.p && A.dikkat.kim !== q.i && !(y.ug && !y.ug.dis)) p = A.dikkat.p;
    // göğsün dönmesi: uzağa dönmek boynun tek işi değildir
    { const yw = sarA(Math.atan2(p.x - H.p.x, -(p.z - H.p.z)) - q.yaw), d = m === 'dumen' || m === 'nobet' ? clamp(yw * 0.16, -0.22, 0.22) : clamp(yw * (y.donK || 0.2), -0.60, 0.60); y.don += (d - y.don) * Math.min(1, dt * 3.4); if (Math.abs(y.don) > 0.002) { const g = H.gon, l = g.length() || 1, a = y.don, c = Math.cos(a), s = Math.sin(a), x = g.x * c - g.z * s, z = g.x * s + g.z * c; g.set(x, g.y, z).setLength(l); } }
    if (m === 'dumen') suzEl(q, y, H, dt, meKol); else suz(q, y, H, dt);
    cev(q, y, p, dt, y.bakW * (0.85 + 0.3 * y.hiz)); basEk(q, y, k, dt, kon);
  }
  // eldeki eşya: kemikler yerleştikten sonra çizilen ele takılır. o: gösterilen duruş
  function esyaCiz(i, o, k) {
    const y = kisi[i], a = y && y.ug, s = a && a.nes; if (!s) return; const el = (e) => { const n = e ? 'elR' : 'elL'; return k.uc(n, n, 0, ge()).addScaledVector(ge().copy(o.elA[e]).normalize(), k.L.elB * 0.82); };      // kol yetişmezse nesne de elde kalır
    if (s.d === 0) koy(s.g, el(s.i), o.elB[s.i], ge().copy(o.elA[s.i])); else if (s.d === 1) { const c = el(0).add(el(1)).multiplyScalar(0.5), fb = ge().copy(o.bak).normalize(); koy(s.g, c.addScaledVector(fb, -0.02), o.bup, ge().copy(fb).multiplyScalar(-1)); } else koy(s.g, el(s.i).addScaledVector(o.elA[s.i], 0.055).addScaledVector(s.n, 0.016), s.yu, s.n);
  }

  return {
    KN, kisi, UG, egBas, basla: (i, ad, q, jest) => basla(q, yk(i), ad, jest), birak: (i) => { if (kisi[i]) birak(kisi[i]); },
    kur(n) { esya(); n_ = n; kisi.length = 0; KN.ak = false; KN.t = rnd(1.5, 5); for (const g of [...E.su, E.durbun, E.telefon]) g.visible = false; },
    // her karenin başında: çevre, hava, sohbet
    kare(dt, t, Q, n, e, engelli) { n_ = n; saat = t; if (e) { cevre = e.cevre || []; hava = e.hava || hava; } for (const g of [...E.su, E.durbun, E.telefon]) g.visible = false; sohbet(dt, Q, n, engelli || C.sallanti > 0.72 || Math.abs(up.x) > 0.48); void sonCev; void U; void RIG; void sagi; void S; },
    // mürettebat menüsündeki satır
    neYapiyor(i) { const y = kisi[i], a = y && y.ug ? { su: 'su içiyor', durbun: 'dürbünle çevreyi tarıyor', telefon: 'telefonuna bakıyor', esne: 'geriniyor', arka: 'arkaya bakıyor', alt: 'rüzgâraltını kolluyor', selam: 'geçen tekneye el sallıyor', siper: 'elini siper etmiş, ufka bakıyor', isaret: 'bir yeri gösteriyor' }[y.ug.ad] : ''; return a || (KN.ak && KN.kim.includes(i) ? 'oturmuş konuşuyor' : ''); },
    uygula, esyaCiz, dum, etkin: (i) => !!(kisi[i] && kisi[i].ug), sifirla(i) { const y = kisi[i]; if (y) { birak(y); y.F = null; } },
  };
}
