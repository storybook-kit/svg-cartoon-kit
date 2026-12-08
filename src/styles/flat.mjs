// Flat: clean flat vector with one outline weight.
//
// The line     The cast takes one dark warm ink line of one weight (ctx.line px at a
//              3000 px page), whatever the figure's size, with round joins and caps.
//              Inner lines keep to the same weight within a narrow range. Scenery takes
//              a thinner line in a deep tone of its own fill, so the cast reads first.
// The colour   Flat fills only. A gradient fill is cut into a few flat bands. One flat
//              secondary tone for planes that face away from the light: parts with
//              `far`, authored `shadow` regions, and the side of a form away from
//              ctx.light. One small flat highlight where a part asks for light.
// The water    Reflections are the same flat shapes without their line, cut by a few
//              thin gaps of water. Contact shadows are crisp flat ellipses.
//
// ctx options (all optional; defaults below):
//   ink          the cast's line colour
//   line         the cast's visible outline weight, px at a 3000 px wide page
//   scenery      'colour' (a line in a deep tone of each fill) | 'ink' | 'none' (shape-only edges)
//   sceneryLine  scenery outline weight as a fraction of `line`
//   shade        0..1 size of the secondary tone on forms (0 for none)
//   highlights   0..1 size of the flat highlights (0 for none)
//   innerInk     0..1 how far the cast's inner lines lean from their own colour toward the ink
//   bands        multiplier on the number of flat bands a gradient is cut into
//   ripple       0..1 how much the water cuts into a reflected figure (0 for none)
//   role         'cast' | 'scenery' for one draw() call, when the guess from the figure is wrong
//   depth        0..1 for one draw() call: how far back the figure stands (a thinner line,
//                colours stepping toward `haze`)
//   haze         the colour of the air that distant figures step toward
//   water        the colour a reflected figure's darkest marks step toward
import { el, g } from '../core/svg.mjs';
import { pathD, polyD, sample, normals, bbox, ribbon, fmt } from '../core/geom.mjs';
import { mix } from '../core/color.mjs';
import { geomD, geomAttrs, clipPathFor } from './base.mjs';
import { tone, shine, lineFrom, luma, gradientAt } from './flat/tones.mjs';

const clamp = (v, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));
const isGradient = (f) => f && typeof f === 'object';
const flat = (f) => (isGradient(f) ? gradientAt(f.stops, 0.5) : f);

const roleOf = (fig) => {
  if (fig.pose !== undefined || fig.expr !== undefined) return 'cast';
  return fig.parts.some((p) => p.material) ? 'scenery' : 'cast';
};

// Everything one figure's parts need to know.
function setup(fig, ctx) {
  const k = (ctx.w || 3000) / 3000;
  const reflected = !!(ctx.reflected || fig.reflected);
  const role = ctx.role || roleOf(fig);
  const W = ctx.line * k * (1 - 0.4 * clamp(ctx.depth ?? 0));
  const light = reflected ? [ctx.light[0], -ctx.light[1]] : ctx.light;
  const depth = clamp(ctx.depth ?? 0);
  // a figure standing far back takes some of the air's colour; a reflected figure's
  // darkest marks take some of the water's, so the face does not outweigh its body
  const far = depth > 0 ? (col) => mix(col, ctx.haze, 0.4 * depth) : (col) => col;
  const dark = reflected && role === 'cast' ? (col) => (luma(col) < 0.2 ? mix(col, ctx.water, 0.22) : col) : (col) => col;
  return { ...ctx, k, reflected, role, cast: role === 'cast', W, light, fig, depth, paint: (col) => far(dark(col)) };
}

// --- gradients as flat bands --------------------------------------------------
const BANDS = { sky: 5, ground: 4, wet: 3 };
const WAVE = { sky: 0.2, ground: 0.12, wet: 0.14 };

function bandMarkup(doc, p, c) {
  const f = p.fill;
  const n = Math.max(2, Math.round((BANDS[p.material] || 2) * c.bands));
  if (!p.pts) return el('path', { d: geomD(p), ...geomAttrs(p), fill: c.paint(flat(f)) });
  const b = bbox(p.pts);
  const [fx, fy] = f.from || [0.5, 0], [tx, ty] = f.to || [0.5, 1];
  const F = [b.x0 + fx * b.w, b.y0 + fy * b.h], T = [b.x0 + tx * b.w, b.y0 + ty * b.h];
  // water lies flat: its bands follow the horizon whatever the slant of the gradient
  if (p.material === 'wet' && Math.abs(T[1] - F[1]) > 1) { F[0] = T[0] = b.cx; }
  const len = Math.hypot(T[0] - F[0], T[1] - F[1]) || 1;
  const u = [(T[0] - F[0]) / len, (T[1] - F[1]) / len], v = [-u[1], u[0]];
  // the part's extent along the gradient (u) and across it (v), so no band reaches far past it
  const corners = [[b.x0, b.y0], [b.x1, b.y0], [b.x1, b.y1], [b.x0, b.y1]].map(([x, y]) => [(x - F[0]) * u[0] + (y - F[1]) * u[1], (x - F[0]) * v[0] + (y - F[1]) * v[1]]);
  const s0 = Math.min(...corners.map((q) => q[1])) - 2, s1 = Math.max(...corners.map((q) => q[1])) + 2;
  const end = Math.max(...corners.map((q) => q[0])) + 2;
  const amp = (WAVE[p.material] || 0) * (len / n);
  const cols = Array.from({ length: n }, (_, i) => c.paint(gradientAt(f.stops, (i + 0.5) / n)));
  let out = el('path', { d: geomD(p), fill: cols[0] });
  const steps = amp > 0.5 ? Math.max(8, Math.round((s1 - s0) / (40 * c.k))) : 1;
  const at = (a, s) => [F[0] + u[0] * a + v[0] * s, F[1] + u[1] * a + v[1] * s];
  const inner = [];
  for (let i = 1; i < n; i++) {
    if (cols[i] === cols[i - 1]) continue;
    const pts = [];
    for (let j = 0; j <= steps; j++) {
      const s = s0 + ((s1 - s0) * j) / steps;
      // the band's edge rolls gently, on the page's own coordinates so neighbours agree
      const [x0, y0] = at(len * (i / n), s);
      const along = (x0 * v[0] + y0 * v[1]) / c.k;
      const w = amp * (0.62 * Math.sin(along / 290 + i * 1.9) + 0.38 * Math.sin(along / 123 + i * 4.3));
      pts.push([x0 + u[0] * w, y0 + u[1] * w]);
    }
    if (len * (i / n) - amp > end) continue;
    pts.push(at(end, s1), at(end, s0));
    inner.push(el('path', { d: polyD(pts), fill: cols[i] }));
  }
  if (inner.length) out += g({ 'clip-path': clipPathFor(doc, p) }, inner);
  return out;
}

// --- the secondary tone ----------------------------------------------------------
// The region of the page outside part p slid toward the light: clipping p (or anything
// drawn on p) to it leaves the crescent that faces away.
function awayClip(doc, p, c) {
  const b = bbox(p.pts);
  const size = Math.sqrt(b.w * b.h);
  const d = Math.max(1.5 * c.W, 0.13 * size * c.shade * clamp(p.shade, 0.5, 1));
  const slid = p.pts.map(([x, y]) => [x - c.light[0] * d, y - c.light[1] * d]);
  const m = d + 20;
  const frame = `M${[b.x0 - m, b.y0 - m, b.x1 + m, b.y0 - m, b.x1 + m, b.y1 + m, b.x0 - m, b.y1 + m].map((n) => Math.round(n)).join(' ')}Z`;
  const id = doc.id('aw');
  doc.def(el('clipPath', { id }, el('path', { d: frame + pathD(slid, { closed: true, smooth: p.smooth }), 'clip-rule': 'evenodd' })));
  return `url(#${id})`;
}

const shadable = (p, c) => {
  if (!c.shade || c.reflected || p.kind !== 'shape' || p.clip || !p.pts || p.far > 0 || p.shade < 0.5 || (isGradient(p.fill) && !c.cast)) return false;
  if (!c.cast && (p.material === 'ground' || p.material === 'sky' || p.material === 'cloud' || p.material === 'wet')) return false;
  const b = bbox(p.pts);
  return Math.min(b.w, b.h) > 9 * c.W;
};

// --- the highlight ---------------------------------------------------------------
// One flat streak just inside the edge that faces the light.
const inside = (pt, poly) => {
  let hit = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i], [xj, yj] = poly[j];
    if ((yi > pt[1]) !== (yj > pt[1]) && pt[0] < ((xj - xi) * (pt[1] - yi)) / (yj - yi) + xi) hit = !hit;
  }
  return hit;
};

// `over` are the outlines of the parts painted later: a streak one of them would cut is left out.
function highlight(p, col, c, over) {
  const b = bbox(p.pts);
  const size = Math.min(b.w, b.h);
  const s = sample(p.pts, { closed: true, smooth: p.smooth, per: 8 });
  const nn = normals(s, true);
  let best = 0, bestDot = -2;
  nn.forEach((n, i) => { const d = -(n[0] * c.light[0] + n[1] * c.light[1]); if (d > bestDot) { bestDot = d; best = i; } });
  // walk both ways along the edge from the brightest point
  const want = clamp(size * 0.34 * c.highlights, 5 * c.W, 60 * c.W) / 2;
  const walk = (dir) => {
    const out = []; let run = 0, i = best;
    while (run < want && out.length < s.length / 3) {
      const j = (i + dir + s.length) % s.length;
      run += Math.hypot(s[j][0] - s[i][0], s[j][1] - s[i][1]);
      i = j; out.push(i);
    }
    return out;
  };
  const idx = walk(-1).reverse().concat([best], walk(1));
  if (idx.length < 4) return '';
  const inset = Math.max(2.4 * c.W, size * 0.085);
  const spine = idx.map((i) => [s[i][0] - nn[i][0] * inset, s[i][1] - nn[i][1] * inset]);
  if (over.some((poly) => spine.some((pt) => inside(pt, poly)))) return '';
  const thick = clamp(size * 0.045, 1.1 * c.W, 2.6 * c.W);
  const shape = ribbon(spine, (u) => thick * Math.sin(Math.PI * clamp(u, 0.02, 0.98)) ** 0.55, { per: 2 });
  return el('path', { d: polyD(shape), fill: shine(col, 0.9) });
}

// --- parts -------------------------------------------------------------------------
function drawFigure(doc, fig, ctx0) {
  const c = setup(fig, ctx0);
  const byName = new Map(fig.parts.map((p) => [p.name, p]));
  const clips = new Map();
  const clipRef = (name) => {
    if (!clips.has(name)) {
      const target = byName.get(name);
      if (!target) throw new Error(`${fig.name}: clip target "${name}" not found`);
      clips.set(name, clipPathFor(doc, target));
    }
    return clips.get(name);
  };
  const farOf = new Map();    // part name -> how far it stands back (inherited through clips)
  const awayOf = new Map();   // part name -> the clip of its side away from the light (inherited through clips)
  const seen = new Set();
  const out = [];
  if (fig.contact && !c.reflected) out.push(contact(fig.contact, c));

  // a wading figure is cut at the waterline: no line along the cut
  let dry = null;
  if (fig.wade && !c.reflected) {
    const id = doc.id('dry');
    doc.def(el('clipPath', { id }, el('rect', { x: -1e4, y: -1e4, width: 3e4, height: 1e4 + fig.ground[1] })));
    dry = `url(#${id})`;
  }

  const dense = new Map();
  const later = (p) => fig.parts.slice(fig.parts.indexOf(p) + 1).filter((q) => q.kind === 'shape' && !q.clip && q.pts && q.pts.length > 2).map((q) => {
    if (!dense.has(q)) dense.set(q, sample(q.pts, { closed: true, smooth: q.smooth, per: 4 }));
    return dense.get(q);
  });
  for (const p of fig.parts) {
    const far = Math.max(p.far || 0, p.clip ? farOf.get(p.clip) || 0 : 0);
    farOf.set(p.name, far);
    let s = '';
    if (p.kind === 'shape' && !p.clip && !seen.has(p.group)) {
      seen.add(p.group);
      const members = fig.parts.filter((q) => q.group === p.group && q.kind === 'shape' && q.width > 0 && !q.clip);
      const lines = members.map((q) => outline(q, c)).join('');
      s += dry && lines ? g({ 'clip-path': dry }, lines) : lines;
    }
    if (p.kind === 'line') s += line(p, c, far);
    else {
      const base = flat(p.fill);
      const col = base ? c.paint(far > 0 ? tone(base, far) : base) : base;
      if (isGradient(p.fill) && !c.cast && p.kind === 'shape') s += bandMarkup(doc, p, c);
      else s += el('path', { d: geomD(p), ...geomAttrs(p), fill: col || 'none' });
      if (shadable(p, c)) awayOf.set(p.name, awayClip(doc, p, c));
      else if (p.clip && awayOf.has(p.clip)) awayOf.set(p.name, awayOf.get(p.clip));
      const away = awayOf.get(p.name);
      // the side away from the light, on the part and on whatever is painted on it
      if (away && col && (p.kind === 'shape' || (luma(col) > 0.12 && luma(col) < 0.9))) {
        s += el('path', { d: geomD(p), fill: tone(col), 'clip-path': away });
      }
      if (p.kind === 'shape' && p.pts && !c.reflected) {
        if (p.shadow) s += el('path', { d: pathD(p.shadow, { closed: true, smooth: p.smooth }), fill: tone(col), 'clip-path': clipRef(p.name) });
        if (c.highlights && p.light >= 0.5 && !p.clip && !far && (c.cast || !isGradient(p.fill)) && p.material !== 'wet' && p.material !== 'sky' && p.material !== 'cloud') {
          const b = bbox(p.pts);
          if (Math.min(b.w, b.h) > 14 * c.W) s += highlight(p, col, c, later(p));
        }
      }
    }
    if (p.clip) s = g({ 'clip-path': clipRef(p.clip) }, s);
    if (p.opacity < 1) s = g({ opacity: p.opacity }, s);
    out.push(s);
  }
  let body = g({}, out);
  if (c.reflected && c.cast && c.ripple) body = rippled(doc, fig, body, c);
  return body;
}

function outline(p, c) {
  if (c.reflected) return '';
  let stroke = c.ink, w = c.W;
  if (!c.cast) {
    if (c.scenery === 'none' || !c.sceneryLine) return '';
    w = c.W * c.sceneryLine * (p.width < 0.75 ? 0.8 : 1);
    if (c.scenery !== 'ink') stroke = lineFrom(flat(p.fill), c.ink, 0.5);
  }
  stroke = c.paint(stroke);
  // drawn under the fills, so half of the stroke shows: the visible weight is w
  return el('path', { d: geomD(p), ...geomAttrs(p), fill: 'none', stroke, 'stroke-width': 2 * w, 'stroke-linejoin': 'round', 'stroke-linecap': 'round' });
}

function line(p, c, far) {
  // the cast's inner lines lean toward the ink, so line and outline belong together
  let color = p.color ? (c.cast && !c.reflected ? mix(p.color, c.ink, c.innerInk) : p.color) : c.ink;
  let w = p.width;
  // (a stroke authored much heavier than the line is a shape in its own right: left alone)
  if (c.cast && w < 2 * c.W) w = c.reflected ? Math.min(w, 0.8 * c.W) : clamp(w, 0.6 * c.W, 0.9 * c.W);
  if (far > 0) color = tone(color, far);
  color = c.paint(color);
  const round = { fill: 'none', stroke: color, 'stroke-width': w, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' };
  const [t0, t1] = p.taper || [0, 0];
  // scenery keeps its tapered strokes as flat shapes; the cast's lines hold one weight
  if (!c.cast && p.pts && !p.closed && w >= 2 && t0 + t1 > 0.5 && p.pts.length >= 2) {
    const thin = (u) => w * (1 - t0 * (1 - clamp(u / 0.4)) ** 1.6) * (1 - t1 * (1 - clamp((1 - u) / 0.4)) ** 1.6);
    return el('path', { d: polyD(ribbon(p.pts, thin, { smooth: p.smooth, per: 6 })), fill: color, stroke: color, 'stroke-width': Math.min(1, w * 0.3), 'stroke-linejoin': 'round' });
  }
  return el('path', { d: geomD(p), ...geomAttrs(p), ...round });
}

function contact(ct, c) {
  // a crisp flat ellipse, slid a little away from the light
  const dx = c.light[0] * ct.rx * 0.1;
  return el('ellipse', { cx: ct.cx + dx, cy: ct.cy, rx: ct.rx, ry: ct.ry, fill: c.cast ? '#3a2230' : '#3f2a2c', opacity: (c.cast ? 0.26 : 0.18) * (1 - 0.5 * c.depth) });
}

// A reflected figure, cut by a few thin gaps of water that widen away from the waterline.
function rippled(doc, fig, body, c) {
  const pts = fig.parts.flatMap((p) => p.pts || []);
  if (!pts.length) return body;
  const b = bbox(pts);
  const top = fig.ground[1], h = b.y1 - top;
  if (h < 12 * c.W) return body;
  const rnd = c.rng(`flat/ripple/${fig.name}/${Math.round(b.x0)}`);
  const n = Math.max(2, Math.min(5, Math.round(h / (26 * c.W))));
  const pad = 4 * c.W;
  const gaps = [];
  for (let i = 0; i < n; i++) {
    const t = (i + 1) / (n + 0.6);
    const y = top + h * (0.14 + 0.82 * t) + rnd.jitter(0, h * 0.02);
    const span = (b.w + 2 * pad) * rnd.range(0.55, 0.95);
    const x0 = b.x0 - pad + (b.w + 2 * pad - span) * rnd.next();
    const th = c.W * (0.5 + 0.9 * t) * c.ripple;
    const mid = x0 + span / 2;
    gaps.push(el('path', { d: `M${fx(x0)} ${fx(y)}Q${fx(mid)} ${fx(y - th)} ${fx(x0 + span)} ${fx(y)}Q${fx(mid)} ${fx(y + th)} ${fx(x0)} ${fx(y)}Z`, fill: '#000' }));
  }
  const id = doc.id('rp');
  const m = pad + 10;
  doc.def(el('mask', { id, maskUnits: 'userSpaceOnUse', x: b.x0 - m, y: b.y0 - m, width: b.w + 2 * m, height: b.h + 2 * m },
    el('rect', { x: b.x0 - m, y: b.y0 - m, width: b.w + 2 * m, height: b.h + 2 * m, fill: '#fff' }), gaps));
  return g({ mask: `url(#${id})` }, body);
}
const fx = fmt;

const style = {
  name: 'flat',
  label: 'Flat vector, one line weight',
  defaults: { ink: '#3b222b', line: 5, scenery: 'colour', sceneryLine: 0.6, shade: 1, highlights: 1, bands: 1, ripple: 1, innerInk: 0.35, haze: '#dfe3e1', water: '#8fa3b5' },
  figure: (doc, fig, ctx = {}) => drawFigure(doc, fig, { ...style.defaults, light: [0.5, 0.86], ...ctx }),
};
export default style;
