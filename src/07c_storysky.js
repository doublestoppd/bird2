// ---------- the storybook's sky and its book ----------
// The sky is a dome of paper arcs rising from the horizon, like a cut-paper rainbow: pale cream and peach near the land,
// blush in the middle, soft blue (or lilac at dawn and dusk, indigo at night) overhead. Each arc is a sheet laid over the
// one behind, with a soft shadow along its edge. The sun is a paper disc on a paler halo, the moon a cut crescent, the
// stars little four-point sparkles. The arcs change slowly, so they are cut once into a buffer and reused, moved with
// the horizon as the camera pans, and cut again only when the colours or the sun move on.
// [dayT, overhead, middle, horizon]
// [dayT, overhead, middle, horizon, the warm band between middle and horizon]
const SB_SKYK = [
  [0.00, '#272d66', '#3b4185', '#6a64a8', '#524f96'],
  [0.19, '#2c3369', '#454b8c', '#7a6dac', '#5d5799'],
  [0.235, '#a99cd6', '#e2b6d6', '#fdd9bf', '#f6c0c4'],
  [0.27, '#9db8e2', '#dcc9e6', '#fde3c6', '#f5cfd2'],
  [0.34, '#8fbce8', '#d8d3ee', '#fdecd2', '#f6cfd6'],
  [0.5, '#8fbce8', '#dcd3ee', '#fdf0d8', '#f6cdd6'],
  [0.66, '#90b9e4', '#e0d2ec', '#fde3c6', '#f8cdc9'],
  [0.745, '#8d8ccb', '#e9a6b8', '#ffcf9e', '#f8a898'],
  [0.79, '#4c4f8e', '#8f7ab0', '#e8a6b0', '#c48aaa'],
  [0.84, '#2a3168', '#40478a', '#6a64a8', '#56519a'],
  [1.00, '#272d66', '#3b4185', '#6a64a8', '#524f96'],
];
// The land's light: by day nothing; at dawn and dusk a thin wash of the sky's warm colour; at night an indigo sheet
// laid over the land (normal paint, never multiplied, so the paper keeps its colours and only goes bluer and quieter).
// [dayT, colour, strength]
const SB_LAND = [[0, '#4a4c9a', 0.58], [0.19, '#4a4c9a', 0.55], [0.235, '#f2a7b5', 0.24], [0.27, '#fbd3c4', 0.12], [0.34, '#fff0d8', 0.06],
  [0.5, '#ffffff', 0], [0.66, '#ffd2a1', 0.14], [0.745, '#f4907e', 0.28], [0.79, '#8d6fae', 0.4], [0.84, '#4a4c9a', 0.58], [1, '#4a4c9a', 0.58]];
function sbLandTint(t) {
  for (let i = 0; i < SB_LAND.length - 1; i++) { const a = SB_LAND[i], b = SB_LAND[i + 1];
    if (t >= a[0] && t <= b[0]) { const u = ease((t - a[0]) / (b[0] - a[0])); let c = mixRgb(hexToRgb(a[1]), hexToRgb(b[1]), u), k = lerp(a[2], b[2], u);
      if (W.rain > 0.02) { c = mixRgb(c, [150, 152, 178], W.rain * 0.7); k = Math.max(k, W.rain * 0.22); } return [c, k]; } }
  return [hexToRgb('#4a4c9a'), 0.58];
}
function sbSkyCols(t) {
  for (let i = 0; i < SB_SKYK.length - 1; i++) { const a = SB_SKYK[i], b = SB_SKYK[i + 1];
    if (t >= a[0] && t <= b[0]) { const u = ease((t - a[0]) / (b[0] - a[0])); return [1, 2, 3, 4].map(k => mixRgb(hexToRgb(a[k]), hexToRgb(b[k]), u)); } }
  return SB_SKYK[0].slice(1).map(hexToRgb);
}
const SBSKY = { c: null, key: '', cx: 0, top: 0, mx: 0 };
const SB_ARCS = 7;
function sbSky(ctx, hy) {
  const v = View, s = Math.min(3, v.dpr), sw = v.sw, sh = v.sh;
  let [top, mid, bot, warm] = sbSkyCols(W.dayT);
  if (W.rain > 0.02) { const gr = [176, 178, 196], k = W.rain * 0.55; top = mixRgb(top, gr, k); mid = mixRgb(mid, gr, k); bot = mixRgb(bot, gr, k); warm = mixRgb(warm, gr, k); }
  const sp = sunPos(W.dayT), skyX = u => sw * u - (v.cx - 1900) * layerZoom(0.03) * 0.03;
  const sunUp = sp.u > -0.05 && sp.u < 1.05, sx = sunUp ? skyX(sp.x) : sw * 0.5;
  // the dome: centred under the sun, well below the horizon; arcs from just above the land to past the top corners
  const dc = sh * 0.32, R0 = dc + sh * 0.07, R1 = dc + sh * 1.1, mx = Math.round(sw * 0.25), Hc = Math.ceil(R1 - dc + 12);
  const q = c => c.map(x => Math.round(x / 3)).join('.'), key = [sw, sh, s, Math.round(sx / 40), q(top), q(mid), q(bot), q(warm)].join(',');
  ctx.fillStyle = rgbStr(top); ctx.fillRect(0, 0, sw, sh);
  if (key !== SBSKY.key) {
    SBSKY.key = key; const w = Math.ceil((sw + mx * 2) * s), h = Math.ceil((Hc + 40) * s);
    if (!SBSKY.c || SBSKY.c.width !== w || SBSKY.c.height !== h) SBSKY.c = makeCanvas(w, h);
    const g = SBSKY.c.getContext('2d'); g.setTransform(s, 0, 0, s, 0, 0); g.clearRect(0, 0, w, h);
    g.fillStyle = rgbStr(top); g.fillRect(0, 0, w / s, h / s);
    // the buffer's horizon is at row Hc; the dome's centre sits dc below it
    const cx = sx + mx, cy = Hc + dc;
    g.shadowColor = 'rgba(90,58,100,0.2)'; g.shadowBlur = 0; g.shadowOffsetY = 4 * s; // each arc lies on the one behind, with a crisp shadow
    for (let i = SB_ARCS - 1; i >= 0; i--) {
      const u = i / SB_ARCS, col = u < 0.25 ? mixRgb(bot, warm, u / 0.25) : u < 0.5 ? mixRgb(warm, mid, (u - 0.25) / 0.25) : mixRgb(mid, top, (u - 0.5) / 0.5); /* cream, peach, rose, lilac, then the blue overhead: each arc a clear step */
      g.fillStyle = rgbStr(col); g.beginPath(); g.arc(cx, cy, R0 + (R1 - R0) * Math.pow(i / (SB_ARCS - 1), 1.15), 0, TAU); g.fill();
    }
    SBSKY.cx = sx; SBSKY.top = Hc; SBSKY.mx = mx;
  }
  // set the buffer so its horizon lies on the horizon, shifted for the small drift of the sun since it was cut
  { const D = v.dpr, dx = Math.round((sx - SBSKY.cx - SBSKY.mx) * D) / D, dy = Math.round((hy - SBSKY.top) * D) / D; ctx.drawImage(SBSKY.c, dx, dy, SBSKY.c.width / s, SBSKY.c.height / s); } // on whole device pixels: a plain copy, no resampling
  const zk = Math.min(1.6, layerZoom(0)); // the sun and moon are at infinity: they don't grow as you move in
  // stars
  if (W.night > 0.05) {
    ctx.fillStyle = '#fff4d0';
    for (const [x, y, r, ph] of STARS) {
      const a = W.night * (1 - W.rain) * (0.55 + 0.45 * Math.sin(W.t * (1 + ph) + ph)) * (y < 0.6 ? 1 : 0.4); if (a < 0.05) continue;
      const px = ((x * sw * 1.3 - v.cx * layerZoom(0.01) * 0.01) % (sw * 1.3) + sw * 1.3) % (sw * 1.3), py = y * hy, rr = 1 + r * 1.6;
      ctx.globalAlpha = a; ctx.beginPath(); ctx.moveTo(px, py - rr * 1.6); ctx.lineTo(px + rr * 0.35, py - rr * 0.35); ctx.lineTo(px + rr * 1.6, py); ctx.lineTo(px + rr * 0.35, py + rr * 0.35);
      ctx.lineTo(px, py + rr * 1.6); ctx.lineTo(px - rr * 0.35, py + rr * 0.35); ctx.lineTo(px - rr * 1.6, py); ctx.lineTo(px - rr * 0.35, py - rr * 0.35); ctx.closePath(); ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
  ctx.save(); ctx.shadowColor = 'rgba(110,70,90,0.2)'; ctx.shadowBlur = 0; ctx.shadowOffsetX = 1.5 * v.dpr; ctx.shadowOffsetY = 3 * v.dpr;
  // the sun: a paper disc on a paler halo
  if (sunUp) {
    const y = hy - Math.sin(clamp(sp.u) * PI) * hy * 0.62 + 20, k = 1 - W.rain * 0.8; W.sunScreen = [sx, y]; /* rides low enough to stay clear of the frame's arch */
    const zs = Math.min(1.25, zk); ctx.globalAlpha = k; /* three paper discs, a good size: the sun is a character in a picture book */
    ctx.fillStyle = '#fde9c4'; ctx.beginPath(); ctx.arc(sx, y, 46 * zs, 0, TAU); ctx.fill();
    ctx.fillStyle = '#fff1d6'; ctx.beginPath(); ctx.arc(sx, y, 35 * zs, 0, TAU); ctx.fill();
    ctx.fillStyle = '#fff8ea'; ctx.beginPath(); ctx.arc(sx, y, 24 * zs, 0, TAU); ctx.fill(); ctx.globalAlpha = 1;
  } else W.sunScreen = null;
  // the moon: a cut crescent
  if (W.night > 0.2) {
    const mu = ((W.dayT + 0.5) % 1 - 0.235) / 0.555;
    if (mu > -0.05 && mu < 1.05) {
      const x = skyX(lerp(0.9, 0.1, mu)), y = hy - Math.sin(clamp(mu) * PI) * hy * 0.8 + 30, R = 20 * zk;
      ctx.shadowColor = 'rgba(0,0,0,0)'; ctx.globalAlpha = W.night * (1 - W.rain * 0.7);
      ctx.fillStyle = '#4d5398'; ctx.beginPath(); ctx.arc(x, y, R * 1.7, 0, TAU); ctx.fill(); /* a two-sheet halo of paler night */
      ctx.fillStyle = '#5d63a6'; ctx.beginPath(); ctx.arc(x, y, R * 1.3, 0, TAU); ctx.fill();
      ctx.save(); ctx.beginPath(); ctx.arc(x, y, R, 0, TAU); ctx.clip(); /* the crescent: the disc, less a second disc, cut only inside the first */
      ctx.fillStyle = '#fff1c4'; ctx.beginPath(); ctx.arc(x, y, R, 0, TAU); ctx.arc(x + R * 0.48, y - R * 0.28, R * 0.88, 0, TAU, true); ctx.fill('nonzero'); ctx.restore();
      ctx.globalAlpha = 1; W.moonScreen = [x, y];
    }
  }
  ctx.restore();
}
// the storybook's clouds: two sheets of card, a blush one behind and a cream one in front, round all the way round
function makePaperCloud(puffs, night, tint, q = 1) { // q: the scale it is cut at (it is cached at the size it is shown)
  const w = 640, h = 220, base = 150, c = makeCanvas(Math.ceil(w * q), Math.ceil(h * q)), g = c.getContext('2d');
  const sheet = (x, col, dx, dy, k) => { x.save(); x.fillStyle = col; x.beginPath(); /* whole puffs: round all the way round, never sliced flat */
    for (const [px, py, r] of puffs) { x.moveTo(px + dx + r * k, py + dy); x.arc(px + dx, py + dy, r * k, 0, TAU); } x.fill(); x.restore(); };
  const draw = (x, m, sh) => { x.setTransform(q, 0, 0, q, m * q, m * q);
    sheet(x, tint ? (night ? tint.nback : tint.back) : night ? '#8783b6' : '#f5d9e2', -6, -8, 0.92, 0); /* a blush halo, up toward the light */
    if (sh) { x.shadowColor = 'rgba(110,90,140,0.2)'; x.shadowBlur = 0; x.shadowOffsetX = 2 * q; x.shadowOffsetY = 4 * q; }
    sheet(x, tint ? (night ? tint.nfront : tint.front) : night ? '#b3b0d4' : '#fffaf2', 0, 0, 0.86, 0); x.shadowColor = 'rgba(0,0,0,0)'; };
  draw(g, 0, true); storyCut(c, q, (x, m) => draw(x, m, false), 0, 0, CUT_CLOUD); return c;
}
// ---------- the book: the scene seen through a pop-up page ----------
// Three sheets of card frame the window, each cut wider than the one behind, so their edges step inward like the layered
// arch of a pop-up page; the window's top rises into a shallow arch, and the front sheet's edge is boldly scalloped.
// Standing on the page at the two lower corners are side flats (a little cloud-crowned tree at the left, ferns and
// foxgloves at the right), and along the bottom lies the open book: a stack of page edges curving down into the gutter,
// on the cover board. The book is in the room's light, not the scene's, so it is drawn after the day's light.
const BOOK = { c: null, key: '' };
const BOOK_EDGE = { top: '#fcf1e2', bot: '#fdf5e8' }; // the front card and the pages: the browser's bars take these colours
function bookMetrics() { const v = View, u = Math.min(v.sw, v.sh); return { u, t: clamp(u * 0.016, 6, 12), pb: clamp(u * 0.07, 24, 50), ah: clamp(v.sh * 0.035, 10, 34) }; }
function drawBookFrame(ctx) {
  const v = View, w = Math.round(v.sw * v.dpr), h = Math.round(v.sh * v.dpr), key = w + 'x' + h;
  if (BOOK.key !== key) {
    BOOK.key = key; if (!BOOK.c || BOOK.c.width !== w || BOOK.c.height !== h) BOOK.c = makeCanvas(w, h);
    const g = BOOK.c.getContext('2d'), d = v.dpr, SW = v.sw, SH = v.sh, { u, t, pb, ah } = bookMetrics(), rt = clamp(u * 0.09, 24, 60);
    g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, SW, SH);
    const SHC = 'rgba(90,58,100,0.24)';
    const sheet = (inset, col, scallop) => {
      const x0 = inset, x1 = SW - inset, y0 = inset, ys = y0 + ah, y1 = SH - pb * 0.5, r = rt + inset * 0.4, P = new Path2D(), cx = SW / 2;
      const top = x => { const k = (x - cx) / (cx - x0); return ys - (ys - y0) * Math.cos(clamp(k, -1, 1) * PI / 2); }; /* the arch: high in the middle, down at the shoulders */
      P.rect(-20, -20, SW + 40, SH + 40);
      P.moveTo(x0, y1); P.lineTo(x0, ys + r); P.quadraticCurveTo(x0, ys, x0 + r, top(x0 + r));
      const a0 = x0 + r, a1 = x1 - r;
      if (scallop) { const n = Math.max(4, Math.round((a1 - a0) / 19)), bw = (a1 - a0) / n; /* round lobes, the same size on every screen */
        for (let i = 0; i < n; i++) { const xa = a0 + i * bw, xb = xa + bw, xm = (xa + xb) / 2, ya = top(xa), yb = top(xb); P.lineTo(xa, ya); P.ellipse(xm, (ya + yb) / 2, bw / 2, bw * 0.38, Math.atan2(yb - ya, bw), PI, 0, true); } }
      else for (let x = a0; x <= a1; x += 8) P.lineTo(x, top(x));
      P.lineTo(a1, top(a1)); P.quadraticCurveTo(x1, ys, x1, ys + r); P.lineTo(x1, y1); P.closePath();
      g.save(); g.shadowColor = SHC; g.shadowBlur = 0; g.shadowOffsetX = 2 * d; g.shadowOffsetY = 4 * d; g.fillStyle = col; g.fill(P, 'evenodd'); g.restore();
    };
    sheet(t * 3, '#eeaeb2'); sheet(t * 2, '#f6c9b0'); sheet(t, BOOK_EDGE.top, true);
    // side flats, standing on the page in the two lower corners
    const fl = (P, col) => { g.save(); g.shadowColor = SHC; g.shadowBlur = 0; g.shadowOffsetX = 2.5 * d; g.shadowOffsetY = 4 * d; g.fillStyle = col; g.fill(P); g.restore(); };
    const disc = (P, x, y, r) => { P.moveTo(x + r, y); P.arc(x, y, r, 0, TAU); };
    const base = SH - pb * 0.62, k = clamp(u / 560, 0.62, 1.25);
    { const x = t * 2.2, tr = new Path2D(); tr.moveTo(x - 4 * k, base); tr.lineTo(x + 3 * k, base - 92 * k); tr.lineTo(x + 11 * k, base - 92 * k); tr.lineTo(x + 14 * k, base); tr.closePath(); fl(tr, '#c98f7e');
      const c1 = new Path2D(); disc(c1, x - 6 * k, base - 104 * k, 40 * k); disc(c1, x + 28 * k, base - 92 * k, 30 * k); disc(c1, x + 10 * k, base - 138 * k, 30 * k); disc(c1, x - 20 * k, base - 76 * k, 22 * k); fl(c1, '#3e8579');
      const c2 = new Path2D(); disc(c2, x - 8 * k, base - 112 * k, 30 * k); disc(c2, x + 24 * k, base - 98 * k, 22 * k); disc(c2, x + 6 * k, base - 142 * k, 21 * k); fl(c2, '#5fb795');
      const c3 = new Path2D(); disc(c3, x - 12 * k, base - 120 * k, 15 * k); disc(c3, x + 2 * k, base - 148 * k, 10 * k); fl(c3, '#89d1a5'); }
    { const x = SW - t * 2.2, fern = (sx, sy, len, ang, col) => { const P = new Path2D(), ex = sx + Math.cos(ang) * len, ey = sy + Math.sin(ang) * len, nx = -Math.sin(ang), ny = Math.cos(ang);
        P.moveTo(sx - nx * 4 * k, sy - ny * 4 * k); const n = 6; for (let i = 1; i <= n; i++) { const f = i / n, px = sx + (ex - sx) * f, py = sy + (ey - sy) * f, wd = (1 - f * 0.85) * 13 * k; P.quadraticCurveTo(px - nx * wd * 1.6, py - ny * wd * 1.6, px - nx * 1.5, py - ny * 1.5); }
        P.lineTo(ex, ey); for (let i = n; i >= 1; i--) { const f = i / n, px = sx + (ex - sx) * f, py = sy + (ey - sy) * f, wd = (1 - f * 0.85) * 13 * k; P.quadraticCurveTo(px + nx * wd * 1.6, py + ny * wd * 1.6, px + nx * 1.5, py + ny * 1.5); }
        P.closePath(); fl(P, col); };
      const stem = new Path2D(); stem.moveTo(x - 30 * k, base); stem.lineTo(x - 27 * k, base - 118 * k); stem.lineTo(x - 23 * k, base - 118 * k); stem.lineTo(x - 22 * k, base); stem.closePath(); fl(stem, '#4e9a86');
      const bells = new Path2D(); for (let i = 0; i < 6; i++) { const by = base - 60 * k - i * 11 * k, side = i % 2 ? 1 : -1, bx = x - 25 * k + side * 7 * k, br = (7.5 - i * 0.7) * k; bells.moveTo(bx + br, by); bells.ellipse(bx, by, br, br * 1.25, side * 0.4, 0, TAU); } fl(bells, '#f2a9b8');
      fern(x + 4 * k, base, 96 * k, -PI * 0.62, '#4e9a86'); fern(x - 2 * k, base, 70 * k, -PI * 0.78, '#86c6a4'); fern(x + 10 * k, base, 64 * k, -PI * 0.52, '#86c6a4'); }
    // the open pages: a stack of leaves curving down into the gutter, on the cover board
    const cx = SW / 2, yTop = (x, lift) => { const kk = Math.abs(x - cx) / cx; return SH - lift * (0.55 + 0.45 * Math.sin(PI * Math.min(1, kk) * 0.9 + 0.1)) + Math.max(0, 0.05 - kk) * lift * 3; };
    const leaf = (lift, col, dy) => { const P = new Path2D(); P.moveTo(-10, SH + 10); for (let x = -10; x <= SW + 10; x += 6) P.lineTo(x, yTop(x, lift) + dy); P.lineTo(SW + 10, SH + 10); P.closePath();
      g.save(); g.shadowColor = SHC; g.shadowBlur = 0; g.shadowOffsetY = -2.5 * d; g.fillStyle = col; g.fill(P); g.restore(); };
    leaf(pb * 0.55, '#c98f8a', pb * 0.35); /* the cover board's lip */
    leaf(pb, '#f3e2cf', 9); leaf(pb, '#f7e9d8', 6); leaf(pb, '#faefe1', 3); leaf(pb, BOOK_EDGE.bot, 0);
    const gut = new Path2D(); gut.moveTo(cx - pb * 0.07, SH + 2); gut.lineTo(cx, yTop(cx, pb) + 2); gut.lineTo(cx + pb * 0.07, SH + 2); gut.closePath(); g.fillStyle = 'rgba(201,143,138,0.3)'; g.fill(gut); /* the gutter: a soft fold */
  }
  ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(BOOK.c, 0, 0);
}
// ---------- the foreground flat: a hedge of cut grass standing on the page, in front of everything ----------
// A strip of scalloped card along the bottom, between the scene and the pages. It is nearer than anything in the world,
// so it slides past faster than the ground (parallax 1.3) as the camera moves: the plainest "it stands up out of the book"
// cue. It is a screen-sized piece of the book (it doesn't grow as you move in), cut once into a strip and tiled.
const HEDGE = { c: null, key: '', P: 0 };
function drawHedge(ctx) {
  const v = View, { u, pb } = bookMetrics(), d = v.dpr, H = Math.round(clamp(v.sh * 0.075, 30, 64)), P = Math.round(u * 1.6), key = [P, H, d].join(',');
  if (HEDGE.key !== key) {
    HEDGE.key = key; HEDGE.P = P; const c = HEDGE.c && HEDGE.c.width === Math.ceil(P * d) && HEDGE.c.height === Math.ceil((H + 10) * d) ? HEDGE.c : makeCanvas(Math.ceil(P * d), Math.ceil((H + 10) * d)); HEDGE.c = c;
    const g = c.getContext('2d'); g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, P, H + 10); const R = mulberry32(31), k = H / 40;
    const band = (col, top, rmin, rmax, dy) => { const Q = new Path2D(); Q.moveTo(-60, H + 10); let x = -60; while (x < P + 60) { const r = (rmin + R() * (rmax - rmin)) * k, y = top + R() * 6 * k; Q.lineTo(x, y + r); Q.arc(x + r, y + r, r, PI, TAU); x += r * 2; } Q.lineTo(P + 60, H + 10); Q.closePath();
      g.save(); g.shadowColor = 'rgba(90,58,100,0.24)'; g.shadowBlur = 0; g.shadowOffsetX = 1.5 * d; g.shadowOffsetY = -2 * d; g.fillStyle = col; /* tiled: draw it three times so the joins match */
      for (const ox of [-P, 0, P]) { g.save(); g.translate(ox, dy); g.fill(Q); g.restore(); } g.restore(); };
    band('#6fb48c', 4 * k, 7, 12, 0); band('#93cd92', 15 * k, 6, 10, 0);
    const tips = new Path2D(), dais = new Path2D(), eyes = new Path2D();
    for (let i = 0; i < 9; i++) { const x = R() * P, y = 20 * k + R() * 6 * k, r = (3 + R() * 2) * k; tips.moveTo(x - r, y + r * 2); tips.lineTo(x, y - r * 1.2); tips.lineTo(x + r, y + r * 2); tips.closePath(); }
    for (let i = 0; i < 6; i++) { const x = 20 + R() * (P - 40), y = 24 * k + R() * 8 * k, r = 3.6 * k; for (let j = 0; j < 5; j++) { const a = j / 5 * TAU; dais.moveTo(x + Math.cos(a) * r * 1.7 + r * 0.7, y + Math.sin(a) * r * 1.7); dais.arc(x + Math.cos(a) * r * 1.7, y + Math.sin(a) * r * 1.7, r * 0.7, 0, TAU); } eyes.moveTo(x + r * 0.8, y); eyes.arc(x, y, r * 0.8, 0, TAU); }
    g.fillStyle = '#e8cf8a'; g.fill(tips); g.save(); g.shadowColor = 'rgba(90,58,100,0.2)'; g.shadowBlur = 0; g.shadowOffsetY = 1.5 * d; g.fillStyle = '#fffaf0'; g.fill(dais); g.restore(); g.fillStyle = '#f2c46d'; g.fill(eyes);
  }
  const y0 = v.sh - pb * 0.62 - H, off = (((-v.cx * v.z * 1.3) % P) + P) % P, D = v.dpr;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  for (let x = off - P; x < v.sw; x += P) ctx.drawImage(HEDGE.c, Math.round(x * D), Math.round(y0 * D));
}
