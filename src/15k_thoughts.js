// ---------- thought bubbles: now and then, a little cut-paper cloud over an animal shows what is on its mind ----------
// A cream paper cloud on a rose backing sheet, with a crisp shadow, and two or three small paper circles leading down to
// the animal's head; inside, a tiny picture of two to four flat shapes: a walnut, a berry, a water drop, a heart, the
// hand holding a treat, the squirrel... Each comes straight from the animal's real state: the task it has just taken
// up, a need that has grown strong (hunger, thirst, sleepiness), a fright, a mate that is far away, hungry chicks, a hand
// held out with food. They are rare on purpose: one animal at most every half a minute or so, one or two on screen at
// once, likelier just after something changes. A sleeping animal thinks nothing, except now and then a dream (a moon,
// a walnut, a heart, with a couple of paper z's).
// Bubbles are drawn in screen space at a size clamped for the screen (readable on a phone, never huge when zoomed in),
// above the head, kept inside the book's window, clear of the edge tabs, of each other and of the animal itself.
const THINK = { list: [], rec: new Map(), t: 0, gap: 9, dreamT: rnd(25, 60), checkT: 0, log: [], spr: new Map(), errs: 0, off: false };
const TH_ICONS = ['walnut', 'acorn', 'berry', 'bug', 'drop', 'bath', 'heart', 'nest', 'gape', 'moon', 'sun', 'hand', 'squirrel', 'jay', 'alarm', 'shiny', 'seeds', 'note', 'snow', 'blossom', 'leaf']; /* (the last three: the seasons, for the journal: 15p) */
const TH_FOOD = { walnut: 'walnut', kernel: 'walnut', berry: 'berry', acorn: 'acorn', beetle: 'bug', moth: 'bug', grub: 'bug', treat: 'bug' };
const thObjIcon = o => !o || o.removed ? null : o.def && o.def.shiny ? 'shiny' : o.type === 'stick' ? 'nest' : TH_FOOD[o.type] || null;
const thFav = m => ({ nut: 'walnut', berry: 'berry', worm: 'bug' })[m.P && m.P.favFood] || 'walnut';
// what a jay's task is about
const TH_JAY = {
  berries: 'berry', forage: 'bug', hunt: 'bug', cache: 'walnut', retrieve: 'walnut', crackNut: 'walnut', acorns: 'acorn', sunflower: 'seeds', feeder: 'seeds', shoofeeder: 'seeds',
  drink: 'drop', bathdrink: 'drop', bathe: 'bath', bathbathe: 'bath', dustbathe: 'bath', sunbathe: 'sun', shelter: 'sun', /* (out of the rain, it wishes for the sun) */
  court: 'heart', allopreen: 'heart', feedMate: 'heart', begMate: 'heart', buildNest: 'nest', layEgg: 'nest', incubate: 'nest', guardNest: 'nest',
  feedChicks: 'gape', feedYoung: 'gape', begParent: 'gape',
  watchSquirrel: 'squirrel', mobSquirrel: 'squirrel', teaseSquirrel: 'squirrel', raidSquirrel: 'squirrel', stealFromSquirrel: 'squirrel',
  watch: 'hand', takeFood: 'hand', solicit: 'hand', mimic: 'note', flee: 'alarm', scold: 'alarm', sleep: 'moon',
};
const TH_JAY_OBJ = new Set(['eat', 'collect', 'play', 'gift', 'steal', 'investigate', 'jar', 'tin', 'playtoss']); // about whatever it has its eye on
const TH_SQ = { nut: 'walnut', retrieve: 'walnut', pilfer: 'walnut', tin: 'walnut', acorn: 'acorn', berries: 'berry', feeder: 'seeds', sunflower: 'seeds', drink: 'drop', bathdrink: 'drop',
  watchBird: 'jay', chaseBird: 'jay', scrounge: 'jay', scold: 'jay', den: 'moon' };
const TH_VIS = { seeds: 'seeds', feeder: 'seeds', sunflower: 'seeds', berries: 'berry', drink: 'drop', bath: 'bath', dust: 'bath', song: 'note', hand: 'hand', sally: 'bug', forage: 'bug', mob: 'jay', harry: 'jay' };
const thHandFood = () => !!(Hand.present && Hand.vis > 0.5 && Hand.holding && Hand.holding.def && Hand.holding.def.edible);
// ---- what each animal is thinking: { icon, sal (0..1, how strongly), why, treat } or null ----
function thJay(f) {
  const m = f.m, b = f.b, d = m.d, e = m.e, tn = m.task ? m.task.name : '', L = [];
  const add = (icon, sal, why, treat) => { if (icon) L.push({ icon, sal, why, treat }); };
  if (tn) { let ic = TH_JAY[tn]; if (TH_JAY_OBJ.has(tn)) ic = m.att.kind === 'obj' ? thObjIcon(m.att.o) : null; if (tn === 'eat' && !ic) ic = thFav(m);
    if (ic === 'hand') add('hand', 0.55, 'task ' + tn, thHandFood()); else if (tn !== 'sleep' || m.b.mood.sleepy > 0.4) add(ic, tn === 'forage' || tn === 'explore' ? 0.3 : 0.5, 'task ' + tn); }
  if (m.role === 'juv' && b.juv && b.juv.age < 0.85 && d.hunger > 0.45) add('gape', d.hunger, 'young & hungry ' + d.hunger.toFixed(2));
  if (m.isParent && m.isParent() && FAM.nest) { const N = FAM.nest;
    if (N.stage === 'rear' && N.chicks.length) { const h = Math.max(...N.chicks.map(c => c.h)); if (h > 0.55) add('gape', h * 0.8, 'chicks hungry ' + h.toFixed(2)); }
    else if (N.stage === 'build') add('nest', 0.4, 'nest to build ' + N.sticks + '/' + N.need);
    else if (N.eggs > 0 && !b.onNest) add('nest', 0.35, 'eggs in the nest'); }
  const p = m.partner && m.partner(); if (p && FAM.bond > 0.25) { const pd = dist(p.b.cx, p.b.cy, b.cx, b.cy); if (pd > 650) add('heart', 0.25 + d.social * 0.4, 'mate far away ' + Math.round(pd)); }
  if (Hand.present && Hand.vis > 0.5 && m.hand.d < 450) { if (thHandFood() && m.expect > 0.3) add('hand', 0.45 + m.expect * 0.4, 'hand holds food, expect ' + m.expect.toFixed(2), true); else if (m.mem.trust > 0.25 && e.curious > 0.4 && e.fear < 0.2) add('hand', 0.3, 'curious about the hand'); }
  if (d.hunger > 0.55) add(thFav(m), (d.hunger - 0.4) * 1.4, 'hunger ' + d.hunger.toFixed(2));
  if (d.thirst > 0.5) add('drop', (d.thirst - 0.35) * 1.4, 'thirst ' + d.thirst.toFixed(2));
  if (d.dirt > 0.65 && W.sunUp && W.rain < 0.3) add('bath', (d.dirt - 0.5) * 0.9, 'dirt ' + d.dirt.toFixed(2));
  if (b.mood.sleepy > 0.55 && W.night > 0.15) add('moon', b.mood.sleepy * 0.6, 'sleepy ' + b.mood.sleepy.toFixed(2));
  if (d.play > 0.8 && e.fear < 0.2) add('shiny', 0.22, 'playful ' + d.play.toFixed(2));
  seasonWish('jay', m, add); /* the season's wishes: a nut to bury, a twig, the feeder (15p) */
  return L;
}
function thSq() {
  const m = sqMind, q = SQ, d = m.d, tn = m.task ? m.task.name : '', L = [], add = (icon, sal, why, treat) => { if (icon) L.push({ icon, sal, why, treat }); };
  if (tn) { let ic = TH_SQ[tn];
    if (tn === 'eat' || tn === 'forage') ic = q.held ? thObjIcon(q.held) || 'walnut' : 'walnut';
    if (tn === 'flee') ic = m.hand && m.hand.d < 420 ? 'alarm' : 'jay';
    if ((tn === 'rest' || tn === 'sploot') && W.sunUp && m.day.siesta > 0.3) ic = 'sun';
    if (tn === 'den' && m.e.fear > 0.4) ic = 'alarm'; /* (bolting home from trouble, not off to bed) */
    add(ic, 0.5, 'task ' + tn); }
  if (m.hand && m.hand.d < 400 && thHandFood() && (m.mem.handTrust || 0) > 0.05 && m.e.fear < 0.3) add('hand', 0.5, 'hand holds food');
  if (d.hunger > 0.6) add(m.side && W.dayT > 0.3 ? pick(['walnut', 'acorn']) : 'walnut', (d.hunger - 0.45) * 1.3, 'hunger ' + d.hunger.toFixed(2));
  if (d.thirst > 0.55) add('drop', (d.thirst - 0.4) * 1.3, 'thirst ' + d.thirst.toFixed(2));
  if (m.day.bed > 0.2 || d.energy < 0.3) add('moon', 0.35 + m.day.bed * 0.3, 'bedtime ' + m.day.bed.toFixed(2));
  if (m.bird.seen && m.bird.d < 260 && m.rel.val < -0.1) add('jay', 0.35, 'wary of the jay ' + m.rel.val.toFixed(2));
  seasonWish('sq', m, add); /* (15p) */
  return L;
}
function thVis(v) {
  const L = [], ic = v.taskName === 'flee' ? (/^jay/.test(v.cause || '') ? 'jay' : v.cause === 'squirrel' ? 'squirrel' : 'alarm') : v.taskName === 'food' ? (v.kind === 'emberwren' ? 'bug' : 'seeds') : TH_VIS[v.taskName];
  if (ic) L.push({ icon: ic, sal: 0.4, why: 'task ' + v.taskName + (v.taskName === 'flee' ? ' (' + v.cause + ')' : '') });
  if (v.puff > 0.5) L.push({ icon: 'note', sal: 0.5, why: 'singing' });
  return L;
}
const thBest = L => L.reduce((a, c) => !a || c.sal > a.sal ? c : a, null);
// ---- the animals that can think, with where their heads are ----
function thAnimals() {
  const A = [];
  for (const f of FLOCK) { if (!f.m || f.role === 'leaver') continue; const b = f.b, sz = (b.bs || B_SCALE) / B_SCALE;
    A.push({ key: f.role === 'main' ? 'main' : f.role + (f.b.uid || (f.b.uid = ++Indicator.uid)), kind: 'jay', o: f, asleep: b.sleeping > 0.5, busy: b.mode === 'fly', fear: f.m.e.fear, task: f.m.task ? f.m.task.name : '' }); }
  if (SQ && sqMind) { const den = SQ.loc && SQ.loc.k === 'd';
    if (den ? SQ.sleeping > 0.5 : SQ.visible) A.push({ key: 'sq', kind: 'sq', o: SQ, asleep: SQ.sleeping > 0.5, busy: false, fear: sqMind.e.fear, task: sqMind.task ? sqMind.task.name : '' }); }
  for (const v of VISITORS) A.push({ key: 'v' + v.id, kind: 'vis', o: v, asleep: false, busy: v.mode === 'fly' || v.leaving, fear: v.fear || 0, task: v.taskName });
  return A;
}
// the head (world), the size of the head and how far above it the animal's top is (world units), and its body box
function thGeom(a) {
  if (a.kind === 'jay') { const b = a.o.b, s = (b.bs || B_SCALE) / B_SCALE; return { x: b.hx, y: b.hy, hr: 11 * s, top: 17 * s, box: [b.cx - 46 * s, b.cy - 52 * s, b.cx + 46 * s, b.cy + 34 * s], F: b.F || 1 }; }
  if (a.kind === 'sq') { const q = a.o; if (q.loc && q.loc.k === 'd') return { x: SQNAV.den.x, y: SQNAV.den.y, hr: 8, top: 10, box: [SQNAV.den.x - 12, SQNAV.den.y - 12, SQNAV.den.x + 12, SQNAV.den.y + 12], F: 1 };
    return { x: q.headW[0], y: q.headW[1], hr: 10, top: 16, box: [q.x - 42, q.y - 58, q.x + 42, q.y + 8], F: q.F || 1 }; }
  const v = a.o, k = v.S.k, [hx, hy] = v.headPt; return { x: hx, y: hy, hr: 5 * k, top: 7 * k, box: [v.x - 13 * k, v.y - 19 * k, v.x + 13 * k, v.y + 2], F: v.F || 1 };
}
function thAlive(a) { // still here and able to show a thought
  if (a.kind === 'jay') return FLOCK.includes(a.o);
  if (a.kind === 'sq') return !!SQ && (SQ.loc && SQ.loc.k === 'd' ? SQ.sleeping > 0.5 : SQ.visible);
  return VISITORS.includes(a.o) && !a.o.leaving;
}
// ---- deciding ----
function thUpdate(dt) {
  const T = THINK; T.t += dt; T.gap -= dt; T.dreamT -= dt;
  for (let i = T.list.length - 1; i >= 0; i--) { const B = T.list[i]; B.age += dt;
    if (!B.out && (!thAlive(B.a) || (B.a.kind === 'jay' && B.a.o.b.mode === 'fly' && !B.a.asleep) || (B.a.kind === 'vis' && B.a.o.mode === 'fly') || B.hid > 0.25)) B.out = true; /* it has gone, taken off, or gone out of sight: pop now */
    if (B.out && B.outAge === undefined) B.outAge = B.age; if (B.out && B.age - B.outAge > 0.4) T.list.splice(i, 1); else if (!B.out && B.age > B.life) B.out = true; }
  T.checkT -= dt; if (T.checkT > 0) return; const DT = 0.4; T.checkT = DT;
  const A = thAnimals(), G = Indicator.geo(), now = T.t, cand = [];
  if (T.rec.size > 30) for (const [k, r] of T.rec) if (now - (r.seen || 0) > 120) T.rec.delete(k); /* (visitors long gone: forget them) */
  for (const a of A) {
    let r = T.rec.get(a.key); if (!r) T.rec.set(a.key, r = { cool: rnd(6, 25), task: a.task, fear: a.fear, far: false, pend: null, n: 0 });
    r.cool -= DT; r.seen = now;
    if (a.asleep) { r.task = a.task; r.fear = a.fear; r.pend = null; }
    else {
      const L = a.kind === 'jay' ? thJay(a.o) : a.kind === 'sq' ? thSq() : thVis(a.o);
      // something changed: a new task with something on its mind, a fright, its mate gone far off
      if (a.task !== r.task && a.task) { const th = L.find(t => t.why === 'task ' + a.task || t.why.startsWith('task ' + a.task + ' ')); if (th) r.pend = { th, until: now + 6, ev: 'started ' + a.task, task: a.task }; }
      if (r.pend && r.pend.task && r.pend.task !== a.task) r.pend = null; /* (that task is over already: a thought about it now would not match what the animal is doing) */
      if (a.fear - r.fear > 0.28) { const th = L.find(t => t.icon === 'alarm' || t.icon === 'jay' || t.icon === 'squirrel') || { icon: 'alarm', sal: 0.6, why: 'fear ' + a.fear.toFixed(2) }; r.pend = { th, until: now + 6, ev: 'fright +' + (a.fear - r.fear).toFixed(2) }; }
      if (a.kind === 'jay') { const far = L.some(t => t.why.startsWith('mate far')), pt = a.o.m.partner && a.o.m.partner(), near = !pt || dist(pt.b.cx, pt.b.cy, a.o.b.cx, a.o.b.cy) < 400; /* (back near before it counts as leaving again) */
        /* it misses its mate only once the mate has been gone a good while (at the nest the pair come and go all day), and not in the middle of something urgent */
        r.farT = far ? (r.farT || 0) + DT : near ? 0 : (r.farT || 0); const busy = /^(evade|flee|scold|mob|joinMob|chase|steal|stealBack|raid|guardNest|supplant|contest)/.test(a.task) || a.fear > 0.3;
        if (far && !r.far && r.farT >= (nestActive() ? 60 : 25) && !busy) { r.pend = { th: L.find(t => t.why.startsWith('mate far')), until: now + 8, ev: 'mate gone a while' }; r.far = true; } else if (near) r.far = false; }
      if (a.kind === 'jay' && thHandFood() && a.o.m.hand.d < 450 && !r.handFood) { const th = L.find(t => t.icon === 'hand'); if (th) r.pend = { th, until: now + 6, ev: 'hand shows food' }; }
      r.handFood = a.kind === 'jay' && thHandFood() && a.o.m.hand.d < 450;
      r.task = a.task; r.fear = a.fear; if (r.pend && r.pend.until < now) r.pend = null;
      a.L = L;
    }
    if (r.cool > 0 || a.busy || T.list.some(B => B.a.key === a.key)) continue;
    const g = thGeom(a), [sx, sy] = toScreen(g.x, g.y);
    if (sx < G.x0 + 8 || sx > G.x1 - 8 || sy > G.yb - 8 || sy < G.top(clamp(sx, G.x0, G.x1)) + 8) continue; /* not in view: nothing to show */
    let th = null, p = 0, why = '';
    if (a.asleep) { if (T.dreamT > 0) continue; th = { icon: a.kind === 'sq' ? pick(['walnut', 'walnut', 'acorn', 'moon']) : pick(['moon', 'moon', thFav(a.o.m), 'heart']), dream: true }; p = DT * 0.006; why = 'asleep: dreaming'; }
    else if (r.pend) { th = r.pend.th; p = 0.4; why = r.pend.ev + ' / ' + th.why; }
    else { th = thBest(a.L || []); if (th) { p = DT * 0.03 * clamp(th.sal, 0, 1) * (a.kind === 'vis' ? 0.5 : 1); why = 'ambient / ' + th.why; } }
    if (th && p > 0) cand.push({ a, r, th, p, why });
  }
  if (T.list.length >= 2 || T.gap > 0) return;
  for (let i = cand.length - 1; i > 0; i--) { const j = rndi(0, i); const c = cand[i]; cand[i] = cand[j]; cand[j] = c; }
  for (const c of cand) { if (!chance(c.p)) continue; thPop(c.a, c.th, c.why); c.r.pend = null; c.r.n++; c.r.cool = c.a.asleep ? rnd(120, 240) : rnd(45, 95); T.gap = rnd(14, 26); if (c.a.asleep) T.dreamT = rnd(70, 140); /* (dreams are rarer still: one now and then in the whole scene) */ break; }
}
function thPop(a, th, why) {
  const B = { a, icon: th.icon, treat: !!th.treat, dream: !!th.dream, age: 0, life: th.dream ? rnd(3.4, 4.2) : rnd(2.6, 3.3), ph: rnd(TAU), side: 0, hid: 0, out: false };
  THINK.list.push(B); THINK.log.push({ t: +THINK.t.toFixed(1), who: a.key, kind: a.kind, icon: th.icon + (th.treat ? '+treat' : '') + (th.dream ? ' (dream)' : ''), why }); if (THINK.log.length > 400) THINK.log.shift();
  return B;
}
// ---- drawing ----
const thCirc = (P, x, y, r) => { P.moveTo(x + r, y); P.arc(x, y, r, 0, TAU); };
function thCloud(R, grow) { // the cloud: an oval with scalloped lobes all round (one path, so it fills as one sheet)
  const P = new Path2D(), rx = R * 1.02, ry = R * 0.74, n = 9;
  P.ellipse(0, 0, rx + grow, ry + grow, 0, 0, TAU);
  for (let i = 0; i < n; i++) { const a = -PI / 2 + i * TAU / n + 0.18, lr = R * (i % 3 === 0 ? 0.44 : i % 3 === 1 ? 0.37 : 0.4); thCirc(P, Math.cos(a) * rx * 0.86, Math.sin(a) * ry * 0.84, lr + grow); }
  return P;
}
const TH_SH = 'rgba(90,58,100,0.22)', TH_ROSE = '#efb7b8', TH_CREAM = '#fff6ea';
function thSprite(icon, treat, dream, R, d) {
  const key = icon + (treat ? 't' : '') + (dream ? 'z' : '') + R + '@' + d; let s = THINK.spr.get(key); if (s) return s;
  if (THINK.spr.size > 80) { for (const c of THINK.spr.values()) c.c.width = c.c.height = 0; THINK.spr.clear(); }
  const hw = Math.ceil(R * 1.62 + 6), hh = Math.ceil(R * 1.32 + 8), c = makeCanvas(Math.ceil(hw * 2 * d), Math.ceil(hh * 2 * d)), g = c.getContext('2d');
  g.setTransform(d, 0, 0, d, hw * d, hh * d);
  g.save(); g.shadowColor = TH_SH; g.shadowBlur = 0; g.shadowOffsetX = 1.6 * d; g.shadowOffsetY = 3 * d; g.fillStyle = TH_ROSE; g.fill(thCloud(R, 1.6)); g.restore(); /* the backing sheet and the shadow */
  g.fillStyle = TH_CREAM; g.fill(thCloud(R, 0));
  g.save(); const k = R / 18.5; g.scale(k, k); thIcon(g, icon, treat, d * k); g.restore();
  if (dream) { g.save(); g.translate(R * 0.9, -R * 0.86); const z = (x, y, w) => { const h = w; g.moveTo(x, y); g.lineTo(x + w, y); g.lineTo(x + w, y + h * 0.24); g.lineTo(x + w * 0.42, y + h * 0.76); g.lineTo(x + w, y + h * 0.76); g.lineTo(x + w, y + h); g.lineTo(x, y + h); g.lineTo(x, y + h * 0.76); g.lineTo(x + w * 0.58, y + h * 0.24); g.lineTo(x, y + h * 0.24); g.closePath(); };
    g.shadowColor = 'rgba(90,58,100,0.25)'; g.shadowOffsetX = 0.6 * d; g.shadowOffsetY = 1.2 * d; g.fillStyle = '#8f94d4'; g.beginPath(); z(-R * 0.04, 0, R * 0.34); z(R * 0.32, -R * 0.44, R * 0.24); g.fill(); g.restore(); }
  s = { c, hw, hh }; THINK.spr.set(key, s); return s;
}
// the pictures, about 22 units across, centred on (0, 0); a small paper shadow under each piece
function thIcon(g, icon, treat, sk) {
  const sh = (on) => { if (on) { g.shadowColor = 'rgba(90,58,100,0.26)'; g.shadowBlur = 0; g.shadowOffsetX = 0.5 * sk; g.shadowOffsetY = 1.1 * sk; } else { g.shadowColor = 'rgba(0,0,0,0)'; g.shadowOffsetX = g.shadowOffsetY = 0; } };
  const F = (col, f, s = true) => { const P = new Path2D(); f(P); sh(s); g.fillStyle = col; g.fill(P); sh(false); };
  const E = (P, x, y, rx, ry, r = 0) => { P.moveTo(x + Math.cos(r) * rx, y + Math.sin(r) * rx); P.ellipse(x, y, rx, ry, r, 0, TAU); };
  const berry = (x, y, r) => { F('#d2455a', P => thCirc(P, x, y, r)); F('#ef909b', P => thCirc(P, x - r * 0.35, y - r * 0.35, r * 0.3), false); };
  switch (icon) {
    case 'walnut':
      F('#c4915f', P => { thCirc(P, 0, 1, 8.8); thCirc(P, -4.6, -3, 5); thCirc(P, 4.6, -3, 5); thCirc(P, -4.8, 4.6, 5); thCirc(P, 4.8, 4.6, 5); thCirc(P, 0, -6.8, 3.4); });
      F('#ddb27c', P => { thCirc(P, -4.4, -2.6, 3.6); thCirc(P, -4.6, 4, 3.4); E(P, -3.2, 0.8, 3.4, 5.6); }, false);
      F('#a5714e', P => { P.moveTo(0.3, -9.6); P.quadraticCurveTo(2.6, 0.6, 0.3, 10.4); P.quadraticCurveTo(-1.2, 0.6, 0.3, -9.6); E(P, 5, -2.2, 1.7, 0.6, 0.6); E(P, 5.2, 4, 1.7, 0.6, -0.6); }, false);
      F('#c4915f', P => { E(P, -4.4, -2.2, 1.5, 0.55, -0.6); E(P, -4.6, 4.2, 1.5, 0.55, 0.6); }, false); break;
    case 'acorn':
      F('#d9a86c', P => { P.moveTo(-6.6, -1); P.quadraticCurveTo(-7, 8, 0, 10.6); P.quadraticCurveTo(7, 8, 6.6, -1); P.closePath(); }); F('#efca95', P => E(P, -2.6, 2.8, 1.8, 3.8, 0.15), false);
      F('#9c6c4e', P => { P.moveTo(-8.6, -0.6); P.quadraticCurveTo(-8.4, -8.6, 0, -8.8); P.quadraticCurveTo(8.4, -8.6, 8.6, -0.6); P.quadraticCurveTo(0, 2.2, -8.6, -0.6); });
      F('#b78562', P => E(P, -2.8, -5, 2.4, 1.5, -0.3), false); F('#7d533e', P => { P.rect(-1, -11.6, 2, 3.6); }, false); break;
    case 'berry':
      F('#69b598', P => E(P, 4.6, -7.4, 4.6, 2.1, -0.55)); berry(-4, 2.4, 5.2); berry(4.3, 3, 4.7); berry(0.2, -3.6, 4.6); break;
    case 'bug':
      F('#3f6f66', P => { for (const s of [-1, 1]) for (const y of [-1.5, 2.5, 6.5]) E(P, s * 7.4, y, 2.6, 0.9, s * (y - 2) * 0.12); E(P, -2.6, -10.4, 0.8, 2.4, -0.45); E(P, 2.6, -10.4, 0.8, 2.4, 0.45); }, false);
      F('#3f6f66', P => thCirc(P, 0, -6.6, 3.8)); F('#4f9a88', P => E(P, 0, 2, 6.8, 8.2));
      F('#7cc0a5', P => { E(P, -2.05, 2.4, 3.4, 7, 0.06); E(P, 2.05, 2.4, 3.4, 7, -0.06); }, false); F('#3f6f66', P => { thCirc(P, -2.4, 1, 1.1); thCirc(P, 2.6, 4.4, 1); }, false); break;
    case 'drop':
      F('#7ab6ea', P => { P.moveTo(0, -11); P.bezierCurveTo(2.6, -5.6, 7.6, -1.6, 7.6, 3.2); P.arc(0, 3.2, 7.6, 0, PI); P.bezierCurveTo(-7.6, -1.6, -2.6, -5.6, 0, -11); });
      F('#cfe6f8', P => E(P, -3, 3, 1.8, 3.2, 0.35), false); break;
    case 'bath':
      F('#c8b8b0', P => { P.rect(-2.4, 2, 4.8, 6.6); E(P, 0, 9.2, 6, 1.9); });
      F('#ddd0c8', P => { P.moveTo(-10.6, -0.6); P.quadraticCurveTo(-9.6, 5.8, 0, 5.8); P.quadraticCurveTo(9.6, 5.8, 10.6, -0.6); P.closePath(); });
      F('#86c0ea', P => E(P, 0, -0.6, 10.6, 2.3), false);
      F('#86c0ea', P => { E(P, -5, -6, 1.5, 2.1, -0.5); E(P, 0.3, -8.8, 1.7, 2.4); E(P, 5.4, -5.6, 1.4, 2, 0.5); }); break;
    case 'heart': {
      const H = (P, x, y, s) => { P.moveTo(x, y + 9 * s); P.bezierCurveTo(x - 11 * s, y + 1 * s, x - 10 * s, y - 9 * s, x - 4.6 * s, y - 9 * s); P.bezierCurveTo(x - 2 * s, y - 9 * s, x, y - 7 * s, x, y - 5 * s);
        P.bezierCurveTo(x, y - 7 * s, x + 2 * s, y - 9 * s, x + 4.6 * s, y - 9 * s); P.bezierCurveTo(x + 10 * s, y - 9 * s, x + 11 * s, y + 1 * s, x, y + 9 * s); };
      F('#ec8597', P => H(P, 0, 0.8, 1.05)); F('#f6b6c1', P => H(P, -2.4, -1.2, 0.42), false); break; }
    case 'nest':
      F('#a87a5c', P => E(P, 0, -1.4, 10.6, 2.6), false);
      F('#c9def2', P => E(P, -3.4, -3.6, 3.8, 4.8)); F('#b0cfee', P => E(P, 2.2, -4.6, 4.2, 5.4)); F('#8fb4dd', P => { thCirc(P, 3.4, -6.4, 0.9); thCirc(P, 1, -3.4, 0.7); }, false);
      F('#c69a72', P => { P.moveTo(-10.8, -1.4); P.quadraticCurveTo(-9.6, 9.4, 0, 9.4); P.quadraticCurveTo(9.6, 9.4, 10.8, -1.4); P.quadraticCurveTo(0, 2, -10.8, -1.4); });
      F('#ddb68e', P => { E(P, -3, 3.2, 5.4, 0.9, 0.14); E(P, 3.4, 5.8, 4.6, 0.8, -0.16); }, false); break;
    case 'gape':
      F('#ef7f5f', P => { P.moveTo(3, 0.4); P.lineTo(11.6, -5); P.lineTo(11.4, 6.2); P.closePath(); }, false);
      F('#9db3e0', P => { thCirc(P, -2.6, 1, 8.4); thCirc(P, -5.4, -7, 2.4); thCirc(P, -2, -8.2, 2.1); });
      F('#f2c64e', P => { P.moveTo(2.6, -2.6); P.lineTo(12.2, -6.4); P.lineTo(5, 0.6); P.closePath(); P.moveTo(2.8, 3.4); P.lineTo(11.8, 7.4); P.lineTo(4.4, 1.4); P.closePath(); });
      F('#3e3450', P => thCirc(P, -3.6, -1.8, 1.6), false); break;
    case 'moon':
      F('#eeb447', P => { P.arc(-1, 0, 9.8, -1.25, 1.25, true); P.arc(5, 0, 9.7, 1.88, -1.88, false); P.closePath(); });
      F('#9184d6', P => { const st = (x, y, r) => { P.moveTo(x, y - r); P.quadraticCurveTo(x + r * 0.2, y - r * 0.2, x + r, y); P.quadraticCurveTo(x + r * 0.2, y + r * 0.2, x, y + r); P.quadraticCurveTo(x - r * 0.2, y + r * 0.2, x - r, y); P.quadraticCurveTo(x - r * 0.2, y - r * 0.2, x, y - r); }; st(7.2, -5.2, 3.2); st(8.4, 4.6, 2); }, false); break;
    case 'sun':
      F('#f6c35e', P => { for (let i = 0; i < 8; i++) { const a = i * TAU / 8 + 0.2, c = Math.cos(a), s = Math.sin(a); P.moveTo(c * 11.2, s * 11.2); P.lineTo(c * 6.4 - s * 2.6, s * 6.4 + c * 2.6); P.lineTo(c * 6.4 + s * 2.6, s * 6.4 - c * 2.6); P.closePath(); } }, false);
      F('#fbd47a', P => thCirc(P, 0, 0, 7.4)); F('#fff0c6', P => thCirc(P, -1.4, -1.4, 4.2), false); break;
    case 'hand':
      g.save(); g.translate(0.6, 1); g.rotate(0.38);
      F('#9eabe0', P => P.rect(-5, 5.6, 10, 7)); F('#c9d0f4', P => P.rect(-5.6, 3, 11.2, 3.4));
      F('#f4c9ae', P => { E(P, 0, -1.6, 5.4, 5.8); for (const [x, y, h] of [[-3.4, -6.4, 3.4], [-0.4, -7.8, 3.8], [2.7, -7, 3.6]]) E(P, x, y, 1.75, h); E(P, 5.4, -0.8, 1.7, 3.6, 0.65); });
      F('#e7b195', P => { E(P, -1.9, -7, 0.35, 2.4); E(P, 1.2, -7.2, 0.35, 2.4); }, false);
      g.restore(); if (treat) berry(3.4, -9.4, 3.9); break;
    case 'squirrel': g.save(); g.scale(0.92, 0.92); g.translate(0, 3); sh(true); drawTabHead(g, 'sq'); sh(false); g.restore(); break;
    case 'jay': g.save(); g.scale(0.8, 0.8); g.translate(-1, 2); sh(true); drawTabHead(g, 'jay'); sh(false); g.restore(); break;
    case 'alarm':
      F('#f5b067', P => { for (let i = 0; i <= 20; i++) { const a = -PI / 2 + i * PI / 10, r = i % 2 ? 7.2 : 11.4; if (i) P.lineTo(Math.cos(a) * r, Math.sin(a) * r); else P.moveTo(Math.cos(a) * r, Math.sin(a) * r); } P.closePath(); });
      F('#6a3d5e', P => { P.moveTo(-1.8, -6.6); P.lineTo(1.8, -6.6); P.lineTo(1, 2); P.lineTo(-1, 2); P.closePath(); thCirc(P, 0, 4.8, 1.7); }, false); break;
    case 'shiny': {
      const st = (P, x, y, r) => { P.moveTo(x, y - r); P.quadraticCurveTo(x + r * 0.16, y - r * 0.16, x + r, y); P.quadraticCurveTo(x + r * 0.16, y + r * 0.16, x, y + r); P.quadraticCurveTo(x - r * 0.16, y + r * 0.16, x - r, y); P.quadraticCurveTo(x - r * 0.16, y - r * 0.16, x, y - r); };
      F('#ecc155', P => st(P, -1.6, 1.4, 10.4)); F('#fbe6a2', P => st(P, -1.6, 1.4, 4.6), false); F('#7fb1e8', P => st(P, 7, -6.6, 4.6)); break; }
    case 'seeds':
      F('#f4c944', P => { for (let i = 0; i < 11; i++) { const a = i * TAU / 11; E(P, Math.cos(a) * 7.2, Math.sin(a) * 7.2, 3.6, 2, a); } });
      F('#9a6a50', P => thCirc(P, 0, 0, 5)); F('#7a4e3e', P => { thCirc(P, -1.8, -1.2, 0.9); thCirc(P, 1.4, -1.8, 0.9); thCirc(P, 0.2, 1.4, 0.9); thCirc(P, 2.2, 1.2, 0.8); thCirc(P, -2, 1.8, 0.8); }, false); break;
    case 'snow': // a chunky six-armed paper snowflake
      F('#a9cdee', P => { for (let i = 0; i < 6; i++) { const a = i * TAU / 6 - PI / 2, c = Math.cos(a), s = Math.sin(a); E(P, c * 5.6, s * 5.6, 5.6, 1.9, a); thCirc(P, c * 10.2, s * 10.2, 1.9); E(P, c * 7.4 - s * 2.4, s * 7.4 + c * 2.4, 2.2, 1.2, a + 1); E(P, c * 7.4 + s * 2.4, s * 7.4 - c * 2.4, 2.2, 1.2, a - 1); } });
      F('#e8f3fc', P => thCirc(P, 0, 0, 3.4), false); break;
    case 'blossom': // five pink petals round a gold eye
      F('#ea8aa3', P => { for (let i = 0; i < 5; i++) { const a = i * TAU / 5 - PI / 2; thCirc(P, Math.cos(a) * 5.8, Math.sin(a) * 5.8, 4.9); } });
      F('#f6bccb', P => { for (let i = 0; i < 5; i++) { const a = i * TAU / 5 - PI / 2; thCirc(P, Math.cos(a) * 5.4 - 0.8, Math.sin(a) * 5.4 - 0.8, 2.2); } }, false);
      F('#f2c26a', P => thCirc(P, 0, 0, 3), false); break;
    case 'leaf': // a turned leaf: a pointed oval with a paler half and a stalk
      F('#9a5a3a', P => { P.moveTo(5.6, 6); P.quadraticCurveTo(8.6, 8.2, 10.6, 11.2); P.lineTo(9.4, 11.8); P.quadraticCurveTo(7.6, 9, 5, 7); P.closePath(); }, false);
      F('#e3884a', P => { P.moveTo(-9.6, -9.4); P.quadraticCurveTo(-11, 3.6, 5.6, 6.6); P.quadraticCurveTo(7.4, -8.6, -9.6, -9.4); P.closePath(); });
      F('#f0aa62', P => { P.moveTo(-9.6, -9.4); P.quadraticCurveTo(-1.4, -6.6, 5.6, 6.6); P.quadraticCurveTo(-9.6, 1.8, -9.6, -9.4); P.closePath(); }, false); break;
    case 'note':
      F('#8a78d0', P => { E(P, -5.4, 6.4, 3.6, 2.7, -0.4); E(P, 5.2, 4.4, 3.6, 2.7, -0.4); P.moveTo(-3, 6.2); P.lineTo(-3, -7); P.lineTo(8.6, -9.4); P.lineTo(8.6, 4.2); P.lineTo(6.8, 4.2); P.lineTo(6.8, -5.6); P.lineTo(-1.2, -4); P.lineTo(-1.2, 6.2); P.closePath(); }); break;
  }
}
// where a bubble goes on screen: above the head (up and to one side) or, with no room above, beside it; inside the
// book's window, off the edge tabs, the other bubbles and the animal
function thPlace(B, H, hr, R, G, own, others, avoid) {
  const rx = R * 1.5, ry = R * 1.2, up = ry + R * 0.72 + hr * 0.25, C = [[1, R * 0.62, -up], [-1, -R * 0.62, -up], [1, rx + hr + R * 0.4, -R * 0.5], [-1, -(rx + hr + R * 0.4), -R * 0.5]], m = 5;
  let best = null, bs = 1e18;
  for (let i = 0; i < 4; i++) { const [sd, dx, dy] = C[i], cx = H[0] + dx, cy = H[1] + dy, x0 = cx - rx, x1 = cx + rx, y0 = cy - ry, y1 = cy + ry;
    const tp = Math.max(G.top(clamp(x0, G.x0, G.x1)), G.top(clamp(x1, G.x0, G.x1)), SAFE.t);
    const over = Math.max(0, G.x0 + m - x0) + Math.max(0, x1 - G.x1 + m) + Math.max(0, tp + m - y0) + Math.max(0, y1 - G.yb + m);
    const ov = r => Math.max(0, Math.min(x1, r[2]) - Math.max(x0, r[0])) * Math.max(0, Math.min(y1, r[3]) - Math.max(y0, r[1])) / (4 * rx * ry);
    let s = over * 40 + (i > 1 ? 30 : 0) + (B.side === i + 1 ? -25 : 0) + ov(own) * 500;
    for (const r of avoid) s += ov(r) * 700; for (const r of others) s += ov(r) * 300;
    if (s < bs) { bs = s; best = { cx, cy, i }; } }
  B.side = best.i + 1;
  const tp = Math.max(G.top(clamp(best.cx - rx, G.x0, G.x1)), G.top(clamp(best.cx + rx, G.x0, G.x1)), SAFE.t); /* still out of the window: slide it in */
  best.cx = clamp(best.cx, G.x0 + m + rx, G.x1 - m - rx); best.cy = clamp(best.cy, tp + m + ry, Math.max(tp + m + ry, G.yb - m - ry));
  return best;
}
const thPopK = u => u <= 0 ? 0 : u >= 1 ? 1 : 1 + 2.4 * Math.pow(u - 1, 3) + 1.4 * Math.pow(u - 1, 2); // a scale that overshoots a little (ease out back)
function thDraw(ctx) {
  const T = THINK; if (!T.list.length) return;
  const v = View, d = v.dpr, G = Indicator.geo(), R = Math.round(clamp(Math.min(14 + 12 * v.z, v.sh * 0.06, v.sw * 0.08), 18, 30));
  const scr = r => { const a = toScreen(r[0], r[1]), b = toScreen(r[2], r[3]); return [a[0], a[1], b[0], b[1]]; };
  const tabs = []; for (const k of Indicator.marks.values()) if (k.a > 0.02 && k.head) tabs.push([k.head[0] - 32, k.head[1] - 32, k.head[0] + 32, k.head[1] + 32]);
  const animals = T.list.length ? thAnimals().map(a => ({ key: a.key, r: scr(thGeom(a).box) })) : [];
  const placed = [];
  ctx.save(); try { ctx.setTransform(d, 0, 0, d, 0, 0); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
  for (const B of T.list) {
    const g = thGeom(B.a), hs = toScreen(g.x, g.y), hr = g.hr * v.z, H = [hs[0], hs[1] - g.top * v.z - 3];
    const inView = hs[0] > G.x0 && hs[0] < G.x1 && hs[1] < G.yb && hs[1] > G.top(clamp(hs[0], G.x0, G.x1)); B.hid = inView ? 0 : B.hid + W.fdt; if (!inView) continue;
    const own = scr(g.box), others = animals.filter(o => o.key !== B.a.key).map(o => o.r);
    const P = thPlace(B, H, hr, R, G, own, others, tabs.concat(placed)); placed.push([P.cx - R * 1.5, P.cy - R * 1.2, P.cx + R * 1.5, P.cy + R * 1.2]);
    // the pop: the little circles come up from the head one by one, then the cloud swells out past its size and settles;
    // going, the cloud goes first and the circles after it, back down to the head
    const a = B.age, o = B.out ? B.age - B.outAge : -1, bob = Math.sin(a * 2.3 + B.ph) * 1.3;
    const ks = o < 0 ? thPopK((a - 0.16) / 0.3) : Math.max(0, 1 - o / 0.16) * (1 + 0.08 * Math.sin(Math.min(1, o / 0.16) * PI));
    const cx = P.cx, cy = P.cy + bob, an = Math.atan2(H[1] - cy, H[0] - cx), bx = cx + Math.cos(an) * R * 1.02, by = cy + Math.sin(an) * R * 0.76, dd = dist(bx, by, H[0], H[1]); /* (the cloud's edge, toward the head) */
    const n = dd > R * 1.3 ? 3 : dd > R * 0.6 ? 2 : 1;
    ctx.shadowBlur = 0;
    for (let i = 0; i < n; i++) { const u = (i + 1) / (n + 1), t0 = 0.05 * i, kc = o < 0 ? thPopK((a - t0) / 0.16) : clamp(1 - (o - 0.1 - 0.06 * (n - 1 - i)) / 0.1), r = R * (0.1 + 0.055 * i * (3 / n)) * kc; if (r < 0.4) continue;
      const x = lerp(H[0], bx, u), y = lerp(H[1], by, u) + bob * u;
      ctx.shadowColor = TH_SH; ctx.shadowOffsetX = 1.2 * d; ctx.shadowOffsetY = 2.2 * d; ctx.fillStyle = TH_ROSE; ctx.beginPath(); ctx.arc(x, y, r + 1.3, 0, TAU); ctx.fill();
      ctx.shadowColor = 'rgba(0,0,0,0)'; ctx.fillStyle = TH_CREAM; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill(); }
    ctx.shadowColor = 'rgba(0,0,0,0)';
    if (ks > 0.01) { const s = thSprite(B.icon, B.treat, B.dream, R, d); ctx.save(); ctx.translate(cx, cy); if (Math.abs(ks - 1) > 0.002) ctx.scale(ks, ks); ctx.drawImage(s.c, -s.hw, -s.hh, s.hw * 2, s.hh * 2); ctx.restore(); }
  }
  } finally { ctx.restore(); }
}
// the hooks (render, step) call these; a bubble must never take the scene down with it
const Thoughts = {
  update(dt) { if (THINK.off) return; try { thUpdate(dt); } catch (err) { if (THINK.errs++ % 60 === 0) console.error('thoughts', err); if (THINK.errs > 300) THINK.off = true; } },
  draw(ctx) { if (THINK.off) return; try { thDraw(ctx); } catch (err) { if (THINK.errs++ % 60 === 0) console.error('thoughts', err); if (THINK.errs > 300) THINK.off = true; } },
  // for testing: make an animal think something now (key: 'main', 'sq', 'v12', ... as in the log)
  show(key, icon, o = {}) { const a = thAnimals().find(a => a.key === key); if (!a) return null; return thPop(a, { icon, treat: o.treat, dream: o.dream }, 'forced'); },
  what(key) { const a = thAnimals().find(a => a.key === key); return !a ? null : a.asleep ? 'asleep' : a.kind === 'jay' ? thJay(a.o) : a.kind === 'sq' ? thSq() : thVis(a.o); }, /* what it would think now */
  // the key beat of a little story (a pretend burial under a watcher's eyes, a cache found empty, giving way to a mob):
  // show it now, if that animal is in view, awake and not thinking something already, and the scene is not crowded
  moment(who, icon, why) { if (THINK.off || !who) return null; try { const T = THINK, A = thAnimals();
    const a = A.find(a => a.kind === 'jay' ? a.o === who || a.o.m === who : a.kind === 'sq' ? who === SQ || who === sqMind : a.o === who);
    if (!a || a.asleep || T.list.length >= 2 || T.list.some(B => B.a.key === a.key)) return null;
    const G = Indicator.geo(), g = thGeom(a), [sx, sy] = toScreen(g.x, g.y); if (sx < G.x0 + 8 || sx > G.x1 - 8 || sy > G.yb - 8 || sy < G.top(clamp(sx, G.x0, G.x1)) + 8) return null;
    const r = T.rec.get(a.key); if (r) { r.pend = null; r.cool = Math.max(r.cool, rnd(30, 60)); } T.gap = Math.max(T.gap, rnd(8, 14));
    return thPop(a, { icon }, 'moment / ' + why); } catch (err) { return null; } },
  S: THINK, icons: TH_ICONS, sprite: thSprite,
};
// ---- (emergent behaviour: the squirrel's, the visitors' new motives) ----
Object.assign(TH_SQ, { recache: 'walnut', followJay: 'jay', handWait: 'hand', freeze: 'alarm', scoldOwl: 'alarm' });
Object.assign(TH_VIS, { mobOwl: 'alarm' });
{ const T0 = thSq; thSq = function () { const L = T0(); if (sqMind && sqMind.task && sqMind.task.name === 'flee' && sqMind.fleeWho && sqMind.fleeWho !== 'bird') for (const t of L) if (t.icon === 'jay' && t.why.startsWith('task')) t.icon = 'alarm'; return L; }; } /* (fleeing the owl or on an alarm: not the jay) */
// ---- the jays' social life (15_social.js, 13_behaviors.js): what its new motives are about ----
Object.assign(TH_JAY, { recache: 'walnut', pilferJay: 'walnut', stealBack: 'walnut', supplant: 'jay', contest: 'jay', yieldFood: 'jay', falseAlarm: 'alarm', joinMob: 'alarm', joinFood: 'seeds', rejoin: 'heart' });
