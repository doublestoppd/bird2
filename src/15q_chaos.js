// ---------- chaos mode: a button in the corner that turns the meadow upside down for a minute ----------
// Storm and calm in turns, a gale, the sun and moon whirling round, the jays tearing from perch to perch, the squirrel
// doing zoomies, the bees out in a swarm, the owl turning up in broad daylight, a crowd of visitors, fish leaping, things
// raining from the sky and the whole page shaking. Everything is done through the animals' own actions (flights, runs,
// leaps) with their minds paused, so nobody ends up somewhere impossible; when it stops (tap again, or after a minute)
// the minds take over again, the weather and the clock go back, what fell from the sky is cleared up, and the save,
// the trust and the journal are kept out of it (one line in the journal says it happened).
const CHAOS = { on: false, t: 0, max: 60, el: null, objs: [], tm: {}, saved: null, rainFlip: 0, kick: 0 };
const CHAOS_THINGS = ['walnut', 'walnut', 'berry', 'berry', 'pebble', 'feather', 'leaf', 'leaf', 'stick', 'marble', 'coin', 'bell', 'button'];
const chaosDue = (k, lo, hi) => { const T = CHAOS.tm; if (T[k] === undefined || CHAOS.t >= T[k]) { T[k] = CHAOS.t + rnd(lo, hi); return true; } return false; };
function chaosStart() {
  if (CHAOS.on || !MEM) return; CHAOS.on = true; CHAOS.t = 0; CHAOS.tm = {}; CHAOS.kick = 1; CHAOS.rainFlip = 0;
  CHAOS.saved = { realTime: W.realTime, dayT: W.dayT, trust: MEM.trust, journal: J.ready };
  W.realTime = false; J.ready = false; /* (the journal is kept out of it) */
  for (const f of FLOCK) if (f.m) { f.m.frozen = true; try { f.m.abortTask(); } catch (e) { } }
  if (sqMind) { sqMind.frozen = true; try { sqMind.abortTask(); } catch (e) { } SQ.action = null; }
  for (const f of FLOCK) if (f.b.voice && f.role !== 'leaver') f.b.voice.say('rattle', f.b.hx, f.b.hy, { val: -0.6, aro: 1 });
  if (CHAOS.el) { CHAOS.el.classList.add('live'); CHAOS.el.setAttribute('aria-pressed', 'true'); }
}
function chaosStop() {
  if (!CHAOS.on) return; CHAOS.on = false; const s = CHAOS.saved || {};
  W.realTime = !!s.realTime; if (W.realTime) W.dayT = localDayT(); else if (Number.isFinite(s.dayT)) W.dayT = s.dayT;
  if (Number.isFinite(s.trust)) MEM.trust = s.trust;
  W.rainTarget = 0; W.rainTimer = rnd(90, 200);
  for (const f of FLOCK) if (f.m) f.m.frozen = false;
  if (sqMind) sqMind.frozen = false;
  for (const o of CHAOS.objs) if (!o.removed && !o.held && !o.cached && !o.inJar) removeObj(o); CHAOS.objs = []; /* (the sky's litter is cleared up: what an animal took or hid is theirs) */
  const cv = SCREEN && SCREEN.canvas; if (cv) cv.style.transform = '';
  J.ready = s.journal !== false; try { jWrite({ k: 'chaos', pri: 3, icon: 'alarm', text: 'For a minute everything in the meadow went wild. Then it all calmed down again.' }); } catch (e) { }
  if (CHAOS.el) { CHAOS.el.classList.remove('live'); CHAOS.el.setAttribute('aria-pressed', 'false'); }
}
// a random place to land: a perch, a rock, the ground (never the hand, never something moving)
function chaosSpot() {
  for (let k = 0; k < 12; k++) {
    const s = chance(0.25) ? GROUND : pick(SURF); if (!s || s.dynamic || s.kind === 'hand' || s.x1 - s.x0 < 14) continue;
    const near = chance(0.75), x0 = near ? Math.max(s.x0 + 6, View.cx - View.sw / View.z * 0.7) : s.x0 + 6, x1 = near ? Math.min(s.x1 - 6, View.cx + View.sw / View.z * 0.7) : s.x1 - 6; if (x1 <= x0) continue;
    const x = rnd(x0, x1); if (standable(x, s) && !isWater(x)) return [x, s];
  }
  return null;
}
function chaosUpdate(dt) {
  if (!CHAOS.on) return;
  CHAOS.t += dt; if (CHAOS.t > CHAOS.max) { chaosStop(); return; }
  const t = CHAOS.t;
  // the weather: a gale, and storm and calm in turns
  W.wind = 1.3 + Math.sin(t * 1.3) * 0.45; W.gust = 1 + 0.6 * Math.sin(t * 2.3 + 1);
  if (t >= CHAOS.rainFlip) { W.rainTarget = W.rainTarget > 0.5 ? 0 : 1; CHAOS.rainFlip = t + rnd(5, 9); } W.rainTimer = 999;
  // the sun and moon whirl round: a whole day in about fifteen seconds
  W.dayT = (W.dayT + dt / 15) % 1; if (typeof SHOOT !== 'undefined' && W.night > 0.5) SHOOT.next = Math.min(SHOOT.next, rnd(0.2, 1.2));
  // the jays: perch to perch to the ground and back, flat out, calling
  for (const f of FLOCK) { const b = f.b; if (f.role === 'leaver' || !f.m) continue;
    if (b.action instanceof Fly || !chaosDue('jay' + (b.uid || (b.uid = ++Indicator.uid)), 0.3, 1.6)) continue;
    const sp = chaosSpot(); if (!sp) continue; b.sleeping = 0; b.action = new Fly(b, sp[0], sp[1], { speed: rnd(430, 600) });
    if (b.voice && chance(0.5)) b.voice.say(pick(['rattle', 'contact', 'query']), b.hx, b.hy, { val: -0.4, aro: 1 }); }
  // the squirrel: zoomies
  if (SQ && sqMind && !SQ.action) { const q = SQ, L = q.loc; q.sleeping = 0;
    if (L.k === 'd') q.action = new SqDen(false);
    else if (L.k === 't') q.action = chance(0.45) ? new SqClimb(rnd(SQNAV.top, SQNAV.base - 4), { fast: true }) : new SqLeap(q, { k: 's', s: GROUND, x: clamp(q.x + rnd(-150, 150), GROUND.x0 + 20, GROUND.x1 - 20) });
    else if (L.k === 's' && L.s === GROUND) { const tx = SQNAV.trunkX(SQNAV.base - 60);
      if (Math.abs(q.x - tx) < 140 && chance(0.3)) q.action = new SqLeap(q, { k: 't', y: rnd(SQNAV.base - 160, SQNAV.base - 40) });
      else { let x = q.x; for (let k = 0; k < 8; k++) { const c = clamp(q.x + rnd(-520, 520), GROUND.x0 + 20, GROUND.x1 - 20); if (sqStandable(c, GROUND) && !isWater(c)) { x = c; break; } } q.action = new SqRun(GROUND, x, { speed: rnd(320, 420), even: true }); } }
    else if (L.k === 's') q.action = new SqLeap(q, { k: 's', s: GROUND, x: clamp(q.x + rnd(-60, 60), GROUND.x0 + 20, GROUND.x1 - 20) }); }
  // the bees boil out of the hive
  if (chaosDue('bees', 2.5, 4)) try { Bees.poke(HIVE.ax + rnd(-12, 12), HIVE.ay, false); } catch (e) { }
  // the owl, whatever the hour
  if (!OWL.here && chaosDue('owl', 6, 14)) try { owlArrive(); } catch (e) { }
  // a crowd of visitors
  if (VISITORS.length < 14 && chaosDue('vis', 3, 6)) try { Visits.arrive(pick(['goldcap', 'emberwren', 'sootwing'])); } catch (e) { }
  // fish leaping (not through ice)
  if (chaosDue('fish', 0.5, 1.2)) try { fishLeap(rnd(W.wx0 + 40, W.wx1 - 90), rnd(0.8, 1.3)); } catch (e) { }
  // things raining from the sky, and leaves on the wind
  CHAOS.objs = CHAOS.objs.filter(o => !o.removed);
  if (CHAOS.objs.length < 45 && chaosDue('drop', 0.12, 0.35)) { const hw = View.sw / 2 / View.z, top = View.cy - View.sh / 2 / View.z - 30;
    const o = spawn(pick(CHAOS_THINGS), clamp(View.cx + rnd(-hw, hw), 40, W.w - 40), top, { vx: rnd(-140, 140), vy: rnd(0, 120) }); CHAOS.objs.push(o); }
  if (typeof sfxLeaf === 'function' && chaosDue('leaf', 0.15, 0.4)) { const hw = View.sw / 2 / View.z; sfxLeaf(View.cx + rnd(-hw, hw), View.cy - View.sh / 2 / View.z + rnd(0, 80)); }
  // everyone has something on their mind
  if (chaosDue('think', 0.8, 1.8)) try { const A = thAnimals(); if (A.length) Thoughts.show(pick(A).key, pick(['alarm', 'alarm', 'heart', 'walnut', 'squirrel', 'jay', 'shiny', 'moon', 'sun', 'snow', 'bug'])); } catch (e) { }
}
// the page shakes (by the canvas's own CSS transform: free, and it touches nothing in the world)
function chaosShake() {
  const cv = SCREEN && SCREEN.canvas; if (!cv) return;
  if (!CHAOS.on || matchMedia('(prefers-reduced-motion:reduce)').matches) { if (cv.style.transform) cv.style.transform = ''; return; }
  const t = CHAOS.t; CHAOS.kick = Math.max(0, CHAOS.kick - 0.02); if (chance(0.012)) CHAOS.kick = 1;
  const a = 2.2 + 5 * CHAOS.kick, x = (Math.sin(t * 37) + Math.sin(t * 23.3)) * a * 0.5, y = (Math.sin(t * 31.7 + 1) + Math.sin(t * 19.1)) * a * 0.45, r = Math.sin(t * 13.3) * (0.25 + 0.8 * CHAOS.kick);
  cv.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) rotate(${r.toFixed(2)}deg)`;
}
// the button: a ribbon out from under the frame's right band, near the top, with a paper lightning bolt on it
function chaosPlaceBtn() {
  const el = CHAOS.el; if (!el || !View.sw) return; const { u, t, ah } = bookMetrics(), i = t * 3, r = clamp(u * 0.09, 24, 60) + i * 0.4;
  el.style.top = Math.round(i + ah + r + 12) + 'px'; el.style.right = Math.round(Math.max(i, SAFE.r)) + 'px';
}
function chaosUi() {
  const el = CHAOS.el || (CHAOS.el = document.getElementById('chaos')); if (!el) return;
  if (!el.wired) { el.wired = 1; const go = e => { e.preventDefault(); e.stopPropagation(); if (CHAOS.on) chaosStop(); else chaosStart(); };
    el.addEventListener('click', go); el.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') go(e); });
    for (const ev of ['pointerdown', 'pointerup', 'touchstart']) el.addEventListener(ev, e => e.stopPropagation()); /* (a tap on the button is not a tap on the meadow) */
    window.addEventListener('resize', () => requestAnimationFrame(chaosPlaceBtn)); }
  let show = false; try { show = started && introGone && !J.open; } catch (e) { }
  if (show && !el.placed) { el.placed = 1; chaosPlaceBtn(); } el.classList.toggle('on', show);
  chaosShake();
}
