// ---------- the storybook's sky and its book ----------
// The sky is a dome of paper arcs rising from the horizon, like a cut-paper rainbow: pale cream and peach near the land,
// blush in the middle, soft blue (or lilac at dawn and dusk, indigo at night) overhead. Each arc is a sheet laid over the
// one behind, with a soft shadow along its edge. The sun is a paper disc on a paler halo, the moon a cut crescent, the
// stars little four-point sparkles. The arcs change slowly, so they are cut once into a buffer and reused, moved with
// the horizon as the camera pans, and cut again only when the colours or the sun move on.
// [dayT, overhead, middle, horizon]
const SB_SKYK = [
  [0.00, '#272d66', '#3b4185', '#6a64a8'],
  [0.19, '#2c3369', '#454b8c', '#7a6dac'],
  [0.235, '#a99cd6', '#f4bcc9', '#fdd9bf'],
  [0.27, '#9db8e2', '#f0c9cf', '#fde3c6'],
  [0.34, '#8fbce8', '#e3e3f2', '#fde6cc'],
  [0.5, '#8bbaea', '#ece3f3', '#fce8d0'],
  [0.66, '#90b9e4', '#ece0ee', '#fde0c4'],
  [0.745, '#8d8ccb', '#f59a8e', '#ffcf9e'],
  [0.79, '#4c4f8e', '#9a7fb2', '#e8a6b0'],
  [0.84, '#2a3168', '#40478a', '#6a64a8'],
  [1.00, '#272d66', '#3b4185', '#6a64a8'],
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
    if (t >= a[0] && t <= b[0]) { const u = ease((t - a[0]) / (b[0] - a[0])); return [1, 2, 3].map(k => mixRgb(hexToRgb(a[k]), hexToRgb(b[k]), u)); } }
  return SB_SKYK[0].slice(1).map(hexToRgb);
}
const SBSKY = { c: null, key: '', cx: 0, top: 0, mx: 0 };
const SB_ARCS = 7;
function sbSky(ctx, hy) {
  const v = View, s = Math.min(3, v.dpr), sw = v.sw, sh = v.sh;
  let [top, mid, bot] = sbSkyCols(W.dayT);
  if (W.rain > 0.02) { const gr = [176, 178, 196], k = W.rain * 0.55; top = mixRgb(top, gr, k); mid = mixRgb(mid, gr, k); bot = mixRgb(bot, gr, k); }
  const sp = sunPos(W.dayT), skyX = u => sw * u - (v.cx - 1900) * layerZoom(0.03) * 0.03;
  const sunUp = sp.u > -0.05 && sp.u < 1.05, sx = sunUp ? skyX(sp.x) : sw * 0.5;
  // the dome: centred under the sun, well below the horizon; arcs from just above the land to past the top corners
  const dc = sh * 0.32, R0 = dc + sh * 0.07, R1 = dc + sh * 1.1, mx = Math.round(sw * 0.25), Hc = Math.ceil(R1 - dc + 12);
  const q = c => c.map(x => Math.round(x / 3)).join('.'), key = [sw, sh, s, Math.round(sx / 40), q(top), q(mid), q(bot)].join(',');
  ctx.fillStyle = rgbStr(top); ctx.fillRect(0, 0, sw, sh);
  if (key !== SBSKY.key) {
    SBSKY.key = key; const w = Math.ceil((sw + mx * 2) * s), h = Math.ceil((Hc + 40) * s);
    if (!SBSKY.c || SBSKY.c.width !== w || SBSKY.c.height !== h) SBSKY.c = makeCanvas(w, h);
    const g = SBSKY.c.getContext('2d'); g.setTransform(s, 0, 0, s, 0, 0); g.clearRect(0, 0, w, h);
    g.fillStyle = rgbStr(top); g.fillRect(0, 0, w / s, h / s);
    // the buffer's horizon is at row Hc; the dome's centre sits dc below it
    const cx = sx + mx, cy = Hc + dc;
    g.shadowColor = 'rgba(90,64,110,0.14)'; g.shadowBlur = 0; g.shadowOffsetY = 4 * s; // each arc lies on the one behind, with a crisp shadow
    for (let i = SB_ARCS - 1; i >= 0; i--) {
      const u = i / SB_ARCS, col = u < 0.5 ? mixRgb(bot, mid, u * 2) : mixRgb(mid, top, (u - 0.5) * 2);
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
    const y = hy - Math.sin(clamp(sp.u) * PI) * hy * 0.85 + 20, k = 1 - W.rain * 0.8; W.sunScreen = [sx, y];
    ctx.globalAlpha = k; ctx.fillStyle = rgbStr(mixRgb(bot, [255, 250, 236], 0.55)); ctx.beginPath(); ctx.arc(sx, y, 30 * zk, 0, TAU); ctx.fill();
    ctx.fillStyle = '#fff6e2'; ctx.beginPath(); ctx.arc(sx, y, 19 * zk, 0, TAU); ctx.fill(); ctx.globalAlpha = 1;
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
// the storybook's clouds: two sheets of card, a blush one behind and a cream one in front, flat along the bottom
function makePaperCloud(puffs, night, tint, q = 1) { // q: the scale it is cut at (it is cached at the size it is shown)
  const w = 640, h = 220, base = 150, c = makeCanvas(Math.ceil(w * q), Math.ceil(h * q)), g = c.getContext('2d');
  const sheet = (x, col, dx, dy, k, cut) => { x.save(); x.beginPath(); x.rect(-50, -50, w + 100, base + 50 + cut); x.clip(); x.fillStyle = col; x.beginPath();
    for (const [px, py, r] of puffs) { x.moveTo(px + dx + r * k, py + dy); x.arc(px + dx, py + dy, r * k, 0, TAU); } x.fill(); x.restore(); };
  const draw = (x, m, sh) => { x.setTransform(q, 0, 0, q, m * q, m * q);
    sheet(x, tint ? (night ? tint.nback : tint.back) : night ? '#8783b6' : '#f5d9e2', 14, -10, 0.98, -6);
    if (sh) { x.shadowColor = 'rgba(110,90,140,0.2)'; x.shadowBlur = 0; x.shadowOffsetX = 2 * q; x.shadowOffsetY = 4 * q; }
    sheet(x, tint ? (night ? tint.nfront : tint.front) : night ? '#b3b0d4' : '#fffaf2', 0, 0, 0.86, 4); x.shadowColor = 'rgba(0,0,0,0)'; };
  draw(g, 0, true); storyCut(c, q, (x, m) => draw(x, m, false), 0, 0, CUT_CLOUD); return c;
}
// ---------- the book: the scene seen through a pop-up page ----------
// Three sheets of card frame the window, each cut a little wider than the one behind, so their edges step inward like
// the layered arch of a pop-up page; the front sheet's top edge is scalloped. Along the bottom lie the open pages,
// curving down into the gutter. The book is in the room's light, not the scene's, so it is drawn after the day's grading.
const BOOK = { c: null, key: '' };
const BOOK_EDGE = { top: '#fcf1e2', bot: '#fdf5e8' }; // the front card and the pages: the browser's bars take these colours
function drawBookFrame(ctx) {
  const v = View, w = Math.round(v.sw * v.dpr), h = Math.round(v.sh * v.dpr), key = w + 'x' + h;
  if (BOOK.key !== key) {
    BOOK.key = key; if (!BOOK.c || BOOK.c.width !== w || BOOK.c.height !== h) BOOK.c = makeCanvas(w, h);
    const g = BOOK.c.getContext('2d'), d = v.dpr, SW = v.sw, SH = v.sh, u = Math.min(SW, SH), t = clamp(u * 0.012, 4, 8), pb = clamp(u * 0.04, 14, 28), rt = clamp(u * 0.1, 26, 70);
    g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, SW, SH);
    const sheet = (inset, col, scallop) => {
      const x0 = inset, x1 = SW - inset, y0 = inset, y1 = SH - pb * 0.5, r = rt + inset * 0.5, P = new Path2D();
      P.rect(-20, -20, SW + 40, SH + 40);
      P.moveTo(x0, y1); P.lineTo(x0, y0 + r); P.quadraticCurveTo(x0, y0, x0 + r, y0);
      if (scallop) { const n = Math.max(3, Math.round((x1 - x0 - r * 2) / 22)), bw = (x1 - x0 - r * 2) / n; for (let i = 0; i < n; i++) { const a = x0 + r + i * bw; P.quadraticCurveTo(a + bw / 2, y0 + t * 1.3, a + bw, y0); } }
      else P.lineTo(x1 - r, y0);
      P.quadraticCurveTo(x1, y0, x1, y0 + r); P.lineTo(x1, y1); P.closePath();
      g.save(); g.shadowColor = 'rgba(90,50,70,0.22)'; g.shadowBlur = 0; g.shadowOffsetX = 1.5 * d; g.shadowOffsetY = 3 * d; g.fillStyle = col; g.fill(P, 'evenodd'); g.restore();
    };
    sheet(t * 3, '#eeaeb2'); sheet(t * 2, '#f5c8ae'); sheet(t, BOOK_EDGE.top, true);
    // the open pages: two leaves curving down into the gutter, their edges showing as fine lines
    const cx = SW / 2, yTop = x => { const k = Math.abs(x - cx) / cx; return SH - pb * (0.55 + 0.45 * Math.sin(PI * Math.min(1, k) * 0.9 + 0.1)) + Math.max(0, 0.06 - k) * pb * 4; };
    const P = new Path2D(); P.moveTo(-10, SH + 10); for (let x = -10; x <= SW + 10; x += 6) P.lineTo(x, yTop(x)); P.lineTo(SW + 10, SH + 10); P.closePath();
    g.save(); g.shadowColor = 'rgba(90,50,70,0.22)'; g.shadowBlur = 0; g.shadowOffsetY = -3 * d; g.fillStyle = BOOK_EDGE.bot; g.fill(P); g.restore();
    g.strokeStyle = 'rgba(214,158,150,0.55)'; g.lineWidth = 0.8;
    for (const dy of [pb * 0.18, pb * 0.34, pb * 0.5]) { g.beginPath(); for (let x = 0; x <= SW; x += 6) { const y = yTop(x) + dy; x ? g.lineTo(x, y) : g.moveTo(x, y); } g.stroke(); }
    g.strokeStyle = 'rgba(190,130,130,0.5)'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(cx, yTop(cx)); g.lineTo(cx, SH); g.stroke();
  }
  ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(BOOK.c, 0, 0);
}
