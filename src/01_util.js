// ---------- math & helpers ----------
const TAU = Math.PI * 2, PI = Math.PI;
const clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;
const invlerp = (a, b, v) => clamp((v - a) / (b - a));
const smoothstep = (a, b, v) => { const t = invlerp(a, b, v); return t * t * (3 - 2 * t); };
const ease = t => t * t * (3 - 2 * t);
const easeOut = t => 1 - (1 - t) * (1 - t);
const easeIn = t => t * t;
const rnd = (a = 1, b) => b === undefined ? Math.random() * a : a + Math.random() * (b - a);
const rndi = (a, b) => Math.floor(rnd(a, b + 1));
const pick = a => a[Math.floor(Math.random() * a.length)];
const chance = p => Math.random() < p;
const sign = v => v < 0 ? -1 : 1;
const dist = (ax, ay, bx, by) => Math.hypot(bx - ax, by - ay);
const wrapAng = a => { a = (a + PI) % TAU; if (a < 0) a += TAU; return a - PI; };
const damp = (a, b, lambda, dt) => a + (b - a) * (1 - Math.exp(-lambda * dt));
const dampAng = (a, b, lambda, dt) => a + wrapAng(b - a) * (1 - Math.exp(-lambda * dt));
function gauss() { let u = 0, v = 0; while (!u) u = Math.random(); while (!v) v = Math.random(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(TAU * v); }
function rot(x, y, a) { const c = Math.cos(a), s = Math.sin(a); return [x * c - y * s, x * s + y * c]; }
function mulberry32(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function weightedPick(items, wfn) { let tot = 0; for (const it of items) tot += Math.max(0, wfn(it)); if (tot <= 0) return null; let r = Math.random() * tot; for (const it of items) { r -= Math.max(0, wfn(it)); if (r <= 0) return it; } return items[items.length - 1]; }

// value noise
function hash1(i) { const s = Math.sin(i * 127.1 + 311.7) * 43758.5453123; return s - Math.floor(s); }
function hash2(i, j) { const s = Math.sin(i * 127.1 + j * 311.7) * 43758.5453123; return s - Math.floor(s); }
function vnoise(x) { const i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f); return lerp(hash1(i), hash1(i + 1), u) * 2 - 1; }
function vnoise2(x, y) {
  const i = Math.floor(x), j = Math.floor(y), fx = x - i, fy = y - j;
  const ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy);
  return lerp(lerp(hash2(i, j), hash2(i + 1, j), ux), lerp(hash2(i, j + 1), hash2(i + 1, j + 1), ux), uy) * 2 - 1;
}
function fbm(x, oct = 3) { let s = 0, a = 0.5, f = 1; for (let k = 0; k < oct; k++) { s += a * vnoise(x * f + k * 17.3); f *= 2.03; a *= 0.5; } return s; }

// second-order dynamics (spring with frequency f, damping z, response r)
class SOD {
  constructor(f, z, r, x0 = 0) { this.set(f, z, r); this.y = x0; this.xp = x0; this.yd = 0; }
  set(f, z, r) { this.k1 = z / (PI * f); this.k2 = 1 / ((TAU * f) * (TAU * f)); this.k3 = r * z / (TAU * f); }
  reset(x) { this.y = x; this.xp = x; this.yd = 0; }
  update(dt, x, xd) {
    if (dt <= 0) return this.y;
    if (xd === undefined) { xd = (x - this.xp) / dt; this.xp = x; }
    const k2 = Math.max(this.k2, dt * dt / 2 + dt * this.k1 / 2, dt * this.k1);
    this.y += dt * this.yd;
    this.yd += dt * (x + this.k3 * xd - this.y - this.k1 * this.yd) / k2;
    return this.y;
  }
  kick(v) { this.yd += v; }
}

// colour helpers
function hexToRgb(h) { h = h.replace('#', ''); if (h.length === 3) h = h.split('').map(c => c + c).join(''); const n = parseInt(h, 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }
function rgbStr(c, a = 1) { return a >= 1 ? `rgb(${c[0] | 0},${c[1] | 0},${c[2] | 0})` : `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a.toFixed(3)})`; }
function mixRgb(a, b, t) { return [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)]; }
function mixHex(a, b, t, al = 1) { return rgbStr(mixRgb(hexToRgb(a), hexToRgb(b), t), al); }
function shade(h, k, al = 1) { const c = hexToRgb(h); return rgbStr(k >= 0 ? mixRgb(c, [255, 255, 255], k) : mixRgb(c, [0, 0, 0], -k), al); }

function makeCanvas(w, h) { const c = document.createElement('canvas'); c.width = Math.max(1, Math.ceil(w)); c.height = Math.max(1, Math.ceil(h)); return c; }

// y on a smooth curve through authored [x, y] knots (x ascending): cubic Hermite with Catmull-Rom tangents
function knotY(K, x) {
  const n = K.length; if (x <= K[0][0]) return K[0][1]; if (x >= K[n - 1][0]) return K[n - 1][1];
  let lo = 0, hi = n - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (K[m][0] <= x) lo = m; else hi = m; }
  const p0 = K[Math.max(0, lo - 1)], p1 = K[lo], p2 = K[hi], p3 = K[Math.min(n - 1, hi + 1)], h = p2[0] - p1[0], t = (x - p1[0]) / h;
  const m1 = (p2[1] - p0[1]) / (p2[0] - p0[0] || 1) * h, m2 = (p3[1] - p1[1]) / (p3[0] - p1[0] || 1) * h, t2 = t * t, t3 = t2 * t;
  return (2 * t3 - 3 * t2 + 1) * p1[1] + (t3 - 2 * t2 + t) * m1 + (-2 * t3 + 3 * t2) * p2[1] + (t3 - t2) * m2;
}
// smooth closed curve through points (Catmull-Rom -> bezier)
function pathClosed(ctx, pts, tension = 1) {
  const n = pts.length; if (n < 3) return;
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 0; i < n; i++) {
    const p0 = pts[(i - 1 + n) % n], p1 = pts[i], p2 = pts[(i + 1) % n], p3 = pts[(i + 2) % n];
    const t = tension / 6;
    ctx.bezierCurveTo(p1[0] + (p2[0] - p0[0]) * t, p1[1] + (p2[1] - p0[1]) * t, p2[0] - (p3[0] - p1[0]) * t, p2[1] - (p3[1] - p1[1]) * t, p2[0], p2[1]);
  }
  ctx.closePath();
}
function pathOpen(ctx, pts, tension = 1, move = true) {
  const n = pts.length; if (n < 2) return;
  if (move) ctx.moveTo(pts[0][0], pts[0][1]); else ctx.lineTo(pts[0][0], pts[0][1]);
  for (let i = 0; i < n - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(n - 1, i + 2)];
    const t = tension / 6;
    ctx.bezierCurveTo(p1[0] + (p2[0] - p0[0]) * t, p1[1] + (p2[1] - p0[1]) * t, p2[0] - (p3[0] - p1[0]) * t, p2[1] - (p3[1] - p1[1]) * t, p2[0], p2[1]);
  }
}
// tapered stroke along a polyline (filled)
function taperPath(ctx, pts, w0, w1) {
  const n = pts.length, L = [], R = [];
  for (let i = 0; i < n; i++) {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)];
    let dx = b[0] - a[0], dy = b[1] - a[1]; const l = Math.hypot(dx, dy) || 1; dx /= l; dy /= l;
    const w = lerp(w0, w1, i / (n - 1)) / 2;
    L.push([pts[i][0] - dy * w, pts[i][1] + dx * w]); R.push([pts[i][0] + dy * w, pts[i][1] - dx * w]);
  }
  ctx.moveTo(L[0][0], L[0][1]);
  for (let i = 1; i < n; i++) ctx.lineTo(L[i][0], L[i][1]);
  for (let i = n - 1; i >= 0; i--) ctx.lineTo(R[i][0], R[i][1]);
  ctx.closePath();
}

const now = () => performance.now() / 1000;
const SEARCH = new URLSearchParams(location.search);
const DEBUG = SEARCH.has('debug');
