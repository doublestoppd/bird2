// ---------- the east: the oak's knoll and the long meadow beyond the wall ----------
// Past the old wall the land climbs a grassy knoll crowned by a broad oak, then runs down into a long meadow with things
// for the animals to use: an anthill, a stone birdbath, a seed feeder on a post, a row of tall sunflowers, a bare dusty
// patch and a split-rail fence, before rising into the far wood. Stepping stones cross the pond, so the squirrel can come.
// Shrubs stand in twos and threes between the places the animals use, so the long meadow is never bare.
// Static pieces are drawn into the cached layers (the oak, anthill and dust into the main layer; the stones, birdbath,
// feeder and fence among the props); the parts that change (water in the bath, seed on the tray, the sunflowers, the
// ants) are drawn each frame.

// ---- the distant layers run further east ----
HILLS.f.push([3000, 16], [3200, 24], [3400, 14], [3600, 8], [3800, 18], [4000, 22], [4200, 12]);
HILLS.m.push([3850, 28], [4100, 36], [4350, 22], [4600, 12], [4850, 20], [5100, 30]);
HILLS.n.push([4800, 18], [5100, 24], [5400, 14], [5700, 8], [6000, 16], [6300, 20]);
RIDGE_BACK.push([2600, 52], [2800, 40], [3000, 58], [3200, 46], [3400, 40]);
RIDGE_FRONT.push([2600, 20], [2800, 28], [3000, 18], [3200, 24], [3400, 18]);
RIDGE_RUINS.push(['keep', 2900, 0.85, 0]);
FOREST_RUN.push([2, 2800, 1.02], [0, 3350, 0.96], [1, 3900, 1.04]);
FOREST_RUINS.push(['chapel', 3150, 1.4, 0]);
MIDT.push(['oakB', 3560, 1, 0, 1], ['pop', 3700, 1.05, 0, 1], ['oakA', 3790, 1.1, 1, 0], ['shrub', 3870, 0.85, 0, 0], ['oakC', 4030, 0.95, 0, 1], ['pine', 4150, 1, 0, 1],
  ['oakA', 4270, 1, 0, 0], ['shrub', 4340, 0.8, 1, 0], ['oakB', 4490, 1.05, 1, 1], ['oakC', 4640, 1, 0, 0]);
MIDT.sort((a, b) => b[4] - a[4]);
// the near hedgerow out east: shrubs in uneven groups of two and three, with grass between, never in step
NEART.push([4352, 's', 30, 2], [4384, 's', 18, 0], [4470, 'g', 1.1], [4566, 's', 22, 1], [4668, 'g', 0.85], [4752, 's', 34, 0], [4790, 's', 21, 2], [4818, 's', 15, 1], [4900, 'g', 1.2],
  [4990, 's', 26, 1], [5070, 'g', 0.9], [5150, 's', 31, 2], [5186, 's', 19, 0], [5300, 'g', 1.1], [5410, 's', 24, 1], [5520, 'g', 1], [5640, 's', 28, 0], [5676, 's', 17, 2], [5800, 'g', 1.2]);
BG.ridge.b[2] = 3400; BG.forest.b[2] = 4300; BG.mid.b[2] = 5000; BG.near.b[2] = 6300;
// ground detail, ferns and wildflowers out east
FERNS.push([3700, 56], [3760, 44], [3950, 60], [4012, 48], [4470, 46], [4734, 54], [5598, 50], [5936, 62], [5992, 50], [6060, 58]);
DETAILS.push([3880, 12, 'clov'], [3990, 8, 'peb'], [4120, 18, 'clov'], [4240, 10, 'seed'], [4470, 14, 'clov'], [4540, 6, 'peb'], [4760, 20, 'clov'], [4830, 9, 'seed'],
  [5020, 16, 'clov'], [5090, 7, 'peb'], [5380, 12, 'clov'], [5580, 18, 'seed'], [5680, 8, 'clov'], [5850, 14, 'peb'], [5960, 10, 'clov']);
BURIED.push([3900, 90, 3], [4200, 140, 4], [4560, 70, 3], [4880, 160, 5], [5150, 100, 3.5], [5480, 60, 3], [5760, 150, 4.5], [6000, 90, 3]);
PATCHES.push([4000, 60, 90, 14, 1], [4500, 120, 130, 24, 0], [5000, 40, 90, 12, 1], [5600, 140, 140, 26, 0]);
// the old right-hand wood moves to the new far end; the knoll it stood on is open grass now, under the oak
EDGES[1] = EDGES[1].map(([x, y, r, t]) => [x + 2420, y + 6, r, t]);
drawEdges = function (g, r) { if (r.x0 < 480) leafMass(g, EDGES[0], EDGE_C, { n: 11, leaf: 11 }); if (r.x1 > 5720) { if (STORY.on) sbFarWood(g, r); else leafMass(g, EDGES[1], EDGE_C, { n: 11, leaf: 11 }); } };
MAIN.b[2] = W.w; MAIN.boxes[1][2] = W.w; MAIN.boxes[2] = [3560, 560, 4110, 1500]; MAIN.boxes.push([5720, 560, W.w, 1500]);

// ---- the oak ----
const OAK_C = { dk: '#2b3c1d', mid: '#405a28', lit: '#5e7b32', sun: '#88993f', hi: '#aaad55' };
const SB_OAK_C = { dk: '#d2825d', mid: '#e9a271', lit: '#f6c98f', sun: '#fbdcaa', hi: '#fde9c6' }; // the storybook's oak is in autumn peach
const OAK_C0 = Object.assign({}, OAK_C);
{ const S0 = storyArt; storyArt = on => { S0(on); Object.assign(OAK_C, on ? SB_OAK_C : OAK_C0); }; }
function drawOak(g) { if (STORY.on) return sbOak(g);
  leafMass(g, OAK.crown, OAK_C, { n: 10, leaf: 9 });
  OAK.limbs.forEach((l, i) => barkFill(g, l.pts, l.w, i + 5, i ? 1 : 0.3));
  // a few clumps in front of the limbs, so the crown wraps round them rather than sitting behind
  const gy = OAK.gy; leafMass(g, [[3772, gy - 198, 28, 2], [3906, gy - 210, 30, 2], [3840, gy - 286, 32, 3], [3690, gy - 156, 22, 1], [3996, gy - 164, 22, 2]], OAK_C, { n: 9, leaf: 8 });
  for (const [pts, ws] of [[[[3818, OAK.gy + 4], [3790, OAK.gy + 12], [3764, OAK.gy + 16]], [24, 12, 4]], [[[3840, OAK.gy + 4], [3872, OAK.gy + 12], [3900, OAK.gy + 18]], [24, 12, 4]]]) barkFill(g, pts, ws, 2, 0.5);
}
// ---- the anthill and the dusty patch ----
function drawAnthill(g) { if (STORY.on) return sbAnthill(g);
  const { x, r } = SCN.ants, gy = groundAt(x) + 2, P = new Path2D();
  P.moveTo(x - r, gy + 2); P.bezierCurveTo(x - r * 0.6, gy - 6, x - r * 0.35, gy - 15, x, gy - 16); P.bezierCurveTo(x + r * 0.35, gy - 15, x + r * 0.6, gy - 6, x + r, gy + 2); P.closePath();
  if (STORY.on) { pfill(g, P, '#d8a37e', 0.6); g.save(); g.clip(P); g.fillStyle = '#e9bd94'; g.beginPath(); g.ellipse(x - 4, gy - 13, r * 0.55, 6, 0, 0, TAU); g.fill(); g.restore(); }
  else { const gr = g.createLinearGradient(0, gy - 16, 0, gy + 2); gr.addColorStop(0, '#8d6b45'); gr.addColorStop(1, '#5a4129'); g.fillStyle = gr; g.fill(P);
    g.save(); g.clip(P); g.strokeStyle = 'rgba(40,26,14,0.45)'; g.lineWidth = 0.7; for (let i = 0; i < 26; i++) { const a = x - r + (i * 7.3) % (r * 2), b = gy - 2 - ((i * 5.1) % 13); g.beginPath(); g.moveTo(a, b); g.lineTo(a + 3 * Math.cos(i), b + 2 * Math.sin(i)); g.stroke(); } g.restore(); }
  g.fillStyle = STORY.on ? '#8a5a62' : '#23170d'; g.beginPath(); g.ellipse(x + 2, gy - 15, 3, 1.4, 0, 0, TAU); g.fill();
}
function drawDust(g) { if (STORY.on) return sbDust(g);
  const { x0, x1 } = SCN.dust, P = new Path2D(); P.moveTo(x0, groundAt(x0) + 1);
  for (let x = x0; x <= x1; x += 4) P.lineTo(x, groundAt(x) - 0.5 - Math.sin((x - x0) / (x1 - x0) * PI) * 1.2);
  for (let x = x1; x >= x0; x -= 4) P.lineTo(x, groundAt(x) + 5 + Math.sin((x - x0) / (x1 - x0) * PI) * 2);
  P.closePath(); if (STORY.on) pfill(g, P, '#f1d6aa', 0.4); else { g.fillStyle = '#b39a70'; g.fill(P); }
  g.fillStyle = STORY.on ? '#dcb98c' : 'rgba(110,90,60,0.6)'; for (let i = 0; i < 9; i++) { const x = x0 + 8 + i * 9.7, y = groundAt(x) + 1.5 + (i % 3); g.beginPath(); g.arc(x, y, 0.9 + (i % 2) * 0.5, 0, TAU); g.fill(); }
}
{ const D0 = MAIN.drawFn; MAIN.drawFn = function (g, r) { D0.call(this, g, r);
  if (r.x1 > 3560 && r.x0 < 4110) drawOak(g);
  if (r.x1 > SCN.ants.x - 50 && r.x0 < SCN.ants.x + 50) drawAnthill(g);
  if (r.x1 > SCN.dust.x0 - 34 && r.x0 < SCN.dust.x1 + 36) drawDust(g);
  if (STORY.on) sbMeadowClumps(g, r);
}; }

// ---- stepping stones, the birdbath, the feeder, the fence (props) ----
function drawStones(g) { if (STORY.on) return sbStones(g);
  for (const [x, t, w] of STONES) stone(g, [[x - w - 2, 1162], [x - w, t + 6], [x - w * 0.6, t + 1], [x, t - 0.5], [x + w * 0.6, t + 1], [x + w, t + 6], [x + w + 2, 1162]],
    { litFace: [[x - w * 0.6, t + 1], [x, t - 0.5], [x + w * 0.6, t + 1], [x + w * 0.2, t + 4], [x - w * 0.4, t + 4]], moss: [[x - w * 0.3, t + 1, 5, 1.6]] });
}
function drawBath(g) { if (STORY.on) return sbBath(g);
  const { x, rim } = SCN.bath, gy = groundAt(x) + 2;
  // pedestal: a stone column, flared at the foot and under the bowl
  stone(g, [[x - 20, gy], [x - 14, gy - 8], [x - 9, gy - 20], [x - 8, rim + 30], [x - 13, rim + 14], [x + 13, rim + 14], [x + 8, rim + 30], [x + 9, gy - 20], [x + 14, gy - 8], [x + 20, gy]], { t: 0.5, litFace: [[x + 2, rim + 16], [x + 10, rim + 16], [x + 7, rim + 30], [x + 7, gy - 20], [x + 2, gy - 20]] });
  // the bowl: a shallow dish, its rim the surface the birds stand on
  stone(g, [[x - 36, rim + 1], [x - 30, rim - 1], [x + 30, rim - 1], [x + 36, rim + 1], [x + 26, rim + 12], [x + 14, rim + 16], [x - 14, rim + 16], [x - 26, rim + 12]], { t: 0.6, litFace: [[x - 30, rim - 1], [x + 30, rim - 1], [x + 24, rim + 4], [x - 24, rim + 4]] });
}
function drawFeederPost(g) { if (STORY.on) return sbFeeder(g);
  const { x, tray, roof } = SCN.feeder, gy = groundAt(x) + 2;
  const wood = (x0, y0, x1, y1, col, lit) => { const P = new Path2D(); P.rect(x0, y0, x1 - x0, y1 - y0); if (STORY.on) pfill(g, P, col, 0.5); else { g.fillStyle = col; g.fill(P); } if (lit) { g.fillStyle = lit; g.fillRect(x0 + (x1 - x0) * 0.6, y0, (x1 - x0) * 0.4, y1 - y0); } };
  const C = STORY.on ? ['#c99a84', '#e6b9a0', '#b98572', '#f0c9b0'] : ['#6b5640', '#8f7658', '#5a4634', '#9c8466'];
  wood(x - 4, tray + 8, x + 4, gy, C[0], C[1]);                                            // the post
  wood(x - 24, roof + 8, x - 22, tray, C[2]); wood(x + 22, roof + 8, x + 24, tray, C[2]); // roof supports
  wood(x - 28, tray, x + 28, tray + 8, C[0], C[1]); wood(x - 30, tray - 3, x - 26, tray + 8, C[2]); wood(x + 26, tray - 3, x + 30, tray + 8, C[2]); // the tray and its lips
  const R = new Path2D(); R.moveTo(x - 34, roof + 12); R.lineTo(x, roof - 5); R.lineTo(x + 34, roof + 12); R.lineTo(x + 34, roof + 16); R.lineTo(x, roof - 1); R.lineTo(x - 34, roof + 16); R.closePath();
  if (STORY.on) pfill(g, R, '#e98a88', 0.6); else { g.fillStyle = '#7a4a34'; g.fill(R); }
  g.strokeStyle = STORY.on ? '#f6b6ad' : '#9a6a4e'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(x - 32, roof + 12.5); g.lineTo(x, roof - 3.5); g.lineTo(x + 32, roof + 12.5); g.stroke();
}
function drawFence(g) { if (STORY.on) return sbFence(g);
  const F = SCN.fence, C = STORY.on ? ['#d2a58c', '#ecc4a8', '#b98572'] : ['#7d6a55', '#a08a6e', '#5b4b3b'];
  const plank = (P, col) => { if (STORY.on) pfill(g, P, col, 0.6); else { g.fillStyle = col; g.fill(P); } };
  for (const px of F.posts) { const gy = groundAt(px) + 3, P = new Path2D(); P.moveTo(px - 5, gy); P.lineTo(px - 5, F.top - 3); P.lineTo(px, F.top - 8); P.lineTo(px + 5, F.top - 3); P.lineTo(px + 5, gy); P.closePath(); plank(P, C[2]);
    g.fillStyle = C[1]; g.fillRect(px + 1, F.top - 3, 3, gy - F.top); }
  for (const [y, h] of [[F.top, 7], [F.top + 30, 6]]) { const P = new Path2D(); P.rect(F.x0 - 6, y, F.x1 - F.x0 + 12, h); plank(P, C[0]); g.fillStyle = C[1]; g.fillRect(F.x0 - 6, y, F.x1 - F.x0 + 12, 2); }
}
{ const D0 = PROPS.drawFn; PROPS.drawFn = function (g, r) { D0.call(this, g, r);
  if (r.x1 > 1720 && r.x0 < 2340) drawStones(g);
  if (r.x1 > SCN.bath.x - 76 && r.x0 < SCN.bath.x + 76) drawBath(g);
  if (r.x1 > SCN.feeder.x - 60 && r.x0 < SCN.feeder.x + 60) drawFeederPost(g);
  if (r.x1 > SCN.fence.x0 - 20 && r.x0 < SCN.fence.x1 + 20) drawFence(g);
}; }
PROPS.b[2] = W.w; PROPS.boxes.push([4544, 960, 4700, 1110], [4835, 880, 4970, 1110], [5610, 1010, 5920, 1110]);
PROP_FEET.push([4584, 4660], [4894, 4910], ...SCN.fence.posts.map(x => [x - 6, x + 6]));

{ const W0 = drawWall; drawWall = g => STORY.on ? sbWall(g) : W0(g); }

// ---------- the east, as cut card ----------
// Everything here is drawn as flat sheets: one colour per sheet, a second, lighter sheet where the light falls (from the
// upper left), and the crisp paper shadow pfill gives each. No outlines, no gradients, no dots.

// a sheet along a polyline, ws its widths; with round set, its tip is rounded off. Returns the two edges.
function ribbon(P, pts, ws, round) {
  const n = pts.length, Lp = [], Rp = [];
  for (let i = 0; i < n; i++) { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)]; let dx = b[0] - a[0], dy = b[1] - a[1]; const l = Math.hypot(dx, dy) || 1; dx /= l; dy /= l;
    const w = ws[i] / 2; Lp.push([pts[i][0] - dy * w, pts[i][1] + dx * w]); Rp.push([pts[i][0] + dy * w, pts[i][1] - dx * w]); }
  P.moveTo(Lp[0][0], Lp[0][1]); for (let i = 1; i < n; i++) P.lineTo(Lp[i][0], Lp[i][1]);
  if (round) { const [ex, ey] = pts[n - 1], aL = Math.atan2(Lp[n - 1][1] - ey, Lp[n - 1][0] - ex); P.arc(ex, ey, ws[n - 1] / 2, aL, aL - PI, true); }
  for (let i = n - 1; i >= 0; i--) P.lineTo(Rp[i][0], Rp[i][1]); P.closePath(); return [Lp, Rp];
}
// a strip of a ribbon between edge A and the way k toward edge B (for a lit or a shaded side)
function ribbonBand(A, B, k) { const q = new Path2D(); A.forEach((p, i) => i ? q.lineTo(p[0], p[1]) : q.moveTo(p[0], p[1])); for (let i = A.length - 1; i >= 0; i--) q.lineTo(lerp(A[i][0], B[i][0], k), lerp(A[i][1], B[i][1], k)); q.closePath(); return q; }
// a polygon with its corners rounded (a slab of stone, a plank)
function roundPoly(P, pts, rad) {
  const n = pts.length, m = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], s = m(pts[n - 1], pts[0]); P.moveTo(s[0], s[1]);
  for (let i = 0; i < n; i++) { const c = pts[i], d = pts[(i + 1) % n]; P.arcTo(c[0], c[1], d[0], d[1], rad); } P.closePath(); return P;
}
// a leafy clump: one sheet of three lobes, a big one and two smaller ones set unevenly to either side (side: which way
// the bigger of the two goes), with a lighter sheet over its sunny upper left
const LOBE3 = [[0, 0, 1], [0.86, 0.3, 0.7], [-0.78, 0.18, 0.55]];
function clumpPath(L, dx = 0, dy = 0, k = 1) {
  const P = new Path2D(); for (const [x, y, r, side] of L) for (const [u, v, q] of LOBE3) { const rr = r * q * k, cx = x + (u * side + dx) * r, cy = y + (v + dy) * r; P.moveTo(cx + rr, cy); P.arc(cx, cy, rr, 0, TAU); } return P;
}
function sbClumps(g, L, [base, lit], d = 0.8) { const S = clumpPath(L); pfill(g, S, base, d); g.save(); g.clip(S); pfill(g, clumpPath(L, -0.16, -0.26, 0.78), lit, 0.35); g.restore();
  if (SART.snow > 0.05) { const C = []; for (const [x, y, r, side] of L) for (const [u, v, q] of LOBE3) C.push([x + u * side * r, y + v * r, r * q, r * q]); snowCaps(g, C, SART.snow); } } /* (winter: snow on their tops, 06d) */

// ---- the oak: the crown's body, then its limbs and trunk as one cut of bark, then a few clumps in front ----
// [x, y above the oak's ground, r, side]: they sit in the gaps between the limbs (over the trunk's top and in the forks),
// never over a limb's upper edge, where the birds perch
const OAK_FRONT = [[3848, -294, 28, 1], [3792, -190, 23, -1], [3902, -204, 24, 1]];
function sbOak(g) {
  const gy = OAK.gy, C = OAK_C, cr = crownLobes(OAK.crown), bare = SART.leaf < 0.3; /* (the season's leaf: 06d) */
  const lobes = (dx, dy, k, minT) => { const P = new Path2D(); for (const [x, y, r, t] of cr) { if (t < minT) continue; const rr = r * k, cx = x + dx * r, cy = y + dy * r; P.moveTo(cx + rr, cy); P.arc(cx, cy, rr, 0, TAU); } return P; };
  // the crown: its shaded body, and lighter sheets shifted toward the sun, so the lobes run together instead of each
  // carrying its own ring
  if (!bare) { const body = lobes(0, 0, 1, 0); pfill(g, body, C.dk, 1);
  g.save(); g.clip(body); pfill(g, lobes(-0.14, -0.22, 0.84, 1), C.mid, 0.5); pfill(g, lobes(-0.24, -0.4, 0.64, 2), C.lit, 0.4); g.restore();
  if (SART.snow > 0.05) snowCaps(g, cr.map(([x, y, r]) => [x, y, r, r]), SART.snow); }
  else oakCrownBare(g); /* (winter: the leader's twigs, 06d) */
  // the limbs taper to a rounded tip; their roots go under the trunk, which is cut on top of them
  for (let i = 1; i < OAK.limbs.length; i++) { const l = OAK.limbs[i], [pts, ws0] = subdivPoly(l.pts, l.w, 6), ws = ws0.map((w, j) => Math.max(w, 4.5) * (j === ws0.length - 1 ? 0.9 : 1)), P = new Path2D(), [Lp, Rp] = ribbon(P, pts, ws, true);
    pfill(g, P, PAL.bark, 0.8); const n = pts.length, upL = Lp[n >> 1][1] < Rp[n >> 1][1], up = upL ? Lp : Rp, dn = upL ? Rp : Lp;
    g.save(); g.clip(P); g.fillStyle = PAL.barkDk; g.fill(ribbonBand(dn, up, 0.32)); g.fillStyle = PAL.barkLit; g.fill(ribbonBand(up, dn, 0.28)); g.restore(); limbTip(g, l, 14, C); } /* (each limb ends in a tuft of leaves; bare, a fork of twigs) */
  if (SART.snow > 0.05) treeSnow(g, OAK.limbs);
  // the trunk and its roots: one flared sheet, the roots wedges of it spreading over the ground
  const G = x => groundAt(x) + 2.5, T = new Path2D();
  T.moveTo(3835, gy - 276); T.bezierCurveTo(3826, gy - 200, 3813, gy - 112, 3807, gy - 50); T.quadraticCurveTo(3803, gy - 16, 3786, gy - 6);
  T.quadraticCurveTo(3770, G(3770) - 4, 3748, G(3748)); T.lineTo(3790, G(3790) + 1); T.lineTo(3800, G(3800) + 1); T.quadraticCurveTo(3812, G(3812) + 10, 3828, G(3828) + 2);
  T.lineTo(3866, G(3866) + 1); T.lineTo(3912, G(3912)); T.quadraticCurveTo(3884, gy - 3, 3868, gy - 14); T.quadraticCurveTo(3858, gy - 28, 3858, gy - 62);
  T.bezierCurveTo(3858, gy - 140, 3858, gy - 222, 3856, gy - 276); T.quadraticCurveTo(3846, gy - 284, 3835, gy - 276); T.closePath();
  pfill(g, T, PAL.bark, 1); g.save(); g.clip(T);
  const lit = new Path2D(); lit.moveTo(3820, gy - 290); lit.lineTo(3846, gy - 290); lit.bezierCurveTo(3836, gy - 200, 3823, gy - 112, 3818, gy - 50); lit.quadraticCurveTo(3814, gy - 14, 3790, gy + 2); lit.lineTo(3740, gy + 30); lit.lineTo(3740, gy - 290); lit.closePath();
  g.fillStyle = PAL.barkLit; g.fill(lit);
  const dk = new Path2D(); dk.moveTo(3849, gy - 290); dk.lineTo(3880, gy - 290); dk.lineTo(3930, gy + 30); dk.lineTo(3830, gy + 30); dk.lineTo(3862, gy - 4); dk.quadraticCurveTo(3849, gy - 24, 3849, gy - 62); dk.bezierCurveTo(3849, gy - 140, 3849, gy - 222, 3849, gy - 290); dk.closePath();
  g.fillStyle = PAL.barkDk; g.fill(dk); g.restore();
  if (!bare) sbClumps(g, OAK_FRONT.map(([x, y, r, s]) => [x, gy + y, r * SART.leaf, s]), [C.mid, C.lit]);
}

// ---- the anthill: three domes of crumbly earth, one on another, an entrance near the top ----
const ANT_H = 26;
function antDome(x, w, h, y0) { const P = new Path2D(); P.moveTo(x - w, y0); P.bezierCurveTo(x - w * 0.72, y0 - h * 0.62, x - w * 0.4, y0 - h, x, y0 - h); P.bezierCurveTo(x + w * 0.42, y0 - h, x + w * 0.74, y0 - h * 0.6, x + w, y0); P.closePath(); return P; }
function sbAnthill(g) {
  const { x, r } = SCN.ants, gy = groundAt(x) + 3;
  pfill(g, antDome(x, r, ANT_H, gy), '#d39a76', 0.8);
  pfill(g, antDome(x - 4, r * 0.7, ANT_H * 0.74, gy), '#e2b089', 0.5);
  pfill(g, antDome(x - 7, r * 0.4, ANT_H * 0.42, gy), '#efc89e', 0.35);
  const H = new Path2D(); H.ellipse(x + 3, gy - ANT_H + 3.5, 4.6, 2.3, 0, 0, TAU); H.moveTo(x - r * 0.52 + 2.6, gy - 8); H.ellipse(x - r * 0.52, gy - 8, 2.6, 1.7, 0, 0, TAU);
  g.fillStyle = '#8a5a62'; g.fill(H);
}

// ---- the dusty patch: a scraped hollow of pale sand, kicked up into a heap at either end ----
function sbDust(g) {
  const { x0, x1 } = SCN.dust, a = x0 - 22, b = x1 + 24, L = b - a, P = new Path2D(), Q = new Path2D();
  const heap = (u, c, w, h) => h * Math.exp(-Math.pow((u - c) / w, 2));
  const top = x => { const u = (x - a) / L; return groundAt(x) + 2.5 - heap(u, 0.13, 0.085, 9) - heap(u, 0.86, 0.09, 7.5) - heap(u, 0.5, 0.06, 1.5) - Math.sin(u * 37) * 0.7; };
  const bot = x => { const u = (x - a) / L; return groundAt(x) + 7 + Math.sin(u * PI) * 4 + Math.sin(u * 17 + 1) * 1.4; };
  P.moveTo(a, groundAt(a) + 3); for (let x = a + 3; x <= b; x += 3) P.lineTo(x, top(x)); for (let x = b; x >= a; x -= 4) P.lineTo(x, bot(x)); P.closePath();
  pfill(g, P, '#dcab78', 0.7);
  // the paler, freshly scraped sand of the hollow, and the sunny faces of the two heaps
  const c0 = a + L * 0.19, c1 = a + L * 0.8; Q.moveTo(c0, top(c0) + 2); for (let x = c0; x <= c1; x += 3) Q.lineTo(x, top(x) + 2); for (let x = c1; x >= c0; x -= 4) { const u = (x - c0) / (c1 - c0); Q.lineTo(x, groundAt(x) + 3.5 + Math.sin(u * PI) * 3.5); } Q.closePath();
  for (const [c, w] of [[0.13, 0.07], [0.86, 0.07]]) { const xa = a + (c - w) * L, xc = a + c * L; Q.moveTo(xa, top(xa) + 1); for (let x = xa; x <= xc; x += 2) Q.lineTo(x, top(x) + 1.2); Q.lineTo(xc - 2, top(xc) + 5); Q.closePath(); }
  g.save(); g.clip(P); pfill(g, Q, '#f3d6a6', 0.3); g.restore();
}

// ---- the meadow's clumps: shrubs in twos and threes between the places the animals use ----
// [x, r, side, colours]
const EAST_SHRUBS = [[4262, 34, 1, 0], [4306, 20, -1, 1], [4520, 22, -1, 2], [4766, 30, 1, 1], [4808, 19, -1, 0], [5030, 30, 1, 2], [5070, 18, -1, 0], [5372, 28, -1, 0],
  [5396, 17, 1, 1], [5584, 18, 1, 2], [5752, 32, 1, 1], [5842, 22, -1, 0]];
const SHRUB_PAL = [['#4ea78f', '#76c79d'], ['#69b598', '#98d0a9'], ['#e7a0a8', '#f7cfc6']];
function sbMeadowClumps(g, r) {
  for (let k = 0; k < 3; k++) { const L = EAST_SHRUBS.filter(([x, rr, s, c]) => c === k && x + rr * 2 > r.x0 && x - rr * 2 < r.x1).map(([x, rr, s]) => [x, groundAt(x) - rr * 0.5, rr, s]); if (!L.length) continue;
    g.save(); const C = new Path2D(); for (const [x, y, rr] of L) C.rect(x - rr * 2, y - rr * 2, rr * 4, groundAt(x) + 3 - y + rr * 2); g.clip(C); sbClumps(g, L, SHRUB_PAL[k], 0.8); g.restore(); }
}

// ---- the far wood: rows of trees one behind another, each tree a crown on a sliver of trunk ----
// rows, back to front: [crown, lit, trunk, how far below the ground line its trees stand, trees: [x, height, crown r, kind]]
// (kind 0: a round crown of three lobes; 1: a fir; 2: a tall oval)
const FAR_C = { c0: '#3e8579', l0: '#56998a', c1: '#4f9787', l1: '#6aab98', c2: '#74bf9d', l2: '#9bd3ad', fir: '#3e8579', firLit: '#56998a' }; // (the season turns it: 06d)
const FAR_ROWS = [
  ['#3e8579', '#56998a', '#93707a', 30, [[5744, 214, 32, 0], [5800, 250, 26, 1], [5850, 236, 36, 0], [5912, 268, 28, 1], [5966, 262, 40, 0], [6030, 300, 32, 1], [6086, 286, 42, 0], [6150, 316, 30, 1], [6206, 300, 42, 0]]],
  ['#4f9787', '#6aab98', '#a9787a', 14, [[5780, 160, 28, 0], [5830, 186, 24, 2], [5884, 178, 32, 0], [5940, 208, 26, 1], [5998, 196, 34, 0], [6058, 224, 28, 2], [6116, 210, 34, 0], [6178, 236, 30, 1]]],
  ['#74bf9d', '#9bd3ad', '#b38277', 2, [[5866, 104, 24, 0], [5910, 92, 20, 2], [5960, 122, 28, 0], [6018, 110, 24, 1], [6070, 132, 30, 0], [6128, 120, 24, 2], [6182, 140, 30, 0]]]];
function sbFarWood(g, r) {
  FAR_ROWS.forEach(([, , tcol, off, trees], ri) => {
    const col = FAR_C['c' + ri], lit = FAR_C['l' + ri], split = SART.split > 0.05, snow = SART.snow > 0.05; /* (firs apart from the broadleaves out of summer) */
    const T = new Path2D(), Cp = new Path2D(), Lp = new Path2D(), Fp = split ? new Path2D() : Cp, Fl = split ? new Path2D() : Lp, Sn = snow ? new Path2D() : null, caps = [];
    trees.forEach(([x, h, R, kind], i) => { if (x + R * 2 < r.x0 || x - R * 2 > r.x1) return; const gy = groundAt(x), base = gy + 4, top = gy - h * 0.88 + off * 0.3, tw = 3 + ri;
      T.moveTo(x - tw, base); T.lineTo(x - tw * 0.6, top + R); T.lineTo(x + tw * 0.6, top + R); T.lineTo(x + tw, base); T.closePath();
      if (kind === 1) { for (const [P, k, dx, dy] of [[Fp, 1, 0, 0], [Fl, 0.62, -0.18, -0.1]]) for (const [t0, t1, w] of [[0, 0.62, 0.62], [0.3, 1.02, 0.95]]) { const y0 = top + (h * 0.72) * t0, y1 = top + (h * 0.72) * t1, cx = x + dx * R; P.moveTo(cx, y0 + dy * R); P.lineTo(cx + R * w * k, y1); P.lineTo(cx - R * w * k * (P === Fl ? 0.2 : 1), y1); P.closePath(); }
        if (Sn) for (const [t0, w] of [[0, 0.62], [0.3, 0.95]]) { const y0 = top + h * 0.72 * t0, d = h * 0.72 * 0.24; Sn.moveTo(x, y0 - 1); Sn.lineTo(x + R * w * 0.36, y0 + d); Sn.lineTo(x, y0 + d * 0.6); Sn.lineTo(x - R * w * 0.36, y0 + d); Sn.closePath(); } } /* (snow on each tier's tip) */
      else if (kind === 2) { const cy = top + R * 1.45; Cp.moveTo(x + R * 0.66, cy); Cp.ellipse(x, cy, R * 0.66, R * 1.45, 0, 0, TAU); Lp.moveTo(x - R * 0.16 + R * 0.4, cy - R * 0.4); Lp.ellipse(x - R * 0.16, cy - R * 0.4, R * 0.4, R * 0.95, 0, 0, TAU); if (snow) caps.push([x, cy, R * 0.66, R * 1.45]); }
      else { const cy = top + R, s = i % 2 ? 1 : -1; for (const [u, v, q] of LOBE3) { const cx = x + u * s * R, yy = cy + v * R, rr = R * q; Cp.moveTo(cx + rr, yy); Cp.arc(cx, yy, rr, 0, TAU); const lx = cx - 0.2 * R, ly = yy - 0.28 * R, lr = rr * 0.72; Lp.moveTo(lx + lr, ly); Lp.arc(lx, ly, lr, 0, TAU); if (snow) caps.push([cx, yy, rr, rr]); } }
    });
    pfill(g, T, tcol, 0.5); pfill(g, Cp, col, 0.9); g.save(); g.clip(Cp); pfill(g, Lp, lit, 0.3); g.restore();
    if (split) { pfill(g, Fp, FAR_C.fir, 0.9); g.save(); g.clip(Fp); pfill(g, Fl, FAR_C.firLit, 0.3); g.restore(); }
    if (caps.length) snowCaps(g, caps, SART.snow); if (Sn) pfill(g, Sn, SNOW.body, 0.3);
  });
}

// ---- stepping stones: each its own size and shape, a pale cap on a darker body, standing in the water ----
// [half width as drawn (never less than the stone's footing), jitter of its top] for each of STONES
const STONE_LOOK = [[24, [1.5, -0.5, 1]], [21, [-0.5, 1, -1]], [29, [1, 0, 1.5]], [23, [0, 1.5, -0.5]], [27, [1.5, -1, 0.5]]];
function sbStones(g) {
  const wy = W.waterY;
  STONES.forEach(([x, t, w], i) => {
    const [vw, [j1, j2, j3]] = STONE_LOOK[i] || [w, [0, 0, 0]], h = wy - t;
    const S = new Path2D(); pathClosed(S, [[x - vw - 3, wy + 10], [x - vw - 1, t + h * 0.5], [x - vw * 0.7, t + 2.5 + j1], [x - vw * 0.25, t + 0.2], [x + vw * 0.35, t + j2 * 0.4], [x + vw * 0.8, t + 3 + j3], [x + vw + 1, t + h * 0.55], [x + vw + 4, wy + 10]], 0.55);
    pfill(g, S, '#ddd0c8', 0.8);
    g.save(); g.clip(S); const C = new Path2D(); pathClosed(C, [[x - vw - 2, t + h * 0.3], [x - vw * 0.7, t + 2.5 + j1], [x - vw * 0.25, t + 0.2], [x + vw * 0.35, t + j2 * 0.4], [x + vw * 0.8, t + 3 + j3], [x + vw + 2, t + h * 0.3 + j1 * 0.5], [x + vw * 0.3, t + h * 0.36], [x - vw * 0.4, t + h * 0.32 + j3 * 0.5]], 0.55);
    pfill(g, C, '#f4eae1', 0.3); g.restore();
    if (SART.snow > 0.05) { const top = [[x - vw * 0.85, t + 3.5 + j1], [x - vw * 0.7, t + 2.5 + j1], [x - vw * 0.25, t + 0.2], [x + vw * 0.35, t + j2 * 0.4], [x + vw * 0.8, t + 3 + j3], [x + vw * 0.95, t + 4.5 + j3]], k = SART.snow;
      snowRibbon(g, top, [0, 2.6 * k, 4 * k, 4 * k, 2.6 * k, 0], 0.4, x); } /* (winter: snow on the stepping stones, 06d) */
    // the water in front of its foot, lapping round it
    const yb = t + h * 0.62, B = new Path2D(); B.moveTo(x - vw - 8, wy + 1); B.quadraticCurveTo(x - vw - 3, yb, x - vw + 5, yb); B.lineTo(x + vw - 5, yb); B.quadraticCurveTo(x + vw + 3, yb, x + vw + 9, wy + 1); B.lineTo(x + vw + 9, wy + 12); B.lineTo(x - vw - 8, wy + 12); B.closePath();
    g.fillStyle = '#6dcbc7'; g.fill(B);
    const Lb = new Path2D(); Lb.moveTo(x - vw - 5.5, wy - 1); Lb.quadraticCurveTo(x - vw - 2, yb, x - vw + 5, yb); Lb.lineTo(x + vw - 5, yb); Lb.quadraticCurveTo(x + vw + 2, yb, x + vw + 6.5, wy - 1); Lb.lineTo(x + vw + 5, wy - 1); Lb.quadraticCurveTo(x + vw + 1.5, yb + 1.1, x + vw - 5, yb + 1.1); Lb.lineTo(x - vw + 5, yb + 1.1); Lb.quadraticCurveTo(x - vw - 1.5, yb + 1.1, x - vw - 4, wy - 1); Lb.closePath();
    g.fillStyle = '#bfe8e2'; g.fill(Lb);
  });
}

// ---- the birdbath (big enough for a jay to stand on the rim and bathe in the dish): a stone dish on a waisted pillar, each a flat sheet, lit down its left and shaded on its right ----
function sbBath(g) {
  const { x, rim } = SCN.bath, gy = groundAt(x) + 3, k = 1.36;
  const P = new Path2D(); pathClosed(P, [[-27, gy], [-19, gy - 10 * k], [-12, gy - 26 * k], [-11, rim + 40 * k], [-18, rim + 19 * k], [18, rim + 19 * k], [11, rim + 40 * k], [12, gy - 26 * k], [19, gy - 10 * k], [27, gy]].map(([dx, y]) => [x + dx * k, y]), 0.35);
  pfill(g, P, '#ddd0c8', 0.8); g.save(); g.clip(P); g.fillStyle = '#f4eae1'; g.fillRect(x - 30 * k, rim, 15 * k, gy - rim + 4); g.fillStyle = '#bfaaa9'; g.fillRect(x + 6 * k, rim, 26 * k, gy - rim + 4); g.restore();
  const D = new Path2D(); pathClosed(D, [[-46, 0.5], [-43, -1.5], [43, -1.5], [46, 0.5], [33, 14], [17, 20], [-17, 20], [-33, 14]].map(([dx, dy]) => [x + dx * k, rim + dy * k]), 0.3);
  pfill(g, D, '#ddd0c8', 0.8); g.save(); g.clip(D); g.fillStyle = '#f4eae1'; g.fillRect(x - 50 * k, rim - 4 * k, 100 * k, 7.5 * k); g.fillStyle = '#bfaaa9'; g.fillRect(x - 50 * k, rim + 14.5 * k, 100 * k, 8 * k); g.restore();
}
// ---- the seed feeder: a tray on a post under a pitched roof ----
function sbFeeder(g) {
  const { x, tray, roof } = SCN.feeder, gy = groundAt(x) + 3, B = '#c99a84', BL = '#e6b9a0', BD = '#b98572';
  const box = (x0, y0, x1, y1, col, d = 0.5) => { const P = new Path2D(); roundPoly(P, [[x0, y0], [x1, y0], [x1, y1], [x0, y1]], Math.min(1.5, (x1 - x0) / 3)); pfill(g, P, col, d); };
  box(x - 6, tray + 10, x + 6, gy, B, 0.7); g.fillStyle = BL; g.fillRect(x - 6, tray + 12, 4.5, gy - tray - 12);
  const K = new Path2D(); for (const s of [-1, 1]) { K.moveTo(x + s * 5, tray + 10); K.lineTo(x + s * 22, tray + 10); K.lineTo(x + s * 5, tray + 27); K.closePath(); } pfill(g, K, BD, 0.4);
  const Gb = new Path2D(); Gb.moveTo(x - 33, roof + 17); Gb.lineTo(x, roof - 1); Gb.lineTo(x + 33, roof + 17); Gb.closePath(); pfill(g, Gb, '#f0c9b0', 0.3);
  box(x - 34, roof + 14, x - 29.5, tray, BD, 0.4); box(x + 29.5, roof + 14, x + 34, tray, BD, 0.4);
  box(x - 40, tray, x + 40, tray + 11, B, 0.6); g.fillStyle = BL; g.fillRect(x - 38.5, tray + 0.5, 77, 3.2);
  box(x - 43, tray - 5, x - 36, tray + 11, BD, 0.5); box(x + 36, tray - 5, x + 43, tray + 11, BD, 0.5);
  const R = new Path2D(); R.moveTo(x - 51, roof + 17.5); R.lineTo(x, roof - 8); R.lineTo(x + 51, roof + 17.5); R.lineTo(x + 51, roof + 24); R.lineTo(x, roof - 1.5); R.lineTo(x - 51, roof + 24); R.closePath(); pfill(g, R, '#e98a88', 0.7);
  const RL = new Path2D(); RL.moveTo(x - 49, roof + 17.5); RL.lineTo(x, roof - 7); RL.lineTo(x + 49, roof + 17.5); RL.lineTo(x + 47, roof + 19.6); RL.lineTo(x, roof - 3.6); RL.lineTo(x - 47, roof + 19.6); RL.closePath(); g.fillStyle = '#f6b6ad'; g.fill(RL);
}

// ---- the fence: two rails, the posts standing in front of them, a peg through each joint ----
function sbFence(g) {
  const F = SCN.fence, C = ['#d2a58c', '#ecc4a8', '#b98572', '#dcaa90'];
  for (const [y, h] of [[F.top, 7], [F.top + 30, 6]]) { const P = new Path2D(); roundPoly(P, [[F.x0 - 8, y], [F.x1 + 8, y], [F.x1 + 8, y + h], [F.x0 - 8, y + h]], 2); pfill(g, P, C[0], 0.6); g.fillStyle = C[1]; g.fillRect(F.x0 - 7, y + 0.5, F.x1 - F.x0 + 14, 2); }
  const P = new Path2D(), L = new Path2D(), K = new Path2D();
  for (const px of F.posts) { const gy = groundAt(px) + 3; P.moveTo(px - 5.5, gy); P.lineTo(px - 5.5, F.top - 3); P.lineTo(px, F.top - 9); P.lineTo(px + 5.5, F.top - 3); P.lineTo(px + 5.5, gy); P.closePath();
    L.moveTo(px - 5.5, F.top - 3); L.lineTo(px, F.top - 9); L.lineTo(px - 2, F.top - 3); L.lineTo(px - 2, gy); L.lineTo(px - 5.5, gy); L.closePath();
    for (const y of [F.top + 3.5, F.top + 33]) { K.moveTo(px + 1.8, y); K.arc(px, y, 1.8, 0, TAU); } }
  pfill(g, P, C[2], 0.7); g.fillStyle = C[3]; g.fill(L); g.fillStyle = '#9b6f6c'; g.fill(K);
}

// ---- the dry-stone wall: a backing card in the wall's shape (so every joint reads as a joint), courses of straight
// slabs of different lengths over it, a row of upright coping stones along the top, and ivy down its face ----
const WALL_W = [74, 96, 58, 104, 66, 88, 52, 110, 70, 62, 92, 80, 56, 100, 84];
const COPE_W = [18, 23, 15, 21, 25, 16, 20, 17, 24, 19, 22];
function sbWall(g) {
  const W0 = SCN.wall, x0 = W0.x0 - 3, x1 = W0.x1 + 3, topAt = x => SURFMAP.wall.top(clamp(x, W0.x0 + 6, W0.x1 - 4)), gb = x => groundAt(x) + 3, cb = x => topAt(x) + 17;
  const BK = new Path2D(); BK.moveTo(x0, gb(x0)); for (let x = x0; x <= x1; x += 4) BK.lineTo(x, topAt(x) + 3); BK.lineTo(x1, topAt(x1) + 3); for (let x = x1; x >= x0; x -= 4) BK.lineTo(x, gb(x)); BK.closePath();
  pfill(g, BK, '#bfaaa9', 1);
  const slab = (xa, xb, ya, yb, yc, yd, tone) => { // corners: top-left, top-right, bottom-right, bottom-left
    if (Math.max(yd - ya, yc - yb) < 7) return; yd = Math.max(yd, ya + 2); yc = Math.max(yc, yb + 2); const P = new Path2D(); roundPoly(P, [[xa, ya], [xb, yb], [xb, yc], [xa, yd]], 2.6); pfill(g, P, tone, 0.6);
    g.save(); g.clip(P); const k = Math.min(4.5, (yd - ya) * 0.22); g.fillStyle = '#f4eae1'; g.beginPath(); g.moveTo(xa, ya - 2); g.lineTo(xb, yb - 2); g.lineTo(xb, yb + k); g.lineTo(xa, ya + k); g.fill();
    const f = Math.min(5, (yd - ya) * 0.2); g.fillStyle = '#bfaaa9'; g.beginPath(); g.moveTo(xa, yd - f); g.lineTo(xb, yc - f); g.lineTo(xb, yc + 2); g.lineTo(xa, yd + 2); g.fill(); g.restore(); };
  // the courses: level, laid from the foot up and cut off by the ground; the top one runs up under the coping, and a
  // course the coping leaves no room for is left out. Each is drawn after the one above, so it lies over it
  const H = 30, yB = 1112, N = 5, bot = (k, x) => Math.min(yB - k * H, gb(x)) - 1.5, top = (k, x) => { const t = yB - (k + 1) * H; return (t - cb(x) - 1 < 10 ? cb(x) + 1 : t) + 1.5; };
  for (let r = N - 1; r >= 0; r--) { let x = x0 + [0, 34, 14, 48, 26][r], wi = r * 4;
    const lay = (xa, xb, tone) => slab(xa, xb, top(r, xa), top(r, xb), bot(r, xb), bot(r, xa), tone);
    if (x - 3 - x0 > 8) lay(x0, x - 3, '#ddd0c8');
    while (x < x1 - 4) { let w = WALL_W[wi++ % WALL_W.length]; if (x1 - (x + w) < 34) w = x1 - x; lay(x, Math.min(x1, x + w - 3), (wi + r) % 3 ? '#ddd0c8' : '#d7c7c0'); x += w; }
  }
  // the coping: upright stones along the top, their tops the wall's top (where the birds walk)
  for (let x = x0, i = 0; x < x1 - 4; i++) { let w = COPE_W[i % COPE_W.length]; if (x1 - (x + w) < 10) w = x1 - x; const xb = Math.min(x1, x + w - 2.5); slab(x, xb, topAt(x), topAt(xb), cb(xb) - 1, cb(x) - 1, i % 4 === 2 ? '#d7c7c0' : '#ddd0c8'); x += w; }
  const M = new Path2D(); for (const mx of [3350, 3446, 3528]) { const y = topAt(mx) + 0.5; M.moveTo(mx + 7, y); M.ellipse(mx, y, 7, 3, 0, PI, TAU); M.closePath(); } pfill(g, M, PAL.moss, 0.3);
  // ivy: one stem, a filled ribbon tapering as it hangs, leaves on short stalks to either side in turn
  for (const [vx, pts] of IVY) { const y0 = topAt(vx) - 1, P = pts.map(([dx, dy]) => [vx + dx, y0 + dy]), n = P.length;
    const [sp, sw] = subdivPoly(P, P.map((_, i) => lerp(3.6, 1.5, i / (n - 1))), 4), V = new Path2D(); ribbon(V, sp, sw, true);
    const La = new Path2D(), Lb = new Path2D();
    P.forEach(([x, y], i) => { if (!i) return; const side = i % 2 ? 1 : -1, a = side > 0 ? 0.5 : PI - 0.5, sx = x + Math.cos(a) * 5, sy = y + Math.sin(a) * 5;
      ribbon(V, [[x, y], [sx, sy]], [1.6, 1.2], false); leafShape(i % 3 ? La : Lb, sx, sy, 12, 6.2, a + side * 0.35); });
    pfill(g, V, '#5fa58a', 0.35); pfill(g, La, '#4e9a86', 0.35); pfill(g, Lb, '#86c6a4', 0.35); }
}
