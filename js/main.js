// Meltem yelken simülatörü: açılış, oyun döngüsü, kamera, hava ve ışık, rota, mürettebat işleri.
import { loadThree, THREE as T3, U, uni, DEG, clamp, lerp, smoothstep, wrapPi } from './lib.js';
import * as TX from './textures.js';
import { initSkyUniforms, createSky, updateLighting, meterView } from './sky.js';
import { createWaves } from './waves.js';
import { initRTUniforms } from './rt.js';
import { initWaterUniforms, createWater } from './water.js';
import { initPostUniforms, createPost } from './post.js';
import { createBoatModel, RIG } from './boatmodel.js';
import { createRig } from './rig.js';
import { loadCrew } from './murettebat.js';
import { createGolge } from './golge.js';
import { createBulut, bulutHacmi } from './bulut.js';
import { createYildizlar } from './yildiz.js';
import { createWorld, WORLD } from './world.js';
import { loadTekneler } from './yelkenliler.js';
import { createGeo, fmtLatLon } from './geo.js';
import { createTerrain } from './terrain.js';
import { createRelief, initReliefUniforms, makeRelief } from './relief.js';
import { loadPixels, loadJSON, arrayTexture, yapiDizi, atlasTextures, loadBin } from './assets.js';
import { createTowns } from './town.js';
import { createStreet, loadHalk } from './sokak.js';
import { createFlora, initFloraUniforms } from './flora.js';
import { createShore } from './kiyi.js';
import { createLandmarks } from './landmarks.js';
import { createParticles } from './particles.js';
import { createBoatState, stepBoat, haulLine, presetSailing, presetMoored, BOAT, KN, REEF_MARK, LINE_KEYS, boomDegToSheet, bestBoomAngle, setBoat, LINE_DEF, anaKur, anaAci } from './physics.js';
import { BALON_LINES, balonState } from './balon.js';
import { BOATS, boatById, derive } from './boats.js';
import { initUI } from './ui.js';
import { createTutorial } from './tutorial.js';
import { createAudio } from './audio.js';
import { createYunus } from './yunus.js';
import { createCatisma, yolHakki, kacis } from './catisma.js';
import { createGorev } from './gorev.js';
import { createGemiler, initGemiUniforms } from './gemiler.js';
import { createCanli } from './canli.js';
import { createSimsek } from './simsek.js';
import { createBagla } from './bagla.js';
import { iste, emirVer, emirAdim, elHizi, KILIT } from './halat.js';

const WEATHER = {
  acik:    { ad: 'Açık', turb: 1.8, cloud: 0.30, dark: 0, haze: 0.5e-4, fog: 0, fogH: 10, patch: 0.6, cov: 0.35, rain: 0 },
  puslu:   { ad: 'Puslu', turb: 2.8, cloud: 0.36, dark: 0, haze: 1.5e-4, fog: 0.0034, fogH: 7, patch: 0.85, cov: 0.38, rain: 0 },
  sisli:   { ad: 'Sisli', turb: 4.0, cloud: 0.62, dark: 0.15, haze: 3.0e-4, fog: 0.020, fogH: 15, patch: 0.5, cov: 0.28, rain: 0 },
  firtina: { ad: 'Fırtına', turb: 3.0, cloud: 0.96, dark: 0.78, haze: 1.8e-4, fog: 0.0035, fogH: 30, patch: 0.3, cov: 0.3, rain: 1 },
};
const TIMES = { gunduz: { ad: 'Gündüz', el: 45, az: 108 }, altin: { ad: 'Altın saat', el: 8, az: 252 }, batim: { ad: 'Gün batımı', el: 2.2, az: 263 }, gece: { ad: 'Gece', el: -30, az: 300 } };
// scale: başlangıçtaki iç çözünürlük oranı. top: kare hızı tam tutuyorsa çıkılabilecek en yüksek oran (ekran kartında boşta güç kalmasın).
const QUALITY = { ultra: { ad: 'Ultra', pr: 3, scale: 0.67, top: 1.0, steps: 10 }, yuksek: { ad: 'Yüksek', pr: 2, scale: 0.78, top: 0.9, steps: 8 }, dengeli: { ad: 'Dengeli', pr: 1.5, scale: 0.68, top: 0.68, steps: 6 } };

const G = window.__sim = {
  ready: false, started: false, paused: false, demo: true, manualLoop: !!window.__manual, mode: 'seyir', t: 0, simT: 0,
  set: { weather: 'acik', time: 'altin', windKn: 11, windDir: 25, quality: 'ultra', gor: 1, kare: 30, tillerMode: 'simit', sound: true, labels: 0,
    boat: 'b76',
    feat: { model: true, tex: true, normal: true, pbr: true, inst: true, emissive: true, refl: true, particles: true, volfog: true, rt: true, pt: true, taa: true } },
  env: { sunEl: 13, sunAz: 252, turb: 3, cloud: 0.38, dark: 0, haze: 2e-4, fog: 0.004, fogH: 8, patch: 0.8, cov: 0.36, rain: 0 },
  L: { exposure: 0.4, night: 0 }, s: null, cam: { mode: 'takip', yaw: 0.35, pitch: 0.2, dist: 17, heading: 0 },
  course: { idx: 0, t0: 0, running: false, best: null, last: null }, msg: [], nearMooring: false, fps: 60, stats: {},
  org: { x: 0, z: 0 }, dest: null, track: [], sea: { fetch: 0, open: 0 },
  WEATHER, TIMES, QUALITY, WORLD,
};
const say = (text, kind = 'info', secs = 3.2) => { if (!G.demo) G.msg.push({ text, kind, secs }); };
G.say = say;

function store(k, v) { try { if (v === undefined) return JSON.parse(localStorage.getItem('meltem.' + k)); localStorage.setItem('meltem.' + k, JSON.stringify(v)); } catch (e) { /* depolama yoksa sorun değil */ } return null; }

async function boot(saved) {
  const loadEl = document.getElementById('load-step');
  const step = async (txt) => { if (loadEl) loadEl.textContent = txt; await new Promise((r) => setTimeout(r, 0)); };
  await step('Grafik kütüphanesi yükleniyor…');
  const THREE = await loadThree();
  const canvas = document.getElementById('gl');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, stencil: false, powerPreference: 'high-performance' });
  // Geniş renk gamı: ekran Display P3 gösterebiliyorsa (iPhone) çizim tamponu P3 olur; son geçiş renkleri P3'e çevirir (post.js).
  let wideGamut = false;
  try {
    const gl = renderer.getContext();
    if ('drawingBufferColorSpace' in gl && window.matchMedia && matchMedia('(color-gamut: p3)').matches && !/[?&]srgb\b/.test(location.search)) { gl.drawingBufferColorSpace = 'display-p3'; wideGamut = gl.drawingBufferColorSpace === 'display-p3'; }
  } catch (e) { wideGamut = false; }

  if (!renderer.capabilities.isWebGL2 || !(renderer.extensions.has('EXT_color_buffer_half_float') || renderer.extensions.has('EXT_color_buffer_float'))) throw new Error('Bu cihaz gereken grafik özelliklerini (WebGL2, HDR çizim hedefi) desteklemiyor.');
  renderer.autoClear = false;
  // Üçgen boyunca sabit değerler (flat) her köşede aynıdır; ilk köşe kuralı Metal'de (iPhone) dizin dizilerinin yeniden yazılmasını önler
  try { const pv = renderer.getContext().getExtension('WEBGL_provoking_vertex'); if (pv) pv.provokingVertexWEBGL(pv.FIRST_VERTEX_CONVENTION_WEBGL); } catch (e) { /* yoksa da çalışır */ }
  G.shaderErrors = [];
  renderer.debug.onShaderError = (gl, prog, vs, fs) => { G.shaderErrors.push((gl.getProgramInfoLog(prog) || '') + ' | VS ' + (gl.getShaderInfoLog(vs) || '').slice(0, 600) + ' | FS ' + (gl.getShaderInfoLog(fs) || '').slice(0, 900)); };
  initSkyUniforms(); initRTUniforms(); initWaterUniforms(); initPostUniforms();
  U.uP3.value = wideGamut ? 1 : 0; G.stats.p3 = wideGamut;

  const tekneSoz = loadTekneler().catch((e) => { console.warn('öteki tekneler yüklenemedi', e); return null; });      // öteki teknelerin ağları arkada iner
  await step('Dokular üretiliyor…');
  const noise = TX.makeNoiseTex(); U.uNoiseTex.value = noise;
  const noiseR = (() => { const d = noise.image.data, a = new Float32Array(256 * 256); for (let i = 0; i < a.length; i++) a[i] = d[i * 4] / 255; return a; })();
  U.uNoise3D.value = TX.makeNoise3D();
  const gust = TX.makeGustField(); U.uGustTex.value = gust.tex;
  U.uFoamTex.value = TX.makeFoamTex();

  await step('Doğa dokuları yükleniyor…');
  initReliefUniforms(); initGemiUniforms(); initFloraUniforms(); uni('uZemA', null); uni('uZemN', null); uni('uYapA', null); uni('uYapN', null); uni('uYolTex', null);
  const files = await Promise.all([loadPixels('zemin_a.webp'), loadPixels('zemin_h.webp'), loadPixels('zemin_n.webp'), loadPixels('bitki_a.webp'), loadPixels('bitki_b.webp'), loadPixels('bitki_c.webp'), loadJSON('bitki.json'), loadJSON('kaya.json'), loadPixels('yapi_a.webp'), loadPixels('yapi_n.webp'), loadJSON('kasaba.json'), loadPixels('bulut3d.webp'), loadPixels('dukkan.webp')]);
  bulutHacmi(files[11]); U.uZemA.value = arrayTexture(files[0], 7, { srgb: true, alpha: files[1] }); U.uZemN.value = arrayTexture(files[2], 7, { aniso: 4 }); U.uYapA.value = arrayTexture(yapiDizi(files[8], files[12]), 10, { srgb: true }); U.uYapN.value = arrayTexture(files[9], 4, { aniso: 4 });
  await step('Harita kuruluyor…');
  const geo = createGeo(); G.geo = geo;
  { const rel = makeRelief(geo); geo.height = (x, z) => rel(x, z)[0]; geo.shore = (x, z) => { const r = rel(x, z)[1]; return r > 125 ? Math.min(r, geo.kayalik.uzaklik(x, z)) : r; }; geo.tehlike = (x, z) => Math.min(geo.sd(x, z), geo.kayalik.uzaklik(x, z)); geo.depth = (x, z) => Math.max(0, -rel(x, z)[0]); geo.relief = rel; }
  const relief = createRelief(renderer, geo);
  await step('Deniz ve gökyüzü kuruluyor…');
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(60, 1, 0.3, 90000);
  const waves = createWaves({ sync: G.manualLoop || /[?&]sync\b/.test(location.search) });      // elle kare ilerleten sınamalarda dalga hesabı eşzamanlı (belirlenimli)
  const sky = createSky(renderer), bulut = createBulut(renderer), bulutKay = { x: 0, y: 0, t: -1 }; scene.add(sky.mesh); U.uEnvTex.value = sky.envRT.texture;
  const water = createWater(renderer); scene.add(water.mesh);
  const terrain = createTerrain(geo); scene.add(terrain.mesh);
  const towns = createTowns(geo, scene, renderer, files[10]), flora = createFlora(geo, scene, files[6], atlasTextures(files[3], files[4], files[5]), towns), shore = createShore(geo, scene, files[7]); towns.flora = flora; towns.sokak = createStreet(geo, scene, towns.plan, await tekneSoz); files.length = 0;
  const landmarks = createLandmarks(geo, scene);
  const post = createPost(renderer);
  const sun = new THREE.DirectionalLight(0xffffff, 1); scene.add(sun, sun.target);
  const mastLight = new THREE.PointLight(0xfff0d8, 0, 40, 2), cabinLight = new THREE.PointLight(0xffb060, 0, 9, 2); scene.add(mastLight, cabinLight);

  await step('Tekne donatılıyor…');
  // tekne: seçilen tekneye göre kurulur; tekne değişince model ve arma yeniden kurulur (applyBoat)
  let BD = derive(boatById('b76'));
  let model = createBoatModel(renderer, BD); scene.add(model.root);
  const golge = createGolge(renderer); let rig = createRig(model, scene), ekip = null; const ekipSoz = loadCrew().catch((e) => { console.warn('mürettebat yüklenemedi', e); return null; }), halkSoz = loadHalk().then((h) => towns.sokak.halkEkle(h)).catch((e) => console.warn('rıhtımdaki insanlar yüklenemedi', e));
  await step('Dünya kuruluyor…');
  const org = G.org;
  const world = createWorld(scene, renderer, (x, z) => geo.tehlike(x + org.x, z + org.z), await tekneSoz);
  const particles = createParticles(TX.makeSpriteTex()); post.overlay = particles; post.filo = world.filo ? world.filo.L : null;
  rig.setMooring(world.moor.position);
  const audio = createAudio(); G.audioMute = (m) => audio.mute(m);
  document.addEventListener('visibilitychange', () => audio.hidden(document.hidden));
  window.addEventListener('pointerdown', () => audio.wake(), { passive: true });
  // sayfanın dışından (güncelleme bildirimi gibi) gelen kısa mesajlar
  window.addEventListener('meltem:say', (e) => { if (e.detail && e.detail.text) say(String(e.detail.text), 'info', e.detail.secs || 4); });

  // ---------------- durum ----------------
  const s = G.s = createBoatState();
  const wind = { dir: 25 * DEG, speed: 11 * KN, shift: 0 }, windOut = { speed: 0, dir: 0 }, gOff = { x: 0, z: 0 }, wvec = { x: 0, z: 0 };
  G.wind0 = wind; let siper = 1, siperT = 1; G.siper = () => siper;
  const physEnv = {
    seaHs: 0.5, seaDir: 0,
    windAt(x, z) {
      const g = gust.sample((x - gOff.x) / 900, (z - gOff.z) / 900);
      const sk = G.sagK || 1; windOut.speed = wind.speed * (1 - 0.20 * sk + 0.42 * sk * smoothstep(0.2, 0.85, g));      // sagK: sağanağın gücü (canlı kipte ölçülen esintiden)
      windOut.speed *= siper;      // liman içi: çevredeki evler ve mendirek rüzgârı keser
      windOut.dir = wind.dir + wind.shift + (g - 0.5) * 0.14;
      return windOut;
    },
    waveHeight: (x, z, t) => waves.height(x, z, t),
  };
  G.wind = wind;
  // kıyıya yaklaştıkça dalga söner (deniz gölgelendiricisiyle aynı bağıntı)
  waves.att = (x, z) => waves.attF(geo.sd(x + org.x, z + org.z));

  // ---------------- konum: mutlak harita koordinatı = görüntü ekseni + kayan merkez ----------------
  // Gölgelendiriciler tek duyarlıklı çalışır; tekne merkezden uzaklaştıkça ince dokular bozulur. Bu yüzden her şey tekneye
  // yakın bir merkeze göre çizilir, merkez 1000 m'lik adımlarla tekneyi izler. Harita ve dalga fazları mutlak konumu kullanır.
  const HOME = [13400, -30800];                       // bağlama şamandırası: Pire, Zea önü (yaklaşık 37°55,2′K 023°39,2′D)
  function syncOrigin() { waves.setOrigin(org.x, org.z); geo.setOrigin(org.x, org.z); U.uFogOrg.value.set(((org.x % 95) + 95) % 95, ((org.z % 95) + 95) % 95); }
  // fx, fz verilirse merkez o kadar kaydırılır (sınama için); verilmezse tekneye en yakın 1000 m düğümüne alınır
  function rebase(fx, fz) {
    const nx = fx !== undefined ? org.x + fx : Math.round((org.x + s.x) / 1000) * 1000, nz = fz !== undefined ? org.z + fz : Math.round((org.z + s.z) / 1000) * 1000, dx = nx - org.x, dz = nz - org.z;
    if (!dx && !dz) return;
    org.x = nx; org.z = nz;
    s.x -= dx; s.z -= dz; s.moorX -= dx; s.moorZ -= dz;
    world.shift(dx, dz); particles.shift(dx, dz); if (G.yunus) G.yunus.shift(dx, dz); water.shift(dx, dz, U.uWindVec.value.x, U.uWindVec.value.y); post.shift(dx, dz);
    gOff.x -= dx; gOff.z -= dz;
    camPos.x -= dx; camPos.z -= dz; camTarget.x -= dx; camTarget.z -= dz; camera.position.x -= dx; camera.position.z -= dz; camera.updateMatrixWorld();
    syncOrigin();
  }
  // tekneyi haritada bambaşka bir yere al (başlangıç, kayıttan devam): merkez oraya kurulur, yakın çevre sıfırlanır
  function jumpTo(ax, az, keepMooring) { G.cam.rih = G.cam.kes = G.cam.yuk = undefined;
    const nx = Math.round(ax / 1000) * 1000, nz = Math.round(az / 1000) * 1000;
    const far = Math.hypot(ax - (s.x + org.x), az - (s.z + org.z)) > 5;
    org.x = nx; org.z = nz; s.x = ax - nx; s.z = az - nz;
    if (!keepMooring) world.place(HOME[0] - nx, HOME[1] - nz);
    s.moorX = WORLD.mooring[0]; s.moorZ = WORLD.mooring[1];
    if (far) { world.scatter(s.x, s.z); water.resetWake(); towns.reset(); }
    syncOrigin(); post.resetHistory();
  }
  G.abs = () => [s.x + org.x, s.z + org.z];
  G.latlon = () => { const p = geo.toLatLon(s.x + org.x, s.z + org.z); return fmtLatLon(p[0], p[1]); };
  // deniz durumu: rüzgârüstündeki açık su mesafesine göre (kıyı altında düz, açıldıkça büyür)
  function updateSea(instant) {
    const ax = s.x + org.x, az = s.z + org.z;
    // liman ve koy içi: çevre kapalıysa dalga giremez
    const kapali = geo.enclosure(ax, az), calm = 1 - 0.85 * smoothstep(0.5, 0.82, kapali); siperT = 1 - 0.42 * smoothstep(0.55, 0.9, kapali); if (instant) siper = siperT;
    const F = geo.fetch(ax, az, wind.dir), f = Math.min(F, 450) + Math.max(0, F - 450) * calm * calm, open = Math.max(geo.fetch(ax, az, 120 * DEG), geo.fetch(ax, az, 165 * DEG), geo.fetch(ax, az, 205 * DEG)) * calm * calm;
    G.sea.fetch = f; G.sea.open = open;
    const c = G.canli && G.canli.aktif ? G.canli.deniz(open, calm) : null; waves.setSwell(c); waves.setWind(G.set.windKn, instant, f, c ? c.olu : clamp(open / 60000, 0.1, 1));
  }

  function applyWeather(instant) {
    const w = WEATHER[G.set.weather], e = G.env;
    for (const k of ['turb', 'cloud', 'dark', 'haze', 'fog', 'fogH', 'patch', 'cov', 'rain']) e['_' + k] = w[k];
    if (instant) { for (const k of ['turb', 'cloud', 'dark', 'haze', 'fog', 'fogH', 'patch', 'cov', 'rain']) e[k] = w[k]; G.snap = true; }
  }
  function applyTime(instant) { const tm = TIMES[G.set.time]; G.env._el = tm.el; G.env._az = tm.az; if (instant) { G.env.sunEl = tm.el; G.env.sunAz = tm.az; G.snap = true; } }
  function applyWind(instant) { wind.speed = G.set.windKn * KN; wind.dir = G.set.windDir * DEG; waves.setDirection(wind.dir + Math.PI); updateSea(instant); }
  function applyFeatures() {
    const f = G.set.feat, mats = Object.values(model.M).filter((m) => m && m.isMaterial).concat(Object.values(model.M.rope), Object.values(world.M));
    U.uRTOn.value = f.rt ? 1 : 0; U.uPTOn.value = f.rt && f.pt ? (G.photo ? 2 : 1) : 0; U.uReflOn.value = f.refl ? 1 : 0; U.uNormalOn.value = f.normal ? 1 : 0;
    U.uPBROn.value = f.pbr ? 1 : 0; U.uTexOn.value = f.tex ? 1 : 0; U.uFog2.value.w = f.volfog ? 1 : 0; U.uSoft.value = f.taa ? 1 : 0;
    post.taa = f.taa; post.bloomOn = f.emissive; particles.mesh.visible = f.particles; world.setVisible(f.inst); towns.setVisible(f.inst); shore.setVisible(f.inst); landmarks.setVisible(f.inst);
    for (const m of mats) {
      if (m.userData.base === undefined) m.userData.base = { map: m.map || null, normalMap: m.normalMap || null, roughnessMap: m.roughnessMap || null, roughness: m.roughness, metalness: m.metalness, clearcoat: m.clearcoat, env: m.envMapIntensity, wire: false };
      const b = m.userData.base;
      const map = f.tex ? b.map : null, nm = f.normal ? b.normalMap : null, rm = f.tex ? b.roughnessMap : null;
      if (m.map !== map || m.normalMap !== nm || m.roughnessMap !== rm) { m.map = map; m.normalMap = nm; m.roughnessMap = rm; m.needsUpdate = true; }
      m.roughness = f.pbr ? b.roughness : 1; m.metalness = f.pbr ? b.metalness : 0; if (b.clearcoat !== undefined) m.clearcoat = f.pbr ? b.clearcoat : 0;
      m.envMapIntensity = f.refl && f.pbr ? 1 : (f.pbr ? 0.25 : 0.6);
      m.wireframe = !f.model;
    }
    post.resetHistory();
  }
  let outPR = 1, dynScale = 1, maxScale = 1, topScale = 1, probing = false, userQ = 'ultra';
  // user: seçim kullanıcıdan (menü ya da kayıt) geldiyse o düzey hedef kabul edilir
  function applyQuality(user = true) {
    const q = QUALITY[G.set.quality];
    if (user) userQ = G.set.quality;
    // video düzeni (saniyede 30 kare): ekran kartına iki kat süre kalır. Çıktı 1080p video boyuna iner, kazanılan güç iç çözünürlüğe gider
    const vid = G.set.kare === 30; outPR = Math.min(window.devicePixelRatio || 1, vid ? Math.min(q.pr, 2.25) : q.pr); maxScale = vid ? Math.min(1, q.scale * 1.24) : q.scale; topScale = vid ? Math.max(q.top, maxScale) : q.top; if (vid && !probing) { refresh = 30; G.stats.refresh = 30; } post.tel = !!G.set.gor; dynScale = Math.min(dynScale, maxScale) || maxScale; if (!G.started) dynScale = maxScale;
    if (probing) { outPR = 1; dynScale = 0.5; }
    // çizim yükünün ayrıntı düğmeleri: düzey düştükçe arazi üçgeni, bitki menzili, bulut adımı azalır; ortam kapanması en alt düzeyde kapanır
    const qn = Math.max(0, Object.keys(QUALITY).indexOf(G.set.quality)); terrain.K = [7.4, 6.6, 5.2][qn]; flora.setRange([1, 0.86, 0.66][qn]); towns.setRange([1, 0.86, 0.7][qn]); post.ao = qn < 2; U.uKalite.value = qn;
    U.uVolSteps.value = q.steps; resize();
  }
  function resize() {
    const w = Math.max(64, canvas.clientWidth || window.innerWidth), h = Math.max(64, canvas.clientHeight || window.innerHeight);
    renderer.setPixelRatio(outPR); renderer.setSize(w, h, false);
    const ow = Math.round(w * outPR), oh = Math.round(h * outPR);
    post.setSize(ow, oh, dynScale);
    camera.fov = h >= w ? 62 : 48;
    U.uPixAngle.value = 2 * Math.tan(camera.fov * DEG / 2) / post.internal[1];
    G.stats.res = post.internal[0] + '×' + post.internal[1] + ' → ' + ow + '×' + oh;
  }
  window.addEventListener('resize', resize);
  window.addEventListener('orientationchange', () => setTimeout(resize, 250));

  // ---------------- tekne seçimi ----------------
  // On tekne (boats.js). Her birinin gövde formu, arması, ağırlığı ve dengesi ayrıdır. K = boy / 7,6: fizik (physics.js),
  // kamera, dümen suyu, şamandıra halatı ve karaya oturma buna göre ölçeklenir; model eninde ve yüksekliğinde ayrıca ölçeklenir.
  let K = 1;
  // çatışma, değme, karaya oturma (catisma.js): her fizik adımından sonra çalışır
  const yuzen = [...WORLD.marks, WORLD.mooring], EGIM = 2;
  const carp = createCatisma({ s, geo, org, gemiler: (x, z, R) => (G.gemiler ? G.gemiler.yakin(x, z, R) : []), zaman: () => G.simT, tekneler: (x, z, R) => towns.sokak ? towns.sokak.yakinTekne(x, z, R) : [], olay: (e) => carpti(e),
    kayalik: (x, z) => geo.kayalik.uzaklik(x, z, 60) < 8 || Math.hypot(geo.depth(x + EGIM, z) - geo.depth(x - EGIM, z), geo.depth(x, z + EGIM) - geo.depth(x, z - EGIM)) / (2 * EGIM) > 0.22 }); G.carp = carp;
  function carpti(e) {
    if (G.gorev && G.gorev.aktif) G.gorev.ceza(e);
    const kn = (e.hiz / KN), kt = kn.toFixed(1).replace('.', ',') + ' knot', sert = e.hiz > 0.7; if (G.demo) return; if (G.bagla && G.bagla.etkin && (e.ne === 'rihtim' || e.ne === 'bagli')) { G.bagla.carpti(e.hiz); if (e.hiz < 0.45) { audio.event('tok'); if (e.hiz > 0.2) say('Usturmaça aldı.', 'crew', 1.6); return; } } if (G.carpSay && e.ne !== 'samandira') { if (e.type === 'oturdu') G.carpSay.oturma++; else if (e.hiz > 0.25) G.carpSay.vurma++; } if (ekip) ekip.gem.sars(Math.min(1.5, e.hiz * 0.7)); audio.event(e.ne === 'samandira' ? 'tok' : 'carp', Math.min(1, 0.15 + e.hiz * 0.4)); G.sarsma = Math.min(1, (G.sarsma || 0) + e.hiz * 0.35);
    if (e.type === 'oturdu') say(e.kaya ? `Salma kayaya vurdu: ${kt}. ${sert ? 'Hemen aç, ana ıskotayı boşla!' : 'Geldiğin yöne dön.'}` : e.dumen ? 'Dümen palası dibe değdi: su çok sığ.' : e.bas ? 'Baş bodoslama kıyıya dayandı.' : 'Karaya oturdun: salma kumda. Yelkeni boşla, geldiğin yöne dön; tekne yatınca salma yükselir.', 'warn', 5);
    else if (e.ne === 'tekne') say(sert ? `Çatışma! ${e.ad} ile ${kt} hızla çarpıştın.` : `${e.ad} ile borda bordaya değdin.`, 'warn', 5);
    else if (e.ne === 'gemi') say(`${e.ad[0].toLocaleUpperCase('tr') + e.ad.slice(1)} ile çatıştın: ${kt}! Hemen uzaklaş.`, 'warn', 6);
    else if (e.ne === 'bagli') say(sert ? `Bağlı tekneye ${kt} ile çarptın! Yelkeni boşla, yavaşla.` : 'Bağlı tekneye değdin. Yavaş yanaş.', 'warn', 4);
    else if (e.ne === 'rihtim') say(sert ? `Rıhtıma ${kt} ile çarptın!` : 'Rıhtıma değdin.', 'warn', 4);
    else if (e.ne === 'kaya') say(`Kayaya vurdun: ${kt}. Açıl!`, 'warn', 5);
    else if (e.ne === 'samandira') say('Şamandıraya değdin.', 'warn', 2.5);
  }
  function applyBoat(id) {
    const spec = boatById(id);
    if (BD.spec.id !== spec.id) {
      BD = derive(spec);
      const old = model; if (ekip) ekip.detach();
      scene.remove(old.root); rig.dispose();
      old.root.traverse((o) => { if (o.geometry) o.geometry.dispose(); });
      model = createBoatModel(renderer, BD, old); scene.add(model.root);
      rig = createRig(model, scene); rig.setMooring(world.moor.position); if (ekip) ekip.attach(model);
      G.model = model; G.rig = rig; applyFeatures();
    }
    if (G.boat !== spec.id && G.balonSifirla) G.balonSifirla();
    K = BD.K; setBoat(BD); s.K = K; carp.kur(BD); G.boat = spec.id; G.BD = BD; world.oyuncu(spec.id); s.bal.sim = !BD.balon.asim;
  }
  G.BOATS = BOATS; G.boatSpec = (id) => derive(boatById(id)); G.boat = 'b76'; G.BD = BD; s.K = 1;
  // Tekne değiştir. Seyirde: konum, rota ve halat ayarları kalır, hız yeni boya göre ölçeklenir. Açılış ekranında: seçilen tekne şamandırada görünür.
  G.changeBoat = (id) => {
    if (!G.demo && G.mode === 'egitim') { say('Eğitim 7,6 m\'lik teknede sürer. Seçtiğin tekne seyirde kullanılır.', 'info', 5); return false; }
    const k0 = K; applyBoat(id); const r = Math.sqrt(K / k0);
    s.u *= r; s.v *= r; s.sog *= r; s.om /= r; s.dy = 0; s.y *= K / k0;
    if (s.moored) { const dx = -Math.sin(wind.dir), dz = Math.cos(wind.dir), d = (BOAT.mooringLine + BOAT.xBow - 0.4) * K; s.moorLen = BOAT.mooringLine * K; s.x = s.moorX + dx * d; s.z = s.moorZ + dz * d; }
    camTarget.set(s.x, 0.37 * BD.spec.mastH, s.z); post.resetHistory();
    if (!G.demo) { saveVoyage(); say('Tekne: ' + BD.spec.ad + ', ' + String(BD.spec.boy).replace('.', ',') + ' m ' + BD.spec.tip, 'ok', 4); }
    return true;
  };

  // ---------------- başlangıç düzenleri ----------------
  function placeMoored() {
    presetMoored(s);
    const dx = -Math.sin(wind.dir), dz = Math.cos(wind.dir), d = (BOAT.mooringLine + BOAT.xBow - 0.4) * K;
    s.moorX = WORLD.mooring[0]; s.moorZ = WORLD.mooring[1];
    s.x = s.moorX + dx * d; s.z = s.moorZ + dz * d; s.psi = wrapPi(wind.dir + 0.12); s.phi = 0; s.dphi = 0;
    G.cam.heading = s.psi;
  }
  function placeSailing() {
    presetSailing(s);
    s.psi = wrapPi(wind.dir - 95 * DEG); s.x = WORLD.mooring[0] - 60; s.z = WORLD.mooring[1] + 35; s.u = 2.4 * Math.sqrt(K); s.v = 0; s.om = 0;
    anaKur(s, 38, -1); s.L.jibS = 1; s.L.jibP = 0.45; s.boom = -0.6; s.jib = -0.7; s.tackSide = -1;
    G.cam.heading = s.psi;
  }
  // Eğitim dersleri için hazır düzenler. 'bagli': şamandırada, yelkenler inik; 'bagliAna': ana yelken basılı; 'bagliYelken': flok da açık;
  // 'seyir': rüzgâr twaDeg derecede (side +1: rüzgâr sancaktan, -1: iskeleden), yelkenler trim edilmiş, tekne yolunda. lines: halat değerleri.
  const clearAhead = (ax, az, psi, far) => { let mn = 1e9; for (let d = 0; d <= far; d += 125) mn = Math.min(mn, geo.tehlike(ax + Math.sin(psi) * d, az - Math.cos(psi) * d)); return mn; };
  // verilen rüzgâr açısında hangi kontra açık suya gider
  G.openSide = (twaDeg) => (clearAhead(HOME[0], HOME[1], wind.dir - twaDeg * DEG, 2500) >= clearAhead(HOME[0], HOME[1], wind.dir + twaDeg * DEG, 2500) ? 1 : -1);
  // Halata el: canlı seyirde her halatın başına biri gitmeden halat kıpırdamaz. Zaman atlanırken (yerleşme, vardiya, sınama) bu beklenmez.
  const elde = (key) => !ekip || !ekip.acik || ekip.gem.basinda(key), elsiz = (f) => { const e = s.elde; s.elde = null; try { return f(); } finally { s.elde = e; } };
  s.elde = elde; Object.defineProperty(G, 'moral', { get: () => s.moral, set: (v) => { s.moral = v; } });
  G.settle = (n) => elsiz(() => { for (let i = 0; i < n; i++) { pilotStep(); stepBoat(s, physEnv, H, G.simT); } s.events.length = 0; });
  G.place = function (kind, twaDeg = 90, side = 1, lines = null) {
    tasks.length = 0; G.pilot = null;
    jumpTo(HOME[0], HOME[1]);
    if (kind !== 'seyir') {
      placeMoored(); s.autoJib = s.autoTune = s.autoMain = false;
      if (kind !== 'bagli') { s.L.halyard = 1; s.L.mainSheet = 0.95; s.L.vang = 0; }
      if (kind === 'bagliYelken') s.L.furl = 0;
      if (lines) Object.assign(s.L, lines);
    } else {
      placeSailing();
      s.psi = wrapPi(wind.dir - side * twaDeg * DEG); s.tackSide = -side; anaKur(s, 38, -side); s.boom = -0.6 * side; s.jib = -0.7 * side;
      s.L.jibP = side > 0 ? 0.45 : 1; s.L.jibS = side > 0 ? 1 : 0.45;
      if (lines) Object.assign(s.L, lines);
      s.autoJib = s.autoMain = true; s.autoTune = !lines; G.pilot = { twa: twaDeg, side };
      G.settle(1500);
      s.x = WORLD.mooring[0] - 60; s.z = WORLD.mooring[1] + 35; s.rudderCmd = 0;
    }
    s.events.length = 0; G.cam.heading = s.psi;
    updateSea(true); camTarget.set(s.x, 0.37 * BD.spec.mastH, s.z); post.resetHistory();
  };
  // liman dersleri: yelkenler inik, motor boşta. 'motor': açık su · 'demir': Faliro koyu, altı metre su, rüzgâr karadan · 'kictan': Zea rıhtımının açığı, kıç rıhtıma
  G.dersYeri = (tur) => {
    tasks.length = 0; G.limanBitir(true); presetMoored(s); s.moored = false; s.autoJib = s.autoTune = s.autoMain = s.autoDumen = false; let x, z, psi = wind.dir;
    if (tur === 'demir') { x = 15035 - Math.sin(psi) * 13; z = -31917 + Math.cos(psi) * 13; } else if (tur === 'kictan') { const Y = G.bagla.YERLER.Zea; psi = Math.atan2(Y.nx, -Y.nz); x = Y.x + Y.nx * 46; z = Y.z + Y.nz * 46; G.limanDers = 1; }
    else { x = HOME[0] - 60; z = HOME[1] + 35; let en = -1; for (let i = 0; i < 24; i++) { const a = i * 15 * DEG, c = clearAhead(x, z, a, 1500); if (c > en + 30) { en = c; psi = a; } } }
    jumpTo(x, z); s.psi = psi; s.u = s.v = s.om = s.phi = s.dphi = s.sog = 0; s.motor.on = true; s.motor.gaz = s.motor.n = 0; document.body.classList.add('motor'); s.events.length = 0; G.cam.heading = s.psi; updateSea(true); camTarget.set(s.x, 0.37 * BD.spec.mastH, s.z); post.resetHistory();
  };
  G.limanBitir = (sessiz) => { G.limanDers = 0; if (G.bagla) G.bagla.sifirla(); G.aksiyon = null; if (s.motor.on && !sessiz) { s.motor.on = false; s.motor.gaz = s.motor.n = 0; document.body.classList.remove('motor'); } };
  // Tekne kıyıya ya da bağlama yerinden çok uzağa gittiyse, hızı ve halatları bozmadan açık suya geri alınır (yalnız eğitimde).
  G.offshore = () => { const ax = s.x + org.x, az = s.z + org.z; return Math.min(geo.tehlike(ax, az), 2600 - Math.hypot(ax - HOME[0], az - HOME[1])); };
  G.recenter = function () {
    const fx = Math.sin(s.psi), fz = -Math.cos(s.psi); let best = null, bc = -1e9;
    for (const d of [900, 500, 0]) { const ax = HOME[0] - 60 - fx * d, az = HOME[1] + 35 - fz * d, c = clearAhead(ax, az, s.psi, 1500); if (c > bc + 60) { bc = c; best = [ax, az]; } }
    jumpTo(best[0], best[1]); updateSea(true); G.camSnap();
  };
  G.store = store;
  G.start = function (mode, ders) {
    const resume = mode === 'devam' ? loadVoyage() : null;
    if (mode === 'devam') mode = resume ? resume.mode || 'seyir' : 'seyir';
    G.mode = mode; G.started = true; G.paused = false; G.demo = false; s.events.length = 0; tasks.length = 0;
    // eğitim hep 7,6 m'lik teknede yapılır (adımların hız ve yatma eşikleri ona göre); kayıttan dönüşte kayıttaki tekne
    let ekipDumen = false; G.pilot = null; s.motor.on = false; s.motor.gaz = s.motor.n = 0; G.carpSay = { vurma: 0, oturma: 0 };
    applyBoat(mode === 'egitim' ? 'b76' : resume ? resume.boat || 'b76' : G.set.boat);
    G.bagla.sifirla(); if (G.aksiyon && G.aksiyon.bagla) G.aksiyon = null;
    jumpTo(HOME[0], HOME[1]); G.track.length = 0; G.dest = null; trackT = 0; saveT = 20;
    if (mode !== 'canli') G.canli.kapat(); if (resume) { if (mode === 'canli') G.canli.basla(); restoreVoyage(resume); }
    else if (mode === 'seyir' || mode === 'canli') {
      if (mode === 'canli') G.canli.basla(); s.autoJib = s.autoTune = true; ekipDumen = true;
      if (mode === 'canli' && G.canli.V.bf >= 8) placeMoored();      // fırtınada tekne şamandırada, yelkenler inik başlar
      else {
        placeSailing(); if (mode === 'canli') Object.assign(s.L, G.canli.yelken()); s.autoMain = true;      // sert havada ekip yelkeni önceden küçültmüştür
        s.psi = wrapPi(wind.dir - 95 * DEG); G.pilot = { twa: 95, side: 1 }; G.settle(1700); G.pilot = null;      // tekne yolunda, yelkenler o rotaya göre ayarlı başlasın
        s.x = WORLD.mooring[0] - 60; s.z = WORLD.mooring[1] + 35; G.cam.heading = s.psi;
      }
      s.autoMain = false; s.events.length = 0;
    }
    else if (mode === 'gorev') {      // Zea Marina: kıçtan kara bağlı, yelkenler inik, motor boşta çalışıyor
      presetMoored(s); s.moored = false; G.bagla.yerlestir('Zea'); G.cam.heading = s.psi; s.autoJib = s.autoTune = true; s.autoMain = false; ekipDumen = true; s.motor.on = true; s.motor.gaz = 0;
    }
    else { placeMoored(); s.autoJib = false; s.autoTune = false; s.autoMain = false; }
    if (mode === 'gorev') G.gorev.basla(resume && resume.gorev); else G.gorev.kapat(); document.body.classList.toggle('motor', s.motor.on);
    updateSea(true); camTarget.set(s.x, 0.37 * BD.spec.mastH, s.z);
    G.course.idx = 0; G.course.running = false;
    tutorial.begin(mode === 'egitim', ders);
    if (!resume) s.autoDumen = ekipDumen; if (s.autoDumen) G.dumenTut();
    audio.start(G.set.sound);
    post.resetHistory();
    if (mode === 'egitim' && G.set.boat !== 'b76') say('Eğitim 7,6 m\'lik teknede yapılır. Seçtiğin tekne seyirde kullanılır.', 'info', 5);
    if (resume) say('Kaldığın yerden devam: ' + whereText(), 'info', 5);
    else if (mode === 'canli') G.canli.selam();
    else if (mode === 'seyir') { say('Seyir başladı. Ana ıskotalar ve dümen sende; dümeni bırakınca ekip rotayı tutar.', 'info', 5); say('Halat şeridini aşağı çek: kas. Yukarı kaydır: boşla. Adına dokun: ne işe yaradığını oku.', 'info', 4.5); }
    else if (mode === 'gorev') { say('Zea Marina, saat 08.45. Yol Hydra: Egina ve Poros\'ta duracağız, 47 mil.', 'info', 6); say('Su üçte bir, yakıt yarım, dolap boş. Market ve fırın açık: erzağı al, sonra çıkalım.', 'crew', 5); }
    else if (mode === 'tam') { say('Tekne şamandırada. Yelkenleri bas ve ayrıl.', 'info', 3.5); say('Halat şeridini aşağı çek: al. Yukarı kaydır: boşla. Adına dokun: ne işe yaradığını oku.', 'info', 4.5); }
    store('mode', mode);
  };

  // ---------------- uzun seyir: konum kaydı, iz, hedef ----------------
  let trackT = 0, saveT = 20, shoalT = 0, panoT = 0, pusPsi = 0, fetchT = 0, edgeT = 0;
  const whereText = () => { const n = geo.nearest(s.x + org.x, s.z + org.z, 3); return n ? (n.uzaklik < 900 ? n.yer.ad + ' önü' : n.yer.ad + ' ' + (n.uzaklik / 1852).toFixed(1).replace('.', ',') + ' mil') : ''; };
  G.whereText = whereText;
  const LKEYS = Object.keys(createBoatState().L);
  function saveVoyage() {
    if (!G.started || G.demo || G.mode === 'egitim') return;
    const L = {}; for (const k of LKEYS) L[k] = +s.L[k].toFixed(4);
    store('voyage', { v: 1, at: Date.now(), mode: G.mode, boat: G.boat, x: Math.round(s.x + org.x), z: Math.round(s.z + org.z), psi: +s.psi.toFixed(4), u: +s.u.toFixed(3), L,
      moored: s.moored, tack: s.tackSide, bal: { hazir: s.bal.hazir, gon: s.bal.gon, yan: s.bal.yan, dolu: +s.bal.dolu.toFixed(2), disari: +s.bal.disari.toFixed(2) }, autoBal: s.autoBal, gonder: s.gonder, ayi: s.ayi, onYan: s.prevYan, onAci: +s.prevAci.toFixed(1), autoJib: s.autoJib, autoTune: s.autoTune, autoMain: s.autoMain, autoDumen: s.autoDumen, simT: Math.round(G.simT), dest: G.dest ? G.dest.ad : null,
      isk: 2, gorev: G.gorev.kaydet(), bagla: G.bagla.kaydet(), motor: { on: s.motor.on, gaz: +s.motor.gaz.toFixed(2) },
      set: { weather: G.set.weather, time: G.set.time, windKn: G.set.windKn, windDir: G.set.windDir }, where: whereText(),
      track: G.track.filter((p, i) => i % Math.max(1, Math.ceil(G.track.length / 300)) === 0) });
  }
  function loadVoyage() {
    const v = store('voyage');
    if (!v || v.v !== 1 || !isFinite(v.x) || !isFinite(v.z) || !geo.inside(v.x, v.z, 200) || geo.tehlike(v.x, v.z) < 6) return null;
    return v;
  }
  function restoreVoyage(v) {
    presetSailing(s);
    if (v.L && isFinite(v.L.mainSheet) && !isFinite(v.L.mainP)) s.L.mainSheet = v.L.mainSheet; else if (Math.max(s.L.mainP, s.L.mainS) < 0.9) s.L.mainSheet = s.L[s.mainKey];      // eski kayıt: iki ıskota birden kasılı
    for (const k of LKEYS) if (isFinite(v.L && v.L[k])) s.L[k] = v.L[k]; if (!isFinite(v.L && v.L.balanc)) s.L.balanc = s.L.halyard > 0.5 ? 0 : 1;
    if (v.isk !== 2 && isFinite(v.L && v.L.mainP)) { const d = Math.min(anaAci('mainP', s.L.mainP, 1), anaAci('mainS', s.L.mainS, -1)) - 10; anaKur(s, clamp(d, 4, 80), v.tack || 1); }      // eski sürümün kaydı: yelkeni karşıdaki ıskota tutuyordu
    s.bal = Object.assign(balonState(), v.bal || {}); s.bal.sim = !BD.balon.asim; s.autoBal = v.autoBal !== false;
    s.gonder = v.gonder || 0; s.ayi = !!v.ayi; s.prevYan = v.onYan || 0; s.prevAci = v.onAci || 0;
    if (!G.canli.aktif) { Object.assign(G.set, v.set || {}); applyWeather(true); applyTime(true); applyWind(true); }
    s.autoJib = !!v.autoJib; s.autoTune = !!v.autoTune; s.autoMain = !!v.autoMain; s.autoDumen = !!v.autoDumen; s.tackSide = v.tack || 1;
    jumpTo(v.x, v.z); s.psi = v.psi || 0; s.u = v.u || 0; s.v = 0; s.om = 0; G.cam.heading = s.psi;
    if (v.moored && Math.hypot(s.x - WORLD.mooring[0], s.z - WORLD.mooring[1]) < 12) { presetMoored(s); for (const k of LKEYS) if (isFinite(v.L && v.L[k])) s.L[k] = v.L[k]; s.moorX = WORLD.mooring[0]; s.moorZ = WORLD.mooring[1]; }
    G.simT = v.simT || 0; G.track = Array.isArray(v.track) ? v.track.slice(0, 400) : [];
    G.dest = v.dest ? geo.place(v.dest) : null; if (v.motor) { s.motor.on = !!v.motor.on; s.motor.gaz = v.motor.gaz || 0; } if (v.bagla && G.bagla.YERLER[v.bagla.yer]) { G.bagla.yerlestir(v.bagla.yer); s.motor.gaz = 0; G.cam.heading = s.psi; }
    elsiz(() => { for (let i = 0; i < 360; i++) stepBoat(s, physEnv, H, G.simT); });
    s.events.length = 0;
  }
  G.saveVoyage = saveVoyage; G.savedVoyage = loadVoyage;
  window.addEventListener('pagehide', saveVoyage);
  document.addEventListener('visibilitychange', () => { if (document.hidden) saveVoyage(); });
  // hedef: kerteriz, mesafe, hedefe yaklaşma hızı ve kalan süre
  G.setDest = (ad) => { G.dest = ad ? geo.place(ad) : null; if (G.dest) say('Hedef: ' + G.dest.ad, 'info', 2.5); };
  G.nav = () => {
    const d = G.dest; if (!d) return null;
    const tx = d.hx !== undefined ? d.hx : d.x, tz = d.hz !== undefined ? d.hz : d.z, dx = tx - (s.x + org.x), dz = tz - (s.z + org.z), dist = Math.hypot(dx, dz), brg = Math.atan2(dx, -dz);
    const vx = s.u * Math.sin(s.psi) + s.v * Math.cos(s.psi), vz = -s.u * Math.cos(s.psi) + s.v * Math.sin(s.psi), vmg = dist > 1 ? (vx * dx + vz * dz) / dist : 0;
    return { ad: d.ad, dist, brg, vmg, eta: vmg > 0.3 ? dist / vmg : Infinity };
  };
  // Halat iki yoldan kıpırdar. G.emir: oyuncunun parmağı; hedef parmakla gider, ekipten biri halatın başına varınca halat onu insan hızında izler.
  // G.haul: doğrudan el (derste "Göster" ve klavye); onun da başında biri olmalı.
  function devral(key) {
    const ana = key === 'mainP' || key === 'mainS';
    if (ana && s.autoMain) { s.autoMain = false; if (!tutorial.active) say('Ana ıskotalar artık sende: iskele ve sancak. Mürettebat menüsünden geri verebilirsin.', 'crew', 3.5); }
    if (key !== 'balMandar' && BALON_LINES[key] && s.bal.hazir && s.autoBal) { s.autoBal = false; if (!tutorial.active) say('Balon ıskotaları ve gönder artık sende. Mürettebat menüsünden geri verebilirsin.', 'crew', 3.5); }
    if ((key === 'jibP' || key === 'jibS') && s.autoJib) { s.autoJib = s.ayi = false; say('Flok artık sende. Mürettebat menüsünden geri verebilirsin.', 'crew', 3.5); }
    if (['vang', 'balanc', 'backstay', 'outhaul', 'cunningham', 'traveler', 'flokAraba'].includes(key) && s.autoTune) { s.autoTune = false; say('İnce ayar artık sende. Mürettebat menüsünden geri verebilirsin.', 'crew', 3.5); }
  }
  G.haul = (key, amt) => {
    if (key === 'mainSheet') key = s.mainKey; devral(key);      // 'mainSheet': o an bumbayı tutan ana ıskota
    if (s.elde && !s.elde(key)) { iste(s, key, amt); return; }
    haulLine(s, key, amt); audio.rope(Math.abs(amt), s.load[key], amt < 0);
  };
  G.emir = (key, d) => { if (key === 'mainSheet') key = s.mainKey; devral(key); G.sonRed = null; return emirVer(s, key, d); };
  // içkili ya da bitkin ekip: yeni kasılan halat elden kayar, bir kulaç kaçar, yeniden alınır (görevde; js/kumanya.js)
  const KAYAN = { mainP: 0.16, mainS: 0.16, jibP: 0.24, jibS: 0.24, halyard: 0.10, balP: 0.2, balS: 0.2, vang: 0.3 }; let kaydiT = -99;
  function elKayar(key) {
    const g = G.gorev; if (!g || !g.aktif || !KAYAN[key] || G.t - kaydiT < 25 || Math.random() > g.K.kayar() || Math.abs(s.load[key] || 0) < 0.05) return; kaydiT = G.t; const P1 = LINE_DEF[key].pull, k = KAYAN[key], h = s.L[key]; s.L[key] = clamp(h - P1 * k, 0, 1); if (Math.abs(s.L[key] - h) < 0.03) return; audio.event('kos'); emirVer(s, key, k); say(`${ekip ? ekip.gem.kimde(key) || 'Ekip' : 'Ekip'}: Elimden kaydı! Yeniden alıyorum.`, 'warn', 3.5);
  }
  function emirler(dt) {
    const once = {}; for (const k in s.emir) once[k] = s.L[k];
    for (const b of emirAdim(s, dt, G.moral)) if (b.ok) { if (b.yon > 0) elKayar(b.key); } else if (s.engel && s.engel.key === b.key) { G.sonRed = { key: b.key, yeni: true }; if (!tutorial.active || s.engel.coz) say(`${ekip ? ekip.gem.kimde(b.key) || 'Ekip' : 'Ekip'}: ${s.engel.m}`, 'crew', 4); }
    for (const k in once) { const q = Math.abs(s.L[k] - once[k]); if (q > 1e-5) { audio.rope(q, s.load[k], (s.L[k] - once[k]) * (LINE_DEF[k] ? LINE_DEF[k].pull : 1) < 0); } }
  }
  G.setRudder = (v) => { s.rudderCmd = clamp(G.set.tillerMode === 'yeke' ? -v : v, -1, 1); };
  G.castOff = () => { if (s.moored) { s.moored = false; say('Baş halatı mola. Şamandıradan ayrıldın.', 'ok'); audio.event('splash'); } };
  const bowDist = () => Math.hypot(s.x + Math.sin(s.psi) * BOAT.xBow * K - WORLD.mooring[0], s.z - Math.cos(s.psi) * BOAT.xBow * K - WORLD.mooring[1]);
  G.pickUp = () => { if (!s.moored && G.nearMooring) { s.moorLen = Math.max(BOAT.mooringLine * K, bowDist() + 0.3); s.moored = true; say('Şamandıra alındı, baş halatı volta edildi.', 'ok'); } };
  G.reset = () => { G.start(G.mode); };

  // ---- yardımcı motor ----
  G.motor = {
    calistir() { if (s.motor.on) return; s.motor.on = true; s.motor.gaz = 0; audio.event('mars'); document.body.classList.add('motor'); say('Motor çalıştı, gaz kolu boşta.', 'crew', 2.5); if (G.pilot) G.dumenTut(); },
    durdur() { if (!s.motor.on) return; s.motor.on = false; s.motor.gaz = 0; document.body.classList.remove('motor'); say('Motor durdu.', 'crew', 2.2); if (G.pilot && s.areaMain > 0) G.dumenTut(); },
    gaz(v) { s.motor.gaz = clamp(v, -1, 1); G.gazEl = 1; },
  };
  // teknenin verilen rüzgâr açısında ve hızında oturduğu hız (m/s): ayrı bir durumda, aynı fizikle hesaplanır (vardiyada yol buna göre alınır)
  G.kutup = (a, kn) => {
    const q = createBoatState(), W = { dir: 0, speed: kn * KN }, env = { seaHs: Math.min(1.6, 0.0022 * kn * kn + 0.02 * kn), seaDir: Math.PI, windAt: () => W, waveHeight: () => 0 }; presetSailing(q); q.autoMain = q.autoJib = q.autoTune = true; q.psi = -a * DEG; q.u = 1.6 * Math.sqrt(K); q.tackSide = -1; q.boom = -0.6; q.jib = -0.7;
    if (kn >= 19) { q.L.halyard = REEF_MARK[1]; q.L.reef1 = 1; } let v = 0, n = 0; for (let i = 0; i < 50 * 60; i++) { const e = wrapPi(q.twa - a * DEG), om = clamp(1.3 * e, -0.4, 0.4); q.rudderCmd = clamp(3.5 * (om - q.om), -1, 1); stepBoat(q, env, 1 / 60, i / 60); q.events.length = 0; if (i > 38 * 60) { v += q.sog; n++; } } return v / n;
  };
  // tekneyi seyir hâlinde bir yere koyar: kontra +1 rüzgâr sancaktan, twa derece; yelkenler trimde, tekne yolunda
  G.sahne = (x, z, kontra, twa) => {
    tasks.length = 0; const a = [s.autoMain, s.autoJib, s.autoTune]; jumpTo(x, z); s.moored = false; s.psi = wrapPi(wind.dir + wind.shift - kontra * twa * DEG); s.u = 2.2 * Math.sqrt(K); s.v = s.om = s.phi = s.dphi = 0; s.tackSide = -kontra; anaKur(s, 38, -kontra); s.boom = -0.6 * kontra; s.jib = -0.7 * kontra;
    s.autoMain = s.autoJib = s.autoTune = true; G.pilot = { twa, side: kontra }; G.settle(1500); [s.autoMain, s.autoJib, s.autoTune] = a; s.x = x - org.x; s.z = z - org.z; s.rudderCmd = 0; G.cam.heading = s.psi; updateSea(true); camTarget.set(s.x, 0.37 * BD.spec.mastH, s.z); post.resetHistory(); if (ekip) G.camSnap();
  };
  G.crewAc = () => tasks.push(moveTo('furl', 0, 0.3));

  // mürettebat işleri: halatları gerçek sırayla ve hızda çalıştırır
  const tasks = [];
  // Bir halat komutu: biri halatın başına gider, kilidi açar, insan hızında alır ya da boşlar (rate: en çok, oran/s; denetimli boşlamada yavaşlatır).
  // Zaman atlanırken (s.elde yok) beklemeden yürür.
  const moveTo = (key, target, rate) => { let kl = 0; return (dt) => {
    const k = key === 'mainSheet' ? s.mainKey : key, d = target - s.L[k], y = d * LINE_DEF[k].pull; s.tutulan[k] = 1; if (key === 'mainSheet') s.tutulan.mainP = s.tutulan.mainS = 1; if (Math.abs(d) < 1e-3) return true; iste(s, k, y);
    if (s.elde) { if (!s.elde(k)) { kl = 0; return false; } kl += dt; if (kl < (KILIT[k] || 0.5)) return false; }
    s.L[k] += Math.sign(d) * Math.min(Math.abs(d), (s.elde ? Math.min(rate, elHizi(s, k, y, s.moral)) : rate) * dt); return Math.abs(target - s.L[k]) < 1e-3;
  }; };  const seq = (...fns) => { let i = 0; return (dt) => { if (i >= fns.length) return true; if (fns[i](dt)) i++; return i >= fns.length; }; };
  const bekle = (sn) => { let t = 0; return (dt) => (t += dt) >= sn; }, yap = (f) => () => { f(); return true; };
  const par = (...fns) => { const done = fns.map(() => false); return (dt) => { fns.forEach((f, i) => { if (!done[i]) done[i] = f(dt); }); return done.every(Boolean); }; };
  const note = (text) => () => { say(text, 'crew', 2.6); return true; };
  // ekip işin başına geçer (gemici.js); varis: kişi yerine varınca, en geç sn saniyede sürer
  const isle = (ad, sn) => () => { if (ekip) ekip.gem.is(ad, sn); return true; }, varis = (ad, sn = 5) => { let t = 0; return (dt) => { t += dt; if (!ekip) return true; ekip.gem.is(ad, 1.0); return ekip.gem.vardi(ad) ? t > 0.3 : t > sn; }; };
  const balanc = (v) => (BOAT.balanc ? moveTo('balanc', v, 0.9) : () => true);
  G.crew = function (cmd) {
    tasks.length = 0; if (G.crewCmd[cmd]) { G.crewCmd[cmd](); return; }
    if (cmd === 'hoist') tasks.push(seq(note(BOAT.balanc ? 'Ana ıskota ve pupa palangası laşka, balançina yerinde. Başüstü direğe!' : 'Ana ıskota ve pupa palangası laşka. Başüstü direğe!'), par(moveTo('mainSheet', 0.9, 1.2), seq(moveTo('vang', 0, 1), balanc(1)), moveTo('cunningham', Math.min(s.L.cunningham, 0.1), 1)), varis('direk', 6), note('Mandar vira!'), moveTo('halyard', 1, 0.3), note(BOAT.balanc ? 'Toka! Balançina laşka, flok açılıyor.' : 'Toka! Flok açılıyor.'), par(balanc(0), moveTo('furl', 0, 0.3), s.autoJib ? () => s.L.furl < 0.02 : moveTo(s.tackSide > 0 ? 'jibS' : 'jibP', 0.5, 0.3)), note('Yelkenler basıldı.')));
    else if (cmd === 'douse') tasks.push(seq(note('Flok sarılıyor. Başüstü direğe!'), par(moveTo('jibP', 1, 1.5), moveTo('jibS', 1, 1.5)), moveTo('furl', 1, 0.28), moveTo('mainSheet', 0.9, 1.2), par(moveTo('reef1', 0, 1), moveTo('reef2', 0, 1), seq(moveTo('vang', 0, 1), balanc(1))), varis('boyun', 6), note(BOAT.balanc ? 'Balançina kasılı, bumba güvende. Ana yelken mayna!' : 'Ana yelken mayna!'), moveTo('halyard', 0, 0.24), note('Yelkenler indirildi.')));
    else if (cmd === 'reef1' || cmd === 'reef2') { const lv = cmd === 'reef1' ? 1 : 2, key = lv === 1 ? 'reef1' : 'reef2';
      tasks.push(seq(note(`${lv}. camadan vuruluyor. Ana ıskota ve palanga laşka${BOAT.balanc ? ', balançina kas' : ''}, başüstü direğe.`), yap(() => { s.bos = 14; }), par(moveTo('mainSheet', Math.max(s.L.mainSheet, 0.7), 1.4), seq(moveTo('vang', 0, 1), balanc(1))), varis('boyun', 6), note('Mandar laşka: yelken işarete iniyor.'), moveTo('halyard', REEF_MARK[lv] - 0.035, 0.08), note('Başüstü ön yakayı boyunduruğa takıyor.'), s.elde ? bekle(5.5) : bekle(1.3), moveTo('halyard', REEF_MARK[lv], 0.10), note(`Ön yaka tamam. ${lv}. camadan halatı kas!`), moveTo(key, 1, 0.35), yap(() => { s.bos = 0; }), balanc(0), moveTo('vang', 0.3, 0.5), note('Camadan vuruldu. Ana ıskotayı al.'))); }
    else if (cmd === 'shake') tasks.push(seq(note('Camadan çözülüyor: ıskota ve palanga laşka.'), yap(() => { s.bos = 16; }), par(moveTo('mainSheet', Math.max(s.L.mainSheet, 0.7), 1.4), seq(moveTo('vang', 0, 1), balanc(1)), moveTo('cunningham', Math.min(s.L.cunningham, 0.1), 1)), par(moveTo('reef1', 0, 0.6), moveTo('reef2', 0, 0.6)), varis('direk', 6), moveTo('halyard', 1, 0.3), yap(() => { s.bos = 0; }), balanc(0), note('Toka! Tam yelken.')));
  };
  // ---- ayı bacağı, gönder, bumba önleyici ----
  const YAN = (y) => (y > 0 ? 'sancak' : 'iskele'), buyuk = (t) => t[0].toLocaleUpperCase('tr') + t.slice(1);
  G.dersTekne = (id) => { applyBoat(id); applyFeatures(); post.resetHistory(); };
  G.gonderTak = () => { const y = Math.sign(s.jib) || 1; if (s.areaJib <= 0) { say('Gönder flokun ıskota yakasına takılır: önce floku aç.', 'crew', 3.5); return false; } if (Math.abs(s.jib) < 0.6 || (Math.abs(s.twa) < 125 * DEG)) { say('Gönder pupada, flok yana açıkken takılır.', 'crew', 3.5); return false; } s.gonder = y; say(`Gönder ${y > 0 ? 'sancakta' : 'iskelede'} takıldı: flok açık tutuluyor.`, 'crew', 3); return true; };
  // Manevra komutu dümeni de alır: dümenci tekneyi gereken rüzgâr açısına getirir, ana yelken o rotaya açılır. Oyuncu yekeye dokunursa dümen onundur;
  // ekip açı uygun olana dek bekler. Açı gelmezse iş bırakılır. Manevra bitince dümenci rotayı tutmayı sürdürür, yekeye dokununca geri verir.
  const dumenAl = (twa) => { if (!s.autoDumen) { s.autoDumen = true; G.dumenGecici = true; } G.sabitDumen = 0; G.pilot = { twa, side: s.twa >= 0 ? 1 : -1 }; };
  const getir = (twa, lo, hi, soz, vaz) => { let t = -1; return (dt) => {
    const a = Math.abs(s.twa) / DEG; if (t < 0) { t = 0; G.anaGeri = s.autoMain; s.autoMain = true; if (a < lo || a > hi) say(soz, 'crew', 4); dumenAl(twa); }
    t += dt; if (!G.tillerHeld && (!G.pilot || Math.abs(G.pilot.twa - twa) > 3)) dumenAl(twa); if (a >= lo && a <= hi && Math.abs(s.om) < 0.10 && t > 0.5) return true; if (G.tillerHeld && t > 8 && Math.floor(t / 9) !== Math.floor((t - dt) / 9)) say(`Dümen sende: rüzgârı ${lo}° ile ${Math.min(180, hi)}° arasına getir, ekip hazır.`, 'crew', 3.5);
    if (t > 75) { say(vaz, 'crew', 4); s.autoMain = G.anaGeri; tasks.length = 0; } return false; }; };
  const anaGeri = () => { s.autoMain = !!G.anaGeri; return true; };
  G.crewCmd = {
    ayi() {
      if (s.ayi || s.kelebek) { tasks.push(seq(note('Mürettebat: ayı bacağı bozuluyor, flok rüzgâraltına.'), bekle(s.gonder ? 1.5 : 0), yap(() => { s.gonder = 0; s.ayi = false; s.autoJib = true; }))); return; }
      if (s.areaJib <= 0 || s.areaMain <= 0) { say('Ayı bacağı iki yelkenle yapılır: ana yelken ve flok açık olmalı.', 'crew', 3.5); return; }
      if (s.moored || (s.motor.on && s.motor.gaz > 0.1)) { say(s.moored ? 'Ayı bacağı seyirde, pupada yapılır.' : 'Ayı bacağı yelkenle yapılır: önce motoru durdur.', 'crew', 3.5); return; } if (s.bal.disari > 0.02) { say('Önce balonu indir.', 'crew', 2.5); return; }
      let y = 1, t = 0;
      tasks.push(seq(getir(172, 164, 181, 'Ayı bacağı için boca ediyoruz: rüzgâr tam kıça gelecek, ana yelken sonuna kadar açılıyor.', 'Rüzgâr kıça gelmedi, ayı bacağı yapılamadı.'), (dt) => (t += dt) > 9 || Math.abs(s.boom) > 62 * DEG, yap(() => { t = 0; y = (Math.sign(s.boom) || s.tackSide) > 0 ? -1 : 1; say(`Ayı bacağı: ${YAN(-y)} flok ıskotası laşka, ${YAN(y)} flok ıskotası kas!`, 'crew', 3); }), yap(() => { s.autoJib = s.ayi = true; }), (dt) => { t += dt; return s.jib * y > 0.95 || !s.ayi || (t > 6 && s.jib * y > 0.12 && s.jib * y < 0.3); }, isle('gonder', 6), varis('gonder', 6), yap(() => { if (!s.ayi) return; const dolu = s.jib * y > 0.8; s.gonder = y; say(dolu ? `Ayı bacağı oldu: ana ${y > 0 ? 'iskelede, flok sancakta' : 'sancakta, flok iskelede'}. Dümenci rüzgârı kıçta tutuyor.` : 'Rüzgâr tam kıçta değil: flok gönderle dışarı itiliyor. Biraz boca et.', dolu ? 'ok' : 'crew', 4); }), anaGeri));
    },
    // eğlen: flok faça, ana yarı boş, dümen orsaya bağlı. İkinci basışta yola devam
    eglen() {
      if (G.sabitDumen) { tasks.push(seq(note('Eğlenme bitti: flok rüzgâraltına, yola devam.'), yap(() => { G.dumenBagla(false); s.autoJib = s.autoMain = true; G.pilot = { twa: 60, side: s.twa >= 0 ? 1 : -1 }; }), bekle(6), yap(() => { if (!s.autoDumen) G.pilot = null; else G.dumenTut(); }))); return; }
      if (s.areaJib <= 0 || s.areaMain <= 0) { say('Eğlenmek için ana yelken ve flok açık olmalı.', 'crew', 3); return; } if (s.bal.disari > 0.02) { say('Önce balonu indir.', 'crew', 2.5); return; }
      const y = s.twa >= 0 ? 1 : -1, ruz = y > 0 ? 'jibS' : 'jibP', alt = y > 0 ? 'jibP' : 'jibS'; if (Math.abs(s.twa) > 80 * DEG) G.pilot = { twa: 50, side: y }; s.gonder = 0; s.ayi = false; let t = 0;
      tasks.push(seq(note('Alesta eğlenme! Önce orsaya geliyoruz.'), (dt) => (t += dt) > 14 || Math.abs(s.twa) < 62 * DEG, note(`Flok faça: ${YAN(y)} ıskota kas, ${YAN(-y)} ıskota mola!`), yap(() => { s.autoJib = s.autoMain = false; G.pilot = { twa: 50, side: y }; }), par(moveTo(alt, 1, 1.0), moveTo(ruz, 0.04, 0.55)), moveTo('mainSheet', boomDegToSheet(28), 0.5), yap(() => G.dumenBagla(true)), note('Dümen orsaya bağlı: tekne eğleniyor.')));
    },
    gonder() { tasks.push(seq(isle('gonder', 5), varis('gonder', 6), yap(() => { if (s.gonder) { s.gonder = 0; say('Gönder çıkarıldı.', 'crew', 2.4); } else G.gonderTak(); }), isle('gonder', 1.6))); },
    onleyici() { const bag = s.L.preventer <= 0.5; if (bag && s.areaMain <= 0) { say('Bumba önleyici ana yelken açıkken bağlanır.', 'crew', 3); return; } if (bag && Math.abs(s.boom) < 20 * DEG) { say('Bumba içeride: önleyici geniş seyirde, bumba açıkken bağlanır.', 'crew', 3.5); return; } tasks.push(seq(note(bag ? 'Başüstü: bumba önleyici başa alınıyor.' : 'Başüstü: bumba önleyici çözülüyor.'), varis('onleyici', 6), (dt) => { haulLine(s, 'preventer', (bag ? 0.7 : -0.9) * dt * K); return bag ? s.L.preventer > 0.98 : s.L.preventer < 0.02; }, note(bag ? 'Bumba bağlandı: kavança atamaz.' : 'Bumba serbest.'))); },
  };
  // ---- balon ----
  const BL = ['balMandar', 'balP', 'balS', 'gonUst', 'gonAlt', 'tack'];
  G.balonSifirla = () => { for (const k of BL) s.L[k] = LINE_DEF[k].init; s.bal = balonState(); s.autoBal = true; };
  const donat = () => { const b = s.bal; for (const k of BL) s.L[k] = LINE_DEF[k].init; b.sim = !BD.balon.asim; b.hazir = true; s.gonder = 0; s.ayi = false; b.gon = b.sim ? -(Math.sign(s.boom) || s.tackSide) : 0; b.yan = Math.sign(s.boom) || s.tackSide; };
  // eğitim: balon basılı, dolu ve trimde (ders oradan başlar)
  G.balonUcur = () => { const a = s.autoMain, j = s.autoJib, b0 = s.autoBal; donat(); s.L.balMandar = 1; s.L.furl = 1; s.L.jibP = s.L.jibS = 1; Object.assign(s.bal, { disari: 1, dolu: 1, uctu: true, hazir: true }); s.L.balP = s.L.balS = 0.4; s.autoBal = s.autoMain = true; s.autoJib = false; G.settle(1800); s.autoMain = a; s.autoJib = j; s.autoBal = b0; };
  const donatSira = () => [note(BD.balon.asim ? 'Başüstü: balon torbası geldi. Tack köşesi bastona, mandar ve ıskotalar takılıyor.' : 'Başüstü: balon torbası geldi. Mandar ve ıskotalar takılıyor, gönder kalkıyor.'), isle('torba', 9), varis('torba', 6.5), bekle(2.4), yap(donat)];
  Object.assign(G.crewCmd, {
    balonDonat() {
      if (s.bal.hazir) { if (s.bal.disari > 0.02) { say('Önce balonu indir.', 'crew', 2.5); return; } tasks.push(seq(note('Başüstü: gönder iniyor, balon torbası kaldırılıyor.'), isle('torba', 8), varis('torba', 6), bekle(1.6), yap(() => G.balonSifirla()))); return; }
      tasks.push(seq(...donatSira(), note('Balon hazır. Mandarı ve ıskotaları HALATLAR çekmecesinde: istersen sen bas.')));
    },
    balon() {
      const b = s.bal, a = Math.abs(s.twa) / DEG, kn = Math.round(s.tws / KN); let t = 0;
      if (b.disari > 0.02) {      // indirme: flok açılır, ıskotalar koyverilir, balon sönünce mandar mayna edilir
        tasks.push(seq(...(b.suda ? [] : [getir(150, 132, 181, 'Balon inecek, biraz boca ediyoruz: ana yelkenin arkasında sönsün.', 'Rüzgâr arkaya gelmedi, balon inmedi.')]), note('Flok açılıyor, balon iniyor. Başüstü başa!'), isle('topla', 12), yap(() => { s.autoJib = true; }), moveTo('furl', 0, 0.5), note('Balon ıskotası koyver!'), yap(() => { s.autoBal = false; }), par(moveTo('balP', 1, 1.1), moveTo('balS', 1, 1.1)), (dt) => (t += dt) > 7 || b.dolu < 0.3, note('Balon mandarı mayna: başüstü topluyor.'), moveTo('balMandar', 0, 0.22), (dt) => (t += dt) > 40 || b.disari < 0.02, bekle(1.2), yap(() => G.balonSifirla()), b.suda ? () => true : anaGeri, note('Balon torbada, gönder yerinde.'))); return;
      }
      if (s.moored) { say('Balon seyirde, geniş apazda basılır.', 'crew', 3); return; }
      if (s.ayi || s.gonder) { s.gonder = 0; s.ayi = false; s.autoJib = true; }
      if (kn > 24) { say(`Rüzgâr ${kn} knot: balon için fazla sert.`, 'warn', 3.5); return; }
      if (s.L.preventer > 0.05) s.L.preventer = 0;
      tasks.push(seq(getir(142, 126, 158, a < 126 ? 'Balon için boca ediyoruz: rüzgâr geniş apaza gelecek, ana yelken açılıyor.' : 'Balon için biraz orsalıyoruz: rüzgâr geniş apaza gelecek.', 'Rüzgâr geniş apaza gelmedi, balon basılmadı.'), ...(b.hazir ? [] : donatSira()), yap(() => { s.autoBal = true; }), varis('direk', 5), note('Balon mandarı vira!'), moveTo('balMandar', 1, 0.34), note('Toka! Balon ıskotası kas.'), (dt) => (t += dt) > 9 || b.dolu > 0.62, note('Balon doldu. Flok sarılıyor.'), yap(() => { s.autoJib = false; }), par(moveTo('jibP', 1, 1.2), moveTo('jibS', 1, 1.2)), moveTo('furl', 1, 0.32), anaGeri, note('Balon çekiyor. Dümenci geniş apazı tutuyor.')));
    },
    balonKavanca() {
      const b = s.bal, a = Math.abs(s.twa) / DEG, y = s.twa >= 0 ? 1 : -1; if (b.disari < 0.5) return;
      const am = s.autoMain; s.autoBal = true; s.autoMain = true; let t = 0;
      tasks.push(seq(...(a < 125 ? [getir(150, 138, 181, 'Önce boca ediyoruz: balonla kavançaya geniş seyirden girilir.', 'Rüzgâr arkaya gelmedi, kavança bırakıldı.')] : []), note('Alesta kavança! Kıçı yavaşça rüzgârdan geçiriyoruz.'), isle(b.sim ? 'gonder' : 'direk', 12), yap(() => { G.pilot = { twa: 174, side: y }; }), (dt) => (t += dt) > 14 || Math.abs(s.twa) > 169 * DEG, note('Kavança!'), yap(() => { G.pilot = { twa: 168, side: -y }; t = 0; }), (dt) => (t += dt) > 16 || (s.twa * -y > 0 && s.boom * y > 0.2 && b.gec <= 0 && (b.sim ? b.gon === -y : b.yan === y)), yap(() => { G.pilot = { twa: 150, side: -y }; s.autoMain = am; if (!s.autoDumen) t = -6; else t = 0; }), (dt) => s.autoDumen || (t += dt) > 0, yap(() => { if (!s.autoDumen) G.pilot = null; }), note(b.sim ? 'Kavança tamam: gönder yeni rüzgârüstünde.' : 'Kavança tamam: balon yeni yanda.')));
    },
  });
  G.crewBusy = () => tasks.length > 0;
  // bağlıyken yelken açılınca ya da şamandıraya yaklaşırken biri başta, koçboynuzunun başında bekler
  // Ekip havaya göre giyinir: 21 knottan sert, yağışlı, sisli ya da 18°'den serin havada ceket, can yeleği, eldiven; güneş batınca gözlük çıkar.
  let yesilT = 0, yildizT = 0; G.mevsimle = () => { yesilT = yildizT = 0; };
  loadBin('yildiz.bin').then((b) => { G.yildiz = createYildizlar(scene, b); }).catch(() => {});
  let giyT = -9; const giyin = () => { if (G.t - giyT < 1.5) return; giyT = G.t; const c = G.canli && G.canli.aktif ? G.canli.V.o : null, k = s.tws / KN, serin = G.set.weather === 'firtina' || G.set.weather === 'sisli' || k > 21.5 || (ekip.kilik === 'kis' && k > 17) || (c && c.sic !== null && c.sic < 18); ekip.giy(serin ? 'kis' : 'yaz'); ekip.gozluk = G.env.sunEl > 2.5 && G.set.weather !== 'firtina' && G.set.weather !== 'sisli' ? 1 : 0; };
  const basNobeti = () => { if (!ekip || G.demo) return; if (s.moored ? s.L.halyard > 0.5 || s.L.furl < 0.5 : sandiraya()) ekip.gem.is('koc', 0.6); };
  // şamandıraya yanaşılıyor mu: yavaş, pruvası ona dönük, flok sarılı ya da boş; tramolada yanından geçerken kimse başa gitmez
  function sandiraya() { const dx = WORLD.mooring[0] - s.x, dz = WORLD.mooring[1] - s.z, d = Math.hypot(dx, dz); return s.sog < 3 * KN && d < (ekip.n < 3 ? 16 : 34) * Math.max(1, K) && Math.abs(wrapPi(Math.atan2(dx, -dz) - s.psi)) < 50 * DEG && (s.areaJib < 2 || s.luffJib > 0.6) && !Object.keys(s.kos).length && !Object.keys(s.emir).length && Math.abs(s.om) < 0.12; }

  // ders: bir yelkenliyi çatışma rotasına koyar. twb: onun rüzgâr açısı (+ sancaktan), kb: hızı, sn: kaç saniye sonra kesişilir
  G.karsi = (twb, kb, sn, gec = 0) => { const b = world.ai[0], pb = wind.dir + wind.shift - twb * DEG, v = Math.max(1.5, s.sog), q = kb * KN; Object.assign(b, { x: s.x + Math.sin(s.psi) * v * sn - Math.sin(pb) * q * sn, z: s.z - Math.cos(s.psi) * v * sn + Math.cos(pb) * q * sn, psi: pb, duz: pb, hizi: q, sp: q / clamp(wind.speed / 6, 0.4, 1.3), kT: gec, rotaT: 0, soz: 0, gizli: false, ilk: false, leg: 9000, cx: 0, cz: 0, com: 0 }); return b; };
  G.karsiBitir = () => { delete world.ai[0].duz; }; G.karsiDurum = () => { const b = world.ai[0], A = benA(), T = world.tekneA(b, wind), y = yolHakki(A, T); return { ...y, kac: () => kacis(A, T, 12 + 0.8 * (A.L + T.L), null).psi }; };
  // ---- gözcü ve yol verme: yaklaşan tekneyi, sığlığı haber verir; dümen ekipteyse kurala uyup açılır ----
  const SOZ = { motor: ['Motor çalışıyor: yelkenliye sen yol verirsin.', 'O motorla geliyor: yol senin, rotanı koru ama güvenme.'], kontra: ['Sen iskele kontrasın: yol ver, kıçından geç.', 'Sen sancak kontrasın: yol senin, rotanı koru.'], ruzgarustu: ['Sen rüzgârüstündesin: yol ver, açıl.', 'Sen rüzgâraltındasın: yol senin, rotanı koru.'], yetisen: ['Sen yetişiyorsun: yol ver, açığından geç.', 'Arkadan o yetişiyor: yol senin, rotanı koru.'] };
  const YER = (a) => { const d = Math.abs(a) / DEG, y = a >= 0 ? 'sancak' : 'iskele'; return d < 12 ? 'tam pruvada' : d < 60 ? `${y} baş omuzlukta` : d < 120 ? `${y} bordada` : `${y} kıç omuzlukta`; };
  const goz = { t: 0, sigT: -99, eski: null, don: 0, ad: new Map(), gemi: new Map() }; G.goz = goz;
  const benA = () => ({ x: s.x, z: s.z, psi: s.u > 0.3 ? s.psi + Math.atan2(s.v, s.u) : s.psi, v: Math.max(0.2, s.sog), L: BD.spec.boy, r: s.twa >= 0 ? 1 : -1, wdir: wind.dir + wind.shift, mot: s.motor.on && Math.abs(s.motor.gaz) > 0.03 });
  world.benA = () => (G.demo || !BD ? null : benA());
  function gozcu(dt) {
    goz.t -= dt; if (goz.t > 0) return; goz.t = 0.5; if (G.demo || tutorial.active || s.moored || s.sog < 0.7) { goz.eski = null; return; }
    const A = benA(), sig = (x, z) => geo.depth(x + org.x, z + org.z) < BD.spec.sc + 1.3 || geo.shore(x + org.x, z + org.z) < 18; let acil = null;
    for (const b of world.ai) {
      if (b.gizli) continue; const T = world.tekneA(b, wind), y = yolHakki(A, T), gv = 10 + 0.8 * (A.L + T.L); if (y.uz > 340 || y.t < 0 || y.t > 75 || y.d > gv) { if (y.uz > 60 && (y.t < 0 || y.d > gv * 1.6)) b.soz = 0; continue; }
      if (!acil || y.t < acil.y.t) acil = { b, T, y, gv };
      if (!b.soz && y.uz < 260) { b.soz = 1; const ben = y.veren === 'A'; say(`Gözcü: ${YER(y.kB)} yelkenli, çatışma rotası. ${G.pilot && !G.tillerHeld ? (ben ? 'Yol veriyoruz.' : 'Yol bizim, rotamızı koruyoruz.') : SOZ[y.kural][ben ? 0 : 1]}`, ben ? 'warn' : 'crew', 5.5); }
      else if (b.soz === 1 && y.veren === 'A' && y.t < 14 && !(G.pilot && !G.tillerHeld)) { b.soz = 2; say(`${boatById(b.id).ad}: "${y.kural === 'kontra' ? 'Sancak!' : 'Yol ver!'}"`, 'warn', 3); audio.event('duduk'); }
    }
    // gemiler: hızlı tekneye yol senin olsa da güvenilmez. Yaklaşınca bir, dar geçecekse bir daha haber verilir
    for (const g of gemiler.liste) {
      if (g.v < 1) continue; const T = { x: g.x - org.x, z: g.z - org.z, psi: g.psi, v: g.v, L: g.L, r: 1, wdir: wind.dir, mot: 1 }, y = yolHakki(A, T), k = goz.gemi.get(g.k) || 0; if (y.uz > 3200 || y.t < 0 || y.t > 170) continue;
      const kn = Math.round(g.v / KN), dk = y.t < 100 ? Math.round(y.t / 5) * 5 + ' saniye' : 'iki dakika', m = Math.round(y.d / 10) * 10; if (k < 1 && y.d < 500) { goz.gemi.set(g.k, 1); say(`Gözcü: ${YER(y.kB)} ${g.T.ad}, ${kn} knot. ${dk} sonra ${m < 40 ? 'tam üstümüzden' : m + ' metreden'} geçecek.${s.motor.on ? '' : ' Yol yelkenlinin ama güvenme.'}`, y.d < 160 ? 'warn' : 'crew', 5.5); }
      else if (k < 2 && y.t < 24 && y.d < 45 + g.L * 0.5) { goz.gemi.set(g.k, 2); say(`${g.T.ad[0].toLocaleUpperCase('tr') + g.T.ad.slice(1)} çok yakın! Kıçına doğru aç.`, 'warn', 4); audio.event('duduk', g.L > 90 ? 3 : 2); }
    }
    // haritada işaretli kayalık, resif, sığlık: yarım milden adıyla haber verilir
    { const y = geo.kayalik.yakin(s.x + org.x, s.z + org.z, 1000); if (y && G.t - (goz.ad.get(y.g) ?? -999) > 300) { const kb = wrapPi(Math.atan2(y.g.x - org.x - s.x, -(y.g.z - org.z - s.z)) - A.psi); if (Math.abs(kb) < 70 * DEG) { goz.ad.set(y.g, G.t); say(`Gözcü: ${YER(kb)} ${y.g.ad}, ${Math.max(50, Math.round(y.d / 50) * 50)} metre: ${y.g.soz}.`, 'warn', 5); } } }
    // kara: bu rotada kaç saniye sonra sığ
    let tk = 999; const fx = Math.sin(A.psi) * A.v, fz = -Math.cos(A.psi) * A.v; for (let u = 6; u <= 90; u += 6) if (sig(s.x + fx * u, s.z + fz * u)) { tk = u; break; }
    const ekipte = G.pilot && !G.tillerHeld && s.autoDumen;
    const agir = s.motor.on && s.sog < 4.2 * KN; if (tk < 70 && !(G.bagla && G.bagla.etkin) && !(G.gorev.aktif && G.gorev.V.oto) && G.t - goz.sigT > (agir ? 12 : 28) && (!agir || tk * A.v < 16 + BD.spec.boy)) { goz.sigT = G.t; const m = Math.round(tk * A.v / 10) * 10; say(`Gözcü: önümüz ${m} metre sonra sığ.${ekipte ? (tk < 60 ? ' Açılıyoruz.' : '') : ' Rotayı değiştir.'}`, 'warn', 4); }
    if (!ekipte || agir) { goz.eski = null; return; }
    const kac = acil && acil.y.t < 50 && (acil.y.veren === 'A' || acil.y.t < 9) ? acil : null;
    if (kac || (tk < 60 && !(G.gorev.aktif && G.gorev.V.oto))) {
      const T = kac ? kac.T : { x: 1e6, z: 1e6, psi: 0, v: 0, L: 1 }, k = kacis(A, T, kac ? kac.gv + 8 : 0, sig); if (Math.abs(wrapPi(k.psi - A.psi)) > 0.1) { if (!goz.eski && kac) goz.eski = { ...G.pilot }; const a = wrapPi(wind.dir + wind.shift - k.psi), yeni = { twa: clamp(Math.abs(a) / DEG, 38, 176), side: a >= 0 ? 1 : -1 }; if (yeni.side !== G.pilot.side) say(Math.abs(s.twa) < 90 * DEG ? 'Dümenci: alesta tramola! Tramola!' : 'Dümenci: alesta kavança! Kavança!', 'crew', 2.6); G.pilot = yeni; goz.don = 6; }
    } else if (goz.eski) {      // eski rotada yeniden çatışma çıkmayacaksa dönülür
      goz.don -= 0.5; const pe = wrapPi(wind.dir + wind.shift - goz.eski.side * goz.eski.twa * DEG), A2 = { ...A, psi: pe, r: goz.eski.side }; if (goz.don <= 0 && !acil && !world.ai.some((b) => { if (b.gizli) return false; const T = world.tekneA(b, wind), y = yolHakki(A2, T); return y.uz < 340 && y.t > 0 && y.t < 95 && y.d < 14 + 0.8 * (A.L + T.L); })) { G.pilot = goz.eski; goz.eski = null; say('Dümenci: yol verdik, eski rotaya dönüyoruz.', 'crew', 2.6); } }
  }

  // ---------------- oyun mantığı ----------------
  const simsek = G.simsek = createSimsek(G, scene); const tutorial = createTutorial(G); G.tutorial = tutorial; G.gorev = createGorev(G); const gemiler = G.gemiler = createGemiler(G, scene); { const h0 = waves.height; waves.height = (x, z, tt) => h0(x, z, tt) + gemiler.su(x, z); }      // geçen gemilerin ve teknelerin dalgası suyun kendisine eklenir: tekne, öteki tekneler ve serpinti aynı dalgayı görür
  const yunus = G.yunus = createYunus(G, scene); G.canli = createCanli(G); G.audioEv = (a, b) => audio.event(a, b); G.ses = audio; { const K = geo.marks.filter((m) => m.tur === 'saat kulesi' || m.tur === 'çan kulesi').map((m) => [m.x, geo.height(m.x, m.z) + 16, m.z, 0, m.tur === 'saat kulesi' ? 1.12 : 1]); G.canKulesi = () => { const a = G.abs(); let en = null; for (const k of K) { k[3] = Math.hypot(k[0] - a[0], k[2] - a[1]); if (!en || k[3] < en[3]) en = k; } return en; }; } G.bagla = createBagla(G); G.saat = () => (G.gorev.aktif ? G.gorev.V.saat % 24 : G.canli.aktif ? G.canli.saat() : 10.2 + G.simT / 3600);
  const v3 = new THREE.Vector3(), v3b = new THREE.Vector3(), boatMat = new THREE.Matrix4(), camTarget = new THREE.Vector3(), camPos = new THREE.Vector3(0, 6, 20);
  const ipucT = { ayi: 0, ana: 0 }; let balonIlk = null;
  let acc = 0, iblTimer = 99, iblKey = '', lastEl = 0, groundT = 0;
  const H = 1 / 120;

  // Eğitimde dümeni mürettebat tutabilir (öğrenci yalnız gösterilen halatla uğraşsın): G.pilot = { twa: derece, side: +1 | -1 }.
  // Öğrenci yekeye dokunduğu sürece dümen ondadır.
  // Seyirde "dümen mürettebatta" açıksa (s.autoDumen) dümen bırakıldığı andaki rüzgâr açısı tutulur: halatlarla uğraşırken biri dümendedir.
  G.dumenTut = () => { if (s.moored || tutorial.active) return; if (s.motor.on && s.areaMain <= 0) { G.pilot = { psi: wrapPi(s.psi + s.om * 0.9), twa: Math.abs(s.twa) / DEG, side: s.twa >= 0 ? 1 : -1 }; return; } const a = wrapPi(wind.dir - s.psi - s.om * 1.0); G.pilot = { twa: clamp(Math.abs(a) / DEG, s.areaMain > 0 || s.areaJib > 0 ? 43 : 30, 180), side: a >= 0 ? 1 : -1 }; };      // yelkenle 43°'den dar gidilmez: dümenci ölü bölgede bırakılan tekneyi yola döndürür
  // eğlendirme: dümen orsaya bağlanır; yekeye dokunulunca ya da çözülünce biter
  G.sabitDumen = 0; G.dumenBagla = (on) => { G.sabitDumen = on ? (s.twa >= 0 ? 1 : -1) : 0; if (on) G.pilot = null; };
  let facaBir = 0;
  function pilotStep() {
    if (G.sabitDumen) { if (G.tillerHeld || s.moored) G.sabitDumen = 0; else { s.rudderCmd = G.sabitDumen; return; } }
    const p = G.pilot; if (!p || G.tillerHeld || s.moored) return;
    if (p.kic) { const q = G.bagla.olc(); if (!q) return; const geri = s.u < -0.05 ? 1 : -1, ist = clamp(q.yan * 0.07 * geri, -0.35, 0.35), e = wrapPi(q.aci - ist); s.rudderCmd = clamp((e * 2.8 + s.om * 2.6) * geri, -1, 1); return; }      // kıçtan kara yanaşırken dümen ekipte: kıç yere, pruva açığa
    const e = p.psi !== undefined ? wrapPi(p.psi - s.psi) : wrapPi(s.twa - p.twa * DEG * p.side), omDes = clamp(1.3 * e, -0.4, 0.4);
    s.rudderCmd = clamp(3.5 * (omDes - s.om), -1, 1); if (s.u < -0.12) s.rudderCmd *= -1;      // tekne geri kayarken dümen ters çalışır
    // yelken rüzgârüstüne çekildi: dümenci zorlamaz, pruvayı yelkenin götürdüğü yere bırakır. Ana yelken façaysa tekne orsaya, flok façaysa rüzgâraltına döner
    const ters = (s.anaFaca || s.faca > 0.6) && !tasks.length && !tutorial.active && p.psi === undefined; facaBir = clamp(facaBir + (ters ? H / 1.5 : -H / 3), 0, 1); s.rudderCmd *= 1 - facaBir;
  }
  // rüzgârda kalmak: tekne yolunu yitirip pruvası rüzgâra takılınca ekip floku gidilecek yanın karşısında kasar (faça), pruva açılınca bırakıp yeni yanda alır
  const rk = { t: 0, soz: -99 };
  function rkAdim(dt) {
    const p = G.pilot, a = Math.abs(s.twa) / DEG, ekipte = p && p.psi === undefined && !G.tillerHeld; rk.t = !s.moored && !G.demo && !s.motor.on && !G.sabitDumen && s.areaMain > 0 && s.areaJib > 0 && a < 33 && s.sog < 0.75 && (!ekipte || p.twa > 36) && !tasks.length ? rk.t + dt : 0;
    if (rk.t < 3) return; rk.t = 0;
    if (!ekipte || !s.autoJib) { if (G.t - rk.soz > 25 && !tutorial.active) { rk.soz = G.t; say('Rüzgârda kaldın: tekne yol almıyor, dümen tutmaz. Floku bir yanda sonuna kadar kas (faça); pruva açılınca bırak, öbür yanda al.', 'info', 7); } return; }
    const y = p.side, bk = y > 0 ? 'jibS' : 'jibP', ot = y > 0 ? 'jibP' : 'jibS'; let t = 0, birak = false;
    tasks.push(seq(note(`Rüzgârda kaldık: flok faça, pruva ${y > 0 ? 'iskeleye' : 'sancağa'} açılıyor.`), yap(() => { s.autoJib = false; s.tutulan.jibP = s.tutulan.jibS = 1; }), (dt2) => { t += dt2; if (!birak) { haulLine(s, ot, -2 * dt2, 1); haulLine(s, bk, 0.8 * dt2, 1); } birak = y * s.twa > 40 * DEG || t > 16; return birak; }, (dt2) => { t += dt2; haulLine(s, bk, -2.4 * dt2, 1); return s.L[bk] > 0.9 || t > 22; }, yap(() => { s.autoJib = true; s.tutulan = {}; })));
  }
  // geçen geminin dalgası: Kelvin kolu tekneye varınca birkaç yalpa vurur (dalga yandan gelirse çok, baştan gelirse az)
  const gd = { t: 0, h: 0, y: 0, soz: -99 };
  function gemiDalgasi(dt) {
    gd.t -= dt; if (gd.t <= 0) { gd.t = 0.25; const d = gemiler.dalga(s.x + org.x, s.z + org.z); gd.h += ((d ? d.h : 0) - gd.h) * 0.35; if (d) gd.y = d.yon; if (gd.h > 0.12 && G.t - gd.soz > 60 && !G.demo) { gd.soz = G.t; say('Geçen geminin dalgası geliyor: bir yere tutun, bumbaya dikkat.', 'crew', 3.5); } }
  }
  // hazır ol: derste sıradaki halatın başında biri bekler; tramola ve kavançada ekip dönüş başlayınca flok vinçlerine geçer
  const _ho = []; function hazirOl() {
    _ho.length = 0; if (tutorial.active && G.lock) { for (const k of G.lock.keys) if (k === 'mainSheet') _ho.push(s.mainKey); else if (LINE_DEF[k]) _ho.push(k); return _ho; }
    const a = Math.abs(s.twa) / DEG, w = Math.abs(s.om) / DEG; if (s.autoJib && s.areaJib > 0 && !s.moored && w > 2.5 && s.sog > 0.8 && (((a < 38 || (a < 56 && w > 4)) && s.om * s.twa > 0) || (a > 158 && s.om * s.twa < 0))) _ho.push('jibP', 'jibS'); return _ho;
  }
  function simulate(dt) {
    acc += dt; let n = 0; s.hazirol = hazirOl(); emirler(dt); rkAdim(dt);
    while (acc >= H && n < 12) { pilotStep(); stepBoat(s, physEnv, H, G.simT); carp.adim(H, world.ai, yuzen); if (G.bagla.etkin) G.bagla.fizik(H); G.simT += H; acc -= H; n++; }
    if (n === 12) acc = 0;
    world.seyir(dt, { dir: wind.dir + wind.shift, speed: wind.speed }, s); G.gorev.adim(dt); G.canli.adim(dt); G.bagla.adim(dt); { const A = benA(); gemiler.guncelle(G.saat(), { x: s.x + org.x, z: s.z + org.z, psi: A.psi, v: A.v }, dt); gemiDalgasi(dt); }
    for (let i = 0; i < tasks.length; i++) if (tasks[i](dt)) { tasks.splice(i, 1); i--; } if (!tasks.length) for (const k in s.tutulan) { s.tutulan = {}; break; }
    // rüzgâr salınımı ve sağanak alanının sürüklenmesi
    wind.shift = (7 * Math.sin(G.simT / 47) + 4 * Math.sin(G.simT / 19 + 1.3)) * DEG;
    gOff.x = (gOff.x - Math.sin(wind.dir) * wind.speed * 0.6 * dt) % 900; gOff.z = (gOff.z + Math.cos(wind.dir) * wind.speed * 0.6 * dt) % 900;
    // olaylar
    for (const e of s.events) {
      if (e.type === 'lacka') { G.sonLacka = { key: e.key, neden: e.neden, t: s.cekT }; audio.event('kos'); }
      else if (e.type === 'kanca') say(`Başüstü: ${e.n}. camadanın ön yakası boyunduruğa takıldı. Şimdi mandarı ger, sonra camadan halatını kas.`, 'crew', 4.5);
      else if (e.type === 'tack') { if (!s.moored) { say('Tramola', 'ok', 1.8); audio.event('tack'); } }
      else if (e.type === 'gybe') { say(e.power > 0.75 ? 'Kavança! Bumba sert geçti' : 'Kavança', e.power > 0.75 ? 'warn' : 'ok', 2.2); audio.event('gybe', e.power); }
      else if (e.type === 'anaFaca') { if (!tutorial.active && !tasks.length) say('Ana yelken rüzgârüstünde, ters dolu: tekne yavaşlıyor, rotadan çıkıyor.', 'warn', 4); }
      else if (e.type === 'flokFaca') { if (!tutorial.active && !tasks.length) say('Flok faça: tekne yavaşlıyor, pruva rüzgâraltına düşüyor.', 'warn', 4); }
      else if (e.type === 'balondoldu') { audio.event('balon', Math.min(1, e.aws / 8)); if (balonIlk !== s.bal) { balonIlk = s.bal; say('Balon doldu.', 'ok', 1.8); } }
      else if (e.type === 'balonsondu') { if (!tasks.length) say({ ters: 'Balon ters doldu: rüzgâr öbür yana geçti.', orsa: 'Balon söndü: çok orsaladın, boca et.', gonder: 'Balon söndü: gönder fazla kıçta, rüzgârüstü ıskotayı boşla.', iskota: 'Balon söndü: balon ıskotasını kas.' }[e.neden], 'warn', 3.5); }
      else if (e.type === 'balonsuda') say('Balon suya düştü! Mandar çok hızlı boşlandı; ekip güverteye topluyor.', 'warn', 5);
      else if (e.type === 'balonindi') { if (!tasks.length) { say('Balon torbada.', 'crew', 2); } }
      else if (e.type === 'gondergec') { if (!tasks.length) say('Başüstü: gönder öbür yana alınıyor.', 'crew', 2.4); }
      else if (e.type === 'gondertakildi') { if (!tasks.length) say('Gönder yeni rüzgârüstünde.', 'crew', 2); }
      else if (e.type === 'bros') say('Broş! Dümen tutmuyor: balon ıskotasını boşla, sonra boca et.', 'warn', 4.5);
      else if (e.type === 'ayibozuldu') { s.gonder = 0; say('Rüzgâr kıçtan ayrıldı: ekip ayı bacağını bozdu, flok rüzgâraltında.', 'warn', 4); }
      tutorial.event(e);
    }
    s.events.length = 0;
    // yelkenci ipuçları: flok ana yelkenin arkasında söndüyse ayı bacağı; bir ıskota boşlanınca bumbayı öbürü tutuyorsa onu da boşla
    if (!G.demo && !tutorial.active && !s.moored) {
      if (s.gonder && s.areaJib <= 0) s.gonder = 0;
      ipucT.ayi = s.ort > 0.6 && s.areaJib > 0 && !s.autoJib ? ipucT.ayi + dt : Math.min(ipucT.ayi, 0); if (ipucT.ayi > 5) { ipucT.ayi = -90; const y = s.boom > 0 ? -1 : 1; say(`Flok ana yelkenin arkasında söndü. Ayı bacağı için ${YAN(-y)} flok ıskotasını boşla, ${YAN(y)} flok ıskotasını kas; dolunca boşla.`, 'info', 7); }
    }
    if (Math.abs(s.x) > 600 || Math.abs(s.z) > 600) rebase();
    siper += (siperT - siper) * Math.min(1, dt / 5); fetchT -= dt; if (fetchT <= 0) { fetchT = 1.5; updateSea(false); }
    gozcu(dt); for (const q of yuzen) carp.samandira(q, dt);
    // sığ su uyarısı. Oturma ve çarpma catisma.js'dedir. Derinlik ölçüm değil: kıyıya uzaklıktan ve kıyının dikliğinden türetilir.
    {
      const ax = s.x + org.x, az = s.z + org.z, fxh = Math.sin(s.psi) * K, fzh = -Math.cos(s.psi) * K, draft = BD.spec.sc - 0.1;
      const sdc = geo.shore(ax, az);
      if (sdc < -2) {           // karada (kayıttan dönüş, harita değişikliği): en yakın suya çık
        const gx = geo.shore(ax + 8, az) - geo.shore(ax - 8, az), gz = geo.shore(ax, az + 8) - geo.shore(ax, az - 8), gl = Math.hypot(gx, gz) || 1, push = Math.min(60, 4 - sdc);
        s.x += gx / gl * push; s.z += gz / gl * push; s.u = s.v = 0;
      } else if (sdc < 400) {
        const dep = Math.min(geo.depth(ax, az), geo.depth(ax + fxh * 3.4, az + fzh * 3.4), geo.depth(ax - fxh * 3.2, az - fzh * 3.2));
        if (dep < draft + (G.bagla.etkin ? 0.45 : 2.2) && dep > draft && !s.moored && G.t - shoalT > 9 && s.sog > 0.5) { say('Sığ su: derinlik ' + dep.toFixed(1).replace('.', ',') + ' m', 'warn', 3); shoalT = G.t; }
      }
      // harita kenarı
      if (!geo.inside(ax, az, 1200)) {
        s.x = clamp(ax, geo.x0 + 1200, geo.x1 - 1200) - org.x; s.z = clamp(az, geo.z0 + 1200, geo.z1 - 1200) - org.z; s.u *= 0.5;
        if (G.t - edgeT > 8) { say('Haritanın kenarı: buradan öteye geçilmiyor.', 'warn', 4); edgeT = G.t; }
      }
    }
    // iz ve kayıt
    if (!G.demo && !s.moored) { trackT -= dt; if (trackT <= 0) { trackT = 20; G.track.push([Math.round(s.x + org.x), Math.round(s.z + org.z)]); if (G.track.length > 1500) G.track.splice(0, 2); } }
    saveT -= dt; if (saveT <= 0) { saveT = 15; saveVoyage(); }
    // şamandıraya yaklaşma
    const bx = s.x + Math.sin(s.psi) * BOAT.xBow * K, bz = s.z - Math.cos(s.psi) * BOAT.xBow * K;
    G.nearMooring = !s.moored && Math.hypot(bx - WORLD.mooring[0] - (WORLD.mooring.ox || 0), bz - WORLD.mooring[1] - (WORLD.mooring.oz || 0)) < 4.5 && s.sog < 2.0 * KN;      // kanca boyu, 2 knot altı
    // rota
    const c = G.course;
    if (tutorial.active) { c.running = false; c.idx = 0; }          // derste şamandıra rotası ve süre tutulmaz
    else if (!s.moored && !c.running && c.idx === 0 && s.sog > 0.8 && G.mode !== 'canli' && G.mode !== 'gorev') { c.running = true; c.t0 = G.simT; }
    if (c.running) {
      const m = c.idx < WORLD.marks.length ? WORLD.marks[c.idx] : WORLD.mooring, d = Math.hypot(s.x - m[0], s.z - m[1]);
      if (d < (c.idx < WORLD.marks.length ? 26 : 34)) {
        if (c.idx < WORLD.marks.length) { c.idx++; say(c.idx < WORLD.marks.length ? `${c.idx}. şamandıra tamam` : 'Son şamandıra tamam. Bağlama şamandırasına dön.', 'ok'); audio.event('bell'); }
        else { c.running = false; c.last = G.simT - c.t0; const best = store('best'); if (!best || c.last < best) { store('best', c.last); c.best = c.last; } else c.best = best; say(`Rota tamamlandı: ${fmtTime(c.last)}`, 'ok', 6); c.idx = 0; audio.event('bell'); }
      }
    }
    tutorial.update(dt);
  }
  const fmtTime = (t) => Math.floor(t / 60) + ':' + String(Math.floor(t % 60)).padStart(2, '0');
  G.fmtTime = fmtTime;

  function updateEnv(dt) {
    const e = G.env, k = Math.min(1, dt * 0.9);
    for (const key of ['turb', 'cloud', 'dark', 'haze', 'fog', 'fogH', 'patch', 'cov', 'rain']) if (e['_' + key] !== undefined) e[key] += (e['_' + key] - e[key]) * k;
    if (e._el !== undefined) { e.sunEl += (e._el - e.sunEl) * Math.min(1, dt * 1.2); const d = wrapPi((e._az - e.sunAz) * DEG) / DEG; e.sunAz += d * Math.min(1, dt * 1.2); }
    updateLighting(e, G.L); simsek.adim(dt, camera, e.rain, !G.started || G.paused || G.photo);
    { // güverte ıslaklığı: yağmurda bütünü birkaç saniyede ıslanır, sert denizde serpinti başı ıslatır; güneşte yavaş kurur
      const w = U.uWet.value, ry = e.rain, by = clamp((waves.hs - 0.45) / 0.9, 0, 1) * clamp((Math.abs(s.u) - 1.5) / 2.5, 0, 1);
      if (G.snap) w.set(ry, by); else { w.x += (ry - w.x) * Math.min(1, dt * (ry > w.x ? 0.3 : 0.02)); w.y += (by - w.y) * Math.min(1, dt * (by > w.y ? 0.4 : 0.03)); }
    }
    const lv = meterView(camera), eT = G.L.exposure * clamp(0.29 / Math.max(lv * G.L.exposure, 1e-6), 0.30, 1); G.lv = lv;
    if (G.snap) { U.uExposure.value = eT; G.snap = false; iblTimer = 99; } else U.uExposure.value += (eT - U.uExposure.value) * Math.min(1, dt * 1.4);
    U.uFog.value.set(e.haze, 1200, e.fog, e.fogH); U.uFog2.value.x = e.patch; U.uFog2.value.y = e.cov;
    U.uFogWind.value.set(-Math.sin(wind.dir) * 0.012, 0.002, Math.cos(wind.dir) * 0.012);
    { // bulutların kayması adım adım toplanır (rüzgâr dönünce gökteki bulutlar yer değiştirmez, yalnız gidişleri döner); gölgelendiriciler hız x süre okur
      const wx = -Math.sin(wind.dir) * 0.0035, wy = Math.cos(wind.dir) * 0.0035, q = G.simT - bulutKay.t; if (bulutKay.t < 0 || q < 0 || q > 3600) { bulutKay.x = wx * G.simT; bulutKay.y = wy * G.simT; } else { bulutKay.x += wx * q; bulutKay.y += wy * q; }
      bulutKay.t = G.simT; if (G.simT > 1) U.uCloudWind.value.set(bulutKay.x / G.simT, bulutKay.y / G.simT); else U.uCloudWind.value.set(wx, wy);
    }
    U.uCloudK.value = 0.45 * (1 - e.dark);
    if (G.yildiz && --yildizT < 0) {      // gök her yarım saniyede bir döner. Ay ve kentin ışığı sönük yıldızları örter
      yildizT = 30; const sa0 = G.saat(), saG = sa0 > 5.3 && sa0 < 20.4 ? 22.6 + G.simT / 3600 : sa0, ax = s.x + org.x, az = s.z + org.z, [la, lo] = geo.toLatLon(ax, az), ms = G.canli && G.canli.aktif ? G.canli.simdi() : Date.UTC(2026, 6, 15) + (saG - 3) * 3600000, ayU = Math.max(0, U.uMoonDir.value.y) * U.uAyParlak.value;
      G.yildiz.guncelle(ms, la, lo, 1 - 0.5 * ayU, 6.1 - 1.15 * (1 - smoothstep(3000, 42000, Math.hypot(ax - 13500, az + 34000))) - 1.25 * Math.min(1, ayU * 1.6));
    }
    if (--yesilT < 0) { yesilT = 240; U.uYesil.value = G.canli && G.canli.aktif ? G.canli.yesil() : 0; }      // mevsim: canlı havada adaların otu takvime uyar
    // su rengi: açık havada Ege mavisi; kapalı ve fırtınalı havada gri yeşile döner (köpük ve tortu, dağınık ışık)
    U.uWaterAlb.value.set(lerp(0.0035, 0.0065, e.dark), lerp(0.034, 0.031, e.dark), lerp(0.090, 0.044, e.dark));
    const kn = waves.windKn;
    // Çözülemeyen kılcal dalgaların pürüzü tayftan gelir. Köpük eşiği: yüzeyin kendi üstüne sıkışma oranı (dalga burada devrilir).
    U.uAtt.value.set(waves.attB, waves.attD); U.uCapMss.value = waves.capMss; U.uFoamJ.value = 0.375 - 0.105 * smoothstep(10, 34, U.uWindKn.value);      // kırılan tepelerin oranı: 15 knotta %0,6, 22 knotta %3, 30 knotta %8 dolayı (Monahan 1980 eğrisinin iki katı, ölçümlerin üst yarısı)
    U.uHs.value = waves.hs; physEnv.seaHs = waves.hs; physEnv.seaDir = waves.seaDir;
    wvec.x = -Math.sin(wind.dir + wind.shift) * wind.speed; wvec.z = Math.cos(wind.dir + wind.shift) * wind.speed;
    U.uWindVec.value.set(-Math.sin(wind.dir + wind.shift), Math.cos(wind.dir + wind.shift)); U.uWindKn.value = kn;
    U.uGustOff.value.set(gOff.x, gOff.z);
    // ortam ışığı haritası: ışık değişince yeniden süz
    const key = Math.round(e.sunEl * 2) + '|' + Math.round(e.sunAz / 3) + '|' + Math.round(e.cloud * 20) + '|' + Math.round(e.dark * 10) + '|' + Math.round(e.turb * 4);
    iblTimer += dt;
    if ((key !== iblKey && iblTimer > 0.35) || iblTimer > 20) { if (!U.uKubbe.value) bulut.gunle(post.pass, 0, true); sky.renderEnv(post.pass); sky.refreshIBL(scene); iblKey = key; iblTimer = 0; }
  }

  function cloudShadowAt(x, z, cx, cz) {
    const kd = U.uKeyDir.value, cw = U.uCloudWind.value;
    let u = ((x - cx) / 1500 + kd.x / Math.max(kd.y, 0.12) + cw.x * G.simT) * 0.11, v = ((z - cz) / 1500 + kd.z / Math.max(kd.y, 0.12) + cw.y * G.simT) * 0.11;
    u = (u - Math.floor(u)) * 256 - 0.5; v = (v - Math.floor(v)) * 256 - 0.5;
    const xi = Math.floor(u), yi = Math.floor(v), fx = u - xi, fy = v - yi, w = (a) => (a + 256) & 255;
    const a = noiseR[w(yi) * 256 + w(xi)], b = noiseR[w(yi) * 256 + w(xi + 1)], c = noiseR[w(yi + 1) * 256 + w(xi)], d = noiseR[w(yi + 1) * 256 + w(xi + 1)];
    const n = ((a + (b - a) * fx) + ((c + (d - c) * fx) - (a + (b - a) * fx)) * fy) * 0.56 + 0.215, covT = lerp(0.80, 0.30, G.env.cloud);
    return 1 - U.uCloudK.value * smoothstep(covT, covT + 0.22, n);
  }

  // Açılış vitrini: kamera seçilen teknenin çevresinde ağır ağır döner; tekne, yazıların arasında kalan boşluğa oturtulur.
  const vit = { az: 0.62, el: 0.16, bekle: 0 };
  G.vitrin = (dx, dy) => { vit.az -= dx * 0.0075; vit.el = clamp(vit.el + dy * 0.004, 0.02, 1.15); vit.bekle = 3.5; };
  function vitrinKamera(dt) {
    const R = document.getElementById('st-orta').getBoundingClientRect(), W = innerWidth, Hh = innerHeight, yatay = W > Hh, w = yatay ? 0.46 : 0.94, h = Math.max(0.24, R.height / Hh) + (yatay ? 0.5 : 0), cy = yatay ? 0.60 : (R.top + R.height * 0.72) / Hh, cx = yatay ? 0.53 : 0.5;
    if (vit.bekle > 0) vit.bekle -= dt; else { vit.az += dt * 0.085; vit.el += (0.17 + 0.09 * Math.sin(G.t * 0.11) - vit.el) * Math.min(1, dt * 0.25); }
    const L = BD.spec.boy, tv = Math.tan(camera.fov * DEG / 2), th = tv * camera.aspect, al = Math.abs(Math.sin(vit.az)), en = L * (0.30 + 0.86 * al), dist = Math.max(en * 0.5 / (th * w), L * 0.62 / (tv * h)) * 1.06 + L * 0.18, az = s.psi + Math.PI + vit.az;
    camTarget.set(s.x, s.y * 0.5 + 0.75 * BD.spec.fb, s.z); v3.set(camTarget.x + Math.sin(az) * Math.cos(vit.el) * dist, camTarget.y + Math.sin(vit.el) * dist, camTarget.z - Math.cos(az) * Math.cos(vit.el) * dist);
    const wy = waves.height(v3.x, v3.z, G.simT) + 0.9; if (v3.y < wy) v3.y = wy;
    camPos.copy(v3); camera.position.copy(v3); camera.up.set(0, 1, 0); camera.lookAt(camTarget); camera.rotateX((2 * cy - 1) * Math.atan(tv)); camera.rotateY((2 * cx - 1) * Math.atan(th)); camera.updateMatrixWorld();
  }

  function updateCamera(dt) {
    // serbest kamera: yalnız görüntü sınamalarında (G.freeCam: konum ve bakılan nokta, mutlak koordinat)
    if (G.freeCam) { const f = G.freeCam; camera.position.set(f[0] - org.x, f[1], f[2] - org.z); camera.up.set(0, 1, 0); camera.lookAt(f[3] - org.x, f[4], f[5] - org.z); if (f[6]) camera.fov = f[6]; camera.updateMatrixWorld(); return; }
    if (G.demo) { vitrinKamera(dt); return; }
    const c = G.cam, fx = Math.sin(s.psi), fz = -Math.cos(s.psi);
    c.heading += wrapPi(s.psi - c.heading) * Math.min(1, dt * 1.4);
    if (c.mode === 'guverte') {
      // güverteden: kıçta, dümencinin arkasında ayakta duran birinin gözü. Baş ufku kısmen dengeler, tekne altında yatar
      const k = model.k || [1, 1, 1], dm = model.dum; if (ekip) v3.copy(ekip.goz); else v3.set((s.crew || 0) * dm.x, dm.y, dm.z); const ry = s.twa >= 0 ? 1 : -1; c.yan = c.yan === undefined ? -ry : c.yan + clamp(-ry - c.yan, -dt * 0.7, dt * 0.7);
      v3.set(c.yan * 0.34 / k[0], v3.y + (model.simit ? 0.10 : 0.42) / k[1], Math.min(3.46, v3.z + 1.20 / k[2])).applyMatrix4(model.root.matrixWorld); camPos.lerp(v3, Math.min(1, dt * 12));
      const az = s.psi + c.yaw - c.yan * 0.05, pt = clamp(c.pitch - 0.25, -1.1, 1.0); camera.position.copy(camPos); camera.rotation.set(-pt * 0.9 + s.pitch * 0.4, -az, -s.phi * 0.42, 'YXZ');
    } else if (c.mode === 'dumenci') {
      // göz: yekede rüzgârüstü oturakta, simitte simidin arkasında ayakta (çift simitte rüzgârüstündekinde). İnsan boyu tekneyle büyümez.
      const dm = model.dum; if (ekip) v3.copy(ekip.goz); else v3.set((s.crew || 0) * dm.x, dm.y, dm.z); v3.applyMatrix4(model.root.matrixWorld);
      camPos.lerp(v3, Math.min(1, dt * 14));
      const az = s.psi + c.yaw, pt = clamp(c.pitch - 0.25, -1.1, 1.0);
      camera.position.copy(camPos);
      camera.rotation.set(-pt * 0.9 + s.pitch * 0.5, -az, -s.phi * 0.45, 'YXZ');
    } else {
      const drone = c.mode === 'kusbakisi';
      // eğitimde kamera gösterilen parçaya odaklanır (c.focus: arma noktası adı)
      const foc = !drone && c.focus ? rig.anchor(c.focus, v3) : null;
      if (!foc) v3.set(s.x, s.y + (drone ? 2 * K : 0.37 * BD.spec.mastH), s.z);
      camTarget.lerp(v3, Math.min(1, dt * (foc ? 5 : 9)));
      const camK = Math.max(K, BD.spec.mastH / 10.6);          // çerçeve: boy ve direk yüksekliğinden büyük olana göre
      const dist = (drone ? c.dist * 3.2 : c.dist) * (foc ? K : camK), pitch = drone ? clamp(c.pitch + 0.55, 0.15, 1.5) : clamp(c.pitch, -0.08, 1.35);
      // kıçtan karada arkada rıhtım ve evler var: kamera suyun üstüne, baş tarafa geçer, tekneyi ve kenti birlikte görür; tekne açılınca ağır ağır arkaya döner
      const bq = G.bagla && G.bagla.etkin && !foc && !tutorial.active ? G.bagla.V : null, qb = bq && bq.yer && bq.asama !== 'yanas' ? bq.q || G.bagla.olc() : null, rh = qb && qb.kic < 24 && Math.abs(qb.aci) < 1.2 ? 1 : 0; c.rih = c.rih === undefined || G.snap ? rh : c.rih + clamp(rh - c.rih, -dt * 0.16, dt * 0.22); const rr = smoothstep(0, 1, c.rih);
      const az = (drone ? 0 : c.heading) + Math.PI * (1 - rr) + rr * 0.28 + c.yaw;
      // kamera karaya, evlerin içine girmez: bakış çizgisi kıyıya varmadan durur; yer kalmazsa damların üstüne çıkar
      let kes = dist, yuk = 0; if (!drone && !foc && !tutorial.active) { const hx = Math.sin(az) * Math.cos(pitch), hz = -Math.cos(az) * Math.cos(pitch); for (let q = 4; q < dist + 2; q += 2.5) if (geo.sd(camTarget.x + org.x + hx * q, camTarget.z + org.z + hz * q) < 2.5) { kes = q - 2.5; break; } if (kes < Math.min(dist, 0.9 * BD.spec.boy + 3)) { yuk = 1; kes = Math.min(dist, 0.9 * BD.spec.boy + 3); } }
      if (kes < dist - 0.01) c.kisa = true;      // kıyı yüzünden kısaldıysa yumuşak açılır; yoksa uzaklık parmağı anında izler
      c.kes = c.kes === undefined || G.snap || !c.kisa ? kes : kes < c.kes ? Math.max(kes, c.kes - dt * 60) : Math.min(kes, c.kes + dt * 14); if (kes >= dist - 0.01 && c.kes >= dist - 0.01) c.kisa = false; c.yuk = c.yuk === undefined ? yuk : c.yuk + clamp(yuk - c.yuk, -dt * 0.8, dt * 1.6);
      v3.set(camTarget.x + Math.sin(az) * Math.cos(pitch) * c.kes, camTarget.y + Math.sin(pitch) * c.kes + c.yuk * 9, camTarget.z - Math.cos(az) * Math.cos(pitch) * c.kes);
      const wy = Math.max(waves.height(v3.x, v3.z, G.simT) + 0.7, geo.height(v3.x + org.x, v3.z + org.z) + 2.5); if (v3.y < wy) v3.y = wy;
      camPos.lerp(v3, Math.min(1, dt * 10));
      camera.position.copy(camPos); camera.up.set(0, 1, 0);
      // derste bakılan nokta, kart ile kontroller arasındaki boşluğun ortasına kaydırılır (c.bias: yarım ekran yüksekliğinin kesri, + yukarı)
      if (c.bias && !drone) { v3b.copy(camTarget); v3b.y -= Math.tan(camera.fov * DEG / 2) * camPos.distanceTo(camTarget) * c.bias; camera.lookAt(v3b); } else camera.lookAt(camTarget);
    }
    camera.updateMatrixWorld();
  }
  G.camInput = (dyaw, dpitch) => { G.cam.yaw = wrapPi(G.cam.yaw + dyaw); G.cam.pitch = clamp(G.cam.pitch + dpitch, -0.6, 1.4); if (G.photo) post.resetHistory(); };
  G.camZoom = (f) => { G.cam.dist = clamp(G.cam.dist * f, G.cam.focus ? 2 : 6, 60); if (G.photo) post.resetHistory(); };
  G.nextCam = () => { const m = ['takip', 'guverte', 'dumenci', 'kusbakisi'], ad = { guverte: 'Güverteden', takip: 'Dışarıdan', dumenci: 'Dümencinin gözünden', kusbakisi: 'Kuşbakışı' }; G.cam.mode = m[(m.indexOf(G.cam.mode) + 1) % 4]; post.kesme = true; say(ad[G.cam.mode], 'info', 1.6); if (G.cam.mode === 'dumenci' || G.cam.mode === 'guverte') { G.cam.yaw = 0; G.cam.pitch = 0.2; } else { G.cam.yaw = 0.35; G.cam.pitch = 0.2; } post.resetHistory(); };
  G.setPhoto = (on) => { G.photo = on; post.photo = on; G.paused = on; if (U.uPTOn.value > 0) U.uPTOn.value = on ? 2 : 1; post.resetHistory(); };

  // kayaya çarpan dalganın serpintisi: kameraya 260 m'den yakın kayaların dalgaya bakan kenarı; dalga yönü değişince kenar yeniden bulunur
  const kd = { t: 0, L: [], k: 0, mem: new Map() }; G.kd = kd;
  function kayaDalga(dt) {
    const Hs = physEnv.seaHs; if ((kd.t -= dt) <= 0) {
      kd.t = 0.7; kd.L.length = 0; const cx = camera.position.x + org.x, cz = camera.position.z + org.z, yon = Math.round(physEnv.seaDir / 0.35) * 0.35; if (Hs < 0.18) return;
      for (const k of geo.kayalik.liste) { if (k.tepe < -0.75 || Math.abs(k.x - cx) > 300 || Math.abs(k.z - cz) > 300) continue; const d = Math.hypot(k.x - cx, k.z - cz) - k.a; if (d > 260) continue; let m = kd.mem.get(k); if (!m || Math.abs(wrapPi(m.yon - yon)) > 0.5) { if (kd.L.yeni) continue; kd.L.yeni = 1; kd.mem.set(k, m = { yon, p: geo.kayalik.kenar(k, yon, geo.shore) }); } for (const p of m.p) kd.L.push(p); }
      kd.L.yeni = 0;
    }
    const L = kd.L, N = L.length; if (!N || dt <= 0) return; const m = Math.min(N, 24); for (let i = 0; i < m; i++) {
      const p = L[kd.k = (kd.k + 1) % N], e = waves.height(p.x - org.x + p.nx * 1.5, p.z - org.z + p.nz * 1.5, G.simT), gec = G.simT - p.s; if (gec > 0.6) { p.e = e; p.s = G.simT; continue; } if (gec < 0.05) continue; const hiz = (e - p.e) / gec; p.e = e; p.s = G.simT;
      if (e > 0.10 * Hs && hiz > 0.42 * Math.sqrt(Hs) && (p.son === undefined || G.simT - p.son > 1.4)) { p.son = G.simT; particles.kayaSerpinti({ x: p.x - org.x, z: p.z - org.z, nx: p.nx, nz: p.nz }, e + 0.05, hiz * 1.1 + Hs * 0.7, wvec); }
    }
  }

  const ekipOdak = new THREE.Vector3(), ekipG = { benim: false, odak: null, kam: null, rig: null, cev: { cevre: [], hava: { gece: false, yagmur: false, gunes: true, soguk: false }, ders: false } };
  // ekibin çevresinde gördükleri: yakındaki yelkenliler ve gemiler (tekne ekseninde), hava; js/yasam.js bakışı ve uğraşı buradan seçer
  let cevT = 0; const cevHavuz = new Map(); function ekipCevre(dt) {
    if ((cevT -= dt) > 0) return; cevT = 0.25; const L = ekipG.cev.cevre, C = Math.cos(s.psi), S = Math.sin(s.psi), e = G.env, A = []; L.length = 0;
    for (const b of world.ai) { if (b.gizli) continue; const u = Math.hypot(b.x - s.x, b.z - s.z); if (u < 900) A.push([u, b, b.x - s.x, b.z - s.z, 'yelkenli', 2.5]); } for (const g of G.gemiler.liste) { const x = g.x - org.x - s.x, z = g.z - org.z - s.z, u = Math.hypot(x, z); if (u < 3500) A.push([u * 0.5, g, x, z, 'gemi', 7]); }
    A.sort((p, q) => p[0] - q[0]); for (const [u, o, x, z, tip, h] of A.slice(0, 5)) { let c = cevHavuz.get(o); if (!c) { if (cevHavuz.size > 60) cevHavuz.clear(); cevHavuz.set(o, c = { p: new THREE.Vector3(), o, tip, uz: 0 }); } c.p.set(x * C + z * S, h, z * C - x * S); c.uz = Math.hypot(x, z); c.tip = tip; void u; L.push(c); }
    Object.assign(ekipG.cev.hava, { gece: G.L.night > 0.6, yagmur: e.rain > 0.2, gunes: e.cloud < 0.5 && e.sunEl > 12, soguk: !!ekip && ekip.kilik === 'kis' }); ekipG.cev.ders = !G.started || !!(G.mode === 'egitim' && tutorial.active);
  }
  function updateVisuals(dt) {
    const root = model.root;
    root.position.set(s.x, s.y, s.z); root.rotation.set(s.pitch, -s.psi, -s.phi, 'YXZ'); root.updateMatrixWorld(true);
    boatMat.copy(root.matrixWorld);
    U.uBoatMat.value.copy(boatMat); U.uBoatInv.value.copy(boatMat).invert();
    v3.set(0, 0.434 * RIG.mastTop[1], -0.3).applyMatrix4(boatMat); U.uBoatSphere.value.set(v3.x, v3.y, v3.z, Math.max(7.4 * K, 0.62 * BD.spec.mastH + 0.9));
    U.uBoatSpeed.value = Math.abs(s.u);
    if (ekip) { const od = G.cam.focus && !G.demo && G.cam.mode === 'takip' ? rig.anchor(G.cam.focus, ekipOdak) : null; ekipG.benim = !G.demo && !G.freeCam && G.cam.mode === 'dumenci'; ekipG.odak = od ? ekipOdak : null; ekipG.kam = camera.position; ekipG.rig = rig; basNobeti(); giyin(); ekipCevre(dt); ekip.update(s, dt, G.simT, boatMat, ekipG); }
    rig.bag = G.bagla ? G.bagla.ciz() : null; rig.update(s, dt, G.simT, boatMat);
    if (!G.started) world.seyir(dt, { dir: wind.dir + wind.shift, speed: wind.speed }, s);
    yunus.update(dt, waves);
    world.update(dt, G.simT, waves, { dir: wind.dir + wind.shift, speed: wind.speed }, camera, G.L.night, s);
    if (!G.started) gemiler.guncelle(G.saat(), null, 0); gemiler.ciz(org, camera, G.L.night, dt);
    landmarks.update(G.simT, dt, camera, org, G.L.night, G.env.haze, post.internal[1]);
    particles.update(dt, G.simT, s, wvec, waves, camera, G.L.night, G.env.rain);
    kayaDalga(dt);
    model.T.inst.draw((Math.abs(s.u) / KN).toFixed(1), String(Math.round(((s.psi / DEG) % 360 + 360) % 360)).padStart(3, '0'));
    pusPsi += wrapPi(s.psi - pusPsi) * Math.min(1, dt * 2.2); for (const k of model.pusulalar) k.rotation.y = pusPsi;      // pusula kartı kuzeyde kalır, sıvısı içinde biraz geç döner
    if ((panoT -= dt) < 0) { panoT = 0.5; const de = geo.depth(s.x + org.x, s.z + org.z), ar = s.awa === undefined ? 0 : Math.round(s.awa / DEG); model.T.pano.draw((Math.abs(s.u) / KN).toFixed(1), de > 150 ? '--' : de < 100 ? de.toFixed(1) : String(Math.round(de)), ar, String(Math.round((s.aws || 0) / KN))); }
    // ışıklar
    const kd = U.uKeyDir.value, kc = U.uKeyColor.value, cs = cloudShadowAt(s.x, s.z, camera.position.x, camera.position.z), mx = Math.max(kc.x, kc.y, kc.z, 1e-5);
    sun.position.set(s.x + kd.x * 60, s.y + kd.y * 60, s.z + kd.z * 60); sun.target.position.set(s.x, s.y, s.z); sun.target.updateMatrixWorld();
    sun.color.setRGB(kc.x / mx, kc.y / mx, kc.z / mx); sun.intensity = mx * cs;
    const night = G.L.night, em = G.set.feat.emissive ? 1 : 0;
    // Seyir fenerleri denizde çatışmayı önleme kurallarına göre: yelkenle yol alırken borda fenerleri (kırmızı/yeşil) ve
    // pupa feneri yanar, direk tepesindeki beyaz fener yalnız şamandırada/demirde. Gündüz hepsi sönük.
    const under = s.moored ? 0 : 1, lamp = night * em;
    if (s.moored) v3.set(0, RIG.mastTop[1] + 0.1, RIG.mastTop[2]); else v3.set(model.sternLight[0], model.sternLight[1], model.sternLight[2] + 0.12);
    v3.applyMatrix4(boatMat); mastLight.position.copy(v3); mastLight.intensity = lamp * (s.moored ? 0.45 : 0.07);
    v3b.set(0, 1.5, 0.9).applyMatrix4(boatMat); cabinLight.position.copy(v3b); cabinLight.intensity = night * 0.16 * em;
    { // fener kesimleri: borda fenerleri pruvadan kendi bordasının 112,5 derecesine, pupa feneri arkadaki 135 dereceye görünür
      const bx = camera.position.x - s.x, bz = camera.position.z - s.z, ba = Math.atan2(bx * Math.cos(s.psi) + bz * Math.sin(s.psi), bx * Math.sin(s.psi) - bz * Math.cos(s.psi)) / DEG, ic = (x, a, b) => smoothstep(a - 3, a + 1, x) * (1 - smoothstep(b - 1, b + 3, x)), g = ic(ba, -1, 112.5), r = ic(-ba, -1, 112.5);
      model.M.navR.emissiveIntensity = lamp * 1.2 * under * r; model.M.navG.emissiveIntensity = lamp * 1.2 * under * g; model.M.navW.emissiveIntensity = lamp * 0.9 * under * (1 - ic(ba, -112.5, 112.5)); } model.M.navA.emissiveIntensity = lamp * 0.9 * (1 - under);
    model.M.glass.emissiveIntensity = night * 0.05 * em; model.M.inst.emissiveIntensity = (0.9 - night * 0.84) * em; model.M.pano.emissiveIntensity = night * 0.05 * em; model.M.pusula.emissiveIntensity = night * 0.035 * em;
    model.M.ropeHL.emissiveIntensity = (2.0 + 1.3 * Math.sin(G.t * 6.5)) * (1 - 0.55 * night);          // eğitimde gösterilen halat nabız gibi parlar
    const pp = U.uPLPos.value, pc = U.uPLCol.value, on = night > 0.02 && em ? 1 : 0;
    pp[0].set(v3.x, v3.y, v3.z, on); pc[0].set(0.18, 0.17, 0.145).multiplyScalar(night * (s.moored ? 1 : 0.4));
    v3.set(-0.07, 1.6, -3.9).applyMatrix4(boatMat); pp[1].set(v3.x, v3.y, v3.z, on * under); pc[1].set(0.11, 0.0045, 0.002).multiplyScalar(night);
    v3.set(0.07, 1.6, -3.9).applyMatrix4(boatMat); pp[2].set(v3.x, v3.y, v3.z, on * under); pc[2].set(0.002, 0.095, 0.015).multiplyScalar(night);
    pp[3].set(world.lampPos.x, world.lampPos.y, world.lampPos.z, on); pc[3].set(1, 0.92, 0.7).multiplyScalar((world.lampGlow || 0) * 40 * em);
    const ms = WORLD.marks.map((m, i) => [Math.hypot(m[0] - s.x, m[1] - s.z), i]).sort((a, b) => a[0] - b[0]);
    for (let k = 0; k < 2; k++) { const m = WORLD.marks[ms[k][1]], blink = (Math.floor(G.simT + ms[k][1] * 0.37) % 3 === 0) ? 1 : 0; pp[4 + k].set(m[0], 1.7, m[1], on); pc[4 + k].set(1.6, 1.1, 0.15).multiplyScalar(night * blink * em); }
    // Teknenin köpüğü ve karışmış suyu: hızdan, yatmadan ve düşmeden. Ölçü Froude sayısıdır (hız / kök(g x su hattı boyu)):
    // 0,2'nin altında tekne suyu sessizce yarar; gövde hızına (0,4) yaklaşırken kıç aynalığın ve dümenin ardı köpürür, pruvada
    // dalga kırılır. Yatınca rüzgâraltı borda suya gömülür ve orada da köpük çıkar. Kaynaklar dardır; iz haritada yayılır ve söner.
    const fx = Math.sin(s.psi), fz = -Math.cos(s.psi), rx = Math.cos(s.psi), rz = Math.sin(s.psi), sp = Math.abs(s.u), st = water.stamps;
    const Fn = sp / Math.sqrt(9.81 * 0.84 * BD.spec.boy), lee = s.phi >= 0 ? 1 : -1, hl = Math.abs(s.phi);
    const kS = smoothstep(0.15, 0.40, Fn), kQ = smoothstep(0.24, 0.42, Fn), kB = smoothstep(0.27, 0.42, Fn);
    st[0].set(s.x - fx * 3.7 * K, s.z - fz * 3.7 * K, 0.85 * K, kS * 0.85);                                   // dümen ve aynalık ardı
    st[1].set(s.x + (-fx * 3.3 + rx * 0.7) * K, s.z + (-fz * 3.3 + rz * 0.7) * K, 0.42 * K, kQ * 0.5);          // omuzluklar: akış gövdeden ayrılır
    st[2].set(s.x + (-fx * 3.3 - rx * 0.7) * K, s.z + (-fz * 3.3 - rz * 0.7) * K, 0.42 * K, kQ * 0.5);
    st[3].set(s.x + (fx * 3.7 + rx * 0.28) * K, s.z + (fz * 3.7 + rz * 0.28) * K, 0.42 * K, kB * 0.6);          // pruva dalgası
    st[4].set(s.x + (fx * 3.7 - rx * 0.28) * K, s.z + (fz * 3.7 - rz * 0.28) * K, 0.42 * K, kB * 0.6);
    const kL = Math.max(smoothstep(0.24, 0.52, hl) * smoothstep(0.18, 0.36, Fn) * 0.55, clamp(Math.abs(s.v) / Math.sqrt(K) / 1.2, 0, 1) * 0.5);
    st[5].set(s.x + (fx * 0.4 + rx * lee * 1.05) * K, s.z + (fz * 0.4 + rz * lee * 1.05) * K, 0.9 * K, kL);     // rüzgâraltı borda (yatma, düşme)
    const near = world.ai.map((b, i) => [b.gizli ? 1e6 : Math.hypot(b.x - s.x, b.z - s.z), i]).sort((a, b) => a[0] - b[0]);
    for (let k = 0; k < 2; k++) { const b = world.ai[near[k][1]]; st[6 + k].set(b.x - Math.sin(b.psi) * 3.7 * b.k, b.z + Math.cos(b.psi) * 3.7 * b.k, 0.7 * b.k, near[k][0] < 110 ? 0.6 : 0); }
    for (let k = 0; k < 2; k++) if (yunus.damga[k].w > 0.03) st[7 - k].copy(yunus.damga[k]);      // yunusun suya girip çıktığı yer köpürür
    audio.update(G, dt, camera);
  }

  // Teknelerin iz dalgaları için kaynaklar (ocean.js, WakeField): her tekne taşırdığı hacim kadar bir çukurla suyu iter.
  // Oyuncunun teknesi ve çevresindeki en yakın yapay tekneler; uzaktakiler alana yavaşça girer ve çıkar.
  // Hacim: yüklü deplasman (boş ağırlığın 1,35 katı: mürettebat, su, yakıt, kumanya) / deniz suyu yoğunluğu.
  const _wl = [], WAKE_X = +((/[?&]wake=([\d.]+)/.exec(location.search) || [])[1] || 1);      // sınama: izi büyütüp yerini ve biçimini görmek için
  function wakeSources() {
    const fx = Math.sin(s.psi), fz = -Math.cos(s.psi), lwl = 0.84 * BD.spec.boy, L = 80 * K;
    _wl.length = 0;
    _wl.push([s.x + org.x + fx * 0.25 * K, s.z + org.z + fz * 0.25 * K, fx, fz, BD.spec.dep * 1.35 / 1025 * WAKE_X, 0.12 * lwl, 0.22 * BD.spec.en, 0.28 * lwl, 0]);
    for (let i = 0; i < world.ai.length && _wl.length < 5; i++) {
      const b = world.ai[i], d = Math.hypot(b.x - s.x, b.z - s.z); if (b.gizli || d > 0.38 * L) continue;
      const w = 1 - smoothstep(0.30 * L, 0.38 * L, d);
      _wl.push([b.x + org.x, b.z + org.z, Math.sin(b.psi), -Math.cos(b.psi), 1.98 * b.k * b.k * b.k * w, 0.77 * b.k, 0.56 * b.k, 1.8 * b.k, 1 + i]);
    }
    waves.setWake(K, _wl, s.x, s.z);
  }

  // ---------------- döngü ----------------
  let last = performance.now(), fpsAcc = 0, fpsN = 0, slowT = 0, fastT = 0, lockT = 4;
  // Kare hızı denetimi. Açılışta çok hafif yükle ekranın gerçek tazeleme aralığı ölçülür: tarayıcı kareleri 30'a
  // sabitlemişse (düşük güç modu) hedef 30 olur, yoksa 60. Hedef tutmuyorsa önce iç çözünürlük, o da yetmezse
  // kalite düzeyi iner; toparlanınca geri çıkar. Elle seçilen kalite düzeyine dokunulmaz.
  const QORDER = ['ultra', 'yuksek', 'dengeli'], probeDt = [];
  let refresh = 60, probeN = 0, probeT0 = 0, lastRaw = 0, ceilS = 9, ceilT = 0, capT = 0, upT = 0, upTries = 0;
  let boostT = 0, boostWatch = 0, boostCeil = 9, boostCeilT = 0;
  probing = !G.manualLoop;
  function probeFrame(now) {
    const d = now - lastRaw; lastRaw = now; probeN++;
    if (probeN === 4) probeT0 = now;                       // ilk kareler gölgelendirici derlemesiyle geçer, sayılmaz
    if (probeN > 22 && d > 2 && d < 100) probeDt.push(d);
    if (probeDt.length >= 36 || (probeT0 && now - probeT0 > 3000)) {
      probeDt.sort((a, b) => a - b);
      refresh = G.set.kare === 30 || (probeDt.length >= 12 && probeDt[probeDt.length >> 1] > 26) ? 30 : 60;
      probing = false; dynScale = maxScale; applyQuality(false); post.resetHistory(); lockT = 3; G.stats.refresh = refresh;
      document.body.classList.add('ready');
    }
  }
  function adaptQuality(fps) {
    const lim = refresh === 30 ? [25.5, 28.5] : [41, 56], qi = QORDER.indexOf(G.set.quality), floor = dynScale <= 0.421;
    if (fps < lim[0]) { slowT++; fastT = 0; } else if (fps > lim[1]) { fastT++; slowT = 0; } else { slowT = 0; fastT = 0; }
    ceilT -= 1;
    // 60 hedefinde en düşük ayarda bile kare hızı 30'da çakılıysa tarayıcı sınırlıyordur: hedefi 30 yap, kaliteyi geri ver
    if (refresh === 60 && floor && (G.qualityLock || qi === 2) && fps > 27.5 && fps < 31.5) { if (++capT >= 3) { refresh = 30; capT = 0; G.set.quality = userQ; applyQuality(false); dynScale = maxScale; ceilS = 9; resize(); slowT = fastT = 0; lockT = 3; G.stats.refresh = 30; return; } } else capT = 0;
    if (refresh === 30 && fps > 40) { if (++upT >= 2) { refresh = 60; upT = 0; G.stats.refresh = 60; } } else upT = 0;
    // Yükseltme denemesi: kare hızı hedefte çakılıysa iç çözünürlük bir basamak artar. Artıştan sonraki saniyelerde hız azıcık
    // bile düşerse geri alınır ve o basamak dört dakika yeniden denenmez. Böylece ekran kartının kaldırdığı en keskin görüntüde durulur.
    boostCeilT -= 1;
    if (boostWatch > 0) {
      boostWatch--;
      if (fps < refresh * 0.955) { boostCeil = dynScale; boostCeilT = 240; dynScale = Math.max(maxScale, dynScale - 0.06); resize(); boostWatch = 0; boostT = 0; slowT = fastT = 0; lockT = 2; return; }
    }
    if (slowT >= 2 && !floor) { ceilS = dynScale; ceilT = 60; dynScale = Math.max(0.42, Math.min(dynScale - 0.08, dynScale * Math.sqrt(clamp(fps / (refresh * 0.93), 0.4, 1))));      // hız ne kadar düşükse o kadar büyük adım: birkaç saniyede yerine oturur
      resize(); slowT = 0; lockT = 2; }
    else if (slowT >= 4 && floor && !G.qualityLock && qi < 2) {
      const pr0 = outPR; G.set.quality = QORDER[qi + 1]; applyQuality(false);
      dynScale = clamp(0.42 * pr0 / outPR, 0.42, maxScale); ceilS = 9; resize(); slowT = 0; lockT = 3;
      say(`Akıcılık için görüntü kalitesi "${QUALITY[G.set.quality].ad}" düzeyine alındı (Menü › Grafik).`, 'info', 5);
    }
    else if (fastT >= 5 && dynScale < maxScale && (dynScale + 0.05 < ceilS || ceilT <= 0)) { dynScale = Math.min(maxScale, dynScale + 0.05); resize(); fastT = 0; lockT = 3; }
    else if (fastT >= 8 && dynScale >= maxScale && !G.qualityLock && qi > QORDER.indexOf(userQ) && upTries < 1) {
      // düşürülmüş düzeyde uzun süre rahatsa bir kez üst düzeyi yeniden dene (iç çözünürlük aynı kalarak)
      const pr0 = outPR, s0 = dynScale; upTries++; G.set.quality = QORDER[qi - 1]; applyQuality(false);
      dynScale = clamp(s0 * pr0 / outPR, 0.42, maxScale); ceilS = 9; resize(); fastT = 0; lockT = 4;
    }
    else if (dynScale >= maxScale - 1e-3 && dynScale < topScale - 1e-3 && G.set.quality === userQ && fps > refresh * 0.977) {
      if (++boostT >= 6 && (dynScale + 0.06 < boostCeil - 1e-3 || boostCeilT <= 0)) { dynScale = Math.min(topScale, dynScale + 0.06); resize(); boostT = 0; boostWatch = 5; lockT = 3; }
    } else boostT = 0;
  }
  G.adapt = adaptQuality; G.adaptState = () => ({ refresh, dynScale: +dynScale.toFixed(2), q: G.set.quality, outPR, userQ, probing, boostCeil: +boostCeil.toFixed(2) });
  function frame(now) {
    if (G.set.kare === 30 && !G.manualLoop && !probing && G.started && now - last < 27) { requestAnimationFrame(frame); return; }      // video düzeni: iki ekran tazelemesinde bir kare
    const rawDt = Math.min(1, Math.max(0.001, (now - last) / 1000)), dtReal = Math.min(0.05, rawDt); last = now;      // benzetim adımı sınırlı, kare hızı ölçümü gerçek süreyle
    if (probing) probeFrame(now);
    G.t += dtReal;
    if (G.gorev.vardiya) { G.gorev.kare(dtReal); ui.update(dtReal, camera); lockT = 3; if (!G.manualLoop) requestAnimationFrame(frame); return; }      // vardiyada ekranda yalnız harita var: sahne çizilmez
    if (G.started && !G.paused) simulate(dtReal);
    U.uTime.value = G.simT;
    wakeSources();
    waves.update(G.paused ? 0 : dtReal, G.simT);
    if (!G.paused) water.updatePatterns(dtReal, U.uWindVec.value.x, U.uWindVec.value.y);
    const gokBastan = G.snap; updateEnv(dtReal);
    if (!G.photo) updateVisuals(G.paused ? 0 : dtReal);
    updateCamera(dtReal);
    if (G.sarsma > 0.01) { const w = G.sarsma * 0.05, q = G.simT * 47; camera.position.x += Math.sin(q) * w; camera.position.y += Math.sin(q * 1.31 + 1) * w; camera.rotateZ(Math.sin(q * 0.83) * w * 0.25); camera.updateMatrixWorld(); G.sarsma *= Math.exp(-dtReal * 5); }      // çarpmanın sarsıntısı
    relief.update(camera.position.x + org.x, camera.position.z + org.z, org, G.manualLoop || !G.ready || relief.cold(camera.position.x + org.x, camera.position.z + org.z));
    flora.update(camera, org, !G.started || G.manualLoop || flora.cold(camera, org));
    shore.update(camera, org, !G.started || G.manualLoop || shore.cold(camera, org));
    towns.update(G.freeCam ? camera.position.x + org.x : s.x + org.x, G.freeCam ? camera.position.z + org.z : s.z + org.z, org, G.manualLoop ? 2 : G.started ? 0 : 1, camera);
    post.begin(camera);
    terrain.update(camera, org);
    water.updateGrid(camera);
    if (!G.paused) water.updateWake(post.pass, s.x, s.z, dtReal);
    bulut.gunle(post.pass, dtReal * (U.uKalite.value > 1.5 ? 0.5 : 1), gokBastan); sky.renderEnv(post.pass);
    golge.ciz(U.uRTOn.value > 0.5 ? ekip : null, U.uKeyDir.value); post.render(scene, camera, boatMat);
    ui.update(dtReal, camera);
    // kare hızı ölçümü
    fpsAcc += rawDt; fpsN++;
    if (fpsAcc >= 1) {
      G.fps = fpsN / fpsAcc; fpsAcc = 0; fpsN = 0; lockT -= 1;
      if (G.started && !G.photo && !probing && lockT <= 0 && !G.manualLoop) adaptQuality(G.fps);
      G.stats.scale = dynScale; G.stats.particles = particles.count;
    }
    if (!G.manualLoop) requestAnimationFrame(frame);
  }
  G.particles = particles; G.camSnap = () => { G.cam.rih = G.cam.kes = G.cam.yuk = undefined; const root = model.root; root.position.set(s.x, s.y, s.z); root.rotation.set(s.pitch, -s.psi, -s.phi, 'YXZ'); root.updateMatrixWorld(true); G.cam.heading = s.psi; for (let i = 0; i < 6; i++) updateCamera(0.2); post.resetHistory(); };
  G.setScale = (v) => { probing = false; dynScale = v; maxScale = Math.max(maxScale, v); resize(); post.resetHistory(); };
  G.adim = (dt) => { G.t += dt; simulate(dt); U.uTime.value = G.simT; waves.update(dt, G.simT); updateVisuals(dt); ui.update(dt, camera); };      // sınama: sahne çizilmeden bir kare (ekip yürür, halat bekler)
  let ffN = 0; G.ff = (secs, seyrek) => elsiz(() => { const n = Math.round(secs * 60); for (let i = 0; i < n; i++) { simulate(1 / 60); if (seyrek && ++ffN % 20) continue; wakeSources(); waves.update(seyrek ? 1 / 3 : 1 / 60, G.simT, true); } });      // seyrek: uzun sınamada deniz yüzeyi üçte bir saniyede bir yenilenir
  G.U = U; G.frame = frame; G.waves = waves; G.camera = camera; G.renderer = renderer; G.post = post; G.world = world; G.water = water; G.terrain = terrain; G.relief = relief; G.flora = flora; G.shore = shore; G.towns = towns; G.landmarks = landmarks; G.rebase = rebase; G.jumpTo = jumpTo; G.rig = rig; G.model = model; G.waves = waves; G.camera = camera;
  G.apply = { weather: applyWeather, time: applyTime, wind: applyWind, features: applyFeatures, quality: applyQuality };
  G.saveSettings = () => store('set', Object.assign({}, G.set, { quality: userQ }));      // otomatik düşürülen düzey değil, seçilen düzey saklanır

  // kayıtlı ayarlar
  const sv = store('set');
  if (sv) { Object.assign(G.set.feat, sv.feat || {}); for (const k of ['weather', 'time', 'windKn', 'windDir', 'quality', 'gor', 'kare', 'tillerMode', 'sound', 'boat']) if (sv[k] !== undefined) G.set[k] = sv[k]; }
  if (saved && saved.set) Object.assign(G.set, saved.set);
  G.course.best = store('best');
  jumpTo(HOME[0], HOME[1]);
  applyWeather(true); applyTime(true); applyWind(true); applyQuality(); applyFeatures();
  applyBoat(G.set.boat);                                             // açılışta seçili tekne
  await step('Mürettebat tekneye biniyor…'); ekip = await ekipSoz; await halkSoz; if (ekip) ekip.attach(model); G.ekip = ekip;
  placeSailing(); s.autoJib = s.autoTune = s.autoMain = true;       // açılış ekranının arkasında tekne seyirde görünür
  elsiz(() => { for (let i = 0; i < 240; i++) stepBoat(s, physEnv, H, 0); });
  s.events.length = 0;
  const ui = initUI(G);
  G.ui = ui;
  camTarget.set(s.x, 0.37 * BD.spec.mastH, s.z); updateEnv(1); updateVisuals(0.016); updateCamera(1); camPos.copy(camera.position);
  await step('Gölgelendiriciler derleniyor…');
  G.started = true;
  frame(performance.now());
  G.ready = true;
  if (!probing) document.body.classList.add('ready'); else setTimeout(() => document.body.classList.add('ready'), 4000);
  // yeniden yayınlamada durumu koru
  try { window.claude?.hot?.snapshot?.(() => ({ set: G.set })); } catch (e) { /* yok */ }
}

function fail(e) {
  const el = document.getElementById('load-step');
  if (el) {
    el.textContent = 'Açılamadı: ' + (e && e.message ? e.message : e) + ' Yeniden denemek için buraya dokun.'; el.classList.add('err');
    el.style.pointerEvents = 'auto'; el.addEventListener('click', () => location.reload(), { once: true });
  }
  window.__simError = String(e && e.stack ? e.stack : e);
}
const go = (data) => boot(data).catch(fail);
if (window.claude?.hot?.ready) window.claude.hot.ready(go); else go(window.claude?.hot?.data ?? {});
