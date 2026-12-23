// Builds the diorama: a cut ground slab with the water main in an open trench and
// the sewer drain in section, a single-storey South African house with a hip roof,
// trusses and a geyser in the roof space, the crew and their bakkie.
// Units are metres. x runs left→right along the street, z runs back→front (street at +z).
import * as THREE from 'three';
import { Batch, T, V3, UNIT, rbox, tubeGeo, rnd } from './scene-kit.js';
import { mergeGeometries } from './assets/vendor/BufferGeometryUtils.js';

/* ---------- layout ---------- */
export const L = {
  slab: { x0: -10, x1: 8, z0: -7, z1: 8, bottom: -2 },
  house: { x0: -6.5, x1: 4.0, z0: -5, z1: 2 },
  floor: 0.15, wallTop: 2.85, wt: 0.22,
  roof: { x0: -6.8, x1: 4.3, z0: -5.3, z1: 2.3, h: 2.0 },
  trench: { x0: -5.45, x1: -4.55, z0: 2.3, z1: 6.1, depth: -0.72 },
  channel: { x0: 7.5, y0: -0.8, y1: -0.22, z0: -1.0 },
  drain: { x: 7.8, y: -0.52, r: 0.16 },
  bath: { x0: 1.31, x1: 3.78, z0: -0.51, z1: 1.78 },
  geyser: { x: 0.4, z0: -1.75, z1: -0.35, r: 0.27 },
  atticCut: 0.5,    // the section cut through ceiling, insulation and trusses on the camera side (geyser chapter)
  gully: V3(4.42, 0.03, -0.6),
  gate: { x0: 1.0, x1: 4.6, z: 6.4 },
};
const { house: H, floor: FL, wallTop: TOP, wt: WT } = L;

/* ---------- palette (stylised real, restrained) ---------- */
export const COL = {
  topsoil: '#6a5443', subsoil: '#94735a', sand: '#cdb995', bed: '#c2ad88', poche: '#2a2521',
  lawn: '#7c9270', lawnDark: '#6f8565', verge: '#849879', paving: '#d3cdc0', apron: '#cbc6bb',
  asphalt: '#3a3e42', kerb: '#cfcbc2', plinth: '#a9a69f',
  wall: '#f3eee5', coping: '#d9d4ca', frame: '#3c4245', sill: '#c9c4ba',
  oak: '#b48a5e', oakDark: '#8a6643', linen: '#ebe7df', slate: '#5d6b75', stone: '#80868a', steel: '#aeb5b9',
  navy: '#22304d', navyDark: '#161f33', green: '#2BA84A',
  pine: '#d2ab7a', insulation: '#dccb9c', ceiling: '#e9e6e0',
  copper: '#c8804f', brass: '#c9a24e', chrome: '#d7dbde', pvc: '#d4d7d9', black: '#1b1d1f',
  leaf: '#3f5a3a', leaf2: '#4d6b43', trunk: '#5a4636',
};

/* ---------- helpers ---------- */
/** A wall running along x (z from za to zb) with openings along x. */
function wallX(b, za, zb, xa, xb, openings = [], col = COL.wall) {
  let x = xa;
  const ops = [...openings].sort((p, q) => p.a - q.a);
  for (const o of ops) {
    if (o.a > x) b.mm(col, x, FL, za, o.a, TOP, zb, 'wall');
    if (o.y1 > FL) b.mm(col, o.a, FL, za, o.b, o.y1, zb, 'wall');
    b.mm(col, o.a, o.y2, za, o.b, TOP, zb, 'wall');
    x = o.b;
  }
  if (x < xb) b.mm(col, x, FL, za, xb, TOP, zb, 'wall');
}
/** A wall running along z (x from xa to xb) with openings along z. */
function wallZ(b, xa, xb, za, zb, openings = [], col = COL.wall) {
  let z = za;
  const ops = [...openings].sort((p, q) => p.a - q.a);
  for (const o of ops) {
    if (o.a > z) b.mm(col, xa, FL, z, xb, TOP, o.a, 'wall');
    if (o.y1 > FL) b.mm(col, xa, FL, o.a, xb, o.y1, o.b, 'wall');
    b.mm(col, xa, o.y2, o.a, xb, TOP, o.b, 'wall');
    z = o.b;
  }
  if (z < zb) b.mm(col, xa, FL, z, xb, TOP, zb, 'wall');
}
/** Glass pane and a dark sill inside an opening. axis 'x' = wall runs along x. */
function windowIn(b, axis, mid, o) {
  if (o.door) return;
  const f = 0.05, fr = COL.frame;
  // place a box given along-wall range [a,b], height [y1,y2], thickness t around the wall centre line
  const put = (a, c, y1, y2, t, col, key) => (axis === 'x'
    ? b.mm(col, a, y1, mid - t, c, y2, mid + t, key)
    : b.mm(col, mid - t, y1, a, mid + t, y2, c, key));
  put(o.a, o.b, o.y1, o.y2, 0.02, COL.frame, 'glass');            // glass, glowing at night
  put(o.a, o.b, o.y2 - f, o.y2, 0.05, fr, 'wall');                // aluminium frame
  put(o.a, o.b, o.y1, o.y1 + f, 0.05, fr, 'wall');
  put(o.a, o.a + f, o.y1, o.y2, 0.05, fr, 'wall');
  put(o.b - f, o.b, o.y1, o.y2, 0.05, fr, 'wall');
  const m = (o.a + o.b) / 2;
  if (o.b - o.a > 1.1) put(m - 0.02, m + 0.02, o.y1, o.y2, 0.04, fr, 'wall'); // mullion
  put(o.a - 0.05, o.b + 0.05, o.y1 - 0.05, o.y1, 0.17, COL.sill, 'wall');     // sill
}

const CAPS = new Map();
const capsule = (r, len) => { const k = r + ':' + len.toFixed(3); if (!CAPS.has(k)) CAPS.set(k, new THREE.CapsuleGeometry(r, len, 3, 10)); return CAPS.get(k); };
const _q = new THREE.Quaternion(), _up = new THREE.Vector3(0, 1, 0);
/** A capsule from point a to point c. */
function limb(b, a, c, r, col) {
  const d = c.clone().sub(a), len = d.length();
  _q.setFromUnitVectors(_up, d.normalize());
  b.add(capsule(r, Math.max(0.01, len)), col, 'matte', new THREE.Matrix4().compose(a.clone().add(c).multiplyScalar(0.5), _q, V3(1, 1, 1)));
}
/** The middle joint (elbow or knee) of a two-part limb from a to c, bent towards pole. c is pulled in if it is out of reach. */
function joint(a, c, l1, l2, pole) {
  const d = c.clone().sub(a), len = Math.min(d.length(), (l1 + l2) * 0.985);
  d.normalize();
  const end = a.clone().addScaledVector(d, len);
  const k = (l1 * l1 - l2 * l2 + len * len) / (2 * len), h = Math.sqrt(Math.max(0, l1 * l1 - k * k));
  const side = pole.clone().addScaledVector(d, -pole.dot(d)).normalize();
  return { mid: a.clone().addScaledVector(d, k).addScaledVector(side, h), end };
}
/** Torso turned on a lathe: waist, chest, shoulders, then in to the collar. */
const torsoGeo = new THREE.LatheGeometry([[0, -0.02], [0.15, -0.02], [0.158, 0.05], [0.158, 0.16], [0.172, 0.28], [0.19, 0.4], [0.186, 0.48], [0.15, 0.545], [0.085, 0.585], [0, 0.6]].map(([x, y]) => new THREE.Vector2(x, y)), 24);
const domeGeo = new THREE.SphereGeometry(1, 20, 8, 0, Math.PI * 2, 0, Math.PI / 2);
const bootGeo = rbox(0.125, 0.11, 0.27, 0.045);
/* Hands and feet per pose, in the body's own space (metres, facing +z), left then right. */
const POSES = {
  stand: { hip: 0.88, lean: 0.02, feet: [[-0.13, 0, 0.02], [0.14, 0, -0.03]], hands: [[-0.31, 0.86, 0.1], [0.31, 0.86, 0.08]] },
  kneel: { hip: 0.5, lean: 0.2, hands: [[-0.17, 0.7, 0.5], [0.2, 0.7, 0.5]] },
  dig: { hip: 0.82, lean: 0.46, feet: [[-0.15, 0, 0.24], [0.16, 0, -0.2]], shovel: [[0.14, 0.02, 0.8], [-0.12, 1.12, 0.36]] },
  hose: { hip: 0.83, lean: 0.24, feet: [[-0.17, 0, 0.2], [0.17, 0, -0.16]], hands: [[-0.1, 0.86, 0.52], [0.15, 0.96, 0.3]] },
  reach: { hip: 0.78, lean: 0.62, feet: [[-0.17, 0, 0.16], [0.17, 0, -0.14]], hands: [[-0.17, 0.62, 0.66], [0.17, 0.62, 0.66]] },
  climb: { hip: 0.88, lean: 0.12, feet: [[-0.12, 0, 0.02], [0.12, 0.24, 0.12]], hands: [[-0.2, 1.12, 0.36], [0.2, 1.3, 0.36]] },
};
/** A crew member in the navy uniform: green cap, green chest mark, reflective band, gloves and boots. Bakes to one group. */
export function person(M, { pose = 'stand', torch = false, spanner = false, skin = '#b07a55', hair = '#2a201a' } = {}) {
  const b = new Batch(), P = POSES[pose];
  const shirt = '#40598a', trousers = '#2a3957', belt = '#1b1f27', boot = '#4a3728', glove = '#c9b48c';
  const v = (p) => V3(...p);

  // legs: hip, knee, ankle, boot
  const leg = (x, ankle, knee, toe = 0) => {
    limb(b, V3(x, P.hip, 0), knee, 0.082, trousers);
    limb(b, knee, ankle, 0.064, trousers);
    b.add(bootGeo, boot, 'matte', T(ankle.x, ankle.y - 0.035, ankle.z + 0.05, toe));
  };
  if (pose === 'kneel') {
    leg(-0.11, V3(-0.12, 0.09, 0.4), V3(-0.13, 0.5, 0.4));
    leg(0.11, V3(0.12, 0.1, -0.36), V3(0.12, 0.09, 0.07), 1.1);
  } else P.feet.forEach(([x, y, z], i) => {
    const hx = i ? 0.09 : -0.09, j = joint(V3(hx, P.hip, 0), V3(x, y + 0.09, z), 0.42, 0.41, V3(x * 0.4, 0, 1));
    leg(hx, j.end, j.mid);
  });
  b.add(UNIT.sphere, trousers, 'matte', T(0, P.hip + 0.01, 0, 0, 0, 0, 0.17, 0.12, 0.125));

  // torso, neck and head share one leaning frame; the head lifts part of the way back up
  const body = T(0, P.hip, 0, P.lean);
  const put = (geo, col, key, m) => b.add(geo, col, key, body.clone().multiply(m));
  put(torsoGeo, shirt, 'matte', T(0, 0.04, 0, 0, 0, 0, 1.06, 1, 0.7));
  put(UNIT.cyl, belt, 'matte', T(0, 0.06, 0, 0, 0, 0, 0.172, 0.045, 0.116));
  put(UNIT.cyl, '#d5dade', 'satin', T(0, 0.27, 0, 0, 0, 0, 0.183, 0.035, 0.122));       // reflective band
  put(rbox(0.085, 0.055, 0.02, 0.008), COL.green, 'matte', T(0.085, 0.43, 0.121, -0.1)); // chest mark
  put(UNIT.cyl, skin, 'matte', T(0, 0.645, 0.005, 0, 0, 0, 0.05, 0.11, 0.05));
  put(new THREE.TorusGeometry(0.06, 0.02, 8, 18), shirt, 'matte', T(0, 0.615, 0.005, Math.PI / 2)); // collar
  const headAt = body.clone().multiply(T(0, 0.7, 0.01, -P.lean * 0.45));
  const hp = (geo, col, key, m) => b.add(geo, col, key, headAt.clone().multiply(m));
  hp(UNIT.sphere, skin, 'matte', T(0, 0.085, 0.01, 0, 0, 0, 0.096, 0.122, 0.108));
  hp(UNIT.sphere, skin, 'matte', T(0, 0.07, 0.118, 0, 0, 0, 0.016, 0.022, 0.02));       // nose
  [-0.097, 0.097].forEach((x) => hp(UNIT.sphere, skin, 'matte', T(x, 0.075, 0, 0, 0, 0, 0.016, 0.03, 0.022))); // ears
  hp(UNIT.sphere, hair, 'matte', T(0, 0.1, -0.016, 0, 0, 0, 0.101, 0.1, 0.103));
  hp(domeGeo, COL.green, 'matte', T(0, 0.115, 0, -0.08, 0, 0, 0.112, 0.108, 0.122));     // cap and peak
  hp(UNIT.cyl, COL.green, 'matte', T(0, 0.12, 0.105, 0.14, 0, 0, 0.085, 0.014, 0.095));
  if (torch) {
    hp(UNIT.cyl, '#1b1d1f', 'matte', T(0, 0.14, 0, -0.08, 0, 0, 0.114, 0.026, 0.124));
    hp(rbox(0.06, 0.042, 0.035, 0.01), '#eef6ff', 'lamp', T(0, 0.152, 0.13));
  }

  // arms: short sleeve, bare forearm, glove
  let hands = P.hands && P.hands.map(v);
  if (P.shovel) {
    const [tip, top] = P.shovel.map(v);
    hands = [top.clone().lerp(tip, 0.03), top.clone().lerp(tip, 0.4)];
    b.rod('#8a6643', top, tip.clone().lerp(top, 0.2), 0.018);
    b.rod('#33383c', top.clone().add(V3(-0.06, 0, 0)), top.clone().add(V3(0.06, 0, 0)), 0.018);
    const mid = tip.clone().lerp(top, 0.1), tilt = Math.atan2(tip.z - top.z, top.y - tip.y);
    b.add(rbox(0.2, 0.28, 0.02, 0.009), '#9aa0a3', 'metal', T(mid.x, mid.y, mid.z, -tilt));
  }
  const held = hands.map((h, i) => {
    const sx = i ? 1 : -1, sh = V3(sx * 0.19, 0.505, 0).applyMatrix4(body);
    const j = joint(sh, h, 0.29, 0.27, V3(sx * 0.7, -0.6, -0.5));
    limb(b, sh, j.mid, 0.058, shirt);
    limb(b, j.mid, j.end, 0.04, skin);
    b.add(UNIT.sphere, glove, 'matte', T(j.end.x, j.end.y, j.end.z, 0, 0, 0, 0.05, 0.052, 0.056));
    return j.end;
  });
  if (spanner) b.box('#b9bfc2', held[1].x, held[1].y, held[1].z + 0.07, 0.03, 0.02, 0.22, 'metal');

  const g = b.bake(M);
  g.scale.setScalar(0.85);
  g.userData.hands = held;
  return g;
}

/** The Lightning Plumbers bakkie: a white single cab with a canopy, green band and logo. Faces +x. */
function bakkie(M) {
  const b = new Batch();
  const white = '#e6e7e3', dark = '#1f262c', trim = '#26292c';
  b.mm('#2a2d30', -2.45, 0.34, -0.78, 1.9, 0.54, 0.78, 'matte');            // chassis
  // cab-forward and snub-nosed, like their own vans: the seats sit over the front wheels and the bonnet is a short lip
  b.add(rbox(1.78, 0.6, 1.72, 0.14), white, 'satin', T(1.08, 0.84, 0));        // lower cab and nose
  b.add(rbox(1.24, 1.22, 1.72, 0.16), white, 'satin', T(0.82, 1.12, 0));       // cab
  b.add(rbox(0.05, 0.78, 1.5, 0.02), dark, 'chrome', T(1.6, 1.36, 0, 0, 0, 0.5)); // raked windscreen
  [0.8, -0.8].forEach((z) => b.add(rbox(0.5, 0.62, 0.06, 0.02), white, 'satin', T(1.42, 1.2, z))); // front pillars
  [0.862, -0.877].forEach((z) => b.mm(dark, 0.32, 1.2, z, 1.24, 1.6, z + 0.015, 'chrome')); // side windows
  b.mm(white, -2.5, 0.54, -0.86, 0.19, 1.04, 0.86, 'satin');                   // load bed
  b.add(rbox(2.62, 0.68, 1.7, 0.1), white, 'satin', T(-1.17, 1.37, 0));        // canopy
  b.mm(dark, -2.53, 1.14, -0.7, -2.5, 1.6, 0.7, 'chrome');                      // canopy rear window
  [0.865, -0.88].forEach((z) => b.mm(COL.green, -2.5, 0.6, z, 0.16, 0.68, z + 0.015, 'satin')); // green livery band
  b.mm(trim, 1.86, 0.4, -0.86, 2.02, 0.64, 0.86, 'matte');                     // bumpers
  b.mm(trim, -2.58, 0.42, -0.86, -2.45, 0.62, 0.86, 'matte');
  [[0.98, 0.8], [0.98, -0.8], [-1.55, 0.8], [-1.55, -0.8]].forEach(([x, z]) => {
    b.mm('#2a2d30', x - 0.5, 0.62, z * 1.02 - 0.06, x + 0.5, 0.72, z * 1.02 + 0.06, 'matte'); // wheel arch
    b.add(UNIT.cyl, '#151617', 'matte', T(x, 0.36, z, Math.PI / 2, 0, 0, 0.36, 0.24, 0.36));
    b.add(UNIT.cyl, '#b5babd', 'chrome', T(x, 0.36, z + Math.sign(z) * 0.07, Math.PI / 2, 0, 0, 0.2, 0.11, 0.2));
  });
  const g = b.bake(M);
  const lamps = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.12, 0.3), M.headlamp);
  [0.6, -0.6].forEach((z) => { const l = lamps.clone(); l.position.set(1.975, 0.84, z); g.add(l); });
  const pool = new THREE.Mesh(new THREE.PlaneGeometry(5.2, 2.6), M.headPool);
  pool.rotation.x = -Math.PI / 2; pool.position.set(4.2, 0.06, 0); pool.renderOrder = 1;
  g.add(pool);
  const tails = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.2, 0.12), M.tail);
  [0.76, -0.76].forEach((z) => { const l = tails.clone(); l.position.set(-2.52, 0.86, z); g.add(l); });
  // livery on the street side (+z): door logo and the canopy strip
  const decal = (u0, v0, u1, v1, w, h, x, y, z) => {
    const geo = new THREE.PlaneGeometry(w, h);
    const uv = geo.attributes.uv;
    uv.setXY(0, u0, 1 - v0); uv.setXY(1, u1, 1 - v0); uv.setXY(2, u0, 1 - v1); uv.setXY(3, u1, 1 - v1);
    const m = new THREE.Mesh(geo, M.decal);
    m.position.set(x, y, z);
    g.add(m);
  };
  decal(0, 0.5, 0.25, 1, 0.42, 0.42, 0.62, 0.98, 0.882);
  decal(0, 0, 1, 0.5, 2.3, 0.575, -1.17, 1.37, 0.856);
  g.traverse((o) => { if (o.isMesh && o.material !== M.decal) o.castShadow = true; });
  g.scale.setScalar(0.7);
  return g;
}

/** The orange high-pressure jetting machine with a hose reel, like the one in their van photo. */
function jetter(M) {
  const b = new Batch();
  b.mm('#d9452b', -0.35, 0.18, -0.25, 0.35, 0.26, 0.25, 'satin'); // orange base plate
  b.mm('#202224', -0.18, 0.26, -0.18, 0.12, 0.6, 0.16, 'satin'); // engine
  b.mm('#2d3033', 0.12, 0.3, -0.12, 0.32, 0.46, 0.1, 'metal'); // pump
  b.rod('#c9cdd0', V3(-0.35, 0.22, -0.2), V3(-0.55, 0.95, -0.2), 0.016, 'chrome'); // handle
  b.rod('#c9cdd0', V3(-0.35, 0.22, 0.2), V3(-0.55, 0.95, 0.2), 0.016, 'chrome');
  b.rod('#c9cdd0', V3(-0.55, 0.95, -0.2), V3(-0.55, 0.95, 0.2), 0.016, 'chrome');
  [-0.27, 0.27].forEach((z) => b.add(UNIT.cyl, '#151617', 'matte', T(-0.2, 0.13, z, Math.PI / 2, 0, 0, 0.13, 0.06, 0.13)));
  b.add(new THREE.TorusGeometry(0.17, 0.05, 8, 24), '#1d1f21', 'satin', T(0.0, 0.85, 0, 0, Math.PI / 2, 0)); // hose reel
  return b.bake(M);
}

/** Hip roof surface with tile-course UVs running along each eave. */
function hipRoofGeo({ x0, x1, z0, z1, h }, y) {
  const hw = (z1 - z0) / 2, zc = (z0 + z1) / 2, s = Math.hypot(h, hw);
  const E0 = [x0, y, z1], E1 = [x1, y, z1], B0 = [x0, y, z0], B1 = [x1, y, z0];
  const R0 = [x0 + hw, y + h, zc], R1 = [x1 - hw, y + h, zc];
  const pos = [], uv = [];
  const k = 0.9; // texture repeats per metre
  const tri = (a, b, c, ua, ub, uc) => { pos.push(...a, ...b, ...c); uv.push(...ua, ...ub, ...uc); };
  // front and back: u along x, v up the slope
  tri(E0, E1, R1, [x0 * k, 0], [x1 * k, 0], [R1[0] * k, s * k]);
  tri(E0, R1, R0, [x0 * k, 0], [R1[0] * k, s * k], [R0[0] * k, s * k]);
  tri(B1, B0, R0, [-x1 * k, 0], [-x0 * k, 0], [-R0[0] * k, s * k]);
  tri(B1, R0, R1, [-x1 * k, 0], [-R0[0] * k, s * k], [-R1[0] * k, s * k]);
  // hips: u along z
  tri(B0, E0, R0, [z0 * k, 0], [z1 * k, 0], [zc * k, s * k]);
  tri(E1, B1, R1, [-z1 * k, 0], [-z0 * k, 0], [-zc * k, s * k]);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.computeVertexNormals();
  return g;
}

/** Roof trusses at the given x positions, merged into one batch: full Fink (W) trusses under the ridge,
    truncated (flat-topped) girders under the hips, every top chord sitting just under the tiles. */
function addTrusses(b, xs, R, key, y0) {
  const zc = (R.z0 + R.z1) / 2, hw = (R.z1 - R.z0) / 2, h = R.h, D = 0.114, Tk = 0.038;
  const member = (x, za, ya, zb, yb, t = Tk, d = D) => {
    const len = Math.hypot(zb - za, yb - ya), ang = Math.atan2(yb - ya, zb - za);
    b.add(UNIT.box, COL.pine, key, T(x, y0 + (ya + yb) / 2, (za + zb) / 2, -ang, 0, 0, t, d, len));
  };
  const yBot = 0.06;                                     // bottom chord on the wall plate
  for (const x of xs) {
    const dx = Math.min(x - R.x0, R.x1 - x);
    const cap = Math.min(h, h * dx / hw);                 // the hip limits how tall this truss can be
    const ry = (z) => 0.02 + Math.min(h * (1 - Math.abs(z - zc) / hw), cap) - 0.09; // top-chord centre line
    const topY = 0.02 + cap - 0.09;
    if (topY < yBot + 0.22) continue;
    const zA = R.z0 + hw * ((yBot + 0.07) / h), zB = R.z1 - hw * ((yBot + 0.07) / h); // heels
    member(x, zA, yBot, zB, yBot);                       // bottom chord, stopping short of the tiles
    if (cap >= h * 0.98) {
      member(x, R.z0 + 0.12, ry(R.z0 + 0.12), zc, ry(zc)); // top chords
      member(x, R.z1 - 0.12, ry(R.z1 - 0.12), zc, ry(zc));
      const Lh = zB - zA, b1 = zA + Lh / 3, b2 = zA + 2 * Lh / 3;
      const q1 = zA + (zc - zA) / 2, q3 = zc + (zB - zc) / 2;
      member(x, b1, yBot, q1, ry(q1) - 0.04, Tk, 0.09);  // the W webs
      member(x, b1, yBot, zc, ry(zc) - 0.05, Tk, 0.09);
      member(x, b2, yBot, zc, ry(zc) - 0.05, Tk, 0.09);
      member(x, b2, yBot, q3, ry(q3) - 0.04, Tk, 0.09);
    } else {
      const zl = zc - hw * (1 - cap / h), zr = zc + hw * (1 - cap / h);
      member(x, R.z0 + 0.12, ry(R.z0 + 0.12), zl, topY);
      member(x, R.z1 - 0.12, ry(R.z1 - 0.12), zr, topY);
      member(x, zl, topY, zr, topY);                     // flat top chord
      member(x, zl, yBot, zl, topY, Tk, 0.09);           // posts and a V of diagonals
      member(x, zr, yBot, zr, topY, Tk, 0.09);
      if (topY > 0.6) { member(x, zl, topY, zc, yBot, Tk, 0.09); member(x, zr, topY, zc, yBot, Tk, 0.09); }
    }
  }
}

/* ======================================================================== */
export function buildWorld(M, tex) {
  const W = { anchors: {}, tags: {} };
  const root = new THREE.Group();
  W.root = root;
  const S = L.slab, TR = L.trench, CH = L.channel, D = L.drain;

  /* ---------- ground slab, cut so the section shows ---------- */
  const g = new Batch();
  // lower soil block
  g.mm(COL.poche, S.x0, S.bottom, S.z0, S.x1, S.bottom + 0.07, S.z1, 'matte');
  g.mm(COL.sand, S.x0, S.bottom + 0.07, S.z0, S.x1, -1.3, S.z1, 'soil');
  g.mm(COL.subsoil, S.x0, -1.3, S.z0, S.x1, CH.y0, S.z1, 'soil');
  // upper 0.8 m: topsoil over subsoil, with holes for the trench and the drain channel
  const upper = (x1, z1, x2, z2, yTop = 0) => {
    g.mm(COL.subsoil, x1, CH.y0, z1, x2, -0.3, z2, 'soil');
    g.mm(COL.topsoil, x1, -0.3, z1, x2, yTop, z2, 'soil');
  };
  upper(S.x0, S.z0, TR.x0, S.z1);
  upper(TR.x1, S.z0, CH.x0, S.z1);
  upper(TR.x0, S.z0, TR.x1, TR.z0);
  upper(TR.x0, TR.z1, TR.x1, S.z1);
  upper(CH.x0, S.z0, S.x1, CH.z0);
  // strip along the drain channel: a lid above, a sill below
  g.mm(COL.topsoil, CH.x0, CH.y1, CH.z0, S.x1, 0, S.z1, 'soil');
  g.mm(COL.subsoil, CH.x0, CH.y0, CH.z0, S.x1, CH.y0 + 0.02, S.z1, 'soil');
  // trench floor: sand bedding, as SANS asks for plastic pipe
  g.mm(COL.sand, TR.x0, TR.depth, TR.z0, TR.x1, TR.depth + 0.0, TR.z1, 'soil');
  g.mm(COL.sand, TR.x0, CH.y0, TR.z0, TR.x1, TR.depth, TR.z1, 'soil');
  // sand around the drain in the channel
  g.mm(COL.sand, CH.x0, CH.y0 + 0.02, CH.z0, S.x1 - 0.02, D.y - D.r * 0.6, S.z1, 'soil');

  /* ---------- surfaces ---------- */
  const lawn = (x1, z1, x2, z2, c = COL.lawn) => g.mm(c, x1, 0, z1, x2, 0.035, z2, 'matte');
  lawn(S.x0, S.z0, TR.x0, L.gate.z);
  lawn(TR.x1, S.z0, L.gate.x0, L.gate.z);
  lawn(TR.x0, S.z0, TR.x1, TR.z0);
  lawn(L.gate.x1, S.z0, S.x1, L.gate.z);
  lawn(L.gate.x0, S.z0, L.gate.x1, 2.3);
  g.mm(COL.paving, L.gate.x0, 0, 2.3, L.gate.x1, 0.045, 6.9, 'matte'); // driveway
  g.mm(COL.apron, H.x1, 0, H.z0, 5.25, 0.05, H.z1, 'matte'); // concrete apron by the gully
  g.mm(COL.paving, -1.55, 0, 2.0, -0.25, 0.045, 2.3, 'matte'); // front step path
  // street edge: verge, kerb, road
  lawn(S.x0, L.gate.z, L.gate.x0, 6.85, COL.verge);
  lawn(L.gate.x1, L.gate.z, S.x1, 6.85, COL.verge);
  g.mm(COL.kerb, S.x0, 0, 6.85, S.x1, 0.09, 6.98, 'matte');
  g.mm(COL.asphalt, S.x0, 0, 6.98, S.x1, 0.02, S.z1, 'matte');
  g.mm('#d8d4c8', -9, 0.02, 7.62, 7.5, 0.025, 7.68, 'matte'); // faded road line

  /* ---------- boundary wall and gate ---------- */
  const wallH = 0.95, wz = L.gate.z;
  const bwall = (xa, xb) => {
    g.mm(COL.wall, xa, 0, wz - 0.1, xb, wallH, wz + 0.1, 'matte');
    g.mm(COL.coping, xa - 0.02, wallH, wz - 0.13, xb + 0.02, wallH + 0.05, wz + 0.13, 'matte');
  };
  bwall(S.x0, L.gate.x0);
  bwall(L.gate.x1, S.x1);
  [S.x0 + 0.2, -6.6, -3.2, L.gate.x0 - 0.2, L.gate.x1 + 0.2, S.x1 - 0.2].forEach((x) => {
    g.mm(COL.wall, x - 0.2, 0, wz - 0.2, x + 0.2, wallH + 0.22, wz + 0.2, 'matte');
    g.mm(COL.coping, x - 0.23, wallH + 0.22, wz - 0.23, x + 0.23, wallH + 0.28, wz + 0.23, 'matte');
  });
  // sliding palisade gate, pulled open behind the wall on the left
  for (let i = 0; i < 16; i++) { const x = -1.8 + i * 0.17; g.mm('#2f3436', x, 0.08, wz + 0.24, x + 0.04, 1.25, wz + 0.28, 'metal'); }
  g.mm('#2f3436', -1.85, 1.08, wz + 0.22, 0.95, 1.13, wz + 0.3, 'metal');
  g.mm('#2f3436', -1.85, 0.12, wz + 0.22, 0.95, 0.17, wz + 0.3, 'metal');
  // water meter box on the verge, where the City's side ends
  g.mm('#9b9a94', -5.32, 0, 6.5, -4.68, 0.16, 6.84, 'matte');
  g.mm('#5d6266', -5.26, 0.16, 6.54, -4.74, 0.18, 6.8, 'metal');
  W.anchors.meter = V3(-5, 0.18, 6.67);
  // street light by the gate
  g.rod('#3a3f42', V3(5.4, 0, 7.15), V3(5.4, 3.9, 7.15), 0.05, 'metal');
  g.rod('#3a3f42', V3(5.4, 3.9, 7.15), V3(4.7, 4.05, 7.15), 0.04, 'metal');
  W.streetLamp = V3(4.62, 3.95, 7.15);

  /* ---------- planting ---------- */
  const tree = (x, z, s = 1) => {
    g.rod(COL.trunk, V3(x, 0, z), V3(x, 1.4 * s, z), 0.09 * s, 'matte');
    g.add(UNIT.blob, COL.leaf, 'matte', T(x, 2.1 * s, z, 0, 0, 0, 1.15 * s, 1.0 * s, 1.15 * s));
    g.add(UNIT.blob, COL.leaf2, 'matte', T(x + 0.45 * s, 2.55 * s, z + 0.2 * s, 0, 0, 0, 0.75 * s, 0.7 * s, 0.75 * s));
    g.add(UNIT.blob, COL.leaf, 'matte', T(x - 0.4 * s, 2.7 * s, z - 0.3 * s, 0, 0, 0, 0.62 * s));
  };
  tree(-8.6, -5.4, 1.15);
  tree(6.4, -5.6, 1.0);
  tree(-8.9, 1.5, 0.75);
  // agapanthus clumps along the front wall (they line the street in their trench photo)
  const clump = (x, z) => {
    for (let i = 0; i < 7; i++) {
      const a = rnd() * Math.PI * 2, r = 0.08 + rnd() * 0.14;
      g.add(UNIT.cone, i % 2 ? COL.leaf2 : '#5a7a48', 'matte', T(x + Math.cos(a) * r, 0.24, z + Math.sin(a) * r, (rnd() - 0.5) * 0.7, 0, (rnd() - 0.5) * 0.7, 0.05, 0.5, 0.05));
    }
  };
  [-9.2, -8.4, -7.6, -6.8, -3.8, -3.0, -2.2, -1.4, 5.4, 6.2, 7.0].forEach((x) => clump(x, 6.0));
  [-9.2, -8.5, -7.8].forEach((z, i) => clump(-9.4, -1 - i * 0.9));
  // spoil: low irregular mounds beside the trench, a spill along its lip and a spade planted in one
  W.spoil = new THREE.Group();
  const mound = (x, z, sx, sy, sz, seed) => {
    const geo = new THREE.IcosahedronGeometry(1, 2);
    const pp = geo.attributes.position;
    for (let i = 0; i < pp.count; i++) {
      const X = pp.getX(i), Y = pp.getY(i), Z = pp.getZ(i);
      const k = 0.82 + 0.22 * Math.sin(X * 4.1 + seed) * Math.cos(Z * 3.3 + seed * 1.7) + 0.08 * Math.sin(Y * 7 + seed);
      pp.setXYZ(i, X * k, Math.max(Y, -0.2) * k, Z * k);
    }
    geo.computeVertexNormals();
    const m = new THREE.Mesh(geo, M.spoil);
    m.scale.set(sx, sy, sz); m.position.set(x, -0.02, z); m.rotation.y = seed * 0.4;
    m.castShadow = true; m.receiveShadow = true;
    W.spoil.add(m);
  };
  mound(-6.12, 3.35, 0.5, 0.15, 0.62, 1.3);
  mound(-6.3, 4.45, 0.58, 0.17, 0.58, 2.9);
  mound(-6.05, 5.45, 0.42, 0.12, 0.5, 4.2);
  mound(-5.66, 4.0, 0.16, 0.035, 0.9, 5.5);     // spill along the trench lip
  mound(-5.68, 5.3, 0.14, 0.03, 0.45, 6.1);
  const sp = new Batch();
  sp.rod('#7a5a3a', V3(-6.32, 0.08, 4.4), V3(-6.45, 1.0, 4.52), 0.018, 'matte');
  sp.rod('#2a2b2d', V3(-6.5, 1.0, 4.57), V3(-6.4, 1.0, 4.47), 0.02, 'matte');
  sp.box('#8d9396', -6.3, 0.02, 4.38, 0.2, 0.26, 0.02, 'metal', 0.12);
  W.spoil.add(sp.bake(M));
  // a coil of blue-striped HDPE waiting on the lawn
  const coil = new Batch();
  for (let i = 0; i < 4; i++) coil.add(new THREE.TorusGeometry(0.34 - i * 0.012, 0.024, 6, 28), i % 2 ? '#2f7fd0' : '#1c1e20', 'satin', T(-3.75, 0.05 + i * 0.045, 3.35, Math.PI / 2, 0, 0));
  W.coil = coil.bake(M);
  root.add(W.spoil, W.coil);

  /* ---------- house plinth and floors ---------- */
  g.mm(COL.plinth, H.x0 - 0.08, 0, H.z0 - 0.08, H.x1 + 0.08, FL, H.z1 + 0.08, 'matte');
  root.add(W.ground = g.bake(M, { uvScale: { soil: 2.2 } }));

  /* ---------- the water main: HDPE, black with a blue stripe, bedded in sand ---------- */
  const mainY = TR.depth + 0.07;
  const mainPts = [V3(-5, mainY, S.z1), V3(-5, mainY, 7.05), V3(-5, 0.02, 6.8), V3(-5, 0.02, 6.55), V3(-5, mainY, 6.3), V3(-5, mainY, 2.25), V3(-5, 0.4, 1.95)];
  W.main = new THREE.Mesh(tubeGeo(mainPts, 0.07, 0.14, 14), M.hdpe);
  W.main.castShadow = true;
  // the blue stripe: a thin line along the top of the pipe
  W.mainStripe = new THREE.Mesh(tubeGeo(mainPts.map((p, i) => p.clone().add(V3(0, 0.06, i === mainPts.length - 1 ? 0.04 : 0))), 0.016, 0.14, 6), M.hdpeStripe);
  root.add(W.main, W.mainStripe);
  // where the main leaves the slab, the cut shows it in section: a black ring, dark inside
  const ringG = new THREE.RingGeometry(0.05, 0.072, 24), core = new THREE.CircleGeometry(0.05, 24);
  const ring = new THREE.Mesh(ringG, M.hdpe); ring.position.set(-5, mainY, S.z1 + 0.004);
  const hole = new THREE.Mesh(core, M.pipeCore); hole.position.set(-5, mainY, S.z1 + 0.003);
  root.add(ring, hole);
  W.anchors.cutface = V3(-5, mainY, S.z1);
  // private isolating valve, just inside the boundary
  const iv = new Batch();
  iv.add(UNIT.cyl, '#2b2e30', 'satin', T(-5, mainY, 5.75, Math.PI / 2, 0, 0, 0.085, 0.24, 0.085));
  iv.rod('#2b2e30', V3(-5, mainY, 5.75), V3(-5, mainY + 0.2, 5.75), 0.03, 'satin');
  iv.box('#2c6fb5', -5, mainY + 0.22, 5.75, 0.3, 0.04, 0.06, 'satin'); // blue lever
  root.add(W.isoValve = iv.bake(M));
  W.isoValve.visible = false;
  W.anchors.trench = V3(-4.78, mainY + 0.12, 4.6);
  W.anchors.isoValve = V3(-5, mainY + 0.32, 5.75);

  /* ---------- the sewer drain in section ---------- */
  const dlen = S.z1 - (CH.z0 + 0.4);
  const halfG = new THREE.CylinderGeometry(D.r, D.r, dlen, 28, 1, true, Math.PI, Math.PI);
  [M.pvcCut, M.pvcIn].forEach((mat) => {
    const half = new THREE.Mesh(halfG, mat);
    half.rotation.x = Math.PI / 2;
    half.position.set(D.x, D.y, CH.z0 + 0.4 + dlen / 2);
    half.receiveShadow = true;
    root.add(half);
  });
  // the cut edges of the pipe wall
  const lipB = new Batch();
  [-1, 1].forEach((sx) => lipB.mm('#e6e8e9', D.x + sx * D.r - 0.012, D.y - 0.004, CH.z0 + 0.4, D.x + sx * D.r + 0.012, D.y + 0.004, S.z1, 'satin'));
  root.add(lipB.bake(M));
  // the branch from the gully arrives from inside the ground and bends into the run
  const db = new Batch();
  db.rod(COL.pvc, V3(CH.x0 - 0.3, D.y, CH.z0 + 0.4), V3(D.x, D.y, CH.z0 + 0.4), D.r, 'satin');
  // rodding eye: a capped riser to the surface
  const re = 0.75;
  db.rod(COL.pvc, V3(D.x, D.y, re), V3(D.x, 0.14, re), 0.075, 'satin');
  db.add(UNIT.cyl, '#7d8286', 'satin', T(D.x, 0.15, re, 0, 0, 0, 0.1, 0.04, 0.1));
  db.mm('#9b9a94', D.x - 0.22, 0.0, re - 0.22, Math.min(D.x + 0.2, S.x1), 0.08, re + 0.22, 'matte');
  root.add(db.bake(M));
  W.anchors.rodding = V3(D.x, 0.18, re);
  // blockage: fat and roots, jetted clear
  W.blockage = new THREE.Group();
  const lump = new THREE.IcosahedronGeometry(1, 2);
  const lp = lump.attributes.position;
  for (let i = 0; i < lp.count; i++) { const k = 0.78 + 0.32 * Math.abs(Math.sin(lp.getX(i) * 5.1 + lp.getY(i) * 3.7) * Math.cos(lp.getZ(i) * 4.3)); lp.setXYZ(i, lp.getX(i) * k, lp.getY(i) * k, lp.getZ(i) * k); }
  lump.computeVertexNormals();
  W.blockage.add(new THREE.Mesh(lump, M.blockage));
  const roots = new Batch();
  for (let i = 0; i < 9; i++) { const a = rnd() * 6.28, z = (rnd() - 0.5) * 1.6; roots.rod('#6b5236', V3(Math.cos(a) * 0.3, Math.sin(a) * 0.3, z), V3(Math.cos(a + 1.2) * 1.1, Math.sin(a + 1.2) * 0.9, z + (rnd() - 0.5) * 1.2), 0.06, 'matte'); }
  W.blockage.add(roots.bake(M));
  W.blockage.scale.set(0.13, 0.11, 0.32);
  W.blockage.position.set(D.x - 0.02, D.y - 0.05, 4.1);
  root.add(W.blockage);
  W.anchors.drain = V3(D.x, D.y + 0.05, 4.1);
  // flowing water strip inside the half pipe
  W.flow = new THREE.Mesh(new THREE.PlaneGeometry(0.17, 1), M.flow);
  W.flow.rotation.x = -Math.PI / 2;
  W.flow.position.set(D.x - 0.04, D.y - D.r + 0.035, 0);
  W.flow.visible = false;
  root.add(W.flow);
  // the jet nozzle glow
  W.nozzle = new THREE.Mesh(new THREE.CapsuleGeometry(0.035, 0.1, 4, 10), M.jet);
  W.nozzle.rotation.x = Math.PI / 2;
  W.nozzle.visible = false;
  root.add(W.nozzle);
  W.drainRun = { x: D.x - 0.03, y: D.y - 0.06, z0: re, z1: S.z1 };

  // gully against the wall: raised rim so stormwater can't enter the sewer
  const gb = new Batch();
  const G = L.gully;
  gb.mm('#a9a7a0', G.x - 0.24, 0.0, G.z - 0.24, G.x + 0.24, 0.16, G.z + 0.24, 'matte');
  gb.mm('#3a3e41', G.x - 0.17, 0.16, G.z - 0.17, G.x + 0.17, 0.165, G.z + 0.17, 'metal');
  for (let i = -3; i <= 3; i++) gb.mm('#8f9498', G.x - 0.17, 0.166, G.z + i * 0.045 - 0.008, G.x + 0.17, 0.172, G.z + i * 0.045 + 0.008, 'metal');
  // kitchen and bathroom wastes discharge over the grid
  gb.add(tubeGeo([V3(H.x1 - 0.1, 0.55, -1.38), V3(G.x - 0.06, 0.55, -1.38), V3(G.x - 0.06, 0.55, G.z - 0.08), V3(G.x - 0.06, 0.26, G.z - 0.08)], 0.028, 0.08), COL.pvc, 'satin');
  gb.add(tubeGeo([V3(H.x1 - 0.1, 0.4, 0.2), V3(G.x + 0.06, 0.4, 0.2), V3(G.x + 0.06, 0.4, G.z + 0.08), V3(G.x + 0.06, 0.26, G.z + 0.08)], 0.034, 0.08), COL.pvc, 'satin');
  root.add(gb.bake(M));
  W.anchors.gully = V3(G.x, 0.2, G.z);

  /* ---------- house walls (clipped down in the cut-away) ---------- */
  const wb = new Batch();
  const ops = {
    front: [{ a: -5.0, b: -2.6, y1: 0.95, y2: 2.3 }, { a: -1.4, b: -0.4, y1: FL, y2: 2.25, door: true }, { a: 2.2, b: 3.2, y1: 1.6, y2: 2.25 }],
    back: [{ a: -4.5, b: -2.9, y1: 1.0, y2: 2.25 }, { a: 2.0, b: 3.0, y1: 1.25, y2: 2.25 }],
    left: [{ a: -4.0, b: -2.6, y1: 1.0, y2: 2.25 }, { a: -0.7, b: 1.0, y1: 0.95, y2: 2.3 }],
    right: [{ a: -3.6, b: -2.0, y1: 1.05, y2: 2.25 }],
    mid: [{ a: 0.2, b: 1.0, y1: FL, y2: 2.1, door: true }, { a: -2.7, b: -1.8, y1: FL, y2: 2.1, door: true }],
    bed: [{ a: -1.0, b: -0.2, y1: FL, y2: 2.1, door: true }],
  };
  wallX(wb, H.z1 - WT, H.z1, H.x0, H.x1, ops.front);
  wallX(wb, H.z0, H.z0 + WT, H.x0, H.x1, ops.back);
  wallZ(wb, H.x0, H.x0 + WT, H.z0 + WT, H.z1 - WT, ops.left);
  wallZ(wb, H.x1 - WT, H.x1, H.z0 + WT, H.z1 - WT, ops.right);
  wallZ(wb, 1.09, 1.31, H.z0 + WT, H.z1 - WT, ops.mid);
  wallX(wb, -0.69, -0.51, 1.31, H.x1 - WT, []);
  wallX(wb, -1.59, -1.41, H.x0 + WT, 1.09, ops.bed);
  ops.front.forEach((o) => windowIn(wb, 'x', H.z1 - WT / 2, o));
  ops.back.forEach((o) => windowIn(wb, 'x', H.z0 + WT / 2, o));
  ops.left.forEach((o) => windowIn(wb, 'z', H.x0 + WT / 2, o));
  ops.right.forEach((o) => windowIn(wb, 'z', H.x1 - WT / 2, o));
  // front door leaf, half open
  wb.add(UNIT.box, '#5b4632', 'wall', T(-1.36, (FL + 2.25) / 2, H.z1 - 0.45, 0, -1.0, 0, 0.9, 2.1 - FL + 0.1, 0.05).multiply(T(0.5, 0, 0)));
  // DB board on the outside wall by the kitchen
  wb.mm('#d5d7d6', H.x1, 1.35, -4.35, H.x1 + 0.1, 1.85, -3.95, 'wall');
  wb.mm('#e2e4e3', H.x1, 0.78, -2.45, H.x1 + 0.09, 1.28, -2.0, 'wall');
  wb.mm('#5b6064', H.x1 + 0.09, 0.84, -2.39, H.x1 + 0.095, 1.22, -2.06, 'wall');
  // garden tap on the front wall, fed off the main
  wb.rod(COL.brass, V3(-6.3, 0.55, 2.0), V3(-6.3, 0.55, 2.12), 0.025, 'metal');
  root.add(W.walls = wb.bake(M));
  W.dbLever = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.08, 0.035), M.lever);
  W.dbLever.geometry.translate(0, 0.03, 0);
  W.dbLever.position.set(H.x1 + 0.11, 1.02, -2.22);
  root.add(W.dbLever);
  W.anchors.db = V3(H.x1 + 0.12, 1.1, -2.22);

  /* ---------- interior: floors and furniture ---------- */
  const ib = new Batch();
  ib.mm('#b99d7c', H.x0 + WT, FL, -1.41, 1.09, FL + 0.012, H.z1 - WT, 'matte'); // living: oak floor
  ib.mm('#b5997a', H.x0 + WT, FL, H.z0 + WT, 1.09, FL + 0.012, -1.59, 'matte'); // bedroom
  ib.mm('#c9c6bf', 1.31, FL, H.z0 + WT, H.x1 - WT, FL + 0.012, -0.69, 'matte'); // kitchen tiles
  ib.mm('#9d9b96', L.bath.x0, FL, L.bath.z0, L.bath.x1, FL + 0.01, L.bath.z1, 'matte'); // bathroom screed
  // living room
  ib.mm('#d8cdb8', -4.6, FL + 0.012, -0.8, -1.6, FL + 0.02, 1.3, 'matte'); // rug
  ib.add(rbox(2.4, 0.42, 0.85, 0.08), COL.slate, 'matte', T(-3.3, FL + 0.21, -0.95));
  ib.add(rbox(2.4, 0.5, 0.22, 0.08), COL.slate, 'matte', T(-3.3, FL + 0.55, -1.27));
  ib.add(rbox(0.22, 0.6, 0.85, 0.08), COL.slate, 'matte', T(-4.45, FL + 0.3, -0.95));
  ib.add(rbox(0.22, 0.6, 0.85, 0.08), COL.slate, 'matte', T(-2.15, FL + 0.3, -0.95));
  ib.add(rbox(1.0, 0.06, 0.55, 0.02), COL.oak, 'matte', T(-3.2, FL + 0.4, 0.25));
  [[-3.6, 0.05], [-2.8, 0.05], [-3.6, 0.45], [-2.8, 0.45]].forEach(([x, z]) => ib.mm(COL.oakDark, x - 0.025, FL, z - 0.025, x + 0.025, FL + 0.38, z + 0.025, 'matte'));
  ib.add(rbox(0.8, 0.7, 0.75, 0.12), '#a49a8a', 'matte', T(-1.4, FL + 0.35, 0.95)); // armchair
  ib.add(UNIT.cyl, '#7a6a58', 'matte', T(-5.9, FL + 0.2, 1.4, 0, 0, 0, 0.18, 0.4, 0.18)); // plant
  ib.add(UNIT.blob, COL.leaf2, 'matte', T(-5.9, FL + 0.75, 1.4, 0, 0, 0, 0.32, 0.4, 0.32));
  ib.mm(COL.oakDark, -0.95, FL, 1.35, 0.85, FL + 0.5, 1.72, 'matte'); // sideboard by the door wall
  // bedroom
  ib.add(rbox(1.7, 0.45, 2.1, 0.06), COL.linen, 'matte', T(-2.8, FL + 0.25, -3.7));
  ib.add(rbox(1.7, 0.2, 0.6, 0.06), '#c9cfd2', 'matte', T(-2.8, FL + 0.5, -4.35));
  ib.add(rbox(1.8, 0.9, 0.08, 0.03), COL.oak, 'matte', T(-2.8, FL + 0.45, -4.74));
  ib.add(rbox(1.72, 0.06, 1.2, 0.03), '#8fa0a8', 'matte', T(-2.8, FL + 0.48, -3.15)); // throw
  [-4.0, -1.6].forEach((x) => ib.add(rbox(0.45, 0.5, 0.4, 0.03), COL.oak, 'matte', T(x, FL + 0.25, -4.55)));
  ib.add(rbox(0.6, 1.0, 1.7, 0.03), '#e3ddd2', 'matte', T(-5.95, FL + 0.5, -2.9)); // wardrobe (kept low for the cut)
  // kitchen: counters on two walls, a sink by the window, the fridge
  ib.mm('#e6e2da', 3.18, FL, -4.78, H.x1 - WT, FL + 0.86, -0.8, 'matte');
  ib.mm(COL.stone, 3.14, FL + 0.86, -4.78, H.x1 - WT, FL + 0.91, -0.78, 'satin');
  ib.mm('#e6e2da', 1.31, FL, -4.78, 3.18, FL + 0.86, -4.2, 'matte');
  ib.mm(COL.stone, 1.31, FL + 0.86, -4.78, 3.18, FL + 0.91, -4.16, 'satin');
  ib.mm(COL.steel, 3.28, FL + 0.82, -1.7, 3.68, FL + 0.915, -1.15, 'chrome'); // sink bowl rim
  ib.mm('#5e6568', 3.33, FL + 0.7, -1.65, 3.63, FL + 0.9, -1.2, 'metal'); // bowl
  ib.rod(COL.chrome, V3(3.66, FL + 0.91, -1.42), V3(3.66, FL + 1.2, -1.42), 0.018, 'chrome'); // mixer
  ib.rod(COL.chrome, V3(3.66, FL + 1.2, -1.42), V3(3.46, FL + 1.2, -1.42), 0.016, 'chrome');
  ib.add(rbox(0.68, 1.75, 0.66, 0.04), '#c4c9cc', 'satin', T(1.72, FL + 0.875, -4.42));
  ib.add(rbox(1.0, 0.04, 0.7, 0.01), COL.oak, 'matte', T(2.2, FL + 0.75, -2.6)); // small table
  root.add(W.interior = ib.bake(M));
  W.anchors.kitchen = V3(3.48, FL + 0.95, -1.42);

  /* ---------- bathroom, renovated as you watch ---------- */
  const B = L.bath;
  const tile = 0.4;
  const nx = Math.round((B.x1 - B.x0) / tile), nz = Math.round((B.z1 - B.z0) / tile);
  const tw = (B.x1 - B.x0) / nx, td = (B.z1 - B.z0) / nz;
  W.floorTiles = new THREE.InstancedMesh(new THREE.BoxGeometry(tw - 0.012, 0.02, td - 0.012), M.tile, nx * nz);
  W.floorTiles.userData.cells = [];
  const tc = new THREE.Color();
  for (let iz = 0; iz < nz; iz++) for (let ix = 0; ix < nx; ix++) {
    const i = iz * nx + ix;
    W.floorTiles.userData.cells.push({ x: B.x0 + tw * (ix + 0.5), z: B.z0 + td * (iz + 0.5), row: nz - 1 - iz, col: ix });
    tc.set('#6d726f').offsetHSL(0, 0, (rnd() - 0.5) * 0.03);
    W.floorTiles.setColorAt(i, tc);
  }
  W.floorTiles.userData.rows = nz;
  W.floorTiles.receiveShadow = true;
  root.add(W.floorTiles);
  // wall tiles to dado height on the two walls the camera sees into
  const wtW = 0.3, wtH = 0.15, rowsW = 8;
  const cells = [];
  const colsBack = Math.floor((B.x1 - B.x0) / wtW), colsLeft = Math.floor((B.z1 - B.z0) / wtW);
  for (let r = 0; r < rowsW; r++) {
    const off = (r % 2) * wtW / 2;
    for (let c = 0; c < colsBack; c++) {
      const x = B.x0 + off + wtW * (c + 0.5);
      if (x + wtW / 2 > B.x1 + 0.001) continue;
      cells.push({ x, y: FL + 0.02 + wtH * (r + 0.5), z: B.z0 + 0.008, ry: 0, row: r });
    }
    for (let c = 0; c < colsLeft; c++) {
      const z = B.z0 + off + wtW * (c + 0.5);
      if (z + wtW / 2 > B.z1 + 0.001) continue;
      cells.push({ x: B.x0 + 0.008, y: FL + 0.02 + wtH * (r + 0.5), z, ry: Math.PI / 2, row: r });
    }
  }
  W.wallTiles = new THREE.InstancedMesh(new THREE.BoxGeometry(wtW - 0.01, wtH - 0.01, 0.014), M.tile, cells.length);
  cells.forEach((c, i) => { tc.set('#e4e9e5').offsetHSL(0, 0, (rnd() - 0.5) * 0.025); W.wallTiles.setColorAt(i, tc); });
  W.wallTiles.userData = { cells, rows: rowsW };
  root.add(W.wallTiles);

  const fx = (build) => { const b = new Batch(); build(b); const grp = b.bake(M); root.add(grp); return grp; };
  // vanity and basin against the back wall, with a bottle trap under it
  W.vanity = fx((b) => {
    b.add(rbox(1.0, 0.5, 0.48, 0.02), COL.oak, 'matte', T(2.0, FL + 0.55, B.z0 + 0.26));
    b.add(rbox(1.04, 0.05, 0.52, 0.015), '#f1f0ec', 'satin', T(2.0, FL + 0.83, B.z0 + 0.27));
    b.add(rbox(0.5, 0.12, 0.36, 0.05), '#f6f5f2', 'satin', T(2.0, FL + 0.91, B.z0 + 0.28)); // vessel basin
    b.rod(COL.chrome, V3(2.0, FL + 0.85, B.z0 + 0.07), V3(2.0, FL + 1.1, B.z0 + 0.07), 0.018, 'chrome');
    b.rod(COL.chrome, V3(2.0, FL + 1.1, B.z0 + 0.07), V3(2.0, FL + 1.1, B.z0 + 0.2), 0.015, 'chrome');
    b.rod(COL.chrome, V3(2.0, FL + 0.3, B.z0 + 0.22), V3(2.0, FL + 0.55, B.z0 + 0.22), 0.02, 'chrome'); // bottle trap
    b.add(UNIT.cyl, COL.chrome, 'chrome', T(2.0, FL + 0.26, B.z0 + 0.22, 0, 0, 0, 0.04, 0.1, 0.04));
  });
  W.vanity.userData.base = V3(0, 0, 0);
  // toilet beside it
  W.toilet = fx((b) => {
    b.add(rbox(0.36, 0.4, 0.5, 0.12), '#f6f5f2', 'satin', T(3.25, FL + 0.2, B.z0 + 0.5));
    b.add(rbox(0.4, 0.05, 0.52, 0.06), '#f6f5f2', 'satin', T(3.25, FL + 0.42, B.z0 + 0.5));
    b.add(rbox(0.42, 0.38, 0.17, 0.04), '#f6f5f2', 'satin', T(3.25, FL + 0.62, B.z0 + 0.1));
  });
  // shower in the front-left corner: glass screen and a wall mixer
  W.shower = fx((b) => {
    b.mm('#d3d6d7', B.x0 + 0.02, FL + 0.01, B.z1 - 0.9, B.x0 + 0.95, FL + 0.04, B.z1 - 0.02, 'satin'); // tray
    b.add(UNIT.cyl, '#3a3e41', 'metal', T(B.x0 + 0.5, FL + 0.045, B.z1 - 0.45, 0, 0, 0, 0.05, 0.01, 0.05)); // floor drain
    b.mm('#cfe3ea', B.x0 + 0.95, FL + 0.04, B.z1 - 0.9, B.x0 + 0.965, FL + 1.2, B.z1 - 0.02, 'clear'); // glass screen
    b.add(UNIT.cyl, COL.chrome, 'chrome', T(B.x0 + 0.03, FL + 1.0, B.z1 - 0.45, 0, 0, Math.PI / 2, 0.06, 0.03, 0.06)); // mixer plate
    b.rod(COL.chrome, V3(B.x0 + 0.04, FL + 1.0, B.z1 - 0.45), V3(B.x0 + 0.12, FL + 1.0, B.z1 - 0.45), 0.014, 'chrome');
    b.rod(COL.chrome, V3(B.x0 + 0.04, FL + 1.05, B.z1 - 0.3), V3(B.x0 + 0.04, FL + 1.25, B.z1 - 0.3), 0.012, 'chrome'); // rail
  });
  // bath waste: basin and shower to the gully, falling all the way
  W.bathWaste = new THREE.Mesh(tubeGeo([V3(2.0, FL + 0.26, B.z0 + 0.22), V3(2.0, FL + 0.06, B.z0 + 0.22), V3(3.7, FL + 0.06, B.z0 + 0.22), V3(3.7, FL + 0.06, 0.2), V3(H.x1 - 0.06, FL + 0.06, 0.2)], 0.03, 0.1), M.pvc);
  root.add(W.bathWaste);
  W.anchors.bath = V3(2.62, FL + 0.95, B.z0 + 0.32);

  /* ---------- pipe network that lights up in the system chapter ---------- */
  // dashes flow along u, so u is scaled to metres
  const flowTube = (pts, r) => { const t = tubeGeo(pts, r, 0.1, 8); const len = t.parameters.path.getLength(); const uv = t.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * len * 2.2); return t; };
  const y1 = FL + 0.32, y2 = FL + 0.42;
  const net = {
    cold: [
      [V3(-5, 0.1, 6.67), V3(-5, L.trench.depth + 0.07, 6.45), V3(-5, L.trench.depth + 0.07, 2.25), V3(-5, 0.4, 1.95), V3(-5, y1, 1.62), V3(0.92, y1, 1.62), V3(0.92, y1, 0.6), V3(1.45, y1, 0.6), V3(1.45, y1, -0.4), V3(3.25, y1, -0.4)],
      [V3(0.92, y1, 0.6), V3(0.92, y1, -1.0), V3(0.92, y1, -1.42), V3(3.6, y1, -1.42)],
      [V3(0.92, y1, -0.3), V3(0.35, y1, -0.3), V3(0.35, TOP, -0.3)],
      [V3(3.25, y1, -0.4), V3(3.25, FL + 0.55, -0.4)],                       // WC cistern
      [V3(2.0, y1, -0.4), V3(2.0, FL + 0.85, -0.4)],                         // basin
      [V3(1.45, y1, 0.6), V3(1.45, y1, 1.25), V3(B.x0 + 0.05, FL + 1.0, 1.25)], // shower
      [V3(-5, 0.3, 2.1), V3(-6.3, 0.3, 2.1), V3(-6.3, 0.55, 2.1)],           // garden tap
    ],
    hot: [
      [V3(0.55, TOP, -0.2), V3(0.55, y2, -0.2), V3(0.98, y2, -0.2), V3(0.98, y2, -1.5), V3(3.6, y2, -1.5)],
      [V3(0.98, y2, -0.2), V3(0.98, y2, 0.5), V3(1.4, y2, 0.5), V3(1.4, y2, 1.33), V3(B.x0 + 0.05, FL + 0.9, 1.33)],
      [V3(1.4, y2, -0.3), V3(2.1, y2, -0.3), V3(2.1, FL + 0.85, B.z0 + 0.06)],
    ],
    waste: [
      [V3(3.48, FL + 0.7, -1.42), V3(3.48, FL + 0.5, -1.42), V3(H.x1, FL + 0.5, -1.42), V3(G.x - 0.06, 0.55, -1.38), V3(G.x, 0.2, G.z)],
      [V3(2.0, FL + 0.26, B.z0 + 0.22), V3(2.0, FL + 0.06, B.z0 + 0.22), V3(3.7, FL + 0.06, B.z0 + 0.22), V3(3.7, FL + 0.06, 0.2), V3(G.x, 0.25, G.z)],
      [V3(G.x, 0.1, G.z), V3(G.x, D.y, G.z), V3(D.x, D.y, G.z), V3(D.x, D.y, S.z1)],
      [V3(B.x0 + 0.5, FL + 0.02, B.z1 - 0.45), V3(B.x0 + 0.5, FL + 0.02, 0.2), V3(3.7, FL + 0.06, 0.2)], // shower
      [V3(3.25, FL + 0.15, B.z0 + 0.45), V3(3.7, FL + 0.06, B.z0 + 0.45)],                               // WC
    ],
  };
  W.net = {};
  for (const [k, lines] of Object.entries(net)) {
    const geos = lines.map((pts) => flowTube(pts, k === 'waste' ? 0.05 : 0.04));
    const mesh = new THREE.Mesh(mergeGeometries(geos, false), M[k + 'Glow']);
    mesh.geometry.setDrawRange(0, 0);
    mesh.renderOrder = 2;
    root.add(mesh);
    W.net[k] = mesh;
  }
  W.anchors.coc = V3(0.92, y1 + 0.1, 0.6);
  W.anchors.house = V3(-1.6, FL + 1.1, 1.2);

  /* ---------- roof: tiles, then the roof space under them ---------- */
  const R = L.roof;
  W.roof = new THREE.Group();
  W.cover = new THREE.Group();
  const tiles = new THREE.Mesh(hipRoofGeo(R, TOP + 0.02), M.roof);
  tiles.castShadow = true; tiles.receiveShadow = true;
  W.cover.add(tiles);
  const rb = new Batch();
  // fascia and gutter around the eaves
  rb.mm('#f0ede6', R.x0, TOP - 0.18, R.z1 - 0.04, R.x1, TOP + 0.02, R.z1, 'roofTrim');
  rb.mm('#f0ede6', R.x0, TOP - 0.18, R.z0, R.x1, TOP + 0.02, R.z0 + 0.04, 'roofTrim');
  rb.mm('#f0ede6', R.x0, TOP - 0.18, R.z0, R.x0 + 0.04, TOP + 0.02, R.z1, 'roofTrim');
  rb.mm('#f0ede6', R.x1 - 0.04, TOP - 0.18, R.z0, R.x1, TOP + 0.02, R.z1, 'roofTrim');
  rb.mm('#2d3236', R.x0, TOP - 0.2, R.z1, R.x1, TOP - 0.08, R.z1 + 0.1, 'roofTrim');
  // ridge and hip caps
  const hw = (R.z1 - R.z0) / 2, zc = (R.z0 + R.z1) / 2, yr = TOP + 0.02 + R.h;
  const Rr0 = V3(R.x0 + hw, yr + 0.02, zc), Rr1 = V3(R.x1 - hw, yr + 0.02, zc);
  rb.rod('#3a3f44', Rr0, Rr1, 0.075, 'roofTrim');
  [[R.x0, R.z0, Rr0], [R.x0, R.z1, Rr0], [R.x1, R.z0, Rr1], [R.x1, R.z1, Rr1]].forEach(([x, z, r]) => rb.rod('#3a3f44', V3(x, TOP + 0.05, z), r, 0.06, 'roofTrim'));
  W.cover.add(rb.bake(M));
  W.roof.add(W.cover);

  W.attic = new THREE.Group();
  const ab = new Batch();
  // ceiling board and a thin settled layer of insulation; both cut on the camera side in the geyser chapter
  ab.mm(COL.ceiling, H.x0, TOP - 0.04, H.z0, H.x1, TOP, H.z1, 'atticCut');
  ab.mm('#b8a67c', H.x0 + 0.05, TOP, H.z0 + 0.05, H.x1 - 0.05, TOP + 0.03, H.z1 - 0.05, 'atticCut');
  // trusses at 750 mm centres, with a wider trimmed bay for the geyser
  const xs = [];
  for (let x = -0.05; x > R.x0 + 0.25; x -= 0.75) xs.unshift(x);
  for (let x = 0.85; x < R.x1 - 0.25; x += 0.75) xs.push(x);
  W.trussXs = xs;
  addTrusses(ab, xs, R, 'atticCut', TOP);
  W.attic.add(ab.bake(M));
  // insulation: soft batts laid in rows between the trusses, with a gap at the roof hatch
  const batt = rbox(1, 1, 1, 0.1);
  const bm = [];
  for (let i = 0; i < xs.length - 1; i++) {
    const xa = Math.max(xs[i], H.x0 + 0.05) + 0.035, xb = Math.min(xs[i + 1], H.x1 - 0.05) - 0.035;
    if (xb - xa < 0.2) continue;
    const hatchBay = xs[i] < -0.4 && xs[i + 1] > -0.4;
    for (let z = H.z0 + 0.08; z < H.z1 - 0.2; z += 2.4) {
      const za = z, zb = Math.min(z + 2.38, H.z1 - 0.06);
      const segs = hatchBay && za < -0.7 && zb > -1.4 ? [[za, -1.4], [-0.7, zb]] : [[za, zb]];
      for (const [a, c] of segs) if (c - a > 0.15) bm.push(T((xa + xb) / 2, TOP + 0.03 + 0.045, (a + c) / 2, 0, 0, 0, xb - xa, 0.11 + rnd() * 0.02, c - a));
    }
  }
  W.batts = new THREE.InstancedMesh(batt, M.batt, bm.length);
  bm.forEach((m, i) => W.batts.setMatrixAt(i, m));
  W.batts.receiveShadow = true;
  W.attic.add(W.batts);
  W.roof.add(W.attic);
  root.add(W.roof);

  /* ---------- the geyser in the roof space (SANS 10254 layout) ---------- */
  const GY = L.geyser;
  const gy0 = TOP + 0.12;                 // top of the insulation
  const gcy = gy0 + 0.12 + GY.r;          // tank axis height, on its cradle
  const glen = GY.z1 - GY.z0, gcz = (GY.z0 + GY.z1) / 2;
  W.geyserY = gcy;
  const tankGeo = (() => {
    const prof = [], r = GY.r, rr = 0.06, hl = glen / 2;
    prof.push(new THREE.Vector2(0, -hl));
    for (let i = 0; i <= 6; i++) { const a = (i / 6) * Math.PI / 2; prof.push(new THREE.Vector2(r - rr + Math.sin(a) * rr, -hl + rr - Math.cos(a) * rr)); }
    for (let i = 0; i <= 6; i++) { const a = (i / 6) * Math.PI / 2; prof.push(new THREE.Vector2(r - rr + Math.cos(a) * rr, hl - rr + Math.sin(a) * rr)); }
    prof.push(new THREE.Vector2(0, hl));
    return new THREE.LatheGeometry(prof, 40);
  })();
  const tank = (mat, capCol) => {
    const grp = new THREE.Group();
    const t = new THREE.Mesh(tankGeo, mat);
    t.rotation.x = Math.PI / 2;
    t.castShadow = true;
    grp.add(t);
    const cb = new Batch();
    // black end caps, as on the 100 L unit in their photo
    cb.add(UNIT.cyl, capCol, 'satin', T(0, 0, glen / 2 + 0.005, Math.PI / 2, 0, 0, GY.r * 0.96, 0.03, GY.r * 0.96));
    cb.add(UNIT.cyl, capCol, 'satin', T(0, 0, -glen / 2 - 0.005, Math.PI / 2, 0, 0, GY.r * 0.96, 0.03, GY.r * 0.96));
    cb.add(UNIT.cyl, '#2a2c2e', 'satin', T(0, -0.08, glen / 2 + 0.03, Math.PI / 2, 0, 0, 0.09, 0.03, 0.09)); // thermostat cover
    grp.add(cb.bake(M));
    grp.position.set(GY.x, gcy, gcz);
    return grp;
  };
  W.oldTank = tank(M.tankOld, '#2b2a28');
  W.newTank = tank(M.tankNew, '#1c1d1f');
  W.attic.add(W.oldTank, W.newTank);
  // drip tray with its drain to outside, cradle, valves and pipework
  const fb = new Batch();
  const trayW = 0.66, trayL = glen + 0.24;
  fb.mm('#b9bfc2', GY.x - trayW / 2, gy0, gcz - trayL / 2, GY.x + trayW / 2, gy0 + 0.012, gcz + trayL / 2, 'metal');
  [[-1, 0], [1, 0]].forEach(([sx]) => fb.mm('#b9bfc2', GY.x + sx * trayW / 2 - 0.01, gy0, gcz - trayL / 2, GY.x + sx * trayW / 2 + 0.01, gy0 + 0.09, gcz + trayL / 2, 'metal'));
  fb.mm('#b9bfc2', GY.x - trayW / 2, gy0, gcz - trayL / 2 - 0.01, GY.x + trayW / 2, gy0 + 0.09, gcz - trayL / 2 + 0.01, 'metal');
  fb.mm('#b9bfc2', GY.x - trayW / 2, gy0, gcz + trayL / 2 - 0.01, GY.x + trayW / 2, gy0 + 0.09, gcz + trayL / 2 + 0.01, 'metal');
  [gcz - glen * 0.3, gcz + glen * 0.3].forEach((z) => fb.mm(COL.pine, GY.x - 0.24, gy0 + 0.012, z - 0.05, GY.x + 0.24, gy0 + 0.12 + 0.06, z + 0.05, 'matte'));
  // tray drain: 50 mm PVC over the wall plate, under the tiles, then down out of the eaves (the tiles are only 100 mm above the wall there)
  const trayDrain = [V3(GY.x + 0.2, gy0 + 0.03, gcz + trayL / 2 - 0.05), V3(GY.x + 0.2, gy0 + 0.03, gcz + trayL / 2 + 0.25), V3(3.5, gy0 + 0.03, gcz + trayL / 2 + 0.25), V3(3.8, TOP + 0.045, gcz + trayL / 2 + 0.25), V3(H.x1 + 0.13, TOP + 0.045, gcz + trayL / 2 + 0.25), V3(H.x1 + 0.13, TOP - 0.32, gcz + trayL / 2 + 0.25)];
  fb.add(tubeGeo(trayDrain, 0.03, 0.08), COL.pvc, 'satin');
  W.trayOut = trayDrain[trayDrain.length - 1].clone();
  const endZ = GY.z1 + 0.02;
  const pb = new Batch();
  const cu = (pts) => pb.add(tubeGeo(pts, 0.016, 0.05, 8), COL.copper, 'metal');
  // cold in: down from the ceiling, through the combination valve, into the bottom of the end plate
  const coldPts = [V3(0.35, TOP, -0.3), V3(0.35, gy0 + 0.25, -0.3), V3(0.35, gy0 + 0.25, endZ + 0.1), V3(0.3, gcy - 0.14, endZ + 0.1), V3(0.3, gcy - 0.14, endZ)];
  cu([V3(0.35, TOP, -0.3), V3(0.35, gy0 + 0.25, -0.3), V3(0.35, gy0 + 0.25, endZ + 0.12), V3(0.32, gcy - 0.14, endZ + 0.12), V3(0.32, gcy - 0.14, endZ)]);
  pb.add(UNIT.cyl, COL.brass, 'metal', T(0.35, gy0 + 0.25, -0.05, Math.PI / 2, 0, 0, 0.045, 0.16, 0.045)); // combination valve (PCV)
  pb.add(UNIT.cyl, COL.brass, 'metal', T(0.35, gy0 + 0.31, -0.05, 0, 0, 0, 0.03, 0.08, 0.03));
  W.anchors.pcv = V3(0.35, gy0 + 0.3, -0.05);
  // hot out: from the top of the end plate, up past the vacuum breaker, then down into the ceiling
  cu([V3(0.48, gcy + 0.14, endZ), V3(0.48, gcy + 0.14, endZ + 0.16), V3(0.55, gcy + 0.14, endZ + 0.16), V3(0.55, gcy + 0.14, -0.2), V3(0.55, TOP, -0.2)]);
  // vacuum breakers on both lines, standing above the tank
  const vbTop = gcy + GY.r + 0.26;
  [[0.55, -0.2 + 0.0, gcy + 0.14], [0.35, -0.3 + 0.12, gy0 + 0.25]].forEach(([x, z, y0]) => {
    cu([V3(x, y0, z), V3(x, vbTop, z)]);
    pb.add(UNIT.cyl, COL.brass, 'metal', T(x, vbTop + 0.025, z, 0, 0, 0, 0.032, 0.06, 0.032));
    pb.add(UNIT.sphere, COL.brass, 'metal', T(x, vbTop + 0.06, z, 0, 0, 0, 0.03, 0.02, 0.03));
  });
  W.anchors.vacuum = V3(0.45, vbTop + 0.08, -0.15);
  // T&P safety valve on the end plate, with its metal vent run outside
  const tp = V3(GY.x - 0.17, gcy + 0.1, endZ + 0.03);
  pb.add(UNIT.cyl, COL.brass, 'metal', T(tp.x, tp.y, tp.z, Math.PI / 2, 0, 0, 0.04, 0.07, 0.04));
  fb.add(UNIT.box, '#c7cbcd', 'metal', T(tp.x - 0.05, tp.y + 0.05, tp.z + 0.02, 0, 0, 0.5, 0.012, 0.09, 0.02)); // lift lever
  cu([V3(tp.x, tp.y, tp.z + 0.03), V3(tp.x, tp.y, tp.z + 0.12), V3(tp.x, gy0 + 0.5, tp.z + 0.12), V3(2.4, gy0 + 0.5, tp.z + 0.12), V3(3.8, TOP + 0.04, tp.z + 0.12), V3(H.x1 + 0.13, TOP + 0.04, tp.z + 0.12), V3(H.x1 + 0.13, TOP - 0.32, tp.z + 0.12)]);
  W.anchors.tp = tp.clone().add(V3(0, 0.05, 0.05));
  W.anchors.tray = V3(GY.x + 0.33, gy0 + 0.08, gcz + trayL / 2 - 0.12);
  // electrical isolator on the truss beside the geyser
  fb.mm('#eceeed', -0.12, gy0 + 0.6, -0.28, -0.02, gy0 + 0.8, -0.12, 'satin');
  fb.add(tubeGeo([V3(-0.07, gy0 + 0.6, -0.2), V3(-0.07, gy0 + 0.3, -0.2), V3(GY.x - 0.1, gy0 + 0.3, endZ + 0.05), V3(GY.x, gcy - 0.08, endZ + 0.05)], 0.008, 0.05, 6), '#e6e6e6', 'matte');
  W.fittings = pb.bake(M);
  W.attic.add(W.fittings);
  W.attic.add(fb.bake(M));
  W.isoLever = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.07, 0.02), M.lever);
  W.isoLever.geometry.translate(0, 0.03, 0);
  W.isoLever.position.set(-0.07, gy0 + 0.7, -0.115);
  W.attic.add(W.isoLever);
  W.anchors.iso = V3(-0.07, gy0 + 0.72, -0.12);
  // the isolating valve handle on the cold line (turns a quarter to close)
  W.valveLever = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.022, 0.03), M.lever);
  W.valveLever.geometry.translate(0.07, 0, 0);
  W.valveLever.position.set(0.35, gy0 + 0.36, -0.05);
  W.attic.add(W.valveLever);
  // water in the tray
  W.trayWater = new THREE.Mesh(new THREE.PlaneGeometry(trayW - 0.04, trayL - 0.04), M.water);
  W.trayWater.rotation.x = -Math.PI / 2;
  W.trayWater.position.set(GY.x, gy0 + 0.02, gcz);
  W.attic.add(W.trayWater);
  W.burstPoint = V3(GY.x + 0.12, gcy - GY.r * 0.75, gcz + glen * 0.32);
  W.trayY = gy0 + 0.02;
  W.anchors.geyser = V3(GY.x + 0.62, gcy + 0.05, gcz + 0.1);
  W.anchors.geyserTop = V3(GY.x, gcy + GY.r + 0.1, gcz);
  // the roof hatch the crew climbs through, and the crew member with a head torch
  const hb = new Batch();
  hb.mm('#1d1b19', -0.72, TOP + 0.031, -1.35, -0.14, TOP + 0.036, -0.75, 'matte');
  [[-0.75, -1.38, -0.11, -1.32], [-0.75, -0.78, -0.11, -0.72], [-0.75, -1.38, -0.69, -0.72], [-0.17, -1.38, -0.11, -0.72]].forEach(([a, b2, c, d]) => hb.mm(COL.pine, a, TOP - 0.02, b2, c, gy0 + 0.02, d, 'matte'));
  W.attic.add(hb.bake(M));
  W.climber = person(M, { pose: 'climb', torch: true });
  W.climber.rotation.y = Math.PI / 2;
  W.climberY = [gy0 - 1.7, gy0 - 0.62];
  W.climber.position.set(-0.43, W.climberY[0], -1.05);
  W.hatch = V3(-0.43, gy0, -1.05);
  W.tankHome = V3(GY.x, gcy, gcz);
  W.anchors.hatch = V3(-0.43, gy0 + 0.35, -1.05);
  // once up, the same crew member kneels at the end plate with the head torch on the valves
  W.kneeler = person(M, { pose: 'kneel', torch: true, spanner: true });
  W.kneeler.rotation.y = Math.PI;
  W.kneeler.position.set(GY.x + 0.02, gy0 - 0.01, endZ + 0.5);
  W.kneelAt = W.kneeler.position.clone();
  W.kneelAside = V3(GY.x - 0.12, gy0 - 0.01, gcz - glen / 2 - 0.5); // the far end of the tank
  W.kneeler.visible = false;
  W.attic.add(W.kneeler);
  W.climber.visible = false;
  W.attic.add(W.climber);
  W.workLight = V3(0.9, gy0 + 1.3, -0.3);
  // the water stain spreading over the ceiling, and the drips and puddle in the room below
  W.stain = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), M.stain);
  W.stain.rotation.x = -Math.PI / 2;
  W.stain.position.set(GY.x + 0.42, gy0 + 0.035, gcz + 0.95);
  W.stain.scale.setScalar(0.001);
  W.attic.add(W.stain);
  W.dripFrom = V3(0.75, TOP - 0.05, L.atticCut - 0.04); // water runs off the cut edge of the ceiling
  W.puddle = new THREE.Mesh(new THREE.CircleGeometry(0.5, 32), M.puddle);
  W.puddle.rotation.x = -Math.PI / 2;
  W.puddle.position.set(0.75, FL + 0.018, L.atticCut + 0.25);
  W.puddle.scale.setScalar(0.001);
  root.add(W.puddle);
  // the riser pipes that join the roof space to the rooms below; they stretch when the roof lifts
  W.risers = new Batch()
    .rod(COL.copper, V3(0.35, 0, -0.3), V3(0.35, 1, -0.3), 0.016, 'metal')
    .rod(COL.copper, V3(0.55, 0, -0.2), V3(0.55, 1, -0.2), 0.016, 'metal')
    .bake(M);
  // glowing twins of the attic pipework and the risers, for the system chapter
  const glowTube = (pts, mat) => { const t = tubeGeo(pts, 0.04, 0.06, 8); const len = t.parameters.path.getLength(); const uv = t.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * len * 2.2); const m = new THREE.Mesh(t, mat); m.renderOrder = 2; m.visible = false; return m; };
  W.netAttic = [
    glowTube(coldPts, M.coldGlow),
    glowTube([V3(0.48, gcy + 0.14, endZ), V3(0.48, gcy + 0.14, endZ + 0.16), V3(0.55, gcy + 0.14, endZ + 0.16), V3(0.55, gcy + 0.14, -0.2), V3(0.55, TOP, -0.2)], M.hotGlow),
  ];
  W.attic.add(...W.netAttic);
  W.netRisers = new THREE.Group();
  [[0.35, -0.3, M.coldGlow], [0.55, -0.2, M.hotGlow]].forEach(([x, z, mat]) => {
    const r = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 1, 8), mat);
    r.position.set(x, 0.5, z); r.renderOrder = 2; W.netRisers.add(r);
  });
  W.netRisers.position.y = TOP;
  W.netRisers.visible = false;
  root.add(W.netRisers);
  W.risers.position.y = TOP;
  W.risers.scale.y = 0.001;
  root.add(W.risers);

  /* ---------- contact shadows (one merged mesh) ---------- */
  const cs = [];
  const blob = (x, z, sx, sz, y = 0.04) => { const p = new THREE.PlaneGeometry(sx, sz); p.rotateX(-Math.PI / 2); p.translate(x, y, z); cs.push(p); };
  blob(-1.25, -1.5, 12.6, 9.2, 0.038);
  blob(-8.6, -5.4, 3, 3); blob(6.4, -5.6, 2.6, 2.6); blob(-8.9, 1.5, 2, 2);
  const shadows = new THREE.Mesh(mergeGeometries(cs), M.blob);
  shadows.renderOrder = 1;
  root.add(shadows);
  // the slab's own shadow on the void below
  const under = new THREE.Mesh(new THREE.PlaneGeometry(30, 26), M.blobSoft);
  under.rotation.x = -Math.PI / 2;
  under.position.set(-1, S.bottom - 0.4, 0.5);
  root.add(under);

  /* ---------- warm light falling out of the windows onto the ground ---------- */
  const pools = [];
  const pool = (x, z, sx, sz) => { const pg = new THREE.PlaneGeometry(sx, sz); pg.rotateX(-Math.PI / 2); pg.translate(x, 0.06, z); pools.push(pg); };
  pool(-3.8, 2.75, 3.4, 1.7); pool(2.7, 2.55, 1.6, 1.0); pool(4.75, -2.8, 1.5, 2.6); pool(-7.1, 0.15, 1.6, 2.4);
  W.pools = new THREE.Mesh(mergeGeometries(pools), M.pool);
  W.pools.renderOrder = 1;
  root.add(W.pools);

  /* ---------- people and machines ---------- */
  W.van = bakkie(M.van); // its own copies of the shared materials, clipped at the slab's edges, so it can drive off the model and back on
  W.van.position.set(2.8, 0.02, 7.45);
  const vanShadow = new THREE.Mesh(new THREE.PlaneGeometry(5.8, 2.4), M.van.blob);
  vanShadow.rotation.x = -Math.PI / 2; vanShadow.position.set(0, 0.03, 0);
  W.van.add(vanShadow);
  root.add(W.van);
  W.anchors.van = V3(2.8, 1.4, 7.45);

  W.crewTrench = new THREE.Group();
  const p1 = person(M, { pose: 'reach', skin: '#8a5a3e' }); p1.position.set(-5, TR.depth, 2.95); p1.rotation.y = 0.2;
  const p2 = person(M, { pose: 'kneel', skin: '#c99872', hair: '#4a3526' }); p2.position.set(-4.12, 0.035, 4.9); p2.rotation.y = -Math.PI / 2;
  const p3 = person(M, { pose: 'dig', skin: '#74492f' }); p3.position.set(-6.75, 0.035, 2.5); p3.rotation.y = 0.9;
  W.crewTrench.add(p1, p2, p3);
  root.add(W.crewTrench);

  W.crewDrain = new THREE.Group();
  const p4 = person(M, { pose: 'hose', skin: '#a56d49' }); p4.position.set(7.05, 0.05, 1.45); p4.rotation.y = Math.atan2(D.x - 7.05, re - 1.45); // facing the rodding eye
  const jet = jetter(M); jet.position.set(6.3, 0.05, 2.1); jet.rotation.y = -0.4;
  W.crewDrain.add(p4, jet);
  // hose from the reel, through both hands, into the rodding eye
  p4.updateMatrix();
  const [h1, h2] = p4.userData.hands.map((h) => h.clone().applyMatrix4(p4.matrix));
  const hose = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V3(6.35, 0.85, 2.1), V3(6.55, 0.3, 1.75), V3(6.78, 0.4, 1.55), h2, h1, V3(D.x - 0.04, 0.42, re + 0.04), V3(D.x, 0.15, re)]), 60, 0.02, 6), M.hose);
  hose.castShadow = true;
  W.crewDrain.add(hose);
  root.add(W.crewDrain);

  // backfill: the trench closed up with a fresh lawn patch for the last chapter
  const bf = new Batch();
  bf.mm(COL.topsoil, TR.x0, 0, TR.z0, TR.x1, -TR.depth, TR.z1, 'matte');
  bf.mm(COL.lawnDark, TR.x0 - 0.06, -TR.depth, TR.z0 - 0.06, TR.x1 + 0.06, -TR.depth + 0.04, TR.z1 + 0.06, 'matte');
  W.backfill = bf.bake(M);
  W.backfill.position.y = TR.depth;
  W.backfill.scale.y = 0.001;
  W.backfill.visible = false;
  root.add(W.backfill);
  // after the drain is clear, the jetter goes back to the bakkie; at the end the whole crew is there
  W.crewVan = new THREE.Group();
  const jv = jetter(M); jv.position.set(0.55, 0.03, 7.3); jv.rotation.y = 0;
  const p5 = person(M, { pose: 'stand' }); p5.position.set(0.5, 0.03, 7.95); p5.rotation.y = 2.6;
  W.crewVan.add(jv, p5);
  W.crewVan.visible = false;
  root.add(W.crewVan);
  W.crewSettle = new THREE.Group();
  [[3.15, 5.55, -0.3], [3.75, 5.95, -1.2], [2.9, 6.2, 2.6]].forEach(([x, z, r]) => { const q = person(M, { pose: 'stand', skin: r > 0 ? '#74492f' : r < -1 ? '#c99872' : '#8a5a3e' }); q.position.set(x, 0.05, z); q.rotation.y = r; W.crewSettle.add(q); });
  W.crewSettle.visible = false;
  root.add(W.crewSettle);

  /* ---------- window glow points (for interior lights) ---------- */
  W.roomLights = [V3(-3.2, 1.9, 0.2), V3(-2.8, 1.9, -3.2), V3(2.5, 1.9, -2.6), V3(2.5, 1.9, 0.6)];

  return W;
}
