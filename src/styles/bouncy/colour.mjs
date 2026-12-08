// The bouncy palette: every authored colour is pushed toward a bolder, warmer, more
// saturated version of itself, and the tones the style adds (a flat shadow, a flat
// highlight, the tint of a reflection) are derived from that.
import { hexToRgb, rgbToHex, rgbToHsl, hslToRgb, mix, shift } from '../../core/color.mjs';

const clamp = (v, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));
const ramp = (a, b, v) => clamp((v - a) / (b - a));
const hsl = (c) => rgbToHsl(hexToRgb(c));
const hex = (h, s, l) => rgbToHex(hslToRgb([((h % 360) + 360) % 360, clamp(s), clamp(l)]));
const memo = (fn) => { const m = new Map(); return (c, k = '') => { const key = c + '|' + k; if (!m.has(key)) m.set(key, fn(c, k)); return m.get(key); }; };
const isHex = (c) => typeof c === 'string' && /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(c);

export const lightness = (c) => (isHex(c) ? hsl(c)[2] : 0.5);

// Bolder and warmer. Greys take a breath of warmth instead of staying dead; colours that
// already have a hue get more of it; the darkest and lightest tones keep their value.
export const bold = memo((c, amount) => {
  if (!isHex(c)) return c;
  const k = amount === '' ? 1 : +amount;
  // the warmth is mixed in linear light, where a little goes a long way in the darks: spare them
  const [, , l0] = hsl(c);
  const [h, s, l] = hsl(mix(c, '#ffb84d', 0.05 * k * ramp(0.25, 0.6, l0)));
  const has = ramp(0.05, 0.22, s);
  let h2 = h;
  if (h > 62 && h < 170) h2 = h - 7 * k * ramp(62, 90, h) * ramp(170, 130, h);       // greens lean to the sun
  const s2 = s + (1 - s) * (0.1 + 0.26 * has) * k * ramp(0.02, 0.1, s);
  const mid = 1 - Math.abs(l - 0.55) / 0.45;
  return hex(h2, s2, l + 0.015 * k * clamp(mid));
});

// The sky keeps the mood its scene gave it (a grey morning stays grey) and is only made
// cleaner: a breath more colour, and warmth where it meets the land. `amount` (the ctx
// option `cheer`, 0..1) pushes it on toward a clear blue for a page that wants one.
const clearSky = memo((c) => {
  const [h, s, l] = hsl(c);
  const cool = s < 0.1 || (h > 150 && h < 290);
  if (cool) return hex(s < 0.1 ? 204 : h + (206 - h) * 0.55, clamp(0.36 + s * 1.5, 0, 0.82) * ramp(1.02, 0.8, l) ** 0.6, l + 0.01);
  return hex(h, s + (1 - s) * 0.45, l + 0.01);
});
const cleanSky = memo((c) => {
  const [h, s, l] = hsl(c);
  const cool = s < 0.1 || (h > 150 && h < 290);
  return cool ? hex(s < 0.06 ? 208 : h + (208 - h) * 0.2, s * 1.2 + 0.035, l + 0.012) : hex(h, s + (1 - s) * 0.22, l + 0.01);
});
export const cheer = memo((c, amount) => (isHex(c) ? mix(cleanSky(c), clearSky(c), clamp(amount === '' ? 0 : +amount)) : c));

// Cloud tones: white stays white, the underside keeps its grey with a little periwinkle.
export const cloudy = memo((c, amount) => {
  if (!isHex(c)) return c;
  const k = clamp(amount === '' ? 0 : +amount);
  const [h, s, l] = hsl(c);
  if (l > 0.93) return mix(c, '#ffffff', 0.5);
  const cool = s < 0.1 || (h > 150 && h < 290);
  return cool ? hex(s < 0.06 ? 214 : h + (216 - h) * 0.4, clamp(s * 1.2 + 0.04 + 0.2 * k, 0, 0.7), l + 0.015) : hex(h, s + (1 - s) * 0.3, l);
});

// The flat shadow tone of a fill: deeper and redder, never grey.
export const shadeOf = memo((c) => {
  if (!isHex(c)) return c;
  const m = mix(c, '#8a2f5e', 0.2);
  const [h, s, l] = hsl(m);
  return hex(h, s + (1 - s) * 0.12, l - 0.035);
});

// The flat highlight tone of a fill.
export const shineOf = memo((c) => (isHex(c) ? mix(shift(c, 0, 0.05, 0), '#fffbe6', 0.52) : c));

// A fill seen in water. A scene lays the water's own sheen over what it mirrors, which
// washes a colour out; so the mirrored colour starts a step further from the water's
// grey-blue than the real one, and comes out clear.
export const watery = memo((c) => {
  if (!isHex(c)) return c;
  const k = 0.28, w = hexToRgb('#aec4d6');
  return rgbToHex(hexToRgb(c).map((v, i) => clamp((v - k * w[i]) / (1 - k))));
});

// The ink for a piece of scenery: the fill's own dark, pulled toward the pen's ink the
// nearer the thing stands. `near` 0 far ... 1 close.
export const sceneInk = (fill, ink, near) => (isHex(fill) ? mix(mix(shift(fill, 0, 0.08, 0), ink, 0.66), ink, 0.25 + 0.6 * clamp(near)) : ink);

export { mix, isHex };
