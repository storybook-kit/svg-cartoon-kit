// Colour decisions of the flat style: the one secondary tone, the highlight tone,
// the coloured line of the scenery and the flat steps a gradient is cut into.
import { hexToRgb, rgbToHex, rgbToHsl, hslToRgb, mix } from '../../core/color.mjs';

const clamp01 = (v) => Math.min(1, Math.max(0, v));
const hsl = (c) => rgbToHsl(hexToRgb(c));
const hex = (h, s, l) => rgbToHex(hslToRgb([((h % 360) + 360) % 360, clamp01(s), clamp01(l)]));
const warm = (h) => h < 75 || h > 290;

// The flat secondary tone of a colour, for planes that face away from the light:
// a clear step down in value, a little richer, warm colours sliding toward red and
// cool ones toward blue, so a shadow never goes grey. k scales the step.
export function tone(c, k = 1) {
  const [h, s, l] = hsl(c);
  const grey = s < 0.12;
  if (grey) return mix(hex(h, s, l - (0.05 + 0.06 * l) * k), '#7f86a6', 0.16 * k);
  // mixed in linear light with a deep colour of nearly the same hue: the step stays soft
  // on pale colours and never turns hotter than the colour it shades
  const yellow = h > 38 && h < 75;
  const deep = hex(h + (yellow ? -16 : warm(h) ? -9 : 9), Math.min(Math.max(s, 0.35), yellow ? 0.85 : 0.6), l * 0.5);
  return mix(c, deep, 0.3 * k);
}

// The flat highlight tone: lighter and a little warmer.
export function shine(c, k = 1) {
  const [h, s, l] = hsl(c);
  return hex(h + (warm(h) ? 4 : -4) * k, s, l + (1 - l) * 0.5 * k);
}

// A line colour taken from the fill it bounds: the same hue, deep and a little muted.
export function lineFrom(c, ink, depth = 0.5) {
  const [h, s, l] = hsl(c);
  const deep = hex(h + (warm(h) ? -8 : 8), Math.min(s * 0.75 + 0.05, 0.55), l * (1 - 0.55 * depth) - 0.04);
  return mix(deep, ink, 0.25 * depth);
}

// Relative luminance, 0..1.
export function luma(c) {
  const [r, g, b] = hexToRgb(c);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

// The colour of a gradient fill at t in 0..1 (stops: [[t, colour], ...]).
export function gradientAt(stops, t) {
  if (t <= stops[0][0]) return stops[0][1];
  for (let i = 1; i < stops.length; i++) {
    const [t1, c1] = stops[i], [t0, c0] = stops[i - 1];
    if (t <= t1) return t1 === t0 ? c1 : mix(c0, c1, (t - t0) / (t1 - t0));
  }
  return stops[stops.length - 1][1];
}
