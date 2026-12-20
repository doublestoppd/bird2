// ---------- the meadow's ecology: food that grows, ripens, runs out and comes back ----------
// What the animals eat is no longer simply there: it is a living stock, made by slow processes, used up by whoever gets
// to it, and coming back at its own pace, so that plenty in one place and want in another shift where the animals go
// and how closely they meet over food.
//  - The berry bush flowers; a flower sets fruit when a bee has visited it (the bees' sips at flowers round the bush carry
//    the pollen; the wind sets a few on its own, slowly), the green berry swells and ripens, and a ripe one left too
//    long drops into the grass for the ground feeders. No bees (night, rain, a cool morning) means fewer berries later.
//  - The meadow flowers ripen seed heads (faster where the bees and butterflies have been) that the goldcaps strip; a
//    flock moves on sooner from a stripped patch and lingers where the heads are full.
//  - Sunflower seed grows back in warm sun, not in the cold or at night; the feeder is filled each morning and emptied
//    by whoever comes; walnuts and acorns have good and poor spells (a mast rhythm over days and hours of the clock, the
//    two trees out of step, so the best nutting moves between the west and the east).
//  - Insects: a population in each stretch of the world that grows back slowly and is thinned by every catch (jays,
//    flycatchers, fish, the owl). How many are about depends on the warmth (a cold dawn has none flying, a warm calm
//    evening brings dense gnat swarms, and midges over the pond, where the fish rise to them), on rain (which sends them
//    down and brings the worms up; beetles come out on the wet ground after it) and on the wind.
//  - Voles in the grass, for the owl: each catch thins them where it struck.
// Animals' minds can ask: ECO.stock(kind, x), ECO.nearest(kind, x, maxD), ECO.richness(x), ECO.swarmNear(x, maxD),
// ECO.mast(kind), ECO.fare(visitorKind, x); and report: ECO.take(kind, x, amt, by). Notable plenty is put into the world as
// SIG 'food' signals (a walnut drops, a fresh berry crop, the feeder filled, a swarm at dusk, worms after rain). With
// ?chronicle the notable changes are told as one-line stories; ?noeco turns it all off (the old fixed supplies).
// Through the year (seasonK, 15p): the warmth caps the insects (none in winter), the bush flowers only in spring and early
// summer and ripens from late summer, seed heads and sunflower seed fill from July, walnuts and acorns fall only in autumn.

OBJDEF.worm = { r: 3.4, food: 0.18, edible: true, bounce: 0.05, fric: 0.95, mat: 'soft', taste: 'bug', name: 'worm' };
TH_FOOD.worm = 'bug'; TH_JAY.hawk = 'bug'; TH_VIS.swarm = 'bug'; FEED_TASKS.add('hawk'); /* (thought bubbles: 15k) */
const ECO_BIN = 400, ECO_NB = Math.ceil(W.w / ECO_BIN);
const ecoBin = x => clamp(Math.floor(x / ECO_BIN), 0, ECO_NB - 1);
const ecoHab = x => x < 250 || x > 5950 ? 0.6 : (x > W.wx0 - 60 && x < W.wx1 + 60) ? 1.25 : 1; // what a stretch can carry (the pond: midges)
const ecoHabS = x => ecoHab(x) * (0.04 + 0.96 * seasonK('insects')); // (and what it carries in this season)
const ecoHHMM = () => { const m = Math.round(W.dayT * 1440) % 1440; return String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0'); };
const ecoWho = by => !by ? '?' : typeof by === 'string' ? by : by instanceof Visitor ? by.kind : by === sqMind || by.q ? 'squirrel' : by.b && by.role ? 'jay:' + by.role : relKey(by);
const ECO = {
  on: !SEARCH.has('noeco'), inited: false, /* (?noeco: the old fixed supplies, for comparison) */ t: 0, acc: 0, slowAcc: 0, richAcc: 0, digestT: 180, d0: rnd(0, 2.7),
  heat: 0, wet: 0, act: { fly: 0, ground: 0, moth: 0 },
  ins: new Float32Array(ECO_NB), soil: new Float32Array(ECO_NB), vole: new Float32Array(ECO_NB), rich: new Float32Array(ECO_NB), thin: new Uint8Array(ECO_NB),
  swarms: [], worms: [], seenObj: new Set(), force: {}, flags: {},
  bee: { visits: 0, bush: 0, set: 0, since: 0 }, feeder: { prev: null, by: {} }, sunPrev: null, ripeMin: null, cropT: -999, mastState: {},
  log: { take: {}, ev: {} }, digest: {}, binBy: {}, fareBest: {}, lastKnow: new Map(), owlSeen: null,
  // ---- the clock of the trees: a slow mast rhythm (days) with a shorter swell (hours), the oak out of step with the walnut ----
  day() { return W.realTime ? Date.now() / 864e5 - new Date().getTimezoneOffset() / 1440 : W.day + W.dayT + this.d0; },
  mast(kind) { if (this.force[kind] != null) return this.force[kind]; const d = this.day(), ph = kind === 'acorn' ? 2.3 : 0;
    return clamp(0.52 + 0.32 * Math.sin(TAU * d / 2.7 + ph) + 0.1 * Math.sin(TAU * d * 24 / 9 + ph * 1.7), 0.08, 1); },
  // how fast things come, relative to the old fixed rates (divides the spawn intervals) and how many may lie about at once
  rate(kind) {
    if (!this.on) return 1;
    if (kind === 'walnut' || kind === 'acorn') { const m = this.mast(kind); return Math.max(0.05, (0.25 + 1.5 * m * m) * (1 + W.gust * 0.8) * 2.2 * seasonK(kind)); } // (they fall in autumn; out of season the cap holds them at none)
    if (kind === 'beetle') return (0.3 + 1.6 * this.act.ground * this.insMean()) * (0.1 + 0.9 * seasonK('insects'));
    if (kind === 'moth') return (0.2 + 2 * this.act.moth * this.insMean()) * (0.1 + 0.9 * seasonK('insects'));
    if (kind === 'sunseed') return Math.max(0.03, (W.night > 0.5 ? 0.12 : (0.3 + 1.1 * this.heat) * (1 - 0.6 * W.rain)) * seasonK('sunseed'));
    return 1;
  },
  cap(kind) {
    if (!this.on) return kind === 'walnut' ? 4 : kind === 'acorn' ? 5 : kind === 'beetle' ? (W.night < 0.5 ? 2 : 0) : 1;
    if (kind === 'walnut') { const f = seasonK('walnut'); return f < 0.1 ? 0 : Math.round((2 + 4 * this.mast('walnut')) * (0.5 + f)); } // (an autumn under the walnut is littered with them)
    if (kind === 'acorn') { const f = seasonK('acorn'); return f < 0.1 ? 0 : Math.round((2 + 5 * this.mast('acorn')) * (0.5 + f)); }
    if (kind === 'beetle') { const k = this.act.ground * this.insMean(), s = seasonK('insects'); return W.night < 0.5 ? Math.round((0.6 + 3.2 * k) * s) : Math.round(1.6 * k * this.wet * s); } // (by night, only out on the warm wet ground; none in winter)
    if (kind === 'moth') return Math.min(3, Math.round((0.4 + 2.8 * this.act.moth * this.insMean()) * seasonK('insects')));
    return 1;
  },
  insMean() { let s = 0; for (let i = 0; i < ECO_NB; i++) s += this.ins[i]; return s / ECO_NB; },
  // a place for a beetle to come up: where the insects are thickest
  placeX(kind) {
    if (!this.on) return null; const i = weightedPick([...Array(ECO_NB).keys()].filter(i => i * ECO_BIN > 250 && i * ECO_BIN < 5900), i => this.ins[i] ** 2); if (i == null) return null;
    for (let k = 0; k < 6; k++) { const x = (i + rnd(0.05, 0.95)) * ECO_BIN; if (!isWater(x) && standable(x, GROUND)) return x; } return null;
  },
  ev(name, n = 1) { this.log.ev[name] = (this.log.ev[name] || 0) + n; },
  // ---- an animal eats: who, what, where (kind: 'berry', 'seed', 'sunseed', 'feeder', 'walnut', 'acorn', 'kernel', 'beetle',
  // 'moth', 'gnat', 'midge', 'worm', 'grub', 'vole', ...; amt: units of it; by: a mind, a visitor, the squirrel's mind, or a name) ----
  take(kind, x, amt = 1, by = null) {
    if (!(isFinite(x) && amt > 0)) return; const who = ecoWho(by), L = this.log.take[kind] || (this.log.take[kind] = {}); L[who] = (L[who] || 0) + amt;
    const D = this.digest[kind] || (this.digest[kind] = {}); D[who] = (D[who] || 0) + amt;
    const i = ecoBin(x);
    if (/^(beetle|moth|grub|gnat|midge)$/.test(kind)) { const B = this.binBy[i] || (this.binBy[i] = {}); B[who] = (B[who] || 0) + amt; } /* (who has been taking the insects of this stretch) */
    if (kind === 'beetle' || kind === 'moth' || kind === 'grub') this.ins[i] = Math.max(0, this.ins[i] - 0.07 * amt);
    else if (kind === 'gnat' || kind === 'midge') this.ins[i] = Math.max(0, this.ins[i] - 0.025 * amt);
    else if (kind === 'worm') this.soil[i] = Math.max(0, this.soil[i] - 0.08 * amt);
    else if (kind === 'vole') this.vole[i] = Math.max(0, this.vole[i] - 0.18 * amt);
    if (by && typeof by === 'object' && (by.b || by.q)) { const k = who + kind, t = this.lastKnow.get(k) || -99; if (W.t - t > 15) { this.lastKnow.set(k, W.t); KNOW.note(by, 'food', x, groundAt(x) - 20, 0.5, 'self'); } }
  },
  // ---- what there is ----
  stock(kind, x, r = 400) {
    const near = (px) => x === undefined || Math.abs(px - x) < r; let n = 0;
    switch (kind) {
      case 'berry': for (const a of Bush.anchors) if (a.berry && a.berry.ripe >= 1 && !a.berry.held && near(a.x)) n++; for (const o of OBJS) if (o.type === 'berry' && !o.bush && hasFood(o) && near(o.x)) n++; return n;
      case 'flowers': for (const a of Bush.anchors) if (!a.berry && a.grow > 0.3 && near(a.x)) n++; return n;
      case 'feeder': return near(SCN.feeder.x) ? EAST.feeder.seeds : 0;
      case 'sunseed': for (const s of EAST.sun) if (near(s.x)) n += s.seeds; return n;
      case 'seed': for (const f of FLOWERS) if (f.seed && near(f.x)) n += f.seed; return n;
      case 'water': return near(SCN.bath.x) ? EAST.bath.level : 0;
      case 'mast': { const k = x > 2400 ? 'acorn' : 'walnut'; return this.mast(k) * seasonK(k); }
      case 'insects': case 'bug': return x === undefined ? this.insMean() * this.act.ground : this.ins[ecoBin(x)] * Math.max(this.act.ground, this.act.fly);
      case 'gnat': case 'swarm': { let k = 0; for (const s of this.swarms) if (near(s.x)) k = Math.max(k, s.k); return k; }
      case 'vole': return x === undefined ? this.vole.reduce((a, b) => a + b, 0) / ECO_NB : this.vole[ecoBin(x)];
      default: for (const o of OBJS) if (o.type === kind && !o.held && !o.cached && !o.removed && !o.inJar && near(o.x)) n++; return n;
    }
  },
  nearest(kind, x, maxD = 1e9) {
    let best = null, bd = maxD; const at = (px, py, amt, o) => { const d = Math.abs(px - x); if (d < bd) { bd = d; best = { kind, x: px, y: py, amt, o: o || null, d }; } };
    switch (kind) {
      case 'berry': for (const a of Bush.anchors) if (a.berry && a.berry.ripe >= 1 && !a.berry.held) at(a.x, a.y, 1, a.berry); for (const o of OBJS) if (o.type === 'berry' && !o.bush && hasFood(o)) at(o.x, o.y, 1, o); return best;
      case 'feeder': if (EAST.feeder.seeds > 1) at(SCN.feeder.x, SCN.feeder.tray, EAST.feeder.seeds); return best;
      case 'sunseed': for (const s of EAST.sun) if (s.seeds > 2) at(s.x, flowerHead(s)[1], s.seeds, s); return best;
      case 'seed': for (const f of FLOWERS) if (f.seed > 0.4) at(f.x, groundAt(f.x) - f.h, f.seed, f); return best;
      case 'gnat': case 'swarm': for (const s of this.swarms) if (s.k > 0.3) at(s.x, s.y, s.k, s); return best;
      case 'insects': case 'bug': for (let i = 0; i < ECO_NB; i++) { const v = this.ins[i] * this.act.ground; if (v > 0.35) at((i + 0.5) * ECO_BIN, groundAt((i + 0.5) * ECO_BIN), v); } return best;
      default: for (const o of OBJS) if (o.type === kind && !o.held && !o.cached && !o.removed && !o.inJar && !o.bush && !sunk(o)) at(o.x, o.y, 1, o); return best;
    }
  },
  // how good a place is for food now (0 bare .. about 1 rich), from everything edible round it
  richness(x) { const f = x / ECO_BIN - 0.5, i = clamp(Math.floor(f), 0, ECO_NB - 1), j = Math.min(ECO_NB - 1, i + 1), u = clamp(f - i); return lerp(this.rich[i], this.rich[j], u); },
  swarmNear(x, maxD = 900) { let b = null, bs = 0; for (const s of this.swarms) { const d = Math.abs(s.x - x); if (d > maxD || s.k < 0.15) continue; const v = s.k / (1 + d / 600); if (v > bs) { bs = v; b = s; } } return b; },
  // how well a visitor of this kind would fare here
  fare(kind, x) {
    if (kind === 'goldcap') { let s = 0, n = 0; for (const f of FLOWERS) if (Math.abs(f.x - x) < 450 && !isWater(f.x)) { s += f.seed || 0; n++; } let q = n ? s / n : 0; if (Math.abs(x - 5000) < 1300) q = Math.max(q, this.stock('sunseed') / (EAST.sun.length * 16) * 1.2, EAST.feeder.seeds / 30); return clamp(q); }
    if (kind === 'emberwren') return clamp(this.stock('berry', x, 500) / 8 + this.stock('worm', x, 500) * 0.2 + this.ins[ecoBin(x)] * this.act.ground * 0.8);
    if (kind === 'sootwing') { const s = this.swarmNear(x, 800); return clamp(this.ins[ecoBin(x)] * this.act.fly * 0.7 + (s ? s.k * 0.5 : 0)); }
    return 0.5;
  },
  snapshot() { const r = v => +v.toFixed(2); return { season: SEASON.name, heat: r(this.heat), wet: r(this.wet), mastW: r(this.mast('walnut')), mastA: r(this.mast('acorn')), ins: r(this.insMean()), act: [r(this.act.fly), r(this.act.ground), r(this.act.moth)],
    swarms: this.swarms.map(s => r(s.k)), flowers: this.stock('flowers'), waiting: Bush.anchors.filter(a => !a.berry && a.grow >= 0.55 && !(a.pol >= 1)).length, beeVisits: this.bee.visits,
    seed: r(FLOWERS.reduce((s, f) => s + (f.seed || 0), 0) / Math.max(1, FLOWERS.length)), vole: r(this.stock('vole')), rich: Array.from(this.rich, r) }; },
  emit(about, x, y, s, life, data, story) { SIG.emit('food', x, y, 'eco', { about, s, life, data }); this.ev('sig:' + about); if (story) chronicle('eco: ' + story); },
};
// ---- the berry bush (hooks called from bushUpdate in 08_objects.js) ----
// an empty spray: a bud opens into a flower, which waits for a bee; once set, the fruit swells into a green berry
function ecoFruitSet(an, dt) {
  if (an.pol === undefined) an.pol = chance(0.6) ? 1 : 0; // (the first crop was set before the page opened)
  if (!ECO.on || ECO.force.pollen === 1) an.pol = 1;
  const bl = ECO.on ? seasonK('bloom') : 1; // (buds only open, and fruit only sets, in the flowering months)
  if (an.grow < 0.55) return !ECO.on ? 1 : (W.night > 0.5 ? 0.2 : 0.5) * bl; // a bud takes a few minutes to open
  if (an.pol >= 1) return 1.15 * Math.max(bl, 0.35); // (fruit already set goes on swelling)
  if (ECO.force.pollen !== 0) an.pol += dt / 5000 * (W.night < 0.5 ? 1 : 0.2); // the wind and stray flies set a few on their own, very slowly
  return 0; // (open, waiting)
}
// a ripe berry left on the bush long enough drops into the grass
function ecoRipe(an, dt) {
  an.ripeT = (an.ripeT || 0) + dt; if (!ECO.on || an.ripeT < 360 || !chance(dt / 240 * (1 - 0.85 * Math.max(SEASON.at('autumn'), SEASON.at('winter'))))) return; // (in autumn and winter ripe berries hang on, for whoever comes)
  const o = an.berry; if (!o || o.held) return; o.bush = null; an.berry = null; an.ripeT = 0; o.vx = rnd(-30, 30); o.vy = rnd(-40, -10); o.age = 0; o.rest = false; ECO.ev('berryfall'); const D = ECO.digest.fallen || (ECO.digest.fallen = {}); D['overripe berry'] = (D['overripe berry'] || 0) + 1;
}
// ---- the jays: hawking gnats from a swarm, on a warm still evening (or after rain) ----
BEH({ name: 'hawk', lock: 5, score: m => {
  if (!ECO.on || W.night > 0.55 || W.rain > 0.25 || m.e.fear > 0.35 || m.d.hunger < 0.08 || m.b.held) return null;
  const s = ECO.swarmNear(m.b.x, 1100); if (!s || s.k < 0.45) return null;
  return { s: (m.d.hunger * 0.6 + 0.12) * Math.min(1.3, s.k) * (1 - m.e.fear) * nearFactor(m, s.x) * (m.history.slice(-3).includes('hawk') ? 0.4 : 1), arg: s };
}, run: function* (m, s) {
  const b = m.b, p = m.pickSpot('rest', p => -Math.abs(p.x - s.x) * 1.2 - Math.abs((p.surf.top(p.x) || 0) - s.y) * 0.3 + rnd(0, 80));
  if (p && Math.abs(p.x - s.x) < 450) yield* m.goTo(p.x, p.surf);
  let got = 0;
  for (let i = 0, n = rndi(2, 5); i < n; i++) {
    if (s.k < 0.25 || m.e.fear > 0.4) break; m.lockGaze({ x: s.x, y: s.y }, 1, 2); yield* m.wait(rnd(0.5, 1.4));
    const tx = s.x + rnd(-16, 16), ty = s.y + rnd(-10, 10); let snap = false;
    yield* m.hoverAt(tx, ty, 0.5, t => { if (!snap && t > 0.2) { snap = true; if (b.sp && b.sp.beak) b.sp.beak.kick(4); Snd.click(tx, ty, 3200, 4, 0.02, 0.12); } return false; });
    if (chance(0.3 + 0.45 * Math.min(1, s.k))) { got++; ECO.take(s.pond ? 'midge' : 'gnat', tx, 1, m); m.d.hunger = clamp(m.d.hunger - 0.03); m.e.joy = clamp(m.e.joy + 0.03); }
    if (p && Math.abs(p.x - s.x) < 450) yield* m.goTo(p.x, p.surf);
  }
  chronicle('eco: ' + ecoWho(m) + ' hawks ' + (s.pond ? 'midges over the pond' : 'gnats') + ' at x=' + Math.round(s.x) + ': ' + got + ' caught (swarm ' + s.k.toFixed(2) + ')');
} });
// what the jays already do is weighed against what there is: forage where the bugs are up, and a laden bush draws more
{ const F = BEHAVIORS.find(B => B.name === 'forage'); if (F) { const S0 = F.score; F.score = m => { const r = S0(m); if (r && ECO.on) r.s *= 0.55 + 0.7 * clamp(ECO.stock('bug', m.b.x)); return r; }; } }
{ const B = BEHAVIORS.find(B => B.name === 'acorns'); if (B) { const S0 = B.score; B.score = m => { const r = S0(m); if (r && ECO.on) r.s *= 0.5 + ECO.mast('acorn') * Math.max(seasonK('acorn'), 0.3); return r; }; } } // (a good acorn spell draws them to the oak, in the acorn months)
{ const B = BEHAVIORS.find(B => B.name === 'berries'); if (B) { const S0 = B.score; B.score = m => { const r = S0(m); if (r && ECO.on) r.s *= 0.7 + 0.06 * Math.min(10, ECO.stock('berry')); return r; }; } }
// what they eat is recorded (wrapping the eating itself, so every task that ends in a meal counts)
{ const E0 = Mind.prototype.eatHeld; Mind.prototype.eatHeld = function* () { const o = this.b.held, x = this.b.x; const r = yield* E0.call(this); if (r && o) ECO.take(o.type, x, 1, this); return r; }; }
{ const E0 = SqMind.prototype.eatHeld; SqMind.prototype.eatHeld = function* () { const o = this.q.held, x = this.q.x; const r = yield* E0.call(this); if (r && o) ECO.take(o.type, x, 1, this); return r; }; }
// (the squirrel leaves the worms to the birds)
{ const B = SQB.find(B => B.name === 'eat'); if (B) { const S0 = B.score; B.score = m => { const r = S0(m); return r && r.arg && r.arg.type === 'worm' ? null : r; }; } }
// ---- the visitors ----
// ground food a visitor ate (runFood), and the flycatcher's catches on its sallies
{ const F0 = Visitor.prototype.runFood; Visitor.prototype.runFood = function* (o) { const r = yield* F0.call(this, o); if (o && o.removed && !o.held) ECO.take(o.type, o.x, 1, this); return r; }; }
{ const S0 = Visitor.prototype.runSally; Visitor.prototype.runSally = function* () { const g = S0.call(this); let r, bill = 1; while (!(r = g.next()).done) { if (this.bill >= 0.99 && bill < 0.99 && this.mode === 'fly') ECO.take('gnat', this.x, 1, this); bill = this.bill; yield r.value; } return r.value; }; }
{ const F0 = Visitor.prototype.foodNear; Visitor.prototype.foodNear = function () { const o = F0.call(this); return o && o.type === 'worm' && this.kind !== 'emberwren' ? null : o; }; } // (a finch leaves the worms to the wren)
// a flycatcher at a swarm: out from a perch beside it, a twist and a snap, and back
Visitor.prototype.runSwarm = function* (s) {
  const p = this.pickSpot(s.x, q => Math.abs(q[0] - s.x) < 320 && q[1] < groundAt(q[0]) - 10); if (p) yield* this.flyTo(p); const home = this.perch && { ...this.perch };
  for (const e = this.t + rnd(10, 24); this.t < e;) { yield* this.look(rnd(0.6, 1.8)); if (s.k < 0.2 || this.fear > 0.4) break;
    const ix = s.x + rnd(-20, 20), iy = s.y + rnd(-12, 12); yield* this.flyPoint(ix, iy); this.F = -this.F; this.bill = 1; Snd.click(this.x, this.y, 3000, 6, 0.01, 0.12);
    if (chance(0.4 + 0.4 * Math.min(1, s.k))) ECO.take(s.pond ? 'midge' : 'gnat', ix, 1, this);
    if (home) yield* this.flyTo(home); else break; }
};
{ const D0 = Visitor.prototype.decide; Visitor.prototype.decide = function () {
  if (ECO.on && this.mode !== 'fly' && !this.leaving && !(this.stay < 0 || W.dayT > 0.73 || W.rain > 0.55 || this.fear > 0.9)) {
    const sp = this.kind;
    if (sp === 'sootwing') { const s = ECO.swarmNear(this.x, this.S.range); if (s && s.k > 0.4 && chance(0.35 * Math.min(1.5, s.k))) return this.start('swarm', this.runSwarm(s)); }
    // how the patch is holding out: a party lingers where food is plentiful, and moves on sooner from one it has stripped
    if (this.t - (this.ecoT || -99) > 20) { this.ecoT = this.t; const q = ECO.fare(sp, this.x);
      if (q < 0.18) { this.stay -= 30; if (!this.ecoPoor) { this.ecoPoor = true; ECO.ev('poor:' + sp); chronicle('eco: ' + sp + ' finds little at x=' + Math.round(this.x) + ' (fare ' + q.toFixed(2) + ') and will move on sooner'); } }
      else if (q > 0.55 && (this.ecoBonus || 0) < 45) { this.stay += 15; this.ecoBonus = (this.ecoBonus || 0) + 15; ECO.ev('rich:' + sp); } }
  }
  return D0.call(this);
}; }
// parties arrive for the food there is: seed brings finches, berries and worms the wrens, insects the flycatcher; a party
// that heard of food (a 'food' signal) heads for it, and a rich meadow draws them more often
{ const A0 = Visits.arrive, KS = { goldcap: ['seeds', 'feeder', 'sunflower'], emberwren: ['berries', 'worms'], sootwing: ['gnats', 'midges'] };
  Visits.arrive = function (kind) {
    if (ECO.on && chance(0.7)) kind = weightedPick(Object.keys(VSPEC), k => VSPEC[k].weight * (VISITORS.some(v => v.kind === k) ? 0.3 : 1) * (0.35 + ECO.fareAll(k))) || kind;
    const n0 = VISITORS.length; A0.call(this, kind); const v = VISITORS[n0]; if (!ECO.on || !v || !v.group) return;
    const sig = SIG.list.filter(g => g.kind === 'food' && W.t - g.t < 60 && KS[kind] && KS[kind].includes(g.about)).pop(); if (!sig) return;
    const L = visitorSpots(v.S.perches).filter(p => { const q = v.perchPos(p); return q && Math.abs(q[0] - sig.x) < 350 && !isWater(q[0]) && vSafe(q[0], q[1]); }); if (!L.length) return;
    v.group.dest = pick(L); ECO.ev('drawn:' + kind); chronicle('eco: a party of ' + kind + 's comes in for the ' + sig.about + ' at x=' + Math.round(sig.x));
  };
  ECO.fareAll = k => ECO.fareBest[k] || 0; /* (the best any stretch offers this kind: worked out each second in richUpdate) */
  const U0 = Visits.update; Visits.update = function (dt) { if (ECO.on) this.next -= dt * vActivity() * (1 - W.rain) * clamp(ECO.fareAll('goldcap') * 0.25 + ECO.fareAll('emberwren') * 0.25 + ECO.fareAll('sootwing') * 0.25 - 0.3, -0.3, 0.3); return U0.call(this, dt); }; }
// ---- the fish rise to the midges ----
{ const L0 = fishLeap; fishLeap = function (x, s) { const m = ECO.swarms.find(q => q.pond);
  if (ECO.on && m && m.k > 0.3 && chance(0.4 + 0.3 * Math.min(1, m.k))) x = clamp(m.x + rnd(-60, 60), W.wx0 + 40, W.wx1 - 90);
  const r = L0(x, s); if (m && Math.abs(x - m.x) < 90 && m.k > 0.2) ECO.take('midge', x, 0.5, 'fish'); return r; }; }
// ---- drawing: the bush's flowers, and the worms ----
{ const D0 = drawObj; drawObj = function (ctx, o) { if (o.type === 'worm') return drawWorm(ctx, o); return D0(ctx, o); }; }
function drawWorm(ctx, o) { // a pink paper worm, a tapering strip that arches and flattens as it crawls, with a paler band near its head; it sinks back into the soil as the ground dries
  const s = 1 - (o.sink || 0); if (s < 0.05) return; ctx.save(); ctx.translate(o.x, o.y + o.r * 0.3 + (1 - s) * 4); if ((o.dir || 1) < 0) ctx.scale(-1, 1);
  const L = 14 * s, ph = W.t * 2.6 + (o.ph || 0), held = !!o.held, A = held ? 0 : (1.6 + 1.6 * Math.sin(ph)) * s, pts = [], ws = [];
  for (let k = 0; k <= 8; k++) { const u = k / 8; pts.push([-L / 2 + u * L * (1 - 0.12 * Math.sin(ph) * !held), held ? Math.sin(u * PI * 2 + ph * 3) * 2.2 : -A * Math.sin(u * PI)]); ws.push((3.3 - 1.2 * Math.abs(u - 0.6)) * (0.6 + 0.4 * s)); }
  const P = new Path2D(); ribbon(P, pts, ws, true); pfill(ctx, P, '#e8949c', 0.4);
  const q = pts[6]; ctx.fillStyle = '#f6c3bb'; ctx.beginPath(); ctx.ellipse(q[0], q[1], 1.5, 1.45, 0, 0, TAU); ctx.fill();
  ctx.restore();
}
function drawBushFlowers(ctx) {
  if (!onScreen(SCN.bush.x, SCN.bush.y - 70, 170)) return; const F = new Path2D(), C = new Path2D(), S = new Path2D(); let n = 0;
  for (const a of Bush.anchors) { if (a.berry || a.grow < 0.3) continue; const x = a.x + Math.sin(W.t * 1.6 + a.x) * windAt(a.x) * 1.5, y = a.y;
    if (a.pol >= 1 && a.grow > 0.56) { const r = 1.4 + 1.2 * clamp((a.grow - 0.55) / 0.45); S.moveTo(x + r, y); S.arc(x, y, r, 0, TAU); continue; } // set: the petals gone, a little green bead swelling
    const r = a.grow < 0.45 ? 1.6 : 3; n++; for (let k = 0; k < 5; k++) { const t = k / 5 * TAU + a.x; F.moveTo(x + Math.cos(t) * r * 0.55 + r * 0.5, y + Math.sin(t) * r * 0.55); F.arc(x + Math.cos(t) * r * 0.55, y + Math.sin(t) * r * 0.55, r * 0.5, 0, TAU); }
    if (r > 2) { C.moveTo(x + 0.9, y); C.arc(x, y, 0.9, 0, TAU); } }
  if (n) { pfill(ctx, F, '#fbeef0', 0.3); ctx.fillStyle = '#f2c26a'; ctx.fill(C); }
  ctx.fillStyle = '#9fbe56'; ctx.fill(S);
}
{ const D0 = drawEast; drawEast = function (ctx) { D0(ctx); if (ECO.on) drawBushFlowers(ctx); }; }
// ---- the living stocks ----
ECO.init = function () {
  this.inited = true; for (let i = 0; i < ECO_NB; i++) { const x = (i + 0.5) * ECO_BIN; this.ins[i] = ecoHabS(x) * rnd(0.75, 0.95); this.soil[i] = rnd(0.7, 1); this.vole[i] = x > W.wx0 - 100 && x < W.wx1 + 100 ? 0.2 : rnd(0.6, 0.9); }
  for (const f of FLOWERS) { f.seed = rnd(0.3, 0.9); f.pol = 0.5; }
  // the gnat swarms: the old four, two more out east, and the midges over the pond; each may grow to 26 specks
  const G = Ambient.gnats, mk = (x, y, pond) => { const g = { x, y, ph: rnd(TAU), pts: [] }; G.push(g); return [g, pond]; };
  const L = G.map(g => [g, false]); L.push(mk(4620, groundAt(4620) - rnd(45, 70), false), mk(5330, groundAt(5330) - rnd(45, 70), false), mk(lerp(W.wx0, W.wx1, 0.45), W.waterY - 30, true));
  for (const [g, pond] of L) { const all = g.pts.slice(); while (all.length < 26) all.push([rnd(TAU), rnd(3, 14), rnd(2, 5), rnd(TAU)]); this.swarms.push({ g, all, x: g.x, y: g.y, pond, site: pond ? 1 : rnd(0.75, 1.15), hr: rnd(-0.03, 0.03), k: 0, n: -1, on: false, tally: {} }); }
  if (window.__az && !window.__az.ECO) window.__az.ECO = ECO;
};
ECO.update = function (dt) {
  if (!this.inited) this.init(); this.t += dt;
  // the worms crawl a little, and sink back into the soil when the ground dries
  for (let i = this.worms.length - 1; i >= 0; i--) { const o = this.worms[i]; if (o.removed || o.held || o.cached) { if (o.removed || o.cached) this.worms.splice(i, 1); continue; }
    if (o.rest && !o.sink) { o.x += (o.dir || 1) * 1.6 * dt; if (isWater(o.x + (o.dir || 1) * 6) || chance(dt * 0.1)) o.dir = -(o.dir || 1); }
    if (o.sink || (this.wet < 0.16 && o.age > 40) || o.age > o.life) { o.sink = (o.sink || 0) + dt / 3; if (o.sink >= 1) { removeObj(o); this.worms.splice(i, 1); this.ev('worm:back'); } } }
  this.acc += dt; if (this.acc < 0.5) return; const h = this.acc; this.acc = 0; this.slow(h);
};
ECO.slow = function (dt) {
  const d = W.dayT, on = this.on;
  // warmth lags the sun (cold at dawn, still warm in the evening); rain cools; the ground stays wet a while after it
  this.heat = clamp(Math.sin(PI * clamp((d - 0.26) / 0.6))) * (1 - 0.4 * W.rain) * (0.3 + 0.7 * seasonK('warm')); // (a winter noon is barely warm)
  this.wet = W.rain > 0.15 ? damp(this.wet, 1, 1 / 60, dt) : damp(this.wet, 0, 1 / 500, dt);
  const calm = 1 - smoothstep(0.35, 0.8, W.wind);
  this.act.fly = smoothstep(0.12, 0.6, this.heat) * (1 - 0.9 * W.rain) * calm;
  this.act.ground = (0.25 + 0.75 * this.heat) * (1 - 0.8 * W.rain) * (0.7 + 0.9 * this.wet * (1 - W.rain)) * (W.night > 0.5 ? 0.5 : 1);
  this.act.moth = (smoothstep(0.62, 0.76, d) * smoothstep(0.97, 0.9, d) + 0.9 * W.night) * (0.45 + 0.8 * this.heat) * (1 - W.rain) * (0.5 + 0.5 * calm);
  if (this.force.insects != null) { this.act.fly *= this.force.insects; this.act.ground *= this.force.insects; this.act.moth *= this.force.insects; }
  // populations grow back slowly toward what each stretch can carry (more after rain), the voles and worms slower still
  for (let i = 0; i < ECO_NB; i++) { const x = (i + 0.5) * ECO_BIN, hab = ecoHabS(x), cap = hab * (0.85 + 0.3 * this.wet);
    this.ins[i] += (cap - this.ins[i]) * dt / 900; this.soil[i] += (1 - this.soil[i]) * dt / 1800; this.vole[i] += ((x > W.wx0 - 100 && x < W.wx1 + 100 ? 0.2 : 0.9) - this.vole[i]) * dt / 1500;
    if (!this.thin[i] && this.ins[i] < 0.45 * hab && hab > 0.3) { this.thin[i] = 1; this.ev('thinned'); const L = Object.entries(this.binBy[i] || {}).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([w, n]) => w + ' ' + Math.round(n * 10) / 10).join(', '); chronicle('eco: insects thinned near x=' + Math.round(x) + ' (' + this.ins[i].toFixed(2) + ')' + (L ? ' by ' + L : '') + '; they will come back slowly'); }
    else if (this.thin[i] && this.ins[i] > 0.75 * hab) { this.thin[i] = 0; this.binBy[i] = {}; this.ev('recovered'); chronicle('eco: insects back near x=' + Math.round(x)); } }
  if (on) { this.swarmUpdate(dt, calm); this.wormsUp(dt); this.beetlesSlow(); }
  for (const o of OBJS) if (o.type === 'worm' && !o.held && !o.cached && !o.removed && !this.worms.includes(o)) { if (!(o.life > 0)) o.life = rnd(90, 260); o.sink = o.sink || 0; o.dir = o.dir || 1; this.worms.push(o); } /* (a worm back from a save, or dug up from a cache, crawls and sinks like the rest) */
  this.watchBees(); this.watchBush(); this.watchSeeds(dt); this.watchEast(); this.watchObjs(); this.watchOwl(); this.watchMast();
  if (on) { const ps = this.swarms.find(s => s.pond); if (ps && ps.k > 0.2 && W.rain < 0.7) FISH.next -= dt * 0.9 * Math.min(1.2, ps.k); } // the fish rise more often under the midges
  this.richAcc += dt; if (this.richAcc >= 1) { this.richAcc = 0; this.richUpdate(); }
  this.digestT -= dt; if (this.digestT < 0) { this.digestT = 180; this.tellDigest(); }
};
ECO.tellDigest = function () { const parts = []; for (const [k, D] of Object.entries(this.digest)) { const L = Object.entries(D).sort((a, b) => b[1] - a[1]); const tot = L.reduce((s, [, n]) => s + n, 0); if (tot >= 1) parts.push(k + ' ' + Math.round(tot) + ' (' + L.slice(0, 3).map(([w, n]) => w + ' ' + Math.round(n * 10) / 10).join(', ') + ')'); }
  if (parts.length) chronicle('eco: eaten ' + ecoHHMM() + ' last 3 min: ' + parts.join('; ')); this.digest = {}; };
// swarms: their strength from the insects there, the warmth, the stillness, the hour (thickest on a warm still evening) and the wet
ECO.swarmUpdate = function (dt, calm) {
  const d = W.dayT, rise = [], fall = [];
  for (const s of this.swarms) { const i = ecoBin(s.x), eve = Math.exp(-(((d - 0.74 - s.hr) / 0.065) ** 2)); /* (each its own hour, and its own shelter from the breeze) */
    const k = clamp(this.ins[i] * this.act.fly * s.site * (0.3 + 1.2 * eve + 0.5 * this.wet * (1 - W.rain)) * (s.pond ? 1.15 : 1), 0, 1.6); s.k = damp(s.k, k, 1 / 40, dt);
    const n = Math.round(26 * clamp(s.k / 1.3)); if (n !== s.n) { s.n = n; s.g.pts = s.all.slice(0, n); }
    if (!s.on && s.k > 0.8) { s.on = true; s.t0 = W.t; s.tally = {}; this.ev('swarm'); this.emit(s.pond ? 'midges' : 'gnats', s.x, s.y, Math.min(1, s.k), 40, s); rise.push(s); }
    else if (s.on && s.k < 0.4) { s.on = false; fall.push(s); } }
  // told together: the swarms of one evening come up (and go) within a few minutes of each other
  if (rise.length) chronicle('eco: ' + rise.map(s => (s.pond ? 'midges over the pond' : 'gnats') + ' at x=' + Math.round(s.x)).join(', ') + ' (' + ecoHHMM() + ', warmth ' + this.heat.toFixed(2) + ', calm ' + calm.toFixed(2) + (this.wet > 0.3 ? ', after rain' : '') + ')');
  for (const s of fall) { const L = Object.entries(s.tally).map(([w, n]) => w + ' ' + Math.round(n * 10) / 10).join(', '); if (L || s.pond) chronicle('eco: the swarm at x=' + Math.round(s.x) + ' thins out after ' + Math.round((W.t - s.t0) / 60) + ' min' + (L ? '; caught there: ' + L : '')); }
};
{ const T0 = ECO.take; ECO.take = function (kind, x, amt = 1, by = null) { if (kind === 'gnat' || kind === 'midge') { const s = this.swarmNear(x, 160); if (s && s.on) { const w = ecoWho(by); s.tally[w] = (s.tally[w] || 0) + amt; } } return T0.call(this, kind, x, amt, by); }; }
// worms come up in the rain and on the wet grass after it
ECO.wormsUp = function (dt) {
  if (this.wet < 0.3 || !chance(dt * 0.12 * this.wet * (1 - seasonK('cold')))) return; /* (none from frozen ground) */ if (this.worms.length >= Math.round(1 + 5 * this.wet) || OBJS.length > 118) return;
  for (let k = 0; k < 5; k++) { const x = meadowX(), i = ecoBin(x); if (isWater(x) || !standable(x, GROUND) || !chance(this.soil[i])) continue;
    const o = spawn('worm', x, groundAt(x) - 3); o.dir = chance(0.5) ? 1 : -1; o.life = rnd(90, 260); o.sink = 0; this.worms.push(o); this.ev('worm:up');
    if (!this.flags.worms) { this.flags.worms = true; this.emit('worms', x, groundAt(x), 0.7, 40, o, 'rain on the meadow: worms come up at x=' + Math.round(x) + ' (wet ' + this.wet.toFixed(2) + ')'); }
    return; }
};
// a cold beetle barely moves
ECO.beetlesSlow = function () { const cold = this.heat < 0.25 && W.night < 0.5; for (const o of OBJS) if (o.type === 'beetle' && o.walk) o.walk = Math.min(o.walk, cold ? 3 : 30); if (this.wet < 0.1) this.flags.worms = false; };
// the bees: each new sip is a visit; near the bush it carries pollen to a waiting flower, out in the meadow to that flower
ECO.watchBees = function () {
  if (typeof BEES === 'undefined') return; const B = SCN.bush.x;
  for (const b of BEES) { if (b.st !== 'sip' || !b.fl || b.ecoFl === b.fl) { if (b.st !== 'sip') b.ecoFl = null; continue; } b.ecoFl = b.fl; this.bee.visits++;
    const x = b.fl.f ? b.fl.f.x : b.fl.x; if (b.fl.f) b.fl.f.pol = Math.min(2, (b.fl.f.pol || 0) + 0.3);
    const dx = Math.abs(x - B); if (dx < 420 && this.force.pollen !== 0) { this.bee.bush++; const L = Bush.anchors.filter(a => !a.berry && a.grow >= 0.45 && !(a.pol >= 1)); if (L.length) { const a = pick(L); a.pol = (a.pol || 0) + (dx < 200 ? 0.5 : 0.34); if (a.pol >= 1) this.bee.set++; } } }
  for (const f of Ambient.butt) if (f.st === 'rest' && f.flower && f.ecoFl !== f.flower) { f.ecoFl = f.flower; f.flower.pol = Math.min(2, (f.flower.pol || 0) + 0.12); } // butterflies carry a little too
};
// the bush: berries taken (credited to whoever is by it, unless a jay or the squirrel ate it, which counts itself), a fresh crop
ECO.watchBush = function () {
  let ripe = 0;
  for (const a of Bush.anchors) { const o = a.berry;
    if (o) { a.pol = 0; if (o.ripe < 1) a.ripeT = 0; else ripe++; }
    if (a.ecoB && a.ecoB !== o) { const g = a.ecoB; if (g.removed && !g.held) { const v = VISITORS.find(v => dist(v.x, v.y, g.x, g.y) < 40); ECO.take('berry', g.x, 1, v || 'someone'); } }
    a.ecoB = o && o.ripe >= 1 ? o : null; }
  this.ripeMin = Math.min(this.ripeMin ?? ripe, ripe); /* (a fresh crop: eight or more newly ripe since the bush was last at its barest) */
  if (ripe - this.ripeMin >= 8 && W.t > 20 && W.t - this.cropT > 240) { this.cropT = W.t; this.ripeMin = ripe; this.ev('crop'); this.emit('berries', SCN.bush.x, SCN.bush.y - 80, Math.min(1, ripe / 10), 60, null,
    'a fresh berry crop: ' + ripe + ' ripe on the bush (since ' + (this.bee.since ? 't=' + Math.round(this.bee.since) + 's' : 'the start') + ': ' + this.bee.bush + ' bee visits round it, ' + this.bee.set + ' flowers set)'); this.bee.bush = 0; this.bee.set = 0; this.bee.since = W.t; }
};
// meadow seed heads: ripen in warm dry weather (faster where pollinated); stripped by the finches perched on them
ECO.watchSeeds = function (dt) {
  const grow = (W.night > 0.5 ? 0.05 : 0.3 + 0.7 * this.heat) * (1 - 0.7 * W.rain) * dt / 500 * seasonK('seed'), wane = dt / 6000 * SEASON.at('winter'); // (in winter the last seed is shed and blown away)
  for (const f of FLOWERS) { if (f.seed === undefined) continue; f.pol = Math.max(0.15, f.pol - dt / 1500); f.seed = clamp(f.seed + grow * (0.3 + 0.7 * Math.min(1, f.pol)) - wane); }
  for (const v of VISITORS) { const f = v.perch && v.perch.flower; if (!f || f.seed === undefined || v.taskName !== 'seeds') continue; const t = Math.min(f.seed, 0.012 * dt / 0.5); if (t > 0) { f.seed -= t; this.take('seed', f.x, t, v); } }
};
// the east: feeder and sunflower seed (eaten in the tasks of 15h; here it is only seen going, and credited to who is there)
ECO.eater = function (x, y, r) { let best = null, bd = r;
  for (const f of FLOCK) { if (!f.m) continue; const d = dist(f.b.hx || f.b.x, f.b.hy || f.b.y, x, y); if (d < bd) { bd = d; best = f.m; } }
  if (SQ && SQ.visible !== false) { const d = dist(SQ.x, SQ.y - 10, x, y); if (d < bd) { bd = d; best = sqMind; } }
  for (const v of VISITORS) { const d = dist(v.x, v.y, x, y); if (d < bd) { bd = d; best = v; } } return best; };
ECO.watchEast = function () {
  const F = EAST.feeder, fx = SCN.feeder.x, fy = SCN.feeder.tray;
  if (this.feeder.prev != null) { const dS = this.feeder.prev - F.seeds;
    if (dS > 0) { const by = this.eater(fx, fy, 90); this.take('feeder', fx, dS, by || 'someone'); const w = ecoWho(by); this.feeder.by[w] = (this.feeder.by[w] || 0) + dS;
      if (F.seeds <= 0) { this.ev('feeder:empty'); chronicle('eco: the feeder is empty at ' + ecoHHMM() + ' (eaten since it was filled: ' + Object.entries(this.feeder.by).sort((a, b) => b[1] - a[1]).map(([w, n]) => w + ' ' + n).join(', ') + ')'); } }
    else if (dS < -4) { this.feeder.by = {}; this.ev('feeder:fill'); this.emit('feeder', fx, fy, 0.9, 90, null, 'the feeder is filled at ' + ecoHHMM() + ' (' + F.seeds + ' seeds)'); } }
  this.feeder.prev = F.seeds;
  if (!this.sunPrev) this.sunPrev = EAST.sun.map(s => s.seeds);
  EAST.sun.forEach((s, i) => { const dS = this.sunPrev[i] - s.seeds; if (dS > 0) { const [hx, hy] = flowerHead(s); const by = VISITORS.find(v => v.perch && v.perch.flower === s) || this.eater(hx, hy, 70) || (SQ && Math.abs(SQ.x - s.x) < 60 ? sqMind : null); this.take('sunseed', s.x, dS, by || 'someone'); } this.sunPrev[i] = s.seeds; });
};
// new things in the world: a walnut or acorn coming down is a signal (food here); the drops are counted in the digest
ECO.watchObjs = function () {
  const seen = this.seenObj, now = new Set();
  for (const o of OBJS) { if (o.type !== 'walnut' && o.type !== 'acorn') continue; now.add(o.id); if (seen.has(o.id)) continue;
    if (!o.held && !o.cached && o.age < 3 && this.inited && W.t > 2) { this.ev('drop:' + o.type); const m = this.mast(o.type);
      const D = this.digest['drop:' + o.type] || (this.digest['drop:' + o.type] = {}), w = m > 0.7 ? 'good spell' : m < 0.3 ? 'poor spell' : 'fair spell'; D[w] = (D[w] || 0) + 1; /* (told in the digest) */
      this.emit(o.type, o.x, Math.min(groundAt(o.x), o.y + 200), 0.5 + 0.3 * m, 25, o); } }
  this.seenObj = now;
};
// the owl's catches (read from its own log): a vole in the grass, or a beetle or moth
ECO.watchOwl = function () {
  if (typeof OWL === 'undefined' || !OWL.log.length) return; const L = OWL.log; let i = this.owlSeen == null ? L.length : L.lastIndexOf(this.owlSeen) + 1; if (this.owlSeen != null && i === 0) i = Math.max(0, L.length - 3);
  for (; i < L.length; i++) { const s = L[i]; if (!/catches/.test(s)) continue; const kind = /beetle/.test(s) ? 'beetle' : /moth/.test(s) ? 'moth' : 'vole'; this.take(kind, OWL.x, 1, 'owl');
    if (kind === 'vole') chronicle('eco: the owl takes a vole at x=' + Math.round(OWL.x) + ' (voles there now ' + this.vole[ecoBin(OWL.x)].toFixed(2) + ')'); }
  this.owlSeen = L[L.length - 1];
};
ECO.watchMast = function () {
  for (const k of ['walnut', 'acorn']) { const m = this.mast(k), p = this.mastState[k], st = m > 0.7 ? 'good' : m < 0.3 ? 'poor' : (p === 'good' && m > 0.56) || (p === 'poor' && m < 0.44) ? p : 'fair'; /* (with a margin, so a spell does not flicker at its edge) */
    if (p && p !== st && seasonK(k) > 0.3) { this.ev('mast:' + k + ':' + st); chronicle('eco: the ' + (k === 'walnut' ? 'walnut' : 'oak') + "'s crop turns " + st + ' (mast ' + m.toFixed(2) + '; the ' + (k === 'walnut' ? 'oak' : 'walnut') + ' is ' + this.mastState[k === 'walnut' ? 'acorn' : 'walnut'] + ')'); }
    this.mastState[k] = st; }
};
// how rich each stretch is, for minds that ask
ECO.richUpdate = function () {
  const R = new Float32Array(ECO_NB), add = (x, v) => { R[ecoBin(x)] += v; };
  for (const a of Bush.anchors) if (a.berry && a.berry.ripe >= 1) add(a.x, 0.08);
  add(SCN.feeder.x, EAST.feeder.seeds / 30 * 0.8); for (const s of EAST.sun) add(s.x, s.seeds / 16 * 0.25);
  for (const f of FLOWERS) if (f.seed) add(f.x, f.seed * 0.04);
  for (const o of OBJS) { if (o.held || o.cached || o.inJar || o.removed || o.bush) continue; if (o.type === 'walnut' || o.type === 'acorn' || o.type === 'kernel') add(o.x, 0.25); else if (o.def.edible) add(o.x, 0.15); }
  for (const s of this.swarms) add(s.x, s.k * 0.3);
  for (let i = 0; i < ECO_NB; i++) this.rich[i] = clamp(R[i] + this.ins[i] * Math.max(this.act.ground, this.act.fly) * 0.3, 0, 1.5);
  for (const k of Object.keys(VSPEC)) { let b = 0; for (let x = 400; x < 5800; x += 600) b = Math.max(b, this.fare(k, x)); this.fareBest[k] = b; }
};
{ const U0 = worldMindUpdate; worldMindUpdate = function (dt) { U0(dt); ECO.update(dt); }; } /* (run each step, with the shared layer) */
