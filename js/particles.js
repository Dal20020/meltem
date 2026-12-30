// Parçacık sistemi: pruva serpintisi, dalga tepesi püskürtüsü, yağmur, gece yakamoz kıvılcımları.
// Benzetim işlemcide, çizim tek bir instanced çağrıda yapılır.
import { THREE, U, pick, mulberry32 } from './lib.js';

const MAX = 2000;
// Parçacıklar zamansal biriktirmeden SONRA, tam çıkış çözünürlüğünde doğrudan ekrana çizilir: hızlı ve ince oldukları için
// (yağmur çizgisi, serpinti damlası) biriktirme onları silerdi. Derinlik sınaması sahnenin derinlik dokusuyla elle yapılır,
// pozlama ve film eğrisi son geçiştekiyle aynıdır.
const VERT = /* glsl */`
attribute vec3 aPos; attribute vec3 aVel; attribute vec4 aData; attribute vec3 aCol;
varying vec2 vUv; varying vec4 vCol; varying float vKind; varying vec2 vFog;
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
  vUv = position.xy * 0.5 + 0.5; vCol = vec4(aCol, aData.z * smoothstep(0.35, aData.w > 1.5 ? 1.2 : 3.0, vd)); vKind = aData.w; vFog = vec2(vd, aPos.y);
}`;
const FRAG = /* glsl */`
uniform sampler2D uSprite, uDepth; uniform vec3 uKeyColor, uSkyAmb; uniform vec2 uOutSize; uniform float uExposure; uniform vec4 uFog;
varying vec2 vUv; varying vec4 vCol; varying float vKind; varying vec2 vFog;
vec3 fit(vec3 v) { vec3 a = v * (v + 0.0245786) - 0.000090537; vec3 b = v * (0.983729 * v + 0.4329510) + 0.238081; return a / b; }
void main() {
  float a = texture(uSprite, vUv).a * vCol.a;
  if (a < 0.004) discard;
  if (gl_FragCoord.z > texture(uDepth, gl_FragCoord.xy / uOutSize).r + 2e-6) discard;      // sahnenin arkasında kalan damla
  // yağmur damlası ışığı öne doğru saçar: arka plandan biraz daha parlak, ince bir çizgi
  vec3 light = vKind > 0.5 && vKind < 1.5 ? vec3(1.0) : (uKeyColor * 0.20 + uSkyAmb * 0.95) * (vKind > 1.5 ? 1.9 : 1.0);
  vec3 c = vCol.rgb * light;
  float tr = exp(-(uFog.x + uFog.z * exp(-max(vFog.y, 0.0) / max(uFog.w, 0.5))) * vFog.x);
  c = mix(uSkyAmb * 1.05 + uKeyColor * 0.03, c, tr);
  c *= uExposure / 0.6;
  c = mat3(0.59719, 0.07600, 0.02840, 0.35458, 0.90834, 0.13383, 0.04823, 0.01566, 0.83777) * c;
  c = fit(c);
  c = clamp(mat3(1.60475, -0.10208, -0.00327, -0.53108, 1.10813, -0.07276, -0.07367, -0.00605, 1.07602) * c, 0.0, 1.0);
  c = mix(c * 12.92, 1.055 * pow(c, vec3(0.41666)) - 0.055, step(0.0031308, c));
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
    uniforms: { uSprite: { value: sprite }, uDepth: { value: null }, uOutSize: { value: new THREE.Vector2(1, 1) }, ...pick('uKeyColor', 'uSkyAmb', 'uExposure', 'uFog') },
    vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false, depthTest: false, side: THREE.DoubleSide,      // dörtgenler hız yönüne göre çevrildiği için iki yüz de çizilir
  });
  const mesh = new THREE.Mesh(g, mat); mesh.frustumCulled = false;
  const scene = new THREE.Scene(); scene.add(mesh);
  const rng = mulberry32(31337);
  let n = 0, sprayAcc = 0, bioAcc = 0, mistAcc = 0;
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
      // pruva serpintisi: hızla ve pruvanın suya vuruşuyla artar
      const K = s.K || 1, sp = Math.abs(s.u) / Math.sqrt(K), slam = Math.min(1.5, s.slam);      // sp: 7,6 m'lik tekneye indirgenmiş hız
      sprayAcc += dt * (Math.max(0, sp - 1.6) * 26 + slam * slam * 420) * K;
      const bx = s.x + fx * 3.25 * K, bz = s.z + fz * 3.25 * K;
      while (sprayAcc > 1 && n < MAX - 200) {
        sprayAcc -= 1;
        const sd = rng() < 0.5 ? 1 : -1, k = rng();
        const out = (0.8 + rng() * 1.8) * (0.5 + 0.3 * sp) * sd * Math.sqrt(K), upv = (0.8 + rng() * (1.4 + 2.2 * slam) + sp * 0.25) * Math.sqrt(K);
        emit(bx + (rx * sd * 0.25 - fx * k * 1.2) * K, s.y + 0.05 + rng() * 0.15, bz + (rz * sd * 0.25 - fz * k * 1.2) * K,
          rx * out + fx * sp * 0.55, upv, rz * out + fz * sp * 0.55, 0.035 + rng() * 0.09, 0.55 + rng() * 0.8, 1, 1, 1, 0.5 + rng() * 0.4, 0.06, 0, 9.8, 0.9);
      }
      sprayAcc = Math.min(sprayAcc, 40);
      // dalga tepesi püskürtüsü (sert rüzgârda)
      const windKn = Math.hypot(wv.x, wv.z) / 0.5144;
      mistAcc += dt * Math.max(0, windKn - 17) * 5;
      while (mistAcc > 1 && n < MAX - 100) {
        mistAcc -= 1;
        const a = rng() * 6.283, r = 6 + rng() * 60, x = cam.position.x + Math.cos(a) * r, z = cam.position.z + Math.sin(a) * r, y = waves.height(x, z, t);
        if (y > waves.hs * 0.22) for (let k = 0; k < 5; k++) emit(x + rng() * 1.5, y + 0.05, z + rng() * 1.5, wv.x * 0.6 + rng() - 0.5, 0.5 + rng() * 1.5, wv.z * 0.6 + rng() - 0.5, 0.07 + rng() * 0.16, 0.7 + rng() * 0.9, 1, 1, 1, 0.16 + rng() * 0.16, 0.05, 0, 5, 1.6);
      }
      // yakamoz: gece pruva dalgası ve dümen suyunda kıvılcımlar
      bioAcc += dt * night * Math.max(0, sp - 0.6) * 22;
      while (bioAcc > 1 && n < MAX - 50) {
        bioAcc -= 1;
        const aft = rng() < 0.45, k = (aft ? -(3.4 + rng() * 5) : 2.6 - rng() * 5.5) * K, sd = (rng() - 0.5) * (aft ? 1.6 : 2.6) * K;
        const x = s.x + fx * k + rx * sd, z = s.z + fz * k + rz * sd;
        emit(x, waves.height(x, z, t) + 0.03, z, (rng() - 0.5) * 0.3, 0, (rng() - 0.5) * 0.3, 0.02 + rng() * 0.035, 0.8 + rng() * 1.6, 0.25, 2.6, 2.2, 0.9, 0, 1, 0, 0);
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
    burst(x, y, z, count, power) { for (let k = 0; k < count; k++) emit(x, y, z, (rng() - 0.5) * power, rng() * power, (rng() - 0.5) * power, 0.05 + rng() * 0.1, 0.5 + rng() * 0.6, 1, 1, 1, 0.6, 0.05, 0, 9.8, 0.8); },
  };
}
