// ---------- dynamic scenery: sky, water, grass, foliage, particles, grading ----------
// soft sprite helper: draws via shadow trick so it works without ctx.filter (Safari)
function softSprite(w, h, blur, drawFn) {
  const c = makeCanvas(w, h), g = c.getContext('2d');
  if (blur > 0) { g.shadowBlur = blur; g.shadowColor = 'rgba(0,0,0,1)'; g.shadowOffsetX = w * 4; g.translate(-w * 4, 0); }
  drawFn(g, blur > 0);
  return c;
}
// clouds
const CLOUDS = [];
function makeCloud(seed) {
  // a soft, flat-bottomed cumulus: many faint overlapping puffs, lit from above, shaded underneath
  const rng = mulberry32(seed); const w = 640, h = 220, base = 150, len = 300 + rng() * 200, x0 = (w - len) / 2;
  const c = makeCanvas(w, h), g = c.getContext('2d');
  const puffs = [];
  for (let i = 0; i < 46; i++) { const u = rng(), env = Math.sin(u * PI) ** 0.7; const r = (14 + rng() * 30) * (0.45 + env * 0.75); puffs.push([x0 + u * len, base - r * 0.6 - env * rng() * 46, r]); }
  puffs.sort((p, q) => q[1] - p[1]);
  for (const [x, y, r] of puffs) {
    const gr = g.createRadialGradient(x - r * 0.15, y - r * 0.35, r * 0.1, x, y, r);
    gr.addColorStop(0, 'rgba(255,255,255,0.55)'); gr.addColorStop(0.55, 'rgba(244,246,250,0.35)'); gr.addColorStop(1, 'rgba(230,236,244,0)');
    g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill();
  }
  // shade the underside, then trim a soft flat base
  g.globalCompositeOperation = 'source-atop';
  const sh = g.createLinearGradient(0, base - 60, 0, base + 10); sh.addColorStop(0, 'rgba(150,162,186,0)'); sh.addColorStop(1, 'rgba(140,152,178,0.55)'); g.fillStyle = sh; g.fillRect(0, 0, w, h);
  g.globalCompositeOperation = 'destination-out';
  const cut = g.createLinearGradient(0, base - 6, 0, base + 14); cut.addColorStop(0, 'rgba(0,0,0,0)'); cut.addColorStop(1, 'rgba(0,0,0,1)'); g.fillStyle = cut; g.fillRect(0, base - 6, w, h);
  return c;
}
const STARS = [];
function initDynamic() {
  for (let i = 0; i < 6; i++) CLOUDS.push({ spr: makeCloud(400 + i), x: -400 + i * 480 + rnd(-120, 120), y: rnd(0.08, 0.34), s: rnd(0.8, 1.5), v: rnd(3, 7) });
  const rng = mulberry32(3);
  for (let i = 0; i < 220; i++) STARS.push([rng(), Math.pow(rng(), 1.6) * 0.75, 0.3 + rng() * 1.1, rng() * TAU]);
  initGrass(); initReeds(); initFlowers(); initFoliageSprites(); initForeground(); Water.init();
}
function horizonY() { return (1000 - W.cy0 * (1 - 0.1) - View.cy * 0.1) * View.z + View.sh / 2; }
function drawSky(ctx) {
  const v = View, s = skyAt(W.dayT); W.sky = s;
  ctx.setTransform(v.dpr, 0, 0, v.dpr, 0, 0);
  const hy = horizonY();
  const gr = ctx.createLinearGradient(0, Math.min(0, hy - v.sh * 1.2), 0, hy);
  gr.addColorStop(0, rgbStr(s.top)); gr.addColorStop(1, rgbStr(s.bot));
  const rainGrey = [150, 160, 170];
  ctx.fillStyle = gr; ctx.fillRect(0, 0, v.sw, v.sh);
  if (W.rain > 0.02) { ctx.fillStyle = rgbStr(rainGrey, W.rain * 0.55); ctx.fillRect(0, 0, v.sw, v.sh); }
  // stars
  if (W.night > 0.05) {
    ctx.fillStyle = '#fff';
    for (const [x, y, r, ph] of STARS) {
      const a = W.night * (1 - W.rain) * (0.55 + 0.45 * Math.sin(W.t * (1 + ph) + ph)) * (y < 0.6 ? 1 : 0.4);
      if (a < 0.03) continue; ctx.globalAlpha = a; const sx = ((x * v.sw * 1.3 - v.cx * v.z * 0.01) % (v.sw * 1.3) + v.sw * 1.3) % (v.sw * 1.3); ctx.fillRect(sx, y * hy, r, r);
    }
    ctx.globalAlpha = 1;
  }
  // sun / moon
  const sp = sunPos(W.dayT);
  const skyX = u => v.sw * u - (v.cx - 1900) * v.z * 0.03;
  if (sp.u > -0.05 && sp.u < 1.05) {
    const x = skyX(sp.x), y = hy - Math.sin(clamp(sp.u) * PI) * hy * 0.85 + 20;
    W.sunScreen = [x, y];
    const k = 1 - W.rain * 0.8;
    const GR = v.sh * 0.55, g2 = ctx.createRadialGradient(x, y, 0, x, y, GR);
    g2.addColorStop(0, `rgba(255,236,190,${0.45 * k})`); g2.addColorStop(0.12, `rgba(255,214,150,${0.14 * k})`); g2.addColorStop(1, 'rgba(255,200,150,0)');
    ctx.fillStyle = g2; ctx.fillRect(Math.max(0, x - GR), Math.max(0, y - GR), Math.min(v.sw, x + GR) - Math.max(0, x - GR), Math.min(v.sh, y + GR) - Math.max(0, y - GR));
    ctx.fillStyle = `rgba(255,250,232,${0.95 * k})`; ctx.beginPath(); ctx.arc(x, y, 15 * Math.min(1.6, v.z), 0, TAU); ctx.fill();
  } else W.sunScreen = null;
  if (W.night > 0.2) {
    const mu = ((W.dayT + 0.5) % 1 - 0.235) / 0.555;
    if (mu > -0.05 && mu < 1.05) {
      const x = skyX(lerp(0.9, 0.1, mu)), y = hy - Math.sin(clamp(mu) * PI) * hy * 0.8 + 30;
      const a = W.night * (1 - W.rain * 0.7);
      const g3 = ctx.createRadialGradient(x, y, 0, x, y, 160); g3.addColorStop(0, `rgba(200,215,255,${0.25 * a})`); g3.addColorStop(1, 'rgba(200,215,255,0)'); ctx.fillStyle = g3; ctx.fillRect(x - 160, y - 160, 320, 320);
      ctx.fillStyle = `rgba(238,240,250,${a})`; ctx.beginPath(); ctx.arc(x, y, 11, 0, TAU); ctx.fill();
      ctx.fillStyle = rgbStr(s.top, a * 0.9); ctx.beginPath(); ctx.arc(x + 5, y - 3, 10, 0, TAU); ctx.fill();
      W.moonScreen = [x, y];
    }
  }
  // clouds
  const ca = 0.85 + W.rain * 0.15;
  for (const c of CLOUDS) {
    c.x += c.v * (1 + W.wind) * 0.016;
    const span = v.sw / v.z + 1400; let x = ((c.x - v.cx * 0.05) % span + span) % span - 700;
    const sx = x * v.z, sy = c.y * hy * 1.2, w = c.spr.width * c.s * Math.max(0.7, v.z * 0.8), h = c.spr.height * c.s * Math.max(0.7, v.z * 0.8);
    ctx.globalAlpha = ca * (1 - W.night * 0.5); ctx.drawImage(c.spr, sx - w / 2, sy - h / 2, w, h);
  }
  ctx.globalAlpha = 1;
}

// ---------- grass, reeds, flowers ----------
const GRASS = { back: [], front: [], base: [] }, REEDS = [], FLOWERS = [];
const pushers = []; // {x,y,r,s}
function initGrass() {
  const rng = mulberry32(17);
  for (let x = 2; x < W.w; x += 2.6 + rng() * 2.6) {
    if (isWater(x + 4) || isWater(x - 4)) continue;
    if ((x > 1632 && x < 1700) || (x > 2352 && x < 2402)) continue; // bank stones half in the water
    const atProp = PROP_FEET.some(([a, b]) => x > a - 2 && x < b + 2);
    const tall = (x < 420 || x > 3350 || (x > 2650 && x < 2760)) ? 1.5 : 1;
    GRASS.back.push({ x, h: (10 + rng() * 16) * tall, lean: (rng() - 0.5) * 0.5, c: (rng() * 4) | 0, ph: rng() * TAU, b: 0 });
    if (atProp) continue; // the near row would hang in front of the stone
    if (rng() < 0.55) GRASS.front.push({ x: x + rng() * 2, h: (6 + rng() * 10) * tall, lean: (rng() - 0.5) * 0.6, c: (rng() * 4) | 0, ph: rng() * TAU, dy: 4 + rng() * 5, b: 0 });
  }
  // short tufts growing where stone and wood meet the soil (drawn in front of the props)
  const r2 = mulberry32(23);
  for (const [a, b] of PROP_FEET) for (let x = a - 4; x < b + 4; x += 0.8 + r2() * 1.5) { if (isWater(x)) continue; const edge = Math.min(x - a, b - x) < 10; GRASS.base.push({ x, h: (3 + r2() * (edge ? 9 : 6)), lean: (r2() - 0.5) * 0.9, c: (r2() * 4) | 0, ph: r2() * TAU, dy: 4.5 + r2() * 2, b: 0 }); } // rooted below every prop's bottom edge
  GRASS.base.sort((p, q) => p.x - q.x);
}
const GRASS_COLS = ['#5d7a30', '#7f9640', '#a3a94f', '#45632a'];
function drawGrass(ctx, list, front) {
  const x0 = View.cx - View.hw - 30, x1 = View.cx + View.hw + 30, t = W.t;
  const paths = [new Path2D(), new Path2D(), new Path2D(), new Path2D()];
  // binary search start
  let lo = 0, hi = list.length - 1; while (lo < hi) { const m = (lo + hi) >> 1; if (list[m].x < x0) lo = m + 1; else hi = m; }
  for (let i = lo; i < list.length; i++) {
    const b = list[i]; if (b.x > x1) break;
    const root = b.dy !== undefined ? b.dy : 3.5, by = groundAt(b.x) + root, bh = b.h + root; // blades are rooted below the surface line
    let push = 0;
    for (const p of pushers) { const dx = b.x - p.x, dy = by - b.h * 0.5 - p.y; if (Math.abs(dx) < p.r && Math.abs(dy) < p.r + b.h) push += sign(dx) * p.s * (1 - Math.abs(dx) / p.r); }
    b.b = damp(b.b, clamp(push, -1.2, 1.2), 10, 0.016);
    const w = windAt(b.x, t);
    const a = b.lean + w * (0.35 + 0.25 * Math.sin(t * 2.1 + b.ph + b.x * 0.02)) + b.b;
    const tx = b.x + Math.sin(a) * bh, ty = by - Math.cos(a) * bh;
    const p = paths[b.c]; p.moveTo(b.x - 1, by + 1); p.quadraticCurveTo(b.x + Math.sin(a * 0.5) * bh * 0.5, by - bh * 0.55, tx, ty); p.quadraticCurveTo(b.x + Math.sin(a * 0.5) * bh * 0.5 + 0.6, by - bh * 0.5, b.x + 1.1, by + 1);
  }
  for (let k = 0; k < 4; k++) { ctx.fillStyle = front ? shade(GRASS_COLS[k], -0.25) : GRASS_COLS[k]; ctx.fill(paths[k]); }
}
function initReeds() {
  const rng = mulberry32(23);
  const add = (x) => REEDS.push({ x, h: 60 + rng() * 70, lean: (rng() - 0.5) * 0.2, ph: rng() * TAU, cat: rng() < 0.35, w: 1.6 + rng() });
  for (let i = 0; i < 14; i++) add(W.wx0 - 10 + rng() * 60);
  for (let i = 0; i < 12; i++) add(W.wx1 - 50 + rng() * 40);
  for (let i = 0; i < 8; i++) add(1700 + rng() * 80);
}
function reedGeom(r) {
  const by = Math.min(groundAt(r.x), W.waterY + 6) + 2; const a = r.lean + windAt(r.x) * 0.22 * (0.7 + 0.3 * Math.sin(W.t * 1.7 + r.ph)) + r.b * 0.5;
  return [by, a, r.x + Math.sin(a) * r.h, by - Math.cos(a) * r.h];
}
function drawReeds(ctx, mirror) {
  for (const r of REEDS) {
    if (!onScreen(r.x, W.waterY, 200)) continue;
    let push = 0; for (const p of pushers) { const dx = r.x - p.x; if (Math.abs(dx) < p.r * 1.2 && p.y > W.waterY - r.h) push += sign(dx) * p.s * 0.6 * (1 - Math.abs(dx) / (p.r * 1.2)); } r.b = damp(r.b || 0, push, 6, 0.016);
    const [by, a, tx, ty] = reedGeom(r);
    const Y = y => mirror ? 2 * W.waterY - y : y;
    ctx.strokeStyle = mirror ? 'rgba(60,80,40,0.35)' : '#5e7333'; ctx.lineWidth = r.w;
    ctx.beginPath(); ctx.moveTo(r.x, Y(by)); ctx.quadraticCurveTo(r.x + Math.sin(a * 0.5) * r.h * 0.5, Y(by - r.h * 0.5), tx, Y(ty)); ctx.stroke();
    if (!mirror) { ctx.strokeStyle = '#87994a'; ctx.lineWidth = 0.8; ctx.beginPath(); ctx.moveTo(r.x + 0.5, by - 4); ctx.quadraticCurveTo(r.x + Math.sin(a * 0.5) * r.h * 0.5 + 0.5, by - r.h * 0.5, tx, ty); ctx.stroke(); }
    if (r.cat) { const cx = lerp(r.x, tx, 0.82), cy = lerp(by, ty, 0.82); ctx.save(); ctx.translate(cx, Y(cy)); ctx.rotate(mirror ? -a : a); ctx.fillStyle = mirror ? 'rgba(80,50,30,0.35)' : '#5a3a22'; ctx.beginPath(); ctx.ellipse(0, 0, 3, 10, 0, 0, TAU); ctx.fill(); ctx.restore(); }
    // a leaf blade
    if (!mirror) { ctx.fillStyle = '#4d6a2c'; ctx.beginPath(); ctx.moveTo(r.x - 1, by); ctx.quadraticCurveTo(r.x + Math.sin(a + 0.4) * r.h * 0.3 - 3, by - r.h * 0.35, r.x + Math.sin(a + 0.5) * r.h * 0.6, by - r.h * 0.55); ctx.quadraticCurveTo(r.x + Math.sin(a + 0.4) * r.h * 0.3, by - r.h * 0.3, r.x + 2, by); ctx.fill(); }
  }
}
function initFlowers() {
  const rng = mulberry32(29);
  for (let i = 0; i < 70; i++) {
    const x = rng() < 0.5 ? 1050 + rng() * 600 : rng() < 0.5 ? 2500 + rng() * 300 : 3150 + rng() * 300;
    if (isWater(x) || (x > 1570 && x < 1615) || PROP_FEET.some(([a, b]) => x > a - 6 && x < b + 6)) continue;
    const k = rng(); FLOWERS.push({ x, h: 14 + rng() * 22, kind: k < 0.45 ? 'daisy' : k < 0.75 ? 'butter' : 'violet', ph: rng() * TAU, b: 0, lean: (rng() - 0.5) * 0.3 });
  }
  FLOWERS.sort((a, b) => a.x - b.x);
}
function drawFlowers(ctx) {
  for (const f of FLOWERS) {
    if (!onScreen(f.x, groundAt(f.x), 40)) continue;
    let push = 0; for (const p of pushers) { const dx = f.x - p.x; if (Math.abs(dx) < p.r) push += sign(dx) * p.s * (1 - Math.abs(dx) / p.r); } f.b = damp(f.b, clamp(push, -1, 1), 8, 0.016);
    const by = groundAt(f.x) + 2, a = f.lean + windAt(f.x) * 0.3 * (0.7 + 0.3 * Math.sin(W.t * 2 + f.ph)) + f.b;
    const tx = f.x + Math.sin(a) * f.h, ty = by - Math.cos(a) * f.h;
    ctx.strokeStyle = '#5b7a30'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(f.x, by); ctx.quadraticCurveTo(f.x + Math.sin(a * 0.4) * f.h * 0.5, by - f.h * 0.5, tx, ty); ctx.stroke();
    if (f.kind === 'daisy') { ctx.fillStyle = '#f4f1e6'; for (let k = 0; k < 8; k++) { const aa = k / 8 * TAU + f.ph; ctx.beginPath(); ctx.ellipse(tx + Math.cos(aa) * 3, ty + Math.sin(aa) * 1.6, 2.4, 1, aa, 0, TAU); ctx.fill(); } ctx.fillStyle = '#e8c23a'; ctx.beginPath(); ctx.arc(tx, ty, 1.6, 0, TAU); ctx.fill(); }
    else if (f.kind === 'butter') { ctx.fillStyle = '#f2cf2e'; ctx.beginPath(); ctx.ellipse(tx, ty, 3.4, 2.2, a, 0, TAU); ctx.fill(); ctx.fillStyle = 'rgba(255,255,220,0.7)'; ctx.beginPath(); ctx.arc(tx - 1, ty - 0.8, 0.9, 0, TAU); ctx.fill(); }
    else { ctx.fillStyle = '#8a6cc4'; for (let k = 0; k < 5; k++) { const aa = k / 5 * TAU; ctx.beginPath(); ctx.arc(tx + Math.cos(aa) * 1.8, ty + Math.sin(aa) * 1.4, 1.6, 0, TAU); ctx.fill(); } ctx.fillStyle = '#f0e070'; ctx.beginPath(); ctx.arc(tx, ty, 0.8, 0, TAU); ctx.fill(); }
  }
}
// front foliage sprites that sway
const FSPR = [];
function initFoliageSprites() {
  const list = [[400, 655, 50, 32], [990, 672, 55, 34], [330, 520, 46, 32], [1040, 528, 50, 32], [520, 430, 60, 36], [830, 405, 60, 36], [700, 250, 70, 40], [270, 690, 40, 26], [1100, 690, 40, 26], [600, 610, 36, 24], [760, 600, 36, 24]];
  const pal = PAL;
  let s = 1;
  for (let [x, y, rx, ry] of list) {
    rx *= 1.15; ry *= 0.8; const res = 2, w = (rx * 2 + 30), h = (ry * 2 + 30);
    const c = makeCanvas(w * res, h * res), g = c.getContext('2d'); g.scale(res, res);
    foliage(g, w / 2, h / 2, rx, ry, (rx * ry / 7) | 0, 3000 + s++, pal, 10);
    FSPR.push({ c, x, y, w, h, ph: rnd(TAU), b: 0 });
  }
}
function drawFoliageSprites(ctx) {
  for (const f of FSPR) {
    if (!onScreen(f.x, f.y, f.w)) continue;
    let push = 0; for (const p of pushers) { const d = dist(p.x, p.y, f.x, f.y); if (d < f.w * 0.6) push += (p.x < f.x ? 1 : -1) * p.s * 0.08; } f.b = damp(f.b, push, 3, 0.016);
    const a = (windAt(f.x) * 0.05) * Math.sin(W.t * 1.3 + f.ph) + W.gust * 0.03 + f.b;
    ctx.save(); ctx.translate(f.x, f.y - f.h * 0.1); ctx.rotate(a); ctx.drawImage(f.c, -f.w / 2, -f.h / 2 + f.h * 0.1, f.w, f.h); ctx.restore();
  }
}
// foreground (parallax 1.3) blurred grasses
const FG = [];
function initForeground() {
  const rng = mulberry32(41);
  for (let i = 0; i < 9; i++) {
    const w = 260, h = 220;
    const c = softSprite(w, h, 5, (g) => {
      g.fillStyle = '#000';
      // blades start well below the sprite's bottom edge so they stay solid right down to the screen edge
      for (let k = 0; k < 34; k++) { const x = 30 + rng() * 200, hh = 60 + rng() * 150, a = (rng() - 0.5) * 0.6, b0 = h + 40; g.beginPath(); g.moveTo(x - 3.5, b0); g.lineTo(x - 3, h); g.quadraticCurveTo(x + Math.sin(a) * hh * 0.5, h - hh * 0.6, x + Math.sin(a) * hh, h - hh); g.quadraticCurveTo(x + Math.sin(a) * hh * 0.5 + 2, h - hh * 0.55, x + 3, h); g.lineTo(x + 3.5, b0); g.fill(); }
      if (rng() < 0.6) fern(g, 130, h + 4, 140, -PI / 2 - 0.6, (rng() * 1e5) | 0, '#000', '#000');
    });
    FG.push({ c, x: -300 + i * 620 + rng() * 300, w, h, ph: rng() * TAU, a: 0.5 + rng() * 0.2, s: 0.85 + rng() * 0.35 });
  }
}
// near, out-of-focus grass in front of everything: scrolls faster than the world (parallax 1.3)
// and is anchored to the bottom edge of the screen
function drawForeground(ctx) {
  const v = View, p = 1.3, k = clamp(v.z, 0.75, 1.25) * 1.5 * Math.min(1, v.sh / 700 + 0.3);
  ctx.setTransform(v.dpr, 0, 0, v.dpr, 0, 0);
  const span = 620 * FG.length;
  for (const f of FG) {
    let lx = ((f.x - v.cx * p) % span + span) % span - span / 2; // wrap so there is always grass somewhere
    const sx = v.sw / 2 + lx * v.z, w = f.w * k * f.s, h = f.h * k * f.s;
    if (sx + w < -50 || sx - w > v.sw + 50) continue;
    const sway = Math.sin(W.t * 0.9 + f.ph) * 0.03 + W.wind * 0.04;
    ctx.save(); ctx.translate(sx, v.sh + 2); ctx.transform(1, 0, sway, 1, 0, 0); ctx.globalAlpha = f.a;
    ctx.drawImage(f.c, -w / 2, -h, w, h);
    ctx.restore();
  }
  ctx.globalAlpha = 1;
}

// ---------- water ----------
const Water = {
  dx: 5, n: 0, h: null, v: null, ripples: [], pads: [],
  init() {
    this.n = Math.ceil((W.wx1 - W.wx0) / this.dx) + 1; this.h = new Float32Array(this.n); this.v = new Float32Array(this.n);
    const rng = mulberry32(5); for (let i = 0; i < 7; i++) this.pads.push({ x: lerp(W.wx0 + 60, W.wx1 - 90, rng()), r: 9 + rng() * 6, a: rng() * TAU, flower: rng() < 0.3, vx: 0 });
  },
  hAt(x) { const u = (x - W.wx0) / this.dx; if (u < 0 || u >= this.n - 1) return 0; const i = u | 0, f = u - i; return lerp(this.h[i], this.h[i + 1], f) + this.ambient(x); },
  ambient(x) { return Math.sin(x * 0.05 + W.t * 2.2) * 0.4 * W.wind + Math.sin(x * 0.11 - W.t * 3.1) * 0.25; },
  surfY(x) { return W.waterY + this.hAt(x); },
  disturb(x, amt, w = 3) { const u = Math.round((x - W.wx0) / this.dx); for (let k = -w; k <= w; k++) { const i = u + k; if (i > 0 && i < this.n - 1) this.v[i] += amt * (1 - Math.abs(k) / (w + 1)); } },
  ripple(x, s = 1) { if (this.ripples.length < 40) this.ripples.push({ x, t: 0, s }); },
  update(dt) {
    const h = this.h, v = this.v, n = this.n; const steps = 2, d = dt / steps;
    for (let s = 0; s < steps; s++) {
      for (let i = 1; i < n - 1; i++) v[i] += (-h[i] * 40 + (h[i - 1] + h[i + 1] - 2 * h[i]) * 900 - v[i] * 2.2) * d;
      for (let i = 1; i < n - 1; i++) h[i] += v[i] * d;
    }
    // waterfall agitation
    this.disturb(2361, rnd(-30, 30) * dt * 10, 1);
    if (chance(dt * 5)) this.ripple(2361 + rnd(-5, 5), 0.35);
    if (W.rain > 0.05 && chance(dt * 30 * W.rain)) { const x = rnd(W.wx0, W.wx1); this.ripple(x, 0.3); this.disturb(x, -12, 1); }
    for (let i = this.ripples.length - 1; i >= 0; i--) { const r = this.ripples[i]; r.t += dt; if (r.t > 1.6) this.ripples.splice(i, 1); }
    for (const p of this.pads) { p.x += p.vx * dt; p.vx = damp(p.vx, Math.sin(W.t * 0.05 + p.a) * 2 * W.wind, 0.5, dt); p.x = clamp(p.x, W.wx0 + 50, W.wx1 - 60); }
  },
  path(ctx) {
    ctx.beginPath(); ctx.moveTo(W.wx0, W.waterY);
    for (let x = W.wx0; x <= W.wx1; x += this.dx) ctx.lineTo(x, this.surfY(x));
    ctx.lineTo(W.wx1, W.waterY); for (let x = W.wx1; x >= W.wx0; x -= 6) ctx.lineTo(x, groundAt(x) + 0.5); ctx.closePath();
  },
  drawBody(ctx) {
    const s = W.sky || skyAt(W.dayT);
    this.path(ctx);
    const gr = ctx.createLinearGradient(0, W.waterY - 4, 0, W.waterY + 90);
    const refl = mixRgb(s.bot, s.top, 0.35);
    gr.addColorStop(0, rgbStr(mixRgb(refl, [40, 90, 90], 0.35), 0.92)); gr.addColorStop(0.12, rgbStr(mixRgb(refl, [30, 70, 75], 0.65), 0.85)); gr.addColorStop(0.5, 'rgba(22,52,52,0.85)'); gr.addColorStop(1, 'rgba(14,32,30,0.9)');
    ctx.fillStyle = gr; ctx.fill();
  },
  drawSurface(ctx) {
    // surface line highlights
    ctx.save(); this.path(ctx); ctx.clip();
    ctx.strokeStyle = 'rgba(235,245,255,0.5)'; ctx.lineWidth = 1.2; ctx.beginPath();
    for (let x = W.wx0; x <= W.wx1; x += this.dx) { const y = this.surfY(x) + 0.6; x === W.wx0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y); } ctx.stroke();
    // shimmer streaks
    const t = W.t; ctx.lineWidth = 1;
    for (let i = 0; i < 26; i++) {
      const ph = hash1(i) * 100, x = W.wx0 + ((hash1(i + 9) * (W.wx1 - W.wx0) + t * (6 + hash1(i + 3) * 8)) % (W.wx1 - W.wx0));
      const y = W.waterY + 3 + hash1(i + 5) * 22; const a = 0.18 * (0.5 + 0.5 * Math.sin(t * 2 + ph)) * (1 - (y - W.waterY) / 30);
      ctx.strokeStyle = `rgba(230,240,255,${a})`; ctx.beginPath(); ctx.moveTo(x, y + this.hAt(x) * 0.5); ctx.lineTo(x + 8 + hash1(i + 7) * 18, y + this.hAt(x) * 0.5); ctx.stroke();
    }
    ctx.restore();
    // ripples
    for (const r of this.ripples) {
      const k = r.t / 1.6, rad = 4 + r.t * 34 * r.s; ctx.strokeStyle = `rgba(235,245,255,${0.45 * (1 - k) * Math.min(1, r.s * 1.5)})`; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.ellipse(r.x, W.waterY + 1, rad, rad * 0.16, 0, 0, TAU); ctx.stroke();
    }
    // lily pads
    for (const p of this.pads) {
      const y = this.surfY(p.x); ctx.fillStyle = '#3f6a2e'; ctx.beginPath(); ctx.ellipse(p.x, y, p.r, p.r * 0.22, 0, 0.25, TAU); ctx.lineTo(p.x, y); ctx.fill();
      ctx.fillStyle = 'rgba(160,200,100,0.35)'; ctx.beginPath(); ctx.ellipse(p.x - 2, y - 0.6, p.r * 0.6, p.r * 0.1, 0, 0, TAU); ctx.fill();
      if (p.flower) { ctx.fillStyle = '#f2e6ee'; for (let k = 0; k < 6; k++) { ctx.beginPath(); ctx.ellipse(p.x + 2 + (k - 2.5) * 1.6, y - 3, 1.6, 4, (k - 2.5) * 0.35, 0, TAU); ctx.fill(); } ctx.fillStyle = '#e9c84a'; ctx.beginPath(); ctx.arc(p.x + 2, y - 3, 1.5, 0, TAU); ctx.fill(); }
    }
  },
  drawFall(ctx) {
    // spring water wells from the cleft, runs down the boulder's face, pools on the step stone and spills into the pond
    if (!onScreen(2390, 1090, 120)) return;
    const P = [[2392.5, 1065], [2389.5, 1071], [2386.5, 1079], [2384.6, 1087], [2383.6, 1094], [2383, 1099], [2378, 1101.5], [2370, 1103.5], [2365, 1106]];
    const t = W.t; ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    const path = (pts) => { ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]); };
    // wet, darkened stone along the run
    path(P); ctx.strokeStyle = 'rgba(25,30,30,0.28)'; ctx.lineWidth = 9; ctx.stroke(); ctx.lineWidth = 5; ctx.strokeStyle = 'rgba(25,30,30,0.18)'; ctx.stroke();
    // the water film, then flowing highlights
    path(P); ctx.strokeStyle = 'rgba(160,200,210,0.28)'; ctx.lineWidth = 4.2; ctx.stroke(); path(P); ctx.strokeStyle = 'rgba(175,212,220,0.32)'; ctx.lineWidth = 2; ctx.stroke();
    for (let k = 0; k < 3; k++) { path(P.map(([x, y]) => [x + (k - 1) * 0.7, y])); ctx.strokeStyle = `rgba(235,247,250,${0.45 + k * 0.12})`; ctx.lineWidth = 0.9; ctx.setLineDash([3 + k * 2, 4 + k * 2]); ctx.lineDashOffset = -t * (34 + k * 9); ctx.stroke(); }
    ctx.setLineDash([]);
    // welling at the cleft
    for (let i = 0; i < 3; i++) { const a = 0.5 + 0.5 * Math.sin(t * 5 + i * 2); ctx.fillStyle = `rgba(230,244,248,${0.35 * a})`; ctx.beginPath(); ctx.arc(2392 + i * 0.8, 1063.5 - a * 0.8, 0.9 + a * 0.6, 0, TAU); ctx.fill(); }
    // little pool on the step stone
    ctx.fillStyle = 'rgba(150,190,200,0.5)'; ctx.beginPath(); ctx.ellipse(2377, 1101.6, 7.5, 1.3, -0.12, 0, TAU); ctx.fill();
    ctx.strokeStyle = `rgba(240,250,252,${0.35 + 0.2 * Math.sin(t * 3)})`; ctx.lineWidth = 0.5; ctx.beginPath(); ctx.ellipse(2377, 1101.2, 5, 0.6, -0.12, 0, TAU); ctx.stroke();
    // the final spill into the pond
    const ex = 2361, ey = W.waterY;
    for (let k = 0; k < 3; k++) { ctx.strokeStyle = `rgba(225,240,245,${0.3 + k * 0.12})`; ctx.lineWidth = 2.2 - k * 0.5; ctx.setLineDash([4 + k * 2, 3 + k]); ctx.lineDashOffset = -t * (70 + k * 12); ctx.beginPath(); ctx.moveTo(2365 - k * 0.5, 1106); ctx.quadraticCurveTo(2362 - k * 0.6, 1112, ex + (k - 1) * 1.2, ey); ctx.stroke(); }
    ctx.setLineDash([]);
    for (let i = 0; i < 6; i++) { const a = hash1(i + Math.floor(t * 12) * 7); ctx.fillStyle = `rgba(240,248,250,${0.5 * a})`; ctx.beginPath(); ctx.arc(ex + (hash1(i * 3 + Math.floor(t * 12)) - 0.5) * 12, ey - 0.5 + hash1(i + 2) * 1.5, 1 + a * 1.6, 0, TAU); ctx.fill(); }
    ctx.restore();
  },
};

// ---------- particles ----------
const Parts = {
  list: [],
  add(p) { if (this.list.length > 360) this.list.shift(); p.t = 0; p.life = p.life || 1; this.list.push(p); return p; },
  update(dt) {
    for (let i = this.list.length - 1; i >= 0; i--) {
      const p = this.list[i]; p.t += dt; if (p.t > p.life) { this.list.splice(i, 1); continue; }
      if (p.kind === 'leaf' || p.kind === 'down') {
        const w = windAt(p.x);
        if (!p.landed) {
          p.vy = damp(p.vy, p.kind === 'down' ? 9 : 26, 2, dt); p.vx = damp(p.vx, w * 50 + Math.sin(p.t * 2.5 + p.ph) * 22, 1.5, dt);
          p.x += p.vx * dt; p.y += p.vy * dt + Math.sin(p.t * 3 + p.ph) * 0.4; p.a += p.av * dt;
          const s = supportBelow(p.x, p.y - 2); if (p.y >= s.y - 1) { if (isWater(p.x)) { p.water = true; } p.landed = true; p.y = s.y - 1; p.life = Math.min(p.life, p.t + rnd(6, 14)); }
        } else if (p.water) { p.y = Water.surfY(p.x) - 0.5; p.x += w * 6 * dt; }
      } else if (p.kind === 'drop') { p.vy += 900 * dt; p.x += p.vx * dt; p.y += p.vy * dt; if (p.y > W.waterY && isWater(p.x) || p.y > groundAt(p.x)) p.t = p.life; }
      else if (p.kind === 'mote') { p.x += (Math.sin(p.t * 0.7 + p.ph) * 4 + W.wind * 6) * dt; p.y += Math.cos(p.t * 0.5 + p.ph) * 3 * dt; }
      else if (p.kind === 'fly') { p.x += Math.sin(p.t * 0.6 + p.ph) * 14 * dt; p.y += Math.cos(p.t * 0.43 + p.ph * 2) * 9 * dt; }
      else if (p.kind === 'spark') { p.x += p.vx * dt; p.y += p.vy * dt; p.vy -= 10 * dt; }
      else if (p.kind === 'crumb') { p.vy += 900 * dt; p.x += p.vx * dt; p.y += p.vy * dt; const gy = supportBelow(p.x, p.y - 4).y; if (p.y > gy) { p.y = gy; p.vy *= -0.3; p.vx *= 0.5; } }
    }
  },
  draw(ctx, glowPass) {
    for (const p of this.list) {
      if (!onScreen(p.x, p.y, 30)) continue;
      const k = p.t / p.life, fade = Math.min(1, (p.life - p.t) * 2) * Math.min(1, p.t * 4);
      if (glowPass) {
        if (p.kind !== 'fly') continue;
        const a = fade * W.night * (0.5 + 0.5 * Math.sin(p.t * 2.3 + p.ph * 5)) ** 3;
        if (a < 0.02) continue;
        const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, 14); g.addColorStop(0, `rgba(230,255,140,${a})`); g.addColorStop(0.2, `rgba(190,240,90,${a * 0.5})`); g.addColorStop(1, 'rgba(160,230,80,0)');
        ctx.fillStyle = g; ctx.fillRect(p.x - 14, p.y - 14, 28, 28); continue;
      }
      if (p.kind === 'leaf') { ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.a); ctx.scale(1, Math.abs(Math.cos(p.t * 4 + p.ph)) * (p.landed ? 0.4 : 1) + 0.15); ctx.globalAlpha = fade; ctx.fillStyle = p.c; ctx.beginPath(); leafShape(ctx, -5, 0, 10, 3.5, 0); ctx.fill(); ctx.restore(); }
      else if (p.kind === 'down') { ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.a); ctx.globalAlpha = fade * 0.9; ctx.strokeStyle = p.c || '#9fb8e8'; ctx.lineWidth = 0.7; for (let i = 0; i < 5; i++) { ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(i * 1.3) * 3.5, Math.sin(i * 1.3) * 3.5); ctx.stroke(); } ctx.restore(); }
      else if (p.kind === 'drop') { ctx.fillStyle = `rgba(220,235,245,${0.8 * fade})`; ctx.beginPath(); ctx.arc(p.x, p.y, p.r || 1.3, 0, TAU); ctx.fill(); }
      else if (p.kind === 'mote') { const a = fade * (1 - W.night) * 0.6 * (0.5 + 0.5 * Math.sin(p.t * 3 + p.ph)); ctx.fillStyle = `rgba(255,245,210,${a})`; ctx.fillRect(p.x, p.y, 1.4, 1.4); }
      else if (p.kind === 'spark') { ctx.fillStyle = `rgba(255,255,240,${fade * (1 - k)})`; ctx.beginPath(); ctx.arc(p.x, p.y, 1.2, 0, TAU); ctx.fill(); }
      else if (p.kind === 'crumb') { ctx.fillStyle = p.c || '#c9a46a'; ctx.globalAlpha = fade; ctx.fillRect(p.x - 1, p.y - 1, 2, 2); ctx.globalAlpha = 1; }
      else if (p.kind === 'fly') { ctx.fillStyle = `rgba(60,60,40,${fade * 0.6 * (1 - W.night)})`; ctx.fillRect(p.x, p.y, 1.3, 1.3); }
      else if (p.kind === 'puff') { const r = (p.r || 6) * (0.5 + k); ctx.fillStyle = `rgba(${p.c || '200,190,170'},${0.3 * (1 - k)})`; ctx.beginPath(); ctx.arc(p.x, p.y - k * 6, r, 0, TAU); ctx.fill(); }
    }
    ctx.globalAlpha = 1;
  },
  ambient(dt) {
    // falling leaves from the tree & motes & fireflies
    if (chance(dt * (0.25 + W.gust * 2.5))) { const x = rnd(280, 1100), y = rnd(320, 640); this.add({ kind: 'leaf', x, y, vx: 0, vy: 10, a: rnd(TAU), av: rnd(-3, 3), ph: rnd(TAU), life: 40, c: pick(['#c2a14a', '#a6b04a', '#9a6a32', '#d3b25a']) }); }
    const v = View;
  },
};

// ---------- rain (screen space) ----------
const Rain = { drops: [], draw(ctx) {
  if (W.rain < 0.03) return; const v = View; ctx.setTransform(v.dpr, 0, 0, v.dpr, 0, 0);
  const n = Math.floor(160 * W.rain); while (this.drops.length < n) this.drops.push([rnd(v.sw), rnd(v.sh), rnd(0.7, 1.3)]);
  ctx.strokeStyle = `rgba(210,225,240,${0.28 * W.rain})`; ctx.lineWidth = 1; ctx.beginPath();
  const wx = W.wind * 120; const dt = 0.016;
  for (let i = 0; i < n; i++) { const d = this.drops[i]; d[1] += 900 * d[2] * dt; d[0] += wx * dt; if (d[1] > v.sh) { d[1] -= v.sh + 20; d[0] = rnd(v.sw); } ctx.moveTo(d[0], d[1]); ctx.lineTo(d[0] - wx * 0.025, d[1] - 16 * d[2]); }
  ctx.stroke();
} };

// ---------- light shafts & grade ----------
// sunbeams through gaps in the walnut tree's canopy: they start among the leaves,
// slant away from the sun, widen and fade toward the ground, and shimmer as the leaves move
const GAPS = [[480, 520, 22], [575, 445, 16], [700, 470, 26], [820, 430, 18], [925, 515, 22], [1005, 615, 14], [375, 612, 14], [770, 560, 12]];
function drawShafts(ctx) {
  const k = (1 - W.night) * (1 - W.rain * 0.9) * (W.sunUp ? 1 : 0) * smoothstep(0.05, 0.35, W.sunEl);
  if (k < 0.02 || View.cx - View.hw > 1250 || View.cx + View.hw < 200) return;
  worldXform(ctx, 1); ctx.save();
  // the sun is to the right in the morning and to the left in the evening; lower sun = longer slant
  const slope = clamp(-(W.sunX - 0.5) * 1.6 / Math.max(0.35, W.sunEl), -1.4, 1.4);
  const warm = smoothstep(0.55, 0.2, W.sunEl), col = [255, lerp(240, 214, warm), lerp(205, 160, warm)];
  for (const [gx, gy, w] of GAPS) {
    const flick = 0.55 + 0.45 * vnoise(W.t * 0.7 + gx * 0.1) * (0.6 + W.wind) ;
    const a = 0.17 * k * clamp(flick, 0.15, 1);
    if (a < 0.01) continue;
    const ex = gx + slope * (groundAt(gx) - gy), ey = groundAt(ex);
    const len = Math.hypot(ex - gx, ey - gy), nx = -(ey - gy) / len, ny = (ex - gx) / len;
    const w0 = w * 0.5, w1 = w * 1.9;
    // three nested layers give the beam soft, feathered sides
    for (const [m, f] of [[1.2, 0.45], [0.6, 0.5]]) {
      const aa = a * f, u0 = w0 * m, u1 = w1 * m;
      const g = ctx.createLinearGradient(gx, gy, ex, ey);
      g.addColorStop(0, rgbStr(col, 0)); g.addColorStop(0.12, rgbStr(col, aa)); g.addColorStop(0.55, rgbStr(col, aa * 0.5)); g.addColorStop(1, rgbStr(col, 0));
      ctx.fillStyle = g; ctx.beginPath();
      ctx.moveTo(gx + nx * u0, gy + ny * u0); ctx.lineTo(ex + nx * u1, ey + ny * u1); ctx.lineTo(ex - nx * u1, ey - ny * u1); ctx.lineTo(gx - nx * u0, gy - ny * u0); ctx.closePath(); ctx.fill();
    }
    // a soft dapple where the beam lands
    const pg = ctx.createRadialGradient(ex, ey, 0, ex, ey, w1 * 1.4); pg.addColorStop(0, rgbStr(col, a * 0.6)); pg.addColorStop(1, rgbStr(col, 0));
    ctx.fillStyle = pg; ctx.save(); ctx.translate(ex, ey); ctx.scale(1, 0.22); ctx.beginPath(); ctx.arc(0, 0, w1 * 1.4, 0, TAU); ctx.restore(); ctx.fill();
  }
  ctx.restore();
}
let vignetteC = null, vignetteKey = '';
// a fixed (non-animated) film-grain texture, laid over the frame at device-pixel scale
let grainPat = null;
function drawGrain(ctx) {
  if (!grainPat) {
    const n = 256, c = makeCanvas(n, n), g = c.getContext('2d'), im = g.createImageData(n, n), rng = mulberry32(1234);
    for (let i = 0; i < n * n; i++) { const v = (rng() + rng() + rng() - 1.5) * 2; const lt = v > 0; im.data[i * 4] = im.data[i * 4 + 1] = im.data[i * 4 + 2] = lt ? 255 : 0; im.data[i * 4 + 3] = Math.min(255, Math.abs(v) * (lt ? 5.5 : 7)); }
    g.putImageData(im, 0, 0); grainPat = ctx.createPattern(c, 'repeat');
  }
  ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.fillStyle = grainPat; ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height); ctx.restore();
}
function drawGrade(ctx) {
  const v = View, s = W.sky || skyAt(W.dayT);
  ctx.setTransform(v.dpr, 0, 0, v.dpr, 0, 0);
  let g = s.grade; if (W.rain > 0.01) g = mixRgb(g, mixRgb(g, [178, 186, 198], 0.8), W.rain);
  if (g[0] + g[1] + g[2] < 757) { ctx.globalCompositeOperation = 'multiply'; ctx.fillStyle = rgbStr(g); ctx.fillRect(0, 0, v.sw, v.sh); }
  ctx.globalCompositeOperation = 'source-over';
  // low warm glow from the sun side at golden hours
  if (s.glow > 0.05 && W.sunScreen && W.rain < 0.8) { // warm low-sun glow (cheap blend, only around the sun)
    const [x, y] = W.sunScreen, R = Math.max(v.sw, v.sh) * 0.9; const gr = ctx.createRadialGradient(x, y, 0, x, y, R);
    gr.addColorStop(0, `rgba(255,190,120,${0.22 * s.glow * (1 - W.rain)})`); gr.addColorStop(1, 'rgba(255,190,120,0)');
    ctx.globalCompositeOperation = 'screen'; ctx.fillStyle = gr; const x0 = Math.max(0, x - R), y0 = Math.max(0, y - R); ctx.fillRect(x0, y0, Math.min(v.sw, x + R) - x0, Math.min(v.sh, y + R) - y0); ctx.globalCompositeOperation = 'source-over';
  }
  const key = v.sw + 'x' + v.sh;
  if (key !== vignetteKey) {
    vignetteKey = key; vignetteC = makeCanvas(256, 256); const vg = vignetteC.getContext('2d');
    const gr = vg.createRadialGradient(128, 120, 40, 128, 128, 182); gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(0.7, 'rgba(5,8,10,0.05)'); gr.addColorStop(1, 'rgba(5,8,10,0.26)'); vg.fillStyle = gr; vg.fillRect(0, 0, 256, 256);
  }
  ctx.drawImage(vignetteC, 0, 0, v.sw, v.sh);
  drawGrain(ctx);
}
function drawMist(ctx) {
  const k = clamp(smoothstep(0.22, 0.28, W.dayT) * smoothstep(0.42, 0.3, W.dayT) * 0.9 + W.rain * 0.4 + W.night * 0.25);
  if (k < 0.02) return; worldXform(ctx, 1);
  for (let i = 0; i < 3; i++) {
    const y = 1040 + i * 30, a = k * (0.11 - i * 0.025);
    const gr = ctx.createLinearGradient(0, y - 60, 0, y + 50); gr.addColorStop(0, 'rgba(225,232,236,0)'); gr.addColorStop(0.5, `rgba(225,232,236,${a})`); gr.addColorStop(1, 'rgba(225,232,236,0)');
    ctx.fillStyle = gr; const off = Math.sin(W.t * 0.05 + i) * 80; ctx.fillRect(View.cx - View.hw - 100 + off, y - 60, View.hw * 2 + 200, 110);
  }
}
