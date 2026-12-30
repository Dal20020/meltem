// Dünya: fener adası, kayalıklar, bağlama şamandırası, rota şamandıraları, başka yelkenliler,
// martılar, uzak kıyı ve kasaba ışıkları. Tekrarlanan her şey instancing ile tek çizimde basılır.
import { THREE, U, mulberry32, lerp, clamp, smoothstep } from './lib.js';
import { patchMaterial } from './boatmodel.js';
import { sectionPoint, zOfS, sheerY, halfBeam } from './hull.js';
import * as TX from './textures.js';

export const WORLD = {
  mooring: [0, 0],
  islands: [[-330, -420, 44, 12], [310, -180, 22, 5], [-640, 260, 30, 7], [520, 520, 18, 4]],   // x, z, yarıçap, yükseklik
  marks: [[-220, -60], [-560, -250], [-370, -660], [150, -430]],
  lighthouse: [-330, -420],
};

export function createWorld(scene, renderer) {
  const rng = mulberry32(77), perm = TX.makePerm(5), perm2 = TX.makePerm(15);
  const rockT = TX.makeRockTex();
  const Wm = (p, o) => patchMaterial(new THREE.MeshStandardMaterial(p), Object.assign({ mask: 0 }, o || {}));
  const M = {
    rock: Wm({ map: rockT.map, normalMap: rockT.normal, roughness: 0.92, vertexColors: true, normalScale: new THREE.Vector2(1.3, 1.3) }),
    tower: Wm({ map: TX.makeLighthouseTex(), roughness: 0.7 }), dark: Wm({ color: 0x23262a, roughness: 0.5, metalness: 0.6 }),
    lamp: Wm({ color: 0x111111, emissive: 0xfff0c0, emissiveIntensity: 2 }), glass: Wm({ color: 0x30383c, roughness: 0.1, metalness: 0.2, emissive: 0xffd890, emissiveIntensity: 0.0 }),
    mark: Wm({ color: 0xff5a10, roughness: 0.55 }), buoy: Wm({ color: 0xf2f2f0, roughness: 0.45 }), buoyBand: Wm({ color: 0x1b4fa0, roughness: 0.5 }), steel: Wm({ color: 0xc8ccd0, roughness: 0.25, metalness: 1 }),
    aiHull: Wm({ color: 0xffffff, roughness: 0.4 }), aiSail: Wm({ color: 0xf1eee4, roughness: 0.8, side: THREE.DoubleSide }),
    coast: Wm({ roughness: 1, vertexColors: true }),
  };
  const glow = new THREE.MeshBasicMaterial({ color: 0xffffff });      // HDR renk: örnek rengiyle ışıma
  glow.onBeforeCompile = (sh) => { sh.fragmentShader = sh.fragmentShader.replace('#include <opaque_fragment>', '#include <opaque_fragment>\n  gl_FragColor.a = 0.0;'); };
  const dm = new THREE.Object3D(), col = new THREE.Color();
  // normaller aşağı bakıyorsa üçgen sırasını çevir
  const faceUp = (g) => { const n = g.attributes.normal; let sy = 0; for (let i = 0; i < n.count; i++) sy += n.getY(i); if (sy < 0) { const ix = g.index.array; for (let i = 0; i < ix.length; i += 3) { const t = ix[i + 1]; ix[i + 1] = ix[i + 2]; ix[i + 2] = t; } g.index.needsUpdate = true; g.computeVertexNormals(); } return g; };

  // --- adalar ---
  const islandGeo = (R, H, seed) => {
    const NA = 72, NR = 22, pos = [], uv = [], colr = [], idx = [];
    for (let j = 0; j <= NR; j++) for (let i = 0; i <= NA; i++) {
      const a = i / NA * Math.PI * 2, t = j / NR * 1.25;
      const n = TX.fbm2(Math.cos(a) * 1.5 + seed, Math.sin(a) * 1.5 + 9, 256, 4, perm);
      const r = R * t * (1 + 0.22 * n);
      const n2 = TX.fbm2(Math.cos(a) * t * 3 + seed * 2, Math.sin(a) * t * 3, 256, 4, perm2);
      let y = t < 1 ? H * Math.pow(1 - t * t, 0.75) * (0.75 + 0.55 * n2 + 0.25 * n) + 0.6 * (1 - t) : -(t - 1) * 14;
      if (t < 0.28) y = lerp(H * 0.86, y, smoothstep(0.12, 0.28, t));     // tepe düzlüğü (fener için)
      const x = Math.cos(a) * r, z = Math.sin(a) * r;
      pos.push(x, y, z); uv.push(x / 13, z / 13 + y / 9);
      const grass = smoothstep(H * 0.45, H * 0.8, y) * (0.6 + 0.4 * n2), wet = 1 - smoothstep(-0.5, 1.6, y);
      colr.push(lerp(lerp(1.0, 0.42, grass), 0.42, wet), lerp(lerp(1.0, 0.62, grass), 0.44, wet), lerp(lerp(1.0, 0.30, grass), 0.42, wet));
    }
    for (let j = 0; j < NR; j++) for (let i = 0; i < NA; i++) { const a = j * (NA + 1) + i, b = a + 1, c = a + NA + 1, d = c + 1; idx.push(a, c, b, b, c, d); }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(colr, 3));
    g.setIndex(idx); g.computeVertexNormals(); faceUp(g); return g;
  };
  WORLD.islands.forEach((is, i) => {
    const m = new THREE.Mesh(islandGeo(is[2], is[3], i * 3.7), M.rock); m.position.set(is[0], 0, is[1]); scene.add(m);
    U.uIsland.value[i].set(is[0], is[1], is[2] * 1.03, 0.05);
  });
  // kayalıklar (instancing)
  const rockGeo = new THREE.IcosahedronGeometry(1, 2);
  { const p = rockGeo.attributes.position, c = new Float32Array(p.count * 3), uvs = new Float32Array(p.count * 2);
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 1 + 0.35 * TX.fbm2(x * 1.3 + 4, y * 1.3 + z, 256, 3, perm); p.setXYZ(i, x * k, y * k * 0.7, z * k); c[i * 3] = c[i * 3 + 1] = c[i * 3 + 2] = 0.8; uvs[i * 2] = x * 0.6 + z * 0.3; uvs[i * 2 + 1] = y * 0.6 + z * 0.3; }
    rockGeo.setAttribute('color', new THREE.BufferAttribute(c, 3)); rockGeo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2)); rockGeo.computeVertexNormals(); }
  const NROCK = 46, rocks = new THREE.InstancedMesh(rockGeo, M.rock, NROCK);
  for (let i = 0; i < NROCK; i++) {
    const is = WORLD.islands[i % 4], a = rng() * 6.283, r = is[2] * (0.95 + rng() * 0.5), sc = 0.8 + rng() * 2.8;
    dm.position.set(is[0] + Math.cos(a) * r, -0.3 + rng() * 0.5 * sc * 0.3, is[1] + Math.sin(a) * r); dm.rotation.set(rng() * 3, rng() * 6, rng() * 3); dm.scale.set(sc, sc * (0.6 + rng() * 0.5), sc); dm.updateMatrix(); rocks.setMatrixAt(i, dm.matrix);
  }
  scene.add(rocks);

  // --- fener ---
  const lh = new THREE.Group(); const lhBase = WORLD.islands[0][3] * 0.86;
  lh.position.set(WORLD.lighthouse[0], lhBase, WORLD.lighthouse[1]); scene.add(lh);
  const prof = [[2.9, 0], [2.7, 0.4], [2.45, 1.2], [1.75, 19], [1.75, 19.6], [2.5, 19.8], [2.5, 20.1], [1.5, 20.1]].map((p) => new THREE.Vector2(p[0], p[1]));
  const tower = new THREE.Mesh(new THREE.LatheGeometry(prof, 28), M.tower); lh.add(tower);
  const gal = new THREE.Mesh(new THREE.TorusGeometry(2.45, 0.05, 6, 28), M.dark); gal.rotation.x = Math.PI / 2; gal.position.y = 21.1; lh.add(gal);
  const lant = new THREE.Mesh(new THREE.CylinderGeometry(1.35, 1.35, 2.3, 16, 1, true), M.glass); lant.position.y = 21.3; lh.add(lant);
  const roof = new THREE.Mesh(new THREE.ConeGeometry(1.6, 1.3, 16), M.dark); roof.position.y = 23.1; lh.add(roof);
  const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.5, 12, 8), M.lamp); lamp.position.y = 21.3; lh.add(lamp);
  const lampY = lhBase + 21.3;
  U.uBeam.value.set(WORLD.lighthouse[0], lampY, WORLD.lighthouse[1], 0);
  U.uLhA.value.set(WORLD.lighthouse[0], lhBase, WORLD.lighthouse[1], 2.2); U.uLhB.value.set(WORLD.lighthouse[0], lhBase + 20, WORLD.lighthouse[1], 2.2);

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
    ai.push({ x: Math.cos(a) * r, z: Math.sin(a) * r, psi: 0, tack: rng() < 0.5 ? 1 : -1, leg: 200 + rng() * 500, sp: 2.2 + rng() * 1.3, heel: 0, turn: 0, y: 0, ph: rng() * 6 });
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

  // --- uzak kıyı ve kasaba ışıkları ---
  { const NA = 150, NR = 7, pos = [], colr = [], idx = [], a0 = 285, a1 = 455;
    for (let j = 0; j <= NR; j++) for (let i = 0; i <= NA; i++) {
      const az = lerp(a0, a1, i / NA) * Math.PI / 180, d = 7200 + j * 520 + 600 * TX.fbm2(i * 0.05, 3.1, 256, 2, perm);
      const ridge = TX.fbm2(i * 0.06 + 1.7, j * 0.4, 256, 5, perm2) * 0.5 + 0.5, env = Math.sin(Math.PI * clamp(j / NR, 0, 1)) * (0.35 + 0.65 * Math.sin(Math.PI * i / NA));
      const y = j === 0 ? -8 : (90 + 950 * ridge * ridge) * env + 20 * j;
      pos.push(Math.sin(az) * d, y, -Math.cos(az) * d);
      const k = clamp(y / 800, 0, 1); colr.push(lerp(0.10, 0.30, k), lerp(0.14, 0.27, k), lerp(0.09, 0.24, k));
    }
    for (let j = 0; j < NR; j++) for (let i = 0; i < NA; i++) { const a = j * (NA + 1) + i, b = a + 1, c = a + NA + 1, d = c + 1; idx.push(a, b, c, b, d, c); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(colr, 3)); g.setIndex(idx); g.computeVertexNormals(); faceUp(g);
    const m = new THREE.Mesh(g, M.coast); m.frustumCulled = false; scene.add(m); }
  const NTOWN = 140, town = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 6, 4), glow, NTOWN); town.frustumCulled = false; scene.add(town);
  town.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(NTOWN * 3), 3);
  const townCol = [];
  for (let i = 0; i < NTOWN; i++) {
    const cl = rng() < 0.5 ? 318 : (rng() < 0.6 ? 20 : 62), az = (cl + (rng() - 0.5) * 16 * (0.3 + rng())) * Math.PI / 180, d = 7150 + rng() * 380;
    dm.position.set(Math.sin(az) * d, 4 + rng() * 70 * rng(), -Math.cos(az) * d); dm.rotation.set(0, 0, 0); dm.scale.setScalar(2.2 + rng() * 1.6); dm.updateMatrix(); town.setMatrixAt(i, dm.matrix);
    townCol.push(rng() < 0.8 ? [1.0, 0.72, 0.38] : [0.85, 0.92, 1.0]);
  }

  let beamAng = 0;
  const camV = new THREE.Vector3();
  const Wd = {
    M, moor, ai, lampPos: new THREE.Vector3(WORLD.lighthouse[0], lampY, WORLD.lighthouse[1]),
    counts: { marks: NM, rocks: NROCK, boats: NAI * 2, gulls: NGULL, town: NTOWN },
    setVisible(inst) { for (const m of [rocks, marks, markLights, aiH, aiS, gulls, town]) m.visible = inst; },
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
      // fener: dönen hüzme
      beamAng += dt * 0.62;
      U.uBeamDir.value.set(Math.cos(beamAng), -0.012, Math.sin(beamAng)).normalize();
      const lit = night > 0.02 ? 1 : 0; U.uBeam.value.w = lit;
      camV.copy(cam.position).sub(Wd.lampPos).normalize();
      const al = Math.abs(camV.dot(U.uBeamDir.value)), flash = Math.pow(al, 600);
      M.lamp.emissiveIntensity = lit ? 0.5 + 60 * flash : 0.3; M.glass.emissiveIntensity = lit ? 0.06 + 0.5 * flash : 0;
      Wd.lampGlow = lit * (1.0 + 120 * flash);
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
        for (const is of WORLD.islands) { const dx = b.x - is[0], dz = b.z - is[1], dd = Math.hypot(dx, dz); if (dd < is[2] + 60) { b.x += dx / dd * 20 * dt; b.z += dz / dd * 20 * dt; } }
        let rel = wdir - b.psi; rel = Math.atan2(Math.sin(rel), Math.cos(rel));
        const side = rel >= 0 ? 1 : -1;                       // rüzgâr sancaktan: iskeleye yatar
        b.heel += (-side * 0.2 * clamp(wind.speed / 6, 0.3, 1.5) * (turning ? 0.3 : 1) - b.heel) * Math.min(1, dt * 1.5);
        b.y = waves.height(b.x, b.z, t);
        dm.position.set(b.x, b.y, b.z); dm.rotation.set(Math.sin(t * 0.9 + b.ph) * 0.03, -b.psi, -b.heel, 'YXZ'); dm.scale.set(1, 1, 1); dm.updateMatrix(); aiH.setMatrixAt(i, dm.matrix);
        dm.scale.set(side, 1, 1); dm.updateMatrix(); aiS.setMatrixAt(i, dm.matrix);
      }
      dm.scale.set(1, 1, 1); dm.rotation.order = 'XYZ';
      aiH.instanceMatrix.needsUpdate = true; aiS.instanceMatrix.needsUpdate = true;
      // martılar
      for (let i = 0; i < NGULL; i++) {
        const g = gull[i];
        const hx = g.home === 0 ? WORLD.lighthouse[0] : boat.x + (g.home === 1 ? 20 : -40), hz = g.home === 0 ? WORLD.lighthouse[1] : boat.z + (g.home === 1 ? -30 : 25);
        g.cx += (hx - g.cx) * Math.min(1, dt * 0.25); g.cz += (hz - g.cz) * Math.min(1, dt * 0.25);
        g.a += g.w * dt;
        const x = g.cx + Math.cos(g.a) * g.r, z = g.cz + Math.sin(g.a) * g.r * 0.8, y = g.h + (g.home === 0 ? 14 : 0) + Math.sin(t * 0.4 + i) * 2.5;
        dm.position.set(x, y, z); dm.rotation.set(0, -g.a - (g.w > 0 ? Math.PI : 0), (g.w > 0 ? -0.3 : 0.3)); dm.scale.setScalar(1.05); dm.updateMatrix(); gulls.setMatrixAt(i, dm.matrix);
      }
      gulls.instanceMatrix.needsUpdate = true; dm.rotation.set(0, 0, 0); dm.scale.setScalar(1);
      // kasaba ışıkları
      const tk = smoothstep(0.05, 0.6, night) * 0.8;
      for (let i = 0; i < NTOWN; i++) { const c = townCol[i], f = tk * (0.75 + 0.25 * Math.sin(t * 2.3 + i * 12.9)); town.instanceColor.setXYZ(i, c[0] * f, c[1] * f, c[2] * f); }
      town.instanceColor.needsUpdate = true; town.visible = tk > 0.01;
    },
  };
  return Wd;
}
