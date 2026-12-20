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
    // its social life (see 'the squirrel among the others' below): how far it trusts each caller's alarms, what each jay has
    // done to it (or for it), and what the hand has done
    soc: { calls: {}, jays: {}, hand: { fed: 0, scared: 0 }, recached: 0 },
  };
}
// The day as a squirrel lives it: out of the den a little after sunrise, busiest through the morning and again in the
// late afternoon, resting through the heat of the middle of the day (on a branch, or back in the den), and home a little
// before sunset; never out at night. siesta: 0..1, the midday lull (none on a wet day); bed: 0..1, time to be in the den.
function sqDay() { const t = W.dayT, c = seasonK('cold'); return { siesta: smoothstep(0.43, 0.48, t) * smoothstep(0.62, 0.56, t) * (1 - W.rain), bed: t < 0.25 + 0.05 * c ? 1 : smoothstep(0.72 - 0.08 * c, 0.75 - 0.08 * c, t) }; } /* (in winter it is out later and home earlier: 15p) */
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
    q.relId = this.relId = 'squirrel'; this.socT = rnd(0.3); this.sigT = 0; this.scarce = 0; this.scarceT = 0; this.denHold = -1; this.pendAlarm = null; this.owlSeen = null; // (its social mind)
    try { this.socLoad(); } catch (err) { console.error('sq soc load', err); }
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
    const c = seasonK('cold'); d.hunger = clamp(d.hunger + dt / 420 * (asleep ? 0.25 : 1) * (1 + 0.3 * c)); d.thirst = clamp(d.thirst + dt / 900 * (asleep ? 0.2 : 1) * (1 - 0.4 * c)); /* (the cold: hungrier; snow and ice for water) */
    d.energy = clamp(d.energy + (asleep ? dt / 140 : -dt / 3600 * (this.q.gaitK > 0.5 ? 2 : 1)));
    d.hoard = clamp(d.hoard + dt / 380 * (1 - d.hunger * 0.5) * (0.3 + 2.2 * (seasonK('hoard') - 0.15))); d.explore = clamp(d.explore + dt / 260); /* (the autumn hoarding frenzy) */
    d.play = clamp(d.play + dt / 300 * (1 - d.hunger * 0.7) * (1 - this.e.fear) * seasonK('play')); d.groom = clamp(d.groom + dt / 520 + this.q.wet * dt / 60);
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
    th *= 1 - clamp(this.rel.val, 0, 1) * 0.5 - this.rel.fam * 0.15; { const J = this.jrel(); th *= 1 + J.fear * 0.7 - Math.max(0, J.like) * 0.3; startle *= 1 + J.fear * 0.6; } /* (this jay in particular: one that has mobbed it looms larger) */ if (mobbing && d < 220) th = Math.max(th, 0.4); if (mobbing && flying && d < 130) th = Math.max(th, 0.75 - this.rel.fam * 0.15);
    if (startle > 0.4 && this.t - this.lastStartle > 2) { this.lastStartle = this.t; this.e.surprise = 0.7; q.flick(0.8); q.sp.hip.kick(-40); this.e.fear = clamp(this.e.fear + startle * 0.15); }
    B.threat = th; this.rel.fam = Math.min(1, this.rel.fam + (B.seen && d < 400 ? dt * 0.0015 : 0));
  }
  // the hand: a big, strange thing. It keeps its distance, bolts if it comes fast or close, and slowly gets used to a calm one
  perceiveHand(dt) {
    const q = this.q, h = this.hand || (this.hand = { d: 999, appr: 0, prevD: 999, calmT: 0 });
    if (typeof Hand === 'undefined' || !Hand.present || Hand.vis < 0.3 || (q.inDen && q.peek < 0.3)) { h.d = 999; h.prevD = 999; h.appr = 0; return; }
    const d = dist(Hand.x, Hand.y, q.headW[0], q.headW[1]); if (h.prevD < 900) h.appr = damp(h.appr, ((Hand.vx || 0) * (q.headW[0] - Hand.x) + (Hand.vy || 0) * (q.headW[1] - Hand.y)) / Math.max(d, 1), 8, dt); h.prevD = d; h.d = d; /* (how fast the hand itself comes at it: its own running up to a hand is no threat) */
    const tr = clamp(this.mem.handTrust || 0), hr = REL.get(q, 'hand'), tol = lerp(230, 60, tr) * (1.2 - this.P.bold * 0.4) * (1 + this.e.fear * 0.6) * (1 - 0.4 * clamp(hr.like) + 0.4 * hr.fear); /* (a hand that has fed it may come nearer; one that has grabbed at it, less near) */
    const fast = Hand.speed > 170 - tr * 80 || h.appr > 90 - tr * 40;
    if (d < tol && (fast || d < tol * 0.45) && !(this.task && this.task.pri >= 9) && this.t - (this.handStartle || -9) > 1.5) {
      this.handStartle = this.t; this.e.fear = clamp(this.e.fear + 0.5); this.e.surprise = 1; q.flick(1.3);
      this.mem.handTrust = clamp(tr - 0.03, -1, 1); if (q.held && chance(0.6)) q.drop(0, -40); this.handScared(fast); this.flee(Hand.x, Hand.y, fast ? 0.8 : 0.6, 'hand'); return;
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
      const tn = mind && mind.task ? mind.task.name : '', f = typeof memberOf === 'function' && memberOf(bird), cm = mind, cb = bird;
      // what the call is about, as far as anyone can tell from where the caller is, what it is doing and looking at
      const near = (px, py, r) => dist(px, py, x, y) < r, H = typeof Hand !== 'undefined' && Hand.present && Hand.vis > 0.3;
      const mine = /Squirrel$/.test(tn) || tn === 'evade' || (cm && cm.att && cm.att.kind === 'sq') || (cm && cm.gazeLock && cm.gazeLock.target === 'sq' && cm.gazeLock.until > cm.t);
      const about = mine ? 'squirrel' : tn === 'mobOwl' || (typeof OWL !== 'undefined' && OWL.here && near(OWL.x, OWL.y, 500)) ? 'owl' : H && near(Hand.x, Hand.y, 260) ? 'hand' : null;
      // (the jay's call goes out into the world as a signal for the others too, unless the jay's own mind has already put one there)
      this.later(0.3, () => { if (!SIG.list.some(g => (g.from === cb || g.from === cm) && W.t - g.t < 1.2 && (g.kind === 'alarm' || g.kind === 'scold'))) SIG.emit('alarm', x, y, cb, { about, s: type === 'squawk' ? 0.7 : 1, life: 5, data: { bridge: 1 } }); });
      if (mine) { this.e.fear = clamp(this.e.fear + 0.25 * (1 - this.P.bold * 0.5)); this.lockGaze({ x, y }, 1.2, 2); q.flick(1); if (f) this.spotted = { by: jayKey(f), t: this.t }; return; } /* (about itself: it has been seen) */
      this.jayCallT = this.t; this.onAlarm({ kind: 'alarm', x, y, s: type === 'squawk' ? 0.8 : 1, about, data: null }, f ? jayKey(f) : 'jay');
    } else if (type === 'rattle' && d < 350) { if (this.P.bold > 0.5) this.e.anger = clamp(this.e.anger + 0.15); else this.e.fear = clamp(this.e.fear + 0.12); this.lockGaze({ x, y }, 1, 1); }
    else if (d < 500 && chance(0.4)) this.lockGaze({ x, y }, 0.8, 1);
  }
  sawCache(who, o, x) { // the bird buried something
    if (who !== 'bird' || !this.bird.seen || this.bird.d > 480 || this.q.sleeping > 0.5) return;
    const f = typeof memberOf === 'function' && memberOf(bird), by = f ? jayKey(f) : null, src = by ? this.jr(by).src : 0; // (a jay whose caches have paid off before gets watched closely)
    const watching = this.att === 'bird' || (this.task && this.task.name === 'followJay') || chance(0.5 + this.P.curious * 0.3 + src * 0.3); if (!watching) return;
    this.mem.birdCaches.push({ id: o.id, x: x + rnd(-6, 6), t: Date.now(), by }); if (this.mem.birdCaches.length > 6) this.mem.birdCaches.shift(); socCount('sq.sawJayCache');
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
      if (mind && mind.task && mind.task.name === 'mobSquirrel') { this.rel.val = clamp(this.rel.val - 0.03, -1, 1); this.jayDid('mobbed', { fear: 0.06, like: -0.03 }); }
      if (q.held && chance(0.5)) { const o = q.drop(rnd(-40, 40), -60); if (o) this.lostTo = { o, t: this.t }; }
      if (this.e.fear > 0.5 || q.loc.k === 's' && q.loc.s === GROUND) this.flee(bird.cx, bird.cy, B.threat);
      else this.startTask('standoff', this.runStandoff(), 8);
    }
  }
  flee(x, y, s, who = 'bird', hop = 0) { this.startTask('flee', this.runFlee(x, y, s, who, hop), 9); }
  *runFlee(x, y, s, who, hop = 0) {
    const q = this.q; this.fleeWho = who; this.say(s > 0.7 ? 'chuk' : 'chatter', { n: rndi(3, 5) });
    // its alarm is a signal for everyone about: a bark and a flag of the tail, about whatever sent it running
    if (who !== 'alarm' || (s > 0.6 && hop < 2)) this.sigAlarm(who === 'bird' ? 'jay' : who === 'alarm' ? this.relayAbout : who, s, hop);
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
    const H = typeof Hand !== 'undefined' ? Hand : null, foe = who === 'hand' && H ? { get x() { return H.x; }, get y() { return H.y; } } : who === 'owl' && typeof owlHead === 'function' ? owlHead() : who === 'alarm' ? { x, y } : 'bird';
    const near = () => who === 'hand' ? !!(this.hand && this.hand.d < 520) : who === 'owl' ? typeof OWL !== 'undefined' && OWL.here && dist(OWL.x, OWL.y, q.x, q.y) < 520 : who === 'alarm' ? false : this.bird.seen && this.bird.d < 400;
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
  pickSpot(kind, fn) { let best = null, bs = -1e9; const mb = this.mobAt && this.t - this.mobGiveT < 150 ? this.mobAt : null; /* (not straight back to where the jays have just mobbed it) */
    for (const p of this.spot(kind)) { let s = fn ? fn(p) : rnd(); if (mb && Math.abs(p.x - mb[0]) < 170 && Math.abs(this.locY(p) - mb[1]) < 140) s -= 1e5; if (s > bs) { bs = s; best = p; } } return best; }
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
    if (o.droppedBy === 'hand' || o.fromHand) this.fedByHand(o);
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
    const k = spawn('kernel', q.mouthW[0], q.mouthW[1], {}); q.grab(k); q.paws = 1; if (o.droppedBy === 'hand' || o.fromHand) k.fromHand = true;
    this.e.joy = clamp(this.e.joy + 0.2); if (chance(0.3)) this.say('muk');
    return yield* this.eatHeld();
  }
  // bury what it holds: dig, place, pat down. If the bird is watching and has robbed it before, it may only pretend.
  *cacheHeld() {
    const q = this.q, o = q.held; if (!o) return false;
    for (let attempt = 0; attempt < 3; attempt++) {
      let best = null, bs = -1e9;
      const W0 = this.watchers(600), theft = KNOW.m.squirrel || [];
      for (let i = 0; i < 6; i++) { const x = q.x > 2094 ? (chance(0.5) ? rnd(2560, 3150) : rnd(4150, 5600)) : chance(0.55) ? rnd(200, 1080) : rnd(1080, 1660); if (!sqStandable(x, GROUND)) continue; let bd = this.bird.seen ? Math.abs(x - bird.cx) : 600; for (const w of W0) bd = Math.min(bd, Math.abs(x - w.f.b.cx) / (0.6 + w.w * 0.4)); const old = this.mem.caches.some(c => Math.abs(c.x - x) < 30);
        let s = Math.min(bd, 500) * (0.5 + this.rel.robbed * 0.2) - Math.abs(x - q.x) * 0.25 - (old ? 180 : 0) + rnd(0, 120);
        for (const e of theft) if (e.what === 'theft' && Math.abs(e.x - x) < 90) s += e.v * 260; /* (not where its caches have been stolen before) */
        if (s > bs) { bs = s; best = x; } }
      if (best === null) return false;
      if (!(yield* this.goTo({ k: 's', s: GROUND, x: best }))) return false;
      // look round: is it being watched?
      yield* this.doG(SG.alert(rnd(0.5, 0.9))); this.lockGaze('bird', 0.6, 2); yield* this.wait(0.3);
      // who is watching, and what has each of them done before? A known thief close by makes it pretend, or take the nut
      // somewhere else; a jay that has only ever sat about makes little difference
      const Wt = this.watchers(420), risk = Wt.reduce((a, w) => a + w.w, 0), worst = Wt.reduce((a, w) => !a || w.w > a.w ? w : a, null), who = worst ? worst.key : '';
      if (Wt.length && attempt < 2 && chance(clamp(0.06 + risk * 0.32 + this.rel.robbed * 0.03 - this.scarce * 0.1))) {
        // a feint: dig, pretend to bury, keep the nut and go elsewhere
        const site = q.x + q.F * 12; yield* this.doG(SG.dig(rnd(1.2, 1.8), site)); this.mem.counts.fakes++; this.dug.push({ x: site, t: this.t }); if (this.dug.length > 8) this.dug.shift();
        socCount('sq.fakeCache'); chronicle('squirrel fakes a burial at x=' + Math.round(site) + ': ' + who + ' watching (thefts ' + (worst ? worst.thief : 0) + ', risk ' + risk.toFixed(2) + ')');
        if (DEBUG) this.note('fake cache: the bird is watching'); World_onCache && World_onCache('sqFake', o, site);
        if (worst && worst.f) { this.lockGaze({ x: worst.f.b.cx, y: worst.f.b.cy - 10 }, 1.2, 3); if (typeof Thoughts !== 'undefined') Thoughts.moment(this, 'jay', 'feint, watched by ' + who); yield* this.doG(SG.alert(rnd(0.7, 1))); } /* (a look back at the watcher, the nut still in its mouth) */
        continue;
      }
      if (worst && worst.thief >= 2 && worst.d < 260 && attempt < 2 && chance(0.6)) { socCount('sq.carryOff'); chronicle('squirrel carries its ' + o.type + ' away from ' + who + '\'s eyes (thefts ' + worst.thief + ')'); yield* this.doG(SG.alert(rnd(0.4, 0.8))); continue; }
      const site = q.x + q.F * 12; if (!sqStandable(site, GROUND)) continue;
      yield* this.doG(SG.dig(rnd(1.3, 2), site)); if (q.held !== o) return false;
      const ob = q.drop(); ob.x = site; ob.y = groundAt(site) - 1; ob.vx = ob.vy = 0; ob.cached = 1; ob.rest = true; ob.cacheOwner = 'sq';
      yield* this.doG(SG.dig(0.6, site)); for (let i = 0; i < 3; i++) Parts.add({ kind: 'leaf', x: site + rnd(-5, 5), y: groundAt(site) - 2, vx: 0, vy: 0, a: rnd(TAU), av: 0, ph: rnd(TAU), life: 30, c: pick(['#9a6a32', '#b88a3a', '#7a5a2a']), landed: true });
      this.mem.caches.push({ id: ob.id, x: site + rnd(-8, 8), t: Date.now(), seen: Wt.length ? Wt.map(w => w.key) : undefined, risk: Wt.length ? +risk.toFixed(2) : undefined }); if (this.mem.caches.length > 10) { const old = this.mem.caches.shift(), q2 = OBJS.find(q2 => q2.id === old.id && q2.cached && q2.cacheOwner === 'sq'); if (q2) { q2.cached = 0; q2.rest = false; } }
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
    this.rel.stole++; this.e.joy = clamp(this.e.joy + 0.3); if (DEBUG) this.note('stole a kernel from the bird');
    { const f = typeof memberOf === 'function' && memberOf(bird); if (f) { const J = this.jr(jayKey(f)); J.src = clamp(J.src + 0.15 * (1 - J.src)); socCount('sq.grabKernel'); chronicle('squirrel snatches the kernel ' + jayKey(f) + ' just cracked (that jay as a food source ' + J.src.toFixed(2) + ')'); } }
    if (mind && mind.onSquirrelTook) mind.onSquirrelTook(k);
    const p = this.pickSpot('perch', p => Math.min(300, dist(p.x, this.locY(p), bird.cx, bird.cy)) * 0.6 - dist(p.x, this.locY(p), q.x, q.y) * 0.3); if (p) yield* this.goTo(p, { fast: true });
    if (q.held === k) yield* this.eatHeld();
  }
  // ---- events from the bird ----
  onRobbed(o) { // the bird snatched something from it
    this.rel.robbed++; this.jayDid('stole', { like: -0.2, fear: 0.05 }, 'snatched its ' + o.type); this.rel.val = clamp(this.rel.val - 0.12, -1, 1); this.e.anger = clamp(this.e.anger + 0.6); this.e.surprise = 1; this.q.flick(1.4);
    this.say('chatter', { dur: 1.4 }); this.later(0.6, () => { if (!(this.task && this.task.pri >= 8) && this.P.bold > 0.35) this.startTask('chaseBird', SQB.find(b => b.name === 'chaseBird').run(this, 'robbed'), 7); });
  }
  onCacheRaided(o) { // it saw the bird dig up one of its caches
    const c = this.mem.caches.find(c => c.id === o.id); if (c) this.mem.caches.splice(this.mem.caches.indexOf(c), 1);
    if (!this.bird.seen || this.bird.d > 520 || this.q.sleeping > 0.5) return;
    this.rel.robbed++; this.rel.val = clamp(this.rel.val - 0.12, -1, 1); this.e.anger = clamp(this.e.anger + 0.55); this.lockGaze('bird', 2.5, 3); this.q.flick(1.3);
    this.jayDid('raided', { like: -0.2, fear: 0.03 }, 'dug up its cache'); KNOW.note(this.q, 'theft', o.x, groundAt(o.x), -1);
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
    this.day = sqDay(); if (W.day !== this.napDay) { this.napDay = W.day; this.napToday = chance(0.4 + 0.55 * seasonK('cold')); } /* (a winter midday is spent curled up in the den more often than not) */ // some days it naps in the den at midday, others out on a branch
    this.updateDrives(dt); this.perceive(dt); this.perceiveHand(dt); this.social(dt); this.reflexes(dt); this.updateEmotion(dt); this.attention(dt); this.decide(dt); this.stepTask(); this.runTimers(); this.ambientVocal(dt);
    q.peek = damp(q.peek, q.inDen ? (q.peekT || 0) : 0, 3, dt);
    // uneasy, it keeps flicking its tail even while it sits still
    if (this.e.wary > 0.45 && !q.action && q.loc.k !== 'd' && q.flickT <= 0 && chance(dt * (this.e.wary - 0.3) * 1.5)) q.flick(0.35 + this.e.wary * 0.4);
    // slowly, a quiet life side by side makes the bird familiar and less of a threat
    if (this.bird.seen && this.bird.d < 420 && this.e.fear < 0.2 && this.e.anger < 0.2) this.rel.val = clamp(this.rel.val + dt * 0.0009, -1, 0.6);
  }
}

// ---------- the squirrel among the others: whose alarms it trusts, who steals from it, who feeds it ----------
// Everything here comes from what actually happens to it. It hears the alarms of the jays and the small birds (and the
// signals the world carries: SIG), weighs each by how often that caller has been right before (it checks for itself
// afterwards: an owl, the hand, a jay diving; a caller that keeps crying wolf stops being heeded), and freezes, edges to
// the trunk or bolts; its own alarm (a bark and a flag of the tail) goes out into the world for the others in turn. It
// keeps an account of each jay (REL, and a small ledger saved with it): which one robbed it, dug up its caches, mobbed it,
// and which one's caches or kernels have fed it; it fakes or moves its burials when a known thief is watching, comes back
// later to re-bury a nut a jay saw it hide, follows a jay that has proved a good source of food, and comes to wait under
// a hand that has fed it. When food runs short it grows bolder. It notices the owl at first light, barks at it, and from
// a safe height chatters at it with the small birds.
const SOCN = {}; const socCount = k => { SOCN[k] = (SOCN[k] || 0) + 1; }; // (counts of each social event, for testing: window.__soc)
if (typeof window !== 'undefined') window.__soc = SOCN;
let SQ_UID = 0;
const jayKey = f => 'jay:' + (f.role === 'main' || f.role === 'mate' ? f.role : f.role + (f.b.uid || (f.b.uid = 900 + (++SQ_UID))));
const jayByKey = k => typeof FLOCK === 'undefined' ? null : FLOCK.find(f => f.m && jayKey(f) === k) || null;
// who gave a signal, as a listener tells them apart: a jay by name, a small bird by its kind, otherwise its kind of thing
function callerKey(from) {
  if (!from) return 'other'; if (typeof from === 'string') return from;
  if (typeof SQ !== 'undefined' && from === SQ) return 'squirrel'; if (typeof OWL !== 'undefined' && from === OWL) return 'owl';
  if (from.S && from.kind && VSPEC[from.kind]) return from.kind;
  const f = typeof FLOCK !== 'undefined' && FLOCK.find(f => f.b === from || f.m === from); if (f) return jayKey(f);
  return from.kind || from.role || 'other';
}
const SQ_HEAR = ['alarm', 'scold', 'flee', 'hunt', 'song', 'food'];
const SQ_DANGER = { owl: 0.95, hawk: 1, 'cat-like': 1, cat: 1, hand: 0.6, jay: 0.22, sound: 0.35, squirrel: 0 };
Object.assign(SqMind.prototype, {
  // its ledger on one jay (by key; by default the one it is dealing with now), and its feelings toward that jay (REL)
  jr(k) { if (!k) { const f = typeof memberOf === 'function' && typeof bird !== 'undefined' && bird && memberOf(bird); k = f ? jayKey(f) : 'jay:main'; }
    const J = this.mem.soc.jays; return J[k] || (J[k] = { stole: 0, raided: 0, mobbed: 0, chasedOff: 0, src: 0 }); },
  jrel(b) { b = b || (typeof bird !== 'undefined' ? bird : null); const f = b && typeof memberOf === 'function' && memberOf(b); return f ? REL.get(this.q, jayKey(f)) : { fam: 0, like: 0, fear: 0 }; },
  jayDid(what, d, note, key) { const f = key ? jayByKey(key) : typeof memberOf === 'function' && typeof bird !== 'undefined' && bird && memberOf(bird); const k = key || (f ? jayKey(f) : 'jay:main');
    const J = this.jr(k); J[what] = (J[what] || 0) + 1; socCount('sq.jay.' + what);
    if (f) { const r = REL.add(this.q, k, Object.assign({ fam: 0.05 }, d), note || what); if (what === 'stole' || what === 'raided') chronicle('squirrel: ' + k + ' ' + (note || what) + ' → distrust ' + (-r.like).toFixed(2) + ', thefts ' + (J.stole + J.raided)); } },
  // the jays that are looking its way just now, each weighed by what it has done before
  watchers(r = 450) { const q = this.q, L = []; if (typeof FLOCK === 'undefined') return L;
    for (const f of FLOCK) { if (!f.m || f.role === 'leaver') continue; const b = f.b, m = f.m, d = dist(b.cx, b.cy, q.x, q.y); if (d > r || (m.task && m.task.name === 'sleep')) continue;
      const looking = (m.att && m.att.kind === 'sq') || (m.task && /Squirrel$/.test(m.task.name)) || (sign(q.x - b.cx) === b.F && d < 300); if (!looking) continue;
      const key = jayKey(f), J = this.jr(key), thief = J.stole + J.raided, sp = this.spotted && this.spotted.by === key && this.t - this.spotted.t < 30;
      L.push({ f, d, key, thief, w: 0.2 + Math.min(3, thief) * 0.25 + (sp ? 0.25 : 0) + Math.max(0, -REL.get(q, key).like) * 0.3 }); }
    return L; },
  // ---- every quarter of a second or so: listen, check what it heard against what it sees, look out for the owl ----
  social(dt) {
    this.socT -= dt; if (this.socT > 0) return; this.socT = rnd(0.22, 0.32);
    try { this.listen(); this.validate(); this.owlWatch(); if (this.t > this.scarceT) { this.scarceT = this.t + 5; this.scarceUpd(); for (const k in this.mem.soc.jays) { const J = this.mem.soc.jays[k]; J.src *= 0.9985; } } } catch (err) { console.error('sq social', err); } /* (a jay's worth as a source fades unless renewed: ~half in an hour) */
  },
  listen() {
    const q = this.q, asleep = q.sleeping > 0.5, L = SIG.near(q.x, q.y, 750, SQ_HEAR, 2); let best = null, bi = 0, bk = '';
    for (const g of L) { if (g.t <= this.sigT || g.from === q) continue; const ck = callerKey(g.from);
      if (g.about === 'owl' && (g.kind === 'hunt' || g.kind === 'song') && dist(g.x, g.y, SQNAV.den.x, SQNAV.den.y) < (g.kind === 'hunt' ? 450 : 300) && W.night > 0.3) { // the owl, heard from the den in the night
        KNOW.note(q, 'danger', g.x, g.y, -0.6); if (this.denHold < this.t + 30 && chance(1.1 - this.P.bold)) { this.denHold = this.t + rnd(40, 90); this.denHeldBy = 'it heard the owl ' + (g.kind === 'hunt' ? 'hunting' : 'hooting') + ' near its tree in the night'; socCount('sq.heardOwl'); } continue; }
      if (asleep) continue;
      if (g.kind === 'food') { this.heardFood = { g, ck, t: this.t }; continue; }
      if (g.about === 'squirrel') { if (ck.startsWith('jay:')) { this.spotted = { by: ck, t: this.t }; this.mobbedBy(g); } continue; } // about itself: it has been seen
      if (ck.startsWith('jay:') && this.t - (this.jayCallT || -9) < 1.5) continue; // (already heard as that jay's call)
      if (g.kind === 'song') continue;
      const I = this.alarmI(g, ck); if (I > bi) { bi = I; best = g; bk = ck; } }
    this.sigT = W.t; if (best && bi > 0.08) this.onAlarm(best, bk, bi);
  },
  // jays keep on scolding it where it sits (by their nest, say): after a few calls it gives way, off up the trunk or home,
  // rather than sitting on through a minute of mobbing
  mobbedBy(g) { const q = this.q; if (q.inDen || (q.loc && q.loc.k === 'd') || dist(g.x, g.y, q.x, q.y) > 320) return;
    const n = SIG.near(q.x, q.y, 320, ['alarm', 'scold'], 8).filter(h => h.about === 'squirrel' && callerKey(h.from).startsWith('jay:')).length;
    if (n < 4 || (this.task && (this.task.pri >= 8 || this.task.name === 'flee')) || this.t - (this.mobGiveT || -99) < 25) return;
    this.mobGiveT = this.t; this.mobAt = [q.x, q.y]; this.e.fear = clamp(Math.max(this.e.fear, 0.55)); socCount('sq.mobbedOff'); if (typeof Thoughts !== 'undefined') Thoughts.moment(this, 'jay', 'mobbed'); chronicle('squirrel gives way to the jays mobbing it at x=' + Math.round(q.x) + ' (' + n + ' calls)');
    this.flee(g.x, g.y, 0.6, 'alarm'); },
  callRel(ck) { const c = this.mem.soc.calls; return c[ck] === undefined ? (ck.startsWith('jay:') ? 0.6 : 0.5) : c[ck]; },
  alarmI(g, ck) { const q = this.q, base = SQ_DANGER[g.about] ?? 0.5, k = clamp(1 - dist(g.x, g.y, q.x, q.y) / 750);
    return base * this.callRel(ck) * (0.35 + 0.65 * k) * (g.s ?? 1) * (g.kind === 'scold' ? 0.55 : g.kind === 'hunt' ? 1.2 : 1); },
  // an alarm heard: how it reacts depends on how loud, how near, how far it trusts that caller, and where it is
  onAlarm(g, ck, I) {
    const q = this.q; if (I === undefined) I = this.alarmI(g, ck);
    this.alLoad = (this.alLoad || 0) * Math.exp(-(this.t - (this.alLoadT || 0)) / 40) + I; this.alLoadT = this.t; I /= 1 + Math.max(0, this.alLoad - I) * 0.6; /* (one alarm after another, nothing to be seen: it stops jumping at each) */
    if (I < 0.05) return;
    if (!this.pendAlarm || this.t - this.pendAlarm.t > 3) this.pendAlarm = { ck, about: g.about, t: this.t, x: g.x, y: g.y, I };
    socCount('sq.heard.' + ck.split(':')[0]); this.lockGaze({ x: g.x, y: g.y - 20 }, 1.2, 2); q.flick(0.6 + I * 0.6); this.e.wary = clamp(this.e.wary + I * 0.4);
    if (q.inDen) { if (I > 0.3) { this.denHold = Math.max(this.denHold, this.t + 20 * I); q.peekT = 0; } return; }
    if (this.task && this.task.pri >= 8) return;
    this.e.fear = clamp(this.e.fear + I * 0.55 * (1.15 - this.P.bold * 0.5) * (1 - this.scarce * 0.3));
    const ground = q.loc.k === 's' && q.loc.s === GROUND, H = typeof Hand !== 'undefined' && Hand.present;
    const [tx, ty] = g.about === 'owl' && typeof OWL !== 'undefined' && OWL.here ? [OWL.x, OWL.y] : g.about === 'hand' && H ? [Hand.x, Hand.y] : [g.x, g.y];
    if (I > 0.45 && (ground || g.about === 'owl' || this.e.fear > 0.6)) { socCount('sq.alarmBolt'); this.relayAbout = g.about; if (I > 0.5) chronicle('squirrel bolts for the trunk on ' + ck + '\'s alarm about ' + (g.about || '?') + ' (trust ' + this.callRel(ck).toFixed(2) + ')');
      this.flee(tx, ty, clamp(I + 0.1, 0.5, 0.9), 'alarm', (g.data && g.data.hop || 0) + 1); }
    else if (I > 0.26) { socCount('sq.alarmFreeze'); this.startTask('freeze', this.runFreeze(tx, ty, I), 8); }
  },
  *runFreeze(x, y, I) { // still as a stone, ears back, tail flat; then up tall to look; then on, or off to the trunk
    const q = this.q; this.lockGaze({ x, y: y - 30 }, 2.5, 3); yield* this.doG(SG.freeze(rnd(1.2, 2.4) + I * 2));
    this.lockGaze({ x, y: y - 30 }, 1.5, 2); yield* this.doG(SG.alert(rnd(0.8, 1.6))); q.flick(0.9);
    if (this.e.fear > 0.4 && q.loc.k === 's' && q.loc.s === GROUND && Math.abs(q.x - SQNAV.T[0][0]) < 700) yield* this.goTo({ k: 't', y: clamp(q.y - rnd(80, 160), SQNAV.top + 20, SQNAV.base - 60) }, { fast: true });
  },
  // did it see for itself what the caller called about? Callers that are right get heeded more, false alarms less
  threatSeen(about) { const q = this.q, O = typeof OWL !== 'undefined' ? OWL : null;
    const owl = O && O.here && dist(O.x, O.y, q.x, q.y) < 700, hand = this.hand && this.hand.d < 380, jay = this.bird.threat > 0.3 || this.t - this.lastStartle < 6;
    return about === 'owl' ? owl : about === 'hand' ? hand : about === 'jay' ? jay : owl || hand || jay; },
  validate() { const P = this.pendAlarm; if (!P) return; const c = this.mem.soc.calls, r0 = this.callRel(P.ck);
    if (this.threatSeen(P.about)) { c[P.ck] = clamp(r0 + 0.08 * (1 - r0) * 2, 0.1, 0.95); this.pendAlarm = null; socCount('sq.alarmTrue'); if (P.about) KNOW.note(this.q, 'danger', P.x, P.y, -0.5, 'heard'); }
    else if (this.t - P.t > 9) { c[P.ck] = clamp(r0 - 0.05, 0.1, 0.95); this.pendAlarm = null; socCount('sq.alarmFalse'); }
    else return;
    const r1 = c[P.ck]; if (r0 >= 0.35 && r1 < 0.35) chronicle('squirrel has learnt to ignore ' + P.ck + '\'s alarms (trust ' + r1.toFixed(2) + ')'); if (r0 < 0.8 && r1 >= 0.8) chronicle('squirrel now heeds ' + P.ck + '\'s alarms at once (trust ' + r1.toFixed(2) + ')'); },
  // its own alarm call: a bark, a flag of the tail, and a signal for whoever is listening
  sigAlarm(about, s = 0.8, hop = 0) { if (this.t - (this.alarmT || -99) < 5) return; this.alarmT = this.t; const q = this.q; q.flick(1.3);
    SIG.emit('alarm', q.x, q.y - 14, q, { about: about || null, s, life: 6, data: { hop } }); socCount('sq.alarmCall.' + (about || 'x')); },
  // the owl: seen at first light (or flying past at dusk) it is a shock; once known, it keeps an eye on it
  owlWatch() { const O = typeof OWL !== 'undefined' ? OWL : null, q = this.q; if (!O || !O.here) { this.owlSeen = null; return; }
    if (this.owlSeen || q.sleeping > 0.5 || (q.inDen && q.peek < 0.4) || !q.visible && !q.inDen) return; const d = dist(O.x, O.y, q.headW[0], q.headW[1]); if (d > 650) return;
    const p = (O.mode === 'fly' ? 0.5 : 0.12) * (1 - d / 700) * (1 + this.e.wary); if (!chance(p)) return;
    this.owlSeen = O.t; this.e.fear = clamp(this.e.fear + 0.5); this.e.surprise = 1; KNOW.note(q, 'danger', O.x, O.y, -1); socCount('sq.sawOwl');
    chronicle('squirrel spots the owl on ' + (O.perch ? O.perch.surf.id : 'the wing') + ' at x=' + Math.round(O.x) + ' (' + Math.round(d) + ' away): barks the alarm');
    if (q.inDen) { this.say('chuk', { n: 3 }); this.sigAlarm('owl', 0.9); this.denHold = Math.max(this.denHold, this.t + 60); this.denHeldBy = 'it saw the owl from the den door'; q.peekT = 0; return; }
    if (!(this.task && this.task.pri >= 9)) this.flee(O.x, O.y, d < 350 ? 0.85 : 0.6, 'owl'); else this.sigAlarm('owl', 0.9); },
  // how lean the times are (0 plenty .. 1 nothing about): what it can find lying about, the feeder and the seed heads, its
  // own stores; the shared ecology's word on it, if there is one
  scarceUpd() { let n = 0; for (const o of OBJS) if ((o.type === 'walnut' || o.type === 'acorn' || o.type === 'kernel' || o.type === 'berry') && !o.held && !o.cached && !o.removed && !o.inJar && !o.bush) n++;
    if (typeof EAST !== 'undefined') { n += EAST.feeder.seeds / 10; for (const s of EAST.sun) n += s.seeds / 24; }
    if (typeof Bush !== 'undefined') for (const a of Bush.anchors) if (a.berry && a.berry.ripe >= 1) n += 0.4; n += this.mem.caches.length * 0.4;
    let sc = clamp(1 - n / 12);
    if (typeof ECO !== 'undefined' && ECO && ECO.on) try { const x = this.q.x, plenty = 0.4 * Math.max(ECO.mast('walnut'), ECO.mast('acorn')) + 0.25 * clamp((ECO.stock('walnut') + ECO.stock('acorn')) / 6) + 0.2 * clamp(ECO.stock('feeder') / 30) + 0.15 * clamp(ECO.stock('sunseed') / 60);
      if (Number.isFinite(plenty)) sc = 0.5 * sc + 0.5 * clamp(1 - plenty * 1.3); } catch (err) { } /* (the trees' mast and the stores the ecology keeps) */
    if (this.scarce < 0.7 && sc >= 0.7) { socCount('sq.leanTimes'); chronicle('squirrel: food is scarce (' + sc.toFixed(2) + '): it grows bolder at the feeder and the jays\' caches'); }
    this.scarce = damp(this.scarce, sc, 1, 1); },
  fedByHand(o) { const H = this.mem.soc.hand; H.fed++; this.mem.handTrust = clamp((this.mem.handTrust || 0) + 0.06, -1, 0.9); const r = REL.add(this.q, 'hand', { like: 0.18, fam: 0.1 }, 'ate the ' + o.type + ' it gave');
    socCount('sq.fedByHand'); chronicle('squirrel eats a ' + o.type + ' from the hand (fed ' + H.fed + 'x; liking ' + r.like.toFixed(2) + ', trust ' + this.mem.handTrust.toFixed(2) + ')'); },
  // what it remembers of the others, from its saved ledger, becomes its feelings toward them again (a little blurred)
  socLoad() { const S = this.mem.soc; if (!S || typeof S !== 'object') return; const H = S.hand || {}, fed = +H.fed || 0, sc = +H.scared || 0;
    if (fed || sc) { const r = REL.get(this.q, 'hand'); r.like = clamp((Math.min(6, fed) * 0.12 - Math.min(6, sc) * 0.03) * 0.7, -0.6, 0.6); r.fam = clamp((fed + sc) * 0.05); }
    for (const k in S.jays) { const J = S.jays[k]; if (!J || typeof J !== 'object') { delete S.jays[k]; continue; } for (const f of ['stole', 'raided', 'mobbed', 'chasedOff', 'src']) if (!Number.isFinite(J[f])) J[f] = 0;
      const r = REL.get(this.q, k); r.like = clamp(-(J.stole + J.raided) * 0.08, -0.6, 0); r.fear = clamp(J.mobbed * 0.04, 0, 0.3); r.fam = 0.3; }
    for (const k in S.calls) if (!Number.isFinite(S.calls[k])) delete S.calls[k]; },
  handScared(fast) { this.mem.soc.hand.scared++; REL.add(this.q, 'hand', { fear: fast ? 0.2 : 0.05, like: fast ? -0.08 : -0.02 }, fast ? 'grabbed at' : 'came too close'); socCount('sq.handScared'); },
});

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
  const stay = () => m.day.bed > 0.05 || W.night > 0.12 || W.rain > 0.4 || m.d.energy < 0.85 || (m.t < nap && m.day.siesta > 0.2) || (m.t < m.denHold && m.d.hunger < 0.85) || (typeof OWL !== 'undefined' && OWL.here && m.owlSeen && dist(OWL.x, OWL.y, SQNAV.den.x, SQNAV.den.y) < 700);
  while (stay()) {
    q.sleeping = 1; q.peekT = 0; yield* m.waitFor(() => !stay() && W.night < 0.3, rnd(20, 50)); q.sleeping = 0;
    if (m.d.hunger > 0.85 && W.night < 0.5 && m.day.bed < 0.5) break;
    if (!stay()) break;
    // by day (sitting out rain, or resting) it looks out now and then; in the dark it sleeps on
    if (W.night < 0.3) { q.peekT = 1; m.lockGaze({ x: q.x + rnd(-300, 300), y: q.y + rnd(-50, 200) }, 2, 1); yield* m.wait(rnd(2, 5)); q.peekT = 0; }
  }
  if (nap) m.napToday = false; // (one nap a day)
  if (m.denHeldBy) { socCount('sq.denHeld'); chronicle('squirrel comes out late (dayT ' + W.dayT.toFixed(3) + '): ' + m.denHeldBy); m.denHeldBy = null; }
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
  if (m.d.hunger > 0.4 + 0.2 * seasonK('hoard') || m.d.hoard < 0.3) { yield* m.settleToEat(); yield* m.gnawHeld(); }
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
SQBEH({ name: 'retrieve', busy: true, score: m => { if (!m.mem.caches.length || m.d.hunger < 0.38 - 0.15 * seasonK('cold') || W.night > 0.6 || m.e.fear > 0.4) return null;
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
  const suspect = mind && mind.dugNear && mind.dugNear(c.x), seer = c.seen && c.seen[0];
  KNOW.note(m.q, 'theft', c.x, groundAt(c.x), -0.7);
  if (suspect || seer) { const f = suspect && typeof memberOf === 'function' && memberOf(bird), k = f ? jayKey(f) : seer; m.jayDid('raided', { like: -0.15 }, 'its cache was gone', k); socCount('sq.blames'); if (typeof Thoughts !== 'undefined') Thoughts.moment(m, 'jay', 'cache empty, blames ' + k); chronicle('squirrel finds its cache at x=' + Math.round(c.x) + ' empty and blames ' + k + (f ? ' (seen digging there)' : ' (it watched the burial)'));
  }
  if (suspect) { m.rel.robbed++; m.rel.val = clamp(m.rel.val - 0.1, -1, 1); m.e.anger = clamp(m.e.anger + 0.4); m.lockGaze('bird', 2, 2); m.say('chatter', { dur: 1.2 }); m.q.flick(1.2); if (DEBUG) m.note('the bird stole its cache'); }
  else yield* m.doG(SG.alert(1));
} });
SQBEH({ name: 'pilfer', busy: true, lock: 4, score: m => {
  if (!m.mem.birdCaches.length || W.night > 0.6 || m.e.fear > 0.35) return null; const c = m.mem.birdCaches[m.mem.birdCaches.length - 1];
  const watched = m.bird.seen && m.bird.d < 300; return { s: (0.3 + m.d.hunger * 0.35 + m.d.hoard * 0.15) * (watched ? 0.3 + m.scarce * 0.4 : 1) * (0.6 + m.P.bold * 0.5) * m.sideK(c.x), arg: c };
}, run: function* (m, c) {
  if (m.bird.seen && m.bird.d < 300) { yield* m.doG(SG.alert(1)); if (m.bird.d < 220 - m.scarce * 120) return; }
  const f = yield* m.search(c.x, 2); { const ci = m.mem.birdCaches.indexOf(c); if (ci >= 0) m.mem.birdCaches.splice(ci, 1); }
  if (!f) { if (c.by) { const J = m.jr(c.by); J.src = clamp(J.src - 0.06); } return; } /* (nothing there: perhaps that jay only pretended) */
  if (c.by) { const J = m.jr(c.by); J.src = clamp(J.src + 0.22 * (1 - J.src)); KNOW.note(m.q, 'food', c.x, groundAt(c.x), 0.6); socCount('sq.pilferWatched'); chronicle('squirrel digs up the ' + f.type + ' it watched ' + c.by + ' bury at x=' + Math.round(c.x) + ' (' + c.by + ' as a food source ' + J.src.toFixed(2) + ')'); }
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
  const J = m.jrel(), jr = m.jr(), thief = Math.min(3, jr.stole + jr.raided);
  const s = (nearDen ? 0.45 : 0) + (onMyTree ? 0.25 : 0) + (atMyCache ? 0.45 + thief * 0.1 : 0) + m.e.anger * 0.6 + (play ? m.d.play * m.P.play * 0.5 : 0) + (thief && m.bird.d < 200 ? thief * 0.06 : 0);
  return s > 0.15 ? { s: s * (0.4 + m.P.terr * 0.4 + m.P.bold * 0.4) * (1 - m.e.fear) * (1 - J.fear * 0.7), arg: play && !nearDen && !atMyCache && J.like > -0.2 ? 'play' : 'drive' } : null;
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
  else { m.e.anger = clamp(m.e.anger - 0.4); yield* m.doG(SG.alert(1)); m.say('chuk', { n: 2 }); q.flick(1); if (m.bird.d > 140 || bird.mode === 'fly') m.jayDid('chasedOff', { fear: -0.06 }); } /* (it saw that one off: a little less in awe of it) */
} });
SQBEH({ name: 'scold', score: m => m.bird.seen && m.e.anger > 0.3 && m.bird.d < 400 ? { s: m.e.anger * 0.8 } : null, run: function* (m) {
  const q = m.q; m.lockGaze('bird', 3, 2); yield* m.face(bird.cx); SIG.emit('scold', q.x, q.y - 14, q, { about: 'jay', s: 0.6, data: { at: bird } });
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
  q.drinkHD = 0.6; yield* m.doG(SG.drink(rnd(2, 3.5), W.waterY + 1)); if (pondIce() < 0.5) Water.ripple(Math.max(W.wx0 + 3, q.mouthW[0]), 0.3); /* (on ice it licks at the frozen edge) */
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
// ---- the squirrel's social behaviours (see 'the squirrel among the others') ----
// a nut a jay watched it bury: once that jay has gone, back to dig it up and hide it again somewhere else
SQBEH({ name: 'recache', busy: true, lock: 5, score: m => {
  if (W.night > 0.5 || m.e.fear > 0.3 || m.d.hunger > 0.7 || (m.recacheT && m.t - m.recacheT < 40)) return null;
  const c = m.mem.caches.find(c => c.seen && c.seen.length && m.sideOf(c.x) === m.side); if (!c) return null;
  const W0 = m.watchers(520); if (W0.some(w => c.seen.includes(w.key))) return null; // (not while one of them is still looking)
  return { s: (0.22 + m.d.hoard * 0.2 + Math.min(1, c.risk || 0.3) * 0.25) * (0.6 + m.P.curious * 0.5) * m.sideK(c.x), arg: c };
}, run: function* (m, c) {
  m.recacheT = m.t; const who = c.seen.join(', ');
  const f = yield* m.search(c.x, 2); { const ci = m.mem.caches.indexOf(c); if (ci >= 0) m.mem.caches.splice(ci, 1); }
  if (!f) { m.mem.counts.lost++; m.jayDid('raided', { like: -0.15 }, 'took the nut it watched it bury', c.seen[0]); socCount('sq.recacheGone'); chronicle('squirrel goes back for the nut ' + who + ' saw it bury: already gone. Blames ' + c.seen[0]); return; }
  m.mem.soc.recached++; socCount('sq.recache'); chronicle('squirrel digs up the ' + f.type + ' ' + who + ' saw it bury at x=' + Math.round(c.x) + ', and hides it again elsewhere');
  if (f.cacheOwner === 'bird') return; yield* m.cacheHeld();
} });
// tag along behind a jay busy with food (carrying a nut, cracking one, burying one): it learns which jay is worth following
SQBEH({ name: 'followJay', busy: true, lock: 5, score: m => {
  if (W.night > 0.5 || m.e.fear > 0.3 || typeof FLOCK === 'undefined' || (m.followT && m.t - m.followT < 90)) return null; let best = null, bs = 0;
  const hf = m.heardFood && m.t - m.heardFood.t < 10 ? m.heardFood : null;
  for (const f of FLOCK) { if (!f.m || f.role === 'leaver' || (f.m.task && f.m.task.name === 'sleep')) continue; const b = f.b, d = dist(b.cx, b.cy, m.q.x, m.q.y); if (d > 650 || d < 90) continue;
    const tn = f.m.task ? f.m.task.name : '', food = (b.held && (b.held.def.edible || b.held.type === 'walnut' || b.held.type === 'acorn') ? 0.3 : 0) + (/^(cache|crackNut|acorns|feeder|retrieve)$/.test(tn) ? 0.2 : 0) + (hf && hf.ck === jayKey(f) ? 0.25 : 0);
    if (!food) continue; const J = m.jr(jayKey(f)), R = REL.get(m.q, jayKey(f));
    const s = (0.06 + food * 0.3 + J.src * 0.45 + m.d.hunger * 0.12 + m.scarce * 0.1) * (0.5 + m.P.curious * 0.5) * (1 - R.fear * 0.8) * (1 - m.e.fear) * m.sideK(b.cx); if (s > bs) { bs = s; best = f; } }
  return best && bs > 0.08 ? { s: bs, arg: best } : null;
}, run: function* (m, f) {
  const q = m.q, b = f.b, key = jayKey(f), J = m.jr(key); m.followT = m.t; socCount('sq.followJay'); if (J.src > 0.3) chronicle('squirrel follows ' + key + ' (a good source of food before: ' + J.src.toFixed(2) + ')');
  const jh = { get x() { return b.hx; }, get y() { return b.hy; } }; const end = m.t + rnd(12, 22);
  while (m.t < end && FLOCK.includes(f) && m.e.fear < 0.4) {
    const d = dist(b.cx, b.cy, q.x, q.y); m.lockGaze(jh, 1.2, 2);
    if (d > 240 && b.grounded) { const x = sqClampX(b.x + sign(q.x - b.x || 1) * rnd(130, 190), 10); if (sqStandable(x, GROUND) && !(yield* m.goTo({ k: 's', s: GROUND, x }))) break; } /* keep within sight, not too close */
    else { yield* m.face(b.cx); yield* m.doG(chance(0.6) ? SG.alert(rnd(0.8, 1.6)) : SG.sit(rnd(0.8, 1.5))); }
    if (!b.held && !(f.m.task && /^(cache|crackNut|acorns|feeder|retrieve|eat)$/.test(f.m.task.name)) && chance(0.3)) break; // (nothing more to see)
    yield* m.wait(0.15); /* (and never round again without a moment passing) */
  }
} });
// a hand that has fed it before, holding something out: it comes and sits up a little way off, and waits
SQBEH({ name: 'handWait', lock: 6, score: m => {
  const H = typeof Hand !== 'undefined' ? Hand : null, o = H && H.holding; if (!H || !H.present || H.vis < 0.5 || !o || !(o.def.edible || o.type === 'walnut' || o.type === 'acorn') || W.night > 0.5 || m.e.fear > 0.3) return null;
  const tr = m.mem.handTrust || 0, R = REL.get(m.q, 'hand'); if (tr < 0.2 || R.like < 0.1 || !m.hand || m.hand.d > 700 || H.speed > 60) return null;
  return { s: (0.2 + m.d.hunger * 0.6) * (0.4 + tr + R.like) * (1 - R.fear) * (m.history.slice(-2).includes('handWait') ? 0.5 : 1) };
}, run: function* (m) {
  const q = m.q, H = Hand; socCount('sq.handWait'); chronicle('squirrel comes to wait under the hand (fed ' + m.mem.soc.hand.fed + 'x, trust ' + (m.mem.handTrust || 0).toFixed(2) + ')');
  const tol = lerp(230, 60, clamp(m.mem.handTrust || 0)) * (1.2 - m.P.bold * 0.4), x = sqClampX(H.x + sign(q.x - H.x || 1) * Math.max(50, tol * 0.75), 10);
  if (!sqStandable(x, GROUND) || !(yield* m.goTo({ k: 's', s: GROUND, x }))) return;
  const end = m.t + rnd(10, 18); const hh = { get x() { return H.x; }, get y() { return H.y; } };
  while (m.t < end && H.present && m.e.fear < 0.35) { m.lockGaze(hh, 1, 2); yield* m.face(H.x); yield* m.doG(SG.alert(rnd(0.8, 1.6)));
    const o = OBJS.find(o => o.droppedBy === 'hand' && !o.held && !o.removed && !o.cached && (o.def.edible || o.type === 'walnut' || o.type === 'acorn') && W.t - (o.dropT || -99) < 8 && dist(o.x, o.y, q.x, q.y) < 260 && m.objSurf(o));
    if (o) { if (yield* m.fetch(o)) { if (o.type === 'walnut') { yield* m.settleToEat(); yield* m.gnawHeld(); } else if (o.def.edible) yield* m.eatHeld(); else yield* m.cacheHeld(); } return; }
    if (!H.holding) break; }
} });
// the owl, found by day: from a safe height it chatters and flags its tail at it, as the small birds scold it
SQBEH({ name: 'scoldOwl', lock: 6, score: m => {
  const O = typeof OWL !== 'undefined' ? OWL : null; if (!O || !O.here || O.mode !== 'perch' || !m.owlSeen || W.night > 0.6 || m.e.fear > 0.5 || (m.scoldOwlT && m.t - m.scoldOwlT < 45)) return null;
  const d = dist(O.x, O.y, m.q.x, m.q.y); if (d > 700) return null;
  return { s: 0.25 + m.P.bold * 0.3 + m.e.anger * 0.3 + (SIG.near(O.x, O.y, 400, ['scold'], 4).length ? 0.2 : 0) };
}, run: function* (m) {
  const q = m.q, O = OWL; m.scoldOwlT = m.t; socCount('sq.scoldOwl'); chronicle('squirrel scolds the owl from a safe height' + (SIG.near(O.x, O.y, 400, ['scold'], 4).length ? ', joining the others' : ''));
  const p = m.pickSpot('perch', p => -Math.abs(dist(p.x, m.locY(p), O.x, O.y) - 200) * 1.5 + rnd(0, 60)); if (p) yield* m.goTo(p);
  else yield* m.goTo({ k: 't', y: clamp(O.y + rnd(40, 120), SQNAV.top + 20, SQNAV.base - 60) });
  const end = m.t + rnd(6, 12), oh = typeof owlHead === 'function' ? owlHead() : { x: O.x, y: O.y - 30 };
  while (m.t < end && O.here && O.taskName !== 'leave' && m.e.fear < 0.7) {
    m.lockGaze(oh, 1.5, 3); yield* m.face(O.x); m.say(chance(0.6) ? 'chatter' : 'chuk', { dur: rnd(0.6, 1.2), n: 3 }); q.flick(1.3);
    SIG.emit('scold', q.x, q.y - 14, q, { about: 'owl', s: 0.7, life: 6 }); if (dist(O.x, O.y, q.x, q.y) < 320) { O.mobbed += 0.5; O.look = { x: q.x, y: q.y - 10 }; O.lookUntil = O.t + 1.2; }
    if (chance(0.4)) yield* m.doG(SG.stomp()); yield* m.wait(rnd(0.6, 1.3)); }
  m.e.anger = Math.max(0, m.e.anger - 0.3);
} });
