// The film's toolkit: maths, eases, noise, a 3D camera, and the limbs and leaves everything is made of.
// Everything is a pure function of time, so any moment can be drawn on its own, forwards or backwards.

export const TAU = Math.PI * 2;
export const C = { // white, charcoal and their two greens. Water is drawn in ink and cool greys, never blue.
  paper: "#f6f7f5", ink: "#161a18", char: "#33373a", green: "#2ba84a", deep: "#0f4f27", pale: "#7fd893",
  night: "#0b3a1d", nightUp: "#134c29", nightDn: "#082c16", line: "#e6ece8", navy: "#1c2a3a",
  w1: "#8c9a94", w2: "#b9c4be", w3: "#5c6964", w4: "#dbe2de",
};

export const clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
export const lerp = (a, b, k) => a + (b - a) * k;
export const prog = (t, a, b) => clamp((t - a) / (b - a));
export const smooth = (k) => k * k * (3 - 2 * k);
export const E = {
  lin: (k) => k,
  out3: (k) => 1 - (1 - k) ** 3,
  out5: (k) => 1 - (1 - k) ** 5,
  expo: (k) => (k >= 1 ? 1 : 1 - 2 ** (-10 * k)),
  in2: (k) => k * k,
  in3: (k) => k * k * k,
  io3: (k) => (k < 0.5 ? 4 * k * k * k : 1 - (-2 * k + 2) ** 3 / 2),
  io5: (k) => (k < 0.5 ? 16 * k ** 5 : 1 - (-2 * k + 2) ** 5 / 2),
  ioS: (k) => 0.5 - 0.5 * Math.cos(Math.PI * k),
  back: (k) => { const s = 1.55, q = k - 1; return 1 + (s + 1) * q ** 3 + s * q * q; },
};

export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export const hash = (n) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
export function noise(x, seed = 0) {
  const i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f);
  return lerp(hash(i + seed * 57.3), hash(i + 1 + seed * 57.3), u) * 2 - 1;
}

// --- vectors
export const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
export const norm = (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
export const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const mix3 = (a, b, k) => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];

// --- camera: orbits a target. az/el in radians, zoom = pixels per world unit at the target.
export class Camera {
  constructor(W, H, K = H / 1080) { this.W = W; this.H = H; this.F = 1713 * K; this.view = { l: 0, t: 0, r: W, b: H }; this.set({ x: 0, y: 0, z: 0, az: 0, el: 0, zoom: 1, roll: 0, ox: 0, oy: 0 }); }
  set(c) {
    const ca = Math.cos(c.az), sa = Math.sin(c.az), ce = Math.cos(c.el), se = Math.sin(c.el);
    this.tx = c.x; this.ty = c.y; this.tz = c.z || 0;
    this.r0 = ca; this.r2 = -sa;
    this.u0 = -se * sa; this.u1 = ce; this.u2 = -se * ca;
    this.b0 = ce * sa; this.b1 = se; this.b2 = ce * ca;
    this.dist = this.F / c.zoom; this.zoom = c.zoom; this.az = c.az; this.el = c.el;
    const roll = c.roll || 0; this.cr = Math.cos(roll); this.sr = Math.sin(roll);
    this.cx = this.W / 2 + (c.ox || 0); this.cy = this.H / 2 + (c.oy || 0);
  }
  // returns [screenX, screenY, pixelsPerUnit, depth]; pixelsPerUnit <= 0 when behind the lens
  p(x, y, z) {
    const dx = x - this.tx, dy = y - this.ty, dz = z - this.tz;
    const X = dx * this.r0 + dz * this.r2;
    const Y = dx * this.u0 + dy * this.u1 + dz * this.u2;
    const d = this.dist - (dx * this.b0 + dy * this.b1 + dz * this.b2);
    if (d < this.dist * 0.04) return [0, 0, 0, d];
    const s = this.F / d, sx = X * s, sy = -Y * s;
    return [this.cx + sx * this.cr - sy * this.sr, this.cy + sx * this.sr + sy * this.cr, s, d];
  }
  // the same, left in x, y, s, d: no new list for each of the thousands of points in a frame
  q(x, y, z) {
    const dx = x - this.tx, dy = y - this.ty, dz = z - this.tz;
    const X = dx * this.r0 + dz * this.r2, Y = dx * this.u0 + dy * this.u1 + dz * this.u2, d = this.dist - (dx * this.b0 + dy * this.b1 + dz * this.b2);
    this.d = d; if (d < this.dist * 0.04) { this.x = this.y = this.s = 0; return; }
    const s = this.F / d, sx = X * s, sy = -Y * s;
    this.x = this.cx + sx * this.cr - sy * this.sr; this.y = this.cy + sx * this.sr + sy * this.cr; this.s = s;
  }
  v(p) { return this.p(p[0], p[1], p[2]); }
}

// --- a tapered round limb, drawn as its flat silhouette with carved highlights (a line-cut look)
const X = new Float64Array(64), Y = new Float64Array(64), R = new Float64Array(64), NX = new Float64Array(64), NY = new Float64Array(64);
export function tube(pen, cam, pts, rad, g, color, carve, seed = 0, cap = true) {
  if (g <= 0) return;
  const n = pts.length, grown = g >= 1, f = (grown ? 1 : g) * (n - 1), whole = Math.floor(f), tipLen = Math.max(2, (n - 1) * 0.4), v = cam.view, plain = pen.plain;
  // a quick look first: is it on the canvas at all, and is it thin enough to draw with half the corners?
  const mid = pts[n >> 1]; pts.far ||= Math.max(...pts.map((p, i) => Math.hypot(p[0] - mid[0], p[1] - mid[1], p[2] - mid[2]) + rad[i]));
  cam.q(mid[0], mid[1], mid[2]); const reach = cam.s * pts.far * 1.3;
  if (plain && cam.s > 0 && (cam.x + reach < v.l || cam.x - reach > v.r || cam.y + reach < v.t || cam.y - reach > v.b)) return;
  const step = !carve && rad[0] * cam.s * pen.scale < 3 && n > 6 ? 2 : 1;
  let m = 0;
  for (let i = 0; ; i += step) {
    let end = false, x, y, z, r, at = i;
    if (i >= whole) { // the tip, which may be part way between two points
      const k = f - whole, p = pts[whole]; end = true; at = f; x = p[0]; y = p[1]; z = p[2]; r = rad[whole];
      if (k > 0) { const q = pts[whole + 1]; x = lerp(x, q[0], k); y = lerp(y, q[1], k); z = lerp(z, q[2], k); r = lerp(r, rad[whole + 1], k); }
    } else { const p = pts[i]; x = p[0]; y = p[1]; z = p[2]; r = rad[i]; }
    cam.q(x, y, z);
    if (cam.s <= 0) { if (m) break; if (end) return; continue; }
    X[m] = cam.x; Y[m] = cam.y; R[m++] = Math.max(0.35, r * (grown ? 1 : Math.pow(Math.min(1, (f - at) / tipLen + 0.04), 0.7)) * cam.s);
    if (end) break;
  }
  if (m < 2) return;
  for (let i = 0; i < m; i++) {
    const a = i ? i - 1 : 0, b = i < m - 1 ? i + 1 : i, dx = X[b] - X[a], dy = Y[b] - Y[a], l = Math.sqrt(dx * dx + dy * dy) || 1;
    NX[i] = -dy / l; NY[i] = dx / l;
  }
  // thinner than a pixel: keep a pixel's width and go fainter, so twigs don't sparkle
  const min = 0.5 / (pen.scale * pen.zoomNow()), solid = pen.ink(color), e = m - 1;
  let r = Math.max(R[0], min), ax = X[0] + NX[0] * r, ay = Y[0] + NY[0] * r, dx = X[0] - NX[0] * r, dy = Y[0] - NY[0] * r;
  for (let i = 1; i < m; i++) {
    r = R[i]; let col = solid; if (r < min) { col = pen.ink(color, r / min); r = min; }
    const bx = X[i] + NX[i] * r, by = Y[i] + NY[i] * r, cx = X[i] - NX[i] * r, cy = Y[i] - NY[i] * r;
    pen.quad(ax, ay, bx, by, cx, cy, dx, dy, col); ax = bx; ay = by; dx = cx; dy = cy;
  }
  const dot = (i, a, sweep) => { const k = Math.max(3, Math.min(20, Math.ceil(Math.sqrt(R[i] * pen.scale) * sweep * 0.9))); let px = X[i] + Math.cos(a) * R[i], py = Y[i] + Math.sin(a) * R[i]; for (let j = 1; j <= k; j++) { const q = a + (sweep * j) / k, x = X[i] + Math.cos(q) * R[i], y = Y[i] + Math.sin(q) * R[i]; pen.tri(X[i], Y[i], px, py, x, y, solid); px = x; py = y; } };
  if (R[e] > min * 1.6) dot(e, Math.atan2(-NY[e], -NX[e]), Math.PI);
  if (cap && R[0] > min * 2) dot(0, 0, TAU);

  if (carve && R[0] > 5) {
    const lines = R[0] > 26 ? 9 : R[0] > 12 ? 6 : 4;
    for (let j = 0; j < lines; j++) {
      const phi = (j / lines) * TAU + hash(seed + j) * 0.5 - cam.az, c = Math.cos(phi);
      if (c < 0.12) continue;
      const s = Math.sin(phi) * 0.86; let run = null;
      const w = Math.max(0.6, R[0] * 0.055 * c), done = () => { if (run && run.length > 2) pen.line(run, w, carve); run = null; };
      for (let i = 0; i < m; i++) {
        if (hash(seed * 3.1 + j * 17 + Math.floor(i / 2)) > 0.36 && R[i] > 2.4) (run ||= []).push(X[i] + NX[i] * R[i] * s, Y[i] + NY[i] * R[i] * s);
        else done();
      }
      done();
    }
  }
}

// --- one drop of water, cut from two tones. (x, y, z) is its round end, d the way it is moving, L its length.
const SHAPE = [[0, 0], [0.34, 0.17], [0.6, 0.4], [0.78, 0.5], [0.92, 0.38], [1, 0]];
export function drop(pen, cam, x, y, z, dx, dy, dz, L, colA, colB, fat = 0.62) {
  cam.q(x, y, z); if (cam.s <= 0) return;
  const hx = cam.x, hy = cam.y, r = L * cam.s, v = cam.view; if (r * pen.scale < 1) return;
  if (pen.plain && (hx < v.l - r || hx > v.r + r || hy < v.t - r || hy > v.b + r)) return;
  cam.q(x - dx * L, y - dy * L, z - dz * L); if (cam.s <= 0) return;
  const tx = cam.x, ty = cam.y, ax = hx - tx, ay = hy - ty, l = Math.hypot(ax, ay) || 1, w = Math.min(r * 0.5, l + r * 0.2) * fat, nx = (-ay / l) * w, ny = (ax / l) * w;
  const a = pen.ink(colA), b = pen.ink(colB), small = r * pen.scale < 9;
  if (small) { pen.tri(tx, ty, tx + ax * 0.75 + nx * 0.5, ty + ay * 0.75 + ny * 0.5, hx, hy, a); pen.tri(tx, ty, tx + ax * 0.75 - nx * 0.5, ty + ay * 0.75 - ny * 0.5, hx, hy, b); return; }
  for (let g = 1; g >= -1; g -= 2) { let px = tx, py = ty; const c = g > 0 ? a : b;
    for (let i = 1; i < SHAPE.length; i++) { const s = SHAPE[i], qx = tx + ax * s[0] + nx * s[1] * g, qy = ty + ay * s[0] + ny * s[1] * g; if (i > 1) pen.tri(tx, ty, px, py, qx, qy, c); px = qx; py = qy; } }
}

// --- draw the first part (k, 0 to 1) of a line through these points
export function strokePart(pen, pts, k, width, colour) {
  if (k <= 0 || pts.length < 2) return;
  let left = 0; const out = [pts[0][0], pts[0][1]];
  if (k < 1) { for (let i = 1; i < pts.length; i++) left += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); left *= k; } else left = Infinity;
  for (let i = 1; i < pts.length && left > 0; i++) {
    const a = pts[i - 1], b = pts[i], l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (l <= left) out.push(b[0], b[1]); else { const q = left / l; out.push(lerp(a[0], b[0], q), lerp(a[1], b[1], q)); }
    left -= l;
  }
  pen.line(out, width, colour);
}
