// Fenerler ve denizden tanınan yapılar (tapınaklar, saat kulesi, değirmenler, şapeller).
// Yerler ve fener ışık karakterleri veriden gelir (js/geodata.js: fenerler, nirengiler). Yapılar kutu ve silindirlerden kurulur (js/prims.js).
// Fener ışığı: gece yanar, karakterine göre çakar (grup, periyot); çok uzaktan nokta olarak görünür, arazinin arkasında kalınca görünmez.
// Çakma süresi ve gruptaki aralık kaynakta yoktur: tipik değerler kullanılır (çakma 0,5 s, grup içi aralık en çok 2,4 s).
// Kırmızı/beyaz sektörlü fenerler sektör sınırları bilinmediği için her yönden beyaz gösterilir.
import { THREE, U, pick, clamp, smoothstep, DEG } from './lib.js';
import { boxGeometry, cylGeometry, makePrims, primMaterial } from './prims.js';

const NM = 1852;
const COL = {
  'taş': [0.50, 0.45, 0.36], 'beyaz': [0.80, 0.79, 0.76], 'mermer': [0.74, 0.71, 0.64], 'koyu': [0.12, 0.12, 0.12],
  'yeşil': [0.07, 0.24, 0.14], 'kırmızı': [0.42, 0.06, 0.05], 'kiremit': [0.42, 0.20, 0.12], 'mavi': [0.08, 0.20, 0.46], 'arduvaz': [0.22, 0.26, 0.30],
};
const LIGHT_RGB = { W: [1.0, 0.92, 0.74], G: [0.25, 1.0, 0.55], R: [1.0, 0.16, 0.10] };

const SPR_VERT = /* glsl */`
attribute vec4 iCol;         // renk, şiddet
uniform float uPx;           // ekran yüksekliği (piksel) / (2 tan(fov/2))
varying vec4 vCol;
void main() {
  vec3 w = position + modelMatrix[3].xyz;
  vec3 toCam = cameraPosition - w; float d = length(toCam);
  w += toCam / d * min(3.0, d * 0.5);                 // fener camının önüne al
  vec4 mv = viewMatrix * vec4(w, 1.0);
  gl_Position = projectionMatrix * mv;
  // yakında lamba büyüklüğünde, uzakta en az birkaç piksellik nokta
  gl_PointSize = iCol.a > 0.0 ? clamp(1.6 * uPx / max(-mv.z, 1.0), 3.0, 40.0) : 0.0;
  vCol = iCol;
}`;
const SPR_FRAG = /* glsl */`
varying vec4 vCol;
void main() {
  vec2 q = gl_PointCoord * 2.0 - 1.0; float r2 = dot(q, q);
  if (r2 > 1.0 || vCol.a <= 0.0) discard;
  float core = exp(-r2 * 5.0);
  gl_FragColor = vec4(vCol.rgb * vCol.a * core, 0.0);
}`;

function hash1(n) { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); }

export function createLandmarks(geo, scene) {
  const mat = primMaterial();
  const B = [], C = [];
  // parça ekleyiciler: (x, z) mutlak; y taban yüksekliği
  const box = (x, y, z, sx, sy, sz, yaw, wall, flag = 2, hip = 0, roof = COL.kiremit) => B.push([x, y, z, sx, sy, sz, hip, wall, yaw, roof, 1 + hash1(B.length) * 90, flag]);
  const cyl = (x, y, z, d, h, wall, flag = 2, cap = 0, roof = COL.koyu) => C.push([x, y, z, d, h, d, cap, wall, 0, roof, 1 + hash1(C.length + 500) * 90, flag]);
  const ground = (x, z) => geo.height(x, z);
  // (x, z) çevresinde, zemini hedef yüksekliğe en yakın karayı bul
  function seat(x, z, target, R) {
    let best = [x, z], bc = 1e9;
    for (let dz = -R; dz <= R; dz += 15) for (let dx = -R; dx <= R; dx += 15) {
      const px = x + dx, pz = z + dz; if (geo.sd(px, pz) > -22) continue;
      const c = Math.abs(geo.height(px, pz) - target) + 0.03 * Math.hypot(dx, dz);
      if (c < bc) { bc = c; best = [px, pz]; }
    }
    return best;
  }

  // ---- fenerler ----
  const lamps = [];
  for (const L of geo.lights) {
    const tgt = Math.max(2, L.odak - L.boy), p = seat(L.x, L.z, tgt, L.sinif === 'liman' ? 0 : clamp(tgt * 5, 150, 700)); L.x = p[0]; L.z = p[1];      // yüksekteki fener burnun gerisindeki tepededir
    const g = ground(L.x, L.z) - 0.6, wide = L.boy < 7 ? 1.15 : clamp(L.boy * 0.32, 2.2, 4.4), hT = L.boy - 2.3, parts = L.krenk.split('-');
    const wall = COL[parts[0]], flag = parts[0] === 'taş' ? 3 : 2, band = parts[1] ? COL[parts[1]] : null;
    if (L.kule === 'kafes') {      // çelik kafes kule: dört ayak, üç kuşak, güneş paneli
      const w2 = 1.05; for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) box(L.x + i * w2, g, L.z + j * w2, 0.13, hT + 0.6, 0.13, 0, wall, 2);
      for (let k = 0; k < 4; k++) { const y = g + 0.7 + k * (hT - 0.4) / 3; for (const [i, j, a, b] of [[0, -1, 2.1, 0.09], [0, 1, 2.1, 0.09], [-1, 0, 0.09, 2.1], [1, 0, 0.09, 2.1]]) box(L.x + i * w2, y, L.z + j * w2, a, 0.09, b, 0, wall, 2); }
      box(L.x, g - 0.5, L.z, 3.4, 0.9, 3.4, 0, [0.52, 0.5, 0.46], 2); box(L.x + 0.9, g + hT * 0.55, L.z + 1.2, 1.2, 0.9, 0.08, 0, [0.03, 0.04, 0.08], 2);
    } else if (L.kule === 'kare') box(L.x, g, L.z, wide, hT + 0.6, wide, 0.4, wall, flag);
    else if (band) { cyl(L.x, g, L.z, wide, hT * 0.42 + 0.6, wall, flag); cyl(L.x, g + hT * 0.42 + 0.6, L.z, wide, hT * 0.2, band, 2); cyl(L.x, g + hT * 0.62 + 0.6, L.z, wide, hT * 0.38, wall, flag); }
    else cyl(L.x, g, L.z, wide, hT + 0.6, wall, flag);
    if (L.kule !== 'kafes') cyl(L.x, g + hT + 0.6, L.z, wide * 1.38, 0.3, COL.koyu, 2);                                            // gezinti balkonu
    cyl(L.x, g + hT + 0.9, L.z, wide * 0.66, 1.6, COL.koyu, 5, -wide * 0.36, COL[L.kubbe] || COL.beyaz);   // fener odası (cam) ve kubbe
    if (L.ev) { const a = hash1(L.x) * 6.28, ex = L.x + Math.sin(a) * 7.5, ez = L.z + Math.cos(a) * 7.5; box(ex, Math.min(g, ground(ex, ez) - 0.8), ez, 11, 4.6 + Math.max(0, g - ground(ex, ez) + 0.8), 7, a, wall, flag === 3 ? 3 : 0, 1.3); }
    const range = L.menzil ? L.menzil * NM : L.sinif === 'liman' ? 6 * NM : Math.min(24, 2.08 * (Math.sqrt(L.odak) + Math.sqrt(2.5))) * NM;       // coğrafi görünürlük (göz 2,5 m)
    lamps.push({ L, x: L.x, y: g + hT + 1.7, z: L.z, rgb: LIGHT_RGB[L.renk] || LIGHT_RGB.W, range, phase: hash1(L.x + L.z) * L.per, power: L.sinif === 'liman' ? 0.35 : 1 });
    L.y = g + hT + 1.7;
  }

  // ---- tapınaklar, sütun, kuleler, değirmenler, şapeller ----
  const temple = (M) => {
    const a = M.yon * DEG, ux = Math.sin(a), uz = -Math.cos(a), vx = -uz, vz = ux;       // u: uzun eksen, v: kısa eksen
    const g = ground(M.x, M.z), d = M.H / 5.6, mar = COL.mermer, yaw = Math.atan2(ux, uz) + Math.PI / 2;
    const P = (s, t) => [M.x + ux * s + vx * t, M.z + uz * s + vz * t];
    let lowest = g; for (const [s, t] of [[-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, 0.5]]) { const q = P(s * M.L, t * M.W); lowest = Math.min(lowest, ground(q[0], q[1])); }
    box(M.x, lowest - 1.0, M.z, M.L + 3.2, g - lowest + 1.9, M.W + 3.2, yaw, [mar[0] * 0.8, mar[1] * 0.8, mar[2] * 0.78], 3);          // taban (krepis)
    const top = g + 0.9, stand = (side, k, n) => { const f = k / (n - 1); return side === 0 ? f < M.ayakta * 1.25 : side === 1 ? f > 1 - M.ayakta * 0.85 : side === 2 ? M.ayakta > 0.45 : M.ayakta > 0.75; };
    const col = (s, t) => { const q = P(s, t); cyl(q[0], top, q[1], d, M.H, mar, 4); box(q[0], top + M.H, q[1], d * 1.3, d * 0.3, d * 1.3, yaw, mar, 2); };
    const beam = (s0, t0, s1, t1) => { const q = P((s0 + s1) / 2, (t0 + t1) / 2), len = Math.hypot(s1 - s0, t1 - t0) + d * 1.3, along = Math.abs(s1 - s0) > Math.abs(t1 - t0); box(q[0], top + M.H + d * 0.3, q[1], along ? len : d * 1.15, M.H * 0.2, along ? d * 1.15 : len, yaw, mar, 3); };
    const hl = M.L / 2, hw = M.W / 2;
    for (let side = 0; side < 2; side++) { const t = side ? hw : -hw; let prev = null; for (let k = 0; k < M.nl; k++) { const s = -hl + k * M.L / (M.nl - 1); if (stand(side, k, M.nl)) { col(s, t); if (prev !== null) beam(prev, t, s, t); prev = s; } else prev = null; } }
    for (let side = 2; side < 4; side++) { const s = side === 2 ? hl : -hl; let prev = null; for (let k = 1; k < M.nw - 1; k++) { const t = -hw + k * M.W / (M.nw - 1); if (stand(side, k, M.nw)) { col(s, t); if (prev !== null) beam(s, prev, s, t); prev = t; } else prev = null; } }
    if (M.ayakta > 0.85) box(M.x, top, M.z, M.L * 0.66, M.H * 0.85, M.W * 0.5, yaw, mar, 3);             // iç yapı (sella) duvarları
  };
  for (const M of geo.marks) {
    if (M.tur === 'saat kulesi' || M.tur === 'çan kulesi' || M.tur === 'değirmen') continue;      // bunlar artık kasaba planındadır (js/anit.js)
    const g = ground(M.x, M.z);
    if (M.tur === 'tapınak') temple(M);
    else if (M.tur === 'sütun') { box(M.x, g - 0.8, M.z, 6, 1.6, 5, 0.3, [0.5, 0.47, 0.4], 3); cyl(M.x, g + 0.8, M.z, 1.3, M.H, COL.mermer, 4); }
    else if (M.tur === 'saat kulesi') { box(M.x, g - 1, M.z, 3.4, M.H + 1, 3.4, 0.5, COL.beyaz, 2, 1.8, COL.arduvaz); box(M.x, g - 1, M.z, 5.2, 2.6, 5.2, 0.5, [0.55, 0.5, 0.42], 3); }
    else if (M.tur === 'çan kulesi') {
      const sx = geo.sd(M.x + 30, M.z) - geo.sd(M.x - 30, M.z), sz = geo.sd(M.x, M.z + 30) - geo.sd(M.x, M.z - 30), a = Math.atan2(sx, sz), mar = [0.78, 0.76, 0.71];
      box(M.x, g - 1, M.z, 46, 8.6, 11, a, COL.beyaz, 0, 2.0);                                             // manastırın rıhtım cephesi
      box(M.x, g - 1, M.z, 4.4, 12, 4.4, a, mar, 3); box(M.x, g + 11, M.z, 3.5, 4.5, 3.5, a, mar, 3); cyl(M.x, g + 15.5, M.z, 3.0, 2.6, mar, 2, -1.5, mar);
    } else if (M.tur === 'değirmen') {
      for (let k = 0; k < (M.adet || 1); k++) { const x = M.x + k * 34 - 12, z = M.z + (k % 2) * 16, gg = ground(x, z); if (geo.sd(x, z) < -15) cyl(x, gg - 0.8, z, 6.4, 7.2, [0.56, 0.53, 0.47], 3, 2.6, [0.20, 0.17, 0.14]); }
    } else if (M.tur === 'şapel') {
      const yw = M.yaw === undefined ? 0.2 : M.yaw, cx = Math.cos(yw), cz = -Math.sin(yw);
      box(M.x, g - 0.8, M.z, 9, 4.6, 5.4, yw, COL.beyaz, 2, 0); cyl(M.x, g + 3.8, M.z, 3.4, 1.1, COL.beyaz, 2, -1.7, M.beyaz ? COL.beyaz : COL.mavi); box(M.x + 4.6 * cx, g - 0.8, M.z + 4.6 * cz, 1.0, 6.4, 2.2, yw, COL.beyaz, 2, 0);
      if (M.beyaz) { box(M.x - 4.9 * cx, g - 0.8, M.z - 4.9 * cz, 2.6, 3.7, 3.2, yw, COL.beyaz, 2, 0.8, COL.beyaz); box(M.x + 5.12 * cx, g + 0.0, M.z + 5.12 * cz, 0.10, 2.2, 1.1, yw, [0.10, 0.20, 0.36], 2); }
    }
  }

  const boxes = makePrims(boxGeometry(), Math.max(1, B.length), mat), cyls = makePrims(cylGeometry(14), Math.max(1, C.length), mat);
  const fill = (set, list) => { const arr = set.arrays(Math.max(1, list.length)); list.forEach((r, i) => set.write(arr, i, ...r)); set.upload(arr, list.length); scene.add(set.mesh); };
  fill(boxes, B); fill(cyls, C);

  // ---- fener ışıkları: nokta ----
  const NL = lamps.length, sg = new THREE.BufferGeometry(), sp = new Float32Array(NL * 3), scol = new Float32Array(NL * 4);
  lamps.forEach((l, i) => { sp[i * 3] = l.x; sp[i * 3 + 1] = l.y; sp[i * 3 + 2] = l.z; });
  sg.setAttribute('position', new THREE.BufferAttribute(sp, 3));
  const aCol = new THREE.BufferAttribute(scol, 4); aCol.setUsage(THREE.DynamicDrawUsage); sg.setAttribute('iCol', aCol);
  const uPx = { value: 800 };
  const sprites = new THREE.Points(sg, new THREE.ShaderMaterial({ uniforms: { uPx }, vertexShader: SPR_VERT, fragmentShader: SPR_FRAG, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
  sprites.frustumCulled = false; sprites.renderOrder = 900; scene.add(sprites);

  // çakma: 0..1. Grup çakmalarında çakmalar eşit aralıklı, ardından uzun karanlık.
  const flash = (L, t) => {
    const ph = t % L.per;
    if (L.uzun) return ph < L.uzun ? 1 : 0;
    const gap = Math.min(2.4, L.per / (L.grup + 1.2)), dur = 0.5;
    for (let k = 0; k < L.grup; k++) { const q = ph - k * gap; if (q >= 0 && q < dur) return Math.pow(Math.sin(Math.PI * q / dur), 2); }
    return 0;
  };
  let beamAng = 0;
  return {
    lamps, counts: { boxes: B.length, cyls: C.length, lights: NL },
    setVisible(v) { boxes.mesh.visible = cyls.mesh.visible = v; },
    // t: benzetim zamanı; cam: kamera; org: görüntü başlangıcı; night: 0..1; haze: sis yoğunluğu (1/m); h: ekran yüksekliği
    update(t, dt, cam, org, night, haze, h) {
      boxes.mesh.position.set(-org.x, 0, -org.z); cyls.mesh.position.copy(boxes.mesh.position); sprites.position.copy(boxes.mesh.position);
      uPx.value = h / (2 * Math.tan(cam.fov * DEG / 2));
      const on = smoothstep(0.25, 0.6, night); let near = null, nd = 1e12;
      for (let i = 0; i < NL; i++) {
        const l = lamps[i], dx = l.x - org.x - cam.position.x, dy = l.y - cam.position.y, dz = l.z - org.z - cam.position.z, d = Math.hypot(dx, dy, dz);
        const f = on > 0 ? flash(l.L, t + l.phase) : 0;
        // parlaklık: yakında lamba, uzakta nokta; menzil sonunda söner; pus ışığı zayıflatır
        const vis = f * on * l.power * Math.exp(-haze * d * 1.2) * (1 - smoothstep(l.range * 0.85, l.range, d));
        const k = vis * (5 + 45 * Math.min(1, 400 / Math.max(d, 1)));
        scol[i * 4] = l.rgb[0]; scol[i * 4 + 1] = l.rgb[1]; scol[i * 4 + 2] = l.rgb[2]; scol[i * 4 + 3] = k;
        l.lit = f * on;
        if (l.power === 1 && l.L.grup === 1 && !l.L.uzun && d < nd) { nd = d; near = l; }
      }
      aCol.needsUpdate = true;
      // en yakın tek çakmalı ana fenerin dönen hüzmesi (pusta görünür): hüzme kameraya dönükken çakar
      if (near && on > 0 && nd < 9000 && U.uBeam) {
        const brg = Math.atan2(cam.position.z - (near.z - org.z), cam.position.x - (near.x - org.x)), ph = ((t + near.phase) % near.L.per) / near.L.per;
        beamAng = brg + (ph - 0.25 / near.L.per) * Math.PI;          // iki kollu hüzme: yarım turda bir çakma
        U.uBeam.value.set(near.x - org.x, near.y, near.z - org.z, 1); U.uBeamDir.value.set(Math.cos(beamAng), -0.01, Math.sin(beamAng)).normalize();
      } else if (U.uBeam) U.uBeam.value.w = 0;
    },
  };
}
