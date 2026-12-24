// The Lightning Plumbers opening, drawn live. createFilm(pen, letters, halves, tall).draw(t, ...) paints the picture
// for time t. Same way of working as the Coppice film it grew from: flat shapes on the graphics chip, moved by scroll.
//
// The story follows the water. Night: "geyser" bursts. One bolt, the one from their logo, knocks the stopcock shut and
// lights everything up. A spanner turns the nut; we pull out of it and it sits on a new geyser, in a roof that is cut
// open for us (house.js). The hot water runs down to the bathroom tap, and that tap becomes the one in their logo. Its
// last drop falls and leaves the phone number.
import { TAU, C, clamp, lerp, prog, smooth, E, hash, norm, noise, Camera, tube, drop, strokePart } from "./core.js";
import { G, buildWord, buildBurst, fly, buildPuddles } from "./world.js";
import { createHouse } from "./house.js";

// Every moment in the film, in seconds.
export const T = {
  growEnd: 1.25, cut: 1.62, sink: 2.55, crane: 3.45, craneEnd: 4.4, lock: [4.72, 5.02, 5.32],
  out: 5.55, set: 6.8, outEnd: 7, run: 7.4, flow: 8.2, words: 8.35, in: 10.3, off: 11.1, inEnd: 11.5, align: 11.5, solid: 11.58, last: 11.75, land: 12.35, still: 13.7,
};
// The frame the film was composed in. Everything here and in words.js is measured in it.
export const FRAME = { wide: { W: 1920, H: 1080 }, tall: { W: 1080, H: 1920 } };

const SIZE = 460, HC = 100, R = 36, NUT = 62, ARM = 104, TOP = 232, JOIN = 132; // the Y-piece: joint, pipe, nut, reach, height, fork
const DAY = [[C.ink, "#2c322f"], [C.char, "#4b5154"], [C.w3, "#75827c"], [C.w1, "#a3afa9"], [C.w2, "#d2dad5"]];
const NIGHT = [["#ffffff", "#cfe6d6"], ["#dcebe0", "#a9cdb5"], ["#a9cdb5", "#7fb591"], ["#7fb591", "#5c9a72"], [C.pale, C.green]];
const K = 7.2; // the logo: units for each of its own 47 parts
const mixHex = (a, b, k) => { const p = parseInt(a.slice(1), 16), q = parseInt(b.slice(1), 16), m = (s) => Math.round(lerp((p >> s) & 255, (q >> s) & 255, k)); return `#${((1 << 24) | (m(16) << 16) | (m(8) << 8) | m(0)).toString(16).slice(1)}`; };

export function createFilm(pen, glyphs, halves, tall) {
  const { W, H } = tall ? FRAME.tall : FRAME.wide, main = new Camera(W, H, 1), above = new Camera(W, H, 1); above.view = main.view;
  let cam = main, ink = C.ink, carved = C.paper, water = DAY; // before the bolt it is night: everything is drawn the other way round

  // ---- build the world
  const word = buildWord(glyphs, SIZE), X = word.X;
  const ends = [[X - ARM, TOP, 0], [X + ARM, TOP, 0]];
  const burst = buildBurst(ends), puddles = buildPuddles(X);
  // ---- camera moves: each eases from wherever the last one left it
  const START = tall ? { x: 0, y: 560, z: 0, az: 0, el: 0, lz: Math.log(0.63) } : { x: 0, y: 262, z: 0, az: 0, el: 0, lz: 0 };
  const MOVES = [
    [T.crane, T.craneEnd, { x: X, y: HC, el: 1.55, az: -TAU / 6, lz: Math.log(tall ? 4 : 4.7) }, E.io3],
  ];
  function camera(t) {
    const s = { ...START };
    for (const [a, b, to, e] of MOVES) { if (t < a) continue; const k = e(prog(t, a, b)); for (const q in to) s[q] = lerp(s[q], to[q], k); }
    s.zoom = Math.exp(s.lz);
    const tc = t - T.cut - 0.02;
    if (tc > 0 && tc < 0.7) { const a = 15 * Math.exp(-8 * tc); s.ox = a * Math.sin(tc * 71); s.oy = a * Math.cos(tc * 57); }
    for (const tl of T.lock) { const tk = t - tl; if (tk > 0 && tk < 0.25) s.oy = (s.oy || 0) + 4 * Math.exp(-16 * tk) * Math.sin(tk * 80); }
    return s;
  }

  // ---- shared drawing helpers
  const poly = (pts) => { pen.beginPath(); pts.forEach((p, i) => (i ? pen.lineTo(p[0], p[1]) : pen.moveTo(p[0], p[1]))); pen.closePath(); };
  const fillPoly = (pts, col) => { poly(pts); pen.fillStyle = col; pen.fill(); };
  const strokePoly = (pts, w, col) => { poly(pts); pen.lineWidth = w; pen.strokeStyle = col; pen.stroke(); };
  const wpts = (pts, x, y, s) => pts.map((p) => cam.p(x + p[0] * s, y + p[1] * s, 0));
  const disc = (x, y, r, col) => { pen.fillStyle = col; pen.beginPath(); pen.arc(x, y, r, 0, TAU); pen.fill(); };
  const band = (y0, y1) => { const v = cam.view; pen.beginPath(); pen.rect(v.l - 40, y0, v.r - v.l + 80, y1 - y0); pen.clip(); };
  const wash = (col, y0 = cam.view.t - 60, y1 = cam.view.b + 60) => { const v = cam.view; pen.fillStyle = col; pen.fillRect(v.l - 60, y0, v.r - v.l + 120, y1 - y0); };
  // a straight piece of pipe with square ends, and the light lines cut into it
  function piece(a, b, r0, r1, col, cut = carved, lines = 3) {
    const p = cam.v(a), q = cam.v(b), dx = q[0] - p[0], dy = q[1] - p[1], l = Math.hypot(dx, dy) || 1, nx = -dy / l, ny = dx / l, A = r0 * p[2], B = r1 * q[2];
    pen.quad(p[0] + nx * A, p[1] + ny * A, q[0] + nx * B, q[1] + ny * B, q[0] - nx * B, q[1] - ny * B, p[0] - nx * A, p[1] - ny * A, pen.ink(col));
    if (cut && A > 5) for (let j = 0; j < lines; j++) { const f = [-0.62, -0.42, 0.7][j], m = [0.1, 0.34, 0.2][j], n = [0.9, 0.7, 0.55][j], w = Math.max(0.8, A * [0.075, 0.05, 0.05][j]); pen.line([lerp(p[0], q[0], m) + nx * A * f, lerp(p[1], q[1], m) + ny * A * f, lerp(p[0], q[0], n) + nx * B * f, lerp(p[1], q[1], n) + ny * B * f], w, cut); }
  }
  function glyph(l, col = ink) {
    const v = l.v, t = l.t, c0 = pen.ink(col), q = l.q || (l.q = new Float64Array(v.length));
    for (let i = 0; i < v.length; i += 2) { cam.q(l.x + v[i], v[i + 1], 0); q[i] = cam.x; q[i + 1] = cam.y; }
    for (let i = 0; i < t.length; i += 3) { const a = t[i] * 2, b = t[i + 1] * 2, c = t[i + 2] * 2; pen.tri(q[a], q[a + 1], q[b], q[b + 1], q[c], q[c + 1], c0); }
  }

  // ---- the word, bursting
  const press = (t) => (tall ? 1.3 : 1) * lerp(0.56, 1, smooth(clamp(t / T.growEnd))); // a phone is tall, so there the water goes higher
  const after = (t) => Math.max(0, t - T.cut - 0.02) * 1.7; // seconds since the water was shut off, a touch quick
  const level = (t) => lerp(6, 74, clamp(t / T.cut)) * (1 - E.ioS(prog(t, T.cut + 0.35, T.sink + 0.7)));
  const surface = (x, t, live, lag = 0) => { // the height of the water on the floor at x
    const L = level(t); if (L < 0.5) return 0; const f = after(t), front = f * 1500, d = Math.abs(x - X);
    const bump = f > 0 ? 120 * Math.exp(-(((d - front) / 170) ** 2)) * Math.exp(-f * 0.7) : 0;
    return Math.max(0, L * (1 + 0.2 * noise(x / 95 + live * 0.9 + lag * 7, 3 + lag) + 0.1 * noise(x / 34 - live * 1.6, 8 + lag)) - lag * 13 + bump * (1 - lag * 0.25));
  };
  function pool(t, live, lag, col, alpha) {
    if (level(t) < 0.6) return; const v = cam.view, n = 90, c = pen.ink(col, alpha), y0 = cam.p(0, 0, 0)[1], line = []; let px = 0, py = 0;
    for (let i = 0; i <= n; i++) { const sx = v.l - 20 + ((v.r - v.l + 40) * i) / n, wx = cam.tx + (sx - W / 2 - 0) / cam.zoom, y = Math.min(y0, cam.p(wx, surface(wx, t, live, lag), 0)[1]); if (i) { pen.tri(px, py, sx, y, sx, y0, c); pen.tri(px, py, sx, y0, px, y0, c); } px = sx; py = y; line.push(sx, y); }
    if (!lag) pen.line(line, 3.2 * cam.zoom, ink); else pen.line(line, 2 * cam.zoom, carved);
  }
  function streams(t, live) {
    const p = press(Math.min(t, T.cut)), s = after(t);
    for (const j of burst.jets) {
      const wob = 1 + 0.035 * Math.sin(live * 7 + j.seed), pts = [], rad = [], n = 20, v = [j.v[0] * (1 + 0.05 * Math.sin(live * 5.2 + j.seed * 3)), j.v[1] * wob, j.v[2]], life = j.life * (0.94 + 0.06 * Math.sin(live * 9 + j.seed * 2));
      for (let i = 0; i <= n; i++) { const a = s + (life * i) / n, q = fly(j.o, v, a, p); if (q[1] < 30) break; pts.push(q); rad.push((1 - 0.55 * clamp(s * 1.2)) * j.r * (1 - 0.86 * (i / n) ** 0.8) * (0.8 + 0.2 * p) * (s > 0 ? Math.min(1, 0.25 + i * 0.12) : 1)); }
      if (pts.length > 2) tube(pen, cam, pts, rad, 1, j.r > 9 ? water[0][0] : j.r > 6.5 ? water[1][0] : water[3][0], j.r > 9 ? carved : null, j.seed, false);
    }
  }
  function spray(t, live, front) {
    const p = press(Math.min(t, T.cut)), s = after(t), clock = live * 0.62 + Math.min(t, T.cut) * 0.5;
    for (const d of burst.drops) {
      if ((d.z > 0) !== front) continue;
      const u = (clock / d.life + d.phase) % 1, a = u * d.life * (0.55 + 0.45 * p) + s; if (u < 0.05) continue;
      const q = fly(d.o, d.v, a, p); if (q[1] < 26) continue;
      const vx = d.v[0] * p, vy = d.v[1] * p - G * a, vz = d.v[2] * p, m = Math.hypot(vx, vy, vz) || 1, c = water[Math.floor(d.c * 4.999)];
      drop(pen, cam, q[0], q[1], q[2], vx / m, vy / m, vz / m, d.s * (0.7 + 0.5 * u), c[0], c[1], 0.56);
    }
  }
  // the burst fitting, with a stopcock in its fork: the bolt knocks the handle a quarter turn. Once it is dry it comes off.
  const VALVE = 150, HANDLE = 206, shut = (t) => E.back(prog(t, T.cut - 0.01, T.cut + 0.15));
  function yPiece(t) {
    const s = E.in2(prog(t, T.crane - 0.12, T.crane + 0.5)); if (s >= 1) return; pen.save();
    if (s > 0) { const p = cam.p(X, HC, 0), z = cam.zoom; pen.translate(p[0] + z * 120 * s, p[1] - z * 1100 * s); pen.rotate(0.5 * s); pen.translate(-p[0], -p[1]); }
    for (const g of [-1, 1]) piece([X, JOIN - 8, 0], [X + g * ARM * 0.93, TOP - 8, 0], R, R, ink);
    for (const g of [-1, 1]) piece([X + g * ARM * 0.79, TOP - 26, 0], [X + g * (ARM + 5), TOP + 6, 0], R + 11, R + 11, ink, carved, 2);
    piece([X, HC - 2, 0], [X, JOIN + 14, 0], R, R, ink, null); piece([X, HC, 0], [X, HC + 26, 0], R + 12, R + 12, ink, carved, 2);
    { const a = shut(t) * (TAU / 4), at = (u, v) => cam.p(X + Math.sin(a) * u + Math.cos(a) * v, VALVE + Math.cos(a) * u - Math.sin(a) * v, 0), c = cam.p(X, VALVE, 0), z = cam.zoom, bar = (u0, u1, w0, w1, col) => fillPoly([at(u0, -w0), at(u1, -w1), at(u1, w1), at(u0, w0)], col);
      bar(-14, HANDLE + 5, 20, 25, carved); bar(-10, 74, 11, 13, ink); bar(62, HANDLE, 15, 20, C.green); fillPoly([at(62, 3), at(HANDLE, 4), at(HANDLE, 20), at(62, 15)], C.deep); disc(c[0], c[1], 27 * z, carved); disc(c[0], c[1], 22 * z, ink); disc(c[0], c[1], 9 * z, C.green); }
    pen.restore();
  }
  const TAGS = [
    { text: "It’s through the ceiling", at: tall ? [-265, 715] : [-120, 640], a: 0.5 },
    { text: "Where’s the stopcock?", at: tall ? [345, 1125] : [585, 560], a: -0.45 },
    { text: "Who’s awake now?", at: tall ? [250, 520] : [240, 455], a: 0.6 },
  ], TS = tall ? 1.75 : 1, START_ZOOM = Math.exp(START.lz);
  function makeTags(font, sharp) {
    const paint = (g, w, h, k, draw) => { const c = document.createElement("canvas"), x = c.getContext("2d"); c.width = Math.ceil(w * k); c.height = Math.ceil(h * k); x.scale(k, k); draw(x); if (g.pic) { g.pic.canvas = c; g.pic.tex = null; } else g.pic = pen.picture(c); };
    const m = document.createElement("canvas").getContext("2d");
    for (const g of TAGS) {
      m.font = `600 32px ${font}`; g.w = m.measureText(g.text).width + 56;
      paint(g, g.w + 8, 76, sharp * TS * START_ZOOM, (x) => { x.translate(4, 4); x.fillStyle = C.paper; x.strokeStyle = C.green; x.lineWidth = 3.5; x.beginPath(); x.roundRect(0, 0, g.w, 68, 10); x.fill(); x.stroke(); x.fillStyle = C.ink; x.font = `600 32px ${font}`; x.textAlign = "center"; x.fillText(g.text, g.w / 2, 45); });
    }
    house.makeSigns(paint, font, sharp);
  }
  function tag(g, i, t, live) { // tossed about on top of the water
    const k = t - 0.22 - i * 0.24; if (k < 0 || !g.pic) return;
    const s = Math.max(0, t - T.cut - 0.05 - i * 0.03) * 1.4, up = E.back(clamp(k / 0.3)), bob = Math.sin(live * 2.6 + i * 2.1);
    const p = cam.p(g.at[0] + bob * 9 + s * (g.at[0] - X) * 0.9, lerp(TOP, g.at[1], up) + 17 * Math.sin(live * 3.3 + i * 1.7) + 260 * s - 0.5 * 2300 * s * s, 40); if (p[1] > cam.view.b + 260) return;
    pen.save(); pen.translate(p[0], p[1]); pen.rotate(g.a * 0.16 + 0.05 * bob + g.a * Math.exp(-3 * k) * Math.cos(6 * k) + s * g.a * 3); pen.scaleBy(cam.zoom * TS * lerp(0.5, 1, up)); pen.place(g.pic, -g.w / 2 - 4, -38, g.w + 8, 76); pen.restore();
  }
  function letters(t, live) {
    for (const l of word.letters) {
      const dir = Math.sign(l.cx - X), d = Math.abs(l.cx - X), u = after(t) - d / 1500; // the wave reaches the near letters first and carries each one off
      if (u <= 0) { const k = clamp(t / T.cut) * (t < T.cut ? 1 : 0); pen.save(); const p = cam.p(l.cx, 0, 0); pen.translate(p[0], p[1]); pen.rotate(0.008 * k * Math.sin(live * 31 + d)); pen.translate(-p[0], -p[1]); glyph(l); pen.restore(); continue; }
      const off = dir * (260 * u + 1150 * u * u); if (Math.abs(l.cx + off) * cam.zoom > W * 1.6) continue;
      const p = cam.p(l.cx, 60, 0), rise = 46 * Math.sin(Math.min(Math.PI, u * 4.2)) - 60 * E.in2(clamp(u - 0.5));
      pen.save(); pen.translate(p[0] + off * cam.zoom, p[1] - rise * cam.zoom); pen.rotate(dir * (0.42 * Math.sin(Math.min(1.9, u * 2.6)))); pen.translate(-p[0], -p[1]); glyph(l); pen.restore();
    }
  }

  // ---- one bolt: the zigzag that splits their logo, from the top of the window to the joint
  const BOLT = [[0, 0, 0], [46, 118, 26], [-22, 150, 40], [84, 372, 50], [6, 408, 62], [150, 700, 74], [66, 738, 86], [250, 1160, 100], [700, 2700, 150]]; // across, up, half width
  function bolt(t) {
    const k = prog(t, T.cut - 0.13, T.cut + 0.01), gone = prog(t, T.cut + 0.12, T.cut + 0.42); if (k <= 0 || gone >= 1) return;
    const HIT = VALVE + HANDLE - 14, total = 2700, low = total * (1 - E.in2(k)), z = 1 - E.in2(gone), L = [], M = [], Q = [];
    for (let i = 0; i < BOLT.length; i++) { const [x, y, w] = BOLT[i]; if (y < low) continue;
      if (i && !L.length && y > low) { const b = BOLT[i - 1], f = (low - b[1]) / (y - b[1]); const p = cam.p(X + lerp(b[0], x, f), HIT + low, 60); L.push(p); M.push(p); Q.push(p); }
      const h = w * z * 0.62, y1 = HIT + y; L.push(cam.p(X + x - h, y1, 60)); M.push(cam.p(X + x + h * 0.12, y1 - h * 0.1, 60)); Q.push(cam.p(X + x + h, y1, 60)); }
    const dark = ink !== C.ink, a = pen.ink(dark ? "#ffffff" : C.green), b = pen.ink(dark ? C.green : C.deep);
    for (let i = 1; i < L.length; i++) { pen.quad(L[i - 1][0], L[i - 1][1], L[i][0], L[i][1], M[i][0], M[i][1], M[i - 1][0], M[i - 1][1], a); pen.quad(M[i - 1][0], M[i - 1][1], M[i][0], M[i][1], Q[i][0], Q[i][1], Q[i - 1][0], Q[i - 1][1], b); }
  }
  function spark(t) { // short strokes thrown out where it lands
    const k = prog(t, T.cut, T.cut + 0.34); if (k <= 0 || k >= 1) return; const c = cam.p(X, VALVE + HANDLE - 14, 60), z = cam.zoom, e = E.out3(k);
    for (let i = 0; i < 18; i++) { const a = (i / 18) * TAU + hash(i) * 0.3, r1 = lerp(60, 250 + 170 * hash(i + 7), e) * z, r0 = lerp(40, r1 / z, E.in2(k)) * z; pen.line([c[0] + Math.cos(a) * r0, c[1] + Math.sin(a) * r0, c[0] + Math.cos(a) * r1, c[1] + Math.sin(a) * r1], (i % 3 ? 5 : 9) * z * (1 - k), i % 3 ? C.ink : C.green); }
  }

  // ---- the pipe that stays: standing up through the floor, a big nut on it. Z grows it as we fall in.
  const CIRC = Array.from({ length: 48 }, (_, i) => [Math.cos((i / 48) * TAU), Math.sin((i / 48) * TAU)]);
  const HEX = Array.from({ length: 6 }, (_, i) => [Math.cos((i / 6) * TAU + Math.PI / 6), Math.sin((i / 6) * TAU + Math.PI / 6)]);
  const slab = (shape, r, y0, y1, Z, col, turn = 0) => { // an upright slab with this outline, in one flat colour. Returns its top edge.
    const c = Math.cos(turn), s = Math.sin(turn), at = (y) => shape.map(([a, b]) => cam.p(X + (a * c - b * s) * r * Z, y, (a * s + b * c) * r * Z)), A = at(y0), B = at(y1); if (A.concat(B).some((p) => p[2] <= 0)) return null;
    const ink = pen.ink(col), n = shape.length; for (let i = 0, j = n - 1; i < n; j = i++) pen.quad(A[j][0], A[j][1], A[i][0], A[i][1], B[i][0], B[i][1], B[j][0], B[j][1], ink);
    fillPoly(B, col); return { A, B };
  };
  const turned = (t) => { let a = 0; T.lock.forEach((tl) => (a += (TAU / 9) * E.back(prog(t, tl - 0.15, tl + 0.08)))); return a; }; // three clicks of a spanner
  const HOLE = [["#aab5af", 1], ["#7d8a84", .72], ["#56625d", .5], [C.char, .34], ["#232826", .22], [C.ink, .13]];
  function stump(t, Z = 1, face = 1) {
    if (Z < 40) {
      const low = cam.el < 0.05, th = turned(t), wall = slab(CIRC, R, low ? -30 : 0, 52, Z, ink);
      if (wall && cam.el < 1.2) for (let j = 0; j < 5; j++) { const a = -Math.PI / 2 + [-0.95, -0.66, 0.5, 0.75, 1.1][j] - 0, q = [0.1, 0.3, 0.2, 0.45, 0.1][j], x = Math.cos(a - cam.az), z = -Math.sin(a - cam.az), p = cam.p(X + x * R * Z, 52 * q, z * R * Z), b = cam.p(X + x * R * Z, 50, z * R * Z); pen.line([p[0], p[1], b[0], b[1]], Math.max(0.8, 1.9 * cam.zoom), carved); }
      const nut = slab(HEX, NUT, 46, 88, Z, ink, th);
      if (nut) nut.A.forEach((p, i) => { const q = nut.B[i], c = [0, 0].map((_, k) => nut.A.reduce((s, v) => s + v[k], 0) / 6); if (cam.el < 1.3 && (p[1] > c[1] - 1 || cam.el < 0.05)) pen.line([lerp(p[0], q[0], 0.14), lerp(p[1], q[1], 0.14), lerp(p[0], q[0], 0.86), lerp(p[1], q[1], 0.86)], Math.max(0.8, 2.2 * cam.zoom), carved); });
      if (face) nutFace(t, Z, th);
      slab(CIRC, R, 80, HC, Z, ink);
    }
    if (face) hole(Z);
  }
  function nutFace(t, Z, th) { // seen from above: the nut's ring turns green and splits, like the logo
    const y = 88, g = E.out3(prog(t, T.lock[2], T.lock[2] + 0.16)), gap = 0.2 * E.back(prog(t, T.lock[2] - 0.02, T.lock[2] + 0.18)), w = Math.max(1, 2 * cam.zoom * Math.sqrt(Z)), at = (a, r) => { const b = Math.abs(((((a - th - Math.PI / 6) % (TAU / 6)) + TAU / 6) % (TAU / 6)) - TAU / 12), k = Math.cos(TAU / 12) / Math.cos(b); return cam.p(X + Math.cos(a) * r * k * Z, y, Math.sin(a) * r * k * Z); };
    if (cam.el < 0.02) return;
    fillPoly(Array.from({ length: 48 }, (_, i) => at((i / 48) * TAU, NUT * 0.985)), g > 0.02 ? C.paper : C.ink);
    for (const [half, col] of [[0, C.green], [1, C.deep]]) { // two halves of the ring, their ends cut on the slant
      const from = Math.PI / 2 - cam.az + half * Math.PI + gap, to = from + Math.PI - 2 * gap, ink = pen.ink(mixHex(C.paper, col, g)); let po = null, pi = null;
      for (let i = 0; i <= 30; i++) { const f = i / 30, sl = 0.24 * (gap / 0.2), o = at(lerp(from - sl, to - sl, f), NUT * 0.93), n = at(lerp(from + sl, to + sl, f), NUT * 0.69); if (po) pen.quad(po[0], po[1], o[0], o[1], n[0], n[1], pi[0], pi[1], ink); po = o; pi = n; }
    }
    if (g < 0.98) for (let i = 0; i < 6; i++) { const a = th + Math.PI / 6 + (i / 6) * TAU, p = at(a, NUT * 0.72), q = at(a, NUT * 0.92); pen.line([p[0], p[1], q[0], q[1]], w * (1 - g), C.ink); }
  }
  const ring = (r, y = HC) => CIRC.map(([a, b]) => cam.p(X + a * r, y, b * r));
  function hole(Z) { // looking down the pipe: its wall in steps of grey, darker the deeper it goes
    if (Z < 40) { const lip = ring(R * 0.97 * Z); fillPoly(lip, C.paper); }
    const discs = HOLE.map(([col, f], j) => { const r = R * 0.8 * Z * f ** (1 + 1.15 * Math.log10(Z)); return r * cam.zoom < 0.6 ? null : { col, r, pts: ring(r), j }; });
    let from = 0; discs.forEach((d, j) => { if (d && Z > 8 && fills(d.pts)) from = j; });
    discs.forEach((d, j) => { if (!d || j < from) return; if (Z > 8 && j === from && fills(d.pts)) wash(d.col); else { fillPoly(d.pts, d.col); if (j === 2) strokePoly(d.pts, Math.min(26, d.r * cam.zoom * 0.05), C.green); else if (j < 4) strokePoly(d.pts, Math.min(14, d.r * cam.zoom * 0.025), C.ink); } });
  }
  function fills(pts) { const v = cam.view, c = cam.p(X, HC, 0), far = Math.hypot(Math.max(c[0] - v.l, v.r - c[0]), Math.max(c[1] - v.t, v.b - c[1])); return pts.every((p) => p[2] <= 0 || Math.hypot(p[0] - c[0], p[1] - c[1]) > far * 1.02); }

  function spanner(t, Z = 1) {
    const into = E.out3(prog(t, T.crane + 0.55, T.lock[0] - 0.14)), out = E.in3(prog(t, T.lock[2] + 0.12, T.out + 0.16)); if (into <= 0 || out >= 1) return;
    const th = turned(t) + TAU / 12, slide = (1 - into) * 700 + out * 820, y = 72, c = Math.cos(th), s = Math.sin(th), at = (u, v) => { const x = (u + slide) * Z, z = v * Z; return cam.p(X + x * c - z * s, y, x * s + z * c); };
    const shape = (pts, col) => { const P = pts.map((p) => at(p[0], p[1])); if (P.some((p) => p[2] <= 0)) return; for (let i = 0; i + 3 < P.length; i += 2) pen.quad(P[i][0], P[i][1], P[i + 1][0], P[i + 1][1], P[i + 3][0], P[i + 3][1], P[i + 2][0], P[i + 2][1], pen.ink(col)); };
    const jaw = [], mouth = [], back = [], A = 2.42, N = 72, ap = NUT * Math.cos(TAU / 12) * 1.015;
    for (let i = 0; i <= N; i++) { const a = lerp(-A, A, i / N), b = Math.abs(a), r = b > TAU / 3 ? ap / Math.sin(b) : ap / Math.cos((((a + TAU) % (TAU / 6)) - TAU / 12)), o = lerp(98, 84, smooth(clamp((b - 1.5) / 0.9))) + 12 * Math.cos(a) ** 3 * (b < TAU / 4 ? 1 : 0);
      jaw.push([Math.cos(a) * o, Math.sin(a) * o], [Math.cos(a) * r, Math.sin(a) * r]); mouth.push([Math.cos(a) * (r + 5), Math.sin(a) * (r + 5)]); back.push([Math.cos(a) * (o - 6), Math.sin(a) * (o - 6)]); }
    const cut = (pts, w0, col) => { const P = pts.map((p) => at(p[0], p[1])); if (P.some((p) => p[2] <= 0)) return; pen.line(P.flatMap((p) => [p[0], p[1]]), w0 * cam.zoom * Math.min(6, Z), col); };
    shape(jaw, C.ink); shape([[96, -30], [96, 30], [128, -22], [128, 22], [176, -17], [176, 17], [300, -16], [300, 16]], C.ink);
    shape([[286, -20], [286, 20], [300, -23], [300, 23], [620, -25], [620, 25], [640, -18], [640, 18]], C.green); shape([[300, 4], [300, 23], [620, 4], [620, 25]], C.deep);
    cut(back.slice(9, 34), 1.5, C.paper); cut(back.slice(46, 60), 1.5, C.paper); cut([[140, -9], [284, -8]], 1.8, C.paper); cut([[166, 8], [250, 8]], 1.1, C.w1); for (let i = 0; i < 6; i++) cut([[340 + i * 40, -17], [350 + i * 40, 17]], 2.2, "#0b3f1f");
  }
  function floor(t, Z = 1) { // wet patches, once the water is off. They dry while the spanner works.
    if (cam.el < 0.03) return;
    for (const p of puddles) {
      const k = E.out3(prog(t, T.cut + 0.5 + p.t * 0.9, T.cut + 0.9 + p.t * 0.9)) * (1 - E.io3(prog(t, T.lock[0] - 0.3 + p.t * 0.4, T.lock[2] - 0.05 + p.t * 0.2))); if (k <= 0) continue;
      const at = (f, ox = 0) => Array.from({ length: 18 }, (_, i) => { const a = (i / 18) * TAU, r = p.r * f * k * (1 + 0.16 * Math.sin(2 * a + p.seed) + 0.09 * Math.sin(3 * a + p.seed * 2)); return cam.p(X + (p.x - X + Math.cos(a) * r + ox) * Z, 0, (p.z + Math.sin(a) * r + ox) * Z); }), o = at(1); if (o.some((q) => q[2] <= 0)) continue;
      const c = DAY[Math.floor(p.c * 4.999)]; fillPoly(o, c[0]); if (p.r > 9) fillPoly(at(0.62, p.r * 0.16), c[1]);
      if (p.r > 15) { const g = at(0.8); pen.line([g[11][0], g[11][1], g[12][0], g[12][1], g[13][0], g[13][1], g[14][0], g[14][1]], Math.max(1, p.r * 0.09 * cam.zoom), C.paper); }
    }
  }
  // the same nut, seen from above, as part of the drawing of the house
  function nutAt(p, k) {
    cam = above; cam.set(camera(T.craneEnd)); const c = cam.p(X, 88, 0); pen.save(); pen.translate(p[0], p[1]); pen.scaleBy(k); pen.translate(-c[0], -c[1]);
    stump(T.outEnd, 1, 1); pen.restore(); cam = main;
  }
  const apart = (t) => 46 * (1 - E.ioS(prog(t, T.in + 0.35, T.align + 0.08))); // how far the logo's halves still have to come
  function dawn(t) { // paper opens out from behind the tap, in the logo's own shape
    const k = prog(t, T.in + 0.4, T.inEnd - 0.05); if (k <= 0) return; const v = cam.view; if (k >= 1) { wash(C.paper); return; }
    const c = house.tapAt(), r = E.in2(k) * Math.hypot(v.r - v.l, v.b - v.t) * 1.1; fillPoly(HEX.map(([a, b]) => [c[0] + b * r, c[1] + a * r]), C.paper);
  }
  // their mark, drawn solid. x, y: its middle on screen. m: pixels for each of its parts. open: how far its halves are apart
  const part = (x, y, m, a, b) => [x + (a - 24.5) * m, y + (b - 25.5) * m];
  function halfMarks(x, y, m, open) {
    for (const h of halves) { const c = pen.ink(h.c ? C.deep : C.green), s = (h.c ? 1 : -1) * open * m, q = []; for (let i = 0; i < h.v.length; i += 2) { const p = part(x, y, m, h.v[i], h.v[i + 1]); q.push([p[0] + s * 4.7, p[1] + s * 2.1]); } for (let i = 0; i < h.t.length; i += 3) pen.tri(...q[h.t[i]], ...q[h.t[i + 1]], ...q[h.t[i + 2]], c); }
  }
  const BEND = [[33.6, 24.7], [21.5, 24.7]]; for (let i = 1; i <= 8; i++) { const u = i / 8, q = 1 - u; BEND.push([q * q * 21.5 + 2 * q * u * 16.2 + u * u * 16.2, q * q * 24.7 + 2 * q * u * 24.7 + u * u * 33]); }
  function tapMark(x, y, m) {
    const P = (a, b) => part(x, y, m, a, b), L = (pts, w, col) => pen.line(pts.flatMap(([a, b]) => P(a, b)), w * m, col);
    L(BEND, 3.7, C.green); L([[35.7, 22], [35.7, 27.4]], 1.8, C.deep); L([[13.7, 35.3], [19.1, 35.3]], 1.8, C.deep); L([[22.5, 18.4], [29.5, 18.4]], 1.1, C.deep); L([[26, 18.4], [26, 21.8]], 1.1, C.deep);
    for (const a of [22.5, 29.6]) disc(...P(a, 18.4), 1.4 * m, C.deep); fillPoly([[24.4, 27.4], [28, 27.4], [27.4, 28.7], [26.2, 29.2], [25, 28.7]].map(([a, b]) => P(a, b)), C.deep);
  }
  let lands = [960, 760];
  function mark(t) { // it sits on the house's own tap, and the camera brings that to the middle
    const [x0, y0, m] = house.tapAt(); halfMarks(x0, y0, m, apart(t)); tapMark(x0, y0, m);
    // the last drop: it swells under the tap, falls, and rings out where the number appears
    const x = x0 + (16.4 - 24.5) * K, top = y0 + (37 - 25.5) * K, s = prog(t, T.last, T.land), hang = E.out3(prog(s, 0, 0.42)), f = E.in2(prog(s, 0.42, 1)), z = cam.zoom;
    if (s > 0 && s < 1) { const L = 30 * hang * (1 + 0.5 * f), y = lerp(top + 8 * hang, lands[1], f) + L * 0.8; drop(pen, cam, cam.tx + (x - cam.cx) / z, cam.ty - (y - cam.cy) / z, 0, 0, -1, 0, L / z, C.green, C.deep, 0.72); }
    const r = prog(t, T.land, T.land + 0.75); if (r > 0 && r < 1) for (let i = 0; i < 3; i++) { const q = E.out3(prog(r, i * 0.12, 0.7 + i * 0.12)); if (q <= 0 || q >= 1) continue; const pts = []; for (let j = 0; j <= 44; j++) { const a = (j / 44) * TAU; pts.push(x + Math.cos(a) * q * (330 - i * 70), lands[1] + Math.sin(a) * q * (52 - i * 11)); } pen.line(pts, 5 * (1 - q), i === 1 ? C.deep : C.green); }
  }
  const house = createHouse({ pen, cam: main, T, W, H, tall, tools: { fillPoly, strokePoly, disc, wash, halves: halfMarks, tap: tapMark, K } });
  const NEAR = (NUT * Math.exp(MOVES[0][2].lz)) / house.nutSize; // how close the house's camera has to be for the nut to be the same size

  // ---- one frame
  function scene(t, live) {
    const v = cam.view, dark = t < T.cut - 0.02; ink = dark ? "#ffffff" : C.ink; carved = dark ? C.night : C.paper; water = dark ? NIGHT : DAY;
    if (t < T.out) {
      cam.set(camera(t));
      const flash = Math.exp(-7 * Math.max(0, t - T.cut + 0.02)); if (dark) wash(C.night); else if (flash > 0.02) wash(mixHex(C.paper, "#ffffff", flash));
      floor(t);
      const g = cam.p(0, 0, 0)[1], k = 1 - E.io3(prog(t, T.crane - 0.1, T.crane + 0.34));
      if (k > 0) { const m = lerp(cam.p(X, 0, 0)[0], W / 2, k), half = Math.max(W / 2 - v.l, v.r - W / 2) + 40; pen.line([m - half * k, g, m + half * k, g], 3.6, ink); }
      if (t < T.sink + 0.8) { spray(t, live, false); pool(t, live, 1, dark ? "#5c9a72" : C.w1, 0.55); stump(t, 1, 0); letters(t, live); streams(t, live); yPiece(t); spray(t, live, true); pool(t, live, 0, dark ? "#8fc0a0" : C.w2, 0.52); TAGS.forEach((q, i) => tag(q, i, t, live)); }
      else { stump(t, 1, 1); yPiece(t); }
      spanner(t); bolt(t); spark(t); return;
    }
    cam.set(house.view(t, NEAR));
    if (t < T.inEnd - 0.05) house.draw(t, live, NEAR, nutAt);
    if (t < T.out + 0.3) { cam = above; cam.set(camera(T.craneEnd)); spanner(t); cam = main; }
    dawn(t); if (t > T.in + 0.4) { house.water(t, live); mark(t, live); }
  }
  return {
    W, H, view: cam.view, makeTags, logo: { x: 0, K },
    setLanding: (x, y) => { lands = [x, y]; },
    // does the picture move by itself at this moment? Water does, and so does a crew at work.
    alive: (t) => t < T.cut || (t > T.set && t < T.off + 0.14),
    // k: device pixels for one unit of the frame. x, y: where the frame's corner sits on the canvas, in device pixels.
    draw(t, k, x, y, live) {
      const c = pen.canvas, v = cam.view; v.l = -x / k; v.t = -y / k; v.r = (c.width - x) / k; v.b = (c.height - y) / k;
      pen.frame(k, x, y, C.paper); scene(clamp(t, 0, T.still), live); pen.flush();
    },
  };
}
