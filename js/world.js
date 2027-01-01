// Dünya nesneleri: bağlama şamandırası, rota şamandıraları, başka yelkenliler, martılar.
// Kara ve kıyı js/terrain.js ile js/geo.js içindedir. Tekrarlanan her şey instancing ile tek çizimde basılır.
// Konumlar görüntü eksenindedir (kayan merkez): shift() hepsini birlikte kaydırır.
import { yolHakki, kacis } from './catisma.js';
import { THREE, U, mulberry32, clamp } from './lib.js';
import { patchMaterial } from './boatmodel.js';
import { createFilo, FILO } from './yelkenliler.js';
import { BOATS } from './boats.js';
import * as TX from './textures.js';

// Bağlama şamandırası Pire açığında (Zea önü); rota şamandıraları ona göre güneyde, açık suda.
export const WORLD = {
  mooring: [0, 0],
  marks: [[-220, 60], [-560, 250], [-370, 660], [150, 430]],
  markOffsets: [[-220, 60], [-560, 250], [-370, 660], [150, 430]],
};

// landDist(x, z): kıyıya uzaklık (m, denizde +), görüntü ekseninde
// tk: öteki yelkenlilerin ağları (yelkenliler.js, loadTekneler); yüklenemediyse denizde başka tekne görünmez
export function createWorld(scene, renderer, landDist, tk) {
  const rng = mulberry32(77);
  const Wm = (p, o) => patchMaterial(new THREE.MeshStandardMaterial(p), Object.assign({ mask: 0 }, o || {}));
  const M = {
    mark: Wm({ color: 0xff5a10, roughness: 0.55 }), buoy: Wm({ color: 0xf2f2f0, roughness: 0.45 }), buoyBand: Wm({ color: 0x1b4fa0, roughness: 0.5 }), steel: Wm({ color: 0xc8ccd0, roughness: 0.25, metalness: 1 }),
  };
  const glow = new THREE.MeshBasicMaterial({ color: 0xffffff });      // HDR renk: örnek rengiyle ışıma
  glow.onBeforeCompile = (sh) => { sh.fragmentShader = sh.fragmentShader.replace('#include <opaque_fragment>', '#include <opaque_fragment>\n  gl_FragColor.a = 0.0;'); };
  const dm = new THREE.Object3D();
  // --- bağlama şamandırası ---
  const moor = new THREE.Group(); scene.add(moor);
  { const b = new THREE.Mesh(new THREE.SphereGeometry(0.42, 18, 12), M.buoy); b.scale.y = 0.8; moor.add(b);
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.425, 0.425, 0.14, 18, 1, true), M.buoyBand); moor.add(band);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.016, 6, 14), M.steel); ring.position.y = 0.4; moor.add(ring); }
  moor.position.set(WORLD.mooring[0], 0, WORLD.mooring[1]);

  // --- rota şamandıraları (instancing) + tepe ışıkları ---
  const markGeo = new THREE.LatheGeometry([[0, -0.5], [0.5, -0.5], [0.62, -0.2], [0.62, 0.7], [0.45, 1.25], [0.12, 1.5], [0, 1.5]].map((p) => new THREE.Vector2(p[0], p[1])), 16);
  const NM = WORLD.marks.length, marks = new THREE.InstancedMesh(markGeo, M.mark, NM); marks.frustumCulled = false; scene.add(marks);
  const markLights = new THREE.InstancedMesh(new THREE.SphereGeometry(0.09, 8, 6), glow, NM + 1 + 9); markLights.frustumCulled = false; scene.add(markLights);
  markLights.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array((NM + 1 + 9) * 3), 3);

  // --- başka yelkenliler: on tasarımdan dokuzu, üstlerinde ekipleriyle ---
  const NAI = 9, filo = tk ? createFilo(tk, scene, NAI) : null, BOY = Object.fromEntries(BOATS.map((b) => [b.id, b.boy])), ai = []; if (filo) Object.assign(M, filo.M);
  for (let i = 0; i < NAI; i++) {
    const a = rng() * 6.283, r = 260 + rng() * 900, id = FILO[i], k = BOY[id] / 7.6;      // hız boyun kareköküyle artar
    ai.push({ id, x: Math.cos(a) * r, z: Math.sin(a) * r, psi: 0, tack: rng() < 0.5 ? 1 : -1, leg: 200 + rng() * 500, sp: (2.2 + rng() * 1.3) * Math.sqrt(k), k, heel: 0, turn: 0, y: 0, yan: 0, bas: 0, ph: rng() * 6 }); if (filo) filo.sec(i, id);
  }

  // --- martılar (instancing, kanat çırpma köşe gölgelendiricisinde) ---
  const gullGeo = (() => {
    const pos = [0, 0, -0.22, 0, 0.04, 0.05, 0.05, -0.03, 0.05, -0.05, -0.03, 0.05, 0, 0, 0.3,
      0.04, 0.01, -0.08, 0.5, 0.02, -0.02, 0.04, 0.01, 0.1, 0.95, 0.0, 0.08,
      -0.04, 0.01, -0.08, -0.5, 0.02, -0.02, -0.04, 0.01, 0.1, -0.95, 0.0, 0.08];
    const wing = [0, 0, 0, 0, 0, 0, 0.5, 0, 1, 0, -0.5, 0, -1];
    const idx = [0, 1, 2, 0, 3, 1, 0, 2, 3, 1, 4, 2, 1, 3, 4, 2, 4, 3, 5, 7, 6, 6, 7, 8, 9, 10, 11, 10, 12, 11];
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aWing', new THREE.Float32BufferAttribute(wing, 1)); g.setIndex(idx); g.computeVertexNormals(); return g;
  })();
  const NGULL = 26, gullMat = new THREE.MeshStandardMaterial({ color: 0xf0f0ee, roughness: 0.8, side: THREE.DoubleSide });
  gullMat.onBeforeCompile = (sh) => {
    sh.uniforms.uTime = U.uTime;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float aWing; attribute float aPhase; uniform float uTime;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
  { float fl = sin(uTime * 7.0 + aPhase * 6.0) * (0.55 + 0.45 * sin(uTime * 0.6 + aPhase * 11.0));
    transformed.y += abs(aWing) * (fl * 0.34 + 0.06) - aWing * aWing * 0.05 * (1.0 - fl); }`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <opaque_fragment>', '#include <opaque_fragment>\n  gl_FragColor.a = 0.0;');
  };
  const gulls = new THREE.InstancedMesh(gullGeo, gullMat, NGULL); gulls.frustumCulled = false; scene.add(gulls);
  { const ph = new Float32Array(NGULL); for (let i = 0; i < NGULL; i++) ph[i] = rng(); gullGeo.setAttribute('aPhase', new THREE.InstancedBufferAttribute(ph, 1)); }
  const gull = []; for (let i = 0; i < NGULL; i++) gull.push({ home: i % 3, r: 8 + rng() * 55, h: 7 + rng() * 26, w: (0.12 + rng() * 0.2) * (rng() < 0.5 ? 1 : -1), a: rng() * 6.283, cx: 0, cz: 0 });

  U.uBeam.value.w = 0;
  const Wd = {
    M, moor, ai, lampPos: new THREE.Vector3(0, -100, 0), lampGlow: 0,
    counts: { marks: NM, boats: NAI, gulls: NGULL }, filo, marti: (i) => gull[i % NGULL].p || null,
    setVisible(inst) { for (const m of [marks, markLights, gulls]) m.visible = inst; if (filo) filo.grup.visible = inst; },
    // oyuncunun teknesinin eşi denizde dolaşmaz
    oyuncu(id) { const i = ai.findIndex((b) => b.id === id); if (i < 0) return; const y = FILO.find((q) => q !== id && !ai.some((b) => b.id === q)); if (!y) return; ai[i].id = y; ai[i].sp *= Math.sqrt(BOY[y] / 7.6 / ai[i].k); ai[i].k = BOY[y] / 7.6; if (filo) filo.sec(i, y); },
    // yol verme hesabı için: yer, rota, hız, boy, rüzgârı hangi yandan aldığı
    tekneA(b, wind) { return { x: b.x, z: b.z, psi: b.psi, v: Math.max(0.2, b.hizi || b.sp), L: 7.6 * b.k, r: Math.sin(wind.dir - b.psi) >= 0 ? 1 : -1, wdir: wind.dir }; }, benA: null,
    // bağlama yerini (görüntü ekseninde) ayarla; rota şamandıraları ona göre dizilir
    place(mx, mz) {
      WORLD.mooring[0] = mx; WORLD.mooring[1] = mz;
      WORLD.markOffsets.forEach((o, i) => { WORLD.marks[i][0] = mx + o[0]; WORLD.marks[i][1] = mz + o[1]; });
      moor.position.x = mx; moor.position.z = mz;
    },
    // öteki yelkenlileri tekneye göre yeniden dağıt (uzak bir yere atlandığında)
    scatter(bx, bz) { for (const b of ai) { const a = rng() * 6.283, r = 260 + rng() * 900; b.x = bx + Math.cos(a) * r; b.z = bz + Math.sin(a) * r; b.leg = 200 + rng() * 500; } for (const g of gull) { g.cx = bx; g.cz = bz; } },
    // görüntü başlangıcı (dx, dz) kadar kaydı
    shift(dx, dz) {
      WORLD.mooring[0] -= dx; WORLD.mooring[1] -= dz; for (const m of WORLD.marks) { m[0] -= dx; m[1] -= dz; }
      moor.position.x -= dx; moor.position.z -= dz;
      for (const b of ai) { b.x -= dx; b.z -= dz; }
      for (const g of gull) { g.cx -= dx; g.cz -= dz; }
    },
    // öteki yelkenlilerin seyri: benzetimle birlikte yürür (main.js simulate), görüntüden bağımsızdır
    seyir(dt, wind, boat) {
      const wdir = wind.dir; for (let i = 0; i < NAI; i++) {
        const b = ai[i]; if (b.gizli) continue;
        // çatışmayı önleme: yarım saniyede bir yakındaki teknelere bakar; yol verecekse erken ve belirgin döner, yol onunsa rotasını korur
        b.kT = (b.kT === undefined ? i * 0.05 : b.kT) - dt; b.rotaT = (b.rotaT || 0) - dt;
        if (b.kT <= 0) {
          b.kT = 0.5; const A = Wd.tekneA(b, wind), ben = Wd.benA ? Wd.benA() : null; let en = null; for (const c of [ben, ...ai]) { if (!c || c === b || c.gizli) continue; const T = c === ben ? c : Wd.tekneA(c, wind), gv = 12 + 0.9 * (A.L + T.L); if (Math.hypot(T.x - A.x, T.z - A.z) > 330) continue; const y = yolHakki(A, T); if (y.t < 0 || y.t > 62 || y.d > gv) continue; if ((y.veren === 'A' || (y.t < 10 && y.d < gv * 0.5)) && (!en || y.t < en.y.t)) en = { T, y, gv }; }
          if (en) { b.rota = kacis(A, en.T, en.gv + 10, landDist ? (x, z) => landDist(x, z) < 90 : null).psi; b.rotaT = 5; }
        }
        // darbeden sonra: savrulma suyun direnciyle söner
        if (b.cx || b.cz || b.com) { b.x += (b.cx || 0) * dt; b.z += (b.cz || 0) * dt; b.psi += (b.com || 0) * dt; const e = Math.exp(-dt * 1.1); b.cx *= e; b.cz *= e; b.com = (b.com || 0) * Math.exp(-dt * 1.6); if (Math.abs(b.cx) + Math.abs(b.cz) + Math.abs(b.com) < 0.004) b.cx = b.cz = b.com = 0; } if (b.sars > 0) b.sars -= dt;
        const want = b.rotaT > 0 ? b.rota : b.duz !== undefined ? b.duz : wdir + b.tack * (1.75 + 0.25 * Math.sin(i * 1.7));
        let d = want - b.psi; d = Math.atan2(Math.sin(d), Math.cos(d));
        b.psi += clamp(d, -0.35 * dt, 0.35 * dt);
        const turning = b.donuyor = Math.abs(d) > 0.3;
        const sp = b.sp * (turning ? 0.55 : 1) * clamp(wind.speed / 6, 0.4, 1.3) * (b.sars > 0 ? 0.35 : 1); b.hizi = (b.hizi === undefined ? sp : b.hizi) + clamp(sp - (b.hizi || 0), -0.5 * dt, 0.35 * dt);
        b.x += Math.sin(b.psi) * b.hizi * dt; b.z -= Math.cos(b.psi) * b.hizi * dt; b.leg -= b.hizi * dt;
        if (b.leg < 0 || Math.hypot(b.x - boat.x, b.z - boat.z) > 1900) { b.tack = -b.tack; b.leg = 350 + ((i * 97) % 500); if (Math.hypot(b.x - boat.x, b.z - boat.z) > 1900) { b.psi = Math.atan2(boat.x - b.x, -(boat.z - b.z)); b.leg = 900; } }
        // karadan uzak dur: kıyıya 220 m'den yakınsa açığa dön; karaya düştüyse teknenin yanına al
        if (landDist) {
          const dd = landDist(b.x, b.z);
          if (dd < 220) {
            const gx = landDist(b.x + 40, b.z) - landDist(b.x - 40, b.z), gz = landDist(b.x, b.z + 40) - landDist(b.x, b.z - 40), gl = Math.hypot(gx, gz) || 1;
            const out = Math.atan2(gx / gl, -gz / gl); let dd2 = out - b.psi; dd2 = Math.atan2(Math.sin(dd2), Math.cos(dd2)); b.psi += clamp(dd2, -0.9 * dt, 0.9 * dt);
            if (dd < 25) { b.x += gx / gl * 12 * dt; b.z += gz / gl * 12 * dt; }
            if (dd < -30) { b.x = boat.x + (b.x > boat.x ? 300 : -300); b.z = boat.z + 300; }
          }
        }
        let rel = wdir - b.psi; rel = Math.atan2(Math.sin(rel), Math.cos(rel));
        const side = rel >= 0 ? 1 : -1;                       // rüzgâr sancaktan: iskeleye yatar
        b.heel += (-side * 0.2 / Math.sqrt(b.k) * clamp(wind.speed / 6, 0.3, 1.5) * (turning ? 0.3 : 1) - b.heel) * Math.min(1, dt * 1.5);
      }
    },
    update(dt, t, waves, wind, cam, night, boat) {
      // bağlama şamandırası ve rota şamandıraları dalgayla oynar
      moor.position.x = WORLD.mooring[0] + (WORLD.mooring.ox || 0); moor.position.z = WORLD.mooring[1] + (WORLD.mooring.oz || 0); moor.position.y = waves.height(moor.position.x, moor.position.z, t) - 0.02;
      moor.rotation.set(Math.sin(t * 1.3) * 0.08, 0, Math.cos(t * 1.1) * 0.08);
      const os = U.uObjSph.value, oc = U.uObjCol.value;
      WORLD.marks.forEach((q, i) => {
        const m = [q[0] + (q.ox || 0), q[1] + (q.oz || 0)], y = waves.height(m[0], m[1], t);
        dm.position.set(m[0], y, m[1]); dm.rotation.set(Math.sin(t * 1.1 + i) * 0.09, 0, Math.cos(t * 0.9 + i * 2) * 0.09); dm.scale.setScalar(1); dm.updateMatrix(); marks.setMatrixAt(i, dm.matrix);
        const on = (Math.floor(t * 1.0 + i * 0.37) % 3 === 0) ? 1 : 0.02, k = (0.5 + night * 0.25) * on;
        dm.position.set(m[0], y + 1.6, m[1]); dm.updateMatrix(); markLights.setMatrixAt(i, dm.matrix);
        markLights.instanceColor.setXYZ(i, 2.4 * k, 1.7 * k, 0.3 * k);
        os[i].set(m[0], y + 0.5, m[1], 0.72); oc[i].set(0.9, 0.2, 0.03);
      });
      dm.position.set(moor.position.x, moor.position.y + 0.48, moor.position.z); dm.scale.setScalar(0.6); dm.updateMatrix(); markLights.setMatrixAt(NM, dm.matrix); dm.scale.setScalar(1);
      { const k = night * 0.2; markLights.instanceColor.setXYZ(NM, k, k, 0.8 * k); }
      os[NM].set(moor.position.x, moor.position.y, moor.position.z, 0.42); oc[NM].set(0.8, 0.8, 0.8);
      marks.instanceMatrix.needsUpdate = true; markLights.instanceMatrix.needsUpdate = true; markLights.instanceColor.needsUpdate = true;
      // başka yelkenliler: rüzgâra göre apaz seyrinde gidip gelirler
      const wdir = wind.dir;
      for (let i = 0; i < NAI; i++) {
        const b = ai[i];
        // sert havada denize çıkan azdır: uzaktaki teknelerin çoğu limana döner, hava yumuşayınca yine çıkar
        { const u = Math.hypot(b.x - cam.position.x, b.z - cam.position.z), sert = (wind.speed > 12.5 && i >= 4) || (Wd.yelkenSay !== undefined && i >= Wd.yelkenSay); if (u > 420 || !b.ilk) b.gizli = sert; if (filo) filo.L[i].g.visible = !b.gizli; if (b.gizli) { dm.scale.setScalar(0); dm.updateMatrix(); markLights.setMatrixAt(NM + 1 + i, dm.matrix); continue; } }
        const turning = b.donuyor, rel = Math.atan2(Math.sin(wdir - b.psi), Math.cos(wdir - b.psi)), side = rel >= 0 ? 1 : -1;
        // baş kıç vurma: pruvadaki ve kıçtaki su yüksekliğinden; tekne boyu kadar süzülür
        { const L = 3.0 * b.k, sx = Math.sin(b.psi) * L, sz = -Math.cos(b.psi) * L, h1 = waves.height(b.x + sx, b.z + sz, t), h2 = waves.height(b.x - sx, b.z - sz, t), e = Math.min(1, dt * 3.2 / Math.sqrt(b.k)); b.y += ((h1 + h2) / 2 - b.y) * (b.ilk ? e : 1); b.bas += (Math.atan2(h1 - h2, 2 * L) - b.bas) * (b.ilk ? e : 1); }
        b.yan = b.ilk ? b.yan + clamp(-side - b.yan, -dt * 0.8, dt * 0.8) : -side; b.ilk = true;      // yelken ve ekip öbür yana iki üç saniyede geçer
        const uz = Math.hypot(b.x - cam.position.x, b.z - cam.position.z); if (filo) filo.yaz(i, b, b.bas + Math.sin(t * 0.9 / Math.sqrt(b.k) + b.ph) * 0.012 / b.k, b.yan, uz, wind.speed > 13.5 ? 0.62 : wind.speed > 9.8 ? 0.80 : 1);
        // seyir fenerleri: bakanın bulunduğu dilimde yalnız biri görünür (iskele kırmızı, sancak yeşil, arkadan beyaz)
        const j = NM + 1 + i; if (night > 0.02 && filo) { let br = Math.atan2(cam.position.x - b.x, -(cam.position.z - b.z)) - b.psi; br = Math.atan2(Math.sin(br), Math.cos(br)); const ar = Math.abs(br) > 1.963, on = 3.35 * b.k; dm.position.set(b.x + Math.sin(b.psi) * (ar ? -on : on), b.y + 1.5 * Math.sqrt(b.k), b.z - Math.cos(b.psi) * (ar ? -on : on)); dm.scale.setScalar(0.7 + uz * 0.004); dm.rotation.set(0, 0, 0); dm.updateMatrix(); markLights.setMatrixAt(j, dm.matrix); const g = night * 0.5; if (ar) markLights.instanceColor.setXYZ(j, g, 0.94 * g, 0.8 * g); else if (br < 0) markLights.instanceColor.setXYZ(j, g, 0.05 * g, 0.02 * g); else markLights.instanceColor.setXYZ(j, 0.03 * g, g, 0.22 * g); }
        else { dm.scale.setScalar(0); dm.updateMatrix(); markLights.setMatrixAt(j, dm.matrix); }
      }
      dm.scale.set(1, 1, 1); dm.rotation.order = 'XYZ';
      markLights.instanceMatrix.needsUpdate = true; markLights.instanceColor.needsUpdate = true;
      // martılar
      for (let i = 0; i < NGULL; i++) {
        const g = gull[i];
        const hx = boat.x + (g.home === 0 ? 70 : g.home === 1 ? 20 : -40), hz = boat.z + (g.home === 0 ? 60 : g.home === 1 ? -30 : 25);
        g.cx += (hx - g.cx) * Math.min(1, dt * 0.25); g.cz += (hz - g.cz) * Math.min(1, dt * 0.25);
        g.a += g.w * dt;
        const x = g.cx + Math.cos(g.a) * g.r, z = g.cz + Math.sin(g.a) * g.r * 0.8, y = g.h + (g.home === 0 ? 8 : 0) + Math.sin(t * 0.4 + i) * 2.5;
        (g.p = g.p || [0, 0, 0])[0] = x; g.p[1] = y; g.p[2] = z; dm.position.set(x, y, z); dm.rotation.set(0, -g.a - (g.w > 0 ? Math.PI : 0), (g.w > 0 ? -0.3 : 0.3)); dm.scale.setScalar(1.05); dm.updateMatrix(); gulls.setMatrixAt(i, dm.matrix);
      }
      gulls.instanceMatrix.needsUpdate = true; dm.rotation.set(0, 0, 0); dm.scale.setScalar(1);
    },
  };
  return Wd;
}
