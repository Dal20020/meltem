// Ses. Gerçek kayıtlar (gövdede ve akıntıda su, kıyıda dalga, rüzgâr, yağmur, gök gürültüsü, dizel, martı, çan, cırcır böceği, rıhtımda kalabalık)
// ve fizik modelinden üretilmiş vuruşlar (vinç tırnağı, direğe vuran mandar, yapraklayan bez, bumba, zincir, düdük, güvertede ayak): assets/ses.bin,
// üreten betik tools/assets/ses.py, kaynaklar assets/NOTICE.txt. Dinleyen kameradır: ses yönüne göre sağa sola, uzaklığa göre kısılır ve boğuklaşır.
import { loadBin } from './assets.js';
import { clamp, smoothstep } from './lib.js';

const NM = 0.5144;
export function createAudio() {
  let ctx = null, ana = null, giris = null, sessiz = false, iste = false, N = null;
  const B = {}, D = {}, T = { vinc: 0, halat: 0, kos: 0, slap: 1.5, vur: 0, gull: 5, direk: 1, mast: 0.6, kiyi: 0, yelA: 0, yelF: 0, yelB: 0, adim: 0, gok: 12, son: 0 };
  const K = { x: 0, y: 2, z: 0, rx: 1, rz: 0 }, DG = { sd: 9999, px: 0, pz: 0, urb: 0, veg: 0, hs: 0.2, sakin: 0 };      // kamera; çevre (yarım saniyede bir okunur)
  let halatV = 0, halatY = 0, inle = 0, basV = 0, saatOnce = -1, motT = 0, marsT = 0;
  const rnd = (a, b) => a + Math.random() * (b - a), tgt = (p, v, tc = 0.15) => { try { p.setTargetAtTime(v, ctx.currentTime, tc); } catch (e) { /* ses yok */ } };

  function gurultu(sn, pembe) {
    const n = Math.floor(ctx.sampleRate * sn), b = ctx.createBuffer(1, n, ctx.sampleRate), d = b.getChannelData(0); let b0 = 0, b1 = 0, b2 = 0;
    for (let i = 0; i < n; i++) { const w = Math.random() * 2 - 1; if (pembe) { b0 = 0.99765 * b0 + w * 0.0990460; b1 = 0.96300 * b1 + w * 0.2965164; b2 = 0.57000 * b2 + w * 1.0526913; d[i] = (b0 + b1 + b2 + w * 0.1848) * 0.22; } else d[i] = w; }
    return b;
  }
  const pan = () => { const p = ctx.createStereoPanner ? ctx.createStereoPanner() : null; return p; };
  function bagla(src, f0, tip = 'lowpass', q = 0.7) { const f = ctx.createBiquadFilter(), g = ctx.createGain(), p = pan(); f.type = tip; f.frequency.value = f0; f.Q.value = q; g.gain.value = 0; src.connect(f); f.connect(g); if (p) { g.connect(p); p.connect(giris); } else g.connect(giris); return { f, g, p, src }; }
  function gur(buf, tip, f, q) { const s = ctx.createBufferSource(); s.buffer = buf; s.loop = true; const o = bagla(s, f, tip, q); s.start(0, Math.random() * buf.duration); return o; }

  // döngü: istenince kurulur, üç saniye susunca sökülür (telefon boşuna çalışmasın). id: aynı kaydın ikinci kopyası için
  function dongu(ad, v, o = {}) {
    const id = o.id || ad, q = B[ad]; let d = D[id]; if (!q) return;
    if (!d) { if (v < 0.0025) return; const s = ctx.createBufferSource(); s.buffer = q.b; s.loop = true; s.loopStart = q.a; s.loopEnd = q.a + q.p; d = D[id] = bagla(s, 18000); d.sus = 0; s.playbackRate.value = o.hiz || 1; s.start(0, q.a + Math.random() * q.p); }
    d.iste = v; tgt(d.g.gain, v < 0.0012 ? 0 : v, o.tc || 0.18); if (o.hiz) tgt(d.src.playbackRate, o.hiz, o.tc || 0.18); tgt(d.f.frequency, o.lp || 18000, 0.2); if (d.p) tgt(d.p.pan, clamp(o.pan || 0, -0.9, 0.9), 0.2);
  }
  function supur(dt) { for (const id in D) { const d = D[id]; if (d.iste < 0.0012) { d.sus += dt; if (d.sus > 3) { try { d.src.stop(); } catch (e) { /* yok */ } if (d.p) d.p.disconnect(); d.g.disconnect(); delete D[id]; } } else d.sus = 0; } }
  // tek vuruş. o: hiz, pan, lp, hp, gec (s), bas ve sure (kaydın bir parçası)
  let acik = 0;
  function cal(ad, v, o = {}) {
    const q = B[ad]; if (!q || sessiz || v < 0.002 || acik > 26) return; const t = ctx.currentTime + (o.gec || 0), s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = q.b; s.playbackRate.value = o.hiz || 1; g.gain.value = v; let u = s;
    if (o.hp) { const f = ctx.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = o.hp; u.connect(f); u = f; } if (o.lp && o.lp < 15000) { const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = o.lp; f.Q.value = 0.5; u.connect(f); u = f; }
    u.connect(g); const p = o.pan ? pan() : null; if (p) { p.pan.value = clamp(o.pan, -0.95, 0.95); g.connect(p); p.connect(giris); } else g.connect(giris);
    if (o.sure) { const e = t + o.sure / (o.hiz || 1); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + 0.012); g.gain.setValueAtTime(v, Math.max(t + 0.013, e - 0.05)); g.gain.linearRampToValueAtTime(0, e); s.start(t, o.bas || 0, o.sure + 0.02); } else s.start(t); acik++; s.onended = () => { acik--; g.disconnect(); if (p) p.disconnect(); };
  }
  const SEC = {}, sec = (ad, n, a = 0) => { let k; do k = a + ((Math.random() * n) | 0); while (n > 1 && k === SEC[ad]); SEC[ad] = k; return ad + k; };      // aynı vuruş art arda gelmesin
  // dünyadaki bir noktanın kameraya göre yönü ve uzaklığı; uzakta tizler havada kaybolur
  const yer = (x, y, z) => { const dx = x - K.x, dy = y - K.y, dz = z - K.z, d = Math.hypot(dx, dy, dz); return { d, pan: d > 0.5 ? (dx * K.rx + dz * K.rz) / d * clamp(d / 5, 0.25, 1) * 0.85 : 0, lp: 17000 / (1 + d / 170) }; };

  async function yukle() {
    try {
      const b = await loadBin('ses.bin'), n = new DataView(b).getUint32(0, true), bas = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n)));
      for (const ad of Object.keys(bas).sort((a, c) => bas[a][1] - bas[c][1])) { const q = bas[ad], o = 4 + n + q[0]; try { B[ad] = { b: await new Promise((r, j) => { const p = ctx.decodeAudioData(b.slice(o, o + q[1]), r, j); if (p && p.catch) p.catch(j); }), p: q[3] || 0, a: q[4] || 0 }; } catch (e) { /* bu ses çalınmaz, öbürleri sürer */ } }
    } catch (e) { /* ses paketi inmedi: oyun sessiz sürer */ }
  }

  // çevre: kıyının uzaklığı ve yönü, yerleşim, bitki örtüsü
  function cevre(G) {
    const g = G.geo, a = G.abs(), d = g.sd(a[0], a[1]), e = 30, gx = g.sd(a[0] + e, a[1]) - g.sd(a[0] - e, a[1]), gz = g.sd(a[0], a[1] + e) - g.sd(a[0], a[1] - e), l = Math.hypot(gx, gz) || 1, ix = -gx / l, iz = -gz / l, D1 = Math.max(0, d) + 45;
    DG.sd = Math.max(0, d); DG.px = ix * d; DG.pz = iz * d; DG.urb = d < 1500 ? g.urban(a[0] + ix * D1, a[1] + iz * D1) : 0; DG.veg = d < 1500 ? g.veg(a[0] + ix * (D1 + 60), a[1] + iz * (D1 + 60)) : 0; DG.hs = G.waves ? G.waves.hs : 0.3; DG.sakin = d < 400 ? g.enclosure(a[0], a[1]) : 0;
  }
  const api = {
    // kullanıcı dokununca açılır (tarayıcı ancak o zaman izin verir)
    start(on) {
      sessiz = !on; iste = true;
      if (ctx) { try { ctx.resume(); } catch (e) { /* yok */ } tgt(ana.gain, sessiz ? 0 : 0.9, 0.1); return; }
      try {
        const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return; ctx = new AC(); ana = ctx.createGain(); ana.gain.value = sessiz ? 0 : 0.9; giris = ctx.createGain(); giris.gain.value = 1.55;
        const sk = ctx.createDynamicsCompressor(); sk.threshold.value = -14; sk.knee.value = 12; sk.ratio.value = 5; sk.attack.value = 0.004; sk.release.value = 0.22; giris.connect(sk); sk.connect(ana); ana.connect(ctx.destination);
        const bz = gurultu(2.7, false), pm = gurultu(4.3, true); N = { esinti: gur(pm, 'bandpass', 420, 0.5), kopuk: gur(pm, 'bandpass', 2600, 0.45), hisir: gur(bz, 'bandpass', 3000, 0.7), tel: [0.0052, 0.0078, 0.0125].map((c) => ({ c, n: gur(bz, 'bandpass', 400, 26) })), egz: gur(pm, 'lowpass', 240, 0.8) };
        const lo = ctx.createOscillator(), lg = ctx.createGain(); lo.type = 'sawtooth'; lo.frequency.value = 21; lg.gain.value = 0; lo.connect(lg); lg.connect(N.egz.g.gain); lo.start(); N.egzO = lo; N.egzG = lg; ctx.resume(); yukle();
      } catch (e) { ctx = null; }
    },
    mute(m) { sessiz = m; if (ctx) tgt(ana.gain, m ? 0 : 0.9, 0.1); },
    // uygulama arka plana geçince ses durur; öne gelince (ya da ilk dokunuşta) sürer
    hidden(h) { if (!ctx) return; try { if (h) ctx.suspend(); else ctx.resume(); } catch (e) { /* yok */ } },
    wake() { if (ctx && ctx.state !== 'running' && !document.hidden) { try { ctx.resume(); } catch (e) { /* yok */ } } },
    update(G, dt, cam) {
      if (!ctx || !N || sessiz) return; dt = Math.min(dt, 0.1); const s = G.s, e = G.env;
      if (cam) { const m = cam.matrixWorld.elements; K.x = cam.position.x; K.y = cam.position.y; K.z = cam.position.z; const l = Math.hypot(m[0], m[2]) || 1; K.rx = m[0] / l; K.rz = m[2] / l; }
      T.kiyi -= dt; if (T.kiyi <= 0) { T.kiyi = 0.5; cevre(G); }
      const AB = G.abs(), AX = AB[0] - s.x, AZ = AB[1] - s.z;      // dünya koordinatından görüntü eksenine
      const aws = s.aws, tws = G.wind.speed, sp = Math.abs(s.u), T0 = yer(s.x, 0.8, s.z), yak = 1 / (1 + Math.max(0, T0.d - 4) / 9), SX = Math.cos(s.psi), SZ = Math.sin(s.psi), nokta = (x, y, z) => yer(s.x + SX * x - SZ * z, y, s.z + SZ * x + SX * z), LB = G.BD && G.BD.spec ? G.BD.spec.boy : 7.6, gece = G.L.night, sg = Math.min(1, DG.hs / 0.5);
      // ---- su: dururken gövdeyi yalar, yürürken akar; pruva daldıkça kabarır ----
      basV += (clamp((s.dpitch || 0) * -4, -0.5, 1.2) - basV) * Math.min(1, dt * 6); const bs = Math.max(0, basV), pr = nokta(0, 0.3, -LB * 0.42), kc = nokta(0, 0.1, LB * 0.5);
      dongu('su', yak * (0.10 + 0.34 * sg) * (1 - smoothstep(0.5, 2.6, sp)) + 0.02 * yak, { lp: 9000 * yak + 1500 });
      dongu('akis', yak * clamp(Math.pow(sp / 3.6, 1.35), 0, 1.25) * 0.50 * (1 + 0.55 * bs), { hiz: 0.70 + 0.085 * sp, lp: (1300 + sp * 1500) * (0.4 + 0.6 * yak), pan: T0.d > 12 ? T0.pan : kc.pan * 0.3 });
      tgt(N.kopuk.g.gain, yak * 0.30 * smoothstep(1.4, 5.0, sp) * (1 + 0.9 * bs) + 0.07 * smoothstep(12, 30, tws / NM), 0.12); tgt(N.kopuk.f.frequency, 2100 + 220 * sp); if (N.kopuk.p) tgt(N.kopuk.p.pan, pr.pan * 0.5);
      T.slap -= dt; if (T.slap <= 0) { T.slap = rnd(0.5, 2.4) / (0.5 + sg); cal('carpinti', yak * rnd(0.03, 0.10) * (0.4 + sg), { hiz: rnd(0.9, 1.7), lp: rnd(900, 2600), pan: rnd(-0.6, 0.6), sure: rnd(0.25, 0.6) }); }
      // baş dalgaya vurunca: tok gümbürtü, suyun yarılması, ardından güverteye düşen serpinti
      T.vur -= dt; if (s.slam > 0.28 && T.vur <= 0) { const g = Math.min(1, s.slam); T.vur = 0.8; cal('bumba', yak * (0.10 + 0.40 * g), { hiz: 0.80 - 0.12 * g, lp: 700 }); cal('carpinti', yak * (0.14 + 0.5 * g), { hiz: 0.9 - 0.25 * g, pan: pr.pan }); if (g > 0.45) cal('carpinti', yak * 0.28 * g, { hiz: 1.7, hp: 1500, gec: rnd(0.28, 0.45), pan: rnd(-0.4, 0.4) }); }
      // ---- rüzgâr: gerçek kayıt, kulakta esinti, arma tellerinin sesi (St = 0,2: f = 0,2 V / çap) ----
      dongu('ruzgar', clamp(Math.pow(aws / 14, 1.5), 0, 1.2) * 0.62, { hiz: 0.85 + 0.025 * aws, tc: 0.35 }); tgt(N.esinti.g.gain, Math.min(0.42, 0.010 + 0.17 * Math.pow(aws / 12, 1.8)), 0.3); tgt(N.esinti.f.frequency, 260 + aws * 40, 0.3);
      for (const q of N.tel) { tgt(q.n.g.gain, 0.055 * Math.pow(Math.max(0, aws - 7) / 9, 2) * (q.c < 0.006 ? 1 : q.c < 0.01 ? 0.8 : 0.5) * (0.4 + 0.6 * yak), 0.3); tgt(q.n.f.frequency, 0.2 * aws / q.c, 0.25); }
      // ---- yapraklayan yelken: her çırpış ayrı bir vuruş; büyük yelken ağır ve tok, küçük hızlı ve kuru ----
      const cirp = (ad, l, alan, x, y, z, kalin) => { const g = clamp(l, 0, 1) * Math.min(1, aws / 8); T[ad] -= dt * (3.2 + aws * 0.42) * (kalin ? 0.8 : 1.15) * (0.35 + 0.65 * g); if (g < 0.06 || T[ad] > 0) return; T[ad] = rnd(0.55, 1.5); const p = nokta(x, y, z); cal(sec('yelken', 4, kalin && alan > 16 ? 4 : 0), 0.62 * Math.pow(g, 1.3) * rnd(0.45, 1) * (0.3 + 0.7 * yak), { hiz: rnd(0.85, 1.18) * (kalin ? 1 : 1.08), pan: p.pan, lp: p.lp }); };
      const yan = Math.sin(s.boom || 0); if (s.areaMain > 0.5) cirp('yelA', s.luffMain, s.areaMain, yan * 1.5, 4.5, 0.5, true); if (s.areaJib > 0.5) cirp('yelF', s.luffJib, s.areaJib, yan * 1.2, 3.0, -LB * 0.3, false); if (s.bal && s.bal.disari > 0.3) cirp('yelB', 1 - s.bal.dolu, 30, 0, 5, -LB * 0.5, true);
      tgt(N.hisir.g.gain, 0.020 * yak * Math.min(1, aws / 8) * Math.max(s.areaMain > 0 ? s.luffMain : 0, s.areaJib > 0 ? s.luffJib : 0), 0.1);
      // ---- halat: yük altında vinç tırnağı, boşta elden kayan halat, koyverirken inleyen kasnak ----
      T.halat -= dt; T.kos -= dt; halatV *= Math.exp(-dt * 9); inle *= Math.exp(-dt * 7); dongu('kosan', Math.max(T.halat > 0 ? Math.min(0.11, halatV * 0.05) : 0, T.kos > 0 ? 0.34 * Math.min(1, T.kos * 3) : 0) * yak, { hiz: T.kos > 0 ? 0.9 + T.kos * 0.7 : 0.8 + Math.min(0.5, halatV * 0.1), tc: 0.05 }); dongu('inleme', Math.min(0.20, inle) * yak, { hiz: 0.8 + inle * 1.5, tc: 0.05 });
      // ---- yardımcı dizel: kayıtların ateşleme sıklığı 26 ve 43 Hz; üç silindirde devir/40 ----
      const mo = s.motor, dev = Math.abs(mo.n), rpm = 850 + 2150 * dev, fa = rpm / 40; if (mo.on) motT += dt; else motT = 0; const ma = mo.on ? smoothstep(marsT, marsT + 0.4, motT) : 0, kn = smoothstep(1150, 2000, rpm), mk = yak * (0.55 + 0.45 * (T0.d > 9 ? 1 : 0.8));
      dongu('rolanti', ma * (1 - kn) * 0.34 * mk, { hiz: clamp(fa / 26, 0.6, 1.8), lp: 1500 + 1600 * dev, tc: 0.1 }); dongu('seyirdizel', ma * kn * 0.44 * mk, { hiz: clamp(fa / 43, 0.55, 2), lp: 1700 + 1900 * dev, tc: 0.1 });
      const eg = ma * (0.030 + 0.085 * dev) * yak; tgt(N.egz.g.gain, eg, 0.12); tgt(N.egzG.gain, eg * 0.7, 0.12); tgt(N.egzO.frequency, fa, 0.1); tgt(N.egz.f.frequency, 220 + 320 * dev); if (N.egz.p) tgt(N.egz.p.pan, kc.pan * 0.6);
      // ---- kıyı: dalganın kırılışı, ağustos böceği, geceleri cırcır, rıhtımda kalabalık ----
      const kd = DG.sd, kp = yer(s.x + DG.px, 2, s.z + DG.pz), yk = (m) => Math.pow(clamp(1 - kd / m, 0, 1), 1.6), ay = G.canli && G.canli.aktif ? G.canli.ayNo() : 7, yaz = ay >= 6 && ay <= 9, ilik = ay >= 5 && ay <= 10, sa = G.saat();
      dongu('kiyi', yk(420) * (0.05 + 0.60 * clamp(DG.hs / 0.8, 0, 1)) * (1 - 0.75 * DG.sakin), { lp: kp.lp * 0.8, pan: kp.pan });
      dongu('agustos', yaz && e.sunEl > 14 && e.rain < 0.1 ? yk(800) * 0.30 * smoothstep(0.03, 0.30, DG.veg) * (1 - 0.55 * smoothstep(8, 16, tws)) * (1 - 0.5 * DG.urb) : 0, { lp: kp.lp, pan: kp.pan, tc: 0.8 });
      dongu('gece', ilik && gece > 0.55 && e.rain < 0.1 ? yk(520) * 0.16 : 0, { lp: kp.lp, pan: kp.pan, tc: 0.8 });
      dongu('kahve', DG.urb > 0.15 && sa > 8.5 && sa < 24 && e.rain < 0.3 ? yk(150) * 0.26 * smoothstep(0.15, 0.4, DG.urb) * (ay >= 5 && ay <= 10 ? 1 : 0.45) : 0, { lp: kp.lp * 0.7, pan: kp.pan, tc: 0.6 });
      // limanda bağlı teknelerin mandarları direğe vurur; yelken inikken kendi direğimizde de
      const lm = smoothstep(0.12, 0.3, DG.urb) * clamp(1 - kd / 260, 0, 1); T.direk -= dt * lm * Math.pow(clamp((tws - 2.5) / 6, 0, 1.6), 1.5) * 2.2; if (T.direk <= 0) { T.direk = rnd(0.3, 1.7); const u = rnd(0.15, 1); cal(sec('direk', 6), 0.035 + 0.10 * u * u, { hiz: rnd(0.9, 1.1), pan: rnd(-0.85, 0.85), lp: 2200 + 7000 * u }); }
      if (s.L.halyard < 0.06 && aws > 5) { T.mast -= dt; if (T.mast <= 0) { T.mast = rnd(0.34, 0.62) * (Math.random() < 0.14 ? 4 : 1); const p = nokta(0, 6, -0.6); cal('direk' + (LB > 9 ? 1 : 0), 0.16 * yak * clamp((aws - 4) / 7, 0.2, 1) * rnd(0.5, 1), { hiz: rnd(0.98, 1.02), pan: p.pan, lp: p.lp }); } }
      // ---- martı: en yakınların birinden ----
      T.gull -= dt; if (T.gull <= 0) { T.gull = rnd(6, 24); if (gece < 0.35 && kd < 2500 && e.rain < 0.4) { const g = G.world.marti ? G.world.marti((Math.random() * 26) | 0) : null, p = g ? yer(g[0], g[1], g[2]) : { d: 60, pan: rnd(-0.8, 0.8), lp: 9000 }, V = [[0.28, 0.48], [0.94, 0.48], [1.56, 0.44], [2.12, 0.38], [2.65, 0.35], [3.17, 0.33], [3.80, 0.34]], h = rnd(0.88, 1.10), v = 0.30 / (1 + p.d / 45); if (Math.random() < 0.45) cal('marti', v, { hiz: h, pan: p.pan, lp: p.lp }); else { const m = 1 + ((Math.random() * 3) | 0); let t = 0; for (let i = 0; i < m; i++) { const q = V[(Math.random() * 7) | 0]; cal('marti', v * rnd(0.6, 1), { hiz: h, pan: p.pan, lp: p.lp, bas: q[0], sure: q[1], gec: t }); t += rnd(0.5, 1.1); } } } }
      // ---- yağmur ve gök gürültüsü ----
      dongu('yagmur', clamp(e.rain, 0, 1.2) * 0.46, { tc: 0.6 });
      // ---- yakından geçen gemi: derinden makine, yardığı su ----
      const gm = G.gemiler && G.gemiler.liste && G.gemiler.liste[0]; let gv = 0; if (gm && gm.uz < 1100) { const p = yer(gm.x - AX, 6, gm.z - AZ), u = clamp(1 - p.d / 1100, 0, 1); gv = u * u; dongu('rolanti', gv * 0.42, { id: 'gemi', hiz: gm.L > 90 ? 0.42 : 0.6, lp: 170 + 420 * gv, pan: p.pan, tc: 0.5 }); dongu('akis', gv * clamp(gm.v / 9, 0, 1.5) * 0.30, { id: 'gemisu', hiz: 0.8, lp: p.lp * 0.5, pan: p.pan, tc: 0.5 }); } else { if (D.gemi) dongu('rolanti', 0, { id: 'gemi' }); if (D.gemisu) dongu('akis', 0, { id: 'gemisu' }); }
      // ---- güvertede ayak sesi ----
      const am = G.ekip && G.ekip.gem && G.ekip.gem.adimlar; if (am && am.length) { T.adim -= dt; for (const a of am) if (T.adim < 0.25) { const p = nokta(a[0], a[1], a[2]); cal(sec('adim', 5), 0.20 * a[3] * yak * rnd(0.6, 1), { hiz: rnd(0.9, 1.15), pan: p.pan }); T.adim = Math.max(T.adim, 0) + 0.1; } am.length = 0; }
      // ---- saat başı çan kulesi: saati kaç vuruyorsa o kadar ----
      const sb = Math.floor(sa); if (saatOnce >= 0 && sb !== saatOnce && Math.abs(sa - T.son) < 0.05) { const q = G.canKulesi ? G.canKulesi() : null; if (q && q[3] < 2600) { const p = yer(q[0] - AX, q[1], q[2] - AZ), k = sb % 12 || 12; for (let i = 0; i < k; i++) cal('can', 0.55 / (1 + p.d / 260), { hiz: q[4] || 1, pan: p.pan, lp: p.lp, gec: p.d / 343 + i * 2.35 }); } } saatOnce = sb; T.son = sa;
      supur(dt);
    },
    // gök gürültüsü: d kilometre uzaktaki şimşekten, sesin yolu kadar sonra (js/simsek.js)
    gok(d, pan) { if (ctx) cal('gok', Math.min(0.9, 0.95 / d), { hiz: rnd(0.8, 1), lp: 5600 / d, pan: clamp(pan, -0.8, 0.8), gec: d / 0.343 }); },
    event(tur, guc = 1) {
      if (!ctx || sessiz) return; const r = rnd;
      if (tur === 'nefes') { const p = yer(guc[0], guc[1] + 0.2, guc[2]); cal(sec('nefes', 3), 0.85 / (1 + p.d / 9), { hiz: r(0.92, 1.1), pan: p.pan, lp: p.lp }); return; }      // yunusun soluğu
      if (tur === 'suya') { const p = yer(guc[0], guc[1], guc[2]); cal('carpinti', (0.12 + 0.5 * guc[3]) / (1 + p.d / 11), { hiz: r(1.25, 1.6) - 0.3 * guc[3], pan: p.pan, lp: p.lp }); return; }
      if (tur === 'balon') { cal(sec('yelken', 4, 4), 0.35 + 0.6 * guc, { hiz: 0.55 }); cal('bumba', 0.12 + 0.3 * guc, { hiz: 0.8, lp: 420 }); }      // balon patlayarak açılır
      else if (tur === 'gybe') { const g = Math.min(1, 0.35 + guc * 0.8); cal('bumba', g, { hiz: 1.06 - 0.16 * g, gec: 0.02 }); cal(sec('yelken', 4, 4), g * 0.9, { hiz: 0.8 }); cal(sec('yelken', 4, 4), g * 0.5, { hiz: 0.95, gec: 0.16 }); }
      else if (tur === 'tack') for (let i = 0; i < 5; i++) cal(sec('yelken', 4), r(0.2, 0.5), { hiz: r(0.9, 1.2), gec: i * r(0.11, 0.2), pan: r(-0.3, 0.3) });
      else if (tur === 'bell') cal('can', 0.16, { hiz: 2.5 });
      else if (tur === 'splash') cal('carpinti', 0.5, { hiz: 1.05 });
      else if (tur === 'thud') cal('bumba', 0.6, { hiz: 0.9, lp: 500 });
      else if (tur === 'mars') { marsT = 1.05; motT = 0; cal('mars', 0.5); }
      else if (tur === 'carp') { cal('bumba', 0.35 + 0.6 * guc, { hiz: 0.72, lp: 900 }); cal('adim0', 0.5 + 0.5 * guc, { hiz: 0.5 }); if (guc > 0.5) { cal('carpinti', 0.5 * guc, { hiz: 2.1, hp: 900, sure: 0.5 }); cal(sec('vinc', 8), 0.3 * guc, { hiz: 0.5 }); } }      // gövde darbesi: tok ses, sertse çatırtı
      else if (tur === 'kos') T.kos = 0.75;      // koyverilen halat vinçten akıyor
      else if (tur === 'zincir') { cal('zincir', 0.75); cal('carpinti', 0.35, { gec: 0.1 }); }
      else if (tur === 'tok') { cal(sec('adim', 5), 0.7, { hiz: 0.55 }); cal('inleme', 0.10, { hiz: r(0.55, 0.75), sure: 0.35, gec: 0.05 }); }      // usturmaça sıkışır, gıcırdar
      else if (tur === 'duduk') { if (guc >= 2) cal(guc > 2 ? 'duduk1' : 'duduk0', 0.5, { lp: 5000 }); else cal('duduk0', 0.26, { hiz: 2.05, bas: 0.1, sure: 1.3 }); }      // yat borusu kısa ve tiz; gemi boyuna göre kalın
    },
    // halat çekilirken. amt: bu adımda alınan pay, yuk: 0..1, koy: boşlanıyor
    rope(amt, yuk, koy) {
      if (!ctx || sessiz) return; const t = ctx.currentTime, m = amt * 60; halatV = Math.max(halatV, Math.min(4, m * 2.2)); T.halat = 0.14; if (koy) { if (yuk > 0.25) inle = Math.max(inle, Math.min(0.2, yuk * 0.12 + m * 0.02)); return; } if (yuk < 0.18) return;
      halatY += amt * 130; if (halatY < 1) return; halatY = Math.min(halatY - 1, 1.5); if (t - T.vinc < 0.042) return; T.vinc = t; cal(sec('vinc', 8), (0.20 + 0.26 * Math.min(1, yuk)) * rnd(0.7, 1), { hiz: rnd(0.96, 1.05) - 0.06 * yuk, pan: rnd(-0.12, 0.12) });
    },
    // sınama: ses düğümleri (tools/tests/t_ses.py)
    ic: () => ({ ctx, ana, B, D, DG, K, N }),
  };
  return api;
}
