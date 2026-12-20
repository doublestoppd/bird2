// ---------- world: terrain, surfaces, static scenery ----------
const W = {
  w: 6200, h: 1500, waterY: 1124, pond: { x0: 1680, x1: 2380 }, cy0: 900,
  dayT: 0.29, day: 0, wind: 0.25, gust: 0, rain: 0, rainTarget: 0, rainTimer: 90, night: 0, light: 1, t: 0,
};
const DAYLEN = 26 * 60; // seconds per daylight-weighted cycle

// ground height: a hand-drawn profile (authored knots, smoothed), with the pond basin carved in
const GROUND_KNOTS = [[0, 922], [50, 935], [100, 963], [150, 998], [200, 1034], [250, 1066], [300, 1089], [350, 1102], [400, 1107], [500, 1108],
  [600, 1107], [700, 1103], [800, 1101], [900, 1104], [1000, 1110], [1100, 1111.5], [1200, 1108], [1300, 1104], [1400, 1103], [1500, 1101],
  [1600, 1096], [1700, 1093], [1800, 1093], [1900, 1094], [2000, 1095], [2100, 1095], [2200, 1094], [2300, 1094], [2400, 1097], [2500, 1097],
  [2600, 1096], [2700, 1092], [2800, 1091], [2900, 1093], [3000, 1094], [3100, 1093], [3200, 1092.5], [3300, 1097.5], [3400, 1106], [3450, 1109.5],
  [3500, 1104.5], [3550, 1087], [3600, 1057], [3650, 1020], [3700, 983.5], [3750, 956], [3800, 946],
  // the east: over the oak's knoll and down into the long meadow (anthill, birdbath, feeder, sunflowers, a dusty patch, the
  // fence), rising again to the far wood
  [3850, 942], [3900, 946], [3950, 960], [4000, 985], [4050, 1015], [4100, 1045], [4150, 1068], [4200, 1083], [4300, 1094], [4400, 1098],
  [4500, 1100], [4600, 1101], [4700, 1100], [4800, 1098], [4900, 1097], [5000, 1098], [5100, 1101], [5200, 1103], [5300, 1104], [5400, 1103],
  [5500, 1100], [5600, 1097], [5700, 1095], [5800, 1094], [5900, 1090], [5950, 1080], [6000, 1062], [6050, 1036], [6100, 1008], [6150, 985], [6200, 972]];
function groundRaw(x) {
  let y = knotY(GROUND_KNOTS, x);
  const p = W.pond;
  const u = clamp((x - p.x0) / (p.x1 - p.x0));
  const bowl = W.waterY - 16 + (86 + 16) * Math.pow(Math.sin(PI * u), 0.65);
  const carve = smoothstep(p.x0 - 90, p.x0 + 10, x) * smoothstep(p.x1 + 90, p.x1 - 10, x);
  y = lerp(y, Math.max(y, bowl), carve);
  return y;
}
const GSTEP = 2, GN = Math.ceil(W.w / GSTEP) + 2, GTAB = new Float32Array(GN);
for (let i = 0; i < GN; i++) GTAB[i] = groundRaw(i * GSTEP);
function groundAt(x) { const u = clamp(x, 0, W.w) / GSTEP, i = Math.floor(u), f = u - i; return lerp(GTAB[i], GTAB[Math.min(GN - 1, i + 1)], f); }
function groundSlope(x) { return (groundAt(x + 3) - groundAt(x - 3)) / 6; }
function isWater(x) { return groundAt(x) > W.waterY + 0.5; }
function waterDepth(x) { return Math.max(0, groundAt(x) - W.waterY); }
// water extents
W.wx0 = W.pond.x0; W.wx1 = W.pond.x1;
for (let x = W.pond.x0 - 100; x < W.pond.x1; x += 1) if (isWater(x)) { W.wx0 = x; break; }
for (let x = W.pond.x1 + 100; x > W.pond.x0; x -= 1) if (isWater(x)) { W.wx1 = x; break; }
function groundMat(x) { if (isWater(x)) return 'water'; if (x > 2380 && x < 2480) return 'stone'; if (x > 5446 && x < 5536) return 'soil'; return 'grass'; }

// ---------- surfaces (one-way tops the bird and objects can stand on) ----------
class Surface {
  constructor(id, pts, mat, kind = 'top', r = 6) { this.id = id; this.pts = pts.slice().sort((a, b) => a[0] - b[0]); this.mat = mat; this.kind = kind; this.r = r; this.x0 = this.pts[0][0]; this.x1 = this.pts[this.pts.length - 1][0]; }
  top(x) {
    const p = this.pts; if (x < this.x0 || x > this.x1) return null;
    for (let i = 0; i < p.length - 1; i++) if (x <= p[i + 1][0]) { const t = (x - p[i][0]) / ((p[i + 1][0] - p[i][0]) || 1); return lerp(p[i][1], p[i + 1][1], t); }
    return p[p.length - 1][1];
  }
  slope(x) { const a = this.top(clamp(x - 2, this.x0, this.x1)), b = this.top(clamp(x + 2, this.x0, this.x1)); return (b - a) / 4; }
  thick(x) { if (!this.w) return this.r; const p = this.pts; for (let i = 0; i < p.length - 1; i++) if (x <= p[i + 1][0]) return lerp(this.w[i], this.w[i + 1], (x - p[i][0]) / ((p[i + 1][0] - p[i][0]) || 1)) / 2; return this.r; }
}
const GROUND = { id: 'ground', kind: 'ground', mat: 'grass', top: x => groundAt(x), slope: x => groundSlope(x), x0: 0, x1: W.w, r: 999, thick: () => 999 };
const SURF = [];
const SURFMAP = {};
function addSurf(s) { SURF.push(s); SURFMAP[s.id] = s; return s; }

// --- the walnut tree ---
const TREE = { x: 640, limbs: [], twigs: [], perches: [] };
(function buildTree() {
  const gy = groundAt(640);
  const L = (pts, perch = true) => { const l = { pts: pts.map(p => [p[0], p[1]]), w: pts.map(p => p[2]), perch }; TREE.limbs.push(l); return l; };
  L([[636, gy + 8, 82], [640, 1040, 64], [647, 960, 56], [654, 880, 50], [660, 800, 46], [664, 730, 42], [668, 660, 38], [671, 600, 30], [674, 540, 23], [678, 490, 17]], false);
  L([[660, 772, 28], [600, 744, 22], [520, 722, 17], [440, 712, 13], [362, 716, 10], [300, 728, 6]]);
  L([[664, 752, 28], [744, 728, 21], [834, 714, 17], [924, 712, 13], [1010, 720, 9], [1076, 736, 6]]);
  L([[664, 700, 30], [614, 640, 22], [548, 594, 17], [474, 570, 13], [396, 562, 9], [334, 572, 6]]);
  L([[668, 690, 30], [724, 626, 24], [802, 588, 18], [884, 566, 13], [962, 560, 9], [1030, 570, 6]]);
  L([[668, 670, 34], [672, 590, 27], [678, 500, 20], [690, 420, 14], [700, 350, 9], [706, 300, 5]], false);
  L([[676, 530, 16], [610, 488, 12], [540, 468, 9], [480, 466, 6]]);
  L([[684, 470, 14], [756, 440, 10], [826, 430, 7], [880, 436, 5]]);
  // twigs: hand-placed sprigs off the limbs [polyline, base width]
  for (const [pts, w0] of [
    [[[600, 744], [584.6, 734.8], [571, 723.1], [559.7, 709.1], [550.6, 693.7]], 7],
    [[[520, 722], [503.1, 709.3], [487.4, 695.1], [471.3, 681.5], [452.5, 671.8]], 7],
    [[[440, 712], [432, 700.8], [421.8, 691.6], [410.7, 683.5], [398.6, 676.9]], 5.9],
    [[[362, 716], [359.3, 705.6], [356.8, 695.1], [354.1, 684.7], [352, 674.1]], 4.5],
    [[[744, 728], [735.5, 713.9], [726.6, 700], [718.6, 685.7], [711.2, 670.9]], 7],
    [[[834, 714], [823, 709.1], [813.2, 701.9], [802.3, 696.7], [792.7, 689.4]], 7],
    [[[924, 712], [931.2, 702.1], [939.1, 692.7], [948.5, 684.8], [957.6, 676.6]], 5.9],
    [[[1010, 720], [1020.2, 713.8], [1030.1, 707.1], [1039.5, 699.6], [1048.7, 692]], 4.1],
    [[[614, 640], [629, 627.4], [644.1, 614.8], [658.3, 601.3], [672.3, 587.5]], 7],
    [[[548, 594], [555.2, 583.4], [560.2, 571.7], [562.4, 559.2], [564, 546.5]], 7],
    [[[474, 570], [467.5, 560.9], [459.2, 553.5], [450.7, 546.3], [443.4, 537.8]], 5.9],
    [[[724, 626], [735.1, 620.9], [747.2, 618.6], [759, 615.1], [769.5, 608.9]], 7],
    [[[884, 566], [880.6, 552.8], [877.1, 539.7], [870.9, 527.6], [865.7, 515]], 5.9],
    [[[962, 560], [955.9, 551.2], [951.2, 541.5], [948.1, 531.3], [943.2, 521.7]], 4.1],
    [[[672, 590], [686.1, 584.3], [700.2, 578.8], [713.5, 571.5], [724.7, 561.1]], 7],
    [[[678, 500], [666.5, 491.2], [656.2, 480.9], [644, 473.1], [630.8, 467.2]], 7],
    [[[700, 350], [708.6, 338.2], [715.5, 325.2], [721.6, 312], [729.6, 299.7]], 4.1],
    [[[610, 488], [628.5, 477.9], [645.9, 465.9], [664, 455.1], [684, 448.5]], 5.4],
    [[[756, 440], [763.1, 435.2], [770.2, 430.3], [777.6, 425.9], [784.8, 421]], 4.5]]) TREE.twigs.push({ pts, w0, w1: 1.2 });
  // perch surfaces
  let k = 0;
  for (const l of TREE.limbs) {
    if (!l.perch) continue;
    const pts = [], ws = [];
    for (let i = 1; i < l.pts.length; i++) {
      const [x, y] = l.pts[i], w = l.w[i];
      if (w > 24) continue;
      pts.push([x, y - w / 2 + 1]); ws.push(w);
    }
    if (pts.length >= 2) {
      const order = pts.map((p, i) => i).sort((a, b) => pts[a][0] - pts[b][0]);
      const s = new Surface('branch' + (k++), order.map(i => pts[i]), 'wood', 'branch', 6); s.w = order.map(i => ws[i]);
      TREE.perches.push(s); addSurf(s);
    }
  }
})();

// --- other perchable scenery ---
const SCN = {};
SCN.stump = { x: 990, w: 76, top: 1040 };
SCN.bush = { x: 1255, y: groundAt(1255), rx: 105, ry: 92 };
SCN.anvil = { x: 1478, top: 1046 };
SCN.step = { x: 1985, top: 1113 };
SCN.fall = { x: 2425, top: 1038 };
SCN.jar = { x: 2540, w: 40, h: 118 };
SCN.tin = { x: 1590, w: 36, h: 24 };
SCN.log = { x0: 2760, x1: 3150, r: 36 };
SCN.post = { x: 3205, top: 958 };
SCN.wall = { x0: 3290, x1: 3580 };
SCN.jar.y = groundAt(SCN.jar.x); SCN.tin.y = groundAt(SCN.tin.x);
addSurf(new Surface('stump', [[956, 1044], [975, 1040], [1005, 1040], [1025, 1043]], 'wood'));
addSurf(new Surface('anvil', [[1424, 1058], [1440, 1049], [1478, 1045], [1515, 1047], [1532, 1056]], 'stone'));
addSurf(new Surface('step', [[1966, 1118], [1978, 1113], [1994, 1112], [2005, 1117]], 'stone'));
addSurf(new Surface('fall', [[2396, 1052], [2410, 1042], [2432, 1036], [2458, 1037], [2476, 1046]], 'stone'));
{ const l = SCN.log; const y0 = groundAt(l.x0) - 2 * l.r + 6, y1 = groundAt(l.x1) - 2 * l.r + 8; const pts = []; for (let i = 0; i <= 8; i++) { const x = lerp(l.x0 + 14, l.x1 - 6, i / 8); pts.push([x, lerp(y0, y1, i / 8) + Math.sin(i * 1.7) * 1.5]); } l.y0 = y0; l.y1 = y1; addSurf(new Surface('log', pts, 'wood')); }
addSurf(new Surface('post', [[3193, 960], [3205, 957], [3217, 960]], 'wood'));
{ const pts = [[3296, 953], [3316, 954.8], [3336, 947.5], [3356, 948.3], [3376, 948.6], [3396, 952.1], [3416, 953], [3436, 955.9], [3456, 948.6], [3476, 947.8], [3496, 953.5], [3516, 963], [3536, 972.1], [3556, 983.1], [3576, 984.1]]; addSurf(new Surface('wall', pts, 'stone')); SCN.wall.pts = pts; }
function logTop(x) { return SURFMAP.log.top(x); }

// --- stepping stones across the pond (the squirrel's way over; birds drink from them) ---
const STONES = [[1765, 1107, 21], [1872, 1106, 20], [2094, 1107, 21], [2196, 1106, 20], [2292, 1107, 21]]; // [x, top, half width]
STONES.forEach(([x, t, w], i) => addSurf(new Surface('st' + i, [[x - w + 3, t + 2.5], [x - w * 0.4, t], [x + w * 0.4, t], [x + w - 3, t + 2.5]], 'stone')));

// --- the east ---
// the oak on the knoll: a broad spreading crown, four perching limbs, acorns in autumn colours
const OAK = { x: 3832, limbs: [], perches: [] };
(function buildOak() {
  const gy = groundAt(OAK.x); OAK.gy = gy;
  const L = (pts, perch = true) => { const l = { pts: pts.map(p => [p[0], p[1]]), w: pts.map(p => p[2]), perch }; OAK.limbs.push(l); return l; };
  L([[3826, gy + 8, 66], [3830, gy - 40, 54], [3834, gy - 100, 46], [3838, gy - 160, 38], [3842, gy - 215, 30], [3846, gy - 270, 20]], false);
  L([[3834, gy - 112, 26], [3788, gy - 134, 19], [3738, gy - 146, 14], [3688, gy - 146, 10], [3648, gy - 138, 6]]);
  L([[3838, gy - 132, 26], [3890, gy - 150, 19], [3944, gy - 158, 14], [3994, gy - 156, 10], [4032, gy - 148, 6]]);
  L([[3842, gy - 196, 22], [3800, gy - 232, 16], [3754, gy - 252, 12], [3712, gy - 258, 7]]);
  L([[3844, gy - 212, 22], [3886, gy - 246, 16], [3930, gy - 264, 11], [3972, gy - 268, 6]]);
  let k = 0;
  for (const l of OAK.limbs) { if (!l.perch) continue; const pts = [], ws = [];
    for (let i = 1; i < l.pts.length; i++) { const [x, y] = l.pts[i], w = l.w[i]; if (w > 24) continue; pts.push([x, y - w / 2 + 1]); ws.push(w); }
    const order = pts.map((p, i) => i).sort((a, b) => pts[a][0] - pts[b][0]);
    const s = new Surface('oak' + (k++), order.map(i => pts[i]), 'wood', 'branch', 6); s.w = order.map(i => ws[i]); OAK.perches.push(s); addSurf(s); }
  OAK.crown = [[3660, gy - 168, 40, 1], [3720, gy - 210, 55, 1], [3800, gy - 252, 62, 2], [3882, gy - 262, 64, 2], [3962, gy - 214, 56, 2], [4022, gy - 172, 40, 1], [3760, gy - 302, 52, 2],
    [3852, gy - 334, 58, 3], [3932, gy - 302, 50, 3], [3702, gy - 258, 40, 1], [3992, gy - 256, 40, 2], [3812, gy - 190, 46, 1], [3902, gy - 186, 44, 1]];
})();
SCN.ants = { x: 4382, r: 35 };                                            // an anthill: anting
SCN.bath = { x: 4622, rim: 996, rx: 58 };                                 // a stone birdbath, sized for a jay: drinking and bathing
SCN.feeder = { x: 4902, tray: 967, roof: 905 };                           // a seed feeder on a post
SCN.sunflowers = [[5128, 126, 0.05], [5162, 152, -0.06], [5200, 136, 0.08], [5236, 160, -0.04], [5274, 118, 0.06], [5312, 144, -0.07]]; // [x, height, lean]
SCN.dust = { x0: 5446, x1: 5536 };                                        // a dry, bare patch: dust baths
SCN.fence = { x0: 5626, x1: 5904, posts: [5632, 5712, 5792, 5872, 5898], top: 1030 };
addSurf(new Surface('bath', [[SCN.bath.x - 58, SCN.bath.rim + 2], [SCN.bath.x - 44, SCN.bath.rim - 0.5], [SCN.bath.x + 44, SCN.bath.rim - 0.5], [SCN.bath.x + 58, SCN.bath.rim + 2]], 'stone'));
addSurf(new Surface('feeder', [[SCN.feeder.x - 38, SCN.feeder.tray], [SCN.feeder.x + 38, SCN.feeder.tray]], 'wood', 'branch', 3));
addSurf(new Surface('roof', [[SCN.feeder.x - 45, SCN.feeder.roof + 14], [SCN.feeder.x, SCN.feeder.roof - 8], [SCN.feeder.x + 45, SCN.feeder.roof + 14]], 'wood', 'branch', 3));
addSurf(new Surface('fence', [[SCN.fence.x0, SCN.fence.top + 1], [lerp(SCN.fence.x0, SCN.fence.x1, 0.5), SCN.fence.top], [SCN.fence.x1, SCN.fence.top + 1]], 'wood', 'branch', 3));

// find the support directly below (x,y): one-way platforms + ground
function supportBelow(x, y, skip) {
  let best = GROUND, by = groundAt(x);
  for (const s of SURF) {
    if (s === skip || x < s.x0 || x > s.x1) continue; const t = s.top(x); if (t === null) continue;
    if (t >= y - 3 && t < by) { by = t; best = s; }
  }
  return { s: best, y: by };
}

// ---------- day cycle, light & weather ----------
const SKYK = [ // dayT, top, bottom, grade, sun glow
  [0.00, '#03060f', '#0d1a30', '#4a5a8c', 0],
  [0.19, '#0a1330', '#2b3356', '#6a6f9e', 0],
  [0.235, '#355086', '#d99a7e', '#d6a88e', 0.7],
  [0.27, '#5b8fd0', '#f0cfa8', '#fbe1c4', 0.8],
  [0.34, '#5f9bd8', '#d4e6ee', '#fff4e6', 0.4],
  [0.5, '#4f91da', '#c5e2f2', '#fffaf2', 0.25],
  [0.66, '#5489cc', '#e5dcc2', '#fff0dc', 0.4],
  [0.745, '#3c5592', '#f2a467', '#ffc79a', 0.9],
  [0.79, '#232c5c', '#91607a', '#a88aa6', 0.5],
  [0.84, '#070c1f', '#18243f', '#4e5d90', 0],
  [1.00, '#03060f', '#0d1a30', '#4a5a8c', 0],
];
function skyAt(t) {
  for (let i = 0; i < SKYK.length - 1; i++) {
    const a = SKYK[i], b = SKYK[i + 1];
    if (t >= a[0] && t <= b[0]) { const u = ease((t - a[0]) / (b[0] - a[0])); return { top: mixRgb(hexToRgb(a[1]), hexToRgb(b[1]), u), bot: mixRgb(hexToRgb(a[2]), hexToRgb(b[2]), u), grade: mixRgb(hexToRgb(a[3]), hexToRgb(b[3]), u), glow: lerp(a[4], b[4], u) }; }
  }
  return skyAt(0);
}
function sunPos(t) { // returns {x,y} in [0,1] screen-ish sky space and elevation
  const u = (t - 0.235) / (0.79 - 0.235);
  return { u, x: lerp(0.95, 0.05, u), el: Math.sin(clamp(u) * PI), up: u > 0 && u < 1 };
}
// the time of day on the player's own clock, as a fraction of the day (6 am 0.25, noon 0.5, 6 pm 0.75)
function localDayT() { const d = new Date(); return SEASON.warp((d.getHours() * 3600 + d.getMinutes() * 60 + d.getSeconds() + d.getMilliseconds() / 1000) / 86400, d); } /* (warped so the real sunrise and sunset fall on the meadow's dawn and dusk: 04b) */
function updateWorld(dt) {
  W.t += dt;
  if (W.t % 60 < dt) SEASON.update(); /* the calendar moves on (a session left open for days turns with it) */
  if (W.realTime) { const T = localDayT(); if (T < W.dayT - 0.5) W.day++; W.dayT = T; } /* the player's own clock: their night is the meadow's night */
  else { const night = W.dayT < 0.2 || W.dayT > 0.83;
  W.dayT += dt / DAYLEN * (night ? 3.2 : 1);
  if (W.dayT >= 1) { W.dayT -= 1; W.day++; } }
  const s = sunPos(W.dayT);
  W.night = 1 - smoothstep(0.2, 0.27, W.dayT) * smoothstep(0.83, 0.76, W.dayT);
  W.sunUp = s.up; W.sunEl = s.el; W.sunX = s.x;
  W.light = clamp(1 - W.night * 0.85 - W.rain * 0.25);
  // weather. In winter the wet spells fall as snow (W.snow: the share of it that is snow, from the season; 07d draws it),
  // and come more often and linger longer than summer's showers; now and then only a light flurry
  const wi = SEASON.at('winter'); W.snow = smoothstep(0.25, 0.75, wi);
  W.rainTimer -= dt;
  if (W.rainTimer < 0) {
    if (W.rainTarget > 0) { W.rainTarget = 0; W.rainTimer = rnd(240, 600) * (1 - 0.4 * wi); }
    else if (chance(0.45 + 0.25 * wi)) { W.rainTarget = chance(0.4 * wi) ? rnd(0.2, 0.34) : rnd(0.35, 1) * (1 - 0.15 * wi); W.rainTimer = rnd(50, 140) * (1 + 0.7 * wi); } /* (a flurry stays under the 0.35 that sends the birds to shelter) */
    else W.rainTimer = rnd(120, 300) * (1 - 0.3 * wi);
  }
  if (SEARCH.has('rain') || SEARCH.has('snow')) W.rainTarget = 1;
  if (SEARCH.has('dry')) { W.rainTarget = 0; W.rain = 0; } /* (for screenshots: clear weather) */
  W.rain = damp(W.rain, W.rainTarget, 0.12, dt);
  const baseWind = 0.18 + 0.22 * (0.5 + 0.5 * vnoise(W.t * 0.011)) + W.rain * 0.25;
  W.gust = Math.max(0, vnoise(W.t * 0.09 + 3) * 1.4 - 0.35) * (0.6 + W.rain);
  W.wind = baseWind + W.gust * 0.5;
}
function windAt(x, t = W.t) { return W.wind * (0.6 + 0.4 * vnoise(x * 0.004 - t * 0.5)) + W.gust * 0.5 * (0.5 + 0.5 * vnoise(x * 0.003 - t * 1.3 + 7)); }
