// ---------- the year in the animals' lives: what the season does to food, drives and habits ----------
// Nothing here is a seasonal routine. The season (SEASON, 04b) only moves the things the animals already respond to:
//  - the food: how warm it is (so how many insects fly, how busy the bees are), what is flowering, ripening or falling
//    (blossom in spring, berries and seed heads from late summer, walnuts and acorns in autumn, little but the feeder and
//    the caches in late winter), and whether the pond is open (Water.ice, set by the weather, 07d);
//  - the drives: the urge to hoard that rises through the autumn, the breeding urge from late winter to midsummer, the
//    cold that makes them hungrier, fluffs their feathers and sends them to roost and den early;
//  - who comes: a winter flock of goldcaps, the sootwing only from spring to early autumn, fewer parties in deep winter
//    and more on the spring passage; the owl more often, longer and louder in winter, its courting season.
// The minds then do as they always do with what there is, so the year shows in what they choose: the autumn caching
// rush, the winter feeder and cache retrieval, nest building only in the breeding season, bees home all winter, no fish
// leaping under ice, the most leaping on summer evenings. The journal notes the year's turning points once each season.
//   seasonK(kind)   a seasonal factor (see SLIFE.calc); cheap (cached until the season moves)
//   pondIce()       how frozen the pond is (0..1), read defensively from the weather
//   SLIFE.tally     counts of what the animals did (for the ?chronicle tallies and tests)
const pondIce = () => (typeof Water !== 'undefined' && Water.ice) || 0;
// 1 inside [a, b] of the year (positions as SEASON.p, wrapping at 4), easing to 0 over e beyond each end
function seasonBand(p, a, b, e) {
  const d = (x, y) => { const v = Math.abs(x - y) % 4; return Math.min(v, 4 - v); };
  const inside = a <= b ? p >= a && p <= b : p >= a || p <= b; if (inside) return 1;
  return smoothstep(e, 0, Math.min(d(p, a), d(p, b)));
}
const SLIFE = {
  k: {}, key: null, tally: {}, t: 0, acc: 0, primed: false, hooked: false, ev: {}, iceMax: 0, cacheDay: { d: -1, n: 0 }, feedDay: { d: -1, n: 0, who: [] }, hootN: { d: -1, n: 0 },
  // the factors, from the position in the year (p) and the season weights (w)
  calc() {
    const p = SEASON.p, w = SEASON.w, K = this.k;
    const warm = 0.5 - 0.5 * Math.cos(TAU * (p - 0.1) / 4); /* (lags the light a little: mid April cooler than mid October) */
    K.warm = warm;
    K.cold = 1 - smoothstep(0.05, 0.5, warm); // midwinter 1, December about 0.6, spring and autumn little
    K.insects = smoothstep(0.08, 0.85, warm) * (1 - 0.25 * w.autumn); // none in winter, some in spring, most in summer
    K.bees = smoothstep(0.12, 0.7, warm) * (1 - 0.55 * w.autumn); // the hive is busiest in summer, quieter in autumn, home all winter
    K.bloom = seasonBand(p, 0.75, 2.2, 0.3); // the bush (and the meadow) flower from April into July
    K.ripen = seasonBand(p, 1.8, 3.4, 0.3); // berries ripen from late July into November
    K.seed = seasonBand(p, 1.6, 3.5, 0.35); // seed heads fill from July to November
    K.sunseed = seasonBand(p, 1.95, 3.3, 0.3); // the sunflowers' seed ripens from July to October
    K.walnut = Math.max(seasonBand(p, 2.6, 3.4, 0.25), 0.25 * seasonBand(p, 1.85, 2.6, 0.2)); // walnuts fall in September and October (a few early windfalls in high summer; none in spring)
    K.acorn = seasonBand(p, 2.7, 3.45, 0.25); // acorns from late September to November
    K.hoard = 0.15 + 0.85 * seasonBand(p, 2.55, 3.45, 0.4) + 0.1 * w.winter; // the urge to store food: a rush in autumn
    K.breed = seasonBand(p, 0.55, 2.25, 0.2); // new nests from March to early August only
    K.courtBand = seasonBand(p, 0.3, 1.6, 0.3); K.court = Math.max(K.courtBand, 0.6 * K.breed); // courtship from late winter, strongest in spring
    K.play = 1 + 0.6 * w.spring + 0.15 * w.summer - 0.3 * w.winter; // young-of-the-year energy in spring, less in the cold
    K.visits = 0.55 * w.winter + 1.35 * w.spring + 1 * w.summer + 1.1 * w.autumn; // fewer parties in deep winter; the spring passage
    K.goldcap = 1.7 * w.winter + 0.9 * w.spring + 0.8 * w.summer + 1.1 * w.autumn; // a winter flock at the feeder
    K.emberwren = 0.85 * w.winter + 1.1 * w.spring + 1 * w.summer + 1.1 * w.autumn;
    K.sootwing = seasonBand(p, 0.95, 2.6, 0.25); // a summer visitor: back in late April, gone by late September
    K.owl = 1 + 0.9 * w.winter + 0.3 * w.autumn - 0.45 * w.summer; // owls court and call in winter
    K.feeder = 1 + 1.4 * K.cold; // the feeder's pull in the cold
    K.fish = 0.15 + 0.85 * smoothstep(0.1, 0.8, warm); // cold fish lie low
  },
  update(dt) {
    if (this.key !== SEASON.key) { this.key = SEASON.key; this.calc(); }
    this.t += dt; this.acc += dt; if (this.acc < 1) return; const h = this.acc; this.acc = 0;
    if (!this.hooked) this.hook();
    if (!this.primed && ECO.inited) this.prime();
    this.sample(h); this.watchYear();
    if (window.__az && !window.__az.SLIFE) window.__az.SLIFE = SLIFE;
  },
  inc(k, n = 1) { this.tally[k] = (this.tally[k] || 0) + n; },
  // hooks that need the booted world (World_onCache is set in boot)
  hook() {
    this.hooked = true;
    if (typeof World_onCache === 'function') { const f0 = World_onCache; World_onCache = (who, o, x) => { f0(who, o, x); if (who === 'bird' || who === 'sq') { SLIFE.inc('cache.' + (who === 'bird' ? 'jay' : 'sq')); SLIFE.inc('cache.' + who + '.' + (o && o.type)); SLIFE.cacheToday(); } }; }
  },
  // the meadow as the season left it: what is on the bush, the seed heads and the sunflowers when the page opens
  prime() {
    this.primed = true; const K = this.k, w = SEASON.w;
    for (const an of Bush.anchors) { const o = an.berry;
      if (w.spring > 0.5) { if (o) { removeObj(o); an.berry = null; } an.grow = rnd(0.2, 0.7); } // in flower and in bud, no fruit yet
      else if (w.winter > 0.5) { if (o && chance(0.7)) { removeObj(o); an.berry = null; } else if (o) o.ripe = 1; an.grow = 0; } // a few dried berries hang on
      else if (w.autumn > 0.5) { if (!o && chance(0.7)) { const b = spawn('berry', an.x, an.y); b.bush = an; b.ripe = 1; an.berry = b; } else if (o) o.ripe = 1; if (!an.berry) an.grow = 0; } } // (laden with ripe fruit, the flowers long over)
    for (const f of FLOWERS) if (f.seed !== undefined) f.seed = clamp(f.seed * (0.15 + 0.85 * K.seed) + (w.winter > 0.5 ? rnd(0, 0.15) : 0));
    for (const s of EAST.sun) s.seeds = Math.round(s.max * clamp(0.1 + 0.9 * K.sunseed) * (w.winter > 0.5 ? rnd(0, 0.25) : w.spring > 0.5 ? 0 : rnd(0.7, 1)));
    for (let i = 0; i < ECO_NB; i++) ECO.ins[i] *= 0.04 + 0.96 * K.insects;
    ECO.ripeMin = null; /* (the bush as primed is its starting crop, not a fresh one) */
    chronicle('season: ' + SEASON.name + ' (p ' + SEASON.p.toFixed(2) + '): insects ' + K.insects.toFixed(2) + ', bloom ' + K.bloom.toFixed(2) + ', ripen ' + K.ripen.toFixed(2) + ', walnut fall ' + K.walnut.toFixed(2) + ', hoard ' + K.hoard.toFixed(2) + ', breed ' + K.breed.toFixed(2) + ', cold ' + K.cold.toFixed(2));
  },
  // once a second: what is about (for the tallies)
  sample(dt) {
    if (typeof BEES !== 'undefined') { let out = 0; for (const b of BEES) if (b.st === 'out' || b.st === 'sip') out++; this.inc('bee.out', out * dt); this.tally['bee.max'] = Math.max(this.tally['bee.max'] || 0, out); }
    this.inc('sec', dt); if (W.night < 0.5) { this.inc('daySec', dt); if (SQ && SQ.loc && SQ.loc.k === 'd') this.inc('sq.denDay', dt); }
    if (typeof OWL !== 'undefined' && OWL.here) this.inc('owl.sec', dt);
    for (const v of VISITORS) this.inc('visSec.' + v.kind, dt);
  },
  fed(who) { const d = W.day; if (this.feedDay.d !== d) this.feedDay = { d, n: 0, who: [] }; this.feedDay.n++; if (!this.feedDay.who.includes(who)) this.feedDay.who.push(who); },
  cacheToday() { const d = W.day; if (this.cacheDay.d !== d) this.cacheDay = { d, n: 0 }; this.cacheDay.n++; },
  // the year's turning points, for the journal: each written once per season (the key carries the season's year)
  yearKey() { const d = new Date(), y = d.getFullYear(); return SEASON.name[0] + (SEASON.name === 'winter' && d.getMonth() < 6 ? y - 1 : y); },
  note(ev, icon, text) { const key = 'yr:' + ev + ':' + this.yearKey(); if (this.ev[key]) return; this.ev[key] = 1; chronicle('season: ' + ev + ' (' + SEASON.name + ')'); if (typeof journal === 'function') journal('season', { ev, key, icon, text }); },
  watchYear() {
    if (typeof J === 'undefined' || !J.ready) return; const w = SEASON.w, K = this.k, nm = SEASON.name;
    const OPEN = { winter: ['snow', 'Winter in the meadow. The days are short; the jays keep close to the feeder and the squirrel comes out late and goes in early.'],
      spring: ['blossom', 'Spring. The jays are pairing up again, the bees are out, and the berry bush is coming into bud.'],
      summer: ['sun', 'High summer: long light evenings, gnats over the pond and the fish rising to them.'],
      autumn: ['leaf', 'Autumn. Walnuts and acorns are coming down, and everyone is burying food for the winter.'] };
    if (SEASON.at(nm) > 0.7) this.note('season', OPEN[nm][0], OPEN[nm][1]);
    const snowing = W.rain * (typeof W.snow === 'number' ? W.snow : w.winter > 0.6 ? 1 : 0) > 0.3; /* (W.snow: the share of the wet that falls as snow, 04_world) */
    if (snowing && w.winter > 0.5) this.note('snow', 'snow', 'The first snow of the winter. The jays sat it out fluffed up in the walnut, round as apples.');
    const ice = pondIce(); this.iceMax = Math.max(this.iceMax, ice);
    if (ice > 0.8) this.note('ice', 'snow', 'The pond has frozen over. No fish rise now; the birds drink at the birdbath, or where the spring keeps a little water open.');
    if (this.iceMax > 0.8 && ice < 0.1 && w.winter < 0.5) this.note('thaw', 'drop', 'The ice on the pond has gone. The fish are rising again.');
    if (K.bloom > 0.6 && w.spring > 0.5 && ECO.bee.bush > 0 && Bush.anchors.filter(a => !a.berry && a.grow >= 0.45).length >= 6) this.note('blossom', 'blossom', 'The berry bush is in flower, and the bees have found it.');
    if (w.spring > 0.5 && (this.tally['bee.max'] || 0) >= 3) this.note('bees', 'sun', 'The bees are out of the hive again, working the meadow flowers.');
    if (K.courtBand > 0.5 && (this.tally['jay.court'] || 0) > 0) this.note('court', 'heart', 'The jay has begun courting his mate again: bobbing, bell calls and morsels of food. The year is turning.');
    if (K.breed > 0.5 && FAM.nest && FAM.nest.stage === 'build' && FAM.nest.sticks >= 3) this.note('build', 'nest', 'Twigs are going up into the trees: the jays are building.');
    if (K.walnut > 0.3 && SEASON.p > 2.4 && SEASON.p < 3.25 && ECO.log.ev['drop:walnut'] > 0) this.note('walnut', 'walnut', 'The first walnuts of the year are coming down; you can hear them land.');
    if (K.hoard > 0.6 && this.cacheDay.n >= 8) this.note('hoard', 'acorn', 'Nuts and acorns are being buried all over the meadow: the jays and the squirrel are laying up for the winter.');
    if (K.cold > 0.5 && this.feedDay.d === W.day && this.feedDay.n >= 10) { const L = this.feedDay.who; this.note('feeder', 'seeds', 'On a cold day the feeder was the busiest place in the meadow' + (L.length > 1 ? ': ' + L.slice(0, -1).join(', ') + ' and ' + L[L.length - 1] + ' all came for the seed.' : '.')); }
    if (K.sootwing > 0.5 && w.spring > 0.5 && (this.tally['arrive.sootwing'] || 0) > 0) this.note('sootwing', 'sootwing', 'The first sootwing of the year is back, hawking from the high branches.');
    if (w.winter > 0.5 && (this.tally['arrive.big.goldcap'] || 0) > 0) this.note('goldflock', 'goldcap', 'A winter flock of goldcaps came through: a twittering little band, all at once.');
    if (w.winter > 0.5 && this.hootN.n >= 3) this.note('owl', 'moon', 'The owl calls night after night now. Winter is when owls court.');
  },
};
function seasonK(kind) { if (SLIFE.key !== SEASON.key) { SLIFE.key = SEASON.key; SLIFE.calc(); } return SLIFE.k[kind] ?? 1; }
// counts kept for the tallies (other files report here); an owl's hoot bouts are also counted night by night
function seasonTally(k, n = 1) { SLIFE.inc(k, n); if (k === 'owl.hoot') { const d = W.dayT >= 0.5 ? W.day : W.day - 1; if (SLIFE.hootN.d !== d) SLIFE.hootN = { d, n: 0 }; SLIFE.hootN.n++; } }
// ---- the visitors' roster: who comes, in what numbers, through the year ----
{ const W0 = {}, F0 = {}; for (const k of Object.keys(VSPEC)) { W0[k] = VSPEC[k].weight; F0[k] = VSPEC[k].flock.slice(); }
  SEASON.on(() => { for (const k of Object.keys(VSPEC)) { VSPEC[k].weight = W0[k] * Math.max(0, seasonK(k)); VSPEC[k].flock = F0[k].slice(); }
    if (SEASON.at('winter') > 0.5) VSPEC.goldcap.flock = [3, 6]; /* (finches go about in bigger flocks in winter) */ }); }
{ const U0 = Visits.update; Visits.update = function (dt) { if (VISITORS.length < 5) this.next -= dt * vActivity() * (1 - W.rain) * (seasonK('visits') - 1); return U0.call(this, dt); }; } // (more, or fewer, parties)
{ const A0 = Visits.arrive; Visits.arrive = function (kind) { if (!(VSPEC[kind] && VSPEC[kind].weight > 0)) { kind = weightedPick(Object.keys(VSPEC), k => VSPEC[k].weight); if (!kind) return; } /* (none out of season) */
  const n0 = VISITORS.length; A0.call(this, kind); const n = VISITORS.length - n0; if (n > 0) { const k = VISITORS[n0].kind; SLIFE.inc('arrive.' + k); SLIFE.inc('arriveN.' + k, n); if (n >= 4) SLIFE.inc('arrive.big.' + k); } }; }
// ---- the jays ----
// what they do, counted (and the feeder visits for the journal)
{ const S0 = Mind.prototype.startTask; Mind.prototype.startTask = function (name, gen, pri) { const r = S0.call(this, name, gen, pri); if (r !== false) { SLIFE.inc('jay.' + name); if (name === 'feeder') SLIFE.fed('the jays'); if (name === 'sleep' && W.dayT > 0.6 && W.dayT < 0.95) { SLIFE.inc('roost.n'); SLIFE.inc('roost.dayT', W.dayT); } } return r; }; }
{ const S0 = SqMind.prototype.startTask; SqMind.prototype.startTask = function (name, gen, pri) { const r = S0.call(this, name, gen, pri); if (r !== false) { SLIFE.inc('sq.' + name); if (name === 'feeder') SLIFE.fed('the squirrel'); } return r; }; }
{ const S0 = Visitor.prototype.start; Visitor.prototype.start = function (name, gen) { SLIFE.inc('vis.' + name); if (name === 'feeder') SLIFE.fed(typeof jPl === 'function' ? 'the ' + jPl(this.kind) : 'the small birds'); return S0.call(this, name, gen); }; }
// the cold: hungrier (and less thirsty), and fluffed up against it
{ const D0 = Mind.prototype.updateDrives; Mind.prototype.updateDrives = function (dt) { D0.call(this, dt); const c = seasonK('cold'); if (c > 0.01) { const d = this.d, sl = this.b.sleeping > 0.5 ? 0.2 : 1; d.hunger = clamp(d.hunger + dt / 420 * 0.3 * c * sl); d.thirst = clamp(d.thirst - dt / 800 * 0.4 * c * sl); } }; }
{ const M0 = Mind.prototype.mapMood; Mind.prototype.mapMood = function () { M0.call(this); const c = seasonK('cold'); if (c > 0.01) { const m = this.b.mood; m.cold = clamp(m.cold + c * (0.5 - 0.2 * (W.sunUp ? W.sunEl : 0)) * (1 - m.fear)); } }; } // (the body's fluff follows mood.cold: 10_birdmotor)
// what the season does to the jays' choices: a multiplier on each behaviour's own score (null still means "not now")
const SEASON_BEH = {
  feeder: m => seasonK('feeder'),
  bathe: m => pondIce() > 0.5 ? 0 : 1 - 0.8 * seasonK('cold'), // (no bathing in an icy pond; little in the cold anyway)
  drink: m => pondIce() > 0.5 ? 0.5 : 1, // (only the spring's corner is open then, and the birdbath is the easier water: 15h bathdrink)
  bathbathe: m => 1 - 0.7 * seasonK('cold'),
  forage: m => 1 - 0.55 * seasonK('cold'), // (hard ground)
  anting: m => seasonK('insects'), dustbathe: m => 0.3 + 0.7 * seasonK('warm'),
  court: m => 0.06 + 0.94 * seasonK('court'),
  feedMate: m => nestActive() ? 1 : 0.25 + 0.75 * seasonK('court'),
  allopreen: m => 0.7 + 0.3 * seasonK('court'),
  acorns: m => { const k = seasonK('acorn'), lying = OBJS.some(q => q.type === 'acorn' && hasFood(q) && !q.inWater); return !lying && k < 0.15 ? 0 : (0.25 + 0.75 * Math.max(k, lying ? 0.6 : 0)) * (0.6 + 0.5 * seasonK('hoard')); }, // (none to pluck from the oak out of season)
  cache: m => 0.6 + 0.9 * seasonK('hoard'),
  retrieve: m => 1 + 0.7 * seasonK('cold'),
  play: m => seasonK('play'), playtoss: m => seasonK('play'),
  sunbathe: m => 1 + 0.4 * seasonK('cold'), // (a winter sun is worth sitting in)
};
for (const B of BEHAVIORS) { const f = SEASON_BEH[B.name]; if (!f) continue; const S0 = B.score; B.score = m => { const r = S0(m); if (r) { const k = f(m); if (!(k > 0)) return null; r.s *= k; } return r; }; }
// in the cold they go to roost a little before the light goes
{ const B = BEHAVIORS.find(B => B.name === 'sleep'); if (B) { const S0 = B.score; B.score = m => { const r = S0(m), c = seasonK('cold'); if (c < 0.2 || W.dayT < 0.7 || W.dayT > 0.9) return r; const s = (r ? r.s : 0) + c * 0.45 * smoothstep(0.7, 0.78, W.dayT); return s > 0.3 ? { s, arg: r && r.arg } : r; }; } }
// ---- the squirrel ----
const SEASON_SQB = { feeder: m => 1 + 0.6 * (seasonK('feeder') - 1), play: m => seasonK('play'), fencerun: m => seasonK('play'), retrieve: m => 1 + 0.8 * seasonK('cold'), sploot: m => 1 - seasonK('cold') };
for (const B of SQB) { const f = SEASON_SQB[B.name]; if (!f) continue; const S0 = B.score; B.score = m => { const r = S0(m); if (r) { const k = f(m); if (!(k > 0)) return null; r.s *= k; } return r; }; }
// ---- the world: each step, with the rest of the shared layer ----
{ const U0 = worldMindUpdate; worldMindUpdate = function (dt) { U0(dt); SLIFE.update(dt); }; }
// ---- what the season puts in their heads (thought bubbles, 15k): a nut to bury in autumn, a twig in spring, the feeder in winter ----
function seasonWish(kind, m, add) {
  seasonK('warm'); const K = SLIFE.k;
  if (kind === 'jay') { const d = m.d;
    if (K.hoard > 0.6 && d.hunger < 0.45 && m.role !== 'juv') add(chance(0.5) ? 'acorn' : 'walnut', 0.22 + 0.25 * K.hoard, 'autumn: a nut to bury');
    if (K.court > 0.5 && m.isParent && m.isParent() && !nestActive() && FAM.bond > 0.35 && K.breed > 0.3) add('nest', 0.3 + 0.2 * K.breed, 'breeding season: a twig for a nest');
    if (K.cold > 0.5 && d.hunger > 0.35 && EAST.feeder.seeds > 2) add('seeds', 0.2 + 0.45 * d.hunger, 'winter: the feeder');
  } else if (kind === 'sq') { const d = m.d;
    if (K.hoard > 0.6 && d.hoard > 0.5) add('walnut', 0.25 + 0.3 * d.hoard, 'autumn: nuts to bury');
    if (K.cold > 0.5 && d.hunger > 0.45 && m.mem.caches.length) add('walnut', 0.2 + 0.4 * d.hunger, 'winter: a cache to dig up');
  }
}
