// Shape builders for character rigs. Everything returns control points
// ([[x, y], ...]) for a part's `pts`, in the caller's local units.
import { rad, sample, normals, lerpPt, dist } from '../core/geom.mjs';

export const lerpPts = (a, b, t) => a.map((p, i) => lerpPt(p, b[i], t));
export const clamp = (v, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));
export const mixNum = (a, b, t) => a + (b - a) * t;
export const smoothstep = (t) => { const c = clamp(t); return c * c * (3 - 2 * c); };

// A round form with a radius that varies by angle. radius(deg) is a
// multiplier of r; deg runs clockwise on screen from 3 o'clock.
export function blob(cx, cy, r, { n = 16, rx = 1, ry = 1, rot = 0, start = -90, radius = null } = {}) {
  const out = [];
  const c = Math.cos(rad(rot)), s = Math.sin(rad(rot));
  for (let i = 0; i < n; i++) {
    const deg = start + (360 * i) / n;
    const k = radius ? radius(((deg % 360) + 360) % 360) : 1;
    const x = r * rx * k * Math.cos(rad(deg)), y = r * ry * k * Math.sin(rad(deg));
    out.push([cx + x * c - y * s, cy + x * s + y * c]);
  }
  return out;
}

// A soft bump of a radius function around `at` degrees, `width` degrees wide.
export const bump = (deg, at, width, amount) => {
  let d = Math.abs(deg - at) % 360;
  if (d > 180) d = 360 - d;
  return d >= width ? 0 : amount * (0.5 + 0.5 * Math.cos((Math.PI * d) / width));
};

// Evenly spaced points along a polyline.
export function resample(pts, n, closed = true) {
  const src = closed ? pts.concat([pts[0]]) : pts;
  const acc = [0];
  for (let i = 1; i < src.length; i++) acc.push(acc[i - 1] + dist(src[i - 1], src[i]));
  const total = acc[acc.length - 1];
  if (!total) return pts.slice(0, 1);
  const out = [];
  const count = closed ? n : n - 1;
  let j = 1;
  for (let i = 0; i < n; i++) {
    const d = (total * i) / count;
    while (j < src.length - 1 && acc[j] < d) j++;
    const span = acc[j] - acc[j - 1] || 1;
    out.push(lerpPt(src[j - 1], src[j], clamp((d - acc[j - 1]) / span)));
  }
  return out;
}

// Convex hull (monotone chain), returned as an evenly resampled closed shape.
// Used for the silhouette of a solid built from projected 3D outlines.
export function hull(points, n = 36) {
  const p = points.map((q) => [q[0], q[1]]).sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  if (p.length < 3) return p;
  const cross = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lower = [];
  for (const q of p) { while (lower.length >= 2 && cross(lower[lower.length - 2], lower[lower.length - 1], q) <= 0) lower.pop(); lower.push(q); }
  const upper = [];
  for (let i = p.length - 1; i >= 0; i--) { const q = p[i]; while (upper.length >= 2 && cross(upper[upper.length - 2], upper[upper.length - 1], q) <= 0) upper.pop(); upper.push(q); }
  const h = lower.slice(0, -1).concat(upper.slice(0, -1));
  return n ? resample(h, n, true) : h;
}

// Dense points along an open smooth curve through `line`.
export const curve = (line, per = 8) => (line.length > 2 ? sample(line, { closed: false, per }) : sample(line, { closed: false, smooth: 0, per })).map((p) => [p[0], p[1]]);

// A tube around a centre line: width(u) is the full width at u in 0..1.
// Round caps close both ends (flatStart / flatEnd leave an end square); a
// width near zero gives a point instead.
export function tube(line, width, { per = 8, cap = 5, flatEnd = false, flatStart = false } = {}) {
  const s = sample(line, { closed: false, smooth: line.length > 2 ? 1 : 0, per });
  const nn = normals(s, false);
  const w = (u) => (typeof width === 'function' ? width(u) : width) / 2;
  const L = [], R = [];
  s.forEach((p, i) => { const h = w(p[2]); L.push([p[0] + nn[i][0] * h, p[1] + nn[i][1] * h]); R.push([p[0] - nn[i][0] * h, p[1] - nn[i][1] * h]); });
  const capPts = (i, sign) => {
    const h = w(s[i][2]);
    if (h < 0.05) return [];
    const n = nn[i], t = [-n[1] * sign, n[0] * sign];
    const out = [];
    for (let k = 1; k < cap; k++) {
      const a = (Math.PI * k) / cap;
      out.push([s[i][0] + h * (sign * n[0] * Math.cos(a) + t[0] * Math.sin(a)), s[i][1] + h * (sign * n[1] * Math.cos(a) + t[1] * Math.sin(a))]);
    }
    return out;
  };
  return L.concat(flatEnd ? [] : capPts(s.length - 1, 1), R.reverse(), flatStart ? [] : capPts(0, -1));
}

// Bend local points whose length runs along +x from 0 to len: the spine
// becomes a circular arc turning `deg` in total (positive turns clockwise on
// screen). Width (y) stays perpendicular to the spine.
export function bendPts(pts, len, deg) {
  if (Math.abs(deg) < 0.01) return pts.map((p) => [p[0], p[1]]);
  const k = rad(deg) / len;
  return pts.map(([x, y]) => {
    const a = k * x;
    return [Math.sin(a) / k - y * Math.sin(a), (1 - Math.cos(a)) / k + y * Math.cos(a)];
  });
}

// Put local points (length along +x) at a root, pointing along `deg`.
export function aim(pts, root, deg, scale = 1) {
  const c = Math.cos(rad(deg)) * scale, s = Math.sin(rad(deg)) * scale;
  return pts.map(([x, y]) => [root[0] + x * c - y * s, root[1] + x * s + y * c]);
}

// Rotate points progressively about a root: a point at fraction t of the list
// turns deg * t^power. For open centre lines (a tuft or a tail that sways or droops).
export function sway(line, deg, power = 1.3) {
  const [rx, ry] = line[0];
  const n = line.length - 1 || 1;
  return line.map(([x, y], i) => {
    const a = rad(deg * (i / n) ** power);
    const c = Math.cos(a), s = Math.sin(a);
    return [rx + (x - rx) * c - (y - ry) * s, ry + (x - rx) * s + (y - ry) * c];
  });
}

// A leaf: `base` of its width at the root, widest at `belly` of its length,
// closing to a tip. Local points along +x; `tip` 0 pointed .. 1 blunt; `under`
// scales the lower edge.
export function leaf(len, width, { belly = 0.5, base = 0.35, tip = 0.3, under = 1, n = 7 } = {}) {
  const h = width / 2;
  const e = 1.15 - 0.75 * clamp(tip);
  const half = (u) => (u < belly ? base + (1 - base) * Math.sin((Math.PI / 2) * (u / belly)) : Math.cos((Math.PI / 2) * ((u - belly) / (1 - belly))) ** e);
  const top = [];
  for (let i = 0; i < n; i++) { const u = (i / n) ** 0.9; top.push([len * u, -h * half(u)]); }
  const bottom = top.slice().reverse().map(([x, y]) => [x, -y * under]);
  return top.concat([[len, 0]], bottom);
}

// A heart, point down, about `size` wide.
export function heart(cx, cy, size, rot = 0, n = 30) {
  const out = [];
  const c = Math.cos(rad(rot)), s = Math.sin(rad(rot));
  for (let i = 0; i < n; i++) {
    const t = (2 * Math.PI * i) / n;
    const x = (16 * Math.sin(t) ** 3) / 32, y = -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) / 32 - 0.08;
    out.push([cx + size * (x * c - y * s), cy + size * (x * s + y * c)]);
  }
  return out;
}

// An arc as an open line: from angle a0 to a1 (degrees, clockwise on screen).
export function arc(cx, cy, rx, ry, a0, a1, n = 7, rot = 0) {
  const out = [];
  const c = Math.cos(rad(rot)), s = Math.sin(rad(rot));
  for (let i = 0; i < n; i++) {
    const a = rad(a0 + ((a1 - a0) * i) / (n - 1));
    const x = rx * Math.cos(a), y = ry * Math.sin(a);
    out.push([cx + x * c - y * s, cy + x * s + y * c]);
  }
  return out;
}

// A spiral centre line: starts at `from`, winds `turns` around a centre that
// sits r0 away along `deg`, the radius going from r0 to r1.
export function spiral(from, deg, r0, r1, turns, dir = 1, n = 18) {
  const c = [from[0] + r0 * Math.cos(rad(deg)), from[1] + r0 * Math.sin(rad(deg))];
  const out = [];
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1);
    const a = rad(deg + 180 + dir * 360 * turns * t);
    const r = r0 + (r1 - r0) * t;
    out.push([c[0] + r * Math.cos(a), c[1] + r * Math.sin(a)]);
  }
  return out;
}

// Is a point inside a closed polygon (even-odd)?
export function inside([x, y], poly) {
  let hit = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i], [xj, yj] = poly[j];
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) hit = !hit;
  }
  return hit;
}

// The longest unbroken run of a closed outline's points that pass a test, as an open line.
export function longestRun(pts, test) {
  const n = pts.length, ok = pts.map(test);
  const start = ok.indexOf(false);
  if (start < 0) return pts.slice();
  let best = [], cur = [];
  for (let k = 1; k <= n; k++) {
    const i = (start + k) % n;
    if (ok[i]) cur.push(pts[i]); else { if (cur.length > best.length) best = cur; cur = []; }
  }
  return best;
}
