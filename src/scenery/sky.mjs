// Sky, sun, clouds and rain.
//
//   sky({ w, h, horizon, mood })       the sky of a page, in page coordinates
//   sun({ r, rays })                   a sun disc with soft rings, local units, centre at 0,0
//   glow({ r })                        the white glow over a hidden sun
//   cloud({ w, h, seed })              one cloud, local units, base centre at 0,0
//   cloudBank({ w, y0, y1, count })    several placed clouds across a band of sky
//   rain({ w, h, seed })               fine streaks over the page, lighter in the top band
//
// A mood names an entry of palette.sky (see src/scenery/palette.mjs): 'greyMorning',
// 'whiteGlow', 'firstBlue', 'nearlyMidday', 'midday', 'gathering', 'eveningRain',
// 'sunset', 'silverRain'. Pass a mood object instead of a name for any other sky.
import { ellipsePts, rad } from '../core/geom.mjs';
import { mix } from '../core/color.mjs';
import { figure, place } from '../figure.mjs';
import { PAL, stream, puffs, lens, blob, mixn } from './shapes.mjs';

export const moodOf = (mood, pal = PAL) => (typeof mood === 'string' ? pal.sky[mood] : mood) || pal.sky.greyMorning;

const gradient = (stops) => ({ stops: stops.map((c, i) => [i / (stops.length - 1), c]), from: [0.5, 0], to: [0.5, 1] });

// The sky down to `horizon` (page y). `band` adds a low bright band of the horizon colour
// (the golden glow under evening clouds): { height, color, opacity }.
export function sky({ w = 3000, h = 1500, horizon = h, mood = 'greyMorning', band = null, pal = PAL } = {}) {
  const m = moodOf(mood, pal);
  const parts = [
    { name: 'sky', pts: [[0, 0], [w, 0], [w, horizon], [0, horizon]], smooth: 0, fill: gradient(m.stops), width: 0, shade: 0, material: 'sky' },
  ];
  if (band) {
    const bh = band.height || horizon * 0.16;
    const c = band.color || m.glow || m.stops[m.stops.length - 1];
    parts.push({ name: 'band', kind: 'mark', pts: lens(-w * 0.1, horizon, w * 1.1, horizon, bh, bh), fill: c, opacity: band.opacity ?? 0.5, material: 'sky' });
    parts.push({ name: 'band2', kind: 'mark', pts: lens(w * 0.05, horizon, w * 0.95, horizon, bh * 0.5, bh * 0.5), fill: mix(c, '#ffffff', 0.4), opacity: band.opacity ?? 0.5, material: 'sky' });
  }
  return figure('sky', parts, { mood: m });
}

// Soft rings of light: flat discs, each a little more see-through than the last.
function rings(name, r, color, n, spread, opacity) {
  const out = [];
  for (let i = n; i >= 1; i--) {
    const k = 1 + (spread - 1) * (i / n);
    out.push({ name: `${name}${i}`, kind: 'mark', pts: ellipsePts(0, 0, r * k, r * k, 16), fill: color, opacity: opacity * (1 - (i - 1) / (n + 0.6)) * 0.6, material: 'sky' });
  }
  return out;
}

// The sun. rays: number of soft wedge rays (0 for a plain disc with rings).
export function sun({ r = 90, rays = 0, mood = 'midday', color = null, glowColor = null, halo = 2.4, seed = 1, pal = PAL } = {}) {
  const m = moodOf(mood, pal);
  const c = color || m.sun || '#ffd84a';
  const gc = glowColor || m.glow || '#ffe98a';
  const rnd = stream(seed, 'sun');
  const parts = rings('halo', r, gc, 3, halo, 0.5);
  for (let i = 0; i < rays; i++) {
    const a = rad((360 * i) / rays + rnd.jitter(0, 4));
    const r0 = r * 1.22, r1 = r * (i % 2 ? 1.62 : 1.95) * rnd.range(0.94, 1.06);
    parts.push({ name: `ray${i}`, kind: 'mark', pts: lens(Math.cos(a) * r0, Math.sin(a) * r0, Math.cos(a) * r1, Math.sin(a) * r1, r * 0.09, r * 0.09, { fat: 0.35 }), fill: c, opacity: 0.9, material: 'sky' });
  }
  parts.push({ name: 'disc', pts: ellipsePts(0, 0, r, r, 16), fill: c, width: 0, shade: 0, light: 0.5, material: 'sky' });
  parts.push({ name: 'core', kind: 'mark', pts: ellipsePts(-r * 0.12, -r * 0.12, r * 0.72, r * 0.72, 14), fill: mix(c, '#ffffff', 0.35), opacity: 0.7, material: 'sky' });
  return figure('sun', parts, { anchors: { centre: [0, 0] } });
}

// The glow over a hidden sun: rings of light and no disc. Draw it behind the clouds.
export function glow({ r = 220, mood = 'whiteGlow', color = null, n = 4, spread = 2.2, opacity = 0.55, pal = PAL } = {}) {
  const m = moodOf(mood, pal);
  return figure('glow', rings('glow', r / spread, color || m.glow || '#ffffff', n, spread, opacity));
}

// One cloud: a row of puffs on a flat base. Local units; the middle of the base is 0,0
// and the cloud rises to about -h.
//   puffCount   number of puffs
//   under       0..1 how much of the height the underside tone takes (0 for none)
//   edge        px of bright rim behind the body, toward `edgeSide` (-1 left, 1 right, 0 all round):
//               the silver edge of a cloud with the sun behind it
//   soft        true for a pale, low-contrast cloud (one tone, see-through, no flat base)
//   flat        false for a cloud that is round underneath too
export function cloud({ w = 600, h = 170, seed = 1, puffCount = 0, under = 0.34, edge = 0, edgeSide = 0, soft = false, flat = !soft, mood = 'greyMorning', fill = null, underFill = null, edgeFill = null, opacity = 1, pal = PAL } = {}) {
  const m = moodOf(mood, pal);
  const rnd = stream(seed, 'cloud');
  const n = puffCount || Math.max(3, Math.round(w / h / 0.75) + rnd.int(-1, 0));
  const circles = [];
  let x = 0;
  for (let i = 0; i < n; i++) {
    const t = n === 1 ? 0.5 : i / (n - 1);
    const bell = 0.5 + 0.5 * Math.sin(Math.PI * mixn(0.1, 0.9, t)) ** 1.3;
    const r = bell * rnd.range(0.82, 1.12);
    // each puff overlaps the last by a good third, so the silhouette never breaks
    if (i > 0) x += (circles[i - 1][2] + r) * rnd.range(0.52, 0.66);
    circles.push([x, -r * rnd.range(0.5, 0.78), r]);
  }
  // one puff a head taller than its neighbours gives the silhouette a clear top
  const peak = rnd.int(Math.floor(n * 0.3), Math.max(Math.floor(n * 0.3), Math.ceil(n * 0.62) - 1));
  circles[peak][2] *= 1.18; circles[peak][1] = -circles[peak][2] * 0.86;
  // fit to the asked width and height, the middle of the base at 0,0
  const x0 = Math.min(...circles.map(([cx, , r]) => cx - r)), x1 = Math.max(...circles.map(([cx, , r]) => cx + r));
  const top = Math.min(...circles.map(([, cy, r]) => cy - r));
  const kx = w / (x1 - x0), ky = h / -top;
  const k = Math.min(kx, ky * 1.25);
  const cs = circles.map(([cx, cy, r]) => [(cx - (x0 + x1) / 2) * kx, cy * k * (ky / k) ** 0.5, r * k]);
  const body = puffs(cs, { base: flat ? 0 : Infinity });
  const parts = [];
  if (edge > 0) {
    const grown = puffs(cs.map(([x, y, r]) => [x + edgeSide * edge * 0.7, y - edge * 0.6, r + edge * (edgeSide ? 0.45 : 1)]), { base: edge * 0.3 });
    parts.push({ name: 'edge', pts: grown, smooth: 0, fill: edgeFill || m.cloud.edge, width: 0, shade: 0, material: 'cloud', light: 1 });
  }
  parts.push({ name: 'body', pts: body, smooth: 0, fill: fill || m.cloud.fill, width: 0, shade: 0.4, material: 'cloud', opacity: soft ? 0.5 * opacity : opacity });
  if (under > 0 && !soft) {
    const drop = h * (1 - under);
    const low = puffs(cs.map(([x, y, r], i) => [x + (i % 2 ? 1 : -1) * r * 0.1, y + drop, r * 1.04]), { base: h });
    parts.push({ name: 'under', pts: low, smooth: 0, fill: mix(underFill || m.cloud.under, fill || m.cloud.fill, 0.15), clip: 'body', width: 0, shade: 0, material: 'cloud', opacity });
  }
  return figure('cloud', parts, { anchors: { top: [cs[peak][0], -h] } });
}

// Clouds across a band of sky, already placed. `keep` lists x-ranges [[x0, x1], ...] to
// leave empty. Sizes shrink toward the horizon (y1) for depth.
export function cloudBank({ w = 3000, y0 = 420, y1 = 700, count = 6, seed = 1, size = [380, 760], keep = [], mood = 'greyMorning', pal = PAL, ...cloudOpts } = {}) {
  const rnd = stream(seed, 'cloudBank');
  const out = [];
  for (let i = 0; i < count; i++) {
    const r = rnd.fork('c' + i);
    const t = (i + r.range(0.15, 0.85)) / count;
    const x = t * w;
    if (keep.some(([a, b]) => x > a && x < b)) continue;
    const d = r.next();
    const y = mixn(y0, y1, d);
    const cw = mixn(size[1], size[0], d) * r.range(0.85, 1.15);
    out.push(place(cloud({ w: cw, h: cw * r.range(0.22, 0.3), seed: seed * 131 + i, mood, pal, ...cloudOpts }), { x, y }));
  }
  return out.sort((a, b) => b.ground[1] - a.ground[1]);
}

// Rain: fine slanting streaks. `lightAbove` is the page y above which the streaks are
// fewer and fainter (the band where the words go).
export function rain({ w = 3000, h = 1500, seed = 1, count = 150, angle = 12, len = [50, 120], width = 2.5, color = null, opacity = 0.55, lightAbove = 0, mood = 'eveningRain', pal = PAL } = {}) {
  const m = moodOf(mood, pal);
  const c = color || m.rain || '#f4f6f8';
  const rnd = stream(seed, 'rain');
  const parts = [];
  const sx = Math.sin(rad(angle)), sy = Math.cos(rad(angle));
  // a jittered grid, so the streaks never bunch into rows
  const cols = Math.ceil(Math.sqrt(count * (w / h))), rows = Math.ceil(count / cols);
  for (let i = 0; i < cols * rows; i++) {
    const cx = (i % cols + rnd.range(0.05, 0.95)) * (w / cols), cy = (Math.floor(i / cols) + rnd.range(0.05, 0.95)) * (h / rows);
    const l = rnd.range(len[0], len[1]);
    const top = cy < lightAbove;
    const keepIt = rnd.chance(top ? 0.45 : 0.9);
    const o = opacity * rnd.range(0.55, 1) * (top ? 0.45 : 1);
    if (!keepIt) continue;
    parts.push({ name: `r${i}`, kind: 'line', pts: [[cx, cy], [cx - sx * l, cy + sy * l]], color: c, width: width * rnd.range(0.7, 1.2) * (top ? 0.8 : 1), taper: [0.9, 0.2], opacity: o, material: 'wet' });
  }
  return figure('rain', parts);
}

// A few last drops: teardrops scattered thinly.
export function drops({ w = 3000, h = 1500, seed = 1, count = 14, size = 9, color = '#f4f6f8', opacity = 0.8, keep = [] } = {}) {
  const rnd = stream(seed, 'drops');
  const parts = [];
  for (let i = 0; i < count; i++) {
    const x = rnd.range(0.03, 0.97) * w, y = rnd.range(0.05, 0.95) * h, s = size * rnd.range(0.7, 1.2);
    if (keep.some(([x0, y0, x1, y1]) => x > x0 && x < x1 && y > y0 && y < y1)) continue;
    parts.push({ name: `d${i}`, kind: 'mark', pts: teardrop(x, y, s), fill: color, opacity, material: 'wet' });
  }
  return figure('drops', parts);
}

// A falling drop: round below, a point above.
export function teardrop(x, y, s) {
  return [[x, y - s * 1.7], [x + s * 0.45, y - s * 0.5], [x + s * 0.62, y + s * 0.15], [x, y + s * 0.75], [x - s * 0.62, y + s * 0.15], [x - s * 0.45, y - s * 0.5]];
}

export { blob };
