// ---------- view & cached tile layers ----------
// Zooming works like the camera moving closer, not like a zoom lens. At the widest view (View.zmin) every layer sits as
// authored; zooming in, a layer grows less the farther away it is (p: 1 for the main plane, toward 0 at the horizon), so
// the meadow swells while the far hills hardly grow and the horizon stays near eye level. A camera that moves from
// distance D1 to D1 - d sees a layer at distance D1 / p magnified by 1 / (1 - p d / D1); the main plane's zoom fixes d.
function layerZoom(p) { const z = View.z, z0 = Math.min(z, View.zmin || z); if (p >= 1) return z; return z0 / (1 - p * (1 - z0 / z)); } // the dolly zoom: far layers grow less than near ones as you move in, every layer smoothly (no steps)
const View = { cx: 1120, cy: 860, z: 1, sw: 800, sh: 600, dpr: 1, hw: 400, hh: 300, frame: 0 };
const RES_STEPS = [0.25, 0.35, 0.5, 0.71, 1, 1.25, 1.5, 1.75, 2, 2.4, 2.9, 3.5, 4.2, 5, 6, 7.2, 8.6, 10];
function quantRes(r, max = 2) { r = Math.min(r, max); for (const s of RES_STEPS) if (s >= r * 0.94) return s; return RES_STEPS[RES_STEPS.length - 1]; }
let tileBudget = 0, tilePending = false;
// phones get a smaller share of canvas memory for cached tiles (iOS caps the total)
const TILE_MEM = (window.matchMedia && matchMedia('(pointer: coarse)').matches) ? 0.55 : 1;
// Tiles are rendered at exactly the scale they are shown at and copied to the screen pixel for pixel: no resampling,
// so nothing goes soft, and a plain copy is the cheapest draw there is. While a zoom is in progress (and for a moment
// after) a tile already cut at another scale stands in, scaled; once the zoom settles, the exact ones are cut, one a frame.
const ZOOM = { z: 0, t: 0 }; // when the zoom last changed
const tileRes = (r, max) => Math.min(max, Math.round(r * 1000) / 1000);
class TileLayer {
  constructor(o) {
    this.p = o.p; this.py = o.py === undefined ? o.p : o.py; this.drawFn = o.draw; this.resMul = o.resMul || 1; this.maxRes = o.maxRes || 2; this.T = o.T || 400;
    this.yoff = -W.cy0 * (1 - this.py); this.b = o.bounds; this.cache = new Map(); this.n = 0; this.px = 0; this.maxTiles = o.maxTiles || 28; this.maxPx = o.maxPx || 12e6; this.boxes = o.boxes || null;
  }
  empty(tx, ty) {
    if (!this.boxes) return false; const T = this.T, x0 = tx * T, y0 = ty * T - this.yoff, x1 = x0 + T, y1 = y0 + T;
    for (const b of this.boxes) if (b[0] < x1 && b[2] > x0 && b[1] < y1 && b[3] > y0) return false; return true;
  }
  render(tx, ty, res) {
    const T = this.T, px = Math.round(T * res), k = res;
    if (!STORY.on) { const c = makeCanvas(px + 1, px + 1); this.drawInto(c.getContext('2d'), tx, ty, k, 0); c.mp = 0; c.px = px + 1; return c; }
    // the storybook: the tile is a piece of printed card (fibres, a pale cut edge, a shadow on what's behind). It is drawn
    // once, with a margin all round so its edges are right at the tile's border, then given its edge and shadow, and the
    // middle is kept (a pixel over, so neighbouring tiles always meet).
    const cut = this.cut || CUT, mp = Math.ceil(cut.margin * k), m = mp / k, big = makeCanvas(px + 2 * mp + 1, px + 2 * mp + 1);
    this.drawInto(big.getContext('2d'), tx, ty, k, m); storyCut(big, k, null, tx * T - m, ty * T - this.yoff - m, cut);
    big.mp = mp; big.px = px + 1; return big; // kept whole; only its middle is ever drawn
  }
  drawInto(g, tx, ty, k, m) { // the tile's content, with a margin of m world units all round (for the cut-out's edges)
    const T = this.T; g.setTransform(k, 0, 0, k, m * k, m * k); g.translate(-tx * T, -ty * T + this.yoff);
    const rect = { x0: tx * T - 2 - m, x1: (tx + 1) * T + 2 + m, y0: ty * T - this.yoff - 2 - m, y1: (ty + 1) * T - this.yoff + 2 + m };
    g.beginPath(); g.rect(rect.x0 + 2, rect.y0 + 2, T + 2 * m, T + 2 * m); g.clip();
    const fn = STORY.on && this.storyFn ? this.storyFn : this.drawFn; // the storybook has its own art for some layers
    fn.call(this, STORY.on ? storyCtx(g) : g, rect); // printed
  }
  // the cached cuts of tile (tx, ty), and the one closest in scale to res
  get(tx, ty) { return this.cache.get(tx + ',' + ty); }
  add(tx, ty, res) { const c = this.render(tx, ty, res), e = { c, r: res, last: View.frame }, key = tx + ',' + ty; let L = this.cache.get(key); if (!L) this.cache.set(key, L = []);
    const drop = f => { this.px -= f.c.width * f.c.height; this.n--; f.c.width = f.c.height = 0; L.splice(L.indexOf(f), 1); };
    const old = L.find(f => f.r === res); if (old) drop(old);
    while (L.length >= 2) drop(L.reduce((a, f) => Math.abs(f.r - res) > Math.abs(a.r - res) ? f : a)); // (at most two cuts of a tile are kept: the one wanted and the nearest other)
    L.push(e); this.n++; this.px += c.width * c.height; this.evict(); return e; }
  draw(ctx, scale = 1) {
    const v = View, p = this.p, T = this.T, z = layerZoom(p), d = v.dpr * scale, hw = v.sw / 2 / z, hh = v.sh / 2 / z;
    const res = tileRes(z * d * this.resMul, this.maxRes), settling = performance.now() - ZOOM.t < 220;
    const lcx = v.cx * p, lcy = v.cy * this.py; // layer-space centre
    const lx0 = lcx - hw, lx1 = lcx + hw, ly0 = lcy - hh, ly1 = lcy + hh;
    const b = this.b; const bx0 = b[0], bx1 = b[2], by0 = b[1] + this.yoff, by1 = b[3] + this.yoff;
    const tx0 = Math.floor(Math.max(lx0, bx0) / T), tx1 = Math.floor(Math.min(lx1, bx1 - 0.01) / T);
    const ty0 = Math.floor(Math.max(ly0, by0) / T), ty1 = Math.floor(Math.min(ly1, by1 - 0.01) / T);
    ctx.setTransform(1, 0, 0, 1, -(this.offX || 0), -(this.offY || 0)); // offset: drawing into a buffer that starts there
    const ox = v.sw / 2 - lcx * z, oy = v.sh / 2 - lcy * z, exactScale = Math.abs(res - z * d) < 0.002;
    for (let ty = ty0; ty <= ty1; ty++) for (let tx = tx0; tx <= tx1; tx++) {
      if (this.empty(tx, ty)) continue;
      const L = this.get(tx, ty); let e = L && L.find(f => f.r === res);
      if (!e) {
        let fb = null; if (L) for (const f of L) if (!fb || Math.abs(f.r - res) < Math.abs(fb.r - res)) fb = f;
        if (fb && (settling || (tileBudget <= 0 && performance.now() - View.t0 > 5))) { e = fb; tilePending = true; } else { tileBudget--; e = this.add(tx, ty, res); } /* a stand-in (resampled) only while a zoom settles or the frame has no time left: a sharp cut as soon as there is */
      }
      e.last = v.frame;
      const X0 = Math.round((ox + tx * T * z) * d), Y0 = Math.round((oy + ty * T * z) * d), X1 = Math.round((ox + (tx + 1) * T * z) * d), Y1 = Math.round((oy + (ty + 1) * T * z) * d);
      const c = e.c, mp = c.mp, n = c.px;
      /* each tile fills exactly the pixels up to where the next begins: overlapping by a pixel drew a part-transparent
         pixel (a shadow, a cut edge) twice there, a dark hairline down every tile seam */
      if (e.r === res && exactScale) { const w = Math.min(n, X1 - X0), h = Math.min(n, Y1 - Y0); ctx.drawImage(c, mp, mp, w, h, X0, Y0, w, h); } // a plain copy
      else { const k = T * e.r; ctx.drawImage(c, mp, mp, k, k, X0, Y0, X1 - X0, Y1 - Y0); }
    }
  }
  prefetch(margin) { // warm one nearby tile per call (not while a zoom is settling)
    if (tileBudget <= 0 || performance.now() - ZOOM.t < 400) return; const v = View, T = this.T, z = layerZoom(this.p), res = tileRes(z * v.dpr * this.resMul, this.maxRes), hw = v.sw / 2 / z, hh = v.sh / 2 / z;
    margin /= Math.max(1, z); // zoomed in, the same screen margin is less world
    const tp = Math.round(T * res) ** 2;
    if (this.px + tp > this.maxPx * TILE_MEM * 0.8 || this.n >= this.maxTiles - 2) return; // never prefetch into eviction
    const lcx = v.cx * this.p, lcy = v.cy * this.py; const b = this.b;
    const tx0 = Math.floor(Math.max(lcx - hw - margin, b[0]) / T), tx1 = Math.floor(Math.min(lcx + hw + margin, b[2] - 0.01) / T);
    const ty0 = Math.floor(Math.max(lcy - hh - margin, b[1] + this.yoff) / T), ty1 = Math.floor(Math.min(lcy + hh + margin, b[3] + this.yoff - 0.01) / T);
    for (let ty = ty0; ty <= ty1; ty++) for (let tx = tx0; tx <= tx1; tx++) {
      if (this.empty(tx, ty)) continue; const L = this.get(tx, ty); if (L && L.some(f => f.r === res)) continue;
      tileBudget--; this.add(tx, ty, res); return;
    }
  }
  evict() { // LRU, bounded by tile count and by total pixels (memory on phones); a tile in use this frame is never dropped
    const maxPx = this.maxPx * TILE_MEM; if (this.n <= this.maxTiles && this.px <= maxPx) return;
    const all = []; for (const [k, L] of this.cache) for (const e of L) all.push([k, e]); all.sort((a, b) => a[1].last - b[1].last);
    for (const [k, e] of all) { if (this.n <= this.maxTiles && this.px <= maxPx) break; if (e.last === View.frame) break;
      const L = this.cache.get(k), i = L.indexOf(e); L.splice(i, 1); if (!L.length) this.cache.delete(k); this.n--; this.px -= e.c.width * e.c.height; e.c.width = e.c.height = 0; } // zero the size so the memory goes back at once
  }
  flush() { for (const L of this.cache.values()) for (const e of L) e.c.width = e.c.height = 0; this.cache.clear(); this.n = 0; this.px = 0; }
}
// sets ctx transform for drawing world-space (p = parallax factor)
function worldXform(ctx, p = 1) {
  const v = View, z = layerZoom(p), d = v.dpr;
  const yoff = -W.cy0 * (1 - p);
  ctx.setTransform(z * d, 0, 0, z * d, (v.sw / 2 - v.cx * p * z) * d, (v.sh / 2 - (v.cy * p - yoff) * z) * d);
}
const toScreen = (x, y) => [(x - View.cx) * View.z + View.sw / 2, (y - View.cy) * View.z + View.sh / 2];
const toWorld = (sx, sy) => [(sx - View.sw / 2) / View.z + View.cx, (sy - View.sh / 2) / View.z + View.cy];
function onScreen(x, y, m = 80) { const sx = (x - View.cx) * View.z + View.sw / 2, sy = (y - View.cy) * View.z + View.sh / 2; return sx > -m && sx < View.sw + m && sy > -m && sy < View.sh + m; } /* (asked for every object several times a frame: no array made each time) */
