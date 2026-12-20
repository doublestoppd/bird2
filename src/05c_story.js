// ---------- the storybook look: a pop-up book made of printed card ----------
// Three things turn the scene into a pop-up book:
//  1. printed, not airbrushed: every gradient is printed as two to five flat tones with crisp edges between them (like
//     screen-printed ink), and soft glows and hazes (gradients that fade to nothing) are simply left out.
//  2. cut-out card: each cached piece of scenery (the distant hills, the forest, the meadow, the tree, the rocks, the
//     clouds) is a printed card with a fibre texture, a pale cut edge catching the light, and a soft shadow on whatever
//     stands behind it, so the layers read as paper standing at different depths.
//  3. paper puppets: the animals are drawn the same way, each with a pale cut edge all round and a shadow on the page.
// Atmospherics that read as glossy and generic (floating motes, sunbeams, haze bands, vignette, film grain) are dropped:
// in a pop-up book, depth comes from paper and shadow.
const STORY = {
  on: false,
  set(on) {
    if (on === this.on) return; this.on = on;
    if (typeof storyArt === 'function') storyArt(on); // the storybook's own palette and building blocks
    for (const L of [MAIN, PROPS, LIMBS, BG.hills, BG.ridge, BG.forest, BG.mid, BG.near]) if (L) L.flush();
    if (typeof CROWN !== 'undefined' && CROWN.cache) { for (const e of CROWN.cache.values()) e.c.width = e.c.height = 0; CROWN.cache.clear(); CROWN.px = 0; }
    if (typeof FSPR !== 'undefined') { FSPR.length = 0; initFoliageSprites(); }
    if (typeof rebuildClouds === 'function') rebuildClouds();
    if (typeof BGC !== 'undefined') BGC.key = '';
  },
};
// ---- 1. printing: gradients become flat tones ----
class PrintGrad {
  constructor(kind, a) { this.kind = kind; this.a = a; this.stops = []; this.ok = true; }
  addColorStop(o, c) { const p = typeof c === 'string' ? parseCol(c) : null; if (!p) this.ok = false; this.stops.push([o, p, c]); }
  at(t) { const S = this.stops; if (!S.length) return [0, 0, 0, 0]; if (S.length > 1 && !this.sorted) { S.sort((a, b) => a[0] - b[0]); this.sorted = true; }
    if (t <= S[0][0]) return S[0][1]; for (let i = 1; i < S.length; i++) if (t <= S[i][0]) { const [o0, c0] = S[i - 1], [o1, c1] = S[i], u = (t - o0) / ((o1 - o0) || 1); return [c0[0] + (c1[0] - c0[0]) * u, c0[1] + (c1[1] - c0[1]) * u, c0[2] + (c1[2] - c0[2]) * u, c0[3] + (c1[3] - c0[3]) * u]; }
    return S[S.length - 1][1]; }
  // a glow or a haze: fades to (almost) nothing across its length
  get fades() { let lo = 1, hi = 0; for (const s of this.stops) { lo = Math.min(lo, s[1][3]); hi = Math.max(hi, s[1][3]); } return lo < 0.06 && hi - lo > 0.04; }
}
const pcol = c => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${+c[3].toFixed(3)})`;
// fill a region (a path, or the canvas inside the current clip) with the gradient printed as n flat bands
function printBands(g, grad, region, rule, n) {
  const BIG = 1e5;
  g.save(); if (region) g.clip(region, rule === 'evenodd' ? 'evenodd' : 'nonzero');
  if (grad.kind === 'lin') {
    const [x0, y0, x1, y1] = grad.a, dx = x1 - x0, dy = y1 - y0, L = Math.hypot(dx, dy) || 1, nx = -dy / L * BIG, ny = dx / L * BIG;
    for (let k = 0; k < n; k++) {
      const t0 = k === 0 ? -BIG / L : k / n, t1 = k === n - 1 ? BIG / L : (k + 1) / n, tm = (k + 0.5) / n;
      const a = [x0 + dx * t0, y0 + dy * t0], b = [x0 + dx * t1, y0 + dy * t1], p = new Path2D();
      p.moveTo(a[0] + nx, a[1] + ny); p.lineTo(b[0] + nx, b[1] + ny); p.lineTo(b[0] - nx, b[1] - ny); p.lineTo(a[0] - nx, a[1] - ny); p.closePath();
      g.fillStyle = pcol(grad.at(tm)); g.fill(p);
    }
  } else {
    const [x0, y0, r0, x1, y1, r1] = grad.a; const p = new Path2D(); p.rect(-BIG, -BIG, BIG * 2, BIG * 2);
    g.fillStyle = pcol(grad.at(0.82)); g.fill(p);
    for (const [t, ti] of [[0.62, 0.45], [0.3, 0.14]]) { const q = new Path2D(); q.arc(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, Math.max(0, r0 + (r1 - r0) * t), 0, TAU); g.fillStyle = pcol(grad.at(ti)); g.fill(q); }
  }
  g.restore();
}
// wrap a 2D context so whatever is drawn through it comes out printed
function storyCtx(g) {
  let path = new Path2D(), fillG = null, strokeG = null;
  const own = {
    createLinearGradient(x0, y0, x1, y1) { return new PrintGrad('lin', [x0, y0, x1, y1]); },
    createRadialGradient(x0, y0, r0, x1, y1, r1) { return new PrintGrad('rad', [x0, y0, r0, x1, y1, r1]); },
    beginPath() { path = new Path2D(); g.beginPath(); },
    moveTo(x, y) { path.moveTo(x, y); g.moveTo(x, y); }, lineTo(x, y) { path.lineTo(x, y); g.lineTo(x, y); },
    quadraticCurveTo(a, b, x, y) { path.quadraticCurveTo(a, b, x, y); g.quadraticCurveTo(a, b, x, y); },
    bezierCurveTo(a, b, c, d, x, y) { path.bezierCurveTo(a, b, c, d, x, y); g.bezierCurveTo(a, b, c, d, x, y); },
    arc(x, y, r, a0, a1, ccw) { path.arc(x, y, r, a0, a1, ccw); g.arc(x, y, r, a0, a1, ccw); },
    arcTo(a, b, c, d, r) { path.arcTo(a, b, c, d, r); g.arcTo(a, b, c, d, r); },
    ellipse(x, y, rx, ry, rot, a0, a1, ccw) { path.ellipse(x, y, rx, ry, rot, a0, a1, ccw); g.ellipse(x, y, rx, ry, rot, a0, a1, ccw); },
    rect(x, y, w, h) { path.rect(x, y, w, h); g.rect(x, y, w, h); }, closePath() { path.closePath(); g.closePath(); },
    fill(a, b) {
      const G = fillG; if (!G) { if (a && typeof a === 'object') g.fill(a, b); else if (a) g.fill(a); else g.fill(); return; }
      if (G.fades) return; // glows and hazes are left out
      const region = a && typeof a === 'object' ? a : path, rule = a && typeof a === 'object' ? b : a;
      printBands(g, G, region, rule, 3);
    },
    fillRect(x, y, w, h) {
      const G = fillG; if (!G) { g.fillRect(x, y, w, h); return; }
      if (G.fades) return; const r = new Path2D(); r.rect(x, y, w, h); printBands(g, G, r, 'nonzero', Math.abs(w * h) > 2e5 ? 5 : 3);
    },
  };
  const bound = {};
  return new Proxy(g, {
    get(t, k) { if (k === 'fillStyle') return fillG || t.fillStyle; if (k === 'strokeStyle') return strokeG || t.strokeStyle;
      if (Object.prototype.hasOwnProperty.call(own, k)) return own[k]; const v = t[k]; return typeof v === 'function' ? (bound[k] || (bound[k] = v.bind(t))) : v; },
    set(t, k, v) {
      if (k === 'fillStyle') { if (v instanceof PrintGrad) { if (v.ok) { fillG = v; t.fillStyle = pcol(v.at(0.5)); } else { fillG = null; t.fillStyle = v.stops.length ? v.stops[0][2] : '#000'; } } else { fillG = null; t.fillStyle = v; } return true; }
      if (k === 'strokeStyle') { if (v instanceof PrintGrad) { strokeG = v; t.strokeStyle = v.ok ? pcol(v.at(0.5)) : '#000'; } else { strokeG = null; t.strokeStyle = v; } return true; }
      t[k] = v; return true;
    },
  });
}
// ---- 2. card: paper fibres, a pale cut edge, a shadow on the layer behind ----
let FIBRE = null;
function fibrePattern(g) { // a sheet of card: soft mottling and fine fibres, light and dark, drawn over printed areas
  if (!FIBRE) {
    const N = 256, c = makeCanvas(N, N), x = c.getContext('2d'), im = x.createImageData(N, N), R = mulberry32(77);
    for (let i = 0; i < N * N; i++) { const v = R() - 0.5; const lt = v > 0; im.data[i * 4] = lt ? 255 : 60; im.data[i * 4 + 1] = lt ? 250 : 48; im.data[i * 4 + 2] = lt ? 236 : 34; im.data[i * 4 + 3] = Math.abs(v) * 34; }
    x.putImageData(im, 0, 0);
    for (let i = 0; i < 160; i++) { const a = R() * TAU, l = 3 + R() * 9, px = R() * N, py = R() * N; x.strokeStyle = R() < 0.5 ? 'rgba(255,250,236,0.16)' : 'rgba(70,55,38,0.12)'; x.lineWidth = 0.6; x.beginPath(); x.moveTo(px, py); x.quadraticCurveTo(px + Math.cos(a + 0.6) * l * 0.5, py + Math.sin(a + 0.6) * l * 0.5, px + Math.cos(a) * l, py + Math.sin(a) * l); x.stroke(); }
    FIBRE = c;
  }
  return g.createPattern(FIBRE, 'repeat');
}
const CUT = { rim: 'rgba(255,250,236,0.62)', shadow: 'rgba(52,40,30,1)', rimW: 0.9, sx: 4, sy: 6, sa: 0.4, margin: 12 };
const CUT_LEAF = { ...CUT, rim: 'rgba(255,250,236,0.5)', rimW: 0.7, sx: 3, sy: 5, sa: 0.34, margin: 10 }, CUT_CLOUD = { ...CUT, rim: 'rgba(255,255,255,1)', shadow: 'rgba(70,90,120,1)', rimW: 1.4, sx: 6, sy: 9, sa: 0.22, margin: 16 };
// c: a printed piece already drawn; k: canvas px per world unit; drawM(g, m) draws the same piece again with a margin
// of m world units all round; (wx, wy): the piece's world origin, so the fibres stay put across tiles
function storyCut(c, k, drawM, wx, wy, cut = CUT) {
  const g = c.getContext('2d'), W = c.width, H = c.height, mp = Math.round(cut.margin * k);
  g.save(); g.setTransform(1, 0, 0, 1, 0, 0);
  // fibres on the printed surface
  g.globalCompositeOperation = 'source-atop'; const pat = fibrePattern(g), fs = Math.max(0.6, k * 0.8);
  g.translate(-wx * k % (256 * fs), -wy * k % (256 * fs)); g.scale(fs, fs); g.fillStyle = pat; g.fillRect(0, 0, W / fs + 512, H / fs + 512);
  g.setTransform(1, 0, 0, 1, 0, 0);
  // the piece's silhouette, with a margin so edges near the tile border are right
  const s = makeCanvas(W + mp * 2, H + mp * 2), sg = s.getContext('2d'); drawM(sg, cut.margin);
  sg.setTransform(1, 0, 0, 1, 0, 0); sg.globalCompositeOperation = 'source-in';
  // the cut edge: a pale line where the card's edge catches the light
  sg.fillStyle = cut.rim; sg.fillRect(0, 0, s.width, s.height);
  g.globalCompositeOperation = 'destination-over'; const r = Math.max(1, cut.rimW * k);
  g.drawImage(s, -mp - r * 0.7, -mp - r); g.drawImage(s, -mp + r * 0.5, -mp - r * 0.6);
  // and its shadow on what stands behind: soft, a little down and to the right
  sg.fillStyle = cut.shadow; sg.fillRect(0, 0, s.width, s.height);
  const ox = cut.sx * k, oy = cut.sy * k, j = Math.max(1, k * 1.6);
  g.globalAlpha = cut.sa * 0.45; for (const [a, b] of [[0, 0], [j, j], [-j, j * 0.5], [j * 0.5, -j]]) g.drawImage(s, -mp + ox + a, -mp + oy + b);
  g.globalAlpha = cut.sa * 0.25; g.drawImage(s, -mp + ox * 1.6, -mp + oy * 1.6);
  g.restore(); s.width = s.height = 0;
}
// ---- 3. puppets: an animal drawn off the page, then set on it with a cut edge and a shadow ----
const PUP = { c: null, s: null };
function drawPuppet(ctx, bx0, by0, bx1, by1, fn) {
  const v = View, k = v.z * v.dpr, W = Math.ceil((bx1 - bx0) * k), H = Math.ceil((by1 - by0) * k);
  if (W < 4 || H < 4 || W > 2400 || H > 2400) { fn(storyCtx(ctx)); return; }
  if (!PUP.c || PUP.c.width < W || PUP.c.height < H) { PUP.c = makeCanvas(Math.max(W, PUP.c ? PUP.c.width : 0), Math.max(H, PUP.c ? PUP.c.height : 0)); PUP.s = makeCanvas(PUP.c.width, PUP.c.height); }
  const c = PUP.c, g = c.getContext('2d'), s = PUP.s, sg = s.getContext('2d');
  g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; g.clearRect(0, 0, W + 2, H + 2);
  g.setTransform(k, 0, 0, k, -bx0 * k, -by0 * k); fn(storyCtx(g));
  g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'source-atop'; g.fillStyle = fibrePattern(g); g.fillRect(0, 0, W, H); g.globalCompositeOperation = 'source-over';
  sg.setTransform(1, 0, 0, 1, 0, 0); sg.globalCompositeOperation = 'source-over'; sg.clearRect(0, 0, W + 2, H + 2); sg.drawImage(c, 0, 0);
  sg.globalCompositeOperation = 'source-in'; sg.fillStyle = 'rgb(255,250,238)'; sg.fillRect(0, 0, W, H); sg.globalCompositeOperation = 'source-over';
  const X = ((bx0 - v.cx) * v.z + v.sw / 2) * v.dpr, Y = ((by0 - v.cy) * v.z + v.sh / 2) * v.dpr, r = Math.max(1, 1.3 * v.dpr * Math.min(1.6, v.z));
  ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); const ga = ctx.globalAlpha;
  for (const [a, b] of [[-r, -r], [r, -r], [-r, r], [r, r], [0, -r * 1.3], [0, r * 1.3]]) ctx.drawImage(s, 0, 0, W, H, X + a, Y + b, W, H); // the cut edge
  ctx.shadowColor = 'rgba(46,34,24,0.32)'; ctx.shadowOffsetX = 3 * v.dpr * Math.min(1.6, v.z); ctx.shadowOffsetY = 4 * v.dpr * Math.min(1.6, v.z); ctx.shadowBlur = 3 * v.dpr;
  ctx.globalAlpha = ga; ctx.drawImage(c, 0, 0, W, H, X, Y, W, H);
  ctx.restore();
}
