// The old apple tree with its rope swing.
//
//   appleTree({ height, swing, apples, roots })   local units, the foot of the trunk at 0,0
import { mix } from '../core/color.mjs';
import { figure } from '../figure.mjs';
import { PAL, stream, blob, puffs, softRect, softPoly, lens, mixn } from './shapes.mjs';

// An old apple tree: a leaning trunk with spreading roots, one long limb to the right
// for the swing, a round crown in three tones, red apples.
//   swing        true for the rope swing       swingAngle   degrees the swing hangs off plumb
//   apples       how many apples               roots        false for a plain foot
//   crown        1 full leaf ... 0.6 sparse (the crown shrinks; the limbs show more)
// anchors: seat (top of the swing seat), limb (where the ropes hang), rootLeft,
// rootRight (the tips of the roots), foot.
export function appleTree({ height = 520, swing = true, swingAngle = 5, apples = 9, roots = true, crown = 1, seed = 1, pal = PAL } = {}) {
  const t = pal.tree;
  const H = height;
  const rnd = stream(seed, 'tree');
  const S = (pts) => pts.map(([x, y]) => [x * H, y * H]);
  const parts = [];

  // crown, back layer: the dark underside
  const cr = stream(seed, 'tree/crown');
  const base = -0.585;
  const lobes = [[-0.33, -0.70, 0.15], [-0.17, -0.80, 0.2], [0.06, -0.815, 0.185], [0.26, -0.74, 0.17], [0.4, -0.68, 0.1], [-0.44, -0.655, 0.09], [-0.02, -0.69, 0.2]]
    .map(([x, y, r]) => [x + cr.jitter(0, 0.012), y + cr.jitter(0, 0.01), r * crown * cr.range(0.95, 1.05)]);
  const sc = (cs, k = 1, dx = 0, dy = 0) => cs.map(([x, y, r]) => [(x + dx) * H, (y + dy) * H, r * k * H]);
  // drawn a little lower and narrower than the front layer, so it shows as a scalloped underside
  parts.push({ name: 'crownBack', pts: puffs(sc(lobes.map(([x, y, r]) => [x * 0.96, y + 0.036, r * 0.95])), { base: Infinity, steps: 120 }), smooth: 0, fill: t.leafDark, width: 1, shade: 0.5, material: 'leaf' });

  // trunk, roots and the swing limb, as one shape
  const rootL = roots ? [[-0.2, 0.004], [-0.115, -0.03]] : [[-0.1, 0.0]];
  const rootR = roots ? [[0.105, -0.036], [0.215, 0.004], [0.09, 0.016], [0.005, -0.008], [-0.085, 0.016]] : [[0.09, 0.0]];
  const trunk = S([
    ...rootL, [-0.072, -0.12], [-0.066, -0.26], [-0.08, -0.4], [-0.105, -0.5], [-0.2, -0.62], [-0.15, -0.66],
    [-0.035, -0.56], [-0.03, -0.7], [0.03, -0.7], [0.035, -0.555],
    [0.13, -0.566], [0.27, -0.592], [0.41, -0.6], [0.412, -0.566], [0.27, -0.548], [0.14, -0.5], [0.06, -0.41],
    [0.045, -0.28], [0.052, -0.13], ...rootR,
  ]);
  parts.push({ name: 'trunk', pts: trunk, smooth: 0.85, fill: { stops: [[0, t.barkLight], [0.5, t.bark], [1, mix(t.bark, t.barkDark, 0.5)]], from: [0, 0.5], to: [1, 0.5] }, width: 1, shade: 0.7, material: 'wood',
    shadow: S([[0.0, -0.72], [0.45, -0.72], [0.45, -0.56], [0.14, -0.49], [0.07, -0.4], [0.06, -0.1], [0.24, 0.03], [0.0, 0.03], [-0.005, -0.3], [-0.02, -0.5]]) });
  const br = stream(seed, 'tree/bark');
  [[-0.045, -0.44, -0.035, -0.16], [-0.005, -0.36, 0.008, -0.08], [0.02, -0.5, 0.016, -0.33], [0.16, -0.545, 0.3, -0.575]].forEach(([x0, y0, x1, y1], i) => {
    parts.push({ name: `bark${i}`, kind: 'line', pts: S([[x0, y0], [mixn(x0, x1, 0.5) + br.jitter(0, 0.008), mixn(y0, y1, 0.5)], [x1, y1]]), color: t.barkDark, width: Math.max(1.6, H * 0.005), taper: [1, 1], opacity: 0.55, clip: 'trunk', material: 'wood' });
  });
  parts.push({ name: 'knot', kind: 'mark', pts: blob(-0.018 * H, -0.235 * H, 0.016 * H, 0.024 * H, { n: 8, wobble: 0.06, rnd: br }), fill: t.barkDark, clip: 'trunk', opacity: 0.85, material: 'wood' });
  parts.push({ name: 'knotring', kind: 'line', closed: true, pts: blob(-0.018 * H, -0.235 * H, 0.027 * H, 0.037 * H, { n: 8, wobble: 0.06, rnd: br }), color: t.barkDark, width: Math.max(1.4, H * 0.004), opacity: 0.5, clip: 'trunk', material: 'wood' });

  // the swing: two ropes and a plank
  const anchors = { foot: [0, 0], rootLeft: [-0.2 * H, 0], rootRight: [0.215 * H, 0], limb: [0.26 * H, -0.57 * H] };
  if (swing) {
    const a = (swingAngle * Math.PI) / 180;
    const hang = [[0.205, -0.555], [0.315, -0.572]];
    const drop = 0.36;
    const seatY = -0.2, sw = 0.15, st = 0.024;
    const dx = Math.sin(a) * drop;
    const cx = (hang[0][0] + hang[1][0]) / 2 + dx;
    const ends = [[cx - sw * 0.36, seatY], [cx + sw * 0.36, seatY - Math.sin(a) * 0.02]];
    hang.forEach((hpt, i) => {
      parts.push({ name: `rope${i}`, kind: 'line', pts: S([hpt, [mixn(hpt[0], ends[i][0], 0.5) + dx * 0.04, mixn(hpt[1], ends[i][1], 0.5)], ends[i]]), color: t.rope, width: Math.max(2.4, H * 0.0085), taper: [0, 0], material: 'wood' });
      parts.push({ name: `tie${i}`, pts: blob(hpt[0] * H, (hpt[1] - 0.012) * H, 0.011 * H, 0.03 * H, { n: 8, wobble: 0.04, rnd: br }), fill: t.rope, width: 0.6, shade: 0.4, material: 'wood' });
    });
    const seat = softPoly(S([[cx - sw / 2, seatY - st / 2], [cx + sw / 2, seatY - st / 2 - Math.sin(a) * 0.02], [cx + sw / 2, seatY + st / 2 - Math.sin(a) * 0.02], [cx - sw / 2, seatY + st / 2]]), H * 0.006);
    parts.push({ name: 'seat', pts: seat, fill: pal.wood.light, width: 1, shade: 0.5, material: 'wood', shadow: S([[cx - sw / 2 - 0.01, seatY + st * 0.05], [cx + sw / 2 + 0.01, seatY + st * 0.05], [cx + sw / 2 + 0.01, seatY + st], [cx - sw / 2 - 0.01, seatY + st]]) });
    anchors.seat = [cx * H, (seatY - st / 2) * H];
  }

  // crown, front layers: mid green over the limbs, then light on the side toward the sun
  parts.push({ name: 'crown', pts: puffs(sc(lobes), { base: Infinity, steps: 120 }), smooth: 0, fill: t.leaf, width: 1, shade: 0.5, material: 'leaf' });
  const lit = lobes.slice(0, 4).map(([x, y, r]) => [x - 0.04, y - 0.075, r * 0.62]);
  parts.push({ name: 'crownLight', pts: puffs(sc(lit), { base: Infinity, steps: 100 }), smooth: 0, fill: t.leafLight, clip: 'crown', width: 0, shade: 0, opacity: 0.9, material: 'leaf' });
  // a few loose leaves along the bottom edge
  for (let i = 0; i < 6; i++) {
    const x = mixn(-0.36, 0.38, (i + cr.range(0.1, 0.9)) / 6), y = base + 0.012 + cr.jitter(0, 0.012);
    const l = 0.035 * cr.range(0.8, 1.2), ang = cr.range(0.3, 1.2) * (cr.chance(0.5) ? 1 : -1);
    parts.push({ name: `sprig${i}`, kind: 'mark', pts: lens(x * H, y * H, (x + Math.sin(ang) * l) * H, (y + Math.cos(ang) * l) * H, l * H * 0.3), fill: i % 2 ? t.leaf : t.leafDark, material: 'leaf' });
  }
  // apples
  const ar = stream(seed, 'tree/apples');
  const spots = [];
  let guard = 0;
  while (spots.length < apples && guard++ < apples * 40) {
    const [lx, ly, lr] = ar.pick(lobes);
    const a = ar.range(0.2, Math.PI - 0.2), d = lr * ar.range(0.35, 0.86);
    const p = [lx + Math.cos(a) * d * (ar.chance(0.5) ? 1 : -1), Math.max(ly - lr * 0.25, Math.min(base - 0.045, ly + Math.sin(a) * d))];
    if (spots.some((q) => Math.hypot(q[0] - p[0], q[1] - p[1]) < 0.085)) continue;
    spots.push(p);
  }
  spots.forEach(([x, y], i) => {
    const r = 0.021 * H * ar.range(0.9, 1.12);
    parts.push({ name: `apple${i}`, pts: blob(x * H, y * H, r, r * 0.95, { n: 8, wobble: 0.04, rnd: ar }), fill: t.apple, width: 0.7, shade: 0.7, light: 0.6, material: 'skin' });
    parts.push({ name: `appleshine${i}`, kind: 'mark', pts: blob(x * H - r * 0.32, y * H - r * 0.34, r * 0.3, r * 0.22, { n: 6, wobble: 0.05, rnd: ar }), fill: t.appleLight, opacity: 0.9, material: 'skin' });
  });
  return figure('appleTree', parts, { anchors, contact: { cx: 0.02 * H, cy: 0, rx: 0.3 * H, ry: 0.035 * H } });
}

export { softRect };
