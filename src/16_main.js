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
  if (!MEM || !bird || savingOff || stepErrs > 0 || CHAOS.on) return; /* (chaos is never saved: 15q) */
  MEM.lastSeen = Date.now(); MEM.heard = bird.voice.heard;
  MEM.objects = OBJS.filter(o => !o.bush && !o.def.alive && o.type !== 'shell').map(o => ({ id: o.id, t: o.type, x: Math.round(o.x), y: Math.round(o.y), c: o.cached, ow: o.cacheOwner || undefined, col: o.col, j: o.inJar ? 1 : 0 }));
  if (bird.surf && bird.surf.kind !== 'hand') MEM.bird = { x: bird.x, s: bird.surf.id };
  if (sqMind) { MEM.sq = sqMind.mem; MEM.sq.drives = sqMind.d; MEM.sq.pos = SQ.loc.k === 's' ? { k: 's', s: SQ.loc.s.id, x: Math.round(SQ.x) } : SQ.loc.k === 't' ? { k: 't', y: Math.round(SQ.y) } : { k: 'd' }; }
  MEM.drives = mind.d; MEM.dayT = W.dayT; MEM.family = famSave();
  MEM.journal = Journal.save(); /* the nature journal (15o) */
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
    this.nut -= dt; if (this.nut < 0) { this.nut = rnd(40, 110) * (day ? 1 : 3) / ECO.rate('walnut'); /* (15n: good and poor walnut spells) */ /* now and then a ripe walnut lets go: a branch stirs, a leaf comes down with it, and it drops and bounces */
      const nuts = OBJS.filter(o => o.type === 'walnut' && !o.held && !o.cached && o.x > 300 && o.x < 1100).length;
      if (nuts < ECO.cap('walnut') && W.rain < 0.8) { const x = rnd(330, 1060), y = rnd(470, 640), o = spawn('walnut', x, y, { noBranch: true }); o.vx = rnd(-40, 40); o.vy = rnd(-30, 10);
        Snd.burst(x, y, 3500, 1, 0.3, 0.08); if (typeof jostleCrown === 'function') jostleCrown(x, y, 0.5);
        if (chance(0.7)) Parts.add({ kind: 'leaf', x: x + rnd(-10, 10), y: y + rnd(-6, 6), vx: rnd(-20, 20), vy: 10, a: rnd(TAU), av: rnd(-3, 3), ph: rnd(TAU), life: 40, c: pick(['#c2a14a', '#a6b04a', '#9a6a32']) }); } }
    this.bug -= dt; if (this.bug < 0) { this.bug = rnd(50, 140) / ECO.rate('beetle'); if (OBJS.filter(o => o.type === 'beetle').length < ECO.cap('beetle')) { const x = ECO.placeX('beetle') || (chance(0.5) ? rnd(2760, 3160) : meadowX()); if (standable(x, GROUND)) spawn('beetle', x, groundAt(x) - 4); } }
    this.moth -= dt; if (this.moth < 0) { this.moth = rnd(90, 200) / ECO.rate('moth'); if (OBJS.filter(o => o.type === 'moth').length < ECO.cap('moth') && W.rain < 0.3) { const x = rnd(1100, 3200); spawn('moth', x, groundAt(x) - rnd(60, 150)); } }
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
  const sized = View.sw !== window.innerWidth || View.sh !== window.innerHeight; /* (a change of resolution alone, from the quality governor, is not a new view) */
  View.sw = window.innerWidth; View.sh = window.innerHeight; View.dpr = dpr;
  Q.grace = performance.now() + 6000; /* (the first seconds at a new size cut every tile afresh: not a sign of a slow device) */
  canvas.width = Math.round(View.sw * dpr); canvas.height = Math.round(View.sh * dpr);
  const zmin = Math.max(View.sh / 1150, View.sw / 3700);
  Cam.zmin = View.zmin = zmin; Cam.zmax = Math.max(zmin * 1.5, View.sh / 260);
  if (!Cam.inited) { Cam.inited = true; View.z = Cam.zT = clamp(View.sh / 680, zmin, Cam.zmax); }
  View.z = clamp(View.z, zmin, Cam.zmax); Cam.zT = clamp(Cam.zT, zmin, Cam.zmax);
  clampCam();
  if (sized && bird && started) { const [sx, sy] = toScreen(bird.cx, bird.cy); if (sx < 0 || sx > View.sw || sy < 0 || sy > View.sh) { View.cx = bird.cx; View.cy = bird.cy; clampCam(); } }
}
function clampCam() {
  if (!(View.z > 0)) View.z = Cam.zmin || 1;
  View.hw = View.sw / 2 / View.z; View.hh = View.sh / 2 / View.z;
  // The bottom stops so the ground card's cut edge sits just above the book frame's bottom edge (three stepped card sheets
  // about t*3 + 8 px deep, as in bookMetrics): never a band of empty page below the land. At the widest zoom that puts the
  // turf about four fifths of the way down the screen; zoomed in, the soil never takes more than about a third of the
  // screen, but the pond's floor stays in reach.
  const fb = (clamp(Math.min(View.sw, View.sh) * 0.016, 6, 12) * 3 + 8) / View.z;
  View.cx = clamp(View.cx, View.hw, W.w - View.hw);
  const pond = View.cx + View.hw > W.wx0 && View.cx - View.hw < W.wx1, top = 160, bot = Math.min(SB_CUT_Y - 12 - 10 / View.z, Math.max(pond ? 1225 : 0, 1100 + View.hh * 0.6)) + fb; /* the cut edge itself stays hidden under the frame */
  View.cy = View.hh * 2 > bot - top ? bot - View.hh : clamp(View.cy, top + View.hh, bot - View.hh); /* (taller than the world: keep the land down, the spare room goes to the sky) */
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
  if (OWL.here && isFinite(OWL.x) && OWL.x > 40 && OWL.x < W.w - 40) L.push({ k: 'owl', o: OWL }); /* the owl, by night */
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
    else if (Cam.follow <= 0 && started && idle > IDLE_WATCH && !Input.ptrs.size) idleWatch(dt); else Cam.watch = null; /* (a finger resting on the screen, holding the hand out, is someone there) */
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
const Input = { ptrs: new Map(), mode: null, lastT: 0, panning: false, downT: 0, startS: [0, 0], lastS: [0, 0], lastTap: 0, handOff: [0, 0], vHist: [], lift: 0 };
// On a touch screen the hand rides a little above the finger, so the finger never hides the fingertip or what it holds
// (a mouse pointer covers nothing: there it sits right on the pointer). Screen pixels.
const TOUCH_LIFT = 34;
// the finger's own speed over the last moments (screen px/s), counting any pause before it lifted: a flick that stopped
// before letting go is no flick
function fingerVel(now) { const h = Input.vHist.filter(q => now - q[0] < 100); if (!h.length) return [0, 0]; let dx = 0, dy = 0; for (const q of h) { dx += q[1]; dy += q[2]; } const span = Math.max(0.05, (now - h[0][0]) / 1000 + 0.016); return [dx / span, dy / span]; }
const nearHandAt = (sx, sy) => { if (!(HAND_ON && Hand.present && Hand.vis > 0.6)) return false; const [hsx, hsy] = toScreen(Hand.x, Hand.y), [wsx, wsy] = toScreen(Hand.wr[0], Hand.wr[1]); return dist(sx, sy, hsx, hsy) < 46 || dist(sx, sy, (hsx + wsx) / 2, (hsy + wsy) / 2) < 40; };
// the small thing (if any) a tap at this world point means: the reach is a little wider than the thing, more so zoomed out
function objAt(wx, wy) { let best = null, bd = 26 / Math.max(0.6, View.z) + 8; for (const o of OBJS) { if (o.held || o.removed || (o.def.flies && !o.grounded)) continue; const d = dist(o.x, o.y, wx, wy); if (d < bd) { bd = d; best = o; } } return best; }
function reachGrab(o) { Hand.reachTo(o.x, o.y, () => { if (!o.held && !o.removed && !Hand.holding && dist(Hand.x, Hand.y, o.x, o.y) < 30) { if (o.bush) Snd.pluck(o.x, o.y); Hand.grabObj(o); } }, o); }
const setCursor = c => { if (canvas.style.cursor !== c) canvas.style.cursor = c; };
function onDown(e) {
  if (!started) return; e.preventDefault(); if (e.pointerType === 'mouse' && e.button !== 0) return; try { canvas.setPointerCapture && canvas.setPointerCapture(e.pointerId); } catch (err) { }
  Snd.init(); Input.lastT = W.t; Cam.glide = null; Cam.auto = false;
  if (e.isPrimary && Input.ptrs.size) inputReset(); /* a first finger down: any finger still on record lost its 'up' (an edge swipe, an app switch) and must not turn this touch into a pinch */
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
  Input.lift = e.pointerType === 'touch' ? TOUCH_LIFT : 0;
  if (nearHandAt(sx, sy)) { Input.mode = 'handPending'; const [wx, wy] = toWorld(sx, sy); Input.handOff = [Hand.x - wx, Hand.y - wy]; if (e.pointerType === 'mouse') setCursor('grabbing'); }
  else Input.mode = 'pending';
  Cam.vx = Cam.vy = 0;
}
function onMove(e) {
  if (started && e.pointerType === 'mouse' && !Input.ptrs.size) setCursor(nearHandAt(e.clientX, e.clientY) ? 'grab' : ''); /* hovering over the hand: it can be taken */
  if (!started) return; if (!Input.ptrs.has(e.pointerId)) return; e.preventDefault();
  Input.ptrs.set(e.pointerId, [e.clientX, e.clientY]); Input.lastT = W.t;
  const sx = e.clientX, sy = e.clientY;
  if (Input.mode === 'pinch' && Input.ptrs.size >= 2) {
    const [a, b] = [...Input.ptrs.values()]; const d = dist(a[0], a[1], b[0], b[1]), c = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    const P = Cam.pinch; if (!P) return; const k = (P.z * Math.max(20, d) / P.d) / View.z; zoomAt(c[0], c[1], k);
    View.cx -= (c[0] - P.c[0]) / View.z; View.cy -= (c[1] - P.c[1]) / View.z; P.c = c; clampCam(); return;
  }
  const moved = dist(sx, sy, Input.startS[0], Input.startS[1]);
  if (Input.mode === 'handPending' && moved > 4) { Input.mode = 'hand'; Hand.startDrag(); Input.vHist = []; }
  if (Input.mode === 'pending' && moved > 9 && performance.now() - Input.downT < LONGPRESS) { Input.mode = 'pan'; Input.panning = true; }
  if (Input.mode === 'ind' && moved > 9) { Input.mode = 'pan'; Input.panning = true; Input.ind = null; }
  if (Input.mode === 'summon' && moved > 24 && Hand.reach && Hand.reach.t < Hand.reach.dur * 0.5) { Hand.reach = null; if (!Input.wasPresent) Hand.present = false; else { Hand.tx = Hand.x; Hand.ty = Hand.y; } Input.mode = 'pan'; Input.panning = true; } // it was a slow pan after all (a hand that was already out stays)
  if (Input.mode === 'hand') { handFollow(sx, sy); Hand.input(); }
  if (Input.mode === 'pan' || Input.mode === 'hand') {
    const dx = sx - Input.lastS[0], dy = sy - Input.lastS[1]; if (Input.mode === 'pan') { View.cx -= dx / View.z; View.cy -= dy / View.z; clampCam(); }
    const t = performance.now(); Input.vHist.push([t, dx, dy]); while (Input.vHist.length && t - Input.vHist[0][0] > 120) Input.vHist.shift();
  }
  Input.lastS = [sx, sy];
}
function onUp(e) {
  if (!started) return; if (!Input.ptrs.has(e.pointerId)) return; e.preventDefault();
  Input.ptrs.delete(e.pointerId);
  if (Input.mode === 'pinch') { if (Input.ptrs.size === 0) { Input.mode = null; Cam.pinch = null; } else { Cam.pinch = null; Input.mode = 'pan'; Input.panning = true; Input.lastS = [...Input.ptrs.values()][0]; } return; }
  const sx = e.clientX, sy = e.clientY, dt = performance.now() - Input.downT, moved = dist(sx, sy, Input.startS[0], Input.startS[1]);
  if (Input.mode === 'ind' && Input.ind && Input.ind.t) { const t = Input.ind.t, w = nearestWatchable(t.x, t.y); glideTo(t.x, t.y); if (w) { Cam.auto = false; Cam.watch = Object.assign(w, { until: Infinity, pinned: true }); Cam.chase = true; } Input.ind = null; } /* and then keeps following it */
  else if (Input.mode === 'handPending' || (Input.mode === 'hand' && moved < 12 && dt < 300)) { Hand.drag = false; tapHand(sx, sy); } /* (a tap that wobbled a few pixels is still a tap) */
  else if (Input.mode === 'hand') {
    Hand.drag = false; const v = fingerVel(performance.now());
    // a flick throws what it holds, in the finger's direction and at its speed (the hand follows through a little);
    // a slow release just leaves the hand where the finger was
    if (Hand.holding && Math.hypot(v[0], v[1]) > 600) { const wv = [v[0] / View.z, v[1] / View.z]; Hand.letGo(true, wv); Hand.tx = Hand.x + wv[0] * 0.05; Hand.ty = Hand.y + wv[1] * 0.05; }
  }
  else if (Input.mode === 'pending' && moved < 10 && dt < 500) tapWorld(sx, sy);
  else if (Input.mode === 'pan') { const v = fingerVel(performance.now()); Cam.vx = v[0] / View.z; Cam.vy = v[1] / View.z; }
  Input.mode = null; Input.panning = false; if (e.pointerType === 'mouse') setCursor(nearHandAt(sx, sy) ? 'grab' : '');
}
// forget every finger on record and whatever they were doing (never a tap, a drop or a throw)
function inputReset() {
  if (Input.mode === 'hand' || Input.mode === 'summon' || Hand.drag) { Hand.drag = false; Hand.tx = Hand.x; Hand.ty = Hand.y; }
  Input.ptrs.clear(); Cam.pinch = null; Input.mode = null; Input.panning = false; Input.vHist = []; Input.ind = null; setCursor('');
}
// the system took the touch (a swipe from the edge, a call): tidy up, but never treat it as a tap, a drop or a throw
function onCancel(e) {
  if (!Input.ptrs.has(e.pointerId)) return; Input.ptrs.delete(e.pointerId);
  if (Input.ptrs.size === 0) { if (Input.mode === 'hand' || Input.mode === 'summon') { Hand.drag = false; Hand.tx = Hand.x; Hand.ty = Hand.y; } setCursor(''); Cam.pinch = null; Input.mode = null; Input.panning = false; Input.vHist = []; }
  else if (Input.mode === 'pinch') { Cam.pinch = null; Input.mode = 'pan'; Input.panning = true; Input.lastS = [...Input.ptrs.values()][0]; }
}
function inputUpdate() {
  if (HAND_ON && Input.mode === 'pending' && performance.now() - Input.downT > LONGPRESS) {
    const [wx, wy] = toWorld(Input.lastS[0], Input.lastS[1] - Input.lift); Input.mode = 'summon'; Input.lastT = W.t; Input.wasPresent = Hand.present && Hand.vis > 0.3;
    // held down on a small thing: the hand comes for it and picks it up, and the drag carries it
    const o = Hand.holding ? null : objAt(...toWorld(Input.lastS[0], Input.lastS[1])); Input.sumObj = o;
    Hand.reachTo(o ? o.x : wx, o ? o.y : wy, () => { if (Input.mode !== 'summon') return;
      if (o && !o.held && !o.removed && !Hand.holding && dist(Hand.x, Hand.y, o.x, o.y) < 30) { if (o.bush) Snd.pluck(o.x, o.y); Hand.grabObj(o); }
      const [fx, fy] = toWorld(Input.lastS[0], Input.lastS[1]); Input.mode = 'hand'; Input.handOff = o ? [Hand.x - fx, Hand.y - fy] : [0, -Input.lift / View.z]; Hand.startDrag(); Input.vHist = []; handFollow(Input.lastS[0], Input.lastS[1]); }, o);
  }
  if (Input.mode === 'summon' && Hand.reach && !Input.sumObj) { const [wx, wy] = toWorld(Input.lastS[0], Input.lastS[1] - Input.lift); Hand.reach.x = wx; Hand.reach.y = wy; Hand.input(); }
  // the hand stays under the finger even when the finger rests and the view moves beneath it (pushed at the screen's
  // edge, or a pinch's other finger lifting)
  if (Input.mode === 'hand' && Input.ptrs.size === 1) handFollow(Input.lastS[0], Input.lastS[1], true);
}
// where the dragged hand goes for a finger at (sx, sy). Taken by the fingertip itself on a touch screen, it slides up to
// ride just above the finger; taken anywhere else (the palm, the wrist), it keeps the grip it was taken by.
function handFollow(sx, sy, ease) {
  const want = -Input.lift / View.z; if (ease && Input.handOff[1] > want) Input.handOff[1] = Math.max(want, Input.handOff[1] - 130 / View.z * (W.fdt || 0.016)); /* (about a quarter of a second) */
  const [wx, wy] = toWorld(sx, sy); Hand.tx = wx + Input.handOff[0]; Hand.ty = wy + Input.handOff[1];
}
// a tap on the hand: on a small thing just beside it (not under the fingertip), take that; otherwise the hand's own tap
// (let go of what it holds, open the tin, pick up what is at the fingertip, or snap its fingers)
function tapHand(sx, sy) {
  const [wx, wy] = toWorld(sx, sy), o = Hand.holding ? null : objAt(wx, wy);
  if (o && dist(o.x, o.y, Hand.x, Hand.y) > 22) { reachGrab(o); return; }
  const onTin = Math.abs(wx - Tin.x) < 24 && wy > Tin.y - 34 && wy < Tin.y + 4, tipOnTin = Math.abs(Hand.x - Tin.x) < 26 && Hand.y > Tin.y - 50 && Hand.y < Tin.y + 6;
  if (!Hand.holding && onTin && !tipOnTin) { Hand.reachTo(Tin.x, Tin.y - 26, () => Hand.tapSelf()); return; }
  Hand.tapSelf();
}
function tapWorld(sx, sy) {
  if (!HAND_ON) return;
  const [wx, wy] = toWorld(sx, sy);
  // tapping on an object: reach for it and pick it up
  const best = objAt(wx, wy);
  const onTin = Math.abs(wx - Tin.x) < 24 && wy > Tin.y - 34 && wy < Tin.y + 4, onJar = Math.abs(wx - Jar.x) < 26 && wy > Jar.rim - 10 && wy < Jar.base;
  if (Hand.holding) { Hand.reachTo(wx, wy, () => { if (onJar && Hand.holding) { Hand.x = Jar.x; } }); return; }
  if (Bees.tap(wx, wy)) return; /* poking the bees' hive (15j) */
  if (best) { reachGrab(best); return; }
  if (onTin) { Hand.reachTo(Tin.x, Tin.y - 26, () => Hand.tapSelf()); return; }
  const tb = FLOCK.map(f => f.b).find(b => dist(wx, wy, b.cx, b.cy) < 70);
  if (tb) { // tapping a bird itself: offer the hand nearby rather than lunging at it
    const side = sign((Hand.present ? Hand.x : wx) - tb.cx) || 1, tx = tb.cx + side * 110, ty = Math.min(tb.cy + 40, supportBelow(tx, tb.cy).y - 4);
    Hand.reachTo(tx, ty, null); if (Hand.reach) Hand.reach.dur = Math.max(Hand.reach.dur, 1.1); return;
  }
  Hand.reachTo(wx, wy, null);
}
function onWheel(e) { if (!started) return; e.preventDefault(); Input.lastT = W.t; Cam.auto = false; Cam.watch = null; zoomAt(e.clientX, e.clientY, Math.exp(-e.deltaY * 0.0015)); }
// edge markers: index tabs poking out from under the book's frame, one for each animal out of sight (the bird, its mate
// and young, the squirrel), each with that animal's head on it, on the edge the animal is beyond; tap one to glide there
// and follow it
const SAFE = { t: 0, r: 0, b: 0, l: 0, at: 0 }; // the screen's safe-area insets (notch, home bar), read from CSS
function readSafe() { let p = document.getElementById('safeProbe'); if (!p) { p = document.createElement('div'); p.id = 'safeProbe'; p.style.cssText = 'position:fixed;left:0;top:0;width:0;height:0;visibility:hidden;pointer-events:none;padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left)'; document.body.appendChild(p); }
  const c = getComputedStyle(p); SAFE.t = parseFloat(c.paddingTop) || 0; SAFE.r = parseFloat(c.paddingRight) || 0; SAFE.b = parseFloat(c.paddingBottom) || 0; SAFE.l = parseFloat(c.paddingLeft) || 0; }
let introGone = false; // the cover has swung open: only then may the tabs come out
const Indicator = {
  marks: new Map(), R: 20, D: 34, uid: 0,
  targets() { const L = [];
    for (const f of FLOCK) { if (f.role === 'leaver') continue; L.push({ key: f.role === 'main' ? 'main' : f.role + (f.b.uid || (f.b.uid = ++Indicator.uid)), kind: f.role === 'main' ? 'jay' : f.role === 'mate' ? 'mate' : 'juv', x: f.b.cx, y: f.b.cy }); }
    if (SQ && SQ.visible && SQ.loc && SQ.loc.k !== 'd') L.push({ key: 'sq', kind: 'sq', x: SQ.x, y: SQ.y - 10 });
    if (OWL.here) L.push({ key: 'owl', kind: 'owl', x: OWL.x, y: OWL.y - 22 }); /* the owl, by night */
    return L; },
  // the frame's window: inside the rose band, under the arch (the same curve drawBookFrame cuts), above the foot band; less the safe areas
  geo() { const v = View, { u, t, pb, ah } = bookMetrics(), i = t * 3, r = clamp(u * 0.09, 24, 60) + i * 0.4, cx = v.sw / 2, ys = i + ah;
    if (performance.now() - SAFE.at > 2000) { SAFE.at = performance.now(); readSafe(); }
    const top = x => ys - ah * Math.cos(clamp((x - cx) / (cx - i), -1, 1) * PI / 2), slope = x => ah * PI / 2 / (cx - i) * Math.sin(clamp((x - cx) / (cx - i), -1, 1) * PI / 2);
    return { x0: Math.max(i, SAFE.l), x1: v.sw - Math.max(i, SAFE.r), top, slope, ys, r, yt: Math.max(ys + r, SAFE.t), yb: v.sh - Math.max(i, SAFE.b) }; },
  // screen rects the tabs keep clear of: the sound ribbon and the hint caption, while they show
  clear() { const L = []; for (const id of ['snd', 'note', 'jbtn', 'chaos']) { const el = document.getElementById(id); if (el && el.classList.contains('on')) { const r = el.getBoundingClientRect(); if (r.width) L.push(r); } } return L; },
  update(dt) {
    const v = View, G = this.geo(), R = this.R, D = this.D, seen = new Set(), placed = [], rects = this.clear(), show = started && introGone;
    const yA = G.yt + R + 4, yB = Math.max(yA, G.yb - G.r - R - 4), xA = G.x0 + G.r + R, xB = G.x1 - G.r - R; /* (clear of the window's rounded corners) */
    for (const t of this.targets()) {
      seen.add(t.key); let k = this.marks.get(t.key); if (!k) this.marks.set(t.key, k = { a: 0, root: null });
      const [sx, sy] = toScreen(t.x, t.y);
      const mg = 4 + clamp(16 * v.z, 6, 30); /* (a tab only once the animal is mostly out of the window: not over a half-visible bird) */
      k.off = sx < G.x0 - mg || sx > G.x1 + mg || sy < G.top(clamp(sx, G.x0, G.x1)) - mg || sy > G.yb + mg;
      k.a = k.off && show ? damp(k.a, 1, 4, dt) : damp(k.a, 0, 16, dt); k.t = t; k.kind = t.kind; // out quickly once the animal is in view
      if (!k.off) continue;
      // the edge the animal is furthest beyond (as a share of the screen), and the place along it nearest the animal
      const ox = sx < G.x0 ? (G.x0 - sx) / v.sw : sx > G.x1 ? (sx - G.x1) / v.sw : 0, oy = sy < G.ys ? (G.ys - sy) / v.sh : sy > G.yb ? (sy - G.yb) / v.sh : 0;
      const e = ox >= oy ? (sx < G.x0 ? 'l' : 'r') : (sy < G.ys ? 't' : 'b'), side = e === 'l' || e === 'r', lo = side ? yA : xA, hi = side ? yB : xB;
      let s = clamp(side ? sy : sx, lo, hi);
      const box = s => { const x = e === 'l' ? G.x0 : e === 'r' ? G.x1 - D : s - R, y = e === 't' ? Math.max(G.top(s), SAFE.t) : e === 'b' ? G.yb - D : s - R; return side ? [x, y, x + D, y + 2 * R] : [x, y, x + 2 * R, y + D]; };
      for (let n = 0; n < 8; n++) { let moved = false;
        for (const r of rects) { const [a0, b0, a1, b1] = box(s); if (a1 < r.left - 4 || a0 > r.right + 4 || b1 < r.top - 4 || b0 > r.bottom + 4) continue; // off the ribbon and the caption: to whichever side of it is nearer and still on the edge
          const before = (side ? r.top : r.left) - R - 8, after = (side ? r.bottom : r.right) + R + 8, c = s;
          s = before >= lo && (s - before < after - s || after > hi) ? before : after <= hi ? after : s; moved = s !== c; }
        const q = placed.find(q => q.e === e && Math.abs(q.s - s) < R * 2 + 6); // side by side along the edge, never stacked: step toward the middle of the edge
        if (q) { s = clamp(q.s + (q.s > (lo + hi) / 2 ? -1 : 1) * (R * 2 + 8), lo, hi); moved = true; }
        if (!moved) break; }
      k.e = e; k.s = s; placed.push({ e, s });
      if (e === 'l') { k.root = [G.x0, s]; k.ang = 0; } else if (e === 'r') { k.root = [G.x1, s]; k.ang = PI; }
      else if (e === 't') { const y = G.top(s); k.root = y >= SAFE.t ? [s, y] : [s, SAFE.t]; k.ang = y >= SAFE.t ? Math.atan2(1, -G.slope(s)) : PI / 2; } else { k.root = [s, G.yb]; k.ang = -PI / 2; }
      k.head = [k.root[0] + Math.cos(k.ang) * D * 0.5, k.root[1] + Math.sin(k.ang) * D * 0.5]; k.face = e === 'l' ? 1 : e === 'r' ? -1 : sx < k.head[0] ? -1 : 1; /* (beak along the edge or inward, never clipped by the band) */
    }
    for (const [key, k] of this.marks) if (!seen.has(key)) { k.off = false; k.a = damp(k.a, 0, 16, dt); if (k.a < 0.01) this.marks.delete(key); }
  },
  hit(sx, sy) { for (const k of this.marks.values()) if (k.off && k.a > 0.5 && k.head && dist(sx, sy, k.head[0], k.head[1]) < 27) return k; return null; }, // a 54 px target round the head
  draw(c) {
    const d = View.dpr, R = this.R, D = this.D, tab = (x0, r) => { c.beginPath(); c.moveTo(x0, -r); c.lineTo(D - R, -r); c.arc(D - R, 0, r, -PI / 2, PI / 2); c.lineTo(x0, r); c.closePath(); };
    for (const k of this.marks.values()) { if (k.a < 0.02 || !k.root) continue;
      c.save(); c.setTransform(d, 0, 0, d, 0, 0); c.globalAlpha = Math.min(1, k.a * 1.4);
      c.translate(k.root[0], k.root[1]); c.rotate(k.ang);
      c.beginPath(); c.rect(0, -R - 14, D + 24, 2 * R + 28); c.clip(); // its root stays tucked under the band
      c.translate(-D * (1 - smoothstep(0, 0.8, k.a)) * 0.7, 0); // and it slides out from there as it comes
      c.shadowColor = 'rgba(90,58,100,0.26)'; c.shadowBlur = 0; c.shadowOffsetX = 2 * d; c.shadowOffsetY = 3.5 * d;
      c.fillStyle = '#eeaeb2'; tab(-12, R); c.fill(); c.shadowColor = 'transparent';
      c.fillStyle = '#fff6ea'; tab(-12, R - 2.5); c.fill(); c.clip(); /* the portrait stays inside its tab: crests, ears and beaks included */
      c.translate(D * 0.5, 0); c.rotate(-k.ang); { const B = tabBox(k.kind), sc = Math.min(1, (2 * R - 15) / B.h, (D - 9) / B.w); c.scale(k.face * sc, sc); c.translate(-B.cx, -B.cy); } drawTabHead(c, k.kind); /* the head's own outline, centred in the visible tab */
      c.restore();
    }
  },
};
// the faces on the tabs (about 26 px, facing right): the jay blue with a crest and a pale face, its mate grey
// with a blue crest, the young bird softer blue with the yellow corner of a nestling's mouth, the squirrel face on
// each portrait's actual outline (crest, ears and beak included), measured once, so it can be centred in its tab
const TAB_BOX = {};
function tabBox(kind) { if (TAB_BOX[kind]) return TAB_BOX[kind];
  const n = 128, k = 3, c = makeCanvas(n, n), g = c.getContext('2d', { willReadFrequently: true }); g.translate(n / 2, n / 2); g.scale(k, k); drawTabHead(g, kind);
  const d = g.getImageData(0, 0, n, n).data; let x0 = n, y0 = n, x1 = -1, y1 = -1;
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (d[(y * n + x) * 4 + 3] > 30) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  if (x1 < 0) return { cx: 0, cy: 0, w: 20, h: 20 };
  return TAB_BOX[kind] = { cx: ((x0 + x1 + 1) / 2 - n / 2) / k, cy: ((y0 + y1 + 1) / 2 - n / 2) / k, w: (x1 - x0 + 1) / k, h: (y1 - y0 + 1) / k }; }
function drawTabHead(c, kind) {
  const P = (col, f) => { c.fillStyle = col; c.beginPath(); f(); c.fill(); };
  if (kind === 'owl') { drawOwlTab(c); return; } /* (in 15i_owl.js) */
  if (kind === 'sq') {
    for (const s of [-1, 1]) { P('#c9714a', () => { c.moveTo(s * 3, -6); c.lineTo(s * 9.5, -17); c.lineTo(s * 9.5, -4); }); P('#a85a3c', () => { c.moveTo(s * 7.8, -14); c.lineTo(s * 9.5, -18.5); c.lineTo(s * 10.6, -13); }); }
    P('#dc8a5a', () => c.arc(0, 0, 9.5, 0, TAU)); P('#f8e2cc', () => c.ellipse(0, 4.2, 6.2, 4.6, 0, 0, TAU));
    P('#4a3444', () => { c.arc(-3.8, -1.6, 1.75, 0, TAU); c.moveTo(5.55, -1.6); c.arc(3.8, -1.6, 1.75, 0, TAU); }); P('#7a4a4c', () => c.ellipse(0, 2.2, 1.7, 1.2, 0, 0, TAU));
    return;
  }
  const juv = kind === 'juv', head = kind === 'mate' ? '#b8b2a8' : juv ? '#8fa8dc' : '#5f8ff0', crest = kind === 'mate' ? '#6f86c8' : juv ? '#7d97cf' : '#3f6fd8', s = juv ? 0.9 : 1;
  c.scale(s, s);
  P(crest, () => { c.moveTo(-6.5, -4); c.lineTo(juv ? -10 : -13.5, juv ? -11 : -16); c.lineTo(1.5, -8.6); });
  P(head, () => c.arc(0, 0, 9, 0, TAU));
  P(kind === 'mate' ? '#f1ede6' : '#eef1f8', () => c.ellipse(3.2, 3.6, 5.6, 4.6, 0, 0, TAU));
  P('#3e3450', () => c.arc(3.4, -2, 1.75, 0, TAU));
  P('#4b3d55', () => { c.moveTo(7.6, -2.8); c.lineTo(juv ? 13 : 15.5, -0.4); c.lineTo(7.6, 1.8); });
  if (juv) P('#f2c64e', () => c.arc(8.2, 0.9, 2.3, 0, TAU));
}
// ---------- sparse, one-time hints ----------
// shown as a caption under the frame's arch; "tap" reads "click" where there is a mouse
const TAP = typeof matchMedia === 'function' && matchMedia('(hover:hover)').matches ? 'click' : 'tap';
const Hint = {
  // One caption at a time, each up long enough to read, then a pause before the next. A hint is only marked as seen once
  // it has been shown; one that waits too long in line is dropped (unmarked), to come up again the next time it applies.
  el: null, t: 0, gap: 0, q: [], clock: 0, startT: -1, lastW: -1, outT: 0, dragged: false, took: false,
  show(key, text, delay = 0, keep = 8, when = null) { /* when: checked again as it comes up (it may no longer apply) */
    if (!MEM) return; MEM.hints = MEM.hints || {}; if (MEM.hints[key] || this.q.some(h => h.key === key)) return;
    this.q.push({ key, text, at: this.clock + delay / 1000, until: this.clock + delay / 1000 + keep, when });
  },
  update(dt) {
    this.clock += dt;
    if (this.t > 0) { if (this.cur && this.cur.when && !this.cur.when()) this.t = Math.min(this.t, 0.4); /* done already: let it go */
      this.t -= dt; if (this.t <= 0) { if (this.el) this.el.classList.remove('on'); this.gap = 1.2; } return; }
    if (this.gap > 0) { this.gap -= dt; return; }
    if (!this.q.length || !MEM) return; MEM.hints = MEM.hints || {};
    this.q = this.q.filter(h => this.clock < h.until && !MEM.hints[h.key]);
    const h = this.q.find(h => this.clock >= h.at); if (!h) return;
    this.q.splice(this.q.indexOf(h), 1); if (h.when && !h.when()) return; MEM.hints[h.key] = 1; this.cur = h;
    this.el = this.el || document.getElementById('note'); this.el.textContent = h.text.replace(/\b([Tt])ap\b/g, (m, t) => t === 'T' ? jCap(TAP) : TAP); this.el.classList.add('on'); this.t = 5.5;
  },
  watch() {
    if (!started) return; const H = Hand, seen = MEM.hints || {};
    if (this.startT < 0) this.startT = this.clock; const dt = this.lastW < 0 ? 0 : this.clock - this.lastW; this.lastW = this.clock;
    if (H.present && H.vis > 0.5) this.outT += dt; if (H.drag) this.dragged = true; if (H.holding) this.took = true;
    // first: that there is a hand at all
    const out = () => H.present, held = e => () => H.holding && !H.holding.def.edible === !e, perched = () => FLOCK.some(f => f.b.surf && f.b.surf.kind === 'hand');
    if (this.clock - this.startT > 15 && !H.present && !seen.hand) this.show('reach', 'Press and hold to bring in your hand', 0, 30, () => !H.present);
    if (H.present && H.vis > 0.8) this.show('hand', 'The jay has noticed your hand', 0, 8, out);
    // then, while it is out: moving it, and taking things with it (only to someone who has not done so yet)
    if (H.present && this.outT > 6 && !this.dragged && !H.reach) this.show('drag', 'Drag to move your hand', 0, 8, () => H.present && !this.dragged && !perched());
    if (H.present && this.outT > 18 && !this.took && !seen.drop && !seen.food) this.show('take', 'Tap a berry or a pebble to pick it up', 0, 8, () => H.present && !H.holding && !perched());
    if (H.holding && !H.holding.def.edible) this.show('drop', 'Tap your hand to drop it, or flick to throw it', 2500, 8, held(false));
    if (H.holding && H.holding.def.edible) this.show('food', 'Hold the food still and wait for the jay', 1500, 8, held(true));
    if (mind.task && mind.task.name === 'flee' && H.present && mind.hand.d < 300) this.show('flee', 'Move slowly. Quick movements scare the jay', 600, 4, out);
    if (H.present && !H.holding && !H.drag && mind.mem.trust > 0.3 && mind.hand.d < 110 && mind.e.fear < 0.2 && !(bird.surf && bird.surf.kind === 'hand')) this.show('pet', 'Slowly drag your fingertip over the jay to stroke it', 800, 6, () => H.present && !H.holding && mind.hand.d < 140 && !(bird.surf && bird.surf.kind === 'hand'));
    if (bird.surf && bird.surf.kind === 'hand') this.show('perch', 'The jay is perched on your hand', 1200);
  },
};
// ---------- quality ----------
const Q = { dprCap: 2, ft: 16, lowT: 0 };
function adaptQuality(dt) { // Q.work: ms spent in our own code per frame (a 30 Hz display is not a slow device)
  Q.ft = lerp(Q.ft, dt * 1000, 0.05); const w = Q.work || 0;
  const steps = [2, 1.75, 1.5, 1.25, 1], i = steps.indexOf(Q.dprCap);
  /* each change of resolution redraws the whole scene (a hitch), so it steps down only when slow for a good while, and
     steps back up rarely: never once it has had to come down twice (it would only bounce between busy and quiet places) */
  if (w > 24 && i < steps.length - 1) { Q.lowT += dt; if (Q.lowT > 3) { Q.dprCap = steps[i + 1]; Q.lowT = 0; Q.hiT = 0; Q.downs = (Q.downs || 0) + 1; resize(); } }
  else if (w < 9 && i > 0 && (Q.downs || 0) < 2 && (window.devicePixelRatio || 1) > Q.dprCap) { Q.hiT = (Q.hiT || 0) + dt; if (Q.hiT > 40) { Q.dprCap = steps[i - 1]; Q.hiT = 0; resize(); } }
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
  const LT = STORY.on ? sbLandTint(W.dayT) : null; LAND.on = !!LT && LT[1] > 0.04; /* (a separate sheet only when the light is strong enough to see; the far wash is laid in the landscape's own buffers) */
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
  PROPS.draw(ctx); worldXform(ctx, 1); drawGrass(ctx, GRASS.base, false); if (STORY.on) drawGrass(ctx, GRASS.front, true);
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
  Water.drawSurface(S); Water.drawFall(S); drawFish(SP); /* fish leaping from the pond (15l_fish.js) */
  M('water');
  drawReeds(ctx, false); M('reeds'); drawFlowers(ctx); drawEast(ctx); Bees.drawHive(ctx); /* (the bees' hive, under its limb: 15j) */ M('flowers');
  drawJarBack(SP); for (const o of OBJS) if (o.inJar && !o.held) drawObj(SP, o); drawJarFront(SP);
  drawTin(SP);
  M('objs');
  // cached items show as tiny mounds
  for (const o of OBJS) { if (!o.cached || o.held || !onScreen(o.x, o.y)) continue; ctx.fillStyle = STORY.on ? '#c99a84' : 'rgba(70,52,34,0.9)'; ctx.beginPath(); ctx.ellipse(o.x, groundAt(o.x) + 1, 6, 2.4, 0, PI, TAU); ctx.fill(); }
  for (const o of OBJS) { if (o.cached || o.inJar || o.held instanceof Bird || o.held === SQ || submerged(o) || !onScreen(o.x, o.y)) continue; if (o.held === Hand) continue; if (o.rest && !o.bush) drawBirdShadow(ctx, o.x, o.y + o.r, 0, o.r / 18); drawObj(SP, o); }
  if (STORY.on && !SK.fol) drawFoliageSprites(ctx, 'back'); // sprays an animal is in sit behind it (paper isn't see-through)
  // squirrel
  if (SQ.visible && onScreen(SQ.x, SQ.y, 160)) { if (SQ.grounded) drawBirdShadow(ctx, SQ.x, SQ.y, 0, 0.8); if (STORY.on) { const lk = SQ.loc.k, den = lk === 'd', fw = lk === 't' ? 78 : 62, bk = SQ.F < 0 ? fw : 78, fr = SQ.F < 0 ? 78 : fw; /* (framed round every pose: on the ground or a limb, 55 ahead, 90 behind, 82 above, 26 below; peeping from the den, its head alone) */ let x0 = SQ.x - (den ? 26 : bk), x1 = SQ.x + (den ? 26 : fr), y0 = SQ.y - (den ? 30 : 90), y1 = SQ.y + (den ? 26 : lk === 's' ? 36 : 55); if (!den) for (const t of SQ.tail || []) { x0 = Math.min(x0, t.x - 28); x1 = Math.max(x1, t.x + 28); y0 = Math.min(y0, t.y - 28); y1 = Math.max(y1, t.y + 28); } drawPuppet(ctx, x0, y0, x1, y1, g => drawSquirrel(g, SQ)); } /* its frame takes in the whole body and tail, however it is posed */ else drawSquirrel(ctx, SQ); }
  M('squirrel');
  // the nest, then the birds (the main bird last, so it is never hidden behind the others), then the front of the nest
  drawNestBack(S); M('nest');
  if (STORY.on) { for (const v of VISITORS) if (onScreen(v.x, v.y, 60)) drawPuppet(ctx, v.x - (v.F < 0 ? 30 : 42), v.y - 36, v.x + (v.F < 0 ? 42 : 30), v.y + 32, g => drawVisitor(g, v, false)); /* (framed round every pose: 34 behind, 19 ahead, 27 above, 26 below) */ } else drawVisitors(ctx);
  M('visitors'); drawOwlAll(ctx); /* the owl, by night (15i_owl.js) */ M('owl');
  for (let i = FLOCK.length - 1; i >= 0; i--) { const b = FLOCK[i].b; if (!onScreen(b.cx, b.cy, 120)) continue;
    const sz = (b.bs || B_SCALE) / B_SCALE, sup = b.grounded ? { y: b.y } : supportBelow(b.cx, b.cy); if (!b.onNest) drawBirdShadow(ctx, b.grounded ? b.x : b.cx, sup.y, b.grounded ? 0 : sup.y - b.cy - 20, sz);
    const down = sitsIn(b) ? NEST_SINK : 0; // settled down into the cup
    const wf = b.pose && b.pose.wings ? Math.min(b.pose.wings[0].fold, b.pose.wings[1].fold) : 0, ex = wf > 0.85 ? 66 : 88, bk = (b.F < 0 ? 74 : 88) * sz, fw = (b.F < 0 ? 88 : 74) * sz; /* the frame redrawn each frame, measured round every pose (tail 83 behind, bill 69 ahead, wings up 82, feet 63): behind and ahead of it, and above (less with the wings folded) */
    if (STORY.on) drawPuppet(ctx, b.cx - bk, b.cy - ex * sz + down, b.cx + fw, b.cy + 72 * sz + down, g => { if (down) { const rim = NEST.y - NEST_H(nestFrac()) + 4; g.beginPath(); g.rect(b.cx - 300, b.cy - 400, 600, rim - (b.cy - 400)); g.clip(); } g.translate(0, down); withBird(b, () => drawBird(g, b.pose)); }); // in the nest: nothing below the rim shows (it is down in the cup)
    else { if (down) { ctx.save(); ctx.translate(0, down); } withBird(b, () => drawBird(ctx, b.pose)); if (down) ctx.restore(); }
    if (b.held) drawObj(SP, b.held);
    if (b.inWater || (b.grounded && b.surf === GROUND && isWater(b.x))) { ctx.save(); ctx.beginPath(); ctx.rect(b.x - 70, W.waterY, 140, 60); ctx.clip(); ctx.globalAlpha = 0.55; Water.drawBody(ctx); ctx.restore(); }
  }
  drawNestFront(S);
  M('bird');
  if (!STORY.on) drawGrass(ctx, GRASS.front, true); /* (on paper, the animals stand in front of the grass: it is drawn with the turf, below) */
  M('grassf');
  if (!SK.fol) drawFoliageSprites(ctx, 'front');
  M('fol');
  Hand.draw(S); /* (what it holds is drawn with it, in its pinch) */
  M('hand');
  Bees.draw(ctx); /* (the bees in flight: 15j) */
  if (!SK.parts) { Parts.draw(ctx, false); Ambient.draw(ctx); }
  if (!SK.parts) seasonFxDraw(ctx); /* the season's leaves and petals (07d_season_fx.js) */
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
  Snow.draw(ctx); /* winter's snow, likewise (07d_season_fx.js) */
  Thoughts.draw(ctx); /* thought bubbles over the animals (src/15k_thoughts.js): after the light, so they stay bright at night */
  M('grade');
  worldXform(ctx, 1); ctx.globalCompositeOperation = 'lighter'; Ambient.drawGlow(ctx); owlEyeShine(ctx); /* (15i_owl.js) */ if (W.night > 0.2) Parts.draw(ctx, true); ctx.globalCompositeOperation = 'source-over';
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
  famUpdate(dt); Visits.update(dt); eastUpdate(dt); Bees.update(dt); /* (15j) */
  fishUpdate(dt); /* (15l_fish.js) */
  chaosUpdate(dt); /* chaos mode (15q) */
  worldMindUpdate(dt); /* signals, relationships, local knowledge (15m_world_mind.js) */
  owlUpdate(dt); /* the owl, by night (15i_owl.js) */
  Thoughts.update(dt); /* thought bubbles (src/15k_thoughts.js) */
  Journal.update(dt); /* the nature journal (15o_journal.js) */
  // the squirrel deals with whichever bird is nearest it (it sticks with one unless another comes much closer)
  { let best = null, bd = 1e9; for (const f of FLOCK) { if (!f.m) continue; const d = dist(f.b.cx, f.b.cy, SQ.x, SQ.y) * (f === sqFocus ? 0.7 : 1); if (d < bd) { bd = d; best = f; } }
    if (best !== sqFocus) { sqFocus = best; if (sqMind.bird) sqMind.bird.prevD = 999; }
    if (best) { const pb = bird, pm = mind; bird = best.b; mind = best.m; try { sqMind.update(dt); SQ.update(dt); } finally { bird = pb; mind = pm; } } }
  physics(dt); bushUpdate(dt); Tin.update(dt); Jar.tipping = Math.max(0, Jar.tipping - dt);
  Water.update(dt); Parts.update(dt); Parts.ambient(dt); Ambient.update(dt); Spawner.update(dt);
  seasonFxUpdate(dt); /* the season's leaves and petals (07d_season_fx.js) */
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
  try { inputUpdate(); updateCam(dt); Indicator.update(dt); Hint.update(dt); if (View.frame % 15 === 0) Hint.watch(); chaosUi(); /* (the chaos button, and the shake: 15q) */ } catch (err) { console.error(err); }
  const w1 = performance.now();
  try { render(); updateEdges(dt); } catch (err) { console.error(err); View.frame++; }
  /* the governor judges the device by its ordinary frames: not one that cut a tile or a crown sprite (one-off work that
     is soon done), nor the first seconds after starting or resizing, when every tile is cut at once */
  if (tileBudget >= 1 && !(CROWN.renders > 0) && performance.now() > (Q.grace || 0)) Q.work = lerp(Q.work || 0, performance.now() - w0, 0.05);
  if (PERF.on) perfHud(dt, w1 - w0, performance.now() - w1);
  if (DEBUG) try { debugPanel(); } catch (err) { }
}
// ?perf: a small readout of how the frames are going, to find slowdowns on a real phone: frames per second, the worst
// frame of the last two seconds, time in the simulation and in drawing, the resolution in use, how much is on stage,
// and the last few hitches (a frame over 50 ms) with where the camera was and what was happening
const PERF = { on: SEARCH.has('perf'), el: null, n: 0, acc: 0, worst: 0, stepA: 0, drawA: 0, t: 0, hitches: [], shownT: 0 };
function perfHud(dt, stepMs, drawMs) {
  const P = PERF; if (!P.el) { P.el = document.createElement('div'); P.el.style.cssText = 'position:fixed;left:max(10px,env(safe-area-inset-left));top:max(10px,env(safe-area-inset-top));z-index:30;background:rgba(255,246,234,.92);color:#5f4366;font:11px/1.35 ui-monospace,Menlo,monospace;padding:6px 8px;border-radius:8px;box-shadow:0 0 0 1.5px #eeaeb2;pointer-events:none;white-space:pre'; document.body.appendChild(P.el); }
  P.n++; P.acc += dt; P.worst = Math.max(P.worst, dt * 1000); P.stepA += stepMs; P.drawA += drawMs;
  if (dt > 0.05 && started) { P.hitches.push(`${Math.round(dt * 1000)}ms x${Math.round(View.cx)} z${View.z.toFixed(2)} ${mind && mind.task ? mind.task.name : ''}`); if (P.hitches.length > 4) P.hitches.shift(); }
  if (P.acc >= 0.5) { const fps = P.n / P.acc, onStage = FLOCK.length + VISITORS.length + (SQ && SQ.visible ? 1 : 0) + (typeof OWL !== 'undefined' && OWL && OWL.here ? 1 : 0);
    P.el.textContent = `${fps.toFixed(0)} fps  worst ${P.worst.toFixed(0)}ms\nsim ${(P.stepA / P.n).toFixed(1)}ms  draw ${(P.drawA / P.n).toFixed(1)}ms\nres ${View.dpr.toFixed(2)} (cap ${Q.dprCap})  zoom ${View.z.toFixed(2)}\nanimals ${onStage}  objects ${OBJS.length}` + (P.hitches.length ? '\nhitches:\n' + P.hitches.join('\n') : '');
    P.n = 0; P.acc = 0; P.stepA = 0; P.drawA = 0; if (W.t - P.t > 2) { P.worst = 0; P.t = W.t; } }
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
// ---------- the start page: the book's closed cover ----------
// Cut to the screen once (and again if it changes size): a cloth board with the frame's own arch, so that it opens onto
// the frame exactly; a hinge and a debossed border pressed into the cloth; a picture pasted into an arched window (paper
// arcs of sky, a sun, a cloud, hills on cards); the title on a scalloped label, and the jay itself, drawn once by
// drawBird, standing on the label.
const COVER = { key: '', jay: null };
function archD(x0, y0, x1, y1, ah, r, rb) { // the frame's arch (as drawBookFrame cuts it): high in the middle, down at the shoulders
  const cx = (x0 + x1) / 2, ys = y0 + ah, top = x => ys - ah * Math.cos(clamp((x - cx) / (cx - x0), -1, 1) * PI / 2), f = n => n.toFixed(1), w = x1 - x0 - 2 * r;
  let d = `M${f(x0)} ${f(y1 - rb)}L${f(x0)} ${f(ys + r)}Q${f(x0)} ${f(ys)} ${f(x0 + r)} ${f(top(x0 + r))}`;
  for (let i = 1, n = Math.max(6, Math.round(w / 10)); i <= n; i++) { const x = x0 + r + w * i / n; d += `L${f(x)} ${f(top(x))}`; }
  return d + `Q${f(x1)} ${f(ys)} ${f(x1)} ${f(ys + r)}L${f(x1)} ${f(y1 - rb)}Q${f(x1)} ${f(y1)} ${f(x1 - rb)} ${f(y1)}L${f(x0 + rb)} ${f(y1)}Q${f(x0)} ${f(y1)} ${f(x0)} ${f(y1 - rb)}Z`;
}
function smoothD(pts, yEnd) { // a soft hill through the points, closed down to yEnd
  const f = n => n.toFixed(1); let d = `M${f(pts[0][0])} ${f(yEnd)}L${f(pts[0][0])} ${f(pts[0][1])}`;
  for (let i = 1; i < pts.length - 1; i++) { const [x, y] = pts[i], [nx, ny] = pts[i + 1]; d += `Q${f(x)} ${f(y)} ${f((x + nx) / 2)} ${f((y + ny) / 2)}`; }
  const [lx, ly] = pts[pts.length - 1]; return d + `L${f(lx)} ${f(ly)}L${f(lx)} ${f(yEnd)}Z`;
}
function buildCover(force) {
  const intro = document.getElementById('intro'), art = document.getElementById('coverArt'); if (!intro || !art || intro.style.display === 'none') return;
  const SW = window.innerWidth, SH = window.innerHeight, key = SW + 'x' + SH; if (!(SW > 0 && SH > 0) || (COVER.key === key && !force)) return; COVER.key = key;
  const u = Math.min(SW, SH), t = clamp(u * 0.016, 6, 12), ah = clamp(SH * 0.035, 10, 34), rt = clamp(u * 0.09, 24, 60); // (bookMetrics, for this size)
  const SHD = 'rgba(104,64,88,.22)', card = (d, col, sh = SHD, edge = true) => `<path d="${d}" fill="${sh}" transform="translate(2 4)"/>` + (edge ? `<path d="${d}" fill="#fff6ea" transform="translate(0 -2)"/>` : '') + `<path d="${d}" fill="${col}"/>`;
  const circ = (x, y, r) => `M${(x - r).toFixed(1)} ${y.toFixed(1)}a${r.toFixed(1)} ${r.toFixed(1)} 0 1 1 ${(2 * r).toFixed(1)} 0a${r.toFixed(1)} ${r.toFixed(1)} 0 1 1 ${(-2 * r).toFixed(1)} 0Z`;
  // the board, its hinge, the debossed border and the window, each an arch inside the last
  const x0 = t, x1 = SW - t, y0 = t, y1 = SH - t, r = rt + t * 0.4, hx = x0 + clamp(u * 0.05, 16, 34), e = clamp(u * 0.04, 13, 26), g = clamp(u * 0.032, 10, 20);
  const bx0 = hx + e * 0.75, bx1 = x1 - e, by0 = y0 + e, by1 = y1 - e, br = Math.max(10, r - e * 0.4);
  const wx0 = bx0 + g, wx1 = bx1 - g, wy0 = by0 + g, wy1 = by1 - g, wr = Math.max(8, br - g * 0.4), ww = wx1 - wx0, wh = wy1 - wy0, wcx = (wx0 + wx1) / 2;
  let s = `<svg xmlns="http://www.w3.org/2000/svg" width="${SW}" height="${SH}" viewBox="0 0 ${SW} ${SH}">`;
  s += `<defs><clipPath id="cvWin"><path d="${archD(wx0, wy0, wx1, wy1, ah, wr, wr)}"/></clipPath></defs>`;
  s += `<path d="${archD(x0, y0, x1, y1, ah, r, r)}" fill="${SHD}" transform="translate(3 5)"/><path d="${archD(x0, y0, x1, y1, ah, r, r)}" fill="#5fa39a"/>`;
  s += `<path d="M${hx - 1.5} ${y0 + ah + r * 0.5}V${y1 - r * 0.5}" stroke="#4a8a81" stroke-width="3"/><path d="M${hx + 1.5} ${y0 + ah + r * 0.5 + 2}V${y1 - r * 0.5 + 2}" stroke="#82bdb3" stroke-width="2"/>`;
  const bd = archD(bx0, by0, bx1, by1, ah, br, br);
  s += `<path d="${bd}" fill="none" stroke="#82bdb3" stroke-width="2.5" transform="translate(1.5 2)"/><path d="${bd}" fill="none" stroke="#4a8a81" stroke-width="3"/>`;
  // the picture, on a cream mat
  const wd = archD(wx0, wy0, wx1, wy1, ah, wr, wr), md = archD(wx0 - 5, wy0 - 5, wx1 + 5, wy1 + 5, ah, wr + 3, wr + 3);
  s += `<path d="${md}" fill="${SHD}" transform="translate(2 4)"/><path d="${md}" fill="#fff6ea"/><g clip-path="url(#cvWin)"><path d="${wd}" fill="#b9d3f1"/>`;
  const hz = clamp(wh * (SW > SH ? 0.32 : 0.4), 90, 300), hb = wy1 - hz, R1 = Math.max(wh * 0.8, ww * 0.56); // the hills' zone, and the sky's arcs over it
  for (const [k, col] of [[1, '#d3d1f0'], [0.86, '#e6d3ec'], [0.72, '#f3d1df'], [0.58, '#fbe3d8']]) s += `<path d="${circ(wcx, hb + hz * 0.5, R1 * k)}" fill="rgba(104,64,88,.12)" transform="translate(0 3)"/><path d="${circ(wcx, hb + hz * 0.5, R1 * k)}" fill="${col}"/>`;
  const sr = clamp(u * 0.075, 24, 56), sx = wx0 + ww * (SW > SH ? 0.82 : 0.22), sy = wy0 + ah + Math.max(sr * 1.3, wh * 0.11);
  s += card(circ(sx, sy, sr), '#fde1a4', SHD, false) + `<path d="${circ(sx, sy, sr * 0.7)}" fill="#fff3d4"/>`;
  const cloud = (x, y, k) => card(circ(x, y, 15 * k) + circ(x + 18 * k, y - 9 * k, 17 * k) + circ(x + 38 * k, y - 2 * k, 13 * k) + `M${(x - 15 * k).toFixed(1)} ${y.toFixed(1)}h${(66 * k).toFixed(1)}v${(10 * k).toFixed(1)}h${(-66 * k).toFixed(1)}Z`, '#fffaf2', SHD, false);
  const ck = clamp(u * 0.0026, 0.8, 1.9); s += cloud(wx0 + ww * (SW > SH ? 0.1 : 0.56), wy0 + ah + wh * (SW > SH ? 0.17 : 0.1), ck) + cloud(wx0 + ww * (SW > SH ? 0.62 : 0.08), hb - hz * (SW > SH ? 0.4 : 0.55), ck * 0.8) + (SH > SW * 1.3 ? cloud(wx0 + ww * 0.68, hb - hz * 0.25, ck * 0.62) : '');
  const X = f => wx0 + ww * f, Y = f => wy1 - hz * f; // hills: across the window, and up from its foot
  s += card(smoothD([[X(-0.05), Y(0.62)], [X(0.12), Y(0.98)], [X(0.32), Y(1.12)], [X(0.5), Y(0.86)], [X(0.7), Y(1.02)], [X(0.88), Y(1.18)], [X(1.05), Y(0.9)]], wy1 + 9), '#d6bde4');
  s += card(smoothD([[X(-0.05), Y(0.62)], [X(0.2), Y(0.66)], [X(0.45), Y(0.82)], [X(0.68), Y(0.74)], [X(0.9), Y(0.6)], [X(1.05), Y(0.66)]], wy1 + 9), '#bde59c');
  const tr = clamp(u * 0.022, 8, 18); // three lollipop trees on the far meadow
  for (const [f, k] of [[0.62, 1], [0.7, 0.75], [0.16, 0.85]]) { const x = X(f), y = Y(f > 0.5 ? 0.76 : 0.665) + 2, h = tr * 2.1 * k;
    s += `<path d="M${(x - tr * 0.16).toFixed(1)} ${y.toFixed(1)}h${(tr * 0.32).toFixed(1)}v${(-h).toFixed(1)}h${(-tr * 0.32).toFixed(1)}Z" fill="#c98f7e"/>` + card(circ(x, y - h, tr * k), f === 0.7 ? '#f2b6c0' : '#6fb48c', SHD, false); }
  s += card(smoothD([[X(-0.08), Y(0.5)], [X(0.12), Y(0.58)], [X(0.34), Y(0.5)], [X(0.6), Y(0.2)], [X(0.72), Y(-0.1)]], wy1 + 9), '#a6d985');
  s += card(smoothD([[X(0.38), Y(-0.1)], [X(0.6), Y(0.24)], [X(0.84), Y(0.4)], [X(1.08), Y(0.34)]], wy1 + 9), '#8fcc98');
  s += '</g></svg>';
  art.outerHTML = s.replace('<svg ', '<svg id="coverArt" aria-hidden="true" ');
  // the title on its scalloped label, and the jay standing on it
  const plate = intro.querySelector('.plate'), pw = plate.offsetWidth, ph = plate.offsetHeight, sc = Math.max(5, ph / 9);
  const nx = Math.max(3, Math.round(pw / (sc * 2))), ny = Math.max(2, Math.round(ph / (sc * 2))), ax = pw / nx / 2, ay = ph / ny / 2;
  let pd = 'M0 0'; for (let i = 0; i < nx; i++) pd += `a${ax.toFixed(2)} ${ax.toFixed(2)} 0 0 1 ${(2 * ax).toFixed(2)} 0`; for (let i = 0; i < ny; i++) pd += `a${ay.toFixed(2)} ${ay.toFixed(2)} 0 0 1 0 ${(2 * ay).toFixed(2)}`;
  for (let i = 0; i < nx; i++) pd += `a${ax.toFixed(2)} ${ax.toFixed(2)} 0 0 1 ${(-2 * ax).toFixed(2)} 0`; for (let i = 0; i < ny; i++) pd += `a${ay.toFixed(2)} ${ay.toFixed(2)} 0 0 1 0 ${(-2 * ay).toFixed(2)}`;
  plate.querySelector('svg').outerHTML = `<svg aria-hidden="true" viewBox="0 0 ${pw} ${ph}" width="${pw}" height="${ph}"><path d="${pd}Z" fill="rgba(84,40,62,.24)" transform="translate(3 5)"/><path d="${pd}Z" fill="#fff6ea" stroke="#eeaeb2" stroke-width="4" paint-order="stroke"/></svg>`;
  try { drawCoverJay(document.getElementById('coverJay'), ph); } catch (err) { console.error(err); }
  // place the label in the sky and Start just above the hills
  const stack = intro.querySelector('.stack'), btn = document.getElementById('start'), bh = btn.offsetHeight, py = Math.max(wy0 + ah + (hb - wy0 - ah) * (SW > SH ? 0.42 : 0.44), wy0 + ah * 0.5 + ph * 1.65), by = Math.max(hb - bh * 0.1, py + ph / 2 + bh / 2 + 28); /* (room above the label for the jay) */
  const gap = Math.max(28, by - py - ph / 2 - bh / 2); stack.style.setProperty('--gap', gap + 'px'); stack.style.setProperty('--lift', '0px'); stack.style.setProperty('--shift', (wcx - SW / 2).toFixed(1) + 'px'); /* centred on the picture, not the screen (the spine puts the picture right of centre) */
  const pr = plate.getBoundingClientRect(); stack.style.setProperty('--lift', (py - (pr.top + pr.height / 2)) + 'px');
}
function drawCoverJay(cv, ph) {
  if (!cv) return;
  if (!COVER.jay) { const b = new Bird(MEM.voice); b.F = -1; b.noRescue = true; b.place(1000, GROUND); b.gaze = { x: b.x - 260, y: b.y - 90 };
    withBird(b, () => { for (let i = 0; i < 150; i++) b.update(1 / 60); });
    const S = 3, T = makeCanvas(240 * S, 150 * S), tg = T.getContext('2d'); tg.setTransform(S, 0, 0, S, (120 - b.x) * S, (120 - b.y) * S); withBird(b, () => drawBird(storyCtx(tg, PUP_O), b.pose)); // find where it is drawn
    const D = tg.getImageData(0, 0, T.width, T.height).data; let x0 = 1e9, y0 = 1e9, x1 = -1, y1 = -1;
    for (let y = 0; y < T.height; y += 2) for (let x = 0; x < T.width; x += 2) if (D[(y * T.width + x) * 4 + 3] > 40) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    if (x1 < 0) { x0 = 0; y0 = 0; x1 = T.width; y1 = T.height; }
    COVER.jay = { b, box: [x0 / S - 120 + b.x - 2, y0 / S - 120 + b.y - 2, x1 / S - 120 + b.x + 2, y1 / S - 120 + b.y + 1] }; }
  const { b, box } = COVER.jay, dpr = Math.min(3, window.devicePixelRatio || 1), k = ph * 1.12 / (box[3] - box[1]), cw = Math.ceil((box[2] - box[0]) * k), ch = Math.ceil((box[3] - box[1]) * k);
  cv.style.width = cw + 'px'; cv.style.height = ch + 'px'; cv.width = Math.round(cw * dpr); cv.height = Math.round(ch * dpr);
  const g = cv.getContext('2d'); g.setTransform(dpr * k, 0, 0, dpr * k, -box[0] * k * dpr, -box[1] * k * dpr); withBird(b, () => drawBird(storyCtx(g, PUP_O), b.pose)); /* in the same paper colours as in the book */
}
// the sound label: a ribbon bookmark out from under the frame's left band, low on the left, just above the window's rounded corner
function placeSnd() {
  const el = document.getElementById('snd'); if (!el || !View.sw) return; const v = View, { u, t, ah } = bookMetrics(), i = t * 3, r = clamp(u * 0.09, 24, 60) + i * 0.4; readSafe();
  const foot = v.sh - Math.max(i, SAFE.b) - r - 6, hi = i + ah + r + 12; // (the foot of the straight side, and below the arch's shoulder)
  el.style.top = Math.round(Math.max(hi, foot - 46)) + 'px'; el.style.left = Math.round(Math.max(i, SAFE.l)) + 'px';
  if (!placeSnd.txt) { placeSnd.txt = 1; const w = TAP === 'click' ? 'click for sound' : 'tap for sound'; document.getElementById('sndTxt').textContent = w; el.setAttribute('aria-label', w); }
}
// ---------- boot ----------
function boot() {
  MEM = loadMem(); MEM.sessions++;
  SEASON.init(); /* the season from the player's date and hemisphere (04b) */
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
  /* the meadow keeps the player's own time of day (?noon, ?dusk, ?night or ?fasttime, for testing, run the old quick day instead) */
  W.realTime = !['night', 'dusk', 'noon', 'fasttime'].some(k => SEARCH.has(k));
  W.dayT = SEARCH.has('night') ? 0.9 : SEARCH.has('dusk') ? 0.75 : SEARCH.has('noon') ? 0.5 : W.realTime ? localDayT() : 0.315;
  const fresh = MEM.sessions <= 1;
  if (fresh) { bird.place(1000, TREE.perches[1]); bird.cx = -120; bird.cy = 520; bird.mode = 'fly'; bird.surf = null; bird.F = 1; bird.action = new Fly(bird, 965, TREE.perches[1], { air: true, speed: 260 }); }
  else { const s = MEM.bird && (MEM.bird.s === 'ground' ? GROUND : SURFMAP[MEM.bird.s]); if (s && Number.isFinite(MEM.bird.x) && standable(MEM.bird.x, s)) bird.place(MEM.bird.x, s); else bird.place(900, TREE.perches[1]); }
  famLoad(MEM.family, fresh);
  Journal.load(MEM); /* the nature journal (15o) */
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
  try { buildCover(); if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => buildCover(true)); } catch (err) { console.error(err); } finally { const cv = document.getElementById('cover'); if (cv) cv.classList.add('ready'); } /* shown once cut (or as it is, if cutting failed) */
  window.addEventListener('resize', () => requestAnimationFrame(() => { try { buildCover(); } catch (err) { } placeSnd(); }));
  const go = (e) => {
    if (started) return; e && e.preventDefault(); started = true; unlock(); Input.lastT = W.t; checkSnd();
    if (SHOW_INTRO) { // the cover swings open, like a page turning; once it has gone the tabs may come out
      const gone = () => { if (introGone) return; intro.style.display = 'none'; introGone = true; };
      intro.classList.add('open'); intro.addEventListener('transitionend', e => { if (e.target.id === 'cover' || e.target === intro) gone(); }); setTimeout(gone, 1600);
    } else introGone = true;
    if (!fresh) { mind.greeted = false; }
  };
  // Sound: browsers only let audio start inside certain gestures (a finger lifting, a click or a key; on phones a touch
  // going *down* does not count). Try on each of those until the audio is running; meanwhile a small label invites a tap.
  const sndEl = document.getElementById('snd'), evs = ['pointerup', 'touchend', 'click', 'keydown']; placeSnd();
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
  canvas.addEventListener('lostpointercapture', e => { if (Input.ptrs.has(e.pointerId)) onCancel(e); }); /* (the browser let go of a finger without an up) */
  for (const ev of ['blur', 'pagehide']) window.addEventListener(ev, () => inputReset());
  document.addEventListener('visibilitychange', () => { if (document.hidden) inputReset(); }); /* gone from view mid-touch: no finger is still down when it comes back */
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
  document.addEventListener('visibilitychange', () => { if (document.hidden) { hiddenAt = performance.now(); saveMem(); if (Snd.ctx) Snd.ctx.suspend().catch(() => { }); } else { Q.grace = performance.now() + 3000; back(); } });
  window.addEventListener('pageshow', e => { if (e.persisted) { hiddenAt = 0; back(); } });
  window.addEventListener('pagehide', saveMem);
  window.__az = { CHAOS, chaosStart, chaosStop, SEASON, Parts, PUP, Q, BGC, SIG, REL, KNOW, FISH, fishLeap, Thoughts, Input, Hint, Indicator, drawSquirrel, GRASS, Water, CLOUDS, layerZoom, STORY, EAST, OAK, SCN, sqRoute, SQB, groundAt, FLOWERS, VISITORS, Visits, Visitor, VSPEC, FLOCK, FAM, NEST, fledge, nestSitter, makeLeaver, makeJuvenile, withBird, W, View, bird, mind, Hand, OBJS, MEM, Snd, Jar, Tin, spawn, step, render, setScale: s => timeScale = s, tapWorld, glideTo, SURFMAP, TREE, GROUND, Fly, saveMem, drawBird, Hop, Walk, MAIN, BG, Ambient, PROPS, G, CROWN, LIMBS, jostleCrown, BEHAVIORS, Cam, get SQ() { return SQ; }, get sqMind() { return sqMind; }, Bees, OWL, owlUpdate, SQNAV, SQB, SqRun, SqClimb, SqLeap, SqDen, SG };
}
try { boot(); } catch (err) { console.error(err); if (loadedSave) recoverFromBadState(); }
