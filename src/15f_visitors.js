// ---------- visitors: small songbirds that drop in for a while and move on ----------
// Three species, each its own shape, posture, flight and song:
//  - the goldcap, a plump little yellow finch with a black cap and wings, a stubby pink bill and a bouncing flight. It comes
//    in small flocks, clings to flower heads (bending them) and picks seeds, and twitters as it goes.
//  - the emberwren, a round little red-breasted bird with a cocked tail and a thin curved bill. It hops on the ground
//    flicking leaves aside for grubs, raids the berry bush and sings a liquid, falling warble.
//  - the sootwing, a slim upright glossy-black flycatcher with a long forked tail and red eyes. It watches from high
//    perches, sallies out after insects, wags its tail, and is bold enough to chase the much bigger jays.
// They come and go by day. They are wary: of the hand, of the squirrel, of sudden noise and of the jays, who chase them
// off food and away from the nest; small birds in turn scold a perched jay, and the sootwing harries one in the air.
// A very still finger may get a visitor landing on it. The jays hear their songs and sometimes mimic them.

const VSPEC = {
  goldcap: { k: 1.45, weight: 0.42, flock: [2, 4], speed: 230, flight: 'bound', post: -0.35, shy: 0.65, song: 'goldcap', perches: 'low', handPerch: true, range: 1200, mobs: false,
    col: { body: '#f1cf2b', belly: '#f7e58a', back: '#d9b51e', cap: '#161616', wing: '#1c1c1c', bar: '#f2f0e4', tail: '#1a1a1a', bill: '#e7b49c', leg: '#c9a08a', eye: '#121212' } },
  emberwren: { k: 1.4, weight: 0.33, flock: [1, 2], speed: 200, flight: 'whirr', post: -0.15, shy: 0.5, song: 'emberwren', perches: 'brush', handPerch: true, range: 700, mobs: true,
    col: { head: '#d4322a', breast: '#e04a33', belly: '#ecd2bd', back: '#5c3c30', wing: '#4b3027', bar: '#2c1b14', tail: '#553529', bill: '#2a2320', leg: '#b28a6e', eye: '#140d0b', ring: '#f3e6d8' } },
  sootwing: { k: 1.4, weight: 0.25, flock: [1, 1], speed: 300, flight: 'agile', post: -0.95, shy: 0.3, song: 'sootwing', perches: 'high', handPerch: false, range: 1000, mobs: true,
    col: { body: '#17191f', sheen: '#3c4a78', vent: '#e8ebef', wing: '#101217', tail: '#121419', bill: '#0e0f12', leg: '#1d1f24', eye: '#c02a26' } },
};
const VISITORS = [];
let VIS_ID = 1;
// how busy small birds are through the day: a burst of feeding just after sunrise, a midday lull, a smaller burst before
// dusk; and how much they sing: a dawn chorus, little at midday, a short evening bout (W.dayT: sunrise .24, noon .5, sunset .75)
const vBell = (d, m, w) => Math.exp(-(((d - m) / w) ** 2));
function vActivity(d = W.dayT) { return 0.5 + 0.9 * vBell(d, 0.32, 0.06) + 0.45 * vBell(d, 0.66, 0.05); }
function vSongRate(d = W.dayT) { return 0.22 + 1.5 * vBell(d, 0.29, 0.05) + 0.4 * vBell(d, 0.7, 0.04); }

// where each kind likes to sit
function visitorSpots(kind) {
  const S = SURFMAP, L = [];
  const on = (s, x) => { if (s && x >= s.x0 + 2 && x <= s.x1 - 2 && s.top(x) !== null && standable(x, s)) L.push({ surf: s, x }); };
  if (kind === 'high') { on(S.post, 3205); for (const x of [3310, 3420, 3530]) on(S.wall, x); on(S.stump, 990); on(S.fall, 2430); on(S.log, 2800); on(S.log, 3120);
    for (const s of TREE.perches) { on(s, s.x0 + 14); on(s, s.x1 - 14); } on(S.bush, 1254); }
  if (kind === 'low') { for (const f of FLOWERS) if (!isWater(f.x) && !(f.x > 1120 && f.x < 1390)) L.push({ flower: f }); /* (not the flowers hidden behind the berry bush: a bird on one would seem to stand on nothing) */ on(S.bush, 1215); on(S.bush, 1290); for (let i = 0; i < 4; i++) { const x = meadowX(); on(GROUND, x); } }
  if (kind === 'brush') { on(S.bush, 1205); on(S.bush, 1254); on(S.bush, 1300); on(S.log, 2850); on(S.log, 3050); on(S.stump, 980); for (const x of [1120, 1180, 1340, 1400, 2700, 2750]) on(GROUND, x); }
  return L;
}
function flowerHead(f) { // where a flower's head is now (it bends under a bird's weight)
  const k = f.stiff || 1, by = groundAt(f.x) + 2, a = f.lean + windAt(f.x) * 0.3 * k * (0.7 + 0.3 * Math.sin(W.t * 2 + f.ph)) + f.b + (f.load || 0) * k; // (a sunflower's thick stalk bends less)
  return [f.x + Math.sin(a) * f.h, by - Math.cos(a) * f.h];
}

class Visitor {
  constructor(kind, x, y, group) {
    this.id = VIS_ID++; this.kind = kind; this.S = VSPEC[kind]; this.C = this.S.col; this.group = group;
    this.x = x; this.y = y; this.vx = 0; this.vy = 0; this.F = x < W.w / 2 ? 1 : -1; this.mode = 'fly'; this.perch = null; this.t = rnd(9); this.fear = 0;
    this.flapPh = rnd(1); this.wing = 1; this.head = 0; this.peck = 0; this.tailK = 0; this.bill = 0; this.puff = 0; this.hop = 0; this.held = null;
    this.stay = group && group.stay ? group.stay + rnd(-6, 6) : rnd(130, 300); this.leaving = false; this.task = null; this.taskName = ''; this.boundT = rnd(1); this.lookX = 0;
    this.dt = 1 / 60; this.goal = null; this.bvy = 0; this.bobV = 0; this.boundP = rnd(0.56, 0.7);
  }
  get cx() { return this.x; } get cy() { return this.y - 7 * this.S.k; }
  get headPt() { const k = this.S.k; return [this.x + this.F * 6 * k, this.y - 12 * k]; }
  // ---- the body ----
  perchPos(p) {
    if (p.flower) return flowerHead(p.flower);
    if (p.hand) { const s = Hand.surf; if (!s) return null; const x = lerp(s.x0, s.x1, p.u); const t = s.top(x); return t === null ? null : [x, t]; }
    const t = p.surf.top(p.x); return t === null ? null : [p.x, t];
  }
  land(p) { this.mode = 'perch'; this.perch = p; this.vx = this.vy = this.bvy = this.bobV = 0; if (p.flower) p.flower.load = (p.flower.load || 0) + 0.35 * this.F; pushers.push({ x: this.x, y: this.y, r: 14, s: 0.4 }); }
  takeoff() { if (this.perch && this.perch.flower) this.perch.flower.load = (this.perch.flower.load || 0) - 0.35 * this.F; this.mode = 'fly'; this.perch = null; this.vy = this.bvy = -60; this.bobV = 0; }
  update(dt) {
    this.t += dt; this.dt = dt; this.stay -= dt; this.fear = Math.max(0, this.fear - dt * 0.07);
    this.peck = damp(this.peck, 0, 9, dt); this.bill = damp(this.bill, 0, 10, dt); this.puff = damp(this.puff, 0, 4, dt); this.hop = Math.max(0, this.hop - dt);
    // tails: the flycatcher dips its long tail now and then, irregularly (not on a metronome); the wren holds its tail cocked
    // and flicks it up sharply every so often, more when it is uneasy
    const perched = this.mode === 'perch';
    if (this.kind === 'sootwing') { if (perched && chance(dt * 0.45)) this.tailK = 1; else this.tailK = damp(this.tailK, 0, 8, dt); }
    else if (this.kind === 'emberwren') { if (perched && chance(dt * (0.5 + this.fear * 2))) this.tailK = 1; else this.tailK = damp(this.tailK, perched ? 0.6 : 0.15, 4, dt); }
    // goldfinch flocks keep in touch on the wing with a twittering flight call, in time with their bounds
    if (!perched && this.kind === 'goldcap' && this.closed && chance(dt * 1.4)) visitorCall(this, 'flight');
    if (this.mode === 'perch') {
      const p = this.perchPos(this.perch); if (!p) { this.takeoff(); }
      else { this.x = p[0]; this.y = p[1]; if (this.perch.flower) this.perch.flower.load = damp(this.perch.flower.load || 0, 0.35 * this.F, 3, dt); }
      this.wing = damp(this.wing, 0, 12, dt);
    }
    if (this.task) { const cur = this.task; let r; try { r = cur.next(); } catch (e) { console.error('visitor', e); r = { done: true }; } if (r.done && this.task === cur) { this.task = null; this.taskName = ''; } } /* (a task may hand over to another one) */
    else this.decide();
  }
  // steer toward a point, flapping in the species' own style; true when there
  stepFly(tx, ty, dt, slow) {
    const fl = this.S.flight, dx = tx - this.x, dy = ty - this.y, d = Math.hypot(dx, dy), sp = this.S.speed * (slow ? 0.6 : 1) * (this.fear > 0.5 ? 1.3 : 1);
    if (d < Math.max(3, sp * dt * 1.2)) { this.x = tx; this.y = ty; this.bobV = 0; this.closed = false; return true; }
    const arrive = clamp(d / 70, 0.25, 1); let dvx = dx / d * sp * arrive, dvy = dy / d * sp * arrive;
    // well away from the target a finch or a flycatcher cruises a little higher; a wren keeps low and direct
    if (d > 160 && dy > -40 && fl !== 'whirr') dvy -= 60;
    const k = fl === 'agile' ? 7 : fl === 'whirr' ? 6 : 4.5;
    // a finch's bounding flight: a burst of wingbeats lifts it, then it shuts its wings and falls through a shallow arc, over
    // and over (about 1.5 bounds a second), so its path dips and rises by about a body length
    let bob = 0;
    if (fl === 'bound' && d > 60) { this.boundT += dt; const c = 0.42, ph = (this.boundT % this.boundP) / this.boundP; this.closed = ph < c;
      bob = (this.closed ? lerp(-1, 1, ph / c) : lerp(1, -1, (ph - c) / (1 - c))) * 150 * Math.min(1, d / 180); }
    else this.closed = false;
    this.bobV = damp(this.bobV, bob, 16, dt);
    this.vx = damp(this.vx, dvx, k, dt); this.bvy = damp(this.bvy, dvy, k, dt); this.vy = this.bvy + this.bobV;
    this.x += this.vx * dt; this.y += this.vy * dt;
    const floor = Math.min(groundAt(this.x), isWater(this.x) ? W.waterY : 1e9) - 3; if (this.y > floor && ty < floor - 2) { this.y = floor; this.vy = this.bvy = Math.min(0, this.bvy); this.bobV = Math.min(0, this.bobV); }
    if (Math.abs(this.vx) > 15) this.F = sign(this.vx);
    this.flapPh += dt * (this.closed ? 0 : this.S.flight === 'agile' ? 15 : this.S.flight === 'whirr' ? 20 : 17); this.wing = damp(this.wing, this.closed ? 0.05 : 1, 20, dt);
    return false;
  }
  // ---- small routines (generators, one step per frame) ----
  *wait(s) { const e = this.t + s; while (this.t < e) yield; }
  *flyTo(p, slow) {
    if (this.mode === 'perch') this.takeoff(); this.goal = p;
    const t0 = this.t; for (let n = 0; this.t - t0 < 45; n++) { const q = this.perchPos(p); if (!q) return false; if (this.stepFly(q[0], q[1], this.dt, slow)) { this.land(p); return true; } yield; }
    return false;
  }
  *flyPoint(x, y) { if (this.mode === 'perch') this.takeoff(); this.goal = null; const t0 = this.t; for (let n = 0; this.t - t0 < 50; n++) { /* limited by time, not frames: on a 120 Hz screen a frame count ran out half way */ if (this.stepFly(x, y, this.dt)) return true; yield; } return false; }
  *hopTo(x) { // short hops along a surface (never onto another bird's toes)
    const p = this.perch; if (!p || !p.surf || p.hand) return;
    for (let n = 0; n < 12 && Math.abs(x - p.x) > 2; n++) {
      const nx = p.x + clamp(x - p.x, -10, 10); if (!standable(nx, p.surf) || this.crowded(nx, p.surf.top(nx), 9)) return; this.F = sign(nx - p.x) || this.F;
      const x0 = p.x; this.hop = 0.16; const e = this.t + 0.16; while (this.t < e) { const u = 1 - (e - this.t) / 0.16; p.x = lerp(x0, nx, u); yield; } p.x = nx; yield* this.wait(rnd(0.05, 0.25));
    }
  }
  *pecks(n, tx, ty) { for (let i = 0; i < n; i++) { if (tx !== undefined) this.F = sign(tx - this.x) || this.F; this.peck = 1; this.lookX = 0; yield* this.wait(rnd(0.12, 0.3)); if (chance(0.3)) this.lookX = rnd(-1, 1); } } /* head up between pecks to look round */
  // vigilance: the head flicks about a couple of times a second, the whole bird turns round now and then (by time, not per frame)
  *look(s) { const e = this.t + s; while (this.t < e) { const k = this.dt * (1 + this.fear * 2); if (chance(k * 0.45)) this.F = -this.F; if (chance(k * 2.5)) this.lookX = rnd(-1, 1); yield; } }
  wary(x, y) { const h = this.threat; return h && W.t - h.t < 25 && dist(h.x, h.y, x, y) < 220; } // near where it was frightened just now
  crowded(x, y, r) { for (const v of VISITORS) if (v !== this && v.mode === 'perch' && Math.abs(v.x - x) < r && Math.abs(v.y - y) < r) return true; return false; }
  *sing() { this.puff = 1; const d = visitorSong(this.S.song, Snd.ok ? Snd.t() + 0.02 : 0, this.x, this.y, 1); for (const f of FLOCK) if (f.m && dist(f.b.cx, f.b.cy, this.x, this.y) < 700) f.b.voice.hear(this.S.song, 0.5); const e = this.t + d; while (this.t < e) { this.bill = 0.6 + 0.4 * Math.sin(this.t * 40); this.puff = 1; yield; } }
  *chip(n = 2) { for (let i = 0; i < n; i++) { visitorCall(this, 'chip'); this.bill = 1; yield* this.wait(rnd(0.15, 0.3)); } }
  // ---- what to do next ----
  decide() {
    const S = this.S, sp = this.kind;
    if (this.stay < 0 || W.dayT > (this.group ? this.group.bed : 0.73) || W.rain > 0.55 || this.fear > 0.9) return this.start('leave', this.runLeave());
    // a visitor already in the air settles first
    if (this.mode === 'fly') return this.start('settle', this.runSettle());
    const r = Math.random(), lead = this.flockLead();
    // a finch strays from its flock only briefly: it flies to rejoin the others
    if (lead && lead.mode === 'perch' && Math.abs(lead.x - this.x) > (sp === 'goldcap' ? 200 : 450) && chance(0.85)) return this.start('join', this.runJoin(lead)); /* (a wren pair keeps in touch more loosely) */
    if (this.socialMove()) return; /* (another party's food calls, or a party of another kind to keep company with) */
    // scold a jay sitting close by, if there are friends about (wrens and flycatchers mob; finches just keep away)
    const jay = nearestJay(this.x, this.y), friends = VISITORS.filter(v => v !== this && dist(v.x, v.y, this.x, this.y) < 220).length;
    if (S.mobs && jay && jay.d < 180 && jay.f.b.grounded && (friends || sp === 'sootwing') && chance(0.4) && this.t - (this.mobT || -99) > 25) { this.mobT = this.t; return this.start('mob', this.runMob(jay.f)); }
    if (sp === 'sootwing' && jay && !jay.f.b.grounded && jay.d < 260 && chance(0.3)) return this.start('harry', this.runHarry(jay.f));
    { const hl = clamp(vHandLike(this.kind)); if (S.handPerch && Hand.surf && Hand.speed < 8 && Hand.stillT > 2.5 - hl * 1.5 && dist(Hand.x, Hand.y, this.x, this.y) < 500 + hl * 300 && this.fear < 0.15 + hl * 0.15 && chance(0.25 + hl * 0.5)) return this.start('hand', this.runHand()); } /* (sooner, from further, once the hand has fed their kind) */
    const food = this.foodNear(); if (food && chance(0.6)) return this.start('food', this.runFood(food));
    if (r < 0.14 && this.t - (this.drankT || -99) > 60 && Math.min(Math.abs(this.x - W.wx0), Math.abs(this.x - W.wx1)) < S.range) { this.drankT = this.t; return this.start('drink', this.runDrink()); }
    if (sp === 'goldcap') { if (r < 0.55) return this.start('seeds', this.runSeeds()); }
    if (sp === 'emberwren') { if (r < 0.3 && Math.abs(this.x - 1254) < S.range && Bush.anchors.some(a => a.berry && !a.berry.removed && !a.berry.held)) return this.start('berries', this.runBerries());
      if (r < 0.62) return this.start('forage', this.runGround()); if (r < 0.75 && chance(vSongRate())) return this.start('song', this.runSongPost()); }
    if (sp === 'sootwing') { if (r < 0.6) return this.start('sally', this.runSally()); }
    if (r < 0.8) return this.start('move', this.runMove());
    return this.start('perch', this.runPerch());
  }
  start(name, gen) { this.taskName = name; this.task = gen; }
  flockLead() { const g = this.group, l = g && g.lead; return l && l !== this && VISITORS.includes(l) && !l.leaving ? l : null; }
  foodNear() { let best = null, bd = 260; for (const o of OBJS) { if (!o.def.edible || o.held || o.cached || o.inJar || o.bush || o.removed || o.r > 4.5 || o.def.alive || o.inWater) continue; const d = dist(o.x, o.y, this.x, this.y); if (d < bd && vSafe(o.x, o.y)) { bd = d; best = o; } } return best; }
  pickSpot(near, ok) { const L = visitorSpots(this.S.perches); if (!L.length) return null; let best = null, bs = -1e9;
    const jf = FLOCK.map(f => vJayFear(this, f)), hl = clamp(vHandLike(this.kind)), still = Hand.present && Hand.speed < 30, own = this.group || vPop(this.kind), KO = KNOW.m[relKey(own)], KP = this.group && KNOW.m[vPop(this.kind)];
    for (const p of L) { const q = this.perchPos(p); if (!q || ok && !ok(q)) continue; let s = rnd(0, 200) - Math.abs(q[0] - (near ?? this.x)) * 0.8;
      if (VISITORS.some(v => { if (v === this) return false; const g = v.mode === 'fly' && v.goal ? v.perchPos(v.goal) : v.perch ? [v.x, v.y] : null; return g && Math.abs(g[0] - q[0]) < 16 && Math.abs(g[1] - q[1]) < 16; })) continue; // never on top of another, nor where one is about to land
      for (let i = 0; i < FLOCK.length; i++) { const f = FLOCK[i], d = dist(f.b.cx, f.b.cy, q[0], q[1]); if (d < 130 + jf[i] * 220) s -= 300 + jf[i] * 700; } /* (a jay that has chased them is given a wide berth) */
      if (Hand.present) { const d = dist(Hand.x, Hand.y, q[0], q[1]); if (d < 150) s -= 400 * (1 - hl); if (hl > 0.25 && still && d < 320) s += 170 * hl; } /* (a hand that has fed them: they land nearer) */
      s += vKnowSum(KO, q[0], q[1], 110) * 320 + vKnowSum(KP, q[0], q[1], 110) * 140; /* good places they know of (food), and bad (danger) */
      if (sqNear(q[0], q[1], 130)) s -= 300; if (this.wary(q[0], q[1])) s -= 900;
      if (s > bs) { bs = s; best = p; } }
    return best; }
  *runSettle() { // a party flies in to the place the first of them chose; the others land close round it
    const g = this.group, d = g && g.dest, lead = this.flockLead();
    const dq = d && this.perchPos(d), p = dq && g.lead === this && !this.settled ? d : this.pickSpot(dq && !this.settled ? dq[0] + rnd(-70, 70) : lead ? lead.x + rnd(-80, 80) : undefined, q => Math.abs(q[0] - this.x) < 1400);
    this.settled = true; if (p) yield* this.flyTo(p); else yield* this.flyPoint(this.x, this.y - 30); }
  *runJoin(lead) { const p = this.pickSpot(lead.x + rnd(-60, 60), q => Math.abs(q[0] - lead.x) < 160); if (p) yield* this.flyTo(p); }
  *runMove() { const lead = this.flockLead(), p = lead ? this.pickSpot(lead.x + rnd(-110, 110), q => Math.abs(q[0] - lead.x) < 200) : this.pickSpot(this.x + rnd(-400, 400)); if (p) yield* this.flyTo(p); yield* this.runPerch(); } /* (one of a flock moves about within it; only the leader wanders off, and the rest follow) */
  *runPerch() {
    const e = this.t + rnd(4, 12);
    while (this.t < e) { const r = Math.random();
      if (r < 0.25) yield* this.look(rnd(0.8, 2)); else if (r < 0.4) { this.peck = -0.7; yield* this.wait(0.5); } // preen
      else if (r < 0.55 && this.fear < 0.3 && chance(0.6 * vSongRate())) yield* this.sing();
      else if (r < 0.65 && this.perch && this.perch.surf && !this.perch.hand) yield* this.hopTo(this.x + rnd(-20, 20));
      else yield* this.wait(rnd(0.4, 1.2)); }
  }
  // leaving: by the nearer edge of the world when it is close, otherwise up over the trees and away, out of sight above the
  // page (the view never shows the sky above y 160). A party goes together, the same way, a little apart.
  *runLeave() { this.leaving = true; const g = this.group; if (this.mode === 'perch') this.takeoff();
    if (g && !g.out) { vMerge(g); const v = View, onv = Math.abs(this.x - v.cx) < v.hw && Math.abs(this.y - v.cy) < v.hh, edge = this.x < W.w - this.x ? -1 : 1;
      const side = Math.min(this.x, W.w - this.x) < 900 ? edge : onv ? (this.x < v.cx ? -1 : 1) : chance(0.5) ? -1 : 1, near = Math.min(this.x, W.w - this.x) < 900;
      g.out = { side, x: near ? (side < 0 ? -140 : W.w + 140) : this.x + side * rnd(650, 950), y: near ? rnd(250, 380) : rnd(30, 80) }; if (!g.leaving && (g.lead === this || this.fear < 0.75)) g.leaving = W.t; } /* (one bird bolting alone does not take the party; its leader going, or the time to go, does) */
    const o = g ? g.out : { x: this.x < W.w / 2 ? -140 : W.w + 140, y: 300 }, ox = g && g.lead !== this ? rnd(-40, 40) : 0, oy = g && g.lead !== this ? rnd(-25, 25) : 0, x0 = this.x, y0 = this.y;
    for (const st = this.t; this.t - st < 40;) { if (this.stepFly(o.x + ox, o.y + oy, this.dt)) break; // once above the trees and out of view it is away
      if (this.y < 420 && dist(this.x, this.y, x0, y0) > 250 && !onScreen(this.x, this.y, 40)) break; yield; }
    this.gone = true; }
  *runFlee(fx, fy) { // away from a threat, to the nearest cover on that side, not far; badly scared ones leave
    const away = sign(this.x - fx) || (chance(0.5) ? 1 : -1); visitorCall(this, 'alarm');
    if (this.fear > 0.75) { this.stay = 0; this.start('leave', this.runLeave()); return; }
    if (this.mode === 'perch') { this.takeoff(); this.vy = this.bvy = -110; this.vx = away * 80; } /* a flushed bird bursts up and away at once */
    const ok = (q, r) => sign(q[0] - fx) === away && sign(q[0] - this.x) !== -away && dist(q[0], q[1], fx, fy) > 140 && Math.abs(q[0] - this.x) < r; // onward, never back past the threat
    const p = this.pickSpot(this.x + away * rnd(120, 320), q => ok(q, 520)) || this.pickSpot(this.x + away * 320, q => ok(q, 700)); if (p) yield* this.flyTo(p); else yield* this.flyPoint(this.x + away * 160, Math.min(this.y, groundAt(this.x)) - 90);
  }
  *runFood(o) {
    const s = o.x < 0 ? null : supportBelow(o.x, o.y - 2); if (!s) return;
    const taken = x => this.crowded(x, o.y, 12) || VISITORS.some(v => v !== this && v.mode === 'fly' && v.goal && v.goal.surf === s.s && Math.abs(v.goal.x - x) < 10);
    let side = sign(this.x - o.x) || 1, x = o.x + side * 7 * this.S.k; if (taken(x)) { side = -side; x = o.x + side * 7 * this.S.k; } /* the other side if a flockmate has this one */
    if (!standable(x, s.s) || taken(x)) return;
    yield* this.flyTo({ surf: s.s, x }); if (o.removed || o.held) return; this.F = sign(o.x - this.x) || this.F;
    yield* this.pecks(rndi(3, 6), o.x); if (o.removed || o.held) return;
    if (dist(o.x, o.y, this.x, this.y) < 18 * this.S.k) { if (o.droppedBy === 'hand' || o.fromHand) vFed(this, 'ate the ' + o.type + ' the hand dropped'); removeObj(o); this.foodCall(o.x, o.y, 0.7); for (let i = 0; i < 3; i++) Parts.add({ kind: 'crumb', x: o.x, y: o.y, vx: rnd(-30, 30), vy: rnd(-50, -10), life: 1, c: '#d8c690' }); }
    yield* this.look(rnd(1, 2));
  }
  *runSeeds() { // cling to flower heads and pick the seeds
    for (let i = 0; i < rndi(2, 4); i++) {
      const lead = this.flockLead(), c = lead ? lead.x : this.x; // feed alongside the rest of the flock
      const fl = FLOWERS.filter(f => !isWater(f.x) && !(f.x > 1120 && f.x < 1390) && Math.abs(f.x - c) < (lead ? 260 : 450) && Math.abs(f.x - this.x) < 600 && !this.wary(f.x, groundAt(f.x) - f.h) && !this.crowded(...flowerHead(f), 24) && !VISITORS.some(v => v !== this && (v.perch && v.perch.flower === f || v.mode === 'fly' && v.goal && v.goal.flower === f)) && vSafe(...flowerHead(f))); if (!fl.length) return;
      const f = pick(fl); if (!(yield* this.flyTo({ flower: f }))) return;
      for (let k = 0, n = rndi(7, 15); k < n; k++) { this.peck = 1; if (chance(0.3)) Parts.add({ kind: 'crumb', x: this.x + this.F * 4, y: this.y - 2, vx: rnd(-20, 20), vy: rnd(-30, 0), life: 0.8, c: '#e8e0b0' }); yield* this.wait(rnd(0.3, 0.7)); if (chance(0.15 / (1 + this.mixed() * 0.4))) yield* this.look(0.6); } /* (in a mixed party, more eyes: it looks up less) */
      this.foodCall(this.x, this.y, 0.4);
      if (chance(0.25 * vSongRate())) yield* this.sing();
    }
  }
  *runGround() { // hop through the grass, flick leaves aside, now and then pull up a grub
    const x0 = clamp(this.x + rnd(-250, 250), 200, W.w - 200); if (isWater(x0) || !standable(x0, GROUND) || !vSafe(x0, groundAt(x0)) || this.wary(x0, groundAt(x0)) || this.crowded(x0, groundAt(x0), 14)) return;
    yield* this.flyTo({ surf: GROUND, x: x0 });
    for (let i = 0; i < rndi(4, 9); i++) {
      yield* this.hopTo(this.x + rnd(-30, 30)); if (!this.perch || this.perch.surf !== GROUND) return;
      if (chance(0.5)) { this.peck = 1; Parts.add({ kind: 'leaf', x: this.x + this.F * 6, y: this.y - 1, vx: -this.F * rnd(30, 70), vy: -rnd(40, 80), a: rnd(TAU), av: rnd(-8, 8), ph: rnd(TAU), life: 6, c: pick(['#9a6a32', '#b88a3a', '#7a5a2a']) }); yield* this.wait(0.3); }
      else yield* this.pecks(rndi(1, 3), this.x + this.F * 8);
      if (chance(0.15)) { this.held = 'grub'; yield* this.wait(0.6); this.held = null; this.bill = 1; yield* this.wait(0.3); }
      if (this.tailK < 0.9) this.tailK = 1;
    }
  }
  *runBerries() { // flutter up to the bush and take a berry
    const an = Bush.anchors.filter(a => a.berry && !a.berry.removed && !a.berry.held && a.berry.ripe > 0.6); if (!an.length) return;
    const a = pick(an), o = a.berry; yield* this.flyPoint(o.x - this.F * 6, o.y + 3);
    if (o.removed || o.held) return; this.peck = 1; yield* this.wait(0.25); Snd.pluck(o.x, o.y); removeObj(o); a.berry = null; this.held = 'berry'; this.foodCall(o.x, o.y, 0.5);
    const p = this.pickSpot(this.x); if (p) yield* this.flyTo(p); yield* this.wait(0.5); this.held = null; this.bill = 1; yield* this.wait(0.4);
  }
  *runSally() { // watch from a high perch; dart out after a passing insect and back
    if (!this.perch || this.perch.flower || this.perch.surf === GROUND) { const p = this.pickSpot(this.x); if (p) yield* this.flyTo(p); }
    const home = this.perch && { ...this.perch }; const e = this.t + rnd(8, 20);
    while (this.t < e) {
      yield* this.look(rnd(1, 3));
      const c = Ambient.critters().find(c => dist(c.x, c.y, this.x, this.y) < 260 && c.y < groundAt(c.x) - 8);
      if (c && chance(0.5)) { yield* this.flyPoint(c.x, c.y); this.bill = 1; Snd.click(this.x, this.y, 3000, 6, 0.01, 0.12); if (dist(c.x, c.y, this.x, this.y) < 14) { c.x = chance(0.5) ? -900 : W.w + 900; c.tx = c.x; if (home) KNOW.note(this.group || vPop(this.kind), 'food', home.surf ? home.x : this.x, this.perchPos(home) ? this.perchPos(home)[1] : this.y, 0.4); } if (home) yield* this.flyTo(home); } /* (a good perch for hunting from) */
      else if (home && chance(0.15)) { // a gnat too small to see: out in a short loop, a twist and a snap of the bill, and back to the same perch
        const hx = this.x, hy = this.y, ix = hx + rnd(50, 140) * (chance(0.5) ? 1 : -1), iy = Math.min(hy - rnd(-10, 70), groundAt(ix) - 30);
        yield* this.flyPoint(ix, iy); this.F = -this.F; this.bill = 1; Snd.click(this.x, this.y, 3000, 6, 0.01, 0.12); this.closed = false;
        for (const e = this.t + 0.12; this.t < e;) { this.flapPh += this.dt * 15; this.wing = 1; yield; } /* the turn at the catch, wings open */
        yield* this.flyTo(home); }
      else if (chance(0.25 * vSongRate())) yield* this.sing();
    }
  }
  *runDrink() { // a sip at the pond's edge
    const side = Water.ice > 0.02 ? false : chance(0.5); let x = side ? W.wx0 + 4 : W.wx1 - 4; for (let k = 0; k < 30; k++) { const d = waterDepth(x); if (d > 0.5 && d < 3) break; x += (side ? 1 : -1) * 2; } /* (in a freeze, at the spring's open corner) */
    if (Water.ice > 0.02 && Water.iceAt && Water.iceAt(x)) return;
    const sx = x - (side ? 1 : -1) * 6; if (!standable(sx, GROUND)) return; yield* this.flyTo({ surf: GROUND, x: sx }); this.F = side ? 1 : -1;
    for (let i = 0; i < rndi(2, 4); i++) { this.peck = 1; yield* this.wait(0.25); Water.ripple(x, 0.15); this.peck = -0.4; yield* this.wait(0.45); }
  }
  *runSongPost() { // a wren sings from an exposed perch: up onto a stump, log, fence or the top of the bush, tail cocked, a bout of songs
    const p = this.pickSpot(this.x, q => Math.abs(q[0] - this.x) < 450 && q[1] < groundAt(q[0]) - 12); if (p) yield* this.flyTo(p); if (!this.perch) return;
    for (let i = 0, n = rndi(3, 6); i < n && this.fear < 0.3; i++) { this.tailK = 1; yield* this.sing(); yield* this.look(rnd(2.5, 6) / Math.max(0.6, vSongRate())); }
  }
  *runMob(f) { // scold a jay sitting too close: chip, flick, edge nearer, back off
    const e = this.t + rnd(4, 8); SIG.emit('scold', this.x, this.y - 8, this, { about: 'jay', s: 0.5, data: { at: f.b } }); for (const v of VISITORS) if (v !== this && v.kind === this.kind && dist(v.x, v.y, this.x, this.y) < 250 && !v.task) v.start('mob', v.runMob(f));
    while (this.t < e && FLOCK.includes(f)) { this.F = sign(f.b.cx - this.x) || this.F; yield* this.chip(rndi(2, 4)); this.wing = 0.5; if (f.m) { f.m.lockGaze(visitorHead(this), 1, 1); f.m.e.anger = clamp(f.m.e.anger + 0.03); } yield* this.wait(rnd(0.3, 0.7)); if (this.perch && this.perch.surf && chance(0.4)) yield* this.hopTo(this.x + sign(f.b.cx - this.x) * 12); }
  }
  *runHarry(f) { // the sootwing chases a flying jay, diving at its back
    visitorCall(this, 'alarm'); const e = this.t + rnd(2.5, 4.5);
    while (this.t < e && FLOCK.includes(f) && !f.b.grounded) { const [hx, hy] = [f.b.cx - f.b.F * 8, f.b.cy - 14]; this.stepFly(hx, hy, this.dt); if (this.mode === 'perch') this.takeoff();
      if (dist(this.x, this.y, hx, hy) < 16 && chance(0.05)) { visitorCall(this, 'chip'); if (f.m) { f.m.e.surprise = 0.6; f.m.e.anger = clamp(f.m.e.anger + 0.1); f.b.sp.crest.kick(8); } } yield; }
    const p = this.pickSpot(this.x); if (p) yield* this.flyTo(p);
  }
  *runHand() { // land on a very still finger for a moment
    const s = Hand.surf; if (!s) return; const u = rnd(0.3, 0.7); if (!(yield* this.flyTo({ hand: true, u }))) return;
    const t0 = this.t, e = this.t + rnd(3, 8); while (this.t < e && Hand.surf && Hand.speed < 30) { if (chance(this.dt * 0.6)) this.F = -this.F; if (chance(this.dt * 1.2)) this.peck = 0.5; if (chance(this.dt * 2)) this.lookX = rnd(-1, 1); yield; }
    if (this.t - t0 > 2.5 && Hand.speed < 30) vFed(this, 'sat calmly on the finger', 0.06);
    if (Hand.speed >= 30) { this.fear = clamp(this.fear + 0.4); REL.add(vPop(this.kind), 'hand', { fear: 0.1, like: -0.08 }, 'shaken off the finger'); } const p = this.pickSpot(this.x); if (p) yield* this.flyTo(p);
  }
  // ---- reacting to danger (every frame, interrupts whatever it is doing) ----
  sense(dt) {
    if (this.leaving && this.taskName === 'leave') return;
    let threat = null, s = 0, tj = null;
    if (Hand.present) { const d = dist(Hand.x, Hand.y, this.x, this.y), hl = clamp(vHandLike(this.kind)); if (!(this.perch && this.perch.hand) && !(this.taskName === 'hand' && Hand.speed < 30) && (d < 45 * (1 - hl * 0.5) || (d < 130 && Hand.speed > 110 + hl * 120))) { threat = [Hand.x, Hand.y, 'hand']; s = d < 45 ? 0.6 : 0.4; } } /* (a hand that has fed them may come closer) */
    for (const f of FLOCK) { const d = dist(f.b.cx, f.b.cy, this.x, this.y), chasing = f.m && f.m.task && f.m.task.name === 'chaseVisitor' && f.m.chaseV === this;
      if (this.taskName === 'harry' || (this.taskName === 'mob' || this.taskName === 'mobOwl') && d > 35) continue;
      const closing = ((f.b.vx || 0) * (this.x - f.b.cx) + (f.b.vy || 0) * (this.y - f.b.cy)) / Math.max(d, 1); // how fast it is coming this way
      if (d < 26 || (chasing && d < 110) || (d < 70 && closing > 60) || (d < 110 && closing > 200)) { threat = [f.b.cx, f.b.cy, 'jay ' + Math.round(d) + ' v' + Math.round(Math.hypot(f.b.vx || 0, f.b.vy || 0))]; s = Math.max(s, chasing ? 0.45 : 0.3); tj = f; this.chasedBy = chasing; } }
    if (typeof SQ !== 'undefined' && SQ && SQ.visible) { const d = dist(SQ.x, SQ.y, this.x, this.y); if (d < 70 && (SQ.gaitK > 0.3 || d < 35)) { threat = [SQ.x, SQ.y, 'squirrel']; s = Math.max(s, 0.35); tj = null; } }
    if (threat) { this.cause = threat[2]; this.threatJay = tj; this.scare(threat[0], threat[1], s); return; }
    if (this.socialSense(dt)) return; /* what it hears from the others, the jays it keeps clear of, the owl */
    if (this.S.mobs && this.mode === 'perch' && !['mob', 'flee', 'leave', 'hand'].includes(this.taskName) && this.fear < 0.5 && this.t - (this.mobT || -99) > 25) { const j = nearestJay(this.x, this.y);
      if (j && j.d < 170 && j.f.b.grounded && (this.kind === 'sootwing' || VISITORS.some(v => v !== this && dist(v.x, v.y, this.x, this.y) < 220)) && chance(dt * 0.35)) { this.mobT = this.t; this.start('mob', this.runMob(j.f)); return; } }
    if (this.kind === 'sootwing' && this.taskName !== 'harry' && this.fear < 0.4 && this.t - (this.harryT || -99) > 30) { const j = nearestJay(this.x, this.y);
      if (j && !j.f.b.grounded && j.d < 220 && chance(dt * 1.5)) { this.harryT = this.t; this.start('harry', this.runHarry(j.f)); } }
  }
  scare(x, y, s, hop = 0) {
    if (this.taskName === 'flee' || this.taskName === 'leave') return;
    this.fear = clamp(this.fear + s * (0.35 + this.S.shy * 0.45)); this.start('flee', this.runFlee(x, y)); this.threat = { x, y, t: W.t }; // and keeps clear of that spot for a while
    this.scared(x, y, s, hop); /* its alarm goes out to everyone; the party remembers the place, and the jay */
    for (const v of VISITORS) if (v !== this && dist(v.x, v.y, this.x, this.y) < 200 && v.taskName !== 'flee' && v.taskName !== 'leave') { v.fear = clamp(v.fear + s * 0.2); v.cause = 'flockmate'; v.start('flee', v.runFlee(x, y)); v.threat = this.threat; } // the flock goes up together
    for (const f of FLOCK) if (f.m && dist(f.b.cx, f.b.cy, this.x, this.y) < 500) f.m.onVisitorAlarm(this.x, this.y); // and the jays take note
  }
}
const sqNear = (x, y, r) => typeof SQ !== 'undefined' && SQ && SQ.visible && dist(SQ.x, SQ.y, x, y) < r;
const vSafe = (x, y) => !FLOCK.some(f => dist(f.b.cx, f.b.cy, x, y) < 95) && !(Hand.present && dist(Hand.x, Hand.y, x, y) < 130) && !sqNear(x, y, 110);
const visitorHead = v => ({ get x() { return v.headPt[0]; }, get y() { return v.headPt[1]; } });
function nearestJay(x, y) { let best = null, bd = 1e9; for (const f of FLOCK) { if (f.role === 'leaver') continue; const d = dist(f.b.cx, f.b.cy, x, y); if (d < bd) { bd = d; best = f; } } return best ? { f: best, d: bd } : null; }

// ---- the visitors among the others: what they hear, what they learn, whom they keep clear of ----
// A party listens to everyone's alarms (its own kind's, the other small birds', the jays', the squirrel's: SIG), weighing
// each by what it is about and who gave it; several in a short while and it gives the place up and leaves early. It
// remembers (KNOW, per party while it is here, and for its kind as a whole, a little, between visits) where it fed well
// and where it came to grief, and goes back to the good places; it keeps a wide berth of a jay that has chased it (REL, by
// that jay); its food calls draw the others, and a party of another kind keeps company with it: a mixed flock, with more
// eyes, so each looks up a little less. A hand that has fed its kind is let come nearer, and they come back sooner and
// land closer to it. An owl found sitting by day is mobbed: chips and flicking wings from close by, the others come to
// join in, and then they scatter, and keep away from that tree.
let VGROUP_N = 0;
const vA = k => (/^[aeiou]/.test(k) ? 'an ' : 'a ') + k; // (for the chronicle)
const vPop = k => 'pop:' + k; // (the kind as a whole: what parties of it learn and pass on)
const vHandLike = k => REL.get(vPop(k), 'hand').like;
const vKnowSum = (L, x, y, r) => { if (!L) return 0; let s = 0; for (const e of L) if ((e.what === 'food' || e.what === 'danger') && Math.abs(e.x - x) < r && Math.abs(e.y - y) < r) s += e.v * Math.exp(-(W.t - e.t) / 1500); return s; };
const vJayFear = (v, f) => { const k = jayKey(f); return Math.max(v.group ? REL.get(v.group, k).fear : 0, REL.get(vPop(v.kind), k).fear * 0.6); }; // (jays by the same names the squirrel uses: 'jay:main', ...)
const vAbout = c => !c ? null : /^jay|avoids/.test(c) ? 'jay' : c === 'hand' ? 'hand' : c === 'squirrel' ? 'squirrel' : /owl/.test(c) ? 'owl' : /^sound/.test(c) ? 'sound' : /^heard /.test(c) ? c.slice(6) || null : null;
const V_DIET = { goldcap: ['seeds', 'feeder', 'sunflower'], emberwren: ['berries', 'worms'], sootwing: ['gnats', 'midges'] }; // (what a plenty signal from the ecology means to each)
const V_HEAR = ['alarm', 'scold', 'flee', 'hunt', 'food'], V_DANGER = { owl: 1, hawk: 1, 'cat-like': 1, cat: 1, hand: 0.55, jay: 0.45, squirrel: 0.4, sound: 0.3 };
function vFed(v, note, k = 0.15) { const r = REL.add(vPop(v.kind), 'hand', { like: k, fam: 0.15 }, note); if (v.group) REL.add(v.group, 'hand', { like: k }, note);
  socCount('vis.fedByHand'); chronicle(v.kind + ' #' + v.id + ' ' + note + ' → its kind\'s liking for the hand ' + r.like.toFixed(2)); vSave(v.kind); }
// the party's own knowledge passes to its kind when it leaves (and is kept, lightly, for next time); a new party starts from it
function vMerge(g) { const L = KNOW.m[relKey(g)]; if (L) for (const e of L) if (Math.abs(e.v) > 0.1) KNOW.note(vPop(g.kind), e.what, e.x, e.y, e.v * 0.8, 'flock'); vSave(g.kind); }
function vForget(g) { if (!g.out) vMerge(g); const k = relKey(g); delete KNOW.m[k]; for (const r in REL.m) if (r.startsWith(k + '>')) delete REL.m[r]; } // (a party gone for good: what it knew lives on in its kind)
function vInherit(g) { const L = KNOW.m[vPop(g.kind)]; if (L) for (const e of L) if (Math.abs(e.v) > 0.15) KNOW.note(g, e.what, e.x, e.y, e.v * 0.9, 'kind'); }
function vSave(kind) { try { if (typeof MEM === 'undefined' || !MEM) return; const L = (KNOW.m[vPop(kind)] || []).filter(e => Math.abs(e.v) > 0.15).sort((a, b) => Math.abs(b.v) - Math.abs(a.v)).slice(0, 10);
  (MEM.vpop || (MEM.vpop = {}))[kind] = { hand: +clamp(vHandLike(kind), -1, 1).toFixed(2), k: L.map(e => [e.what, Math.round(e.x), Math.round(e.y), +e.v.toFixed(2)]) }; } catch (e) { } }
function vLoad() { try { const P = typeof MEM !== 'undefined' && MEM && MEM.vpop; if (!P || typeof P !== 'object') return; for (const kind in P) { if (!VSPEC[kind] || !P[kind] || typeof P[kind] !== 'object') continue; const o = P[kind];
  if (Number.isFinite(o.hand)) REL.get(vPop(kind), 'hand').like = clamp(o.hand * 0.7, -1, 1); /* (time apart blurs it) */
  if (Array.isArray(o.k)) for (const e of o.k.slice(0, 10)) if (Array.isArray(e) && (e[0] === 'food' || e[0] === 'danger') && [1, 2, 3].every(i => Number.isFinite(e[i]))) KNOW.note(vPop(kind), e[0], e[1], e[2], clamp(e[3], -1, 1) * 0.7 / 0.6, 'past'); } } catch (e) { } }
Object.assign(Visitor.prototype, {
  mixed() { let n = 0; for (const v of VISITORS) if (v.kind !== this.kind && v.mode === 'perch' && Math.abs(v.x - this.x) < 170 && Math.abs(v.y - this.y) < 120) n++; return n; },
  // a fright of its own: an alarm call into the world (relayed calls die out after a couple of hops), and the party
  // remembers the place, and which jay it was
  scared(x, y, s, hop) { const about = vAbout(this.cause), g = this.group, own = g || vPop(this.kind);
    if (hop < 2) SIG.emit('alarm', this.x, this.y - 8, this, { about, s: clamp(s * 1.6, 0.3, 1), life: 5, data: { hop } });
    if (!hop) { KNOW.note(own, 'danger', this.x, this.y, -clamp(s * 2, 0.3, 1)); if (g) vAlarmLoad(g, s * (about === 'jay' && !this.chasedBy ? 0.6 : 1.1), about); }
    if (this.threatJay && about === 'jay') { const f = this.threatJay, r = REL.add(own, jayKey(f), { fear: this.chasedBy ? 0.25 : 0.08, fam: 0.1 }, this.chasedBy ? 'chased us' : 'came at us'); REL.add(vPop(this.kind), jayKey(f), { fear: this.chasedBy ? 0.08 : 0.03 });
      socCount('vis.jayScare'); if (this.chasedBy && r.fear > 0.45 && !r.told) { r.told = 1; chronicle(vA(this.kind) + ' party has learnt to fear ' + jayKey(f) + ' (fear ' + r.fear.toFixed(2) + ') after being chased at x=' + Math.round(this.x)); } this.threatJay = null; }
    if (about === 'hand' && !hop) REL.add(vPop(this.kind), 'hand', { fear: 0.08, like: -0.05 }, 'frightened'); },
  socialSense(dt) {
    this.lsT = (this.lsT ?? rnd(0.3)) - dt; if (this.lsT > 0) return false; this.lsT = rnd(0.25, 0.35);
    if (['flee', 'leave'].includes(this.taskName)) { this.sigT = W.t; return false; }
    // a jay it has learnt to fear, settling close by: it slips away, quietly
    if (this.mode === 'perch' && !['mob', 'mobOwl', 'hand', 'avoid'].includes(this.taskName) && this.t > (this.avoidT || 0)) for (const f of FLOCK) { const fr = vJayFear(this, f); if (fr < 0.4 || f.role === 'leaver' || !f.b.grounded) continue;
      if (dist(f.b.cx, f.b.cy, this.x, this.y) < 70 + 130 * fr) { this.avoidT = this.t + 20; socCount('vis.avoidJay'); if (chance(0.2)) chronicle(this.kind + ' #' + this.id + ' quietly moves off as ' + jayKey(f) + ' settles near (fear ' + fr.toFixed(2) + ')');
        const away = sign(this.x - f.b.cx) || 1; this.start('avoid', this.runGoTo(this.x + away * rnd(150, 260), 120)); return true; } }
    // the owl, found sitting by day
    const O = typeof OWL !== 'undefined' ? OWL : null;
    if (O && O.here && O.mode === 'perch' && W.night < 0.7 && !this.owlFound && this.taskName !== 'mobOwl') { const d = dist(O.x, O.y - 20, this.x, this.y);
      if (d < 280 && chance(0.25 * (1 - d / 320) * (O.taskName === 'sit' ? 0.6 : 1.2))) { this.owlFound = true; KNOW.note(this.group || vPop(this.kind), 'danger', O.x, O.y, -1); socCount('vis.foundOwl');
        chronicle(this.kind + ' #' + this.id + ' finds the owl on ' + (O.perch ? O.perch.surf.id : '?') + ' at x=' + Math.round(O.x) + ' (dayT ' + W.dayT.toFixed(3) + '): mobbing call'); SIG.emit('scold', O.x, O.y - 30, this, { about: 'owl', s: 1, life: 10 });
        if (this.fear < 0.7) { this.start('mobOwl', this.runMobOwl()); return true; } } }
    return this.listen();
  },
  listen() {
    const L = SIG.near(this.x, this.y, 460, V_HEAR, 2), g0 = this.group; let best = null, bi = 0, food = null, mob = null;
    for (const g of L) { if (g.t <= (this.sigT || 0) || g.from === this) continue; const mate = g.from && g.from.group && g.from.group === g0;
      if (g.kind === 'food') { if (g.from === 'eco' ? (V_DIET[this.kind] || []).includes(g.about) : !mate && g.from !== this) food = g; continue; }
      if (g.about === 'owl' && (g.kind === 'scold' || g.kind === 'alarm') && O_HERE()) { mob = g; continue; }
      if (mate && g.kind === 'alarm') continue; // (a flockmate's fright already took the party up with it)
      if (g.data && g.data.hop >= 2) continue;
      const ck = callerKey(g.from), base = V_DANGER[g.about] ?? 0.5, w = ck === this.kind ? 1 : VSPEC[ck] ? 0.85 : ck.startsWith('jay') ? 0.75 : ck === 'squirrel' ? 0.6 : 0.5;
      const I = base * w * (g.s ?? 1) * (0.4 + 0.6 * clamp(1 - dist(g.x, g.y, this.x, this.y) / 460)) * (g.kind === 'scold' ? 0.5 : 1) * (g.about === 'hand' ? 1 - clamp(vHandLike(this.kind)) * 0.7 : 1);
      if (I > bi) { bi = I; best = g; this.heardCk = ck; } }
    this.sigT = W.t;
    if (mob && this.fear < 0.6 && this.t - (this.mobOwlT || -99) > 60 && dist(OWL.x, OWL.y, this.x, this.y) < 700 && !['mobOwl', 'mob', 'flee'].includes(this.taskName) && chance(this.S.mobs ? 0.8 : 0.5)) {
      socCount('vis.joinMobOwl'); this.start('mobOwl', this.runMobOwl()); return true; }
    if (best && bi > 0.12) { const g = best, ck = this.heardCk; socCount('vis.heard.' + (VSPEC[ck] ? (ck === this.kind ? 'own' : 'other') : ck.split(':')[0]));
      if (this.group) vAlarmLoad(this.group, bi, g.about, ck);
      if (bi > 0.3 && this.taskName !== 'mobOwl' && this.taskName !== 'mob') { this.cause = 'heard ' + (g.about || 'alarm'); if (ck !== this.kind) socCount('vis.eavesdropFlee'); this.scare(g.x, g.y, bi * 0.6, (g.data && g.data.hop || 0) + 1); return true; }
      this.fear = clamp(this.fear + bi * 0.35); return false; }
    if (food && this.mode === 'perch' && !this.task) this.foodHeard = { g: food, t: this.t };
    else if (food) this.foodHeard = { g: food, t: this.t };
    return false;
  },
  foodCall(x, y, s) { const g = this.group; if (g && W.t - (g.callT || -99) < 25) return; if (g) g.callT = W.t;
    SIG.emit('food', x, y, this, { about: this.kind, s, life: 10 }); KNOW.note(g || vPop(this.kind), 'food', x, y, 0.5); socCount('vis.foodCall'); },
  // keeping company: the food calls of another party, or a party of another kind feeding nearby
  socialMove() {
    const g = this.group, lead = this.flockLead(); if (lead && lead !== this) return null; // (the leader decides for the party; the rest follow it)
    const fh = this.foodHeard; this.foodHeard = null;
    if (fh && this.t - fh.t < 8 && chance(0.55)) { const tg = fh.g, d = Math.abs(tg.x - this.x); if (d > 60 && d < 700) { const eco = tg.from === 'eco', other = !eco && tg.from && tg.from.kind && tg.from.kind !== this.kind;
      socCount(eco ? 'vis.followPlenty' : 'vis.followFoodCall'); if (other) chronicle(vA(this.kind) + ' party follows ' + vA(tg.from.kind) + '\'s food call to x=' + Math.round(tg.x) + ' (a mixed flock forms)');
      this.start('join', this.runGoTo(tg.x, 140)); return true; } }
    // (the finches are the core of a mixed flock: the others join them; a finch party only now and then goes to the others)
    if (this.t - (this.assocT || -99) > 90 && chance(this.kind === 'goldcap' ? 0.08 : 0.3) && !(g && W.t - (g.joinedT || -99) < 120)) { this.assocT = this.t; let best = null, bd = 750;
      for (const v of VISITORS) { if (v.kind === this.kind || v.mode !== 'perch' || v.leaving || (v.group && v.group.lead !== v) || v.taskName === 'join') continue; const d = Math.abs(v.x - this.x); if (d < bd && d > 220) { bd = d; best = v; } }
      if (best && best.group) best.group.joinedT = W.t; /* (the party joined stays put: no going back and forth) */
      if (best) { socCount('vis.mixedJoin'); chronicle(vA(this.kind) + ' party goes to keep company with the ' + best.kind + 's at x=' + Math.round(best.x) + ' (mixed flock)'); this.start('join', this.runGoTo(best.x, 150)); return true; } }
    return null;
  },
  *runGoTo(x, r) { const p = this.pickSpot(x + rnd(-r * 0.5, r * 0.5), q => Math.abs(q[0] - x) < r); if (p) yield* this.flyTo(p); yield* this.runPerch(); },
  // mobbing the owl: in close, chipping and flicking, the others coming in; then they scatter
  *runMobOwl() { const O = OWL; this.mobOwlT = this.t; socCount('vis.mobOwl'); if (!O.here) return;
    const p = this.pickSpot(O.x, q => { const d = dist(q[0], q[1], O.x, O.y - 20); return d > 50 && d < 200; }); if (!p) { this.owlFound = true; return; }
    yield* this.flyTo(p); const e = this.t + rnd(5, 10); this.owlFound = true;
    while (this.t < e && O.here && O.taskName !== 'leave') { this.F = sign(O.x - this.x) || this.F; yield* this.chip(rndi(3, 5)); this.wing = 0.6; this.tailK = 1; this.puff = 0.6;
      if (dist(O.x, O.y, this.x, this.y) < 260) { O.mobbed += 0.35; O.look = { x: this.x, y: this.y }; O.lookUntil = O.t + 1; }
      if (chance(0.35)) SIG.emit('scold', this.x, this.y - 8, this, { about: 'owl', s: 0.8, life: 8 }); yield* this.wait(rnd(0.3, 0.8)); }
    KNOW.note(this.group || vPop(this.kind), 'danger', O.x, O.y, -1); if (this.group) vAlarmLoad(this.group, 0.5, 'owl');
    this.fear = clamp(this.fear + 0.3); yield* this.runFlee(O.x, O.y); },
});
const O_HERE = () => typeof OWL !== 'undefined' && OWL.here;
// the alarms a party has heard lately add up (fading over a minute or so); past a point it gives the place up and goes
function vAlarmLoad(g, I, about, ck) { g.alarm = g.alarm * Math.exp(-(W.t - g.alarmT) / 50) + I; g.alarmT = W.t;
  if (g.alarm > 2.1 && !g.gaveUp && !g.leaving) { g.gaveUp = W.t; let n = 0; for (const v of VISITORS) if (v.group === g) { v.stay = Math.min(v.stay, rnd(2, 10)); n++; }
    socCount('vis.giveUp'); chronicle(vA(g.kind) + ' party (' + n + ') gives up and leaves early after a run of alarms (load ' + g.alarm.toFixed(2) + ', last about ' + (about || '?') + (ck ? ' from ' + ck : '') + ')'); } }

// ---- songs and calls ----
function visitorSong(kind, t, x, y, g) { if (!Snd.ok || !t) return 1.2; return visitorSongTo(kind, t, Snd.out(x, y, 0.8, 0.3), g); }
function visitorSongTo(kind, t, out, g) { // also used by the jays when they mimic one
  const P = rnd(0.95, 1.05); let tt = 0;
  const S = (d, f, o = {}) => { Snd.syl(t + tt, Object.assign({ dur: d, f, wave: 'pure', formants: [[f[0], 1, 0.3]], dry: 1, env: [0, 1, 0.8, 0.5, 0], gain: 0.22 * g }, o), out); };
  if (kind === 'goldcap') { // a bright, twittering run of quick notes
    const n = rndi(7, 12); for (let i = 0; i < n; i++) { const f = (3200 + 900 * Math.sin(i * 1.9)) * P, d = rnd(0.05, 0.09); S(d, [f * 0.9, f * 1.15, f], { vib: [40, 0.02], gain: 0.17 * g }); tt += d + rnd(0.02, 0.06); }
    if (chance(0.5)) { S(0.22, [2600 * P, 3400 * P, 2900 * P], { gain: 0.15 * g }); tt += 0.24; }
  } else if (kind === 'emberwren') { // a liquid warble that tumbles down
    const n = rndi(6, 9); let f = 4200 * P; for (let i = 0; i < n; i++) { const d = rnd(0.07, 0.12); S(d, [f, f * 1.08, f * 0.92], { vib: [25, 0.03], wave: 'soft', gain: 0.2 * g }); tt += d + 0.02; f *= rnd(0.9, 0.96); }
    S(0.3, [f * 1.1, f * 0.7], { vib: [18, 0.05], wave: 'soft', gain: 0.16 * g }); tt += 0.3;
  } else if (kind === 'sootwing') { // a sharp 'tsip' and a buzzy two-note 'fee-bree'
    S(0.04, [6200 * P, 5400 * P], { gain: 0.18 * g }); tt += 0.12;
    S(0.22, [3300 * P, 3500 * P], { wave: 'rasp', rasp: 0.5, raspHz: 90, gain: 0.16 * g }); tt += 0.26; S(0.26, [3000 * P, 2600 * P], { wave: 'rasp', rasp: 0.6, raspHz: 110, gain: 0.16 * g }); tt += 0.28;
  } else return 0;
  return tt;
}
function visitorCall(v, type) {
  if (!Snd.ok) return; const out = Snd.out(v.x, v.y, 0.7, 0.2), t = Snd.t() + 0.02, hi = v.kind === 'sootwing' ? 5600 : v.kind === 'goldcap' ? 4400 : 4900;
  if (type === 'chip') Snd.syl(t, { dur: 0.04, f: [hi, hi * 0.8], wave: 'pure', formants: [[hi, 1, 0.3]], dry: 1, env: [0, 1, 0.4, 0], gain: 0.16 }, out);
  else if (type === 'flight') { const n = rndi(3, 4); for (let i = 0; i < n; i++) Snd.syl(t + i * 0.07, { dur: 0.035, f: [hi * (1.05 - i * 0.06), hi * (0.9 - i * 0.05)], wave: 'pure', formants: [[hi, 1, 0.3]], dry: 1, env: [0, 1, 0.4, 0], gain: 0.09 }, out); } /* 'ti-ti-tu' */
  else for (let i = 0; i < 3; i++) Snd.syl(t + i * 0.09, { dur: 0.05, f: [hi * 1.1, hi * 0.85], wave: 'pure', formants: [[hi, 1, 0.3]], dry: 1, env: [0, 1, 0.5, 0], gain: 0.2 }, out);
  v.bill = 1;
}

// ---- comings and goings ----
const Visits = {
  next: rnd(35, 90), // the first visitors don't keep you waiting long
  update(dt) {
    const day = W.dayT > 0.245 && W.dayT < 0.7 && W.rain < 0.4; /* (from the dawn chorus) */
    if (!this.popLoaded) { this.popLoaded = true; vLoad(); }
    if (!(W.t < this.hkT)) { this.hkT = W.t + 2; this.hk = Math.max(0, ...Object.keys(VSPEC).map(k => clamp(vHandLike(k)))); } const hk = this.hk; /* (a kind the hand has fed comes back sooner) */
    this.next -= dt * vActivity() * (1 - W.rain) * (1 + hk * 0.8); // more parties early and late in the day, fewer at midday and in drizzle
    if (this.next < 0) {
      this.next = rnd(70, 190);
      if (day && VISITORS.length < 5) this.arrive(weightedPick(Object.keys(VSPEC), k => VSPEC[k].weight * (VISITORS.some(v => v.kind === k) ? 0.3 : 1) * (1 + clamp(vHandLike(k)))));
    }
    for (let i = VISITORS.length - 1; i >= 0; i--) { const v = VISITORS[i], g = v.group;
      if (g && g.leaving && !v.leaving && v.taskName !== 'leave' && W.t > g.leaving + (v.stagger || (v.stagger = rnd(0.3, 2.5)))) v.start('leave', v.runLeave()); // a party goes together
      v.sense(dt); v.update(dt); if (v.gone || v.x < -400 || v.x > W.w + 400) { if (v.perch && v.perch.flower) v.perch.flower.load = 0; VISITORS.splice(i, 1); if (g && !VISITORS.some(u => u.group === g)) vForget(g); } }
    // jays glance at a visitor that sings or flits nearby
    for (const v of VISITORS) if ((v.mode === 'fly' || v.puff > 0.5) && chance(dt * 0.6)) { const j = nearestJay(v.x, v.y); if (j && j.d < 350 && j.f.m) j.f.m.lockGaze(visitorHead(v), rnd(0.8, 1.6), 1); }
    // flowers spring back once no one sits on them
    for (const f of FLOWERS) if (f.load && !VISITORS.some(v => v.perch && v.perch.flower === f)) { f.load = damp(f.load, 0, 3, dt); if (Math.abs(f.load) < 0.01) f.load = 0; }
  },
  // A party chooses where it is going first (a seed head, the bush, a high perch, anywhere in the world) and comes in to it from
  // somewhere out of sight close by: over the treetops from one side, or, if that is on screen, from beyond the view's edge or
  // down from above the page. Flockmates trail the first bird by a few lengths.
  arrive(kind) {
    const S = VSPEC[kind], n = rndi(S.flock[0], S.flock[1]), P = Visitor.prototype, v0 = View;
    const L = visitorSpots(S.perches).filter(p => { const q = P.perchPos(p); return q && !isWater(q[0]) && vSafe(q[0], q[1]) && !FLOCK.some(f => dist(f.b.cx, f.b.cy, q[0], q[1]) < 250) && !sqNear(q[0], q[1], 250); }); if (!L.length) return; /* not straight in beside a jay */
    // where to: a place the party's kind knows to be good, near others already feeding, near a hand that has fed them; not
    // where they came to grief before
    const KP = KNOW.m[vPop(kind)], hl = clamp(vHandLike(kind)); let dest = null, ds = -1e9, dsk = 0;
    for (const p of L) { const [qx, qy] = P.perchPos(p); let sc = rnd(0, 300) + vKnowSum(KP, qx, qy, 120) * 420;
      if (VISITORS.some(v => v.kind !== kind && v.mode === 'perch' && dist(v.x, v.y, qx, qy) < 350)) sc += 160; /* (company: a mixed party) */
      if (hl > 0.25 && Hand.present && Hand.speed < 40 && dist(Hand.x, Hand.y, qx, qy) < 400) sc += 200 * hl;
      if (sc > ds) { ds = sc; dest = p; dsk = vKnowSum(KP, qx, qy, 120); } }
    const [dx, dy] = P.perchPos(dest); let side = chance(0.5) ? -1 : 1, x = dx + side * rnd(450, 750);
    if (x < -100 || x > W.w + 100) { side = -side; x = dx + side * rnd(450, 750); }
    let y = Math.min(rnd(250, 420), dy - 150);
    if (onScreen(x, y, 90)) { const ex = side > 0 ? v0.cx + v0.hw + 90 : v0.cx - v0.hw - 90; if (Math.abs(ex - dx) < 1100 && ex > -150 && ex < W.w + 150) x = ex; else y = rnd(30, 90); }
    if (onScreen(x, y, 90)) y = rnd(30, 90);
    const group = { lead: null, dest, stay: rnd(130, 300), kind, id: ++VGROUP_N, relId: 'party:' + kind + ':' + (VGROUP_N), alarm: 0, alarmT: W.t, bed: rnd(0.72, 0.775), n };
    vInherit(group); socCount('vis.arrive.' + kind); if (dsk > 0.15) { socCount('vis.arriveKnown'); chronicle(n + ' ' + kind + (n > 1 ? 's' : '') + ' arrive and head for a place their kind has fed well before (x=' + Math.round(dx) + ', ' + dsk.toFixed(2) + ')'); }
    for (let i = 0; i < n; i++) { const v = new Visitor(kind, x + side * i * rnd(22, 36), y + rnd(-14, 14), group); v.F = -side; if (!group.lead) group.lead = v; VISITORS.push(v); }
    if (DEBUG && mind) mind.note(n + ' ' + kind + (n > 1 ? 's' : '') + ' arrived');
  },
  hearSound(kind, x, y, s) { // a sudden noise nearby flushes them
    if (s < 0.55 || kind === 'impact' && s < 0.85) return; for (const v of VISITORS) if (dist(v.x, v.y, x, y) < 170 && v.taskName !== 'leave') { v.cause = 'sound ' + kind; v.scare(x, y, 0.3 * s); }
  },
};

// ---- the jays' side ----
Mind.prototype.onVisitorAlarm = function (x, y) { // small birds' alarm calls are worth heeding
  if (this.task && this.task.name === 'sleep') return; this.e.wary = clamp(this.e.wary + 0.08); this.lockGaze({ x, y: y - 20 }, 1, 1);
};
const visitorNear = (m, r) => { let best = null, bd = r; for (const v of VISITORS) { if (v.leaving || v.mode === 'fly') continue; const d = dist(v.x, v.y, m.b.cx, m.b.cy); if (d < bd) { bd = d; best = v; } } return best; };
BEH({ name: 'chaseVisitor', lock: 3, score: m => {
  if (!VISITORS.length || m.e.fear > 0.3 || m.role === 'juv' && m.b.juv.age < 0.6) return null;
  let best = null, bs = 0;
  for (const v of VISITORS) { if (v.leaving || v.mode === 'fly') continue; const d = dist(v.x, v.y, m.b.cx, m.b.cy); if (d > 420) continue;
    const atFood = v.taskName === 'food' || v.taskName === 'berries' ? 0.3 + m.d.hunger * 0.3 : 0, atNest = nestHasYoung() && dist(v.x, v.y, NEST.x, NEST.y) < 160 && m.isParent && m.isParent() ? 0.6 : 0, mobbing = v.taskName === 'mob' ? 0.3 * m.P.bold : 0;
    const s = (atFood + atNest + mobbing + m.P.bold * 0.12 + (d < 200 ? 0.08 : 0)) * (1 - d / 600); if (s > bs) { bs = s; best = v; } }
  return best && bs > 0.12 ? { s: bs, arg: best } : null;
}, run: function* (m, v) {
  const b = m.b; m.chaseV = v; m.lockGaze(visitorHead(v), 3, 2); m.say('rattle', { val: -0.3, aro: 0.7 }, { vol: 0.6 });
  const s = supportBelow(v.x, v.y - 2), x = clamp(v.x, s.s.x0 + 4, s.s.x1 - 4); yield* m.goTo(x, s.s, { quick: true });
  m.chaseV = null; if (b.grounded && chance(0.5)) { b.sp.crest.kick(8); yield* m.doG(G.bob()); }
} });
BEH({ name: 'watchVisitor', score: m => {
  const v = visitorNear(m, 380); if (!v || m.e.fear > 0.4 || m.t - (m.watchVT || -99) < 40) return null;
  return { s: (0.1 + m.P.curious * 0.16) * (m.role === 'juv' ? 1.8 : 1), arg: v };
}, run: function* (m, v) {
  m.watchVT = m.t; yield* m.face(v.x);
  for (let i = 0; i < rndi(3, 6) && VISITORS.includes(v); i++) { m.lockGaze(visitorHead(v), 1.5, 2); if (chance(0.3)) m.b.T.cock = rnd(-1, 1); yield* m.wait(rnd(0.8, 1.6)); }
  if (m.role === 'juv' && VISITORS.includes(v) && v.perch && chance(0.5)) { const s = supportBelow(v.x + 40, v.y - 2); yield* m.goTo(v.x + 40, s.s); } // the young one tries to get closer
} });

// ---- drawing ----
function drawVisitor(ctx, v, mirror) {
  if (!onScreen(v.x, v.y, 60)) return;
  const S = v.S, C = v.C, k = S.k, fly = v.mode === 'fly';
  ctx.save(); ctx.translate(v.x, v.y); if (mirror) ctx.scale(1, -1); ctx.scale(v.F * k, k);
  if (!fly && !mirror) { ctx.fillStyle = 'rgba(0,0,0,0.12)'; ctx.beginPath(); ctx.ellipse(0, 0.6, 6, 1.2, 0, 0, TAU); ctx.fill(); }
  const hopY = v.hop > 0 ? -Math.sin((1 - v.hop / 0.16) * PI) * 4 : 0;
  ctx.translate(0, hopY);
  const kind = v.kind;
  // posture: the body's tilt (upright flycatcher, level finch), flattened in flight
  const post = fly ? -0.05 + clamp(-(v.vy || 0) / 600, -0.3, 0.3) : S.post + v.peck * 0.5;
  const hip = fly ? [0, -6] : [0, kind === 'emberwren' ? -6.5 : -5];
  // legs
  if (!fly) { ctx.strokeStyle = C.leg; ctx.lineWidth = 1.9; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; for (const dx of [-1.4, 1.4]) { ctx.beginPath(); ctx.moveTo(hip[0] + dx * 0.6, hip[1] + 2); ctx.lineTo(dx, -0.2); ctx.lineTo(dx + 2.6 * (v.F || 1), 0); ctx.stroke(); } } /* (legs thick enough to read: a bird on its feet, not floating) */
  else { ctx.strokeStyle = C.leg; ctx.lineWidth = 1.1; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(-1, hip[1] + 3); ctx.lineTo(-4, hip[1] + 4); ctx.stroke(); }
  ctx.translate(hip[0], hip[1]); ctx.rotate(post);
  // tail
  ctx.save();
  if (kind === 'goldcap') { ctx.translate(-6, 0.5); ctx.rotate(0.15 + v.tailK * 0.1); ctx.fillStyle = C.tail; ctx.beginPath(); ctx.moveTo(0, -1.3); ctx.lineTo(-8, -1.6); ctx.lineTo(-6.5, 0); ctx.lineTo(-8, 1.4); ctx.lineTo(0, 1.4); ctx.fill(); }
  else if (kind === 'emberwren') { ctx.translate(-5.5, -1); ctx.rotate(-0.6 - v.tailK * 0.5); ctx.fillStyle = C.tail; ctx.beginPath(); ctx.moveTo(0, -1.4); ctx.lineTo(-8, -1.8); ctx.quadraticCurveTo(-9, 0, -8, 1.8); ctx.lineTo(0, 1.4); ctx.fill(); ctx.fillStyle = C.bar; ctx.beginPath(); for (const i of [2.6, 4.6, 6.6]) ctx.rect(-i - 0.45, -1.75, 0.9, 3.5); ctx.fill(); } /* three bold bars */
  else { ctx.translate(-7, 0.3); ctx.rotate(0.1 + v.tailK * 0.45); ctx.fillStyle = C.tail; ctx.beginPath(); ctx.moveTo(0, -1); ctx.lineTo(-17, -3.2); ctx.lineTo(-12, -0.3); ctx.lineTo(-17, 2.8); ctx.lineTo(0, 1); ctx.fill(); }
  ctx.restore();
  // far wing in flight
  const flap = fly ? Math.sin(v.flapPh * TAU) * v.wing : 0;
  if (fly) drawVWing(ctx, v, -1, flap);
  // body
  ctx.save();
  const rx = kind === 'sootwing' ? 7.6 : kind === 'goldcap' ? 6.8 : 6.2, ry = kind === 'sootwing' ? 4 : kind === 'goldcap' ? 5.2 : 5.4, puff = 1 + v.puff * 0.08;
  const g = ctx.createLinearGradient(0, -ry, 0, ry);
  if (kind === 'goldcap') { g.addColorStop(0, C.back); g.addColorStop(0.5, C.body); g.addColorStop(1, C.belly); }
  else if (kind === 'emberwren') { g.addColorStop(0, C.back); g.addColorStop(0.45, C.breast); g.addColorStop(1, C.belly); }
  else { g.addColorStop(0, C.body); g.addColorStop(0.7, C.body); g.addColorStop(1, '#2a2e38'); }
  ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(0, 0, rx * puff, ry * puff, 0, 0, TAU); ctx.fill();
  if (kind === 'sootwing') { ctx.fillStyle = C.vent; ctx.beginPath(); ctx.ellipse(-4.5, 2.6, 2.4, 1.3, 0.3, 0, TAU); ctx.fill(); }
  if (kind === 'emberwren') { ctx.fillStyle = C.back; ctx.beginPath(); ctx.ellipse(-1.5, -2.5, rx * 0.85, ry * 0.5, -0.1, PI, TAU); ctx.fill(); }
  // folded wing
  if (!fly) {
    ctx.fillStyle = C.wing; ctx.beginPath(); ctx.moveTo(3, -2.5); ctx.quadraticCurveTo(-2, -3.6, -8.5, -0.4); ctx.quadraticCurveTo(-3, 2.2, 3.5, 0.8); ctx.closePath(); ctx.fill();
    if (kind === 'goldcap') { ctx.save(); ctx.clip(); ctx.fillStyle = C.bar; vChevron(ctx, 0.6, 2.2); ctx.restore(); } /* a white chevron cut across the wing */
    if (kind === 'emberwren' && !STORY.on) { ctx.strokeStyle = C.bar; ctx.lineWidth = 0.35; for (let i = -6; i < 2; i += 1.4) { ctx.beginPath(); ctx.moveTo(i, -2.2); ctx.lineTo(i - 0.8, 0.8); ctx.stroke(); } }
  }
  ctx.restore();
  // head
  const hx = rx * 0.82, hy = -ry * 0.7, hr = kind === 'goldcap' ? 3.9 : kind === 'emberwren' ? 3.6 : 3.3;
  ctx.save(); ctx.translate(hx, hy); ctx.rotate(-post * 0.6 + v.peck * 0.6 + v.lookX * 0.15);
  ctx.fillStyle = kind === 'goldcap' ? C.body : kind === 'emberwren' ? C.head : C.body; ctx.beginPath(); ctx.arc(0, 0, hr, 0, TAU); ctx.fill();
  if (kind === 'goldcap') { ctx.fillStyle = C.cap; ctx.beginPath(); ctx.arc(0, 0, hr, PI * 1.05, PI * 1.85); ctx.quadraticCurveTo(0.5, -1.2, -hr * 0.95, -0.6); ctx.fill(); }
  if (kind === 'sootwing') { ctx.fillStyle = C.body; ctx.beginPath(); ctx.moveTo(-1.5, -hr + 0.3); ctx.lineTo(-3.6, -hr - 1.8); ctx.lineTo(0.5, -hr + 0.6); ctx.fill(); } // a small tuft
  // bill
  const op = v.bill * 0.5;
  if (kind === 'goldcap') { ctx.fillStyle = C.bill; ctx.beginPath(); ctx.moveTo(hr - 0.8, -1.6); ctx.lineTo(hr + 3, -0.2 - op); ctx.lineTo(hr - 0.8, -0.1); ctx.fill(); ctx.beginPath(); ctx.moveTo(hr - 0.8, 0.1); ctx.lineTo(hr + 2.6, 0 + op); ctx.lineTo(hr - 0.8, 1.3); ctx.fill(); }
  else if (kind === 'emberwren') { ctx.strokeStyle = C.bill; ctx.lineWidth = 0.8; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(hr - 0.6, -0.3); ctx.quadraticCurveTo(hr + 2.2, -0.6 - op, hr + 3.8, 0.5 - op); ctx.stroke(); if (op > 0.1) { ctx.beginPath(); ctx.moveTo(hr - 0.6, 0.3); ctx.quadraticCurveTo(hr + 3, 0.6 + op, hr + 4.6, 1.2 + op); ctx.stroke(); } }
  else { ctx.fillStyle = C.bill; ctx.beginPath(); ctx.moveTo(hr - 0.8, -1); ctx.lineTo(hr + 3.4, -0.2 - op * 0.6); ctx.lineTo(hr + 3.4, 0.4 + op * 0.6); ctx.lineTo(hr - 0.8, 1); ctx.fill(); }
  // eye
  const ex = hr * 0.35, ey = -hr * 0.2;
  if (kind === 'emberwren') { ctx.fillStyle = C.ring; ctx.beginPath(); ctx.arc(ex, ey, 1.25, 0, TAU); ctx.fill(); }
  ctx.fillStyle = C.eye; ctx.beginPath(); ctx.arc(ex, ey, kind === 'sootwing' ? 0.95 : 0.85, 0, TAU); ctx.fill();
  ctx.restore();
  // something in the bill
  if (v.held) { ctx.save(); ctx.translate(hx + hr + 2, hy + 0.5); if (v.held === 'berry') { ctx.fillStyle = '#b8202c'; ctx.beginPath(); ctx.arc(0, 0, 1.6, 0, TAU); ctx.fill(); } else { ctx.strokeStyle = '#7da23a'; ctx.lineWidth = 1.2; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(-1, 0); ctx.quadraticCurveTo(1, 2, 3, 1); ctx.stroke(); } ctx.restore(); }
  // near wing in flight
  if (fly) drawVWing(ctx, v, 1, flap);
  ctx.restore();
}
function vChevron(ctx, x, w) { // a notched chevron band pointing back, cut across a wing (clip to the wing first)
  ctx.beginPath(); ctx.moveTo(x + 1.6, -5); ctx.lineTo(x - 0.9, -0.7); ctx.lineTo(x + 1.6, 3.6); ctx.lineTo(x + 1.6 - w, 3.6); ctx.lineTo(x - 0.9 - w, -0.7); ctx.lineTo(x + 1.6 - w, -5); ctx.closePath(); ctx.fill();
}
function drawVWing(ctx, v, side, flap) { // a spread wing, beating
  const C = v.C, a = -0.2 - flap * 1.1 * (side > 0 ? 1 : 0.8), len = v.kind === 'sootwing' ? 13 : 10;
  ctx.save(); ctx.translate(1, -1.5); ctx.rotate(a); ctx.globalAlpha *= side > 0 ? 1 : 0.75;
  ctx.fillStyle = C.wing; ctx.beginPath(); ctx.moveTo(2.5, 0); ctx.quadraticCurveTo(-len * 0.4, -4.2, -len, -1.5); ctx.quadraticCurveTo(-len * 0.6, 1, 0, 1.6); ctx.closePath(); ctx.fill();
  if (v.kind === 'goldcap') { ctx.save(); ctx.clip(); ctx.fillStyle = C.bar; vChevron(ctx, -4.5, 1.8); ctx.restore(); }
  ctx.restore();
}
function drawVisitors(ctx) { for (const v of VISITORS) drawVisitor(ctx, v, false); }
