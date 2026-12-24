// A pen for the graphics chip. It takes the same instructions as a normal 2D canvas (move, line, fill, stroke,
// clip) but turns every shape into triangles and sends the whole picture at once. That is what lets thousands
// of drops keep up with a scroll, on a phone too.
//
// It only knows what the opening needs: shapes are filled as a fan around their middle, so they must be
// roughly round or convex. Letters come ready cut into triangles, and clips must be convex.

const VS = "attribute vec2 p;attribute vec4 c;uniform vec4 v;varying vec4 k;void main(){k=vec4(c.rgb*c.a,c.a);gl_Position=vec4(p*v.xy+v.zw,0.,1.);}";
const FS = "precision mediump float;varying vec4 k;void main(){gl_FragColor=k;}";
const TVS = "attribute vec4 p;uniform vec4 v;varying vec2 u;void main(){u=p.zw;gl_Position=vec4(p.xy*v.xy+v.zw,0.,1.);}";
const TFS = "precision mediump float;varying vec2 u;uniform sampler2D s;void main(){gl_FragColor=texture2D(s,u);}";
const BYTES = 12; // one corner: x, y, colour
const TAU = Math.PI * 2;

const seen = new Map();
const rgb = (hex) => { let c = seen.get(hex); if (c === undefined) { const n = parseInt(hex.slice(1), 16); c = ((n & 255) << 16) | (n & 0xff00) | (n >> 16); seen.set(hex, c); } return c; };

export class Pen {
  constructor(canvas) {
    const how = { alpha: false, antialias: true, depth: false, stencil: false, powerPreference: "high-performance" };
    const gl = canvas.getContext("webgl", how);
    if (!gl) throw new Error("no webgl");
    this.canvas = canvas; this.gl = gl; this.size = 60000; this.pictures = [];
    this.grow(); this.setup(); this.reset();
    this.scale = 1; this.dx = this.dy = 0;
  }
  setup() {
    const gl = this.gl;
    const make = (vs, fs) => { const p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) { const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h); gl.attachShader(p, h); } gl.linkProgram(p); return p; };
    this.flat = make(VS, FS); this.pic = make(TVS, TFS);
    this.at = { p: gl.getAttribLocation(this.flat, "p"), c: gl.getAttribLocation(this.flat, "c"), v: gl.getUniformLocation(this.flat, "v"), tp: gl.getAttribLocation(this.pic, "p"), tv: gl.getUniformLocation(this.pic, "v") };
    this.buf = gl.createBuffer(); this.sheet = gl.createBuffer();
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    this.pictures.forEach((p) => (p.tex = null));
  }
  grow() {
    const old = this.f32; this.size *= 2;
    this.raw = new ArrayBuffer(this.size * BYTES); this.f32 = new Float32Array(this.raw); this.u32 = new Uint32Array(this.raw);
    if (old) this.f32.set(old);
  }
  reset() { this.n = 0; this.m = [1, 0, 0, 1, 0, 0]; this.plain = true; this.planes = null; this.stack = []; this.subs = []; this.globalAlpha = 1; this.lineWidth = 1; this.fillStyle = this.strokeStyle = "#161a18"; }

  // scale: device pixels for one unit of the drawing. dx, dy: where the drawing's 0,0 sits, in device pixels.
  frame(scale, dx, dy, colour) {
    this.reset(); this.scale = scale; this.dx = dx; this.dy = dy;
    const gl = this.gl, W = this.canvas.width, H = this.canvas.height, c = rgb(colour);
    gl.viewport(0, 0, W, H); gl.clearColor((c & 255) / 255, ((c >> 8) & 255) / 255, ((c >> 16) & 255) / 255, 1); gl.clear(gl.COLOR_BUFFER_BIT);
    this.view = [(2 * scale) / W, (-2 * scale) / H, (2 * dx) / W - 1, 1 - (2 * dy) / H];
  }
  flush() {
    if (!this.n) return;
    const gl = this.gl, a = this.at;
    gl.useProgram(this.flat); gl.uniform4fv(a.v, this.view); gl.bindBuffer(gl.ARRAY_BUFFER, this.buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Uint8Array(this.raw, 0, this.n * BYTES), gl.STREAM_DRAW);
    gl.enableVertexAttribArray(a.p); gl.vertexAttribPointer(a.p, 2, gl.FLOAT, false, BYTES, 0);
    gl.enableVertexAttribArray(a.c); gl.vertexAttribPointer(a.c, 4, gl.UNSIGNED_BYTE, true, BYTES, 8);
    gl.drawArrays(gl.TRIANGLES, 0, this.n); this.n = 0;
  }

  // --- triangles
  ink(hex, alpha = 1) { return (rgb(hex) | (Math.round(Math.min(1, alpha * this.globalAlpha) * 255) << 24)) >>> 0; }
  put(x1, y1, x2, y2, x3, y3, col) { // already in the drawing's own units
    if (this.n + 3 > this.size) this.grow();
    let i = this.n * 3; const f = this.f32, u = this.u32;
    f[i] = x1; f[i + 1] = y1; u[i + 2] = col; f[i + 3] = x2; f[i + 4] = y2; u[i + 5] = col; f[i + 6] = x3; f[i + 7] = y3; u[i + 8] = col;
    this.n += 3;
  }
  quad(x1, y1, x2, y2, x3, y3, x4, y4, col) {
    if (!this.plain || this.planes) { this.tri(x1, y1, x2, y2, x3, y3, col); this.tri(x1, y1, x3, y3, x4, y4, col); return; }
    if (this.n + 6 > this.size) this.grow();
    let i = this.n * 3; const f = this.f32, u = this.u32; this.n += 6;
    f[i] = f[i + 9] = x1; f[i + 1] = f[i + 10] = y1; f[i + 3] = x2; f[i + 4] = y2; f[i + 6] = f[i + 12] = x3; f[i + 7] = f[i + 13] = y3; f[i + 15] = x4; f[i + 16] = y4;
    u[i + 2] = u[i + 5] = u[i + 8] = u[i + 11] = u[i + 14] = u[i + 17] = col;
  }
  tri(x1, y1, x2, y2, x3, y3, col) {
    if (this.plain && !this.planes) return this.put(x1, y1, x2, y2, x3, y3, col);
    if (!this.plain) {
      const [a, b, c, d, e, f] = this.m; let q;
      q = a * x1 + c * y1 + e; y1 = b * x1 + d * y1 + f; x1 = q;
      q = a * x2 + c * y2 + e; y2 = b * x2 + d * y2 + f; x2 = q;
      q = a * x3 + c * y3 + e; y3 = b * x3 + d * y3 + f; x3 = q;
    }
    if (!this.planes) return this.put(x1, y1, x2, y2, x3, y3, col);
    let P = [x1, y1, x2, y2, x3, y3];
    for (const [a, b, c] of this.planes) {
      const Q = []; let px = P[P.length - 2], py = P[P.length - 1], pd = a * px + b * py + c;
      for (let i = 0; i < P.length; i += 2) {
        const x = P[i], y = P[i + 1], d = a * x + b * y + c;
        if (d >= 0 !== pd >= 0) { const k = pd / (pd - d); Q.push(px + (x - px) * k, py + (y - py) * k); }
        if (d >= 0) Q.push(x, y);
        px = x; py = y; pd = d;
      }
      if (Q.length < 6) return; P = Q;
    }
    for (let i = 4; i < P.length; i += 2) this.put(P[0], P[1], P[i - 2], P[i - 1], P[i], P[i + 1], col);
  }

  // --- where things go
  save() { this.stack.push([this.m, this.plain, this.planes, this.globalAlpha]); }
  restore() { [this.m, this.plain, this.planes, this.globalAlpha] = this.stack.pop(); }
  transform(a, b, c, d, e, f) { const m = this.m; this.m = [m[0] * a + m[2] * b, m[1] * a + m[3] * b, m[0] * c + m[2] * d, m[1] * c + m[3] * d, m[0] * e + m[2] * f + m[4], m[1] * e + m[3] * f + m[5]]; this.plain = false; }
  translate(x, y) { this.transform(1, 0, 0, 1, x, y); }
  scaleBy(k) { this.transform(k, 0, 0, k, 0, 0); }
  rotate(a) { const c = Math.cos(a), s = Math.sin(a); this.transform(c, s, -s, c, 0, 0); }
  getTransform() { return this.m; }
  setTransform(m) { this.m = m; this.plain = false; }
  zoomNow() { return this.plain ? 1 : Math.hypot(this.m[0], this.m[1]); }

  // --- paths
  beginPath() { this.subs = []; this.cur = null; }
  moveTo(x, y) { this.cur = [x, y]; this.subs.push(this.cur); }
  lineTo(x, y) { if (this.cur) this.cur.push(x, y); else this.moveTo(x, y); }
  quadraticCurveTo(cx, cy, x, y) { const c = this.cur, a = c[c.length - 2], b = c[c.length - 1], n = 16; for (let i = 1; i <= n; i++) { const k = i / n, q = 1 - k; c.push(q * q * a + 2 * q * k * cx + k * k * x, q * q * b + 2 * q * k * cy + k * k * y); } }
  arc(x, y, r, a0, a1) {
    const n = Math.max(6, Math.min(96, Math.ceil(Math.sqrt(r * this.scale * this.zoomNow()) * Math.abs(a1 - a0) * 1.1)));
    for (let i = 0; i <= n; i++) { const a = a0 + ((a1 - a0) * i) / n; this.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); }
  }
  closePath() { const c = this.cur; if (c) { c.push(c[0], c[1]); c.closed = true; } }
  rect(x, y, w, h) { this.moveTo(x, y); this.lineTo(x + w, y); this.lineTo(x + w, y + h); this.lineTo(x, y + h); this.closePath(); this.cur = null; }
  clip() { // keep only what is inside this convex shape
    const p = this.subs[0], q = [], [a, b, c, d, e, f] = this.m; let area = 0;
    for (let i = 0; i < p.length; i += 2) q.push(a * p[i] + c * p[i + 1] + e, b * p[i] + d * p[i + 1] + f);
    for (let i = 0, j = q.length - 2; i < q.length; j = i, i += 2) area += q[j] * q[i + 1] - q[i] * q[j + 1];
    const s = Math.sign(area), out = this.planes ? this.planes.slice() : [];
    for (let i = 0, j = q.length - 2; i < q.length; j = i, i += 2) { const ex = q[i] - q[j], ey = q[i + 1] - q[j + 1]; if (Math.abs(ex) + Math.abs(ey) < 1e-6) continue; out.push([-ey * s, ex * s, (ey * q[j] - ex * q[j + 1]) * s]); }
    this.planes = out;
  }
  fill() {
    const col = this.ink(this.fillStyle);
    for (const p of this.subs) {
      let n = p.length; if (n < 6) continue;
      if (Math.abs(p[0] - p[n - 2]) + Math.abs(p[1] - p[n - 1]) < 1e-9) n -= 2;
      let x = 0, y = 0; for (let i = 0; i < n; i += 2) { x += p[i]; y += p[i + 1]; } x /= n / 2; y /= n / 2;
      for (let i = 0, j = n - 2; i < n; j = i, i += 2) this.tri(x, y, p[j], p[j + 1], p[i], p[i + 1], col);
    }
  }
  fillRect(x, y, w, h) { const c = this.ink(this.fillStyle); this.tri(x, y, x + w, y, x + w, y + h, c); this.tri(x, y, x + w, y + h, x, y + h, c); }
  stroke() { for (const p of this.subs) this.line(p, this.lineWidth, this.strokeStyle, !!p.closed); }

  // A round-ended, round-cornered line. Lines thinner than a pixel stay a pixel wide and get fainter instead,
  // so they never sparkle while the picture moves.
  line(p, width, colour, closed) {
    const px = width * this.scale * this.zoomNow(), thin = Math.min(1, px), h = (width / 2) * (px < 1 ? 1 / Math.max(px, 0.01) : 1), col = this.ink(colour, thin);
    let has = false, px0 = 0, py0 = 0, nx0 = 0, ny0 = 0, fx = 0, fy = 0, fnx = 0, fny = 0;
    const round = (x, y, a, sweep) => { const n = Math.max(1, Math.min(10, Math.ceil(Math.abs(sweep) * Math.sqrt(Math.max(1, px)) * 0.55))); for (let i = 0; i < n; i++) { const b = a + (sweep * i) / n, c = a + (sweep * (i + 1)) / n; this.tri(x, y, x + Math.cos(b) * h, y + Math.sin(b) * h, x + Math.cos(c) * h, y + Math.sin(c) * h, col); } };
    const join = (x, y, ax, ay, bx, by) => { // fill the wedge on the outside of a corner
      const cross = ax * by - ay * bx, dot = ax * bx + ay * by; if (px < 1.5 || (dot > 0.999 && px < 40)) return;
      const s = cross > 0 ? -1 : 1, a = Math.atan2(ay * s, ax * s); let w = Math.atan2(by * s, bx * s) - a; if (w > Math.PI) w -= TAU; if (w < -Math.PI) w += TAU;
      round(x, y, a, w);
    };
    let x0 = p[0], y0 = p[1];
    for (let i = 2; i < p.length; i += 2) {
      const x = p[i], y = p[i + 1], dx = x - x0, dy = y - y0, l = Math.hypot(dx, dy); if (l < 1e-6) continue;
      const nx = -dy / l, ny = dx / l, ox = nx * h, oy = ny * h;
      if (has) join(x0, y0, nx0, ny0, nx, ny); else { fx = x0; fy = y0; fnx = nx; fny = ny; has = true; }
      this.quad(x0 + ox, y0 + oy, x + ox, y + oy, x - ox, y - oy, x0 - ox, y0 - oy, col);
      x0 = x; y0 = y; px0 = x; py0 = y; nx0 = nx; ny0 = ny;
    }
    if (!has || px < 1.5) return;
    if (closed) join(fx, fy, nx0, ny0, fnx, fny);
    else { round(fx, fy, Math.atan2(fny, fnx), Math.PI); round(px0, py0, Math.atan2(-ny0, -nx0), Math.PI); }
  }

  // --- a small picture (the tags): drawn once on a normal canvas, then placed and turned like anything else
  picture(canvas) { const p = { canvas, tex: null }; this.pictures.push(p); return p; }
  place(p, x, y, w, h) {
    this.flush(); const gl = this.gl;
    if (!p.tex) {
      p.tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, p.tex); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, p.canvas);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    }
    const [a, b, c, d, e, f] = this.m, q = [];
    for (const [u, v] of [[0, 0], [1, 0], [0, 1], [1, 1]]) { const X = x + w * u, Y = y + h * v; q.push(a * X + c * Y + e, b * X + d * Y + f, u, v); }
    gl.useProgram(this.pic); gl.uniform4fv(this.at.tv, this.view); gl.bindTexture(gl.TEXTURE_2D, p.tex);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.sheet); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(q), gl.STREAM_DRAW);
    gl.enableVertexAttribArray(this.at.tp); gl.vertexAttribPointer(this.at.tp, 4, gl.FLOAT, false, 16, 0);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }
}
