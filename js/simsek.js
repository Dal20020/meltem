// Şimşek. Gök gürültülü havada 10-45 saniyede bir çakar: üçte ikisi bulutun içinde (gök bir yerinden aydınlanır), üçte biri denize iner.
// Işık tek parıltı değildir: aynı yoldan art arda iki dört boşalma geçer, her biri yirmide bir saniyede söner. Gürültü ışıktan sonra gelir:
// ses saniyede 343 metre gider, üç kilometredeki şimşeğin sesi dokuz saniyede varır. Uzaktaki boğuk, yakındaki çatırtılıdır (js/audio.js).
import { THREE, U, clamp } from './lib.js';
export function createSimsek(G, scene) {
  const MAX = 90, P = new Float32Array(MAX * 4 * 3), K = new Float32Array(MAX * 4), g = new THREE.BufferGeometry(), I = []; for (let i = 0; i < MAX; i++) I.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3);
  g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('aK', new THREE.BufferAttribute(K, 1)); g.setIndex(I); const mat = new THREE.ShaderMaterial({ uniforms: { uI: { value: 0 } }, vertexShader: 'attribute float aK; varying float vK; void main() { vK = aK; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: 'uniform float uI; varying float vK; void main() { gl_FragColor = vec4(vec3(0.80, 0.86, 1.0) * uI * vK, 0.0); }', blending: THREE.AdditiveBlending, premultipliedAlpha: true, depthWrite: false, transparent: true, side: THREE.DoubleSide });
  const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.visible = false; m.renderOrder = 900; scene.add(m);
  const rnd = (a, b) => a + Math.random() * (b - a), V = { t: 6, sn: 9, vurus: [], guc: 0, x: 0, z: -1, y: 0.3, inen: false };
  // kırık çizgi: tepeden denize, her adımda rastgele sapar; birkaç kısa yan dal
  function ciz(cam, az, d) {
    const H = rnd(900, 1500), sx = Math.sin(az), sz = -Math.cos(az), rx = Math.cos(az), rz = Math.sin(az), bx = cam.position.x + sx * d, bz = cam.position.z + sz * d; let n = 0;
    const parca = (a, b, w, par) => { if (n >= MAX) return; const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1, ox = -dy / l * w, oy = dx / l * w, o = n++ * 12, kose = [[a[0] + ox, a[1] + oy], [a[0] - ox, a[1] - oy], [b[0] - ox, b[1] - oy], [b[0] + ox, b[1] + oy]]; for (let k = 0; k < 4; k++) { P[o + k * 3] = bx + rx * kose[k][0]; P[o + k * 3 + 1] = kose[k][1]; P[o + k * 3 + 2] = bz + rz * kose[k][0]; K[o / 3 + k] = par * clamp((H - kose[k][1]) / (H * 0.16), 0, 1); } };
    const kol = (x, y, son, w, dal) => { let a = [x, y], e = rnd(-0.25, 0.25); const ad = dal ? 34 : 14; for (let i = 0; i < ad && a[1] > son; i++) { e = clamp(e * 0.6 + rnd(-0.75, 0.75), -1.3, 1.3); const s = H / 34 * rnd(0.7, 1.3), b = [a[0] + e * s, a[1] - s]; if (b[1] < son) b[1] = son; parca(a, b, w * (dal ? 1 : 1 - i / ad * 0.4), dal ? 1 : 0.10 * (1 - i / ad * 0.8)); if (dal && Math.random() < 0.16 && i > 3) kol(b[0], b[1], Math.max(0, b[1] - H * rnd(0.12, 0.35)), w * 0.62, false); a = b; } };
    kol(rnd(-150, 150), H, 0, Math.max(1.6, d * 0.00085), true); for (let i = n * 12; i < P.length; i++) P[i] = 0; g.attributes.position.needsUpdate = true;
  }
  function cak(cam, d0, sap) {
    const E = cam.matrixWorld.elements, bak = Math.atan2(-E[8], E[10]), az = sap !== undefined ? bak + sap : Math.random() < 0.6 ? bak + rnd(-0.6, 0.6) : rnd(0, 6.283),      // çoğu bakılan yanda
      d = d0 || rnd(1.3, 9); V.inen = Math.random() < 0.36 && d > 1.8; V.sn = 0; V.vurus.length = 0; let t = 0; const k = 2 + (Math.random() * 3 | 0); for (let i = 0; i < k; i++) { V.vurus.push([t, i ? rnd(0.35, 0.9) : 1]); t += rnd(0.05, 0.16); }
    V.guc = clamp(2.4 / d, 0.28, 1.5); const y = V.inen ? 0.16 : rnd(0.22, 0.6), l = Math.hypot(1, y); V.x = Math.sin(az) / l; V.z = -Math.cos(az) / l; V.y = y / l; if (V.inen) ciz(cam, az, d * 1000);
    if (G.audio && G.audio.gok) G.audio.gok(d, Math.sin(az - bak));
  }
  return { V, m, cak, adim(dt, cam, rain, durdu) {
    const S = U.uSimsek.value; if (rain > 0.75 && !durdu) { V.t -= dt; if (V.t <= 0) { V.t = rnd(10, 45); cak(cam); } } else V.t = Math.max(V.t, 4);
    V.sn += dt; let f = 0; for (const [t, a] of V.vurus) if (V.sn >= t) f += a * Math.exp(-(V.sn - t) / 0.055); if (V.sn > 1.2) { V.vurus.length = 0; f = 0; }
    const A = U.uSkyAmb.value, ort = (A.x + A.y + A.z) / 3; S.set(V.x, V.y, V.z, f * V.guc * ort * 2.6); m.visible = V.inen && f > 0.02; U.uCak.value = clamp(f * 4, 0, 0.9); mat.uniforms.uI.value = f * ort * 260;
    if (f > 0.01) { const k = 1 + 2.4 * f * V.guc; A.set(A.x * k, A.y * k * 1.03, A.z * k * 1.10); }
  } };
}
