// ---------- the squirrel: body, movement, voice and drawing ----------
// A red squirrel lives in the hollow of the walnut tree. Like the bird, its body is a posed skeleton driven by springs:
// body pitch and spine flex, a head with tufted ears, four legs placed by its gait, and a bushy tail simulated as a
// chain of springy links. It bounds along the ground and the branches, climbs the trunk (head first on the way down),
// leaps, and slips in and out of its den. Its range is the tree side of the pond.
const SQC = { back: '#8a3f1e', side: '#b8602d', lit: '#e39a5c', belly: '#f3e8d4', dark: '#55260f', tail: '#a64f1e', tailLit: '#eaa865', tuft: '#3a1a0b',
  ear: '#c98a6a', nose: '#2b1913', eye: '#100806', ring: '#f2e4c8', claw: '#2a1e16' };
const SQ_RANGE = [40, W.w - 140];
// its ground is the tree side of the pond and, by the stepping stones, the east; the pond itself it crosses by leaping
const SQ_SIDES = [[40, 1688], [2500, W.w - 140]];
function sqClampX(x, pad = 4) { const S = x < 2094 ? SQ_SIDES[0] : SQ_SIDES[1]; return clamp(x, S[0] + pad, S[1] - pad); }
const SQ_REACH = 38; // nose ahead of the feet, standing
let SQ = null, sqMind = null; // the squirrel's body and mind, made at boot

// ---- where it can go ----
const SQNAV = (() => {
  const L0 = TREE.limbs[0];
  const T = L0.pts.map(p => [p[0], p[1]]).concat([[690, 420], [700, 356]]); // the trunk, then the leader, bottom to top
  const trunkX = y => { for (let i = 0; i < T.length - 1; i++) { const a = T[i], b = T[i + 1]; if (y <= a[1] && y >= b[1]) return lerp(a[0], b[0], (a[1] - y) / ((a[1] - b[1]) || 1)); } return y > T[0][1] ? T[0][0] : T[T.length - 1][0]; };
  const limbs = [];
  TREE.limbs.forEach((l, i) => {
    if (!l.perch) return;
    const pts = l.pts.map((p, k) => [p[0], p[1] - l.w[k] / 2 + 1.5]);
    const s = new Surface('sq' + i, pts, 'wood', 'branch', 4);
    s.dir = sign(l.pts[1][0] - l.pts[0][0]); s.jx = l.pts[0][0] + s.dir * l.w[0] * 0.5; s.jy = s.top(clamp(s.jx, s.x0, s.x1)); s.tip = s.dir > 0 ? s.x1 : s.x0;
    limbs.push(s);
  });
  return { T, trunkX, limbs, top: T[T.length - 1][1] + 8, base: groundAt(T[0][0]) - 2, den: { x: 653, y: 906 } };
})();
const SQ_PERCHES = () => ['stump', 'anvil', 'bush', 'tin', 'feeder', 'bath', 'fence'].map(k => SURFMAP[k]).filter(Boolean);
function sqStandable(x, s) {
  if (!s || x < s.x0 + 2 || x > s.x1 - 2) return false; if (s.top(x) === null) return false;
  if (s === GROUND) return ((x > SQ_SIDES[0][0] && x < SQ_SIDES[0][1]) || (x > SQ_SIDES[1][0] && x < SQ_SIDES[1][1])) && waterDepth(x) <= 0 && waterDepth(x + 8) <= 0 && Math.abs(x - Jar.x) > 30;
  return true;
}
// a route from where the squirrel is to a destination: a list of legs for the movement actions
// locations: { k: 's', s, x } on a surface, { k: 't', y } on the trunk, { k: 'd' } in the den
function sqRoute1(from, to) { // a route on one side of the pond
  const N = SQNAV, L = [];
  const isLimb = s => s && s.id && s.id.startsWith('sq');
  const toTrunk = (f) => { // legs to get from f onto the trunk; returns the trunk height arrived at
    if (f.k === 't') return f.y; if (f.k === 'd') { L.push({ a: 'unden' }); return N.den.y; }
    if (isLimb(f.s)) { L.push({ a: 'run', s: f.s, x: f.s.jx }); L.push({ a: 'on', y: f.s.jy - 4 }); return f.s.jy - 4; }
    if (f.s !== GROUND) { const gx = sqClampX(f.x + (f.x < N.T[0][0] ? 30 : -30)); L.push({ a: 'leap', s: GROUND, x: gx }); f = { k: 's', s: GROUND, x: gx }; }
    const side = f.x < N.T[0][0] ? -1 : 1; L.push({ a: 'run', s: GROUND, x: N.T[0][0] + side * 16 }); L.push({ a: 'on', y: N.base - 10 }); return N.base - 10;
  };
  const fromTrunk = (t) => { // legs from the trunk to t
    if (t.k === 't') { L.push({ a: 'climb', y: t.y }); return; }
    if (t.k === 'd') { L.push({ a: 'climb', y: N.den.y }); L.push({ a: 'den' }); return; }
    if (isLimb(t.s)) { L.push({ a: 'climb', y: t.s.jy - 4 }); L.push({ a: 'off', s: t.s, x: t.s.jx }); L.push({ a: 'run', s: t.s, x: t.x }); return; }
    const side = t.x < N.T[0][0] ? -1 : 1; L.push({ a: 'climb', y: N.base - 10 }); L.push({ a: 'off', s: GROUND, x: N.T[0][0] + side * 16 });
    if (t.s === GROUND) L.push({ a: 'run', s: GROUND, x: t.x });
    else { const lx = sqClampX(t.x + (t.x < N.T[0][0] + side * 16 ? -34 : 34)); L.push({ a: 'run', s: GROUND, x: lx }); L.push({ a: 'leap', s: t.s, x: t.x }); }
  };
  // same surface
  if (from.k === 's' && to.k === 's' && from.s === to.s) { L.push({ a: 'run', s: to.s, x: to.x }); return L; }
  if (from.k === 'd' && to.k === 'd') return L;
  // ground <-> low perches: leap
  if (from.k === 's' && to.k === 's' && !isLimb(from.s) && !isLimb(to.s)) {
    if (from.s === GROUND) { const lx = sqClampX(to.x + (from.x < to.x ? -34 : 34)); L.push({ a: 'run', s: GROUND, x: lx }); L.push({ a: 'leap', s: to.s, x: to.x }); return L; }
    const gx = sqClampX(from.x + (to.x < from.x ? -30 : 30)); L.push({ a: 'leap', s: GROUND, x: gx });
    if (to.s === GROUND) { L.push({ a: 'run', s: GROUND, x: to.x }); return L; }
    const lx = sqClampX(to.x + (gx < to.x ? -34 : 34)); L.push({ a: 'run', s: GROUND, x: lx }); L.push({ a: 'leap', s: to.s, x: to.x }); return L;
  }
  // branch to branch: a leap through the crown if one is in reach, else by way of the trunk
  if (from.k === 's' && to.k === 's' && isLimb(from.s) && isLimb(to.s)) {
    let best = null, bc = 1e9;
    for (let i = 0; i <= 8; i++) { const x = lerp(from.s.x0 + 4, from.s.x1 - 4, i / 8), y = from.s.top(x);
      for (let j = 0; j <= 8; j++) { const x2 = lerp(to.s.x0 + 4, to.s.x1 - 4, j / 8), y2 = to.s.top(x2), dx = Math.abs(x2 - x), dy = y2 - y;
        if (dx > 125 || dx < 14 || dy < -60 || dy > 110 || Math.hypot(dx, dy) > 140) continue;
        const c = Math.abs(x - from.x) + Math.abs(x2 - to.x) + 25; if (c < bc) { bc = c; best = [x, x2]; } } }
    const via = Math.abs(from.x - from.s.jx) + Math.abs(from.s.jy - to.s.jy) + Math.abs(to.s.jx - to.x) + 30;
    if (best && bc < via * 1.15) { L.push({ a: 'run', s: from.s, x: best[0] }); L.push({ a: 'leap', s: to.s, x: best[1] }); L.push({ a: 'run', s: to.s, x: to.x }); return L; }
  }
  toTrunk(from); fromTrunk(to); return L;
}

// crossing the pond: from the bank, leap from stone to stone (the old step stone among them) to the spring's boulder, and down
const SQ_BANK = [1680, 2590]; // (east: clear of the glass jar)
function sqCross() { return [[SURFMAP.st0, 1765], [SURFMAP.st1, 1872], [SURFMAP.step, 1986], [SURFMAP.st2, 2094], [SURFMAP.st3, 2196], [SURFMAP.st4, 2292], [SURFMAP.fall, 2424]]; }
function sqSide(l) { if (l.k !== 's') return 0; if (sqCross().some(c => c[0] === l.s)) return 0.5; return l.x < 2094 ? 0 : 1; }
function sqRoute(from, to) {
  if (from.k === 's' && to.k === 's' && from.s === to.s) return [{ a: 'run', s: to.s, x: to.x }]; // along the surface it is on (a stone included)
  const a = sqSide(from), b = sqSide(to); if (a === b && a !== 0.5) return sqRoute1(from, to);
  const C = sqCross(), east = b === 1 || (b === 0.5 && a === 0) || (a === 0.5 && b === 0.5 && to.x > from.x);
  let L = [], i;
  if (a === 0.5) i = C.findIndex(c => c[0] === from.s) + (east ? 1 : -1);
  else { L = sqRoute1(from, { k: 's', s: GROUND, x: SQ_BANK[east ? 0 : 1] }); i = east ? 0 : C.length - 1; }
  for (; i >= 0 && i < C.length; i += east ? 1 : -1) { L.push({ a: 'leap', s: C[i][0], x: C[i][1] }); if (b === 0.5 && C[i][0] === to.s) { if (Math.abs(to.x - C[i][1]) > 2) L.push({ a: 'run', s: to.s, x: to.x }); return L; } }
  const bank = { k: 's', s: GROUND, x: SQ_BANK[east ? 1 : 0] }; L.push({ a: 'leap', s: GROUND, x: bank.x });
  return L.concat(sqRoute1(bank, to));
}
// ---- movement actions (each returns true when finished) ----
class SqRun {
  constructor(s, x, o = {}) { this.s = s; this.x = clamp(x, s.x0 + 2, s.x1 - 2); this.speed = o.speed || 150; this.gait = o.gait || (this.speed > 70 ? 'bound' : 'hop'); }
  update(q, dt, T) {
    if (q.loc.k !== 's' || q.loc.s !== this.s) return true;
    const dx = this.x - q.x, d = Math.abs(dx); if (d < 0.6) { q.v = 0; return true; }
    const dir = sign(dx); if (dir !== q.F) q.turn(dir);
    const vmax = Math.min(this.speed, 24 + d * 3.2); q.v = damp(q.v, vmax, 6, dt);
    const st = Math.min(d, q.v * dt); q.x += dir * st; q.y = this.s.top(q.x);
    q.gaitK = damp(q.gaitK, this.gait === 'bound' ? 1 : 0.45, 5, dt); q.advance(st, this.gait === 'bound' ? 34 : 15);
    if (this.s === GROUND) pushers.push({ x: q.x, y: q.y, r: 14, s: dir * 0.6 });
    return false;
  }
}
class SqClimb { // along the trunk, up or down (head first)
  constructor(y) { this.y = clamp(y, SQNAV.top, SQNAV.base - 4); }
  update(q, dt, T) {
    if (q.loc.k !== 't') return true;
    const dy = this.y - q.y, d = Math.abs(dy); if (d < 0.6) { q.v = 0; return true; }
    q.climbDir = sign(dy); const vmax = Math.min(dy < 0 ? 120 : 95, 22 + d * 3); q.v = damp(q.v, vmax, 6, dt);
    const st = Math.min(d, q.v * dt); q.y += q.climbDir * st; q.x = SQNAV.trunkX(q.y); q.gaitK = damp(q.gaitK, 1, 5, dt); q.advance(st, 30, true);
    return false;
  }
}
class SqLeap { // a ballistic jump to a point on a surface or the trunk; the body stretches and the tail steers
  constructor(q, to) {
    this.to = to; this.x0 = q.x; this.y0 = q.y; this.x1 = to.k === 't' ? SQNAV.trunkX(to.y) : to.x; this.y1 = to.k === 't' ? to.y : to.s.top(to.x);
    const d = Math.hypot(this.x1 - this.x0, this.y1 - this.y0); this.dur = clamp(0.18 + d / 520, 0.2, 0.62); this.h = 6 + d * 0.16 + Math.max(0, this.y0 - this.y1) * 0.25; this.t = 0; this.ph = 'crouch';
  }
  update(q, dt, T) {
    this.t += dt;
    if (this.ph === 'crouch') { T.crouch = Math.max(T.crouch, 0.7); T.flex = -0.8; if (this.t > 0.09) { this.ph = 'air'; this.t = 0; q.loc = { k: 'a' }; q.F = sign(this.x1 - this.x0) || q.F; Sqs.leap(q.x, q.y); } return false; }
    const u = clamp(this.t / this.dur), x = lerp(this.x0, this.x1, u), y = lerp(this.y0, this.y1, u) - Math.sin(u * PI) * this.h;
    q.vx = (x - q.x) / dt; q.vy = (y - q.y) / dt; q.x = x; q.y = y; q.air = u; T.flex = u < 0.7 ? 1 : -0.5; T.crouch = 0;
    if (u >= 1) {
      if (this.to.k === 't') { q.loc = { k: 't' }; q.x = SQNAV.trunkX(this.y1); q.y = this.y1; q.climbDir = -1; }
      else { q.loc = { k: 's', s: this.to.s }; q.x = this.x1; q.y = this.y1; }
      q.air = 0; q.sp.hip.kick(40); q.sp.flex.kick(-6); q.vx = q.vy = 0; q.v = 0;
      Sqs.land(q.x, q.y, this.to.k === 's' ? (this.to.s === GROUND ? groundMat(q.x) : this.to.s.mat) : 'wood', clamp(this.h / 40, 0.3, 1));
      if (this.to.k === 's' && this.to.s.id && (this.to.s.id.startsWith('sq') || this.to.s.id === 'bush')) { jostleCrown && jostleCrown(q.x, q.y, 1.2); Sqs.rustle(q.x, q.y, 0.6); }
      if (this.to.k === 's' && this.to.s === GROUND) pushers.push({ x: q.x, y: q.y, r: 22, s: 1.4 });
      return true;
    }
    return false;
  }
}
class SqDen { // into or out of the hollow
  constructor(inside) { this.inside = inside; this.t = 0; }
  update(q, dt) {
    this.t += dt;
    if (this.inside) { if (q.loc.k !== 't') return true; q.denK = clamp(this.t / 0.45); if (q.denK >= 1) { q.loc = { k: 'd' }; q.peek = 0; return true; } return false; }
    if (q.loc.k === 'd') { q.loc = { k: 't' }; q.x = SQNAV.den.x; q.y = SQNAV.den.y; q.climbDir = -1; q.denK = 1; }
    q.denK = 1 - clamp(this.t / 0.4); return q.denK <= 0;
  }
}

// ---- the body ----
const SQ_TAIL_N = 12, SQ_TAIL_L = 4.1, SQS = 1.22; // SQS: overall size, so it stands about as tall as the bird
// tail shapes: [lift of the first link above the line of the back, bend added at each link]
const SQ_TAIL = {
  sit: [1.3, [0.02, 0.05, 0.08, 0.14, 0.2, 0.24, 0.26, 0.22, 0.02, -0.3, -0.42]],
  relax: [0.85, [0.08, 0.1, 0.12, 0.14, 0.15, 0.16, 0.16, 0.14, 0.12, 0.08, 0.02]],
  run: [0.3, [0.02, 0.02, 0.03, 0.03, 0.04, 0.04, 0.05, 0.05, 0.06, 0.06, 0.06]],
  flat: [0.06, [-0.01, -0.01, 0, 0, 0, 0.01, 0.02, 0.02, 0.03, 0.03, 0.03]],
  alarm: [1.25, [0.05, 0.05, 0.05, 0.05, 0.06, 0.06, 0.06, 0.06, 0.05, 0.05, 0.04]],
  drape: [-0.5, [-0.12, -0.12, -0.1, -0.08, -0.06, -0.04, -0.02, 0, 0.02, 0.03, 0.03]],
};
class Squirrel {
  constructor() {
    this.x = 900; this.y = 1100; this.F = 1; this.loc = { k: 'd' }; this.v = 0; this.vx = 0; this.vy = 0; this.climbDir = -1; this.air = 0;
    this.action = null; this.gest = []; this.held = null; this.t = 0; this.ph = 0; this.gaitK = 0; this.turnT = 1; this.squash = 1;
    this.denK = 1; this.peek = 0; this.sleeping = 0; this.wet = 0;
    this.T = {}; this.look = { x: 900, y: 900 }; this.headW = [0, 0]; this.mouthW = [0, 0]; this.visible = false;
    const S = (f, z, r, x0) => new SOD(f, z, r, x0);
    this.sp = { sit: S(2.6, 0.7, 0, 0), tall: S(2.4, 0.6, 0, 0), crouch: S(3, 0.7, 0, 0), flex: S(4, 0.5, 0, 0), hip: S(5, 0.45, 0, 0), pitch: S(4, 0.8, 0, 0),
      ha: S(3.2, 0.65, 0.4, 0), ears: S(3, 0.6, 0, 0), fluff: S(2, 0.8, 0, 0), jaw: S(9, 0.6, 0, 0), lid: S(9, 1, 0, 0), paws: S(4, 0.7, 0, 0), surfA: S(5, 0.9, 0, 0) };
    this.tw = {}; for (const k in SQ_TAIL) this.tw[k] = k === 'relax' ? 1 : 0; // tail shape weights
    this.tail = null; this.flickT = 0; this.flickA = 0; this.blinkT = 2; this.sniffT = 0; this.mood = { fear: 0, anger: 0, alert: 0.3, content: 0.4, aro: 0.3 };
  }
  get grounded() { return this.loc.k === 's'; }
  get inDen() { return this.loc.k === 'd'; }
  place(loc, x) {
    this.loc = loc; this.action = null; this.v = 0; this.air = 0;
    if (loc.k === 's') { this.x = clamp(x, loc.s.x0 + 2, loc.s.x1 - 2); this.y = loc.s.top(this.x); this.denK = 0; }
    else if (loc.k === 't') { this.y = x; this.x = SQNAV.trunkX(x); this.denK = 0; }
    else { this.x = SQNAV.den.x; this.y = SQNAV.den.y; this.denK = 1; }
    this.tail = null;
  }
  turn(d) { if (d === this.F || this.turnT < 1) return; this.turnFrom = this.F; this.turnT = 0; }
  advance(dist, stride, climb) { this.ph += dist / stride; const k = Math.floor(this.ph); if (k !== this.lastStep) { this.lastStep = k; if (climb) Sqs.scrabble(this.x, this.y); else if (this.gaitK > 0.7) Sqs.patter(this.x, this.y, this.loc.k === 's' && this.loc.s === GROUND ? groundMat(this.x) : 'wood'); } }
  gesture(name, dur, fn, end) { const g = { name, dur, t: 0, fn, end, done: false }; this.gest.push(g); return g; }
  clearGestures() { for (const g of this.gest) { g.done = true; if (g.end) g.end(this); } this.gest.length = 0; }
  flick(a = 1) { this.flickT = 0.55; this.flickA = a; Sqs.swish(this.x, this.y - 10, 0.4 * a); }
  grab(o) { if (this.held) this.drop(); if (o.held && o.held !== this && o.held.release) o.held.release(o); o.held = this; o.bush = null; o.cached = 0; o.inJar = false; this.held = o; }
  release(o) { if (this.held === o) this.held = null; o.held = null; }
  drop(vx = 0, vy = 0) { const o = this.held; if (!o) return null; this.held = null; o.held = null; o.vx = vx; o.vy = vy; o.rest = false; o.droppedBy = 'sq'; o.dropT = W.t; o.dropY = o.y; return o; }
  // the world point at the front of the mouth, and where the paws hold things
  update(dt) {
    this.t += dt;
    const T = this.T; Object.assign(T, { sit: 0, tall: 0, crouch: 0.15, flex: 0, ears: 0.2 + this.mood.alert * 0.5 - this.mood.anger * 1.4 - this.mood.fear * 0.8, fluff: this.mood.fear * 0.6 + this.mood.anger * 0.7 + W.night * 0.2,
      jaw: 0, lid: 0, paws: 0, tail: null, look: null, sploot: 0, headDown: 0, groom: 0, dig: 0 });
    if (this.turnT < 1) { this.turnT = Math.min(1, this.turnT + dt / 0.14); if (this.turnT >= 0.5 && this.F === this.turnFrom) this.F = -this.turnFrom; this.squash = Math.max(0.15, Math.abs(Math.cos(PI * this.turnT))); } else this.squash = 1;
    if (this.action) { const a = this.action; if (a.update(this, dt, T)) { a.done = true; if (this.action === a) this.action = null; } }
    if (!this.action) this.v = damp(this.v, 0, 8, dt);
    if (!this.action || this.action instanceof SqDen) this.gaitK = damp(this.gaitK, 0, 6, dt);
    for (let i = this.gest.length - 1; i >= 0; i--) { const g = this.gest[i]; g.t += dt; const u = g.t / g.dur; if (u >= 1) { this.gest.splice(i, 1); g.done = true; if (g.end) g.end(this); continue; } g.fn(this, u, T, dt); }
    if (this.mindHook) this.mindHook(dt);
    // blinking and sniffing
    this.blinkT -= dt; if (this.blinkT < 0) { this.blinkT = rnd(2, 7); this.blink = 0.12; } if (this.blink > 0) { this.blink -= dt; T.lid = Math.max(T.lid, 1); }
    if (this.sleeping > 0.5) T.lid = 1;
    const s = this.sp;
    s.sit.update(dt, T.sit); s.tall.update(dt, T.tall); s.crouch.update(dt, T.crouch); s.flex.update(dt, T.flex); s.ears.update(dt, T.ears); s.fluff.update(dt, T.fluff);
    s.jaw.update(dt, T.jaw); s.lid.update(dt, T.lid); s.paws.update(dt, T.paws); s.hip.update(dt, 0);
    // the angle of what it stands on
    let sa = 0; if (this.loc.k === 't') sa = this.climbDir > 0 ? PI / 2 : -PI / 2; else if (this.loc.k === 's') sa = Math.atan(this.F * (this.loc.s.slope ? this.loc.s.slope(this.x) : 0)); else if (this.loc.k === 'a') sa = clamp(Math.atan2(this.vy, Math.abs(this.vx) + 1), -1.1, 1.1);
    // turning round on the bark: swing the body over quickly rather than snapping
    if ((this.loc.k === 't' || this.loc.k === 'd') && Math.abs(s.surfA.y - sa) > 2 && !this.flipA) this.flipA = { a: s.surfA.y, b: sa, t: 0 };
    if (this.flipA) { const f = this.flipA; f.t += dt; const u = ease(clamp(f.t / 0.2)); s.surfA.reset(lerp(f.a, f.b, u)); if (u >= 1 || !(this.loc.k === 't' || this.loc.k === 'd')) this.flipA = null; }
    else s.surfA.update(dt, sa);
    // tail shape weights
    const tw = this.tw, want = T.tail || (this.loc.k === 'a' ? 'run' : this.loc.k === 't' ? 'run' : this.gaitK > 0.6 ? 'run' : T.sploot > 0.5 ? 'drape' : this.mood.fear > 0.55 || this.mood.anger > 0.4 ? 'alarm' : s.sit.y > 0.5 ? 'sit' : s.crouch.y > 0.6 ? 'flat' : 'relax');
    for (const k in tw) tw[k] = damp(tw[k], k === want ? 1 : 0, 4, dt);
    this.flickT = Math.max(0, this.flickT - dt);
    this.wet = Math.max(0, this.wet - dt * 0.01);
    this.updateHeld();
    this.pose(dt);
  }
  updateHeld() {
    const o = this.held; if (!o) return; const p = this.paws > 0.5 ? this.pawW : this.mouthW; o.x = p[0]; o.y = p[1]; o.vx = o.vy = 0; o.rest = false;
  }
  // ---- posing: contact frame → body → head, legs and tail ----
  pose(dt) {
    const s = this.sp, P = this.P || (this.P = {}), T = this.T;
    const cling = this.loc.k === 't' ? 0 : 1; // on the bark it hugs the trunk: no sitting up or standing tall
    const sit = clamp(s.sit.y) * cling, tall = clamp(s.tall.y) * cling, cr = clamp(s.crouch.y), run = clamp(this.gaitK), air = this.air;
    const u = this.ph % 1;
    // gait: a half-bound. Gathered (spine arched) → push off (extended, in the air) → forefeet land → hind feet come through
    const airK = run * Math.max(0, Math.sin(PI * clamp((u - 0.08) / 0.55)));
    const gFlex = run * -Math.cos(TAU * (u - 0.05));
    const flex = clamp(s.flex.y + gFlex * (1 - air) + (air ? (air < 0.7 ? 0.9 : -0.4) : 0), -1, 1);
    P.flex = flex; P.sit = sit; P.tall = tall; P.cr = cr; P.run = run; P.u = u; P.air = air;
    // hip height above the contact line, and body pitch relative to it
    const hipH = lerp(lerp(lerp(9.5, 5.5, cr), 5, sit), 13, tall) + airK * (5 + 8 * run) - (T.sploot || 0) * 4 + s.hip.y * 0.04 + Math.sin(this.t * 2.2) * 0.25 * (1 - run);
    let pitch = lerp(lerp(0, -1.18, sit), -1.42, tall) + (T.headDown || 0) * 0.35 + run * Math.sin(TAU * (u - 0.2)) * 0.12 + (air ? (air - 0.5) * 0.5 : 0);
    if (this.loc.k === 'a') pitch = 0;
    P.hip = [lerp(lerp(-8, -4, sit), -2, tall) - airK * 2, -hipH]; P.pitch = pitch;
    // body frame: from the hip along the spine
    const Ls = 23 * (1 + flex * 0.14), c = Math.cos(pitch), sn = Math.sin(pitch);
    const B = (uu, vv) => [P.hip[0] + uu * c - vv * sn, P.hip[1] + uu * sn + vv * c];
    P.B = B; P.Ls = Ls;
    // head: rides at the front of the chest; its angle follows the gaze, limited by the neck
    const nb = B(Ls + 1, -4);
    // gaze: the look target turned into an angle in the head's frame (it only looks ahead; turning round is the mind's job)
    if (this.lookAt) { const th = (s.surfA.y) * this.F, dx = this.lookAt.x - this.headW[0], dy = this.lookAt.y - this.headW[1];
      const lx = (dx * Math.cos(th) + dy * Math.sin(th)) * this.F, ly = -dx * Math.sin(th) + dy * Math.cos(th); this.lookBehind = lx < -6;
      // running, leaping and climbing it looks where it is going; eating, down at its paws; otherwise toward the target,
      // tipping its head back only so far (further when it is on the alert)
      const busy = this.gaitK > 0.5 || this.loc.k === 'a' || (this.loc.k === 't' && this.action);
      const want = busy ? 0.05 : this.paws > 0.4 || (s.paws && s.paws.y > 0.4) ? 0.22 : clamp(Math.atan2(ly, Math.max(6, lx)), -0.5 - this.mood.alert * 0.35 - clamp(s.tall.y) * 0.2, 0.8);
      s.ha.update(dt, want); } else s.ha.update(dt, 0.05);
    const lookA = this.lookA = s.ha.y;
    const ha = clamp(lookA, -1.25, 0.9) + (T.headDown || 0) * 0.6 + (T.groom ? Math.sin(this.t * 9) * 0.15 : 0);
    P.ha = ha; P.head = [nb[0] + Math.cos(pitch * 0.55 - 0.5) * 7, nb[1] + Math.sin(pitch * 0.55 - 0.5) * 7 + (T.headDown || 0) * 6];
    // legs (contact frame; the surface is y = 0)
    const L = P.legs || (P.legs = [{}, {}, {}, {}]);
    for (let i = 0; i < 2; i++) { // hind legs: near (0) and far (1)
      const o = i ? 0.06 : 0; const uu = (u + o) % 1;
      const back = run * (uu < 0.22 ? uu / 0.22 : 1 - (uu - 0.22) / 0.78);
      let hx = lerp(lerp(-13, -6, sit), -5, tall) + run * (4 - 20 * back) + (i ? 2 : 0), hy = -run * Math.max(0, Math.sin(PI * clamp((uu - 0.25) / 0.6))) * 4;
      if (air) { hx = -18 + air * 6; hy = -hipH * 0.4; }
      if (T.sploot) { hx = lerp(hx, -26, T.sploot); hy = lerp(hy, -1, T.sploot); }
      L[i].hip = B(1, 4 + (i ? -1 : 0)); L[i].heel = [hx, hy]; L[i].toe = [hx + (air ? 3 : 9), hy];
    }
    for (let i = 0; i < 2; i++) { // forelegs
      const uu = (u + (i ? 0.08 : 0)) % 1; const reach = run * Math.max(0, Math.sin(PI * clamp((uu - 0.15) / 0.5)));
      let fx = lerp(14, 18, 0) + run * (10 * reach - 4) + (i ? -2 : 0), fy = -reach * 3;
      const sh = B(Ls - 5, 5);
      const hold = clamp(s.paws.y), groom = T.groom || 0, dig = T.dig || 0;
      if (sit > 0.3 || tall > 0.3) { const k = Math.max(sit, tall); const chest = B(Ls - 2, 6 + (i ? -1.5 : 0)); fx = lerp(fx, chest[0] + 2, k); fy = lerp(fy, chest[1] + 3, k); }
      if (hold > 0.05) { const m = [P.head[0] + Math.cos(ha) * 9 - 1, P.head[1] + 5 + Math.sin(ha) * 4]; fx = lerp(fx, m[0] + (i ? -1.5 : 0), hold); fy = lerp(fy, m[1] + (i ? 0.8 : 0), hold); }
      if (groom > 0.05) { const m = [P.head[0] + 6 + Math.sin(this.t * 11 + i * 2) * 3, P.head[1] - 1 + Math.cos(this.t * 11 + i * 2) * 2.5]; fx = lerp(fx, m[0], groom); fy = lerp(fy, m[1], groom); }
      if (dig > 0.05) { const st = Math.sin(this.t * 22 + i * PI); fx = lerp(fx, 18 + st * 4, dig); fy = lerp(fy, -1 - Math.max(0, st) * 3, dig); }
      if (air) { fx = 24 - air * 4; fy = -hipH * 0.3 + (air > 0.6 ? 6 : 0); }
      if (T.sploot) { fx = lerp(fx, 24, T.sploot); fy = lerp(fy, -0.5, T.sploot); }
      L[2 + i].sh = sh; L[2 + i].paw = [fx, fy];
    }
    // world transform of the contact frame
    const sa = s.surfA.y, F = this.F * this.squash, cs = Math.cos(sa), ss = Math.sin(sa);
    // climbing head-up the body lies to the left of the trunk line: sit it further onto the bark
    this.barkOff = damp(this.barkOff || 0, this.loc.k === 't' && this.climbDir < 0 ? 11 : 0, 10, dt); const bx = this.x + this.barkOff;
    const toW = (p) => { const lx = p[0] * F * SQS, ly = p[1] * SQS; return [bx + (lx * cs - ly * ss * Math.sign(F || 1)) , this.y + (lx * ss * Math.sign(F || 1) + ly * cs)]; };
    P.toW = toW; P.sa = sa;
    const hw = toW(P.head); this.headW = hw;
    this.mouthW = toW([P.head[0] + Math.cos(ha) * 11, P.head[1] + Math.sin(ha) * 11 + 2.5]);
    this.pawW = toW(L[2].paw); this.paws = clamp(s.paws.y);
    // tail: a chain of links pulled toward the chosen shape, with momentum, gravity and a little wind
    const base = toW(B(-8, -2));
    const TL = SQ_TAIL_L * SQS;
    if (!this.tail) { this.tail = []; for (let i = 0; i <= SQ_TAIL_N; i++) this.tail.push({ x: base[0] - this.F * i * TL, y: base[1], px: base[0] - this.F * i * TL, py: base[1] }); }
    let lift = 0; const bends = new Array(SQ_TAIL_N - 1).fill(0); let wsum = 0;
    for (const k in this.tw) { const w = this.tw[k]; if (w < 0.002) continue; wsum += w; lift += SQ_TAIL[k][0] * w; for (let i = 0; i < SQ_TAIL_N - 1; i++) bends[i] += SQ_TAIL[k][1][i] * w; }
    if (wsum > 0) { lift /= wsum; for (let i = 0; i < bends.length; i++) bends[i] /= wsum; }
    const fk = this.flickT > 0 ? Math.sin((0.55 - this.flickT) / 0.55 * PI) * this.flickA : 0;
    const tp = this.tail; tp[0].x = base[0]; tp[0].y = base[1];
    // the shape, in the facing frame: first link points backward and up by `lift` (plus the body's pitch)
    let a = PI + lift + pitch * 0.85, tx = base[0], ty = base[1];
    const stiff = this.loc.k === 'a' ? 0.12 : 0.2;
    for (let i = 1; i <= SQ_TAIL_N; i++) {
      if (i > 1) a += bends[i - 2] + fk * 0.55 * Math.sin(this.t * 26 - i * 0.75);
      // facing-frame angle → world: mirror for F, then rotate by the surface angle
      const ca = Math.cos(a) * this.F, sa2 = Math.sin(a), wx = ca * cs - sa2 * ss * this.F, wy = ca * ss * this.F + sa2 * cs;
      tx += wx * TL; ty += wy * TL;
      const p = tp[i]; const vx = (p.x - p.px) * 0.84, vy = (p.y - p.py) * 0.84; p.px = p.x; p.py = p.y;
      p.x += vx + windAt(p.x) * 0.06 * (i / SQ_TAIL_N); p.y += vy + 0.07;
      const k = stiff * (1 - 0.55 * i / SQ_TAIL_N) * (1 + this.mood.alert * 0.3);
      p.x += (tx - p.x) * k; p.y += (ty - p.y) * k;
    }
    for (let i = 1; i <= SQ_TAIL_N; i++) { const p = tp[i], q = tp[i - 1]; const dx = p.x - q.x, dy = p.y - q.y, d = Math.hypot(dx, dy) || 1; p.x = q.x + dx / d * TL; p.y = q.y + dy / d * TL; }
    this.visible = this.loc.k !== 'd' || this.peek > 0.1;
  }
}

// ---- voice: barks, scolding chatter, squeaks, plaintive calls; and the sounds of its body ----
const Sqs = {
  on: () => Snd.ok,
  chuk(x, y, n = 3, s = 1) { if (!Snd.ok) return 0; for (let i = 0; i < n; i++) setTimeout(() => { Snd.burst(x, y, rnd(1900, 2500), 2.2, 0.05, 0.22 * s, 'bandpass', 0.2); Snd.tone(x, y, rnd(1300, 1500), 820, 0.06, 0.06 * s, 'square', 0.18, 0.003); }, i * rnd(130, 190)); return n * 0.17; },
  chatter(x, y, dur = 1, s = 1) { if (!Snd.ok) return 0; const n = Math.round(dur * 24); for (let i = 0; i < n; i++) setTimeout(() => { Snd.click(x, y, rnd(2600, 4200), 3, 0.014, 0.16 * s * (0.7 + 0.3 * Math.sin(i * 0.5)), 0.18); if (i % 3 === 0) Snd.burst(x, y, rnd(1200, 1800), 1.5, 0.03, 0.05 * s, 'bandpass', 0.15); }, i * 42); return dur; },
  squeak(x, y, s = 1) { if (!Snd.ok) return 0; const f = rnd(3600, 5200); Snd.tone(x, y, f, f * rnd(0.8, 1.2), 0.07, 0.06 * s, 'sine', 0.25, 0.004); return 0.1; },
  quaa(x, y, s = 1) { if (!Snd.ok) return 0; const f = rnd(780, 950); Snd.tone(x, y, f, f * 1.45, 0.16, 0.06 * s, 'sawtooth', 0.3, 0.02); setTimeout(() => Snd.tone(x, y, f * 1.4, f * 0.85, 0.24, 0.05 * s, 'sawtooth', 0.3, 0.01), 150); return 0.45; },
  muk(x, y, s = 1) { if (!Snd.ok) return 0; Snd.tone(x, y, 420, 330, 0.08, 0.05 * s, 'triangle', 0.15, 0.006); return 0.12; },
  teeth(x, y, s = 1) { if (!Snd.ok) return; for (let i = 0; i < 7; i++) setTimeout(() => Snd.click(x, y, rnd(3800, 5200), 6, 0.008, 0.08 * s, 0.1), i * 33); },
  gnaw(x, y, s = 1) { if (!Snd.ok) return; Snd.burst(x, y, rnd(3000, 4600), 2.5, 0.035, 0.07 * s, 'bandpass', 0.12); if (chance(0.4)) Snd.click(x, y, rnd(1800, 2600), 4, 0.01, 0.05 * s, 0.1); },
  scrabble(x, y) { if (!Snd.ok) return; Snd.click(x, y, rnd(3200, 5200), 3, 0.01, 0.045, 0.12); if (chance(0.5)) setTimeout(() => Snd.click(x, y, rnd(3200, 5200), 3, 0.01, 0.035, 0.12), 25); },
  patter(x, y, mat) { if (!Snd.ok) return; Snd.burst(x, y, mat === 'wood' ? 900 : 600, 1, 0.03, 0.05, 'bandpass', 0.12, Snd.pink); },
  leap(x, y) { if (!Snd.ok) return; Snd.burst(x, y, 1100, 0.8, 0.08, 0.04, 'bandpass', 0.15, Snd.pink, 0.02); },
  land(x, y, mat, s = 1) { if (!Snd.ok) return; Snd.burst(x, y, mat === 'stone' ? 1500 : mat === 'wood' ? 800 : 500, 1, 0.05, 0.12 * s, 'bandpass', 0.15, Snd.pink); },
  rustle(x, y, s = 1) { if (!Snd.ok) return; Snd.burst(x, y, 2400, 0.6, 0.25, 0.07 * s, 'bandpass', 0.2, Snd.pink, 0.03); },
  swish(x, y, s = 1) { if (!Snd.ok) return; Snd.burst(x, y, 800, 0.7, 0.12, 0.05 * s, 'bandpass', 0.1, Snd.pink, 0.03); },
  dig(x, y, s = 1) { if (!Snd.ok) return; Snd.burst(x, y, rnd(700, 1300), 1.2, 0.05, 0.08 * s, 'bandpass', 0.1, Snd.pink); },
};

// ---- drawing ----
// fur marks along the body: [along the spine 0..1, across -1 (back) .. 1 (belly), length, light?]
const SQ_FUR = [[0.05, -0.6, 3, 0], [0.18, -0.75, 3.4, 1], [0.3, -0.5, 3, 0], [0.42, -0.8, 3.6, 1], [0.55, -0.6, 3.2, 0], [0.68, -0.78, 3.4, 1], [0.8, -0.5, 3, 0], [0.12, -0.2, 2.6, 0],
  [0.26, 0, 2.8, 1], [0.4, -0.15, 2.6, 0], [0.52, 0.05, 2.8, 1], [0.64, -0.2, 2.6, 0], [0.76, 0.02, 2.4, 1], [0.88, -0.25, 2.4, 0], [0.2, 0.35, 2.4, 1], [0.45, 0.4, 2.2, 1], [0.7, 0.35, 2.2, 1],
  [0.34, -0.35, 2.4, 1], [0.6, -0.4, 2.2, 1], [0.92, -0.6, 2.6, 1]];
// hairs fringing the tail: [side, offset along the link 0..1, length, tilt]
const SQ_TAILHAIR = [[1, 0.1, 3.2, 0.5], [1, 0.45, 4.2, 0.7], [1, 0.8, 3.6, 0.4], [-1, 0.25, 3.4, 0.6], [-1, 0.6, 4, 0.45], [-1, 0.92, 3.2, 0.7], [1, 0.62, 2.6, 0.9], [-1, 0.05, 2.6, 0.8]];
function sqLimb(ctx, a, b, w0, w1, col) { // a tapered limb segment
  const dx = b[0] - a[0], dy = b[1] - a[1], d = Math.hypot(dx, dy) || 1, nx = -dy / d, ny = dx / d;
  ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(a[0] + nx * w0, a[1] + ny * w0); ctx.lineTo(b[0] + nx * w1, b[1] + ny * w1); ctx.arc(b[0], b[1], w1, Math.atan2(ny, nx), Math.atan2(ny, nx) + PI); ctx.lineTo(a[0] - nx * w0, a[1] - ny * w0); ctx.arc(a[0], a[1], w0, Math.atan2(-ny, -nx), Math.atan2(-ny, -nx) + PI); ctx.fill();
}
function sqIK(a, b, l1, l2, bendSign) { const dx = b[0] - a[0], dy = b[1] - a[1]; let d = Math.hypot(dx, dy); const dm = clamp(d, 0.5, l1 + l2 - 0.01), ang = Math.atan2(dy, dx); const A = Math.acos(clamp((l1 * l1 + dm * dm - l2 * l2) / (2 * l1 * dm), -1, 1)); return [a[0] + Math.cos(ang + bendSign * A) * l1, a[1] + Math.sin(ang + bendSign * A) * l1]; }
function drawSquirrelTail(ctx, q, wet) {
  const tp = q.tail; if (!tp) return; const n = tp.length, fl = 1 + clamp(q.sp.fluff.y) * 0.45 - wet * 0.35;
  const W0 = u => (4.2 + 8.5 * Math.sin(PI * Math.min(1, u * 0.82 + 0.16))) * fl * SQS;
  const Lp = [], Rp = [];
  for (let i = 0; i < n; i++) { const a = tp[Math.max(0, i - 1)], b = tp[Math.min(n - 1, i + 1)]; let dx = b.x - a.x, dy = b.y - a.y; const d = Math.hypot(dx, dy) || 1; dx /= d; dy /= d; const w = W0(i / (n - 1)); Lp.push([tp[i].x - dy * w, tp[i].y + dx * w]); Rp.push([tp[i].x + dy * w, tp[i].y - dx * w]); }
  const e = tp[n - 1], e2 = tp[n - 2], ex = e.x + (e.x - e2.x) * 1.4, ey = e.y + (e.y - e2.y) * 1.4;
  ctx.beginPath(); pathOpen(ctx, Lp, 0.9); ctx.quadraticCurveTo(ex, ey, Rp[n - 1][0], Rp[n - 1][1]); pathOpen(ctx, Rp.slice().reverse(), 0.9, false); ctx.closePath();
  const g = ctx.createLinearGradient(tp[0].x, tp[0].y, ex, ey); g.addColorStop(0, shade(SQC.tail, -0.15 - wet * 0.3)); g.addColorStop(0.5, shade(SQC.tail, -wet * 0.3)); g.addColorStop(1, shade(SQC.tail, 0.08 - wet * 0.3));
  paperSh(ctx, 0.4); ctx.fillStyle = g; ctx.fill(); paperSh(ctx, 0);
  if (STORY.on) { // paper: a paler sheet laid along the tail's middle instead of hairs
    ctx.fillStyle = shade(SQC.tailLit, -wet * 0.3); ctx.beginPath(); const M = tp.map((t, i) => { const a = tp[Math.max(0, i - 1)], b = tp[Math.min(n - 1, i + 1)]; let dx = b.x - a.x, dy = b.y - a.y; const d = Math.hypot(dx, dy) || 1; return [t.x - dy / d * W0(i / (n - 1)) * 0.45, t.y + dx / d * W0(i / (n - 1)) * 0.45]; });
    const M2 = tp.map((t, i) => { const a = tp[Math.max(0, i - 1)], b = tp[Math.min(n - 1, i + 1)]; let dx = b.x - a.x, dy = b.y - a.y; const d = Math.hypot(dx, dy) || 1; return [t.x + dy / d * W0(i / (n - 1)) * 0.2, t.y - dx / d * W0(i / (n - 1)) * 0.2]; });
    pathOpen(ctx, M.slice(2), 0.9); pathOpen(ctx, M2.slice(2).reverse(), 0.9, false); ctx.closePath(); paperSh(ctx, 0.25); ctx.fill(); paperSh(ctx, 0); return; }
  // darker core and a lighter outer fringe of hairs
  ctx.strokeStyle = shade(SQC.dark, 0, 0.35); ctx.lineWidth = 3.2 * fl * SQS; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(tp[1].x, tp[1].y); for (let i = 2; i < n - 1; i++) ctx.lineTo(tp[i].x, tp[i].y); ctx.stroke();
  ctx.lineWidth = 0.75; const hairL = new Path2D(), hairD = new Path2D();
  for (let i = 1; i < n; i++) {
    const a = tp[i - 1], b = tp[i]; let dx = b.x - a.x, dy = b.y - a.y; const d = Math.hypot(dx, dy) || 1; dx /= d; dy /= d; const w = W0(i / (n - 1));
    for (const [sd, f, len, tilt] of SQ_TAILHAIR) {
      const px = lerp(a.x, b.x, f) - dy * sd * w * 0.92, py = lerp(a.y, b.y, f) + dx * sd * w * 0.92; const L2 = len * fl * SQS * (0.8 + i / n * 0.4);
      const ox = -dy * sd * Math.cos(tilt) + dx * Math.sin(tilt), oy = dx * sd * Math.cos(tilt) + dy * Math.sin(tilt);
      const P = (i + (sd > 0 ? 1 : 0)) % 3 ? hairL : hairD; P.moveTo(px, py); P.lineTo(px + ox * L2, py + oy * L2);
    }
  }
  ctx.strokeStyle = shade(SQC.tailLit, -wet * 0.3, 0.8); ctx.stroke(hairL); ctx.strokeStyle = shade(SQC.tail, -0.2 - wet * 0.3, 0.8); ctx.stroke(hairD);
}
function drawSquirrel(ctx, q, o = {}) {
  if (!q.visible) return;
  const P = q.P; if (!P) return; const wet = q.wet || 0, s = q.sp;
  const inDen = q.loc.k === 'd', den = SQNAV.den;
  if (inDen) { drawPeek(ctx, q); return; }
  // slipping into (or out of) the hollow: it shrinks into the dark of the hole
  const dk = q.denK > 0.01 ? q.denK : 0;
  if (dk) { ctx.save(); ctx.translate(den.x, den.y); ctx.scale(1 - 0.6 * dk, 1 - 0.6 * dk); ctx.translate(-den.x, -den.y); ctx.globalAlpha *= 1 - dk * 0.9; }
  const F = q.F * q.squash, sa = P.sa, sgn = Math.sign(F) || 1;
  // tail behind everything else
  if (!inDen) drawSquirrelTail(ctx, q, wet);
  ctx.save();
  ctx.translate(q.x + (q.barkOff || 0), q.y); ctx.rotate(sa * sgn); ctx.scale(F * SQS, SQS);
  const B = P.B, Ls = P.Ls, L = P.legs, col = (c, k = 0) => shade(c, k - wet * 0.3);
  // far legs
  const hindLeg = (Lg, far) => {
    const knee = sqIK(Lg.hip, Lg.heel, 10, 11, -1), k = far ? -0.35 : 0;
    if (!far) { // the big haunch
      const hx = (Lg.hip[0] + knee[0]) / 2, hy = (Lg.hip[1] + knee[1]) / 2; ctx.fillStyle = col(SQC.side, k - 0.02); ctx.beginPath(); ctx.ellipse(hx + 1, hy - 1, 8.5, 7, Math.atan2(knee[1] - Lg.hip[1], knee[0] - Lg.hip[0]), 0, TAU); paperSh(ctx, 0.3); ctx.fill(); paperSh(ctx, 0);
      ctx.fillStyle = col(SQC.lit, -0.05, 0.35); ctx.beginPath(); ctx.ellipse(hx + 2, hy - 4, 5, 2.6, -0.4, 0, TAU); ctx.fill();
    }
    sqLimb(ctx, far ? Lg.hip : knee, Lg.heel, far ? 3 : 2.6, 1.7, col(SQC.side, k - 0.1)); sqLimb(ctx, Lg.heel, Lg.toe, 1.7, 1.1, col(SQC.side, k - 0.15));
    if (!STORY.on) { ctx.strokeStyle = SQC.claw; ctx.lineWidth = 0.5; ctx.beginPath(); } if (!STORY.on) for (let j = 0; j < 3; j++) { ctx.moveTo(Lg.toe[0] + 0.5, Lg.toe[1] - 0.6 + j * 0.6); ctx.lineTo(Lg.toe[0] + 2.4, Lg.toe[1] + 0.4 + j * 0.4); } if (!STORY.on) ctx.stroke();
  };
  const foreLeg = (Lg, far) => {
    const el = sqIK(Lg.sh, Lg.paw, 7.5, 7.5, 1), k = far ? -0.35 : 0;
    sqLimb(ctx, Lg.sh, el, 2.4, 1.6, col(SQC.side, k - 0.05)); sqLimb(ctx, el, Lg.paw, 1.6, 1.2, col(SQC.side, k - 0.12));
    if (!STORY.on) { ctx.strokeStyle = SQC.claw; ctx.lineWidth = 0.45; ctx.beginPath(); } if (!STORY.on) for (let j = 0; j < 3; j++) { ctx.moveTo(Lg.paw[0] + 0.6, Lg.paw[1] - 0.6 + j * 0.6); ctx.lineTo(Lg.paw[0] + 2.2, Lg.paw[1] + j * 0.5); } if (!STORY.on) ctx.stroke();
  };
  hindLeg(L[1], true); foreLeg(L[3], true);
  // body
  const ar = -P.flex * 3.5, bel = P.sit * 1.5;
  const pts = [[-9.5, -0.5], [-7.5, -7.5], [Ls * 0.22, -10.5 - ar], [Ls * 0.6, -9.6 - ar * 0.6], [Ls * 0.93, -7.6], [Ls + 4.5, -3], [Ls + 3.6, 4.2], [Ls * 0.65, 8.4 + bel], [Ls * 0.22, 8.8 + bel], [-6, 6.5]].map(([u, v]) => B(u, v));
  const up = B(Ls * 0.45, -11), dn = B(Ls * 0.45, 9);
  const gr = ctx.createLinearGradient(up[0], up[1], dn[0], dn[1]); gr.addColorStop(0, col(SQC.back)); gr.addColorStop(0.42, col(SQC.side)); gr.addColorStop(0.7, col(SQC.side, 0.05)); gr.addColorStop(0.86, col(SQC.belly, -0.05)); gr.addColorStop(1, col(SQC.belly));
  ctx.beginPath(); pathClosed(ctx, pts, 1); ctx.fillStyle = gr; paperSh(ctx, 0.35); ctx.fill(); paperSh(ctx, 0);
  ctx.save(); ctx.clip();
  // a soft shadow low on the flank, light along the back
  const sp0 = B(Ls * 0.3, 7), sg = ctx.createRadialGradient(sp0[0], sp0[1], 1, sp0[0], sp0[1], 16); sg.addColorStop(0, 'rgba(50,18,6,0.28)'); sg.addColorStop(1, 'rgba(50,18,6,0)'); ctx.fillStyle = sg; ctx.fillRect(-60, -60, 120, 120);
  ctx.lineWidth = 0.45; ctx.lineCap = 'round'; const fl = new Path2D(), fd = new Path2D();
  for (const [uu, vv, len, lt] of SQ_FUR) { const p = B(uu * Ls, vv * 9), d = B(uu * Ls - len, vv * 9 + 0.6); (lt ? fl : fd).moveTo(p[0], p[1]); (lt ? fl : fd).lineTo(d[0], d[1]); }
  if (!STORY.on) { ctx.lineWidth = 0.34; ctx.strokeStyle = col(SQC.lit, 0, 0.32); ctx.stroke(fl); ctx.strokeStyle = col(SQC.dark, 0, 0.2); ctx.stroke(fd); }
  ctx.restore();
  if (!STORY.on) { ctx.strokeStyle = `rgba(255,214,160,${0.25 * (1 - W.night) * (1 - wet)})`; ctx.lineWidth = 1.4; ctx.beginPath(); pathOpen(ctx, pts.slice(1, 5), 0.9); ctx.stroke(); }
  // near legs
  hindLeg(L[0], false);
  // head
  drawSquirrelHead(ctx, q, P.head, P.ha, wet);
  foreLeg(L[2], false);
  ctx.restore();
  if (dk) ctx.restore();
  // what it holds
  if (q.held && !o.mirror) drawObj(ctx, q.held);
}
function drawSquirrelHead(ctx, q, h, ha, wet) {
  const s = q.sp, col = (c, k = 0, a = 1) => shade(c, k - wet * 0.3, a), ears = clamp(s.ears.y, -1, 1), jaw = clamp(s.jaw.y), lid = clamp(s.lid.y);
  ctx.save(); ctx.translate(h[0], h[1]); ctx.rotate(ha);
  const sniff = q.sniffT > 0 ? Math.sin(q.t * 40) * 0.35 : 0;
  // far ear, then the near one (both swing back when it is angry or afraid)
  const ear = (dx, k) => {
    ctx.save(); ctx.translate(-2.2 + dx, -6); ctx.rotate(-0.35 - ears * 0.45 * (ears < 0 ? 1.3 : 0.6));
    ctx.fillStyle = col(SQC.side, k); ctx.beginPath(); ctx.moveTo(-2.8, 1); ctx.quadraticCurveTo(-3.4, -5, -0.6, -9.5); ctx.quadraticCurveTo(2.2, -5, 2.6, 1); ctx.closePath(); ctx.fill();
    if (!k) { ctx.fillStyle = col(SQC.ear, 0, 0.8); ctx.beginPath(); ctx.moveTo(-1.6, 0); ctx.quadraticCurveTo(-1.9, -4.5, -0.6, -7.5); ctx.quadraticCurveTo(1, -4.5, 1.3, 0); ctx.closePath(); ctx.fill(); }
    // the ear tuft: a slim brush of darker hair rising from the tip
    ctx.fillStyle = col(SQC.tuft, k, 0.9); ctx.beginPath(); ctx.moveTo(-1.4, -8.4); ctx.quadraticCurveTo(-1.8, -11.5, -0.9, -14.2); ctx.quadraticCurveTo(0, -11.5, 0.3, -8.6); ctx.closePath(); ctx.fill();
    if (!STORY.on) ctx.strokeStyle = col(SQC.tuft, k, 0.8); ctx.lineWidth = 0.32; ctx.lineCap = 'round'; ctx.beginPath(); if (!STORY.on) for (const [dx, len, a] of [[-1, 4.8, -1.75], [-0.4, 5.4, -1.55], [0.1, 4.2, -1.35]]) { ctx.moveTo(dx - 0.4, -9); ctx.lineTo(dx - 0.4 + Math.cos(a) * len, -9 + Math.sin(a) * len); } ctx.stroke();
    ctx.restore();
  };
  ear(2.6, -0.35);
  // skull and muzzle
  const hp = [[-7.2, 0.5], [-6, -4.8], [-1.2, -7.2], [4.6, -6], [9.6, -2.8], [12.2, 0.2], [11.6, 2.4], [7.6, 3.8 + jaw * 2.2], [1.6, 6.2], [-4.4, 5]];
  ctx.beginPath(); pathClosed(ctx, hp, 1);
  const g = ctx.createLinearGradient(0, -7.5, 0, 6.5); g.addColorStop(0, col(SQC.back)); g.addColorStop(0.5, col(SQC.side, 0.02)); g.addColorStop(0.78, col(SQC.lit, 0.05)); g.addColorStop(1, col(SQC.belly)); ctx.fillStyle = g; paperSh(ctx, 0.3); ctx.fill(); paperSh(ctx, 0);
  ctx.save(); ctx.clip();
  ctx.fillStyle = col(SQC.belly, 0, 0.85); ctx.beginPath(); ctx.ellipse(6.5, 4.2, 6, 2.6, -0.15, 0, TAU); ctx.fill(); // pale cheek and chin
  ctx.strokeStyle = col(SQC.dark, 0, 0.3); ctx.lineWidth = 0.4; ctx.beginPath(); if (!STORY.on) for (let i = 0; i < 6; i++) { const x = -5 + i * 1.9, y = -5 + (i % 2) * 1.2; ctx.moveTo(x, y); ctx.lineTo(x - 2, y + 0.6); } ctx.stroke();
  ctx.restore();
  ear(0, 0);
  // mouth, jaw and nose
  ctx.strokeStyle = col(SQC.nose, 0, 0.7); ctx.lineWidth = 0.55; ctx.beginPath(); ctx.moveTo(11.8, 1.4); ctx.quadraticCurveTo(10.4, 2.8 + jaw * 1.5, 8.2, 3.1 + jaw * 2); ctx.stroke();
  if (jaw > 0.15) { ctx.fillStyle = 'rgba(60,20,16,0.85)'; ctx.beginPath(); ctx.ellipse(10.2, 2.6 + jaw, 1.4, 0.4 + jaw * 0.9, -0.2, 0, TAU); ctx.fill(); ctx.fillStyle = '#efe2b8'; ctx.fillRect(11.2, 1.6, 0.9, 1.2 + jaw * 0.6); }
  ctx.fillStyle = SQC.nose; ctx.beginPath(); ctx.ellipse(12 + sniff * 0.4, 0.3, 1.2, 0.95, 0.3, 0, TAU); ctx.fill(); ctx.fillStyle = 'rgba(255,255,255,0.45)'; ctx.beginPath(); ctx.arc(12.1, -0.1, 0.35, 0, TAU); ctx.fill();
  // whiskers
  ctx.strokeStyle = 'rgba(40,24,16,0.55)'; ctx.lineWidth = 0.3; ctx.beginPath(); if (!STORY.on) for (let i = 0; i < 4; i++) { const a = -0.35 + i * 0.24 + sniff * 0.1; ctx.moveTo(10.4, 1.2); ctx.quadraticCurveTo(10.4 + Math.cos(a) * 4, 1.2 + Math.sin(a) * 4 - 0.6, 10.4 + Math.cos(a) * 7.5, 1.2 + Math.sin(a) * 7.5); } ctx.stroke();
  // eye: a dark eye in a pale ring
  const ex = 3.6, ey = -2.4;
  ctx.fillStyle = col(SQC.ring, 0, 0.95); ctx.beginPath(); ctx.ellipse(ex, ey, 3.15, 2.85, -0.1, 0, TAU); ctx.fill();
  ctx.save(); ctx.beginPath(); ctx.ellipse(ex, ey, 2.4, 2.25, -0.1, 0, TAU); ctx.clip();
  const ig = ctx.createRadialGradient(ex + 0.4, ey - 0.5, 0.2, ex, ey, 2.4); ig.addColorStop(0, '#3a2216'); ig.addColorStop(0.6, SQC.eye); ig.addColorStop(1, '#000'); ctx.fillStyle = ig; ctx.fillRect(ex - 3, ey - 3, 6, 6);
  if (lid > 0.02) { ctx.fillStyle = col(SQC.side, -0.1); ctx.fillRect(ex - 3, ey - 3, 6, 5 * lid * 0.9); }
  ctx.restore();
  if (lid < 0.6) { ctx.fillStyle = 'rgba(255,255,255,0.9)'; ctx.beginPath(); ctx.arc(ex + 0.7, ey - 0.8, 0.6, 0, TAU); ctx.fill(); ctx.fillStyle = 'rgba(255,255,255,0.3)'; ctx.beginPath(); ctx.arc(ex - 0.6, ey + 0.7, 0.3, 0, TAU); ctx.fill(); }
  ctx.restore();
}
// only its head, looking out of the hollow
function drawPeek(ctx, q) {
  const k = clamp(q.peek); if (k < 0.05) return; const den = SQNAV.den;
  ctx.save(); ctx.beginPath(); ctx.ellipse(den.x, den.y, 9, 14, 0.05, 0, TAU); ctx.clip();
  const ha = q.lookA !== undefined ? clamp(q.lookA, -0.6, 0.6) : 0;
  ctx.translate(den.x - q.F * (1 - k) * 10, den.y + 3); ctx.scale(q.F * 0.92, 0.92);
  drawSquirrelHead(ctx, q, [-2, 0], ha, 0);
  ctx.restore();
}
