// The press: the page-wide filters. Each is defined once and used once.
import { el, g } from '../../core/svg.mjs';
import { fmt } from '../../core/geom.mjs';
import { hexToRgb } from '../../core/color.mjs';

const region = (w, h) => ({ filterUnits: 'userSpaceOnUse', x: 0, y: 0, width: w, height: h, 'color-interpolation-filters': 'sRGB' });

// The cumulative distribution of two-octave fractal noise, measured from the pinned renderer
// at 33 evenly spaced levels. Passing the noise through it spreads the values evenly over
// 0..1, so a grey of v on a plate becomes grain that covers v of the paper.
const EVEN = '0 0 0 0 0 0.001 0.002 0.006 0.016 0.034 0.063 0.104 0.158 0.226 0.309 0.405 0.517 0.611 0.705 0.785 0.849 0.9 0.939 0.967 0.984 0.993 0.998 0.999 1 1 1 1 1';

// A mask that turns a grey page into grain: white dots where grey + noise passes 1.
export function stippleMask(doc, { w, h, seed, freq, content, gain = 7 }) {
  const f = doc.id('fx');
  doc.def(el('filter', { id: f, ...region(w, h) },
    el('feTurbulence', { type: 'fractalNoise', baseFrequency: fmt(freq), numOctaves: 2, seed, result: 'n' }),
    el('feColorMatrix', { in: 'n', type: 'matrix', values: '1 0 0 0 0 1 0 0 0 0 1 0 0 0 0 0 0 0 0 1', result: 'm' }),
    el('feComponentTransfer', { in: 'm', result: 'u' }, ['R', 'G', 'B'].map((c) => el('feFunc' + c, { type: 'table', tableValues: EVEN }))),
    el('feComposite', { in: 'SourceGraphic', in2: 'u', operator: 'arithmetic', k1: 0, k2: gain, k3: gain, k4: -gain })));
  const m = doc.id('mk');
  doc.def(el('mask', { id: m, maskUnits: 'userSpaceOnUse', x: 0, y: 0, width: w, height: h }, g({ filter: `url(#${f})` }, content)));
  return `url(#${m})`;
}

// Tooth: every edge on the page is pushed about by a pixel or two, a slow wander (a hand-cut
// edge) and a fine one (ink on rough paper).
export function toothFilter(doc, { w, h, seed, amount = 1 }) {
  const f = doc.id('fx');
  doc.def(el('filter', { id: f, ...region(w, h) },
    el('feTurbulence', { type: 'fractalNoise', baseFrequency: fmt(0.022 / Math.max(amount, 0.5)), numOctaves: 1, seed, result: 'slow' }),
    el('feDisplacementMap', { in: 'SourceGraphic', in2: 'slow', scale: fmt(5 * amount), xChannelSelector: 'R', yChannelSelector: 'G', result: 'a' }),
    el('feTurbulence', { type: 'fractalNoise', baseFrequency: 0.5, numOctaves: 1, seed: seed + 1, result: 'fine' }),
    el('feDisplacementMap', { in: 'a', in2: 'fine', scale: fmt(3.2 * amount), xChannelSelector: 'R', yChannelSelector: 'G' })));
  return `url(#${f})`;
}

// The sheet: a warm tint with fine tooth, multiplied over the page, and a scatter of fibres.
export function paperSheet(doc, { w, h, seed, color, amount = 1, rnd }) {
  if (amount <= 0) return el('rect', { width: w, height: h, fill: color, style: 'mix-blend-mode:multiply' });
  const [r, gg, b] = hexToRgb(color);
  const a = 0.085 * amount;
  const f = doc.id('fx');
  const row = (v) => `${fmt(-a)} 0 0 0 ${fmt(Math.min(1, v + a * 0.5))}`;
  doc.def(el('filter', { id: f, ...region(w, h) },
    el('feTurbulence', { type: 'fractalNoise', baseFrequency: 0.85, numOctaves: 2, seed, result: 'n' }),
    el('feColorMatrix', { in: 'n', type: 'matrix', values: `${row(r)} ${row(gg)} ${row(b)} 0 0 0 0 1` })));
  const k = w / 3000;
  const count = Math.round(170 * amount * ((w * h) / 4.5e6));
  let dark = '', pale = '';
  for (let i = 0; i < count; i++) {
    const x = rnd.range(0, w), y = rnd.range(0, h), len = rnd.range(14, 46) * k, ang = rnd.range(0, 6.283), bow = rnd.range(-0.3, 0.3) * len;
    const dx = Math.cos(ang) * len, dy = Math.sin(ang) * len;
    const d = `M${fmt(x)} ${fmt(y)}q${fmt(dx / 2 - dy * bow / len)} ${fmt(dy / 2 + dx * bow / len)} ${fmt(dx)} ${fmt(dy)}`;
    if (i % 3) dark += d; else pale += d;
  }
  const hair = (d, stroke, opacity) => el('path', { d, fill: 'none', stroke, 'stroke-width': fmt(1.1 * k), 'stroke-linecap': 'round', opacity });
  return g({},
    el('rect', { width: w, height: h, filter: `url(#${f})`, style: 'mix-blend-mode:multiply' }),
    hair(dark, '#8a7458', 0.1 * Math.min(amount, 1.5)),
    hair(pale, '#ffffff', 0.16 * Math.min(amount, 1.5)));
}
