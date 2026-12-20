// ---------- the mind: drives, emotions, perception, attention, memory, decision ----------
const PLACES = { // named places the bird knows about
  roost: () => ({ x: 712, surf: SURFMAP.branch1 || TREE.perches[1] }),
};
// the day's rhythm: feeding is busiest after dawn and again in the late afternoon, with a lull through the middle of the
// day when they sit about, preen and sun themselves (1 = an ordinary hour)
const FEED_TASKS = new Set(['eat', 'berries', 'forage', 'cache', 'retrieve', 'crackNut', 'hunt', 'acorns', 'sunflower', 'feeder', 'explore', 'patrol']);
const REST_TASKS = new Set(['idle', 'preen', 'sunbathe']);
const bump = (t, c, w) => Math.exp(-(((t - c) / w) ** 2));
function dayActivity() { const t = W.dayT; return 1 + 0.35 * bump(t, 0.3, 0.06) - 0.28 * bump(t, 0.52, 0.07) + 0.15 * bump(t, 0.7, 0.05); }
function defaultMemory() {
  const r = Math.random;
  return {
    v: 3, created: Date.now(), lastSeen: Date.now(), sessions: 0, timeTogether: 0,
    pers: { bold: 0.35 + r() * 0.35, curious: 0.6 + r() * 0.35, play: 0.45 + r() * 0.45, social: 0.4 + r() * 0.4, vocal: 0.5 + r() * 0.4, fussy: r() * 0.6, favFood: pick(['berry', 'nut', 'worm']) },
    voice: { p: 0.92 + r() * 0.16, r: 0.3 + r() * 0.5, f: 0.92 + r() * 0.16 },
    trust: 0, fam: 0, skills: { nut: 0, jar: 0, tin: 0, catch: 0.2 },
    know: {}, assoc: { snap: 0, tin: 0, handFood: 0, handNear: 0 },
    caches: [], prefs: { head: 0.6, neck: 0.4, back: 0.1, breast: -0.1, wing: -0.4, tail: -0.6 },
    counts: { fed: 0, poked: 0, petted: 0, gifts: 0, stolen: 0, thrownAt: 0, nutsCracked: 0, jarSolved: 0, tinOpened: 0 },
    anvil: null, objects: null, bird: null, heard: {}, fav: null, hints: {}, sqCaches: [],
    sqRel: { fam: 0, val: 0, robbed: 0, raided: 0, chasedBy: 0, teased: 0, stole: 0, fakes: 0 },
    soc: socDefault(), // its social life: what it thinks of the others, whose calls it believes, what it has seen (15_social.js)
  };
}
class Mind {
  constructor(b, mem) {
    this.b = b; this.mem = mem; this.P = mem.pers; this.t = 0;
    this.d = { hunger: 0.35, thirst: 0.25, energy: 0.9, dirt: 0.3, play: 0.4, social: 0.35, explore: 0.5 };
    this.e = { fear: 0, anger: 0, joy: 0.2, curious: 0.4, frustr: 0, surprise: 0, content: 0.3, wary: 0.3 };
    this.task = null; this.decideT = 0.5; this.lastTaskEnd = 0; this.history = [];
    this.att = { o: null, kind: null, x: 0, y: 0, s: 0, t: 0 }; this.gazeLock = null; this.scanT = 0; this.scanPt = null;
    this.hand = { near: 0, d: 999, appr: 0, seenT: -99, absentT: 0, stillT: 0, prevPresent: false, lastFoodT: -99, lastBadT: -99, lastGoodT: -99, cueT: {} };
    this.heardQ = []; this.vocalT = rnd(4, 9); this.subsongT = rnd(20, 40); this.lastStartle = -99; this.expect = 0;
    this.objMem = new Map(); // per-object instance memory {seen, fam, lastX, lastY}
    this.notes = []; // debug
    this.greeted = false; this.sessionStart = 0;
  }
  // ---------- knowledge ----------
  know(type) { const k = this.mem.know; return k[type] || (k[type] = { fam: 0, val: 0, edible: null, displace: null, rolls: null, rings: null, tries: 0 }); }
  pruneObjMem() { const ids = new Set(OBJS.map(o => o.id)); for (const k of this.objMem.keys()) if (!ids.has(k)) this.objMem.delete(k); const fm = this.failMemo; if (fm) for (const k in fm) if (this.t - fm[k] > 120) delete fm[k]; }
  inst(o) { let m = this.objMem.get(o.id); if (!m) { m = { seen: 0, fam: 0, lastX: o.x, lastY: o.y, firstT: this.t }; this.objMem.set(o.id, m); } return m; }
  novelty(o) { const k = this.know(o.type), m = this.inst(o); return clamp(1 - Math.max(k.fam, m.fam)); }
  likes(o) { // learnt & innate preference for an object
    const k = this.know(o.type); let v = k.val;
    if (o.def.shiny) v += 0.3 * o.def.shiny; if (o.def.blue) v += 0.25; if (o.type === 'bell') v += 0.15; if (o.def.junk) v -= 0.4;
    if (o.def.edible) v += 0.3 + (this.P.favFood === o.def.taste ? 0.3 : 0) + (this.P.favFood === 'nut' && o.type === 'kernel' ? 0.3 : 0);
    return v;
  }
  learnObj(o, key, val) { const k = this.know(o.type); k[key] = val; k.fam = Math.min(1, k.fam + 0.15); }
  // ---------- events from the world ----------
  hearSound(kind, x, y, s, o) {
    const b = this.b; const d = dist(x, y, b.cx, b.cy);
    if (d > 900) return;
    this.heardQ.push({ kind, x, y, s, o, d, t: this.t });
    if (kind === 'bell') b.voice.hear('bell', 1); if (kind === 'crack') b.voice.hear('crack', 0.5); if (kind === 'plunk') b.voice.hear('plunk', 0.4);
    if (kind === 'snap') b.voice.hear('snap', 1); if (kind === 'splash') b.voice.hear('splash', 0.5); if (kind === 'tin') b.voice.hear('tin', 0.7);
  }
  hearDistant(sp) { this.heardQ.push({ kind: 'distant', sp, x: this.b.cx + sp.side * 1500, y: 600, s: 0.4, d: 1500, t: this.t }); this.b.voice.hear(sp.kind === 'peck' ? 'crack' : sp.kind === 'warbler' ? 'thrush' : sp.kind, 0.6); }
  // ---------- drives ----------
  updateDrives(dt) {
    const d = this.d, sleeping = this.task && this.task.name === 'sleep' && this.b.sleeping > 0.5;
    d.hunger = clamp(d.hunger + dt / 420 * (sleeping ? 0.2 : 1));
    d.thirst = clamp(d.thirst + dt / 800 * (sleeping ? 0.2 : 1) * (W.sunUp ? 1.3 : 0.8));
    d.energy = clamp(d.energy + (sleeping ? dt / 120 : -dt / 2600 * (this.b.mode === 'fly' ? 4 : 1)));
    d.dirt = clamp(d.dirt + dt / 1300);
    d.play = clamp(d.play + dt / 260 * (1 - d.hunger * 0.7) * (1 - this.e.fear));
    d.social = clamp(d.social + dt / 380 * (0.3 + this.mem.trust * 0.7));
    d.explore = clamp(d.explore + dt / 240);
  }
  // ---------- perception ----------
  perceive(dt) {
    const b = this.b, H = Hand, h = this.hand;
    const [hx, hy] = b.headPos;
    if (H.present) {
      const d = dist(H.x, H.y, hx, hy); h.d = d;
      const appr = (H.vx * (hx - H.x) + H.vy * (hy - H.y)) / Math.max(d, 1); h.appr = damp(h.appr, appr, 10, dt);
      h.near = clamp(1 - d / 400); h.seenT = this.t; h.absentT = 0;
      if (H.speed < 25) h.stillT += dt; else h.stillT = 0;
      if (!h.prevPresent) this.onHandAppear();
    } else { h.absentT += dt; h.d = 999; h.near = 0; h.appr = 0; h.stillT = 0; }
    h.prevPresent = H.present;
    // object familiarisation (just by looking)
    for (const o of OBJS) {
      if (o.cached && !o.held) continue;
      const m = this.inst(o); const d = dist(o.x, o.y, hx, hy);
      if (d < 260) { m.seen += dt; m.fam = Math.min(1, m.fam + dt * (this.att.o === o ? 0.03 : 0.006)); const k = this.know(o.type); k.fam = Math.min(1, k.fam + dt * 0.0015); }
      if (dist(o.x, o.y, m.lastX, m.lastY) > 30 && !o.held) { m.moved = this.t; m.lastX = o.x; m.lastY = o.y; }
    }
    // sounds
    for (const s of this.heardQ) this.onSound(s);
    this.heardQ.length = 0;
  }
  onHandAppear() {
    const h = this.hand, gap = this.t - h.seenT;
    this.cue('handAppear');
    if (gap > 25 || !this.greeted) {
      this.greeted = true;
      // greeting depends on relationship
      const tr = this.mem.trust;
      this.later(rnd(0.4, 1.2), () => {
        if (!Hand.present || this.e.fear > 0.5 || (this.task && this.task.name === 'sleep')) return;
        this.lockGaze('hand', 1.5);
        if (tr > 0.45) { this.say('greet', { val: 0.7, aro: 0.6 }); this.e.joy = Math.min(1, this.e.joy + 0.3); this.b.sp.crest.kick(6); }
        else if (tr > 0.1) this.say('contact', { val: 0.3, aro: 0.4 }, { n: 1 });
        else if (chance(0.5)) this.say('query', { val: 0, aro: 0.5 });
      });
    }
  }
  onSound(s) {
    const b = this.b;
    if (s.kind === 'distant') {
      if (this.task && this.task.name === 'sleep') return;
      if (chance(0.5)) this.lockGaze({ x: s.x, y: s.y }, rnd(0.8, 1.6), 1);
      if (chance(0.18 * this.P.vocal) && !b.voice.busy && this.e.fear < 0.3) this.later(rnd(0.6, 1.5), () => this.say(chance(0.6) ? 'contact' : 'mimic', { val: 0.2, aro: 0.4 }, { token: s.sp.kind === 'dove' ? 'dove' : s.sp.kind === 'tit' ? 'tit' : undefined, vol: 0.8 }));
      return;
    }
    const near = s.d < 300;
    if (s.kind === 'crack' && s.o && s.o.droppedBy === 'hand' && s.d < 650 && !(this.task && this.task.name === 'sleep')) {
      // watched the hand crack a nut: learn where and how
      const sk = this.mem.skills; if (s.o.crackedOn === 'stone') this.mem.anvil = { x: s.x, h: Math.max(110, (s.o.dropY ? groundAt(s.x) - s.o.dropY : 140)) };
      sk.nut = Math.min(1, sk.nut + 0.15); this.e.surprise = 0.8; this.lockGaze({ x: s.x, y: s.y }, 2, 3); if (DEBUG) this.note('learned nut-dropping by watching');
      if (s.o.kernel) this.later(0.8, () => { if (this.d.hunger > 0.1 && s.o.kernel && !s.o.kernel.removed && !s.o.kernel.held && !(this.task && this.task.pri >= 2)) { this.startTask('eat', BEHAVIORS.find(B => B.name === 'eat').run(this, s.o.kernel), 2); } });
    }
    if (s.kind === 'snap') { this.cue('snap'); this.lockGaze('hand', 1.2, 2); if (this.task && this.task.name === 'sleep') this.wake(0.3); }
    if (s.kind === 'tin') { this.cue('tin'); this.lockGaze({ x: s.x, y: s.y }, 1.5, 2); }
    if ((s.kind === 'crack' || s.kind === 'impact' || s.kind === 'plunk' || s.kind === 'bell' || s.kind === 'splash') && s.o && s.o.droppedBy !== 'bird') {
      const k = s.kind === 'bell' ? this.know('bell') : null;
      const startle = near ? s.s * (1 - (k ? k.fam : 0.5)) * (1 - this.P.bold) * 1.5 : 0;
      if (startle > 0.35) this.flinch(startle, s.x, s.y);
      else if (s.d < 600) this.lockGaze({ x: s.x, y: s.y }, rnd(0.6, 1.4), 1);
      if (this.task && this.task.name === 'sleep' && s.d < 250 && s.s > 0.4) this.wake(0.5);
    }
  }
  // ---------- learning: cue → outcome associations ----------
  cue(name) { this.hand.cueT[name] = this.t; }
  outcome(kind, v) { // kind 'food' (v=1) from the hand; updates any recent cues
    for (const [c, t] of Object.entries(this.hand.cueT)) { if (this.t - t < 12) { const a = this.mem.assoc[c] || 0; this.mem.assoc[c] = a + 0.3 * (v - a); } }
  }
  extinguish(dt) { // cues not followed by food slowly lose meaning
    for (const [c, t] of Object.entries(this.hand.cueT)) if (this.t - t > 12 && this.t - t < 12 + dt * 1.5) { const a = this.mem.assoc[c] || 0; this.mem.assoc[c] = a + 0.08 * (0 - a); }
  }
  expectFood() { let e = 0; for (const [c, t] of Object.entries(this.hand.cueT)) if (this.t - t < 10) e = Math.max(e, (this.mem.assoc[c] || 0) * (1 - (this.t - t) / 10)); if (Hand.present && Hand.holding && Hand.holding.def.edible) e = Math.max(e, 0.5 + 0.5 * (this.know(Hand.holding.type).edible ? 1 : 0)); return e; }
  // ---------- relationship ----------
  trustDelta(v, why) {
    const m = this.mem; let k = v > 0 ? (1 - m.trust) : (1 + m.trust);
    // a burst of bad moments counts less than a pattern of them
    const rn = this.recentNeg || 0; if (v < 0) { k /= (1 + rn * 3); this.recentNeg = rn - v; }
    m.trust = clamp(m.trust + v * k, -1, 1); m.fam = clamp(m.fam + Math.abs(v) * 0.5);
    if (v > 0) this.hand.lastGoodT = this.t; else this.hand.lastBadT = this.t;
    if (DEBUG && Math.abs(v) >= 0.005) this.note(`trust ${v > 0 ? '+' : ''}${v.toFixed(2)} ${why} → ${m.trust.toFixed(2)}`);
  }
  tolerance() { // how close the hand may come before discomfort
    const tr = this.mem.trust, bold = this.P.bold;
    return clamp(lerp(240, 30, clamp((tr + 0.1) * 1.15)) * (1.25 - bold * 0.6) * (1 + this.e.fear * 0.8 + this.e.wary * 0.4), 0, 320);
  }
  // ---------- reflexes ----------
  reflexes(dt) {
    const b = this.b, h = this.hand, H = Hand;
    if (!H.present) return;
    if (this.task && this.task.name === 'flee') return;
    const tol = this.tolerance(); const d = h.d;
    const speed = H.speed, appr = h.appr;
    const perched = b.surf && b.surf.kind === 'hand';
    // threat from a fast or looming hand
    let threat = 0;
    if (d < tol * 1.5 + 80) {
      const fast = clamp((speed - 140 - this.mem.trust * 260) / 500) + clamp((appr - 90 - this.mem.trust * 160) / 400) * 1.2;
      const close = clamp(1 - d / (tol + 30));
      threat = Math.max(fast * (0.4 + close), close * (d < tol * 0.6 ? 0.8 : 0.35) * (appr > 20 ? 1 : 0.45));
      if (perched) threat = clamp((H.acc - 2400 - this.mem.trust * 3000) / 4000);
    }
    if (this.task && this.task.name === 'sleep' && b.sleeping > 0.5) threat *= d < 90 ? 0.8 : 0.1;
    this.threat = threat;
    if (threat > 0.62 && this.t - this.lastStartle > 0.8) {
      this.lastStartle = this.t; this.e.fear = clamp(this.e.fear + threat * 0.7); this.e.surprise = 1;
      if (H.vis > 0.9) this.trustDelta(-0.02 * threat, 'looming hand'); // the first flinch as it appears costs nothing
      if (threat > 0.8 || d < tol * 0.5 || perched) this.flee(H.x, H.y, threat, 'hand');
      else this.flinch(threat, H.x, H.y);
    } else if (threat > 0.35) { this.e.wary = clamp(this.e.wary + dt * 0.8); this.e.fear = clamp(this.e.fear + dt * 0.25 * threat); }
    // habituation: a hand that stays still and keeps its distance slowly becomes part of the scenery
    else if (threat < 0.15 && speed < 45 && d > tol * 0.7 && d < tol * 2.5 + 200 && this.mem.trust < 0.3 && this.t - (h.lastBadT || -99) > 20) this.mem.trust = Math.min(0.3, this.mem.trust + dt * (this.mem.trust < 0 ? 0.004 : 0.0015));
  }
  flinch(s, x, y) {
    const b = this.b; this.e.surprise = 1; this.e.fear = clamp(this.e.fear + s * 0.3); this.lockGaze({ x, y }, 1.4, 3);
    b.sp.crouch.kick(-6); b.sp.crest.kick(12); b.sp.fluff.kick(-3); b.sp.tailA.kick(-6); b.sp.out.kick(5); b.sp.yaw.reset(0);
    if (chance(0.5 + s * 0.4)) this.say('squawk', { val: -0.5, aro: 0.9 }, { vol: 0.6 + s * 0.4 });
    if (b.grounded && !b.action && s > 0.4 && chance(0.6)) { // step back
      const dir = sign(b.x - x) || -b.F; const nx = b.x + dir * rnd(14, 26);
      if (b.surf && b.surf.top(nx) !== null && !b.surf.dynamic) b.action = new Hop(nx, b.surf, { small: true });
    }
  }
  flee(x, y, s, about) {
    this.fleeAbout = about || (Hand.present && dist(Hand.x, Hand.y, x, y) < 120 ? 'hand' : null);
    this.startTask('flee', this.runFlee(x, y, s), 9);
  }
  *runFlee(x, y, s) {
    const b = this.b, about = this.fleeAbout; this.fleeAbout = null;
    // a real fright (not one taken on another's word) is a lesson for anyone watching, and a call about what it was
    if (about && about !== 'alarm' && this.socShow) { this.socShow('fled', b.cx, b.cy, { about }); KNOW.note(this, 'danger', b.x, b.y, 0.5 * s, 'self'); REL.add(this, about, { fear: 0.08 * s }); }
    if (s > 0.85 && about && about !== 'alarm' && this.alarmCall) this.alarmCall(about, { tx: x, ty: y, n: rndi(2, 3) });
    else this.say(s > 0.85 ? 'alarm' : 'squawk', { val: -0.8, aro: 1 }, { n: rndi(2, 3) });
    if (b.held && chance(0.7)) b.drop(0, -40);
    const spot = this.safePerch(x, y);
    yield* this.goTo(spot.x, spot.surf, { quick: true, speed: 420 });
    this.lockGaze('hand', 3, 3);
    this.e.wary = clamp(this.e.wary + 0.4);
    yield* this.wait(rnd(2, 4));
    if (Hand.present && chance(0.5)) this.say(this.e.anger > 0.3 ? 'rattle' : 'kraa', { val: -0.4, aro: 0.6 });
    yield* this.wait(rnd(1, 3));
  }
  safePerch(fx, fy) { // far from (fx,fy), high up
    let best = null, bs = -1e9;
    for (const s of SURF) {
      if (s.kind === 'hand' || s.id === 'tin' || s.id === 'jar') continue;
      for (let i = 0; i < 3; i++) {
        const x = lerp(s.x0 + 4, s.x1 - 4, (i + 0.5) / 3), y = s.top(x); if (y === null) continue;
        const d = dist(x, y, fx, fy); const hgt = (1100 - y);
        const sc = Math.min(d, 600) + hgt * 0.35 - Math.abs(x - this.b.x) * 0.25 + rnd(0, 80);
        if (sc > bs) { bs = sc; best = { x, surf: s }; }
      }
    }
    return best || { x: 700, surf: TREE.perches[0] };
  }
  wake(s) { const b = this.b; b.sleeping = 0; this.e.surprise = s; if (this.task && this.task.name === 'sleep') this.abortTask(); this.say('purr', { val: -0.1, aro: 0.3 });
    if (typeof OWL !== 'undefined' && OWL.here && dist(OWL.x, OWL.y - 20, b.cx, b.cy) < 160 && this.t - (this.owlWokeT || -99) > 30) { // woken by the owl beside it: that is not forgotten soon
      this.owlWokeT = this.t; REL.add(this, 'owl', { fam: 0.1, fear: 0.3, like: -0.1 }, 'woke me in the night'); KNOW.note(this, 'danger', OWL.x, OWL.y, 0.9, 'self');
      chronicle(this.relId + ' woken by the owl at x=' + Math.round(OWL.x) + ' → fear of owl ' + REL.get(this, 'owl').fear.toFixed(2) + ', remembers the place'); }
  }
  // ---------- emotions → body ----------
  updateEmotion(dt) {
    const e = this.e, d = this.d, tr = this.mem.trust;
    e.fear = Math.max(0, e.fear - dt * (0.06 + 0.07 * this.P.bold + (Hand.present ? 0 : 0.05)));
    e.anger = Math.max(0, e.anger - dt * 0.06); e.surprise = Math.max(0, e.surprise - dt * 1.5);
    e.frustr = Math.max(0, e.frustr - dt * 0.02); e.joy = Math.max(0, e.joy - dt * 0.03);
    e.wary = clamp(e.wary + dt * ((Hand.present && this.hand.d < this.tolerance() * 1.6 ? 0.03 : -0.02) - (tr > 0.5 ? 0.02 : 0)));
    const satiated = 1 - d.hunger; e.content = damp(e.content, clamp(0.3 * satiated + 0.3 * (1 - e.fear) + 0.2 * (1 - d.dirt) + 0.2 * e.joy - e.anger * 0.5 - e.frustr * 0.3), 0.2, dt);
    let cur = 0; const a = this.att; if (a.o && a.kind === 'obj') cur = this.novelty(a.o) * this.P.curious; e.curious = damp(e.curious, clamp(cur + d.explore * 0.3), 1.5, dt);
  }
  mapMood() {
    const e = this.e, d = this.d, m = this.b.mood;
    m.fear = e.fear; m.anger = e.anger; m.curious = e.curious; m.content = e.content;
    m.aro = clamp(0.2 + Math.max(e.fear, e.anger, e.joy * 0.8, e.surprise, e.curious * 0.5) * 0.8);
    m.val = clamp(e.joy + e.content * 0.5 - e.fear - e.anger * 0.6 - e.frustr * 0.4, -1, 1);
    m.alert = clamp(0.2 + e.fear * 0.8 + e.surprise * 0.6 + e.wary * 0.4 + (Hand.present ? this.hand.near * 0.3 : 0) - e.content * 0.2);
    m.sleepy = clamp((1 - d.energy) * 1.2 - 0.2 + W.night * 0.4) * (1 - e.fear);
    m.cold = clamp(W.night * 0.5 + W.rain * 0.6 + this.b.wet * 0.5);
  }
  // ---------- attention & gaze ----------
  lockGaze(target, dur, pri = 1) { if (this.gazeLock && this.gazeLock.pri > pri && this.gazeLock.until > this.t) return; this.gazeLock = { target, until: this.t + dur, pri }; }
  resolve(tg) {
    if (!tg) return null; if (tg === 'hand') return Hand.present ? [Hand.x, Hand.y - 6] : null;
    if (tg === 'viewer') return null; if (tg === 'sq') return typeof SQ !== 'undefined' && SQ && SQ.visible ? [SQ.headW[0], SQ.headW[1]] : null; if (tg instanceof Obj) return tg.removed ? null : [tg.x, tg.y];
    if (tg.x !== undefined) return !Number.isFinite(tg.x) ? null : Number.isFinite(tg.y) ? [tg.x, tg.y] : [tg.x, groundAt(tg.x) - 10]; return null; // (a remembered spot may have no height: a cache's place on the ground)
  }
  attention(dt) {
    const b = this.b, a = this.att;
    // salience of candidates
    let best = null, bs = 0; const [hx, hy] = b.headPos;
    if (Hand.present) { const s = (0.25 + clamp(Hand.speed / 300) * 0.6 + this.hand.near * 0.5) * (1 + this.e.wary + (Hand.holding ? 0.4 : 0)) ; if (s > bs) { bs = s; best = { kind: 'hand' }; } }
    for (const o of OBJS) {
      if (o.cached && !o.held) continue; if (o === b.held) continue;
      const d = dist(o.x, o.y, hx, hy); if (d > 520) continue;
      const m = this.inst(o); const mv = Math.hypot(o.vx, o.vy);
      let s = (this.novelty(o) * 0.55 * this.P.curious + clamp(mv / 200) * 0.7 + (o.def.alive ? 0.35 : 0) + (o.def.edible ? this.d.hunger * 0.3 : 0) + (o.shiny ? 0.1 : 0) + (this.t - (m.moved || -99) < 4 ? 0.3 : 0)) * (1 - d / 600);
      if (o.held === Hand) s += 0.3;
      if (s > bs) { bs = s; best = { kind: 'obj', o }; }
    }
    // passing dragonflies and butterflies catch its eye
    for (const c of Ambient.critters()) { const d = dist(c.x, c.y, hx, hy); if (d > 380) continue; const s = (0.18 + clamp(Math.hypot(c.vx || 0, c.vy || 0) / 300) * 0.35) * (1 - d / 420) * (0.6 + this.P.curious * 0.5); if (s > bs) { bs = s; best = { kind: 'critter', o: c }; } }
    // the squirrel: its movement, its strangeness, what it carries
    if (this.sq && this.sq.seen) { const sp = Math.abs(SQ.v || 0) + Math.hypot(SQ.vx || 0, SQ.vy || 0), r = this.sqRel(); const s = (0.25 + clamp(sp / 200) * 0.5 + (1 - r.fam) * 0.35 + (SQ.held ? 0.15 : 0)) * (1 - this.sq.d / 750) * (0.7 + this.P.curious * 0.4); if (s > bs) { bs = s; best = { kind: 'sq' }; } }
    // hysteresis
    const same = best && a.kind === best.kind && (best.kind === 'hand' || best.kind === 'sq' || a.o === best.o);
    if (best && (same || bs > a.s * 1.3 + 0.08 || this.t - a.t > rnd(2, 5))) { if (!same) { a.t = this.t; } a.kind = best.kind; a.o = best.o || null; a.s = bs; }
    else a.s *= Math.exp(-dt * 0.4);
    // choose gaze target
    let g = null, yaw = 0;
    if (this.gazeLock && this.gazeLock.until > this.t) { if (this.gazeLock.target === 'viewer') yaw = 0.55; else g = this.resolve(this.gazeLock.target); }
    else this.gazeLock = null;
    if (!g && !yaw && (b.mode === 'walk' || b.mode === 'hop') && a.s < 0.5) { const ax = b.x + b.F * 80; g = [ax, (b.surf && b.surf.top(ax)) ?? groundAt(ax) - 8]; }
    if (!g && !yaw) {
      if (a.s > 0.25) g = a.kind === 'hand' ? this.resolve('hand') : a.kind === 'sq' ? this.resolve('sq') : this.resolve(a.o);
      if (!g) {
        this.scanT -= dt;
        if (this.scanT < 0 || !this.scanPt) {
          this.scanT = rnd(0.7, 2.6) * (1 + this.e.content); const r = Math.random();
          if (r < 0.06 + this.mem.fam * 0.05 && this.e.fear < 0.3) { this.lockGaze('viewer', rnd(0.8, 2)); }
          else if (r < 0.35) this.scanPt = { x: b.x + rnd(-200, 200), y: b.y + rnd(-10, 60) };
          else if (r < 0.6) this.scanPt = { x: b.x + rnd(-400, 400), y: b.y - rnd(80, 400) };
          else { const o = pick(OBJS.filter(o => !o.cached && dist(o.x, o.y, b.x, b.y) < 400)); this.scanPt = o ? { x: o.x, y: o.y } : { x: b.x + b.F * 200, y: b.y - 30 }; }
        }
        g = this.scanPt ? [this.scanPt.x, this.scanPt.y] : null;
      }
    }
    if (g && !(Number.isFinite(g[0]) && Number.isFinite(g[1]))) g = null; // (never look at a point that isn't one: it would poison the pose)
    if (g) { b.gaze.x = g[0]; b.gaze.y = g[1]; } else if (yaw) { b.gaze.x = b.hx + b.F * 60; b.gaze.y = b.hy + 4; }
    b.T.yaw = yaw; this.viewerYaw = yaw;
  }
  // ---------- decision ----------
  decide(dt) {
    if (this.frozen) return;
    this.decideT -= dt;
    if (this.task && this.task.pri >= 9) return;
    if (this.task && this.decideT > 0) return;
    this.decideT = rnd(0.7, 1.6);
    const cands = [];
    const fm = this.failMemo || (this.failMemo = {}), act = dayActivity();
    for (const B of BEHAVIORS) { if (this.allows && !this.allows(B.name)) continue; let r; try { r = B.score(this); } catch (err) { console.error(B.name, err); r = null; } if (r && r.s > 0.01) { r.B = B; r.s *= rnd(0.88, 1.12) * (FEED_TASKS.has(B.name) ? act : REST_TASKS.has(B.name) ? 2 - act : 1); const fk = B.name + ':' + (r.arg && r.arg.id || ''); if (fm[fk] && this.t - fm[fk] < 25) r.s *= 0.25; cands.push(r); } }
    cands.sort((p, q) => q.s - p.s);
    this.cands = cands;
    const best = cands[0];
    if (!best) return;
    if (!this.task) { this.begin(best, cands[1]); return; }
    const cur = this.task;
    if (best.B.name === cur.name) { cur.score = best.s; return; }
    if (cur.lock && this.t < cur.lock) return;
    if (best.s > (cur.score || 0) * 1.35 + 0.12 + (best.B.pri || 0) * 0.05) this.begin(best, cands[1]);
  }
  begin(c, alt) {
    const b = this.b; if (b.held && c.arg !== b.held && !['flee', 'idle', 'watch', 'visit'].includes(c.B.name) && b.grounded) { const o = b.drop(); if (o) { o.vy = -20; } }
    if (!this.startTask(c.B.name, c.B.run(this, c.arg, alt), c.B.pri || 1)) return; this.task.score = c.s; this.task.lock = this.t + (c.B.lock || 1.5); this.task.fk = c.B.name + ':' + (c.arg && c.arg.id || '');
    this.history.push(c.B.name); if (this.history.length > 12) this.history.shift();
  }
  startTask(name, gen, pri) { if (this.task && this.task.pri >= 8 && pri < this.task.pri) { try { gen.return(); } catch (e) { } return false; } if (this.task) this.abortTask(); this.task = { name, gen, pri, t0: this.t, score: 0, lock: this.t + (pri >= 7 ? 8 : 3) }; return true; } // reactions started directly get a lock so decide() lets them play out
  abortTask() {
    const t = this.task; if (!t) return; this.task = null;
    try { t.gen.return(); } catch (err) { console.error(err); }
    this.cleanup();
  }
  cleanup() {
    const b = this.b; b.clearGestures(); b.reach = null; b.quiver = 0; b.shake = 0; b.sleeping = 0; b.inWater = false;
    if (b.action instanceof Walk && b.action.hop && b.action.hop.ph === 'air') b.action = b.action.hop; // mid-hop: let that hop land
    else if (b.action && (b.action instanceof Walk || (b.action instanceof Hop && b.action.ph !== 'air'))) { b.action = null; b.mode = b.surf ? 'stand' : b.mode; }
    if (b.action instanceof Fly && b.action.ph === 'hover') b.action.o.hoverT = 0;
  }
  stepTask() {
    const t = this.task; if (!t) return;
    let r; try { r = t.gen.next(); } catch (err) { console.error('task ' + t.name, err); r = { done: true }; this.cleanup(); }
    if (r.done && this.task === t) { this.task = null; this.lastTaskEnd = this.t; this.cleanup(); this.decideT = rnd(0.2, 0.8); if (t.fk && this.t - t.t0 < 3) (this.failMemo || (this.failMemo = {}))[t.fk] = this.t; }
  }
  // ---------- deferred & vocal helpers ----------
  later(dt, fn) { (this.timers || (this.timers = [])).push({ t: this.t + dt, fn }); }
  runTimers() { if (!this.timers) return; for (let i = this.timers.length - 1; i >= 0; i--) if (this.t >= this.timers[i].t) { const f = this.timers[i].fn; this.timers.splice(i, 1); f(); } }
  say(type, emo, o) { const b = this.b; if (b.voice.busy && type !== 'squawk' && type !== 'alarm') return 0; return b.voice.say(type, b.hx, b.hy, emo || { val: this.b.mood.val, aro: this.b.mood.aro }, o || {}); }
  ambientVocal(dt) {
    const b = this.b; if (this.task && this.task.name === 'sleep') return;
    this.vocalT -= dt; this.subsongT -= dt;
    if (this.vocalT < 0) {
      // loudest after dawn, quieter through the midday lull, and hushed near a nest with eggs or young in it (a nesting jay is secretive)
      const hush = typeof FAM !== 'undefined' && nestHasYoung() && Math.abs(b.x - NEST.x) < 450 ? 2.5 : 1;
      this.vocalT = rnd(8, 26) / (0.5 + this.P.vocal) * hush / dayActivity() ** 1.5;
      const m = b.mood;
      if (this.e.fear > 0.5 || hush > 1 && chance(0.5)) return;
      if (!Hand.present && this.hand.absentT > 30 && this.mem.trust > 0.3 && chance(0.4)) { this.say('contact', { val: 0.1, aro: 0.45 }, { n: rndi(2, 3) }); this.lockGaze({ x: b.x + rnd(-300, 300), y: b.y - 50 }, 1); return; }
      const r = Math.random(), still = b.grounded && !b.action && !b.gest.length && b.surf && b.surf.kind !== 'hand';
      if (r < 0.33) this.say('tuk', m, { vol: 0.6 });
      else if (r < 0.58) { if (this.say('kraa', m, { vol: 0.75, n: chance(0.4) ? 2 : 1 })) { b.sp.crest.kick(7); if (still && chance(0.5)) b.gesture('tailflick', 0.4, G.tailflick().fn); } } // the jay call: crest up, often doubled
      else if (r < 0.72 && m.val > 0.2) { if (this.say('bell', m) && still) { const bob = G.bob(); b.gesture('pump', 0.9, (b, u, T) => bob.fn(b, (u * 2) % 1, T)); } } // the bell call, bobbing up and down with it
      else if (r < 0.8 && this.e.content > 0.4) this.say('purr', m);
      else if (r < 0.9 && chance(this.role === 'mate' ? 1 : 0.2)) this.say('rattle', m, { vol: 0.6 }); // the dry rattle is mostly the female's
    }
    if (this.subsongT < 0) {
      this.subsongT = rnd(35, 90);
      if (this.e.content > 0.35 && this.e.fear < 0.15 && b.grounded && (!this.task || ['idle', 'sunbathe', 'preen', 'watch'].includes(this.task.name))) { this.say('subsong', { val: 0.5, aro: 0.2 }, { len: rnd(3, 7) }); b.sp.fluff.kick(2); }
    }
  }
  note(s) { this.notes.push((this.t | 0) + 's ' + s); if (this.notes.length > 8) this.notes.shift(); }
  // ---------- main update ----------
  update(dt) {
    this.t += dt;
    this.updateDrives(dt); this.perceive(dt); this.reflexes(dt); this.updateEmotion(dt); this.mapMood();
    this.attention(dt); this.decide(dt); this.stepTask(); this.runTimers(); this.ambientVocal(dt); this.extinguish(dt);
    if ((this.pruneT = (this.pruneT || 0) + dt) > 30) { this.pruneT = 0; this.pruneObjMem(); }
    this.mem.timeTogether += dt; this.recentNeg = Math.max(0, (this.recentNeg || 0) - dt * 0.01);
    // anticipation of food from cues
    this.expect = damp(this.expect, this.expectFood(), 2, dt);
  }
}
