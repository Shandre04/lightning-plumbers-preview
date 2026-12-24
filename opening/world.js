// Builds the film's shapes once, from fixed seeds: the word with a Y-pipe in it, the burst, the mountain
// and the neighbours' houses. Heights go up, the floor is 0.
import { TAU, rng, noise, lerp } from "./core.js";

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
