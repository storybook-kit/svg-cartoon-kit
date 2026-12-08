// Colour helpers on #rrggbb strings. Mixing happens in linear light so that
// shadows and tints stay clean instead of going muddy.

const clamp01 = (v) => Math.min(1, Math.max(0, v));
const toLin = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const toSrgb = (c) => (c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055);

export function hexToRgb(hex) {
  const h = hex.replace('#', '');
  const v = h.length === 3 ? h.split('').map((x) => x + x).join('') : h;
  return [0, 2, 4].map((i) => parseInt(v.slice(i, i + 2), 16) / 255);
}

export function rgbToHex([r, g, b]) {
  return '#' + [r, g, b].map((v) => Math.round(clamp01(v) * 255).toString(16).padStart(2, '0')).join('');
}

export function mix(a, b, t) {
  const A = hexToRgb(a).map(toLin);
  const B = hexToRgb(b).map(toLin);
  return rgbToHex(A.map((v, i) => toSrgb(v + (B[i] - v) * t)));
}

export const lighten = (c, t) => mix(c, '#ffffff', t);
export const darken = (c, t) => mix(c, '#000000', t);

export function rgbToHsl([r, g, b]) {
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b);
  const l = (mx + mn) / 2;
  if (mx === mn) return [0, 0, l];
  const d = mx - mn;
  const s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn);
  let h;
  if (mx === r) h = (g - b) / d + (g < b ? 6 : 0);
  else if (mx === g) h = (b - r) / d + 2;
  else h = (r - g) / d + 4;
  return [h * 60, s, l];
}

export function hslToRgb([h, s, l]) {
  const k = (n) => (n + h / 30) % 12;
  const a = s * Math.min(l, 1 - l);
  const f = (n) => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
  return [f(0), f(8), f(4)];
}

// Shift hue (degrees), saturation and lightness (additive, -1..1).
export function shift(c, dh = 0, ds = 0, dl = 0) {
  const [h, s, l] = rgbToHsl(hexToRgb(c));
  return rgbToHex(hslToRgb([(h + dh + 360) % 360, clamp01(s + ds), clamp01(l + dl)]));
}

// A shadow tone the way painters pick one: darker, a little cooler, a little
// more saturated, never plain black.
export function shadowOf(c, amount = 0.28, cool = '#3b3a6b') {
  return shift(mix(c, cool, amount), 0, 0.05, -0.02);
}

// A light tone: lighter and a little warmer.
export function lightOf(c, amount = 0.3, warm = '#fff6d8') {
  return mix(c, warm, amount);
}

// Outline colour derived from the fill (coloured line), for styles that avoid black ink.
export function lineOf(c, amount = 0.62, ink = '#2a1c22') {
  return mix(c, ink, amount);
}
