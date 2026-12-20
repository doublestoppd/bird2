// ---------- the player's hand ----------
// Seen from the back of the hand: the palm lies in the picture plane, fingers sit side by side,
// and flexing a finger folds it away from the viewer (it foreshortens) instead of bending sideways.
const FING = {
  index: { b: [30, -10.5], L: [16.5, 10.5, 8.5], w: [8.0, 7.2, 6.4], a: -0.06, sh: 0 },
  middle: { b: [31.5, -3.4], L: [18.5, 11.5, 9], w: [8.3, 7.5, 6.6], a: 0, sh: -0.04 },
  ring: { b: [30.5, 3.6], L: [17, 10.5, 8.5], w: [7.9, 7.1, 6.3], a: 0.05, sh: -0.08 },
  pinky: { b: [28, 10.2], L: [13, 8.5, 7.5], w: [6.9, 6.2, 5.6], a: 0.13, sh: -0.12 },
};
// finger flexion per joint; thumb: [in-plane angle, flex, aim at index tip, aim at middle tip]
const HPOSE = {
  relax: { index: [0.15, 0.22, 0.15], middle: [0.2, 0.25, 0.18], ring: [0.26, 0.3, 0.2], pinky: [0.32, 0.32, 0.22], thumb: [-0.45, 0.3, 0, 0], spread: [0.8] },
  perch: { index: [0.0, 0.04, 0.04], middle: [1.5, 1.45, 0.9], ring: [1.52, 1.45, 0.9], pinky: [1.55, 1.45, 0.9], thumb: [-0.12, 0.35, 0, 0], spread: [0.55] },
  pinch: { index: [0.55, 0.6, 0.45], middle: [1.1, 1.1, 0.8], ring: [1.35, 1.3, 0.9], pinky: [1.45, 1.3, 0.9], thumb: [-0.3, 0.2, 1, 0], spread: [0.7] },
  pet: { index: [0.08, 0.12, 0.1], middle: [0.1, 0.14, 0.1], ring: [0.55, 0.55, 0.4], pinky: [0.75, 0.65, 0.45], thumb: [-0.5, 0.25, 0, 0], spread: [0.8] },
  open: { index: [0.04, 0.06, 0.04], middle: [0.05, 0.07, 0.05], ring: [0.08, 0.1, 0.06], pinky: [0.12, 0.12, 0.08], thumb: [-0.75, 0.15, 0, 0], spread: [1.6] },
  // a beckoning 'come here': the other fingers tucked in, the index finger straight, then curling in, twice
  beckonOut: { index: [0.06, 0.1, 0.06], middle: [1.5, 1.45, 0.9], ring: [1.52, 1.45, 0.9], pinky: [1.55, 1.45, 0.9], thumb: [-0.1, 0.42, 0, 0], spread: [0.55] },
  beckonIn: { index: [1.05, 1.25, 0.95], middle: [1.5, 1.45, 0.9], ring: [1.52, 1.45, 0.9], pinky: [1.55, 1.45, 0.9], thumb: [-0.1, 0.42, 0, 0], spread: [0.55] },
};
const HSC = 1.12;
const HWRIST = [7, 0]; // where the sleeve meets the hand (it bends there)
// the outline of the back of the hand (hand-local units: the wrist at 0, the knuckles along x = 31..34)
const HPALM = [[0, -12.5], [17, -14.5], [31, -14], [34, -6], [34, 4], [31, 13.5], [18, 14.5], [0, 12.5]];
// its card: a warm, friendly paper tone (not a skin you could name) and a sleeve in a soft periwinkle with a paler cuff
const HAND_INK = { skin: '#f4c9ae', sleeve: '#9eabe0', cuff: '#c9d0f4' };
const HAND_TASKS = new Set(['visit', 'takeFood', 'steal', 'gift', 'solicit']); // a bird busy with the hand keeps it from withdrawing
const Hand = {
  ink: HAND_INK, present: false, vis: 0, x: 1100, y: 1300, tx: 1100, ty: 1300, vx: 0, vy: 0, speed: 0, acc: 0, holding: null, pose: 'relax', cur: null,
  stillT: 0, idleT: 0, lastInput: -99, drag: false, reach: null, surf: null, th: -PI / 2, sy: 1, snapT: -1, flip: 1, petT: 0, touchCD: 0, anchor: [0, 0], wr: [0, 0],
  init() { this.cur = JSON.parse(JSON.stringify(HPOSE.relax)); this.surf = new HandSurface(); },
  appear(x, y) { if (!this.present && this.vis < 0.2) { this.x = x + rnd(-10, 10); this.y = y + 70; this.vx = 0; this.vy = 0; this.vis = 0; this.th = -PI / 2; } this.present = true; this.lastInput = W.t; },
  input() { this.lastInput = W.t; },
  // o: an object to reach for; the reach keeps track of it if it rolls or is knocked while the hand is on its way
  reachTo(x, y, then, o) {
    // a hand left out of sight (the view has moved on) comes in afresh from below, rather than sweeping across the world
    if (this.present) { const [sx, sy] = toScreen(this.x, this.y), m = 80; if (sx < -m || sx > View.sw + m || sy < -m || sy > View.sh + m) { this.present = false; this.vis = 0; } }
    this.appear(x, y); const d = dist(this.x, this.y, x, y); this.reach = { x, y, t: 0, dur: clamp(0.25 + d / 900, 0.3, 0.85), x0: this.x, y0: this.y, then, o }; this.drag = false; },
  startDrag() { this.drag = true; this.reach = null; this.input(); },
  release(o) { if (this.holding === o) { this.holding = null; o.held = null; } },
  grabObj(o) { if (o.held && o.held !== this && o.held.release) o.held.release(o); o.held = this; o.bush = null; o.inJar = false; o.cached = 0; this.holding = o; o.release = (ob) => { if (this.holding === ob) this.holding = null; ob.held = null; }; o.droppedBy = 'hand'; Snd.click(o.x, o.y, 1800, 2, 0.02, 0.1); mind && mind.onHandTook(o); },
  catchObj(o) { if (this.holding) return; this.grabObj(o); },
  // v: the throw's velocity (the finger's flick, from the input code); without it, the hand's own
  letGo(throwIt, v) {
    const o = this.holding; if (!o) return; this.letGoT = W.t; this.holding = null; o.held = null; o.rest = false; o.droppedBy = 'hand'; o.dropT = W.t; o.dropY = o.y;
    const tv = v || [this.vx, this.vy], k = Math.min(1, 900 / (Math.hypot(tv[0], tv[1]) || 1)); /* (capped along its direction, so a hard flick keeps its aim) */
    o.vx = throwIt ? tv[0] * k : this.vx * 0.3; o.vy = throwIt ? tv[1] * k : this.vy * 0.3;
    if (throwIt) { Snd.swish(this.x, this.y, 1); for (const m of flockMinds()) m.onThrow(o); }
  },
  snap() { this.snapT = 0; },
  // tap on the hand itself
  tapSelf() {
    this.input();
    if (this.holding) {
      const o = this.holding;
      if (o.def.edible && Math.abs(this.x - Jar.x) < Jar.iw / 2 + 4 && this.y < Jar.rim + 4) { this.letGo(false); o.x = Jar.x; return; }
      this.letGo(false); return;
    }
    const [px, py] = this.pinchPoint();
    // tin
    if (Math.abs(px - Tin.x) < 26 && py > Tin.y - 50 && py < Tin.y + 6) { Tin.open(this); World_onSound && World_onSound('tin', Tin.x, Tin.y, 0.8, null); const t = spawn('treat', px, py); this.grabObj(t); for (const m of flockMinds()) m.cue('tin'); return; }
    // jar: tip it out
    if (Math.abs(px - Jar.x) < 32 && py > Jar.rim - 20 && py < Jar.base) { if (W.t - (this.letGoT || -9) > 1.5) Jar.reset(); return; } // a quick second tap after dropping something in isn't a request to tip it out
    // objects
    let best = null, bd = 22;
    for (const o of OBJS) { if (o.held || o.def.flies && !o.grounded) { if (!(o.def.flies && dist(o.x, o.y, px, py) < 16)) continue; } const d = dist(o.x, o.y, px, py) - o.r * 0.5; if (d < bd) { bd = d; best = o; } }
    if (best) { if (best.cached) { for (let i = 0; i < 4; i++) Parts.add({ kind: 'crumb', x: best.x, y: best.y, vx: rnd(-60, 60), vy: rnd(-120, -40), life: 1.2, c: '#4a3a26' }); } if (best.bush) Snd.pluck(best.x, best.y); this.grabObj(best); return; }
    // otherwise snap fingers
    this.snap();
  },
  pinchPoint() { return [this.x, this.y]; },
  update(dt) {
    const v = View;
    this.idleT = W.t - this.lastInput;
    const birdOn = FLOCK.some(f => f.b.surf === this._surf && f.b.grounded);
    // left alone, the hand withdraws after a while; not while a bird is on it or on its way to it (a still hand is what
    // they wait for). Anything it holds is put down first, where it is, rather than carried away out of the world.
    const wanted = birdOn || FLOCK.some(f => f.m && f.m.task && HAND_TASKS.has(f.m.task.name));
    if (wanted) this.wantT = W.t; /* (and once the bird has gone, it lingers a few seconds before it goes too) */
    if (this.present && !this.drag && !this.reach && this.idleT > (this.holding ? 30 : 18) && !wanted && W.t - (this.wantT || -99) > 8) { this.present = false; if (this.holding) this.letGo(false); }
    let tx = this.tx, ty = this.ty;
    if (this.reach) {
      const r = this.reach; if (r.o && !r.o.held && !r.o.removed) { r.x = r.o.x; r.y = r.o.y; } r.t += dt; const u = ease(clamp(r.t / r.dur)); tx = lerp(r.x0, r.x, u); ty = lerp(r.y0, r.y, u) - Math.sin(u * PI) * 20;
      if (r.t >= r.dur) { this.reach = null; this.tx = r.x; this.ty = r.y; if (r.then) r.then(); }
    } else if (!this.present) { ty = this.vis > 0 ? this.y + 30 : this.y; tx = this.x; } /* sinks away as it fades, then rests (out of sight) */
    else if (!this.drag) { tx = this.tx; ty = this.ty; }
    this.tx = tx; this.ty = ty;
    // ground collision for the fingertip
    const gy = supportBelow(tx, ty - 6).y; if (ty > gy - 2 && this.present) ty = gy - 2;
    const px = this.x, py = this.y, pvx = this.vx, pvy = this.vy;
    const k = this.drag ? 26 : this.reach ? 60 : 9;
    this.x = damp(this.x, tx, k, dt); this.y = damp(this.y, ty, k, dt);
    if (this.recoil > 0) { this.recoil = Math.max(0, this.recoil - dt * 4); this.x -= Math.cos(this.th) * this.recoil * 3; this.y -= Math.sin(this.th) * this.recoil * 3; }
    this.vx = (this.x - px) / Math.max(dt, 1e-3); this.vy = (this.y - py) / Math.max(dt, 1e-3);
    this.speed = damp(this.speed, Math.hypot(this.vx, this.vy), 14, dt);
    this.acc = damp(this.acc, Math.hypot(this.vx - pvx, this.vy - pvy) / Math.max(dt, 1e-3), 10, dt);
    if (this.speed < 18) this.stillT += dt; else this.stillT = 0;
    this.vis = this.present ? damp(this.vis, 1, 4, dt) : Math.max(0, this.vis - dt * 1.6);
    // pose
    let pose = 'relax';
    if (this.holding) pose = 'pinch';
    else if (this.snapT >= 0) { this.snapT += dt; const st = this.snapT; pose = (st > 0.14 && st < 0.32) || (st > 0.46 && st < 0.64) ? 'beckonIn' : 'beckonOut'; if (st >= 0.2 && st - dt < 0.2) { Snd.snap(this.x, this.y, 0.7); World_onSound && World_onSound('snap', this.x, this.y, 0.6, null); } if (st > 0.9) this.snapT = -1; } /* the call: a finger beckoning, twice */
    else if (this.petting > 0) pose = 'pet';
    else if (this.reach && this.present) pose = 'open'; // reaching in: the fingers open, ready
    else if ((this.stillT > 0.5 || birdOn) && this.present) pose = 'perch';
    this.pose = pose;
    const P = HPOSE[pose], kk = pose.startsWith('beckon') ? 22 : 7;
    for (const f in P) for (let i = 0; i < P[f].length; i++) this.cur[f][i] = damp(this.cur[f][i], P[f][i], kk, dt);
    if (!pose.startsWith('beckon')) this.perchK = damp(this.perchK || 0, pose === 'perch' ? 1 : 0, 5, dt); /* (beckoning keeps the hand as it was held: it only curls a finger) */
    // orientation: the arm comes from below the screen, from the side nearer the middle, so the hand (which reaches
    // away from it) keeps its body in view even at the edge of a narrow phone screen. It turns round only once the
    // fingertip is well past the middle (never while a bird is standing on it).
    const [hsx] = toScreen(this.x, this.y), mid = View.sw * 0.5, hys = View.sw * 0.1;
    if (!this.face) this.face = hsx > mid ? 1 : -1;
    if (!birdOn) { if (hsx > mid + hys) this.face = 1; else if (hsx < mid - hys) this.face = -1; }
    const ax = hsx - this.face * Math.max(130, View.sw * 0.22);
    const aw = toWorld(ax, View.sh + 260 * Math.max(1, View.sh / 800)); this.anchor[0] = damp(this.anchor[0] || aw[0], aw[0], 4, dt); this.anchor[1] = aw[1];
    const armA = Math.atan2(this.y - this.anchor[1], this.x - this.anchor[0]);
    const horiz = this.face > 0 ? 0 : PI;
    let thT = armA + wrapAng(horiz + (horiz ? 0.06 : -0.06) - armA) * this.perchK * 0.92; // (the short way round: never swinging down through the floor)
    if (this.holding) thT = armA + wrapAng(horiz + (horiz ? 0.5 : -0.5) - armA) * 0.5;
    this.th = dampAng(this.th, thT, 8, dt);
    const cth = Math.cos(this.th); if (Math.abs(cth) > 0.14) this.sy = cth < 0 ? -1 : 1; // (held while the hand points straight up, so it doesn't flicker from side to side)
    this.fk();
    // hold object at the pinch point
    if (this.holding) { const o = this.holding; o.x = this.pinch[0]; o.y = this.pinch[1] + o.r * 0.2; o.vx = this.vx; o.vy = this.vy; }
    // perch surface
    this._surf.update(this);
    // contacts with bird & objects
    this.touchCD -= dt; this.petting = Math.max(0, (this.petting || 0) - dt);
    if (this.present && this.vis > 0.8) this.contacts(dt); /* (not while it is still fading in from below the page) */
    if (this.present && dist(this.x, this.y, this.x, groundAt(this.x)) < 50) pushers.push({ x: this.x, y: this.y, r: 22, s: clamp(this.vx / 100, -1.5, 1.5) });
  },
  // forward kinematics in hand-local frame, then to world; contact point = index tip (or pinch)
  fk() {
    const c = this.cur, L = {}, spr = c.spread[0];
    for (const f in FING) {
      const F = FING[f]; let x = F.b[0], y = F.b[1], ph = 0; const a = F.a * spr; const pts = [[x, y]], cs = [];
      for (let i = 0; i < 3; i++) { ph += c[f][i]; const k = Math.cos(ph); cs.push(k); x += Math.cos(a) * F.L[i] * k; y += Math.sin(a) * F.L[i] * k; pts.push([x, y]); }
      pts.cs = cs; L[f] = pts;
    }
    { // thumb: lies along the side of the hand; can reach across to meet a fingertip
      const t = c.thumb, bx = 6, by = -12; const a = t[0], k1 = Math.cos(t[1]), k2 = Math.cos(t[1] * 1.4);
      const m = [bx + Math.cos(a) * 13 * k1, by + Math.sin(a) * 13 * k1]; let tip = [m[0] + Math.cos(a + 0.3) * 11 * k2, m[1] + Math.sin(a + 0.3) * 11 * k2];
      const aimI = t[2], aimM = t[3];
      if (aimI > 0.01 || aimM > 0.01) { const it = L.index[3], mt = L.middle[3]; const tg = [lerp(it[0], mt[0], aimM / (aimI + aimM + 1e-6)) - 1.5, lerp(it[1], mt[1], aimM / (aimI + aimM + 1e-6)) - 3.5]; const k = Math.min(1, aimI + aimM); tip = [lerp(tip[0], tg[0], k), lerp(tip[1], tg[1], k)]; }
      const mid = [lerp(bx, tip[0], 0.5) - 1, Math.min(lerp(by, tip[1], 0.5), by) - 4];
      L.thumb = [[bx, by], mid, tip];
    }
    const it = L.index[3], tt = L.thumb[2];
    const pk = this.holding || this.pose === 'pinch' ? 1 : 0;
    const bk = this.pose && this.pose.startsWith('beckon'), FI = FING.index, ai = FI.a * spr, LI = FI.L[0] + FI.L[1] + FI.L[2];
    const cl = pk ? [(it[0] + tt[0]) / 2, (it[1] + tt[1]) / 2] : bk ? [FI.b[0] + Math.cos(ai) * LI, FI.b[1] + Math.sin(ai) * LI] : it; /* (beckoning, the hand stays put while the finger curls: it is held by where the straight fingertip would be) */
    this.local = L;
    const ca = Math.cos(this.th), sa = Math.sin(this.th), sy = this.sy;
    const K = HSC; const toW = (p) => [(p[0] * ca - p[1] * sy * sa) * K, (p[0] * sa + p[1] * sy * ca) * K];
    const c0 = toW(cl); this.wr = [this.x - c0[0], this.y - c0[1]];
    this.toWorldL = (p) => { const q = toW(p); return [this.wr[0] + q[0], this.wr[1] + q[1]]; };
    this.pinch = this.toWorldL(cl);
    const iw = FING.index.w;
    this.indexTop = [this.toWorldL([L.index[0][0] + 3, L.index[0][1] - iw[0] / 2]), this.toWorldL([L.index[3][0] - 2, L.index[3][1] - iw[2] / 2])];
  },
  contacts(dt) {
    const tip = [this.x, this.y];
    // touching a bird? (whichever is under the fingertip)
    for (const f of FLOCK) {
      const b = f.b, m = f.m; if (!m) continue; const sc = (b.bs || B_SCALE) / B_SCALE;
      const parts = [['head', b.hx, b.hy, 11 * sc], ['body', b.cx, b.cy, 20 * sc]];
      let hit = null;
      for (const [n, x, y, r] of parts) { const d = dist(tip[0], tip[1], x, y); if (d < r + 4) { hit = { n, x, y, d }; break; } }
      if (!hit || b.surf === this._surf) continue;
      if (this.reach) break; /* reaching on its own (to where you tapped): passing a bird is not a touch, still less a poke */
      const rel = this.speed;
      if (rel > 380 && this.touchCD <= 0) { this.touchCD = 0.6; m.onPoke(hit.n, rel); }
      else if (rel > 6) { this.petting = 0.4; m.onStroke(withBird(b, () => this.whichPart(hit, b)), this.vx, this.vy, dt); }
      else m.onRest(hit.n, dt);
      break;
    }
    // pushing objects
    for (const o of OBJS) { if (o.held || o.bush || o.cached || o.def.flies) continue; const d = dist(tip[0], tip[1], o.x, o.y); if (d < o.r + 5 && this.speed > 20) { o.vx += this.vx * 0.15; o.vy += Math.min(0, this.vy * 0.1) - 10; o.rest = false; o.droppedBy = 'hand'; o.moved = W.t; } }
  },
  whichPart(hit, b = bird) {
    if (hit.n === 'head') return dist(this.x, this.y, b.hx, b.hy) < 7 ? 'head' : 'neck';
    const [lx, ly] = rot(...b.W2L(this.x, this.y), -b.sp.ba.y);
    if (lx < -18) return 'tail'; if (ly < -6) return lx > 6 ? 'neck' : 'back'; if (ly > 6) return 'breast'; return lx > 4 ? 'breast' : 'wing';
  },
  // ---------- drawing: a hand cut from card ----------
  // A paper puppet, like the animals: a few flat sheets of card (four fingers, the palm laid over their roots, the thumb,
  // a turned-back cuff), each casting a crisp shadow on the sheet beneath, the whole set on the page with the puppets'
  // cream cut edge and shadow. It ends in a short cuffed sleeve, cut off square: a disembodied paper hand, no arm. It
  // pops up like a paper piece when it comes and folds away when it goes. No outlines, nails, creases or highlights: shape and shadow do all the work.
  draw(ctx) {
    if (this.vis < 0.01 || !this.local) return;
    const ink = this.ink, K = HSC, L = this.local;
    // coming and going: slid along its sleeve, from (and back to) beyond the edge of the page
    const pv = this.toWorldL(HWRIST), ax = this.anchor[0] - pv[0], ay = this.anchor[1] - pv[1], al = Math.hypot(ax, ay) || 1, dx = ax / al, dy = ay / al;
    const ox = 0, oy = 0, pu = clamp(this.vis / 0.92), pop = pu >= 1 ? 1 : 0.55 + 0.45 * (1 - Math.pow(1 - pu, 3)) + Math.sin(pu * PI) * 0.08; /* it pops up like a paper piece, with a little overshoot; no fading, no arm */
    // turning over (the thumb changing sides) is a card flipping: it narrows to an edge and opens out mirrored
    if (this._dsy !== this.sy) { if (this._dsy !== undefined && this.vis > 0.5) this._flipT = W.t; this._dsy = this.sy; }
    const fl = this._flipT === undefined ? 1 : clamp((W.t - this._flipT) / 0.13), flk = fl < 1 ? 0.12 + 0.88 * fl * fl : 1;
    // down near the ground, a flat oval of shade beneath the fingers, as the animals have
    const pc = this.toWorldL([36, 0]), gy = supportBelow(pc[0], pc[1] - 4).y;
    const hg = gy - pc[1]; if (pop > 0.9 && hg < 70 && hg > -6) drawBirdShadow(ctx, pc[0], gy, Math.max(0, hg) * 3, 0.6);
    const z = View.z, dpr = View.dpr;
    // the hand itself, as a puppet: framed round everything it is made of (and whatever it is holding)
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; const grow = (p, r) => { x0 = Math.min(x0, p[0] - r); x1 = Math.max(x1, p[0] + r); y0 = Math.min(y0, p[1] - r); y1 = Math.max(y1, p[1] + r); };
    for (const f in L) for (const q of L[f]) grow(this.toWorldL(q), 8 * K);
    for (const q of HPALM) grow(this.toWorldL(q), 2);
    grow(pv, 22 * K); grow([pv[0] + dx * 34 * K, pv[1] + dy * 34 * K], 16 * K); /* (and its short sleeve) */
    const o = this.holding; if (o) grow([o.x, o.y], o.r + (o.def.len || 0) * 0.6 + 4);
    const cxp = (x0 + x1) / 2, cyp = (y0 + y1) / 2, M = 12 + Math.max(x1 - x0, y1 - y0) * 0.06;
    drawPuppet(ctx, x0 - M, y0 - M, x1 + M, y1 + M, g => {
      if (pop !== 1) { g.translate(cxp, cyp); g.scale(pop, pop); g.translate(-cxp, -cyp); }
      { /* a short sleeve: a stub of periwinkle card behind the cuff, cut off square, as a disembodied paper hand has */
        const w0 = 12.5 * K, w1 = 13.5 * K, s0 = 2 * K, E = 34 * K, nx = -dy, ny = dx, X = pv[0], Y = pv[1], p = new Path2D();
        p.moveTo(X + dx * s0 + nx * w0, Y + dy * s0 + ny * w0); p.lineTo(X + dx * E + nx * w1, Y + dy * E + ny * w1); p.lineTo(X + dx * E - nx * w1, Y + dy * E - ny * w1); p.lineTo(X + dx * s0 - nx * w0, Y + dy * s0 - ny * w0); p.closePath();
        g.fillStyle = this.ink.sleeve; g.fill(p); }
      this.drawSheets(g, pv, dx, dy, flk);
    });
  },
  drawSheets(g, pv, sdx, sdy, flk) {
    const ink = this.ink, L = this.local, W_ = this.toWorldL, K = HSC, cur = this.cur;
    // a sheet laid on the ones beneath: first its shadow, only where it falls on card, then the sheet itself
    const SH = 'rgba(70,46,80,0.3)';
    const lay = (paint, d) => { if (d) { g.save(); g.globalCompositeOperation = 'source-atop'; g.translate(1.2 * d, 2.6 * d); paint(SH); g.restore(); } paint(null); };
    const line = (pts, w, col, d, curve) => { const P = pts.map(W_), p = new Path2D(); p.moveTo(P[0][0], P[0][1]);
      if (curve) p.quadraticCurveTo(P[1][0], P[1][1], P[2][0], P[2][1]); else for (let i = 1; i < P.length; i++) p.lineTo(P[i][0], P[i][1]);
      lay(c => { g.strokeStyle = c || col; g.lineWidth = w * K; g.stroke(p); }, d); };
    g.lineCap = 'round'; g.lineJoin = 'round';
    g.save(); if (flk < 1) { const th = this.th; g.translate(pv[0], pv[1]); g.rotate(th); g.scale(1, flk); g.rotate(-th); g.translate(-pv[0], -pv[1]); } // (turning over)
    // the fingers, furthest first; one that is folded away shows its back, a shade deeper
    for (const f of ['pinky', 'ring', 'middle', 'index']) {
      const F = FING[f], c = cur[f], fold = clamp((c[0] + c[1] * 0.5) / 1.9);
      line(L[f], F.w[1] + 0.9, shade(ink.skin, -0.1 * fold - (f === 'pinky' || f === 'ring' ? 0.025 : 0)), f === 'pinky' ? 0 : 0.5);
    }
    // the palm, over the roots of the fingers: its top edge is the row of knuckles
    { const p = new Path2D(); pathClosed(p, HPALM.map(W_), 0.9); lay(c => { g.fillStyle = c || ink.skin; g.fill(p); }, 0.55); }
    // the thumb, laid along the top of the hand
    line(L.thumb, 9.4, shade(ink.skin, 0.03), 0.6, true);
    // anything held sits in the pinch, in front, where it can be seen
    if (this.holding) drawObj(g, this.holding);
    // the snap: three little cut slivers spring out from the fingers
    const st = this.snapT; if (this.pose === 'snapB' && st < 0.42) { const k = (st - 0.16) / 0.26, t = L.thumb[2], m = L.middle[3], c = [(t[0] + m[0]) / 2, (t[1] + m[1]) / 2];
      for (const a of [-2.35, -1.75, -1.15]) { const r0 = 11 + 9 * k, r1 = r0 + 6 * (1 - k) + 1.5; line([[c[0] + Math.cos(a) * r0, c[1] + Math.sin(a) * r0], [c[0] + Math.cos(a) * r1, c[1] + Math.sin(a) * r1]], 2.4, ink.cuff, 0.5); } }
    g.restore();
    // the cuff: a turned-back band where the sleeve ends, square to the sleeve, hiding the bend of the wrist
    { const [wx, wy] = pv, nx = -sdy, ny = sdx, a = -3 * K, b = 9 * K, h = 15.5 * K, r = 4 * K;
      const P = (s, t) => [wx + sdx * s + nx * t, wy + sdy * s + ny * t];
      const q = new Path2D(); const C = [P(a, -h), P(a, h), P(b, h), P(b, -h)]; q.moveTo((C[0][0] + C[1][0]) / 2, (C[0][1] + C[1][1]) / 2);
      for (let i = 0; i < 4; i++) { const A = C[(i + 1) % 4], B = C[(i + 2) % 4]; q.arcTo(A[0], A[1], B[0], B[1], r); } q.closePath();
      lay(c => { g.fillStyle = c || ink.cuff; g.fill(q); }, 0.7); }
  },
};
class HandSurface { // the extended index finger as a perch
  constructor() { this.id = 'hand'; this.kind = 'hand'; this.mat = 'hand'; this.dynamic = true; this.r = 4; this.x0 = 0; this.x1 = 0; this.a = [0, 0]; this.b = [0, 0]; this.active = false; this.y = 0; }
  update(h) {
    const [p, q] = h.indexTop; const a = p[0] < q[0] ? p : q, b = p[0] < q[0] ? q : p;
    this.a = a; this.b = b; this.x0 = a[0] + 3; this.x1 = b[0] - 3; this.y = (a[1] + b[1]) / 2;
    this.active = h.present && h.perchK > 0.6 && !h.holding && Math.abs(b[1] - a[1]) < 14 && (b[0] - a[0]) > 18;
    if (!this.active && h.perchK < 0.3) for (const f of FLOCK) if (f.b.surf === this) f.b.fallOff();
  }
  top(x) { if (x < this.x0 - 2 || x > this.x1 + 2) return null; const t = clamp((x - this.a[0]) / ((this.b[0] - this.a[0]) || 1)); return lerp(this.a[1], this.b[1], t); }
  slope() { return (this.b[1] - this.a[1]) / ((this.b[0] - this.a[0]) || 1); }
  thick() { return 4; }
  onLand(b) { const f = memberOf(b); if (f && f.m) f.m.onPerchHand(); Hand.y += 5 * ((b.bs || B_SCALE) / B_SCALE); } /* the finger gives a little under the bird's weight, and eases back */
}
Object.defineProperty(Hand, 'surf', { get() { return this._surf && this._surf.active ? this._surf : null; }, set(v) { this._surf = v; } });
