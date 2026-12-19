// ---------- the player's hand ----------
// Seen from the back of the hand: the palm lies in the picture plane, fingers sit side by side,
// and flexing a finger folds it away from the viewer (it foreshortens) instead of bending sideways.
const FING = {
  index: { b: [30, -10.5], L: [16.5, 10.5, 8.5], w: [8.0, 7.2, 6.4], a: -0.06, sh: 0 },
  middle: { b: [31.5, -3.4], L: [18.5, 11.5, 9], w: [8.3, 7.5, 6.6], a: 0, sh: -0.04 },
  ring: { b: [30.5, 3.6], L: [17, 10.5, 8.5], w: [7.9, 7.1, 6.3], a: 0.05, sh: -0.08 },
  pinky: { b: [28, 10.2], L: [13, 8.5, 7.5], w: [6.9, 6.2, 5.6], a: 0.13, sh: -0.12 },
};
// finger flexion per joint; thumb: [in-plane angle, flex, aim at index tip, aim at middle tip]
const HPOSE = {
  relax: { index: [0.15, 0.22, 0.15], middle: [0.2, 0.25, 0.18], ring: [0.26, 0.3, 0.2], pinky: [0.32, 0.32, 0.22], thumb: [-0.45, 0.3, 0, 0], spread: [0.8] },
  perch: { index: [0.0, 0.04, 0.04], middle: [1.5, 1.45, 0.9], ring: [1.52, 1.45, 0.9], pinky: [1.55, 1.45, 0.9], thumb: [-0.12, 0.35, 0, 0], spread: [0.55] },
  pinch: { index: [0.55, 0.6, 0.45], middle: [1.1, 1.1, 0.8], ring: [1.35, 1.3, 0.9], pinky: [1.45, 1.3, 0.9], thumb: [-0.3, 0.2, 1, 0], spread: [0.7] },
  pet: { index: [0.08, 0.12, 0.1], middle: [0.1, 0.14, 0.1], ring: [0.55, 0.55, 0.4], pinky: [0.75, 0.65, 0.45], thumb: [-0.5, 0.25, 0, 0], spread: [0.8] },
  snapA: { index: [0.9, 0.9, 0.6], middle: [0.45, 0.4, 0.25], ring: [1.3, 1.25, 0.9], pinky: [1.4, 1.3, 0.9], thumb: [-0.2, 0.2, 0, 1], spread: [0.7] },
  snapB: { index: [0.9, 0.9, 0.6], middle: [1.55, 1.5, 0.9], ring: [1.3, 1.25, 0.9], pinky: [1.4, 1.3, 0.9], thumb: [-0.35, 0.2, 0, 0], spread: [0.7] },
};
const HSC = 1.12;
const SKIN = { base: '#e2b293', lit: '#f4d3bd', dk: '#b98266', line: 'rgba(120,72,52,0.55)', nail: '#f1d6cc' };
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
    const o = this.holding; if (!o) return; this.letGoT = W.t; this.holding = null; o.held = null; o.rest = false; o.droppedBy = 'hand'; o.dropT = W.t; o.dropY = o.y;
    o.vx = throwIt ? clamp(this.vx, -900, 900) : this.vx * 0.3; o.vy = throwIt ? clamp(this.vy, -900, 900) : this.vy * 0.3;
    if (throwIt) { Snd.swish(this.x, this.y, 1); for (const m of flockMinds()) m.onThrow(o); }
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
    if (Math.abs(px - Tin.x) < 26 && py > Tin.y - 50 && py < Tin.y + 6) { Tin.open(this); World_onSound && World_onSound('tin', Tin.x, Tin.y, 0.8, null); const t = spawn('treat', px, py); this.grabObj(t); for (const m of flockMinds()) m.cue('tin'); return; }
    // jar: tip it out
    if (Math.abs(px - Jar.x) < 32 && py > Jar.rim - 20 && py < Jar.base) { if (W.t - (this.letGoT || -9) > 1.5) Jar.reset(); return; } // a quick second tap after dropping something in isn't a request to tip it out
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
    const birdOn = FLOCK.some(f => f.b.surf === this._surf && f.b.grounded);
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
    const c = this.cur, L = {}, spr = c.spread[0];
    for (const f in FING) {
      const F = FING[f]; let x = F.b[0], y = F.b[1], ph = 0; const a = F.a * spr; const pts = [[x, y]], cs = [];
      for (let i = 0; i < 3; i++) { ph += c[f][i]; const k = Math.cos(ph); cs.push(k); x += Math.cos(a) * F.L[i] * k; y += Math.sin(a) * F.L[i] * k; pts.push([x, y]); }
      pts.cs = cs; L[f] = pts;
    }
    { // thumb: lies along the side of the hand; can reach across to meet a fingertip
      const t = c.thumb, bx = 6, by = -12; const a = t[0], k1 = Math.cos(t[1]), k2 = Math.cos(t[1] * 1.4);
      const m = [bx + Math.cos(a) * 13 * k1, by + Math.sin(a) * 13 * k1]; let tip = [m[0] + Math.cos(a + 0.3) * 11 * k2, m[1] + Math.sin(a + 0.3) * 11 * k2];
      const aimI = t[2], aimM = t[3];
      if (aimI > 0.01 || aimM > 0.01) { const it = L.index[3], mt = L.middle[3]; const tg = [lerp(it[0], mt[0], aimM / (aimI + aimM + 1e-6)) - 1.5, lerp(it[1], mt[1], aimM / (aimI + aimM + 1e-6)) - 3.5]; const k = Math.min(1, aimI + aimM); tip = [lerp(tip[0], tg[0], k), lerp(tip[1], tg[1], k)]; }
      const mid = [lerp(bx, tip[0], 0.5) - 1, Math.min(lerp(by, tip[1], 0.5), by) - 4];
      L.thumb = [[bx, by], mid, tip];
    }
    const it = L.index[3], tt = L.thumb[2];
    const pk = this.holding || this.pose === 'pinch' ? 1 : 0;
    const cl = pk ? [(it[0] + tt[0]) / 2, (it[1] + tt[1]) / 2] : it;
    this.local = L;
    const ca = Math.cos(this.th), sa = Math.sin(this.th), sy = this.sy;
    const K = HSC; const toW = (p) => [(p[0] * ca - p[1] * sy * sa) * K, (p[0] * sa + p[1] * sy * ca) * K];
    const c0 = toW(cl); this.wr = [this.x - c0[0], this.y - c0[1]];
    this.toWorldL = (p) => { const q = toW(p); return [this.wr[0] + q[0], this.wr[1] + q[1]]; };
    this.pinch = this.toWorldL(cl);
    const iw = FING.index.w;
    this.indexTop = [this.toWorldL([L.index[0][0] + 3, L.index[0][1] - iw[0] / 2]), this.toWorldL([L.index[3][0] - 2, L.index[3][1] - iw[2] / 2])];
  },
  contacts(dt) {
    const tip = [this.x, this.y];
    // touching a bird? (whichever is under the fingertip)
    for (const f of FLOCK) {
      const b = f.b, m = f.m; if (!m) continue; const sc = (b.bs || B_SCALE) / B_SCALE;
      const parts = [['head', b.hx, b.hy, 11 * sc], ['body', b.cx, b.cy, 20 * sc]];
      let hit = null;
      for (const [n, x, y, r] of parts) { const d = dist(tip[0], tip[1], x, y); if (d < r + 4) { hit = { n, x, y, d }; break; } }
      if (!hit || b.surf === this._surf) continue;
      const rel = this.speed;
      if (rel > 380 && this.touchCD <= 0) { this.touchCD = 0.6; m.onPoke(hit.n, rel); }
      else if (rel > 6) { this.petting = 0.4; m.onStroke(withBird(b, () => this.whichPart(hit, b)), this.vx, this.vy, dt); }
      else m.onRest(hit.n, dt);
      break;
    }
    // pushing objects
    for (const o of OBJS) { if (o.held || o.bush || o.cached || o.def.flies) continue; const d = dist(tip[0], tip[1], o.x, o.y); if (d < o.r + 5 && this.speed > 20) { o.vx += this.vx * 0.15; o.vy += Math.min(0, this.vy * 0.1) - 10; o.rest = false; o.droppedBy = 'hand'; o.moved = W.t; } }
  },
  whichPart(hit, b = bird) {
    if (hit.n === 'head') return dist(this.x, this.y, b.hx, b.hy) < 7 ? 'head' : 'neck';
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
    const L = this.local, W_ = this.toWorldL, K = HSC;
    const up = (() => { const a = W_([0, 0]), b = W_([0, -1]); return [(b[0] - a[0]) / K, (b[1] - a[1]) / K]; })(); // world direction of the hand's top edge
    ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    const chain = (pts) => { ctx.beginPath(); const P = pts.map(W_); ctx.moveTo(P[0][0], P[0][1]); for (let i = 1; i < P.length; i++) ctx.lineTo(P[i][0], P[i][1]); return P; };
    const seg = (a, b, w, col) => { ctx.strokeStyle = col; ctx.lineWidth = w * K; ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke(); };
    const fingerOutline = (f) => { const F = FING[f], P = L[f].map(W_); for (let i = 0; i < 3; i++) seg(P[i], P[i + 1], F.w[i] + 1.5, SKIN.line); };
    const fingerFill = (f) => {
      const F = FING[f], P = L[f].map(W_), cs = L[f].cs;
      for (let i = 0; i < 3; i++) seg(P[i], P[i + 1], F.w[i], shade(SKIN.base, F.sh - (1 - Math.abs(cs[i])) * 0.12));
      // soft light along the upper edge of the parts that face us
      for (let i = 0; i < 3; i++) { if (cs[i] < 0.5) continue; const o = F.w[i] * 0.22 * K; seg([P[i][0] + up[0] * o, P[i][1] + up[1] * o], [P[i + 1][0] + up[0] * o, P[i + 1][1] + up[1] * o], F.w[i] * 0.3, `rgba(255,236,222,${0.35 * cs[i]})`); }
      // nail, when the fingertip points at us side-on
      if (cs[2] > 0.55) { const a = P[2], b = P[3]; const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1; const nx = b[0] - dx / l * 3.2 * K, ny = b[1] - dy / l * 3.2 * K;
        ctx.fillStyle = `rgba(242,214,200,${0.6 * cs[2]})`; ctx.beginPath(); ctx.ellipse(nx, ny, 2.6 * K * cs[2], F.w[2] * 0.3 * K, Math.atan2(dy, dx), 0, TAU); ctx.fill(); }
      // a faint crease at the middle joint of straighter fingers
    };
    const palmPts = [[0, -12.5], [17, -14.5], [31, -14], [34, -6], [34, 4], [31, 13.5], [18, 14.5], [0, 12.5]];
    const palmPath = () => { ctx.beginPath(); pathClosed(ctx, palmPts.map(W_), 0.9); };
    // forearm (fades out in the offscreen pass)
    { const P = [[-60, -12], [2, -12], [2, 12], [-60, 13]].map(W_); ctx.beginPath(); ctx.moveTo(...P[0]); ctx.lineTo(...P[1]); ctx.lineTo(...P[2]); ctx.lineTo(...P[3]); ctx.closePath(); ctx.fillStyle = shade(SKIN.base, -0.04); ctx.fill(); ctx.strokeStyle = SKIN.line; ctx.lineWidth = 1.2; ctx.stroke(); }
    // cuff
    { const P = [[-50, -15], [-24, -14.5], [-24, 14.5], [-50, 15.5]].map(W_); ctx.beginPath(); ctx.moveTo(...P[0]); ctx.quadraticCurveTo(...W_([-21, 0]), ...P[1]); ctx.lineTo(...P[2]); ctx.quadraticCurveTo(...W_([-21, 0]), ...P[2]); ctx.lineTo(...P[3]); ctx.closePath();
      ctx.fillStyle = '#56654a'; ctx.fill(); ctx.save(); ctx.clip(); ctx.strokeStyle = 'rgba(30,38,24,0.3)'; ctx.lineWidth = 1.2; for (let i = -6; i <= 6; i++) { ctx.beginPath(); ctx.moveTo(...W_([-55, i * 2.4])); ctx.lineTo(...W_([-20, i * 2.4])); ctx.stroke(); } ctx.restore();
      ctx.strokeStyle = '#8e9c74'; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(...P[1]); ctx.lineTo(...P[2]); ctx.stroke(); }
    // outlines of everything first, then fills on top: separate shapes read as one hand
    const order = ['pinky', 'ring', 'middle', 'index'];
    for (const f of order) fingerOutline(f);
    palmPath(); ctx.strokeStyle = SKIN.line; ctx.lineWidth = 1.5; ctx.stroke();
    for (const f of order) fingerFill(f);
    palmPath(); const pa = W_([16, -15]), pb = W_([16, 15]); const g = ctx.createLinearGradient(pa[0], pa[1], pb[0], pb[1]); g.addColorStop(0, SKIN.lit); g.addColorStop(0.35, SKIN.base); g.addColorStop(1, shade(SKIN.base, -0.1)); ctx.fillStyle = g; ctx.fill();
    // knuckles: small soft bumps; bent fingers show as a row of knuckles
    for (const f of order) { const F = FING[f], k = L[f][0], bent = 1 - Math.max(0, L[f].cs[0]); const q = W_([k[0] - 1, k[1]]);
      if (bent < 0.3) continue; ctx.fillStyle = `rgba(250,226,208,${bent * 0.3})`; ctx.beginPath(); ctx.ellipse(q[0], q[1], F.w[0] * 0.42 * K, F.w[0] * 0.36 * K, this.th, 0, TAU); ctx.fill();
      if (bent > 0.5) { ctx.strokeStyle = 'rgba(140,88,64,0.35)'; ctx.lineWidth = 0.8; ctx.beginPath(); const e = W_([k[0] + 2.5, k[1]]); ctx.arc(e[0], e[1], F.w[0] * 0.45 * K, this.th - 1.2 * this.sy, this.th + 1.2 * this.sy, this.sy < 0); ctx.stroke(); } }
    // thumb, lying along the top edge
    { const T = L.thumb, P = T.map(W_); const ws = [10, 8.2, 7];
      seg(P[0], P[1], ws[0] + 1.5, SKIN.line); seg(P[1], P[2], ws[1] + 1.5, SKIN.line);
      seg(P[0], P[1], ws[0], SKIN.base); seg(P[1], P[2], ws[1], shade(SKIN.base, 0.03));
      const o = 2.2 * K; seg([P[1][0] + up[0] * o, P[1][1] + up[1] * o], [P[2][0] + up[0] * o, P[2][1] + up[1] * o], 2.6, 'rgba(255,236,222,0.4)');
      const dx = P[2][0] - P[1][0], dy = P[2][1] - P[1][1], l = Math.hypot(dx, dy) || 1; ctx.fillStyle = 'rgba(242,214,200,0.6)'; ctx.beginPath(); ctx.ellipse(P[2][0] - dx / l * 2.8 * K, P[2][1] - dy / l * 2.8 * K, 2.8 * K, 2.2 * K, Math.atan2(dy, dx), 0, TAU); ctx.fill(); }
    ctx.restore();
  },
};
class HandSurface { // the extended index finger as a perch
  constructor() { this.id = 'hand'; this.kind = 'hand'; this.mat = 'hand'; this.dynamic = true; this.r = 4; this.x0 = 0; this.x1 = 0; this.a = [0, 0]; this.b = [0, 0]; this.active = false; this.y = 0; }
  update(h) {
    const [p, q] = h.indexTop; const a = p[0] < q[0] ? p : q, b = p[0] < q[0] ? q : p;
    this.a = a; this.b = b; this.x0 = a[0] + 3; this.x1 = b[0] - 3; this.y = (a[1] + b[1]) / 2;
    this.active = h.present && h.perchK > 0.6 && !h.holding && Math.abs(b[1] - a[1]) < 14 && (b[0] - a[0]) > 18;
    if (!this.active && h.perchK < 0.3) for (const f of FLOCK) if (f.b.surf === this) f.b.fallOff();
  }
  top(x) { if (x < this.x0 - 2 || x > this.x1 + 2) return null; const t = clamp((x - this.a[0]) / ((this.b[0] - this.a[0]) || 1)); return lerp(this.a[1], this.b[1], t); }
  slope() { return (this.b[1] - this.a[1]) / ((this.b[0] - this.a[0]) || 1); }
  thick() { return 4; }
  onLand(b) { const f = memberOf(b); if (f && f.m) f.m.onPerchHand(); }
}
Object.defineProperty(Hand, 'surf', { get() { return this._surf && this._surf.active ? this._surf : null; }, set(v) { this._surf = v; } });
