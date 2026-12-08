// Bertram the pig: one big soft bean on four short legs, a broad kind face.
// Local units are the cast's (scale.mjs): his snout is as long as Juniper is
// tall. The ground point is under his middle, y up is negative.
//
//   bertram({ pose, expr, facing, view, look, squash, phase, wade, ...tweaks }) -> figure
//
//   pose    one of POSES. 'walk' takes phase 0..3
//   expr    one of EXPRESSIONS: a preset that drives lids, brows, mouth, ears, head, tail and posture together
//   facing  'left' (default) | 'right': where his face points. Handled here, never with
//           place({ flip }), because his marks are one-sided (see below)
//   view    'auto' (default) | 'side' | 'turned'
//   look    [x, y] each -1..1 in page directions; turns the head a little and the eyes more
//   squash  whole-figure squash and stretch about the ground point
//   wade    depth in cast units he stands in mud or water: cut at the surface, which becomes the ground point
//   tweaks  any pose parameter (see BASE) overrides the presets, e.g. { head: { dy: 40 }, tail: { wag: 20 } }.
//           Lengths in tweaks are rig units (0.8 of a cast unit); angles are degrees
//
// Left and right are his own. He has a heart-shaped mud patch on EACH flank, so one shows whichever way
// he faces; his LEFT ear stands up and his RIGHT ear flops over (so facing right, the flopped ear is the
// near one). On his back (roll) the heart is upside down, as he is.
//   view 'auto' / 'side'   a plain side view, body and face pointing the way he faces
//   view 'turned'          his body points the other way and he looks back over his shoulder
import { figure } from '../../src/figure.mjs';
import { mix } from '../../src/core/color.mjs';
import { applyPt, apply, mRotate, mChain, mTranslate, mSquash, mScale, rad, bbox, norm, sub } from '../../src/core/geom.mjs';
import { blob, bump, arc, curve, tube, sway, leaf, aim, bendPts, heart, clamp, inside } from '../../src/rig/shapes.mjs';
import { cam, lookTurn } from '../../src/rig/face.mjs';
import { beadEye, brow } from '../../src/rig/eyes.mjs';
import { limb, reach } from '../../src/rig/limbs.mjs';
import { layer, addInto, xf, mirrorX, squashParts, wadeCut } from '../../src/rig/pose.mjs';
import { PALETTE } from './scale.mjs';

const C = PALETTE.bertram;
const LINE = mix(C.skin, '#7a2f3c', 0.55);
const HOOF = '#6f4d52';
const NOSTRIL = mix(C.snout, '#6a2530', 0.6);
// He is drawn in rig units and scaled to the cast's units at the end, so that his snout
// comes out as long on the page as Juniper is tall. Pose parameters are in rig units.
const SIZE = 0.8;
const R = 124;                       // head radius
const CENTRE = [-10, -205];          // body centre, the pivot of its tilt

export const POSES = ['stand', 'walk', 'sit', 'lie', 'roll', 'jump'];
export const EXPRESSIONS = ['content', 'polite', 'eager', 'sad', 'surprised', 'blissful', 'stubborn', 'shouting', 'dismayed', 'rain'];
export const VIEWS = ['auto', 'side', 'turned'];

// Resting values, for a right-facing side view: x forward, y down.
const BASE = {
  body: { dx: 0, dy: 0, tilt: 0, stretch: 1 },          // tilt + lowers the front end
  head: { dx: 0, dy: 0, yaw: 40, pitch: 0, tilt: 0 },   // pitch + lifts the snout, tilt rolls the head
  nf: { x: 100, y: 0, rel: false },                     // near fore hoof; rel: in body space (in the air); front: drawn over the body; hip: [x, y] moves its root; bend: 1 | -1
  nh: { x: -154, y: 0, rel: false },                    // near hind
  ff: { x: 150, y: -12, rel: false },                   // far fore
  fh: { x: -102, y: -12, rel: false },                  // far hind
  tail: { wag: 0, curl: 1 },                            // wag swings it, curl 0 lets it hang
  ears: { perk: 0, droop: 0, back: 0 },                 // degrees
  eyes: { size: 1, lidTop: [0.26, 0.2], lidBot: [0, 0], closed: null, glint: 1 },
  brows: { tilt: 6, raise: 0 },
  mouth: { open: 0, smile: 0.6 },
  blush: 0.7,
  flip: false,                                          // on his back
  build: 'stand',                                       // which body outline (see BUILD)
  contact: 1,
};

const WALK = [
  { body: { dy: 6, tilt: 1.5 }, nf: { x: 150 }, fh: { x: -56 }, ff: { x: 100 }, nh: { x: -206 }, head: { dy: 8 }, tail: { wag: 10 } },
  { body: { dy: -5 }, nf: { x: 100 }, fh: { x: -104 }, ff: { x: 172, y: -52 }, nh: { x: -138, y: -40 }, head: { dy: -4 }, tail: { wag: -8 } },
  { body: { dy: 6, tilt: 1.5 }, nf: { x: 52 }, fh: { x: -152 }, ff: { x: 198 }, nh: { x: -106 }, head: { dy: 8 }, tail: { wag: -14 } },
  { body: { dy: -5 }, nf: { x: 128, y: -42 }, fh: { x: -74, y: -50 }, ff: { x: 150 }, nh: { x: -154 }, head: { dy: -4 }, tail: { wag: 6 } },
];

const POSE = {
  stand: {},
  sit: { build: 'sit', nf: { x: 122, y: 0 }, ff: { x: 170, y: -12 }, nh: { x: 22, y: -4, front: true, bend: -1 }, fh: { x: 60, y: -14 }, head: { dy: 4 }, tail: { wag: 60, curl: 0.9 } },
  lie: { body: { dy: 46, stretch: 0.88 }, nf: { x: 120, y: -24 }, ff: { x: 160, y: -30 }, nh: { x: -78, y: -6, front: true, bend: -1, hip: [-156, -92] }, fh: { x: -40, y: -30 }, head: { dx: 26, dy: 20, pitch: -3 }, ears: { droop: 20 }, tail: { curl: 0.7 } },
  roll: { flip: true, body: { tilt: -5 }, nf: { x: 146, y: -30, rel: true }, ff: { x: 206, y: -78, rel: true }, nh: { x: -206, y: -44, rel: true }, fh: { x: -104, y: -12, rel: true }, head: { dx: 10, dy: -34, tilt: 22, pitch: 10 }, ears: { droop: 78 }, tail: { wag: -30 } },
  jump: { body: { dy: -130, tilt: -15 }, nf: { x: 222, y: -66, rel: true }, ff: { x: 256, y: -108, rel: true }, nh: { x: -256, y: -40, rel: true }, fh: { x: -276, y: -94, rel: true }, head: { dy: -10, pitch: 8 }, ears: { back: 34 }, tail: { wag: -36 }, contact: 0.6 },
};

// Expression presets. `add` is added to the pose's values, the rest override;
// `legs` only apply when the pose is 'stand'.
const EXPR = {
  content: { eyes: { closed: 'calm' }, brows: { tilt: 8, raise: 6 }, mouth: { smile: 1 }, add: { head: { tilt: -9, dy: -30, dx: -8, pitch: 15 } }, tail: { wag: -18, curl: 1.15 }, blush: 1 },
  polite: { eyes: { lidTop: [0.3, 0.22] }, brows: { tilt: 10, raise: 5 }, mouth: { smile: 0.75 }, add: { head: { dy: 48, dx: 6, pitch: -9, tilt: 3 }, body: { tilt: 3 } }, legs: { nf: { x: 146 }, nh: { x: -170 } } },
  eager: { eyes: { size: 1.3, lidTop: [0, 0], glint: 1.2 }, brows: { tilt: 8, raise: 12 }, mouth: { open: 0.55, smile: 1 }, ears: { perk: 18 }, add: { head: { dx: 30, dy: -22, pitch: 7 }, body: { tilt: 4, dx: 8 } }, legs: { nf: { x: 144, y: -36 }, nh: { x: -176 }, fh: { x: -126 } }, tail: { wag: -34, curl: 1.2 }, blush: 1 },
  sad: { eyes: { lidTop: [0.5, 0.16] }, brows: { tilt: 26, raise: 2 }, mouth: { smile: -0.8 }, ears: { droop: 46 }, add: { head: { dy: 38, pitch: -13, tilt: 5 }, body: { dy: 6 } }, look: [0.1, 0.8], tail: { curl: 0.25 }, blush: 0.4 },
  surprised: { eyes: { size: 1.4, lidTop: [0, 0], glint: 1.2 }, brows: { tilt: 8, raise: 16 }, mouth: { open: 0.5, smile: -0.2 }, ears: { perk: 28 }, add: { head: { dx: -26, dy: -36, pitch: 9 }, body: { tilt: -7, dx: -16 } }, legs: { nf: { x: 130 }, ff: { x: 182 }, nh: { x: -150 }, fh: { x: -96 } }, tail: { curl: 0.45, wag: -40 }, blush: 0.4 },
  blissful: { eyes: { closed: 'happy' }, brows: { tilt: 10, raise: 8 }, mouth: { open: 0.8, smile: 1 }, ears: { droop: 18 }, add: { head: { pitch: 10, tilt: -8, dy: -8 }, body: { dy: 3 } }, tail: { wag: -20, curl: 1.15 }, blush: 1 },
  stubborn: { eyes: { lidTop: [0.12, 0.56], lidBot: [0, 0.12] }, brows: { tilt: -28, raise: -6 }, mouth: { smile: -0.9 }, ears: { back: 30 }, add: { head: { dx: 22, dy: 34, pitch: -10, tilt: 4 }, body: { tilt: -5, dy: -4 } }, legs: { nf: { x: 138 }, ff: { x: 188 }, nh: { x: -186 }, fh: { x: -132 } }, tail: { curl: 0.8, wag: -20 }, blush: 0.4 },
  shouting: { eyes: { closed: 'tight' }, brows: { tilt: -22, raise: 0 }, mouth: { open: 1, smile: 0 }, ears: { back: 30 }, add: { head: { dy: -34, pitch: 24, dx: -4 }, body: { tilt: -4 } }, tail: { wag: -26 }, blush: 0.9 },
  dismayed: { eyes: { size: 1.25, lidTop: [0.1, 0], glint: 1.2 }, brows: { tilt: 26, raise: 8 }, mouth: { open: 0.22, smile: -0.9 }, ears: { droop: 50 }, add: { head: { dy: 34, dx: 10, pitch: -16 }, body: { tilt: 5 } }, look: [0.2, 0.9], tail: { curl: 0.2 }, blush: 0.4 },
  rain: { eyes: { closed: 'calm' }, brows: { tilt: 8, raise: 8 }, mouth: { smile: 1, open: 0.12 }, ears: { back: 26 }, add: { head: { dy: -40, pitch: 32, dx: -10 } }, blush: 1 },
};

const BODY = [[140, -332], [50, -352], [-50, -350], [-140, -340], [-200, -298], [-226, -226], [-214, -146], [-168, -86], [-70, -50], [40, -54], [130, -86], [188, -142], [206, -216], [190, -288]];
const BODY_SIT = [[118, -336], [30, -338], [-64, -296], [-146, -222], [-200, -140], [-212, -70], [-172, -18], [-70, -2], [40, -8], [118, -56], [150, -140], [162, -240]];
// Per build: the body outline, where the heart sits [x, y, turn], the head's anchor, the tail's root, the legs'
// roots, and the ham and shoulder [x, y, r]: round forms that belong to the body's silhouette, so only the
// lower legs are separate shapes.
const BUILD = {
  stand: { pts: BODY, heart: [-58, -232, -9], anchor: [206, -214], tail: [-214, -276], hips: { nf: [98, -112], nh: [-152, -108], ff: [146, -112], fh: [-100, -108] }, ham: [-150, -126, 76], shoulder: [100, -122, 50], back: [-40, -352] },
  sit: { pts: BODY_SIT, heart: [-40, -168, -30], anchor: [168, -316], tail: [-196, -64], hips: { nf: [118, -110], nh: [-70, -34], ff: [164, -112], fh: [-30, -40] }, ham: [-108, -86, 94], shoulder: [122, -128, 46], back: [-100, -262] },
};

function resolve(o) {
  const { pose = 'stand', expr = 'content', phase = 0 } = o;
  if (!POSES.includes(pose)) throw new Error(`bertram: unknown pose "${pose}"`);
  if (!EXPRESSIONS.includes(expr)) throw new Error(`bertram: unknown expression "${expr}"`);
  const pp = pose === 'walk' ? WALK[((Math.round(phase) % 4) + 4) % 4] : POSE[pose];
  const { add, look, legs, ...ex } = EXPR[expr];
  const tweaks = {};
  for (const k of Object.keys(BASE)) if (o[k] !== undefined) tweaks[k] = o[k];
  let P = addInto(layer(BASE, pp, ex, pose === 'stand' ? legs : null), add);
  // lying down or on his back, the head keeps to the ground: big head moves of an expression are damped
  if (pose === 'lie' || pose === 'roll') P.head = { ...P.head, dy: (pp.head?.dy || 0) + (add?.head?.dy || 0) * 0.15, dx: (pp.head?.dx || 0) + (add?.head?.dx || 0) * 0.3, pitch: (pp.head?.pitch || 0) + (add?.head?.pitch || 0) * 0.25 };
  // a pose that lays the ears down keeps them down whatever the expression
  if (pp.ears?.droop) P.ears = { ...P.ears, droop: Math.max(P.ears.droop, pp.ears.droop) };
  P = layer(P, tweaks);
  P.look = o.look || look || [0, 0];
  return P;
}

function leg(name, hip, foot, bend, far, hind) {
  const knee = reach(hip, foot, 62, 62, bend);
  const d = norm(sub(foot, knee)), n = [-d[1], d[0]];
  const at = (a, b) => [foot[0] + d[0] * a + n[0] * b, foot[1] + d[1] * a + n[1] * b];
  // the mud sits on the knee as a ragged band, the dark hoof below it
  const band = [];
  for (let i = 0; i <= 8; i++) band.push(at(-46 - 5 * Math.cos(i * 2.4) - (i === 5 ? 7 : 0), -40 + 10 * i));
  band.push(at(-8, 40), at(-8, -40));
  return [
    { name, pts: limb([hip, knee, foot], hind ? [66, 52, 40] : [60, 50, 40], { per: 5, flatEnd: true }), fill: C.skin, material: 'skin', far: far ? 1 : 0, light: 0.3 },
    { name: name + ':mud', pts: band, fill: C.mud, clip: name, material: 'mud' },
    { name: name + ':hoof', pts: [at(-17, -40), at(8, -40), at(8, 40), at(-17, 40)], smooth: 0, fill: HOOF, clip: name, shade: 0 },
    { name: name + ':cleft', kind: 'line', pts: [at(-15, 2), at(-2, 0)], color: mix(HOOF, '#2a1418', 0.6), width: 3.2, taper: [0.2, 1], clip: name },
  ];
}

function tailParts(root, t) {
  const turns = 1.3 * clamp(t.curl, 0.12, 1.3);
  const hang = 1 - clamp(t.curl);
  const c = [root[0] - 52 + 12 * hang, root[1] - 30 + 84 * hang];
  const pts = [root, [root[0] - 22, root[1] + 6 + 12 * hang]];
  const n = 16;
  for (let i = 0; i <= n; i++) {
    const u = i / n;
    const a = rad(50 - 360 * turns * u), r = 34 - 12 * u;
    pts.push([c[0] + r * Math.cos(a) * (1 - 0.35 * hang), c[1] + r * Math.sin(a) * (1 + 0.5 * hang)]);
  }
  const line = sway(curve(pts, 3), t.wag, 0.8);
  const cut = Math.floor(line.length * 0.52);
  const w = (u0, u1) => (u) => 22 - 12 * (u0 + (u1 - u0) * u);
  return [
    { name: 'tail', pts: tube(line.slice(0, cut + 2), w(0, 0.54), { per: 1, cap: 4 }), fill: C.skin, material: 'skin' },
    { name: 'tailTip', pts: tube(line.slice(cut), w(0.52, 1), { per: 1, cap: 4 }), fill: C.skin, material: 'skin' },
  ];
}

function headParts(hc, P, f) {
  const lt = lookTurn(f.look, { yaw: 7, pitch: 5 });
  const yaw = P.head.yaw + lt.yaw, pitch = P.head.pitch + lt.pitch;
  const K = cam({ cx: hc[0], cy: hc[1], yaw, pitch, elev: 8 });
  const Ke = K.with({ yaw: yaw * 0.78 });
  const farSign = yaw >= 0 ? 1 : -1;
  const parts = [];
  const open = P.mouth.open;

  // ears: his left stands, his right flops
  const ear = (sg) => {
    const isLeft = (sg > 0) !== f.mirrored !== f.flipped;
    // a drooping ear slides down the side of the head so it hangs beside the face, not across the crown
    const dr = isLeft ? P.ears.droop : 0;
    const root = K.at(sg * (52 + dr * 0.36), 52 - dr * 0.28, R * 0.93);
    const out = clamp((root.x - hc[0]) / R, -1, 1);
    const outSign = out >= 0 ? 1 : -1;
    const name = sg === farSign ? 'earFar' : 'earNear';
    const lean = out * 30 - farSign * P.ears.back * 0.9;
    const res = [];
    if (isLeft) {
      const a = -90 + lean + outSign * (P.ears.droop - P.ears.perk * 0.5);
      const L = 140 + P.ears.perk, bend = outSign * (12 + P.ears.droop * 0.9);
      const shape = aim(bendPts(leaf(L, 104, { belly: 0.36, base: 0.8, tip: 0.35 }), L, bend), root.pt, a);
      res.push({ name, pts: shape, fill: C.skin, material: 'skin', far: sg === farSign ? 1 : 0 });
      const inner = aim(bendPts(leaf(L * 0.74, 58, { belly: 0.4, base: 0.7, tip: 0.3 }).map(([x, y]) => [x + L * 0.1, y + outSign * 4]), L, bend), root.pt, a);
      if (P.ears.droop < 36) res.push({ name: name + ':inner', pts: inner, fill: C.snout, clip: name, shade: 0 });
    } else {
      const a = -90 + lean * 0.6 + outSign * 12;
      const L = 150, bend = outSign * (162 + P.ears.droop * 0.2 - P.ears.perk);
      res.push({ name, pts: aim(bendPts(leaf(L, 100, { belly: 0.42, base: 0.85, tip: 0.4 }), L, bend), root.pt, a), fill: C.skin, material: 'skin', far: sg === farSign ? 1 : 0 });
      res.push({ name: name + ':fold', kind: 'line', color: LINE, width: 3, taper: [0.2, 0.2], clip: name, pts: aim(bendPts([[L * 0.3, -30], [L * 0.37, 0], [L * 0.34, 30]], L, bend), root.pt, a) });
    }
    return res;
  };
  parts.push(...ear(farSign));

  // the head is part of the body's silhouette: no neck, the jowl lying over the shoulder
  parts.push({ name: 'head', group: 'body', fill: C.skin, material: 'skin', light: 0.6,
    pts: blob(hc[0], hc[1], R, { n: 18, rx: 1.08, ry: 0.97, radius: (d) => 1 + bump(d, 52, 56, 0.085) + bump(d, 128, 56, 0.085) }) });

  // snout: it grows out of the face, wide where it leaves the cheeks, narrowing with a soft upturn to the
  // nose disc. It shares the head's silhouette and fades from skin colour to snout colour, so no edge
  // crosses the face.
  const ring = (rx, ry, y, z, n = 16) => Array.from({ length: n }, (_, i) => { const a = (2 * Math.PI * i) / n; return K.p(rx * Math.cos(a), y + ry * Math.sin(a), z).slice(0, 2); });
  const disc = ring(49, 42, 34, 262);
  const axis = [K.p(0, 26, 62), K.p(0, 35, 130), K.p(0, 44, 200), K.p(0, 34, 263)].map((q) => [q[0], q[1]]);
  const muzzle = tube(axis, (u) => 172 - 106 * u ** 0.62, { per: 6, flatEnd: true });
  const mb = bbox(muzzle);
  const frac = (q) => [(q[0] - mb.x0) / mb.w, (q[1] - mb.y0) / mb.h];
  parts.push({ name: 'snout', group: 'body', pts: muzzle, material: 'skin', light: 0.4,
    fill: { stops: [[0, C.skin], [0.3, C.skin], [0.72, mix(C.skin, C.snout, 0.75)], [1, C.snout]], from: frac(axis[0]), to: frac(axis[3]) } });
  // mouth: it runs along the underside of the muzzle from below the nose back to the cheek, where its
  // corner carries the smile. Open, a jaw drops below it.
  const ns = -farSign, sm = P.mouth.smile;
  const lipPts = [[ns * 6, 60, 246], [ns * 34, 76, 192], [ns * 60, 82, 132], [ns * 84, 70 - 22 * sm, 76]];
  // the line is drawn on the muzzle and the cheek: any point that a nod or a turn would carry off
  // the silhouette is drawn back toward the muzzle's axis until it sits inside
  const headPts = parts.find((q) => q.name === 'head').pts;
  const onFace = (q) => inside(q, muzzle) || inside(q, headPts);
  const mid = [(axis[1][0] + axis[2][0]) / 2, (axis[1][1] + axis[2][1]) / 2];
  const toward = (q, k) => [q[0] + (mid[0] - q[0]) * k, q[1] + (mid[1] - q[1]) * k];
  const keepIn = (margin) => (q) => {
    let r = q;
    for (let i = 0; i < 12 && !(onFace(r) && onFace(toward(r, -margin))); i++) r = toward(r, 0.07);
    return r;
  };
  // the control points move first, with room to spare, so the line stays one smooth curve
  const upper = curve(lipPts.map(([x, y, z]) => K.p(x, y, z).slice(0, 2)).map(keepIn(0.14)), 5).map(keepIn(0.02));
  if (open > 0.06) {
    const drop = [0.35, 1, 0.8, 0];
    const lower = curve(lipPts.map(([x, y, z], i) => K.p(x, y + open * 42 * drop[i], z - open * 10 * drop[i]).slice(0, 2)), 5);
    parts.push({ name: 'jaw', group: 'body', pts: tube(lower, (u) => 34 * Math.sin(Math.PI * Math.min(1, u * 1.15 + 0.08)) + 4, { per: 1, cap: 3 }), fill: C.skin, material: 'skin' });
    parts.push({ name: 'mouth', pts: upper.concat(lower.slice().reverse()), fill: '#7a2530', shade: 0, width: 0 });
    const t = lower[Math.floor(lower.length * 0.45)];
    parts.push({ name: 'tongue', pts: blob(t[0], t[1] - 2, 14 + 12 * open, { rx: 1.4, ry: 0.75, n: 10 }), fill: '#f07a86', clip: 'mouth', shade: 0 });
    parts.push({ name: 'mouthLine', kind: 'line', pts: upper.concat(lower.slice().reverse()), closed: true, color: LINE, width: 3.4 });
  } else {
    parts.push({ name: 'mouthLine', kind: 'line', pts: upper, color: LINE, width: 4.6, taper: [0.7, 0.4] });
  }
  parts.push({ name: 'snoutDisc', pts: disc, fill: C.snout, material: 'skin', width: 0.8, light: 0.4 });
  // cheek
  if (P.blush > 0) {
    const c = K.at(ns * 74, -4, R);
    if (c.k > 0.2) parts.push({ name: 'cheekNear', pts: blob(c.x, c.y, 23, { rx: Math.max(0.5, c.k) * 1.2, ry: 0.8, n: 10 }), fill: '#ea8088', clip: 'head', shade: 0, opacity: 0.55 * clamp(P.blush) });
  }
  for (const sg of [-1, 1]) {
    const n = Array.from({ length: 10 }, (_, i) => { const a = (2 * Math.PI * i) / 10; return K.p(sg * 18 + 7 * Math.cos(a) + sg * 2.5 * Math.sin(a), 32 + 12.5 * Math.sin(a), 263).slice(0, 2); });
    parts.push({ name: sg === farSign ? 'nostrilFar' : 'nostrilNear', kind: 'mark', pts: n, fill: NOSTRIL, clip: 'snoutDisc' });
  }

  // eyes and brows
  const E = P.eyes;
  for (const sg of [farSign, -farSign]) {
    const far = sg === farSign;
    const e = Ke.at(sg * 39 + lt.x * 5, 24 - lt.y * 5, R);
    const fk = clamp(Math.pow(Math.max(e.k, 0), 0.6), 0.58, 1);
    const rx = 13.5 * E.size * fk, ry = 17 * E.size;
    const inner = -sg;
    parts.push(...beadEye({
      name: far ? 'eyeFar' : 'eyeNear', cx: e.x, cy: e.y, rx, ry, inner, lidTop: E.lidTop, lidBot: E.lidBot, closed: E.closed, color: C.eye,
      glint: E.glint, glintAt: [f.mirrored ? 0.3 : -0.3, f.flipped ? 0.36 : -0.36], shift: [lt.x * 0.1, lt.y * 0.1], lidColor: mix(LINE, '#3a1820', 0.4), clip: 'head',
    }));
    parts.push(brow({ name: far ? 'browFar' : 'browNear', cx: e.x - inner * 1, cy: e.y - ry - 12 - P.brows.raise, len: 27 * fk, tilt: P.brows.tilt, inner, color: LINE, width: 4.2, clip: 'head' }));
  }
  parts.push(...ear(-farSign));
  const Mh = mRotate(P.head.tilt, hc[0], hc[1]);
  const tip = K.p(0, 34, 264);
  return { parts: xf(parts, Mh), snout: applyPt(Mh, [tip[0], tip[1]]) };
}

export function bertram(o = {}) {
  const { facing = 'left', view = 'auto', squash = 1, wade = 0, pose = 'stand' } = o;
  if (!VIEWS.includes(view)) throw new Error(`bertram: unknown view "${view}"`);
  const P = resolve(o);
  const flipped = !!P.flip;
  // which way the body points, and whether the head looks back over the shoulder
  const turned = view === 'turned';
  const bodyFacing = turned ? (facing === 'left' ? 'right' : 'left') : facing;
  const mirrored = bodyFacing === 'left';
  const showHeart = true;          // a heart on each flank: whichever flank is in view carries one
  const look = [mirrored ? -P.look[0] : P.look[0], flipped ? -P.look[1] : P.look[1]];
  if (turned) P.head = { ...P.head, yaw: -Math.abs(P.head.yaw) * 0.62, dx: P.head.dx - 12, dy: P.head.dy - 10 };

  const bd = BUILD[P.build || 'stand'];
  const Mb = mChain(mSquash(P.body.stretch, 90, CENTRE[0], -60), mRotate(P.body.tilt, CENTRE[0], CENTRE[1]), mTranslate(P.body.dx, P.body.dy));
  const B = (pt) => applyPt(Mb, pt);
  const foot = (L) => (L.rel ? B([L.x, L.y]) : [L.x, L.y]);
  const parts = [];
  const mk = (name, L, hip, bend, far, hind) => leg(name, B(L.hip || hip), foot(L), L.bend || bend, far, hind);
  parts.push(...mk('legFarHind', P.fh, bd.hips.fh, 1, true, true));
  parts.push(...mk('legFarFore', P.ff, bd.hips.ff, -1, true, false));
  parts.push(...tailParts(B(bd.tail), P.tail));
  // the near legs are set under the body: the belly's outline passes in front of them
  const nearHind = mk('legNearHind', P.nh, bd.hips.nh, 1, false, true), nearFore = mk('legNearFore', P.nf, bd.hips.nf, -1, false, false);
  if (!P.nh.front) parts.push(...nearHind);
  if (!P.nf.front) parts.push(...nearFore);
  parts.push({ name: 'body', pts: apply(Mb, bd.pts), fill: C.skin, material: 'skin', light: 0.5 });
  const [hx0, hy0, hr0] = bd.ham, [sx0, sy0, sr0] = bd.shoulder;
  parts.push({ name: 'ham', group: 'body', pts: apply(Mb, blob(hx0, hy0, hr0, { n: 12, rx: 0.9, ry: 1.04 })), fill: C.skin, material: 'skin', light: 0.3 });
  parts.push({ name: 'shoulder', group: 'body', pts: apply(Mb, blob(sx0, sy0, sr0, { n: 10, rx: 0.9 })), fill: C.skin, material: 'skin' });
  if (showHeart) {
    const [hx, hy, hr] = bd.heart;
    parts.push({ name: 'heart', pts: apply(Mb, heart(hx, hy, 140, hr, 34)), fill: C.mud, clip: 'body', material: 'mud' });
    parts.push({ name: 'heart:fleck1', pts: apply(Mb, blob(hx - 92, hy - 26, 9, { n: 8, rx: 1.3 })), fill: C.mud, clip: 'body', material: 'mud' });
    parts.push({ name: 'heart:fleck2', pts: apply(Mb, blob(hx + 88, hy - 50, 6.5, { n: 8, ry: 1.2 })), fill: C.mud, clip: 'body', material: 'mud' });
  }
  parts.push({ name: 'hamCrease', kind: 'line', color: LINE, width: 3, taper: [0.1, 0.5], pts: apply(Mb, arc(hx0, hy0, hr0 * 0.9, hr0 * 1.04, 4, 52, 5)) });
  if (P.nh.front) parts.push(...nearHind);
  if (P.nf.front) parts.push(...nearFore);

  const anchor = B(bd.anchor);
  const hc = [anchor[0] + P.head.dx, anchor[1] + P.head.dy];
  const head = headParts(hc, P, { mirrored, flipped, look });
  parts.push(...head.parts);

  // --- finish: on his back, squash, facing ----------------------------------
  let out = parts;
  let anchors = { head: hc, snout: head.snout, back: B(bd.back), heart: B([bd.heart[0], bd.heart[1]]) };
  const mapA = (m) => { anchors = Object.fromEntries(Object.entries(anchors).map(([k, v]) => [k, applyPt(m, v)])); };
  if (flipped) {
    const b = bbox(out.find((p) => p.name === 'body').pts.concat(out.find((p) => p.name === 'head').pts));
    const m = [1, 0, 0, -1, 0, b.y0];
    out = xf(out, m); mapA(m);
  }
  out = xf(out, mScale(SIZE)); mapA(mScale(SIZE));
  out = squashParts(out, squash, [0, 0]);
  if (mirrored) { out = mirrorX(out); mapA([-1, 0, 0, 1, 0, 0]); }
  const air = Math.max(0, -P.body.dy);
  let fig = figure('bertram', out, {
    anchors,
    contact: { cx: (mirrored ? -20 : 20) * SIZE, cy: 0, rx: 280 * SIZE * P.contact * (1 - clamp(air / 500)), ry: 26 * SIZE * P.contact },
    pose, expr: o.expr || 'content', facing, view: turned ? 'turned' : 'side', heart: showHeart,
  });
  if (wade > 0) fig = wadeCut(fig, wade);
  return fig;
}

export default bertram;
