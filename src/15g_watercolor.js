// ---------- painted looks: optional styles repainted over the whole frame on the GPU ----------
// The 2D scene is drawn as usual, then handed to the GPU and repainted by one of a few small shaders:
//  - watercolour: a slight wobble, colour bleeding, pigment pooling at the edges of washes, gentle tonal steps, on paper
//  - ink & wash: wobbly ink lines traced around shapes (not around fine texture) over pale, flattened washes, on paper
//  - gouache: opaque matte poster paint: colour gathered into soft brushy patches (a Kuwahara filter), crisp shapes,
//    faint brush streaks
//  - stained glass: irregular panes of saturated glass, each coloured from the scene behind it, glowing toward the middle
//    as if lit from behind, with streaks and ripples in the glass, set in dark lead came
//  - cinematic light: the art as it is, with soft glow around bright things (sun, water glints, fireflies, the moon),
//    a filmic grade (cool shadows, warm highlights), and a little lens softness and colour fringing toward the edges
// Paper is fixed to the screen, not the world, as a painting's would be (and replaces the film grain).
// The brush button (top right), the 'w' key or ?style=… cycles or picks a style; the choice is remembered. A device that
// can't keep up gets the plain look back.
const STYLES = ['off', 'watercolour', 'ink', 'gouache', 'glass', 'cinematic'];
const STYLE_NAME = { off: 'plain', watercolour: 'watercolour', ink: 'ink & wash', gouache: 'gouache', glass: 'stained glass', cinematic: 'cinematic light' };
const STYLE_PAPER = { watercolour: true, ink: true, gouache: true, glass: true }; // (no film grain over these)
const SH_HEAD = `uniform sampler2D T; uniform sampler2D P; uniform vec2 R; uniform float S; uniform float K; uniform float N; varying vec2 uv;
float lum(vec3 c) { return dot(c, vec3(0.299, 0.587, 0.114)); }
`;
const SH = {
  watercolour: `
void main() {
  vec2 px = 1.0 / R, fc = gl_FragCoord.xy / S;
  vec4 pa = texture2D(P, fc / 360.0), pb = texture2D(P, fc / 1500.0 + 0.31);
  vec2 u = uv + (vec2(texture2D(P, fc / 900.0).a, pb.a) - 0.5) * px * 1.8 * S;   // a gentle hand-drawn wobble
  vec3 c = texture2D(T, u).rgb, b1 = vec3(0.0), b2 = vec3(0.0);
  for (int i = 0; i < 8; i++) { float a = float(i) * 0.7853982 + 0.39; vec2 d = vec2(cos(a), sin(a)) * px * S;
    b1 += texture2D(T, u + d * 1.6).rgb; b2 += texture2D(T, u + d * 3.6).rgb; }
  b1 *= 0.125; b2 *= 0.125;
  vec3 col = mix(c, b1, 0.24);                                              // colour bleeding
  float e = length(col - b2), l0 = lum(col), l2 = lum(b2);
  col *= 1.0 - smoothstep(0.04, 0.28, e) * (0.1 + 0.3 * smoothstep(-0.02, 0.06, l2 - l0)); // pigment pools on the painted side of an edge
  col = mix(col, floor(col * 8.0 + 0.5) / 8.0, 0.12);                       // gentle tonal steps
  float l = lum(col);
  col *= 0.955 + 0.07 * pa.r + (1.0 - l) * 0.1 * (pa.r - 0.5);              // pigment settling into the paper's tooth
  col *= 0.9 + 0.19 * pb.g;                                                 // soft blooms of more and less pigment
  col = mix(col, vec3(0.968, 0.952, 0.918), 0.08 + 0.1 * smoothstep(0.55, 1.0, l)); // the paper's white through thin paint
  col += (pa.b - 0.5) * 0.022;                                              // the paper's tooth, lit from the upper left
  gl_FragColor = vec4(mix(texture2D(T, uv).rgb, col, K), 1.0);
}`,
  ink: `
void main() {
  vec2 px = 1.0 / R, fc = gl_FragCoord.xy / S;
  vec4 pa = texture2D(P, fc / 360.0), pb = texture2D(P, fc / 1500.0 + 0.31);
  vec2 u = uv + (vec2(texture2D(P, fc / 700.0).a, pb.a) - 0.5) * px * 2.2 * S;   // the pen wanders a little
  vec3 c = texture2D(T, u).rgb, b1 = vec3(0.0), b4 = vec3(0.0); vec2 g = vec2(0.0);
  for (int i = 0; i < 8; i++) { float a = float(i) * 0.7853982; vec2 d = vec2(cos(a), sin(a));
    vec3 s1 = texture2D(T, u + d * px * S * 1.4).rgb; b1 += s1; g += d * lum(s1); b4 += texture2D(T, u + d * px * S * 4.5).rgb; }
  b1 *= 0.125; b4 *= 0.125;
  // ink only where a shape's edge stands out at both small and large scale (so leaves, grass and feathers aren't scribbled over)
  float grad = length(g) * 0.5, big = length(c - b4);
  float pressure = 0.65 + 0.7 * texture2D(P, fc / 2400.0 + 0.7).g;          // the line thickens and thins
  float ink = smoothstep(0.08, 0.22, grad * pressure) * smoothstep(0.06, 0.14, big);
  // washes: flatter, paler, a little bled, on paper
  vec3 w = mix(c, b1, 0.38); float l = lum(w);
  w = mix(vec3(l), w, 1.08); w = mix(w, floor(w * 6.0 + 0.5) / 6.0, 0.18);
  w *= 0.96 + 0.06 * pa.r; w *= 0.93 + 0.12 * pb.g;
  w = mix(w, vec3(0.97, 0.955, 0.92), 0.1 + 0.12 * smoothstep(0.5, 1.0, l));
  w += (pa.b - 0.5) * 0.02;
  vec3 col = mix(w, vec3(0.13, 0.115, 0.11) * (0.9 + 0.2 * pa.r), clamp(ink, 0.0, 1.0) * 0.8);
  gl_FragColor = vec4(mix(texture2D(T, uv).rgb, col, K), 1.0);
}`,
  gouache: `
// one quadrant of a Kuwahara filter: the patch's mean colour and how much it varies
void quad(vec2 u, vec2 dir, vec2 st, inout vec3 best, inout float bv) {
  vec3 m = vec3(0.0), s = vec3(0.0);
  for (int i = 0; i < 3; i++) for (int j = 0; j < 3; j++) { vec3 c = texture2D(T, u + vec2(float(i), float(j)) * dir * st).rgb; m += c; s += c * c; }
  m /= 9.0; s = s / 9.0 - m * m; float v = s.r + s.g + s.b; if (v < bv) { bv = v; best = m; }
}
void main() {
  vec2 px = 1.0 / R, fc = gl_FragCoord.xy / S;
  vec4 pa = texture2D(P, fc / 360.0);
  vec2 u = uv + (vec2(texture2D(P, fc / 800.0).a, texture2D(P, fc / 800.0 + 0.5).a) - 0.5) * px * 1.4 * S;
  vec2 st = px * S * 2.3; vec3 best = vec3(0.0); float bv = 1e9;
  quad(u, vec2(-1.0, -1.0), st, best, bv); quad(u, vec2(1.0, -1.0), st, best, bv); quad(u, vec2(-1.0, 1.0), st, best, bv); quad(u, vec2(1.0, 1.0), st, best, bv);
  vec3 col = best; float l = lum(col);
  col = mix(vec3(l), col, 1.12);                                            // opaque, saturated paint
  col = mix(col, floor(col * 9.0 + 0.5) / 9.0, 0.2);
  col = col * 0.94 + 0.05;                                                  // a chalky, matte lift
  float streak = texture2D(P, fc * vec2(0.0022, 0.018)).r;                  // faint dry-brush streaks
  col *= 0.965 + 0.06 * streak; col *= 0.975 + 0.04 * pa.r; col += (pa.b - 0.5) * 0.015;
  gl_FragColor = vec4(mix(texture2D(T, uv).rgb, col, K), 1.0);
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
  // the lead came between the panes: dark, with a faint sheen along it
  float lead = 1.0 - smoothstep(0.55, 1.15, edge);
  vec3 came = vec3(0.07, 0.07, 0.08) + 0.1 * (1.0 - smoothstep(0.0, 0.5, abs(edge - 0.35))) * texture2D(P, fc / 60.0).r;
  col = mix(clamp(col, 0.0, 1.0), came, lead);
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
  fail(why) { this.ok = false; this.on = false; this.style = 'off'; this.k = 0; this.why = why; if (this.cv) this.cv.style.display = 'none'; WCButton.sync(); },
  set(style, remember = true) {
    if (!STYLES.includes(style)) style = 'off';
    if (style !== 'off') { if (!this.init()) return; try { this.program(style); } catch (err) { console.warn(err.message); style = 'off'; } }
    if (style !== this.style) this.k = 0; // each new look fades in from the plain one
    this.style = style; this.on = style !== 'off'; this.slowT = 0;
    if (remember) try { localStorage.setItem('azurine.style', style); } catch (e) { }
    if (this.on && this.cv) this.cv.style.display = 'block'; WCButton.sync();
  },
  next() { const i = STYLES.indexOf(this.style); this.set(STYLES[(i + 1) % STYLES.length]); WCButton.label(STYLE_NAME[this.style]); },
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
    if (Q.ft > 48 && (Q.work || 0) < 30) { this.slowT += dt; if (this.slowT > 6 && !SEARCH.has('style') && !SEARCH.has('watercolor')) { this.set('off', false); this.why = 'slow'; WCButton.label('plain (too slow here)'); } } else this.slowT = Math.max(0, this.slowT - dt);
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
  sync() { if (!this.el) return; this.el.classList.toggle('on', WC.on); this.el.style.display = WC.ok ? '' : 'none'; this.el.setAttribute('aria-label', 'Look: ' + STYLE_NAME[WC.style] + ' (tap for the next)'); },
  label(text) { if (!this.lab) return; this.lab.textContent = text; this.lab.classList.add('on'); clearTimeout(this.t); this.t = setTimeout(() => this.lab.classList.remove('on'), 1800); },
};
function wcBoot() { // the last look chosen (watercolour the first time), or ?style=… for this visit
  let want = 'watercolour';
  try { const s = localStorage.getItem('azurine.style'); if (STYLES.includes(s)) want = s; else if (localStorage.getItem('azurine.wc') === '0') want = 'off'; } catch (e) { }
  if (SEARCH.has('watercolor')) want = SEARCH.get('watercolor') === '0' ? 'off' : 'watercolour';
  if (SEARCH.has('style')) want = SEARCH.get('style');
  WCButton.init(); WC.set(want, false); WC.k = WC.on ? 1 : 0;
}
