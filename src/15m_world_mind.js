// ---------- the shared life of the meadow: signals, relationships, local knowledge ----------
// A small common layer the animals' minds use, so that what one does can change what the others do, without any
// scripted encounters. Three parts:
//  SIG: things animals put into the world that others may notice: alarm calls (with what they were about), food found,
//       a fight, a song, a hunt, a splash... Each signal has a place, a strength that fades over a few seconds, and who
//       gave it. Anyone can ask what has been heard near a point recently (SIG.near) and react as its own nature says.
//  REL: what each individual thinks of each other one (and of kinds: 'hand', 'owl', 'squirrel', 'goldcap', ...):
//       familiarity, liking (-1..1), fear (0..1), and a small log of what happened between them. Built up from what
//       actually happens; saved for the main animals.
//  KNOW: places that have proven good or bad for something (food, water, danger, a good perch), learnt first-hand or
//       by watching another succeed or come to grief there; fading over time unless refreshed.
const SIG = { list: [], t: 0,
  emit(kind, x, y, from, o = {}) { if (!(isFinite(x) && isFinite(y))) return; this.list.push({ kind, x, y, from, t: W.t, s: o.s == null ? 1 : o.s, about: o.about || null, life: o.life || 6, data: o.data || null }); if (this.list.length > 80) this.list.shift(); },
  near(x, y, r, kinds, since = 6) { const out = []; for (const g of this.list) { if (W.t - g.t > Math.min(since, g.life)) continue; if (kinds && !kinds.includes(g.kind)) continue; if (Math.abs(g.x - x) > r || Math.abs(g.y - y) > r) continue; out.push(g); } return out; },
  update() { this.list = this.list.filter(g => W.t - g.t < g.life); },
};
const relKey = a => typeof a === 'string' ? a : a && (a.relId || (a.relId = (a.kind || a.role || 'x') + ':' + (a.uid || a.id || (a.uid = ++REL.n))));
const REL = { m: {}, n: 0,
  get(a, b) { const k = relKey(a) + '>' + relKey(b); return this.m[k] || (this.m[k] = { fam: 0, like: 0, fear: 0, log: [] }); },
  add(a, b, d = {}, note) { const r = this.get(a, b); if (d.fam) r.fam = clamp(r.fam + d.fam); if (d.like) r.like = clamp(r.like + d.like, -1, 1); if (d.fear) r.fear = clamp(r.fear + d.fear);
    if (note) { r.log.push([Math.round(W.t), note]); if (r.log.length > 8) r.log.shift(); } return r; },
  decay(dt) { const k = Math.exp(-dt / 900); for (const r of Object.values(this.m)) { r.fear *= k; r.like *= Math.pow(k, 0.3); } },
};
const KNOW = { m: {},
  // owner: who knows it; what: 'food', 'water', 'danger', 'perch', ...; v: how good (+) or bad (-) it turned out
  note(owner, what, x, y, v, how = 'self') { const k = relKey(owner), L = this.m[k] || (this.m[k] = []); let e = L.find(e => e.what === what && Math.abs(e.x - x) < 60 && Math.abs(e.y - y) < 60);
    if (!e) { e = { what, x, y, v: 0, t: W.t, how }; L.push(e); if (L.length > 40) L.shift(); } e.v = clamp(e.v * 0.6 + v * 0.6, -1, 1); e.t = W.t; e.how = how; return e; },
  best(owner, what, nearX, maxD = 1e9) { const L = this.m[relKey(owner)] || []; let b = null, bs = 0; for (const e of L) { if (e.what !== what || Math.abs(e.x - nearX) > maxD) continue; const s = e.v * Math.exp(-(W.t - e.t) / 1200) / (1 + Math.abs(e.x - nearX) / 900); if (s > bs) { bs = s; b = e; } } return b; },
  // a watcher sees another do well or badly at a place: it learns too, a little less surely
  watch(watcher, actor, what, x, y, v) { if (watcher === actor) return; this.note(watcher, what, x, y, v * 0.6, 'seen'); },
};
function worldMindUpdate(dt) { SIG.acc = (SIG.acc || 0) + dt; if (SIG.acc < 0.25) return; SIG.update(); REL.decay(SIG.acc); SIG.acc = 0; } /* (four times a second is plenty: the fading is the same, and the lists are not remade every frame) */
// one-line stories of notable emergent events, when the URL has ?chronicle (var on purpose: several files may add this line)
var chronicle = typeof chronicle === 'function' ? chronicle : t => { if (SEARCH.has('chronicle')) console.log('t=' + Math.round(W.t) + 's ' + t); };
