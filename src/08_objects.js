// ---------- objects & simple physics ----------
const OBJDEF = {
  walnut: { r: 7, food: 0, nut: true, bounce: 0.3, fric: 0.6, float: true, mat: 'nut', weight: 1, name: 'walnut' },
  kernel: { r: 4, food: 0.34, edible: true, bounce: 0.2, fric: 0.8, float: true, mat: 'soft', taste: 'nut' },
  shell: { r: 5, bounce: 0.3, fric: 0.9, float: true, mat: 'nut', junk: true },
  berry: { r: 3.6, food: 0.13, edible: true, bounce: 0.25, fric: 0.5, float: true, mat: 'soft', taste: 'berry' },
  pebble: { r: 5, bounce: 0.25, fric: 0.7, mat: 'stone', weight: 2, displace: 1 },
  marble: { r: 5.5, bounce: 0.45, fric: 0.08, mat: 'glass', shiny: 0.9, weight: 2, displace: 1, blue: 1 },
  bell: { r: 6.5, bounce: 0.35, fric: 0.5, mat: 'metal', shiny: 0.7, weight: 1.5, displace: 0.8, sound: 'bell' },
  cap: { r: 6, bounce: 0.3, fric: 0.6, mat: 'metal', shiny: 0.8, weight: 0.5, displace: 0.3, float: true },
  button: { r: 4.5, bounce: 0.3, fric: 0.7, mat: 'stone', shiny: 0.45, weight: 0.4, displace: 0.3 },
  coin: { r: 5, bounce: 0.3, fric: 0.7, mat: 'metal', shiny: 1, weight: 1, displace: 0.4 },
  feather: { r: 6, bounce: 0, fric: 0.9, mat: 'soft', light: true, float: true, weight: 0.1 },
  leaf: { r: 5, bounce: 0, fric: 0.9, mat: 'soft', light: true, float: true, weight: 0.1 },
  stick: { r: 4, len: 36, bounce: 0.2, fric: 0.8, mat: 'wood', float: true, weight: 0.8 },
  treat: { r: 3.6, food: 0.3, edible: true, bounce: 0.1, fric: 0.9, float: true, mat: 'soft', taste: 'worm' },
  beetle: { r: 3.6, food: 0.2, edible: true, alive: true, bounce: 0.1, fric: 0.9, mat: 'soft', taste: 'bug' },
  moth: { r: 4, food: 0.15, edible: true, alive: true, flies: true, mat: 'soft', taste: 'bug' },
  grub: { r: 3, food: 0.16, edible: true, bounce: 0.1, fric: 0.9, mat: 'soft', taste: 'bug' },
};
let OBJ_ID = 1;
const OBJS = [];
class Obj {
  constructor(type, x, y, o = {}) {
    this.id = o.id || OBJ_ID++; OBJ_ID = Math.max(OBJ_ID, this.id + 1);
    this.type = type; this.def = OBJDEF[type]; this.r = this.def.r; this.x = x; this.y = y; this.vx = o.vx || 0; this.vy = o.vy || 0; this.a = o.a || rnd(TAU); this.av = 0;
    this.held = null; this.rest = false; this.age = 0; this.moved = 0; this.inJar = false; this.bush = null; this.ripe = 1; this.col = o.col || null; this.noBranch = !!o.noBranch; this.cached = 0; this.seen = 0;
    this.ph = rnd(TAU); this.dir = chance(0.5) ? 1 : -1; this.wait = 0; this.wet = 0; this.lastImpact = 0; this.removed = false;
    if (type === 'pebble' && !this.col) this.col = pick(['#9d978a', '#b2a58c', '#8a8a86', '#a89d8e', '#c0b6a2']);
    if (type === 'button' && !this.col) this.col = pick(['#c2473c', '#e0b23c', '#3c8ac2', '#f0ece0']);
    if (type === 'cap' && !this.col) this.col = pick(['#b83a2e', '#c8c8c0', '#2e6eb8']);
  }
  get food() { return this.def.food || 0; }
  get shiny() { return this.def.shiny || 0; }
}
function spawn(type, x, y, o) { const ob = new Obj(type, x, y, o); OBJS.push(ob); return ob; }
function removeObj(o) { o.removed = true; const i = OBJS.indexOf(o); if (i >= 0) OBJS.splice(i, 1); if (o.held && o.held.release) o.held.release(o); }

// ---------- jar (Aesop's puzzle) ----------
// (the glass jar puzzle is retired: the jar stands far off the page, where nothing goes, so none of its code ever fires)
const Jar = {
  x: -9000, base: SCN.jar.y + 2, iw: 34, h: 118, h0: 40, tip: 0, tipV: 0, tipping: 0,
  get rim() { return this.base - this.h; }, get bottom() { return this.base - 6; },
  get level() { let d = 0; for (const o of OBJS) if (o.inJar && !o.held && !o.def.float && o.def.displace) d += o.def.displace; return Math.max(this.rim + 6, this.bottom - this.h0 - d * 8.5); },
  inside(x, y) { return Math.abs(x - this.x) < this.iw / 2 && y > this.rim - 2 && y < this.base; },
  reset() { // the hand tips it out & it refills
    this.tipping = 1.2; Snd.splash(this.x, this.rim, 0.6);
    for (const o of OBJS) if (o.inJar) { o.inJar = false; o.x = this.x + 24 + rnd(0, 14); o.y = this.rim + 20; o.vx = rnd(60, 160); o.vy = rnd(-120, -40); o.rest = false; o.wet = 1; }
    for (let i = 0; i < 14; i++) Parts.add({ kind: 'drop', x: this.x + 10, y: this.rim + 10, vx: rnd(40, 160), vy: rnd(-160, 0), life: 1.2 });
  },
};
// ---------- berry bush ----------
const Bush = { anchors: [], timer: 20 };
// berry clusters hung on the bush's leaf masses (offsets from the foot of the bush)
const BERRY_SPOTS = [[[-57, -76], [-51, -70], [-63, -66]], [[-29, -110], [-22, -105]], [[7, -134], [14, -129], [1, -126]], [[41, -116], [48, -110]], [[67, -76], [74, -70], [63, -66]],
  [[83, -40], [90, -35]], [[-79, -44], [-85, -38]], [[-15, -76], [-8, -71], [-19, -66]], [[27, -66], [33, -60]], [[-41, -40], [-34, -34], [-46, -32]], [[51, -38], [57, -32]],
  [[-75, -102], [-69, -97]], [[17, -94], [23, -88], [11, -86]], [[91, -66], [97, -60]], [[-5, -46], [2, -40]], [[-95, -18], [-89, -14]]];
const BERRY_GROW = [0.1, 0.55, 0.3, 0.8, 0.45, 0.95, 0.2, 0.65, 0.05, 0.75];
{ const b = SCN.bush; let i = 0;
  for (const cl of BERRY_SPOTS) for (const [dx, dy] of cl) Bush.anchors.push({ x: b.x + dx, y: b.y + dy, berry: null, grow: BERRY_GROW[i++ % BERRY_GROW.length] });
}
function bushUpdate(dt) {
  Bush.timer -= dt;
  for (const an of Bush.anchors) {
    if (an.berry && (an.berry.removed || an.berry.bush !== an)) an.berry = null;
    if (!an.berry) { an.grow += dt / rnd(50, 110) * ecoFruitSet(an, dt); /* (15n: a flower waits for a bee) */ if (an.grow > 1) { an.grow = 0; const o = spawn('berry', an.x, an.y); o.bush = an; o.ripe = 0; an.berry = o; } }
    else if (an.berry.ripe < 1) an.berry.ripe = Math.min(1, an.berry.ripe + dt / 40 * (ECO.on ? 0.005 + 0.995 * seasonK('ripen') : 1)); /* (green all spring; they colour from late summer: 15p) */
    else ecoRipe(an, dt); /* (15n: an overripe berry drops) */
  }
}
// ---------- treat tin ----------
const Tin = { x: SCN.tin.x, y: SCN.tin.y, lid: 0, lidT: 0, openTimer: 0, pry: 0,
  surf: null,
  update(dt) { if (this.openTimer > 0) { this.openTimer -= dt; this.lidT = 1; } else this.lidT = 0; this.lid = damp(this.lid, this.lidT, 9, dt); this.pry = damp(this.pry, 0, 3, dt); },
  open(by) { if (this.openTimer <= 0) Snd.tin(this.x, this.y - 20, 0.8); this.openTimer = 2.2; },
};
Tin.surf = addSurf(new Surface('tin', [[Tin.x - 17, Tin.y - 24], [Tin.x + 17, Tin.y - 24]], 'metal'));

function objSupport(o, y0 = o.y) { // y0: where it was before this step, so a fast fall can't skip past a thin surface
  const s = supportBelow(o.x, Math.min(y0, o.y) + o.r * 0.4, o.noBranch ? 'skipBranches' : null);
  if (o.noBranch && s.s.kind === 'branch') return { s: GROUND, y: groundAt(o.x) };
  return s;
}
function impactSound(o, v, mat) {
  if (v < 40 || W.t - o.lastImpact < 0.06) return; o.lastImpact = W.t;
  const s = clamp(v / 500, 0.1, 1);
  const m = o.def.mat;
  if (m === 'metal' && o.type === 'bell') Snd.bell(o.x, o.y, s);
  else if (m === 'metal') Snd.peck(o.x, o.y, 'metal', s * 0.7);
  else if (m === 'glass') Snd.peck(o.x, o.y, mat === 'stone' ? 'glass' : 'stone', s);
  else if (m === 'stone') { if (mat === 'stone' || mat === 'glass' || mat === 'metal') Snd.click(o.x, o.y, rnd(2500, 3500), 6, 0.02, 0.25 * s); else Snd.thud(o.x, o.y, s * 0.6); }
  else if (m === 'nut') { if (mat === 'stone') Snd.knock(o.x, o.y, s); else Snd.thud(o.x, o.y, s * 0.5); }
  else if (o.def.light) { } else Snd.thud(o.x, o.y, s * 0.4);
  World_onSound && World_onSound(o.type === 'bell' ? 'bell' : 'impact', o.x, o.y, s, o);
}
let World_onSound = null; // set by main: bird hears things
function crackNut(o) {
  Snd.crack(o.x, o.y, 1); World_onSound && World_onSound('crack', o.x, o.y, 1, o);
  removeObj(o);
  const k = spawn('kernel', o.x, o.y - 3, { vx: rnd(-40, 40), vy: -120 }); o.kernel = k;
  spawn('shell', o.x - 3, o.y - 2, { vx: rnd(-90, -30), vy: rnd(-180, -90) });
  spawn('shell', o.x + 3, o.y - 2, { vx: rnd(30, 90), vy: rnd(-180, -90) });
  for (let i = 0; i < 6; i++) Parts.add({ kind: 'crumb', x: o.x, y: o.y, vx: rnd(-80, 80), vy: rnd(-200, -60), life: 3, c: '#8a6a3e' });
  return k;
}
function physics(dt) {
  const G = 900;
  for (const o of OBJS) {
    o.age += dt; o.wet = Math.max(0, o.wet - dt * 0.05);
    if (o.held) { o.rest = false; continue; }
    if ((o.def.junk || o.type === 'leaf' || (o.type === 'berry' && !o.bush)) && o.age > 300 && !o.inJar && Math.abs(o.x - SCN.stump.x) > 40) { o.removed = true; continue; }
    if (o.bush) { const an = o.bush; o.x = an.x + Math.sin(W.t * 1.6 + an.x) * windAt(an.x) * 1.5; o.y = an.y + Math.cos(W.t * 1.3 + an.y) * 0.6; continue; }
    if (o.def.alive) { lifeUpdate(o, dt); if (o.def.flies && !o.grounded) continue; }
    if (o.cached > 0 && o.rest) continue;
    // jar interior
    if (o.inJar || (Jar.inside(o.x, o.y) && o.vy >= 0 && !Jar.tipping)) {
      if (!o.inJar) { o.inJar = true; Snd.plunk(o.x, Jar.level, 0.5); World_onSound && World_onSound('plunk', o.x, o.y, 0.6, o); }
      const lvl = Jar.level;
      if (o.def.float) { const ty = lvl - o.r * 0.3 + Math.sin(W.t * 2 + o.ph) * 0.4; o.vy = damp(o.vy, (ty - o.y) * 6, 6, dt); o.y += o.vy * dt; }
      else { o.vy += G * dt * (o.y > lvl ? 0.25 : 1); if (o.y > lvl) o.vy = Math.min(o.vy, 140); o.y += o.vy * dt; }
      o.x += o.vx * dt; o.vx *= Math.exp(-4 * dt);
      const L = Jar.x - Jar.iw / 2 + o.r, R = Jar.x + Jar.iw / 2 - o.r;
      if (o.x < L) { o.x = L; o.vx = Math.abs(o.vx) * 0.3; } if (o.x > R) { o.x = R; o.vx = -Math.abs(o.vx) * 0.3; }
      if (o.y + o.r > Jar.bottom) { o.y = Jar.bottom - o.r; if (o.vy > 60) Snd.peck(o.x, o.y, 'glass', 0.3); o.vy = 0; }
      if (o.y < Jar.rim - 4) o.inJar = false;
      continue;
    }
    // airborne / ground
    const light = o.def.light;
    if (light) { const w = windAt(o.x); o.vy = damp(o.vy + G * dt * 0.1, 28, 3, dt); o.vx = damp(o.vx, w * 40 + Math.sin(o.age * 3 + o.ph) * 18, 1.5, dt); o.av = Math.sin(o.age * 2.4 + o.ph) * 2; }
    else o.vy += G * dt;
    // the frozen pond: things land on the ice and lie there (they don't sink through it)
    if (Water.ice > 0.02 && isWater(o.x) && !o.inWater && Water.iceAt(o.x) && o.vy >= 0 && o.y + o.r >= W.waterY - 2) {
      const v = o.vy; o.y = W.waterY - 2 - o.r; o.vy = v > 90 ? -v * 0.18 : 0; o.vx *= Math.exp(-1.2 * dt); o.av *= Math.exp(-3 * dt);
      if (v > 90) Snd.peck(o.x, o.y, 'stone', clamp(v / 500, 0.15, 0.5));
    }
    // water
    if (isWater(o.x) && o.y + o.r * 0.3 > W.waterY) {
      if (!o.inWater) { o.inWater = true; o.wet = 1; const v = Math.hypot(o.vx, o.vy); if (v > 60) { Snd.plunk(o.x, W.waterY, clamp(v / 400, 0.2, 1)); Water.disturb(o.x, v * 0.25 * (o.def.weight || 1)); Water.ripple(o.x, 0.6); for (let i = 0; i < 5; i++) Parts.add({ kind: 'drop', x: o.x, y: W.waterY, vx: rnd(-60, 60), vy: rnd(-200, -60), life: 1 }); World_onSound && World_onSound('plunk', o.x, o.y, 0.7, o); } }
      if (o.def.float) { const ty = Water.surfY(o.x) - o.r * 0.25; o.vy = damp(o.vy, (ty - o.y) * 5, 5, dt); o.vx = damp(o.vx, windAt(o.x) * 10, 0.6, dt); }
      else { o.vy = Math.min(o.vy, 70); o.vx *= Math.exp(-3 * dt); }
    } else o.inWater = false;
    const py = o.y; o.x += o.vx * dt; o.y += o.vy * dt; o.a += o.av * dt;
    if (o.x < 20) { o.x = 20; o.vx = Math.abs(o.vx) * 0.5; } if (o.x > W.w - 20) { o.x = W.w - 20; o.vx = -Math.abs(o.vx) * 0.5; }
    // jar outer walls
    if (Math.abs(o.x - Jar.x) < Jar.iw / 2 + 4 + o.r && o.y > Jar.rim && !o.inJar) { const side = o.x < Jar.x ? -1 : 1; o.x = Jar.x + side * (Jar.iw / 2 + 4 + o.r); o.vx = side * Math.abs(o.vx) * 0.4; }
    const sup = objSupport(o, py);
    if (o.y + o.r >= sup.y) {
      const mat = sup.s === GROUND ? groundMat(o.x) : sup.s.mat;
      const vin = o.vy, vHit = vin - (light ? 0 : G * dt); /* (less the pull of this one step: a thing lying still gains G·dt each step and is put back; at a slow frame, 45 ms or more, that alone passed for a fall, and every object lying anywhere knocked at once) */
      o.y = sup.y - o.r; o.noBranch = false;
      if (vHit > 30) {
        if (o.def.nut && o.type === 'walnut') { const th = mat === 'stone' ? 420 : mat === 'wood' || mat === 'metal' ? 640 : 900; if (vin > th && chance(0.55 + (vin - th) / 500)) { o.crackedOn = mat; crackNut(o); continue; } }
        impactSound(o, vHit, mat);
      }
      o.vy = vin > 60 ? -vin * o.def.bounce : 0;
      const sl = sup.s.slope ? sup.s.slope(o.x) : 0;
      o.vx += sl * G * dt * (o.type === 'marble' ? 0.75 : o.type === 'walnut' || o.type === 'pebble' || o.type === 'berry' ? 0.45 : 0.1);
      o.vx *= Math.exp(-(o.def.fric || 0.5) * 6 * dt);
      if (o.type === 'acorn' && Math.abs(o.vx) < 8) o.vx = 0; // (an acorn settles in the grass instead of creeping on down the knoll)
      if (!light && o.type !== 'feather' && o.type !== 'stick' && o.type !== 'cap' && o.type !== 'coin' && o.type !== 'button') o.av = o.vx / o.r; else o.av *= 0.8;
      if (o.type === 'stick') { const d = ((o.a - Math.atan(sl)) % TAU + TAU * 1.5) % TAU - PI; o.a -= d * Math.min(1, dt * 8); } /* (a stick lies along whatever it rests on, not stood up through a limb) */
      o.rest = Math.abs(o.vx) < 3 && Math.abs(o.vy) < 3;
      if (o.type === 'marble' && Math.abs(o.vx) > 15 && chance(dt * 6)) Snd.click(o.x, o.y, 900, 1, 0.05, 0.03 * Math.min(1, Math.abs(o.vx) / 100));
      if (o.type === 'bell' && Math.abs(o.vx) > 40 && chance(dt * 4)) Snd.bell(o.x, o.y, 0.25);
    } else o.rest = false;
    if (Math.abs(o.vx) + Math.abs(o.vy) > 20) o.moved = W.t;
  }
  for (let i = OBJS.length - 1; i >= 0; i--) if (OBJS[i].removed && !OBJS[i].held) OBJS.splice(i, 1);
  // circle collisions among loose objects
  for (let i = 0; i < OBJS.length; i++) {
    const a = OBJS[i]; if (a.held || a.bush || a.cached || a.def.flies) continue;
    for (let j = i + 1; j < OBJS.length; j++) {
      const b = OBJS[j]; if (b.held || b.bush || b.cached || b.def.flies || a.inJar !== b.inJar) continue;
      const dx = b.x - a.x, dy = b.y - a.y, rr = a.r + b.r; if (Math.abs(dx) > rr || Math.abs(dy) > rr) continue;
      const d = Math.hypot(dx, dy); if (d >= rr || d < 0.001) continue;
      const nx = dx / d, ny = dy / d, ov = (rr - d); const wa = (a.def.weight || 1), wb = (b.def.weight || 1), ka = wb / (wa + wb), kb = wa / (wa + wb);
      a.x -= nx * ov * ka; a.y -= ny * ov * ka; b.x += nx * ov * kb; b.y += ny * ov * kb;
      const rv = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny; if (rv < 0) { const imp = -rv * 0.8; a.vx -= nx * imp * ka; a.vy -= ny * imp * ka; b.vx += nx * imp * kb; b.vy += ny * imp * kb; if (-rv > 60) impactSound(a, -rv * 0.6, b.def.mat); }
    }
  }
}
// living things: beetles crawl, moths flutter
function lifeUpdate(o, dt) {
  if (o.type === 'beetle') {
    if (!o.rest) return; o.wait -= dt;
    if (o.wait < 0) { if (chance(0.4)) { o.dir = -o.dir; } o.wait = rnd(1, 4); o.walk = chance(0.7) ? rnd(6, 14) : 0; }
    if (o.walk) { o.x += o.dir * o.walk * dt; if (isWater(o.x + o.dir * 6)) o.dir = -o.dir; }
    o.a = o.dir > 0 ? 0 : PI;
    if (o.age > 160 && chance(dt * 0.02)) removeObj(o);
  } else if (o.type === 'moth') {
    if (o.grounded) return;
    o.tx = o.tx || o.x; o.ty = o.ty || o.y;
    if (chance(dt * 0.6) || dist(o.x, o.y, o.tx, o.ty) < 8) { o.tx = clamp(o.x + rnd(-120, 120), 1000, 3300); o.ty = clamp(groundAt(o.tx) - rnd(20, 140), 600, 1100); }
    const ax = (o.tx - o.x) * 0.8 + Math.sin(o.age * 7 + o.ph) * 60, ay = (o.ty - o.y) * 0.8 + Math.cos(o.age * 9 + o.ph) * 60;
    o.vx = damp(o.vx, ax, 3, dt); o.vy = damp(o.vy, ay, 3, dt); o.x += o.vx * dt; o.y += o.vy * dt;
    if (o.flee) { o.vy -= 40; o.flee = false; }
    if (o.age > 120 && chance(dt * 0.05)) { o.tx = o.x + rnd(-1, 1) * 1500; o.ty = 300; if (o.age > 140) removeObj(o); }
  }
}
// ---------- drawing ----------
// ---------- the storybook's objects: flat two-tone paper, no gloss ----------
// Anything that was shaded round or glinted (nuts, berries, pebbles, the marble, the bell, coins, beetles) is a flat disc
// of card with a smaller, paler disc laid on it a little up and to the left. Under the pond it is the same shapes, tinted
// toward the water's colour, and solid (paper isn't see-through).
const SB_OBJ = { walnut: ['#b4875c', '#d6b17e'], pebble: null, marble: ['#5c9fe0', '#a9cdf2'], coin: ['#dcb862', '#f2d891'], bell: ['#dcb24e', '#f0d488'], beetle: ['#3f7f72', '#6fb39a'] };
const sbTint = (c, w, k) => { const a = parseCol(c), b = parseCol(w); return pcol([lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k), 1]); };
function sbObj(ctx, o, r, a) {
  const t = o.type; let C = SB_OBJ[t];
  if (t === 'pebble') C = [o.col, sbTint(o.col, '#ffffff', 0.35)];
  else if (t === 'berry') { const rc = o.ripe >= 1 ? '#d2455a' : sbTint('#9fbe56', '#d2455a', o.ripe); C = [rc, sbTint(rc, '#ffffff', 0.32)]; }
  const wet = ctx.globalAlpha < 0.99 && typeof submerged === 'function' && submerged(o);
  if (wet) { // seen through the pond: solid, tinted to the water around it
    const w = Water.sbCols()[1], base = C ? C[0] : '#c9a27a'; ctx.globalAlpha = 1;
    ctx.fillStyle = sbTint(base, w, 0.55); ctx.beginPath(); ctx.ellipse(0, 0, r * 1.05, r * 0.9, a * 0.2, 0, TAU); ctx.fill();
    ctx.fillStyle = sbTint(sbTint(base, '#ffffff', 0.3), w, 0.5); ctx.beginPath(); ctx.ellipse(-r * 0.28, -r * 0.3, r * 0.5, r * 0.38, 0, 0, TAU); ctx.fill(); return true;
  }
  if (!C) return false;
  if (t === 'bell') { // a bell of card, its lit side a paler strip, the loop and clapper little discs
    ctx.rotate(Math.sin(a) * 0.5); const B = new Path2D(); B.moveTo(-r, r * 0.55); B.quadraticCurveTo(-r * 0.7, -r * 0.9, 0, -r * 0.85); B.quadraticCurveTo(r * 0.7, -r * 0.9, r, r * 0.55); B.closePath();
    const L = new Path2D(); L.arc(0, -r * 0.98, 1.9, 0, TAU); L.arc(0, -r * 0.98, 0.9, 0, TAU, true); ctx.fillStyle = C[0]; ctx.fill(L, 'evenodd'); ctx.fill(B);
    ctx.save(); ctx.clip(B); ctx.fillStyle = C[1]; ctx.beginPath(); ctx.ellipse(-r * 0.45, -r * 0.1, r * 0.35, r, 0.15, 0, TAU); ctx.fill(); ctx.restore();
    ctx.fillStyle = '#a07a3a'; ctx.beginPath(); ctx.arc(0, r * 0.62, 1.4, 0, TAU); ctx.fill(); return true;
  }
  if (t === 'beetle') {
    if (o.dir < 0) ctx.scale(-1, 1); const lg = Math.sin(W.t * 20) * (o.walk ? 1 : 0); ctx.fillStyle = '#3d3a4a';
    for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.moveTo(-2 + i * 1.5, 0.3); ctx.lineTo(-2.6 + i * 1.8 + lg * (i % 2 ? 1 : -1), 2.8); ctx.lineTo(-1.6 + i * 1.8 + lg * (i % 2 ? 1 : -1), 2.8); ctx.lineTo(-1 + i * 1.5, 0.3); ctx.fill(); }
    ctx.fillStyle = C[0]; ctx.beginPath(); ctx.ellipse(0, -0.8, 3.6, 2.4, 0, 0, TAU); ctx.fill(); ctx.fillStyle = C[1]; ctx.beginPath(); ctx.ellipse(-0.9, -1.6, 1.9, 1, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = '#3d3a4a'; ctx.beginPath(); ctx.arc(3.4, -0.6, 1.2, 0, TAU); ctx.fill(); return true;
  }
  // a disc (or a flat oval, for a coin seen edge-on) and its paler disc
  const rx = t === 'walnut' ? r * 1.05 : t === 'pebble' ? r * 1.12 : r, ry = t === 'coin' ? r * 0.38 : t === 'walnut' ? r * 0.92 : t === 'pebble' ? r * 0.86 : r;
  ctx.rotate(t === 'coin' ? a * 0.15 : t === 'pebble' ? a * 0.3 : 0);
  ctx.fillStyle = C[0]; ctx.beginPath(); ctx.ellipse(0, 0, rx, ry, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = C[1]; ctx.beginPath(); ctx.ellipse(-rx * 0.22, -ry * 0.24, rx * 0.55, ry * 0.5, 0, 0, TAU); ctx.fill();
  if (t === 'walnut') { ctx.rotate(a); ctx.fillStyle = C[0]; ctx.beginPath(); ctx.moveTo(-r, 0); ctx.quadraticCurveTo(0, -1.2, r, 0); ctx.quadraticCurveTo(0, 0.4, -r, 0); ctx.fill(); } // the seam: a thin lens of the darker tone
  if (t === 'berry') { ctx.fillStyle = '#6d5a4a'; ctx.fillRect(-0.6, -r - 0.5, 1.2, 1.4); if (o.bush) { ctx.beginPath(); ctx.moveTo(-0.4, -r); ctx.lineTo(0.6, -r - 5); ctx.lineTo(1.4, -r - 5); ctx.lineTo(0.5, -r); ctx.fill(); } }
  return true;
}
function drawObj(ctx, o) {
  const x = o.x, y = o.y, r = o.r; let a = o.a;
  ctx.save(); ctx.translate(x, y);
  const t = o.type;
  if (STORY.on && sbObj(ctx, o, r, a)) { ctx.restore(); return; }
  if (t === 'walnut') {
    ctx.rotate(a); const g = ctx.createRadialGradient(-2.5, -3, 1, 0, 0, r * 1.2); g.addColorStop(0, '#c9a370'); g.addColorStop(0.6, '#8f6a40'); g.addColorStop(1, '#4e3820'); ctx.fillStyle = g;
    ctx.beginPath(); ctx.ellipse(0, 0, r * 1.05, r * 0.92, 0, 0, TAU); ctx.fill();
    ctx.strokeStyle = 'rgba(60,40,20,0.6)'; ctx.lineWidth = 0.7; ctx.beginPath(); ctx.moveTo(-r, 0); ctx.bezierCurveTo(-3, -1.5, 3, 1.5, r, 0); ctx.stroke();
    for (let i = 0; i < 5; i++) { ctx.beginPath(); ctx.arc(-3 + i * 1.6, -2 + (i % 2) * 4, 1.6, 0.5, 2.5); ctx.stroke(); }
  } else if (t === 'kernel') {
    ctx.rotate(a); ctx.fillStyle = '#d9bf8c'; ctx.beginPath(); for (let i = 0; i < 4; i++) ctx.arc(-2.4 + i * 1.6, (i % 2) * 1.2 - 0.6, 2.3, 0, TAU); ctx.fill(); ctx.strokeStyle = 'rgba(140,100,50,0.6)'; ctx.lineWidth = 0.5; ctx.beginPath(); ctx.moveTo(-3, 0); ctx.lineTo(3, 0); ctx.stroke();
  } else if (t === 'shell') {
    ctx.rotate(a); ctx.fillStyle = '#7a5a36'; ctx.beginPath(); ctx.ellipse(0, 0, r, r * 0.8, 0, 0, PI); ctx.fill(); ctx.fillStyle = '#c4a272'; ctx.beginPath(); ctx.ellipse(0, 0, r * 0.8, r * 0.25, 0, 0, TAU); ctx.fill();
  } else if (t === 'berry') {
    const rc = o.ripe >= 1 ? '#c0192c' : mixHex('#8fae3c', '#c0192c', o.ripe);
    const g = ctx.createRadialGradient(-1.2, -1.3, 0.3, 0, 0, r); g.addColorStop(0, shade(rc.startsWith('#') ? rc : '#c0192c', 0.35)); g.addColorStop(1, rc); ctx.fillStyle = o.ripe >= 1 ? g : rc;
    ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.fill(); ctx.fillStyle = 'rgba(255,255,255,0.75)'; ctx.beginPath(); ctx.arc(-1.2, -1.3, 0.9, 0, TAU); ctx.fill();
    ctx.fillStyle = '#3a2a1a'; ctx.fillRect(-0.6, -r - 0.5, 1.2, 1.4);
    if (o.bush) { ctx.strokeStyle = '#4a3a22'; ctx.lineWidth = 0.6; ctx.beginPath(); ctx.moveTo(0, -r); ctx.lineTo(1, -r - 5); ctx.stroke(); }
  } else if (t === 'pebble') {
    ctx.rotate(a * 0.3); const g = ctx.createRadialGradient(-1.6, -2, 0.5, 0, 0, r * 1.2); g.addColorStop(0, shade(o.col, 0.35)); g.addColorStop(1, shade(o.col, -0.3)); ctx.fillStyle = g;
    ctx.beginPath(); ctx.ellipse(0, 0, r * 1.12, r * 0.86, 0, 0, TAU); ctx.fill();
  } else if (t === 'marble') {
    const g = ctx.createRadialGradient(-1.8, -2, 0.4, 0, 0, r); g.addColorStop(0, '#d8f0ff'); g.addColorStop(0.35, '#4f9bea'); g.addColorStop(1, '#173f8a'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.fill();
    ctx.rotate(a); ctx.strokeStyle = 'rgba(240,250,255,0.55)'; ctx.lineWidth = 0.9; ctx.beginPath(); ctx.arc(0, 0, r * 0.55, 0.3, 2.4); ctx.stroke(); ctx.rotate(-a);
    ctx.fillStyle = 'rgba(255,255,255,0.9)'; ctx.beginPath(); ctx.arc(-1.8, -2.1, 1.1, 0, TAU); ctx.fill();
  } else if (t === 'bell') {
    ctx.rotate(Math.sin(a) * 0.5); const g = ctx.createLinearGradient(-r, 0, r, 0); g.addColorStop(0, '#7a5a1c'); g.addColorStop(0.4, '#e8c060'); g.addColorStop(1, '#8a6420'); ctx.fillStyle = g;
    ctx.beginPath(); ctx.moveTo(-r, r * 0.55); ctx.quadraticCurveTo(-r * 0.7, -r * 0.9, 0, -r * 0.85); ctx.quadraticCurveTo(r * 0.7, -r * 0.9, r, r * 0.55); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#6b4c18'; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(0, -r * 0.95, 1.8, 0, TAU); ctx.stroke(); ctx.fillStyle = '#4a3410'; ctx.beginPath(); ctx.arc(0, r * 0.6, 1.4, 0, TAU); ctx.fill();
  } else if (t === 'cap') {
    ctx.rotate(a * 0.2); ctx.fillStyle = shade(o.col, -0.2); ctx.beginPath(); for (let i = 0; i < 21; i++) { const aa = i / 21 * PI; ctx.lineTo(Math.cos(aa + PI) * r * (i % 2 ? 1 : 0.9), -Math.abs(Math.sin(aa)) * 2.2 - (i % 2 ? 0 : 0.5)); } ctx.lineTo(r, 1.5); ctx.lineTo(-r, 1.5); ctx.fill();
    ctx.fillStyle = shade(o.col, 0.3); ctx.fillRect(-r * 0.8, -2.2, r * 1.6, 1.2);
  } else if (t === 'button') {
    ctx.rotate(a * 0.2); ctx.fillStyle = o.col; ctx.beginPath(); ctx.ellipse(0, 0, r, r * 0.45, 0, 0, TAU); ctx.fill(); ctx.fillStyle = 'rgba(0,0,0,0.4)'; for (const [u, v] of [[-1, -0.4], [1, -0.4], [-1, 0.5], [1, 0.5]]) { ctx.beginPath(); ctx.arc(u, v, 0.5, 0, TAU); ctx.fill(); }
  } else if (t === 'coin') {
    ctx.rotate(a * 0.15); const g = ctx.createLinearGradient(-r, -2, r, 2); g.addColorStop(0, '#8a6a20'); g.addColorStop(0.5, '#f2d27a'); g.addColorStop(1, '#9a7428'); ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(0, 0, r, r * 0.38, 0, 0, TAU); ctx.fill(); ctx.strokeStyle = 'rgba(90,60,10,0.6)'; ctx.lineWidth = 0.5; ctx.stroke();
  } else if (t === 'feather') {
    ctx.rotate(a); drawFeatherShape(ctx, 15, o.col || '#2f62d8');
  } else if (t === 'leaf') {
    ctx.rotate(a); ctx.fillStyle = o.col || '#b88a3a'; ctx.beginPath(); leafShape(ctx, -6, 0, 12, 4.5, 0); ctx.fill(); ctx.strokeStyle = 'rgba(80,50,20,0.5)'; ctx.lineWidth = 0.5; ctx.beginPath(); ctx.moveTo(-6, 0); ctx.lineTo(6, 0); ctx.stroke();
  } else if (t === 'stick') {
    ctx.rotate(a); const L = o.def.len; ctx.strokeStyle = '#6a5038'; ctx.lineWidth = 2.6; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(-L / 2, 0.5); ctx.quadraticCurveTo(0, -1.2, L / 2, 0.8); ctx.stroke(); ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(L * 0.1, -0.4); ctx.lineTo(L * 0.22, -5); ctx.stroke();
    ctx.strokeStyle = 'rgba(200,170,120,0.5)'; ctx.lineWidth = 0.6; ctx.beginPath(); ctx.moveTo(-L / 2, -0.4); ctx.lineTo(L / 2, -0.2); ctx.stroke();
  } else if (t === 'treat') {
    ctx.rotate(a); const wig = Math.sin(W.t * 9 + o.ph) * 0.35; ctx.strokeStyle = '#e2c98f'; ctx.lineWidth = 2.6; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(-4.5, 0); ctx.quadraticCurveTo(0, -2 + wig * 6, 4.5, wig * 2); ctx.stroke();
    ctx.strokeStyle = 'rgba(150,110,50,0.6)'; ctx.lineWidth = 0.5; for (let i = -3; i <= 3; i += 1.5) { ctx.beginPath(); ctx.moveTo(i, -1.8 + wig); ctx.lineTo(i, 0.8 + wig); ctx.stroke(); }
  } else if (t === 'grub') { // a green caterpillar dug from the soil
    ctx.rotate(a); const wig = Math.sin(W.t * 7 + (o.ph || 0)) * 0.4; ctx.strokeStyle = '#7da23a'; ctx.lineWidth = 2.4; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(-3.6, 0); ctx.quadraticCurveTo(0, -1.6 + wig * 4, 3.6, wig); ctx.stroke();
    ctx.fillStyle = '#3e5520'; ctx.beginPath(); ctx.arc(3.6, wig, 1.2, 0, TAU); ctx.fill();
  } else if (t === 'beetle') {
    if (o.dir < 0) ctx.scale(-1, 1);
    ctx.strokeStyle = '#1a1a14'; ctx.lineWidth = 0.6; const lg = Math.sin(W.t * 20) * (o.walk ? 1 : 0);
    for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.moveTo(-1.5 + i * 1.5, 0.5); ctx.lineTo(-2.5 + i * 1.8 + lg * (i % 2 ? 1 : -1), 2.8); ctx.stroke(); }
    const g = ctx.createRadialGradient(-0.5, -1.5, 0.2, 0, -0.5, 4); g.addColorStop(0, '#4fae8a'); g.addColorStop(0.5, '#1f5a52'); g.addColorStop(1, '#0d1a1a'); ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(0, -0.8, 3.6, 2.4, 0, 0, TAU); ctx.fill(); ctx.fillStyle = '#111'; ctx.beginPath(); ctx.arc(3.4, -0.6, 1.2, 0, TAU); ctx.fill();
  } else if (t === 'moth') {
    const f = Math.sin(o.age * 38 + o.ph); ctx.fillStyle = '#d8cdb0'; ctx.beginPath(); ctx.ellipse(-1, -1.5 * f, 4.5, 2.8 * Math.abs(f) + 0.6, -0.5 * f, 0, TAU); ctx.fill(); ctx.fillStyle = '#7a6a50'; ctx.fillRect(-2, -0.7, 4.4, 1.4);
  }
  ctx.restore();
  // glint
  if (o.shiny && !o.held && W.night < 0.6 && chance(0.008 * o.shiny)) Parts.add({ kind: 'spark', x: o.x + rnd(-2, 2), y: o.y - o.r * 0.5, vx: 0, vy: -4, life: 0.5 });
}
function drawFeatherShape(ctx, L, col) {
  ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(-L / 2, 0); ctx.quadraticCurveTo(-L * 0.1, -3.2, L / 2, -0.6); ctx.quadraticCurveTo(0, 2.6, -L / 2, 0); ctx.fill();
  ctx.strokeStyle = 'rgba(15,20,40,0.55)'; ctx.lineWidth = 0.6; for (let i = 0; i < 4; i++) { const xx = -L * 0.25 + i * L * 0.18; ctx.beginPath(); ctx.moveTo(xx, -2); ctx.lineTo(xx + 1.2, 1.4); ctx.stroke(); }
  ctx.strokeStyle = 'rgba(230,235,245,0.8)'; ctx.lineWidth = 0.5; ctx.beginPath(); ctx.moveTo(-L / 2 - 2, 0.3); ctx.lineTo(L / 2, -0.5); ctx.stroke();
}
// the storybook's jar: a sheet of mint cellophane in the shape of a jar (round shoulders, a neck, a screw band round the
// rim), the water inside a flat band, and white strips of cut vellum where the light catches it
function jarShape(j, L, R) {
  const P = new Path2D(), nL = j.x - j.iw / 2 - 1, nR = j.x + j.iw / 2 + 1, sh = j.rim + 22, b = j.base;
  P.moveTo(nL, j.rim); P.lineTo(nL, j.rim + 8); P.quadraticCurveTo(L, j.rim + 9, L, sh); P.lineTo(L, b - 5); P.quadraticCurveTo(L, b, L + 5, b); P.lineTo(R - 5, b); P.quadraticCurveTo(R, b, R, b - 5);
  P.lineTo(R, sh); P.quadraticCurveTo(R, j.rim + 9, nR, j.rim + 8); P.lineTo(nR, j.rim); P.closePath(); return P;
}
function drawJarPaper(ctx, front) {
  const j = Jar; if (!onScreen(j.x, j.base - 60, 120)) return;
  const tilt = Math.sin(clamp(j.tipping) * PI) * 0.5; ctx.save(); ctx.translate(j.x + 24, j.base); ctx.rotate(tilt); ctx.translate(-j.x - 24, -j.base);
  const L = j.x - j.iw / 2 - 7, R = j.x + j.iw / 2 + 7, lvl = j.level, P = jarShape(j, L, R);
  if (!front) { // the back of the jar and the water in it
    pfill(ctx, P, 'rgba(178,228,210,0.58)', 0.7);
    ctx.save(); ctx.clip(P); ctx.fillStyle = '#8fd6cf'; ctx.fillRect(L, lvl, R - L, j.base - lvl); ctx.fillStyle = '#bfe9e2'; ctx.fillRect(L, lvl, R - L, 2.5); ctx.restore();
  } else { // the front sheet, the vellum glints, the screw band and the thick base
    ctx.save(); ctx.clip(P);
    ctx.fillStyle = 'rgba(196,236,220,0.3)'; ctx.fillRect(L, j.rim - 2, R - L, j.base - j.rim + 2);
    ctx.fillStyle = '#c3e8de'; ctx.fillRect(L, j.bottom, R - L, j.base - j.bottom);
    ctx.fillStyle = 'rgba(255,255,255,0.82)'; ctx.beginPath(); ctx.moveTo(L + 4, j.rim + 24); ctx.lineTo(L + 8.5, j.rim + 21); ctx.lineTo(L + 8.5, j.bottom - 10); ctx.lineTo(L + 4, j.bottom - 8); ctx.fill();
    ctx.beginPath(); ctx.moveTo(L + 11, j.rim + 22); ctx.lineTo(L + 12.6, j.rim + 21.5); ctx.lineTo(L + 12.6, j.rim + 44); ctx.lineTo(L + 11, j.rim + 45); ctx.fill();
    ctx.beginPath(); ctx.moveTo(R - 6, j.rim + 26); ctx.lineTo(R - 4.4, j.rim + 25); ctx.lineTo(R - 4.4, j.rim + 38); ctx.lineTo(R - 6, j.rim + 39); ctx.fill();
    ctx.restore();
    const B = new Path2D(); B.rect(j.x - j.iw / 2 - 2.5, j.rim - 3, j.iw + 5, 6.5); pfill(ctx, B, '#f2c7a3', 0.6);
    ctx.fillStyle = '#f9dcc0'; ctx.fillRect(j.x - j.iw / 2 - 2.5, j.rim - 3, j.iw + 5, 2); ctx.fillStyle = '#e3ad94'; ctx.fillRect(j.x - j.iw / 2 - 2.5, j.rim + 1.5, j.iw + 5, 2);
  }
  ctx.restore();
}
function drawJarBack(ctx) {
  if (STORY.on) return drawJarPaper(ctx, false);
  const j = Jar; if (!onScreen(j.x, j.base - 60, 120)) return;
  const tilt = Math.sin(clamp(j.tipping) * PI) * 0.5; ctx.save(); ctx.translate(j.x + 24, j.base); ctx.rotate(tilt); ctx.translate(-j.x - 24, -j.base);
  const L = j.x - j.iw / 2 - 4, R = j.x + j.iw / 2 + 4;
  ctx.fillStyle = 'rgba(190,220,225,0.12)'; ctx.fillRect(L, j.rim, R - L, j.base - j.rim);
  // water inside
  const lvl = j.level; const g = ctx.createLinearGradient(0, lvl, 0, j.bottom); g.addColorStop(0, 'rgba(120,175,185,0.55)'); g.addColorStop(1, 'rgba(50,95,100,0.7)');
  ctx.fillStyle = g; ctx.fillRect(j.x - j.iw / 2, lvl + Math.sin(W.t * 2) * 0.3, j.iw, j.bottom - lvl);
  ctx.restore();
}
function drawJarFront(ctx) {
  if (STORY.on) return drawJarPaper(ctx, true);
  const j = Jar; if (!onScreen(j.x, j.base - 60, 120)) return;
  const tilt = Math.sin(clamp(j.tipping) * PI) * 0.5; ctx.save(); ctx.translate(j.x + 24, j.base); ctx.rotate(tilt); ctx.translate(-j.x - 24, -j.base);
  const L = j.x - j.iw / 2 - 4, R = j.x + j.iw / 2 + 4, lvl = j.level;
  ctx.strokeStyle = 'rgba(230,245,250,0.55)'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(L, j.rim); ctx.lineTo(L, j.base - 4); ctx.quadraticCurveTo(L, j.base, L + 6, j.base); ctx.lineTo(R - 6, j.base); ctx.quadraticCurveTo(R, j.base, R, j.base - 4); ctx.lineTo(R, j.rim); ctx.stroke();
  ctx.fillStyle = 'rgba(200,230,235,0.35)'; ctx.fillRect(L, j.bottom, R - L, 6);
  ctx.strokeStyle = 'rgba(240,250,255,0.75)'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.ellipse(j.x, j.rim, (R - L) / 2, 3, 0, 0, TAU); ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.45)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(L + 5, j.rim + 10); ctx.lineTo(L + 5, j.base - 12); ctx.stroke();
  ctx.lineWidth = 0.8; ctx.beginPath(); ctx.moveTo(R - 6, j.rim + 14); ctx.lineTo(R - 6, j.rim + 50); ctx.stroke();
  ctx.strokeStyle = 'rgba(230,245,250,0.6)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.ellipse(j.x, lvl, j.iw / 2, 1.6, 0, 0, TAU); ctx.stroke();
  ctx.restore();
}
// the storybook's treat tin: a pastel pink tin with a cream label band and a little cut-paper worm on it; a deeper pink lid
function drawTinPaper(ctx) {
  const t = Tin; if (!onScreen(t.x, t.y, 80)) return;
  const x = t.x, y = t.y + 3, w = SCN.tin.w, h = SCN.tin.h, X = x - w / 2;
  const P = new Path2D(); P.moveTo(X, y - h); P.lineTo(X + w, y - h); P.lineTo(X + w, y - 2); P.quadraticCurveTo(X + w, y, X + w - 2, y); P.lineTo(X + 2, y); P.quadraticCurveTo(X, y, X, y - 2); P.closePath();
  pfill(ctx, P, '#e9b3b8', 0.8);
  ctx.save(); ctx.clip(P);
  ctx.fillStyle = '#d99aa3'; ctx.fillRect(X + w * 0.72, y - h, w * 0.3, h); // its shaded side
  ctx.fillStyle = '#fbefdc'; ctx.fillRect(X - 1, y - h * 0.66, w + 2, h * 0.36); // the label band
  ctx.fillStyle = '#f0dcc4'; ctx.fillRect(X + w * 0.72, y - h * 0.66, w * 0.3, h * 0.36);
  ctx.restore();
  // the motif: a little worm of cut paper in three humps
  const wy = y - h * 0.48, M = new Path2D(); for (let i = 0; i < 3; i++) { const mx = x - 6 + i * 4.4; M.moveTo(mx + 2.6, wy); M.ellipse(mx, wy - (i % 2) * 1.2, 2.6, 1.9, 0, 0, TAU); }
  ctx.fillStyle = '#e8a07c'; ctx.fill(M); ctx.fillStyle = '#6b4a66'; ctx.beginPath(); ctx.arc(x + 3.6, wy - 0.4, 0.6, 0, TAU); ctx.fill();
  if (t.lid > 0.3) { ctx.fillStyle = '#9a6a7c'; ctx.fillRect(X + 2, y - h, w - 4, 3); ctx.fillStyle = '#f2d590'; for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.ellipse(x - 10 + i * 6.5, y - h + 1.2, 2.4, 1, 0, 0, TAU); ctx.fill(); } }
  // the lid, hinged on the left
  ctx.save(); ctx.translate(X - 1, y - h); ctx.rotate(-t.lid * 1.9 - t.pry * 0.3);
  const Ld = new Path2D(); Ld.moveTo(0, 1); Ld.lineTo(0, -3); Ld.quadraticCurveTo(0, -4.5, 1.5, -4.5); Ld.lineTo(w + 0.5, -4.5); Ld.quadraticCurveTo(w + 2, -4.5, w + 2, -3); Ld.lineTo(w + 2, 1); Ld.closePath();
  pfill(ctx, Ld, '#d98e9a', 0.6); ctx.fillStyle = '#f0bfc4'; ctx.fillRect(1.5, -4.5, w - 1, 1.6);
  ctx.restore();
}
function drawTin(ctx) {
  if (STORY.on) return drawTinPaper(ctx);
  const t = Tin; if (!onScreen(t.x, t.y, 80)) return;
  const x = t.x, y = t.y + 3, w = SCN.tin.w, h = SCN.tin.h;
  const g = ctx.createLinearGradient(x - w / 2, 0, x + w / 2, 0); g.addColorStop(0, '#4a5a5e'); g.addColorStop(0.35, '#9fb2b0'); g.addColorStop(0.55, '#c8d4d0'); g.addColorStop(1, '#55625f');
  ctx.fillStyle = g; ctx.fillRect(x - w / 2, y - h, w, h);
  ctx.fillStyle = 'rgba(160,60,40,0.75)'; ctx.fillRect(x - w / 2, y - h * 0.62, w, h * 0.32);
  ctx.fillStyle = 'rgba(240,220,180,0.8)'; ctx.font = '5px Georgia'; ctx.textAlign = 'center'; ctx.fillText('TREATS', x, y - h * 0.4);
  if (!STORY.on) { ctx.strokeStyle = 'rgba(30,35,35,0.6)'; ctx.lineWidth = 0.8; ctx.strokeRect(x - w / 2, y - h, w, h); }
  // lid hinged on the left
  ctx.save(); ctx.translate(x - w / 2 - 1, y - h); ctx.rotate(-t.lid * 1.9 - t.pry * 0.3);
  const lg = ctx.createLinearGradient(0, -4, 0, 2); lg.addColorStop(0, '#d6e0dc'); lg.addColorStop(1, '#6a7a78'); ctx.fillStyle = lg; ctx.fillRect(0, -4, w + 2, 5); if (!STORY.on) { ctx.strokeStyle = 'rgba(30,35,35,0.6)'; ctx.strokeRect(0, -4, w + 2, 5); }
  ctx.restore();
  if (t.lid > 0.3) { ctx.fillStyle = '#2a2420'; ctx.fillRect(x - w / 2 + 2, y - h, w - 4, 3); ctx.fillStyle = '#e2c98f'; for (let i = 0; i < 4; i++) ctx.fillRect(x - 12 + i * 6, y - h + 0.5, 4, 1.6); }
}
