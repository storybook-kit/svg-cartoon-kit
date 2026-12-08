// Cel shading: flat colour with exactly one hard shadow tone per colour, the way
// animation cels are painted, drawn clean.
//
//   colour   every fill is flat. Its shadow is one tone, darker and turned toward
//            violet-blue (cel/tone.mjs): yellow goes to ochre, pink to rose, green to
//            teal, white to lavender. Nothing is shaded with grey or black.
//   form     a round form is filled with its shadow tone, then a copy in the base colour
//            is laid over it, moved toward the light: a crescent stays on the far side.
//            The move is scaled to the part's own thickness and to its `shade` hint.
//   cast     a part in front throws its outline, moved along the light, onto the parts
//            behind it. Authored `shadow` regions are painted in the same tone.
//   patches  a part clipped into another (belly, mud heart, cheek, hoof) repeats its
//            host's shadow shapes in its own shadow tone, so it lies on the form.
//   far      parts on the far side of a figure are painted in their shadow tone throughout.
//   line     a thin even outline, each one a dark tone of the colour it encloses.
//   gloss    a skin, shell or metal part with a `light` hint of 0.35 or more carries one
//            small hard highlight along the edge that faces the light.
//   ground   contact shadows are hard ellipses that darken and cool whatever lies under them.
//   water    in a reflection the light is mirrored with the figure.
//   fills    a gradient stays a gradient only on a part that takes no shadow (sky, ground,
//            water); a shaded part takes the gradient's middle colour, flat.
//
// ctx options (all optional):
//   line       visible outline weight in page px (default 2.5)
//   depth      how dark the shadow tone is, 1 = the style's own (default 1)
//   form       crescent width as a share of a part's thickness (default 0.2)
//   throw      how far a part throws its shadow, as a share of its thickness (default 0.1)
//   gloss      false leaves out the hard highlights (default true)
//   bands      steps in a stepped sky, 0 for a smooth one (default 0)
import { el, g } from '../core/svg.mjs';
import { mix } from '../core/color.mjs';
import { sample, signedArea, bbox, ribbon, polyD, fmt, normals } from '../core/geom.mjs';
import { geomD, geomAttrs, paint, renderFigure, clipPathFor } from './base.mjs';
import { shadeOf, inkOf, glossOf } from './cel/tone.mjs';

// Built things are solids with faces: the faces of one solid do not shadow each other.
const HARD = new Set(['wood', 'straw', 'stone', 'metal']);
// These take no form shading of their own: their makers paint their undersides as parts.
const FORMLESS = new Set(['cloud', 'sky', 'ground']);

function measure(p) {
  const poly = p.smooth === 0 ? p.pts : sample(p.pts, { closed: true, smooth: p.smooth, per: 4 });
  let per = 0;
  for (let i = 0; i < poly.length; i++) { const a = poly[i], b = poly[(i + 1) % poly.length]; per += Math.hypot(b[0] - a[0], b[1] - a[1]); }
  const area = Math.abs(signedArea(poly));
  // the thickness of the form: a disc's diameter, twice a strip's width
  return { poly, box: bbox(poly), thick: per > 0 ? (4 * area) / per : 0 };
}

// Glossy things carry one small hard highlight: a sliver that follows the outline where
// it faces the light, set in from the edge.
const GLOSSY = new Set(['skin', 'shell', 'metal']);
function glossPts(m, L, light) {
  const poly = m.poly, n = poly.length;
  if (n < 8) return null;
  let best = 0, bv = Infinity;
  poly.forEach((q, i) => { const v = q[0] * L[0] + q[1] * L[1]; if (v < bv) { bv = v; best = i; } });
  const nn = normals(poly, true);
  const len = Math.min(m.thick * (0.1 + 0.16 * light), 110), fat = Math.min(Math.max(len * 0.12, 2.4), 9), inset = Math.min(Math.max(m.thick * 0.07, fat * 1.6), 24);
  // walk along the outline both ways from the point nearest the light
  const walk = (dir) => {
    const out = []; let d = 0, i = best;
    while (d < len / 2 && out.length < n / 3) {
      const j = (i + dir + n) % n;
      d += Math.hypot(poly[j][0] - poly[i][0], poly[j][1] - poly[i][1]);
      i = j; out.push([i, d]);
    }
    return out;
  };
  const run = walk(-1).reverse().map(([i, d]) => [i, -d]).concat([[best, 0]], walk(1));
  if (run.length < 3) return null;
  // on a corner the sliver would fold over itself: leave it out
  const a = nn[run[0][0]], b = nn[run[run.length - 1][0]];
  if (a[0] * b[0] + a[1] * b[1] < 0.55) return null;
  const at = (i, k) => [poly[i][0] - nn[i][0] * k, poly[i][1] - nn[i][1] * k];
  const prof = (d) => Math.sqrt(Math.max(0, 1 - (d / (len / 2)) ** 2));
  const outer = run.map(([i, d]) => at(i, inset - fat * 0.5 * prof(d)));
  const inner = run.map(([i, d]) => at(i, inset + fat * 0.5 * prof(d)));
  // where the outline turns tightly the inner edge would run backwards
  for (let k = 1; k < run.length; k++) {
    const p0 = poly[run[k - 1][0]], p1 = poly[run[k][0]];
    if ((inner[k][0] - inner[k - 1][0]) * (p1[0] - p0[0]) + (inner[k][1] - inner[k - 1][1]) * (p1[1] - p0[1]) <= 0) return null;
  }
  return outer.concat(inner.reverse());
}

function inside([x, y], poly) {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i], [xj, yj] = poly[j];
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c;
  }
  return c;
}
const overlaps = (a, b, dx, dy) => a.x0 + dx < b.x1 && a.x1 + dx > b.x0 && a.y0 + dy < b.y1 && a.y1 + dy > b.y0;
const move = (dx, dy) => `translate(${fmt(dx)} ${fmt(dy)})`;

// Work out, for every part of a figure, what shades it.
function plan(fig, ctx) {
  const mirrored = !!(fig.reflected || ctx.reflected);
  const L = mirrored ? [ctx.light[0], -ctx.light[1]] : ctx.light;
  const kForm = ctx.form ?? 0.2, kThrow = ctx.throw ?? 0.1;
  const byName = new Map(fig.parts.map((p) => [p.name, p]));
  const info = new Map();
  const solids = [];
  fig.parts.forEach((p, i) => {
    const it = { i, host: null, m: null, far: false, form: null, casts: [], solid: false };
    info.set(p, it);
    if (p.kind !== 'shape') return;
    if (p.clip) {
      // a patch: follow the clips up to the form it lies on
      let h = byName.get(p.clip), guard = 0;
      while (h && h.clip && guard++ < 8) h = byName.get(h.clip);
      it.host = h && h.kind === 'shape' ? h : null;
      return;
    }
    if (!p.pts) return;
    it.m = measure(p);
    it.far = p.far >= 0.5;
    it.solid = p.shade > 0 && p.opacity >= 0.9 && it.m.thick > 3;
    if (it.solid) solids.push(p);
    if (p.shade > 0 && !p.shadow && !it.far && !FORMLESS.has(p.material)) {
      const d = Math.min(it.m.thick * kForm * p.shade, 60);
      if (d >= 0.8) it.form = [-L[0] * d, -L[1] * d];
    }
    if (ctx.gloss !== false && !it.far && p.light >= 0.35 && GLOSSY.has(p.material) && it.m.thick > 14) it.gloss = glossPts(it.m, L, p.light);
  });
  for (const a of solids) {
    const A = info.get(a);
    const d = Math.min(Math.max(A.m.thick * kThrow, 2), 26);
    const dx = L[0] * d, dy = L[1] * d;
    for (const b of solids) {
      const B = info.get(b);
      if (B.i >= A.i || B.far) continue;
      if (a.group === b.group && (HARD.has(a.material) || HARD.has(b.material))) continue;
      if (!overlaps(A.m.box, B.m.box, dx, dy)) continue;
      B.casts.push({ part: a, dx, dy });
    }
  }
  // a highlight that a nearer part half covers reads as a flaw: leave it out
  const shapes = fig.parts.filter((p) => p.kind === 'shape' && !p.clip && p.pts && p.opacity >= 0.5);
  for (const [p, it] of info) {
    if (!it.gloss) continue;
    const gl = it.gloss, probes = [gl[0], gl[Math.floor(gl.length / 4)], gl[Math.floor(gl.length / 2) - 1], gl[Math.floor((gl.length * 3) / 4)]];
    const gb = bbox(gl);
    for (const q of shapes) {
      const Q = info.get(q);
      if (Q.i <= it.i || !overlaps(gb, Q.m.box, 0, 0)) continue;
      if (probes.some((pt) => inside(pt, Q.m.poly))) { it.gloss = null; break; }
    }
  }
  return { info, mirrored, line: (ctx.line ?? 2.5) * (mirrored ? 0.8 : 1), depth: ctx.depth ?? 1 };
}

const clipOf = (doc, it, p) => (it.cp ??= clipPathFor(doc, p));
const shaded = (it, p) => it && (it.far || it.form || it.casts.length > 0 || !!(p.shadow && p.pts));

// The shadow shapes of a form, painted over an area that is already clipped: `base` and
// `tone` are the colours of whatever is being painted (the form itself or a patch on it).
function shadowShapes(p, it, base, tone) {
  let s = '';
  if (it.far) return s;
  if (it.form) s += el('path', { d: geomD(p), fill: base, transform: move(it.form[0], it.form[1]) });
  for (const c of it.casts) s += el('path', { d: geomD(c.part), fill: tone, transform: move(c.dx, c.dy) });
  if (p.shadow && p.pts) s += el('path', { d: polyOrCurve(p.shadow), fill: tone });
  return s;
}

// The colour of a gradient at t, and the one flat colour a shaded part takes from it.
function gradAt(f, t) {
  const st = f.stops;
  if (t <= st[0][0]) return st[0][1];
  for (let i = 1; i < st.length; i++) if (t <= st[i][0]) return mix(st[i - 1][1], st[i][1], (t - st[i - 1][0]) / ((st[i][0] - st[i - 1][0]) || 1));
  return st[st.length - 1][1];
}
const flat = (f) => (!f || typeof f === 'string' ? f : gradAt(f, 0.5));

// A sky may be painted in flat steps instead of a smooth blend.
function fillOf(doc, p, ctx) {
  const f = p.fill, n = ctx.bands || 0;
  if (!f || typeof f === 'string' || !n || p.material !== 'sky') return paint(doc, f, p);
  const stops = [];
  for (let i = 0; i < n; i++) { const c = gradAt(f, (i + 0.5) / n); stops.push([i / n, c], [(i + 1) / n, c]); }
  return paint(doc, { ...f, stops }, p);
}

// Authored shadow regions are short point lists meant as smooth outlines.
const polyOrCurve = (pts) => geomD({ pts, closed: true, smooth: 1 });

function shape(doc, p, ctx) {
  const { info, depth } = ctx.cel;
  const it = info.get(p);
  const d = geomD(p), ga = geomAttrs(p);
  if (p.clip) {
    const host = it.host, H = host && info.get(host);
    const own = p.shadow && p.pts;
    if (!shaded(H, host) && !own) return el('path', { d, ...ga, fill: paint(doc, p.fill, p) });
    const base = flat(p.fill), tone = shadeOf(base, depth);
    if (!p.pts) return el('path', { d, ...ga, fill: base });
    const wholly = H && shaded(H, host) && (H.far || H.form);
    let s = el('path', { d, fill: wholly ? tone : base });
    if (H && shaded(H, host)) s += shadowShapes(host, H, base, tone);
    if (own) s += el('path', { d: polyOrCurve(p.shadow), fill: tone });
    return g({ 'clip-path': clipOf(doc, it, p) }, s);
  }
  if (!shaded(it, p)) return el('path', { d, ...ga, fill: fillOf(doc, p, ctx) }) + (it.gloss ? el('path', { d: polyD(it.gloss), fill: glossOf(flat(p.fill), 0.7) }) : '');
  const base = flat(p.fill), tone = shadeOf(base, depth);
  let s = el('path', { d, fill: it.far || it.form ? tone : base }) + shadowShapes(p, it, base, tone);
  if (it.gloss) s += el('path', { d: polyD(it.gloss), fill: glossOf(base, 0.7) });
  return g({ 'clip-path': clipOf(doc, it, p) }, s);
}

function outline(doc, p, ctx) {
  const { line, depth } = ctx.cel;
  const w = 2 * line * p.width * (p.far >= 0.5 ? 0.85 : 1);
  return el('path', { d: geomD(p), ...geomAttrs(p), fill: 'none', stroke: inkOf(flat(p.fill), depth), 'stroke-width': w, 'stroke-linejoin': 'round' });
}

// An inner line: an even stroke, or a ribbon that thins toward its ends by `taper`.
function line(doc, p, ctx) {
  const color = p.color || ctx.ink || '#3a2030';
  const [t0, t1] = p.taper || [1, 1];
  if (!p.pts || p.closed || (t0 <= 0.02 && t1 <= 0.02) || p.pts.length < 2) {
    return el('path', { d: geomD(p), ...geomAttrs(p), fill: 'none', stroke: color, 'stroke-width': p.width, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' });
  }
  const ease = (x) => Math.sin((Math.PI / 2) * Math.min(1, Math.max(0, x))) ** 0.8;
  const width = (u) => p.width * (1 - t0 * (1 - ease(u / 0.42))) * (1 - t1 * (1 - ease((1 - u) / 0.42)));
  let s = el('path', { d: polyD(ribbon(p.pts, width, { smooth: p.smooth, per: 8 })), fill: color });
  // an end that keeps some width is rounded off
  const cap = (pt, t) => (p.width * (1 - t) > 0.6 ? el('circle', { cx: pt[0], cy: pt[1], r: (p.width * (1 - t)) / 2, fill: color }) : '');
  s += cap(p.pts[0], t0) + cap(p.pts[p.pts.length - 1], t1);
  return s;
}

const mark = (doc, p) => el('path', { d: geomD(p), ...geomAttrs(p), fill: paint(doc, p.fill, p) });

// A contact shadow: a hard ellipse, pushed a little away from the light, that multiplies
// the ground under it by a pale violet. Every ground colour so gets its own shadow tone.
function contact(doc, c, ctx) {
  const L = ctx.light;
  return el('ellipse', { cx: c.cx + L[0] * c.rx * 0.12, cy: c.cy + c.ry * 0.1, rx: c.rx * 1.02, ry: c.ry, fill: '#bcb3da', style: 'mix-blend-mode:multiply' });
}

const style = {
  name: 'cel',
  label: 'Cel shading',
  defaults: { ink: '#3a2030' },
  outline, shape, line, mark, contact,
  figure: (doc, fig, ctx = {}) => renderFigure(doc, fig, style, { ...ctx, cel: plan(fig, ctx) }),
};
export default style;
