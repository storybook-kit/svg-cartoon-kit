// Shared by painter B's pages (03 to 06): the story's middle, where the best puddle dries.
//
// Three things move from page to page and must read in a row:
//   the water   PUDDLE_STAGES bertram, pair, juniper, damp. The bed is a hollow with its deepest
//               point toward the left (SINK), so the water keeps to the left bank and draws back
//               from the right: every stage stays right of the fold, the last pool lies near it
//   the sky     firstBlue (soft cloud over the left page, a silver-edged cloud hiding the sun),
//               nearlyMidday (a glow behind one thin cloud), midday (the sun out), all at SUN
//   Clementine  barn end, swing, trough, then a few snail-lengths behind Bertram
import { figure, place, partBox } from '../../src/figure.mjs';
import { cloud, puddle, cobbles, grassTuft, PUDDLE_STAGES, YARD_PLAN } from '../../src/scenery/index.mjs';
import { clementine } from '../../cast/puddle/clementine.mjs';

// Where the sun stands on these pages: far right, under the words band.
export const SUN = { x: 2800, y: 616 };
// The bed's deepest point, as fractions of its radii from its centre.
export const SINK = [-0.806, 0.22];
// How rain-soaked the yard still is.
export const WET = { 3: 0.72, 4: 0.46, 5: 0.22, 6: 0.08 };

// The best puddle at a stage of the book, placed on the stage's bed.
export function bestPuddle(stage, name, opts = {}) {
  const P = stage.puddle;
  return place(puddle({ rx: P.rx, ry: P.ry, seed: 17, wobble: 0.022, sink: [SINK[0] * P.rx, SINK[1] * P.ry], ...PUDDLE_STAGES[name], ...opts }), { x: P.cx, y: P.cy });
}

// The page box of one named part of a placed figure (the puddle's 'water' or 'damp').
export function boxOf(fig, name) {
  const { x0, y0, x1, y1 } = partBox(fig.parts.find((p) => p.name === name));
  return [x0, y0, x1, y1];
}

// The page ellipse of the puddle's water (or damp patch): { cx, cy, rx, ry }.
export function poolOf(fig, name = 'water') {
  const [x0, y0, x1, y1] = boxOf(fig, name);
  return { cx: (x0 + x1) / 2, cy: (y0 + y1) / 2, rx: (x1 - x0) / 2, ry: (y1 - y0) / 2 };
}

// Clouds for the words band: broad, pale, edgeless, calm enough to letter on.
// spots: [[x, y, w, h, seed], ...]
export function bandClouds({ draw, mood, opacity = 0.3, spots, fill = null }) {
  return spots.map(([x, y, w, h, seed]) => draw(place(cloud({ w, h, seed, soft: true, flat: true, opacity, mood, fill }), { x, y })));
}

// Clementine in the middle distance, at a point of the yard plan. The book's rule, so her daisy
// and eye-stalks still read: she is drawn 1.5 times the camera's scale where she is far off and
// alone (FAR: by the bales, under the swing), 1.3 times where she shares the space with the
// others (NEAR: by the trough, behind Bertram).
export const FAR = 1.5, NEAR = 1.3;
export function farClementine(spot, X, Z, k = FAR, opts = {}) {
  const p = spot(X, Z);
  return place(clementine({ pose: 'glide', expr: 'calm', facing: 'right', ...opts }), { x: p.x, y: p.y, s: p.s * k });
}
export const ROUTE = YARD_PLAN.route;

// Near things, darker, to frame the foot of the page. tufts: [[x, y, h, seed], ...]
export function foreground(cam, { tufts = [], stones = null } = {}) {
  const out = tufts.map(([x, y, hh, sd]) => ({ y: 1502, fig: place(grassTuft({ h: hh, blades: 7, seed: sd, tone: -1 }), { x, y }) }));
  if (stones) out.push({ y: 1330, fig: place(cobbles({ count: stones.count ?? 5, spread: 140, squash: cam.squash(1345), seed: stones.seed ?? 24, size: [22, 40] }), { x: stones.x, y: stones.y, s: cam.scale(stones.y) * 0.8 }) });
  return out;
}

// A soft flat shadow on the ground under someone in the air.
export function airShadow({ x, y, rx, ry, opacity = 0.2 }) {
  const pts = Array.from({ length: 14 }, (_, i) => { const a = (i / 14) * Math.PI * 2; return [x + Math.cos(a) * rx, y + Math.sin(a) * ry]; });
  return figure('airShadow', [{ name: 'shadow', kind: 'mark', pts, fill: '#3a2518', opacity, material: 'ground' }]);
}

// The part of a placed figure from one named part on (Bertram from 'earFar': his head alone), as
// its own silhouette: the water can then hold a face clearly and the rest of him only faintly.
export function partsFrom(fig, name, group = 'body') {
  const i = fig.parts.findIndex((p) => p.name === name);
  return { ...fig, name: fig.name + ':' + name, contact: null, parts: fig.parts.slice(i).map((p) => (p.group === group ? { ...p, group: group + ':' + name } : p)) };
}
