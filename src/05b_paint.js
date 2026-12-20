// ---------- painted at the source: brushwork added as the scenery is drawn ----------
// When the 'painted' look is on, the cached scenery tiles (and, more lightly, the animals) are drawn through a thin
// wrapper around the canvas. It follows each shape as it is built, and after the shape is filled it lays brush strokes
// inside it (clipped to the shape, running along it, in nearby shades of its own colour) and a broken dry-brush edge
// around it. The marks are part of the drawing, at full resolution, so the result is crisp, not blurred. Tiles are drawn
// once and cached, so it costs almost nothing per frame. Strokes are seeded from the shape's own bounds, so a shape cut
// across two tiles gets the same strokes on both sides of the seam.
const PAINT = {
  on: false,
  set(on) {
    if (on === this.on) return; this.on = on;
    // everything cached is redrawn with (or without) brushwork
    for (const L of [MAIN, PROPS, LIMBS, BG.hills, BG.ridge, BG.forest, BG.mid, BG.near]) if (L) L.flush();
    if (typeof CROWN !== 'undefined' && CROWN.cache) { for (const e of CROWN.cache.values()) e.c.width = e.c.height = 0; CROWN.cache.clear(); CROWN.px = 0; }
    if (typeof FSPR !== 'undefined') { FSPR.length = 0; initFoliageSprites(); }
    if (typeof BGC !== 'undefined') BGC.key = '';
  },
};
function parseCol(s) {
  if (s[0] === '#') { const n = parseInt(s.slice(1), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255, 1]; }
  const m = s.match(/[\d.]+/g); return m ? [+m[0], +m[1], +m[2], m[3] === undefined ? 1 : +m[3]] : null;
}
const colStr = (c, a = 1) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`;
function shiftCol(c, k, warm) { // k > 0 lighter, k < 0 darker; warm nudges the hue a little
  const t = k > 0 ? [255, 250, 236] : [18, 14, 26], a = Math.abs(k);
  return [c[0] + (t[0] - c[0]) * a + warm * 14, c[1] + (t[1] - c[1]) * a + warm * 4, c[2] + (t[2] - c[2]) * a - warm * 12];
}
const bbHash = bb => ((Math.round(bb[0]) * 73856093) ^ (Math.round(bb[1]) * 19349663) ^ (Math.round(bb[2]) * 83492791) ^ (Math.round(bb[3]) * 4256249)) >>> 0;
// wrap a 2D context; opt.anim: a moving animal (fewer, smaller strokes, seeded by draw order so they move with it)
function paintCtx(g, opt = {}) {
  let path = new Path2D(), bb = [1e9, 1e9, -1e9, -1e9], nFill = 0;
  const grow = (x, y) => { if (x < bb[0]) bb[0] = x; if (y < bb[1]) bb[1] = y; if (x > bb[2]) bb[2] = x; if (y > bb[3]) bb[3] = y; };
  const own = {
    beginPath() { path = new Path2D(); bb = [1e9, 1e9, -1e9, -1e9]; g.beginPath(); },
    moveTo(x, y) { path.moveTo(x, y); grow(x, y); g.moveTo(x, y); },
    lineTo(x, y) { path.lineTo(x, y); grow(x, y); g.lineTo(x, y); },
    quadraticCurveTo(a, b, x, y) { path.quadraticCurveTo(a, b, x, y); grow(a, b); grow(x, y); g.quadraticCurveTo(a, b, x, y); },
    bezierCurveTo(a, b, c, d, x, y) { path.bezierCurveTo(a, b, c, d, x, y); grow(a, b); grow(c, d); grow(x, y); g.bezierCurveTo(a, b, c, d, x, y); },
    arc(x, y, r, a0, a1, ccw) { path.arc(x, y, r, a0, a1, ccw); grow(x - r, y - r); grow(x + r, y + r); g.arc(x, y, r, a0, a1, ccw); },
    arcTo(a, b, c, d, r) { path.arcTo(a, b, c, d, r); grow(a, b); grow(c, d); g.arcTo(a, b, c, d, r); },
    ellipse(x, y, rx, ry, rot, a0, a1, ccw) { path.ellipse(x, y, rx, ry, rot, a0, a1, ccw); const m = Math.max(rx, ry); grow(x - m, y - m); grow(x + m, y + m); g.ellipse(x, y, rx, ry, rot, a0, a1, ccw); },
    rect(x, y, w, h) { path.rect(x, y, w, h); grow(x, y); grow(x + w, y + h); g.rect(x, y, w, h); },
    closePath() { path.closePath(); g.closePath(); },
    fill(a, b) {
      if (a && typeof a === 'object') { g.fill(a, b); brush(g, a, null, b, nFill++, opt); } // a reusable path: no bounds to read, so paint across the canvas, clipped to it
      else { a ? g.fill(a) : g.fill(); brush(g, path, bb, a, nFill++, opt); }
    },
  };
  const bound = {};
  return new Proxy(g, {
    get(t, k) { if (Object.prototype.hasOwnProperty.call(own, k)) return own[k]; const v = t[k]; return typeof v === 'function' ? (bound[k] || (bound[k] = v.bind(t))) : v; },
    set(t, k, v) { t[k] = v; return true; },
  });
}
function brush(g, path, bb, rule, idx, opt) {
  const m = g.getTransform(), sc = Math.sqrt(Math.abs(m.a * m.d - m.b * m.c)) || 1; // device pixels per drawing unit
  if (!bb) { // the whole canvas, in drawing units
    const inv = m.inverse(), W = g.canvas.width, H = g.canvas.height, pts = [[0, 0], [W, 0], [0, H], [W, H]].map(([x, y]) => [inv.a * x + inv.c * y + inv.e, inv.b * x + inv.d * y + inv.f]);
    bb = [Math.min(...pts.map(p => p[0])), Math.min(...pts.map(p => p[1])), Math.max(...pts.map(p => p[0])), Math.max(...pts.map(p => p[1]))];
  }
  const w = bb[2] - bb[0], h = bb[3] - bb[1]; if (!(w > 0 && h > 0)) return;
  const area = w * h * sc * sc; if (area < (opt.anim ? 1400 : 300)) return; // too small to carry brush marks
  const fs = g.fillStyle, solid = typeof fs === 'string' ? parseCol(fs) : null; if (solid && solid[3] < 0.05) return;
  const R = mulberry32(opt.anim ? idx * 7919 + 17 : bbHash(bb) + idx * 0);
  const ga = g.globalAlpha, bw = (opt.anim ? 3 : 5) / sc, small = Math.min(w, h) * sc;
  // strokes run along the shape: its long axis, or a direction of its own
  const ang = (w > h * 1.5 ? 0 : h > w * 1.5 ? PI / 2 : R() * PI) + (R() - 0.5) * 0.5;
  const n = Math.min(opt.anim ? 18 : 240, Math.round(area / (opt.anim ? 700 : 260)));
  g.save(); g.clip(path, rule === 'evenodd' ? 'evenodd' : 'nonzero'); g.lineCap = 'round'; g.setLineDash([]);
  for (let i = 0; i < n; i++) {
    const x = bb[0] + R() * w, y = bb[1] + R() * h, L = Math.min(bw * (4 + R() * 7), Math.max(w, h)), a = ang + (R() - 0.5) * 0.55, bend = (R() - 0.5) * L * 0.35;
    const k = (R() - 0.5) * (solid ? 0.55 : 1), warm = (R() - 0.5) * 1.6;
    if (solid) { g.strokeStyle = colStr(shiftCol(solid, k, warm)); g.globalAlpha = ga * solid[3] * (0.45 + R() * 0.4); }
    else { g.strokeStyle = k > 0 ? 'rgb(255,247,228)' : 'rgb(24,18,12)'; g.globalAlpha = ga * (0.13 + R() * 0.15); }
    const dx = Math.cos(a) * L / 2, dy = Math.sin(a) * L / 2, s = new Path2D();
    s.moveTo(x - dx, y - dy); s.quadraticCurveTo(x - Math.sin(a) * bend, y + Math.cos(a) * bend, x + dx, y + dy);
    g.lineWidth = bw * (0.55 + R() * 0.9); g.stroke(s);
    if (!opt.anim && R() < 0.5) { g.lineWidth = bw * 0.22; g.globalAlpha *= 0.8; const o = bw * 0.45, s2 = new Path2D(); s2.moveTo(x - dx - Math.sin(a) * o, y - dy + Math.cos(a) * o); s2.lineTo(x + dx - Math.sin(a) * o, y + dy + Math.cos(a) * o); g.stroke(s2); } // a bristle line
  }
  // a dry-brush edge: the outline, broken, a shade darker than the paint inside
  if (small > (opt.anim ? 14 : 8)) {
    g.globalAlpha = ga * (solid ? solid[3] : 1) * 0.55; g.strokeStyle = solid ? colStr(shiftCol(solid, -0.32, 0)) : 'rgb(28,20,12)';
    g.lineWidth = (opt.anim ? 1.4 : 2.2) / sc; g.setLineDash([(5 + R() * 9) / sc, (2 + R() * 5) / sc, (2 + R() * 4) / sc, (1 + R() * 3) / sc]); g.stroke(path);
  }
  g.restore();
}
