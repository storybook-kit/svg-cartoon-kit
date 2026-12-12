// Bouncy: a thick-line, hand-inked cartoon. Every form gets a brush-ink outline whose
// weight follows the light (thin where the form faces it, heavy on the far side and
// underneath, swelling through the bends), inner lines are tapered brush strokes, fills
// are flat, bold and warm, and a round form carries one flat highlight. Reflections in
// water are drawn with the same ink, quieter: a lighter, tinted line and rippled edges.
//
// ctx options (all optional; pass them to compose() for a page or to draw(fig, {...})
// for one figure):
//   ink        the pen's colour                                   default '#2a1620'
//   line       pen weight in px for a character about 100 cast units tall at 3 px per cast unit
//              (it runs from about 0.65 of this on the lit side to 1.3 underneath)   default 10
//   sceneLine  pen weight in px for near scenery                  default 6.5
//   role       'character' | 'scenery': overrides the guess (a figure with a pose or an
//              expression is a character)
//   depth      0 far ... 1 near, for scenery: overrides the guess from where it stands
//   wobble     0..2 how uneven the hand is                        default 1
//   open       0..1 how far an inner contour dies away where it faces the light   default 1
//   shade      0..1 the flat shadow on the side away from the light   default 1
//   shine      0..1 the flat highlight on round forms             default 1
//   cheer      0..1 how far the sky is pushed from its scene's mood toward a clear blue   default 0
//   extras     pictograms around a figure, off by default. false | 'auto' | an object
//              { accents, motion, splash }: see bouncy/extras.mjs, and bouncy/extras_demo.mjs
//              for a page that shows them
import { el, g } from '../core/svg.mjs';
import { pathD, bbox } from '../core/geom.mjs';
import { rng } from '../core/rng.mjs';
import { geomD, geomAttrs, paint, clipPathFor } from './base.mjs';
import { trace, frame, weights, pushOut, sliver, stroke, taperOf, wave, polyPath, extend, clamp, f1 } from './bouncy/ink.mjs';
import { bold, cheer, cloudy, shadeOf, shineOf, watery, sceneInk, mix, isHex, lightness } from './bouncy/colour.mjs';
import { extrasFor } from './bouncy/extras.mjs';

const FLAT_ONLY = new Set(['sky', 'cloud', 'ground', 'wet']);   // big fields: no form shading, gradients kept
const SHADOW = '#3b1b44';
const INNER = 0.56;                                              // an inner contour's share of the pen

// --- what the style knows about one figure --------------------------------------
function setup(fig, ctx) {
  const reflected = !!(ctx.reflected || fig.reflected);
  const role = ctx.role || (fig.expr !== undefined || fig.pose !== undefined ? 'character' : 'scenery');
  const unit = fig.unit || 1;
  const character = role === 'character';
  let near = 1, W;
  if (character) {
    // one pen for the whole page: its weight follows the page's scale only gently, and the
    // figure's own size a little (lighter for a snail, fuller for a pig)
    const pts = fig.parts.flatMap((p) => (p.pts && p.kind === 'shape' ? p.pts : []));
    const b = pts.length ? bbox(pts) : { w: 330, h: 330 };
    W = ctx.line * clamp((unit / 3) ** 0.25, 0.7, 1.2) * clamp((Math.sqrt(b.w * b.h) / 310) ** 0.4, 0.6, 1.25);
  } else {
    // scenery standing higher on the page is farther away: a lighter pen
    near = ctx.depth ?? (fig.m ? clamp((fig.ground[1] / ctx.h - 0.52) / 0.42) : 0.35);
    W = ctx.sceneLine * (0.58 + 0.47 * near) * clamp(unit ** 0.5, 0.5, 1.2);
  }
  const light = reflected ? [ctx.light[0], -ctx.light[1]] : ctx.light;
  const base = fig.name.replace(/:reflection$/, '');
  return {
    fig, ctx, reflected, character, near, light, unit,
    W: W * (reflected ? 0.72 : 1),
    ink: reflected ? mix(ctx.ink, '#3d6f9e', 0.38) : ctx.ink,
    sky: base === 'sky' || base === 'puddle:zenith',
    rnd: (label) => rng(ctx.seed, `bouncy/${base}/${label}`),
    traced: new Map(),
    form: new Map(),
  };
}

const tone = (c, p, F) => {
  if (!isHex(c)) return c;
  if (F.sky || p.material === 'sky') return cheer(c, F.ctx.cheer);
  if (p.material === 'cloud') return cloudy(c, F.ctx.cheer);
  return F.reflected ? watery(bold(c)) : bold(c);
};

// A part's fill as the style paints it: big fields keep their gradient, forms go flat.
function fillOf(p, F) {
  const f = p.fill;
  if (!f) return null;
  if (typeof f === 'string') return tone(f, p, F);
  if (F.sky || FLAT_ONLY.has(p.material) || p.width === 0) return { ...f, stops: f.stops.map(([t, c]) => [t, tone(c, p, F)]) };
  return tone(f.stops[Math.floor(f.stops.length / 2)][1], p, F);
}

// A part's curve as the hand draws it: traced densely, and for an inked form pushed in
// and out by a slow seeded wobble, so no edge is quite the ruler's. Fills, clips, shadows
// and the ink all follow this one trace, so they stay in register.
function traced(p, F) {
  let t = F.traced.get(p);
  if (!t) {
    const closed = p.closed !== false;
    let s = trace(p.pts, { closed, smooth: p.smooth, step: clamp(F.W * 0.6, 2.5, 7) });
    let fr = frame(s, closed);
    const drawn = handDrawn(p, F);
    if (drawn && s.length > 5) {
      const amp = Math.min(0.03 * fr.r, 0.17 * F.W) * F.ctx.wobble;
      if (amp > 0.15) {
        const wob = wave(F.rnd(p.name + '/w'), { waves: [1, 2, 3, 5], gains: [0.6, 1, 0.8, 0.4] });
        s = pushOut(s, fr, fr.u.map((u) => amp * wob(u)));
        fr = frame(s, closed);
      }
    }
    if (rippled(p, F)) { s = ripple(s, F); fr = frame(s, closed); }
    t = { s, fr, own: drawn || rippled(p, F) };
    F.traced.set(p, t);
  }
  return t;
}

const handDrawn = (p, F) => p.kind === 'shape' && p.pts && p.closed !== false && (p.width > 0 || !!p.clip) && !F.sky && F.ctx.wobble > 0;
const rippled = (p, F) => !!p.pts && F.reflected && !F.sky && p.material !== 'sky';

// The water moves what it mirrors a little from side to side.
function ripple(s, F) {
  const a = clamp(F.W * 0.42, 1, 3) * F.ctx.wobble;
  const wl = clamp(F.W * 6.5, 18, 40);
  return s.map(([x, y]) => [x + a * Math.sin((y / wl) * Math.PI * 2) + a * 0.5 * Math.sin((y / (wl * 2.7)) * Math.PI * 2 + 1.3), y]);
}

// The path of a part as drawn: the hand's trace where the style redraws the edge, the
// part's own smooth curve otherwise.
const dOf = (p, F) => (p.pts && (handDrawn(p, F) || rippled(p, F)) ? polyPath(traced(p, F).s, p.closed !== false) : geomD(p));

function penFor(p, F, fr) {
  // a thin limb takes a lighter pen than a broad body
  const thin = clamp(0.55 + (0.45 * fr.r) / (1.6 * F.W), 0.55, 1);
  return F.W * p.width * thin * (p.far ? 0.86 : 1);
}

const inkFor = (p, F) => {
  if (F.character) return F.ink;
  const f = typeof p.fill === 'string' ? p.fill : p.fill?.stops?.[Math.floor(p.fill.stops.length / 2)]?.[1];
  const c = sceneInk(tone(f || F.ink, p, F), F.ctx.ink, F.near);
  return F.reflected ? mix(c, '#3d6f9e', 0.3) : c;
};

// The ink of one part. `k` scales the pen: 1 for the silhouette pass under the whole
// figure, less for the inner contour drawn where the part lies over the rest of the figure.
function outline(doc, p, F, k = 1) {
  const ink = inkFor(p, F);
  if (!p.pts) return el('path', { d: p.d, ...geomAttrs(p), fill: 'none', stroke: ink, 'stroke-width': 1.8 * F.W * p.width * k, 'stroke-linejoin': 'round' });
  const { s, fr } = traced(p, F);
  if (s.length < 3) return '';
  const W = penFor(p, F, fr) * k;
  const inner = k < 1;
  const w = weights(s, fr, { W, light: F.light, wob: wave(F.rnd(p.name + '/o')), rough: 0.15 * F.ctx.wobble, open: inner && !F.reflected ? F.ctx.open : 0 });
  return el('path', { d: polyPath(pushOut(s, fr, w)), fill: ink, ...(inner ? {} : { stroke: ink, 'stroke-width': f1(W * 0.12), 'stroke-linejoin': 'round' }) });
}

function shape(doc, p, F, parent) {
  const fill = fillOf(p, F);
  const d = dOf(p, F);
  const attrs = p.pts ? {} : geomAttrs(p);
  const flat = typeof fill === 'string';
  if (!fill) return '';
  if (!flat) return el('path', { d, ...attrs, fill: paint(doc, fill, p) });
  let base = p.far && !F.reflected ? mix(fill, shadeOf(fill), 0.7) : fill;
  const plain = () => el('path', { d, ...attrs, fill: base });
  if (!p.pts || F.reflected || FLAT_ONLY.has(p.material)) return plain();
  const ctx = F.ctx;
  // a clipped patch (a chest, a mud mark) takes its parent's shadow, so the form reads as one
  if (p.clip) {
    const up = parent && F.form.get(parent.name);
    if (!up || !(p.shade > 0)) return plain();
    return el('path', { d, fill: shadeOf(base) })
      + g({ 'clip-path': clipOf(doc, d) }, el('path', { d: up.d, fill: base, transform: `translate(${f1(up.dx)} ${f1(up.dy)})` }));
  }
  const { s, fr } = traced(p, F);
  let out = '';
  const k = p.far ? 0 : Math.min(0.2 * fr.r, 2.3 * F.W) * p.shade * ctx.shade;
  if (k >= 1.2 && !p.shadow) {
    const dx = -F.light[0] * k, dy = -F.light[1] * k;
    F.form.set(p.name, { d, dx, dy });
    out += el('path', { d, fill: shadeOf(base) }) + g({ 'clip-path': clipOf(doc, d) }, el('path', { d, fill: base, transform: `translate(${f1(dx)} ${f1(dy)})` }));
  } else out += plain();
  if (p.light >= 0.45 && ctx.shine > 0 && !p.far && fr.r > 6) {
    const hi = sliver(s, fr, F.light, { gap: clamp(0.2 * fr.r, 3, 3.2 * F.W), thick: clamp(0.19 * fr.r, 2.5, 2.4 * F.W) * Math.min(1, 0.55 + p.light * 0.75) * ctx.shine, span: 0.17 + 0.06 * p.light });
    if (hi) out += el('path', { d: polyPath(hi), fill: shineOf(base) });
  }
  return out;
}

// The shadow a figure's author drew on a part: a flat darker shape over the part and
// everything clipped to it.
const authored = (doc, p, F) => g({ 'clip-path': clipOf(doc, dOf(p, F)) }, el('path', { d: pathD(p.shadow), fill: SHADOW, opacity: 0.2 }));

function line(doc, p, F) {
  const light = isHex(p.color) && lightness(p.color) > 0.78;        // shine on water, rain, a white rope
  let color = p.color ? tone(p.color, p, F) : F.ink;
  if (p.color && F.character && !light) color = mix(color, F.ink, 0.86);
  if (!p.color && !F.character) color = F.ctx.ink;
  if (!p.pts) return el('path', { d: p.d, ...geomAttrs(p), fill: 'none', stroke: color, 'stroke-width': p.width, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' });
  const k = F.reflected ? 0.85 : 1;
  const wpx = (F.character ? clamp(p.width * 1.4, 0.3 * F.W, 0.8 * F.W) : Math.max(p.width * 1.2, 1.5)) * k;
  const rnd = F.rnd(p.name + '/l');
  const rough = 0.16 * F.ctx.wobble;
  if (p.closed) {
    const { s, fr } = traced(p, F);
    if (s.length < 3) return '';
    const wob = wave(rnd);
    const half = s.map((q, i) => (wpx / 2) * (1 + rough * wob(fr.u[i])));
    return el('path', { d: polyPath(pushOut(s, fr, half)) + polyPath(pushOut(s, fr, half.map((v) => -v))), fill: color, 'fill-rule': 'evenodd' });
  }
  let s = trace(p.pts, { closed: false, smooth: p.smooth, step: clamp(wpx * 0.8, 2, 5) });
  if (F.reflected) s = ripple(s, F);
  if (s.length < 2) return '';
  // a tapered end is a flick of the brush: it runs on a little past where it was aimed
  const [t0, t1] = p.taper;
  if (F.character) s = extend(s, t0 >= 0.5 ? wpx * 0.5 * t0 : 0, t1 >= 0.5 ? wpx * 0.5 * t1 : 0);
  const prof = taperOf(p.taper);
  const wob = wave(rnd, { whole: false });
  return el('path', { d: polyPath(stroke(s, (u) => wpx * prof(u) * (1 + rough * wob(u)))), fill: color });
}

const mark = (doc, p, F) => {
  const fill = fillOf(p, F);
  return fill ? el('path', { d: dOf(p, F), ...(p.pts ? {} : geomAttrs(p)), fill: typeof fill === 'string' ? fill : paint(doc, fill, p) }) : '';
};

// A contact shadow: one bold flat shape, a little toward the side away from the light.
function contact(doc, c, F) {
  const rnd = F.rnd('contact');
  const wob = wave(rnd);
  const n = 22, pts = [];
  const rx = c.rx * 1.04, ry = Math.max(c.ry * 1.05, c.rx * 0.085);
  for (let i = 0; i < n; i++) {
    const a = (Math.PI * 2 * i) / n;
    const k = 1 + 0.05 * F.ctx.wobble * wob(i / n);
    pts.push([c.cx + F.light[0] * ry * 0.7 + Math.cos(a) * rx * k, c.cy + ry * 0.1 + Math.sin(a) * ry * k]);
  }
  return el('path', { d: pathD(pts), fill: SHADOW, opacity: 0.27 });
}

function drawFigure(doc, fig, ctx) {
  const F = setup(fig, ctx);
  const byName = new Map(fig.parts.map((p) => [p.name, p]));
  const clips = new Map();
  const clipRef = (name) => {
    if (!clips.has(name)) {
      const target = byName.get(name);
      if (!target) throw new Error(`${fig.name}: clip target "${name}" not found`);
      clips.set(name, target.pts ? clipOf(doc, dOf(target, F)) : clipPathFor(doc, target));
    }
    return clips.get(name);
  };
  // an authored shadow goes on after the last part clipped to its owner
  const due = new Map();
  fig.parts.forEach((p, i) => { if (p.kind === 'shape' && p.shadow && p.pts && !F.reflected && !p.clip) due.set(p.name, i); });
  fig.parts.forEach((p, i) => { if (p.clip && due.has(p.clip)) due.set(p.clip, i); });
  const after = new Map();
  for (const [name, i] of due) after.set(i, (after.get(i) || []).concat(name));

  const ex = F.reflected ? null : extrasFor(fig, F, ctx);
  const outlined = (q) => q.kind === 'shape' && q.width > 0 && !q.clip;
  const seen = new Set();
  const out = [];
  if (fig.contact && !F.reflected) out.push(contact(doc, fig.contact, F));
  if (ex) out.push(ex.behind);
  // The silhouette: the full weight of the pen round every solid part, under the whole
  // figure, so it shows only where it reaches past the figure's own fills.
  out.push(fig.parts.filter((q) => outlined(q) && q.opacity >= 1).map((q) => outline(doc, q, F)).join(''));
  fig.parts.forEach((p, i) => {
    let s = '', ink = '';
    if (p.kind === 'shape' && !p.clip && !seen.has(p.group)) {
      seen.add(p.group);
      // the inner contour: a lighter line where this group lies over what is already drawn
      const members = fig.parts.filter((q) => q.group === p.group && outlined(q));
      const solo = members.length === 1 && members[0] === p;
      ink = members.map((q) => { const o = outline(doc, q, F, q.opacity < 1 ? 1 : INNER); return q.opacity < 1 && !solo ? g({ opacity: q.opacity }, o) : o; }).join('');
      if (!solo || p.opacity >= 1) { out.push(ink); ink = ''; }
    }
    s += p.kind === 'line' ? line(doc, p, F) : p.kind === 'mark' ? mark(doc, p, F) : shape(doc, p, F, p.clip ? byName.get(p.clip) : null);
    if (p.clip) s = g({ 'clip-path': clipRef(p.clip) }, s);
    s = ink + s;
    if (p.opacity < 1) s = g({ opacity: p.opacity }, s);
    out.push(s);
    for (const name of after.get(i) || []) out.push(authored(doc, byName.get(name), F));
  });
  if (ex) out.push(ex.front);
  return g({}, out);
}

function clipOf(doc, d) {
  const id = doc.id('cp');
  doc.def(el('clipPath', { id }, el('path', { d })));
  return `url(#${id})`;
}

const style = {
  name: 'bouncy',
  label: 'Thick-line bouncy cartoon',
  defaults: { ink: '#2a1620', line: 10, sceneLine: 6.5, wobble: 1, open: 1, shade: 1, shine: 1, cheer: 0, extras: false },
  figure: drawFigure,
};
export default style;
