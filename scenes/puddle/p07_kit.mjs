// Shared by painter C's pages (07 to 10).
import { figure, place, partBox } from '../../src/figure.mjs';
import { cloud, rain } from '../../src/scenery/index.mjs';
import { rng } from '../../src/core/rng.mjs';

// The page box of one named part of a placed figure (a puddle's 'water' or 'bed').
export function boxOf(fig, name) {
  const { x0, y0, x1, y1 } = partBox(fig.parts.find((p) => p.name === name));
  return [x0, y0, x1, y1];
}

// Clouds for the words band: broad, pale, edgeless, calm enough to letter on.
// spots: [[x, y, w, h, seed], ...]
export function bandClouds({ draw, mood, opacity = 0.3, spots, fill = null }) {
  return spots.map(([x, y, w, h, seed]) => draw(place(cloud({ w, h, seed, soft: true, flat: true, opacity, mood, fill }), { x, y })));
}

// Rain that leaves the words band alone: no streak starts above `from`, and the streaks
// fade in over the next `fade` px, so the band stays flat for the lettering. No streak
// crosses a box of `keep` ([x0, y0, x1, y1]: the faces).
export function rainBelow({ from = 520, fade = 200, keep = [], ...opts }) {
  const fig = rain({ lightAbove: 0, ...opts });
  const hit = (p) => keep.some(([x0, y0, x1, y1]) => Math.max(p.pts[0][0], p.pts[1][0]) > x0 && Math.min(p.pts[0][0], p.pts[1][0]) < x1 && Math.max(p.pts[0][1], p.pts[1][1]) > y0 && Math.min(p.pts[0][1], p.pts[1][1]) < y1);
  const parts = fig.parts.filter((p) => Math.min(p.pts[0][1], p.pts[1][1]) >= from && !hit(p))
    .map((p) => { const y = Math.min(p.pts[0][1], p.pts[1][1]); const k = Math.min(1, 0.25 + 0.75 * (y - from) / fade); return { ...p, opacity: p.opacity * k }; });
  return { ...fig, parts };
}

// Drips falling off wet friends: small teardrops. spots: [[x, y, size], ...] page px.
export function drips({ spots, color = '#f6f1e6', opacity = 0.92 }) {
  const drop = (x, y, s) => [[x, y - s * 1.7], [x + s * 0.45, y - s * 0.5], [x + s * 0.62, y + s * 0.15], [x, y + s * 0.75], [x - s * 0.62, y + s * 0.15], [x - s * 0.45, y - s * 0.5]];
  return figure('drips', spots.map(([x, y, s], i) => ({ name: `drip${i}`, pts: drop(x, y, s), fill: color, width: 0.45, shade: 0.2, light: 1, opacity, material: 'wet' })));
}

// Small plates of dried mud trailing away from the cracked patch: its ragged edge.
// spots: [[x, y, r], ...] page px; squash(y) flattens each one to the ground.
export function strayPlates({ spots, squash, seed = 1, crack = '#5e4532', pale = '#dcc7a9', dry = '#c7ab8b' }) {
  const rnd = rng(seed, 'strayPlates');
  const parts = [];
  spots.forEach(([x, y, r], i) => {
    const q = squash(y), n = 6;
    const a0 = rnd.range(0, 6.283);
    const pts = Array.from({ length: n }, (_, j) => { const a = a0 + (j / n) * 6.283, d = r * rnd.range(0.72, 1.08); return [x + Math.cos(a) * d, y + Math.sin(a) * d * q]; });
    const grow = (k, dy = 0) => pts.map(([px, py]) => [x + (px - x) * k, y + (py - y) * k + dy]);
    parts.push({ name: `gap${i}`, pts: grow(1.16, r * q * 0.06), smooth: 0.55, fill: crack, width: 0, shade: 0, opacity: 0.85, material: 'ground' });
    parts.push({ name: `plate${i}`, pts, smooth: 0.55, fill: rnd.chance(0.5) ? pale : dry, width: 0, shade: 0.3, material: 'ground' });
  });
  return figure('strayPlates', parts);
}
