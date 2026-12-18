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
  g.save(); g.beginPath(); pathClosed(g, pts, 0.8); g.clip();
  const gr = g.createLinearGradient(minx, miny, maxx * 0.3 + minx * 0.7, maxy); gr.addColorStop(0, o.lit || PAL.stoneLit); gr.addColorStop(0.45, o.base || PAL.stone); gr.addColorStop(1, o.dk || PAL.stoneDk);
  g.fillStyle = gr; g.fillRect(minx - 5, miny - 5, maxx - minx + 10, maxy - miny + 10);
  // speckles & cracks
  for (let i = 0; i < (maxx - minx) * (maxy - miny) / 60; i++) { g.fillStyle = rng() < 0.5 ? 'rgba(255,250,235,0.12)' : 'rgba(30,28,25,0.12)'; g.fillRect(minx + rng() * (maxx - minx), miny + rng() * (maxy - miny), 1 + rng() * 2, 1 + rng() * 1.5); }
  g.strokeStyle = 'rgba(35,32,28,0.35)'; g.lineWidth = 0.9;
  for (let i = 0; i < 3; i++) { g.beginPath(); let x = minx + rng() * (maxx - minx), y = miny + rng() * (maxy - miny) * 0.6; g.moveTo(x, y); for (let k = 0; k < 4; k++) { x += (rng() - 0.5) * 14; y += rng() * 9; g.lineTo(x, y); } g.stroke(); }
  // bottom occlusion
  const og = g.createLinearGradient(0, maxy - (maxy - miny) * 0.35, 0, maxy); og.addColorStop(0, 'rgba(10,10,8,0)'); og.addColorStop(1, 'rgba(10,10,8,0.55)'); g.fillStyle = og; g.fillRect(minx - 5, miny, maxx - minx + 10, maxy - miny + 5);
  if (o.moss) {
    for (let i = 0; i < o.moss; i++) { const x = minx + rng() * (maxx - minx); const y0 = miny + rng() * (maxy - miny) * 0.3; g.fillStyle = rng() < 0.75 ? '#5d7530' : '#7f9440'; g.globalAlpha = 0.55; for (let k = 0; k < 5; k++) { g.beginPath(); pathClosed(g, blobPts(x + (rng() - 0.5) * 10, y0 + rng() * 4, 2.5 + rng() * 4, 1.5 + rng() * 2, rng, 8, 0.35)); g.fill(); } }
    g.globalAlpha = 1;
  }
  g.restore();
  g.strokeStyle = 'rgba(25,22,18,0.5)'; g.lineWidth = 1; g.beginPath(); pathClosed(g, pts, 0.8); g.stroke();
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
function groundBand(g, r, base, top, bot, wob = 2) {
  g.beginPath(); g.moveTo(r.x0 - 8, 1800); for (let x = r.x0 - 8; x <= r.x1 + 8; x += 8) g.lineTo(x, base + vnoise(x * 0.02 + base) * wob); g.lineTo(r.x1 + 8, 1800); g.closePath();
  const gr = g.createLinearGradient(0, base, 0, base + 160); gr.addColorStop(0, top); gr.addColorStop(1, bot); g.fillStyle = gr; g.fill();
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
const FOREST = [];
{ const rng = mulberry32(31), p = 0.3; for (let x = -1100; x < 3800 * p + 1100; x += 3.5 + rng() * 5) { const con = rng() < 0.22; FOREST.push({ x, h: (34 + rng() * 34 + (vnoise(x * 0.012) + 1) * 14) * (con ? 1.35 : 1), r: 7 + rng() * 7, con, row: rng() < 0.45 ? 0 : 1, s: rng() }); } }
{ const p = 0.3, B = baseY(p);
  BG.forest = new TileLayer({ p, resMul: 0.6, maxRes: 1.1, T: 512, bounds: [-1100, B - 160, 2400, 1800], draw(g, r) {
    for (const row of [0, 1]) {
      const k = row ? 0.33 : 0.42, dk = hz(row ? '#2f4d3c' : '#35523f', k), lit = hz(row ? '#5f7d4f' : '#5d7a55', k + 0.04);
      const by = B + row * 5;
      for (const t of FOREST) {
        if (t.row !== row || t.x < r.x0 - 30 || t.x > r.x1 + 30) continue;
        const top = by - t.h;
        if (t.con) {
          g.fillStyle = dk; g.beginPath(); g.moveTo(t.x, top);
          for (let i = 1; i <= 4; i++) { const yy = top + t.h * i / 4.6, w = t.r * 0.55 * (i / 4 + 0.3); g.lineTo(t.x + w, yy); g.lineTo(t.x + w * 0.55, yy - 2); }
          g.lineTo(t.x + t.r * 0.25, by + 4); g.lineTo(t.x - t.r * 0.25, by + 4);
          for (let i = 4; i >= 1; i--) { const yy = top + t.h * i / 4.6, w = t.r * 0.55 * (i / 4 + 0.3); g.lineTo(t.x - w * 0.55, yy - 2); g.lineTo(t.x - w, yy); }
          g.closePath(); g.fill();
          g.fillStyle = lit; g.globalAlpha = 0.45; g.beginPath(); g.moveTo(t.x, top); g.lineTo(t.x + t.r * 0.45, top + t.h * 0.55); g.lineTo(t.x + 1, top + t.h * 0.55); g.fill(); g.globalAlpha = 1;
        } else {
          const rng = mulberry32((t.x * 13) | 0);
          g.fillStyle = dk; g.beginPath(); pathClosed(g, blobPts(t.x, top + t.r, t.r * 1.15, t.r, rng, 10, 0.18)); g.fill();
          g.fillRect(t.x - t.r * 0.9, top + t.r, t.r * 1.8, by - top - t.r + 4);
          g.fillStyle = lit; g.globalAlpha = 0.55; g.beginPath(); pathClosed(g, blobPts(t.x + t.r * 0.35, top + t.r * 0.7, t.r * 0.6, t.r * 0.45, rng, 8, 0.2)); g.fill(); g.globalAlpha = 1;
        }
      }
    }
    groundBand(g, r, B + 4, hz('#71894f', 0.36), hz('#5f7845', 0.3), 1);
  } });
}
const MIDT = [];
{ const rng = mulberry32(57), p = 0.55; for (let x = -1000; x < 3800 * p + 1000; ) { const dens = 0.5 + 0.5 * vnoise(x * 0.004 + 2); x += dens > 0.68 ? 26 + rng() * 40 : 260 + rng() * 380; const k = rng(); MIDT.push({ x, h: 120 + rng() * 110 + dens * 30, r: 34 + rng() * 34, kind: k < 0.6 ? 'tree' : k < 0.72 ? 'poplar' : 'hedge', w: 50 + rng() * 90, s: (rng() * 1e6) | 0, back: rng() < 0.5 }); }
  MIDT.sort((a, b) => (b.back - a.back)); }
const MIDPALB = { leafDk: hz('#26412b', 0.16), leaf: hz('#34532f', 0.16), leafMid: hz('#4c6c38', 0.16), leafLit: hz('#6f8a44', 0.17), leafSun: hz('#93a055', 0.18) };
const MIDPAL = { leafDk: hz('#26412b', 0.11), leaf: hz('#34532f', 0.11), leafMid: hz('#4c6c38', 0.11), leafLit: hz('#6f8a44', 0.12), leafSun: hz('#93a055', 0.13) };
{ const p = 0.55, B = baseY(p);
  BG.mid = new TileLayer({ p, resMul: 0.8, maxRes: 1.5, T: 512, bounds: [-1000, B - 260, 3200, 1800], draw(g, r) {
    for (const t of MIDT) {
      if (t.x < r.x0 - 150 || t.x > r.x1 + 150) continue; const rng = mulberry32(t.s);
      if (t.kind === 'tree') {
        const BB = B - (t.back ? 6 : 0), P = t.back ? MIDPALB : MIDPAL;
        g.fillStyle = hz('#3c342b', t.back ? 0.35 : 0.25); g.beginPath(); g.moveTo(t.x - 6, BB + 3); g.quadraticCurveTo(t.x - 2.5, BB - t.h * 0.4, t.x - 2, BB - t.h * 0.6); g.lineTo(t.x + 2.5, BB - t.h * 0.6); g.quadraticCurveTo(t.x + 3, BB - t.h * 0.4, t.x + 6.5, BB + 3); g.fill();
        foliage(g, t.x, BB - t.h * 0.66, t.r * 1.35, t.r * 1.15, (t.r * t.r / 5) | 0, t.s, P, 6.5);
        foliage(g, t.x + t.r * 0.7, BB - t.h * 0.52, t.r * 0.85, t.r * 0.62, (t.r * t.r / 11) | 0, t.s + 1, P, 6.5);
        foliage(g, t.x - t.r * 0.75, BB - t.h * 0.55, t.r * 0.75, t.r * 0.55, (t.r * t.r / 12) | 0, t.s + 2, P, 6.5);
      } else if (t.kind === 'poplar') {
        g.fillStyle = hz('#3c342b', 0.25); g.fillRect(t.x - 1.5, B - 30, 3, 33);
        foliage(g, t.x, B - t.h * 0.55, t.r * 0.42, t.h * 0.42, (t.r * t.h / 14) | 0, t.s, MIDPAL, 5.5);
      } else foliage(g, t.x, B - 12, t.w * 0.5, 16, (t.w * 1.2) | 0, t.s, MIDPAL, 5.5);
    }
    // understory under the copses so trunks don't stand bare
    for (const t of MIDT) { if (t.kind !== 'tree' || t.x < r.x0 - 80 || t.x > r.x1 + 80 || (t.s % 3) === 0) continue; foliage(g, t.x + 10, B - 14, 38, 15, 70, t.s + 9, MIDPAL, 5.5); }
    groundBand(g, r, B + 2, hz('#7a9150', 0.2), hz('#5e7a3a', 0.14), 1.5);
    // a few distant flowers and tufts in the meadow
    const rng = mulberry32(((r.x0 / 64) | 0) + 77); g.fillStyle = hz('#e8e2c8', 0.25);
    for (let i = 0; i < (r.x1 - r.x0) / 18; i++) { const x = r.x0 + rng() * (r.x1 - r.x0), y = B + 4 + rng() * 40; g.fillRect(x, y, 1.2, 1.2); }
  } });
}
const NEART = [];
{ const rng = mulberry32(91), p = 0.8; for (let x = -900; x < 3800 * p + 900; x += 18 + rng() * 55) { const k = rng(); NEART.push({ x, kind: k < 0.62 ? 'shrub' : 'grass', r: 16 + rng() * 24, h: 95 + rng() * 50, s: (rng() * 1e6) | 0 }); } }
const NEARPAL = { leafDk: hz('#223a22', 0.05), leaf: hz('#33532a', 0.05), leafMid: hz('#4b6d33', 0.05), leafLit: hz('#71903f', 0.06), leafSun: hz('#9aa850', 0.07) };
{ const p = 0.8, B = baseY(p);
  BG.near = new TileLayer({ p, resMul: 0.9, maxRes: 1.75, T: 512, bounds: [-900, B - 200, 3900, 1800], draw(g, r) {
    for (const t of NEART) {
      if (t.x < r.x0 - 120 || t.x > r.x1 + 120) continue;
      if (t.kind === 'shrub') foliage(g, t.x, B - t.r * 0.45, t.r * 1.3, t.r * 0.6, (t.r * t.r / 4) | 0, t.s, NEARPAL, 7.5);
      else if (t.kind === 'tree') {
        g.fillStyle = hz('#4a3c30', 0.1); g.beginPath(); g.moveTo(t.x - 4, B + 3); g.lineTo(t.x - 1.5, B - t.h * 0.7); g.lineTo(t.x + 1.5, B - t.h * 0.7); g.lineTo(t.x + 4.5, B + 3); g.fill();
        foliage(g, t.x, B - t.h * 0.78, t.r * 1.4, t.r * 1.05, (t.r * t.r / 3.5) | 0, t.s, NEARPAL, 8);
      } else { const rng = mulberry32(t.s); g.strokeStyle = hz('#5d7833', 0.12); g.lineWidth = 1.1; for (let i = 0; i < 26; i++) { const x = t.x + (rng() - 0.5) * 30, h = 14 + rng() * 26, a = (rng() - 0.5) * 0.5; g.beginPath(); g.moveTo(x, B + 2); g.quadraticCurveTo(x + Math.sin(a) * h * 0.5, B - h * 0.6, x + Math.sin(a) * h, B - h); g.stroke(); } }
    }
    groundBand(g, r, B + 2, hz('#78924a', 0.1), hz('#5b7637', 0.05), 2);
    const rng = mulberry32(((r.x0 / 64) | 0) + 99);
    for (let i = 0; i < (r.x1 - r.x0) / 4; i++) { const x = r.x0 + rng() * (r.x1 - r.x0), y = B + 3 + rng() * 46, h = 3 + rng() * 5; g.strokeStyle = rng() < 0.5 ? 'rgba(70,95,40,0.5)' : 'rgba(150,160,80,0.35)'; g.lineWidth = 0.8; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (rng() - 0.5) * 2, y - h); g.stroke(); }
    g.fillStyle = 'rgba(240,232,200,0.6)'; for (let i = 0; i < (r.x1 - r.x0) / 40; i++) { g.fillRect(r.x0 + rng() * (r.x1 - r.x0), B + 6 + rng() * 40, 1.6, 1.6); }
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
    g.lineWidth = 1; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + (rng() - 0.5) * 4, y - h * 0.6, x + (rng() - 0.5) * 6, y - h); g.stroke();
  }
  // leaf litter
  for (const l of LEAFLITTER) {
    if (l.x < x0 - 10 || l.x > x1 + 10 || isWater(l.x)) continue; const y = groundAt(l.x) + l.dy; const k = 1 - l.dy / 400;
    g.fillStyle = l.c < 0.4 ? `rgba(160,110,50,${0.55 * k})` : l.c < 0.7 ? `rgba(190,150,60,${0.5 * k})` : `rgba(120,70,40,${0.5 * k})`;
    g.beginPath(); leafShape(g, l.x, y, 7, 2.6, l.a); g.fill();
  }
  // dark falloff toward viewer
  const df = g.createLinearGradient(0, 1150, 0, 1500); df.addColorStop(0, 'rgba(8,10,6,0)'); df.addColorStop(1, 'rgba(8,10,6,0.35)'); g.fillStyle = df; g.fillRect(x0, 1100, x1 - x0, 500);
  g.restore();
  // lit rim along top of ground
  g.beginPath(); for (let x = x0; x <= x1; x += 3) { const y = groundAt(x) + 1; x === x0 ? g.moveTo(x, y) : g.lineTo(x, y); }
  g.strokeStyle = 'rgba(200,200,120,0.25)'; g.lineWidth = 2; g.stroke();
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
  const s = SCN.stump, x = s.x, w = s.w, gy = groundAt(x) + 6, top = s.top; const rng = mulberry32(61);
  g.beginPath(); g.moveTo(x - w / 2, top); g.lineTo(x - w / 2 - 6, gy); g.quadraticCurveTo(x, gy + 6, x + w / 2 + 7, gy); g.lineTo(x + w / 2, top); g.closePath();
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
  const rng = mulberry32(73); const x = SCN.anvil.x, gy = groundAt(x) + 8;
  rockBody(g, [[1416, gy], [1418, 1068], [1426, 1056], [1444, 1048], [1478, 1044], [1514, 1046], [1532, 1054], [1542, 1072], [1544, gy + 2], [1480, gy + 6]], rng, { moss: 5 });
  g.fillStyle = 'rgba(230,220,195,0.25)'; g.beginPath(); g.ellipse(1478, 1048, 40, 4, 0, 0, TAU); g.fill();
}
function drawPondRocks(g) {
  const rng = mulberry32(74);
  rockBody(g, [[1960, 1150], [1962, 1124], [1972, 1114], [1990, 1111], [2004, 1116], [2010, 1132], [2006, 1152]], rng, { moss: 2 });
  rockBody(g, [[1640, groundAt(1640) + 6], [1646, 1102], [1662, 1094], [1680, 1098], [1690, 1112], [1692, 1130]], rng, { moss: 3 });
  // waterfall stack
  rockBody(g, [[2372, 1150], [2370, 1100], [2382, 1074], [2394, 1062], [2420, 1068], [2440, 1090], [2446, 1140], [2410, 1158]], rng, { moss: 4, base: '#7f7c70' });
  rockBody(g, [[2396, 1066], [2402, 1048], [2420, 1038], [2448, 1037], [2470, 1046], [2482, 1068], [2476, 1090], [2440, 1094], [2412, 1084]], rng, { moss: 6 });
  rockBody(g, [[2440, 1100], [2446, 1080], [2470, 1070], [2500, 1076], [2512, 1098], [2506, 1118], [2470, 1120]], rng, { moss: 4 });
  for (let i = 0; i < 9; i++) { const x = 1560 + rng() * 120; const y = groundAt(x) + 2; rockBody(g, blobPts(x, y, 6 + rng() * 7, 4 + rng() * 4, rng, 9, 0.2), rng, {}); }
  for (let i = 0; i < 7; i++) { const x = 2350 + rng() * 260; const y = groundAt(x) + 2; rockBody(g, blobPts(x, y, 5 + rng() * 8, 4 + rng() * 4, rng, 9, 0.2), rng, {}); }
}
function drawLog(g) {
  const l = SCN.log, rng = mulberry32(75), r = l.r;
  const top = x => logTop(x), bot = x => groundAt(x) + 4;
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
  const x = SCN.post.x, top = SCN.post.top, gy = groundAt(x) + 6;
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
      if (yt > gy + 4) { x = xm + 2; continue; }
      const h = Math.min(19, gy + 6 - yt);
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
const MAIN = new TileLayer({ p: 1, resMul: 1, maxRes: 2, T: 400, maxTiles: 34, bounds: [0, 200, 3800, 1500],
  boxes: [[0, 200, 1200, 1500], [0, 860, 3800, 1500]],
  draw(g, r) {
    drawEdges(g, r);
    if (r.x0 < 1200 && r.y0 < 1150) drawTreeTile(g, r);
    if (r.x1 > 900 && r.x0 < 1400) drawBushBody(g);
    if (r.x1 > 3180 && r.x0 < 3600) drawWall(g);
    drawGroundTile(g, r);
    if (r.x0 < 760 && r.x1 > 520) drawRoots(g);
    if (r.x0 < 1060 && r.x1 > 900) drawStump(g);
    if (r.x0 < 1560 && r.x1 > 1400) drawAnvil(g);
    if (r.x0 < 2620 && r.x1 > 1540) drawPondRocks(g);
    if (r.x0 < 3200 && r.x1 > 2740) drawLog(g);
    if (r.x0 < 3240 && r.x1 > 3170) drawPost(g);
    for (const f of FERNS) { if (f.x < r.x0 - 80 || f.x > r.x1 + 80) continue; const y = groundAt(f.x) + 2; const rng = mulberry32(f.s); for (let k = 0; k < 4; k++) fern(g, f.x + (rng() - 0.5) * 8, y, f.len * (0.7 + rng() * 0.5), -PI / 2 + (k - 1.5) * 0.45 + (rng() - 0.5) * 0.2, f.s + k, rng() < 0.5 ? '#3f6029' : '#4f7231', '#7c9a3e'); }
  } });
