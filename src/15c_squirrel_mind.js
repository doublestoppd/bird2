// ---------- the squirrel's mind: drives, emotions, perception, attention, memory, learning, decision ----------
// Built like the bird's: needs rise, emotions colour the body, attention picks what to look at, and a utility choice
// runs one behaviour at a time as an interruptible routine. It remembers between visits: where it buried nuts (and
// roughly, so it must search), where the bird buries things, what the bird has done to it, and what it has learnt.
function sqDefaultMemory() {
  const r = Math.random;
  return {
    v: 1, born: Date.now(), pers: { bold: 0.35 + r() * 0.4, curious: 0.5 + r() * 0.4, play: 0.45 + r() * 0.45, vocal: 0.4 + r() * 0.5, terr: 0.3 + r() * 0.5 },
    caches: [], know: {}, skills: { gnaw: 0, tin: 0 }, anvil: null,
    bird: { fam: 0, val: 0, robbed: 0, stole: 0, chased: 0, mobbed: 0, played: 0, tails: 0 }, handTrust: 0,
    birdCaches: [], counts: { nuts: 0, cached: 0, recovered: 0, pilfered: 0, lost: 0, fakes: 0, kernels: 0 }, drives: null, pos: null,
  };
}
// The day as a squirrel lives it: out of the den a little after sunrise, busiest through the morning and again in the
// late afternoon, resting through the heat of the middle of the day (on a branch, or back in the den), and home a little
// before sunset; never out at night. siesta: 0..1, the midday lull (none on a wet day); bed: 0..1, time to be in the den.
function sqDay() { const t = W.dayT; return { siesta: smoothstep(0.43, 0.48, t) * smoothstep(0.62, 0.56, t) * (1 - W.rain), bed: t < 0.25 ? 1 : smoothstep(0.72, 0.75, t) }; }
// gestures (body moments the routines play)
const SG = {
  sit: d => ({ name: 'sit', dur: d, fn(q, u, T) { T.sit = 1; } }),
  doze: d => ({ name: 'doze', dur: d, fn(q, u, T) { const k = smoothstep(0, 0.1, u) * smoothstep(1, 0.92, u); T.sit = 0.6 * k; T.crouch = 0.5 * k; T.lid = 0.75 * k; T.ears = -0.2; T.tail = 'sit'; } }),
  alert: d => ({ name: 'alert', dur: d, fn(q, u, T) { T.tall = 1; T.ears = 1; T.paws = 0; } }),
  sniff: d => ({ name: 'sniff', dur: d, fn(q, u, T) { T.headDown = 1; q.sniffT = 0.2; } }),
  groom: d => ({ name: 'groom', dur: d, fn(q, u, T) { T.sit = 1; T.groom = smoothstep(0, 0.1, u) * smoothstep(1, 0.85, u); T.lid = 0.35 * T.groom; } }),
  dig: (d, x) => ({ name: 'dig', dur: d, fn(q, u, T, dt) { T.dig = smoothstep(0, 0.1, u) * smoothstep(1, 0.9, u); T.crouch = 0.4; T.headDown = 0.6; if (chance(dt * 14)) { Parts.add({ kind: 'crumb', x: x + rnd(-3, 3), y: groundAt(x) - 1, vx: -q.F * rnd(40, 110), vy: -rnd(60, 160), life: 1.2, c: pick(['#5a4430', '#6e5438', '#3e2e20']) }); if (chance(0.3)) Sqs.dig(x, groundAt(x), 0.6); } } }),
  freeze: d => ({ name: 'freeze', dur: d, fn(q, u, T) { T.crouch = 1; T.tail = 'flat'; T.ears = -0.6; } }),
  sploot: d => ({ name: 'sploot', dur: d, fn(q, u, T) { const k = smoothstep(0, 0.08, u) * smoothstep(1, 0.92, u); T.sploot = k; T.crouch = k; T.tail = 'drape'; T.lid = 0.55 * k; T.headDown = 0.4 * k; } }),
  stretch: () => ({ name: 'stretch', dur: 1.2, fn(q, u, T) { const k = Math.sin(u * PI); T.flex = k; T.crouch = 0.3 * k; T.jaw = u > 0.4 && u < 0.8 ? 0.8 : 0; } }),
  stomp: () => ({ name: 'stomp', dur: 0.5, fn(q, u, T) { T.crouch = 0.2; if (Math.floor(u * 4) !== Math.floor((u - 0.04) * 4)) q.sp.hip.kick(-60); } }),
  shake: () => ({ name: 'shake', dur: 0.6, fn(q, u, T) { T.fluff = 1; q.sp.ha.kick(Math.sin(u * 60) * 6); if (u > 0.1 && u < 0.6 && q.wet > 0.1 && chance(0.4)) Parts.add({ kind: 'drop', x: q.x + rnd(-10, 10), y: q.y - 10, vx: rnd(-80, 80), vy: rnd(-120, -20), life: 0.8 }); }, end(q) { q.wet *= 0.5; } }),
  chew: d => ({ name: 'chew', dur: d, fn(q, u, T) { T.sit = 1; T.paws = 1; T.jaw = 0.5 + 0.5 * Math.sin(u * d * 30); } }),
  lunge: () => ({ name: 'lunge', dur: 0.45, fn(q, u, T) { if (u < 0.3) { T.crouch = 0.8; T.flex = -0.6; } else { T.flex = Math.sin(PI * (u - 0.3) / 0.7); T.crouch = 0.2; if (u - 0.3 < 0.05) q.sp.hip.kick(90); } T.ears = -0.9; T.tail = 'alarm'; } }), // a feint at an intruder
  // lapping at water whose surface is at wy: the head lowered just as far as it takes to reach it
  drink: (d, wy) => ({ name: 'drink', dur: d, fn(q, u, T, dt) { T.crouch = 0.3 + 0.5 * (q.drinkHD || 0); q.drinkHD = clamp((q.drinkHD === undefined ? 0.6 : q.drinkHD) + clamp(wy - q.mouthW[1], -6, 6) * dt * 0.6, 0, 1); T.headDown = q.drinkHD * smoothstep(0, 0.12, u); T.jaw = 0.4 + 0.4 * Math.sin(u * d * 17); } }),
  hop: () => ({ name: 'hop', dur: 0.35, fn(q, u, T) { if (u < 0.05) q.sp.hip.kick(120); T.flex = Math.sin(u * PI); } }),
};
class SqMind {
  constructor(q, mem) {
    this.q = q; this.mem = mem; this.P = mem.pers; this.t = 0;
    this.d = { hunger: 0.4, thirst: 0.2, energy: 0.8, hoard: 0.45, explore: 0.5, play: 0.35, groom: 0.3 };
    this.e = { fear: 0, anger: 0, joy: 0.2, curious: 0.4, frustr: 0, surprise: 0, content: 0.4, wary: 0.25 };
    this.task = null; this.decideT = 0.4; this.history = []; this.gazeLock = null; this.scanT = 0; this.scanPt = null; this.timers = [];
    this.bird = { d: 999, appr: 0, seen: false, threat: 0, prevD: 999 }; this.lastStartle = -99; this.vocalT = rnd(12, 30); this.notes = [];
    this.dug = []; // where it has dug recently (the bird may suspect it)
    this.side = 0; this.crossT = -999; this.eastT = -999; this.day = sqDay(); this.napDay = -1; // which side of the pond it is on, when it last crossed and was last over there; the day
  }
  // which side of the pond a place is on (0 the tree's, 1 the east); and how much an errand there appeals from here: the
  // far side is a trip it makes now and then, not back and forth: never straight back after crossing; the east draws it
  // more the longer it has been away (a trip or two a day), and once there it stays a while before heading home
  sideOf(x) { return x > 2094 ? 1 : 0; }
  sideK(x) { if (this.sideOf(x) === this.side) return 1; const k = smoothstep(40, 160, this.t - this.crossT);
    return k * (this.side ? 0.3 + 0.5 * clamp((this.t - this.crossT) / 240) : 0.2 + 0.55 * clamp((this.t - this.eastT) / 360)); }
  note(s) { this.notes.push((this.t | 0) + 's ' + s); if (this.notes.length > 8) this.notes.shift(); }
  know(type) { const k = this.mem.know; return k[type] || (k[type] = { fam: 0, edible: null }); }
  get rel() { return this.mem.bird; }
  // ---- drives ----
  updateDrives(dt) {
    const d = this.d, asleep = this.q.sleeping > 0.5;
    d.hunger = clamp(d.hunger + dt / 420 * (asleep ? 0.25 : 1)); d.thirst = clamp(d.thirst + dt / 900 * (asleep ? 0.2 : 1));
    d.energy = clamp(d.energy + (asleep ? dt / 140 : -dt / 3600 * (this.q.gaitK > 0.5 ? 2 : 1)));
    d.hoard = clamp(d.hoard + dt / 380 * (1 - d.hunger * 0.5)); d.explore = clamp(d.explore + dt / 260);
    d.play = clamp(d.play + dt / 300 * (1 - d.hunger * 0.7) * (1 - this.e.fear)); d.groom = clamp(d.groom + dt / 520 + this.q.wet * dt / 60);
  }
  // ---- perception: the bird above all ----
  perceive(dt) {
    const q = this.q, B = this.bird, hx = q.headW[0], hy = q.headW[1];
    const canSee = !q.inDen || q.peek > 0.4;
    if (typeof bird === 'undefined' || !bird) return;
    const d = dist(bird.cx, bird.cy, hx, hy); B.seen = canSee && d < 700;
    if (B.prevD < 900) B.appr = damp(B.appr, (B.prevD - d) / Math.max(dt, 1e-3), 8, dt); B.prevD = d; B.d = d;
    // a bird flying fast at it is a threat; familiarity and goodwill soften it
    const sp = Math.hypot(bird.vx || 0, bird.vy || 0), flying = bird.mode === 'fly';
    const mobbing = mind && mind.task && (mind.task.name === 'mobSquirrel');
    // what counts as a threat: a bird diving at it (mobbing, or flying to land right where it is). A bird merely flying
    // past to its own perches in the same tree only makes it start, less so as it gets used to the bird.
    const fa = flying && bird.action instanceof Fly ? bird.action : null, aimed = fa && fa.tx !== undefined && Math.abs(fa.tx - q.x) < 45 && Math.abs((fa.surf ? fa.surf.top(fa.tx) ?? q.y : (fa.o.ty ?? q.y)) - q.y) < 70;
    let th = 0, startle = 0;
    if (B.seen && flying && d < 150) { const k = clamp((B.appr - 60) / 260) * clamp(1 - d / 150); if (aimed || mobbing) th = k * 1.6 + (sp > 200 && d < 70 ? 0.4 : 0); else startle = k * (1 - this.rel.fam * 0.7); }
    if (B.seen && d < 40 && !flying && bird.grounded && B.appr > 40) th = Math.max(th, 0.35);
    th *= 1 - clamp(this.rel.val, 0, 1) * 0.5 - this.rel.fam * 0.15; if (mobbing && d < 220) th = Math.max(th, 0.4); if (mobbing && flying && d < 130) th = Math.max(th, 0.75 - this.rel.fam * 0.15);
    if (startle > 0.4 && this.t - this.lastStartle > 2) { this.lastStartle = this.t; this.e.surprise = 0.7; q.flick(0.8); q.sp.hip.kick(-40); this.e.fear = clamp(this.e.fear + startle * 0.15); }
    B.threat = th; this.rel.fam = Math.min(1, this.rel.fam + (B.seen && d < 400 ? dt * 0.0015 : 0));
  }
  // the hand: a big, strange thing. It keeps its distance, bolts if it comes fast or close, and slowly gets used to a calm one
  perceiveHand(dt) {
    const q = this.q, h = this.hand || (this.hand = { d: 999, appr: 0, prevD: 999, calmT: 0 });
    if (typeof Hand === 'undefined' || !Hand.present || Hand.vis < 0.3 || (q.inDen && q.peek < 0.3)) { h.d = 999; h.prevD = 999; h.appr = 0; return; }
    const d = dist(Hand.x, Hand.y, q.headW[0], q.headW[1]); if (h.prevD < 900) h.appr = damp(h.appr, (h.prevD - d) / Math.max(dt, 1e-3), 8, dt); h.prevD = d; h.d = d;
    const tr = clamp(this.mem.handTrust || 0), tol = lerp(230, 60, tr) * (1.2 - this.P.bold * 0.4) * (1 + this.e.fear * 0.6);
    const fast = Hand.speed > 170 - tr * 80 || h.appr > 90 - tr * 40;
    if (d < tol && (fast || d < tol * 0.45) && !(this.task && this.task.pri >= 9) && this.t - (this.handStartle || -9) > 1.5) {
      this.handStartle = this.t; this.e.fear = clamp(this.e.fear + 0.5); this.e.surprise = 1; q.flick(1.3);
      this.mem.handTrust = clamp(tr - 0.03, -1, 1); if (q.held && chance(0.6)) q.drop(0, -40); this.flee(Hand.x, Hand.y, fast ? 0.8 : 0.6, 'hand'); return;
    }
    if (d < 420 && Hand.speed < 60 && this.e.fear < 0.3) { h.calmT += dt; this.mem.handTrust = clamp(tr + dt * 0.0015, -1, 0.8); } else h.calmT = 0;
    if (d < tol * 1.6) this.e.wary = clamp(this.e.wary + dt * 0.1);
  }
  hearSound(kind, x, y, s, o) {
    const q = this.q, d = dist(x, y, q.x, q.y); if (d > 900) return;
    if (q.sleeping > 0.5 && (d > 220 || s < 0.4)) return;
    if (kind === 'crack' && o && o.droppedBy === 'bird') {
      // it heard the bird crack a walnut: learn where, and think about the kernel
      if (o.crackedOn === 'stone') this.mem.anvil = { x: o.x };
      this.lockGaze({ x, y }, 1.5, 2); this.e.curious = clamp(this.e.curious + 0.3);
      if (o.kernel && !(this.task && this.task.pri >= 6)) this.later(rnd(0.1, 0.4), () => { const k = o.kernel; if (k && !k.removed && !k.held && d < 420 && this.P.bold + this.d.hunger * 0.5 + (this.rel.robbed ? 0.2 : 0) > 0.55 && this.e.fear < 0.4 && !(this.task && this.task.pri >= 6)) this.startTask('grabKernel', this.runGrab(k), 6); });
    } else if (s > 0.35 && d < 260 && kind !== 'distant') { this.e.surprise = 0.8; this.lockGaze({ x, y }, 1, 2); if (s > 0.6 && d < 140) { this.e.fear = clamp(this.e.fear + 0.2); q.flick(1); } }
  }
  hearBird(type, x, y) { // the bird's calls: alarms make it take cover, scolding at it makes it angry or scared
    const q = this.q, d = dist(x, y, q.x, q.y); if (d > 900) return;
    if (type === 'alarm' || type === 'squawk') {
      const mine = mind && mind.task && mind.task.name === 'mobSquirrel';
      this.e.fear = clamp(this.e.fear + (mine ? 0.25 : 0.4) * (1 - this.P.bold * 0.5)); this.lockGaze({ x, y }, 1.2, 2); q.flick(1);
      if (!mine && this.e.fear > 0.45 && !(this.task && this.task.pri >= 9) && !q.inDen) this.flee(x, y, 0.6);
    } else if (type === 'rattle' && d < 350) { if (this.P.bold > 0.5) this.e.anger = clamp(this.e.anger + 0.15); else this.e.fear = clamp(this.e.fear + 0.12); this.lockGaze({ x, y }, 1, 1); }
    else if (d < 500 && chance(0.4)) this.lockGaze({ x, y }, 0.8, 1);
  }
  sawCache(who, o, x) { // the bird buried something
    if (who !== 'bird' || !this.bird.seen || this.bird.d > 480 || this.q.sleeping > 0.5) return;
    const watching = this.att === 'bird' || chance(0.5 + this.P.curious * 0.3); if (!watching) return;
    this.mem.birdCaches.push({ id: o.id, x: x + rnd(-6, 6), t: Date.now() }); if (this.mem.birdCaches.length > 6) this.mem.birdCaches.shift();
    this.lockGaze({ x, y: groundAt(x) }, 1.5, 2); if (DEBUG) this.note('saw the bird bury something at ' + Math.round(x));
  }
  // ---- emotions → body ----
  updateEmotion(dt) {
    const e = this.e, B = this.bird;
    e.fear = Math.max(0, e.fear - dt * (0.12 + this.P.bold * 0.1)); e.anger = Math.max(0, e.anger - dt * 0.05); e.surprise = Math.max(0, e.surprise - dt * 1.5);
    e.frustr = Math.max(0, e.frustr - dt * 0.02); e.joy = Math.max(0, e.joy - dt * 0.03);
    e.wary = clamp(e.wary + dt * (B.seen && B.d < 200 ? 0.02 * (1 - this.rel.val) : -0.015));
    e.content = damp(e.content, clamp(0.35 * (1 - this.d.hunger) + 0.3 * (1 - e.fear) + 0.2 * e.joy - e.anger * 0.5 - e.frustr * 0.3 + 0.1), 0.2, dt);
    const m = this.q.mood; m.fear = e.fear; m.anger = e.anger; m.content = e.content; m.alert = clamp(0.25 + e.fear * 0.7 + e.surprise * 0.5 + e.wary * 0.4); m.aro = clamp(0.2 + Math.max(e.fear, e.anger, e.joy * 0.7, e.surprise));
  }
  // ---- reflexes ----
  reflexes(dt) {
    const q = this.q, B = this.bird;
    if ((this.task && this.task.pri >= 9) || (q.inDen && q.peek < 0.3)) return;
    if (B.threat > 0.55 && this.t - this.lastStartle > 1.2) {
      this.lastStartle = this.t; this.e.fear = clamp(this.e.fear + B.threat * 0.6); this.e.surprise = 1; q.flick(1.3); q.sp.hip.kick(-60); q.sp.ears.kick(-8);
      if (mind && mind.task && mind.task.name === 'mobSquirrel') this.rel.val = clamp(this.rel.val - 0.03, -1, 1);
      if (q.held && chance(0.5)) { const o = q.drop(rnd(-40, 40), -60); if (o) this.lostTo = { o, t: this.t }; }
      if (this.e.fear > 0.5 || q.loc.k === 's' && q.loc.s === GROUND) this.flee(bird.cx, bird.cy, B.threat);
      else this.startTask('standoff', this.runStandoff(), 8);
    }
  }
  flee(x, y, s, who = 'bird') { this.startTask('flee', this.runFlee(x, y, s, who), 9); }
  *runFlee(x, y, s, who) {
    const q = this.q; this.say(s > 0.7 ? 'chuk' : 'chatter', { n: rndi(3, 5) });
    if (q.held && chance(0.6)) q.drop(0, -30);
    // already safe in the hollow: duck down and stay put
    if (q.loc.k === 'd' || q.inDen) { q.peekT = 0; yield* this.wait(rnd(3, 6)); q.peekT = 1; yield* this.wait(rnd(2, 4)); return; }
    // up the trunk, into the den if it is badly scared, unless the threat sits between it and the tree: then run the other way
    const east = q.loc.k === 's' && q.x > 2094 && !sqCross().some(c => c[0] === q.loc.s); // over the pond, home is a long way: it takes cover nearby instead
    const tx = SQNAV.T[0][0], blocked = east || q.loc.k === 's' && q.loc.s === GROUND && Math.abs(q.x - tx) > 60 && sign(x - q.x) === sign(tx - q.x) && Math.abs(x - q.x) < Math.abs(tx - q.x) && Math.abs(y - q.y) < 160;
    if (blocked && !(east && (s > 0.85 || this.e.fear > 0.85))) {
      const away = sqClampX(q.x + (sign(q.x - x) || 1) * rnd(220, 360), 20); let tgt = { k: 's', s: GROUND, x: away };
      const p = this.pickSpot('perch', p => -Math.abs(p.x - away) + (sign(p.x - x) === sign(q.x - x) ? 200 : -400)); if (p && Math.abs(p.x - away) < 200) tgt = p;
      yield* this.goTo(tgt, { fast: true });
    } else if (s > 0.75 || this.e.fear > 0.7) yield* this.goTo({ k: 'd' }, { fast: true });
    else yield* this.goTo({ k: 't', y: clamp(q.y - rnd(100, 220), SQNAV.top + 20, SQNAV.base - 60) }, { fast: true });
    const H = typeof Hand !== 'undefined' ? Hand : null, foe = who === 'hand' && H ? { get x() { return H.x; }, get y() { return H.y; } } : 'bird';
    const near = () => who === 'hand' ? !!(this.hand && this.hand.d < 520) : this.bird.seen && this.bird.d < 400;
    this.lockGaze(foe, 3, 3);
    if (this.q.inDen) { // ducked down; then a look out, and a few barks at it from the doorway if it is still there
      this.q.peekT = 0; yield* this.wait(rnd(2, 5)); this.q.peekT = 1; yield* this.wait(rnd(0.8, 1.5));
      for (let i = 0, n = rndi(1, 4); i < n && near(); i++) { this.lockGaze(foe, 1.2, 3); this.say('chuk', { n: rndi(2, 4) }); yield* this.wait(rnd(0.7, 1.4)); }
      yield* this.wait(rnd(1, 3)); if (this.e.fear < 0.4) this.q.peekT = 0; return; }
    yield* this.doG(SG.freeze(rnd(1.5, 3)));
    // safe, it scolds whatever scared it for as long as it stays about: a bark or a burst of chatter, a flick of the tail
    // with each, now and then a stamp of the feet
    for (let i = 0, n = rndi(2, 6); i < n && near(); i++) {
      this.lockGaze(foe, 1.5, 3); this.say(chance(0.55) ? 'chuk' : 'chatter', { n: rndi(2, 4), dur: rnd(0.6, 1.3) }); q.flick(1.1);
      if (chance(0.35)) yield* this.doG(SG.stomp()); yield* this.wait(rnd(0.5, 1.2));
    }
    this.e.wary = clamp(this.e.wary + 0.3);
  }
  *runStandoff() { // too close to bolt from: flatten, flag the tail, scold
    const q = this.q; this.lockGaze('bird', 3, 3); yield* this.face(bird.cx);
    yield* this.doG(SG.freeze(rnd(0.6, 1.2))); this.say('chatter', { dur: rnd(0.6, 1.2) }); q.flick(1.2); yield* this.doG(SG.stomp());
    this.e.anger = clamp(this.e.anger + 0.25);
  }
  // ---- attention & gaze ----
  lockGaze(target, dur, pri = 1) { if (this.gazeLock && this.gazeLock.pri > pri && this.gazeLock.until > this.t) return; this.gazeLock = { target, until: this.t + dur, pri }; }
  resolve(tg) { if (!tg) return null; if (tg === 'bird') return typeof bird !== 'undefined' && bird ? { x: bird.hx, y: bird.hy } : null; if (tg instanceof Obj) return tg.removed ? null : { x: tg.x, y: tg.y }; return tg; }
  attention(dt) {
    const q = this.q, B = this.bird; let g = null; this.att = null;
    if (this.gazeLock && this.gazeLock.until > this.t) g = this.resolve(this.gazeLock.target); else this.gazeLock = null;
    const hd = this.hand ? this.hand.d : 999; if (!g && hd < 380 && (Hand.speed > 40 || hd < 200)) { g = { x: Hand.x, y: Hand.y }; this.att = 'hand'; }
    if (!g && B.seen) { const s = (0.3 + clamp(Math.hypot(bird.vx || 0, bird.vy || 0) / 250) * 0.5) * (1 - B.d / 750) * (1 + this.e.wary + (1 - this.rel.fam) * 0.5); if (s > 0.35) { g = { x: bird.hx, y: bird.hy }; this.att = 'bird'; } }
    if (!g) {
      this.scanT -= dt;
      if (this.scanT < 0 || !this.scanPt) { this.scanT = rnd(0.5, 2.2); const r = Math.random();
        if (r < 0.35) this.scanPt = { x: q.x + q.F * rnd(40, 200), y: q.y + rnd(-20, 40) }; else if (r < 0.6) this.scanPt = { x: q.x + rnd(-300, 300), y: q.y - rnd(60, 300) };
        else { const o = pick(OBJS.filter(o => !o.cached && !o.held && dist(o.x, o.y, q.x, q.y) < 300)); this.scanPt = o ? { x: o.x, y: o.y } : { x: q.x + q.F * 120, y: q.y - 20 }; } }
      g = this.scanPt;
    }
    q.lookAt = g;
    // turn round to look at something behind, when standing about
    if (g && q.lookBehind && q.grounded && !q.action && !q.gest.length && this.e.fear < 0.6 && chance(dt * 2)) q.turn(-q.F);
    if (q.inDen && g) q.F = sign(g.x - SQNAV.den.x) || q.F;
  }
  // ---- deciding ----
  decide(dt) {
    if (this.frozen) return; this.decideT -= dt;
    if (this.task && this.task.pri >= 8) return; if (this.task && this.decideT > 0) return;
    this.decideT = rnd(0.6, 1.4);
    const cands = [], fm = this.failMemo || (this.failMemo = {});
    for (const B of SQB) { let r; try { r = B.score(this); } catch (err) { console.error('sq ' + B.name, err); r = null; }
      if (r && r.s > 0.01) { r.B = B; r.s *= rnd(0.88, 1.12) * (B.busy ? 1 - 0.7 * this.day.siesta : 1) * (B.busy && this.day.bed > 0 ? 1 - this.day.bed * 0.8 : 1); const fk = B.name + ':' + (r.arg && r.arg.id || ''); if (fm[fk] && this.t - fm[fk] < 25) r.s *= 0.25; else if (fm[fk]) delete fm[fk]; cands.push(r); } }
    cands.sort((p, q) => q.s - p.s); this.cands = cands; const best = cands[0]; if (!best) return;
    if (!this.task) { this.begin(best); return; }
    const cur = this.task; if (best.B.name === cur.name) { cur.score = best.s; return; }
    if (cur.lock && this.t < cur.lock) return;
    if (best.s > (cur.score || 0) * 1.35 + 0.12 + (best.B.pri || 0) * 0.05) this.begin(best);
  }
  begin(c) { if (!this.startTask(c.B.name, c.B.run(this, c.arg), c.B.pri || 1)) return; this.task.score = c.s; this.task.lock = this.t + (c.B.lock || 1.5); this.task.fk = c.B.name + ':' + (c.arg && c.arg.id || ''); this.history.push(c.B.name); if (this.history.length > 12) this.history.shift(); }
  startTask(name, gen, pri) { if (this.task && this.task.pri >= 8 && pri < this.task.pri) { try { gen.return(); } catch (e) { } return false; } if (this.task) this.abortTask(); this.task = { name, gen, pri, t0: this.t, score: 0, lock: this.t + (pri >= 6 ? 8 : 3) }; return true; } // reactions get a lock so decide() lets them play out
  abortTask() { const t = this.task; if (!t) return; this.task = null; try { t.gen.return(); } catch (err) { console.error(err); } this.cleanup(); }
  cleanup() { const q = this.q; q.clearGestures(); q.sleeping = 0; if (q.action instanceof SqRun || q.action instanceof SqClimb) q.action = null; }
  stepTask() {
    const t = this.task; if (!t) return; let r;
    try { r = t.gen.next(); } catch (err) { console.error('sq task ' + t.name, err); r = { done: true }; this.cleanup(); }
    if (r.done && this.task === t) { this.task = null; this.cleanup(); this.decideT = rnd(0.2, 0.7); if (t.fk && this.t - t.t0 < 3) (this.failMemo || (this.failMemo = {}))[t.fk] = this.t;
      if (this.q.held && t.name !== 'stash') this.startTask('stash', this.runStash(), 3); } // never wander off still carrying something
  }
  // what to do with something still in its mouth: nuts keep, so (unless it is hungry) it buries them, each on its own (a
  // scatter-hoarder, like the tufted red squirrel); anything else good to eat it eats now; the rest it drops
  *runStash() { const q = this.q, o = q.held; if (!o) return; const nut = o.type === 'walnut' || o.type === 'acorn';
    if (nut && this.d.hunger < 0.55) yield* this.cacheHeld(); else if (o.type === 'walnut') yield* this.gnawHeld(); else if (o.def.edible) yield* this.eatHeld(); if (q.held === o) q.drop(rnd(-20, 20), -30); }
  later(dt, fn) { this.timers.push({ t: this.t + dt, fn }); }
  runTimers() { for (let i = this.timers.length - 1; i >= 0; i--) if (this.t >= this.timers[i].t) { const f = this.timers[i].fn; this.timers.splice(i, 1); f(); } }
  // ---- voice ----
  say(type, o = {}) {
    const q = this.q, [x, y] = q.mouthW; if (q.inDen && q.peek < 0.3 && type !== 'muk') return 0;
    let d = 0; if (type === 'chuk') d = Sqs.chuk(x, y, o.n || 3); else if (type === 'chatter') d = Sqs.chatter(x, y, o.dur || 1); else if (type === 'squeak') d = Sqs.squeak(x, y); else if (type === 'quaa') d = Sqs.quaa(x, y); else if (type === 'muk') d = Sqs.muk(x, y); else if (type === 'teeth') Sqs.teeth(x, y);
    q.sp.jaw.kick(12); const n = Math.max(1, Math.round(d * 6)); for (let i = 1; i < n; i++) this.later(i * 0.16, () => q.sp.jaw.kick(10));
    if (typeof mind !== 'undefined' && mind && mind.hearSquirrel) mind.hearSquirrel(type, x, y);
    return d;
  }
  ambientVocal(dt) {
    if (this.q.sleeping > 0.5) return; this.vocalT -= dt; if (this.vocalT > 0) return; this.vocalT = rnd(14, 40) / (0.5 + this.P.vocal);
    if (this.e.fear > 0.4) return; const r = Math.random();
    if (this.e.anger > 0.25 && this.bird.seen) { this.say('chatter', { dur: rnd(0.5, 1.2) }); this.q.flick(1); }
    else if (r < 0.35) this.say('muk'); else if (r < 0.55 && this.e.content > 0.45) this.say('quaa'); else if (r < 0.7) { this.say('squeak'); }
  }
  // ---- helpers for routines ----
  *wait(t) { const end = this.t + t; while (this.t < end) yield; }
  *waitFor(fn, max = 5) { const end = this.t + max; while (!fn() && this.t < end) yield; }
  *doG(g) { const h = this.q.gesture(g.name, g.dur, g.fn, g.end); while (!h.done) yield; }
  here() { const q = this.q; return q.loc.k === 's' ? { k: 's', s: q.loc.s, x: q.x } : q.loc.k === 't' ? { k: 't', y: q.y } : q.loc.k === 'd' ? { k: 'd' } : null; }
  *goTo(dest, o = {}) {
    const q = this.q; while (q.loc.k === 'a' || q.action instanceof SqLeap || q.action instanceof SqDen) yield;
    q.action = null; const from = this.here(); if (!from || !dest) return false;
    if (dest.k === 's' && !sqStandable(dest.x, dest.s)) { let ok = false; for (let k = 1; k < 14 && !ok; k++) for (const sd of [1, -1]) if (sqStandable(dest.x + sd * k * 6, dest.s)) { dest = { k: 's', s: dest.s, x: dest.x + sd * k * 6 }; ok = true; break; } if (!ok) return false; }
    const scared = o.fast || this.e.fear > 0.4, legs = sqRoute(from, dest), speed = o.fast ? 290 : o.speed || (scared ? 230 : 165), calm = !scared && !o.speed; // calm, it goes in stops and starts
    for (const L of legs) {
      let act;
      if (L.a === 'run') act = new SqRun(L.s, L.x, { speed: L.s === GROUND || o.speed ? speed : Math.min(speed, 150), pauses: calm });
      else if (L.a === 'climb') act = new SqClimb(L.y, { pauses: calm, fast: scared });
      else if (L.a === 'leap' || L.a === 'off') act = new SqLeap(q, { k: 's', s: L.s, x: L.x });
      else if (L.a === 'on') act = new SqLeap(q, { k: 't', y: L.y });
      else if (L.a === 'den') act = new SqDen(true); else if (L.a === 'unden') act = new SqDen(false);
      if (!act) continue; q.action = act;
      while (!act.done) { if (q.action !== act) return false; yield; }
    }
    return true;
  }
  *face(x) { const q = this.q, d = sign(x - q.x); if (Math.abs(x - q.x) > 3 && d !== q.F && q.loc.k === 's') { q.turn(d); yield* this.waitFor(() => q.turnT >= 1, 0.5); } }
  spot(kind) {
    const N = SQNAV, L = [];
    const along = (s, a, b) => ({ k: 's', s, x: lerp(s.jx, s.tip, rnd(a, b)) });
    if (kind === 'perch' || kind === 'sun' || kind === 'lookout') { for (const s of N.limbs) L.push(along(s, 0.25, 0.85)); for (const s of SQ_PERCHES()) if (s.id !== 'tin') L.push({ k: 's', s, x: lerp(s.x0, s.x1, rnd(0.3, 0.7)) }); }
    if (kind === 'ground') for (let i = 0; i < 6; i++) { const x = chance(this.side ? 0.9 : 0.05) ? rnd(2560, 5900) : chance(0.6) ? rnd(260, 1060) : rnd(1060, 1660); if (sqStandable(x, GROUND)) L.push({ k: 's', s: GROUND, x }); }
    if (kind === 'trunk') L.push({ k: 't', y: rnd(SQNAV.top + 40, SQNAV.base - 80) });
    // a perch is chosen on its own side of the pond (crossing is for errands, not for a place to sit)
    if (kind !== 'ground') { const mine = this.q.loc.k === 's' && this.q.x > 2094 ? 1 : 0, side = p => p.k === 's' && p.s !== GROUND && !(p.s.id || '').startsWith('sq') && p.x > 2094 ? 1 : 0; const F = L.filter(p => side(p) === mine); if (F.length) return F; }
    return L;
  }
  pickSpot(kind, fn) { let best = null, bs = -1e9; for (const p of this.spot(kind)) { const s = fn ? fn(p) : rnd(); if (s > bs) { bs = s; best = p; } } return best; }
  locY(p) { return p.k === 's' ? p.s.top(p.x) : p.k === 't' ? p.y : SQNAV.den.y; }
  // the mouth is well ahead of the feet: something is in reach if it lies in front, between the forepaws and the nose, low enough to bend down to
  canReach(o) { const q = this.q; if (q.loc.k !== 's' || q.action) return false; const ahead = (o.x - q.x) * q.F, dy = o.y - q.y; return ahead > 6 && ahead < SQ_REACH + 12 + o.r && dy > -34 && dy < 14; }
  objSurf(o) { // a surface the squirrel could stand on to reach o, if any
    const sup = supportBelow(o.x, o.y + o.r * 0.5 - 2), s = sup.s; if (s === GROUND) return sqStandable(o.x, GROUND) ? GROUND : null;
    return SQ_PERCHES().includes(s) ? s : null;
  }
  *approach(o) {
    for (let i = 0; i < 3; i++) {
      if (o.removed || (o.held && o.held !== this.q)) return false; if (this.canReach(o)) { yield* this.face(o.x); return true; }
      const s = this.objSurf(o); if (!s) return false; const side = sign(this.q.x - o.x) || -this.q.F;
      let x = null; for (const r of [SQ_REACH, SQ_REACH * 0.7, SQ_REACH * 0.45]) { if (sqStandable(o.x + side * r, s)) { x = o.x + side * r; break; } if (sqStandable(o.x - side * r, s)) { x = o.x - side * r; break; } } if (x === null) return false;
      this.lockGaze(o, 1.5, 1); if (!(yield* this.goTo({ k: 's', s, x }))) return false; yield* this.face(o.x);
    }
    return this.canReach(o);
  }
  *pickUp(o) {
    const q = this.q; if (o.removed || !this.canReach(o) || (o.held && o.held !== q)) return false;
    this.lockGaze(o, 1, 2); yield* this.doG(SG.sniff(0.35)); if (o.removed || (o.held && o.held !== q) || !this.canReach(o)) return false;
    q.grab(o); Snd.peck(o.x, o.y, 'nut', 0.15); const k = this.know(o.type); k.fam = Math.min(1, k.fam + 0.1); return true;
  }
  *fetch(o) { for (let i = 0; i < 3; i++) { if (o.removed) return false; if (this.q.held === o) return true; if (!(yield* this.approach(o))) { if (o.removed) return false; continue; } if (yield* this.pickUp(o)) return true; } return this.q.held === o; }
  // carry to somewhere a little safer to eat: a perch if the bird is near, else stay
  *settleToEat() { const q = this.q; if (this.bird.seen && this.bird.d < 220 && this.rel.val < 0.3) { const p = this.pickSpot('perch', p => -dist(p.x, this.locY(p), q.x, q.y) * 0.3 + Math.min(300, dist(p.x, this.locY(p), bird.cx, bird.cy)) * 0.5 + rnd(0, 80)); if (p) yield* this.goTo(p); } }
  *eatHeld() {
    const q = this.q, o = q.held; if (!o || !o.def.edible) return false;
    const dur = o.type === 'kernel' ? rnd(3, 5) : o.type === 'berry' ? rnd(1.2, 2) : rnd(2, 3.5);
    q.paws = 1; const end = this.t + dur; const g = q.gesture('chew', dur, SG.chew(dur).fn);
    while (this.t < end) { if (q.held !== o) { g.done = true; return false; } if (chance(0.12)) { Sqs.gnaw(q.mouthW[0], q.mouthW[1], 0.5); if (chance(0.3)) Parts.add({ kind: 'crumb', x: q.mouthW[0], y: q.mouthW[1], vx: rnd(-30, 30), vy: rnd(-40, 10), life: 1.5, c: '#d8c690' }); } o.a += 0.05; yield; }
    if (q.held === o) { q.held = null; o.held = null; removeObj(o); }
    this.d.hunger = clamp(this.d.hunger - (o.type === 'kernel' ? 0.4 : o.food * 1.6)); this.e.joy = clamp(this.e.joy + 0.12); this.know(o.type).edible = true;
    if (o.type === 'kernel') this.mem.counts.kernels++;
    if (chance(0.4)) yield* this.doG(SG.groom(rnd(1, 2)));
    return true;
  }
  *gnawHeld() { // walnuts: it can open them with its teeth, given time; practice makes it quicker
    const q = this.q, o = q.held; if (!o || o.type !== 'walnut') return false; const sk = this.mem.skills;
    const dur = rnd(7, 11) * (1 - sk.gnaw * 0.5); const end = this.t + dur; const g = q.gesture('gnaw', dur + 1, SG.chew(dur + 1).fn);
    let nextShell = this.t + 1;
    while (this.t < end) {
      if (q.held !== o || this.e.fear > 0.55) { g.done = true; return false; }
      if (chance(0.16)) Sqs.gnaw(q.mouthW[0], q.mouthW[1], 0.8);
      o.a += Math.sin(this.t * 3) * 0.04 + 0.02;
      if (this.t > nextShell) { nextShell = this.t + rnd(0.8, 1.6); Parts.add({ kind: 'crumb', x: q.mouthW[0], y: q.mouthW[1] + 2, vx: rnd(-50, 50), vy: rnd(-60, 0), life: 2.5, c: '#6a4a2a' }); }
      yield;
    }
    g.done = true; if (q.held !== o) return false;
    q.held = null; o.held = null; removeObj(o); this.mem.counts.nuts++; sk.gnaw = Math.min(1, sk.gnaw + 0.08);
    for (const sx of [-1, 1]) spawn('shell', q.mouthW[0] + sx * 3, q.mouthW[1] + 2, { vx: sx * rnd(20, 60), vy: rnd(-80, -30) });
    const k = spawn('kernel', q.mouthW[0], q.mouthW[1], {}); q.grab(k); q.paws = 1;
    this.e.joy = clamp(this.e.joy + 0.2); if (chance(0.3)) this.say('muk');
    return yield* this.eatHeld();
  }
  // bury what it holds: dig, place, pat down. If the bird is watching and has robbed it before, it may only pretend.
  *cacheHeld() {
    const q = this.q, o = q.held; if (!o) return false;
    for (let attempt = 0; attempt < 3; attempt++) {
      let best = null, bs = -1e9;
      for (let i = 0; i < 6; i++) { const x = q.x > 2094 ? (chance(0.5) ? rnd(2560, 3150) : rnd(4150, 5600)) : chance(0.55) ? rnd(200, 1080) : rnd(1080, 1660); if (!sqStandable(x, GROUND)) continue; const bd = this.bird.seen ? Math.abs(x - bird.cx) : 600; const old = this.mem.caches.some(c => Math.abs(c.x - x) < 30);
        const s = Math.min(bd, 500) * (0.5 + this.rel.robbed * 0.2) - Math.abs(x - q.x) * 0.25 - (old ? 180 : 0) + rnd(0, 120); if (s > bs) { bs = s; best = x; } }
      if (best === null) return false;
      if (!(yield* this.goTo({ k: 's', s: GROUND, x: best }))) return false;
      // look round: is it being watched?
      yield* this.doG(SG.alert(rnd(0.5, 0.9))); this.lockGaze('bird', 0.6, 2); yield* this.wait(0.3);
      const watched = typeof bird !== 'undefined' && bird && this.bird.seen && this.bird.d < 420 && mind && mind.task && mind.task.name !== 'sleep';
      if (watched && attempt < 2 && chance(clamp(0.15 + this.rel.robbed * 0.3 + this.rel.stole * 0.05))) {
        // a feint: dig, pretend to bury, keep the nut and go elsewhere
        const site = q.x + q.F * 12; yield* this.doG(SG.dig(rnd(1.2, 1.8), site)); this.mem.counts.fakes++; this.dug.push({ x: site, t: this.t }); if (this.dug.length > 8) this.dug.shift();
        if (DEBUG) this.note('fake cache: the bird is watching'); World_onCache && World_onCache('sqFake', o, site); continue;
      }
      const site = q.x + q.F * 12; if (!sqStandable(site, GROUND)) continue;
      yield* this.doG(SG.dig(rnd(1.3, 2), site)); if (q.held !== o) return false;
      const ob = q.drop(); ob.x = site; ob.y = groundAt(site) - 1; ob.vx = ob.vy = 0; ob.cached = 1; ob.rest = true; ob.cacheOwner = 'sq';
      yield* this.doG(SG.dig(0.6, site)); for (let i = 0; i < 3; i++) Parts.add({ kind: 'leaf', x: site + rnd(-5, 5), y: groundAt(site) - 2, vx: 0, vy: 0, a: rnd(TAU), av: 0, ph: rnd(TAU), life: 30, c: pick(['#9a6a32', '#b88a3a', '#7a5a2a']), landed: true });
      this.mem.caches.push({ id: ob.id, x: site + rnd(-8, 8), t: Date.now() }); if (this.mem.caches.length > 10) { const old = this.mem.caches.shift(), q2 = OBJS.find(q2 => q2.id === old.id && q2.cached && q2.cacheOwner === 'sq'); if (q2) { q2.cached = 0; q2.rest = false; } }
      this.mem.counts.cached++; this.d.hoard = clamp(this.d.hoard - 0.35); this.e.content = clamp(this.e.content + 0.06);
      World_onCache && World_onCache('sq', ob, site);
      return true;
    }
    return false;
  }
  // dig around a remembered spot, sniffing; finds whatever is buried there (its own, or the bird's)
  *search(x, tries = 3) {
    const q = this.q;
    for (let i = 0; i < tries; i++) {
      const sx = sqClampX(x + (i ? rnd(-26, 26) : 0), 10); if (!sqStandable(sx - q.F * 10, GROUND)) continue;
      if (!(yield* this.goTo({ k: 's', s: GROUND, x: sx - 12 }))) return null; yield* this.face(sx);
      yield* this.doG(SG.sniff(rnd(0.6, 1.1)));
      const found = OBJS.find(o => o.cached && !o.held && Math.abs(o.x - (q.x + q.F * 12)) < 18 + i * 4);
      yield* this.doG(SG.dig(rnd(0.9, 1.5), q.x + q.F * 12)); this.dug.push({ x: q.x + q.F * 12, t: this.t }); if (this.dug.length > 8) this.dug.shift();
      if (found && !found.removed && !found.held) { found.cached = 0; found.rest = false; yield* this.wait(0.1); if (yield* this.fetch(found)) return found; }
    }
    return null;
  }
  dugAt(x, within = 60) { return this.dug.some(d => Math.abs(d.x - x) < 30 && this.t - d.t < within); }
  // ---- grabbing a kernel the bird just cracked ----
  *runGrab(k) {
    const q = this.q; this.lockGaze(k, 1, 3);
    if (!(yield* this.goTo({ k: 's', s: GROUND, x: k.x + (q.x < k.x ? -SQ_REACH : SQ_REACH) }, { fast: true }))) return;
    if (k.removed || k.held) { this.e.frustr = clamp(this.e.frustr + 0.2); this.say('chatter', { dur: 0.6 }); return; }
    if (!(yield* this.fetch(k))) return;
    this.rel.stole++; this.e.joy = clamp(this.e.joy + 0.3); this.mem.skills.gnaw = this.mem.skills.gnaw; if (DEBUG) this.note('stole a kernel from the bird');
    if (mind && mind.onSquirrelTook) mind.onSquirrelTook(k);
    const p = this.pickSpot('perch', p => Math.min(300, dist(p.x, this.locY(p), bird.cx, bird.cy)) * 0.6 - dist(p.x, this.locY(p), q.x, q.y) * 0.3); if (p) yield* this.goTo(p, { fast: true });
    if (q.held === k) yield* this.eatHeld();
  }
  // ---- events from the bird ----
  onRobbed(o) { // the bird snatched something from it
    this.rel.robbed++; this.rel.val = clamp(this.rel.val - 0.12, -1, 1); this.e.anger = clamp(this.e.anger + 0.6); this.e.surprise = 1; this.q.flick(1.4);
    this.say('chatter', { dur: 1.4 }); this.later(0.6, () => { if (!(this.task && this.task.pri >= 8) && this.P.bold > 0.35) this.startTask('chaseBird', SQB.find(b => b.name === 'chaseBird').run(this, 'robbed'), 7); });
  }
  onCacheRaided(o) { // it saw the bird dig up one of its caches
    const c = this.mem.caches.find(c => c.id === o.id); if (c) this.mem.caches.splice(this.mem.caches.indexOf(c), 1);
    if (!this.bird.seen || this.bird.d > 520 || this.q.sleeping > 0.5) return;
    this.rel.robbed++; this.rel.val = clamp(this.rel.val - 0.12, -1, 1); this.e.anger = clamp(this.e.anger + 0.55); this.lockGaze('bird', 2.5, 3); this.q.flick(1.3);
    this.later(0.2, () => this.say('chatter', { dur: 1.4 })); if (DEBUG) this.note('saw the bird dig up its cache');
    if (this.P.bold + this.e.anger * 0.4 > 0.6 && !(this.task && this.task.pri >= 8)) this.later(0.8, () => { if (!(this.task && this.task.pri >= 8)) this.startTask('chaseBird', SQB.find(b => b.name === 'chaseBird').run(this, 'robbed'), 7); });
  }
  onTailPulled() {
    const q = this.q; this.rel.tails++; this.e.surprise = 1; q.sp.hip.kick(140); q.flick(1.5); q.turn(-q.F);
    const playful = this.rel.val > 0.15 && this.e.fear < 0.3; this.rel.val = clamp(this.rel.val + (playful ? 0.02 : -0.05), -1, 1);
    if (playful) { this.say('squeak'); this.e.joy = clamp(this.e.joy + 0.2); this.later(0.3, () => { if (!(this.task && this.task.pri >= 8)) this.startTask('chaseBird', SQB.find(b => b.name === 'chaseBird').run(this, 'play'), 7); }); }
    else { this.e.anger = clamp(this.e.anger + 0.4); this.say('chatter', { dur: 1 }); this.later(0.3, () => { if (this.task && this.task.pri >= 9) return; if (this.P.bold + this.e.anger * 0.5 > 0.55) this.startTask('chaseBird', SQB.find(b => b.name === 'chaseBird').run(this, 'tail'), 7); else this.flee(bird.cx, bird.cy, 0.5); }); }
  }
  // ---- main update ----
  update(dt) {
    this.t += dt; const q = this.q;
    if (q.loc.k !== 'a' && !(q.loc.k === 's' && sqCross().some(c => c[0] === q.loc.s))) { const sd = q.loc.k === 's' ? this.sideOf(q.x) : 0; if (sd !== this.side) { this.side = sd; this.crossT = this.t; } } if (this.side) this.eastT = this.t;
    this.day = sqDay(); if (W.day !== this.napDay) { this.napDay = W.day; this.napToday = chance(0.4); } // some days it naps in the den at midday, others out on a branch
    this.updateDrives(dt); this.perceive(dt); this.perceiveHand(dt); this.reflexes(dt); this.updateEmotion(dt); this.attention(dt); this.decide(dt); this.stepTask(); this.runTimers(); this.ambientVocal(dt);
    q.peek = damp(q.peek, q.inDen ? (q.peekT || 0) : 0, 3, dt);
    // uneasy, it keeps flicking its tail even while it sits still
    if (this.e.wary > 0.45 && !q.action && q.loc.k !== 'd' && q.flickT <= 0 && chance(dt * (this.e.wary - 0.3) * 1.5)) q.flick(0.35 + this.e.wary * 0.4);
    // slowly, a quiet life side by side makes the bird familiar and less of a threat
    if (this.bird.seen && this.bird.d < 420 && this.e.fear < 0.2 && this.e.anger < 0.2) this.rel.val = clamp(this.rel.val + dt * 0.0009, -1, 0.6);
  }
}

// ---------- the squirrel's behaviours ----------
const SQB = [];
const SQBEH = o => SQB.push(o);
const sqFood = o => o.def.edible && !o.held && !o.bush && !o.cached && !o.inJar && !o.def.alive && !o.removed && o.x > SQ_RANGE[0] && o.x < SQ_RANGE[1];
SQBEH({ name: 'rest', lock: 3, score: m => ({ s: 0.13 + m.e.content * 0.05 + m.day.siesta * 0.4 }), run: function* (m) {
  const q = m.q;
  if (q.loc.k === 'd') yield* m.goTo({ k: 't', y: SQNAV.den.y - 30 });
  if (q.loc.k === 's' && q.loc.s === GROUND && chance(0.6)) { const p = m.pickSpot('perch', p => -dist(p.x, m.locY(p), q.x, q.y) * 0.2 + rnd(0, 150)); if (p) yield* m.goTo(p); }
  if (q.loc.k === 't') { const p = m.pickSpot('perch', p => -Math.abs(m.locY(p) - q.y) * 0.5 + rnd(0, 100)); if (p) yield* m.goTo(p); }
  const lull = m.day.siesta, end = m.t + rnd(5, 12) * (1 + lull * 3);
  while (m.t < end) {
    const r = Math.random();
    if (lull > 0.4 && r < 0.45 && q.loc.k === 's') yield* m.doG(SG.doze(rnd(4, 10))); // the heat of the day: hunched up, eyes half shut
    else if (r < 0.3) yield* m.doG(SG.sit(rnd(1.5, 4))); else if (r < 0.42) yield* m.doG(SG.alert(rnd(1, 2.5)));
    else if (r < 0.55 + m.d.groom * 0.2) { yield* m.doG(SG.groom(rnd(1.5, 3.5))); m.d.groom = clamp(m.d.groom - 0.15); }
    else if (r < 0.62) { q.flick(0.7); yield* m.wait(0.6); } else if (r < 0.68) yield* m.doG(SG.stretch());
    else if (r < 0.75 && q.loc.k === 's') { q.turn(-q.F); yield* m.wait(0.5); }
    else if (r < 0.82 && q.loc.k === 's' && q.loc.s !== GROUND && !sqCross().some(c => c[0] === q.loc.s)) { const nx = q.x + rnd(-25, 25); if (sqStandable(nx, q.loc.s)) yield* m.goTo({ k: 's', s: q.loc.s, x: nx }); }
    else yield* m.wait(rnd(0.6, 1.8));
  }
} });
SQBEH({ name: 'den', pri: 2, lock: 20, score: m => {
  const D = m.day, s = D.bed * 1.2 + W.night * 1.3 + (1 - m.d.energy) * 0.7 + smoothstep(0.35, 0.6, W.rain) * 0.9 + (m.napToday ? D.siesta * 0.6 : 0) - (m.d.hunger > 0.8 ? 0.3 : 0);
  return s > 0.3 ? { s } : null;
}, run: function* (m) {
  const q = m.q; yield* m.goTo({ k: 'd' }); if (q.loc.k !== 'd') return;
  // it stays in for the night (and through heavy rain, or until rested); a midday nap lasts out the heat of the day
  const nap = m.day.bed < 0.05 && W.night < 0.1 && m.day.siesta > 0.3 ? m.t + rnd(45, 100) : 0;
  const stay = () => m.day.bed > 0.05 || W.night > 0.12 || W.rain > 0.4 || m.d.energy < 0.85 || (m.t < nap && m.day.siesta > 0.2);
  while (stay()) {
    q.sleeping = 1; q.peekT = 0; yield* m.waitFor(() => !stay() && W.night < 0.3, rnd(20, 50)); q.sleeping = 0;
    if (m.d.hunger > 0.85 && W.night < 0.5 && m.day.bed < 0.5) break;
    if (!stay()) break;
    // by day (sitting out rain, or resting) it looks out now and then; in the dark it sleeps on
    if (W.night < 0.3) { q.peekT = 1; m.lockGaze({ x: q.x + rnd(-300, 300), y: q.y + rnd(-50, 200) }, 2, 1); yield* m.wait(rnd(2, 5)); q.peekT = 0; }
  }
  if (nap) m.napToday = false; // (one nap a day)
  // waking: a long look out of the hole before it comes out
  q.peekT = 1; for (let i = 0, n = rndi(2, 4); i < n; i++) { m.lockGaze({ x: q.x + rnd(-400, 400), y: q.y + rnd(-120, 260) }, 1.5, 1); yield* m.wait(rnd(0.8, 2)); }
  m.say('muk');
} });
SQBEH({ name: 'forage', busy: true, lock: 4, score: m => (W.night > 0.5 || W.rain > 0.5) ? null : { s: (m.d.hunger * 0.5 + m.d.explore * 0.15 + m.d.hoard * 0.1) * (1 - m.e.fear) * (m.bird.seen && m.bird.d < 150 && m.rel.val < 0 ? 0.6 : 1) }, run: function* (m) {
  const q = m.q, p = m.pickSpot('ground', p => rnd(0, 520) - Math.abs(p.x - q.x) * 0.6); if (!p) return; if (!(yield* m.goTo(p))) return;
  const end = m.t + rnd(12, 26);
  while (m.t < end) {
    const nx = q.x + rnd(-50, 50); if (sqStandable(nx, GROUND)) yield* m.goTo({ k: 's', s: GROUND, x: nx }, { speed: 45 });
    yield* m.doG(SG.sniff(rnd(0.5, 1.2)));
    // a buried thing nearby? it can smell it
    const sx = q.x + q.F * 12, smelled = OBJS.find(o => o.cached && !o.held && Math.abs(o.x - sx) < 30 && chance(0.55));
    if (smelled) { const f = yield* m.search(smelled.x, 2);
      if (f) { if (f.cacheOwner === 'bird') { m.mem.counts.pilfered++; if (DEBUG) m.note('dug up one of the bird\'s caches'); if (mind && mind.onCacheRaided) mind.onCacheRaided(f, 'sq'); } else { m.mem.counts.recovered++; m.mem.caches = m.mem.caches.filter(c => c.id !== f.id); }
        if (f.type === 'walnut') { if (m.d.hunger > 0.45) yield* m.gnawHeld(); else yield* m.cacheHeld(); } else if (f.def.edible) yield* m.eatHeld(); else yield* m.drop(); return; } }
    if (chance(0.35)) { yield* m.doG(SG.dig(rnd(0.6, 1.2), sx)); if (chance(0.4)) { Parts.add({ kind: 'crumb', x: sx, y: groundAt(sx) - 2, vx: 0, vy: -30, life: 0.5, c: '#d8c690' }); yield* m.doG(SG.chew(rnd(0.8, 1.4))); m.d.hunger = clamp(m.d.hunger - 0.05); } }
    if (chance(0.3)) yield* m.doG(SG.alert(rnd(0.6, 1.4)));
  }
  m.d.explore = clamp(m.d.explore - 0.2);
} });
SqMind.prototype.drop = function* () { this.q.drop(0, -20); yield* this.wait(0.1); };
SQBEH({ name: 'nut', busy: true, lock: 5, score: m => {
  if (m.e.fear > 0.45 || W.night > 0.6) return null; let best = null, bs = 0;
  for (const o of OBJS) { if (o.type !== 'walnut' || o.held || o.cached || o.inJar || o.removed || !m.objSurf(o)) continue; if (o.x < SQ_RANGE[0] || o.x > SQ_RANGE[1]) continue;
    const d = dist(o.x, o.y, m.q.x, m.q.y), bn = typeof bird !== 'undefined' && bird ? dist(o.x, o.y, bird.x, bird.y) : 999;
    const s = (m.d.hunger * 0.65 + m.d.hoard * 0.55 + 0.1) / (1 + d / 700) * (bn < 60 ? 0.4 + m.P.bold * 0.5 : 1) * m.sideK(o.x); if (s > bs) { bs = s; best = o; } }
  return best ? { s: bs, arg: best } : null;
}, run: function* (m, o) {
  const q = m.q; m.lockGaze(o, 0.8, 2); yield* m.wait(rnd(0.2, 0.5));
  if (!(yield* m.fetch(o))) return;
  if (m.d.hunger > 0.4 || m.d.hoard < 0.3) { yield* m.settleToEat(); yield* m.gnawHeld(); }
  else yield* m.cacheHeld();
} });
SQBEH({ name: 'eat', score: m => {
  if (m.d.hunger < 0.12 || m.e.fear > 0.5) return null; let best = null, bs = 0;
  for (const o of OBJS) { if (!sqFood(o) || !m.objSurf(o)) continue; const k = m.know(o.type); const known = k.edible === false ? 0 : k.edible ? 1 : 0.5; const d = dist(o.x, o.y, m.q.x, m.q.y);
    const s = (m.d.hunger + 0.15) * known / (1 + d / 600) * (o.type === 'kernel' ? 1.3 : 1) * m.sideK(o.x); if (s > bs) { bs = s; best = o; } }
  return best ? { s: bs * 1.1, arg: best } : null;
}, run: function* (m, o) { if (!(yield* m.fetch(o))) return; yield* m.settleToEat(); yield* m.eatHeld(); } });
SQBEH({ name: 'berries', busy: true, score: m => {
  if (m.d.hunger < 0.15 || W.night > 0.6 || m.e.fear > 0.4) return null; const ripe = Bush.anchors.filter(a => a.berry && a.berry.ripe >= 1 && !a.berry.held); if (!ripe.length) return null;
  return { s: (m.d.hunger * 0.7 + 0.05) * (m.bird.seen && Math.abs(bird.cx - 1255) < 120 ? 0.5 : 1) * m.sideK(1255) };
}, run: function* (m) {
  const q = m.q, bush = SURFMAP.bush; let n = rndi(1, 3);
  while (n-- > 0) {
    const ripe = Bush.anchors.filter(a => a.berry && a.berry.ripe >= 1 && !a.berry.held); if (!ripe.length) break;
    ripe.sort((p, r) => Math.abs(p.x - q.x) - Math.abs(r.x - q.x)); const an = ripe[0], berry = an.berry;
    const x = clamp(an.x + (an.x < 1255 ? 10 : -10), bush.x0 + 4, bush.x1 - 4);
    if (!(yield* m.goTo({ k: 's', s: bush, x }))) return; yield* m.face(an.x); Sqs.rustle(q.x, q.y, 0.5);
    // stretch up for it
    const g = q.gesture('reach', 0.6, (q, u, T) => { T.tall = 1; T.paws = 0.6; });
    yield* m.wait(0.35); if (!berry.removed && !berry.held && dist(q.mouthW[0], q.mouthW[1], berry.x, berry.y) < 40) { q.grab(berry); Snd.pluck(berry.x, berry.y); } g.done = true;
    if (q.held === berry) yield* m.eatHeld(); else break;
    if (m.d.hunger < 0.12) break;
  }
} });
SQBEH({ name: 'retrieve', busy: true, score: m => { if (!m.mem.caches.length || m.d.hunger < 0.38 || W.night > 0.6 || m.e.fear > 0.4) return null;
  // the cache it remembers best that is handy: the oldest on its own side of the pond, if it has one there
  const c = m.mem.caches.find(c => m.sideOf(c.x) === m.side) || m.mem.caches[0]; return { s: m.d.hunger * 0.8 * m.sideK(c.x), arg: c };
}, run: function* (m, c) {
  // memory blurs with time: the older the cache, the wider it searches
  const age = (Date.now() - c.t) / 1000, err = Math.min(30, age / 60 * 6);
  const f = yield* m.search(c.x + rnd(-err, err), 3 + (err > 15 ? 1 : 0));
  { const ci = m.mem.caches.indexOf(c); if (ci >= 0) m.mem.caches.splice(ci, 1); } // forgotten only once it has been searched for
  if (f) { m.mem.counts.recovered++; if (f.type === 'walnut') { yield* m.settleToEat(); yield* m.gnawHeld(); } else if (f.def.edible) yield* m.eatHeld(); return; }
  // gone. Who took it? If it saw the bird near there lately, it knows
  m.mem.counts.lost++; m.e.frustr = clamp(m.e.frustr + 0.3);
  const suspect = mind && mind.dugNear && mind.dugNear(c.x);
  if (suspect) { m.rel.robbed++; m.rel.val = clamp(m.rel.val - 0.1, -1, 1); m.e.anger = clamp(m.e.anger + 0.4); m.lockGaze('bird', 2, 2); m.say('chatter', { dur: 1.2 }); m.q.flick(1.2); if (DEBUG) m.note('the bird stole its cache'); }
  else yield* m.doG(SG.alert(1));
} });
SQBEH({ name: 'pilfer', busy: true, lock: 4, score: m => {
  if (!m.mem.birdCaches.length || W.night > 0.6 || m.e.fear > 0.35) return null; const c = m.mem.birdCaches[m.mem.birdCaches.length - 1];
  const watched = m.bird.seen && m.bird.d < 300; return { s: (0.3 + m.d.hunger * 0.35 + m.d.hoard * 0.15) * (watched ? 0.3 : 1) * (0.6 + m.P.bold * 0.5) * m.sideK(c.x), arg: c };
}, run: function* (m, c) {
  if (m.bird.seen && m.bird.d < 300) { yield* m.doG(SG.alert(1)); if (m.bird.d < 220) return; }
  const f = yield* m.search(c.x, 2); { const ci = m.mem.birdCaches.indexOf(c); if (ci >= 0) m.mem.birdCaches.splice(ci, 1); } if (!f) return;
  m.mem.counts.pilfered++; m.e.joy = clamp(m.e.joy + 0.25); if (mind && mind.onCacheRaided) mind.onCacheRaided(f, 'sq');
  if (f.type === 'walnut') { if (m.d.hunger > 0.4) { yield* m.settleToEat(); yield* m.gnawHeld(); } else yield* m.cacheHeld(); } else if (f.def.edible) yield* m.eatHeld(); else yield* m.drop();
} });
SQBEH({ name: 'watchBird', score: m => {
  if (!m.bird.seen || m.bird.d > 520 || m.e.fear > 0.5 || !mind) return null; const t = mind.task ? mind.task.name : '';
  const interesting = (t === 'crackNut' ? 0.45 : 0) + (t === 'cache' || t === 'eat' ? 0.2 : 0) + (bird.held && bird.held.type === 'walnut' ? 0.15 : 0);
  return { s: ((1 - m.rel.fam) * 0.3 + interesting) * m.P.curious * (m.history.slice(-2).includes('watchBird') ? 0.5 : 1) };
}, run: function* (m) {
  const q = m.q; const p = m.pickSpot('lookout', p => -Math.abs(dist(p.x, m.locY(p), bird.cx, bird.cy) - 160) + rnd(0, 80)); if (p) yield* m.goTo(p);
  const end = m.t + rnd(4, 9);
  while (m.t < end && m.bird.seen) { m.lockGaze('bird', 1.2, 2); yield* m.face(bird.cx); yield* m.doG(chance(0.6) ? SG.alert(rnd(0.8, 1.8)) : SG.sit(rnd(1, 2))); if (chance(0.25)) q.flick(0.6); }
  m.rel.fam = Math.min(1, m.rel.fam + 0.05);
} });
SQBEH({ name: 'scrounge', lock: 6, score: m => {
  if (!m.mem.anvil || !mind || !mind.task || mind.task.name !== 'crackNut' || m.e.fear > 0.35 || m.P.bold < 0.3) return null;
  return { s: (m.d.hunger * 0.5 + 0.3) * m.P.bold };
}, run: function* (m) { // wait near the anvil stone while the bird drops its walnut, ready to dash in
  const q = m.q, ax = m.mem.anvil.x, side = q.x < ax ? -1 : 1; yield* m.goTo({ k: 's', s: GROUND, x: sqClampX(ax + side * rnd(60, 90), 0) });
  const end = m.t + 20; while (m.t < end && mind.task && mind.task.name === 'crackNut') { m.lockGaze('bird', 0.5, 2); yield* m.doG(SG.alert(rnd(0.6, 1.2))); }
} });
SQBEH({ name: 'chaseBird', pri: 1, lock: 4, score: m => {
  if (!m.bird.seen || m.e.fear > 0.4 || typeof bird === 'undefined' || !bird) return null;
  const nearDen = dist(bird.cx, bird.cy, SQNAV.den.x, SQNAV.den.y) < 120, onMyTree = bird.surf && bird.surf.kind === 'branch' && Math.abs(bird.cy - m.q.y) < 120 && m.bird.d < 160;
  const atMyCache = bird.grounded && m.mem.caches.some(c => Math.abs(c.x - bird.x) < 40);
  const play = m.rel.val > 0.2 && m.d.play > 0.5 && m.bird.d < 260;
  const s = (nearDen ? 0.45 : 0) + (onMyTree ? 0.25 : 0) + (atMyCache ? 0.45 : 0) + m.e.anger * 0.6 + (play ? m.d.play * m.P.play * 0.5 : 0);
  return s > 0.15 ? { s: s * (0.4 + m.P.terr * 0.4 + m.P.bold * 0.4) * (1 - m.e.fear), arg: play && !nearDen && !atMyCache ? 'play' : 'drive' } : null;
}, run: function* (m, why) {
  const q = m.q, playful = why === 'play'; m.rel.chased++;
  if (!playful) { yield* m.doG(SG.stomp()); m.say('chatter', { dur: rnd(0.6, 1.2) }); q.flick(1.3); } else m.say('squeak');
  if (mind && mind.onSquirrelCharge) mind.onSquirrelCharge(playful);
  // rush at the bird where it is; it usually goes
  for (let i = 0; i < 3; i++) {
    if (!m.bird.seen) break; const bx = bird.cx, by = bird.cy;
    let dest = null; const s = supportBelow(bx, by + 10).s;
    if (s === GROUND) dest = { k: 's', s: GROUND, x: sqClampX(bx + (q.x < bx ? -14 : 14), 0) };
    else if (s.kind === 'branch' && s.id && s.id.startsWith('branch')) { const sl = SQNAV.limbs.find(l => bx > l.x0 && bx < l.x1 && Math.abs(l.top(bx) - s.top(bx)) < 18); if (sl) dest = { k: 's', s: sl, x: bx + (q.x < bx ? -14 : 14) }; }
    else if (SQ_PERCHES().includes(s)) dest = { k: 's', s, x: bx };
    if (!dest || !sqStandable(dest.x, dest.s)) break;
    yield* m.goTo(dest, { fast: true });
    if (m.bird.d > 60 || bird.mode === 'fly') break;
  }
  m.lockGaze('bird', 2, 2); yield* m.face(bird.cx);
  if (playful) { m.e.joy = clamp(m.e.joy + 0.2); m.d.play = clamp(m.d.play - 0.3); m.rel.played++; m.rel.val = clamp(m.rel.val + 0.03, -1, 1); yield* m.doG(SG.hop()); if (chance(0.5)) m.say('squeak'); }
  else { m.e.anger = clamp(m.e.anger - 0.4); yield* m.doG(SG.alert(1)); m.say('chuk', { n: 2 }); q.flick(1); }
} });
SQBEH({ name: 'scold', score: m => m.bird.seen && m.e.anger > 0.3 && m.bird.d < 400 ? { s: m.e.anger * 0.8 } : null, run: function* (m) {
  const q = m.q; m.lockGaze('bird', 3, 2); yield* m.face(bird.cx);
  for (let i = 0; i < rndi(2, 4); i++) { yield* m.doG(SG.freeze(0.4)); m.say(chance(0.6) ? 'chatter' : 'chuk', { dur: rnd(0.6, 1.3), n: 3 }); q.flick(1.2); yield* m.doG(SG.stomp()); yield* m.wait(rnd(0.3, 0.8)); }
  m.e.anger = clamp(m.e.anger - 0.35);
} });
SQBEH({ name: 'play', busy: true, lock: 5, score: m => (W.night > 0.5 || W.rain > 0.3 || m.e.fear > 0.3 || m.d.hunger > 0.6) ? null : { s: m.d.play * m.P.play * 0.38 * (m.history.slice(-4).includes('play') ? 0.4 : 1) }, run: function* (m) {
  // zoomies: a burst of racing up and down the tree, leaping between branches, and twisting hops
  const q = m.q; m.e.joy = clamp(m.e.joy + 0.2);
  for (let i = 0; i < rndi(3, 6); i++) {
    const r = Math.random();
    if (r < 0.35) yield* m.goTo({ k: 't', y: rnd(SQNAV.top + 40, SQNAV.base - 40) }, { fast: true });
    else if (r < 0.7) { const p = m.pickSpot('perch'); if (p) yield* m.goTo(p, { fast: true }); }
    else { if (q.loc.k === 's') { yield* m.doG(SG.hop()); q.turn(-q.F); yield* m.doG(SG.hop()); if (chance(0.5)) m.say('squeak'); } }
    if (chance(0.3)) q.flick(0.8);
  }
  m.d.play = clamp(m.d.play - 0.5);
} });
SQBEH({ name: 'sploot', lock: 8, score: m => (!W.sunUp || W.sunEl < 0.75 || m.day.siesta < 0.3 || W.rain > 0.05 || m.e.fear > 0.2 || m.d.hunger > 0.7) ? null : { s: m.day.siesta * (0.32 + m.e.content * 0.12) - (m.history.slice(-3).includes('sploot') ? 0.15 : 0) }, run: function* (m) {
  const q = m.q, p = m.pickSpot('sun', p => (p.s.id && p.s.id.startsWith('sq') ? 80 : 0) - Math.abs(m.locY(p) - q.y) * 0.2 + rnd(0, 100)); if (!p || !(yield* m.goTo(p))) return;
  yield* m.doG(SG.sploot(rnd(15, 35))); m.e.content = clamp(m.e.content + 0.2); m.d.energy = clamp(m.d.energy + 0.05);
} });
SQBEH({ name: 'groom', score: m => ({ s: (m.d.groom * 0.4 + m.q.wet * 0.6) * (1 - m.e.fear) }), run: function* (m) {
  const q = m.q; if (q.wet > 0.2) yield* m.doG(SG.shake());
  for (let i = 0; i < rndi(2, 4); i++) yield* m.doG(SG.groom(rnd(1.5, 3)));
  m.d.groom = clamp(m.d.groom - 0.5);
} });
SQBEH({ name: 'drink', score: m => m.d.thirst > 0.3 && W.night < 0.6 ? { s: m.d.thirst * 0.85 * (1 - m.e.fear) * (m.side && EAST.bath.level > 0.15 ? 0.3 : 1) } : null, run: function* (m) {
  const q = m.q; let x = W.wx0 - 4; for (let k = 0; k < 30 && !sqStandable(x, GROUND); k++) x -= 3;
  if (!(yield* m.goTo({ k: 's', s: GROUND, x }))) return; yield* m.face(x + 40);
  q.drinkHD = 0.6; yield* m.doG(SG.drink(rnd(2, 3.5), W.waterY + 1)); Water.ripple(Math.max(W.wx0 + 3, q.mouthW[0]), 0.3);
  m.d.thirst = 0; yield* m.doG(SG.groom(1));
} });
SQBEH({ name: 'explore', busy: true, lock: 4, score: m => W.night > 0.5 ? null : { s: m.d.explore * 0.35 * (1 - m.e.fear) }, run: function* (m) {
  const q = m.q, targets = [...SQ_PERCHES().filter(s => s.id !== 'tin').map(s => ({ k: 's', s, x: lerp(s.x0, s.x1, rnd(0.3, 0.7)) })), { k: 's', s: GROUND, x: rnd(1350, 1660) }];
  const here = targets.filter(p => m.sideOf(p.x) === m.side), p = pick(here.length && !chance(0.15 * m.sideK(m.side ? 0 : 5000)) ? here : targets); if (!(yield* m.goTo(p))) return;
  for (let i = 0; i < rndi(2, 4); i++) { yield* m.doG(chance(0.5) ? SG.sniff(rnd(0.6, 1.2)) : SG.alert(rnd(0.8, 1.6))); if (chance(0.3)) q.flick(0.6); }
  // something new nearby? sniff it, maybe pick it up
  const o = OBJS.find(o => !o.held && !o.cached && !o.removed && !o.def.alive && dist(o.x, o.y, q.x, q.y) < 160 && m.know(o.type).fam < 0.4 && m.objSurf(o));
  if (o && (yield* m.approach(o))) { yield* m.doG(SG.sniff(1)); m.know(o.type).fam = Math.min(1, m.know(o.type).fam + 0.4); if (!o.def.edible && chance(0.3) && (yield* m.pickUp(o))) { yield* m.doG(SG.sit(1.2)); q.drop(q.F * 20, -40); } }
  m.d.explore = clamp(m.d.explore - 0.4);
} });
SQBEH({ name: 'tin', busy: true, lock: 5, score: m => {
  if (m.e.fear > 0.3 || W.night > 0.6 || (m.tinT && m.t - m.tinT < 90)) return null; return { s: (m.d.hunger * 0.35 + m.e.curious * 0.15) * (0.3 + m.mem.skills.tin) * m.sideK(Tin.x) };
}, run: function* (m) { // gnaw at the lid of the treat tin; it learns that it opens
  const q = m.q, sk = m.mem.skills; m.tinT = m.t; const s = SURFMAP.tin; if (!s) return;
  if (!(yield* m.goTo({ k: 's', s, x: Tin.x + (q.x < Tin.x ? -8 : 8) }))) return; yield* m.face(Tin.x);
  for (let i = 0; i < rndi(3, 6); i++) {
    const g = q.gesture('gnaw', 0.8, (q, u, T) => { T.headDown = 0.8; T.jaw = 0.5 + 0.5 * Math.sin(u * 30); T.dig = 0.4; }); while (!g.done) yield;
    Snd.peck(Tin.x, Tin.y - 24, 'metal', 0.5); Tin.pry = 0.4 + rnd(0.4); World_onSound && World_onSound('tin', Tin.x, Tin.y, 0.3, null);
    if (chance(0.05 + sk.tin * 0.3)) { Tin.open(); sk.tin = Math.min(1, sk.tin + 0.15); m.e.joy = clamp(m.e.joy + 0.4); const t = spawn('treat', Tin.x - 6, Tin.y - 26, { vx: -30, vy: -100 }); yield* m.wait(0.5); if (yield* m.fetch(t)) yield* m.eatHeld(); return; }
  }
  sk.tin = Math.min(1, sk.tin + 0.03);
} });
