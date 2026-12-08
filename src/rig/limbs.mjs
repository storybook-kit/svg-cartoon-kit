// Limbs, wings and feet: joint chains, two-bone reach, tapered limb shapes.
import { rad, dist } from '../core/geom.mjs';
import { tube, leaf, bendPts, aim, clamp } from './shapes.mjs';

// Joints of a chain: root, then one joint per [length, direction in degrees].
export function chain(root, segs) {
  const out = [root];
  let [x, y] = root;
  for (const [len, deg] of segs) { x += len * Math.cos(rad(deg)); y += len * Math.sin(rad(deg)); out.push([x, y]); }
  return out;
}

// Two-bone reach: the middle joint of a limb from root to target with bone
// lengths l1 and l2. `bend` +1 or -1 picks the side the joint bends to (+1
// turns clockwise on screen from the root-to-target line). A target out of
// reach stretches the bones so the foot still lands on it.
export function reach(root, target, l1, l2, bend = 1) {
  const full = dist(root, target);
  const k0 = full > (l1 + l2) * 0.985 ? full / ((l1 + l2) * 0.985) : 1;
  const a1 = l1 * k0, a2 = l2 * k0;
  const d = clamp(full, Math.abs(a1 - a2) + 1e-6, a1 + a2 - 1e-6);
  const a = Math.atan2(target[1] - root[1], target[0] - root[0]);
  const k = Math.acos(clamp((a1 * a1 + d * d - a2 * a2) / (2 * a1 * d), -1, 1));
  return [root[0] + a1 * Math.cos(a + bend * k), root[1] + a1 * Math.sin(a + bend * k)];
}

// A limb as one closed shape through its joints. widths: full width at each
// joint (interpolated between).
export function limb(joints, widths, opts = {}) {
  const n = joints.length - 1;
  const w = (u) => {
    const f = clamp(u) * n, i = Math.min(n - 1, Math.floor(f));
    return widths[i] + (widths[i + 1] - widths[i]) * (f - i);
  };
  return tube(joints, w, opts);
}

// A stubby wing or flipper: a leaf with scalloped feather ends, plus the
// notch lines between the feathers. Returns { pts, notches: [line, ...] }.
// deg is the direction from the root; bend curls it; flip mirrors it so the
// feather ends face the other way.
export function wing({ root, deg = 90, len = 24, width = 13, bend = 0, flip = false, feathers = 3 }) {
  const L = len, h = width;
  let o = [
    [0, -0.3 * h], [0.22 * L, -0.47 * h], [0.52 * L, -0.5 * h], [0.8 * L, -0.38 * h], [0.97 * L, -0.12 * h],
    [1.0 * L, 0.06 * h],
  ];
  let notches = [];
  if (feathers >= 3) {
    o = o.concat([[0.88 * L, 0.17 * h], [0.9 * L, 0.36 * h], [0.75 * L, 0.37 * h], [0.7 * L, 0.54 * h], [0.46 * L, 0.5 * h], [0.2 * L, 0.42 * h], [0, 0.28 * h]]);
    notches = [[[0.88 * L, 0.17 * h], [0.78 * L, 0.1 * h], [0.66 * L, 0.07 * h]], [[0.75 * L, 0.37 * h], [0.65 * L, 0.29 * h], [0.53 * L, 0.25 * h]]];
  } else {
    o = o.concat([[0.86 * L, 0.3 * h], [0.62 * L, 0.5 * h], [0.3 * L, 0.46 * h], [0, 0.28 * h]]);
    notches = [[[0.9 * L, 0.22 * h], [0.78 * L, 0.14 * h], [0.64 * L, 0.11 * h]]];
  }
  const f = flip ? -1 : 1;
  const map = (pts) => aim(bendPts(pts.map(([x, y]) => [x, y * f]), L, bend), root, deg);
  return { pts: map(o), notches: notches.map(map) };
}

// A webbed foot lying on the ground, seen from a little above. heading is the
// direction it points on the ground (0 screen right, 90 toward the viewer),
// flat the vertical squeeze of the ground plane, pitch a screen rotation about
// the heel (positive: toes down).
export function webFoot({ heel, len = 15, width = 13, heading = 0, flat = 0.55, pitch = 0 }) {
  const k = len / 16, v = width / 12.4;
  const fan = [[-2.6, -2.2], [3, -3.8], [9, -5.9], [14.4, -6.6], [13.2, -3], [16.2, 0], [13.2, 3], [14.4, 6.6], [9, 5.9], [3, 3.8], [-2.6, 2.2]];
  const ch = Math.cos(rad(heading)), sh = Math.sin(rad(heading));
  const f = flat + (0.9 - flat) * clamp(Math.abs(pitch) / 70);
  const cp = Math.cos(rad(pitch)), sp = Math.sin(rad(pitch));
  return fan.map(([u, w]) => {
    const x = u * k * ch - w * v * sh, y = (u * k * sh + w * v * ch) * f;
    return [heel[0] + x * cp - y * sp, heel[1] + x * sp + y * cp];
  });
}

export { leaf, bendPts, aim };
