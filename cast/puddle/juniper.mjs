// Juniper the duckling: a round ball on a soft pear, a question-mark curl of
// fluff on top. Local units: 100 from the ground to the top of her head
// (see scale.mjs). The ground point is between her feet, y up is negative.
//
//   juniper({ pose, expr, facing, view, look, squash, phase, wade, ...tweaks }) -> figure
//
//   pose    one of POSES. 'walk' takes phase 0..3 (0 and 2 are the two contacts, 1 and 3 the passings)
//   expr    one of EXPRESSIONS: a preset that drives lids, brows, bill, head, wings, tuft and posture together
//   facing  'right' | 'left'. Handled here, not with place({ flip }): the catchlights stay toward
//           the light. Her curl's hook always curls forward, toward her bill
//   view    'three-quarter' (default) | 'front'
//   look    [x, y], each -1..1, in page directions (x right, y down). Turns the head a little and the eyes more
//   squash  whole-figure squash and stretch about the ground point (>1 taller and thinner)
//   wade    depth in units she stands in water: the figure is cut at the waterline, which
//           becomes the ground point, so reflect(fig, groundY) joins on exactly
//   tweaks  any pose parameter (see BASE below) overrides the presets, e.g. { head: { tilt: 8 }, bill: { open: 0.4 } }
import { figure } from '../../src/figure.mjs';
import { mix } from '../../src/core/color.mjs';
import { applyPt, apply, mRotate, rad } from '../../src/core/geom.mjs';
import { blob, bump, hull, curve, tube, sway, aim, lerpPts, clamp, inside, longestRun } from '../../src/rig/shapes.mjs';
import { cam, lookTurn } from '../../src/rig/face.mjs';
import { beadEye, brow } from '../../src/rig/eyes.mjs';
import { limb, wing, webFoot } from '../../src/rig/limbs.mjs';
import { layer, addInto, xf, mirrorX, squashParts, frame, wadeCut } from '../../src/rig/pose.mjs';
import { PALETTE } from './scale.mjs';

const C = PALETTE.juniper;
const LINE = mix(C.fluff, '#6b3d10', 0.62);     // lids, brows, fluff creases
const BILL_LOW = mix(C.bill, '#b8501a', 0.24);
const R = 27;                                    // head radius

export const POSES = ['stand', 'walk', 'stomp', 'jump', 'sit', 'splash'];
export const EXPRESSIONS = ['neutral', 'proud', 'stubborn', 'dismayed', 'joyful', 'shouting', 'sorry', 'surprised', 'sleepy', 'sad', 'breath', 'rain'];
export const VIEWS = ['three-quarter', 'front'];

// Every pose parameter with its resting value. Angles are in degrees on
// screen for a right-facing figure: 0 forward, 90 down, 180 back, -90 up.
const BASE = {
  hop: 0,                 // body lifted off the ground
  lean: 0,                // body leans forward (+) or back (-)
  stretch: 1,             // body squash and stretch along its own axis
  chest: 0,               // 0..1.3 chest pushed out
  head: { dx: 0, dy: 0, pitch: 0, tilt: 0, yaw: 0 },   // pitch + lifts the bill, tilt rolls the head
  wingNear: { a: 102, len: 1, bend: 12, wide: 1 },       // root: [x, y] moves its shoulder (three-quarter view)
  wingFar: { a: 96, len: 0.9, bend: -8, wide: 1 },
  legNear: { x: -7, y: 0, pitch: 0, heading: 24, rel: false },   // rel: foot given in body space (in the air); front: drawn over the body; hip: [x, y] moves its root
  legFar: { x: 8, y: -2.6, pitch: 0, heading: 24, rel: false },
  tail: { a: -150, len: 1 },
  tuft: { h: 1, sway: 0, droop: 0, curl: 1 },          // sway + leans forward, droop falls over, curl 0 straightens it
  eyes: { size: 1, tall: 1, lidTop: [0.08, 0.08], lidBot: [0, 0], closed: null, glint: 1 },
  brows: { tilt: 0, raise: 0, show: 1 },
  bill: { open: 0, smile: 0.5, lift: 0, len: 1, wide: 1 },
  blush: 0.6,
  contact: 1,
};

const WALK = [
  // contact: near foot reaches forward on its heel, far foot pushes off
  { hop: 1, lean: 8, head: { pitch: -3, dx: 1 }, legNear: { x: 12, y: 0, pitch: -22 }, legFar: { x: -13, y: -2.4, pitch: 40 }, wingNear: { a: 132, bend: 18 }, wingFar: { a: 58, len: 1 }, tail: { a: -132 } },
  // passing: near foot under her, far foot swings through
  { hop: 3.5, lean: 2, head: { tilt: -5 }, legNear: { x: -2, y: 0 }, legFar: { x: 7, y: -9, pitch: 34 }, wingNear: { a: 88, bend: 8 }, wingFar: { a: 112, len: 0.9 }, tail: { a: -166 } },
  { hop: 1, lean: 8, head: { pitch: -3, dx: 1 }, legNear: { x: -15, y: 0, pitch: 40 }, legFar: { x: 15, y: -2.8, pitch: -22 }, wingNear: { a: 78, bend: -6 }, wingFar: { a: 120, len: 0.9 }, tail: { a: -168 } },
  { hop: 3.5, lean: 2, head: { tilt: 5 }, legNear: { x: 4, y: -7.5, pitch: 34 }, legFar: { x: 4, y: -2.6 }, wingNear: { a: 110, bend: 14 }, wingFar: { a: 70, len: 1 }, tail: { a: -134 } },
];

const POSE = {
  stand: {},
  // the stamp: knee up, the foot flat under her and about to come down, weight thrown forward over it
  stomp: { lean: 8, hop: 2.5, stretch: 0.96, legFar: { x: -9, y: -2.6 }, legNear: { x: 7, y: -6.5, pitch: 4, heading: 20, front: true, hip: [3, -11] }, wingNear: { a: 128, bend: -14, len: 1.08 }, wingFar: { a: 64, bend: 16, len: 1.05 }, head: { pitch: -12, dx: 2, dy: 1 }, tail: { a: -106 } },
  jump: { hop: 36, stretch: 1.1, lean: 7, legNear: { x: -15, y: 2, pitch: 58, rel: true }, legFar: { x: -2, y: 5, pitch: 44, rel: true }, wingNear: { a: -146, bend: 8, len: 1.25, root: [-14, -45] }, wingFar: { a: -14, bend: -26, len: 1.2 }, tail: { a: -128 }, head: { pitch: 8 }, tuft: { sway: -16, h: 1.06 }, contact: 0.55 },
  sit: { hop: -5.5, stretch: 0.9, lean: -3, legNear: { x: 12, y: 0.4, heading: 16 }, legFar: { x: 21, y: -1.8, heading: 16 }, wingNear: { a: 97, len: 0.92 }, head: { dy: 2.5 }, tail: { a: -166 } },
  splash: { hop: -3, stretch: 0.86, lean: -6, legNear: { x: -15, y: 0, heading: 30 }, legFar: { x: 16, y: -2.4, pitch: -12 }, wingNear: { a: -130, bend: 10, len: 1.28, root: [-13, -45] }, wingFar: { a: -20, bend: -22, len: 1.22 }, head: { pitch: 12, dy: 1 }, tail: { a: -112 }, tuft: { sway: 14, h: 1.05 } },
};

// Expression presets. `add` values are added to the pose's own; the rest
// override it. `legs` only apply when the pose is 'stand'.
const EXPR = {
  neutral: {},
  proud: {
    chest: 1, add: { lean: -11, head: { pitch: 24, dx: -2 } }, eyes: { closed: 'calm' }, brows: { raise: 2.4, tilt: 5 }, bill: { smile: 1 },
    wingNear: { a: 142, bend: 34, len: 0.96 }, wingFar: { a: 130 }, tail: { a: -112 }, tuft: { h: 1.08, sway: -10 },
  },
  stubborn: {
    add: { lean: 10, head: { pitch: -9, dy: 1.5, dx: 1 } }, legs: { legNear: { x: -17 }, legFar: { x: 17 } },
    wingNear: { a: 196, bend: 18, len: 1.24 }, wingFar: { a: 22, bend: -16, len: 1.24 },
    eyes: { lidTop: [0.1, 0.52], lidBot: [0, 0.1] }, brows: { tilt: -26, raise: -1.4 }, bill: { smile: -0.9 }, tuft: { sway: 18 }, tail: { a: -122 }, blush: 0.3,
  },
  dismayed: {
    stretch: 0.96, add: { lean: -2, head: { dy: 2, pitch: -5, tilt: 5 } }, look: [0.25, 0.7],
    eyes: { size: 1.3, glint: 1.3, lidTop: [0, 0] }, brows: { tilt: 24, raise: 1.6 }, bill: { open: 0.24, smile: -0.8 },
    wingNear: { a: 93, len: 1.06, bend: 4 }, wingFar: { a: 88 }, tuft: { droop: 108, h: 0.94 }, tail: { a: -200 }, blush: 0.4,
  },
  joyful: {
    stretch: 1.05, add: { lean: -3, head: { pitch: 12 } }, eyes: { closed: 'happy' }, brows: { raise: 1.6, tilt: 6 }, bill: { open: 0.85, smile: 1 },
    wingNear: { a: -130, bend: 10, len: 1.28, root: [-13, -45] }, wingFar: { a: -20, bend: -22, len: 1.22 }, tuft: { h: 1.1, sway: -10 }, tail: { a: -110 }, blush: 0.9,
  },
  shouting: {
    add: { lean: 13, head: { pitch: 18, dx: 3 } }, eyes: { closed: 'tight' }, brows: { tilt: -24, raise: -0.4 }, bill: { open: 1, smile: -0.2, lift: 10 },
    wingNear: { a: 152, bend: -18, len: 1.06 }, wingFar: { a: 44, bend: 16, len: 1.04 }, tuft: { h: 1.12, curl: 0.82, sway: 12 }, tail: { a: -104 }, blush: 0.8,
  },
  sorry: {
    add: { lean: 3, head: { pitch: -11, tilt: 9, dy: 2 } }, look: [-0.5, 0.45], legs: { legNear: { x: -1, y: -1.2, pitch: 42 } },
    eyes: { lidTop: [0.32, 0.12] }, brows: { tilt: 22, raise: 0.6 }, bill: { smile: -0.3 },
    wingNear: { a: 58, bend: -34, len: 1 }, wingFar: { a: 104 }, tuft: { droop: 50, h: 0.95 }, tail: { a: -185 }, blush: 1,
  },
  surprised: {
    stretch: 1.1, add: { lean: -9, hop: 5, head: { pitch: 4, dx: -1 } }, legs: { legNear: { x: -13, y: -3, pitch: 26 }, legFar: { x: 13, y: -5.5, pitch: -18 } }, eyes: { size: 1.3, tall: 1.1, glint: 1.2, lidTop: [0, 0] }, brows: { raise: 3.2, tilt: 6 },
    bill: { open: 0.42, smile: -0.1, wide: 0.86 }, wingNear: { a: 178, bend: -14, len: 1.15 }, wingFar: { a: -4, bend: 14, len: 1.15 },
    tuft: { h: 1.15, curl: 0.3, sway: -6 }, tail: { a: -108 },
  },
  sleepy: {
    stretch: 0.94, add: { lean: 7, head: { tilt: 16, dy: 3, dx: 2, pitch: -8 } }, eyes: { lidTop: [0.66, 0.6], lidBot: [0.08, 0.08] }, brows: { tilt: 10, raise: 0.5 },
    bill: { smile: 0.15 }, wingNear: { a: 96, len: 1.04, bend: 6 }, tuft: { droop: 76, h: 0.95 }, tail: { a: -188 },
  },
  sad: {
    stretch: 0.95, add: { lean: 5, head: { pitch: -15, dy: 3, tilt: 4 } }, look: [0.1, 0.8],
    eyes: { size: 1.1, lidTop: [0.36, 0.1], glint: 1.3 }, brows: { tilt: 28, raise: 1 }, bill: { smile: -1, open: 0.08 },
    wingNear: { a: 80, bend: -16, len: 1.02 }, wingFar: { a: 100 }, tuft: { droop: 100, h: 0.9 }, tail: { a: -204 }, blush: 0.9,
  },
  breath: {
    chest: 1.3, stretch: 1.07, add: { lean: -10, head: { pitch: 10, dx: -2.5 } }, eyes: { size: 1.24, glint: 1.2, lidTop: [0, 0] }, brows: { raise: 2.8 },
    bill: { open: 0.5, wide: 0.82, smile: 0 }, wingNear: { a: 164, bend: 22 }, wingFar: { a: 150 }, tuft: { h: 1.1, sway: -14 }, tail: { a: -100 },
  },
  rain: {
    add: { lean: -4, head: { pitch: 36, dy: 1, dx: -2 } }, eyes: { closed: 'calm' }, brows: { raise: 1.6 }, bill: { smile: 1, open: 0.16 },
    wingNear: { a: 152, bend: 14, len: 1.04 }, wingFar: { a: 30, bend: -10, len: 1 }, tuft: { sway: -22 }, tail: { a: -120 }, blush: 0.9,
  },
};

// Body outlines, clockwise from the back of the neck, in body space.
const BODY_3Q = [[-12, -55], [-20, -42], [-26, -28], [-25, -14], [-15, -6], [1, -4.6], [16, -7.5], [24.5, -17], [25, -31], [19.5, -45], [10, -55], [0, -58]];
const BODY_FRONT = [[-12, -55], [-20.5, -43], [-25.5, -29], [-24.5, -15], [-14, -6.2], [0, -4.6], [14, -6.2], [24.5, -15], [25.5, -29], [20.5, -43], [12, -55], [0, -58]];
const CHEST_PUSH = [[0, 0], [-1.5, 0], [-1, 0], [0.5, 0], [0, 0], [0, 0], [1, 0], [3, -1], [5.5, -3], [5, -3], [1.5, -1], [0, 0]];

// The curl's centre line, root at the origin, hooking over like the top of a
// question mark, and its straightened twin for a tuft standing on end.
const TAIL = [[0, -6], [5, -6.8], [10.5, -5.6], [15, -3], [17.4, -0.6], [15.4, 1.8], [10, 3.8], [4.5, 5.4], [0, 6]];
const TUFT = [[0, 0], [1.6, -5], [4.2, -10], [4.6, -15.5], [0.8, -19.5], [-4.6, -19], [-8, -15], [-7.4, -10.6], [-4.6, -9.6]];
const TUFT_UP = [[0, 0], [0.6, -6.5], [1.2, -13], [1.6, -19.5], [0.6, -25], [-2.6, -28.6], [-6, -27.4], [-6.6, -23.6], [-4.6, -22]];

function resolve(o) {
  const { pose = 'stand', expr = 'neutral', phase = 0 } = o;
  if (!POSES.includes(pose)) throw new Error(`juniper: unknown pose "${pose}"`);
  if (!EXPRESSIONS.includes(expr)) throw new Error(`juniper: unknown expression "${expr}"`);
  const pp = pose === 'walk' ? WALK[((Math.round(phase) % 4) + 4) % 4] : POSE[pose];
  const { add, legs, stretch = 1, look, ...ex } = EXPR[expr];
  const tweaks = {};
  for (const k of Object.keys(BASE)) if (o[k] !== undefined) tweaks[k] = o[k];
  let P = layer(BASE, pp, ex, pose === 'stand' ? legs : null);
  P = addInto(P, add);
  P.stretch = (pp.stretch || 1) * stretch;
  P = layer(P, tweaks);
  P.look = o.look || look || [0, 0];
  return P;
}

// The bill: a soft, slightly spoon-shaped volume built in head space and
// projected, so it keeps a rounded form from any angle (from above it is a
// spoon, wider toward its round tip; edge-on it is a rounded wedge). Its cross
// section is a dome, never a box: the upper mandible is the upper half, the
// lower the shallower lower half, and both ends are rounded off. Closed, the
// two share one silhouette and a drawn mouth line parts them; open, the jaw
// hinges at the face and a rounded inner mouth shows between them.
function billParts(K0, b) {
  // the bill is seen from a little higher than the rest of the head, so its top shows
  const K = K0.with({ elev: K0.elev + 17 });
  const wb = 9.8 * b.wide, L = 15.4 * b.len, z0 = R * 0.86, yh = R * 0.22;
  const lip = (f) => (f > 0 ? -2.4 * f * f : 0);                 // the lips turn up toward the tip
  const cap = (f) => (f < 0 ? Math.sqrt(Math.max(0, 1 - (f / 0.16) ** 2)) : f < 0.66 ? 1 : Math.sqrt(Math.max(0, 1 - ((f - 0.66) / 0.34) ** 2)));
  const wid = (f) => wb * (0.78 + 0.32 * Math.sin((Math.PI / 2) * clamp(f / 0.68))) * cap(f);
  // seen edge-on the tip stays blunt: the thickness holds almost to the end, then rounds off
  const capH = (f) => (f < 0 ? cap(f) : f < 0.84 ? 1 : Math.sqrt(Math.max(0, 1 - ((f - 0.84) / 0.16) ** 2)));
  const hU = (f) => (5.2 - 2.1 * clamp(f)) * capH(f), hL = (f) => (3 - 0.9 * clamp(f)) * capH(f);
  const hinge = (deg) => { const c = Math.cos(rad(deg)), s = Math.sin(rad(deg)); return (x, y, z) => K.p(x, yh + (y - yh) * c - z * s, z0 + (y - yh) * s + z * c).slice(0, 2); };
  const up = hinge(2 + b.lift + b.open * 9), lo = hinge(2 - b.open * 40);
  const F = Array.from({ length: 19 }, (_, i) => -0.16 + (1.16 * i) / 18);
  const TH = Array.from({ length: 7 }, (_, i) => (Math.PI * i) / 6);
  const upper = F.flatMap((f) => TH.map((t) => up(wid(f) * Math.cos(t), yh + lip(f) - hU(f) * Math.sin(t), f * L)));
  const lower = F.flatMap((f) => TH.map((t) => lo(0.95 * wid(f) * Math.cos(t), yh + lip(f) + 0.3 + hL(f) * Math.sin(t), f * L * 0.96)));
  const upperHull = hull(upper, 52), lowerHull = hull(lower, 44);
  const open = b.open > 0.06;
  const parts = [{ name: 'billLower', group: 'bill', pts: lowerHull, fill: BILL_LOW, material: 'skin' }];
  if (open) {
    const rim = F.filter((f) => f >= 0).flatMap((f) => [-1, 1].flatMap((sx) => [up(sx * wid(f) * 0.9, yh + lip(f), f * L), lo(sx * wid(f) * 0.86, yh + lip(f) + 0.3, f * L * 0.96)]));
    parts.push({ name: 'mouth', group: 'bill', pts: hull(rim, 36), fill: '#8a2c1e', width: 0, shade: 0 });
    const tongue = [];
    for (let i = 0; i < 12; i++) { const a = (2 * Math.PI * i) / 12; tongue.push(lo(0.56 * wb * Math.cos(a), yh - 0.7, L * (0.44 + 0.34 * Math.sin(a)))); }
    parts.push({ name: 'tongue', pts: tongue, fill: '#f28a7c', clip: 'mouth', shade: 0 });
  }
  parts.push({ name: 'bill', pts: upperHull, fill: C.bill, material: 'skin', light: 0.5 });
  if (!open) {
    // the mouth line: where the upper mandible's edge runs over the lower
    const line = longestRun(upperHull, (q) => inside(q, lowerHull));
    if (line.length >= 4) parts.push({ name: 'mouthLine', kind: 'line', pts: line, color: mix(C.bill, '#7a3208', 0.62), width: 1.15, taper: [0.5, 0.5] });
  }
  for (const sx of [-1, 1]) {
    const n = [], f = 0.27, c = 0.36, y = yh + lip(f) - hU(f) * Math.sqrt(1 - c * c) - 0.1;
    for (let i = 0; i < 8; i++) { const a = (2 * Math.PI * i) / 8; n.push(up(sx * wid(f) * c + 0.55 * Math.cos(a), y, L * f + 1.15 * Math.sin(a))); }
    parts.push({ name: sx < 0 ? 'nostrilNear' : 'nostrilFar', kind: 'mark', pts: n, fill: mix(C.bill, '#7a3208', 0.6), clip: 'bill' });
  }
  // mouth corners: the crease that carries the smile onto the cheek
  const side = (sx) => {
    const c0 = K.p(sx * wid(0) * 1.04, yh + 0.2, z0 - 0.5);
    const out = K.p(sx * (wid(0) + 6), yh + 0.6, z0 - 4);
    const d = out[0] - c0[0];
    if (Math.abs(d) < 1.6) return null;
    const k = clamp(Math.abs(d) / 4.5);
    const s = b.smile;
    return { name: sx < 0 ? 'smileNear' : 'smileFar', kind: 'line', color: LINE, width: 1.25, taper: [1, 0.25], clip: 'head',
      pts: [[c0[0], c0[1]], [c0[0] + d * 0.5, c0[1] - 1.1 * s * k], [c0[0] + d * 0.95, c0[1] - 3.4 * s * k]] };
  };
  const sm = [side(-1), K0.yaw < 24 ? side(1) : null].filter(Boolean);
  const tip = up(0, yh + lip(1), L);
  return { parts: parts.concat(Math.abs(b.smile) > 0.08 ? sm : []), tip };
}

// The curl: a fat lick of fluff that tapers to a point as it hooks over, with
// a small wisp beside its root. The hook curls forward, toward her bill
// (`chir` -1 turns the stored shape that way); droop falls backward, away from
// the hook, so the curl never winds into a ring; sway leans it forward or back.
function tuftParts(root, t, chir, baseDeg) {
  const k = clamp(t.curl, 0, 1.2);
  const at = (pts) => pts.map(([x, y]) => [root[0] + x * chir * t.h, root[1] + y * t.h]);
  const bendDeg = baseDeg + t.sway + chir * t.droop;
  const line = sway(curve(at(lerpPts(TUFT_UP, TUFT, k)), 5), bendDeg, 1.2);
  const w = (u) => (8.6 - 6.2 * u ** 0.8 - 1.9 * u ** 3) * (0.9 + 0.1 * t.h);
  const wisp = sway(curve(at([[3.4, 1], [5.6, -3], [8.6, -5.4]]), 4), bendDeg * 0.5, 1);
  return [
    { name: 'tuft:wisp', group: 'body', fill: C.fluff, material: 'fluff', pts: tube(wisp, (u) => 4.4 * (1 - u) ** 0.8 + 0.3, { per: 2, cap: 3 }) },
    { name: 'tuft', group: 'body', fill: C.fluff, material: 'fluff', pts: tube(line, w, { per: 2, cap: 3 }) },
  ];
}

export function juniper(o = {}) {
  const { facing = 'right', view = 'three-quarter', squash = 1, wade = 0, brows: showBrows } = o;
  if (!VIEWS.includes(view)) throw new Error(`juniper: unknown view "${view}"`);
  const P = resolve(o);
  const left = facing === 'left';
  const front = view === 'front';
  const q = front ? 0 : 1;                         // 0 front .. 1 three-quarter
  const lookC = [left ? -P.look[0] : P.look[0], P.look[1]];
  const lt = lookTurn(lookC, { yaw: 9, pitch: 6 });

  // --- body frame -----------------------------------------------------------
  const pivot = [0, -8];
  const Mb = frame({ pivot, stretch: P.stretch, lean: P.lean, lift: P.hop });
  const B = (pt) => applyPt(Mb, pt);
  let body = front ? BODY_FRONT : BODY_3Q;
  if (P.chest) body = body.map((p, i) => front ? [p[0] * (1 + 0.05 * P.chest), p[1] - (i > 6 && i < 11 ? P.chest : 0)] : [p[0] + CHEST_PUSH[i][0] * P.chest, p[1] + CHEST_PUSH[i][1] * P.chest]);
  const parts = [];

  // --- wings ----------------------------------------------------------------
  const wingOf = (w, root, far) => {
    const a = w.a;
    const yDir = [Math.cos(rad(a + 90)), Math.sin(rad(a + 90))];
    const want = far ? yDir[0] * 0.5 + yDir[1] : -yDir[0] + yDir[1] * 0.6;
    return wing({ root, deg: a, len: 25 * w.len, width: 15 * w.wide, bend: w.bend, flip: w.flip ?? want < 0, feathers: 2 });
  };
  // seen from the front, raised wings go out to the sides, clear of the face, and never as a mirrored pair
  const raised = front && P.wingNear.a < -90;
  const wn = wingOf(raised ? { ...P.wingNear, a: -150, bend: 16 } : P.wingNear, front ? [-20, -43] : P.wingNear.root || [-8, -44], false);
  // seen from the front the far wing hangs on the other side: fold its resting angles outward
  const farA = !front ? P.wingFar.a : P.wingFar.a > 90 && P.wingFar.a <= 180 ? 180 - P.wingFar.a : raised ? -18 : P.wingFar.a;
  const wf = wingOf({ ...P.wingFar, a: farA }, front ? [20, -43] : [18, -43], true);
  parts.push({ name: 'wingFar', pts: apply(Mb, wf.pts), fill: C.fluff, material: 'fluff', far: 1 });

  // --- legs -----------------------------------------------------------------
  const leg = (name, L, hip, far) => {
    const heel = L.rel ? B([L.x, L.y]) : [L.x, L.y];
    const head = front ? (far ? 66 : 114) : L.heading;
    const h = front && !L.rel ? [(far ? 10 : -10) + L.x * 0.2, heel[1] + (far ? 2.6 : 0)] : heel;
    const ankle = [h[0] - 0.6, h[1] - 1.6];
    const hp = B(L.hip || hip);
    const knee = [(hp[0] + ankle[0]) / 2 - 1.2, (hp[1] + ankle[1]) / 2];
    return [
      { name, pts: limb([hp, knee, ankle], [5.2, 4.6, 4.4], { per: 3 }), fill: C.bill, material: 'skin', far: far ? 1 : 0 },
      { name: name + ':foot', group: name, pts: webFoot({ heel: h, len: 17.5, width: 15.5, heading: head, pitch: L.pitch }), fill: C.bill, material: 'skin', far: far ? 1 : 0 },
    ];
  };
  parts.push(...leg('legFar', P.legFar, front ? [8, -10] : [7, -11], true));
  const nearLeg = leg('legNear', P.legNear, front ? [-8, -10] : [-6, -10], false);
  if (!P.legNear.front) parts.push(...nearLeg);

  // --- body, tail, chest ----------------------------------------------------
  if (!front) {
    const t = aim(TAIL.map(([x, y]) => [x * P.tail.len, y]), [-19, -19], P.tail.a);
    parts.push({ name: 'tail', group: 'body', pts: apply(Mb, t), fill: C.fluff, material: 'fluff' });
  }
  parts.push({ name: 'body', group: 'body', pts: apply(Mb, body), fill: C.fluff, material: 'fluff', light: 0.5 });
  const chest = front ? blob(0, -26, 19, { rx: 0.95, ry: 1.12, n: 12 }) : blob(11 + 2 * P.chest, -27 - P.chest, 19, { rx: 0.88, ry: 1.16, n: 12, rot: -6 });
  parts.push({ name: 'chest', pts: apply(Mb, chest), fill: C.chest, clip: 'body', material: 'fluff' });

  if (P.legNear.front) parts.push(...nearLeg);

  // --- head -----------------------------------------------------------------
  const neck = B(front ? [0, -55] : [4, -55]);
  const hOff = applyPt(mRotate(P.lean * 0.35), [(front ? 0 : 2) + P.head.dx, -18 + P.head.dy]);
  const hc = [neck[0] + hOff[0], neck[1] + hOff[1]];
  const yaw = (front ? 7 : 50) + P.head.yaw + lt.yaw;
  const pitch = P.head.pitch + lt.pitch;
  const K = cam({ cx: hc[0], cy: hc[1], yaw, pitch, elev: 9 });
  const Ke = K.with({ yaw: front ? yaw : yaw * 0.58 });    // the eyes turn a little less than the bill: keeps both in view
  const head = [];
  head.push({ name: 'head', group: 'body', fill: C.fluff, material: 'fluff', light: 0.6,
    pts: blob(hc[0], hc[1] + 0.4, R, { n: 16, rx: 1.03, ry: 0.985, radius: (d) => 1 + bump(d, 40, 55, 0.05) + bump(d, 140, 55, 0.05) }) });
  // tuft: the hook curls forward toward her bill
  const top = K.at(0, 80, R - 1.5);
  head.push(...tuftParts(top.pt, P.tuft, -1, -pitch * 0.35 * (front ? 0 : 1)));

  // cheeks
  if (P.blush > 0 && o.blush !== false) {
    for (const sx of [-1, 1]) {
      const c = Ke.at(sx * 44, -17, R);
      if (c.k < 0.2) continue;
      head.push({ name: sx < 0 ? 'cheekNear' : 'cheekFar', pts: blob(c.x, c.y, 5.2, { rx: Math.max(0.45, c.k) * 1.15, ry: 0.72, n: 10 }), fill: '#f6a93b', clip: 'head', shade: 0, opacity: 0.5 * clamp(P.blush) });
    }
  }
  const bill = billParts(K, P.bill);
  head.push(...bill.parts);

  // eyes
  const E = P.eyes;
  // the eyes sit above the equator of the ball and the bill hangs below it, so the bill clears
  // both eyes at any head tilt and look
  const eyeAz = front ? 27 : 25, eyeEl = 9;
  const eyes = [];
  const billTop = bill.parts.find((p) => p.name === 'bill').pts;
  const seats = [-1, 1].map((sx) => {
    const far = sx > 0;
    const e = Ke.at(sx * eyeAz + lt.x * 7, eyeEl - lt.y * 4, R);
    const fk = clamp(Math.pow(Math.max(e.k, 0), 0.6), 0.6, 1);
    return { sx, far, x: e.x, y: e.y, fk, rx: 4.6 * E.size * fk, ry: 5.6 * E.size * E.tall * (far ? 0.96 : 1) };
  });
  // the bill always clears both eyes: if a tilt, a look or a wide eye would bring one down onto it, both eyes ride up together
  const GAP = 1.8;
  let lift = 0;
  for (const q of seats) for (const [bx, by] of billTop) if (Math.abs(bx - q.x) < q.rx + GAP) lift = Math.max(lift, q.y + q.ry + GAP - by - (GAP - Math.sqrt(Math.max(0, GAP * GAP - Math.max(0, Math.abs(bx - q.x) - q.rx) ** 2))));
  for (const q of seats) {
    const { sx, far, fk, rx, ry } = q;
    const e = { x: q.x, y: q.y - lift };
    const nm = far ? 'eyeFar' : 'eyeNear';
    const inner = front ? -sx : far ? -1 : 1;
    eyes.push(...beadEye({
      name: nm, cx: e.x, cy: e.y, rx, ry, inner, lidTop: E.lidTop, lidBot: E.lidBot, closed: E.closed, color: C.eye,
      glint: E.glint, glintAt: [left ? 0.3 : -0.3, -0.36], shift: [lt.x * 0.1, lt.y * 0.1], lidColor: LINE, clip: 'head',
    }));
    if (P.brows.show && showBrows !== false) {
      eyes.push(brow({ name: far ? 'browFar' : 'browNear', cx: e.x - inner * 0.4, cy: e.y - ry - 3.4 - P.brows.raise, len: 7.4 * fk, tilt: P.brows.tilt, inner, color: LINE, width: 1.5, clip: 'head' }));
    }
  }
  head.push(...eyes);
  const Mh = mRotate(P.head.tilt, hc[0], hc[1] + R * 0.8);
  const headParts = xf(head, Mh);

  // --- order: body, head, near wing over both --------------------------------
  parts.push(...headParts.filter((p) => p.group === 'body'));
  parts.push({ name: 'wingNear', pts: apply(Mb, wn.pts), fill: C.fluff, material: 'fluff' });
  wn.notches.forEach((n, i) => parts.push({ name: `wingNear:notch${i}`, kind: 'line', pts: apply(Mb, n), color: LINE, width: 1.1, taper: [0.9, 0.2] }));
  if (front) {
    // in front view both wings lie over the body
    const i = parts.findIndex((p) => p.name === 'wingFar');
    const [w] = parts.splice(i, 1);
    parts.push({ ...w, far: 0 });
    wf.notches.forEach((n, j) => parts.push({ name: `wingFar:notch${j}`, kind: 'line', pts: apply(Mb, n), color: LINE, width: 1.1, taper: [0.9, 0.2] }));
  }
  parts.push(...headParts.filter((p) => p.group !== 'body'));

  // --- finish ---------------------------------------------------------------
  let out = squashParts(parts, squash, [0, 0]);
  let anchors = { head: applyPt(Mh, hc), billTip: applyPt(Mh, bill.tip), tuft: applyPt(Mh, top.pt), chest: B(front ? [0, -30] : [22, -30]) };
  if (left) { out = mirrorX(out); anchors = Object.fromEntries(Object.entries(anchors).map(([k, v]) => [k, [-v[0], v[1]]])); }
  const air = Math.max(0, P.hop);
  let fig = figure('juniper', out, {
    anchors,
    contact: { cx: 0, cy: 0, rx: 25 * P.contact * (1 - clamp(air / 120)), ry: 4.6 * P.contact },
    pose: o.pose || 'stand', expr: o.expr || 'neutral', facing,
  });
  if (wade > 0) fig = wadeCut(fig, wade);
  return fig;
}

export default juniper;
