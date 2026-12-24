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
  const mountain = buildMountain(1600, 430, 8), deck = S.wall + 14, tankY = deck + 46 + S.tank[1];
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
    const p = cam.p(cam.tx * 0.6 + (tall ? 0 : -120), 0, 0), z = cam.zoom, s = tall ? 0.95 : 0.86, half = (l) => l.map((q) => [p[0] + q[0] * s * z, p[1] - (q[1] * s + 40) * z]), top = half(mountain[0]), c = pen.ink("#0a3319");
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
    { // the other side: a dark bedroom, the moon crossing the window while they work, and a bed somebody jumped out of
      const x = (wallX + half) / 2 - 24, y = wall * 0.5, w = tall ? 74 : 92, h = tall ? 116 : 92; box(x - w, y, x + w, y + h, C.nightDn); line([[x - w, y], [x - w, y + h], [x + w, y + h], [x + w, y], [x - w, y]], 6, "#8fb79c"); { const n = E.ioS(prog(t, T.set + 0.2, T.flow + 0.1)), q = cam.p(x + w * lerp(-0.62, 0.62, n), y + h * (0.42 + 0.3 * Math.sin(Math.PI * n)), 0); disc(q[0], q[1], 11 * cam.zoom, C.w4); }
      line([[x, y], [x, y + h]], 4, "#8fb79c");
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
  function tank(t) {
    const y = tankY + drop(t), [L, R0] = S.tank, wide = 1 + 1.4 * (1 - smooth(prog(t, T.out, T.out + 0.45))), R = R0 * wide; // so close, its edges are out of sight
    if (wide > 1.01) { box(-L * 2, y - R, L * 2, y + R, C.paper); return; }
    const base = y - R, w = tall ? 9 : 7;
    line([[-L * 0.24, base + 4], [-L * 0.24, deck + 24], [-S.half - 34, deck + 24], [-S.half - 34, deck - 16]], w + 4, C.ink); line([[-L * 0.24, base + 4], [-L * 0.24, deck + 24], [-S.half - 34, deck + 24], [-S.half - 34, deck - 16]], w, C.w2); // the overflow, out under the eave
    for (const x of [-L * 0.36, L * 0.36]) box(x - 13, deck + 8, x + 13, deck + 60, C.ink);
    line([[-L * 0.52, deck + 17], [-L * 0.5, deck + 5], [L * 0.5, deck + 5], [L * 0.52, deck + 17]], 6, "#8fb79c"); // the drip tray
    { const cx = L / 2 + 20, cy = y - R * 0.42, in1 = smooth(prog(t, T.set + 0.1, T.set + 0.45)), p = [[cx, deck], [cx, cy], [lerp(cx, L / 2 - 6, in1), cy]]; line(p, w + 5, C.ink); line(p, w, "#c6cfca"); // the cold feed, with its own valve
      const a = lerp(0.9, 0, prog(t, T.run - 0.15, T.run + 0.1)); disc(...cam.p(cx, cy - 26, 0).slice(0, 2), 8 * cam.zoom, C.ink); line([[cx, cy - 26], [cx + Math.sin(a) * 24, cy - 26 + Math.cos(a) * 24]], 6, C.green); }
    shape(bump(-L / 2 - 3, y - R - 3, L + 6, R * 2 + 6, 30), C.ink); shape(bump(-L / 2, y - R, L, R * 2, 27), C.char); box(-L / 2 + 30, y - R, L / 2 - 30, y + R, C.paper);
    box(-L / 2 + 30, y - R, L / 2 - 30, y - R * 0.62, C.w4); for (const x of [-L * 0.33, L * 0.33]) line([[x, y - R], [x, y + R]], 5, C.w2);
    for (let i = 0; i < 3; i++) line([[L * 0.17, y + R * (0.34 - i * 0.2)], [L * (0.29 - i * 0.03), y + R * (0.34 - i * 0.2)]], 4, C.w2);
    shape(bump(-L / 2 - 13, y - R * 0.3, 14, R * 0.5, 4), C.ink); shape(bump(-L / 2 - 20, y - R * 0.2, 9, R * 0.3, 3), C.w1); // the fitting that gets the spanner
  }

  // ---- the bathroom
  const turn = (t) => Math.PI * 2 * E.ioS(prog(t, T.flow - 0.3, T.flow + 0.1)) - Math.PI * 2 * E.ioS(prog(t, T.off - 0.3, T.off + 0.1)); // somebody opens it, somebody shuts it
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

  // ---- people. f: which way they face. o: the joints, in a body 160 high. Drawn twice: all of it in paper, a little
  // bigger, for a clean outline, then in colour.
  const mixDown = (hex, k = 0.78) => { const n = parseInt(hex.slice(1), 16); return `#${((1 << 24) | (Math.round(((n >> 16) & 255) * k) << 16) | (Math.round(((n >> 8) & 255) * k) << 8) | Math.round((n & 255) * k)).toString(16).slice(1)}`; };
  function person(x, y, f, s, o) {
    const z = cam.zoom * s, P = (p) => { const q = cam.p(x + p[0] * f * s, y + p[1] * s, 0); return [q[0], q[1]]; }, flat = (pts) => pts.flatMap(P), shirt = o.shirt || SHIRT, pants = o.pants || PANTS;
    const [hx, hy] = o.hip, [cx, cy] = o.chest, l = Math.hypot(cx - hx, cy - hy) || 1, nx = (cy - hy) / l, ny = -(cx - hx) / l, side = (p, w) => [[p[0] - nx * w, p[1] - ny * w], [p[0] + nx * w, p[1] + ny * w]];
    const h = [lerp(cx, o.head[0], 0.92), o.head[1] - 5], tilt = o.tilt || 0, R = (a, r) => P([h[0] + Math.cos(a + tilt) * r, h[1] + Math.sin(a + tilt) * r]);
    const limb = (pts, w0, w1, col, e) => { for (let i = 1; i < pts.length; i++) { const a = P(pts[i - 1]), b = P(pts[i]), k0 = lerp(w0, w1, (i - 1) / (pts.length - 1)) + e, k1 = lerp(w0, w1, i / (pts.length - 1)) + e; pen.line([a[0], a[1], b[0], b[1]], (k0 + k1) * 0.5 * z, col); disc(b[0], b[1], (k1 / 2) * z, col); if (i === 1) disc(a[0], a[1], (k0 / 2) * z, col); } };
    const arm = (a, e, up) => {
      const [sh, el, ha] = a, d = Math.hypot(ha[0] - el[0], ha[1] - el[1]) || 1, ux = (ha[0] - el[0]) / d, uy = (ha[1] - el[1]) / d, skin = e ? C.paper : o.skin, cuff = [lerp(sh[0], el[0], 0.74), lerp(sh[1], el[1], 0.74)];
      limb(a, 9.5, 7.5, skin, e); limb([ha, [ha[0] + ux * 5, ha[1] + uy * 5]], 9.5, 7.5, skin, e); // the hand, and its thumb
      limb([[ha[0] + ux, ha[1] + uy], up ? [ha[0] + 1, ha[1] + 12] : [ha[0] + ux * 4 - uy * 6, ha[1] + uy * 4 + ux * 6]], 4, 3.4, skin, e); limb([sh, cuff], 13.5, 14, e ? C.paper : shirt, e);
    };
    const draw = (e) => {
      const c = (v) => (e ? C.paper : v);
      if (o.back) arm(o.back, e);
      for (const g of o.legs) { limb(g, 17, 12, c(pants), e); const q = g[g.length - 1]; limb([[q[0] - 4, q[1] - 1], [q[0] + 11, q[1] - 2]], 9, 8, c(o.shoe || "#4a3527"), e); }
      { const a = side([hx, hy - 4], 12), b = side([cx, cy - 4], 16.5), d = side([cx, cy + 7], 9), body = [P(a[0]), P(b[0]), P(d[0]), P(d[1]), P(b[1]), P(a[1])]; fillPoly(body, c(shirt)); if (e) strokePoly(body, e * z, C.paper); }
      if (o.gown && !e) { fillPoly([P([hx - 15, hy + 4]), P([hx + 15, hy + 4]), P([hx + 19, 34]), P([hx - 19, 34])], shirt); pen.line(flat([[hx - 14, hy + 5], [hx + 14, hy + 5]]), 5 * z, C.paper); }
      limb([[cx + 1, cy + 5], [lerp(cx, h[0], 0.7), lerp(cy, h[1], 0.7)]], 10, 10, c(mixDown(o.skin, 0.88)), e);
      if (!e && !o.gown) limb([[cx - 5, cy + 8], [cx + 8, cy + 7]], 4.6, 4.6, "#33424f", 0); // the collar
      disc(...P(h), (13.5 + e / 2) * z, c(o.skin)); limb([[h[0] + Math.cos(tilt) * 11, h[1] + Math.sin(tilt) * 11 - 1], [h[0] + Math.cos(tilt) * 14, h[1] + Math.sin(tilt) * 14 - 2]], 6, 5, c(o.skin), e); // head and nose
      if (o.cap) { const a = R(0.2, 11), b = R(0.13, 25); pen.line([...a, ...b], (4.4 + e) * z, c(o.hair)); if (e) disc(b[0], b[1], ((4.4 + e) / 2) * z, C.paper); }
      if (!e) {
        const cap = []; for (let i = 0; i <= 14; i++) cap.push(R(lerp(o.cap ? 0.16 : 0.5, Math.PI * (o.cap ? 1.04 : 1.2), i / 14), 14.6)); if (!o.cap) cap.push(R(Math.PI * 1.05, 8), R(Math.PI * 0.78, 7), R(0.9, 8.5)); fillPoly(cap, o.hair || "#1b1512");
        disc(...R(Math.PI * 1.04, 5.5), 2.9 * z, mixDown(o.skin)); // ear
        disc(...R(0.12, 8.2), 1.5 * z, C.ink); pen.line([...R(-0.72, 6.6), ...R(-0.8, 9.4), ...R(-0.52, 11.8)], 1.5 * z, C.ink); // an eye and a smile
        if (o.badge !== false) disc(...P([lerp(hx, cx, 0.74) + 7, lerp(hy, cy, 0.74)]), 3 * z, C.green);
      }
      if (o.tool && !e) o.tool(P, z);
      o.arms.forEach((a) => arm(a, e, o.thumb));
    };
    if (o.edge !== 0) draw(o.edge || 5); draw(0);
  }
  const BROWN = "#8a5a3c", TAN = "#c08a66", DARK = "#5f3c29", GREY = "#5d6a70", mixPt = (a, b, k) => a.map((p, i) => [lerp(p[0], b[i][0], k), lerp(p[1], b[i][1], k)]);
  function roofCrew(t, live) { // one steadies the geyser down, tightens it up and wipes his brow; the other connects the cold feed
    const s = S.roofCrew, d = drop(t) / s, L = S.tank[0] / 2, y = (tankY - deck) / s, on = prog(t, T.set + 0.08, T.set + 0.4), rest = smooth(prog(t, T.rest, T.rest + 0.35));
    const legs = [[[-8, 46], [14, 40], [10, 5]], [[-8, 46], [-12, 9], [-34, 6]]], work = (1 - rest) * on;
    { const x = L + (tall ? 58 : 56), gap = (x - L - 12) / s, turn = Math.sin(live * 2.6) * 7 * work, low = y - S.tank[1] * 0.05 / s, wipe = Math.sin(live * 4) * 3 * rest;
      const hold = [[4, 84], [20, 66], [gap, y - 26 + d]], tight = [[4, 84], [18, 62 + turn * 0.5], [gap - 14, low - 16 + turn * 1.3]], brow = [[2, 86], [25, 90], [16 + wipe, 113]];
      person(-x, deck, 1, s, { skin: TAN, cap: true, hair: GREY, hip: [-8 - rest * 2, 48], chest: [2 - rest * 7, 86], head: [12 - rest * 9, 110], tilt: -0.1 + rest * 0.12, legs, arms: [rest > 0 ? mixPt(tight, brow, rest) : mixPt(hold, tight, on)], back: [[2, 84], [16, 74], [lerp(gap - 2, 10, rest), lerp(y - 40 + d * 1.2, 48, rest)]],
        tool: (P, z) => { if (work > 0.3) { const a = P([gap - 14, low - 16 + turn * 1.3]), b = P([gap + 4, low + 1]); pen.line([...a, ...b], 8 * z, C.ink); pen.line([...a, ...b], 4 * z, C.w2); disc(b[0], b[1], 6 * z, C.ink); disc(b[0], b[1], 3 * z, C.w2); } } }); }
    { const x = L + (tall ? 62 : 58), at = (x - L - 20) / s, valve = y - S.tank[1] * 0.42 / s - 24 / s, busy = on * (1 - prog(t, T.run + 0.1, T.run + 0.4)), turn = Math.sin(live * 3.3 + 1) * 5 * busy, k = prog(t, T.run + 0.15, T.run + 0.5), nod = Math.sin(live * 2.2) * 1.2;
      person(x, deck, -1, s, { skin: DARK, hip: [-8, 48], chest: [3 - k * 6, 85], head: [14 - k * 7, 109 + nod * k], tilt: lerp(-0.22, 0.02, k), legs, arms: [mixPt([[5, 84], [18, 64], [lerp(gapOf(x, L, s), at, on), lerp(y - 32 + d, valve + 14 + turn, on)]], [[0, 84], [4, 62], [14, 47]], k)], back: [[2, 84], [19, 66], [gapOf(x, L, s), y - 10 + d * 0.5]] }); }
  }
  const gapOf = (x, L, s) => (x - L) / s - 5;
  function owner(t, live) { // whoever phoned: in a gown, towel ready
    const up = E.back(prog(t, T.flow + 0.12, T.flow + 0.42)), hop = Math.abs(Math.sin(live * 3.2)) * 3 * up, x = -S.half + (tall ? 82 : 84), h = (a, b) => lerp(a, b, up), wait = Math.sin(live * 1.3) * 1.5 * (1 - up);
    person(x, hop, 1, S.home, { edge: 0, badge: false, gown: true, shirt: C.green, pants: TAN, shoe: C.ink, skin: TAN, hair: "#3a2a22", hip: [0, 80], chest: [1 + wait * 0.6, 118], head: [6 + wait, 145], tilt: h(0.1, 0.2), legs: [[[-6, 78], [-7, 40], [-8, 6]], [[6, 78], [7, 40], [8, 6]]], arms: [[[5, 116], [h(20, 25), h(100, 128)], [h(27, 34), h(118, 158)]]], back: [[-3, 116], [h(12, -20), h(96, 130)], [h(24, -24), h(112, 160)]],
      tool: (P, z) => { const a = P([h(27, 34), h(116, 160)]); pen.save(); pen.translate(a[0], a[1]); pen.rotate(h(0, -0.5) + Math.sin(live * 6.4) * 0.16 * up); pen.fillStyle = C.deep; pen.fillRect(-9 * z, -2 * z, 18 * z, 46 * z); pen.fillStyle = C.paper; pen.fillRect(-9 * z, 32 * z, 18 * z, 4 * z); pen.restore(); } });
  }

  // ---- the bakkie, as it stands in their own photo, and the one who fetches the tools
  const SIDE = {}, DOOR = {};
  function makeSigns(paint, font, sharp) {
    paint(SIDE, 236, 146, Math.min(4, sharp * S.van[2] * 1.2), (x) => {
      x.fillStyle = "#e3e9e5"; x.beginPath(); x.roundRect(14, 24, 98, 62, 11); x.fill(); x.beginPath(); x.roundRect(124, 24, 96, 62, 11); x.fill();
      x.fillStyle = C.deep; x.font = `800 33px ${font}`; x.fillText("24", 27, 63); const n = x.measureText("24").width; x.fillStyle = C.green; x.fillText("7", 27 + n, 63); x.lineWidth = 2.6; x.lineCap = "round"; x.beginPath(); x.arc(79, 51, 21, -Math.PI * 0.78, Math.PI * 0.42); x.strokeStyle = C.green; x.stroke(); // 24 7, in a clock
      x.fillStyle = C.char; x.font = `600 10.5px ${font}`; x.fillText("SERVICE", 32, 78);
      x.fillStyle = C.char; for (let i = 0; i < 4; i++) x.fillRect(134, 35 + i * 12, [62, 56, 72, 66][i], 2.8);
      x.fillStyle = C.deep; x.font = `800 12.5px ${font}`; x.fillText("LIGHTNING", 9, 132); const w = x.measureText("LIGHTNING").width; x.font = `500 12.5px ${font}`; x.fillText("PLUMBERS", 9 + w, 132); x.font = `800 12.5px ${font}`; x.textAlign = "right"; x.fillText("072 571 6179", 228, 132); x.textAlign = "left";
    });
    paint(DOOR, 92, 14, Math.min(6, sharp * S.van[2] * 2), (x) => { x.fillStyle = C.ink; x.font = `800 8.6px ${font}`; x.fillText("LIGHTNING", 2, 10); const w = x.measureText("LIGHTNING").width; x.font = `400 8.6px ${font}`; x.fillText("PLUMBERS", 2 + w, 10); });
  }
  const bend = (a, c, b, n = 6) => Array.from({ length: n + 1 }, (_, i) => { const u = i / n, q = 1 - u; return [q * q * a[0] + 2 * q * u * c[0] + u * u * b[0], q * q * a[1] + 2 * q * u * c[1] + u * u * b[1]]; });
  const CANOPY = [[182, 104], [180, 188], ...bend([180, 190], [181, 209], [202, 210]), ...bend([384, 209], [410, 208], [414, 184]), [420, 104]];
  const CAB = [[2, 44], [3, 84], ...bend([4, 90], [12, 116], [26, 136]), [62, 188], ...bend([62, 188], [70, 201], [86, 202]), [166, 204], ...bend([166, 204], [178, 204], [178, 194]), [178, 36], [148, 36], ...bend([146, 40], [140, 74], [110, 75]), ...bend([110, 75], [80, 74], [74, 40]), [72, 36], [10, 36]];
  function bakkie() {
    const [x, y, s] = S.van, z = cam.zoom * s, P = (pts) => pts.map(([a, b]) => cam.p(x + a * s, y + b * s, 0)), body = (pts, col, w = 3) => { const q = P(pts); fillPoly(q, col); strokePoly(q, w * z, C.ink); }, seg = (pts, w, col) => pen.line(P(pts).flatMap((p) => [p[0], p[1]]), w * z, col);
    for (let i = 0; i < 7; i++) { const a = i / 7, b = (i + 1) / 7, at = (k) => [[8 - 190 * k, lerp(92, 112, k)], [8 - 190 * k, lerp(70, 4, k)]], q = P([at(a)[0], at(b)[0], at(b)[1], at(a)[1]]); pen.quad(q[0][0], q[0][1], q[1][0], q[1][1], q[2][0], q[2][1], q[3][0], q[3][1], pen.ink(C.paper, 0.17 * (1 - (i + 0.5) / 7) ** 1.5)); } // the headlight, fading out
    seg([[-6, 3], [430, 3]], 9, "#070a08");
    fillPoly(P([[68, 26], [68, 80], [404, 80], [404, 44], [384, 26]]), C.ink);
    body(CANOPY, C.paper); body([[182, 63], [182, 103], [419, 103], [419, 63]], C.paper); body(CAB, C.paper);
    fillPoly(P([[1, 36], [0, 58], [40, 58], [46, 46], [46, 36]]), C.ink); { const q = P([[8, 68], [10, 92], [35, 90], [32, 68]]); fillPoly(q, "#ffffff"); strokePoly(q, 2 * z, C.ink); }
    fillPoly(P([[60, 138], [84, 184], ...bend([84, 184], [87, 191], [95, 191]), [156, 191], [160, 186], [160, 138]]), "#2b3a3f"); fillPoly(P([[31, 139], [66, 189], [74, 194], [47, 139]]), "#2b3a3f"); fillPoly(P([[96, 191], [118, 191], [84, 138], [70, 138]]), "#3c4d53"); fillPoly(P([[52, 134], [52, 158], [66, 158], [66, 134]]), C.ink);
    seg([[50, 122], [60, 133], [166, 133], [168, 62]], 1.8, C.w1); seg([[144, 119], [158, 119]], 4, C.ink); for (let i = 0; i < 3; i++) seg([[153, 72 - i * 7], [171, 72 - i * 7]], 2.6, C.char);
    { const p = P([[107, 108]])[0]; halves(p[0], p[1], 0.74 * z, 0); tap(p[0], p[1], 0.74 * z); }
    for (const [g, px, py, w, h] of [[SIDE, 183, 209, 236, 146], [DOOR, 62, 89, 92, 14]]) if (g.pic) { const p = P([[px, py]])[0]; pen.save(); pen.translate(p[0], p[1]); pen.scaleBy(z); pen.place(g.pic, 0, 0, w, h); pen.restore(); }
    for (const [wx, r] of [[110, 32], [338, 32]]) { const p = P([[wx, r]])[0]; disc(p[0], p[1], r * z, C.ink); disc(p[0], p[1], r * 0.62 * z, C.w4); disc(p[0], p[1], r * 0.5 * z, C.w2); for (let i = 0; i < 6; i++) { const b = (i / 6) * TAU; disc(p[0] + Math.cos(b) * r * 0.36 * z, p[1] + Math.sin(b) * r * 0.36 * z, r * 0.08 * z, C.char); } disc(p[0], p[1], r * 0.16 * z, C.char); }
  }
  function fetcher(t, live) { // walks over from the bakkie with the toolbox; when the tap runs, down goes the box and up goes a thumb
    const k = prog(t, T.outEnd - 0.5, T.run + 0.5), e = E.ioS(k), s = S.streetCrew, x = tall ? lerp(S.van[0] + 10, S.van[0] - 150, e) : lerp(S.van[0] + 470, S.van[0] + 594, e), y = S.van[1] - 14, f = tall && k < 0.98 ? -1 : 1;
    const w = k > 0 && k < 1 ? Math.sin(k * Math.PI * 3) : 0, b = k >= 1 ? Math.sin(live * 1.8) * 0.8 : Math.abs(w) * 2, down = prog(t, T.flow + 0.3, T.flow + 0.75), dip = Math.sin(Math.PI * down) * 24, up = E.back(prog(t, T.flow + 0.8, T.flow + 1.05)), left = down >= 0.5;
    const hand = [6 + w * 9 + dip * 0.5, 70 + b - dip * 1.15], raised = [[1, 117], [21, 98], [37, 116 + Math.sin(live * 3) * 1.5]], held = [[1, 117 + b - dip], [2 + w * 5 + dip * 0.4, 93 + b - dip], hand], box0 = left ? [40, 38] : [hand[0], hand[1] - 4];
    person(x, y, f, s, { skin: BROWN, thumb: up > 0.4, hip: [-dip * 0.4, 80 + b - dip * 0.8], chest: [2 + dip * 0.35, 119 + b - dip], head: [6 + dip * 0.45, 147 + b - dip], tilt: 0.12 - dip * 0.01, legs: [[[-3, 78 - dip * 0.8], [-4 - w * 9 + dip * 0.5, 42 - dip * 0.2], [-5 - w * 17, 6 + Math.max(0, -w) * 5]], [[3, 78 - dip * 0.8], [6 + w * 9 + dip * 0.6, 42 - dip * 0.2], [5 + w * 17, 6 + Math.max(0, w) * 5]]], arms: [up > 0 ? mixPt([[1, 117], [2, 93], [6, 70]], raised, up) : held], back: [[-1, 117 + b - dip], [-9 - w * 5, 94 + b - dip], [-8 - w * 8, 72 + b - dip]],
      tool: (P, z) => { const p = P(box0); pen.save(); pen.translate(p[0], p[1]); pen.rotate(w * 0.05); pen.fillStyle = C.paper; pen.fillRect(-27 * z, 6 * z, 54 * z, 31 * z); pen.fillStyle = C.green; pen.fillRect(-24.5 * z, 8.5 * z, 49 * z, 26 * z); pen.fillStyle = C.deep; pen.fillRect(-24.5 * z, 17 * z, 49 * z, 3 * z); pen.line([-9 * z, 8 * z, -9 * z, 0, 9 * z, 0, 9 * z, 8 * z], 4 * z, C.paper); pen.restore(); } });
  }

  function draw(t, live, start, nut) {
    wash(C.night); range(); if (!tall) neighbour(HOUSES[1], 748, 0.62); street(); shell(t); if (t > T.out + 0.4) hotPipe(t);
    tank(t); nut(cam.p(0, tankY + drop(t), 0), cam.zoom / start);
    roofCrew(t, live); bath(t, live); owner(t, live); { const p = tapAt(); tap(...p, turn(t)); } bakkie(); fetcher(t, live);
  }
  return { view, draw, turn, tapAt, makeSigns, nutSize: S.nut };
}
