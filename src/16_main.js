// ---------- main: setup, input, camera, persistence, loop ----------
const canvas = document.getElementById('c');
const ctx = canvas.getContext('2d', { alpha: false });
const SCREEN = ctx;
const LAND = { c: null, g: null, on: false }; /* the land drawn apart from the sky, to take the evening's light alone */
let bird = null, mind = null, MEM = null, started = false;
const SAVE_KEY = 'azurine.v1';
function loadMem() {
  if (SEARCH.has('reset')) try { localStorage.removeItem(SAVE_KEY); } catch (e) { }
  try { const s = localStorage.getItem(SAVE_KEY); if (s) { const m = JSON.parse(s); if (m && m.v === 3) { loadedSave = true; const M = sanitize(defaultMemory(), m); M.trust = clamp(M.trust, -1, 1); M.fam = clamp(M.fam); M.sessions = clamp(Math.round(M.sessions), 0, 1e6); return M; } } } catch (e) { }
  return defaultMemory();
}
let loadedSave = false;
// a save is only trusted field by field: each value must have the type of the default it replaces, numbers must be finite,
// lists are capped; anything else falls back to the default (old saves, hand-edited or damaged ones can't break the page)
const finiteXY = o => o && typeof o === 'object' && ['x', 'y'].every(k => !(k in o) || Number.isFinite(o[k]));
function sanitize(def, v, depth = 0) {
  if (v === undefined || v === null || depth > 6) return def;
  if (def === null) return typeof v === 'object' ? (Array.isArray(v) ? v.filter(finiteXY).slice(-200) : finiteXY(v) ? v : null) : null;
  if (typeof def === 'number') return Number.isFinite(v) ? v : def;
  if (typeof def === 'string' || typeof def === 'boolean') return typeof v === typeof def ? v : def;
  if (Array.isArray(def)) return Array.isArray(v) ? v.filter(finiteXY).slice(-40) : def;
  if (typeof def === 'object') {
    if (typeof v !== 'object' || Array.isArray(v)) return def;
    const keys = Object.keys(def), out = {};
    if (!keys.length) { for (const k in v) { const x = v[k]; if (x !== null && x !== undefined && (typeof x !== 'number' || Number.isFinite(x))) out[k] = x; } return out; } // open-ended maps (know, heard...)
    for (const k in v) if (!(k in def)) out[k] = v[k]; // fields from newer versions ride along untouched
    for (const k of keys) out[k] = sanitize(def[k], v[k], depth + 1);
    return out;
  }
  return def;
}
const finiteDrives = d => { const o = {}; if (d && typeof d === 'object') for (const k in d) if (Number.isFinite(d[k])) o[k] = clamp(d[k]); return o; };
function saveMem() {
  if (!MEM || !bird || savingOff || stepErrs > 0) return;
  MEM.lastSeen = Date.now(); MEM.heard = bird.voice.heard;
  MEM.objects = OBJS.filter(o => !o.bush && !o.def.alive && o.type !== 'shell').map(o => ({ id: o.id, t: o.type, x: Math.round(o.x), y: Math.round(o.y), c: o.cached, ow: o.cacheOwner || undefined, col: o.col, j: o.inJar ? 1 : 0 }));
  if (bird.surf && bird.surf.kind !== 'hand') MEM.bird = { x: bird.x, s: bird.surf.id };
  if (sqMind) { MEM.sq = sqMind.mem; MEM.sq.drives = sqMind.d; MEM.sq.pos = SQ.loc.k === 's' ? { k: 's', s: SQ.loc.s.id, x: Math.round(SQ.x) } : SQ.loc.k === 't' ? { k: 't', y: Math.round(SQ.y) } : { k: 'd' }; }
  MEM.drives = mind.d; MEM.dayT = W.dayT; MEM.family = famSave();
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(MEM)); } catch (e) { }
}
function defaultObjects() {
  const P = (x, t, o) => spawn(t, x, supportBelow(x, 600).y - OBJDEF[t].r, o);
  for (const x of [2470, 2492, 2585, 2602, 2640, 2420, 1500, 1462, 2690]) P(x + rnd(-6, 6), 'pebble');
  P(1612, 'marble'); P(2712, 'bell'); P(880, 'stick'); P(760, 'walnut'); P(1180, 'walnut'); P(3330, 'cap'); P(1340, 'feather', { col: '#2f62d8' }); P(3250, 'leaf', { col: '#c49a3e' });
}
function restoreObjects(list) {
  for (const s of list) { if (!s || !OBJDEF[s.t] || !Number.isFinite(s.x) || !Number.isFinite(s.y)) continue; const o = spawn(s.t, s.x, s.y, { id: s.id, col: s.col }); o.cached = s.c || 0; o.cacheOwner = s.ow || null; if (s.j) { o.inJar = true; o.x = Jar.x + rnd(-6, 6); } }
  if (!OBJS.some(o => o.type === 'pebble')) for (let i = 0; i < 6; i++) spawn('pebble', 2460 + i * 30, 1080);
}
// ---------- spawning: the world keeps offering things ----------
const Spawner = {
  nut: 90, bug: 40, moth: 80, shiny: 240, feather: 0,
  update(dt) {
    const day = W.night < 0.5;
    if (OBJS.length > 130) { const junk = OBJS.filter(o => !o.held && !o.bush && !o.inJar && !o.cached && (o.def.junk || o.def.edible || o.type === 'leaf' || o.type === 'feather') && Math.abs(o.x - SCN.stump.x) > 40).sort((p, q) => q.age - p.age); for (let i = 0; i < OBJS.length - 120 && i < junk.length; i++) removeObj(junk[i]); }
    this.nut -= dt; if (this.nut < 0) { this.nut = rnd(110, 260); if (OBJS.filter(o => o.type === 'walnut').length < 3) { const x = rnd(380, 1000); const o = spawn('walnut', x, rnd(380, 560), { noBranch: true }); Snd.burst(x, 560, 3500, 1, 0.3, 0.08); } }
    this.bug -= dt; if (this.bug < 0) { this.bug = rnd(50, 140); if (day && OBJS.filter(o => o.type === 'beetle').length < 2) { const x = chance(0.5) ? rnd(2760, 3160) : meadowX(); if (standable(x, GROUND)) spawn('beetle', x, groundAt(x) - 4); } }
    this.moth -= dt; if (this.moth < 0) { this.moth = rnd(90, 200); if (OBJS.filter(o => o.type === 'moth').length < 1 && W.rain < 0.3) { const x = rnd(1100, 3200); spawn('moth', x, groundAt(x) - rnd(60, 150)); } }
    this.shiny -= dt; if (this.shiny < 0) { this.shiny = rnd(300, 600); if (OBJS.filter(o => o.def.shiny).length < 7) { const x = meadowX(); if (standable(x, GROUND)) spawn(pick(['coin', 'button', 'cap', 'marble', 'button']), x, groundAt(x) - 6); } }
  },
};
// ---------- camera ----------
const Cam = { vx: 0, vy: 0, follow: 0, glide: null, zT: 1, pinch: null, auto: true }; // auto: follow the bird until the first touch
// the zoom used while following the bird at the start: well out, but not all the way
const autoZoom = () => clamp(Cam.zmin * 1.25, Cam.zmin, Cam.zmax);
function resize() {
  if (!(window.innerWidth > 0 && window.innerHeight > 0)) return; // collapsed (0×0) viewport: keep the last good size
  const dpr = Math.min(window.devicePixelRatio || 1, Q.dprCap);
  const oldMin = Math.min(View.sw || 0, View.sh || 0), newMin = Math.min(window.innerWidth, window.innerHeight);
  if (Cam.inited && oldMin > 0 && !Cam.auto) View.z = Cam.zT = View.z * newMin / oldMin; // rotating keeps the same amount of world on screen
  View.sw = window.innerWidth; View.sh = window.innerHeight; View.dpr = dpr;
  canvas.width = Math.round(View.sw * dpr); canvas.height = Math.round(View.sh * dpr);
  const zmin = Math.max(View.sh / 1150, View.sw / 3700);
  Cam.zmin = View.zmin = zmin; Cam.zmax = Math.max(zmin * 1.5, View.sh / 260);
  if (!Cam.inited) { Cam.inited = true; View.z = Cam.zT = clamp(View.sh / 680, zmin, Cam.zmax); }
  View.z = clamp(View.z, zmin, Cam.zmax); Cam.zT = clamp(Cam.zT, zmin, Cam.zmax);
  clampCam();
  if (bird && started) { const [sx, sy] = toScreen(bird.cx, bird.cy); if (sx < 0 || sx > View.sw || sy < 0 || sy > View.sh) { View.cx = bird.cx; View.cy = bird.cy; clampCam(); } }
}
function clampCam() {
  if (!(View.z > 0)) View.z = Cam.zmin || 1;
  View.hw = View.sw / 2 / View.z; View.hh = View.sh / 2 / View.z;
  const top = 160, bot = 1340;
  View.cx = clamp(View.cx, View.hw, W.w - View.hw);
  View.cy = View.hh * 2 > bot - top ? (top + bot) / 2 : clamp(View.cy, top + View.hh, bot - View.hh);
  if (Number.isFinite(View.cx) && Number.isFinite(View.cy) && Number.isFinite(View.hw)) { Snd.cam.x = View.cx; Snd.cam.y = View.cy; Snd.cam.hw = View.hw; }
}
function zoomAt(sx, sy, k) {
  const [wx, wy] = toWorld(sx, sy); View.z = clamp(View.z * k, Cam.zmin, Cam.zmax); Cam.zT = View.z; clampCam();
  const [wx2, wy2] = toWorld(sx, sy); View.cx += wx - wx2; View.cy += wy - wy2; clampCam();
}
// Idle watching: when nobody has touched the page for a minute, the camera picks an animal at random (a jay, the mate,
// the young one, the squirrel, a visiting bird), glides over to it and follows it, and every minute or so moves on to
// another; sooner if the one it watches leaves or goes into its den. Any touch, click, wheel or key gives it back.
const IDLE_WATCH = 60;
function watchables() { const L = [];
  for (const f of FLOCK) if (f.role !== 'leaver' && isFinite(f.b.cx) && isFinite(f.b.cy)) L.push({ k: 'b', o: f.b });
  if (SQ && SQ.visible && SQ.loc && SQ.loc.k !== 'd' && isFinite(SQ.x)) L.push({ k: 'sq', o: SQ });
  for (const v of VISITORS) if (isFinite(v.x) && v.x > 40 && v.x < W.w - 40) L.push({ k: 'v', o: v });
  return L; }
const watchAt = w => w.k === 'b' ? [w.o.cx, w.o.cy - 20] : w.k === 'sq' ? [w.o.x, w.o.y - 24] : [w.o.x, w.o.y - 14];
function nearestWatchable(x, y) { let best = null, bd = 1e9; for (const w of watchables()) { const [wx, wy] = watchAt(w), d = dist(wx, wy, x, y); if (d < bd) { bd = d; best = w; } } return best; }
function idleWatch(dt) {
  const L = watchables(); if (!L.length) return; let w = Cam.watch;
  if (w && w.pinned && !L.some(x => x.o === w.o)) { Cam.watch = null; return; } /* the animal a marker chose has gone (into its den, away over the edge) */
  if (!w || (!w.pinned && (W.t > w.until || !L.some(x => x.o === w.o)))) {
    const pool = L.filter(x => !w || x.o !== w.o); w = Cam.watch = Object.assign({}, pick(pool.length ? pool : L), { until: W.t + rnd(50, 80) });
    const [x, y] = watchAt(w); Cam.chase = true; if (Math.abs(x - View.cx) > View.hw * 1.2 || Math.abs(y - View.cy) > View.hh * 1.2) { glideTo(x, y); return; } }
  const [tx, ty] = watchAt(w); if (!isFinite(tx) || !isFinite(ty)) { Cam.watch = null; return; }
  if (!w.pinned) { View.z = damp(View.z, autoZoom(), 0.6, dt); Cam.zT = View.z; } clampCam(); /* (a marker's follow keeps the zoom you chose) */
  const ex = Math.abs(tx - View.cx) / View.hw, ey = Math.abs(ty - View.cy) / View.hh; /* the same dead zone as the opening follow */
  if (ex > 0.3 || ey > 0.35) Cam.chase = true; else if (ex < 0.12 && ey < 0.15) Cam.chase = false;
  if (Cam.chase) { View.cx = damp(View.cx, tx, 1.6, dt); View.cy = damp(View.cy, ty, 1.2, dt); }
}
window.addEventListener('keydown', () => { if (typeof Input !== 'undefined') Input.lastT = W.t; if (started) Cam.watch = null; }); /* a key counts as being there too */
function updateCam(dt) {
  if (Cam.glide) { const g = Cam.glide; g.t += dt; const u = ease(clamp(g.t / g.dur)); View.cx = lerp(g.x0, g.x, u); View.cy = lerp(g.y0, g.y, u); if (g.t >= g.dur) Cam.glide = null; }
  else if (Cam.auto && W.t - Input.lastT > IDLE_WATCH) Cam.auto = false; /* (from the opening follow, too: after a minute, other animals get a turn) */
  else if (Cam.auto) {
    // until the player touches the screen, the camera keeps the bird near the centre, leading a little where it is
    // flying, at a wide-ish zoom
    const tx = bird.cx + clamp(bird.vx || 0, -400, 400) * 0.35, ty = bird.cy - 20;
    View.z = Math.abs(View.z - autoZoom()) < 0.002 ? autoZoom() : damp(View.z, autoZoom(), 1.5, dt); Cam.zT = View.z; clampCam();
    // a dead zone: hold still while the bird potters about near the middle (the still frames reuse the cached background),
    // and move once it strays, until it is nearly centred again
    const ex = Math.abs(tx - View.cx) / View.hw, ey = Math.abs(ty - View.cy) / View.hh;
    if (ex > 0.3 || ey > 0.35) Cam.chase = true; else if (ex < 0.12 && ey < 0.15) Cam.chase = false;
    if (Cam.chase && isFinite(tx) && isFinite(ty)) { View.cx = damp(View.cx, tx, 1.6, dt); View.cy = damp(View.cy, ty, 1.2, dt); }
  }
  else if (!Input.panning && !Cam.pinch) {
    View.cx -= Cam.vx * dt; View.cy -= Cam.vy * dt; Cam.vx *= Math.exp(-dt * 4); Cam.vy *= Math.exp(-dt * 4);
    // left alone for a minute, the camera goes to watch one of the animals (see idleWatch); otherwise a gentle follow when asked
    const idle = W.t - Input.lastT;
    if (Cam.watch && Cam.watch.pinned) idleWatch(dt); /* a marker was tapped: follow that animal until told otherwise */
    else if (Cam.follow <= 0 && started && idle > IDLE_WATCH) idleWatch(dt); else Cam.watch = null;
    if (Cam.follow > 0) {
      const [sx, sy] = toScreen(bird.cx, bird.cy); const mx = View.sw * 0.28, my = View.sh * 0.25;
      let tx = View.cx, ty = View.cy;
      if (sx < mx) tx -= (mx - sx) / View.z; if (sx > View.sw - mx) tx += (sx - (View.sw - mx)) / View.z;
      if (sy < my) ty -= (my - sy) / View.z; if (sy > View.sh - my) ty += (sy - (View.sh - my)) / View.z;
      View.cx = damp(View.cx, tx, 1.2, dt); View.cy = damp(View.cy, ty, 1.2, dt);
    }
  }
  // drag the view when the hand is pushed to the screen edge
  if (Hand.drag) { const [sx, sy] = toScreen(Hand.x, Hand.y); const e = 50; if (sx < e) View.cx -= (e - sx) * 4 * dt / View.z; if (sx > View.sw - e) View.cx += (sx - View.sw + e) * 4 * dt / View.z; if (sy < e) View.cy -= (e - sy) * 4 * dt / View.z; }
  clampCam();
}
function glideTo(x, y) { Cam.glide = { x0: View.cx, y0: View.cy, x, y: clamp(y, 160 + View.hh, 1340 - View.hh), t: 0, dur: clamp(Math.abs(x - View.cx) / 900, 0.6, 1.8) }; }
// ---------- switches ----------
// The start page is always shown first (?nointro or ?auto skips it, for testing); the hand is on (?nohand turns it off).
const SHOW_INTRO = !SEARCH.has('nointro') && !SEARCH.has('auto'), HAND_ON = !SEARCH.has('nohand');
// ---------- input ----------
const LONGPRESS = 420; // ms a finger rests before the hand comes
const Input = { ptrs: new Map(), mode: null, lastT: 0, panning: false, downT: 0, startS: [0, 0], lastS: [0, 0], lastTap: 0, handOff: [0, 0], vHist: [] };
function onDown(e) {
  if (!started) return; e.preventDefault(); if (e.pointerType === 'mouse' && e.button !== 0) return; canvas.setPointerCapture && canvas.setPointerCapture(e.pointerId);
  Snd.init(); Input.lastT = W.t; Cam.glide = null; Cam.auto = false;
  Input.ptrs.set(e.pointerId, [e.clientX, e.clientY]);
  if (Input.ptrs.size === 2) { // pinch
    Cam.watch = null;
    if (Input.mode === 'hand') { Hand.drag = false; }
    Input.mode = 'pinch'; Input.vHist = []; const [a, b] = [...Input.ptrs.values()]; Cam.pinch = { d: Math.max(20, dist(a[0], a[1], b[0], b[1])), c: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], z: View.z }; return;
  }
  if (Input.ptrs.size > 2) return;
  Cam.watch = null; /* any touch hands the camera back (a marker tap takes it up again on release) */
  const sx = e.clientX, sy = e.clientY; Input.startS = [sx, sy]; Input.lastS = [sx, sy]; Input.downT = performance.now(); Input.vHist = [];
  // indicator tap?
  { const k = Indicator.hit(sx, sy); if (k) { Input.mode = 'ind'; Input.ind = k; return; } } // a marker pressed: glide there on release, unless it turns into a drag
  const [hsx, hsy] = toScreen(Hand.x, Hand.y); const [wsx, wsy] = toScreen(Hand.wr[0], Hand.wr[1]);
  const nearHand = HAND_ON && Hand.present && Hand.vis > 0.6 && (dist(sx, sy, hsx, hsy) < 46 || dist(sx, sy, (hsx + wsx) / 2, (hsy + wsy) / 2) < 40);
  if (nearHand) { Input.mode = 'handPending'; const [wx, wy] = toWorld(sx, sy); Input.handOff = [Hand.x - wx, Hand.y - wy]; }
  else Input.mode = 'pending';
  Cam.vx = Cam.vy = 0;
}
function onMove(e) {
  if (!started) return; if (!Input.ptrs.has(e.pointerId)) return; e.preventDefault();
  Input.ptrs.set(e.pointerId, [e.clientX, e.clientY]); Input.lastT = W.t;
  const sx = e.clientX, sy = e.clientY;
  if (Input.mode === 'pinch' && Input.ptrs.size >= 2) {
    const [a, b] = [...Input.ptrs.values()]; const d = dist(a[0], a[1], b[0], b[1]), c = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    const P = Cam.pinch; if (!P) return; const k = (P.z * Math.max(20, d) / P.d) / View.z; zoomAt(c[0], c[1], k);
    View.cx -= (c[0] - P.c[0]) / View.z; View.cy -= (c[1] - P.c[1]) / View.z; P.c = c; clampCam(); return;
  }
  const moved = dist(sx, sy, Input.startS[0], Input.startS[1]);
  if (Input.mode === 'handPending' && moved > 4) { Input.mode = 'hand'; Hand.startDrag(); }
  if (Input.mode === 'pending' && moved > 9 && performance.now() - Input.downT < LONGPRESS) { Input.mode = 'pan'; Input.panning = true; }
  if (Input.mode === 'ind' && moved > 9) { Input.mode = 'pan'; Input.panning = true; Input.ind = null; }
  if (Input.mode === 'summon' && moved > 24 && Hand.reach && Hand.reach.t < Hand.reach.dur * 0.5) { Hand.reach = null; Hand.present = false; Input.mode = 'pan'; Input.panning = true; } // it was a slow pan after all
  if (Input.mode === 'hand') { const [wx, wy] = toWorld(sx, sy); Hand.tx = wx + Input.handOff[0]; Hand.ty = wy + Input.handOff[1]; Hand.input(); }
  if (Input.mode === 'pan') {
    const dx = sx - Input.lastS[0], dy = sy - Input.lastS[1]; View.cx -= dx / View.z; View.cy -= dy / View.z; clampCam();
    const t = performance.now(); Input.vHist.push([t, dx, dy]); while (Input.vHist.length && t - Input.vHist[0][0] > 90) Input.vHist.shift();
  }
  Input.lastS = [sx, sy];
}
function onUp(e) {
  if (!started) return; if (!Input.ptrs.has(e.pointerId)) return; e.preventDefault();
  Input.ptrs.delete(e.pointerId);
  if (Input.mode === 'pinch') { if (Input.ptrs.size === 0) { Input.mode = null; Cam.pinch = null; } else { Cam.pinch = null; Input.mode = 'pan'; Input.panning = true; Input.lastS = [...Input.ptrs.values()][0]; } return; }
  const sx = e.clientX, sy = e.clientY, dt = performance.now() - Input.downT, moved = dist(sx, sy, Input.startS[0], Input.startS[1]);
  if (Input.mode === 'ind' && Input.ind && Input.ind.t) { const t = Input.ind.t, w = nearestWatchable(t.x, t.y); glideTo(t.x, t.y); if (w) { Cam.auto = false; Cam.watch = Object.assign(w, { until: Infinity, pinned: true }); Cam.chase = true; } Input.ind = null; } /* and then keeps following it */
  else if (Input.mode === 'handPending') { Hand.tapSelf(); }
  else if (Input.mode === 'hand') { Hand.drag = false; Hand.tx = Hand.x; Hand.ty = Hand.y; if (Hand.holding && Hand.speed > 420) Hand.letGo(true); }
  else if (Input.mode === 'pending' && moved < 10 && dt < 500) tapWorld(sx, sy);
  else if (Input.mode === 'pan') { const now = performance.now(); const h = Input.vHist.filter(q => now - q[0] < 90); if (h.length > 1) { const span = (h[h.length - 1][0] - h[0][0]) / 1000 || 0.016; let dx = 0, dy = 0; for (const q of h) { dx += q[1]; dy += q[2]; } Cam.vx = dx / span / View.z; Cam.vy = dy / span / View.z; } }
  Input.mode = null; Input.panning = false;
}
// the system took the touch (a swipe from the edge, a call): tidy up, but never treat it as a tap, a drop or a throw
function onCancel(e) {
  if (!Input.ptrs.has(e.pointerId)) return; Input.ptrs.delete(e.pointerId);
  if (Input.ptrs.size === 0) { if (Input.mode === 'hand' || Input.mode === 'summon') { Hand.drag = false; Hand.tx = Hand.x; Hand.ty = Hand.y; } Cam.pinch = null; Input.mode = null; Input.panning = false; Input.vHist = []; }
  else if (Input.mode === 'pinch') { Cam.pinch = null; Input.mode = 'pan'; Input.panning = true; Input.lastS = [...Input.ptrs.values()][0]; }
}
function inputUpdate() {
  if (HAND_ON && Input.mode === 'pending' && performance.now() - Input.downT > LONGPRESS) {
    const [wx, wy] = toWorld(Input.lastS[0], Input.lastS[1]); Input.mode = 'summon'; Input.lastT = W.t;
    Hand.reachTo(wx, wy, () => { if (Input.mode === 'summon') { Input.mode = 'hand'; Input.handOff = [0, 0]; Hand.startDrag(); Hand.tx = Hand.x; Hand.ty = Hand.y; } });
  }
  if (Input.mode === 'summon' && Hand.reach) { const [wx, wy] = toWorld(Input.lastS[0], Input.lastS[1]); Hand.reach.x = wx; Hand.reach.y = wy; Hand.input(); }
}
function tapWorld(sx, sy) {
  if (!HAND_ON) return;
  const [wx, wy] = toWorld(sx, sy);
  // tapping on an object: reach for it and pick it up
  let best = null, bd = 26 / Math.max(0.6, View.z) + 8;
  for (const o of OBJS) { if (o.held || (o.def.flies && !o.grounded)) continue; const d = dist(o.x, o.y, wx, wy); if (d < bd) { bd = d; best = o; } }
  const onTin = Math.abs(wx - Tin.x) < 24 && wy > Tin.y - 34 && wy < Tin.y + 4, onJar = Math.abs(wx - Jar.x) < 26 && wy > Jar.rim - 10 && wy < Jar.base;
  if (Hand.holding) { Hand.reachTo(wx, wy, () => { if (onJar && Hand.holding) { Hand.x = Jar.x; } }); return; }
  if (best) { Hand.reachTo(best.x, best.y, () => { if (!best.held && !best.removed && dist(Hand.x, Hand.y, best.x, best.y) < 30) { Hand.grabObj(best); if (best.bush) Snd.pluck(best.x, best.y); } }); return; }
  if (onTin) { Hand.reachTo(Tin.x, Tin.y - 26, () => Hand.tapSelf()); return; }
  const tb = FLOCK.map(f => f.b).find(b => dist(wx, wy, b.cx, b.cy) < 70);
  if (tb) { // tapping a bird itself: offer the hand nearby rather than lunging at it
    const side = sign((Hand.present ? Hand.x : wx) - tb.cx) || 1, tx = tb.cx + side * 110, ty = Math.min(tb.cy + 40, supportBelow(tx, tb.cy).y - 4);
    Hand.reachTo(tx, ty, null); if (Hand.reach) Hand.reach.dur = Math.max(Hand.reach.dur, 1.1); return;
  }
  Hand.reachTo(wx, wy, null);
}
function onWheel(e) { if (!started) return; e.preventDefault(); Input.lastT = W.t; Cam.auto = false; Cam.watch = null; zoomAt(e.clientX, e.clientY, Math.exp(-e.deltaY * 0.0015)); }
// off-screen indicator for the bird
// edge markers: a small paper tab at the screen's edge for each animal out of sight (the bird, its mate and young, the
// squirrel), pointing the way; tap one to glide there
const SAFE = { t: 0, r: 0, b: 0, l: 0, at: 0 }; // the screen's safe-area insets (notch, home bar), read from CSS
function readSafe() { let p = document.getElementById('safeProbe'); if (!p) { p = document.createElement('div'); p.id = 'safeProbe'; p.style.cssText = 'position:fixed;left:0;top:0;width:0;height:0;visibility:hidden;pointer-events:none;padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left)'; document.body.appendChild(p); }
  const c = getComputedStyle(p); SAFE.t = parseFloat(c.paddingTop) || 0; SAFE.r = parseFloat(c.paddingRight) || 0; SAFE.b = parseFloat(c.paddingBottom) || 0; SAFE.l = parseFloat(c.paddingLeft) || 0; }
const Indicator = {
  marks: new Map(), R: 16, uid: 0,
  targets() { const L = [];
    for (const f of FLOCK) { if (f.role === 'leaver') continue; L.push({ key: f.role === 'main' ? 'main' : f.role + (f.b.uid || (f.b.uid = ++Indicator.uid)), kind: f.role === 'main' ? 'jay' : f.role === 'mate' ? 'mate' : 'juv', x: f.b.cx, y: f.b.cy }); }
    if (SQ && SQ.visible && SQ.loc && SQ.loc.k !== 'd') L.push({ key: 'sq', kind: 'sq', x: SQ.x, y: SQ.y - 10 });
    return L; },
  // the window inside the book's frame, less the safe areas and the sound label when it shows
  box() { const v = View, { t, pb, ah } = bookMetrics(), R = this.R + 6;
    if (performance.now() - SAFE.at > 2000) { SAFE.at = performance.now(); readSafe(); }
    return { x0: Math.max(t * 3, SAFE.l) + R, x1: v.sw - Math.max(t * 3, SAFE.r) - R, y0: Math.max(t * 3 + ah, SAFE.t) + R, y1: v.sh - Math.max(pb, SAFE.b) - R }; },
  update(dt) {
    const B = this.box(), seen = new Set(), placed = [], snd = document.getElementById('snd'), sr = snd && snd.classList.contains('on') ? snd.getBoundingClientRect() : null;
    for (const t of this.targets()) {
      seen.add(t.key); let k = this.marks.get(t.key); if (!k) this.marks.set(t.key, k = { a: 0, pos: null, dir: 0 });
      const [sx, sy] = toScreen(t.x, t.y); k.off = sx < -10 || sx > View.sw + 10 || sy < -10 || sy > View.sh + 10;
      k.a = damp(k.a, k.off && started ? 1 : 0, 3, dt); k.t = t; k.kind = t.kind;
      if (!k.off) continue;
      const p = [clamp(sx, B.x0, B.x1), clamp(sy, B.y0, B.y1)], side = p[0] <= B.x0 + 0.5 || p[0] >= B.x1 - 0.5; // on a left/right edge: slide along y, else along x
      if (sr && p[0] < sr.right + this.R && p[1] > sr.top - this.R - 4) p[1] = sr.top - this.R - 6; // not under the sound label
      for (let n = 0; n < 8; n++) { const q = placed.find(q => dist(p[0], p[1], q[0], q[1]) < this.R * 2 + 4); if (!q) break; // side by side, never stacked: step toward the middle of the edge
        if (side) p[1] = clamp(q[1] + (q[1] > (B.y0 + B.y1) / 2 ? -1 : 1) * (this.R * 2 + 6), B.y0, B.y1); else p[0] = clamp(q[0] + (q[0] > (B.x0 + B.x1) / 2 ? -1 : 1) * (this.R * 2 + 6), B.x0, B.x1); }
      k.pos = p; k.dir = Math.atan2(sy - p[1], sx - p[0]); placed.push(p);
    }
    for (const [key, k] of this.marks) if (!seen.has(key)) { k.off = false; k.a = damp(k.a, 0, 3, dt); if (k.a < 0.01) this.marks.delete(key); }
  },
  hit(sx, sy) { for (const k of this.marks.values()) if (k.off && k.a > 0.5 && k.pos && dist(sx, sy, k.pos[0], k.pos[1]) < this.R + 8) return k; return null; },
  draw(c) {
    c.setTransform(View.dpr, 0, 0, View.dpr, 0, 0); const R = this.R;
    for (const k of this.marks.values()) { if (k.a < 0.02 || !k.pos) continue; const [x, y] = k.pos, d = k.dir;
      c.globalAlpha = k.a;
      // a paper tab: a crisp shadow, a rose rim, a cream face, and a pointer notch toward the animal
      c.fillStyle = 'rgba(104,64,88,0.25)'; c.beginPath(); c.arc(x + 1.5, y + 2.5, R + 2, 0, TAU); c.fill();
      c.fillStyle = '#eeaeb2'; c.beginPath(); c.arc(x, y, R + 2, 0, TAU); c.moveTo(x + Math.cos(d) * (R + 9), y + Math.sin(d) * (R + 9)); c.lineTo(x + Math.cos(d + 0.5) * (R + 1), y + Math.sin(d + 0.5) * (R + 1)); c.lineTo(x + Math.cos(d - 0.5) * (R + 1), y + Math.sin(d - 0.5) * (R + 1)); c.closePath(); c.fill();
      c.fillStyle = '#fcf1e2'; c.beginPath(); c.arc(x, y, R - 1, 0, TAU); c.fill();
      // who it is: a little paper silhouette facing the way to go
      c.save(); c.translate(x, y); if (Math.cos(d) < 0) c.scale(-1, 1);
      if (k.kind === 'sq') { c.fillStyle = '#dc8a5a'; c.beginPath(); c.ellipse(1.5, 2.5, 6.5, 4.5, -0.2, 0, TAU); c.fill(); c.beginPath(); c.arc(7, -2, 3.6, 0, TAU); c.fill(); c.beginPath(); c.moveTo(6.5, -5); c.lineTo(7.5, -9.5); c.lineTo(9.5, -5); c.fill();
        c.fillStyle = '#e9a77a'; c.beginPath(); c.ellipse(-6, -3, 4.2, 7.5, 0.35, 0, TAU); c.fill(); c.fillStyle = '#5b3a44'; c.beginPath(); c.arc(8, -2.6, 0.9, 0, TAU); c.fill(); }
      else { const s = k.kind === 'juv' ? 0.8 : 1, body = k.kind === 'mate' ? '#a9b0c9' : k.kind === 'juv' ? '#8fa8dc' : '#5f8ff0', crest = k.kind === 'mate' ? '#6f86c8' : '#3f6fd8';
        c.scale(s, s); c.fillStyle = body; c.beginPath(); c.ellipse(-1, 2, 7, 4.6, -0.15, 0, TAU); c.fill(); c.beginPath(); c.moveTo(-6, 2); c.lineTo(-11, 5.5); c.lineTo(-10, 1); c.closePath(); c.fill();
        c.beginPath(); c.arc(5, -2.5, 4.2, 0, TAU); c.fill(); c.fillStyle = crest; c.beginPath(); c.moveTo(2.5, -5.5); c.lineTo(-1, -10); c.lineTo(5.5, -6.5); c.closePath(); c.fill();
        c.fillStyle = '#4b3d55'; c.beginPath(); c.moveTo(8.5, -3.2); c.lineTo(12, -2.2); c.lineTo(8.5, -1.4); c.closePath(); c.fill(); c.beginPath(); c.arc(5.8, -3, 0.9, 0, TAU); c.fill(); }
      c.restore();
    }
    c.globalAlpha = 1;
  },
};
// ---------- sparse, one-time hints ----------
const Hint = {
  el: null, t: 0, shown: null,
  show(key, text, delay = 0) {
    if (!MEM) return; MEM.hints = MEM.hints || {}; if (MEM.hints[key]) return; MEM.hints[key] = 1;
    setTimeout(() => { this.el = this.el || document.getElementById('note'); this.el.textContent = text; this.el.style.opacity = 1; this.t = 5; }, delay);
  },
  update(dt) { if (this.t > 0) { this.t -= dt; if (this.t <= 0 && this.el) this.el.style.opacity = 0; } },
  watch() {
    if (!started) return;
    if (W.t > 25 && !Hand.present && !(MEM.hints && MEM.hints.hand)) this.show('reach', 'press and hold to reach in');
    if (Hand.present && Hand.vis > 0.8) this.show('hand', 'it is watching your hand');
    if (Hand.holding && !Hand.holding.def.edible) this.show('drop', 'tap your hand to let go, or flick to throw', 2500);
    if (Hand.holding && Hand.holding.def.edible) this.show('food', 'hold it out, and wait', 1500);
    if (mind.task && mind.task.name === 'flee' && Hand.present) this.show('flee', 'slower', 600);
    if (bird.surf && bird.surf.kind === 'hand') this.show('perch', 'it trusts you a little', 1200);
    if (mind.task && mind.task.name === 'jar' && Hand.present === false) this.show('jar', 'it is thinking', 2500);
  },
};
// ---------- quality ----------
const Q = { dprCap: 2, ft: 16, lowT: 0 };
function adaptQuality(dt) { // Q.work: ms spent in our own code per frame (a 30 Hz display is not a slow device)
  Q.ft = lerp(Q.ft, dt * 1000, 0.05); const w = Q.work || 0;
  const steps = [2, 1.75, 1.5, 1.25, 1], i = steps.indexOf(Q.dprCap);
  if (w > 24 && i < steps.length - 1) { Q.lowT += dt; if (Q.lowT > 1.5) { Q.dprCap = steps[i + 1]; Q.lowT = 0; Q.hiT = 0; resize(); } }
  else if (w < 10 && i > 0 && (window.devicePixelRatio || 1) > Q.dprCap) { Q.hiT = (Q.hiT || 0) + dt; if (Q.hiT > 8) { Q.dprCap = steps[i - 1]; Q.hiT = 0; resize(); } }
  else { Q.lowT = Math.max(0, Q.lowT - dt); }
}
// ---------- render ----------
// everything that only depends on the camera (far layers, haze bands, near shrubs and the static scenery
// of the main plane) is rendered into one cached image, refreshed when the camera moves, every 1.2 s for
// the slow changes of light, or when sharper tiles have finished loading
const BGC = { c: null, g: null, key: '', t: -9, pending: false };
const FARC = { c: null, g: null };
const submerged = o => o.inWater && !o.held && !o.inJar && !o.cached && o.y - o.r * 0.5 > W.waterY + 1; // wholly under the surface
// The landscape (far layers, middle distance, near rise, main plane) goes through a full-screen buffer, redrawn only
// when the view changes or the light on the far layers does (not on a timer, which made a hitch every second). While the
// camera is moving, the layers are drawn straight to the screen instead: the buffer would be redrawn every frame anyway.
const farWash = s => STORY.on ? clamp(Math.max(W.night * 0.6, s.glow * 0.35) + W.rain * 0.2) : clamp(0.06 + W.night * 0.7 + s.glow * 0.4 + W.rain * 0.3);
const washCol = s => { if (!STORY.on) return mixRgb(s.bot, s.top, 0.35); const c = sbSkyCols(W.dayT); return mixRgb(c[2], c[1], 0.35); }; /* the paper sky's own colours */
function midWash(g, ok) { /* the middle distance takes a little of the far wash (only where nothing but land is drawn yet) */
  if (!STORY.on || !ok) return; const s = W.sky || skyAt(W.dayT), a = farWash(s) * 0.42; if (a < 0.01) return;
  g.globalCompositeOperation = 'source-atop'; g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = rgbStr(washCol(s), a); g.fillRect(0, 0, g.canvas.width, g.canvas.height); g.globalCompositeOperation = 'source-over';
}
function drawLayers(g, wash) { drawFar(g, wash); BG.mid.draw(g); midWash(g, true); fogBand(g, 0.55, 0.26); BG.near.draw(g); fogBand(g, 0.8, 0.12); MAIN.draw(g); }
function drawStatic(ctx) {
  const v = View, w = Math.round(v.sw * v.dpr), h = Math.round(v.sh * v.dpr);
  if (!BGC.c || BGC.c.width !== w || BGC.c.height !== h) { BGC.c = makeCanvas(w, h); BGC.g = BGC.c.getContext('2d'); BGC.key = ''; }
  const s = W.sky || skyAt(W.dayT), wa = farWash(s);
  const cam = Math.round(v.cx * v.z * v.dpr * 2) + ',' + Math.round(v.cy * v.z * v.dpr * 2) + ',' + v.z.toFixed(4) + ',' + w + ',' + h; // half a device pixel
  const key = cam + '|' + Math.round(wa * 60) + '|' + washCol(s).map(x => x >> 3).join('.');
  const moving = cam !== BGC.cam; BGC.cam = cam;
  if (moving && !(window.__skip && window.__skip.nocache)) { // the camera is moving: the far layers go through a buffer of their own (for the sky's wash), the rest straight to the screen
    tilePending = false; BGC.key = '';
    if (!FARC.c || FARC.c.width !== w || FARC.c.height !== h) { FARC.c = makeCanvas(w, h); FARC.g = FARC.c.getContext('2d'); }
    const fg = FARC.g; fg.setTransform(1, 0, 0, 1, 0, 0); fg.clearRect(0, 0, w, h); drawFar(fg, true); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(FARC.c, 0, 0);
    BG.mid.draw(ctx); midWash(ctx, ctx === LAND.g); fogBand(ctx, 0.55, 0.26); BG.near.draw(ctx); fogBand(ctx, 0.8, 0.12); MAIN.draw(ctx); return; }
  if (key !== BGC.key || BGC.pending || (window.__skip && window.__skip.nocache)) {
    const g = BGC.g; g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, w, h); tilePending = false;
    drawLayers(g, true); BGC.pending = tilePending; BGC.key = key; BGC.t = W.t;
  }
  ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(BGC.c, 0, 0);
}
// The far layers are drawn straight into the background buffer (empty at that point, the sky being drawn beneath it),
// and take on the sky's colour at dusk and night: a wash laid only over what is already drawn there (wash: false when
// drawing straight to the screen, by day, when the wash is too faint to matter).
function drawFar(g, wash = true) {
  const v = View, w = g.canvas.width, h = g.canvas.height;
  const top = Math.max(0, Math.floor(((baseY(0.06) - 190 - W.cy0 * (1 - 0.06)) - v.cy * 0.06) * layerZoom(0.06) + v.sh / 2) * v.dpr); // highest mountain
  if (top >= h) return;
  const s = W.sky || skyAt(W.dayT), t = farWash(s);
  const lay = a => { if (!wash || a < 0.01) return; g.globalCompositeOperation = 'source-atop'; g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = rgbStr(washCol(s), a); g.fillRect(0, top, w, h - top); g.globalCompositeOperation = 'source-over'; };
  BG.hills.draw(g); BG.ridge.draw(g); lay(t * (STORY.on ? 1 : 0.85)); fogBand(g, 0.15, 0.35);
  BG.forest.draw(g); lay(t * (STORY.on ? 0.75 : 0.55)); fogBand(g, 0.3, 0.28);
}
function render() {
  const SK = window.__skip || {};
  const PR = window.__prof; let pt = PR ? performance.now() : 0; const M = PR ? (k) => { if (window.__sync) SCREEN.getImageData(0, 0, 1, 1); const n = performance.now(); PR[k] = (PR[k] || 0) + n - pt; pt = n; } : () => {};
  View.frame++; View.t0 = performance.now(); tileBudget = View.frame < 3 ? 999 : 1; if (View.z !== ZOOM.z) { ZOOM.z = View.z; ZOOM.t = performance.now(); }
  SCREEN.setTransform(1, 0, 0, 1, 0, 0);
  drawSky(STORY.on ? storyCtx(SCREEN) : SCREEN);
  M('sky');
  if (!STORY.on) Ambient.drawSky(SCREEN);
  /* In the storybook, at dawn, dusk and night the land is drawn on a sheet of its own and takes the light there, apart
     from the sky (which has its own colours for every hour): the sky is never darkened twice. */
  const LT = STORY.on ? sbLandTint(W.dayT) : null; LAND.on = !!LT && (LT[1] > 0.01 || farWash(W.sky || skyAt(W.dayT)) > 0.01);
  let ctx = SCREEN;
  if (LAND.on) { const w = SCREEN.canvas.width, h = SCREEN.canvas.height; if (!LAND.c || LAND.c.width !== w || LAND.c.height !== h) { LAND.c = makeCanvas(w, h); LAND.g = LAND.c.getContext('2d'); }
    ctx = LAND.g; ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, w, h); }
  const S = STORY.on ? storyCtx(ctx) : ctx; // in the storybook, what's drawn each frame comes out printed too
  const SP = STORY.on ? storyCtx(ctx, PUP_O) : ctx; // and objects in the animals' paper colours
  drawStatic(ctx);
  M('bg');
  if (!SK.crown) drawCrown(ctx);
  M('main');
  worldXform(ctx, 1);
  drawGrass(ctx, GRASS.back, false);
  PROPS.draw(ctx); worldXform(ctx, 1); drawGrass(ctx, GRASS.base, false);
  M('grassb');
  // things lying under the water are drawn first, so the water itself tints them like the pond bed
  for (const o of OBJS) if (submerged(o) && onScreen(o.x, o.y)) drawObj(SP, o);
  // pond with reflections
  Water.drawBody(S);
  if (!STORY.on) { // (paper water is flat: no mirrored world in it)
  if (!SK.refl && onScreen((W.wx0 + W.wx1) / 2, W.waterY, (W.wx1 - W.wx0) / 2 + 60)) Water.drawReflection(S);
  for (const f of FLOCK) { const b = f.b; if (b.cx > W.wx0 - 80 && b.cx < W.wx1 + 80 && b.cy > W.waterY - 260) {
    ctx.save(); Water.path(ctx); ctx.clip(); ctx.globalAlpha = 0.28; const p = b.pose; const save = p.cy; p.cy = 2 * W.waterY - p.cy + Water.hAt(p.cx) * 2; withBird(b, () => drawBird(STORY.on ? storyCtx(ctx, PUP_O) : ctx, p, { mirror: true })); p.cy = save; ctx.restore();
  } }
  if (SQ.visible && SQ.x > W.wx0 - 70 && SQ.y > W.waterY - 120 && SQ.loc.k !== 'd') { ctx.save(); Water.path(ctx); ctx.clip(); ctx.globalAlpha = 0.28; ctx.translate(0, 2 * W.waterY); ctx.scale(1, -1); drawSquirrel(STORY.on ? storyCtx(ctx, PUP_O) : ctx, SQ, { mirror: true }); ctx.restore(); }
  }
  ctx.save(); Water.path(ctx); ctx.clip(); if (!STORY.on) drawReeds(ctx, true); ctx.globalAlpha = 0.5; for (const o of OBJS) if (submerged(o) && onScreen(o.x, o.y)) drawObj(ctx, o); ctx.restore(); // seen through the water: half tinted
  Water.drawSurface(S); Water.drawFall(S);
  M('water');
  drawReeds(ctx, false); M('reeds'); drawFlowers(ctx); drawEast(ctx); M('flowers');
  drawJarBack(SP); for (const o of OBJS) if (o.inJar && !o.held) drawObj(SP, o); drawJarFront(SP);
  drawTin(SP);
  M('objs');
  // cached items show as tiny mounds
  for (const o of OBJS) { if (!o.cached || o.held || !onScreen(o.x, o.y)) continue; ctx.fillStyle = STORY.on ? '#c99a84' : 'rgba(70,52,34,0.9)'; ctx.beginPath(); ctx.ellipse(o.x, groundAt(o.x) + 1, 6, 2.4, 0, PI, TAU); ctx.fill(); }
  for (const o of OBJS) { if (o.cached || o.inJar || o.held instanceof Bird || o.held === SQ || submerged(o) || !onScreen(o.x, o.y)) continue; if (o.held === Hand) continue; if (o.rest && !o.bush) drawBirdShadow(ctx, o.x, o.y + o.r, 0, o.r / 18); drawObj(SP, o); }
  if (STORY.on && !SK.fol) drawFoliageSprites(ctx, 'back'); // sprays an animal is in sit behind it (paper isn't see-through)
  // squirrel
  if (SQ.visible && onScreen(SQ.x, SQ.y, 160)) { if (SQ.grounded) drawBirdShadow(ctx, SQ.x, SQ.y, 0, 0.8); if (STORY.on) { let x0 = SQ.x - 78, x1 = SQ.x + 78, y0 = SQ.y - 90, y1 = SQ.y + 55; for (const t of SQ.tail || []) { x0 = Math.min(x0, t.x - 28); x1 = Math.max(x1, t.x + 28); y0 = Math.min(y0, t.y - 28); y1 = Math.max(y1, t.y + 28); } drawPuppet(ctx, x0, y0, x1, y1, g => drawSquirrel(g, SQ)); } /* its frame takes in the whole body and tail, however it is posed */ else drawSquirrel(ctx, SQ); }
  M('squirrel');
  // the nest, then the birds (the main bird last, so it is never hidden behind the others), then the front of the nest
  drawNestBack(S);
  if (STORY.on) { for (const v of VISITORS) if (onScreen(v.x, v.y, 60)) drawPuppet(ctx, v.x - 52, v.y - 52, v.x + 52, v.y + 22, g => drawVisitor(g, v, false)); } else drawVisitors(ctx);
  for (let i = FLOCK.length - 1; i >= 0; i--) { const b = FLOCK[i].b; if (!onScreen(b.cx, b.cy, 120)) continue;
    const sz = (b.bs || B_SCALE) / B_SCALE, sup = b.grounded ? { y: b.y } : supportBelow(b.cx, b.cy); if (!b.onNest) drawBirdShadow(ctx, b.grounded ? b.x : b.cx, sup.y, b.grounded ? 0 : sup.y - b.cy - 20, sz);
    const down = sitsIn(b) ? NEST_SINK : 0; // settled down into the cup
    const wf = b.pose && b.pose.wings ? Math.min(b.pose.wings[0].fold, b.pose.wings[1].fold) : 0, ex = wf > 0.85 ? [88, 72, 60] : [100, 90, 72]; // wings folded: a tighter frame to redraw
    if (STORY.on) drawPuppet(ctx, b.cx - ex[0] * sz, b.cy - ex[1] * sz + down, b.cx + ex[0] * sz, b.cy + ex[2] * sz + down, g => { if (down) { const rim = NEST.y - NEST_H(nestFrac()) + 4; g.beginPath(); g.rect(b.cx - 300, b.cy - 400, 600, rim - (b.cy - 400)); g.clip(); } g.translate(0, down); withBird(b, () => drawBird(g, b.pose)); }); // in the nest: nothing below the rim shows (it is down in the cup)
    else { if (down) { ctx.save(); ctx.translate(0, down); } withBird(b, () => drawBird(ctx, b.pose)); if (down) ctx.restore(); }
    if (b.held) drawObj(SP, b.held);
    if (b.inWater || (b.grounded && b.surf === GROUND && isWater(b.x))) { ctx.save(); ctx.beginPath(); ctx.rect(b.x - 70, W.waterY, 140, 60); ctx.clip(); ctx.globalAlpha = 0.55; Water.drawBody(ctx); ctx.restore(); }
  }
  drawNestFront(S);
  M('bird');
  drawGrass(ctx, GRASS.front, true);
  M('grassf');
  if (!SK.fol) drawFoliageSprites(ctx, 'front');
  M('fol');
  Hand.draw(S); if (Hand.holding) drawObj(SP, Hand.holding);
  M('hand');
  if (!SK.parts) { Parts.draw(ctx, false); Ambient.draw(ctx); }
  if (!SK.shafts) drawShafts(ctx);
  M('parts');
  drawMist(ctx);
  M('mist');
  M('rain');
  M('shafts');
  if (LAND.on) { if (!SK.grade && LT[1] > 0.01) { ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalCompositeOperation = 'source-atop'; ctx.fillStyle = rgbStr(LT[0], LT[1]); ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height); ctx.globalCompositeOperation = 'source-over'; }
    SCREEN.setTransform(1, 0, 0, 1, 0, 0); SCREEN.drawImage(LAND.c, 0, 0); ctx = SCREEN; }
  else if (!SK.grade && !STORY.on) drawGrade(ctx);
  Rain.draw(ctx); /* over land and sky alike, in the room's light */
  M('grade');
  worldXform(ctx, 1); ctx.globalCompositeOperation = 'lighter'; Ambient.drawGlow(ctx); if (W.night > 0.2) Parts.draw(ctx, true); ctx.globalCompositeOperation = 'source-over';
  if (STORY.on) drawBookFrame(ctx);
  Indicator.draw(ctx);
  // spare time this frame: cut a tile or two just beyond the screen, so panning rarely has to wait for one
  if (performance.now() - View.t0 < 9) { const L = [MAIN, PROPS, LIMBS, BG.near, BG.mid, BG.forest, BG.ridge, BG.hills]; L[View.frame % L.length].prefetch(220); } // (only if no tile was cut this frame)
}
// ---------- loop ----------
let lastT = 0, saveT = 0, timeScale = 1;
let sqFocus = null;
function step(dt) {
  pushers.length = 0;
  updateWorld(dt);
  Hand.update(dt);
  for (let i = FLOCK.length - 1; i >= 0; i--) { const f = FLOCK[i];
    if (f.role === 'leaver') { const gone = leaverUpdate(f, dt); withBird(f.b, () => f.b.update(dt)); if (gone) { if (f.b.held) f.b.drop(); FLOCK.splice(i, 1); } continue; }
    withBird(f.b, () => { f.m.update(dt); f.b.update(dt); });
  }
  famUpdate(dt); Visits.update(dt); eastUpdate(dt);
  // the squirrel deals with whichever bird is nearest it (it sticks with one unless another comes much closer)
  { let best = null, bd = 1e9; for (const f of FLOCK) { if (!f.m) continue; const d = dist(f.b.cx, f.b.cy, SQ.x, SQ.y) * (f === sqFocus ? 0.7 : 1); if (d < bd) { bd = d; best = f; } }
    if (best !== sqFocus) { sqFocus = best; if (sqMind.bird) sqMind.bird.prevD = 999; }
    if (best) { const pb = bird, pm = mind; bird = best.b; mind = best.m; try { sqMind.update(dt); SQ.update(dt); } finally { bird = pb; mind = pm; } } }
  physics(dt); bushUpdate(dt); Tin.update(dt); Jar.tipping = Math.max(0, Jar.tipping - dt);
  Water.update(dt); Parts.update(dt); Parts.ambient(dt); Ambient.update(dt); Spawner.update(dt);
  Snd.ambience(dt, { wind: W.wind, rain: W.rain, night: W.night, waterX: 2380, waterY: 1100, onDistant: sp => mind.hearDistant(sp) });
  if (bird.held && bird.held.type === 'feather') { }
}
// ---------- screen-edge colours for the browser bars ----------
// iOS Safari colours its bars from solid fixed elements it finds at the screen edges (it hit-tests for them, so they must
// take pointer events), falling back to the page background (body). So the top colour is whatever is on screen along the top edge (averaged from the rendered pixels, a few
// times a second), set on the page background and the top strip; the bottom strip takes the meadow's colour at the
// bottom of the screen, including rain and the time-of-day grade.
const Edges = { t: 0, top: '', bot: '', meta: null, elT: null, elB: null, sc: null, sg: null };
const GROUND_STOPS = [[0, '#73893b'], [0.08, '#5b7631'], [0.22, '#455f28'], [0.45, '#33461e'], [0.75, '#243116'], [1, '#19220f']].map(([u, h]) => [u, hexToRgb(h)]);
function gradeRgb(c) {
  const s = W.sky || skyAt(W.dayT); let g = s.grade; if (W.rain > 0.01) g = mixRgb(g, mixRgb(g, [178, 186, 198], 0.8), W.rain);
  return g[0] + g[1] + g[2] < 757 ? [c[0] * g[0] / 255, c[1] * g[1] / 255, c[2] * g[2] / 255] : c;
}
const toHex = c => '#' + c.map(v => clamp(Math.round(v), 0, 255).toString(16).padStart(2, '0')).join('');
function topEdgeColour() { // average of the rendered pixels in a thin band along the top of the screen
  if (!Edges.sc) { Edges.sc = makeCanvas(48, 2); Edges.sg = Edges.sc.getContext('2d', { willReadFrequently: true }); }
  const cv = canvas; Edges.sg.clearRect(0, 0, 48, 2); Edges.sg.drawImage(cv, 0, 0, cv.width, Math.max(2, Math.round(6 * View.dpr)), 0, 0, 48, 2);
  const d = Edges.sg.getImageData(0, 0, 48, 2).data; let r = 0, g = 0, b = 0, n = 0;
  for (let i = 0; i < d.length; i += 4) { if (d[i + 3] < 200) continue; r += d[i]; g += d[i + 1]; b += d[i + 2]; n++; }
  return n ? [r / n, g / n, b / n] : null;
}
function updateEdges(dt) {
  Edges.t -= dt; if (Edges.t > 0) return; Edges.t = 0.35;
  if (!Edges.elT) { Edges.elT = document.getElementById('edgeT'); Edges.elB = document.getElementById('edgeB'); Edges.meta = document.querySelector('meta[name="theme-color"]'); }
  if (STORY.on) { setEdges(BOOK_EDGE.top, BOOK_EDGE.bot); return; } // the storybook: the bars continue the book's cream card
  const v = View, same = BGC.key === Edges.lastKey && W.t - (Edges.lastS || -9) < 3; // only read pixels back when the view changed
  const tc = same ? null : topEdgeColour(); if (!same) { Edges.lastKey = BGC.key; Edges.lastS = W.t; }
  // grass: the meadow's colour at the world height of the bottom of the screen (never higher than the turf)
  const wy = clamp(v.cy + v.hh, 1110, 1500), gu = (wy - 1060) / 440; let k = 0; while (k < GROUND_STOPS.length - 2 && GROUND_STOPS[k + 1][0] < gu) k++;
  const [ua, ca] = GROUND_STOPS[k], [ub, cb] = GROUND_STOPS[k + 1]; let grass = mixRgb(ca, cb, clamp((gu - ua) / (ub - ua)));
  grass = mixRgb(grass, [8, 10, 6], clamp((wy - 1150) / 350) * 0.35);
  const top = tc ? toHex(tc) : Edges.top, bot = toHex(gradeRgb(grass));
  setEdges(top, bot);
}
function setEdges(top, bot) {
  if (top && top !== Edges.top) { Edges.top = top; Edges.elT.style.background = top; if (Edges.meta) Edges.meta.setAttribute('content', top); document.documentElement.style.background = top; document.body.style.background = top; }
  if (bot && bot !== Edges.bot) { Edges.bot = bot; Edges.elB.style.background = bot; }
}
let stepErrs = 0;
function frame(ts) {
  requestAnimationFrame(frame);
  const t = ts / 1000; let dt = Math.min(0.05, t - (lastT || t)); lastT = t; if (dt <= 0) dt = 0.016;
  const w0 = performance.now(); W.fdt = dt; adaptQuality(dt);
  // one bad frame must not stop the world: errors are caught per stage, and a sim that keeps failing is treated as a damaged save
  try {
    if (started) {
      const n = timeScale > 1 ? Math.round(timeScale) : 1;
      for (let i = 0; i < n; i++) step(dt);
      stepErrs = 0; saveT += dt; if (saveT > 15) { saveT = 0; saveMem(); }
    } else { updateWorld(dt * 0.3); Water.update(dt); }
  } catch (err) { if (stepErrs++ % 120 === 0) console.error(err); if (stepErrs > 180) recoverFromBadState(); }
  try { inputUpdate(); updateCam(dt); Indicator.update(dt); Hint.update(dt); if (View.frame % 15 === 0) Hint.watch(); } catch (err) { console.error(err); }
  try { render(); updateEdges(dt); } catch (err) { console.error(err); View.frame++; }
  Q.work = lerp(Q.work || 0, performance.now() - w0, 0.05);
  if (DEBUG) try { debugPanel(); } catch (err) { }
}
// keep a copy of the save that broke things, then start afresh (once per tab, so a bug can't cause a reload loop)
function recoverFromBadState() {
  let tried = false; try { tried = sessionStorage.getItem('azurine.recovered') === '1'; sessionStorage.setItem('azurine.recovered', '1'); } catch (e) { tried = true; }
  savingOff = true; if (tried) return;
  try { const s = localStorage.getItem(SAVE_KEY); if (s) localStorage.setItem(SAVE_KEY + '.bak', s); localStorage.removeItem(SAVE_KEY); } catch (e) { }
  location.reload();
}
let savingOff = false;
function debugPanel() {
  const el = document.getElementById('dbg'); el.style.display = 'block';
  const d = mind.d, e = mind.e, m = MEM;
  el.textContent = `task ${mind.task ? mind.task.name : '-'}  act ${bird.action ? bird.action.constructor.name : '-'} mode ${bird.mode}\n` +
    `hunger ${d.hunger.toFixed(2)} thirst ${d.thirst.toFixed(2)} energy ${d.energy.toFixed(2)} dirt ${d.dirt.toFixed(2)} play ${d.play.toFixed(2)} social ${d.social.toFixed(2)} expl ${d.explore.toFixed(2)}\n` +
    `fear ${e.fear.toFixed(2)} anger ${e.anger.toFixed(2)} joy ${e.joy.toFixed(2)} cur ${e.curious.toFixed(2)} frus ${e.frustr.toFixed(2)} cont ${e.content.toFixed(2)} wary ${e.wary.toFixed(2)}\n` +
    `trust ${m.trust.toFixed(2)} fam ${m.fam.toFixed(2)} expect ${mind.expect.toFixed(2)} tol ${mind.tolerance().toFixed(0)} skills nut ${m.skills.nut.toFixed(2)} jar ${m.skills.jar.toFixed(2)} tin ${m.skills.tin.toFixed(2)}\n` +
    `day ${W.dayT.toFixed(3)} rain ${W.rain.toFixed(2)} fps ${(1000 / Q.ft).toFixed(0)} dpr ${View.dpr} objs ${OBJS.length}\n` +
    (mind.cands || []).slice(0, 5).map(c => c.B.name + ' ' + c.s.toFixed(2)).join('  ') + '\n' + mind.notes.join('\n') +
    `\nVISITORS ${VISITORS.map(v => v.kind + ':' + v.taskName).join(' ') || '-'}` +
    `\nFAMILY bond ${FAM.bond.toFixed(2)} nest ${FAM.nest ? FAM.nest.stage + ' sticks ' + FAM.nest.sticks + '/' + FAM.nest.need + ' eggs ' + FAM.nest.eggs + ' inc ' + FAM.nest.inc.toFixed(0) + ' chicks ' + FAM.nest.chicks.map(c => c.g.toFixed(2) + '/' + c.h.toFixed(1)).join(',') : '-'} | ` + FLOCK.map(f => f.role + ':' + (f.m && f.m.task ? f.m.task.name : '-')).join(' ') +
    `\nSQUIRREL task ${sqMind.task ? sqMind.task.name : '-'} loc ${SQ.loc.k} hunger ${sqMind.d.hunger.toFixed(2)} hoard ${sqMind.d.hoard.toFixed(2)} fear ${sqMind.e.fear.toFixed(2)} anger ${sqMind.e.anger.toFixed(2)} rel ${sqMind.rel.val.toFixed(2)}/${MEM.sqRel ? MEM.sqRel.val.toFixed(2) : '-'} caches ${sqMind.mem.caches.length}\n` + (sqMind.cands || []).slice(0, 5).map(c => c.B.name + ' ' + c.s.toFixed(2)).join('  ') + '\n' + sqMind.notes.join('\n');
}
// ---------- boot ----------
function boot() {
  MEM = loadMem(); MEM.sessions++;
  if (MEM.sessions > 1 && MEM.trust < 0) MEM.trust *= 0.7; // time apart softens a bad impression
  initDynamic(); Ambient.init(); Hand.init();
  bird = new Bird(MEM.voice); mind = new Mind(bird, MEM); bird.voice.heard = MEM.heard || {};
  const home = flockAdd('main', bird, mind);
  // the squirrel in the walnut tree
  SQ = new Squirrel(); MEM.sq = MEM.sq && MEM.sq.v === 1 ? sanitize(sqDefaultMemory(), MEM.sq) : sqDefaultMemory(); sqMind = new SqMind(SQ, MEM.sq);
  Object.assign(sqMind.d, finiteDrives(MEM.sq.drives));
  { const p0 = MEM.sq.pos, p = p0 && typeof p0 === 'object' && (p0.k === 'd' || Number.isFinite(p0.k === 't' ? p0.y : p0.x)) ? p0 : null, sf = p && p.k === 's' ? (p.s === 'ground' ? GROUND : SQNAV.limbs.find(l => l.id === p.s) || SURFMAP[p.s]) : null;
    if (sf && sqStandable(p.x, sf)) SQ.place({ k: 's', s: sf }, p.x); else if (p && p.k === 't') SQ.place({ k: 't' }, clamp(p.y, SQNAV.top, SQNAV.base - 10)); else { SQ.place({ k: 'd' }); SQ.peekT = 1; } }
  SQ.update(1 / 60);
  World_onSound = (kind, x, y, s, o) => { for (const m of flockMinds()) m.hearSound(kind, x, y, s, o); sqMind.hearSound(kind, x, y, s, o); Visits.hearSound(kind, x, y, s); };
  World_onCache = (who, o, x) => { if (who === 'bird') sqMind.sawCache('bird', o, x); else mind.sawSqCache(who, o, x); };
  hookVoice(home);
  if (MEM.objects && MEM.objects.length) restoreObjects(MEM.objects); else defaultObjects();
  for (const an of Bush.anchors) if (chance(0.6)) { const o = spawn('berry', an.x, an.y); o.bush = an; o.ripe = chance(0.8) ? 1 : rnd(0.3, 0.9); an.berry = o; }
  Object.assign(mind.d, finiteDrives(MEM.drives));
  const away = (Date.now() - (MEM.lastSeen || Date.now())) / 1000;
  if (MEM.sessions > 1) { mind.d.hunger = clamp(mind.d.hunger + Math.min(0.4, away / 3600)); mind.d.social = clamp(mind.d.social + Math.min(0.5, away / 1800)); }
  W.dayT = SEARCH.has('night') ? 0.9 : SEARCH.has('dusk') ? 0.75 : SEARCH.has('noon') ? 0.5 : 0.315;
  const fresh = MEM.sessions <= 1;
  if (fresh) { bird.place(1000, TREE.perches[1]); bird.cx = -120; bird.cy = 520; bird.mode = 'fly'; bird.surf = null; bird.F = 1; bird.action = new Fly(bird, 965, TREE.perches[1], { air: true, speed: 260 }); }
  else { const s = MEM.bird && (MEM.bird.s === 'ground' ? GROUND : SURFMAP[MEM.bird.s]); if (s && Number.isFinite(MEM.bird.x) && standable(MEM.bird.x, s)) bird.place(MEM.bird.x, s); else bird.place(900, TREE.perches[1]); }
  famLoad(MEM.family, fresh);
  for (const f of FLOCK) withBird(f.b, () => f.b.update(1 / 60)); Hand.update(1 / 60);
  View.cx = (fresh ? 965 : bird.x) + 60; View.cy = Math.min(900, (fresh ? 720 : bird.y) + 140);
  resize();
  if (Cam.auto) { View.z = Cam.zT = autoZoom(); View.cx = bird.cx; View.cy = bird.cy - 20; clampCam(); } // open already framed on the bird
  const subEl = document.getElementById('sub'); if (subEl) subEl.textContent = fresh ? 'it does not know you yet' : MEM.trust > 0.6 ? 'it remembers you' : MEM.trust > 0.25 ? 'it has seen you before' : MEM.trust < -0.2 ? 'it remembers you, warily' : 'it has seen you before';
  if (SEARCH.has('trust')) MEM.trust = parseFloat(SEARCH.get('trust')) || 0.7;
  if (SEARCH.has('fast')) timeScale = clamp(parseFloat(SEARCH.get('fast')) || 4, 1, 20);
  STORY.set(true); // the storybook is the look
  requestAnimationFrame(frame);
  const intro = document.getElementById('intro');
  const go = (e) => {
    if (started) return; e && e.preventDefault(); started = true; unlock(); intro.classList.add('gone'); Input.lastT = W.t; checkSnd();
    setTimeout(() => { intro.style.display = 'none'; }, 1000);
    if (!fresh) { mind.greeted = false; }
    if (SEARCH.has('auto')) { }
  };
  // Sound: browsers only let audio start inside certain gestures (a finger lifting, a click or a key; on phones a touch
  // going *down* does not count). Try on each of those until the audio is running; meanwhile a small label invites a tap.
  const sndEl = document.getElementById('snd'), evs = ['pointerup', 'touchend', 'click', 'keydown'];
  const unlock = (e) => {
    if (document.hidden) return; if (!started && SHOW_INTRO && e) { const ok = e.type === 'keydown' ? (e.key === 'Enter' || e.key === ' ') : e.target && e.target.id === 'start'; if (!ok) return; } /* before Start, only Start starts the sound */ if (Snd.stale && started) { Snd.stale = false; Snd.rebuild(); setTimeout(checkAlive, 900); } Snd.init(); const c = Snd.ctx; if (!c) return; if (c.state === 'running') { done(); return; }
    try { const src = c.createBufferSource(); src.buffer = c.createBuffer(1, 1, 22050); src.connect(c.destination); src.start(0); } catch (e) { } // a silent blip wakes older iOS
    if (c.state === 'running') done(); else c.resume().then(() => { if (c.state === 'running') done(); }, () => { });
  };
  const done = () => { sndEl.classList.remove('on'); if (Snd.ctx && !Snd.ctx.onstatechange) Snd.ctx.onstatechange = () => { if (Snd.ctx.state === 'interrupted') Snd.stale = true; if (Snd.ctx.state !== 'running' && !document.hidden) setTimeout(() => { if (Snd.ctx.state !== 'running' && !document.hidden) sndEl.classList.add('on'); }, 800); else if (Snd.ctx.state === 'running' && !Snd.stale) sndEl.classList.remove('on'); }; };
  for (const ev of evs) window.addEventListener(ev, unlock, true);
  const checkSnd = () => setTimeout(() => { if (!Snd.ctx || Snd.ctx.state !== 'running') sndEl.classList.add('on'); }, 1500); // offer a tap for sound only if Start didn't manage it
  setInterval(() => { if (Snd.ctx && Snd.ctx.state === 'running' && !Snd.stale) done(); }, 600); // however it started, hide the label once sound is on
  // Start must be a click (or Enter / Space): browsers, iOS above all, only let sound begin inside such a gesture
  document.getElementById('start').addEventListener('click', go);
  window.addEventListener('keydown', e => { if (!started && (e.key === 'Enter' || e.key === ' ')) go(e); });
  if (!SHOW_INTRO) { intro.style.display = 'none'; go(); } // (testing: sound then starts at the first touch)
  canvas.addEventListener('pointerdown', onDown, { passive: false });
  canvas.addEventListener('pointermove', onMove, { passive: false });
  canvas.addEventListener('pointerup', onUp, { passive: false });
  canvas.addEventListener('pointercancel', onCancel, { passive: false });
  canvas.addEventListener('contextmenu', e => e.preventDefault());
  canvas.addEventListener('wheel', onWheel, { passive: false });
  window.addEventListener('resize', () => { resize(); MAIN.flush && 0; });
  // Back from the background: try to carry on. On iOS the context can come back dead (silent, even while 'running'), so
  // there it is always rebuilt at the next tap, and the label asks for one; elsewhere it is rebuilt only if its clock has
  // stopped. (A rebuilt context picks the music up where it was.)
  const IOS = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  let hiddenAt = 0;
  const checkAlive = () => { const c = Snd.ctx; if (!c || !started || document.hidden) return; const t0 = c.currentTime;
    setTimeout(() => { if (Snd.ctx === c && !document.hidden && (c.state !== 'running' || c.currentTime - t0 < 0.1)) { Snd.stale = true; sndEl.classList.add('on'); } }, 450); };
  const back = () => { if (!Snd.ctx || !started) return; Snd.ctx.resume().catch(() => { });
    if (IOS && performance.now() - hiddenAt > 400) { Snd.stale = true; sndEl.classList.add('on'); } else setTimeout(checkAlive, 400); };
  document.addEventListener('visibilitychange', () => { if (document.hidden) { hiddenAt = performance.now(); saveMem(); if (Snd.ctx) Snd.ctx.suspend().catch(() => { }); } else back(); });
  window.addEventListener('pageshow', e => { if (e.persisted) { hiddenAt = 0; back(); } });
  window.addEventListener('pagehide', saveMem);
  window.__az = { Indicator, drawSquirrel, GRASS, Water, CLOUDS, layerZoom, STORY, EAST, OAK, SCN, sqRoute, SQB, groundAt, FLOWERS, VISITORS, Visits, Visitor, VSPEC, FLOCK, FAM, NEST, fledge, nestSitter, makeLeaver, makeJuvenile, withBird, W, View, bird, mind, Hand, OBJS, MEM, Snd, Jar, Tin, spawn, step, render, setScale: s => timeScale = s, tapWorld, glideTo, SURFMAP, TREE, GROUND, Fly, saveMem, drawBird, Hop, Walk, MAIN, BG, Ambient, PROPS, G, CROWN, LIMBS, jostleCrown, BEHAVIORS, Cam, get SQ() { return SQ; }, get sqMind() { return sqMind; }, SQNAV, SQB, SqRun, SqClimb, SqLeap, SqDen, SG };
}
try { boot(); } catch (err) { console.error(err); if (loadedSave) recoverFromBadState(); }
