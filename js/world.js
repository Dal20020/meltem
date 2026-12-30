// Dünya nesneleri: bağlama şamandırası, rota şamandıraları, başka yelkenliler, martılar.
// Kara ve kıyı js/terrain.js ile js/geo.js içindedir. Tekrarlanan her şey instancing ile tek çizimde basılır.
// Konumlar görüntü eksenindedir (kayan merkez): shift() hepsini birlikte kaydırır.
import { THREE, U, mulberry32, clamp } from './lib.js';
import { patchMaterial } from './boatmodel.js';
import { sectionPoint, zOfS, sheerY, halfBeam } from './hull.js';
import * as TX from './textures.js';

// Bağlama şamandırası Pire açığında (Zea önü); rota şamandıraları ona göre güneyde, açık suda.
export const WORLD = {
  mooring: [0, 0],
  marks: [[-220, 60], [-560, 250], [-370, 660], [150, 430]],
  markOffsets: [[-220, 60], [-560, 250], [-370, 660], [150, 430]],
};

// landDist(x, z): kıyıya uzaklık (m, denizde +), görüntü ekseninde
export function createWorld(scene, renderer, landDist) {
  const rng = mulberry32(77);
  const Wm = (p, o) => patchMaterial(new THREE.MeshStandardMaterial(p), Object.assign({ mask: 0 }, o || {}));
  const M = {
    mark: Wm({ color: 0xff5a10, roughness: 0.55 }), buoy: Wm({ color: 0xf2f2f0, roughness: 0.45 }), buoyBand: Wm({ color: 0x1b4fa0, roughness: 0.5 }), steel: Wm({ color: 0xc8ccd0, roughness: 0.25, metalness: 1 }),
    aiHull: Wm({ color: 0xffffff, roughness: 0.4 }), aiSail: Wm({ color: 0xf1eee4, roughness: 0.8, side: THREE.DoubleSide }),
  };
  const glow = new THREE.MeshBasicMaterial({ color: 0xffffff });      // HDR renk: örnek rengiyle ışıma
  glow.onBeforeCompile = (sh) => { sh.fragmentShader = sh.fragmentShader.replace('#include <opaque_fragment>', '#include <opaque_fragment>\n  gl_FragColor.a = 0.0;'); };
  const dm = new THREE.Object3D(), col = new THREE.Color();
  // --- bağlama şamandırası ---
  const moor = new THREE.Group(); scene.add(moor);
  { const b = new THREE.Mesh(new THREE.SphereGeometry(0.42, 18, 12), M.buoy); b.scale.y = 0.8; moor.add(b);
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.425, 0.425, 0.14, 18, 1, true), M.buoyBand); moor.add(band);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.016, 6, 14), M.steel); ring.position.y = 0.4; moor.add(ring); }
  moor.position.set(WORLD.mooring[0], 0, WORLD.mooring[1]);

  // --- rota şamandıraları (instancing) + tepe ışıkları ---
  const markGeo = new THREE.LatheGeometry([[0, -0.5], [0.5, -0.5], [0.62, -0.2], [0.62, 0.7], [0.45, 1.25], [0.12, 1.5], [0, 1.5]].map((p) => new THREE.Vector2(p[0], p[1])), 16);
  const NM = WORLD.marks.length, marks = new THREE.InstancedMesh(markGeo, M.mark, NM); marks.frustumCulled = false; scene.add(marks);
  const markLights = new THREE.InstancedMesh(new THREE.SphereGeometry(0.09, 8, 6), glow, NM + 1); markLights.frustumCulled = false; scene.add(markLights);
  markLights.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array((NM + 1) * 3), 3);

  // --- başka yelkenliler (instancing) ---
  const aiHullGeo = (() => {
    const NS = 14, NT = 8, pos = [], idx = [], pt = [0, 0];
    for (const sg of [1, -1]) {
      const base = pos.length / 3;
      for (let i = 0; i <= NS; i++) { const s = Math.min(i / NS, 0.999); for (let j = 0; j <= NT; j++) { sectionPoint(s, j / NT, pt); pos.push(sg * pt[0], pt[1], zOfS(s)); } }
      for (let i = 0; i < NS; i++) for (let j = 0; j < NT; j++) { const a = base + i * (NT + 1) + j, b = a + NT + 1, c = a + 1, d = b + 1; if (sg > 0) idx.push(a, b, c, c, b, d); else idx.push(a, c, b, b, c, d); }
    }
    const db = pos.length / 3;       // güverte
    for (let i = 0; i <= NS; i++) { const s = Math.min(i / NS, 0.999); pos.push(halfBeam(s), sheerY(s), zOfS(s), -halfBeam(s), sheerY(s), zOfS(s)); }
    for (let i = 0; i < NS; i++) { const a = db + i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
  })();
  const aiSailGeo = (() => {
    const pos = [], idx = [];
    const patch = (tack, head, foot, ang, depth) => {
      const base = pos.length / 3, NU = 5, NV = 8;
      for (let j = 0; j <= NV; j++) for (let i = 0; i <= NU; i++) {
        const u = i / NU, v = j / NV, c = foot * (1 - v) + 0.25 * Math.sin(Math.PI * v), a = ang * (1 + 0.5 * v);
        const d = depth * c * 4 * u * (1 - u);
        pos.push(tack[0] + (head[0] - tack[0]) * v - Math.sin(a) * c * u - Math.cos(a) * d, tack[1] + (head[1] - tack[1]) * v, tack[2] + (head[2] - tack[2]) * v + Math.cos(a) * c * u - Math.sin(a) * d);
      }
      for (let j = 0; j < NV; j++) for (let i = 0; i < NU; i++) { const a = base + j * (NU + 1) + i, b = a + 1, c = a + NU + 1, d = c + 1; idx.push(a, b, c, b, d, c); }
    };
    patch([0, 2.1, -0.66], [0, 10.3, -0.5], 3.15, 0.5, 0.1); patch([0, 1.3, -3.85], [0, 8.8, -0.85], 3.0, 0.55, 0.12);
    // direk
    const mb = pos.length / 3; for (let k = 0; k < 2; k++) for (const [dx, dz] of [[0.05, 0], [-0.025, 0.045], [-0.025, -0.045]]) pos.push(dx, k ? 10.6 : 1.2, -0.74 + dz);
    for (let i = 0; i < 3; i++) { const a = mb + i, b = mb + (i + 1) % 3; idx.push(a, b, a + 3, b, b + 3, a + 3); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
  })();
  const NAI = 9, aiH = new THREE.InstancedMesh(aiHullGeo, M.aiHull, NAI), aiS = new THREE.InstancedMesh(aiSailGeo, M.aiSail, NAI);
  aiH.frustumCulled = aiS.frustumCulled = false; scene.add(aiH, aiS);
  const hullCols = [0xf4f4f0, 0x14294a, 0xb3202a, 0xf4f4f0, 0x1c6b4a, 0xf0e6c8, 0x202428, 0xf4f4f0, 0x2b62a8];
  const ai = [];
  for (let i = 0; i < NAI; i++) {
    const a = rng() * 6.283, r = 260 + rng() * 900;
    // başka yelkenliler de farklı boyda: 5,5 m'den 13,7 m'ye (hız boyun kareköküyle artar)
    const k = [1, 1.37, 0.72, 1.8, 1, 0.72, 1.37, 1, 1.8][i];
    ai.push({ x: Math.cos(a) * r, z: Math.sin(a) * r, psi: 0, tack: rng() < 0.5 ? 1 : -1, leg: 200 + rng() * 500, sp: (2.2 + rng() * 1.3) * Math.sqrt(k), k, heel: 0, turn: 0, y: 0, ph: rng() * 6 });
    aiH.setColorAt(i, col.setHex(hullCols[i]));
  }
  aiH.instanceColor.needsUpdate = true;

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
    counts: { marks: NM, boats: NAI * 2, gulls: NGULL },
    setVisible(inst) { for (const m of [marks, markLights, aiH, aiS, gulls]) m.visible = inst; },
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
    update(dt, t, waves, wind, cam, night, boat) {
      // bağlama şamandırası ve rota şamandıraları dalgayla oynar
      moor.position.y = waves.height(WORLD.mooring[0], WORLD.mooring[1], t) - 0.02;
      moor.rotation.set(Math.sin(t * 1.3) * 0.08, 0, Math.cos(t * 1.1) * 0.08);
      const os = U.uObjSph.value, oc = U.uObjCol.value;
      WORLD.marks.forEach((m, i) => {
        const y = waves.height(m[0], m[1], t);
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
        const want = wdir + b.tack * (1.75 + 0.25 * Math.sin(i * 1.7)) ;
        let d = want - b.psi; d = Math.atan2(Math.sin(d), Math.cos(d));
        b.psi += clamp(d, -0.35 * dt, 0.35 * dt);
        const turning = Math.abs(d) > 0.3;
        const sp = b.sp * (turning ? 0.55 : 1) * clamp(wind.speed / 6, 0.4, 1.3);
        b.x += Math.sin(b.psi) * sp * dt; b.z -= Math.cos(b.psi) * sp * dt; b.leg -= sp * dt;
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
        b.y = waves.height(b.x, b.z, t);
        dm.position.set(b.x, b.y, b.z); dm.rotation.set(Math.sin(t * 0.9 / Math.sqrt(b.k) + b.ph) * 0.03 / b.k, -b.psi, -b.heel, 'YXZ'); dm.scale.set(b.k, b.k, b.k); dm.updateMatrix(); aiH.setMatrixAt(i, dm.matrix);
        dm.scale.set(side * b.k, b.k, b.k); dm.updateMatrix(); aiS.setMatrixAt(i, dm.matrix);
      }
      dm.scale.set(1, 1, 1); dm.rotation.order = 'XYZ';
      aiH.instanceMatrix.needsUpdate = true; aiS.instanceMatrix.needsUpdate = true;
      // martılar
      for (let i = 0; i < NGULL; i++) {
        const g = gull[i];
        const hx = boat.x + (g.home === 0 ? 70 : g.home === 1 ? 20 : -40), hz = boat.z + (g.home === 0 ? 60 : g.home === 1 ? -30 : 25);
        g.cx += (hx - g.cx) * Math.min(1, dt * 0.25); g.cz += (hz - g.cz) * Math.min(1, dt * 0.25);
        g.a += g.w * dt;
        const x = g.cx + Math.cos(g.a) * g.r, z = g.cz + Math.sin(g.a) * g.r * 0.8, y = g.h + (g.home === 0 ? 8 : 0) + Math.sin(t * 0.4 + i) * 2.5;
        dm.position.set(x, y, z); dm.rotation.set(0, -g.a - (g.w > 0 ? Math.PI : 0), (g.w > 0 ? -0.3 : 0.3)); dm.scale.setScalar(1.05); dm.updateMatrix(); gulls.setMatrixAt(i, dm.matrix);
      }
      gulls.instanceMatrix.needsUpdate = true; dm.rotation.set(0, 0, 0); dm.scale.setScalar(1);
    },
  };
  return Wd;
}
