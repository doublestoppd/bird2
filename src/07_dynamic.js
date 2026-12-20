// ---------- dynamic scenery: sky, water, grass, foliage, particles, grading ----------
// clouds: four authored cumulus shapes, each a list of puffs [x, y, r] over a flat base at y 150
const CLOUD_SHAPES = [ /* each a dome: one big puff, shoulders either side, small ends, and a row of soft bumps underneath */
  [[330, 96, 60], [250, 114, 44], [408, 112, 46], [186, 134, 28], [468, 134, 27], [296, 132, 40], [372, 130, 40], [300, 66, 32]],
  [[300, 88, 50], [334, 54, 34], [250, 118, 36], [362, 112, 40], [204, 138, 22], [412, 138, 23], [300, 130, 36]],
  [[296, 106, 44], [226, 122, 32], [366, 118, 37], [170, 138, 21], [428, 138, 22], [266, 134, 28], [336, 134, 28]],
  [[248, 98, 46], [348, 110, 40], [298, 126, 36], [188, 130, 28], [412, 132, 26], [226, 70, 26]]];
// [shape, x, height in the sky, size, drift speed]
const CLOUD_PLACES = [[0, -380, 0.14, 1.1, 4], [1, 120, 0.3, 0.9, 6], [2, 560, 0.09, 1.4, 3], [3, 1010, 0.24, 1.2, 5], [0, 1520, 0.33, 0.85, 6.5], [1, 1880, 0.12, 1.3, 3.5]];
// the storybook adds two more layers of paper clouds: a far one of small pale clouds low over the mountains, drifting
// slowly and barely moving with the camera, and a near one of big clouds high up that drift faster and slide past more
// [shape, x, height in the sky, size, drift speed, parallax, layer 0 far / 2 near]
const CLOUD_FAR = [[2, -200, 0.4, 0.72, 1.6, 0.02, 0], [1, 380, 0.44, 0.6, 2, 0.02, 0], [3, 900, 0.37, 0.68, 1.4, 0.02, 0], [0, 1400, 0.43, 0.58, 1.8, 0.02, 0], [2, 1900, 0.39, 0.66, 1.5, 0.02, 0]];
const CLOUD_NEAR = [[0, 300, 0.2, 1.2, 9, 0.14, 2], [3, 1500, 0.26, 1.1, 10, 0.14, 2], [1, 2500, 0.18, 1.25, 8, 0.14, 2]]; /* clear of the arch at the top */
const CLOUD_TINT = [{ back: '#ead2e4', front: '#f8eef3', nback: '#7b78aa', nfront: '#9b98c4' }, null, null];
const CLOUDS = [];
function makeCloud(puffs) {
  if (STORY.on) return makePaperCloud(puffs);
  // a soft, flat-bottomed cumulus: overlapping puffs, lit from above, shaded underneath
  const w = 640, h = 220, base = 150;
  const c = makeCanvas(w, h), g = c.getContext('2d');
  for (const [x, y, r] of puffs.slice().sort((p, q) => q[1] - p[1])) {
    const gr = g.createRadialGradient(x - r * 0.15, y - r * 0.35, r * 0.1, x, y, r);
    gr.addColorStop(0, 'rgba(255,255,255,0.6)'); gr.addColorStop(0.55, 'rgba(244,246,250,0.38)'); gr.addColorStop(1, 'rgba(230,236,244,0)');
    g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill();
  }
  g.globalCompositeOperation = 'source-atop';
  const sh = g.createLinearGradient(0, base - 60, 0, base + 10); sh.addColorStop(0, 'rgba(150,162,186,0)'); sh.addColorStop(1, 'rgba(140,152,178,0.55)'); g.fillStyle = sh; g.fillRect(0, 0, w, h);
  g.globalCompositeOperation = 'destination-out';
  const cut = g.createLinearGradient(0, base - 6, 0, base + 14); cut.addColorStop(0, 'rgba(0,0,0,0)'); cut.addColorStop(1, 'rgba(0,0,0,1)'); g.fillStyle = cut; g.fillRect(0, base - 6, w, h);
  return c;
}
function rebuildClouds() { for (const cl of CLOUDS) { cl.cut = null; const t = CLOUD_TINT[cl.layer]; cl.spr = STORY.on ? makePaperCloud(CLOUD_SHAPES[cl.k], false, t) : makeCloud(CLOUD_SHAPES[cl.k]); cl.sprN = STORY.on ? makePaperCloud(CLOUD_SHAPES[cl.k], true, t) : null; } }
// the night sky: a fixed star chart [x 0-999, height 0-750, size]
const STAR_CHART = '31 52 9,74 188 5,102 411 7,128 95 12,151 302 4,177 520 6,199 37 5,223 248 10,246 610 4,268 140 6,291 377 8,315 22 4,338 205 5,359 466 11,383 89 6,404 318 4,' +
  '428 555 5,451 171 9,470 41 5,493 262 6,517 690 4,539 128 7,560 401 5,584 9 10,606 233 4,627 506 6,649 77 5,672 351 13,694 160 4,716 598 6,739 28 7,760 286 5,783 441 4,' +
  '805 111 9,826 640 5,848 215 6,871 58 4,893 372 8,914 176 5,937 532 6,958 13 11,981 297 4,12 330 6,46 612 4,88 266 5,117 18 6,140 486 4,164 213 7,210 120 4,233 431 5,' +
  '257 57 8,280 539 4,304 288 6,327 133 4,349 640 5,372 31 7,395 238 4,417 379 6,440 97 5,462 498 4,482 199 12,505 362 5,528 64 4,551 291 6,573 577 4,595 148 5,617 42 7,' +
  '638 268 4,661 455 6,683 99 5,705 220 4,727 380 8,750 154 4,772 67 6,794 520 5,816 247 4,838 16 6,859 330 5,882 123 4,904 466 7,925 84 5,947 252 4,969 404 6,990 144 5,' +
  '62 160 4,191 345 5,362 166 4,545 205 4,703 48 5,866 278 4,412 6 5,650 182 6,300 80 4,820 395 4,140 600 5,975 600 4';
const STARS = STAR_CHART.split(',').map((t, i) => { const [x, y, r] = t.split(' ').map(Number); return [x / 1000, y / 1000, r / 10, (i * 2.39996) % TAU]; });
function initDynamic() {
  for (const [k, x, y, sc, v, p = 0.05, layer = 1] of [...CLOUD_FAR, ...CLOUD_PLACES, ...CLOUD_NEAR]) CLOUDS.push({ k, spr: layer === 1 ? makeCloud(CLOUD_SHAPES[k]) : null, x, y, s: sc, v, p, layer });
  if (STORY.on) rebuildClouds();
  initGrass(); initReeds(); initFlowers(); initFoliageSprites(); Water.init();
}
function horizonY() { return (1000 - W.cy0 * (1 - 0.1) - View.cy * 0.1) * layerZoom(0.1) + View.sh / 2; }
function drawSky(ctx) {
  const v = View, s = skyAt(W.dayT); W.sky = s;
  ctx.setTransform(v.dpr, 0, 0, v.dpr, 0, 0);
  const hy = horizonY();
  if (STORY.on) { sbSky(ctx, hy); Ambient.drawSky(ctx); } /* distant flocks fly behind the clouds */ else {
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
      if (a < 0.03) continue; ctx.globalAlpha = a; const sx = ((x * v.sw * 1.3 - v.cx * layerZoom(0.01) * 0.01) % (v.sw * 1.3) + v.sw * 1.3) % (v.sw * 1.3); const rr = 0.5 + r * 1.4; ctx.fillRect(sx - rr / 2, y * hy - rr / 2, rr, rr);
    }
    ctx.globalAlpha = 1;
  }
  // sun / moon
  const sp = sunPos(W.dayT);
  const skyX = u => v.sw * u - (v.cx - 1900) * layerZoom(0.03) * 0.03;
  if (sp.u > -0.05 && sp.u < 1.05) {
    const x = skyX(sp.x), y = hy - Math.sin(clamp(sp.u) * PI) * hy * 0.85 + 20;
    W.sunScreen = [x, y];
    const k = 1 - W.rain * 0.8;
    const GR = v.sh * 0.55, g2 = ctx.createRadialGradient(x, y, 0, x, y, GR);
    g2.addColorStop(0, `rgba(255,236,190,${0.45 * k})`); g2.addColorStop(0.12, `rgba(255,214,150,${0.14 * k})`); g2.addColorStop(1, 'rgba(255,200,150,0)');
    ctx.fillStyle = g2; ctx.fillRect(Math.max(0, x - GR), Math.max(0, y - GR), Math.min(v.sw, x + GR) - Math.max(0, x - GR), Math.min(v.sh, y + GR) - Math.max(0, y - GR));
    ctx.fillStyle = `rgba(255,250,232,${0.95 * k})`; ctx.beginPath(); ctx.arc(x, y, 15 * Math.min(1.6, layerZoom(0)), 0, TAU); ctx.fill();
  } else W.sunScreen = null;
  if (W.night > 0.2) {
    const mu = ((W.dayT + 0.5) % 1 - 0.235) / 0.555;
    if (mu > -0.05 && mu < 1.05) {
      const x = skyX(lerp(0.9, 0.1, mu)), y = hy - Math.sin(clamp(mu) * PI) * hy * 0.8 + 30;
      const a = W.night * (1 - W.rain * 0.7);
      const g3 = ctx.createRadialGradient(x, y, 0, x, y, 160); g3.addColorStop(0, `rgba(200,215,255,${0.25 * a})`); g3.addColorStop(1, 'rgba(200,215,255,0)'); ctx.fillStyle = g3; ctx.fillRect(x - 160, y - 160, 320, 320);
      ctx.fillStyle = `rgba(238,240,250,${a})`; ctx.beginPath(); ctx.arc(x, y, 11, 0, TAU); ctx.arc(x + 5, y - 3, 10, 0, TAU, true); ctx.fill('evenodd'); // lit crescent only
      ctx.fillStyle = `rgba(150,165,205,${a * 0.12})`; ctx.beginPath(); ctx.arc(x, y, 11, 0, TAU); ctx.fill(); // faint earthshine on the dark part
      W.moonScreen = [x, y];
    }
  }
  }
  // clouds
  const ca = 0.85 + W.rain * 0.15;
  // each cloud is a cut-out at its own depth (parallax c.p): it pans and zooms with that depth about the middle of the screen,
  // sits a fixed height above the horizon, and wraps round a loop of sky wider than the widest view (fixed by the screen's size,
  // never by the zoom, so zooming can't make the clouds jump)
  let cloudCuts = 2; // (at most two clouds re-cut a frame, after a zoom)
  const z0 = v.zmin || v.z, S = Math.ceil((v.sw / z0 + 1300) / 200) * 200, H0 = Math.max(300, v.sh * 0.62), k0 = Math.max(0.7, z0 * 0.8);
  for (const c of CLOUDS) {
    c.x += c.v * (1 + W.wind) * (W.fdt || 0.016); if (c.x > 1e6) c.x -= 1e6;
    if (!c.spr || (c.layer !== 1 && !STORY.on)) continue; // the extra layers belong to the storybook
    const zc = layerZoom(c.p), rel = zc / z0, X = ((c.x - v.cx * c.p + S / 2) % S + S) % S - S / 2, k = k0 * rel;
    const sx = v.sw / 2 + X * zc, sy = hy - (1 - c.y * 1.2) * H0 * rel, w = 640 * c.s * k, h = 220 * c.s * k;
    if (sx + w / 2 < 0 || sx - w / 2 > v.sw || sy + h / 2 < 0 || sy - h / 2 > v.sh) continue; // out of sight
    if (STORY.on && c.sprN) { // paper is opaque. Each cloud is kept cut at the size it is shown, so it is drawn as a plain copy
      const q = c.s * k * v.dpr, C = c.cut; if ((!C || Math.abs(C.q / q - 1) > 0.04) && cloudCuts-- > 0) { const t = CLOUD_TINT[c.layer]; if (C) { C.d.width = C.d.height = 0; if (C.n) C.n.width = C.n.height = 0; } c.cut = { q, d: makePaperCloud(CLOUD_SHAPES[c.k], false, t, q), n: null }; }
      if (c.cut && !c.cut.n && (W.night > 0.02 || W.rain > 0.02) && cloudCuts-- > 0) c.cut.n = makePaperCloud(CLOUD_SHAPES[c.k], true, CLOUD_TINT[c.layer], c.cut.q); // (the night version only when it is needed)
      const E = c.cut, D = v.dpr; ctx.globalAlpha = 1;
      if (E && Math.abs(E.q / q - 1) <= 0.04) { const X0 = Math.round((sx - w / 2) * D) / D, Y0 = Math.round((sy - h / 2) * D) / D, ew = E.d.width / D, eh = E.d.height / D;
        ctx.drawImage(E.d, X0, Y0, ew, eh); const dk = Math.max(W.night, W.rain * 0.8); if (dk > 0.02 && E.n) { ctx.globalAlpha = dk; ctx.drawImage(E.n, X0, Y0, ew, eh); } } /* (rain clouds take the night's grey-lilac card) */
      else { const a = E ? E.d : c.spr, b = E ? (E.n || c.sprN) : c.sprN, sc = E ? q / E.q : 1; ctx.drawImage(a, sx - w / 2, sy - h / 2, E ? a.width / D * sc : w, E ? a.height / D * sc : h); if (W.night > 0.02) { ctx.globalAlpha = W.night; ctx.drawImage(b, sx - w / 2, sy - h / 2, E ? b.width / D * sc : w, E ? b.height / D * sc : h); } }
      continue; }
    ctx.globalAlpha = ca * (1 - W.night * 0.5); ctx.drawImage(c.spr, sx - w / 2, sy - h / 2, w, h);
  }
  ctx.globalAlpha = 1;
}

// ---------- grass, reeds, flowers ----------
const GRASS = { back: [], front: [], base: [] }, REEDS = [], FLOWERS = [];
const pushers = []; // {x,y,r,s}
// blades come from authored swatches laid end to end; alternate swatches are mirrored and each takes
// its height and lean from a fixed sequence, so the meadow never shows an obvious repeat
const BACK_SW = [[0, 14, -0.1, 0], [2.6, 19, 0.08, 1], [5.4, 11, -0.2, 2], [8.1, 22, 0.12, 0], [11.3, 15, -0.05, 3], [14, 18, 0.2, 1], [16.9, 12, -0.15, 0], [19.8, 24, 0.05, 2],
  [22.4, 16, -0.22, 1], [25.6, 20, 0.14, 3], [28.3, 13, -0.08, 0], [31.1, 17, 0.18, 2], [34.2, 21, -0.12, 1], [37, 12, 0.1, 0], [40.1, 18, -0.18, 3], [43.3, 15, 0.22, 1], [45.9, 20, -0.02, 2]];
const FRONT_SW = [[1.5, 9, -0.15, 1, 5], [6.8, 13, 0.1, 0, 7], [12.2, 8, 0.25, 2, 4.5], [17.5, 15, -0.05, 3, 8], [23.1, 10, -0.25, 1, 6], [28.4, 12, 0.15, 0, 5], [33.6, 7, -0.1, 2, 7.5],
  [39, 14, 0.2, 1, 4.8], [44.2, 9, -0.2, 3, 6.5]];
const SW_VAR = [[1, 0], [0.88, 0.06], [1.12, -0.05], [0.95, 0.1], [1.05, -0.1], [0.9, 0], [1.18, 0.04], [0.97, -0.07], [1.08, 0.08]];
const BASE_SW = [[0, 5, -0.3, 0, 5.2], [1.3, 9, 0.1, 1, 4.6], [2.4, 4, 0.35, 2, 6.1], [3.8, 7, -0.15, 3, 5.5], [5.1, 10, 0.2, 0, 4.8], [6.3, 5, -0.4, 1, 6.4], [7.6, 8, 0.05, 2, 5],
  [8.9, 4, 0.3, 3, 5.8], [10.2, 7, -0.2, 0, 4.5], [11.2, 6, 0.15, 1, 6]];
function initGrass() {
  const tallAt = x => (x < 420 || x > 3350 || (x > 2650 && x < 2760)) ? 1.5 : 1;
  const skip = x => isWater(x + 4) || isWater(x - 4) || (x > 1632 && x < 1700) || (x > 2352 && x < 2402); // bank stones half in the water
  for (let si = 0; si * 48 < W.w; si++) {
    const [hs, lb] = SW_VAR[si % SW_VAR.length], m = si % 2, x0 = si * 48;
    for (const [dx, h, lean, c] of BACK_SW) { const x = x0 + (m ? 48 - dx : dx) + 1; if (x > W.w || skip(x)) continue; GRASS.back.push({ x, h: h * hs * tallAt(x), lean: (m ? -lean : lean) + lb, c, ph: x * 0.37 % TAU, b: 0 }); }
    for (const [dx, h, lean, c, dy] of FRONT_SW) {
      const x = x0 + (m ? 48 - dx : dx); if (x > W.w || skip(x) || PROP_FEET.some(([a, b]) => x > a - 2 && x < b + 2)) continue; // the near row would hang in front of the stone
      GRASS.front.push({ x, h: h * hs * tallAt(x), lean: (m ? -lean : lean) + lb, c, ph: x * 0.53 % TAU, dy, b: 0 });
    }
  }
  GRASS.back.sort((p, q) => p.x - q.x); GRASS.front.sort((p, q) => p.x - q.x);
  // short tufts growing where stone and wood meet the soil, rooted below every prop's bottom edge
  for (const [a, b] of PROP_FEET) for (let si = 0, x0 = a - 4; x0 < b + 4; si++, x0 += 12) {
    for (const [dx, h, lean, c, dy] of BASE_SW) { const x = x0 + (si % 2 ? 12 - dx : dx); if (x >= b + 4 || isWater(x)) continue; const edge = Math.min(x - a, b - x) < 10; GRASS.base.push({ x, h: h * (edge ? 1.35 : 0.85) * SW_VAR[si % 9][0], lean: lean + SW_VAR[si % 9][1], c, ph: x * 0.71 % TAU, dy, b: 0 }); }
  }
  GRASS.base.sort((p, q) => p.x - q.x);
}
const GRASS_COLS = ['#5d7a30', '#7f9640', '#a3a94f', '#45632a'];
function drawGrass(ctx, list, front) {
  const x0 = View.cx - View.hw - 30, x1 = View.cx + View.hw + 30, t = W.t;
  const paths = [new Path2D(), new Path2D(), new Path2D(), new Path2D()];
  // binary search start
  let lo = 0, hi = list.length - 1; while (lo < hi) { const m = (lo + hi) >> 1; if (list[m].x < x0) lo = m + 1; else hi = m; }
  for (let i = lo; i < list.length; i++) {
    const b = list[i]; if (b.x > x1) break; if (STORY.on && i % 3) continue; // the storybook keeps only a few, simple blades
    const root = b.dy !== undefined ? b.dy : 3.5, by = groundAt(b.x) + root, bh = b.h + root; // blades are rooted below the surface line
    let push = 0;
    for (const p of pushers) { const dx = b.x - p.x, dy = by - b.h * 0.5 - p.y; if (Math.abs(dx) < p.r && Math.abs(dy) < p.r + b.h) push += sign(dx) * p.s * (1 - Math.abs(dx) / p.r); }
    b.b = damp(b.b, clamp(push, -1.2, 1.2), 10, W.fdt || 0.016);
    const w = windAt(b.x, t);
    const a = b.lean + w * (0.35 + 0.25 * Math.sin(t * 2.1 + b.ph + b.x * 0.02)) + b.b;
    const tx = b.x + Math.sin(a) * bh, ty = by - Math.cos(a) * bh;
    const p = paths[b.c]; p.moveTo(b.x - 1, by + 1); p.quadraticCurveTo(b.x + Math.sin(a * 0.5) * bh * 0.5, by - bh * 0.55, tx, ty); p.quadraticCurveTo(b.x + Math.sin(a * 0.5) * bh * 0.5 + 0.6, by - bh * 0.5, b.x + 1.1, by + 1);
  }
  for (let k = 0; k < 4; k++) { const c = STORY.on ? SB_GRASS[k] : GRASS_COLS[k]; ctx.fillStyle = front ? shade(c, -0.2) : c; ctx.fill(paths[k]); }
}
// reeds along both banks: [x, height, lean, has a cattail, stem width]
const REED_LIST = [[1686, 96, -0.08, 1, 2.2], [1690, 72, 0.05, 0, 1.8], [1695, 118, -0.02, 1, 2.4], [1699, 84, 0.09, 0, 1.7], [1703, 64, -0.12, 0, 2], [1707, 104, 0.04, 1, 2.3],
  [1712, 90, -0.06, 0, 1.9], [1717, 126, 0.07, 1, 2.5], [1722, 70, -0.1, 0, 1.7], [1727, 98, 0.02, 0, 2.1], [1733, 80, 0.1, 1, 2], [1739, 110, -0.04, 0, 2.3], [1745, 66, 0.08, 0, 1.8],
  [1752, 88, -0.07, 0, 2], [1760, 74, 0.05, 1, 1.9], [1768, 94, -0.03, 0, 2.2], [1776, 62, 0.09, 0, 1.7],
  [2318, 82, 0.06, 0, 1.9], [2324, 108, -0.05, 1, 2.3], [2329, 70, 0.1, 0, 1.8], [2334, 120, -0.02, 1, 2.5], [2339, 90, 0.07, 0, 2], [2343, 64, -0.1, 0, 1.7], [2347, 100, 0.03, 1, 2.2],
  [2351, 76, -0.06, 0, 1.9], [2355, 114, 0.05, 0, 2.4], [2359, 86, -0.08, 1, 2], [2362, 68, 0.04, 0, 1.8]];
function initReeds() { REED_LIST.forEach(([x, h, lean, cat, w], i) => REEDS.push({ x, h, lean, ph: i * 1.7 % TAU, cat: !!cat, w })); }
function reedGeom(r) {
  const by = Math.min(groundAt(r.x), W.waterY + 6) + 2; const a = r.lean + windAt(r.x) * 0.22 * (0.7 + 0.3 * Math.sin(W.t * 1.7 + r.ph)) + r.b * 0.5;
  return [by, a, r.x + Math.sin(a) * r.h, by - Math.cos(a) * r.h];
}
function drawReeds(ctx, mirror) {
  for (const r of REEDS) {
    if (!onScreen(r.x, W.waterY, 200)) continue;
    let push = 0; for (const p of pushers) { const dx = r.x - p.x; if (Math.abs(dx) < p.r * 1.2 && p.y > W.waterY - r.h) push += sign(dx) * p.s * 0.6 * (1 - Math.abs(dx) / (p.r * 1.2)); } r.b = damp(r.b || 0, push, 6, W.fdt || 0.016);
    const [by, a, tx, ty] = reedGeom(r);
    const Y = y => mirror ? 2 * W.waterY - y : y;
    const sb = STORY.on; ctx.strokeStyle = mirror ? (sb ? 'rgba(70,130,110,0.3)' : 'rgba(60,80,40,0.35)') : sb ? '#5fa58a' : '#5e7333'; ctx.lineWidth = r.w;
    ctx.beginPath(); ctx.moveTo(r.x, Y(by)); ctx.quadraticCurveTo(r.x + Math.sin(a * 0.5) * r.h * 0.5, Y(by - r.h * 0.5), tx, Y(ty)); ctx.stroke();
    if (!mirror) { ctx.strokeStyle = sb ? '#9fd2a8' : '#87994a'; ctx.lineWidth = 0.8; ctx.beginPath(); ctx.moveTo(r.x + 0.5, by - 4); ctx.quadraticCurveTo(r.x + Math.sin(a * 0.5) * r.h * 0.5 + 0.5, by - r.h * 0.5, tx, ty); ctx.stroke(); }
    if (r.cat) { const cx = lerp(r.x, tx, 0.82), cy = lerp(by, ty, 0.82); ctx.save(); ctx.translate(cx, Y(cy)); ctx.rotate(mirror ? -a : a); ctx.fillStyle = mirror ? 'rgba(80,50,30,0.35)' : sb ? '#c07a6c' : '#5a3a22'; ctx.beginPath(); ctx.ellipse(0, 0, 3, 10, 0, 0, TAU); ctx.fill(); ctx.restore(); }
    // a leaf blade
    if (!mirror) { ctx.fillStyle = sb ? '#4e9a86' : '#4d6a2c'; ctx.beginPath(); ctx.moveTo(r.x - 1, by); ctx.quadraticCurveTo(r.x + Math.sin(a + 0.4) * r.h * 0.3 - 3, by - r.h * 0.35, r.x + Math.sin(a + 0.5) * r.h * 0.6, by - r.h * 0.55); ctx.quadraticCurveTo(r.x + Math.sin(a + 0.4) * r.h * 0.3, by - r.h * 0.3, r.x + 2, by); ctx.fill(); }
  }
}
// wildflowers: [x, stem height, kind 0 daisy / 1 buttercup / 2 violet, lean]
const FLOWER_LIST = [[1056, 18, 0, 0.05], [1068, 26, 1, -0.1], [1081, 15, 2, 0.08], [1097, 30, 0, -0.04], [1110, 22, 1, 0.12], [1128, 17, 0, -0.08], [1146, 28, 2, 0.02], [1163, 20, 0, 0.1],
  [1189, 24, 1, -0.12], [1214, 16, 0, 0.06], [1238, 31, 0, -0.02], [1262, 19, 2, 0.09], [1287, 25, 1, -0.07], [1311, 14, 0, 0.04], [1336, 27, 0, -0.1], [1358, 21, 1, 0.11], [1377, 33, 0, -0.05],
  [1394, 18, 2, 0.07], [1552, 24, 0, -0.06], [1561, 17, 1, 0.1], [1621, 22, 0, 0.03], [1628, 29, 2, -0.09],
  [2526, 20, 0, 0.06], [2568, 27, 1, -0.08], [2584, 16, 0, 0.1], [2603, 31, 0, -0.03], [2621, 19, 2, 0.07], [2642, 24, 1, -0.11], [2660, 15, 0, 0.05], [2681, 28, 0, -0.06], [2699, 21, 1, 0.09],
  [2718, 34, 0, -0.02], [2734, 18, 2, 0.08], [2748, 25, 0, -0.1], [3156, 23, 0, 0.04], [3168, 30, 1, -0.07], [3180, 18, 0, 0.1], [3232, 26, 2, -0.05], [3247, 20, 0, 0.08], [3261, 32, 1, -0.03],
  [3276, 17, 0, 0.06], [3286, 24, 0, -0.09]];
function initFlowers() {
  FLOWER_LIST.forEach(([x, h, k, lean], i) => FLOWERS.push({ x, h, kind: ['daisy', 'butter', 'violet'][k], ph: i * 2.3 % TAU, b: 0, lean }));
  FLOWERS.sort((a, b) => a.x - b.x);
}
function drawFlowers(ctx) {
  for (const f of FLOWERS) {
    if (!onScreen(f.x, groundAt(f.x), 40)) continue;
    let push = 0; for (const p of pushers) { const dx = f.x - p.x; if (Math.abs(dx) < p.r) push += sign(dx) * p.s * (1 - Math.abs(dx) / p.r); } f.b = damp(f.b, clamp(push, -1, 1), 8, W.fdt || 0.016);
    const by = groundAt(f.x) + 2, a = f.lean + windAt(f.x) * 0.3 * (0.7 + 0.3 * Math.sin(W.t * 2 + f.ph)) + f.b + (f.load || 0); // load: a small bird clinging to it
    const tx = f.x + Math.sin(a) * f.h, ty = by - Math.cos(a) * f.h;
    const sb = STORY.on; ctx.strokeStyle = sb ? '#5fa58a' : '#5b7a30'; ctx.lineWidth = sb ? 1.3 : 1; ctx.beginPath(); ctx.moveTo(f.x, by); ctx.quadraticCurveTo(f.x + Math.sin(a * 0.4) * f.h * 0.5, by - f.h * 0.5, tx, ty); ctx.stroke();
    if (f.kind === 'daisy') { ctx.fillStyle = sb ? '#fff3ea' : '#f4f1e6'; for (let k = 0; k < 8; k++) { const aa = k / 8 * TAU + f.ph; ctx.beginPath(); ctx.ellipse(tx + Math.cos(aa) * 3, ty + Math.sin(aa) * 1.6, 2.4, 1, aa, 0, TAU); ctx.fill(); } ctx.fillStyle = sb ? '#f2b84b' : '#e8c23a'; ctx.beginPath(); ctx.arc(tx, ty, 1.6, 0, TAU); ctx.fill(); }
    else if (f.kind === 'butter') { ctx.fillStyle = sb ? '#f6a7b8' : '#f2cf2e'; ctx.beginPath(); ctx.ellipse(tx, ty, 3.4, 2.2, a, 0, TAU); ctx.fill(); ctx.fillStyle = 'rgba(255,255,220,0.7)'; ctx.beginPath(); ctx.arc(tx - 1, ty - 0.8, 0.9, 0, TAU); ctx.fill(); }
    else { ctx.fillStyle = sb ? '#c4a3e6' : '#8a6cc4'; for (let k = 0; k < 5; k++) { const aa = k / 5 * TAU; ctx.beginPath(); ctx.arc(tx + Math.cos(aa) * 1.8, ty + Math.sin(aa) * 1.4, 1.6, 0, TAU); ctx.fill(); } ctx.fillStyle = '#f0e070'; ctx.beginPath(); ctx.arc(tx, ty, 0.8, 0, TAU); ctx.fill(); }
  }
}
const FSPR = [];
// front foliage sprays that sway: [x, y, rx, ry, template]
const SPRAY_T = [
  [[0, 0.1, 0.62, 2], [-0.55, 0.22, 0.45, 1], [0.55, 0.12, 0.48, 3], [-0.2, -0.36, 0.42, 3], [0.3, -0.34, 0.4, 3]],
  [[-0.3, 0.1, 0.55, 1], [0.32, 0.05, 0.58, 2], [0, -0.38, 0.45, 3], [0.7, 0.25, 0.34, 2], [-0.72, 0.28, 0.3, 1]],
  [[0, 0, 0.66, 2], [-0.6, 0.15, 0.4, 1], [0.6, 0.2, 0.38, 2], [0.18, -0.42, 0.36, 3]]];
// front sprays of leaves that sway; each is cut at the resolution it is shown at (re-cut, one a frame, when the zoom
// outgrows it), so it is never stretched soft
function cutSpray(f, res) {
  const { x, y, rx, ry, t, w, h } = f, c = makeCanvas(Math.ceil(w * res), Math.ceil(h * res)), g = c.getContext('2d');
  const drawM = (gg, m) => { gg.setTransform(res, 0, 0, res, m * res, m * res); leafMass(STORY.on ? storyCtx(gg) : gg, massFromTemplate(SPRAY_T[t], w / 2, h / 2, rx, ry), CANOPY_C, { n: 9, leaf: 8, sq: 0.8 }); };
  drawM(g, 0); if (STORY.on) storyCut(c, res, drawM, x, y, CUT_LEAF);
  if (f.c) f.c.width = f.c.height = 0; f.c = c; f.res = res;
}
function initFoliageSprites() {
  const list = [[400, 655, 50, 32, 0], [990, 672, 55, 34, 1], [330, 520, 46, 32, 2], [1040, 528, 50, 32, 0], [520, 430, 60, 36, 1], [830, 405, 60, 36, 2], [700, 250, 70, 40, 0],
    [270, 690, 40, 26, 1], [1100, 690, 40, 26, 2], [600, 610, 36, 24, 0], [760, 600, 36, 24, 1]];
  list.forEach(([x, y, rx, ry, t], i) => { rx *= 1.15; ry *= 0.8; const f = { x, y, rx, ry, t, w: rx * 2 + 30, h: ry * 2 + 30, ph: i * 1.9 % TAU, b: 0 }; cutSpray(f, 2); FSPR.push(f); });
}
function drawFoliageSprites(ctx, pass = 'front') {
  let cuts = 1; const need = quantRes(View.z * View.dpr, 10);
  for (const f of FSPR) {
    if (!onScreen(f.x, f.y, f.w)) continue;
    if (pass === 'back') { f.near = false; for (const c of [...FLOCK.map(f => [f.b.cx, f.b.cy]), SQ && SQ.visible && [SQ.x, SQ.y - 12], FAM.nest && FAM.nest.sticks > 0 && [NEST.x, NEST.y - 8]]) if (c && dist(c[0], c[1], f.x, f.y) < f.w * 0.55 + 18) f.near = true; if (!f.near) continue; }
    else if (STORY.on && f.near) continue;
    if (Math.abs(f.res / need - 1) > 0.05 && cuts-- > 0) cutSpray(f, need);
    let push = 0; for (const p of pushers) { const d = dist(p.x, p.y, f.x, f.y); if (d < f.w * 0.6) push += (p.x < f.x ? 1 : -1) * p.s * 0.08; } f.b = damp(f.b, push, 3, W.fdt || 0.016);
    const a = (windAt(f.x) * 0.05) * Math.sin(W.t * 1.3 + f.ph) + W.gust * 0.03 + f.b;
    let al = 1; if (!STORY.on) for (const c of [...FLOCK.map(f => [f.b.cx, f.b.cy]), SQ && SQ.visible && [SQ.x, SQ.y - 12], FAM.nest && FAM.nest.sticks > 0 && [NEST.x, NEST.y - 8]]) if (c) { const d = dist(c[0], c[1], f.x, f.y); if (d < f.w * 0.55 + 18) al = Math.min(al, 0.35 + 0.65 * smoothstep(f.w * 0.3, f.w * 0.55 + 18, d)); }
    ctx.save(); ctx.globalAlpha = al; ctx.translate(f.x, f.y - f.h * 0.1); ctx.rotate(a); ctx.drawImage(f.c, -f.w / 2, -f.h / 2 + f.h * 0.1, f.w, f.h); ctx.restore();
  }
}
// ---------- water ----------
const Water = {
  dx: 5, n: 0, h: null, v: null, ripples: [], pads: [],
  init() {
    this.n = Math.ceil((W.wx1 - W.wx0) / this.dx) + 1; this.h = new Float32Array(this.n); this.v = new Float32Array(this.n);
    for (const [x, r, a, flower] of [[1800, 12, 0.4, 0], [1862, 10, 2.1, 1], [1990, 14, 4, 0], [2060, 9, 1.2, 0], [2150, 13, 5.2, 1], [2230, 11, 3.1, 0], [2268, 10, 0.9, 0]]) this.pads.push({ x, r, a, flower: !!flower, vx: 0 });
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
    if (STORY.on) { gr.addColorStop(0, '#a3e2d8'); gr.addColorStop(0.15, '#6fcdc8'); gr.addColorStop(0.5, '#4cb2b8'); gr.addColorStop(1, '#3a92a8'); } // turquoise card
    else { gr.addColorStop(0, rgbStr(mixRgb(refl, [40, 90, 90], 0.35), 0.92)); gr.addColorStop(0.12, rgbStr(mixRgb(refl, [30, 70, 75], 0.65), 0.85)); gr.addColorStop(0.5, 'rgba(22,52,52,0.85)'); gr.addColorStop(1, 'rgba(14,32,30,0.9)'); }
    ctx.fillStyle = gr; ctx.fill();
  },
  // the scene above the water, mirrored into the pond. The pond is drawn as a side-on cutaway, so the mirrored view is
  // squeezed vertically (as on water seen at a low angle) to bring the trees, hills and sky into it. It wobbles with the
  // ripples and fades with depth.
  reflC: null,
  drawReflection(ctx) {
    const v = View, cv = ctx.canvas, dpr = v.dpr, z = v.z;
    const syW = Math.round(((W.waterY - v.cy) * z + v.sh / 2) * dpr);
    const sx0 = Math.max(0, Math.floor(((W.wx0 - v.cx) * z + v.sw / 2) * dpr)), sx1 = Math.min(cv.width, Math.ceil(((W.wx1 - v.cx) * z + v.sw / 2) * dpr));
    if (sx1 - sx0 < 4 || syW <= 4 || syW >= cv.height) return;
    const D = Math.ceil(96 * z * dpr), S = Math.min(Math.ceil(D * 2.8), syW), w = sx1 - sx0;
    if (!this.reflC || this.reflC.width < w || this.reflC.height < D) this.reflC = makeCanvas(Math.max(w, this.reflC ? this.reflC.width : 0), Math.max(D, this.reflC ? this.reflC.height : 0));
    const rg = this.reflC.getContext('2d'); rg.setTransform(1, 0, 0, 1, 0, 0); rg.clearRect(0, 0, w, D); rg.drawImage(cv, sx0, syW - S, w, S, 0, 0, w, D);
    ctx.save(); worldXform(ctx, 1); this.path(ctx); ctx.clip(); ctx.setTransform(1, 0, 0, 1, 0, 0);
    const h = Math.max(3, Math.round(dpr * 2.5)), t = W.t, calm = 1 - W.rain * 0.6, sc = z * dpr;
    for (let j = 0; j < D; j += h) {
      const k = j / D, a = (STORY.on ? 0.3 : 0.6) * Math.pow(1 - k, 1.1) * calm; if (a < 0.01) break;
      const jw = j / sc, wx = (Math.sin(jw * 0.45 + t * 2.1) * (0.5 + W.wind * 1.5) + Math.sin(jw * 1.3 - t * 3.4) * 0.35 + W.rain * Math.sin(jw * 2.7 + t * 9) * 1.2) * sc * (0.5 + k * 1.2);
      ctx.globalAlpha = a; ctx.drawImage(this.reflC, 0, D - j - h, w, h, sx0 + wx, syW + j, w, h);
    }
    ctx.globalAlpha = 1; ctx.restore(); worldXform(ctx, 1);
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
      const y = this.surfY(p.x); ctx.fillStyle = STORY.on ? '#5fae8a' : '#3f6a2e'; ctx.beginPath(); ctx.ellipse(p.x, y, p.r, p.r * 0.22, 0, 0.25, TAU); ctx.lineTo(p.x, y); ctx.fill();
      ctx.fillStyle = 'rgba(160,200,100,0.35)'; ctx.beginPath(); ctx.ellipse(p.x - 2, y - 0.6, p.r * 0.6, p.r * 0.1, 0, 0, TAU); ctx.fill();
      if (p.flower) { ctx.fillStyle = STORY.on ? '#f8c6d2' : '#f2e6ee'; for (let k = 0; k < 6; k++) { ctx.beginPath(); ctx.ellipse(p.x + 2 + (k - 2.5) * 1.6, y - 3, 1.6, 4, (k - 2.5) * 0.35, 0, TAU); ctx.fill(); } ctx.fillStyle = '#e9c84a'; ctx.beginPath(); ctx.arc(p.x + 2, y - 3, 1.5, 0, TAU); ctx.fill(); }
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
  const n = Math.floor((STORY.on ? 110 : 160) * W.rain); while (this.drops.length < n) this.drops.push([rnd(v.sw), rnd(v.sh), rnd(0.7, 1.3)]);
  const wx = W.wind * 120, dt = W.fdt || 0.016;
  for (let i = 0; i < n; i++) { const d = this.drops[i]; d[1] += (STORY.on ? 620 : 900) * d[2] * dt; d[0] += wx * dt; if (d[1] > v.sh + 20) { d[1] -= v.sh + 40; d[0] = rnd(v.sw); } if (d[0] > v.sw + 20) d[0] -= v.sw + 40; else if (d[0] < -20) d[0] += v.sw + 40; }
  if (!STORY.on) { ctx.strokeStyle = `rgba(210,225,240,${0.28 * W.rain})`; ctx.lineWidth = 1; ctx.beginPath(); for (let i = 0; i < n; i++) { const d = this.drops[i]; ctx.moveTo(d[0], d[1]); ctx.lineTo(d[0] - wx * 0.025, d[1] - 16 * d[2]); } ctx.stroke(); return; }
  // paper rain: little cut slivers of pale blue card, each with its own crisp shadow, slanting with the wind
  const a = Math.min(1, W.rain * 1.6), P = new Path2D(), sl = -wx * 0.02;
  for (let i = 0; i < n; i++) { const d = this.drops[i], L = 9 * d[2], x = d[0], y = d[1]; P.moveTo(x, y); P.lineTo(x + sl * L / 16, y - L); }
  ctx.lineCap = 'round'; ctx.globalAlpha = a;
  ctx.save(); ctx.translate(1, 1.6); ctx.strokeStyle = 'rgba(70,70,120,0.35)'; ctx.lineWidth = 2.6; ctx.stroke(P); ctx.restore();
  ctx.strokeStyle = '#eaf2ff'; ctx.lineWidth = 2.2; ctx.stroke(P); ctx.globalAlpha = 1; ctx.lineCap = 'butt';
} };

// ---------- light shafts & grade ----------
// sunbeams through gaps in the walnut tree's canopy: they start among the leaves,
// slant away from the sun, widen and fade toward the ground, and shimmer as the leaves move
const GAPS = [[480, 520, 22], [575, 445, 16], [700, 470, 26], [820, 430, 18], [925, 515, 22], [1005, 615, 14], [375, 612, 14], [770, 560, 12]];
function drawShafts(ctx) {
  if (STORY.on) return;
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
    for (const [m, f] of [[1.5, 0.18], [1.15, 0.24], [0.8, 0.28], [0.45, 0.3]]) {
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
  let g = STORY.on ? mixRgb(s.grade, [255, 255, 255], 0.3) : s.grade; if (W.rain > 0.01) g = mixRgb(g, mixRgb(g, [178, 186, 198], 0.8), W.rain);
  if (g[0] + g[1] + g[2] < 757) { ctx.globalCompositeOperation = 'multiply'; ctx.fillStyle = rgbStr(g); ctx.fillRect(0, 0, v.sw, v.sh); }
  if (W.night > 0.05) { ctx.globalCompositeOperation = 'saturation'; ctx.globalAlpha = W.night * (STORY.on ? 0.25 : 0.6); ctx.fillStyle = '#808080'; ctx.fillRect(0, 0, v.sw, v.sh); ctx.globalAlpha = 1; } // colour fades from the world at night
  ctx.globalCompositeOperation = 'source-over';
  // low warm glow from the sun side at golden hours
  if (STORY.on) return; // (no glow, vignette or grain on paper)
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
  if (STORY.on) return;
  const k = clamp(smoothstep(0.22, 0.28, W.dayT) * smoothstep(0.42, 0.3, W.dayT) * 0.9 + W.rain * 0.4 + W.night * 0.25);
  if (k < 0.02) return; worldXform(ctx, 1);
  for (let i = 0; i < 3; i++) {
    const y = 1040 + i * 30, a = k * (0.11 - i * 0.025);
    const gr = ctx.createLinearGradient(0, y - 60, 0, y + 50); gr.addColorStop(0, 'rgba(225,232,236,0)'); gr.addColorStop(0.5, `rgba(225,232,236,${a})`); gr.addColorStop(1, 'rgba(225,232,236,0)');
    ctx.fillStyle = gr; const off = Math.sin(W.t * 0.05 + i) * 80; ctx.fillRect(View.cx - View.hw - 100 + off, y - 60, View.hw * 2 + 200, 110);
  }
}
