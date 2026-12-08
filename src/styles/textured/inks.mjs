// Inks: the colours of a part's plates.
import { hexToRgb, rgbToHex, rgbToHsl, hslToRgb, mix } from '../../core/color.mjs';

const clamp = (v, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));

export const lum = (hex) => { const [r, g, b] = hexToRgb(hex); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
export const grey = (v) => rgbToHex([v, v, v]);

// The printed colour of a figure's colour. The cast's colours are kept as they are.
export const tone = (c) => c;

// The shadow tone of a colour, as a printer picks a second ink: darker, richer, and turned
// toward violet by the shorter way round (yellow goes to orange, green to blue-green, pink
// to rose), never toward grey.
export function shadeOf(c, k = 1) {
  let [h, s, l] = rgbToHsl(hexToRgb(c));
  if (s < 0.1) { h = 248; s = s + 0.1 * k * clamp(l * 1.4); } else {
    const d = ((268 - h + 540) % 360) - 180;
    h = (h + Math.sign(d) * Math.min(Math.abs(d), 12) * k + 360) % 360;
    // a pastel's shadow is dustier, a mid colour's a little richer
    s = clamp(s + (l > 0.72 ? -0.1 : 0.04) * k);
  }
  l = clamp(l - (0.06 + 0.11 * l) * k);
  return rgbToHex(hslToRgb([h, s, l]));
}

// The ink that, multiplied over `base`, gives `target` when it covers `cover` of the area.
export function inkOf(base, target, cover = 1) {
  const b = hexToRgb(base), t = hexToRgb(target);
  return rgbToHex(b.map((v, i) => clamp(1 - (1 - (v > 0.004 ? t[i] / v : 1)) / cover)));
}

// Nothing prints in true black: the darkest marks (pupils, closed eyes) are a dark aubergine ink.
export const darkInk = (c) => (lum(c) < 0.03 ? mix(c, '#33243a', 0.5) : c);

// A line's colour: the figure's own, leaned a little toward the page's dark ink so that it
// carries a face without an outline round it.
export function inkLine(c, ink = '#3a2a33') {
  return lum(c) < 0.03 ? darkInk(c) : mix(c, ink, 0.22);
}

// The colour to print under grain of `ink` covering `cover` of the area, so that the two
// together average to `target`.
export function under(target, ink, cover) {
  const t = hexToRgb(target), n = hexToRgb(ink);
  return rgbToHex(t.map((v, i) => clamp(v / (1 - cover * (1 - n[i])))));
}
