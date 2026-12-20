// ---------- ambient life: motes, dragonflies, butterflies, gnats, seeds, skaters, fireflies, bats, distant flocks ----------
const Ambient = {
  motes: [], drag: [], butt: [], gnats: [], seeds: [], skaters: [], ffs: [], bats: [], flocks: [],
  t: 0, flockT: 20, nb: 7, nd: 3, sk: null,
  init() {
    const D = (hue) => ({ x: rnd(W.wx0, W.wx1), y: W.waterY - rnd(20, 90), tx: 0, ty: 0, vx: 0, vy: 0, st: 'hover', t: rnd(1, 3), hue, ph: rnd(TAU), a: 0, perch: null });
    this.drag.push(D('#2f7fd0'), D('#35a7a0'), D('#c0442f'));
    for (const r of REEDS) if (r.b === undefined) r.b = 0; /* a reed's bend was only set once it had been drawn, so a dragonfly darting to one never yet on screen went NaN and vanished for good */
    const bc = [['#e8902a', '#2a1a10'], ['#f2efe4', '#8a8a80'], ['#e9d44a', '#3a3010'], ['#7ea6e8', '#1e2f5a']];
    for (let i = 0; i < 7; i++) { const f = pick(FLOWERS), x = f ? f.x : meadowX(); this.butt.push({ x, y: groundAt(x) - rnd(30, 90), vx: 0, vy: 0, tx: x, ty: 0, c: bc[i % bc.length], ph: rnd(TAU), st: 'fly', t: rnd(2, 5), flower: null, s: rnd(0.85, 1.15) }); }
    for (const x of [1180, 1480, 2700, 3260]) this.gnats.push({ x, y: groundAt(x) - rnd(40, 70), ph: rnd(TAU), pts: Array.from({ length: 14 }, () => [rnd(TAU), rnd(3, 12), rnd(2, 5), rnd(TAU)]) });
    for (let i = 0; i < 3; i++) this.skaters.push({ x: rnd(W.wx0 + 40, W.wx1 - 40), vx: 0, t: rnd(1, 3), a: rnd(TAU) });
    for (let i = 0; i < 72; i++) { const x = i % 3 ? rnd(200, 3600) : rnd(1500, 2560); this.ffs.push( /* (a third of them about the pond) */{ x, y: groundAt(x) - rnd(8, 120), vx: 0, vy: 0, ph: rnd(TAU), per: rnd(2, 4.5), on: 0 }); }
    for (let i = 0; i < 4; i++) this.bats.push({ x: rnd(400, 3000), y: rnd(380, 700), vx: rnd(-80, 80), vy: 0, ph: rnd(TAU) });
  },
  // the year: how much of each kind of life is about (no butterflies, dragonflies, skaters, bats or fireflies in winter;
  // fireflies are summer's; skeins of geese pass most in autumn and spring)
  season() { const w = SEASON.w, sp = w.spring, su = w.summer, au = w.autumn, wi = w.winter;
    return { bug: su + sp * 0.7 + au * 0.45, drag: su + sp * 0.6 + au * 0.35, seed: sp + su * 0.8 + au * 0.15, ff: su + (sp + au) * 0.1, bat: 1 - wi, mig: sp + au, wi }; },
  // light level helpers
  day() { return (1 - W.night) * (1 - W.rain * 0.8); },
  dusk() { const d = W.dayT; return clamp(smoothstep(0.72, 0.79, d) * smoothstep(0.9, 0.82, d) + smoothstep(0.17, 0.2, d) * smoothstep(0.26, 0.22, d)); },
  update(dt) {
    this.t += dt; const v = View, day = this.day(), S = this.sk = this.season();
    this.nb = Math.round(this.butt.length * clamp(S.bug)); this.nd = Math.round(this.drag.length * clamp(S.drag));
    // dust motes: slow, twinkling; concentrated in the sunbeams under the tree
    const want = Math.round(70 * day);
    while (this.motes.length < want) {
      const inBeam = chance(0.6) && v.cx - v.hw < 1150 && v.cx + v.hw > 300;
      let x, y; if (inBeam) { const g = pick(GAPS); const u = rnd(0.15, 0.95); y = lerp(g[1], groundAt(g[0]) - 10, u); x = g[0] + rnd(-g[2], g[2]) * (0.6 + u); } else { x = v.cx + rnd(-v.hw, v.hw); y = v.cy + rnd(-v.hh, v.hh * 0.7); }
      this.motes.push({ x, y, ph: rnd(TAU), r: rnd(0.4, 1.3), life: rnd(5, 12), t: 0, vx: rnd(-2, 2), vy: rnd(-2, 1) });
    }
    for (let i = this.motes.length - 1; i >= 0; i--) { const m = this.motes[i]; m.t += dt; m.x += (m.vx + Math.sin(this.t * 0.4 + m.ph) * 3 + W.wind * 5) * dt; m.y += (m.vy + Math.cos(this.t * 0.33 + m.ph * 2) * 2.4) * dt; if (m.t > m.life || this.motes.length > want + 5 || Math.abs(m.x - v.cx) > v.hw + 60) this.motes.splice(i, 1); }
    // dragonflies: hover, dart, stop dead, sometimes rest on a reed tip
    for (let i = 0; i < this.nd; i++) { const d = this.drag[i];
      d.t -= dt; d.ph += dt;
      if (day < 0.3) { // dusk or heavy rain: off to the nearest reed to roost (not up into the sky), and stay there
        if (d.st === 'perch') d.t = Math.max(d.t, 1);
        else if (d.st !== 'dart' || !d.perch) { d.perch = REEDS.reduce((a, r) => Math.abs(r.x - d.x) < Math.abs(a.x - d.x) ? r : a, REEDS[0]); d.st = 'dart'; } }
      if (d.st === 'hover') { d.vx = damp(d.vx, Math.sin(d.ph * 3) * 6, 6, dt); d.vy = damp(d.vy, Math.cos(d.ph * 2.3) * 5, 6, dt);
        if (d.t < 0) { if (chance(0.25)) { const r = pick(REEDS); const [, , tx, ty] = reedGeom(r); d.perch = r; d.tx = tx; d.ty = ty - 2; } else { d.perch = null; d.tx = clamp(d.x + rnd(-160, 160), W.wx0 - 60, W.wx1 + 60); d.ty = W.waterY - rnd(14, 100); } d.st = 'dart'; } }
      else if (d.st === 'dart') { if (d.perch) { const [, , tx, ty] = reedGeom(d.perch); d.tx = tx; d.ty = ty - 2; } const dx = d.tx - d.x, dy = d.ty - d.y, l = Math.hypot(dx, dy); d.vx = damp(d.vx, dx / (l || 1) * 240, 9, dt); d.vy = damp(d.vy, dy / (l || 1) * 240, 9, dt); if (l < 6) { d.st = d.perch ? 'perch' : 'hover'; d.t = d.perch ? rnd(2, 6) : rnd(0.8, 3); d.vx = 0; d.vy = 0; } }
      else if (d.st === 'perch') { const [, , tx, ty] = reedGeom(d.perch); d.x = tx; d.y = ty - 2; if (d.t < 0) { d.st = 'hover'; d.t = 0.2; } }
      if (d.st !== 'perch') { d.x += d.vx * dt; d.y += d.vy * dt; }
      if (Math.abs(d.vx) > 20) d.face = sign(d.vx);
      if (bird && dist(d.x, d.y, bird.cx, bird.cy) < 60 && d.st !== 'dart') { d.perch = null; d.tx = d.x + sign(d.x - bird.cx) * 150; d.ty = W.waterY - rnd(30, 110); d.st = 'dart'; }
    }
    // butterflies: bobbing, wandering flight; settle on flowers with slowly opening wings
    for (let i = 0; i < this.nb; i++) { const b = this.butt[i];
      b.t -= dt; b.ph += dt * (b.st === 'rest' ? 1.5 : 14);
      const roost = day < 0.35; // at dusk (or in rain) each settles on the nearest flower for the night, wings shut, instead of sinking into the ground
      if (roost && b.st === 'rest') { b.t = Math.max(b.t, 1); if (b.flower) { b.x = b.flower.x; b.y = groundAt(b.flower.x) - b.flower.h - 1.5; } continue; }
      if (roost && b.st === 'fly' && !b.flower && FLOWERS.length) { const f = FLOWERS.reduce((a, q) => Math.abs(q.x - b.x) < Math.abs(a.x - b.x) ? q : a, FLOWERS[0]); b.flower = f; b.tx = f.x; b.ty = groundAt(f.x) - f.h; b.t = 99; }
      if (b.st === 'fly') {
        if (b.t < 0) { if (chance(0.6) && FLOWERS.length) { const f = FLOWERS.reduce((a, q) => Math.abs(q.x - b.x) < Math.abs(a.x - b.x) && chance(0.7) ? q : a, pick(FLOWERS)); b.flower = f; b.tx = f.x; b.ty = groundAt(f.x) - f.h; } else { b.flower = null; b.tx = clamp(b.x + rnd(-140, 140), 300, W.w - 300); b.ty = groundAt(b.tx) - rnd(25, 110); } b.t = rnd(3, 7); }
        const dx = b.tx - b.x, dy = b.ty - b.y; b.vx = damp(b.vx, clamp(dx, -40, 40) + Math.sin(b.ph * 0.07) * 14, 2, dt); b.vy = damp(b.vy, clamp(dy, -30, 30) + Math.sin(b.ph * 0.31) * 30, 4, dt);
        b.x += b.vx * dt; b.y = Math.min(b.y + b.vy * dt, groundAt(b.x) - 4); /* (its bobbing never dips it into the turf) */
        if (bird && dist(b.x, b.y, bird.hx, bird.hy) < 45) { b.flower = null; b.vy -= 40; b.t = 0; }
        else if (b.flower && Math.hypot(dx, dy) < 4) { b.st = 'rest'; b.t = rnd(3, 8); }
      } else { const f = b.flower; if (!f) { b.st = 'fly'; b.t = 0; continue; } b.x = f.x; b.y = groundAt(f.x) - f.h - 1.5; if (b.t < 0 || (bird && dist(b.x, b.y, bird.cx, bird.cy) < 50)) { b.st = 'fly'; b.flower = null; b.t = 0; b.vy = -30; } }
    }
    // dandelion seeds riding the wind
    if (day > 0.4 && this.seeds.length < 7 && chance(dt * 0.4 * S.seed)) this.seeds.push({ x: v.cx - v.hw - 20, y: v.cy + rnd(-v.hh, v.hh * 0.6), ph: rnd(TAU), r: rnd(0.8, 1.2) });
    for (let i = this.seeds.length - 1; i >= 0; i--) { const s = this.seeds[i]; s.x += (12 + windAt(s.x) * 60) * dt; s.y += (Math.sin(this.t * 0.8 + s.ph) * 6 + 1.5) * dt; if (s.x > v.cx + v.hw + 30) this.seeds.splice(i, 1); }
    // pond skaters: short jerky glides, each leaving a faint ring
    if (S.wi < 0.5) for (const k of this.skaters) { k.t -= dt; k.vx *= Math.exp(-4 * dt); k.x += k.vx * dt; if (k.t < 0) { k.t = rnd(0.6, 2.5); k.vx = rnd(-60, 60); if (onScreen(k.x, W.waterY, 40)) Water.ripple(k.x, 0.12); } if (k.x < W.wx0 + 30 || k.x > W.wx1 - 30) k.vx = -k.vx; }
    // fireflies: slow drift low over the grass, each blinking in its own rhythm
    for (let i = 0, nf = this.ffCount(); i < nf; i++) { const f = this.ffs[i]; f.ph += dt; f.vx = damp(f.vx, Math.sin(f.ph * 0.4 + f.per) * 10, 1, dt); f.vy = damp(f.vy, Math.cos(f.ph * 0.33 + f.per * 2) * 6, 1, dt); f.x += f.vx * dt; f.y += f.vy * dt; const gy = Math.min(groundAt(f.x), W.waterY); f.y = clamp(f.y, gy - 95, gy - 6); /* over the pond, the floor is the water surface */ const u = (f.ph % f.per) / f.per; f.on = u < 0.3 ? Math.sin(u / 0.3 * PI) : 0; }
    // bats at dusk and night, high over the meadow
    for (const b of this.bats) { b.ph += dt; b.vx = damp(b.vx, Math.sin(b.ph * 0.9) * 140 + Math.sin(b.ph * 3.1) * 60 + clamp((View.cx - b.x) * 0.25, -90, 90), 3, dt); b.vy = damp(b.vy, Math.cos(b.ph * 1.7) * 70, 3, dt); b.x += b.vx * dt; b.y += b.vy * dt; b.y = clamp(b.y, Math.max(320, View.cy - View.hh + 30), 780); if (b.x < 200) b.vx = Math.abs(b.vx); if (b.x > 3600) b.vx = -Math.abs(b.vx); }
    // a distant flock now and then
    this.flockT -= dt;
    if (this.flockT < 0) { const mig = S.mig > 0.5; this.flockT = rnd(40, 110) / (1 + 1.3 * S.mig) * (1 + 0.8 * S.wi); /* (more often in the migrations, seldom in winter) */
      if (day > 0.5) { const dir = mig ? (SEASON.at('autumn') > SEASON.at('spring') ? -1 : 1) : chance(0.5) ? 1 : -1, n = mig && chance(0.6) ? rndi(9, 15) : rndi(4, 9); /* (a migrating skein is longer, and all go the same way: south-west in autumn, back in spring) */ this.flocks.push({ x: dir > 0 ? -0.15 : 1.15, y: rnd(0.12, 0.3), dir, n, ph: rnd(TAU), off: Array.from({ length: n }, (_, i) => { const k = Math.ceil(i / 2), arm = i % 2 ? 1 : -1; return [-dir * k * (arm > 0 ? 0.013 : 0.011) + rnd(-0.0015, 0.0015), arm * k * 0.02 + rnd(-0.002, 0.002), rnd(TAU)]; }) }); } } /* a skein seen passing: the leader in front, two arms trailing behind it, one a little above the other */
    for (let i = this.flocks.length - 1; i >= 0; i--) { const f = this.flocks[i]; f.x += f.dir * dt * 0.025; if (f.x < -0.3 || f.x > 1.3) this.flocks.splice(i, 1); }
  },
  critters() { return this.drag.slice(0, this.nd).concat(this.butt.slice(0, this.nb)); }, /* (only those about at this time of year) */
  drawSky(ctx) { // distant flocks, in screen space with light parallax
    if (!this.flocks.length) return; const v = View; ctx.setTransform(v.dpr, 0, 0, v.dpr, 0, 0); const hy = horizonY();
    ctx.strokeStyle = STORY.on ? `rgba(95,72,118,${0.6 * this.day()})` : `rgba(40,48,60,${0.55 * this.day()})`; ctx.lineWidth = 1.2; ctx.lineCap = 'round';
    for (const f of this.flocks) for (const [ox, oy, ph] of f.off) {
      const x = (f.x + ox) * v.sw - (v.cx - 1900) * layerZoom(0.03) * 0.03, y = (f.y + oy + Math.sin(this.t * 0.9 + ph) * 0.0016) * hy, /* each bird rides a little up and down in its place in the line */ w = Math.sin(this.t * 7 + ph) * 2.2, s = 3.2;
      ctx.beginPath(); ctx.moveTo(x - s, y - w); ctx.quadraticCurveTo(x - s * 0.4, y - 0.5, x, y); ctx.quadraticCurveTo(x + s * 0.4, y - 0.5, x + s, y - w); ctx.stroke();
    }
  },
  draw(ctx) { // world space
    const day = this.day(), t = this.t;
    // motes
    if (day > 0.05 && !STORY.on) for (const m of this.motes) { if (!onScreen(m.x, m.y, 10)) continue; const fade = Math.min(1, m.t, m.life - m.t); const a = fade * day * (0.35 + 0.35 * Math.sin(t * 2 + m.ph * 3)); if (a < 0.02) continue; ctx.fillStyle = `rgba(255,246,215,${a})`; ctx.beginPath(); ctx.arc(m.x, m.y, m.r, 0, TAU); ctx.fill(); }
    // gnat swarms (day & dusk)
    const ga = Math.max(day * 0.6, this.dusk());
    if (ga > 0.05) { ctx.fillStyle = `rgba(92,70,108,${0.7 * ga})`; for (const g of this.gnats) { if (!g.pts.length || !onScreen(g.x, g.y, 40)) continue; const cy = g.y + Math.sin(t * 0.7 + g.ph) * 8; for (const [a, r, sp, p] of g.pts) { const aa = a + t * sp; ctx.fillRect(g.x + Math.cos(aa) * r + Math.sin(t * 9 + p) * 1.2 - 0.7, cy + Math.sin(aa * 1.3) * r * 0.6 - 0.7, 1.4, 1.4); } } } /* (specks of plum card; how many, from the ecology: 15n) */
    // dandelion seeds
    for (const s of this.seeds) { if (!onScreen(s.x, s.y, 10)) continue; ctx.save(); ctx.translate(s.x, s.y); ctx.rotate(Math.sin(t + s.ph) * 0.4); ctx.strokeStyle = 'rgba(250,250,245,0.7)'; ctx.lineWidth = 0.35; for (let k = 0; k < 8; k++) { const a = -PI / 2 + (k - 3.5) * 0.28; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(a) * 3.2 * s.r, Math.sin(a) * 3.2 * s.r); ctx.stroke(); } ctx.strokeStyle = 'rgba(160,140,100,0.8)'; ctx.lineWidth = 0.5; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, 3); ctx.stroke(); ctx.restore(); }
    // pond skaters
    if (day > 0.2 && (!this.sk || this.sk.wi < 0.5)) for (const k of this.skaters) { if (!onScreen(k.x, W.waterY, 20) || Water.iceAt(k.x)) continue; const y = Water.surfY(k.x) - 0.6; ctx.strokeStyle = 'rgba(30,30,25,0.7)'; ctx.lineWidth = 0.35; for (const s of [-1, 1]) { ctx.beginPath(); ctx.moveTo(k.x - 3, y + 0.3 * s); ctx.lineTo(k.x + 3.5, y - 0.2 * s); ctx.stroke(); } ctx.fillStyle = 'rgba(30,30,25,0.85)'; ctx.fillRect(k.x - 1.2, y - 0.6, 2.4, 0.9); }
    // butterflies
    if (day > 0.3) for (let i = 0; i < this.nb; i++) { const b = this.butt[i]; // butterflies roost out of sight at night
      if (!onScreen(b.x, b.y, 20)) continue; const flap = b.st === 'rest' ? 0.55 + 0.45 * Math.sin(b.ph) : Math.abs(Math.sin(b.ph)); const s = 5.5 * b.s;
      ctx.save(); ctx.translate(b.x, b.y); ctx.rotate(b.st === 'rest' ? 0 : clamp(b.vy / 120, -0.4, 0.4));
      for (const side of [-1, 1]) { ctx.save(); ctx.scale(side * (0.15 + 0.85 * flap), 1); ctx.fillStyle = b.c[0]; ctx.beginPath(); ctx.ellipse(s * 0.55, -s * 0.35, s * 0.62, s * 0.5, -0.5, 0, TAU); ctx.fill(); ctx.beginPath(); ctx.ellipse(s * 0.4, s * 0.35, s * 0.42, s * 0.36, 0.5, 0, TAU); ctx.fill(); ctx.fillStyle = b.c[1]; ctx.globalAlpha = 0.6; ctx.beginPath(); ctx.arc(s * 0.95, -s * 0.6, s * 0.16, 0, TAU); ctx.fill(); ctx.globalAlpha = 1; ctx.restore(); }
      ctx.strokeStyle = '#2a2016'; ctx.lineWidth = 1.1; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(0, -s * 0.5); ctx.lineTo(0, s * 0.55); ctx.stroke(); ctx.lineWidth = 0.35; ctx.beginPath(); ctx.moveTo(0, -s * 0.5); ctx.lineTo(-s * 0.3, -s * 1.05); ctx.moveTo(0, -s * 0.5); ctx.lineTo(s * 0.3, -s * 1.05); ctx.stroke();
      ctx.restore();
    }
    // dragonflies
    for (let i = 0; i < this.nd; i++) { const d = this.drag[i];
      if (!onScreen(d.x, d.y, 30)) continue; const F = d.face || 1, moving = d.st !== 'perch';
      ctx.save(); ctx.translate(d.x, d.y); ctx.scale(F, 1); ctx.rotate(clamp(d.vy / 400, -0.35, 0.35) + (d.st === 'perch' ? 0.12 : 0));
      // wings rise up and back from the thorax; in flight they blur through their stroke
      const angs = moving ? [-2.15, -2.55, -2.95, 2.8] : [-2.35];
      for (const [x0, L] of [[1.6, 9.5], [-0.4, 9]]) for (const ang of angs) {
        const aa = ang + (moving ? Math.sin(t * 55 + x0) * 0.15 : (x0 > 0 ? 0 : 0.12));
        ctx.save(); ctx.translate(x0, -0.8); ctx.rotate(aa);
        ctx.fillStyle = `rgba(228,240,250,${moving ? 0.14 : 0.42})`; ctx.beginPath(); ctx.ellipse(L / 2, 0, L / 2, 1.5, 0, 0, TAU); ctx.fill();
        if (!moving) { ctx.strokeStyle = 'rgba(70,80,90,0.45)'; ctx.lineWidth = 0.22; ctx.beginPath(); ctx.moveTo(0, -0.4); ctx.lineTo(L, -0.2); ctx.stroke(); ctx.fillStyle = 'rgba(40,40,40,0.6)'; ctx.fillRect(L * 0.78, -1.1, 1, 0.8); }
        ctx.restore();
      }
      const gr = ctx.createLinearGradient(-12, 0, 4, 0); gr.addColorStop(0, shade(d.hue, -0.35)); gr.addColorStop(1, d.hue);
      ctx.fillStyle = gr; ctx.beginPath(); ctx.moveTo(0.5, -0.8); ctx.lineTo(-12.5, 0.2); ctx.lineTo(-12.5, 0.9); ctx.lineTo(0.5, 0.8); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,0.25)'; ctx.lineWidth = 0.25; for (let q = 1; q < 7; q++) { const xx = -q * 1.8; ctx.beginPath(); ctx.moveTo(xx, -0.6 + q * 0.06); ctx.lineTo(xx, 0.8); ctx.stroke(); }
      ctx.lineWidth = 2.4; ctx.strokeStyle = d.hue; ctx.beginPath(); ctx.moveTo(-0.5, 0); ctx.lineTo(2.5, 0); ctx.stroke();
      ctx.fillStyle = shade(d.hue, -0.4); ctx.beginPath(); ctx.arc(3.6, -0.2, 1.4, 0, TAU); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.6)'; ctx.beginPath(); ctx.arc(3.9, -0.7, 0.45, 0, TAU); ctx.fill();
      ctx.restore();
    }
    // bats (silhouettes against the evening sky)
    const ba = clamp(this.dusk() * 1.2 + W.night * 0.8) * (1 - W.rain) * (this.sk ? this.sk.bat : 1); /* (asleep for the winter) */
    if (ba > 0.05) for (const b of this.bats) { if (!onScreen(b.x, b.y, 20)) continue; const f = Math.sin(b.ph * 16); ctx.fillStyle = `rgba(20,18,26,${0.85 * ba})`; ctx.save(); ctx.translate(b.x, b.y); ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(-4, -3 * f - 1, -8, -2 * f + 1); ctx.quadraticCurveTo(-5, 0.5, -2.5, 1.2); ctx.lineTo(0, 2); ctx.lineTo(2.5, 1.2); ctx.quadraticCurveTo(5, 0.5, 8, -2 * f + 1); ctx.quadraticCurveTo(4, -3 * f - 1, 0, 0); ctx.fill(); ctx.restore(); }
    // fireflies' dim bodies at dusk
    const fa = clamp(W.night * 1.3 + this.dusk() * 0.6), nf = this.ffCount();
    if (fa > 0.05 && nf) { ctx.fillStyle = `rgba(40,40,20,${0.4 * fa})`; for (let i = 0; i < nf; i++) { const f = this.ffs[i]; if (onScreen(f.x, f.y, 5)) ctx.fillRect(f.x - 0.6, f.y - 0.4, 1.2, 0.8); } }
  },
  // fireflies are summer's: how many are out (the first n of them), most on summer evenings
  ffCount() { const k = this.sk ? this.sk.ff : 1; return k < 0.02 ? 0 : Math.round(this.ffs.length * clamp(k)); },
  drawGlow(ctx) { // additive, after grading
    const fa = clamp(W.night * 1.3 + this.dusk() * 0.9) * (1 - W.rain * 0.8), nf = this.ffCount(); if (fa < 0.05 || !nf) return;
    if (STORY.on) { const op = ctx.globalCompositeOperation; ctx.globalCompositeOperation = 'source-over'; /* a paper speck of warm light on a paler ring of card, each flat: no glow */
      for (let i = 0; i < nf; i++) { const f = this.ffs[i], a = Math.min(1, f.on * fa * 1.25); if (a < 0.03 || !onScreen(f.x, f.y, 20)) continue;
        ctx.globalAlpha = a * 0.5; ctx.fillStyle = '#ffeea0'; ctx.beginPath(); ctx.arc(f.x, f.y, 4.6, 0, TAU); ctx.fill();
        ctx.globalAlpha = a; ctx.fillStyle = '#ffd75c'; ctx.beginPath(); ctx.arc(f.x, f.y, 2.2, 0, TAU); ctx.fill(); }
      ctx.globalAlpha = 1; ctx.globalCompositeOperation = op; return; }
    for (let i = 0; i < nf; i++) { const f = this.ffs[i];
      const a = f.on * fa; if (a < 0.03 || !onScreen(f.x, f.y, 20)) continue;
      const g = ctx.createRadialGradient(f.x, f.y, 0, f.x, f.y, 20); g.addColorStop(0, `rgba(240,255,160,${a})`); g.addColorStop(0.15, `rgba(205,248,110,${a * 0.6})`); g.addColorStop(1, 'rgba(160,230,80,0)');
      ctx.fillStyle = g; ctx.fillRect(f.x - 20, f.y - 20, 40, 40);
    }
  },
};
