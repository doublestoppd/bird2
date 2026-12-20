// ---------- the storybook's own art: the scenery redrawn as a picture book ----------
// When the storybook look is on, the scenery isn't the realistic illustration with a treatment over it; it is drawn
// differently: a warm picture-book palette, bold simple shapes, flat tones with a lit side and a shaded side, a thin ink
// line round the forms, and printed details (leaf stamps on the foliage, grass ticks, grain lines in the bark, speckles on
// the stones). Every piece keeps its exact place and outline in the world, so perches, ground and water are unchanged.
// It works at two levels: the palettes every piece draws with are swapped for storybook ones, and the shared building
// blocks (leaf masses, bark, stones, turf, ferns, the background bands) are replaced by picture-book versions.
const SB_INK = 'rgba(52,40,30,0.62)';
const SB_PAL = {
  PAL: { grassLit: '#b2d06a', grass: '#86b04e', grassDk: '#5d8a3e', soil: '#a27b4f', soilDk: '#6b4a2e', bark: '#8b5e3c', barkLit: '#b98756', barkDk: '#5e3d26',
    moss: '#79a84a', mossLit: '#a8cf68', stone: '#b5ad9e', stoneLit: '#dcd5c5', stoneDk: '#8a8274', leafDk: '#3f7a45', leaf: '#5a9a4e', leafMid: '#6fae55', leafLit: '#8fc462', leafSun: '#b3d775' },
  CANOPY_C: { dk: '#3c7443', mid: '#559a4c', lit: '#7cba5a', sun: '#a2d06a', hi: '#c6e08a' },
  CANOPY_BACK_C: { dk: '#2c5636', mid: '#3a6a41', lit: '#4d7f4b', sun: '#5f9154', hi: '#6f9e5a' },
  BUSH_C: { dk: '#356a43', mid: '#4a8650', lit: '#6ea95c', sun: '#94c66b', hi: '#bcdc85' },
  EDGE_C: { dk: '#2f5a36', mid: '#447a45', lit: '#5f9a50', sun: '#84b862', hi: '#a7cf76' },
};
const SB_ORIG = {}; for (const k in SB_PAL) SB_ORIG[k] = Object.assign({}, { PAL, CANOPY_C, CANOPY_BACK_C, BUSH_C, EDGE_C }[k]);
function storyArt(on) { const T = { PAL, CANOPY_C, CANOPY_BACK_C, BUSH_C, EDGE_C }; for (const k in SB_PAL) Object.assign(T[k], on ? SB_PAL[k] : SB_ORIG[k]); }

// ---- foliage: scalloped clumps in flat tones, a lit crescent, printed leaf stamps, an ink line ----
function sbLeafMass(g, L, C, o = {}) {
  const sq = o.sq || 0.86;
  const sil = new Path2D(); L.forEach(([x, y, r], i) => lobe(sil, x, y, r, r * sq, 9, i));
  // the ink line goes round the whole clump, not every lobe: stroke it doubled, then fill over its inner half
  g.strokeStyle = SB_INK; g.lineWidth = (o.ink || 1.1) * 2; g.lineJoin = 'round'; g.stroke(sil);
  g.fillStyle = C.dk; g.fill(sil);
  const body = new Path2D(); L.forEach(([x, y, r], i) => lobe(body, x - r * 0.05, y - r * 0.1, r * 0.84, r * 0.8 * sq, 8, i + 3));
  g.fillStyle = C.mid; g.fill(body);
  const lit = new Path2D(), hi = new Path2D();
  L.forEach(([x, y, r, t], i) => { if (t >= 2) lobe(lit, x - r * 0.22, y - r * 0.3, r * 0.52, r * 0.44 * sq, 7, i + 5); if (t >= 3) lobe(hi, x - r * 0.3, y - r * 0.4, r * 0.24, r * 0.2 * sq, 6, i + 7); });
  g.fillStyle = C.lit; g.fill(lit); g.fillStyle = C.sun; g.fill(hi);
  // printed leaves: a ring of small dark ones round each clump's lower side, a few pale ones on its lit side
  const dk = new Path2D(), lt = new Path2D();
  L.forEach(([x, y, r, t], i) => {
    if (r < 6) return; const n = Math.min(9, Math.max(3, Math.round(r / 5)));
    for (let k = 0; k < n; k++) { const a = 0.25 + (k / (n - 1)) * 2.6 + (i % 3) * 0.12, rr = r * (0.58 + ((k * 7 + i) % 3) * 0.09); leafShape(dk, x + Math.cos(a) * rr * 0.92, y + Math.sin(a) * rr * 0.74 * sq, r * 0.2 + 2, r * 0.075 + 0.9, a + PI / 2 + 0.35); }
    if (t >= 2) for (let k = 0; k < 3; k++) { const a = -2.45 + k * 0.42; leafShape(lt, x + Math.cos(a) * r * 0.48, y + Math.sin(a) * r * 0.42 * sq, r * 0.15 + 1.5, r * 0.055 + 0.7, a + PI / 2); }
  });
  const ga = g.globalAlpha; g.globalAlpha = ga * 0.8; g.fillStyle = C.dk; g.fill(dk); g.globalAlpha = ga; g.fillStyle = C.hi; g.fill(lt);
}
// ---- bark: flat brown, a shaded underside, a lit upper edge, wavy grain lines, an ink line ----
function sbBark(g, pts, ws, ph = 0, mossK = 1) {
  if (pts.length >= 3) { const r = subdivPoly(pts, ws, 5); pts = r[0]; ws = r[1]; }
  const n = pts.length, Lp = [], Rp = [];
  for (let i = 0; i < n; i++) { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)]; let dx = b[0] - a[0], dy = b[1] - a[1]; const l = Math.hypot(dx, dy) || 1; dx /= l; dy /= l;
    const w = ws[i] / 2; Lp.push([pts[i][0] - dy * w, pts[i][1] + dx * w]); Rp.push([pts[i][0] + dy * w, pts[i][1] - dx * w]); }
  const P = new Path2D(); pathOpen(P, Lp, 0.9); P.lineTo(Rp[n - 1][0], Rp[n - 1][1]); pathOpen(P, Rp.slice().reverse(), 0.9, false); P.closePath();
  g.fillStyle = PAL.bark; g.fill(P);
  g.save(); g.clip(P);
  const upIsR = Rp[n >> 1][1] < Lp[n >> 1][1], up = upIsR ? Rp : Lp, dn = upIsR ? Lp : Rp;
  const band = (A, B, k) => { const q = new Path2D(); A.forEach((p, i) => i ? q.lineTo(p[0], p[1]) : q.moveTo(p[0], p[1])); for (let i = n - 1; i >= 0; i--) q.lineTo(lerp(A[i][0], B[i][0], k), lerp(A[i][1], B[i][1], k)); q.closePath(); return q; };
  g.fillStyle = PAL.barkDk; g.fill(band(dn, up, 0.36));
  g.fillStyle = PAL.barkLit; g.fill(band(up, dn, 0.16));
  // grain: long wavy lines along the limb
  const K = clamp(Math.round(ws[0] / 7), 1, 4); g.strokeStyle = 'rgba(70,42,24,0.5)'; g.lineWidth = 0.9; g.lineCap = 'round';
  for (let k = 0; k < K; k++) { const off = (k + 1) / (K + 1); g.setLineDash([18 + ((k + ph) % 3) * 6, 7]); g.lineDashOffset = ph * 9 + k * 11; g.beginPath();
    for (let i = 0; i < n; i++) { const w = Math.sin(i * 0.9 + k * 2 + ph) * 0.06, x = lerp(Lp[i][0], Rp[i][0], off + w), y = lerp(Lp[i][1], Rp[i][1], off + w); i ? g.lineTo(x, y) : g.moveTo(x, y); } g.stroke(); }
  g.setLineDash([]);
  // a few flat moss tufts on top
  if (mossK > 0.3) { g.fillStyle = PAL.moss; const m = new Path2D(); for (const [u, s] of MOSS_AT) { if (s > mossK) continue; const i = Math.min(n - 2, Math.floor(u * (n - 1))); lobe(m, up[i][0], up[i][1] + 1, (2.5 + ws[i] * 0.16) * s, 1.4 + s, 6, i); } g.fill(m); }
  g.restore();
  g.strokeStyle = 'rgba(62,38,22,0.72)'; g.lineWidth = 1.1; g.lineJoin = 'round'; g.stroke(P);
}
// ---- stones: a flat body, a lit cap, a shaded foot, speckles, an ink line ----
function sbStone(g, pts, o = {}) {
  let minx = 1e9, maxx = -1e9, miny = 1e9, maxy = -1e9; for (const p of pts) { minx = Math.min(minx, p[0]); maxx = Math.max(maxx, p[0]); miny = Math.min(miny, p[1]); maxy = Math.max(maxy, p[1]); }
  const w = maxx - minx, h = maxy - miny, P = new Path2D(); pathClosed(P, pts, o.t === undefined ? 0.8 : o.t);
  g.fillStyle = PAL.stone; g.fill(P); g.save(); g.clip(P);
  const cap = new Path2D(); cap.ellipse(minx + w * 0.42, miny + h * 0.16, w * 0.5, h * 0.4, -0.1, 0, TAU); g.fillStyle = PAL.stoneLit; g.fill(cap);
  const foot = new Path2D(); foot.ellipse(minx + w * 0.6, maxy + h * 0.12, w * 0.78, h * 0.4, 0, 0, TAU); g.fillStyle = PAL.stoneDk; g.fill(foot);
  const R = mulberry32((minx * 7 + miny * 13) | 0), N = Math.min(28, Math.round(w * h / 140));
  for (let i = 0; i < N; i++) { const x = minx + R() * w, y = miny + R() * h; g.fillStyle = R() < 0.6 ? 'rgba(90,80,68,0.45)' : 'rgba(250,246,236,0.55)'; g.beginPath(); g.arc(x, y, 0.6 + R() * 0.9, 0, TAU); g.fill(); }
  if (o.cracks) { g.strokeStyle = 'rgba(80,70,60,0.6)'; g.lineWidth = 0.9; g.lineCap = 'round'; for (const c of o.cracks) { g.beginPath(); c.forEach((p, k) => k ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.stroke(); } }
  if (o.moss) { const m = new Path2D(), ml = new Path2D(); o.moss.forEach(([x, y, rx, ry], i) => { lobe(m, x, y, rx, ry, 7, i); lobe(ml, x - rx * 0.15, y - ry * 0.35, rx * 0.55, ry * 0.5, 6, i + 2); }); g.fillStyle = PAL.moss; g.fill(m); g.fillStyle = PAL.mossLit; g.fill(ml); }
  g.restore();
  g.strokeStyle = 'rgba(78,68,58,0.78)'; g.lineWidth = 1.1; g.lineJoin = 'round'; g.stroke(P);
}
// ---- turf: printed grass ticks ----
function sbTurf(g, x0, x1, rows, yAt, skip) {
  rows.forEach(([d, sp, ph, th], ri) => {
    const S = sp * 1.8; g.strokeStyle = ri % 2 ? PAL.grassDk : PAL.grassLit; g.lineWidth = 1 + d * 0.005; g.lineCap = 'round'; g.lineJoin = 'round'; g.beginPath();
    for (let j = Math.floor(x0 / S) - 1; j * S < x1 + S; j++) {
      const jm = ((j % 1001) + 1001) % 1001, x = (j + ph + JIT[(jm + ri * 5) % 14]) * S; if (skip && skip(x)) continue;
      const y = yAt(x) + d + JD[(jm * 3 + ri) % 17] * 2.5, hh = th * 0.8 * TUFTV[(jm + ri * 3) % 7][0];
      g.moveTo(x - hh * 0.35, y - hh); g.lineTo(x, y); g.lineTo(x + hh * 0.3, y - hh * 0.92);
    }
    g.stroke();
  });
}
// swap the building blocks while the storybook is on
{ const L0 = leafMass, B0 = barkFill, S0 = stone, T0 = turf, F0 = fern, C0 = crestRim;
  leafMass = (g, L, C, o) => STORY.on ? sbLeafMass(g, L, C, o) : L0(g, L, C, o);
  barkFill = (g, p, w, ph, m) => STORY.on ? sbBark(g, p, w, ph, m) : B0(g, p, w, ph, m);
  stone = (g, p, o) => STORY.on ? sbStone(g, p, o) : S0(g, p, o);
  turf = (g, a, b, r, y, s) => STORY.on ? sbTurf(g, a, b, r, y, s) : T0(g, a, b, r, y, s);
  fern = (g, x, y, l, a, s, c, c2) => F0(g, x, y, l, a, s, STORY.on ? '#3f7a45' : c, STORY.on ? '#86bb5e' : c2);
  crestRim = (...a) => STORY.on ? 0 : C0(...a);
}

// ---- the ground: fresh turf over layered soil ----
const SB_SOIL = [[30, '#9a7448'], [72, '#86613c'], [130, '#6e4c30'], [220, '#573a24']];
function sbGround(g, r) {
  const x0 = Math.max(0, r.x0 - 4), x1 = Math.min(W.w, r.x1 + 4);
  const below = (yf, col) => { g.beginPath(); g.moveTo(x0, 1700); for (let x = x0; x <= x1; x += 4) g.lineTo(x, yf(x)); g.lineTo(x1, yf(x1)); g.lineTo(x1, 1700); g.closePath(); g.fillStyle = col; g.fill(); };
  below(x => groundAt(x), PAL.grass);
  below(x => groundAt(x) + 7 + Math.sin(x * 0.05) * 1.5, '#7aa548');
  for (const [d, col] of SB_SOIL) below(x => groundAt(x) + d + Math.sin(x * 0.021 + d) * 5 + Math.sin(x * 0.067 + d * 0.3) * 2.5, col);
  // a lit lip along the top of the turf
  g.beginPath(); for (let x = x0; x <= x1; x += 4) { const y = groundAt(x) + 1.5; x === x0 ? g.moveTo(x, y) : g.lineTo(x, y); } g.strokeStyle = PAL.grassLit; g.lineWidth = 3; g.stroke();
  // grass ticks, little flowers, stones in the soil
  sbTurf(g, x0, x1, GROUND_TURF.slice(0, 4), x => groundAt(x), x => isWater(x) || isWater(x + 3));
  for (const [x, d, kind] of DETAILS) { if (x < x0 - 12 || x > x1 + 12 || isWater(x) || isWater(x + 8)) continue; const y = groundAt(x) + 4 + d * 0.35;
    if (kind === 'clov' || kind === 'seed') { for (let k = 0; k < 3; k++) { g.fillStyle = k === 1 ? '#f4e9b6' : '#fbf8ee'; g.beginPath(); g.arc(x + k * 3 - 3, y - (k === 1 ? 2 : 0), 1.3, 0, TAU); g.fill(); } }
    else if (kind === 'peb') { g.fillStyle = '#cfc3a8'; g.beginPath(); g.ellipse(x, y + 1, 3.2, 2.1, 0, 0, TAU); g.fill(); g.strokeStyle = SB_INK; g.lineWidth = 0.7; g.stroke(); } }
  for (const [x, d, rr] of BURIED) { if (x < x0 - 10 || x > x1 + 10) continue; const y = groundAt(x) + 44 + d * 1.2; g.fillStyle = d > 90 ? '#7c5b3e' : '#b39572'; g.beginPath(); g.ellipse(x, y, rr * 1.6, rr * 1.1, 0.2, 0, TAU); g.fill(); g.strokeStyle = 'rgba(60,40,24,0.4)'; g.lineWidth = 0.8; g.stroke(); }
}
{ const D0 = drawGroundTile; drawGroundTile = (g, r) => STORY.on ? sbGround(g, r) : D0(g, r); }

// ---- the background, as picture-book layers ----
const smooth = (K, every) => K.filter((_, i) => i % every === 0 || i === K.length - 1);
const SB_RUIN_C = { base: '#a9a6b8', lit: '#c9c6d6', dk: '#77738a', turf: '#8fb09a' };
BG.hills.storyFn = function (g, r) {
  const B = baseY(0.06), back = smooth(MTN_BACK, 3).map(([x, h]) => [x, B - h * 0.92]);
  const P = new Path2D(); P.moveTo(-1700, 1800); pathOpen(P, back, 1, false); P.lineTo(2000, 1800); P.closePath();
  g.fillStyle = '#b3c9cf'; g.fill(P);
  g.save(); g.clip(P); g.fillStyle = '#c7d8db'; for (const f of MTN_FACETS) { const q = new Path2D(); pathClosed(q, f.map(([x, h]) => [x, B - h * 0.92]), 1); g.fill(q); } g.restore();
  g.strokeStyle = 'rgba(90,110,120,0.35)'; g.lineWidth = 1.2; g.stroke(P);
  const front = smooth(MTN_FRONT, 1).map(([x, h]) => [x, B + 8 - h]); const F = new Path2D(); F.moveTo(-1700, 1800); pathOpen(F, front, 1, false); F.lineTo(2050, 1800); F.closePath();
  g.fillStyle = '#9fbcbc'; g.fill(F); g.strokeStyle = 'rgba(80,105,105,0.35)'; g.stroke(F);
};
BG.ridge.storyFn = function (g, r) {
  const B = baseY(0.15), hb = x => knotY(RIDGE_BACK, x);
  const fr = new Path2D(); for (let x0 = Math.floor((r.x0 - 60) / 52) * 52; x0 < r.x1 + 60; x0 += 52) for (const [dx, h] of FRINGE) { const x = x0 + dx; lobe(fr, x, B - hb(x) - h * 0.35, h * 0.7, h * 0.7, 7, dx); }
  g.fillStyle = '#86a995'; g.fill(fr);
  const band = (base, f, col, ink) => { const P = new Path2D(); P.moveTo(r.x0 - 8, 1800); for (let x = r.x0 - 8; x <= r.x1 + 8; x += 8) P.lineTo(x, base - f(x)); P.lineTo(r.x1 + 8, 1800); P.closePath(); g.fillStyle = col; g.fill(P); return P; };
  band(B, hb, '#96b7a2');
  for (const [k, x, sc, row] of RIDGE_RUINS) if (!row && x > r.x0 - 60 && x < r.x1 + 60) ruin(g, k, x, B - hb(x) + 1, sc, SB_RUIN_C);
  band(B + 10, x => knotY(RIDGE_FRONT, x), '#84aa90');
  for (const [k, x, sc, row] of RIDGE_RUINS) if (row && x > r.x0 - 60 && x < r.x1 + 60) ruin(g, k, x, B + 10 - knotY(RIDGE_FRONT, x) + 1, sc, SB_RUIN_C);
};
BG.forest.storyFn = function (g, r) {
  const B = baseY(0.3);
  for (const row of [0, 1]) {
    const by = B + row * 6, hs = row ? 1 : 0.86, off = row ? 0 : 270, dkc = row ? '#5a8a63' : '#6b9872', ltc = row ? '#77a676' : '#86b283';
    const Pd = new Path2D(), Pl = new Path2D(), Pt = new Path2D();
    for (const [si, sx, sc] of FOREST_RUN) { const x0 = sx + off; if (x0 + 560 < r.x0 - 40 || x0 > r.x1 + 40) continue;
      for (const [dx, h0, rr, kind] of FOREST_SEG[si]) { const x = x0 + dx; if (x < r.x0 - 30 || x > r.x1 + 30) continue;
        const ty = by - hillY('f', x), h = h0 * sc * hs, R = rr * (0.9 + sc * 0.1) * hs;
        if (kind === 1) { const top = ty - h; Pd.moveTo(x, top); Pd.lineTo(x + R * 0.75, ty - h * 0.08); Pd.lineTo(x - R * 0.75, ty - h * 0.08); Pd.closePath(); Pl.moveTo(x, top); Pl.lineTo(x + R * 0.75, ty - h * 0.08); Pl.lineTo(x + R * 0.1, ty - h * 0.08); Pl.closePath(); Pt.rect(x - 1, ty - h * 0.1, 2, h * 0.1 + 1); continue; }
        if (kind === 2) { Pd.ellipse(x, ty - h * 0.55, R * 0.5, h * 0.48, 0, 0, TAU); Pl.ellipse(x - R * 0.15, ty - h * 0.66, R * 0.22, h * 0.26, 0, 0, TAU); Pt.rect(x - 1, ty - h * 0.12, 2, h * 0.12 + 1); continue; }
        const cy = ty - h + R; Pt.rect(x - 1.2, cy, 2.4, ty - cy + 1); Pd.moveTo(x + R, cy); Pd.arc(x, cy, R, 0, TAU); Pl.moveTo(x - R * 0.1 + R * 0.5, cy - R * 0.25); Pl.arc(x - R * 0.1, cy - R * 0.25, R * 0.5, 0, TAU);
      } }
    g.fillStyle = '#7a6150'; g.fill(Pt); g.strokeStyle = 'rgba(50,70,52,0.45)'; g.lineWidth = 2; g.stroke(Pd); g.fillStyle = dkc; g.fill(Pd); g.fillStyle = ltc; g.fill(Pl);
  }
  const P = new Path2D(); P.moveTo(r.x0 - 8, 1800); for (let x = r.x0 - 8; x <= r.x1 + 8; x += 8) P.lineTo(x, B + 6 - hillY('f', x) * 0.85); P.lineTo(r.x1 + 8, 1800); P.closePath();
  g.fillStyle = '#a3c37b'; g.fill(P);
  for (const [k, x, sc] of FOREST_RUINS) if (x > r.x0 - 60 && x < r.x1 + 60) ruin(g, k, x, B + 6 - hillY('f', x) * 0.85 + 1.5, sc, SB_RUIN_C);
};
BG.mid.storyFn = function (g, r) {
  const B = baseY(0.55); let banded = false;
  const band = () => { banded = true; const P = new Path2D(); P.moveTo(r.x0 - 8, 1800); for (let x = r.x0 - 8; x <= r.x1 + 8; x += 6) P.lineTo(x, B + 2 - hillY('m', x)); P.lineTo(r.x1 + 8, 1800); P.closePath(); g.fillStyle = '#a9c873'; g.fill(P); };
  for (const [mk, x, s, flip, back] of MIDT) {
    if (!back && !banded) band(); if (x < r.x0 - 160 || x > r.x1 + 160) continue;
    const BB = B - hillY('m', x) + (back ? 9 : 2);
    const C = back ? { dk: '#4f7e4c', mid: '#5f8f56', lit: '#78a862', sun: '#92bd70', hi: '#a9cb7e', trunk: '#7a6150' } : { dk: '#467a45', mid: '#5c934f', lit: '#7fb35d', sun: '#a2cb6c', hi: '#c0dc86', trunk: '#7a5a40' };
    if (!back) { g.fillStyle = 'rgba(60,80,40,0.25)'; g.beginPath(); g.ellipse(x + 6, BB + 2, 40 * s, 4, 0, 0, TAU); g.fill(); }
    motifTree(g, TREE_MOTIF[mk], x, BB + 2, s, flip, C, 0);
  }
  if (!banded) band();
};
BG.near.storyFn = function (g, r) {
  const B = baseY(0.8), yAt = x => B + 2 - hillY('n', x);
  const P = new Path2D(); P.moveTo(r.x0 - 8, 1800); for (let x = r.x0 - 8; x <= r.x1 + 8; x += 6) P.lineTo(x, yAt(x)); P.lineTo(r.x1 + 8, 1800); P.closePath();
  g.fillStyle = '#b3cd72'; g.fill(P);
  const C = { dk: '#457a44', mid: '#5b904f', lit: '#7db05c', sun: '#a0c86a', hi: '#bcd984' };
  for (const [x, kind, sz, tp] of NEART) {
    if (x < r.x0 - 120 || x > r.x1 + 120) continue; const by = yAt(x);
    if (kind === 's') { g.save(); g.beginPath(); g.rect(x - sz * 2, by - sz * 3, sz * 4, sz * 3 + 2.5); g.clip(); sbLeafMass(g, SHRUB_T[tp].map(([u, v, k, t]) => [x + u * sz, by + 2 + v * sz, k * sz, t]), C, { ink: 0.9 }); g.restore(); }
    else { g.strokeStyle = '#7ea54d'; g.lineWidth = 1.2; g.lineCap = 'round'; g.beginPath(); for (const [dx, h, a] of GCLUMP.slice(0, 7)) { const bx = x + dx * sz, hh = h * sz * 0.7; g.moveTo(bx, by + 2); g.lineTo(bx + Math.sin(a) * hh, by - hh); } g.stroke(); }
  }
  sbTurf(g, r.x0, r.x1, NEAR_TURF.slice(0, 2), yAt);
};
