// ---------- life in the east: what the new places do, and what the animals do with them ----------
// The birdbath holds water (rain fills it, sun and splashing empty it, and it is topped up each dawn); the feeder is
// filled with seed each dawn and emptied by whoever gets there; each sunflower head carries seed that grows back slowly;
// the oak drops acorns; ants run over the anthill by day.
// The jays now also: rub ants through their feathers at the anthill (anting), dust-bathe in the dry patch, drink and
// bathe at the birdbath, eat at the feeder (and see the squirrel off it), gather acorns (from the ground, or plucked from
// the oak) to eat or to bury, hover at the sunflowers for seed, walk the fence rail and keep watch from high points,
// and play with acorns and sticks, tossing and catching them.
// The squirrel crosses the pond on the stepping stones to raid the feeder, bury acorns all over the east meadow, drink
// at the birdbath, pull sunflower heads down to eat, and race along the fence.
// The small visitors feed at the feeder, drink and bathe at the birdbath, cling to the sunflowers, dust-bathe, and perch
// on the oak, the feeder roof and the fence.

OBJDEF.acorn = { r: 4.6, food: 0.24, edible: true, bounce: 0.3, fric: 0.6, float: true, mat: 'nut', weight: 0.6, taste: 'nut', name: 'acorn' };
FLOWER_LIST.push([4250, 22, 0, 0.05], [4290, 18, 1, -0.08], [4460, 26, 2, 0.06], [4512, 20, 0, -0.04], [4730, 24, 1, 0.1], [4772, 17, 0, -0.06], [5002, 28, 0, 0.04],
  [5042, 19, 2, -0.1], [5384, 23, 1, 0.07], [5592, 21, 0, -0.05], [5962, 26, 2, 0.08]);
MEADOWS.push([4230, 4340], [4430, 4570], [4680, 4850], [4960, 5090], [5350, 5440], [5560, 5615]);
{ const I0 = initGrass; initGrass = function () { I0(); const bare = x => x > SCN.dust.x0 - 12 && x < SCN.dust.x1 + 14 || Math.abs(x - SCN.ants.x) < SCN.ants.r * 0.75; for (const k of ['back', 'front', 'base']) GRASS[k] = GRASS[k].filter(b => !bare(b.x)); }; }

// ---- state ----
const EAST = {
  bath: { level: 0.9, ripT: 0 },
  feeder: { seeds: 26, max: 30 },
  sun: SCN.sunflowers.map(([x, h, lean], i) => ({ x, h, lean, ph: i * 1.31, b: 0, load: 0, stiff: 0.3, seeds: 16, max: 16, sun: true })),
  acornT: 25, regrowT: 0,
};
const bathWaterY = () => SCN.bath.rim + 9 - EAST.bath.level * 4.8;
const feederBusy = () => SQ && SQ.visible && SQ.loc && SQ.loc.k === 's' && SQ.loc.s === SURFMAP.feeder;
function eastUpdate(dt) {
  const B = EAST.bath, F = EAST.feeder;
  B.level = clamp(B.level + W.rain * dt / 120 - (W.sunUp ? 0.00022 * (0.4 + W.sunEl) : 0.00005) * dt);
  // someone comes out each morning to fill the feeder and top up the bath
  if (EAST.prevT !== undefined && EAST.prevT < 0.27 && W.dayT >= 0.27) { F.seeds = F.max; B.level = Math.max(B.level, 0.95); } EAST.prevT = W.dayT;
  EAST.regrowT -= dt; if (EAST.regrowT < 0) { EAST.regrowT = 70 / ECO.rate('sunseed'); /* (15n: seed ripens in warm sun) */ for (const s of EAST.sun) if (s.seeds < s.max) s.seeds++; }
  if (B.ripT > 0) B.ripT = Math.max(0, B.ripT - dt);
  for (const s of EAST.sun) { s.b = damp(s.b, 0, 3, dt); if (s.load && !VISITORS.some(v => v.perch && v.perch.flower === s) && !(W.t < (s.heldUntil || 0))) { s.load = damp(s.load, 0, 3, dt); if (Math.abs(s.load) < 0.01) s.load = 0; } }
  // acorns drop from the oak now and then
  EAST.acornT -= dt; if (EAST.acornT < 0) { EAST.acornT = rnd(50, 140) / ECO.rate('acorn'); /* (15n: the oak's good and poor spells) */
    if (W.night < 0.6 && OBJS.filter(o => o.type === 'acorn' && !o.cached).length < ECO.cap('acorn')) { const L = pick(OAK.crown); spawn('acorn', L[0] + rnd(-L[2], L[2]) * 0.6, L[1] + L[2] * 0.4); } }
}
function sunHead(s) { return flowerHead(s); }
function drawEast(ctx) {
  const v = View; if (v.cx + v.hw < 3600) return;
  // ants over the anthill
  if (W.night < 0.5 && SEASON.at('winter') < 0.5 /* (ants stay below ground in winter) */ && onScreen(SCN.ants.x, groundAt(SCN.ants.x), 60)) { const { x, r } = SCN.ants, gy = groundAt(x) + 3; ctx.fillStyle = '#5b3a44';
    for (let i = 0; i < 14; i++) { const u = (W.t * (0.05 + (i % 4) * 0.012) + i * 0.137) % 1, px = x - r + u * 2 * r * (i % 2 ? 1 : -1) + (i % 2 ? 0 : 2 * r), k = (px - x) / r, py = gy + 1 - ANT_H * Math.pow(Math.max(0, 1 - k * k), 0.75) * 0.97;
      ctx.beginPath(); ctx.ellipse(px, py, 1.3, 0.8, 0, 0, TAU); ctx.fill(); } }
  // water in the birdbath
  const B = EAST.bath; if (B.level > 0.03 && onScreen(SCN.bath.x, SCN.bath.rim, 80)) { const { x } = SCN.bath, y = bathWaterY(), w = 38 + B.level * 10;
    ctx.fillStyle = '#7ccfcb'; ctx.beginPath(); ctx.ellipse(x, y + 2, w, 5 + B.level * 1.6, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = '#c4ece4'; ctx.beginPath(); ctx.ellipse(x - 7, y + 0.6, w * 0.6, 1.7, 0, 0, TAU); ctx.fill();
    if (B.ripT > 0) { ctx.strokeStyle = `rgba(240,252,250,${Math.min(1, B.ripT)})`; ctx.lineWidth = 1.3; ctx.beginPath(); ctx.ellipse(x + Math.sin(W.t * 3) * 9, y + 1.5, (1.2 - B.ripT) * 24 + 4, 2.2, 0, 0, TAU); ctx.stroke(); } }
  // seed on the feeder's tray
  const F = EAST.feeder; if (F.seeds > 0 && onScreen(SCN.feeder.x, SCN.feeder.tray, 60)) { const { x, tray } = SCN.feeder, n = Math.ceil(F.seeds * 1.4);
    for (let i = 0; i < n; i++) { const u = (i * 0.618) % 1, sx = x - 30 + u * 60, h = Math.max(0, 1 - Math.abs(u - 0.5) * 2) * Math.min(7, F.seeds / 4), sy = tray - 1 - ((i * 0.381) % 1) * h;
      ctx.fillStyle = i % 3 ? '#e9c98f' : '#a77b5c'; ctx.beginPath(); ctx.ellipse(sx, sy, 1.7, 1.05, (i % 5) * 0.6, 0, TAU); ctx.fill(); } }
  // sunflowers
  for (let i = 0; i < EAST.sun.length; i++) { const s = EAST.sun[i]; if (!onScreen(s.x, groundAt(s.x) - s.h * 0.5, s.h + 40)) continue;
    let push = 0; for (const p of pushers) { const dx = s.x - p.x; if (Math.abs(dx) < p.r && p.y > groundAt(s.x) - s.h - 20) push += sign(dx) * p.s * (1 - Math.abs(dx) / p.r); } s.b = damp(s.b, clamp(push * 0.3, -0.4, 0.4), 6, W.fdt || 0.016);
    drawSunflower(ctx, s, SUN_LOOK[i % SUN_LOOK.length]);
  }
}
// how each sunflower is cut: [size of its head, how it faces: 0 full on, 1 or -1 turned three-quarters right or left, 2 nodding over]
const SUN_LOOK = [[1, 0], [1.15, 1], [0.85, 0], [1.2, 2], [0.9, -1], [1.05, 0]];
// a sunflower in card: a stalk that tapers as it climbs, broad leaves on stalks of their own, a ring of pointed petals
// round a flat seed disc (its paler middle shrinks as the seed is taken); turned or nodding heads show the green back
function drawSunflower(ctx, s, [sc, view]) {
  const by = groundAt(s.x) + 2, [hx, hy] = sunHead(s), a = Math.atan2(hx - s.x, by - hy), dir = view === -1 ? -1 : 1;
  const rot = view === 2 ? a * 0.5 + 1.45 : a * 0.6 + (view ? 0.12 * view : 0.15), sq = view === 2 ? 0.42 : view ? 0.56 : 1, R = 9 * sc;
  // where the stalk meets the head: the middle of the head, or (turned or nodding) the green back of it
  const cr = Math.cos(rot), sr = Math.sin(rot), lx = view ? -dir * R * 1.05 : 0, ax = hx + lx * cr, ay = hy + lx * sr;
  const c1 = view === 2 ? [(s.x + hx) / 2 - dir * 18 * sc, by - (by - hy) * 0.92] : [s.x + (hx - s.x) * 0.15, by - (by - hy) * 0.45], c2 = view === 2 ? [ax - dir * 16 * sc, ay - 40 * sc] : [ax - (hx - s.x) * 0.1, ay + (by - hy) * 0.2];
  const pts = [], ws = []; for (let k = 0; k <= 16; k++) { const t = k / 16, u = 1 - t; pts.push([u * u * u * s.x + 3 * u * u * t * c1[0] + 3 * u * t * t * c2[0] + t * t * t * ax, u * u * u * by + 3 * u * u * t * c1[1] + 3 * u * t * t * c2[1] + t * t * t * ay]); ws.push(lerp(5.6, 2.6, t) * sc); }
  const St = new Path2D(); ribbon(St, pts, ws, true);
  const L1 = new Path2D(), L2 = new Path2D();
  for (const [t, side, lk] of view === 2 ? [[0.26, -1, 1], [0.44, 1, 0.92]] : [[0.3, -1, 1], [0.5, 1, 0.92], [0.68, -1, 0.7]]) { const j = Math.round(t * 16), p = pts[j], q = pts[j + 1], up = Math.atan2(q[1] - p[1], q[0] - p[0]);
    const pa = up + side * 1.05, ex = p[0] + Math.cos(pa) * 7 * sc, ey = p[1] + Math.sin(pa) * 7 * sc; ribbon(St, [p, [ex, ey]], [2.2 * sc, 1.4 * sc], false);
    leafShape(side < 0 ? L1 : L2, ex, ey, 25 * sc * lk, 10.5 * sc * lk, pa + side * 1.05); }
  pfill(ctx, St, '#5fa48a', 0.35); pfill(ctx, L1, '#5aa58b', 0.35); pfill(ctx, L2, '#80c39d', 0.35);
  ctx.save(); ctx.translate(hx, hy); ctx.rotate(rot);
  if (view) { const K = new Path2D(), cx = -dir * R * 0.8; K.ellipse(cx, 0, R * 0.62, R * 1.1, 0, 0, TAU); for (let k = 0; k < 4; k++) { const aa = PI * (dir > 0 ? 1 : 0) + (k - 1.5) * 0.62; leafShape(K, cx, 0, R * 1.2, R * 0.38, aa); } pfill(ctx, K, '#6aae93', 0.4); ctx.translate(dir * R * 0.12, 0); }
  ctx.scale(sq, 1);
  const P1 = new Path2D(), P2 = new Path2D(); for (let k = 0; k < 12; k++) { const t = k / 12 * TAU; leafShape(P1, Math.cos(t) * R * 0.55, Math.sin(t) * R * 0.55, R * 1.3, R * 0.36, t); leafShape(P2, Math.cos(t + 0.26) * R * 0.5, Math.sin(t + 0.26) * R * 0.5, R * 0.95, R * 0.3, t + 0.26); }
  pfill(ctx, P1, '#f2b944', 0.4); ctx.fillStyle = '#fbd773'; ctx.fill(P2);
  const D = new Path2D(); D.arc(0, 0, R * 0.82, 0, TAU); pfill(ctx, D, '#9a6450', 0.3);
  const f = s.seeds / s.max; if (f > 0.05) { ctx.fillStyle = '#c38a66'; ctx.beginPath(); ctx.arc(-R * 0.1, -R * 0.1, R * (0.2 + 0.42 * f), 0, TAU); ctx.fill(); }
  ctx.restore();
}

// ---- where things are, for everyone ----
{ const S0 = spotList; spotList = function (kind) { const L = S0(kind), S = SURFMAP, along = (s, a = 0.15, b = 0.85) => ({ x: lerp(s.x0, s.x1, rnd(a, b)), surf: s });
  if (kind === 'rest' || kind === 'view') { for (const s of OAK.perches) L.push(along(s)); L.push(along(S.fence), along(S.roof, 0.3, 0.7)); }
  if (kind === 'sun') { L.push(along(S.fence), along(S.roof, 0.35, 0.65)); for (let i = 0; i < 2; i++) L.push({ x: rnd(4230, 5600), surf: GROUND }); }
  if (kind === 'roost' || kind === 'shelter') for (const s of OAK.perches) L.push({ x: clamp(kind === 'roost' ? OAK.x : OAK.x + rnd(-150, 150), s.x0 + 6, s.x1 - 6), surf: s }); // in close to the trunk, under the leaves
  return L.filter(p => standable(p.x, p.surf)); }; }
{ const V0 = visitorSpots; visitorSpots = function (kind) { const L = V0(kind), S = SURFMAP; const on = (s, x) => { if (s && x >= s.x0 + 2 && x <= s.x1 - 2 && standable(x, s)) L.push({ surf: s, x }); };
  if (kind === 'high') { for (const s of OAK.perches) { on(s, s.x0 + 12); on(s, s.x1 - 12); } on(S.roof, SCN.feeder.x - 14); on(S.roof, SCN.feeder.x + 14); for (const x of SCN.fence.posts.slice(0, 4)) on(S.fence, x); }
  if (kind === 'low') { for (const s of EAST.sun) L.push({ flower: s }); on(S.fence, 5680); on(S.fence, 5840); for (let i = 0; i < 2; i++) on(GROUND, rnd(4230, 5600)); }
  if (kind === 'brush') { on(S.fence, 5660); on(S.fence, 5760); for (const x of [4300, 4480, 5400, 5580]) on(GROUND, x); }
  return L; }; }
const nearFactor = (m, x) => 0.15 + 0.85 * m.near(x, 1300); // a place across the world is seldom worth the trip
const dryDay = () => W.rain < 0.05 && W.night < 0.3;

// ---- the jays ----
// hover beside a point (a sunflower head, a spot in the oak) and work at it with the bill: fn(t) runs each frame, returns true to stop
Mind.prototype.hoverAt = function* (x, y, dur, fn) { // x may be a function giving the point [x, y] now, for something that moves
  const at = typeof x === 'function' ? x : () => [x, y], p0 = at(), b = this.b, dir = p0[0] < b.x ? -1 : 1, fly = new Fly(b, p0[0] - dir * 24, null, { ty: p0[1] + 22, hoverT: dur, air: !b.grounded });
  yield* this.freeAction(); b.action = fly; while (!fly.done && fly.ph !== 'hover') yield;
  const t0 = this.t; while (!fly.done && this.t - t0 < dur) { const p = at(); b.F = sign(p[0] - b.cx) || b.F; b.reach = p; if (fn && fn(this.t - t0)) break; yield; }
  b.reach = null; if (fly.ph === 'hover') fly.o.hoverT = 0; while (!fly.done) yield;
};
const eastG = {
  // splashing in the birdbath: like bathing at the pond's edge, in a bowl of water
  bowl(y) { let next = 0; return { name: 'bathe', dur: rnd(2, 3), fn(b, u, T, dt) {
    const k = Math.sin(b.t * 15); T.crouch = 1; T.ba = -0.05 + Math.sin(b.t * 6) * 0.12; T.foldN = T.foldF = 0.35; T.flapN = T.flapF = -0.4 + k * 0.6; T.out = 0.6; T.tailSp = 0.6; T.tailA = 0.25 + k * 0.1; T.fluff = 0.7; T.neck = 0.2; T.lid = 0.5;
    T.headWorld = [b.x + b.F * 12, y - 2 + Math.sin(b.t * 5) * 4];
    next -= dt; if (next < 0) { next = rnd(0.05, 0.14); Parts.add({ kind: 'drop', x: b.cx + rnd(-22, 22), y: y - 3, vx: rnd(-120, 120), vy: rnd(-220, -70), life: 1.1, r: rnd(1, 1.8) }); EAST.bath.ripT = 1.2; EAST.bath.level = Math.max(0, EAST.bath.level - 0.004); if (chance(0.3)) Snd.burst(b.x, b.y, rnd(1400, 2800), 1.2, 0.07, 0.1); }
    b.wet = Math.min(1, b.wet + dt * 0.5); } }; },
  // a dust bath: the same shuffling, fluffed and low, throwing up dust instead of water
  dust() { let next = 0; return { name: 'dust', dur: rnd(2.2, 3.4), fn(b, u, T, dt) {
    const k = Math.sin(b.t * 13); T.crouch = 1; T.ba = -0.08 + Math.sin(b.t * 5) * 0.14; T.foldN = T.foldF = 0.4; T.flapN = T.flapF = -0.35 + k * 0.55; T.out = 0.55; T.tailSp = 0.7; T.fluff = 1; T.neck = 0.1; T.lid = 0.6;
    T.headWorld = [b.x + b.F * 12, groundAt(b.x + b.F * 12) - 4 + Math.sin(b.t * 4) * 3];
    next -= dt; if (next < 0) { next = rnd(0.06, 0.16); Parts.add({ kind: 'puff', x: b.x + rnd(-16, 16), y: groundAt(b.x) - rnd(2, 8), vx: rnd(-40, 40), vy: rnd(-40, -10), life: rnd(0.8, 1.4), r: rnd(4, 8), c: '232,204,160' }); if (chance(0.25)) Snd.burst(b.x, b.y, rnd(2000, 4000), 0.8, 0.06, 0.05); }
    b.dusty = 1; } }; },
  // anting: an ant held in the bill, wiped along the underside of a half-opened wing, the tail swung round under the body
  ant() { return { name: 'ant', dur: rnd(1.6, 2.4), fn(b, u, T) { const k = Math.sin(u * PI * 5); T.crouch = 0.6; T.out = 0.5 + 0.3 * k; T.foldN = 0.55; T.droop = 0.5; T.tailA = -0.35; T.tailSp = 0.5; T.fluff = 0.6;
    T.headWorld = b.bodyToW(-4 + k * 6, 8); T.haOver = 1.2; T.lid = 0.4; } }; },
};
BEH({ name: 'anting', lock: 6, score: m => (!dryDay() || !W.sunUp || SEASON.at('winter') > 0.5 || m.e.fear > 0.3 || m.antT && m.t - m.antT < 700) ? null : { s: (0.1 + m.d.dirt * 0.5) * smoothstep(0.35, 0.9, W.sunEl) * nearFactor(m, SCN.ants.x) }, run: function* (m) { // a warm, still day's treat, now and then
  m.antT = m.t; const b = m.b, x = SCN.ants.x, side = b.x < x ? -1 : 1; yield* m.goTo(x + side * 34, GROUND); yield* m.face(x);
  m.lockGaze({ x, y: groundAt(x) - 10 }, 1.2, 2); yield* m.wait(rnd(0.6, 1.2));
  for (let i = 0; i < rndi(3, 6); i++) {
    yield* m.goTo(x + side * rnd(22, 30), GROUND, { walkMax: 40 }); yield* m.face(x);
    yield* m.peck(x + side * 14, groundAt(x + side * 14) - 6, 'soil', 0.3);
    yield* m.doG(eastG.ant()); if (chance(0.5)) yield* m.doG(G.preen(pick(['under', 'wing', 'flank'])));
    if (chance(0.3)) yield* m.doG(G.headshake ? G.headshake() : G.shake());
  }
  yield* m.doG(G.shake()); m.d.dirt = clamp(m.d.dirt - 0.35); m.e.content = clamp(m.e.content + 0.1);
  if (chance(0.4)) { const p = m.pickSpot('rest', p => -Math.abs(p.x - b.x) + rnd(0, 120)); yield* m.goTo(p.x, p.surf); yield* m.preenBout(rndi(2, 4)); }
} });
BEH({ name: 'dustbathe', lock: 6, score: m => (!dryDay() || m.b.wet > 0.2 || m.e.fear > 0.3) ? null : { s: (m.d.dirt * 0.5 + (W.sunUp ? 0.07 : 0)) * nearFactor(m, SCN.dust.x0) * (m.history.includes('dustbathe') ? 0.4 : 1) }, run: function* (m) {
  const b = m.b, x = rnd(SCN.dust.x0 + 18, SCN.dust.x1 - 18); yield* m.goTo(x, GROUND);
  m.lockGaze({ x: b.x + rnd(-200, 200), y: b.y - 80 }, 0.8, 2); yield* m.wait(rnd(0.4, 1));
  for (let i = 0; i < rndi(3, 5); i++) { yield* m.doG(eastG.dust()); yield* m.wait(rnd(0.3, 0.9)); if (m.e.fear > 0.4) break; }
  yield* m.doG(G.shake(true)); for (let i = 0; i < 6; i++) Parts.add({ kind: 'puff', x: b.cx + rnd(-14, 14), y: b.cy + rnd(-8, 8), vx: rnd(-30, 30), vy: rnd(-30, 0), life: 1.2, r: 6, c: '232,204,160' });
  m.d.dirt = clamp(m.d.dirt - 0.5); yield* m.preenBout(rndi(2, 4));
} });
BEH({ name: 'bathdrink', score: m => m.d.thirst > 0.25 && W.night < 0.7 && EAST.bath.level > 0.1 ? { s: m.d.thirst * 0.95 * (1 - m.e.fear) * (0.35 + 0.65 * m.near(SCN.bath.x, 1600)) } : null, run: function* (m) {
  const b = m.b, x = SCN.bath.x, side = b.x < x ? -1 : 1; yield* m.goTo(x + side * 44, SURFMAP.bath); yield* m.face(x);
  m.lockGaze({ x, y: bathWaterY() }, 0.8, 2); yield* m.wait(rnd(0.3, 0.7));
  for (let i = 0; i < rndi(1, 3); i++) { yield* m.doG(G.drink([b.x + b.F * 20, bathWaterY() + 1])); EAST.bath.ripT = 0.8; m.d.thirst = clamp(m.d.thirst - 0.3); }
  if (chance(0.4)) yield* m.doG(G.shake());
} });
BEH({ name: 'bathbathe', lock: 6, score: m => (W.night > 0.4 || W.rain > 0.4 || m.b.wet > 0.4 || EAST.bath.level < 0.3 || W.dayT > 0.74) ? null : { s: (m.d.dirt * 0.7 + (W.sunUp ? 0.08 : 0)) * (1 - m.e.fear) * (0.35 + 0.65 * m.near(SCN.bath.x, 1600)) * (m.history.includes('bathbathe') ? 0.5 : 1) }, run: function* (m) {
  const b = m.b, x = SCN.bath.x, side = b.x < x ? -1 : 1; yield* m.goTo(x + side * 44, SURFMAP.bath); yield* m.face(x);
  m.lockGaze({ x, y: bathWaterY() }, 1, 2); yield* m.wait(rnd(0.5, 1.2));
  yield* m.goTo(x + side * 6, SURFMAP.bath, { walkMax: 40 }); b.inWater = true; Snd.splash(b.x, b.y, 0.25);
  for (let i = 0; i < rndi(3, 5); i++) { yield* m.doG(eastG.bowl(bathWaterY())); yield* m.wait(rnd(0.3, 0.8)); m.lockGaze({ x: b.x + rnd(-200, 200), y: b.y - 80 }, 0.5, 2); if (m.e.fear > 0.45) break; }
  b.inWater = false; m.d.dirt = 0; b.wet = 1;
  yield* m.goTo(x + side * 46, SURFMAP.bath); yield* m.doG(G.shake(true)); yield* m.wait(0.3); yield* m.doG(G.shake(true));
  const p = m.pickSpot('sun', p => rnd(0, 200) - Math.abs(p.x - b.x) * 0.3); yield* m.goTo(p.x, p.surf); yield* m.preenBout(rndi(3, 5));
  if (W.sunUp && chance(0.5)) yield* m.doG(G.sunbathe(rnd(5, 9)));
} });
BEH({ name: 'feeder', lock: 4, score: m => (W.night > 0.6 || EAST.feeder.seeds < 2 || m.d.hunger < 0.12 || feederBusy()) ? null : { s: (m.d.hunger * 0.85 + 0.08) * (1 - m.e.fear) * nearFactor(m, SCN.feeder.x) * m.socPlaceK('feeder', SCN.feeder.x) }, run: function* (m) {
  // (what it knows of the feeder, and who is already on it, weigh in: a young bird learns it by watching its parents)
  const b = m.b, x = SCN.feeder.x, side = chance(0.5) ? -1 : 1; yield* m.goTo(x + side * 18, SURFMAP.feeder); yield* m.face(x);
  for (let i = 0; i < rndi(3, 7) && EAST.feeder.seeds > 0 && !feederBusy(); i++) {
    yield* m.peck(x + rnd(-10, 10), SCN.feeder.tray - 2, 'wood', 0.35); if (EAST.feeder.seeds <= 0) break; EAST.feeder.seeds--; if (i === 0) m.socAte('feeder', x, SCN.feeder.tray, EAST.feeder.seeds / EAST.feeder.max);
    if (chance(0.25)) Parts.add({ kind: 'crumb', x: x + rnd(-20, 20), y: SCN.feeder.tray, vx: rnd(-40, 40), vy: rnd(-40, 0), life: 1.5, c: '#e9c98f' }); // spilled, for the ground birds
    yield* m.doG(G.mandibulate(0.3)); yield* m.doG(G.swallow()); m.d.hunger = clamp(m.d.hunger - 0.05);
    if (chance(0.3)) { m.lockGaze({ x: b.x + rnd(-300, 300), y: b.y - rnd(0, 120) }, 0.6, 2); yield* m.wait(0.6); }
    if (m.d.hunger < 0.08) break;
  }
  m.e.content = clamp(m.e.content + 0.05);
} });
BEH({ name: 'shoofeeder', pri: 1, lock: 5, score: m => feederBusy() && W.night < 0.5 && Math.abs(m.b.x - SCN.feeder.x) < 1500 ? { s: 0.35 + m.e.anger * 0.4 + (m.P && m.P.bold || 0.5) * 0.2 } : null, run: function* (m) {
  // the squirrel is on the feeder: a jay scolds it from the roof and swoops at it until it goes
  const b = m.b, x = SCN.feeder.x; yield* m.goTo(x + (b.x < x ? -14 : 14), SURFMAP.roof);
  for (let i = 0; i < rndi(3, 6) && feederBusy(); i++) {
    m.lockGaze({ x: SQ.x, y: SQ.y - 10 }, 1.2, 3); m.say(chance(0.6) ? 'rattle' : 'squawk', { val: -0.5, aro: 0.9 }); yield* m.doG(G.threat ? G.threat() : G.wingflick()); yield* m.wait(rnd(0.4, 0.9));
    if (chance(0.5)) { yield* m.hoverAt(SQ.x, SQ.y - 20, 0.6); if (sqMind && sqMind.e) sqMind.e.fear = clamp(sqMind.e.fear + 0.25); yield* m.goTo(x + rnd(-14, 14), SURFMAP.roof); }
  }
  m.e.anger = clamp(m.e.anger - 0.2);
} });
BEH({ name: 'acorns', lock: 5, score: m => {
  if (W.night > 0.6 || m.e.fear > 0.4) return null; let o = null, ok = 0;
  for (const q of OBJS) { if (q.type !== 'acorn' || !hasFood(q) || q.inWater || !settled(q)) continue; const k = m.near(q.x, 700); if (k > ok) { ok = k; o = q; } }
  const s = (0.1 + m.d.hunger * 0.4 + (m.d.hunger < 0.3 ? 0.1 : 0)) * nearFactor(m, o && ok > m.near(OAK.x, 700) ? o.x : OAK.x) * (m.history.slice(-3).includes('acorns') ? 0.4 : 1);
  return { s, arg: o && ok > 0.2 ? o : null };
}, run: function* (m, o) {
  // jays are the oak's planters: they take acorns away and bury them, each in its own spot, and forget a good many.
  // A caching jay swallows two or three into its throat pouch, carries one more in the bill, and buries them one by one.
  const b = m.b;
  const getOne = function* (q) {
    if (q && !q.removed && !q.held && !q.cached && settled(q)) { yield* m.orient(q, null, 0.6); if (!(yield* m.fetch(q))) return false; return b.held === q; }
    const L = pick(OAK.crown), ax = L[0] + rnd(-0.4, 0.4) * L[2], ay = L[1] + L[2] * rnd(0.1, 0.5); let got = null;
    yield* m.hoverAt(ax, ay, 1.2, t => { if (t > 0.45 && !got) { got = spawn('acorn', ax, ay); b.grab(got); Snd.pluck(ax, ay); return true; } });
    if (!b.held) return false; const p = m.pickSpot('rest', p => -dist(p.x, p.surf.top(p.x), b.x, b.y) * 1.5 + (inLeaves(p.surf) ? 60 : 0) + rnd(0, 60)); yield* m.goTo(p.x, p.surf); return !!b.held;
  };
  if (!(yield* getOne(o)) || !b.held || b.held.type !== 'acorn') return;
  if (m.d.hunger > 0.45 || m.role === 'juv') { yield* m.eatHeld(); return; } // (the young don't bury yet)
  let pouch = 0; const want = rndi(0, 3);
  while (pouch < want && b.held && b.held.type === 'acorn' && m.e.fear < 0.3) { // gulp it into the pouch, then fetch another
    const a = b.held; yield* m.doG(G.mandibulate(0.3)); yield* m.doG(G.swallow()); if (b.held !== a) break; b.held = null; a.held = null; removeObj(a); pouch++;
    let q = null, qd = 260; for (const c of OBJS) { if (c.type === 'acorn' && hasFood(c) && !c.inWater && settled(c) && Math.abs(c.x - b.x) < qd) { qd = Math.abs(c.x - b.x); q = c; } }
    if (!(yield* getOne(q))) break;
  }
  if (b.held && b.held.type === 'acorn') yield* m.cacheHeld();
  while (pouch > 0 && m.e.fear < 0.4) { // bring each one up again and bury it a little way from the last
    pouch--; if (!b.grounded || b.held) break; yield* m.doG(G.swallow()); const [bx, by] = b.beakPoint(0.8); b.grab(spawn('acorn', bx, by)); yield* m.wait(rnd(0.2, 0.5));
    yield* m.cacheHeld(250);
  }
  if (pouch > 0) m.d.hunger = clamp(m.d.hunger - 0.1 * pouch); // whatever is left in the pouch gets eaten
} });
BEH({ name: 'sunflower', lock: 4, score: m => {
  if (W.night > 0.6 || m.d.hunger < 0.1) return null; const ripe = EAST.sun.filter(s => s.seeds > 3); if (!ripe.length) return null;
  return { s: (m.d.hunger * 0.6 + 0.07) * (1 - m.e.fear) * nearFactor(m, 5220) * m.socPlaceK('sunflower', 5220), arg: pick(ripe) };
}, run: function* (m, s) {
  const b = m.b; let n = rndi(1, 3);
  while (n-- > 0 && s.seeds > 0) { const [hx, hy] = sunHead(s); let took = 0; // (a jay is too heavy to cling to the head for long: a brief flutter at it for a few seeds, then off to a perch to eat them)
    yield* m.hoverAt(() => sunHead(s), 0, 1.1, t => { s.load = clamp((s.load || 0) + (W.fdt || 0.016) * 0.6 * sign(b.cx - hx), -0.8, 0.8); s.heldUntil = W.t + 0.25; if (t > took * 0.45 + 0.35 && took < 3 && s.seeds > 0) { took++; s.seeds--; Snd.peck(hx, hy, 'soft', 0.3); Parts.add({ kind: 'crumb', x: hx, y: hy + 6, vx: rnd(-30, 30), vy: rnd(-20, 20), life: 1, c: '#c99068' }); } return false; });
    m.d.hunger = clamp(m.d.hunger - 0.04 * took); if (took && n === 0 || took && chance(0.3)) m.socAte('sunflower', hx, hy, EAST.sun.reduce((a, q) => a + q.seeds / q.max, 0) / EAST.sun.length);
    const p = m.pickSpot('rest', p => -dist(p.x, p.surf.top(p.x), b.x, b.y) + rnd(0, 80)); yield* m.goTo(p.x, p.surf); yield* m.doG(G.mandibulate(0.4)); yield* m.doG(G.swallow());
  }
} });
BEH({ name: 'patrol', lock: 5, score: m => (W.night > 0.5 || m.e.fear > 0.4) ? null : { s: (0.09 + m.d.explore * 0.25 + m.e.curious * 0.06) * (m.history.slice(-4).includes('patrol') ? 0.3 : 1) * nearFactor(m, 4800) }, run: function* (m) {
  // walk the fence rail from end to end, or keep watch from a high point (the oak's crown, the feeder roof), calling now and then
  const b = m.b;
  if (chance(0.55)) { const F = SURFMAP.fence, dir = chance(0.5) ? 1 : -1; yield* m.goTo(dir > 0 ? F.x0 + 8 : F.x1 - 8, F);
    for (let i = 0; i < rndi(3, 6); i++) { const nx = clamp(b.x + dir * rnd(30, 70), F.x0 + 6, F.x1 - 6); yield* m.goTo(nx, F, { hop: chance(0.6) }); yield* m.wait(rnd(0.4, 1.4));
      m.lockGaze({ x: b.x + rnd(-400, 400), y: b.y - rnd(0, 150) }, 1, 2); yield* m.wait(rnd(0.5, 1)); if (chance(0.25)) m.say('contact', { val: 0.3, aro: 0.4 }); if (chance(0.2)) yield* m.doG(G.tailflick()); } }
  else { const tops = [...OAK.perches.slice(2).map(s => ({ x: lerp(s.x0, s.x1, rnd(0.3, 0.7)), surf: s })), { x: SCN.feeder.x + rnd(-8, 8), surf: SURFMAP.roof }, ...TREE.perches.slice(-2).map(s => ({ x: lerp(s.x0, s.x1, 0.5), surf: s }))];
    const p = pick(tops.filter(p => standable(p.x, p.surf))); if (!p) return; yield* m.goTo(p.x, p.surf);
    const e = m.t + rnd(8, 16); while (m.t < e) { m.lockGaze({ x: b.x + rnd(-700, 700), y: b.y + rnd(-100, 300) }, 1.2, 2); yield* m.wait(rnd(1, 2.2)); if (chance(0.2)) m.say(chance(0.5) ? 'contact' : 'query', { val: 0.2, aro: 0.5 }); if (chance(0.15)) b.turn(-b.F); if (m.e.fear > 0.4) break; } }
  m.d.explore = clamp(m.d.explore - 0.25);
} });
BEH({ name: 'playtoss', lock: 5, score: m => {
  if (W.night > 0.5 || m.e.fear > 0.2 || m.d.hunger > 0.6) return null;
  const toy = OBJS.find(o => !o.held && !o.cached && !o.inJar && !o.bush && !o.removed && !o.def.alive && !o.inWater && (o.type === 'acorn' || o.type === 'stick' || o.type === 'leaf' || o.type === 'feather') && dist(o.x, o.y, m.b.x, m.b.y) < 500);
  if (!toy) return null; const young = m.role === 'juv' ? 0.2 : 0; return { s: (0.05 + m.e.content * 0.1 + young) * (m.history.slice(-3).includes('playtoss') ? 0.3 : 1), arg: toy };
}, run: function* (m, o) {
  // pick it up, toss it, pounce on it, toss it again
  const b = m.b; m.e.joy = clamp(m.e.joy + 0.1);
  for (let i = 0; i < rndi(2, 4); i++) { if (o.removed || o.cached) return; if (!(yield* m.fetch(o))) return; if (chance(0.3)) yield* m.doG(G.headshake ? G.headshake() : G.bob());
    yield* m.toss(); yield* m.wait(rnd(0.3, 0.8)); if (chance(0.3)) m.say('tuk', { val: 0.5, aro: 0.6 }); }
  if (b.held) yield* m.dropHere();
} });

// ---- the squirrel ----
SQBEH({ name: 'feeder', busy: true, lock: 6, score: m => (W.night > 0.5 || EAST.feeder.seeds < 3 || m.e.fear > 0.35 + m.scarce * 0.2 || m.d.hunger < 0.15) ? null : { s: (m.d.hunger * 0.7 + 0.05 + (W.dayT < 0.42 ? 0.12 : 0)) * (1 + m.scarce * 0.7) * (m.side ? 1 : Math.max(0.3 * smoothstep(40, 160, m.t - m.crossT), m.sideK(SCN.feeder.x))) }, run: function* (m) {
  // up onto the feeder's tray in one leap; sit and stuff its cheeks until the seed is gone or it is driven off
  const q = m.q, F = SURFMAP.feeder; if (!(yield* m.goTo({ k: 's', s: F, x: SCN.feeder.x + rnd(-6, 6) }))) return;
  m.say('squeak'); const e = m.t + rnd(10, 22);
  const bold = m.scarce; if (bold > 0.6) socCount('sq.feederLean'); /* (in lean times it holds the feeder harder) */
  while (m.t < e && EAST.feeder.seeds > 0 && m.e.fear < 0.55 + bold * 0.25 && q.loc.s === F) {
    // a jay coming in at it: a squirrel holds a feeder it has found against jays, with a feint at the bird and a burst of chatter
    if (m.bird.seen && m.bird.d < 110 && m.t - (m.lungeT || -9) > 2.5 && (bird.mode === 'fly' || m.bird.appr > 30)) {
      m.lungeT = m.t; m.lockGaze('bird', 1.2, 3); yield* m.face(bird.cx); m.say('chatter', { dur: rnd(0.5, 1) }); q.flick(1.2); yield* m.doG(SG.lunge());
      m.e.fear = Math.max(0, m.e.fear - m.P.bold * 0.25 - bold * 0.15); m.e.anger = clamp(m.e.anger + 0.15); { const f = typeof memberOf === 'function' && memberOf(bird); if (f) REL.add(m.q, jayKey(f), { fam: 0.03 }, 'held the feeder against it'); } continue;
    }
    yield* m.doG(SG.chew(rnd(0.9, 1.5))); EAST.feeder.seeds = Math.max(0, EAST.feeder.seeds - 2); m.d.hunger = clamp(m.d.hunger - 0.06);
    if (chance(0.5)) Parts.add({ kind: 'crumb', x: q.x + rnd(-14, 14), y: SCN.feeder.tray, vx: rnd(-50, 50), vy: rnd(-30, 10), life: 1.5, c: '#e9c98f' });
    if (chance(0.3)) { yield* m.doG(SG.alert(rnd(0.5, 1))); if (m.bird.seen && m.bird.d < 200) { m.say('chatter'); q.flick(0.9); } }
  }
  if (m.e.fear > 0.5) m.say('chatter');
} });
SQBEH({ name: 'acorn', busy: true, lock: 5, score: m => {
  if (m.e.fear > 0.45 || W.night > 0.6) return null; let best = null, bs = 0;
  for (const o of OBJS) { if (o.type !== 'acorn' || o.held || o.cached || o.inJar || o.removed || o.inWater || !m.objSurf(o)) continue;
    const d = dist(o.x, o.y, m.q.x, m.q.y), s = (m.d.hunger * 0.5 + m.d.hoard * 0.6 + 0.08) / (1 + d / 900) * m.sideK(o.x); if (s > bs) { bs = s; best = o; } }
  return best ? { s: bs, arg: best } : null;
}, run: function* (m, o) {
  // squirrels scatter-hoard: each acorn buried on its own, somewhere new
  m.lockGaze(o, 0.8, 2); yield* m.wait(rnd(0.2, 0.5)); if (!(yield* m.fetch(o))) return;
  if (m.d.hunger > 0.5) { yield* m.settleToEat(); yield* m.eatHeld(); } else yield* m.cacheHeld();
} });
SQBEH({ name: 'bathdrink', score: m => m.d.thirst > 0.3 && W.night < 0.6 && EAST.bath.level > 0.15 && m.side ? { s: m.d.thirst * 0.95 * (1 - m.e.fear) } : null, run: function* (m) {
  const q = m.q, B = SURFMAP.bath, x = SCN.bath.x + (q.x < SCN.bath.x ? -42 : 42); if (!(yield* m.goTo({ k: 's', s: B, x }))) return; yield* m.face(SCN.bath.x);
  q.drinkHD = 0.6; yield* m.doG(SG.drink(rnd(2, 3.5), bathWaterY() + 1)); EAST.bath.ripT = 0.8;
  m.d.thirst = 0; if (chance(0.5)) yield* m.doG(SG.groom(1));
} });
SQBEH({ name: 'sunflower', busy: true, lock: 5, score: m => {
  if (W.night > 0.5 || m.d.hunger < 0.2 || m.e.fear > 0.35) return null; const ripe = EAST.sun.filter(s => s.seeds > 4); if (!ripe.length) return null;
  return { s: (m.d.hunger * 0.55 + 0.04) * m.sideK(4000), arg: pick(ripe) };
}, run: function* (m, s) {
  // stand at the foot of the stalk and rear up against it: the head nods over and seed rains down, and it eats what falls
  const q = m.q; if (!(yield* m.goTo({ k: 's', s: GROUND, x: sqClampX(s.x - 26) }))) return; yield* m.face(s.x);
  const g = q.gesture('reach', 0.8, (q, u, T) => { T.tall = 1; T.paws = 0.8; }); while (!g.done) yield;
  s.heldUntil = W.t + 9; for (let k = 0; k < 30; k++) { s.load = damp(s.load || 0, -1.4, 4, W.fdt || 0.016); yield; } // (held for a while at most: if it is interrupted, the stalk springs back)
  for (let i = 0; i < rndi(2, 4) && s.seeds > 0 && m.e.fear < 0.5; i++) { const [hx, hy] = sunHead(s); for (let k = 0; k < 4; k++) Parts.add({ kind: 'crumb', x: hx + rnd(-8, 8), y: hy + 6, vx: rnd(-20, 20), vy: rnd(0, 30), life: 1.6, c: '#c99068' });
    yield* m.doG(SG.chew(rnd(1, 1.6))); s.seeds = Math.max(0, s.seeds - 2); m.d.hunger = clamp(m.d.hunger - 0.06); }
  s.heldUntil = 0; Sqs.rustle(s.x, groundAt(s.x) - 40, 0.6);
} });
SQBEH({ name: 'fencerun', busy: true, lock: 5, score: m => (W.night > 0.5 || W.rain > 0.3 || m.e.fear > 0.3 || m.d.hunger > 0.6) ? null : { s: m.d.play * m.P.play * 0.32 * (m.side ? 1 : 0.4 * m.sideK(SURFMAP.fence.x0)) }, run: function* (m) {
  // zoomies along the fence rail, end to end, with leaps on and off
  const q = m.q, F = SURFMAP.fence; m.e.joy = clamp(m.e.joy + 0.2);
  if (!(yield* m.goTo({ k: 's', s: F, x: F.x0 + 12 }, { fast: true }))) return;
  for (let i = 0; i < rndi(2, 4); i++) { if (!(yield* m.goTo({ k: 's', s: F, x: i % 2 ? F.x0 + 12 : F.x1 - 12 }, { fast: true }))) return; q.flick(0.8); if (chance(0.4)) m.say('squeak'); yield* m.doG(SG.hop()); }
  m.d.play = clamp(m.d.play - 0.5);
} });

// ---- the visitors ----
Visitor.prototype.freeX = function (s, xs) { const L = xs.filter(x => standable(x, s) && !this.crowded(x, s.top(x), 10) && !VISITORS.some(v => v !== this && v.mode === 'fly' && v.goal && v.goal.surf === s && Math.abs(v.goal.x - x) < 10)); return L.length ? pick(L) : null; }; // a place on a perch no one else has, or is flying to
Visitor.prototype.runFeeder = function* () {
  const F = SURFMAP.feeder; if (feederBusy()) return; const x = this.freeX(F, [-20, -10, 0, 10, 20].map(d => SCN.feeder.x + d + rnd(-2, 2))); if (x === null) return; if (!(yield* this.flyTo({ surf: F, x }))) return;
  for (let i = 0; i < rndi(3, 8) && EAST.feeder.seeds > 0 && !feederBusy(); i++) { yield* this.pecks(rndi(1, 3), SCN.feeder.x); if (chance(0.5) && EAST.feeder.seeds > 0) EAST.feeder.seeds--; if (chance(0.3)) yield* this.look(rnd(0.4, 1)); }
};
Visitor.prototype.runBath = function* () {
  const B = SURFMAP.bath, x0 = this.freeX(B, [-42, -30, 30, 42].map(d => SCN.bath.x + d)); if (x0 === null) return; const side = sign(x0 - SCN.bath.x); if (!(yield* this.flyTo({ surf: B, x: x0 }))) return; this.F = -side;
  for (let i = 0; i < rndi(2, 4); i++) { this.peck = 1; yield* this.wait(0.25); EAST.bath.ripT = 0.6; this.peck = -0.4; yield* this.wait(0.4); }
  if (chance(0.6) && EAST.bath.level > 0.3) { yield* this.hopTo(SCN.bath.x + side * 10); // in for a splash
    for (let i = 0; i < rndi(6, 12); i++) { this.wing = 0.6; this.puff = 1; Parts.add({ kind: 'drop', x: this.x + rnd(-6, 6), y: bathWaterY() - 2, vx: rnd(-90, 90), vy: rnd(-160, -60), life: 0.9, r: rnd(0.8, 1.4) }); EAST.bath.ripT = 1; yield* this.wait(rnd(0.08, 0.18)); }
    this.wing = 0; yield* this.hopTo(SCN.bath.x + side * 42); this.puff = 1; yield* this.look(rnd(0.3, 0.7));
    // wet through: off to cover close by, a shake, then a long preen
    const p = this.pickSpot(this.x, q => Math.abs(q[0] - this.x) < 400 && q[1] < groundAt(q[0]) - 10); if (p) yield* this.flyTo(p);
    for (let i = 0; i < 3; i++) { this.puff = 1; this.tailK = 1; yield* this.wait(0.1); this.puff = 0.2; yield* this.wait(0.07); } /* the shake: feathers fluffed out and snapped flat */
    for (let i = 0, n = rndi(4, 8); i < n; i++) { this.peck = chance(0.7) ? -0.7 : 0.3; this.puff = 0.7; yield* this.wait(rnd(0.35, 0.8)); if (chance(0.3)) yield* this.look(rnd(0.4, 0.9)); } }
};
Visitor.prototype.runSunflower = function* () {
  const L = EAST.sun.filter(s => s.seeds > 0 && !VISITORS.some(v => v !== this && (v.perch && v.perch.flower === s || v.mode === 'fly' && v.goal && v.goal.flower === s))); if (!L.length) return; const s = pick(L);
  if (!(yield* this.flyTo({ flower: s }))) return;
  for (let k = 0; k < rndi(4, 9) && s.seeds > 0; k++) { this.peck = 1; if (chance(0.35)) { s.seeds--; Parts.add({ kind: 'crumb', x: this.x + this.F * 4, y: this.y - 2, vx: rnd(-20, 20), vy: rnd(-30, 0), life: 0.8, c: '#c99068' }); } yield* this.wait(rnd(0.25, 0.5)); }
  if (chance(0.3 * vSongRate())) yield* this.sing();
};
Visitor.prototype.runDust = function* () {
  const x = rnd(SCN.dust.x0 + 12, SCN.dust.x1 - 12); if (!(yield* this.flyTo({ surf: GROUND, x }))) return;
  for (let i = 0; i < rndi(8, 16); i++) { this.wing = 0.5; this.puff = 1; if (chance(0.6)) Parts.add({ kind: 'puff', x: this.x + rnd(-6, 6), y: groundAt(this.x) - 3, vx: rnd(-30, 30), vy: rnd(-30, -10), life: 0.9, r: rnd(3, 5), c: '232,204,160' }); yield* this.wait(rnd(0.08, 0.2)); }
  this.wing = 0; yield* this.look(rnd(0.5, 1));
};
{ const D0 = Visitor.prototype.decide; Visitor.prototype.decide = function () {
  if (this.mode !== 'fly' && this.x > 3200 && !(this.stay < 0 || W.dayT > 0.73 || W.rain > 0.55 || this.fear > 0.9) && chance(0.4)) { // (east errands from the east only, and only to what is within its range)
    const sp = this.kind, r = Math.random(), near = x => Math.abs(x - this.x) < this.S.range, lead = this.flockLead();
    if (lead && sp === 'goldcap' && Math.abs(lead.x - this.x) > 200) return D0.call(this); // (a straggler first rejoins its flock)
    if (sp !== 'sootwing' && near(SCN.feeder.x) && EAST.feeder.seeds > 2 && !feederBusy() && r < 0.35) return this.start('feeder', this.runFeeder());
    if (r < 0.55 && near(SCN.bath.x) && EAST.bath.level > 0.15) return this.start('bath', this.runBath());
    if (sp === 'goldcap' && r < 0.85 && near(SCN.sunflowers[0][0])) return this.start('sunflower', this.runSunflower());
    if (sp === 'emberwren' && r < 0.8 && near(SCN.dust.x0) && dryDay()) return this.start('dust', this.runDust());
  }
  return D0.call(this);
}; }
