// Fennel the frog: one low wide drop of a body, two big golden eyes on top, long
// folded back legs, and a tiny round leaf of duckweed centred on top of his head like a cap.
// Cast units (scale.mjs): he sits about 47 high. Ground point under his middle.
//
//   fennel({ pose, expr, facing, look, squash, wade, ...tweaks }) -> figure
//
//   pose    one of POSES: sit, hop (mid-air), slump
//   expr    one of EXPRESSIONS: a preset for lids, mouth, throat, arms and posture together
//   facing  'right' (default) | 'left', handled here so the catchlights stay toward the light
//   look    [x, y] each -1..1 in page directions: moves the pupils
//   tweaks  any parameter of BASE overrides the presets
import { figure } from '../../src/figure.mjs';
import { mix } from '../../src/core/color.mjs';
import { applyPt, apply } from '../../src/core/geom.mjs';
import { blob, bump, clamp } from '../../src/rig/shapes.mjs';
import { beadEye } from '../../src/rig/eyes.mjs';
import { limb } from '../../src/rig/limbs.mjs';
import { layer, addInto, mirrorX, squashParts, frame, wadeCut } from '../../src/rig/pose.mjs';
import { PALETTE } from './scale.mjs';

const C = PALETTE.fennel;
const LINE = mix(C.skin, '#1f3d12', 0.62);

export const POSES = ['sit', 'hop', 'slump'];
export const EXPRESSIONS = ['cheerful', 'sing', 'sad', 'stubborn', 'shouting', 'dismayed'];
export const VIEWS = ['three-quarter'];

// Points are in body space for a right-facing frog (x forward, y down); `rel`
// limbs follow the body into the air, the others stay planted on the ground.
const BASE = {
  lift: 0, tilt: 0, stretch: 1, chest: 0,               // tilt + lowers the nose
  armNear: { x: 13.5, y: -0.6, rel: false, elbow: 0 },  // hand; elbow pushes the elbow out
  armFar: { x: 22.5, y: -2, rel: false, elbow: 0 },
  legNear: { knee: [-2, -21], ankle: [-19, -3], toe: [-1, -0.8], rel: false },
  legFar: { knee: [5, -19], ankle: [-12, -5], toe: [7, -2.6], rel: false },
  eyes: { size: 1, lidTop: [0.07, 0.07], lidBot: [0, 0], closed: null, glint: 1 },
  mouth: { open: 0, smile: 0.9 },
  sac: 0,                                               // throat pouch, 0..1
  blush: 0.6, contact: 1,
};

const POSE = {
  sit: {},
  hop: { lift: 26, tilt: -24, stretch: 1.1, armNear: { x: 27, y: -6, rel: true }, armFar: { x: 31, y: -13, rel: true }, legNear: { knee: [-24, -4], ankle: [-41, 3], toe: [-58, 9], rel: true }, legFar: { knee: [-20, -10], ankle: [-38, -6], toe: [-54, -3], rel: true }, contact: 0.5 },
  slump: { stretch: 0.86, tilt: 9, armNear: { x: 11.5, y: -0.6 }, armFar: { x: 20, y: -2 }, legNear: { knee: [-4, -17], ankle: [-20, -3], toe: [-3, -0.8] } },
};

const EXPR = {
  cheerful: {},
  sing: { eyes: { closed: 'happy' }, mouth: { open: 1, smile: 1 }, sac: 1, add: { tilt: -14 }, chest: 0.6, armNear: { x: 16, y: -0.6, elbow: 2.5 }, blush: 1 },
  sad: { eyes: { lidTop: [0.5, 0.2] }, mouth: { smile: -0.8 }, add: { tilt: 5 }, stretchBy: 0.94, look: [0.2, 0.8], blush: 0.3 },
  stubborn: { eyes: { lidTop: [0.12, 0.5], lidBot: [0, 0.14] }, mouth: { smile: -0.9 }, chest: 1, add: { tilt: -11 }, armNear: { x: 9, y: -0.6, elbow: 4 }, armFar: { x: 25, y: -2, elbow: 3 }, blush: 0.3 },
  shouting: { eyes: { closed: 'tight' }, mouth: { open: 0.85, smile: -0.3 }, chest: 0.8, add: { tilt: -17 }, armNear: { x: 8, y: -0.6, elbow: 4 }, blush: 0.9 },
  dismayed: { eyes: { size: 1.14, lidTop: [0, 0], glint: 1.25 }, mouth: { open: 0.3, smile: -0.9 }, add: { tilt: 4 }, stretchBy: 0.95, look: [0.3, 0.7], blush: 0.3 },
};

const BODY = [[-6, -33.5], [8, -37.5], [20, -33], [25.2, -24.5], [23.2, -15], [14.5, -6], [6, -1], [-10, 0], [-22, -3.6], [-25.5, -13], [-18.5, -25.5]];
const CHEST = [[0, 0], [0, 0], [0, 0], [0.4, 0], [2.2, 0.4], [3.4, 0], [1.6, 0], [0, 0], [-0.6, 0], [-0.6, 0], [0, 0]];

function resolve(o) {
  const { pose = 'sit', expr = 'cheerful' } = o;
  if (!POSES.includes(pose)) throw new Error(`fennel: unknown pose "${pose}"`);
  if (!EXPRESSIONS.includes(expr)) throw new Error(`fennel: unknown expression "${expr}"`);
  const { add, look, stretchBy = 1, ...ex } = EXPR[expr];
  // in the air his limbs belong to the hop, whatever the expression
  if (pose === 'hop') { delete ex.armNear; delete ex.armFar; }
  const tweaks = {};
  for (const k of Object.keys(BASE)) if (o[k] !== undefined) tweaks[k] = o[k];
  let P = addInto(layer(BASE, POSE[pose], ex), add);
  P.stretch *= stretchBy;
  P = layer(P, tweaks);
  P.look = o.look || look || [0, 0];
  return P;
}

const pad = (x, y, r, deg = 0) => blob(x, y, r, { n: 12, rx: 1.45, ry: 0.8, rot: deg, radius: (d) => 1 + bump(d, 0, 30, 0.3) + bump(d, 44, 26, 0.26) + bump(d, 316, 26, 0.26) });

export function fennel(o = {}) {
  const { facing = 'right', view = 'three-quarter', squash = 1, wade = 0 } = o;
  if (!VIEWS.includes(view)) throw new Error(`fennel: unknown view "${view}"`);
  const P = resolve(o);
  const left = facing === 'left';
  const lk = [clamp(left ? -P.look[0] : P.look[0], -1, 1), clamp(P.look[1], -1, 1)];
  const Mb = frame({ pivot: [-2, -2], stretch: P.stretch, lean: P.tilt, lift: P.lift });
  const B = (pt) => applyPt(Mb, pt);
  const W = (L, pt) => (L.rel ? B(pt) : pt);
  const parts = [];

  const leg = (name, L, hip, far) => {
    const h = B(hip), k = W(L, L.knee), a = W(L, L.ankle), t = W(L, L.toe);
    const dir = (Math.atan2(t[1] - a[1], t[0] - a[0]) * 180) / Math.PI;
    return [
      { name, pts: limb([h, k, a], [10.5, 8, 4.6], { per: 5 }), fill: C.skin, material: 'skin', far: far ? 1 : 0 },
      { name: name + ':foot', group: name, pts: limb([a, [(a[0] + t[0]) / 2, (a[1] + t[1]) / 2 - 0.4], t], [4.4, 3.6, 3], { per: 3 }), fill: C.skin, material: 'skin', far: far ? 1 : 0 },
      { name: name + ':toes', group: name, pts: pad(t[0], t[1], 3, dir), fill: C.skin, material: 'skin', far: far ? 1 : 0 },
    ];
  };
  const arm = (name, A, shoulder, far) => {
    const s = B(shoulder), h = W(A, [A.x, A.y]);
    const e = [(s[0] + h[0]) / 2 - A.elbow, (s[1] + h[1]) / 2 - A.elbow * 0.3];
    const dir = A.rel ? (Math.atan2(h[1] - e[1], h[0] - e[0]) * 180) / Math.PI : 0;
    return [
      { name, pts: limb([s, e, h], [5.4, 4.2, 3.4], { per: 4 }), fill: C.skin, material: 'skin', far: far ? 1 : 0 },
      { name: name + ':hand', group: name, pts: pad(h[0] + 0.8, h[1] - 0.3, 2.5, dir), fill: C.skin, material: 'skin', far: far ? 1 : 0 },
    ];
  };
  parts.push(...leg('legFar', P.legFar, [-9, -9], true));
  parts.push(...arm('armFar', P.armFar, [19, -13], true));

  // body and eye domes: one silhouette
  const body = BODY.map((p, i) => [p[0] + CHEST[i][0] * P.chest, p[1] + CHEST[i][1] * P.chest]);
  parts.push({ name: 'body', pts: apply(Mb, body), fill: C.skin, material: 'skin', light: 0.5 });
  const eN = B([9, -39]), eF = B([19.2, -38]);
  parts.push({ name: 'eyeDomeFar', group: 'body', pts: blob(eF[0], eF[1], 6.4, { n: 12 }), fill: C.skin, material: 'skin' });
  parts.push({ name: 'eyeDomeNear', group: 'body', pts: blob(eN[0], eN[1], 7.6, { n: 12 }), fill: C.skin, material: 'skin' });
  parts.push({ name: 'belly', pts: apply(Mb, blob(14 + P.chest, -11, 14, { rx: 1.02, ry: 0.92, n: 12, rot: -30 })), fill: C.belly, clip: 'body', material: 'skin' });
  [[-12, -18, 3.7], [-4, -27, 2.7], [-18, -9, 2.9], [-9, -9.5, 1.7]].forEach(([x, y, r], i) => parts.push({ name: `spot${i}`, pts: apply(Mb, blob(x, y, r, { n: 9, rx: 1.15, rot: 20 * i })), fill: C.spot, clip: 'body', shade: 0 }));

  // mouth: a wide line along the side of the head, its corner under the eye
  const s = P.mouth.smile, op = P.mouth.open;
  const lipU = [[25.6, -20.2], [18.5, -19.4 + 3 * s], [10.5, -19.6 + 2.4 * s], [4.2, -19.6 - 2.6 * s]];
  if (op > 0.06) {
    const drop = [0.75, 1.1, 0.9, 0];
    const lipL = lipU.map(([x, y], i) => [x - (i === 0 ? 0.6 : 0), y + op * 10 * drop[i]]);
    parts.push({ name: 'mouth', pts: apply(Mb, lipU.concat(lipL.slice().reverse())), fill: '#6d2330', clip: 'body', shade: 0, width: 0 });
    parts.push({ name: 'tongue', pts: apply(Mb, blob(15, -12.5 + op * 3, 5.5, { rx: 1.4, ry: 0.7, n: 10 })), fill: '#f08a8e', clip: 'mouth', shade: 0 });
    parts.push({ name: 'mouthLine', kind: 'line', closed: true, pts: apply(Mb, lipU.concat(lipL.slice().reverse())), color: LINE, width: 1.1, clip: 'body' });
  } else {
    parts.push({ name: 'mouthLine', kind: 'line', pts: apply(Mb, lipU), color: LINE, width: 1.4, taper: [0.5, 0.6], clip: 'body' });
  }
  if (P.blush > 0) parts.push({ name: 'cheek', pts: apply(Mb, blob(6, -15.5, 3.4, { ry: 0.7, n: 10 })), fill: '#f2a56a', clip: 'body', shade: 0, opacity: 0.5 * clamp(P.blush) });
  parts.push({ name: 'nostril', kind: 'mark', pts: apply(Mb, blob(22.6, -27, 0.8, { n: 8, ry: 0.7 })), fill: LINE });
  if (P.sac > 0.05) parts.push({ name: 'sac', pts: apply(Mb, blob(20.5, -7.5, 9.5 * P.sac, { n: 12, rx: 1.05 })), fill: mix(C.belly, '#ffffff', 0.25), material: 'skin', light: 0.8 });

  parts.push(...leg('legNear', P.legNear, [-16, -9], false));
  parts.push(...arm('armNear', P.armNear, [10.5, -12.5], false));

  // eyes: gold discs cut by the lids, dark pupils inside them
  const E = P.eyes;
  for (const [nm, c, r] of [['eyeFar', eF, 4.7], ['eyeNear', eN, 5.8]]) {
    const far = nm === 'eyeFar';
    const cx = c[0] + (far ? 0.9 : 0.5), cy = c[1] - 0.4;
    if (E.closed) { parts.push(...beadEye({ name: nm, cx, cy, rx: r * 0.9, ry: r * 0.9, inner: 1, closed: E.closed, color: LINE, lineWidth: 1.2 })); continue; }
    const g = beadEye({ name: nm, cx, cy, rx: r * (far ? 0.86 : 1), ry: r, inner: 1, lidTop: E.lidTop, lidBot: E.lidBot, color: C.eye, glint: 0, lidColor: LINE, lineWidth: 1.3 });
    const pr = r * 0.5 * E.size;
    const pu = beadEye({ name: nm + ':pupil', cx: cx + lk[0] * r * 0.34, cy: cy + lk[1] * r * 0.3, rx: pr * (far ? 0.8 : 0.95), ry: pr * 1.18, color: C.pupil, glint: E.glint, glintAt: [left ? 0.3 : -0.3, -0.36], clip: nm });
    parts.push(g[0], ...pu, ...g.slice(1));
  }

  // the duckweed cap
  const cap = B([13.6, -46]);
  parts.push({ name: 'duckweed', pts: blob(cap[0], cap[1], 8.2, { n: 14, rx: 1, ry: 0.36, rot: -5 + P.tilt, radius: (d) => 1 - bump(d, 200, 22, 0.4) }), fill: C.duckweed, material: 'leaf' });
  parts.push({ name: 'duckweed:vein', kind: 'line', pts: [[cap[0] - 5, cap[1] + 0.5], [cap[0] + 0.4, cap[1] - 0.2], [cap[0] + 5.4, cap[1] - 0.6]], color: mix(C.duckweed, '#143a22', 0.5), width: 0.7, taper: [0.2, 0.2], clip: 'duckweed' });

  let out = squashParts(parts, squash, [0, 0]);
  let anchors = { head: B([15, -28]), mouth: B([24, -19]), cap };
  if (left) { out = mirrorX(out); anchors = Object.fromEntries(Object.entries(anchors).map(([k, v]) => [k, [-v[0], v[1]]])); }
  let fig = figure('fennel', out, { anchors, contact: { cx: 0, cy: 0, rx: 26 * P.contact * (1 - clamp(P.lift / 120)), ry: 3.6 * P.contact }, pose: o.pose || 'sit', expr: o.expr || 'cheerful', facing });
  if (wade > 0) fig = wadeCut(fig, wade);
  return fig;
}

export default fennel;
