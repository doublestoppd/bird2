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
    this.repaint();
  },
  // redraw every cached piece of scenery (after the palettes change: the storybook turning on, or the season turning)
  repaint() {
    for (const L of [MAIN, PROPS, LIMBS, BG.hills, BG.ridge, BG.forest, BG.mid, BG.near]) if (L) L.flush();
    if (typeof CROWN !== 'undefined' && CROWN.cache) { for (const e of CROWN.cache.values()) e.c.width = e.c.height = 0; CROWN.cache.clear(); CROWN.px = 0; }
    if (typeof FSPR !== 'undefined') { FSPR.length = 0; initFoliageSprites(); }
    if (typeof rebuildClouds === 'function') rebuildClouds();
    if (typeof BGC !== 'undefined') BGC.key = '';
    if (typeof SBSKY !== 'undefined') SBSKY.key = '';
  },
};
function parseCol(s) { // '#rrggbb' or 'rgb(a)(...)' -> [r, g, b, a]
  if (s[0] === '#') { const n = parseInt(s.slice(1), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255, 1]; }
  const m = s.match(/[\d.]+/g); return m ? [+m[0], +m[1], +m[2], m[3] === undefined ? 1 : +m[3]] : null;
}
// ---- 1. printing: gradients become flat tones ----
class PrintGrad {
  constructor(kind, a, pastel) { this.kind = kind; this.a = a; this.stops = []; this.ok = true; this.pastel = pastel; }
  addColorStop(o, c) { if (this.pastel && typeof c === 'string') c = pastelStr(c); const p = typeof c === 'string' ? parseCol(c) : null; if (!p) this.ok = false; this.stops.push([o, p, c]); }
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
// the animals' colours, as paper: lifted toward cream, and the near-blacks softened to a deep plum-indigo
const PASTEL = new Map();
function pastelStr(s) {
  let v = PASTEL.get(s); if (v !== undefined) return v;
  let c = s[0] === '#' && s.length === 4 ? parseCol('#' + s[1] + s[1] + s[2] + s[2] + s[3] + s[3]) : parseCol(s);
  if (!c || c.some(x => !isFinite(x))) v = s;
  else { c = [lerp(c[0], 255, 0.16), lerp(c[1], 246, 0.16), lerp(c[2], 238, 0.16), c[3]]; const l = 0.3 * c[0] + 0.59 * c[1] + 0.11 * c[2];
    if (l < 96) { const k = (96 - l) / 96 * 0.75; c = [lerp(c[0], 74, k), lerp(c[1], 63, k), lerp(c[2], 102, k), c[3]]; } v = pcol(c); }
  if (PASTEL.size > 6000) PASTEL.clear(); PASTEL.set(s, v); return v;
}
// wrap a 2D context so whatever is drawn through it comes out printed (o.pastel: in the animals' paper colours too)
function storyCtx(g, o) { // (one wrapper per context and kind, made once: wrapping every frame was a steady source of garbage)
  const pa = !!(o && o.pastel), key = pa ? '_scP' : '_scN'; if (g[key]) return g[key];
  let path = new Path2D(), fillG = null, strokeG = null;
  const own = {
    createLinearGradient(x0, y0, x1, y1) { return new PrintGrad('lin', [x0, y0, x1, y1], pa); },
    createRadialGradient(x0, y0, r0, x1, y1, r1) { return new PrintGrad('rad', [x0, y0, r0, x1, y1, r1], pa); },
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
  return g[key] = new Proxy(g, {
    get(t, k) { if (k === 'fillStyle') return fillG || t.fillStyle; if (k === 'strokeStyle') return strokeG || t.strokeStyle;
      if (Object.prototype.hasOwnProperty.call(own, k)) return own[k]; const v = t[k]; return typeof v === 'function' ? (bound[k] || (bound[k] = v.bind(t))) : v; },
    set(t, k, v) {
      if (pa && typeof v === 'string' && (k === 'fillStyle' || k === 'strokeStyle')) v = pastelStr(v);
      if (k === 'fillStyle') { if (v instanceof PrintGrad) { if (v.ok) { fillG = v; t.fillStyle = pcol(v.at(0.5)); } else { fillG = null; t.fillStyle = v.stops.length ? v.stops[0][2] : '#000'; } } else { fillG = null; t.fillStyle = v; } return true; }
      if (k === 'strokeStyle') { if (v instanceof PrintGrad) { strokeG = v; t.strokeStyle = v.ok ? pcol(v.at(0.5)) : '#000'; } else { strokeG = null; t.strokeStyle = v; } return true; }
      t[k] = v; return true;
    },
  });
}
// ---- 2. card: paper fibres, a pale cut edge, a soft shadow on the layer behind ----
// Every sheet of card casts a crisp, warm shadow (offset, never blurred) onto whatever stands behind it: that is what makes
// stacked layers read as paper at different depths. pfill fills a shape as such a sheet; the shadow scales with the
// current transform, so it looks the same at any zoom and in any cached tile.
const SB_SHADOW = 'rgba(90,58,100,0.22)';
const PF = { off: false }; // off while a piece's bare silhouette is drawn (its shadow comes later, from storyCut)
function shadowOn(g, d = 1, col = SB_SHADOW) {
  if (PF.off) return; const m = g.getTransform(), k = Math.hypot(m.a, m.b) || 1;
  g.shadowColor = col; g.shadowBlur = 0; g.shadowOffsetX = 1.2 * k * d; g.shadowOffsetY = 2.6 * k * d; // a crisp, hard-edged shadow, as printed: no blur
}
function pfill(g, P, col, d = 1, rule) { g.save(); shadowOn(g, d); g.fillStyle = col; if (rule) g.fill(P, rule); else g.fill(P); g.restore(); }
function withShadow(g, d, fn) { g.save(); shadowOn(g, d); fn(); g.restore(); }
let FIBRE = null;
function fibrePattern(g) { // a sheet of card: fine, faint mottling and a few fibres, light and dark
  if (!FIBRE) {
    const N = 256, c = makeCanvas(N, N), x = c.getContext('2d'), im = x.createImageData(N, N), R = mulberry32(77);
    for (let i = 0; i < N * N; i++) { const v = R() - 0.5; const lt = v > 0; im.data[i * 4] = 255; im.data[i * 4 + 1] = 250; im.data[i * 4 + 2] = 240; im.data[i * 4 + 3] = lt ? v * 12 : 0; } /* the faintest pale mottling: card, not sandpaper */
    x.putImageData(im, 0, 0);
    for (let i = 0; i < 110; i++) { const a = R() * TAU, l = 3 + R() * 9, px = R() * N, py = R() * N; x.strokeStyle = 'rgba(255,250,240,0.08)'; x.lineWidth = 0.6; x.beginPath(); x.moveTo(px, py); x.quadraticCurveTo(px + Math.cos(a + 0.6) * l * 0.5, py + Math.sin(a + 0.6) * l * 0.5, px + Math.cos(a) * l, py + Math.sin(a) * l); x.stroke(); }
    FIBRE = c;
  }
  return g.createPattern(FIBRE, 'repeat');
}
const CUT = { rim: 'rgba(255,248,238,0.5)', rimW: 0.55, sh: 'rgba(90,58,100,0.22)', sx: 1.6, sy: 3.4, margin: 12 };
const CUT_LEAF = { ...CUT, rim: 'rgba(255,250,240,0.42)', sx: 1.4, sy: 2.8, sh: 'rgba(90,58,100,0.2)', margin: 10 }, CUT_CLOUD = { ...CUT, rim: 'rgba(255,255,255,0)', rimW: 1, sh: 'rgba(90,58,100,0.18)', sx: 2.5, sy: 5, margin: 14, plain: true };
// The cut edge and shadow of a printed piece c (k: canvas px per world unit; (wx, wy): its world origin, so the fibres
// stay put across tiles). The piece's silhouette is c's own alpha, so c must be drawn with a margin of at least
// cut.margin world units round whatever part of it is kept (the tile layers draw a margin and keep the middle). For a
// sprite drawn edge to edge, drawM(g, m) draws it again with such a margin, and its silhouette is taken from that.
function storyCut(c, k, drawM, wx, wy, cut = CUT) {
  const g = c.getContext('2d'), W = c.width, H = c.height, mp = drawM ? Math.round(cut.margin * k) : 0;
  g.save(); g.setTransform(1, 0, 0, 1, 0, 0);
  // fibres on the printed surface
  if (!cut.plain) { g.globalCompositeOperation = 'source-atop'; const pat = fibrePattern(g), fs = Math.max(0.6, k * 0.8);
  g.translate(-wx * k % (256 * fs), -wy * k % (256 * fs)); g.scale(fs, fs); g.fillStyle = pat; g.fillRect(0, 0, W / fs + 512, H / fs + 512); }
  g.setTransform(1, 0, 0, 1, 0, 0);
  if (!drawM) { // the piece's silhouette is its own alpha: draw it onto itself, far off, so only its shadow (the silhouette, in one colour) lands
    const OFF = W + H + 100; g.globalCompositeOperation = 'destination-over'; g.shadowBlur = 0;
    g.shadowColor = cut.rim; g.shadowOffsetX = OFF; g.shadowOffsetY = -Math.max(0.75, cut.rimW * k); g.drawImage(c, -OFF, 0);
    g.shadowColor = cut.sh; g.shadowOffsetX = OFF + cut.sx * k; g.shadowOffsetY = cut.sy * k; g.drawImage(c, -OFF, 0);
    g.restore(); return;
  }
  const s = makeCanvas(W + mp * 2, H + mp * 2), sg = s.getContext('2d');
  if (drawM) { PF.off = true; try { drawM(sg, cut.margin); } finally { PF.off = false; } sg.setTransform(1, 0, 0, 1, 0, 0); } else sg.drawImage(c, 0, 0);
  sg.globalCompositeOperation = 'source-in';
  // the cut edge: a pale line where the card's top edge catches the light; then its crisp shadow on what stands behind
  g.globalCompositeOperation = 'destination-over';
  sg.fillStyle = cut.rim; sg.fillRect(0, 0, s.width, s.height); g.drawImage(s, -mp, -mp - Math.max(0.75, cut.rimW * k));
  sg.fillStyle = cut.sh; sg.fillRect(0, 0, s.width, s.height); g.drawImage(s, -mp + cut.sx * k, -mp + cut.sy * k);
  g.restore(); s.width = s.height = 0;
}
// ---- 3. puppets: an animal drawn off the page, then set on it with a cut edge and a shadow ----
const PUP = { pool: new Map() }, PUP_O = { pastel: true };
/* The work sheets a puppet is put together on, a pair for each size of frame (in steps of 64 or 128 pixels): a small
   animal is never made up on a sheet cut for the biggest one. Drawing a sheet onto the page and then drawing on it again
   makes the browser copy the whole sheet, so a visitor on a sheet sized for the hand paid for the hand's size; and with
   a pair per size, a zoom no longer remade one big sheet every frame as the frames grew. Sizes unused for a few seconds
   are let go. */
function pupSheets(W, H) {
  const q = n => n <= 256 ? Math.ceil(n / 64) * 64 : Math.ceil(n / 128) * 128, w = q(W), h = q(H), key = w * 8192 + h, F = View.frame; let P = PUP.pool.get(key);
  if (!P) { P = { c: makeCanvas(w, h), t: makeCanvas(w + 24, h + 24), last: F }; PUP.pool.set(key, P);
    const drop = k => { const e = PUP.pool.get(k); e.c.width = e.c.height = e.t.width = e.t.height = 0; PUP.pool.delete(k); };
    for (const [k, e] of PUP.pool) if (F - e.last > 90) drop(k);
    while (PUP.pool.size > 6) { let o = null, ol = F; for (const [k, e] of PUP.pool) if (e.last < ol) { ol = e.last; o = k; } if (o === null) break; drop(o); } }
  P.last = F; return P;
}
// pieces of a puppet cut as separate sheets (a wing over the body, the head over the neck) cast a soft shadow on the
// sheet beneath: paperSh(g, d) before such a fill, paperSh(g, 0) after
function paperSh(g, d) { if (!STORY.on) return; if (d) shadowOn(g, d, 'rgba(70,46,80,0.3)'); else { g.shadowColor = 'rgba(0,0,0,0)'; g.shadowBlur = 0; g.shadowOffsetX = g.shadowOffsetY = 0; } }
// Each frame an animal is drawn off the page at full resolution, then set on it: a pale cut edge (its silhouette, offset a
// little each way, behind it) and a crisp shadow, offset down and to the right.
function drawPuppet(ctx, bx0, by0, bx1, by1, fn) {
  const v = View, k = v.z * v.dpr, X0 = ((bx0 - v.cx) * v.z + v.sw / 2) * v.dpr, Y0 = ((by0 - v.cy) * v.z + v.sh / 2) * v.dpr, X = Math.floor(X0), Y = Math.floor(Y0);
  bx0 -= (X0 - X) / k; by0 -= (Y0 - Y) / k; /* the frame starts on a whole screen pixel: the animal is drawn at its exact place inside it, and the finished piece goes on the page as a plain copy (never resampled, never softened) */
  const W = Math.ceil((bx1 - bx0) * k), H = Math.ceil((by1 - by0) * k);
  if (W < 4 || H < 4 || W > 2400 || H > 2400) { fn(storyCtx(ctx, PUP_O)); return; }
  const zk = v.dpr * Math.min(2.5, v.z), r = Math.min(2.6 * v.dpr, Math.max(1, 1.3 * zk)), R = Math.ceil(r) + 1, TW = W + 2 * R, TH = H + 2 * R;
  const P = pupSheets(W, H), c = P.c, g = c.getContext('2d');
  g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; g.clearRect(0, 0, W + 2, H + 2);
  g.save(); g.setTransform(k, 0, 0, k, -bx0 * k, -by0 * k); fn(storyCtx(g, PUP_O)); g.restore(); g.setTransform(1, 0, 0, 1, 0, 0); // (save/restore: a clip the animal sets must not outlive it)
  // the cut edge: an even ring of the silhouette all round it (four diagonal copies while it is thin, eight once it is
  // thick enough for the gaps between four to show, past 4 px); it grows with the zoom up to 2.5, like the scenery's cut edges
  /* the cut edge and the piece are put together off the page, so the page takes one draw per animal (with its shadow):
     four copies of the piece, offset diagonally, are turned to cream card where they lie (that keeps their outline,
     the same as copying a cream silhouette four times), then the piece goes on top */
  const t = P.t, tg = t.getContext('2d'); tg.setTransform(1, 0, 0, 1, 0, 0); tg.globalCompositeOperation = 'source-over'; tg.clearRect(0, 0, TW + 2, TH + 2);
  for (let i = 0; i < 4; i++) { const a = (i + 0.5) * TAU / 4; tg.drawImage(c, 0, 0, W, H, R + Math.cos(a) * r, R + Math.sin(a) * r, W, H); }
  tg.globalCompositeOperation = 'source-in'; tg.fillStyle = 'rgb(255,250,238)'; tg.fillRect(0, 0, TW, TH); tg.globalCompositeOperation = 'source-over';
  tg.drawImage(c, 0, 0, W, H, R, R, W, H);
  ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.shadowColor = 'rgba(84,52,76,0.26)'; ctx.shadowBlur = 0; ctx.shadowOffsetX = 2 * zk; ctx.shadowOffsetY = 4 * zk; // the shadow
  ctx.drawImage(t, 0, 0, TW, TH, X - R, Y - R, TW, TH);
  ctx.restore();
}
