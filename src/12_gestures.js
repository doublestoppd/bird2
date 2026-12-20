// ---------- gesture library: timed posture overlays ----------
// each returns {name, dur, fn(b,u,T,dt,g), end(b)}
const G = {
  preen(spot) {
    const spots = { breast: [21, 3, 1], flank: [6, 6, 1], back: [-4, -14, -1], wing: [2, -6, -1], under: [6, 2, 1], tail: [-24, -3, -1], belly: [10, 12, 1] };
    const s = spots[spot] || spots.breast; const dur = rnd(1.2, 3.2); let nibT = 0;
    return { name: 'preen', dur, fn(b, u, T, dt) {
      const ramp = smoothstep(0, 0.12, u) * smoothstep(1, 0.85, u);
      const p = b.bodyToW(s[0] + Math.sin(b.t * 7) * 2, s[1] + Math.cos(b.t * 5) * 1.5);
      if (ramp > 0.3) { T.headWorld = [lerp(b.hx, p[0], 0.9), lerp(b.hy, p[1] - (s[2] < 0 ? 8 : 4), 0.9)]; T.hfOver = s[2]; T.haOver = s[2] > 0 ? 1.15 : -0.65; T.tuck = 0.4 * ramp; }
      nibT -= dt; if (nibT < 0) { nibT = rnd(0.06, 0.18); b.sp.beak.kick(rnd(3, 7)); if (chance(0.2)) Snd.burst(p[0], p[1], 4200, 1.5, 0.04, 0.03); }
      T.fluff = Math.max(T.fluff, 0.45 * ramp + 0.2); T.lid = Math.max(T.lid, 0.35 * ramp);
      if (spot === 'under') { T.out = 0.6 * ramp; T.foldN = 1 - 0.5 * ramp; T.flapN = lerp(-PI / 2 + 0.12, -0.6, ramp); }
      if (spot === 'wing') T.droop = 0.4 * ramp;
      if (spot === 'tail') { T.tailA = 0.35; T.tailSp = 0.5 * ramp; }
      if (chance(dt * 0.15)) Parts.add({ kind: 'down', x: p[0], y: p[1], vx: rnd(-10, 10), vy: 0, a: rnd(TAU), ph: rnd(TAU), life: 8 });
    } };
  },
  shake(wet) {
    let snd = false;
    return { name: 'shake', dur: 0.8, fn(b, u, T) {
      if (!snd) { snd = true; Snd.rustle(b.cx, b.cy, 0.55, 0.8 + (wet ? 0.4 : 0)); }
      T.fluff = u < 0.65 ? 1 : 0.05; b.shake = u > 0.12 && u < 0.62 ? Math.sin((u - 0.12) / 0.5 * PI) : 0; T.tailSp = 0.5 * b.shake; T.crest = 0.8 * b.shake; T.lid = 0.6 * b.shake;
      if (b.wet > 0.1 && b.shake > 0.5 && chance(0.6)) Parts.add({ kind: 'drop', x: b.cx + rnd(-15, 15), y: b.cy + rnd(-10, 10), vx: rnd(-160, 160), vy: rnd(-150, 20), life: 1 });
      if (b.shake > 0.5 && chance(0.04)) Parts.add({ kind: 'down', x: b.cx, y: b.cy, vx: rnd(-20, 20), vy: -10, a: 0, ph: rnd(TAU), life: 8 });
    }, end(b) { b.shake = 0; b.wet *= 0.6; } };
  },
  scratch() {
    return { name: 'scratch', dur: rnd(1.1, 1.8), fn(b, u, T) {
      const ramp = smoothstep(0, 0.2, u) * smoothstep(1, 0.8, u); const f = b.feet[1];
      T.neck = 0.25; T.haOver = 0.6 + Math.sin(b.t * 3) * 0.1; T.lean = -1.5 * ramp; T.droop = 0.3 * ramp; T.lid = 0.5 * ramp;
      if (ramp > 0.05) { f.lift = ramp; const s = Math.sin(b.t * 70) * 1.5 * (ramp > 0.8 ? 1 : 0); f.x = lerp(b.x + b.F * 2.6, b.hx - b.F * 4, ramp); f.y = lerp(b.y, b.hy + 8 + s, ramp); }
      if (ramp > 0.8 && chance(0.15)) Snd.burst(b.hx, b.hy, 5000, 2, 0.02, 0.02);
    }, end(b) { b.feet[1].lift = 0; b.feet[1].y = b.y; } };
  },
  stretch() {
    return { name: 'stretch', dur: 2.2, fn(b, u, T) {
      const a = smoothstep(0, 0.15, u) * smoothstep(0.55, 0.45, u), c = smoothstep(0.5, 0.62, u) * smoothstep(0.9, 0.8, u);
      T.foldN = 1 - a * 0.85; T.flapN = lerp(-PI / 2 + 0.12, -1.25, a); T.sweep = -0.7 * a; T.spreadN = 1; T.tailSp = 0.7 * a; T.tailA = 0.2 + 0.15 * a;
      const f = b.feet[1]; if (a > 0.05) { f.lift = a; f.x = b.x - b.F * 18 * a; f.y = b.y - 6 * a; } else if (u > 0.5 && f.lift) { f.lift = 0; f.x = b.x + b.F * 2.6; f.y = b.y; }
      if (c > 0) { T.foldN = 1 - c * 0.6; T.foldF = 1 - c * 0.6; T.flapN = lerp(-PI / 2 + 0.12, 1.3, c); T.flapF = T.flapN; T.neck = 0.8; T.crest = 0.7; }
      T.lid = Math.max(T.lid, 0.4 * (a + c));
    }, end(b) { b.feet[1].lift = 0; b.feet[1].y = b.y; } };
  },
  wipe(b0) {
    let side = 1, last = 0;
    return { name: 'wipe', dur: rnd(1, 1.6), fn(b, u, T) {
      const k = Math.floor(u * 4); if (k !== last) { last = k; side = -side; Snd.burst(b.x, b.y, 2500, 2, 0.08, 0.05); }
      const ph = (u * 4) % 1; const x = b.x + b.F * (12 + side * (ph - 0.5) * 10), y = b.y - 3;
      T.headWorld = [x - b.F * 14, y - 6]; T.haOver = 0.6; T.crouch = 0.7; T.ba = -0.2;
    } };
  },
  yawn() {
    return { name: 'yawn', dur: 1.3, fn(b, u, T) { const a = Math.sin(u * PI); T.beak = a * 0.95; T.haOver = -0.55 * a; T.lid = 0.7 * a; T.neck = 0.6 + 0.3 * a; T.fluff = Math.max(T.fluff, 0.4); } };
  },
  tailflick() { return { name: 'tailflick', dur: 0.4, fn(b, u, T) { const a = Math.sin(u * PI); T.tailA = 0.18 - 0.55 * a; T.tailSp = 0.5 * a; } }; },
  wingflick() { return { name: 'wingflick', dur: 0.32, fn(b, u, T) { const a = Math.sin(u * PI); T.out = 0.7 * a; T.foldN = 1 - 0.4 * a; T.foldF = T.foldN; T.flapN = lerp(-PI / 2 + 0.12, -0.8, a); T.flapF = T.flapN; } }; },
  bob() { return { name: 'bob', dur: 0.45, fn(b, u, T) { T.crouch = 0.4 + Math.sin(u * TAU) * 0.35; T.tailA = 0.2 - Math.sin(u * TAU) * 0.2; } }; },
  swallow() { return { name: 'swallow', dur: 0.45, fn(b, u, T) { const a = Math.sin(u * PI); T.haOver = -0.6 * a; T.beak = 0.25 * Math.sin(u * TAU * 2) ** 2; T.neck = 0.7; } }; },
  mandibulate(d = 0.6) { return { name: 'chew', dur: d, fn(b, u, T) { T.beak = 0.35 * Math.abs(Math.sin(u * PI * 6)); T.haOver = 0.25; } }; },
  beg(target) {
    return { name: 'beg', dur: 1.6, fn(b, u, T) { T.crouch = 0.85; T.ba = -0.25; T.neck = 0.55; T.haOver = -0.5; T.beak = 0.15 + 0.5 * Math.abs(Math.sin(u * PI * 5)); T.out = 0.6; T.foldN = 0.75; T.foldF = 0.75; T.droop = 0.5; b.quiver = 1; T.crest = 0.2; T.fluff = 0.5; T.tailSp = 0.3; }, end(b) { b.quiver = 0; } };
  },
  threat(dur = 1.4) {
    return { name: 'threat', dur, fn(b, u, T) { const a = smoothstep(0, 0.15, u) * smoothstep(1, 0.8, u); T.crest = 1; T.ba = lerp(T.ba, -0.15, a); T.out = 0.5 * a; T.foldN = 1 - 0.3 * a; T.beak = 0.5 * a * (0.6 + 0.4 * Math.sin(u * 30)); T.tailSp = 0.6 * a; T.fluff = 0.05; T.neck = 0.5; T.lean = 2 * a; } };
  },
  drink(pt) {
    let sipped = 0;
    return { name: 'drink', dur: 2.6, fn(b, u, T) {
      const ph = (u * 2) % 1;
      if (ph < 0.45) { T.headReach = [pt[0], pt[1] + 3]; T.crouch = 0.7; T.ba = -0.15; if (ph > 0.25 && sipped < Math.floor(u * 2) + 1) { sipped = Math.floor(u * 2) + 1; Water.ripple(pt[0], 0.3); Water.disturb(pt[0], 6, 1); Snd.burst(pt[0], pt[1], 1800, 3, 0.05, 0.05); } }
      else { T.haOver = -0.75 * Math.sin((ph - 0.45) / 0.55 * PI); T.neck = 0.65; T.beak = 0.15 * Math.sin((ph - 0.45) / 0.55 * PI * 4) ** 2; }
    } };
  },
  bathe() {
    let next = 0;
    return { name: 'bathe', dur: rnd(2.2, 3.2), fn(b, u, T, dt) {
      const k = Math.sin(b.t * 15); T.crouch = 1; T.ba = -0.05 + Math.sin(b.t * 6) * 0.12; T.foldN = 0.35; T.foldF = 0.35; T.flapN = -0.4 + k * 0.6; T.flapF = T.flapN; T.out = 0.6; T.tailSp = 0.6; T.tailA = 0.25 + k * 0.1; T.fluff = 0.7; T.neck = 0.2; T.haOver = 0.5 + Math.sin(b.t * 4) * 0.4; T.lid = 0.5;
      T.headWorld = [b.x + b.F * 14, W.waterY - 3 + Math.sin(b.t * 5) * 5];
      next -= dt; if (next < 0) { next = rnd(0.05, 0.14); Parts.add({ kind: 'drop', x: b.cx + rnd(-18, 18), y: W.waterY - 4, vx: rnd(-140, 140), vy: rnd(-260, -80), life: 1.2, r: rnd(1, 2) }); Water.disturb(b.x + rnd(-15, 15), rnd(-25, 25), 2); if (chance(0.35)) Snd.burst(b.x, b.y, rnd(1200, 2600), 1.2, 0.08, 0.12); if (chance(0.2)) Water.ripple(b.x + rnd(-10, 10), 0.6); }
      b.wet = Math.min(1, b.wet + dt * 0.5);
    } };
  },
  sunbathe(dur) {
    return { name: 'sunbathe', dur, fn(b, u, T) { const a = smoothstep(0, 0.1, u) * smoothstep(1, 0.9, u); T.droop = 0.9 * a; T.out = 0.8 * a; T.foldN = 1 - 0.55 * a; T.foldF = 1 - 0.55 * a; T.flapN = lerp(-PI / 2 + 0.12, -1.05, a); T.flapF = T.flapN; T.tailSp = 0.8 * a; T.fluff = Math.max(T.fluff, 0.7 * a); T.beak = 0.25 * a; T.lid = 0.55 * a; T.crest = 0.65 * a; T.haOver = 0.25 * a + Math.sin(b.t * 0.5) * 0.1; T.crouch = 0.75; b.pant = 0.6 * a; } };
  },
  dig(pt) {
    let next = 0;
    return { name: 'dig', dur: rnd(1.2, 1.8), fn(b, u, T, dt) {
      next -= dt; const k = Math.sin(b.t * 18);
      T.headReach = [pt[0] + k * 5, pt[1] + Math.abs(k) * 2]; T.crouch = 0.6; T.ba = -0.2;
      if (next < 0) { next = rnd(0.12, 0.22); Snd.peck(pt[0], pt[1], 'soil', 0.6); for (let i = 0; i < 2; i++) Parts.add({ kind: 'crumb', x: pt[0], y: pt[1] - 2, vx: rnd(-70, 70), vy: rnd(-120, -40), life: 1.5, c: '#4a3a26' }); }
    } };
  },
  headshake() { let s = 0; return { name: 'headshake', dur: 0.6, fn(b, u, T) { T.haOver = Math.sin(u * TAU * 4) * 0.5; T.neck = 0.6; if (b.held && b.held.type === 'bell' && Math.floor(u * 8) !== s) { s = Math.floor(u * 8); Snd.bell(b.hx, b.hy, 0.35, 1); World_onSound && World_onSound('bell', b.hx, b.hy, 0.2, b.held); } } }; },
  flick() { return { name: 'flick', dur: 0.3, fn(b, u, T) { T.haOver = lerp(0.5, -0.8, ease(u)); T.neck = lerp(0.3, 0.8, u); } }; },
  lookdown(pt) { return { name: 'lookdown', dur: 1, fn(b, u, T) { T.neck = 0.7; T.headFwd = 0.5; } }; },
  // a nut held down under one foot against the perch, the bird crouched over it to hammer at it
  footHold(o, dur) {
    return { name: 'footHold', dur, fn(b, u, T) { const i = b.F > 0 ? 1 : 0, f = b.feet[i]; if (o.removed || o.held) { f.lift = 0; return; }
      f.lift = 0.25; f.x = o.x - b.F * 1.5; f.y = o.y - o.r * 0.6; T.crouch = Math.max(T.crouch, 0.8); T.ba = Math.max(T.ba, -0.3); T.hfOver = 1; if (b.reach) T.haOver = 1.2; }, // (the bill driven steeply down onto it)
    end(b) { for (const f of b.feet) { f.lift = 0; f.y = b.y; } } };
  },
  hunch(d) { return { name: 'hunch', dur: d, fn(b, u, T) { T.neck = 0.1; T.crouch = 0.75; T.fluff = Math.max(T.fluff, 0.55); } }; },
};
// run a gesture and wait for it
Mind.prototype.doG = function* (g) { const h = this.b.gesture(g.name, g.dur, g.fn, g.end); while (!h.done) yield; };
Mind.prototype.wait = function* (t) { const end = this.t + t; while (this.t < end) yield; };
Mind.prototype.waitFor = function* (fn, max = 5) { const end = this.t + max; while (!fn() && this.t < end) yield; };
