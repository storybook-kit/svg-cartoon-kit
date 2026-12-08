// SPDX-License-Identifier: AGPL-3.0-only
// The farmyard after rain: Juniper standing proud in the shallows of the big round puddle, the grey-silver sky and
// her own reflection in it, a hint of the red barn on the left. The top 30% of the picture is calm sky for words.
//
// The reflection is real geometry: everything that stands on the yard is built once, cloned upside down under the
// ground, and seen through the puddle-shaped hole in it, under a thin veil of water. The sky is one sphere, the same
// above and below, so it mirrors itself. Each world has its own lights (the mirrored one is lit from below), linked
// by render layers. Units: Juniper is 100 tall and stands at the origin; the camera looks along -z.
import * as THREE from 'three';
import { accumulate, finish, makeRig, sweep, lin } from '/comparison/threejs/kit.js';
import { rng } from '/tools/webgl_helpers.js';
import { makeJuniper } from './juniper.js';
import { TOON, applyToon } from './look.js';
import { rad, smoothCurve } from './sdf.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const LAYER = { MIRROR: 1, MIRROR_HERO: 2, YARD: 3, HERO: 4 };
const PAL = {
  mud: '#bb9570', mudDark: '#ab8562', mudLight: '#c8a47f', wet: '#9a7557', bank: '#8a664b', sheen: '#cfd8df', cobble: '#aeaaa3',
  barn: '#b8412f', barnGroove: '#8f2f24', trim: '#f4efe4', roof: '#6f7786', pane: '#4b4f63',
  wood: '#a17650', hay: '#e2bc5e', hayDark: '#b88f3c', leaf: '#77ad4e', leafDark: '#5b9646', pink: '#ee86a8', pinkPale: '#fbe3ea', pollen: '#f3cf55',
  hillNear: '#a9bf93', hillFar: '#c3d2bb', apple: '#d8473a',
};

const CAM = { x: -108, y: 126, z: 777, fov: 30, pitch: 4.3 };
const POOL = { cx: -172, cz: -70, a: 292, b: 462 };           // long along the view, so it reads round from the low camera
const LIGHT = V(-0.7, 0.58, 0.42).normalize();     // from the left: shadows fall across the picture, her face is lit

// A closed wobbly outline as [x, z] points: a superellipse with a few low harmonics.
function blob(cx, cz, a, b, seed, { n = 2.25, wobble = 0.03, count = 144 } = {}) {
  const r = rng(seed), ph = [r() * 6.28, r() * 6.28, r() * 6.28], pts = [];
  for (let i = 0; i < count; i++) {
    const t = (i / count) * Math.PI * 2, c = Math.abs(Math.cos(t)), s = Math.abs(Math.sin(t));
    const base = 1 / ((c / a) ** n + (s / b) ** n) ** (1 / n);
    const k = 1 + wobble * (Math.sin(3 * t + ph[0]) + 0.7 * Math.sin(5 * t + ph[1]) + 0.35 * Math.sin(8 * t + ph[2]));
    pts.push([cx + Math.cos(t) * base * k, cz + Math.sin(t) * base * k]);
  }
  return pts;
}
const grown = (pts, cx, cz, k) => pts.map(([x, z]) => [cx + (x - cx) * k, cz + (z - cz) * k]);
// an outward outline pushed out by d all round (see outward())
const inflate = (pts, d) => pts.map((p, i) => { const a = pts[(i + pts.length - 1) % pts.length], b = pts[(i + 1) % pts.length]; let nx = b[1] - a[1], nz = -(b[0] - a[0]); const l = Math.hypot(nx, nz) || 1; return [p[0] + nx / l * d, p[1] + nz / l * d]; });
const asPath = (pts, Kind = THREE.Path) => new Kind(pts.map(([x, z]) => new THREE.Vector2(x, -z)));
function flatShape(outer, holes = [], y = 0) {
  const sh = asPath(outer, THREE.Shape);
  for (const h of holes) sh.holes.push(asPath(h));
  const g = new THREE.ShapeGeometry(sh, 1);
  g.rotateX(-Math.PI / 2); g.translate(0, y, 0);
  return g;
}

// A low rounded bank following an outline: `profile` is [[out, height], ...] across it, from the water outward.
function bankGeometry(pts, profile) {
  const n = pts.length, m = profile.length, pos = [], idx = [];
  for (let i = 0; i < n; i++) {
    const p = pts[i], a = pts[(i + n - 1) % n], b = pts[(i + 1) % n];
    let nx = b[1] - a[1], nz = -(b[0] - a[0]); const l = Math.hypot(nx, nz) || 1; nx /= l; nz /= l;
    for (const [out, h] of profile) pos.push(p[0] + nx * out, h, p[1] + nz * out);
  }
  for (let i = 0; i < n; i++) for (let j = 0; j < m - 1; j++) {
    const a = i * m + j, b = ((i + 1) % n) * m + j;
    idx.push(a, b, a + 1, b, b + 1, a + 1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  return g;
}
// which way an outline's normal points depends on its winding; make it outward
function outward(pts, cx, cz) {
  const p = pts[0], a = pts[pts.length - 1], b = pts[1], nx = b[1] - a[1], nz = -(b[0] - a[0]);
  return nx * (p[0] - cx) + nz * (p[1] - cz) >= 0 ? pts : pts.slice().reverse();
}

// A stroke lying on the water whose width on the picture stays even: wide across the view, wider still along it.
// path: t -> [x, z] for t in 0..1; half: half width across the view at the middle of the stroke.
function waterStroke(path, half, { steps = 48, y = 0.25, taper = 1 } = {}) {
  const pos = [], idx = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps, [x, z] = path(t), [x2, z2] = path(Math.min(1, t + 0.01)), [x1, z1] = path(Math.max(0, t - 0.01));
    let tx = x2 - x1, tz = z2 - z1; const l = Math.hypot(tx, tz) || 1; tx /= l; tz /= l;
    const dist = Math.hypot(x - CAM.x, z - CAM.z), slope = Math.max(0.08, CAM.y / dist);
    const w = half * (1 - taper + taper * Math.sin(Math.PI * t) ** 0.7);
    const ox = -tz * w, oz = tx * w / slope;       // across the stroke, stretched along the view
    pos.push(x + ox, y, z + oz, x - ox, y, z - oz);
    if (i) { const a = (i - 1) * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx);
  return g;
}

// ------------------------------------------------------------------------------------------------ sky
function skyDome(params) {
  const r = rng(71), puffs = [], mirrored = [];
  // a cloud is a row of overlapping puffs on a level base: [az, el, radius, base]
  const cluster = (list, az, base, wide, size, count) => {
    for (let i = 0; i < count; i++) {
      const u = count > 1 ? i / (count - 1) : 0.5, edge = 1 - Math.abs(u * 2 - 1) ** 1.8;
      const rr = size * (0.5 + 0.62 * edge) * (0.82 + 0.36 * r());
      list.push(new THREE.Vector4(az + (u - 0.5) * wide + (r() - 0.5) * size * 0.5, base + rr * 0.5, rr, base));
      if (r() > 0.45) list.push(new THREE.Vector4(az + (u - 0.5) * wide * 0.8 + (r() - 0.5) * size, base + rr * (0.9 + 0.5 * r()), rr * 0.62, base));
    }
  };
  // a low bank far along the horizon, under the band kept clear for words
  for (const [az, base, wide, size, n] of [[-0.2, 0.014, 0.5, 0.011, 9], [0.5, 0.017, 0.36, 0.012, 7]]) cluster(puffs, az, base, wide, size, n);
  // the clouds the puddle shows: they stand above the picture's top edge, so only the water sees them
  for (const [az, base, wide, size, n] of [[-0.44, 0.205, 0.36, 0.05, 6], [-0.07, 0.25, 0.2, 0.034, 4]]) cluster(mirrored, az, base, wide, size, n);
  const pad = (list, n) => { const out = list.slice(0, n); while (out.length < n) out.push(new THREE.Vector4(0, -9, 0, 9)); return out; };
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, toneMapped: false,
    uniforms: {
      zenith: { value: lin('#8d9db3') }, middle: { value: lin('#bcc7d3') }, horizon: { value: lin('#e9e8e2') },
      cloudLit: { value: lin('#f7f6f2') }, cloudShade: { value: lin('#cfd6df') },
      puffs: { value: pad(puffs, 32) }, mirrored: { value: pad(mirrored, 16) }, wide: { value: 1.7 },
    },
    vertexShader: 'varying vec3 vDir; void main(){ vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: /* glsl */`
      uniform vec3 zenith, middle, horizon, cloudLit, cloudShade; uniform vec4 puffs[32]; uniform vec4 mirrored[16]; uniform float wide; varying vec3 vDir;
      // x: inside a cloud, y: inside its lit top
      vec2 cloud(vec4 p, float az, float el) {
        vec2 q = vec2((az - p.x) / wide, el - p.y);
        float body = step(length(q), p.z) * step(p.w, el);
        float top = step(length(q - vec2(-0.22, 0.3) * p.z), p.z * 0.86);
        return vec2(body, body * top);
      }
      void main() {
        vec3 d = normalize(vDir);
        float el = asin(clamp(abs(d.y), 0.0, 1.0)), az = atan(d.x, -d.z);
        vec3 c = mix(horizon, middle, smoothstep(0.0, 0.11, el));
        c = mix(c, zenith, smoothstep(0.1, 0.62, el));
        vec2 m = vec2(0.0);
        if (d.y >= 0.0) { for (int i = 0; i < 32; i++) m = max(m, cloud(puffs[i], az, el)); }
        for (int i = 0; i < 16; i++) m = max(m, cloud(mirrored[i], az, el));
        c = mix(c, mix(cloudShade, cloudLit, m.y), m.x);
        gl_FragColor = vec4(c, 1.0);
      }`,
  });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(52000, 96, 64), mat);
  dome.position.set(CAM.x, 0, CAM.z); dome.renderOrder = -1000; dome.frustumCulled = false;
  return dome;
}

// ------------------------------------------------------------------------------------------------ scenery
const lit = (color, flags) => { const m = new THREE.MeshLambertMaterial({ color }); if (flags) m.userData.toon = flags; return m; };
const solid = (list, geo, material, { cast = true } = {}) => { const m = new THREE.Mesh(geo, material); m.castShadow = cast; m.receiveShadow = true; list.add(m); return m; };
const box = (list, material, w, h, d, x, y, z, opts) => { const m = solid(list, new THREE.BoxGeometry(w, h, d), material, opts); m.position.set(x, y, z); return m; };

function barn(built) {
  const g = new THREE.Group();
  const red = lit(PAL.barn), groove = lit(PAL.barnGroove, { outline: false }), trim = lit(PAL.trim), roof = lit(PAL.roof), pane = lit(PAL.pane, { outline: false });
  const W = 1150, H = 130, D = 420, RISE = 62;     // its front-right corner is the group's origin; the gable end faces +x
  const prof = new THREE.Shape([[0, 0], [0, H], [-D / 2, H + RISE], [-D, H], [-D, 0]].map(([z, y]) => new THREE.Vector2(z, y)));
  const body = new THREE.ExtrudeGeometry(prof, { depth: W, bevelEnabled: false });
  body.applyMatrix4(new THREE.Matrix4().makeBasis(V(0, 0, 1), V(0, 1, 0), V(-1, 0, 0)));
  solid(g, body, red);
  for (let x = -24; x > -W + 10; x -= 23) box(g, groove, 1.5, H - 14, 1, x, H / 2 - 2, 0.3, { cast: false });
  for (let z = -22; z > -D + 10; z -= 23) { const top = H + RISE * (1 - Math.abs(z + D / 2) / (D / 2)) - 14; box(g, groove, 1, top - 8, 1.5, 0.3, top / 2 + 4, z, { cast: false }); }
  box(g, trim, 13, H, 13, -4, H / 2, -4); box(g, trim, 9, H, 13, 2, H / 2, -D + 4);         // corner boards
  box(g, trim, W + 6, 9, 6, -W / 2, 4.5, 1.5); box(g, trim, 6, 9, D + 6, 1.5, 4.5, -D / 2); // base boards
  // windows in white frames: two along the wall, one under the gable
  for (const x of [-250, -640]) {
    box(g, trim, 86, 70, 5, x, 74, 1); box(g, pane, 68, 52, 2, x, 74, 3.6, { cast: false });
    box(g, trim, 5, 54, 3, x, 74, 4.4, { cast: false }); box(g, trim, 70, 5, 3, x, 74, 4.4, { cast: false });
  }
  box(g, trim, 5, 46, 52, 1, H + 6, -D / 2); box(g, pane, 2, 32, 38, 3.6, H + 6, -D / 2, { cast: false });
  // the roof: two slopes meeting at a ridge along the barn, overhanging the walls, white boards along the gable
  const ang = Math.atan2(RISE, D / 2), len = Math.hypot(RISE, D / 2) + 34;
  for (const s of [1, -1]) {
    const mid = V(-W / 2 + 14, H + RISE / 2 + 5 - 17 * Math.sin(ang), -D / 2 + s * (D / 4 + 17 * Math.cos(ang)));
    const slab = solid(g, new THREE.BoxGeometry(W + 64, 8, len), roof); slab.position.copy(mid); slab.rotation.x = s * ang;
    const rake = solid(g, new THREE.BoxGeometry(7, 11, len), trim); rake.position.set(6, mid.y - 6, mid.z); rake.rotation.x = s * ang;
  }
  g.userData.far = true;
  built.add(g);
  return g;
}

function hayBales(built, x, z) {
  const hay = lit(PAL.hay), band = lit(PAL.hayDark, { outline: false });
  for (const [dx, dy, dz] of [[0, 46, 0], [100, 46, 14], [50, 126, 6]]) {
    const b = solid(built, new THREE.CylinderGeometry(46, 46, 70, 28), hay);
    b.rotation.x = Math.PI / 2; b.position.set(x + dx, dy, z + dz); b.userData.far = true;
    for (const r of [15, 30]) { const ring = solid(built, new THREE.TorusGeometry(r, 1.6, 6, 28), band, { cast: false }); ring.position.set(x + dx, dy, z + dz + 35.3); ring.userData.far = true; }
  }
}

function hollyhock(plants, x, z, h, seed, tint) {
  const r = rng(seed), lean = (r() - 0.5) * 10;
  const stalkMat = lit(PAL.leafDark), leafMat = lit(PAL.leaf), petal = lit(tint), eye = lit(PAL.pollen, { outline: false });
  const path = smoothCurve([[x, 0, z], [x + lean * 0.3, h * 0.5, z + 2], [x + lean, h, z + 3]], 14);
  solid(plants, sweep(path, t => 2.3 - 1.2 * t, { radial: 7 }), stalkMat);
  for (let i = 0; i < 4; i++) {                    // big leaves low down
    const leaf = solid(plants, new THREE.SphereGeometry(1, 14, 10), leafMat);
    leaf.scale.set(15 + 5 * r(), 11 + 4 * r(), 3); leaf.position.set(x + (i % 2 ? 13 : -13) * (0.7 + 0.5 * r()), 9 + i * 11 + 5 * r(), z + 4 + 3 * r()); leaf.rotation.z = (i % 2 ? -1 : 1) * rad(24 + 16 * r());
  }
  const count = Math.round(h / 17);
  for (let i = 0; i < count; i++) {                // flowers up the stalk, smaller toward the tip
    const u = (i + 0.6) / count, p = path[Math.min(path.length - 1, Math.round((0.3 + 0.68 * u) * (path.length - 1)))];
    const size = (10.5 - 5.5 * u) * (0.9 + 0.2 * r()), side = (i % 2 ? 1 : -1) * (5.5 - 3 * u);
    const f = solid(plants, new THREE.SphereGeometry(1, 16, 10), u > 0.9 ? stalkMat : petal);
    f.scale.set(size, size * 0.94, size * 0.4); f.position.set(p.x + side, p.y, p.z + 4.5); f.rotation.y = rad(side * 5);
    if (u <= 0.9) { const c = solid(plants, new THREE.SphereGeometry(1, 10, 8), eye, { cast: false }); c.scale.setScalar(size * 0.28); c.position.set(p.x + side * 1.08, p.y, p.z + 4.5 + size * 0.36); }
  }
}

function grassTuft(plants, x, z, h, seed, material) {
  const r = rng(seed), blades = 5 + Math.floor(r() * 3);
  for (let i = 0; i < blades; i++) {
    const a = (i / blades) * Math.PI * 2 + r(), out = (0.25 + 0.5 * r()) * h, hh = h * (0.6 + 0.5 * r());
    const path = smoothCurve([[x, -1, z], [x + Math.cos(a) * out * 0.3, hh * 0.6, z + Math.sin(a) * out * 0.3], [x + Math.cos(a) * out, hh, z + Math.sin(a) * out]], 10);
    solid(plants, sweep(path, t => [h * 0.11 * (1 - t) ** 0.8 + 0.3, h * 0.05 * (1 - t) + 0.25], { radial: 6, ref: V(Math.cos(a), 0, Math.sin(a)) }), material);
  }
}

function appleTree(built, plants, x, z) {
  const trunk = smoothCurve([[x, 0, z], [x - 4, 40, z], [x + 6, 84, z]], 12);
  solid(built, sweep(trunk, t => 12 - 5 * t, { radial: 10 }), lit(PAL.wood));
  const crown = lit(PAL.leaf), apple = lit(PAL.apple, { outline: false });
  for (const [dx, dy, dz, s] of [[0, 122, 0, 52], [-46, 108, 6, 38], [44, 110, 4, 40], [-18, 142, -6, 36], [24, 140, 2, 34]]) {
    const c = solid(plants, new THREE.SphereGeometry(1, 24, 16), crown); c.scale.set(s, s * 0.84, s * 0.9); c.position.set(x + dx, dy, z + dz);
  }
  for (const [dx, dy] of [[-40, 100], [-8, 112], [30, 98], [52, 118], [8, 138], [-28, 132]]) { const a = solid(plants, new THREE.SphereGeometry(4.6, 10, 8), apple, { cast: false }); a.position.set(x + dx, dy, z + 42); }
}

// ------------------------------------------------------------------------------------------------ the picture
export async function buildPuddle(stage, params = {}) {
  const { width, height } = stage, look = params.look === 'plain' ? 'plain' : 'toon', toon = look === 'toon';
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(CAM.fov, width / height, 60, 120000);
  camera.position.set(CAM.x, CAM.y, CAM.z);
  camera.lookAt(CAM.x, CAM.y - Math.tan(rad(CAM.pitch)) * 1000, CAM.z - 1000);
  camera.updateMatrixWorld(true);

  // --- outlines of the wet places ---
  const pool = outward(blob(POOL.cx, POOL.cz, POOL.a, POOL.b, 5), POOL.cx, POOL.cz);
  const small = [[352, -760, 120, 190, 9], [-560, -1050, 130, 210, 12]].map(([cx, cz, a, b, s]) => ({ cx, cz, pts: outward(blob(cx, cz, a, b, s, { wobble: 0.05, count: 72 }), cx, cz) }));

  // --- the yard: ground with holes where the water lies, and painted patches of mud ---
  const land = new THREE.Group();
  const ground = flatShape([[-60000, 2000], [60000, 2000], [60000, -60000], [-60000, -60000]], [pool, ...small.map(s => s.pts)]);
  solid(land, ground, lit(PAL.mud, { outline: false, edges: false }), { cast: false });
  const patch = (pts, color, y, holes = []) => { const m = solid(land, flatShape(pts, holes, y), lit(color, { outline: false, edges: false }), { cast: false }); m.material.polygonOffset = true; m.material.polygonOffsetFactor = -1; m.material.polygonOffsetUnits = -1; };
  patch(inflate(pool, 26), PAL.wet, 0.3, [pool]);
  for (const sm of small) patch(inflate(sm.pts, 16), PAL.wet, 0.3, [sm.pts]);
  const pr = rng(23);
  for (const [cx, cz, a, b] of [[-760, 300, 200, 70], [420, 120, 170, 110], [470, -420, 220, 150], [-760, -420, 200, 260], [60, -1080, 560, 200], [-300, -1800, 800, 240], [1000, -1500, 560, 300], [1500, -500, 400, 420], [-1500, -900, 420, 420], [600, -2600, 900, 260], [-900, -2900, 900, 260]]) {
    patch(blob(cx, cz, a, b, 30 + Math.floor(pr() * 90), { wobble: 0.08, count: 64 }), pr() > 0.45 ? PAL.mudDark : PAL.mudLight, 0.15);
  }
  // small wet spots that hold a little sky
  for (const [cx, cz, a, b, seed] of [[300, 180, 34, 30, 61], [-640, -30, 30, 44, 62], [560, -330, 52, 46, 63], [40, -950, 90, 70, 64], [-250, -1250, 100, 70, 65], [700, -1700, 130, 80, 66]]) {
    const spot = blob(cx, cz, a, b, seed, { wobble: 0.07, count: 48 });
    patch(grown(spot, cx, cz, 1.3), PAL.wet, 0.3); patch(spot, PAL.sheen, 0.45);
  }
  // far ground pales toward the horizon
  const haze = new THREE.Mesh(new THREE.PlaneGeometry(130000, 46000), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, toneMapped: false, uniforms: { tint: { value: lin('#d9d3c4') } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'uniform vec3 tint; varying vec2 vUv; void main(){ gl_FragColor = vec4(tint, 0.62 * smoothstep(0.0, 0.9, vUv.y)); }',
  }));
  haze.rotation.x = -Math.PI / 2; haze.position.set(0, 0.8, -3200 - 23000);
  land.add(haze);

  // --- everything that stands on the yard (and so shows in the water) ---
  const world = new THREE.Group(), built = new THREE.Group(), plants = new THREE.Group(), far = new THREE.Group();
  built.name = 'built'; plants.name = 'plants'; far.name = 'far';
  world.add(built, plants, far);
  const bankMat = lit(PAL.bank, { edges: false });
  const lip = [[-2.5, -1.5], [-1, 1.2], [1.5, 2.6], [4.5, 3], [8, 2.2], [11.5, 0.8], [14, -0.4]];
  solid(built, bankGeometry(pool, lip), bankMat);
  for (const s of small) solid(built, bankGeometry(s.pts, lip.map(([o, h]) => [o * 0.7, h * 0.7])), bankMat);

  const b = barn(built);
  b.position.set(-830, 0, -1500); b.rotation.y = rad(-7);
  const bed = new THREE.Group();                   // the hollyhocks stand along the wall, in its frame
  bed.position.copy(b.position); bed.rotation.y = b.rotation.y; plants.add(bed);
  for (const [dx, h, s, tint] of [[-60, 118, 3, PAL.pink], [-128, 96, 4, PAL.pinkPale], [-206, 128, 5, PAL.pink], [-330, 104, 6, PAL.pinkPale], [-392, 122, 7, PAL.pink], [-470, 92, 8, PAL.pink]]) hollyhock(bed, dx, 30, h, s, tint);
  // fence from the barn's corner off to the right
  const wood = lit(PAL.wood);
  for (let x = -690; x < 2400; x += 150) box(built, wood, 10, 60, 10, x, 30, -2250);
  for (const y of [24, 46]) box(built, wood, 3150, 7, 4, 860, y, -2248);
  appleTree(built, plants, 880, -2050);
  hayBales(built, -620, -1900);
  // cobbles and tufts of grass, scattered by a seeded generator
  const cobble = lit(PAL.cobble), cr = rng(41);
  for (const [cx, cz, n, spread] of [[-560, 110, 6, 80], [150, 300, 5, 40], [330, -250, 6, 90], [-420, -760, 7, 120], [640, -900, 6, 140]]) {
    for (let i = 0; i < n; i++) {
      const s = 7 + 9 * cr(), c = solid(built, new THREE.SphereGeometry(1, 18, 12), cobble);
      c.scale.set(s * (1 + 0.5 * cr()), s * 0.42, s * (0.8 + 0.4 * cr())); c.position.set(cx + (cr() - 0.5) * 2 * spread, s * 0.1, cz + (cr() - 0.5) * spread); c.rotation.y = cr() * 3;
    }
  }
  const grass = lit(PAL.leaf), grassDark = lit(PAL.leafDark);
  const gr = rng(57);
  for (const [x, z, h] of [[-316, 398, 40], [-298, 380, 26], [-332, 372, 22], [66, 392, 44], [96, 376, 30], [38, 402, 24],      // the near corners
    [-600, -150, 30], [-572, -128, 20], [300, -60, 28], [326, -84, 18], [470, -600, 32], [-640, -700, 32], [-600, -720, 22],
    [760, -1300, 38], [800, -1330, 26], [-200, -1450, 36], [180, -1700, 36], [-1150, -1300, 40], [1150, -1900, 40], [420, -2200, 40], [-80, -2210, 36], [1400, -2210, 40]]) {
    grassTuft(plants, x, z, h, 100 + Math.floor(gr() * 900), gr() > 0.5 ? grass : grassDark);
  }
  // hills: flat far shapes, no outlines, paler with distance
  for (const [dist, lo, hi, color, seed] of [[34000, 0.55, 1.5, PAL.hillFar, 3], [15000, 0.1, 0.95, PAL.hillNear, 8]]) {
    // heights set by the angle they reach above the horizon, so the tops stay under the band kept for words
    const hr = rng(seed), ph = [hr() * 6, hr() * 6, hr() * 6], pts = [new THREE.Vector2(-dist * 2.4, -50)];
    for (let i = 0; i <= 200; i++) {
      const x = dist * 2.4 * (i / 100 - 1), t = x / dist * 6.5;
      const k = 0.5 + 0.3 * Math.sin(t + ph[0]) + 0.14 * Math.sin(2.3 * t + ph[1]) + 0.06 * Math.sin(5.1 * t + ph[2]);
      pts.push(new THREE.Vector2(x, CAM.y + dist * Math.tan(rad(lo + (hi - lo) * k))));
    }
    pts.push(new THREE.Vector2(dist * 2.4, -50));
    const m = new THREE.Mesh(new THREE.ShapeGeometry(new THREE.Shape(pts)), new THREE.MeshBasicMaterial({ color }));
    m.position.set(CAM.x, 0, CAM.z - dist); far.add(m);
  }

  // --- Juniper, proud, in the shallows ---
  const juniper = makeJuniper({ expr: 'proud', detail: params.detail ?? 1, turn: 14 });
  juniper.rotation.y = rad(-58);
  juniper.position.set(0, -0.6, 0);
  world.add(juniper);
  scene.add(world);
  juniper.rig.placeCatchlights(camera);

  // --- the same world upside down under the ground ---
  const parts = root => ({ root, fluff: root.getObjectByName('fluff'), pale: root.getObjectByName('pale'), skin: root.getObjectByName('skin') });
  const under = world.clone(true);
  under.scale.y = -1;
  // the barn and the bales stand far back; their upside-down roofs at the far shore only confuse the water
  for (const o of [...under.getObjectByName('built').children]) if (o.userData.far) o.parent.remove(o);
  scene.add(under, land);
  const junipers = [parts(juniper), parts(under.getObjectByName('juniper'))];
  land.traverse(o => o.layers.set(LAYER.YARD));
  world.traverse(o => o.layers.set(LAYER.YARD)); under.traverse(o => o.layers.set(LAYER.MIRROR));
  junipers[0].root.traverse(o => o.layers.set(LAYER.HERO)); junipers[1].root.traverse(o => o.layers.set(LAYER.MIRROR_HERO));
  const sky = skyDome(params); sky.layers.set(LAYER.MIRROR); scene.add(sky);

  // --- water: a thin veil over the mirror, then the marks drawn on it ---
  const marks = new THREE.Group();
  const veil = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, toneMapped: false,
    uniforms: { near: { value: lin('#93a2b0') }, farTint: { value: lin('#e4ebf0') }, cam: { value: camera.position.clone() } },
    vertexShader: 'varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: /* glsl */`uniform vec3 near, farTint, cam; varying vec3 vW;
      void main() {
        float graze = 1.0 - normalize(cam - vW).y;                 // 1 toward the horizon: more mirror, less water
        float t = smoothstep(0.66, 0.93, graze);
        gl_FragColor = vec4(mix(near, farTint, t), mix(0.34, 0.16, t));
      }`,
  });
  for (const pts of [pool, ...small.map(s => s.pts)]) { const m = new THREE.Mesh(flatShape(pts, [], 0), veil); m.renderOrder = 5; marks.add(m); }
  const white = (opacity) => new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity, depthWrite: false, side: THREE.DoubleSide });
  const stroke = (geo, opacity = 0.9) => { const m = new THREE.Mesh(geo, white(opacity)); m.renderOrder = 6; marks.add(m); return m; };
  // rings around her feet, broken, widening
  const feet = [V(8.5, 0, 6).applyAxisAngle(V(0, 1, 0), rad(-58)), V(-8.5, 0, 4).applyAxisAngle(V(0, 1, 0), rad(-58))];
  const mid = feet[0].clone().add(feet[1]).multiplyScalar(0.5);
  for (const [rr, half, arcs, op] of [[30, 0.95, [[0.04, 0.42], [0.5, 0.93]], 0.95], [47, 0.85, [[0.1, 0.36], [0.44, 0.7], [0.78, 0.98]], 0.8], [66, 0.7, [[0.02, 0.2], [0.3, 0.52], [0.62, 0.84]], 0.6]]) {
    for (const [a0, a1] of arcs) stroke(waterStroke(t => { const a = (a0 + (a1 - a0) * t) * Math.PI * 2; return [mid.x + Math.cos(a) * rr * 1.08, mid.z + Math.sin(a) * rr]; }, half), op);
  }
  // glints: short level dashes of light, and the bright far edge of the water
  for (const [x, z, len, half, op] of [[-330, -330, 60, 0.8, 0.9], [-215, -352, 26, 0.7, 0.8], [-90, -250, 44, 0.8, 0.85], [-400, -60, 52, 0.9, 0.9], [-300, -84, 20, 0.7, 0.7], [-230, 130, 62, 1.0, 0.9], [-120, 160, 24, 0.8, 0.75], [-60, 290, 50, 1.0, 0.85], [60, -330, 30, 0.7, 0.8]]) {
    stroke(waterStroke(t => [x + (t - 0.5) * len, z], half), op);
  }
  stroke(waterStroke(t => { const i = Math.floor((0.56 + 0.38 * t) * pool.length) % pool.length, p = pool[i]; return [POOL.cx + (p[0] - POOL.cx) * 0.972, POOL.cz + (p[1] - POOL.cz) * 0.972]; }, 0.55, { steps: 80 }), 0.85);
  // two four-point sparkles standing on the water
  const star = new THREE.Shape(); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, rr = i % 2 ? 0.16 : 1; star[i ? 'lineTo' : 'moveTo'](Math.cos(a) * rr, Math.sin(a) * rr); }
  for (const [x, z, s] of [[-262, -205, 11], [-380, 180, 7]]) { const m = stroke(new THREE.ShapeGeometry(star), 1); m.scale.set(s, s * 1.25, 1); m.position.set(x, s * 0.9, z); }
  marks.traverse(o => o.layers.set(LAYER.YARD));
  scene.add(marks);

  // --- light: one rig per world and per subject, the mirrored ones lit from below ---
  const below = V(LIGHT.x, -LIGHT.y, LIGHT.z);
  const rigOf = (layer, dir, target, radius, mapSize, up) => {
    const rig = makeRig(scene, {
      target, radius, layer, mapSize,
      key: { dir, color: '#fff6e6', intensity: toon ? TOON.key : 2.3, soft: 0 },
      bounce: { color: '#f2f5fa', ground: '#e8d2b4', intensity: toon ? TOON.fill : 1.0 },
    });
    rig.bounce.position.set(0, up, 0);
    return rig;
  };
  const rigs = [
    rigOf(LAYER.MIRROR, below, V(-250, -60, -900), 1900, 1024, -1), rigOf(LAYER.MIRROR_HERO, below, V(0, -58, 0), 112, 2048, -1),
    rigOf(LAYER.YARD, LIGHT, V(-250, 60, -900), 1900, 4096, 1), rigOf(LAYER.HERO, LIGHT, V(0, 58, 0), 112, 4096, 1),
  ];
  const passes = [LAYER.MIRROR, LAYER.MIRROR_HERO, LAYER.YARD, LAYER.HERO].map(l => ({ layers: [l] }));
  const onFrame = (i, n) => rigs.forEach(r => r.frame(i, n));

  const frames = params.frames ?? 16, meta = { look };
  let source = null;
  if (toon) {
    const px = height * 100 / (2 * Math.tan(rad(CAM.fov / 2)) * CAM.z);            // her height on the picture
    // rigs: the mirrored yard, the mirrored Juniper, the yard, Juniper. Cast shadows a little deeper on the yard than
    // on her: they are slivers from this low, and they seat things on the ground.
    const yardLights = [rigs[0].key, rigs[2].key], heroLights = [rigs[1].key, rigs[3].key];
    const yard = { steps: [0.64, 1], shadowTint: '#7f86c8', outlineColor: '#5a3d2c', outlineWidth: px * 0.0052, maxWorldWidth: 1.5, smooth: true };
    const green = { steps: [0.66, 1], shadowTint: '#5f8fb0', outlineColor: '#3f6b33', outlineWidth: px * 0.0052, maxWorldWidth: 0.9 };
    const scenery = [];
    for (const g of [world, under]) scenery.push({ root: g.getObjectByName('built'), options: yard }, { root: g.getObjectByName('plants'), options: green });
    scenery.push({ root: land, options: { ...yard, outline: false, lights: yardLights, shadowIntensity: params.shadow ?? TOON.yardShadow } });
    const t = await applyToon({ stage, scene, camera, juniper: junipers.map((j, i) => ({ ...j, px, lights: i ? [] : heroLights })), scenery, params, edgeLayers: [LAYER.YARD, LAYER.HERO] });
    await accumulate(stage, scene, camera, { frames, passes, onFrame, clearColor: lin('#bcc7d3') });
    source = t.edges();
    meta.toon = t.stats;
  } else {
    await accumulate(stage, scene, camera, { frames, passes, onFrame, clearColor: lin('#bcc7d3') });
  }
  const img = finish(stage, { tone: false, saturation: toon ? 1.03 : 1, source });
  return { ...img, meta };
}
