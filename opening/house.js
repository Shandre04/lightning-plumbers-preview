// The second half of the film: the camera pulls out of the nut and it turns out to sit on a new geyser, in the roof of
// a house that is cut open for us, at night. Two of the crew settle the geyser, the hot water runs down the wall, the
// bathroom tap comes on. Then we push in on that tap, which is the tap in their logo.
import { TAU, C, clamp, lerp, prog, smooth, E, strokePart } from "./core.js";
import { buildMountain, HOUSES } from "./world.js";

// Everything is measured from the middle of the house, at the ground. wall: up to the ceiling. rise: from there to the
// top of the roof. wallX: the inside wall the pipe runs in. part: how big one unit of their logo is on the bathroom tap.
const SIZES = {
  wide: { half: 440, eave: 494, wall: 330, rise: 372, wallX: 74, tank: [330, 64], nut: 25, part: 2.9, tapY: 206, roofCrew: 1.26, streetCrew: 1.42, home: 1.3, van: [-1118, -52, 1.26], kerb: 26, view: { x: -262, y: 338, zoom: 1 } },
  tall: { half: 446, eave: 500, wall: 400, rise: 410, wallX: 150, tank: [372, 82], nut: 27, part: 4.1, tapY: 256, roofCrew: 1.62, streetCrew: 1.7, home: 1.66, van: [-150, -330, 1.46], kerb: 150, view: { x: 0, y: 412, zoom: 1 } },
};
const ROOM = C.paper, ROOF = "#1a5a33", DIM = "#0f4425", CUT = "#eef2ef", ROAD = "#101613";
const SHIRT = "#1a2530", PANTS = "#263a58";

export function createHouse({ pen, cam, T, W, H, tall, tools }) {
  const S = tall ? SIZES.tall : SIZES.wide, { fillPoly, strokePoly, disc, wash, halves, tap, K } = tools;
  const mountain = buildMountain(1600, 430, 8), deck = S.wall + 14, tankY = deck + 26 + S.tank[1];
  const at = (pts) => pts.map((p) => cam.p(p[0], p[1], 0)), shape = (pts, col) => fillPoly(at(pts), col);
  const line = (pts, w, col) => pen.line(at(pts).flatMap((p) => [p[0], p[1]]), w * cam.zoom, col);
  const box = (x0, y0, x1, y1, col) => shape([[x0, y0], [x0, y1], [x1, y1], [x1, y0]], col);
  const bump = (x, y, w, h, r) => { const out = []; for (const [cx, cy, a] of [[x + w - r, y + h - r, 0], [x + r, y + h - r, 1], [x + r, y + r, 2], [x + w - r, y + r, 3]]) for (let i = 0; i <= 5; i++) { const q = ((a + i / 5) * TAU) / 4; out.push([cx + Math.cos(q) * r, cy + Math.sin(q) * r]); } return out; };

  // ---- the camera: out of the nut to the whole house, then in on the tap until it is as big as in their logo
  const drop = (t) => 20 * (1 - E.back(prog(t, T.set - 0.12, T.set + 0.12))); // the geyser comes down onto its stand
  const TAP = [S.wallX - 13 - 12.1 * S.part, S.tapY], close = { x: TAP[0], y: TAP[1] - 155 / (K / S.part), zoom: K / S.part };
  function view(t, start) {
    const a = E.io3(prog(t, T.out, T.outEnd)), b = E.io3(prog(t, T.in, T.inEnd)), G = [0, tankY + 20], z = Math.exp(lerp(Math.log(start), Math.log(S.view.zoom), a)), f = (S.view.zoom / z) * a;
    const s = { x: G[0] + (S.view.x - G[0]) * f, y: G[1] + (S.view.y - G[1]) * f, z: 0, az: 0, el: 0, zoom: z };
    if (b > 0) { const n = Math.exp(lerp(0, Math.log(close.zoom / S.view.zoom), b)), g = 1 - (1 - b) / n; s.zoom = S.view.zoom * n; s.x = lerp(S.view.x, close.x, g); s.y = lerp(S.view.y, close.y, g); }
    const k = t - T.set; if (k > 0 && k < 0.3) s.oy = 5 * Math.exp(-14 * k) * Math.sin(k * 70);
    return s;
  }

  // ---- outside
  function range() {
    const p = cam.p(cam.tx * 0.6 + (tall ? 0 : -120), 0, 0), z = cam.zoom, s = tall ? 1.05 : 1.15, half = (l) => l.map((q) => [p[0] + q[0] * s * z, p[1] - (q[1] * s + 40) * z]), top = half(mountain[0]), c = pen.ink("#0a3319");
    for (let i = 1; i < top.length; i++) pen.quad(top[i - 1][0], top[i - 1][1], top[i][0], top[i][1], top[i][0], p[1], top[i - 1][0], p[1], c);
    mountain.forEach((l, i) => pen.line(half(l).flat(), (i ? 2 : 3.4) * z, i ? "#1b5631" : "#4f9d68"));
  }
  function neighbour(h, x, s) {
    const P = (pts) => pts.map(([a, b]) => [x + a * s, b * s]), w = 3;
    shape(P([[-h.w, 0], [-h.w, h.h], [h.w, h.h], [h.w, 0]]), C.nightUp); shape(P(h.roof), C.nightDn); if (h.gable) shape(P(h.gable), C.nightDn);
    line(P([[-h.w, 0], [-h.w, h.roof[0][1]], ...h.roof, [h.w, h.roof[0][1]], [h.w, 0]]), w, "#8fb79c"); if (h.gable) line(P(h.gable), w, "#8fb79c");
    h.win.forEach((q, i) => { shape(P(q), i === 1 ? C.w4 : C.nightDn); line(P([...q, q[0]]), w * 0.8, "#8fb79c"); });
  }
  function street() {
    const v = cam.view, y = cam.p(0, 0, 0)[1], z = cam.zoom; if (y > v.b + 40) return;
    wash(C.nightDn, y); wash(ROAD, y + S.kerb * z); pen.line([v.l - 40, y + S.kerb * z, v.r + 40, y + S.kerb * z], 5 * z, "#5c6964");
  }

  // ---- the house
  function shell(t) {
    const { half, eave, wall, rise, wallX } = S, inner = (y) => eave * (1 - (y - wall) / rise);
    shape([[-eave + 10, wall], [0, wall + rise], [eave - 10, wall]], ROOF);
    { const g = pen.ink("#2a7044"); for (const f of [-0.56, 0.56]) { const x = f * eave * 0.72, a = at([[x - 7, deck], [x - 7, wall + rise * (1 - Math.abs(x) / eave)], [x + 7, wall + rise * (1 - Math.abs(x) / eave)], [x + 7, deck]]); pen.quad(a[0][0], a[0][1], a[1][0], a[1][1], a[2][0], a[2][1], a[3][0], a[3][1], g); } }
    line([[-inner(wall + rise * 0.72) + 6, wall + rise * 0.72], [inner(wall + rise * 0.72) - 6, wall + rise * 0.72]], 12, "#2a7044");
    box(-half, 0, half, wall, DIM); box(-half, 0, wallX, wall, ROOM); // the dark side, and the bathroom with its light on
    { // tiles, a little behind everything
      const top = S.tapY + 4 * S.part + (tall ? 60 : 44); box(-half, 0, wallX, top, "#e6efe8");
      const n = tall ? 7 : 8, w = (wallX + half) / n; for (let i = 1; i < n; i++) line([[-half + w * i, 0], [-half + w * i, top]], 2, ROOM); for (let y = top - w; y > 10; y -= w) line([[-half, y], [wallX, y]], 2, ROOM); line([[-half, top], [wallX, top]], 4, "#bcd2c4");
    }
    { const lx = (-half + wallX) / 2, y = wall - (tall ? 74 : 58); line([[lx, wall], [lx, y + 20]], 3, C.ink); shape([[lx - 32, y], [lx - 13, y + 24], [lx + 13, y + 24], [lx + 32, y]], C.deep); }
    { // the other side: a dark bedroom, the moon at the window, and a bed somebody jumped out of
      const x = (wallX + half) / 2 - 24, y = wall * 0.5, w = tall ? 74 : 92, h = tall ? 116 : 92; box(x - w, y, x + w, y + h, C.nightDn); line([[x - w, y], [x - w, y + h], [x + w, y + h], [x + w, y], [x - w, y]], 6, "#8fb79c"); line([[x, y], [x, y + h]], 4, "#8fb79c");
      { const q = cam.p(x + w * 0.52, y + h * 0.62, 0); disc(q[0], q[1], 11 * cam.zoom, C.w4); }
      const b0 = wallX + 40, b1 = half - 26, k = tall ? 1.25 : 1; box(b1 - 12, 6, b1, 116 * k, "#1b5631"); box(b0, 22, b1 - 12, 52 * k, "#1b5631"); box(b0, 6, b0 + 10, 60 * k, "#1b5631"); shape(bump(b1 - 74, 52 * k, 58, 24 * k, 10), "#8fb79c"); shape([[b0 + 10, 48 * k], [b0 + 22, 66 * k], [b0 + 90, 58 * k], [b1 - 96, 84 * k], [b1 - 70, 52 * k], [b1 - 92, 34], [b0 + 10, 30]], "#4f9d68");
    }
    // everything the saw went through: walls, ceiling, roof
    box(-half - 13, -4, -half + 13, wall, CUT); box(half - 13, -4, half + 13, wall, CUT); box(wallX - 13, 0, wallX + 13, wall, CUT); box(-half - 13, wall - 9, half + 13, deck, CUT); box(-half - 13, -9, half + 13, 6, CUT);
    line([[-eave - 16, wall - 14], [0, wall + rise + 4], [eave + 16, wall - 14]], 24, CUT);
  }
  const pipe = () => [[S.wallX, tankY - S.tank[1] * 0.4], [S.wallX, S.tapY + 0.8 * S.part], [S.wallX - 13, S.tapY + 0.8 * S.part]];
  function hotPipe(t) { // it leaves the geyser, drops down inside the wall, and turns out to the tap
    const p = pipe(), w = tall ? 13 : 10; line(p, w + 5, C.ink); line(p, w, "#9fb0a8"); const k = prog(t, T.run, T.flow); if (k > 0) strokePart(pen, at(p), E.ioS(k), w * cam.zoom, C.green);
  }
  function tank(t, start) {
    const y = tankY + drop(t), [L, R0] = S.tank, wide = 1 + 1.4 * (1 - smooth(prog(t, T.out, T.out + 0.45))), R = R0 * wide, z = cam.zoom; // so close, its edges are out of sight
    for (const x of [-L * 0.3, L * 0.3]) { box(x - 26, deck, x + 26, deck + 12, "#2a7044"); box(x - 12, deck, x + 12, deck + 34, C.ink); }
    if (wide > 1.01) { box(-L * 2, y - R, L * 2, y + R, C.paper); return; }
    shape(bump(-L / 2 - 3, y - R - 3, L + 6, R * 2 + 6, 30), C.ink); shape(bump(-L / 2, y - R, L, R * 2, 27), C.char); box(-L / 2 + 30, y - R, L / 2 - 30, y + R, C.paper);
    box(-L / 2 + 30, y - R, L / 2 - 30, y - R * 0.62, C.w4); for (const x of [-L * 0.33, L * 0.33]) line([[x, y - R], [x, y + R]], 5, C.w2);
    if (z < 3) for (let i = 0; i < 3; i++) line([[L * 0.17, y + R * (0.34 - i * 0.2)], [L * (0.29 - i * 0.03), y + R * (0.34 - i * 0.2)]], 4, C.w2);
  }

  // ---- the bathroom
  const tapAt = () => { const c = cam.p(TAP[0], TAP[1], 0); return [c[0], c[1], S.part * c[2]]; };
  const x1 = S.wallX - 13, x0 = x1 - (tall ? 330 : 292), h = tall ? 122 : 94, m = S.part, sx = TAP[0] - 8.1 * m, sy = TAP[1] - 11 * m, rim = h + 4;
  function water(t, live) {
    const on = prog(t, T.flow, T.flow + 0.16), off = prog(t, T.off, T.off + 0.14);
    if (on > 0 && off < 1) { // the water, with a light side
      const a = lerp(sy, rim - 26, E.in2(on)), top = lerp(sy, rim - 26, E.in2(off)), wob = (y) => Math.sin(live * 9 + y / 14) * 1.1, pts = []; for (let i = 0; i <= 8; i++) { const y = lerp(top, a, i / 8); pts.push([sx + wob(y), y]); }
      line(pts, 3.5 * m, "#9db4a7"); line(pts.map(([x, y]) => [x - 0.7 * m, y]), 1.1 * m, "#ffffff");
      if (on >= 1) for (let i = 0; i < 6; i++) { const u = (live * 1.7 + i / 6) % 1, d = (i % 2 ? 1 : -1) * (8 + i * 3), p = cam.p(sx + d * u * 1.7 * (m / 2.9), rim - 6 + 60 * u * (1 - u) * (m / 2.9), 0); disc(p[0], p[1], 3 * (1 - u * 0.5) * cam.zoom * (m / 2.9), "#9db4a7"); }
    }
  }
  function bath(t, live) {
    const fill = smooth(prog(t, T.flow, T.in)); water(t, live);
    for (let i = 0; i < 4; i++) { // steam: it is hot again
      const s = (live * 0.24 + i / 4) % 1, k = fill * Math.sin(Math.PI * s); if (k < 0.02) continue; const bx = lerp(x0 + 40, sx - 34, i / 3), by = rim + 14 + s * (tall ? 150 : 104), pts = []; for (let j = 0; j <= 14; j++) pts.push([bx + Math.sin(j * 0.62 + live * 1.1 + i * 2) * (5 + j * 0.5) * (m / 2.9), by + j * 4.4 * (m / 2.9)]);
      pen.globalAlpha = k * 0.95; line(pts, 5.5 * (m / 2.9), "#a9bdb1"); pen.globalAlpha = 1;
    }
    shape([[x0 + 4, h], [x0 + 16, 34], [x0 + 46, 15], [x1 - 40, 15], [x1 - 14, 34], [x1 - 4, h]], C.deep); line([[x0 - 10, h], [x1, h]], 12, C.ink); line([[x0 + 28, h - 24], [x0 + 38, 44]], 4, "#2ba84a"); for (const x of [x0 + 56, x1 - 50]) box(x - 7, 4, x + 7, 17, C.ink);
  }

  // ---- people. f: which way they face. o: the joints, in a body 160 high
  function person(x, y, f, s, o) {
    const z = cam.zoom * s, P = (p) => { const q = cam.p(x + p[0] * f * s, y + p[1] * s, 0); return [q[0], q[1]]; }, flat = (pts) => pts.flatMap(P), shirt = o.shirt || SHIRT, pants = o.pants || PANTS;
    const [hx, hy] = o.hip, [cx, cy] = o.chest, l = Math.hypot(cx - hx, cy - hy) || 1, nx = (cy - hy) / l, ny = -(cx - hx) / l, side = (p, w, e) => [[p[0] - nx * (w + e), p[1] - ny * (w + e)], [p[0] + nx * (w + e), p[1] + ny * (w + e)]];
    const limb = (pts, w0, w1, col, e) => { for (let i = 1; i < pts.length; i++) { const a = P(pts[i - 1]), b = P(pts[i]), k0 = lerp(w0, w1, (i - 1) / (pts.length - 1)) + e, k1 = lerp(w0, w1, i / (pts.length - 1)) + e; pen.line([a[0], a[1], b[0], b[1]], (k0 + k1) * 0.5 * z, col); disc(b[0], b[1], (k1 / 2) * z, col); if (i === 1) disc(a[0], a[1], (k0 / 2) * z, col); } };
    const arm = (a, e) => { limb(a, 9, 7.5, e ? C.paper : o.skin, e); if (!e) { const m = [lerp(a[0][0], a[1][0], 0.72), lerp(a[0][1], a[1][1], 0.72)]; limb([a[0], m], 13, 13.5, shirt, 0); disc(...P(a[a.length - 1]), 5.4 * z, o.skin); } else limb([a[0], a[1]], 13, 13, C.paper, e); };
    const draw = (e) => {
      const c = (v) => (e ? C.paper : v);
      if (o.back) arm(o.back, e);
      for (const g of o.legs) { limb(g, 17, 12, c(pants), e); const q = g[g.length - 1], d = o.toe || 1; pen.line(flat([[q[0] - 5 * d, q[1] - 1], [q[0] + 13 * d, q[1] - 2]]), (9 + e) * z, c(o.shoe || C.ink)); }
      { const a = side([hx, hy - 4], 12, e / 2), b = side([cx, cy - 6], 16.5, e / 2), d = side([cx, cy + 6], 12, e / 2); fillPoly([P(a[0]), P(b[0]), P(d[0]), P(d[1]), P(b[1]), P(a[1])], c(shirt)); if (e) fillPoly([P(a[0]), P(b[0]), P(b[1]), P(a[1])], C.paper); }
      if (o.gown && !e) { fillPoly([P([hx - 15, hy + 4]), P([hx + 15, hy + 4]), P([hx + 19, 34]), P([hx - 19, 34])], shirt); pen.line(flat([[hx - 14, hy + 5], [hx + 14, hy + 5]]), 5 * z, C.paper); }
      const h = o.head, tilt = o.tilt || 0; limb([[cx, cy + 4], [lerp(cx, h[0], 0.7), lerp(cy, h[1], 0.7)]], 9, 9, c(o.skin), e); disc(...P(h), (12.6 + e / 2) * z, c(o.skin));
      if (!e) { // hair or a cap, an ear, and which way they look
        const R = (a, r) => P([h[0] + Math.cos(a + tilt) * r, h[1] + Math.sin(a + tilt) * r]), cap = []; for (let i = 0; i <= 12; i++) cap.push(R(lerp(o.cap ? 0.1 : 0.42, Math.PI * (o.cap ? 1.02 : 1.16), i / 12), 13.8)); if (!o.bald) { if (!o.cap) cap.push(R(Math.PI * 0.98, 7.5)); fillPoly(cap, o.hair || "#1b1512"); }
        if (o.cap) pen.line([...R(0.16, 9), ...R(0.1, 24)], 4.2 * z, o.hair); disc(...R(Math.PI * 0.98, 3.5), 2.5 * z, mixDown(o.skin));
        if (o.badge !== false) disc(...P([lerp(hx, cx, 0.78) + 6, lerp(hy, cy, 0.78)]), 3 * z, C.green);
      } else if (o.cap) pen.line([...P([h[0] + 8, h[1] + 3]), ...P([h[0] + 24, h[1] + 3])], (4.2 + e) * z, C.paper);
      if (o.tool && !e) o.tool(P, z);
      for (const a of o.arms) arm(a, e);
    };
    if (o.edge !== 0) draw(o.edge || 5); draw(0);
  }
  const mixDown = (hex) => { const n = parseInt(hex.slice(1), 16), k = 0.78; return `#${((1 << 24) | (Math.round(((n >> 16) & 255) * k) << 16) | (Math.round(((n >> 8) & 255) * k) << 8) | Math.round((n & 255) * k)).toString(16).slice(1)}`; };
  const BROWN = "#8a5a3c", TAN = "#c08a66", DARK = "#5f3c29", GREY = "#5d6a70";
  function roofCrew(t, live) { // one on each side of the geyser: steadying it down, then tightening it up
    const s = S.roofCrew, d = drop(t) / s, x = S.tank[0] / 2 + (tall ? 34 : 50) , done = prog(t, T.set + 0.1, T.set + 0.5), turn = Math.sin(live * 2.6) * 6 * done;
    const legs = [[[-8, 46], [14, 40], [10, 5]], [[-8, 46], [-12, 9], [-34, 6]]], y = (tankY - deck) / s;
    person(-x, deck, 1, s, { skin: TAN, cap: true, hair: GREY, hip: [-8, 48], chest: [2, 86], head: [13, 110 + d * 0.3], tilt: -0.12, legs, arms: [[[4, 86], [20, 72 + turn * 0.4], [lerp(38, 34, done), lerp(y + 16 + d, y - 2 + turn, done)]]], back: [[2, 86], [22, 88], [40, y + 26 + d]],
      tool: (P, z) => { if (done > 0.3) { const a = P([32, y - 3 + turn]), b = P([54, y + 4]); pen.line([...a, ...b], 7 * z, C.ink); pen.line([...a, ...b], 3.6 * z, C.w2); } } });
    person(x, deck, 1 - 2, s, { skin: DARK, hip: [-8, 48], chest: [3, 85], head: [14, 109], tilt: -0.1, legs, arms: [[[5, 85], [22, 84 + d * 0.4], [40, y + 22 + d]]], back: [[2, 84], [18, 66], [36, y - 14 + d]] });
  }
  function owner(t, live) { // whoever phoned: in a gown at 23:00, towel ready
    const up = E.back(prog(t, T.flow + 0.12, T.flow + 0.42)), hop = Math.abs(Math.sin(live * 3.2)) * 3 * up, x = -S.half + (tall ? 82 : 84), h = (a, b) => lerp(a, b, up);
    person(x, hop, 1, S.home, { edge: 0, badge: false, gown: true, shirt: C.green, pants: "#c08a66", shoe: C.ink, skin: TAN, hair: "#3a2a22", hip: [0, 80], chest: [1, 118], head: [6, 145], tilt: h(-0.05, 0.16), legs: [[[-6, 78], [-7, 40], [-8, 6]], [[6, 78], [7, 40], [8, 6]]], arms: [[[5, 116], [h(20, 25), h(100, 128)], [h(27, 34), h(118, 158)]]], back: [[-3, 116], [h(12, -20), h(96, 130)], [h(24, -24), h(112, 160)]],
      tool: (P, z) => { const a = P([h(27, 34), h(116, 160)]); pen.save(); pen.translate(a[0], a[1]); pen.rotate(h(0, -0.5) + Math.sin(live * 6.4) * 0.16 * up); pen.fillStyle = C.deep; pen.fillRect(-9 * z, -2 * z, 18 * z, 46 * z); pen.fillStyle = C.paper; pen.fillRect(-9 * z, 32 * z, 18 * z, 4 * z); pen.restore(); } });
  }

  // ---- the bakkie, as it stands in their own photo, and the one who fetches the tools
  const SIDE = {}, DOOR = {};
  function makeSigns(paint, font, sharp) {
    paint(SIDE, 236, 146, Math.min(4, sharp * S.van[2] * 1.2), (x) => {
      x.fillStyle = "#e3e9e5"; x.beginPath(); x.roundRect(14, 24, 98, 62, 9); x.fill(); x.beginPath(); x.roundRect(124, 24, 96, 62, 9); x.fill();
      x.fillStyle = C.green; x.font = `800 41px ${font}`; x.fillText("24/7", 21, 70); x.fillStyle = C.char; for (let i = 0; i < 4; i++) x.fillRect(133, 34 + i * 12.5, [66, 60, 76, 70][i], 3.2);
      x.fillStyle = C.deep; x.font = `800 17px ${font}`; x.fillText("LIGHTNING", 10, 133); x.textAlign = "right"; x.fillText("072 571 6179", 226, 133); x.textAlign = "left";
    });
    paint(DOOR, 92, 14, Math.min(6, sharp * S.van[2] * 2), (x) => { x.fillStyle = C.ink; x.font = `800 8.6px ${font}`; x.fillText("LIGHTNING", 2, 10); const w = x.measureText("LIGHTNING").width; x.font = `400 8.6px ${font}`; x.fillText("PLUMBERS", 2 + w, 10); });
  }
  function bakkie() {
    const [x, y, s] = S.van, z = cam.zoom * s, P = (pts) => pts.map(([a, b]) => cam.p(x + a * s, y + b * s, 0)), body = (pts, col, w = 3) => { const q = P(pts); fillPoly(q, col); strokePoly(q, w * z, C.ink); };
    { const a = P([[4, 92]])[0], b = P([[-210, 4], [-60, 4]]), d = P([[-210, 120]])[0], c = pen.ink(C.paper, 0.1); pen.tri(a[0], a[1], b[0][0], b[0][1], d[0], d[1], c); pen.tri(a[0], a[1], b[1][0], b[1][1], b[0][0], b[0][1], c); }
    { const a = P([[-6, 3], [430, 3]]); pen.line([a[0][0], a[0][1], a[1][0], a[1][1]], 9 * z, "#070a08"); }
    fillPoly(P([[150, 28], [150, 70], [404, 70], [404, 44], [384, 28]]), C.ink);
    body([[182, 104], [181, 196], [190, 207], [400, 206], [412, 196], [420, 104]], C.paper); // the canopy, rounded at the back
    body([[182, 63], [182, 103], [417, 103], [417, 63]], C.paper); // the drop side
    body([[2, 44], [3, 84], [24, 134], [66, 192], [78, 201], [172, 203], [178, 196], [178, 36], [146, 36], [140, 58], [122, 72], [98, 72], [80, 58], [74, 36], [10, 36]], C.paper); // the cab, with its short nose
    fillPoly(P([[1, 36], [0, 58], [38, 58], [44, 46], [44, 36]]), C.ink); fillPoly(P([[8, 70], [10, 92], [33, 90], [31, 70]]), "#ffffff"); strokePoly(P([[8, 70], [10, 92], [33, 90], [31, 70]]), 2 * z, C.ink);
    fillPoly(P([[60, 137], [84, 185], [92, 190], [157, 190], [160, 184], [160, 137]]), "#2b3a3f"); fillPoly(P([[31, 138], [70, 191], [76, 193], [44, 138]]), "#2b3a3f"); fillPoly(P([[54, 134], [54, 156], [66, 156], [66, 134]]), C.ink);
    { const q = P([[50, 120], [62, 132], [166, 132], [168, 60]]); pen.line(q.flatMap((p) => [p[0], p[1]]), 1.8 * z, C.w1); const h = P([[144, 118], [158, 118]]); pen.line([h[0][0], h[0][1], h[1][0], h[1][1]], 4 * z, C.ink); }
    { const p = P([[107, 108]])[0]; halves(p[0], p[1], 0.74 * z, 0); tap(p[0], p[1], 0.74 * z); }
    for (const [g, px, py, w, h] of [[SIDE, 183, 209, 236, 146], [DOOR, 62, 88, 92, 14]]) if (g.pic) { const p = P([[px, py]])[0]; pen.save(); pen.translate(p[0], p[1]); pen.scaleBy(z); pen.place(g.pic, 0, 0, w, h); pen.restore(); }
    for (const [wx, r] of [[110, 34], [338, 32]]) { const p = P([[wx, r]])[0]; disc(p[0], p[1], r * z, C.ink); disc(p[0], p[1], r * 0.62 * z, C.w4); disc(p[0], p[1], r * 0.5 * z, C.w2); for (let i = 0; i < 6; i++) { const b = (i / 6) * TAU; disc(p[0] + Math.cos(b) * r * 0.36 * z, p[1] + Math.sin(b) * r * 0.36 * z, r * 0.08 * z, C.char); } disc(p[0], p[1], r * 0.16 * z, C.char); }
  }
  function fetcher(t, live) { // walks over from the bakkie with the toolbox, then waits to hear that it is hot
    const k = prog(t, T.outEnd - 0.5, T.run + 0.5), e = E.ioS(k), s = S.streetCrew, x = tall ? lerp(S.van[0] + 10, S.van[0] - 150, e) : lerp(S.van[0] + 470, S.van[0] + 590, e), y = S.van[1] - 14, w = k > 0 && k < 1 ? Math.sin(k * 22) : 0, b = k >= 1 ? Math.sin(live * 1.8) * 0.8 : Math.abs(w) * 2;
    person(x, y, tall ? -1 : 1, s, { skin: BROWN, hip: [0, 80 + b], chest: [2, 119 + b], head: [6, 147 + b], tilt: 0.12, legs: [[[-3, 78], [-4 - w * 9, 42], [-5 - w * 17, 6 + Math.max(0, -w) * 5]], [[3, 78], [6 + w * 9, 42], [5 + w * 17, 6 + Math.max(0, w) * 5]]], arms: [[[1, 117 + b], [-5 + w * 5, 92 + b], [2 + w * 9, 70 + b]]], back: [[3, 117 + b], [15 - w * 5, 94 + b], [18 - w * 8, 74 + b]],
      tool: (P, z) => { const p = P([2 + w * 9, 66 + b]); pen.save(); pen.translate(p[0], p[1]); pen.rotate(w * 0.06); pen.fillStyle = C.paper; pen.fillRect(-27 * z, 6 * z, 54 * z, 31 * z); pen.fillStyle = C.green; pen.fillRect(-24.5 * z, 8.5 * z, 49 * z, 26 * z); pen.fillStyle = C.deep; pen.fillRect(-24.5 * z, 17 * z, 49 * z, 3 * z); pen.line([-9 * z, 8 * z, -9 * z, 0, 9 * z, 0, 9 * z, 8 * z], 4 * z, C.paper); pen.restore(); } });
  }

  function draw(t, live, start, nut) {
    wash(C.night); range(); if (!tall) neighbour(HOUSES[1], 748, 0.62); street(); shell(t); hotPipe(t);
    tank(t, start); nut(cam.p(0, tankY + drop(t), 0), cam.zoom / start);
    roofCrew(t, live); bath(t, live); owner(t, live); { const p = tapAt(); tap(...p); } bakkie(); fetcher(t, live);
  }
  return { view, draw, water, tapAt, makeSigns, nutSize: S.nut };
}
