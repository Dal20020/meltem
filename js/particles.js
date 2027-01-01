// Parçacık sistemi: pruva serpintisi, dalga tepesi püskürtüsü, yağmur, gece yakamoz kıvılcımları.
// Benzetim işlemcide, çizim tek bir instanced çağrıda yapılır.
import { THREE, U, pick, mulberry32 } from './lib.js';
import { TON_GLSL } from './post.js';

const MAX = 3400;
// Parçacıklar zamansal biriktirmeden SONRA, tam çıkış çözünürlüğünde doğrudan ekrana çizilir: hızlı ve ince oldukları için
// (yağmur çizgisi, serpinti damlası) biriktirme onları silerdi. Derinlik sınaması sahnenin derinlik dokusuyla elle yapılır,
// pozlama ve film eğrisi son geçiştekiyle aynıdır.
const VERT = /* glsl */`
attribute vec3 aPos; attribute vec3 aVel; attribute vec4 aData; attribute vec3 aCol;
uniform vec3 uKeyDir;
varying vec2 vUv; varying vec4 vCol; varying float vKind, vArka; varying vec2 vFog;
void main() {
  vec4 mv = viewMatrix * vec4(aPos, 1.0);
  vec3 vv = (viewMatrix * vec4(aVel, 0.0)).xyz;
  float sp = length(vv.xy);
  vec2 dir = sp > 1e-4 ? vv.xy / sp : vec2(0.0, 1.0);
  float size = aData.x, stretch = 1.0 + aData.y * sp;
  mv.xy += position.x * vec2(-dir.y, dir.x) * size + position.y * dir * size * stretch;
  gl_Position = projectionMatrix * mv;
  float vd = length(mv.xyz);
  // merceğe çok yakın damla/pus ekranı kaplamasın: yaklaştıkça söner
  vUv = position.xy * 0.5 + 0.5;
  // atlas gözü: türün ondalığı (0 damla, 1 öbek, 2 su parmağı, 3 pus). Öbek ve pus rastgele döndürülür.
  float goz = floor(fract(aData.w) * 10.0 + 0.5); if (goz > 0.5) { if (goz < 1.5 || goz > 2.5) { float a = fract(aPos.x * 0.0 + float(gl_InstanceID) * 0.618034) * 6.2832, c = cos(a), s = sin(a); vec2 q = vUv - 0.5; vUv = clamp(vec2(q.x * c - q.y * s, q.x * s + q.y * c) + 0.5, 0.0, 1.0); } }
  vUv = (clamp(vUv, 0.01, 0.99) + vec2(mod(goz, 2.0), 1.0 - floor(goz / 2.0))) * 0.5;
  vArka = pow(max(dot(normalize(aPos - cameraPosition), uKeyDir), 0.0), 5.0);      // güneşe karşı serpinti ışır
  vCol = vec4(aCol, aData.z * smoothstep(0.35, aData.w > 1.5 ? 1.2 : 3.0, vd)); vKind = aData.w; vFog = vec2(vd, aPos.y);
}`;
const FRAG = /* glsl */`
uniform sampler2D uSprite, uDepth; uniform vec3 uKeyColor, uSkyAmb; uniform vec2 uOutSize; uniform float uExposure; uniform vec4 uFog;
varying vec2 vUv; varying vec4 vCol; varying float vKind, vArka; varying vec2 vFog;
${TON_GLSL}
void main() {
  float a = texture(uSprite, vUv).a * vCol.a;
  if (a < 0.004) discard;
  if (gl_FragCoord.z > texture(uDepth, gl_FragCoord.xy / uOutSize).r + 2e-6) discard;      // sahnenin arkasında kalan damla
  // yağmur damlası ışığı öne doğru saçar: arka plandan biraz daha parlak, ince bir çizgi
  vec3 light = vKind > 0.5 && vKind < 1.5 ? vec3(1.0) : (uKeyColor * (0.17 + 0.95 * vArka) + uSkyAmb * 0.85) * (vKind > 1.5 ? 1.9 : 1.0);
  vec3 c = vCol.rgb * light;
  float tr = exp(-(uFog.x + uFog.z * exp(-max(vFog.y, 0.0) / max(uFog.w, 0.5))) * vFog.x);
  c = mix(uSkyAmb * 1.05 + uKeyColor * 0.03, c, tr);
  c = goruntu(ton(c));
  gl_FragColor = vec4(c, a);
}`;

export function createParticles(sprite) {
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  const pos = new Float32Array(MAX * 3), vel = new Float32Array(MAX * 3), dat = new Float32Array(MAX * 4), col = new Float32Array(MAX * 3);
  const life = new Float32Array(MAX), life0 = new Float32Array(MAX), grav = new Float32Array(MAX), drag = new Float32Array(MAX), size0 = new Float32Array(MAX), alpha0 = new Float32Array(MAX);
  const A = (arr, n) => { const a = new THREE.InstancedBufferAttribute(arr, n); a.setUsage(THREE.DynamicDrawUsage); return a; };
  const aPos = A(pos, 3), aVel = A(vel, 3), aDat = A(dat, 4), aCol = A(col, 3);
  g.setAttribute('aPos', aPos); g.setAttribute('aVel', aVel); g.setAttribute('aData', aDat); g.setAttribute('aCol', aCol);
  const mat = new THREE.ShaderMaterial({
    uniforms: { uSprite: { value: sprite }, uDepth: { value: null }, uOutSize: { value: new THREE.Vector2(1, 1) }, ...pick('uKeyColor', 'uKeyDir', 'uSkyAmb', 'uExposure', 'uFog') },
    vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false, depthTest: false, side: THREE.DoubleSide,      // dörtgenler hız yönüne göre çevrildiği için iki yüz de çizilir
  });
  const mesh = new THREE.Mesh(g, mat); mesh.frustumCulled = false;
  const scene = new THREE.Scene(); scene.add(mesh);
  const rng = mulberry32(31337);
  let n = 0, sprayAcc = 0, bioAcc = 0, mistAcc = 0, gemAcc = 0;
  const rainN = 1000, RB = 8; let rainOn = 0;          // yağmur: kameranın çevresindeki 16 m'lik kutuda çizgiler

  // kind: 0 aydınlatılan damla, 1 kendinden ışıyan
  function emit(x, y, z, vx, vy, vz, size, lifeS, r, gc, b, alpha, stretch, kind, gr, dr) {
    if (n >= MAX) return;
    const i = n++;
    pos[i * 3] = x; pos[i * 3 + 1] = y; pos[i * 3 + 2] = z; vel[i * 3] = vx; vel[i * 3 + 1] = vy; vel[i * 3 + 2] = vz;
    dat[i * 4] = size; dat[i * 4 + 1] = stretch; dat[i * 4 + 2] = alpha; dat[i * 4 + 3] = kind;
    col[i * 3] = r; col[i * 3 + 1] = gc; col[i * 3 + 2] = b;
    life[i] = life0[i] = lifeS; grav[i] = gr; drag[i] = dr; size0[i] = size; alpha0[i] = alpha;
  }
  function kill(i) {
    const j = --n; if (i === j) return;
    for (let k = 0; k < 3; k++) { pos[i * 3 + k] = pos[j * 3 + k]; vel[i * 3 + k] = vel[j * 3 + k]; col[i * 3 + k] = col[j * 3 + k]; }
    for (let k = 0; k < 4; k++) dat[i * 4 + k] = dat[j * 4 + k];
    life[i] = life[j]; life0[i] = life0[j]; grav[i] = grav[j]; drag[i] = drag[j]; size0[i] = size0[j]; alpha0[i] = alpha0[j];
  }

  return {
    mesh, scene, material: mat, get count() { return n; },
    // görüntü başlangıcı (dx, dz) kadar kaydı
    shift(dx, dz) { for (let i = 0; i < n; i++) { pos[i * 3] -= dx; pos[i * 3 + 2] -= dz; } },
    // s: tekne durumu, wv: rüzgâr hız vektörü (m/s), waves: yükseklik için
    update(dt, t, s, wv, waves, cam, night, rain) {
      const fx = Math.sin(s.psi), fz = -Math.cos(s.psi), rx = Math.cos(s.psi), rz = Math.sin(s.psi);
      // Pruva serpintisi: baş suya gömülürken iki yana ince bir su perdesi fırlar. Miktarı ve hızı, fizikteki dilim hesabından gelen
      // batma hızıyla (s.basHiz) artar; düz suda yalnız hızla ince bir serpinti kalkar. Perde parmaklara, damlalara ve pusa ayrılır.
      const K = s.K || 1, rK = Math.sqrt(K), sp = Math.abs(s.u) / rK, bat = Math.max(0, (s.basHiz || 0) - 0.35), vur = Math.min(1.5, s.slam);      // 7,6 m'lik tekneye indirgenmiş hızlar
      const guc = Math.min(3, bat * (0.55 + 0.28 * sp) + vur * 0.8); sprayAcc += dt * (Math.max(0, sp - 1.9) * 16 + guc * guc * 210) * Math.min(2, rK);
      while (sprayAcc > 1 && n < MAX - 260) {
        sprayAcc -= 1; const sd = rng() < 0.5 ? 1 : -1, k = rng() * rng(), a = 2.9 - k * 2.6, w = 0.10 + 0.55 * k, px = s.x + (fx * a + rx * sd * w) * K, pz = s.z + (fz * a + rz * sd * w) * K, y = waves.height(px, pz, t) + 0.03;
        const g = 0.35 + guc * (0.55 + 0.45 * rng()), out = (0.45 + 0.75 * rng()) * (0.9 + 1.25 * g) * sd * rK, up = (0.5 + rng() * 1.7 * g + 0.10 * sp) * rK, ile = sp * (0.35 + 0.30 * rng()) * rK, q = rng();
        const vx = rx * out + fx * ile, vz = rz * out + fz * ile;
        if (q < 0.55) emit(px, y, pz, vx, up, vz, (0.07 + 0.13 * rng()) * (0.7 + 0.45 * g), 0.5 + 0.7 * rng(), 1, 1, 1, 0.50 + 0.35 * rng(), 0.05, 0.1, 9.8, 1.1);           // damla öbeği
        else if (q < 0.63) emit(px, y, pz, vx * 0.9, up * 1.05, vz * 0.9, (0.08 + 0.12 * rng()) * (0.7 + 0.45 * g), 0.30 + 0.4 * rng(), 1, 1, 1, 0.30 + 0.25 * rng(), 0.035, 0.2, 9.8, 0.7);      // su parmağı
        else if (q < 0.88) emit(px, y, pz, vx * 1.15, up * 1.2, vz * 1.15, 0.012 + 0.026 * rng(), 0.6 + 0.9 * rng(), 1, 1, 1, 0.8, 0.05, 0, 9.8, 0.5);      // tek damla
        else emit(px, y + 0.1, pz, vx * 0.6, up * 0.7, vz * 0.6, 0.20 + 0.40 * rng(), 0.8 + 1.1 * rng(), 1, 1, 1, 0.05 + 0.10 * Math.min(1, guc), 0.02, 0.3, 2.4, 2.6);      // pus: rüzgâr alıp götürür
      }
      sprayAcc = Math.min(sprayAcc, 60);
      // küpeşteyi aşan su: baş güverteye yıkılır, rüzgârla ve hızla kıça savrulur
      gemAcc += dt * Math.min(1, (s.guverte || 0) * 5) * 420; while (gemAcc > 1 && n < MAX - 200) {
        gemAcc -= 1; const a = 2.2 + 1.2 * rng(), w = (rng() - 0.5) * 1.1, px = s.x + (fx * a + rx * w) * K, pz = s.z + (fz * a + rz * w) * K, v = 0.6 + rng() * 1.6;
        emit(px, s.y + (0.95 + 0.25 * rng()) * K, pz, -fx * v + rx * w * 2 + wv.x * 0.15, 0.8 + 1.8 * rng(), -fz * v + rz * w * 2 + wv.z * 0.15, 0.10 + 0.22 * rng(), 0.5 + 0.8 * rng(), 1, 1, 1, 0.55, 0.05, rng() < 0.6 ? 0.1 : 0.2, 9.8, 1.2);
      }
      gemAcc = Math.min(gemAcc, 60);
      // dalga tepesi püskürtüsü (sert rüzgârda)
      const windKn = Math.hypot(wv.x, wv.z) / 0.5144;
      mistAcc += dt * Math.max(0, windKn - 17) * 5;
      while (mistAcc > 1 && n < MAX - 100) {
        mistAcc -= 1;
        const a = rng() * 6.283, r = 6 + rng() * 60, x = cam.position.x + Math.cos(a) * r, z = cam.position.z + Math.sin(a) * r, y = waves.height(x, z, t);
        if (y > waves.hs * 0.22) for (let k = 0; k < 5; k++) emit(x + rng() * 1.5, y + 0.05, z + rng() * 1.5, wv.x * 0.6 + rng() - 0.5, 0.5 + rng() * 1.5, wv.z * 0.6 + rng() - 0.5, 0.14 + rng() * 0.34, 0.7 + rng() * 0.9, 1, 1, 1, 0.10 + rng() * 0.12, 0.05, rng() < 0.6 ? 0.3 : 0.1, 4, 1.8);
      }
      // yakamoz: gece pruva dalgası ve dümen suyunda kıvılcımlar
      bioAcc += dt * night * Math.max(0, sp - 0.6) * 22;
      while (bioAcc > 1 && n < MAX - 50) {
        bioAcc -= 1;
        const aft = rng() < 0.45, k = (aft ? -(3.4 + rng() * 5) : 2.6 - rng() * 5.5) * K, sd = (rng() - 0.5) * (aft ? 1.6 : 2.6) * K;
        const x = s.x + fx * k + rx * sd, z = s.z + fz * k + rz * sd;
        emit(x, waves.height(x, z, t) + 0.03, z, (rng() - 0.5) * 0.3, 0, (rng() - 0.5) * 0.3, 0.012 + rng() * 0.022, 0.5 + rng() * 1.1, 0.012, 0.150, 0.125, 0.8, 0, 1, 0, 0);      // yakamoz: sönük, mavi yeşil
      }
      // yağmur: kameranın çevresindeki kutuda sürekli çizgiler
      rainOn += (rain - rainOn) * Math.min(1, dt * 0.5);
      const wantRain = Math.round(rainN * rainOn);
      let rc = 0;
      for (let i = 0; i < n; i++) if (dat[i * 4 + 3] > 1.5) rc++;
      for (let k = rc; k < wantRain && n < MAX; k++) {
        emit(cam.position.x + (rng() - 0.5) * 2 * RB, 0.1 + rng() * (cam.position.y + 8), cam.position.z + (rng() - 0.5) * 2 * RB, wv.x * 0.8, -8.5 - rng() * 2.5, wv.z * 0.8, 0.005 + rng() * 0.003, 9, 0.86, 0.9, 1.0, 0.36 + rng() * 0.26, 1.6, 2, 0, 0);
      }
      // benzetim
      for (let i = 0; i < n; i++) {
        const o = i * 3, kind = dat[i * 4 + 3];
        life[i] -= dt;
        if (kind > 1.5) {
          pos[o] += vel[o] * dt; pos[o + 1] += vel[o + 1] * dt; pos[o + 2] += vel[o + 2] * dt;
          // kutu kamerayla birlikte gider: yandan çıkan damla karşı yüzden girer (rüzgâr sürüklese de yoğunluk eşit kalır),
          // suya değen tepeden yeniden düşer
          const dx = pos[o] - cam.position.x, dz = pos[o + 2] - cam.position.z;
          if (dx > RB) pos[o] -= 2 * RB; else if (dx < -RB) pos[o] += 2 * RB;
          if (dz > RB) pos[o + 2] -= 2 * RB; else if (dz < -RB) pos[o + 2] += 2 * RB;
          if (pos[o + 1] < 0) {
            if (rc > wantRain) { rc--; kill(i); i--; continue; }
            pos[o] = cam.position.x + (rng() - 0.5) * 2 * RB; pos[o + 1] = cam.position.y + 8 + rng() * 1.5; pos[o + 2] = cam.position.z + (rng() - 0.5) * 2 * RB;
            vel[o] = wv.x * 0.8; vel[o + 2] = wv.z * 0.8;
          }
          continue;
        }
        if (life[i] <= 0 || (kind < 0.5 && pos[o + 1] < -0.3)) { kill(i); i--; continue; }
        const d = drag[i] * dt;
        vel[o] += (wv.x - vel[o]) * d; vel[o + 2] += (wv.z - vel[o + 2]) * d; vel[o + 1] -= grav[i] * dt + vel[o + 1] * d * 0.3;
        pos[o] += vel[o] * dt; pos[o + 1] += vel[o + 1] * dt; pos[o + 2] += vel[o + 2] * dt;
        const f = life[i] / life0[i];
        dat[i * 4 + 2] = alpha0[i] * Math.min(1, f * 2.5) * (kind > 0.5 ? (0.5 + 0.5 * Math.sin(t * 20 + i)) : 1);
        dat[i * 4] = size0[i] * (kind > 0.5 ? 1 : 1 + (1 - f) * 1.1);
      }
      g.instanceCount = n;
      aPos.needsUpdate = aVel.needsUpdate = aDat.needsUpdate = aCol.needsUpdate = true;
    },
    // dışarıdan patlama (ör. kavança, dalga çarpması)
    // Kayaya çarpan dalga: su kenarındaki noktalarda yüzey hızla yükselirken kaya önünde su yukarı fırlar. guc: çarpma hızı (m/s)
    kayaSerpinti(p, y, guc, wv) {
      const m = Math.min(26, Math.round(4 + guc * 7)); if (n > MAX - 200) return; const g = Math.min(2.6, guc);
      for (let k = 0; k < m; k++) {
        const w = (rng() - 0.5) * 3.2, px = p.x - p.nz * w + p.nx * (0.2 + rng() * 0.7), pz = p.z + p.nx * w + p.nz * (0.2 + rng() * 0.7), up = (1.2 + 2.6 * rng() * rng()) * (0.55 + 0.75 * g), d = (rng() - 0.25) * 1.5 * g, q = rng();
        if (q < 0.62) emit(px, y, pz, p.nx * d + wv.x * 0.12, up, p.nz * d + wv.z * 0.12, (0.16 + 0.34 * rng()) * (0.6 + 0.3 * g), 0.6 + 0.7 * rng(), 1, 1, 1, 0.42 + 0.30 * rng(), 0.05, rng() < 0.6 ? 0.1 : 0.2, 9.8, 1.0);
        else if (q < 0.86) emit(px, y, pz, p.nx * d * 1.5 + wv.x * 0.10, up * 1.25, p.nz * d * 1.5 + wv.z * 0.10, 0.02 + 0.04 * rng(), 0.7 + 0.9 * rng(), 1, 1, 1, 0.8, 0.05, 0, 9.8, 0.5);
        else emit(px, y + 0.3, pz, wv.x * 0.35, up * 0.7, wv.z * 0.35, 0.5 + 0.8 * rng(), 1.0 + 1.2 * rng(), 1, 1, 1, 0.06 + 0.06 * g, 0.02, 0.3, 2.2, 2.2);
      }
    },
    // suyu yarıp çıkan ya da dalan gövde (yunus): yanlara açılan ince su perdesi, iri damlalar, üstünde kısa süren buğu. g: 0..1, cik: çıkış
    yarilma(x, y, z, vx, vz, g, cik) {
      if (n > MAX - 200) return; const v = Math.hypot(vx, vz) || 1, ux = vx / v, uz = vz / v, m = Math.round((cik ? 9 : 22) * (0.45 + g));
      for (let k = 0; k < m; k++) {
        const yn = rng() < 0.5 ? 1 : -1, q = rng(), b = (rng() - 0.5) * 0.9, px = x + ux * b - uz * yn * 0.16, pz = z + uz * b + ux * yn * 0.16, up = (0.5 + 1.9 * rng() * rng()) * (0.55 + 0.95 * g), d = (0.25 + 0.9 * rng()) * (0.5 + 0.8 * g) * yn;
        if (q < 0.55) emit(px, y, pz, -uz * d + vx * 0.35, up, ux * d + vz * 0.35, (0.07 + 0.16 * rng()) * (0.7 + 0.6 * g), 0.35 + 0.45 * rng(), 1, 1, 1, 0.42, 0.05, 0.1, 9.8, 1.2);
        else if (q < 0.85) emit(px, y, pz, -uz * d * 1.3 + vx * 0.30, up * 1.2, ux * d * 1.3 + vz * 0.30, 0.006 + 0.012 * rng(), 0.5 + 0.5 * rng(), 1, 1, 1, 0.8, 0.05, 0, 9.8, 0.4);
        else emit(px, y + 0.1, pz, vx * 0.25, up * 0.5, vz * 0.25, 0.28 + 0.34 * rng(), 0.5 + 0.5 * rng(), 1, 1, 1, 0.07 + 0.07 * g, 0.02, 0.3, 2.0, 2.4);
      }
    },
    // soluk: başın arkasından eğik fışkıran buğu
    soluk(x, y, z, vx, vz) { for (let k = 0; k < 9; k++) emit(x, y + 0.05, z, vx * 0.75 + (rng() - 0.5) * 0.5, 0.7 + rng() * 1.1, vz * 0.75 + (rng() - 0.5) * 0.5, 0.05 + 0.10 * rng(), 0.3 + 0.4 * rng(), 1, 1, 1, 0.13, 0.04, 0.3, 3.0, 2.6); },
    burst(x, y, z, count, power) { for (let k = 0; k < count; k++) emit(x, y, z, (rng() - 0.5) * power, rng() * power, (rng() - 0.5) * power, 0.06 + rng() * 0.16, 0.5 + rng() * 0.6, 1, 1, 1, 0.55, 0.05, rng() < 0.6 ? 0.1 : 0.2, 9.8, 0.8); },
  };
}
