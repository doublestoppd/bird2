// ---------- the storybook's own art: a paper-cut pop-up book ----------
// When the storybook look is on, the scenery is not the realistic illustration with a treatment over it: it is redrawn
// as layers of cut card in a soft pastel palette, like a paper-cut pop-up book. Lilac and rose mountains, mint and teal
// hills, trees with cloud-shaped crowns (some in pink or peach blossom), soil cut away in peach and terracotta strata.
// Shapes are simple and flat: no outlines, no printed texture, one lighter tone where the light falls. Depth comes from
// the paper itself: every sheet casts a soft shadow round its edge onto the sheet behind (pfill).
// Every piece keeps its exact place and outline in the world, so perches, ground and water are unchanged.
// It works at two levels: the palettes every piece draws with are swapped for storybook ones, and the shared building
// blocks (leaf masses, bark, stones, turf, ferns, the ground, the props, the background bands) get paper versions.
const SB_GRASS = ['#6fb48c', '#93cd92', '#e3c67e', '#58a189'];
const SB_PAL = {
  PAL: { grassLit: '#d0eda2', grass: '#a6d985', grassDk: '#72b58a', soil: '#e6ac88', soilDk: '#b97c80', bark: '#b98572', barkLit: '#dcaa90', barkDk: '#946471',
    moss: '#8ccf9c', mossLit: '#b8e2b0', stone: '#ddd0c8', stoneLit: '#f4eae1', stoneDk: '#bfaaa9', leafDk: '#4c9a87', leaf: '#69b598', leafMid: '#7fc29f', leafLit: '#98d0a9', leafSun: '#b9e0b4' },
  CANOPY_C: { dk: '#5aa68f', mid: '#74bf9d', lit: '#9bd3ad', sun: '#c0e6bd', hi: '#d9efcc' },
  CANOPY_BACK_C: { dk: '#3e8579', mid: '#4f9787', lit: '#64a892', sun: '#7cb89b', hi: '#90c4a2' },
  BUSH_C: { dk: '#35897c', mid: '#4ea78f', lit: '#76c79d', sun: '#a3d6a8', hi: '#c4e7b8' },
  EDGE_C: { dk: '#367a77', mid: '#4b9387', lit: '#68ac97', sun: '#8bc4a3', hi: '#a8d5ae' },
};
const SB_ORIG = {}; for (const k in SB_PAL) SB_ORIG[k] = Object.assign({}, { PAL, CANOPY_C, CANOPY_BACK_C, BUSH_C, EDGE_C }[k]);
function storyArt(on) { const T = { PAL, CANOPY_C, CANOPY_BACK_C, BUSH_C, EDGE_C }; for (const k in SB_PAL) Object.assign(T[k], on ? SB_PAL[k] : SB_ORIG[k]); }
const SB_HAZE = '#ece3f0'; // distance turns things a pale lilac
const sbHz = (hex, k) => mixHex(hex, SB_HAZE, k);

// ---- foliage: a cloud-shaped crown built up from three sheets, each smaller and lighter, each casting a soft shadow ----
function blobs(L, dx, dy, k, minT, sq) {
  const P = new Path2D(); for (const [x, y, r, t] of L) { if (t < minT) continue; const cx = x + dx * r, cy = y + dy * r, rr = r * k; P.moveTo(cx + rr, cy); P.ellipse(cx, cy, rr, rr * sq, 0, 0, TAU); } return P;
}
function sbLeafMass(g, L, C, o = {}) {
  const sq = o.sq || 0.88;
  pfill(g, blobs(L, 0, 0, 1, 0, sq), C.dk, 1);
  pfill(g, blobs(L, -0.03, -0.12, 0.92, 1, sq), C.mid, 0.6);
  pfill(g, blobs(L, -0.08, -0.26, 0.72, 2, sq), C.lit, 0.45);
  if (SART.snow > 0.05) snowCaps(g, L.map(([x, y, r]) => [x, y, r, r * sq]), SART.snow); /* (winter: snow lying on every lobe's top: 06d) */
}
// ---- a tuft of leaves at the very end of a branch, so no limb just stops: a few small paper lobes gathered round its
// tip, leaning the way the branch grows (tip: [x, y], prev: the point before it, r: the tuft's size, C: the leaf palette)
function sbTipTuft(g, tip, prev, r, C) {
  let dx = tip[0] - prev[0], dy = tip[1] - prev[1]; const l = Math.hypot(dx, dy) || 1; dx /= l; dy /= l; const nx = -dy, ny = dx, up = ny < 0 ? 1 : -1;
  const at = (a, b, k) => [tip[0] + dx * a * r + nx * up * b * r, tip[1] + dy * a * r + ny * up * b * r - k * r];
  const L = [[...at(0.35, 0.25, 0.1), r, 2], [...at(-0.25, 0.55, 0), r * 0.72, 1], [...at(0.1, -0.5, -0.05), r * 0.66, 1], [...at(0.85, -0.1, -0.05), r * 0.55, 0], [...at(-0.6, -0.1, 0.05), r * 0.5, 0]];
  sbLeafMass(g, L, C);
}
// ---- bark: one flat sheet, a lit strip along its upper edge and a shaded strip beneath ----
function sbBark(g, pts, ws) {
  if (pts.length >= 3) { const r = subdivPoly(pts, ws, 5); pts = r[0]; ws = r[1]; }
  const n = pts.length, Lp = [], Rp = [];
  for (let i = 0; i < n; i++) { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)]; let dx = b[0] - a[0], dy = b[1] - a[1]; const l = Math.hypot(dx, dy) || 1; dx /= l; dy /= l;
    const w = ws[i] / 2; Lp.push([pts[i][0] - dy * w, pts[i][1] + dx * w]); Rp.push([pts[i][0] + dy * w, pts[i][1] - dx * w]); }
  const P = new Path2D(); pathOpen(P, Lp, 0.9); P.lineTo(Rp[n - 1][0], Rp[n - 1][1]); pathOpen(P, Rp.slice().reverse(), 0.9, false); P.closePath();
  pfill(g, P, PAL.bark, 0.8);
  g.save(); g.clip(P);
  const upIsR = Rp[n >> 1][1] < Lp[n >> 1][1], up = upIsR ? Rp : Lp, dn = upIsR ? Lp : Rp;
  const band = (A, B, k) => { const q = new Path2D(); A.forEach((p, i) => i ? q.lineTo(p[0], p[1]) : q.moveTo(p[0], p[1])); for (let i = n - 1; i >= 0; i--) q.lineTo(lerp(A[i][0], B[i][0], k), lerp(A[i][1], B[i][1], k)); q.closePath(); return q; };
  g.fillStyle = PAL.barkDk; g.fill(band(dn, up, 0.3));
  g.fillStyle = PAL.barkLit; g.fill(band(up, dn, 0.24));
  g.restore();
}
// ---- stones: a flat sheet with a lit cap; moss as little mint caps ----
function sbStone(g, pts, o = {}) {
  let minx = 1e9, maxx = -1e9, miny = 1e9, maxy = -1e9; for (const p of pts) { minx = Math.min(minx, p[0]); maxx = Math.max(maxx, p[0]); miny = Math.min(miny, p[1]); maxy = Math.max(maxy, p[1]); }
  const w = maxx - minx, h = maxy - miny, P = new Path2D(); pathClosed(P, pts, o.t === undefined ? 0.8 : o.t);
  pfill(g, P, PAL.stone, 0.8); g.save(); g.clip(P);
  const foot = new Path2D(); foot.ellipse(minx + w * 0.6, maxy + h * 0.2, w * 0.8, h * 0.42, 0, 0, TAU); g.fillStyle = PAL.stoneDk; g.fill(foot);
  const cap = new Path2D(); cap.ellipse(minx + w * 0.42, miny + h * 0.12, w * 0.52, h * 0.42, -0.1, 0, TAU); g.fillStyle = PAL.stoneLit; g.fill(cap);
  if (o.moss) { const m = new Path2D(); o.moss.forEach(([x, y, rx, ry]) => { m.moveTo(x + rx, y); m.ellipse(x, y, rx, ry, 0, 0, TAU); }); pfill(g, m, PAL.moss, 0.25); }
  g.restore();
}
// ---- pebbles: a flat oval and a paler cap, two tones and no more ----
function sbPebble(g, x, rx, ry) { const y = groundAt(x) - ry * 0.45, P = new Path2D(); P.ellipse(x, y, rx * 1.05, ry * 0.8, 0, 0, TAU); pfill(g, P, PAL.stone, 0.35);
  const C = new Path2D(); C.ellipse(x - rx * 0.22, y - ry * 0.24, rx * 0.6, ry * 0.4, -0.15, 0, TAU); g.fillStyle = PAL.stoneLit; g.fill(C); }
// ---- turf: a few little paper tufts, three blades each ----
function sbTurf(g, x0, x1, rows, yAt, skip) {
  const [d, sp, ph, th] = rows[0], S = sp * 6, P = new Path2D();
  for (let j = Math.floor(x0 / S) - 1; j * S < x1 + S; j++) {
    const jm = ((j % 1001) + 1001) % 1001, x = (j + ph + JIT[jm % 14]) * S; if (skip && skip(x)) continue;
    const y = yAt(x) + d * 0.4, hh = th * 0.9 * TUFTV[jm % 7][0];
    P.moveTo(x - 3, y); P.lineTo(x - hh * 0.45, y - hh * 0.8); P.lineTo(x - 1, y - 1); P.lineTo(x + 0.4, y - hh); P.lineTo(x + 1.4, y - 1); P.lineTo(x + hh * 0.5, y - hh * 0.75); P.lineTo(x + 3, y); P.closePath();
  }
  pfill(g, P, PAL.grassLit, 0.3);
}
// ---- ferns: paper fronds, the leaflets on one side lighter than the other ----
const SB_FERN = { a: '#4e9a86', b: '#86c6a4' }; // (bracken: rust and straw in autumn and winter, 06d)
function sbFern(g, x, y, len, ang, seed = 0, col = SB_FERN.a, col2 = SB_FERN.b) {
  const n = 11, curl = 0.075 + (seed % 3) * 0.012, pts = []; let a = ang, px = x, py = y;
  for (let i = 0; i <= n; i++) { pts.push([px, py, a]); a += curl * (ang > -PI / 2 ? 1 : -1); px += Math.cos(a) * len / n; py += Math.sin(a) * len / n; }
  const A = new Path2D(), B = new Path2D();
  for (let i = 1; i < n; i++) { const [px2, py2, a2] = pts[i], l = len * 0.24 * Math.sin(PI * (1 - i / n) * 0.9 + 0.2); leafShape(A, px2, py2, l, l * 0.3, a2 - 1.05); leafShape(B, px2, py2, l, l * 0.3, a2 + 1.05); }
  pfill(g, A, col, 0.35); pfill(g, B, col2, 0.35);
  g.strokeStyle = col; g.lineWidth = 1.4; g.lineCap = 'round'; g.beginPath(); g.moveTo(x, y); for (const p of pts) g.lineTo(p[0], p[1]); g.stroke();
}
// swap the building blocks while the storybook is on
{ const L0 = leafMass, B0 = barkFill, S0 = stone, T0 = turf, F0 = fern, C0 = crestRim;
  leafMass = (g, L, C, o) => STORY.on ? sbLeafMass(g, L, C, o) : L0(g, L, C, o);
  barkFill = (g, p, w, ph, m) => STORY.on ? sbBark(g, p, w) : B0(g, p, w, ph, m);
  stone = (g, p, o) => STORY.on ? sbStone(g, p, o) : S0(g, p, o);
  turf = (g, a, b, r, y, s) => STORY.on ? sbTurf(g, a, b, r, y, s) : T0(g, a, b, r, y, s);
  fern = (g, x, y, l, a, s, c, c2) => STORY.on ? sbFern(g, x, y, l, a, s) : F0(g, x, y, l, a, s, c, c2);
  crestRim = (...a) => STORY.on ? 0 : C0(...a);
  const PB0 = pebble; pebble = (g, x, rx, ry) => STORY.on ? sbPebble(g, x, rx, ry) : PB0(g, x, rx, ry);
}

// ---- the walnut's front clumps ----
// The swaying sprays drawn in front of the animals (FSPR, 07_dynamic.js) are, in the storybook, just a few clumps that
// wrap the walnut's two lowest limb tips: [x, y, rx, ry, template]
const WALNUT_FRONT = [[300, 728, 48, 36, 2], [1078, 736, 50, 36, 0]];
{ const I0 = initFoliageSprites; initFoliageSprites = function () { if (!STORY.on) return I0();
  if (SART.leaf < 0.6) return; const lk = SART.leaf >= 0.999 ? 1 : Math.max(SART.leaf, 0.72); /* (the season's leaf: 06d) */
  WALNUT_FRONT.forEach(([x, y, rx, ry, t], i) => { rx *= 1.15 * lk; ry *= 0.8 * lk; const f = { x, y, rx, ry, t, w: rx * 2 + 30, h: ry * 2 + 30, ph: i * 1.9 % TAU, b: 0 }; cutSpray(f, 2); FSPR.push(f); }); }; }


// ---- the ground: a card of turf over a shallow cut-away of soil, cut off square underneath ----
// The turf is a mint sheet; below it three shallow strata of pale peach card, each a sheet laid over the one beneath and
// casting its shadow on it. The whole ground card ends in a straight cut (SB_CUT_Y) with a crisp shadow on the book's
// page below. The pond's bowl is a shallow dip in the same card. Every band runs right down to the one beneath (no gaps),
// and the polylines are sampled on a fixed world grid, so neighbouring tiles meet without a seam.
const SB_STRATA = [[12, '#f6d6ad'], [34, '#efc19c'], [60, '#e3ad94']]; // [depth below the turf line, colour], shallowest first
const SB_CUT_Y = 1250, SB_PAGE = '#fcf1e2'; // where the ground card is cut off, and the page that shows below it
function sbGround(g, r) {
  const x0 = Math.floor(Math.max(-40, r.x0 - 34) / 4) * 4, x1 = Math.min(W.w + 40, r.x1 + 34), gy = x => groundAt(clamp(x, 0, W.w)), E = SB_CUT_Y;
  const line = d => x => Math.min(E, gy(x) + d + Math.sin(x * 0.013 + d) * (1.5 + d * 0.03) + Math.sin(x * 0.047 + d * 0.3) * 1.2);
  const band = (top, bot, col, sh) => { const P = new Path2D(); P.moveTo(x0, top(x0)); for (let x = x0 + 4; x <= x1; x += 4) P.lineTo(x, top(x)); P.lineTo(x1, top(x1));
    for (let x = x1; x >= x0; x -= 4) P.lineTo(x, bot(x)); P.lineTo(x0, bot(x0)); P.closePath(); pfill(g, P, col, sh); };
  // the page below the cut
  g.fillStyle = SB_PAGE; g.fillRect(x0, E - 6, x1 - x0, 1600 - E);
  // the strata, deepest first: each runs down under the next one's top (no gap), the deepest to the cut, whose shadow lands on the page
  for (let i = SB_STRATA.length - 1; i >= 0; i--) { const [d, col] = SB_STRATA[i], lo = i === SB_STRATA.length - 1 ? () => E : line(SB_STRATA[i + 1][0]);
    band(x => line(d)(x) - 3, lo, col, i === SB_STRATA.length - 1 ? 1.3 : 0.8); }
  // the turf: a mint sheet with a paler lip along its top
  band(x => gy(x), line(14), PAL.grass, 0.9);
  const lip = new Path2D(); lip.moveTo(x0, gy(x0)); for (let x = x0 + 4; x <= x1; x += 4) lip.lineTo(x, gy(x)); lip.lineTo(x1, gy(x1)); for (let x = x1; x >= x0; x -= 4) lip.lineTo(x, gy(x) + 3.2); lip.closePath(); g.fillStyle = PAL.grassLit; g.fill(lip);
  if (!SART.sum) sbGroundSeason(g, x0, x1, gy, line); /* (snow's lilac shade, autumn's fallen leaves: below) */
}
// the season on the turf: in winter the turf is snow, with a cool lilac shade sheet along its underside; in autumn
// fallen leaves lie scattered on it (thickest under the walnut and the oak)
const SB_LITTER_C = ['#e39a55', '#cf6f4e', '#efbf62', '#c98b4f'];
function sbGroundSeason(g, x0, x1, gy, line) {
  if (SART.snow > 0.05) { const P = new Path2D(), lo = line(14), hi = x => lerp(gy(x), lo(x), 0.55); P.moveTo(x0, hi(x0)); for (let x = x0 + 4; x <= x1; x += 4) P.lineTo(x, hi(x));
    for (let x = x1; x >= x0; x -= 4) P.lineTo(x, lo(x) + 0.5); P.closePath(); g.save(); g.globalAlpha = Math.min(1, SART.snow * 1.5); g.fillStyle = SNOW.shade; g.fill(P); g.restore();
    if (x1 > W.wx0 && x0 < W.wx1) { const a = Math.max(x0, W.wx0 + 6), b = Math.min(x1, W.wx1 - 6), U = new Path2D(); U.moveTo(a, gy(a) - 1); for (let x = a; x <= b; x += 4) U.lineTo(x, gy(x) - 1); /* (under the water the bed keeps its weed: no snow lies there) */
      for (let x = b; x >= a; x -= 4) U.lineTo(x, lo(x) + 0.5); U.closePath(); g.save(); g.beginPath(); g.rect(a, W.waterY + 6, b - a, 600); g.clip(); g.fillStyle = '#93c4a2'; g.fill(U); g.restore(); } }
  if (SART.litter > 0.05) { const L = [new Path2D(), new Path2D(), new Path2D(), new Path2D()];
    for (let j = Math.floor(x0 / 9); j * 9 < x1; j++) { const x = j * 9 + hash1(j) * 9; if (isWater(x) || isWater(x + 6)) continue;
      const near = Math.max(1 - Math.abs(x - 690) / 420, 1 - Math.abs(x - 3840) / 300, 0), keep = 0.12 + 0.7 * near; if (hash1(j * 3.1 + 7) > keep * SART.litter) continue;
      leafShape(L[((j * 7) % 4 + 4) % 4], x, gy(x) + 2.5 + hash1(j + 0.5) * 8, 5.5 + hash1(j * 1.7) * 2.5, 2.4, hash1(j * 2.3) * TAU); }
    L.forEach((P, i) => pfill(g, P, SB_LITTER_C[i], 0.25)); }
}
{ const D0 = drawGroundTile; drawGroundTile = (g, r) => STORY.on ? sbGround(g, r) : D0(g, r); }

// ---- the props, as paper ----
const SB_WOOD = { end: '#f4d9b9', ring: '#e4b996', core: '#f8e4c8' }; // cut and broken wood, pale inside the bark
function sbStump(g) {
  const s = SCN.stump, x = s.x, w = s.w, gy = groundAt(x) + 1.5, top = s.top, P = new Path2D();
  P.moveTo(x - w / 2, top); P.lineTo(x - w / 2 - 6, gy); P.quadraticCurveTo(x, gy + 1.5, x + w / 2 + 7, gy); P.lineTo(x + w / 2, top); P.closePath();
  pfill(g, P, PAL.bark); g.save(); g.clip(P); g.fillStyle = PAL.barkDk; g.fillRect(x - w / 2 - 8, top, w * 0.22 + 8, gy - top + 4); g.fillStyle = PAL.barkLit; g.fillRect(x + w * 0.18, top, w * 0.5, gy - top + 4); g.restore();
  // the cut top: three flat sheets of pale wood, the rings as a darker sheet with a paler heart set off centre
  const T = new Path2D(); T.ellipse(x, top + 2, w / 2, 6, 0, 0, TAU); pfill(g, T, SB_WOOD.end, 0.4);
  const R = new Path2D(); R.ellipse(x + 2, top + 2.2, w * 0.3, 3.7, 0, 0, TAU); g.fillStyle = SB_WOOD.ring; g.fill(R);
  const C = new Path2D(); C.ellipse(x + 4, top + 2.2, w * 0.13, 1.7, 0, 0, TAU); g.fillStyle = SB_WOOD.core; g.fill(C);
}
function sbLog(g) {
  const l = SCN.log, top = x => logTop(x), bot = x => groundAt(x) + 1.5, P = new Path2D(), x0 = l.x0, t0 = top(x0 + 14), h0 = bot(x0) - t0;
  // the west end is broken off: a few chunky teeth, not a ragged tear
  P.moveTo(x0 + 3, bot(x0)); P.lineTo(x0 - 3, t0 + h0 * 0.68); P.lineTo(x0 + 4, t0 + h0 * 0.5); P.lineTo(x0 - 2, t0 + h0 * 0.3); P.lineTo(x0 + 6, t0 + 2); P.lineTo(x0 + 14, t0);
  for (let x = x0 + 14; x <= l.x1 - 6; x += 10) P.lineTo(x, top(x));
  P.lineTo(l.x1, top(l.x1 - 6) + 4); P.lineTo(l.x1 + 4, bot(l.x1) - 10); P.lineTo(l.x1, bot(l.x1)); for (let x = l.x1; x >= x0; x -= 10) P.lineTo(x, bot(x)); P.closePath();
  pfill(g, P, PAL.bark); g.save(); g.clip(P);
  const strip = (f0, f1, col) => { const q = new Path2D(); for (let x = x0 - 6; x <= l.x1 + 6; x += 8) { const t = top(clamp(x, x0 + 14, l.x1 - 6)), y = lerp(t, bot(x), f0); x === x0 - 6 ? q.moveTo(x, y) : q.lineTo(x, y); }
    for (let x = l.x1 + 6; x >= x0 - 6; x -= 8) { const t = top(clamp(x, x0 + 14, l.x1 - 6)); q.lineTo(x, lerp(t, bot(x), f1)); } q.closePath(); g.fillStyle = col; g.fill(q); };
  // a clear sunlit strip along the top and a shaded one beneath, so the log reads as a round thing even from afar
  strip(-0.1, 0.3, '#e7bb9e'); strip(0.66, 1.1, PAL.barkDk);
  const M = new Path2D(); LOG_MOSS.forEach(([x, w, h]) => { M.moveTo(x + w, top(x) + 3); M.ellipse(x, top(x) + 3, w, h * 0.8, 0, 0, TAU); }); pfill(g, M, PAL.moss, 0.3);
  g.restore();
  // the broken end: a sliver of pale inner wood with two splinters standing proud
  const S = new Path2D(); S.moveTo(x0 + 4, bot(x0) - 2); S.lineTo(x0 - 1, t0 + h0 * 0.68); S.lineTo(x0 + 6, t0 + h0 * 0.5); S.lineTo(x0 + 1, t0 + h0 * 0.3); S.lineTo(x0 + 8, t0 + 3);
  S.lineTo(x0 + 22, t0 + 5); S.lineTo(x0 + 12, t0 + h0 * 0.3); S.lineTo(x0 + 17, t0 + h0 * 0.52); S.lineTo(x0 + 10, t0 + h0 * 0.62); S.lineTo(x0 + 12, bot(x0) - 4); S.closePath(); pfill(g, S, SB_WOOD.end, 0.5);
  // the sawn east end: end grain as flat sheets
  const ex = l.x1 - 2, ey = (top(l.x1 - 6) + bot(l.x1)) / 2, ry = (bot(l.x1) - top(l.x1 - 6)) / 2, E = new Path2D(); E.ellipse(ex, ey, 9, ry, 0, 0, TAU); pfill(g, E, SB_WOOD.end, 0.5);
  const ER = new Path2D(); ER.ellipse(ex + 1, ey + 1, 5.4, ry * 0.58, 0, 0, TAU); g.fillStyle = SB_WOOD.ring; g.fill(ER);
  const EC = new Path2D(); EC.ellipse(ex + 1.6, ey + 2, 2.2, ry * 0.22, 0, 0, TAU); g.fillStyle = SB_WOOD.core; g.fill(EC);
  const F = new Path2D(); for (const [fx, fo] of [[2830, 30], [2846, 22], [3060, 26]]) { const fy = top(fx) + fo; F.moveTo(fx + 13, fy); F.ellipse(fx, fy, 13, 5, -0.1, 0, PI, true); F.closePath(); } pfill(g, F, '#f7e2c2', 0.5);
  const St = new Path2D(), C = new Path2D(); for (const mx of [2790, 2803, 3120, 3172]) { const my = groundAt(mx); St.rect(mx - 1.4, my - 10, 2.8, 10); C.moveTo(mx + 7, my - 10); C.ellipse(mx, my - 10, 7, 5.5, 0, 0, PI, true); C.closePath(); }
  pfill(g, St, '#fbf0e2', 0.3); pfill(g, C, '#ee8f88', 0.5);
  g.fillStyle = '#fff4ea'; for (const mx of [2790, 2803, 3120, 3172]) { const my = groundAt(mx); g.beginPath(); g.arc(mx - 2, my - 12.5, 1.1, 0, TAU); g.arc(mx + 2.5, my - 11.8, 0.9, 0, TAU); g.fill(); }
}
function sbPost(g) {
  const x = SCN.post.x, top = SCN.post.top, gy = groundAt(x) + 1.5, P = new Path2D();
  P.moveTo(x - 11, top + 6); P.lineTo(x - 13, gy); P.lineTo(x + 12, gy); P.lineTo(x + 11, top + 6); P.closePath();
  pfill(g, P, '#c99a84'); g.save(); g.clip(P); g.fillStyle = '#e8bea5'; g.fillRect(x + 3, top, 12, gy - top + 4); g.fillStyle = '#a97a7c'; g.fillRect(x - 16, top, 7, gy - top + 4); g.restore();
  // the cap: a weathered block a little wider than the post, its sunlit top a paler sheet (the perch is its top)
  const C = new Path2D(); C.moveTo(x - 14, top + 9); C.lineTo(x - 14, top + 1.5); C.quadraticCurveTo(x - 14, top - 1, x - 10, top - 1); C.lineTo(x + 11, top - 1); C.quadraticCurveTo(x + 14, top - 1, x + 14, top + 1.5); C.lineTo(x + 14, top + 9); C.closePath();
  pfill(g, C, '#b98572', 0.6);
  const T = new Path2D(); T.moveTo(x - 13, top + 2.5); T.lineTo(x - 13, top + 1.2); T.quadraticCurveTo(x - 13, top - 0.2, x - 10, top - 0.2); T.lineTo(x + 11, top - 0.2); T.quadraticCurveTo(x + 13, top - 0.2, x + 13, top + 1.2); T.lineTo(x + 13, top + 3.5); T.closePath(); g.fillStyle = '#edc9b0'; g.fill(T);
}
{ const S0 = drawStump, L0 = drawLog, P0 = drawPost; drawStump = g => STORY.on ? sbStump(g) : S0(g); drawLog = g => STORY.on ? sbLog(g) : L0(g); drawPost = g => STORY.on ? sbPost(g) : P0(g); }

// ---- the background, as layers of card ----
const smooth = (K, every) => K.filter((_, i) => i % every === 0 || i === K.length - 1);
const sbBand = (r, f, step = 6) => { const P = new Path2D(); P.moveTo(r.x0 - 40, 1800); for (let x = r.x0 - 40; x <= r.x1 + 40; x += step) P.lineTo(x, f(x)); P.lineTo(r.x1 + 40, f(r.x1 + 40)); P.lineTo(r.x1 + 40, 1800); P.closePath(); return P; };
// The bands step down in value toward the viewer (lilac range, rose foothills, two teal ridges, the deep treeline) and
// then up again for the sunlit meadow: at night the land is washed indigo and loses most of its contrast, so the steps
// are wide enough by day that each layer still reads as its own sheet in the dark.
const SB_BAND = { mtn: '#d2b9e2', mtnLit: '#e7d7ef', foot: '#cf9fc4', fringe: '#5e9a8a', ridge: '#80b9a7', ridgeF: '#70ab98',
  fir: '#3b7d74', firLit: '#5a9a8c', tree: '#4f9485', treeLit: '#76b49f', bloom: '#d09ea6', bloomLit: '#e4bdbc', meadowF: '#c6e7ad', meadowM: '#afdc97', meadowN: '#cdeba0' };
// the far range: one lilac sheet, and on each peak one paler sheet cut along its sunlit (left) flank, from the summit
// down to the foot of the range, its inner edge a gentle curve
BG.hills.storyFn = function (g, r) {
  const B = baseY(0.06), Y = h => B - h * 0.92, back = smooth(MTN_BACK, 2).map(([x, h]) => [x, Y(h)]);
  const P = new Path2D(); P.moveTo(-1800, 1800); P.lineTo(-1800, back[0][1]); pathOpen(P, back, 0.4, false); P.lineTo(2100, back[back.length - 1][1]); P.lineTo(2100, 1800); P.closePath();
  pfill(g, P, SB_BAND.mtn);
  g.save(); g.clip(P); const L = new Path2D();
  let prev = 0; for (const f of MTN_FACETS) { const [sx, sh] = f[0], vi = MTN_BACK.findIndex(k => k[0] === sx); let v = vi; // the valley: the lowest point since the last summit
    for (let i = prev; i < vi; i++) if (MTN_BACK[i][1] < MTN_BACK[v][1]) v = i; prev = vi;
    const flank = MTN_BACK.slice(v, vi + 1).map(([x, h]) => [x, Y(h)]).reverse(), [vx, vy] = flank[flank.length - 1], span = sx - vx, foot = B + 30;
    L.moveTo(sx, Y(sh)); for (const [x, y] of flank) L.lineTo(x, y); L.lineTo(vx + span * 0.3, foot); L.lineTo(sx - span * 0.08, foot);
    L.quadraticCurveTo(sx + span * 0.12, (Y(sh) + foot) * 0.5, sx, Y(sh)); L.closePath(); }
  g.fillStyle = SB_BAND.mtnLit; g.fill(L);
  if (SART.snowline < 190) { /* snowcaps (06d): a zig-zag-edged sheet above the snowline, paler on the sunlit flanks */
    const C = new Path2D(), sl = Y(SART.snowline); C.moveTo(-1800, B - 400); C.lineTo(-1800, sl);
    for (let x = -1800, i = 0; x <= 2100; x += 13, i++) C.lineTo(x, sl + (i % 2 ? 7 : -3) + Math.sin(x * 0.031) * 6 + Math.sin(x * 0.0113) * 9);
    C.lineTo(2100, B - 400); C.closePath(); pfill(g, C, SNOW.shade, 0.5); g.clip(C); g.fillStyle = SNOW.body; g.fill(L); }
  g.restore();
  const front = smooth(MTN_FRONT, 1).map(([x, h]) => [x, B + 8 - h]); const F = new Path2D(); F.moveTo(-1800, 1800); F.lineTo(-1800, front[0][1]); pathOpen(F, front, 1, false); F.lineTo(2150, front[front.length - 1][1]); F.lineTo(2150, 1800); F.closePath();
  if (SART.snow > 0.05) { pfill(g, F, SNOW.body); g.save(); g.translate(0, 3.5 * SART.snow); pfill(g, F, SB_BAND.foot, 0); g.restore(); } /* (winter: snow along their crests) */
  else pfill(g, F, SB_BAND.foot); /* the foothills: a deeper rose-mauve, so they read as land, not as the sky's pink band */
};
// two teal ridges, a fringe of little crowns along the back one; no ruins (too small to read)
BG.ridge.storyFn = function (g, r) {
  const B = baseY(0.15), hb = x => knotY(RIDGE_BACK, x);
  const fr = new Path2D(); for (let x0 = Math.floor((r.x0 - 80) / 52) * 52; x0 < r.x1 + 80; x0 += 52) for (const [dx, h] of FRINGE) { const x = x0 + dx, rr = h * 0.75; fr.moveTo(x + rr, B - hb(x) - h * 0.3); fr.arc(x, B - hb(x) - h * 0.3, rr, 0, TAU); }
  pfill(g, fr, SB_BAND.fringe, 0.6);
  if (SART.snow > 0.05) { const dy = 3.5 * SART.snow, lip = (P, col) => { pfill(g, P, SNOW.body); g.save(); g.translate(0, dy); g.fillStyle = col; g.fill(P); g.restore(); }; /* (winter: a white lip of snow along each crest) */
    const fs = new Path2D(); for (let x0 = Math.floor((r.x0 - 80) / 52) * 52; x0 < r.x1 + 80; x0 += 52) for (const [dx, h] of FRINGE) if ((dx + x0 / 52) % 3 < 1.5) { const x = x0 + dx, rr = h * 0.75, cy = B - hb(x) - h * 0.3; fs.moveTo(x - rr * 0.8, cy - rr * 0.4); fs.ellipse(x, cy, rr * 0.82, rr * 0.82, 0, PI + 0.5, TAU - 0.5); fs.closePath(); }
    g.fillStyle = SNOW.body; g.fill(fs);
    lip(sbBand(r, x => B - hb(x), 8), SB_BAND.ridge); lip(sbBand(r, x => B + 10 - knotY(RIDGE_FRONT, x), 8), SB_BAND.ridgeF); return; }
  pfill(g, sbBand(r, x => B - hb(x), 8), SB_BAND.ridge);
  pfill(g, sbBand(r, x => B + 10 - knotY(RIDGE_FRONT, x), 8), SB_BAND.ridgeF);
};
// the far treeline: fewer, bigger crowns standing shoulder to shoulder on the meadow's edge (no stick trunks), heights
// varied, each with one small lit sheet set off toward the light; now and then a fir, a poplar, or a tree in blossom
const SB_FOREST_H = [1, 0.8, 1.18, 0.9, 1.25, 0.78, 1.08, 0.95, 1.2, 0.85, 1.12, 0.76, 1.02];
BG.forest.storyFn = function (g, r) {
  const B = baseY(0.3);
  for (const row of [0, 1]) {
    const by = B + row * 6, hs = row ? 1 : 0.86, off = row ? 0 : 270, hk = row ? 0 : 0.28;
    const Pd = new Path2D(), Pl = new Path2D(), Fd = new Path2D(), Fl = new Path2D(), Bd = new Path2D(), Bl = new Path2D(), Fs = SART.snow > 0.05 ? new Path2D() : null, ck = SART.midLeaf, caps = [];
    for (const [si, sx, sc] of FOREST_RUN) { const x0 = sx + off; if (x0 + 560 < r.x0 - 40 || x0 > r.x1 + 40) continue;
      FOREST_SEG[si].forEach(([dx, h0, rr, kind], ti) => { if ((ti * 3 + si + row) % 5 > 1) return; // two in five
        const x = x0 + dx; if (x < r.x0 - 50 || x > r.x1 + 50) return;
        const hv = SB_FOREST_H[(ti + si * 5 + row * 3) % SB_FOREST_H.length], ty = by - hillY('f', x) + 4, h = h0 * sc * hs * hv * 1.15, R = rr * 1.45 * hs * (0.85 + hv * 0.15);
        if (kind === 1) { const top = ty - h * 1.1; Fd.moveTo(x, top); Fd.quadraticCurveTo(x + R * 0.5, ty - h * 0.5, x + R * 0.8, ty); Fd.lineTo(x - R * 0.8, ty); Fd.quadraticCurveTo(x - R * 0.5, ty - h * 0.5, x, top); Fd.closePath();
          Fl.moveTo(x, top); Fl.quadraticCurveTo(x - R * 0.5, ty - h * 0.5, x - R * 0.8, ty); Fl.lineTo(x - R * 0.3, ty); Fl.quadraticCurveTo(x - R * 0.2, ty - h * 0.5, x, top); Fl.closePath();
          if (Fs) { const H = ty - top, t = 2.4 + 1.6 * SART.snow; for (const f of [0, 0.42]) { const y0 = top + H * f, y1 = top + H * (f + 0.2), w1 = R * 0.8 * Math.sqrt(f + 0.2) * 0.95; /* (snow shelves: 06d) */
            Fs.moveTo(x, y0 - (f ? 0 : 1)); Fs.lineTo(x + w1, y1); Fs.lineTo(x + w1 * 0.7, y1 + 1); Fs.lineTo(x, y0 + t); Fs.lineTo(x - w1 * 0.7, y1 + 1); Fs.lineTo(x - w1, y1); Fs.closePath(); } }
          return; }
        const bl = (ti + si * 2 + row) % 13 < (SART.bloom > 0.3 ? 4 : 1), D = bl ? Bd : Pd, L = bl ? Bl : Pl; /* (spring: more trees in blossom) */
        const rx = (kind === 2 ? R * 0.55 : R) * ck, ry = (kind === 2 ? h * 0.55 : Math.max(R * 0.9, h * 0.5)) * ck, cy = ty - ry + 2;
        D.moveTo(x + rx, cy); D.ellipse(x, cy, rx, ry, 0, 0, TAU); if (Fs) caps.push([x, cy, rx, ry]);
        const lr = Math.min(rx, ry) * 0.35, lx = x - rx * 0.38, ly = cy - ry * 0.42; L.moveTo(lx + lr, ly); L.ellipse(lx, ly, lr, lr * (kind === 2 ? 1.5 : 0.9), 0, 0, TAU);
      }); }
    pfill(g, Fd, sbHz(SB_BAND.fir, hk), 0.6); g.fillStyle = sbHz(SB_BAND.firLit, hk); g.fill(Fl); if (Fs) pfill(g, Fs, SNOW.body, 0.3);
    pfill(g, Pd, sbHz(SB_BAND.tree, hk), 0.6); g.fillStyle = sbHz(SB_BAND.treeLit, hk); g.fill(Pl);
    pfill(g, Bd, sbHz(SB_BAND.bloom, hk), 0.6); g.fillStyle = sbHz(SB_BAND.bloomLit, hk); g.fill(Bl);
    if (caps.length) snowCaps(g, caps, SART.snow); /* (winter: snow on the crowns, 06d) */
  }
  pfill(g, sbBand(r, x => B + 6 - hillY('f', x) * 0.85, 8), SB_BAND.meadowF);
};
// the middle-distance trees: most mint or teal, some in pink blossom, some in peach
const SB_TREE_C = [
  { dk: '#5aa58f', mid: '#76b99c', lit: '#98cfa9', sun: '#bde0b6', trunk: '#b38277' },
  { dk: '#e7a0a8', mid: '#f1b6b6', lit: '#f7cfc6', sun: '#fbe3d8', trunk: '#b38277' },
  { dk: '#e9ae82', mid: '#f2c592', lit: '#f8daa8', sun: '#fcebc6', trunk: '#b38277' },
  { dk: '#4f9488', mid: '#6aab98', lit: '#8cc2a6', sun: '#b0d8b4', trunk: '#a9787a' },
];
const SB_TREE_PICK = [0, 1, 3, 0, 2, 0, 3, 1, 0, 2, 3, 0];
// their crowns, as paper: four to six lobes in three sizes, the biggest off centre, never two equal lobes on top
// (lobes [dx, dy, r, tone], origin at the foot of the trunk; the trunks are the illustration's own)
const SB_MOTIF = {
  oakA: [[14, -104, 40, 2], [-30, -90, 27, 1], [-12, -132, 21, 2], [46, -80, 22, 1], [-52, -72, 15, 0]],
  oakB: [[-10, -128, 37, 2], [26, -104, 27, 1], [-40, -102, 21, 1], [30, -148, 17, 2], [6, -88, 20, 0]],
  oakC: [[-18, -86, 36, 2], [30, -80, 28, 1], [62, -62, 17, 1], [-56, -64, 20, 0], [12, -112, 19, 2]],
  pop: [[0, -98, 19, 2], [-5, -72, 15, 1], [5, -128, 13, 2], [-2, -150, 8, 1], [1, -54, 10, 0]], /* (the lowest lobe sits on the trunk's top: no gap) */
  shrub: [[-8, -16, 21, 2], [18, -12, 14, 1], [-30, -10, 12, 1], [8, -32, 11, 2]],
};
BG.mid.storyFn = function (g, r) {
  const B = baseY(0.55); let banded = false;
  const band = () => { banded = true; pfill(g, sbBand(r, x => B + 2 - hillY('m', x)), SB_BAND.meadowM); };
  MIDT.forEach(([mk, x, s, flip, back], i) => {
    if (!back && !banded) band(); if (x < r.x0 - 160 || x > r.x1 + 160) return;
    const BB = B - hillY('m', x) + (back ? 9 : 2), C0 = SB_TREE_C[SB_TREE_PICK[((i + Math.round(x / 97)) % 12 + 12) % 12]];
    const C = back ? { dk: sbHz(C0.dk, 0.22), mid: sbHz(C0.mid, 0.22), lit: sbHz(C0.lit, 0.22), sun: sbHz(C0.sun, 0.22), trunk: sbHz(C0.trunk, 0.22) } : C0;
    const m = TREE_MOTIF[mk], L = SB_MOTIF[mk];
    if (!SART.sum) { midTreeSeason(g, m, L, x, BB + 2, s, flip, C, back); return; } /* (the season's trees: 06d) */
    withShadow(g, 0.7, () => motifTree(g, L ? Object.assign({}, m, { lobes: L }) : m, x, BB + 2, s, flip, C, 0));
  });
  if (!banded) band();
};
// the hedgerow's shrubs: lopsided clumps, one big lobe off to one side ([u, v, r, tone] in units of the shrub's size)
const SB_SHRUB_T = [
  [[-0.55, -0.32, 0.6, 1], [0.28, -0.56, 0.86, 2], [1.0, -0.24, 0.42, 1], [-0.2, -1.02, 0.36, 2]],
  [[-0.72, -0.28, 0.5, 1], [0.02, -0.6, 0.8, 2], [0.76, -0.34, 0.58, 1], [0.44, -1.08, 0.34, 2]],
  [[-0.82, -0.24, 0.44, 0], [-0.2, -0.56, 0.76, 2], [0.6, -0.4, 0.56, 1], [1.06, -0.2, 0.32, 1], [-0.58, -0.98, 0.32, 2]]];
const SB_NEAR_C = { dk: '#5fa98f', mid: '#7cbf9c', lit: '#a0d4aa', sun: '#c2e5ba', grass: '#97cf8e' }; // (the season turns it: 06d)
BG.near.storyFn = function (g, r) {
  const B = baseY(0.8), yAt = x => B + 2 - hillY('n', x);
  pfill(g, sbBand(r, yAt), SB_BAND.meadowN);
  const C = SB_NEAR_C, T = new Path2D();
  for (const [x, kind, sz, tp] of NEART) {
    if (x < r.x0 - 120 || x > r.x1 + 120) continue; const by = yAt(x);
    if (kind === 's') { g.save(); g.beginPath(); g.rect(x - sz * 2.5, by - sz * 3.5, sz * 5, sz * 3.5 + 2.5); g.clip(); sbLeafMass(g, SB_SHRUB_T[tp].map(([u, v, k, t]) => [x + u * sz, by + 2 + v * sz, k * sz, t]), C); g.restore(); }
    else for (const [dx, h, a] of GCLUMP.slice(0, 6)) { const bx = x + dx * sz * 0.8, hh = h * sz * 0.6, tx = bx + Math.sin(a) * hh; T.moveTo(bx - 1.6, by + 2); T.lineTo(tx, by + 2 - hh); T.lineTo(bx + 1.6, by + 2); T.closePath(); }
  }
  pfill(g, T, SB_NEAR_C.grass, 0.3);
  sbTurf(g, r.x0, r.x1, NEAR_TURF, yAt);
};
