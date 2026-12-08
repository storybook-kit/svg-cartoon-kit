// The reedy edge of the pond.
//
//   reed({ h, bend, head })          one clump of reeds, its foot at 0,0
//   pondEdge({ width, height })      the pond filling one bottom corner of the page, with reeds
//   pondStrip({ width, squash })     the pond seen across the yard: a flat stretch of water behind its reeds
import { mix } from '../core/color.mjs';
import { ellipsePts } from '../core/geom.mjs';
import { figure, place, combine } from '../figure.mjs';
import { PAL, stream, blade, blob, lens, mixn } from './shapes.mjs';

// A clump of reeds. Local units, the foot at 0,0.
//   blades   number of leaves           bend   -1..1 the whole clump bends left or right
//                                              (a breeze, or a frog's song)
//   head     true for a brown bulrush head on a stalk
//   tone     -1 dark (in front) ... 1 light (behind)
// anchors.tip is the top of the tallest blade (or the head).
export function reed({ h = 300, blades = 4, bend = 0, head = false, tone = 0, seed = 1, pal = PAL } = {}) {
  const c = pal.reed;
  const rnd = stream(seed, 'reed');
  const greens = tone > 0.4 ? [c.light, mix(c.light, c.mid, 0.5)] : tone < -0.4 ? [c.dark, mix(c.dark, c.mid, 0.4)] : [c.mid, c.dark, c.light];
  const parts = [];
  let tip = [0, -h];
  for (let i = 0; i < blades; i++) {
    const t = blades === 1 ? 0.5 : i / (blades - 1);
    const a = (t - 0.5) * 2;
    const len = h * (1 - 0.3 * Math.abs(a)) * rnd.range(0.78, 1.02);
    const spread = a * 0.2 + rnd.jitter(0, 0.05);
    const tx = (spread + bend * 0.55) * len, ty = -len * Math.sqrt(Math.max(0.2, 1 - (spread + bend * 0.55) ** 2));
    const bx = a * h * 0.03;
    parts.push({ name: `blade${i}`, pts: blade(bx, 0, tx, ty, { width: h * rnd.range(0.045, 0.062), bend: -(a * 0.22 + bend * 0.5) + rnd.jitter(0, 0.06), belly: 0.25, n: 7, base: 0.75 }), fill: greens[i % greens.length], width: 0.6, shade: 0.4, material: 'leaf' });
    if (Math.abs(a) < 0.35 && ty < tip[1] + 1) tip = [tx, ty];
  }
  if (head) {
    const len = h * 1.04;
    const lean = bend * 0.5 + rnd.jitter(0, 0.04);
    const top = [lean * len, -len * Math.sqrt(1 - lean * lean)];
    const mid = [lean * len * 0.35, -len * 0.55];
    parts.push({ name: 'stalk', kind: 'line', pts: [[0, 0], mid, top], color: mix(c.mid, c.dark, 0.5), width: Math.max(2.5, h * 0.016), taper: [0, 0.3], material: 'leaf' });
    // the head sits along the top of the stalk
    const dx = top[0] - mid[0], dy = top[1] - mid[1], l = Math.hypot(dx, dy), ux = dx / l, uy = dy / l;
    const hl = h * 0.19, hw = h * 0.034;
    const p0 = [top[0] - ux * hl * 1.25, top[1] - uy * hl * 1.25], p1 = [top[0] - ux * hl * 0.25, top[1] - uy * hl * 0.25];
    const cap = (p, s) => [[p[0] - uy * hw * s, p[1] + ux * hw * s], [p[0] + uy * hw * s, p[1] - ux * hw * s]];
    const [a0, b0] = cap(p0, 1), [a1, b1] = cap(p1, 1);
    const q = (p, k) => [p[0] + ux * hw * k, p[1] + uy * hw * k];
    parts.push({ name: 'head', pts: [q(p0, -0.9), a0, [(a0[0] + a1[0]) / 2, (a0[1] + a1[1]) / 2], a1, q(p1, 0.9), b1, [(b0[0] + b1[0]) / 2, (b0[1] + b1[1]) / 2], b0], fill: c.head, width: 0.7, shade: 0.7, light: 0.2, material: 'fluff',
      shadow: [a1, q(p1, 1.2), b1, b0, q(p0, -1.2), [(p0[0] + p1[0]) / 2 + uy * hw * 0.1, (p0[1] + p1[1]) / 2 - ux * hw * 0.1]] });
    parts.push({ name: 'headlight', kind: 'mark', pts: lens(p0[0] - uy * hw * 0.45, p0[1] + ux * hw * 0.45, p1[0] - uy * hw * 0.45, p1[1] + ux * hw * 0.45, hw * 0.22), fill: c.headLight, clip: 'head', opacity: 0.8, material: 'fluff' });
    tip = top;
  }
  return figure('reed', parts, { anchors: { tip, foot: [0, 0] } });
}

// The pond in a bottom corner of the page, its bank curving from the bottom edge up to
// the side edge, reeds standing along it. Local units with the page corner at 0,0: the
// pond fills x from -width to 0 and y from -height to 0 (the bottom-right corner; place
// it with flip: true for the bottom-left).
//   reeds   number of clumps      heads   how many carry a bulrush head
//   pads    lily pads on the water
//   bend    -1..1 bends every reed (pass a wave to make them sway: a song's ripples)
//   reedHeight   [min, max]
// anchors: water (a point on the open water), bank (the middle of the bank), hide
// (among the reeds, where a frog peeps out).
export function pondEdge({ width = 700, height = 420, reeds = 11, heads = 4, pads = 3, bend = 0, reedHeight = [200, 380], seed = 1, pal = PAL } = {}) {
  const wc = pal.water, mud = pal.mud;
  const rnd = stream(seed, 'pond');
  const W = width, Ht = height * 0.5;
  // the bank: a quarter of a flattened ring round the corner
  const bankPt = (t, k = 1) => { const a = Math.PI * (1 - t * 0.5); return [Math.cos(a) * W * k * (1 + 0.05 * Math.sin(t * 9)), -Math.sin(a) * Ht * k * (1 + 0.04 * Math.cos(t * 7))]; };
  const curve = (k, n = 9) => { const o = []; for (let i = 0; i <= n; i++) o.push(bankPt(i / n, k)); return o; };
  const close = (pts) => [[-W * 1.2, 60], ...pts, [60, -Ht * 1.2], [80, 80]];
  const parts = [
    { name: 'bank', pts: close(curve(1.09)), smooth: 0.8, fill: mud.wet, width: 0, shade: 0, opacity: 0.8, material: 'ground' },
    { name: 'rim', pts: close(curve(1.03)), smooth: 0.8, fill: mud.dark, width: 0, shade: 0, material: 'ground' },
    { name: 'water', pts: close(curve(1)), smooth: 0.8, fill: { stops: [[0, mix(wc.pond, '#ffffff', 0.35)], [0.5, wc.pond], [1, wc.pondDeep]], from: [0.3, 0], to: [0.7, 1] }, width: 0.8, shade: 0, light: 1, material: 'wet' },
  ];
  const gr = stream(seed, 'pond/glints');
  for (let i = 0; i < 5; i++) {
    const t = gr.range(0.1, 0.95), k = gr.range(0.3, 0.86);
    const [x, y] = bankPt(t, k);
    const l = W * gr.range(0.04, 0.09);
    parts.push({ name: `glint${i}`, kind: 'mark', pts: lens(x - l, y, x + l, y, Math.max(1.5, Ht * 0.012)), fill: wc.shine, clip: 'water', opacity: gr.range(0.45, 0.75), material: 'wet' });
  }
  const pr = stream(seed, 'pond/pads');
  for (let i = 0; i < pads; i++) {
    const [x, y] = bankPt(mixn(0.25, 0.8, (i + pr.range(0.2, 0.8)) / pads), pr.range(0.45, 0.72));
    const r = W * pr.range(0.035, 0.05);
    parts.push({ name: `pad${i}`, pts: ellipsePts(x, y, r, r * 0.4, 10), fill: pal.reed.pad, width: 0.6, shade: 0.3, material: 'leaf' });
    parts.push({ name: `padcut${i}`, kind: 'line', pts: [[x, y], [x + r * 0.8, y - r * 0.18]], color: mix(pal.reed.pad, pal.reed.dark, 0.7), width: Math.max(1.4, r * 0.07), taper: [0, 0.5], material: 'leaf' });
  }
  const base = figure('pond', parts);
  // reeds along the bank, far ones first and paler
  const rr = stream(seed, 'pond/reeds');
  const clumps = [];
  for (let i = 0; i < reeds; i++) {
    const r = rr.fork('r' + i);
    const t = (i + r.range(0.15, 0.85)) / reeds;
    const [x, y] = bankPt(t, r.range(0.9, 1.1));
    clumps.push({ x, y, t, i, hh: mixn(reedHeight[0], reedHeight[1], r.next()) * mixn(0.72, 1.1, 1 - t) });
  }
  clumps.sort((a, b) => a.y - b.y);
  const headed = new Set(clumps.map((c) => c.i).filter((i) => i % Math.max(1, Math.floor(reeds / Math.max(1, heads))) === 1).slice(0, heads));
  const figs = [base];
  clumps.forEach((c) => {
    const tone = mixn(1, -1, (c.y + Ht) / Ht);
    const b = typeof bend === 'function' ? bend(c.t, c) : bend;
    figs.push(place(reed({ h: c.hh, blades: 3 + (c.i % 3), bend: b + rr.jitter(0, 0.06), head: headed.has(c.i), tone, seed: seed * 211 + c.i, pal }), { x: c.x, y: c.y }));
  });
  const out = combine('pondEdge', figs);
  const [hx, hy] = bankPt(0.45, 1.0);
  out.anchors = { water: bankPt(0.5, 0.55), bank: bankPt(0.5, 1.06), hide: [hx, hy] };
  return out;
}

// The pond seen from across the yard: a flat stretch of water with reeds along its near
// bank and a few behind. Local units, the middle of the water at 0,0.
//   squash   height / width of the ground at that distance
//   bend     -1..1, or a function of the position along the bank (0..1), as in pondEdge
// anchors: water (the middle), bank (the middle of the near bank), hide (among the reeds).
export function pondStrip({ width = 900, squash = 0.2, reeds = 9, heads = 3, pads = 3, bend = 0, reedHeight = [140, 260], seed = 1, pal = PAL } = {}) {
  const wc = pal.water, mud = pal.mud;
  const rnd = stream(seed, 'pondStrip');
  const rx = width / 2, ry = rx * squash;
  const unit = blob(0, 0, 1, 1, { n: 12, wobble: 0.05, rnd, turn: 0.1 });
  const ring = (k, dy = 0) => unit.map(([x, y]) => [x * rx * k, y * ry * k + dy]);
  const parts = [
    { name: 'bank', pts: ring(1.1, ry * 0.04), fill: mud.wet, width: 0, shade: 0, opacity: 0.75, material: 'ground' },
    { name: 'rim', pts: ring(1.02, -ry * 0.07), fill: mud.dark, width: 0, shade: 0, material: 'ground' },
    { name: 'water', pts: ring(1), fill: { stops: [[0, mix(wc.pond, '#ffffff', 0.4)], [0.6, wc.pond], [1, wc.pondDeep]], from: [0.5, 0], to: [0.5, 1] }, width: 0.8, shade: 0, light: 1, material: 'wet' },
  ];
  const gr = stream(seed, 'pondStrip/glints');
  for (let i = 0; i < 4; i++) {
    const x = gr.range(-0.6, 0.6) * rx, y = gr.range(-0.5, 0.5) * ry, l = rx * gr.range(0.05, 0.11);
    parts.push({ name: `glint${i}`, kind: 'mark', pts: lens(x - l, y, x + l, y, Math.max(1.2, ry * 0.035)), fill: wc.shine, clip: 'water', opacity: gr.range(0.5, 0.8), material: 'wet' });
  }
  for (let i = 0; i < pads; i++) {
    const x = mixn(-0.55, 0.55, (i + gr.range(0.2, 0.8)) / pads) * rx, y = gr.range(-0.1, 0.45) * ry, r = rx * gr.range(0.045, 0.065);
    parts.push({ name: `pad${i}`, pts: ellipsePts(x, y, r, Math.max(2, r * squash * 1.6), 10), fill: pal.reed.pad, width: 0.5, shade: 0.3, material: 'leaf' });
  }
  const rr = stream(seed, 'pondStrip/reeds');
  const clumps = [];
  for (let i = 0; i < reeds; i++) {
    const r = rr.fork('r' + i);
    const behind = i % 4 === 3;
    const t = (i + r.range(0.15, 0.85)) / reeds;
    const a = (behind ? mixn(200, 340, t) : mixn(8, 172, t)) * (Math.PI / 180);
    clumps.push({ x: Math.cos(a) * rx * r.range(0.96, 1.08), y: Math.sin(a) * ry * r.range(0.96, 1.1), t, i, behind, hh: mixn(reedHeight[0], reedHeight[1], r.next()) * (behind ? 0.7 : 1) });
  }
  clumps.sort((a, b) => a.y - b.y);
  const every = Math.max(1, Math.floor(reeds / Math.max(1, heads)));
  const back = [], front = [];
  clumps.forEach((c) => {
    const b = typeof bend === 'function' ? bend(c.t, c) : bend;
    const fig = place(reed({ h: c.hh, blades: 3 + (c.i % 3), bend: b + rr.jitter(0, 0.06), head: heads > 0 && c.i % every === 1, tone: c.behind ? 1 : mixn(0.4, -1, (c.y + ry) / (2 * ry)), seed: seed * 223 + c.i, pal }), { x: c.x, y: c.y });
    (c.behind ? back : front).push(fig);
  });
  const out = combine('pondStrip', [combine('behind', back), figure('pond', parts), ...front]);
  out.anchors = { water: [0, 0], bank: [0, ry * 1.08], hide: [rx * 0.45, ry * 0.9] };
  return out;
}
