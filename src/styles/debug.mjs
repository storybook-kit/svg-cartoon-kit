// The plainest possible style: flat fills, a thin black outline, authored
// shadow regions as a flat dark tone. For checking a figure's construction,
// not for finished art.
import { el } from '../core/svg.mjs';
import { pathD } from '../core/geom.mjs';
import { geomD, geomAttrs, paint, renderFigure, clipPathFor } from './base.mjs';

const shadow = (doc, p) => (p.shadow && p.pts ? el('path', { d: pathD(p.shadow), fill: '#241a3a', opacity: 0.2, 'clip-path': clipPathFor(doc, p) }) : '');

const style = {
  name: 'debug',
  label: 'Construction check',
  defaults: {},
  outline: (doc, p, ctx) => el('path', { d: geomD(p), ...geomAttrs(p), fill: 'none', stroke: '#111', 'stroke-width': 4 * p.width, 'stroke-linejoin': 'round' }),
  shape: (doc, p) => el('path', { d: geomD(p), ...geomAttrs(p), fill: paint(doc, p.fill, p) }) + shadow(doc, p),
  line: (doc, p) => el('path', { d: geomD(p), ...geomAttrs(p), fill: 'none', stroke: p.color || '#111', 'stroke-width': p.width, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }),
  mark: (doc, p) => el('path', { d: geomD(p), ...geomAttrs(p), fill: paint(doc, p.fill, p) }),
  contact: (doc, c) => el('ellipse', { cx: c.cx, cy: c.cy, rx: c.rx, ry: c.ry, fill: '#000', opacity: 0.15 }),
  figure: (doc, fig, ctx = {}) => renderFigure(doc, fig, style, ctx),
};
export default style;
