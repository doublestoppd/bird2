// ---------- looks: the scene repainted in a few different ways ----------
// - storybook (the default): a pop-up book of printed card (see 05c_story.js)
// - painted: brushwork laid into the scenery as it is drawn (see 05b_paint.js): crisp, at no cost per frame
// The rest are small shaders run over each finished frame on the GPU:
//  - oil paint: strokes laid along the forms (directions from the image's own edges), bristle ridges catching the light,
//    sharpened back against the original so shapes stay crisp
//  - stained glass: small irregular panes of saturated glass, each coloured from the scene behind it, glowing toward the
//    middle as if lit from behind, with streaks and ripples in the glass, fitted edge to edge
//  - cinematic light: the art as it is, with soft glow around bright things (sun, water glints, fireflies, the moon),
//    a filmic grade (cool shadows, warm highlights), and a little lens softness and colour fringing toward the edges
// The brush button (top right), the 'w' key or ?style=… steps through or picks one; the choice is remembered. A device
// that can't keep up with a shader, or has no WebGL, gets the plain look.
const STYLES = ['storybook', 'off', 'painted', 'oil', 'glass', 'cinematic'];
const STYLE_NAME = { storybook: 'storybook', off: 'plain', painted: 'painted', oil: 'oil paint', glass: 'stained glass', cinematic: 'cinematic light' };
const STYLE_PAPER = { oil: true, glass: true }; // (no film grain over these)
const SH_HEAD = `uniform sampler2D T; uniform sampler2D P; uniform vec2 R; uniform float S; uniform float K; uniform float N; varying vec2 uv;
float lum(vec3 c) { return dot(c, vec3(0.299, 0.587, 0.114)); }
`;
const SH = {
  oil: `
// oil paint: strokes laid along the forms (the direction comes from the image's own edges), bristle ridges catching the
// light, then sharpened back against the original so shapes stay crisp
void main() {
  vec2 px = 1.0 / R, fc = gl_FragCoord.xy / S;
  vec3 c = texture2D(T, uv).rgb, ring = vec3(0.0); vec2 g1 = vec2(0.0), g2 = vec2(0.0);
  for (int i = 0; i < 8; i++) { float a = float(i) * 0.7853982; vec2 d = vec2(cos(a), sin(a));
    vec3 s1 = texture2D(T, uv + d * px * S * 1.5).rgb; ring += s1; g1 += d * lum(s1); g2 += d * lum(texture2D(T, uv + d * px * S * 5.0).rgb); }
  ring *= 0.125;
  vec2 gg = g1 + g2 * 0.7; float gm = length(gg);
  float na = texture2D(P, fc / 1400.0 + 0.2).a * 6.2832 * 2.0;               // in flat areas, strokes go their own (slowly varying) way
  vec2 dir = mix(vec2(cos(na), sin(na)), vec2(-gg.y, gg.x) / max(gm, 1e-4), smoothstep(0.02, 0.12, gm));
  // drag the brush: average along a short stroke through this pixel
  vec3 acc = vec3(0.0); float ws = 0.0;
  for (int i = -4; i <= 4; i++) { float t = float(i), w = 1.0 - abs(t) / 5.0; acc += texture2D(T, uv + dir * t * 2.1 * px * S).rgb * w; ws += w; }
  vec3 col = acc / ws;
  // bristle ridges along the stroke, lit from the upper left
  vec2 sp = vec2(dot(fc, dir), dot(fc, vec2(-dir.y, dir.x)));
  float br = texture2D(P, vec2(sp.x * 0.00018, sp.y * 0.0032)).r, br2 = texture2D(P, vec2(sp.x * 0.00018, sp.y * 0.0032 + 0.0035)).r; // streaks: long along the stroke, fine across it
  col *= 0.86 + 0.24 * br; col += (br - br2) * 0.28 * (0.6 + 0.4 * dot(vec2(-dir.y, dir.x), vec2(-0.7, 0.7)));
  vec3 tint = texture2D(P, vec2(sp.x * 0.0001, sp.y * 0.0009) + 0.5).rgb - 0.5; col += vec3(tint.r, tint.g * 0.5, -tint.r) * 0.08; // each stroke a slightly different mix
  // keep the forms crisp: sharpen back against the original, a richer palette
  col += (c - ring) * 0.45; col = mix(col, c, 0.08);
  col = mix(vec3(lum(col)), col, 1.12); col = mix(col, floor(col * 10.0 + 0.5) / 10.0, 0.15);
  col *= 0.97 + 0.05 * texture2D(P, fc / 300.0).r;                          // the canvas underneath
  gl_FragColor = vec4(mix(c, clamp(col, 0.0, 1.0), K), 1.0);
}`,
  glass: `
const float TS = 7.5;                                                        // pane size, css pixels
vec2 hash2(vec2 p) { p = vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3))); return fract(sin(p) * 43758.5453); }
void main() {
  vec2 px = 1.0 / R, fc = gl_FragCoord.xy / S, g = fc / TS, gi = floor(g), gf = fract(g);
  // the nearest two pane centres: irregular pieces of glass
  float d1 = 9.0, d2 = 9.0; vec2 c1 = vec2(0.0), id1 = vec2(0.0);
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    vec2 o = vec2(float(x), float(y)), id = gi + o, cp = o + 0.08 + hash2(id) * 0.84, dv = cp - gf; float d = dot(dv, dv);
    if (d < d1) { d2 = d1; d1 = d; c1 = cp; id1 = id; } else if (d < d2) d2 = d;
  }
  float edge = (sqrt(d2) - sqrt(d1)) * TS;                                   // css pixels from the lead
  // each pane: the colour of the scene around its centre, as saturated glass
  vec2 cuv = (gi + c1) * TS * S * px; vec3 col = vec3(0.0);
  for (int i = 0; i < 5; i++) { float a = float(i) * 1.2566; col += texture2D(T, cuv + vec2(cos(a), sin(a)) * px * S * TS * 0.22).rgb; }
  col = (col + texture2D(T, cuv).rgb * 3.0) / 8.0;
  col = mix(vec3(lum(col)), col, 1.55); col = mix(col, floor(col * 5.0 + 0.5) / 5.0, 0.35);
  vec2 r = hash2(id1 + 7.0); col *= 0.88 + 0.24 * r.x;                       // no two panes quite the same
  // light through the glass: brighter toward the middle of a pane, with streaks and ripples in it
  float inner = smoothstep(0.0, 3.5, edge);
  float streak = texture2D(P, vec2(dot(fc, vec2(cos(r.y * 6.28), sin(r.y * 6.28))) * 0.012, r.x)).g;
  float ripple = texture2D(P, fc / 140.0 + r).r;
  col *= 0.78 + 0.32 * inner + 0.16 * (streak - 0.5) + 0.12 * (ripple - 0.5);
  col += vec3(1.0, 0.96, 0.85) * 0.07 * inner * (0.5 + N * 0.5);           // a little glow
  col = clamp(col, 0.0, 1.0); // (no lead between the panes: they meet glass to glass)
  gl_FragColor = vec4(mix(texture2D(T, uv).rgb, col, K), 1.0);
}`,
  cinematic: `
void main() {
  vec2 px = 1.0 / R, q = uv - 0.5; float r2 = dot(q, q);
  // a touch of colour fringing and softness toward the edges of the frame, as through a lens
  vec2 ca = q * px * S * 2.5 * r2 * 4.0;
  vec3 c = vec3(texture2D(T, uv + ca).r, texture2D(T, uv).g, texture2D(T, uv - ca).b);
  vec3 soft = vec3(0.0), glow = vec3(0.0);
  float th = mix(0.8, 0.45, N);                                             // what counts as bright (lower at night)
  for (int i = 0; i < 8; i++) { float a = float(i) * 0.7853982 + 0.2; vec2 d = vec2(cos(a), sin(a)) * px * S;
    soft += texture2D(T, uv + d * 1.5).rgb;
    glow += max(texture2D(T, uv + d * 5.0).rgb - th, 0.0) * 0.55 + max(texture2D(T, uv + d * 13.0).rgb - th, 0.0) * 0.35 + max(texture2D(T, uv + d * 28.0).rgb - th, 0.0) * 0.22; }
  soft *= 0.125; glow *= 0.125;
  c = mix(c, soft, smoothstep(0.08, 0.3, r2) * 0.6);
  vec3 col = c + glow * vec3(1.0, 0.9, 0.75) * (1.4 + N * 1.2);             // light blooming around bright things
  // a filmic grade: a soft S-curve, cool shadows, warm highlights, a little more colour
  float l = lum(col);
  col = mix(col, col * col * (3.0 - 2.0 * col), 0.35);
  col += mix(vec3(-0.008, 0.0, 0.012), vec3(0.028, 0.01, -0.02), smoothstep(0.2, 0.8, l)) * smoothstep(0.02, 0.15, l); // (true blacks stay black)
  col = mix(vec3(lum(col)), col, 1.1);
  gl_FragColor = vec4(mix(texture2D(T, uv).rgb, clamp(col, 0.0, 1.0), K), 1.0);
}`,
};
const WC = {
  style: 'off', on: false, k: 0, gl: null, cv: null, ok: true, slowT: 0, why: '', progs: {},
  init() {
    if (this.gl || !this.ok) return !!this.gl;
    try {
      const cv = document.createElement('canvas'); cv.id = 'wc'; canvas.after(cv);
      const gl = cv.getContext('webgl', { alpha: false, antialias: false, depth: false, stencil: false, preserveDrawingBuffer: false, premultipliedAlpha: false });
      if (!gl) throw new Error('no webgl');
      const hp = gl.getShaderPrecisionFormat(gl.FRAGMENT_SHADER, gl.HIGH_FLOAT); this.prec = hp && hp.precision > 0 ? 'highp' : 'mediump';
      this.gl = gl; this.cv = cv;
      this.buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, this.buf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
      // the frame
      this.tex = gl.createTexture(); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.tex);
      for (const [p, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, p, v);
      // the paper
      const ptex = gl.createTexture(); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, ptex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 512, 512, 0, gl.RGBA, gl.UNSIGNED_BYTE, paperTexture(512));
      for (const [p, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.REPEAT], [gl.TEXTURE_WRAP_T, gl.REPEAT]]) gl.texParameteri(gl.TEXTURE_2D, p, v);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true); gl.activeTexture(gl.TEXTURE0);
      cv.addEventListener('webglcontextlost', e => { e.preventDefault(); this.fail('context lost'); });
      return true;
    } catch (err) { console.warn('painted looks off:', err.message); this.fail(err.message); return false; }
  },
  program(style) { // compiled the first time a style is used
    if (this.progs[style]) return this.progs[style];
    const gl = this.gl;
    const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(style + ': ' + gl.getShaderInfoLog(s)); return s; };
    const pr = gl.createProgram();
    gl.attachShader(pr, sh(gl.VERTEX_SHADER, 'attribute vec2 p; varying vec2 uv; void main(){ uv = p * 0.5 + 0.5; gl_Position = vec4(p, 0.0, 1.0); }'));
    gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, `precision ${this.prec} float;\n` + SH_HEAD + SH[style]));
    gl.linkProgram(pr); if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw new Error(style + ': ' + gl.getProgramInfoLog(pr));
    gl.useProgram(pr); gl.uniform1i(gl.getUniformLocation(pr, 'T'), 0); gl.uniform1i(gl.getUniformLocation(pr, 'P'), 1);
    const P = { pr, loc: gl.getAttribLocation(pr, 'p'), uR: gl.getUniformLocation(pr, 'R'), uS: gl.getUniformLocation(pr, 'S'), uK: gl.getUniformLocation(pr, 'K'), uN: gl.getUniformLocation(pr, 'N') };
    return (this.progs[style] = P);
  },
  paper() { return this.k > 0.5 && !!STYLE_PAPER[this.style]; },
  fail(why) { this.ok = false; if (this.on) { this.on = false; this.style = 'off'; } this.k = 0; this.why = why; if (this.cv) this.cv.style.display = 'none'; WCButton.sync(); },
  set(style, remember = true) {
    if (!STYLES.includes(style)) style = 'off';
    if (SH[style]) { if (!this.init()) style = 'off'; else try { this.program(style); } catch (err) { console.warn(err.message); style = 'off'; } }
    if (style !== this.style) this.k = 0; // each new look fades in from the plain one
    this.style = style; this.on = !!SH[style]; this.slowT = 0; PAINT.set(style === 'painted'); STORY.set(style === 'storybook');
    if (remember) try { localStorage.setItem('azurine.look', style); } catch (e) { }
    if (this.on && this.cv) this.cv.style.display = 'block'; WCButton.sync();
  },
  next() { let i = STYLES.indexOf(this.style); do i = (i + 1) % STYLES.length; while (!this.ok && SH[STYLES[i]]); this.set(STYLES[i]); WCButton.label(STYLE_NAME[this.style]); },
  // after each frame: repaint it
  present(src, dt) {
    if (!this.gl) return;
    this.k = damp(this.k, this.on ? 1 : 0, 5, dt); if (!this.on) { if (this.k < 0.01) { this.k = 0; this.cv.style.display = 'none'; } return; }
    const gl = this.gl, cv = this.cv, P = this.program(this.style);
    if (cv.width !== src.width || cv.height !== src.height) { cv.width = src.width; cv.height = src.height; gl.viewport(0, 0, cv.width, cv.height); }
    gl.useProgram(P.pr); gl.bindBuffer(gl.ARRAY_BUFFER, this.buf); gl.enableVertexAttribArray(P.loc); gl.vertexAttribPointer(P.loc, 2, gl.FLOAT, false, 0, 0);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, src);
    gl.uniform2f(P.uR, cv.width, cv.height); gl.uniform1f(P.uS, View.dpr); gl.uniform1f(P.uK, this.k); gl.uniform1f(P.uN, W.night || 0);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    // a device that can't keep up gets the plain look back (the screen's own rate isn't counted against it)
    if (Q.ft > 48 && (Q.work || 0) < 30) { this.slowT += dt; if (this.slowT > 6 && !SEARCH.has('style')) { this.set('off', false); this.why = 'slow'; WCButton.label('plain (too slow here)'); } } else this.slowT = Math.max(0, this.slowT - dt);
  },
};
// a seamless sheet of paper: R fine grain, G large soft blotches, B the grain lit from one side, A a smooth wobble field
function paperTexture(N) {
  const hash = (x, y, s) => { let h = (x * 374761393 + y * 668265263 + s * 2147483647) | 0; h = (h ^ (h >>> 13)) * 1274126177 | 0; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
  const vn = (x, y, P, s) => { // periodic value noise, period P lattice cells over the sheet
    const fx = x / N * P, fy = y / N * P, ix = Math.floor(fx), iy = Math.floor(fy), tx = fx - ix, ty = fy - iy, ux = tx * tx * (3 - 2 * tx), uy = ty * ty * (3 - 2 * ty);
    const a = hash(ix % P, iy % P, s), b = hash((ix + 1) % P, iy % P, s), c = hash(ix % P, (iy + 1) % P, s), d = hash((ix + 1) % P, (iy + 1) % P, s);
    return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
  };
  const grain = new Float32Array(N * N), out = new Uint8Array(N * N * 4);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) grain[y * N + x] = vn(x, y, 256, 1) * 0.45 + vn(x, y, 128, 2) * 0.3 + vn(x, y, 64, 3) * 0.25;
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const i = y * N + x, g = grain[i], gn = grain[((y + 1) % N) * N + (x + 1) % N];
    const wash = vn(x, y, 4, 5) * 0.55 + vn(x, y, 8, 6) * 0.3 + vn(x, y, 16, 7) * 0.15, wob = vn(x, y, 12, 8) * 0.6 + vn(x, y, 24, 9) * 0.4;
    out[i * 4] = clamp(g * 255, 0, 255); out[i * 4 + 1] = clamp(wash * 255, 0, 255); out[i * 4 + 2] = clamp(128 + (g - gn) * 900, 0, 255); out[i * 4 + 3] = clamp(wob * 255, 0, 255);
  }
  return out;
}
// the little brush button (top right): each tap moves to the next look, named briefly beside it
const WCButton = {
  el: null, lab: null, t: 0,
  init() {
    this.el = document.getElementById('wcb'); this.lab = document.getElementById('wcl'); if (!this.el) return;
    this.el.addEventListener('pointerdown', e => e.stopPropagation());
    this.el.addEventListener('click', e => { e.preventDefault(); e.stopPropagation(); WC.next(); });
    window.addEventListener('keydown', e => { if (e.key === 'w' || e.key === 'W') WC.next(); });
    this.sync();
  },
  sync() { if (!this.el) return; this.el.classList.toggle('on', WC.style !== 'off' && WC.style !== 'storybook'); this.el.setAttribute('aria-label', 'Look: ' + STYLE_NAME[WC.style] + ' (tap for the next)'); },
  label(text) { if (!this.lab) return; this.lab.textContent = text; this.lab.classList.add('on'); clearTimeout(this.t); this.t = setTimeout(() => this.lab.classList.remove('on'), 1800); },
};
function wcBoot() { // the last look chosen (the storybook the first time), or ?style=… for this visit
  let want = 'storybook';
  try { const s = localStorage.getItem('azurine.look'); if (STYLES.includes(s)) want = s; } catch (e) { }
  if (SEARCH.has('style')) want = SEARCH.get('style');
  WCButton.init(); WC.set(want, false); WC.k = WC.on ? 1 : 0;
}
