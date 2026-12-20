// ---------- the seasons, in paper: the scenery turns with the year ----------
// The storybook's summer is the art as it is drawn everywhere else. The other seasons are laid over it here:
//  - palettes: every table the scenery paints with has a summer value (its own) and, where it changes, a spring, autumn
//    and winter one. The table in use is the weighted mix of the four (SEASON.w), so across a season's boundary the
//    meadow turns colour gradually instead of flipping.
//  - a few numbers the drawing code reads (SART): how much leaf the deciduous trees carry, how much snow lies, how
//    tall the grass fringe stands, how many flowers are out, where the snowline sits on the mountains.
//  - snow lying on things: cut card in cream white with a cool lilac shade sheet underneath and the usual crisp paper
//    shadow, along the top of the ground, the walnut's and the oak's limbs, the props and the background bands.
// Pure summer leaves every table and every number exactly as authored, so the summer meadow is the summer art.
// Winter: the walnut and the oak are bare (their limbs, a few twig sprigs and snow along their upper edges show; the
// perches are the same limbs), deciduous trees are bare branches against a pale frosted crown, firs keep their green
// under shelves of snow, the berry bush is a dark holly with snow caps (its berries stay red), the grass sleeps under the
// snow with a few straw tufts poking through, flowers are dry seed heads, the mountains wear snowcaps.

// ---- what the season does to the drawing code (read by 06_scenery, 06b, 06c, 07) ----
const SART = {
  snow: 0,      // how much snow lies (0..1)
  leaf: 1,      // the walnut's and the oak's leaf (1 summer, under 0.3 bare)
  midLeaf: 1,   // the background trees' crowns (winter: smaller, frosted, with bare branches over them)
  bare: 0,      // how bare the background trees are (bare branches drawn over their crowns)
  grassH: 1,    // the height of the grass fringe's teeth (low snow bumps in winter)
  tufts: 1,     // the share of grass tufts standing
  dry: 0,       // the share of wildflowers gone to seed
  turfFl: 1,    // the little turf flowers: 0 none, 1 summer's, 2 spring's many
  litter: 0,    // fallen leaves on the turf (autumn)
  bloom: 0,     // more trees in blossom (spring)
  split: 0,     // firs keep their own green (autumn and winter: they don't turn with the broadleaves)
  snowline: 999, // the mountains' snowline, in the range's own height units (summer: above every peak)
  sum: true,    // pure summer: nothing to change anywhere
};
const SNOW = { body: '#fbf8f4', shade: '#ddd7ec' };

// ---- colour mixing ----
const seasHex = c => '#' + c.map(v => clamp(Math.round(v), 0, 255).toString(16).padStart(2, '0')).join('');
// the weighted mix of a key's colour across the seasons (a season with no override keeps the summer colour)
function seasonCol(sum, O, k, w) {
  if (w.summer >= 0.999) return sum;
  const acc = [0, 0, 0]; let tot = 0;
  for (const n of SEASON_N) { const wn = w[n]; if (wn <= 0) continue; const v = (O[n] && O[n][k] !== undefined) ? O[n][k] : sum; const c = hexToRgb(v); acc[0] += c[0] * wn; acc[1] += c[1] * wn; acc[2] += c[2] * wn; tot += wn; }
  return seasHex(acc.map(v => v / (tot || 1)));
}
// [get target, get its summer values (or null: a snapshot taken the first time), overrides by season]
const SEAS_T = [];
function seasonTable(get, sum, O) { SEAS_T.push({ get, sum, O, snap: null }); }
function seasonApply(w) {
  for (const t of SEAS_T) {
    const T = t.get(); if (!T) continue; const O = typeof t.O === 'function' ? t.O(w) : t.O;
    const S = t.sum ? t.sum() : (t.snap || (t.snap = JSON.parse(JSON.stringify(T))));
    for (const k in S) { const v = S[k];
      if (typeof v === 'string') { if (v[0] === '#') T[k] = seasonCol(v, O, k, w); }
      else if (v && typeof v === 'object') { const O2 = {}; for (const n in O) if (O[n] && O[n][k]) O2[n] = O[n][k]; for (const j in v) if (typeof v[j] === 'string' && v[j][0] === '#') T[k][j] = seasonCol(v[j], O2, j, w); } } /* (one level of nesting: GRASS_C's pairs, SB_TREE_C's palettes) */
  }
}

// ---- the palettes ----
// the storybook's own tables (storyArt sets them from SB_PAL; the season is laid over that)
seasonTable(() => PAL, () => SB_PAL.PAL, {
  winter: { grassLit: '#ffffff', grass: '#f8f5f2', grassDk: '#d4cfe2', moss: '#f3f0f3', mossLit: '#ffffff', stone: '#d9cfd4', stoneLit: '#eee8ec', stoneDk: '#b9abb6', barkLit: '#dcae98' },
  spring: { grassLit: '#e0f3ae', grass: '#b6e08a', grassDk: '#80c18e', moss: '#9bd8a2', mossLit: '#c4eab6' },
  autumn: { grassLit: '#efe3a6', grass: '#d6d48e', grassDk: '#aab37d', moss: '#b8c68c', mossLit: '#d9dda7' } });
// (the walnut's and the oak's leaf in winter is never seen whole: coming from autumn it is the last withered leaves while
// the snow comes, going into spring it is the first buds)
const budOrWither = (k, wi) => w => ({ spring: SPR_LEAF[k], autumn: AUT_LEAF[k], winter: w.spring > w.autumn ? SPR_LEAF[k] : wi });
const SPR_LEAF = { c: { dk: '#7cc399', mid: '#9ad5a7', lit: '#bfe5b6', sun: '#dcf1c8', hi: '#eaf6d8' }, b: { dk: '#5ea98a', mid: '#71b796', lit: '#88c7a3' },
  o: { dk: '#e7a6b2', mid: '#f3c1c5', lit: '#fbdcd7', sun: '#fdeee6', hi: '#fff6f0' } }; /* (the oak in blossom) */
const AUT_LEAF = { c: { dk: '#d0844b', mid: '#e6a45b', lit: '#f2c473', sun: '#f8db99', hi: '#fbe9bf' }, b: { dk: '#b5683f', mid: '#c57c4b', lit: '#d5955c' },
  o: { dk: '#bf5c43', mid: '#d97a52', lit: '#eca06a', sun: '#f6c391', hi: '#fbdcb5' } }; /* (summer's oak is already peach: autumn deepens it) */
seasonTable(() => CANOPY_C, () => SB_PAL.CANOPY_C, budOrWither('c', { dk: '#b47b5e', mid: '#c99873', lit: '#dbb791', sun: '#ead1b2', hi: '#f2e2cc' }));
seasonTable(() => CANOPY_BACK_C, () => SB_PAL.CANOPY_BACK_C, budOrWither('b', { dk: '#9c6b58', mid: '#ab7c66', lit: '#bb8f78' }));
seasonTable(() => BUSH_C, () => SB_PAL.BUSH_C, { /* the berry bush: a dark holly in winter, its berries still red */
  winter: { dk: '#2b6a62', mid: '#3b7f72', lit: '#4f937e', sun: '#66a68b', hi: '#7fb699' },
  spring: { dk: '#45977f', mid: '#62b390', lit: '#8fd2a3', sun: '#b5e3b6' },
  autumn: { dk: '#3f857a', mid: '#5f9f86', lit: '#93bb8d', sun: '#c3cf98' } });
seasonTable(() => EDGE_C, () => SB_PAL.EDGE_C, { /* the wood at the meadow's west end */
  winter: { dk: '#3a6e70', mid: '#4b8180', lit: '#5d928b', sun: '#76a597' },
  spring: { dk: '#4b9886', mid: '#66b295', lit: '#8ccaa6', sun: '#b0dcb4' },
  autumn: { dk: '#a8684c', mid: '#c4875a', lit: '#dda870', sun: '#ecc794' } });
seasonTable(() => OAK_C, () => SB_OAK_C, budOrWither('o', { dk: '#b0745e', mid: '#c48d73', lit: '#d6a98d', sun: '#e6c6ad', hi: '#f0dccb' }));
// the background bands
seasonTable(() => SB_BAND, null, {
  winter: { mtn: '#cfbfe1', mtnLit: '#e5dbf0', foot: '#c4b0d3', fringe: '#4d8483', ridge: '#b2c2d5', ridgeF: '#a1b4cb', fir: '#3a7470', firLit: '#538f89',
    tree: '#cbc3da', treeLit: '#ebe7f2', bloom: '#d7cadc', bloomLit: '#f1eaf2', meadowF: '#e7e9f3', meadowM: '#f0eef5', meadowN: '#f8f6f5' },
  spring: { fringe: '#6aa894', ridge: '#8fc6ac', ridgeF: '#80ba9c', tree: '#62a88e', treeLit: '#8cc7a6', bloom: '#eab0bf', bloomLit: '#f6d3d6', meadowF: '#d3ecb0', meadowM: '#bfe49d', meadowN: '#d9f0a8' },
  autumn: { foot: '#d1a0b9', fringe: '#7e9b79', ridge: '#a9b98e', ridgeF: '#9aad80', tree: '#df9858', treeLit: '#efbb7a', bloom: '#cc6c5c', bloomLit: '#e6917d', meadowF: '#e4dca4', meadowM: '#d9cf8b', meadowN: '#e8de9f' } });
// the middle-distance trees: [mint, pink blossom, peach, teal]
const FROST = { dk: '#c8c0d8', mid: '#dcd7e7', lit: '#eeecf4', sun: '#faf8fb', trunk: '#ad8579' };
seasonTable(() => SB_TREE_C, null, {
  winter: [FROST, Object.assign({}, FROST, { dk: '#d2c4d6', mid: '#e4dae6' }), Object.assign({}, FROST, { dk: '#cfc7d6' }), Object.assign({}, FROST, { dk: '#c2c4d8', mid: '#d7d9e7' })],
  spring: [{ dk: '#79bf92', mid: '#98d2a2', lit: '#bde3b5', sun: '#d6efc8' }, { dk: '#eca8b6', mid: '#f5c1c6', lit: '#fbd8d6', sun: '#fdeae4' },
    { dk: '#ebd2db', mid: '#f6e3e9', lit: '#fdf2f3', sun: '#fffaf8' }, { dk: '#62a98f', mid: '#7fbe9f', lit: '#a3d4b2', sun: '#c4e6c4' }],
  autumn: [{ dk: '#dc8954', mid: '#eca466', lit: '#f5c385', sun: '#fadba8' }, { dk: '#cc685c', mid: '#de8476', lit: '#eda593', sun: '#f6c5b0' },
    { dk: '#deaa50', mid: '#ecc468', lit: '#f6da8c', sun: '#fbe9b4' }, { dk: '#7f9f78', mid: '#99b68b', lit: '#b6cd9f', sun: '#d1e0b8' }] });
seasonTable(() => SB_NEAR_C, null, { /* the near hedgerow's shrubs, and its grass clumps */
  winter: { dk: '#6b988f', mid: '#83a99e', lit: '#9fbcb0', sun: '#bfd2c6', grass: '#d9c49a' },
  spring: { dk: '#6fb894', mid: '#8fcca4', lit: '#b5e0b5', sun: '#d3eec6', grass: '#a6da8f' },
  autumn: { dk: '#c9935a', mid: '#dcae6e', lit: '#ecca8e', sun: '#f5ddb0', grass: '#d8c27e' } });
seasonTable(() => SB_FERN, null, { winter: { a: '#c6987a', b: '#ddb894' }, autumn: { a: '#cf8455', b: '#e4a56f' }, spring: { a: '#5fae8f', b: '#9ad6b0' } }); /* bracken dies back rust and straw */
seasonTable(() => SHRUB_PAL, null, { /* the east meadow's shrubs */
  winter: [['#3e7b73', '#5a9388'], ['#5c8e86', '#79a69b'], ['#8f849a', '#aca1b6']],
  spring: [['#5cb48f', '#8bd3a3'], ['#f2c3ce', '#fde6ea'], ['#eda0b4', '#f9cfd8']],
  autumn: [['#d98c55', '#eeb176'], ['#bab56b', '#d5ce8d'], ['#cd685c', '#e9927f']] });
seasonTable(() => FAR_C, null, { /* the far wood east: [crown, lit] by row, and its firs */
  winter: { c0: '#a3aac3', l0: '#c5c9dc', c1: '#bbbfd4', l1: '#dadce8', c2: '#d6d4e4', l2: '#efedf4', fir: '#3b7871', firLit: '#4f8c84' },
  spring: { c1: '#62ad95', l1: '#86c4a8', c2: '#8ccfa6', l2: '#b2e0bc' },
  autumn: { c0: '#b46f4e', l0: '#c98a5c', c1: '#d48d56', l1: '#e6ac6c', c2: '#e8b264', l2: '#f4cd85', fir: '#3b7c73', firLit: '#4f8e85' } });
// the dynamic grass, reeds and flowers (07_dynamic.js, defined after this file: looked up when the season is applied)
seasonTable(() => GRASS_C, null, {
  winter: { back: '#eeebf2', front: '#fcfaf7', base: '#f4f1f3', gold: ['#fcfaf7', '#fcfaf7'], tuft: ['#d9bf8e', '#c8a979'], tuftF: ['#ddc59c', '#ccb185'] },
  spring: { back: '#a5d98f', front: '#88ca8d', base: '#a5d98f', tuft: ['#7cc292', '#62ae8e'], tuftF: ['#88ca8d', '#6cb48d'] },
  autumn: { back: '#cdc985', front: '#babd79', base: '#cdc985', gold: ['#e9b65e', '#f3cf7a'], tuft: ['#c4a660', '#b39255'], tuftF: ['#c9ad6a', '#b79a5c'] } });
seasonTable(() => REED_C, null, {
  winter: { leaf: '#dcc69e', a: '#cdb186', b: '#c0a07a', cat: '#9a6a58' }, autumn: { leaf: '#c4bf7d', a: '#b3ab6b', b: '#a59a62', cat: '#a8664f' },
  spring: { leaf: '#86cc94', a: '#6cb790', b: '#59a98b' } });

// ---- the season itself ----
function seasonNumbers(w) {
  const S = SART, wi = w.winter, sp = w.spring, su = w.summer, au = w.autumn;
  S.sum = su >= 0.999;
  S.snow = clamp(wi * 1.4); S.leaf = su + 0.86 * sp + 0.8 * au; S.midLeaf = 1 - 0.24 * wi; S.bare = smoothstep(0.25, 0.8, wi);
  S.grassH = su + 0.88 * sp + au + 0.42 * wi; S.tufts = 1 - 0.7 * wi; S.dry = wi + 0.45 * au;
  S.turfFl = su + 2 * sp + 0.4 * au; S.litter = au * (1 - S.snow); S.bloom = sp; S.split = au + wi;
  S.snowline = su * 999 + sp * 152 + au * 168 + wi * 112; /* (the peaks top out near 186) */
}
function seasonArt(repaint) {
  const w = SEASON.w; seasonNumbers(w);
  if (!STORY.on) return;
  seasonApply(w);
  if (repaint) STORY.repaint();
}
{ const S0 = storyArt; storyArt = on => { S0(on); if (on) seasonArt(false); }; } /* (STORY.set repaints after this) */
SEASON.on(() => seasonArt(STORY.on)); /* at boot (before the storybook is on: numbers only) and whenever the season turns */

// ---- snow: cut card lying along a top edge ----
// pts: the edge (left to right or right to left), th: the snow's depth at each point. The sheet stands up off the edge
// by th (a little lumpy), runs half that down over it, and has a cool lilac shade sheet along its underside.
function snowRibbon(g, pts, th, d = 0.45, seed = 0) {
  const n = pts.length; if (n < 2) return; let any = 0; for (const t of th) if (t > 0.4) { any = 1; break; } if (!any) return;
  const U = [], D = [], M = [];
  for (let i = 0; i < n; i++) {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)]; let dx = b[0] - a[0], dy = b[1] - a[1]; const l = Math.hypot(dx, dy) || 1; dx /= l; dy /= l;
    let nx = dy, ny = -dx; if (ny > 0) { nx = -nx; ny = -ny; } /* (the normal that points up) */
    const [x, y] = pts[i], t = th[i], tu = t * (0.88 + 0.16 * Math.sin(x * 0.17 + seed) + 0.08 * Math.sin(x * 0.51 + seed * 2.3));
    U.push([x + nx * tu, y + ny * tu]); D.push([x - nx * t * 0.5, y - ny * t * 0.5]); M.push([x - nx * t * 0.05, y - ny * t * 0.05]);
  }
  const P = new Path2D(); P.moveTo(U[0][0], U[0][1]); for (let i = 1; i < n; i++) P.lineTo(U[i][0], U[i][1]); for (let i = n - 1; i >= 0; i--) P.lineTo(D[i][0], D[i][1]); P.closePath();
  pfill(g, P, SNOW.body, d);
  const Q = new Path2D(); Q.moveTo(D[0][0], D[0][1]); for (let i = 1; i < n; i++) Q.lineTo(D[i][0], D[i][1]); for (let i = n - 1; i >= 0; i--) Q.lineTo(M[i][0], M[i][1]); Q.closePath();
  g.fillStyle = SNOW.shade; g.fill(Q);
}
// snow along a top line y = f(x) from x0 to x1, its depth T, tapering off at the ends over e
function snowAlong(g, x0, x1, f, T, e = 8, step = 4, seed = 0) {
  const pts = [], th = []; for (let x = x0; ; x += step) { const xx = Math.min(x, x1); pts.push([xx, f(xx)]); th.push(T * smoothstep(0, e, xx - x0) * smoothstep(0, e, x1 - xx)); if (xx >= x1) break; }
  snowRibbon(g, pts, th, 0.45, seed);
}
// snow along the upper edge of a limb ([x, y] centre line, widths): only where it runs flat enough to hold it
function limbSnow(g, pts0, ws0, T, seed = 0) {
  const [pts, ws] = pts0.length >= 3 ? subdivPoly(pts0, ws0, 8) : [pts0, ws0], n = pts.length, E = [], th = [];
  for (let i = 0; i < n; i++) {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)]; let dx = b[0] - a[0], dy = b[1] - a[1]; const l = Math.hypot(dx, dy) || 1; dx /= l; dy /= l;
    let nx = dy, ny = -dx; if (ny > 0) { nx = -nx; ny = -ny; }
    const w = ws[i] / 2, u = i / (n - 1); E.push([pts[i][0] + nx * (w - 0.6), pts[i][1] + ny * (w - 0.6)]);
    th.push(T * smoothstep(0.42, 0.82, -ny) * smoothstep(0.08, 0.2, u) * (1 - smoothstep(0.86, 1, u)) * Math.min(1, ws[i] / 9));
  }
  snowRibbon(g, E, th, 0.4, seed);
}
// the top of a closed outline, sampled left to right ([x, y] pairs)
function topContour(pts, n = 14) {
  let x0 = 1e9, x1 = -1e9; for (const p of pts) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); }
  const out = [];
  for (let k = 0; k <= n; k++) { const x = lerp(x0 + 1.5, x1 - 1.5, k / n); let y = 1e9;
    for (let i = 0; i < pts.length; i++) { const a = pts[i], b = pts[(i + 1) % pts.length]; if ((a[0] - x) * (b[0] - x) > 0 || a[0] === b[0]) continue; const t = (x - a[0]) / (b[0] - a[0]); y = Math.min(y, lerp(a[1], b[1], t)); }
    if (y < 1e9) out.push([x, y]); }
  return out;
}
// snow on a stone: along its top, where the top is flat enough
function stoneSnow(g, pts, T) {
  const C = topContour(pts), n = C.length; if (n < 3) return; const th = [];
  for (let i = 0; i < n; i++) { const a = C[Math.max(0, i - 1)], b = C[Math.min(n - 1, i + 1)], sl = Math.abs((b[1] - a[1]) / ((b[0] - a[0]) || 1)); th.push(T * (1 - smoothstep(0.55, 1.3, sl)) * smoothstep(0, 0.12, i / (n - 1)) * smoothstep(0, 0.12, 1 - i / (n - 1))); }
  snowRibbon(g, C, th, 0.4, pts[0][0]);
}
// snow caps on round crowns: a crescent of snow along the top of every lobe whose top isn't under another lobe
// (L: [x, y, rx, ry])
function snowCaps(g, L, k = 1) {
  const P = new Path2D(); let n = 0;
  for (let i = 0; i < L.length; i++) { const [x, y, rx, ry] = L[i]; if (rx < 2.5) continue; const tx = x, ty = y - ry * 0.96;
    let hid = false; for (let j = 0; j < L.length && !hid; j++) { if (j === i) continue; const [x2, y2, rx2, ry2] = L[j]; const u = (tx - x2) / rx2, v = (ty - y2) / ry2; if (u * u + v * v < 0.92) hid = true; }
    if (hid) continue; const o = ry * (0.12 + 0.22 * k);
    P.moveTo(x - rx * Math.cos(0.42), y - ry * Math.sin(0.42)); P.ellipse(x, y, rx * 1.01, ry * 1.01, 0, PI + 0.42, TAU - 0.42); P.ellipse(x, y + o, rx * 0.97, ry * 0.97, 0, TAU - 0.5, PI + 0.5, true); P.closePath(); n++; }
  if (n) pfill(g, P, SNOW.body, 0.3);
}
// a twig fork at a bare limb's tip: two or three thin twigs fanning on from its line
function twigFork(P, tip, prev, w, len, seed = 0) {
  let dx = tip[0] - prev[0], dy = tip[1] - prev[1]; const l = Math.hypot(dx, dy) || 1; dx /= l; dy /= l;
  for (const [a, k] of [[-0.5, 0.95], [0.42, 0.8], [0.02 + (seed % 3 - 1) * 0.1, 0.55]]) {
    const ca = Math.cos(a), sa = Math.sin(a), ux = dx * ca - dy * sa, uy = dx * sa + dy * ca - 0.18, L = len * k;
    const m = [tip[0] + ux * L * 0.5, tip[1] + uy * L * 0.5 - 1.5], e = [tip[0] + ux * L, tip[1] + uy * L - 4];
    taperPath(P, [[tip[0] - dx * 2, tip[1] - dy * 2], m, e], Math.max(1.8, w * 0.75), 0.9);
  }
}

// ---- the walnut and the oak: a crown that thins in autumn, smaller in spring, bare in winter ----
// a crown's lobes as the leaf thins: each of the walnut's pads shrinks toward the point of the limb that holds it (so it
// stays one clump, on its branch, never floating); the oak's crown, one big mass, loses lobes and the rest shrink a little
const PAD_AT = new Map();
function padAnchor(L, limbs = TREE.limbs) {
  let a = PAD_AT.get(L); if (a) return a; const [cx, cy] = L; let best = 1e9;
  for (const l of limbs) for (let i = 0; i < l.pts.length - 1; i++) { const [x0, y0] = l.pts[i], [x1, y1] = l.pts[i + 1], dx = x1 - x0, dy = y1 - y0, t = clamp(((cx - x0) * dx + (cy - y0) * dy) / (dx * dx + dy * dy || 1));
    const x = x0 + dx * t, y = y0 + dy * t, d = Math.hypot(x - cx, y - cy); if (d < best) { best = d; a = [x, y - 6]; } }
  PAD_AT.set(L, a); return a;
}
function crownLobes(L, k = SART.leaf) {
  if (k >= 0.999) return L;
  const bud = SEASON.w.spring > SEASON.w.autumn, ke = bud ? k : Math.max(k, 0.72), f = clamp((k - 0.3) / 0.5); /* (leafing out, every clump grows from a bud on its limb; losing its leaf, whole clumps drop, one here, one there, and the rest stay full enough to read as leaf) */
  const near = (l, limbs) => { const [ax, ay] = padAnchor(l, limbs), [x, y, r, t] = l; return [ax + (x - ax) * ke, ay + (y - ay) * ke, r * ke, t]; };
  if (L !== OAK.crown) { const i = CANOPY.indexOf(L); if (!bud && i >= 0 && hash1(i * 5.1 + 2) > f * 1.15) return [];
    const [ax, ay] = padAnchor(L[0]); return L.map(([x, y, r, t]) => [ax + (x - ax) * ke, ay + (y - ay) * ke, r * ke, t]); }
  if (k >= 0.75) return L; /* (the oak: full through autumn and spring; as winter comes it loses lobes and the rest draw in toward their limbs) */
  return bud ? L.map(l => near(l, OAK.limbs)) : L.filter((l, i) => hash1(i * 7.3) < f * 1.2).map(l => near(l, OAK.limbs));
}
// the tip of a limb: in leaf, a tuft of leaves; bare, a fork of twigs
function limbTip(g, l, r, C) {
  const n = l.pts.length, tip = l.pts[n - 1], prev = l.pts[n - 2], k = SART.leaf;
  if (k >= 0.3) { sbTipTuft(g, tip, prev, k >= 0.999 ? r : r * (0.45 + 0.55 * k), C); return; }
  const P = new Path2D(); twigFork(P, tip, prev, l.w[n - 1], 26, n); pfill(g, P, PAL.bark, 0.4);
}
// the walnut, bare: its twig sprigs as paper (drawn before the limbs, which then cover their roots)
function walnutTwigs(g) {
  const P = new Path2D(); TREE.twigs.forEach((t, i) => { const n = t.pts.length; taperPath(P, t.pts, t.w0 * 0.9, 1.6); twigFork(P, t.pts[n - 1], t.pts[n - 2], 1.8, 14, i); }); pfill(g, P, PAL.bark, 0.4);
}
// snow along the upper edges of a tree's limbs
function treeSnow(g, limbs, from = 1) { const T = 6 * SART.snow; if (T < 0.5) return; for (let i = from; i < limbs.length; i++) limbSnow(g, limbs[i].pts, limbs[i].w, T, i * 3.7); }
// the walnut's front clumps and crown pads: none while bare
const walnutBare = () => SART.leaf < 0.3;

// ---- the props: snow on their tops ----
const snowT = k => SART.snow * k;
{ const S0 = drawStump; drawStump = g => { S0(g); if (!STORY.on || SART.snow < 0.02) return;
  const s = SCN.stump, x = s.x, rx = s.w / 2, cy = s.top + 2, pts = [], th = [];
  for (let i = 0; i <= 16; i++) { const a = PI + i / 16 * PI; pts.push([x + Math.cos(a) * rx * 1.02, cy + Math.sin(a) * 6.5]); th.push(snowT(5.5) * Math.pow(Math.sin(i / 16 * PI), 0.5)); }
  snowRibbon(g, pts, th, 0.45, 3); }; }
{ const L0 = drawLog; drawLog = g => { L0(g); if (!STORY.on || SART.snow < 0.02) return; const l = SCN.log; snowAlong(g, l.x0 + 8, l.x1 - 2, x => logTop(clamp(x, l.x0 + 14, l.x1 - 6)) + 1, snowT(5), 14, 5, 1); }; }
{ const P0 = drawPost; drawPost = g => { P0(g); if (!STORY.on || SART.snow < 0.02) return; const x = SCN.post.x, t = SCN.post.top; snowAlong(g, x - 14.5, x + 14.5, () => t - 0.5, snowT(4.5), 5, 2.5, 2); }; }
{ const W0 = drawWall; drawWall = g => { W0(g); if (!STORY.on || SART.snow < 0.02) return; const W1 = SCN.wall; snowAlong(g, W1.x0 - 2, W1.x1 + 2, x => SURFMAP.wall.top(clamp(x, W1.x0 + 6, W1.x1 - 4)) + 1, snowT(6.5), 10, 4, 4); }; }
{ const S0 = stone; stone = (g, p, o) => { S0(g, p, o); if (STORY.on && SART.snow > 0.02) stoneSnow(g, p, snowT(4.5)); }; }
{ const P0 = pebble; pebble = (g, x, rx, ry) => { P0(g, x, rx, ry); if (!STORY.on || SART.snow < 0.02) return; const y = groundAt(x) - ry * 0.45, pts = [], th = [];
  for (let i = 0; i <= 8; i++) { const a = PI + i / 8 * PI; pts.push([x + Math.cos(a) * rx, y + Math.sin(a) * ry * 0.8]); th.push(snowT(2.2) * Math.sin(i / 8 * PI)); } snowRibbon(g, pts, th, 0.3, x); }; }
{ const B0 = drawBath; drawBath = g => { B0(g); if (!STORY.on || SART.snow < 0.02) return; const { x, rim } = SCN.bath, k = 1.36;
  const pts = [[x - 46 * k, rim + 0.5 * k], [x - 44 * k, rim - 1.2 * k], [x + 44 * k, rim - 1.2 * k], [x + 46 * k, rim + 0.5 * k]], P = [], th = [];
  for (let i = 0; i < pts.length - 1; i++) for (let j = 0; j < 8; j++) { const u = j / 8; P.push([lerp(pts[i][0], pts[i + 1][0], u), lerp(pts[i][1], pts[i + 1][1], u)]); } P.push(pts[3]);
  P.forEach(([px]) => th.push(snowT(4) * smoothstep(0, 10, px - (x - 46 * k)) * smoothstep(0, 10, x + 46 * k - px))); snowRibbon(g, P, th, 0.4, 5); }; }
{ const F0 = drawFeederPost; drawFeederPost = g => { F0(g); if (!STORY.on || SART.snow < 0.02) return; const { x, roof } = SCN.feeder, pts = [], th = [];
  for (let i = 0; i <= 24; i++) { const u = i / 24, px = x - 51 + u * 102, py = roof + 17.5 - (1 - Math.abs(u - 0.5) * 2) * 25.5; pts.push([px, py]); th.push(snowT(5) * smoothstep(0, 0.1, u) * smoothstep(0, 0.1, 1 - u)); }
  snowRibbon(g, pts, th, 0.45, 6); }; }
{ const F0 = drawFence; drawFence = g => { F0(g); if (!STORY.on || SART.snow < 0.02) return; const F = SCN.fence;
  for (const y of [F.top, F.top + 30]) snowAlong(g, F.x0 - 8, F.x1 + 8, () => y + 0.5, snowT(y === F.top ? 4 : 3.2), 6, 5, y);
  for (const px of F.posts) snowRibbon(g, [[px - 5.5, F.top - 3], [px, F.top - 9], [px + 5.5, F.top - 3]], [snowT(1), snowT(3.2), snowT(1)], 0.35, px); }; }
{ const A0 = drawAnthill; drawAnthill = g => { A0(g); if (!STORY.on || SART.snow < 0.02) return; const { x, r } = SCN.ants, gy = groundAt(x) + 3, pts = [], th = [];
  for (let i = 0; i <= 14; i++) { const u = i / 14; /* (the dome's outline: two cubic arcs, as antDome draws it) */
    const [P0, P1, P2, P3] = u < 0.5 ? [[x - r, gy], [x - r * 0.72, gy - ANT_H * 0.62], [x - r * 0.4, gy - ANT_H], [x, gy - ANT_H]] : [[x, gy - ANT_H], [x + r * 0.42, gy - ANT_H], [x + r * 0.74, gy - ANT_H * 0.6], [x + r, gy]];
    const s = u < 0.5 ? u * 2 : u * 2 - 1, is = 1 - s;
    pts.push([is * is * is * P0[0] + 3 * is * is * s * P1[0] + 3 * is * s * s * P2[0] + s * s * s * P3[0], is * is * is * P0[1] + 3 * is * is * s * P1[1] + 3 * is * s * s * P2[1] + s * s * s * P3[1]]);
    th.push(snowT(4.5) * Math.pow(Math.sin(u * PI), 0.8)); }
  snowRibbon(g, pts, th, 0.4, 7); }; }
{ const D0 = drawDust; drawDust = g => { if (STORY.on && SART.snow > 0.55) return; D0(g); }; } /* (a bare patch of sand: under the snow in winter) */

// ---- the sunflowers: dry seed heads in winter (the finches still come for the seed), deeper gold in autumn ----
const SUNF_MAP = new Map(); let SUNF_KEY = '';
const SUNF_C = { stalk: '#5fa48a', leafA: '#5aa58b', leafB: '#80c39d', back: '#6aae93', pet: '#f2b944', pet2: '#fbd773', disc: '#9a6450', seed: '#c38a66' };
const SUNF_O = {
  winter: { stalk: '#bf9d74', leafA: '#a98262', leafB: '#c7a67e', back: '#a98466', pet: '#b9875e', pet2: '#cfa47a', disc: '#7a4c46', seed: '#9c6c56' },
  autumn: { stalk: '#8faa78', leafA: '#9aa56c', leafB: '#b6bb82', back: '#93a674', pet: '#eb9e3e', pet2: '#f6c15c', disc: '#8a5446' } };
function sunfMap() { const key = SEASON.key; if (key === SUNF_KEY) return SUNF_MAP; SUNF_KEY = key; SUNF_MAP.clear();
  for (const k in SUNF_C) { const v = seasonCol(SUNF_C[k], SUNF_O, k, SEASON.w); if (v !== SUNF_C[k]) SUNF_MAP.set(SUNF_C[k], v); } return SUNF_MAP; }
// a context that paints the sunflower's colours as the season's
function recolorCtx(g, map) {
  if (!g._rc) { const bound = {}; g._rc = { map: null, p: new Proxy(g, {
    get(t, k) { const v = t[k]; return typeof v === 'function' ? (bound[k] || (bound[k] = v.bind(t))) : v; },
    set(t, k, v) { if (k === 'fillStyle' && typeof v === 'string') { const m = g._rc.map.get(v); if (m) v = m; } t[k] = v; return true; } }) }; }
  g._rc.map = map; return g._rc.p;
}
{ const D0 = drawSunflower; drawSunflower = (ctx, s, look) => {
  if (!STORY.on || SART.sum) { D0(ctx, s, look); return; }
  const m = sunfMap(), dry = SEASON.at('winter') > 0.5;
  D0(m.size ? recolorCtx(ctx, m) : ctx, s, dry ? [look[0] * 0.8, look[1] === 0 ? 2 : look[1]] : look); /* (gone to seed, the heads droop) */
  if (SART.snow > 0.05) { const [hx, hy] = sunHead(s), R = 9 * look[0] * (dry ? 0.8 : 1); snowRibbon(ctx, [[hx - R * 0.8, hy - R * 0.25], [hx - R * 0.3, hy - R * 0.62], [hx + R * 0.3, hy - R * 0.62], [hx + R * 0.8, hy - R * 0.25]], [0.5, snowT(3.2), snowT(3.2), 0.5], 0.3, s.x); }
}; }

// ---- the middle-distance trees through the year ----
// broadleaves take the season's palette; in winter their crowns are smaller and frosted, with bare branches drawn over
// them reaching out past the frost. Pines keep their green (and wear shelves of snow in winter).
const PINE_C = { dk: '#3f7d74', lit: '#5d9a8c' };
const PINE_SHELF = [[-170, 8, -150], [-148, 16, -124], [-122, 24, -96], [-94, 32, -66], [-64, 38, -36]]; // [apex y, tip x, tip y] of each tier of TREE_MOTIF.pine
function midTreeSeason(g, m, L, x, base, s, flip, C, back) {
  const fx = flip ? -s : s;
  if (m.fir) {
    const P = SART.split > 0.5 ? (back ? { dk: sbHz(PINE_C.dk, 0.22), lit: sbHz(PINE_C.lit, 0.22), trunk: C.trunk } : Object.assign({ trunk: C.trunk }, PINE_C)) : C;
    withShadow(g, 0.7, () => motifTree(g, m, x, base, s, flip, P, 0));
    if (SART.snow > 0.05) { const S = new Path2D(), k = SART.snow;
      for (const [ya, xt, yt] of PINE_SHELF) { const tx = xt * 0.8, ty = lerp(ya, yt, 0.8); const p = mapPts([[0, ya - 1], [tx, ty], [tx * 0.72, ty + 1.6], [0, ya + 3 + 3 * k], [-tx * 0.72, ty + 1.6], [-tx, ty]], x, base, fx, s); polyPts(S, p); }
      pfill(g, S, SNOW.body, 0.35); }
    return;
  }
  const lobes = (L || m.lobes).map(([dx, dy, r, t]) => [dx, dy, r * SART.midLeaf, t]);
  withShadow(g, 0.7, () => motifTree(g, Object.assign({}, m, { lobes }), x, base, s, flip, C, 0));
  if (SART.bare < 0.2 || !m.trunk) return;
  // bare branches: from the trunk's fork out to every lobe, each ending in a little fork of twigs past the frost
  const P = new Path2D(), fy = base - 56 * s, k = SART.bare, src = L || m.lobes;
  src.forEach(([dx, dy, r], i) => { const ex = x + dx * fx * 1.05, ey = base + (dy - r * 0.35) * s, mx = lerp(x, ex, 0.45), my = lerp(fy, ey, 0.55) + 6 * s;
    taperPath(P, [[x + (i % 2 ? 2 : -2) * s, fy + 8 * s], [mx, my], [ex, ey]], 4.2 * s, 1.4 * s);
    const a = Math.atan2(ey - my, ex - mx); for (const da of [-0.55, 0.5]) { const l = (r * 0.55 + 6) * s * k; taperPath(P, [[ex, ey], [ex + Math.cos(a + da) * l, ey + Math.sin(a + da) * l - 2 * s]], 1.6 * s, 0.7); } });
  pfill(g, P, C.trunk, 0.4);
}

// ---- the oak, bare: its leader runs on up in two tapering limbs, and sprigs of twigs rise off every limb ----
const OAK_TOP = [[[3846, -250], [3838, -300], [3826, -338]], [[3852, -252], [3868, -296], [3886, -324]], [[3844, -256], [3850, -300], [3852, -350]]];
function oakCrownBare(g) {
  const gy = OAK.gy, P = new Path2D();
  OAK_TOP.forEach((L, i) => { const pts = L.map(([x, y]) => [x, gy + y]); taperPath(P, pts, i === 2 ? 11 : 13, 3); const n = pts.length; twigFork(P, pts[n - 1], pts[n - 2], 3, 22, i); });
  OAK.limbs.forEach((l, i) => { if (!i) return; for (const j of [1, 2]) { const a = l.pts[j], b = l.pts[j + 1], dx = b[0] - a[0], dy = b[1] - a[1], d = Math.hypot(dx, dy) || 1, ux = dx / d, uy = dy / d;
    const x0 = lerp(a[0], b[0], 0.5), y0 = lerp(a[1], b[1], 0.5) - l.w[j] * 0.3, vx = ux * 0.55, vy = -0.85, L = 26 + (i + j) % 3 * 6;
    taperPath(P, [[x0, y0], [x0 + vx * L * 0.5 + ux * 4, y0 + vy * L * 0.5], [x0 + vx * L + ux * 8, y0 + vy * L]], 4.5, 1); } });
  pfill(g, P, PAL.bark, 0.45);
}
