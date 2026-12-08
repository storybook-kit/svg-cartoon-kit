// Clementine the garden snail: a soft creamy-grey body with two long
// eye-stalks, a round spiral shell in apricot and cream bands, and a tiny
// white daisy stuck to the top of the shell in every drawing. Cast units
// (scale.mjs): her shell is 31 across. Ground point under her middle.
//
//   clementine({ pose, expr, facing, look, squash, wade, ...tweaks }) -> figure
//
//   pose    one of POSES: glide, rest, alert (eye-stalks up), skyward (head tilted up), waterward (head
//           tilted down), leaf (at rest on a fallen apple leaf about twice her length, afloat; the
//           ground point is the waterline)
//   expr    one of EXPRESSIONS: calm, kind, pleased
//   facing  'right' (default) | 'left', handled here so the catchlights stay toward the light and the
//           shell's spiral winds the same way on the page
//   tweaks  any parameter of BASE overrides the presets
import { figure } from '../../src/figure.mjs';
import { mix } from '../../src/core/color.mjs';
import { applyPt, mRotate, rad } from '../../src/core/geom.mjs';
import { blob, curve, tube, sway, leaf, clamp } from '../../src/rig/shapes.mjs';
import { beadEye } from '../../src/rig/eyes.mjs';
import { layer, addInto, xf, mirrorX, squashParts, wadeCut } from '../../src/rig/pose.mjs';
import { PALETTE } from './scale.mjs';

const C = PALETTE.clementine;
const LINE = mix(C.body, '#4a3f33', 0.6);
const SHELL_LINE = mix(C.band, '#7a3b12', 0.5);

export const POSES = ['glide', 'rest', 'alert', 'skyward', 'waterward', 'leaf'];
export const EXPRESSIONS = ['calm', 'kind', 'pleased'];
export const VIEWS = ['three-quarter'];

const BASE = {
  reach: 1,                                             // how far the body stretches out of the shell
  nod: 0,                                               // head and neck: negative tilts up, positive down
  stalks: { a: 0, len: 1, spread: 16, bend: 10 },       // a: degrees added to both stalks (negative leans them back)
  eyes: { size: 1, lidTop: [0.5, 0.5], lidBot: [0, 0], closed: null, glint: 1 },
  mouth: { smile: 0.35 },
  blush: 0.3,
  leaf: false, lift: 0, contact: 1,
};

const POSE = {
  glide: { reach: 1.06, nod: 4, stalks: { a: 14, spread: 14 } },
  rest: { reach: 0.84, nod: 2, stalks: { a: -6, len: 0.86, bend: 22 } },
  alert: { reach: 0.96, nod: -12, stalks: { a: -6, len: 1.28, spread: 10, bend: 2 } },
  skyward: { reach: 1, nod: -30, stalks: { a: 10, len: 1.1, spread: 20, bend: -8 } },
  waterward: { reach: 1, nod: 28, stalks: { a: 34, len: 0.92, spread: 12, bend: 26 } },
  leaf: { reach: 0.84, nod: 12, stalks: { a: 8, len: 0.95, bend: 18 }, leaf: true, lift: 2.4, contact: 0 },
};

const EXPR = {
  // calm: half-closed eyes, a small smile, stalks at ease. kind: wide warm eyes, a big smile, leaning in.
  calm: { add: { stalks: { a: -8, bend: 8 } } },
  kind: { eyes: { size: 1.25, lidTop: [0, 0.06], glint: 1.25 }, mouth: { smile: 1.5 }, blush: 1, add: { nod: 9, reach: 0.05, stalks: { a: 16, spread: 10, len: 0.08 } } },
  pleased: { eyes: { closed: 'happy' }, mouth: { smile: 1.3 }, blush: 1, add: { nod: -5, stalks: { a: -6 } } },
};

// Body outline for a right-facing snail: [x, y, how much the point follows the head's nod].
const BODY = [[-33, -0.8, 0], [-24, -5.2, 0], [-10, -9, 0], [4, -11, 0.15], [11, -16.5, 0.7], [14, -24, 1], [19, -27.2, 1], [24.6, -25.2, 1], [27.6, -20, 1], [26, -14.2, 1], [21.5, -8.8, 0.6], [23, -4, 0.15], [21.4, -0.8, 0], [5, 0, 0], [-15, 0, 0], [-28, 0, 0]];
const NECK = [12, -9];

function resolve(o) {
  const { pose = 'glide', expr = 'calm' } = o;
  if (!POSES.includes(pose)) throw new Error(`clementine: unknown pose "${pose}"`);
  if (!EXPRESSIONS.includes(expr)) throw new Error(`clementine: unknown expression "${expr}"`);
  const { add, ...ex } = EXPR[expr];
  const tweaks = {};
  for (const k of Object.keys(BASE)) if (o[k] !== undefined) tweaks[k] = o[k];
  const P = layer(addInto(layer(BASE, POSE[pose], ex), add), tweaks);
  P.look = o.look || [0, 0];
  return P;
}

export function clementine(o = {}) {
  const { facing = 'right', view = 'three-quarter', squash = 1, wade = 0 } = o;
  if (!VIEWS.includes(view)) throw new Error(`clementine: unknown view "${view}"`);
  const P = resolve(o);
  const left = facing === 'left';
  const chir = left ? -1 : 1;
  const sc = [-5, -21.5];                       // shell centre: the body stretches about it
  const stretchX = (x) => sc[0] + (x - sc[0]) * P.reach;
  const nodPt = ([x, y], w = 1) => applyPt(mRotate(P.nod * w, NECK[0], NECK[1]), [x, y]);
  const place = ([x, y], w = 1) => { const q = nodPt([x, y], w); return [stretchX(q[0]), q[1] - P.lift]; };
  const parts = [];

  if (P.leaf) {
    // a fallen apple leaf, about twice her length, lying flat on the water: stalk behind her, tip ahead
    const lf = leaf(136, 30, { belly: 0.4, base: 0.22, tip: 0.18, n: 9 }).map(([x, y]) => [x - 70 + (y < 0 ? 0 : 2), 1.2 + y * 0.42]);
    parts.push({ name: 'leaf:stalk', group: 'leaf', pts: tube([[-80, 0.6], [-74, 1.6], [-66, 1.4]], (u) => 2.4 - 0.6 * u, { per: 3, cap: 3 }), fill: mix(C.leaf, '#6b4a22', 0.5), material: 'leaf' });
    parts.push({ name: 'leaf', pts: lf, fill: C.leaf, material: 'leaf' });
    parts.push({ name: 'leaf:rib', kind: 'line', pts: [[-68, 1.4], [-10, 1.8], [64, 1.2]], color: mix(C.leaf, '#1f4a1c', 0.5), width: 1, taper: [0.1, 0.5], clip: 'leaf' });
    [-44, -18, 10, 36].forEach((x, i) => parts.push({ name: `leaf:vein${i}`, kind: 'line', pts: [[x, 1.7], [x + 9, -1.4], [x + 17, -3.6]], color: mix(C.leaf, '#1f4a1c', 0.4), width: 0.6, taper: [0.2, 0.8], clip: 'leaf' }));
  }

  // body, with the stalks, their bulbs and the lower feelers in one silhouette
  parts.push({ name: 'body', pts: BODY.map(([x, y, w]) => place([x, y], w)), fill: C.body, material: 'skin', light: 0.4 });
  const S = P.stalks;
  const stalk = (name, root, deg, len, far) => {
    const r0 = place(root);
    const a = rad(deg + S.a + P.nod * 0.8);
    const L = len * S.len;
    const line = sway(curve([r0, [r0[0] + L * 0.5 * Math.cos(a), r0[1] + L * 0.5 * Math.sin(a)], [r0[0] + L * Math.cos(a), r0[1] + L * Math.sin(a)]], 4), S.bend * (far ? 0.7 : 1), 1.4);
    const tip = line[line.length - 1];
    const E = P.eyes;
    const out = [
      { name, group: 'body', pts: tube(line, (u) => 3 - 0.9 * u, { per: 2, cap: 3 }), fill: C.body, material: 'skin', far: far ? 1 : 0 },
      { name: name + ':bulb', group: 'body', pts: blob(tip[0], tip[1], (far ? 2.9 : 3.3) * (0.7 + 0.3 * P.eyes.size), { n: 10 }), fill: C.body, material: 'skin', far: far ? 1 : 0 },
    ];
    const lk = [clamp(left ? -P.look[0] : P.look[0], -1, 1) * 0.5, clamp(P.look[1], -1, 1) * 0.5];
    out.push(...beadEye({ name: name + ':eye', cx: tip[0] + 0.5 + lk[0], cy: tip[1] - 0.1 + lk[1], rx: (far ? 1.9 : 2.2) * E.size, ry: (far ? 2.1 : 2.4) * E.size, inner: 1, lidTop: E.lidTop, lidBot: E.lidBot, closed: E.closed, color: C.eye, glint: E.glint, glintAt: [left ? 0.3 : -0.3, -0.36], lidColor: LINE, lineWidth: 0.8 }));
    return out;
  };
  const far = stalk('stalkFar', [22.6, -26.2], -66 + S.spread, 14, true);
  const near = stalk('stalkNear', [17.6, -26.6], -66 - S.spread * 0.4, 15.5, false);
  parts.push(...far.slice(0, 2), ...near.slice(0, 2));
  for (const [i, y] of [[0, -18.6], [1, -16]]) parts.push({ name: `feeler${i}`, group: 'body', pts: tube([place([27, y]), place([30.2 - i * 0.6, y + 0.6 + i])], (u) => 1.9 - 0.5 * u, { per: 3, cap: 3 }), fill: C.body, material: 'skin' });
  parts.push({ name: 'footLine', kind: 'line', pts: [[-27, -2.2], [-8, -2.9], [12, -2.6]].map((p) => [stretchX(p[0]), p[1] - P.lift]), color: LINE, width: 0.7, taper: [0.1, 0.1], clip: 'body', opacity: 0.6 });

  // face
  const sm = P.mouth.smile;
  parts.push({ name: 'mouth', kind: 'line', pts: [place([21.6 - 0.5 * sm, -15.4 - 0.9 * sm]), place([23.4, -14.2 + 0.3 * sm]), place([25.6, -14.4 + 0.2 * sm]), place([26.8, -15.9 - 0.4 * sm])], color: LINE, width: 0.9 + 0.15 * sm, taper: [0.5, 0.5], clip: 'body' });
  if (P.blush > 0) { const c = place([20.6, -18.2]); parts.push({ name: 'cheek', pts: blob(c[0], c[1], 2.3, { n: 9, ry: 0.72 }), fill: '#eea08c', clip: 'body', shade: 0, opacity: 0.55 * clamp(P.blush) }); }
  parts.push(...far.slice(2), ...near.slice(2));

  // shell: cream, with an apricot band that winds in to the middle
  const shellC = [sc[0], sc[1] - P.lift];
  const r = 15.5;
  parts.push({ name: 'shell', pts: blob(shellC[0], shellC[1], r, { n: 18, rx: 1.02, ry: 0.99 }), fill: C.shell, material: 'shell', light: 0.7 });
  const spiral = [];
  for (let i = 0; i <= 40; i++) { const t = i / 40, a = rad(80 - 800 * t * chir), rr = r * (0.84 - 0.74 * t ** 0.85); spiral.push([shellC[0] + chir * (rr * Math.cos(a)) * chir, shellC[1] + rr * Math.sin(a)]); }
  parts.push({ name: 'shell:band', pts: tube(spiral, (u) => 5.6 - 3.6 * u, { per: 1, cap: 3 }), fill: C.band, clip: 'shell', material: 'shell' });
  parts.push({ name: 'shell:lip', kind: 'line', pts: [[shellC[0] + 5, shellC[1] + r * 0.98], [shellC[0] + 11.5, shellC[1] + r * 0.62], [shellC[0] + 14.6, shellC[1] + r * 0.1]], color: SHELL_LINE, width: 1, taper: [0.2, 0.6], clip: 'shell' });

  // the daisy
  const dz = [shellC[0] - 2.5, shellC[1] - r - 1.2];
  parts.push({ name: 'daisy', pts: blob(dz[0], dz[1], 3.3, { n: 28, ry: 0.82, radius: (d) => 1 + 0.3 * Math.cos(rad(d * 7)) }), fill: C.daisy, material: 'leaf', width: 0.7 });
  parts.push({ name: 'daisy:eye', kind: 'mark', pts: blob(dz[0], dz[1], 1.15, { n: 8, ry: 0.82 }), fill: C.daisyEye });

  let out = squashParts(parts, squash, [0, 0]);
  let anchors = { head: place([21, -20]), shell: shellC, daisy: dz };
  if (left) { out = mirrorX(out); anchors = Object.fromEntries(Object.entries(anchors).map(([k, v]) => [k, [-v[0], v[1]]])); }
  let fig = figure('clementine', out, { anchors, contact: P.contact > 0 ? { cx: -3, cy: 0, rx: 30 * P.contact, ry: 2.6 * P.contact } : null, pose: o.pose || 'glide', expr: o.expr || 'calm', facing });
  if (wade > 0) fig = wadeCut(fig, wade);
  return fig;
}

export default clementine;
