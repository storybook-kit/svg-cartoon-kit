// Textured print: flat shapes with grain, drawn the way a screen print or a
// risograph is built up. No outlines: a shape is one flat colour, and its form
// is a second, darker ink laid over it as grain that thickens away from the
// light. Where one shape lies over another, the lower one takes a band of the
// same grain. Lines (eyes, mouths, creases) are tapered crayon strokes.
//
// How a page is made. Every part is written once with four "plates" side by
// side (see plates.mjs):
//   colour   the flat colour of the part
//   ink      the overprint ink that turns that colour into its shadow tone
//   shadow   how much of that ink the part takes here (0 none ... 1 solid), as a grey
//   light    how much bare paper shows through here, as a grey
// finish() separates the plates into four pages and prints them: the colour
// page; the ink page multiplied over it through a stipple cut from the shadow
// page and seeded noise (so shading is grain density, never a smooth
// gradient), a little out of register; paper-coloured specks through a stipple
// cut from the light page; a slight tooth on every edge; and a sheet of paper
// over everything. The page has four filters in all, however many parts it has.
//
// ctx options (all optional; pass them to compose() or to draw()):
//   grain        0..2 strength of grain and stippled shading (default 1)
//   grainSize    size of the grain in page px at 3000 px wide (default 1)
//   misregister  [dx, dy] px the shadow ink sits off the colour (default [2.2, 1.4])
//   tooth        0..2 roughness of shape edges (default 1)
//   paper        0..2 strength of the paper's tooth and fibres (default 1)
//   paperColor   the sheet's tint, multiplied over the page (default '#fefaf1')
//   gradGrain    0..2 how much grain a gradient fill carries (default 1; 0 for a plain blend)
//   ripple       0..2 how much a reflection wavers (default 1)
import { el, g } from '../core/svg.mjs';
import { bbox, fmt, pathD, polyD, ribbon, sample } from '../core/geom.mjs';
import { geomAttrs, flatColor } from './base.mjs';
import { plate, only, separate, PLATE, BARE_INK } from './textured/plates.mjs';
import { tone, shadeOf, inkOf, inkLine, darkInk, grey, lum, under } from './textured/inks.mjs';
import { stippleMask, toothFilter, paperSheet } from './textured/press.mjs';

const clamp = (v, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));

// Per material: grit (a little of the shadow ink everywhere), speck (bare paper showing
// through), blend (how much grain a gradient fill carries: its cover at the darkest
// stop), form (scales form shading).
const MATERIAL = {
  fluff: { grit: 0.05, speck: 0.035, form: 1 },
  skin: { grit: 0.04, speck: 0.025, form: 1 },
  mud: { grit: 0.2, speck: 0.08, form: 1 },
  wet: { grit: 0, speck: 0, blend: 0.12, form: 0.6 },
  wood: { grit: 0.1, speck: 0.05, form: 1 },
  metal: { grit: 0.06, speck: 0.04, form: 1 },
  leaf: { grit: 0.08, speck: 0.04, form: 1 },
  ground: { grit: 0.06, speck: 0.05, blend: 0.38, form: 1 },
  sky: { grit: 0, speck: 0.012, blend: 0.15, form: 0.5 },
  stone: { grit: 0.12, speck: 0.06, form: 1 },
  straw: { grit: 0.09, speck: 0.06, form: 1 },
  cloud: { grit: 0, speck: 0, form: 0.8 },
  plain: { grit: 0.05, speck: 0.03, blend: 0.4, form: 1 },
};
const materialOf = (p) => MATERIAL[p.material] || MATERIAL.plain;
// The ink of a shadow thrown on the ground.
const THROWN_INK = '#b5a69d';

// ---------------------------------------------------------------------------
// geometry

// The light for this figure: a reflection is lit from below-left when the scene is lit from above-left.
const lightOf = (ctx) => (ctx.reflected ? [ctx.light[0], -ctx.light[1]] : ctx.light);

// A reflection wavers: every point slides sideways by a wave of its height above the mirror line.
function waver(ctx) {
  const k = (ctx.ripple ?? 1) * (ctx.w / 3000);
  if (!ctx.reflected || k <= 0) return null;
  const y0 = ctx.mirrorY ?? 0;
  return ([x, y]) => {
    const d = Math.abs(y - y0);
    const a = k * 4.6 * clamp(d / 46) * (1 + clamp(d / 420) * 0.8);
    return [x + a * (0.72 * Math.sin((d * 6.283) / (31 * k + d * 0.02)) + 0.28 * Math.sin((d * 6.283) / (12.5 * k) + 1.3)), y];
  };
}

// Break long straight runs so a waver has something to bend.
function densify(pts, closed, step) {
  const out = [];
  const n = pts.length;
  for (let i = 0; i < (closed ? n : n - 1); i++) {
    const a = pts[i], b = pts[(i + 1) % n];
    const k = Math.max(1, Math.ceil(Math.abs(b[1] - a[1]) / step));
    for (let j = 0; j < k; j++) out.push([a[0] + ((b[0] - a[0]) * j) / k, a[1] + ((b[1] - a[1]) * j) / k]);
  }
  if (!closed) out.push(pts[n - 1]);
  return out;
}

// Path data and placement attributes of a part's own outline.
function outline(p, ctx) {
  if (!p.pts) return { d: p.d, at: geomAttrs(p) };
  const w = ctx.wave && p.material !== 'sky' ? ctx.wave : null;
  if (!w) return { d: pathD(p.pts, { closed: p.closed, smooth: p.smooth }), at: {} };
  const dense = p.smooth === 0 ? p.pts : sample(p.pts, { closed: p.closed, smooth: p.smooth, per: 6 }).map(([x, y]) => [x, y]);
  return { d: polyD(densify(dense, p.closed, 5 * (ctx.w / 3000)).map(w), p.closed), at: {} };
}

// A drawn line as a filled ribbon: thinner at the ends by `taper`, a little uneven like a crayon.
function strokeShape(p, ctx) {
  const w0 = Math.max(p.width * 1.2, 1.6 * (ctx.w / 3000));
  const [t0, t1] = p.taper || [1, 1];
  const even = p.closed || (t0 === 0 && t1 === 0);
  if (!p.pts || even) return null;
  const rnd = ctx.rng('line/' + p.name);
  const ph = rnd.range(0, 6.283), ph2 = rnd.range(0, 6.283);
  const ease = (x) => { const v = clamp(x); return v * v * (3 - 2 * v); };
  const width = (u) => {
    const a = 1 - t0 * (1 - ease(u / 0.42)), b = 1 - t1 * (1 - ease((1 - u) / 0.42));
    const wob = 1 + 0.1 * Math.sin(u * 9 + ph) + 0.06 * Math.sin(u * 23 + ph2);
    return Math.max(w0 * 0.14, w0 * Math.min(a, b) * wob);
  };
  let rb = ribbon(p.pts, width, { smooth: p.smooth, per: 8 });
  if (ctx.wave) rb = rb.map(ctx.wave);
  let d = polyD(rb, true);
  // round ends where the line keeps some of its width
  const s = sample(p.pts, { closed: false, smooth: p.smooth, per: 8 });
  for (const [u, pt] of [[0, s[0]], [1, s[s.length - 1]]]) {
    const r = width(u) / 2;
    if (r < 0.7) continue;
    const [x, y] = ctx.wave ? ctx.wave(pt) : pt;
    d += `M${fmt(x - r)} ${fmt(y)}a${fmt(r)} ${fmt(r)} 0 1 0 ${fmt(2 * r)} 0a${fmt(r)} ${fmt(r)} 0 1 0 ${fmt(-2 * r)} 0Z`;
  }
  return d;
}

// ---------------------------------------------------------------------------
// shared paint servers

const q2 = (v) => Math.round(v * 20) / 20;

// Form shading: none on the lit side, thickening to `max` on the side away from the light.
// `frame` is the box of the form being shaded (see forms()): the grain gathers toward the
// corner of that box farthest from the light.
function formRamp(doc, L, max, frame) {
  const id = doc.id('fr');
  doc.def(el('radialGradient', { id, cx: 0.5 - 0.31 * L[0], cy: 0.5 - 0.31 * L[1], r: 1, gradientUnits: 'userSpaceOnUse',
    gradientTransform: `translate(${fmt(frame.x0)} ${fmt(frame.y0)}) scale(${fmt(Math.max(frame.w, 1))} ${fmt(Math.max(frame.h, 1))})` },
    el('stop', { offset: 0.4, 'stop-color': '#fff', 'stop-opacity': 0 }),
    el('stop', { offset: 0.58, 'stop-color': '#fff', 'stop-opacity': max * 0.3 }),
    el('stop', { offset: 0.74, 'stop-color': '#fff', 'stop-opacity': max * 0.78 }),
    el('stop', { offset: 0.9, 'stop-color': '#fff', 'stop-opacity': max })));
  return `url(#${id})`;
}

// The forms of a figure. A silhouette group is one shape to the eye, so its parts must not
// each be shaded on their own: a seam would show where a small part (a snout, a tuft, a
// ham) lies on a large one. Within a group the large parts are forms, each shaded as one
// round thing, and every small part belongs to the form it overlaps most and is shaded as
// part of it. A clipped part (a belly patch, a mud spot) is shaded with the part it lies on.
// Returns part name -> the frame { x0, y0, w, h } its shading is laid out in.
function forms(fig) {
  const frames = new Map();
  const groups = new Map();
  for (const p of fig.parts) {
    if (p.kind !== 'shape' || p.clip || !p.pts) continue;
    if (!groups.has(p.group)) groups.set(p.group, []);
    groups.get(p.group).push({ p, b: bbox(p.pts) });
  }
  for (const members of groups.values()) {
    const big = Math.max(...members.map((m) => m.b.w * m.b.h));
    const major = members.filter((m) => m.b.w * m.b.h >= 0.35 * big).map((m) => ({ ...m, box: { ...m.b } }));
    for (const m of members) {
      if (m.b.w * m.b.h >= 0.35 * big) continue;
      let best = major[0], score = -Infinity;
      for (const M of major) {
        const ox = Math.min(m.b.x1, M.b.x1) - Math.max(m.b.x0, M.b.x0), oy = Math.min(m.b.y1, M.b.y1) - Math.max(m.b.y0, M.b.y0);
        const sc = ox > 0 && oy > 0 ? ox * oy : -Math.hypot(m.b.cx - M.b.cx, m.b.cy - M.b.cy);
        if (sc > score) { score = sc; best = M; }
      }
      m.owner = best;
      best.box.x0 = Math.min(best.box.x0, m.b.x0); best.box.y0 = Math.min(best.box.y0, m.b.y0);
      best.box.x1 = Math.max(best.box.x1, m.b.x1); best.box.y1 = Math.max(best.box.y1, m.b.y1);
    }
    const frameOf = (M) => ({ x0: M.box.x0, y0: M.box.y0, w: M.box.x1 - M.box.x0, h: M.box.y1 - M.box.y0 });
    for (const M of major) frames.set(M.p.name, frameOf(M));
    for (const m of members) if (m.owner) frames.set(m.p.name, frameOf(m.owner));
  }
  const byName = new Map(fig.parts.map((p) => [p.name, p]));
  for (const p of fig.parts) {
    if (frames.has(p.name) || !p.pts) continue;
    let t = p, guard = 0;
    while (t && t.clip && guard++ < 8) t = byName.get(t.clip);
    const b = bbox(p.pts);
    frames.set(p.name, (t && t !== p && frames.get(t.name)) || { x0: b.x0, y0: b.y0, w: b.w, h: b.h });
  }
  return frames;
}

// A patch of bare paper on the lit shoulder of a form.
function lightPatch(doc, L, max) {
  const m = q2(max);
  return 'url(#' + doc.once(`tx:light:${fmt(L[0])}:${fmt(L[1])}:${m}`, (id) => el('radialGradient', { id, cx: 0.5 - 0.3 * L[0], cy: 0.5 - 0.3 * L[1], r: 0.36, gradientUnits: 'objectBoundingBox' },
    el('stop', { offset: 0, 'stop-color': '#fff', 'stop-opacity': m }),
    el('stop', { offset: 0.45, 'stop-color': '#fff', 'stop-opacity': m * 0.6 }),
    el('stop', { offset: 1, 'stop-color': '#fff', 'stop-opacity': 0 }))) + ')';
}

function linear(doc, p, stops) {
  const b = bbox(p.pts);
  const [fx, fy] = p.fill.from || [0.5, 0];
  const [tx, ty] = p.fill.to || [0.5, 1];
  const id = doc.id('lg');
  doc.def(el('linearGradient', { id, gradientUnits: 'userSpaceOnUse', x1: b.x0 + fx * b.w, y1: b.y0 + fy * b.h, x2: b.x0 + tx * b.w, y2: b.y0 + ty * b.h },
    stops.map(([t, c]) => el('stop', { offset: t, 'stop-color': c }))));
  return `url(#${id})`;
}

// The four plates of a part's fill. A flat fill is one colour, its shadow ink and two greys.
// A gradient fill is split the way a printer would: a paler blend in the colour plate, and the
// rest of the way to each stop's true colour carried by grain of its shadow ink. `blend` is
// the most of the paper that grain covers, at the darkest stop.
function fillPlates(doc, p, ctx, mat, base) {
  const G = ctx.grain ?? 1;
  const grit = mat.grit * G * base.grit;
  // bare paper shows as white specks: fewer on a dark colour, where they would glare
  const speckOn = (c) => grey(clamp(mat.speck * G * base.speck * clamp(lum(c) * 1.5 - 0.1)));
  if (!p.fill || typeof p.fill === 'string' || !p.pts) {
    const c = tone(flatColor(p.fill) || '#888888');
    const speck = speckOn(c);
    return plate(c, inkOf(c, shadeOf(c)), grey(clamp(grit + base.far)), speck);
  }
  const stops = p.fill.stops.map(([t, c]) => [t, tone(c)]);
  const lums = stops.map(([, c]) => lum(c));
  const hi = Math.max(...lums), lo = Math.min(...lums);
  // what the water holds is smoother than the thing itself: half the grain
  const k = p.shade > 0 ? 0 : clamp((ctx.gradGrain ?? 1) * (mat.blend ?? 0.4) * (ctx.reflected ? 0.5 : 1));
  const speck = speckOn(stops[Math.floor(stops.length / 2)][1]);
  if (k <= 0 || hi - lo < 0.03) {
    return plate(linear(doc, p, stops), linear(doc, p, stops.map(([t, c]) => [t, inkOf(c, shadeOf(c))])), grey(clamp(grit + base.far)), speck);
  }
  const colour = [], ink = [], cover = [];
  stops.forEach(([t, c], i) => {
    // the darker the stop, the more of the paper its grain covers; the colour plate is
    // lightened by just what the grain will put back, so the eye still sees the stop's colour
    const cov = k * ((hi - lums[i]) / (hi - lo)) ** 0.8;
    const n = inkOf(c, shadeOf(c));
    colour.push([t, under(c, n, cov)]);
    ink.push([t, n]);
    cover.push([t, grey(clamp(grit + cov * (1 - grit)))]);
  });
  return plate(linear(doc, p, colour), linear(doc, p, ink), linear(doc, p, cover), speck);
}

// ---------------------------------------------------------------------------
// parts

function drawShape(doc, p, ctx, fig) {
  const mat = materialOf(p);
  const { d, at } = outline(p, ctx);
  const G = ctx.grain ?? 1;
  // a part on the far side of its figure sits back: an even veil of the shadow ink
  const base = { grit: 1, speck: 1, far: 0.2 * clamp(p.far || 0) };
  let s = el('path', { d, ...at, fill: fillPlates(doc, p, ctx, mat, base) });
  const shade = clamp(p.shade) * mat.form;
  if (shade > 0.02 && p.pts) {
    // a small form takes lighter shading: the grain is one size, and a small shape full of it turns to noise
    const fr = fig.frames.get(p.name);
    const small = clamp(0.45 + Math.sqrt(fr.w * fr.h) / (330 * (ctx.w / 3000)), 0.45, 1);
    s += only(PLATE.shadow, el('path', { d, fill: formRamp(doc, ctx.L, clamp(0.86 * shade * small * Math.min(G, 1.15)), fr) }));
  }
  if (p.shadow && p.pts) {
    const sd = ctx.wave ? polyD(sample(p.shadow, { per: 6 }).map(([x, y]) => ctx.wave([x, y])), true) : pathD(p.shadow);
    s += only(PLATE.shadow, el('path', { d: sd, fill: '#fff', opacity: 0.6, 'clip-path': fig.clipRef(p.name) }));
  }
  if (p.light > 0 && p.pts && p.material !== 'wet' && p.material !== 'sky') s += only(PLATE.light, el('path', { d, fill: lightPatch(doc, ctx.L, clamp(0.24 * p.light * G)) }));
  return s;
}

function drawLine(doc, p, ctx) {
  const c = inkLine(p.color || ctx.ink, ctx.ink);
  const G = ctx.grain ?? 1;
  // a crayon line: the paper's tooth shows through it
  const fill = plate(c, '#ffffff', '#000', grey(clamp((p.material === 'wet' ? 0 : 0.1) * G)));
  const ribbonD = strokeShape(p, ctx);
  if (ribbonD) return el('path', { d: ribbonD, fill });
  const { d, at } = outline(p, ctx);
  return el('path', { d, ...at, fill: 'none', stroke: fill, 'stroke-width': Math.max(p.width, 1.2 * (ctx.w / 3000)), 'stroke-linecap': 'round', 'stroke-linejoin': 'round' });
}

function drawMark(doc, p, ctx) {
  const { d, at } = outline(p, ctx);
  const mat = materialOf(p);
  const G = ctx.grain ?? 1;
  const rough = p.material === 'ground' || p.material === 'stone' || p.material === 'mud' ? 1 : 0;
  if (p.fill && typeof p.fill === 'object' && p.pts) return el('path', { d, ...at, fill: fillPlates(doc, p, ctx, mat, { grit: rough, speck: rough, far: 0 }) });
  const c = darkInk(tone(flatColor(p.fill) || '#888888'));
  return el('path', { d, ...at, fill: plate(c, inkOf(c, shadeOf(c)), grey(rough * mat.grit * G), grey(rough * mat.speck * G * clamp(lum(c) * 1.5 - 0.1))) });
}

// Where a part lies over what was drawn before it: a band of grain round its edge on the
// shadow plate, heavier on the side away from the light. Drawn under the part's whole group.
function castEdge(p, ctx) {
  if (!p.pts || !(p.width > 0)) return '';
  const { d } = outline(p, ctx);
  const b = bbox(p.pts);
  const k = ctx.w / 3000;
  const size = Math.sqrt(Math.max(1, b.w * b.h));
  const reach = clamp(size * 0.06, 6 * k, 20 * k) * Math.min(1.4, p.width);
  const rim = clamp(size * 0.014, 2 * k, 3.4 * k) * Math.min(1.4, p.width);
  // a small part needs a firmer edge to be seen at all
  const firm = clamp(1.5 - size / (260 * k), 1, 1.5);
  const [lx, ly] = ctx.L;
  return el('path', { d, fill: 'none', stroke: '#fff', 'stroke-width': rim * 2, 'stroke-linejoin': 'round', opacity: clamp(0.5 * firm) })
    + el('path', { d, fill: '#fff', opacity: clamp(0.4 * firm), transform: `translate(${fmt(lx * reach)} ${fmt(ly * reach)})` })
    + el('path', { d, fill: '#fff', opacity: clamp(0.46 * firm), transform: `translate(${fmt(lx * reach * 0.45)} ${fmt(ly * reach * 0.45)})` });
}

// The shadow a figure throws on the ground: one shadow ink for every ground it falls on
// (mud, grass, bare paper), as grain that is densest under the figure.
function contactShadow(c, ctx) {
  const [lx] = ctx.L;
  const e = (k, fill, o) => el('ellipse', { cx: c.cx + lx * c.rx * 0.16, cy: c.cy, rx: c.rx * k, ry: c.ry * k, fill, opacity: o });
  return plate('', e(1.12, THROWN_INK, 0.9), e(1.12, '#fff', 0.3) + e(0.84, '#fff', 0.42) + e(0.5, '#fff', 0.4), '');
}

function figureMarkup(doc, fig, ctx0) {
  const reflected = !!(ctx0.reflected || fig.reflected);
  const ctx = { ...ctx0, reflected, mirrorY: fig.ground ? fig.ground[1] : 0 };
  ctx.L = lightOf(ctx);
  ctx.wave = waver(ctx);
  ctx.ink = ctx.ink || '#3a2a33';
  const byName = new Map(fig.parts.map((p) => [p.name, p]));
  const clips = new Map();
  const state = {
    frames: forms(fig),
    clipRef(name) {
      if (!clips.has(name)) {
        const target = byName.get(name);
        if (!target) throw new Error(`${fig.name}: clip target "${name}" not found`);
        const id = doc.id('cp');
        const { d, at } = outline(target, ctx);
        doc.def(el('clipPath', { id }, el('path', { d, ...at })));
        clips.set(name, `url(#${id})`);
      }
      return clips.get(name);
    },
  };
  const seen = new Set();
  const out = [];
  const silhouette = [];
  let cast = false;
  const ground = fig.contact && !reflected ? contactShadow(fig.contact, ctx) : '';
  for (const p of fig.parts) {
    let s = '';
    if (p.kind === 'shape' && !p.clip && !seen.has(p.group)) {
      seen.add(p.group);
      const edges = fig.parts.filter((m) => m.group === p.group && m.kind === 'shape' && m.width > 0 && !m.clip).map((m) => castEdge(m, ctx)).join('');
      if (edges && silhouette.length) { s += only(PLATE.shadow, g({ opacity: clamp(0.9 * (ctx.grain ?? 1)) }, edges)); cast = true; }
    }
    let body = p.kind === 'line' ? drawLine(doc, p, ctx) : p.kind === 'mark' ? drawMark(doc, p, ctx) : drawShape(doc, p, ctx, state);
    if (p.clip) body = g({ 'clip-path': state.clipRef(p.clip) }, body);
    if (p.opacity < 1) body = g({ opacity: p.opacity }, body);
    out.push(s + body);
    if (!p.clip && p.closed !== false && p.kind !== 'line') { const { d, at } = outline(p, ctx); if (d) silhouette.push(el('path', { d, ...at })); }
  }
  if (!cast) return g({}, ground, out);
  // on the shadow plate the figure is cut to its own silhouette, so the grain a part throws
  // lands on the parts under it and never on the page behind the figure
  const id = doc.id('fs');
  doc.def(el('clipPath', { id }, silhouette));
  return ground + plate('<g>', '<g>', `<g clip-path="url(#${id})">`, '<g>') + out.join('') + '</g>';
}

// ---------------------------------------------------------------------------
// the press

function finish(doc, body, ctx) {
  const { w, h } = ctx;
  const k = w / 3000;
  const G = ctx.grain ?? 1;
  const pages = separate([body].flat(Infinity).join(''));
  const size = (ctx.grainSize ?? 1) * k;
  const seed = (ctx.seed >>> 0) % 9973;
  const [mx, my] = (ctx.misregister ?? [2.2, 1.4]).map((v) => v * k);
  const black = el('rect', { width: w, height: h, fill: '#000' });
  const shadowMask = stippleMask(doc, { w, h, seed: seed + 11, freq: 0.5 / size, content: black + pages.shadow });
  const lightMask = stippleMask(doc, { w, h, seed: seed + 29, freq: 0.6 / size, content: black + pages.light });
  const colourId = doc.id('pg');
  const tooth = (ctx.tooth ?? 1) > 0 ? toothFilter(doc, { w, h, seed: seed + 5, amount: (ctx.tooth ?? 1) * k }) : null;
  const paperColor = ctx.paperColor || '#fefaf1';
  const print = [
    el('use', { href: '#' + colourId }),
    // the ink page, on a sheet of plain shadow ink: a shadow thrown on bare paper prints in that
    G > 0 ? g({ transform: `translate(${fmt(mx)} ${fmt(my)})`, mask: shadowMask, style: 'mix-blend-mode:multiply' }, el('rect', { x: -8, y: -8, width: w + 16, height: h + 16, fill: BARE_INK }), pages.ink) : '',
    G > 0 ? el('rect', { width: w, height: h, fill: '#fffdf6', opacity: 0.85, mask: lightMask }) : '',
  ];
  return [
    // the colour page, plain, under the print: the tooth never opens a gap at the page's edge
    g({ id: colourId }, pages.colour),
    g(tooth ? { filter: tooth } : {}, print),
    paperSheet(doc, { w, h, seed: seed + 3, color: paperColor, amount: ctx.paper ?? 1, rnd: ctx.rng('textured/paper') }),
  ];
}

const style = {
  name: 'textured',
  label: 'Textured print',
  defaults: { ink: '#3a2a33' },
  figure: figureMarkup,
  finish,
};
export default style;
