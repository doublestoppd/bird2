// ---------- the player's hand ----------
const FING = {
  pinky: { b: [27, 5.2], L: [10, 7.5, 6.5], w: [7.2, 6.4, 5.8], z: 3, a: 0.08 },
  ring: { b: [29.5, 2.6], L: [12.5, 9, 7.5], w: [8.2, 7.3, 6.5], z: 2, a: 0.03 },
  middle: { b: [31, -0.4], L: [14, 10, 8], w: [8.6, 7.6, 6.8], z: 1, a: 0 },
  index: { b: [30, -3.4], L: [13, 9, 7.5], w: [8.4, 7.4, 6.6], z: 0, a: -0.04 },
};
const HPOSE = {
  relax: { index: [0.22, 0.3, 0.2], middle: [0.36, 0.42, 0.3], ring: [0.48, 0.5, 0.36], pinky: [0.58, 0.55, 0.38], thumb: [0.55, 0.2, 0.15] },
  perch: { index: [0.0, 0.03, 0.03], middle: [1.6, 1.75, 1.2], ring: [1.65, 1.75, 1.2], pinky: [1.7, 1.75, 1.2], thumb: [0.3, 0.95, 0.7] },
  pinch: { index: [0.5, 0.55, 0.42], middle: [0.95, 0.9, 0.6], ring: [1.15, 1.0, 0.7], pinky: [1.25, 1.1, 0.7], thumb: [0.25, -0.1, 0.25] },
  pet: { index: [0.05, 0.12, 0.1], middle: [0.08, 0.14, 0.1], ring: [0.45, 0.5, 0.32], pinky: [0.62, 0.6, 0.4], thumb: [0.7, 0.3, 0.2] },
  snapA: { index: [0.7, 0.6, 0.4], middle: [0.35, 0.2, 0.1], ring: [1.1, 1.0, 0.7], pinky: [1.2, 1.1, 0.7], thumb: [0.05, -0.15, 0.1] },
  snapB: { index: [0.7, 0.6, 0.4], middle: [1.55, 1.5, 1.0], ring: [1.1, 1.0, 0.7], pinky: [1.2, 1.1, 0.7], thumb: [-0.1, -0.2, 0.05] },
};
const HSC = 1.3;
const SKIN = { base: '#dfae8e', lit: '#f2cdb2', dk: '#ae7a5e', crease: 'rgba(120,70,50,0.45)', nail: '#f0d3c8' };
const Hand = {
  present: false, vis: 0, x: 1100, y: 1300, tx: 1100, ty: 1300, vx: 0, vy: 0, speed: 0, acc: 0, holding: null, pose: 'relax', cur: null,
  stillT: 0, idleT: 0, lastInput: -99, drag: false, reach: null, surf: null, th: -PI / 2, sy: 1, snapT: -1, flip: 1, petT: 0, touchCD: 0, anchor: [0, 0], wr: [0, 0],
  init() { this.cur = JSON.parse(JSON.stringify(HPOSE.relax)); this.surf = new HandSurface(); },
  appear(x, y) { if (!this.present && this.vis < 0.2) { this.x = x + rnd(-10, 10); this.y = y + 70; this.vx = 0; this.vy = 0; this.vis = 0; this.th = -PI / 2; } this.present = true; this.lastInput = W.t; },
  input() { this.lastInput = W.t; },
  reachTo(x, y, then) { this.appear(x, y); const d = dist(this.x, this.y, x, y); this.reach = { x, y, t: 0, dur: clamp(0.25 + d / 900, 0.3, 0.85), x0: this.x, y0: this.y, then }; this.drag = false; },
  startDrag() { this.drag = true; this.reach = null; this.input(); },
  release(o) { if (this.holding === o) { this.holding = null; o.held = null; } },
  grabObj(o) { if (o.held && o.held !== this && o.held.release) o.held.release(o); o.held = this; o.bush = null; o.inJar = false; o.cached = 0; this.holding = o; o.release = (ob) => { if (this.holding === ob) this.holding = null; ob.held = null; }; o.droppedBy = 'hand'; Snd.click(o.x, o.y, 1800, 2, 0.02, 0.1); mind && mind.onHandTook(o); },
  catchObj(o) { if (this.holding) return; this.grabObj(o); },
  letGo(throwIt) {
    const o = this.holding; if (!o) return; this.holding = null; o.held = null; o.rest = false; o.droppedBy = 'hand'; o.dropT = W.t; o.dropY = o.y;
    o.vx = throwIt ? clamp(this.vx, -900, 900) : this.vx * 0.3; o.vy = throwIt ? clamp(this.vy, -900, 900) : this.vy * 0.3;
    if (throwIt) { Snd.swish(this.x, this.y, 1); mind && mind.onThrow(o); }
  },
  snap() { this.snapT = 0; },
  // tap on the hand itself
  tapSelf() {
    this.input();
    if (this.holding) {
      const o = this.holding;
      if (o.def.edible && Math.abs(this.x - Jar.x) < Jar.iw / 2 + 4 && this.y < Jar.rim + 4) { this.letGo(false); o.x = Jar.x; return; }
      this.letGo(false); return;
    }
    const [px, py] = this.pinchPoint();
    // tin
    if (Math.abs(px - Tin.x) < 26 && py > Tin.y - 50 && py < Tin.y + 6) { Tin.open(this); World_onSound && World_onSound('tin', Tin.x, Tin.y, 0.8, null); const t = spawn('treat', px, py); this.grabObj(t); mind && mind.cue('tin'); return; }
    // jar: tip it out
    if (Math.abs(px - Jar.x) < 32 && py > Jar.rim - 20 && py < Jar.base) { Jar.reset(); return; }
    // objects
    let best = null, bd = 22;
    for (const o of OBJS) { if (o.held || o.def.flies && !o.grounded) { if (!(o.def.flies && dist(o.x, o.y, px, py) < 16)) continue; } const d = dist(o.x, o.y, px, py) - o.r * 0.5; if (d < bd) { bd = d; best = o; } }
    if (best) { if (best.cached) { for (let i = 0; i < 4; i++) Parts.add({ kind: 'crumb', x: best.x, y: best.y, vx: rnd(-60, 60), vy: rnd(-120, -40), life: 1.2, c: '#4a3a26' }); } if (best.bush) Snd.pluck(best.x, best.y); this.grabObj(best); return; }
    // otherwise snap fingers
    this.snap();
  },
  pinchPoint() { return [this.x, this.y]; },
  update(dt) {
    const v = View;
    this.idleT = W.t - this.lastInput;
    const birdOn = bird && bird.surf === this._surf && bird.grounded;
    if (this.present && !this.drag && !this.reach && this.idleT > (this.holding ? 30 : 11) && !birdOn) this.present = false;
    let tx = this.tx, ty = this.ty;
    if (this.reach) {
      const r = this.reach; r.t += dt; const u = ease(clamp(r.t / r.dur)); tx = lerp(r.x0, r.x, u); ty = lerp(r.y0, r.y, u) - Math.sin(u * PI) * 20;
      if (r.t >= r.dur) { this.reach = null; this.tx = r.x; this.ty = r.y; if (r.then) r.then(); }
    } else if (!this.present) { ty = this.y + 30; tx = this.x; }
    else if (!this.drag) { tx = this.tx; ty = this.ty; }
    this.tx = tx; this.ty = ty;
    // ground collision for the fingertip
    const gy = supportBelow(tx, ty - 6).y; if (ty > gy - 2 && this.present) ty = gy - 2;
    const px = this.x, py = this.y, pvx = this.vx, pvy = this.vy;
    const k = this.drag ? 26 : this.reach ? 60 : 9;
    this.x = damp(this.x, tx, k, dt); this.y = damp(this.y, ty, k, dt);
    if (this.recoil > 0) { this.recoil = Math.max(0, this.recoil - dt * 4); this.x -= Math.cos(this.th) * this.recoil * 3; this.y -= Math.sin(this.th) * this.recoil * 3; }
    this.vx = (this.x - px) / Math.max(dt, 1e-3); this.vy = (this.y - py) / Math.max(dt, 1e-3);
    this.speed = damp(this.speed, Math.hypot(this.vx, this.vy), 14, dt);
    this.acc = damp(this.acc, Math.hypot(this.vx - pvx, this.vy - pvy) / Math.max(dt, 1e-3), 10, dt);
    if (this.speed < 18) this.stillT += dt; else this.stillT = 0;
    this.vis = this.present ? damp(this.vis, 1, 4, dt) : Math.max(0, this.vis - dt * 1.6);
    // pose
    let pose = 'relax';
    if (this.holding) pose = 'pinch';
    else if (this.snapT >= 0) { this.snapT += dt; pose = this.snapT < 0.16 ? 'snapA' : 'snapB'; if (this.snapT >= 0.16 && this.snapT - dt < 0.16) { Snd.snap(this.x, this.y, 1); World_onSound && World_onSound('snap', this.x, this.y, 0.6, null); } if (this.snapT > 0.55) this.snapT = -1; }
    else if (this.petting > 0) pose = 'pet';
    else if ((this.stillT > 0.5 || birdOn) && this.present) pose = 'perch';
    this.pose = pose;
    const P = HPOSE[pose], kk = pose.startsWith('snap') ? 30 : 7;
    for (const f in P) for (let i = 0; i < P[f].length; i++) this.cur[f][i] = damp(this.cur[f][i], P[f][i], kk, dt);
    this.perchK = damp(this.perchK || 0, pose === 'perch' ? 1 : 0, 5, dt);
    // orientation: arm comes from below the screen
    const [hsx] = toScreen(this.x, this.y);
    const ax = View.sw * 0.5 + (hsx - View.sw * 0.5) * 1.35 + (hsx > View.sw * 0.5 ? 1 : -1) * View.sw * 0.12;
    const aw = toWorld(ax, View.sh + 260 * Math.max(1, View.sh / 800)); this.anchor[0] = damp(this.anchor[0] || aw[0], aw[0], 4, dt); this.anchor[1] = aw[1];
    const armA = Math.atan2(this.y - this.anchor[1], this.x - this.anchor[0]);
    const horiz = this.anchor[0] > this.x ? PI : 0;
    let thT = lerp(armA, horiz + (horiz ? 0.06 : -0.06), this.perchK * 0.92);
    if (this.holding) thT = lerp(armA, horiz + (horiz ? 0.5 : -0.5), 0.5);
    this.th = dampAng(this.th, thT, 8, dt);
    this.sy = Math.cos(this.th) < 0 ? -1 : 1;
    this.fk();
    // hold object at the pinch point
    if (this.holding) { const o = this.holding; o.x = this.pinch[0]; o.y = this.pinch[1] + o.r * 0.2; o.vx = this.vx; o.vy = this.vy; }
    // perch surface
    this._surf.update(this);
    // contacts with bird & objects
    this.touchCD -= dt; this.petting = Math.max(0, (this.petting || 0) - dt);
    if (this.present && this.vis > 0.5) this.contacts(dt);
    if (this.present && dist(this.x, this.y, this.x, groundAt(this.x)) < 50) pushers.push({ x: this.x, y: this.y, r: 22, s: clamp(this.vx / 100, -1.5, 1.5) });
  },
  // forward kinematics in hand-local frame, then to world; contact point = index tip (or pinch)
  fk() {
    const c = this.cur, L = {};
    for (const f in FING) {
      const F = FING[f]; let x = F.b[0], y = F.b[1], a = F.a; const pts = [[x, y]];
      for (let i = 0; i < 3; i++) { a += c[f][i]; x += Math.cos(a) * F.L[i]; y += Math.sin(a) * F.L[i]; pts.push([x, y]); }
      L[f] = pts;
    }
    { const t = c.thumb; let x = 9, y = 6, a = 0.62 + t[0]; const pts = [[x, y]]; const Ls = [12, 11, 9]; for (let i = 0; i < 3; i++) { if (i) a += t[i] * 0.9 - (i === 1 ? 0.25 : 0); x += Math.cos(a) * Ls[i]; y += Math.sin(a) * Ls[i]; pts.push([x, y]); } L.thumb = pts; }
    const it = L.index[3], tt = L.thumb[3];
    const pk = this.holding || this.pose === 'pinch' ? 1 : 0;
    const cl = pk ? [(it[0] + tt[0]) / 2, (it[1] + tt[1]) / 2] : it;
    this.local = L;
    // wrist so that contact point lands on (x,y)
    const ca = Math.cos(this.th), sa = Math.sin(this.th), sy = this.sy;
    const K = HSC; const toW = (p) => [(p[0] * ca - p[1] * sy * sa) * K, (p[0] * sa + p[1] * sy * ca) * K];
    const c0 = toW(cl); this.wr = [this.x - c0[0], this.y - c0[1]];
    this.toWorldL = (p) => { const q = toW(p); return [this.wr[0] + q[0], this.wr[1] + q[1]]; };
    this.pinch = this.toWorldL(cl);
    this.indexTop = [this.toWorldL([L.index[0][0] + 2, L.index[0][1] - 4]), this.toWorldL([L.index[3][0] - 1, L.index[3][1] - 3.6])];
  },
  contacts(dt) {
    const b = bird; if (!b) return;
    // touching the bird?
    const tip = [this.x, this.y]; const parts = [['head', b.hx, b.hy, 11], ['body', b.cx, b.cy, 20]];
    let hit = null;
    for (const [n, x, y, r] of parts) { const d = dist(tip[0], tip[1], x, y); if (d < r + 4) { hit = { n, x, y, d }; break; } }
    if (hit && !(b.surf === this._surf)) {
      const rel = this.speed;
      if (rel > 380 && this.touchCD <= 0) { this.touchCD = 0.6; mind.onPoke(hit.n, rel); }
      else if (rel > 6) { this.petting = 0.4; mind.onStroke(this.whichPart(hit), this.vx, this.vy, dt); }
      else mind.onRest(hit.n, dt);
    }
    // pushing objects
    for (const o of OBJS) { if (o.held || o.bush || o.cached || o.def.flies) continue; const d = dist(tip[0], tip[1], o.x, o.y); if (d < o.r + 5 && this.speed > 20) { o.vx += this.vx * 0.15; o.vy += Math.min(0, this.vy * 0.1) - 10; o.rest = false; o.droppedBy = 'hand'; o.moved = W.t; } }
  },
  whichPart(hit) {
    const b = bird; if (hit.n === 'head') return dist(this.x, this.y, b.hx, b.hy) < 7 ? 'head' : 'neck';
    const [lx, ly] = rot(...b.W2L(this.x, this.y), -b.sp.ba.y);
    if (lx < -18) return 'tail'; if (ly < -6) return lx > 6 ? 'neck' : 'back'; if (ly > 6) return 'breast'; return lx > 4 ? 'breast' : 'wing';
  },
  draw(ctx) {
    if (this.vis < 0.01 || !this.local) return;
    const ca = Math.cos(this.th), sa = Math.sin(this.th);
    // soft shadow on the ground
    const gy = supportBelow(this.x, this.y - 4).y; const hgt = gy - this.y;
    if (hgt < 140) { const k = (1 - hgt / 140) * this.vis; const g = ctx.createRadialGradient(this.wr[0] + ca * 20, gy, 0, this.wr[0] + ca * 20, gy, 46); g.addColorStop(0, `rgba(10,12,8,${0.3 * k * W.light})`); g.addColorStop(1, 'rgba(10,12,8,0)'); ctx.save(); ctx.translate(0, gy); ctx.scale(1, 0.18); ctx.translate(0, -gy); ctx.fillStyle = g; ctx.fillRect(this.wr[0] - 60, gy - 60, 160, 120); ctx.restore(); }
    // draw into an offscreen layer so the wrist can fade away
    const K = HSC, z = View.z * View.dpr, R = 88 * K; const cx = this.wr[0], cy = this.wr[1];
    const size = Math.min(2048, Math.ceil(2 * R * z) + 2);
    if (!this.oc || this.oc.width < size) this.oc = makeCanvas(size, size);
    const g = this.oc.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, size, size);
    const zz = size / (2 * R); g.setTransform(zz, 0, 0, zz, -(cx - R) * zz, -(cy - R) * zz);
    this.drawParts(g);
    g.globalCompositeOperation = 'destination-out';
    const fx = (u) => [cx - ca * u * K, cy - sa * u * K];
    const fg = g.createLinearGradient(...fx(26), ...fx(60)); fg.addColorStop(0, 'rgba(0,0,0,0)'); fg.addColorStop(1, 'rgba(0,0,0,1)'); g.fillStyle = fg; g.fillRect(cx - R, cy - R, 2 * R, 2 * R);
    g.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = this.vis; ctx.drawImage(this.oc, 0, 0, size, size, cx - R, cy - R, 2 * R, 2 * R); ctx.globalAlpha = 1;
  },
  drawParts(ctx) {
    const L = this.local; const W_ = this.toWorldL;
    const ca = Math.cos(this.th), sa = Math.sin(this.th);
    // short wrist and knit cuff that fade into nothing: a disembodied hand
    ctx.save();
    const wx = this.wr[0], wy = this.wr[1], K = HSC;
    const ax = -ca, ay = -sa, nx = -sa * this.sy, ny = ca * this.sy;
    const P = (u, v) => [wx + ax * u * K + nx * v * K, wy + ay * u * K + ny * v * K];
    const fade = (c0, u0, u1, a0) => { const g = ctx.createLinearGradient(...P(u0, 0), ...P(u1, 0)); g.addColorStop(0, c0); g.addColorStop(1, 'rgba(0,0,0,0)'); return g; };
    // forearm
    { const q = [P(-2, -8.5), P(46, -10.5), P(46, 10.5), P(-2, 9)]; ctx.beginPath(); ctx.moveTo(...q[0]); ctx.lineTo(...q[1]); ctx.lineTo(...q[2]); ctx.lineTo(...q[3]); ctx.closePath();
      const g = ctx.createLinearGradient(...P(0, -9), ...P(0, 9)); g.addColorStop(0, SKIN.lit); g.addColorStop(0.5, SKIN.base); g.addColorStop(1, SKIN.dk); ctx.fillStyle = g; ctx.fill(); }
    // cuff
    { const q = [P(22, -12.5), P(58, -13.5), P(58, 13.5), P(22, 12.5)]; ctx.beginPath(); ctx.moveTo(...q[0]); ctx.quadraticCurveTo(...P(20, 0), ...q[3]); ctx.lineTo(...q[2]); ctx.lineTo(...q[1]); ctx.closePath();
      const g = ctx.createLinearGradient(...P(0, -13), ...P(0, 13)); g.addColorStop(0, '#8b9a6c'); g.addColorStop(0.5, '#5d6c4b'); g.addColorStop(1, '#353f2c'); ctx.fillStyle = g; ctx.fill();
      ctx.save(); ctx.clip(); ctx.strokeStyle = 'rgba(25,30,18,0.35)'; ctx.lineWidth = 1.3; for (let i = -6; i <= 6; i++) { ctx.beginPath(); ctx.moveTo(...P(18, i * 2.1)); ctx.lineTo(...P(60, i * 2.1)); ctx.stroke(); } ctx.restore();
      ctx.strokeStyle = '#a2ae82'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(...q[0]); ctx.quadraticCurveTo(...P(20, 0), ...q[3]); ctx.stroke(); }
    ctx.restore();
    // fingers behind palm (pinky → middle), then palm, then index & thumb
    const finger = (f, dk) => {
      const P = L[f].map(W_), F = FING[f]; const ws = F.w;
      for (let i = 0; i < 3; i++) {
        const a = P[i], b = P[i + 1]; const dx = b[0] - a[0], dy = b[1] - a[1]; const l = Math.hypot(dx, dy) || 1; const nx = -dy / l, ny = dx / l;
        const w0 = ws[i] / 2, w1 = (i < 2 ? ws[i + 1] : ws[i] * 0.85) / 2;
        ctx.beginPath(); ctx.moveTo(a[0] + nx * w0, a[1] + ny * w0); ctx.lineTo(b[0] + nx * w1, b[1] + ny * w1);
        if (i === 2) ctx.arc(b[0], b[1], w1, Math.atan2(ny, nx), Math.atan2(ny, nx) + PI * (this.sy > 0 ? -1 : 1), this.sy > 0); else ctx.lineTo(b[0] - nx * w1, b[1] - ny * w1);
        ctx.lineTo(a[0] - nx * w0, a[1] - ny * w0); ctx.closePath();
        const gr = ctx.createLinearGradient(a[0] + nx * w0 * this.sy, a[1] + ny * w0 * this.sy, a[0] - nx * w0 * this.sy, a[1] - ny * w0 * this.sy);
        gr.addColorStop(0, shade(SKIN.lit, dk)); gr.addColorStop(0.55, shade(SKIN.base, dk)); gr.addColorStop(1, shade(SKIN.dk, dk)); ctx.fillStyle = gr; ctx.fill();
        if (i < 2) { ctx.fillStyle = shade(SKIN.base, dk); ctx.beginPath(); ctx.arc(b[0], b[1], w1 * 1.02, 0, TAU); ctx.fill(); ctx.strokeStyle = SKIN.crease; ctx.lineWidth = 0.6; ctx.beginPath(); ctx.moveTo(b[0] + nx * w1 * 0.6, b[1] + ny * w1 * 0.6); ctx.lineTo(b[0] + dx / l * 1.5 + nx * w1 * 0.1, b[1] + dy / l * 1.5 + ny * w1 * 0.1); ctx.stroke(); }
        if (i === 2) { // nail on the back of the fingertip
          const sx = -this.sy; const nxp = b[0] - dx / l * 4.2 + nx * w1 * 0.35 * sx, nyp = b[1] - dy / l * 4.2 + ny * w1 * 0.35 * sx;
          ctx.fillStyle = shade(SKIN.nail, dk); ctx.beginPath(); ctx.ellipse(nxp, nyp, 3.2, w1 * 0.55, Math.atan2(dy, dx), 0, TAU); ctx.fill(); ctx.fillStyle = 'rgba(255,255,255,0.4)'; ctx.beginPath(); ctx.ellipse(nxp + dx / l, nyp + dy / l, 1.2, 0.7, Math.atan2(dy, dx), 0, TAU); ctx.fill();
        }
      }
    };
    ctx.save();
    finger('pinky', -0.32); finger('ring', -0.22); finger('middle', -0.12);
    // palm
    const palm = [[0, -7.5], [16, -8.5], [31, -6.5], [33, 1], [29, 8.5], [14, 9.5], [0, 8]].map(W_);
    ctx.beginPath(); pathClosed(ctx, palm, 0.8);
    const pa = W_([16, -9]), pb = W_([16, 10]); const g = ctx.createLinearGradient(pa[0], pa[1], pb[0], pb[1]); g.addColorStop(0, SKIN.lit); g.addColorStop(0.5, SKIN.base); g.addColorStop(1, SKIN.dk); ctx.fillStyle = g; ctx.fill();
    // knuckle highlights & tendons
    ctx.strokeStyle = 'rgba(255,235,215,0.35)'; ctx.lineWidth = 1; for (const f of ['index', 'middle']) { const p = W_([L[f][0][0] - 2, L[f][0][1] - 3]); ctx.beginPath(); ctx.arc(p[0], p[1], 2.4, 0, TAU); ctx.stroke(); }
    ctx.strokeStyle = 'rgba(150,95,70,0.18)'; ctx.lineWidth = 1.2; for (const o of [-4, -1, 2]) { const p1 = W_([6, o]), p2 = W_([27, o * 1.2]); ctx.beginPath(); ctx.moveTo(p1[0], p1[1]); ctx.lineTo(p2[0], p2[1]); ctx.stroke(); }
    finger('index', 0);
    // thumb
    { const P = L.thumb.map(W_); const ws = [12, 9.5, 8, 7];
      for (let i = 0; i < 3; i++) { const a = P[i], b = P[i + 1]; const dx = b[0] - a[0], dy = b[1] - a[1]; const l = Math.hypot(dx, dy) || 1; const nx = -dy / l, ny = dx / l; const w0 = ws[i] / 2, w1 = ws[i + 1] / 2;
        ctx.beginPath(); ctx.moveTo(a[0] + nx * w0, a[1] + ny * w0); ctx.lineTo(b[0] + nx * w1, b[1] + ny * w1); if (i === 2) ctx.arc(b[0], b[1], w1, Math.atan2(ny, nx), Math.atan2(ny, nx) + PI * (this.sy > 0 ? -1 : 1), this.sy > 0); else ctx.lineTo(b[0] - nx * w1, b[1] - ny * w1); ctx.lineTo(a[0] - nx * w0, a[1] - ny * w0); ctx.closePath();
        const gr = ctx.createLinearGradient(a[0] + nx * w0 * this.sy, a[1] + ny * w0 * this.sy, a[0] - nx * w0 * this.sy, a[1] - ny * w0 * this.sy); gr.addColorStop(0, SKIN.lit); gr.addColorStop(0.6, SKIN.base); gr.addColorStop(1, SKIN.dk); ctx.fillStyle = gr; ctx.fill();
        if (i === 2) { const sx = -this.sy; const nxp = b[0] - dx / l * 4 + nx * w1 * 0.35 * sx, nyp = b[1] - dy / l * 4 + ny * w1 * 0.35 * sx; ctx.fillStyle = SKIN.nail; ctx.beginPath(); ctx.ellipse(nxp, nyp, 3.4, w1 * 0.55, Math.atan2(dy, dx), 0, TAU); ctx.fill(); }
      }
    }
    ctx.restore();
  },
};
class HandSurface { // the extended index finger as a perch
  constructor() { this.id = 'hand'; this.kind = 'hand'; this.mat = 'hand'; this.dynamic = true; this.r = 4; this.x0 = 0; this.x1 = 0; this.a = [0, 0]; this.b = [0, 0]; this.active = false; this.y = 0; }
  update(h) {
    const [p, q] = h.indexTop; const a = p[0] < q[0] ? p : q, b = p[0] < q[0] ? q : p;
    this.a = a; this.b = b; this.x0 = a[0] + 3; this.x1 = b[0] - 3; this.y = (a[1] + b[1]) / 2;
    this.active = h.present && h.perchK > 0.6 && !h.holding && Math.abs(b[1] - a[1]) < 14 && (b[0] - a[0]) > 18;
    if (bird && bird.surf === this && !this.active && h.perchK < 0.3) bird.fallOff();
  }
  top(x) { if (x < this.x0 - 2 || x > this.x1 + 2) return null; const t = clamp((x - this.a[0]) / ((this.b[0] - this.a[0]) || 1)); return lerp(this.a[1], this.b[1], t); }
  slope() { return (this.b[1] - this.a[1]) / ((this.b[0] - this.a[0]) || 1); }
  thick() { return 4; }
  onLand(b) { mind && mind.onPerchHand(); }
}
Object.defineProperty(Hand, 'surf', { get() { return this._surf && this._surf.active ? this._surf : null; }, set(v) { this._surf = v; } });
