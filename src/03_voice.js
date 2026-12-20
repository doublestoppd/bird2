// ---------- the bird's voice: a small repertoire of synthesized calls with emotional prosody ----------
class Voice {
  constructor(sig) { this.sig = sig; this.envs = []; this.busyUntil = 0; this.lastCall = {}; this.heard = {}; this.subsongUntil = 0; (Snd.voices || (Snd.voices = [])).push(this); if (Snd.voices.length > 40 && typeof FLOCK !== 'undefined') Snd.voices = Snd.voices.filter(v => v === this || FLOCK.some(f => f.b.voice === v)); } // (keep the voices of birds still here)
  get busy() { return Snd.ok && Snd.t() < this.busyUntil; }
  hear(token, w = 1) { // remember sounds for later mimicry
    const h = this.heard[token] || (this.heard[token] = { n: 0, last: 0 }); h.n += w; h.last = Snd.t();
  }
  amp() { // current beak opening implied by the voice
    if (!Snd.ok) return 0; const t = Snd.t() + 0.025; let a = 0;
    for (let i = this.envs.length - 1; i >= 0; i--) {
      const e = this.envs[i]; if (t > e.t0 + e.dur + 0.1) { this.envs.splice(i, 1); continue; }
      if (t < e.t0) continue; const u = clamp((t - e.t0) / e.dur) * (e.env.length - 1), k = Math.floor(u), f = u - k;
      const v = lerp(e.env[k] || 0, e.env[Math.min(e.env.length - 1, k + 1)] || 0, f) * e.open; if (v > a) a = v;
    }
    return a;
  }
  _out(x, y, g = 1, wet = 0.22) { return Snd.out(x, y, g, wet); }
  _push(r) { this.envs.push(r); this.busyUntil = Math.max(this.busyUntil, r.t0 + r.dur + 0.05); }
  // emo: {val, aro} ; returns duration seconds
  say(type, x, y, emo = { val: 0, aro: 0.4 }, o = {}) {
    if (!Snd.ok) return 0.3;
    const V = this.sig, a = clamp(emo.aro), v = clamp(emo.val, -1, 1);
    const t0 = Snd.t() + 0.03; let t = t0; const vol = o.vol === undefined ? 1 : o.vol;
    const out = this._out(x, y, vol, o.wet === undefined ? 0.22 : o.wet);
    const F = (f) => f * V.p, FM = (f) => f * V.f;
    const S = (p) => { const r = Snd.syl(t, p, out); this._push(r); return r; };
    this.lastCall[type] = t0;
    switch (type) {
      case 'kraa': case 'query': case 'contact': {
        const n = o.n || (type === 'contact' ? rndi(1, 3) : 1);
        for (let i = 0; i < n; i++) {
          const f0 = F(560) * (1 + 0.28 * a) * rnd(0.95, 1.06) * (1 - i * 0.03);
          const dur = rnd(0.2, 0.3) * (1 - 0.3 * a) * (type === 'query' ? 0.8 : 1);
          const end = type === 'query' ? 1.38 : v > 0.25 ? 1.02 : 0.8;
          S({ dur, f: [f0 * 0.82, f0 * 1.08, f0 * 1.06, f0 * (end * 0.98 + 0.02)], wave: 'rasp', rasp: clamp(0.3 + 0.35 * a + 0.25 * V.r - 0.15 * v), raspHz: 68 + 55 * a + 20 * V.r, jitter: 0.12 + 0.22 * a, noise: 0.12 + 0.18 * a, nf: 2300,
            formants: [[FM(1150), 4, 1], [FM(2450), 5, 0.75], [FM(3700), 6, 0.3]], env: [0, 0.85, 1, 0.95, 0.78, 0.4, 0], gain: (0.34 + 0.28 * a) * (type === 'query' ? 0.7 : 1) });
          t += dur + rnd(0.12, 0.22);
        }
        break;
      }
      case 'alarm': {
        const n = o.n || rndi(3, 5);
        for (let i = 0; i < n; i++) {
          const f0 = F(820) * rnd(0.96, 1.05); const dur = rnd(0.16, 0.22);
          S({ dur, f: [f0 * 1.05, f0 * 1.18, f0 * 0.92, f0 * 0.66], wave: 'rasp', rasp: 0.75, raspHz: 115, jitter: 0.45, noise: 0.35, nf: 2600, formants: [[FM(1300), 3, 1], [FM(2700), 4, 0.8], [FM(4100), 5, 0.4]], env: [0, 1, 0.95, 0.7, 0.3, 0], gain: 0.45 });
          t += dur + rnd(0.07, 0.13);
        }
        break;
      }
      case 'squawk': {
        S({ dur: 0.13, f: [F(1150), F(1450), F(900)], wave: 'rasp', rasp: 0.65, raspHz: 120, jitter: 0.6, noise: 0.45, nf: 2900, formants: [[FM(1400), 3, 1], [FM(3000), 4, 0.6]], env: [0, 1, 0.7, 0.2, 0], gain: 0.42 * vol });
        break;
      }
      case 'tuk': case 'rattle': {
        const n = type === 'rattle' ? rndi(9, 16) : (o.n || rndi(1, 3)); const base = F(1650) * rnd(0.9, 1.1);
        const gap = type === 'rattle' ? rnd(0.036, 0.048) : rnd(0.1, 0.18);
        for (let i = 0; i < n; i++) {
          const f = base * (1 - i * 0.012);
          S({ dur: 0.045, f: [f * 0.6, f * 0.5], wave: 'soft', toneGain: 0.45, noise: 0.9, nf: f, nq: 7, formants: [[f, 9, 1]], dry: 0.1, env: [0, 1, 0.35, 0.08, 0], gain: (type === 'rattle' ? 0.32 : 0.24) * (1 - i / n * 0.3), open: 0.45 });
          t += gap;
        }
        break;
      }
      case 'bell': {
        const b = F(1350) * rnd(0.95, 1.08); const n = o.n || rndi(2, 3);
        const notes = n === 2 ? [[b, b * 1.12, 0.1], [b * 1.55, b * 1.5, 0.17]] : [[b * 1.2, b * 1.15, 0.08], [b * 0.92, b * 0.9, 0.1], [b * 1.55, b * 1.52, 0.18]];
        for (const [f1, f2, d] of notes) { S({ dur: d, f: [f1, (f1 + f2) / 2, f2], wave: 'soft', vib: [28, 0.012], noise: 0.03, nf: 3000, formants: [[f1 * 1.4, 1, 0.3]], dry: 1, env: [0, 1, 0.9, 0.7, 0.3, 0], gain: 0.27 * vol, open: 0.5 }); t += d + 0.025; }
        break;
      }
      case 'coo': {
        const f0 = F(430) * rnd(0.95, 1.05); const dur = rnd(0.35, 0.5);
        S({ dur, f: [f0 * 0.95, f0 * 1.08, f0 * 1.05, f0 * 0.9], wave: 'soft', rasp: 0.45, raspHz: rnd(24, 30), noise: 0.07, nf: 900, formants: [[FM(650), 3, 1], [FM(1300), 4, 0.4]], dry: 0.4, env: [0, 0.6, 1, 0.9, 0.6, 0.2, 0], gain: 0.3 * vol, open: 0.25 });
        break;
      }
      case 'purr': { // soft contented churr
        const dur = rnd(0.25, 0.45);
        S({ dur, f: [F(820), F(780), F(760)], wave: 'nasal', rasp: 0.7, raspHz: rnd(36, 46), noise: 0.25, nf: 1500, formants: [[FM(1100), 3, 1], [FM(2300), 4, 0.3]], env: [0, 0.8, 1, 0.8, 0.3, 0], gain: 0.13 * vol, open: 0.15 });
        break;
      }
      case 'growl': {
        const dur = rnd(0.4, 0.6);
        S({ dur, f: [F(290), F(275), F(240)], wave: 'rasp', rasp: 0.85, raspHz: 30, jitter: 0.3, noise: 0.35, nf: 1000, formants: [[FM(700), 2, 1], [FM(1800), 3, 0.4]], env: [0, 0.7, 1, 1, 0.7, 0], gain: 0.38 * vol, open: 0.35 });
        break;
      }
      case 'beg': {
        const n = o.n || rndi(3, 6);
        for (let i = 0; i < n; i++) { const d = rnd(0.2, 0.3); const f0 = F(2400) * rnd(0.95, 1.05); S({ dur: d, f: [f0, f0 * 1.22, f0 * 1.08], wave: 'reed', rasp: 0.25, raspHz: 50, noise: 0.5, nf: 3200, nq: 1.5, formants: [[3000, 3, 1]], env: [0, 1, 0.9, 0.6, 0], gain: 0.25 * vol, open: 1 }); t += d + rnd(0.06, 0.14); }
        break;
      }
      case 'greet': {
        for (let i = 0; i < 2; i++) { const f0 = F(600) * (1 + i * 0.1); const d = 0.2; S({ dur: d, f: [f0 * 0.85, f0, f0 * 1.15], wave: 'rasp', rasp: 0.3, raspHz: 80, jitter: 0.1, noise: 0.1, nf: 2300, formants: [[FM(1150), 4, 1], [FM(2450), 5, 0.7]], env: [0, 1, 1, 0.7, 0], gain: 0.42 }); t += d + 0.13; }
        t += 0.08; const b = F(1400); for (const [f1, f2, d] of [[b, b * 1.1, 0.09], [b * 1.5, b * 1.48, 0.15]]) { S({ dur: d, f: [f1, f2], wave: 'soft', vib: [26, 0.01], formants: [[f1, 1, 0.3]], dry: 1, env: [0, 1, 0.8, 0.4, 0], gain: 0.26, open: 0.5 }); t += d + 0.03; }
        break;
      }
      case 'subsong': { // quiet, rambling private song: clicks, warbles, soft kraas and mimicry
        const len = o.len || rnd(2.5, 5.5); const end = t0 + len;
        const g = 0.5;
        while (t < end) {
          const r = Math.random();
          if (r < 0.28) { const n = rndi(2, 6), base = F(rnd(1700, 2600)); for (let i = 0; i < n; i++) { const d = rnd(0.05, 0.11); const f1 = base * rnd(0.8, 1.3), f2 = base * rnd(0.8, 1.4); S({ dur: d, f: [f1, (f1 + f2) / 2 * rnd(0.9, 1.15), f2], wave: pick(['soft', 'pure', 'reed']), noise: 0.06, nf: 3000, formants: [[2400, 1, 0.3]], dry: 1, env: [0, 1, 0.7, 0.4, 0], gain: 0.13 * g, open: 0.3 }); t += d + rnd(0.01, 0.04); } }
          else if (r < 0.45) { const n = rndi(1, 4), f = F(rnd(1400, 2000)); for (let i = 0; i < n; i++) { S({ dur: 0.04, f: [f * 0.6, f * 0.5], wave: 'soft', toneGain: 0.4, noise: 0.9, nf: f, nq: 7, formants: [[f, 9, 1]], dry: 0.1, env: [0, 1, 0.3, 0.05, 0], gain: 0.16 * g, open: 0.3 }); t += rnd(0.06, 0.12); } }
          else if (r < 0.58) { const f0 = F(rnd(500, 650)), d = rnd(0.12, 0.2); S({ dur: d, f: [f0 * 0.9, f0 * 1.05, f0 * 0.9], wave: 'rasp', rasp: 0.4, raspHz: 70, noise: 0.1, nf: 2200, formants: [[FM(1100), 4, 1], [FM(2400), 5, 0.6]], env: [0, 1, 0.9, 0.5, 0], gain: 0.12 * g, open: 0.5 }); t += d; }
          else if (r < 0.7) { const f0 = F(rnd(700, 950)), d = rnd(0.2, 0.4); S({ dur: d, f: [f0, f0 * 0.96, f0 * 0.93], wave: 'nasal', rasp: 0.7, raspHz: rnd(35, 50), noise: 0.2, nf: 1600, formants: [[FM(1100), 3, 1]], env: [0, 0.8, 1, 0.6, 0], gain: 0.09 * g, open: 0.2 }); t += d; }
          else if (r < 0.82) { const f0 = F(rnd(2200, 3600)), d = rnd(0.12, 0.3); S({ dur: d, f: [f0, f0 * rnd(1.1, 1.4), f0 * rnd(0.7, 1.0), f0 * rnd(1.0, 1.3)], wave: 'pure', vib: [rnd(20, 45), 0.02], noise: 0.04, nf: 3500, formants: [[f0, 1, 0.2]], dry: 1, env: [0, 1, 0.8, 0.8, 0.4, 0], gain: 0.1 * g, open: 0.25 }); t += d; }
          else { const tok = this.pickMimic(); if (tok) { t += this._mimicAt(tok, t, out, 0.45); } }
          t += rnd(0.05, 0.35);
        }
        this.subsongUntil = t;
        break;
      }
      case 'mimic': { const tok = o.token || this.pickMimic(); if (tok) t += this._mimicAt(tok, t, out, 0.9); break; }
    }
    return Math.max(0.1, this.busyUntil - t0);
  }
  pickMimic() {
    const ks = Object.keys(this.heard); if (!ks.length) return null;
    return weightedPick(ks, k => Math.min(6, this.heard[k].n) + (Snd.t() - this.heard[k].last < 120 ? 3 : 0));
  }
  _mimicAt(tok, t, out, g) {
    const S = (p) => { const r = Snd.syl(t, p, out); this._push(r); return r; };
    const P = rnd(0.94, 1.06);
    switch (tok) {
      case 'bell': S({ dur: 0.7, f: [1480 * P, 1478 * P], wave: 'pure', v2: { ratio: 2.32, gain: 0.25, wave: 'pure' }, noise: 0.05, nf: 3000, formants: [[1500, 1, 0.3]], dry: 1, env: [0, 1, 0.55, 0.32, 0.18, 0.09, 0.04, 0], gain: 0.2 * g, open: 0.3 }); return 0.75;
      case 'snap': S({ dur: 0.05, f: [2100, 1900], wave: 'soft', toneGain: 0.2, noise: 1, nf: 2200, nq: 2.5, formants: [[2200, 3, 1]], dry: 0.4, env: [0, 1, 0.3, 0.05, 0], gain: 0.5 * g, open: 0.5 }); return 0.08;
      case 'splash': S({ dur: 0.4, f: [600, 500], tone: 0, noise: 1, nf: 1800, nq: 0.6, formants: [[1500, 1, 0.5]], dry: 1, env: [0, 1, 0.5, 0.25, 0.1, 0], gain: 0.25 * g, open: 0.4 }); return 0.4;
      case 'plunk': S({ dur: 0.1, f: [950 * P, 600, 320], wave: 'pure', noise: 0.1, nf: 1500, formants: [[900, 1, 0.5]], dry: 1, env: [0, 1, 0.6, 0.2, 0], gain: 0.35 * g, open: 0.4 }); return 0.12;
      case 'crack': S({ dur: 0.05, f: [2300, 2000], wave: 'soft', toneGain: 0.1, noise: 1, nf: 2300, nq: 3, formants: [[2300, 3, 1]], dry: 0.5, env: [0, 1, 0.2, 0], gain: 0.5 * g, open: 0.6 }); return 0.08;
      case 'tin': S({ dur: 0.5, f: [1730 * P, 1725 * P], wave: 'pure', v2: { ratio: 1.7, gain: 0.5, wave: 'pure' }, noise: 0.05, nf: 2500, formants: [[1730, 1, 0.4]], dry: 1, env: [0, 1, 0.5, 0.25, 0.1, 0], gain: 0.16 * g, open: 0.3 }); return 0.5;
      case 'dove': { let tt = 0; for (let i = 0; i < 3; i++) { const d = i === 1 ? 0.4 : 0.26; Snd.syl(t + tt, { dur: d, f: [520 * P, 555 * P, 500 * P], wave: 'soft', formants: [[550, 2, 1]], dry: 1, env: [0, 0.8, 1, 0.6, 0], gain: 0.3 * g, open: 0.15 }, out); this._push({ t0: t + tt, dur: d, env: [0, 0.8, 1, 0.6, 0], open: 0.15 }); tt += d + 0.1; } return tt; }
      case 'tit': { const f = 3600 * P; S({ dur: 0.22, f: [f, f * 0.98], wave: 'pure', formants: [[f, 1, 0.2]], dry: 1, env: [0, 1, 1, 0.7, 0], gain: 0.25 * g, open: 0.2 }); t += 0.27; S({ dur: 0.2, f: [f * 0.84, f * 0.83], wave: 'pure', formants: [[f, 1, 0.2]], dry: 1, env: [0, 1, 1, 0.7, 0], gain: 0.22 * g, open: 0.2 }); return 0.5; }
      case 'thrush': { let tt = 0; const base = 2200 * P; for (let i = 0; i < 4; i++) { const d = rnd(0.08, 0.16), a = base * rnd(0.8, 1.5); Snd.syl(t + tt, { dur: d, f: [a, a * rnd(0.9, 1.2)], wave: 'pure', vib: [30, 0.01], formants: [[a, 1, 0.3]], dry: 1, env: [0, 1, 0.8, 0.5, 0], gain: 0.28 * g }, out); this._push({ t0: t + tt, dur: d, env: [0, 1, 0.8, 0.5, 0], open: 0.25 }); tt += d + 0.05; } return tt; }
      case 'whistle': { const f = 1900 * P; S({ dur: 0.45, f: [f * 0.8, f * 1.1, f * 1.25, f * 0.95], wave: 'pure', noise: 0.08, nf: 2500, formants: [[f, 1, 0.3]], dry: 1, env: [0, 1, 1, 0.9, 0.5, 0], gain: 0.25 * g, open: 0.25 }); return 0.45; }
      case 'frog': S({ dur: 0.2, f: [200, 215, 185], wave: 'nasal', rasp: 0.7, raspHz: 38, formants: [[600, 3, 1]], env: [0, 1, 0.8, 0.3, 0], gain: 0.3 * g, open: 0.2 }); return 0.22;
      default: if (typeof VSPEC !== 'undefined' && VSPEC[tok]) { const d = visitorSongTo(tok, t, out, g * 0.9); this._push({ t0: t, dur: d, env: [0, 1, 1, 0.8, 0], open: 0.2 }); return d; } return 0; // a visitor's song, picked up
    }
  }
}
