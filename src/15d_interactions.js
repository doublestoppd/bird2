// ---------- the bird and the squirrel: how the bird perceives the squirrel and deals with it ----------
// Each keeps a relationship with the other (familiarity, and a feeling from -1 to 1 built from what has happened between
// them), remembered between visits. They watch each other, compete for walnuts, kernels, berries and treats, raid each
// other's caches (the squirrel fakes burials when the bird watches; the bird learns where the squirrel digs), chase,
// mob, tease and sometimes play, and each takes the other's alarm calls seriously.
let World_onCache = null; // (who, object, x): someone buried something (or pretended to)
Mind.prototype.sqRel = function () { return this.mem.sqRel || (this.mem.sqRel = { fam: 0, val: 0, robbed: 0, raided: 0, chasedBy: 0, teased: 0, stole: 0, fakes: 0 }); };
Mind.prototype.sqSeen = function () { return typeof SQ !== 'undefined' && SQ && SQ.visible && this.sq && this.sq.seen; };
Mind.prototype.perceiveSquirrel = function (dt) {
  const s = this.sq || (this.sq = { d: 999, seen: false, prevD: 999, appr: 0 }); if (typeof SQ === 'undefined' || !SQ) return;
  const b = this.b, [hx, hy] = b.headPos, d = dist(SQ.headW[0], SQ.headW[1], hx, hy), asleep = this.task && this.task.name === 'sleep' && b.sleeping > 0.5;
  s.seen = SQ.visible && !asleep && d < 700; if (s.prevD < 900) s.appr = damp(s.appr, (s.prevD - d) / Math.max(dt, 1e-3), 8, dt); s.prevD = d; s.d = d;
  const r = this.sqRel(); if (s.seen && d < 400) r.fam = Math.min(1, r.fam + dt * 0.0015);
  // a quiet life side by side slowly makes it less of a stranger
  if (s.seen && d < 420 && this.e.fear < 0.2 && this.e.anger < 0.2) r.val = clamp(r.val + dt * 0.0009, -1, 0.6);
  // the squirrel bounding right up to it: step or flutter aside
  if (s.seen && b.grounded && !b.action && d < 34 && s.appr > 60 && !(this.task && this.task.pri >= 8) && this.t - (this.sqFlinchT || -9) > 2) {
    this.sqFlinchT = this.t; this.flinch(clamp(0.5 - r.val * 0.4, 0.2, 0.8), SQ.x, SQ.y);
  }
};
Mind.prototype.hearSquirrel = function (type, x, y) {
  const b = this.b, d = dist(x, y, b.cx, b.cy); if (d > 900 || (this.task && this.task.name === 'sleep' && b.sleeping > 0.5 && d > 200)) return;
  const r = this.sqRel(), atMe = this.sq && this.sq.seen && d < 360 && sqMind && sqMind.att === 'bird';
  if (type === 'chuk') { // its alarm barks: something may be about, look round
    this.e.fear = clamp(this.e.fear + 0.12 * (1 - this.P.bold * 0.5)); this.e.wary = clamp(this.e.wary + 0.2); b.sp.crest.kick(6);
    this.lockGaze({ x, y }, 0.8, 2); this.later(0.8, () => this.lockGaze({ x: b.x + rnd(-400, 400), y: b.y - rnd(150, 400) }, 1, 2));
  } else if (type === 'chatter' && atMe) { // scolding it: bold birds bristle, shy ones keep away
    if (this.P.bold + this.e.anger * 0.5 > 0.55) { this.e.anger = clamp(this.e.anger + 0.12); b.sp.crest.kick(8); if (chance(0.3)) this.later(rnd(0.3, 0.8), () => this.say('rattle', { val: -0.4, aro: 0.6 })); }
    else this.e.fear = clamp(this.e.fear + 0.1);
    r.val = clamp(r.val - 0.01, -1, 1);
  } else if (d < 500 && chance(0.4)) this.lockGaze({ x, y }, 0.8, 1);
};
Mind.prototype.onSquirrelCharge = function (playful) { // the squirrel rushes at it
  const b = this.b, r = this.sqRel(); if (!this.sq || this.sq.d > 220) return; r.chasedBy++;
  if (this.task && this.task.pri >= 8) return;
  if (playful && r.val > 0.1) { this.e.joy = clamp(this.e.joy + 0.15); this.startTask('evade', this.runEvade(true), 8); }
  else { this.e.fear = clamp(this.e.fear + 0.25 * (1 - this.P.bold * 0.6)); this.e.anger = clamp(this.e.anger + 0.15 * this.P.bold); r.val = clamp(r.val - 0.03, -1, 1); this.startTask('evade', this.runEvade(false), 8); }
};
Mind.prototype.runEvade = function* (playful) {
  const b = this.b; this.say(playful ? 'rattle' : 'squawk', { val: playful ? 0.5 : -0.5, aro: 0.8 }, { vol: 0.7 });
  if (playful && b.grounded && chance(0.5)) { const nx = b.x + sign(b.x - SQ.x) * rnd(30, 60); if (standable(nx, b.surf)) { yield* this.goTo(nx, b.surf, { hop: true }); this.lockGaze('sq', 2, 2); yield* this.wait(rnd(0.6, 1.4)); return; } }
  const p = this.safePerch(SQ.x, SQ.y); yield* this.goTo(p.x, p.surf, { quick: true });
  this.lockGaze('sq', 2.5, 2); yield* this.wait(rnd(1, 2.5));
  if (!playful && this.e.anger > 0.3) { yield* this.doG(G.threat(0.8)); this.say('rattle', { val: -0.5, aro: 0.6 }); }
};
Mind.prototype.onSquirrelTook = function (k) { // it saw the squirrel snatch the kernel it had just cracked
  if (!this.sq || !this.sq.seen) return; const r = this.sqRel(); r.robbed++; r.val = clamp(r.val - 0.12, -1, 1);
  this.e.anger = clamp(this.e.anger + 0.5); this.e.frustr = clamp(this.e.frustr + 0.3); this.lockGaze('sq', 2, 3); this.later(0.3, () => this.say('rattle', { val: -0.7, aro: 0.8 }));
  this.sqGrudge = this.t;
};
Mind.prototype.onCacheRaided = function (o, who) {
  const c = this.mem.caches.find(c => c.id === o.id); if (c) this.mem.caches.splice(this.mem.caches.indexOf(c), 1);
  if (!c || !this.sq || !this.sq.seen || dist(o.x, o.y, this.b.hx, this.b.hy) > 520) return; // it did not see
  const r = this.sqRel(); r.raided++; r.val = clamp(r.val - 0.15, -1, 1); this.e.anger = clamp(this.e.anger + 0.55); this.lockGaze('sq', 2.5, 3);
  this.later(0.2, () => this.say('alarm', { val: -0.8, aro: 0.9 }, { n: 2 })); this.sqGrudge = this.t; if (DEBUG) this.note('saw the squirrel dig up its cache');
};
Mind.prototype.sawSqCache = function (who, o, x) { // the squirrel buried something, or pretended to
  if (!this.sq || !this.sq.seen || this.sq.d > 650 || (this.task && this.task.name === 'sleep')) return;
  if (!(this.att.kind === 'sq' || (this.task && this.task.name === 'watchSquirrel') || chance(0.45 + this.P.curious * 0.35 - this.sq.d / 2000))) return;
  const L = this.mem.sqCaches || (this.mem.sqCaches = []); L.push({ id: who === 'sq' ? o.id : -1, x: x + rnd(-5, 5), t: Date.now() }); if (L.length > 6) L.shift();
  this.lockGaze({ x, y: groundAt(x) }, 1.5, 2); if (DEBUG) this.note('watched the squirrel bury something');
};
Mind.prototype.suspectSquirrel = function (x) { return typeof sqMind !== 'undefined' && sqMind && sqMind.dugAt(x); };
Mind.prototype.dugNear = function (x) { return (this.dugLog || []).some(d => Math.abs(d.x - x) < 40 && this.t - d.t < 900); };
Mind.prototype.logDig = function (x) { (this.dugLog || (this.dugLog = [])).push({ x, t: this.t }); if (this.dugLog.length > 8) this.dugLog.shift(); };
{ const up = Mind.prototype.update; Mind.prototype.update = function (dt) { this.perceiveSquirrel(dt); up.call(this, dt); }; }

// ---------- the bird's behaviours toward the squirrel ----------
BEH({ name: 'watchSquirrel', score: m => {
  if (!m.sqSeen() || m.sq.d > 520 || m.e.fear > 0.4) return null; const r = m.sqRel(), t = sqMind.task ? sqMind.task.name : '';
  const interesting = (t === 'nut' || t === 'retrieve' || t === 'forage' ? 0.25 : 0) + (SQ.held ? 0.1 : 0);
  return { s: ((1 - r.fam) * 0.35 + interesting) * m.P.curious * (m.history.slice(-2).includes('watchSquirrel') ? 0.5 : 1) };
}, run: function* (m) {
  const b = m.b; const p = m.pickSpot('view', p => -Math.abs(dist(p.x, p.surf.top(p.x), SQ.x, SQ.y) - 150) - Math.max(0, p.surf.top(p.x) - SQ.y) * 0.3 + rnd(0, 60)); yield* m.goTo(p.x, p.surf);
  const end = m.t + rnd(4, 9);
  while (m.t < end && m.sqSeen()) { m.lockGaze('sq', 1.2, 2); yield* m.face(SQ.x); if (chance(0.25)) yield* m.doG(chance(0.5) ? G.tailflick() : G.bob()); yield* m.wait(rnd(0.6, 1.4)); if (chance(0.12)) m.say('query', { val: 0, aro: 0.4 }, { vol: 0.5 }); }
  const r = m.sqRel(); r.fam = Math.min(1, r.fam + 0.05);
} });
BEH({ name: 'mobSquirrel', lock: 4, score: m => {
  if (!m.sqSeen() || m.sq.d > 460 || m.e.fear > 0.35 || W.night > 0.6) return null; const r = m.sqRel();
  const digging = sqMind && sqMind.task && ['pilfer', 'retrieve', 'forage'].includes(sqMind.task.name); // only actually digging near a cache is provoking
  const atCache = digging && SQ.grounded && m.mem.caches.some(c => Math.abs(c.x - SQ.x) < 45), atStash = Math.abs(SQ.x - SCN.stump.x) < 50 && SQ.y < SCN.stump.top + 5;
  const grudge = m.sqGrudge && m.t - m.sqGrudge < 120 ? 0.3 : 0, robbedFood = SQ.held && SQ.held.def.edible && m.d.hunger > 0.4 ? 0.15 : 0;
  const s = (atCache ? 0.5 : 0) + (atStash ? 0.2 : 0) + grudge + robbedFood + m.e.anger * 0.5 + (r.val < -0.2 ? 0.15 : 0);
  return s > 0.15 ? { s: s * (0.4 + m.P.bold * 0.6) * (1 - m.e.fear) * (r.val > 0.4 ? 0.4 : 1) } : null;
}, run: function* (m) {
  const b = m.b; b.T.crest = 1;
  // a perch near it, above if possible; then scold, and a diving pass or two
  const p = m.pickSpot('view', p => -Math.abs(dist(p.x, p.surf.top(p.x), SQ.x, SQ.y) - 90) + (SQ.y - p.surf.top(p.x)) * 0.25 + rnd(0, 50)); yield* m.goTo(p.x, p.surf);
  for (let i = 0; i < rndi(1, 3); i++) { m.lockGaze('sq', 1.5, 3); yield* m.face(SQ.x); yield* m.doG(G.threat(0.9)); m.say(chance(0.5) ? 'rattle' : 'alarm', { val: -0.7, aro: 0.8 }, { n: 2 }); yield* m.wait(rnd(0.4, 1)); }
  for (let i = 0; i < rndi(1, 2) && m.sqSeen(); i++) {
    const tx = SQ.x, ty = SQ.headW[1] - 34; const f = new Fly(b, tx, null, { ty, hoverT: 0.15, air: !b.grounded, speed: 360 }); yield* m.freeAction(); b.action = f;
    m.say('squawk', { val: -0.6, aro: 0.9 }); while (!f.done) { f.tx = SQ.x; yield; }
    const q = m.safePerch(SQ.x, SQ.y); yield* m.goTo(q.x, q.surf); m.lockGaze('sq', 1.5, 2); yield* m.wait(rnd(0.5, 1.2));
  }
  m.e.anger = clamp(m.e.anger - 0.4); m.sqRel().val = clamp(m.sqRel().val - 0.02, -1, 1); if (sqMind) sqMind.rel.mobbed++;
} });
BEH({ name: 'teaseSquirrel', lock: 4, score: m => {
  if (!m.sqSeen() || m.sq.d > 420 || m.e.fear > 0.25 || !SQ.grounded || SQ.action || !SQ.tail || m.d.hunger > 0.7) return null; const r = m.sqRel();
  if (r.val < -0.45 || (m.teaseT && m.t - m.teaseT < 90)) return null;
  const tip = SQ.tail[SQ.tail.length - 1], s = supportBelow(tip.x, tip.y - 6).s; if (!standable(tip.x - SQ.F * 14, s)) return null;
  return { s: m.d.play * m.P.play * (0.4 + m.P.bold * 0.6) * 0.6 * (1 + r.fam * 0.3) };
}, run: function* (m) { // sneak up behind it and give its tail a tug, then off
  const b = m.b; m.teaseT = m.t; if (!SQ.tail) return;
  // the lowest part of the tail it can get its beak to (the tip often curls up over the squirrel's back)
  const tailPt = () => { const T = SQ.tail; if (!T) return null; let best = null; for (let i = 5; i < T.length; i++) if (!best || T[i].y > best.y) best = T[i]; return best; };
  const tip0 = tailPt(), s = supportBelow(tip0.x, tip0.y - 6).s, side = -SQ.F;
  yield* m.goTo(tip0.x + side * 18, s); if (!m.sqSeen() || !SQ.tail) return; yield* m.face(SQ.x);
  b.gesture('stalk', 0.6, (b, u, T) => { T.crouch = 0.8; T.ba = -0.2; T.neck = 0.3; }); yield* m.wait(rnd(0.3, 0.7));
  let tip = tailPt(); if (tip && !m.canReach(tip.x, tip.y)) { const nx = tip.x + side * 15; if (standable(nx, b.surf)) yield* m.goTo(nx, b.surf, { hop: true }); yield* m.face(SQ.x); tip = tailPt(); }
  if (!tip) return;
  if (m.canReach(tip.x, tip.y)) { yield* m.peck(tip.x, tip.y, 'soft', 0.5); if (sqMind) sqMind.onTailPulled(); m.sqRel().teased++; m.e.joy = clamp(m.e.joy + 0.3); m.d.play = clamp(m.d.play - 0.4); }
  const p = m.safePerch(SQ.x, SQ.y); yield* m.goTo(p.x, p.surf, { quick: true }); m.lockGaze('sq', 2, 2); if (chance(0.6)) m.say('rattle', { val: 0.7, aro: 0.7 }); yield* m.wait(1);
  if (chance(0.4)) yield* m.glanceViewer(0.8);
} });
BEH({ name: 'raidSquirrel', lock: 4, score: m => {
  const L = m.mem.sqCaches; if (!L || !L.length || W.night > 0.6 || m.e.fear > 0.35) return null;
  const watched = m.sqSeen() && m.sq.d < 280 && sqMind && sqMind.att === 'bird';
  return { s: (0.28 + m.d.hunger * 0.35) * (watched ? 0.3 : 1) * (1 - m.sqRel().fakes * 0.08), arg: L[L.length - 1] };
}, run: function* (m, c) {
  const b = m.b;
  yield* m.goTo(c.x - b.F * 14, GROUND); yield* m.face(c.x);
  { const ci = m.mem.sqCaches.indexOf(c); if (ci >= 0) m.mem.sqCaches.splice(ci, 1); }
  for (let i = 0; i < 2; i++) {
    const px = c.x + (i ? rnd(-14, 14) : 0); yield* m.doG(G.dig([px, groundAt(px)])); m.logDig(px);
    const o = OBJS.find(q => q.cached && !q.held && q.cacheOwner !== 'bird' && Math.abs(q.x - px) < 18);
    if (o) { o.cached = 0; o.rest = false; if (yield* m.fetch(o)) { if (sqMind) sqMind.onCacheRaided(o);
      m.e.joy = clamp(m.e.joy + 0.25); if (DEBUG) m.note('dug up the squirrel\'s cache');
      if (o.def.edible && m.d.hunger > 0.25) yield* m.eatHeld(); else if (o.type === 'walnut') { /* it knows what to do with those */ yield* m.cacheHeld(); } else yield* m.dropHere(); return; } }
  }
  // nothing there: the squirrel only pretended
  m.e.frustr = clamp(m.e.frustr + 0.25); m.sqRel().fakes++; yield* m.doG(G.wipe()); m.lockGaze('sq', 1.5, 2); if (chance(0.5)) m.say('query', { val: -0.3, aro: 0.5 });
} });
BEH({ name: 'stealFromSquirrel', lock: 3, score: m => {
  if (!m.sqSeen() || !SQ.held || !SQ.held.def.edible || SQ.paws < 0.5 || m.sq.d > 420 || m.e.fear > 0.3 || (m.robSqT && m.t - m.robSqT < 60)) return null;
  const r = m.sqRel(); return { s: m.d.hunger * 0.65 * (0.3 + m.P.bold * 0.7) * (1 - Math.max(0, r.val) * 0.6) * (SQ.held.type === 'kernel' ? 1.2 : 1), arg: SQ.held };
}, run: function* (m, o) { // a hover-snatch from its paws
  const b = m.b; m.robSqT = m.t; m.lockGaze(o, 1, 3); yield* m.wait(rnd(0.2, 0.6));
  const f = new Fly(b, o.x - sign(o.x - b.x || 1) * 24, null, { ty: o.y + 24, hoverT: 0.4, air: !b.grounded, speed: 380 }); yield* m.freeAction(); b.action = f;
  while (!f.done) { if (o.held !== SQ && o.held !== b) { if (f.ph === 'hover') f.o.hoverT = 0; } f.tx = o.x - b.F * 24; f.o.ty = o.y + 24;
    if (f.ph === 'hover' && o.held === SQ) { b.reach = [o.x, o.y]; if (dist(...b.beakPoint(), o.x, o.y) < 13) { b.grab(o); f.o.hoverT = 0; Snd.flap(b.cx, b.cy, 1); if (sqMind) sqMind.onRobbed(o); } } yield; }
  b.reach = null; const p = m.safePerch(SQ.x, SQ.y); yield* m.goTo(p.x, p.surf);
  if (b.held === o) { m.sqRel().stole++; m.e.joy = clamp(m.e.joy + 0.3); m.sqRel().val = clamp(m.sqRel().val - 0.05, -1, 1); if (chance(0.5)) m.say('rattle', { val: 0.6, aro: 0.7 }); yield* m.eatHeld(); }
} });
