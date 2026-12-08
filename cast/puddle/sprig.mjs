// Sprig the house sparrow: a small round ball of a bird, grey crown and cheeks,
// chestnut back and wings, a little black bib, and one scruffy feather on his
// right wing that sticks up past the line of his back in every drawing. Cast units (scale.mjs): about 84
// high. Ground point between the feet.
//
//   sprig({ pose, expr, facing, look, squash, wade, ...tweaks }) -> figure
//
//   pose    one of POSES: perch, flutter (coming down, wings in a whirl), bathe (wings spread low), flap (wings beating hard)
//   expr    one of EXPRESSIONS: chirpy, sad (feathers flat), fluffed (a sad round ball), shouting
//   facing  'right' (default) | 'left', handled here so the catchlights stay toward the light
//   tweaks  any parameter of BASE overrides the presets
import { figure } from '../../src/figure.mjs';
import { mix } from '../../src/core/color.mjs';
import { applyPt, apply, mRotate, rad } from '../../src/core/geom.mjs';
import { blob, bump, leaf, aim, tube, clamp } from '../../src/rig/shapes.mjs';
import { beadEye, brow } from '../../src/rig/eyes.mjs';
import { limb, wing } from '../../src/rig/limbs.mjs';
import { layer, addInto, xf, mirrorX, squashParts, frame, wadeCut } from '../../src/rig/pose.mjs';
import { PALETTE } from './scale.mjs';

const C = PALETTE.sprig;

export const POSES = ['perch', 'flutter', 'bathe', 'flap'];
export const EXPRESSIONS = ['chirpy', 'sad', 'fluffed', 'shouting'];
export const VIEWS = ['three-quarter'];

// Angles in degrees on screen for a right-facing bird: 0 forward, 90 down, 180 back, -90 up.
const BASE = {
  lift: 0, lean: 0, stretch: 1,
  fluff: 0,                                             // 0 sleek .. 1 puffed into a ball; negative flattens the feathers
  head: { dx: 0, dy: 0, tilt: 0 },                      // tilt + lowers the beak
  wingNear: { a: 142, len: 1, bend: 10, spread: 0, echo: null },   // spread 0 folded .. 1 open; echo: a second, fainter wing at this angle
  wingFar: { a: 30, len: 0, bend: -10, spread: 1, echo: null },    // len 0: hidden behind the body
  tail: { a: -158 },
  legs: { tuck: 0 },                                    // 1 draws the feet up in flight
  eye: { size: 1, lidTop: [0.06, 0.06], lidBot: [0, 0], closed: null, glint: 1 },
  brow: { tilt: 0, raise: 0 },
  beak: { open: 0.12 },
  contact: 1,
};

const POSE = {
  perch: {},
  flutter: { lift: 46, lean: -16, wingNear: { a: -128, len: 1.25, bend: 16, spread: 1, echo: -176 }, wingFar: { a: -58, len: 1.2, bend: -16, echo: -8 }, tail: { a: -196 }, legs: { tuck: 0.6 }, head: { tilt: 8 }, contact: 0.5 },
  bathe: { lean: 8, stretch: 0.92, wingNear: { a: 176, len: 1.3, bend: -14, spread: 1 }, wingFar: { a: -6, len: 1.25, bend: 14 }, tail: { a: -132 }, head: { tilt: -14, dx: -2 }, beak: { open: 0.5 } },
  flap: { lean: -8, stretch: 1.05, wingNear: { a: -118, len: 1.35, bend: 18, spread: 1 }, wingFar: { a: -46, len: 1.3, bend: -20 }, tail: { a: -140 }, head: { tilt: -6 } },
};

const EXPR = {
  chirpy: {},
  sad: { fluff: -0.6, add: { lean: 7, head: { tilt: 20, dy: 4, dx: 1 } }, eye: { lidTop: [0.46, 0.16] }, brow: { tilt: 24, raise: 0.5 }, beak: { open: 0 }, tail: { a: -208 }, wingNear: { a: 128, len: 1.06, bend: 0, spread: 0 } },
  fluffed: { fluff: 1, add: { head: { dy: 9, dx: -3, tilt: 12 } }, eye: { lidTop: [0.5, 0.36], lidBot: [0.1, 0.1] }, brow: { tilt: 22, raise: 0 }, beak: { open: 0 }, tail: { a: -186 } },
  shouting: { add: { lean: 10, head: { tilt: -16, dx: 3 } }, eye: { closed: 'tight' }, brow: { tilt: -26, raise: -0.6 }, beak: { open: 1 }, tail: { a: -124 }, wingNear: { a: 176, len: 1.05, bend: 14, spread: 0.6 } },
};

function resolve(o) {
  const { pose = 'perch', expr = 'chirpy' } = o;
  if (!POSES.includes(pose)) throw new Error(`sprig: unknown pose "${pose}"`);
  if (!EXPRESSIONS.includes(expr)) throw new Error(`sprig: unknown expression "${expr}"`);
  const { add, ...ex } = EXPR[expr];
  // with the wings out, the wings and tail belong to the pose
  if (pose !== 'perch') { delete ex.wingNear; delete ex.tail; }
  const tweaks = {};
  for (const k of Object.keys(BASE)) if (o[k] !== undefined) tweaks[k] = o[k];
  const P = layer(addInto(layer(BASE, POSE[pose], ex), add), tweaks);
  P.look = o.look || [0, 0];
  return P;
}

export function sprig(o = {}) {
  const { facing = 'right', view = 'three-quarter', squash = 1, wade = 0 } = o;
  if (!VIEWS.includes(view)) throw new Error(`sprig: unknown view "${view}"`);
  const P = resolve(o);
  const left = facing === 'left';
  const lk = [clamp(left ? -P.look[0] : P.look[0], -1, 1), clamp(P.look[1], -1, 1)];
  const fl = P.fluff, puff = Math.max(0, fl), flat = Math.max(0, -fl);
  const Mb = frame({ pivot: [0, -10], stretch: P.stretch * (1 + 0.07 * flat), lean: P.lean, lift: P.lift });
  const B = (pt) => applyPt(Mb, pt);
  const parts = [];
  const scallop = (n) => (d) => 1 + puff * 0.03 * Math.cos(rad(d * n));

  // tail
  const tailRoot = [-20 - 4 * puff, -27];
  const tl = leaf(31, 13, { belly: 0.62, base: 0.6, tip: 0.85 });
  parts.push({ name: 'tail', pts: apply(Mb, aim(tl, tailRoot, P.tail.a)), fill: mix(C.back, C.streak, 0.45), material: 'fluff' });
  parts.push({ name: 'tail:notch', kind: 'line', pts: apply(Mb, aim([[14, 0], [31, 0]], tailRoot, P.tail.a)), color: C.streak, width: 1, taper: [0.2, 1], clip: 'tail' });

  // far wing (only when it is out)
  const wingParts = (name, w, root, far, echo) => {
    if (w.len <= 0) return [];
    const a = echo ?? w.a;
    const yDir = [Math.cos(rad(a + 90)), Math.sin(rad(a + 90))];
    const want = far ? yDir[0] * 0.5 + yDir[1] : -yDir[0] + yDir[1] * 0.6;
    const L = 33 * w.len, wd = (15 + 9 * w.spread) * (1 - 0.12 * flat);
    const g = wing({ root, deg: a, len: L, width: wd, bend: w.bend, flip: want < 0, feathers: w.spread > 0.5 ? 3 : 2 });
    const nm = echo != null ? name + ':echo' : name;
    const out = [];
    out.push({ name: nm, pts: apply(Mb, g.pts), fill: C.back, material: 'fluff', far: far ? 1 : 0, opacity: echo != null ? 0.45 : 1 });
    if (echo == null) {
      const barAt = aim([[L * 0.3, 0]], root, a)[0];
      out.push({ name: nm + ':bar', pts: apply(Mb, blob(barAt[0], barAt[1], wd * 0.62, { n: 10, rx: 0.3, rot: a + 8 })), fill: C.bar, clip: nm, shade: 0 });
      g.notches.forEach((n, i) => out.push({ name: `${nm}:notch${i}`, kind: 'line', pts: apply(Mb, n), color: C.streak, width: 1.1, taper: [0.9, 0.2], clip: nm }));
      out.push({ name: nm + ':streak', kind: 'line', pts: apply(Mb, aim([[L * 0.42, wd * 0.08], [L * 0.62, wd * 0.12], [L * 0.8, wd * 0.1]], root, a + w.bend * 0.4)), color: C.streak, width: 1.2, taper: [0.3, 0.3], clip: nm });
    }
    return out;
  };
  // the scruffy feather on his RIGHT wing: it sticks up and out, high enough to break the line of his back
  // from either side. Facing right his right wing is the near one; facing left it is the far one, and the
  // feather rises from behind his back.
  const rightNear = !left;
  const RW = rightNear ? P.wingNear : P.wingFar;
  let sAt = [-11 - 3 * puff, -55 - 5 * puff], sDir = -120;
  if (RW.len > 0 && RW.spread > 0.5) {
    const L = 33 * RW.len, up = (d) => -Math.sin(rad(d));
    sAt = aim([[L * 0.52, 0]], rightNear ? [-6, -50] : [15, -48], RW.a + RW.bend * 0.3)[0];
    sDir = up(RW.a + 78) > up(RW.a - 78) ? RW.a + 78 : RW.a - 78;
  }
  const scruff = [
    { name: 'scruff', pts: apply(Mb, aim(leaf(23, 8, { belly: 0.56, base: 0.45, tip: 0.3 }), sAt, sDir)), fill: mix(C.back, '#ecd2a8', 0.34), material: 'fluff' },
    { name: 'scruff:rib', kind: 'line', pts: apply(Mb, aim([[2, 0], [20, 0]], sAt, sDir)), color: C.streak, width: 0.9, taper: [0.2, 0.6], clip: 'scruff' },
    { name: 'scruff:barb', kind: 'line', pts: apply(Mb, aim([[9, 0], [13, -2.6]], sAt, sDir)), color: C.streak, width: 0.7, taper: [0.2, 0.8], clip: 'scruff' },
  ];
  if (P.wingFar.echo != null) parts.push(...wingParts('wingFar', P.wingFar, [15, -48], true, P.wingFar.echo));
  parts.push(...wingParts('wingFar', P.wingFar, [15, -48], true));
  if (!rightNear) parts.push(...scruff);

  // legs and feet
  const tuck = P.legs.tuck;
  const leg = (name, hipX, footX, footY, far) => {
    const hip = B([hipX, -11]);
    const foot = P.lift > 0 ? B([footX - 6 * tuck, footY + 9 - 5 * tuck]) : [footX, footY];
    const toe = (deg, len) => tube([foot, [foot[0] + len * Math.cos(rad(deg)), foot[1] + len * Math.sin(rad(deg)) * 0.5]], (u) => 2.3 - 1.1 * u, { per: 3, cap: 3 });
    const grp = { group: name, fill: C.leg, material: 'skin', far: far ? 1 : 0 };
    const curl = P.lift > 0 ? 40 : 0;
    return [
      { name, ...grp, pts: limb([hip, [(hip[0] + foot[0]) / 2 - 1, (hip[1] + foot[1]) / 2], foot], [3, 2.6, 2.4], { per: 3 }) },
      { name: name + ':toeA', ...grp, pts: toe(-14 + curl, 9) }, { name: name + ':toeB', ...grp, pts: toe(18 + curl, 8.5) }, { name: name + ':toeC', ...grp, pts: toe(172 - curl, 5.5) },
    ];
  };
  parts.push(...leg('legFar', 7, 9, -2, true), ...leg('legNear', -3, -4, 0, false));

  // body, back, head: one silhouette
  const br = 26 * (1 + 0.2 * puff) * (1 - 0.06 * flat);
  const bodyC = [0, -36 - 3 * puff];
  parts.push({ name: 'body', pts: apply(Mb, blob(bodyC[0], bodyC[1], br, { n: 22, rx: 1.06, ry: 1 - 0.02 * puff, rot: -18, radius: (d) => scallop(11)(d) + bump(d, 20, 60, 0.05) })), fill: C.belly, material: 'fluff', light: 0.5 });
  const hcL = [12 + P.head.dx - 3 * puff, -62 + P.head.dy + 2 * flat];
  const hc = B(hcL);
  const Mh = mRotate(P.head.tilt, hc[0], hc[1]);
  const H = (x, y) => applyPt(Mh, [hc[0] + x, hc[1] + y]);
  const hr = 19 * (1 + 0.08 * puff) * (1 - 0.05 * flat);
  parts.push({ name: 'head', group: 'body', pts: blob(hc[0], hc[1], hr, { n: 18, rx: 1.04, radius: scallop(9) }), fill: C.grey, material: 'fluff', light: 0.6 });
  parts.push({ name: 'back', pts: apply(Mb, blob(-17, -45 - 3 * puff, br * 1.05, { n: 12, rx: 0.95, ry: 1.1, rot: -24 })), fill: C.back, clip: 'body', material: 'fluff' });
  [[-17, -52, 7, 62], [-21, -40, 6, 70], [-10, -58, 5, 52]].forEach(([x, y, l, a], i) => parts.push({ name: `streak${i}`, kind: 'line', pts: apply(Mb, aim([[0, 0], [l, 0.6], [l * 2, 0]], [x, y], a)), color: C.streak, width: 1.5, taper: [0.2, 0.2], clip: 'body' }));
  parts.push({ name: 'bibChest', pts: apply(Mb, blob(hcL[0] + 7, hcL[1] + 17, 5.6 * (1 + 0.15 * puff), { n: 10, rx: 0.95, ry: 1.05 })), fill: C.bib, clip: 'body', shade: 0 });
  parts.push({ name: 'crown', pts: xf([{ pts: blob(hc[0] - 3, hc[1] - hr * 0.72, hr * 0.92, { n: 12, rx: 1.12, ry: 0.62, rot: -8 }) }], Mh)[0].pts, fill: C.crown, clip: 'head', material: 'fluff' });
  parts.push({ name: 'nape', pts: xf([{ pts: blob(hc[0] - hr * 0.78, hc[1] + 1, hr * 0.5, { n: 10, rx: 1.1, ry: 1.25, rot: 16 }) }], Mh)[0].pts, fill: C.back, clip: 'head', material: 'fluff' });
  parts.push({ name: 'cheek', pts: blob(...H(-1, 5.5), hr * 0.44, { n: 10, rx: 1.15, ry: 0.9 }), fill: mix(C.grey, '#ffffff', 0.5), clip: 'head', shade: 0 });
  parts.push({ name: 'bib', pts: blob(...H(hr * 0.66, hr * 0.6), hr * 0.3, { n: 10, rx: 0.9, ry: 1.1 }), fill: C.bib, clip: 'head', shade: 0 });

  // near wing with the scruffy feather
  if (P.wingNear.echo != null) parts.push(...wingParts('wingNear', P.wingNear, [-6, -50], false, P.wingNear.echo));
  parts.push(...wingParts('wingNear', P.wingNear, [-6 - 2 * puff, -50], false));
  if (rightNear) parts.push(...scruff);

  // beak
  const bo = P.beak.open;
  const upper = [H(hr * 0.86, -4.6), H(hr * 1.2, -4.4 - bo * 2), H(hr * 1.66, -0.6 - bo * 4.5), H(hr * 1.16, 1.2 - bo * 1.5), H(hr * 0.84, 1.6)];
  const lower = [H(hr * 0.84, 0.6), H(hr * 1.14, 1.4 + bo * 3), H(hr * 1.5, 1 + bo * 8.5), H(hr * 1.14, 4.2 + bo * 5), H(hr * 0.82, 4.6)];
  if (bo > 0.3) parts.push({ name: 'mouth', pts: [H(hr * 0.9, -0.5), H(hr * 1.56, -0.8 - bo * 4), H(hr * 1.44, 1 + bo * 8), H(hr * 0.9, 3.2)], fill: '#b8474a', width: 0, shade: 0, group: 'beakLower' });
  parts.push({ name: 'beakLower', pts: lower, smooth: 0.55, fill: mix(C.beak, '#000000', 0.15), material: 'skin' });
  parts.push({ name: 'beak', pts: upper, smooth: 0.55, fill: C.beak, material: 'skin', light: 0.4 });

  // eye and brow
  const E = P.eye;
  const ec = H(hr * 0.36 + lk[0] * 1, -3.4 + lk[1] * 0.9);
  parts.push(...beadEye({ name: 'eye', cx: ec[0], cy: ec[1], rx: 3.3 * E.size, ry: 4 * E.size, rot: P.head.tilt, inner: 1, lidTop: E.lidTop, lidBot: E.lidBot, closed: E.closed, color: C.eye, glint: E.glint, glintAt: [left ? 0.3 : -0.3, -0.36], lidColor: C.streak, clip: 'head' }));
  parts.push(brow({ name: 'brow', cx: ec[0] - 0.3, cy: ec[1] - 6.2 - P.brow.raise, len: 6.4, tilt: P.brow.tilt, inner: 1, rot: P.head.tilt, color: C.streak, width: 1.4, clip: 'head' }));

  let out = squashParts(parts, squash, [0, 0]);
  let anchors = { head: hc, beak: H(hr * 1.6, 0), feet: [2, 0] };
  if (left) { out = mirrorX(out); anchors = Object.fromEntries(Object.entries(anchors).map(([k, v]) => [k, [-v[0], v[1]]])); }
  let fig = figure('sprig', out, { anchors, contact: { cx: 0, cy: 0, rx: 24 * P.contact * (1 - clamp(P.lift / 160)), ry: 4 * P.contact }, pose: o.pose || 'perch', expr: o.expr || 'chirpy', facing });
  if (wade > 0) fig = wadeCut(fig, wade);
  return fig;
}

export default sprig;
