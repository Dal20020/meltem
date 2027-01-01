// Ekibin gölge haritası: güneşten bakan küçük bir derinlik görüntüsü yalnız insanları çizer. Şapkanın siperi yüze, kol gövdeye, insan güverteye ve
// yanındakine keskin gölge düşürür (yelken, gövde ve donanımın gölgesi ışın izlemeyle ve güverte yükseklik haritasıyla ayrıca bulunur).
import { THREE, U, uni } from './lib.js';

const N = 1024;
export function golgeKur() { if (U.uEGt) return; const t = new THREE.DepthTexture(N, N, THREE.UnsignedIntType); t.compareFunction = THREE.LessEqualCompare; t.minFilter = t.magFilter = THREE.LinearFilter; uni('uEGt', t); uni('uEGm', new THREE.Matrix4()); uni('uEGon', 0); }
export const EKIP_GLSL = /* glsl */`
uniform highp sampler2DShadow uEGt; uniform mat4 uEGm; uniform float uEGon;
float ekipGolge(vec3 p, vec3 n) {
  vec3 q = (uEGm * vec4(p + n * 0.012, 1.0)).xyz; if (q.x < 0.0 || q.y < 0.0 || q.x > 1.0 || q.y > 1.0 || q.z > 1.0) return 1.0;
  float s = 0.0, a = (rtNoise(gl_FragCoord.xy + 7.3) + fract(uFrame * 0.61803399)) * 6.2831853;
  for (int i = 0; i < 6; i++) { float r = sqrt((float(i) + 0.5) / 6.0) * 1.7, b = a + float(i) * 2.399963; s += texture(uEGt, vec3(q.xy + vec2(cos(b), sin(b)) * r / 1024.0, q.z - 0.0006)); }
  return s / 6.0;
}`;
export function createGolge(renderer) {
  golgeKur(); const rt = new THREE.WebGLRenderTarget(N, N, { depthTexture: U.uEGt.value, depthBuffer: true, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, generateMipmaps: false }), cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.5, 16), S = new THREE.Scene(), B = new THREE.Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1), c = new THREE.Vector3(), p = new THREE.Vector3(), eski = new THREE.Color();
  S.matrixWorldAutoUpdate = false; S.overrideMaterial = new THREE.MeshBasicMaterial({ colorWrite: false, side: THREE.DoubleSide });
  return {
    // ekip: mürettebat; L: ışığın geldiği yön
    ciz(ekip, L) {
      let n = 0; c.set(0, 0, 0); if (ekip && ekip.acik && ekip.grup.visible) for (let i = 0; i < ekip.n; i++) { const A = U.uKisiA.value[i]; if (A.w < 0.01) continue; c.x += A.x; c.y += A.y; c.z += A.z; n++; } if (!n || L.y < 0.03) { U.uEGon.value = 0; return; } c.multiplyScalar(1 / n); let R = 0; for (let i = 0; i < ekip.n; i++) { const A = U.uKisiA.value[i]; if (A.w >= 0.01) R = Math.max(R, p.set(A.x, A.y, A.z).distanceTo(c)); } R = Math.min(R + 1.25, 7);
      cam.left = cam.bottom = -R; cam.right = cam.top = R; cam.near = 0.5; cam.far = 2 * R + 8; cam.position.copy(c).addScaledVector(L, R + 4); cam.up.set(0, 1, 0); if (L.y > 0.98) cam.up.set(0, 0, 1); cam.lookAt(c); cam.updateMatrixWorld(true); cam.updateProjectionMatrix(); U.uEGm.value.copy(B).multiply(cam.projectionMatrix).multiply(cam.matrixWorldInverse);
      S.children[0] = ekip.grup; const eRT = renderer.getRenderTarget(), oto = renderer.autoClear, al = renderer.getClearAlpha(); renderer.getClearColor(eski); renderer.setRenderTarget(rt); renderer.autoClear = true; renderer.render(S, cam); renderer.setRenderTarget(eRT); renderer.autoClear = oto; renderer.setClearColor(eski, al); U.uEGon.value = 1;
    },
  };
}
