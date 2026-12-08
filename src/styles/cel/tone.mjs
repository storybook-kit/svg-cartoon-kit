// Tones for the cel style, picked in OKLCH so that every colour keeps its
// character when it turns into its shadow, its line or its highlight.
//
//   shadeOf(c)  the one shadow tone of a colour: darker, turned toward violet-blue, never grey
//   inkOf(c)    the outline of a colour: much darker, turned further the same way
//   glossOf(c)  the hard highlight on a wet or glossy form
import { hexToRgb, rgbToHex } from '../../core/color.mjs';

const toLin = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const toSrgb = (c) => (c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055);

export function toLch(hex) {
  const [r, g, b] = hexToRgb(hex).map(toLin);
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  const L = 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s;
  const A = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s;
  const B = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
  return [L, Math.hypot(A, B), ((Math.atan2(B, A) * 180) / Math.PI + 360) % 360];
}

const rgbOf = (L, C, h) => {
  const A = C * Math.cos((h * Math.PI) / 180), B = C * Math.sin((h * Math.PI) / 180);
  const l = (L + 0.3963377774 * A + 0.2158037573 * B) ** 3;
  const m = (L - 0.1055613458 * A - 0.0638541728 * B) ** 3;
  const s = (L - 0.0894841775 * A - 1.291485548 * B) ** 3;
  return [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s];
};
const inGamut = (rgb) => rgb.every((v) => v >= -0.0005 && v <= 1.0005);

// The most chroma sRGB can show at a lightness and hue.
function maxChroma(L, h) {
  let lo = 0, hi = 0.4;
  for (let i = 0; i < 18; i++) { const mid = (lo + hi) / 2; if (inGamut(rgbOf(L, mid, h))) lo = mid; else hi = mid; }
  return lo;
}

// Back to #rrggbb. A colour outside sRGB loses chroma, not hue or lightness; `sat`
// keeps it that share of the way from grey to the most vivid colour sRGB has there.
export function fromLch([L, C, h], sat = 1) {
  L = Math.min(1, Math.max(0, L));
  const rgb = rgbOf(L, Math.min(C, sat * maxChroma(L, h)), h);
  return rgbToHex(rgb.map((v) => toSrgb(Math.min(1, Math.max(0, v)))));
}

// Turn a hue toward `target` along the shorter way round, by `frac` of the way, at most `cap` degrees.
function turn(h, target, frac, cap) {
  const d = ((target - h + 540) % 360) - 180;
  const step = Math.sign(d) * Math.min(Math.abs(d) * frac, cap);
  return (h + step + 360) % 360;
}

const COOL = 286;   // the violet-blue every shadow leans toward

function tone(c, { drop, floor, frac, cap, chroma, tint, lift = 0, sat = 1 }) {
  const [L, C, h] = toLch(c);
  const L2 = Math.max(floor, L - drop(L));
  // a colour with little chroma has no hue to turn: it takes the cool tint itself
  const grey = Math.max(0, 1 - C / 0.07);
  const h2 = turn(h, COOL, frac, cap);
  // pale colours gain a little chroma in shadow, or they go chalky
  const C2 = C * chroma + lift * (1 - grey) * Math.max(0, L - 0.6);
  const a = C2 * Math.cos((h2 * Math.PI) / 180) * (1 - grey * 0.6) + tint * grey * Math.cos((COOL * Math.PI) / 180);
  const b = C2 * Math.sin((h2 * Math.PI) / 180) * (1 - grey * 0.6) + tint * grey * Math.sin((COOL * Math.PI) / 180);
  return fromLch([L2, Math.hypot(a, b), ((Math.atan2(b, a) * 180) / Math.PI + 360) % 360], sat);
}

const memo = (fn) => { const m = new Map(); return (c, k = 1) => { const key = c + '|' + k; if (!m.has(key)) m.set(key, fn(c, k)); return m.get(key); }; };

export const shadeOf = memo((c, depth = 1) => tone(c, { drop: (L) => depth * (0.03 + 0.115 * L), floor: 0.14, frac: 0.13, cap: 17, chroma: 0.98, tint: 0.032, lift: 0.07, sat: 0.9 }));
export const inkOf = memo((c, depth = 1) => tone(c, { drop: (L) => depth * (0.07 + 0.36 * L), floor: 0.22, frac: 0.2, cap: 20, chroma: 0.85, tint: 0.04, sat: 0.82 }));
export const glossOf = memo((c, amount = 1) => { const [L, C, h] = toLch(c); return fromLch([L + (1 - L) * 0.62 * amount, C * (1 - 0.55 * amount), turn(h, 95, 0.15, 14)]); });
