// The Lightning Plumbers opening, drawn live. createFilm(pen, letters, halves, tall).draw(t, ...) paints the picture
// for time t. Same way of working as the Coppice film it grew from: flat shapes on the graphics chip, moved by scroll.
//
// The story: "geyser" bursts. One bolt, the one from their logo, and the water is off. A spanner turns the nut, we
// drop down the pipe, run under the street, and come up at night with the bakkie there and the lights coming on.
// Then every drop in the sky swirls into the logo, and the last one falls from it and leaves the phone number.
import { TAU, C, clamp, lerp, prog, smooth, E, hash, norm, noise, Camera, tube, drop, strokePart } from "./core.js";
import { G, buildWord, buildBurst, fly, buildPuddles, buildPipes, buildMountain, HOUSES, buildSky } from "./world.js";

// Every moment in the film, in seconds.
export const T = {
  growEnd: 1.25, cut: 1.62, sink: 2.55, crane: 3.45, craneEnd: 4.4, lock: [4.72, 5.02, 5.32], dive: 5.62, diveEnd: 6.4,
  pipes: 6.27, swing: 6.5, swingEnd: 7.2, surge: 7.25, burst: 7.7, surgeEnd: 7.82,
  town: 8.05, wide: 9, drive: 8.35, park: 9.45, crew: 9.35, lights: 9.55, f4: 11.2, markAt: 12.1, align: 12.55, solid: 12.63, last: 12.8, land: 13.4, still: 14.8,
};
// The frame the film was composed in. Everything here and in words.js is measured in it.
export const FRAME = { wide: { W: 1920, H: 1080 }, tall: { W: 1080, H: 1920 } };

const SIZE = 460, HC = 100, R = 36, NUT = 62, ARM = 104, TOP = 232, JOIN = 132; // the Y-piece: joint, pipe, nut, reach, height, fork
const WATER = [[C.ink, "#2c322f"], [C.char, "#4b5154"], [C.w3, "#75827c"], [C.w1, "#a3afa9"], [C.w2, "#d2dad5"]];
const K = 7.2; // the logo: units for each of its own 47 parts
const mixHex = (a, b, k) => { const p = parseInt(a.slice(1), 16), q = parseInt(b.slice(1), 16), m = (s) => Math.round(lerp((p >> s) & 255, (q >> s) & 255, k)); return `#${((1 << 24) | (m(16) << 16) | (m(8) << 8) | m(0)).toString(16).slice(1)}`; };

export function createFilm(pen, glyphs, halves, tall) {
  const { W, H } = tall ? FRAME.tall : FRAME.wide, cam = new Camera(W, H, 1);

  // ---- build the world
  const word = buildWord(glyphs, SIZE), X = word.X;
  const ends = [[X - ARM, TOP, 0], [X + ARM, TOP, 0]];
  const burst = buildBurst(ends), puddles = buildPuddles(X), sky = buildSky(X, tall, tall ? 760 : 860);
  const houses = [[0, 1, 0], [-640, .5, 1], [-905, .42, 2], [-1160, .5, 0], [735, .47, 2], [1000, .52, 1], [1270, .42, 0]].map(([dx, s, kind], i) => ({ ...HOUSES[kind], x: X + dx + (i ? 0 : 96), s, i, at: T.town + (i ? 0.28 + Math.abs(dx) / 3200 : -0.2), lit: T.lights + (i ? 0.1 + Math.abs(dx) / 1500 : 0) }));
  houses.forEach((h) => (h.tap *= h.s));
  const pipes = buildPipes(X, houses), mountain = buildMountain(1600, 400, 9), ZONE = [X, 1750], LOGO = [X, 1755];
  { // share the drops between the two halves of the logo, evenly over their surface
    const T3 = []; let sum = 0;
    for (const h of halves) for (let i = 0; i < h.t.length; i += 3) { const [a, b, c] = [0, 1, 2].map((j) => [h.v[h.t[i + j] * 2], h.v[h.t[i + j] * 2 + 1]]), A = Math.abs((b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1])) / 2; sum += A; T3.push({ a, b, c, end: sum, half: h.c }); }
    sky.forEach((s, i) => { const at = ((i + 0.5) / sky.length) * sum, q = T3.find((x) => x.end >= at) || T3[T3.length - 1]; let u = hash(i * 1.31), v = hash(i * 4.17 + 3); if (u + v > 1) { u = 1 - u; v = 1 - v; }
      s.to = [q.a[0] + (q.b[0] - q.a[0]) * u + (q.c[0] - q.a[0]) * v, q.a[1] + (q.b[1] - q.a[1]) * u + (q.c[1] - q.a[1]) * v]; s.half = q.half; });
  }

  // ---- camera moves: each eases from wherever the last one left it
  const START = tall ? { x: 0, y: 560, z: 0, az: 0, el: 0, lz: Math.log(0.63) } : { x: 0, y: 262, z: 0, az: 0, el: 0, lz: 0 };
  const MOVES = [
    [T.crane, T.craneEnd, { x: X, y: HC, el: 1.55, az: -TAU / 6, lz: Math.log(tall ? 4 : 4.7) }, E.io3],
    [T.diveEnd - 0.0002, T.diveEnd - 0.0001, { x: X, y: -170, el: 1.5, az: -0.6, lz: Math.log(0.86) }, E.lin],
    [T.diveEnd, T.swing + 0.1, { lz: Math.log(1.12), az: -0.35 }, E.out3],
    [T.swing, T.swingEnd, { x: X, y: tall ? -330 : -300, el: 0, az: 0, lz: Math.log(tall ? 0.86 : 1) }, E.io3],
    [T.surge, T.surgeEnd, { x: X, y: tall ? 210 : 130, az: -0.7, lz: Math.log(tall ? 2 : 2.2) }, E.io5],
    [T.surgeEnd - 0.05, T.wide, { x: tall ? X + 158 : X - 150, y: tall ? 545 : 268, az: 0, lz: Math.log(tall ? 0.9 : 1.04) }, E.ioS],
    [T.f4, T.markAt, { x: X, y: ZONE[1] - 150, lz: 0 }, E.io3],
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
  function piece(a, b, r0, r1, col, cut = C.paper, lines = 3) {
    const p = cam.v(a), q = cam.v(b), dx = q[0] - p[0], dy = q[1] - p[1], l = Math.hypot(dx, dy) || 1, nx = -dy / l, ny = dx / l, A = r0 * p[2], B = r1 * q[2];
    pen.quad(p[0] + nx * A, p[1] + ny * A, q[0] + nx * B, q[1] + ny * B, q[0] - nx * B, q[1] - ny * B, p[0] - nx * A, p[1] - ny * A, pen.ink(col));
    if (cut && A > 5) for (let j = 0; j < lines; j++) { const f = [-0.62, -0.42, 0.7][j], m = [0.1, 0.34, 0.2][j], n = [0.9, 0.7, 0.55][j], w = Math.max(0.8, A * [0.075, 0.05, 0.05][j]); pen.line([lerp(p[0], q[0], m) + nx * A * f, lerp(p[1], q[1], m) + ny * A * f, lerp(p[0], q[0], n) + nx * B * f, lerp(p[1], q[1], n) + ny * B * f], w, cut); }
  }
  function glyph(l, col = C.ink) {
    const v = l.v, t = l.t, c0 = pen.ink(col), q = l.q || (l.q = new Float64Array(v.length));
    for (let i = 0; i < v.length; i += 2) { cam.q(l.x + v[i], v[i + 1], 0); q[i] = cam.x; q[i + 1] = cam.y; }
    for (let i = 0; i < t.length; i += 3) { const a = t[i] * 2, b = t[i + 1] * 2, c = t[i + 2] * 2; pen.tri(q[a], q[a + 1], q[b], q[b + 1], q[c], q[c + 1], c0); }
  }

  // ---- the word, bursting
  const press = (t) => lerp(0.5, 1, smooth(clamp(t / T.growEnd)));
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
    if (!lag) pen.line(line, 3.2 * cam.zoom, C.ink); else pen.line(line, 2 * cam.zoom, C.paper);
  }
  function streams(t, live) {
    const p = press(Math.min(t, T.cut)), s = after(t);
    for (const j of burst.jets) {
      const wob = 1 + 0.035 * Math.sin(live * 7 + j.seed), pts = [], rad = [], n = 20, v = [j.v[0] * (1 + 0.05 * Math.sin(live * 5.2 + j.seed * 3)), j.v[1] * wob, j.v[2]], life = j.life * (0.94 + 0.06 * Math.sin(live * 9 + j.seed * 2));
      for (let i = 0; i <= n; i++) { const a = s + (life * i) / n, q = fly(j.o, v, a, p); if (q[1] < 30) break; pts.push(q); rad.push((1 - 0.55 * clamp(s * 1.2)) * j.r * (1 - 0.86 * (i / n) ** 0.8) * (0.8 + 0.2 * p) * (s > 0 ? Math.min(1, 0.25 + i * 0.12) : 1)); }
      if (pts.length > 2) tube(pen, cam, pts, rad, 1, j.r > 9 ? C.ink : j.r > 6.5 ? C.char : C.w1, j.r > 9 ? C.paper : null, j.seed, false);
    }
  }
  function spray(t, live, front) {
    const p = press(Math.min(t, T.cut)), s = after(t), clock = live * 0.62 + Math.min(t, T.cut) * 0.5;
    for (const d of burst.drops) {
      if ((d.z > 0) !== front) continue;
      const u = (clock / d.life + d.phase) % 1, a = u * d.life * (0.55 + 0.45 * p) + s; if (u < 0.05) continue;
      const q = fly(d.o, d.v, a, p); if (q[1] < 26) continue;
      const vx = d.v[0] * p, vy = d.v[1] * p - G * a, vz = d.v[2] * p, m = Math.hypot(vx, vy, vz) || 1, c = WATER[Math.floor(d.c * 4.999)];
      drop(pen, cam, q[0], q[1], q[2], vx / m, vy / m, vz / m, d.s * (0.7 + 0.5 * u), c[0], c[1], 0.56);
    }
  }
  function yPiece(t) { // what the bolt knocks off: the fork and its two open arms
    const s = Math.max(0, t - T.cut - 0.03) * 1.45; pen.save();
    if (s > 0) { const p = cam.p(X, HC, 0), z = cam.zoom; pen.translate(p[0] + z * 330 * s, p[1] - z * (1150 * s - 0.5 * 3000 * s * s)); pen.rotate(4.6 * s); pen.translate(-p[0], -p[1]); if (s > 1.7) { pen.restore(); return; } }
    for (const g of [-1, 1]) piece([X, JOIN - 8, 0], [X + g * ARM * 0.93, TOP - 8, 0], R, R, C.ink);
    for (const g of [-1, 1]) piece([X + g * ARM * 0.79, TOP - 26, 0], [X + g * (ARM + 5), TOP + 6, 0], R + 11, R + 11, C.ink, C.paper, 2);
    piece([X, HC - 2, 0], [X, JOIN + 14, 0], R, R, C.ink, null); piece([X, HC, 0], [X, HC + 26, 0], R + 12, R + 12, C.ink, C.paper, 2);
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
      paint(g, g.w + 8, 76, sharp * TS * START_ZOOM, (x) => { x.translate(4, 4); x.fillStyle = C.paper; x.strokeStyle = C.ink; x.lineWidth = 3.5; x.beginPath(); x.roundRect(0, 0, g.w, 68, 10); x.fill(); x.stroke(); x.fillStyle = C.ink; x.font = `600 32px ${font}`; x.textAlign = "center"; x.fillText(g.text, g.w / 2, 45); });
    }
    paint(SIDE, 270, 150, Math.min(3, sharp * 1.3), (x) => { // what is painted on the side of the bakkie
      x.fillStyle = C.green; x.font = `800 62px ${font}`; x.fillText("24/7", 4, 66);
      x.fillStyle = C.char; for (let i = 0; i < 4; i++) x.fillRect(150, 26 + i * 13, [92, 78, 98, 70][i], 3.6);
      x.fillStyle = C.green; x.font = `800 29px ${font}`; x.fillText("072 571 6179", 34, 134);
    });
  }
  const SIDE = {};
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
    const total = 2700, low = total * (1 - E.in2(k)), z = 1 - E.in2(gone), L = [], M = [], Q = [];
    for (let i = 0; i < BOLT.length; i++) { const [x, y, w] = BOLT[i]; if (y < low) continue;
      if (i && !L.length && y > low) { const b = BOLT[i - 1], f = (low - b[1]) / (y - b[1]); const p = cam.p(X + lerp(b[0], x, f), HC + low, 60); L.push(p); M.push(p); Q.push(p); }
      const h = w * z * 0.62, y1 = HC + y; L.push(cam.p(X + x - h, y1, 60)); M.push(cam.p(X + x + h * 0.12, y1 - h * 0.1, 60)); Q.push(cam.p(X + x + h, y1, 60)); }
    const a = pen.ink(C.green), b = pen.ink(C.deep);
    for (let i = 1; i < L.length; i++) { pen.quad(L[i - 1][0], L[i - 1][1], L[i][0], L[i][1], M[i][0], M[i][1], M[i - 1][0], M[i - 1][1], a); pen.quad(M[i - 1][0], M[i - 1][1], M[i][0], M[i][1], Q[i][0], Q[i][1], Q[i - 1][0], Q[i - 1][1], b); }
  }
  function spark(t) { // short strokes thrown out where it lands
    const k = prog(t, T.cut, T.cut + 0.34); if (k <= 0 || k >= 1) return; const c = cam.p(X, HC, 60), z = cam.zoom, e = E.out3(k);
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
      const low = cam.el < 0.05, th = turned(t), wall = slab(CIRC, R, low ? -30 : 0, 52, Z, C.ink);
      if (wall && cam.el < 1.2) for (let j = 0; j < 5; j++) { const a = -Math.PI / 2 + [-0.95, -0.66, 0.5, 0.75, 1.1][j] - 0, q = [0.1, 0.3, 0.2, 0.45, 0.1][j], x = Math.cos(a - cam.az), z = -Math.sin(a - cam.az), p = cam.p(X + x * R * Z, 52 * q, z * R * Z), b = cam.p(X + x * R * Z, 50, z * R * Z); pen.line([p[0], p[1], b[0], b[1]], Math.max(0.8, 1.9 * cam.zoom), C.paper); }
      const nut = slab(HEX, NUT, 46, 88, Z, C.ink, th);
      if (nut) nut.A.forEach((p, i) => { const q = nut.B[i], c = [0, 0].map((_, k) => nut.A.reduce((s, v) => s + v[k], 0) / 6); if (cam.el < 1.3 && (p[1] > c[1] - 1 || cam.el < 0.05)) pen.line([lerp(p[0], q[0], 0.14), lerp(p[1], q[1], 0.14), lerp(p[0], q[0], 0.86), lerp(p[1], q[1], 0.86)], Math.max(0.8, 2.2 * cam.zoom), C.paper); });
      if (face) nutFace(t, Z, th);
      slab(CIRC, R, 80, HC, Z, C.ink);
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
    const into = E.out3(prog(t, T.crane + 0.55, T.lock[0] - 0.14)), out = E.in3(prog(t, T.lock[2] + 0.12, T.dive + 0.16)); if (into <= 0 || out >= 1) return;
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
  function floor(t, Z = 1) { // wet patches, once the water is off
    if (cam.el < 0.03) return;
    for (const p of puddles) {
      const k = E.out3(prog(t, T.cut + 0.5 + p.t * 0.9, T.cut + 0.9 + p.t * 0.9)); if (k <= 0) continue;
      const at = (f, ox = 0) => Array.from({ length: 18 }, (_, i) => { const a = (i / 18) * TAU, r = p.r * f * k * (1 + 0.16 * Math.sin(2 * a + p.seed) + 0.09 * Math.sin(3 * a + p.seed * 2)); return cam.p(X + (p.x - X + Math.cos(a) * r + ox) * Z, 0, (p.z + Math.sin(a) * r + ox) * Z); }), o = at(1); if (o.some((q) => q[2] <= 0)) continue;
      const c = WATER[Math.floor(p.c * 4.999)]; fillPoly(o, c[0]); if (p.r > 9) fillPoly(at(0.62, p.r * 0.16), c[1]);
      if (p.r > 15) { const g = at(0.8); pen.line([g[11][0], g[11][1], g[12][0], g[12][1], g[13][0], g[13][1], g[14][0], g[14][1]], Math.max(1, p.r * 0.09 * cam.zoom), C.paper); }
    }
  }
  function dive(t) {
    const k = prog(t, T.dive, T.diveEnd), Z = Math.exp(9.4 * lerp(E.in2(k), k, 0.3));
    if (Z < 60) { floor(t, Z); stump(t, Z); spanner(t, Z); } else hole(Z);
  }

  // ---- under the street
  const NEAR = ["#eef2ef", "#a9b5af", "#6b7872", "#434d49"], FAR = [C.w3, "#47524d", "#343c38", "#2a312e"];
  function ground() {
    const v = cam.view, y0 = cam.p(cam.tx, 0, 0)[1]; if (y0 > v.b + 40) return;
    const z = cam.zoom, n = Math.ceil((v.r - v.l + 40) / 40);
    [C.nightDn, "#5c6964", "#464f4b", C.char, "#24292a", C.ink].forEach((col, j) => {
      const yb = y0 + (j ? (j * 9 + 3) * z : 0), c = pen.ink(col), end = Math.max(v.b + 40, yb + 40); let px = 0, py = 0;
      for (let i = 0; i <= n; i++) { const x = v.l - 20 + ((v.r - v.l + 40) * i) / n, y = yb + (j ? 5 * noise((cam.tx + (x - W / 2) / z) / 70 + j * 5, j) * z : 0); if (i) { pen.tri(px, py, x, y, x, end, c); pen.tri(px, py, x, end, px, end, c); } px = x; py = y; }
    });
  }
  function drawPipes(g, far) {
    const v = cam.view, y0 = cam.p(cam.tx, 0, 0)[1]; if (Math.abs(cam.el) < 0.3 && y0 > v.b + 20) return;
    const pal = far ? FAR : NEAR; pen.save(); band(y0 + 2 - Math.max(0, cam.el) * 5200, y0 + 20000);
    for (let d = 3; d >= 0; d--) {
      for (const l of pipes.limbs) if (l.depth === d) { const k = E.out3(prog(g, l.t0, l.t1)); if (k > 0) tube(pen, cam, l.pts, l.rad, k, l.main && far ? NEAR[0] : pal[d], d === 0 && (!far || l.main) ? C.ink : null, l.seed, false); }
    }
    if (!far) for (const j of pipes.joints) { const k = E.back(prog(g, j.t, j.t + 0.08)); if (k > 0 && j.r > 4) { const w = j.r * 0.9; piece(j.p.map((q, i) => q - j.d[i] * w), j.p.map((q, i) => q + j.d[i] * w), j.r * 1.5 * k, j.r * 1.5 * k, j.r > 10 ? NEAR[0] : j.r > 6 ? NEAR[1] : NEAR[2], null); } }
    pen.restore();
  }
  function feeds(t) { // the street's own main, and the water going back on, house by house
    for (const f of pipes.feeds) {
      const g = E.io3(prog(t, T.town - 0.1, T.town + 0.75)); if (g <= 0) continue; tube(pen, cam, f.pts, f.rad, g, NEAR[1], null, 3, false);
      const on = prog(t, f.h.lit - 0.55, f.h.lit); if (on > 0) strokePart(pen, f.pts.map((p) => cam.v(p)), E.ioS(on), 7 * cam.zoom, C.green);
    }
    const p = cam.p(X, -205, 0), z = cam.zoom; if (t > T.town) disc(p[0], p[1], 30 * z, NEAR[0]);
  }
  function pulse(t) { // pressure coming back up the pipe
    const u = prog(t, T.surge - 0.05, T.burst); if (u <= 0 || u >= 1) return;
    const y = lerp(-900, 60, E.io5(clamp(u * 1.02))), a = cam.p(X, Math.max(-620, y - 230), 0), b = cam.p(X, Math.min(-4, y), 0); if (y > -620) pen.line([a[0], a[1], b[0], b[1]], 24 * cam.zoom, C.green);
  }

  // ---- the street at night
  const stroke = (pts, h, k, w, col) => { if (k > 0) strokePart(pen, wpts(pts, h.x, 0, h.s), k, w, col); };
  function house(h, t) {
    const k = prog(t, h.at, h.at + 0.95); if (k <= 0) return; const L = (a, b) => E.ioS(prog(k, a, b)), w = lerp(2.3, 3.6, h.i ? 0 : 1) * cam.zoom, solid = E.out3(prog(k, 0.25, 0.6)), lit = E.out3(prog(t, h.lit, h.lit + 0.09));
    if (solid > 0) { pen.globalAlpha = solid; fillPoly(wpts([[-h.w, 0], [-h.w, h.h], [h.w, h.h], [h.w, 0]], h.x, 0, h.s), C.nightUp); fillPoly(wpts(h.roof, h.x, 0, h.s), C.nightDn); if (h.gable) fillPoly(wpts(h.gable, h.x, 0, h.s), C.nightDn); pen.globalAlpha = 1; }
    stroke([[-h.w, 0], [-h.w, h.roof[0][1]]], h, L(0.05, 0.3), w, C.line); stroke([[h.w, h.roof[0][1]], [h.w, 0]], h, L(0.4, 0.62), w, C.line);
    stroke([...h.roof, h.roof[0]], h, L(0.15, 0.62), w, C.line); if (h.gable) stroke(h.gable, h, L(0.4, 0.75), w, C.line);
    if (h.geyser && !h.i && L(0.5, 0.8) > 0) { const [gx, gy, gw] = h.geyser, g = E.back(prog(k, 0.55, 0.85)), a = cam.p(h.x + gx - gw / 2, gy * g, 0), b = cam.p(h.x + gx + gw / 2, gy * g, 0), z = cam.zoom; if (g > 0.4) { for (const s of [-0.32, 0.32]) { const q = cam.p(h.x + gx + gw * s, 232, 0), e = cam.p(h.x + gx + gw * s, gy, 0); pen.line([q[0], q[1], e[0], e[1]], 5 * z, C.line); } pen.line([a[0], a[1], b[0], b[1]], 45 * z, C.line); pen.line([a[0], a[1], b[0], b[1]], 38 * z, "#cfd8d3"); for (const s of [-0.3, 0.3]) { const q = lerp(a[0], b[0], 0.5 + s); pen.line([q, a[1] - 18 * z, q, a[1] + 18 * z], 4 * z, C.char); } } }
    for (const q of h.win) {
      if (lit > 0) { const [x, y] = q[0], m = 16, W1 = q[2][0] - x, H1 = q[1][1] - y; pen.globalAlpha = 0.13 * lit; fillPoly(wpts([[x - m, y - m], [x - m, y + H1 + m], [x + W1 + m, y + H1 + m], [x + W1 + m, y - m]], h.x, 0, h.s), C.paper); pen.globalAlpha = 1; }
      if (L(0.55, 0.75) > 0) fillPoly(wpts(q, h.x, 0, h.s), mixHex(C.nightDn, "#ffffff", lit * L(0.55, 0.75)));
      stroke([...q, q[0]], h, L(0.5, 0.85), w * 0.9, C.line); const mx = (q[0][0] + q[2][0]) / 2; if (k > 0.8) stroke([[mx, q[0][1]], [mx, q[1][1]]], h, 1, w * 0.8, lit > 0.5 ? C.nightUp : C.line);
    }
    stroke(h.door, h, L(0.6, 0.9), w, C.line);
  }
  function range(t) { // the Helderberg behind it all
    const k0 = prog(t, T.town - 0.35, T.town + 1.1); if (k0 <= 0 || t > T.markAt) return;
    const s = tall ? 0.95 : 1, base = lerp(H * 0.756, cam.p(cam.tx, 0, 0)[1], 0.7), bx = W / 2 + (tall ? 150 : 60) + ((tall ? X + 158 : X - 150) - cam.tx) * 0.35, half = (l, i) => l.map((p) => [bx + p[0] * s, base - p[1] * s]);
    { const o = E.out3(prog(k0, 0, 0.5)), top = half(mountain[0]), c = pen.ink("#0a3319", o); for (let i = 1; i < top.length; i++) { pen.tri(top[i - 1][0], top[i - 1][1], top[i][0], top[i][1], top[i][0], base, c); pen.tri(top[i - 1][0], top[i - 1][1], top[i][0], base, top[i - 1][0], base, c); } }
    mountain.forEach((l, i) => strokePart(pen, half(l), E.io3(prog(k0, i * 0.045, 0.6 + i * 0.045)), i ? 2 : 3.6, i ? "#1d5c34" : "#58a872"));
  }
  function bakkie(t, live) {
    const k = prog(t, T.drive, T.park); if (k <= 0) return; const e = 1 - (1 - k) ** 2.6, x = X + (tall ? 330 : 345) + 1500 * (1 - e), z = cam.zoom, nod = -5 * Math.exp(-7 * Math.max(0, t - T.park + 0.12)) * Math.sin(Math.max(0, t - T.park + 0.12) * 17) * (k > 0.9 ? 1 : 0);
    const P = (pts) => pts.map(([a, b]) => cam.p(x + a, b + (b > 40 ? nod * (1 - a / 400) : 0), 0)), body = (pts, col, w = 3.4) => { const q = P(pts); fillPoly(q, col); strokePoly(q, w * z, C.ink); };
    { const c = pen.ink(C.paper, 0.13), a = P([[6, 62]])[0], b = P([[-470, 3], [-150, 3]]), d = P([[-470, 112]])[0]; pen.tri(a[0], a[1], b[0][0], b[0][1], d[0], d[1], c); pen.tri(a[0], a[1], b[1][0], b[1][1], b[0][0], b[0][1], c); } // headlights
    body([[112, 40], [112, 182], [124, 190], [392, 190], [398, 40]], C.paper); // the canopy
    body([[2, 34], [2, 78], [16, 96], [46, 164], [58, 172], [118, 172], [118, 34]], C.paper); // the cab
    body([[104, 40], [104, 84], [404, 84], [404, 40]], C.paper); // the tray, with the number along it
    fillPoly(P([[26, 100], [51, 158], [58, 162], [104, 162], [104, 100]]), "#2b3a3f"); { const q = P([[70, 100], [70, 162]]); pen.line([q[0][0], q[0][1], q[1][0], q[1][1]], 3 * z, C.paper); }
    fillPoly(P([[2, 30], [2, 44], [30, 44], [30, 30]]), C.ink); fillPoly(P([[4, 54], [6, 74], [20, 74], [16, 54]]), "#ffffff");
    { const p = P([[84, 70]])[0], m = 0.78 * z; logo(p[0], p[1], m, 0, 0); }
    if (SIDE.pic) { const p = P([[128, 190]])[0]; pen.save(); pen.translate(p[0], p[1]); pen.scaleBy(z); pen.place(SIDE.pic, 0, 0, 270, 150); pen.restore(); }
    for (const wx of [62, 332]) { const p = cam.p(x + wx, 25, 0), a = (x + wx) / 25; disc(p[0], p[1], 27 * z, C.ink); disc(p[0], p[1], 15 * z, "#cfd8d3"); for (let i = 0; i < 5; i++) { const b = -a + (i / 5) * TAU; disc(p[0] + Math.cos(b) * 10 * z, p[1] + Math.sin(b) * 10 * z, 3 * z, C.char); } disc(p[0], p[1], 4 * z, C.char); }
  }
  // the crew: navy shirts, green caps, a reflective band, cut out with a light edge so they read against the night
  const SKIN = ["#8a5a3c", "#c08a66", "#5f3c29"];
  function person(x, y, f, o) { // f: which way they face. o: the joints, in a body 160 high
    const S = 1.2, z = cam.zoom * S, at = (p) => { const q = cam.p(x + p[0] * f * S, y + p[1] * S, 0); return [q[0], q[1]]; }, flat = (pts) => pts.flatMap(at);
    const draw = (edge) => {
      const e = edge ? 5 : 0, c = (v) => (edge ? C.paper : v);
      for (const l of o.legs) pen.line(flat(l), (16 + e) * z, c(C.navy)); for (const l of o.legs) { const a = l[l.length - 1]; pen.line(flat([[a[0] - 2, a[1]], [a[0] + 10, a[1] - 1]]), (9 + e) * z, c(C.ink)); }
      if (o.back) pen.line(flat(o.back), (11 + e) * z, c(C.navy));
      pen.line(flat([o.hip, o.chest]), (31 + e) * z, c(C.navy)); if (!edge) { const m = [lerp(o.hip[0], o.chest[0], 0.45), lerp(o.hip[1], o.chest[1], 0.45)]; pen.line(flat([[m[0] - 14, m[1]], [m[0] + 14, m[1]]]), 4.5 * z, C.w4); }
      const h = at(o.head); disc(h[0], h[1], (13 + e / 2) * z, c(SKIN[o.skin])); const cap = []; for (let i = 0; i <= 10; i++) { const a = Math.PI * (i / 10); cap.push([o.head[0] + Math.cos(a) * 14.5, o.head[1] + 3 + Math.sin(a) * 13]); } if (!edge) fillPoly(cap.map(at), C.green); pen.line(flat([[o.head[0] + 4, o.head[1] + 4], [o.head[0] + 22, o.head[1] + 3]]), (4.5 + e) * z, c(C.green));
      if (o.tool && !edge) o.tool(at, z);
      for (const a of o.arms) { pen.line(flat(a), (10.5 + e) * z, c(C.navy)); if (!edge) { const p = at(a[a.length - 1]); disc(p[0], p[1], 6.2 * z, SKIN[o.skin]); } }
    };
    draw(true); draw(false);
  }
  function crew(t, live) {
    const g = prog(t, T.crew, T.crew + 0.75); if (g <= 0) return; const e = E.out3(g), walk = (1 - e) * Math.sin(g * 16) * 13, w = X + 420; // they come from the bakkie
    const legs = (a) => [[[-5, 78], [-9 - a, 38], [-10 - a * 1.6, 5]], [[5, 78], [9 + a, 38], [10 + a * 1.6, 5]]];
    { // one with the new geyser on the shoulder
      const x = lerp(w, X + (tall ? 215 : 210), e), b = Math.sin(live * 2.2) * 1.2; person(x, 0, -1, { skin: 1, hip: [0, 82], chest: [1, 118 + b], head: [8, 146 + b], legs: legs(walk), arms: [[[4, 118 + b], [20, 126 + b], [16, 158 + b]]], back: [[-4, 118], [-18, 130], [-22, 158 + b]],
        tool: (at, z) => { const p = at([-52, 176 + b]), q = at([52, 176 + b]); pen.line([p[0], p[1], q[0], q[1]], 45 * z, C.ink); pen.line([p[0], p[1], q[0], q[1]], 39 * z, "#cfd8d3"); const s = at([52, 176 + b]); disc(s[0], s[1], 19 * z, C.char); disc(s[0], s[1], 6 * z, C.w1); pen.line([...at([-40, 184 + b]), ...at([30, 184 + b])], 3 * z, C.paper); } });
    }
    { // one digging where the pipe goes down
      const x = lerp(w, X - 268, e), d = e < 1 ? 0 : Math.sin(live * 3), q = 6 * d; person(x, 0, -1, { skin: 2, hip: [-6, 80], chest: [12, 110 - q * 0.4], head: [27, 134 - q * 0.6], legs: legs(e < 1 ? walk : 6), arms: [[[14, 110], [34, 92 - q], [46, 74 - q * 1.4]], [[8, 110], [16, 88], [28, 92 - q * 0.6]]],
        tool: (at, z) => { pen.line([...at([18, 104 - q * 0.3]), ...at([66, 34 - q * 2])], 5 * z, C.w2); fillPoly([[58, 38 - q * 2], [76, 44 - q * 2], [86, 8 - q * 2.2], [70, 8 - q * 2.2]].map(at), C.w1); } });
      if (e > 0.98) { const k = E.out3(prog(t, T.crew + 0.7, T.crew + 1.1)); if (k > 0) fillPoly(wpts([[-64, 0], [-38, 20 * k], [-6, 32 * k], [24, 17 * k], [48, 0]], X - 390, 0, 1), "#5c6964"); }
    }
    { // one kneeling at the standpipe with the spanner
      const x = lerp(w, X - 92, e), k = e < 1 ? 0 : 1, m = k * Math.sin(live * 2.4) * 5; person(x, 0, 1, { skin: 0, hip: [-6, lerp(82, 50, k)], chest: [6, lerp(118, 88, k)], head: [18, lerp(146, 115, k)], legs: k ? [[[-8, 48], [16, 40], [12, 5]], [[-8, 48], [-14, 10], [-36, 7]]] : legs(walk), arms: [[[10, 88 + (1 - k) * 30], [30, lerp(96, 74, k)], [50, lerp(90, 76, k) + m]]],
        tool: (at, z) => { if (!k) return; pen.line([...at([44, 74 + m * 1.2]), ...at([92, 72])], 8 * z, C.ink); pen.line([...at([44, 74 + m * 1.2]), ...at([90, 72])], 4.5 * z, C.w2); } });
    }
  }

  // ---- the drops: thrown up out of the pipe, left hanging as stars, then gathered into the logo
  const mk = (x, y, half, open) => [LOGO[0] + (x - 24.5) * K + (half ? 1 : -1) * 34 * open, LOGO[1] - (y - 25.5) * K + (half ? -1 : 1) * 15 * open];
  const apart = (t) => 1 - E.back(prog(t, T.align - 0.16, T.align + 0.1));
  function drops(t, live) {
    if (t < T.burst || t > T.solid + 0.32) return; const g = (t - T.burst) / 1.35, open = apart(t), gone = 1 - E.in2(prog(t, T.solid, T.solid + 0.28));
    for (const s of sky) {
      const u = prog(g, s.t * 0.5, s.t * 0.5 + 0.6); if (u <= 0) continue; const e = E.io3(prog(t, T.f4 + 0.42 * s.h2, T.f4 + 0.42 * s.h2 + 0.95));
      const go = 1 - (1 - u) ** 2.4, tw = 1 + 0.35 * Math.sin(live * 1.6 + s.h * 40); let x = lerp(X, s.p[0], go), y = lerp(HC, s.p[1], go) + 210 * Math.sin(Math.PI * go) * (0.4 + s.h), z = s.p[2] * go, dx = 0, dy = -1, L = u < 1 ? lerp(30, s.s, E.in2(u)) : s.s * tw, a, b;
      if (u < 1) { const v = norm([s.p[0] - X, (s.p[1] - HC) * (1.2 - go * 1.3), 0]); dx = lerp(v[0], 0, E.in3(u)); dy = lerp(v[1], -1, E.in3(u)); }
      const c = s.h3 < 0.16 ? [C.pale, C.green] : ["#ffffff", "#bcd2c4"]; a = c[0]; b = c[1];
      if (e > 0) { const to = mk(s.to[0], s.to[1], s.half, open), q = s.h * TAU + e * 3.4, w = Math.sin(Math.PI * e), nx = lerp(x, to[0], e) + Math.cos(q) * 400 * w * s.h2, ny = lerp(y, to[1], e) + Math.sin(q) * 330 * w * s.h2, r = q + 1.7;
        x = nx; y = ny; z = lerp(z, 0, e) + (s.h3 < 0.12 ? 700 : 260) * w * (s.h - 0.3); dx = lerp(dx, Math.cos(r), w) + (e >= 1 ? 0 : 0); dy = lerp(-1, Math.sin(r), w); L = lerp(L, lerp(26, 40, s.h3), e) * gone;
        if (e > 0.16) { const k = clamp((e - 0.16) / 0.2); a = k < 1 ? mixHex(a, s.half ? C.deep : C.green, Math.round(k * 6) / 6) : s.half ? C.deep : C.green; b = s.half ? "#0b3f1f" : "#24963f"; } }
      const m = Math.hypot(dx, dy) || 1; drop(pen, cam, x, y, z, dx / m, dy / m, 0, L, a, b, 0.6);
    }
  }
  function dawn(t) { // paper opens out from behind the logo, in the logo's own shape
    const k = prog(t, T.f4 + 0.3, T.f4 + 0.98); if (k <= 0) return; const v = cam.view; if (k >= 1) { wash(C.paper); return; }
    const c = cam.p(LOGO[0], LOGO[1], 0), y = Math.max(c[1], v.t + (v.b - v.t) * 0.3), r = E.in2(k) * Math.hypot(v.r - v.l, v.b - v.t) * 1.25; fillPoly(HEX.map(([a, b]) => [c[0] + b * r, y + a * r]).map((p, i) => [c[0] + Math.sin((i / 6) * TAU) * r, y + Math.cos((i / 6) * TAU) * r]), C.paper);
  }
  // their mark, drawn solid. x, y: its middle on screen. m: pixels for each of its parts. open: how far its halves are apart
  function logo(x, y, m, open, tap) {
    const P = (a, b, s = 0) => [x + (a - 24.5) * m + s * 34 / K * m * open, y + (b - 25.5) * m + s * 15 / K * m * open];
    for (const h of halves) { const c = pen.ink(h.c ? C.deep : C.green), s = h.c ? 1 : -1, q = []; for (let i = 0; i < h.v.length; i += 2) q.push(P(h.v[i], h.v[i + 1], s)); for (let i = 0; i < h.t.length; i += 3) pen.tri(...q[h.t[i]], ...q[h.t[i + 1]], ...q[h.t[i + 2]], c); }
    const L = (pts, w, col) => pen.line(pts.flatMap(([a, b]) => P(a, b)), w * m, col), bend = [[33.6, 24.7], [21.5, 24.7]]; for (let i = 1; i <= 8; i++) { const u = i / 8, q = 1 - u; bend.push([q * q * 21.5 + 2 * q * u * 16.2 + u * u * 16.2, q * q * 24.7 + 2 * q * u * 24.7 + u * u * 33]); }
    if (tap > 0) { pen.globalAlpha = tap; } L(bend, 3.7, C.green); L([[35.7, 22], [35.7, 27.4]], 1.8, C.deep); L([[13.7, 35.3], [19.1, 35.3]], 1.8, C.deep); L([[22.5, 18.4], [29.5, 18.4]], 1.1, C.deep); L([[26, 18.4], [26, 21.8]], 1.1, C.deep);
    for (const a of [22.5, 29.6]) { const p = P(a, 18.4); disc(p[0], p[1], 1.4 * m, C.deep); } { const p = [[24.4, 27.4], [28, 27.4], [27.4, 28.7], [26.2, 29.2], [25, 28.7]].map(([a, b]) => P(a, b)); fillPoly(p, C.deep); } pen.globalAlpha = 1;
  }
  let lands = [960, 760];
  function mark(t) {
    const k = E.out3(prog(t, T.solid - 0.14, T.solid + 0.2)); if (k <= 0) return; const c = cam.p(LOGO[0], LOGO[1], 0);
    pen.globalAlpha = 1; if (k < 1) { pen.save(); pen.translate(c[0], c[1]); pen.scaleBy(lerp(0.94, 1, k)); pen.translate(-c[0], -c[1]); if (k > 0.25) logo(c[0], c[1], K * c[2], apart(t), k); pen.restore(); } else logo(c[0], c[1], K * c[2], apart(t), 0);
    // the last drop: it swells under the tap, falls, and rings out where the number appears
    const x = c[0] + (16.4 - 24.5) * K, y0 = c[1] + (37 - 25.5) * K, s = prog(t, T.last, T.land), hang = E.out3(prog(s, 0, 0.42)), f = E.in2(prog(s, 0.42, 1));
    if (s > 0 && s < 1) { const wx = cam.tx + (x - cam.cx) / cam.zoom, y = lerp(y0 + 8 * hang, lands[1], f), wy = cam.ty - (y + 24 * hang - cam.cy) / cam.zoom; drop(pen, cam, lerp(wx, cam.tx + (lands[0] - cam.cx) / cam.zoom, f * 0), wy, 0, 0, -1, 0, 30 * hang * (1 + 0.5 * f), C.green, C.deep, 0.72); }
    const r = prog(t, T.land, T.land + 0.75); if (r > 0 && r < 1) for (let i = 0; i < 3; i++) { const q = E.out3(prog(r, i * 0.12, 0.7 + i * 0.12)); if (q <= 0 || q >= 1) continue; const pts = []; for (let j = 0; j <= 44; j++) { const a = (j / 44) * TAU; pts.push(x + Math.cos(a) * q * (330 - i * 70), lands[1] + Math.sin(a) * q * (52 - i * 11)); } pen.line(pts, 5 * (1 - q), i === 1 ? C.deep : C.green); }
  }

  // ---- one frame
  function scene(t, live) {
    const v = cam.view; cam.set(camera(t));
    if (t < T.dive) {
      const flash = t > T.cut - 0.02 ? Math.exp(-7 * (t - T.cut + 0.02)) : 0; if (flash > 0.02) wash(mixHex(C.paper, "#d4ecda", flash));
      floor(t);
      const g = cam.p(0, 0, 0)[1], k = 1 - E.io3(prog(t, T.crane - 0.1, T.crane + 0.34));
      if (k > 0) { const m = lerp(cam.p(X, 0, 0)[0], W / 2, k), half = Math.max(W / 2 - v.l, v.r - W / 2) + 40; pen.line([m - half * k, g, m + half * k, g], 3.6, C.ink); }
      if (t < T.sink + 0.8) { spray(t, live, false); pool(t, live, 1, C.w1, 0.55); stump(t, 1, 0); letters(t, live); streams(t, live); yPiece(t); spray(t, live, true); pool(t, live, 0, C.w2, 0.52); TAGS.forEach((q, i) => tag(q, i, t, live)); }
      else stump(t, 1, 1);
      spanner(t); bolt(t); spark(t);
    } else if (t < T.diveEnd) dive(t);
    else if (t < T.burst + 0.3) {
      const up = t < T.surge ? 1 - smooth(prog(cam.el, 0, 0.5)) : 1; wash(C.ink);
      if (up > 0) { const y0 = cam.p(cam.tx, 0, 0)[1], dy = (1 - up) * -(y0 - v.t + 140 * cam.zoom); pen.save(); pen.translate(0, dy); wash(C.night, v.t - H, y0 + 1); ground(); if (y0 > v.t - 20 && t <= T.surge) stump(t, 1, 0); pen.restore(); }
      drawPipes(t - T.pipes); pulse(t);
      if (t > T.surge) { house(houses[0], t); stump(t, 1, 0); drops(t, live); }
    } else {
      if (t < T.f4 + 0.98) {
        wash(C.night); range(t); ground(); drawPipes(5, true); feeds(t);
        for (let i = houses.length - 1; i >= 0; i--) house(houses[i], t);
        bakkie(t, live); stump(t, 1, 0); crew(t, live);
      }
      dawn(t); drops(t, live); if (t > T.solid - 0.2) mark(t);
    }
  }
  return {
    W, H, view: cam.view, makeTags, logo: { x: 0, K },
    setLanding: (x, y) => { lands = [x, y]; },
    // does the picture move by itself at this moment? Water does, and so does a crew at work.
    alive: (t) => t < T.cut || (t > T.burst && t < T.f4 + 0.1),
    // k: device pixels for one unit of the frame. x, y: where the frame's corner sits on the canvas, in device pixels.
    draw(t, k, x, y, live) {
      const c = pen.canvas, v = cam.view; v.l = -x / k; v.t = -y / k; v.r = (c.width - x) / k; v.b = (c.height - y) / k;
      pen.frame(k, x, y, C.paper); scene(clamp(t, 0, T.still), live); pen.flush();
    },
  };
}
