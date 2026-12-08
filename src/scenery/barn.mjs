// The red barn with white trim: a wall section with planks, a door and eaves, and the
// tall hollyhocks that grow along it.
//
//   barnWall({ width, height, roof, door })   local units, the foot of the wall's left end at 0,0
//   eaveDrips({ x0, x1, y, count })           rain dripping from the eaves (same local space as the wall)
//   hollyhock({ height, color })              one plant, its foot at 0,0
//   hollyhockRow({ length, count })           a row of them, from 0,0 to length,0
import { ribbon, rad } from '../core/geom.mjs';
import { mix } from '../core/color.mjs';
import { figure, place, combine } from '../figure.mjs';
import { PAL, stream, blob, lens, softRect, softPoly, wobblyLine, crescent, clamp, mixn } from './shapes.mjs';
import { teardrop } from './sky.mjs';

// A section of barn wall seen square on. Local units: x from 0 to width, the foot of
// the wall at y 0, the eave at -height, the roof rising `roof` above that.
//   plank     plank width
//   door      { x, w, h } left edge, width and height in local units, or null
//   ends      { left, right } true where the wall's corner is in view (white corner board,
//             roof ends there); false where the barn runs off the page
//   overhang  how far the roof sticks out past a visible corner
//   nest      0..1 along the wall: a sparrow's nest hole under the eave there, or null
//   perch     0..1 along the wall: where anchors.perch sits on the eave
//   splash    0..1 height of the damp, mud-splashed band at the foot
// anchors: perch, eaveLeft, eaveRight (the drip line under the eave), door (its foot),
// nest.
export function barnWall({ width = 1300, height = 340, roof = 84, plank = 46, door = { x: 300, w: 250, h: 262 }, ends = { left: false, right: true }, overhang = 30, nest = null, perch = 0.7, splash = 0.09, seed = 1, pal = PAL } = {}) {
  const b = pal.barn;
  const rnd = stream(seed, 'barn');
  const H = height;
  const fascia = Math.max(12, H * 0.062);
  const tw = Math.max(14, H * 0.075); // trim width
  const parts = [];
  const xl = ends.left ? -overhang : -60, xr = ends.right ? width + overhang : width + 60;

  // the dark, damp strip of ground along the foot of the wall
  parts.push({ name: 'foot', kind: 'mark', pts: lens(ends.left ? -40 : -80, 8, ends.right ? width + 46 : width + 80, 8, H * 0.05, H * 0.045), fill: pal.mud.dark, opacity: 0.32, material: 'ground' });
  // the roof: a band of slate rising away behind the eave
  const lean = roof * 0.32;
  parts.push({ name: 'roof', pts: softPoly([[xl - 6, -H - fascia * 0.5], [xr + 6, -H - fascia * 0.5], [xr - (ends.right ? lean : 0), -H - roof], [xl + (ends.left ? lean : 0), -H - roof]], 5),
    fill: { stops: [[0, b.roofLight], [1, b.roof]], from: [0.5, 0], to: [0.5, 1] }, width: 1, shade: 0.3, light: 0.4, material: 'stone' });
  const rr = stream(seed, 'barn/roof');
  for (let i = 1; i <= 2; i++) {
    const y = -H - fascia * 0.5 - (roof - fascia * 0.5) * (i / 3);
    parts.push({ name: `course${i}`, kind: 'line', pts: wobblyLine(xl, y, xr, y + rr.jitter(0, 2), { n: 5, amp: 1.5, rnd: rr }), color: b.roofDark, width: 2.2, taper: [0.5, 0.5], opacity: 0.45, clip: 'roof', material: 'stone' });
  }
  parts.push({ name: 'ridge', kind: 'mark', pts: softRect(xl - 10, -H - roof - 2, xr - xl + 20, roof * 0.13, 2), fill: b.roofDark, clip: 'roof', opacity: 0.8, material: 'stone' });

  // the wall
  const eaveShadow = H * 0.13;
  parts.push({ name: 'wall', pts: softRect(ends.left ? 0 : -60, -H, (ends.right ? width : width + 60) - (ends.left ? 0 : -60), H + 4, 3),
    fill: { stops: [[0, b.red], [0.7, b.red], [1, mix(b.red, b.redDark, 0.45)]], from: [0.5, 0], to: [0.5, 1] }, width: 1, shade: 0.25, material: 'wood',
    shadow: [[-80, -H - 4], [width + 80, -H - 4], [width + 80, -H + eaveShadow * 0.9], [width * 0.66, -H + eaveShadow], [width * 0.33, -H + eaveShadow * 0.92], [-80, -H + eaveShadow]] });

  // planks: a tint on some, a seam between each, a knot here and there
  const pr = stream(seed, 'barn/planks');
  const seams = [];
  for (let x = pr.range(0.4, 1) * plank; x < width - plank * 0.4; x += plank * pr.range(0.82, 1.2)) seams.push(x);
  const edges = [0, ...seams, width];
  for (let i = 0; i < edges.length - 1; i++) {
    const x0 = edges[i], x1 = edges[i + 1];
    const tr = pr.fork('p' + i);
    if (tr.chance(0.34)) {
      parts.push({ name: `tint${i}`, kind: 'mark', pts: [[x0, -H], [x1, -H], [x1, 4], [x0, 4]], smooth: 0, fill: tr.chance(0.5) ? b.redLight : b.redDark, opacity: tr.range(0.18, 0.34), clip: 'wall', material: 'wood' });
    }
    if (tr.chance(0.16)) {
      const kx = mixn(x0, x1, tr.range(0.3, 0.7)), ky = -H * tr.range(0.2, 0.8), kr = plank * tr.range(0.07, 0.12);
      parts.push({ name: `knot${i}`, kind: 'mark', pts: blob(kx, ky, kr, kr * 1.5, { n: 7, wobble: 0.1, rnd: tr }), fill: b.redDark, opacity: 0.6, clip: 'wall', material: 'wood' });
    }
  }
  seams.forEach((x, i) => {
    const sr = pr.fork('s' + i);
    parts.push({ name: `seam${i}`, kind: 'line', pts: wobblyLine(x, -H + 2, x + sr.jitter(0, 1.5), 2, { n: 3, amp: 1.2, rnd: sr }), color: b.redDark, width: 2.4, taper: [0.15, 0.3], opacity: 0.8, clip: 'wall', material: 'wood' });
  });

  // the damp foot of the wall, splashed with mud
  if (splash > 0) {
    const sp = stream(seed, 'barn/splash');
    const top = [];
    const n = Math.max(6, Math.round(width / 90));
    for (let i = 0; i <= n; i++) top.push([-70 + ((width + 140) * i) / n, -H * splash * sp.range(0.55, 1.35)]);
    parts.push({ name: 'splash', pts: [...top, [width + 70, 20], [-70, 20]], smooth: 0.8, fill: mix(b.redDark, pal.mud.wet, 0.55), clip: 'wall', width: 0, shade: 0, opacity: 0.55, material: 'wood' });
  }

  // nest hole under the eave, with a little straw poking out
  const anchors = {};
  if (nest !== null) {
    const nx = width * nest, ny = -H + fascia * 0.5 + eaveShadow * 0.75, r = H * 0.04;
    const nr = stream(seed, 'barn/nest');
    parts.push({ name: 'nesthole', kind: 'mark', pts: blob(nx, ny, r * 1.25, r, { n: 8, wobble: 0.06, rnd: nr }), fill: b.dark, clip: 'wall', material: 'wood' });
    for (let i = 0; i < 5; i++) {
      const a = rad(nr.range(20, 160)), l = r * nr.range(1.1, 2.1);
      parts.push({ name: `straw${i}`, kind: 'line', pts: [[nx + nr.jitter(0, r * 0.6), ny + r * 0.5], [nx + Math.cos(a) * l, ny + r * 0.5 + Math.sin(a) * l * 0.8]], color: pal.hay.mid, width: Math.max(1.6, r * 0.16), taper: [0, 0.8], material: 'straw' });
    }
    anchors.nest = [nx, ny];
  }

  // the door: two leaves in a white frame, a wooden latch across the middle
  if (door) {
    const { x: dx, w: dw, h: dh } = door;
    const dr = stream(seed, 'barn/door');
    const leafFill = mix(b.red, b.redDark, 0.5);
    parts.push({ name: 'doorframe', pts: softRect(dx, -dh, dw, dh + 4, 4, { rnd: dr, wobble: 0.8 }), fill: b.trim, width: 1, shade: 0.2, material: 'wood' });
    const lw = (dw - tw * 3) / 2;
    [0, 1].forEach((k) => {
      const lx = dx + tw + k * (lw + tw);
      parts.push({ name: `leaf${k}`, pts: softRect(lx, -dh + tw, lw, dh - tw + 6, 3), fill: leafFill, clip: 'doorframe', width: 0, shade: 0.2, material: 'wood',
        shadow: [[lx - 2, -dh + tw - 2], [lx + lw + 2, -dh + tw - 2], [lx + lw + 2, -dh + tw + dh * 0.07], [lx - 2, -dh + tw + dh * 0.09]] });
      const count = Math.max(2, Math.round(lw / (plank * 0.8)));
      for (let i = 1; i < count; i++) {
        const sx = lx + (lw * i) / count + dr.jitter(0, lw / count * 0.12);
        parts.push({ name: `leafseam${k}_${i}`, kind: 'line', pts: wobblyLine(sx, -dh + tw + 3, sx, 2, { n: 3, amp: 1, rnd: dr }), color: b.dark, width: 2.2, taper: [0.2, 0.3], opacity: 0.55, clip: `leaf${k}`, material: 'wood' });
      }
    });
    const ly = -dh * 0.47;
    parts.push({ name: 'latch', pts: softRect(dx + dw / 2 - tw * 2.1, ly, tw * 4.2, tw * 0.62, 3), fill: pal.wood.mid, width: 0.8, shade: 0.3, material: 'wood' });
    parts.push({ name: 'latchpin', kind: 'mark', pts: blob(dx + dw / 2 + tw * 1.35, ly + tw * 0.31, tw * 0.15, tw * 0.15, { n: 6, wobble: 0 }), fill: b.dark, material: 'metal' });
    parts.push({ name: 'step', pts: softPoly([[dx - tw * 0.5, -6], [dx + dw + tw * 0.5, -6], [dx + dw + tw * 1.1, 12], [dx - tw * 1.1, 12]], 4, { rnd: dr, wobble: 1 }), fill: pal.stone.mid, width: 0.8, shade: 0.3, material: 'stone',
      shadow: [[dx - tw * 1.2, 3], [dx + dw + tw * 1.2, 3], [dx + dw + tw * 1.2, 14], [dx - tw * 1.2, 14]] });
    anchors.door = [dx + dw / 2, 12];
  }

  // white trim: corner boards and the fascia under the eave
  if (ends.left) parts.push({ name: 'cornerL', pts: softRect(-2, -H, tw, H + 4, 3), fill: b.trim, width: 1, shade: 0.2, material: 'wood', shadow: [[-4, -H - 2], [tw + 2, -H - 2], [tw + 2, -H + eaveShadow], [-4, -H + eaveShadow]] });
  if (ends.right) parts.push({ name: 'cornerR', pts: softRect(width - tw + 2, -H, tw, H + 4, 3), fill: b.trim, width: 1, shade: 0.2, material: 'wood', shadow: [[width - tw, -H - 2], [width + 4, -H - 2], [width + 4, -H + eaveShadow * 0.9], [width - tw, -H + eaveShadow * 0.9]] });
  parts.push({ name: 'fascia', pts: softRect(xl, -H - fascia * 0.55, xr - xl, fascia, 3), fill: b.trim, width: 1, shade: 0.2, material: 'wood',
    shadow: [[xl - 4, -H + fascia * 0.12], [xr + 4, -H + fascia * 0.12], [xr + 4, -H + fascia], [xl - 4, -H + fascia]] });

  const dripY = -H + fascia * 0.45;
  Object.assign(anchors, { perch: [width * perch, -H - fascia * 0.55], eaveLeft: [Math.max(0, xl), dripY], eaveRight: [Math.min(width, xr), dripY] });
  return figure('barn', parts, { anchors, size: { width, height: H, roof } });
}

// Rain dripping from the eaves: drops hanging on the edge and falling below it. Give it
// the wall's eave line (wall.anchors.eaveLeft / eaveRight in the wall's local units, or
// the placed anchors) and draw it over the wall.
//   fall    how far below the eave the lowest drops are
export function eaveDrips({ x0 = 0, x1 = 1300, y = -320, count = 12, fall = 220, size = 7, seed = 1, color = null, pal = PAL } = {}) {
  const rnd = stream(seed, 'eaveDrips');
  const c = color || mix(pal.water.silver, '#ffffff', 0.5);
  const parts = [];
  for (let i = 0; i < count; i++) {
    const r = rnd.fork('d' + i);
    const x = mixn(x0, x1, (i + r.range(0.15, 0.85)) / count);
    const s = size * r.range(0.8, 1.2);
    // one drop swelling on the edge
    if (r.chance(0.55)) parts.push({ name: `hang${i}`, kind: 'mark', pts: teardrop(x + r.jitter(0, 12), y + s * 1.4, s * 0.8), fill: c, opacity: 0.9, material: 'wet' });
    // and one on its way down, with a thin trail above it
    const d = r.range(0.18, 1) * fall;
    parts.push({ name: `trail${i}`, kind: 'line', pts: [[x, y + d - s * 5.5], [x, y + d - s * 1.4]], color: c, width: Math.max(1.2, s * 0.28), taper: [1, 0], opacity: 0.5, material: 'wet' });
    parts.push({ name: `fall${i}`, kind: 'mark', pts: teardrop(x, y + d, s), fill: c, opacity: 0.92, material: 'wet' });
  }
  return figure('eaveDrips', parts);
}

const BLOOMS = (h) => ({
  pink: { petal: h.pink, shade: h.deep, eye: h.eye },
  deep: { petal: h.deep, shade: h.eye, eye: mix(h.eye, '#40102a', 0.4) },
  blush: { petal: h.blush, shade: h.pink, eye: h.deep },
  white: { petal: h.white, shade: h.blush, eye: mix(h.pollen, h.bud, 0.45) },
});

function leafParts(name, x, y, r, deg, rnd, h, dark) {
  // a round, shallow-lobed hollyhock leaf, its stalk end at x,y, growing toward `deg`
  const a = rad(deg);
  const cx = x + Math.cos(a) * r * 0.95, cy = y + Math.sin(a) * r * 0.95;
  const pts = [];
  const n = 12;
  for (let i = 0; i < n; i++) {
    const t = rad(deg + 180 + (360 * i) / n);
    const k = (i === 0 ? 0.82 : i % 2 ? 1.04 : 0.9) * rnd.range(0.95, 1.05);
    pts.push([cx + Math.cos(t) * r * k, cy + Math.sin(t) * r * k * 0.8]);
  }
  const fill = dark ? h.leafDark : h.leaf;
  const tip = [cx + Math.cos(a) * r * 0.8, cy + Math.sin(a) * r * 0.64];
  return [
    { name, pts, fill, width: 0.6, shade: 0.6, material: 'leaf', shadow: crescent(cx, cy, r * 1.05, r * 0.86, 20, 170, 0.45) },
    { name: name + 'rib', kind: 'line', pts: [[x, y], [cx, cy], tip], color: mix(fill, h.leafDark, 0.7), width: Math.max(1.4, r * 0.06), taper: [0, 0.9], opacity: 0.8, clip: name, material: 'leaf' },
    ...[-1, 1].map((s) => ({ name: `${name}vein${s}`, kind: 'line', pts: [[mixn(x, cx, 0.6), mixn(y, cy, 0.6)], [cx + Math.cos(a + s * 1.1) * r * 0.72, cy + Math.sin(a + s * 1.1) * r * 0.58]], color: mix(fill, h.leafDark, 0.7), width: Math.max(1.1, r * 0.04), taper: [0, 1], opacity: 0.6, clip: name, material: 'leaf' })),
  ];
}

// One hollyhock. Local units, its foot at 0,0, growing to about -height.
//   color    'pink' | 'deep' | 'blush' | 'white', or { petal, shade, eye }
//   lean     -1..1 how far the tip leans left or right
//   blooms   number of open flowers (default from the height)
export function hollyhock({ height = 300, color = 'pink', lean = 0, blooms = 0, seed = 1, pal = PAL } = {}) {
  const h = pal.hollyhock;
  const col = typeof color === 'string' ? BLOOMS(h)[color] || BLOOMS(h).pink : color;
  const rnd = stream(seed, 'hollyhock');
  const H = height;
  const tipX = lean * H * 0.16 + rnd.jitter(0, H * 0.02);
  const sway = rnd.jitter(0, H * 0.035);
  const spine = [[0, 0], [sway * 0.6 + tipX * 0.12, -H * 0.3], [sway + tipX * 0.45, -H * 0.62], [tipX, -H]];
  const at = (t) => {
    const u = clamp(t) * 3, i = Math.min(2, Math.floor(u)), f = u - i;
    return [mixn(spine[i][0], spine[i + 1][0], f), mixn(spine[i][1], spine[i + 1][1], f)];
  };
  const sw = Math.max(5, H * 0.03);
  const parts = [];
  // leaves low on the stalk, the biggest at the foot
  const leaves = rnd.int(3, 5);
  for (let i = 0; i < leaves; i++) {
    const t = mixn(0.03, 0.36, i / Math.max(1, leaves - 1)) + rnd.jitter(0, 0.02);
    const [x, y] = at(t);
    const side = i % 2 ? 1 : -1;
    const r = H * mixn(0.13, 0.075, i / leaves) * rnd.range(0.88, 1.12);
    const deg = side > 0 ? rnd.range(-38, 8) : rnd.range(172, 218);
    parts.push(...leafParts(`leaf${i}`, x, y, r, deg, rnd, h, i % 3 === 0));
  }
  parts.push({ name: 'stalk', pts: ribbon(spine, (u) => mixn(sw, sw * 0.42, u), { per: 4 }), smooth: 0, fill: h.stalk, width: 0.6, shade: 0.4, material: 'leaf' });
  // flowers up the stalk, big below and small above, then buds
  const n = blooms || Math.max(3, Math.round(H / 42));
  const br = stream(seed, 'hollyhock/blooms');
  const flowers = [];
  for (let i = 0; i < n; i++) {
    const t = mixn(0.36, 0.9, n === 1 ? 0.5 : i / (n - 1));
    const [x, y] = at(t);
    const side = (i % 2 ? 1 : -1) * (br.chance(0.12) ? -1 : 1);
    const r = H * mixn(0.082, 0.045, i / n) * br.range(0.9, 1.1);
    flowers.push({ x: x + side * r * br.range(0.45, 0.8), y: y + br.jitter(0, r * 0.2), r, side, i });
  }
  for (let i = 0; i < 3; i++) {
    const [x, y] = at(mixn(0.93, 1, i / 2));
    const r = H * mixn(0.026, 0.016, i / 2);
    const side = i % 2 ? 1 : -1;
    parts.push({ name: `bud${i}`, pts: blob(x + (i < 2 ? side * r * 0.7 : 0), y, r * 0.85, r * 1.15, { n: 7, wobble: 0.05, rnd: br }), fill: i === 0 ? mix(h.bud, col.petal, 0.55) : h.bud, width: 0.6, shade: 0.5, material: 'leaf' });
  }
  for (const f of flowers) {
    const rot = f.side * br.range(8, 26);
    const pts = [];
    const lobes = 5, m = lobes * 2;
    const ph = br.range(0, 72);
    for (let k = 0; k < m; k++) {
      const a = rad(ph + (360 * k) / m), rr = f.r * (k % 2 ? 0.84 : 1.05) * br.range(0.96, 1.04);
      const px = Math.cos(a) * rr, py = Math.sin(a) * rr * 0.9;
      pts.push([f.x + px * Math.cos(rad(rot)) - py * Math.sin(rad(rot)), f.y + px * Math.sin(rad(rot)) + py * Math.cos(rad(rot))]);
    }
    const nm = `bloom${f.i}`;
    const ex = f.x - f.side * f.r * 0.12, ey = f.y + f.r * 0.04;
    parts.push({ name: nm, pts, fill: mix(col.petal, col.shade, br.range(0, 0.14)), width: 0.7, shade: 0.6, light: 0.2, material: 'leaf', shadow: crescent(f.x, f.y, f.r * 1.1, f.r * 1.0, 25, 165, 0.4) });
    for (let k = 0; k < lobes; k++) {
      const a = rad(ph + 36 + (360 * k) / lobes);
      parts.push({ name: `${nm}crease${k}`, kind: 'line', pts: [[ex + Math.cos(a) * f.r * 0.3, ey + Math.sin(a) * f.r * 0.3], [f.x + Math.cos(a) * f.r * 0.78, f.y + Math.sin(a) * f.r * 0.7]], color: col.shade, width: Math.max(1, f.r * 0.05), taper: [0, 1], opacity: 0.45, clip: nm, material: 'leaf' });
    }
    parts.push({ name: `${nm}eye`, kind: 'mark', pts: blob(ex, ey, f.r * 0.36, f.r * 0.33, { n: 7, wobble: 0.08, rnd: br }), fill: col.eye, clip: nm, opacity: 0.9, material: 'leaf' });
    parts.push({ name: `${nm}pollen`, kind: 'mark', pts: blob(ex, ey, f.r * 0.15, f.r * 0.15, { n: 6, wobble: 0.05, rnd: br }), fill: h.pollen, material: 'leaf' });
  }
  return figure('hollyhock', parts, { anchors: { tip: [tipX, -H], foot: [0, 0] } });
}

// A row of hollyhocks along the foot of a wall. Local units, from 0,0 to length,0;
// tall plants stand behind short ones.
//   heights   [min, max]
//   colors    names to draw from, in the proportions wanted
export function hollyhockRow({ length = 600, count = 7, heights = [190, 320], colors = ['pink', 'white', 'pink', 'deep', 'blush', 'white'], seed = 1, pal = PAL } = {}) {
  const rnd = stream(seed, 'hollyhockRow');
  const plants = [];
  for (let i = 0; i < count; i++) {
    const r = rnd.fork('h' + i);
    const x = ((i + r.range(0.22, 0.78)) / count) * length;
    // tall and short alternate, loosely, so the tops make a rhythm and not a hedge
    const tall = i % 2 === 0 ? r.range(0.62, 1) : r.range(0, 0.5);
    const hgt = mixn(heights[0], heights[1], tall);
    plants.push({ x, hgt, fig: hollyhock({ height: hgt, color: colors[(i + r.int(0, 1)) % colors.length], lean: r.jitter(0, 0.5), seed: seed * 389 + i, pal }) });
  }
  plants.sort((a, b) => b.hgt - a.hgt);
  return combine('hollyhocks', plants.map((p) => place(p.fig, { x: p.x, y: 0 })));
}
