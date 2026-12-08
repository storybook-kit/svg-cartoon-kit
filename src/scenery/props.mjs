// Things that stand in the yard: a post-and-rail fence, hay bales, a tin water trough.
//
//   fence({ length, height, spacing })   local units, from 0,0 to length,0
//   hayBale({ w, h, depth })             one bale, the middle of its front foot at 0,0
//   hayStack({ bale })                   two bales with a third on top
//   roundBale({ r, depth })              one round bale on its side, the foot of its end at 0,0
//   roundBales({ count })                round bales together: three make a pile
//   trough({ length, height, depth })    a tin trough of water, the middle of its foot at 0,0
import { mix } from '../core/color.mjs';
import { ellipsePts } from '../core/geom.mjs';
import { figure, place, combine } from '../figure.mjs';
import { PAL, stream, softPoly, softRect, wobblyLine, arc, lens, blob, mixn } from './shapes.mjs';

// A weathered post-and-rail fence.
//   spacing   distance between posts      rails   number of rails
//   lean      0..1 how crooked the posts stand
//   slope     px the far (right) end rises (+) or falls (-), for a fence that runs away
//   shrink    0..1 how much smaller the far (right) end is, for the same reason
// anchors: post0, post1 ... the top of each post.
export function fence({ length = 900, height = 120, spacing = 170, rails = 2, lean = 1, slope = 0, shrink = 0, seed = 1, pal = PAL } = {}) {
  const wd = pal.wood;
  const rnd = stream(seed, 'fence');
  const posts = [];
  const n = Math.max(1, Math.round(length / spacing));
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const k = 1 - shrink * t;
    posts.push({ x: t * length + (i > 0 && i < n ? rnd.jitter(0, spacing * 0.06) : 0), y: -slope * t, k, h: height * k * rnd.range(0.94, 1.08), tilt: rnd.jitter(0, 0.035) * lean, w: height * 0.15 * k * rnd.range(0.9, 1.1) });
  }
  const parts = [];
  const anchors = {};
  // rails first: the posts stand in front of them
  for (let i = 0; i < n; i++) {
    const a = posts[i], b = posts[i + 1];
    for (let r = 0; r < rails; r++) {
      const rr = rnd.fork(`rail${i}_${r}`);
      const f = rails === 1 ? 0.6 : mixn(0.74, 0.34, r / (rails - 1));
      const ya = a.y - a.h * f + rr.jitter(0, height * 0.03) + a.tilt * 0, yb = b.y - b.h * f + rr.jitter(0, height * 0.03);
      const ta = height * 0.105 * a.k * rr.range(0.9, 1.1), tb = height * 0.105 * b.k * rr.range(0.9, 1.1);
      const xa = a.x - a.w * 0.9, xb = b.x + b.w * 0.9;
      const fill = rr.pick([wd.light, mix(wd.light, wd.grey, 0.5), mix(wd.light, wd.mid, 0.4)]);
      const nm = `rail${i}_${r}`;
      parts.push({ name: nm, pts: softPoly([[xa, ya - ta / 2], [xb, yb - tb / 2], [xb, yb + tb / 2], [xa, ya + ta / 2]], 3, { rnd: rr, wobble: 0.8, bow: 1.5 }), fill, width: 0.8, shade: 0.4, material: 'wood',
        shadow: [[xa - 2, ya + ta * 0.12], [xb + 2, yb + tb * 0.12], [xb + 2, yb + tb / 2 + 3], [xa - 2, ya + ta / 2 + 3]] });
      parts.push({ name: `${nm}grain`, kind: 'line', pts: wobblyLine(mixn(xa, xb, rr.range(0.08, 0.3)), mixn(ya, yb, 0.2) - ta * 0.12, mixn(xa, xb, rr.range(0.6, 0.92)), mixn(ya, yb, 0.8) - tb * 0.1, { n: 3, amp: 1, rnd: rr }), color: wd.dark, width: 1.6, taper: [1, 1], opacity: 0.4, clip: nm, material: 'wood' });
    }
  }
  posts.forEach((p, i) => {
    const pr = rnd.fork('post' + i);
    const tx = p.tilt * p.h;
    const cut = p.w * pr.range(-0.22, 0.22);
    const nm = `post${i}`;
    const tl = [p.x - p.w / 2 + tx, p.y - p.h + cut], tr = [p.x + p.w / 2 + tx, p.y - p.h - cut];
    parts.push({ name: nm, pts: softPoly([tl, tr, [p.x + p.w / 2, p.y + 3], [p.x - p.w / 2, p.y + 3]], Math.max(2, p.w * 0.16), { rnd: pr, wobble: 0.6 }), fill: pr.pick([wd.mid, mix(wd.mid, wd.grey, 0.4), mix(wd.mid, wd.light, 0.3)]), width: 0.9, shade: 0.5, material: 'wood',
      shadow: [[p.x + p.w * 0.12 + tx, p.y - p.h - 8], [p.x + p.w + tx, p.y - p.h - 8], [p.x + p.w, p.y + 6], [p.x + p.w * 0.12, p.y + 6]] });
    parts.push({ name: `${nm}grain`, kind: 'line', pts: wobblyLine(p.x - p.w * 0.12 + tx * 0.8, p.y - p.h * 0.82, p.x - p.w * 0.1, p.y - p.h * pr.range(0.15, 0.4), { n: 3, amp: 0.8, rnd: pr }), color: wd.dark, width: 1.5, taper: [1, 1], opacity: 0.4, clip: nm, material: 'wood' });
    anchors[nm] = [p.x + tx, p.y - p.h];
  });
  return figure('fence', parts, { anchors });
}

// A hay bale seen from the front and a little from above and one side.
//   depth   how deep the bale is (shows as the top and the end face)
//   side    1: the end face shows on the right; -1: on the left
// anchors.top is the middle of the top face (where a sparrow stands).
export function hayBale({ w = 230, h = 120, depth = 80, side = 1, seed = 1, pal = PAL } = {}) {
  const hay = pal.hay;
  const rnd = stream(seed, 'bale');
  const ox = depth * 0.55 * side, oy = -depth * 0.42;
  const x0 = -w / 2, x1 = w / 2;
  const nearX = side > 0 ? x1 : x0;
  const parts = [];
  // the end face: the bale's shadow side
  const end = [[nearX, -h], [nearX + ox, -h + oy], [nearX + ox, oy * 0.92], [nearX, 0]];
  parts.push({ name: 'end', group: 'bale', pts: softPoly(end, 6, { rnd, wobble: 1 }), fill: hay.mid, width: 1, shade: 0.5, material: 'straw', shadow: end.map(([x, y]) => [x + (x === nearX ? -side * 2 : side * 6), y + (y > -h / 2 ? 6 : -6)]) });
  parts.push({ name: 'top', group: 'bale', pts: softPoly([[x0, -h], [x1, -h], [x1 + ox, -h + oy], [x0 + ox, -h + oy]], 6, { rnd, wobble: 1, bow: 2 }), fill: hay.light, width: 1, shade: 0.2, light: 0.3, material: 'straw' });
  parts.push({ name: 'front', group: 'bale', pts: softPoly([[x0, -h], [x1, -h], [x1, 0], [x0, 0]], 9, { rnd, wobble: 1.2, bow: 3 }), fill: { stops: [[0, hay.mid], [1, mix(hay.mid, hay.dark, 0.4)]], from: [0.5, 0], to: [0.5, 1] }, width: 1, shade: 0.4, material: 'straw',
    shadow: [[x0 - 4, -h * 0.2], [x1 + 4, -h * 0.15], [x1 + 4, 6], [x0 - 4, 6]] });
  // straw: long uneven strokes along the bale, none in a row
  const sr = stream(seed, 'bale/straw');
  for (let i = 0; i < 6; i++) {
    const y = -h * mixn(0.1, 0.9, (i + sr.range(0.1, 0.9)) / 6);
    const l = w * sr.range(0.22, 0.5), x = sr.range(x0 + 10, x1 - 10 - l);
    parts.push({ name: `straw${i}`, kind: 'line', pts: wobblyLine(x, y, x + l, y + sr.jitter(0, h * 0.09), { n: 2, amp: 2, rnd: sr }), color: i % 3 ? hay.dark : hay.light, width: 2, taper: [1, 1], opacity: 0.55, clip: 'front', material: 'straw' });
  }
  // twine round the bale, over the front and the top
  [-0.24, 0.24].forEach((f, i) => {
    const tx = w * f;
    parts.push({ name: `twine${i}`, kind: 'line', pts: [[tx + ox, -h + oy], [tx, -h], [tx + sr.jitter(0, 1.5), -h * 0.5], [tx, 0]], smooth: 0.35, color: hay.twine, width: 3, taper: [0, 0], opacity: 0.85, material: 'straw' });
  });
  // wisps escaping at the edges
  const wr = stream(seed, 'bale/wisps');
  for (let i = 0; i < 7; i++) {
    const onTop = i < 4;
    const bx = onTop ? wr.range(x0 + 10, x1 - 10) + ox * wr.range(0, 1) : (wr.chance(0.5) ? x0 : nearX === x0 ? x1 : x0) ;
    const by = onTop ? -h + oy * wr.range(0.1, 0.95) : -h * wr.range(0.15, 0.85);
    const dx = onTop ? wr.jitter(0, 14) : (bx < 0 ? -1 : 1) * wr.range(8, 20), dy = onTop ? -wr.range(8, 20) : wr.jitter(0, 9);
    parts.push({ name: `wisp${i}`, kind: 'line', pts: [[bx, by], [bx + dx * 0.6, by + dy * 0.7], [bx + dx, by + dy]], color: wr.pick([hay.mid, hay.light, hay.dark]), width: 2, taper: [0, 1], material: 'straw' });
  }
  return figure('hayBale', parts, { anchors: { top: [ox / 2, -h + oy / 2], front: [0, 0] }, contact: { cx: ox / 2, cy: oy * 0.3, rx: w * 0.62, ry: depth * 0.3 } });
}

// Bales stacked two below and one above. `bale` is passed to every hayBale.
// anchors.top is the top of the upper bale.
export function hayStack({ bale = {}, seed = 1, pal = PAL } = {}) {
  const b = { w: 230, h: 120, depth: 80, side: 1, ...bale };
  const rnd = stream(seed, 'hayStack');
  const gap = b.w * 0.02;
  const left = place(hayBale({ ...b, seed: seed * 7 + 1, pal }), { x: -b.w / 2 - gap, y: 0 });
  const right = place(hayBale({ ...b, seed: seed * 7 + 2, pal }), { x: b.w / 2 + gap, y: rnd.jitter(0, 2) });
  const upper = place(hayBale({ ...b, seed: seed * 7 + 3, pal }), { x: rnd.jitter(0, b.w * 0.1) + b.depth * 0.12 * b.side, y: -b.h - 1, rot: rnd.jitter(0, 1.6) });
  const fig = combine('hayStack', [left, right, upper]);
  fig.anchors.top = upper.anchors.top;
  fig.contact = { cx: b.depth * 0.25 * b.side, cy: -b.depth * 0.12, rx: b.w * 1.2, ry: b.depth * 0.32 };
  return fig;
}

// A round hay bale lying on its side, one flat end toward the viewer.
//   r       radius of the roll        depth   how much of its length shows beside the end
//   side    1: the roll runs back to the right of its end; -1: to the left
// anchors.top is the top of the roll (where a sparrow stands), anchors.front the foot
// of its end.
export function roundBale({ r = 90, depth = 70, side = 1, seed = 1, pal = PAL } = {}) {
  const hay = pal.hay;
  const rnd = stream(seed, 'roundBale');
  const near = { cx: 0, cy: -r, rx: r * 0.9, ry: r };
  const far = { cx: side * depth, cy: -r - depth * 0.1, rx: r * 0.86, ry: r * 0.96 };
  const half = (e, a0, a1, n = 8) => arc(e.cx, e.cy, e.rx, e.ry, a0, a1, n);
  // angles run clockwise from the right; the roll's far end shows its outer half
  const outer = side > 0 ? half(far, -90, 90) : half(far, 270, 90);
  const inner = side > 0 ? half(near, 90, 270) : half(near, 90, -90);
  const parts = [
    { name: 'roll', pts: [...outer, ...inner], fill: { stops: [[0, hay.light], [0.45, hay.mid], [1, mix(hay.mid, hay.dark, 0.6)]], from: [0.5, 0], to: [0.5, 1] }, width: 1, shade: 0.6, material: 'straw',
      shadow: [[-r * 1.2, -r * 0.62], [side * (depth + r), -r * 0.7], [side * (depth + r * 1.2), r * 0.2], [-side * r * 1.2, r * 0.2]] },
  ];
  // the binding round the roll, following its curve
  [0.36, 0.72].forEach((t, i) => {
    const e = { cx: mixn(near.cx, far.cx, t), cy: mixn(near.cy, far.cy, t), rx: mixn(near.rx, far.rx, t), ry: mixn(near.ry, far.ry, t) };
    parts.push({ name: `band${i}`, kind: 'line', pts: side > 0 ? half(e, -84, 84, 10) : half(e, 264, 96, 10), color: hay.twine, width: 2.6, taper: [0.5, 0.5], opacity: 0.7, clip: 'roll', material: 'straw' });
  });
  const sr = stream(seed, 'roundBale/straw');
  for (let i = 0; i < 4; i++) {
    const a = sr.range(-80, 40) * (Math.PI / 180), t0 = sr.range(0.05, 0.4), t1 = t0 + sr.range(0.3, 0.5);
    const at = (t) => [mixn(near.cx, far.cx, t) + side * Math.cos(a) * mixn(near.rx, far.rx, t) * 0.97, mixn(near.cy, far.cy, t) + Math.sin(a) * mixn(near.ry, far.ry, t) * 0.97];
    parts.push({ name: `straw${i}`, kind: 'line', pts: [at(t0), at((t0 + t1) / 2), at(t1)], color: i % 2 ? hay.dark : hay.light, width: 2, taper: [1, 1], opacity: 0.5, clip: 'roll', material: 'straw' });
  }
  // the flat end: the hay's rolled layers show as broken rings
  parts.push({ name: 'end', pts: ellipsePts(near.cx, near.cy, near.rx, near.ry, 14), fill: { stops: [[0, hay.light], [1, hay.mid]], from: [0.3, 0], to: [0.7, 1] }, width: 1, shade: 0.4, light: 0.2, material: 'straw',
    shadow: [...arc(near.cx, near.cy, near.rx * 1.05, near.ry * 1.05, 10, 170, 8), ...arc(near.cx, near.cy - r * 0.42, near.rx * 1.1, near.ry * 0.9, 160, 20, 6)] });
  const rr = stream(seed, 'roundBale/rings');
  [0.76, 0.52, 0.28].forEach((k, i) => {
    const a0 = rr.range(0, 360), sweep = rr.range(200, 290);
    parts.push({ name: `ring${i}`, kind: 'line', pts: arc(near.cx + rr.jitter(0, r * 0.02), near.cy + rr.jitter(0, r * 0.02), near.rx * k, near.ry * k, a0, a0 + sweep, 12), color: hay.dark, width: 2.6, taper: [0.9, 0.9], opacity: 0.6, clip: 'end', material: 'straw' });
  });
  parts.push({ name: 'heart', kind: 'mark', pts: blob(near.cx, near.cy, r * 0.075, r * 0.085, { n: 7, wobble: 0.1, rnd: rr }), fill: hay.dark, opacity: 0.6, material: 'straw' });
  // wisps along the top and round the rim
  const wr = stream(seed, 'roundBale/wisps');
  for (let i = 0; i < 7; i++) {
    const onRoll = i < 3;
    const a = (onRoll ? wr.range(-110, -70) : wr.range(110, 330)) * (Math.PI / 180);
    const e = onRoll ? { cx: mixn(near.cx, far.cx, wr.range(0.2, 0.9)), cy: mixn(near.cy, far.cy, 0.5), rx: near.rx, ry: near.ry * 0.99 } : near;
    const bx = e.cx + Math.cos(a) * e.rx * 0.98, by = e.cy + Math.sin(a) * e.ry * 0.98;
    const l = r * wr.range(0.1, 0.2), tilt = wr.jitter(0, 0.5);
    parts.push({ name: `wisp${i}`, kind: 'line', pts: [[bx, by], [bx + Math.cos(a + tilt) * l * 0.6, by + Math.sin(a + tilt) * l * 0.6], [bx + Math.cos(a + tilt * 1.6) * l, by + Math.sin(a + tilt * 1.6) * l]], color: wr.pick([hay.mid, hay.light, hay.dark]), width: 2, taper: [0, 1], material: 'straw' });
  }
  return figure('roundBale', parts, { anchors: { top: [side * depth * 0.5, mixn(near.cy - near.ry, far.cy - far.ry, 0.5)], front: [0, 0] }, contact: { cx: side * depth * 0.5, cy: -r * 0.02, rx: r * 0.95 + depth * 0.5, ry: r * 0.16 } });
}

// Round bales together: three make a pile (two below, one on top), any other count a
// row. `bale` is passed to every roundBale. anchors.top is the top of the highest bale.
export function roundBales({ count = 3, bale = {}, seed = 1, pal = PAL } = {}) {
  const b = { r: 90, depth: 70, side: 1, ...bale };
  const rnd = stream(seed, 'roundBales');
  const step = b.r * 1.86;
  const spots = count === 3
    ? [[-step / 2, 0], [step / 2, rnd.jitter(0, 2)], [b.side * b.depth * 0.12 + rnd.jitter(0, b.r * 0.06), -b.r * 1.6]]
    : Array.from({ length: count }, (_, i) => [(i - (count - 1) / 2) * step * 1.04, rnd.jitter(0, 2)]);
  // the roll of each bale runs back behind its neighbour on that side: draw that neighbour later
  const order = spots.map((_, i) => i).sort((i, j) => (spots[i][1] !== spots[j][1] ? spots[j][1] - spots[i][1] : (spots[i][0] - spots[j][0]) * b.side));
  const figs = order.map((i) => place(roundBale({ ...b, seed: seed * 11 + i, pal }), { x: spots[i][0], y: spots[i][1] }));
  const fig = combine('roundBales', figs);
  const topIndex = order.indexOf(spots.reduce((best, sp, i) => (sp[1] < spots[best][1] ? i : best), 0));
  fig.anchors.top = figs[topIndex].anchors.top;
  fig.contact = { cx: b.side * b.depth * 0.4, cy: -b.r * 0.02, rx: (Math.max(...spots.map((sp) => sp[0])) - Math.min(...spots.map((sp) => sp[0]))) / 2 + b.r + b.depth * 0.5, ry: b.r * 0.17 };
  return fig;
}

// A tin water trough: an oblong tub, ribbed, full of water. Local units, the middle of
// its foot at 0,0.
//   depth   front-to-back size of the opening as drawn (a flat ellipse)
//   level   0..1 how full
// anchors: rim (front middle of the rim), water (middle of the water).
export function trough({ length = 300, height = 96, depth = 58, level = 0.8, seed = 1, pal = PAL } = {}) {
  const tin = pal.tin;
  const rnd = stream(seed, 'trough');
  const L = length / 2, D = depth / 2, H = height;
  const bot = { cy: -D * 0.75, rx: L * 0.93, ry: D * 0.8 };
  const body = [...arc(0, -H, L, D, 180, 360, 10), ...arc(0, bot.cy, bot.rx, bot.ry, 0, 180, 10)];
  const parts = [
    { name: 'body', pts: body, smooth: 0.6, fill: { stops: [[0, tin.light], [0.35, tin.mid], [1, mix(tin.mid, tin.dark, 0.6)]], from: [0, 0.5], to: [1, 0.5] }, width: 1, shade: 0.6, light: 0.8, material: 'metal',
      shadow: [...arc(0, bot.cy - H * 0.05, bot.rx * 1.05, bot.ry * 1.1, -10, 190, 10), ...arc(0, bot.cy - H * 0.3, bot.rx * 1.1, bot.ry * 0.9, 180, 0, 8)] },
    // a band of light down the near-left of the tin
    { name: 'gleam', kind: 'mark', pts: softRect(-L * 0.66, -H, L * 0.16, H * 1.1, 6), fill: '#ffffff', clip: 'body', opacity: 0.45, material: 'metal' },
  ];
  [0.36, 0.66].forEach((f, i) => {
    const cy = mixn(-H, bot.cy, f), rx = mixn(L, bot.rx, f), ry = mixn(D, bot.ry, f);
    parts.push({ name: `rib${i}`, kind: 'line', pts: arc(0, cy, rx, ry, 4, 176, 12), color: tin.dark, width: 2.6, taper: [0.6, 0.6], opacity: 0.7, clip: 'body', material: 'metal' });
    parts.push({ name: `ribshine${i}`, kind: 'line', pts: arc(0, cy - 3.2, rx, ry, 100, 170, 8), color: '#ffffff', width: 1.6, taper: [1, 1], opacity: 0.6, clip: 'body', material: 'metal' });
  });
  parts.push({ name: 'rim', pts: ellipsePts(0, -H, L * 1.03, D * 1.08, 14), fill: tin.light, width: 1, shade: 0.2, light: 0.8, material: 'metal' });
  parts.push({ name: 'inside', pts: ellipsePts(0, -H + D * 0.06, L * 0.95, D * 0.9, 14), fill: tin.dark, width: 0.5, shade: 0, material: 'metal' });
  if (level > 0) {
    const drop = D * 1.5 * (1 - level);
    parts.push({ name: 'water', pts: ellipsePts(0, -H + D * 0.1 + drop, L * 0.95, D * 0.9, 14), fill: { stops: [[0, mix(tin.water, '#ffffff', 0.45)], [1, tin.water]], from: [0.5, 0], to: [0.5, 1] }, clip: 'inside', width: 0, shade: 0, light: 1, material: 'wet' });
    parts.push({ name: 'glint', kind: 'mark', pts: lens(-L * 0.5, -H + D * 0.3 + drop, L * 0.05, -H + D * 0.3 + drop + rnd.jitter(0, 1), Math.max(1.5, D * 0.09)), fill: '#ffffff', clip: 'inside', opacity: 0.8, material: 'wet' });
    parts.push({ name: 'glint2', kind: 'mark', pts: lens(L * 0.2, -H + D * 0.62 + drop, L * 0.55, -H + D * 0.62 + drop, Math.max(1.2, D * 0.06)), fill: '#ffffff', clip: 'inside', opacity: 0.6, material: 'wet' });
  }
  return figure('trough', parts, { anchors: { rim: [0, -H + D], water: [0, -H + D * 0.1] }, contact: { cx: 0, cy: -D * 0.3, rx: L * 1.08, ry: D * 0.9 } });
}

export { blob };
