// ---------- the east: the oak's knoll and the long meadow beyond the wall ----------
// Past the old wall the land climbs a grassy knoll crowned by a broad oak, then runs down into a long meadow with things
// for the animals to use: an anthill, a stone birdbath, a seed feeder on a post, a row of tall sunflowers, a bare dusty
// patch and a split-rail fence, before rising into the far wood. Stepping stones cross the pond, so the squirrel can come.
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
NEART.push([4420, 's', 24, 1], [4560, 'g', 1], [4700, 's', 28, 0], [4860, 'g', 0.9], [5000, 's', 20, 2], [5140, 'g', 1.1], [5300, 's', 26, 1], [5460, 'g', 1], [5600, 's', 22, 0], [5760, 'g', 1.2]);
BG.ridge.b[2] = 3400; BG.forest.b[2] = 4300; BG.mid.b[2] = 5000; BG.near.b[2] = 6300;
// ground detail, ferns and wildflowers out east
FERNS.push([3700, 56], [3760, 44], [3950, 60], [4012, 48], [5936, 62], [5992, 50], [6060, 58]);
DETAILS.push([3880, 12, 'clov'], [3990, 8, 'peb'], [4120, 18, 'clov'], [4240, 10, 'seed'], [4470, 14, 'clov'], [4540, 6, 'peb'], [4760, 20, 'clov'], [4830, 9, 'seed'],
  [5020, 16, 'clov'], [5090, 7, 'peb'], [5380, 12, 'clov'], [5580, 18, 'seed'], [5680, 8, 'clov'], [5850, 14, 'peb'], [5960, 10, 'clov']);
BURIED.push([3900, 90, 3], [4200, 140, 4], [4560, 70, 3], [4880, 160, 5], [5150, 100, 3.5], [5480, 60, 3], [5760, 150, 4.5], [6000, 90, 3]);
PATCHES.push([4000, 60, 90, 14, 1], [4500, 120, 130, 24, 0], [5000, 40, 90, 12, 1], [5600, 140, 140, 26, 0]);
// the old right-hand wood moves to the new far end; the knoll it stood on is open grass now, under the oak
EDGES[1] = EDGES[1].map(([x, y, r, t]) => [x + 2420, y + 6, r, t]);
drawEdges = function (g, r) { if (r.x0 < 480) leafMass(g, EDGES[0], EDGE_C, { n: 11, leaf: 11 }); if (r.x1 > 5800) leafMass(g, EDGES[1], EDGE_C, { n: 11, leaf: 11 }); };
MAIN.b[2] = W.w; MAIN.boxes[1][2] = W.w; MAIN.boxes[2] = [3560, 560, 4110, 1500]; MAIN.boxes.push([5790, 560, W.w, 1500]);

// ---- the oak ----
const OAK_C = { dk: '#2b3c1d', mid: '#405a28', lit: '#5e7b32', sun: '#88993f', hi: '#aaad55' };
const SB_OAK_C = { dk: '#d2825d', mid: '#e9a271', lit: '#f6c98f', sun: '#fbdcaa', hi: '#fde9c6' }; // the storybook's oak is in autumn peach
const OAK_C0 = Object.assign({}, OAK_C);
{ const S0 = storyArt; storyArt = on => { S0(on); Object.assign(OAK_C, on ? SB_OAK_C : OAK_C0); }; }
function drawOak(g) {
  leafMass(g, OAK.crown, OAK_C, { n: 10, leaf: 9 });
  OAK.limbs.forEach((l, i) => barkFill(g, l.pts, l.w, i + 5, i ? 1 : 0.3));
  // a few clumps in front of the limbs, so the crown wraps round them rather than sitting behind
  const gy = OAK.gy; leafMass(g, [[3772, gy - 198, 28, 2], [3906, gy - 210, 30, 2], [3840, gy - 286, 32, 3], [3690, gy - 156, 22, 1], [3996, gy - 164, 22, 2]], OAK_C, { n: 9, leaf: 8 });
  for (const [pts, ws] of [[[[3818, OAK.gy + 4], [3790, OAK.gy + 12], [3764, OAK.gy + 16]], [24, 12, 4]], [[[3840, OAK.gy + 4], [3872, OAK.gy + 12], [3900, OAK.gy + 18]], [24, 12, 4]]]) barkFill(g, pts, ws, 2, 0.5);
}
// ---- the anthill and the dusty patch ----
function drawAnthill(g) {
  const { x, r } = SCN.ants, gy = groundAt(x) + 2, P = new Path2D();
  P.moveTo(x - r, gy + 2); P.bezierCurveTo(x - r * 0.6, gy - 6, x - r * 0.35, gy - 15, x, gy - 16); P.bezierCurveTo(x + r * 0.35, gy - 15, x + r * 0.6, gy - 6, x + r, gy + 2); P.closePath();
  if (STORY.on) { pfill(g, P, '#d8a37e', 0.6); g.save(); g.clip(P); g.fillStyle = '#e9bd94'; g.beginPath(); g.ellipse(x - 4, gy - 13, r * 0.55, 6, 0, 0, TAU); g.fill(); g.restore(); }
  else { const gr = g.createLinearGradient(0, gy - 16, 0, gy + 2); gr.addColorStop(0, '#8d6b45'); gr.addColorStop(1, '#5a4129'); g.fillStyle = gr; g.fill(P);
    g.save(); g.clip(P); g.strokeStyle = 'rgba(40,26,14,0.45)'; g.lineWidth = 0.7; for (let i = 0; i < 26; i++) { const a = x - r + (i * 7.3) % (r * 2), b = gy - 2 - ((i * 5.1) % 13); g.beginPath(); g.moveTo(a, b); g.lineTo(a + 3 * Math.cos(i), b + 2 * Math.sin(i)); g.stroke(); } g.restore(); }
  g.fillStyle = STORY.on ? '#8a5a62' : '#23170d'; g.beginPath(); g.ellipse(x + 2, gy - 15, 3, 1.4, 0, 0, TAU); g.fill();
}
function drawDust(g) {
  const { x0, x1 } = SCN.dust, P = new Path2D(); P.moveTo(x0, groundAt(x0) + 1);
  for (let x = x0; x <= x1; x += 4) P.lineTo(x, groundAt(x) - 0.5 - Math.sin((x - x0) / (x1 - x0) * PI) * 1.2);
  for (let x = x1; x >= x0; x -= 4) P.lineTo(x, groundAt(x) + 5 + Math.sin((x - x0) / (x1 - x0) * PI) * 2);
  P.closePath(); if (STORY.on) pfill(g, P, '#f1d6aa', 0.4); else { g.fillStyle = '#b39a70'; g.fill(P); }
  g.fillStyle = STORY.on ? '#dcb98c' : 'rgba(110,90,60,0.6)'; for (let i = 0; i < 9; i++) { const x = x0 + 8 + i * 9.7, y = groundAt(x) + 1.5 + (i % 3); g.beginPath(); g.arc(x, y, 0.9 + (i % 2) * 0.5, 0, TAU); g.fill(); }
}
{ const D0 = MAIN.drawFn; MAIN.drawFn = function (g, r) { D0.call(this, g, r);
  if (r.x1 > 3560 && r.x0 < 4110) drawOak(g);
  if (r.x1 > SCN.ants.x - 40 && r.x0 < SCN.ants.x + 40) drawAnthill(g);
  if (r.x1 > SCN.dust.x0 - 10 && r.x0 < SCN.dust.x1 + 10) drawDust(g);
}; }

// ---- stepping stones, the birdbath, the feeder, the fence (props) ----
function drawStones(g) {
  for (const [x, t, w] of STONES) stone(g, [[x - w - 2, 1162], [x - w, t + 6], [x - w * 0.6, t + 1], [x, t - 0.5], [x + w * 0.6, t + 1], [x + w, t + 6], [x + w + 2, 1162]],
    { litFace: [[x - w * 0.6, t + 1], [x, t - 0.5], [x + w * 0.6, t + 1], [x + w * 0.2, t + 4], [x - w * 0.4, t + 4]], moss: [[x - w * 0.3, t + 1, 5, 1.6]] });
}
function drawBath(g) {
  const { x, rim } = SCN.bath, gy = groundAt(x) + 2;
  // pedestal: a stone column, flared at the foot and under the bowl
  stone(g, [[x - 20, gy], [x - 14, gy - 8], [x - 9, gy - 20], [x - 8, rim + 30], [x - 13, rim + 14], [x + 13, rim + 14], [x + 8, rim + 30], [x + 9, gy - 20], [x + 14, gy - 8], [x + 20, gy]], { t: 0.5, litFace: [[x + 2, rim + 16], [x + 10, rim + 16], [x + 7, rim + 30], [x + 7, gy - 20], [x + 2, gy - 20]] });
  // the bowl: a shallow dish, its rim the surface the birds stand on
  stone(g, [[x - 36, rim + 1], [x - 30, rim - 1], [x + 30, rim - 1], [x + 36, rim + 1], [x + 26, rim + 12], [x + 14, rim + 16], [x - 14, rim + 16], [x - 26, rim + 12]], { t: 0.6, litFace: [[x - 30, rim - 1], [x + 30, rim - 1], [x + 24, rim + 4], [x - 24, rim + 4]] });
}
function drawFeederPost(g) {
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
function drawFence(g) {
  const F = SCN.fence, C = STORY.on ? ['#d2a58c', '#ecc4a8', '#b98572'] : ['#7d6a55', '#a08a6e', '#5b4b3b'];
  const plank = (P, col) => { if (STORY.on) pfill(g, P, col, 0.6); else { g.fillStyle = col; g.fill(P); } };
  for (const px of F.posts) { const gy = groundAt(px) + 3, P = new Path2D(); P.moveTo(px - 5, gy); P.lineTo(px - 5, F.top - 3); P.lineTo(px, F.top - 8); P.lineTo(px + 5, F.top - 3); P.lineTo(px + 5, gy); P.closePath(); plank(P, C[2]);
    g.fillStyle = C[1]; g.fillRect(px + 1, F.top - 3, 3, gy - F.top); }
  for (const [y, h] of [[F.top, 7], [F.top + 30, 6]]) { const P = new Path2D(); P.rect(F.x0 - 6, y, F.x1 - F.x0 + 12, h); plank(P, C[0]); g.fillStyle = C[1]; g.fillRect(F.x0 - 6, y, F.x1 - F.x0 + 12, 2); }
}
{ const D0 = PROPS.drawFn; PROPS.drawFn = function (g, r) { D0.call(this, g, r);
  if (r.x1 > 1740 && r.x0 < 2320) drawStones(g);
  if (r.x1 > SCN.bath.x - 50 && r.x0 < SCN.bath.x + 50) drawBath(g);
  if (r.x1 > SCN.feeder.x - 45 && r.x0 < SCN.feeder.x + 45) drawFeederPost(g);
  if (r.x1 > SCN.fence.x0 - 20 && r.x0 < SCN.fence.x1 + 20) drawFence(g);
}; }
PROPS.b[2] = W.w; PROPS.boxes.push([4580, 1020, 4670, 1110], [4860, 940, 4945, 1110], [5610, 1010, 5920, 1110]);
PROP_FEET.push([4600, 4644], [4895, 4909], ...SCN.fence.posts.map(x => [x - 6, x + 6]));

// ---- the dry-stone wall, in the storybook: fewer, bigger stones (rows of the authored widths taken two by two), ivy as leaves ----
function sbWall(g) {
  const W0 = SCN.wall, topAt = x => SURFMAP.wall.top(clamp(x, W0.x0 + 6, W0.x1 - 4));
  for (let ri = 0; ri < WALL_ROWS.length; ri += 2) {
    const row = WALL_ROWS[ri], ws = []; for (let i = 0; i < row.length; i += 2) ws.push(row[i] + (row[i + 1] || 0) + 2);
    let x = W0.x0 + ((ri / 2) % 2) * 22;
    ws.forEach((w, i) => { if (x >= W0.x1) return; const xm = Math.min(W0.x1, x + w), yt = topAt((x + xm) / 2) + ri * 19, gy = groundAt((x + xm) / 2);
      if (yt > gy - 4) { x = xm + 3; return; } const h = Math.min(37, gy + 2 - yt);
      stone(g, [[x + 2, yt + 3], [x + w * 0.3, yt + 0.5], [xm - w * 0.3, yt + 1], [xm - 1, yt + 3], [xm, yt + h - 2], [xm - 3, yt + h], [x + 3, yt + h], [x, yt + h - 3]], { t: 0.7, moss: ri === 0 && i % 2 === 0 ? [[x + w * 0.45, yt + 2.5, 6, 2]] : null });
      x = xm + 3; });
  }
  for (const [x0, pts] of IVY) { const y0 = topAt(x0), L = new Path2D(), D = new Path2D();
    pts.forEach(([dx, dy], i) => { if (!i) return; leafShape(i % 2 ? L : D, x0 + dx, y0 + dy, 8, 4, i % 2 ? 0.5 + i * 0.3 : PI - 0.5 - i * 0.2); });
    pfill(g, D, '#4e9a86', 0.3); pfill(g, L, '#86c6a4', 0.3); }
}
{ const W0 = drawWall; drawWall = g => STORY.on ? sbWall(g) : W0(g); }
