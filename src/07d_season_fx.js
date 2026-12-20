// ---------- the seasons in the air: snow, autumn leaves, spring petals, and the clouds' colours through the year ----------
// Everything here is paper: little flat pieces of card, each with a crisp offset shadow, never a blur. Each kind keeps a
// small pool, is only made where it can be seen, and costs nothing when its season is away.
//   Snow     in winter the weather's wet spells fall as snow (W.snow, 04_world.js): discs and six-point cut stars of
//            white card in three depths, drifting down slowly, swaying, sliding with the camera by their depth
//   Leaves   in autumn, paper leaves (walnut ovals, a few maple shapes; amber, rust, gold) come loose from the walnut's
//            crown and the oak's, tumble and turn over on the wind (a paler back), lie a while where they land, then go
//   Petals   in spring, a few pink and white blossom petals drift across
// The frozen pond is Water.sbIce (07_dynamic.js), the fireflies and the year's other small life Ambient (07b), the sky's
// seasonal colours sbSeasonSky (07c), the ambience Snd.ambience (02_audio.js).
const SFX = { leaves: [], petals: [], booted: false, crown: null };
const SFX_LEAF_C = ['#eaa24c', '#d9744a', '#f1c75e', '#c8613e', '#e48c52', '#f0b25a'].map(c => [c, rgbStr(mixRgb(hexToRgb(c), [255, 241, 220], 0.4))]); // [front, back]
const SFX_PETAL_C = ['#f7b3c6', '#f9c8d5', '#fde4ec', '#f39fb8'];
const SFX_SHAPES = (() => {
  const oval = new Path2D(); oval.moveTo(-6, 0); oval.quadraticCurveTo(0, -4, 6, 0); oval.quadraticCurveTo(0, 4, -6, 0); oval.closePath(); // a walnut leaflet: a long pointed oval
  const maple = new Path2D(); // five pointed lobes and a notch for the stalk
  for (let i = 0; i <= 10; i++) { const a = -PI / 2 + i * PI / 5, r = i % 2 ? 2.6 : i === 4 || i === 6 ? 4.6 : 6; const x = Math.cos(a) * r, y = Math.sin(a) * r * 0.95 + 0.8; i ? maple.lineTo(x, y) : maple.moveTo(x, y); }
  maple.closePath();
  const petal = new Path2D(); petal.moveTo(0, 3.3); petal.bezierCurveTo(-3.2, 1.6, -2.7, -3, -0.9, -3.2); petal.lineTo(0, -2.3); petal.lineTo(0.9, -3.2); petal.bezierCurveTo(2.7, -3, 3.2, 1.6, 0, 3.3); petal.closePath(); // a blossom petal, notched at its tip
  return { oval, maple, petal };
})();
// where a falling piece comes to rest under x: a surface, the ground, or the pond (its ice, or the water, never its bed)
function sfxFloor(x, y) { const s = supportBelow(x, y - 2); if (s.s === GROUND && isWater(x)) { const ice = Water.iceAt(x); return { y: Math.min(s.y, W.waterY + (ice ? -2.5 : 0.5)), water: !ice }; } return { y: s.y, water: false }; }
function sfxView(x0, y0, x1, y1, m = 200) { const v = View; return x1 > v.cx - v.hw - m && x0 < v.cx + v.hw + m && y1 > v.cy - v.hh - m && y0 < v.cy + v.hh + m; }
function seasonFxUpdate(dt) {
  const au = SEASON.at('autumn'), sp = SEASON.at('spring'), v = View;
  // autumn: leaves come loose from the walnut's crown and the oak's, more of them when the wind gusts
  if (au > 0.02 && SFX.leaves.length < 28) {
    if (!SFX.crown && typeof CROWN !== 'undefined' && CROWN.spr.length) SFX.crown = CROWN.spr.filter(s => s.id[0] === 'm').map(s => s.box);
    const rate = au * (0.7 + W.gust * 3.2 + W.wind * 0.5) * (1 - W.rain * 0.5);
    if (SFX.crown && SFX.crown.length && sfxView(300, 420, 1100, 1100) && chance(dt * rate)) { const b = pick(SFX.crown); sfxLeaf(rnd(b[0] + 10, b[2] - 10), rnd(b[1] + 10, b[3] - 14)); }
    if (sfxView(3620, OAK.gy - 380, 4060, OAK.gy + 20) && chance(dt * rate * 0.75)) { const c = pick(OAK.crown); const a = rnd(TAU), r = c[2] * Math.sqrt(rnd(0.1, 0.8)); sfxLeaf(c[0] + Math.cos(a) * r, c[1] + Math.sin(a) * r * 0.8); }
  }
  // spring: now and then a petal blows in from upwind, or drifts down from above
  if (sp > 0.02 && SFX.petals.length < 14 && chance(dt * sp * 0.9 * (1 - W.night * 0.6) * (1 - W.rain))) {
    const top = chance(0.4), x = top ? v.cx + rnd(-v.hw, v.hw) : v.cx - v.hw - 12, y = top ? v.cy - v.hh - 12 : v.cy + rnd(-v.hh, v.hh * 0.5);
    SFX.petals.push({ x, y, vx: 14, vy: 8, rot: rnd(TAU), av: rnd(-2, 2), ph: rnd(TAU), c: pick(SFX_PETAL_C), s: rnd(1.5, 1.9), st: 0, t: 0, rest: 0 });
  }
  sfxStep(SFX.leaves, dt, 1); sfxStep(SFX.petals, dt, 0);
}
function sfxLeaf(x, y) { const c = pick(SFX_LEAF_C); SFX.leaves.push({ x, y, vx: 0, vy: 6, rot: rnd(TAU), av: rnd(1.2, 2.6) * (chance(0.5) ? 1 : -1), ph: rnd(TAU), c: c[0], cb: c[1], k: chance(0.3) ? 1 : 0, s: rnd(1.4, 1.8), st: 0, t: 0, rest: 0 }); }
// falling: a slow sideways tumble on the wind; landing: lying flat a few seconds (afloat on open water), then gone
function sfxStep(L, dt, leaf) {
  const v = View;
  for (let i = L.length - 1; i >= 0; i--) { const p = L[i]; p.t += dt;
    if (p.st === 0) {
      const w = windAt(p.x);
      p.vx = damp(p.vx, w * (leaf ? 55 : 48) + (leaf ? 0 : 10) + Math.sin(p.t * 1.6 + p.ph) * (leaf ? 22 : 16), 1.4, dt);
      p.vy = damp(p.vy, (leaf ? 24 : 14) + Math.sin(p.t * 2.3 + p.ph) * (leaf ? 12 : 9), 2, dt);
      p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.av * dt * (0.6 + 0.4 * Math.sin(p.t + p.ph));
      const f = sfxFloor(p.x, p.y); if (p.y >= f.y - 1) { p.st = 1; p.y = f.y - 1; p.water = f.water; p.rest = leaf ? rnd(4, 9) : rnd(2, 4); p.rot = rnd(-0.3, 0.3); p.t = 0; }
      if (p.t > 45 || p.x > v.cx + v.hw + 300 || p.x < v.cx - v.hw - 300 || p.y > v.cy + v.hh + 300) { L.splice(i, 1); continue; } /* (gone out of sight: let it go) */
    } else {
      if (p.water) { p.x += windAt(p.x) * 6 * dt; p.y = Water.surfY(p.x) - 0.6; if (!isWater(p.x) || Water.iceAt(p.x)) p.rest = Math.min(p.rest, p.t); }
      if (p.t > p.rest + 1.2) L.splice(i, 1);
    }
  }
}
function seasonFxDraw(ctx) { // world space, with the other particles (so dusk and night tint them like the land)
  if (!SFX.leaves.length && !SFX.petals.length) return;
  ctx.save();
  for (const p of SFX.leaves) sfxPiece(ctx, p, p.k ? SFX_SHAPES.maple : SFX_SHAPES.oval);
  for (const p of SFX.petals) sfxPiece(ctx, p, SFX_SHAPES.petal);
  ctx.restore(); ctx.globalAlpha = 1;
}
function sfxPiece(ctx, p, shape) {
  if (!onScreen(p.x, p.y, 20)) return;
  const a = p.st ? clamp((p.rest + 1.2 - p.t) / 1.2) : Math.min(1, p.t * 3 + 0.3); if (a < 0.02) return;
  const flip = p.st ? 0.45 : Math.cos(p.t * 1.8 + p.ph), sy = 0.3 + 0.7 * Math.abs(flip); /* (turning over as it tumbles: edge-on, then its paler back) */
  worldXform(ctx, 1); ctx.translate(p.x, p.y); ctx.rotate(p.rot); ctx.scale(p.s, p.s * sy);
  ctx.globalAlpha = a; shadowOn(ctx, p.st ? 0.25 : 0.5); ctx.fillStyle = flip < 0 && p.cb ? p.cb : p.c; ctx.fill(shape);
  ctx.shadowColor = 'rgba(0,0,0,0)';
}
// ---- snow: screen space, like the rain, in the room's light ----
const Snow = { fl: [], cam: null,
  draw(ctx) {
    const k = W.rain * (W.snow || 0); if (k < 0.02) { this.cam = null; return; }
    const v = View, sw = v.sw, sh = v.sh, dt = W.fdt || 0.016; ctx.setTransform(v.dpr, 0, 0, v.dpr, 0, 0);
    const n = Math.round(k * 120 * clamp(sw * sh / (900 * 560), 0.75, 1.3)); /* (a light flurry is two dozen flakes; never a blizzard) */
    while (this.fl.length < n) { const i = this.fl.length, layer = i % 20 < 9 ? 0 : i % 20 < 16 ? 1 : 2; this.fl.push({ x: rnd(sw), y: rnd(-20, sh), L: layer, r: [rnd(1.7, 2.3), rnd(2.7, 3.5), rnd(4.2, 5.6)][layer], star: layer === 2 ? chance(0.45) : layer === 1 && chance(0.15), ph: rnd(TAU), f: rnd(0.6, 1.2), rot: rnd(TAU) }); }
    // the flakes keep their place in the world as the camera moves (the far ones less), so panning doesn't drag the snow along
    const c = this.cam, dx = c ? (v.cx - c[0]) * v.z : 0, dy = c ? (v.cy - c[1]) * v.z : 0, jump = Math.abs(dx) > sw * 0.5 || Math.abs(dy) > sh * 0.5 || (c && c[2] !== v.z); this.cam = [v.cx, v.cy, v.z];
    const wind = W.wind * 26 + W.gust * 22, t = W.t, P = [new Path2D(), new Path2D(), new Path2D()];
    for (let i = 0; i < n; i++) { const f = this.fl[i], par = [0.35, 0.7, 1.05][f.L];
      if (!jump) { f.x -= dx * par; f.y -= dy * par; }
      f.x += (wind * (0.5 + par * 0.5) + Math.cos(t * f.f + f.ph) * (6 + f.L * 4)) * dt; f.y += [17, 27, 40][f.L] * (0.85 + 0.3 * f.f) * dt; f.rot += dt * 0.6 * (f.f - 0.9);
      if (f.y > sh + 8) { f.y -= sh + 16; f.x = rnd(sw); } else if (f.y < -8) f.y += sh + 16;
      if (f.x > sw + 8) f.x -= sw + 16; else if (f.x < -8) f.x += sw + 16;
      const p = P[f.L], r = f.r;
      if (f.star) { for (let j = 0; j < 12; j++) { const a = f.rot + j * PI / 6, rr = j % 2 ? r * 0.48 : r, x = f.x + Math.cos(a) * rr, y = f.y + Math.sin(a) * rr; j ? p.lineTo(x, y) : p.moveTo(x, y); } p.closePath(); } /* a six-point star, cut from card */
      else { p.moveTo(f.x + r, f.y); p.arc(f.x, f.y, r, 0, TAU); }
    }
    const a = Math.min(1, k * 2.4), nt = W.night * 0.5, face = [[233, 234, 246], [244, 245, 251], [253, 253, 255]].map(col => rgbStr(mixRgb(col, [150, 156, 206], nt)));
    ctx.globalAlpha = a;
    for (let L = 0; L < 3; L++) { const o = [0.5, 0.8, 1.1][L];
      ctx.save(); ctx.translate(o * 0.7, o * 1.4); ctx.fillStyle = 'rgba(84,70,130,0.2)'; ctx.fill(P[L]); ctx.restore(); /* its crisp paper shadow */
      ctx.fillStyle = face[L]; ctx.fill(P[L]); }
    ctx.globalAlpha = 1;
  } };
// ---- the clouds through the year: winter's are cooler, lilac-grey and white; autumn's take a little peach ----
const SFX_CLOUD0 = CLOUD_TINT.map(t => t && Object.assign({}, t));
const SFX_CLOUD_DEF = { back: '#f5d9e2', front: '#fffaf2', nback: '#8783b6', nfront: '#b3b0d4' }; // (makePaperCloud's own, untinted)
const SFX_CLOUD_S = { winter: { back: '#dad8ec', front: '#f6f7fc', nback: '#7b7eb0', nfront: '#a6a9d0' }, autumn: { back: '#f6d5c6', front: '#fff6ea', nback: '#8a80b2', nfront: '#b9add2' } };
const sfxHex = c => '#' + c.map(x => clamp(Math.round(x), 0, 255).toString(16).padStart(2, '0')).join('');
function seasonClouds(S) {
  const wi = S.at('winter'), au = S.at('autumn'), key = Math.round(wi * 20) + ',' + Math.round(au * 20); if (key === SFX.cloudKey) return false; SFX.cloudKey = key;
  for (let i = 0; i < CLOUD_TINT.length; i++) {
    if (wi + au < 0.01) { CLOUD_TINT[i] = SFX_CLOUD0[i]; continue; }
    const base = SFX_CLOUD0[i] || SFX_CLOUD_DEF, t = {};
    for (const k of ['back', 'front', 'nback', 'nfront']) { const b = hexToRgb(base[k]), w = hexToRgb(SFX_CLOUD_S.winter[k]), a = hexToRgb(SFX_CLOUD_S.autumn[k]);
      t[k] = sfxHex(b.map((x, j) => x * (1 - wi - au) + w[j] * wi + a[j] * au)); }
    CLOUD_TINT[i] = t;
  }
  return true;
}
SEASON.on(S => {
  if (seasonClouds(S) && CLOUDS.length && STORY.on) rebuildClouds(); /* (at boot the clouds aren't made yet: they are cut with these tints) */
  if (!SFX.booted) { SFX.booted = true; /* a winter visit soon brings snow, and sometimes it is already flurrying when the page opens */
    if (S.at('winter') > 0.5 && !['rain', 'snow', 'dry'].some(k => SEARCH.has(k))) { if (chance(0.35)) { W.rainTarget = W.rain = rnd(0.22, 0.32); W.rainTimer = rnd(60, 120); } else W.rainTimer = rnd(20, 70); } }
});
window.__sfx = { SFX, Snow, sfxLeaf }; // (a debug handle, like window.__az)
