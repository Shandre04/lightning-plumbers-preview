// The opening: one night call-out in 3D, then the whole house by day.
// Chapter ids (they are names, not an order; ORDER below is the order on the page):
//   0 the team at work around the house, under the headline
//   5 the geyser bursts at night, the bakkie arrives, the crew swaps it
//   4 the next day: the house opened up, with every other job the team does under way
//   6 everything closes up again (kept in the scene, but the page now ends on 4)
// If WebGL is missing or anything fails, the still of the house (.intro-poster) stays as the fallback.
import * as THREE from 'three';
import { RoomEnvironment } from './assets/vendor/RoomEnvironment.js';
import { V3, clamp01, smooth, lin, easeOut, easeInOut, lerp, hatchTex, roofTex, liveryTex, blobTex, dashTex, withPoche, setPocheLinear } from './scene-kit.js';
import { buildWorld, L } from './scene-build.js';

const intro = document.querySelector('.intro');
const stick = document.querySelector('.intro-stick');
const panel = document.querySelector('.intro-panel');
const canvas = document.querySelector('.scene3d');
const motion = document.documentElement.classList.contains('motion');

/* Chapter boundaries in intro scroll progress (main.js uses the same numbers for the clock and the hand-off). */
const SEG = { 0: [0, 0.11], 5: [0.11, 0.8], 4: [0.8, 1], 6: [1, 1.1] };
const ORDER = [0, 5, 4];
const chapterAt = (p) => { let k = 0; while (k < ORDER.length - 1 && p >= SEG[ORDER[k + 1]][0]) k++; const i = ORDER[k]; return { i, u: lin(SEG[i][0], SEG[i][1], p) }; };
const at = (ch, u) => SEG[ch][0] + (SEG[ch][1] - SEG[ch][0]) * u; // chapter-local u → intro progress

/* Camera shots. az = degrees round from the street, el = degrees up, r = half-height of the frame in metres.
   wf = how much wider than tall the frame must stay (portrait screens), tP/rP = phone overrides. */
const S = {
  arrive: { t: V3(-0.8, 0.75, 0.9), az: 36, el: 30, r: 7.2, tP: V3(-0.8, 0.3, 0.9), rP: 8.7, wf: 1.05 },
  coc: { t: V3(-0.7, 2.95, -0.8), az: 32, el: 30, r: 8.9, tP: V3(-0.7, 2.1, -0.8), rP: 8.8, wf: 1.05 },
  roof: { t: V3(0.45, 2.4, -0.9), az: 30, el: 40, r: 4.0, tP: V3(0.5, 2.7, -0.9), rP: 3.6 },
  burst: { t: V3(0.55, 4.05, -0.55), az: 26, el: 38, r: 2.6, tP: V3(0.55, 4.0, -0.6), rP: 2.4 },
  gate: { t: V3(1.6, 1.35, 5.6), az: 26, el: 25, r: 3.5, wf: 1.5, tP: V3(2.3, 0.6, 6.4), rP: 2.6 },
  fix: { t: V3(1.5, 3.5, -1.0), az: 38, el: 34, r: 2.7, tP: V3(1.3, 3.5, -0.9), rP: 2.5 },
  done: { t: V3(0.55, 4.48, -0.3), az: 40, el: 26, r: 0.95, wf: 1.2, tP: V3(0.45, 4.3, -0.2), rP: 0.95 },
  settle: { t: V3(-0.5, 0.2, 1.6), az: 40, el: 28, r: 7.6, rP: 9.2, wf: 1.05 },
};
/* Key shots over the scroll: [start moving, arrive, shot]. Between arrivals the camera holds with a slow drift. */
const KF = [
  [0, 0, S.arrive],
  [at(5, 0), at(5, 0.13), S.roof],
  [at(5, 0.16), at(5, 0.25), S.burst],
  [at(5, 0.29), at(5, 0.35), S.gate],
  [at(5, 0.45), at(5, 0.54), S.fix],
  [at(5, 0.8), at(5, 0.88), S.done],
  [at(4, 0), at(4, 0.32), S.coc],
  [at(6, 0), at(6, 0.4), S.settle],
];
const STILL_SHOT = { t: V3(-0.9, 2.3, -0.2), az: 34, el: 30, r: 9.6, wf: 1.05 };
const LIFT = 3.4;     // how far the roof space floats up in the exploded view
const LIFT_GEYSER = 1.1; // in the geyser chapter it comes back down to just above the cut walls

/* The three fix beats in the geyser chapter: [from, to, text, anchor] in chapter-local u. */
const BEATS = [
  [0.575, 0.64, 'Water off', 'pcv'],
  [0.64, 0.7, 'Power checked off at the DB', 'db'],
  [0.7, 0.81, 'Old geyser out', 'hatch'],
  [0.81, 0.87, 'New geyser on its drip tray', 'geyserTop'],
];

function start() {
  // Quality tier. Machines with 8 GB or less, or four cores or fewer, start on the light tier;
  // a slow frame average later steps any machine down further (never back up).
  // Resolution follows motion: frames drawn while the scroll or the camera is moving use a lighter
  // pixel ratio, and once everything rests one sharp frame is drawn, supersampled on 1x screens
  // (that is the anti-aliasing: the context itself has none, which keeps moving frames cheap).
  const phoneish = matchMedia('(max-width: 767px)').matches;
  const mem = navigator.deviceMemory || 8, cores = navigator.hardwareConcurrency || 4;
  const low = mem <= 8 || cores <= 4;
  const dev = window.devicePixelRatio || 1;
  const dpr = Math.min(dev, low ? 1.25 : 1.5);
  const sharpDpr = Math.min(2, dev < 1.5 ? dev * 2 : dev);
  let moveK = phoneish ? 0.8 : low ? 0.6 : 0.85; // phone GPUs cope better with fill than thin laptop chips; slow ones still step down
  const moveDpr = () => Math.max(0.5, dpr * moveK);
  let renderer;
  try {
    // a transparent canvas: the page's own paper and dot grid show through around the model
    renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: false, powerPreference: 'high-performance' });
  } catch (err) { return; }
  // Only now is the intro given its long scroll: without 3D it stays one screen. Someone who is already
  // further down (a slow connection, or a link to a section) keeps the short version, so nothing jumps.
  if (motion) {
    if (window.scrollY > window.innerHeight * 0.3) { renderer.dispose(); return; }
    intro.classList.add('is-tall');
  }
  renderer.setClearColor(0x000000, 0);
  renderer.autoClear = false; // draw() clears once, then lays the fade over the model
  let curDpr = sharpDpr;
  renderer.setPixelRatio(curDpr);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NeutralToneMapping; // keeps the authored colours close to the page's palette
  renderer.toneMappingExposure = 1;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.shadowMap.autoUpdate = false; // redrawn only when something that casts a shadow moves
  renderer.localClippingEnabled = true;
  setPocheLinear(false);

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  pmrem.dispose();
  scene.environmentIntensity = 0.55;
  const camera = new THREE.PerspectiveCamera(20, 1, 1, 260);

  /* ---------- clipping: walls cut down in the cut-away ---------- */
  const wallClip = new THREE.Plane(V3(0, -1, 0), 10);
  const atticClip = new THREE.Plane(V3(0, 0, -1), 50); // keeps z < constant: cuts the roof space open on the camera side

  /* ---------- materials ---------- */
  const tex = { hatch: hatchTex(), roof: roofTex(), livery: liveryTex(), blob: blobTex(), dash: dashTex() };
  // a wet patch: overlapping soft blobs, so the stain spreads with an uneven edge
  const stainTex = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 256;
    const g = c.getContext('2d');
    const blobs = [[128, 128, 110, 1], [88, 104, 70, 1], [172, 150, 74, 1], [118, 188, 62, 0.9], [162, 82, 56, 0.9], [74, 162, 48, 0.8]];
    for (const [x, y, r, a] of blobs) { const grd = g.createRadialGradient(x, y, 0, x, y, r); grd.addColorStop(0, 'rgba(255,255,255,' + a + ')'); grd.addColorStop(0.72, 'rgba(255,255,255,' + a * 0.9 + ')'); grd.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = grd; g.fillRect(0, 0, 256, 256); }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  })();
  // light on the ground: a white falloff for additive glows (the shadow blob is dark, so it cannot be reused)
  const glowTex = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 128;
    const g = c.getContext('2d'), grd = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    grd.addColorStop(0, '#fff'); grd.addColorStop(0.45, 'rgba(255,255,255,.42)'); grd.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grd; g.fillRect(0, 0, 128, 128);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  })();
  const hdr = (hex, k) => new THREE.Color(hex).multiplyScalar(k);
  // Matte surfaces use Lambert shading: it suits the calm, model-like look and costs far less per pixel than
  // physically based shading on integrated graphics. Only the shiny parts (chrome, the new geyser, water) stay PBR.
  const std = (o) => {
    if ((o.metalness ?? 0) >= 0.5 || (o.roughness ?? 1) < 0.15) return new THREE.MeshStandardMaterial(o);
    const { roughness, metalness, ...rest } = o;
    return new THREE.MeshLambertMaterial(rest);
  };
  const glowMat = (hex, k) => new THREE.MeshBasicMaterial({ color: hdr(hex, k), map: tex.dash, transparent: true, depthTest: false, depthWrite: false, toneMapped: false });
  const M = {
    matte: std({ vertexColors: true, roughness: 0.88 }),
    satin: std({ vertexColors: true, roughness: 0.42 }),
    metal: std({ vertexColors: true, roughness: 0.32, metalness: 0.95 }),
    chrome: std({ vertexColors: true, roughness: 0.14, metalness: 1 }),
    soil: std({ vertexColors: true, roughness: 0.96, map: tex.hatch }),
    wall: withPoche(std({ vertexColors: true, roughness: 0.9, clippingPlanes: [wallClip], clipShadows: true }), '#55504a'),
    glass: std({ vertexColors: true, roughness: 0.3, emissive: '#ffcf8f', emissiveIntensity: 0, clippingPlanes: [wallClip] }),
    clear: std({ vertexColors: true, roughness: 0.05, metalness: 0.2, transparent: true, opacity: 0.16, depthWrite: false }),
    roof: std({ map: tex.roof, roughness: 0.72, side: THREE.DoubleSide }),
    roofTrim: std({ vertexColors: true, roughness: 0.6 }),
    hdpe: std({ color: '#1c1e20', roughness: 0.38, side: THREE.DoubleSide }),
    hdpeStripe: std({ color: '#2f7fd0', roughness: 0.38 }),
    pipeCore: new THREE.MeshBasicMaterial({ color: '#070809' }),
    pvcCut: std({ color: '#d9dcde', roughness: 0.5, side: THREE.FrontSide }),
    pvcIn: std({ color: '#353c41', roughness: 0.7, side: THREE.BackSide }),
    pvc: std({ color: '#d4d7d9', roughness: 0.5 }),
    blockage: std({ color: '#3a2918', roughness: 0.92, flatShading: true }),
    spoil: std({ color: '#7a6049', roughness: 0.96, flatShading: true }),
    flow: std({ color: '#7fb6d6', roughness: 0.05, metalness: 0.2, transparent: true, opacity: 0.8, emissive: '#3b86b8', emissiveIntensity: 0.3 }),
    jet: new THREE.MeshBasicMaterial({ color: '#d9eefb' }),
    tile: std({ roughness: 0.3 }),
    // the network glows through the walls (x-ray) with dashes flowing along it
    coldGlow: glowMat('#2f86e0', 1),
    hotGlow: glowMat('#e8692a', 1),
    wasteGlow: glowMat('#8d989e', 1),
    pool: new THREE.MeshBasicMaterial({ map: glowTex, color: '#ffc27a', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }),
    tankOld: std({ color: '#9c9f9a', roughness: 0.62, metalness: 0.55 }),
    tankNew: std({ color: '#d4dade', roughness: 0.22, metalness: 0.9 }),
    lever: std({ color: '#3a3f42', roughness: 0.4, emissive: '#2BA84A', emissiveIntensity: 0 }),
    water: std({ color: '#86b9d6', roughness: 0.04, metalness: 0.3, transparent: true, opacity: 0.85 }),
    // water: each drop carries its own tone (see WATER), so a jet has a deep edge and a bright core
    drop: new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.9, depthWrite: false }),
    splash: new THREE.MeshBasicMaterial({ color: '#cfe8f8', transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide }),
    atticCut: withPoche(std({ vertexColors: true, roughness: 0.9, clippingPlanes: [atticClip], clipShadows: true }), '#55504a'),
    batt: withPoche(std({ color: '#d9cba2', roughness: 1, clippingPlanes: [atticClip], clipShadows: true }), '#6a6052'),
    headlamp: new THREE.MeshBasicMaterial({ color: '#a29d93' }),
    headPool: new THREE.MeshBasicMaterial({ map: glowTex, color: '#ffe2b0', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }),
    blob: new THREE.MeshBasicMaterial({ map: tex.blob, transparent: true, opacity: 0.42, depthWrite: false, color: '#1d2420' }),
    // the model's shadow on the page below it, like an architect's model on a white table
    blobSoft: new THREE.MeshBasicMaterial({ map: tex.blob, transparent: true, opacity: 0.26, depthWrite: false, color: '#26302a' }),
    stain: new THREE.MeshBasicMaterial({ map: stainTex, transparent: true, opacity: 0.8, depthWrite: false, color: '#5a4630', clippingPlanes: [atticClip], polygonOffset: true, polygonOffsetFactor: -4 }),
    puddle: std({ color: '#3d5a6e', roughness: 0.04, metalness: 0.4, transparent: true, opacity: 0.75 }),
    lamp: new THREE.MeshBasicMaterial({ color: '#fff4e0' }),
    tail: new THREE.MeshBasicMaterial({ color: '#c0392b' }),
    decal: std({ map: tex.livery, roughness: 0.5, polygonOffset: true, polygonOffsetFactor: -2 }),
    hose: std({ color: '#1f2124', roughness: 0.5 }),
    mark: new THREE.MeshBasicMaterial({ color: '#2BA84A', transparent: true, depthTest: false, depthWrite: false, toneMapped: false }),
  };

  // the bakkie leaves and returns by driving over the edge of the slab, so its materials stop there
  const edgeClip = [new THREE.Plane(V3(1, 0, 0), -L.slab.x0), new THREE.Plane(V3(-1, 0, 0), L.slab.x1)];
  M.van = { ...M };
  for (const k of ['matte', 'satin', 'metal', 'chrome', 'headlamp', 'headPool', 'tail', 'decal', 'blob']) { M.van[k] = M[k].clone(); M.van[k].clippingPlanes = edgeClip; }

  const W = buildWorld(M, tex);
  scene.add(W.root);

  /* ---------- light: a soft studio daylight on the page, warm windows as a small accent ---------- */
  // Six lights in all (each one costs in every shaded pixel); none is ever toggled, only dimmed, so no shader rebuilds.
  const hemi = new THREE.HemisphereLight('#ffffff', '#d6cfc2', 1.7);
  scene.add(hemi);
  const HEMI_DAY = new THREE.Color('#ffffff'), HEMI_NIGHT = new THREE.Color('#8ea6d8');
  const KEY_DAY = new THREE.Color('#fff4e6'), KEY_NIGHT = new THREE.Color('#a9c0f0'); // moonlight
  const LAMP_OFF = M.headlamp.color.clone(), LAMP_ON = new THREE.Color('#fff6df');
  const STAIN = M.stain.color.clone();
  const key = new THREE.DirectionalLight('#fff4e6', 2.1);
  key.position.set(-14, 20, 13);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  Object.assign(key.shadow.camera, { left: -14, right: 14, top: 12, bottom: -12, near: 2, far: 60 });
  key.shadow.bias = -0.0006;
  key.shadow.normalBias = 0.03;
  scene.add(key, key.target);
  const fillLight = new THREE.DirectionalLight('#e4ecf5', 0.55);
  fillLight.position.set(14, 8, -12);
  scene.add(fillLight);
  // the street light stays as a prop: its lens glows a little, no beam in daylight
  const lampPos = W.streetLamp;
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.08, 0.24), M.roofTrim);
  head.geometry.setAttribute('color', new THREE.Float32BufferAttribute(new Array(head.geometry.attributes.position.count * 3).fill(0.3), 3));
  head.position.copy(lampPos).add(V3(0, 0.05, 0));
  const lens = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.015, 0.16), M.lamp);
  lens.position.copy(lampPos).add(V3(0, 0.005, 0));
  // the pool of light it throws on the street, at night only
  const lampPool = new THREE.Mesh(new THREE.PlaneGeometry(6.4, 4.2), new THREE.MeshBasicMaterial({ map: glowTex, color: '#ffd9a0', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, clippingPlanes: [...edgeClip, new THREE.Plane(V3(0, 0, -1), L.slab.z1)] }));
  lampPool.rotation.x = -Math.PI / 2; lampPool.position.set(lampPos.x, 0.1, lampPos.z - 0.2); lampPool.renderOrder = 1;
  scene.add(head, lens, lampPool);
  // No point or spot lights: each one would be paid for in every shaded pixel. The green "fixed" moments and the
  // warm light after the swap are carried by emissive accents and a warmer sky light instead.
  const HEMI_WARM = new THREE.Color('#ffe6c4');

  /* ---------- water: one particle pool for the jet, the burst, the drips and the tray drain ---------- */
  const N = low ? 300 : 600; // pool size; emission rates scale with it so the jets keep their length
  let rateK = low ? 0.3 : 0.5; // the burst alone keeps about N/1.1 drops in the air at this rate
  const drops = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 6, 5), M.drop, N);
  drops.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  drops.frustumCulled = false;
  // Everything that moves on its own (drops, mist, splash rings) lives in a second scene, drawn over the first.
  // While the camera holds, the house itself is drawn once and reused, and only the water is redrawn (see hold()).
  const live = new THREE.Scene(), liveAttic = new THREE.Group();
  liveAttic.matrixAutoUpdate = false;
  live.add(drops, liveAttic);
  const P = Array.from({ length: N }, () => ({ life: 0, p: V3(0, 0, 0), v: V3(0, 0, 0), g: 6, floor: -9, size: 0.01 }));
  const hide = new THREE.Matrix4().makeScale(0, 0, 0);
  const tmpM = new THREE.Matrix4(), tmpQ = new THREE.Quaternion(), tmpS = V3(0, 0, 0), UP = V3(0, 1, 0), dir = V3(0, 0, 0);
  // deep blue holds the shape against pale insulation; near-white gleams against timber, soil and the night
  const WATER = { deep: new THREE.Color('#1f6fb8'), mid: new THREE.Color('#4a9ad6'), bright: new THREE.Color('#e4f4fd') };
  for (let i = 0; i < N; i++) drops.setColorAt(i, WATER.mid); // set before the shaders are built, so they include it
  let cursor = 0;
  const emit = (pos, vel, { life = 0.8, g = 6, floor = -9, size = 0.01, spread = 0, tone = WATER.mid } = {}) => {
    const n = cursor++ % N, q = P[n];
    drops.setColorAt(n, tone); drops.instanceColor.needsUpdate = true;
    alive = true;
    q.life = life; q.p.copy(pos); q.v.copy(vel);
    if (spread) q.v.add(V3((Math.random() - 0.5) * spread, (Math.random() - 0.5) * spread, (Math.random() - 0.5) * spread));
    q.g = g; q.floor = floor; q.size = size;
  };
  let alive = true; // any drop in flight (the frame loop keeps drawing while there are)
  const stepDrops = (dt) => {
    if (!alive) return;
    let any = false;
    for (let i = 0; i < N; i++) {
      const q = P[i];
      if (q.life <= 0) { drops.setMatrixAt(i, hide); continue; }
      q.life -= dt;
      q.v.y -= q.g * dt;
      q.p.addScaledVector(q.v, dt);
      if (q.p.y < q.floor) q.life = 0;
      if (q.life <= 0) { drops.setMatrixAt(i, hide); continue; }
      any = true;
      const sp = q.v.length();
      dir.copy(q.v).normalize();
      tmpQ.setFromUnitVectors(UP, dir);
      tmpS.set(q.size, q.size * (1 + sp * 1.6), q.size);
      tmpM.compose(q.p, tmpQ, tmpS);
      drops.setMatrixAt(i, tmpM);
    }
    drops.visible = any;
    alive = any;
    drops.instanceMatrix.needsUpdate = true;
  };
  const dryUp = () => { for (const q of P) if (q.life > 0.12 && q.g !== 7) q.life = 0.12; }; // (g 7 is the tray draining outside)
  const acc = { burst: 0, tray: 0, drip: 0 };
  let dropK = (phoneish ? 1.4 : 1) * (low ? 1.45 : 1.25); // bigger drops on small screens and smaller pools, so the jets still read
  const JETS = [V3(1.9, 1.75, 0.35), V3(0.85, 2.3, -0.55), V3(2.3, 0.7, -0.85)]; // aimed away from the cut, so they land on the insulation
  // move a tank between its cradle (t = 0) and down through the roof hatch (t = 1)
  const hatchMove = (tank, t) => {
    const a = easeInOut(clamp01(t / 0.38)), b = easeInOut(lin(0.38, 0.58, t)), c = easeInOut(lin(0.58, 1, t));
    tank.position.set(lerp(W.tankHome.x, W.hatch.x, a), W.tankHome.y + 0.12 * a - 1.9 * c, W.tankHome.z);
    tank.rotation.x = b * Math.PI / 2;
    tank.visible = t < 0.97;
  };
  // mist around the burst: a soft additive sprite
  const mistTex = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 128;
    const g = c.getContext('2d'); const grd = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    grd.addColorStop(0, 'rgba(255,255,255,.9)'); grd.addColorStop(0.5, 'rgba(255,255,255,.3)'); grd.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grd; g.fillRect(0, 0, 128, 128);
    return new THREE.CanvasTexture(c);
  })();
  const mist = new THREE.Sprite(new THREE.SpriteMaterial({ map: mistTex, color: '#d6e9f7', transparent: true, opacity: 0, depthWrite: false }));
  mist.position.copy(W.burstPoint).add(V3(0.15, 0.05, 0.15));
  liveAttic.add(mist);

  const ringG = new THREE.RingGeometry(0.82, 1, 40);
  ringG.rotateX(-Math.PI / 2);
  // splash rings where each jet lands on the insulation
  const splashes = JETS.map((v) => {
    const g = 6.5, h = W.burstPoint.y - (W.trayY + 0.005), t = (v.y + Math.sqrt(v.y * v.y + 2 * g * h)) / g;
    const m = new THREE.Mesh(ringG, M.splash.clone()); m.visible = false;
    m.position.set(W.burstPoint.x + v.x * t, W.trayY + 0.005, W.burstPoint.z + v.z * t); m.renderOrder = 2;
    liveAttic.add(m); return m;
  });

  /* ---------- callouts: DOM labels pinned to 3D points ---------- */
  const story = panel.querySelector('.story');
  const cos = [...panel.querySelectorAll('.co')].map((el) => ({
    el, ch: +el.dataset.ch, at: el.dataset.at, side: el.dataset.side || 'r',
    dot: el.querySelector('.co-dot'), line: el.querySelector('.co-line'), card: el.querySelector('.co-card'), on: false, w: 0, h: 0,
    checks: [...el.querySelectorAll('.co-checks li')],
  }));
  const tags = [...panel.querySelectorAll('.tag')].map((el) => ({ el, at: el.dataset.at, day: !!el.closest('.day'), label: el.querySelector('.tag-t') }));
  const keys = [...panel.querySelectorAll('.tag-key')];
  const beatEl = panel.querySelector('.beat');
  const beatT = beatEl?.querySelector('.beat-t');
  const copyEl = panel.querySelector('.intro-copy');
  let fadeA = 0.64, fadeB = 0.97; // where the model starts and finishes fading into the paper (setFade)
  let docked = false, dockBottom = false, bounds = { w: 1, h: 1, top: 0, bottom: 0, left: 0, right: 0 };
  const measureCards = () => cos.forEach((c) => { c.w = c.card.offsetWidth; c.h = c.card.offsetHeight; });

  /* ---------- sizing ---------- */
  let isReady = false, needDraw = true; // shaders built; nothing is drawn before that
  let aspect = 1, vw = 1, vh = 1, stickTop = 0, inset = { top: 0, bottom: 0, left: 0, right: 0 };
  const resize = () => {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    vw = w; vh = h;
    renderer.setSize(w, h, false);
    const pb = panel.getBoundingClientRect();
    const cb = copyEl.getBoundingClientRect();
    const copyBeside = cb.left - pb.left > pb.width * 0.4; // landscape phones: the copy sits in a column on the right
    docked = motion && (w < 768 || h < 520 || w / h < 0.85);
    dockBottom = docked && copyBeside;
    story.classList.toggle('is-docked', docked);
    story.classList.toggle('dock-bottom', dockBottom);
    inset = { top: 0, bottom: 0, left: 0, right: 0 };
    if (copyBeside) inset.right = pb.right - cb.left;
    else inset.bottom = Math.max(0, pb.bottom - cb.top);
    story.style.setProperty('--free-w', `${Math.round(w - inset.right)}px`);
    measureCards();
    if (docked && !dockBottom) inset.top = Math.max(0, ...keys.map((k) => k.offsetHeight)) + 12; // the numbered key on small phones
    if (!motion) inset = { top: 0, bottom: 0, left: 0, right: 0 };
    bounds = { w, h, top: inset.top, bottom: h - inset.bottom, left: 0, right: w - inset.right };
    const offX = (inset.right - inset.left) / 2, offY = (inset.bottom - inset.top) / 2;
    camera.setViewOffset(w, h, offX, offY, w, h);
    aspect = w / h;
    camera.aspect = aspect;
    camera.updateProjectionMatrix();
    stickTop = parseFloat(getComputedStyle(stick).top) || 0;
    measureIntro();
    for (const t of tags) t.lw = 0; // label widths are measured again on the next placement
    setFade();
    if (!isReady) return;
    needDraw = true; // a resize clears the canvas, so the next frame must draw even if nothing moved
    if (!running) render(true); else wake();
  };
  const portraitPhone = () => vw < 768 && aspect < 1;
  // fit: how far back the camera stands so a shot's radius fills the free area
  const fitDistance = (r, wf) => {
    const freeH = Math.max(160, vh - inset.top - inset.bottom), freeW = Math.max(160, vw - inset.left - inset.right);
    const half = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    const byH = r * (vh / freeH) / half;
    const byW = r * wf * (vw / freeW) / (half * aspect);
    return Math.max(byH, byW);
  };

  /* ---------- progress, measured the same way main.js measures it ---------- */
  // progress comes from the scroll position and sizes cached on resize, so a frame never forces a layout
  let introTop = 0, introRun = 0;
  const measureIntro = () => { introTop = intro.getBoundingClientRect().top + window.scrollY; introRun = intro.offsetHeight - stick.offsetHeight; };
  const progress = () => {
    if (!motion) return 1;
    return introRun > 0 ? clamp01((window.scrollY + stickTop - introTop) / introRun) : 1;
  };

  /* ---------- pointer parallax on desktop ---------- */
  let pointerX = 0, pointerY = 0, px = 0, py = 0;
  if (motion && matchMedia('(hover: hover) and (pointer: fine)').matches) {
    panel.addEventListener('pointermove', (e) => {
      const b = panel.getBoundingClientRect();
      pointerX = ((e.clientX - b.left) / b.width - 0.5) * 2;
      pointerY = ((e.clientY - b.top) / b.height - 0.5) * 2;
      wake();
    });
    panel.addEventListener('pointerleave', () => { pointerX = pointerY = 0; wake(); });
  }

  /* ---------- camera rig: eased moves between key shots, damped against scroll jitter ---------- */
  const cam = { t: V3(0, 0, 0), az: 0, el: 0, r: 10, wf: 1.2 };
  let first = true;
  const resolve = (s) => {
    const ph = portraitPhone();
    return { t: (ph && s.tP) || s.t, az: s.az, el: s.el, r: (ph && s.rP) || s.r, wf: s.wf || (aspect < 1 ? 1.15 : 1.25) };
  };
  const shotFor = (p) => {
    if (!motion) return resolve(STILL_SHOT);
    let k = 0;
    while (k < KF.length - 1 && p >= KF[k + 1][0]) k++;
    const [p0, p1, shot] = KF[k];
    const a = resolve(KF[Math.max(0, k - 1)][2]), b = resolve(shot);
    const e = p1 > p0 ? easeInOut(lin(p0, p1, p)) : 1;
    const { i, u } = chapterAt(p);
    const drift = (u - 0.5) * (i === 5 ? 3 : 5); // a slow orbit while a chapter holds, so it never feels frozen
    return { t: a.t.clone().lerp(b.t, e), az: lerp(a.az, b.az, e) + drift, el: lerp(a.el, b.el, e), r: lerp(a.r, b.r, e), wf: lerp(a.wf, b.wf, e) };
  };

  /* ---------- the parts of the house that are simply there: tiled bathroom, clear drain ---------- */
  W.floorTiles.userData.cells.forEach((c, k) => { tmpM.makeTranslation(c.x, L.floor + 0.02, c.z); W.floorTiles.setMatrixAt(k, tmpM); });
  W.floorTiles.instanceMatrix.needsUpdate = true;
  W.wallTiles.userData.cells.forEach((c, k) => { tmpQ.setFromAxisAngle(UP, c.ry); tmpS.set(1, 1, 1); tmpM.compose(V3(c.x, c.y, c.z), tmpQ, tmpS); W.wallTiles.setMatrixAt(k, tmpM); });
  W.wallTiles.instanceMatrix.needsUpdate = true;
  W.nozzle.visible = W.blockage.visible = false;
  W.flow.scale.set(1, W.drainRun.z1 - W.drainRun.z0 + 0.2, 1);
  W.flow.position.z = (W.drainRun.z0 - 0.2 + W.drainRun.z1) / 2;
  M.flow.emissiveIntensity = 0.3;

  /* ---------- load entrance: the bakkie drives up to the gate ---------- */
  const t0 = performance.now();
  const arrival = (now) => (motion ? easeOut(clamp01((now - t0 - 250) / 2600)) : 1);

  /* ---------- the story, as a pure function of scroll progress ---------- */
  const FL = L.floor;
  let quiet = false; // the camera is at rest: only water can still be moving
  let beatIdx = -2, beatW = 0, busy = true, shadowSig = '', shadowCh = -1, frameNo = 0, shadowFrame = 0;
  // people and machines grow in and out where they stand; the hose is only there once its machine is
  const crewIn = (g, k) => {
    g.visible = k > 0.001;
    for (const m of g.children) { if (m.isMesh) { m.visible = k > 0.98; continue; } m.userData.s ??= m.scale.x; m.scale.setScalar(m.userData.s * Math.max(0.001, k)); }
  };
  const apply = (p, dt, now) => {
    const still = !motion;
    const { i: ci, u } = chapterAt(p);
    intro.dataset.scene = still ? 'still' : String(ci);

    /* light: soft daylight; night falls on the model for the call-out (05) and stays, warmed by the work light, until the new geyser is in.
       Only the model dims: the page around it stays as it is. */
    const dim = still ? 0 : 0.5 * smooth(at(4, 0.2), at(4, 0.35), p) * (1 - smooth(at(4, 1), at(6, 0.05), p));
    const night = still ? 0 : smooth(at(5, 0.03), at(5, 0.14), p) * (1 - 0.42 * smooth(at(5, 0.8), at(5, 0.88), p)) * (1 - smooth(at(5, 0.99), at(4, 0.22), p));
    const lights = motion ? smooth(0.15, 0.45, (now - t0) / 2600) : 1;
    key.intensity = 2.0 * (1 - 0.4 * dim) * (1 - 0.72 * night);
    key.color.copy(KEY_DAY).lerp(KEY_NIGHT, night);
    hemi.intensity = 1.7 * (1 - 0.3 * dim) * (1 - 0.5 * night);
    hemi.color.copy(HEMI_DAY).lerp(HEMI_NIGHT, night);
    fillLight.intensity = 0.55 * (1 - 0.3 * dim) * (1 - 0.5 * night);
    scene.environmentIntensity = 0.55 * (1 - 0.4 * dim) * (1 - 0.55 * night);
    const cutCalm = still ? 0 : smooth(at(5, 0), at(5, 0.12), p) * (1 - smooth(at(6, 0), at(6, 0.3), p));
    M.glass.emissiveIntensity = lights * (0.35 + 0.9 * night + 0.3 * dim) * (1 - 0.5 * cutCalm * (1 - night));
    M.stain.color.copy(STAIN).multiplyScalar(1 - 0.6 * night); // unlit, so it is dimmed by hand
    // the darker model fades out sooner, so the clock and the small chapter labels keep clean paper behind them
    const pull = fadeMat.uniforms.axis.value ? 0 : night;
    fadeMat.uniforms.a.value = fadeA - 0.1 * pull; fadeMat.uniforms.b.value = fadeB - 0.13 * pull;
    M.pool.opacity = 0.5 * lights * night * (1 - dim);

    /* the bakkie: at the gate for the day's work, gone by evening, back at 21:52 with its headlights on */
    const leave = still ? 0 : easeInOut(lin(at(0, 0.75), at(5, 0.1), p)), back = still ? 1 : easeOut(lin(at(5, 0.31), at(5, 0.405), p));
    W.van.position.x = p < at(5, 0.25) ? lerp(lerp(-7.6, 2.8, arrival(now)), 11.5, leave) : lerp(-13, 2.8, back);
    W.van.visible = leave < 1 || back > 0;
    M.van.headlamp.color.copy(LAMP_OFF).lerp(LAMP_ON, night);
    M.van.headPool.opacity = 0.85 * night;
    lampPool.material.opacity = 0.42 * night;

    /* the page opens on the team at work: the trench open for the new main, the drain being jetted. They pack up before night falls,
       the garden is whole for the call-out, and the same jobs are under way again the next day */
    const settle = still ? 0 : smooth(at(6, 0), at(6, 0.4), p);
    const opening = 1 - smooth(at(0, 0.5), at(5, 0.03), p);
    const dug = still ? 1 : Math.max(opening, smooth(at(4, 0), at(4, 0.22), p) * (1 - smooth(at(6, 0), at(6, 0.3), p)));
    const fill = 1 - dug;
    W.backfill.visible = fill > 0.001;
    W.backfill.scale.y = Math.max(0.001, fill);
    W.spoil.children.forEach((m) => { if (!m.isMesh) { m.visible = fill < 0.3; return; } m.userData.s ??= m.scale.clone(); m.scale.copy(m.userData.s).multiplyScalar(1 - fill * 0.999); });
    W.spoil.visible = fill < 0.99;
    W.coil.visible = !still && dug > 0.6;
    crewIn(W.crewTrench, still ? 1 : smooth(0.72, 0.8, dug));
    crewIn(W.crewDrain, still ? 0 : smooth(0.6, 0.68, dug));
    W.crewSettle.visible = !still && p > at(6, 0.25);
    W.crewVan.visible = still || (p > at(5, 0.44) && !W.crewDrain.visible);

    /* 01 trench: the new main draws from the street, through the meter, along the trench to the house */
    const draw = still ? 1 : p < at(4, 0) ? 1 : lin(at(4, 0.2), at(4, 0.5), p);
    W.main.geometry.setDrawRange(0, Math.floor(W.main.geometry.index.count * draw / 6) * 6);
    W.mainStripe.geometry.setDrawRange(0, Math.floor(W.mainStripe.geometry.index.count * draw / 6) * 6);
    W.isoValve.visible = draw > 0.45;

    /* the roof floats up in two layers and the walls cut down: just clear of the walls for the geyser, high above the house by day */
    const explode = still ? 1 : smooth(at(5, 0), at(5, 0.13), p);
    const toGeyser = still ? 0 : 1 - smooth(at(4, 0), at(4, 0.3), p);
    const lift = explode * lerp(LIFT, LIFT_GEYSER, toGeyser) * (1 - settle);
    W.roof.position.y = lift;
    W.cover.position.y = explode * lerp(LIFT * 0.85, 5.0, toGeyser) * (1 - settle);
    W.risers.scale.y = Math.max(0.001, lift);
    W.netRisers.scale.y = Math.max(0.001, lift);
    W.risers.visible = lift > 0.01;
    const cut = still ? 1 : smooth(at(5, 0.01), at(5, 0.14), p) * (1 - smooth(at(6, 0.05), at(6, 0.4), p));
    wallClip.constant = lerp(L.wallTop + 0.3, 1.32, cut);
    /* 04 the system lights up: hot, cold and waste, with dashes flowing; the checks tick with a marker each */
    const u4 = still ? 1 : (ci === 4 ? u : ci === 6 ? 1 : 0);
    const grow = still ? 1 : lin(0.2, 0.5, u4);
    const glowAmt = still ? 0.9 : smooth(at(4, 0.15), at(4, 0.25), p) * (1 - smooth(at(4, 1), at(6, 0.08), p));
    for (const [k, m] of Object.entries(W.net)) {
      const n = m.geometry.index.count;
      m.geometry.setDrawRange(0, Math.floor(n * grow / 6) * 6);
      m.visible = grow > 0 && glowAmt > 0.02;
      m.material.opacity = glowAmt * (k === 'waste' ? 0.8 : 1);
    }
    tex.dash.offset.x = -p * 40; // the dashes flow as you scroll, and rest when you stop
    const atticGlow = grow > 0.55 && glowAmt > 0.02;
    W.netAttic.forEach((m) => { m.visible = atticGlow; });
    W.netRisers.visible = atticGlow && lift > 0.02;
    /* 05 the geyser: burst at 21:14, the crew climbs in at 21:52, isolator off, valve closed, new geyser on its tray */
    const u5 = still ? 1 : (ci === 5 ? u : p > SEG[5][0] ? 1 : 0);
    const spray = still ? 0 : smooth(0.18, 0.22, u5) * (1 - smooth(0.53, 0.565, u5));
    const isoOff = smooth(0.64, 0.67, u5), closed = smooth(0.53, 0.565, u5);
    W.isoLever.rotation.x = isoOff * 1.1;
    W.dbLever.rotation.x = -isoOff * 1.2;
    W.valveLever.rotation.y = -closed * Math.PI / 2;
    const fixGlow = still ? 0.4 : 1.4 * smooth(0.8, 0.84, u5) * (1 - smooth(0.94, 1, u5));
    M.lever.emissiveIntensity = still ? 0.6 : Math.max(isoOff * (1 - smooth(0.9, 1, u5)) * 1.2, fixGlow * 0.5);
    const level = still ? 0 : smooth(0.2, 0.5, u5) * (1 - smooth(0.66, 0.82, u5));
    W.trayWater.visible = level > 0.01;
    W.trayWater.position.y = L.wallTop + 0.13 + level * 0.06;
    W.trayWater.scale.set(0.3 + 0.7 * Math.min(1, level * 1.6), 0.3 + 0.7 * Math.min(1, level * 1.6), 1);
    const stain = still ? 0 : smooth(0.2, 0.42, u5) * (1 - smooth(0.8, 0.9, u5) * 0.75) * (ci === 5 ? 1 : 0);
    W.stain.visible = stain > 0.01;
    W.stain.scale.set(0.6 + 2.0 * stain, 0.6 + 2.4 * stain, 1);
    M.stain.opacity = 0.5 * Math.min(1, stain * 2.5);
    // the section cut through the roof space, so the lit rooms show below the geyser
    const cutA = still ? 0 : smooth(at(5, 0), at(5, 0.1), p) * (1 - smooth(at(4, 0), at(4, 0.15), p));
    atticClip.constant = cutA > 0.001 ? lerp(L.house.z1 + 0.4, L.atticCut, cutA) : 50;
    const puddle = still ? 0 : smooth(0.3, 0.62, u5) * (1 - smooth(at(4, 0), at(4, 0.1), p));
    W.puddle.visible = puddle > 0.01;
    W.puddle.scale.setScalar(Math.max(0.001, puddle));
    // old tank out through the hatch (slide over, stand it up, lower it down), then the new one back the same way
    const outOld = still ? 1 : lin(0.7, 0.77, u5);
    const inNew = still ? 1 : lin(0.77, 0.83, u5);
    hatchMove(W.oldTank, outOld);
    hatchMove(W.newTank, 1 - inNew);
    W.fittings.visible = !(outOld > 0 && outOld < 1) && !(inNew > 0 && inNew < 1); // the connections come off while a tank is moving
    W.newTank.visible = inNew > 0.001 && W.newTank.visible;
    const climb = still ? 0 : easeInOut(lin(0.46, 0.53, u5));
    const kneeling = !still && ci === 5 && u5 >= 0.54;
    W.climber.visible = ci === 5 && climb > 0.001 && !kneeling;
    W.climber.position.y = lerp(W.climberY[0], W.climberY[1], climb);
    W.kneeler.visible = kneeling;
    // for the finished install he moves from the valves round to the far side of the tank, out of the way of what is being shown
    const aside = easeInOut(lin(0.8, 0.86, u5));
    W.kneeler.position.set(lerp(W.kneelAt.x, W.kneelAside.x, aside) - 0.7 * Math.sin(Math.PI * aside), W.kneelAt.y, lerp(W.kneelAt.z, W.kneelAside.z, aside));
    W.kneeler.rotation.y = lerp(Math.PI, 0, aside);
    const warm = ci === 5 ? smooth(0.78, 0.86, u5) : ci === 4 ? 1 - smooth(0, 0.15, u) : 0; // the work light after the swap
    if (warm > 0) hemi.color.lerp(HEMI_WARM, 0.5 * warm);
    mist.material.opacity = 0.14 * spray * (0.85 + 0.15 * Math.sin(now * 0.004));
    mist.scale.setScalar(0.8 + 0.4 * spray);
    splashes.forEach((m, k) => {
      const ph = (now * 0.0011 + k / 3) % 1;
      m.visible = spray > 0.02;
      m.scale.setScalar(0.04 + 0.22 * ph);
      m.material.opacity = 0.85 * (1 - ph) * spray;
    });
    if (dt > 0 && !still) {
      const lifted = V3(0, W.roof.position.y, 0);
      if (spray > 0.02) {
        const bp = W.burstPoint.clone().add(lifted);
        const floor = W.trayY + lifted.y;
        // three coherent jets arcing out of the split seam, with a little flutter, plus a sheet falling into the tray
        acc.burst += dt * 1100 * spray * rateK;
        while (acc.burst > 1) {
          acc.burst--;
          const k = Math.floor(Math.random() * 4);
          if (k < 3) {
            const flutter = 1 + 0.08 * Math.sin(now * 0.02 + k * 2);
            const core = Math.random() < 0.45; // a tight bright core inside a wider deep-blue sheath
            emit(bp, JETS[k].clone().multiplyScalar(spray * flutter), { life: 0.9, g: 6.5, floor, size: (core ? 0.016 : 0.022 + Math.random() * 0.012) * dropK, spread: core ? 0.08 : 0.26, tone: core ? WATER.bright : Math.random() < 0.5 ? WATER.deep : WATER.mid });
          } else {
            const o = V3(-0.05 + Math.random() * 0.12, -0.02, -0.18 + Math.random() * 0.3);
            emit(bp.clone().add(o), V3(0.1, -0.4, 0.05), { life: 0.5, g: 9, floor: W.trayY + lifted.y, size: 0.022 * dropK, spread: 0.06 });
          }
        }
      }
      if (stain > 0.25 && u5 < 0.7) { // drips through the ceiling into the room below
        acc.drip += dt * 14 * stain * Math.max(0.5, rateK);
        while (acc.drip > 1) { acc.drip--; emit(W.dripFrom.clone().add(lifted).add(V3((Math.random() - 0.5) * 0.3, 0, (Math.random() - 0.5) * 0.3)), V3(0, -0.5, 0), { life: 2.5, g: 9, floor: FL + 0.02, size: 0.014 * dropK }); }
      }
      if (u5 > 0.565 || ci !== 5) dryUp(); // the valve is closed: whatever is still in the air is gone at once, however fast the visitor scrolls
      if (level > 0.05 && u5 > 0.565 && u5 < 0.8) { // the tray drains outside through its own pipe
        acc.tray += dt * 60 * level * rateK;
        while (acc.tray > 1) { acc.tray--; emit(W.trayOut.clone().add(V3(0.05, 0, 0)).add(lifted), V3(0.2, -0.2, 0), { life: 1.2, g: 7, floor: 0.06, size: 0.012 * dropK, spread: 0.05 }); }
      }
    }


    /* camera */
    const s = shotFor(p);
    const k = first || still ? 1 : 1 - Math.exp(-dt * 4.5);
    cam.t.lerp(s.t, k); cam.az = lerp(cam.az, s.az, k); cam.el = lerp(cam.el, s.el, k); cam.r = lerp(cam.r, s.r, k); cam.wf = lerp(cam.wf, s.wf, k);
    first = false;
    const camMoving = cam.t.distanceToSquared(s.t) > 1e-6 || Math.abs(cam.az - s.az) > 0.01 || Math.abs(cam.el - s.el) > 0.01 || Math.abs(cam.r - s.r) > 0.0005 || Math.abs(cam.wf - s.wf) > 0.0005;
    if (!camMoving) { cam.t.copy(s.t); cam.az = s.az; cam.el = s.el; cam.r = s.r; cam.wf = s.wf; } // settle exactly, then stop drawing
    px += (pointerX - px) * Math.min(1, dt * 2.5);
    py += (pointerY - py) * Math.min(1, dt * 2.5);
    const az = THREE.MathUtils.degToRad(cam.az + px * 2.5), el = THREE.MathUtils.degToRad(cam.el - py * 1.5);
    const dist = fitDistance(cam.r, cam.wf);
    camera.position.set(cam.t.x + Math.sin(az) * Math.cos(el) * dist, cam.t.y + Math.sin(el) * dist, cam.t.z + Math.cos(az) * Math.cos(el) * dist);
    camera.near = Math.max(0.5, dist - 40); camera.far = dist + 60;
    camera.updateProjectionMatrix();
    camera.lookAt(cam.t);
    camera.updateMatrixWorld();

    if (motion) stepDrops(dt); else drops.visible = false;
    placeCallouts(ci, u, u5);

    // what still moves on its own: the frame loop keeps drawing only while something does
    const ptrMoving = Math.abs(pointerX - px) > 0.002 || Math.abs(pointerY - py) > 0.002;
    liveAttic.matrix.copy(W.attic.matrixWorld); liveAttic.matrixWorldNeedsUpdate = true;
    quiet = motion && !camMoving && !ptrMoving && now - t0 >= 2950;
    busy = motion && (now - t0 < 2950 || camMoving || ptrMoving || alive || spray > 0.02);
    // the shadow map is redrawn only when something that casts a shadow has moved
    const sig = [W.van.position.x, W.roof.position.y, W.cover.position.y, wallClip.constant, atticClip.constant,
      W.oldTank.position.x, W.oldTank.position.y, W.oldTank.rotation.x, W.newTank.position.x, W.newTank.position.y, W.newTank.rotation.x,
      W.climber.position.y, +W.climber.visible, +W.kneeler.visible, W.kneeler.position.x, +W.crewSettle.visible, +W.crewDrain.visible, +W.fittings.visible,
      W.backfill.scale.y, +W.crewTrench.visible, +W.crewVan.visible, +W.isoValve.visible, W.isoLever.rotation.x, W.valveLever.rotation.y]
      .map((v) => Math.round(v * 500)).join();
    // while the camera is moving it is redrawn every few frames only (every 3rd, every 8th on the lowest tier); it catches up when the move settles
    frameNo++;
    if (sig !== shadowSig && (!camMoving || ci !== shadowCh || frameNo - shadowFrame >= (level >= 3 ? 8 : 3))) { shadowSig = sig; shadowCh = ci; shadowFrame = frameNo; renderer.shadowMap.needsUpdate = true; }
  };

  /* ---------- project anchors to the screen and place the labels ---------- */
  const proj = V3(0, 0, 0);
  const toScreen = (v, lifted) => {
    proj.copy(v);
    if (lifted) proj.y += W.roof.position.y;
    proj.project(camera);
    return { x: (proj.x + 1) / 2 * vw, y: (1 - proj.y) / 2 * vh, ok: proj.z < 1 && proj.z > -1 };
  };
  const inRoof = new Set(['geyser', 'geyserTop', 'vacuum', 'tp', 'tray', 'pcv', 'iso']);
  const setT = (el, v) => { if (el._t !== v) { el._t = v; el.style.transform = v; } }; // writes only what changed
  const place = (el, s) => setT(el, `translate3d(${s.x.toFixed(1)}px,${s.y.toFixed(1)}px,0)`);
  const placeCallouts = (ci, u, u5) => {
    const still = !motion;
    for (const c of cos) {
      const key = still && c.at === 'meter' ? 'coc' : c.at; // the still frame pins the COC card inside the house, clear of the trench
      const s = toScreen(W.anchors[key], inRoof.has(key));
      const on = still; // in motion the parts are named by the tags below
      if (on !== c.on) { c.on = on; c.el.classList.toggle('on', on); }
      if (!on && !still) continue;
      place(c.dot, s);
      if (docked || still) continue;
      // label above the dot, on its preferred side, kept inside the free area
      const gap = 36, m = 16;
      let x = c.side === 'l' ? s.x - gap - c.w : s.x + gap;
      if (x + c.w > bounds.right - m) x = s.x - gap - c.w;
      if (x < m) x = s.x + gap;
      x = Math.min(Math.max(m, x), bounds.right - m - c.w);
      let y = s.y - gap - c.h;
      if (y < bounds.top + m) y = s.y + gap;
      y = Math.min(Math.max(bounds.top + m, y), bounds.bottom - m - c.h);
      setT(c.card, `translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,0)`);
      const nx = Math.min(Math.max(s.x, x), x + c.w), ny = Math.min(Math.max(s.y, y), y + c.h);
      const dx = nx - s.x, dy = ny - s.y, len = Math.hypot(dx, dy);
      // the leader line is 1px wide in CSS and stretched with scaleX, so moving it never triggers layout
      setT(c.line, `translate3d(${s.x.toFixed(1)}px,${s.y.toFixed(1)}px,0) rotate(${Math.atan2(dy, dx).toFixed(4)}rad) scaleX(${Math.max(0, len - 8).toFixed(1)})`);
    }
    // the fix beats: one small chip at a time, pinned to what is being done
    const bi = still ? -1 : (ci === 5 ? BEATS.findIndex(([a, b]) => u5 >= a && u5 < b) : -1);
    if (beatEl) {
      if (bi !== beatIdx) {
        beatIdx = bi;
        beatEl.classList.toggle('on', bi >= 0);
        if (bi >= 0) { beatT.textContent = BEATS[bi][2]; beatEl.dataset.step = `${bi + 1}/${BEATS.length}`; beatW = beatT.offsetWidth; }
      }
      if (bi >= 0) {
        const bs = toScreen(W.anchors[BEATS[bi][3]], BEATS[bi][3] !== 'db');
        bs.x = Math.min(bs.x, vw - 16); // a thing just past the edge of a phone still gets its dot
        place(beatEl, bs);
        // keep the chip on screen: near the right edge it slides left, and lifts so it doesn't sit on its own dot
        const over = Math.min(0, vw - 10 - (bs.x + 18 + beatW));
        setT(beatT, over ? `translate(${over.toFixed(1)}px,-30px)` : 'none');
      }
    }
    const partsOn = ci === 5 && u5 > 0.88, dayOn = !still && ci === 4 && u > 0.34;
    panel.classList.toggle('tags-on', partsOn && !still);
    panel.classList.toggle('day-on', dayOn);
    const placed = [];
    for (const t of tags) {
      const tagsOn = t.day ? dayOn : still || partsOn;
      if (t.on !== tagsOn) { t.on = tagsOn; t.el.classList.toggle('on', tagsOn); }
      if (!tagsOn) continue;
      const s = toScreen(W.anchors[t.at], inRoof.has(t.at));
      place(t.el, s);
      // preferred side, unless the label would run off the screen
      if (!t.lw) t.lw = t.label.offsetWidth;
      const lw = t.lw + 16, pref = t.el.classList.contains('tag-l');
      const roomL = s.x - 8, roomR = vw - 8 - s.x;
      const left = pref ? (roomL >= lw || roomL > roomR) : (roomR < lw && (roomL >= lw || roomL > roomR));
      t.el.classList.toggle('tag-flip', left !== pref);
      placed.push({ t, x: s.x, y: s.y, left });
    }
    if (vw < 480 && placed.length) { // numbered dots only: nudge them apart so each number stays readable
      // the fittings are small: their numbers stand off to the side on a short line instead of covering them
      const off = { vacuum: [38, -30], tp: [-52, -20], pcv: [-52, 26], tray: [30, 48] };
      const pts = placed.map((q) => { const o = off[q.t.at] || [0, 0]; return { q, ax: q.x, ay: q.y, x: q.x + o[0], y: q.y + o[1] }; }).sort((a, b) => a.y - b.y);
      for (let it = 0; it < 4; it++) for (let i = 1; i < pts.length; i++) for (let j = 0; j < i; j++) {
        const a = pts[j], b = pts[i], dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy);
        if (d < 26) { const k = (26 - d) / 2, nx = d > 0.1 ? dx / d : (i % 2 ? 1 : -1), ny = d > 0.1 ? dy / d : 0; a.x -= nx * k; a.y -= ny * k; b.x += nx * k; b.y += ny * k; }
      }
      for (const p of pts) {
        place(p.q.t.el, { x: p.x, y: p.y, vis: true });
        const dx = p.ax - p.x, dy = p.ay - p.y, st = p.q.t.el.style;
        st.setProperty('--ln', `${Math.round(Math.hypot(dx, dy))}px`); st.setProperty('--an', `${Math.atan2(dy, dx).toFixed(2)}rad`);
      }
    }
    for (const left of [true, false]) {
      const grp = placed.filter((q) => q.left === left).sort((a, b) => a.y - b.y);
      let lastY = -1e9;
      for (const q of grp) { const y = Math.max(q.y, lastY + 32); q.off = y - q.y; lastY = y; }
      for (const q of grp) { const top = `${(-13 + q.off).toFixed(1)}px`; if (q.t.top !== top) { q.t.top = top; q.t.label.style.top = top; } }
    }
  };

  /* The model fades into the paper towards the copy. The fade is drawn in the canvas itself (one pass that scales
     colour and alpha over the fading band only), not as a CSS mask, which would cost the compositor an extra
     full-size layer on every frame. */
  const fadeMat = new THREE.ShaderMaterial({
    uniforms: { a: { value: 0.64 }, b: { value: 0.97 }, axis: { value: 0 } },
    vertexShader: 'uniform float a, axis; varying float vT; void main() { vec2 p = position.xy; float s = axis > 0.5 ? (p.x + 1.0) * 0.5 : (1.0 - p.y) * 0.5; float t = mix(a, 1.0, s); vT = t; gl_Position = vec4(axis > 0.5 ? vec2(t * 2.0 - 1.0, p.y) : vec2(p.x, 1.0 - t * 2.0), 0.0, 1.0); }',
    fragmentShader: 'uniform float a, b; varying float vT; void main() { gl_FragColor = vec4(0.0, 0.0, 0.0, 1.0 - clamp((vT - a) / (b - a), 0.0, 1.0)); }',
    blending: THREE.CustomBlending, blendEquation: THREE.AddEquation,
    blendSrc: THREE.ZeroFactor, blendDst: THREE.SrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.SrcAlphaFactor,
    depthTest: false, depthWrite: false, transparent: true, toneMapped: false,
  });
  const fade = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), fadeMat);
  fade.frustumCulled = false;
  const fadeScene = new THREE.Scene();
  fadeScene.add(fade);
  // the same bands the stylesheet used: lower third on desktop and phones, on landscape phones the model is gone by the edge of the
  // copy column, so nothing (the garden tree, mostly) ghosts behind the clock
  function setFade() {
    const u = fadeMat.uniforms;
    if (matchMedia('(max-height: 520px) and (orientation: landscape)').matches) { u.axis.value = 1; const edge = inset.right ? 1 - inset.right / vw : 0.56; fadeA = edge - 0.2; fadeB = edge - 0.04; }
    else if (matchMedia('(max-width: 767px)').matches) { u.axis.value = 0; fadeA = 0.58; fadeB = 0.9; }
    else { u.axis.value = 0; fadeA = 0.64; fadeB = 0.97; }
    u.a.value = fadeA; u.b.value = fadeB;
  }
  const draw = () => {
    renderer.clear();
    renderer.render(scene, camera);
    renderer.render(live, camera);
    if (motion) renderer.render(fadeScene, camera);
  };
  /* The hold: with the camera at rest and water in the air, the house is drawn once into a texture (colour and depth,
     with real anti-aliasing) and every frame after that is that picture plus the drops. The burst is then both sharper
     and far cheaper than redrawing the house 60 times a second. */
  let plate = null, plateFresh = false;
  const plateMat = new THREE.ShaderMaterial({
    uniforms: { c: { value: null }, d: { value: null } },
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: 'uniform sampler2D c; uniform highp sampler2D d; varying vec2 vUv; void main() { gl_FragColor = texture2D(c, vUv); gl_FragDepth = texture2D(d, vUv).r; }',
    blending: THREE.NoBlending, depthFunc: THREE.AlwaysDepth, toneMapped: false,
  });
  const plateQuad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), plateMat);
  plateQuad.frustumCulled = false;
  const plateScene = new THREE.Scene();
  plateScene.add(plateQuad);
  const holdDpr = Math.min(2, dev < 1.5 ? dev * 1.25 : dev);
  const hold = () => {
    if (!plateFresh) {
      setRes(holdDpr);
      const w = canvas.width, h = canvas.height;
      if (!plate || plate.width !== w || plate.height !== h) {
        plate?.dispose();
        plate = new THREE.WebGLRenderTarget(w, h, { samples: 4, depthTexture: new THREE.DepthTexture(w, h), colorSpace: THREE.SRGBColorSpace, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
        // finished screen colours are stored as they are, so the plate matches a directly drawn frame exactly
        plate.isXRRenderTarget = true;
        plate.texture.internalFormat = 'RGBA8';
        plateMat.uniforms.c.value = plate.texture; plateMat.uniforms.d.value = plate.depthTexture;
      }
      renderer.setRenderTarget(plate);
      renderer.clear();
      renderer.render(scene, camera);
      renderer.setRenderTarget(null);
      plateFresh = true;
    }
    renderer.clear();
    renderer.render(plateScene, camera);
    renderer.render(live, camera);
    renderer.render(fadeScene, camera);
  };
  const setRes = (v) => { v = Math.round(v * 100) / 100; if (v === curDpr) return; curDpr = v; renderer.setPixelRatio(v); };
  // once nothing has moved for a moment, the resting frame is drawn again at full sharpness
  let settleTimer = 0;
  const settle = () => { settleTimer = 0; if (raf || !running || !isReady || curDpr === sharpDpr) return; setRes(sharpDpr); draw(); };
  const render = (force) => { setRes(sharpDpr); apply(progress(), force ? 0 : 1 / 60, performance.now()); draw(); };

  /* ---------- quality: a slow frame average steps down once or twice, and never back up ---------- */
  let level = 0, perfSum = 0, perfN = 0;
  const stepDown = () => {
    level++;
    if (level === 1) { moveK *= 0.85; rateK *= 0.5; dropK *= 1.2; } // softer moving frames; fewer, slightly bigger drops
    else if (level === 2) moveK *= 0.85; // the resting frame stays sharp either way
    // level 3: the shadow map follows a moving camera less often (every 8th frame instead of every 3rd)
    // (switching shadows off would rebuild every shader, a long stall on exactly the machines that are struggling)
  };
  const track = (ms) => {
    if (level >= 3) return;
    perfSum += ms; perfN++;
    if (perfN < 30) return;
    if (perfSum / perfN > 22) stepDown();
    perfSum = 0; perfN = 0;
  };

  /* ---------- loop: renders on demand, only while the intro is on screen ----------
     A frame is drawn when the scroll moved, or while the camera is still easing, the bakkie is arriving,
     water is in the air or the pointer parallax is settling. A resting intro does no GPU work. */
  let calm = 0; // frames in a row with nothing but water moving
  let running = false, last = 0, visible = true, raf = 0, lastP = -1, drewLast = false, lastDraw = 0;
  const frame = (t) => {
    raf = 0;
    if (!running) return;
    const dt = Math.min(0.05, (t - last) / 1000 || 0.016);
    last = t;
    const p = progress();
    if (p !== lastP || busy || needDraw) {
      const same = p === lastP && !needDraw;
      lastP = p; needDraw = false;
      apply(p, dt, t);
      calm = same && quiet ? calm + 1 : 0;
      const holding = calm > 6;
      if (holding) hold();
      else { plateFresh = false; if (motion) setRes(moveDpr()); draw(); }
      clearTimeout(settleTimer); settleTimer = setTimeout(settle, 180);
      if (drewLast && !holding && t - t0 > 1500) track(t - lastDraw); // consecutive drawn frames only, after the shaders have warmed up
      drewLast = true; lastDraw = t;
    } else drewLast = false;
    if (busy) raf = requestAnimationFrame(frame);
  };
  function wake() {
    if (!running || raf) return;
    last = performance.now(); drewLast = false;
    raf = requestAnimationFrame(frame);
  }
  const setRunning = (on) => {
    if (on === running) return;
    running = on;
    if (on) { busy = true; wake(); }
    else if (raf) { cancelAnimationFrame(raf); raf = 0; }
  };
  window.addEventListener('scroll', wake, { passive: true });
  window.addEventListener('load', () => { measureIntro(); wake(); });

  new ResizeObserver(resize).observe(canvas);
  intro.classList.add('has-3d');
  resize();

  // Build every shader up front, while the still is showing, so no chapter stalls mid-scroll compiling its materials.
  // Every part is shown, uncropped and unculled for this: apply() sets the real state on the first frame.
  const everything = (on) => {
    if (on) {
      everything.saved = [];
      scene.traverse((o) => {
        everything.saved.push([o, o.visible, o.frustumCulled, o.geometry && o.geometry.drawRange.count]);
        o.visible = true; o.frustumCulled = false;
        if (o.geometry) o.geometry.setDrawRange(0, Infinity);
      });
    } else {
      for (const [o, v, fc, dc] of everything.saved) { o.visible = v; o.frustumCulled = fc; if (o.geometry) o.geometry.setDrawRange(0, dc); }
      everything.saved = null;
    }
  };
  everything(true);
  const ready = renderer.compileAsync(scene, camera).catch(() => {});
  everything(false);
  ready.then(() => {
    // Then draw everything once into a single pixel, shadow pass included: the graphics driver finishes each
    // shader only when it is first drawn with, so this moves that work from mid-scroll to behind the still.
    everything(true);
    const vp = renderer.getViewport(new THREE.Vector4());
    renderer.setViewport(0, 0, 1, 1);
    renderer.shadowMap.needsUpdate = true;
    draw();
    renderer.setViewport(vp);
    everything(false);
    shadowSig = '';
    isReady = true;
    render(true);
    requestAnimationFrame(() => intro.classList.add('is-live'));
    document.fonts?.ready.then(() => { measureCards(); resize(); });
    if (motion) {
      new IntersectionObserver(([e]) => { visible = e.isIntersecting; setRunning(visible && !document.hidden); }).observe(panel);
      document.addEventListener('visibilitychange', () => setRunning(visible && !document.hidden));
    } else {
      requestAnimationFrame(() => render(true));
    }
  });
}

if (canvas && intro) {
  try { start(); } catch (err) { intro.classList.remove('is-tall'); console.warn('3D scene unavailable, showing the still', err); }
}
