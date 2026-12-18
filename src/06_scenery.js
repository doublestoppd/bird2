// ---------- static scenery art (drawn once into tiles) ----------
const PAL = {
  grassLit: '#a6ad4f', grass: '#6d8a38', grassDk: '#3d5a28', soil: '#3b2e20', soilDk: '#16110b',
  bark: '#5a4a3d', barkLit: '#82705b', barkDk: '#2b221b', moss: '#6f8c33', mossLit: '#a4b350',
  stone: '#8c887c', stoneLit: '#c9c2ae', stoneDk: '#47443f',
  leafDk: '#22381e', leaf: '#3e5e2a', leafMid: '#5c7c33', leafLit: '#7f9842', leafSun: '#9fab55',
};
function blobPts(x, y, rx, ry, rng, n = 14, rough = 0.18) {
  const pts = []; const ph = rng() * TAU;
  for (let i = 0; i < n; i++) { const a = i / n * TAU; const k = 1 + (rng() - 0.5) * 2 * rough + Math.sin(a * 3 + ph) * rough * 0.5; pts.push([x + Math.cos(a) * rx * k, y + Math.sin(a) * ry * k]); }
  return pts;
}
function leafShape(g, x, y, len, wid, a) {
  const c = Math.cos(a), s = Math.sin(a);
  const P = (u, v) => [x + u * c - v * s, y + u * s + v * c];
  const p0 = P(0, 0), p1 = P(len * 0.35, -wid), p2 = P(len * 0.75, -wid * 0.7), p3 = P(len, 0), p4 = P(len * 0.75, wid * 0.7), p5 = P(len * 0.35, wid);
  g.moveTo(p0[0], p0[1]); g.bezierCurveTo(p1[0], p1[1], p2[0], p2[1], p3[0], p3[1]); g.bezierCurveTo(p4[0], p4[1], p5[0], p5[1], p0[0], p0[1]);
}
// a foliage mass: darker core blobs then leaves lit from upper-right
function foliage(g, cx, cy, rx, ry, n, seed, pal = PAL, leafLen = 11, light = [0.55, -0.85]) {
  const rng = mulberry32(seed);
  g.fillStyle = shade(pal.leafDk, -0.12);
  for (let i = 0; i < 5; i++) { g.beginPath(); pathClosed(g, blobPts(cx + (rng() - 0.5) * rx * 0.8, cy + (rng() - 0.3) * ry * 0.6, rx * 0.62, ry * 0.58, rng, 12, 0.25)); g.fill(); }
  const cols = [pal.leafDk, pal.leaf, pal.leafMid, pal.leafLit, pal.leafSun];
  const leaves = [];
  for (let i = 0; i < n; i++) {
    const a = rng() * TAU, r = Math.sqrt(rng());
    const x = cx + Math.cos(a) * rx * r, y = cy + Math.sin(a) * ry * r;
    const lit = clamp(0.5 + ((x - cx) / rx * light[0] + (y - cy) / ry * light[1]) * 0.55 + (rng() - 0.5) * 0.5 + (r - 0.5) * 0.3);
    leaves.push([x, y, lit, rng() * TAU, leafLen * (0.7 + rng() * 0.6)]);
  }
  leaves.sort((p, q) => p[2] - q[2]);
  const buckets = [[], [], [], [], []];
  for (const l of leaves) buckets[Math.min(4, Math.floor(l[2] * 5))].push(l);
  for (let b = 0; b < 5; b++) {
    g.fillStyle = cols[b]; g.beginPath();
    for (const [x, y, , a, len] of buckets[b]) leafShape(g, x, y, len, len * 0.32, a);
    g.fill();
  }
}
function fern(g, x, y, len, ang, seed, col = '#4d6e2f', col2 = '#7f9a3f') {
  const rng = mulberry32(seed); const n = 14; const pts = []; let a = ang, px = x, py = y;
  for (let i = 0; i <= n; i++) { pts.push([px, py, a]); a += 0.07 + rng() * 0.03; px += Math.cos(a) * len / n; py += Math.sin(a) * len / n; }
  g.strokeStyle = col; g.lineWidth = 1.6; g.beginPath(); g.moveTo(x, y); for (const p of pts) g.lineTo(p[0], p[1]); g.stroke();
  for (let i = 1; i < n; i++) {
    const [px2, py2, a2] = pts[i]; const l = len * 0.22 * Math.sin(PI * (1 - i / n) * 0.9 + 0.2);
    for (const sd of [-1, 1]) { g.fillStyle = (i + (sd > 0 ? 1 : 0)) % 3 ? col : col2; g.beginPath(); leafShape(g, px2, py2, l, l * 0.22, a2 + sd * 1.1); g.fill(); }
  }
}
function rockBody(g, pts, rng, o = {}) {
  let minx = 1e9, maxx = -1e9, miny = 1e9, maxy = -1e9; for (const p of pts) { minx = Math.min(minx, p[0]); maxx = Math.max(maxx, p[0]); miny = Math.min(miny, p[1]); maxy = Math.max(maxy, p[1]); }
  const tn = o.t === undefined ? 0.8 : o.t; g.save(); g.beginPath(); pathClosed(g, pts, tn); g.clip();
  const gr = g.createLinearGradient(minx, miny, maxx * 0.3 + minx * 0.7, maxy); gr.addColorStop(0, o.lit || PAL.stoneLit); gr.addColorStop(0.45, o.base || PAL.stone); gr.addColorStop(1, o.dk || PAL.stoneDk);
  g.fillStyle = gr; g.fillRect(minx - 5, miny - 5, maxx - minx + 10, maxy - miny + 10);
  // speckles & cracks
  const area = (maxx - minx) * (maxy - miny);
  // broad mottling
  for (let i = 0; i < area / 900; i++) { g.fillStyle = rng() < 0.5 ? 'rgba(255,248,230,0.06)' : 'rgba(40,36,30,0.07)'; g.beginPath(); pathClosed(g, blobPts(minx + rng() * (maxx - minx), miny + rng() * (maxy - miny), 6 + rng() * 14, 4 + rng() * 9, rng, 9, 0.3)); g.fill(); }
  // fine grain: tiny round flecks of light and dark mineral
  for (let i = 0; i < area / 7; i++) { const x = minx + rng() * (maxx - minx), y = miny + rng() * (maxy - miny), r = 0.18 + rng() * rng() * 0.7; g.fillStyle = rng() < 0.45 ? `rgba(255,250,236,${0.1 + rng() * 0.15})` : `rgba(28,26,22,${0.08 + rng() * 0.14})`; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); }
  // pits with a lit lower lip
  for (let i = 0; i < area / 800; i++) { const x = minx + rng() * (maxx - minx), y = miny + rng() * (maxy - miny), r = 0.4 + rng() * 0.6; g.fillStyle = 'rgba(30,26,22,0.22)'; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); g.strokeStyle = 'rgba(255,248,230,0.25)'; g.lineWidth = 0.35; g.beginPath(); g.arc(x, y, r, 0.3, 2.4); g.stroke(); }
  // lichen rosettes
  for (let i = 0; i < area / 1500; i++) { const x = minx + rng() * (maxx - minx), y = miny + rng() * (maxy - miny) * 0.7, r = 1.5 + rng() * 3; g.fillStyle = rng() < 0.6 ? 'rgba(206,210,170,0.35)' : 'rgba(214,180,96,0.3)'; for (let k = 0; k < 7; k++) { const a = k / 7 * TAU; g.beginPath(); g.arc(x + Math.cos(a) * r * 0.6, y + Math.sin(a) * r * 0.45, r * 0.4, 0, TAU); g.fill(); } }
  // cracks with a light edge where the stone breaks
  for (let i = 0; i < Math.max(1, area / 2500); i++) { const pts = []; let x = minx + rng() * (maxx - minx), y = miny + rng() * (maxy - miny) * 0.6; pts.push([x, y]); for (let k = 0; k < 5; k++) { x += (rng() - 0.5) * 12; y += 2 + rng() * 6; pts.push([x, y]); }
    g.lineCap = 'round'; g.strokeStyle = 'rgba(255,248,232,0.22)'; g.lineWidth = 0.9; g.beginPath(); pts.forEach((p, k) => k ? g.lineTo(p[0] + 0.6, p[1] + 0.5) : g.moveTo(p[0] + 0.6, p[1] + 0.5)); g.stroke();
    g.strokeStyle = 'rgba(30,27,22,0.5)'; g.lineWidth = 0.75; g.beginPath(); pts.forEach((p, k) => k ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.stroke(); }
  // bottom occlusion
  const og = g.createLinearGradient(0, maxy - (maxy - miny) * 0.35, 0, maxy); og.addColorStop(0, 'rgba(10,10,8,0)'); og.addColorStop(1, 'rgba(10,10,8,0.55)'); g.fillStyle = og; g.fillRect(minx - 5, miny, maxx - minx + 10, maxy - miny + 5);
  if (o.moss) {
    for (let i = 0; i < o.moss; i++) { const x = minx + rng() * (maxx - minx); const y0 = miny + rng() * (maxy - miny) * 0.3; g.fillStyle = rng() < 0.75 ? '#5d7530' : '#7f9440'; g.globalAlpha = 0.55; for (let k = 0; k < 5; k++) { g.beginPath(); pathClosed(g, blobPts(x + (rng() - 0.5) * 10, y0 + rng() * 4, 2.5 + rng() * 4, 1.5 + rng() * 2, rng, 8, 0.35)); g.fill(); } }
    g.globalAlpha = 1;
  }
  g.restore();
  g.strokeStyle = 'rgba(25,22,18,0.5)'; g.lineWidth = 1; g.beginPath(); pathClosed(g, pts, tn); g.stroke();
}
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
function barkFill(g, pts, ws, rng, side, mossK = 1) {
  // tapered limb along polyline with lighting from upper-right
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
  // bark furrows
  g.lineWidth = 0.9;
  for (let k = 0; k < Math.max(3, ws[0] / 3); k++) {
    const off = (rng() - 0.5) * 0.95; g.strokeStyle = rng() < 0.7 ? 'rgba(30,22,16,0.45)' : 'rgba(200,180,150,0.18)';
    g.beginPath();
    const seed = rng() * 100; let started = false;
    for (let i = 0; i < n; i++) { const o2 = 0.5 + off + vnoise(i * 0.35 + seed) * 0.08; const x = lerp(Lp[i][0], Rp[i][0], o2), y = lerp(Lp[i][1], Rp[i][1], o2); if (vnoise(i * 0.5 + seed * 3) > 0.55) { started = false; continue; } if (!started) { g.moveTo(x, y); started = true; } else g.lineTo(x, y); }
    g.stroke();
  }
  // moss on upper side
  g.globalAlpha = 0.7;
  for (let i = 0; i < n - 1; i++) {
    if (rng() > 0.55 * mossK) continue; const x = lerp(Rp[i][0], Rp[i + 1][0], rng()), y = lerp(Rp[i][1], Rp[i + 1][1], rng());
    g.fillStyle = rng() < 0.7 ? PAL.moss : PAL.mossLit; g.beginPath(); pathClosed(g, blobPts(x, y + 1, 3 + rng() * ws[i] * 0.22, 1.5 + rng() * 1.8, rng, 8, 0.3)); g.fill();
  }
  g.globalAlpha = 1; g.restore();
}

// ---------- background parallax layers ----------
// Perspective: a layer with parallax p is 1/p times farther away, so its features shrink by p and its
// ground line sits closer to the horizon. Farther layers are hazier.
const HZN = 860, GND = 1100, HAZE = [186, 203, 210];
const baseY = p => HZN + (GND - HZN) * p;
const hz = (hex, k) => '#' + mixRgb(hexToRgb(hex), HAZE, k).map(v => Math.round(v).toString(16).padStart(2, '0')).join('');
function ridgeLine(g, r, base, f, c0, c1) { // f(x) -> height above base
  g.beginPath(); g.moveTo(r.x0 - 8, 1800);
  for (let x = r.x0 - 8; x <= r.x1 + 8; x += 4) g.lineTo(x, base - f(x));
  g.lineTo(r.x1 + 8, 1800); g.closePath();
  const gr = g.createLinearGradient(0, base - 140, 0, base + 60); gr.addColorStop(0, c0); gr.addColorStop(1, c1); g.fillStyle = gr; g.fill();
}
// rolling terrain for each background band: [height, frequency, seed]; farther bands are gentler
const HILLP = { f: [15, 0.0075, 3], m: [32, 0.0042, 7], n: [19, 0.0062, 11] };
function hillY(k, x) { const h = HILLP[k]; return Math.max(0, h[0] * (0.45 + 0.75 * fbm(x * h[1] + h[2], 3))); }
function groundBand(g, r, base, top, bot, wob = 2, hf = null, rim = null) {
  const yAt = x => base - (hf ? hf(x) : 0) + vnoise(x * 0.02 + base) * wob;
  g.beginPath(); g.moveTo(r.x0 - 8, 1800); for (let x = r.x0 - 8; x <= r.x1 + 8; x += 6) g.lineTo(x, yAt(x)); g.lineTo(r.x1 + 8, 1800); g.closePath();
  const gr = g.createLinearGradient(0, base - 25, 0, base + 160); gr.addColorStop(0, top); gr.addColorStop(1, bot); g.fillStyle = gr; g.fill();
  if (rim) { // light catching the crests of the rises
    g.strokeStyle = rim; g.lineWidth = 1.6;
    for (let x = r.x0 - 8; x <= r.x1 + 8; x += 6) { const sl = (yAt(x + 3) - yAt(x - 3)) / 6; if (sl < 0.03 && sl > -0.25) { g.globalAlpha = clamp(0.25 + (0.03 - sl) * 2.2, 0, 0.6); g.beginPath(); g.moveTo(x - 3, yAt(x - 3) + 0.6); g.lineTo(x + 3, yAt(x + 3) + 0.6); g.stroke(); } }
    g.globalAlpha = 1;
  }
}
const BG = {};
{ const p = 0.06, B = baseY(p);
  BG.hills = new TileLayer({ p, resMul: 0.45, maxRes: 0.8, T: 512, bounds: [-1100, B - 260, 1500, 1800], draw(g, r) {
    const mtn = x => { const n = 1 - Math.abs(vnoise(x * 0.0035 + 4)); return 40 + n * n * 120 + fbm(x * 0.01, 3) * 14; };
    ridgeLine(g, r, B, mtn, hz('#6e86a2', 0.5), hz('#93a7b6', 0.62));
    // a soft light flank on each peak
    ridgeLine(g, r, B + 6, x => mtn(x - 9) * 0.72 + 6, hz('#7f95ac', 0.56), hz('#9aabb9', 0.64));
    ridgeLine(g, r, B + 8, x => 22 + fbm(x * 0.006 + 9, 3) * 24 + 10, hz('#71889a', 0.5), hz('#9eb0b9', 0.6));
  } });
}
{ const p = 0.15, B = baseY(p);
  BG.ridge = new TileLayer({ p, resMul: 0.5, maxRes: 0.9, T: 512, bounds: [-1100, B - 200, 2000, 1800], draw(g, r) {
    const hill = x => 26 + fbm(x * 0.004 + 21, 3) * 34 + Math.max(0, vnoise(x * 0.35 + 3)) * 4 + Math.max(0, vnoise(x * 0.11)) * 3;
    ridgeLine(g, r, B, hill, hz('#4b6a68', 0.46), hz('#7d9590', 0.5));
    ridgeLine(g, r, B + 10, x => hill(x + 400) * 0.55 + 4, hz('#47665c', 0.42), hz('#738c80', 0.46));
  } });
}
// painterly crown: irregular overlapping lumps spread over one or more ellipses ("parts"),
// dark underneath, lit faces and small highlights toward the sun (upper right)
function crownLumps(g, cx, cy, rx, ry, rng, c, o = {}) {
  const parts = o.parts || [[cx, cy, rx, ry]], lr = o.lump || 8;
  let X0 = 1e9, X1 = -1e9, Y0 = 1e9, Y1 = -1e9; for (const [px, py, prx, pry] of parts) { X0 = Math.min(X0, px - prx); X1 = Math.max(X1, px + prx); Y0 = Math.min(Y0, py - pry); Y1 = Math.max(Y1, py + pry); }
  const mx = (X0 + X1) / 2, my = (Y0 + Y1) / 2, hx = (X1 - X0) / 2, hy = (Y1 - Y0) / 2;
  const L = [];
  for (const [px, py, prx, pry] of parts) {
    const n = Math.max(5, Math.round(prx * pry / (lr * lr) * 1.1));
    for (let i = 0; i < n; i++) {
      const a = rng() * TAU, d = Math.sqrt(rng());
      let x = px + Math.cos(a) * prx * d * 0.9, y = py + Math.sin(a) * pry * d * 0.88;
      if (o.flatBase && y > py + pry * 0.4) y = py + pry * 0.4 + (y - py - pry * 0.4) * 0.3;
      const r = lr * (0.6 + rng() * 0.75) * (1 - d * 0.2);
      L.push([x, y, r, (x - mx) / hx * 0.45 - (y - my) / hy * 0.9 + (rng() - 0.5) * 0.45, rng() * 1e6]);
    }
  }
  const blob = (x, y, r, seed) => { const q = mulberry32(seed | 0); const n = 9, ph = q() * TAU; g.moveTo(x + r, y); for (let i = 1; i <= n; i++) { const a = i / n * TAU, k = 1 + (q() - 0.5) * 0.32 + Math.sin(a * 2 + ph) * 0.08; const a0 = (i - 0.5) / n * TAU; g.quadraticCurveTo(x + Math.cos(a0) * r * 1.06, y + Math.sin(a0) * r * 1.06, x + Math.cos(a) * r * k, y + Math.sin(a) * r * k); } };
  g.fillStyle = c.dk; g.beginPath();
  for (const [x, y, r, , sd] of L) blob(x, y, r * 1.1, sd);
  for (const [px, py, prx, pry] of parts) { g.moveTo(px + prx * 0.75, py); g.ellipse(px, py + pry * 0.05, prx * 0.75, pry * 0.7, 0, 0, TAU); }
  g.fill();
  L.sort((p, q) => p[3] - q[3]);
  g.fillStyle = c.mid; g.beginPath();
  for (const [x, y, r, l, sd] of L) { if (l < -0.3) continue; blob(x + r * 0.2, y - r * 0.24, r * 0.84, sd + 1); }
  g.fill();
  g.fillStyle = c.lit; g.beginPath();
  for (const [x, y, r, l, sd] of L) { if (l < 0.25) continue; blob(x + r * 0.34, y - r * 0.4, r * 0.56, sd + 2); }
  g.fill();
  if (c.sun) { g.fillStyle = c.sun; g.beginPath(); for (const [x, y, r, l, sd] of L) { if (l < 0.7) continue; blob(x + r * 0.46, y - r * 0.52, r * 0.3, sd + 3); } g.fill(); }
  if (o.fleck) {
    const fl = o.fleck;
    for (const [x, y, r, l] of L) {
      const k = Math.round(r * r / (fl * fl) * 0.5);
      for (let i = 0; i < k; i++) { const a = -PI / 2 + (rng() - 0.3) * 2.6, d = r * (0.75 + rng() * 0.4); g.fillStyle = l > 0.1 && a > -2 && a < 0.6 ? c.lit : c.mid; g.beginPath(); leafShape(g, x + Math.cos(a) * d, y + Math.sin(a) * d, fl * (0.8 + rng() * 0.6), fl * 0.34, a + (rng() - 0.5) * 1.2); g.fill(); }
    }
  }
  return L;
}
function trunkPath(g, x, base, top, w0, w1, lean, col, forks) {
  g.fillStyle = col; g.beginPath(); g.moveTo(x - w0 / 2, base); g.quadraticCurveTo(x - w1 * 0.6 + lean * 0.5, (base + top) / 2, x - w1 / 2 + lean, top); g.lineTo(x + w1 / 2 + lean, top); g.quadraticCurveTo(x + w1 * 0.6 + lean * 0.5, (base + top) / 2, x + w0 / 2, base); g.closePath(); g.fill();
  if (forks) for (const [dx, dy, w] of forks) { g.beginPath(); g.moveTo(x + lean - w / 2, top + 6); g.quadraticCurveTo(x + lean + dx * 0.4, top - dy * 0.4, x + lean + dx, top - dy); g.lineTo(x + lean + dx + w * 0.35, top - dy + 1); g.quadraticCurveTo(x + lean + dx * 0.45 + w / 2, top - dy * 0.35, x + lean + w / 2, top + 6); g.fill(); }
}
const FOREST = [];
{ const rng = mulberry32(31), p = 0.3;
  for (let x = -1150; x < 3800 * p + 1150; ) {
    const dens = 0.5 + 0.5 * vnoise(x * 0.006 + 5); x += 5 + rng() * 7;
    const con = rng() < 0.1 + 0.15 * (1 - dens);
    const hgt = 30 + dens * 26 + vnoise(x * 0.03) * 8 + (rng() < 0.06 ? 16 : 0);
    FOREST.push({ x, h: hgt * (con ? 1.25 : 1), r: 9 + rng() * 8 + dens * 3, con, row: rng() < 0.5 ? 0 : 1, s: (rng() * 1e6) | 0 });
  }
}
function conifer(g, x, base, h, w, rng, dk, lit) {
  const tiers = 6 + (rng() * 3 | 0); const top = base - h;
  g.fillStyle = dk; g.beginPath(); g.moveTo(x + (rng() - 0.5), top);
  const R = [], Lf = [];
  for (let i = 1; i <= tiers; i++) { const u = i / tiers, yy = top + h * 0.86 * u, ww = w * (0.18 + 0.82 * Math.pow(u, 0.8)) * (0.85 + rng() * 0.3); R.push([x + ww, yy + 1.5], [x + ww * 0.55, yy - 1]); Lf.push([x - ww * (0.9 + rng() * 0.2), yy + 1.5], [x - ww * 0.5, yy - 1]); }
  for (const q of R) g.lineTo(q[0], q[1]); g.lineTo(x + w * 0.25, base + 3); g.lineTo(x - w * 0.25, base + 3); for (let i = Lf.length - 1; i >= 0; i--) g.lineTo(Lf[i][0], Lf[i][1]);
  g.closePath(); g.fill();
  g.fillStyle = lit; g.globalAlpha = 0.5; g.beginPath(); g.moveTo(x, top + 1); for (let i = 0; i < R.length; i += 2) { g.lineTo(R[i][0] - 0.5, R[i][1] - 0.5); g.lineTo(x + 0.5, R[i][1] - 2.5); } g.closePath(); g.fill(); g.globalAlpha = 1;
}
{ const p = 0.3, B = baseY(p);
  BG.forest = new TileLayer({ p, resMul: 0.6, maxRes: 1.1, T: 512, bounds: [-1150, B - 160, 2300, 1800], draw(g, r) {
    for (const row of [0, 1]) {
      const k = row ? 0.3 : 0.42, by = B + row * 6;
      const C = { dk: hz(row ? '#2c4636' : '#34503f', k), mid: hz(row ? '#3e5e43' : '#45634a', k), lit: hz(row ? '#5e7c52' : '#64805a', k + 0.03), sun: hz('#86a064', k + 0.06) };
      // forest interior behind the crowns
      g.fillStyle = C.dk; g.beginPath(); g.moveTo(r.x0 - 40, 1800);
      for (let x = r.x0 - 40; x <= r.x1 + 40; x += 6) g.lineTo(x, by - hillY('f', x) - 22 - (0.5 + 0.5 * vnoise(x * 0.006 + 5)) * 20); g.lineTo(r.x1 + 40, 1800); g.fill();
      for (const t of FOREST) {
        if (t.row !== row || t.x < r.x0 - 40 || t.x > r.x1 + 40) continue; const rng = mulberry32(t.s);
        const ty = by - hillY('f', t.x);
        if (t.con) conifer(g, t.x, ty, t.h, t.r * 0.55, rng, C.dk, C.lit);
        else crownLumps(g, t.x, ty - t.h + t.r * 0.9, t.r * 1.1, t.r, rng, C, { lump: 3 + t.r * 0.12 });
      }
      // faint trunks where the canopy meets the meadow
      const rng = mulberry32((r.x0 | 0) * 3 + row); g.strokeStyle = hz('#2a2a22', k); g.lineWidth = 1; g.globalAlpha = 0.5;
      for (let x = r.x0; x < r.x1; x += 4 + rng() * 10) { const hy = by - hillY('f', x); g.beginPath(); g.moveTo(x, hy + 2); g.lineTo(x + (rng() - 0.5), hy - 8 - rng() * 8); g.stroke(); }
      g.globalAlpha = 1;
    }
    groundBand(g, r, B + 6, hz('#6f874c', 0.34), hz('#5f7845', 0.3), 1, x => hillY('f', x) * 0.85, hz('#9db07a', 0.34));
  } });
}
const MIDT = [];
{ const rng = mulberry32(57), p = 0.55;
  for (let x = -1000; x < 3800 * p + 1000; ) {
    const dens = 0.5 + 0.5 * vnoise(x * 0.004 + 2); x += dens > 0.66 ? 28 + rng() * 40 : 240 + rng() * 360;
    const k = rng(); MIDT.push({ x, kind: k < 0.62 ? 'oak' : k < 0.8 ? 'tall' : 'shrub', h: 105 + rng() * 70 + dens * 25, r: 34 + rng() * 22, lean: (rng() - 0.5) * 8, s: (rng() * 1e6) | 0, back: rng() < 0.45 });
  }
  MIDT.sort((a, b) => b.back - a.back);
}
{ const p = 0.55, B = baseY(p);
  BG.mid = new TileLayer({ p, resMul: 0.8, maxRes: 2, T: 512, bounds: [-1000, B - 280, 3200, 1800], draw(g, r) {
    // trees standing behind the rise are drawn first, so the crest of the land hides their feet
    let banded = false;
    for (const t of MIDT) {
      if (!t.back && !banded) { banded = true; groundBand(g, r, B + 2, hz('#7a9150', 0.16), hz('#5e7a3a', 0.1), 1.5, x => hillY('m', x), hz('#a4b878', 0.16)); }
      if (t.x < r.x0 - 160 || t.x > r.x1 + 160) continue; const rng = mulberry32(t.s);
      const k = t.back ? 0.22 : 0.12, BB = B - hillY('m', t.x) + (t.back ? 9 : 2);
      const C = { dk: hz('#273f28', k), mid: hz('#3a5930', k), lit: hz('#527236', k), sun: hz('#728b44', k + 0.04) };
      // contact shadow
      if (!t.back) { g.fillStyle = 'rgba(30,45,20,0.25)'; g.beginPath(); g.ellipse(t.x + 6, BB + 2, t.r * 0.9, 4, 0, 0, TAU); g.fill(); }
      if (t.kind === 'oak') {
        const top = BB - t.h, cx = t.x + t.lean, R = t.r;
        trunkPath(g, t.x, BB + 2, BB - t.h * 0.42, 10, 6, t.lean, hz('#3a3128', k), [[-R * 0.5, t.h * 0.16, 4], [R * 0.45, t.h * 0.18, 3.5], [R * 0.05, t.h * 0.28, 3]]);
        const parts = [[cx, top + R * 0.95, R * 0.95, R * 0.8], [cx - R * 0.75, top + R * 1.5, R * 0.7, R * 0.55], [cx + R * 0.8, top + R * 1.4, R * 0.72, R * 0.58]];
        if (rng() < 0.6) parts.push([cx + (rng() - 0.5) * R, top + R * 0.55, R * 0.55, R * 0.45]);
        crownLumps(g, 0, 0, 0, 0, rng, C, { parts, lump: 6 + R * 0.05, fleck: 3.2 });
      } else if (t.kind === 'tall') {
        trunkPath(g, t.x, BB + 2, BB - t.h * 0.3, 7, 4.5, t.lean * 0.3, hz('#3a3128', k));
        const cx = t.x + t.lean * 0.3, R = t.r * 0.5;
        crownLumps(g, 0, 0, 0, 0, rng, C, { parts: [[cx, BB - t.h * 0.62, R, t.h * 0.34], [cx + R * 0.3, BB - t.h * 0.85, R * 0.7, t.h * 0.15]], lump: 6, fleck: 3.4 });
      } else crownLumps(g, 0, 0, 0, 0, rng, C, { parts: [[t.x, BB - 15, t.r * 0.6, 16], [t.x + t.r * 0.5, BB - 11, t.r * 0.45, 12], [t.x - t.r * 0.5, BB - 10, t.r * 0.4, 11]], lump: 6, fleck: 3.4, flatBase: true });
    }
    if (!banded) groundBand(g, r, B + 2, hz('#7a9150', 0.16), hz('#5e7a3a', 0.1), 1.5, x => hillY('m', x), hz('#a4b878', 0.16));
    const rng0 = mulberry32(((r.x0 / 64) | 0) + 77); g.fillStyle = hz('#e8e2c8', 0.2);
    for (let i = 0; i < (r.x1 - r.x0) / 18; i++) { const fx = r.x0 + rng0() * (r.x1 - r.x0); g.fillRect(fx, B + 4 + rng0() * 40 - hillY('m', fx), 1.2, 1.2); }
  } });
}
const NEART = [];
{ const rng = mulberry32(91), p = 0.8; for (let x = -900; x < 3800 * p + 900; x += 22 + rng() * 60) { const k = rng(); NEART.push({ x, kind: k < 0.62 ? 'shrub' : 'grass', r: 16 + rng() * 22, s: (rng() * 1e6) | 0 }); } }
{ const p = 0.8, B = baseY(p);
  BG.near = new TileLayer({ p, resMul: 0.9, maxRes: 2.4, T: 512, bounds: [-900, B - 160, 3900, 1800], draw(g, r) {
    groundBand(g, r, B + 2, hz('#78924a', 0.06), hz('#5b7637', 0.03), 2, x => hillY('n', x), hz('#a3b76e', 0.06));
    const C = { dk: hz('#243c21', 0.05), mid: hz('#34532a', 0.05), lit: hz('#4c6f2f', 0.06) };
    for (const t of NEART) {
      if (t.x < r.x0 - 120 || t.x > r.x1 + 120) continue; const rng = mulberry32(t.s); const B = baseY(0.8) - hillY('n', t.x) + 2;
      if (t.kind === 'shrub') { g.fillStyle = 'rgba(25,40,18,0.25)'; g.beginPath(); g.ellipse(t.x + 4, B + 3, t.r * 1.2, 3, 0, 0, TAU); g.fill(); crownLumps(g, 0, 0, 0, 0, rng, C, { parts: [[t.x, B - t.r * 0.5, t.r * 0.8, t.r * 0.55], [t.x + t.r * 0.7, B - t.r * 0.3, t.r * 0.6, t.r * 0.38], [t.x - t.r * 0.7, B - t.r * 0.28, t.r * 0.55, t.r * 0.35]], lump: 5 + t.r * 0.06, fleck: 4, flatBase: true }); }
      else { g.strokeStyle = hz('#5d7833', 0.06); g.lineWidth = 1.1; for (let i = 0; i < 26; i++) { const x = t.x + (rng() - 0.5) * 30, h = 14 + rng() * 26, a = (rng() - 0.5) * 0.5; g.beginPath(); g.moveTo(x, B + 2); g.quadraticCurveTo(x + Math.sin(a) * h * 0.5, B - h * 0.6, x + Math.sin(a) * h, B - h); g.stroke(); } }
    }
    const rng = mulberry32(((r.x0 / 64) | 0) + 99);
    for (let i = 0; i < (r.x1 - r.x0) / 4; i++) { const x = r.x0 + rng() * (r.x1 - r.x0), y = B + 3 + rng() * 46 - hillY('n', x), h = 3 + rng() * 5; g.strokeStyle = rng() < 0.5 ? 'rgba(70,95,40,0.5)' : 'rgba(150,160,80,0.35)'; g.lineWidth = 0.8; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (rng() - 0.5) * 2, y - h); g.stroke(); }
    g.fillStyle = 'rgba(240,232,200,0.6)'; for (let i = 0; i < (r.x1 - r.x0) / 40; i++) { const fx = r.x0 + rng() * (r.x1 - r.x0); g.fillRect(fx, B + 6 + rng() * 40 - hillY('n', fx), 1.6, 1.6); }
  } });
}
// time-of-day haze that sits on each band of distance, tinted by the sky
function fogBand(ctx, p, a) {
  const v = View, s = W.sky || skyAt(W.dayT); const yoff = -W.cy0 * (1 - p);
  const sy = (baseY(p) + yoff - v.cy * p) * v.z + v.sh / 2, h = Math.max(60, 260 * v.z * p + 40);
  const col = mixRgb(s.bot, s.top, 0.15); const k = a * (1 - W.night * 0.5);
  ctx.setTransform(v.dpr, 0, 0, v.dpr, 0, 0);
  const g = ctx.createLinearGradient(0, sy - h, 0, sy + h * 0.5); g.addColorStop(0, rgbStr(col, 0)); g.addColorStop(0.75, rgbStr(col, k)); g.addColorStop(1, rgbStr(col, k * 0.5));
  ctx.fillStyle = g; ctx.fillRect(0, sy - h, v.sw, h * 1.5);
}

// ---------- main static layer ----------
const CANOPY = [];
{
  const rng = mulberry32(5);
  const add = (x, y, rx, ry, n) => CANOPY.push({ x, y, rx, ry, n, s: (rng() * 1e6) | 0 });
  add(660, 380, 300, 150, 900); add(470, 470, 200, 110, 500); add(860, 450, 220, 120, 520); add(360, 600, 120, 70, 260); add(1000, 600, 120, 70, 260);
  add(560, 340, 160, 100, 360); add(780, 330, 170, 100, 380); add(690, 260, 140, 80, 280); add(280, 660, 70, 50, 120); add(1070, 660, 70, 50, 120);
}
const FERNS = [], FLOWERS_STATIC = [], STONES = [], LEAFLITTER = [];
{
  const rng = mulberry32(88);
  for (let i = 0; i < 46; i++) { const x = rng() < 0.3 ? rng() * 420 : rng() < 0.4 ? 3380 + rng() * 420 : 2650 + rng() * 650; if (isWater(x) || isWater(x + 20) || isWater(x - 20)) continue; FERNS.push({ x, len: 30 + rng() * 45, s: (rng() * 1e6) | 0 }); }
  for (let i = 0; i < 260; i++) { const x = rng() * W.w; STONES.push({ x, dy: 6 + rng() * 300 * rng(), r: 1.5 + rng() * 3.5 * (1 - rng() * 0.5) }); }
  for (let i = 0; i < 500; i++) { const x = rng() * W.w; LEAFLITTER.push({ x, dy: 2 + Math.pow(rng(), 1.5) * 380, a: rng() * TAU, c: rng() }); }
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
  const rng = mulberry32(((x0 / 50) | 0) * 7 + 3);
  // pond bed: mud & sand
  if (x1 > W.pond.x0 - 100 && x0 < W.pond.x1 + 100) {
    g.beginPath(); for (let x = Math.max(x0, W.pond.x0 - 100); x <= Math.min(x1, W.pond.x1 + 100); x += 3) { const y = groundAt(x); x === Math.max(x0, W.pond.x0 - 100) ? g.moveTo(x, y) : g.lineTo(x, y); }
    g.lineWidth = 10; g.strokeStyle = 'rgba(70,60,40,0.35)'; g.stroke();
  }
  // strata, roots & stones
  for (const s of STONES) {
    if (s.x < x0 - 10 || s.x > x1 + 10) continue; const y = groundAt(s.x) + 34 + s.dy;
    g.fillStyle = `rgba(${90 + s.r * 8},${82 + s.r * 6},${66 + s.r * 4},${0.28 - s.dy / 1600})`; g.beginPath(); g.ellipse(s.x, y, s.r * 1.4, s.r, 0, 0, TAU); g.fill();
  }
  g.strokeStyle = 'rgba(70,50,32,0.0)'; g.lineWidth = 1.2;
  for (let i = 0; i < 0; i++) { let x = x0 + rng() * (x1 - x0); let y = groundAt(x) + 30 + rng() * 60; g.beginPath(); g.moveTo(x, y); let a = PI / 2 + (rng() - 0.5); for (let k = 0; k < 6; k++) { a += (rng() - 0.5) * 0.8; g.lineTo(x += Math.cos(a) * 8, y += Math.sin(a) * 8); } g.stroke(); }
  // grass band texture (dense short strokes in perspective)
  for (let i = 0; i < (x1 - x0) * 3.4; i++) {
    const x = x0 + rng() * (x1 - x0); if (isWater(x)) continue; const d = Math.pow(rng(), 1.8) * 230; const y = groundAt(x) + d; const h = (5 + rng() * 9) * (1 - d / 400);
    const lit = Math.max(0.15, 1 - d / 160); g.strokeStyle = rng() < 0.3 ? `rgba(190,190,100,${0.35 * lit})` : rng() < 0.5 ? `rgba(120,150,60,${0.5 * lit + 0.1})` : `rgba(40,60,25,${0.4})`;
    const lean = (rng() - 0.5) * 3.5; g.lineWidth = 0.55 + rng() * 0.35; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + lean * 0.4, y - h * 0.6, x + lean, y - h); g.stroke();
  }
  // leaf litter
  for (const l of LEAFLITTER) {
    if (l.x < x0 - 10 || l.x > x1 + 10 || isWater(l.x)) continue; const y = groundAt(l.x) + l.dy; const k = 1 - l.dy / 400;
    g.fillStyle = l.c < 0.4 ? `rgba(160,110,50,${0.55 * k})` : l.c < 0.7 ? `rgba(190,150,60,${0.5 * k})` : `rgba(120,70,40,${0.5 * k})`;
    g.beginPath(); leafShape(g, l.x, y, 7, 2.6, l.a); g.fill();
  }
  // fine ground detail near the surface: tiny pebbles, clover, twigs and moss
  { const r2 = mulberry32(((x0 / 16) | 0) * 13 + 5);
    for (let i = 0; i < (x1 - x0) / 5; i++) {
      const x = x0 + r2() * (x1 - x0); if (isWater(x) || isWater(x + 6)) continue; const d = Math.pow(r2(), 1.6) * 70, y = groundAt(x) + 2 + d, k = 1 - d / 90, t = r2();
      if (t < 0.32) { const rr = 0.6 + r2() * 1.5, c = 120 + r2() * 60; g.fillStyle = `rgba(20,18,12,${0.25 * k})`; g.beginPath(); g.ellipse(x + 0.4, y + rr * 0.45, rr * 1.2, rr * 0.45, 0, 0, TAU); g.fill();
        g.fillStyle = `rgba(${c},${c * 0.95},${c * 0.85},${0.9 * k})`; g.beginPath(); g.ellipse(x, y, rr * 1.1, rr * 0.75, r2() - 0.5, 0, TAU); g.fill(); g.fillStyle = `rgba(255,252,240,${0.45 * k})`; g.beginPath(); g.arc(x - rr * 0.35, y - rr * 0.3, rr * 0.3, 0, TAU); g.fill(); }
      else if (t < 0.55) { const rr = 1.1 + r2() * 0.9; g.fillStyle = r2() < 0.5 ? `rgba(78,118,46,${0.85 * k})` : `rgba(98,138,56,${0.85 * k})`; for (let q = 0; q < 3; q++) { const a = q / 3 * TAU + r2(); g.beginPath(); g.arc(x + Math.cos(a) * rr * 0.75, y + Math.sin(a) * rr * 0.4, rr * 0.62, 0, TAU); g.fill(); } g.fillStyle = `rgba(210,225,170,${0.3 * k})`; g.beginPath(); g.arc(x, y - rr * 0.2, rr * 0.25, 0, TAU); g.fill(); }
      else if (t < 0.68) { const L = 4 + r2() * 7, a = (r2() - 0.5) * 0.5; g.strokeStyle = `rgba(92,70,48,${0.8 * k})`; g.lineWidth = 0.6 + r2() * 0.4; g.lineCap = 'round'; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + L * 0.5, y - 0.8, x + Math.cos(a) * L, y + Math.sin(a) * L); g.stroke(); }
      else if (t < 0.85) { g.fillStyle = `rgba(${90 + r2() * 30},${125 + r2() * 30},${50 + r2() * 20},${0.6 * k})`; for (let q = 0; q < 5; q++) { g.beginPath(); g.arc(x + (r2() - 0.5) * 4, y + (r2() - 0.5) * 1.6, 0.5 + r2() * 0.6, 0, TAU); g.fill(); } }
      else { g.strokeStyle = `rgba(180,186,110,${0.55 * k})`; g.lineWidth = 0.45; const h = 3 + r2() * 4; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (r2() - 0.5) * 1.5, y - h); g.stroke(); g.fillStyle = `rgba(214,206,150,${0.6 * k})`; g.beginPath(); g.ellipse(x, y - h, 0.6, 1.2, 0, 0, TAU); g.fill(); }
    }
  }
  // dark falloff toward viewer
  const df = g.createLinearGradient(0, 1150, 0, 1500); df.addColorStop(0, 'rgba(8,10,6,0)'); df.addColorStop(1, 'rgba(8,10,6,0.35)'); g.fillStyle = df; g.fillRect(x0, 1100, x1 - x0, 500);
  g.restore();
  // soft shade where the grass roots into the soil (the blades drawn on top grow out of it)
  g.beginPath(); for (let x = x0; x <= x1; x += 3) { const y = groundAt(x) + 3.5; x === x0 ? g.moveTo(x, y) : g.lineTo(x, y); }
  g.strokeStyle = 'rgba(22,34,12,0.16)'; g.lineWidth = 6; g.stroke(); g.strokeStyle = 'rgba(22,34,12,0.12)'; g.lineWidth = 2.5; g.stroke();
}
function drawTreeTile(g, r) {
  const rng = mulberry32(1234);
  // back canopy (darker)
  for (const c of CANOPY) { if (c.x + c.rx < r.x0 || c.x - c.rx > r.x1 || c.y + c.ry < r.y0 || c.y - c.ry > r.y1) continue; foliage(g, c.x, c.y, c.rx, c.ry, c.n, c.s, PAL, 12); }
  // limbs behind trunk then trunk
  const limbs = TREE.limbs;
  for (let i = 1; i < limbs.length; i++) barkFill(g, limbs[i].pts, limbs[i].w, mulberry32(100 + i));
  g.lineCap = 'round';
  for (const t of TREE.twigs) { g.strokeStyle = PAL.bark; g.beginPath(); taperPath(g, t.pts, t.w0, t.w1); g.fillStyle = '#4e3f33'; g.fill(); }
  barkFill(g, limbs[0].pts, limbs[0].w, mulberry32(99), 0, 0.12);
  // knot hollow
  g.fillStyle = '#1a120c'; g.beginPath(); g.ellipse(653, 905, 9, 14, 0.05, 0, TAU); g.fill();
  g.strokeStyle = 'rgba(160,130,95,0.6)'; g.lineWidth = 2.5; g.beginPath(); g.ellipse(653, 905, 11, 16, 0.05, 0, TAU); g.stroke();
  // leaf sprigs at twig tips
  // leaf sprays along twig tips
  for (const t of TREE.twigs) {
    const n = t.pts.length, e = t.pts[n - 1], q = t.pts[n - 2]; const a = Math.atan2(e[1] - q[1], e[0] - q[0]); const rng = mulberry32((e[0] * 31 + e[1]) | 0);
    for (let i = 0; i < 16; i++) { const u = rng(), k = Math.floor(u * (n - 1)); const p0 = t.pts[k], p1 = t.pts[k + 1], f = u * (n - 1) - k; const x = lerp(p0[0], p1[0], f), y = lerp(p0[1], p1[1], f);
      const side = rng() < 0.5 ? -1 : 1, len = 7 + rng() * 5 + u * 3; const lit = rng(); g.fillStyle = lit < 0.3 ? PAL.leaf : lit < 0.65 ? PAL.leafMid : lit < 0.9 ? PAL.leafLit : PAL.leafSun;
      g.beginPath(); leafShape(g, x, y, len, len * 0.32, a + side * (0.6 + rng() * 0.6)); g.fill(); }
    foliage(g, e[0] + Math.cos(a) * 5, e[1] + Math.sin(a) * 5 - 2, 11, 7, 16, (e[0] * 17 + e[1]) | 0, PAL, 8.5);
  }
}
function drawRoots(g) {
  const gy = groundAt(640); const rng = mulberry32(42);
  for (const [dx, len, a] of [[-30, 70, 2.75], [-18, 45, 2.4], [26, 80, 0.32], [36, 50, 0.7], [-5, 40, 1.9]]) {
    const pts = []; let x = 640 + dx * 0.5, y = gy - 22, ang = a;
    for (let k = 0; k < 5; k++) { pts.push([x, y]); ang += (rng() - 0.5) * 0.3; x += Math.cos(ang) * len / 4; y += Math.max(0, Math.sin(ang)) * len / 7 + 3; }
    barkFill(g, pts, [26, 18, 12, 7, 3], rng);
  }
}
function drawStump(g) {
  const s = SCN.stump, x = s.x, w = s.w, gy = groundAt(x) + 1.5, top = s.top; const rng = mulberry32(61);
  g.beginPath(); g.moveTo(x - w / 2, top); g.lineTo(x - w / 2 - 6, gy); g.quadraticCurveTo(x, gy + 1.5, x + w / 2 + 7, gy); g.lineTo(x + w / 2, top); g.closePath();
  const gr = g.createLinearGradient(x - w / 2, 0, x + w / 2, 0); gr.addColorStop(0, PAL.barkDk); gr.addColorStop(0.6, PAL.bark); gr.addColorStop(1, PAL.barkLit); g.fillStyle = gr; g.fill();
  g.save(); g.clip(); g.strokeStyle = 'rgba(25,18,12,0.5)'; g.lineWidth = 1.2;
  for (let i = 0; i < 12; i++) { const xx = x - w / 2 + rng() * w; g.beginPath(); g.moveTo(xx, top); g.bezierCurveTo(xx + (rng() - 0.5) * 6, top + 25, xx + (rng() - 0.5) * 6, gy - 20, xx + (rng() - 0.5) * 8, gy); g.stroke(); }
  g.fillStyle = '#5a7130'; g.globalAlpha = 0.5; for (let i = 0; i < 10; i++) { g.beginPath(); pathClosed(g, blobPts(x - w / 2 + 3 + rng() * w * 0.3, top + 30 + rng() * 40, 2 + rng() * 3.5, 1.5 + rng() * 2.5, rng, 8, 0.3)); g.fill(); } g.globalAlpha = 1;
  g.restore();
  // top face with rings
  g.fillStyle = '#b89a6e'; g.beginPath(); g.ellipse(x, top + 2, w / 2, 6, 0, 0, TAU); g.fill();
  g.strokeStyle = 'rgba(110,80,50,0.55)'; g.lineWidth = 0.8; for (let k = 1; k < 6; k++) { g.beginPath(); g.ellipse(x + 2, top + 2, w / 2 * k / 6, 6 * k / 6, 0, 0, TAU); g.stroke(); }
  g.strokeStyle = 'rgba(60,40,25,0.6)'; g.beginPath(); g.moveTo(x - 4, top + 1); g.lineTo(x - 20, top + 4); g.stroke();
}
function drawBushBody(g) {
  const b = SCN.bush; const rng = mulberry32(71);
  g.strokeStyle = '#4a3a2a'; g.lineWidth = 3;
  for (let i = 0; i < 7; i++) { g.beginPath(); g.moveTo(b.x + (rng() - 0.5) * 30, b.y + 4); g.quadraticCurveTo(b.x + (rng() - 0.5) * 80, b.y - 60, b.x + (rng() - 0.5) * 170, b.y - 40 - rng() * 110); g.stroke(); }
  const pal = { leafDk: '#1f3520', leaf: '#335a2c', leafMid: '#4c7834', leafLit: '#7ea044', leafSun: '#b4bf5a' };
  foliage(g, b.x - 40, b.y - 70, 75, 62, 380, 501, pal, 9);
  foliage(g, b.x + 45, b.y - 62, 70, 58, 360, 502, pal, 9);
  foliage(g, b.x, b.y - 110, 72, 52, 340, 503, pal, 9);
}
function drawAnvil(g) {
  const rng = mulberry32(73); const x = SCN.anvil.x, gy = groundAt(x) + 3;
  rockBody(g, [[1416, groundAt(1416) + 1.5], [1418, 1068], [1426, 1056], [1444, 1048], [1478, 1044], [1514, 1046], [1532, 1054], [1542, 1072], [1544, groundAt(1544) + 1.5], [1510, groundAt(1510) + 2.5], [1450, groundAt(1450) + 2.5]], rng, { moss: 5 });
  g.fillStyle = 'rgba(230,220,195,0.25)'; g.beginPath(); g.ellipse(1478, 1048, 40, 4, 0, 0, TAU); g.fill();
}
function drawPondRocks(g) {
  const rng = mulberry32(74);
  rockBody(g, [[1960, 1150], [1962, 1124], [1972, 1114], [1990, 1111], [2004, 1116], [2010, 1132], [2006, 1152]], rng, { moss: 2 });
  rockBody(g, [[1640, groundAt(1640) + 6], [1646, 1102], [1662, 1094], [1680, 1098], [1690, 1112], [1692, 1130]], rng, { moss: 3 });
  // spring outcrop on the right bank: a boulder seated on the ground, a step stone half in the water,
  // and a cleft in the boulder's face where the spring wells out
  rockBody(g, [[2384, groundAt(2384) + 1.5], [2381, 1086], [2387, 1063], [2400, 1047], [2420, 1038], [2446, 1035], [2468, 1040], [2484, 1054], [2494, 1078], [2497, groundAt(2497) + 1.5], [2470, groundAt(2470) + 2.5], [2420, groundAt(2420) + 2.5]], rng, { moss: 7, base: '#848072' });
  rockBody(g, [[2475, groundAt(2475) + 2], [2478, 1090], [2490, 1082], [2506, 1084], [2514, 1094], [2512, groundAt(2512) + 2]], rng, { moss: 2 });
  rockBody(g, [[2354, 1132], [2357, 1114], [2366, 1104], [2380, 1100], [2393, 1103], [2399, 1112], [2397, 1124], [2378, 1130]], rng, { moss: 3, base: '#7c7a70' });
  // the cleft
  { const st = g.createRadialGradient(2391, 1066, 0, 2391, 1066, 14); st.addColorStop(0, 'rgba(30,34,30,0.45)'); st.addColorStop(1, 'rgba(30,34,30,0)'); g.fillStyle = st; g.beginPath(); g.ellipse(2390, 1070, 9, 15, 0.15, 0, TAU); g.fill(); }
  g.fillStyle = '#211e1a'; g.beginPath(); g.moveTo(2397, 1053); g.lineTo(2394.5, 1058); g.lineTo(2395.5, 1060); g.lineTo(2392, 1065.5); g.lineTo(2391.2, 1064.8); g.lineTo(2393.6, 1059.5); g.lineTo(2392.8, 1058); g.closePath(); g.fill();
  g.strokeStyle = 'rgba(235,230,210,0.3)'; g.lineWidth = 0.5; g.beginPath(); g.moveTo(2397.4, 1053.5); g.lineTo(2395.2, 1058.2); g.lineTo(2396, 1060.2); g.lineTo(2392.6, 1066); g.stroke();
  // lush moss and ferns where the ground stays wet
  for (let i = 0; i < 26; i++) { const x = 2384 + rng() * 30, y = 1066 + rng() * 40; g.fillStyle = rng() < 0.6 ? 'rgba(80,112,44,0.75)' : 'rgba(120,150,60,0.7)'; g.beginPath(); pathClosed(g, blobPts(x, y, 1.5 + rng() * 3, 1 + rng() * 2, rng, 8, 0.35)); g.fill(); }
  for (const [fx, fy, a, L] of [[2492, 1103, -PI / 2 + 0.5, 30], [2499, 1104, -PI / 2 + 0.9, 24], [2404, 1106, -PI / 2 - 0.2, 20], [2464, 1037, -PI / 2 + 0.3, 18]]) fern(g, fx, fy, L, a, (fx * 7) | 0, '#3f6029', '#7c9a3e');
  for (let i = 0; i < 9; i++) { const x = 1560 + rng() * 120; const y = groundAt(x) + 2; rockBody(g, blobPts(x, y, 6 + rng() * 7, 4 + rng() * 4, rng, 9, 0.2), rng, {}); }
  for (let i = 0; i < 7; i++) { const x = 2350 + rng() * 260; const y = groundAt(x) + 2; rockBody(g, blobPts(x, y, 5 + rng() * 8, 4 + rng() * 4, rng, 9, 0.2), rng, {}); }
}
function drawLog(g) {
  const l = SCN.log, rng = mulberry32(75), r = l.r;
  const top = x => logTop(x), bot = x => groundAt(x) + 1.5;
  g.beginPath(); g.moveTo(l.x0, bot(l.x0)); g.lineTo(l.x0 - 4, top(l.x0 + 14) + 10); g.lineTo(l.x0 + 6, top(l.x0 + 14) - 4); g.lineTo(l.x0 + 14, top(l.x0 + 14));
  for (let x = l.x0 + 14; x <= l.x1 - 6; x += 10) g.lineTo(x, top(x));
  g.lineTo(l.x1, top(l.x1 - 6) + 4); g.lineTo(l.x1 + 4, bot(l.x1) - 10); g.lineTo(l.x1, bot(l.x1));
  for (let x = l.x1; x >= l.x0; x -= 10) g.lineTo(x, bot(x)); g.closePath();
  const gr = g.createLinearGradient(0, top(2950) - 4, 0, bot(2950)); gr.addColorStop(0, '#a48a66'); gr.addColorStop(0.25, PAL.bark); gr.addColorStop(0.75, PAL.barkDk); gr.addColorStop(1, '#17110c'); g.fillStyle = gr; g.fill();
  g.save(); g.clip();
  g.lineWidth = 1.1;
  for (let i = 0; i < 16; i++) { const f = rng(); g.strokeStyle = rng() < 0.75 ? 'rgba(25,18,12,0.5)' : 'rgba(210,190,150,0.18)'; g.beginPath(); for (let x = l.x0; x <= l.x1; x += 12) { const y = lerp(top(clamp(x, l.x0 + 14, l.x1 - 6)), bot(x), f) + (rng() - 0.5) * 2; x === l.x0 ? g.moveTo(x, y) : g.lineTo(x, y); } g.stroke(); }
  // crevice
  g.fillStyle = '#120c08'; g.beginPath(); g.moveTo(2900, top(2900) + 22); g.quadraticCurveTo(2940, top(2940) + 18, 2985, top(2985) + 26); g.quadraticCurveTo(2940, top(2940) + 32, 2900, top(2900) + 22); g.fill();
  g.fillStyle = PAL.moss; g.globalAlpha = 0.8; for (let i = 0; i < 14; i++) { const x = l.x0 + 20 + rng() * (l.x1 - l.x0 - 30); g.beginPath(); pathClosed(g, blobPts(x, top(x) + 3, 8 + rng() * 14, 3 + rng() * 3, rng, 9, 0.35)); g.fill(); } g.globalAlpha = 1;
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
function drawPost(g) {
  const x = SCN.post.x, top = SCN.post.top, gy = groundAt(x) + 1.5;
  g.beginPath(); g.moveTo(x - 12, top + 3); g.lineTo(x - 14, gy); g.lineTo(x + 13, gy); g.lineTo(x + 12, top + 3); g.lineTo(x, top - 1); g.closePath();
  const gr = g.createLinearGradient(x - 14, 0, x + 14, 0); gr.addColorStop(0, '#3a3028'); gr.addColorStop(0.6, '#6d5d4a'); gr.addColorStop(1, '#9a8668'); g.fillStyle = gr; g.fill();
  g.strokeStyle = 'rgba(20,15,10,0.45)'; g.lineWidth = 1; const rng = mulberry32(76);
  for (let i = 0; i < 6; i++) { const xx = x - 10 + i * 4; g.beginPath(); g.moveTo(xx, top + 4); g.lineTo(xx + (rng() - 0.5) * 3, gy); g.stroke(); }
  for (let i = 0; i < 4; i++) { const lx = x - 9 + rng() * 16, ly = top + 10 + rng() * 60; g.fillStyle = 'rgba(170,182,140,0.45)'; for (let k = 0; k < 6; k++) { g.beginPath(); g.arc(lx + (rng() - 0.5) * 6, ly + (rng() - 0.5) * 5, 0.8 + rng() * 1.4, 0, TAU); g.fill(); } }
}
function drawWall(g) {
  const rng = mulberry32(77); const pts = SCN.wall.pts;
  const topAt = x => SURFMAP.wall.top(clamp(x, SCN.wall.x0 + 6, SCN.wall.x1 - 4));
  for (let row = 0; row < 8; row++) {
    let x = SCN.wall.x0 + (row % 2) * 12;
    while (x < SCN.wall.x1) {
      const w = 26 + rng() * 22; const xm = Math.min(SCN.wall.x1, x + w); const yt = topAt((x + xm) / 2) + row * 19; const gy = groundAt((x + xm) / 2);
      if (yt > gy - 3) { x = xm + 2; continue; }
      const h = Math.min(19, gy + 2 - yt);
      const pts2 = [[x + 1, yt + 2], [xm - 1, yt + 1], [xm, yt + h - 1], [x, yt + h]];
      const sh = 0.85 + rng() * 0.3; rockBody(g, pts2, rng, { lit: shade('#bdb6a3', (sh - 1) * 0.5), base: shade('#8c877a', sh - 1), dk: '#4b4740', moss: row === 0 ? 2 : (rng() < 0.2 ? 1 : 0) });
      x = xm + 2;
    }
  }
  // ivy
  for (let i = 0; i < 6; i++) {
    let x = SCN.wall.x0 + 20 + rng() * 240, y = topAt(x); const len = 30 + rng() * 80;
    g.strokeStyle = '#3e4a26'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(x, y); const pts3 = [];
    for (let k = 0; k < 10; k++) { x += (rng() - 0.5) * 6; y += len / 10; g.lineTo(x, y); pts3.push([x, y]); } g.stroke();
    for (const p of pts3) { g.fillStyle = rng() < 0.5 ? '#3c5e2a' : '#5d7f36'; g.beginPath(); leafShape(g, p[0], p[1], 7, 3.5, rng() * TAU); g.fill(); }
  }
}
function drawEdges(g, r) {
  // dense forest margins
  const pal = { leafDk: '#162616', leaf: '#253d20', leafMid: '#3a5a2a', leafLit: '#5e7c36', leafSun: '#86964a' };
  for (const [x, y, rx, ry, s] of [[90, 880, 150, 190, 1], [250, 960, 120, 120, 2], [40, 700, 140, 160, 3], [340, 1010, 70, 60, 4], [3720, 860, 150, 200, 5], [3580, 960, 110, 110, 6], [3780, 700, 120, 150, 7], [3470, 1030, 60, 50, 8]]) {
    if (x + rx < r.x0 || x - rx > r.x1) continue; foliage(g, x, y, rx, ry, (rx * ry / 45) | 0, 900 + s, pal, 13);
  }
}
const MAIN = new TileLayer({ p: 1, resMul: 1, maxRes: 4.2, T: 256, maxTiles: 90, maxPx: 26e6, bounds: [0, 200, 3800, 1500],
  boxes: [[0, 200, 1200, 1500], [0, 860, 3800, 1500]],
  draw(g, r) {
    drawEdges(g, r);
    if (r.x0 < 1200 && r.y0 < 1150) drawTreeTile(g, r);
    if (r.x1 > 900 && r.x0 < 1400) drawBushBody(g);
    drawGroundTile(g, r);
    if (r.x0 < 760 && r.x1 > 520) drawRoots(g);
    for (const f of FERNS) { if (f.x < r.x0 - 80 || f.x > r.x1 + 80) continue; const y = groundAt(f.x) + 2; const rng = mulberry32(f.s); for (let k = 0; k < 4; k++) fern(g, f.x + (rng() - 0.5) * 8, y, f.len * (0.7 + rng() * 0.5), -PI / 2 + (k - 1.5) * 0.45 + (rng() - 0.5) * 0.2, f.s + k, rng() < 0.5 ? '#3f6029' : '#4f7231', '#7c9a3e'); }
  } });

// rocks, stump, log, post and wall live in their own layer, drawn after the regular grass,
// so the grass sits behind them; short tufts are then drawn along their bases
const PROP_FEET = [[948, 1034], [1416, 1544], [1636, 1694], [2381, 2516], [2760, 3152], [3190, 3220], [3292, 3580]];
const PROPS = new TileLayer({ p: 1, resMul: 1, maxRes: 4.2, T: 256, maxTiles: 60, maxPx: 14e6, bounds: [900, 850, 3800, 1300],
  boxes: [[930, 1000, 1050, 1120], [1400, 1030, 1560, 1120], [1540, 1060, 2620, 1170], [2740, 1000, 3200, 1120], [3170, 940, 3600, 1120]],
  draw(g, r) {
    if (r.x0 < 1060 && r.x1 > 900) drawStump(g);
    if (r.x0 < 1560 && r.x1 > 1400) drawAnvil(g);
    if (r.x0 < 2620 && r.x1 > 1540) drawPondRocks(g);
    if (r.x0 < 3200 && r.x1 > 2740) drawLog(g);
    if (r.x0 < 3240 && r.x1 > 3170) drawPost(g);
    if (r.x1 > 3180 && r.x0 < 3600) drawWall(g);
  } });
