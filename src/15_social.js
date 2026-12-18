// ---------- social responses to the hand (touch, theft, gifts, throws) ----------
Mind.prototype.onHandTook = function (o) {
  const b = this.b, seeing = dist(o.x, o.y, b.hx, b.hy) < 600 && !(this.task && this.task.name === 'sleep');
  if (this.giftPending && this.giftPending.o === o && this.t - this.giftPending.t < 30) {
    this.giftPending = null; this.trustDelta(0.05, 'gift accepted'); this.e.joy = clamp(this.e.joy + 0.4); this.d.social = clamp(this.d.social - 0.3);
    this.later(rnd(0.3, 0.8), () => { this.say(chance(0.5) ? 'coo' : 'bell', { val: 0.8, aro: 0.4 }); this.lockGaze('viewer', 1.2, 3); b.sp.crest.kick(4); });
    return;
  }
  const c = this.mem.caches.find(c => c.id === o.id);
  if (c || o.cached) {
    if (c) this.mem.caches.splice(this.mem.caches.indexOf(c), 1);
    if (seeing) { this.e.anger = clamp(this.e.anger + 0.5); this.trustDelta(-0.07, 'saw cache stolen'); this.mem.counts.stolen++; this.lockGaze('hand', 2, 3); this.later(0.3, () => this.say('rattle', { val: -0.7, aro: 0.8 })); }
    return;
  }
  if (b.held === null && this.task && this.task.score && seeing) {
    // took the thing I was about to get?
    const targeted = this.att.o === o && this.t - this.att.t < 6;
    if (targeted) { this.e.frustr = clamp(this.e.frustr + 0.2); this.lockGaze('hand', 1.5, 2); if (chance(0.5)) this.say('query', { val: -0.2, aro: 0.5 }); }
  }
  if (Math.abs(o.x - SCN.stump.x) < 40 && o.y < SCN.stump.top + 4 && seeing) { this.e.anger = clamp(this.e.anger + 0.2); this.lockGaze('hand', 1.5, 2); }
};
Mind.prototype.onThrow = function (o) {
  const b = this.b; const dx = b.cx - o.x, dy = b.cy - o.y; const d = Math.hypot(dx, dy);
  const toward = (o.vx * dx + o.vy * dy) / (d * Math.hypot(o.vx, o.vy) + 1e-3);
  if (d < 420 && toward > 0.8) {
    this.later(0.05, () => this.flinch(0.6, o.x, o.y));
    const chk = (n) => this.later(0.08, () => { if (o.removed) return; if (dist(o.x, o.y, b.cx, b.cy) < 26 && Math.hypot(o.vx, o.vy) > 150) { this.mem.counts.thrownAt++; this.trustDelta(-0.12, 'hit by thrown object'); this.e.anger = clamp(this.e.anger + 0.3); if (b.grounded) this.flee(o.x, o.y, 1); o.vx *= -0.4; o.vy = -80; } else if (n > 0) chk(n - 1); });
    chk(8);
  } else this.lockGaze(o, 1.5, 1);
};
Mind.prototype.onPoke = function (part, speed) {
  const b = this.b, tr = this.mem.trust; this.mem.counts.poked++;
  if (this.task && this.task.name === 'sleep') this.wake(1);
  this.e.surprise = 1; this.e.fear = clamp(this.e.fear + 0.45 - tr * 0.25); this.e.anger = clamp(this.e.anger + 0.25 + this.mem.counts.poked * 0.01);
  this.trustDelta(-0.04, 'poked');
  b.sp.crest.kick(14); b.sp.crouch.kick(-8); b.sp.fluff.kick(-4);
  if (this.e.anger > 0.55 && tr > 0.1 && chance(0.6)) { this.startTask('bite', this.runBite(), 8); return; }
  if (b.surf && b.surf.kind === 'hand') { this.flee(Hand.x, Hand.y, 0.9); return; }
  this.flee(Hand.x, Hand.y, 0.85);
};
Mind.prototype.runBite = function* () {
  const b = this.b; this.say('growl', { val: -0.8, aro: 0.8 }); this.lockGaze('hand', 1.5, 3);
  yield* this.doG(G.threat(0.5));
  if (Hand.present && this.canReach(Hand.x, Hand.y)) { const t0 = this.t; while (this.t - t0 < 0.08) { b.reach = [Hand.x, Hand.y]; yield; } Snd.peck(Hand.x, Hand.y, 'hand', 1.2); Hand.recoil = 1; b.reach = null; }
  yield* this.wait(0.3); this.e.anger = clamp(this.e.anger - 0.3);
  if (this.mem.trust < 0.4) { const p = this.safePerch(Hand.x, Hand.y); yield* this.goTo(p.x, p.surf); }
};
// gentle touch / stroking
Mind.prototype.onStroke = function (part, vx, vy, dt) {
  const b = this.b, m = this.mem, tr = m.trust;
  if (this.task && this.task.name === 'sleep') { if (b.sleeping > 0.5 && chance(dt * 2)) this.wake(0.6); }
  const back = -b.F; const along = (vx * back) / (Math.hypot(vx, vy) + 1e-3); const withGrain = along > 0.2, against = along < -0.3;
  const pref = m.prefs[part] ?? 0;
  const like = pref * 0.6 + tr * 0.9 - 0.42 + (withGrain ? 0.12 : 0) - (against ? 0.3 : 0) - this.e.fear * 0.8 - this.e.anger * 0.6 + (this.d.social * 0.2);
  this.strokeT = (this.strokeT || 0) + dt; this.lastStroke = this.t;
  this.petLike = damp(this.petLike || 0, like, 3, dt);
  if (this.petLike > 0.12) {
    this.petK = clamp((this.petK || 0) + dt * 0.8);
    m.prefs[part] = clamp(pref + dt * 0.01, -1, 1); this.trustDelta(dt * 0.012, 'petted'); this.d.social = clamp(this.d.social - dt * 0.05); this.e.content = clamp(this.e.content + dt * 0.1); this.e.fear = Math.max(0, this.e.fear - dt * 0.2);
    if (this.strokeT > 1.5 && chance(dt * 0.5)) this.say(chance(0.6) ? 'purr' : 'coo', { val: 0.8, aro: 0.2 }, { vol: 0.8 });
    if (this.strokeT > 4 && !this.counted) { this.counted = true; m.counts.petted++; }
  } else if (this.petLike < -0.15) {
    this.petK = Math.max(0, (this.petK || 0) - dt * 2);
    this.e.wary = clamp(this.e.wary + dt * 0.6); m.prefs[part] = clamp(pref - dt * 0.004, -1, 1);
    this.disc = (this.disc || 0) + dt * (1 - this.petLike);
    if (this.disc > 0.6) {
      this.disc = 0; this.trustDelta(-0.015, 'unwanted touch ' + part);
      if (this.e.anger > 0.3 || (tr > 0.25 && chance(0.4))) { this.e.anger = clamp(this.e.anger + 0.25); this.startTask('bite', this.runBite(), 8); }
      else if (b.grounded && b.surf && !b.surf.dynamic) { const nx = b.x + sign(b.x - Hand.x || -b.F) * rnd(16, 28); if (standable(nx, b.surf)) { this.startTask('avoid', (function* (m) { yield* m.goTo(nx, b.surf, { hop: true }); m.lockGaze('hand', 1.5, 2); yield* m.wait(1.5); })(this), 7); } }
      else this.flee(Hand.x, Hand.y, 0.7);
    }
  }
};
Mind.prototype.onRest = function (part, dt) { if (this.mem.trust < 0.2) { this.e.wary = clamp(this.e.wary + dt * 0.4); this.disc = (this.disc || 0) + dt * 0.3; } };
Mind.prototype.onPerchHand = function () { this.e.joy = clamp(this.e.joy + 0.1); this.trustDelta(0.01, 'landed on hand'); };
// petting enjoyment shows on the body
Mind.prototype.petBody = function (dt) {
  const b = this.b; if (this.t - (this.lastStroke || -9) > 0.6) { this.strokeT = 0; this.counted = false; this.petK = Math.max(0, (this.petK || 0) - dt * 0.7); }
  const k = this.petK || 0; if (k < 0.01) return;
  const T = b.T; T.lid = Math.max(T.lid, 0.75 * k); T.fluff = Math.max(T.fluff, 0.3 + 0.55 * k); T.crest = lerp(T.crest, 0.15, k); T.neck = lerp(T.neck, 0.3, k);
  if (Hand.present && this.t - (this.lastStroke || -9) < 0.6) { T.lean = (Hand.x - b.x) * b.F > 0 ? 1.5 * k : -1.5 * k; }
};
BEH({ name: 'solicit', lock: 4, score: m => {
  if (!Hand.present || m.mem.trust < 0.6 || m.e.fear > 0.15 || Hand.holding || Hand.speed > 40) return null;
  if (m.solT && m.t - m.solT < 90) return null; const lk = (m.mem.prefs.head + m.mem.prefs.neck) / 2;
  return { s: m.d.social * m.P.social * (0.4 + lk * 0.5) * 0.9 };
}, run: function* (m) {
  const b = m.b; m.solT = m.t;
  const side = sign(b.x - Hand.x) || 1; let surf = Hand.surf && m.mem.trust > 0.5 ? Hand.surf : null;
  if (surf) yield* m.goTo((surf.x0 + surf.x1) / 2, surf); else { const gx = Hand.x + side * 22; const s = supportBelow(gx, Hand.y - 10).s; if (standable(gx, s) && Math.abs(s.top(gx) - Hand.y) < 50) yield* m.goTo(gx, s); else return; }
  yield* m.face(Hand.x);
  // bow the head toward the hand, nape ruffled, and wait to be scratched
  const end = m.t + rnd(4, 7); let nudged = false;
  const g = b.gesture('bow', 99, (b, u, T) => { T.neck = 0.25; T.haOver = 1.05; T.fluff = 0.55; T.crest = 0.35; T.lid = 0.45; T.crouch = 0.6; });
  while (m.t < end && Hand.present) {
    if ((m.petK || 0) > 0.3) { if (m.t > end - 1) break; }
    else if (!nudged && m.t > end - 2.5 && m.canReach(Hand.x, Hand.y)) { nudged = true; b.clearGestures(); yield* m.peck(Hand.x, Hand.y, 'hand', 0.3); yield* m.glanceViewer(0.8); b.gesture('bow', 99, g.fn); }
    yield;
  }
  b.clearGestures();
  if ((m.petK || 0) < 0.2) { m.e.frustr = clamp(m.e.frustr + 0.1); if (chance(0.5)) yield* m.doG(G.shake()); }
} });
