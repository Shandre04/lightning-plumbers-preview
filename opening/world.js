// Builds everything in the film once, from fixed seeds: the word with a Y-pipe in it, the burst, the pipes under
// the street, the houses, the mountain, the bakkie and the crew's poses. Heights go up, the floor is 0.
import { TAU, rng, hash, noise, lerp, clamp, norm } from "./core.js";

export const G = 1500; // how hard water falls, in units a second a second

// ---------- the word "geyser". Its y is a pipe fitting, a Y-piece, so it is drawn by film.js instead.
export function buildWord(glyphs, size) {
  const out = [], yw = 0.6; let at = 0, x0 = 0;
  for (const ch of "geyser") {
    if (ch === "y") { x0 = (at + yw / 2) * size; at += yw; continue; }
    const g = glyphs[ch]; out.push({ ch, x: at * size, w: g.adv * size, v: g.v.map((v) => v * size), t: g.t }); at += g.adv;
  }
  const W = at * size, off = -W / 2;
  out.forEach((l) => { l.x += off; l.cx = l.x + l.w / 2; });
  return { letters: out, X: x0 + off, width: W };
}

// ---------- the burst: streams that bend and fall, and the drops that break off them
// from: the two open ends of the Y-piece
export function buildBurst(from) {
  const r = rng(23), jets = [], drops = [];
  const aim = (side, wide) => side ? [lerp(40, 830, r() ** 0.8), lerp(760, 1330, r()), (r() - 0.5) * 420 * wide] : [-lerp(30, 430, r()), lerp(720, 1180, r()), (r() - 0.5) * 420 * wide];
  for (let i = 0; i < 46; i++) { const side = i % 5 < 3 ? 1 : 0, v = aim(side, 0.7); jets.push({ o: from[side], v, r: lerp(5, 17, r() ** 1.5), life: lerp(0.5, 1.0, r()), seed: r() * 999, z: v[2] }); }
  jets.sort((a, b) => a.z - b.z);
  for (let i = 0; i < 1700; i++) {
    const side = r() < 0.64 ? 1 : 0, v = aim(side, 1.25), o = from[side], k = lerp(0.9, 1.08, r());
    v[0] *= k; v[1] *= k; drops.push({ o, v, life: (v[1] + Math.sqrt(v[1] * v[1] + 2 * G * o[1])) / G, phase: r(), s: lerp(13, 46, r() ** 2), c: r(), z: v[2] });
  }
  return { jets, drops };
}
export const fly = (o, v, a, p) => [o[0] + v[0] * p * a, o[1] + v[1] * p * a - 0.5 * G * a * a, o[2] + v[2] * p * a];

// ---------- wet patches left on the floor, seen when the camera looks down
export function buildPuddles(x0, n = 130) {
  const r = rng(9), out = [];
  while (out.length < n) { const a = r() * TAU, d = lerp(95, 640, Math.sqrt(r())); out.push({ x: x0 + Math.cos(a) * d, z: Math.sin(a) * d, r: lerp(4, 34, r() ** 2.4), seed: r() * 99, t: r(), c: r() }); }
  return out;
}

// ---------- pipes under the street: straight runs with proper bends
const run = (corners, r0, r1 = r0) => { // a run through these corners, each bend cut short, with enough points to draw it part way
  const P = [corners[0]];
  for (let i = 1; i < corners.length - 1; i++) {
    const a = corners[i - 1], b = corners[i], c = corners[i + 1], la = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), lc = Math.hypot(c[0] - b[0], c[1] - b[1], c[2] - b[2]), k = Math.min(30, la / 2, lc / 2);
    const p = b.map((v, j) => lerp(v, a[j], k / la)), q = b.map((v, j) => lerp(v, c[j], k / lc));
    for (let s = 0; s <= 4; s++) { const u = s / 4; P.push(b.map((v, j) => (1 - u) * (1 - u) * p[j] + 2 * u * (1 - u) * v + u * u * q[j])); }
  }
  P.push(corners[corners.length - 1]);
  const pts = [P[0]];
  for (let i = 1; i < P.length; i++) { const a = P[i - 1], b = P[i], l = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), n = Math.max(1, Math.round(l / 24)); for (let s = 1; s <= n; s++) pts.push(a.map((v, j) => lerp(v, b[j], s / n))); }
  return { pts, rad: pts.map((_, i) => lerp(r0, r1, i / (pts.length - 1))) };
};
export function buildPipes(x0, houses) {
  const r = rng(61), limbs = [], joints = [], AX = [[1, 0, 0], [0, 0, 1], [-1, 0, 0], [0, 0, -1]];
  const go = (p, k, len, rad, depth, t0) => {
    const d = AX[k % 4], down = r() < 0.62, turn = lerp(0.45, 0.8, r()), b = p.map((v, j) => v + d[j] * len * turn), e = down ? [0, -1, 0] : AX[(k + (r() < 0.5 ? 1 : 3)) % 4], c = b.map((v, j) => v + e[j] * len * (1 - turn));
    const L = { ...run([p, b, c], rad, rad * 0.86), t0, t1: t0 + 0.14 + len / 2100, depth, seed: limbs.length * 3 + 1 }; limbs.push(L);
    joints.push({ p, d, r: rad, t: t0 }, { p: c, d: e, r: rad * 0.86, t: L.t1 });
    if (depth < 3) { const kids = depth === 0 ? 3 : 2; for (let i = 0; i < kids; i++) { const f = lerp(0.3, 1, (i + r()) / kids), q = L.pts[Math.round(f * (L.pts.length - 1))]; go(q, Math.floor(r() * 4), len * lerp(0.45, 0.72, r()), Math.max(2.2, rad * 0.62), depth + 1, lerp(t0, L.t1, f)); } }
  };
  const main = { ...run([[x0, -4, 0], [x0, -620, 0]], 26, 22), t0: 0, t1: 0.3, depth: 0, seed: 2, main: true }; limbs.push(main);
  [[-70, 0], [-120, 2], [-190, 1], [-250, 3], [-330, 0], [-400, 2], [-470, 1], [-540, 3]].forEach(([y, k], i) => go([x0, y, 0], k, lerp(420, 640, r()), 13, 0, 0.03 + i * 0.045));
  // the main under the street, with a riser up to every house
  const feeds = houses.map((h) => ({ ...run([[x0, -205, 0], [h.x + h.tap, -205, 0], [h.x + h.tap, -2, 0]], 11, 9), h, far: Math.abs(h.x + h.tap - x0) }));
  return { limbs, joints, feeds };
}

// ---------- the Helderberg: jagged peaks and the dome, as contour lines
const RIDGE = [[-1.15, .1], [-1, .17], [-.9, .24], [-.8, .36], [-.71, .47], [-.64, .5], [-.585, .66], [-.545, .82], [-.51, .87], [-.475, .8], [-.44, .83], [-.395, .97], [-.36, 1], [-.325, .95], [-.29, .8], [-.25, .74], [-.2, .79], [-.155, .77], [-.11, .63], [-.04, .5], [.05, .44], [.13, .47], [.2, .58], [.25, .62], [.3, .58], [.36, .64], [.41, .74], [.45, .72], [.5, .6], [.57, .5], [.66, .47], [.74, .37], [.85, .28], [1, .2], [1.15, .12]];
export function buildMountain(halfW, H, lines) {
  const h = (x) => { for (let i = 1; i < RIDGE.length; i++) if (x <= RIDGE[i][0]) { const a = RIDGE[i - 1], b = RIDGE[i], k = (x - a[0]) / (b[0] - a[0]); return lerp(a[1], b[1], lerp(k, k * k * (3 - 2 * k), 0.35)); } return 0.1; };
  const out = [];
  for (let k = 0; k < lines; k++) { const f = k / lines, pts = [];
    for (let i = 0; i <= 260; i++) { const x = -1.15 + (2.3 * i) / 260, soft = (h(x - 0.02 - 0.03 * f) + h(x) + h(x + 0.02 + 0.03 * f)) / 3; pts.push([x * halfW, Math.max(0.004, lerp(h(x), soft, Math.min(1, f * 2)) * (1 - f) ** 1.1 + 0.014 * noise(x * 11 + k * 3.7, 4) * (f > 0 ? 1 : 0.5)) * H]); }
    out.push(pts); }
  return out;
}

// ---------- houses, as pen strokes. Origin: bottom middle. tap: where its water comes up.
const box = (x, y, w, h) => [[x, y], [x, y + h], [x + w, y + h], [x + w, y]];
export const HOUSES = [
  { w: 250, h: 138, tap: -96, roof: [[-292, 128], [-206, 236], [206, 236], [292, 128]], win: [box(-196, 48, 84, 58), box(96, 48, 100, 58)], door: box(-34, 0, 62, 106), geyser: [-104, 262, 124] },
  { w: 200, h: 150, tap: 70, roof: [[-232, 140], [0, 292], [232, 140]], win: [box(-146, 56, 80, 60), box(70, 56, 76, 60), box(-26, 178, 52, 46)], door: box(-34, 0, 62, 106) },
  { w: 230, h: 142, tap: -70, roof: [[-262, 132], [-224, 214], [60, 214], [88, 132]], gable: [[40, 128], [138, 250], [262, 128]], win: [box(-184, 50, 96, 60), box(92, 50, 88, 60)], door: box(-52, 0, 60, 106) },
];

// ---------- the sky the drops become: a loose band of them, thinning out to the sides
export function buildSky(x0, tall, n, src) {
  const r = rng(5), out = [], half = tall ? 790 : 1500;
  for (let i = 0; i < n; i++) {
    const u = r() * 2 - 1, band = r() < 0.55, mid = (tall ? 1220 : 830) + u * (tall ? 260 : 150);
    const y = band ? mid + (r() + r() + r() - 1.5) * (tall ? 420 : 190) : lerp(tall ? 640 : 560, tall ? 1900 : 1150, r());
    out.push({ p: [x0 + (tall ? 0 : -190) + u * half, y, (r() - 0.5) * 300], s: lerp(6, 21, r() ** 2.6), h: hash(i * 2.1), h2: hash(i * 5.7 + 1), h3: hash(i * 9.3 + 2), t: 0.02 + r() * 0.5 });
  }
  return out;
}
export { box, clamp, norm };
