// Shared machinery for styles: path data for a part, gradient fills, clip
// references and the group-outline painting order. A style supplies hooks:
//
//   outline(doc, part, ctx)  markup drawn under every fill of the part's group
//   shape(doc, part, ctx)    a filled form: fill, form shading, texture
//   line(doc, part, ctx)     an inner drawn line
//   mark(doc, part, ctx)     a small flat detail
//   contact(doc, c, ctx)     a contact shadow { cx, cy, rx, ry }
//
// ctx carries the page-wide settings: light (unit vector pointing from the
// light toward the scene, page space), seed, ink colour, and anything a style adds.
import { pathD, fmt, bbox } from '../core/geom.mjs';
import { el, g } from '../core/svg.mjs';

export function geomD(p) {
  if (p.pts) return pathD(p.pts, { closed: p.closed, smooth: p.smooth });
  return p.d;
}

export function geomAttrs(p) {
  return p.pts ? {} : p.m ? { transform: `matrix(${p.m.map(fmt).join(' ')})` } : {};
}

// Resolve a part's fill to a paint string, defining a gradient if needed.
export function paint(doc, fill, p) {
  if (!fill || typeof fill === 'string') return fill || 'none';
  const b = p.pts ? bbox(p.pts) : { x0: 0, y0: 0, w: 1, h: 1 };
  const [fx, fy] = fill.from || [0.5, 0];
  const [tx, ty] = fill.to || [0.5, 1];
  const id = doc.id('lg');
  doc.def(el('linearGradient', { id, gradientUnits: 'userSpaceOnUse', x1: b.x0 + fx * b.w, y1: b.y0 + fy * b.h, x2: b.x0 + tx * b.w, y2: b.y0 + ty * b.h },
    fill.stops.map(([t, c]) => el('stop', { offset: t, 'stop-color': c }))));
  return `url(#${id})`;
}

// The first stop colour of a gradient, for styles that want one flat colour.
export const flatColor = (fill) => (!fill || typeof fill === 'string' ? fill : fill.stops[Math.floor(fill.stops.length / 2)][1]);

export function clipPathFor(doc, p) {
  const id = doc.id('cp');
  doc.def(el('clipPath', { id }, el('path', { d: geomD(p), ...geomAttrs(p) })));
  return `url(#${id})`;
}

export function renderFigure(doc, fig, style, ctx) {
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
  const seen = new Set();
  const out = [];
  if (fig.contact && !fig.reflected && style.contact) out.push(style.contact(doc, fig.contact, ctx));
  for (const p of fig.parts) {
    let s = '';
    if (p.kind === 'shape' && !p.clip && !seen.has(p.group)) {
      seen.add(p.group);
      const members = fig.parts.filter((q) => q.group === p.group && q.kind === 'shape' && q.width > 0 && !q.clip);
      s += members.map((q) => style.outline(doc, q, ctx)).join('');
    }
    s += p.kind === 'line' ? style.line(doc, p, ctx) : p.kind === 'mark' ? style.mark(doc, p, ctx) : style.shape(doc, p, ctx);
    if (p.clip) s = g({ 'clip-path': clipRef(p.clip) }, s);
    if (p.opacity < 1) s = g({ opacity: p.opacity }, s);
    out.push(s);
  }
  return g({}, out);
}
