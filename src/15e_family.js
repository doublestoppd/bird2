// ---------- the family: a mate, courtship, a nest, eggs, chicks, and the one young bird that stays ----------
// Every bird is a full Bird + Mind, the same body and the same mind as the first, with its own memory and personality.
// FLOCK holds them all. What the pair shares lives in FAM: how strong their bond is, and the nest with its eggs and
// chicks. Courtship (displays, preening each other, feeding each other) strengthens the bond; a strong bond starts a nest;
// the pair build it from sticks, she lays, they take turns sitting and then feeding the chicks. When the brood fledges,
// the first young bird of all stays with its parents and grows up; every other fledgling flies off for good.

// ---- looks: each bird is drawn with its own size and colours ----
const BC0 = Object.assign({}, BC);
const BIRD_PAL = {
  // females (think cardinals): a pale grey-buff body, the blue kept for the crest, wings and tail
  mate: { back: '#68708a', body: '#8a90a6', breast: '#b2ada4', belly: '#d2cbbd', vent: '#ded7ca', crown: '#5a80d4', cheek: '#7f8599', throat: '#d8d2c6',
    covert: '#4f88e8', covLit: '#7aaaf6', sec: '#3d67c2', prim: '#304b8e', tail: '#3b63bf', under: '#b0b3c0' },
  // a fledgling: dull grey-blue, the blue comes in as it grows
  juv: { back: '#45577f', body: '#5b6f9c', breast: '#8a97b3', belly: '#bfc6d5', vent: '#d0d6e0', crown: '#5f78ae', cheek: '#576c9a', throat: '#ced5e2', covert: '#6984c0', covLit: '#8ca4d4', bar: '#3a4562', sec: '#5a72a6', prim: '#47587f', tail: '#5770a2' },
};
function mixPal(a, t, tgt) { const o = {}; for (const k in a) { const x = hexToRgb(a[k]), y = hexToRgb((tgt && tgt[k]) || BC0[k]); o[k] = toHex(mixRgb(x, y, t)); } return o; }
// run fn with the drawing and motor constants set for this bird
function withBird(b, fn) {
  const bs = BS; BS = b.bs || B_SCALE; if (b.pal) Object.assign(BC, b.pal);
  try { return fn(); } finally { BS = bs; if (b.pal) Object.assign(BC, BC0); }
}

// ---- the flock ----
const FLOCK = []; // { b, m, role: 'main' | 'mate' | 'juv' | 'leaver' }
function flockAdd(role, b, m) { const f = { b, m, role }; FLOCK.push(f); b.role = role; if (m) { m.role = role; m.fm = f; if (role === 'juv' && !b.uid) b.uid = 1; f.relId = b.relId = m.relId = typeof jayKey === 'function' ? jayKey(f) : 'jay:' + role; /* (the names the squirrel and visitors know the jays by: 'jay:main', 'jay:mate', 'jay:juv1') */ b.mindHook = dt => m.petBody(dt); } return f; }
const memberOf = b => FLOCK.find(f => f.b === b);
const flockMinds = () => FLOCK.filter(f => f.m).map(f => f.m);
const roleOf = r => FLOCK.find(f => f.role === r);
Mind.prototype.partner = function () { return this.role === 'main' ? roleOf('mate') : this.role === 'mate' ? roleOf('main') : null; };
Mind.prototype.isParent = function () { return this.role === 'main' || this.role === 'mate'; };
const kinHead = b => ({ get x() { return b.hx; }, get y() { return b.hy; } });
// the bird a young one should stay close to: whichever parent is nearer and free to look after it (not sitting on
// eggs, laying, or asleep); a busy one only if neither is free
const parentBusy = f => f.b.onNest || f.b.sleeping > 0.5 || !!(f.m && f.m.task && ['incubate', 'layEgg', 'sleep'].includes(f.m.task.name));
function nearestParent(b, freeOnly) {
  let best = null, bd = 1e9, busy = null, ud = 1e9;
  for (const f of FLOCK) if (f.role === 'main' || f.role === 'mate') { const d = dist(f.b.cx, f.b.cy, b.cx, b.cy); if (parentBusy(f)) { if (d < ud) { ud = d; busy = f; } } else if (d < bd) { bd = d; best = f; } }
  return best || (freeOnly ? null : busy);
}
// a young bird weighs how far things are from the parent it keeps to, more so the younger it is
// and a pair with eggs or young in the nest keep to the country round it
{ const R0 = Mind.prototype.refX; Mind.prototype.refX = function () {
  if (this.isParent() && FAM.nest && (FAM.nest.stage === 'build' || nestHasYoung())) return lerp(this.b.x, NEST.x, 0.6);
  if (this.role !== 'juv' || !this.b.juv) return R0.call(this); const p = nearestParent(this.b); if (!p) return this.b.x;
  return lerp(p.b.x, this.b.x, smoothstep(0.6, 1, this.b.juv.age) * 0.7); }; }

// ---- the nest ----
const NEST = { surfId: 'branch3', x: 905, y: 0, surf: null };
function nestInit() { NEST.surf = SURFMAP[NEST.surfId]; NEST.y = NEST.surf.top(NEST.x); }
// Each new nest goes somewhere new: a branch of the walnut or of the oak, picked at random, set in toward the trunk
// (a third to three fifths of the way out, where the branch is stout and the leaves close over it), never at the tip.
function nestSiteOK(id, x) { const s = SURFMAP[id]; return !!s && [...TREE.perches, ...(OAK.perches || [])].includes(s) && Number.isFinite(x) && x >= s.x0 + 12 && x <= s.x1 - 12; }
function pickNestSite() {
  const L = [...TREE.perches, ...(OAK.perches || [])].filter(s => s.x1 - s.x0 > 90 && s.id !== NEST.surfId), s = pick(L.length ? L : TREE.perches);
  const tx = s.id.startsWith('oak') ? OAK.x : TREE.x + 10, inner = Math.abs(s.x0 - tx) < Math.abs(s.x1 - tx) ? s.x0 : s.x1, tip = inner === s.x0 ? s.x1 : s.x0;
  NEST.surfId = s.id; NEST.x = Math.round(clamp(lerp(inner, tip, rnd(0.32, 0.6)), s.x0 + 20, s.x1 - 20)); nestInit();
}
const FAM = { bond: 0.12, nest: null, juvStayed: false, cool: 0, broods: 0, chickVoice: null, t: 0 };
const INC_T = 220; // seconds of sitting to hatch
const nestActive = () => FAM.nest && FAM.nest.stage !== 'empty';
const nestHasYoung = () => FAM.nest && (FAM.nest.eggs > 0 || FAM.nest.chicks.length > 0);
function nestSitter() { for (const f of FLOCK) if ((f.role === 'main' || f.role === 'mate') && f.b.grounded && f.b.surf === NEST.surf && Math.abs(f.b.x - NEST.x) < 7) return f; return null; }
function newNest(old) { return { stage: 'build', sticks: old ? Math.min(old.sticks, 8) : 0, need: old ? Math.min(old.sticks, 8) + 5 : 16, eggs: 0, toLay: rndi(2, 4), inc: 0, chicks: [], lastEgg: -99 }; }

function famUpdate(dt) {
  FAM.t += dt; FAM.cool = Math.max(0, FAM.cool - dt);
  const A = roleOf('main'), B = roleOf('mate');
  if (A && B) { // simply spending calm time near each other draws them together
    const d = dist(A.b.cx, A.b.cy, B.b.cx, B.b.cy);
    if (d < 280 && W.night < 0.5 && A.m.e.fear < 0.3 && B.m.e.fear < 0.3) FAM.bond = clamp(FAM.bond + dt * 0.00035);
  }
  { const J = roleOf('juv'); if (J) juvGrow(J, dt); } // the young one grows up
  let N = FAM.nest;
  if ((!N || N.stage === 'empty') && FAM.bond > 0.7 && FAM.cool <= 0 && W.night < 0.3 && A && B && seasonK('breed') > 0.5) { pickNestSite(); FAM.nest = N = newNest(null); seasonTally('nest.start'); chronicle('family: a new nest is begun in the breeding season (' + SEASON.name + ', bond ' + FAM.bond.toFixed(2) + ')'); if (DEBUG) A.m.note('they start a nest'); } /* (a fresh site, so a fresh nest; only from late winter to midsummer: 15p. A brood already under way when the season turns is seen through) */
  if (!N) return;
  const sit = nestSitter();
  FAM.bareT = !sit && (N.eggs > 0 && N.stage === 'incubate' || N.stage === 'rear' && N.chicks.some(c => c.g < 0.35)) ? (FAM.bareT || 0) + dt : 0;
  if (N.stage === 'build' && N.sticks >= N.need) N.stage = 'lay';
  if (N.stage === 'lay' && N.eggs >= N.toLay) N.stage = 'incubate';
  if (N.stage === 'incubate' && N.eggs > 0) { // proper sitting starts once the clutch is complete, so they hatch together
    N.inc = Math.max(0, N.inc + (sit ? dt : -dt * 0.12)); // eggs left alone cool a little
    if (N.stage === 'incubate' && N.inc >= INC_T) { // hatching
      N.chicks = []; for (let i = 0; i < N.eggs; i++) N.chicks.push({ g: 0, h: 0.4, beg: 0, ph: rnd(TAU), peepT: rnd(1, 3) });
      N.eggs = 0; N.stage = 'rear'; Snd.click(NEST.x, NEST.y - 6, 3200, 3, 0.01, 0.05, 0.2);
      for (const f of FLOCK) if (f.m && f.m.isParent()) { f.m.e.joy = clamp(f.m.e.joy + 0.4); f.m.lockGaze({ x: NEST.x, y: NEST.y - 6 }, 2, 2); }
    }
  }
  if (N.stage === 'rear') {
    let parentNear = false; for (const f of FLOCK) if (f.m && f.m.isParent() && dist(f.b.cx, f.b.cy, NEST.x, NEST.y) < 70) parentNear = true;
    let grown = 0;
    for (const c of N.chicks) {
      c.h = clamp(c.h + dt / 75 * (sit ? 0.6 : 1) * (W.night > 0.5 ? 0.3 : 1));
      if (c.h < 0.92) c.g = Math.min(1, c.g + dt / 340 * (1 - c.h * 0.8));
      c.beg = damp(c.beg, parentNear && !sit ? 1 : c.h > 0.65 && W.night < 0.5 ? 0.35 : 0, 4, dt);
      c.peepT -= dt; if (c.peepT < 0) { c.peepT = rnd(0.5, 2.5) / (0.3 + c.beg + c.h * 0.5); if ((c.beg > 0.3 || c.h > 0.7) && W.night < 0.6) chickPeep(c); }
      if (c.g >= 1) grown++;
    }
    if (grown === N.chicks.length && N.chicks.length && W.night < 0.3) fledge();
  }
  // twigs come down from the tree now and then while there is building to do
  if (N.stage === 'build' && chance(dt * 0.06) && OBJS.filter(o => o.type === 'stick' && !o.held && !o.removed).length < 3) spawn('stick', clamp(NEST.x + rnd(-330, 330), 60, W.w - 60), NEST.y - rnd(60, 180), { noBranch: true }); /* (twigs come down round wherever they are building) */
}
function chickPeep(c) {
  if (!FAM.chickVoice) FAM.chickVoice = new Voice({ p: 1.55, r: 0.35, f: 1.25 });
  FAM.chickVoice.say('beg', NEST.x, NEST.y - 8, { val: 0.2, aro: 0.6 + c.beg * 0.3 }, { n: rndi(1, 3), vol: 0.35 + c.beg * 0.25 });
}
// the brood leaves: the very first young bird ever stays; every other one flies off and is gone
function fledge() {
  const N = FAM.nest; const kids = N.chicks; N.chicks = []; N.stage = 'empty'; FAM.cool = 700; FAM.broods++;
  kids.forEach((c, i) => {
    const x = NEST.x + (i - (kids.length - 1) / 2) * 12;
    if (!FAM.juvStayed && i === 0) { FAM.juvStayed = true; makeJuvenile(x, 0, null); }
    else makeLeaver(x, 2.5 + i * rnd(2, 4));
  });
  for (const f of FLOCK) if (f.m && f.m.isParent()) { f.m.e.content = clamp(f.m.e.content + 0.3); f.m.say('contact', { val: 0.6, aro: 0.5 }, { n: 2 }); }
}
function newBirdMem(base) { const m = defaultMemory(); if (base) { m.trust = clamp(base.trust * 0.5, -0.3, 0.4); m.fam = base.fam * 0.5; } return m; }
function makeJuvenile(x, age, saved) {
  const mem = saved && saved.mem ? sanitize(defaultMemory(), saved.mem) : newBirdMem(MEM);
  if (!saved) { mem.voice.p *= 1.12; mem.pers.bold *= 0.8; }
  const b = new Bird(mem.voice); b.juv = { age: saved ? clamp(+saved.age || 0, 0, 1) : age, sex: saved && (saved.sex === 'f' || saved.sex === 'm') ? saved.sex : chance(0.5) ? 'f' : 'm' };
  const m = new Mind(b, mem); m.d.hunger = 0.5;
  const s = saved && saved.pos && (saved.pos.s === 'ground' ? GROUND : SURFMAP[saved.pos.s]);
  if (s && Number.isFinite(saved.pos.x) && standable(saved.pos.x, s)) b.place(saved.pos.x, s); else b.place(clamp(x, NEST.surf.x0 + 8, NEST.surf.x1 - 8), NEST.surf);
  if (saved && saved.drives) Object.assign(m.d, finiteDrives(saved.drives));
  const f = flockAdd('juv', b, m); juvGrow(f, 0, true); hookVoice(f); return f;
}
function juvGrow(f, dt, force) {
  const j = f.b.juv; j.age = Math.min(1, j.age + dt / 2600); // about two days to grow up
  const k = ease(j.age); f.b.bs = B_SCALE * lerp(0.74, 1, k);
  if (j.age < 0.7 && f.m) f.m.d.hunger = clamp(f.m.d.hunger + dt / 500 * (1 - j.age)); // growing: always hungry
  const step = Math.round(k * 25); if (force || step !== j.palStep) { j.palStep = step; const fem = j.sex === 'f'; f.b.pal = step >= 25 ? (fem ? BIRD_PAL.mate : null) : mixPal(BIRD_PAL.juv, step / 25, fem ? BIRD_PAL.mate : null); }
}
function makeLeaver(x, delay) {
  const b = new Bird({ p: rnd(1.05, 1.2), r: rnd(0.3, 0.7), f: rnd(0.95, 1.1) }); b.bs = B_SCALE * 0.76; b.pal = BIRD_PAL.juv; b.noRescue = true;
  b.place(clamp(x, NEST.surf.x0 + 8, NEST.surf.x1 - 8), NEST.surf); b.F = chance(0.5) ? 1 : -1;
  const f = flockAdd('leaver', b, null); f.t = -delay; f.side = chance(0.5) ? -1 : 1; hookVoice(f); return f;
}
function leaverUpdate(f, dt) {
  const b = f.b; f.t += dt;
  b.gaze.x = b.hx + b.F * 80 + Math.sin(f.t * 1.7) * 60; b.gaze.y = b.hy + Math.sin(f.t * 1.1) * 40;
  if (f.t > 0 && !f.gone) { f.gone = true; b.voice.say('contact', b.hx, b.hy, { val: 0.3, aro: 0.6 }, { n: 1 }); b.action = new Fly(b, f.side < 0 ? -260 : W.w + 260, null, { ty: rnd(330, 520), speed: rnd(240, 300), hoverT: 0.1 }); }
  return b.cx < -120 || b.cx > W.w + 120; // off into the wider world: gone
}

// ---- birds perceive each other ----
Mind.prototype.perceiveKin = function (dt) {
  const b = this.b; let near = null, nd = 1e9;
  for (const f of FLOCK) { if (f.b === b) continue; const d = dist(f.b.cx, f.b.cy, b.cx, b.cy); if (d < nd) { nd = d; near = f; } }
  this.kin = near; this.kinD = nd;
  if (!near || this.task && this.task.name === 'sleep') return;
  // a passing glance at the others now and then, more for a moving or displaying bird, most of all for its mate
  const k = near === this.partner() ? 1.4 : near.role === 'juv' ? 1.2 : 0.8, mv = clamp(Math.hypot(near.b.vx || 0, near.b.vy || 0) / 300);
  if (nd < 450 && chance(dt * (0.12 + mv * 0.5) * k)) this.lockGaze(kinHead(near.b), rnd(0.8, 1.8), 1);
};
// calls from the others: alarms are taken seriously, contact calls get answered
Mind.prototype.hearKin = function (type, x, y, from) {
  if (from === this.b) return; const d = dist(x, y, this.b.cx, this.b.cy); if (d > 900) return;
  const asleep = this.task && this.task.name === 'sleep' && this.b.sleeping > 0.5;
  if (type === 'alarm' || type === 'squawk') {
    const fm = from.role && memberOf(from) && memberOf(from).m, call = fm && fm.so && fm.so.call && fm.t - fm.so.call.t < 0.6 ? fm.so.call : null;
    if (type === 'alarm' && call && this.onAlarmHeard) { this.onAlarmHeard(fm, call, d, asleep); return; } // (an alarm that says what it is about: 15_social.js)
    const k = fm && this.socCred ? 0.4 + 0.6 * this.socCred(fm.relId) : 1; // believed as far as the caller is
    if (asleep && (d > 260 || k < 0.6)) return; if (asleep) this.wake(0.6);
    this.e.fear = clamp(this.e.fear + (type === 'alarm' ? 0.3 : 0.15) * k * (1 - this.P.bold * 0.5)); this.lockGaze({ x, y }, 1.2, 2);
    if (type === 'alarm' && this.e.fear > 0.5 && d < 320 && !(this.task && this.task.pri >= 8)) this.flee(x, y, 0.55, 'alarm');
  } else if ((type === 'contact' || type === 'greet') && !asleep && !this.b.voice.busy && chance(0.35)) {
    this.later(rnd(0.5, 1.4), () => this.say('contact', { val: 0.3, aro: 0.4 }, { n: rndi(1, 2) }));
  } else if (type === 'beg' && this.isParent() && from.role === 'juv') this.onBegged(memberOf(from));
  else if (type === 'beg' && this.role === 'main' && from.role === 'mate' && !asleep) this.onMateBegged();
  else if (!asleep && d < 500 && chance(0.4)) this.lockGaze({ x, y }, 0.8, 1);
};
function hookVoice(f) { // everyone hears everyone; the squirrel hears them all too
  const b = f.b, say = b.voice.say.bind(b.voice);
  b.voice.say = (type, x, y, emo, o) => {
    for (const g of FLOCK) if (g.m && g.b !== b) g.m.hearKin(type, x, y, b);
    if (sqMind) { const pb = bird, pm = mind; if (f.m) { bird = b; mind = f.m; } try { sqMind.hearBird(type, x, y); } finally { bird = pb; mind = pm; } }
    return say(type, x, y, emo, o);
  };
}
// a little room: two birds never land on exactly the same spot
Mind.prototype.freeSpot = function (x, surf) {
  for (let k = 0; k < 4; k++) { let clash = null; for (const f of FLOCK) { if (f.b === this.b) continue; const ob = f.b, ox = ob.grounded && ob.surf === surf ? ob.x : ob.action instanceof Fly && ob.action.surf === surf ? ob.action.tx : null; if (ox !== null && Math.abs(ox - x) < 34) clash = ox; }
    if (clash === null) return x; const nx = clash + (x >= clash ? 1 : -1) * 40; if (standable(nx, surf)) x = nx; else { const ox = clash - (x >= clash ? 1 : -1) * 40; if (standable(ox, surf)) x = ox; else return x; } }
  return x;
};
{ const goTo0 = Mind.prototype.goTo; Mind.prototype.goTo = function* (x, surf, o = {}) { if (surf && !o.exact && FLOCK.length > 1) x = this.freeSpot(x, surf); yield* goTo0.call(this, x, surf, o); }; }
{ const upd0 = Mind.prototype.update; Mind.prototype.update = function (dt) { if (FLOCK.length > 1) this.perceiveKin(dt); this.socThink(dt); upd0.call(this, dt); }; }
// the squirrel digs up a jay's cache: the jay whose cache it was hears of it (if it saw), and any other jay that saw it
// happen learns what the squirrel is. One that did not see finds the place empty later, and wonders who it was.
{ const R0 = Mind.prototype.onCacheRaided; Mind.prototype.onCacheRaided = function (o, who) {
  const owner = FLOCK.map(f => f.m).find(m => m && m.mem.caches.some(c => c.id === o.id)) || this, c = owner.mem.caches.find(c => c.id === o.id);
  const saw = !!(owner.sq && owner.sq.seen && dist(o.x, o.y, owner.b.hx, owner.b.hy) <= 520);
  if (!c || saw) R0.call(owner, o, who);
  if (c && saw) { const S = owner.socS(); S.susp = clamp(S.susp + 0.15); S.lost = Math.min(99, S.lost + 1); chronicle(owner.relId + ' saw the squirrel dig up its cache at x=' + Math.round(o.x) + ' → suspicion ' + S.susp.toFixed(2)); }
  for (const f of FLOCK) { const w = f.m; if (!w || w === owner || !w.sq || !w.sq.seen || f.b.sleeping > 0.5 || dist(o.x, o.y, w.b.hx, w.b.hy) > 520) continue;
    const r = w.sqRel(); r.val = clamp(r.val - 0.05, -1, 1); w.socS().susp = clamp(w.socS().susp + 0.06); w.lockGaze('sq', 1.5, 2);
    chronicle(w.relId + ' watched the squirrel rob ' + owner.relId + "'s cache → thinks less of it (" + r.val.toFixed(2) + ')'); }
}; }
// what a young bird doesn't do yet
const JUV_BANS = new Set(['begMate', 'gift', 'jar', 'tin', 'cache', 'retrieve', 'raidSquirrel', 'stealFromSquirrel', 'mobSquirrel', 'teaseSquirrel', 'court', 'allopreen', 'feedMate', 'buildNest', 'layEgg', 'incubate', 'feedChicks', 'guardNest', 'feedYoung']);
Mind.prototype.allows = function (name) {
  if (this.role === 'juv') return !(JUV_BANS.has(name) && this.b.juv.age < 1) && !['court', 'allopreen', 'feedMate', 'buildNest', 'layEgg', 'incubate', 'feedChicks', 'feedYoung'].includes(name);
  if (!this.isParent()) return true;
  return !['begParent', 'followParent'].includes(name);
};

// ---- helpers for the pair ----
// a perch beside another bird, facing it
Mind.prototype.besideSpot = function (ob, gap = 40) {
  if (!ob.grounded || !ob.surf || ob.surf.kind === 'hand') return null; const s = ob.surf, side = sign(this.b.x - ob.x) || -ob.F;
  for (const sd of [side, -side]) for (const g of [gap, gap * 1.3]) { const x = ob.x + sd * g; if (standable(x, s)) return { x, surf: s }; }
  return null;
};
Mind.prototype.toKin = function* (f, gap) { // go and land beside another bird
  for (let i = 0; i < 3; i++) {
    const p = this.besideSpot(f.b, gap);
    if (!p) { // no room beside it (or it is on the wing): settle on the nearest perch to where it is, or is going
      const a = f.b.action, tx = a instanceof Fly && a.surf ? a.tx : f.b.x, ty = a instanceof Fly && a.surf ? a.surf.top(a.tx) ?? f.b.y : f.b.y;
      if (Math.abs(tx - this.b.x) > gap * 2.5) { const q = this.pickSpot('rest', q => -dist(q.x, q.surf.top(q.x), tx, ty) - (q.surf === NEST.surf && Math.abs(q.x - NEST.x) < 30 ? 500 : 0) + rnd(0, 30)); yield* this.goTo(q.x, q.surf); }
      else yield* this.wait(0.5);
      continue;
    }
    yield* this.goTo(p.x, p.surf, { exact: true }); if (this.b.grounded && this.b.surf === f.b.surf && Math.abs(this.b.x - f.b.x) < gap * 1.6) { yield* this.face(f.b.x); return true; }
  }
  return false;
};
const busyWith = (m, names) => m.task && names.includes(m.task.name);
const calm = m => m.e.fear < 0.3 && W.night < 0.5;
// find a small bite to carry: something edible lying about, else dig a grub from the soil
Mind.prototype.getMorsel = function* (forX) { // forX: where the one being fed is, so the food is looked for between here and there
  const b = this.b; let best = null, bd = 650;
  for (const o of OBJS) { if (!hasFood(o) || o.bush || o.def.alive || o.r > 5 || o.type === 'walnut' || o.type === 'acorn' || !settled(o)) continue; const d = dist(o.x, o.y, b.x, b.y); if (d < bd && (!Hand.present || dist(o.x, o.y, Hand.x, Hand.y) > this.tolerance())) { bd = d; best = o; } }
  if (best) { yield* this.orient(best); if (yield* this.fetch(best)) return b.held; }
  // a cache of its own close by?
  const c = this.mem.caches.filter(c => Math.abs(c.x - b.x) < 500).sort((p, q) => Math.abs(p.x - b.x) - Math.abs(q.x - b.x))[0], co = c && OBJS.find(q => q.id === c.id && q.cached && q.def.edible && q.r <= 5 && Math.abs(q.x - c.x) < 20);
  if (co) { yield* this.goTo(c.x - b.F * 14, GROUND); yield* this.face(c.x); yield* this.doG(G.dig([c.x, groundAt(c.x)])); const i = this.mem.caches.indexOf(c); if (i >= 0) this.mem.caches.splice(i, 1); co.cached = 0; if ((yield* this.pickUp(co)) && b.held === co) return co; }
  // dig one up: in the nearest open ground, on the way to the one it's for
  let x = -1; const at = forX === undefined ? b.x : lerp(b.x, forX, 0.5);
  for (let i = 0; i < 6 && !(standable(x, GROUND) && !isWater(x)); i++) x = meadowX(at, 450);
  if (!standable(x, GROUND) || isWater(x)) return null;
  yield* this.goTo(x, GROUND);
  for (let i = 0; i < rndi(2, 4); i++) { const px = b.x + b.F * rnd(12, 18); yield* this.peck(px, groundAt(px), 'soil', 0.6); }
  if (!b.grounded) return null;
  const [bx, by] = b.beakPoint(0.9); const g = spawn('grub', bx, by); b.grab(g); yield* this.doG(G.headshake ? G.headshake() : G.flick());
  return b.held;
};
// hand a morsel over, beak to beak
Mind.prototype.giveTo = function* (f) {
  const b = this.b, o = b.held; if (!o || !f.m) return false;
  if (!(yield* this.toKin(f, 36))) return false;
  if (b.held !== o) return false;
  if (!f.m.task || f.m.task.name !== 'accept') f.m.onOffered(this);
  for (let i = 0; i < 12 && b.held === o; i++) { b.reach = f.b.beakPoint(0.95); yield* this.wait(0.12); }
  b.reach = null; if (b.held !== o) return false;
  if (!f.b.grounded || dist(f.b.cx, f.b.cy, b.cx, b.cy) > 90) return false;
  b.drop(); f.b.grab(o); o.fromKin = true; Snd.peck(o.x, o.y, 'soft', 0.2);
  REL.add(f.m, this, { like: 0.05, fam: 0.02 }, 'fed me'); REL.add(this, f.m, { like: 0.02, fam: 0.01 });
  if (busyWith(f.m, ['incubate', 'layEgg'])) f.m.later(rnd(0.8, 1.4), () => { const fb = f.b; if (fb.held === o) { fb.held = null; o.held = null; removeObj(o); f.m.d.hunger = clamp(f.m.d.hunger - o.food * 1.4); } }); // swallowed where she sits
  else f.m.startTask('eat', (function* (m) { yield* m.wait(0.2); yield* m.eatHeld(); })(f.m), 3);
  return true;
};
Mind.prototype.onOffered = function (giver) { // the other bird is offering food: beg for it
  if (this.task && this.task.pri >= 8) return; this.lockGaze(kinHead(giver.b), 2, 2);
  if (busyWith(this, ['incubate', 'layEgg'])) { this.say('beg', { val: 0.5, aro: 0.6 }, { n: rndi(2, 4), vol: 0.7 }); this.b.sp.out.kick(4); return; } // begs from the nest, wings shivering
  if (!this.task || this.task.pri < 3) this.startTask('accept', (function* (m) { // stay put, face it and beg until it arrives
    const end = m.t + 9; while (m.t < end && !m.b.held && giver.m && giver.m.task && ['feedYoung', 'feedMate'].includes(giver.m.task.name)) { yield* m.face(giver.b.x); m.say('beg', { val: 0.5, aro: 0.6 }, { n: rndi(2, 4) }); yield* m.doG(G.beg()); yield* m.wait(0.3); }
  })(this), 3); if (this.task && this.task.name === 'accept') { this.task.lock = this.t + 9; this.task.score = 1; }
};
Mind.prototype.onCourted = function (by) { // a display aimed at it
  if (this.task && this.task.pri >= 3 || this.b.sleeping > 0.5) return 0; this.lockGaze(kinHead(by.b), 2.5, 2);
  const keen = FAM.bond * 0.5 + this.d.social * 0.3 + this.e.content * 0.2;
  if (chance(0.35 + keen * 0.5)) { this.later(rnd(0.4, 1), () => { if (this.task && this.task.pri >= 3) return; this.b.gesture('bob', 0.45, G.bob().fn); this.say(chance(0.5) ? 'coo' : 'bell', { val: 0.7, aro: 0.4 }, { vol: 0.7 }); this.b.sp.crest.kick(8); }); return 1; }
  return 0;
};
Mind.prototype.onMateBegged = function () { // she is begging like a fledgling: in the breeding season he answers with food
  if (this.task && this.task.pri >= 2 || this.e.fear > 0.4 || W.night > 0.5 || this.d.hunger > 0.8 || busyWith(this, ['feedMate', 'feedYoung', 'feedChicks'])) return;
  if (this.t - (this.feedMateT || -99) < 25 || chance(0.35 - 0.25 * REL.get(this, 'jay:mate').like)) return; // (more willing the better they get on)
  const B = BEHAVIORS.find(q => q.name === 'feedMate'); if (this.startTask('feedMate', B.run(this), 1)) { this.task.lock = this.t + 15; this.task.score = 0.5; }
};
Mind.prototype.onBegged = function (j) { // the young one is begging
  if (!j || !this.isParent() || this.task && this.task.pri >= 3 || this.e.fear > 0.4 || W.night > 0.5) return;
  if (this.d.hunger > 0.85 || busyWith(this, ['incubate', 'feedChicks', 'layEgg', 'feedYoung', 'sleep'])) return;
  if (this.t - (this.fedYoungT || -99) < 25 && chance(0.6)) return;
  if (j.m && this.socTol && chance(0.6 * (1 - this.socTol(j.m)))) { if (this.t - (this.weanT || -9999) > 2400) { this.weanT = this.t; chronicle(this.relId + ' ignores the begging of ' + j.m.relId + ' (age ' + (j.b.juv ? j.b.juv.age.toFixed(2) : '?') + ', tolerance ' + this.socTol(j.m).toFixed(2) + ')'); } return; } // weaning: a grown young one is fed less and less
  if (this.startTask('feedYoung', FAMB.feedYoung(this, j), 3)) { this.task.lock = this.t + 25; this.task.score = 0.6; } // a whole trip: find a morsel, bring it
};

// ---- the family's behaviours ----
const FAMB = {};
FAMB.feedYoung = function* (m, j) {
  m.fedYoungT = m.t; const o = m.b.held && hasFood(m.b.held) ? m.b.held : yield* m.getMorsel(j.b.x); if (!o) return;
  if (!FLOCK.includes(j)) return; if (j.m) j.m.onOffered(m); if (!(yield* m.giveTo(j)) && m.b.held === o) yield* m.eatHeld();
};
BEH({ name: 'court', lock: 5, score: m => {
  const p = m.partner(); if (!p || !m.isParent() || !calm(m) || FAM.bond >= 1 || m.kin !== p && dist(p.b.cx, p.b.cy, m.b.cx, m.b.cy) > 700) return null;
  if (!p.b.grounded || nestActive() && chance(0.7)) return null; if (m.t - (m.courtT || -99) < 40) return null;
  return { s: (0.1 + (1 - FAM.bond) * 0.2 + m.d.social * 0.15 + m.e.content * 0.05) * (FAM.nest && FAM.nest.stage !== 'empty' ? 0.4 : 1) };
}, run: function* (m) {
  const p = m.partner(), b = m.b; m.courtT = m.t;
  if (!(yield* m.toKin(p, 52))) return;
  m.lockGaze(kinHead(p.b), 6, 2);
  let answered = 0;
  for (let i = 0; i < rndi(2, 4); i++) {
    b.sp.crest.kick(10); yield* m.doG(G.bob()); if (chance(0.6)) yield* m.doG(G.wingflick());
    m.say(pick(['bell', 'coo', 'purr']), { val: 0.8, aro: 0.5 }, { vol: 0.75 }); answered += p.m.onCourted(m.fm);
    yield* m.doG(G.tailflick()); yield* m.wait(rnd(0.4, 1));
  }
  FAM.bond = clamp(FAM.bond + 0.035 + answered * 0.025); m.d.social = clamp(m.d.social - 0.2); m.e.joy = clamp(m.e.joy + 0.2);
  if (DEBUG) m.note('courted its mate, bond ' + FAM.bond.toFixed(2));
} });
BEH({ name: 'allopreen', lock: 6, score: m => {
  const p = m.partner(); if (!p || !m.isParent() || !calm(m) || FAM.bond < 0.3 || !p.b.grounded || !p.b.surf || p.b.surf === GROUND || p.b.surf.kind === 'hand') return null; // (a body can be 'standing' for a moment with nothing under it)
  if (busyWith(p.m, ['incubate', 'layEgg', 'flee', 'sleep']) || m.t - (m.preenKinT || -99) < 60) return null;
  return { s: (0.08 + m.d.social * 0.3 + FAM.bond * 0.1) * (dist(p.b.x, p.b.y, m.b.x, m.b.y) < 400 ? 1 : 0.5) };
}, run: function* (m) {
  const p = m.partner(), b = m.b; m.preenKinT = m.t;
  if (!(yield* m.toKin(p, 34))) return;
  yield* m.wait(rnd(0.6, 1.5));
  for (let i = 0; i < rndi(3, 6); i++) {
    if (!p.b.grounded || dist(p.b.cx, p.b.cy, b.cx, b.cy) > 80) break;
    const tgt = chance(0.6) ? [p.b.hx - p.b.F * 2, p.b.hy - 3] : p.b.bodyToW(rnd(-6, 8), -10);
    for (let k = 0; k < 6; k++) { b.reach = tgt; yield* m.wait(0.1); } b.reach = null;
    p.m.petK = Math.min(1, (p.m.petK || 0) + 0.35); p.m.lastStroke = p.m.t; p.m.e.content = clamp(p.m.e.content + 0.08); // the other leans in, eyes half closed
    if (chance(0.3)) m.say('purr', { val: 0.7, aro: 0.2 }, { vol: 0.5 });
    yield* m.wait(rnd(0.3, 0.8));
  }
  FAM.bond = clamp(FAM.bond + 0.03); m.d.social = clamp(m.d.social - 0.3); p.m.d.social = clamp(p.m.d.social - 0.2); m.e.content = clamp(m.e.content + 0.1);
  REL.add(p.m, m, { like: 0.04, fam: 0.02 }, 'preened me'); REL.add(m, p.m, { like: 0.02, fam: 0.02 });
  yield* m.wait(rnd(1, 3));
} });
BEH({ name: 'feedMate', lock: 6, score: m => {
  const p = m.partner(); if (!p || !m.isParent() || !calm(m) || FAM.bond < 0.2 || m.d.hunger > 0.7) return null;
  const sitting = busyWith(p.m, ['incubate', 'layEgg']); // a bird sitting on eggs gets fed by its partner
  if (!p.b.grounded || m.t - (m.feedMateT || -99) < (sitting ? 40 : 70)) return null;
  return { s: (sitting ? 0.42 : 0.1 + FAM.bond * 0.1) * (1 - m.d.hunger * 0.5) * (m.role === 'mate' && !sitting ? 0.3 : 1) * (0.75 + 0.5 * clamp(REL.get(m, p.m).like + 0.3)) }; // courtship feeding is his part (and more so the better they get on)
}, run: function* (m) {
  const p = m.partner(); m.feedMateT = m.t;
  const o = m.b.held && hasFood(m.b.held) ? m.b.held : yield* m.getMorsel(p.b.x); if (!o) return;
  if (yield* m.giveTo(p)) { FAM.bond = clamp(FAM.bond + 0.05); m.e.joy = clamp(m.e.joy + 0.15); }
  else if (m.b.held === o) yield* m.eatHeld();
} });
// in the breeding season the female begs from the male like a fledgling (crouched, wings shivering), and he feeds her
BEH({ name: 'begMate', lock: 4, score: m => {
  const p = m.partner(), N = FAM.nest; if (m.role !== 'mate' || !p || !calm(m) || !N || !['build', 'lay', 'incubate'].includes(N.stage) || m.t - (m.begMateT || -99) < 60) return null;
  if (!p.b.grounded || busyWith(p.m, ['feedMate', 'sleep', 'incubate']) || dist(p.b.cx, p.b.cy, m.b.cx, m.b.cy) > 450) return null;
  return { s: 0.12 + m.d.hunger * 0.3 + FAM.bond * 0.05 };
}, run: function* (m) {
  const p = m.partner(); m.begMateT = m.t; if (dist(p.b.cx, p.b.cy, m.b.cx, m.b.cy) > 120 && !(yield* m.toKin(p, 45))) return;
  for (let i = 0; i < rndi(2, 3); i++) { yield* m.face(p.b.x); m.say('beg', { val: 0.4, aro: 0.6 }, { n: rndi(2, 4), vol: 0.8 }); yield* m.doG(G.beg()); if (m.b.held || p.m.task && p.m.task.name === 'feedMate') break; yield* m.wait(rnd(0.4, 1)); }
  if (p.m.task && p.m.task.name === 'feedMate') yield* m.waitFor(() => m.b.held || !(p.m.task && p.m.task.name === 'feedMate'), 12);
} });
BEH({ name: 'buildNest', lock: 4, score: m => {
  const N = FAM.nest; if (!m.isParent() || !N || N.stage !== 'build' || !calm(m)) return null;
  return { s: (0.32 + (1 - m.d.hunger) * 0.15) * (0.4 + 0.6 * m.near(NEST.x, 1500)) };
}, run: function* (m) {
  const b = m.b, N = FAM.nest;
  // a stick from the ground, else snap a twig from the tree
  let st = null, bd = 1500;
  for (const o of OBJS) { if (o.type !== 'stick' || o.held || o.cached || o.inJar || o.removed || o.inWater) continue; const d = dist(o.x, o.y, b.x, b.y); if (d < bd && (!Hand.present || dist(o.x, o.y, Hand.x, Hand.y) > m.tolerance())) { bd = d; st = o; } }
  if (st) { yield* m.orient(st); if (!(yield* m.fetch(st))) return; }
  else {
    const p = m.pickSpot('rest', p => (TREE.perches.includes(p.surf) && p.surf !== NEST.surf ? 0 : -1e4) - Math.abs(p.x - NEST.x) * 0.3 + rnd(0, 200)); yield* m.goTo(p.x, p.surf); if (!b.grounded) return; // (twigs are snapped off the nest tree's other limbs)
    for (let i = 0; i < 3; i++) { const px = b.x + b.F * 14; yield* m.peck(px, (b.surf && b.surf.top(px)) ?? b.y, 'wood', 0.6); }
    jostleCrown(b.x, b.y, 0.8); Snd.knock && Snd.knock(b.x, b.y, 0.3); const [bx, by] = b.beakPoint(0.7); b.grab(spawn('stick', bx, by));
  }
  if (!b.held || b.held.type !== 'stick') return;
  yield* m.goTo(NEST.x + (sign(b.x - NEST.x) || 1) * 30, NEST.surf, { exact: true });
  if (!b.grounded || b.surf !== NEST.surf || !b.held) return;
  yield* m.face(NEST.x);
  const s = b.held; for (let i = 0; i < rndi(3, 5); i++) { b.reach = [NEST.x + rnd(-14, 14), NEST.y - rnd(4, 14)]; yield* m.wait(rnd(0.2, 0.35)); b.reach = null; Snd.rustle(NEST.x, NEST.y, 0.25); yield* m.wait(0.1); }
  if (b.held === s) { b.held = null; s.held = null; removeObj(s); N.sticks++; jostleCrown(NEST.x, NEST.y, 0.6); }
  m.e.content = clamp(m.e.content + 0.04);
  if (chance(0.5)) { yield* m.doG(G.bob()); m.say('tuk', { val: 0.4, aro: 0.3 }, { vol: 0.5 }); }
} });
BEH({ name: 'layEgg', pri: 2, lock: 15, score: m => {
  const N = FAM.nest; if (m.role !== 'mate' || !N || N.stage !== 'lay' || N.eggs >= N.toLay || FAM.t - N.lastEgg < 35 || m.e.fear > 0.4) return null;
  return { s: 0.6 };
}, run: function* (m) { yield* FAMB.sit(m, rnd(9, 14), true); } });
BEH({ name: 'incubate', pri: 2, lock: 12, score: m => {
  const N = FAM.nest; if (!m.isParent() || !N || m.e.fear > 0.45) return null;
  const brooding = N.stage === 'rear' && N.chicks.some(c => c.g < 0.35);
  if (!(N.eggs > 0 && (N.stage === 'lay' || N.stage === 'incubate') || brooding)) return null;
  // she does the sitting (he feeds her there); he only covers eggs or small young left bare for a while
  const sit = nestSitter(); if (sit && sit.b === m.b) return { s: 0.5 };
  if (m.role !== 'mate') return !sit && FAM.bareT > 20 && W.night < 0.5 ? { s: 0.42 } : null;
  if (sit && sit.role === 'mate') return null; // (he is keeping them warm: she takes over at once)
  return { s: (sit ? 0.5 : 0.6) * (1 - m.d.hunger * 0.5) };
}, run: function* (m) { yield* FAMB.sit(m, m.role !== 'mate' ? rnd(15, 35) : rnd(60, 120), false); } });
// settle on the nest for a while (laying, sitting the eggs, or brooding small chicks); hand over when relieved
FAMB.sit = function* (m, dur, laying) {
  const b = m.b, N = FAM.nest; if (!N) return;
  const sit = nestSitter(); if (sit && sit.b !== b) { // wait beside the nest for the sitter to make room
    yield* m.goTo(NEST.x + (sign(b.x - NEST.x) || 1) * 44, NEST.surf, { exact: true }); if (sit.m) sit.m.relieve = true; m.say('contact', { val: 0.5, aro: 0.3 }, { n: 1, vol: 0.5 });
    yield* m.waitFor(() => !nestSitter() || nestSitter().b === b, 8); if (nestSitter() && nestSitter().b !== b) return;
  }
  yield* m.goTo(NEST.x, NEST.surf, { exact: true, hop: true });
  if (!b.grounded || b.surf !== NEST.surf || Math.abs(b.x - NEST.x) > 6) { if (b.grounded && b.surf === NEST.surf) yield* m.goTo(NEST.x, NEST.surf, { exact: true, hop: true }); if (Math.abs(b.x - NEST.x) > 6) return; }
  m.relieve = false; b.onNest = true;
  const end = m.t + dur; let eggT = m.t + rnd(6, 9);
  try {
    while (m.t < end && !m.relieve && FAM.nest === N) {
      const g = b.gesture('brood', 2, (b, u, T) => { T.crouch = 1; T.tuck = 1; T.fluff = Math.max(T.fluff, 0.5); T.tailA = 0.35; T.foldN = 1; T.foldF = 1; });
      while (!g.done) { if (m.relieve || m.e.fear > 0.6) { b.clearGestures(); break; } yield; }
      if (m.e.fear > 0.6) break;
      if (laying && N.stage === 'lay' && m.t > eggT && N.eggs < N.toLay) { N.eggs++; N.lastEgg = FAM.t; laying = false; Snd.click(NEST.x, NEST.y - 4, 1800, 2, 0.01, 0.04, 0.15); m.e.content = clamp(m.e.content + 0.2); if (DEBUG) m.note('laid an egg (' + N.eggs + ')'); }
      if (chance(0.15)) { b.reach = [b.x + b.F * 14, NEST.y - 14]; yield* m.wait(0.4); b.reach = null; } // turns the eggs
      else if (chance(0.25)) m.lockGaze({ x: b.x + rnd(-300, 300), y: b.y + rnd(-100, 200) }, 1.5, 1);
      if (m.d.hunger > 0.85 && !laying) break;
      if (W.night > 0.5 && m.role === 'mate' && FAM.nest.eggs + FAM.nest.chicks.length > 0) { b.sleeping = 1; } else b.sleeping = 0;
    }
  } finally { b.onNest = false; b.sleeping = 0; }
  if (m.relieve) { m.relieve = false; yield* m.goTo(NEST.x + (sign(b.x - NEST.x) || 1) * 46, NEST.surf, { exact: true }); }
};
BEH({ name: 'feedChicks', lock: 6, score: m => {
  const N = FAM.nest; if (!m.isParent() || !N || N.stage !== 'rear' || W.night > 0.5 || m.e.fear > 0.4) return null;
  const need = Math.max(...N.chicks.map(c => c.h)); if (need < 0.25) return null;
  if (nestSitter() && nestSitter().b === m.b && chance(0.5)) return null;
  return { s: 0.25 + need * 0.5 - m.d.hunger * 0.15 };
}, run: function* (m) {
  const b = m.b, N = FAM.nest; const o = yield* m.getMorsel(NEST.x); if (!o || FAM.nest !== N || N.stage !== 'rear') { if (b.held === o && o) yield* m.eatHeld(); return; }
  // a parent brings a throatful, enough for two or three of the brood: a few more bites gathered here first
  let more = b.surf === GROUND ? rndi(0, Math.min(2, N.chicks.length - 1)) : 0;
  for (let k = 0; k < more * 2 && b.grounded; k++) { const px = b.x + b.F * rnd(12, 18); yield* m.peck(px, groundAt(px), 'soil', 0.5); }
  yield* m.goTo(NEST.x + (sign(b.x - NEST.x) || 1) * 30, NEST.surf, { exact: true });
  if (!b.grounded || b.surf !== NEST.surf || b.held !== o) return;
  yield* m.face(NEST.x);
  const c = N.chicks.reduce((a, q) => q.h > a.h ? q : a, N.chicks[0]); if (!c) return;
  const i = N.chicks.indexOf(c), cx = chickX(i, N.chicks.length);
  for (let k = 0; k < 6; k++) { b.reach = [cx, NEST.y - 18 - c.g * 8]; yield* m.wait(0.1); }
  if (b.held === o) { b.held = null; o.held = null; removeObj(o); c.h = Math.max(0, c.h - 0.55); Snd.gulp(cx, NEST.y - 8); }
  b.reach = null; yield* m.wait(rnd(0.5, 1.2));
  const fed = new Set([c]);
  while (more-- > 0 && FAM.nest === N && N.stage === 'rear') { // bring up the next bite for the next gaping mouth
    const q = N.chicks.filter(q => !fed.has(q) && q.h > 0.2).sort((p, r) => r.h - p.h)[0]; if (!q) break; fed.add(q);
    yield* m.doG(G.swallow()); const qx = chickX(N.chicks.indexOf(q), N.chicks.length);
    for (let k = 0; k < 5; k++) { b.reach = [qx, NEST.y - 18 - q.g * 8]; yield* m.wait(0.1); } b.reach = null;
    q.h = Math.max(0, q.h - 0.5); Snd.gulp(qx, NEST.y - 8); yield* m.wait(rnd(0.4, 0.9));
  }
  // a quick check on the others, then off again
  if (chance(0.4)) { b.reach = [NEST.x, NEST.y - 16]; yield* m.wait(0.4); b.reach = null; }
} });
BEH({ name: 'guardNest', pri: 3, lock: 4, score: m => {
  if (!m.isParent() || !nestHasYoung() || W.night > 0.6) return null;
  const sq = typeof SQ !== 'undefined' && SQ && SQ.visible && dist(SQ.x, SQ.y, NEST.x, NEST.y) < 150, hd = Hand.present && dist(Hand.x, Hand.y, NEST.x, NEST.y) < 130;
  if (!sq && !hd) return null; if (nestSitter() && nestSitter().b === m.b && !sq) return null;
  return { s: 0.7 + m.P.bold * 0.3, arg: sq ? 'sq' : 'hand' };
}, run: function* (m, who) {
  const b = m.b, tx = who === 'sq' ? SQ.x : Hand.x; m.alarmCall(who === 'sq' ? 'squirrel' : 'hand', { tx, ty: who === 'sq' ? SQ.y : Hand.y, n: 3 });
  if (who === 'hand') REL.add(m, 'hand', { fear: 0.03 }, 'near the nest'); else REL.add(m, 'squirrel', { like: -0.03 }, 'near the nest'); const p = m.pickSpot('rest', p => (TREE.perches.includes(p.surf) ? 0 : -400) - Math.abs(p.x - (NEST.x + (tx - NEST.x) * 0.5)) - Math.abs(p.surf.top(p.x) - NEST.y) * 0.5); yield* m.goTo(p.x, p.surf, { quick: true });
  for (let i = 0; i < 4; i++) { m.lockGaze(who === 'sq' ? 'sq' : 'hand', 2, 3); yield* m.face(who === 'sq' ? SQ.x : Hand.x); yield* m.doG(G.threat(rnd(0.8, 1.3))); m.say(chance(0.5) ? 'rattle' : 'squawk', { val: -0.7, aro: 0.9 }); yield* m.wait(rnd(0.3, 0.8));
    if (who === 'sq' && dist(SQ.x, SQ.y, NEST.x, NEST.y) > 220 || who === 'hand' && (!Hand.present || dist(Hand.x, Hand.y, NEST.x, NEST.y) > 220)) break; }
  if (who === 'hand') m.trustDelta(-0.01, 'near the nest');
} });
// the young one: begs from its parents and keeps near them
BEH({ name: 'begParent', score: m => {
  if (m.role !== 'juv' || m.b.juv.age > 0.85 || m.d.hunger < 0.3 || W.night > 0.5 || m.e.fear > 0.4) return null; const p = nearestParent(m.b, true); if (!p) return null;
  const d = dist(p.b.cx, p.b.cy, m.b.cx, m.b.cy); if (d > 900 || p.m && p.m.task && p.m.task.name === 'feedYoung') return null; // (too far to beg at: it follows first; already being fed: it waits)
  return { s: (m.d.hunger - 0.15) * (1.3 - m.b.juv.age) * 1.3 * (d < 300 ? 1 : 0.7), arg: p };
}, run: function* (m, p) {
  if (dist(p.b.cx, p.b.cy, m.b.cx, m.b.cy) > 80) { if (!(yield* m.toKin(p, 40))) return; }
  for (let i = 0; i < rndi(2, 4); i++) { yield* m.face(p.b.x); m.say('beg', { val: 0.3, aro: 0.7 }, { n: rndi(3, 5) }); yield* m.doG(G.beg()); if (m.b.held) break; yield* m.wait(rnd(0.3, 0.9)); }
} });
BEH({ name: 'followParent', score: m => {
  if (m.role !== 'juv' || m.e.fear > 0.5 || W.night > 0.5) return null; const p = nearestParent(m.b); if (!p) return null;
  const d = dist(p.b.cx, p.b.cy, m.b.cx, m.b.cy); if (d < 240 || !p.b.grounded) return null;
  const young = 1 - smoothstep(0.55, 1.05, m.b.juv.age); // a grown young bird still keeps loosely with the family
  return { s: clamp((d - 200) / 500) * (0.25 + 0.55 * young) + (d > 1200 ? 0.1 : 0), arg: p };
}, run: function* (m, p) {
  if (chance(0.5)) m.say('contact', { val: 0.3, aro: 0.5 }, { n: 1, vol: 0.7 }); // calls as it goes after them
  if (p.b.surf === NEST.surf && parentBusy(p)) { const q = m.pickSpot('rest', q => -Math.abs(q.x - p.b.x) * 0.4 + rnd(0, 80) - (q.surf === NEST.surf ? 200 : 0)); yield* m.goTo(q.x, q.surf); } // near the sitting parent, not on the nest
  else yield* m.toKin(p, rnd(50, 110));
  yield* m.wait(rnd(1, 3)); } });

// sleep: a sitting bird sleeps on the nest; otherwise roost near its mate
// a roost where it (or another, seen) has had a fright, the owl's perch above all, is given a wide berth for a while
function famDanger(m, p) { const e = KNOW.best(m, 'danger', p.x, 260); return e ? -320 * clamp(e.v) * Math.exp(-(W.t - e.t) / 2000) : 0; }
function famRoostBias(m, p) {
  if (FLOCK.length < 2) return famDanger(m, p); let s = 0;
  for (const f of FLOCK) { if (f.b === m.b || f.role === 'leaver') continue; const ob = f.b, ox = ob.grounded ? ob.x : ob.cx; s -= Math.abs(Math.abs(p.x - ox) - 45) * 0.4 * (f === m.partner() || f.role === 'juv' ? 1 : 0.3); }
  return s + famDanger(m, p);
}

// ---- drawing the nest ----
// The nest is cut from three crescents of card: the far rim (darkest) behind the hollow, the bowl, and a pale front rim
// with a ragged, zig-zag top; a few tapered twigs poke out of it at odd angles. While it is only a few sticks, it is a
// little raft of twig slivers on the branch. The front rim's lowest notch stays above the line a sitting bird is cut at.
const NEST_STICKS = (() => { const r = mulberry32(42), L = []; for (let i = 0; i < 16; i++) L.push({ y: r(), a: (r() - 0.5) * 0.5, l: 0.55 + r() * 0.5, o: r() - 0.5, c: ['#b98572', '#c99a84', '#946471', '#dcaa90', '#a9787a'][i % 5], w: 1.4 + r() * 1.2 }); return L; })();
// twigs poking out of the full nest: [where across (-1..1), how far down the bowl (0..1), angle, how far it pokes out]
const NEST_TWIGS = [[-0.92, 0.25, -2.95, 15], [0.9, 0.45, -0.1, 18], [-0.45, 0.88, 2.5, 11], [0.4, 0.92, 0.6, 10], [0.72, 0.1, -0.65, 11]];
// the zig-zag of the front rim: [across (-1..1), how high the tip stands]
const NEST_TEETH = (() => { const r = mulberry32(7), L = []; for (let i = 0; i <= 9; i++) L.push([i / 9 * 2 - 1 + (i % 9 ? (r() - 0.5) * 0.12 : 0), 1.2 + r() * 3.4]); return L; })();
const chickX = (i, n) => NEST.x + (i - (n - 1) / 2) * 13;
const sitsIn = b => FAM.nest && FAM.nest.sticks >= FAM.nest.need * 0.6 && b.grounded && b.surf === NEST.surf && Math.abs(b.x - NEST.x) < 7;
// a full nest is a deep, broad cup, big enough for a sitting jay to settle down into, hidden to the shoulders
const NEST_H = f => 8 + 20 * f, NEST_W = f => 18 + 22 * f, NEST_SINK = 15;
function nestFrac() { const N = FAM.nest; return N ? clamp(N.sticks / N.need) : 0; }
const nestTop = (x, y, h, w, u) => y - h + 1 + 2 * (1 - u * u); // the bowl's top edge, sagging a little in the middle
function sliver(P, x, y, a, len, w) { const c = Math.cos(a), s = Math.sin(a), nx = -s * w, ny = c * w; P.moveTo(x + nx, y + ny); P.quadraticCurveTo(x + c * len * 0.5 + nx * 0.6, y + s * len * 0.5 + ny * 0.6, x + c * len, y + s * len); P.quadraticCurveTo(x + c * len * 0.5 - nx * 0.6, y + s * len * 0.5 - ny * 0.6, x - nx, y - ny); P.closePath(); }
function drawNestBack(ctx) {
  const N = FAM.nest; if (!N || N.sticks <= 0 || !onScreen(NEST.x, NEST.y, 60)) return;
  const x = NEST.x, y = NEST.y, f = nestFrac(), h = NEST_H(f), w = NEST_W(f);
  if (f > 0.25) { // the far rim and the hollow inside the cup
    const B = new Path2D(); B.ellipse(x, y - h + 1.5, w - 1, 4 + 2.5 * f, 0, 0, TAU); pfill(ctx, B, '#946471', 0.5);
    if (f > 0.6) { ctx.fillStyle = '#7a5160'; ctx.beginPath(); ctx.ellipse(x, y - h + 2.5, w - 6, 3.6, 0, 0, TAU); ctx.fill(); }
  }
  // eggs and chicks sit inside, behind the front of the cup
  const sit = nestSitter();
  if (N.eggs > 0 && !sit) { const E = new Path2D(); for (let i = 0; i < N.eggs; i++) { const ex = chickX(i, N.eggs), ea = 0.2 * (i - 1); E.moveTo(ex + Math.cos(ea) * 4.2, y - h + 1 + Math.sin(ea) * 4.2); E.ellipse(ex, y - h + 1, 4.2, 5.4, ea, 0, TAU); } pfill(ctx, E, '#b9d8d0', 0.35); }
  ctx.save(); for (let i = 0; i < N.chicks.length; i++) drawChick(ctx, N.chicks[i], chickX(i, N.chicks.length), y - h + 2, !!sit); ctx.restore();
}
function drawChick(ctx, c, x, y, covered) {
  const g = c.g, r = 3.8 + g * 4.2, up = (covered ? 0 : c.beg * (7 + g * 7)) + Math.sin(W.t * 9 + c.ph) * c.beg * 1.2, hy = y - r * 0.5 - up;
  if (covered && g < 0.5) return;
  ctx.save();
  // neck and head: pink skin at first, grey down, then blue pin feathers
  const skin = g < 0.25 ? '#d9a48e' : g < 0.6 ? '#8f96a6' : '#5f73a3';
  ctx.strokeStyle = skin; ctx.lineWidth = r * 0.9; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(x, y + 2); ctx.lineTo(x + Math.sin(c.ph) * 1.5, hy); ctx.stroke();
  ctx.fillStyle = skin; ctx.beginPath(); ctx.arc(x + Math.sin(c.ph) * 1.5, hy, r, 0, TAU); ctx.fill();
  if (g > 0.2) { ctx.fillStyle = 'rgba(200,205,215,0.5)'; for (let k = 0; k < 4; k++) { ctx.beginPath(); ctx.arc(x + Math.sin(c.ph) * 1.5 + Math.cos(k * 1.7) * r * 0.7, hy - Math.abs(Math.sin(k * 1.3)) * r * 0.8, 0.7, 0, TAU); ctx.fill(); } }
  // the gape: a bright yellow-orange mouth, wide open when begging
  const open = c.beg > 0.25 ? 0.4 + 0.6 * Math.abs(Math.sin(W.t * 11 + c.ph)) * c.beg : 0.05;
  const mx = x + Math.sin(c.ph) * 1.5, my = hy - r * 0.2;
  ctx.fillStyle = '#ffcf3a'; ctx.beginPath(); ctx.moveTo(mx - r * 0.7, my); ctx.lineTo(mx, my - r * (0.6 + open * 1.2)); ctx.lineTo(mx + r * 0.7, my); ctx.closePath(); ctx.fill();
  if (open > 0.3) { ctx.fillStyle = '#f07a2a'; ctx.beginPath(); ctx.moveTo(mx - r * 0.4, my - 0.3); ctx.lineTo(mx, my - r * (0.5 + open)); ctx.lineTo(mx + r * 0.4, my - 0.3); ctx.closePath(); ctx.fill(); }
  if (g > 0.3) { ctx.fillStyle = '#101010'; ctx.beginPath(); ctx.arc(mx + r * 0.55, hy - r * 0.15, 0.6 + g * 0.3, 0, TAU); ctx.fill(); }
  ctx.restore();
}
function drawNestFront(ctx) {
  const N = FAM.nest; if (!N || N.sticks <= 0 || !onScreen(NEST.x, NEST.y, 60)) return;
  const x = NEST.x, y = NEST.y, f = nestFrac(), h = NEST_H(f), w = NEST_W(f), n = Math.min(NEST_STICKS.length, Math.ceil(N.sticks * NEST_STICKS.length / N.need));
  if (f <= 0.25) { // a raft of twigs laid on the branch
    const P = [new Path2D(), new Path2D()]; for (let i = 0; i < n; i++) { const s = NEST_STICKS[i], half = w * s.l; sliver(P[i % 2], x - half + s.o * 4, y - 1 - s.y * 3, s.a * 0.6, half * 2, s.w * 0.6); }
    pfill(ctx, P[0], '#dcaa90', 0.4); pfill(ctx, P[1], '#946471', 0.4); return;
  }
  const top = u => nestTop(x, y, h, w, u);
  // twigs poking out from behind the bowl at odd angles
  const T = new Path2D(), nt = Math.min(NEST_TWIGS.length, Math.ceil((f - 0.2) * 6.5));
  for (let i = 0; i < nt; i++) { const [u, v, a, len] = NEST_TWIGS[i], bx = x + u * w, by = lerp(top(u), y, v), l = len * (0.5 + 0.5 * f) + 7; sliver(T, bx - Math.cos(a) * 7, by - Math.sin(a) * 7, a, l, 1.9); }
  pfill(ctx, T, '#946471', 0.4);
  // the bowl
  const B = new Path2D(); B.moveTo(x - w, top(-1)); B.quadraticCurveTo(x - w + 1, y + 1, x, y + 2); B.quadraticCurveTo(x + w - 1, y + 1, x + w, top(1)); B.quadraticCurveTo(x, top(0) + 2, x - w, top(-1)); B.closePath();
  pfill(ctx, B, '#b98572', 0.9);
  // the front rim: a pale band with a ragged top, its notches all above the line a sitting bird is cut at
  const R = new Path2D(), th = 3.5 + 3.5 * f, cut = y - h + 3.4; let first = true;
  for (let i = 0; i < NEST_TEETH.length; i++) { const [u, hh] = NEST_TEETH[i], ux = clamp(u, -1, 1), px = x + ux * (w + 0.5), notch = Math.min(top(ux) + 0.2, cut), tip = top(ux) - hh * (0.7 + 0.3 * f);
    if (first) { R.moveTo(px, notch); first = false; } else { const pu = NEST_TEETH[i - 1][0], mx = x + (clamp(pu, -1, 1) + ux) / 2 * (w + 0.5); R.lineTo(mx, Math.min(top((pu + ux) / 2) + 0.2, cut)); }
    R.lineTo(px, tip); }
  for (let k = 10; k >= 0; k--) { const u = k / 5 - 1; R.lineTo(x + u * (w + 0.5), top(u) + th * Math.sqrt(1 - u * u * 0.85)); }
  R.closePath(); pfill(ctx, R, '#dcaa90', 0.6);
}

// ---- saving and loading the family ----
function famSave() {
  const m2 = roleOf('mate'), j = roleOf('juv'), pos = b => b.grounded && b.surf && b.surf.kind !== 'hand' ? { x: Math.round(b.x), s: b.surf.id } : null;
  const N = FAM.nest;
  return { bond: FAM.bond, juvStayed: FAM.juvStayed, cool: FAM.cool, broods: FAM.broods,
    nestSite: { s: NEST.surfId, x: NEST.x },
    nest: N ? { stage: N.stage, sticks: N.sticks, need: N.need, eggs: N.eggs, toLay: N.toLay, inc: N.inc, chicks: N.chicks.map(c => ({ g: c.g, h: c.h })) } : null,
    mate: m2 ? { mem: m2.m.mem, pos: pos(m2.b), drives: m2.m.d } : null,
    juv: j ? { mem: j.m.mem, pos: pos(j.b), drives: j.m.d, age: j.b.juv.age, sex: j.b.juv.sex } : null };
}
function famLoad(s, fresh) {
  if (s && s.nestSite && nestSiteOK(s.nestSite.s, s.nestSite.x)) { NEST.surfId = s.nestSite.s; NEST.x = s.nestSite.x; nestInit(); } else pickNestSite(); /* (a saved site, or a first one at random) */
  if (s && typeof s === 'object') {
    FAM.bond = clamp(Number.isFinite(s.bond) ? s.bond : 0.12); FAM.juvStayed = !!s.juvStayed; FAM.cool = Number.isFinite(s.cool) ? clamp(s.cool, 0, 2000) : 0; FAM.broods = Number.isFinite(s.broods) ? s.broods : 0;
    const n = s.nest; if (n && typeof n === 'object' && ['build', 'lay', 'incubate', 'rear', 'empty'].includes(n.stage)) {
      const num = (v, a, b, d) => Number.isFinite(v) ? clamp(v, a, b) : d;
      FAM.nest = { stage: n.stage, sticks: num(n.sticks, 0, 30, 0), need: num(n.need, 1, 30, 10), eggs: num(n.eggs, 0, 5, 0), toLay: num(n.toLay, 1, 5, 3), inc: num(n.inc, 0, INC_T, 0), lastEgg: -99,
        chicks: Array.isArray(n.chicks) ? n.chicks.slice(0, 5).filter(c => c && Number.isFinite(c.g)).map(c => ({ g: clamp(c.g), h: Number.isFinite(c.h) ? clamp(c.h) : 0.5, beg: 0, ph: rnd(TAU), peepT: rnd(1, 3) })) : [] };
      if (FAM.nest.stage === 'rear' && !FAM.nest.chicks.length) FAM.nest.stage = 'empty';
    }
  }
  // the mate
  const ms = s && s.mate && typeof s.mate === 'object' ? s.mate : null;
  const mem = ms && ms.mem ? sanitize(defaultMemory(), ms.mem) : (() => { const m = defaultMemory(); m.pers.favFood = pick(['berry', 'nut', 'worm']); return m; })();
  const b = new Bird(mem.voice); b.pal = BIRD_PAL.mate; b.bs = B_SCALE * 0.96;
  const m = new Mind(b, mem); if (ms && ms.drives) Object.assign(m.d, finiteDrives(ms.drives));
  const sf = ms && ms.pos && (ms.pos.s === 'ground' ? GROUND : SURFMAP[ms.pos.s]);
  if (sf && Number.isFinite(ms.pos.x) && standable(ms.pos.x, sf)) b.place(ms.pos.x, sf);
  else if (fresh || ms) b.place(560, TREE.perches[0]); // a known mate saved mid-flight just reappears on a branch
  else { // a newcomer: it flies in from the far side
    b.place(1090, SURFMAP.bush || TREE.perches[1]); b.cx = W.w + 100; b.cy = 520; b.mode = 'fly'; b.surf = null; b.F = -1;
    b.action = new Fly(b, 1000, TREE.perches[1], { air: true, speed: 240 });
  }
  hookVoice(flockAdd('mate', b, m));
  // the young one that stayed
  if (s && s.juv && typeof s.juv === 'object') makeJuvenile(NEST.x, 0, s.juv);
}
