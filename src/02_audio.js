// ---------- procedural audio ----------
const Snd = {
  ctx: null, _ok: false, get ok() { return this._ok && this.ctx.state === 'running'; }, cam: { x: 0, y: 0, hw: 400 }, vocalEnvs: [], muted: false,
  init() {
    if (this.ctx) { if (this.ctx.state !== 'running') this.ctx.resume().catch(() => { }); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    const ctx = this.ctx = new AC({ latencyHint: 'interactive' });
    this.master = ctx.createGain(); this.master.gain.value = 0;
    this.master.gain.setTargetAtTime(0.9, ctx.currentTime + 0.1, 1.2);
    const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -16; comp.knee.value = 12; comp.ratio.value = 4; comp.attack.value = 0.004; comp.release.value = 0.2;
    const hs = ctx.createBiquadFilter(); hs.type = 'highshelf'; hs.frequency.value = 9000; hs.gain.value = -4;
    this.master.connect(hs); hs.connect(comp); comp.connect(ctx.destination);
    // reverb
    this.verb = ctx.createConvolver(); this.verb.buffer = this.makeIR(2.6, 0.55);
    this.verbIn = ctx.createGain(); this.verbIn.gain.value = 1;
    const vlp = ctx.createBiquadFilter(); vlp.type = 'lowpass'; vlp.frequency.value = 5200;
    this.verbIn.connect(vlp); vlp.connect(this.verb); const vg = ctx.createGain(); vg.gain.value = 0.55; this.verb.connect(vg); vg.connect(this.master);
    // buses
    this.sfx = ctx.createGain(); this.sfx.gain.value = 1; this.sfx.connect(this.master);
    this.amb = ctx.createGain(); this.amb.gain.value = 0.0; this.amb.connect(this.master); this.amb.gain.setTargetAtTime(1.35, ctx.currentTime + 0.5, 2.5);
    // buffers
    // noise beds: a few seconds each, of different lengths so their repeats never line up, crossfaded so the loop point is seamless
    const sr = ctx.sampleRate;
    const loop = (sec, gen) => { const N = Math.round(sec * sr), F = Math.round(sr * 0.25), tmp = new Float32Array(N + F); gen(tmp); const buf = ctx.createBuffer(1, N, sr), d = buf.getChannelData(0);
      for (let i = 0; i < N; i++) d[i] = tmp[i]; for (let i = 0; i < F; i++) { const u = i / F; d[i] = tmp[i] * u + tmp[N + i] * (1 - u); } return buf; };
    const white = loop(4.3, a => { for (let i = 0; i < a.length; i++) a[i] = Math.random() * 2 - 1; });
    const pink = loop(5.9, a => { let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0; for (let i = 0; i < a.length; i++) { const x = Math.random() * 2 - 1;
      b0 = 0.99886 * b0 + x * 0.0555179; b1 = 0.99332 * b1 + x * 0.0750759; b2 = 0.969 * b2 + x * 0.153852; b3 = 0.8665 * b3 + x * 0.3104856; b4 = 0.55 * b4 + x * 0.5329522; b5 = -0.7616 * b5 - x * 0.016898;
      a[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + x * 0.5362) * 0.11; b6 = x * 0.115926; } });
    const brown = loop(7.1, a => { let last = 0; for (let i = 0; i < a.length; i++) { last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02; a[i] = last * 3.5; } });
    this.white = white; this.pink = pink; this.brown = brown;
    // periodic waves
    const mk = (fn, n = 40) => { const re = new Float32Array(n), im = new Float32Array(n); for (let k = 1; k < n; k++) im[k] = fn(k); return ctx.createPeriodicWave(re, im); };
    this.waves = {
      rasp: mk(k => 1 / Math.pow(k, 0.62) * (k % 7 === 0 ? 0.5 : 1)),
      reed: mk(k => (k % 2 ? 1 : 0.35) / Math.pow(k, 0.9)),
      soft: mk(k => k === 1 ? 1 : k === 2 ? 0.32 : k === 3 ? 0.1 : 0.02 / k),
      nasal: mk(k => Math.exp(-Math.pow((k - 4) / 3, 2)) * 0.9 + 0.3 / k),
      pure: mk(k => k === 1 ? 1 : k === 2 ? 0.06 : 0),
    };
    this._ok = true;
    this.startAmbience();
    setTimeout(() => this.startMusic(), 1200); // after the first frames, so decoding never stalls the start
  },
  // the music: two tracks taking turns, quiet under everything, low enough that the birds and the ambience carry over it.
  // Each plays through once and, over its last few seconds, crossfades into the other. Each also loops on itself, so if
  // the hand-over is ever late (a throttled timer in a background tab) the music simply goes round again until it happens.
  MUSIC_VOL: 0.15, MUSIC_XF: 4, musicBufs: [], musicDecs: [], musicIdx: 0,
  musicData() { return [typeof MUSIC_B64 !== 'undefined' ? MUSIC_B64 : null, typeof MUSIC2_B64 !== 'undefined' ? MUSIC2_B64 : null].filter(Boolean); },
  decodeMusic(i, cb) { /* each track decoded once (a rebuilt context reuses the buffer); cb gets it when ready */
    if (this.musicBufs[i]) { cb(this.musicBufs[i]); return; }
    (this.musicDecs[i] = this.musicDecs[i] || []).push(cb); if (this.musicDecs[i].length > 1) return; /* a decode is already under way */
    const data = this.musicData()[i], ctx = this.ctx;
    let settled = false;
    const ok = buf => { if (settled) return; settled = true; this.musicBufs[i] = buf; const L = this.musicDecs[i] || []; this.musicDecs[i] = null; for (const f of L) f(buf); };
    const fail = () => { if (settled) return; settled = true; this.musicDecs[i] = null; if (this.musicSrc === 'loading') { this.musicSrc = null; if (this.ctx !== ctx) this.startMusic(); } }; // (a context closed mid-decode: try again on the new one)
    const decode = ab => { try { const p = ctx.decodeAudioData(ab, ok, fail); if (p && p.then) p.then(ok, fail); } catch (e) { fail(); } };
    const slow = () => { let ab; try { const bin = atob(data), u = new Uint8Array(bin.length); for (let k = 0; k < bin.length; k++) u[k] = bin.charCodeAt(k); ab = u.buffer; } catch (e) { this.musicDecs[i] = null; return; } decode(ab); };
    /* the text is turned back into bytes by the browser, off the page's own thread (a loop over a million characters
       here held up a frame by tens of milliseconds on a phone); the old way if that is not allowed */
    if (window.fetch) fetch('data:audio/mpeg;base64,' + data).then(r => r.arrayBuffer()).then(decode, slow); else slow();
  },
  startMusic() {
    if (this.musicSrc || !this.musicData().length || /[?&]nomusic\b/.test(location.search)) return;
    this.musicSrc = 'loading'; const i = (this.musicIdx || 0) % this.musicData().length;
    this.decodeMusic(i, buf => { if (this.ctx && this.musicSrc === 'loading') this.playMusic(i, buf, this.musicPos || 0); });
  },
  playMusic(i, buf, pos) { // from where it had got to, if the context was rebuilt mid-play
    const ctx = this.ctx, src = ctx.createBufferSource(); pos = Math.max(0, pos % buf.duration); src.buffer = buf; src.loop = true;
    this.musicG = ctx.createGain(); this.musicG.gain.value = 0; src.connect(this.musicG); this.musicG.connect(this.master);
    src.start(0, pos); this.musicSrc = src; this.musicIdx = i; this.musicT0 = ctx.currentTime - pos; this.musicG.gain.setTargetAtTime(this.MUSIC_VOL, ctx.currentTime, 2.5); // fade in
    this.queueNextMusic();
  },
  musicLeft(d) { const el = this.ctx.currentTime - this.musicT0; return el < 0 ? d - el : d - el % d; }, // time to the end of this pass (a track scheduled but not begun yet has all of it still to come)
  queueNextMusic() { // wake a little before the hand-over is due, and set it up on the audio clock
    clearTimeout(this.musicTimer); const src = this.musicSrc; if (!src || !src.buffer || this.musicData().length < 2) return;
    const d = src.buffer.duration, left = this.musicLeft(d);
    this.musicTimer = setTimeout(() => this.crossMusic(src), Math.max(0, left - this.MUSIC_XF - 8) * 1000);
  },
  crossMusic(cur) {
    if (!this.ctx || this.musicSrc !== cur) return; const n = this.musicData().length, j = (this.musicIdx + 1) % n;
    this.decodeMusic(j, buf => {
      if (!this.ctx || this.musicSrc !== cur) return; const ctx = this.ctx, T = ctx.currentTime, d = cur.buffer.duration, XF = this.MUSIC_XF;
      let tEnd = T + this.musicLeft(d); if (tEnd - T < 1) tEnd += d; /* too close to this ending: hand over at the next one */
      const t0 = Math.max(T + 0.05, tEnd - XF), g0 = this.musicG, V = this.MUSIC_VOL;
      g0.gain.cancelScheduledValues(T); g0.gain.setValueAtTime(V, t0); g0.gain.linearRampToValueAtTime(0, tEnd); try { cur.stop(tEnd + 0.05); } catch (e) { }
      const src = ctx.createBufferSource(), g = ctx.createGain(); src.buffer = buf; src.loop = true; g.gain.value = 0; src.connect(g); g.connect(this.master);
      g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(V, tEnd); src.start(t0, 0);
      const old = this.musicIdx; setTimeout(() => { if (this.musicIdx === j && old !== j) this.musicBufs[old] = null; }, (tEnd - T + 1) * 1000); /* the track that has ended is let go (each holds tens of megabytes of decoded sound): it is decoded afresh, well ahead, when its turn comes round */
      this.musicSrc = src; this.musicG = g; this.musicIdx = j; this.musicT0 = t0; this.queueNextMusic();
    });
  },
  // iOS Safari can hand back a dead audio context after the page has been in the background (switching apps, a call): it
  // stays silent, sometimes while claiming to run, and won't recover by itself. So the context is thrown away and built
  // afresh inside the next tap. Voices keep their memory; times they kept on the old clock are moved onto the new one.
  rebuild() {
    const old = this.ctx; if (!old) { this.init(); return; }
    const T = old.currentTime;
    if (this.musicSrc && this.musicSrc.buffer) this.musicPos = Math.max(0, (T - this.musicT0) % this.musicSrc.buffer.duration); clearTimeout(this.musicTimer);
    for (const v of this.voices || []) { v.envs.length = 0; v.busyUntil = 0; v.subsongUntil = 0; for (const k in v.lastCall) v.lastCall[k] -= T; for (const k in v.heard) v.heard[k].last -= T; }
    try { old.onstatechange = null; const c = old.close(); if (c && c.catch) c.catch(() => { }); } catch (e) { }
    this.ctx = null; this._ok = false; this.musicSrc = null; this.musicG = null; this.vocalEnvs = [];
    this.init();
  },
  makeIR(sec, decay) {
    const ctx = this.ctx, sr = ctx.sampleRate, n = Math.floor(sec * sr), buf = ctx.createBuffer(2, n, sr);
    for (let c = 0; c < 2; c++) {
      const d = buf.getChannelData(c); let lp = 0;
      for (let i = 0; i < n; i++) {
        const t = i / sr; const k = Math.min(0.95, 0.25 + t * 0.6); // darker as it decays
        lp = lp * k + (Math.random() * 2 - 1) * (1 - k);
        const early = (i < sr * 0.08 && Math.random() < 0.004) ? (Math.random() * 2 - 1) * 2 : 0;
        d[i] = (lp * 2.2 + early) * Math.exp(-t / decay) * (t < 0.012 ? t / 0.012 : 1);
      }
    }
    return buf;
  },
  t() { return this.ctx ? this.ctx.currentTime : 0; },
  spatial(x, y) {
    const c = this.cam; const dx = x - c.x, dy = y - c.y; const d = Math.hypot(dx * 0.85, dy * 1.2);
    const pan = clamp(dx / (c.hw * 1.7), -0.85, 0.85);
    const g = 1 / (1 + Math.pow(d / (c.hw * 1.6 + 120), 2));
    return Number.isFinite(pan) && Number.isFinite(g) ? { pan, g } : { pan: 0, g: 0 }; // a bad position must never reach an AudioParam
  },
  // returns an input node routed with panning & reverb send
  out(x, y, gain = 1, wet = 0.22, bus) {
    const ctx = this.ctx; const s = x === undefined ? { pan: 0, g: 1 } : this.spatial(x, y);
    const g = ctx.createGain(); g.gain.value = Number.isFinite(gain) ? gain * s.g : 0;
    let node = g;
    if (ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = s.pan; g.connect(p); node = p; }
    node.connect(bus || this.sfx);
    const send = ctx.createGain(); send.gain.value = wet * (0.6 + 0.6 * (1 - s.g)); node.connect(send); send.connect(this.verbIn);
    return g;
  },
  noiseSrc(buf, t0, dur, rate = 1) {
    const s = this.ctx.createBufferSource(); s.buffer = buf || this.white; s.loop = true; s.playbackRate.value = rate;
    s.start(t0, Math.random() * 1.5); s.stop(t0 + dur + 0.05); return s;
  },
  env(param, t0, a, peak, d, shape = 0.012) { // simple AD envelope
    param.setValueAtTime(0.0001, t0); param.exponentialRampToValueAtTime(Math.max(0.0002, peak), t0 + a); param.setTargetAtTime(0.0001, t0 + a, d * shape / 0.012 * 0.3 + d * 0.25);
  },
  filt(type, f, q = 1, g) { const b = this.ctx.createBiquadFilter(); b.type = type; b.frequency.value = Number.isFinite(f) ? f : 1000; b.Q.value = Number.isFinite(q) ? q : 1; if (g !== undefined) b.gain.value = g; return b; },

  // ---------- generic syllable synth (used for all vocalisations) ----------
  // p: {dur, f:[...contour], wave, rasp, raspHz, jitter, noise, nf, nq, formants:[[f,q,g]], env:[...], gain, vib:[rate,depth], v2:{ratio,gain}}
  syl(t0, p, dest) {
    const ctx = this.ctx, dur = p.dur;
    const contour = new Float32Array(p.f.map(v => Math.max(40, v)));
    const sum = ctx.createGain(); sum.gain.value = 1;
    const envG = ctx.createGain(); envG.gain.value = 0;
    const envArr = new Float32Array(p.env || [0, 1, 0.9, 0.6, 0]);
    envG.gain.setValueAtTime(0, t0); envG.gain.setValueCurveAtTime(envArr.map(v => v * (p.gain || 0.4)), t0 + 0.0005, dur);
    // formant bank
    const fms = p.formants || [[1400, 4, 1], [2800, 5, 0.5]];
    for (const [f, q, g] of fms) { const bp = this.filt('bandpass', f, q); const gg = ctx.createGain(); gg.gain.value = g * 1.6; sum.connect(bp); bp.connect(gg); gg.connect(envG); }
    const dry = ctx.createGain(); dry.gain.value = p.dry === undefined ? 0.25 : p.dry; sum.connect(dry); dry.connect(envG);
    envG.connect(dest);
    if (p.tone !== 0) {
      const osc = ctx.createOscillator(); osc.setPeriodicWave(this.waves[p.wave || 'rasp']);
      osc.frequency.setValueAtTime(contour[0], t0); osc.frequency.setValueCurveAtTime(contour, t0, dur);
      const f0 = contour[0];
      if (p.jitter) { const n = this.noiseSrc(this.white, t0, dur, 0.3); const lp = this.filt('lowpass', p.jitHz || 160, 0.7); const jg = ctx.createGain(); jg.gain.value = f0 * p.jitter * 0.5; n.connect(lp); lp.connect(jg); jg.connect(osc.frequency); }
      if (p.vib) { const l = ctx.createOscillator(); l.frequency.value = p.vib[0]; const lg = ctx.createGain(); lg.gain.value = f0 * p.vib[1]; l.connect(lg); lg.connect(osc.frequency); l.start(t0); l.stop(t0 + dur + 0.05); }
      let src = osc;
      if (p.rasp) {
        const am = ctx.createGain(); am.gain.value = 1 - p.rasp * 0.5;
        const l = ctx.createOscillator(); l.type = 'triangle'; l.frequency.value = p.raspHz || 90;
        const lg = ctx.createGain(); lg.gain.value = p.rasp * 0.5; l.connect(lg); lg.connect(am.gain); l.start(t0); l.stop(t0 + dur + 0.05);
        osc.connect(am); src = am;
      }
      const tg = ctx.createGain(); tg.gain.value = p.toneGain === undefined ? 1 : p.toneGain; src.connect(tg); tg.connect(sum);
      osc.start(t0); osc.stop(t0 + dur + 0.05);
      if (p.v2) { // second syrinx voice
        const o2 = ctx.createOscillator(); o2.setPeriodicWave(this.waves[p.v2.wave || 'soft']);
        const c2 = p.v2.f ? new Float32Array(p.v2.f) : contour.map(v => v * p.v2.ratio);
        o2.frequency.setValueAtTime(c2[0], t0); o2.frequency.setValueCurveAtTime(c2, t0, dur);
        const g2 = ctx.createGain(); g2.gain.value = p.v2.gain; o2.connect(g2); g2.connect(sum); o2.start(t0); o2.stop(t0 + dur + 0.05);
      }
    }
    if (p.noise) {
      const n = this.noiseSrc(this.white, t0, dur); const bp = this.filt('bandpass', p.nf || 2500, p.nq || 1.2); const ng = ctx.createGain(); ng.gain.value = p.noise * 1.4;
      n.connect(bp); bp.connect(ng); ng.connect(envG);
    }
    return { t0, dur, env: envArr, open: p.open === undefined ? 1 : p.open };
  },

  // ---------- percussive & physical sounds ----------
  click(x, y, f = 2400, q = 8, dur = 0.03, gain = 0.3, wet = 0.15) {
    if (!this.ok) return; const ctx = this.ctx, t = this.t() + 0.002;
    const n = this.noiseSrc(this.white, t, dur + 0.05); const bp = this.filt('bandpass', f, q); const g = ctx.createGain();
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain, t + 0.0015); g.gain.exponentialRampToValueAtTime(0.0005, t + dur);
    n.connect(bp); bp.connect(g); g.connect(this.out(x, y, 1, wet));
  },
  tone(x, y, f0, f1, dur, gain = 0.2, type = 'sine', wet = 0.25, attack = 0.004) {
    if (!this.ok) return; const ctx = this.ctx, t = this.t() + 0.002;
    const o = ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t + dur);
    const g = ctx.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain, t + attack); g.gain.exponentialRampToValueAtTime(0.0005, t + dur);
    o.connect(g); g.connect(this.out(x, y, 1, wet)); o.start(t); o.stop(t + dur + 0.05);
  },
  burst(x, y, f, q, dur, gain, type = 'bandpass', wet = 0.2, buf, attack = 0.005) {
    if (!this.ok) return; const ctx = this.ctx, t = this.t() + 0.002;
    const n = this.noiseSrc(buf || this.white, t, dur + 0.05); const bp = this.filt(type, f, q); const g = ctx.createGain();
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain, t + attack); g.gain.exponentialRampToValueAtTime(0.0005, t + dur);
    n.connect(bp); bp.connect(g); g.connect(this.out(x, y, 1, wet));
  },
  flap(x, y, s = 1) {
    if (!this.ok) return; const ctx = this.ctx, t = this.t() + 0.002;
    const n = this.noiseSrc(this.pink, t, 0.2); const bp = this.filt('bandpass', 380 + 300 * s + rnd(-60, 60), 0.9); const g = ctx.createGain();
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.5 * s, t + 0.035); g.gain.exponentialRampToValueAtTime(0.001, t + 0.13);
    const hp = this.filt('bandpass', 2600, 1.4); const g2 = ctx.createGain(); g2.gain.setValueAtTime(0, t); g2.gain.linearRampToValueAtTime(0.06 * s, t + 0.02); g2.gain.exponentialRampToValueAtTime(0.001, t + 0.09);
    const o = this.out(x, y, 1, 0.12); n.connect(bp); bp.connect(g); g.connect(o); n.connect(hp); hp.connect(g2); g2.connect(o);
  },
  step(x, y, mat) {
    if (!this.ok) return;
    if (mat === 'wood') this.click(x, y, rnd(900, 1400), 9, 0.025, 0.08);
    else if (mat === 'stone' || mat === 'glass') this.click(x, y, rnd(2800, 3800), 5, 0.02, 0.07);
    else if (mat === 'water') this.burst(x, y, rnd(1200, 2000), 2, 0.06, 0.08);
    else if (mat === 'hand') this.burst(x, y, 600, 1, 0.03, 0.05, 'lowpass');
    else this.burst(x, y, rnd(2500, 4200), 1.5, 0.035, 0.05);
  },
  land(x, y, mat, s = 1) {
    if (!this.ok) return;
    this.burst(x, y, 320, 0.8, 0.09, 0.25 * s, 'lowpass');
    this.step(x, y, mat); if (mat === 'wood' || mat === 'leaf') this.burst(x, y, 3800, 1, 0.18, 0.05 * s);
  },
  peck(x, y, mat, s = 1) {
    if (!this.ok) return;
    switch (mat) {
      case 'wood': this.click(x, y, rnd(1050, 1500), 14, 0.05, 0.32 * s); this.tone(x, y, 700, 640, 0.05, 0.05 * s); break;
      case 'stone': this.click(x, y, rnd(3000, 4200), 6, 0.025, 0.28 * s); break;
      case 'glass': this.tone(x, y, 3300, 3280, 0.35, 0.06 * s); this.tone(x, y, 5100, 5050, 0.2, 0.03 * s); this.click(x, y, 4500, 4, 0.01, 0.1 * s); break;
      case 'metal': this.tone(x, y, 1730, 1720, 0.5, 0.06 * s); this.tone(x, y, 2950, 2930, 0.35, 0.035 * s); this.click(x, y, 3500, 3, 0.012, 0.15 * s); break;
      case 'water': this.plunk(x, y, 0.35 * s); break;
      case 'hand': this.burst(x, y, 900, 1.5, 0.03, 0.12 * s); this.click(x, y, 2200, 3, 0.012, 0.05 * s); break;
      case 'nut': this.click(x, y, rnd(1700, 2300), 10, 0.035, 0.25 * s); break;
      default: this.burst(x, y, rnd(700, 1100), 1.2, 0.05, 0.18 * s); this.burst(x, y, 3500, 1, 0.06, 0.05 * s);
    }
  },
  rustle(x, y, dur = 0.45, s = 1) { // feather shake
    if (!this.ok) return; const ctx = this.ctx, t = this.t() + 0.002;
    const n = this.noiseSrc(this.white, t, dur); const bp = this.filt('bandpass', 3200, 0.8); const g = ctx.createGain(); g.gain.value = 0;
    const am = ctx.createGain(); am.gain.value = 0.5; const l = ctx.createOscillator(); l.frequency.value = rnd(18, 26); const lg = ctx.createGain(); lg.gain.value = 0.5; l.connect(lg); lg.connect(am.gain); l.start(t); l.stop(t + dur + 0.05);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.22 * s, t + 0.06); g.gain.setTargetAtTime(0, t + dur * 0.6, dur * 0.18);
    n.connect(bp); bp.connect(am); am.connect(g); g.connect(this.out(x, y, 1, 0.15));
  },
  // on the frozen pond, what would splash only taps the ice
  onIce(x, y) { return typeof Water !== 'undefined' && Water.ice > 0.02 && Math.abs(y - W.waterY) < 40 && isWater(x) && Water.iceAt(x); },
  plunk(x, y, s = 1) {
    if (this.onIce(x, y)) return this.knock(x, y, 0.35 * s);
    this.tone(x, y, rnd(700, 1100) , rnd(220, 320), 0.09, 0.22 * s, 'sine', 0.3);
    this.burst(x, y, 1600, 1, 0.08, 0.1 * s);
    setTimeout(() => this.bubble(x, y, 0.4 * s), rnd(40, 120));
  },
  bubble(x, y, s = 1, f) {
    if (!this.ok) return; f = f || rnd(500, 1600);
    const ctx = this.ctx, t = this.t() + 0.002, o = ctx.createOscillator(), g = ctx.createGain(), d = rnd(0.02, 0.05);
    o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f * rnd(1.6, 2.4), t + d);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.08 * s, t + 0.004); g.gain.exponentialRampToValueAtTime(0.0005, t + d);
    o.connect(g); g.connect(this.out(x, y, 1, 0.35, this.amb)); o.start(t); o.stop(t + d + 0.02);
  },
  splash(x, y, s = 1) {
    if (!this.ok) return; if (this.onIce(x, y)) return this.click(x, y, rnd(2600, 3400), 4, 0.03, 0.18 * s); const ctx = this.ctx, t = this.t() + 0.002;
    const n = this.noiseSrc(this.white, t, 0.5); const lp = this.filt('lowpass', 4000, 0.7); const g = ctx.createGain();
    lp.frequency.setValueAtTime(5000, t); lp.frequency.exponentialRampToValueAtTime(700, t + 0.35);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.35 * s, t + 0.01); g.gain.exponentialRampToValueAtTime(0.001, t + 0.4);
    n.connect(lp); lp.connect(g); g.connect(this.out(x, y, 1, 0.3));
    for (let i = 0; i < 4 + 4 * s; i++) setTimeout(() => this.bubble(x, y, 0.8 * s), rnd(20, 380));
  },
  crack(x, y, s = 1) {
    if (!this.ok) return;
    this.click(x, y, 2300, 3, 0.05, 0.7 * s, 0.35); this.click(x, y, 4200, 6, 0.03, 0.4 * s);
    this.burst(x, y, 400, 1, 0.08, 0.35 * s, 'lowpass');
    setTimeout(() => this.click(x, y, 3300, 6, 0.02, 0.2 * s), 40);
    setTimeout(() => this.click(x, y, 1800, 8, 0.02, 0.15 * s), 85);
  },
  knock(x, y, s = 1) { this.click(x, y, rnd(1500, 1900), 6, 0.04, 0.35 * s); this.burst(x, y, 500, 1, 0.06, 0.2 * s, 'lowpass'); },
  bell(x, y, s = 1, pitch = 1, dest) { // small brass bell
    if (!this.ok) return; const ctx = this.ctx, t = this.t() + 0.002, o = dest || this.out(x, y, 1, 0.35);
    const parts = [[1, 1], [2.32, 0.5], [4.25, 0.25], [5.4, 0.15], [6.8, 0.08]];
    for (const [r, a] of parts) {
      const os = ctx.createOscillator(); os.frequency.value = 1480 * pitch * r * rnd(0.998, 1.002); const g = ctx.createGain();
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.09 * a * s, t + 0.002); g.gain.exponentialRampToValueAtTime(0.0003, t + (1.4 / r) + 0.2);
      os.connect(g); g.connect(o); os.start(t); os.stop(t + 1.7);
    }
  },
  snap(x, y, s = 1) { this.click(x, y, 2100, 2.5, 0.045, 0.75 * s, 0.25); this.click(x, y, 5200, 1.2, 0.02, 0.35 * s); },
  crunch(x, y, s = 1) { for (let i = 0; i < 3; i++) setTimeout(() => this.burst(x, y, rnd(1500, 3200), 2, 0.035, 0.12 * s), i * rnd(70, 110)); },
  gulp(x, y) { this.tone(x, y, 320, 170, 0.06, 0.08, 'sine', 0.1); },
  pluck(x, y) { this.click(x, y, 2600, 5, 0.02, 0.15); this.burst(x, y, 4500, 1, 0.15, 0.06); },
  tin(x, y, s = 1) { this.peck(x, y, 'metal', s * 1.4); this.tone(x, y, 980, 960, 0.4, 0.03 * s, 'triangle'); },
  swish(x, y, s = 1) { this.burst(x, y, 900, 0.7, 0.18, 0.08 * s, 'bandpass', 0.1, this.pink, 0.05); },
  thud(x, y, s = 1) { this.burst(x, y, 220, 0.9, 0.12, 0.3 * s, 'lowpass'); this.click(x, y, 1200, 2, 0.02, 0.06 * s); },

  // ---------- ambience ----------
  startAmbience() {
    const ctx = this.ctx, t = this.t();
    const mkLoop = (buf, rate = 1) => { const s = ctx.createBufferSource(); s.buffer = buf; s.loop = true; s.playbackRate.value = rate; s.start(t, Math.random()); return s; };
    // wind body
    // wind: not a constant bed but now and then a soft, breathy gust that swells and dies away (pink noise through a gentle
    // band-pass, panned to where it seems to come from); calm air is close to silent
    const w = mkLoop(this.pink, 0.8); this.windBP = this.filt('bandpass', 520, 0.55); this.windLP = this.filt('lowpass', 1400, 0.5); this.windG = ctx.createGain(); this.windG.gain.value = 0;
    w.connect(this.windBP); this.windBP.connect(this.windLP); this.windLP.connect(this.windG);
    if (ctx.createStereoPanner) { this.windPan = ctx.createStereoPanner(); this.windG.connect(this.windPan); this.windPan.connect(this.amb); } else this.windG.connect(this.amb);
    this.puff = null; this.nextPuff = rnd(8, 20);
    // leaves
    const l = mkLoop(this.pink, 0.9); this.leafBP = this.filt('bandpass', 3000, 0.7); this.leafG = ctx.createGain(); this.leafG.gain.value = 0.0;
    const leafHP = this.filt('highpass', 1800, 0.5);
    l.connect(leafHP); leafHP.connect(this.leafBP); this.leafBP.connect(this.leafG);
    if (ctx.createStereoPanner) { this.leafPan = ctx.createStereoPanner(); this.leafG.connect(this.leafPan); this.leafPan.connect(this.amb); } else this.leafG.connect(this.amb);
    // rain
    const r = mkLoop(this.pink, 1); const rh = this.filt('highpass', 500, 0.5), rl = this.filt('lowpass', 7000, 0.5); this.rainG = ctx.createGain(); this.rainG.gain.value = 0;
    r.connect(rh); rh.connect(rl); rl.connect(this.rainG); this.rainG.connect(this.amb);
    // water bed (trickle)
    const wb = mkLoop(this.white, 0.7); this.waterBP = this.filt('bandpass', 1300, 0.9); this.waterG = ctx.createGain(); this.waterG.gain.value = 0;
    wb.connect(this.waterBP); this.waterBP.connect(this.waterG);
    if (ctx.createStereoPanner) { this.waterPan = ctx.createStereoPanner(); this.waterG.connect(this.waterPan); this.waterPan.connect(this.amb); } else this.waterG.connect(this.amb);
    this.nextBubble = 0; this.nextCricket = 0; this.nextDistant = 6 + rnd(6); this.nextDrop = 0; this.nextFrog = 10;
  },
  ambience(dt, env) { // env: {wind, gust, rain, night, waterX, waterY, dayT}
    if (!this.ok) return; const t = this.t();
    const wind = env.wind;
    // the year: winter is crisp and quiet (no insects, no frogs, bare branches, snow that falls without a sound, the pond
    // under ice); summer evenings are full of crickets; spring and autumn in between
    const SW = SEASON.w, wi = SW.winter, snow = W.snow || 0, ice = typeof Water !== 'undefined' ? Water.ice : 0, bugs = SW.summer + SW.spring * 0.45 + SW.autumn * 0.6;
    // gusts: every so often (more often when it is windy), a breath of wind rises over two or three seconds, holds, and
    // fades over four or five, with a light stir of leaves riding on it; between them, all but silence
    const wk = Math.min(wind, 1.2);
    this.nextPuff -= dt;
    if (!this.puff && this.nextPuff < 0) { const up = rnd(1.8, 3.2), hold = rnd(0.5, 2), down = rnd(3.5, 5.5); this.puff = { t: 0, up, hold, down, dur: up + hold + down, lvl: (0.006 + 0.01 * wk) * rnd(0.7, 1.1), f: rnd(380, 650), pan: rnd(-0.6, 0.6) }; this.nextPuff = rnd(14, 40) / (0.6 + wk); }
    let e = 0; const P = this.puff;
    if (P) { P.t += dt; e = P.t < P.up ? Math.sin(P.t / P.up * PI / 2) ** 2 : P.t < P.up + P.hold ? 1 : Math.cos(clamp((P.t - P.up - P.hold) / P.down) * PI / 2) ** 2; if (P.t > P.dur) this.puff = null; }
    this.windG.gain.setTargetAtTime(0.0015 + (P ? P.lvl * e : 0), t, 0.25);
    if (P) { this.windBP.frequency.setTargetAtTime(P.f * (0.85 + 0.3 * e) * (1 + 0.25 * wi), t, 0.4); /* (a thinner, colder wind in winter) */ if (this.windPan) this.windPan.pan.setTargetAtTime(P.pan * (1 - e * 0.3), t, 0.6); }
    this.leafG.gain.setTargetAtTime(P ? 0.006 * e * e * (0.5 + wk * 0.5) * (1 - 0.8 * wi) : 0, t, 0.3); /* (bare twigs hardly rustle) */
    this.leafBP.frequency.setTargetAtTime(2600 + 800 * e, t, 0.5);
    if (this.leafPan && P) this.leafPan.pan.setTargetAtTime(P.pan * 0.8, t, 0.5);
    this.rainG.gain.setTargetAtTime(env.rain * 0.03 * (1 - 0.88 * snow), t, 1.2); /* a soft hush, under everything (snow: the faintest hush) */
    const ws = this.spatial(env.waterX, env.waterY);
    this.waterG.gain.setTargetAtTime(0.012 * ws.g * (1 - 0.5 * ice), t, 0.3); /* (under ice only the spring's own trickle) */ if (this.waterPan) this.waterPan.pan.setTargetAtTime(ws.pan, t, 0.3);
    // trickle bubbles: sparse, soft and low, so the spring is heard without nagging
    this.nextBubble -= dt;
    while (this.nextBubble < 0) { this.nextBubble += rnd(0.25, 0.7) * (1 + ice); if (ws.g > 0.12) this.bubble(env.waterX + rnd(-30, 30), env.waterY, 0.35 * ws.g, rnd(450, 1300)); }
    // raindrops
    if (env.rain * (1 - snow) > 0.05) { this.nextDrop -= dt; while (this.nextDrop < 0) { this.nextDrop += rnd(0.01, 0.08) / env.rain; this.click(this.cam.x + rnd(-1, 1) * this.cam.hw * 2, this.cam.y + rnd(-200, 200), rnd(2500, 7000), 3, 0.012, 0.016 * env.rain, 0.3); } }
    // crickets at night (and from dusk on a summer evening); frogs by the pond while it is open
    const eve = SW.summer * smoothstep(0.7, 0.78, env.dayT === undefined ? W.dayT : env.dayT), ck = Math.max(env.night, eve * 0.8);
    if (ck > 0.4 && bugs > 0.05 && env.rain < 0.6) {
      this.nextCricket -= dt * bugs * (1 + SW.summer * 0.6);
      if (this.nextCricket < 0) { this.nextCricket = rnd(0.5, 1.3); this.cricket(rnd(-1, 1), rnd(3900, 4700), ck * Math.min(1, 0.4 + bugs * 0.6)); }
    }
    if (env.night > 0.4 && ice < 0.3 && SW.winter < 0.5) { this.nextFrog -= dt * (1 - SW.autumn * 0.7); if (this.nextFrog < 0) { this.nextFrog = rnd(9, 30); this.frog(env.waterX - 300, env.waterY); } }
    // distant birds by day
    this.nextDistant -= dt;
    if (this.nextDistant < 0) {
      this.nextDistant = rnd(7, 22) * (env.rain > 0.3 ? 3 : 1) * (1 + 0.9 * wi) * (1 - 0.25 * SW.spring); /* (a quieter winter, a busier spring) */
      if (env.night < 0.3 && env.rain < 0.5) { const sp = this.distantSong(); if (env.onDistant) env.onDistant(sp); }
    }
  },
  cricket(pan, f, s) {
    const ctx = this.ctx, t = this.t() + 0.01; const out = this.ctx.createGain(); out.gain.value = 0.02 * s;
    let node = out; if (ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = pan; out.connect(p); node = p; } node.connect(this.amb);
    const n = rndi(2, 4);
    for (let i = 0; i < n; i++) {
      const o = ctx.createOscillator(); o.frequency.value = f; const g = ctx.createGain(); const ts = t + i * 0.055;
      g.gain.setValueAtTime(0, ts); g.gain.linearRampToValueAtTime(1, ts + 0.008); g.gain.linearRampToValueAtTime(0, ts + 0.035);
      o.connect(g); g.connect(out); o.start(ts); o.stop(ts + 0.05);
    }
  },
  frog(x, y) {
    const ctx = this.ctx, t = this.t() + 0.01, o = this.out(x, y, 0.5, 0.4, this.amb);
    for (let i = 0; i < rndi(2, 4); i++) this.syl(t + i * 0.32, { dur: 0.18, f: [190, 210, 180], wave: 'nasal', rasp: 0.7, raspHz: 38, formants: [[600, 3, 1], [1400, 4, 0.3]], env: [0, 1, 0.8, 0.3, 0], gain: 0.25 }, o);
  },
  distantSong() {
    const ctx = this.ctx; const side = chance(0.5) ? -1 : 1;
    const out = ctx.createGain(); out.gain.value = rnd(0.05, 0.11);
    const lp = this.filt('lowpass', 3800, 0.5); out.connect(lp);
    let node = lp; if (ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = side * rnd(0.4, 0.9); lp.connect(p); node = p; }
    node.connect(this.amb); const send = ctx.createGain(); send.gain.value = 1.3; node.connect(send); send.connect(this.verbIn);
    const kind = pick(['thrush', 'thrush', 'dove', 'tit', 'warbler', 'peck']);
    const t = this.t() + 0.05; let tt = t;
    if (kind === 'thrush') {
      const base = rnd(1800, 2600); const n = rndi(3, 7);
      for (let i = 0; i < n; i++) { const d = rnd(0.07, 0.2), a = base * rnd(0.8, 1.6), b = a * rnd(0.85, 1.25); this.syl(tt, { dur: d, f: [a, (a + b) / 2 * rnd(0.95, 1.1), b], wave: 'pure', vib: [rnd(20, 40), 0.01], formants: [[a, 1, 0.3]], dry: 1, env: [0, 1, 0.8, 0.5, 0], gain: 0.5 }, out); tt += d + rnd(0.02, 0.09); }
    } else if (kind === 'dove') {
      for (let i = 0; i < 3; i++) { const d = i === 1 ? 0.45 : 0.3; this.syl(tt, { dur: d, f: [520, 560, 500], wave: 'soft', formants: [[550, 2, 1]], dry: 1, env: [0, 0.8, 1, 0.6, 0], gain: 0.6 }, out); tt += d + 0.12; }
    } else if (kind === 'tit') {
      const f = rnd(3200, 4200); for (let i = 0; i < 2; i++) { this.syl(tt, { dur: 0.22, f: [f, f * 0.98], wave: 'pure', formants: [[f, 1, 0.2]], dry: 1, env: [0, 1, 1, 0.7, 0], gain: 0.45 }, out); this.syl(tt + 0.28, { dur: 0.2, f: [f * 0.84, f * 0.83], wave: 'pure', formants: [[f, 1, 0.2]], dry: 1, env: [0, 1, 1, 0.7, 0], gain: 0.4 }, out); tt += 0.8; }
    } else if (kind === 'warbler') {
      const n = rndi(8, 16), base = rnd(3000, 4500);
      for (let i = 0; i < n; i++) { const d = rnd(0.03, 0.06); const a = base * rnd(0.8, 1.3); this.syl(tt, { dur: d, f: [a, a * rnd(0.7, 1.3)], wave: 'soft', formants: [[a, 1, 0.2]], dry: 1, env: [0, 1, 0.5, 0], gain: 0.4 }, out); tt += d + 0.015; }
    } else {
      const n = rndi(10, 18); for (let i = 0; i < n; i++) { const o = this.ctx.createBufferSource(); o.buffer = this.white; const bp = this.filt('bandpass', 1100, 6); const g = ctx.createGain(); const ts = t + i * 0.045; g.gain.setValueAtTime(0, ts); g.gain.linearRampToValueAtTime(1.2 * (1 - i / n * 0.5), ts + 0.002); g.gain.exponentialRampToValueAtTime(0.001, ts + 0.03); o.connect(bp); bp.connect(g); g.connect(out); o.start(ts, Math.random()); o.stop(ts + 0.04); }
    }
    return { kind, side };
  },
};
