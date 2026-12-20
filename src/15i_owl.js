// ---------- the owl: a small round storybook owl that comes only at night ----------
// A little eared owl (a screech-owl's shape: round body, big round head with two ear tufts, a pale two-lobed face, big
// gold eyes) cut from a handful of flat cards: body, belly panel, two folded wings with bold bars, a short tail, the head,
// the tufts, the facial disc on its darker ruff, the eyes (gold card, plum pupil, one catchlight), a hooked beak and two
// feathered feet. In flight: a body, a big head, a fan of tail and two broad, rounded, barred wings.
// It drifts in silently from beyond the page after dusk, and through the night moves between the walnut's and the oak's
// limbs, the post and the fence: it sits still for long spells, swivels its head (in big quick turns, then holds), bobs
// it to judge a distance, blinks slowly, preens and ruffles, hoots softly now and then, and watches the ground: when
// something moves there (a beetle, a moth, or only a rustle in the grass) it drops onto it, mantles over it, and comes
// back up to a perch. Sleeping jays sleep on unless it comes right beside one (then one wakes with an alarm and a
// fluster, and the owl moves off); jays awake at first light mob it, and it slips away. It keeps its distance from the
// hand: it will sit and stare at one held still well away, but anything closer or quick and it is gone. It leaves before
// dawn. (It is a nightly visitor: nothing about it is saved; reopened mid-night, it simply flies in again.)
const OWL_C = { body: '#86604f', tuft: '#704c3f', wing: '#755346', bar: '#553a33', belly: '#e4cfb2', streak: '#93705e', disc: '#fbf1dd', ruff: '#5e3f37',
  iris: '#ffc83a', spot: '#f6e9d2', pupil: '#3a2a40', glint: '#fffaf0', beak: '#8f6a48', foot: '#ead7b8', talon: '#4a3640', under: '#e9d8bc', lid: '#a8877a', throat: '#fbf4e4' };
const OWL_K = 1.18; // its size: a little smaller than a jay in life, but a storybook owl holds its own on the page
const OWL = {
  here: false, gone: false, x: -500, y: 300, vx: 0, vy: 0, F: 1, mode: 'away', perch: null, task: null, taskName: '', t: 0, dt: 1 / 60,
  nightKey: null, next: 20, leaveT: 0.22, presentT: 0, awayN: 0, fear: 0, flushN: 0, mobbed: 0, used: [], log: [],
  // the pose (eased toward targets each frame)
  yaw: 0, yawT: 0, roll: 0, hdx: 0, hdy: 0, down: 0, downT: 0, lid: 0.3, lidT: 0.3, blink: 0, tuft: 0.4, tuftT: 0.4, thin: 0, thinT: 0, puff: 0, lean: 0, leanT: 0,
  preen: 0, preenT: 0, hoot: 0, open: [0, 0], openT: [0, 0], shake: 0, hop: 0, bob: 0, bobPh: 0,
  flapPh: 0, theta: 0.2, beats: 0, glideT: 0, legs: 0, pitch: 0, landT: 0, held: 0,
  look: null, lookUntil: 0,
  relId: 'owl', disc: 0, discT: 0, sigT: 0, early: false, catches: 0, strikes: 0,
};
const owlNote = s => { OWL.log.push((W.dayT * 24).toFixed(2) + 'h ' + s); if (OWL.log.length > 300) OWL.log.shift(); };
const owlHeadPt = () => OWL.mode === 'perch' ? [OWL.x + OWL.F * OWL_K, OWL.y - 36 * OWL_K] : [OWL.x + OWL.F * 11 * OWL_K, OWL.y - 26 * OWL_K];
const owlHead = () => ({ get x() { return owlHeadPt()[0]; }, get y() { return owlHeadPt()[1]; } });
const owlCanTarget = o => !o.removed && !o.held && !o.cached && !o.inJar && !o.bush && !sunk(o);
// where it likes to sit: the two trees' limbs, the post, the fence; the stump and the wall now and then
function owlSpots() {
  const L = [], add = (s, x, w = 1) => { if (s && x >= s.x0 + 8 && x <= s.x1 - 8 && standable(x, s)) L.push({ surf: s, x, w }); };
  for (const s of TREE.perches) for (const u of [0.25, 0.5, 0.75]) add(s, lerp(s.x0, s.x1, u + rnd(-0.08, 0.08)), 1.5);
  for (const s of OAK.perches) for (const u of [0.3, 0.6, 0.85]) add(s, lerp(s.x0, s.x1, u + rnd(-0.08, 0.08)), 1.1);
  const S = SURFMAP; add(S.post, 3205, 1.6);
  if (S.fence) for (const x of SCN.fence.posts.slice(0, 4)) add(S.fence, x + rnd(-6, 6), 0.9);
  add(S.stump, 990 + rnd(-8, 8), 0.5); if (S.wall) add(S.wall, rnd(3330, 3500), 0.45);
  return L;
}
function owlPickSpot(fn) {
  const O = OWL, far = chance(0.3); let best = null, bs = -1e9; /* (now and then it crosses the whole meadow) */
  for (const p of owlSpots()) { const y = p.surf.top(p.x); let s = rnd(0, 320) * p.w - (far ? 0 : Math.min(1500, Math.abs(p.x - O.x)) * 0.1);
    if (O.here && Math.abs(p.x - O.x) < 140 && Math.abs(y - O.y) < 80) { if (Math.abs(p.x - O.x) < 40) continue; s -= 250; } /* (a new place, not a shuffle along the same limb) */
    if (O.used.includes(p.surf.id)) s -= 140;
    s += owlPlaceSense(p.x, y);
    for (const f of FLOCK) { const d = dist(f.b.cx, f.b.cy, p.x, y - 20); if (d < 120) s -= 900; else if (d < 220) s -= 200; }
    if (NEST && NEST.surf && dist(p.x, y, NEST.x, NEST.y) < 150) s -= 700;
    if (Hand.present && dist(Hand.x, Hand.y, p.x, y) < 300) s -= 1200;
    if (SQ && SQ.visible && SQ.loc && SQ.loc.k !== 'd' && dist(SQ.x, SQ.y, p.x, y) < 160) s -= 600;
    if (fn) s += fn(p, y);
    if (s > bs) { bs = s; best = p; } }
  return best;
}
const owlNight = () => W.dayT > (OWL.early ? 0.762 : 0.8) || W.dayT < OWL.leaveT;
// ---- comings and goings ----
function owlArrive() {
  const O = OWL, p = owlPickSpot((p, y) => (Math.abs(p.x - View.cx) < View.hw * 2.5 ? 160 : 0)); if (!p) { O.next = 20; return; } /* (it comes in somewhere you can see it, as a rule) */
  const px = p.x, py = p.surf.top(px), v = View; let side = chance(0.5) ? -1 : 1;
  let x = px + side * rnd(500, 800); if (x < -100 || x > W.w + 100) { side = -side; x = px + side * rnd(500, 800); }
  let y = Math.min(rnd(260, 420), py - 140);
  if (onScreen(x, y, 90)) { const ex = side > 0 ? v.cx + v.hw + 110 : v.cx - v.hw - 110; if (Math.abs(ex - px) < 1300) x = ex; else y = rnd(40, 100); } /* from beyond the edge of the view */
  Object.assign(O, { here: true, mode: 'fly', perch: null, x, y, vx: -side * 60, vy: 10, F: -side, fear: 0, flushN: 0, mobbed: 0, presentT: 0, disc: 0, stayFor: rnd(900, 3600) * (0.6 + owlPreyLevel() * 0.8) * seasonK('owl'), theta: 0.2, beats: 0, glideT: 0, legs: 0, pitch: 0, held: 0, task: null, taskName: '' });
  O.start('arrive', owlRunArrive(p)); owlNote('arrives, heading for ' + p.surf.id + ' x' + Math.round(px));
}
OWL.start = function (name, gen) { if (this.task) { try { this.task.return(); } catch (e) { } } this.taskName = name; this.task = gen; };
function owlUpdate(dt) {
  const O = OWL; O.dt = dt; O.t += dt;
  const nid = W.dayT >= 0.5 ? W.day : W.day - 1; /* one night runs from evening to the next morning */
  if (nid !== O.nightKey) { O.nightKey = nid; O.gone = false; O.awayN = 0; O.next = rnd(10, 40); O.leaveT = chance(0.7) ? rnd(0.2, 0.235) : rnd(0.24, 0.262); /* some nights it lingers into the first light */
    O.early = chance(0.3 + 0.3 * (seasonK('owl') - 1)); O.catches = 0; O.strikes = 0; owlMemLoad(); { const M = owlMem(); M.nights = (Number.isFinite(M.nights) ? M.nights : 0) + 1; } } /* (some evenings it is out before dark) */
  if (!O.here) { if (owlNight() && !O.gone && W.rain < 0.75 && (W.night > 0.75 || O.early && W.dayT > 0.762)) { O.next -= dt; if (O.next < 0) owlArrive(); } return; }
  owlSocial(dt);
  O.presentT += dt; O.fear = Math.max(0, O.fear - dt * 0.08); O.mobbed = Math.max(0, O.mobbed - dt * 0.15);
  if (O.mode === 'perch' && O.perch) { const y = O.perch.surf.top(O.perch.x); if (y === null) O.start('move', owlRunMove()); else { O.x = O.perch.x; O.y = y; } }
  if (!owlNight() && O.taskName !== 'leave') { O.start('leave', owlRunLeave()); owlNote('first light: leaves'); }
  else if (O.taskName !== 'leave') owlSense(dt);
  if (O.task) { const cur = O.task; let r; try { r = cur.next(); } catch (e) { console.error('owl', e); r = { done: true }; } if (r.done && O.task === cur) { O.task = null; O.taskName = ''; } }
  if (!O.here) return;
  if (!O.task) owlDecide();
  owlPose(dt);
}
function owlDecide() {
  const O = OWL;
  if (O.mode !== 'perch') { const p = owlPickSpot(); if (p) O.start('move', owlRunFly(p)); else O.start('leave', owlRunLeave()); return; }
  // a long night is not spent on one branch: now and then it goes off beyond the page for a while (only on the real clock's long nights)
  if (W.realTime && O.presentT > O.stayFor && O.awayN < 6) { O.start('away', owlRunLeave(true)); owlNote('goes off for a while'); return; }
  const r = Math.random(), prey = owlPrey(), lvl = owlPreyLevel();
  if (W.night < 0.45 && W.dayT > 0.5) return O.start('sit', owlRunSit()); /* (out before dark: it sits tight until the light goes) */
  if (prey && r < 0.75) return O.start('hunt', owlRunHunt(prey));
  if (r < 0.2 + lvl * 0.2 && O.t - (O.huntT || -99) > 25 - lvl * 10) return O.start('hunt', owlRunHunt(null)); /* (more insects about: it watches the ground more) */
  if (r < 0.5 + (1 - lvl) * 0.15 && O.t - (O.movedT || 0) > 25 + lvl * 30) return O.start('move', owlRunMove()); /* (a poor place: it moves on sooner) */
  O.start('sit', owlRunSit());
}
// something to catch: a beetle on the ground or a moth in the air, below it and not too far
function owlPrey() {
  const O = OWL; let best = null, bd = 520;
  for (const o of OBJS) { if ((o.type !== 'beetle' && o.type !== 'moth') || !owlCanTarget(o) || o.y < O.y + 30) continue; const d = dist(o.x, o.y, O.x, O.y); if (d < bd && !(Hand.present && dist(Hand.x, Hand.y, o.x, o.y) < 200)) { bd = d; best = o; } }
  return best;
}
// ---- senses: the hand, the jays, the squirrel ----
function owlSense(dt) {
  const O = OWL, [hx, hy] = owlHeadPt();
  if (Hand.present && Hand.vis > 0.3) { const d = dist(Hand.x, Hand.y, hx, hy);
    if (O.taskName !== 'flush' && (d < 110 || (d < 260 && Hand.speed > 150) || (d < 180 && Hand.speed > 60))) { owlFlush(Hand.x, Hand.y, 'the hand'); return; }
    if (d < 420 && O.mode === 'perch') { O.look = { x: Hand.x, y: Hand.y }; O.lookUntil = O.t + 0.5; O.tuftT = 0.9; O.lidT = 0; } } /* it sits, and stares at it */
  // a sleeping jay sleeps on, unless the owl comes right beside it: then it wakes with a cry and a flurry, and the owl goes
  for (const f of FLOCK) { if (!f.m) continue; const m = f.m, d = dist(f.b.cx, f.b.cy, O.x, O.y - 20);
    if (d < (O.mode === 'perch' ? 58 : 36) && m.task && m.task.name === 'sleep' && f.b.sleeping > 0.5 && O.t - (f.owlT || -99) > 20) { f.owlT = O.t;
      m.wake(0.9); m.e.fear = clamp(m.e.fear + 0.5); m.say('alarm', { val: -0.8, aro: 1 }, { n: 2 }); m.flinch(0.8, O.x, O.y - 20); m.lockGaze(owlHead(), 4, 3);
      SIG.emit('alarm', f.b.cx, f.b.cy, f.b, { about: 'owl', s: 1, life: 6 }); socCount('owl.wokeJay');
      owlNote('came too close to a sleeping jay: alarm'); if (O.taskName !== 'flush') owlFlush(f.b.cx, f.b.cy, 'the jay'); return; } }
  if (SQ && SQ.visible && SQ.loc && SQ.loc.k !== 'd' && dist(SQ.x, SQ.y, O.x, O.y) < 70 && O.taskName !== 'flush') { owlFlush(SQ.x, SQ.y, 'the squirrel'); return; }
  if (O.mobbed > 9 && O.taskName !== 'flush') { owlNote('mobbed: leaves'); const dawn = W.dayT < 0.5; owlRemember(O.x, O.y, 1);
    socCount('owl.mobbedOut'); chronicle('the owl is mobbed off its perch at x=' + Math.round(O.x) + (O.perch ? ' (' + O.perch.surf.id + ')' : '') + ' at ' + (dawn ? 'dawn' : 'dusk') + ': it will avoid that spot');
    O.mobbed = 0; if (dawn) { O.gone = true; O.start('leave', owlRunLeave()); } else O.start('away', owlRunLeave(true)); } /* (at dusk it comes back later, elsewhere) */
}
function owlFlush(x, y, why) {
  const O = OWL; O.fear = clamp(O.fear + 0.5); O.flushN++; owlNote('flushed by ' + why);
  if (O.flushN >= 4) { O.start('away', owlRunLeave(true)); return; } /* pestered: away for a good while */
  O.start('flush', owlRunFlush(x, y));
}
// ---- the pose: eased toward its targets each frame; slow blinks; head turns are quick, then held ----
function owlPose(dt) {
  const O = OWL, perch = O.mode === 'perch';
  O.blink = Math.max(0, O.blink - dt);
  if (perch && O.blink <= 0 && chance(dt * 0.22)) O.blink = rnd(0.45, 0.8); /* a slow blink, now and then */
  const bk = O.blink > 0 ? Math.sin(clamp(1 - O.blink / 0.6) * PI) : 0;
  if (O.look && O.t < O.lookUntil) { const [hx, hy] = owlHeadPt(), dx = O.look.x - hx, dy = O.look.y - hy, a = Math.atan2(Math.abs(dx), 160);
    O.yawT = clamp(sign(dx) * O.F * a * 1.25, -1.2, 1.2) * (Math.abs(dx) < 40 ? 0.2 : 1); O.downT = clamp(dy / 260, -0.4, 1); }
  else if (O.look && O.t >= O.lookUntil) O.look = null;
  O.yaw = damp(O.yaw, O.yawT, 9, dt); O.down = damp(O.down, O.downT, 6, dt);
  O.lid = damp(O.lid, Math.max(O.lidT, bk), O.blink > 0 ? 7 : 3, dt);
  O.tuft = damp(O.tuft, O.tuftT, 4, dt); O.thin = damp(O.thin, O.thinT, 3, dt); O.lean = damp(O.lean, O.leanT, 4, dt); O.preen = damp(O.preen, O.preenT, 5, dt);
  O.puff = damp(O.puff, 0, 1.6, dt); O.shake = Math.max(0, O.shake - dt); O.hop = Math.max(0, O.hop - dt); O.hoot = damp(O.hoot, 0, 5, dt); O.landT = Math.max(0, O.landT - dt);
  for (let i = 0; i < 2; i++) O.open[i] = damp(O.open[i], O.openT[i], 6, dt);
  if (O.bob > 0) { O.bob -= dt; O.bobPh += dt * 2.6 * TAU; const k = Math.min(1, O.bob * 2); O.hdx = Math.cos(O.bobPh) * 2.6 * k; O.hdy = Math.sin(O.bobPh) * 1.8 * k - 0.6 * k; O.roll = Math.sin(O.bobPh) * 0.28 * k; }
  else { O.hdx = damp(O.hdx, 0, 6, dt); O.hdy = damp(O.hdy, 0, 6, dt); O.roll = damp(O.roll, 0, 6, dt); }
  if (!perch && O.landT <= 0) { O.yawT = 0.55; O.downT = 0.15; O.lidT = 0; O.tuftT = 0.1; }
}
// ---- small routines (generators, a step a frame) ----
function* owlWait(s) { const O = OWL, e = O.t + s; while (O.t < e) yield; }
// steer toward a point in slow, deep, silent wingbeats, with glides between (longer going down); true when there
function owlStepFly(tx, ty, o = {}) {
  const O = OWL, dt = O.dt, dx = tx - O.x, dy = ty - O.y, d = Math.hypot(dx, dy), sp = (o.speed || 175) * (O.fear > 0.4 ? 1.3 : 1);
  if (d < Math.max(2.5, sp * dt * 1.2)) { O.x = tx; O.y = ty; return true; }
  const arrive = o.land ? clamp(d / 110, 0.28, 1) : 1; let dvx = dx / d * sp * arrive, dvy = dy / d * sp * arrive;
  if (d > 260 && dy > -60 && !o.low) dvy -= 40; /* cruising, it keeps a little height in hand */
  O.vx = damp(O.vx, dvx, 3, dt); O.vy = damp(O.vy, dvy, 3, dt); O.x += O.vx * dt; O.y += O.vy * dt;
  const floor = Math.min(groundAt(O.x), isWater(O.x) ? W.waterY : 1e9) - 2; if (O.y > floor && ty < floor - 1) { O.y = floor; O.vy = Math.min(0, O.vy); }
  if (Math.abs(O.vx) > 14) O.F = sign(O.vx);
  const climbing = O.vy < -45, near = o.land && d < 90;
  // wingbeats: a burst of a few deep beats, then a glide on outstretched wings
  if (O.beats > 0 || climbing || near) { const ph0 = O.flapPh; O.flapPh += dt * (near ? 3.6 : 2.7); if (Math.floor(O.flapPh) > Math.floor(ph0)) O.beats--; O.theta = 0.25 + 0.9 * Math.cos(O.flapPh * TAU); if (O.beats <= 0 && !climbing && !near) O.glideT = rnd(0.5, 1.3) * (O.vy > 30 ? 1.8 : 1); }
  else { O.glideT -= dt; O.theta = damp(O.theta, 0.3, 5, dt); if (O.glideT <= 0) { O.beats = rndi(2, 5); O.flapPh = Math.ceil(O.flapPh); } }
  O.pitch = damp(O.pitch, near ? -0.9 * (1 - d / 90) : clamp(O.vy / 420, -0.3, 0.4), 5, dt); O.legs = damp(O.legs, near ? 1 : 0, 5, dt);
  if (near) O.theta = Math.max(O.theta, 0.75); /* braking: wings up and forward */
  return false;
}
function owlTakeoff() { const O = OWL; if (O.mode !== 'perch') return; O.mode = 'fly'; O.perch = null; O.vy = 35; O.vx = O.F * 50; O.beats = rndi(2, 3); /* (it drops off the perch into its first beats) */ O.glideT = 0; O.flapPh = 0.5; O.legs = 0.6; O.pitch = -0.4; O.landT = 0; }
function owlLand(p) { const O = OWL; O.mode = 'perch'; O.perch = { surf: p.surf, x: p.x }; O.vx = O.vy = 0; O.landT = 0.45; O.legs = 0; O.pitch = 0; O.puff = 0.6;
  O.used.push(p.surf.id); if (O.used.length > 3) O.used.shift(); pushers.push({ x: O.x, y: O.y, r: 18, s: 0.5 }); if (typeof jostleCrown === 'function' && inLeaves(p.surf)) jostleCrown(O.x, O.y, 0.25); }
// it flies low, below the line to where it is going, and swings up onto the perch at the end
function owlAim(p, y) { const O = OWL, dx = Math.abs(p.x - O.x), low = clamp((dx - 70) * 0.32, 0, 120) + (dx > 50 && dx < 240 ? 26 * Math.sin(PI * (dx - 50) / 190) : 0);
  return Math.min(y + low, Math.max(y, groundAt(O.x) - 45)); }
function* owlRunFly(p, o = {}) {
  const O = OWL; owlTakeoff(); const t0 = O.t;
  while (O.t - t0 < 40) { const y = p.surf.top(p.x); if (y === null) return false; const dx = Math.abs(p.x - O.x);
    if (owlStepFly(p.x, o.noSwoop ? y : owlAim(p, y), { land: dx < 120, speed: o.speed })) { owlLand(p); return true; } yield; }
  return false;
}
function* owlRunArrive(p) { const O = OWL; O.mode = 'fly'; const t0 = O.t; O.beats = 2;
  while (O.t - t0 < 50) { const y = p.surf.top(p.x), dx = Math.abs(p.x - O.x); if (owlStepFly(p.x, dx < 700 ? owlAim(p, y) : y - 40, { land: dx < 120 })) { owlLand(p); break; } yield; }
  if (O.mode !== 'perch') return; O.movedT = O.t; owlNote('lands on ' + p.surf.id);
  yield* owlWait(0.6); O.puff = 1; O.shake = 0.5; yield* owlWait(0.8); yield* owlLookRound(rnd(3, 6)); }
function* owlRunMove() { const O = OWL, p = owlPickSpot(); if (!p) return; owlNote('moves to ' + p.surf.id + ' x' + Math.round(p.x)); O.movedT = O.t; if (yield* owlRunFly(p)) { yield* owlWait(0.5); yield* owlLookRound(rnd(2, 5)); } }
function* owlRunFlush(fx, fy) {
  const O = OWL, away = sign(O.x - fx) || (chance(0.5) ? 1 : -1), p = owlPickSpot((p, y) => (sign(p.x - fx) === away ? 300 : -300) + Math.min(700, dist(p.x, y, fx, fy)) * 0.8);
  if (!p) { yield* owlRunLeave(true); return; }
  O.thinT = 0.8; O.tuftT = 1; yield* owlWait(rnd(0.1, 0.35)); O.thinT = 0; O.movedT = O.t; yield* owlRunFly(p, { speed: 230 });
  yield* owlWait(0.6); O.look = { x: fx, y: fy }; O.lookUntil = O.t + 3; yield* owlWait(rnd(2, 4)); }
// look about: big quick head turns, then long holds; a bob or two to fix the distance to something
function* owlLookRound(s) {
  const O = OWL, e = O.t + s;
  while (O.t < e) { const r = Math.random();
    if (r < 0.15) O.yawT = (chance(0.5) ? 1 : -1) * rnd(2.4, 2.9); /* right round, to look behind */
    else if (r < 0.65) O.yawT = rnd(-1.2, 1.2); else O.yawT = rnd(-0.25, 0.25); /* (or straight out of the page) */
    O.downT = chance(0.4) ? rnd(0.2, 0.9) : rnd(-0.2, 0.15); if (chance(0.2)) O.bob = rnd(0.8, 1.6);
    yield* owlWait(rnd(1.2, 4)); }
}
function* owlRunSit() { // a long, still spell on the perch
  const O = OWL, e = O.t + rnd(14, 40); O.lidT = rnd(0.25, 0.55); O.tuftT = rnd(0.3, 0.6); O.leanT = 0;
  while (O.t < e) { const r = Math.random(), pr = owlPrey();
    if (pr && chance(0.6)) { yield* owlRunHunt(pr); return; } /* something moving down there: that comes first */
    if (r < 0.3) yield* owlLookRound(rnd(3, 7));
    else if (r < 0.34) yield* owlPreen();
    else if (r < 0.42) { O.puff = 1; O.shake = 0.6; yield* owlWait(rnd(1.2, 2)); } /* a ruffle */
    else if (r < 0.42 + 0.16 * Math.min(1.8, seasonK('owl')) && O.t - (O.hootT || -99) > (O.hootGap || 30) && W.night > 0.4) yield* owlHootBout(); /* (in winter it calls more: 15p) */
    else if (r < 0.63) yield* owlStretch();
    else if (r < 0.655 && O.perch && O.perch.surf !== GROUND) { O.F = -O.F; O.hop = 0.25; owlNote('turns round'); yield* owlWait(rnd(2, 4)); }
    else { O.yawT = damp(O.yawT, 0, 1, 1); O.lidT = rnd(0.35, 0.75); yield* owlWait(rnd(3, 9)); } } /* still, eyes half shut */
}
function* owlPreen() { const O = OWL, side = chance(0.5) ? -1 : 1, e = O.t + rnd(2.5, 5); owlNote('preens');
  while (O.t < e) { O.preenT = 1; O.preenSide = side; O.yawT = side * 1.3; O.downT = 1; O.hdx = Math.sin(O.t * 9) * 1.2; yield; }
  O.preenT = 0; O.yawT = 0; O.downT = 0; O.puff = 0.8; O.shake = 0.4; yield* owlWait(0.6); }
function* owlStretch() { const O = OWL, i = chance(0.5) ? 0 : 1; O.openT[i] = 1; yield* owlWait(rnd(1, 1.8)); O.openT[i] = 0; yield* owlWait(0.6); }
function* owlHootBout() {
  const ok = seasonK('owl'); const O = OWL; O.hootT = O.t; O.hootGap = rnd(80, 240) / (ok * ok); const n = rndi(2, 4) + (ok > 1.5 ? rndi(0, 2) : 0), trill = chance(0.25); /* (a bout every few minutes; in winter, its courting season, far more often and longer: 15p) */ owlNote(trill ? 'trills' : 'hoots'); seasonTally('owl.hoot');
  SIG.emit('song', O.x, O.y - 30, O, { about: 'owl', s: 0.6, life: 8 });
  for (let i = 0; i < n; i++) { O.yawT = rnd(-0.6, 0.6); O.lidT = 0.2; const d = owlCall(trill ? 'trill' : 'hoot');
    const e = O.t + d; while (O.t < e) { O.hoot = 1; yield; } yield* owlWait(rnd(2.2, 4.5)); }
  for (const f of FLOCK) if (f.m && !(f.m.task && f.m.task.name === 'sleep') && dist(f.b.cx, f.b.cy, O.x, O.y) < 900) f.m.lockGaze(owlHead(), 2, 2); /* an awake jay turns to the sound */
}
// hunting: watch the ground, fix it with a bob or two, then drop onto it in a glide, feet first, wings raised; mantle
// over it a moment; then back up to a perch
function* owlRunHunt(prey) {
  const O = OWL; O.huntT = O.t; let tx, ty;
  if (!prey) { let bs = -1e9; const K = KNOW.m.owl; for (let k = 0; k < 12; k++) { const x = O.x + (chance(0.5) ? 1 : -1) * rnd(70, 380); if (x > 80 && x < W.w - 80 && standable(x, GROUND) && !isWater(x) && groundAt(x) > O.y + 50 && !(Hand.present && Math.abs(Hand.x - x) < 220) && !FLOCK.some(f => dist(f.b.cx, f.b.cy, x, groundAt(x)) < 120)) {
      let s = rnd(0, 1); if (K) for (const e of K) if (e.what === 'hunt' && Math.abs(e.x - x) < 80) s += e.v * 1.5; if (typeof ECO !== 'undefined' && ECO.on) s += clamp(ECO.stock('vole', x)) * 0.8; if (s > bs) { bs = s; tx = x; } } } /* (where it has caught things before; where the voles are) */
    if (tx === undefined) return; ty = groundAt(tx); if (bs > 1.2) socCount('owl.huntKnownSpot'); }
  const at = () => prey ? [prey.x, prey.y] : [tx, ty];
  owlNote(prey ? 'watches a ' + prey.type : 'watches the grass');
  // watching: the head turns down to it, steady; a couple of bobs
  O.leanT = 0.5; O.tuftT = 0.25; O.lidT = 0;
  for (let i = 0, n = rndi(2, 4); i < n; i++) { if (prey && !owlCanTarget(prey)) { O.leanT = 0; return; } O.look = { x: at()[0], y: at()[1] }; O.lookUntil = O.t + 3; if (chance(0.7)) O.bob = rnd(0.7, 1.3); yield* owlWait(rnd(1, 2.2)); }
  if (prey && !owlCanTarget(prey)) { O.leanT = 0; return; }
  if (!prey && chance(0.3)) { O.leanT = 0; O.look = null; owlNote('lets it go'); return; } /* nothing worth the drop */
  O.leanT = 0; owlTakeoff(); O.vx = sign(at()[0] - O.x) * 60; O.vy = 20; O.beats = 1; owlNote('drops on it'); O.strikes++;
  SIG.emit('hunt', at()[0], at()[1], O, { about: 'owl', s: 0.8, life: 8 });
  const t0 = O.t; let caught = false;
  while (O.t - t0 < 12) { const [px, py] = at(); const dd = dist(px, py, O.x, O.y);
    if (prey && prey.type === 'moth' && !prey.grounded && py < groundAt(px) - 10) { // a moth: taken in the air, in the feet
      if (owlStepFly(px, py, { speed: 200 })) { caught = true; break; } O.legs = dd < 60 ? 1 : O.legs; yield; continue; }
    if (owlStepFly(px, py - 1, { land: true, speed: 190, low: true })) { caught = true; break; } yield; }
  if (!caught) { const p = owlPickSpot(); if (p) yield* owlRunFly(p); return; }
  const moth = prey && prey.type === 'moth';
  if (!moth) { // on the ground: wings spread over it a moment
    O.mode = 'perch'; O.perch = { surf: GROUND, x: O.x }; O.landT = 0.3; O.legs = 0; O.pitch = 0; Snd.thud(O.x, O.y, 0.25);
    for (let i = 0; i < 4; i++) Parts.add({ kind: 'leaf', x: O.x + rnd(-10, 10), y: O.y - 2, vx: rnd(-40, 40), vy: -rnd(30, 70), a: rnd(TAU), av: rnd(-6, 6), ph: rnd(TAU), life: 3, c: pick(['#8a9a4a', '#a6b04a', '#9a8a40']) });
    O.openT = [1, 1]; O.leanT = 0.8; O.downT = 1; O.yawT = 0; yield* owlWait(rnd(1.2, 2.2)); }
  const got = prey ? owlCanTarget(prey) || prey.held === O : chance(typeof ECO !== 'undefined' && ECO.on ? 0.15 + 0.6 * clamp(ECO.stock('vole', O.x)) : 0.45); /* (something small in the grass: as likely as the voles are many there) */
  if (prey && got) removeObj(prey);
  O.openT = [0, 0]; O.leanT = 0;
  if (got) { O.held = 1; O.catches++; owlNote(prey ? 'catches the ' + prey.type : 'catches something small'); KNOW.note(O, 'hunt', O.x, groundAt(O.x), 0.7); socCount('owl.catch'); yield* owlWait(moth ? 0.2 : 0.7); }
  else { owlNote('misses'); KNOW.note(O, 'hunt', O.x, groundAt(O.x), -0.25); socCount('owl.miss'); if (!moth) { O.yawT = rnd(-1, 1); yield* owlWait(rnd(0.8, 1.5)); } }
  const p = owlPickSpot((p, y) => -Math.abs(p.x - O.x) * 0.5); if (!p) return;
  yield* owlRunFly(p); if (O.held) { yield* owlWait(rnd(0.6, 1.2)); O.held = 0; Snd.gulp(O.x, O.y - 30); O.puff = 0.7; yield* owlWait(0.6); }
  yield* owlLookRound(rnd(2, 4));
}
// away: up and over the trees, out of sight; for good at dawn, or for a while at night (back later)
function* owlRunLeave(back) {
  const O = OWL; if (O.mode === 'perch') owlTakeoff(); O.look = null;
  const v = View, onv = Math.abs(O.x - v.cx) < v.hw && Math.abs(O.y - v.cy) < v.hh, edge = Math.min(O.x, W.w - O.x) < 900 ? (O.x < W.w / 2 ? -1 : 1) : onv ? (O.x < v.cx ? -1 : 1) : (chance(0.5) ? -1 : 1);
  const tx = Math.min(O.x, W.w - O.x) < 900 ? (edge < 0 ? -160 : W.w + 160) : O.x + edge * rnd(700, 1000), ty = rnd(60, 160), t0 = O.t;
  while (O.t - t0 < 40) { if (owlStepFly(tx, ty, { speed: 190 })) break; if (O.y < 420 && dist(O.x, O.y, tx, ty) < 500 && !onScreen(O.x, O.y, 60)) break; yield; }
  O.here = false; O.mode = 'away'; O.task = null; O.taskName = ''; O.held = 0; owlMemSave();
  if (!(back && owlNight())) chronicle('the owl leaves for the ' + (W.dayT < 0.5 ? 'day' : 'night') + ': ' + O.catches + ' catches from ' + O.strikes + ' strikes');
  if (back && owlNight()) { O.awayN++; O.next = rnd(90, 300) * (W.realTime ? 1 : 0.25); owlNote('out of sight; back later'); } else { O.gone = true; owlNote('gone for the night'); }
}
// ---- what the owl learns and remembers: where it was mobbed (avoided for nights after; kept, lightly, between visits),
// where its strikes have paid (it perches above those places and watches them), how much there is to hunt; and the
// others' alarms and mobbing calls give it away: found, it moves on ----
function owlMem() { if (typeof MEM === 'undefined' || !MEM) return { mob: [], hunt: [] }; const o = MEM.owl && typeof MEM.owl === 'object' && !Array.isArray(MEM.owl) ? MEM.owl : (MEM.owl = {}); if (OWL.memOk === o) return o; OWL.memOk = o; /* (checked once a session) */
  if (!Array.isArray(o.mob)) o.mob = []; if (!Array.isArray(o.hunt)) o.hunt = []; o.mob = o.mob.filter(e => e && [e.x, e.y, e.w, e.n].every(Number.isFinite)).slice(-8); o.hunt = o.hunt.filter(e => Array.isArray(e) && e.length === 3 && e.every(Number.isFinite)).slice(-8); if (!Number.isFinite(o.nights)) o.nights = 0; return o; }
function owlRemember(x, y, w) { const M = owlMem(), n = M.nights || 0; let e = M.mob.find(e => dist(e.x, e.y, x, y) < 120); if (!e) { e = { x: Math.round(x), y: Math.round(y), w: 0, n }; M.mob.push(e); if (M.mob.length > 8) M.mob.shift(); } e.w = Math.min(2, e.w + w); e.n = n; }
function owlMemLoad() { if (OWL.memLoaded) return; OWL.memLoaded = true; for (const e of owlMem().hunt) KNOW.note(OWL, 'hunt', e[0], e[1], clamp(e[2], -1, 1) * 0.7 / 0.6, 'past'); }
function owlMemSave() { const M = owlMem(), K = (KNOW.m.owl || []).filter(e => e.what === 'hunt' && Math.abs(e.v) > 0.15).sort((a, b) => b.v - a.v).slice(0, 8); M.hunt = K.map(e => [Math.round(e.x), Math.round(e.y), +e.v.toFixed(2)]); }
function owlPlaceSense(x, y) { let s = 0; const n = owlMem().nights || 0;
  for (const e of owlMem().mob) if (dist(e.x, e.y, x, y) < 170) s -= 520 * e.w * Math.pow(0.75, Math.max(0, n - e.n)); /* (fading over the nights) */
  const K = KNOW.m.owl; if (K) for (const e of K) if (e.what === 'hunt' && Math.abs(e.x - x) < 260 && e.y > y) s += 160 * e.v;
  return s; }
// how much is about to hunt (0..1): the beetles and moths it can see, the insects on the wing, the ecology's word on it
function owlPreyLevel() { if (OWL.preyT > OWL.t) return OWL.prey || 0; OWL.preyT = OWL.t + 4; let n = 0; for (const o of OBJS) if ((o.type === 'beetle' || o.type === 'moth') && !o.removed) n++;
  try { n += Math.min(4, Ambient.critters().length * 0.3); } catch (e) { }
  let lv = clamp(n / 6); if (typeof ECO !== 'undefined' && ECO && ECO.on) try { const e = clamp(ECO.stock('insects', OWL.x) * 1.5) * 0.5 + clamp(ECO.stock('vole', OWL.x)) * 0.5; if (Number.isFinite(e)) lv = 0.4 * lv + 0.6 * e; } catch (e) { } /* (the insects and voles the ecology keeps in this stretch) */
  return OWL.prey = lv; }
// given away: others' alarms and scolding about it, near it, add up; past a point it slips off to somewhere far from them
function owlSocial(dt) { const O = OWL; O.discT -= dt; O.disc = Math.max(0, O.disc - dt * 0.04); if (O.discT > 0) return; O.discT = 0.5;
  let cx = 0, n = 0; for (const g of SIG.near(O.x, O.y - 20, 420, ['alarm', 'scold'], 2)) { if (g.t <= O.sigT || g.from === O || g.about !== 'owl') continue; O.disc += g.kind === 'scold' ? 0.5 : 0.8; cx += g.x; n++; }
  O.sigT = W.t;
  if (n && O.disc > 2.5 && O.mode === 'perch' && !['flush', 'leave', 'away'].includes(O.taskName) && O.t - (O.discMoveT || -99) > 30) { O.discMoveT = O.t; owlRemember(O.x, O.y, 0.5); socCount('owl.givenAway');
    chronicle('the owl, given away by the others\' alarms and scolding (' + O.disc.toFixed(1) + '), moves off from x=' + Math.round(O.x)); owlFlush(cx / n, O.y, 'the alarms'); } }

// ---- its voice: a soft, hollow hoot ('hoo, hoo-hoo-hooo'), or a gentle descending whinny; quiet, from wherever it sits ----
function owlCall(kind) {
  if (!Snd.ok) return kind === 'trill' ? 1.3 : 1.6;
  const [hx, hy] = owlHeadPt(), out = Snd.out(hx, hy, 0.5, 0.5), t = Snd.t() + 0.03, P = rnd(0.97, 1.03); let tt = 0;
  const H = (d, f, g) => Snd.syl(t + tt, { dur: d, f, wave: 'soft', formants: [[f[0], 1.5, 0.8], [f[0] * 2, 3, 0.15]], dry: 1, env: [0, 0.55, 1, 0.85, 0.4, 0], gain: g, vib: [5, 0.006] }, out);
  if (kind === 'trill') { const d = 1.2; Snd.syl(t, { dur: d, f: [760 * P, 720 * P, 640 * P, 560 * P, 520 * P], wave: 'soft', formants: [[680, 1.4, 0.8]], dry: 1, env: [0, 0.6, 1, 0.9, 0.7, 0.3, 0], gain: 0.22, vib: [14, 0.05] }, out); return d; }
  H(0.32, [470 * P, 480 * P, 455 * P], 0.3); tt += 0.62;
  if (chance(0.6)) { H(0.14, [455 * P, 465 * P], 0.22); tt += 0.22; H(0.14, [455 * P, 465 * P], 0.22); tt += 0.22; }
  H(0.7, [470 * P, 485 * P, 470 * P, 430 * P], 0.28); tt += 0.72;
  return tt;
}
// ---- the jays' side: awake at first light, they mob it ----
BEH({ name: 'mobOwl', pri: 2, lock: 6, score: m => {
  const O = OWL; if (!O.here || O.mode !== 'perch' || O.taskName === 'leave' || W.night > 0.55 || m.e.fear > 0.6 || (m.role === 'juv' && m.b.juv && m.b.juv.age < 0.5)) return null;
  const d = dist(m.b.cx, m.b.cy, O.x, O.y); if (d > (O.disc > 0.5 ? 900 : 380)) return null; /* (far off, only once the others have given it away) */
  return { s: 0.55 + m.P.bold * 0.3 - d / 2000 + Math.min(0.3, O.disc * 0.1) };
}, run: function* (m) {
  const b = m.b, O = OWL; m.lockGaze(owlHead(), 3, 2); m.say('kraa', { val: -0.6, aro: 0.9 }, { vol: 0.8 });
  const L = []; for (const s of [...TREE.perches, ...OAK.perches, SURFMAP.post, SURFMAP.fence, SURFMAP.wall]) { if (!s) continue; for (let i = 0; i < 4; i++) { const x = lerp(s.x0 + 6, s.x1 - 6, (i + 0.5) / 4); if (standable(x, s)) L.push({ x, surf: s }); } }
  let best = null, bs = -1e9; for (const p of L) { const s = -Math.abs(dist(p.x, p.surf.top(p.x), O.x, O.y) - 105) * 2 + rnd(0, 40); if (s > bs) { bs = s; best = p; } }
  if (best) yield* m.goTo(best.x, best.surf, { quick: true });
  const e = m.t + rnd(8, 14);
  socCount('owl.jayMob'); chronicle(jayKey(m.fm || { role: m.role || 'main', b }) + ' mobs the owl at x=' + Math.round(O.x) + (O.disc > 0.5 ? ' (others had found it)' : ''));
  while (m.t < e && O.here && O.taskName !== 'leave') { yield* m.face(O.x); m.lockGaze(owlHead(), 2, 2); b.sp.crest.kick(10); m.say(chance(0.6) ? 'kraa' : 'rattle', { val: -0.6, aro: 0.9 }, { vol: 0.8 }); SIG.emit('scold', b.cx, b.cy, b, { about: 'owl', s: 0.9, life: 6 });
    if (dist(b.cx, b.cy, O.x, O.y) < 260) { O.mobbed += 1.2; O.look = { x: b.cx, y: b.cy }; O.lookUntil = O.t + 1.5; O.thinT = Math.min(1, O.mobbed / 5); O.tuftT = 1; } yield* m.wait(rnd(0.7, 1.4)); }
} });
// ---- drawing ----
function drawOwlAll(ctx) {
  const O = OWL; if (!O.here || !onScreen(O.x, O.y - 20, 90)) return;
  const perch = O.mode === 'perch' && O.landT < 0.25;
  if (perch) drawBirdShadow(ctx, O.x, O.y, 0, 0.6); else { const s = supportBelow(O.x, O.y); drawBirdShadow(ctx, O.x, s.y, s.y - O.y, 0.9); }
  const K = OWL_K, box = perch ? [O.x - 50 * K, O.y - 74 * K, O.x + 50 * K, O.y + 12 * K] : [O.x - 78 * K, O.y - 92 * K, O.x + 78 * K, O.y + 46 * K];
  if (STORY.on) drawPuppet(ctx, ...box, g => drawOwl(g, O)); else drawOwl(storyCtx(ctx, PUP_O), O);
}
function drawOwl(g, O) {
  g.save(); g.translate(O.x, O.y); g.scale(OWL_K, OWL_K);
  if (O.mode === 'perch' && O.landT < 0.25) owlPerched(g, O); else { g.translate(0, -18); g.scale(O.F, 1); g.rotate(O.pitch); owlFlying(g, O, O.mode === 'perch' ? clamp(O.landT / 0.45) : 1); }
  g.restore();
}
const owlShade = (c, k) => shade(c, k);
// the head, at its own centre: tufts, the head card, the ruff and the two-lobed pale face, the eyes and the beak
function owlHeadDraw(g, O, r = 12.5, sh = false) {
  const C = OWL_C, s = Math.sin(O.yaw), c = Math.cos(O.yaw), as = Math.abs(s), fx = s * r * 0.3, fy = O.down * 2.6, tu = O.tuft, face = c > 0.12;
  const P = (col, f) => { g.fillStyle = col; g.beginPath(); f(); g.fill(); };
  for (const sd of [-1, 1]) { const bx = sd * r * 0.5 + fx * 0.35, tip = [sd * (r * 0.78 + tu * 1.5) + fx * 0.45, -r * 1.2 - tu * 5 + fy * 0.4]; /* the ear tufts */
    P(C.tuft, () => { g.moveTo(bx - sd * r * 0.32, -r * 0.62); g.lineTo(tip[0], tip[1]); g.lineTo(bx + sd * r * 0.34, -r * 0.42); g.closePath(); }); }
  if (sh) paperSh(g, 0.3); P(C.body, () => g.arc(0, 0, r, 0, TAU)); if (sh) paperSh(g, 0); /* (the head is a card of its own, over the body) */
  if (!face) return; /* the back of the head: plain card */
  // the face turns within the head (clipped to it): the near half of the disc grows, the far half narrows
  g.save(); g.beginPath(); g.arc(0, 0, r * 0.97, 0, TAU); g.clip();
  const w = 0.45 + 0.55 * c, cy = r * 0.08 + fy, lob = (sd, k) => { const nr = sd * s > 0, n = nr ? 1 : 1 - 0.3 * as; return [fx + sd * r * 0.37 * w * (nr ? 1 : 0.85), cy, r * k * n * (0.7 + 0.3 * c), r * k * n]; };
  P(C.ruff, () => { for (const sd of [-1, 1]) { const [x, y, rx, ry] = lob(sd, 0.6); g.moveTo(x + rx, y); g.ellipse(x, y, rx, ry, 0, 0, TAU); } });
  P(C.disc, () => { for (const sd of [-1, 1]) { const [x, y, rx, ry] = lob(sd, 0.5); g.moveTo(x + rx, y); g.ellipse(x, y, rx, ry, 0, 0, TAU); } });
  if (O.hoot > 0.05) P(C.throat, () => g.ellipse(fx * 0.8, r * 0.8 + fy * 0.5, r * 0.25 * O.hoot, r * 0.17 * O.hoot, 0, 0, TAU)); /* the pale throat swells as it hoots */
  const lid = clamp(O.lid);
  for (const sd of [-1, 1]) { const [x, y, rx, ry] = lob(sd, 0.29), ex = x + sd * 0.2 * w, ey = y - r * 0.02;
    if (lid > 0.86) { P(C.pupil, () => { g.moveTo(ex - rx * 0.85, ey - ry * 0.05); g.quadraticCurveTo(ex, ey + ry * 0.95, ex + rx * 0.85, ey - ry * 0.05); g.quadraticCurveTo(ex, ey + ry * 0.45, ex - rx * 0.85, ey - ry * 0.05); }); continue; } /* shut: a curve, as in a picture book */
    P(C.iris, () => g.ellipse(ex, ey, rx, ry, 0, 0, TAU));
    P(C.pupil, () => g.ellipse(ex, ey + ry * lid * 0.35, rx * 0.56, ry * 0.56 * (1 - lid * 0.4), 0, 0, TAU)); if (lid < 0.6) P(C.glint, () => g.arc(ex - rx * 0.2 * (O.F || 1), ey - ry * 0.24, ry * 0.2, 0, TAU));
    if (lid > 0.02) { g.save(); g.beginPath(); g.ellipse(ex, ey, rx * 1.04, ry * 1.04, 0, 0, TAU); g.clip(); P(C.lid, () => { g.moveTo(ex - rx * 1.2, ey - ry * 1.2); g.lineTo(ex + rx * 1.2, ey - ry * 1.2); g.lineTo(ex + rx * 1.2, ey - ry + 2 * ry * lid); g.quadraticCurveTo(ex, ey - ry + 2 * ry * lid + ry * 0.35, ex - rx * 1.2, ey - ry + 2 * ry * lid); g.closePath(); }); g.restore(); }
    if (OWL_SHINE) { const R = OWL_SHINE.g, ly = ey - ry + 2 * ry * lid; R.save(); R.shadowColor = 'rgba(0,0,0,0)'; /* the gold of the eye, catching the night's light (below the lid, round the pupil) */
      if (lid > 0.02) { R.beginPath(); R.moveTo(ex - rx * 1.2, ly); R.quadraticCurveTo(ex, ly + ry * 0.35, ex + rx * 1.2, ly); R.lineTo(ex + rx * 1.2, ey + ry * 1.2); R.lineTo(ex - rx * 1.2, ey + ry * 1.2); R.closePath(); R.clip(); }
      R.fillStyle = `rgba(255,186,64,${OWL_SHINE.k.toFixed(3)})`; R.beginPath(); R.ellipse(ex, ey, rx, ry, 0, 0, TAU); R.moveTo(ex + rx * 0.56, ey + ry * lid * 0.35); R.ellipse(ex, ey + ry * lid * 0.35, rx * 0.56, ry * 0.56 * (1 - lid * 0.4), 0, 0, TAU); R.fill('evenodd'); R.restore(); } }
  P(C.beak, () => { const bx = fx * 1.05, by = cy + r * 0.12; g.moveTo(bx - r * 0.12, by); g.lineTo(bx + r * 0.12, by); g.quadraticCurveTo(bx + r * 0.08, by + r * 0.3, bx + r * 0.02, by + r * 0.42); g.quadraticCurveTo(bx - r * 0.05, by + r * 0.26, bx - r * 0.12, by); });
  g.restore();
}
// perched: the feet at the origin, facing +x (scaled by F)
function owlPerched(g, O) {
  const C = OWL_C, F = O.F || 1, hopY = O.hop > 0 ? -Math.sin(O.hop / 0.25 * PI) * 5 : 0, sh = O.shake > 0 ? Math.sin(O.t * 60) * 1.2 * Math.min(1, O.shake * 3) : 0;
  const P = (col, f) => { g.fillStyle = col; g.beginPath(); f(); g.fill(); };
  g.save(); g.translate(0, hopY); g.scale(F, 1);
  // everything leans from the feet
  g.rotate(O.lean * 0.42); g.translate(sh, 0);
  const pf = 1 + O.puff * 0.13, tw = 1 - O.thin * 0.24, tl = 1 + O.thin * 0.1, rx = 12.6 * pf * tw, ry = 15.2 * (1 + O.puff * 0.05) * tl, cy = -16 * tl;
  // (its short tail hangs down behind the perch, out of sight)
  P(C.body, () => g.ellipse(0, cy, rx, ry, 0, 0, TAU));
  P(C.belly, () => g.ellipse(2 * tw, cy + 3 * tl, rx * 0.62, ry * 0.74, 0, 0, TAU));
  P(C.streak, () => { for (const [x, y] of [[-1.5, -6], [3.5, -4.5], [0.5, 1.5], [5, 3], [-2.5, 6.5], [2.5, 8]]) { const X = x * tw, Y = cy + 3 + y * tl; g.moveTo(X, Y - 2.4); g.quadraticCurveTo(X + 1.3, Y + 0.4, X, Y + 1.5); g.quadraticCurveTo(X - 1.3, Y + 0.4, X, Y - 2.4); } });
  // the wings, folded at its sides; opened out for a stretch or mantled over prey
  const wing = (sd, op) => { const sx = sd < 0 ? -rx * 0.46 : rx * 0.55, sy = cy - ry * 0.7, L = 25 * tl;
    g.save(); g.translate(sx, sy); g.rotate(sd < 0 ? op * 1.25 : -op * 1.15); g.scale(sd < 0 ? 1 : -0.62, 1 + op * 0.3); /* (the far wing, a narrow strip at its other side, mirrored) */
    const path = () => { g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(-rx * 0.8, 2, -rx * 0.7, L * 0.48); g.quadraticCurveTo(-rx * 0.6, L * 0.86, -rx * 0.26, L); g.quadraticCurveTo(rx * 0.12, L * 0.72, rx * 0.2, L * 0.38); g.quadraticCurveTo(rx * 0.22, 2, 0, 0); g.closePath(); };
    paperSh(g, 0.25); path(); g.fillStyle = C.wing; g.fill(); paperSh(g, 0);
    g.save(); path(); g.clip(); g.fillStyle = C.bar; g.beginPath(); for (const y of [0.62, 0.82]) { g.moveTo(-20, L * y - 3.2); g.lineTo(12, L * y - 0.6); g.lineTo(12, L * y + 1.6); g.lineTo(-20, L * y - 1); g.closePath(); } g.fill(); g.restore();
    g.fillStyle = C.spot; g.beginPath(); for (const [x, y] of [[-2.6, 3.6], [-4.9, 7], [-6.4, 10.6]]) { g.moveTo(x + 1.5, y); g.ellipse(x, y, 1.5, 1.15, 0.4, 0, TAU); } g.fill(); /* a row of pale spots along the shoulder */
    g.restore(); };
  wing(-1, O.open[0]); wing(1, O.open[1]);
  g.restore(); g.save(); g.translate(0, hopY); g.scale(F, 1); /* the feathered feet grip the perch in front (they do not lean) */
  for (const fx of [-4, 4]) { P(C.foot, () => g.ellipse(fx, -1.6, 3.6, 2.6, 0, 0, TAU)); P(C.talon, () => { for (const t of [-1.3, 1.5]) { g.moveTo(fx + t + 1.1, -0.6); g.quadraticCurveTo(fx + t + 1, 1.8, fx + t - 0.6, 2.2); g.quadraticCurveTo(fx + t + 0.1, 0.8, fx + t - 0.7, -0.6); g.closePath(); } }); }
  g.rotate(O.lean * 0.42); g.translate(sh, 0);
  // the head
  g.save(); const ps = O.preenSide || 1; g.translate(1.2 + O.hdx + O.preen * ps * 4.5, cy - ry * 0.95 - 4 + O.hdy + O.preen * 6 + O.thin * -1.5 + O.hoot * 1.2); g.rotate(O.roll - O.lean * 0.3 + O.preen * ps * 0.45); /* (preening, the face goes down into the shoulder) */
  owlHeadDraw(g, O, 12.5 * (1 + O.puff * 0.04), true); g.restore();
  if (O.held) { P(OWL_C.talon, () => g.ellipse(9, -26, 2.2, 1.4, 0.3, 0, TAU)); }
  g.restore();
}
// in flight: about the body's centre, nose to +x; land (0..1): how far through folding its wings on landing
function owlFlying(g, O, land) {
  const C = OWL_C, th = O.theta, P = (col, f) => { g.fillStyle = col; g.beginPath(); f(); g.fill(); };
  const wingPath = (side, th) => { const S = side > 0 ? [2, -3] : [5, -6.5], L = 30, c0 = 17, c1 = 13;
    let ux = -0.2 - Math.cos(th) * 0.06, uy = -Math.sin(th) + side * Math.cos(th) * 0.46; const l = Math.hypot(ux, uy), k = l < 0.55 ? 0.55 / l : 1; ux *= k; uy *= k; /* (a card is never seen edge on) */
    const vx = -0.99, vy = 0.14, at = (s, cc) => [S[0] + ux * L * s + vx * cc, S[1] + uy * L * s + vy * cc], ch = s => lerp(c0, c1, s);
    g.beginPath(); g.moveTo(...at(0, -2));
    g.quadraticCurveTo(...at(0.45, -4.6), ...at(0.86, -2.2)); /* the leading edge, bowed at the wrist */
    g.quadraticCurveTo(...at(1.1, ch(1) * 0.12), ...at(1.07, ch(1) * 0.5)); g.quadraticCurveTo(...at(1.03, ch(1) * 0.95), ...at(0.9, ch(0.9))); /* the broad round hand */
    for (let i = 0; i < 4; i++) { const s0 = 0.9 - i * 0.2, s1 = Math.max(0.1, s0 - 0.2); g.quadraticCurveTo(...at((s0 + s1) / 2, ch((s0 + s1) / 2) + 2.6), ...at(s1, ch(s1))); } /* soft scallops along the trailing edge */
    g.lineTo(...at(0, c0 * 0.7)); g.closePath();
    return { at, ch }; };
  const drawWing = (side, th) => { const under = side > 0 && th > 0.55, col = under ? C.under : side > 0 ? C.wing : owlShade(C.wing, -0.18);
    if (side > 0) paperSh(g, 0.3); const W2 = wingPath(side, th); g.fillStyle = col; g.fill(); if (side > 0) paperSh(g, 0);
    g.save(); wingPath(side, th); g.clip(); g.fillStyle = under ? owlShade(C.bar, 0.2) : side > 0 ? C.bar : owlShade(C.bar, -0.15); g.beginPath();
    for (const s of [0.6, 0.76, 0.92]) { const a = W2.at(s, -6), b = W2.at(s + 0.055, -6), c = W2.at(s + 0.04, 22), d = W2.at(s - 0.015, 22); g.moveTo(...a); g.lineTo(...b); g.lineTo(...c); g.lineTo(...d); g.closePath(); }
    g.fill(); g.restore(); };
  const fth = lerp(th, -1.25, smoothstep(0.35, 1, 1 - land)); /* folding as it settles */
  drawWing(-1, fth);
  P(C.wing, () => { g.moveTo(-11, -3); g.lineTo(-24, -6.5); g.quadraticCurveTo(-28.5, -0.5, -24, 5.5); g.lineTo(-11, 3.5); g.closePath(); }); // the tail
  g.fillStyle = C.bar; g.beginPath(); for (const x of [-17, -21.5]) { g.moveTo(x, -5.5); g.lineTo(x - 1.8, -5.8); g.lineTo(x - 1.8, 5.2); g.lineTo(x, 4.8); g.closePath(); } g.fill();
  const lg = O.legs; // the feet: tucked up under the body, or swung forward to land or strike
  if (lg > 0.1) { const fx = lerp(-2, 9, lg), fy = lerp(8, 17, lg); P(C.foot, () => { g.moveTo(-3, 4); g.lineTo(fx - 2, fy - 1); g.quadraticCurveTo(fx + 1, fy + 3, fx + 4, fy); g.lineTo(3, 3); g.closePath(); });
    P(C.talon, () => { for (const t of [0, 2.4]) { g.moveTo(fx + t + 0.5, fy + 0.5); g.quadraticCurveTo(fx + t + 1.8, fy + 3.5, fx + t, fy + 4.2); g.quadraticCurveTo(fx + t + 0.2, fy + 2.4, fx + t - 0.8, fy + 1); g.closePath(); } }); }
  else P(C.foot, () => g.ellipse(-3, 8.5, 4, 2.4, 0.2, 0, TAU));
  P(C.body, () => g.ellipse(0, 0, 15.5, 10.8, 0, 0, TAU));
  P(C.belly, () => g.ellipse(2, 4, 11.5, 6, 0.05, 0, TAU));
  g.save(); g.translate(12, -7); g.rotate(-O.pitch * 0.85); owlHeadDraw(g, O, 11.5); g.restore();
  drawWing(1, fth);
  if (O.held) P(C.talon, () => g.ellipse(lerp(-2, 9, lg) + 1, lerp(8, 17, lg) + 2, 2.2, 1.4, 0.3, 0, TAU));
}
// At night the land is washed with an indigo sheet that would dull its gold eyes to tan: in the additive pass after it,
// the eyes alone are drawn again in a little gold, so they keep their colour (flat, no halo). Everything else of the owl
// is traced through a context that fills nothing, so the eyes land exactly where they were drawn, pose for pose.
let OWL_SHINE = null;
function owlEyeShine(ctx) {
  const O = OWL, k = clamp((W.night - 0.3) / 0.5) * 0.42; if (!O.here || k <= 0.01 || !onScreen(O.x, O.y - 30, 60)) return;
  const nul = new Proxy(ctx, { get(t, p) { if (p === 'fill' || p === 'fillRect') return () => { }; const v = t[p]; return typeof v === 'function' ? v.bind(t) : v; }, set(t, p, v) { t[p] = v; return true; } });
  ctx.save(); OWL_SHINE = { g: ctx, k }; try { drawOwl(nul, O); } finally { OWL_SHINE = null; ctx.restore(); }
}
// the owl's face for its tab at the edge of the page: the round head, the ear tufts, the pale face, two big gold eyes
function drawOwlTab(c) {
  const C = OWL_C, P = (col, f) => { c.fillStyle = col; c.beginPath(); f(); c.fill(); };
  for (const s of [-1, 1]) P(C.tuft, () => { c.moveTo(s * 2.4, -7.6); c.lineTo(s * 10, -15); c.lineTo(s * 8.6, -4.6); c.closePath(); });
  P('#9a786a', () => c.arc(0, 0, 10, 0, TAU));
  P(C.ruff, () => { c.moveTo(-3.8 + 5.7, 0.6); c.arc(-3.8, 0.6, 5.7, 0, TAU); c.moveTo(3.8 + 5.7, 0.6); c.arc(3.8, 0.6, 5.7, 0, TAU); });
  P(C.disc, () => { c.moveTo(-3.8 + 4.8, 0.6); c.arc(-3.8, 0.6, 4.8, 0, TAU); c.moveTo(3.8 + 4.8, 0.6); c.arc(3.8, 0.6, 4.8, 0, TAU); });
  P(C.iris, () => { c.moveTo(-3.6 + 3, 0.2); c.arc(-3.6, 0.2, 3, 0, TAU); c.moveTo(3.6 + 3, 0.2); c.arc(3.6, 0.2, 3, 0, TAU); });
  P(C.pupil, () => { c.moveTo(-3.6 + 1.7, 0.3); c.arc(-3.6, 0.3, 1.7, 0, TAU); c.moveTo(3.6 + 1.7, 0.3); c.arc(3.6, 0.3, 1.7, 0, TAU); });
  P(C.glint, () => { c.moveTo(-4.1 + 0.6, -0.4); c.arc(-4.1, -0.4, 0.6, 0, TAU); c.moveTo(3.1 + 0.6, -0.4); c.arc(3.1, -0.4, 0.6, 0, TAU); });
  P(C.beak, () => { c.moveTo(-1.3, 2.4); c.lineTo(1.3, 2.4); c.quadraticCurveTo(0.6, 5, 0, 6); c.quadraticCurveTo(-0.5, 4.5, -1.3, 2.4); });
}
OWL.fns = { fly: owlRunFly, hunt: owlRunHunt, wait: owlWait, call: owlCall, leave: owlRunLeave, arrive: owlArrive }; // (for testing, through __az.OWL)
