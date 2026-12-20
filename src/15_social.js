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
    const chk = (n) => this.later(0.08, () => { if (o.removed) return; if (dist(o.x, o.y, b.cx, b.cy) < 26 && Math.hypot(o.vx, o.vy) > 150) { this.mem.counts.thrownAt++; this.trustDelta(-0.12, 'hit by thrown object'); this.e.anger = clamp(this.e.anger + 0.3); this.socShow('handBad', b.cx, b.cy, { what: 'hit by something thrown' }); if (b.grounded) this.flee(o.x, o.y, 1, 'hand'); o.vx *= -0.4; o.vy = -80; } else if (n > 0) chk(n - 1); });
    chk(8);
  } else this.lockGaze(o, 1.5, 1);
};
Mind.prototype.onPoke = function (part, speed) {
  const b = this.b, tr = this.mem.trust; this.mem.counts.poked++;
  if (this.task && this.task.name === 'sleep') this.wake(1);
  this.e.surprise = 1; this.e.fear = clamp(this.e.fear + 0.45 - tr * 0.25); this.e.anger = clamp(this.e.anger + 0.25 + this.mem.counts.poked * 0.01);
  this.trustDelta(-0.04, 'poked'); this.socShow('handBad', b.cx, b.cy, { what: 'poked' });
  b.sp.crest.kick(14); b.sp.crouch.kick(-8); b.sp.fluff.kick(-4);
  if (this.e.anger > 0.55 && tr > 0.1 && chance(0.6)) { this.startTask('bite', this.runBite(), 8); return; }
  if (b.surf && b.surf.kind === 'hand') { this.flee(Hand.x, Hand.y, 0.9, 'hand'); return; }
  this.flee(Hand.x, Hand.y, 0.85, 'hand');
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

// ---------- the jays' society: what each jay makes of the others, what it has seen them do, and whose word it takes ----------
// Nothing here is a scripted scene. Each jay keeps, for every other animal it deals with (each other jay, the hand, the
// squirrel, the owl, each kind of small visitor), a relationship built from what has actually happened between them (REL:
// familiarity, liking, fear, and a short log), plus a few social facts of its own (mem.soc, saved with it):
//  - cred: how far it believes each other jay's alarm calls. An alarm says what it is about (the owl, a 'hawk', the
//    squirrel, the hand); a listener reacts as much as it believes the caller and as its own experience of that thing says
//    (a jay that trusts the hand shrugs off an alarm about it), then looks for itself a few seconds later: a call that
//    turns out true raises its belief in the caller, a false one lowers it, a false one that left the caller eating in
//    its place lowers it a lot. So a jay that cries 'hawk' to clear the feeder gets away with it once or twice, and then
//    is ignored (even when it is right).
//  - rank and tolerance: an order at food. A dominant, hungry jay displaces another from the feeder or the berries unless
//    it tolerates it: its own young (less so as the young one grows up: weaning), its mate (by how strong the bond is and
//    how they have got on). When food is scarce everyone is less tolerant; a hungry, bold bird close in rank may stand its
//    ground, and the winner of the face-off rises in the order.
//  - caches: who was watching when it buried something (the squirrel, another jay); a watched bird fakes a burial or
//    buries far from the watcher, and later, when the watchers have gone, digs it up and moves it, more readily the more
//    it has lost and the more it has pilfered itself (it knows what a watcher may do because it has done it). A jay that
//    saw another bury something may come back for it when the owner is away; an owner that sees the theft flies at the
//    thief and may take it back; one that finds a cache gone later blames whoever watched it being made.
//  - social learning (KNOW): watching another succeed somewhere (the feeder, the hand, an anvil stone) or come to grief
//    there teaches the watcher too, most of all a young bird watching its parents: a juvenile learns to use the feeder,
//    and to trust a hand that feeds its parents, by watching them.
//  - calls: food calls bring the family to a rich place (not with the squirrel about to hear); contact calls bring a mate
//    back when they are far apart; the first jay to find the owl at dawn calls the others to mob it, from far off.
const SOC = { plenty: 0.6, plentyT: -99 };
function socDefault() { return { v: 1, rel: {}, cred: {}, blame: {}, susp: 0, trick: -1, pil: 0, lost: 0, rank: -1, seenC: [], know: [] }; }
const socNum = (v, a, b, d) => Number.isFinite(v) ? clamp(v, a, b) : d;
const socMind = id => { for (const f of FLOCK) if (f.m && f.m.relId === id) return f.m; return null; };
// how much food there is about: the ecology's own measure if it has one, else what the feeder, sunflowers and bush hold
function socPlenty(x) {
  if (typeof ECO !== 'undefined' && ECO && typeof ECO.richness === 'function') { try {
    if (x !== undefined) { const v = ECO.richness(x); if (Number.isFinite(v)) return clamp(v); }
    else if (ECO.rich && ECO.rich.length) { const L = Array.from(ECO.rich).sort((a, b) => b - a).slice(0, Math.max(3, ECO.rich.length >> 2)), v = L.reduce((a, b) => a + b, 0) / L.length; if (Number.isFinite(v)) return clamp(v); } // (the richer stretches are what a jay ranging the whole meadow lives on)
  } catch (e) { } }
  const F = EAST.feeder, sun = EAST.sun.reduce((a, s) => a + s.seeds / s.max, 0) / EAST.sun.length, ber = Bush.anchors.filter(a => a.berry && a.berry.ripe >= 1).length;
  return clamp(0.35 * F.seeds / F.max + 0.35 * sun + 0.3 * clamp(ber / 6));
}
Mind.prototype.socS = function () { if (!this.so) this.socStart(); return this.mem.soc; };
Mind.prototype.socStart = function () {
  if (!this.relId) this.relId = 'jay:' + (this.role || 'x');
  let s = this.mem.soc; if (!s || typeof s !== 'object' || s.v !== 1) s = this.mem.soc = socDefault();
  const d = socDefault(); for (const k in d) if (typeof s[k] !== typeof d[k] || Array.isArray(d[k]) !== Array.isArray(s[k]) || s[k] === null) s[k] = d[k];
  s.susp = socNum(s.susp, 0, 1, 0); s.pil = socNum(s.pil, 0, 50, 0); s.lost = socNum(s.lost, 0, 99, 0);
  s.trick = s.trick < 0 || !Number.isFinite(s.trick) ? clamp(0.05 + 0.25 * this.P.bold * (1.3 - this.P.social)) : clamp(s.trick, 0, 0.7);
  s.rank = s.rank < 0 || !Number.isFinite(s.rank) ? ({ main: 0.7, mate: 0.58, juv: 0.5 })[this.role] || 0.5 : clamp(s.rank, 0.2, 0.95);
  for (const m of [s.cred, s.blame]) for (const k of Object.keys(m)) { if (!Number.isFinite(m[k]) || k.length > 24) delete m[k]; else m[k] = clamp(m[k], 0, m === s.cred ? 1 : 20); }
  for (const k of Object.keys(s.rel)) { const v = s.rel[k]; if (!Array.isArray(v) || v.length < 3 || !v.slice(0, 3).every(Number.isFinite) || k.length > 24) { delete s.rel[k]; continue; }
    const r = REL.get(this, k); r.fam = clamp(v[0]); r.like = clamp(v[1], -1, 1); r.fear = clamp(v[2]); }
  s.seenC = s.seenC.filter(c => c && Number.isFinite(c.x) && Number.isFinite(c.id) && typeof c.o === 'string').slice(-6); for (const c of s.seenC) c.t = Math.min(Number.isFinite(c.t) ? c.t : 0, W.t - 600);
  s.know = s.know.filter(e => Array.isArray(e) && typeof e[0] === 'string' && e.slice(1, 4).every(Number.isFinite)).slice(-8);
  for (const [w, x, y, v] of s.know) KNOW.note(this, w, x, y, clamp(v, -1, 1) * 0.8 / 0.6, 'self'); // (what it learnt last time, a little faded)
  this.so = { t: rnd(0, 0.4), sigT: W.t, saveT: rnd(2, 10), visT: {} };
};
// keep what matters (small, rounded) in its saved memory
Mind.prototype.socSave = function () {
  const S = this.mem.soc, pre = this.relId + '>', L = [];
  { const h = REL.get(this, 'hand'); h.like = this.mem.trust; h.fam = Math.max(h.fam, this.mem.fam); const q = REL.get(this, 'squirrel'), r = this.sqRel(); q.like = r.val; q.fam = Math.max(q.fam, r.fam); }
  for (const k in REL.m) if (k.startsWith(pre)) { const r = REL.m[k]; if (r.fam + Math.abs(r.like) + r.fear > 0.02) L.push([k.slice(pre.length), r]); }
  const w = r => r.fam + Math.abs(r.like) + r.fear; L.sort((a, b) => w(b[1]) - w(a[1]));
  S.rel = {}; for (const [k, r] of L.slice(0, 16)) S.rel[k] = [+r.fam.toFixed(3), +r.like.toFixed(3), +r.fear.toFixed(3)];
  S.know = (KNOW.m[this.relId] || []).filter(e => ['food', 'danger', 'hand'].includes(e.what) && Math.abs(e.v) > 0.15).sort((a, b) => Math.abs(b.v) - Math.abs(a.v)).slice(0, 8).map(e => [e.what, Math.round(e.x), Math.round(e.y), +e.v.toFixed(2)]);
  for (const k in S.cred) S.cred[k] = +(S.cred[k] + (0.75 - S.cred[k]) * 0.004).toFixed(3); // belief creeps back over an hour or so
};
Mind.prototype.socCred = function (id) { const c = this.socS().cred; return c[id] ?? (c[id] = 0.8); };
Mind.prototype.socKin = function (om) { return !!om && om !== this && FLOCK.some(f => f.m === om); }; // (all the jays here are one family)
Mind.prototype.socModel = function (actor) { // how much it takes from watching this one
  if (this.role === 'juv' && actor.isParent && actor.isParent()) return 1;
  const p = this.partner && this.partner(); return p && p.m === actor ? 0.55 : 0.35;
};
Mind.prototype.socPilExp = function () { return this.socS().pil + this.sqRel().stole * 0.5; };
// ---- the order at food ----
Mind.prototype.socRank = function () { const r = this.socS().rank; return this.role === 'juv' && this.b.juv ? r - 0.45 * (1 - this.b.juv.age) : r; };
Mind.prototype.socTol = function (om) { // how readily it lets another jay feed beside it
  const p = this.partner && this.partner(); let t;
  if (this.isParent() && om.role === 'juv') t = 0.15 + 0.8 * (1 - smoothstep(0.45, 1, om.b.juv ? om.b.juv.age : 1)); // its own young one: indulged, less so as it grows
  else if (p && p.m === om) t = 0.3 + 0.45 * FAM.bond;
  else t = this.role === 'juv' ? 0.3 : 0.1;
  t += 0.25 * REL.get(this, om).like; t *= 0.55 + 0.45 * SOC.plenty; if (this.d.hunger > 0.7) t *= 0.75;
  return clamp(t);
};
// the food place another jay is busy at, if any
function socAt(f) {
  const t = f.m && f.m.task && f.m.task.name; if (!t || f.b.sleeping > 0.5) return null;
  if (t === 'feeder' && Math.abs(f.b.x - SCN.feeder.x) < 80) return { place: t, x: SCN.feeder.x, f };
  if (t === 'berries' && Math.abs(f.b.cx - 1255) < 160) return { place: t, x: 1255, f };
  if (t === 'sunflower' && Math.abs(f.b.cx - 5220) < 260) return { place: t, x: 5220, f };
  const o = f.b.held; if (o && o.def.edible && f.b.grounded && f.b.surf && ['eat', 'acorns', 'crackNut', 'pilferJay', 'retrieve'].includes(t)) return { place: 'item', x: f.b.x, f, o };
  return null;
}
Mind.prototype.socBlocker = function (place) { // a jay feeding there that outranks it and won't let it in
  if (typeof FLOCK === 'undefined') return null;
  for (const f of FLOCK) { if (!f.m || f.m === this || !f.m.so) continue; const a = socAt(f); if (!a || a.place !== place) continue; if (f.m.socRank() > this.socRank() + 0.03 && f.m.socTol(this) < 0.45) return f; }
  return null;
};
// what it knows and has seen of a food place, and whether it may feed there now
Mind.prototype.socPlaceK = function (place, x) {
  if (!this.relId) return 1; this.socS();
  let k = this.socBlocker(place) ? 0.2 : 1;
  const kn = KNOW.best(this, 'food', x, 320), dg = KNOW.best(this, 'danger', x, 220);
  const known = kn ? clamp(kn.v * 1.4 * Math.exp(-(W.t - kn.t) / 2400)) : 0, danger = dg ? clamp(dg.v * Math.exp(-(W.t - dg.t) / 900)) : 0;
  if (this.role === 'juv' && this.b.juv && this.b.juv.age < 0.9) k *= 0.15 + 0.85 * known; // a young bird goes where it has seen its parents feed
  else k *= 0.8 + 0.4 * known;
  return k * (1 - 0.6 * danger);
};
// ---- showing and seeing: others learn from what a jay does ----
Mind.prototype.socShow = function (kind, x, y, data = {}) {
  if (typeof FLOCK === 'undefined') return;
  for (const f of FLOCK) { const w = f.m; if (!w || w === this || f.b.sleeping > 0.5 || (w.task && w.task.name === 'flee')) continue;
    const d = dist(f.b.cx, f.b.cy, x, y); if (!(d <= (data.r || 560))) continue; w.socSaw(kind, this, x, y, data, d); }
};
Mind.prototype.socSaw = function (kind, actor, x, y, data, d) {
  const S = this.socS(), k = this.socModel(actor) * (1 - d / 800); if (!(k > 0)) return;
  if (kind === 'fedByHand') { // it saw the hand feed another: perhaps it's safe after all
    KNOW.watch(this, actor, 'hand', x, y, 0.8 * k); REL.add(this, 'hand', { fam: 0.02 * k, like: 0.03 * k }, 'saw ' + actor.relId + ' fed');
    const t0 = this.mem.trust, cap = Math.max(t0, Math.min(actor.mem.trust, 0.6)); if (t0 < cap) this.mem.trust = Math.min(cap, t0 + 0.05 * k * (1 - t0));
    const a = this.mem.assoc; a.handFood = (a.handFood || 0) + 0.12 * k * (1 - (a.handFood || 0));
    if (t0 < 0.3 && this.mem.trust >= 0.3) chronicle(this.relId + ' has come to trust the hand by watching ' + actor.relId + ' fed from it (trust ' + this.mem.trust.toFixed(2) + ')');
  } else if (kind === 'handBad') { REL.add(this, 'hand', { fear: 0.06 * k }, 'saw ' + actor.relId + ' ' + (data.what || 'frightened')); this.mem.trust = clamp(this.mem.trust - 0.015 * k, -1, 1); KNOW.watch(this, actor, 'danger', x, y, 0.6 * k); }
  else if (kind === 'ate') {
    const before = KNOW.best(this, 'food', x, 320); KNOW.watch(this, actor, 'food', x, y, 0.75 * k);
    const after = KNOW.best(this, 'food', x, 320); if (this.role === 'juv' && (!before || before.v < 0.3) && after && after.v >= 0.3) chronicle(this.relId + ' learnt the ' + data.place + ' by watching ' + actor.relId + ' feed there');
  } else if (kind === 'fled') { KNOW.watch(this, actor, 'danger', x, y, 0.6 * k); if (data.about) REL.add(this, data.about, { fear: 0.05 * k }); }
  else if (kind === 'cache') { // it saw where another buried something, and may remember
    if (this.role === 'juv' && this.b.juv && this.b.juv.age < 0.6) return;
    if (chance(0.3 + this.P.curious * 0.35 + Math.min(0.25, this.socPilExp() * 0.08) + this.d.hunger * 0.15)) { S.seenC.push({ id: data.id, x: Math.round(x), o: actor.relId, t: W.t }); if (S.seenC.length > 6) S.seenC.shift(); this.lockGaze({ x, y }, 1.2, 1); }
  } else if (kind === 'cracked') { const sk = this.mem.skills; sk.nut = Math.min(1, sk.nut + 0.06 * k);
    if (actor.mem.anvil && !this.mem.anvil && k > 0.45) { this.mem.anvil = Object.assign({}, actor.mem.anvil); chronicle(this.relId + ' learnt the anvil stone by watching ' + actor.relId + ' crack a nut on it'); } }
};
// it ate at a food place: it learns, others watching learn, and it may call its family over
Mind.prototype.socAte = function (place, x, y, rich) {
  if (!this.relId) return; this.socS();
  KNOW.note(this, 'food', x, y, 0.5 + 0.5 * rich, 'self'); this.socShow('ate', x, y, { place });
  const fc = this.so.foodCall || (this.so.foodCall = {}); if (this.t - (fc[place] || -999) < 420 || this.t - (this.so.foodCallT || -99) < 120 || W.night > 0.5 || rich < 0.35) return;
  let kin = null; for (const f of FLOCK) { if (!f.m || f.m === this || f.b.sleeping > 0.5) continue; const d = dist(f.b.cx, f.b.cy, x, y); if (d > 280 && d < 2200) { kin = f; break; } }
  if (!kin) return;
  const sq = typeof SQ !== 'undefined' && SQ && SQ.visible && dist(SQ.x, SQ.y, x, y) < 450; if (sq && chance(0.85)) return; // it keeps quiet with the squirrel about to hear
  const eco = typeof ECO !== 'undefined' ? 0.5 + socPlenty(x) : 1; // (richer country is better worth calling the family to)
  if (!chance((0.12 + 0.3 * this.P.social) * rich * eco)) return;
  this.so.foodCallT = fc[place] = this.t; this.say('kraa', { val: 0.5, aro: 0.5 }, { n: 2, vol: 0.85 }); this.b.sp.crest.kick(6);
  SIG.emit('food', this.b.cx, this.b.cy, this.b, { about: place, life: 12, s: rich });
  chronicle(this.relId + ' found plenty at the ' + place + ' (' + rich.toFixed(2) + ') and gave a food call');
};
// ---- calls ----
Mind.prototype.alarmCall = function (about, o = {}) {
  const b = this.b; this.socS();
  const c = this.so.call = { about, t: this.t, x: b.cx, y: b.cy, tx: o.tx ?? b.cx, ty: o.ty ?? b.cy, mob: !!o.mob, honest: o.honest !== false };
  SIG.emit('alarm', b.cx, b.cy, b, { about, s: o.s || 1, life: o.mob ? 25 : 8, data: { tx: c.tx, ty: c.ty, mob: c.mob } });
  b.sp.crest.kick(12); return this.say('alarm', { val: -0.8, aro: 1 }, { n: o.n || 2 });
};
// another jay's alarm, with what it was about: believed as much as the caller is, weighed against its own experience
Mind.prototype.onAlarmHeard = function (fm, call, d, asleep) {
  const b = this.b, ab = call.about, cred = this.socCred(fm.relId); let k = cred;
  if (ab === 'hand') k *= 1 - clamp(this.mem.trust) * 0.75;
  else if (ab === 'squirrel') k *= 0.5 + 0.5 * clamp(0.3 - this.sqRel().val);
  else if (ab === 'owl' || ab === 'hawk') k *= 1 + REL.get(this, 'owl').fear * 0.6;
  if (asleep) { if ((d > 300 && !call.mob) || k < 0.4) return; this.wake(0.6); }
  if (k < 0.3) { this.lockGaze({ x: call.x, y: call.y }, 0.6, 1); return; } // a caller it no longer believes: a glance, no more
  this.e.fear = clamp(this.e.fear + 0.32 * k * (1 - this.P.bold * 0.5)); this.e.wary = clamp(this.e.wary + 0.2 * k);
  this.lockGaze({ x: call.tx, y: call.ty }, 1.4, 2); b.sp.crest.kick(8);
  const aerial = ab === 'owl' || ab === 'hawk';
  if (!call.mob && !(this.task && this.task.pri >= 8)) {
    if (aerial && d < 450 && k > 0.45 && this.e.fear > 0.25) this.flee(call.tx, call.ty, 0.55, 'alarm'); // dive for cover
    else if (!aerial && this.e.fear > 0.5 && d < 320) this.flee(call.tx, call.ty, 0.55, 'alarm');
  }
  const wx = b.x; this.later(rnd(3, 5), () => this.socVerify(fm, call, wx));
};
function socReal(c, m) { // was there anything to it? (as far as this listener can tell)
  if (c.about === 'owl') return typeof OWL !== 'undefined' && OWL.here && dist(OWL.x, OWL.y, c.tx, c.ty) < 800;
  if (c.about === 'hawk') return false; // (no hawk hunts this meadow)
  if (c.about === 'squirrel') return typeof SQ !== 'undefined' && !!SQ && SQ.visible && dist(SQ.x, SQ.y, c.x, c.y) < 700;
  if (c.about === 'hand') return Hand.present && dist(Hand.x, Hand.y, c.x, c.y) < 650 || !!m && m.t - m.hand.seenT < 8; // (it saw the hand itself, if only for a moment)
  return true;
}
Mind.prototype.socVerify = function (fm, call, wasX) {
  if (!FLOCK.some(f => f.m === fm)) return;
  const S = this.socS(), id = fm.relId, c0 = this.socCred(id); let c = c0;
  if (socReal(call, this)) c += 0.07 * (1 - c);
  else {
    c -= 0.12;
    const a = FLOCK.find(f => f.m === fm), at = a && socAt(a);
    if (at && Math.abs(at.f.b.x - wasX) < 160) { c -= 0.12; REL.add(this, fm, { like: -0.08 }, 'cried wolf and took my place'); chronicle(this.relId + ' sees ' + id + ' eating where it was before the "' + call.about + '" alarm → tricked (belief ' + clamp(c, 0.05, 1).toFixed(2) + ')'); }
  }
  S.cred[id] = clamp(c, 0.05, 1);
  if (c0 >= 0.45 && c < 0.45) chronicle(this.relId + ' stops believing ' + id + "'s alarms (belief " + c.toFixed(2) + ')');
  else if (c0 < 0.45 && c >= 0.45) chronicle(this.relId + ' believes ' + id + "'s alarms again (" + c.toFixed(2) + ')');
};
// ---- perception and hearing for the social life: a few times a second, not every frame ----
Mind.prototype.socThink = function (dt) {
  if (!this.relId) return; this.socS(); const o = this.so; o.t -= dt; if (o.t > 0) return; const step = rnd(0.4, 0.55); o.t = step;
  socHooks();
  const b = this.b, S = this.mem.soc, asleep = this.task && this.task.name === 'sleep' && b.sleeping > 0.5;
  S.susp = Math.max(0, S.susp - step / 2400); // suspicion fades over the best part of an hour
  if ((o.saveT -= step) < 0) { o.saveT = 10; this.socSave(); }
  if (W.t - SOC.plentyT > 5) { SOC.plentyT = W.t; SOC.plenty = socPlenty(); }
  const since = W.t - (o.sigT || 0) + 0.05; o.sigT = W.t;
  for (const g of SIG.near(b.cx, b.cy, 2400, ['alarm', 'food', 'contact', 'scold'], since)) if (g.from !== b && g.from !== this) this.socHeard(g, asleep);
  if (asleep) return;
  this.socOwl(); this.socVisitors();
  // far from its mate (or a young one from its parents): a contact call now and then
  if (W.night < 0.5 && this.e.fear < 0.4 && !b.voice.busy && this.t - (o.contactT || -99) > 70) {
    const p = this.role === 'juv' ? nearestParent(b) : this.partner && this.partner(), d = p ? dist(p.b.cx, p.b.cy, b.cx, b.cy) : 0;
    if (p && d > 1000 && (this.role === 'juv' || FAM.bond > 0.3) && this.d.social > 0.55 && chance(0.04)) { o.contactT = this.t + 60; this.say('contact', { val: 0.3, aro: 0.5 }, { n: 2 }); SIG.emit('contact', b.cx, b.cy, b, { about: 'jay', life: 8 }); }
  }
};
Mind.prototype.socHeard = function (g, asleep) {
  const gf = g.from, fm = !gf || typeof gf !== 'object' ? null : gf instanceof Mind ? gf : gf.m instanceof Mind ? gf.m : (memberOf(gf) || {}).m || null, d = dist(g.x, g.y, this.b.cx, this.b.cy); // (from a jay's bird, its flock entry or its mind)
  if (g.kind === 'scold') { // the squirrel or the small birds scolding the owl at first light: a lead to it too, for a bold jay
    if (!fm && g.about === 'owl' && d > 850 && !asleep && W.night < 0.55 && typeof OWL !== 'undefined' && OWL.here && !(this.so.mobLead && this.t - this.so.mobLead.t < 30)) this.so.mobLead = { x: OWL.x, y: OWL.y - 20, t: this.t, from: null, k: 0.55, who: typeof gf === 'string' ? gf : gf && (gf.relId || gf.kind) || 'another' };
  } else if (g.kind === 'alarm') {
    if (fm && g.about === 'owl' && g.data && g.data.mob) { if (d > 850 && !asleep) this.so.mobLead = { x: g.data.tx, y: g.data.ty, t: this.t, from: fm, k: this.socCred(fm.relId) }; }
    else if (!fm && d < 700 && !asleep) { // another kind's alarm (a small bird's, the squirrel's): worth a look
      this.e.wary = clamp(this.e.wary + 0.06 * g.s); if (['owl', 'hawk', 'cat-like'].includes(g.about)) { this.e.fear = clamp(this.e.fear + 0.08 * g.s); this.lockGaze({ x: g.x, y: g.y - 20 }, 1, 1); } }
  } else if (g.kind === 'food' && fm && this.socKin(fm) && d > 220 && d < 2400) { this.so.foodLead = { x: g.x, y: g.y, place: g.about, t: this.t, from: fm }; KNOW.note(this, 'food', g.x, g.y, 0.35, 'heard'); }
  else if (g.kind === 'contact' && fm && d > 650 && !asleep && (fm.fm === (this.partner && this.partner()) || this.isParent() && fm.role === 'juv')) this.so.rejoinLead = { f: fm.fm, t: this.t };
};
Mind.prototype.socOwl = function () {
  const o = this.so, b = this.b;
  if (typeof OWL === 'undefined') return;
  if (this.task && this.task.name === 'mobOwl') o.mobT = this.t;
  if (o.mobT && this.t - o.mobT < 40 && (!OWL.here || OWL.taskName === 'leave') && o.drove !== OWL.nightKey) { // the owl has gone after being mobbed: emboldened
    o.drove = OWL.nightKey; REL.add(this, 'owl', { fear: -0.12, like: -0.08 }, 'we drove it off'); chronicle(this.relId + ' helped drive the owl off → fear of owl ' + REL.get(this, 'owl').fear.toFixed(2)); }
  if (!OWL.here || OWL.mode !== 'perch') return;
  const d = dist(OWL.x, OWL.y - 20, b.cx, b.cy); if (d > (W.night < 0.6 ? 700 : 170)) return;
  const key = OWL.nightKey + ':' + Math.round(OWL.x / 60); if (o.owlAt === key) return; o.owlAt = key;
  REL.add(this, 'owl', { fam: 0.05, fear: 0.05 }, 'saw it at x=' + Math.round(OWL.x)); KNOW.note(this, 'danger', OWL.x, OWL.y, 0.7, 'self');
  if (this.e.fear > 0.7) return;
  const mob = W.night < 0.55 && !(this.role === 'juv' && this.b.juv && this.b.juv.age < 0.5);
  if (SIG.near(b.cx, b.cy, 450, ['alarm'], 3).some(g => g.about === 'owl' && g.from !== b)) { this.lockGaze(owlHead(), 2, 2); return; } // another has just called it: it looks, and joins in (15i)
  this.alarmCall('owl', { tx: OWL.x, ty: OWL.y - 20, mob, n: 3 });
  chronicle(this.relId + ' found the owl at x=' + Math.round(OWL.x) + (mob ? ' at first light → mob call' : ' → alarm'));
};
Mind.prototype.socVisitors = function () {
  if (typeof VISITORS === 'undefined' || !VISITORS.length) return; const o = this.so, b = this.b;
  for (const v of VISITORS) { if (v.taskName !== 'mob' && v.taskName !== 'harry') continue; if (dist(v.x, v.y, b.cx, b.cy) > 230 || this.t - (o.visT[v.id] || -99) < 10) continue;
    o.visT[v.id] = this.t; REL.add(this, v.kind, { fam: 0.03, like: -0.04, fear: 0.015 }, v.taskName === 'harry' ? 'harried me' : 'scolded me'); }
  if (Object.keys(o.visT).length > 40) o.visT = {};
};
// the cache cognition's bookkeeping
Mind.prototype.socCacheLost = function (c) { // a cache found empty: suspicion, and blame for whoever watched it made
  const S = this.socS(); S.lost = Math.min(99, S.lost + 1); S.susp = clamp(S.susp + (c.w && c.w.length ? 0.2 : 0.1));
  const L = (c.w || []).filter(id => typeof id === 'string');
  for (const id of L) { S.blame[id] = Math.min(20, (S.blame[id] || 0) + 0.5); if (id === 'squirrel') { const r = this.sqRel(); r.val = clamp(r.val - 0.05, -1, 1); } else REL.add(this, id, { like: -0.06 }, 'blamed for a lost cache'); }
  if (L.length && typeof Thoughts !== 'undefined') Thoughts.moment(this, L.includes('squirrel') ? 'squirrel' : 'jay', 'cache empty, blames ' + L.join(' & ')); /* (whom it suspects, as it stands over the empty hole) */
  chronicle(this.relId + ' finds its cache at x=' + Math.round(c.x) + ' empty' + (L.length ? ' → blames ' + L.join(' & ') + ' (watched it bury it)' : '') + '; suspicion ' + S.susp.toFixed(2));
};
Mind.prototype.onCachePilfered = function (o, thief, c) { // another jay dug up one of its caches: did it see?
  const b = this.b, S = this.socS(), seen = !(this.task && this.task.name === 'sleep') && dist(b.hx, b.hy, o.x, o.y) < 560;
  if (!seen) return false; // (it will find the place empty, later)
  const ci = this.mem.caches.indexOf(c); if (ci >= 0) this.mem.caches.splice(ci, 1);
  REL.add(this, thief, { like: -0.15, fam: 0.03 }, 'stole my cache'); S.blame[thief.relId] = Math.min(20, (S.blame[thief.relId] || 0) + 1); S.susp = clamp(S.susp + 0.2);
  this.e.anger = clamp(this.e.anger + 0.45); this.lockGaze(kinHead(thief.b), 2, 3); this.later(0.3, () => this.say('rattle', { val: -0.7, aro: 0.8 }));
  const dare = this.socRank() > thief.socRank() - 0.08 || this.P.bold > 0.55;
  chronicle(this.relId + ' saw ' + thief.relId + ' dig up its cache' + (dare ? ' → goes to take it back' : ' → scolds from where it is'));
  if (dare && !(this.task && this.task.pri >= 3)) this.startTask('stealBack', this.runStealBack(thief, o), 3);
  return true;
};
Mind.prototype.runStealBack = function* (thief, o) {
  const b = this.b; if (!FLOCK.some(f => f.m === thief)) return;
  b.sp.crest.kick(12); yield* this.toKin(thief.fm, 34);
  if (dist(thief.b.cx, thief.b.cy, b.cx, b.cy) > 110) return;
  yield* this.doG(G.threat(0.9)); this.say('rattle', { val: -0.7, aro: 0.9 });
  if (thief.b.held === o && !(thief.task && thief.task.pri >= 8)) {
    const give = this.socRank() + this.P.bold * 0.3 > thief.socRank() + thief.P.bold * 0.3 - 0.05 || chance(0.35);
    if (give) { thief.b.drop(0, -30); thief.startTask('yieldFood', thief.runYield(this), 7); REL.add(thief, this, { fear: 0.08 }, 'took back its cache');
      yield* this.wait(0.3); if (yield* this.fetch(o)) { chronicle(this.relId + ' took its ' + o.type + ' back from ' + thief.relId); if (o.def.edible && this.d.hunger > 0.4) yield* this.eatHeld(); else yield* this.cacheHeld(500); return; } }
  }
  this.e.anger = clamp(this.e.anger - 0.3);
};
// ---- displacement at food ----
Mind.prototype.runYield = function* (by, drop) {
  const b = this.b; this.say('squawk', { val: -0.4, aro: 0.6 }, { vol: 0.5 }); if (b.held && (drop || chance(0.5))) b.drop(0, -20);
  const p = this.pickSpot('rest', p => -Math.abs(dist(p.x, p.surf.top(p.x), b.x, b.y) - 170) - (Math.abs(p.x - by.b.x) < 80 ? 300 : 0) + rnd(0, 60)); yield* this.goTo(p.x, p.surf);
  this.lockGaze(kinHead(by.b), 2, 2); yield* this.wait(rnd(1.5, 3)); if (chance(0.4)) yield* this.doG(G.tailflick());
};
Mind.prototype.onSupplanted = function (by) { // a dominant jay lands on its place: give way, or (hungry, bold, close in rank) stand firm
  if (this.task && this.task.pri >= 8) return true;
  const a = FLOCK.find(f => f.m === this), at = a && socAt(a), dr = by.socRank() - this.socRank();
  REL.add(this, by, { fam: 0.03 }); REL.add(by, this, { fam: 0.02 });
  if (this.d.hunger > 0.5 && dr < 0.25 && chance(this.P.bold * 0.8 * (1 - this.e.fear))) return false;
  REL.add(this, by, { like: -0.04, fear: 0.07 }, 'displaced me'); by.socS().rank = clamp(by.socS().rank + 0.01, 0.2, 0.95);
  const weaning = by.isParent() && this.role === 'juv';
  chronicle(by.relId + ' displaced ' + this.relId + (at && at.place === 'item' ? ' and took its ' + at.o.type : ' from the ' + (at ? at.place : 'food')) + (weaning ? ' (its own young one: tolerance ' + by.socTol(this).toFixed(2) + ', plenty ' + SOC.plenty.toFixed(2) + ')' : ''));
  this.startTask('yieldFood', this.runYield(by, at && at.place === 'item'), 7); return true;
};
Mind.prototype.socContest = function* (f) { // a face-off: crests up, threat postures, a rattle or two; the weaker gives way
  const o = f.m, b = this.b; SIG.emit('fight', b.cx, b.cy, this.b, { about: 'jay', life: 5 });
  o.startTask('contest', (function* (m, by) { for (let i = 0; i < 3; i++) { yield* m.face(by.b.x); m.lockGaze(kinHead(by.b), 1.5, 3); yield* m.doG(G.threat(0.8)); m.say('rattle', { val: -0.6, aro: 0.8 }); yield* m.wait(rnd(0.3, 0.6)); } })(o, this), 7);
  for (let i = 0; i < 3; i++) { yield* this.face(f.b.x); this.lockGaze(kinHead(f.b), 1.5, 3); yield* this.doG(G.threat(0.8)); this.say(chance(0.5) ? 'rattle' : 'squawk', { val: -0.6, aro: 0.8 }); yield* this.wait(rnd(0.3, 0.6)); }
  const p = this.socRank() + this.P.bold * 0.3 + this.d.hunger * 0.2, q = o.socRank() + o.P.bold * 0.3 + o.d.hunger * 0.2, won = chance(clamp(0.5 + (p - q) * 1.5, 0.1, 0.9));
  const Wn = won ? this : o, Ls = won ? o : this;
  Wn.socS().rank = clamp(Wn.socS().rank + 0.04, 0.2, 0.95); Ls.socS().rank = clamp(Ls.socS().rank - 0.04, 0.2, 0.95);
  REL.add(Ls, Wn, { fear: 0.12, like: -0.05 }, 'lost a face-off'); REL.add(Wn, Ls, { like: -0.03 }, 'face-off');
  chronicle(this.relId + ' and ' + o.relId + ' face off at the food: ' + Wn.relId + ' wins (ranks ' + this.socS().rank.toFixed(2) + ' / ' + o.socS().rank.toFixed(2) + ')');
  if (won) { if (o.task && o.task.name === 'contest') o.abortTask(); o.startTask('yieldFood', o.runYield(this, true), 7); }
  return won;
};
BEH({ name: 'supplant', lock: 4, score: m => {
  if (!m.so || W.night > 0.5 || m.e.fear > 0.3 || m.d.hunger < 0.15 || m.t - (m.so.suppT || -99) < 45 || (m.role === 'juv' && m.b.juv && m.b.juv.age < 0.6)) return null;
  let best = null, bs = 0;
  for (const f of FLOCK) { if (!f.m || f.m === m || !f.m.so) continue; const a = socAt(f); if (!a || a.place === 'sunflower' || a.place === 'feeder' && !f.b.grounded) continue; if (Math.abs(f.b.x - m.b.x) > 1000) continue;
    const dr = m.socRank() - f.m.socRank(), tol = m.socTol(f.m); if (dr < 0.05 || tol > 0.55) continue;
    const s = (m.d.hunger * 0.8 + 0.08) * (0.4 + dr) * (1 - tol) * (0.5 + 0.5 * m.near(f.b.x, 700)) * (a.place === 'item' ? 1 + clamp(m.likes(a.o)) * 0.5 : 1); if (s > bs) { bs = s; best = a; } }
  return best ? { s: bs * 2.6, arg: best } : null; // (first go at the best food is worth a good deal to a jay that can take it)
}, run: function* (m, a) {
  const f = a.f, b = m.b; m.so.suppT = m.t;
  m.lockGaze(kinHead(f.b), 2, 2); b.sp.crest.kick(10); m.say('rattle', { val: -0.4, aro: 0.7 }, { vol: 0.7 });
  const surf = f.b.grounded && f.b.surf && f.b.surf.kind !== 'hand' ? f.b.surf : a.place === 'berries' ? SURFMAP.bush : null; if (!surf) return;
  yield* m.goTo(clamp(f.b.x + (sign(b.x - f.b.x) || 1) * 28, surf.x0 + 4, surf.x1 - 4), surf, { exact: true, quick: true });
  if (FLOCK.includes(f) && socAt(f) && dist(f.b.cx, f.b.cy, b.cx, b.cy) < 140) {
    if (!f.m.onSupplanted(m) && !(yield* m.socContest(f))) { yield* m.runYield(f.m); return; }
  } else if (a.place === 'item') return;
  if (a.place === 'item') { yield* m.wait(0.3); const o = a.o; if (!o.removed && !o.held && (yield* m.fetch(o))) { if (m.d.hunger > 0.25) yield* m.eatHeld(); else yield* m.cacheHeld(500); } return; }
  const B = BEHAVIORS.find(q => q.name === a.place), r = B && B.score(m); if (r) yield* B.run(m, r.arg);
} });
// crying 'hawk': a hungry jay kept off the food by one that outranks it gives a false alarm, and slips in if it works
BEH({ name: 'falseAlarm', lock: 4, score: m => {
  if (!m.so || W.night > 0.5 || m.e.fear > 0.25 || m.d.hunger < 0.3 || (m.role === 'juv' && m.b.juv && m.b.juv.age < 0.5)) return null;
  const S = m.socS(); if (S.trick < 0.04 || m.t - (m.so.trickT || -99) < 150) return null;
  let a = null; for (const pl of ['feeder', 'sunflower', 'berries']) { const f = m.socBlocker(pl); if (f && Math.abs(f.b.x - m.b.x) < 900) { a = { place: pl, f }; break; } }
  return a ? { s: (m.d.hunger - 0.15) * S.trick * 6, arg: a } : null;
}, run: function* (m, a) {
  const f = a.f, b = m.b, S = m.socS(); m.so.trickT = m.t;
  const p = m.pickSpot('view', p => -Math.abs(Math.abs(p.x - f.b.x) - 170) - Math.abs(p.surf.top(p.x) - f.b.y) * 0.2 + rnd(0, 40)); yield* m.goTo(p.x, p.surf);
  const at = socAt(f); if (!at || at.place !== a.place) return;
  m.lockGaze(kinHead(f.b), 1, 2); yield* m.wait(rnd(0.5, 1.2));
  const belief = f.m.socCred(m.relId);
  m.alarmCall('hawk', { tx: b.cx + rnd(-200, 200), ty: b.cy - 260, honest: false, n: 3 });
  yield* m.waitFor(() => !socAt(f), 3);
  if (!socAt(f)) { S.trick = clamp(S.trick + 0.08, 0, 0.7);
    chronicle(m.relId + ' cried "hawk" (no hawk) → ' + f.m.relId + ' (belief ' + belief.toFixed(2) + ') fled the ' + a.place + ' → ' + m.relId + ' takes its place (trickery ' + S.trick.toFixed(2) + ')');
    const B = BEHAVIORS.find(q => q.name === a.place), r = B && B.score(m); if (r) yield* B.run(m, r.arg); }
  else { S.trick = clamp(S.trick - 0.06, 0, 0.7); chronicle(m.relId + ' cried "hawk" but ' + f.m.relId + ' was not fooled (belief ' + belief.toFixed(2) + ') → trickery ' + S.trick.toFixed(2)); }
} });
// following a food call to where one of the family has found plenty
BEH({ name: 'joinFood', lock: 4, score: m => {
  const L = m.so && m.so.foodLead; if (!L || m.t - L.t > 30 || W.night > 0.5 || m.e.fear > 0.35 || m.d.hunger < 0.2) return null;
  if (Math.abs(L.x - m.b.x) < 220) { m.so.foodLead = null; return null; }
  return { s: (m.d.hunger * 0.6 + 0.1 + m.d.social * 0.15) * (m.role === 'juv' ? 1.3 : 1) * m.socPlaceK(L.place, L.x), arg: L };
}, run: function* (m, L) {
  m.so.foodLead = null; if (chance(0.5)) m.say('contact', { val: 0.4, aro: 0.5 }, { n: 1 });
  const p = m.pickSpot('rest', p => -dist(p.x, p.surf.top(p.x), L.x, L.y) + rnd(0, 60)); yield* m.goTo(p.x, p.surf);
  chronicle(m.relId + ' followed ' + L.from.relId + "'s food call to the " + L.place);
  const B = BEHAVIORS.find(q => q.name === L.place), r = B && B.score(m); if (r) yield* B.run(m, r.arg);
} });
// answering a mob call from far off: fly over to the owl (the mobbing itself is the owl's side, 15i_owl.js)
BEH({ name: 'joinMob', pri: 2, lock: 5, score: m => {
  const L = m.so && m.so.mobLead; if (!L || m.t - L.t > 30 || typeof OWL === 'undefined' || !OWL.here || OWL.mode !== 'perch' || OWL.taskName === 'leave' || W.night > 0.55 || m.e.fear > 0.6) return null;
  if (m.role === 'juv' && m.b.juv && m.b.juv.age < 0.5) return null;
  if (dist(m.b.cx, m.b.cy, OWL.x, OWL.y) < 800) { m.so.mobLead = null; return null; }
  const owl = REL.get(m, 'owl'); return { s: (0.4 + m.P.bold * 0.3 + Math.max(0, -owl.like) * 0.4 - owl.fear * 0.3) * L.k, arg: L };
}, run: function* (m, L) {
  m.so.mobLead = null; const d0 = dist(m.b.cx, m.b.cy, OWL.x, OWL.y); m.say('kraa', { val: -0.5, aro: 0.9 }, { vol: 0.8 });
  const p = m.pickSpot('view', p => -Math.abs(dist(p.x, p.surf.top(p.x), OWL.x, OWL.y) - 300) + rnd(0, 60)); yield* m.goTo(p.x, p.surf, { quick: true });
  chronicle(m.relId + ' answered ' + (L.from ? L.from.relId : (L.who || 'a') + ' (scolding)') + "'s mob call from " + Math.round(d0) + 'px away and came to the owl'); m.lockGaze(owlHead(), 2, 2);
} });
// a contact call from one of the family far off: go back to it
BEH({ name: 'rejoin', lock: 4, score: m => {
  const L = m.so && m.so.rejoinLead; if (!L || m.t - L.t > 25 || W.night > 0.5 || m.e.fear > 0.4 || !FLOCK.includes(L.f)) return null;
  const d = dist(L.f.b.cx, L.f.b.cy, m.b.cx, m.b.cy); if (d < 500) { m.so.rejoinLead = null; return null; }
  const p = m.partner && m.partner(), k = L.f === p ? 0.12 + FAM.bond * 0.2 + Math.max(0, REL.get(m, L.f.m).like) * 0.2 : L.f.role === 'juv' ? 0.3 * (1 - (L.f.b.juv ? L.f.b.juv.age : 1)) : 0.15;
  return { s: k + m.d.social * 0.2, arg: L.f };
}, run: function* (m, f) {
  m.so.rejoinLead = null; m.say('contact', { val: 0.4, aro: 0.5 }, { n: 2 }); const d0 = dist(f.b.cx, f.b.cy, m.b.cx, m.b.cy);
  if (yield* m.toKin(f, rnd(50, 90))) { chronicle(m.relId + ' answered ' + f.m.relId + "'s contact call and flew " + Math.round(d0) + 'px back to it'); f.m.lockGaze(kinHead(m.b), 1.5, 1); REL.add(m, f.m, { like: 0.02, fam: 0.02 }); REL.add(f.m, m, { like: 0.02 }); m.d.social = clamp(m.d.social - 0.15); }
} });
// patch a few things that live elsewhere, once, at run time: everyone (not only the first jay) notices the squirrel
// burying, and a jay that raids the squirrel's stores learns from it what a watcher may do
function socHooks() {
  if (SOC.hooked) return; SOC.hooked = true;
  if (typeof World_onCache === 'function') { const f0 = World_onCache; World_onCache = (who, o, x) => { f0(who, o, x); if (who !== 'bird') for (const f of FLOCK) if (f.m && f.m !== mind) f.m.sawSqCache(who, o, x); }; }
  if (typeof sqMind !== 'undefined' && sqMind && sqMind.onCacheRaided) { const r0 = sqMind.onCacheRaided.bind(sqMind); sqMind.onCacheRaided = o => { r0(o); const f = FLOCK.find(f => f.b.held === o && f.m); if (f) { const S = f.m.socS(); S.pil = Math.min(50, S.pil + 1); chronicle(f.m.relId + " raided the squirrel's cache (own pilfering now " + S.pil + ')'); } }; }
}
