// The kit's example character: a small tortoise, invented for the kit and belonging to no book. A
// high domed shell in warm brown with darker plates and a pale rim, one lighter plate on top in every
// drawing, an olive head on a short neck and four stubby legs. Cast units (scale.mjs): the shell is
// 60 long and the tortoise stands 40 high. Ground point between the feet.
//
//   tortoise({ pose, expr, facing, look, phase, squash, wade, ...tweaks }) -> figure
//
//   pose    one of POSES: walk (phase 0..3 steps the legs), rest (head half in, legs tucked),
//           alert (neck out and up), tucked (head and legs inside the shell)
//   expr    one of EXPRESSIONS: calm, curious, pleased, surprised
//   facing  'right' (default) | 'left', handled here so the catchlight stays toward the light
//   tweaks  any parameter of BASE overrides the presets
import { figure } from '../../src/figure.mjs';
import { mix } from '../../src/core/color.mjs';
import { applyPt, mRotate } from '../../src/core/geom.mjs';
import { blob, tube, clamp } from '../../src/rig/shapes.mjs';
import { beadEye } from '../../src/rig/eyes.mjs';
import { layer, addInto, xf, mirrorX, squashParts, wadeCut } from '../../src/rig/pose.mjs';
import { PALETTE } from './scale.mjs';

const C = PALETTE.tortoise;
const LINE = mix(C.skin, '#2f2a1a', 0.6);
const PLATE_LINE = mix(C.shell, '#3b2412', 0.55);

export const POSES = ['walk', 'rest', 'alert', 'tucked'];
export const EXPRESSIONS = ['calm', 'curious', 'pleased', 'surprised'];
export const VIEWS = ['side'];

const BASE = {
  neck: 1,                                       // how far the head comes out: 0 inside the shell, 1 out
  nod: 0,                                        // head: negative tilts up, positive down
  legs: 1,                                       // leg length out of the shell: 0 tucked in
  stride: 0,                                     // walking: how far the legs swing
  eyes: { size: 1, lidTop: [0.25, 0.25], lidBot: [0, 0], closed: null, glint: 1 },
  mouth: { smile: 0.3 },
  blush: 0.25,
};

const POSE = {
  walk: { stride: 1 },
  rest: { neck: 0.55, legs: 0.45, nod: 6 },
  alert: { neck: 1.25, nod: -18, eyes: { size: 1.15, lidTop: [0, 0] } },
  tucked: { neck: 0, legs: 0, blush: 0 },
};

const EXPR = {
  calm: { add: {} },
  curious: { eyes: { size: 1.2, lidTop: [0, 0], glint: 1.2 }, mouth: { smile: 0.1 }, add: { nod: -8 } },
  pleased: { eyes: { closed: 'happy' }, mouth: { smile: 1.2 }, blush: 0.9, add: { nod: 4 } },
  surprised: { eyes: { size: 1.35, lidTop: [0, 0], glint: 1.3 }, mouth: { smile: -0.6 }, blush: 0, add: { nod: -12 } },
};

// The shell's outline, right-facing: a high dome over a flat underside, front to the right.
const DOME = [[-31, -9], [-30, -16], [-26, -24], [-19, -31], [-9, -35], [2, -36], [12, -33], [21, -27], [27, -19], [30, -11], [29, -8], [-29, -7.5]];
const SHELL_C = [0, -20];
const NECK_ROOT = [24, -13];
// The plates: a lighter one on top, framed by four darker ones, and the rim below.
const PLATES = [
  { name: 'plate:top', c: [1, -27.5], r: 7.2, light: true },
  { name: 'plate:back', c: [-15, -21], r: 7.4 },
  { name: 'plate:front', c: [16, -21], r: 7 },
  { name: 'plate:lowBack', c: [-6, -13.6], r: 6.2 },
  { name: 'plate:lowFront', c: [8, -13.6], r: 6 },
];

function resolve(o) {
  const { pose = 'walk', expr = 'calm' } = o;
  if (!POSES.includes(pose)) throw new Error(`tortoise: unknown pose "${pose}"`);
  if (!EXPRESSIONS.includes(expr)) throw new Error(`tortoise: unknown expression "${expr}"`);
  const { add, ...ex } = EXPR[expr];
  const tweaks = {};
  for (const k of Object.keys(BASE)) if (o[k] !== undefined) tweaks[k] = o[k];
  const P = layer(addInto(layer(BASE, POSE[pose], ex), add), tweaks);
  P.look = o.look || [0, 0];
  P.phase = ((o.phase ?? 0) % 4 + 4) % 4;
  return P;
}

export function tortoise(o = {}) {
  const { facing = 'right', view = 'side', squash = 1, wade = 0 } = o;
  if (!VIEWS.includes(view)) throw new Error(`tortoise: unknown view "${view}"`);
  const P = resolve(o);
  const left = facing === 'left';
  const parts = [];

  // legs: the far pair first, a shade darker, then the near pair over the shell's rim
  const swing = (i) => P.stride * 5 * Math.sin(((P.phase + i * 2 + (i > 1 ? 1 : 0)) / 4) * 2 * Math.PI);
  const leg = (name, root, i, far) => {
    const L = 8.5 * P.legs;
    const foot = [root[0] + swing(i), root[1] + L];
    const lift = P.stride > 0 && swing(i) > 2.5 ? 1.6 : 0;
    const line = [root, [root[0] + swing(i) * 0.5, root[1] + L * 0.55], [foot[0], foot[1] - lift]];
    return { name, group: 'legs', pts: tube(line, (u) => 4.4 - 0.4 * u, { per: 3, cap: 4, flatEnd: true }), fill: far ? mix(C.skin, '#3a3a20', 0.18) : C.skin, material: 'skin', far: far ? 1 : 0 };
  };
  const yLeg = -9 + 8.5 * (1 - P.legs) * 0.9;
  if (P.legs > 0.05) parts.push(leg('legFarBack', [-14, yLeg], 0, true), leg('legFarFront', [15, yLeg], 1, true));

  // tail: a short point at the back
  parts.push({ name: 'tail', pts: [[-28, -10], [-35, -8.4], [-28, -7.6]], fill: C.skin, material: 'skin' });

  // neck and head, turned about the neck's root
  const out = P.neck;
  const nodPt = (p) => applyPt(mRotate(P.nod, NECK_ROOT[0], NECK_ROOT[1]), p);
  const head = nodPt([NECK_ROOT[0] + 4 + 10 * out, -15.5 - 2 * Math.max(0, out - 1)]);
  if (out > 0.05) {
    parts.push({ name: 'neck', pts: tube([[NECK_ROOT[0] - 3, NECK_ROOT[1]], nodPt([NECK_ROOT[0] + 4 * out, -13.6]), [head[0] - 3, head[1] + 1]], (u) => 6.6 - 1.2 * u, { per: 3, cap: 3 }), fill: C.skin, material: 'skin' });
    parts.push({ name: 'head', pts: blob(head[0], head[1], 6.4, { n: 16, rx: 1.18, ry: 0.92 }), fill: C.skin, material: 'skin', light: 0.5 });
  }

  // shell: the dome, its plates, and the pale rim, drawn over the neck's root and the far legs
  parts.push({ name: 'shell', pts: DOME, fill: C.shell, material: 'shell', light: 0.7 });
  for (const pl of PLATES) parts.push({ name: pl.name, pts: blob(pl.c[0], pl.c[1], pl.r, { n: 6, start: -90, rx: 1.15, ry: 0.86 }), fill: pl.light ? C.plateLight : C.plate, clip: 'shell', material: 'shell', width: 0.8 });
  // a growth ring inside the lighter top plate
  const tp = PLATES[0];
  parts.push({ name: 'plate:top:ring', kind: 'line', pts: blob(tp.c[0], tp.c[1] + 0.4, tp.r * 0.55, { n: 6, start: -90, rx: 1.15, ry: 0.86 }).concat([blob(tp.c[0], tp.c[1] + 0.4, tp.r * 0.55, { n: 6, start: -90, rx: 1.15, ry: 0.86 })[0]]), color: PLATE_LINE, width: 0.6, taper: [0, 0], clip: 'plate:top', opacity: 0.7 });
  parts.push({ name: 'rim', pts: [[-31, -9], [-29, -12], [-18, -10.4], [0, -10], [18, -10.4], [29, -12], [30, -9], [29, -7.5], [-29, -7.5]], fill: C.rim, clip: 'shell', material: 'shell' });
  parts.push({ name: 'rim:line', kind: 'line', pts: [[-29, -11.4], [-12, -10.2], [6, -10], [22, -10.6], [29, -11.6]], color: PLATE_LINE, width: 0.8, taper: [0.2, 0.2], clip: 'shell' });

  // the near legs, in front of the rim
  if (P.legs > 0.05) parts.push(leg('legNearBack', [-9, yLeg + 0.6], 2, false), leg('legNearFront', [20, yLeg + 0.6], 3, false));

  // face
  const anchors = { shell: SHELL_C, top: PLATES[0].c };
  if (out > 0.05) {
    const E = P.eyes;
    const lk = [clamp(left ? -P.look[0] : P.look[0], -1, 1) * 0.6, clamp(P.look[1], -1, 1) * 0.5];
    const eye = [head[0] + 2.2 + lk[0], head[1] - 1.6 + lk[1]];
    parts.push(...beadEye({ name: 'eye', cx: eye[0], cy: eye[1], rx: 1.7 * E.size, ry: 1.9 * E.size, inner: 1, lidTop: E.lidTop, lidBot: E.lidBot, closed: E.closed, color: C.eye, glint: E.glint, glintAt: [left ? 0.3 : -0.3, -0.36], lidColor: LINE, lineWidth: 0.7, clip: 'head' }));
    const sm = P.mouth.smile;
    parts.push({ name: 'mouth', kind: 'line', pts: [[head[0] + 2.4, head[1] + 2.2 + 0.2 * sm], [head[0] + 5, head[1] + 2.6 + 0.5 * sm], [head[0] + 7.2, head[1] + 1.6 - 0.2 * sm]], color: LINE, width: 0.8, taper: [0.4, 0.4], clip: 'head' });
    if (P.blush > 0) parts.push({ name: 'cheek', pts: blob(head[0] + 1.2, head[1] + 1.6, 1.8, { n: 9, ry: 0.7 }), fill: '#e9a184', clip: 'head', shade: 0, opacity: 0.5 * clamp(P.blush) });
    anchors.head = head;
  }

  // tucked in, the shell's flat underside rests on the ground
  const drop = P.legs > 0.05 ? 0 : 7.5;
  let partsOut = squashParts(drop ? xf(parts, [1, 0, 0, 1, 0, drop]) : parts, squash, [0, 0]);
  let anch = Object.fromEntries(Object.entries(anchors).map(([k, v]) => [k, [v[0], v[1] + drop]]));
  if (left) { partsOut = mirrorX(partsOut); anch = Object.fromEntries(Object.entries(anch).map(([k, v]) => [k, [-v[0], v[1]]])); }
  let fig = figure('tortoise', partsOut, { anchors: anch, contact: { cx: 0, cy: 0, rx: 30, ry: 2.8 }, pose: o.pose || 'walk', expr: o.expr || 'calm', facing });
  if (wade > 0) fig = wadeCut(fig, wade);
  return fig;
}

export default tortoise;
