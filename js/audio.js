// Ses: hepsi sentezlenir (dosya yok). Rüzgâr, arma ıslığı, gövdeden akan su, yapraklayan yelken,
// bumba vuruşu, vinç tıkırtısı, şamandıra çanı, martı. İlk dokunuşta başlar.
export function createAudio() {
  let ctx = null, master = null, N = null, muted = false, lastClick = 0, gullT = 6, slapT = 2, vurT = 0;
  const tgt = (p, v, tc = 0.25) => { try { p.setTargetAtTime(v, ctx.currentTime, tc); } catch (e) { /* ses yok */ } };
  function noiseBuf(sec, pink) {
    const n = Math.floor(ctx.sampleRate * sec), b = ctx.createBuffer(1, n, ctx.sampleRate), d = b.getChannelData(0);
    let b0 = 0, b1 = 0, b2 = 0;
    for (let i = 0; i < n; i++) {
      const w = Math.random() * 2 - 1;
      if (pink) { b0 = 0.99765 * b0 + w * 0.0990460; b1 = 0.96300 * b1 + w * 0.2965164; b2 = 0.57000 * b2 + w * 1.0526913; d[i] = (b0 + b1 + b2 + w * 0.1848) * 0.22; } else d[i] = w;
    }
    return b;
  }
  function loop(buf, type, f, q) {
    const src = ctx.createBufferSource(); src.buffer = buf; src.loop = true;
    const fl = ctx.createBiquadFilter(); fl.type = type; fl.frequency.value = f; fl.Q.value = q;
    const g = ctx.createGain(); g.gain.value = 0;
    src.connect(fl); fl.connect(g); g.connect(master); src.start();
    return { fl, g };
  }
  function blip(freq0, freq1, dur, vol, type = 'sine') {
    if (!ctx || muted) return;
    const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime;
    o.type = type; o.frequency.setValueAtTime(freq0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, freq1), t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(master); o.start(t); o.stop(t + dur + 0.05);
  }
  function burst(dur, vol, f, q = 0.8) {
    if (!ctx || muted) return;
    const src = ctx.createBufferSource(); src.buffer = N.white;
    const fl = ctx.createBiquadFilter(); fl.type = 'bandpass'; fl.frequency.value = f; fl.Q.value = q;
    const g = ctx.createGain(), t = ctx.currentTime;
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(fl); fl.connect(g); g.connect(master); src.start(t, Math.random() * 1.5, dur + 0.05);
  }
  return {
    start(on) {
      muted = !on;
      if (ctx) { try { ctx.resume(); } catch (e) { /* yok */ } if (master) tgt(master.gain, muted ? 0 : 0.8, 0.1); return; }
      try {
        const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
        ctx = new AC(); master = ctx.createGain(); master.gain.value = muted ? 0 : 0.8; master.connect(ctx.destination);
        N = { white: noiseBuf(2.5, false), pink: noiseBuf(4, true) };
        N.wind = loop(N.pink, 'bandpass', 420, 0.5); N.whistle = loop(N.white, 'bandpass', 2100, 28); N.water = loop(N.pink, 'lowpass', 500, 0.4); N.luff = loop(N.white, 'bandpass', 620, 0.9);
        const lfo = ctx.createOscillator(), lg = ctx.createGain(); lfo.type = 'sawtooth'; lfo.frequency.value = 8.5; lg.gain.value = 0;
        lfo.connect(lg); lg.connect(N.luff.g.gain); lfo.start(); N.lfoGain = lg; N.lfo = lfo;
        ctx.resume();
      } catch (e) { ctx = null; }
    },
    mute(m) { muted = m; if (ctx && master) tgt(master.gain, m ? 0 : 0.8, 0.1); },
    // uygulama arka plana geçince ses durur; öne gelince (ya da ilk dokunuşta) sürer
    hidden(h) { if (!ctx) return; try { if (h) ctx.suspend(); else ctx.resume(); } catch (e) { /* yok */ } },
    wake() { if (ctx && ctx.state !== 'running' && !document.hidden) { try { ctx.resume(); } catch (e) { /* yok */ } } },
    update(G, dt) {
      if (!ctx || !N) return;
      const s = G.s, aws = s.aws, kn = aws / 0.5144, sp = Math.abs(s.u);
      // yardımcı dizel: ateşleme sıklığında testere dişi (gövdede boğuk), üstünde egzoz ve su fışırtısı
      const mo = s.motor, dev = Math.abs(mo.n); if (mo.on && !N.mot) { const o = ctx.createOscillator(), o2 = ctx.createOscillator(), f = ctx.createBiquadFilter(), g = ctx.createGain(); o.type = 'sawtooth'; o2.type = 'square'; f.type = 'lowpass'; f.Q.value = 1.2; g.gain.value = 0; const g2 = ctx.createGain(); g2.gain.value = 0.35; o.connect(f); o2.connect(g2); g2.connect(f); f.connect(g); g.connect(master); o.start(); o2.start(); N.mot = { o, o2, f, g }; N.egz = loop(N.pink, 'bandpass', 240, 0.8); }
      if (N.mot) { const f0 = (850 + 2150 * dev) / 60 * 1.5, tit = 1 + 0.012 * Math.sin(G.simT * 23) + 0.01 * Math.sin(G.simT * 7.3); tgt(N.mot.o.frequency, f0 * tit, 0.08); tgt(N.mot.o2.frequency, f0 * 0.5 * tit, 0.08); tgt(N.mot.f.frequency, 130 + 260 * dev, 0.1); tgt(N.mot.g.gain, mo.on ? 0.075 + 0.075 * dev : 0, 0.12); tgt(N.egz.g.gain, mo.on ? 0.03 + 0.09 * dev : 0, 0.15); tgt(N.egz.fl.frequency, 200 + 260 * dev); }
      tgt(N.wind.g.gain, Math.min(0.5, 0.03 + aws * 0.028)); tgt(N.wind.fl.frequency, 260 + aws * 38);
      tgt(N.whistle.g.gain, Math.max(0, kn - 17) * 0.004); tgt(N.whistle.fl.frequency, 1700 + kn * 28);
      tgt(N.water.g.gain, Math.min(0.55, sp * sp * 0.035)); tgt(N.water.fl.frequency, 260 + sp * 230);
      const luff = Math.max(s.areaMain > 0 ? s.luffMain : 0, s.areaJib > 0 ? s.luffJib : 0, s.bal && s.bal.disari > 0.3 ? 1 - s.bal.dolu : 0) * Math.min(1, aws / 6);
      tgt(N.luff.g.gain, luff * 0.09, 0.1); tgt(N.lfoGain.gain, luff * 0.12, 0.1); tgt(N.lfo.frequency, 6 + aws * 0.5);
      // gövdeye vuran dalga
      slapT -= dt; if (slapT <= 0) { slapT = 0.8 + Math.random() * 2.2; burst(0.25, 0.04 + Math.min(0.12, s.slam * 0.1), 260 + Math.random() * 200, 0.6); }
      // baş dalgaya vurunca: tok bir gümbürtü, ardından suyun fışırtısı
      if (s.slam > 0.30 && vurT <= 0) { const g = Math.min(1, s.slam); vurT = 0.9; blip(95 - 25 * g, 34, 0.35, 0.22 + 0.4 * g); burst(0.55, 0.10 + 0.22 * g, 620, 0.4); } vurT -= dt;
      gullT -= dt; if (gullT <= 0 && G.L.night < 0.3) { gullT = 9 + Math.random() * 22; const f = 1400 + Math.random() * 500; blip(f, f * 0.62, 0.32, 0.035, 'triangle'); setTimeout(() => blip(f * 0.95, f * 0.6, 0.28, 0.03, 'triangle'), 380); }
    },
    event(type, power = 1) {
      if (!ctx) return;
      if (type === 'balon') { burst(0.22, 0.30 * power + 0.05, 420, 0.6); blip(150, 60, 0.18, 0.22 * power); return; }      // balon patlayarak açılır
      if (type === 'gybe') { blip(110, 38, 0.35, 0.5 * Math.min(1, 0.4 + power)); burst(0.2, 0.25 * power, 900, 0.5); }
      else if (type === 'tack') { burst(0.5, 0.12, 500, 0.6); }
      else if (type === 'bell') { blip(1318, 1310, 1.4, 0.12); blip(1975, 1960, 0.9, 0.05); }
      else if (type === 'splash') burst(0.5, 0.2, 700, 0.4);
      else if (type === 'thud') { blip(80, 30, 0.4, 0.6); }
      else if (type === 'mars') { for (let k = 0; k < 5; k++) setTimeout(() => { burst(0.09, 0.16, 330, 1.5); blip(120, 85, 0.10, 0.10, 'sawtooth'); }, k * 130); setTimeout(() => burst(0.35, 0.22, 150, 0.8), 680); }      // marş
      else if (type === 'carp') { blip(95, 34, 0.45, 0.35 + 0.45 * power); burst(0.28, 0.10 + 0.35 * power, 260, 0.5); if (power > 0.5) burst(0.6, 0.18 * power, 1500, 0.8); }      // gövde darbesi: tok ses, sertse çatırtı
      else if (type === 'kos') { for (let k = 0; k < 5; k++) setTimeout(() => burst(0.07, 0.055 - 0.007 * k, 2300 - k * 180, 0.9), k * 55); }      // koyverilen halat vinçten akıyor
      else if (type === 'zincir') { for (let k = 0; k < 46; k++) setTimeout(() => { burst(0.045, 0.10 * (1 - k / 60), 1500 + Math.random() * 1400, 2.2); if (k % 3 === 0) blip(520 + Math.random() * 260, 300, 0.05, 0.05, 'square'); }, k * 62 + Math.random() * 25); setTimeout(() => burst(0.5, 0.22, 600, 0.4), 60); }      // zincir baş makaradan akıyor
      else if (type === 'tok') blip(210, 90, 0.16, 0.25);
      else if (type === 'duduk') { blip(415, 410, 0.7, 0.10, 'sawtooth'); }
    },
    // halat çekerken: yük altında vinç tırnağı tıkırtısı, yüksüzken halat hışırtısı
    rope(amt, load) {
      if (!ctx || muted) return;
      const now = ctx.currentTime;
      if (now - lastClick < (load > 0.3 ? 0.07 : 0.12)) return;
      lastClick = now;
      if (load > 0.3) blip(2400, 1500, 0.025, 0.05, 'square'); else burst(0.06, 0.03, 3200, 0.7);
    },
  };
}
