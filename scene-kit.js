// Small toolkit for the house scene: a geometry batcher that merges many
// vertex-coloured parts into one mesh per material (keeps draw calls low),
// matrix and path helpers, and the procedural canvas textures.
import * as THREE from 'three';
import { mergeGeometries } from './assets/vendor/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from './assets/vendor/RoundedBoxGeometry.js';

export const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
export const clamp01 = (v) => Math.min(1, Math.max(0, v));
/** 0→1 over [a,b] with smoothstep easing */
export const smooth = (a, b, v) => { const t = clamp01((v - a) / (b - a)); return t * t * (3 - 2 * t); };
/** linear 0→1 over [a,b] */
export const lin = (a, b, v) => clamp01((v - a) / (b - a));
export const easeOut = (t) => 1 - Math.pow(1 - clamp01(t), 3);
export const easeInOut = (t) => { t = clamp01(t); return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; };
export const lerp = (a, b, t) => a + (b - a) * t;

/** Compose a matrix from position, Euler rotation and scale. */
const _q = new THREE.Quaternion(), _e = new THREE.Euler();
export function T(x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) {
  _e.set(rx, ry, rz);
  _q.setFromEuler(_e);
  return new THREE.Matrix4().compose(V3(x, y, z), _q, V3(sx, sy, sz));
}

// Shared unit primitives; the batcher clones and transforms them.
export const UNIT = {
  box: new THREE.BoxGeometry(1, 1, 1),
  cyl: new THREE.CylinderGeometry(1, 1, 1, 20),
  cyl8: new THREE.CylinderGeometry(1, 1, 1, 10),
  sphere: new THREE.SphereGeometry(1, 20, 14),
  blob: new THREE.IcosahedronGeometry(1, 2),
  cone: new THREE.ConeGeometry(1, 1, 18),
};
export const rbox = (w, h, d, r = 0.04) => new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2, h / 2, d / 2));

/** Triplanar world UVs, so speckle textures keep their scale on any box. */
function worldUV(g, scale) {
  const p = g.attributes.position, n = g.attributes.normal, uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) {
    const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)), az = Math.abs(n.getZ(i));
    let u, v;
    if (ay >= ax && ay >= az) { u = p.getX(i); v = p.getZ(i); }
    else if (ax >= az) { u = p.getZ(i); v = p.getY(i); }
    else { u = p.getX(i); v = p.getY(i); }
    uv.setXY(i, u * scale, v * scale);
  }
  uv.needsUpdate = true;
}

/**
 * Collects parts per material key and merges them on bake().
 * Every part gets a per-vertex colour, so one material serves many colours.
 */
export class Batch {
  constructor() { this.lists = new Map(); }
  add(geo, color, key = 'matte', matrix = null) {
    const g = geo.clone();
    const n = g.attributes.position.count;
    if (!g.index) g.setIndex([...Array(n).keys()]);
    for (const name of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(name)) g.deleteAttribute(name);
    if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 2), 2));
    if (!g.attributes.normal) g.computeVertexNormals();
    g.morphAttributes = {};
    g.clearGroups();
    if (matrix) g.applyMatrix4(matrix);
    const c = new THREE.Color(color);
    const arr = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { arr[i * 3] = c.r; arr[i * 3 + 1] = c.g; arr[i * 3 + 2] = c.b; }
    g.setAttribute('color', new THREE.BufferAttribute(arr, 3));
    if (!this.lists.has(key)) this.lists.set(key, []);
    this.lists.get(key).push(g);
    return this;
  }
  /** Box from its centre and size. */
  box(color, x, y, z, w, h, d, key = 'matte', rx = 0, ry = 0, rz = 0) {
    return this.add(UNIT.box, color, key, T(x, y, z, rx, ry, rz, w, h, d));
  }
  /** Box from two corners. */
  mm(color, x1, y1, z1, x2, y2, z2, key = 'matte') {
    return this.box(color, (x1 + x2) / 2, (y1 + y2) / 2, (z1 + z2) / 2, Math.abs(x2 - x1), Math.abs(y2 - y1), Math.abs(z2 - z1), key);
  }
  /** Cylinder between two points. */
  rod(color, a, b, r, key = 'matte', geo = UNIT.cyl) {
    const dir = b.clone().sub(a), len = dir.length();
    const q = new THREE.Quaternion().setFromUnitVectors(V3(0, 1, 0), dir.normalize());
    const m = new THREE.Matrix4().compose(a.clone().add(b).multiplyScalar(0.5), q, V3(r, len, r));
    return this.add(geo, color, key, m);
  }
  bake(materials, { cast = true, receive = true, uvScale = {} } = {}) {
    const group = new THREE.Group();
    for (const [key, list] of this.lists) {
      const geo = mergeGeometries(list, false);
      if (uvScale[key]) worldUV(geo, uvScale[key]);
      const mesh = new THREE.Mesh(geo, materials[key]);
      mesh.castShadow = cast && key !== 'glass';
      mesh.receiveShadow = receive;
      mesh.name = key;
      group.add(mesh);
    }
    this.lists.clear();
    return group;
  }
}

/** A polyline with rounded corners, as a curve for TubeGeometry. */
export function pipePath(pts, radius = 0.12) {
  const path = new THREE.CurvePath();
  const v = pts.map((p) => (p.isVector3 ? p.clone() : V3(...p)));
  let cur = v[0].clone();
  for (let i = 1; i < v.length; i++) {
    const next = v[i];
    if (i < v.length - 1) {
      const dirIn = next.clone().sub(v[i - 1]).normalize();
      const dirOut = v[i + 1].clone().sub(next).normalize();
      const r = Math.min(radius, next.distanceTo(v[i - 1]) / 2, next.distanceTo(v[i + 1]) / 2);
      const a = next.clone().sub(dirIn.multiplyScalar(r));
      const b = next.clone().add(dirOut.multiplyScalar(r));
      if (a.distanceTo(cur) > 1e-4) path.add(new THREE.LineCurve3(cur, a));
      path.add(new THREE.QuadraticBezierCurve3(a, next.clone(), b));
      cur = b;
    } else path.add(new THREE.LineCurve3(cur, next));
  }
  return path;
}
/** Tube along a rounded polyline. Segment count scales with length so drawRange growth looks even. */
export function tubeGeo(pts, r, bend = 0.12, radial = 10) {
  const path = pipePath(pts, bend);
  const segs = Math.max(8, Math.round(path.getLength() * 14));
  return new THREE.TubeGeometry(path, segs, r, radial, false);
}

/* ---------- canvas textures ---------- */
function canvasTex(w, h, draw, { repeat = true, srgb = true } = {}) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
// deterministic noise so every visit looks the same
let seed = 7;
export const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };

/** Neutral speckle: multiplied by vertex colours for soil, lawn, insulation and paving. */
export const speckleTex = () => canvasTex(256, 256, (g, w, h) => {
  g.fillStyle = '#d4d4d4'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 2600; i++) {
    const v = 150 + Math.floor(rnd() * 105);
    g.fillStyle = `rgba(${v},${v},${v},${0.35 + rnd() * 0.5})`;
    const s = 1 + rnd() * 2.6;
    g.fillRect(rnd() * w, rnd() * h, s, s);
  }
  for (let i = 0; i < 90; i++) { // a few pebbles
    const v = 230 + Math.floor(rnd() * 25);
    g.fillStyle = `rgba(${v},${v},${v},.8)`;
    g.beginPath(); g.arc(rnd() * w, rnd() * h, 1.5 + rnd() * 2.5, 0, Math.PI * 2); g.fill();
  }
});

/** Fine 45° hatch for the cut earth, multiplied by the band colours. */
export const hatchTex = () => canvasTex(128, 128, (g, w, h) => {
  g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, h);
  g.strokeStyle = 'rgba(0,0,0,.16)'; g.lineWidth = 1.4;
  for (let i = -h; i < w; i += 16) { g.beginPath(); g.moveTo(i, h); g.lineTo(i + h, 0); g.stroke(); }
});
/** Flowing dashes for the glowing pipe network (u runs along the pipe). */
export const dashTex = () => canvasTex(64, 8, (g, w, h) => {
  g.fillStyle = '#7a7a7a'; g.fillRect(0, 0, w, h);
  g.fillStyle = '#ffffff'; g.fillRect(0, 0, w * 0.42, h);
}, { srgb: false });

/** Concrete roof tile courses, charcoal. */
export const roofTex = () => canvasTex(256, 256, (g, w, h) => {
  g.fillStyle = '#4a5056'; g.fillRect(0, 0, w, h);
  const rows = 8, rh = h / rows;
  for (let r = 0; r < rows; r++) {
    const y = r * rh;
    const grd = g.createLinearGradient(0, y, 0, y + rh);
    grd.addColorStop(0, '#565d63'); grd.addColorStop(0.75, '#454b51'); grd.addColorStop(1, '#2b2f33');
    g.fillStyle = grd; g.fillRect(0, y, w, rh);
    const off = (r % 2) * 16;
    g.fillStyle = 'rgba(20,22,24,.55)';
    for (let x = off; x < w + 32; x += 32) g.fillRect(x, y, 1.5, rh);
  }
});

/** The van livery, drawn from their real vehicles: logo, service list, phone number. */
/** The bakkie livery. Top half: the canopy strip (4:1). Bottom-left square: the door logo. */
export const liveryTex = () => canvasTex(1024, 512, (g, w, h) => {
  g.fillStyle = '#f3f4f2'; g.fillRect(0, 0, w, h);
  const green = '#2BA84A';
  const hex = (hx, hy, R, lw) => {
    g.strokeStyle = green; g.lineWidth = lw; g.lineJoin = 'round'; g.lineCap = 'round';
    g.beginPath();
    for (let i = 0; i < 6; i++) { const a = Math.PI / 6 + i * Math.PI / 3; const x = hx + Math.cos(a) * R, y = hy + Math.sin(a) * R; if (i === 0) g.moveTo(x, y); else g.lineTo(x, y); }
    g.closePath(); g.stroke();
    const k = R / 74; g.fillStyle = green;
    g.beginPath(); g.moveTo(hx + 12 * k, hy - 50 * k); g.lineTo(hx - 30 * k, hy + 12 * k); g.lineTo(hx - 2 * k, hy + 12 * k); g.lineTo(hx - 12 * k, hy + 52 * k); g.lineTo(hx + 32 * k, hy - 10 * k); g.lineTo(hx + 4 * k, hy - 10 * k); g.closePath(); g.fill();
  };
  hex(120, 128, 78, 14);
  g.fillStyle = '#2f3532'; g.font = '700 76px Figtree, system-ui, sans-serif'; g.fillText('LIGHTNING', 236, 112);
  g.font = '500 76px Figtree, system-ui, sans-serif'; g.fillText('PLUMBERS', 636, 112);
  g.fillStyle = green; g.font = '700 72px Figtree, system-ui, sans-serif'; g.fillText('072 571 6179', 236, 212);
  hex(128, 352, 64, 12);
  g.fillStyle = '#2f3532'; g.font = '700 34px Figtree, system-ui, sans-serif'; g.textAlign = 'center';
  g.fillText('LIGHTNING', 128, 466);
}, { repeat: false });

/** Soft round shadow for contact shadows under objects. */
export const blobTex = () => canvasTex(128, 128, (g, w, h) => {
  const grd = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
  grd.addColorStop(0, 'rgba(0,0,0,.85)'); grd.addColorStop(0.55, 'rgba(0,0,0,.35)'); grd.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = grd; g.fillRect(0, 0, w, h);
}, { repeat: false, srgb: false });

/** Backdrop: a soft dusk gradient behind the diorama. */
export const skyTex = () => canvasTex(16, 512, (g, w, h) => {
  const grd = g.createLinearGradient(0, 0, 0, h);
  grd.addColorStop(0, '#0b1015'); grd.addColorStop(0.6, '#131b24'); grd.addColorStop(1, '#1a232d');
  g.fillStyle = grd; g.fillRect(0, 0, w, h);
}, { repeat: false });

/**
 * Make a material draw its back faces as flat architectural "poche".
 * When a clipping plane slices a wall or the roof, the cut reads as a solid section.
 */
let pocheLinear = false;
/** Call before the first render: true when the scene renders through EffectComposer (linear target). */
export const setPocheLinear = (v) => { pocheLinear = v; };
export function withPoche(mat, hex = '#22282a') {
  const c = new THREE.Color(hex);
  if (!pocheLinear) c.convertLinearToSRGB(); // written after the output transform when drawing straight to the screen
  mat.side = THREE.DoubleSide;
  mat.onBeforeCompile = (s) => {
    s.uniforms.pocheColor = { value: c };
    s.fragmentShader = 'uniform vec3 pocheColor;\n' + s.fragmentShader.replace(
      '#include <dithering_fragment>',
      '#include <dithering_fragment>\n if (!gl_FrontFacing) gl_FragColor.rgb = pocheColor;'
    );
  };
  mat.customProgramCacheKey = () => 'poche' + hex + pocheLinear;
  return mat;
}
