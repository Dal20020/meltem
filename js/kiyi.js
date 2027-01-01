// Kıyı kayaları: su kenarına ve sığlığa dökülmüş bloklar. Biçimleri Blender'da kesilmiş beş ayrı kayadır (assets/kaya.json); yerleri girintili
// kıyı çizgisinden, boyları kıyının dikliğinden gelir (yar dibinde iri bloklar, kumsalda az). Renkleri bulundukları yerin kayasıdır:
// kireçtaşı, volkanik, marn, filiş. Kumsala ve rıhtıma taş konmaz. Tekne yol aldıkça liste birkaç kareye yayılarak yenilenir.
import { THREE, pick } from './lib.js';
import { OCC_SHADOW, CLOUD_SHADOW } from './prims.js';
import { LAND_GLSL } from './relief.js';
import { mendirekUz } from './mendirek.js';

const R = 700, MAXI = 2600;

const VERT = /* glsl */`
precision highp sampler2DArray;
attribute vec3 aN; attribute vec4 iA, iB;            // iA: x, z, boy, dönüş; iB: basıklık, eğiklik, gömülme, tohum
uniform sampler2D uGeoTex, uGeoNrm, uGeoKaya, uNoiseTex; uniform vec4 uGeoUV; uniform vec3 uKeyDir; uniform vec2 uCloudWind; uniform float uTime, uCloud, uCloudK;
varying vec3 vW, vN; varying float vUp; flat varying vec4 vK; flat varying vec2 vS;
${LAND_GLSL}
${CLOUD_SHADOW}
void main() {
  vec2 b = modelMatrix[3].xz + iA.xy; vec4 G = land(b, 0); float S = iA.z, c = cos(iA.w), s = sin(iA.w), ct = cos(iB.y), st = sin(iB.y);
  mat3 M = mat3(c, 0.0, -s, 0.0, 1.0, 0.0, s, 0.0, c) * mat3(1.0, 0.0, 0.0, 0.0, ct, st, 0.0, -st, ct);
  vec3 l = M * (position * vec3(1.0, iB.x, 0.8 + 0.3 * iB.w)) * S; vN = normalize(M * (aN / vec3(1.0, iB.x, 0.8 + 0.3 * iB.w)));
  float gy = max(G.x, -1.5); vW = vec3(b.x, gy - iB.z * S * iB.x, b.y) + l; vUp = (vW.y - gy) / S;
  float dist = length(cameraPosition.xz - b), f = 1.0 - smoothstep(${(R * 0.72).toFixed(1)}, ${(R * 0.94).toFixed(1)}, dist + S * -60.0);
  if (f <= 0.0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; } vW.y -= (1.0 - f) * S;
  vec4 k = smoothstep(0.30, 0.70, texture(uGeoKaya, b * uGeoUV.z + uGeoUV.xy)); vK = k;
  float sh = 0.0; if (uKeyDir.y > 0.0) { sh = cloudShadow(vW); float t = 3.0; vec3 P = vec3(b.x, gy + S * 0.6, b.y); for (int i = 0; i < 6; i++) { vec3 q = P + uKeyDir * t; sh = min(sh, clamp((q.y - land(q.xz, i < 2 ? 0 : 1).x) / (0.3 + t * 0.06) + 0.7, 0.0, 1.0)); t *= 1.9; } }
  vS = vec2(sh, iB.w); gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.0);
}`;
const FRAG = /* glsl */`
precision highp sampler2DArray;
uniform sampler2DArray uZemA, uZemN; uniform sampler2D uNoiseTex; uniform vec3 uKeyDir, uKeyColor, uSkyAmb; uniform float uTexOn;
varying vec3 vW, vN; varying float vUp; flat varying vec4 vK; flat varying vec2 vS;
const float PI = 3.14159265;
${OCC_SHADOW}
void main() {
  vec3 N = normalize(vN), an = abs(N); vec4 a; vec4 n; vec3 pr; float ly = vK.x + vK.y + vK.w > 0.5 ? 6.0 : 0.0, sc = 0.33 + 0.12 * vS.y; vec3 o = vec3(vS.y * 7.0, vS.y * 3.0, vS.y * 5.0);
  if (an.y > max(an.x, an.z)) { vec2 u = vW.xz * sc + o.xy; a = texture(uZemA, vec3(u, ly)); n = texture(uZemN, vec3(u, ly)); pr = vec3(n.x * 2.0 - 1.0, 0.0, n.y * 2.0 - 1.0); }
  else if (an.x > an.z) { vec2 u = vec2(vW.z, -vW.y) * sc + o.yz; a = texture(uZemA, vec3(u, ly)); n = texture(uZemN, vec3(u, ly)); pr = vec3(0.0, -(n.y * 2.0 - 1.0), n.x * 2.0 - 1.0); }
  else { vec2 u = vec2(vW.x, -vW.y) * sc + o.xz; a = texture(uZemA, vec3(u, ly)); n = texture(uZemN, vec3(u, ly)); pr = vec3(n.x * 2.0 - 1.0, -(n.y * 2.0 - 1.0), 0.0); }
  vec4 nz = texture(uNoiseTex, vW.xz * 0.064); float kir = clamp(1.0 - vK.x - vK.y - vK.z - vK.w, 0.0, 1.0);
  vec3 alb = a.rgb * (0.86 + 0.30 * fract(vS.y * 5.7)) * (kir * vec3(1.05, 1.02, 0.96) + vK.x * mix(vec3(0.56, 0.51, 0.475), vec3(0.72, 0.44, 0.30), step(0.62, fract(vS.y * 9.1))) + vK.y * vec3(1.45, 1.38, 1.22) + vK.z * vec3(0.72, 0.69, 0.58) + vK.w * mix(vec3(0.24, 0.22, 0.205), vec3(0.50, 0.26, 0.18), step(0.7, fract(vS.y * 9.1))));
  if (uTexOn < 0.5) alb = vec3(0.35);
  N = normalize(N + pr * 0.75);
  float hs = vW.y + (nz.g - 0.5) * 0.6, blk = 1.0 - smoothstep(0.55, 1.35, hs), wet = 1.0 - smoothstep(0.10, 0.38, hs);
  alb = mix(alb, dot(alb, vec3(0.333)) * vec3(1.26, 1.20, 1.08), smoothstep(0.9, 1.8, hs) * (1.0 - smoothstep(3.0, 6.0, hs)) * 0.6); alb *= mix(vec3(1.0), vec3(0.30, 0.285, 0.25), blk); alb = mix(alb, vec3(0.045, 0.047, 0.026), wet * 0.7);
  float ndl = max(dot(N, uKeyDir), 0.0), sh = vS.x; if (ndl > 0.0 && sh > 0.0) sh *= occShadow(vW + N * 0.6 + vec3(0.0, 0.8, 0.0), uKeyDir);
  float ao = mix(0.42, 1.0, smoothstep(-0.05, 0.55, vUp)) * mix(1.0, n.z, 0.7);
  vec3 E = uKeyColor * ndl * sh + uSkyAmb * PI * (0.52 + 0.40 * N.y) * ao + (uKeyColor * max(uKeyDir.y, 0.0) * 0.30 + uSkyAmb * PI * 0.25) * (0.5 - 0.42 * N.y) * ao * vec3(1.0, 0.92, 0.80);
  vec3 col = alb * E * 0.3183; if (wet > 0.01) { vec3 V = normalize(cameraPosition - vW); col += (uKeyColor * sh * ndl * pow(max(dot(N, normalize(V + uKeyDir)), 0.0), 50.0) * 0.6 + uSkyAmb * 0.05) * wet; }
  gl_FragColor = vec4(col, 0.0);
}`;

function hash2(ix, iz, k) { let h = Math.imul(ix, 374761393) + Math.imul(iz, 668265263) + Math.imul(k, 1442695041); h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16; return (h >>> 0) / 4294967296; }

export function createShore(geo, scene, shapes) {
  const mat = new THREE.ShaderMaterial({ uniforms: pick('uGeoTex', 'uGeoNrm', 'uGeoKaya', 'uGeoUV', 'uRelTex', 'uRelO', 'uZemA', 'uZemN', 'uNoiseTex', 'uKeyDir', 'uKeyColor', 'uSkyAmb', 'uCloudWind', 'uTime', 'uCloud', 'uCloudK', 'uTexOn', 'uOccTex', 'uOccUV'), vertexShader: VERT, fragmentShader: FRAG });
  const group = new THREE.Group(); scene.add(group); const NS = shapes.length, L = [];
  for (const sh of shapes) {
    const bin = atob(sh.d), q = new Int8Array(bin.length); for (let i = 0; i < q.length; i++) q[i] = (bin.charCodeAt(i) << 24) >> 24; const ib = new THREE.InterleavedBuffer(q, 6), g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', new THREE.InterleavedBufferAttribute(ib, 3, 0, true)); g.setAttribute('aN', new THREE.InterleavedBufferAttribute(ib, 3, 3, true));
    const A = new THREE.InstancedBufferAttribute(new Float32Array(MAXI * 4), 4), B = new THREE.InstancedBufferAttribute(new Float32Array(MAXI * 4), 4); A.setUsage(THREE.DynamicDrawUsage); B.setUsage(THREE.DynamicDrawUsage); g.setAttribute('iA', A); g.setAttribute('iB', B); g.instanceCount = 0;
    const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.renderOrder = 405; group.add(m); L.push({ m, A, B, n: 0, a: new Float32Array(MAXI * 4), b: new Float32Array(MAXI * 4) });
  }
  let cx = 1e12, cz = 1e12, ox = 0, oz = 0, job = null, total = 0; const o = [0, 0, 0, 0], cell = geo.cell, SUB = 22, st = cell / SUB;
  function start(x, z) {
    cx = x; cz = z; const q = [], i0 = Math.floor((x - R - geo.x0) / cell), i1 = Math.floor((x + R - geo.x0) / cell), j0 = Math.floor((z - R - geo.z0) / cell), j1 = Math.floor((z + R - geo.z0) / cell);
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const X = geo.x0 + (i + 0.5) * cell, Z = geo.z0 + (j + 0.5) * cell; if (Math.hypot(X - x, Z - z) < R + 40 && geo.tehlike(X, Z) < 105 && (geo.sd(X, Z) > -105 || Math.hypot(X - x, Z - z) < 430)) q.push([i, j]); }
    for (const l of L) l.n = 0; job = { q, k: 0, ox: Math.round(x / 64) * 64, oz: Math.round(z / 64) * 64 };
  }
  const kt = [0, 0, 0, 0];
  // yamaçta toprağın içinden çıkan kaya blokları (kıyıdan uzakta): çıplak ve dik yerde çok, ormanda az
  function inland(i, j) {
    for (let b = 0; b < 11; b++) for (let a = 0; a < 11; a++) {
      const gx = i * 11 + a, gz = j * 11 + b, u = hash2(gx, gz, 221); if (u > 0.5) continue; const x = geo.x0 + (gx + hash2(gx, gz, 222)) * cell / 11, z = geo.z0 + (gz + hash2(gx, gz, 223)) * cell / 11, sd = geo.sd(x, z); if (sd > -12 || geo.urban(x, z) > 0.05) continue;
      const sl = Math.hypot(geo.base(x + 14, z) - geo.base(x - 14, z), geo.base(x, z + 14) - geo.base(x, z - 14)) / 28, cl = hash2(Math.floor(x / 29), Math.floor(z / 29), 224), cl2 = hash2(Math.floor(x / 11), Math.floor(z / 11), 225); geo.kaya(x, z, kt);
      const p = (0.05 + 0.55 * Math.min(1, sl * 1.8)) * (0.15 + 0.95 * cl * cl + 0.5 * cl2 * cl2) * (1 - 0.65 * geo.veg(x, z)) * (1 - 0.8 * kt[1]) * (1 + 0.5 * kt[0] + 1.6 * kt[3]); if (u > p) continue;
      const S = 0.30 + (0.7 + 1.3 * sl + 1.6 * kt[3]) * Math.pow(hash2(gx, gz, 226), 2.4), k = L[Math.floor(hash2(gx, gz, 227) * 0.999 * NS)]; if (k.n >= MAXI) continue; const n = k.n++ * 4;
      k.a[n] = x - job.ox; k.a[n + 1] = z - job.oz; k.a[n + 2] = S; k.a[n + 3] = hash2(gx, gz, 228) * 6.2832; k.b[n] = 0.45 + 0.45 * hash2(gx, gz, 229); k.b[n + 1] = (hash2(gx, gz, 230) - 0.5) * 0.6; k.b[n + 2] = 0.10 + 0.40 * hash2(gx, gz, 231); k.b[n + 3] = hash2(gx, gz, 232);
    }
  }
  // taş dökme: birbirine yaslanmış iri bloklar, su altından duvarın dibine kadar aralıksız
  function tasDok(x, z, sd, gx, gz) { if (sd > 2.6 || sd < -5.4) return; const S = 0.95 + 0.75 * hash2(gx, gz, 241), k = L[Math.floor(hash2(gx, gz, 242) * 0.999 * NS)]; if (k.n >= MAXI) return; const n = k.n++ * 4; k.a[n] = x - job.ox; k.a[n + 1] = z - job.oz; k.a[n + 2] = S; k.a[n + 3] = hash2(gx, gz, 243) * 6.2832; k.b[n] = 0.62 + 0.38 * hash2(gx, gz, 244); k.b[n + 1] = (hash2(gx, gz, 245) - 0.5) * 1.1; k.b[n + 2] = 0.12 + 0.22 * hash2(gx, gz, 246); k.b[n + 3] = hash2(gx, gz, 247); }
  function scan(i, j) {
    if (geo.sd(geo.x0 + (i + 0.5) * cell, geo.z0 + (j + 0.5) * cell) < -30) inland(i, j);
    if (geo.sd(geo.x0 + (i + 0.5) * cell, geo.z0 + (j + 0.5) * cell) < -105) return;
    const duvarda = mendirekUz(geo.x0 + (i + 0.5) * cell, geo.z0 + (j + 0.5) * cell, 120) < 60;
    for (let b = 0; b < SUB; b++) for (let a = 0; a < SUB; a++) {
      const gx = i * SUB + a, gz = j * SUB + b, u = hash2(gx, gz, 201); if (u > 0.60 && !duvarda) continue; const x = geo.x0 + (gx + hash2(gx, gz, 202)) * st, z = geo.z0 + (gz + hash2(gx, gz, 203)) * st; geo.relief.kiyi(x, z, o); const sd = o[0]; if (sd > 11 || sd < -9 || o[2] > 0.10 || (u > 0.60 && !o[3])) continue; if (o[3]) { tasDok(x, z, sd, gx, gz); continue; }
      const kum = 1 - o[1], cl = hash2(Math.floor(x / 23), Math.floor(z / 23), 204), w = sd > 0 ? Math.exp(-sd / (2.2 + 3 * o[1])) : Math.exp(sd / (2.0 + 2.6 * o[1])), p = w * (0.10 + 0.62 * o[1]) * (0.35 + 1.1 * cl) * (1 - 0.55 * kum); if (u > p) continue;
      const g = hash2(gx, gz, 205), big = Math.pow(g, 2.6), S = (0.35 + (1.0 + 2.3 * o[1]) * big) * (sd > 4 ? 0.8 + sd * 0.05 : 1), k = L[Math.floor(hash2(gx, gz, 206) * 0.999 * NS)]; if (k.n >= MAXI) continue; const n = k.n++ * 4;
      k.a[n] = x - job.ox; k.a[n + 1] = z - job.oz; k.a[n + 2] = S; k.a[n + 3] = hash2(gx, gz, 207) * 6.2832; k.b[n] = 0.55 + 0.45 * hash2(gx, gz, 208); k.b[n + 1] = (hash2(gx, gz, 209) - 0.5) * 0.7; k.b[n + 2] = sd > 1 ? -0.10 + 0.25 * hash2(gx, gz, 210) : 0.05 + 0.40 * hash2(gx, gz, 210); k.b[n + 3] = hash2(gx, gz, 211);
    }
  }
  return {
    group, get count() { return total; }, get tris() { return L.reduce((s, l) => s + l.n * l.m.geometry.attributes.position.count / 3, 0); }, setVisible(v) { group.visible = v; },
    update(camera, org, now) {
      const x = camera.position.x + org.x, z = camera.position.z + org.z; if (!job && Math.hypot(x - cx, z - cz) > 110) start(x, z);
      if (job) { const t0 = performance.now(); while (job.k < job.q.length && (now || performance.now() - t0 < 2)) { const q = job.q[job.k++]; scan(q[0], q[1]); }
        if (job.k >= job.q.length) { total = 0; for (const l of L) { l.A.array.set(l.a.subarray(0, l.n * 4)); l.B.array.set(l.b.subarray(0, l.n * 4)); for (const t of [l.A, l.B]) { t.clearUpdateRanges(); t.addUpdateRange(0, l.n * 4); t.needsUpdate = true; } l.m.geometry.instanceCount = l.n; total += l.n; } ox = job.ox; oz = job.oz; job = null; } }
      group.position.set(ox - org.x, 0, oz - org.z); group.updateMatrixWorld();
    },
    cold: (camera, org) => Math.hypot(camera.position.x + org.x - cx, camera.position.z + org.z - cz) > 600,
  };
}
