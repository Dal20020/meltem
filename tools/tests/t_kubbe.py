# Bulut denetimi (oyun açılmadan): t_kubbe.py ETİKET '[[ad, {sunEl, sunAz, turb, cloud, dark}, bakış azimutu, yüksekliği, açı], ...]'
import sys, json, os, time
sys.path.insert(0, __import__('os').path.dirname(__import__('os').path.abspath(__file__)))
import shot
from playwright.sync_api import sync_playwright
from PIL import Image
port = shot.serve(); out = sys.argv[1]; C = json.loads(sys.argv[2]); W, H = int(os.environ.get('EN', 600)), int(os.environ.get('BOY', 600)); TUR = int(os.environ.get('TUR', 1)); ZAMAN = float(os.environ.get('ZAMAN', 0))
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', headless=True, args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox', '--no-proxy-server'])
    pg = b.new_context(viewport={'width': W, 'height': H}).new_page(); errs = []
    pg.on('pageerror', lambda e: errs.append('PAGEERROR ' + str(e)[:900])); pg.on('console', lambda m: errs.append(m.text[:1500]) if m.type == 'error' else None)
    pg.goto(f'http://127.0.0.1:{port}/manifest.webmanifest')
    r = pg.evaluate("""async ([W, H, dome]) => {
      document.documentElement.innerHTML = '<head></head><body style="margin:0;background:#000"></body>';
      window.MELTEM_THREE_URL = '/vendor/three.module.min.js'; const L = await import('/js/lib.js'); await L.loadThree(); const THREE = L.THREE, U = L.U;
      const S = await import('/js/sky.js'), B = await import('/js/bulut.js'), TX = await import('/js/textures.js'), A = await import('/js/assets.js');
      const rd = new THREE.WebGLRenderer({ antialias: false, preserveDrawingBuffer: true }); rd.setSize(W, H); document.body.appendChild(rd.domElement); const hat = [];
      rd.debug.onShaderError = (gl, pr, vs, fs) => hat.push((gl.getProgramInfoLog(pr) || '') + (gl.getShaderInfoLog(fs) || '').slice(0, 1500));
      S.initSkyUniforms(); U.uNoiseTex.value = TX.makeNoiseTex(); B.bulutHacmi(await A.loadPixels('bulut3d.webp'));
      const bu = B.createBulut(rd), sky = S.createSky(rd), pass = new L.FSPass(), sc = new THREE.Scene(); sc.add(sky.mesh);
      const rt = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType }), cam = new THREE.PerspectiveCamera(60, W / H, 0.3, 90000);
      const son = new THREE.ShaderMaterial({ uniforms: { t: { value: rt.texture }, e: { value: 1 }, k: { value: 0 } }, vertexShader: L.FS_VERT, fragmentShader: `uniform sampler2D t; uniform float e, k; varying vec2 vUv; void main() { vec3 c = texture2D(t, vUv).rgb; if (k < 0.5) { c *= e; c = (c * (2.51 * c + 0.03)) / (c * (2.43 * c + 0.59) + 0.14); c = pow(clamp(c, 0.0, 1.0), vec3(1.0 / 2.2)); } gl_FragColor = vec4(c, 1.0); }`, depthTest: false });
      window.K = { L, S, B, U, THREE, rd, bu, sky, pass, sc, rt, cam, son, hat }; return rd.capabilities.maxTextureSize; }""", [W, H, 0]); print('hazır', r, errs[:2])
    ims = []
    for c in C:
        ad, env, az, el, fov = c; t = time.time()
        r = pg.evaluate("""([env, az, el, fov, tur, zaman]) => { const { S, U, THREE, rd, bu, sky, pass, sc, rt, cam, son, hat } = K, L = { dir: [0,0,0] };
          const e = Object.assign({ sunEl: 42, sunAz: 228, turb: 2.2, cloud: 0.42, dark: 0 }, env), G = window.GL || (window.GL = {}); S.updateLighting(e, G); U.uTime.value = 5000 + zaman; U.uCloudWind.value.set(0.0012, -0.0033);
          const t0 = performance.now(), gl = rd.getContext(), px = new Uint8Array(4); bu.gunle(pass, 1 / 60, true); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); const t1 = performance.now();
          for (let i = 1; i < tur; i++) for (let k = 0; k < 72; k++) { U.uTime.value += 1 / 60; bu.gunle(pass, 1 / 60, false); }
          const D = Math.PI / 180; cam.fov = fov; cam.updateProjectionMatrix(); cam.position.set(0, 3, 0); cam.lookAt(Math.sin(az * D) * Math.cos(el * D), 3 + Math.sin(el * D), -Math.cos(az * D) * Math.cos(el * D)); cam.updateMatrixWorld();
          if (U.uInvProj) { U.uInvProj.value.copy(cam.projectionMatrixInverse); U.uCamWorld.value.copy(cam.matrixWorld); }
          rd.setRenderTarget(rt); rd.clear(); rd.render(sc, cam); son.uniforms.t.value = rt.texture; son.uniforms.k.value = 0; son.uniforms.e.value = (G.exposure || 1) * 1.0; pass.render(rd, son, null); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
          return JSON.stringify({ kubbe_ms: Math.round(t1 - t0), toplam: Math.round(performance.now() - t0), poz: G.exposure, hat: hat.slice(0, 2) }); }""", [env, az, el, fov, TUR, ZAMAN])
        pg.screenshot(path=f'/tmp/kb_{ad}.png', timeout=240000); ims.append(Image.open(f'/tmp/kb_{ad}.png').convert('RGB')); print(ad, r[:1800], flush=True)
    if os.environ.get('HARITA'):
        pg.evaluate("() => { const { rd, bu, pass, son } = K; son.uniforms.t.value = bu.harita.texture; son.uniforms.k.value = 1; pass.render(rd, son, null); }"); pg.screenshot(path='/tmp/kb_harita.png')
    n = len(ims); k = min(n, 3); sh = Image.new('RGB', (k * (W + 4), ((n + k - 1) // k) * (H + 4))); [sh.paste(im, ((i % k) * (W + 4), (i // k) * (H + 4))) for i, im in enumerate(ims)]; sh.save(f'/tmp/{out}.png'); print('hatalar', errs[:3]); b.close()
