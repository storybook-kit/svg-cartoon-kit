// Geometry: smooth curves through control points, sampling, offsets,
// variable-width ribbons and affine transforms. Every number written to SVG
// goes through fmt(), so the output is byte-stable.

export const fmt = (n) => {
  const v = Math.round(n * 100) / 100;
  return Object.is(v, -0) ? '0' : String(v);
};

export const lerp = (a, b, t) => a + (b - a) * t;
export const lerpPt = (p, q, t) => [lerp(p[0], q[0], t), lerp(p[1], q[1], t)];
export const add = (p, q) => [p[0] + q[0], p[1] + q[1]];
export const sub = (p, q) => [p[0] - q[0], p[1] - q[1]];
export const mul = (p, k) => [p[0] * k, p[1] * k];
export const dist = (p, q) => Math.hypot(q[0] - p[0], q[1] - p[1]);
export const norm = (v) => { const l = Math.hypot(v[0], v[1]) || 1; return [v[0] / l, v[1] / l]; };
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1];
export const rad = (deg) => (deg * Math.PI) / 180;
export const polar = (cx, cy, r, deg) => [cx + r * Math.cos(rad(deg)), cy + r * Math.sin(rad(deg))];

// Points on an ellipse, starting at angle `start` (degrees), clockwise on screen.
export function ellipsePts(cx, cy, rx, ry, n = 8, rot = 0, start = -90) {
  const out = [];
  const c = Math.cos(rad(rot)), s = Math.sin(rad(rot));
  for (let i = 0; i < n; i++) {
    const a = rad(start + (360 * i) / n);
    const x = rx * Math.cos(a), y = ry * Math.sin(a);
    out.push([cx + x * c - y * s, cy + x * s + y * c]);
  }
  return out;
}

export function bbox(pts) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const [x, y] of pts) { if (x < x0) x0 = x; if (y < y0) y0 = y; if (x > x1) x1 = x; if (y > y1) y1 = y; }
  return { x0, y0, x1, y1, w: x1 - x0, h: y1 - y0, cx: (x0 + x1) / 2, cy: (y0 + y1) / 2 };
}

// Signed area: positive when the points run clockwise on screen (y down).
export function signedArea(pts) {
  let a = 0;
  for (let i = 0; i < pts.length; i++) {
    const [x0, y0] = pts[i], [x1, y1] = pts[(i + 1) % pts.length];
    a += x0 * y1 - x1 * y0;
  }
  return a / 2;
}

// Cubic Bezier segments of a Catmull-Rom curve through the points.
// smooth: 0 gives straight lines, 1 a standard Catmull-Rom curve.
export function segments(pts, closed = true, smooth = 1) {
  const n = pts.length;
  const at = (i) => (closed ? pts[(i + n) % n] : pts[Math.max(0, Math.min(n - 1, i))]);
  const segs = [];
  const last = closed ? n : n - 1;
  for (let i = 0; i < last; i++) {
    const p0 = at(i - 1), p1 = at(i), p2 = at(i + 1), p3 = at(i + 2);
    const k = smooth / 6;
    const c1 = [p1[0] + (p2[0] - p0[0]) * k, p1[1] + (p2[1] - p0[1]) * k];
    const c2 = [p2[0] - (p3[0] - p1[0]) * k, p2[1] - (p3[1] - p1[1]) * k];
    segs.push([p1, c1, c2, p2]);
  }
  return segs;
}

export function pathD(pts, { closed = true, smooth = 1 } = {}) {
  if (!pts.length) return '';
  if (smooth === 0) {
    return 'M' + pts.map((p) => fmt(p[0]) + ' ' + fmt(p[1])).join('L') + (closed ? 'Z' : '');
  }
  const segs = segments(pts, closed, smooth);
  let d = `M${fmt(pts[0][0])} ${fmt(pts[0][1])}`;
  for (const [, c1, c2, p2] of segs) {
    d += `C${fmt(c1[0])} ${fmt(c1[1])} ${fmt(c2[0])} ${fmt(c2[1])} ${fmt(p2[0])} ${fmt(p2[1])}`;
  }
  return d + (closed ? 'Z' : '');
}

const bez = ([p0, c1, c2, p1], t) => {
  const u = 1 - t;
  const a = u * u * u, b = 3 * u * u * t, c = 3 * u * t * t, d = t * t * t;
  return [a * p0[0] + b * c1[0] + c * c2[0] + d * p1[0], a * p0[1] + b * c1[1] + c * c2[1] + d * p1[1]];
};

// Dense points along the curve, `per` per segment. Each sample carries its
// curve parameter u in [0, 1] as a third element.
export function sample(pts, { closed = true, smooth = 1, per = 12 } = {}) {
  const segs = segments(pts, closed, smooth);
  const out = [];
  const total = segs.length * per;
  segs.forEach((s, i) => {
    for (let j = 0; j < per; j++) {
      const p = bez(s, j / per);
      out.push([p[0], p[1], (i * per + j) / total]);
    }
  });
  if (!closed && segs.length) { const p = segs[segs.length - 1][3]; out.push([p[0], p[1], 1]); }
  return out;
}

// Unit normals of a sampled curve. For a closed curve they point outward.
export function normals(s, closed = true) {
  const n = s.length;
  const sign = closed && signedArea(s) < 0 ? -1 : 1;
  return s.map((p, i) => {
    const a = closed ? s[(i - 1 + n) % n] : s[Math.max(0, i - 1)];
    const b = closed ? s[(i + 1) % n] : s[Math.min(n - 1, i + 1)];
    const t = norm([b[0] - a[0], b[1] - a[1]]);
    return [t[1] * sign, -t[0] * sign];
  });
}

// Offset a closed shape outward by d(normal, u, point) at every sample.
export function offsetShape(pts, d, opts = {}) {
  const s = sample(pts, { closed: true, ...opts });
  const nn = normals(s, true);
  return s.map((p, i) => {
    const w = typeof d === 'function' ? d(nn[i], p[2], p) : d;
    return [p[0] + nn[i][0] * w, p[1] + nn[i][1] * w];
  });
}

// A variable-width stroke as a closed outline. width(u, point) is the full
// width at curve parameter u; return 0 at the ends for a tapered line.
export function ribbon(pts, width, { smooth = 1, per = 12 } = {}) {
  const s = sample(pts, { closed: false, smooth, per });
  const nn = normals(s, false);
  const L = [], R = [];
  s.forEach((p, i) => {
    const w = (typeof width === 'function' ? width(p[2], p) : width) / 2;
    L.push([p[0] + nn[i][0] * w, p[1] + nn[i][1] * w]);
    R.push([p[0] - nn[i][0] * w, p[1] - nn[i][1] * w]);
  });
  return L.concat(R.reverse());
}

// Polyline path for dense point lists (already smooth).
export const polyD = (pts, closed = true) => pathD(pts, { closed, smooth: 0 });

// Affine matrices [a, b, c, d, e, f] as in SVG: x' = a x + c y + e, y' = b x + d y + f.
export const I = [1, 0, 0, 1, 0, 0];
export const mMul = (m, n) => [
  m[0] * n[0] + m[2] * n[1], m[1] * n[0] + m[3] * n[1],
  m[0] * n[2] + m[2] * n[3], m[1] * n[2] + m[3] * n[3],
  m[0] * n[4] + m[2] * n[5] + m[4], m[1] * n[4] + m[3] * n[5] + m[5],
];
export const mTranslate = (x, y) => [1, 0, 0, 1, x, y];
export const mScale = (sx, sy = sx, cx = 0, cy = 0) => [sx, 0, 0, sy, cx - sx * cx, cy - sy * cy];
export const mRotate = (deg, cx = 0, cy = 0) => {
  const c = Math.cos(rad(deg)), s = Math.sin(rad(deg));
  return [c, s, -s, c, cx - c * cx + s * cy, cy - s * cx - c * cy];
};
export const mChain = (...ms) => ms.reduce((acc, m) => mMul(m, acc), I);
export const applyPt = (m, [x, y]) => [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]];
export const apply = (m, pts) => pts.map((p) => applyPt(m, p));
export const mScaleOf = (m) => Math.sqrt(Math.abs(m[0] * m[3] - m[1] * m[2]));

// Squash and stretch about a pivot, keeping area: k > 1 stretches along `deg`.
export function mSquash(k, deg = 90, cx = 0, cy = 0) {
  return mChain(mRotate(-deg, cx, cy), mScale(k, 1 / k, cx, cy), mRotate(deg, cx, cy));
}
