// Deniz durumu: rüzgârın ürettiği dalga tayfından kurulan yüzey (hesap çekirdeği: ocean.js).
// Bu dosya çekirdeği oyuna bağlar: rüzgâr ve açık su mesafesinden deniz durumunu verir, her karenin dalga alanlarını dokulara
// yükler, tekne fiziğine aynı alanlardan su yüksekliği verir. Hesap, varsa arka plan iş parçacıklarında (telefonun boşta duran
// işlemci çekirdeklerinde) yapılır; ana iş parçacığı yalnız sonucu ekran kartına yükler. İşçi açılamazsa aynı kod burada çalışır.
import { THREE, uni } from './lib.js';
import { OceanCore, CASC, NOC, LEVELS, MIXA, TAU, WAKE, texLen, seaState, sampleHeight } from './ocean.js';

const frac = (v) => v - Math.floor(v);
const GEOM = CASC.map((C, c) => C.geom ? c : -1).filter((c) => c >= 0);

export function createWaves(opts = {}) {
  const gfx = !!THREE && opts.gfx !== false;
  const W = { hs: 0, seaDir: 0, lamP: 10, windKn: 10, mss: 0, capMss: 0.003, fetch: 1e12, swellK: 1, att: null, ox: 0, oz: 0, mode: 'sync', sync: !!opts.sync, frames: 0, lat: 0 };
  const core = new OceanCore();
  const phys = new Array(NOC).fill(null), curP = new Array(NOC + 1).fill(null), curT = new Array(NOC + 1).fill(null), tData = new Float64Array(NOC + 1).fill(-1e9);
  const st = { kn: 10, fetch: 1e12, swellK: 1, dir: Math.PI };
  let instant = true, seq = 0, lastT = -1e9, lastSeq = -1;

  // ---- dokular ve uniform'lar ----
  const texD = [], texP = [], O = [], M = [];
  // aniso: eğik bakışta süzme kalitesi. Uzun dalgalarda yüksek (ufka doğru sırtlar seçilsin), ince çırpıntıda kapalı (ekran kartına yük;
  // seçilemeyen çırpıntı zaten pürüze dönüşür).
  function mkTex(N, aniso = 1) {
    const z = new Uint16Array(texLen(N));
    const t = new THREE.DataTexture(z.subarray(0, N * N * 4), N, N, THREE.RGBAFormat, THREE.HalfFloatType);
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = false; t.anisotropy = aniso;
    setMips(t, z, N); return t;
  }
  function setMips(t, buf, N) {
    let o = 0, w = N;
    for (let l = 0; l < LEVELS; l++) { const len = w * w * 4; t.mipmaps[l] = { data: buf.subarray(o, o + len), width: w, height: w }; o += len; w >>= 1; }
    t.image.data = t.mipmaps[0].data; t.needsUpdate = true;
  }
  for (let c = 0; c < NOC; c++) { O.push(gfx ? new THREE.Vector4() : null); M.push(gfx ? new THREE.Vector4() : null); }
  if (gfx) {
    for (let c = 0; c < NOC; c++) { texD[c] = mkTex(CASC[c].N, [4, 2, 1, 1][c]); uni('uOcD' + c, texD[c]); if (CASC[c].geom) { texP[c] = mkTex(CASC[c].N); uni('uOcP' + c, texP[c]); } }
    uni('uOcO', O); uni('uOcW', M);
    texD[WAKE.C] = mkTex(WAKE.N, 2); uni('uWkD', texD[WAKE.C]); uni('uWkO', new THREE.Vector4(0, 0, 1 / WAKE.L0, WAKE.N / WAKE.L0)); uni('uWkC', new THREE.Vector4(0, 0, 0.34 * WAKE.L0, 0.42 * WAKE.L0));
  }
  const U_wkO = gfx ? uni('uWkO').value : null, U_wkC = gfx ? uni('uWkC').value : null;
  // tekne izi: kaynaklar (mutlak konum) ve çizimde kullanılacak çevre
  const wk = { K: 1, src: new Float64Array(WAKE.SRC * WAKE.MAXSRC), ids: [] };
  let wkOn = false;
  function syncWake() {
    if (!gfx) return;
    const L = WAKE.L0 * wk.K, h = 0.5 / WAKE.N;
    U_wkO.set(frac(W.ox / L) + h, frac(W.oz / L) + h, 1 / L, WAKE.N / L);
  }
  function syncOrigin() {
    if (!gfx) return;
    for (let c = 0; c < NOC; c++) {
      const C = CASC[c], h = 0.5 / C.N, v = [0, 0, 0, 0];
      for (let r = 0; r < 2; r++) { const q = Math.min(r, C.copies - 1); v[2 * r] = frac((C.rc[q] * W.ox - C.rs[q] * W.oz) / C.L) + h; v[2 * r + 1] = frac((C.rs[q] * W.ox + C.rc[q] * W.oz) / C.L) + h; }
      O[c].set(v[0], v[1], v[2], v[3]);
      M[c].set((C.fa + C.qa[0] * W.ox + C.qa[1] * W.oz) % TAU, (C.fb + C.qb[0] * W.ox + C.qb[1] * W.oz) % TAU, 0, 0);
    }
    syncWake();
  }

  // ---- çıktıyı devral: fizik dizileri ve dokular. Artık kullanılmayan tamponlar geldiği yere geri verilir. ----
  function give(o) { if (!o || curP[o.c] === o || curT[o.c] === o) return; if (o.src) o.src.back.push(o); else core.recycle(o); }
  function apply(o) {
    const c = o.c, oldP = curP[c], oldT = curT[c];
    if (o.phys) { curP[c] = o; phys[c] = o.phys; }
    if (o.tex2 && gfx) { curT[c] = o; setMips(texD[c], o.tex2, c === WAKE.C ? WAKE.N : CASC[c].N); if (o.tex1) setMips(texP[c], o.tex1, CASC[c].N); }
    give(oldP); if (oldT !== oldP) give(oldT);
    give(o);                                    // hiçbir yere bağlanmadıysa
  }
  function takeStats(s) { W.hs = s.hs; W.capMss = s.cap; W.mss = s.mss[0] + s.mss[1] + s.mss[2] + s.mss[3] + s.cap; W.mssC = s.mss; W.bs = s.bs; }

  // ---- arka plan işçileri ----
  const workers = [];
  let wState = W.sync || !gfx || typeof Worker === 'undefined' ? 'off' : 'starting', wT0 = 0;
  function killWorkers(why) { for (const o of workers) { try { o.w.terminate(); } catch (e) { /* zaten kapalı */ } } workers.length = 0; wState = 'off'; W.mode = 'sync'; W.workerErr = why; }
  if (wState === 'starting') {
    try {
      wT0 = performance.now();
      for (const mine of [[0, 3, WAKE.C], [1, 2]]) {
        const o = { w: new Worker(new URL('./oceanworker.js', import.meta.url), { type: 'module' }), mine, ok: false, busy: false, pending: null, back: [], sent: 0 };
        o.w.onmessage = (e) => {
          const d = e.data;
          if (d.type === 'ready') { o.ok = true; if (workers.every((x) => x.ok)) wState = 'on'; }
          else if (d.type === 'frame') { o.busy = false; W.lat += (performance.now() - o.sent - W.lat) * 0.1; o.pending = d; }
        };
        o.w.onerror = (e) => killWorkers(String(e && e.message || 'işçi hatası'));
        o.w.postMessage({ type: 'init', mine });
        workers.push(o);
      }
    } catch (e) { killWorkers(String(e && e.message || e)); }
  }

  // dir: dalgaların gittiği yön (rad, pusula)
  W.setDirection = function (dir) { W.seaDir = dir; if (st.dir !== dir) { st.dir = dir; seq++; } };
  // Rüzgâr hızından deniz durumu. fetch: rüzgârüstündeki açık su mesafesi (m). swellK: ölü denizin payı (0..1).
  W.setWind = function (kn, inst, fetch, swellK) {
    W.windKn = kn;
    if (fetch !== undefined) W.fetch = fetch;
    if (swellK !== undefined) W.swellK = swellK;
    if (st.kn !== kn || st.fetch !== W.fetch || st.swellK !== W.swellK) { st.kn = kn; st.fetch = W.fetch; st.swellK = W.swellK; seq++; }
    const ss = seaState(kn, W.fetch, W.swellK);
    W.lamP = ss.lamP; W.hsT = ss.hs;
    if (inst) { instant = true; seq++; W.attKur && W.attKur(0); }
  };
  // canlı kip: ölü denizin gittiği yön (radyan), dalga boyu (m), rüzgâr denizinin ölçüme oranı. null: olağan
  W.setSwell = function (o) { const y = o ? o.yon : undefined, l = o ? o.boy : 0, k = o ? o.oran : 1; if (st.sY !== y || st.sL !== l || st.hsK !== k) { st.sY = y; st.sL = l; st.hsK = k; seq++; } };
  // Tekne izi kaynakları. K: oyuncunun teknesinin ölçeği (alanın boyunu belirler). list: [x, z, baş yönü x, baş yönü z, taşırdığı
  // hacim, boyuna yayılım, enine yayılım, boyuna aralık, kimlik] dizileri (mutlak konum, ilk sıra oyuncu). cx, cz: oyuncunun görüntü
  // eksenindeki konumu (iz yalnız onun çevresinde çizilir).
  W.setWake = function (K, list, cx, cz) {
    const n = Math.min(list.length, WAKE.MAXSRC);
    if (wk.K !== K) { wk.K = K; syncWake(); if (gfx) { U_wkC.z = 0.34 * WAKE.L0 * K; U_wkC.w = 0.42 * WAKE.L0 * K; } }
    wk.ids.length = n;
    for (let q = 0; q < n; q++) { for (let i = 0; i < WAKE.SRC; i++) wk.src[q * WAKE.SRC + i] = list[q][i]; wk.ids[q] = list[q][WAKE.SRC]; }
    if (gfx) { U_wkC.x = cx; U_wkC.y = cz; }
    wkOn = n > 0;
  };
  // görüntü başlangıcı (kayan merkez): dalga alanları mutlak konuma göre örneklenir
  W.setOrigin = function (ox, oz) { W.ox = ox; W.oz = oz; syncOrigin(); };

  // Bir kare. syncNow: sonucu hemen iste (hızlı ileri sarma ve sınamalar): yalnız fizik alanları hesaplanır.
  W.attB = 0.22; W.attD = 260;      // kıyıda sönme: uzun deniz 260 metrede 0,22'ye iner; limanın iki metrelik çırpıntısı rıhtıma kadar sürer
  W.attF = (sd) => { const q = clampS((sd - 8) / (W.attD - 8)); return W.attB + (1 - W.attB) * q * q * (3 - 2 * q); };
  const clampS = (x) => Math.max(0, Math.min(1, x));
  W.attKur = (dt) => { const b = 0.22 + 0.48 * (1 - clampS((W.lamP - 3) / 11)), d = Math.max(30, Math.min(260, 10 * W.lamP)), k = dt > 0 ? Math.min(1, dt / 6) : 1; W.attB += (b - W.attB) * k; W.attD += (d - W.attD) * k; };
  W.update = function (dt, t, syncNow) {
    W.attKur(Math.max(1e-4, dt));
    // işçilerden gelen kareler
    for (const o of workers) if (o.pending) {
      const d = o.pending; o.pending = null; W.frames++; o.got = true;
      for (const r of d.out) { r.src = o; if (d.t >= tData[r.c]) { tData[r.c] = d.t; apply(r); } else o.back.push(r); }
      takeStats(d.stats);
    }
    if (wState === 'starting' && performance.now() - wT0 > 6000) killWorkers('işçi başlamadı');
    if (wState === 'on') for (const o of workers) if (o.busy && performance.now() - o.sent > 3000) { killWorkers('işçi yanıt vermedi'); break; }
    const same = t === lastT && seq === lastSeq;                       // duraklatılmış: aynı an yeniden hesaplanmaz
    if (wState === 'on' && !syncNow && !W.sync) {
      W.mode = 'worker';
      if (same) return;
      const lead = Math.min(0.05, Math.max(0.004, dt));
      for (const o of workers) {
        if (o.busy) continue;
        const back = o.back; o.back = [];
        const tr = []; for (const b of back) { b.src = null; if (b.phys) tr.push(b.phys.buffer); if (b.tex1) tr.push(b.tex1.buffer); if (b.tex2) tr.push(b.tex2.buffer); }
        o.busy = true; o.sent = performance.now();
        o.w.postMessage({ type: 'frame', t: t + lead, dt, st, instant: instant || !o.primed, back, wk: wkOn ? wk : null }, tr);
        o.primed = true;
      }
      instant = false; lastT = t; lastSeq = seq;
      if (workers.every((o) => o.got)) return;                         // işçilerin ilk kareleri gelene dek aşağıdaki eşzamanlı yol çalışır
    }
    if (same && !syncNow && curT[0]) return;
    core.setState(st, instant); instant = false;
    const out = core.step(dt, t, gfx && !syncNow, wkOn ? wk : null);
    for (const o of out) { o.src = null; tData[o.c] = t; apply(o); }
    takeStats(core.stats); lastT = t; lastSeq = seq;
  };
  // su yüksekliği (fizik için): çizilen yüzeyle aynı alanlardan
  W.height = function (x, z) {
    const a = W.att ? W.att(x, z) : 1;
    return sampleHeight(phys, x + W.ox, z + W.oz, a);
  };
  W.info = () => ({ mode: W.mode, wState, frames: W.frames, lat: +W.lat.toFixed(2), err: W.workerErr || null });
  // sınama için: iz alanının en büyük yüksekliği (m) ve çizim çevresi
  W.wakeInfo = () => {
    const o = curT[WAKE.C]; if (!o) return null;
    const d = o.tex2, n = WAKE.N * WAKE.N; let mx = 0;
    for (let i = 0; i < n; i++) { const h = d[4 * i + 3], e = (h >> 10) & 31, m = h & 1023, v = e === 0 ? m * Math.pow(2, -24) : (1 + m / 1024) * Math.pow(2, e - 15); if (v > mx) mx = v; }
    return { max: +mx.toFixed(3), K: wk.K, n: wk.ids.length, on: wkOn, O: gfx ? U_wkO.toArray().map((v) => +v.toFixed(4)) : null, C: gfx ? U_wkC.toArray().map((v) => +v.toFixed(1)) : null };
  };
  W.setDirection(Math.PI);
  W.setWind(12, true);
  syncOrigin();
  W.update(0.016, 0, true);
  return W;
}

// ---- gölgelendirici parçaları (ölçek sabitleri ocean.js'ten üretilir: çizim ve fizik aynı sayıları kullanır) ----
const f = (v) => { const s = (+v).toPrecision(9); return /[.e]/.test(s) ? s : s + '.0'; };
const m2 = (c, s) => `mat2(${f(c)}, ${f(s)}, ${f(-s)}, ${f(c)})`;
let consts = `uniform vec4 uOcO[${NOC}]; uniform vec4 uOcW[${NOC}];\nuniform sampler2D uWkD; uniform vec4 uWkO; uniform vec4 uWkC; uniform vec2 uAtt;\nfloat wkMask(vec2 p) { return 1.0 - smoothstep(uWkC.z, uWkC.w, length(p - uWkC.xy)); }\n`;
for (let c = 0; c < NOC; c++) {
  const C = CASC[c];
  consts += `const float OC_IL${c} = ${f(1 / C.L)}; const float OC_TX${c} = ${f(C.texel)};\n`;
  if (C.copies === 2) consts += `const mat2 OC_RA${c} = ${m2(C.rc[0], C.rs[0])}; const mat2 OC_RB${c} = ${m2(C.rc[1], C.rs[1])};\n`
    + `float ocMix${c}(vec2 p) { return 0.5 + ${f(MIXA)} * sin(dot(vec2(${f(C.qa[0])}, ${f(C.qa[1])}), p) + uOcW[${c}].x) * sin(dot(vec2(${f(C.qb[0])}, ${f(C.qb[1])}), p) + uOcW[${c}].y); }\n`;
}
// köşe gölgelendiricisi: yer değiştirme (x kayması, yükseklik, z kayması). spacing: ızgara aralığı; ondan kısa dalgalar süzülür.
let vert = consts + GEOM.map((c) => `uniform sampler2D uOcP${c};`).join(' ') + `\nvec3 ocDisp(vec2 p, float spacing, float att) {\n  vec3 d = vec3(0.0); float l;\n`;
for (const c of GEOM) {
  vert += `  l = max(log2(spacing * ${f(1 / CASC[c].texel)}) + 1.0, 0.0);\n  if (l < ${f(LEVELS - 1)}) {\n`;
  if (CASC[c].copies === 2) vert += `    float m = ocMix${c}(p);\n    vec3 a = textureLod(uOcP${c}, (OC_RA${c} * p) * OC_IL${c} + uOcO[${c}].xy, l).xyz, b = textureLod(uOcP${c}, (OC_RB${c} * p) * OC_IL${c} + uOcO[${c}].zw, l).xyz;\n`
    + `    a.xz = a.xz * OC_RA${c}; b.xz = b.xz * OC_RB${c};\n    d += (sqrt(m) * a + sqrt(1.0 - m) * b) * (1.0 - smoothstep(${f(LEVELS - 2)}, ${f(LEVELS - 1)}, l));\n`;
  else vert += `    d += textureLod(uOcP${c}, p * OC_IL${c} + uOcO[${c}].xy, l).xyz * (1.0 - smoothstep(${f(LEVELS - 2)}, ${f(LEVELS - 1)}, l));\n`;
  vert += `  }\n`;
}
// teknenin izi: kıyı sönümüne girmez
vert += `  d *= att;\n  float wm = wkMask(p);\n  if (wm > 0.001) d.y += textureLod(uWkD, p * uWkO.z + uWkO.xy, max(log2(spacing * uWkO.w) + 1.0, 0.0)).a * wm;\n  return d;\n}\n`;
// piksel gölgelendiricisi: eğim (xy), sıkışma (z), piksel altında kalan dalgaların eğim varyansı (w).
// gk: sağanak çarpanı (yalnız kısa dalgalara uygulanır: rüzgâr sertleşince çırpıntı saniyeler içinde büyür).
function fragC(c, last) {
  const C = CASC[c], g = c >= 2 ? 'gk * ' : '', g2 = c >= 2 ? 'gk * gk * ' : '';
  if (C.copies === 1) return `  { vec4 a = texture(uOcD${c}, p * OC_IL${c} + uOcO[${c}].xy);\n    r.xyz += ${g}a.xyz; r.w += ${g2}max(a.w - dot(a.xy, a.xy), 0.0); }\n`;
  return `  { float m = ocMix${c}(p), wa = sqrt(m), wb = sqrt(1.0 - m);\n    vec4 a = texture(uOcD${c}, (OC_RA${c} * p) * OC_IL${c} + uOcO[${c}].xy), b = texture(uOcD${c}, (OC_RB${c} * p) * OC_IL${c} + uOcO[${c}].zw);\n`
    + `    r.xy += ${g}(wa * (a.xy * OC_RA${c}) + wb * (b.xy * OC_RB${c})); r.z += ${g}(wa * a.z + wb * b.z);\n`
    + `    r.w += ${g2}(m * max(a.w - dot(a.xy, a.xy), 0.0) + (1.0 - m) * max(b.w - dot(b.xy, b.xy), 0.0)); }\n`;
}
let frag = consts + CASC.map((_, c) => `uniform sampler2D uOcD${c};`).join(' ') + `\nvec2 ocInce; float ocInceV;      // en ince kırışıkların payı: tekne ve yelken yansıması bunları eğim değil bulanıklık olarak alır\nvec4 ocWaves(vec2 p, float gk, float att) {\n  vec4 r = vec4(0.0);\n`;
for (let c = 0; c < NOC; c++) frag += (c === NOC - 1 ? '  ocInce = r.xy;\n' : '') + fragC(c);
frag += `  ocInce = (r.xy - ocInce) * att; ocInceV = gk * gk * att * att * max(textureLod(uOcD${NOC - 1}, vec2(0.5), 12.0).w, 0.0);\n`;
// (doku koşulsuz okunur: dallanmanın içinde türev tanımsızdır, yanlış kademe seçilir)
frag += `  r.xyz *= att; r.w *= att * att;\n  r.xyz += texture(uWkD, p * uWkO.z + uWkO.xy).xyz * wkMask(p);\n  return r;\n}\n`;
// köpük haritası için: yalnız sıkışma (ilk üç ölçek), verilen kademede
let comp = consts + [0, 1, 2].map((c) => `uniform sampler2D uOcD${c};`).join(' ') + `\nfloat ocComp(vec2 p, float texel, float att) {\n  float r = 0.0, l;\n`;
for (let c = 0; c < 3; c++) {
  const C = CASC[c];
  comp += `  l = max(log2(texel * ${f(1 / C.texel)}), 0.0);\n`;
  if (C.copies === 1) comp += `  r += textureLod(uOcD${c}, p * OC_IL${c} + uOcO[${c}].xy, l).z;\n`;
  else comp += `  { float m = ocMix${c}(p); r += sqrt(m) * textureLod(uOcD${c}, (OC_RA${c} * p) * OC_IL${c} + uOcO[${c}].xy, l).z + sqrt(1.0 - m) * textureLod(uOcD${c}, (OC_RB${c} * p) * OC_IL${c} + uOcO[${c}].zw, l).z; }\n`;
}
comp += `  r *= att;\n  r += textureLod(uWkD, p * uWkO.z + uWkO.xy, 0.0).z * wkMask(p);\n  return r;\n}\n`;
export const OCEAN_VERT_GLSL = vert, OCEAN_FRAG_GLSL = frag, OCEAN_COMP_GLSL = comp;
export const OC_UNIS = ['uOcO', 'uOcW', 'uWkD', 'uWkO', 'uWkC', 'uAtt', ...CASC.map((_, c) => 'uOcD' + c), ...GEOM.map((c) => 'uOcP' + c)];
