// ---------- the bees: a paper hive under one of the walnut's low limbs, and its bees out on the meadow flowers ----------
// The hive is a storybook hive: a teardrop of stacked honey-gold card rings hanging by a short stem from the underside of
// one of the walnut's two lowest limbs, with a dark round door near the bottom. It swings a little in the wind (and when a
// bird blunders past). By day its bees go out to the wildflowers and turf flowers of the near meadows and back, in looping,
// slightly wavering flights, hovering at each flower; a few always mill about the door. Fewer fly in the cool of the
// morning and evening; at night and in rain they are all at home. Poke the hive and they boil out round it for a few
// seconds, buzzing, and chase the hand off (no harm done). The jays keep their distance from the hive, though a jay will
// snap at a bee that passes its face; the squirrel never stops on the limb near it.
const HIVE_SITES = [{ li: 2, x: 998 }, { li: 1, x: 382 }]; // [walnut limb index, x]: out along a low limb, clear of the roost, the den and the tips
const HIVE_RINGS = [[10, 8, 5], [18, 13, 6.4], [27, 16.5, 7], [36, 16, 7], [44.5, 12, 6.2], [51, 6.2, 3.6]]; // [y below the stem's foot, half width, half height]
const HIVE_COL = ['#f8d488', '#f0bd62', '#f8d488', '#f0bd62', '#f6cb75', '#e4a650'];
const HIVE_DOOR = [1.5, 35.5]; // the door, in the hive's own frame (the ring below it is its doorstep)
const HIVE_S = 1.25; // the hive's size (its rings, door and doorstep are given at 1)
const BEE_N = 9; // (halved: a few bees are enough)
const HIVE = { site: -1, li: 2, x: 998, ax: 998, ay: 724, a: 0, j: 0, jv: 0, swarmT: 0, chaseT: 0, pokeCD: 0, hum: 0, passT: 4, snapT: 0, ouch: null, surf: null };
const BEES = [];
// the limb's centre line and width at x
function limbAt(l, x) { const P = l.pts; for (let i = 0; i < P.length - 1; i++) { const a = P[i][0], b = P[i + 1][0]; if ((x - a) * (x - b) <= 0) { const u = (x - a) / ((b - a) || 1); return [lerp(P[i][1], P[i + 1][1], u), lerp(l.w[i], l.w[i + 1], u)]; } } return [P[P.length - 1][1], l.w[l.w.length - 1]]; }
function hiveSite(k) { const S = HIVE_SITES[k], l = TREE.limbs[S.li], [y, w] = limbAt(l, S.x); HIVE.site = k; HIVE.li = S.li; HIVE.x = HIVE.ax = S.x; HIVE.ay = y + w / 2 - 1.5; HIVE.surf = TREE.perches[S.li - 1] || null; }
// a nest site too close to the hive (on the same limb)
const nearHive = (surf, x, r = 90) => !!surf && surf === HIVE.surf && Math.abs(x - HIVE.x) < r;
// to and from the hive's own frame (it hangs from its stem's foot and swings about it)
function hiveW(lx, ly) { const c = Math.cos(HIVE.a) * HIVE_S, s = Math.sin(HIVE.a) * HIVE_S; return [HIVE.ax + lx * c - ly * s, HIVE.ay + lx * s + ly * c]; }
function hiveInit() {
  if (HIVE.site >= 0) return; hiveSite(0);
  if (NEST.surf && nearHive(NEST.surf, NEST.x, 100)) hiveSite(1); /* (a nest already there, from a saved visit: the hive is on the other low limb) */
  for (let i = 0; i < BEE_N; i++) BEES.push({ st: 'in', t: rnd(0, 6), x: HIVE.ax, y: HIVE.ay + 40, vx: 0, vy: 0, F: 1, ph: rnd(TAU), lx: 0, ly: 0, fl: null, visits: 0, loop: 0, la: 0, r: rnd(25, 75), w: rnd(2, 4) * (chance(0.5) ? 1 : -1), s: rnd(0.9, 1.1) });
}
// how busy the hive is (0..1): bees fly in warmth and light, not at night or in the rain
function beeActivity() { const d = W.dayT; return smoothstep(0.25, 0.4, d) * smoothstep(0.78, 0.64, d) * (1 - W.night) * (1 - smoothstep(0.12, 0.35, W.rain)) * beeSeason(); }
// the year (15p): busiest in summer, fewer in autumn, all at home in winter except, some days, one out in the noon sun
function beeSeason() { const k = seasonK('bees'); if (k > 0.1) return k; const noon = Math.exp(-(((W.dayT - 0.5) / 0.05) ** 2)) * (1 - W.rain) * (W.day % 3 === 0 ? 1 : 0); return Math.max(k, 0.09 * noon); }
// flowers the bees visit: the wildflowers and turf flowers of the near meadows
let BEE_FL = null;
function beeFlowers() {
  if (BEE_FL) return BEE_FL; BEE_FL = [];
  for (const f of FLOWERS) if (f.x > 380 && f.x < 1720) BEE_FL.push({ f });
  for (const [x, h] of GFLOW) if (x > 380 && x < 1720 && !isWater(x)) BEE_FL.push({ x, h });
  return BEE_FL;
}
function beeFlowerHead(p) {
  if (!p.f) return [p.x, groundAt(p.x) - p.h - 2];
  const f = p.f, a = f.lean + windAt(f.x) * 0.3 * (0.7 + 0.3 * Math.sin(W.t * 2 + f.ph)) + f.b + (f.load || 0), by = groundAt(f.x) + 2;
  return [f.x + Math.sin(a) * f.h, by - Math.cos(a) * f.h - 2.5];
}
function nextFlower(b) { const L = beeFlowers(); if (!L.length) return null; if (!b.fl) return pick(L);
  const [x0] = beeFlowerHead(b.fl), near = L.filter(p => p !== b.fl && Math.abs((p.f ? p.f.x : p.x) - x0) < 160); return near.length ? pick(near) : pick(L); }
// ---- the poke: the bees boil out, the hand is chased off ----
function beePoke(px, py, byHand) {
  if (HIVE.pokeCD > 0) { HIVE.swarmT = Math.max(HIVE.swarmT, 3); return; }
  HIVE.pokeCD = 1.2; HIVE.jv += (px < HIVE.ax ? 1 : -1) * 2.4; HIVE.swarmT = rnd(5.5, 7.5); const night = W.night > 0.5;
  let n = 0; for (const b of BEES) { if (b.st === 'in' && night && n > 5) continue; if (b.st === 'in' || b.st === 'porch') { const [x, y] = hiveW(HIVE_DOOR[0], HIVE_DOOR[1]); b.x = x; b.y = y; b.vx = rnd(-80, 80); b.vy = rnd(-60, 40); } if (b.st === 'in' || b.st === 'porch' || dist(b.x, b.y, HIVE.ax, HIVE.ay) < 320) { b.st = 'swarm'; b.t = HIVE.swarmT + rnd(-1, 1.5); b.r = rnd(22, 70); n++; } }
  if (byHand && Hand.present) { // a gentle "ouch": the hand flinches back and away, and a few bees see it off
    HIVE.chaseT = 1.8; let k = 0; for (const b of BEES) if (b.st === 'swarm' && k++ < 4) b.chase = true;
    HIVE.ouch = { x: px, y: py, t: 0 }; Hand.recoil = 1.4; Hand.input();
    if (!Hand.drag) { const sx = sign(Hand.x - HIVE.ax) || 1; Hand.reachTo(Hand.x + sx * 70, Hand.y + 95, null); if (Hand.reach) Hand.reach.dur = 0.5; }
    if (Snd.ok) { Snd.tone(px, py, 820, 560, 0.1, 0.035, 'sine', 0.15); setTimeout(() => Snd.tone(px, py, 600, 400, 0.16, 0.028, 'sine', 0.15), 110); }
  }
  for (const m of flockMinds()) if (dist(m.b.cx, m.b.cy, HIVE.ax, HIVE.ay) < 110 && m.b.grounded) m.e.wary = clamp(m.e.wary + 0.2); /* (a jay right beside it is a little unsettled) */
}
// a tap on the hive: the hand reaches in and pokes it
function beeTap(wx, wy) {
  if (HIVE.site < 0) return false; const [cx, cy] = hiveW(0, 30), m = 10 / Math.max(0.6, View.z);
  if (Math.abs(wx - cx) > 18 * HIVE_S + m || Math.abs(wy - cy) > 28 * HIVE_S + m) return false;
  const side = sign((Hand.present ? Hand.x : wx) - cx) || 1, [tx, ty] = hiveW(side * 15, 34);
  Hand.reachTo(tx, ty, () => beePoke(tx, ty, true)); return true;
}
// ---- the day: out to the flowers and home again ----
const PORCH_SLOTS = [-8.5, -3.5, 6.5, 11]; // where the bees on the doorstep sit (each its own, so they never pile up)
function toPorch(b) { const used = BEES.filter(e => e !== b && e.st === 'porch').map(e => e.slot), free = PORCH_SLOTS.filter(x => !used.includes(x));
  b.st = 'porch'; b.slot = free.length ? pick(free) : pick(PORCH_SLOTS) + rnd(-2, 2); b.lx = HIVE_DOOR[0]; b.ly = HIVE_DOOR[1] + 3; }
function beeUpdate(dt) {
  hiveInit(); dt = Math.min(dt, 0.1); const H = HIVE, t = W.t, A = beeActivity();
  // the hive's swing: a slow lean and sway in the wind, and a damped wobble when it is knocked
  const w = windAt(H.ax), sway = (0.012 + 0.05 * w) * Math.sin(t * 1.25 + 0.7) + 0.012 * w * Math.sin(t * 3.3) + 0.03 * W.gust * Math.sin(t * 2.9 + 1.3) + 0.02 * w;
  for (const p of pushers) if (Math.abs(p.x - H.ax) < 26 + p.r && p.y > H.ay - 30 && p.y < H.ay + 70) H.jv += p.s * 0.05 * (p.x < H.ax ? 1 : -1);
  for (const o of OBJS) if (!o.held && Math.abs(o.vy) > 80 && Math.abs(o.x - H.ax) < 24 && o.y > H.ay && o.y < H.ay + 66) { H.jv += clamp(o.vx / 300, -1, 1) + (o.x < H.ax ? 0.8 : -0.8) * dt * 30; } /* (a walnut dropping past it) */
  H.jv += (-H.j * 22 - H.jv * 2.2) * dt; H.j += H.jv * dt; H.a = clamp(sway + H.j, -0.5, 0.5);
  H.pokeCD = Math.max(0, H.pokeCD - dt); H.swarmT = Math.max(0, H.swarmT - dt); H.chaseT = Math.max(0, H.chaseT - dt);
  if (H.ouch) { H.ouch.t += dt; if (H.ouch.t > 0.7) H.ouch = null; }
  // a hand pushed into the hive gets the same welcome
  if (HAND_ON && Hand.present && Hand.vis > 0.6 && H.pokeCD <= 0) { const [cx, cy] = hiveW(0, 30); if (Math.abs(Hand.x - cx) < 17 * HIVE_S && Math.abs(Hand.y - cy) < 26 * HIVE_S) beePoke(Hand.x, Hand.y, true); }
  // how many are out, and on the doorstep
  let out = 0, porch = 0; for (const b of BEES) { if (b.st === 'out' || b.st === 'sip') out++; else if (b.st === 'porch') porch++; }
  const wantOut = Math.round(11 * A), wantPorch = W.night > 0.6 ? 0 : Math.round(3 * Math.max(A, 0.3 * (1 - W.night) * Math.min(1, beeSeason() * 3)) * (1 - W.rain)); /* (no one on the doorstep in winter) */
  const home = A < 0.05; // night, or rain: everyone in
  const [dx, dy] = hiveW(HIVE_DOOR[0], HIVE_DOOR[1]);
  H.relT = (H.relT || 0) - dt;
  for (const b of BEES) {
    b.ph += dt; b.t -= dt;
    if (b.st === 'in') { // a bee comes out onto the doorstep now and then, while the hive wants more out
      if (b.t < 0 && H.relT < 0 && !home && out + porch < wantOut + wantPorch) { toPorch(b); b.t = rnd(0.6, 3); H.relT = rnd(0.25, 1.1); porch++; }
      continue;
    }
    if (b.st === 'porch') { // milling about the door on the hive's face
      b.lx = damp(b.lx, b.slot + Math.sin(b.ph * 1.3 + b.w) * 2, 2, dt); b.ly = damp(b.ly, 43.5 + Math.cos(b.ph * 1.1 + b.w) * 1.5, 2, dt); b.F = Math.cos(b.ph * 0.5 + b.w) > 0 ? 1 : -1;
      [b.x, b.y] = hiveW(b.lx, b.ly);
      if (b.t < 0) { if (home || porch > wantPorch + 1) { b.st = 'in'; b.t = rnd(4, 12); porch--; }
        else if (out < wantOut) { b.st = 'out'; b.fl = nextFlower(b); b.visits = rndi(1, 4); b.vx = rnd(-30, 30); b.vy = rnd(-40, 10); out++; porch--; } else b.t = rnd(1, 4); }
      continue;
    }
    if (b.st === 'sip') { // hovering at a flower, bobbing
      if (!b.fl) { b.st = 'home'; continue; } const [fx, fy] = beeFlowerHead(b.fl);
      b.x = damp(b.x, fx + Math.sin(b.ph * 5) * 1.5, 8, dt); b.y = damp(b.y, fy - 1 + Math.sin(b.ph * 9) * 1.2, 8, dt); b.vx = b.vy = 0;
      if (b.t < 0 || home) { b.visits--; if (b.visits > 0 && !home && out <= wantOut + 1) { b.fl = nextFlower(b); b.st = 'out'; } else b.st = 'home'; b.vy = -50; b.vx = rnd(-40, 40); }
      continue;
    }
    // flying: to a flower (out), to the door (home), round the hive (swarm)
    let tx, ty, sp, k = 3.2;
    if (b.st === 'out') { if (!b.fl) { b.st = 'home'; continue; } [tx, ty] = beeFlowerHead(b.fl); sp = 105; if (home) { b.st = 'home'; continue; } }
    else if (b.st === 'home') { tx = dx; ty = dy; sp = home ? 140 : 110; }
    else { // swarm: whirling round the hive, a few chasing the hand
      if (b.chase && H.chaseT > 0 && Hand.present) { tx = Hand.x + Math.cos(b.ph * 6) * 16; ty = Hand.y - 10 + Math.sin(b.ph * 7.3) * 12; sp = 200; k = 6; }
      else { b.chase = false; b.la += b.w * dt; if (chance(dt * 0.6)) b.r = rnd(22, 72); const [cx, cy] = hiveW(0, 28); tx = cx + Math.cos(b.la) * b.r; ty = cy + Math.sin(b.la) * b.r * 0.75; sp = 150; k = 5; }
      if (b.t < 0) { b.st = 'home'; b.chase = false; }
    }
    const ddx = tx - b.x, ddy = ty - b.y, d = Math.hypot(ddx, ddy) || 1;
    const v = sp * clamp(d / 40, 0.25, 1); let ux = ddx / d, uy = ddy / d;
    // looping, slightly wavering flight: a sideways weave, and now and then a full loop
    if (b.st !== 'swarm' && b.loop <= 0 && d > 90 && chance(dt * 0.25)) b.loop = 0.8;
    if (b.loop > 0) { b.loop -= dt; const a = (1 - b.loop / 0.8) * TAU * (b.w > 0 ? 1 : -1), c = Math.cos(a), s = Math.sin(a); [ux, uy] = [ux * c - uy * s, ux * s + uy * c]; }
    const wv = Math.sin(b.ph * 4.3 + b.w) * 0.55 * clamp(d / 60, 0.2, 1) + Math.sin(b.ph * 11.7) * 0.25;
    const ex = ux * v - uy * v * wv, ey = uy * v + ux * v * wv;
    b.vx = damp(b.vx, ex, k, dt); b.vy = damp(b.vy, ey, k, dt);
    b.x += b.vx * dt; b.y += b.vy * dt; b.y = Math.min(b.y, groundAt(b.x) - 3);
    if (Math.abs(b.vx) > 12) b.F = sign(b.vx);
    if (b.st === 'out' && d < 5) { b.st = 'sip'; b.t = rnd(1.5, 4.5); }
    else if (b.st === 'home' && d < 6) { if (home || out > wantOut) { b.st = 'in'; b.t = rnd(5, 25); } else { toPorch(b); b.t = rnd(0.4, 1.6); } }
  }
  // a jay will snap at a bee that passes its face (not by the hive: it keeps away from that)
  H.snapT -= dt;
  if (H.snapT < 0) { H.snapT = 0.2;
    for (const f of FLOCK) { const b = f.b; if (!f.m || !b.grounded || b.sleeping || b.held || (f._beeT || 0) > W.t || dist(b.cx, b.cy, H.ax, H.ay) < 90) continue;
      for (const e of BEES) { if (e.st !== 'out' && e.st !== 'home') continue; const ex = e.x - b.hx, ey = e.y - b.hy; if (Math.abs(ex) > 34 || Math.abs(ey) > 26 || ex * b.F < -3) continue;
        f._beeT = W.t + rnd(12, 40); if (!chance(0.45)) break; const bx = e.x, by = e.y; let done = false;
        b.gesture('snapbee', 0.42, (bb, u, T) => { const p = smoothstep(0, 0.3, u) * smoothstep(1, 0.55, u); T.headWorld = [lerp(bb.hx, bx, p * 0.85), lerp(bb.hy, by, p * 0.85)]; T.beak = u < 0.32 ? 0.9 : 0; T.crest = Math.max(T.crest, 0.5);
          if (!done && u > 0.38) { done = true; Snd.click(bx, by, 3400, 4, 0.02, 0.12); if (chance(0.55) && dist(e.x, e.y, bx, by) < 22) { e.st = 'in'; e.t = rnd(20, 50); bb.sp.beak.kick(4); } else { e.vy = -140; e.vx = rnd(-90, 90); } } });
        break; } } }
  beeSound(dt, A);
}
// ---- the sound: a soft hum by the hive, a buzz as a bee goes past ----
function beeGrain(x, y, f, dur, gain, glide = 1) {
  const S = Snd, ctx = S.ctx, t0 = S.t() + 0.01, o = ctx.createOscillator(), o2 = ctx.createOscillator(), lp = S.filt('lowpass', 900, 0.7), bp = S.filt('bandpass', f * 2.1, 0.9), g = ctx.createGain();
  o.type = 'sawtooth'; o2.type = 'triangle'; o.frequency.setValueAtTime(f, t0); o.frequency.exponentialRampToValueAtTime(f * glide, t0 + dur); o2.frequency.setValueAtTime(f * 1.012, t0); o2.frequency.exponentialRampToValueAtTime(f * glide * 1.012, t0 + dur);
  g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(gain, t0 + dur * 0.3); g.gain.linearRampToValueAtTime(gain * 0.8, t0 + dur * 0.7); g.gain.linearRampToValueAtTime(0, t0 + dur);
  o.connect(lp); o2.connect(lp); lp.connect(bp); bp.connect(g); g.connect(S.out(x, y, 1, 0.12, S.amb)); o.start(t0); o2.start(t0); o.stop(t0 + dur + 0.05); o2.stop(t0 + dur + 0.05);
}
function beeSound(dt, A) {
  const H = HIVE; if (!Snd.ok || !Snd.amb) return;
  const near = Snd.spatial(H.ax, H.ay + 30).g, sw = H.swarmT > 0 ? 1 : 0;
  H.hum -= dt;
  if (H.hum < 0 && near > 0.2) { H.hum = rnd(0.22, 0.32); const lvl = (0.0012 + 0.0035 * A + 0.008 * sw) * near * near; /* (close by, about as loud as the spring's trickle; a poked hive, three times that) */ if (lvl > 0.0004) beeGrain(H.ax, H.ay + 30, rnd(205, 235) * (sw ? 1.15 : 1), 0.6, lvl); }
  // a bee going past close by (the view in near): a quick rising-and-falling buzz
  H.passT -= dt;
  if (H.passT < 0 && View.z > 0.9) { H.passT = rnd(1, 2.5); const v = View;
    for (const b of BEES) { if ((b.st !== 'out' && b.st !== 'home') || Math.hypot(b.vx, b.vy) < 60) continue; const [sx, sy] = toScreen(b.x, b.y); if (Math.abs(sx - v.sw / 2) > v.sw * 0.3 || Math.abs(sy - v.sh / 2) > v.sh * 0.3) continue;
      H.passT = rnd(6, 14); beeGrain(b.x, b.y, rnd(240, 270), 0.7, 0.006 * Math.min(1.5, v.z), 0.82); break; } }
}
// ---- drawing ----
function drawHive(g) {
  if (HIVE.site < 0 || !onScreen(HIVE.ax, HIVE.ay + 28, 90)) return;
  g.save(); g.translate(HIVE.ax, HIVE.ay); g.rotate(HIVE.a); g.scale(HIVE_S, HIVE_S);
  const stem = new Path2D(); stem.moveTo(-1.6, -2); stem.lineTo(1.6, -2); stem.quadraticCurveTo(1.2, 3, 3.2, 7); stem.lineTo(-3.2, 7); stem.quadraticCurveTo(-1.2, 3, -1.6, -2); stem.closePath(); pfill(g, stem, '#9e6d6c', 0.45);
  for (let i = HIVE_RINGS.length - 1; i >= 0; i--) { const [y, rw, rh] = HIVE_RINGS[i], P = new Path2D(); P.ellipse(0, y, rw, rh, 0, 0, TAU); pfill(g, P, HIVE_COL[i], 0.6); } // the lowest first: each ring's shadow falls on the one below
  const lip = new Path2D(); lip.ellipse(HIVE_DOOR[0], HIVE_DOOR[1] + 1, 6.2, 4.8, 0, 0, TAU); g.fillStyle = '#fbe6b4'; g.fill(lip);
  const door = new Path2D(); door.ellipse(HIVE_DOOR[0], HIVE_DOOR[1], 5, 3.8, 0, 0, TAU); g.fillStyle = '#5e3b52'; g.fill(door);
  g.restore();
  if (HIVE.ouch) { const o = HIVE.ouch, u = o.t / 0.7, s = Math.sin(Math.min(1, u * 2.5) * PI * 0.5) * (1 - smoothstep(0.6, 1, u)), P = new Path2D(); // a little paper starburst where the finger met the hive
    for (let i = 0; i <= 10; i++) { const a = i / 10 * TAU - PI / 2, r = (i % 2 ? 4 : 10) * s; if (i) P.lineTo(o.x + Math.cos(a) * r, o.y - 8 * s + Math.sin(a) * r); else P.moveTo(o.x + Math.cos(a) * r, o.y - 8 * s + Math.sin(a) * r); }
    if (s > 0.05) pfill(g, P, '#fbe3a2', 0.5); }
}
function drawBees(g) {
  if (HIVE.site < 0) return; const v = View, sc = clamp(1.05 / v.z, 1, 1.7), flap = v.frame % 2; let n = 0;
  const Wg = new Path2D(), B = new Path2D(), S = new Path2D();
  for (const b of BEES) {
    if (b.st === 'in' || !onScreen(b.x, b.y, 20)) continue; n++;
    const s = sc * b.s, rx = 2.9 * s, ry = 2 * s, F = b.F || 1, tilt = b.st === 'sip' || b.st === 'porch' ? 0.1 * F : clamp(b.vy / (Math.abs(b.vx) + 70), -0.6, 0.6) * F;
    const ax = Math.cos(tilt) * F, ay = Math.sin(tilt) * F, rot = Math.atan2(ay, ax), x = b.x, y = b.y; /* (ax, ay): along the body, head forward */
    // two pale wings over the back, beating (two positions, frame by frame); a bee on the hive folds them
    const up = b.st === 'porch' ? 0.5 : flap ^ ((b.ph * 7) & 1) ? 1.25 : 0.25, wx = x - ax * rx * 0.15, wy = y - ry * 0.85;
    for (const k of [0, 1]) { const th = -PI / 2 - F * (up + k * 0.45), ww = 2.7 * s * (1 - k * 0.15), cx = wx - ax * k * s + Math.cos(th) * ww, cy = wy + Math.sin(th) * ww;
      Wg.moveTo(cx + Math.cos(th) * ww, cy + Math.sin(th) * ww); Wg.ellipse(cx, cy, ww, ww * 0.5, th, 0, TAU); }
    B.moveTo(x + rx, y); B.ellipse(x, y, rx, ry, rot, 0, TAU);
    for (const o of [-0.62, 0.02]) { const cx = x + ax * rx * o, cy = y + ay * rx * o; const h = ry * Math.sqrt(1 - o * o); S.moveTo(cx + h, cy); S.ellipse(cx, cy, 0.55 * s, h, rot, 0, TAU); }
    const hx = x + ax * rx * 0.92, hy = y + ay * rx * 0.92; S.moveTo(hx + ry * 0.75, hy); S.arc(hx, hy, ry * 0.75, 0, TAU);
  }
  if (!n) return;
  g.save(); g.globalAlpha = 0.85; pfill(g, Wg, '#fbf7ff', 0.25); g.restore();
  pfill(g, B, '#f6c64c', 0.35); g.fillStyle = '#4f3d63'; g.fill(S);
}
// ---- everyone else: the jays don't choose a spot right by the hive, the squirrel doesn't stop near it on its limb, and
// a new nest is never built beside it ----
{ const S0 = spotList; spotList = function (kind) { const L = S0(kind); return HIVE.site < 0 ? L : L.filter(p => !nearHive(p.surf, p.x, 48)); }; }
{ const P0 = SqMind.prototype.spot; SqMind.prototype.spot = function (kind) { const L = P0.call(this, kind); if (HIVE.site < 0) return L; const id = 'sq' + HIVE.li;
  const F = L.filter(p => !(p.k === 's' && p.s && p.s.id === id && (p.x - HIVE.x) * (p.s.dir || 1) > -70)); return F.length ? F : L; }; } /* (nor out past it, toward the tip) */
{ const N0 = pickNestSite; pickNestSite = function () { hiveInit(); for (let i = 0; i < 8; i++) { N0(); if (!nearHive(NEST.surf, NEST.x)) return; } if (nearHive(NEST.surf, NEST.x)) { const s = NEST.surf, x = HIVE.x + sign(NEST.x - HIVE.x || (TREE.x - HIVE.x)) * 92; NEST.x = Math.round(clamp(x, s.x0 + 20, s.x1 - 20)); nestInit(); } }; }
const Bees = { update: beeUpdate, drawHive, draw: drawBees, tap: beeTap, poke: beePoke, site: hiveSite, HIVE, BEES };
