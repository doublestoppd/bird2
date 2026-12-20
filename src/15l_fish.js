// ---------- little fish that now and then leap from the pond ----------
// Every so often (more by day and at dusk, when the midges are out; rarely at night; not in heavy rain) a small paper fish
// springs out of the pond in a short arc, turning along its path, and drops back in: a splash and a ring of ripples where
// it leaves the water and where it goes back. Sometimes a second follows the first. A jay nearby turns to look.
const FISH = { list: [], next: 12 };
const FISH_C = [['#f2a679', '#fbd2b0', '#e48b62'], ['#9fcfd0', '#dff1ee', '#7fb7bb'], ['#f4c27a', '#fde5bd', '#e2a557']]; // body, belly, fins: peach, silver-teal, gold
function fishLeap(x, s) {
  if (pondIce() > 0.5) return; /* (not through ice: 15p) */ seasonTally('fish.leap'); if (W.dayT > 0.66 && W.dayT < 0.86) seasonTally('fish.leapEve');
  const span = rnd(26, 48) * s, h = rnd(22, 42) * s, dir = chance(0.5) ? 1 : -1, x0 = clamp(x, W.wx0 + 30, W.wx1 - 30 - span), c = pick(FISH_C);
  FISH.list.push({ x0, x1: x0 + span * dir, h, t: 0, dur: 0.55 + h / 90, s: rnd(0.8, 1.15) * s, c, in: false });
  Water.disturb(x0, -26 * s); Water.ripple(x0, 0.7 * s); Snd.splash(x0, W.waterY, 0.22 * s);
  for (let i = 0; i < 5; i++) Parts.add({ kind: 'drop', x: x0 + rnd(-3, 3), y: W.waterY - 1, vx: rnd(-50, 50) + dir * 30, vy: rnd(-140, -60), life: 0.8, r: rnd(0.8, 1.3) });
  if (typeof World_onSound === 'function') World_onSound('splash', x0, W.waterY, 0.4, null);
}
function fishUpdate(dt) {
  FISH.next -= dt;
  if (FISH.next < 0) { const dusk = smoothstep(0.66, 0.76, W.dayT) * smoothstep(0.86, 0.8, W.dayT), k = (1 - W.night) * 0.7 + dusk * 1.2 + W.night * 0.12;
    FISH.next = rnd(14, 40) / Math.max(0.15, k * seasonK('fish')); /* (cold fish lie low; summer evenings are the best: 15p) */ if (W.rain < 0.7 && W.wx1 - W.wx0 > 120) { const x = rnd(W.wx0 + 40, W.wx1 - 90); fishLeap(x, 1); if (chance(0.25)) setTimeout(() => fishLeap(x + rnd(-30, 30), 0.8), rnd(250, 600)); } }
  for (let i = FISH.list.length - 1; i >= 0; i--) { const f = FISH.list[i]; f.t += dt / f.dur;
    if (f.t >= 1) { Water.disturb(f.x1, 22 * f.s); Water.ripple(f.x1, 0.8 * f.s); Snd.splash(f.x1, W.waterY, 0.18 * f.s);
      for (let k = 0; k < 4; k++) Parts.add({ kind: 'drop', x: f.x1 + rnd(-3, 3), y: W.waterY - 1, vx: rnd(-40, 40), vy: rnd(-110, -50), life: 0.7, r: rnd(0.8, 1.2) });
      FISH.list.splice(i, 1); } }
}
function drawFish(ctx) { // ctx: the world, printed in the animals' paper colours
  for (const f of FISH.list) {
    const u = f.t, x = lerp(f.x0, f.x1, u), y = W.waterY - 4 * f.h * u * (1 - u) + 2, dx = f.x1 - f.x0, dy = -4 * f.h * (1 - 2 * u);
    if (!onScreen(x, y, 40)) continue;
    const a = Math.atan2(dy, dx / f.dur * f.dur), wag = Math.sin(u * 22) * 0.25, s = f.s, [cb, cl, cf] = f.c;
    ctx.save(); ctx.translate(x, y); ctx.rotate(a); if (dx < 0) ctx.scale(1, -1); ctx.scale(s, s);
    shadowOn(ctx, 0.5);
    ctx.fillStyle = cf; ctx.beginPath(); ctx.save(); ctx.translate(-7, 0); ctx.rotate(wag); ctx.moveTo(0, 0); ctx.lineTo(-6, -4.5); ctx.quadraticCurveTo(-4.5, 0, -6, 4.5); ctx.closePath(); ctx.restore(); ctx.fill(); // the tail
    ctx.fillStyle = cb; ctx.beginPath(); ctx.ellipse(0, 0, 8.5, 3.6, 0, 0, TAU); ctx.fill(); // the body
    ctx.shadowColor = 'rgba(0,0,0,0)';
    ctx.fillStyle = cl; ctx.beginPath(); ctx.ellipse(0.5, 1.3, 6.2, 1.7, 0, 0, TAU); ctx.fill(); // the pale belly
    ctx.fillStyle = cf; ctx.beginPath(); ctx.moveTo(-2, -3.1); ctx.quadraticCurveTo(0.5, -6.4, 3, -3.2); ctx.closePath(); ctx.fill(); // the back fin
    ctx.fillStyle = '#4a3f66'; ctx.beginPath(); ctx.arc(5.2, -0.6, 0.85, 0, TAU); ctx.fill(); // the eye
    ctx.restore();
  }
}
