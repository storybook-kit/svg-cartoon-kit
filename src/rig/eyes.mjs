// Bead eyes with lids, glints and brows. An eye is one dark `mark` whose
// outline is already cut by the lids, so no skin-coloured patch has to hide
// part of it and every style can draw it flat.
//
// Lid values are how much of the eye's height is covered at the [outer, inner]
// corner, 0..1. `inner` is +1 when the eye's inner corner is toward screen
// right, -1 when toward screen left.
import { rad } from '../core/geom.mjs';
import { clamp } from './shapes.mjs';

const lidCurve = ([outer, inner], bow) => (u) => {
  const c = outer + (inner - outer) * (u + 1) / 2;
  return { c, y: 2 * c - bow * (1 - u * u) * clamp(c * 4) };
};

export function beadEye({
  name = 'eye', cx = 0, cy = 0, rx = 4, ry = 5, rot = 0, inner = 1,
  lidTop = [0, 0], lidBot = [0, 0], bowTop = 0.3, bowBot = 0.35,
  closed = null,            // null | 'happy' (arc up) | 'calm' (arc down) | 'tight' (squeezed, slanting to the inner corner)
  color = '#1e1a1c', glint = 1, glintAt = [-0.3, -0.36], glintColor = '#ffffff', shift = [0, 0],
  lidColor = '#5a4a2a', lineWidth = null, clip = null, n = 30,
} = {}) {
  const c = Math.cos(rad(rot)), s = Math.sin(rad(rot));
  const out = (x, y) => [cx + x * rx * c - y * ry * s, cy + x * rx * s + y * ry * c];
  const lw = lineWidth ?? Math.max(0.9, rx * 0.42);
  const parts = [];
  if (closed) {
    const bend = closed === 'happy' ? -0.62 : closed === 'calm' ? 0.5 : 0;
    const slant = closed === 'tight' ? 0.42 : 0;
    const line = [];
    for (let i = 0; i <= 6; i++) {
      const u = -1.15 + (2.3 * i) / 6;
      line.push(out(u * inner, bend * (1 - (u / 1.15) ** 2) - bend * 0.45 + slant * u));
    }
    parts.push({ name, kind: 'line', pts: line, color, width: lw * 1.25, taper: [0.75, 0.75], clip });
    if (closed === 'tight') {
      // a second short stroke makes the squeeze read at a small size
      const l2 = [out(-0.95 * inner, 0.55), out(0.1 * inner, 0.15), out(1.1 * inner, slant)];
      parts.push({ name: name + ':squeeze', kind: 'line', pts: l2, color, width: lw * 0.9, taper: [0.2, 1], clip });
    }
    return parts;
  }
  const top = lidCurve(lidTop, bowTop), bot = lidCurve(lidBot, bowBot);
  const yTop = (u) => -1 + top(u).y, yBot = (u) => 1 - bot(u).y;
  const pts = [];
  for (let i = 0; i < n; i++) {
    const a = (2 * Math.PI * i) / n;
    const x = Math.cos(a);
    let y = Math.sin(a);
    const u = x * inner, t = yTop(u), b = yBot(u);
    if (t >= b) y = (t + b) / 2; else y = Math.min(b, Math.max(t, y));
    pts.push(out(x, y));
  }
  parts.push({ name, kind: 'mark', pts, fill: color, clip });
  if (glint > 0) {
    const g = (gx, gy, r, tag) => {
      const u = gx * inner;
      const y = Math.max(gy, yTop(u) + r * 0.9);
      if (y + r * 0.5 > yBot(u)) return;
      const q = [];
      for (let i = 0; i < 10; i++) { const a = (2 * Math.PI * i) / 10; q.push(out(gx + (r * Math.cos(a) * ry) / Math.max(rx, ry), y + (r * Math.sin(a) * rx) / Math.max(rx, ry))); }
      parts.push({ name: `${name}:glint${tag}`, kind: 'mark', pts: q, fill: glintColor, clip: name });
    };
    // two catchlights: a large one toward the light, a small sharp one opposite
    g(glintAt[0] + shift[0], glintAt[1] + shift[1], 0.36 * glint, '');
    g(-glintAt[0] * 1.15 + shift[0], -glintAt[1] * 1.2 + shift[1], 0.15 * glint, '2');
  }
  const lid = (curve, sign, tag, cover) => {
    if (Math.max(cover[0], cover[1]) < 0.06) return;
    const line = [];
    for (let i = 0; i <= 12; i++) {
      const u = -1 + (2 * i) / 12;
      const y = sign < 0 ? yTop(u) : yBot(u);
      const lim = Math.sqrt(Math.max(0, 1 - u * u));
      if (Math.abs(y) <= lim + 0.02) line.push(out(u * inner, y));
    }
    if (line.length >= 3) parts.push({ name: `${name}:${tag}`, kind: 'line', pts: line, color: lidColor, width: lw * (sign < 0 ? 1.15 : 0.7), taper: [0.6, 0.6], clip });
  };
  lid(top, -1, 'lid', lidTop);
  lid(bot, 1, 'lidLow', lidBot);
  return parts;
}

// A brow: a short tapered stroke. `tilt` degrees, positive lifts the inner
// end (worried), negative lowers it (cross). `arch` bows the middle up.
export function brow({ name = 'brow', cx = 0, cy = 0, len = 6, tilt = 0, arch = 0.15, inner = 1, color = '#5a4a2a', width = 1.4, rot = 0, clip = null } = {}) {
  const a = rad(rot - tilt * inner);
  const c = Math.cos(a), s = Math.sin(a);
  const h = len / 2;
  const pt = (x, y) => [cx + x * c - y * s, cy + x * s + y * c];
  return { name, kind: 'line', pts: [pt(-h, 0), pt(0, -arch * len), pt(h, 0)], color, width, taper: inner > 0 ? [0.3, 0.9] : [0.9, 0.3], clip };
}
