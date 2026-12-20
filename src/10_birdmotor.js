// ---------- bird body & motor control ----------
let BS = B_SCALE; // the size of the bird being updated or drawn (each bird sets its own: see withBird)
const HIP_B = [[-1, 9], [3, 9]];
class Bird {
  constructor(sig) {
    this.x = 800; this.y = 700; this.F = 1; this.surf = GROUND; this.surfOff = 0; this.mode = 'stand';
    this.vx = 0; this.vy = 0; this.cx = 800; this.cy = 680; this.action = null; this.gest = []; this.held = null;
    this.turnT = 1; this.turnFrom = 1; this.squash = 1; this.t = 0; this.wet = 0; this.inWater = false;
    this.voice = new Voice(sig);
    this.sp = {
      crouch: new SOD(2.6, 0.55, 0.1, 0.35), ba: new SOD(2.2, 0.6, 0.05, -0.55), lean: new SOD(1.5, 0.7, 0, 0),
      tailA: new SOD(2.6, 0.25, 0.25, 0.2), tailSp: new SOD(4, 0.6, 0, 0.05), crest: new SOD(2.4, 0.4, 0.2, 0.3), crestWob: new SOD(5, 0.15, 0, 0),
      fluff: new SOD(1.1, 0.9, 0, 0.2), beak: new SOD(14, 0.75, 0, 0), yaw: new SOD(3.5, 0.8, 0, 0), lid: new SOD(16, 1, 0, 0), pupil: new SOD(2, 1, 0, 0.4),
      foldN: new SOD(4.5, 0.75, 0, 1), foldF: new SOD(4.5, 0.75, 0, 1), sweep: new SOD(4, 0.7, 0, 0), droop: new SOD(3, 0.6, 0, 0), out: new SOD(4, 0.5, 0, 0),
      ha: new SOD(6, 0.9, 0, 0), hx: new SOD(5, 0.8, 0.4, 0), hy: new SOD(5, 0.8, 0.4, 0), bob: new SOD(4, 0.3, 0, 0),
    };
    this.hx = 0; this.hy = 0; this.hold = [0, 0]; this.hf = 1; this.hfT = 1; this.hfSwitch = 0;
    this.feet = [{ x: 0, y: 0, lift: 0 }, { x: 0, y: 0, lift: 0 }];
    this.flap = [0, 0]; this.flapPh = 0; this.flapOn = 0; this.flapAmp = 1; this.flapRate = 9; this.glide = 0;
    this.gaze = { x: 900, y: 700 }; this.cock = 0; this.cockT = 0; this.lookViewer = 0;
    this.blinkT = 2; this.blink = 0; this.nict = 0; this.breathPh = 0; this.sheen = 0;
    this.T = {}; this.mood = { aro: 0.3, val: 0.1, fear: 0, alert: 0.3, sleepy: 0, cold: 0, curious: 0.3, anger: 0, content: 0.3 };
    this.pose = { head: { x: 0, y: 0 }, look: [0, 0], tail: { a: 0.2, spread: 0, len: 1 }, wings: [{ flap: 0, fold: 1 }, { flap: 0, fold: 1 }], legs: [{ hip: [0, 0], foot: [0, 0], curl: 0 }, { hip: [0, 0], foot: [0, 0], curl: 0 }] };
    this.reach = null; // world point the head reaches toward
    this.shake = 0; this.quiver = 0; this.sleeping = 0; this.peckFlash = 0; this.pant = 0; this.look = [0, 0];
  }
  place(x, surf) { this.surf = surf; this.x = x; this.y = surf.top(x); this.mode = 'stand'; for (const [i, f] of this.feet.entries()) { f.x = x + (i ? 3 : -3); f.y = this.y; } this.computeBody(0.016, true); this.hx = this.cx + this.F * 18; this.hy = this.cy - 24; this.hold = [this.hx, this.hy]; }
  get grounded() { return this.mode !== 'fly' && this.mode !== 'hop'; }
  get headPos() { return [this.hx, this.hy]; }
  // ----- transforms -----
  L2W(lx, ly) { return [this.cx + this.F * lx * BS, this.cy + ly * BS]; }
  W2L(wx, wy) { return [(wx - this.cx) * this.F / BS, (wy - this.cy) / BS]; }
  bodyToW(bx, by) { const [lx, ly] = rot(bx, by, this.sp.ba.y); return this.L2W(lx, ly); }
  // beak grip point (world)
  beakPoint(u = 0.62) {
    const ha = this.sp.ha.y, hf = this.hf, sx = hf * 0.86, ch = Math.cos(ha), sh = Math.sin(ha);
    const bx = 8.4 + 19 * u, by = 0.8 + this.sp.beak.y * 4 * u; const xx = bx * sx, yy = by * 0.86;
    const lx = this.pose.head.x + xx * ch - yy * sh, ly = this.pose.head.y + xx * sh + yy * ch;
    return this.L2W(lx, ly);
  }
  // ----- facing -----
  turn(dir) { if (dir === this.F || this.turnT < 1) return; this.turnFrom = this.F; this.turnT = 0; if (this.grounded) this.sp.bob.kick(-30); }
  facingTo(x) { return Math.abs(x - this.x) < 2 ? this.F : sign(x - this.x); }
  // ----- update -----
  update(dt) {
    this.t += dt;
    const T = this.baseTargets();
    // turning
    // turning round is a paper card flipping: half width, mirrored, half width, whole (in steps, over about 70 ms; drawBird lifts it as it flips)
    if (this.turnT < 1) { this.turnT = Math.min(1, this.turnT + dt / 0.07); if (this.turnT >= 0.5 && this.F === this.turnFrom) { this.F = -this.turnFrom; this.hfT = 1; this.hf = 1; } this.squash = this.turnT < 1 ? 0.5 : 1; } else this.squash = 1;
    // locomotion
    const pmode = this.mode, pcx = this.cx, pcy = this.cy;
    if (!this.action && this.mode === 'fly') this.action = new Hover();
    if (this.action) { const a = this.action; const done = a.update(this, dt, T); if (done) { a.done = true; if (this.action === a) this.action = null; } }
    else this.idleStance(dt, T);
    this._pm = pmode; this._pc = [pcx, pcy];
    // follow moving surfaces
    if (this.grounded && this.surf && this.surf.dynamic) { this.x = this.surf.x0 + this.surfOff; }
    if (this.grounded && this.surf) {
      const ty = this.surf.top(this.x);
      if (ty === null) { this.fallOff(); } else this.y = ty;
    }
    // gestures
    for (let i = this.gest.length - 1; i >= 0; i--) { const g = this.gest[i]; g.t += dt; const u = g.t / g.dur; if (u >= 1) { this.gest.splice(i, 1); g.done = true; if (g.end) g.end(this); continue; } g.fn(this, u, T, dt, g); }
    if (this.mindHook) this.mindHook(dt);
    // gaze & head
    this.headTargets(dt, T);
    this.applySprings(dt, T);
    this.computeBody(dt);
    if ((this._pm === 'fly' || this._pm === 'hop') && this.mode !== 'fly' && this.mode !== 'hop') this.corr = [this._pc[0] - this.cx, this._pc[1] - this.cy];
    if (this.corr) { this.corr[0] *= Math.exp(-dt * 9); this.corr[1] *= Math.exp(-dt * 9); if (this.mode !== 'fly' && this.mode !== 'hop') { this.cx += this.corr[0]; this.cy += this.corr[1]; } }
    this.computeHead(dt, T);
    this.computeFeet(dt, T);
    this.updateHeld();
    this.buildPose(T);
    if (!this.noRescue && (!isFinite(this.cx) || !isFinite(this.cy) || !isFinite(this.x) || !isFinite(this.y) || !isFinite(this.vx) || !isFinite(this.vy))) this.rescue(); /* a bad number, in any mode, is caught at once (it spreads) */
    else if (this.mode === 'fly' && !this.noRescue && (!isFinite(this.cx) || !isFinite(this.cy) || this.y > groundAt(this.x) + 6 || (isWater(this.x) && this.y > W.waterY + 14) || this.cx < -40 || this.cx > W.w + 40)) this.rescue();
    this.wet = Math.max(0, this.wet - dt * (0.012 + (W.sunUp ? 0.01 : 0)) * (this.inWater ? 0 : 1));
    if (W.rain > 0.2 && this.wet < 0.5) this.wet = Math.min(0.5, this.wet + dt * W.rain * 0.03 * (inLeaves(this.surf) ? 0.15 : 1)); // out in the rain it gets damp (under the leaves, hardly)
  }
  baseTargets() {
    const m = this.mood, T = this.T;
    T.crouch = clamp(0.38 + 0.35 * m.sleepy - 0.25 * m.alert + 0.12 * m.content + 0.2 * m.fear * (m.fear > 0.6 ? 1 : 0) + (this.surf && this.surf.kind === 'branch' ? 0.15 * Math.min(1, W.gust) : 0)); // (hunkered down on a perch in a gust)
    T.ba = -0.52 - 0.14 * m.alert + 0.12 * m.sleepy + 0.06 * m.content;
    T.neck = clamp(0.45 + 0.4 * m.alert - 0.4 * m.sleepy + 0.12 * m.curious - 0.1 * m.content);
    T.headFwd = 0;
    T.crest = clamp(0.18 + 0.35 * m.aro + 0.35 * m.curious + 0.6 * m.anger + 0.3 * m.fear - 0.3 * m.sleepy - 0.1 * m.content);
    T.fluff = clamp(0.12 + 0.55 * m.cold + 0.45 * m.sleepy + 0.25 * m.content - 0.35 * m.fear - 0.15 * m.alert + this.wet * 0.2);
    T.tailA = 0.18 + 0.05 * m.sleepy; T.tailSp = 0.04; T.foldN = 1; T.foldF = 1; T.sweep = 0; T.droop = 0; T.out = 0; T.flapN = null; T.flapF = null;
    T.beak = 0; T.lid = 0; T.yaw = 0; T.lean = 0; T.pupil = clamp(0.3 + 0.4 * m.aro + 0.3 * W.night - 0.2 * (W.sunUp ? W.sunEl : 0)); T.curl = 0.9; T.hipLift = 0;
    T.headReach = this.reach; T.headWorld = null; T.haOver = null; T.hfOver = null; T.tuck = 0;
    return T;
  }
  idleStance(dt, T) {
    // small weight shifts
    this.mode = this.surf ? 'stand' : 'fly';
    if (!this.surf) return;
  }
  rescue() { // lift a bird that has somehow ended up below the ground, deep in the pond, or outside the world
    if (!isFinite(this.cx) || !isFinite(this.cy)) { const ok = isFinite(this.x) && isFinite(this.y); this.cx = ok ? this.x : W.w / 2; this.cy = ok ? this.y - 22 * BS : 900; }
    this.vx = 0; this.vy = 0; this.corr = null; this._pc = [this.cx, this.cy];
    this.cx = clamp(this.cx, 30, W.w - 30); this.cy = Math.min(this.cy, Math.min(groundAt(this.cx), W.waterY) - 34 * BS);
    this.x = this.cx; this.y = this.cy + 22 * BS; this.surf = null; if (!(this.action instanceof Flutter)) { if (this.action) this.action.done = true; this.action = new Flutter(this); }
  }
  fallOff() { // surface vanished from under us (e.g. hand moved away)
    this.mode = 'fly'; if (this.action) this.action.done = true; this.action = new Flutter(this); this.surf = null;
  }
  headTargets(dt, T) {
    // looking down at something in front: lean the body and push the head forward rather than bending the neck
    const gx = (this.gaze.x - this.hx) * this.F, gy = this.gaze.y - this.hy;
    if (this.mode !== 'fly' && !T.headWorld && !T.headReach && gx > -4) {
      const pitch = Math.atan2(gy, Math.max(4, gx)); const k = smoothstep(0.45, 1.2, pitch), u = smoothstep(-0.5, -1.2, pitch);
      if (k > 0) { T.ba = lerp(T.ba, -0.12, k * 0.75); T.headFwd += k * 0.7; T.neck = lerp(T.neck, 0.3, k * 0.6); }
      if (u > 0) { T.ba = lerp(T.ba, -0.85, u * 0.6); T.neck = lerp(T.neck, 0.75, u * 0.5); }
    }
    // saccadic cocks
    this.cockT -= dt;
    if (this.cockT < 0) { const c = this.mood.curious; this.cockT = rnd(0.4, 2.2) / (0.6 + c); this.cock = chance(0.45 + c * 0.3) ? rnd(-0.32, 0.32) * (0.5 + c) : 0; }
  }
  applySprings(dt, T) {
    const s = this.sp;
    s.crouch.update(dt, T.crouch); s.ba.update(dt, T.ba); s.lean.update(dt, T.lean);
    s.tailA.update(dt, T.tailA); s.tailSp.update(dt, T.tailSp); s.crest.update(dt, T.crest); s.crestWob.update(dt, 0);
    s.fluff.update(dt, T.fluff); s.beak.update(dt, Math.max(T.beak, this.voice.amp())); s.yaw.update(dt, T.yaw);
    s.pupil.update(dt, T.pupil); s.foldN.update(dt, T.foldN); s.foldF.update(dt, T.foldF); s.sweep.update(dt, T.sweep); s.droop.update(dt, T.droop); s.out.update(dt, T.out); s.bob.update(dt, 0);
    // blinking
    this.blinkT -= dt;
    if (this.blinkT < 0) { const sl = this.mood.sleepy; this.blinkT = sl > 0.5 ? rnd(0.8, 3) : rnd(1.5, 6) * (1 - this.mood.fear * 0.6); this.blink = sl > 0.5 ? rnd(0.3, 0.9) : 0.14; if (chance(0.25)) this.nictT = 0.18; }
    let lidT = T.lid; if (this.blink > 0) { this.blink -= dt; lidT = Math.max(lidT, 1); }
    s.lid.update(dt, lidT);
    if (this.nictT > 0) { this.nictT -= dt; this.nict = Math.sin((1 - this.nictT / 0.18) * PI); } else this.nict = 0;
    this.breathPh += dt * TAU * (0.8 + 2.2 * this.mood.aro + (this.mode === 'fly' ? 1.5 : 0) + this.pant * 4);
    this.sheen += dt * (0.3 + Math.abs(this.vx) * 0.01);
    this.pant = Math.max(0, (this.pant || 0) - dt * 0.1);
  }
  computeBody(dt, snap) {
    const s = this.sp; const ba = s.ba.y;
    if (this.mode === 'fly' || this.mode === 'hop') return; // flight/hop set cx,cy directly
    const hipH = lerp(22.5, 11.5, s.crouch.y) + s.bob.y * 0.05;
    const fx = (this.feet[0].x + this.feet[1].x) / 2, fy = Math.min(this.feet[0].y, this.feet[1].y);
    const sway = (vnoise(this.t * 0.35) * 1.2 + s.lean.y) * BS;
    const hipX = lerp(this.x, fx, 0.5) + sway * this.F, hipY = this.y - hipH * BS + s.bob.y * 0.06;
    const hl = rot(1, 9, ba);
    this.cx = hipX - this.F * hl[0] * BS; this.cy = hipY - hl[1] * BS;
  }
  computeHead(dt, T) {
    const s = this.sp, ba = s.ba.y;
    const nb = this.bodyToW(15, -10);
    let tx, ty;
    if (T.headWorld) { [tx, ty] = T.headWorld; }
    else if (T.headReach) {
      // reach toward a point with the beak tip: head centre sits behind it
      const [rx, ry] = T.headReach; const a = Math.atan2(ry - nb[1], (rx - nb[0]) * this.F);
      const d = Math.min(dist(nb[0], nb[1], rx, ry) - 18 * BS, 30 * BS);
      tx = nb[0] + this.F * Math.cos(a) * Math.max(4, d); ty = nb[1] + Math.sin(a) * Math.max(4, d);
    } else {
      const n = T.neck; const back = this.hf < 0 ? -6 : 0;
      let dx = 3 + 7 * n + T.headFwd * 10 + back, dy = -(5 + 17 * n);
      // lean head toward gaze slightly
      const gx = (this.gaze.x - nb[0]) * this.F, gy = this.gaze.y - nb[1]; const gl = Math.hypot(gx, gy) || 1;
      if (this.hf > 0) { dx += clamp(gx / gl * 3, -2, 3); dy += clamp(gy / gl * 4, -3, 5); }
      tx = nb[0] + this.F * dx * BS; ty = nb[1] + dy * BS;
    }
    // walking head-hold (stabilisation & thrust)
    if (this.mode === 'walk') {
      const ddx = (tx - this.hold[0]) * this.F;
      if (ddx > 6.5 * BS || Math.abs(ty - this.hold[1]) > 6) this.hold = [tx + this.F * 4.5 * BS, ty - 0.6];
    } else this.hold = [tx, ty];
    const k = this.mode === 'walk' ? 40 : T.headWorld || T.headReach ? 22 : 14;
    if (this.mode === 'fly' || this.mode === 'hop') { this.hx = tx; this.hy = ty; }
    else { this.hx = damp(this.hx, this.hold[0], k, dt); this.hy = damp(this.hy, this.hold[1], k, dt); }
    // keep within neck reach
    const dd = dist(nb[0], nb[1], this.hx, this.hy), mx = 34 * BS;
    if (dd > mx) { this.hx = nb[0] + (this.hx - nb[0]) / dd * mx; this.hy = nb[1] + (this.hy - nb[1]) / dd * mx; }
    // head angle from gaze (in flight: look where we're going)
    const GZ = this.mode === 'fly' && this.flyGaze ? { x: this.flyGaze[0], y: this.flyGaze[1] } : this.gaze;
    let gx = GZ.x - this.hx, gy = GZ.y - this.hy; const gxf = gx * this.F;
    let hfT = this.hfT;
    if (T.hfOver) hfT = T.hfOver; else if (this.mode === 'fly' || this.mode === 'hop' || this.mode === 'walk') hfT = 1; else if (gxf < -14) hfT = -1; else if (gxf > 4) hfT = 1;
    if (hfT !== this.hf) { this.hfSwitch += dt; if (this.hfSwitch > 0.08) { this.hf = hfT; this.hfSwitch = 0; s.ha.reset(this.hf > 0 ? Math.atan2(gy, Math.abs(gxf)) : Math.atan2(-gy, Math.abs(gxf))); } } else this.hfSwitch = 0;
    this.hfT = hfT;
    let ha = this.hf > 0 ? (gxf < 6 ? clamp(gy / 200, -0.25, 0.3) : Math.atan2(gy, gxf)) : (-gxf < 6 ? clamp(-gy / 200, -0.25, 0.3) : Math.atan2(-gy, -gxf));
    ha = clamp(ha, -1.0, T.haOver !== null && T.haOver !== undefined ? 1.3 : 0.95);
    if (T.haOver !== null && T.haOver !== undefined) ha = T.haOver;
    ha += this.cock * (this.hf > 0 ? 1 : -1) * (this.mode === 'walk' ? 0.3 : 1);
    if (T.haOver === null || T.haOver === undefined) ha = this.hf > 0 ? clamp(ha, -0.8, 0.82) : clamp(ha, -0.4, 0.5);
    // looking back for a while: turn the whole body around
    if (this.hf < 0 && this.grounded && !this.action && !this.gest.length && !T.hfOver && this.surf && !this.surf.dynamic) { this.lookBackT = (this.lookBackT || 0) + dt; if (this.lookBackT > rnd(0.9, 2.5)) { this.lookBackT = 0; this.turn(-this.F); } } else this.lookBackT = 0;
    if (this.mode === 'fly') ha = clamp(ha, -0.5, 0.6);
    s.ha.update(dt, ha);
    // pupil offset toward target in head frame
    const la = Math.atan2(gy, gx * this.F * this.hf) - s.ha.y * (this.hf > 0 ? 1 : -1);
    this.look = [clamp(Math.cos(la) * 1.2, -1, 1), clamp(Math.sin(la), -1, 1)];
  }
  computeFeet(dt, T) {
    if (this.mode === 'fly' || this.mode === 'hop') return;
    if (this.mode === 'stand') {
      for (const [i, f] of this.feet.entries()) {
        if (f.lift > 0) continue;
        const tx = this.x + (i ? 2.6 : -2.6) * BS;
        if (Math.abs(f.x - tx) > 7) { f.x = damp(f.x, tx, 12, dt); }
        f.y = this.surf ? (this.surf.top(f.x) ?? this.y) : this.y;
      }
    }
  }
  updateHeld() {
    if (!this.held) return;
    const o = this.held, big = o.type !== 'stick' && o.r > 4; const [bx, by] = this.beakPoint(big ? 0.92 : 0.7); o.x = bx; o.y = by + (o.type === 'stick' ? 0 : o.r * 0.25); o.vx = 0; o.vy = 0; // held between the beak tips, not against the face
    if (o.type === 'stick') o.a = this.sp.ha.y * this.F + (this.F < 0 ? PI : 0); else if (o.type === 'feather') o.a = this.F > 0 ? 0.3 : PI - 0.3;
  }
  grab(o) { if (this.held) this.drop(); if (o.held && o.held !== this) { if (o.held.release) o.held.release(o); } o.held = this; o.bush = null; o.inJar = false; o.cached = 0; this.held = o; o.release = (ob) => { if (this.held === ob) this.held = null; ob.held = null; }; }
  drop(vx = 0, vy = 0) { const o = this.held; if (!o) return null; this.held = null; o.held = null; o.vx = vx + (this.vx || 0) * 0.8; o.vy = vy + (this.vy || 0) * 0.8; o.rest = false; o.droppedBy = 'bird'; o.dropT = W.t; o.dropY = o.y; return o; }
  // gesture helper
  gesture(name, dur, fn, end) { const g = { name, dur, t: 0, fn, end, done: false }; this.gest.push(g); return g; }
  hasGesture(name) { return this.gest.some(g => g.name === name); }
  clearGestures() { for (const g of this.gest) { g.done = true; if (g.end) g.end(this); } this.gest.length = 0; this.reach = null; }
  // ----- pose for rendering -----
  buildPose(T) {
    const s = this.sp, p = this.pose;
    p.cx = this.cx; p.cy = this.cy; p.F = this.F; p.squash = this.squash; p.ba = s.ba.y + Math.sin(this.t * 40) * this.shake * 0.08;
    p.fluff = clamp(s.fluff.y + this.shake * 0.4); p.breath = Math.sin(this.breathPh); p.sheen = this.sheen; p.rim = (1 - W.night) * (1 - W.rain * 0.7);
    const [hlx, hly] = this.W2L(this.hx, this.hy); p.head.x = hlx; p.head.y = hly;
    p.ha = s.ha.y + Math.sin(this.t * 37) * this.shake * 0.25; p.hf = this.hf; p.yaw = clamp(s.yaw.y, 0, 0.65);
    p.crest = clamp(s.crest.y); this.tuckS = damp(this.tuckS || 0, T.tuck || 0, 5, 0.016); p.tuck = this.tuckS; p.crestWob = s.crestWob.y; p.beak = clamp(s.beak.y); p.lid = clamp(s.lid.y); p.pupil = clamp(s.pupil.y); p.look = this.look || [0, 0]; p.nict = this.nict;
    p.tail.a = s.tailA.y + Math.sin(this.t * 31) * this.shake * 0.3; p.tail.spread = clamp(s.tailSp.y, 0, 1); p.tail.len = 1;
    const qv = this.quiver ? Math.sin(this.t * 55) * this.quiver * 0.12 : 0;
    const fn = T.flapN !== null && T.flapN !== undefined ? T.flapN : -PI / 2 + 0.12, ff = T.flapF !== null && T.flapF !== undefined ? T.flapF : fn;
    p.wingsPrev = this.mode === 'fly' ? [p.wings[0], p.wings[1]] : null;
    p.wings[0] = { flap: fn + qv, fold: clamp(s.foldN.y), sweep: s.sweep.y, droop: s.droop.y, out: s.out.y + Math.abs(qv) * 2, spread: T.spreadN === undefined ? 1 : T.spreadN };
    p.wings[1] = { flap: ff - qv, fold: clamp(s.foldF.y), sweep: s.sweep.y, droop: s.droop.y, out: s.out.y, spread: 1 };
    p.wet = this.wet;
    this.sleekS = damp(this.sleekS || 0, this.mode === 'fly' ? 1 : 0, 6, 0.016); p.sleek = this.sleekS;
    // in flight the body rises a little on each downstroke and sinks on the upstroke; the head stays steadier
    this.bobS = damp(this.bobS || 0, this.mode === 'fly' ? (this.flapBob || 0) : 0, 30, 0.016); p.cy += this.bobS; p.head.y -= this.bobS / BS * 0.65;
    for (let i = 0; i < 2; i++) {
      const L = p.legs[i], f = this.feet[i];
      L.hip = rot(HIP_B[i][0], HIP_B[i][1], p.ba);
      const fl = this.W2L(f.x, f.y); L.foot = [fl[0] + (i ? 0.5 : -0.5), fl[1]];
      const tk = this.mode === 'fly' ? (this.legTuck ?? 1) : 0;
      if (tk > 0) { const hp = rot(HIP_B[i][0] - 10, HIP_B[i][1] + 0.5, p.ba); /* tucked up into the belly feathers */ L.foot = [lerp(L.foot[0], hp[0], tk), lerp(L.foot[1], hp[1], tk)]; }
      L.curl = this.mode === 'fly' ? lerp(0.5, 1.1, this.legTuck ?? 1) : (this.surf && this.surf.kind === 'branch') || (this.surf && this.surf.kind === 'hand') ? T.curl : 0.12 + f.lift * 0.5;
      L.perchR = this.surf ? this.surf.r || 4 : 4; L.lift = f.lift; L.tuck = tk;
    }
  }
}

// ---------- locomotion actions ----------
class Walk {
  constructor(tx, speed = 45, hopGait = false) { this.tx = tx; this.speed = speed; this.hopGait = hopGait; this.stepI = 0; this.stepT = 0; this.cur = null; this.hop = null; }
  update(b, dt, T) {
    const dx = this.tx - b.x;
    if (Math.abs(dx) < 1.5 && !this.cur && !this.hop) { b.mode = 'stand'; return true; }
    const dir = sign(dx);
    if (dir !== b.F) { b.turn(dir); if (b.turnT < 1) return false; }
    if (b.turnT < 1) return false;
    T.ba = lerp(T.ba, -0.28, 0.8); T.crouch = Math.max(T.crouch, 0.42); T.neck = Math.min(T.neck, 0.6); T.tailA = 0.08; T.curl = 0.2;
    if (this.hopGait) { // series of small hops
      if (!this.hop) { const d = Math.min(Math.abs(dx), rnd(16, 26)); let nx = b.x + dir * d; const top = b.surf.top(nx); if (top === null) return true; this.hop = new Hop(nx, b.surf, { small: true }); }
      if (this.hop.update(b, dt, T)) { this.hop = null; b.mode = 'walk'; if (Math.abs(this.tx - b.x) < 2) { b.mode = 'stand'; return true; } }
      return false;
    }
    b.mode = 'walk';
    const v = Math.min(this.speed, Math.abs(dx) * 5 + 12);
    let nx = b.x + dir * v * dt;
    if (b.surf.top(nx) === null || (b.surf === GROUND && waterDepth(nx) > 12 && waterDepth(nx) > waterDepth(b.x))) { b.mode = 'stand'; return true; }
    b.x = nx; b.vx = dir * v;
    // stepping: move rear foot forward when it falls behind
    const stride = 9 * BS;
    if (!this.cur) {
      const rear = b.feet[0].x * dir < b.feet[1].x * dir ? 0 : 1;
      if ((b.x - b.feet[rear].x) * dir > stride * 0.5) { const f = b.feet[rear]; this.cur = { f, x0: f.x, x1: b.x + dir * stride * 0.55, t: 0, dur: clamp(stride / v * 0.55, 0.07, 0.22) }; }
    }
    if (this.cur) {
      const c = this.cur; c.t += dt; const u = clamp(c.t / c.dur);
      c.f.x = lerp(c.x0, c.x1, ease(u)); c.f.lift = Math.sin(u * PI); const top = b.surf.top(c.f.x); c.f.y = (top ?? b.y) - c.f.lift * 4;
      if (u >= 1) { c.f.lift = 0; this.cur = null; Snd.step(c.f.x, c.f.y, b.surf === GROUND ? groundMat(c.f.x) : b.surf.mat); b.sp.bob.kick(18); }
    }
    for (const f of b.feet) if (!this.cur || f !== this.cur.f) { const top = b.surf.top(f.x); if (top !== null) f.y = top; }
    pushers.push({ x: b.x, y: b.y, r: 12, s: 0.8 });
    return false;
  }
}
class Hop {
  constructor(tx, surf, o = {}) { this.tx = tx; this.surf = surf; this.o = o; this.ph = 'crouch'; this.t = 0; }
  update(b, dt, T) {
    this.t += dt;
    const ty = this.surf.top(this.tx) ?? (this.surf.dynamic ? this.surf.y : groundAt(this.tx));
    if (this.ph === 'crouch') {
      const dir = this.tx === b.x ? b.F : sign(this.tx - b.x); if (dir !== b.F && Math.abs(this.tx - b.x) > 3) { b.turn(dir); }
      T.crouch = 0.85; T.tailA = 0.35; T.ba = T.ba + 0.1;
      if (this.t > (this.o.small ? 0.06 : 0.12) && b.turnT >= 1) {
        this.ph = 'air'; this.t = 0; this.x0 = b.x; this.y0 = b.y; this.c0 = [b.cx, b.cy];
        const d = Math.abs(this.tx - b.x), up = Math.max(0, this.y0 - ty);
        this.dur = this.o.small ? 0.17 : clamp(0.22 + d / 420 + up / 300, 0.22, 0.6);
        this.arc = (this.o.small ? 6 : 10 + d * 0.15) + up;
        this.big = up > 22 || d > 50; b.mode = 'hop'; b.surf = null;
        if (this.big) Snd.flap(b.x, b.y, 0.5); else Snd.swish(b.x, b.y, 0.4);
      }
      return false;
    }
    if (this.ph === 'air') {
      const u = clamp(this.t / this.dur);
      const fx = lerp(this.x0, this.tx, u), fy = lerp(this.y0, ty, u) - this.arc * 4 * u * (1 - u);
      const hipH = lerp(22, 16, Math.sin(u * PI)) * BS;
      b.x = fx; b.y = fy; const hl = rot(1, 9, b.sp.ba.y);
      let cx = fx - b.F * hl[0] * BS, cy = fy - hipH - hl[1] * BS;
      if (!this.off) this.off = [this.c0[0] - cx, this.c0[1] - cy]; // start from the crouch, not from standing height
      const fo = (1 - u) * (1 - u); b.cx = cx + this.off[0] * fo; b.cy = cy + this.off[1] * fo;
      b.vx = (this.tx - this.x0) / this.dur;
      for (const [i, f] of b.feet.entries()) { f.x = fx + (i ? 2 : -2) - b.F * Math.sin(u * PI) * 5; f.y = fy - Math.sin(u * PI) * 6; f.lift = 0.5; }
      T.crouch = 0.3; T.tailA = 0.1 + 0.2 * u; T.curl = 0.3;
      if (this.big) { T.foldN = 0.2; T.foldF = 0.2; const ph = this.t * 10 * TAU; T.flapN = 0.35 + Math.cos(ph) * 0.9; T.flapF = T.flapN; T.spreadN = 0.8; }
      if (u >= 1) {
        this.ph = 'land'; this.t = 0; b.surf = this.surf; b.surfOff = this.surf.dynamic ? this.tx - this.surf.x0 : 0; b.x = this.tx; b.y = ty; b.mode = 'stand';
        for (const [i, f] of b.feet.entries()) { f.x = this.tx + (i ? 2.6 : -2.6); f.y = ty; f.lift = 0; }
        b.sp.crouch.kick(this.o.small ? 2 : 5); b.sp.tailA.kick(4); b.sp.crestWob.kick(2);
        Snd.land(this.tx, ty, this.surf === GROUND ? groundMat(this.tx) : this.surf.mat, this.o.small ? 0.3 : 0.7);
        if (this.surf === GROUND && isWater(this.tx)) { Water.disturb(this.tx, 30); Water.ripple(this.tx, 0.5); }
        pushers.push({ x: this.tx, y: ty, r: 16, s: 1.2 });
        if (this.o.small) return true;
      }
      return false;
    }
    if (this.ph === 'land') { T.crouch = Math.max(T.crouch, 0.6 - this.t * 3); return this.t > 0.1; }
    return true;
  }
}
// the top of whatever a flying bird has to clear at x: the ground (the knoll, the banks), the pond's surface, and the
// props standing on it (wall, log, stump, post, fence, feeder, bath, bush...); not the trees' limbs, which it flies in among.
// Built once, every 10 units.
let OBST = null;
function obstTop(x) {
  if (!OBST) {
    OBST = new Float32Array(Math.ceil(W.w / 10) + 1);
    for (let i = 0; i < OBST.length; i++) { const px = i * 10; OBST[i] = isWater(px) ? Math.min(groundAt(px), W.waterY) : groundAt(px); }
    for (const q of SURF) { if (q.kind === 'hand' || q.dynamic || TREE.perches.includes(q) || (typeof OAK !== 'undefined' && OAK.perches.includes(q))) continue;
      for (let px = q.x0; px <= q.x1 + 4; px += 5) { const t = q.top(Math.min(px, q.x1)), i = Math.round(px / 10); if (t !== null && i >= 0 && i < OBST.length) OBST[i] = Math.min(OBST[i], t); } }
  }
  return OBST[clamp(Math.round(x / 10), 0, OBST.length - 1)];
}
// flight along a planned curve to a surface point (retargetable)
class Fly {
  constructor(b, tx, surf, o = {}) {
    this.o = o; this.setTarget(b, tx, surf); this.ph = 'takeoff'; this.t = 0; this.sp = o.speed || rnd(280, 340);
  }
  setTarget(b, tx, surf) { this.tx = tx; this.surf = surf; this.hover = !surf; this.ty0 = this.o.ty; if (this.ph === 'fly' && this.P) this.replan(b); }
  // a new destination mid-flight: start a fresh curve from where it is, leaving in the direction it is already moving
  // (swapping the old curve's end point would make it jump, since it is already part-way along)
  replan(b) {
    const x0 = b.cx, y0 = b.cy, tx = this.tx, ty = this.targetY() - 22 * BS, dx = tx - x0, dy = ty - y0, d = Math.hypot(dx, dy), dir = sign(dx || b.F);
    const lift = Math.min(60, 10 + d * 0.15) + Math.max(0, -dy * 0.2);
    this.len = d + lift * 0.5; this.dur = clamp(this.len / this.sp, 0.35, 24); this.dir = dir; // (a long flight across the meadow takes as long as it takes: no racing)
    const k = this.dur / 3, vx = clamp(b.vx || 0, -500, 500), vy = clamp(b.vy || 0, -500, 500);
    let hx = vx * k, hy = vy * k; const hl = Math.hypot(hx, hy), cap = Math.max(20, d * 0.45); if (hl > cap) { hx *= cap / hl; hy *= cap / hl; }
    if (hy > 0 && ty < y0) hy *= 0.3; // was diving, now heading up: pull out of the dive
    const floor = x => Math.min(groundAt(x), isWater(x) ? W.waterY : 1e9) - 22 * BS - 12; // keep the whole curve above ground and water
    const p1 = [x0 + hx, Math.min(y0 + hy, floor(x0 + hx))], p2 = [tx - dir * Math.min(60, d * 0.3), Math.min(ty - 30, ty - lift * 0.3)]; p2[1] = Math.min(p2[1], floor(p2[0]));
    this.P = [[x0, y0], p1, p2, [tx, ty]]; const up = this.clearHills(); if (up) { this.len += up * 0.8; this.dur = clamp(this.len / this.sp, 0.35, 24); }
    this.t = 0; this.u = 0; this.cruise = true; // already up to speed: no slow start
  }
  // a jay rises over a hill (or the wall, or the pond's bank) and glides down the far side: where the planned curve would
  // pass too close over the ground or a prop, it is lifted by a smooth hump (climbing out ahead of the rise, easing down
  // past it) that clears it by a margin, more for a longer flight; the lift fades out at either end, where the bird has to
  // come down to what it is leaving or landing on. Returns roughly how much further the flight now goes.
  clearHills() {
    this.E = null; const P = this.P, x0 = P[0][0], x3 = P[3][0], d = Math.abs(x3 - x0); if (d < 40) return 0;
    const N = Math.round(clamp(d / 20, 16, 200)), margin = 35 + Math.min(45, d * 0.025), body = 22 * BS, xs = [], def = []; let worst = 0;
    const endR = x => smoothstep(0, 70, Math.abs(x - x0)) * smoothstep(0, 70, Math.abs(x - x3));
    for (let k = 0; k <= N; k++) { const u = k / N, iu = 1 - u, a = iu * iu * iu, b1 = 3 * iu * iu * u, b2 = 3 * iu * u * u, c = u * u * u;
      const x = a * P[0][0] + b1 * P[1][0] + b2 * P[2][0] + c * P[3][0], y = a * P[0][1] + b1 * P[1][1] + b2 * P[2][1] + c * P[3][1];
      const e0 = Math.abs(x - x0), e3 = Math.abs(x - x3), w = clamp((e0 - 15) / 90) * clamp((e3 - 15) / 90);
      let need = obstTop(x) - body - margin * w; if (w < 1) need = Math.max(need, lerp(e0 < e3 ? P[0][1] : P[3][1], need, w)); // (by the ends, no lower than where it starts or lands)
      const v = Math.max(0, y - need) / Math.max(endR(x), 0.3); xs.push(x); def.push(v); worst = Math.max(worst, v); }
    if (worst < 1) return 0;
    const E = new Float32Array(N + 1); let top = 0;
    for (let k = 0; k <= N; k++) { let e = 0; for (let j = 0; j <= N; j++) { const v = def[j]; if (v <= 0) continue; const R = Math.max(90, v * 1.8), dd = Math.abs(xs[k] - xs[j]); if (dd < R) e = Math.max(e, v * (1 - smoothstep(0, R, dd))); }
      E[k] = e * endR(xs[k]); top = Math.max(top, E[k]); }
    this.E = E; return top * 2;
  }
  targetY() {
    if (!this.surf) return Math.min(this.o.ty, groundAt(this.tx) - 2, W.waterY - 2); // never hover below the ground or the water
    const t = this.surf.top(this.tx);
    if (t === null && this.surf.dynamic) { this.tx = clamp(this.tx, this.surf.x0 + 3, this.surf.x1 - 3); return this.surf.top(this.tx) ?? this.surf.y; }
    return t ?? groundAt(this.tx);
  }
  plan(b) {
    const x0 = b.cx, y0 = b.cy, tx = this.tx, ty = this.targetY() - 22 * BS; const dx = tx - x0, dy = ty - y0; const dir = sign(dx || b.F); const d = Math.hypot(dx, dy);
    const lift = Math.min(90, 20 + d * 0.22) + Math.max(0, -dy * 0.25);
    this.P = [[x0, y0], [x0 + dx * 0.25, y0 - lift - Math.max(0, dy) * 0.1], [tx - dir * Math.min(60, d * 0.3), Math.min(ty - 30, ty - lift * 0.3)], [tx, ty]];
    this.len = d + lift * 0.8 + this.clearHills() * 0.8; this.dur = clamp(this.len / this.sp, 0.45, 24); this.dir = dir;
  }
  launch(b) { if (b.surf && b.surf.kind === 'branch') jostleCrown(b.x, b.y, 1.2); this.ph = 'fly'; this.t = 0; const wasAir = b.mode === 'fly'; b.mode = 'fly'; b.surf = null; this.plan(b); Snd.flap(b.cx, b.cy, wasAir ? 0.6 : 1.0); this.u = 0; }
  update(b, dt, T) {
    this.t += dt;
    if (this.ph === 'takeoff' && (this.o.air || b.mode === 'fly')) { this.launch(b); }
    if (this.ph === 'takeoff') {
      const dir = sign((this.tx - b.x) || b.F); if (dir !== b.F) b.turn(dir);
      T.crouch = 0.9; T.foldN = 0.6; T.foldF = 0.6; T.tailA = 0.3;
      if (this.t > (this.o.quick ? 0.03 : 0.1)) { this.launch(b); pushers.push({ x: b.x, y: b.y, r: 30, s: 2 }); if (b.inWater) { Snd.splash(b.x, b.y, 0.4); b.inWater = false; } }
      return false;
    }
    if (this.ph === 'fly') {
      // replan target end if the surface moves
      const ty = this.targetY() - 22 * BS; { const e = this.P[3], k = 1 - Math.exp(-9 * dt); this.P[3] = [e[0] + (this.tx - e[0]) * k, e[1] + (ty - e[1]) * k]; } /* a moving target is followed, not jumped to */ b.flyGaze = this.hover ? null : [this.tx + this.dir * 30, ty + 10]; this.P[2][0] = this.tx - this.dir * 50; this.P[2][1] = Math.min(this.P[2][1], ty - 15);
      const prev = this.u; const k = this.t / this.dur; this.u = clamp(k < 0.15 && !this.cruise ? k * k / 0.3 * 2.0 : k, 0, 1);
      if (this.u < prev) this.u = prev;
      const u = this.u, P = this.P, iu = 1 - u;
      const x = iu * iu * iu * P[0][0] + 3 * iu * iu * u * P[1][0] + 3 * iu * u * u * P[2][0] + u * u * u * P[3][0];
      let y = iu * iu * iu * P[0][1] + 3 * iu * iu * u * P[1][1] + 3 * iu * u * u * P[2][1] + u * u * u * P[3][1];
      if (this.E) { const f = u * (this.E.length - 1), i = Math.floor(f), E = this.E; y -= i >= E.length - 1 ? E[E.length - 1] : lerp(E[i], E[i + 1], f - i); } // up and over what lies between
      { const gy = Math.min(groundAt(x), isWater(x) ? W.waterY + 8 : 1e9) - 22 * BS; if (y > gy) y = gy; } // (and never through a bank, whatever happens)
      b.vx = (x - b.cx) / dt; b.vy = (y - b.cy) / dt; b.cx = x; b.cy = y; b.x = x; b.y = y + 22 * BS;
      if (Math.abs(b.vx) > 20) { const d = sign(b.vx); if (d !== b.F && u < 0.85) b.turn(d); }
      const climb = -b.vy / (Math.abs(b.vx) + 60);
      const land = smoothstep(0.72, 1, u);
      T.ba = lerp(clamp(-0.1 - climb * 0.35, -0.6, 0.25), -0.95, land);
      // wing beat
      const descending = b.vy > 60 && u > 0.35 && u < 0.75;
      this.glide = damp(this.glide || 0, descending ? 1 : 0, 3, dt);
      const rate = lerp(8.5, 11, land) * (1 + clamp(climb, 0, 1) * 0.2), amp = lerp(1, 0.6, land);
      if (this.glide > 0.6 && !land) { T.flapN = 0.12 + Math.sin(this.t * 3) * 0.05; T.foldN = 0.05; b.flapBob = 0; }
      else {
        const prevPh = b.flapPh; b.flapPh += dt * rate; const ph0 = b.flapPh % 1, ph = ph0 < 0.42 ? ph0 / 0.42 * 0.5 : 0.5 + (ph0 - 0.42) / 0.58 * 0.5; // quick downstroke, slower recovery
        b.flapBob = -Math.sin(ph * TAU) * 1.8 * amp;
        if (Math.floor(b.flapPh) !== Math.floor(prevPh)) Snd.flap(b.cx, b.cy, 0.5 + land * 0.3);
        T.flapN = 0.3 + Math.cos(ph * TAU) * 1.0 * amp; T.foldN = ph > 0.5 ? 0.15 + Math.sin((ph - 0.5) * TAU) * 0.35 : 0.05;
      }
      T.flapF = T.flapN; T.foldF = T.foldN; T.sweep = land * 0.55; T.tailSp = 0.25 + land * 0.6; T.tailA = 0.05 + land * 0.3; T.spreadN = 1;
      T.neck = 0.35; T.crest = Math.min(T.crest, 0.35); T.curl = 0.4;
      // legs tucked then extended for landing
      const tuck = 1 - land; b.legTuck = tuck; T.fluff = Math.min(T.fluff, 0.05); for (const [i, f] of b.feet.entries()) { const hipW = b.bodyToW(HIP_B[i][0], HIP_B[i][1]); f.x = lerp(hipW[0] + b.F * 8 * land, hipW[0] - b.F * 14, tuck * 0.8); f.y = lerp(hipW[1] + 24 * BS, hipW[1] + 10, tuck); f.lift = 0.6; }
      pushers.push({ x: b.cx, y: b.cy + 30, r: 26, s: 1.5 * (1 - Math.min(1, (b.y - groundAt(b.x)) / -80)) });
      if (u >= 1) {
        if (this.hover) { this.ph = 'hover'; this.t = 0; return false; }
        const ty2 = this.targetY();
        this.ph = 'land'; this.t = 0; b.surf = this.surf; b.surfOff = this.surf.dynamic ? this.tx - this.surf.x0 : 0; b.x = this.tx; b.y = ty2; b.mode = 'stand';
        for (const [i, f] of b.feet.entries()) { f.x = this.tx + (i ? 2.6 : -2.6); f.y = ty2; f.lift = 0; }
        b.sp.crouch.kick(6); b.sp.tailA.kick(6); b.sp.crestWob.kick(3); b.sp.ba.kick(2);
        Snd.land(this.tx, ty2, this.surf === GROUND ? groundMat(this.tx) : this.surf.mat, 0.9);
        if (this.surf === GROUND && isWater(this.tx)) { Snd.splash(this.tx, ty2, 0.4); Water.disturb(this.tx, 40); Water.ripple(this.tx, 0.8); }
        b.vx = 0; b.vy = 0; pushers.push({ x: this.tx, y: ty2, r: 24, s: 1.6 });
        if (this.surf.kind === 'branch') jostleCrown(this.tx, ty2, 1.6);
        if (this.surf.onLand) this.surf.onLand(b);
      }
      return false;
    }
    b.flyGaze = this.ph === 'fly' ? b.flyGaze : null;
    if (this.ph === 'hover') { // used for mid-air catches
      b.legTuck = 0.35;
      T.flapN = 0.3 + Math.cos(this.t * 12 * TAU) * 0.9; b.flapBob = -Math.sin(this.t * 12 * TAU) * 1.2; T.flapF = T.flapN; T.foldN = 0.1; T.foldF = 0.1; T.ba = -0.5; b.cy += Math.sin(this.t * 6) * 0.3;
      if (Math.floor(this.t * 12) !== Math.floor((this.t - dt) * 12)) Snd.flap(b.cx, b.cy, 0.5);
      return this.t > (this.o.hoverT ?? 0.6);
    }
    if (this.ph === 'land') {
      const u = this.t / 0.45;
      T.foldN = lerp(0.2, 1, ease(clamp(u))); T.foldF = T.foldN; T.flapN = lerp(0.5, -PI / 2 + 0.12, ease(clamp(u))); T.flapF = T.flapN; T.crouch = Math.max(T.crouch, 0.7 - u * 0.4); T.tailSp = 0.4 * (1 - u);
      if (u > 0.6 && !this.flick) { this.flick = true; if (chance(0.6)) b.sp.out.kick(3); }
      return u >= 1;
    }
    return true;
  }
}
class Hover { // keeps a bird aloft between planned actions
  constructor() { this.t = 0; }
  update(b, dt, T) {
    this.t += dt; b.mode = 'fly';
    T.flapN = 0.3 + Math.cos(this.t * 11 * TAU) * 0.9; b.flapBob = -Math.sin(this.t * 11 * TAU) * 1.2; T.flapF = T.flapN; T.foldN = 0.1; T.foldF = 0.1; T.ba = -0.45; T.tailSp = 0.6; T.neck = 0.4; b.legTuck = 0.3;
    b.cy += Math.sin(this.t * 5) * 0.25; if (isWater(b.cx) && b.cy + 22 * BS > W.waterY - 10) b.cy -= 70 * dt; b.x = b.cx; b.y = b.cy + 22 * BS;
    if (Math.floor(this.t * 11) !== Math.floor((this.t - dt) * 11)) Snd.flap(b.cx, b.cy, 0.45);
    if (this.t > 2.5) b.action = new Flutter(b);
    return false;
  }
}
class Flutter { // short recovery flight to the nearest support below
  constructor(b) { this.t = 0; this.vy = -60; this.vx = b.F * 30; }
  update(b, dt, T) {
    this.t += dt; b.mode = 'fly'; this.vy += 500 * dt; this.vy = Math.min(this.vy, 160);
    // over the pond there is nothing to land on: head for the nearer bank and keep clear of the water
    if (b.x > W.wx0 - 6 && b.x < W.wx1 + 6) {
      const shore = b.x - W.wx0 < W.wx1 - b.x ? W.wx0 - 34 : W.wx1 + 34, dir = sign(shore - b.x);
      this.vx = damp(this.vx, dir * 120, 4, dt); if (dir !== b.F && b.turnT >= 1) b.turn(dir);
      if (b.y > W.waterY - 10) this.vy = Math.min(this.vy, -60);
    }
    b.cx += this.vx * dt; b.cy += this.vy * dt; b.x = b.cx; b.y = b.cy + 22 * BS;
    T.flapN = 0.3 + Math.cos(this.t * 13 * TAU) * 1; b.flapBob = -Math.sin(this.t * 13 * TAU) * 1.4; T.flapF = T.flapN; T.foldN = 0.1; T.foldF = 0.1; T.tailSp = 0.6;
    if (Math.floor(this.t * 13) !== Math.floor((this.t - dt) * 13)) Snd.flap(b.cx, b.cy, 0.6);
    const s = supportBelow(b.x, b.y - 4);
    if (b.y >= s.y && !(s.s === GROUND && waterDepth(b.x) > 14)) { b.surf = s.s; b.y = s.y; b.mode = 'stand'; b.surfOff = 0; for (const [i, f] of b.feet.entries()) { f.x = b.x + (i ? 2.6 : -2.6); f.y = s.y; f.lift = 0; } Snd.land(b.x, s.y, s.s.mat || 'grass', 0.6); return true; }
    if (this.t > 2.5) { this.vy = -120; this.t = 1.5; }
    return false;
  }
}
