// ---------- watercolour: an optional painted look over the whole frame ----------
// The 2D scene is drawn as usual, then handed to the GPU and repainted by a small shader:
//  - shapes wobble very slightly (a slow noise field nudges every lookup), so nothing is ruler-straight
//  - colour bleeds a little into its neighbours (a soft blur mixed back in)
//  - where a colour patch meets a different one, pigment pools into a darker rim (edge darkening)
//  - tones settle into a few gentle steps, like layered washes
//  - paper: a cold-press grain the paint settles into unevenly, large soft blotches of uneven wash, the paper's own
//    tooth lit from one side, and its warm white showing through in the lightest areas
// The paper is fixed to the screen, not the world, as a painting's would be. It replaces the film grain.
// It can be switched off (brush button, 'w', ?watercolor=0); it turns itself off if the device can't keep up.
const WC = {
  on: false, k: 0, gl: null, cv: null, ok: true, slowT: 0, why: '',
  init() {
    if (this.gl || !this.ok) return !!this.gl;
    try {
      const cv = document.createElement('canvas'); cv.id = 'wc'; canvas.after(cv);
      const gl = cv.getContext('webgl', { alpha: false, antialias: false, depth: false, stencil: false, preserveDrawingBuffer: false, premultipliedAlpha: false });
      if (!gl) throw new Error('no webgl');
      const hp = gl.getShaderPrecisionFormat(gl.FRAGMENT_SHADER, gl.HIGH_FLOAT); const prec = hp && hp.precision > 0 ? 'highp' : 'mediump';
      const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; };
      const pr = gl.createProgram();
      gl.attachShader(pr, sh(gl.VERTEX_SHADER, 'attribute vec2 p; varying vec2 uv; void main(){ uv = p * 0.5 + 0.5; gl_Position = vec4(p, 0.0, 1.0); }'));
      gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, `precision ${prec} float;
uniform sampler2D T; uniform sampler2D P; uniform vec2 R; uniform float S; uniform float K; varying vec2 uv;
void main() {
  vec2 px = 1.0 / R, fc = gl_FragCoord.xy / S;                      // fc: css pixels, for screen-fixed paper
  vec4 pa = texture2D(P, fc / 360.0), pb = texture2D(P, fc / 1500.0 + 0.31);
  vec2 wob = (vec2(texture2D(P, fc / 900.0).a, pb.a) - 0.5) * px * 1.8 * S;               // a gentle hand-drawn wobble
  vec2 u = uv + wob;
  vec3 c = texture2D(T, u).rgb, b1 = vec3(0.0), b2 = vec3(0.0);
  for (int i = 0; i < 8; i++) { float a = float(i) * 0.7853982 + 0.39; vec2 d = vec2(cos(a), sin(a)) * px * S;
    b1 += texture2D(T, u + d * 1.6).rgb; b2 += texture2D(T, u + d * 3.6).rgb; }
  b1 *= 0.125; b2 *= 0.125;
  vec3 col = mix(c, b1, 0.24);                                       // colour bleeding
  float e = length(col - b2), l0 = dot(col, vec3(0.299, 0.587, 0.114)), l2 = dot(b2, vec3(0.299, 0.587, 0.114));
  col *= 1.0 - smoothstep(0.04, 0.28, e) * (0.1 + 0.3 * smoothstep(-0.02, 0.06, l2 - l0));   // pigment pools on the darker, painted side of an edge
  col = mix(col, floor(col * 8.0 + 0.5) / 8.0, 0.12);                // gentle tonal steps
  float lum = dot(col, vec3(0.299, 0.587, 0.114));
  float grain = pa.r, wash = pb.g;
  col *= 0.955 + 0.07 * grain + (1.0 - lum) * 0.1 * (grain - 0.5); // pigment settling into the paper's tooth
  col *= 0.9 + 0.19 * wash;                                         // uneven washes: soft blooms of more and less pigment
  col = mix(col, vec3(0.968, 0.952, 0.918), 0.08 + 0.1 * smoothstep(0.55, 1.0, lum)); // the paper's white through thin paint
  col += (pa.b - 0.5) * 0.022;                                       // the paper's tooth, lit from the upper left
  gl_FragColor = vec4(mix(c, col, K), 1.0);
}`));
      gl.linkProgram(pr); if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(pr));
      gl.useProgram(pr);
      const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
      const loc = gl.getAttribLocation(pr, 'p'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
      // the frame
      this.tex = gl.createTexture(); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.tex);
      for (const [p, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, p, v);
      // the paper
      const ptex = gl.createTexture(); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, ptex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 512, 512, 0, gl.RGBA, gl.UNSIGNED_BYTE, paperTexture(512));
      for (const [p, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.REPEAT], [gl.TEXTURE_WRAP_T, gl.REPEAT]]) gl.texParameteri(gl.TEXTURE_2D, p, v);
      gl.uniform1i(gl.getUniformLocation(pr, 'T'), 0); gl.uniform1i(gl.getUniformLocation(pr, 'P'), 1);
      this.uR = gl.getUniformLocation(pr, 'R'); this.uS = gl.getUniformLocation(pr, 'S'); this.uK = gl.getUniformLocation(pr, 'K');
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true); gl.activeTexture(gl.TEXTURE0);
      cv.addEventListener('webglcontextlost', e => { e.preventDefault(); this.fail('context lost'); });
      this.gl = gl; this.cv = cv; return true;
    } catch (err) { console.warn('watercolour off:', err.message); this.fail(err.message); return false; }
  },
  fail(why) { this.ok = false; this.on = false; this.k = 0; this.why = why; if (this.cv) this.cv.style.display = 'none'; WCButton.sync(); },
  set(on, remember = true) {
    if (on && !this.init()) return; this.on = on; if (remember) try { localStorage.setItem('azurine.wc', on ? '1' : '0'); } catch (e) { }
    if (on && this.cv) this.cv.style.display = 'block'; WCButton.sync();
  },
  // after each frame: repaint it
  present(src, dt) {
    if (!this.gl) return;
    this.k = damp(this.k, this.on ? 1 : 0, 5, dt); if (!this.on && this.k < 0.01) { this.k = 0; this.cv.style.display = 'none'; return; }
    const gl = this.gl, cv = this.cv; if (cv.width !== src.width || cv.height !== src.height) { cv.width = src.width; cv.height = src.height; gl.viewport(0, 0, cv.width, cv.height); }
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, src);
    gl.uniform2f(this.uR, cv.width, cv.height); gl.uniform1f(this.uS, View.dpr); gl.uniform1f(this.uK, this.k);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    // a device that can't keep up with it gets the plain look back (the screen's own rate isn't counted against it)
    if (this.on && Q.ft > 48 && (Q.work || 0) < 30) { this.slowT += dt; if (this.slowT > 6 && !SEARCH.has('watercolor')) { this.set(false, false); this.why = 'slow'; } } else this.slowT = Math.max(0, this.slowT - dt);
  },
};
// a seamless sheet of watercolour paper: R fine grain, G large soft blotches, B the grain lit from one side, A a smooth wobble field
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
// the little brush button (top right) that switches it on and off
const WCButton = {
  el: null,
  init() {
    this.el = document.getElementById('wcb'); if (!this.el) return;
    const tog = e => { e.preventDefault(); e.stopPropagation(); WC.set(!WC.on); };
    this.el.addEventListener('pointerdown', e => e.stopPropagation()); this.el.addEventListener('click', tog);
    window.addEventListener('keydown', e => { if (e.key === 'w' || e.key === 'W') WC.set(!WC.on); });
    this.sync();
  },
  sync() { if (!this.el) return; this.el.classList.toggle('on', WC.on); this.el.style.display = WC.ok ? '' : 'none'; this.el.setAttribute('aria-pressed', WC.on ? 'true' : 'false'); },
};
function wcBoot() { // on unless switched off before (or by ?watercolor=0)
  let want = true; try { const s = localStorage.getItem('azurine.wc'); if (s === '0') want = false; } catch (e) { }
  if (SEARCH.has('watercolor')) want = SEARCH.get('watercolor') !== '0';
  WCButton.init(); if (want) { WC.set(true, false); WC.k = 1; }
}
