// ---------- world: terrain, surfaces, static scenery ----------
const W = {
  w: 3800, h: 1500, waterY: 1124, pond: { x0: 1680, x1: 2380 }, cy0: 900,
  dayT: 0.29, day: 0, wind: 0.25, gust: 0, rain: 0, rainTarget: 0, rainTimer: 90, night: 0, light: 1, t: 0,
};
const DAYLEN = 26 * 60; // seconds per daylight-weighted cycle

// ground height (bed under water inside the pond)
function groundRaw(x) {
  let y = 1098 + 13 * Math.sin(x * 0.0019 + 0.5) + 7 * Math.sin(x * 0.0051 + 1.3) + 3 * Math.sin(x * 0.013 + 0.4);
  y -= 190 * Math.pow(smoothstep(420, 0, x), 1.4);
  y -= 170 * Math.pow(smoothstep(3420, 3800, x), 1.4);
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
function groundMat(x) { if (isWater(x)) return 'water'; if (x > 2380 && x < 2480) return 'stone'; return 'grass'; }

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
  const rng = mulberry32(77);
  for (const [li, l] of TREE.limbs.entries()) {
    for (let i = 1; i < l.pts.length - 1; i++) {
      if (li > 0 && rng() < 0.65) {
        const [x, y] = l.pts[i]; const dir = (rng() < 0.5 ? -1 : 1); const len = 30 + rng() * 60; const a = -PI / 2 + dir * (0.4 + rng() * 0.9);
        const pts = [[x, y]]; let px = x, py = y, ang = a;
        for (let k = 0; k < 4; k++) { ang += (rng() - 0.5) * 0.5; px += Math.cos(ang) * len / 4; py += Math.sin(ang) * len / 4; pts.push([px, py]); }
        TREE.twigs.push({ pts, w0: Math.min(l.w[i] * 0.45, 7), w1: 1.2 });
      }
    }
  }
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
{ const pts = []; const rng = mulberry32(9); for (let x = 3296; x <= 3576; x += 20) pts.push([x, 948 + Math.sin(x * 0.05) * 4 + rng() * 5 + (x > 3480 ? (x - 3480) * 0.35 : 0)]); addSurf(new Surface('wall', pts, 'stone')); SCN.wall.pts = pts; }
function logTop(x) { return SURFMAP.log.top(x); }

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
function updateWorld(dt) {
  W.t += dt;
  const night = W.dayT < 0.2 || W.dayT > 0.83;
  W.dayT += dt / DAYLEN * (night ? 3.2 : 1);
  if (W.dayT >= 1) { W.dayT -= 1; W.day++; }
  const s = sunPos(W.dayT);
  W.night = 1 - smoothstep(0.2, 0.27, W.dayT) * smoothstep(0.83, 0.76, W.dayT);
  W.sunUp = s.up; W.sunEl = s.el; W.sunX = s.x;
  W.light = clamp(1 - W.night * 0.85 - W.rain * 0.25);
  // weather
  W.rainTimer -= dt;
  if (W.rainTimer < 0) {
    if (W.rainTarget > 0) { W.rainTarget = 0; W.rainTimer = rnd(240, 600); }
    else if (chance(0.45)) { W.rainTarget = rnd(0.35, 1); W.rainTimer = rnd(50, 140); }
    else W.rainTimer = rnd(120, 300);
  }
  if (SEARCH.has('rain')) W.rainTarget = 1;
  W.rain = damp(W.rain, W.rainTarget, 0.12, dt);
  const baseWind = 0.18 + 0.22 * (0.5 + 0.5 * vnoise(W.t * 0.011)) + W.rain * 0.25;
  W.gust = Math.max(0, vnoise(W.t * 0.09 + 3) * 1.4 - 0.35) * (0.6 + W.rain);
  W.wind = baseWind + W.gust * 0.5;
}
function windAt(x, t = W.t) { return W.wind * (0.6 + 0.4 * vnoise(x * 0.004 - t * 0.5)) + W.gust * 0.5 * (0.5 + 0.5 * vnoise(x * 0.003 - t * 1.3 + 7)); }
