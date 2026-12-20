// ---------- bird rendering: articulated, layered, procedural ----------
const BC = {
  back: '#1c3f9e', body: '#2858cc', breast: '#4a7ddd', belly: '#8fa9dc', vent: '#bccbe6',
  crown: '#3d73f4', cheek: '#2a56c6', throat: '#b8cbe8', mask: '#0a0d16', beak: '#16181d', leg: '#1e2026',
  iris: '#2b1d16', covert: '#3f86f8', covLit: '#6aa6ff', bar: '#0c1430', sec: '#2c62d8', prim: '#223a8a', tip: '#eef3ff', tail: '#2656cc',
  under: '#8ea3c6', sheenA: [120, 90, 255], sheenB: [60, 214, 200],
};
const B_SCALE = 1.12;
// body outline in body frame (x fwd, y down)
const BODY_PTS = [[17, -11], [24, 1], [13, 14.5], [-9, 14], [-21, 7], [-27, -1], [-13, -13], [5, -15.5]];
const FSTROKES = [];
{ const rng = mulberry32(19); for (let i = 0; i < 240; i++) { const x = -24 + rng() * 48, y = -15 + rng() * 30; if ((x / 25) ** 2 + (y / 15) ** 2 > 0.92) continue; FSTROKES.push([x, y, 1.6 + rng() * 2.2, 0.15 + (y / 15) * 0.25 + (rng() - 0.5) * 0.3, rng()]); } }
const SCALLOPS = [];
{ const rng = mulberry32(8); for (let i = 0; i < 70; i++) { const x = -22 + rng() * 44, y = -13 + rng() * 26; const k = ((x - 0) / 24) ** 2 + (y / 14) ** 2; if (k < 0.85) SCALLOPS.push([x, y, 2.2 + rng() * 1.6, rng()]); } }

const wingCache = { p: null };
let PAPER_WING = false; // drawing the near wing in the storybook: its feathers are sheets that shadow one another
// 3D wing → list of drawable feathers in local 2D (before facing flip). side: +1 near, -1 far
function wingGeom(w, side, ba) {
  const fold = clamp(w.fold), th = lerp(w.flap, -PI / 2 + 0.12, fold) , sw = w.sweep || 0;
  const U0 = [0, Math.sin(th), side * Math.cos(th)], V0 = [1, 0, 0];
  const cs = Math.cos(sw), sn = Math.sin(sw);
  const U = [U0[0] * cs + V0[0] * sn, U0[1] * cs, U0[2] * cs], V = [V0[0] * cs - U0[0] * sn, -U0[1] * sn, -U0[2] * sn];
  const N = side > 0 ? [U[1] * V[2] - U[2] * V[1], U[2] * V[0] - U[0] * V[2], U[0] * V[1] - U[1] * V[0]] : [-(U[1] * V[2] - U[2] * V[1]), -(U[2] * V[0] - U[0] * V[2]), -(U[0] * V[1] - U[1] * V[0])];
  const dorsal = N[2] >= 0; const lightK = 0.72 + 0.28 * Math.abs(N[2]);
  const d = (phi) => [U[0] * Math.cos(phi) + V[0] * Math.sin(phi), U[1] * Math.cos(phi) + V[1] * Math.sin(phi), U[2] * Math.cos(phi) + V[2] * Math.sin(phi)];
  const cb = Math.cos(ba), sb = Math.sin(ba);
  const P = (p) => { const x = p[0], y = -p[1]; return [x * cb - y * sb, x * sb + y * cb]; };
  const add = (a, b, k) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
  const droop = w.droop || 0, out = w.out || 0;
  const S = [6 - out * 2, 9.5 - droop * 3 + out * 2, side * 7];
  const ph1 = lerp(-0.15, -1.37, fold), ph2 = lerp(0.12, 1.12, fold), ph3 = lerp(-0.1 - droop * 0.2, -PI / 2 - 0.06 + droop * 0.15, fold);
  const E = add(S, d(ph1), 13), Wr = add(E, d(ph2), 18), T = add(Wr, d(ph3), 15);
  const feathers = [];
  const spread = w.spread === undefined ? 1 : w.spread;
  // primaries along manus (inner -> outer)
  for (let k = 0; k < 9; k++) {
    const u = k / 8; const base = add(Wr, d(ph3), 15 * (0.15 + 0.85 * u));
    const phE = lerp(-1.65, -0.2, Math.pow(u, 0.9) * spread + (1 - spread) * 0.15);
    const phi = lerp(phE + ph3 + 0.1, -PI / 2 - 0.05 - u * 0.04, fold);
    const len = lerp(27, 35, Math.sin(u * PI * 0.85)) * (k === 8 ? 0.82 : 1);
    feathers.push({ kind: 'p', k, base, dir: d(phi), perp: d(phi + PI / 2), len, w: 6.2 + fold * 2.5 });
  }
  // secondaries along ulna (wrist -> elbow)
  for (let k = 0; k < 9; k++) {
    const u = k / 8; const base = add(Wr, d(ph2 + PI), 18 * (0.05 + 0.9 * u));
    const phi = lerp(-1.62 + u * 0.12 + ph2 * 0, -PI / 2 + 0.18 - u * 0.04, fold) + lerp(ph2 - 0.12, 0, fold) * 0;
    const len = 23 - u * 2;
    feathers.push({ kind: 's', k, base, dir: d(lerp(phi + (ph2 - 0.12), phi, fold)), perp: d(lerp(phi + (ph2 - 0.12), phi, fold) + PI / 2), len, w: 6.8 + fold * 3 });
  }
  // tertials near elbow
  for (let k = 0; k < 3; k++) { const base = add(E, d(ph2), 3 + k * 2); const phi = lerp(-1.5, -PI / 2 + 0.25, fold) + lerp(ph1, 0, fold) * 0.3; feathers.push({ kind: 't', k, base, dir: d(phi), perp: d(phi + PI / 2), len: 17 - k * 2, w: 7.5 + fold * 2 }); }
  // project
  const proj = feathers.map(f => {
    const b = f.base, tp = add(b, f.dir, f.len), m = add(b, f.dir, f.len * 0.62);
    const hw = f.w / 2;
    return { kind: f.kind, k: f.k, b: P(b), t: P(tp), l1: P(add(m, f.perp, hw)), r1: P(add(m, f.perp, -hw)), lb: P(add(b, f.perp, hw * 0.45)), rb: P(add(b, f.perp, -hw * 0.45)), lt: P(add(add(b, f.dir, f.len * 0.92), f.perp, hw * 0.55)), rt: P(add(add(b, f.dir, f.len * 0.92), f.perp, -hw * 0.55)), dir: f.dir, perp: f.perp, base: f.base, len: f.len, w: f.w };
  });
  // covert band polygon (leading edge: S→E→Wr→T, trailing offset)
  const lead = [S, E, Wr, add(Wr, d(ph3), 8)];
  const trail = [add(S, d(lerp(-1.6, -PI / 2 + 0.2, fold) + lerp(ph1, 0, fold) * 0.5), 9), add(E, d(lerp(ph2 - 1.55, -PI / 2 + 0.25, fold)), 11), add(Wr, d(lerp(ph3 - 1.3, -PI / 2, fold)), 11), add(Wr, d(ph3), 10)];
  const band = lead.map(P).concat(trail.reverse().map(P));
  // greater covert row anchors
  const gcov = []; for (let k = 0; k < 8; k++) { const u = k / 7; const b = add(Wr, d(ph2 + PI), 18 * u); const phi = lerp(-1.6 + ph2 - 0.12, -PI / 2 + 0.2, fold); gcov.push({ b: P(add(b, d(phi), 6)), t: P(add(b, d(phi), 14)), l: P(add(add(b, d(phi), 10), d(phi + PI / 2), 3.2)), r: P(add(add(b, d(phi), 10), d(phi + PI / 2), -3.2)) }); }
  return { proj, band, gcov, dorsal, lightK, S: P(S), E: P(E), Wr: P(Wr), T: P(T), N };
}
function featherPath(ctx, f) {
  ctx.moveTo(f.lb[0], f.lb[1]); ctx.quadraticCurveTo(f.l1[0], f.l1[1], f.lt[0], f.lt[1]); ctx.quadraticCurveTo(f.t[0], f.t[1], f.rt[0], f.rt[1]); ctx.quadraticCurveTo(f.r1[0], f.r1[1], f.rb[0], f.rb[1]); ctx.closePath();
}
function lerp2(a, b, t) { return [lerp(a[0], b[0], t), lerp(a[1], b[1], t)]; }
function drawWing(ctx, g, isFar, wet, fold) {
  const dk = isFar ? -0.38 : 0; const lk = g.lightK;
  const col = (c, extra = 0) => shade(c, dk + (lk - 1) * 0.9 + extra - wet * 0.25);
  const dorsal = g.dorsal;
  let ps = g.proj.filter(f => f.kind === 'p'), ss = g.proj.filter(f => f.kind === 's'), ts = g.proj.filter(f => f.kind === 't');
  ps = ps.slice().reverse(); ss = ss.slice();
  const layers = dorsal ? [ps, ss, ts] : [ts.slice().reverse(), ss.slice().reverse(), ps.slice().reverse()];
  for (const layer of layers) for (const f of layer) {
    const isP = f.kind === 'p';
    const base = dorsal ? (isP ? BC.prim : f.kind === 't' ? BC.covert : BC.sec) : BC.under;
    ctx.beginPath(); featherPath(ctx, f);
    const sb = STORY.on; // the storybook: each feather a sheet of paper, no fine lines
    if (sb && PAPER_WING) paperSh(ctx, 0.22); ctx.fillStyle = col(base, isP ? 0 : (f.k % 2) * 0.04); ctx.fill(); if (sb && PAPER_WING) paperSh(ctx, 0);
    if (!sb) { ctx.strokeStyle = col('#0a1028', 0.0); ctx.globalAlpha = (dorsal ? 0.2 : 0.32) * BA; ctx.lineWidth = 0.5; ctx.stroke(); ctx.globalAlpha = BA; }
    if (!dorsal && !sb) {
      // underside: grey vanes that darken toward the tips, with faint barring showing through
      const a = lerp2(f.lb, f.lt, isP ? 0.62 : 0.72), b = lerp2(f.rb, f.rt, isP ? 0.62 : 0.72);
      ctx.fillStyle = col('#4f5d78'); ctx.globalAlpha = (isP ? 0.55 : 0.3) * BA; ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.quadraticCurveTo(f.lt[0], f.lt[1], f.t[0], f.t[1]); ctx.quadraticCurveTo(f.rt[0], f.rt[1], b[0], b[1]); ctx.fill();
      ctx.fillStyle = col('#2a3550'); ctx.globalAlpha = (0.22) * BA;
      for (let q = 0; q < (isP ? 3 : 4); q++) { const tt = 0.22 + q * 0.14, a1 = lerp2(f.lb, f.lt, tt), a2 = lerp2(f.lb, f.lt, tt + 0.04), b1 = lerp2(f.rb, f.rt, tt), b2 = lerp2(f.rb, f.rt, tt + 0.04); ctx.beginPath(); ctx.moveTo(a1[0], a1[1]); ctx.lineTo(a2[0], a2[1]); ctx.lineTo(b2[0], b2[1]); ctx.lineTo(b1[0], b1[1]); ctx.fill(); }
      ctx.globalAlpha = (0.3) * BA; ctx.strokeStyle = col('#e4ecfa'); ctx.lineWidth = 0.45; ctx.beginPath(); ctx.moveTo(f.b[0], f.b[1]); ctx.lineTo(f.t[0], f.t[1]); ctx.stroke(); ctx.globalAlpha = BA;
    }
    if (dorsal) {
      // black barring + white tips on secondaries
      const nb = sb ? (isP ? 0 : 2) : isP ? 2 : 4; ctx.fillStyle = col(BC.bar);
      for (let b = 0; b < nb; b++) {
        const tt = isP ? 0.25 + b * 0.18 : 0.3 + b * 0.15; const tw = 0.045;
        const a1 = lerp2(lerp2(f.lb, f.lt, tt), lerp2(f.l1, f.l1, 0), 0), a2 = lerp2(f.lb, f.lt, tt + tw), b1 = lerp2(f.rb, f.rt, tt), b2 = lerp2(f.rb, f.rt, tt + tw);
        ctx.beginPath(); ctx.moveTo(a1[0], a1[1]); ctx.lineTo(a2[0], a2[1]); ctx.lineTo(b2[0], b2[1]); ctx.lineTo(b1[0], b1[1]); ctx.fill();
      }
      if (f.kind === 's' || f.kind === 't') { ctx.fillStyle = shade(BC.tip, dk - wet * 0.2); ctx.beginPath(); const a = lerp2(f.lb, f.lt, 0.84), b = lerp2(f.rb, f.rt, 0.84); ctx.moveTo(a[0], a[1]); ctx.quadraticCurveTo(f.lt[0], f.lt[1], f.t[0], f.t[1]); ctx.quadraticCurveTo(f.rt[0], f.rt[1], b[0], b[1]); ctx.fill(); }
      // rachis
      if (!sb) { ctx.strokeStyle = col('#9bb4f0', 0); ctx.globalAlpha = (0.25) * BA; ctx.lineWidth = 0.5; ctx.beginPath(); ctx.moveTo(f.b[0], f.b[1]); ctx.lineTo(f.t[0], f.t[1]); ctx.stroke(); ctx.globalAlpha = BA; }
    }
  }
  if (dorsal) {
    // greater coverts
    for (const c of g.gcov) { ctx.beginPath(); ctx.moveTo(c.b[0], c.b[1]); ctx.quadraticCurveTo(c.l[0], c.l[1], c.t[0], c.t[1]); ctx.quadraticCurveTo(c.r[0], c.r[1], c.b[0], c.b[1]); ctx.fillStyle = col(BC.covert, 0.04); ctx.fill(); ctx.fillStyle = col(BC.bar); ctx.globalAlpha = (0.8) * BA; const m = lerp2(c.b, c.t, 0.7); ctx.beginPath(); ctx.arc(m[0], m[1], 1.1, 0, TAU); ctx.fill(); ctx.globalAlpha = BA; }
    // lesser coverts band
    ctx.beginPath(); pathClosed(ctx, g.band, 0.7); const gr = ctx.createLinearGradient(g.S[0], g.S[1], g.Wr[0], g.Wr[1]);
    gr.addColorStop(0, col(BC.covert, -0.1)); gr.addColorStop(0.6, col(BC.covert, 0.08)); gr.addColorStop(1, col(BC.covLit)); ctx.fillStyle = gr; ctx.fill();
    // scallop texture on coverts
    ctx.strokeStyle = col('#0b1840'); ctx.globalAlpha = (0.28) * BA; ctx.lineWidth = 0.6;
    if (!STORY.on) for (let i = 0; i < 7; i++) { const p = lerp2(lerp2(g.S, g.Wr, i / 7), g.E, 0.25); ctx.beginPath(); ctx.arc(p[0], p[1] + 2, 2, 0.3, 2.8); ctx.stroke(); }
    ctx.globalAlpha = BA;
    // light catching the wing's leading edge
    if (!isFar && fold < 0.75 && !STORY.on) { ctx.strokeStyle = col('#b4d2ff'); ctx.globalAlpha = (0.45 * (1 - fold / 0.75)) * BA; ctx.lineWidth = 0.8; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(g.S[0], g.S[1]); ctx.quadraticCurveTo(g.E[0], g.E[1], g.Wr[0], g.Wr[1]); ctx.stroke(); ctx.globalAlpha = BA; }
  } else {
    // underwing coverts: pale, softly mottled, with a darker trailing row
    ctx.beginPath(); pathClosed(ctx, g.band, 0.7); const ug = ctx.createLinearGradient(g.S[0], g.S[1], g.Wr[0], g.Wr[1]); ug.addColorStop(0, col('#b7c4de')); ug.addColorStop(1, col('#97a7c6')); ctx.fillStyle = ug; ctx.fill();
    ctx.strokeStyle = col('#6c7a96'); ctx.globalAlpha = (0.35) * BA; ctx.lineWidth = 0.55;
    if (!STORY.on) for (let i = 0; i < 9; i++) { const q = lerp2(lerp2(g.S, g.Wr, i / 9), g.E, 0.3); ctx.beginPath(); ctx.arc(q[0], q[1] + 2.5, 2.2, 0.3, 2.8); ctx.stroke(); }
    ctx.globalAlpha = BA;
  }
}
function drawTail(ctx, p, wet) {
  const n = 12, base = p.tailB, a0 = p.ba + p.tail.a, sp = p.tail.spread;
  const order = [0, 11, 1, 10, 2, 9, 3, 8, 4, 7, 5, 6];
  for (const i of order) {
    const u = (i - 5.5) / 5.5; const a = a0 + u * (0.025 + sp * 0.42) + PI;
    const outer = Math.abs(u); const len = (49 - outer * 10) * p.tail.len;
    const c = Math.cos(a), s = Math.sin(a), px = -s, py = c; const w = 5.6;
    const bx = base[0] + px * u * (1.2 + sp * 2), by = base[1] + py * u * (1.2 + sp * 2);
    const tx = bx + c * len, ty = by + s * len;
    ctx.beginPath(); ctx.moveTo(bx + px * w * 0.3, by + py * w * 0.3);
    ctx.quadraticCurveTo(bx + c * len * 0.6 + px * w * 0.55, by + s * len * 0.6 + py * w * 0.55, tx + px * w * 0.45, ty + py * w * 0.45);
    ctx.quadraticCurveTo(tx + c * 3, ty + s * 3, tx - px * w * 0.45, ty - py * w * 0.45);
    ctx.quadraticCurveTo(bx + c * len * 0.6 - px * w * 0.55, by + s * len * 0.6 - py * w * 0.55, bx - px * w * 0.3, by - py * w * 0.3); ctx.closePath();
    const k = outer > 0.8 ? -0.15 : outer < 0.2 ? 0.05 : -0.05;
    // each feather darker where it tucks under the coverts, brighter along its open vane
    const tg = ctx.createLinearGradient(bx, by, tx, ty); tg.addColorStop(0, shade(BC.tail, k - 0.22 - wet * 0.25)); tg.addColorStop(0.35, shade(BC.tail, k + 0.03 - wet * 0.25)); tg.addColorStop(1, shade(BC.tail, k - 0.06 - wet * 0.25));
    if (STORY.on) { paperSh(ctx, 0.2); ctx.fillStyle = tg; ctx.fill(); paperSh(ctx, 0); if (outer > 0.6) { ctx.fillStyle = shade(BC.tip, -wet * 0.2, 0.9); ctx.beginPath(); ctx.ellipse(tx - c * 2.5, ty - s * 2.5, 3.6, 2.4, a, 0, TAU); ctx.fill(); } continue; } // paper: no quills or barring
    ctx.fillStyle = tg; ctx.fill();
    ctx.strokeStyle = 'rgba(8,14,40,0.16)'; ctx.lineWidth = 0.5; ctx.stroke();
    // quill and a few barbs
    ctx.strokeStyle = `rgba(190,215,255,${0.24 - wet * 0.12})`; ctx.lineWidth = 0.4; ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(tx - c * 2, ty - s * 2); ctx.stroke();
    if (outer < 0.25) { ctx.strokeStyle = 'rgba(200,220,255,0.1)'; ctx.lineWidth = 0.3; for (let q = 0; q < 6; q++) { const t = 0.16 + q * 0.12, mx = bx + c * len * t, my = by + s * len * t; ctx.beginPath(); ctx.moveTo(mx, my); ctx.lineTo(mx + c * 2.4 + px * 2.2, my + s * 2.4 + py * 2.2); ctx.stroke(); } }
    // fine black barring, bowed slightly toward the tip as on a real jay's tail
    ctx.strokeStyle = 'rgba(8,14,40,0.2)'; ctx.lineWidth = 0.5;
    for (let b = 0; b < 8; b++) { const t = 0.24 + b * 0.083, mx = bx + c * len * t, my = by + s * len * t, ww = w * 0.4; ctx.beginPath(); ctx.moveTo(mx + px * ww, my + py * ww); ctx.quadraticCurveTo(mx + c * 1.3, my + s * 1.3, mx - px * ww, my - py * ww); ctx.stroke(); }
    if (outer > 0.6) { ctx.fillStyle = shade(BC.tip, -wet * 0.2, 0.9); ctx.beginPath(); ctx.ellipse(tx - c * 2.5, ty - s * 2.5, 3.6, 2.4, a, 0, TAU); ctx.fill(); }
  }
  // uppertail coverts
  const c = Math.cos(a0 + PI), s = Math.sin(a0 + PI);
  ctx.fillStyle = shade(BC.back, -wet * 0.2); ctx.beginPath(); ctx.ellipse(base[0] + c * 6, base[1] + s * 6 - 1, 9, 4.5, a0, 0, TAU); ctx.fill();
}
function legIK(hip, foot, a, b) {
  let dx = foot[0] - hip[0], dy = foot[1] - hip[1]; let d = Math.hypot(dx, dy);
  const dm = Math.min(d, a + b - 0.01), ang = Math.atan2(dy, dx);
  const cosA = clamp((a * a + dm * dm - b * b) / (2 * a * dm), -1, 1); const A = Math.acos(cosA);
  const j1 = [hip[0] + Math.cos(ang + A) * a, hip[1] + Math.sin(ang + A) * a]; // knee forward
  return { j: j1, f: d > a + b ? [hip[0] + Math.cos(ang) * (a + b - 0.01), hip[1] + Math.sin(ang) * (a + b - 0.01)] : foot };
}
function drawLeg(ctx, p, L, isFar, wet) {
  const ik = legIK(L.hip, L.foot, 15, 17); const j = ik.j, f = ik.f;
  // feathered tibia ("trousers")
  ctx.fillStyle = shade(BC.body, (isFar ? -0.4 : -0.15) - wet * 0.25);
  ctx.beginPath(); ctx.moveTo(L.hip[0] - 6, L.hip[1] - 2); ctx.quadraticCurveTo(j[0] - 3, j[1] - 6, j[0] - 1, j[1] + 1.5); ctx.lineTo(j[0] + 2.5, j[1] - 1); ctx.quadraticCurveTo(L.hip[0] + 6, L.hip[1], L.hip[0] + 5, L.hip[1] - 3); ctx.fill();
  const lc = isFar ? '#111217' : BC.leg, hi = isFar ? 'rgba(120,130,150,0.18)' : 'rgba(165,176,198,0.42)';
  // tarsus: a tapered shank, a little thicker at the heel, lit along its front edge
  const dx = f[0] - j[0], dy = f[1] - j[1], dl = Math.hypot(dx, dy) || 1, nx = -dy / dl, ny = dx / dl, fs = nx > 0 ? 1 : -1;
  ctx.fillStyle = lc; ctx.beginPath(); ctx.moveTo(j[0] + nx * 1.45, j[1] + ny * 1.45); ctx.lineTo(f[0] + nx * 1.0, f[1] + ny * 1.0); ctx.lineTo(f[0] - nx * 1.0, f[1] - ny * 1.0); ctx.lineTo(j[0] - nx * 1.45, j[1] - ny * 1.45); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.arc(j[0], j[1], 1.55, 0, TAU); ctx.fill();
  ctx.strokeStyle = hi; ctx.lineWidth = 0.45; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(j[0] + nx * fs * 1.1, j[1] + ny * fs * 1.1); ctx.lineTo(f[0] + nx * fs * 0.75, f[1] + ny * fs * 0.75); ctx.stroke();
  if (!isFar) { ctx.strokeStyle = 'rgba(160,170,190,0.28)'; ctx.lineWidth = 0.4; for (let i = 1; i < 6; i++) { const q = lerp2(j, f, i / 6.5); ctx.beginPath(); ctx.moveTo(q[0] - nx * 1.1, q[1] - ny * 1.1); ctx.lineTo(q[0] + nx * 1.1, q[1] + ny * 1.1 + 0.3); ctx.stroke(); } }
  // toes: tapered digits with knuckle pads and hooked claws. Front toes curl down around a perch, the hind toe curls under from behind.
  const c = L.curl, lift = L.lift || 0, wd = isFar ? 1.45 : 1.75, tk = L.tuck || 0, tl = 1 - tk * 0.55, tb = tk * 2.4; // tucked in flight: toes fold back, out of sight
  const toe = (len, a0, dy0, back, k) => {
    const pts = [[f[0], f[1]]]; let ang = a0, x = f[0], y = f[1] + dy0; const seg = len / 3;
    for (let q = 0; q < 3; q++) { ang += (back ? -1 : 1) * c * (0.55 + q * 0.25); x += Math.cos(ang) * seg; y += Math.sin(ang) * seg + (back ? 0 : lift * 0.35); pts.push([x, y]); }
    ctx.fillStyle = k ? shade(lc, k) : lc; ctx.beginPath(); taperPath(ctx, pts, wd * 1.15, wd * 0.6); ctx.fill();
    if (!isFar) { ctx.fillStyle = 'rgba(150,160,182,0.3)'; for (let q = 1; q < 3; q++) { ctx.beginPath(); ctx.arc(pts[q][0], pts[q][1] - 0.15, wd * 0.42, 0, TAU); ctx.fill(); } }
    const e = pts[3], q = pts[2], ea = Math.atan2(e[1] - q[1], e[0] - q[0]), cl = back ? -1 : 1;
    ctx.fillStyle = '#2c2f38'; ctx.beginPath(); ctx.moveTo(e[0] - Math.sin(ea) * wd * 0.35, e[1] + Math.cos(ea) * wd * 0.35); ctx.quadraticCurveTo(e[0] + Math.cos(ea) * 2.4, e[1] + Math.sin(ea) * 2.4, e[0] + Math.cos(ea + cl * 1.25) * 2.4, e[1] + Math.sin(ea + cl * 1.25) * 2.4);
    ctx.lineTo(e[0] + Math.sin(ea) * wd * 0.3, e[1] - Math.cos(ea) * wd * 0.3); ctx.closePath(); ctx.fill();
  };
  toe(7.5 * tl, -0.06 + tb, -0.3, false, 0.08); // outer toe, on the far side of the foot
  if (tk < 0.5) toe(7, PI - 0.1, 0, true, 0);      // hind toe
  toe(11 * tl, 0.04 + tb, 0, false, 0);           // middle toe
  if (!isFar) toe(8.5 * tl, 0.17 + tb, 0.45, false, -0.1); // inner toe, nearest the viewer
}
// soft shadow of the near wing on the body: the wing's silhouette is drawn far off to the side
// and only its blurred shadow is brought back, clipped to the body
function wingShadow(ctx, g, body, a) {
  const m = ctx.getTransform(), D = 4000, sc = Math.hypot(m.a, m.b);
  ctx.save(); ctx.beginPath(); pathClosed(ctx, body, 1); ctx.clip();
  ctx.shadowColor = `rgba(8,16,52,${0.42 * a})`; ctx.shadowBlur = 3.2 * sc;
  const ox = 0.6, oy = 2.4; ctx.shadowOffsetX = m.a * ox + m.c * oy - m.a * D; ctx.shadowOffsetY = m.b * ox + m.d * oy - m.b * D;
  ctx.translate(D, 0); ctx.fillStyle = '#000'; ctx.beginPath(); pathClosed(ctx, g.band, 0.7); for (const f of g.proj) featherPath(ctx, f); ctx.fill();
  ctx.restore();
}
// main draw
let BA = 1; // the alpha the whole bird is drawn at (lower for its reflection in the pond)
function drawBird(ctx, p, o = {}) {
  ctx.save(); const base = ctx.globalAlpha; BA = base;
  ctx.translate(p.cx, p.cy);
  if (o.mirror) ctx.scale(1, -1);
  ctx.scale(p.F * p.squash * BS, BS);
  const wet = p.wet || 0, fl = p.fluff, br = p.breath;
  const cb = Math.cos(p.ba), sb = Math.sin(p.ba);
  const R = (x, y) => [x * cb - y * sb, x * sb + y * cb];
  p.tailB = R(-23, -1);
  const gN = wingGeom(p.wings[0], 1, p.ba), gF = wingGeom(p.wings[1], -1, p.ba);
  // fast wingbeats leave a faint smear: ghosts of the wing where it was a moment ago
  const ghosts = (k, side, isFar) => {
    const a = p.wingsPrev && p.wingsPrev[k], b = p.wings[k]; if (!a || o.mirror) return; const d = Math.abs(b.flap - a.flap); if (d < 0.12) return;
    const s = Math.min(1, (d - 0.12) / 0.3);
    for (const [u, al] of [[0.15, 0.07], [0.4, 0.1], [0.65, 0.15]]) { const w = {}; for (const key in b) w[key] = typeof b[key] === 'number' && typeof a[key] === 'number' ? lerp(a[key], b[key], u) : b[key];
      BA = base * al * s; ctx.globalAlpha = BA; drawWing(ctx, wingGeom(w, side, p.ba), isFar, wet, w.fold); }
    BA = base; ctx.globalAlpha = base;
  };
  // far wing
  ghosts(1, -1, true);
  drawWing(ctx, gF, true, wet, p.wings[1].fold);
  drawLeg(ctx, p, p.legs[0], true, wet);
  drawTail(ctx, p, wet);
  drawLeg(ctx, p, p.legs[1], false, wet);
  // body
  const k = 1 + fl * 0.13 + br * 0.025, sl = p.sleek || 0, kx = 1 + sl * 0.05, ky = 1 - sl * 0.09; // in flight the plumage is pressed flat and the body streamlines
  const pts = BODY_PTS.map(([x, y], i) => { const kk = k + (i === 1 || i === 2 ? fl * 0.05 : 0) + (wet ? Math.sin(i * 7.3) * wet * 0.03 : 0); return R(x * kk * kx, (y * kk + (y > 0 ? fl * 1.5 : 0)) * ky); });
  ctx.beginPath(); pathClosed(ctx, pts, 1);
  const up = R(0, -16), dn = R(0, 15);
  const gr = ctx.createLinearGradient(up[0], up[1], dn[0], dn[1]);
  gr.addColorStop(0, shade(BC.back, -wet * 0.3)); gr.addColorStop(0.35, shade(BC.body, -wet * 0.3)); gr.addColorStop(0.62, shade(BC.breast, -wet * 0.3)); gr.addColorStop(1, shade(BC.belly, -wet * 0.35));
  ctx.fillStyle = gr; ctx.fill();
  ctx.save(); ctx.clip();
  // breast-to-vent fade and iridescent mantle sheen
  const vp = R(-18, 9); const vg = ctx.createRadialGradient(vp[0], vp[1], 1, vp[0], vp[1], 16); vg.addColorStop(0, shade(BC.vent, -wet * 0.3, 0.9)); vg.addColorStop(1, 'rgba(200,215,240,0)'); ctx.fillStyle = vg; ctx.fillRect(-40, -40, 80, 80);
  const sh = 0.5 + 0.5 * Math.sin(p.sheen); const scol = mixRgb(BC.sheenA, BC.sheenB, sh);
  const mp = R(2, -12); const mg = ctx.createRadialGradient(mp[0], mp[1], 1, mp[0], mp[1], 14); mg.addColorStop(0, rgbStr(scol, 0.32 * (1 - wet))); mg.addColorStop(1, rgbStr(scol, 0)); ctx.fillStyle = mg; ctx.fillRect(-40, -40, 80, 80);
  // form: a soft core shadow low on the flank, a highlight on the upper breast
  const csP = R(-9, 9), cs = ctx.createRadialGradient(csP[0], csP[1], 2, csP[0], csP[1], 24); cs.addColorStop(0, `rgba(12,24,72,${0.24 - wet * 0.1})`); cs.addColorStop(1, 'rgba(12,24,72,0)'); ctx.fillStyle = cs; ctx.fillRect(-40, -40, 80, 80);
  const hlP = R(15, -3), hl = ctx.createRadialGradient(hlP[0], hlP[1], 1, hlP[0], hlP[1], 13); hl.addColorStop(0, `rgba(235,244,255,${0.09 * p.rim + 0.02})`); hl.addColorStop(1, 'rgba(235,244,255,0)'); ctx.fillStyle = hl; ctx.fillRect(-40, -40, 80, 80);
  if (!STORY.on) { // (paper has no feather texture, rim light or sheen)
  // feather scallops
  ctx.lineWidth = 0.7;
  // (batched into a few paths: hundreds of separate strokes per bird were the costliest part of drawing it)
  for (const dark of [true, false]) { ctx.strokeStyle = dark ? 'rgba(10,20,60,0.12)' : 'rgba(255,255,255,0.08)'; ctx.beginPath();
    for (const [x, y, s] of SCALLOPS) { if ((y < 2) !== dark) continue; const q = R(x * k, y * k), rr = s * (1 + fl * 0.4), a0 = p.ba + 0.4 + PI * 0.05; ctx.moveTo(q[0] + Math.cos(a0) * rr, q[1] + Math.sin(a0) * rr); ctx.arc(q[0], q[1], rr, a0, p.ba + PI - 0.4); }
    ctx.stroke(); }
  // fine barbs: short strokes flowing back along the body (too fine to see when zoomed well out)
  if (View.z * BS > 0.8) { ctx.lineWidth = 0.32; ctx.lineCap = 'round';
    for (const lo of [true, false]) { ctx.strokeStyle = lo ? 'rgba(70,90,150,0.16)' : 'rgba(175,205,255,0.15)'; ctx.beginPath();
      for (const [x, y, l, ang] of FSTROKES) { if ((y > 3) !== lo) continue; const q = R(x * k, y * k), a = p.ba + PI + ang; ctx.moveTo(q[0], q[1]); ctx.lineTo(q[0] + Math.cos(a) * l, q[1] + Math.sin(a) * l); }
      ctx.stroke(); } }
  // rim light
  ctx.strokeStyle = `rgba(200,225,255,${0.3 * p.rim})`; ctx.lineWidth = 3; ctx.translate(-1.2, 1.4); ctx.beginPath(); pathClosed(ctx, pts, 1); ctx.stroke();
  }
  ctx.restore();
  if (wet > 0.15) { ctx.strokeStyle = shade(BC.back, -0.3, wet * 0.8); ctx.lineWidth = 1; for (let i = 0; i < 10; i++) { const q = lerp2(pts[(i % 8)], pts[(i + 1) % 8], 0.5); ctx.beginPath(); ctx.moveTo(q[0], q[1]); ctx.lineTo(q[0] + (q[0]) * 0.12, q[1] + q[1] * 0.12); ctx.stroke(); } }
  // the folded wing casts a soft shadow onto the body
  if (p.wings[0].fold > 0.45 && !o.mirror) wingShadow(ctx, gN, pts, (p.wings[0].fold - 0.45) / 0.55);
  // near wing
  ghosts(0, 1, false);
  PAPER_WING = !o.mirror; drawWing(ctx, gN, false, wet, p.wings[0].fold); PAPER_WING = false;
  // scapulars: the mantle feathers drape over the top of the folded wing, fading out
  if (p.wings[0].fold > 0.6) {
    const s1 = R(10, -13), s2 = R(-6, -12), mx = (s1[0] + s2[0]) / 2, my = (s1[1] + s2[1]) / 2 + 1, a = (p.wings[0].fold - 0.6) / 0.4;
    ctx.save(); ctx.translate(mx, my); ctx.rotate(p.ba - 0.05); ctx.scale(1, 0.42);
    const sg = ctx.createRadialGradient(0, -3, 1, 0, 0, 12); sg.addColorStop(0, shade(BC.back, 0.04 - wet * 0.3, 0.85 * a)); sg.addColorStop(0.6, shade(BC.back, -wet * 0.3, 0.55 * a)); sg.addColorStop(1, shade(BC.back, -wet * 0.3, 0));
    ctx.fillStyle = sg; ctx.beginPath(); ctx.arc(0, 0, 12, 0, TAU); ctx.fill(); ctx.restore();
  }
  // neck & head
  drawHead(ctx, p, R, k, wet);
  ctx.restore(); BA = 1;
}
function drawHead(ctx, p, R, k, wet) {
  const H = p.head, ha = p.ha, hf = p.hf, yaw = p.yaw || 0;
  const ch = Math.cos(ha), sh = Math.sin(ha);
  const HS = 0.86, sx = hf * (1 - 0.4 * yaw) * HS;
  const Hp = (x, y) => { const xx = x * sx; y *= HS; return [H.x + xx * ch - y * sh, H.y + xx * sh + y * ch]; };
  // neck
  const nb = R(6 * k, -15 * k), nf = R(21 * k, -4 * k), nape = Hp(-9.5, -1), chin = Hp(3, 8.5);
  const neckG = ctx.createLinearGradient(nb[0], nb[1], nf[0], nf[1]); neckG.addColorStop(0, shade(BC.back, -wet * 0.3)); neckG.addColorStop(1, shade(BC.breast, -wet * 0.3));
  ctx.fillStyle = neckG; ctx.beginPath(); ctx.moveTo(nb[0], nb[1]);
  const midB = [(nb[0] + nape[0]) / 2 - 2, (nb[1] + nape[1]) / 2 - 1], midF = [(nf[0] + chin[0]) / 2 + 2, (nf[1] + chin[1]) / 2 + 1];
  ctx.quadraticCurveTo(midB[0], midB[1], nape[0], nape[1]); ctx.lineTo(Hp(0, 0)[0], Hp(0, 0)[1]); ctx.lineTo(chin[0], chin[1]); ctx.quadraticCurveTo(midF[0], midF[1], nf[0], nf[1]); ctx.closePath(); ctx.fill();
  // necklace
  const n1 = lerp2(nape, nb, 0.45), n2 = lerp2(chin, nf, 0.5);
  ctx.strokeStyle = shade(BC.mask, 0, 0.85); ctx.lineWidth = 2.4; ctx.beginPath(); ctx.moveTo(n1[0], n1[1]); ctx.quadraticCurveTo((n1[0] + n2[0]) / 2 + 2, (n1[1] + n2[1]) / 2 + 3, n2[0], n2[1]); ctx.stroke();
  ctx.save(); ctx.translate(H.x, H.y); ctx.rotate(ha); ctx.scale(sx, HS);
  // crest feathers
  const cr = clamp(p.crest);
  for (let i = 0; i < 6; i++) {
    const u = i / 5; const bx = -1 - u * 8, by = -11 + u * 2.5;
    const a = lerp(PI - 0.22 - u * 0.1, -PI / 2 - 0.55 - u * 0.35, cr) + p.crestWob * (0.5 + u);
    const len = (9 + (1 - Math.abs(u - 0.4)) * 6) * (0.9 + cr * 0.25);
    const tx = bx + Math.cos(a) * len, ty = by + Math.sin(a) * len;
    ctx.fillStyle = shade(i % 2 ? BC.crown : BC.cheek, (i === 0 ? 0.1 : -0.05) - wet * 0.3);
    ctx.beginPath(); ctx.moveTo(bx - 2.6, by + 1.5); ctx.quadraticCurveTo(bx + Math.cos(a) * len * 0.5 - 1.5, by + Math.sin(a) * len * 0.5 - 1, tx, ty); ctx.quadraticCurveTo(bx + Math.cos(a) * len * 0.5 + 1.8, by + Math.sin(a) * len * 0.5 + 1.2, bx + 2.6, by + 1); ctx.fill();
  }
  // head shape
  const hp = [[8, -4.4], [5, -9.2], [-2, -11.6], [-9, -9], [-11.4, -2], [-9.5, 5], [-2, 8.6], [6, 6.4], [8.6, 3.2]];
  ctx.beginPath(); pathClosed(ctx, hp, 0.95); paperSh(ctx, 0.3);
  const hg = ctx.createLinearGradient(0, -12, 0, 9); hg.addColorStop(0, shade(BC.crown, 0.04 - wet * 0.3)); hg.addColorStop(0.5, shade(BC.cheek, -wet * 0.3)); hg.addColorStop(0.78, shade(BC.cheek, 0.12 - wet * 0.3)); hg.addColorStop(1, shade(BC.throat, -wet * 0.3));
  ctx.fillStyle = hg; ctx.fill(); paperSh(ctx, 0);
  ctx.save(); ctx.clip();
  // soft pale throat
  const tg = ctx.createRadialGradient(3, 8, 0.5, 3, 8, 8); tg.addColorStop(0, shade(BC.throat, 0.15 - wet * 0.3, 0.95)); tg.addColorStop(1, shade(BC.throat, -wet * 0.3, 0)); ctx.fillStyle = tg; ctx.fillRect(-12, -2, 24, 14);
  // feather texture on head
  ctx.strokeStyle = 'rgba(10,25,80,0.13)'; ctx.lineWidth = 0.5; if (!STORY.on) for (let i = 0; i < 7; i++) { ctx.beginPath(); ctx.arc(-7 + i * 2.2, -6.5 + (i % 2) * 1.5, 1.6, 0.4, 2.7); ctx.stroke(); }
  // lores & eye-line (narrow dark mask)
  ctx.fillStyle = BC.mask; ctx.beginPath(); ctx.moveTo(9, -4.2); ctx.lineTo(9, 1.6); ctx.quadraticCurveTo(5, 1.8, 2.6, 1.6); ctx.quadraticCurveTo(-3, 1.2, -8.6, -1.2); ctx.quadraticCurveTo(-4, -3.0, 0.5, -4.0); ctx.quadraticCurveTo(5, -4.8, 9, -4.2); ctx.fill();
  const mg = ctx.createLinearGradient(-9, 0, 0, 0); mg.addColorStop(0, 'rgba(10,13,22,0)'); mg.addColorStop(1, 'rgba(10,13,22,0)'); ctx.fillStyle = mg;
  // pale brow fleck & sub-eye mark
  ctx.strokeStyle = 'rgba(225,236,255,0.85)'; ctx.lineWidth = 1; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(0, -5.8); ctx.quadraticCurveTo(2.6, -6.7, 5, -6.0); ctx.stroke();
  ctx.lineWidth = 0.8; ctx.strokeStyle = 'rgba(200,220,250,0.5)'; ctx.beginPath(); ctx.moveTo(0.5, 2.6); ctx.quadraticCurveTo(2.5, 3.0, 4.2, 2.6); ctx.stroke();
  // fine crown and cheek feathering
  ctx.lineWidth = 0.28; if (!STORY.on) for (let i = 0; i < 26; i++) { const u = (i * 0.618) % 1, v = (i * 0.383) % 1; const x = -9 + u * 15, y = -10 + v * 9; ctx.strokeStyle = y < -5 ? 'rgba(190,215,255,0.22)' : 'rgba(20,40,110,0.18)'; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - 2.2, y + 0.5); ctx.stroke(); }
  // crown sheen
  if (!STORY.on) { ctx.fillStyle = `rgba(160,200,255,${0.2 * (1 - wet)})`; ctx.beginPath(); ctx.ellipse(-2, -9.6, 6, 2.2, -0.2, 0, TAU); ctx.fill(); }
  ctx.restore();
  // eye: dark iris, narrow pale ring
  const ex = 1.7 + yaw * 3.2, ey = -1.2, er = 2.55;
  const blink = clamp(p.lid);
  ctx.fillStyle = `rgba(150,175,215,${0.9 * (1 - blink * 0.9)})`; ctx.beginPath(); ctx.arc(ex, ey, er + 0.6, 0, TAU); ctx.fill(); // the pale eye-ring hides under closed lids
  ctx.save(); ctx.beginPath(); ctx.arc(ex, ey, er, 0, TAU); ctx.clip();
  const ig = ctx.createRadialGradient(ex - 0.5, ey - 0.6, 0.3, ex, ey, er); ig.addColorStop(0, '#5a3a26'); ig.addColorStop(0.55, BC.iris); ig.addColorStop(1, '#0d0806'); ctx.fillStyle = ig; ctx.fillRect(ex - 4, ey - 4, 8, 8);
  const px = ex + p.look[0] * 0.7 * sign(sx), py = ey + p.look[1] * 0.6;
  ctx.fillStyle = '#020203'; ctx.beginPath(); ctx.arc(clamp(px, ex - 0.9, ex + 0.9), py, 1.0 + p.pupil * 0.75, 0, TAU); ctx.fill();
  if (p.nict > 0.02) { ctx.fillStyle = 'rgba(200,212,225,0.85)'; ctx.fillRect(ex + er - p.nict * er * 2.2, ey - er, er * 2.2, er * 2); }
  if (blink > 0.01) { // curved lids: the upper one does most of the closing
    const h = er * 2 + 2, yu = ey - er - 1 + h * blink * 0.62, yl = ey + er + 1 - h * blink * 0.4, x0 = ex - er - 1, x1 = ex + er + 1;
    ctx.fillStyle = '#2a3a66'; ctx.beginPath(); ctx.moveTo(x0, ey - er - 1); ctx.lineTo(x1, ey - er - 1); ctx.lineTo(x1, yu - 0.5); ctx.quadraticCurveTo(ex, yu + 1.3, x0, yu - 0.5); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#34477a'; ctx.beginPath(); ctx.moveTo(x0, ey + er + 1); ctx.lineTo(x1, ey + er + 1); ctx.lineTo(x1, yl + 0.4); ctx.quadraticCurveTo(ex, yl - 1, x0, yl + 0.4); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(160,185,225,0.6)'; ctx.lineWidth = 0.35; ctx.beginPath(); ctx.moveTo(x1, yu - 0.5); ctx.quadraticCurveTo(ex, yu + 1.3, x0, yu - 0.5); ctx.stroke();
  }
  ctx.restore();
  // far eye (when glancing toward viewer)
  if (yaw > 0.25) { const a = smoothstep(0.25, 0.55, yaw); ctx.globalAlpha = (a) * BA; ctx.fillStyle = 'rgba(150,175,215,0.9)'; ctx.beginPath(); ctx.arc(9.4, -1.8, 1.9, 0, TAU); ctx.fill(); ctx.fillStyle = '#140c08'; ctx.beginPath(); ctx.arc(9.4, -1.8, 1.45, 0, TAU); ctx.fill(); ctx.globalAlpha = BA; }
  // beak
  drawBeak(ctx, p, yaw);
  ctx.restore();
  // eye highlight in world-consistent direction (unrotated)
  const eW = (() => { const xx = ex * sx, yy = ey * HS; return [H.x + xx * ch - yy * sh, H.y + xx * sh + yy * ch]; })();
  if (blink < 0.6) { ctx.fillStyle = 'rgba(255,255,255,0.92)'; ctx.beginPath(); ctx.arc(eW[0] - 0.55, eW[1] - 0.65, 0.62, 0, TAU); ctx.fill(); ctx.fillStyle = 'rgba(255,255,255,0.3)'; ctx.beginPath(); ctx.arc(eW[0] + 0.6, eW[1] + 0.6, 0.35, 0, TAU); ctx.fill(); }
  p.eyeW = eW;
}
function drawBeak(ctx, p, yaw) {
  const o = clamp(p.beak), L = (1 - yaw * 0.72) * (1 - (p.tuck || 0) * 0.75);
  const hx = 8.4, hy = 0.5;
  ctx.save(); ctx.translate(hx, hy);
  // open beak: only the corner of the mouth (gape) is solid; the rest of the gap is open air
  if (o > 0.04) {
    const ua = -o * 0.13, la = o * 0.55, d = 4.5 * L + o * 2;
    const g0 = ctx.createRadialGradient(0, 0.8, 0.2, 0, 0.8, d); g0.addColorStop(0, 'rgba(58,30,36,0.95)'); g0.addColorStop(0.6, 'rgba(58,30,36,0.8)'); g0.addColorStop(1, 'rgba(58,30,36,0)');
    ctx.fillStyle = g0; ctx.beginPath(); ctx.moveTo(-0.6, 0.6); ctx.lineTo(Math.cos(ua) * d, Math.sin(ua) * d + 0.5); ctx.lineTo(Math.cos(la) * d, Math.sin(la) * d + 1.4); ctx.closePath(); ctx.fill();
    if (o > 0.25) { // slim tongue resting along the lower mandible
      ctx.save(); ctx.rotate(la * 0.8); ctx.fillStyle = '#b06a72';
      ctx.beginPath(); ctx.moveTo(0.5, 0.6); ctx.quadraticCurveTo(4 * L, -0.4 - o * 0.6, 8.5 * L, 0.5); ctx.quadraticCurveTo(4 * L, 1.4, 0.5, 1.5); ctx.closePath(); ctx.fill(); ctx.restore();
    }
  }
  // lower mandible
  ctx.save(); ctx.rotate(o * 0.55);
  ctx.fillStyle = '#121418'; ctx.beginPath(); ctx.moveTo(0.3, 0.9); ctx.lineTo(8 * L, 1.4); ctx.lineTo(17.4 * L, 1.5); ctx.quadraticCurveTo(12 * L, 3.4, 0.5, 4.4 + yaw * 0.6); ctx.closePath(); ctx.fill();
  ctx.restore();
  // upper mandible
  ctx.save(); ctx.rotate(-o * 0.13);
  const ug = ctx.createLinearGradient(0, -4.6, 0, 1); ug.addColorStop(0, '#3a3f4a'); ug.addColorStop(0.35, BC.beak); ug.addColorStop(1, '#0c0d10'); ctx.fillStyle = ug;
  ctx.beginPath(); ctx.moveTo(0, -4.6 - yaw * 0.6); ctx.quadraticCurveTo(9 * L, -4.2, 16 * L, -1.5); ctx.quadraticCurveTo(19.6 * L, 0, 19.2 * L, 1.4); ctx.quadraticCurveTo(15 * L, 0.6, 6 * L, 0.8); ctx.lineTo(0, 0.9); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(150,160,180,0.35)'; ctx.lineWidth = 0.5; ctx.beginPath(); ctx.moveTo(1, -4.1); ctx.quadraticCurveTo(9 * L, -3.8, 15.5 * L, -1.4); ctx.stroke();
  // nasal bristles
  ctx.strokeStyle = 'rgba(10,12,18,0.9)'; ctx.lineWidth = 0.7; for (let i = 0; i < 5; i++) { ctx.beginPath(); ctx.moveTo(-1.2, -3.8 + i * 0.7); ctx.lineTo(4.5 + i * 0.3, -3.2 + i * 0.55); ctx.stroke(); }
  ctx.restore();
  ctx.restore();
}
function drawBirdShadow(ctx, x, y, h, size = 1) {
  const k = clamp(1 - h / 260); if (k <= 0) return;
  const rx = 24 * size * (1 + h / 200), ry = 4.5 * size;
  const g = ctx.createRadialGradient(x, y, 0, x, y, rx); g.addColorStop(0, `rgba(10,14,8,${0.35 * k * W.light})`); g.addColorStop(1, 'rgba(10,14,8,0)');
  ctx.save(); ctx.translate(x, y); ctx.scale(1, ry / rx); ctx.translate(-x, -y); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, rx, 0, TAU); ctx.fill(); ctx.restore();
}
