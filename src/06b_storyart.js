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
function sbFern(g, x, y, len, ang, seed = 0, col = '#4e9a86', col2 = '#86c6a4') {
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
}

// ---- the ground: turf over soil cut away in strata, each stratum a sheet overlapping the one below ----
const SB_STRATA = [[150, '#b47f86'], [96, '#cd927f'], [54, '#e0a684'], [22, '#ecbf95']]; // [depth below the turf, colour], deepest first
function sbGround(g, r) {
  const x0 = Math.max(-40, r.x0 - 34), x1 = Math.min(W.w + 40, r.x1 + 34), gy = x => groundAt(clamp(x, 0, W.w));
  const line = d => x => gy(x) + d + Math.sin(x * 0.019 + d) * (2 + d * 0.04) + Math.sin(x * 0.061 + d * 0.3) * 1.6;
  const band = (top, bot, col, sh) => { const P = new Path2D(); P.moveTo(x0, top(x0)); for (let x = x0 + 4; x <= x1; x += 4) P.lineTo(x, top(x)); P.lineTo(x1, top(x1));
    if (bot) { for (let x = x1; x >= x0; x -= 4) P.lineTo(x, bot(x)); P.lineTo(x0, bot(x0)); } else { P.lineTo(x1, 1760); P.lineTo(x0, 1760); } P.closePath(); pfill(g, P, col, sh); };
  // deepest first, so each stratum's lower edge casts its shadow on the one beneath
  SB_STRATA.forEach(([d, col], i) => band(line(d), i ? line(SB_STRATA[i - 1][0]) : null, col, 0.9));
  // a few pebbles set in the soil
  BURIED.forEach(([x, d, rr], bi) => { if (bi % 2 || x < x0 || x > x1) return; const y = gy(x) + 40 + d * 1.1, P = new Path2D(); P.ellipse(x, y, rr * 1.7, rr * 1.15, 0.2, 0, TAU); pfill(g, P, d > 90 ? '#d7a99a' : '#f2d2b4', 0.4); });
  // the turf: a mint sheet with a paler lip along its top
  band(x => gy(x), line(14), PAL.grass, 1);
  const lip = new Path2D(); lip.moveTo(x0, gy(x0)); for (let x = x0 + 4; x <= x1; x += 4) lip.lineTo(x, gy(x)); for (let x = x1; x >= x0; x -= 4) lip.lineTo(x, gy(x) + 3.2); lip.closePath(); g.fillStyle = PAL.grassLit; g.fill(lip);
  sbTurf(g, x0, x1, GROUND_TURF, x => gy(x), x => isWater(x) || isWater(x + 3));
  // a scatter of little paper flowers on the turf
  DETAILS.forEach(([x, d, kind], di) => { if (di % 3 || x < x0 - 12 || x > x1 + 12 || isWater(x) || isWater(x + 8)) return; if (kind !== 'clov' && kind !== 'seed') return;
    const y = gy(x) + 5 + d * 0.3, P = new Path2D(); for (let k = 0; k < 5; k++) { const a = k / 5 * TAU; P.moveTo(x + Math.cos(a) * 2.2 + 1.3, y + Math.sin(a) * 1.6); P.arc(x + Math.cos(a) * 2.2, y + Math.sin(a) * 1.6, 1.3, 0, TAU); }
    pfill(g, P, di % 2 ? '#fbeef0' : '#f7c9d2', 0.25); g.fillStyle = '#f3c86a'; g.beginPath(); g.arc(x, y, 1, 0, TAU); g.fill(); });
}
{ const D0 = drawGroundTile; drawGroundTile = (g, r) => STORY.on ? sbGround(g, r) : D0(g, r); }

// ---- the props, as paper ----
function sbStump(g) {
  const s = SCN.stump, x = s.x, w = s.w, gy = groundAt(x) + 1.5, top = s.top, P = new Path2D();
  P.moveTo(x - w / 2, top); P.lineTo(x - w / 2 - 6, gy); P.quadraticCurveTo(x, gy + 1.5, x + w / 2 + 7, gy); P.lineTo(x + w / 2, top); P.closePath();
  pfill(g, P, PAL.bark); g.save(); g.clip(P); g.fillStyle = PAL.barkDk; g.fillRect(x - w / 2 - 8, top, w * 0.22 + 8, gy - top + 4); g.fillStyle = PAL.barkLit; g.fillRect(x + w * 0.18, top, w * 0.5, gy - top + 4); g.restore();
  const T = new Path2D(); T.ellipse(x, top + 2, w / 2, 6, 0, 0, TAU); pfill(g, T, '#f2d3b2', 0.4);
  g.strokeStyle = 'rgba(205,150,126,0.7)'; g.lineWidth = 1; for (const k of [0.33, 0.66]) { g.beginPath(); g.ellipse(x + 1, top + 2, w / 2 * k, 6 * k, 0, 0, TAU); g.stroke(); }
}
function sbLog(g) {
  const l = SCN.log, top = x => logTop(x), bot = x => groundAt(x) + 1.5, P = new Path2D();
  P.moveTo(l.x0, bot(l.x0)); P.lineTo(l.x0 - 4, top(l.x0 + 14) + 10); P.lineTo(l.x0 + 6, top(l.x0 + 14) - 4); P.lineTo(l.x0 + 14, top(l.x0 + 14));
  for (let x = l.x0 + 14; x <= l.x1 - 6; x += 10) P.lineTo(x, top(x));
  P.lineTo(l.x1, top(l.x1 - 6) + 4); P.lineTo(l.x1 + 4, bot(l.x1) - 10); P.lineTo(l.x1, bot(l.x1)); for (let x = l.x1; x >= l.x0; x -= 10) P.lineTo(x, bot(x)); P.closePath();
  pfill(g, P, PAL.bark); g.save(); g.clip(P);
  const strip = (f0, f1, col) => { const q = new Path2D(); for (let x = l.x0 - 6; x <= l.x1 + 6; x += 8) { const t = top(clamp(x, l.x0 + 14, l.x1 - 6)), y = lerp(t, bot(x), f0); x === l.x0 - 6 ? q.moveTo(x, y) : q.lineTo(x, y); }
    for (let x = l.x1 + 6; x >= l.x0 - 6; x -= 8) { const t = top(clamp(x, l.x0 + 14, l.x1 - 6)); q.lineTo(x, lerp(t, bot(x), f1)); } q.closePath(); g.fillStyle = col; g.fill(q); };
  strip(-0.1, 0.24, PAL.barkLit); strip(0.68, 1.1, PAL.barkDk);
  const M = new Path2D(); LOG_MOSS.forEach(([x, w, h]) => { M.moveTo(x + w, top(x) + 3); M.ellipse(x, top(x) + 3, w, h * 0.8, 0, 0, TAU); }); pfill(g, M, PAL.moss, 0.3);
  g.restore();
  const ex = l.x1 - 2, ey = (top(l.x1 - 6) + bot(l.x1)) / 2, ry = (bot(l.x1) - top(l.x1 - 6)) / 2, E = new Path2D(); E.ellipse(ex, ey, 9, ry, 0, 0, TAU); pfill(g, E, '#f2d3b2', 0.5);
  g.strokeStyle = 'rgba(205,150,126,0.7)'; g.lineWidth = 1; g.beginPath(); g.ellipse(ex + 1, ey, 4.5, ry * 0.5, 0, 0, TAU); g.stroke();
  const F = new Path2D(); for (const [fx, fo] of [[2830, 30], [2846, 22], [3060, 26]]) { const fy = top(fx) + fo; F.moveTo(fx + 13, fy); F.ellipse(fx, fy, 13, 5, -0.1, 0, PI, true); F.closePath(); } pfill(g, F, '#f7e2c2', 0.5);
  const S = new Path2D(), C = new Path2D(); for (const mx of [2790, 2803, 3120, 3172]) { const my = groundAt(mx); S.rect(mx - 1.4, my - 10, 2.8, 10); C.moveTo(mx + 7, my - 10); C.ellipse(mx, my - 10, 7, 5.5, 0, 0, PI, true); C.closePath(); }
  pfill(g, S, '#fbf0e2', 0.3); pfill(g, C, '#ee8f88', 0.5);
  g.fillStyle = '#fff4ea'; for (const mx of [2790, 2803, 3120, 3172]) { const my = groundAt(mx); g.beginPath(); g.arc(mx - 2, my - 12.5, 1.1, 0, TAU); g.arc(mx + 2.5, my - 11.8, 0.9, 0, TAU); g.fill(); }
}
function sbPost(g) {
  const x = SCN.post.x, top = SCN.post.top, gy = groundAt(x) + 1.5, P = new Path2D();
  P.moveTo(x - 12, top + 3); P.lineTo(x - 14, gy); P.lineTo(x + 13, gy); P.lineTo(x + 12, top + 3); P.lineTo(x, top - 1); P.closePath();
  pfill(g, P, '#c99a84'); g.save(); g.clip(P); g.fillStyle = '#e6b9a0'; g.fillRect(x + 2, top - 4, 14, gy - top + 8); g.fillStyle = '#a97a7c'; g.fillRect(x - 16, top - 4, 6, gy - top + 8); g.restore();
}
{ const S0 = drawStump, L0 = drawLog, P0 = drawPost; drawStump = g => STORY.on ? sbStump(g) : S0(g); drawLog = g => STORY.on ? sbLog(g) : L0(g); drawPost = g => STORY.on ? sbPost(g) : P0(g); }

// ---- the background, as layers of card ----
const smooth = (K, every) => K.filter((_, i) => i % every === 0 || i === K.length - 1);
const SB_RUIN_C = { base: '#f3e0d2', lit: '#fdf2e8', dk: '#d0aaa8', turf: '#9cc9b4' };
const sbBand = (r, f, step = 6) => { const P = new Path2D(); P.moveTo(r.x0 - 40, 1800); for (let x = r.x0 - 40; x <= r.x1 + 40; x += step) P.lineTo(x, f(x)); P.lineTo(r.x1 + 40, f(r.x1 + 40)); P.lineTo(r.x1 + 40, 1800); P.closePath(); return P; };
BG.hills.storyFn = function (g, r) {
  const B = baseY(0.06), back = smooth(MTN_BACK, 2).map(([x, h]) => [x, B - h * 0.92]);
  const P = new Path2D(); P.moveTo(-1800, 1800); P.lineTo(-1800, back[0][1]); pathOpen(P, back, 0.4, false); P.lineTo(2100, back[back.length - 1][1]); P.lineTo(2100, 1800); P.closePath();
  pfill(g, P, '#d0b0dc');
  g.save(); g.clip(P); g.fillStyle = '#e8d2ec'; for (const f of MTN_FACETS) { const q = new Path2D(); pathClosed(q, f.map(([x, h]) => [x, B - h * 0.92]), 0.6); g.fill(q); } g.restore();
  const front = smooth(MTN_FRONT, 1).map(([x, h]) => [x, B + 8 - h]); const F = new Path2D(); F.moveTo(-1800, 1800); F.lineTo(-1800, front[0][1]); pathOpen(F, front, 1, false); F.lineTo(2150, front[front.length - 1][1]); F.lineTo(2150, 1800); F.closePath();
  pfill(g, F, '#cf9fc4'); /* the foothills: a deeper rose-mauve, so they read as land, not as the sky's pink band */
};
BG.ridge.storyFn = function (g, r) {
  const B = baseY(0.15), hb = x => knotY(RIDGE_BACK, x);
  const fr = new Path2D(); for (let x0 = Math.floor((r.x0 - 80) / 52) * 52; x0 < r.x1 + 80; x0 += 52) for (const [dx, h] of FRINGE) { const x = x0 + dx, rr = h * 0.75; fr.moveTo(x + rr, B - hb(x) - h * 0.3); fr.arc(x, B - hb(x) - h * 0.3, rr, 0, TAU); }
  pfill(g, fr, '#86c4ae', 0.6);
  pfill(g, sbBand(r, x => B - hb(x), 8), '#a8d9c4');
  withShadow(g, 0.5, () => { for (const [k, x, sc, row] of RIDGE_RUINS) if (!row && x > r.x0 - 60 && x < r.x1 + 60) ruin(g, k, x, B - hb(x) + 1, sc, SB_RUIN_C); });
  pfill(g, sbBand(r, x => B + 10 - knotY(RIDGE_FRONT, x), 8), '#96cfb6');
  withShadow(g, 0.5, () => { for (const [k, x, sc, row] of RIDGE_RUINS) if (row && x > r.x0 - 60 && x < r.x1 + 60) ruin(g, k, x, B + 10 - knotY(RIDGE_FRONT, x) + 1, sc, SB_RUIN_C); });
};
BG.forest.storyFn = function (g, r) {
  const B = baseY(0.3);
  for (const row of [0, 1]) {
    const by = B + row * 6, hs = row ? 1 : 0.86, off = row ? 0 : 270, hk = row ? 0 : 0.28;
    const Pd = new Path2D(), Pl = new Path2D(), Pt = new Path2D(), Fd = new Path2D(), Fl = new Path2D(), Bd = new Path2D(), Bl = new Path2D();
    for (const [si, sx, sc] of FOREST_RUN) { const x0 = sx + off; if (x0 + 560 < r.x0 - 40 || x0 > r.x1 + 40) continue;
      FOREST_SEG[si].forEach(([dx, h0, rr, kind], ti) => { const x = x0 + dx; if (x < r.x0 - 30 || x > r.x1 + 30) return;
        const ty = by - hillY('f', x), h = h0 * sc * hs, R = rr * (0.9 + sc * 0.1) * hs;
        if (kind === 1) { const top = ty - h; Fd.moveTo(x, top); Fd.lineTo(x + R * 0.75, ty - h * 0.08); Fd.lineTo(x - R * 0.75, ty - h * 0.08); Fd.closePath(); Fl.moveTo(x, top); Fl.lineTo(x + R * 0.75, ty - h * 0.08); Fl.lineTo(x + R * 0.1, ty - h * 0.08); Fl.closePath(); Pt.rect(x - 1, ty - h * 0.1, 2, h * 0.1 + 1); return; }
        const bl = (ti * 7 + si * 3 + row) % 6 === 0, D = bl ? Bd : Pd, L = bl ? Bl : Pl;
        if (kind === 2) { D.moveTo(x + R * 0.5, ty - h * 0.55); D.ellipse(x, ty - h * 0.55, R * 0.5, h * 0.48, 0, 0, TAU); L.moveTo(x - R * 0.15 + R * 0.24, ty - h * 0.68); L.ellipse(x - R * 0.15, ty - h * 0.68, R * 0.24, h * 0.26, 0, 0, TAU); Pt.rect(x - 1, ty - h * 0.12, 2, h * 0.12 + 1); return; }
        const cy = ty - h + R; Pt.rect(x - 1.2, cy, 2.4, ty - cy + 1); D.moveTo(x + R, cy); D.arc(x, cy, R, 0, TAU); L.moveTo(x - R * 0.12 + R * 0.52, cy - R * 0.28); L.arc(x - R * 0.12, cy - R * 0.28, R * 0.52, 0, TAU);
      }); }
    g.fillStyle = sbHz('#a9787a', hk); g.fill(Pt);
    pfill(g, Fd, sbHz('#4f9488', hk), 0.6); g.fillStyle = sbHz('#6fae9f', hk); g.fill(Fl);
    pfill(g, Pd, sbHz('#76b89c', hk), 0.6); pfill(g, Pl, sbHz('#a2d2b1', hk), 0.3);
    pfill(g, Bd, sbHz('#efb0b4', hk), 0.6); pfill(g, Bl, sbHz('#f8d2cd', hk), 0.3);
  }
  pfill(g, sbBand(r, x => B + 6 - hillY('f', x) * 0.85, 8), '#b5e0a0');
  withShadow(g, 0.5, () => { for (const [k, x, sc] of FOREST_RUINS) if (x > r.x0 - 60 && x < r.x1 + 60) ruin(g, k, x, B + 6 - hillY('f', x) * 0.85 + 1.5, sc, SB_RUIN_C); });
};
// the middle-distance trees: most mint or teal, some in pink blossom, some in peach
const SB_TREE_C = [
  { dk: '#5aa58f', mid: '#76b99c', lit: '#98cfa9', sun: '#bde0b6', trunk: '#b38277' },
  { dk: '#e7a0a8', mid: '#f1b6b6', lit: '#f7cfc6', sun: '#fbe3d8', trunk: '#b38277' },
  { dk: '#e9ae82', mid: '#f2c592', lit: '#f8daa8', sun: '#fcebc6', trunk: '#b38277' },
  { dk: '#4f9488', mid: '#6aab98', lit: '#8cc2a6', sun: '#b0d8b4', trunk: '#a9787a' },
];
const SB_TREE_PICK = [0, 1, 3, 0, 2, 0, 3, 1, 0, 2, 3, 0];
BG.mid.storyFn = function (g, r) {
  const B = baseY(0.55); let banded = false;
  const band = () => { banded = true; pfill(g, sbBand(r, x => B + 2 - hillY('m', x)), '#bde59c'); };
  MIDT.forEach(([mk, x, s, flip, back], i) => {
    if (!back && !banded) band(); if (x < r.x0 - 160 || x > r.x1 + 160) return;
    const BB = B - hillY('m', x) + (back ? 9 : 2), C0 = SB_TREE_C[SB_TREE_PICK[((i + Math.round(x / 97)) % 12 + 12) % 12]];
    const C = back ? { dk: sbHz(C0.dk, 0.22), mid: sbHz(C0.mid, 0.22), lit: sbHz(C0.lit, 0.22), sun: sbHz(C0.sun, 0.22), trunk: sbHz(C0.trunk, 0.22) } : C0;
    withShadow(g, 0.7, () => motifTree(g, TREE_MOTIF[mk], x, BB + 2, s, flip, C, 0));
  });
  if (!banded) band();
};
BG.near.storyFn = function (g, r) {
  const B = baseY(0.8), yAt = x => B + 2 - hillY('n', x);
  pfill(g, sbBand(r, yAt), '#cdeba0');
  const C = { dk: '#5fa98f', mid: '#7cbf9c', lit: '#a0d4aa', sun: '#c2e5ba' }, T = new Path2D();
  for (const [x, kind, sz, tp] of NEART) {
    if (x < r.x0 - 120 || x > r.x1 + 120) continue; const by = yAt(x);
    if (kind === 's') { g.save(); g.beginPath(); g.rect(x - sz * 2.5, by - sz * 3.5, sz * 5, sz * 3.5 + 2.5); g.clip(); sbLeafMass(g, SHRUB_T[tp].map(([u, v, k, t]) => [x + u * sz, by + 2 + v * sz, k * sz, t]), C); g.restore(); }
    else for (const [dx, h, a] of GCLUMP.slice(0, 6)) { const bx = x + dx * sz * 0.8, hh = h * sz * 0.6, tx = bx + Math.sin(a) * hh; T.moveTo(bx - 1.6, by + 2); T.lineTo(tx, by + 2 - hh); T.lineTo(bx + 1.6, by + 2); T.closePath(); }
  }
  pfill(g, T, '#97cf8e', 0.3);
  sbTurf(g, r.x0, r.x1, NEAR_TURF, yAt);
};
