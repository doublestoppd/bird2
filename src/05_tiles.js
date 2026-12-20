// ---------- view & cached tile layers ----------
// Zooming works like the camera moving closer, not like a zoom lens. At the widest view (View.zmin) every layer sits as
// authored; zooming in, a layer grows less the farther away it is (p: 1 for the main plane, toward 0 at the horizon), so
// the meadow swells while the far hills hardly grow and the horizon stays near eye level. A camera that moves from
// distance D1 to D1 - d sees a layer at distance D1 / p magnified by 1 / (1 - p d / D1); the main plane's zoom fixes d.
function layerZoom(p) { const z = View.z, z0 = Math.min(z, View.zmin || z); return p >= 1 ? z : z0 / (1 - p * (1 - z0 / z)); }
const View = { cx: 1120, cy: 860, z: 1, sw: 800, sh: 600, dpr: 1, hw: 400, hh: 300, frame: 0 };
const RES_STEPS = [0.25, 0.35, 0.5, 0.71, 1, 1.25, 1.5, 1.75, 2, 2.4, 2.9, 3.5, 4.2];
function quantRes(r, max = 2) { r = Math.min(r, max); for (const s of RES_STEPS) if (s >= r * 0.94) return s; return RES_STEPS[RES_STEPS.length - 1]; }
let tileBudget = 0, tilePending = false;
// phones get a smaller share of canvas memory for cached tiles (iOS caps the total)
const TILE_MEM = (window.matchMedia && matchMedia('(pointer: coarse)').matches) ? 0.55 : 1;
class TileLayer {
  constructor(o) {
    this.p = o.p; this.py = o.py === undefined ? o.p : o.py; this.drawFn = o.draw; this.resMul = o.resMul || 1; this.maxRes = o.maxRes || 2; this.T = o.T || 400;
    this.yoff = -W.cy0 * (1 - this.py); this.b = o.bounds; this.cache = new Map(); this.maxTiles = o.maxTiles || 28; this.maxPx = o.maxPx || 12e6; this.boxes = o.boxes || null;
  }
  key(tx, ty, r) { return tx + ',' + ty + ',' + r; }
  empty(tx, ty) {
    if (!this.boxes) return false; const T = this.T, x0 = tx * T, y0 = ty * T - this.yoff, x1 = x0 + T, y1 = y0 + T;
    for (const b of this.boxes) if (b[0] < x1 && b[2] > x0 && b[1] < y1 && b[3] > y0) return false; return true;
  }
  render(tx, ty, res) {
    const T = this.T, px = Math.round(T * res), k = px / T, c = makeCanvas(px, px), g = c.getContext('2d');
    this.drawInto(g, tx, ty, k, 0);
    // the storybook look: the tile is a piece of printed card (fibres, a pale cut edge, a shadow on what's behind)
    if (STORY.on) storyCut(c, k, (sg, m) => this.drawInto(sg, tx, ty, k, m), tx * T, ty * T - this.yoff, this.cut);
    return c;
  }
  drawInto(g, tx, ty, k, m) { // the tile's content, with a margin of m world units all round (for the cut-out's edges)
    const T = this.T; g.setTransform(k, 0, 0, k, m * k, m * k); g.translate(-tx * T, -ty * T + this.yoff);
    const rect = { x0: tx * T - 2 - m, x1: (tx + 1) * T + 2 + m, y0: ty * T - this.yoff - 2 - m, y1: (ty + 1) * T - this.yoff + 2 + m };
    g.beginPath(); g.rect(rect.x0 + 2, rect.y0 + 2, T + 2 * m, T + 2 * m); g.clip();
    const fn = STORY.on && this.storyFn ? this.storyFn : this.drawFn; // the storybook has its own art for some layers
    fn.call(this, STORY.on ? storyCtx(g) : PAINT.on ? paintCtx(g) : g, rect); // printed, or with brushwork, by look
  }
  draw(ctx, scale = 1) {
    const v = View, p = this.p, T = this.T, z = layerZoom(p), d = v.dpr * scale, hw = v.sw / 2 / z, hh = v.sh / 2 / z;
    const res = quantRes(z * v.dpr * this.resMul, this.maxRes);
    const lcx = v.cx * p, lcy = v.cy * this.py; // layer-space centre
    const lx0 = lcx - hw, lx1 = lcx + hw, ly0 = lcy - hh, ly1 = lcy + hh;
    const b = this.b; const bx0 = b[0], bx1 = b[2], by0 = b[1] + this.yoff, by1 = b[3] + this.yoff;
    const tx0 = Math.floor(Math.max(lx0, bx0) / T), tx1 = Math.floor(Math.min(lx1, bx1 - 0.01) / T);
    const ty0 = Math.floor(Math.max(ly0, by0) / T), ty1 = Math.floor(Math.min(ly1, by1 - 0.01) / T);
    ctx.setTransform(1, 0, 0, 1, -(this.offX || 0), -(this.offY || 0)); // offset: drawing into a buffer that starts there
    const ox = v.sw / 2 - lcx * z, oy = v.sh / 2 - lcy * z;
    for (let ty = ty0; ty <= ty1; ty++) for (let tx = tx0; tx <= tx1; tx++) {
      if (this.empty(tx, ty)) continue;
      const k = this.key(tx, ty, res); let e = this.cache.get(k);
      if (!e) {
        let fb = null;
        if (tileBudget <= 0) { for (const r of RES_STEPS) { const f = this.cache.get(this.key(tx, ty, r)); if (f && (!fb || Math.abs(r - res) < Math.abs(fb.r - res))) fb = f; } }
        if (fb) { e = fb; tilePending = true; } else { tileBudget--; e = { c: this.render(tx, ty, res), r: res, last: View.frame }; this.cache.set(k, e); this.evict(); }
      }
      e.last = v.frame;
      const X0 = Math.round((ox + tx * T * z) * d), X1 = Math.round((ox + (tx + 1) * T * z) * d);
      const Y0 = Math.round((oy + ty * T * z) * d), Y1 = Math.round((oy + (ty + 1) * T * z) * d);
      ctx.drawImage(e.c, X0, Y0, X1 - X0, Y1 - Y0);
    }
  }
  prefetch(margin) { // warm one nearby tile per call
    if (tileBudget <= 0) return; const v = View, T = this.T, z = layerZoom(this.p), res = quantRes(z * v.dpr * this.resMul, this.maxRes), hw = v.sw / 2 / z, hh = v.sh / 2 / z;
    margin /= Math.max(1, z); // zoomed in, the same screen margin is less world
    let px = 0; for (const e of this.cache.values()) px += e.c.width * e.c.height; const tp = Math.round(T * res) ** 2;
    if (px + tp > this.maxPx * TILE_MEM * 0.8 || this.cache.size >= this.maxTiles - 2) return; // never prefetch into eviction
    const lcx = v.cx * this.p, lcy = v.cy * this.py; const b = this.b;
    const tx0 = Math.floor(Math.max(lcx - hw - margin, b[0]) / T), tx1 = Math.floor(Math.min(lcx + hw + margin, b[2] - 0.01) / T);
    const ty0 = Math.floor(Math.max(lcy - hh - margin, b[1] + this.yoff) / T), ty1 = Math.floor(Math.min(lcy + hh + margin, b[3] + this.yoff - 0.01) / T);
    for (let ty = ty0; ty <= ty1; ty++) for (let tx = tx0; tx <= tx1; tx++) {
      if (this.empty(tx, ty)) continue; const k = this.key(tx, ty, res); if (this.cache.has(k)) continue;
      tileBudget--; this.cache.set(k, { c: this.render(tx, ty, res), r: res, last: v.frame }); this.evict(); return;
    }
  }
  evict() { // LRU, bounded by tile count and by total pixels (memory on phones)
    let px = 0; for (const e of this.cache.values()) px += e.c.width * e.c.height;
    const maxPx = this.maxPx * TILE_MEM; if (this.cache.size <= this.maxTiles && px <= maxPx) return;
    const arr = [...this.cache.entries()].sort((a, b) => a[1].last - b[1].last);
    while ((this.cache.size > this.maxTiles || px > maxPx) && arr.length > 1) { const [k, e] = arr.shift(); if (e.last === View.frame) break; px -= e.c.width * e.c.height; this.cache.delete(k); e.c.width = e.c.height = 0; } // zero the size so the memory goes back at once
  }

  flush() { for (const e of this.cache.values()) e.c.width = e.c.height = 0; this.cache.clear(); }
}
// sets ctx transform for drawing world-space (p = parallax factor)
function worldXform(ctx, p = 1) {
  const v = View, z = layerZoom(p), d = v.dpr;
  const yoff = -W.cy0 * (1 - p);
  ctx.setTransform(z * d, 0, 0, z * d, (v.sw / 2 - v.cx * p * z) * d, (v.sh / 2 - (v.cy * p - yoff) * z) * d);
}
const toScreen = (x, y) => [(x - View.cx) * View.z + View.sw / 2, (y - View.cy) * View.z + View.sh / 2];
const toWorld = (sx, sy) => [(sx - View.sw / 2) / View.z + View.cx, (sy - View.sh / 2) / View.z + View.cy];
function onScreen(x, y, m = 80) { const [sx, sy] = toScreen(x, y); return sx > -m && sx < View.sw + m && sy > -m && sy < View.sh + m; }
