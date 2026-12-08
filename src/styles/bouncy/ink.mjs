// Brush-ink geometry for the bouncy style: dense tracing of a part's curve, an
// outline whose weight follows the light, tapered brush strokes, and the seeded
// wobble that makes each of them a little uneven, the way a loaded brush is.
import { segments, signedArea } from '../../core/geom.mjs';

export const clamp = (v, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));
export const smooth01 = (a, b, v) => { const t = clamp((v - a) / (b - a || 1)); return t * t * (3 - 2 * t); };

// One decimal is finer than the renderer's own anti-aliasing and keeps the SVG small.
export const f1 = (n) => { const v = Math.round(n * 10) / 10; return Object.is(v, -0) ? '0' : String(v); };
export const polyPath = (pts, closed = true) => (pts.length ? 'M' + pts.map((p) => f1(p[0]) + ' ' + f1(p[1])).join('L') + (closed ? 'Z' : '') : '');

const bez = ([p0, c1, c2, p1], t) => {
  const u = 1 - t, a = u * u * u, b = 3 * u * u * t, c = 3 * u * t * t, d = t * t * t;
  return [a * p0[0] + b * c1[0] + c * c2[0] + d * p1[0], a * p0[1] + b * c1[1] + c * c2[1] + d * p1[1]];
};
const len = (p, q) => Math.hypot(q[0] - p[0], q[1] - p[1]);

// Points along a part's curve about `step` px apart (never fewer than the control points).
export function trace(pts, { closed = true, smooth = 1, step = 6, max = 20 } = {}) {
  const out = [];
  const push = (p) => { const q = out[out.length - 1]; if (!q || len(p, q) > 0.08) out.push(p); };
  if (pts.length < 2) return pts.map((p) => [p[0], p[1]]);
  if (smooth === 0) {
    const n = pts.length, last = closed ? n : n - 1;
    for (let i = 0; i < last; i++) {
      const a = pts[i], b = pts[(i + 1) % n];
      const k = clamp(Math.ceil(len(a, b) / step), 1, max);
      for (let j = 0; j < k; j++) push([a[0] + ((b[0] - a[0]) * j) / k, a[1] + ((b[1] - a[1]) * j) / k]);
    }
    if (!closed) push([pts[n - 1][0], pts[n - 1][1]]);
  } else {
    const segs = segments(pts, closed, smooth);
    for (const s of segs) {
      const k = clamp(Math.ceil((len(s[0], s[1]) + len(s[1], s[2]) + len(s[2], s[3])) / step), 1, max);
      for (let j = 0; j < k; j++) push(bez(s, j / k));
    }
    if (!closed && segs.length) push([segs[segs.length - 1][3][0], segs[segs.length - 1][3][1]]);
  }
  if (closed && out.length > 2 && len(out[0], out[out.length - 1]) <= 0.08) out.pop();
  return out;
}

// What an inker needs to know at every point of a traced curve: the outward normal, how
// far round the curve it is (u, 0..1), and how hard the curve turns there (k, 1 / px,
// positive where a closed shape bulges). Also the shape's area, length and `r`, the
// radius of a disc with the same area for its length (a limb's half width, a ball's radius).
export function frame(s, closed = true) {
  const n = s.length;
  const area = closed ? signedArea(s) : 0;
  const sign = closed && area < 0 ? -1 : 1;
  const at = (i) => (closed ? s[(i + n) % n] : s[clamp(i, 0, n - 1)]);
  const nrm = [], u = [], k = [];
  let total = 0;
  const seg = [];
  for (let i = 0; i < n; i++) { const d = i < n - 1 || closed ? len(s[i], at(i + 1)) : 0; seg.push(d); }
  let acc = 0;
  for (let i = 0; i < n; i++) { u.push(acc); acc += seg[i]; }
  total = acc || 1;
  for (let i = 0; i < n; i++) {
    const a = at(i - 1), b = at(i + 1), p = s[i];
    const tx = b[0] - a[0], ty = b[1] - a[1], tl = Math.hypot(tx, ty) || 1;
    nrm.push([(ty / tl) * sign, (-tx / tl) * sign]);
    const ax = p[0] - a[0], ay = p[1] - a[1], bx = b[0] - p[0], by = b[1] - p[1];
    const turn = Math.atan2(ax * by - ay * bx, ax * bx + ay * by) * sign;
    const span = (Math.hypot(ax, ay) + Math.hypot(bx, by)) / 2 || 1;
    k.push(!closed && (i === 0 || i === n - 1) ? 0 : turn / span);
    u[i] /= total;
  }
  const r = closed ? (2 * Math.abs(area)) / total : 0;
  return { n: nrm, u, k, len: total, area: Math.abs(area), r, sign, closed };
}

// Smooth a list of numbers along the curve (a few passes of 1-2-1).
export function relax(v, closed, passes = 2) {
  let a = v;
  const n = a.length;
  for (let p = 0; p < passes; p++) {
    const b = new Array(n);
    for (let i = 0; i < n; i++) {
      const l = closed ? a[(i - 1 + n) % n] : a[Math.max(0, i - 1)], r = closed ? a[(i + 1) % n] : a[Math.min(n - 1, i + 1)];
      b[i] = (l + 2 * a[i] + r) / 4;
    }
    a = b;
  }
  return a;
}

// A seeded wobble along a curve: a few slow waves with random phases, about -1..1. With
// `whole` true every wave closes on itself, for a closed outline.
export function wave(rnd, { whole = true, waves = [2, 3, 5, 8], gains = [1, 0.7, 0.45, 0.25] } = {}) {
  const ph = waves.map(() => rnd.range(0, Math.PI * 2));
  const fr = waves.map((w) => (whole ? w : w * rnd.range(0.35, 0.6)));
  const sum = gains.reduce((a, b) => a + b, 0) * 0.62;
  return (u) => { let v = 0; for (let i = 0; i < fr.length; i++) v += gains[i] * Math.sin(Math.PI * 2 * fr[i] * u + ph[i]); return v / sum; };
}

// The weight of the outline at every point of a closed shape, in px beyond its edge.
//   W        the pen's weight
//   light    unit vector from the light into the scene: the line is thin where the form
//            faces the light and heavy on the far side and underneath, where weight rests
//   swell    how much the line fattens through a round bend and thins into a crease
//   wob      seeded wobble (u) => -1..1, and `rough` how much of the weight it moves
//   open     0..1: let the line die away where the form faces the light (an inner contour
//            left open by a confident hand); 0 keeps it whole
export function weights(s, fr, { W, light, lit = 0.64, heavy = 1.24, under = 0.14, swell = 0.18, wob = null, rough = 0.12, open = 0 }) {
  const turn = relax(fr.k, fr.closed, 2);
  const r = Math.max(fr.r, 1);
  const w = s.map((p, i) => {
    const n = fr.n[i];
    const a = n[0] * light[0] + n[1] * light[1];
    let m = lit + (heavy - lit) * smooth01(-0.7, 0.8, a) + under * Math.max(0, n[1]) ** 1.5;
    const kk = turn[i] * r;
    m += kk > 0 ? (swell * 2 * (kk / 1.3)) / (1 + (kk / 1.3) ** 2) : -0.3 * Math.min(1, -kk / 1.4);
    m = clamp(m, 0.42, heavy + 0.08);
    if (wob) m *= 1 + rough * wob(fr.u[i]);
    if (open > 0) m *= 1 - open * (1 - smooth01(-0.97, -0.5, a + (wob ? 0.12 * wob(fr.u[i] + 0.37) : 0)));
    return W * m;
  });
  return relax(w, fr.closed, 2);
}

export const pushOut = (s, fr, d) => s.map((p, i) => { const w = typeof d === 'number' ? d : d[i]; return [p[0] + fr.n[i][0] * w, p[1] + fr.n[i][1] * w]; });

// One bold highlight for a round form: a sliver just inside the edge that faces the
// light, fattest in the middle and pointed at both ends. Returns a closed outline, or
// null when the shape has no edge turned to the light.
export function sliver(s, fr, light, { gap, thick, span = 0.2, face = -0.55 }) {
  const n = s.length;
  if (n < 8) return null;
  const a = fr.n.map((v) => v[0] * light[0] + v[1] * light[1]);
  // the middle of the lit edge: the point whose neighbourhood faces the light most
  const soft = relax(a, true, 6);
  let i0 = 0;
  for (let i = 1; i < n; i++) if (soft[i] < soft[i0]) i0 = i;
  if (soft[i0] > face) return null;
  const half = (span * fr.len) / 2;
  const run = [i0];
  for (const dir of [-1, 1]) {
    let d = 0, i = i0;
    for (let c = 0; c < n / 2 - 1; c++) {
      const j = (i + dir + n) % n;
      d += len(s[i], s[j]);
      if (d > half || a[j] > face * 0.5) break;
      if (dir < 0) run.unshift(j); else run.push(j);
      i = j;
    }
  }
  if (run.length < 5) return null;
  const outer = [], inner = [];
  run.forEach((i, c) => {
    const t = c / (run.length - 1);
    const fat = Math.sin(Math.PI * t) ** 0.75;
    const g = gap + thick * 0.18 * (1 - fat);
    outer.push([s[i][0] - fr.n[i][0] * g, s[i][1] - fr.n[i][1] * g]);
    inner.push([s[i][0] - fr.n[i][0] * (g + thick * fat), s[i][1] - fr.n[i][1] * (g + thick * fat)]);
  });
  return outer.concat(inner.reverse());
}

// A brush stroke along an open traced line: full width `width(u)` at every point, round
// where an end keeps its width, pointed where it tapers away.
export function stroke(s, width) {
  const fr = frame(s, false);
  const n = s.length;
  const L = [], R = [];
  const h = s.map((p, i) => Math.max(0, width(fr.u[i])) / 2);
  for (let i = 0; i < n; i++) {
    L.push([s[i][0] + fr.n[i][0] * h[i], s[i][1] + fr.n[i][1] * h[i]]);
    R.push([s[i][0] - fr.n[i][0] * h[i], s[i][1] - fr.n[i][1] * h[i]]);
  }
  const cap = (i, sign) => {
    if (h[i] < 0.5) return [];
    const nx = fr.n[i][0], ny = fr.n[i][1], tx = -ny * sign, ty = nx * sign;
    const out = [];
    for (const deg of [30, 60, 90, 120, 150]) {
      const c = Math.cos((deg * Math.PI) / 180), sn = Math.sin((deg * Math.PI) / 180);
      out.push([s[i][0] + (nx * c * sign + tx * sn) * h[i], s[i][1] + (ny * c * sign + ty * sn) * h[i]]);
    }
    return out;
  };
  // L runs start to end, the end cap turns from L to R, R runs back, the start cap closes
  return L.concat(cap(n - 1, 1), R.reverse(), cap(0, -1));
}

// How a brush stroke's width runs along it: taper [start, end] as in the part model
// (1 thins the end to a point), with a little belly in the middle of a tapered stroke.
export function taperOf([t0, t1], belly = 0.16) {
  const tap = Math.max(t0, t1);
  return (u) => (1 - t0 * (1 - smooth01(0, 0.46, u))) * (1 - t1 * (1 - smooth01(0, 0.46, 1 - u))) * (1 + belly * tap * Math.sin(Math.PI * u));
}

// Lengthen an open traced line by `a` px at its start and `b` px at its end, straight on.
export function extend(s, a, b) {
  const n = s.length;
  if (n < 2) return s;
  const out = s.slice();
  const dir = (p, q) => { const l = len(p, q) || 1; return [(q[0] - p[0]) / l, (q[1] - p[1]) / l]; };
  if (a > 0) { const d = dir(s[1], s[0]); out.unshift([s[0][0] + d[0] * a, s[0][1] + d[1] * a]); }
  if (b > 0) { const d = dir(s[n - 2], s[n - 1]); out.push([s[n - 1][0] + d[0] * b, s[n - 1][1] + d[1] * b]); }
  return out;
}
