// The farmyard ground and what lies on it.
//
//   plane({ eye, f, base })          a ground plane seen by a camera: how big and how flat things are at page y
//   yard({ w, h, top, plane })       the mud of the yard, in page coordinates
//   hills({ w, y })                  soft far hills and a hedge line behind the yard, page coordinates
//   cobbles({ count, spread })       a cluster of half-sunk cobbles, local units
//   cobble({ w })                    one big flat cobble with a `top` anchor
//   grassTuft({ h }), grassEdge({ length })   tufts of grass
//   duckPrints({ count })            a trail of webbed footprints
//   vignette({ rx, ry })             a soft wash of ground for a spot picture on open paper
import { rad, ribbon } from '../core/geom.mjs';
import { mix, shift } from '../core/color.mjs';
import { figure, place, combine } from '../figure.mjs';
import { PAL, stream, blob, lens, blade, clamp, mixn, crescent, puffs } from './shapes.mjs';

// A ground plane under a camera that looks level. `eye` is the page y of the eye line
// (the true horizon), `base` the page y where things are drawn at scale 1, `f` the
// focal length in px: a larger f flattens the ground. For a low camera put `eye` just
// above the far edge of the yard, so the ground is a shallow band and everything on it
// lies very flat.
//   scale(y)    size of a thing standing at page y, relative to one standing at `base`
//   squash(y)   height / width of a circle lying on the ground at page y
//   ry(rx, y)   the same as a length
export function plane({ eye = 620, base = 1200, f = 2100 } = {}) {
  const scale = (y) => Math.max(0.02, (y - eye) / (base - eye));
  const squash = (y) => clamp((y - eye) / f, 0.03, 1);
  return { eye, base, f, scale, squash, ry: (rx, y) => rx * squash(y) };
}

// The yard: mud from `top` (page y of its far edge) to the bottom of the page.
//   wet        0..1 how rain-soaked: 1 dark damp patches and glints of sky, 0 pale and dry
//   patches    number of tonal patches
//   pebbles    number of small stones and clods
//   sheen      colour of the glints of sky on wet mud
//   clear      [{ cx, cy, rx, ry }] ellipses to keep free of patches and pebbles (the puddle)
//   stones     number of single cobbles scattered here and there (see cobbles() for clusters)
//   paths      worn ways across the yard, each a list of page points: a paler band, as wide
//              as `pathWidth` (at scale 1) and narrowing with distance
export function yard({ w = 3000, h = 1500, top = 850, plane: pl = plane(), seed = 1, wet = 1, patches = 16, pebbles = 46, sheen = null, clear = [], paths = [], pathWidth = 150, stones = 0, pal = PAL } = {}) {
  const mud = pal.mud;
  const rnd = stream(seed, 'yard');
  const edge = [];
  const n = 12;
  for (let i = 0; i <= n; i++) edge.push([-40 + ((w + 80) * i) / n, top + rnd.jitter(0, 5)]);
  const far = mix(mud.far, mud.dry, 0.5 * (1 - wet));
  const mid = mix(mud.mid, mud.dry, 0.45 * (1 - wet));
  const near = mix(mud.near, mud.mid, 0.5 * (1 - wet));
  const parts = [
    { name: 'ground', pts: [...edge, [w + 40, h + 60], [-40, h + 60]], smooth: 0.6, fill: { stops: [[0, far], [0.22, mix(far, mid, 0.6)], [0.6, mid], [1, near]], from: [0.5, 0], to: [0.5, 1] }, width: 0, shade: 0, material: 'ground' },
  ];
  const free = (x, y, pad = 1) => !clear.some((c) => ((x - c.cx) / (c.rx * pad)) ** 2 + ((y - c.cy) / (c.ry * pad)) ** 2 < 1);
  // broad patches: damp and dark, or drying and pale, flatter the farther away
  const pr = stream(seed, 'yard/patches');
  for (let i = 0; i < patches; i++) {
    const t = (i + pr.range(0.1, 0.9)) / patches;
    const y = top + (h - top) * (0.04 + 0.96 * t ** 1.25);
    const x = pr.range(-0.05, 1.05) * w;
    const rx = pr.range(150, 430) * pl.scale(y);
    const ry = Math.max(6, pl.ry(rx, y) * pr.range(0.75, 1.25));
    const damp = pr.chance(0.25 + 0.6 * wet);
    const tone = damp ? mud.wet : mud.dry;
    if (!free(x, y, 1.05)) continue;
    parts.push({ name: `patch${i}`, pts: blob(x, y, rx, ry, { n: 9, wobble: 0.14, rnd: pr }), fill: tone, clip: 'ground', width: 0, shade: 0, opacity: damp ? pr.range(0.22, 0.4) : pr.range(0.16, 0.3), material: damp ? 'wet' : 'ground' });
    if (damp && wet > 0.5 && pr.chance(0.55)) {
      const sx = x + pr.jitter(0, rx * 0.3), sy = y + pr.jitter(0, ry * 0.2), sl = rx * pr.range(0.25, 0.5);
      parts.push({ name: `sheen${i}`, kind: 'mark', pts: lens(sx - sl, sy, sx + sl, sy, Math.max(1.5, ry * 0.09)), fill: sheen || pal.water.silver, clip: 'ground', opacity: 0.4, material: 'wet' });
    }
  }
  // worn ways: trodden paler, with a firmer middle
  paths.forEach((pts, i) => {
    const wide = (k) => (u, p) => Math.max(4, pathWidth * k * pl.scale(p[1]) * (0.55 + 0.45 * Math.sin(Math.PI * Math.min(1, u * 1.15 + 0.2))));
    parts.push({ name: `path${i}`, pts: ribbon(pts, wide(1), { per: 6 }), smooth: 0, fill: mud.dry, clip: 'ground', width: 0, shade: 0, opacity: 0.3, material: 'ground' });
    parts.push({ name: `pathcore${i}`, pts: ribbon(pts, wide(0.5), { per: 6 }), smooth: 0, fill: mud.pale, clip: 'ground', width: 0, shade: 0, opacity: 0.22, material: 'ground' });
  });
  // long low ridges, following the lie of the land
  const rr = stream(seed, 'yard/ridges');
  for (let i = 0; i < 7; i++) {
    const y = top + (h - top) * rr.range(0.08, 0.95);
    const x = rr.range(0, 1) * w, l = rr.range(160, 420) * pl.scale(y), sag = pl.ry(l, y) * rr.range(-0.12, 0.12);
    if (!free(x, y, 1.15)) continue;
    parts.push({ name: `ridge${i}`, kind: 'line', pts: [[x - l, y], [x, y + sag], [x + l, y + rr.jitter(0, 3)]], color: i % 2 ? mud.near : mud.pale, width: Math.max(1.5, 4 * pl.scale(y)), taper: [1, 1], opacity: 0.22, clip: 'ground', material: 'ground' });
  }
  // pebbles and clods
  const pb = stream(seed, 'yard/pebbles');
  for (let i = 0; i < pebbles; i++) {
    const y = top + (h - top) * pb.range(0.03, 1) ** 0.9;
    const x = pb.range(0, 1) * w;
    const r = pb.range(4, 11) * pl.scale(y);
    const stone = pb.chance(0.4);
    const fillc = stone ? pb.pick([pal.stone.light, pal.stone.mid]) : pb.pick([mud.near, mud.wet, mud.dry]);
    if (!free(x, y, 1.12)) continue;
    parts.push({ name: `pebble${i}`, kind: 'mark', pts: blob(x, y, r, Math.max(1.2, r * mixn(0.4, 0.7, pl.squash(y))), { n: 6, wobble: 0.15, rnd: pb }), fill: fillc, opacity: stone ? 0.9 : 0.6, material: stone ? 'stone' : 'ground' });
  }
  // single cobbles, here and there
  const sb = stream(seed, 'yard/stones');
  const placed = [];
  let guard = 0;
  while (placed.length < stones && guard++ < stones * 30) {
    const y = top + (h - top) * sb.range(0.06, 0.98) ** 0.85;
    const x = sb.range(0.01, 0.99) * w;
    const rx = sb.range(17, 30) * pl.scale(y);
    if (!free(x, y, 1.14) || placed.some((q) => Math.hypot(q[0] - x, (q[1] - y) * 3) < 150 * pl.scale(y))) continue;
    placed.push([x, y, rx]);
  }
  placed.sort((a, b) => a[1] - b[1]).forEach(([x, y, rx], i) => {
    parts.push(...stoneParts(`y${i}`, x, y, rx, rx * mixn(0.42, 0.7, pl.squash(y)), sb.fork('s' + i), pal));
  });
  return figure('yard', parts, { plane: pl });
}

// Far hills behind the yard, palest at the back, and a hedge of round bushes in front of
// them. Page coordinates; `y` is the base line (the far edge of the yard).
//   layers   [{ rise, amp, fill }] back to front; rise = height of the crest above y
//   hedge    { rise, fill, count } or null
export function hills({ w = 3000, y = 850, seed = 1, layers = null, hedge = {}, x0 = 0, x1 = w, pal = PAL } = {}) {
  const g = pal.grass;
  const L = layers || [
    { rise: 150, amp: 46, fill: mix(g.hill, '#e4ebe6', 0.45) },
    { rise: 92, amp: 30, fill: g.hill },
  ];
  const parts = [];
  L.forEach((l, i) => {
    const rnd = stream(seed, 'hills/' + i);
    const ph = rnd.range(0, 6.28), k = rnd.range(1.3, 2.2);
    const pts = [];
    const n = 16;
    for (let j = 0; j <= n; j++) {
      const x = x0 - 40 + ((x1 - x0 + 80) * j) / n;
      const u = j / n;
      pts.push([x, y - l.rise + l.amp * (Math.sin(u * Math.PI * k + ph) * 0.6 + Math.sin(u * Math.PI * k * 2.3 + ph * 1.7) * 0.4)]);
    }
    parts.push({ name: `hill${i}`, pts: [...pts, [x1 + 40, y + 30], [x0 - 40, y + 30]], smooth: 0.9, fill: l.fill, width: 0, shade: 0, material: 'leaf' });
  });
  if (hedge) {
    const rnd = stream(seed, 'hills/hedge');
    const rise = hedge.rise ?? 44;
    const count = hedge.count ?? Math.round((x1 - x0) / 95);
    const steps = Math.max(140, Math.round((x1 - x0) / 3));
    const circles = [];
    for (let i = 0; i < count; i++) {
      const r = rise * rnd.range(0.5, 1.15) * (rnd.chance(0.14) ? 1.55 : 1);
      circles.push([x0 + ((x1 - x0) * (i + rnd.range(0.2, 0.8))) / count, y - r * 0.5, r]);
    }
    parts.push({ name: 'hedge', pts: puffs(circles, { base: y + 20, steps }), smooth: 0, fill: hedge.fill || g.hedge, width: 0, shade: 0, material: 'leaf' });
  }
  return figure('hills', parts);
}

function stoneParts(i, x, y, rx, ry, rnd, pal, { flat = false } = {}) {
  const st = pal.stone;
  const base = rnd.pick([st.light, st.mid, st.mid, mix(st.mid, pal.mud.dry, 0.35), mix(st.light, st.moss, 0.18)]);
  const pts = blob(x, y - ry * (flat ? 0.5 : 0.7), rx, ry, { n: 8, wobble: flat ? 0.05 : 0.09, rnd });
  return [
    { name: `socket${i}`, kind: 'mark', pts: blob(x + rx * 0.04, y - ry * 0.42, rx * 1.12, ry * 0.95, { n: 8, wobble: 0.05, rnd }), fill: pal.mud.dark, opacity: 0.55, material: 'ground' },
    { name: `stone${i}`, pts, fill: base, width: 0.7, light: 0.3, material: 'stone',
      shadow: crescent(x, y - ry * (flat ? 0.5 : 0.7), rx * 1.02, ry * 1.02, 10, 170, flat ? 0.3 : 0.42) },
    { name: `top${i}`, kind: 'mark', pts: blob(x - rx * 0.16, y - ry * (flat ? 0.72 : 1.0), rx * 0.56, ry * (flat ? 0.4 : 0.3), { n: 7, wobble: 0.08, rnd }), fill: mix(base, '#ffffff', 0.32), clip: `stone${i}`, opacity: 0.75, material: 'stone' },
  ];
}

// A cluster of cobbles half sunk in the mud. Local units, centre at 0,0.
//   spread   radius of the cluster     squash   height / width of the ground at this depth
//   size     [min, max] stone radius
export function cobbles({ count = 9, spread = 120, squash = 0.3, size = [18, 34], seed = 1, pal = PAL } = {}) {
  const rnd = stream(seed, 'cobbles');
  const stones = [];
  let guard = 0;
  while (stones.length < count && guard++ < count * 40) {
    const a = rnd.range(0, 6.283), d = Math.sqrt(rnd.next()) * spread;
    const x = Math.cos(a) * d, y = Math.sin(a) * d * squash;
    const rx = rnd.range(size[0], size[1]);
    const ry = rx * mixn(0.42, 0.7, squash) * rnd.range(0.9, 1.1);
    if (stones.some((s) => ((s.x - x) / (s.rx + rx)) ** 2 + ((s.y - y) / ((s.ry + ry) * 0.72)) ** 2 < 0.85)) continue;
    stones.push({ x, y, rx, ry });
  }
  stones.sort((a, b) => a.y - b.y);
  const parts = stones.flatMap((s, i) => stoneParts(i, s.x, s.y, s.rx, s.ry, rnd.fork('s' + i), pal));
  return figure('cobbles', parts);
}

// One big flat cobble, for someone small to rest on. anchors.top is where they sit.
export function cobble({ w = 120, squash = 0.3, seed = 1, pal = PAL } = {}) {
  const rnd = stream(seed, 'cobble');
  const rx = w / 2, ry = rx * mixn(0.3, 0.55, squash);
  return figure('cobble', stoneParts(0, 0, 0, rx, ry, rnd, pal, { flat: true }), { anchors: { top: [0, -ry * 0.78] } });
}

// A tuft of grass: a few leaf blades as shapes and thin stems as lines. Local units,
// the root at 0,0.
//   tone   -1 dark (near, in shade) ... 1 light (far, in sun)
export function grassTuft({ h = 60, blades = 6, spread = 0.9, seed = 1, tone = 0, lean = 0, pal = PAL } = {}) {
  const g = pal.grass;
  const rnd = stream(seed, 'tuft');
  const greens = tone > 0.5 ? [g.light, g.mid, mix(g.light, g.far, 0.5)] : tone < -0.5 ? [g.dark, g.mid, shift(g.dark, 0, 0, -0.04)] : [g.mid, g.dark, g.light];
  const parts = [];
  const order = [];
  for (let i = 0; i < blades; i++) order.push(i);
  // outer blades first so the tall middle ones overlap them
  order.sort((a, b) => Math.abs(b - (blades - 1) / 2) - Math.abs(a - (blades - 1) / 2));
  for (const i of order) {
    const t = blades === 1 ? 0.5 : i / (blades - 1);
    const a = (t - 0.5) * 2;
    const ang = a * 38 * spread + rnd.jitter(0, 7) + lean * 20;
    const len = h * (1 - 0.42 * Math.abs(a)) * rnd.range(0.8, 1.08);
    const bx = a * h * 0.13, tx = bx + Math.sin(rad(ang)) * len, ty = -Math.cos(rad(ang)) * len;
    parts.push({ name: `blade${i}`, group: 'tuft', pts: blade(bx, 0, tx, ty, { width: h * rnd.range(0.14, 0.2), bend: a * 0.35 + rnd.jitter(0, 0.12) + lean * 0.3, n: 5 }), fill: greens[i % greens.length], width: 0.5, shade: 0.4, material: 'leaf' });
  }
  const stems = Math.max(2, Math.round(blades / 2));
  for (let i = 0; i < stems; i++) {
    const a = rnd.range(-1, 1);
    const ang = a * 46 * spread + lean * 20, len = h * rnd.range(0.55, 1.12);
    const bx = a * h * 0.1;
    parts.push({ name: `stem${i}`, kind: 'line', pts: [[bx, 0], [bx + Math.sin(rad(ang)) * len * 0.45 - a * 2, -Math.cos(rad(ang)) * len * 0.55], [bx + Math.sin(rad(ang * 1.5)) * len, -Math.cos(rad(ang * 1.2)) * len]], color: rnd.pick([g.dark, g.mid]), width: Math.max(1.6, h * 0.035), taper: [0, 1], material: 'leaf' });
  }
  return figure('tuft', parts, { contact: null });
}

// Tufts along a line: the foot of a wall, a fence, the edge of the yard. Local units,
// from 0,0 to length,0. `gaps` 0..1 leaves stretches bare.
export function grassEdge({ length = 600, count = 0, h = [34, 70], seed = 1, gaps = 0.3, tone = 0, pal = PAL } = {}) {
  const rnd = stream(seed, 'grassEdge');
  const n = count || Math.round(length / 46);
  const tufts = [];
  for (let i = 0; i < n; i++) {
    const r = rnd.fork('t' + i);
    if (r.chance(gaps)) continue;
    const x = ((i + r.range(0.1, 0.9)) / n) * length;
    const hh = r.range(h[0], h[1]);
    tufts.push(place(grassTuft({ h: hh, blades: r.int(4, 7), seed: seed * 977 + i, tone, lean: r.jitter(0, 0.4), pal }), { x, y: r.jitter(0, 3) }));
  }
  return combine('grassEdge', tufts);
}

// One webbed footprint about `s` long, its toes toward `deg` (0 = up the page). Drawn
// as a small fan with three round lobes along its front edge and a narrow heel: three
// thin toes meeting at a point read as an arrow pointing the wrong way.
function webPrint(s, deg, squash) {
  const c = Math.cos(rad(deg)), sn = Math.sin(rad(deg));
  const T = ([px, py]) => [(px * c - py * sn) * s, (px * sn + py * c) * s * squash];
  const fan = [[0, 0.36], [-0.3, 0.12], [-0.6, -0.1], [-0.57, -0.32], [-0.36, -0.37], [-0.22, -0.25], [-0.17, -0.5], [0, -0.6], [0.17, -0.5], [0.22, -0.25], [0.36, -0.37], [0.57, -0.32], [0.6, -0.1], [0.3, 0.12]];
  const creases = [[-0.22, -0.25], [0.22, -0.25]].map((n) => [[0, 0.26], [n[0] * 0.6, n[1] * 0.6 + 0.08], n]);
  return { fan: fan.map(T), creases: creases.map((l) => l.map(T)) };
}

// A trail of webbed duckling footprints pressed into mud. Local units; the trail starts
// at 0,0 and follows `path` (points; default a gentle curve up and to the right).
//   size     length of one print       gauge   half the distance between left and right feet
//   squash   height / width of the ground (prints lie flat)
// anchors.end is where the trail stops.
export function duckPrints({ count = 9, path = null, size = 22, gauge = 13, squash = 0.5, seed = 1, color = null, opacity = 0.75, pal = PAL } = {}) {
  const rnd = stream(seed, 'duckPrints');
  const P = path || [[0, 0], [70, -34], [150, -52], [240, -58]];
  const seg = [];
  let total = 0;
  for (let i = 1; i < P.length; i++) { const l = Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]); seg.push(l); total += l; }
  const at = (d) => {
    let i = 0;
    while (i < seg.length - 1 && d > seg[i]) { d -= seg[i]; i++; }
    const t = clamp(d / seg[i]);
    const a = P[i], b = P[i + 1];
    return { x: mixn(a[0], b[0], t), y: mixn(a[1], b[1], t), dir: Math.atan2((b[1] - a[1]) / squash, b[0] - a[0]) };
  };
  const c = color || pal.mud.wet;
  const light = mix(c, pal.mud.dry, 0.6);
  const parts = [];
  for (let i = 0; i < count; i++) {
    const p = at((total * (i + 0.5)) / count);
    const side = i % 2 ? 1 : -1;
    const nx = -Math.sin(p.dir), ny = Math.cos(p.dir);
    const x = p.x + nx * gauge * side + rnd.jitter(0, size * 0.06), y = p.y + ny * gauge * side * squash + rnd.jitter(0, size * 0.04);
    // ducklings walk pigeon-toed: each foot turns in toward the line of the trail
    const deg = (p.dir * 180) / Math.PI + 90 - side * 16 + rnd.jitter(0, 6);
    // the prints lie flat, but not so flat that the lobes close up
    const f = webPrint(size, deg, Math.max(squash, 0.62));
    const mv = ([px, py]) => [x + px, y + py];
    parts.push({ name: `print${i}`, kind: 'mark', pts: f.fan.map(mv), smooth: 0.8, fill: c, opacity, material: 'ground' });
    f.creases.forEach((l, k) => parts.push({ name: `print${i}crease${k}`, kind: 'line', pts: l.map(mv), color: light, width: Math.max(1, size * 0.045), taper: [0.6, 0.2], opacity: 0.6, clip: `print${i}`, material: 'ground' }));
  }
  const end = at(total);
  return figure('duckPrints', parts, { anchors: { end: [end.x, end.y] } });
}

// A soft wash of ground for a spot picture on open paper: no hard edge, no horizon.
// Local units, centre at 0,0.
export function vignette({ rx = 520, ry = 150, seed = 1, fill = null, pal = PAL } = {}) {
  const rnd = stream(seed, 'vignette');
  const c = fill || mix(pal.mud.dry, pal.paper, 0.35);
  const parts = [
    { name: 'wash0', kind: 'mark', pts: blob(0, 0, rx, ry, { n: 14, wobble: 0.1, rnd }), fill: mix(c, pal.paper, 0.55), material: 'ground' },
    { name: 'wash1', kind: 'mark', pts: blob(rx * 0.03, ry * 0.06, rx * 0.84, ry * 0.8, { n: 13, wobble: 0.1, rnd }), fill: mix(c, pal.paper, 0.25), material: 'ground' },
    { name: 'wash2', kind: 'mark', pts: blob(-rx * 0.02, ry * 0.1, rx * 0.62, ry * 0.58, { n: 12, wobble: 0.1, rnd }), fill: c, material: 'ground' },
  ];
  for (let i = 0; i < 7; i++) {
    const a = rnd.range(0, 6.283), d = rnd.range(0.86, 1.12);
    const r = rnd.range(3, 8);
    parts.push({ name: `fleck${i}`, kind: 'mark', pts: blob(Math.cos(a) * rx * d, Math.sin(a) * ry * d, r * 1.6, r * 0.7, { n: 6, wobble: 0.15, rnd }), fill: mix(c, pal.paper, 0.4), material: 'ground' });
  }
  return figure('vignette', parts);
}
