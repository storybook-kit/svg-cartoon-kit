// The farmyard staged as one place: a plan of the yard seen by a camera, so every
// spread shows the same yard, from the usual side or from the reverse side.
//
//   YARD_PLAN                    where everything stands, in yard units
//   camera({ view, eye, height })  projects the plan onto the page
//   farmyard({ view, mood, ... })  builds the sky, the ground and every piece, placed
//   drawStage({ draw }, stage, extras)   draws a stage with the cast and the puddle sorted in by depth
//
// Yard units: X runs east (to the right from the usual side), Z runs north (away from
// the usual camera, which stands at X 0, Z 0). A thing `reach` units from the camera is
// drawn at scale 1 on a 3000 px wide page; the best puddle lies about that far away.
//
// The usual side: the barn along the left with hollyhocks along its wall, the pond's
// reedy edge in the near left corner, three round hay bales beyond the far end of the
// barn wall, the apple tree with its swing and the tin trough by the fence in the
// middle distance, the best puddle in the open middle toward the right.
// The reverse side (the camera north of the puddle, looking back south): left and right
// swap, the barn, bales, tree and trough are behind the camera, the pond lies across
// the yard on the right, and the yard's southern fence and the hills close the view.
import { place } from '../figure.mjs';
import { PAL, clamp } from './shapes.mjs';
import { sky } from './sky.mjs';
import { yard, hills, cobbles, grassEdge } from './ground.mjs';
import { barnWall, hollyhockRow } from './barn.mjs';
import { fence, roundBales, trough } from './props.mjs';
import { appleTree } from './tree.mjs';
import { pondEdge, pondStrip } from './pond.mjs';

export const YARD_PLAN = {
  north: 3400,                       // the far edge of the yard from the usual side
  south: -900,                       // its near edge, behind the usual camera
  barn: { x0: -4990, x1: -852, z: 3280, height: 1100, roof: 210, door: { x: 2105, w: 800, h: 852 }, nest: 0.9 },
  hollyhocks: [
    { x0: -4860, x1: -3060, z: 3250, count: 7, heights: [600, 1010], seed: 6 },
    { x0: -1960, x1: -960, z: 3250, count: 4, heights: [620, 960], seed: 8 },
  ],
  fence: { x0: -790, x1: 5600, z: 3280, height: 365, spacing: 580 },
  southFence: { x0: -5600, x1: 5600, z: -880, height: 365, spacing: 580 },
  bales: { x: 700, z: 2800, r: 150, depth: 118 },
  tree: { x: 2250, z: 3090, height: 1150 },
  trough: { x: 3250, z: 2740, length: 560, height: 240, depth: 150 },
  puddle: { x: 400, z: 992, rx: 800 },
  pond: { x: -1500, z: 420, width: 1900 },  // its middle; from the usual side only its near-left corner edge shows
  cobbles: [
    { x: -1610, z: 2020, count: 8, seed: 21 }, // the first cobbles, out from under the hollyhocks
    { x: -390, z: 2300, count: 6, seed: 22 },
    { x: 1850, z: 2150, count: 5, seed: 25 },
    { x: -990, z: 850, count: 7, seed: 23 },
    { x: 1150, z: 700, count: 5, seed: 24 },
  ],
  // Clementine's way across the yard, one stop a spread
  route: {
    hollyhocks: [-3350, 3160], firstCobbles: [-1610, 1960], barnEnd: [-640, 3080], bales: [330, 2700],
    swing: [2560, 2960], trough: [2760, 2640],
  },
};

// A camera over the yard plan. It has the shape of a ground plane (see plane() in
// ground.mjs: scale, squash, ry) and adds project().
//   view     'usual' | 'reverse'
//   eye      page y of the eye line (default 700 on a 3000 px page)
//   height   camera height in yard units (small for a low camera)
//   f        focal length in px at 3000 wide: larger lies the ground flatter
//   x, z     where the camera stands (default: 0,0 from the usual side; north of the puddle for the reverse)
//   project(X, Z)   -> { x, y, s, d } page position, scale and distance, or null behind the camera
export function camera({ w = 3000, view = 'usual', eye = null, height = 518, f = 2072, x = null, z = null, reach = 1000 } = {}) {
  const k = w / 3000;
  if (eye === null) eye = 700 * k;
  const reverse = view === 'reverse';
  const cx = x ?? (reverse ? -170 : 0), cz = z ?? (reverse ? 2250 : 0);
  const base = eye + height * k;
  const scale = (y) => Math.max(0.02, (y - eye) / height);
  const squash = (y) => clamp((y - eye) / (f * k), 0.03, 1);
  const project = (X, Z) => {
    const d = reverse ? cz - Z : Z - cz;
    if (d <= 0) return null;
    const s0 = reach / d;
    return { x: w / 2 + (reverse ? -1 : 1) * (X - cx) * s0 * k, y: eye + height * k * s0, s: s0 * k, d };
  };
  return { w, view, reverse, eye, base, f: f * k, height, scale, squash, ry: (rx, y) => rx * squash(y), project, at: { x: cx, z: cz } };
}

// Build the farmyard. Returns a stage:
//   cam       the camera (pass it wherever a `plane` is wanted)
//   top       page y of the far edge of the yard
//   sky       the sky figure            far      figures behind the yard (hills)
//   ground    the yard figure           items    [{ name, fig, y }] every piece, placed, far to near
//   puddle    { cx, cy, rx, ry } where the best puddle lies on the page (build it with puddle())
//   spots     { name: { x, y, s } } Clementine's route and other places to stand, on the page
//   anchors   { perch, eaveLeft, eaveRight, baleTop, swingSeat, troughRim, pondHide } page points
//
//   mood      a sky mood                 wet      0..1 how rain-soaked the yard is
//   plan      overrides for YARD_PLAN     show     { barn: false, ... } to leave pieces out
//   clear     [{ cx, cy, rx, ry }] page ellipses to keep free of stones and patches (behind a face)
//   near      how close to the camera a piece may be and still be drawn (yard units)
//   cameraOpts are passed to camera(): eye, height, f, x, z
export function farmyard({ w = 3000, h = 1500, view = 'usual', mood = 'greyMorning', wet = 1, seed = 7, plan = {}, show = {}, near = 430, band = null, stones = 12, path = true, clear = [], pal = PAL, ...cameraOpts } = {}) {
  const P = { ...YARD_PLAN, ...plan };
  const k = w / 3000;
  const cam = camera({ w, view, ...cameraOpts });
  const reverse = cam.reverse;
  const on = (name) => show[name] !== false;
  const far = cam.project(0, reverse ? P.south : P.north) || { y: cam.eye + 1 };
  const top = far.y - 6 * k;
  const items = [];
  const anchors = {};
  const pr = (X, Z) => { const p = cam.project(X, Z); return p && p.d >= near ? p : null; };
  // a run along a line of constant Z, clipped to the page: [left x, right x, scale, y]
  const run = (x0, x1, z) => {
    const a = cam.project(x0, z), b = cam.project(x1, z);
    if (!a || a.d < near) return null;
    const lo = Math.min(a.x, b.x), hi = Math.max(a.x, b.x);
    return { lo, hi, s: a.s, y: a.y };
  };

  const pud = cam.project(P.puddle.x, P.puddle.z);
  const puddle = pud ? { cx: pud.x, cy: pud.y, rx: P.puddle.rx * pud.s, ry: cam.ry(P.puddle.rx * pud.s, pud.y) } : null;

  const theSky = sky({ w, h, horizon: top + 18 * k, mood, band, pal });
  const barnRun = !reverse && on('barn') ? run(P.barn.x0, P.barn.x1, P.barn.z) : null;
  const farFigs = [hills({ w, y: top, seed, x0: barnRun ? barnRun.hi - 110 * k : 0, x1: w, pal })];

  // the way from the barn door to the puddle, trodden pale
  let way = null;
  if (barnRun && puddle && path) {
    const door = cam.project(P.barn.x0 + P.barn.door.x + P.barn.door.w / 2, P.barn.z - 60);
    const end = [puddle.cx - puddle.rx * 0.62, puddle.cy - puddle.ry * 0.78];
    way = [[door.x, door.y + 8 * k], [door.x + (end[0] - door.x) * 0.22, door.y + (end[1] - door.y) * 0.34], [door.x + (end[0] - door.x) * 0.6, door.y + (end[1] - door.y) * 0.72], end];
  }
  const ground = yard({ w, h, top, plane: cam, seed, wet, clear: puddle ? [puddle, ...clear] : clear, paths: way ? [way] : [], pathWidth: 170, stones, pal });

  if (barnRun) {
    const s = barnRun.s, b = P.barn;
    const leftCut = barnRun.lo < -40 * k;   // the barn runs off the page
    const x0 = leftCut ? -22 * k : barnRun.lo;
    const skip = (x0 - barnRun.lo) / s;     // yard units of wall hidden off the page
    const wall = barnWall({ width: barnRun.hi - x0, height: b.height * s, roof: b.roof * s, plank: 150 * s, overhang: 98 * s,
      door: b.door ? { x: (b.door.x - skip) * s, w: b.door.w * s, h: b.door.h * s } : null, ends: { left: !leftCut, right: true },
      nest: b.nest === null ? null : clamp((b.nest * (b.x1 - b.x0) - skip) / (b.x1 - b.x0 - skip)), seed: 2, pal });
    const fig = place(wall, { x: x0, y: barnRun.y });
    items.push({ name: 'barn', fig, y: barnRun.y });
    Object.assign(anchors, { perch: fig.anchors.perch, eaveLeft: fig.anchors.eaveLeft, eaveRight: fig.anchors.eaveRight, nest: fig.anchors.nest, door: fig.anchors.door });
    if (on('grass')) items.push({ name: 'barnGrass', fig: place(grassEdge({ length: barnRun.hi - x0, seed: 32, h: [24 * k, 50 * k], gaps: 0.5, pal }), { x: x0, y: barnRun.y + 10 * k }), y: barnRun.y + 3 });
  }
  if (!reverse && on('hollyhocks')) {
    P.hollyhocks.forEach((row, i) => {
      const r = run(row.x0, row.x1, row.z);
      if (!r) return;
      items.push({ name: `hollyhocks${i}`, fig: place(hollyhockRow({ length: r.hi - r.lo, count: row.count, heights: row.heights.map((v) => v * r.s), seed: row.seed, pal }), { x: r.lo, y: r.y }), y: r.y + 1 });
    });
  }
  // the fence: the northern one from the usual side, the southern one from the reverse
  const F = reverse ? P.southFence : P.fence;
  const fr = on('fence') ? run(F.x0, F.x1, F.z) : null;
  if (fr) {
    const lo = Math.max(fr.lo, -120 * k), hi = Math.min(fr.hi, w + 120 * k);
    items.push({ name: 'fence', fig: place(fence({ length: hi - lo, height: F.height * fr.s, spacing: F.spacing * fr.s, seed: 3, pal }), { x: lo, y: fr.y }), y: fr.y - 2 });
    if (on('grass')) items.push({ name: 'fenceGrass', fig: place(grassEdge({ length: hi - lo, seed: 31, h: [22 * k, 44 * k], gaps: 0.45, tone: 0.6, pal }), { x: lo, y: fr.y + 4 * k }), y: fr.y - 1 });
  }
  const bp = on('bales') ? pr(P.bales.x, P.bales.z) : null;
  if (bp) {
    const fig = place(roundBales({ count: 3, bale: { r: P.bales.r * bp.s, depth: P.bales.depth * bp.s, side: reverse ? -1 : 1 }, seed: 9, pal }), { x: bp.x, y: bp.y });
    items.push({ name: 'bales', fig, y: bp.y });
    anchors.baleTop = fig.anchors.top;
  }
  const tp = on('tree') ? pr(P.tree.x, P.tree.z) : null;
  if (tp) {
    const fig = place(appleTree({ height: P.tree.height * tp.s, seed: 5, apples: 8, pal }), { x: tp.x, y: tp.y, flip: reverse });
    items.push({ name: 'tree', fig, y: tp.y });
    anchors.swingSeat = fig.anchors.seat;
  }
  const gp = on('trough') ? pr(P.trough.x, P.trough.z) : null;
  if (gp) {
    const fig = place(trough({ length: P.trough.length * gp.s, height: P.trough.height * gp.s, depth: P.trough.depth * gp.s, seed: 2, pal }), { x: gp.x, y: gp.y });
    items.push({ name: 'trough', fig, y: gp.y });
    anchors.troughRim = fig.anchors.rim;
  }
  if (on('cobbles')) {
    P.cobbles.forEach((c) => {
      const p = pr(c.x, c.z);
      if (!p || p.x < -100 || p.x > w + 100) return;
      if (puddle && ((p.x - puddle.cx) / (puddle.rx * 1.25)) ** 2 + ((p.y - puddle.cy) / (puddle.ry * 1.45)) ** 2 < 1) return;
      items.push({ name: `cobbles${c.seed}`, fig: place(cobbles({ count: c.count, spread: 240 * p.s, squash: cam.squash(p.y), size: [34 * p.s, 62 * p.s], seed: c.seed, pal }), { x: p.x, y: p.y }), y: p.y });
    });
  }
  if (on('pond')) {
    if (!reverse) {
      // from the usual side the pond is the near left corner of the page
      const fig = place(pondEdge({ width: 560 * k, height: 330 * k, seed: 15, reedHeight: [170 * k, 330 * k], bend: show.pondBend ?? 0, pal }), { x: 0, y: h, flip: true });
      items.push({ name: 'pond', fig, y: h + 1 });
      anchors.pondHide = fig.anchors.hide;
    } else {
      const p = pr(P.pond.x, P.pond.z);
      if (p) {
        const fig = place(pondStrip({ width: P.pond.width * p.s, squash: cam.squash(p.y), reedHeight: [330 * p.s, 600 * p.s], seed: 15, bend: show.pondBend ?? 0, pal }), { x: p.x, y: p.y });
        items.push({ name: 'pond', fig, y: p.y + cam.ry(P.pond.width * p.s / 2, p.y) });
        anchors.pondHide = fig.anchors.hide;
      }
    }
  }
  items.sort((a, b) => a.y - b.y);
  const spots = {};
  for (const [name, [X, Z]] of Object.entries(P.route)) { const p = pr(X, Z); if (p) spots[name] = { x: p.x, y: p.y, s: p.s }; }
  if (pud) spots.puddle = { x: pud.x, y: pud.y, s: pud.s };
  return { w, h, view, cam, top, sky: theSky, far: farFigs, ground, items, puddle, spots, anchors, way };
}

// Draw a stage, far to near, with the cast, the puddle and anything else sorted in by
// the page y of the ground they stand on.
//   extras     [{ y, fig } | { y, markup }]   drawn among the stage's pieces by y
//   afterSky   markup drawn straight after the sky (clouds, a glow, the sun)
// Returns a list of markup.
export function drawStage({ draw }, stage, { extras = [], afterSky = [] } = {}) {
  const out = [draw(stage.sky), ...afterSky, ...stage.far.map((f) => draw(f)), draw(stage.ground)];
  const all = [...stage.items.map((it, i) => ({ ...it, order: i })), ...extras.filter(Boolean).map((e, i) => ({ ...e, order: 1000 + i }))];
  all.sort((a, b) => a.y - b.y || a.order - b.order);
  for (const it of all) out.push(it.markup ?? draw(it.fig));
  return out;
}
