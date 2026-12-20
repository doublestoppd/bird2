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
      const au = SEASON.at('autumn'); if (au > 0.01) { const g = au * sbGolden(t); if (g > 0.01) { c = mixRgb(c, [255, 196, 128], g * 0.6); k += g * 0.07; } } /* (autumn's late afternoons: a little more gold on the land) */
      if (W.rain > 0.02) { const sn = W.snow || 0, wc = mixRgb([118, 128, 168], mixRgb([214, 220, 242], [110, 116, 168], W.night), sn); c = mixRgb(c, wc, W.rain * 0.8); k = Math.max(k, W.rain * lerp(0.32, 0.2, sn)); } return [c, k]; } } /* rain: a cool slate-lilac sheet over the land; snow: a paler, cooler one */
  return [hexToRgb('#4a4c9a'), 0.58];
}
// ---- the sky through the year (the table above is summer's) ----
// Winter's sky is paler and cooler (less blush, a whiter horizon, a quieter blue overhead), most of all at midday; its
// sunsets keep their colour. Autumn's late afternoon and sunset go golden. Spring is summer's sky.
function sbGolden(t) { return smoothstep(0.56, 0.68, t) * smoothstep(0.81, 0.75, t); }
const SB_WINTER = [[176, 200, 232], [222, 224, 242], [241, 241, 247], [226, 222, 240]], SB_WINTER_N = [[34, 42, 96], [50, 60, 118], [92, 100, 158], [72, 80, 138]], SB_GOLD = [[150, 176, 222], [242, 204, 184], [255, 220, 164], [252, 190, 146]];
function sbSeasonSky(c, t) {
  const wi = SEASON.at('winter'), au = SEASON.at('autumn'); if (wi + au < 0.01) return c;
  if (wi > 0.01) { const dayN = smoothstep(0.2, 0.27, t) * smoothstep(0.83, 0.76, t), mid = smoothstep(0.27, 0.36, t) * smoothstep(0.72, 0.62, t), k = wi * (0.16 + 0.34 * mid);
    c = c.map((x, i) => mixRgb(x, mixRgb(SB_WINTER_N[i], SB_WINTER[i], dayN), k)); }
  if (au > 0.01) { const k = au * (0.08 + 0.42 * sbGolden(t)) * smoothstep(0.3, 0.45, t); if (k > 0.01) c = c.map((x, i) => mixRgb(x, SB_GOLD[i], k)); }
  return c;
}
function sbSkyCols(t) {
  for (let i = 0; i < SB_SKYK.length - 1; i++) { const a = SB_SKYK[i], b = SB_SKYK[i + 1];
    if (t >= a[0] && t <= b[0]) { const u = ease((t - a[0]) / (b[0] - a[0])); return sbSeasonSky([1, 2, 3, 4].map(k => mixRgb(hexToRgb(a[k]), hexToRgb(b[k]), u)), t); } }
  return sbSeasonSky(SB_SKYK[0].slice(1).map(hexToRgb), t);
}
const SBSKY = { c: null, key: '', cx: 0, top: 0, mx: 0 };
const SB_ARCS = 7;
function sbSky(ctx, hy) {
  const v = View, s = Math.min(3, v.dpr), sw = v.sw, sh = v.sh;
  let [top, mid, bot, warm] = sbSkyCols(W.dayT);
  if (W.rain > 0.02) { const sn = W.snow || 0, gr = mixRgb([150, 156, 190], mixRgb([214, 216, 236], [96, 98, 146], W.night), sn), k = W.rain * (0.7 - 0.1 * sn); /* (snow: a paler, cooler lilac-grey) */ top = mixRgb(top, gr, k); mid = mixRgb(mid, gr, k); bot = mixRgb(bot, gr, k); warm = mixRgb(warm, gr, k); }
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
    sbShootingStar(ctx, sw, hy);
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
// now and then on a clear night, a shooting star: a little paper star sliding down across the sky, trailing a tapering
// ribbon of cream card that thins away behind it; it lasts under a second
const SHOOT = { next: 12, s: null, t: -1 };
function sbShootingStar(ctx, sw, hy) {
  const k = W.night * (1 - W.rain), dt = W.t - SHOOT.t; SHOOT.t = W.t; if (!(dt > 0 && dt < 1)) return;
  if (!SHOOT.s) { if (k < 0.6) return; SHOOT.next -= dt; if (SHOOT.next > 0) return; SHOOT.next = rnd(18, 55);
    const dir = chance(0.5) ? 1 : -1, x = sw * rnd(0.15, 0.85), y = hy * rnd(0.08, 0.4), ang = rnd(0.25, 0.6);
    SHOOT.s = { x, y, vx: dir * Math.cos(ang) * sw * rnd(0.55, 0.8), vy: Math.sin(ang) * sw * rnd(0.55, 0.8), t: 0, life: rnd(0.7, 1.05) }; }
  const S = SHOOT.s; S.t += dt; if (S.t > S.life) { SHOOT.s = null; return; }
  const u = S.t / S.life, a = Math.sin(Math.PI * Math.min(1, u * 1.15)) * k, hx = S.x + S.vx * S.t, hyy = S.y + S.vy * S.t, sp = Math.hypot(S.vx, S.vy), nx = S.vx / sp, ny = S.vy / sp, L = Math.min(S.t, 0.32) * sp, w = 2.4;
  ctx.save(); ctx.globalAlpha = a; ctx.shadowColor = 'rgba(30,26,70,0.35)'; ctx.shadowBlur = 0; ctx.shadowOffsetX = 1 * View.dpr; ctx.shadowOffsetY = 2 * View.dpr;
  ctx.fillStyle = '#fff1c4'; ctx.beginPath(); ctx.moveTo(hx - ny * w, hyy + nx * w); ctx.lineTo(hx - nx * L, hyy - ny * L); ctx.lineTo(hx + ny * w, hyy - nx * w); ctx.closePath(); ctx.fill(); /* the tail: a long thin wedge of card */
  const r = 5; ctx.fillStyle = '#fffaf0'; ctx.beginPath(); for (let i = 0; i < 8; i++) { const rr = i % 2 ? r * 0.38 : r, an = i / 8 * TAU + S.t * 6; i ? ctx.lineTo(hx + Math.cos(an) * rr, hyy + Math.sin(an) * rr) : ctx.moveTo(hx + Math.cos(an) * rr, hyy + Math.sin(an) * rr); } ctx.closePath(); ctx.fill();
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
// arch of a pop-up page. The window's top rises into a shallow arch; its foot runs straight across; the front sheet's
// edge is scalloped along both. The book is in the room's light, not the scene's, so it is drawn after the day's light.
const BOOK = { c: null, key: '' };
const BOOK_EDGE = { top: '#fcf1e2', bot: '#fcf1e2' }; // the front card, top and bottom: the browser's bars take these colours
function bookMetrics() { const v = View, u = Math.min(v.sw, v.sh), t = clamp(u * 0.016, 6, 12); return { u, t, pb: t * 3 + 8, ah: clamp(v.sh * 0.035, 10, 34) }; }
function drawBookFrame(ctx) {
  const v = View, w = Math.round(v.sw * v.dpr), h = Math.round(v.sh * v.dpr), key = w + 'x' + h;
  if (BOOK.key !== key) {
    BOOK.key = key; if (!BOOK.c || BOOK.c.width !== w || BOOK.c.height !== h) BOOK.c = makeCanvas(w, h);
    const g = BOOK.c.getContext('2d'), d = v.dpr, SW = v.sw, SH = v.sh, { u, t, ah } = bookMetrics(), rt = clamp(u * 0.09, 24, 60);
    g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, SW, SH);
    const sheet = (inset, col, scallop) => {
      const x0 = inset, x1 = SW - inset, y0 = inset, ys = y0 + ah, yb = SH - inset, r = rt + inset * 0.4, P = new Path2D(), cx = SW / 2;
      const top = x => { const k = (x - cx) / (cx - x0); return ys - (ys - y0) * Math.cos(clamp(k, -1, 1) * PI / 2); }; /* the arch: high in the middle, down at the shoulders */
      const a0 = x0 + r, a1 = x1 - r, n = Math.max(4, Math.round((a1 - a0) / 19)), bw = (a1 - a0) / n; /* round lobes, the same size on every screen */
      P.rect(-20, -20, SW + 40, SH + 40);
      P.moveTo(x0, yb - r); P.lineTo(x0, ys + r); P.quadraticCurveTo(x0, ys, a0, top(a0));
      if (scallop) for (let i = 0; i < n; i++) { const xa = a0 + i * bw, xb = xa + bw, ya = top(xa), yb2 = top(xb); P.lineTo(xa, ya); P.ellipse((xa + xb) / 2, (ya + yb2) / 2, bw / 2, bw * 0.38, Math.atan2(yb2 - ya, bw), PI, 0, true); }
      else for (let x = a0; x <= a1; x += 8) P.lineTo(x, top(x));
      P.lineTo(a1, top(a1)); P.quadraticCurveTo(x1, ys, x1, ys + r); P.lineTo(x1, yb - r); P.quadraticCurveTo(x1, yb, a1, yb);
      if (scallop) for (let i = n - 1; i >= 0; i--) { const xb = a0 + (i + 1) * bw, xa = a0 + i * bw; P.lineTo(xb, yb); P.ellipse((xa + xb) / 2, yb, bw / 2, bw * 0.38, 0, 0, PI, true); } /* along the foot, the lobes rise into the window */
      else P.lineTo(a0, yb);
      P.lineTo(a0, yb); P.quadraticCurveTo(x0, yb, x0, yb - r); P.closePath();
      g.save(); g.shadowColor = 'rgba(90,58,100,0.24)'; g.shadowBlur = 0; g.shadowOffsetX = 2 * d; g.shadowOffsetY = 4 * d; g.fillStyle = col; g.fill(P, 'evenodd'); g.restore();
    };
    sheet(t * 3, '#eeaeb2'); sheet(t * 2, '#f6c9b0'); sheet(t, BOOK_EDGE.top, true);
  }
  ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(BOOK.c, 0, 0);
}
