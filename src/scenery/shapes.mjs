// Point-list builders for scenery. Everything returns control points for the
// part model (src/figure.mjs); randomness comes in as a seeded stream.
import { rad } from '../core/geom.mjs';
import { rng } from '../core/rng.mjs';
import defaultPalette from '../../cast/puddle/palette.mjs';

export const PAL = defaultPalette;
export const stream = (seed, label) => rng(seed, label);
export const clamp = (v, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));
export const mixn = (a, b, t) => a + (b - a) * t;

// An organic closed blob around an ellipse: n points, each pushed in or out a little.
export function blob(cx, cy, rx, ry, { n = 10, wobble = 0.06, rnd = null, rot = 0, start = -90, turn = 0.18 } = {}) {
  const out = [];
  const c = Math.cos(rad(rot)), s = Math.sin(rad(rot));
  for (let i = 0; i < n; i++) {
    const a = rad(start + (360 * i) / n + (rnd ? rnd.jitter(0, (360 / n) * turn) : 0));
    const k = 1 + (rnd ? rnd.jitter(0, wobble) : 0);
    const x = rx * k * Math.cos(a), y = ry * k * Math.sin(a);
    out.push([cx + x * c - y * s, cy + x * s + y * c]);
  }
  return out;
}

// A polygon with softened corners, for use with smooth: 1. Each corner turns through two
// points close to it; along each edge the points then step away from the corner in
// growing strides, because a Catmull-Rom curve overshoots where a short span meets a
// long one. `bow` pushes the middle of long edges sideways a little for a hand-cut look.
export function softPoly(corners, r = 4, { rnd = null, wobble = 0, bow = 0 } = {}) {
  const n = corners.length;
  const out = [];
  const j = (p) => (rnd && wobble ? [p[0] + rnd.jitter(0, wobble), p[1] + rnd.jitter(0, wobble)] : p);
  const radius = (i) => {
    const p = corners[i], a = corners[(i - 1 + n) % n], b = corners[(i + 1) % n];
    return Math.min(r, Math.hypot(p[0] - a[0], p[1] - a[1]) / 5, Math.hypot(b[0] - p[0], b[1] - p[1]) / 5);
  };
  for (let i = 0; i < n; i++) {
    const p = corners[i], b = corners[(i + 1) % n];
    const l = Math.hypot(b[0] - p[0], b[1] - p[1]) || 1;
    const u = [(b[0] - p[0]) / l, (b[1] - p[1]) / l];
    const strides = (rr) => {
      const o = [rr * 0.75, rr * 2];
      let step = rr * 1.25;
      for (;;) { step *= 2.6; const next = o[o.length - 1] + step; if (next > l / 2 - step * 0.4) break; o.push(next); }
      return o;
    };
    const fromA = strides(radius(i)), fromB = strides(radius((i + 1) % n)).map((d) => l - d).reverse();
    const ds = [...fromA];
    const gap = fromB[0] - fromA[fromA.length - 1];
    const lastStep = Math.max(fromA[fromA.length - 1] - (fromA[fromA.length - 2] || 0), 1e-6);
    if (gap > lastStep * 3.2) ds.push(l / 2);
    ds.push(...fromB);
    const side = rnd && bow ? rnd.jitter(0, bow) : 0;
    for (const d of ds) {
      const k = side * Math.sin((Math.PI * d) / l);
      out.push(j([p[0] + u[0] * d - u[1] * k, p[1] + u[1] * d + u[0] * k]));
    }
  }
  return out;
}

export const softRect = (x, y, w, h, r = 4, opts = {}) => softPoly([[x, y], [x + w, y], [x + w, y + h], [x, y + h]], r, opts);

// A lens: two tips and a belly each side (b1 to the left of the direction of travel,
// b2 to the right). Leaves, streaks of light, blades.
export function lens(x0, y0, x1, y1, b1, b2 = b1, { fat = 0.5 } = {}) {
  const dx = x1 - x0, dy = y1 - y0;
  const l = Math.hypot(dx, dy) || 1;
  const nx = dy / l, ny = -dx / l;
  const at = (t, b) => [x0 + dx * t + nx * b, y0 + dy * t + ny * b];
  const q = fat - 0.3, r = fat + 0.3;
  return [[x0, y0], at(q, b1 * 0.8), at(fat, b1), at(r, b1 * 0.8), [x1, y1], at(r, -b2 * 0.8), at(fat, -b2), at(q, -b2 * 0.8)];
}

// A curved, tapered blade: from a base point along a quadratic curve to a tip.
// Returns a closed outline, widest at `belly` along its length.
export function blade(bx, by, tx, ty, { width = 6, bend = 0, belly = 0.3, n = 6, base = 0.6 } = {}) {
  const mx = (bx + tx) / 2 + bend * (ty - by) * -0.5, my = (by + ty) / 2 + bend * (tx - bx) * 0.5;
  const pt = (t) => { const u = 1 - t; return [u * u * bx + 2 * u * t * mx + t * t * tx, u * u * by + 2 * u * t * my + t * t * ty]; };
  const L = [], R = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const p = pt(t), q = pt(Math.min(1, t + 0.02)), o = pt(Math.max(0, t - 0.02));
    const l = Math.hypot(q[0] - o[0], q[1] - o[1]) || 1;
    const nx = -(q[1] - o[1]) / l, ny = (q[0] - o[0]) / l;
    const w = (t < belly ? mixn(base, 1, t / belly) : Math.pow(1 - (t - belly) / (1 - belly), 0.8)) * width / 2;
    if (i === n) { L.push(p); break; }
    L.push([p[0] + nx * w, p[1] + ny * w]);
    R.push([p[0] - nx * w, p[1] - ny * w]);
  }
  return L.concat(R.reverse());
}

// A nearly straight hand-drawn line.
export function wobblyLine(x0, y0, x1, y1, { n = 3, amp = 1.5, rnd = null } = {}) {
  const out = [];
  const l = Math.hypot(x1 - x0, y1 - y0) || 1;
  const nx = -(y1 - y0) / l, ny = (x1 - x0) / l;
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const d = rnd && i > 0 && i < n ? rnd.jitter(0, amp) : 0;
    out.push([x0 + (x1 - x0) * t + nx * d, y0 + (y1 - y0) * t + ny * d]);
  }
  return out;
}

// Part of an ellipse as an open line of points (degrees, clockwise on screen from the right).
export function arc(cx, cy, rx, ry, a0, a1, n = 8) {
  const out = [];
  for (let i = 0; i <= n; i++) {
    const a = rad(a0 + ((a1 - a0) * i) / n);
    out.push([cx + rx * Math.cos(a), cy + ry * Math.sin(a)]);
  }
  return out;
}

// A crescent between two arcs of ellipses, as a closed shape.
export function crescent(cx, cy, rx, ry, a0, a1, thick, n = 10) {
  const outer = arc(cx, cy, rx, ry, a0, a1, n);
  const inner = [];
  for (let i = n - 1; i >= 1; i--) {
    const t = i / n;
    const a = rad(a0 + (a1 - a0) * t);
    const k = 1 - thick * Math.sin(Math.PI * t);
    inner.push([cx + rx * k * Math.cos(a), cy + ry * k * Math.sin(a)]);
  }
  return outer.concat(inner);
}

// The silhouette of a row of overlapping discs sitting on a flat base: clouds, bushes,
// tree crowns. circles: [[cx, cy, r], ...]; the base is the line y = base.
export function puffs(circles, { base = 0, steps = 96 } = {}) {
  // the end points sit exactly on a circle's edge: allow for rounding there
  const EPS = 1e-9;
  const x0 = Math.min(...circles.map(([cx, , r]) => cx - r)), x1 = Math.max(...circles.map(([cx, , r]) => cx + r));
  const nearestY = (x) => circles.reduce((best, c) => (Math.abs(c[0] - x) - c[2] < best[0] ? [Math.abs(c[0] - x) - c[2], c[1]] : best), [Infinity, 0])[1];
  const top = (x) => {
    let y = Infinity;
    for (const [cx, cy, r] of circles) { const d = r * r - (x - cx) * (x - cx); if (d >= -EPS * r * r) y = Math.min(y, cy - Math.sqrt(Math.max(0, d))); }
    return y === Infinity ? Math.min(base, nearestY(x)) : Math.min(y, base);
  };
  const bottom = (x) => {
    let y = -Infinity;
    for (const [cx, cy, r] of circles) { const d = r * r - (x - cx) * (x - cx); if (d >= -EPS * r * r) y = Math.max(y, cy + Math.sqrt(Math.max(0, d))); }
    return y === -Infinity ? Math.min(base, nearestY(x)) : Math.min(y, base);
  };
  const xs = [];
  for (let i = 0; i <= steps; i++) xs.push(x0 + (x1 - x0) * (1 - Math.cos((Math.PI * i) / steps)) / 2);
  const up = xs.map((x) => [x, top(x)]);
  const down = xs.slice(1, -1).reverse().map((x) => [x, bottom(x)]);
  return up.concat(down);
}

// Scale a point list about a centre.
export const scalePts = (pts, k, cx = 0, cy = 0, ky = k) => pts.map(([x, y]) => [cx + (x - cx) * k, cy + (y - cy) * ky]);
export const shiftPts = (pts, dx, dy) => pts.map(([x, y]) => [x + dx, y + dy]);
