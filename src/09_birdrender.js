// ---------- bird rendering: a paper puppet of a few bold cut pieces ----------
// The jay is cut from about nine sheets of flat card, as in a picture book: a body with a pale belly on one curved seam;
// a head with a three-lobed crest, a pale face and one plum band for the mask and necklace; a ringed eye; a two-piece
// beak; a wing of three stacked cards (coverts, barred secondaries, primaries with a scalloped pale edge); a tail of two
// barred cards; and a leg as one tapered strip with three toe nubs. No gradients, glints, scutes or feather texture.
// The colours below are the cards' source colours: the storybook prints animals through pastelStr, which lifts every
// colour toward cream and softens near-blacks toward plum, and these land on the intended card colours after it
// (body #4f7fe0, belly #c9d6ee, crest #3d73f4, mask #3b3550, coverts #6aa6ff, secondaries #2c62d8, primaries #323a8a...).
const BC = {
  back: '#2d68dd', body: '#2d68dd', breast: '#2d68dd', belly: '#bfd0ee', vent: '#bfd0ee',
  crown: '#185af5', cheek: '#2d68dd', throat: '#d4e1f5', mask: '#0c0a24', beak: '#291932', beakLo: '#40304f', leg: '#3c324f',
  iris: '#281c4c', ring: '#ebf2ff', covert: '#4e97ff', covLit: '#4e97ff', bar: '#000034', sec: '#0446d5', prim: '#001486', tip: '#ebf2ff', tail: '#1955d9',
  under: '#9aaacd', gape: '#f0cb64', mouth: '#973c56',
};
const B_SCALE = 1.12;
// body outline in body frame (x fwd, y down)
const BODY_PTS = [[17, -11], [24, 1], [13, 14.5], [-9, 14], [-21, 7], [-27, -1], [-13, -13], [5, -15.5]];
// how young the bird being drawn is (1: just fledged, 0: grown). A young bird is drawn smaller (withBird sets BS)
const juvK = () => clamp((1 - BS / B_SCALE) / 0.26);
let B_WET = 0; // the drawn bird's wetness: its cards print a little darker
const bcol = (key, k = 0) => (k || B_WET) ? shade(BC[key], k - B_WET * 0.25) : BC[key];

// ---- the wing: a 3D skeleton (shoulder, elbow, wrist, tip and the feathers' directions), drawn as three cards ----
const WING_NP = 5, WING_NS = 5; // feather rays per card: the cards' outlines run through their bases and tips
function wingGeom(w, side, ba) {
  const fold = clamp(w.fold), th = lerp(w.flap, -PI / 2 + 0.12, fold), sw = w.sweep || 0;
  // a card is never seen edge-on: at mid-stroke the wing keeps a third of its depth and turns over in one frame
  const s0 = Math.sin(th), sy = (s0 < 0 ? -1 : 1) * Math.max(Math.abs(s0), 0.34);
  const U0 = [0, sy, side * Math.cos(th)], V0 = [1, 0, 0];
  const cs = Math.cos(sw), sn = Math.sin(sw);
  const U = [U0[0] * cs + V0[0] * sn, U0[1] * cs, U0[2] * cs], V = [V0[0] * cs - U0[0] * sn, -U0[1] * sn, -U0[2] * sn];
  const nz = U[0] * V[1] - U[1] * V[0], dorsal = (side > 0 ? nz : -nz) >= 0;
  const d = (phi) => { const c = Math.cos(phi), s = Math.sin(phi); return [U[0] * c + V[0] * s, U[1] * c + V[1] * s, U[2] * c + V[2] * s]; };
  const cb = Math.cos(ba), sb = Math.sin(ba);
  const P = (p) => { const x = p[0], y = -p[1]; return [x * cb - y * sb, x * sb + y * cb]; };
  const add = (a, b, k) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
  const droop = w.droop || 0, out = w.out || 0, spread = w.spread === undefined ? 1 : w.spread;
  const S = [6 - out * 2, 9.5 - droop * 3 + out * 2, side * 7];
  const ph1 = lerp(-0.15, -1.37, fold), ph2 = lerp(0.12, 1.12, fold), ph3 = lerp(-0.1 - droop * 0.2, -PI / 2 - 0.06 + droop * 0.15, fold);
  const E = add(S, d(ph1), 13), Wr = add(E, d(ph2), 18), T = add(Wr, d(ph3), 15);
  // primaries fan from the hand (inner -> outer), secondaries hang from the forearm (wrist -> elbow)
  const pb = [], pt = [], sbs = [], sts = [];
  for (let k = 0; k < WING_NP; k++) {
    const u = k / (WING_NP - 1), base = add(Wr, d(ph3), 15 * (0.15 + 0.85 * u));
    const phE = lerp(-1.65, -0.2, Math.pow(u, 0.9) * spread + (1 - spread) * 0.15);
    const len = lerp(27, 35, Math.sin(u * PI * 0.85)) * (k === WING_NP - 1 ? 0.85 : 1);
    pb.push(P(base)); pt.push(P(add(base, d(lerp(phE + ph3 + 0.1, -PI / 2 + 0.16 - u * 0.3, fold)), len))); /* folded, the primaries still fan a little: a card, not a sliver */
  }
  for (let k = 0; k < WING_NS; k++) {
    const u = k / (WING_NS - 1), base = add(Wr, d(ph2 + PI), 18 * (0.05 + 0.9 * u));
    const phi = lerp(-1.62 + u * 0.12, -PI / 2 + 0.18 - u * 0.04, fold), a = lerp(phi + (ph2 - 0.12), phi, fold);
    sbs.push(P(base)); sts.push(P(add(base, d(a), 23 - u * 2)));
  }
  // the coverts: a rounded card along the arm's leading edge
  const lead = [S, E, Wr, add(Wr, d(ph3), 8)];
  const trail = [add(S, d(lerp(-1.6, -PI / 2 + 0.2, fold) + lerp(ph1, 0, fold) * 0.5), 9), add(E, d(lerp(ph2 - 1.55, -PI / 2 + 0.25, fold)), 11), add(Wr, d(lerp(ph3 - 1.3, -PI / 2, fold)), 11), add(Wr, d(ph3), 10)];
  const band = hull2(lead.map(P).concat(trail.map(P))); // (its hull: a folded arm zigzags, and the card must not)
  return { pb, pt, sb: sbs, st: sts, band, dorsal };
}
function hull2(P) { // convex hull of 2D points, in order round (monotone chain)
  const p = P.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]), cr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]), lo = [], up = [];
  for (const q of p) { while (lo.length > 1 && cr(lo[lo.length - 2], lo[lo.length - 1], q) <= 0) lo.pop(); lo.push(q); }
  for (let i = p.length - 1; i >= 0; i--) { const q = p[i]; while (up.length > 1 && cr(up[up.length - 2], up[up.length - 1], q) <= 0) up.pop(); up.push(q); }
  lo.pop(); up.pop(); return lo.concat(up);
}
const bLerp2 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
// a card's free edge, scalloped: one rounded lobe per feather ray, cut in between. f: how far along the rays it runs
function scallopEdge(ctx, B, Tp, f, bulge, from, to) {
  const n = B.length, step = to > from ? 1 : -1, at = (k, t) => bLerp2(B[k], Tp[k], t);
  const notch = k => bLerp2(bLerp2(at(k, f), at(k + step, f), 0.5), bLerp2(B[k], B[k + step], 0.5), 0.1);
  ctx.lineTo(...at(from, f * 0.93));
  for (let k = from; k !== to + step; k += step) {
    const tip = at(k, f), dx = Tp[k][0] - B[k][0], dy = Tp[k][1] - B[k][1], l = Math.hypot(dx, dy) || 1;
    const end = k === to ? at(k, f * 0.93) : notch(k);
    ctx.quadraticCurveTo(tip[0] + dx / l * bulge, tip[1] + dy / l * bulge, end[0], end[1]);
  }
}
function cardPath(ctx, B, Tp, f, bulge) { // bases along the bone (first to last), then the free edge back
  const n = B.length; ctx.beginPath(); ctx.moveTo(B[0][0], B[0][1]); for (let k = 1; k < n; k++) ctx.lineTo(B[k][0], B[k][1]);
  scallopEdge(ctx, B, Tp, f, bulge, n - 1, 0); ctx.closePath();
}
function drawWing(ctx, g, isFar, near) {
  const dk = isFar ? -0.3 : 0, sh = d => { if (near) paperSh(ctx, d); }, un = () => { if (near) paperSh(ctx, 0); };
  if (g.dorsal) {
    // primaries: a dark card with a pale scalloped edge
    cardPath(ctx, g.pb, g.pt, 1, 2.2); sh(0.22); ctx.fillStyle = bcol('tip', dk * 0.6); ctx.fill(); un();
    cardPath(ctx, g.pb, g.pt, 0.84, 1.8); ctx.fillStyle = bcol('prim', dk); ctx.fill();
    // secondaries, with four bold dark bars across them
    cardPath(ctx, g.sb, g.st, 1, 1.6); sh(0.22); ctx.fillStyle = bcol('sec', dk); ctx.fill(); un();
    ctx.fillStyle = bcol('bar', dk); ctx.beginPath();
    for (const f of [0.4, 0.55, 0.7, 0.85]) { const n = g.sb.length; ctx.moveTo(...bLerp2(g.sb[0], g.st[0], f)); for (let k = 1; k < n; k++) ctx.lineTo(...bLerp2(g.sb[k], g.st[k], f)); for (let k = n - 1; k >= 0; k--) ctx.lineTo(...bLerp2(g.sb[k], g.st[k], f + 0.075)); ctx.closePath(); }
    ctx.fill();
    // coverts on top
    ctx.beginPath(); pathClosed(ctx, g.band, 0.7); sh(0.25); ctx.fillStyle = bcol('covLit', dk); ctx.fill(); un();
  } else { // the underside: pale grey-blue cards
    cardPath(ctx, g.sb, g.st, 1, 1.6); sh(0.2); ctx.fillStyle = bcol('under', dk); ctx.fill(); un();
    cardPath(ctx, g.pb, g.pt, 1, 2.2); sh(0.2); ctx.fillStyle = bcol('under', dk - 0.12); ctx.fill(); un();
    ctx.beginPath(); pathClosed(ctx, g.band, 0.7); sh(0.22); ctx.fillStyle = bcol('belly', dk); ctx.fill(); un();
  }
}
// ---- the tail: two long cards, each with three bold bars; the one behind has a pale tip that shows when it fans ----
function drawTail(ctx, p, jk) {
  const base = p.tailB, a0 = p.ba + p.tail.a + PI, sp = p.tail.spread, len = 47 * p.tail.len * (1 - 0.4 * jk);
  for (const back of [true, false]) {
    const a = a0 + (back ? 0.06 + sp * 0.32 : -sp * 0.1), c = Math.cos(a), s = Math.sin(a), px = -s, py = c;
    const o = back ? 1 + sp * 2 : -sp, bx = base[0] + px * o, by = base[1] + py * o, w0 = 4.4, w1 = 6.2;
    const at = (t, side) => { const w = lerp(w0, w1, t) * side; return [bx + c * len * t + px * w, by + s * len * t + py * w]; };
    const end = [bx + c * (len + 3.5), by + s * (len + 3.5)];
    const outline = t0 => { ctx.beginPath(); ctx.moveTo(...at(t0, 1)); ctx.lineTo(...at(1, 1)); ctx.quadraticCurveTo(end[0] + px * w1 * 0.9, end[1] + py * w1 * 0.9, end[0], end[1]); ctx.quadraticCurveTo(end[0] - px * w1 * 0.9, end[1] - py * w1 * 0.9, ...at(1, -1)); ctx.lineTo(...at(t0, -1)); ctx.closePath(); };
    outline(0); if (!back) paperSh(ctx, 0.2); ctx.fillStyle = bcol('tail', back ? -0.14 : 0); ctx.fill(); if (!back) paperSh(ctx, 0);
    if (back) { outline(0.9); ctx.fillStyle = bcol('tip'); ctx.fill(); }
    ctx.fillStyle = bcol('bar', back ? -0.1 : 0); ctx.beginPath();
    for (const t of [0.5, 0.64, 0.78]) { const t1 = t + 0.06, m0 = [bx + c * (len * t + 1.4), by + s * (len * t + 1.4)], m1 = [bx + c * (len * t1 + 1.4), by + s * (len * t1 + 1.4)]; /* a bar bows toward the tip, as on a jay's tail */
      ctx.moveTo(...at(t, 1)); ctx.lineTo(...m0); ctx.lineTo(...at(t, -1)); ctx.lineTo(...at(t1, -1)); ctx.lineTo(...m1); ctx.lineTo(...at(t1, 1)); ctx.closePath(); }
    ctx.fill();
  }
}
// ---- the legs ----
function legIK(hip, foot, a, b) {
  let dx = foot[0] - hip[0], dy = foot[1] - hip[1]; let d = Math.hypot(dx, dy);
  const dm = Math.min(d, a + b - 0.01), ang = Math.atan2(dy, dx);
  const cosA = clamp((a * a + dm * dm - b * b) / (2 * a * dm), -1, 1); const A = Math.acos(cosA);
  const j1 = [hip[0] + Math.cos(ang + A) * a, hip[1] + Math.sin(ang + A) * a]; // knee forward
  return { j: j1, f: d > a + b ? [hip[0] + Math.cos(ang) * (a + b - 0.01), hip[1] + Math.sin(ang) * (a + b - 0.01)] : foot };
}
function drawLeg(ctx, p, L, isFar) {
  const ik = legIK(L.hip, L.foot, 15, 17); const j = ik.j, f = ik.f;
  // the feathered thigh, a rounded flap of the body's card
  ctx.fillStyle = bcol('body', isFar ? -0.3 : -0.1);
  ctx.beginPath(); ctx.moveTo(L.hip[0] - 6.5, L.hip[1] - 2); ctx.quadraticCurveTo(j[0] - 3.5, j[1] - 6, j[0] - 1.5, j[1] + 2); ctx.lineTo(j[0] + 3, j[1] - 0.5); ctx.quadraticCurveTo(L.hip[0] + 6.5, L.hip[1], L.hip[0] + 5.5, L.hip[1] - 3); ctx.fill();
  // the shank: one tapered strip, thick enough that its cut edge never reads as an outline; then three round toe nubs
  const lc = bcol('leg', isFar ? -0.25 : 0), dx = f[0] - j[0], dy = f[1] - j[1], dl = Math.hypot(dx, dy) || 1, nx = -dy / dl, ny = dx / dl;
  const w0 = isFar ? 1.6 : 1.85, w1 = isFar ? 1.3 : 1.5;
  ctx.fillStyle = lc; ctx.beginPath(); ctx.moveTo(j[0] + nx * w0, j[1] + ny * w0); ctx.lineTo(f[0] + nx * w1, f[1] + ny * w1); ctx.lineTo(f[0] - nx * w1, f[1] - ny * w1); ctx.lineTo(j[0] - nx * w0, j[1] - ny * w0); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.arc(j[0], j[1], w0, 0, TAU); ctx.fill();
  const c = L.curl, lift = L.lift || 0, tk = L.tuck || 0, tl = 1 - tk * 0.5, tb = tk * 2.4; // tucked in flight: toes fold back
  ctx.strokeStyle = lc; ctx.lineWidth = isFar ? 2.4 : 2.8; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.beginPath();
  const toe = (len, a0, back) => { // two joints, curling round a perch
    let ang = a0, x = f[0], y = f[1]; ctx.moveTo(x, y);
    for (let q = 0; q < 2; q++) { ang += (back ? -1 : 1) * c * (0.6 + q * 0.35); x += Math.cos(ang) * len * (q ? 0.42 : 0.58); y += Math.sin(ang) * len * (q ? 0.42 : 0.58) + (back ? 0 : lift * 0.5); ctx.lineTo(x, y); }
  };
  toe(9 * tl, 0.04 + tb, false);           // the long front toe
  if (!isFar) toe(6.5 * tl, 0.3 + tb, false); // the near front toe
  if (tk < 0.5) toe(6, PI - 0.1, true);    // the hind toe
  ctx.stroke();
}
// ---- the whole bird ----
function drawBird(ctx, p, o = {}) {
  ctx.save();
  const sq = p.squash === undefined ? 1 : p.squash;
  ctx.translate(p.cx, p.cy - (1 - sq) * 6); // turning round: the card is lifted a little as it flips
  if (o.mirror) ctx.scale(1, -1);
  ctx.scale(p.F * sq * BS, BS);
  B_WET = p.wet || 0; const fl = p.fluff, br = p.breath, jk = juvK();
  const cb = Math.cos(p.ba), sb = Math.sin(p.ba);
  const R = (x, y) => [x * cb - y * sb, x * sb + y * cb];
  p.tailB = R(-23, -1);
  const gN = wingGeom(p.wings[0], 1, p.ba), gF = wingGeom(p.wings[1], -1, p.ba);
  drawWing(ctx, gF, true, false);
  drawLeg(ctx, p, p.legs[0], true);
  drawTail(ctx, p, jk);
  drawLeg(ctx, p, p.legs[1], false);
  // body, and the pale belly below one curved seam
  const k = 1 + fl * 0.13 + br * 0.025, sl = p.sleek || 0, kx = 1 + sl * 0.05, ky = 1 - sl * 0.09; // in flight the plumage is pressed flat and the body streamlines
  const pts = BODY_PTS.map(([x, y], i) => { const kk = k + (i === 1 || i === 2 ? fl * 0.05 : 0); return R(x * kk * kx, (y * kk + (y > 0 ? fl * 1.5 : 0)) * ky); });
  ctx.beginPath(); pathClosed(ctx, pts, 1); ctx.fillStyle = bcol('body'); ctx.fill();
  ctx.save(); ctx.clip();
  const Q = (x, y) => R(x * k * kx, (y * k + (y > 0 ? fl * 1.5 : 0)) * ky);
  ctx.beginPath(); ctx.moveTo(...Q(30, -14)); ctx.quadraticCurveTo(...Q(3, 7), ...Q(-30, 9)); ctx.lineTo(...Q(-30, 30)); ctx.lineTo(...Q(30, 30)); ctx.closePath(); ctx.fillStyle = bcol('belly'); ctx.fill();
  ctx.restore();
  if (jk > 0.15) { // a fledgling's fluffy belly: three soft scallops along its edge
    const r = 3.4 * Math.min(1, (jk - 0.15) * 3); ctx.fillStyle = bcol('belly'); ctx.beginPath();
    for (const [x, y] of [[9, 12.6], [1, 14.2], [-7, 13.6]]) { const q = Q(x, y); ctx.moveTo(q[0] + r, q[1]); ctx.arc(q[0], q[1], r, 0, TAU); }
    ctx.fill();
  }
  // near wing
  drawWing(ctx, gN, false, !o.mirror);
  // neck & head
  drawHead(ctx, p, R, k, jk);
  ctx.restore(); B_WET = 0;
}
function drawHead(ctx, p, R, k, jk) {
  const H = p.head, ha = p.ha, hf = p.hf, yaw = p.yaw || 0;
  const ch = Math.cos(ha), sh = Math.sin(ha);
  const HS = 0.86 * (1 + 0.15 * jk), sx = hf * (1 - 0.4 * yaw) * HS; // a fledgling's head is big for its body
  const Hp = (x, y) => { const xx = x * sx; y *= HS; return [H.x + xx * ch - y * sh, H.y + xx * sh + y * ch]; };
  // neck: the body's colour behind, the pale throat in front
  const nb = R(6 * k, -15 * k), nf = R(21 * k, -4 * k), nape = Hp(-9.5, -1), chin = Hp(3, 8.5);
  const midB = [(nb[0] + nape[0]) / 2 - 2, (nb[1] + nape[1]) / 2 - 1], midF = [(nf[0] + chin[0]) / 2 + 2, (nf[1] + chin[1]) / 2 + 1];
  ctx.fillStyle = bcol('body'); ctx.beginPath(); ctx.moveTo(nb[0], nb[1]);
  ctx.quadraticCurveTo(midB[0], midB[1], nape[0], nape[1]); ctx.lineTo(...Hp(0, 0)); ctx.lineTo(chin[0], chin[1]); ctx.quadraticCurveTo(midF[0], midF[1], nf[0], nf[1]); ctx.closePath(); ctx.fill();
  // the pale throat runs down into the pale belly: its back edge carries on the belly's seam (its foot is hidden in the belly)
  // (a head looking back over its shoulder still has its throat at the front of the neck)
  const cF = hf < 0 ? Hp(-3, 8.5) : chin, mF = hf < 0 ? [(nf[0] + cF[0]) / 2 + 2, (nf[1] + cF[1]) / 2 + 1] : midF;
  const th = Hp(-7 * hf, 5), s0 = R(13 * k, 2 * k), s1 = R(20 * k, 2 * k), sc = R(8 * k, -8 * k);
  ctx.fillStyle = bcol('belly'); ctx.beginPath(); ctx.moveTo(cF[0], cF[1]); ctx.quadraticCurveTo(mF[0], mF[1], nf[0], nf[1]); ctx.lineTo(s1[0], s1[1]); ctx.lineTo(s0[0], s0[1]); ctx.quadraticCurveTo(sc[0], sc[1], th[0], th[1]); ctx.closePath(); ctx.fill();
  ctx.save(); ctx.translate(H.x, H.y); ctx.rotate(ha); ctx.scale(sx, HS);
  // the crest: three lobes, behind the head card; a fledgling's is a stub
  const cr = clamp(p.crest), cl = 1 - 0.55 * jk; ctx.fillStyle = bcol('crown');
  for (let i = 0; i < 3; i++) {
    const u = i / 2, bx = 1 - u * 7.5, by = -9.6 + u * 2;
    const a = lerp(PI - 0.28 - u * 0.12, -PI / 2 - 0.4 - u * 0.45, cr) + p.crestWob * (0.5 + u);
    const len = (10 + (1 - Math.abs(u - 0.35)) * 6) * (0.9 + cr * 0.3) * cl, ca = Math.cos(a), sa = Math.sin(a);
    const tx = bx + ca * len, ty = by + sa * len, nx = -sa, ny = ca, w = 3.4;
    ctx.beginPath(); ctx.moveTo(bx + nx * w, by + ny * w);
    ctx.quadraticCurveTo(bx + ca * len * 0.62 + nx * w * 1.05, by + sa * len * 0.62 + ny * w * 1.05, tx, ty);
    ctx.quadraticCurveTo(bx + ca * len * 0.55 - nx * w * 0.8, by + sa * len * 0.55 - ny * w * 0.8, bx - nx * w, by - ny * w); ctx.closePath(); ctx.fill();
  }
  // the head card, the pale face, and the plum band that is the mask and the necklace in one
  const hp = [[8, -4.4], [5, -9.2], [-2, -11.6], [-9, -9], [-11.4, -2], [-9.5, 5], [-2, 8.6], [6, 6.4], [8.6, 3.2]];
  ctx.beginPath(); pathClosed(ctx, hp, 0.95); paperSh(ctx, 0.3); ctx.fillStyle = bcol('crown'); ctx.fill(); paperSh(ctx, 0);
  ctx.save(); ctx.clip();
  ctx.fillStyle = bcol('throat'); ctx.beginPath(); ctx.moveTo(12, -2); ctx.lineTo(-7, -1); ctx.quadraticCurveTo(-11, 4, -7, 10); ctx.lineTo(12, 10); ctx.closePath(); ctx.fill();
  const band = [[11, -1.7, 2.8], [5, -1.5, 4], [0, -1.2, 4.2], [-5.5, -0.6, 3.2], [-8.8, 2.6, 2.6], [-7.2, 6.8, 2.6], [-1.5, 8.6, 2.8], [6, 7.6, 2.8]];
  const BL = [], BR = [];
  for (let i = 0; i < band.length; i++) { const a = band[Math.max(0, i - 1)], b = band[Math.min(band.length - 1, i + 1)], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1, w = band[i][2] / 2;
    BL.push([band[i][0] - dy / l * w, band[i][1] + dx / l * w]); BR.push([band[i][0] + dy / l * w, band[i][1] - dx / l * w]); }
  ctx.fillStyle = bcol('mask'); ctx.beginPath(); pathOpen(ctx, BL, 1); pathOpen(ctx, BR.reverse(), 1, false); ctx.closePath(); ctx.fill();
  ctx.restore();
  // the eye: a plum dot in a pale ring; the lid comes down as a piece of the band
  const ex = 1.7 + yaw * 3.2, ey = -1.2, blink = clamp(p.lid);
  ctx.fillStyle = bcol('ring'); ctx.beginPath(); ctx.arc(ex, ey, 3.1, 0, TAU); ctx.fill();
  const px = ex + clamp(p.look[0] * 0.45 * sign(sx), -0.5, 0.5), py = ey + clamp(p.look[1] * 0.4, -0.4, 0.4);
  ctx.fillStyle = bcol('iris'); ctx.beginPath(); ctx.arc(px, py, 2.2, 0, TAU); ctx.fill();
  if (blink > 0.02) { ctx.save(); ctx.beginPath(); ctx.arc(ex, ey, 3.2, 0, TAU); ctx.clip(); ctx.fillStyle = bcol('mask'); ctx.beginPath(); ctx.rect(ex - 4, ey - 4, 8, 7.2 * Math.min(1, blink * 1.05) + 0.4); ctx.fill(); ctx.restore(); }
  // the far eye, when the head turns toward us
  if (yaw > 0.25) { const a = smoothstep(0.25, 0.55, yaw); ctx.fillStyle = bcol('ring'); ctx.beginPath(); ctx.arc(9.4, -1.8, 2.1 * a, 0, TAU); ctx.fill(); ctx.fillStyle = bcol('iris'); ctx.beginPath(); ctx.arc(9.4, -1.8, 1.5 * a, 0, TAU); ctx.fill(); }
  drawBeak(ctx, p, yaw, jk);
  ctx.restore();
  // one pale catchlight, always up and to the left on the page
  const eW = (() => { const xx = ex * sx, yy = ey * HS; return [H.x + xx * ch - yy * sh, H.y + xx * sh + yy * ch]; })();
  if (blink < 0.5) { ctx.fillStyle = bcol('ring'); ctx.beginPath(); ctx.arc(eW[0] - 0.85 * p.F, eW[1] - 0.85, 0.72 * (1 + 0.15 * jk), 0, TAU); ctx.fill(); }
  p.eyeW = eW;
}
function drawBeak(ctx, p, yaw, jk) {
  const o = clamp(p.beak), L = (1 - yaw * 0.72) * (1 - (p.tuck || 0) * 0.15) * (1 - 0.3 * jk); /* (asleep, the bill only lies back along the shoulder: it keeps its size) */ // a fledgling's beak is short
  ctx.save(); ctx.translate(8.4, 0.5);
  if (o > 0.04) { // open: the mouth inside, one flat piece
    const ua = -o * 0.13, la = o * 0.55, d = 13 * L;
    ctx.fillStyle = bcol('mouth'); ctx.beginPath(); ctx.moveTo(-0.6, 0.6); ctx.lineTo(Math.cos(ua) * d, Math.sin(ua) * d + 0.6); ctx.lineTo(Math.cos(la) * d, Math.sin(la) * d + 1.6); ctx.closePath(); ctx.fill();
  }
  // lower mandible
  ctx.save(); ctx.rotate(o * 0.55);
  ctx.fillStyle = bcol('beakLo'); ctx.beginPath(); ctx.moveTo(0.3, 0.9); ctx.lineTo(8 * L, 1.4); ctx.lineTo(17.4 * L, 1.5); ctx.quadraticCurveTo(12 * L, 3.6, 0.5, 4.6 + yaw * 0.6); ctx.closePath(); ctx.fill();
  ctx.restore();
  // upper mandible
  ctx.save(); ctx.rotate(-o * 0.13);
  ctx.fillStyle = bcol('beak'); ctx.beginPath(); ctx.moveTo(0, -4.6 - yaw * 0.6); ctx.quadraticCurveTo(9 * L, -4.2, 16 * L, -1.5); ctx.quadraticCurveTo(19.6 * L, 0, 19.2 * L, 1.4); ctx.quadraticCurveTo(15 * L, 0.6, 6 * L, 0.9); ctx.lineTo(0, 1); ctx.closePath(); ctx.fill();
  ctx.restore();
  if (jk > 0.2) { // a fledgling's yellow gape flange at the corner of its mouth
    const r = Math.min(1, (jk - 0.2) * 2.5); ctx.fillStyle = bcol('gape'); ctx.beginPath(); ctx.ellipse(0.4, 1.1 + o * 1.2, 2.7 * r, 1.9 * r, 0.15 + o * 0.3, 0, TAU); ctx.fill();
  }
  ctx.restore();
}
function drawBirdShadow(ctx, x, y, h, size = 1) {
  const k = clamp(1 - h / 260); if (k <= 0) return;
  const rx = 24 * size * (1 + h / 200), ry = 4.5 * size;
  ctx.fillStyle = `rgba(84,52,76,${0.2 * k})`; ctx.beginPath(); ctx.ellipse(x, y, rx * 0.8, ry * 0.75, 0, 0, TAU); ctx.fill(); // a crisp oval of shade, as cut from paper
}
