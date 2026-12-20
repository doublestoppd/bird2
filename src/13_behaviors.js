// ---------- movement & manipulation helpers ----------
addSurf(new Surface('bush', [[1180, 990], [1212, 964], [1255, 944], [1292, 958], [1328, 988]], 'leaf', 'branch', 3));
SURFMAP.jar = new Surface('jar', [[Jar.x - 20, Jar.rim - 1], [Jar.x + 20, Jar.rim - 1]], 'glass', 'branch', 2); /* (not a place anyone can go: the jar is retired) */
function waterBetween(x0, x1) { const a = Math.min(x0, x1), b = Math.max(x0, x1); for (let x = a; x <= b; x += 8) if (waterDepth(x) > 12) return true; return false; }
function standable(x, s) { if (!s || x < s.x0 || x > s.x1) return false; const t = s.top(x); if (t === null) return false; if (s === GROUND && waterDepth(x) > 11) return false; if (s === GROUND && Math.abs(x - Jar.x) < 30) return false; return true; }
const MEADOWS = [[1060, 1400], [1560, 1660], [2420, 2760], [3160, 3360]];
// a spot in one of the open meadows; given a place (near), nearer meadows are much likelier (k: how far it will roam)
function meadowX(near, k = 900) {
  if (near === undefined) { const r = pick(MEADOWS); return rnd(r[0], r[1]); }
  const r = weightedPick(MEADOWS, m => (m[1] - m[0] + 80) / (1 + (Math.max(m[0] - near, near - m[1], 0) / k) ** 2)) || pick(MEADOWS); return rnd(r[0], r[1]);
}
// where the bird reckons from when weighing how far away something is: itself (a young bird: the parent it keeps to)
Mind.prototype.refX = function () { return this.b.x; };
// 1 close by, falling away with distance (k: the distance at which it counts half)
Mind.prototype.near = function (x, k = 900) { const d = (x - this.refX()) / k; return 1 / (1 + d * d); };
// an object that has come to rest (an acorn still rolling down the knoll is not worth chasing yet)
const settled = o => o.rest || o.held || Math.abs(o.vx) + Math.abs(o.vy) < 14;
function spotList(kind) {
  const P = TREE.perches, S = SURFMAP; const L = [];
  const along = (s, a = 0.15, b = 0.85) => ({ x: lerp(s.x0, s.x1, rnd(a, b)), surf: s });
  if (kind === 'rest' || kind === 'view') { for (const s of P) L.push(along(s)); L.push(along(S.post, 0.4, 0.6), along(S.wall), along(S.log), along(S.stump, 0.3, 0.7), along(S.fall, 0.3, 0.7), along(S.anvil, 0.3, 0.7), along(S.bush, 0.3, 0.7)); }
  if (kind === 'sun') { L.push(along(S.anvil, 0.3, 0.7), along(S.wall), along(S.log), along(S.post, 0.4, 0.6), along(S.fall, 0.3, 0.7)); for (let i = 0; i < 3; i++) L.push({ x: meadowX(), surf: GROUND }); }
  if (kind === 'roost' || kind === 'shelter') { for (const s of P) { const x = clamp(kind === 'roost' ? 700 : rnd(450, 900), s.x0 + 6, s.x1 - 6); L.push({ x, surf: s }); } }
  if (kind === 'ground') for (let i = 0; i < 4; i++) L.push({ x: meadowX(), surf: GROUND });
  return L.filter(p => standable(p.x, p.surf));
}
Mind.prototype.pickSpot = function (kind, fn) { let best = null, bs = -1e9; for (const p of spotList(kind)) { const s = fn ? fn(p) : rnd(); if (s > bs) { bs = s; best = p; } } return best || { x: 700, surf: TREE.perches[0] }; };
Mind.prototype.canReach = function (x, y) { const b = this.b; if (!b.grounded || b.action) return false; const nb = b.bodyToW(15, -10); return dist(nb[0], nb[1], x, y) < 41 * BS && (x - b.x) * b.F > -4 && y > nb[1] - 25; };
Mind.prototype.goTo = function* (x, surf, o = {}) {
  const b = this.b; if (!surf) return;
  x = clamp(x, surf.x0 + 3, surf.x1 - 3);
  if (!standable(x, surf)) { for (let k = 1; k < 12; k++) { if (standable(x + k * 6, surf)) { x += k * 6; break; } if (standable(x - k * 6, surf)) { x -= k * 6; break; } } }
  if (!o.exact && !surf.dynamic) { /* room for each other: never land in another jay's body (side by side, a little apart) */
    const GAP = 27 * ((b.bs || B_SCALE) / B_SCALE);
    for (let it = 0; it < 3; it++) { let c = null; for (const f of FLOCK) { const q = f.b; if (q === b) continue; const qa = q.action, qx = q.grounded && q.surf === surf ? q.x : qa && qa.surf === surf && isFinite(qa.tx) ? qa.tx : null; if (qx !== null && Math.abs(qx - x) < GAP) c = qx; }
      if (c === null) break; const side = x >= c ? 1 : -1; let nx = c + side * GAP; if (!(nx > surf.x0 + 3 && nx < surf.x1 - 3 && standable(nx, surf))) nx = c - side * GAP; if (nx > surf.x0 + 3 && nx < surf.x1 - 3 && standable(nx, surf)) x = nx; else break; } }
  if (b.action instanceof Fly && b.action.ph === 'fly') { b.action.setTarget(b, x, surf); const a = b.action; while (!a.done && b.action === a) yield; if (b.surf === surf && Math.abs(b.x - x) < 4) return; }
  while (b.action && !(b.action instanceof Walk) && !(b.action instanceof Hover)) yield;
  if (!b.surf || b.mode === 'fly') { const a = new Fly(b, x, surf, { air: true }); b.action = a; while (!a.done && b.action === a) yield; return; }
  const ty = surf.top(x); const dx = x - b.x, dy = ty - b.y; let act;
  // over the ground, a short way across a gentle rise is hopped; a bigger hump in between (the knoll) is flown over
  if (surf === GROUND && b.surf === GROUND && Math.abs(dx) > 90) { let top = 1e9; for (let k = 1; k < 8; k++) top = Math.min(top, groundAt(b.x + dx * k / 8)); if (Math.min(b.y, ty) - top > 30 || Math.abs(dy) > 60 && Math.abs(dy) > Math.abs(dx) * 0.4) o = Object.assign({}, o, { walkMax: 1 }); }
  if (b.surf === surf && Math.abs(dx) < (o.walkMax || 280) && !(surf === GROUND && waterBetween(b.x, x)) && !surf.dynamic) act = new Walk(x, o.speed ? Math.min(o.speed, 90) : rnd(38, 55) * (o.hurry ? 1.6 : 1), Math.abs(dx) > 30 || o.hurry || (o.hop && Math.abs(dx) > 12)); // a jay hops: it only walks a step or two
  else if (Math.abs(dx) < 75 && dy > -55 && dy < 70 && !(surf === GROUND && b.surf === GROUND && waterBetween(b.x, x))) act = new Hop(x, surf);
  else act = new Fly(b, x, surf, { speed: o.speed, quick: o.quick });
  b.action = act; while (!act.done) { if (b.action !== act) return; yield; }
};
const inLeaves = s => !!s && (TREE.perches.includes(s) || OAK.perches.includes(s)); // a perch with a crown of leaves over it
const sunk = o => o.inWater && waterDepth(o.x) > 11; // out of reach on the pond bed
Mind.prototype.freeAction = function* () { const b = this.b; const end = this.t + 3; while (b.action && !(b.action instanceof Hover) && !(b.action instanceof Walk) && this.t < end) yield; if (b.action instanceof Walk) { if (b.action.hop && b.action.hop.ph === 'air') { const h = b.action.hop; b.action = h; while (!h.done && b.action === h) yield; } if (b.action instanceof Walk || (b.action && b.action.done)) { b.action = null; if (b.surf) b.mode = 'stand'; } } };
Mind.prototype.face = function* (x) { const b = this.b, d = sign(x - b.x); if (Math.abs(x - b.x) > 3 && d !== b.F && b.grounded) { b.turn(d); yield* this.waitFor(() => b.turnT >= 1, 0.5); } };
Mind.prototype.spotNear = function (x, y, standoff) {
  const sup = supportBelow(x, y - 3); const s = sup.s; const side0 = sign(this.b.x - x) || -this.b.F;
  for (const sd of [side0, -side0]) for (const so of [standoff, standoff * 0.7, standoff * 1.4]) { const sx = x + sd * so; if (standable(sx, s)) return { x: sx, surf: s }; }
  for (const sd of [side0, -side0]) for (const so of [standoff, standoff * 1.5, standoff * 2.2]) { const sx = x + sd * so; if (standable(sx, GROUND)) return { x: sx, surf: GROUND }; }
  return null;
};
Mind.prototype.approachObj = function* (o, standoff = 15, opts = {}) {
  for (let i = 0; i < 3; i++) {
    if (o.removed || (o.held && o.held !== Hand) || o.bush) return false;
    if (this.canReach(o.x, o.y)) { yield* this.face(o.x); return true; }
    const sp = this.spotNear(o.x, o.y + o.r, standoff); if (!sp) return false;
    this.lockGaze(o, 1.5, 1);
    yield* this.goTo(sp.x, sp.surf, opts); yield* this.face(o.x);
  }
  return this.canReach(o.x, o.y);
};
Mind.prototype.pickUp = function* (o) {
  const b = this.b; if (o.removed || !this.canReach(o.x, o.y)) return false;
  this.lockGaze(o, 1, 2); const t0 = this.t;
  b.gesture('open', 0.32, (b, u, T) => { T.beak = Math.max(T.beak, 0.6 * Math.sin(u * PI)); });
  while (this.t - t0 < 0.16) { if (o.removed) { b.reach = null; return false; } b.reach = [o.x, o.y]; yield; }
  if (o.removed || !this.canReach(o.x, o.y) || (o.held && o.held !== Hand && o.held !== b)) { b.reach = null; return false; }
  b.grab(o); Snd.peck(o.x, o.y, o.def.mat === 'metal' ? 'metal' : o.def.mat === 'glass' ? 'glass' : 'nut', 0.25);
  b.reach = null; yield* this.wait(0.15);
  const m = this.inst(o); m.fam = Math.min(1, m.fam + 0.2); const k = this.know(o.type); k.fam = Math.min(1, k.fam + 0.04);
  return true;
};
Mind.prototype.fetch = function* (o, opts) { for (let i = 0; i < 3; i++) { if (o.removed) return false; if (this.b.held === o) return true; if (!(yield* this.approachObj(o, 15, opts))) { if (o.removed) return false; continue; } if (yield* this.pickUp(o)) return true; } return this.b.held === o; };
Mind.prototype.peck = function* (x, y, mat, s = 1) {
  const b = this.b; this.lockGaze({ x, y }, 0.5, 2); const t0 = this.t;
  while (this.t - t0 < 0.09) { b.reach = [x, y]; yield; }
  Snd.peck(x, y, mat, s); b.sp.crestWob.kick(1.5);
  while (this.t - t0 < 0.15) yield; b.reach = null; yield* this.wait(rnd(0.08, 0.16));
};
// an acorn is opened the jay way: held down under a foot and hammered with the bill until the shell splits
Mind.prototype.hammerHeld = function* () {
  const b = this.b, o = b.held, s = b.surf; if (!o || !b.grounded || !s || s.dynamic || s.kind === 'hand' || b.action) return o;
  const fx = b.x + b.F * 14, top = s.top(fx); if (top === null || (s === GROUND && waterDepth(fx) > 2)) return o;
  b.drop(); const pin = () => { o.x = fx; o.y = top - o.r; o.vx = 0; o.vy = 0; o.rest = true; }; pin();
  const fh = G.footHold(o, 99), g = b.gesture(fh.name, fh.dur, fh.fn, fh.end);
  try {
    for (let i = rndi(4, 8); i > 0 && !o.removed && !o.held && !(this.task && this.task.pri >= 8); i--) { pin(); this.lockGaze(o, 0.6, 2); const t0 = this.t; while (this.t - t0 < 0.2) { b.reach = [o.x + b.F * 5, o.y - o.r * 0.6]; yield; } Snd.peck(o.x, o.y, 'nut', 0.8); b.sp.crestWob.kick(1.5); b.reach = null; yield* this.wait(rnd(0.12, 0.25)); if (chance(0.25)) { this.lockGaze({ x: b.x + rnd(-300, 300), y: b.y - rnd(20, 120) }, 0.5, 2); yield* this.wait(rnd(0.3, 0.7)); } }
    if (!o.removed && !o.held) { Parts.add({ kind: 'crumb', x: o.x, y: o.y - 2, vx: rnd(-40, 40), vy: -60, life: 1, c: '#a77b5c' }); Snd.crunch(o.x, o.y, 0.5); }
  } finally { if (!g.done) g.t = g.dur; } /* (ends on the body's next update) */
  if (o.removed || o.held && o.held !== b) return null;
  if (!o.held) { b.grab(o); yield* this.wait(0.1); } return o;
};
Mind.prototype.eatHeld = function* () {
  let b = this.b, o = b.held; if (!o || !o.def.edible) return false;
  if (o.type === 'acorn') { o = yield* this.hammerHeld(); if (!o || b.held !== o) return false; }
  const n = o.type === 'kernel' ? 3 : o.type === 'berry' ? 1 : 2;
  for (let i = 0; i < n; i++) { yield* this.doG(G.mandibulate(0.35)); if (o.type !== 'berry' && o.type !== 'treat') Snd.crunch(b.hx, b.hy, 0.5); if (b.held !== o) return false; }
  yield* this.doG(G.swallow()); Snd.gulp(b.hx, b.hy);
  if (b.held === o) { b.held = null; o.held = null; } removeObj(o);
  if (o.droppedBy === 'hand' || o.fromHand) this.trustDelta(0.03, 'ate what you gave');
  this.d.hunger = clamp(this.d.hunger - o.food * 1.4); const fav = this.P.favFood === o.def.taste || (this.P.favFood === 'nut' && o.type === 'kernel');
  this.e.joy = clamp(this.e.joy + 0.12 + (fav ? 0.15 : 0)); const k = this.know(o.type); k.edible = true; k.val = clamp(k.val + (fav ? 0.1 : 0.04), -1, 1); k.fam = Math.min(1, k.fam + 0.1);
  if (fav && chance(0.4)) this.say('purr', { val: 0.8, aro: 0.3 });
  if (chance(0.35) && b.grounded) yield* this.doG(G.wipe());
  return true;
};
Mind.prototype.orient = function* (tg, alt, k = 1) {
  this.lockGaze(tg, 0.7, 2); yield* this.wait(rnd(0.2, 0.55) * k);
  if (alt && alt !== tg && chance(0.35)) { this.lockGaze(alt, 0.5, 2); yield* this.wait(rnd(0.25, 0.5)); this.lockGaze(tg, 0.5, 2); yield* this.wait(rnd(0.15, 0.35)); }
  if (chance(0.3) && this.b.grounded) yield* this.doG(chance(0.5) ? G.tailflick() : G.bob());
};
Mind.prototype.glanceViewer = function* (t = 1.2) { this.lockGaze('viewer', t, 3); yield* this.wait(t); };
Mind.prototype.preenBout = function* (n) { const spots = ['breast', 'wing', 'back', 'under', 'tail', 'flank', 'belly']; for (let i = 0; i < n; i++) { yield* this.doG(G.preen(pick(spots))); if (chance(0.3)) yield* this.wait(rnd(0.3, 1)); } this.d.dirt = clamp(this.d.dirt - 0.06 * n); if (chance(0.5)) yield* this.doG(G.shake()); };
Mind.prototype.dropHere = function* (vx = 0, vy = 0) { const b = this.b; const o = b.drop(vx, vy); yield* this.wait(0.12); return o; };
Mind.prototype.toss = function* () { const b = this.b; yield* this.doG(G.flick()); const o = b.drop(b.F * rnd(70, 150), -rnd(120, 220)); if (o) this.lockGaze(o, 1.4, 2); yield* this.wait(0.3); return o; };
Mind.prototype.cacheHeld = function* (k = 1100) { // k: how far it will carry it (a jay emptying its pouch buries each nut close to the last)
  const b = this.b, o = b.held; if (!o) return;
  let site = null, wl = this.cacheWatchers(b.x), risk = 0; const S = this.socS ? this.socS() : null, exp = S ? Math.min(1, this.socPilExp() / 2) : 0;
  for (let k = 0; k < 2; k++) {
    let bx = -1, bs = -1e9;
    for (let i = 0; i < 6; i++) { const x = meadowX(b.x, k); if (!standable(x, GROUND)) continue; const hd = Hand.present ? Math.abs(x - Hand.x) : 600; const old = this.mem.caches.some(c => Math.abs(c.x - x) < 40); let s = Math.min(hd, 500) - Math.abs(x - b.x) * 0.3 - (old ? 200 : 0) - (Math.abs(x - b.x) < 25 ? 120 : 0) + rnd(0, 100);
      for (const w of wl) s += Math.min(Math.abs(x - w.x), 500) * 0.6 * w.risk; // well away from anyone who might come back for it
      if (s > bs) { bs = s; bx = x; } }
    if (bx < 0) return;
    yield* this.goTo(bx - b.F * 14, GROUND);
    // look around: am I being watched? (a bird that has lost caches, or stolen them, looks longer)
    this.lockGaze({ x: b.x - b.F * 200, y: b.y - 60 }, 0.6, 2); yield* this.wait(0.6 + (S ? S.susp * 0.8 : 0)); this.lockGaze('hand', 0.5, 2); yield* this.wait(0.4);
    const watched = Hand.present && dist(Hand.x, Hand.y, b.x, b.y) < 380;
    site = b.x + b.F * 16; wl = this.cacheWatchers(site);
    risk = 1 - wl.reduce((a, w) => a * (1 - w.risk), 1); const feint = clamp(risk * (0.2 + (S ? S.susp : 0) + 0.35 * exp));
    if (k === 0 && (watched && chance(0.55 + this.mem.counts.stolen * 0.15) || risk > 0.1 && chance(feint))) {
      yield* this.doG(G.dig([site, groundAt(site)])); // a feint: pretend, then leave with it
      if (DEBUG) this.note('fake cache (watched)');
      if (wl.length && !watched) { /* (a look back at whoever is watching, with it on its mind: the pretence reads as one) */
        const w = wl.reduce((a, c) => !a || c.risk > a.risk ? c : a, null), wf = w.id === 'squirrel' ? null : FLOCK.find(f => f.m && f.m.relId === w.id), wx = wf ? wf.b.cx : w.x, wy = wf ? wf.b.cy - 10 : (typeof SQ !== 'undefined' && SQ ? SQ.y - 30 : b.y - 30);
        this.lockGaze({ x: wx, y: wy }, 1.1, 3); if (typeof Thoughts !== 'undefined') Thoughts.moment(this, w.id === 'squirrel' ? 'squirrel' : 'jay', 'feint, watched by ' + w.id); yield* this.wait(rnd(0.8, 1.1)); }
      if (wl.length && !watched && this.relId) chronicle(this.relId + ', watched by ' + wl.map(w => w.id).join(' & ') + ', pretended to bury its ' + o.type + ' at x=' + Math.round(site) + ' and carried it off (risk ' + risk.toFixed(2) + ')');
      if (watched) yield* this.glanceViewer(0.7); continue;
    }
    break;
  }
  if (!b.held || !site) return;
  yield* this.doG(G.dig([site, groundAt(site)]));
  const ob = b.drop(); if (!ob) return; ob.x = site; ob.y = groundAt(site) - 1; ob.vx = 0; ob.vy = 0; ob.cached = 1; ob.rest = true; ob.cacheOwner = 'bird'; World_onCache && World_onCache('bird', ob, site);
  // remember it straight away, so an interruption can't leave a buried object nobody knows about
  const wids = wl.map(w => w.id); ob.cacheBy = this.relId; // (everyone who could have seen: the ones it later suspects if the cache goes)
  this.mem.caches.push({ id: ob.id, x: site, t: Date.now(), watched: Hand.present && dist(Hand.x, Hand.y, b.x, b.y) < 380, type: ob.type, w: wids, rk: +risk.toFixed(2) });
  if (this.socShow) this.socShow('cache', site, groundAt(site), { id: ob.id, r: 480 }); // anyone close enough sees where it went
  if (this.mem.caches.length > 8) { const old = this.mem.caches.shift(), q = OBJS.find(q => q.id === old.id && q.cached && q.cacheOwner === 'bird'); if (q) { q.cached = 0; q.rest = false; } } // a forgotten cache works its way back up
  yield* this.peck(site, groundAt(site), 'soil', 0.5); yield* this.peck(site + b.F * 3, groundAt(site), 'soil', 0.4);
  for (let i = 0; i < 4; i++) Parts.add({ kind: 'leaf', x: site + rnd(-6, 6), y: groundAt(site) - 2, vx: 0, vy: 0, a: rnd(TAU), av: 0, ph: rnd(TAU), life: 30, c: pick(['#9a6a32', '#b88a3a']), landed: true });
  this.e.content = clamp(this.e.content + 0.05);
};
// who could see it bury something here (the squirrel, another jay), and how likely each is to come back for it
Mind.prototype.cacheWatchers = function (x) {
  const L = [], b = this.b, y = groundAt(x), S = this.socS ? this.socS() : null;
  if (typeof SQ !== 'undefined' && SQ && SQ.visible && dist(SQ.x, SQ.y, x, y) < 480 && (typeof sqMind !== 'undefined' && sqMind && sqMind.att === 'bird' || sign(x - SQ.x) === SQ.F)) {
    const r = this.sqRel(); L.push({ id: 'squirrel', x: SQ.x, risk: clamp(0.45 + 0.3 * Math.max(0, -r.val) + 0.07 * Math.min(4, r.raided) - Math.max(0, r.val) * 0.3) }); }
  if (typeof FLOCK !== 'undefined') for (const f of FLOCK) { if (!f.m || f.m === this || f.b.sleeping > 0.5 || dist(f.b.cx, f.b.cy, x, y) > 450) continue;
    const kin = f.role === 'juv' && this.isParent() ? 0.15 : this.partner && f === this.partner() ? 0.05 + 0.1 * FAM.bond : 0, exp = S ? Math.min(1, this.socPilExp() / 2) : 0;
    // (a bird that has stolen from others itself expects a watcher to do the same)
    L.push({ id: f.m.relId, x: f.b.x, risk: clamp(0.3 - REL.get(this, f.m).like * 0.4 + (S && S.blame[f.m.relId] || 0) * 0.15 - kin + 0.25 * exp) }); }
  return L;
};
// whether someone who saw a cache made is still about
function socStillWatching(id, x) {
  const y = groundAt(x); if (id === 'squirrel') return typeof SQ !== 'undefined' && !!SQ && SQ.visible && dist(SQ.x, SQ.y, x, y) < 600;
  const m = typeof socMind === 'function' ? socMind(id) : null; return !!m && m.b.sleeping < 0.5 && dist(m.b.cx, m.b.cy, x, y) < 550;
}
const BEHAVIORS = [];
const BEH = (o) => BEHAVIORS.push(o);
const hasFood = o => o.def.edible && !o.held && !o.bush && !o.cached && !o.inJar && !o.def.alive && !o.removed;

// ---------- behaviours ----------
BEH({ name: 'idle', lock: 3, score: m => ({ s: 0.14 + m.e.content * 0.05 }), run: function* (m) {
  const b = m.b;
  if (b.surf === GROUND && (m.e.wary > 0.45 || chance(0.35))) { const p = m.pickSpot('rest', p => -Math.abs(p.x - b.x) * 0.4 + rnd(0, 200) + (m.mem.fav && p.surf.id === m.mem.fav.id ? 150 : 0)); yield* m.goTo(p.x, p.surf); }
  const end = m.t + rnd(5, 12);
  while (m.t < end) {
    yield* m.wait(rnd(0.8, 2.6));
    const r = Math.random() * 1.4, sl = b.mood.sleepy; // (often it just sits and looks about)
    if (r < 0.18 + m.d.dirt * 0.25) yield* m.preenBout(rndi(1, 2));
    else if (r < 0.26) yield* m.doG(G.shake());
    else if (r < 0.33) yield* m.doG(G.scratch());
    else if (r < 0.39) yield* m.doG(G.stretch());
    else if (r < 0.43 && b.surf && b.surf.kind === 'branch') yield* m.doG(G.wipe());
    else if (r < 0.47 + sl * 0.2) yield* m.doG(G.yawn());
    else if (r < 0.55) yield* m.doG(chance(0.5) ? G.tailflick() : G.wingflick());
    else if (r < 0.63 && b.surf && b.surf.kind !== 'hand') { const nx = b.x + rnd(-14, 14); if (standable(nx, b.surf)) yield* m.goTo(nx, b.surf, { hop: chance(0.5) }); }
    else if (r < 0.7) { b.turn(-b.F); yield* m.wait(0.3); }
    else if (r < 0.76 && sl > 0.35) yield* m.doG(G.hunch(rnd(2, 5)));
  }
  if (m.e.content > 0.4 && b.surf && b.surf.kind !== 'hand') m.mem.fav = { id: b.surf.id };
} });
BEH({ name: 'eat', score: m => {
  if (m.d.hunger < 0.1) return null; let best = null, bs = 0;
  for (const o of OBJS) { if (!hasFood(o) || !settled(o)) continue; const k = m.know(o.type); const known = k.edible === true ? 1 : k.edible === false ? 0 : 0.3;
    const d = dist(o.x, o.y, m.b.x, m.b.y); const hp = Hand.present ? clamp(1 - dist(o.x, o.y, Hand.x, Hand.y) / (m.tolerance() + 20)) : 0;
    const s = (m.d.hunger + 0.15) * known * (0.6 + m.likes(o) * 0.5) / (1 + d / 600) * (1 - hp * 0.85) * (1 - m.e.fear); if (s > bs) { bs = s; best = o; } }
  return best ? { s: bs * 1.25, arg: best } : null;
}, run: function* (m, o, alt) {
  yield* m.orient(o, alt && alt.arg);
  if (!(yield* m.fetch(o))) return;
  if (Hand.present && m.hand.d < m.tolerance() * 1.5 && m.mem.trust < 0.45) { const p = m.safePerch(Hand.x, Hand.y); yield* m.goTo(p.x, p.surf); }
  if (m.d.hunger < 0.22 + 0.2 * seasonK('hoard') && o.type !== 'berry' && chance(0.7)) { yield* m.cacheHeld(); return; } /* (in autumn they store more of what they find: 15p) */
  yield* m.eatHeld();
} });
BEH({ name: 'berries', score: m => {
  if (m.d.hunger < 0.12 || W.night > 0.6) return null; const ripe = Bush.anchors.filter(a => a.berry && a.berry.ripe >= 1); if (!ripe.length) return null;
  return { s: (m.d.hunger * 0.85 + 0.05) * (0.6 + m.likes(ripe[0].berry) * 0.4) * (1 - m.e.fear) * (Hand.present && Math.abs(Hand.x - 1255) < m.tolerance() ? 0.3 : 1) * (0.25 + 0.75 * m.near(1255, 1400)) * (m.socPlaceK ? m.socPlaceK('berries', 1255) : 1), arg: null };
}, run: function* (m) {
  const b = m.b; let n = rndi(1, 3); m.ateCalled = 0;
  while (n-- > 0) {
    const ripe = Bush.anchors.filter(a => a.berry && a.berry.ripe >= 1 && !a.berry.held); if (!ripe.length) break;
    ripe.sort((p, q) => p.y - q.y); const an = chance(0.6) ? ripe[0] : pick(ripe); const berry = an.berry;
    yield* m.orient(berry, null, 0.6);
    const top = SURFMAP.bush; const tx = clamp(an.x - (an.x < 1255 ? -1 : 1) * 12, top.x0 + 4, top.x1 - 4);
    let fromTop = an.y - top.top(tx) < 34 && Math.abs(an.x - tx) < 30;
    if (fromTop) { // within reach from the top of the bush: lean down for it
      yield* m.goTo(tx, top); yield* m.face(an.x);
      const t0 = m.t; while (m.t - t0 < 0.25 && !berry.held) { b.reach = [berry.x, berry.y]; yield; }
      b.reach = null; if (berry.removed || berry.held) continue; if (dist(...b.beakPoint(), berry.x, berry.y) < 26) { b.grab(berry); Snd.pluck(berry.x, berry.y); } else fromTop = false; // (a short bird can't: it flutters down to it instead)
    }
    if (!fromTop && !b.held) {
      const dir = an.x < b.x ? -1 : 1; const hx = an.x - dir * 26; const fly = new Fly(b, hx, null, { ty: an.y + 26, hoverT: 0.9, air: !b.grounded });
      yield* m.freeAction();
      b.action = fly; while (!fly.done && !(fly.ph === 'hover')) yield;
      const t0 = m.t; while (!fly.done && !berry.held && m.t - t0 < 0.8) { b.F = sign(an.x - b.cx) || b.F; b.reach = [berry.x, berry.y]; if (dist(...b.beakPoint(), berry.x, berry.y) < 9) { b.grab(berry); Snd.pluck(berry.x, berry.y); } yield; }
      b.reach = null; if (fly.ph === 'hover') fly.o.hoverT = 0;
      while (!fly.done) yield;
      if (!b.held) { const p = m.pickSpot('rest', p => -dist(p.x, p.surf.top(p.x), b.x, b.y)); yield* m.goTo(p.x, p.surf); continue; }
      const p = m.pickSpot('rest', p => -dist(p.x, p.surf.top(p.x), b.x, b.y) + rnd(0, 100)); yield* m.goTo(p.x, p.surf);
    }
    if (b.held && b.held.type === 'berry') { if (m.socAte && !m.ateCalled) { m.ateCalled = 1; m.socAte('berries', 1255, 950, clamp(Bush.anchors.filter(a => a.berry && a.berry.ripe >= 1).length / 6)); } yield* m.eatHeld(); }
    if (m.d.hunger < 0.1) break;
  }
} });
BEH({ name: 'forage', lock: 4, score: m => (W.night > 0.6 || W.rain > 0.6) ? null : { s: (m.d.hunger * 0.5 + m.d.explore * 0.12) * (1 - m.e.fear) * (Hand.present && m.mem.trust < 0.2 ? 0.7 : 1) }, run: function* (m) {
  const b = m.b; let x = meadowX(m.refX(), 800); if (Hand.present && Math.abs(x - Hand.x) < m.tolerance()) x = meadowX(m.refX(), 800);
  yield* m.goTo(x, GROUND);
  const end = m.t + rnd(8, 18);
  while (m.t < end) {
    const r = Math.random();
    if (r < 0.4) { const nx = b.x + rnd(-60, 60); if (standable(nx, GROUND)) yield* m.goTo(nx, GROUND, { walkMax: 100 }); }
    yield* m.wait(rnd(0.2, 0.7));
    const px = b.x + b.F * rnd(14, 22), py = groundAt(px);
    m.lockGaze({ x: px, y: py }, 0.8, 2); yield* m.wait(rnd(0.3, 0.8));
    if (chance(0.5)) yield* m.doG(G.dig([px, py])); else { yield* m.peck(px, py, 'soil', 0.6); if (chance(0.5)) yield* m.peck(px + rnd(-4, 4), py, 'soil', 0.5); }
    if (chance(0.13 + 0.08 * (px > 2700))) { // found something small
      Parts.add({ kind: 'crumb', x: px, y: py - 2, vx: 0, vy: -40, life: 0.5, c: '#d8c690' }); yield* m.doG(G.mandibulate(0.4)); yield* m.doG(G.swallow());
      m.d.hunger = clamp(m.d.hunger - 0.04); m.e.joy = clamp(m.e.joy + 0.04);
    }
    if (chance(0.2)) { m.lockGaze({ x: b.x + rnd(-300, 300), y: b.y - rnd(50, 200) }, 0.8, 1); yield* m.wait(0.8); }
  }
  m.d.explore = clamp(m.d.explore - 0.2);
} });
BEH({ name: 'drink', score: m => m.d.thirst > 0.28 && W.night < 0.7 ? { s: m.d.thirst * 0.9 * (1 - m.e.fear) * (0.35 + 0.65 * m.near(2030, 1600)) } : null, run: function* (m) {
  const b = m.b; let opts = [{ x: W.wx0 - 2, dir: 1 }, { x: W.wx1 + 2, dir: -1 }, { x: 1980, surf: SURFMAP.step, dir: chance(0.5) ? 1 : -1 }];
  if (Water.ice > 0.02 && Water.iceAt) { opts = opts.filter(o => !Water.iceAt(o.x + o.dir * 22)); if (!opts.length) return; } /* (in a freeze, only where the water is open: 07_dynamic) */
  const o = Hand.present ? opts.sort((p, q) => Math.abs(q.x - Hand.x) - Math.abs(p.x - Hand.x))[0] : weightedPick(opts, p => 1 / (1 + Math.abs(p.x - b.x) / 200)); // usually the nearer bank
  let sx = o.surf ? o.x : o.x - o.dir * 12; const surf = o.surf || GROUND;
  if (!o.surf) for (let k = 0; k < 30 && !standable(sx, GROUND); k++) sx -= o.dir * 3;
  yield* m.goTo(sx, surf); yield* m.face(sx + o.dir * 30);
  m.lockGaze({ x: b.x + b.F * 20, y: W.waterY }, 1, 2); yield* m.wait(rnd(0.3, 0.8));
  for (let i = 0; i < rndi(1, 2); i++) { yield* m.doG(G.drink([b.x + b.F * 22, W.waterY + 2])); m.d.thirst = clamp(m.d.thirst - 0.3); }
  if (chance(0.3)) yield* m.doG(G.shake());
} });
BEH({ name: 'bathe', lock: 6, score: m => (W.night > 0.4 || W.rain > 0.4 || m.b.wet > 0.4 || W.dayT > 0.74) ? null : { s: (m.d.dirt * 0.75 + (W.sunUp ? 0.08 : 0)) * (1 - m.e.fear) * (1 - m.e.wary * 0.5) * (Hand.present && Math.abs(Hand.x - 2000) < 300 && m.mem.trust < 0.3 ? 0.3 : 1) * (0.35 + 0.65 * m.near(2030, 1600)) }, run: function* (m) {
  const b = m.b; const side = Math.abs(b.x - W.wx0) < Math.abs(b.x - W.wx1) ? chance(0.8) : chance(0.2); let x = side ? W.wx0 + 6 : W.wx1 - 6; const dir = side ? 1 : -1;
  for (let k = 0; k < 40; k++) { const d = waterDepth(x); if (d > 5 && d < 10.5) break; x += dir * 2; }
  yield* m.goTo(x - dir * 20, GROUND); yield* m.face(x);
  m.lockGaze({ x, y: W.waterY }, 1.2, 2); yield* m.wait(rnd(0.4, 1.2));
  yield* m.goTo(x, GROUND, { walkMax: 80 }); b.inWater = true; Snd.splash(b.x, b.y, 0.3);
  const n = rndi(3, 6);
  for (let i = 0; i < n; i++) {
    yield* m.doG(G.bathe()); Snd.splash(b.x, b.y, 0.6); World_onSound && World_onSound('splash', b.x, b.y, 0.4, null);
    yield* m.wait(rnd(0.3, 1)); m.lockGaze({ x: b.x + rnd(-200, 200), y: b.y - 80 }, 0.5, 2);
  }
  m.d.dirt = 0; b.wet = 1; b.inWater = false;
  const p = m.pickSpot('sun', p => rnd(0, 200) - Math.abs(p.x - b.x) * 0.2); yield* m.goTo(p.x, p.surf);
  yield* m.doG(G.shake(true)); yield* m.wait(0.4); yield* m.doG(G.shake(true));
  yield* m.preenBout(rndi(3, 5));
  if (W.sunUp && chance(0.6)) yield* m.doG(G.sunbathe(rnd(5, 9)));
} });
BEH({ name: 'preen', score: m => ({ s: (m.d.dirt * 0.3 + m.b.wet * 0.6) * (1 - m.e.fear) }), run: function* (m) {
  const b = m.b; if (b.surf === GROUND && chance(0.6)) { const p = m.pickSpot('rest', p => -Math.abs(p.x - b.x) * 0.5 + rnd(0, 200)); yield* m.goTo(p.x, p.surf); }
  yield* m.preenBout(rndi(2, 5));
} });
BEH({ name: 'sunbathe', lock: 5, score: m => (!W.sunUp || W.sunEl < 0.25 || W.rain > 0.1 || W.night > 0.2 || m.e.fear > 0.3) ? null : { s: (0.1 + m.e.content * 0.15) * smoothstep(0.3, 0.85, W.sunEl) + m.b.wet * 0.3 - (m.history.includes('sunbathe') ? 0.12 : 0) }, run: function* (m) { // (sunning is for the warm middle of the day, or to dry off)
  const b = m.b; const p = m.pickSpot('sun', p => rnd(0, 200) - Math.abs(p.x - b.x) * 0.35 + (Hand.present ? Math.min(400, Math.abs(p.x - Hand.x)) * (0.5 - m.mem.trust) : 0)); yield* m.goTo(p.x, p.surf);
  yield* m.wait(rnd(0.5, 1.5)); yield* m.doG(G.sunbathe(rnd(6, 14))); yield* m.doG(G.shake());
  m.e.content = clamp(m.e.content + 0.15);
} });
BEH({ name: 'sleep', pri: 2, lock: 20, score: m => {
  if (W.dayT > 0.45 && W.dayT < 0.55) m.sleepJ = undefined; const j = m.sleepJ ?? (m.sleepJ = rnd(-0.18, 0.18)); // some nights it turns in earlier or later
  const n = W.night, dusk = W.dayT > 0.78 || W.dayT < 0.22; const s = (dusk ? 0.6 : 0) + n * 1.2 + (dusk || n > 0.1 ? j : 0) + Math.max(0, 0.45 - m.d.energy) * 1.2 - m.e.fear * 1.5; return s > 0.3 ? { s } : null; // (by day only a worn-out bird dozes off)
}, run: function* (m) {
  const b = m.b; const onNest = m.role === 'mate' && FAM.nest && (FAM.nest.eggs > 0 || FAM.nest.chicks.some(c => c.g < 0.6)); // she sleeps on the eggs
  if (onNest) { const s = nestSitter(); if (s && s.b !== b && s.m) { s.m.relieve = true; yield* m.goTo(NEST.x + 44, NEST.surf, { exact: true }); yield* m.waitFor(() => !nestSitter(), 8); } yield* m.goTo(NEST.x, NEST.surf, { exact: true }); }
  else { const home = m.isParent && m.isParent() && nestHasYoung() ? NEST.x : m.refX(); // the nearer roost tree, unless there are eggs or young to stay by
    const p = m.pickSpot('roost', p => -Math.abs(p.x - home) * 0.5 - Math.abs(p.surf.top(p.x) - 620) * 0.3 + rnd(0, 40) + famRoostBias(m, p)); yield* m.goTo(p.x, p.surf); }
  yield* m.wait(rnd(1, 2)); yield* m.preenBout(1); yield* m.doG(G.hunch(rnd(2, 4)));
  const wakeAt = rnd(0.06, 0.3), roost = W.dayT > 0.72 || W.dayT < 0.2; // each wakes in its own time as the light comes; once gone to roost of an evening, it stays there till morning
  while (W.night > wakeAt || m.d.energy < 0.85 || roost && W.dayT > 0.6) {
    b.sleeping = 1;
    const g = b.gesture('sleep', rnd(25, 70), (b, u, T) => { const k = smoothstep(0, 0.03, u); T.headWorld = b.bodyToW(-1, -13.5); T.hfOver = -1; T.haOver = -0.55; T.tuck = k; T.lid = 1; T.fluff = 0.85 * k + 0.2; T.crouch = 0.95; T.neck = 0; T.crest = 0; b.sleeping = 1; });
    while (!g.done) { if (m.e.fear > 0.4 || m.e.surprise > 0.6) { b.clearGestures(); break; } yield; }
    b.sleeping = 0;
    m.lockGaze({ x: b.x + rnd(-200, 200), y: b.y + rnd(-50, 100) }, 1.5, 1); yield* m.wait(rnd(1.5, 4));
    if (chance(0.3)) yield* m.doG(G.shake()); if (m.e.fear > 0.5) return;
    if (W.night < wakeAt && m.d.energy > 0.6 && !(roost && W.dayT > 0.6)) break;
  }
  yield* m.doG(G.stretch()); yield* m.doG(G.shake()); m.say('contact', { val: 0.3, aro: 0.4 });
} });
BEH({ name: 'shelter', score: m => W.rain > 0.35 && W.night < 0.6 ? { s: W.rain * 0.85 * (inLeaves(m.b.surf) ? 0.6 : 1) } : null, run: function* (m) {
  const b = m.b; const p = m.pickSpot('shelter', p => -Math.abs(p.x - b.x) * 0.4 + rnd(0, 60)); yield* m.goTo(p.x, p.surf); // into the nearest tree's leaves
  while (W.rain > 0.25) { yield* m.doG(G.hunch(rnd(3, 6))); if (chance(0.3)) yield* m.doG(G.shake(true)); if (chance(0.2)) yield* m.preenBout(1); if (m.e.fear > 0.6) return; }
} });
BEH({ name: 'investigate', score: m => {
  let best = null, bs = 0; const b = m.b;
  for (const o of OBJS) { if (o.held === b || o.cached || o.def.alive || o.bush || o.removed || sunk(o)) continue; const nov = m.novelty(o); if (nov < 0.25) continue; const d = dist(o.x, o.y, b.x, b.y); if (d > 900) continue;
    const s = nov * m.P.curious * (0.35 + m.d.explore * 0.45) * (1 - m.e.fear) / (1 + d / 900) * (o.held === Hand ? 0.5 : 1); if (s > bs) { bs = s; best = o; } }
  return best ? { s: bs, arg: best } : null;
}, run: function* (m, o, alt) {
  const b = m.b; const nov = m.novelty(o), neo = (1 - m.P.bold) * nov; m.inst(o).fam = Math.min(1, m.inst(o).fam + 0.12); m.d.explore = clamp(m.d.explore - 0.1);
  yield* m.orient(o, alt && alt.arg, 1.4);
  if (chance(0.6)) m.say('query', { val: 0.1, aro: 0.5 }, { vol: 0.6 });
  // approach to a cautious distance, then closer in steps
  const far = lerp(28, 80, neo);
  if (o.held === Hand) { yield* m.watchFrom(Hand.x, Hand.y, Math.max(far, m.tolerance())); return; }
  if (o.inJar) { yield* m.goTo(Jar.x - 8 * b.F, SURFMAP.jar); m.lockGaze(o, 2, 2); yield* m.wait(rnd(1, 2)); yield* m.peck(Jar.x, Jar.rim + 4, 'glass', 0.5); m.inst(o).fam = Math.min(1, m.inst(o).fam + 0.4); return; }
  const sp = m.spotNear(o.x, o.y + o.r, far); if (!sp) return; yield* m.goTo(sp.x, sp.surf); yield* m.face(o.x);
  b.T.crest = 1; m.lockGaze(o, 3, 2);
  yield* m.wait(rnd(0.8, 2.2) * (0.5 + neo));
  for (let step = 0; step < 3 && !m.canReach(o.x, o.y); step++) {
    if (o.removed || o.held) return; const nx = b.x + sign(o.x - b.x) * Math.min(Math.abs(o.x - b.x) - 15, rnd(10, 20));
    if (standable(nx, b.surf)) yield* m.goTo(nx, b.surf, { hop: true }); yield* m.face(o.x); yield* m.wait(rnd(0.4, 1.2) * (0.5 + neo));
    if (chance(0.3)) yield* m.doG(G.wingflick());
  }
  if (!m.canReach(o.x, o.y)) { if (!(yield* m.approachObj(o))) return; }
  // tentative peck
  yield* m.peck(o.x, o.y, o.def.mat === 'soft' ? 'soil' : o.def.mat === 'nut' ? 'nut' : o.def.mat, 0.6);
  if (neo > 0.25 && chance(0.4 + neo)) { const nx = b.x - b.F * rnd(14, 24); if (standable(nx, b.surf)) { b.action = new Hop(nx, b.surf, { small: true }); yield* m.waitFor(() => !b.action, 1); } m.lockGaze(o, 1.5, 2); yield* m.wait(rnd(0.6, 1.4)); }
  m.inst(o).fam = Math.min(1, m.inst(o).fam + 0.45); const k = m.know(o.type); k.fam = Math.min(1, k.fam + 0.45);
  if (o.removed || o.held) return;
  // manipulate
  if (!(yield* m.fetch(o))) return;
  if (o.type === 'bell') { yield* m.doG(G.headshake()); m.learnObj(o, 'rings', true); m.e.joy += 0.15; }
  else yield* m.doG(G.mandibulate(0.5));
  if (o.def.edible && m.d.hunger > 0.05) { m.learnObj(o, 'edible', true); yield* m.eatHeld(); return; }
  if (!o.def.edible) m.learnObj(o, 'edible', false);
  const d = yield* m.toss(); if (d) { yield* m.waitFor(() => d.rest || d.removed, 2); if (d.type === 'marble') m.learnObj(d, 'rolls', true); }
  m.d.explore = clamp(m.d.explore - 0.25); m.inst(o).fam = 1;
  if (chance(0.4)) yield* m.glanceViewer(0.8);
} });
Mind.prototype.watchFrom = function* (x, y, d) {
  const bb = this.b; const side = sign(bb.x - x) || 1; let sx = x + side * d;
  let sp = null; for (const s of [GROUND, ...SURF]) { if (s.kind === 'hand') continue; if (standable(sx, s) && Math.abs(s.top(sx) - y) < 250) { sp = { x: sx, surf: s }; break; } }
  if (sp && Math.abs(sp.x - bb.x) > 25) yield* this.goTo(sp.x, sp.surf);
  this.lockGaze('hand', 2, 1); yield* this.wait(rnd(1.5, 3));
};
BEH({ name: 'play', score: m => {
  if (m.d.hunger > 0.75 || m.e.fear > 0.3) return null; let best = null, bs = 0; const b = m.b;
  for (const o of OBJS) { if (o.held || o.cached || o.bush || o.inJar || o.def.alive || o.def.edible || o.removed || sunk(o)) continue; if (Math.abs(o.x - SCN.stump.x) < 40 && o.y < 1046 && o.type !== 'bell') continue; const d = dist(o.x, o.y, b.x, b.y);
    const s = m.d.play * m.P.play * (0.35 + m.likes(o) * 0.6) / (1 + d / 700) * (Hand.present && dist(o.x, o.y, Hand.x, Hand.y) < m.tolerance() ? 0.3 : 1); if (s > bs) { bs = s; best = o; } }
  return best ? { s: bs, arg: best } : null;
}, run: function* (m, o) {
  const b = m.b; yield* m.orient(o, null, 0.7);
  if (!(yield* m.fetch(o))) return;
  m.e.joy = clamp(m.e.joy + 0.1); const light = o.def.light || o.type === 'feather' || o.type === 'leaf';
  const r = Math.random();
  if (o.type === 'bell') {
    for (let i = 0; i < rndi(2, 4); i++) { yield* m.doG(G.headshake()); yield* m.wait(rnd(0.3, 0.8)); }
    if (chance(0.6)) { const p = m.pickSpot('rest', p => -dist(p.x, p.surf.top(p.x), b.x, b.y) + rnd(0, 150)); yield* m.goTo(p.x, p.surf); yield* m.face(p.x + b.F * 40); yield* m.wait(0.4); const d = b.drop(b.F * 20, -30); if (d) { m.lockGaze(d, 2.5, 2); yield* m.waitFor(() => d.rest, 3); if (chance(0.4)) m.say('bell', { val: 0.6, aro: 0.5 }); } }
    else yield* m.toss();
  } else if (o.type === 'marble' && b.surf === GROUND) {
    yield* m.dropHere(); for (let i = 0; i < rndi(2, 4); i++) { if (!(yield* m.approachObj(o, 13))) break; yield* m.peck(o.x, o.y, 'glass', 0.6); o.vx += b.F * rnd(80, 170); o.vy -= 20; m.lockGaze(o, 2, 2); yield* m.wait(rnd(0.8, 1.6)); }
  } else if (light && r < 0.7 && m.mem.skills.catch > 0.1) {
    // drop-and-catch in the air
    const up = Math.min(b.y - 130, 900); const fx = clamp(b.x + rnd(-80, 80), 1100, 3300); const fly = new Fly(b, fx, null, { ty: up, hoverT: 0.5, air: !b.grounded });
    yield* m.freeAction(); b.action = fly; while (!fly.done) yield;
    const d = b.drop(0, 20); if (!d) return; m.lockGaze(d, 3, 3); yield* m.wait(rnd(0.4, 0.9));
    const sk = m.mem.skills.catch; const c = new Fly(b, d.x + rnd(-10, 10), null, { ty: d.y + 70, hoverT: 0.3, air: true, speed: 380 }); b.action = c;
    while (!c.done && !d.removed) { c.tx = d.x - b.F * 20; c.o.ty = d.y + 30; if (dist(...b.beakPoint(), d.x, d.y) < 12 + sk * 10 && !d.rest) { b.grab(d); m.mem.skills.catch = Math.min(1, sk + 0.05); m.e.joy = clamp(m.e.joy + 0.25); if (c.ph === 'hover') c.o.hoverT = 0; break; } if (c.ph === 'hover') c.o.hoverT = 0; yield; }
    while (b.action && !b.action.done) yield;
    const p = m.pickSpot('rest', p => -dist(p.x, p.surf.top(p.x), b.x, b.y)); yield* m.goTo(p.x, p.surf);
    if (b.held) { yield* m.glanceViewer(0.8); if (chance(0.5)) m.say('rattle', { val: 0.6, aro: 0.6 }); yield* m.dropHere(); }
  } else if (o.def.shiny && chance(0.6)) { yield* m.stashHeld(); }
  else { for (let i = 0; i < rndi(1, 3); i++) { const d = yield* m.toss(); if (!d) break; yield* m.waitFor(() => d.rest, 2); yield* m.wait(rnd(0.3, 1)); if (i < 2 && !(yield* m.fetch(d))) break; } }
  m.d.play = clamp(m.d.play - rnd(0.3, 0.5));
} });
Mind.prototype.stashHeld = function* () { // carry a treasure to the stump and arrange it
  const b = this.b, o = b.held; if (!o) return; const st = SURFMAP.stump;
  const taken = OBJS.filter(q => q !== o && !q.held && Math.abs(q.x - SCN.stump.x) < 40 && q.y < SCN.stump.top + 2).map(q => q.x);
  let slot = st.x0 + 8; for (let x = st.x0 + 8; x < st.x1 - 6; x += 9) { if (!taken.some(t => Math.abs(t - x) < 7)) { slot = x; break; } }
  yield* this.goTo(slot - b.F * 14 < st.x0 + 3 ? slot + 12 : slot - 12, st); yield* this.face(slot);
  b.reach = [slot, st.top(slot) - 3]; yield* this.wait(0.25); const d = b.drop(); b.reach = null; if (d) { d.x = slot; d.vx = 0; }
  yield* this.wait(0.4); if (d) { yield* this.peck(d.x - b.F * 3, d.y, 'wood', 0.4); d.x += b.F * 1.5; }
  this.lockGaze(d, 1.5, 2); yield* this.wait(1); this.e.content = clamp(this.e.content + 0.1); if (chance(0.4)) this.say('purr', { val: 0.7, aro: 0.2 });
};
BEH({ name: 'collect', score: m => {
  if (m.e.fear > 0.3) return null; let best = null, bs = 0;
  for (const o of OBJS) { if (!o.shiny || o.held || o.cached || o.inJar || o.removed || sunk(o)) continue; if (Math.abs(o.x - SCN.stump.x) < 40 && o.y < SCN.stump.top + 2) continue; const s = (0.12 + o.shiny * 0.2) * m.P.play * (1 - m.novelty(o) * 0.5) / (1 + dist(o.x, o.y, m.b.x, m.b.y) / 900); if (s > bs) { bs = s; best = o; } }
  return best ? { s: bs, arg: best } : null;
}, run: function* (m, o) { yield* m.orient(o); if (!(yield* m.fetch(o))) return; yield* m.stashHeld(); } });
BEH({ name: 'cache', score: m => { // a spare bit of food lying about: the nearest worth having, carried off and buried
  if (m.d.hunger > 0.3 + 0.25 * seasonK('hoard') || W.night > 0.6) return null; let best = null, bs = 0; /* (the autumn urge to store overrides a little hunger) */
  for (const o of OBJS) { if (!hasFood(o) || o.type === 'berry' || !settled(o) || (Hand.present && dist(o.x, o.y, Hand.x, Hand.y) < m.tolerance())) continue;
    const s = (0.75 + clamp(m.likes(o), 0, 1) * 0.25) * m.near(o.x, 700); if (s > bs) { bs = s; best = o; } }
  return best ? { s: 0.25 * (1 - m.d.hunger) * (1 - m.e.fear) * (0.3 + 0.7 * bs), arg: best } : null;
}, run: function* (m, o) { yield* m.orient(o); if (!(yield* m.fetch(o))) return; yield* m.cacheHeld(); } });
BEH({ name: 'retrieve', score: m => { // dig up a store: the nearest one it remembers (a far one only when it is really hungry)
  if (!m.mem.caches.length || m.d.hunger < 0.35 - 0.15 * seasonK('cold') || W.night > 0.6) return null; let best = null, bs = 0; /* (in the cold the stores are what they live on) */
  for (const c of m.mem.caches) { const s = m.near(c.x, 900) * rnd(0.85, 1.15); if (s > bs) { bs = s; best = c; } }
  return { s: m.d.hunger * 0.75 * (1 - m.e.fear) * (0.35 + 0.65 * bs) * (m.d.hunger > 0.7 ? 1.2 : 1), arg: best };
}, run: function* (m, c) {
  const b = m.b;
  yield* m.goTo(c.x - b.F * 14, GROUND); yield* m.face(c.x);
  const o = OBJS.find(q => q.id === c.id && q.cached && Math.abs(q.x - c.x) < 20);
  yield* m.doG(G.dig([c.x, groundAt(c.x)]));
  const ci = m.mem.caches.indexOf(c); if (ci >= 0) m.mem.caches.splice(ci, 1); // forget it only once it's been dug for
  if (o) { o.cached = 0; if (yield* m.pickUp(o)) { yield* m.wait(0.2); if (o.def.edible) yield* m.eatHeld(); else yield* m.stashHeld(); } return; }
  // it's gone: search, then suspicion
  for (let i = 0; i < 3; i++) { const px = c.x + rnd(-14, 14); yield* m.doG(G.dig([px, groundAt(px)])); m.lockGaze({ x: c.x + rnd(-60, 60), y: groundAt(c.x) }, 0.7, 2); yield* m.wait(0.6); }
  m.e.frustr = clamp(m.e.frustr + 0.4); m.say('query', { val: -0.3, aro: 0.5 }); if (m.socCacheLost) m.socCacheLost(c);
  if (m.suspectSquirrel && m.suspectSquirrel(c.x)) { const r = m.sqRel(); r.raided++; r.val = clamp(r.val - 0.1, -1, 1); m.e.anger = clamp(m.e.anger + 0.45); m.sqGrudge = m.t; m.lockGaze('sq', 2, 3); m.say('rattle', { val: -0.6, aro: 0.7 }); if (DEBUG) m.note('blames the squirrel for its missing cache'); }
  if (Hand.present || c.watched) { yield* m.glanceViewer(1.2); m.lockGaze('hand', 1.5, 2); m.e.anger = clamp(m.e.anger + 0.25); m.trustDelta(-0.04, 'cache missing'); m.mem.counts.stolen++; m.say('rattle', { val: -0.5, aro: 0.6 }); }
  yield* m.doG(G.wipe());
} });
// move a cache that was watched being made, once the watchers have gone: the more it has lost, and the more it has
// stolen from others itself (it knows what a watcher may do), the more readily it does
BEH({ name: 'recache', lock: 6, score: m => {
  if (!m.mem.caches.length || W.night > 0.6 || m.e.fear > 0.3 || m.d.hunger > 0.6 || !m.relId) return null;
  const S = m.socS(), exp = Math.min(1, m.socPilExp() / 2); let best = null, bs = 0;
  for (const c of m.mem.caches) { if (!Array.isArray(c.w) || !c.w.length || c.re || c.w.some(id => socStillWatching(id, c.x))) continue; const s = m.near(c.x, 800) * (0.5 + (Number.isFinite(c.rk) ? c.rk : 0.3)); if (s > bs) { bs = s; best = c; } }
  return best ? { s: (0.05 + (Number.isFinite(best.rk) ? best.rk : 0.3) * (0.2 + 0.5 * S.susp + 0.35 * exp)) * (0.3 + 0.7 * bs), arg: best } : null;
}, run: function* (m, c) {
  const b = m.b; c.re = 1; yield* m.goTo(c.x - b.F * 14, GROUND); yield* m.face(c.x);
  m.lockGaze({ x: b.x - b.F * 200, y: b.y - 60 }, 0.6, 2); yield* m.wait(0.6); m.lockGaze({ x: b.x + b.F * 200, y: b.y - 40 }, 0.5, 2); yield* m.wait(0.4);
  if (c.w.some(id => socStillWatching(id, c.x))) { c.re = 0; return; } // they're back: not now
  const o = OBJS.find(q => q.id === c.id && q.cached && Math.abs(q.x - c.x) < 20);
  yield* m.doG(G.dig([c.x, groundAt(c.x)]));
  const ci = m.mem.caches.indexOf(c); if (ci >= 0) m.mem.caches.splice(ci, 1);
  if (!o) { m.e.frustr = clamp(m.e.frustr + 0.3); m.say('query', { val: -0.3, aro: 0.5 }); m.socCacheLost(c); return; } // too late
  o.cached = 0; if (!(yield* m.pickUp(o))) return;
  chronicle(m.relId + ' dug up the ' + o.type + ' that ' + c.w.join(' & ') + ' had watched it bury at x=' + Math.round(c.x) + ', and moved it (suspicion ' + m.socS().susp.toFixed(2) + ', own pilfering ' + m.socPilExp().toFixed(1) + ')');
  yield* m.cacheHeld(600); const nc = m.mem.caches[m.mem.caches.length - 1]; if (nc && nc.id === o.id) nc.re = 1;
} });
// come back for a cache it saw another jay make, while the owner is away
BEH({ name: 'pilferJay', lock: 5, score: m => {
  if (!m.so || W.night > 0.6 || m.e.fear > 0.35 || (m.role === 'juv' && m.b.juv && m.b.juv.age < 0.6) || m.t - (m.so.pilT || -99) < 60) return null;
  const S = m.socS(); if (!S.seenC.length) return null; let best = null, bs = 0;
  for (const c of S.seenC) { if (W.t - c.t > 2400) continue; const om = socMind(c.o);
    if (om && om.b.sleeping < 0.5 && dist(om.b.cx, om.b.cy, c.x, groundAt(c.x)) < 500) continue; // the owner is about: not now
    const kin = !om ? 1 : om.role === 'juv' ? 0.6 : m.partner && om.fm === m.partner() ? 0.7 - 0.3 * FAM.bond : m.role === 'juv' ? 1 : 0.8; // (kin steal from kin too, a little less)
    const s = kin * (0.3 + 0.7 * m.near(c.x, 800)) * (Math.abs(c.x - m.b.x) < 300 ? 1.6 : 1) * (1 - Math.max(0, om ? REL.get(m, om).like : 0) * 0.3); if (s > bs) { bs = s; best = c; } } // (most of all when passing close by)
  return best ? { s: (0.25 + m.d.hunger * 0.3 + Math.min(0.1, m.socPilExp() * 0.03)) * bs, arg: best } : null;
}, run: function* (m, c) {
  const b = m.b, S = m.socS(); m.so.pilT = m.t; { const i = S.seenC.indexOf(c); if (i >= 0) S.seenC.splice(i, 1); }
  yield* m.goTo(c.x - b.F * 14, GROUND); yield* m.face(c.x);
  const om = socMind(c.o); m.lockGaze(om ? kinHead(om.b) : { x: b.x - b.F * 200, y: b.y - 60 }, 0.6, 2); yield* m.wait(0.6);
  if (om && om.b.sleeping < 0.5 && dist(om.b.cx, om.b.cy, b.cx, b.cy) < 300) return; // the owner is watching: leave it be
  let o = null;
  for (let i = 0; i < 2 && !o; i++) { const px = c.x + (i ? rnd(-12, 12) : 0); yield* m.doG(G.dig([px, groundAt(px)])); m.logDig && m.logDig(px);
    o = OBJS.find(q => q.cached && !q.held && q.cacheOwner === 'bird' && Math.abs(q.x - px) < 18 && (q.cacheBy ? q.cacheBy !== m.relId : !m.mem.caches.some(k => k.id === q.id))); }
  if (!o) { m.e.frustr = clamp(m.e.frustr + 0.2); chronicle(m.relId + ' dug where it saw ' + c.o + ' bury something: nothing there (moved, or a fake)'); return; }
  o.cached = 0; o.rest = false; if (!(yield* m.fetch(o))) return;
  S.pil = Math.min(50, S.pil + 1); m.e.joy = clamp(m.e.joy + 0.2);
  chronicle(m.relId + ' pilfered ' + c.o + "'s " + o.type + ' at x=' + Math.round(c.x) + ' (own pilfering now ' + S.pil + ')');
  for (const f of FLOCK) if (f.m && f.m !== m) { const k = f.m.mem.caches.find(k => k.id === o.id); if (k) f.m.onCachePilfered(o, m, k); } // the owner may be watching after all
  if (b.held !== o) return;
  if (o.def.edible && (m.d.hunger > 0.3 || m.role === 'juv')) yield* m.eatHeld(); else if (m.role !== 'juv') yield* m.cacheHeld(600); else yield* m.dropHere();
} });
BEH({ name: 'crackNut', lock: 6, score: m => {
  if (m.e.fear > 0.35 || W.night > 0.6) return null; let nut = null, nk = 0;
  for (const o of OBJS) { if (o.type !== 'walnut' || o.held || o.cached || o.inJar || o.removed || (o.inWater && o.y > W.waterY + 4) || !settled(o)) continue; const k = m.near(o.x, 800); if (k > nk) { nk = k; nut = o; } }
  const heldNut = m.b.held && m.b.held.type === 'walnut';
  if (!nut && !heldNut) return null; const fav = m.P.favFood === 'nut' ? 1.3 : 1;
  return { s: (m.d.hunger * 0.75 + m.d.play * 0.15 + 0.05) * fav * (m.history.slice(-3).includes('crackNut') ? 0.5 : 1) * (heldNut ? 1 : 0.3 + 0.7 * nk), arg: heldNut ? m.b.held : nut };
}, run: function* (m, nut) {
  const b = m.b, sk = m.mem.skills;
  yield* m.orient(nut, null, 0.8); if (!(yield* m.fetch(nut))) return;
  // ask for help? (bring it to a trusted hand)
  if (sk.nut < 0.3 && m.mem.trust > 0.5 && Hand.present && Hand.speed < 60 && chance(0.5)) { yield* m.bringToHand(); m.say('beg', { val: 0.3, aro: 0.6 }, { n: 3 }); yield* m.wait(1.5); return; }
  for (let attempt = 0; attempt < 4; attempt++) {
    if (!b.held || b.held !== nut) { if (nut.removed) break; if (!(yield* m.fetch(nut))) return; }
    const knowsAnvil = !!m.mem.anvil;
    if (!knowsAnvil && (attempt === 0 || chance(0.4))) {
      // hammer it with the beak where we are
      yield* m.dropHere(); yield* m.face(nut.x);
      for (let i = 0; i < rndi(4, 8); i++) { if (!m.canReach(nut.x, nut.y)) { if (!(yield* m.approachObj(nut))) break; } yield* m.peck(nut.x, nut.y, nut.def.mat === 'nut' ? 'nut' : 'stone', 1); nut.vx += rnd(-15, 15); }
      m.e.frustr = clamp(m.e.frustr + 0.15); if (chance(0.5)) yield* m.doG(G.wipe());
      if (!(yield* m.fetch(nut))) return; continue;
    }
    // drop it from height: onto the anvil if known, else from a perch
    let tx, H;
    if (knowsAnvil || sk.nut > 0.25) { tx = (m.mem.anvil ? m.mem.anvil.x : SCN.anvil.x) + rnd(-12, 12); H = (m.mem.anvil ? m.mem.anvil.h : 130) + rnd(0, 40) + attempt * 25; }
    else if (chance(0.5)) { tx = b.x + rnd(-80, 80); H = rnd(60, 220); }
    else { const hard = pick([SURFMAP.anvil, SURFMAP.fall, SURFMAP.wall, SURFMAP.step]); tx = lerp(hard.x0, hard.x1, rnd(0.3, 0.7)); H = rnd(70, 200); }
    if (tx > W.wx0 - 24 && tx < W.wx1 + 24) tx = tx - W.wx0 < W.wx1 - tx ? W.wx0 - rnd(30, 70) : W.wx1 + rnd(30, 70); // not over the pond: the nut would only sink
    const sup = supportBelow(tx, 600); const ty = sup.y - H;
    const fly = new Fly(b, tx - b.F * 0, null, { ty: ty + 24, hoverT: 0.55, air: !b.grounded }); yield* m.freeAction(); b.action = fly;
    while (!fly.done && fly.ph !== 'hover') yield;
    m.lockGaze({ x: tx, y: sup.y }, 1.5, 3); yield* m.wait(0.25);
    const d = b.drop(0, 10); const dropH = sup.y - (d ? d.y : ty); m.lockGaze(d, 2.5, 3);
    while (!fly.done) yield;
    yield* m.waitFor(() => !d || d.removed || d.rest, 2.5);
    if (d && d.removed && d.kernel) {
      // success!
      m.mem.counts.nutsCracked++; sk.nut = Math.min(1, sk.nut + 0.2); m.e.joy = clamp(m.e.joy + 0.4); m.e.surprise = 0.6;
      if (d.crackedOn === 'stone') m.mem.anvil = { x: d.x, h: Math.max(110, Math.min(dropH, m.mem.anvil ? m.mem.anvil.h : 999)) };
      if (m.socShow) m.socShow('cracked', d.x, d.y, { r: 700 });
      const k = d.kernel; const p = m.spotNear(k.x, k.y, 14); if (p) yield* m.goTo(p.x, p.surf);
      if (chance(0.6)) yield* m.glanceViewer(1);
      if (yield* m.fetch(k)) { if (m.d.hunger > 0.15 + 0.25 * seasonK('hoard') || chance(0.6 - 0.35 * seasonK('hoard'))) yield* m.eatHeld(); else yield* m.cacheHeld(); }
      return;
    }
    sk.nut = Math.min(1, sk.nut + 0.02); m.e.frustr = clamp(m.e.frustr + 0.12);
    if (!d || d.removed || (d.inWater && d.y > W.waterY + 3)) break;
    const p = m.spotNear(d.x, d.y + d.r, 14); if (!p) break; yield* m.goTo(p.x, p.surf);
    m.lockGaze(d, 1, 2); yield* m.wait(rnd(0.4, 1));
    if (m.e.frustr > 0.7) { yield* m.doG(G.wipe()); m.say('growl', { val: -0.4, aro: 0.5 }, { vol: 0.5 }); break; }
  }
} });
Mind.prototype.bringToHand = function* () {
  const b = this.b; if (!Hand.present) return;
  if (Hand.surf && this.mem.trust > 0.5) { yield* this.goTo(Hand.surf.x0 + (Hand.surf.x1 - Hand.surf.x0) * 0.5, Hand.surf); if (b.surf === Hand.surf) { yield* this.glanceViewer(0.8); const o = b.drop(); if (o) { Hand.catchObj(o); } } return; }
  const side = sign(b.x - Hand.x) || 1; const gx = Hand.x + side * 26; if (standable(gx, GROUND)) yield* this.goTo(gx, GROUND);
  yield* this.face(Hand.x); yield* this.glanceViewer(0.7); const o = b.drop(-side * 30, -60); if (o) this.lockGaze('hand', 2, 2);
};
BEH({ name: 'jar', lock: 8, score: m => {
  const food = OBJS.find(o => o.inJar && o.def.edible && !o.held); if (!food || m.e.fear > 0.35 || W.night > 0.6) return null;
  const recentFail = m.jarGaveUp && m.t - m.jarGaveUp < 90;
  return { s: (m.d.hunger * 0.6 + m.e.curious * 0.25 + m.P.curious * 0.2) * (recentFail ? 0.25 : 1) * (Hand.present && Math.abs(Hand.x - Jar.x) < m.tolerance() ? 0.4 : 1), arg: food };
}, run: function* (m, food) {
  const b = m.b, rim = SURFMAP.jar, sk = m.mem.skills;
  yield* m.orient(food, null, 1.2);
  const onRim = function* () { if (b.surf !== rim) { yield* m.goTo(Jar.x - 10, rim); } yield* m.face(Jar.x + 20); };
  const reachable = () => food.y - Jar.rim < 30;
  for (let round = 0; round < 12; round++) {
    if (food.removed || !food.inJar) return;
    yield* onRim(); m.lockGaze(food, 1.5, 2); yield* m.wait(rnd(0.4, 0.9) * (1 - sk.jar * 0.6));
    if (reachable()) {
      const t0 = m.t; while (m.t - t0 < 0.3) { b.reach = [food.x, food.y]; yield; } b.reach = null;
      if (dist(...b.beakPoint(), food.x, food.y) < 30) { b.grab(food); Snd.splash(food.x, food.y, 0.2); yield* m.wait(0.3); m.mem.counts.jarSolved++; sk.jar = Math.min(1, sk.jar + 0.25); m.e.joy = clamp(m.e.joy + 0.4); yield* m.glanceViewer(0.9); yield* m.goTo(Jar.x - 40, GROUND); yield* m.eatHeld(); return; }
    }
    // try to reach in (fails)
    if (round < 2 || chance(0.3)) { const t0 = m.t; while (m.t - t0 < 0.45) { b.reach = [food.x, food.y]; yield; } b.reach = null; Snd.peck(Jar.x, Jar.rim + 10, 'glass', 0.4); m.e.frustr = clamp(m.e.frustr + 0.12); yield* m.wait(0.4); }
    // what raises the water? use knowledge, else experiment
    const known = OBJS.filter(o => !o.held && !o.inJar && !o.cached && !o.bush && !o.removed && m.know(o.type).displace === true && dist(o.x, o.y, Jar.x, Jar.rim) < 900);
    let cand = known;
    if (!cand.length) {
      if (sk.jar < 0.05 && round < 2 && chance(0.6)) { m.lockGaze({ x: Jar.x + rnd(-200, 200), y: groundAt(Jar.x) }, 1, 2); yield* m.wait(rnd(0.8, 1.6)); if (chance(0.5)) yield* m.doG(G.wipe()); continue; }
      cand = OBJS.filter(o => !o.held && !o.inJar && !o.cached && !o.bush && !o.removed && !o.def.alive && o.r < 7.5 && o.type !== 'stick' && m.know(o.type).displace !== false && dist(o.x, o.y, Jar.x, Jar.rim) < 700);
      if (!cand.length) break;
      m.lockGaze(pick(cand), 1, 2); yield* m.wait(rnd(0.5, 1.2));
    }
    cand.sort((p, q) => Math.abs(p.x - Jar.x) - Math.abs(q.x - Jar.x)); const o = chance(0.75) ? cand[0] : pick(cand);
    if (!(yield* m.fetch(o))) continue;
    yield* onRim(); const lv0 = Jar.level; yield* m.wait(0.2);
    b.reach = [Jar.x + 2, Jar.rim + 6]; yield* m.wait(0.2); const d = b.drop(); b.reach = null; if (d) { d.x = Jar.x + rnd(-4, 4); d.y = Jar.rim + 2; d.vx = 0; }
    m.lockGaze(food, 2, 3); yield* m.waitFor(() => !d || d.inJar, 1); yield* m.wait(0.7);
    const rose = Jar.level < lv0 - 3;
    if (d) { const k = m.know(d.type); if (k.displace === null || k.displace === undefined) { k.displace = rose; if (rose) { m.e.surprise = 0.8; b.sp.crest.kick(10); m.say('query', { val: 0.4, aro: 0.7 }); sk.jar = Math.min(1, sk.jar + 0.15); if (DEBUG) m.note('insight: ' + d.type + ' raises water'); } } }
    if (m.e.frustr > 0.9) break;
  }
  m.jarGaveUp = m.t; m.e.frustr = clamp(m.e.frustr + 0.2); yield* m.doG(G.wipe()); m.say('growl', { val: -0.3, aro: 0.4 }, { vol: 0.5 });
} });
BEH({ name: 'tin', lock: 5, score: m => {
  const a = m.mem.assoc.tin || 0; if (a < 0.25 || m.e.fear > 0.3 || W.night > 0.6 || (m.tinT && m.t - m.tinT < 70)) return null;
  return { s: m.d.hunger * a * 0.8 * (Hand.present ? 0.5 : 1) * (0.5 + m.P.curious * 0.5) };
}, run: function* (m) {
  const b = m.b, sk = m.mem.skills; m.tinT = m.t;
  yield* m.orient({ x: Tin.x, y: Tin.y - 20 });
  yield* m.goTo(Tin.x - 26, GROUND); yield* m.face(Tin.x);
  for (let i = 0; i < rndi(3, 6); i++) {
    yield* m.peck(Tin.x - 14, Tin.y - 25, 'metal', 0.7); Tin.pry = 0.5 + rnd(0.5); World_onSound && World_onSound('tin', Tin.x, Tin.y, 0.3, null);
    if (chance(0.06 + sk.tin * 0.35)) {
      Tin.open(); sk.tin = Math.min(1, sk.tin + 0.15); m.mem.counts.tinOpened++; m.e.joy = clamp(m.e.joy + 0.4); m.e.surprise = 0.6;
      const t = spawn('treat', Tin.x - 6, Tin.y - 26, { vx: -40, vy: -120 }); yield* m.wait(0.6); yield* m.glanceViewer(0.6);
      if (yield* m.fetch(t)) yield* m.eatHeld(); return;
    }
  }
  sk.tin = Math.min(1, sk.tin + 0.03); m.e.frustr = clamp(m.e.frustr + 0.2); yield* m.doG(G.wipe());
} });
BEH({ name: 'hunt', score: m => {
  let best = null, bs = 0;
  for (const o of OBJS) { if (!o.def.alive || o.held || o.removed || sunk(o)) continue; const d = dist(o.x, o.y, m.b.x, m.b.y); if (d > 700) continue; const s = (m.d.hunger * 0.7 + m.d.play * 0.3 + 0.1) * (1 - m.e.fear) / (1 + d / 500); if (s > bs) { bs = s; best = o; } }
  return best ? { s: bs * 1.2, arg: best } : null;
}, run: function* (m, o) {
  const b = m.b; m.lockGaze(o, 1, 3); yield* m.wait(rnd(0.3, 0.7)); b.sp.crest.kick(-5);
  if (o.type === 'beetle') {
    const sp = m.spotNear(o.x, o.y, 40); if (sp) yield* m.goTo(sp.x, sp.surf);
    m.lockGaze(o, 3, 3); b.gesture('stalk', 1.2, (b, u, T) => { T.crouch = 0.8; T.ba = -0.15; T.neck = 0.3; T.tailA = 0.05; });
    yield* m.wait(rnd(0.5, 1.2));
    if (!(yield* m.approachObj(o, 14, { speed: 60 }))) return;
    yield* m.peck(o.x, o.y, 'soil', 0.8);
    if (!o.removed && chance(0.75) && m.canReach(o.x, o.y)) { b.grab(o); yield* m.doG(G.headshake()); yield* m.eatHeld(); }
    else if (!o.removed) { o.dir = sign(o.x - b.x); o.walk = 30; }
  } else {
    for (let i = 0; i < 3 && !o.removed && !o.held; i++) {
      const f = new Fly(b, o.x - sign(o.x - b.x) * 22, null, { ty: o.y + 26, hoverT: 0.4, air: !b.grounded, speed: 400 }); yield* m.freeAction(); b.action = f;
      while (!f.done) { f.tx = o.x - b.F * 22; f.o.ty = o.y + 26; if (dist(...b.beakPoint(), o.x, o.y) < 14 + m.mem.skills.catch * 10) { b.grab(o); Snd.click(o.x, o.y, 2400, 4, 0.02, 0.2); if (f.ph === 'hover') f.o.hoverT = 0; break; } if (f.ph === 'hover') { b.reach = [o.x, o.y]; } yield; }
      b.reach = null; while (b.action && !b.action.done) yield;
      if (b.held === o) break; o.flee = true; m.e.frustr = clamp(m.e.frustr + 0.1);
    }
    const p = m.pickSpot('rest', p => -dist(p.x, p.surf.top(p.x), b.x, b.y)); yield* m.goTo(p.x, p.surf);
    if (b.held === o) { m.mem.skills.catch = Math.min(1, m.mem.skills.catch + 0.04); yield* m.eatHeld(); }
  }
} });
BEH({ name: 'explore', lock: 4, score: m => W.night > 0.6 ? null : { s: m.d.explore * 0.38 * (1 - m.e.fear) + (m.t - m.lastTaskEnd > 30 ? 0.05 : 0) }, run: function* (m) {
  const b = m.b; const places = [() => ({ x: rnd(2800, 3120), surf: SURFMAP.log, mat: 'wood' }), () => ({ x: rnd(3310, 3540), surf: SURFMAP.wall, mat: 'stone' }), () => ({ x: rnd(3195, 3215), surf: SURFMAP.post, mat: 'wood' }), () => { const s = pick(TREE.perches); return { x: lerp(s.x0, s.x1, rnd(0.2, 0.8)), surf: s, mat: 'wood' }; }, () => ({ x: rnd(2420, 2460), surf: SURFMAP.fall, mat: 'stone' }), () => ({ x: meadowX(m.refX(), 900), surf: GROUND, mat: 'soil' }), () => { const s = pick(OAK.perches); return { x: lerp(s.x0, s.x1, rnd(0.2, 0.8)), surf: s, mat: 'wood' }; }, () => ({ x: rnd(SCN.fence.x0 + 20, SCN.fence.x1 - 20), surf: SURFMAP.fence, mat: 'wood' })];
  let p = null; for (let i = 0; i < 4 && !p; i++) { const c = places.map(f => f()).filter(q => q.surf && standable(q.x, q.surf)); p = weightedPick(c, q => m.near(q.x, 700)); } if (!p) return; // somewhere to poke about in, seldom far off
  m.lockGaze({ x: p.x, y: p.surf.top(p.x) }, 0.8, 2); yield* m.wait(rnd(0.3, 0.7));
  yield* m.goTo(p.x, p.surf);
  const end = m.t + rnd(5, 11);
  while (m.t < end) {
    const r = Math.random();
    if (r < 0.4) { const px = b.x + b.F * rnd(12, 20), py = ((b.surf && b.surf.top(px)) ?? b.y); yield* m.peck(px, py, p.mat === 'soil' ? 'soil' : p.mat, 0.7); if (chance(0.25)) yield* m.peck(px, py, p.mat, 0.8); if (p.mat === 'wood' && chance(0.12)) { yield* m.doG(G.mandibulate(0.4)); yield* m.doG(G.swallow()); m.d.hunger = clamp(m.d.hunger - 0.05); } }
    else if (r < 0.6) { const nx = b.x + rnd(-30, 30); if (standable(nx, b.surf)) yield* m.goTo(nx, b.surf, { hop: true }); }
    else { m.lockGaze({ x: b.x + rnd(-400, 400), y: b.y + rnd(-200, 100) }, 1, 1); yield* m.wait(rnd(0.6, 1.6)); }
  }
  m.d.explore = clamp(m.d.explore - 0.45);
} });
// ---------- social behaviours with the hand ----------
BEH({ name: 'watch', score: m => Hand.present && Hand.vis > 0.5 ? { s: (0.08 + m.e.curious * 0.15 + m.expect * (Hand.holding && Hand.holding.def.edible && m.d.hunger > 0.3 ? 0.15 : 0.55) + m.d.social * Math.max(0, m.mem.trust) * 0.35 + (Hand.holding ? 0.12 : 0)) * (1 - m.e.fear * 0.6) } : null, run: function* (m) {
  const b = m.b; const d = Math.max(m.tolerance() * 1.25, 50);
  if (Math.abs(b.x - Hand.x) > d * 2.2 || (b.surf === GROUND && Math.abs(b.y - Hand.y) > 300)) { const side = sign(b.x - Hand.x) || 1; const p = m.pickSpot('view', p => -Math.abs(Math.abs(p.x - Hand.x) - d) - Math.abs(p.surf.top(p.x) - Hand.y) * 0.4 + (sign(p.x - Hand.x) === side ? 30 : 0)); yield* m.goTo(p.x, p.surf); }
  const end = m.t + rnd(3, 7);
  while (m.t < end && Hand.present) {
    m.lockGaze('hand', 1.2, 1); yield* m.face(Hand.x);
    if (m.expect > 0.45 && m.mem.trust > 0.2) { yield* m.doG(G.beg()); if (chance(0.6)) m.say('beg', { val: 0.3, aro: 0.6 }, { n: rndi(2, 4) }); }
    else if (chance(0.3)) yield* m.doG(chance(0.5) ? G.bob() : G.tailflick());
    else if (chance(0.15)) yield* m.glanceViewer(rnd(0.6, 1.4));
    yield* m.wait(rnd(0.5, 1.4));
    // inch closer if comfortable
    if (m.mem.trust > 0.15 && Hand.speed < 40 && Math.abs(b.x - Hand.x) > m.tolerance() * 1.1 + 15 && b.surf && b.surf.kind !== 'hand' && chance(0.5)) { const nx = b.x + sign(Hand.x - b.x) * rnd(10, 22); if (standable(nx, b.surf)) yield* m.goTo(nx, b.surf, { hop: true }); }
  }
  if (m.expect > 0.4 && !Hand.holding) { m.e.frustr = clamp(m.e.frustr + 0.05); }
} });
BEH({ name: 'visit', lock: 3, score: m => {
  if (!Hand.present || m.mem.trust < 0.32 || m.e.fear > 0.25 || Hand.stillT < 1.2) return null;
  return { s: (m.d.social * m.mem.trust * 0.95 + m.expect * 0.4) * m.P.social * 1.4 * (Hand.surf ? 1.3 : 0.8) * (m.visitT && m.t - m.visitT < 30 ? 0.3 : 1) };
}, run: function* (m) {
  const b = m.b; m.visitT = m.t;
  m.lockGaze('hand', 1, 2); yield* m.wait(rnd(0.4, 1.2) * (1.2 - m.mem.trust));
  if (Hand.surf && m.mem.trust > 0.45) {
    const s = Hand.surf; yield* m.goTo((s.x0 + s.x1) / 2 + rnd(-4, 4), s, { quick: true });
    if (b.surf !== Hand.surf) return;
    m.d.social = clamp(m.d.social - 0.2); m.trustDelta(0.015, 'perched on hand'); m.e.joy = clamp(m.e.joy + 0.15);
    const end = m.t + rnd(6, 16);
    while (m.t < end && b.surf === Hand.surf) {
      const r = Math.random();
      if (r < 0.25) { const fx = b.x + b.F * rnd(4, 10); const fy = (s.top(fx) ?? b.y) + 2; yield* m.peck(fx, fy, 'hand', 0.4); m.inspectHand = (m.inspectHand || 0) + 1; }
      else if (r < 0.4) yield* m.glanceViewer(rnd(0.8, 2));
      else if (r < 0.52) { m.say(chance(0.5) ? 'purr' : 'coo', { val: 0.6, aro: 0.25 }); yield* m.wait(0.5); }
      else if (r < 0.62) yield* m.preenBout(1);
      else if (r < 0.7 && m.expect > 0.3) { yield* m.doG(G.beg()); m.say('beg', { val: 0.3, aro: 0.5 }, { n: 2 }); }
      else if (r < 0.78) yield* m.doG(G.shake());
      else yield* m.wait(rnd(0.5, 1.5));
    }
    if (b.surf === Hand.surf) { const p = m.pickSpot('rest', p => -dist(p.x, p.surf.top(p.x), b.x, b.y) * 0.5 + rnd(0, 200)); yield* m.goTo(p.x, p.surf); }
  } else {
    // come close and inspect the hand on the ground or nearby perch
    const side = sign(b.x - Hand.x) || 1; const gx = Hand.x + side * rnd(22, 34);
    let surf = supportBelow(gx, Hand.y - 10).s; if (!standable(gx, surf)) surf = GROUND; if (!standable(gx, surf)) return;
    yield* m.goTo(gx, surf); yield* m.face(Hand.x);
    m.lockGaze('hand', 1.5, 2); yield* m.wait(rnd(0.5, 1.2));
    if (m.canReach(Hand.x, Hand.y)) { yield* m.peck(Hand.x, Hand.y, 'hand', 0.4); m.inspectHand = (m.inspectHand || 0) + 1; }
    yield* m.wait(rnd(0.5, 1.5)); if (chance(0.5)) yield* m.glanceViewer(1);
    m.d.social = clamp(m.d.social - 0.12); m.trustDelta(0.008, 'close to hand');
  }
} });
BEH({ name: 'takeFood', pri: 1, lock: 2, score: m => {
  const o = Hand.holding; if (!Hand.present || !o || !o.def.edible) return null; const k = m.know(o.type); if (k.edible === false) return null;
  const greed = m.d.hunger * 0.9 + (m.P.favFood === o.def.taste ? 0.25 : 0) + 0.15; const brave = clamp(m.mem.trust + 0.25 + greed * 0.5 + m.P.bold * 0.3 - m.e.fear);
  return brave > 0.5 ? { s: greed * brave * 1.2, arg: o } : null;
}, run: function* (m, o) {
  const b = m.b; m.lockGaze(o, 1, 2); yield* m.wait(rnd(0.3, 1) * (1.3 - m.mem.trust));
  if (Hand.surf && m.mem.trust > 0.5 && chance(0.6)) { yield* m.goTo((Hand.surf.x0 + Hand.surf.x1) / 2, Hand.surf, { quick: true }); }
  else { const side = sign(b.x - o.x) || 1; let sx = o.x + side * 20; let s = supportBelow(sx, o.y - 10).s; if (!standable(sx, s) || s.top(sx) - o.y > 45) { s = null; } if (s) yield* m.goTo(sx, s); }
  for (let i = 0; i < 3 && Hand.holding === o; i++) {
    if (m.canReach(o.x, o.y)) { const t0 = m.t; while (m.t - t0 < 0.12) { b.reach = [o.x, o.y]; yield; } b.reach = null; if (Hand.holding === o && dist(...b.beakPoint(), o.x, o.y) < 22) { b.grab(o); Snd.peck(o.x, o.y, 'hand', 0.3); break; } }
    else { // hover-snatch
      const f = new Fly(b, o.x - sign(o.x - b.x || 1) * 26, null, { ty: o.y + 26, hoverT: 0.5, air: !b.grounded }); yield* m.freeAction(); b.action = f;
      while (!f.done) { f.tx = o.x - b.F * 26; f.o.ty = o.y + 26; if (f.ph === 'hover') { b.reach = [o.x, o.y]; if (dist(...b.beakPoint(), o.x, o.y) < 12 && Hand.holding === o) { b.grab(o); f.o.hoverT = 0; } } yield; }
      b.reach = null;
      if (b.held !== o && b.mode === 'fly') { const p = m.pickSpot('rest', p => -dist(p.x, p.surf.top(p.x), b.x, b.y)); yield* m.goTo(p.x, p.surf); }
    }
  }
  if (b.held !== o) return;
  m.mem.counts.fed++; m.outcome('food', 1); m.trustDelta(0.06, 'fed from hand'); if (m.socShow) m.socShow('fedByHand', b.cx, b.cy, {}); m.e.joy = clamp(m.e.joy + 0.3); m.d.social = clamp(m.d.social - 0.1);
  if (m.mem.trust < 0.45 && !(b.surf && b.surf.kind === 'hand')) { const p = m.safePerch(Hand.x, Hand.y); yield* m.goTo(p.x, p.surf); }
  else if (b.mode === 'fly' || !b.surf) { const p = m.pickSpot('rest', p => -dist(p.x, p.surf.top(p.x), b.x, b.y)); yield* m.goTo(p.x, p.surf); }
  if (m.d.hunger < 0.2 && o.type !== 'berry' && chance(0.5)) yield* m.cacheHeld(); else yield* m.eatHeld();
  if (Hand.present && chance(0.5)) { yield* m.glanceViewer(0.8); if (m.mem.trust > 0.4) m.say('purr', { val: 0.7, aro: 0.3 }); }
} });
BEH({ name: 'steal', score: m => {
  const o = Hand.holding; if (!Hand.present || !o || o.def.edible || m.mem.trust < 0.15 || m.e.fear > 0.2) return null;
  return { s: m.d.play * m.P.play * (0.3 + m.likes(o) * 0.6) * 0.9, arg: o };
}, run: function* (m, o) {
  const b = m.b; m.lockGaze(o, 1.5, 2); yield* m.wait(rnd(0.6, 1.5)); yield* m.glanceViewer(0.6);
  const f = new Fly(b, o.x - sign(o.x - b.x || 1) * 26, null, { ty: o.y + 26, hoverT: 0.4, air: !b.grounded, speed: 380 }); yield* m.freeAction(); b.action = f;
  while (!f.done) { f.tx = o.x - b.F * 26; f.o.ty = o.y + 26; if (f.ph === 'hover') { b.reach = [o.x, o.y]; if (dist(...b.beakPoint(), o.x, o.y) < 13 && Hand.holding === o) { b.grab(o); f.o.hoverT = 0; Snd.flap(b.cx, b.cy, 1); } } yield; }
  b.reach = null; const p = m.safePerch(Hand.x, Hand.y); yield* m.goTo(p.x, p.surf);
  if (b.held === o) { m.e.joy = clamp(m.e.joy + 0.3); m.say('rattle', { val: 0.7, aro: 0.7 }); yield* m.glanceViewer(1); if (o.shiny) yield* m.stashHeld(); else { yield* m.wait(rnd(1, 3)); yield* m.dropHere(); } }
} });
BEH({ name: 'gift', lock: 4, score: m => {
  if (!Hand.present || m.mem.trust < 0.55 || m.mem.fam < 0.3 || m.e.fear > 0.15 || Hand.holding || Hand.speed > 60) return null;
  if (m.giftT && m.t - m.giftT < 150) return null;
  return { s: (m.d.social * m.P.social * 1.1 + 0.12) * m.mem.trust };
}, run: function* (m) {
  const b = m.b; m.giftT = m.t;
  const items = OBJS.filter(o => !o.held && !o.cached && !o.inJar && !o.bush && !o.def.alive && !o.removed && o.type !== 'stick' && dist(o.x, o.y, b.x, b.y) < 900);
  if (!items.length) return; items.sort((p, q) => (m.likes(q) * 0.5 - dist(q.x, q.y, b.x, b.y) / 900) - (m.likes(p) * 0.5 - dist(p.x, p.y, b.x, b.y) / 900));
  const o = items[0]; yield* m.orient(o, 'hand', 1);
  if (!(yield* m.fetch(o))) return;
  m.giftPending = { o, t: m.t + 4 }; // set before handing over: the hand can take it the moment it's let go
  yield* m.bringToHand();
  m.mem.counts.gifts++; m.lockGaze('hand', 2, 2); yield* m.wait(1.2); yield* m.glanceViewer(1.2);
  if (chance(0.5)) m.say('coo', { val: 0.7, aro: 0.3 });
} });
BEH({ name: 'scold', score: m => Hand.present && m.e.anger > 0.35 ? { s: m.e.anger * 0.9 } : null, run: function* (m) {
  const b = m.b; const d = Math.max(60, m.tolerance()); yield* m.watchFrom(Hand.x, Hand.y, d);
  for (let i = 0; i < rndi(1, 3); i++) { m.lockGaze('hand', 2, 3); yield* m.doG(G.threat(1.2)); m.say(chance(0.5) ? 'rattle' : 'alarm', { val: -0.7, aro: 0.8 }, { n: 2 }); yield* m.wait(rnd(0.5, 1.2)); }
  m.e.anger = clamp(m.e.anger - 0.3);
} });
BEH({ name: 'mimic', score: m => (m.e.content > 0.4 && Object.keys(m.b.voice.heard).length && (!m.mimicT || m.t - m.mimicT > 60) && W.night < 0.5) ? { s: 0.12 * m.P.vocal + m.e.content * 0.05 } : null, run: function* (m) {
  const b = m.b; m.mimicT = m.t; yield* m.wait(rnd(0.5, 1.5)); b.sp.fluff.kick(3);
  const tok = b.voice.pickMimic(); m.say('mimic', { val: 0.4, aro: 0.3 }, { token: tok }); yield* m.wait(1.2);
  if (chance(0.5)) { yield* m.wait(rnd(0.5, 1.5)); m.say('mimic', { val: 0.4, aro: 0.3 }, { token: tok }); yield* m.wait(1); }
  if (Hand.present && chance(0.4)) yield* m.glanceViewer(1);
} });
