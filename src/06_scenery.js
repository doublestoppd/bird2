// ---------- static scenery: a hand-authored vector illustration ----------
// Nothing here is random. Outlines are authored point lists drawn as smooth curves; trees, shrubs and
// rocks are authored motifs placed from explicit lists; the small repeating detail (leaf marks, turf
// tufts, bark furrows, stone grain) comes from fixed, hand-made patterns. Light falls from the upper right.
const PAL = {
  grassLit: '#a6ad4f', grass: '#6d8a38', grassDk: '#3d5a28', soil: '#3b2e20', soilDk: '#16110b',
  bark: '#5a4a3d', barkLit: '#82705b', barkDk: '#2b221b', moss: '#6f8c33', mossLit: '#a4b350',
  stone: '#8c887c', stoneLit: '#c9c2ae', stoneDk: '#47443f',
  leafDk: '#22381e', leaf: '#3e5e2a', leafMid: '#5c7c33', leafLit: '#7f9842', leafSun: '#9fab55',
};
function leafShape(g, x, y, len, wid, a) {
  const c = Math.cos(a), s = Math.sin(a);
  const P = (u, v) => [x + u * c - v * s, y + u * s + v * c];
  const p0 = P(0, 0), p1 = P(len * 0.35, -wid), p2 = P(len * 0.75, -wid * 0.7), p3 = P(len, 0), p4 = P(len * 0.75, wid * 0.7), p5 = P(len * 0.35, wid);
  g.moveTo(p0[0], p0[1]); g.bezierCurveTo(p1[0], p1[1], p2[0], p2[1], p3[0], p3[1]); g.bezierCurveTo(p4[0], p4[1], p5[0], p5[1], p0[0], p0[1]);
}
function fillPts(g, pts, col, t = 0.85) { g.fillStyle = col; g.beginPath(); pathClosed(g, pts, t); g.fill(); }
function polyPts(g, pts) { g.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) g.lineTo(pts[i][0], pts[i][1]); g.closePath(); }
const mapPts = (pts, x, y, sx, sy = sx) => pts.map(p => [x + p[0] * sx, y + p[1] * sy]);

// ---- leaf masses ----
// a lobe is a scalloped "cloud" outline; the bump sizes follow this authored rhythm
const SCALLOP = [1, 0.9, 1.06, 0.93, 1.02, 0.87, 1.05, 0.95, 0.99, 0.9, 1.04, 0.94, 1.01];
function lobe(g, x, y, rx, ry, n, ph = 0) {
  const o = ph * 0.7, V = i => { const a = i / n * TAU + o; return [x + Math.cos(a) * rx * 0.9, y + Math.sin(a) * ry * 0.9]; };
  const p = V(0); g.moveTo(p[0], p[1]);
  for (let i = 0; i < n; i++) {
    const a = (i + 0.5) / n * TAU + o, k = SCALLOP[(i + ph) % SCALLOP.length] * 1.13, q = V(i + 1);
    g.quadraticCurveTo(x + Math.cos(a) * rx * k, y + Math.sin(a) * ry * k, q[0], q[1]);
  }
  g.closePath();
}
// leaf marks laid across each lobe's face (unit lobe coordinates, leaf angle)
const MARKS = [[-0.55, 0.35, 2.4], [-0.2, 0.55, 1.9], [0.25, 0.5, 1.2], [-0.65, -0.05, 3.0], [0.55, 0.15, 0.5], [-0.35, -0.45, -2.2],
  [0.1, -0.62, -1.4], [0.5, -0.4, -0.8], [0.0, 0.05, 0.9], [-0.15, 0.25, 2.8], [0.35, -0.1, -0.3], [0.7, -0.15, -0.1], [-0.4, 0.05, -2.8]];
// lobes: [x, y, r, tone] with tone 0 = in shade, 1 = half-lit, 2 = lit, 3 = in full sun.
// C: { dk, mid, lit, sun, hi }. o.leaf = leaf length for the leafy fringe and face marks (0 = flat masses)
function leafMass(g, L, C, o = {}) {
  const n = o.n || 9, sq = o.sq || 0.86, lf = o.leaf || 0;
  const nb = r => Math.max(n, Math.min(22, Math.round(r / 4.2))); // bigger masses get finer scallops
  g.fillStyle = C.dk; g.beginPath(); for (let i = 0; i < L.length; i++) { const l = L[i]; lobe(g, l[0], l[1], l[2], l[2] * sq, nb(l[2]), i); } g.fill();
  const tier = (t, dx, dy, k, col, dn) => {
    if (!col) return; g.fillStyle = col; g.beginPath();
    for (let i = 0; i < L.length; i++) { const [x, y, r, tone] = L[i]; if (tone < t) continue; lobe(g, x + r * dx, y - r * dy, r * k, r * k * sq, Math.max(5, nb(r * k) - dn), i + t * 3); }
    g.fill();
  };
  tier(1, 0.1, 0.13, 0.8, C.mid, 1);
  tier(2, 0.22, 0.3, 0.54, C.lit, 2);
  tier(3, 0.32, 0.42, 0.28, C.sun, 3);
  if (!lf) return;
  const P = [new Path2D(), new Path2D(), new Path2D(), new Path2D()]; // on shade, on half-light, on light, in sun
  for (let i = 0; i < L.length; i++) {
    const [x, y, r, tone] = L[i], nn = nb(r);
    // fringe: single leaves standing out along the rim (not on the underside)
    for (let b = 0; b < nn; b++) {
      const a = (b + 0.5) / nn * TAU + i * 0.7, s = Math.sin(a); if (s > 0.5) continue;
      const k = SCALLOP[(b + i) % SCALLOP.length], face = Math.cos(a + PI / 4);
      const p = tone >= 2 && face > 0.3 ? P[tone >= 3 && face > 0.75 ? 3 : 2] : P[tone >= 1 && face > -0.3 ? 1 : 0];
      const ex = x + Math.cos(a) * r * k * 0.97, ey = y + Math.sin(a) * r * sq * k * 0.97, len = lf * (0.75 + (k - 0.87) * 2);
      leafShape(p, ex - Math.cos(a) * len * 0.45, ey - Math.sin(a) * len * 0.45, len, len * 0.36, a + (b % 2 ? 0.7 : -0.6));
    }
    // marks across the face, toned by where they sit relative to the light
    if (r < lf * 1.6) continue;
    for (let m = 0; m < MARKS.length; m++) {
      let [u, v, a] = MARKS[m]; if (i % 2) { u = -u; a = PI - a; }
      const lv = u * 0.45 - v * 0.75 + (tone - 1) * 0.45; if (lv < -0.75) continue;
      const p = lv < -0.15 ? P[0] : lv < 0.35 ? P[1] : lv < 0.8 || tone < 3 ? P[2] : P[3];
      leafShape(p, x + u * r * 0.78, y + v * r * sq * 0.78, lf * 0.9, lf * 0.32, a);
    }
  }
  g.fillStyle = C.mid; g.fill(P[0]); g.fillStyle = C.lit; g.fill(P[1]); g.fillStyle = C.sun || C.lit; g.fill(P[2]); g.fillStyle = C.hi || C.sun || C.lit; g.fill(P[3]);
}
// legacy name, used by the swaying foreground sprays: a mass laid out from an authored template
function massFromTemplate(T, cx, cy, rx, ry) { return T.map(([u, v, k, t]) => [cx + u * rx, cy + v * ry, k * rx, t]); }

// ---- ferns: a frond with a fixed, gentle curl; leaflets taper toward the tip ----
function fern(g, x, y, len, ang, seed = 0, col = '#4d6e2f', col2 = '#7f9a3f') {
  const n = 14, curl = 0.075 + (seed % 3) * 0.012, pts = []; let a = ang, px = x, py = y;
  for (let i = 0; i <= n; i++) { pts.push([px, py, a]); a += curl * (ang > -PI / 2 ? 1 : -1); px += Math.cos(a) * len / n; py += Math.sin(a) * len / n; }
  g.strokeStyle = col; g.lineWidth = 1.6; g.beginPath(); g.moveTo(x, y); for (const p of pts) g.lineTo(p[0], p[1]); g.stroke();
  for (let i = 1; i < n; i++) {
    const [px2, py2, a2] = pts[i]; const l = len * 0.22 * Math.sin(PI * (1 - i / n) * 0.9 + 0.2);
    for (const sd of [-1, 1]) { g.fillStyle = (i + (sd > 0 ? 1 : 0)) % 3 ? col : col2; g.beginPath(); leafShape(g, px2, py2, l, l * 0.22, a2 + sd * 1.1); g.fill(); }
  }
}

// ---- stone ----
// grain: one authored 24x24 cell of light and dark mineral flecks, repeated across a stone's face
const GRAIN_CELL = [[2, 3, 0.5, 1], [7, 1, 0.35, 0], [11, 6, 0.6, 1], [16, 2, 0.4, 0], [21, 5, 0.5, 1], [4, 9, 0.3, 0], [9, 12, 0.55, 0], [14, 10, 0.35, 1],
  [19, 13, 0.45, 0], [23, 9, 0.3, 1], [1, 16, 0.5, 0], [6, 18, 0.4, 1], [12, 15, 0.3, 0], [17, 19, 0.6, 1], [22, 17, 0.35, 0], [3, 22, 0.45, 1],
  [8, 23, 0.3, 0], [13, 21, 0.5, 1], [18, 23, 0.4, 0], [20, 1, 0.3, 1], [10, 19, 0.25, 1], [15, 6, 0.3, 0], [5, 14, 0.35, 1], [23, 21, 0.4, 1],
  [9, 4, 0.7, 2], [18, 15, 0.8, 2], [4, 20, 0.6, 2]];
let grainCanvas = null;
function stoneGrain(g) {
  if (!grainCanvas) {
    grainCanvas = makeCanvas(96, 96); const q = grainCanvas.getContext('2d'); q.scale(4, 4);
    for (const [x, y, r, l] of GRAIN_CELL) {
      if (l === 2) { q.fillStyle = 'rgba(30,26,22,0.22)'; q.beginPath(); q.arc(x, y, r, 0, TAU); q.fill(); q.strokeStyle = 'rgba(255,248,230,0.25)'; q.lineWidth = 0.35; q.beginPath(); q.arc(x, y, r, 0.3, 2.4); q.stroke(); continue; } // pit with a lit lip
      q.fillStyle = l ? 'rgba(255,250,236,0.2)' : 'rgba(28,26,22,0.18)'; q.beginPath(); q.arc(x, y, r, 0, TAU); q.fill();
    }
  }
  const pat = g.createPattern(grainCanvas, 'repeat'); if (pat.setTransform) pat.setTransform(new DOMMatrix([0.25, 0, 0, 0.25, 0, 0])); return pat;
}
// lichen: a crusty patch with a paler rim and a few satellite specks
function lichen(g, x, y, r, yel, i = 0) {
  g.fillStyle = yel ? 'rgba(214,180,96,0.3)' : 'rgba(206,210,170,0.3)'; g.beginPath(); lobe(g, x, y, r * 1.3, r * 0.9, 9, i); g.fill();
  g.fillStyle = yel ? 'rgba(232,206,120,0.3)' : 'rgba(226,230,196,0.32)'; g.beginPath(); lobe(g, x + r * 0.15, y - r * 0.12, r * 0.75, r * 0.5, 7, i + 4);
  for (const [dx, dy, k] of [[1.7, 0.4, 0.28], [-1.5, 0.7, 0.22], [0.6, -1.2, 0.2]]) { g.moveTo(x + dx * r + k * r, y + dy * r); g.arc(x + dx * r, y + dy * r, k * r, 0, TAU); }
  g.fill();
}
// o: { lit, base, dk } colours; litFace / shadeFace = authored planes; cracks = polylines; moss = [x,y,rx,ry]; lichen = [x,y,r,yellow?]
function stone(g, pts, o = {}) {
  let minx = 1e9, maxx = -1e9, miny = 1e9, maxy = -1e9; for (const p of pts) { minx = Math.min(minx, p[0]); maxx = Math.max(maxx, p[0]); miny = Math.min(miny, p[1]); maxy = Math.max(maxy, p[1]); }
  const tn = o.t === undefined ? 0.8 : o.t; g.save(); g.beginPath(); pathClosed(g, pts, tn); g.clip();
  const gr = g.createLinearGradient(minx, miny, maxx * 0.3 + minx * 0.7, maxy); gr.addColorStop(0, o.lit || PAL.stoneLit); gr.addColorStop(0.45, o.base || PAL.stone); gr.addColorStop(1, o.dk || PAL.stoneDk);
  g.fillStyle = gr; g.fillRect(minx - 5, miny - 5, maxx - minx + 10, maxy - miny + 10);
  if (o.shadeFace) fillPts(g, o.shadeFace, 'rgba(32,30,26,0.3)', 0.6);
  if (o.litFace) fillPts(g, o.litFace, 'rgba(255,250,232,0.2)', 0.6);
  g.fillStyle = stoneGrain(g); g.fillRect(minx - 2, miny - 2, maxx - minx + 4, maxy - miny + 4);
  if (o.lichen) o.lichen.forEach(([x, y, r, yel], i) => lichen(g, x, y, r, yel, i));
  if (o.cracks) for (const c of o.cracks) {
    g.lineCap = 'round'; g.lineJoin = 'round';
    g.strokeStyle = 'rgba(255,248,232,0.22)'; g.lineWidth = 0.9; g.beginPath(); c.forEach((p, k) => k ? g.lineTo(p[0] + 0.6, p[1] + 0.5) : g.moveTo(p[0] + 0.6, p[1] + 0.5)); g.stroke();
    g.strokeStyle = 'rgba(30,27,22,0.55)'; g.lineWidth = 0.8; g.beginPath(); c.forEach((p, k) => k ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.stroke();
  }
  const og = g.createLinearGradient(0, maxy - (maxy - miny) * 0.35, 0, maxy); og.addColorStop(0, 'rgba(10,10,8,0)'); og.addColorStop(1, 'rgba(10,10,8,0.55)'); g.fillStyle = og; g.fillRect(minx - 5, miny, maxx - minx + 10, maxy - miny + 5);
  if (o.moss) {
    g.fillStyle = 'rgba(86,112,44,0.8)'; g.beginPath(); o.moss.forEach(([x, y, rx, ry], i) => lobe(g, x, y, rx, ry, 7, i)); g.fill();
    g.fillStyle = 'rgba(140,160,70,0.75)'; g.beginPath(); o.moss.forEach(([x, y, rx, ry], i) => lobe(g, x + rx * 0.2, y - ry * 0.3, rx * 0.55, ry * 0.5, 6, i + 2)); g.fill();
  }
  g.restore();
  g.strokeStyle = 'rgba(25,22,18,0.5)'; g.lineWidth = 1; g.beginPath(); pathClosed(g, pts, tn); g.stroke();
}
// a pebble: authored outline and lit cap, sat on the soil
const PEB = [[-1, 0.15], [-0.86, -0.5], [-0.35, -0.92], [0.3, -0.95], [0.82, -0.58], [1, -0.02], [0.72, 0.3], [-0.55, 0.32]];
const PEB_LIT = [[-0.3, -0.8], [0.3, -0.86], [0.76, -0.5], [0.55, -0.32], [0, -0.45]];
function pebble(g, x, rx, ry) { const y = groundAt(x) + ry * 0.3; stone(g, mapPts(PEB, x, y, rx, ry), { litFace: mapPts(PEB_LIT, x, y, rx, ry) }); }

// ---- bark: tapered limb, furrows from an authored dash pattern, moss on the upper side ----
function subdivPoly(pts, ws, n) {
  const P = [], Wd = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(pts.length - 1, i + 2)];
    for (let k = 0; k < n; k++) {
      const t = k / n, t2 = t * t, t3 = t2 * t;
      const f = (a, b, c, d) => 0.5 * ((2 * b) + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
      P.push([f(p0[0], p1[0], p2[0], p3[0]), f(p0[1], p1[1], p2[1], p3[1])]); Wd.push(lerp(ws[i], ws[i + 1], t));
    }
  }
  P.push(pts[pts.length - 1]); Wd.push(ws[ws.length - 1]); return [P, Wd];
}
const FURROW_DASH = [[16, 5, 7, 4], [24, 6], [11, 4, 19, 5], [20, 7, 8, 3], [13, 5], [28, 6, 10, 4], [9, 3, 15, 6]];
const FURROW_OFF = [-0.36, -0.22, -0.07, 0.07, 0.2, 0.33];
const MOSS_AT = [[0.1, 1], [0.27, 0.65], [0.44, 0.9], [0.6, 0.55], [0.76, 0.8], [0.9, 0.5]];
function barkFill(g, pts, ws, ph = 0, mossK = 1) {
  if (pts.length >= 3) { const r = subdivPoly(pts, ws, 5); pts = r[0]; ws = r[1]; }
  const n = pts.length, Lp = [], Rp = [];
  for (let i = 0; i < n; i++) {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)]; let dx = b[0] - a[0], dy = b[1] - a[1]; const l = Math.hypot(dx, dy) || 1; dx /= l; dy /= l;
    const w = ws[i] / 2; Lp.push([pts[i][0] - dy * w, pts[i][1] + dx * w]); Rp.push([pts[i][0] + dy * w, pts[i][1] - dx * w]);
  }
  g.beginPath(); pathOpen(g, Lp, 0.9); g.lineTo(Rp[n - 1][0], Rp[n - 1][1]); pathOpen(g, Rp.slice().reverse(), 0.9, false); g.closePath();
  const p0 = pts[0], p1 = pts[n - 1];
  let nx = -(p1[1] - p0[1]), ny = p1[0] - p0[0]; const nl = Math.hypot(nx, ny) || 1; nx /= nl; ny /= nl; if (ny > 0) { nx = -nx; ny = -ny; }
  const mx = (p0[0] + p1[0]) / 2, my = (p0[1] + p1[1]) / 2, w0 = ws[0] * 0.6;
  const gr = g.createLinearGradient(mx - nx * w0, my - ny * w0, mx + nx * w0, my + ny * w0);
  gr.addColorStop(0, PAL.barkDk); gr.addColorStop(0.55, PAL.bark); gr.addColorStop(0.88, PAL.barkLit); gr.addColorStop(1, '#9c8668');
  g.fillStyle = gr; g.fill();
  g.save(); g.clip();
  // furrows: lines running along the limb at fixed offsets, broken by authored dash rhythms
  const K = clamp(Math.round(ws[0] / 5), 3, 6); g.lineWidth = 0.9; g.lineCap = 'round';
  for (let k = 0; k < K; k++) {
    const off = 0.5 + FURROW_OFF[Math.round(k * (FURROW_OFF.length - 1) / Math.max(1, K - 1))];
    g.strokeStyle = (k + ph) % 4 === 2 ? 'rgba(200,180,150,0.2)' : 'rgba(30,22,16,0.45)';
    g.setLineDash(FURROW_DASH[(k + ph) % FURROW_DASH.length]); g.lineDashOffset = ph * 7 + k * 5;
    g.beginPath(); for (let i = 0; i < n; i++) { const x = lerp(Lp[i][0], Rp[i][0], off), y = lerp(Lp[i][1], Rp[i][1], off); i ? g.lineTo(x, y) : g.moveTo(x, y); } g.stroke();
  }
  g.setLineDash([]);
  // moss pads on whichever edge faces up
  const up = Rp[n >> 1][1] < Lp[n >> 1][1] ? Rp : Lp;
  g.fillStyle = PAL.moss; g.globalAlpha = 0.7; g.beginPath();
  const pads = [];
  for (const [u, s] of MOSS_AT) { if (s > mossK * 1.05) continue; const i = Math.min(n - 2, Math.floor(u * (n - 1))); const x = up[i][0], y = up[i][1] + 1, rx = (3 + ws[i] * 0.2) * s, ry = 1.6 + s; pads.push([x, y, rx, ry]); lobe(g, x, y, rx, ry, 6, i); }
  g.fill(); g.fillStyle = PAL.mossLit; g.beginPath(); pads.forEach(([x, y, rx, ry], i) => lobe(g, x + rx * 0.2, y - ry * 0.35, rx * 0.5, ry * 0.5, 5, i)); g.fill();
  g.globalAlpha = 1; g.restore();
}

// ---------- background parallax layers ----------
// Perspective: a layer with parallax p is 1/p times farther away, so its features shrink by p and its
// ground line sits closer to the horizon. Farther layers are hazier.
const HZN = 860, GND = 1100, HAZE = [186, 203, 210];
const baseY = p => HZN + (GND - HZN) * p;
const hz = (hex, k) => '#' + mixRgb(hexToRgb(hex), HAZE, k).map(v => Math.round(v).toString(16).padStart(2, '0')).join('');
// fill below a profile f(x) -> height above base, with a vertical gradient
function bandFill(g, r, base, f, c0, c1, step = 6) {
  g.beginPath(); g.moveTo(r.x0 - 8, 1800);
  for (let x = r.x0 - 8; x <= r.x1 + 8; x += step) g.lineTo(x, base - f(x));
  g.lineTo(r.x1 + 8, base - f(r.x1 + 8)); g.lineTo(r.x1 + 8, 1800); g.closePath();
  const gr = g.createLinearGradient(0, base - 160, 0, base + 60); gr.addColorStop(0, c0); gr.addColorStop(1, c1); g.fillStyle = gr; g.fill();
}
// light catching the crests of a band's rises
function crestRim(g, r, yAt, col) {
  g.strokeStyle = col; g.lineWidth = 1.6;
  for (let x = r.x0 - 8; x <= r.x1 + 8; x += 6) { const sl = (yAt(x + 3) - yAt(x - 3)) / 6; if (sl < 0.03 && sl > -0.25) { g.globalAlpha = clamp(0.25 + (0.03 - sl) * 2.2, 0, 0.6); g.beginPath(); g.moveTo(x - 3, yAt(x - 3) + 0.6); g.lineTo(x + 3, yAt(x + 3) + 0.6); g.stroke(); } }
  g.globalAlpha = 1;
}
// rolling land under each band, authored as [x, height] knots
const HILLS = {
  f: [[-1600, 10], [-1400, 18], [-1200, 26], [-1000, 18], [-800, 8], [-600, 14], [-400, 24], [-200, 20], [0, 10], [200, 6], [400, 16], [600, 26], [800, 22], [1000, 12],
    [1200, 8], [1400, 18], [1600, 28], [1800, 20], [2000, 10], [2200, 14], [2400, 24], [2600, 18], [2800, 10]],
  m: [[-1500, 12], [-1250, 22], [-1000, 30], [-800, 18], [-600, 8], [-350, 16], [-100, 34], [150, 40], [400, 26], [650, 10], [900, 18], [1150, 32], [1400, 22], [1650, 8],
    [1900, 14], [2150, 30], [2400, 36], [2650, 20], [2900, 9], [3150, 22], [3400, 30], [3600, 18]],
  n: [[-1500, 8], [-1200, 16], [-900, 24], [-600, 14], [-300, 6], [0, 12], [300, 22], [600, 16], [900, 6], [1200, 10], [1500, 20], [1800, 26], [2100, 14], [2400, 6],
    [2700, 12], [3000, 22], [3300, 16], [3600, 8], [3900, 14], [4200, 20], [4500, 12]],
};
function hillY(k, x) { return knotY(HILLS[k], x); }
const BG = {};

// -- far mountains (p 0.06): a jagged back range with lit flanks, rounded foothills in front --
const MTN_BACK = [[-1700, 46], [-1600, 50], [-1500, 58], [-1420, 74], [-1350, 92], [-1300, 108], [-1262, 122], [-1236, 118], [-1210, 127], [-1180, 112], [-1130, 98], [-1080, 90],
  [-1030, 104], [-985, 122], [-950, 141], [-918, 158], [-896, 170], [-878, 166], [-862, 174], [-840, 160], [-800, 141], [-752, 124], [-700, 110], [-640, 101], [-585, 108],
  [-530, 121], [-480, 138], [-440, 152], [-405, 168], [-378, 182], [-360, 178], [-342, 186], [-318, 172], [-280, 152], [-236, 134], [-190, 121], [-140, 113], [-90, 106],
  [-40, 108], [10, 117], [60, 130], [105, 146], [146, 160], [178, 170], [200, 166], [222, 173], [250, 158], [290, 138], [340, 121], [400, 106], [460, 96], [520, 90],
  [580, 94], [640, 104], [700, 118], [752, 134], [796, 148], [830, 158], [852, 154], [874, 160], [904, 146], [950, 127], [1010, 110], [1080, 97], [1150, 90], [1220, 88],
  [1290, 96], [1350, 108], [1404, 122], [1446, 133], [1470, 130], [1496, 136], [1530, 124], [1580, 110], [1650, 98], [1720, 90], [1800, 86], [1900, 82], [2000, 80]];
const MTN_FACETS = [ // sunlit flanks: down the right slope from each summit, back along a crooked spur
  [[-1210, 127], [-1180, 112], [-1130, 98], [-1100, 80], [-1140, 70], [-1170, 56], [-1190, 86], [-1202, 110]],
  [[-862, 174], [-840, 160], [-800, 141], [-752, 124], [-730, 100], [-770, 88], [-812, 70], [-840, 60], [-850, 90], [-858, 130]],
  [[-342, 186], [-318, 172], [-280, 152], [-236, 134], [-214, 112], [-250, 96], [-282, 78], [-310, 66], [-322, 100], [-334, 150]],
  [[222, 173], [250, 158], [290, 138], [340, 121], [356, 100], [318, 86], [286, 70], [256, 60], [246, 96], [232, 140]],
  [[874, 160], [904, 146], [950, 127], [1010, 110], [1020, 90], [984, 80], [950, 66], [920, 56], [900, 92], [884, 130]],
  [[1496, 136], [1530, 124], [1580, 110], [1650, 98], [1650, 80], [1610, 72], [1570, 60], [1540, 52], [1518, 84], [1504, 118]]];
const MTN_FRONT = [[-1700, 34], [-1600, 30], [-1450, 46], [-1300, 38], [-1150, 52], [-1000, 40], [-850, 30], [-700, 44], [-560, 58], [-420, 46], [-280, 34], [-140, 44], [0, 56],
  [140, 46], [280, 36], [420, 48], [560, 62], [700, 50], [840, 38], [980, 46], [1120, 58], [1260, 48], [1400, 36], [1540, 44], [1680, 54], [1820, 42], [1950, 36], [2050, 40]];
{ const p = 0.06, B = baseY(p);
  BG.hills = new TileLayer({ p, resMul: 1, maxRes: 9, T: 256, maxTiles: 90, maxPx: 14e6, bounds: [-1700, B - 260, 2000, 1800], draw(g, r) {
    const line = MTN_BACK.map(([x, h]) => [x, B - h]);
    const sil = () => { g.beginPath(); g.moveTo(-1700, 1800); pathOpen(g, line, 0.35, false); g.lineTo(2000, 1800); g.closePath(); };
    sil(); const gr = g.createLinearGradient(0, B - 190, 0, B + 40); gr.addColorStop(0, hz('#6e86a2', 0.5)); gr.addColorStop(1, hz('#93a7b6', 0.62)); g.fillStyle = gr; g.fill();
    g.save(); sil(); g.clip();
    g.fillStyle = hz('#8fa3b9', 0.52); g.beginPath(); for (const f of MTN_FACETS) polyPts(g, f.map(([x, h]) => [x, B - h])); g.fill();
    g.restore();
    bandFill(g, r, B + 8, x => knotY(MTN_FRONT, x), hz('#71889a', 0.5), hz('#9eb0b9', 0.6), 8);
  } });
}
// -- ridge (p 0.15): two rolling forested ridges; a fringe of tiny crowns along the back crest --
const RIDGE_BACK = [[-1600, 34], [-1420, 44], [-1240, 58], [-1060, 48], [-880, 36], [-700, 46], [-520, 62], [-340, 54], [-160, 40], [20, 48], [200, 66], [380, 58], [560, 42],
  [740, 50], [920, 64], [1100, 56], [1280, 40], [1460, 46], [1640, 60], [1820, 52], [2000, 40], [2200, 48], [2400, 44]];
const RIDGE_FRONT = [[-1600, 18], [-1380, 24], [-1160, 16], [-940, 26], [-720, 20], [-500, 14], [-280, 24], [-60, 30], [160, 22], [380, 14], [600, 24], [820, 32], [1040, 22],
  [1260, 16], [1480, 26], [1700, 30], [1920, 20], [2140, 16], [2400, 24]];
// ---- distant stone ruins: authored silhouettes (origin at the foot, y up is negative) ----
// body: outline; lit: the sun-facing face; dark: window and door openings; cut: openings you can see through
const RUIN = {
  keep: { // a castle keep with a broken curtain wall
    body: [[-16, 0], [-16, -44], [-13, -44], [-13, -48], [-10, -48], [-10, -44], [-7, -44], [-7, -48], [-4, -48], [-4, -44], [-1, -44], [-1, -48], [2, -48], [2, -40], [0, -36], [0, -22],
      [8, -22], [8, -25], [11, -25], [11, -22], [14, -22], [14, -25], [17, -25], [17, -20], [21, -17], [23, -12], [26, -9], [28, -4], [31, 0]],
    lit: [[-4, -44], [-1, -44], [-1, -48], [2, -48], [2, -40], [0, -36], [0, 0], [-4, 0]],
    dark: [[[-10, -34], [-8, -34], [-8, -29], [-10, -29]], [[-9, -19], [-8, -19], [-8, -13], [-9, -13]], [[5, 0], [5, -8], [7, -10], [9, -8], [9, 0]]],
    rubble: [[29, 1.5, 3, 1.6], [34, 1, 2.2, 1.2], [24, 1, 1.8, 1]] },
  tower: { // a round tower with its top fallen in
    body: [[-6, 0], [-6, -30], [-5, -33], [-3, -31], [-1, -36], [1, -34], [3, -38], [5, -35], [6, -36], [6, 0]],
    lit: [[2, -37], [3, -38], [5, -35], [6, -36], [6, 0], [2, 0]],
    dark: [[[-2, -24], [0, -24], [0, -20], [-2, -20]], [[-1, -12], [0, -12], [0, -8], [-1, -8]]], rubble: [[8, 1, 2.4, 1.3], [-8, 1, 1.8, 1]] },
  aqueduct: { // a run of arches broken off at one end
    body: [[-40, 0], [-40, -24], [22, -24], [24, -20], [27, -21], [30, -14], [32, -15], [34, 0]],
    lit: [[-40, -24], [22, -24], [24, -20], [23, -21.5], [-40, -21.5]],
    arches: [[-36, 7], [-24, 7], [-12, 7], [0, 7], [12, 7], [24, 5]], archH: 15, rubble: [[37, 1, 3, 1.5], [41, 1, 2, 1.1]] },
  chapel: { // a roofless chapel gable
    body: [[-12, 0], [-12, -14], [-6, -22], [0, -14], [0, -10], [3, -12], [6, -9], [9, -10], [12, -6], [12, 0]],
    lit: [[-6, -22], [0, -14], [0, 0], [-3, 0], [-3, -17]],
    dark: [[[-7, -10], [-7, -14], [-6, -16], [-5, -14], [-5, -10]], [[-10, 0], [-10, -5], [-9, -6.5], [-8, -5], [-8, 0]], [[4, -4], [4, -7], [5, -8], [6, -7], [6, -4]]],
    rubble: [[14, 1, 2.2, 1.2]] },
  wall: { // a stretch of broken wall
    body: [[-22, 0], [-22, -9], [-17, -11], [-12, -10], [-9, -14], [-5, -13], [-2, -16], [3, -15], [6, -11], [11, -10], [15, -6], [19, -5], [22, 0]],
    lit: [[-2, -16], [3, -15], [6, -11], [4, -11], [1, -13.5]], dark: [[[-8, -7], [-6, -7], [-6, -4], [-8, -4]]], rubble: [[24, 1, 2, 1.2]] },
  menhir: { body: [[-2, 0], [-2.2, -10], [-1, -13], [1, -12.5], [2, -9], [2.2, 0]], lit: [[1, -12.5], [2, -9], [2.2, 0], [0.8, 0], [0.4, -11]], rubble: [[6, 1, 3.2, 2.4], [8.5, 0.6, 2.2, 1.6], [7, -1.4, 1.6, 1.2]] },
  circle: { // standing stones with one trilithon and a fallen stone: [dx, width, height, lean]
    stones: [[-26, 3, 9, 0.05], [-20, 3.5, 12, 0], [-14, 3, 11, -0.04], [-8, 2.5, 7, 0.1], [-2, 4, 13, 0], [6, 3.5, 13, 0], [12, 3, 8, -0.08], [18, 3, 11, 0.03], [24, 2.5, 6, 0.2]],
    lintel: [[-4, -13], [8, -13], [8, -15.5], [-4, -15.5]], fallen: [[27, 0], [36, 0], [36, -2.6], [27, -2.4]] },
};
// shade a ruin: stone, its sunlit face, openings, faint coursing, then a little rubble and turf at its foot
function ruin(g, k, x, y, s, C) {
  const d = RUIN[k], P = pts => pts.map(([u, v]) => [x + u * s, y + (v >= 0 ? v + 5 : v) * s]); // feet sink into the hill
  g.fillStyle = C.base; g.beginPath();
  if (d.stones) {
    for (const [dx, w, h, lean] of d.stones) polyPts(g, P([[dx - w / 2, 0], [dx - w / 2 + lean * h, -h], [dx + w / 2 + lean * h, -h * 0.94], [dx + w / 2, 0]]));
    polyPts(g, P(d.lintel)); polyPts(g, P(d.fallen)); g.fill();
    g.fillStyle = C.lit; g.beginPath(); for (const [dx, w, h, lean] of d.stones) polyPts(g, P([[dx + w * 0.1, 0], [dx + w * 0.1 + lean * h, -h * 0.97], [dx + w / 2 + lean * h, -h * 0.94], [dx + w / 2, 0]])); polyPts(g, P([[-4, -15.5], [8, -15.5], [8, -14.6], [-4, -14.6]])); g.fill();
  } else {
    polyPts(g, P(d.body));
    if (d.arches) for (const [ax, w] of d.arches) { const r0 = w / 2, cx = x + (ax + r0) * s, top = y - (d.archH - r0) * s; g.moveTo(x + ax * s, y + 5 * s); g.lineTo(x + ax * s, top); g.arc(cx, top, r0 * s, PI, 0, false); g.lineTo(x + (ax + w) * s, y + 5 * s); g.closePath(); }
    g.fill('evenodd');
    if (d.lit) { g.fillStyle = C.lit; g.beginPath(); polyPts(g, P(d.lit)); g.fill(); }
    if (d.dark) { g.fillStyle = C.dk; g.beginPath(); for (const h of d.dark) polyPts(g, P(h)); g.fill(); }
    if (s > 0.7 && !STORY.on) { // faint courses of masonry, kept inside the outline
      g.save(); g.beginPath(); polyPts(g, P(d.body)); g.clip(); g.strokeStyle = C.dk; g.globalAlpha = 0.18; g.lineWidth = 0.5; g.beginPath();
      for (let v = -3; v > -50; v -= 3.5) { g.moveTo(x - 45 * s, y + v * s); g.lineTo(x + 45 * s, y + v * s); } g.stroke(); g.restore(); g.globalAlpha = 1;
    }
  }
  if (d.rubble) { g.fillStyle = C.base; g.beginPath(); d.rubble.forEach(([u, v, rx, ry], i) => lobe(g, x + u * s, y + (v + 4) * s - ry * s * 0.5, rx * s, ry * s, 6, i)); g.fill(); }
  g.fillStyle = C.turf; g.beginPath(); lobe(g, x, y + 5.5 * s, 30 * s, 3 * s, 9, 3); g.fill();
}
// [ruin, x, scale, on the back (0) or front (1) ridge]
const RIDGE_RUINS = [['tower', -560, 1, 0], ['keep', 200, 0.95, 0], ['aqueduct', 960, 0.85, 1], ['wall', 1640, 1.1, 0], ['tower', 2240, 0.8, 1]];
// [ruin, x, scale] in the meadow in front of the far treeline
const FOREST_RUINS = [['chapel', -150, 1.5, 0], ['circle', 560, 1.45, 0], ['menhir', 1350, 1.6, 0], ['tower', 2100, 1.25, 0], ['wall', -900, 1.35, 0]];
const FRINGE = [[0, 4], [6, 6.5], [11, 5], [17, 7.5], [22, 5.5], [28, 4], [33, 6], [39, 8], [45, 5.5]]; // repeats every 52
{ const p = 0.15, B = baseY(p);
  BG.ridge = new TileLayer({ p, resMul: 1, maxRes: 9, T: 256, maxTiles: 90, maxPx: 14e6, bounds: [-1600, B - 200, 2400, 1800], draw(g, r) {
    const hb = x => knotY(RIDGE_BACK, x);
    g.fillStyle = hz('#40605a', 0.46); g.beginPath();
    for (let x0 = Math.floor((r.x0 - 60) / 52) * 52; x0 < r.x1 + 60; x0 += 52) for (const [dx, h] of FRINGE) { const x = x0 + dx; lobe(g, x, B - hb(x) - h * 0.35, h * 0.62, h * 0.6, 6, dx); }
    g.fill();
    bandFill(g, r, B, hb, hz('#4b6a68', 0.46), hz('#7d9590', 0.5));
    const RC = row => ({ base: hz('#5f625c', 0.34 - row * 0.04), lit: hz('#b2ae98', 0.3 - row * 0.04), dk: hz('#262c30', 0.34 - row * 0.04), turf: row ? hz('#47665c', 0.42) : hz('#4b6a68', 0.46) });
    for (const [k, x, sc, row] of RIDGE_RUINS) if (!row && x > r.x0 - 60 && x < r.x1 + 60) ruin(g, k, x, B - hb(x) + 1, sc, RC(0));
    bandFill(g, r, B + 10, x => knotY(RIDGE_FRONT, x), hz('#47665c', 0.42), hz('#738c80', 0.46));
    crestRim(g, r, x => B + 10 - knotY(RIDGE_FRONT, x), hz('#8aa58c', 0.42));
    for (const [k, x, sc, row] of RIDGE_RUINS) if (row && x > r.x0 - 60 && x < r.x1 + 60) ruin(g, k, x, B + 10 - knotY(RIDGE_FRONT, x) + 1, sc, RC(1));
  } });
}
// -- forest (p 0.3): the treeline, built from three authored stretches of crowns laid end to end --
// stretch entries: [dx, height, crown radius, kind 0 broadleaf / 1 fir / 2 poplar]
const FOREST_SEG = [
  [[0, 42, 15, 0], [18, 47, 16, 0], [37, 44, 14, 0], [54, 51, 17, 0], [74, 46, 15, 0], [92, 40, 13, 0], [108, 58, 10, 1], [122, 63, 11, 1], [138, 48, 16, 0], [158, 45, 15, 0],
    [176, 39, 13, 0], [192, 36, 12, 0], [208, 41, 14, 0], [226, 50, 17, 0], [246, 55, 18, 0], [267, 49, 16, 0], [286, 43, 14, 0], [303, 47, 15, 0], [321, 62, 9, 2], [336, 52, 16, 0],
    [356, 46, 15, 0], [375, 41, 14, 0], [392, 45, 15, 0], [411, 54, 17, 0], [431, 48, 15, 0], [449, 42, 13, 0], [465, 66, 11, 1], [481, 50, 16, 0], [500, 44, 14, 0], [518, 40, 13, 0], [536, 46, 15, 0]],
  [[0, 38, 13, 0], [16, 41, 14, 0], [33, 36, 12, 0], [48, 58, 8, 2], [61, 43, 15, 0], [80, 48, 16, 0], [100, 45, 15, 0], [119, 40, 13, 0], [135, 37, 12, 0], [150, 52, 9, 2],
    [163, 60, 9, 2], [177, 46, 15, 0], [196, 42, 14, 0], [214, 39, 13, 0], [230, 44, 15, 0], [249, 50, 17, 0], [270, 47, 16, 0], [290, 41, 14, 0], [307, 37, 12, 0], [322, 40, 13, 0],
    [338, 57, 10, 1], [353, 46, 15, 0], [372, 43, 14, 0], [390, 48, 16, 0], [410, 52, 17, 0], [431, 46, 15, 0], [450, 40, 13, 0], [466, 36, 12, 0], [481, 42, 14, 0], [499, 47, 16, 0],
    [519, 43, 14, 0], [537, 39, 13, 0]],
  [[0, 46, 15, 0], [19, 52, 17, 0], [40, 58, 18, 0], [62, 54, 16, 0], [81, 70, 11, 1], [96, 76, 12, 1], [112, 68, 11, 1], [127, 55, 16, 0], [147, 50, 15, 0], [166, 46, 14, 0],
    [183, 49, 15, 0], [202, 44, 13, 0], [218, 40, 12, 0], [233, 43, 14, 0], [251, 48, 16, 0], [271, 53, 17, 0], [292, 47, 15, 0], [310, 64, 10, 1], [325, 50, 15, 0], [344, 45, 14, 0],
    [361, 42, 13, 0], [377, 46, 15, 0], [396, 51, 16, 0], [416, 56, 18, 0], [438, 50, 16, 0], [457, 45, 14, 0], [474, 61, 9, 2], [488, 47, 15, 0], [507, 43, 14, 0], [525, 40, 13, 0], [541, 44, 14, 0]]];
const FOREST_RUN = [[0, -1600, 1], [1, -1050, 0.95], [2, -500, 1.05], [0, 50, 0.92], [1, 600, 1.08], [2, 1150, 0.97], [0, 1700, 1.04], [1, 2250, 1]]; // [stretch, x, height scale]
const FIR = [[0, -1], [0.2, -0.78], [0.12, -0.76], [0.36, -0.5], [0.2, -0.48], [0.5, -0.2], [0.28, -0.18], [0.62, 0.06], [-0.62, 0.06], [-0.3, -0.18], [-0.5, -0.2], [-0.22, -0.48], [-0.38, -0.5], [-0.14, -0.76], [-0.2, -0.78]];
const FIR_LIT = [[0, -1], [0.2, -0.78], [0.12, -0.76], [0.36, -0.5], [0.2, -0.48], [0.5, -0.2], [0.28, -0.18], [0.62, 0.06], [0.1, 0.02], [0.04, -0.5]];
{ const p = 0.3, B = baseY(p);
  BG.forest = new TileLayer({ p, resMul: 1, maxRes: 9, T: 256, maxTiles: 90, maxPx: 14e6, bounds: [-1600, B - 160, 2800, 1800], draw(g, r) {
    for (const row of [0, 1]) {
      const k = row ? 0.3 : 0.42, by = B + row * 6, hs = row ? 1 : 0.86, off = row ? 0 : 270;
      const C = { dk: hz(row ? '#2c4636' : '#34503f', k), mid: hz(row ? '#3e5e43' : '#45634a', k), lit: hz(row ? '#5e7c52' : '#64805a', k + 0.03) };
      // forest interior behind the crowns
      g.fillStyle = C.dk; g.beginPath(); g.moveTo(r.x0 - 40, 1800);
      for (let x = r.x0 - 40; x <= r.x1 + 40; x += 8) g.lineTo(x, by - hillY('f', x) - 20 * hs); g.lineTo(r.x1 + 40, 1800); g.fill();
      const Pd = new Path2D(), Pm = new Path2D(), Pl = new Path2D(), Pt = new Path2D();
      for (const [si, sx, sc] of FOREST_RUN) {
        const x0 = sx + off; if (x0 + 560 < r.x0 - 40 || x0 > r.x1 + 40) continue;
        for (const [dx, h0, rr, kind] of FOREST_SEG[si]) {
          const x = x0 + dx; if (x < r.x0 - 30 || x > r.x1 + 30) continue;
          const ty = by - hillY('f', x), h = h0 * sc * hs, R = rr * (0.9 + sc * 0.1) * hs, top = ty - h;
          if (kind === 1) { polyPts(Pd, mapPts(FIR, x, ty, R, h)); polyPts(Pl, mapPts(FIR_LIT, x, ty, R, h)); continue; }
          if (kind === 2) { lobe(Pd, x, ty - h * 0.5, R * 0.55, h * 0.5, 7, dx); lobe(Pl, x + R * 0.18, ty - h * 0.64, R * 0.28, h * 0.27, 6, dx + 1); continue; }
          Pt.rect(x - 0.7, ty - 12, 1.4, 13);
          lobe(Pd, x, top + R, R, R * 0.9, 8, dx); lobe(Pd, x - R * 0.62, top + R * 1.55, R * 0.7, R * 0.6, 7, dx + 1); lobe(Pd, x + R * 0.6, top + R * 1.5, R * 0.68, R * 0.6, 7, dx + 2);
          lobe(Pm, x + R * 0.12, top + R * 0.86, R * 0.76, R * 0.66, 7, dx + 3); lobe(Pm, x + R * 0.66, top + R * 1.38, R * 0.46, R * 0.4, 6, dx + 4);
          lobe(Pl, x + R * 0.3, top + R * 0.62, R * 0.4, R * 0.34, 6, dx + 5);
        }
      }
      g.fillStyle = hz('#2a2a22', k); g.globalAlpha = 0.5; g.fill(Pt); g.globalAlpha = 1;
      g.fillStyle = C.dk; g.fill(Pd); g.fillStyle = C.mid; g.fill(Pm); g.fillStyle = C.lit; g.fill(Pl);
    }
    const yAt = x => B + 6 - hillY('f', x) * 0.85;
    bandFill(g, r, B + 6, x => hillY('f', x) * 0.85, hz('#6f874c', 0.34), hz('#5f7845', 0.3));
    crestRim(g, r, yAt, hz('#9db07a', 0.34));
    const FC = { base: hz('#66675c', 0.22), lit: hz('#bdb69c', 0.2), dk: hz('#252a26', 0.22), turf: hz('#6f874c', 0.34) };
    for (const [k, x, sc] of FOREST_RUINS) if (x > r.x0 - 60 && x < r.x1 + 60) ruin(g, k, x, yAt(x) + 1.5, sc, FC);
  } });
}
// -- meadow trees (p 0.55): authored tree motifs, placed by hand --
// lobes [dx, dy, r, tone]; trunk outline; all in world units at scale 1, origin at the foot of the trunk
const TREE_MOTIF = {
  oakA: { lobes: [[-38, -78, 30, 1], [0, -82, 30, 1], [-52, -96, 22, 1], [36, -80, 32, 2], [56, -100, 22, 2], [0, -108, 36, 2], [-20, -128, 26, 2], [24, -132, 24, 3]],
    trunk: [[-7, 2], [-5, -30], [-9, -55], [-20, -72], [-16, -74], [-4, -60], [0, -78], [4, -78], [5, -58], [16, -76], [20, -73], [8, -52], [6, -28], [8, 2]] },
  oakB: { lobes: [[-14, -90, 24, 1], [-30, -100, 26, 1], [-40, -128, 20, 1], [20, -96, 30, 2], [46, -112, 20, 2], [-8, -130, 30, 2], [28, -140, 24, 3], [4, -158, 20, 3]],
    trunk: [[-6, 2], [-4, -40], [-6, -70], [-14, -92], [-10, -94], [0, -80], [6, -100], [10, -98], [5, -70], [6, -36], [7, 2]] },
  oakC: { lobes: [[70, -58, 16, 1], [-58, -64, 24, 1], [-26, -76, 30, 2], [12, -80, 32, 2], [50, -70, 26, 2], [-40, -92, 22, 2], [-6, -102, 22, 2], [24, -104, 24, 3]],
    trunk: [[-6, 2], [-4, -26], [-24, -56], [-20, -58], [-2, -38], [2, -58], [6, -58], [5, -36], [26, -58], [30, -55], [7, -24], [7, 2]] },
  pop: { lobes: [[-6, -74, 12, 1], [0, -60, 14, 1], [2, -86, 17, 2], [7, -100, 12, 2], [-1, -112, 16, 2], [3, -136, 13, 3], [1, -156, 9, 3]], sq: 1.15,
    trunk: [[-3, 2], [-2, -50], [2, -50], [3, 2]] },
  shrub: { lobes: [[-22, -14, 15, 1], [0, -20, 19, 2], [22, -14, 15, 2], [-8, -30, 12, 2], [12, -30, 11, 3]], trunk: null, flat: true },
  pine: { fir: [[0, -170], [8, -150], [4, -148], [16, -124], [8, -122], [24, -96], [12, -94], [32, -66], [16, -64], [38, -36], [4, -34], [4, 0], [-4, 0], [-4, -34], [-36, -36],
    [-14, -64], [-30, -66], [-10, -94], [-22, -96], [-6, -122], [-14, -124], [-3, -148], [-8, -150]],
    lit: [[0, -170], [8, -150], [4, -148], [16, -124], [8, -122], [24, -96], [12, -94], [32, -66], [16, -64], [38, -36], [14, -40], [2, -62], [6, -92], [2, -120], [1, -148]] },
};
// [motif, x, scale, mirrored, stands behind the rise]
const MIDT = [['oakA', -1180, 1, 1, 0], ['shrub', -1110, 0.9, 0, 0], ['oakB', -760, 1.1, 0, 1], ['pop', -700, 1, 0, 1], ['oakC', -640, 0.95, 1, 0], ['shrub', -560, 0.8, 1, 0],
  ['oakA', -260, 0.85, 0, 1], ['oakB', 90, 1.05, 0, 1], ['pop', 225, 1, 0, 1], ['oakA', 160, 1.15, 1, 0], ['oakC', 280, 0.9, 0, 0], ['shrub', 340, 0.85, 1, 0],
  ['oakC', 640, 1, 0, 0], ['shrub', 700, 0.7, 0, 0], ['pine', 960, 1, 0, 1], ['oakA', 1040, 1.1, 0, 1], ['pop', 1180, 1.1, 0, 1], ['oakB', 1110, 1.2, 1, 0], ['oakA', 1240, 0.95, 0, 0],
  ['shrub', 1300, 0.9, 0, 0], ['oakB', 1620, 0.9, 1, 0], ['oakC', 1990, 1, 0, 1], ['pine', 2120, 0.95, 0, 1], ['oakA', 2060, 1.15, 1, 0], ['oakB', 2190, 1, 0, 0], ['shrub', 2250, 0.8, 0, 0],
  ['oakA', 2640, 1.05, 0, 0], ['pop', 3000, 1.1, 0, 1], ['oakB', 3060, 1.1, 1, 1], ['oakA', 3130, 1, 0, 0], ['shrub', 3200, 0.85, 1, 0], ['oakC', 3420, 1, 0, 0]];
MIDT.sort((a, b) => b[4] - a[4]);
function motifTree(g, m, x, base, s, flip, C, leaf) {
  const fx = flip ? -s : s;
  if (m.trunk) { g.fillStyle = C.trunk; g.beginPath(); polyPts(g, mapPts(m.trunk, x, base, fx, s)); g.fill(); }
  if (m.fir) { g.fillStyle = C.dk; g.beginPath(); polyPts(g, mapPts(m.fir, x, base, fx, s)); g.fill(); g.fillStyle = C.lit; g.globalAlpha = 0.55; g.beginPath(); polyPts(g, mapPts(m.lit, x, base, fx, s)); g.fill(); g.globalAlpha = 1; return; }
  const L = m.lobes.map(([dx, dy, r, t]) => [x + dx * fx, base + dy * s, r * s, t]);
  if (m.flat) { g.save(); g.beginPath(); g.rect(x - 200, base - 300, 400, 302); g.clip(); }
  leafMass(g, L, C, { n: 8, sq: m.sq ? 0.86 * m.sq : 0.86, leaf });
  if (m.flat) g.restore();
}
{ const p = 0.55, B = baseY(p);
  BG.mid = new TileLayer({ p, resMul: 1, maxRes: 9, T: 256, maxTiles: 90, maxPx: 18e6, bounds: [-1500, B - 280, 3600, 1800], draw(g, r) {
    // trees standing behind the rise come first, so the crest of the land hides their feet
    let banded = false;
    const band = () => { banded = true; bandFill(g, r, B + 2, x => hillY('m', x), hz('#7a9150', 0.16), hz('#5e7a3a', 0.1)); crestRim(g, r, x => B + 2 - hillY('m', x), hz('#a4b878', 0.16)); };
    for (const [mk, x, s, flip, back] of MIDT) {
      if (!back && !banded) band();
      if (x < r.x0 - 160 || x > r.x1 + 160) continue;
      const k = back ? 0.22 : 0.12, BB = B - hillY('m', x) + (back ? 9 : 2);
      const C = { dk: hz('#273f28', k), mid: hz('#3a5930', k), lit: hz('#527236', k), sun: hz('#728b44', k + 0.04), hi: hz('#8b9f50', k + 0.06), trunk: hz('#3a3128', k) };
      if (!back) { g.fillStyle = 'rgba(30,45,20,0.25)'; g.beginPath(); g.ellipse(x + 6, BB + 2, 40 * s, 4, 0, 0, TAU); g.fill(); }
      motifTree(g, TREE_MOTIF[mk], x, BB + 2, s, flip, C, back ? 0 : 3.4);
    }
    if (!banded) band();
  } });
}
// -- near hedgerow (p 0.8): authored shrub clumps and grass clumps along the near rise --
const SHRUB_T = [
  [[-0.75, -0.3, 0.55, 1], [0, -0.55, 0.8, 2], [0.72, -0.34, 0.6, 2], [0.25, -0.85, 0.45, 3]],
  [[-0.6, -0.35, 0.6, 1], [0.15, -0.6, 0.72, 2], [0.85, -0.3, 0.48, 2], [-0.2, -0.9, 0.42, 2], [0.4, -0.95, 0.36, 3]],
  [[-0.9, -0.25, 0.45, 1], [-0.3, -0.5, 0.62, 2], [0.35, -0.55, 0.66, 2], [0.95, -0.28, 0.44, 1], [0.05, -0.95, 0.4, 3]]];
const GCLUMP = [[-12, 18, -0.22], [-9, 26, -0.12], [-6, 15, -0.3], [-3, 32, -0.04], [0, 22, 0.05], [2, 38, 0.02], [5, 19, 0.18], [8, 28, 0.1], [11, 16, 0.28], [13, 24, 0.2], [-1, 12, -0.15], [7, 13, 0.32]];
// [x, 's' shrub radius template | 'g' grass scale]
const NEART = [[-1320, 's', 22, 0], [-1270, 's', 16, 1], [-1150, 'g', 1], [-1020, 's', 28, 2], [-880, 'g', 0.8], [-760, 's', 20, 1], [-712, 's', 26, 0], [-560, 'g', 1.2], [-430, 's', 18, 2],
  [-300, 'g', 0.9], [-170, 's', 30, 0], [-118, 's', 19, 1], [20, 'g', 1], [150, 's', 24, 2], [290, 'g', 0.85], [420, 's', 21, 0], [470, 's', 27, 1], [600, 'g', 1.15], [700, 's', 17, 2],
  [840, 'g', 0.9], [960, 's', 32, 0], [1016, 's', 20, 2], [1120, 'g', 1], [1240, 's', 23, 1], [1380, 'g', 0.8], [1510, 's', 29, 0], [1566, 's', 18, 1], [1680, 'g', 1.2], [1800, 's', 22, 2],
  [1940, 'g', 0.9], [2080, 's', 26, 1], [2136, 's', 17, 0], [2260, 'g', 1], [2390, 's', 31, 2], [2520, 'g', 0.85], [2650, 's', 20, 0], [2702, 's', 25, 1], [2850, 'g', 1.1], [2980, 's', 19, 2],
  [3120, 'g', 0.9], [3260, 's', 28, 0], [3318, 's', 21, 2], [3450, 'g', 1], [3580, 's', 24, 1], [3720, 'g', 1.2], [3850, 's', 30, 2], [3906, 's', 18, 0], [4050, 'g', 0.9], [4180, 's', 23, 1], [4300, 'g', 1]];
// turf: rows of small grass tufts below a surface line. Row: [depth, spacing, phase, tuft height, colour].
// Each tuft takes one of three authored shapes; x and depth are staggered by fixed tables so rows never read as lines.
const TUFTS = [
  [[-1.7, 0.7, -0.35], [-0.7, 0.95, -0.12], [0.2, 1, 0.06], [1.1, 0.8, 0.24], [1.9, 0.6, 0.4]],
  [[-1.2, 0.8, -0.28], [-0.2, 1, -0.05], [0.9, 0.75, 0.2]],
  [[-2.2, 0.55, -0.45], [-1.3, 0.85, -0.2], [-0.3, 0.7, -0.05], [0.5, 1, 0.1], [1.4, 0.65, 0.3], [2.3, 0.5, 0.5]]];
const TUFTV = [[1, 0], [0.8, 0.12], [1.15, -0.08], [0.9, -0.15], [1.05, 0.1], [0.75, 0], [1.2, 0.05]];
const JIT = [0, 0.31, -0.22, 0.4, -0.35, 0.12, -0.08, 0.27, -0.4, 0.18, -0.15, 0.36, -0.28, 0.05];
const JD = [0, -0.6, 0.45, -0.2, 0.8, -0.45, 0.25, -0.85, 0.6, -0.1, 0.35, -0.7, 0.1, 0.5, -0.35, 0.7, -0.5];
function turf(g, x0, x1, rows, yAt, skip) {
  for (let ri = 0; ri < rows.length; ri++) {
    const [d, sp, ph, th, col] = rows[ri], gap = ((rows[ri + 1] || rows[ri])[0] - (rows[ri - 1] || rows[ri])[0]) * 0.3;
    g.strokeStyle = col; g.lineWidth = 0.7 + d * 0.004; g.lineCap = 'round'; g.beginPath();
    for (let j = Math.floor(x0 / sp) - 1; j * sp < x1 + sp; j++) {
      const jm = ((j % 1001) + 1001) % 1001, x = (j + ph + JIT[(jm + ri * 5) % 14] * 1.2) * sp; if (skip && skip(x)) continue;
      const [hs, lean] = TUFTV[(jm + ri * 3) % 7], y = yAt(x) + d + JD[(jm * 3 + ri) % 17] * gap, h = th * hs, w = 1 + d * 0.012;
      for (const [dx, k, a] of TUFTS[(jm + ri) % 3]) { const bx = x + dx * w, l = h * k, aa = a + lean; g.moveTo(bx, y); g.quadraticCurveTo(bx + Math.sin(aa) * l * 0.4, y - l * 0.6, bx + Math.sin(aa) * l, y - Math.cos(aa) * l); }
    }
    g.stroke();
  }
}
const NEAR_TURF = [[4, 9, 0, 5, 'rgba(150,160,80,0.4)'], [11, 12, 0.5, 6, 'rgba(70,95,40,0.45)'], [22, 16, 0.25, 7, 'rgba(70,95,40,0.4)'], [36, 21, 0.7, 8, 'rgba(60,82,34,0.38)']];
{ const p = 0.8, B = baseY(p);
  BG.near = new TileLayer({ p, resMul: 1, maxRes: 9, T: 256, maxTiles: 90, maxPx: 18e6, bounds: [-1500, B - 160, 4500, 1800], draw(g, r) {
    const yAt = x => B + 2 - hillY('n', x);
    bandFill(g, r, B + 2, x => hillY('n', x), hz('#78924a', 0.06), hz('#5b7637', 0.03));
    crestRim(g, r, yAt, hz('#a3b76e', 0.06));
    const C = { dk: hz('#243c21', 0.05), mid: hz('#34532a', 0.05), lit: hz('#4c6f2f', 0.06), sun: hz('#62813a', 0.07) };
    for (const [x, kind, sz, tp] of NEART) {
      if (x < r.x0 - 120 || x > r.x1 + 120) continue; const by = yAt(x);
      if (kind === 's') {
        g.fillStyle = 'rgba(25,40,18,0.25)'; g.beginPath(); g.ellipse(x + 4, by + 3, sz * 1.2, 3, 0, 0, TAU); g.fill();
        g.save(); g.beginPath(); g.rect(x - sz * 2, by - sz * 3, sz * 4, sz * 3 + 2.5); g.clip();
        leafMass(g, SHRUB_T[tp].map(([u, v, k, t]) => [x + u * sz, by + 2 + v * sz, k * sz, t]), C, { n: 8, leaf: 3.6 }); g.restore();
      } else {
        g.strokeStyle = hz('#5d7833', 0.06); g.lineWidth = 1.1; g.beginPath();
        for (const [dx, h, a] of GCLUMP) { const bx = x + dx * sz, hh = h * sz; g.moveTo(bx, by + 2); g.quadraticCurveTo(bx + Math.sin(a) * hh * 0.5, by - hh * 0.6, bx + Math.sin(a) * hh, by - hh); }
        g.stroke();
      }
    }
    turf(g, r.x0, r.x1, NEAR_TURF, yAt);
  } });
}
// time-of-day haze that sits on each band of distance, tinted by the sky
function fogBand(ctx, p, a) {
  if (STORY.on) return; // the storybook keeps depth with paper and shadow, not haze
  const v = View, s = W.sky || skyAt(W.dayT); const yoff = -W.cy0 * (1 - p);
  const zp = layerZoom(p), sy = (baseY(p) + yoff - v.cy * p) * zp + v.sh / 2, h = Math.max(60, 260 * zp * p + 40);
  const col = mixRgb(s.bot, s.top, 0.15); const k = a * (1 - W.night * 0.5);
  ctx.setTransform(v.dpr, 0, 0, v.dpr, 0, 0);
  const g = ctx.createLinearGradient(0, sy - h, 0, sy + h * 0.5); g.addColorStop(0, rgbStr(col, 0)); g.addColorStop(0.75, rgbStr(col, k)); g.addColorStop(1, rgbStr(col, k * 0.5));
  ctx.fillStyle = g; ctx.fillRect(0, sy - h, v.sw, h * 1.5);
}

// ---------- main static layer ----------
// the walnut's crown: a few big cloud-clump pads sitting on the limbs, each built of overlapping lobes (tone 0 = only the
// shaded sheet, 1 = the middle sheet over it, 2 = the lit sheet on top). Sizes vary and the biggest are off centre, so
// the dome is never symmetric. Every limb tip ends inside a pad.
const WPAD = (cx, cy, R, L) => L.map(([u, v, k, t]) => [cx + u * R, cy + v * R, k * R, t]);
const CANOPY = [
  WPAD(560, 350, 112, [[0, 0, 1, 2], [-0.62, 0.42, 0.66, 1], [0.66, 0.28, 0.72, 1], [0.12, 0.62, 0.6, 0], [-0.5, -0.36, 0.5, 2], [0.86, 0.66, 0.42, 0]]), // top left, the biggest
  WPAD(786, 298, 84, [[0, 0, 1, 2], [0.72, 0.34, 0.62, 1], [-0.58, 0.46, 0.58, 1], [0.2, 0.6, 0.56, 0], [0.42, -0.4, 0.5, 2], [-0.98, 0.5, 0.48, 1]]), // crown top, right of the leader
  WPAD(926, 452, 100, [[0, 0, 1, 2], [-0.66, 0.36, 0.6, 1], [0.6, 0.5, 0.64, 1], [-0.1, 0.62, 0.58, 0], [-0.44, -0.46, 0.46, 2], [0.7, -0.12, 0.5, 1]]), // right shoulder
  WPAD(398, 494, 86, [[0, 0, 1, 2], [-0.6, 0.4, 0.62, 1], [0.66, 0.42, 0.56, 1], [0.1, 0.64, 0.5, 0], [0.4, -0.42, 0.5, 2]]), // left shoulder
  WPAD(662, 514, 96, [[0, 0, 1, 2], [-0.56, 0.38, 0.66, 1], [0.62, 0.34, 0.6, 1], [0.08, 0.56, 0.6, 0], [0.92, -0.5, 0.56, 1]]), // the middle, behind the trunk
  WPAD(828, 626, 84, [[0, 0, 1, 1], [0.6, 0.36, 0.6, 1], [-0.64, 0.3, 0.56, 0], [0.12, 0.52, 0.62, 0], [-0.3, -0.42, 0.5, 2]]), // under the right shoulder, round the nest
  WPAD(512, 634, 80, [[0, 0, 1, 1], [-0.58, 0.32, 0.62, 1], [0.6, 0.4, 0.54, 0], [-0.1, 0.5, 0.6, 0]]), // under the left shoulder
  WPAD(1034, 650, 74, [[0, -0.74, 1, 2], [0.46, 0.86, 0.94, 1], [-0.42, 0.16, 0.82, 1], [0.6, 0.06, 0.7, 2], [-0.2, 1.06, 0.6, 0]]), // the right flank, over two limb tips
  WPAD(328, 652, 70, [[0, -0.74, 1, 2], [-0.44, 0.88, 0.96, 1], [0.5, 0.2, 0.84, 1], [-0.62, 0.0, 0.66, 2], [0.24, 1.08, 0.58, 0]])]; // the left flank, over two limb tips
// the backing card: one dark sheet behind the whole crown (the pads' lobes, a little dilated, plus a filler or two for
// the shaded hollows), so nothing of the meadow shows through between the pads
const CANOPY_BACK = [[672, 640, 60, 0], [760, 410, 50, 0]];
// and the card's core: a smooth outline through the pads' middles (clockwise, like the lobes, so it unions with them)
const CANOPY_CORE = [[560, 350], [786, 298], [926, 452], [1034, 596], [1066, 712], [828, 690], [672, 690], [512, 690], [300, 714], [328, 600], [398, 494]];
const CANOPY_BACK_C = { dk: '#192b17', mid: '#253f20', lit: '#36552a', sun: '#4d6c33', hi: '#5f7c3a' };
const CANOPY_C = { dk: '#22381e', mid: '#36542a', lit: '#557731', sun: '#7c9640', hi: '#a3ad57' };
const CANOPY_BOX = CANOPY.map(c => { let a = 1e9, b = -1e9, d = 1e9, e = -1e9; for (const [x, y, r] of c) { a = Math.min(a, x - r - 12); b = Math.max(b, x + r + 12); d = Math.min(d, y - r - 12); e = Math.max(e, y + r + 12); } return [a, d, b, e]; });
// leaves along each twig: [position along the twig, side, length, tone]
const SPRAY = [[0.3, -1, 8, 1], [0.42, 1, 9, 2], [0.54, -1, 10, 1], [0.64, 1, 9, 3], [0.74, -1, 11, 2], [0.84, 1, 10, 1], [0.92, -1, 9, 3], [0.97, 1, 8, 2]];
// ferns: [x, frond length]; each clump has four fronds fanned by this authored spread
const FERNS = [[40, 62], [110, 48], [175, 70], [250, 44], [330, 52], [2668, 58], [2720, 40], [3172, 46], [3260, 54], [3360, 60], [3420, 44], [3500, 66], [3600, 50], [3680, 72], [3760, 56]];
const FERN_FAN = [[-0.68, 0.78], [-0.22, 1], [0.24, 0.92], [0.7, 0.7]];
// ground: turf rows, little stones half buried further down, and hand-placed details
const GROUND_TURF = [[3, 6, 0, 7, 'rgba(196,198,110,0.4)'], [7, 7, 0.5, 8, 'rgba(120,150,60,0.48)'], [12, 8, 0.25, 8, 'rgba(110,140,56,0.4)'], [19, 9, 0.75, 9, 'rgba(40,60,25,0.3)'],
  [28, 11, 0.1, 10, 'rgba(100,128,50,0.24)'], [40, 13, 0.6, 10, 'rgba(36,54,22,0.22)'], [56, 15, 0.35, 11, 'rgba(100,128,50,0.16)'], [76, 18, 0.85, 12, 'rgba(36,54,22,0.18)'],
  [102, 21, 0.2, 13, 'rgba(36,54,22,0.15)'], [134, 25, 0.55, 14, 'rgba(90,116,46,0.1)'], [176, 30, 0.9, 15, 'rgba(28,42,16,0.14)']];
// broad, soft tonal patches across the meadow floor: [x, depth, half-width, half-height, light?]
const PATCHES = [[90, 40, 70, 12, 1], [260, 90, 110, 20, 0], [420, 30, 80, 10, 1], [600, 140, 140, 26, 0], [780, 55, 90, 14, 1], [930, 110, 120, 22, 0], [1080, 35, 70, 10, 1],
  [1230, 170, 160, 30, 0], [1380, 70, 100, 16, 1], [1540, 120, 110, 22, 0], [2470, 60, 80, 14, 1], [2600, 150, 140, 28, 0], [2760, 40, 90, 12, 1], [2920, 100, 120, 20, 0],
  [3070, 50, 80, 12, 1], [3220, 180, 150, 30, 0], [3380, 80, 100, 16, 1], [3540, 130, 120, 24, 0], [3700, 45, 80, 12, 1], [180, 210, 160, 34, 1], [1000, 230, 180, 36, 1],
  [2700, 240, 180, 36, 1], [3450, 220, 160, 34, 1], [1700, 260, 200, 40, 1], [2100, 280, 220, 40, 0]];
const BURIED = [[120, 60, 3], [340, 120, 4], [520, 80, 2.5], [760, 160, 4.5], [930, 70, 3], [1150, 110, 3.5], [1390, 60, 2.5], [1560, 140, 4], [2450, 90, 3], [2620, 170, 5], [2880, 75, 3],
  [3080, 130, 4], [3290, 95, 3], [3480, 160, 4.5], [3700, 80, 3], [205, 200, 5], [1010, 210, 5.5], [2700, 230, 6], [3350, 220, 5], [620, 250, 6]];
const DETAILS = [[52, 10, 'clov'], [118, 20, 'peb'], [176, 8, 'seed'], [240, 26, 'clov'], [300, 12, 'twig'], [372, 6, 'clov'], [418, 14, 'peb'], [455, 4, 'twig'], [512, 22, 'clov'], [548, 9, 'seed'],
  [586, 30, 'peb'], [730, 7, 'twig'], [768, 18, 'clov'], [812, 5, 'peb'], [868, 26, 'moss'], [905, 11, 'seed'], [1046, 6, 'clov'], [1088, 20, 'peb'], [1131, 8, 'moss'], [1174, 34, 'clov'],
  [1218, 5, 'seed'], [1371, 12, 'peb'], [1402, 28, 'clov'], [1566, 9, 'twig'], [1604, 24, 'clov'], [1650, 5, 'peb'], [2412, 22, 'moss'], [2446, 10, 'clov'], [2528, 6, 'seed'], [2571, 18, 'peb'],
  [2612, 8, 'clov'], [2655, 30, 'twig'], [2702, 12, 'peb'], [2744, 5, 'clov'], [2806, 24, 'moss'], [2858, 9, 'seed'], [2912, 16, 'clov'], [2967, 6, 'peb'], [3018, 28, 'clov'], [3066, 11, 'twig'],
  [3110, 20, 'peb'], [3164, 7, 'clov'], [3238, 14, 'seed'], [3272, 26, 'peb'], [3318, 9, 'clov'], [3376, 18, 'moss'], [3420, 6, 'peb'], [3468, 30, 'clov'], [3512, 12, 'twig'], [3560, 8, 'seed'],
  [3604, 20, 'clov'], [3650, 5, 'peb'], [3700, 16, 'clov'], [3750, 10, 'moss'],
  [260, 60, 'peb'], [640, 90, 'clov'], [980, 70, 'peb'], [1320, 120, 'clov'], [1560, 80, 'peb'], [2480, 100, 'clov'], [2760, 140, 'peb'], [3050, 70, 'clov'], [3330, 110, 'peb'], [3640, 80, 'clov'],
  [430, 46, 'moss'], [890, 52, 'twig'], [1230, 64, 'seed'], [2560, 48, 'twig'], [2990, 58, 'moss'], [3530, 44, 'seed']];
// fallen walnut leaves around the tree: [x, depth, angle, colour]
const LITTER = [[470, 6, 0.4, 0], [498, 14, 2.1, 1], [523, 4, 4.0, 2], [556, 19, 1.2, 0], [588, 8, 5.3, 1], [611, 26, 3.0, 2], [700, 10, 0.9, 1], [724, 3, 2.6, 0], [751, 16, 4.4, 2],
  [779, 7, 1.7, 1], [806, 22, 5.9, 0], [834, 12, 3.4, 2], [420, 24, 2.9, 1], [392, 9, 0.2, 0], [860, 5, 1.1, 1], [540, 36, 4.8, 0], [690, 42, 2.3, 2], [760, 50, 0.7, 1], [600, 60, 3.6, 0],
  [480, 48, 5.5, 2], [900, 30, 2.7, 0], [350, 40, 1.5, 2], [655, 14, 5.0, 2], [440, 3, 3.8, 1]];
const LITTER_C = ['rgba(160,110,50,0.6)', 'rgba(190,150,60,0.55)', 'rgba(120,70,40,0.55)'];
function groundDetail(g, x, d, kind) {
  const y = groundAt(x) + 2 + d, s = 1 + d / 90, k = clamp(1 - d / 260, 0.35, 1);
  if (kind === 'peb') { for (const [dx, dy, r] of [[0, 0, 1.6], [2.6, 0.8, 1], [-2.2, 0.6, 0.9]]) { const rr = r * s, xx = x + dx * s, yy = y + dy * s; g.fillStyle = `rgba(20,18,12,${0.25 * k})`; g.beginPath(); g.ellipse(xx + 0.4, yy + rr * 0.45, rr * 1.2, rr * 0.45, 0, 0, TAU); g.fill(); g.fillStyle = `rgba(160,152,136,${0.9 * k})`; g.beginPath(); g.ellipse(xx, yy, rr * 1.1, rr * 0.75, 0, 0, TAU); g.fill(); g.fillStyle = `rgba(255,252,240,${0.45 * k})`; g.beginPath(); g.arc(xx - rr * 0.35, yy - rr * 0.3, rr * 0.3, 0, TAU); g.fill(); } }
  else if (kind === 'clov') { for (const [dx, dy] of [[0, 0], [4, 1.2], [-3.5, 1]]) { const rr = 1.3 * s, xx = x + dx * s, yy = y + dy * s; g.fillStyle = `rgba(${dx ? 98 : 78},${dx ? 138 : 118},${dx ? 56 : 46},${0.85 * k})`; g.beginPath(); for (let q = 0; q < 3; q++) { const a = q / 3 * TAU + dx; g.moveTo(xx + Math.cos(a) * rr * 0.75 + rr * 0.62, yy + Math.sin(a) * rr * 0.4); g.arc(xx + Math.cos(a) * rr * 0.75, yy + Math.sin(a) * rr * 0.4, rr * 0.62, 0, TAU); } g.fill(); g.fillStyle = `rgba(210,225,170,${0.3 * k})`; g.beginPath(); g.arc(xx, yy - rr * 0.2, rr * 0.25, 0, TAU); g.fill(); } }
  else if (kind === 'twig') { const L = 9 * s; g.strokeStyle = `rgba(92,70,48,${0.8 * k})`; g.lineWidth = 0.9 * s; g.lineCap = 'round'; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + L * 0.5, y - 0.8, x + L, y + 1); g.moveTo(x + L * 0.55, y - 0.3); g.lineTo(x + L * 0.75, y - 2.2 * s); g.stroke(); }
  else if (kind === 'moss') { g.fillStyle = `rgba(100,136,58,${0.6 * k})`; g.beginPath(); lobe(g, x, y, 5 * s, 1.8 * s, 7, x | 0); g.fill(); g.fillStyle = `rgba(150,176,80,${0.5 * k})`; g.beginPath(); lobe(g, x + 1, y - 0.6, 2.6 * s, 1 * s, 6, 2); g.fill(); }
  else { for (const [dx, h] of [[0, 5], [2.2, 3.6]]) { const xx = x + dx * s, hh = h * s; g.strokeStyle = `rgba(180,186,110,${0.55 * k})`; g.lineWidth = 0.45 * s; g.beginPath(); g.moveTo(xx, y); g.lineTo(xx + 0.4 * s, y - hh); g.stroke(); g.fillStyle = `rgba(214,206,150,${0.6 * k})`; g.beginPath(); g.ellipse(xx + 0.4 * s, y - hh, 0.6 * s, 1.2 * s, 0, 0, TAU); g.fill(); } }
}
function drawGroundTile(g, r) {
  const x0 = Math.max(0, r.x0 - 4), x1 = Math.min(W.w, r.x1 + 4);
  // earth body
  g.beginPath(); g.moveTo(x0, 1600);
  for (let x = x0; x <= x1; x += 3) g.lineTo(x, groundAt(x));
  g.lineTo(x1, groundAt(x1)); g.lineTo(x1, 1600); g.closePath();
  const gr = g.createLinearGradient(0, 1060, 0, 1500);
  gr.addColorStop(0, '#73893b'); gr.addColorStop(0.08, '#5b7631'); gr.addColorStop(0.22, '#455f28'); gr.addColorStop(0.45, '#33461e'); gr.addColorStop(0.75, '#243116'); gr.addColorStop(1, '#19220f');
  g.fillStyle = gr; g.fill();
  g.save(); g.clip();
  // pond bed: mud & sand
  if (x1 > W.pond.x0 - 100 && x0 < W.pond.x1 + 100) {
    g.beginPath(); for (let x = Math.max(x0, W.pond.x0 - 100); x <= Math.min(x1, W.pond.x1 + 100); x += 3) { const y = groundAt(x); x === Math.max(x0, W.pond.x0 - 100) ? g.moveTo(x, y) : g.lineTo(x, y); }
    g.lineWidth = 10; g.strokeStyle = 'rgba(70,60,40,0.35)'; g.stroke();
  }
  for (const [x, d, rr] of BURIED) { if (x < x0 - 10 || x > x1 + 10) continue; const y = groundAt(x) + 34 + d; g.fillStyle = `rgba(${90 + rr * 8},${82 + rr * 6},${66 + rr * 4},${0.28 - d / 1600})`; g.beginPath(); g.ellipse(x, y, rr * 1.4, rr, 0, 0, TAU); g.fill(); }
  for (const [x, d, w, h, lt] of PATCHES) {
    if (x + w < x0 || x - w > x1) continue; const y = groundAt(x) + d, gr = g.createRadialGradient(x, y, 0, x, y, w);
    gr.addColorStop(0, lt ? 'rgba(150,170,80,0.13)' : 'rgba(20,30,12,0.14)'); gr.addColorStop(1, lt ? 'rgba(150,170,80,0)' : 'rgba(20,30,12,0)');
    g.save(); g.translate(x, y); g.scale(1, h / w); g.translate(-x, -y); g.fillStyle = gr; g.beginPath(); g.arc(x, y, w, 0, TAU); g.fill(); g.restore();
  }
  turf(g, x0, x1, GROUND_TURF, x => groundAt(x), x => isWater(x) || isWater(x + 3));
  for (const [x, d, a, c] of LITTER) { if (x < x0 - 10 || x > x1 + 10) continue; g.fillStyle = LITTER_C[c]; g.beginPath(); leafShape(g, x, groundAt(x) + d + 2, 7, 2.6, a); g.fill(); }
  for (const [x, d, kind] of DETAILS) { if (x < x0 - 12 || x > x1 + 12 || isWater(x) || isWater(x + 8)) continue; groundDetail(g, x, d, kind); }
  // dark falloff toward the viewer
  const df = g.createLinearGradient(0, 1150, 0, 1500); df.addColorStop(0, 'rgba(8,10,6,0)'); df.addColorStop(1, 'rgba(8,10,6,0.35)'); g.fillStyle = df; g.fillRect(x0, 1100, x1 - x0, 500);
  g.restore();
  // soft shade where the grass roots into the soil (the blades drawn on top grow out of it)
  g.beginPath(); for (let x = x0; x <= x1; x += 3) { const y = groundAt(x) + 3.5; x === x0 ? g.moveTo(x, y) : g.lineTo(x, y); }
  g.strokeStyle = 'rgba(22,34,12,0.16)'; g.lineWidth = 6; g.stroke(); g.strokeStyle = 'rgba(22,34,12,0.12)'; g.lineWidth = 2.5; g.stroke();
}
// The crown moves with the wind, so it is not baked into the static tiles. The static layer keeps only the shaded
// interior and the trunk; the sprays are cached as separate sprites drawn each frame with their own sway, and the
// rigid limbs (the bird's perches) sit in their own tile layer drawn between them.
function drawTreeBack(g, r) {
  if (r.y0 < 800) { if (STORY.on) { if (walnutBare()) { drawTrunk(g); return; } /* (bare in winter: no backing card, 06d) */
      const P = new Path2D(), lk = SART.leaf; if (lk > 0.75) pathClosed(P, CANOPY_CORE, 0.8); for (const [x, y, rr] of [...CANOPY.map(c => crownLobes(c)).flat(), ...(lk > 0.75 ? CANOPY_BACK : [])]) { const k = rr * 1.12; P.moveTo(x + k, y); P.ellipse(x, y, k, k * 0.88, 0, 0, TAU); } pfill(g, P, CANOPY_BACK_C.dk, 0.7); }
    else leafMass(g, CANOPY_BACK, CANOPY_BACK_C, { n: 10, leaf: 8.5 }); }
  drawTrunk(g);
}
function drawTrunk(g) {
  barkFill(g, TREE.limbs[0].pts, TREE.limbs[0].w, 0, 0.12);
  g.fillStyle = STORY.on ? '#6e4658' : '#1a120c'; g.beginPath(); g.ellipse(653, 905, 9, 14, 0.05, 0, TAU); g.fill(); // knot hollow
  g.strokeStyle = STORY.on ? '#dcaa90' : 'rgba(160,130,95,0.6)'; g.lineWidth = 2.5; g.beginPath(); g.ellipse(653, 905, 11, 16, 0.05, 0, TAU); g.stroke();
}
const LIMBS = new TileLayer({ p: 1, resMul: 1, maxRes: 9, T: 256, maxTiles: 40, maxPx: 10e6, bounds: [250, 270, 1110, 1112],
  draw(g, r) {
    // the trunk's foot stays in the static layer, under the soil line: this layer's trunk stops at the ground, so its
    // lower edge (and the shadow it casts) is the ground line itself, not a seam across the bark
    g.save(); g.beginPath(); g.moveTo(r.x0 - 2, r.y0 - 2); g.lineTo(r.x1 + 2, r.y0 - 2); for (let x = r.x1 + 2; x >= r.x0 - 6; x -= 4) g.lineTo(x, Math.min(r.y1 + 2, groundAt(x) + 1)); g.closePath(); g.clip();
    const limbs = TREE.limbs, bare = STORY.on && walnutBare();
    if (bare) walnutTwigs(g); /* (bare in winter: its twig sprigs show, 06d) */
    for (let i = 1; i < limbs.length; i++) { const l = limbs[i];
      if (STORY.on && !l.perch && i > 1 && !bare) { barkFill(g, l.pts.slice(0, -1), l.w.slice(0, -2).concat([3]), i, 1); continue; } // the leader (no perch) ends inside the crown, not poking past it
      barkFill(g, l.pts, l.w, i, 1); if (STORY.on) limbTip(g, l, 15, CANOPY_C); } /* (a tuft of leaves at each branch's end; bare, a fork of twigs) */
    if (STORY.on && SART.snow > 0.05) treeSnow(g, limbs); /* (snow along the limbs' upper edges) */
    if (!STORY.on) for (const t of TREE.twigs) { g.beginPath(); taperPath(g, t.pts, t.w0, t.w1); g.fillStyle = '#4e3f33'; g.fill(); } // (the storybook has no bare twigs)
    drawTrunk(g); g.restore();
  } });
// leaves along one twig, and a small mass at its tip
function drawSpray(g, t) {
  const n = t.pts.length, e = t.pts[n - 1], q = t.pts[n - 2], a = Math.atan2(e[1] - q[1], e[0] - q[0]);
  const P = [new Path2D(), new Path2D(), new Path2D(), new Path2D()];
  SPRAY.forEach(([u, side, len, tone], i) => {
    if (STORY.on && i % 2) return; // the storybook's sprays are simpler
    const k = Math.min(n - 2, Math.floor(u * (n - 1))), f = u * (n - 1) - k, x = lerp(t.pts[k][0], t.pts[k + 1][0], f), y = lerp(t.pts[k][1], t.pts[k + 1][1], f);
    leafShape(P[tone], x, y, len, len * 0.32, a + side * (0.7 + (i % 3) * 0.18));
  });
  g.fillStyle = CANOPY_C.lit; g.fill(P[1]); g.fillStyle = CANOPY_C.sun; g.fill(P[2]); g.fillStyle = CANOPY_C.hi; g.fill(P[3]);
  if (STORY.on) return; // (the storybook's twigs end in leaves, not another little clump)
  const cx = e[0] + Math.cos(a) * 6, cy = e[1] + Math.sin(a) * 6 - 2;
  leafMass(g, [[cx - 4, cy + 3, 7, 1], [cx + 2, cy - 1, 9, 3]], CANOPY_C, { n: 8, leaf: 6 });
}
// sprites: one per leaf cluster (behind the limbs) and one per twig spray (in front). Each pivots near where it is held,
// and has a damped spring so a landing bird or a passing wingbeat can set it shaking.
const CROWN = { spr: [], cache: new Map(), px: 0, renders: 0 };
{
  const core = [660, 560];
  CANOPY.forEach((c, i) => { const b = CANOPY_BOX[i], cx = (b[0] + b[2]) / 2, cy = (b[1] + b[3]) / 2;
    CROWN.spr.push({ id: 'm' + i, front: false, box: [b[0] - 4, b[1] - 4, b[2] + 4, b[3] + 4], piv: [lerp(cx, core[0], 0.45), lerp(cy, core[1], 0.45)], amp: 0.75, ph: i * 1.7, f: 1.15 + (i % 4) * 0.17, j: 0, jv: 0, draw: g => leafMass(g, STORY.on ? crownLobes(c) : c, CANOPY_C, { n: 10, leaf: 9 }) }); }); /* (the season's leaf: 06d) */
  TREE.twigs.forEach((t, i) => { let a = 1e9, b = -1e9, d = 1e9, e = -1e9; for (const [x, y] of t.pts) { a = Math.min(a, x); b = Math.max(b, x); d = Math.min(d, y); e = Math.max(e, y); }
    CROWN.spr.push({ id: 't' + i, front: true, legacy: true, box: [a - 24, d - 24, b + 24, e + 24], piv: t.pts[0], amp: 2.3, ph: i * 2.3 + 0.5, f: 1.8 + (i % 3) * 0.23, j: 0, jv: 0, draw: g => drawSpray(g, t) }); });
}
function crownSprite(sp, res) {
  const key = sp.id + ',' + res; let e = CROWN.cache.get(key);
  if (!e) {
    if (CROWN.renders > 2) { for (const r of RES_STEPS) { const f = CROWN.cache.get(sp.id + ',' + r); if (f && (!e || Math.abs(r - res) < Math.abs(e.r - res))) e = f; } if (e) { e.last = View.frame; return e; } }
    CROWN.renders++; const [x0, y0, x1, y1] = sp.box, c = makeCanvas((x1 - x0) * res, (y1 - y0) * res), g = c.getContext('2d');
    const drawM = (gg, m) => { gg.setTransform(c.width / (x1 - x0), 0, 0, c.height / (y1 - y0), m * res, m * res); gg.translate(-x0, -y0); sp.draw(STORY.on ? storyCtx(gg) : gg); };
    drawM(g, 0); if (STORY.on) storyCut(c, res, drawM, x0, y0, CUT_LEAF);
    e = { c, r: res, last: View.frame, key }; CROWN.cache.set(key, e); CROWN.px += c.width * c.height;
    if (CROWN.px > 24e6 * TILE_MEM) { const L = [...CROWN.cache.values()].filter(v => v.last < View.frame).sort((p, q) => p.last - q.last); for (const v of L) { if (CROWN.px <= 18e6 * TILE_MEM) break; CROWN.cache.delete(v.key); CROWN.px -= v.c.width * v.c.height; v.c.width = v.c.height = 0; } }
  }
  e.last = View.frame; return e;
}
// shake the leaves near (x, y): a bird landing on or leaving a branch, or brushing through
function jostleCrown(x, y, s) {
  for (const sp of CROWN.spr) { const [x0, y0, x1, y1] = sp.box, d = Math.hypot(clamp(x, x0, x1) - x, clamp(y, y0, y1) - y); if (d < 40) sp.jv += s * (1 - d / 40) * (sp.front ? 1.6 : 1) * (sp.id.length % 2 ? 1 : -1) * 0.06; }
}
// the crown is composited (back sprays, limbs, front sprays) into one buffer covering it on screen. The buffer is
// rebuilt when the camera moves, when a tile or sprite is still loading, and otherwise every second or third frame
// (the sway is slow), so most frames cost a single blit.
const CROWN_BOX = [228, 168, 1172, 1112];
let crownC = null, crownG = null, crownKey = '', crownN = 0, crownPend = false;
function drawCrown(ctx) {
  const v = View, cv = ctx.canvas; if (v.cx - v.hw > 1180 || v.cx + v.hw < 220 || v.cy - v.hh > 1120) return;
  const t = W.t, w = windAt(660), gu = W.gust, dt = W.fdt || 0.016;
  for (const sp of CROWN.spr) { // springs for knocks: a landing bird, or wingbeats brushing through
    const [x0, y0, x1, y1] = sp.box;
    for (const p of pushers) if (p.x > x0 - p.r && p.x < x1 + p.r && p.y > y0 - p.r && p.y < y1 + p.r) sp.jv += p.s * 0.0006 * (p.x < sp.piv[0] ? 1 : -1);
    sp.jv += (-sp.j * 60 - sp.jv * 5) * dt; sp.j += sp.jv * dt;
  }
  const D = v.dpr, X = x => ((x - v.cx) * v.z + v.sw / 2) * D, Y = y => ((y - v.cy) * v.z + v.sh / 2) * D;
  const bx0 = Math.max(0, Math.floor(X(CROWN_BOX[0]))), by0 = Math.max(0, Math.floor(Y(CROWN_BOX[1]))), bx1 = Math.min(cv.width, Math.ceil(X(CROWN_BOX[2]))), by1 = Math.min(cv.height, Math.ceil(Y(CROWN_BOX[3])));
  if (bx1 <= bx0 || by1 <= by0) return;
  const bw = bx1 - bx0, bh = by1 - by0;
  if (!crownC || crownC.width < bw || crownC.height < bh) { const up = (n, m) => Math.min(m, Math.ceil(n * 1.25 / 64) * 64), w = up(Math.max(bw, crownC ? crownC.width : 0), cv.width), h = up(Math.max(bh, crownC ? crownC.height : 0), cv.height); if (crownC) crownC.width = crownC.height = 0; crownC = makeCanvas(w, h); crownG = crownC.getContext('2d'); crownKey = ''; } /* (it grows with room to spare, never past the screen: zooming in grew it a little every frame, a new screen-sized sheet each time) */
  const key = v.cx.toFixed(2) + ',' + v.cy.toFixed(2) + ',' + v.z.toFixed(4) + ',' + D + ',' + bx0 + ',' + by0 + ',' + bw + ',' + bh;
  const every = typeof Q !== 'undefined' && Q.ft > 15 ? 3 : 2;
  if (key !== crownKey || crownPend || ++crownN >= every) {
    crownN = 0; crownKey = key; crownPend = false;
    const g = crownG, res = quantRes(v.z * D, 9), k = v.z * D; /* sharp at any zoom: never stretched */ CROWN.renders = v.frame < 3 ? -99 : 0;
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, bw, bh);
    const pass = (front) => {
      g.setTransform(1, 0, 0, 1, -bx0, -by0);
      for (const sp of CROWN.spr) {
        if (sp.front !== front || (sp.legacy && STORY.on) || (STORY.on && !sp.front && walnutBare())) continue; const [x0, y0, x1, y1] = sp.box; // (the storybook drops the twig sprays; a bare walnut has no crown)
        if (x1 < v.cx - v.hw - 10 || x0 > v.cx + v.hw + 10 || y1 < v.cy - v.hh - 10 || y0 > v.cy + v.hh + 10) continue;
        // wind sway: a slow lean plus a quicker flutter, each spray on its own rhythm, plus any knock
        const a = sp.amp * ((0.006 + 0.028 * w) * Math.sin(t * sp.f + sp.ph) + 0.008 * w * Math.sin(t * sp.f * 2.7 + sp.ph * 1.3) + 0.018 * gu * Math.sin(t * 3.1 + sp.ph * 2) + 0.012 * w) + sp.j;
        // the swing about the pivot, applied as a shift of the whole spray, snapped to device pixels (a plain blit is far cheaper than a rotated one)
        const e = crownSprite(sp, res), [px, py] = sp.piv, cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
        if (e.r !== res) crownPend = true;
        g.drawImage(e.c, Math.round(X(x0 - a * (cy - py))), Math.round(Y(y0 + a * (cx - px))), Math.round((x1 - x0) * k), Math.round((y1 - y0) * k));
      }
    };
    const SK = window.__skip || {}, tp = tilePending; tilePending = false;
    if (!SK.cback) pass(false);
    if (!SK.limbs) { LIMBS.offX = bx0; LIMBS.offY = by0; LIMBS.draw(g); LIMBS.offX = LIMBS.offY = 0; }
    if (!SK.cfront) pass(true);
    if (tilePending) crownPend = true; tilePending = tp || tilePending;
  }
  ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(crownC, 0, 0, bw, bh, bx0, by0, bw, bh); worldXform(ctx, 1);
}
// the walnut's root flare: [polyline, widths]
const ROOTS = [
  [[[628, 1083], [600, 1092], [574, 1100], [552, 1104], [534, 1107]], [26, 18, 12, 7, 3]],
  [[[634, 1085], [618, 1095], [606, 1102], [596, 1106], [590, 1108]], [22, 15, 10, 6, 3]],
  [[[652, 1083], [680, 1090], [708, 1096], [730, 1101], [752, 1105]], [26, 18, 12, 7, 3]],
  [[[656, 1085], [668, 1095], [680, 1101], [692, 1105], [700, 1107]], [20, 14, 9, 5, 3]],
  [[[642, 1088], [641, 1097], [639, 1103], [638, 1108]], [18, 12, 7, 4]]];
function drawRoots(g) { ROOTS.forEach(([pts, ws], i) => barkFill(g, pts, ws, i + 3, 0.6)); }
// stump: furrows [x offset, bend], moss pads [x, y, rx, ry] relative to the top centre
const STUMP_FUR = [[-32, -1.5], [-24, 2], [-15, -1], [-6, 1.5], [3, -2], [12, 1], [21, -1.5], [29, 2]];
const STUMP_MOSS = [[-31, 40, 4, 3], [-27, 52, 3, 2.5], [-33, 62, 4.5, 3], [-25, 70, 3, 2], [-30, 80, 3.5, 2.5], [-22, 34, 3, 2], [-35, 50, 2.5, 2]];
function drawStump(g) {
  const s = SCN.stump, x = s.x, w = s.w, gy = groundAt(x) + 1.5, top = s.top;
  g.beginPath(); g.moveTo(x - w / 2, top); g.lineTo(x - w / 2 - 6, gy); g.quadraticCurveTo(x, gy + 1.5, x + w / 2 + 7, gy); g.lineTo(x + w / 2, top); g.closePath();
  const gr = g.createLinearGradient(x - w / 2, 0, x + w / 2, 0); gr.addColorStop(0, PAL.barkDk); gr.addColorStop(0.6, PAL.bark); gr.addColorStop(1, PAL.barkLit); g.fillStyle = gr; g.fill();
  g.save(); g.clip(); g.strokeStyle = 'rgba(25,18,12,0.5)'; g.lineWidth = 1.2;
  for (const [dx, b] of STUMP_FUR) { const xx = x + dx; g.beginPath(); g.moveTo(xx, top); g.bezierCurveTo(xx + b, top + 25, xx - b, gy - 20, xx + b * 1.6 + dx * 0.12, gy); g.stroke(); }
  g.fillStyle = '#5a7130'; g.globalAlpha = 0.6; g.beginPath(); STUMP_MOSS.forEach(([dx, dy, rx, ry], i) => lobe(g, x + dx, top + dy, rx, ry, 6, i)); g.fill(); g.globalAlpha = 1;
  g.restore();
  // top face with rings
  g.fillStyle = '#b89a6e'; g.beginPath(); g.ellipse(x, top + 2, w / 2, 6, 0, 0, TAU); g.fill();
  g.strokeStyle = 'rgba(110,80,50,0.55)'; g.lineWidth = 0.8; for (let k = 1; k < 6; k++) { g.beginPath(); g.ellipse(x + 2, top + 2, w / 2 * k / 6, 6 * k / 6, 0, 0, TAU); g.stroke(); }
  g.strokeStyle = 'rgba(60,40,25,0.6)'; g.beginPath(); g.moveTo(x - 4, top + 1); g.lineTo(x - 20, top + 4); g.stroke();
}
// berry bush: woody stems and leaf masses (berries hang from Bush.anchors)
const BUSH_STEMS = [[[-6, 4], [-30, -60], [-82, -96]], [[0, 4], [-10, -70], [-34, -140]], [[4, 4], [20, -60], [36, -128]], [[8, 4], [44, -50], [88, -88]], [[-2, 4], [-46, -40], [-96, -50]], [[6, 4], [52, -30], [100, -46]], [[2, 4], [6, -80], [4, -150]]];
const BUSH_LOBES = [[-85, -33, 26, 1], [-60, -55, 40, 1], [0, -38, 40, 1], [65, -50, 34, 1], [85, -26, 24, 1], [-50, -85, 30, 2], [-25, -110, 44, 2], [25, -100, 42, 2], [-5, -140, 34, 3],
  [35, -135, 30, 3], [-45, -120, 28, 3]];
const BUSH_C = { dk: '#1f3520', mid: '#2f5229', lit: '#4c7834', sun: '#7ea044', hi: '#b4bf5a' };
function drawBushBody(g) {
  const b = SCN.bush;
  g.strokeStyle = STORY.on ? PAL.bark : '#4a3a2a'; g.lineWidth = 3; g.lineCap = 'round';
  for (const s of BUSH_STEMS) { g.beginPath();
    if (STORY.on) { const q = []; for (let i = 0; i <= 6; i++) { const t = i / 6, u = 1 - t; q.push([b.x + u * u * s[0][0] + 2 * u * t * s[1][0] + t * t * s[2][0], b.y + u * u * s[0][1] + 2 * u * t * s[1][1] + t * t * s[2][1]]); } taperPath(g, q, 5, 2); g.fillStyle = PAL.bark; g.fill(); continue; } // (paper stems: cut, not drawn)
    g.moveTo(b.x + s[0][0], b.y + s[0][1]); g.quadraticCurveTo(b.x + s[1][0], b.y + s[1][1], b.x + s[2][0], b.y + s[2][1]); g.stroke(); }
  leafMass(g, BUSH_LOBES.map(([dx, dy, r, t]) => [b.x + dx, b.y + dy, r, t]), BUSH_C, { n: 10, leaf: 7.5 });
}
// the anvil stone
function drawAnvil(g) {
  const gb = x => groundAt(x) + 1.5;
  stone(g, [[1416, gb(1416)], [1418, 1068], [1426, 1056], [1444, 1048], [1478, 1044], [1514, 1046], [1532, 1054], [1542, 1072], [1544, gb(1544)], [1510, gb(1510) + 1], [1450, gb(1450) + 1]], {
    litFace: [[1426, 1056], [1444, 1048], [1478, 1044], [1514, 1046], [1532, 1054], [1520, 1060], [1480, 1058], [1440, 1062]],
    shadeFace: [[1416, gb(1416)], [1418, 1068], [1426, 1062], [1432, 1080], [1428, gb(1428)]],
    cracks: [[[1470, 1060], [1474, 1072], [1470, 1084], [1476, 1098]], [[1506, 1062], [1512, 1076], [1509, 1090]]],
    moss: [[1450, 1050, 10, 3], [1496, 1047, 8, 2.5], [1530, 1060, 6, 3]], lichen: [[1462, 1075, 3, 0], [1522, 1080, 2.5, 1], [1440, 1090, 2, 0]] });
  g.fillStyle = 'rgba(230,220,195,0.25)'; g.beginPath(); g.ellipse(1478, 1048, 40, 4, 0, 0, TAU); g.fill();
}
// the pond's stones and the spring outcrop on the right bank
const SPRING_MOSS = [[2388, 1070, 3, 2], [2393, 1082, 4, 2.5], [2386, 1092, 3.5, 2], [2398, 1098, 5, 2.5], [2406, 1088, 3, 1.8], [2390, 1102, 4, 2], [2402, 1074, 2.5, 1.6], [2410, 1100, 3.5, 2]];
const PEBBLES = [[1566, 9, 5], [1584, 6, 4], [1612, 11, 6], [1628, 7, 4], [1556, 5, 3.5], [2404, 7, 4], [2522, 9, 5], [2566, 8, 5], [2590, 6, 4], [2606, 10, 5]];
function drawPondRocks(g) {
  const gb = (x, d = 1.5) => groundAt(x) + d;
  stone(g, [[1960, 1150], [1962, 1124], [1972, 1114], [1990, 1111], [2004, 1116], [2010, 1132], [2006, 1152]], {
    litFace: [[1972, 1114], [1990, 1111], [2004, 1116], [1996, 1120], [1978, 1121]], cracks: [[[1986, 1122], [1990, 1134], [1987, 1146]]], moss: [[1984, 1113, 7, 2]] });
  stone(g, [[1640, gb(1640, 6)], [1646, 1102], [1662, 1094], [1680, 1098], [1690, 1112], [1692, 1130]], {
    litFace: [[1646, 1102], [1662, 1094], [1680, 1098], [1676, 1104], [1658, 1104]], cracks: [[[1668, 1108], [1664, 1120], [1670, 1132]]], moss: [[1660, 1096, 8, 2.5], [1684, 1104, 5, 2]], lichen: [[1652, 1114, 2.5, 0]] });
  // spring outcrop: a boulder seated on the ground, a step stone half in the water, and a cleft where the spring wells out
  stone(g, [[2384, gb(2384)], [2381, 1086], [2387, 1063], [2400, 1047], [2420, 1038], [2446, 1035], [2468, 1040], [2484, 1054], [2494, 1078], [2497, gb(2497)], [2470, gb(2470, 2.5)], [2420, gb(2420, 2.5)]], {
    base: '#848072',
    litFace: [[2400, 1047], [2420, 1038], [2446, 1035], [2468, 1040], [2484, 1054], [2470, 1056], [2444, 1048], [2418, 1052], [2404, 1060]],
    shadeFace: [[2384, gb(2384)], [2381, 1086], [2387, 1063], [2393, 1072], [2392, 1092], [2398, gb(2398)]],
    cracks: [[[2440, 1060], [2446, 1074], [2442, 1088], [2448, 1100]], [[2470, 1066], [2478, 1080]]],
    moss: [[2420, 1040, 12, 3], [2456, 1037, 10, 2.5], [2482, 1058, 6, 3]], lichen: [[2430, 1070, 3, 0], [2462, 1086, 2.5, 1], [2410, 1094, 2, 0]] });
  stone(g, [[2475, gb(2475, 2)], [2478, 1090], [2490, 1082], [2506, 1084], [2514, 1094], [2512, gb(2512, 2)]], { litFace: [[2478, 1090], [2490, 1082], [2506, 1084], [2500, 1090], [2486, 1092]], moss: [[2494, 1083, 6, 2]] });
  stone(g, [[2354, 1132], [2357, 1114], [2366, 1104], [2380, 1100], [2393, 1103], [2399, 1112], [2397, 1124], [2378, 1130]], {
    base: '#7c7a70', litFace: [[2357, 1114], [2366, 1104], [2380, 1100], [2393, 1103], [2384, 1108], [2366, 1110]], moss: [[2372, 1103, 6, 2], [2394, 1106, 4, 2]] });
  // the cleft
  { const st = g.createRadialGradient(2391, 1066, 0, 2391, 1066, 14); st.addColorStop(0, 'rgba(30,34,30,0.45)'); st.addColorStop(1, 'rgba(30,34,30,0)'); g.fillStyle = st; g.beginPath(); g.ellipse(2390, 1070, 9, 15, 0.15, 0, TAU); g.fill(); }
  g.fillStyle = STORY.on ? '#9b7680' : '#211e1a'; g.beginPath(); g.moveTo(2397, 1053); g.lineTo(2394.5, 1058); g.lineTo(2395.5, 1060); g.lineTo(2392, 1065.5); g.lineTo(2391.2, 1064.8); g.lineTo(2393.6, 1059.5); g.lineTo(2392.8, 1058); g.closePath(); g.fill();
  g.strokeStyle = 'rgba(235,230,210,0.3)'; g.lineWidth = 0.5; g.beginPath(); g.moveTo(2397.4, 1053.5); g.lineTo(2395.2, 1058.2); g.lineTo(2396, 1060.2); g.lineTo(2392.6, 1066); g.stroke();
  // lush moss and ferns where the ground stays wet
  g.fillStyle = STORY.on ? PAL.moss : 'rgba(80,112,44,0.75)'; g.beginPath(); SPRING_MOSS.forEach(([x, y, rx, ry], i) => lobe(g, x, y, rx, ry, 6, i)); g.fill();
  g.fillStyle = STORY.on ? PAL.mossLit : 'rgba(120,150,60,0.7)'; g.beginPath(); SPRING_MOSS.forEach(([x, y, rx, ry], i) => lobe(g, x + rx * 0.2, y - ry * 0.3, rx * 0.5, ry * 0.5, 5, i + 3)); g.fill();
  for (const [fx, fy, a, L] of [[2492, 1103, -PI / 2 + 0.5, 30], [2499, 1104, -PI / 2 + 0.9, 24], [2404, 1106, -PI / 2 - 0.2, 20], [2464, 1037, -PI / 2 + 0.3, 18]]) fern(g, fx, fy, L, a, fx | 0, '#3f6029', '#7c9a3e');
  for (const [x, rx, ry] of PEBBLES) pebble(g, x, rx, ry);
}
// the fallen log: bark lines at fixed heights, moss pads along the top
const LOG_LINES = [[0.12, 0], [0.2, 0], [0.29, 1], [0.37, 0], [0.46, 0], [0.55, 0], [0.63, 1], [0.71, 0], [0.8, 0], [0.88, 0], [0.94, 0]];
const LOG_MOSS = [[2800, 14, 4], [2836, 10, 3], [2884, 18, 5], [2930, 9, 3], [2968, 16, 4], [3010, 12, 3.5], [3046, 20, 5], [3090, 10, 3], [3122, 14, 4]];
function drawLog(g) {
  const l = SCN.log;
  const top = x => logTop(x), bot = x => groundAt(x) + 1.5;
  g.beginPath(); g.moveTo(l.x0, bot(l.x0)); g.lineTo(l.x0 - 4, top(l.x0 + 14) + 10); g.lineTo(l.x0 + 6, top(l.x0 + 14) - 4); g.lineTo(l.x0 + 14, top(l.x0 + 14));
  for (let x = l.x0 + 14; x <= l.x1 - 6; x += 10) g.lineTo(x, top(x));
  g.lineTo(l.x1, top(l.x1 - 6) + 4); g.lineTo(l.x1 + 4, bot(l.x1) - 10); g.lineTo(l.x1, bot(l.x1));
  for (let x = l.x1; x >= l.x0; x -= 10) g.lineTo(x, bot(x)); g.closePath();
  const gr = g.createLinearGradient(0, top(2950) - 4, 0, bot(2950)); gr.addColorStop(0, '#a48a66'); gr.addColorStop(0.25, PAL.bark); gr.addColorStop(0.75, PAL.barkDk); gr.addColorStop(1, '#17110c'); g.fillStyle = gr; g.fill();
  g.save(); g.clip();
  g.lineWidth = 1.1;
  LOG_LINES.forEach(([f, lt], k) => {
    g.strokeStyle = lt ? 'rgba(210,190,150,0.18)' : 'rgba(25,18,12,0.5)'; g.setLineDash(FURROW_DASH[k % FURROW_DASH.length].map(v => v * 1.6)); g.lineDashOffset = k * 11;
    g.beginPath(); for (let x = l.x0; x <= l.x1; x += 8) { const y = lerp(top(clamp(x, l.x0 + 14, l.x1 - 6)), bot(x), f) + Math.sin(x * 0.07 + k * 1.3) * 0.9; x === l.x0 ? g.moveTo(x, y) : g.lineTo(x, y); } g.stroke();
  });
  g.setLineDash([]);
  // crevice
  g.fillStyle = '#120c08'; g.beginPath(); g.moveTo(2900, top(2900) + 22); g.quadraticCurveTo(2940, top(2940) + 18, 2985, top(2985) + 26); g.quadraticCurveTo(2940, top(2940) + 32, 2900, top(2900) + 22); g.fill();
  g.fillStyle = PAL.moss; g.globalAlpha = 0.8; g.beginPath(); LOG_MOSS.forEach(([x, w, h], i) => lobe(g, x, top(x) + 3, w, h, 8, i)); g.fill();
  g.fillStyle = PAL.mossLit; g.globalAlpha = 0.6; g.beginPath(); LOG_MOSS.forEach(([x, w, h], i) => lobe(g, x + w * 0.2, top(x) + 2, w * 0.5, h * 0.5, 6, i + 2)); g.fill(); g.globalAlpha = 1;
  g.restore();
  // end rings
  const ex = l.x1 - 2, ey = (top(l.x1 - 6) + bot(l.x1)) / 2;
  g.fillStyle = '#b39066'; g.beginPath(); g.ellipse(ex, ey, 9, (bot(l.x1) - top(l.x1 - 6)) / 2, 0, 0, TAU); g.fill();
  g.strokeStyle = 'rgba(100,70,40,0.6)'; g.lineWidth = 0.8; for (let k = 1; k < 5; k++) { g.beginPath(); g.ellipse(ex + 1, ey, 9 * k / 5, (bot(l.x1) - top(l.x1 - 6)) / 2 * k / 5, 0, 0, TAU); g.stroke(); }
  // bracket fungi
  for (const [fx, fo] of [[2830, 30], [2846, 22], [3060, 26]]) { const fy = top(fx) + fo; g.fillStyle = '#d9b77c'; g.beginPath(); g.ellipse(fx, fy, 13, 5, -0.1, PI, TAU); g.fill(); g.fillStyle = '#8a6a3e'; g.beginPath(); g.ellipse(fx, fy, 13, 2, -0.1, 0, PI); g.fill(); g.strokeStyle = 'rgba(120,85,45,0.6)'; g.lineWidth = 0.7; g.beginPath(); g.ellipse(fx, fy, 9, 3, -0.1, PI, TAU); g.stroke(); }
  // mushrooms at base
  for (const mx of [2790, 2803, 3120, 3172]) { const my = groundAt(mx); g.fillStyle = '#e8dcc6'; g.fillRect(mx - 1.3, my - 10, 2.6, 10); g.fillStyle = '#b8553a'; g.beginPath(); g.ellipse(mx, my - 10, 7, 5, 0, PI, TAU); g.fill(); g.fillStyle = '#f3e7d2'; g.beginPath(); g.arc(mx - 2, my - 12.5, 1, 0, TAU); g.arc(mx + 2.5, my - 11.5, 0.8, 0, TAU); g.fill(); }
}
const POST_WOB = [1.2, -0.8, 0.5, -1.4, 0.9, -0.3];
const POST_LICHEN = [[-4, 22], [5, 48], [-6, 71], [3, 90]];
function drawPost(g) {
  const x = SCN.post.x, top = SCN.post.top, gy = groundAt(x) + 1.5;
  g.beginPath(); g.moveTo(x - 12, top + 3); g.lineTo(x - 14, gy); g.lineTo(x + 13, gy); g.lineTo(x + 12, top + 3); g.lineTo(x, top - 1); g.closePath();
  const gr = g.createLinearGradient(x - 14, 0, x + 14, 0); gr.addColorStop(0, '#3a3028'); gr.addColorStop(0.6, '#6d5d4a'); gr.addColorStop(1, '#9a8668'); g.fillStyle = gr; g.fill();
  g.strokeStyle = 'rgba(20,15,10,0.45)'; g.lineWidth = 1;
  POST_WOB.forEach((w, i) => { const xx = x - 10 + i * 4; g.beginPath(); g.moveTo(xx, top + 4); g.lineTo(xx + w, gy); g.stroke(); });
  POST_LICHEN.forEach(([dx, dy], i) => lichen(g, x + dx, top + dy, 2.6, 0, i));
}
// dry-stone wall: rows of hand-sized stones, widths authored row by row; the rows step in from alternate ends
const WALL_ROWS = [[34, 28, 40, 30, 26, 44, 32, 36, 30], [30, 42, 27, 35, 38, 29, 33, 32, 30], [40, 31, 26, 37, 44, 28, 35, 30, 30], [28, 36, 41, 30, 27, 39, 34, 40, 30],
  [37, 29, 33, 44, 31, 26, 38, 36, 30], [31, 40, 28, 35, 42, 30, 27, 41, 30], [43, 27, 36, 31, 29, 40, 33, 35, 30], [29, 38, 34, 27, 41, 32, 36, 30, 30]];
const WALL_TONE = [0.95, 1.08, 0.9, 1.02, 1.12, 0.88, 1, 1.05, 0.93];
// ivy: [x, [dx, dy below the wall top] ...]
const IVY = [[3320, [[0, 0], [-3, 10], [1, 20], [-4, 31], [-1, 42], [-6, 54], [-2, 66], [-7, 78]]], [3405, [[0, 0], [4, 9], [-1, 19], [3, 30], [-3, 41], [1, 52]]],
  [3468, [[0, 0], [-3, 11], [2, 23], [-2, 35], [3, 47], [-1, 60], [4, 73], [0, 86], [5, 99]]], [3540, [[0, 0], [4, 10], [-1, 21], [3, 32]]]];
function drawWall(g) {
  const topAt = x => SURFMAP.wall.top(clamp(x, SCN.wall.x0 + 6, SCN.wall.x1 - 4));
  WALL_ROWS.forEach((row, ri) => {
    let x = SCN.wall.x0 + (ri % 2) * 12;
    row.forEach((w, i) => {
      if (x >= SCN.wall.x1) return;
      const xm = Math.min(SCN.wall.x1, x + w), yt = topAt((x + xm) / 2) + ri * 19, gy = groundAt((x + xm) / 2);
      if (yt > gy - 3) { x = xm + 2; return; }
      const h = Math.min(19, gy + 2 - yt), sh = WALL_TONE[(ri * 3 + i) % WALL_TONE.length];
      stone(g, [[x + 1, yt + 2], [xm - 1, yt + 1], [xm, yt + h - 1], [x, yt + h]], {
        lit: shade('#bdb6a3', (sh - 1) * 0.5), base: shade('#8c877a', sh - 1), dk: '#4b4740', litFace: [[x + 3, yt + 2.5], [xm - 3, yt + 2], [xm - 5, yt + 5.5], [x + 4, yt + 6]],
        moss: ri === 0 ? [[x + w * 0.35, yt + 2.5, 5, 2], [x + w * 0.7, yt + 2, 3.5, 1.6]] : (i + ri) % 5 === 0 ? [[x + w * 0.5, yt + 2.5, 3.5, 1.6]] : null,
        cracks: (i * 7 + ri * 3) % 11 === 0 ? [[[x + w * 0.45, yt + 3], [x + w * 0.52, yt + 9], [x + w * 0.48, yt + h - 2]]] : null });
      x = xm + 2;
    });
  });
  for (const [x0, pts] of IVY) {
    const y0 = topAt(x0), P = pts.map(([dx, dy]) => [x0 + dx, y0 + dy]);
    g.strokeStyle = STORY.on ? '#4e9a86' : '#3e4a26'; g.lineWidth = 1.2; g.beginPath(); pathOpen(g, P, 0.8); g.stroke();
    P.forEach(([x, y], i) => { if (!i) return; g.fillStyle = STORY.on ? (i % 2 ? '#4e9a86' : '#86c6a4') : i % 2 ? '#3c5e2a' : '#5d7f36'; g.beginPath(); leafShape(g, x, y, 7, 3.5, i % 2 ? 0.5 + i * 0.3 : PI - 0.5 - i * 0.2); g.fill(); });
  }
}
// dense forest margins at both ends of the meadow
const EDGES = [
  [[60, 640, 70, 2], [20, 720, 80, 1], [110, 700, 60, 2], [60, 800, 90, 1], [150, 820, 70, 2], [30, 900, 80, 1], [110, 930, 70, 1], [200, 900, 64, 2], [250, 960, 60, 2], [300, 1000, 48, 1],
    [180, 1010, 50, 1], [340, 1030, 34, 2], [60, 1000, 70, 1]],
  [[3740, 640, 70, 2], [3790, 720, 80, 1], [3690, 700, 60, 3], [3740, 800, 90, 1], [3650, 820, 70, 2], [3780, 900, 80, 1], [3690, 930, 70, 1], [3600, 900, 64, 2], [3560, 960, 60, 2],
    [3500, 1000, 48, 2], [3620, 1010, 50, 1], [3460, 1030, 34, 2], [3740, 980, 70, 1]]];
const EDGE_C = { dk: '#152414', mid: '#223a1e', lit: '#365628', sun: '#56763a', hi: '#7a8f46' };
function drawEdges(g, r) {
  if (r.x0 < 480) leafMass(g, EDGES[0], EDGE_C, { n: 11, leaf: 11 });
  if (r.x1 > 3330) leafMass(g, EDGES[1], EDGE_C, { n: 11, leaf: 11 });
}
const MAIN = new TileLayer({ p: 1, resMul: 1, maxRes: 9, T: 256, maxTiles: 90, maxPx: 26e6, bounds: [0, 200, 3800, 1500],
  boxes: [[0, 200, 1200, 1500], [0, 860, 3800, 1500], [3330, 520, 3800, 1500]],
  draw(g, r) {
    drawEdges(g, r);
    if (r.x0 < 1200 && r.y0 < 1150) drawTreeBack(g, r);
    if (r.x1 > 1080 && r.x0 < 1420) drawBushBody(g);
    drawGroundTile(g, r);
    if (r.x0 < 760 && r.x1 > 520) drawRoots(g);
    for (const [fx, len] of FERNS) { if (fx < r.x0 - 80 || fx > r.x1 + 80) continue; const y = groundAt(fx) + 2; FERN_FAN.forEach(([a, k], i) => fern(g, fx + (i - 1.5) * 2.5, y, len * k, -PI / 2 + a, i, i % 2 ? '#3f6029' : '#4f7231', '#7c9a3e')); }
  } });

// rocks, stump, log, post and wall live in their own layer, drawn after the regular grass,
// so the grass sits behind them; short tufts are then drawn along their bases
const PROP_FEET = [[948, 1034], [1416, 1544], [1636, 1694], [2381, 2516], [2760, 3152], [3190, 3220], [3292, 3580]];
const PROPS = new TileLayer({ p: 1, resMul: 1, maxRes: 9, T: 256, maxTiles: 60, maxPx: 14e6, bounds: [900, 850, 3800, 1300],
  boxes: [[930, 1000, 1050, 1120], [1400, 1030, 1560, 1120], [1540, 1060, 2620, 1170], [2740, 1000, 3200, 1120], [3170, 940, 3600, 1120]],
  draw(g, r) {
    if (r.x0 < 1060 && r.x1 > 900) drawStump(g);
    if (r.x0 < 1560 && r.x1 > 1400) drawAnvil(g);
    if (r.x0 < 2620 && r.x1 > 1540) drawPondRocks(g);
    if (r.x0 < 3200 && r.x1 > 2740) drawLog(g);
    if (r.x0 < 3240 && r.x1 > 3170) drawPost(g);
    if (r.x1 > 3180 && r.x0 < 3600) drawWall(g);
  } });
